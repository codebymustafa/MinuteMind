import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import ffmpegPath from 'ffmpeg-static';

const execFileAsync = promisify(execFile);

export function isFfmpegAvailable() {
  return Boolean(ffmpegPath && fs.existsSync(ffmpegPath));
}

export async function extractAudioForTranscription(inputPath, recordingId) {
  if (!isFfmpegAvailable()) {
    throw new Error('FFmpeg binary is not available on this server.');
  }

  const tempDir = path.join(os.tmpdir(), 'minutemind-audio');
  fs.mkdirSync(tempDir, { recursive: true });
  const outputPath = path.join(tempDir, `${recordingId}-${Date.now()}.mp3`);

  try {
    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-i',
        inputPath,
        '-vn',
        '-ac',
        '1',
        '-ar',
        '16000',
        '-b:a',
        '48k',
        outputPath,
      ],
      { timeout: 180000 }
    );
  } catch (err) {
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    const msg = err.stderr || err.message || '';
    if (msg.includes('does not contain any stream') || msg.includes('Output file #0 does not contain any stream')) {
      throw new Error('The uploaded video does not contain an audio track.');
    }
    throw new Error('Failed to extract audio from media file. Ensure the file is valid.');
  }

  if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size === 0) {
    throw new Error('Audio extraction produced an empty file.');
  }

  return outputPath;
}

export async function splitAudioIfNeeded(audioPath, recordingId, maxBytes = 20 * 1024 * 1024) {
  const stats = fs.statSync(audioPath);
  if (stats.size <= maxBytes) {
    return [{ filePath: audioPath, offsetSeconds: 0 }];
  }

  // Split into 10-minute (600s) segments at 48kbps (~3.6 MB each, well under 25 MB)
  const chunkDuration = 600;
  const tempDir = path.join(os.tmpdir(), 'minutemind-chunks', String(recordingId));
  fs.mkdirSync(tempDir, { recursive: true });
  const pattern = path.join(tempDir, 'chunk_%03d.mp3');

  await execFileAsync(
    ffmpegPath,
    [
      '-y',
      '-i',
      audioPath,
      '-f',
      'segment',
      '-segment_time',
      String(chunkDuration),
      '-c',
      'copy',
      pattern,
    ],
    { timeout: 180000 }
  );

  const files = fs
    .readdirSync(tempDir)
    .filter((f) => f.endsWith('.mp3'))
    .sort();

  return files.map((file, idx) => ({
    filePath: path.join(tempDir, file),
    offsetSeconds: idx * chunkDuration,
  }));
}

export async function extractVideoThumbnail(inputPath, recordingId) {
  if (!isFfmpegAvailable()) return null;

  const tempDir = path.join(os.tmpdir(), 'minutemind-thumbs');
  fs.mkdirSync(tempDir, { recursive: true });
  const thumbPath = path.join(tempDir, `${recordingId}-${Date.now()}.jpg`);

  try {
    await execFileAsync(
      ffmpegPath,
      [
        '-y',
        '-ss',
        '00:00:01',
        '-i',
        inputPath,
        '-vframes',
        '1',
        '-vf',
        'scale=480:-1',
        '-q:v',
        '6',
        thumbPath,
      ],
      { timeout: 20000 }
    );

    if (fs.existsSync(thumbPath) && fs.statSync(thumbPath).size > 0) {
      const base64 = fs.readFileSync(thumbPath).toString('base64');
      return `data:image/jpeg;base64,${base64}`;
    }
    return null;
  } catch {
    return null;
  } finally {
    try {
      if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
    } catch {
      // Ignore cleanup error
    }
  }
}
