
import fs from 'fs';
import path from 'path';
import Recording from '../models/Recording.js';
import Analysis from '../models/Analysis.js';
import ChatConversation from '../models/ChatConversation.js';
import ChatMessage from '../models/ChatMessage.js';
import { enqueueRecordingJob } from '../services/processing/processingWorker.js';
import { generateAnalysisPdfStream } from '../services/reports/pdfReportService.js';

function sanitizeDownloadFilename(name, fallback = 'download') {
  const base = path.basename(String(name || fallback)).replace(/[\r\n"]/g, '');
  const safe = base.replace(/[^\x20-\x7E]/g, '_').replace(/[\\/:*?<>|]/g, '_').trim();
  return safe || fallback;
}

function hasStoredFile(recording) {
  return Boolean(
    recording?.localFilePath &&
      !recording.youtubeVideoId &&
      fs.existsSync(recording.localFilePath)
  );
}

function formatRecordingSummary(r) {
  return {
    id: r._id.toString(),
    title: r.title,
    sourceType: r.sourceType,
    fileExtension: r.fileExtension || null,
    originalFilename: r.originalFilename || null,
    mimeType: r.mimeType || null,
    fileSize: r.fileSize ?? null,
    duration: r.duration || '—',
    durationSeconds: r.durationSeconds ?? null,
    documentMeta: r.documentMeta || null,
    mediaUrl: r.mediaUrl,
    youtubeVideoId: r.youtubeVideoId,
    thumbnailDataUrl: r.thumbnailDataUrl || null,
    hasOriginalFile: hasStoredFile(r),
    canDownloadReport: r.status === 'completed',
    status: r.status,
    processingStage: r.processingStage,
    processingProgress: r.processingProgress,
    processingError: r.processingError,
    createdAt: r.createdAt,
  };
}

export async function getRecordings(req, res) {
  try {
    const recordings = await Recording.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    const formatted = recordings.map(formatRecordingSummary);

    return res.status(200).json({ recordings: formatted });
  } catch (error) {
    console.error('Failed to load recordings:', error.message);
    return res.status(500).json({ message: 'Failed to load recordings' });
  }
}

export async function getRecordingById(req, res) {
  try {
    const recording = await Recording.findOne({
      _id: req.params.id,
      user: req.user.id,
    }).lean();

    if (!recording) {
      return res.status(404).json({ message: 'Recording not found' });
    }

    const analysis = await Analysis.findOne({
      recording: recording._id,
      user: req.user.id,
    }).lean();

    return res.status(200).json({
      recording: {
        ...formatRecordingSummary(recording),
        documentType: analysis?.documentType || (recording.sourceType === 'document' ? 'general' : 'media'),
        overview: analysis?.overview || {
          summary: 'No AI analysis has been generated for this file yet.',
          problem: '',
          solution: '',
        },
        detailedSummary: analysis?.detailedSummary || '',
        topics: analysis?.topics || [],
        concepts: analysis?.concepts || [],
        keyPoints: analysis?.keyPoints || [],
        decisions: analysis?.decisions || [],
        recommendations: analysis?.recommendations || [],
        figuresAndStats: analysis?.figuresAndStats || [],
        questionsAndAnswers: analysis?.questionsAndAnswers || [],
        risksAndLimitations: analysis?.risksAndLimitations || [],
        actionItems: analysis?.actionItems || [],
        mentions: analysis?.mentions || [],
        problemsIdentified: analysis?.problemsIdentified || [],
        proposedSolutions: analysis?.proposedSolutions || [],
        additionalInsights: analysis?.additionalInsights || [],
        transcript: analysis?.transcript || [],
        documentSections: analysis?.documentSections || [],
        processingMetadata: analysis?.processingMetadata || null,
      },
    });
  } catch (error) {
    console.error('Failed to load recording:', error.message);
    return res.status(500).json({ message: 'Failed to load recording' });
  }
}

export async function createRecording(req, res) {
  try {
    const {
      title,
      sourceType,
      originalFilename,
      mediaUrl,
      youtubeVideoId,
      mimeType,
      fileSize,
      durationSeconds,
    } = req.body;

    if (!title || !sourceType) {
      return res.status(400).json({ message: 'Title and sourceType are required' });
    }

    const allowedSourceTypes = new Set(['video', 'audio', 'link', 'document']);
    if (!allowedSourceTypes.has(sourceType)) {
      return res.status(400).json({ message: 'Invalid source type' });
    }

    const parsedDuration =
      Number.isFinite(Number(durationSeconds)) && Number(durationSeconds) > 0
        ? Math.round(Number(durationSeconds))
        : null;

    const uploadedFile = req.file || null;
    const rawOriginalName = uploadedFile?.originalname || originalFilename || null;
    const fileExtension = rawOriginalName
      ? path.extname(rawOriginalName).toLowerCase() || null
      : null;

    const recording = await Recording.create({
      user: req.user.id,
      title: title.trim().slice(0, 160),
      sourceType,
      fileExtension,
      originalFilename: rawOriginalName ? path.basename(rawOriginalName) : null,
      mediaUrl: mediaUrl || null,
      youtubeVideoId: youtubeVideoId || null,
      localFilePath: uploadedFile?.path || null,
      mimeType: uploadedFile?.mimetype || mimeType || null,
      fileSize: uploadedFile?.size || (fileSize ? Number(fileSize) : null),
      durationSeconds: parsedDuration,
      status: 'queued',
      processingStage:
        sourceType === 'document'
          ? 'Preparing your document'
          : 'Preparing your recording',
      processingProgress: 5,
    });

    await Analysis.create({
      user: req.user.id,
      recording: recording._id,
      documentType: sourceType === 'document' ? 'general' : 'media',
      status: 'queued',
    });

    enqueueRecordingJob(recording._id);

    return res.status(201).json({
      recording: formatRecordingSummary(recording),
    });
  } catch (error) {
    console.error('Failed to save recording:', error);

    return res.status(500).json({
      message: 'Failed to save recording',
      error:
        process.env.NODE_ENV === 'production'
          ? undefined
          : error.message,
    });
  }
}

export async function renameRecording(req, res) {
  try {
    const updates = {};

    if (req.body.title !== undefined) {
      const trimmedTitle = req.body.title?.trim();

      if (!trimmedTitle) {
        return res.status(400).json({ message: 'Title cannot be empty' });
      }

      if (trimmedTitle.length > 160) {
        return res.status(400).json({ message: 'Title cannot exceed 160 characters' });
      }

      updates.title = trimmedTitle;
    }

    if (req.body.durationSeconds !== undefined) {
      const dur = Number(req.body.durationSeconds);
      if (Number.isFinite(dur) && dur >= 0) {
        updates.durationSeconds = Math.round(dur);
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    const updated = await Recording.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      updates,
      { returnDocument: 'after' }
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: 'Recording not found' });
    }

    return res.status(200).json({
      recording: formatRecordingSummary(updated),
    });
  } catch (error) {
    console.error('Failed to update recording:', error.message);
    return res.status(500).json({ message: 'Failed to update recording' });
  }
}

export async function deleteRecording(req, res) {
  try {
    const recording = await Recording.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!recording) {
      return res.status(404).json({ message: 'Recording not found' });
    }

    await Analysis.deleteMany({
      recording: recording._id,
      user: req.user.id,
    });

    const conversations = await ChatConversation.find({
      recording: recording._id,
      user: req.user.id,
    })
      .select('_id')
      .lean();

    if (conversations.length > 0) {
      const convIds = conversations.map((c) => c._id);

      await ChatMessage.deleteMany({
        conversation: { $in: convIds },
        user: req.user.id,
      });

      await ChatConversation.deleteMany({
        _id: { $in: convIds },
        user: req.user.id,
      });
    }

    if (recording.localFilePath && fs.existsSync(recording.localFilePath)) {
      try {
        fs.unlinkSync(recording.localFilePath);
      } catch {
        // Ignore file cleanup errors
      }
    }

    await Recording.deleteOne({ _id: recording._id, user: req.user.id });

    return res.status(200).json({
      message: 'Item and associated data deleted successfully',
      deletedId: req.params.id,
    });
  } catch (error) {
    console.error('Failed to delete recording:', error.message);
    return res.status(500).json({ message: 'Failed to delete recording' });
  }
}

