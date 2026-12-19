import fs from 'fs';
import Groq from 'groq-sdk';

function formatTimestamp(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

async function transcribeSingleChunk(groq, filePath, model, attempt = 1) {
  try {
    const response = await groq.audio.transcriptions.create({
      file: fs.createReadStream(filePath),
      model,
      response_format: 'verbose_json',
      timestamp_granularities: ['segment'],
    });
    return response;
  } catch (err) {
    const isTransient = err.status === 429 || (err.status >= 500 && err.status < 600);
    if (isTransient && attempt < 3) {
      await new Promise((r) => setTimeout(r, attempt * 1500));
      return transcribeSingleChunk(groq, filePath, model, attempt + 1);
    }
    throw err;
  }
}

export async function transcribeAudioChunks(chunks) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured on the server.');
  }

  const groq = new Groq({ apiKey });
  const model = process.env.GROQ_TRANSCRIPTION_MODEL || 'whisper-large-v3-turbo';

  const allSegments = [];
  let detectedLanguage = null;
  let maxEndSeconds = 0;

  for (const chunk of chunks) {
    const result = await transcribeSingleChunk(groq, chunk.filePath, model);
    if (!detectedLanguage && result.language) {
      detectedLanguage = result.language;
    }

    const segments = Array.isArray(result.segments) ? result.segments : [];
    if (segments.length > 0) {
      for (const seg of segments) {
        const start = Number((seg.start + chunk.offsetSeconds).toFixed(2));
        const end = Number((seg.end + chunk.offsetSeconds).toFixed(2));
        const text = (seg.text || '').trim();
        if (text) {
          allSegments.push({
            startSeconds: start,
            endSeconds: end,
            timestamp: formatTimestamp(start),
            text,
          });
          if (end > maxEndSeconds) maxEndSeconds = end;
        }
      }
    } else if (result.text && result.text.trim()) {
      const start = chunk.offsetSeconds;
      const end = chunk.offsetSeconds + (result.duration || 0);
      allSegments.push({
        startSeconds: start,
        endSeconds: end,
        timestamp: formatTimestamp(start),
        text: result.text.trim(),
      });
      if (end > maxEndSeconds) maxEndSeconds = end;
    }
  }

  if (allSegments.length === 0) {
    throw new Error('No speech could be transcribed from this recording.');
  }

  return {
    segments: allSegments,
    language: detectedLanguage,
    durationSeconds: Math.round(maxEndSeconds),
    model,
  };
}
