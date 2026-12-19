import api from '../services/api.js';

function parseFilenameFromHeader(disposition, fallback) {
  if (!disposition) return fallback;
  const utf8Match = disposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match && utf8Match[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      // Fall through to plain filename
    }
  }
  const plainMatch = disposition.match(/filename\s*=\s*"?([^";]+)"?/i);
  if (plainMatch && plainMatch[1]) {
    return plainMatch[1].trim();
  }
  return fallback;
}

async function triggerBlobDownload(url, fallbackFilename) {
  const res = await api.get(url, { responseType: 'blob' });
  const disposition = res.headers?.['content-disposition'];
  const filename = parseFilenameFromHeader(disposition, fallbackFilename);
  const blobUrl = URL.createObjectURL(res.data);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

export async function downloadAiReportPdf(recordingId, title) {
  const safeTitle = String(title || 'MinuteMind-Report')
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim();
  await triggerBlobDownload(
    `/recordings/${recordingId}/report/pdf`,
    `${safeTitle}-MinuteMind-Report.pdf`
  );
}

export async function downloadOriginalMediaFile(recordingId, originalFilename, title, ext) {
  const fallback =
    originalFilename ||
    `${String(title || 'file').replace(/[\\/:*?"<>|]/g, '_').trim()}${ext || ''}`;
  await triggerBlobDownload(`/recordings/${recordingId}/download`, fallback);
}