export async function downloadOriginalFile(req, res) {
  try {
    const recording = await Recording.findOne({
      _id: req.params.id,
      user: req.user.id,
    }).lean();

    if (!recording) {
      return res.status(404).json({ message: 'File not found' });
    }

    if (recording.youtubeVideoId) {
      return res.status(404).json({
        message: 'Original downloadable files are not stored for YouTube links.',
      });
    }

    if (!recording.localFilePath || !fs.existsSync(recording.localFilePath)) {
      return res.status(404).json({
        message: 'The original uploaded file is no longer available on the server.',
      });
    }

    const fallbackName = `${sanitizeDownloadFilename(recording.title, 'file')}${recording.fileExtension || ''}`;

    const asciiFilename = sanitizeDownloadFilename(
      recording.originalFilename || fallbackName,
      fallbackName
    );

    const encodedFilename = encodeURIComponent(
      path.basename(recording.originalFilename || fallbackName)
    );

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', recording.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}`
    );

    const stream = fs.createReadStream(recording.localFilePath);

    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ message: 'Failed to stream original file.' });
      }
    });

    stream.pipe(res);
  } catch (error) {
    console.error('Failed to download original file:', error.message);
    return res.status(500).json({ message: 'Failed to download original file' });
  }
}

export async function downloadReportPdf(req, res) {
  try {
    const recording = await Recording.findOne({
      _id: req.params.id,
      user: req.user.id,
    }).lean();

    if (!recording) {
      return res.status(404).json({ message: 'Recording not found' });
    }

    const analysis = await Analysis.findOne({
      recording: recording._id,
      user: req.user.id,
      status: 'completed',
    }).lean();

    if (!analysis) {
      return res.status(400).json({
        message: 'AI report is not ready yet. Wait for analysis to complete.',
      });
    }

    const baseName = sanitizeDownloadFilename(recording.title, 'MinuteMind-Report')
      .replace(/\.[^/.]+$/, '');

    const fileName = `${baseName}-MinuteMind-Report.pdf`;

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
    );

    const pdfStream = generateAnalysisPdfStream(recording, analysis);

    pdfStream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ message: 'Failed to generate PDF report.' });
      }
    });

    pdfStream.pipe(res);
  } catch (error) {
    console.error('Failed to generate PDF report:', error.message);
    return res.status(500).json({ message: 'Failed to generate PDF report' });
  }
}

