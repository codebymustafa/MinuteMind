import fs from 'fs';
import path from 'path';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

const DOCUMENT_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.ppt',
  '.pptx',
  '.txt',
  '.rtf',
  '.md',
  '.odt',
  '.ods',
  '.odp',
]);

export function isDocumentExtension(ext) {
  return DOCUMENT_EXTENSIONS.has(String(ext || '').toLowerCase());
}

function decodeXmlEntities(text) {
  return String(text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : '';
    })
    .replace(/&amp;/g, '&');
}

function countWords(text) {
  const matches = String(text || '').trim().match(/\S+/g);
  return matches ? matches.length : 0;
}

function readHeaderBytes(filePath, length = 16) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

export function validateDocumentSignature(filePath, ext) {
  const normalizedExt = String(ext || '').toLowerCase();
  if (!fs.existsSync(filePath)) {
    throw new Error('Uploaded file could not be found on the server.');
  }

  const stats = fs.statSync(filePath);
  if (stats.size === 0) {
    throw new Error('The uploaded file is empty.');
  }

  const header = readHeaderBytes(filePath, 16);

  // Reject obvious executable / binary payloads disguised with document extensions
  const isPE = header.length >= 2 && header[0] === 0x4d && header[1] === 0x5a; // MZ
  const isELF =
    header.length >= 4 &&
    header[0] === 0x7f &&
    header[1] === 0x45 &&
    header[2] === 0x4c &&
    header[3] === 0x46;
  const isMachO =
    header.length >= 4 &&
    ((header[0] === 0xfe && header[1] === 0xed && header[2] === 0xfa) ||
      (header[0] === 0xcf && header[1] === 0xfa && header[2] === 0xed && header[3] === 0xfe));
  const isShebang = header.length >= 2 && header[0] === 0x23 && header[1] === 0x21; // #!

  if (isPE || isELF || isMachO || isShebang) {
    throw new Error('Executable or script files are not allowed.');
  }

  const isZip =
    header.length >= 4 &&
    header[0] === 0x50 &&
    header[1] === 0x4b &&
    (header[2] === 0x03 || header[2] === 0x05 || header[2] === 0x07);
  const isOLE2 =
    header.length >= 8 &&
    header[0] === 0xd0 &&
    header[1] === 0xcf &&
    header[2] === 0x11 &&
    header[3] === 0xe0 &&
    header[4] === 0xa1 &&
    header[5] === 0xb1 &&
    header[6] === 0x1a &&
    header[7] === 0xe1;
  const headerAscii = header.toString('ascii');

  if (normalizedExt === '.pdf' && !headerAscii.includes('%PDF')) {
    throw new Error('The uploaded file does not appear to be a valid PDF document.');
  }

  if (['.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp'].includes(normalizedExt) && !isZip) {
    throw new Error(
      `The uploaded ${normalizedExt.toUpperCase()} file does not have a valid Office archive signature.`
    );
  }

  if (['.doc', '.ppt'].includes(normalizedExt) && !isOLE2 && !isZip) {
    throw new Error(
      `The uploaded ${normalizedExt.toUpperCase()} file does not appear to be a valid legacy Office file. Please convert it to ${normalizedExt}x if needed.`
    );
  }

  if (normalizedExt === '.rtf' && !headerAscii.trimStart().startsWith('{\\rtf')) {
    throw new Error('The uploaded file does not appear to be a valid RTF document.');
  }
}

