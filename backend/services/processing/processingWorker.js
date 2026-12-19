import fs from 'fs';
import Recording from '../../models/Recording.js';
import Analysis from '../../models/Analysis.js';
import {
  extractAudioForTranscription,
  splitAudioIfNeeded,
  extractVideoThumbnail,
} from '../media/audioExtractionService.js';
import { downloadDirectMedia } from '../media/directMediaService.js';
import { transcribeAudioChunks } from '../transcription/transcriptionService.js';
import { formatTranscriptSegments } from '../transcription/languageFormattingService.js';
import { generateIntelligenceReport } from '../analysis/intelligenceAnalysisService.js';
import { transcribeYouTubeWithTranscript1 } from '../media/transcript1Service.js';
import { extractDocumentContent } from '../documents/documentExtractionService.js';
import { generateDocumentIntelligenceReport } from '../documents/documentAnalysisService.js';

const activeJobs = new Set();

async function updateProgress(recordingId, status, processingStage, processingProgress) {
  await Recording.updateOne(
    { _id: recordingId },
    { status, processingStage, processingProgress }
  );
}

async function isCancelled(recordingId) {
  const rec = await Recording.findById(recordingId).select('status').lean();
  return !rec || rec.status === 'cancelled';
}

export function enqueueRecordingJob(recordingId) {
  const idStr = String(recordingId);
  if (activeJobs.has(idStr)) return;
  activeJobs.add(idStr);

  setImmediate(async () => {
    const tempFilesToClean = [];
    try {
      const recording = await Recording.findById(idStr);
      if (!recording || recording.status === 'cancelled') return;

      await Recording.updateOne(
        { _id: idStr },
        {
          jobLockedAt: new Date(),
          $inc: { jobAttempts: 1 },
          processingError: null,
        }
      );

      // Stage 1: Validating
      await updateProgress(
        idStr,
        'validating',
        recording.sourceType === 'document'
          ? 'Preparing your document'
          : 'Preparing your recording',
        10
      );

      let sourcePath = recording.localFilePath;

      // ── DOCUMENT PIPELINE ──
      if (recording.sourceType === 'document') {
        if (!sourcePath || !fs.existsSync(sourcePath)) {
          throw new Error('Uploaded document file could not be found on the server.');
        }

        if (await isCancelled(idStr)) return;

        await updateProgress(idStr, 'extracting_audio', 'Extracting content', 25);
        const extracted = await extractDocumentContent(
          sourcePath,
          recording.originalFilename || sourcePath
        );

        if (await isCancelled(idStr)) return;

        await updateProgress(idStr, 'transcribing', 'Identifying document structure', 45);
        await updateProgress(idStr, 'analysing', 'Analysing content', 70);
        const docReport = await generateDocumentIntelligenceReport(
          extracted.sections,
          recording.title,
          extracted.documentTypeHint
        );

        if (await isCancelled(idStr)) return;

        await updateProgress(idStr, 'validating_results', 'Building your Intelligence Report', 90);

        await Analysis.findOneAndUpdate(
          { recording: recording._id, user: recording.user },
          {
            user: recording.user,
            recording: recording._id,
            documentType: docReport.documentType,
            overview: docReport.overview,
            detailedSummary: docReport.detailedSummary,
            topics: docReport.topics,
            concepts: docReport.concepts,
            keyPoints: docReport.keyPoints,
            decisions: docReport.decisions,
            recommendations: docReport.recommendations,
            figuresAndStats: docReport.figuresAndStats,
            questionsAndAnswers: docReport.questionsAndAnswers,
            risksAndLimitations: docReport.risksAndLimitations,
            actionItems: docReport.actionItems,
            mentions: docReport.mentions,
            problemsIdentified: docReport.problemsIdentified,
            proposedSolutions: docReport.proposedSolutions,
            additionalInsights: docReport.additionalInsights,
            documentSections: extracted.sections,
            transcript: [],
            processingMetadata: {
              transcriptionModel: null,
              analysisModel: docReport.model,
              language: null,
              chunkCount: docReport.chunkCount,
              extractionMethod: extracted.metadata.extractionMethod,
              pageCount: extracted.metadata.pageCount,
              slideCount: extracted.metadata.slideCount,
              sheetCount: extracted.metadata.sheetCount,
              wordCount: extracted.metadata.wordCount,
            },
            status: 'completed',
          },
          { upsert: true, returnDocument: 'after' }
        );

        await Recording.updateOne(
          { _id: idStr },
          {
            fileExtension: extracted.ext,
            documentMeta: {
              documentType: docReport.documentType,
              extractionMethod: extracted.metadata.extractionMethod,
              pageCount: extracted.metadata.pageCount,
              slideCount: extracted.metadata.slideCount,
              sheetCount: extracted.metadata.sheetCount,
              wordCount: extracted.metadata.wordCount,
            },
            status: 'completed',
            processingStage: 'Finalising results',
            processingProgress: 100,
            jobLockedAt: null,
          }
        );
        return;
      }

      let precomputedTranscription = null;

      if (recording.sourceType === 'link') {
        if (recording.youtubeVideoId) {
          await updateProgress(idStr, 'transcribing', 'Transcribing YouTube video', 45);
          const ytUrl =
            recording.mediaUrl ||
            `https://www.youtube.com/watch?v=${recording.youtubeVideoId}`;
          precomputedTranscription = await transcribeYouTubeWithTranscript1(
            ytUrl,
            idStr
          );
          if (
            precomputedTranscription.title &&
            (recording.title === 'YouTube Video' || !recording.title)
          ) {
            await Recording.updateOne(
              { _id: idStr },
              { title: precomputedTranscription.title.slice(0, 160) }
            );
            recording.title = precomputedTranscription.title.slice(0, 160);
          }
        } else {
          if (!recording.mediaUrl) {
            throw new Error('No media URL was provided.');
          }
          const downloaded = await downloadDirectMedia(recording.mediaUrl, idStr);
          sourcePath = downloaded.filePath;
          tempFilesToClean.push(sourcePath);
        }
      }

      let transcription = precomputedTranscription;
      let chunkCount = 1;

      if (!transcription) {
        if (!sourcePath || !fs.existsSync(sourcePath)) {
          throw new Error('Uploaded media file could not be found on the server.');
        }

        if (await isCancelled(idStr)) return;

        // Stage 2: Extracting / Normalising Audio (+ Thumbnail for local video)
        await updateProgress(idStr, 'extracting_audio', 'Extracting audio', 25);
        if (recording.sourceType === 'video' && !recording.youtubeVideoId) {
          const thumbnailDataUrl = await extractVideoThumbnail(sourcePath, idStr);
          if (thumbnailDataUrl) {
            await Recording.updateOne({ _id: idStr }, { thumbnailDataUrl });
          }
        }
        const audioPath = await extractAudioForTranscription(sourcePath, idStr);
        tempFilesToClean.push(audioPath);

        const chunks = await splitAudioIfNeeded(audioPath, idStr);
        chunkCount = chunks.length;
        for (const c of chunks) {
          if (c.filePath !== audioPath) tempFilesToClean.push(c.filePath);
        }

        if (await isCancelled(idStr)) return;

        // Stage 3: Transcribing & Language Formatting
        await updateProgress(idStr, 'transcribing', 'Transcribing content', 45);
        transcription = await transcribeAudioChunks(chunks);
      }

      const formattedSegments = await formatTranscriptSegments(
        transcription.segments,
        transcription.language
      );

      if (await isCancelled(idStr)) return;

      // Stage 4: Analysing
      await updateProgress(idStr, 'analysing', 'Identifying important topics', 70);
      const report = await generateIntelligenceReport(
        formattedSegments,
        recording.title
      );

      if (await isCancelled(idStr)) return;

      // Stage 5: Validating & Saving
      await updateProgress(idStr, 'validating_results', 'Building your Intelligence Report', 90);

      await Analysis.findOneAndUpdate(
        { recording: recording._id, user: recording.user },
        {
          user: recording.user,
          recording: recording._id,
          documentType: 'media',
          overview: report.overview,
          topics: report.topics,
          keyPoints: report.keyPoints,
          decisions: report.decisions,
          actionItems: report.actionItems,
          mentions: report.mentions,
          problemsIdentified: report.problemsIdentified,
          proposedSolutions: report.proposedSolutions,
          additionalInsights: report.additionalInsights,
          transcript: formattedSegments,
          processingMetadata: {
            transcriptionModel: transcription.model,
            analysisModel: report.model,
            language: transcription.language,
            chunkCount,
          },
          status: 'completed',
        },
        { upsert: true, returnDocument: 'after' }
      );

      const updateFields = {
        status: 'completed',
        processingStage: 'Finalising results',
        processingProgress: 100,
        jobLockedAt: null,
      };
      if (!recording.durationSeconds && transcription.durationSeconds > 0) {
        updateFields.durationSeconds = transcription.durationSeconds;
      }

      await Recording.updateOne({ _id: idStr }, updateFields);
    } catch (err) {
      await Recording.updateOne(
        { _id: idStr },
        {
          status: 'failed',
          processingStage: 'Processing failed',
          processingError: err.message || 'An error occurred during processing.',
          jobLockedAt: null,
        }
      );
      await Analysis.updateOne(
        { recording: idStr },
        { status: 'failed' }
      );
    } finally {
      activeJobs.delete(idStr);
      for (const f of tempFilesToClean) {
        try {
          if (f && fs.existsSync(f)) fs.unlinkSync(f);
        } catch {
          // Ignore temp cleanup errors
        }
      }
    }
  });
}

export async function recoverInterruptedJobs() {
  try {
    const stuck = await Recording.find({
      status: {
        $in: [
          'queued',
          'validating',
          'extracting_audio',
          'transcribing',
          'analysing',
          'validating_results',
        ],
      },
    })
      .select('_id')
      .lean();

    for (const rec of stuck) {
      enqueueRecordingJob(rec._id);
    }
  } catch (err) {
    console.error('Job recovery error:', err.message);
  }
}