export async function getRecordingProgress(req, res) {
  try {
    const recording = await Recording.findOne({
      _id: req.params.id,
      user: req.user.id,
    })
      .select('status processingStage processingProgress processingError')
      .lean();

    if (!recording) {
      return res.status(404).json({ message: 'Recording not found' });
    }

    return res.status(200).json({
      status: recording.status,
      processingStage: recording.processingStage,
      processingProgress: recording.processingProgress,
      processingError: recording.processingError,
    });
  } catch (error) {
    console.error('Failed to load recording progress:', error.message);
    return res.status(500).json({ message: 'Failed to load progress' });
  }
}

export async function retryRecording(req, res) {
  try {
    const recording = await Recording.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!recording) {
      return res.status(404).json({ message: 'Recording not found' });
    }

    recording.status = 'queued';
    recording.processingStage =
      recording.sourceType === 'document'
        ? 'Preparing your document'
        : 'Preparing your recording';

    recording.processingProgress = 5;
    recording.processingError = null;

    await recording.save();
    enqueueRecordingJob(recording._id);

    return res.status(200).json({
      status: recording.status,
      processingStage: recording.processingStage,
      processingProgress: recording.processingProgress,
    });
  } catch (error) {
    console.error('Failed to retry recording:', error.message);
    return res.status(500).json({ message: 'Failed to retry processing' });
  }
}

export async function cancelRecording(req, res) {
  try {
    const recording = await Recording.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { status: 'cancelled', processingStage: 'Cancelled by user' },
      { returnDocument: 'after' }
    );

    if (!recording) {
      return res.status(404).json({ message: 'Recording not found' });
    }

    return res.status(200).json({ status: 'cancelled' });
  } catch (error) {
    console.error('Failed to cancel recording:', error.message);
    return res.status(500).json({ message: 'Failed to cancel processing' });
  }
}
