
import { fetchTranscript } from 'youtube-transcript-plus';

const API_BASE = 'https://api.transcript1.com/v1/transcriptions';

function formatTimestamp(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n) => String(n).padStart(2, '0');

  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

function getYouTubeVideoId(input) {
  try {
    const url = new URL(input);

    if (url.hostname === 'youtu.be' || url.hostname.endsWith('.youtu.be')) {
      return url.pathname.split('/').filter(Boolean)[0] || null;
    }

    if (
      url.hostname === 'youtube.com' ||
      url.hostname.endsWith('.youtube.com') ||
      url.hostname === 'youtube-nocookie.com'
    ) {
      if (url.searchParams.get('v')) {
        return url.searchParams.get('v');
      }

      const parts = url.pathname.split('/').filter(Boolean);

      if (['shorts', 'embed', 'live'].includes(parts[0])) {
        return parts[1] || null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

function normalizeSegments(rawSegments) {
  if (!Array.isArray(rawSegments)) return [];

  return rawSegments
    .map((segment) => {
      const start = Number(
        segment.start ?? segment.startSeconds ?? segment.offset ?? 0
      );

      const duration = Number(
        segment.duration ?? segment.durationSeconds ?? 0
      );

      const text = String(segment.text || '').trim();

      if (!text || !Number.isFinite(start)) return null;

      const end = Number.isFinite(start + duration)
        ? start + Math.max(0, duration)
        : start;

      return {
        startSeconds: Number(start.toFixed(2)),
        endSeconds: Number(end.toFixed(2)),
        timestamp: formatTimestamp(start),
        text,
      };
    })
    .filter(Boolean);
}

async function tryYouTubeCaptions(youtubeUrl) {
  const videoId = getYouTubeVideoId(youtubeUrl);

  if (!videoId) {
    throw new Error('Invalid or unsupported YouTube URL.');
  }

  const result = await fetchTranscript(videoId, {
    videoDetails: true,
  });

  const rawSegments = Array.isArray(result)
    ? result
    : result?.segments || result?.transcript?.segments || result?.snippets || [];

  const segments = normalizeSegments(rawSegments);

  if (!segments.length) {
    throw new Error('No usable YouTube captions were returned.');
  }

  const details = result?.videoDetails || result?.metadata || {};

  return {
    segments,
    language:
      result?.language ||
      result?.lang ||
      details?.language ||
      'unknown',
    durationSeconds: Math.round(
      Number(details?.lengthSeconds || result?.durationSeconds || 0)
    ),
    title: details?.title || result?.title || null,
    model: 'youtube-captions',
  };
}

function mapProviderError(status, data) {
  const msg = data?.error?.message || data?.message || '';

  if (status === 401) {
    return 'Transcript1 API authentication failed. Please check TRANSCRIPT1_API_KEY.';
  }

  if (status === 403) {
    return msg || 'Transcript1 account permission denied.';
  }

  if (status === 402) {
    return 'No accessible YouTube captions were found, and Transcript1 does not have enough credits to transcribe this video.';
  }

  if (status === 429) {
    return 'Transcript1 rate limit reached. Please try again in a moment.';
  }

  if (status >= 500) {
    return 'Transcript1 service is temporarily unavailable. Please try again later.';
  }

  return msg || 'Failed to transcribe YouTube video via Transcript1.';
}

async function transcribeWithTranscript1(youtubeUrl, idempotencyKey) {
  const apiKey = process.env.TRANSCRIPT1_API_KEY?.trim();

  if (!apiKey) {
    throw new Error(
      'No accessible YouTube captions were found. Transcript1 fallback is unavailable because TRANSCRIPT1_API_KEY is not configured.'
    );
  }

  const createRes = await fetch(API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey
        ? { 'Idempotency-Key': String(idempotencyKey) }
        : {}),
    },
    body: JSON.stringify({
      url: youtubeUrl,
      source: 'auto',
    }),
    signal: AbortSignal.timeout(20000),
  });

  const createData = await createRes.json().catch(() => ({}));

  if (!createRes.ok) {
    throw new Error(mapProviderError(createRes.status, createData));
  }

  let job = createData.data || createData;
  const jobId = job.id || job.job_id;

  if (!jobId) {
    throw new Error('Transcript1 did not return a valid transcription job ID.');
  }

  let completed = false;

  for (let i = 0; i < 60; i += 1) {
    const status = String(job.status || '').toLowerCase();

    if (['completed', 'done', 'succeeded'].includes(status)) {
      completed = true;
      break;
    }

    if (['failed', 'error'].includes(status)) {
      throw new Error(
        job.error?.message ||
        job.error ||
        'Transcript1 transcription failed.'
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 3000));

    const pollRes = await fetch(
      `${API_BASE}/${encodeURIComponent(jobId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(15000),
      }
    );

    const pollData = await pollRes.json().catch(() => ({}));

    if (!pollRes.ok) {
      throw new Error(mapProviderError(pollRes.status, pollData));
    }

    job = pollData.data || pollData;
  }

  if (!completed) {
    const finalStatus = String(job.status || '').toLowerCase();

    if (!['completed', 'done', 'succeeded'].includes(finalStatus)) {
      throw new Error(
        'YouTube transcription timed out while waiting for Transcript1.'
      );
    }
  }

  let rawSegments = Array.isArray(job.transcript)
    ? job.transcript
    : job.segments ||
    job.transcript?.segments ||
    job.result?.segments ||
    [];

  if (!rawSegments.length && !job.transcript?.text && !job.text) {
    const fullRes = await fetch(
      `${API_BASE}/${encodeURIComponent(jobId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(15000),
      }
    );

    if (fullRes.ok) {
      const fullData = await fullRes.json().catch(() => ({}));
      job = fullData.data || fullData;

      rawSegments = Array.isArray(job.transcript)
        ? job.transcript
        : job.segments ||
        job.transcript?.segments ||
        job.result?.segments ||
        [];
    }
  }

  let segments = normalizeSegments(rawSegments);

  const fullText = job.transcript?.text || job.result?.text || job.text;

  if (!segments.length && typeof fullText === 'string' && fullText.trim()) {
    segments = [
      {
        startSeconds: 0,
        endSeconds: Number(job.duration || 0),
        timestamp: '00:00',
        text: fullText.trim(),
      },
    ];
  }

  if (!segments.length) {
    throw new Error('No speech or captions were found in this YouTube video.');
  }

  return {
    segments,
    language: job.language || job.detected_language || 'unknown',
    durationSeconds: Math.round(
      Number(
        job.media?.duration_seconds ||
        job.duration ||
        job.metadata?.duration ||
        segments[segments.length - 1].endSeconds ||
        0
      )
    ),
    title: job.media?.title || job.title || job.metadata?.title || null,
    model: 'transcript1-auto',
  };
}

export async function transcribeYouTubeWithTranscript1(
  youtubeUrl,
  idempotencyKey
) {
  try {
    const result = await tryYouTubeCaptions(youtubeUrl);

    console.log(
      `[MinuteMind] YouTube captions retrieved: ${result.segments.length} segments`
    );

    return result;
  } catch (captionError) {
    console.warn(
      '[MinuteMind] YouTube captions unavailable; trying Transcript1:',
      captionError.message
    );
  }

  return transcribeWithTranscript1(youtubeUrl, idempotencyKey);
}