async function extractPdf(filePath) {
  const buffer = fs.readFileSync(filePath);
  const parser = new PDFParse({ data: buffer });
  let result;
  try {
    result = await parser.getText();
  } catch {
    throw new Error(
      'Failed to read this PDF file. It may be corrupted or password-protected.'
    );
  } finally {
    try {
      await parser.destroy();
    } catch {
      // Ignore destroy errors
    }
  }

  const pages = Array.isArray(result?.pages) ? result.pages : [];
  const totalPages = result?.total || pages.length || 0;
  const sections = [];
  let totalChars = 0;

  for (const page of pages) {
    const pageNum = page.num || sections.length + 1;
    const text = String(page.text || '').replace(/\r\n/g, '\n').trim();
    if (text) {
      totalChars += text.length;
      const firstLine = text.split('\n').map((l) => l.trim()).find(Boolean) || '';
      const heading = firstLine.length > 0 && firstLine.length <= 90 ? firstLine : '';
      sections.push({
        refLabel: `Page ${pageNum}`,
        refType: 'page',
        refNumber: pageNum,
        title: heading,
        content: text,
      });
    }
  }

  if (totalPages > 0 && totalChars < Math.max(25, totalPages * 15)) {
    throw new Error(
      'This PDF appears to be scanned or image-based with little selectable text. OCR is not available in this deployment yet—please upload a text-based PDF.'
    );
  }

  if (sections.length === 0) {
    throw new Error('No readable text could be extracted from this PDF.');
  }

  return {
    documentTypeHint: 'pdf',
    sections,
    metadata: {
      extractionMethod: 'pdf-parse',
      pageCount: totalPages || sections.length,
      slideCount: null,
      sheetCount: null,
    },
  };
}

function htmlTablesToReadableText(html) {
  let text = String(html || '');
  text = text.replace(/<tr[^>]*>/gi, '\n');
  text = text.replace(/<\/(td|th)>/gi, ' | ');
  text = text.replace(/<\/(p|div|li|h[1-6]|tr|table)>/gi, '\n');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<li[^>]*>/gi, '- ');
  text = text.replace(/<[^>]+>/g, '');
  return decodeXmlEntities(text)
    .replace(/[ \t]+\|/g, ' |')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractDocx(filePath) {
  let htmlResult;
  let rawResult;
  try {
    htmlResult = await mammoth.convertToHtml({ path: filePath });
    rawResult = await mammoth.extractRawText({ path: filePath });
  } catch {
    throw new Error(
      'Failed to parse this Word document. It may be corrupted or password-protected.'
    );
  }

  const html = htmlResult?.value || '';
  const sections = [];

  // Split by HTML headings (h1-h3) to preserve document structure and sections
  const headingRegex = /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi;
  const matches = [...html.matchAll(headingRegex)];

  if (matches.length > 0) {
    let cursor = 0;
    let secNum = 1;

    const intro = htmlTablesToReadableText(html.slice(0, matches[0].index));
    if (intro) {
      sections.push({
        refLabel: `Section ${secNum}`,
        refType: 'section',
        refNumber: secNum,
        title: 'Introduction',
        content: intro,
      });
      secNum += 1;
    }

    for (let i = 0; i < matches.length; i += 1) {
      const m = matches[i];
      const headingText = decodeXmlEntities(m[2].replace(/<[^>]+>/g, '')).trim();
      cursor = m.index + m[0].length;
      const nextStart = i + 1 < matches.length ? matches[i + 1].index : html.length;
      const bodyText = htmlTablesToReadableText(html.slice(cursor, nextStart));
      if (headingText || bodyText) {
        sections.push({
          refLabel: `Section ${secNum}`,
          refType: 'section',
          refNumber: secNum,
          title: headingText || `Section ${secNum}`,
          content: bodyText ? `${headingText}\n\n${bodyText}` : headingText,
        });
        secNum += 1;
      }
    }
  } else {
    const fullText = htmlTablesToReadableText(html) || String(rawResult?.value || '').trim();
    if (fullText) {
      const chunkSize = 3500;
      for (let i = 0; i < fullText.length; i += chunkSize) {
        const secNum = Math.floor(i / chunkSize) + 1;
        sections.push({
          refLabel: `Section ${secNum}`,
          refType: 'section',
          refNumber: secNum,
          title: secNum === 1 ? 'Document Content' : `Part ${secNum}`,
          content: fullText.slice(i, i + chunkSize).trim(),
        });
      }
    }
  }

  if (sections.length === 0) {
    throw new Error('No readable text could be extracted from this Word document.');
  }

  return {
    documentTypeHint: 'word',
    sections,
    metadata: {
      extractionMethod: 'mammoth',
      pageCount: null,
      slideCount: null,
      sheetCount: null,
    },
  };
}

