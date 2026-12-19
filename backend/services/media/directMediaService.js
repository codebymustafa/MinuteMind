import fs from 'fs';
import path from 'path';
import os from 'os';
import net from 'net';
import dns from 'dns/promises';

const PRIVATE_IP_RANGES = [
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
];

function isPrivateIp(ip) {
  return PRIVATE_IP_RANGES.some((re) => re.test(ip));
}

export async function validateSafeMediaUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only HTTP and HTTPS URLs are supported.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname.endsWith('.local')) {
    throw new Error('Local or internal URLs are not permitted.');
  }

  if (net.isIP(hostname) && isPrivateIp(hostname)) {
    throw new Error('Private IP addresses are not permitted.');
  }

  const addresses = await dns.lookup(hostname, { all: true });
  for (const addr of addresses) {
    if (isPrivateIp(addr.address)) {
      throw new Error('URL resolves to a restricted private network.');
    }
  }

  return parsed.toString();
}

export async function downloadDirectMedia(rawUrl, recordingId, maxBytes = 80 * 1024 * 1024) {
  const safeUrl = await validateSafeMediaUrl(rawUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  let response;
  try {
    response = await fetch(safeUrl, {
      signal: controller.signal,
      redirect: 'follow',
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error(`Remote server returned HTTP ${response.status}.`);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (
    !contentType.startsWith('audio/') &&
    !contentType.startsWith('video/') &&
    !contentType.includes('application/octet-stream')
  ) {
    throw new Error(
      'URL does not point to a supported audio or video file. Please upload the file directly.'
    );
  }

  const contentLength = Number(response.headers.get('content-length') || 0);
  if (contentLength > maxBytes) {
    throw new Error('Remote media file exceeds the maximum allowed size (80 MB).');
  }

  const tempDir = path.join(os.tmpdir(), 'minutemind-downloads');
  fs.mkdirSync(tempDir, { recursive: true });
  const ext = contentType.includes('video') ? '.mp4' : '.mp3';
  const destPath = path.join(tempDir, `${recordingId}-${Date.now()}${ext}`);

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > maxBytes) {
    throw new Error('Remote media file exceeds the maximum allowed size (80 MB).');
  }

  fs.writeFileSync(destPath, buffer);
  return { filePath: destPath, mimeType: contentType, fileSize: buffer.length };
}
