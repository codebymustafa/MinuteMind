const API_BASE = 'https://api.transcript1.com/v1/transcriptions';

function formatTimestamp(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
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
    return 'Insufficient Transcript1 credits to transcribe this YouTube video.';
  }
  if (status === 429) {
    return 'Transcript1 rate limit reached. Please try again in a moment.';
  }
  if (status >= 500) {
    return 'Transcript1 service is temporarily unavailable. Please try again later.';
  }
  return msg || 'Failed to transcribe YouTube video via Transcript1.';
}

export async function transcribeYouTubeWithTranscript1(youtubeUrl, idempotencyKey) {
  const apiKey = process.env.TRANSCRIPT1_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('TRANSCRIPT1_API_KEY is not configured on the server.');
  }

  const createRes = await fetch(API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': String(idempotencyKey) } : {}),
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

  // Poll until completed or failed (max ~3 minutes)
  for (let i = 0; i < 60; i += 1) {
    const status = (job.status || '').toLowerCase();
    if (status === 'completed' || status === 'done' || status === 'succeeded') {
      break;
    }
    if (status === 'failed' || status === 'error') {
      throw new Error(job.error?.message || job.error || 'Transcript1 transcription failed.');
    }

    await new Promise((r) => setTimeout(r, 3000));

    const pollRes = await fetch(`${API_BASE}/${encodeURIComponent(jobId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(15000),
    });
    const pollData = await pollRes.json().catch(() => ({}));
    if (!pollRes.ok) {
      throw new Error(mapProviderError(pollRes.status, pollData));
    }
    job = pollData.data || pollData;
  }

  const finalStatus = (job.status || '').toLowerCase();
  if (!['completed', 'done', 'succeeded'].includes(finalStatus)) {
    throw new Error('YouTube transcription timed out while waiting for Transcript1.');
  }

  let rawSegments = Array.isArray(job.transcript)
    ? job.transcript
    : job.segments ||
      job.transcript?.segments ||
      job.result?.segments ||
      [];

  if (rawSegments.length === 0 && !job.transcript?.text) {
    const fullRes = await fetch(`${API_BASE}/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15000),
    });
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

  const segments = rawSegments
    .map((s) => {
      const startSeconds = Number(s.start ?? s.start_seconds ?? s.offset ?? 0);
      const endSeconds = Number(s.end ?? s.end_seconds ?? startSeconds + (s.duration || 2));
      const text = String(s.text || '').trim();
      if (!text) return null;
      return {
        startSeconds: Number(startSeconds.toFixed(2)),
        endSeconds: Number(endSeconds.toFixed(2)),
        timestamp: formatTimestamp(startSeconds),
        text,
      };
    })
    .filter(Boolean);

  if (segments.length === 0 && typeof job.text === 'string' && job.text.trim()) {
    segments.push({
      startSeconds: 0,
      endSeconds: Number(job.duration || 0),
      timestamp: '00:00',
      text: job.text.trim(),
    });
  }

  if (segments.length === 0) {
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