function extractLegacyBinaryText(filePath, label) {
  const buf = fs.readFileSync(filePath);
  // Extract readable printable UTF-8/ASCII runs as a best-effort fallback for legacy .doc/.ppt
  const latinRuns = buf
    .toString('latin1')
    .match(/[\x20-\x7E]{20,}/g) || [];
  const filtered = latinRuns
    .map((s) => s.trim())
    .filter(
      (s) =>
        /[a-zA-Z]{3,}/.test(s) &&
        !/(Microsoft Office|Word\.Document|PowerPoint|Root Entry|Normal\.dotm|Times New Roman|Calibri|Arial|urn:schemas|Content_Types)/i.test(
          s
        )
    );

  const combined = [...new Set(filtered)].join('\n').trim();
  if (combined.length < 40) {
    throw new Error(
      `This legacy ${label} binary format could not be reliably parsed. Please save or export it as ${label}x and upload again.`
    );
  }

  const sections = [];
  const chunkSize = 3500;
  for (let i = 0; i < combined.length; i += chunkSize) {
    const secNum = Math.floor(i / chunkSize) + 1;
    sections.push({
      refLabel: `Section ${secNum}`,
      refType: 'section',
      refNumber: secNum,
      title: `Extracted ${label.toUpperCase()} Text (Part ${secNum})`,
      content: combined.slice(i, i + chunkSize).trim(),
    });
  }

  return {
    documentTypeHint: label === '.ppt' ? 'presentation' : 'word',
    sections,
    metadata: {
      extractionMethod: `legacy-${label.replace('.', '')}-extract`,
      pageCount: null,
      slideCount: null,
      sheetCount: null,
    },
  };
}

function computeNumericColumnStats(rows, headers) {
  if (!Array.isArray(rows) || rows.length === 0 || !Array.isArray(headers)) {
    return [];
  }
  const stats = [];
  for (let c = 0; c < headers.length; c += 1) {
    const colName = String(headers[c] || `Column ${c + 1}`).trim();
    const numericValues = [];
    for (const row of rows) {
      const val = row?.[c];
      if (val === null || val === undefined || val === '') continue;
      const cleaned =
        typeof val === 'number'
          ? val
          : Number(String(val).replace(/[$,%\s]/g, ''));
      if (Number.isFinite(cleaned) && String(val).trim() !== '') {
        numericValues.push({ value: cleaned, rowIndex: rows.indexOf(row) + 2 });
      }
    }

    // Only compute stats if at least 2 numeric values and majority numeric
    if (numericValues.length >= 2 && numericValues.length >= rows.length * 0.4) {
      let sum = 0;
      let minItem = numericValues[0];
      let maxItem = numericValues[0];
      for (const item of numericValues) {
        sum += item.value;
        if (item.value < minItem.value) minItem = item;
        if (item.value > maxItem.value) maxItem = item;
      }
      const avg = sum / numericValues.length;
      const round2 = (n) => Math.round(n * 100) / 100;
      stats.push(
        `- ${colName}: count=${numericValues.length}, sum=${round2(sum)}, avg=${round2(avg)}, min=${round2(minItem.value)} (row ${minItem.rowIndex}), max=${round2(maxItem.value)} (row ${maxItem.rowIndex})`
      );
    }
  }
  return stats;
}

async function extractSpreadsheet(filePath, ext) {
  let workbook;
  try {
    const buffer = fs.readFileSync(filePath);
    workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  } catch {
    throw new Error(
      'Failed to read this spreadsheet file. It may be corrupted or password-protected.'
    );
  }

  const sheetNames = workbook.SheetNames || [];
  if (sheetNames.length === 0) {
    throw new Error('This spreadsheet contains no sheets.');
  }

  const sections = [];
  let secNum = 1;

  for (const sheetName of sheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    const nonEmptyRows = aoa.filter((r) =>
      Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== '')
    );

    if (nonEmptyRows.length === 0) continue;

    const headers = nonEmptyRows[0].map((h, i) =>
      String(h ?? '').trim() || `Col${i + 1}`
    );
    const dataRows = nonEmptyRows.slice(1);
    const statsLines = computeNumericColumnStats(dataRows, headers);

    const headerLine = headers.join(' | ');
    const summaryPrefix = [
      `Sheet: ${sheetName} (${dataRows.length} data rows, ${headers.length} columns)`,
      `Columns: ${headerLine}`,
      statsLines.length > 0 ? `Verified Numeric Statistics:\n${statsLines.join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const rowsPerSection = 60;
    if (dataRows.length === 0) {
      sections.push({
        refLabel: `Sheet ${sheetName}`,
        refType: 'sheet',
        refNumber: secNum,
        title: sheetName,
        content: summaryPrefix,
      });
      secNum += 1;
      continue;
    }

    for (let start = 0; start < dataRows.length; start += rowsPerSection) {
      const slice = dataRows.slice(start, start + rowsPerSection);
      const startRowNum = start + 2;
      const endRowNum = start + slice.length + 1;
      const formattedRows = slice.map((row, idx) => {
        const vals = headers.map((_, ci) => {
          const cell = row[ci];
          if (cell instanceof Date) return cell.toISOString().split('T')[0];
          return String(cell ?? '').trim();
        });
        return `Row ${startRowNum + idx}: ${vals.join(' | ')}`;
      });

      const refLabel =
        dataRows.length <= rowsPerSection
          ? `Sheet ${sheetName}`
          : `Sheet ${sheetName} (Rows ${startRowNum}-${endRowNum})`;

      const content =
        start === 0
          ? `${summaryPrefix}\n\n${formattedRows.join('\n')}`
          : `Sheet: ${sheetName} (continued, Rows ${startRowNum}-${endRowNum})\nColumns: ${headerLine}\n\n${formattedRows.join('\n')}`;

      sections.push({
        refLabel,
        refType: 'sheet',
        refNumber: secNum,
        title: sheetName,
        content,
      });
      secNum += 1;
    }
  }

  if (sections.length === 0) {
    throw new Error('This spreadsheet appears to be empty.');
  }

  return {
    documentTypeHint: 'spreadsheet',
    sections,
    metadata: {
      extractionMethod: ext === '.csv' ? 'xlsx-csv' : 'xlsx',
      pageCount: null,
      slideCount: null,
      sheetCount: sheetNames.length,
    },
  };
}

function extractDrawingXmlText(xml) {
  const paragraphs = [];
  const pMatches = String(xml || '').match(/<a:p\b[\s\S]*?<\/a:p>/g) || [];
  for (const p of pMatches) {
    const tMatches = p.match(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g) || [];
    const line = tMatches
      .map((t) => decodeXmlEntities(t.replace(/<[^>]+>/g, '')))
      .join('')
      .trim();
    if (line) paragraphs.push(line);
  }
  return paragraphs;
}

async function extractPptx(filePath) {
  const buf = fs.readFileSync(filePath);
  let zip;
  try {
    zip = await JSZip.loadAsync(buf);
  } catch {
    throw new Error('Failed to read this PowerPoint file. It may be corrupted.');
  }

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  if (slideFiles.length === 0) {
    throw new Error('No slides were found inside this PowerPoint presentation.');
  }

  const sections = [];
  for (const slidePath of slideFiles) {
    const slideNum = Number(slidePath.match(/slide(\d+)\.xml/i)?.[1] || 0);
    const slideXml = await zip.files[slidePath].async('string');
    const paragraphs = extractDrawingXmlText(slideXml);

    // Check matching slide notes if present
    const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    let notesLines = [];
    if (zip.files[notesPath]) {
      const notesXml = await zip.files[notesPath].async('string');
      notesLines = extractDrawingXmlText(notesXml).filter((l) => l !== String(slideNum));
    }

    const title = paragraphs[0] || `Slide ${slideNum}`;
    const bodyParts = [];
    if (paragraphs.length > 0) bodyParts.push(paragraphs.join('\n'));
    if (notesLines.length > 0) bodyParts.push(`Speaker Notes:\n${notesLines.join('\n')}`);
    const content = bodyParts.join('\n\n').trim() || `(No text on Slide ${slideNum})`;

    sections.push({
      refLabel: `Slide ${slideNum}`,
      refType: 'slide',
      refNumber: slideNum,
      title: title.slice(0, 100),
      content,
    });
  }

  return {
    documentTypeHint: 'presentation',
    sections,
    metadata: {
      extractionMethod: 'jszip-pptx',
      pageCount: null,
      slideCount: slideFiles.length,
      sheetCount: null,
    },
  };
}

async function extractOdf(filePath, ext) {
  const buf = fs.readFileSync(filePath);
  let zip;
  try {
    zip = await JSZip.loadAsync(buf);
  } catch {
    throw new Error(`Failed to open this ${ext.toUpperCase()} document.`);
  }

  const contentFile = zip.files['content.xml'];
  if (!contentFile) {
    throw new Error(`Invalid ${ext.toUpperCase()} document: missing content.xml.`);
  }

  const xml = await contentFile.async('string');
  const sections = [];

  if (ext === '.odp') {
    const pages = xml.match(/<draw:page\b[\s\S]*?<\/draw:page>/g) || [];
    pages.forEach((pageXml, idx) => {
      const lines = (pageXml.match(/<text:(?:p|h)\b[^>]*>([\s\S]*?)<\/text:(?:p|h)>/g) || [])
        .map((node) => decodeXmlEntities(node.replace(/<[^>]+>/g, '')).trim())
        .filter(Boolean);
      if (lines.length > 0) {
        sections.push({
          refLabel: `Slide ${idx + 1}`,
          refType: 'slide',
          refNumber: idx + 1,
          title: lines[0].slice(0, 100),
          content: lines.join('\n'),
        });
      }
    });
  } else {
    const lines = (xml.match(/<text:(?:p|h)\b[^>]*>([\s\S]*?)<\/text:(?:p|h)>/g) || [])
      .map((node) => decodeXmlEntities(node.replace(/<[^>]+>/g, '')).trim())
      .filter(Boolean);
    const fullText = lines.join('\n');
    const chunkSize = 3500;
    for (let i = 0; i < fullText.length; i += chunkSize) {
      const secNum = Math.floor(i / chunkSize) + 1;
      sections.push({
        refLabel: `Section ${secNum}`,
        refType: 'section',
        refNumber: secNum,
        title: secNum === 1 ? 'Document Content' : `Part ${secNum}`,
        content: fullText.slice(i, i + chunkSize).trim(),
      });
    }
  }

  if (sections.length === 0) {
    throw new Error(`No readable text found in this ${ext.toUpperCase()} file.`);
  }

  return {
    documentTypeHint: ext === '.odp' ? 'presentation' : 'word',
    sections,
    metadata: {
      extractionMethod: `jszip-${ext.replace('.', '')}`,
      pageCount: null,
      slideCount: ext === '.odp' ? sections.length : null,
      sheetCount: null,
    },
  };
}

function stripRtf(rtfText) {
  let text = String(rtfText || '');
  // Remove common non-content RTF groups
  text = text.replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|header|footer|pict|object)[\s\S]*?\}/gi, '');
  text = text.replace(/\\par[d]?\b/g, '\n');
  text = text.replace(/\\line\b/g, '\n');
  text = text.replace(/\\tab\b/g, '\t');
  text = text.replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) =>
    String.fromCharCode(parseInt(hex, 16))
  );
  text = text.replace(/\\[a-z]+-?\d* ?/gi, '');
  text = text.replace(/[{}]/g, '');
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

function extractPlainTextOrMarkdown(filePath, ext) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const text = ext === '.rtf' ? stripRtf(raw) : raw.trim();

  if (!text) {
    throw new Error('This text file appears to be empty.');
  }

  const sections = [];
  if (ext === '.md') {
    const headingRegex = /^(#{1,3})\s+(.+)$/gm;
    const matches = [...text.matchAll(headingRegex)];
    if (matches.length > 0) {
      let secNum = 1;
      const intro = text.slice(0, matches[0].index).trim();
      if (intro) {
        sections.push({
          refLabel: `Section ${secNum}`,
          refType: 'section',
          refNumber: secNum,
          title: 'Introduction',
          content: intro,
        });
        secNum += 1;
      }
      for (let i = 0; i < matches.length; i += 1) {
        const m = matches[i];
        const title = m[2].trim();
        const start = m.index + m[0].length;
        const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
        const body = text.slice(start, end).trim();
        sections.push({
          refLabel: `Section ${secNum}`,
          refType: 'section',
          refNumber: secNum,
          title,
          content: body ? `${title}\n\n${body}` : title,
        });
        secNum += 1;
      }
    }
  }

  if (sections.length === 0) {
    const chunkSize = 3500;
    for (let i = 0; i < text.length; i += chunkSize) {
      const secNum = Math.floor(i / chunkSize) + 1;
      sections.push({
        refLabel: `Section ${secNum}`,
        refType: 'section',
        refNumber: secNum,
        title: secNum === 1 ? 'Content' : `Part ${secNum}`,
        content: text.slice(i, i + chunkSize).trim(),
      });
    }
  }

  return {
    documentTypeHint: 'text',
    sections,
    metadata: {
      extractionMethod: ext === '.rtf' ? 'rtf-strip' : 'utf8-text',
      pageCount: null,
      slideCount: null,
      sheetCount: null,
    },
  };
}

export async function extractDocumentContent(filePath, originalFilename) {
  const ext = path.extname(originalFilename || filePath || '').toLowerCase();
  if (!isDocumentExtension(ext)) {
    throw new Error(`Unsupported document extension: ${ext || 'unknown'}`);
  }

  validateDocumentSignature(filePath, ext);

  let result;
  if (ext === '.pdf') {
    result = await extractPdf(filePath);
  } else if (ext === '.docx') {
    result = await extractDocx(filePath);
  } else if (ext === '.doc') {
    result = extractLegacyBinaryText(filePath, '.doc');
  } else if (ext === '.xlsx' || ext === '.xls' || ext === '.csv' || ext === '.ods') {
    result = await extractSpreadsheet(filePath, ext);
  } else if (ext === '.pptx') {
    result = await extractPptx(filePath);
  } else if (ext === '.ppt') {
    result = extractLegacyBinaryText(filePath, '.ppt');
  } else if (ext === '.odt' || ext === '.odp') {
    result = await extractOdf(filePath, ext);
  } else {
    result = extractPlainTextOrMarkdown(filePath, ext);
  }

  const totalText = result.sections.map((s) => s.content).join('\n\n');
  const wordCount = countWords(totalText);

  // Safeguard against exceeding MongoDB's 16 MB BSON limit on extreme files
  const maxTotalChars = 4_000_000;
  let accumulated = 0;
  const safeSections = [];
  for (const s of result.sections) {
    if (accumulated >= maxTotalChars) break;
    const allowed = Math.min(s.content.length, maxTotalChars - accumulated);
    safeSections.push({
      refLabel: s.refLabel,
      refType: s.refType || 'section',
      refNumber: s.refNumber ?? null,
      title: s.title || '',
      content: s.content.slice(0, allowed),
    });
    accumulated += allowed;
  }

  return {
    ext,
    documentTypeHint: result.documentTypeHint,
    sections: safeSections,
    metadata: {
      ...result.metadata,
      wordCount,
      sectionCount: safeSections.length,
    },
  };
}
