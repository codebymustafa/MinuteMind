import PDFDocument from 'pdfkit';

const COLORS = {
  cream: '#EEE5D4',
  creamLight: '#F7F2E7',
  green: '#1D4A35',
  greenDark: '#143626',
  coral: '#F2462E',
  text: '#1D4A35',
  muted: '#4A6659',
  border: '#CFC3AD',
  white: '#FFFFFF',
};

// Replace characters outside WinAnsi Helvetica range so PDFKit never produces garbled glyphs
function safePdfText(value) {
  return String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA1-\xFF]/g, '');
}

function formatDuration(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function drawLogo(doc, x, y, size = 34) {
  doc.save();
  doc.roundedRect(x, y, size, size, size * 0.28).fill(COLORS.coral);
  const barWidths = [0.22, 0.36, 0.5, 0.64, 0.78];
  const barHeights = [0.28, 0.52, 0.68, 0.48, 0.32];
  doc.strokeColor(COLORS.white).lineWidth(size * 0.07).lineCap('round');
  for (let i = 0; i < barWidths.length; i += 1) {
    const bx = x + size * barWidths[i];
    const halfH = (size * barHeights[i]) / 2;
    const cy = y + size / 2;
    doc.moveTo(bx, cy - halfH).lineTo(bx, cy + halfH).stroke();
  }
  doc.restore();
}

function ensureSpace(doc, neededHeight) {
  const bottomLimit = doc.page.height - doc.page.margins.bottom - 26;
  if (doc.y + neededHeight > bottomLimit) {
    doc.addPage();
  }
}

function drawSectionHeading(doc, title) {
  ensureSpace(doc, 46);
  doc.moveDown(0.8);
  const y = doc.y;
  doc.save();
  doc.rect(doc.page.margins.left, y + 2, 4, 15).fill(COLORS.coral);
  doc.restore();
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(COLORS.green)
    .text(safePdfText(title), doc.page.margins.left + 12, y, {
      width: doc.page.width - doc.page.margins.left - doc.page.margins.right - 12,
    });
  doc.moveDown(0.35);
  const lineY = doc.y;
  doc
    .strokeColor(COLORS.border)
    .lineWidth(0.75)
    .moveTo(doc.page.margins.left, lineY)
    .lineTo(doc.page.width - doc.page.margins.right, lineY)
    .stroke();
  doc.moveDown(0.45);
}

function drawRefTag(doc, refText, x, y) {
  const clean = safePdfText(refText);
  if (!clean) return;
  doc.save();
  doc.font('Helvetica-Bold').fontSize(7.5);
  const tw = doc.widthOfString(clean);
  const pw = tw + 10;
  doc.roundedRect(x, y, pw, 13, 3).fill(COLORS.coral);
  doc.fillColor(COLORS.white).text(clean, x + 5, y + 3, { lineBreak: false });
  doc.restore();
}

function drawCardItem(doc, { title, body, meta, ref }) {
  const left = doc.page.margins.left;
  const maxWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const innerWidth = maxWidth - 24;

  const cleanTitle = safePdfText(title);
  const cleanBody = safePdfText(body);
  const cleanMeta = safePdfText(meta);
  const cleanRef = safePdfText(ref);

  let badgeW = 0;
  if (cleanRef) {
    doc.font('Helvetica-Bold').fontSize(7.5);
    badgeW = Math.min(180, doc.widthOfString(cleanRef) + 12);
  }
  const titleMaxW = cleanRef ? Math.max(120, innerWidth - badgeW - 10) : innerWidth;

  doc.font('Helvetica-Bold').fontSize(10);
  const titleH = cleanTitle ? doc.heightOfString(cleanTitle, { width: titleMaxW }) : 0;
  doc.font('Helvetica').fontSize(9.5);
  const bodyH = cleanBody ? doc.heightOfString(cleanBody, { width: innerWidth }) : 0;
  doc.font('Helvetica-Oblique').fontSize(8.2);
  const metaH = cleanMeta ? doc.heightOfString(cleanMeta, { width: innerWidth }) : 0;

  const boxHeight = Math.max(
    30,
    titleH + bodyH + metaH + (cleanTitle && cleanBody ? 4 : 0) + (cleanMeta ? 4 : 0) + 18
  );
  ensureSpace(doc, boxHeight + 8);

  const startY = doc.y;
  doc.save();
  doc.roundedRect(left, startY, maxWidth, boxHeight, 6).fillAndStroke(COLORS.creamLight, COLORS.border);
  doc.restore();

  let cursorY = startY + 9;
  if (cleanRef) {
    drawRefTag(doc, cleanRef, left + maxWidth - badgeW - 10, startY + 8);
  }
  if (cleanTitle) {
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor(COLORS.green)
      .text(cleanTitle, left + 12, cursorY, { width: titleMaxW });
    cursorY = doc.y + 3;
  }
  if (cleanBody) {
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor(COLORS.muted)
      .text(cleanBody, left + 12, cursorY, { width: innerWidth });
    cursorY = doc.y + 3;
  }
  if (cleanMeta) {
    doc
      .font('Helvetica-Oblique')
      .fontSize(8.2)
      .fillColor(COLORS.green)
      .text(cleanMeta, left + 12, cursorY, { width: innerWidth });
  }

  doc.y = startY + boxHeight + 8;
}

export function generateAnalysisPdfStream(recording, analysis) {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 48,
    bufferPages: true,
    info: {
      Title: safePdfText(`MinuteMind Report - ${recording.title}`),
      Author: 'MinuteMind',
      Creator: 'MinuteMind Universal Content Intelligence',
    },
  });

  const left = doc.page.margins.left;
  const pageW = doc.page.width;
  const contentW = pageW - left - doc.page.margins.right;

  // ── COVER BANNER ──
  doc.save();
  doc.rect(0, 0, pageW, 215).fill(COLORS.green);
  doc.rect(0, 215, pageW, 5).fill(COLORS.coral);
  doc.restore();

  drawLogo(doc, left, 40, 36);
  doc
    .font('Helvetica-Bold')
    .fontSize(20)
    .fillColor(COLORS.cream)
    .text('MinuteMind', left + 48, 43);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#D6CEBE')
    .text('UNIVERSAL CONTENT INTELLIGENCE REPORT', left + 48, 66);

  doc
    .font('Helvetica-Bold')
    .fontSize(22)
    .fillColor(COLORS.white)
    .text(safePdfText(recording.title || 'Intelligence Report'), left, 102, {
      width: contentW,
      height: 60,
      ellipsis: true,
    });

  const analysedDate = new Date(analysis.updatedAt || analysis.createdAt || Date.now()).toLocaleDateString(
    'en-US',
    { year: 'numeric', month: 'long', day: 'numeric' }
  );
  const typeLabel = recording.youtubeVideoId
    ? 'YouTube Video'
    : recording.sourceType === 'document'
    ? `Document (${(recording.fileExtension || 'FILE').replace('.', '').toUpperCase()}${
        analysis.documentType && analysis.documentType !== 'general'
          ? ` / ${analysis.documentType}`
          : ''
      })`
    : recording.sourceType.charAt(0).toUpperCase() + recording.sourceType.slice(1);

  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor(COLORS.cream)
    .text(
      safePdfText(`Content Type: ${typeLabel}   |   Analysed: ${analysedDate}`),
      left,
      174,
      { width: contentW }
    );

  // Meta bar under cover
  doc.y = 236;
  const metaParts = [];
  if (recording.originalFilename) metaParts.push(`File: ${recording.originalFilename}`);
  const durStr = formatDuration(recording.durationSeconds);
  if (durStr) metaParts.push(`Duration: ${durStr}`);
  if (analysis.processingMetadata?.pageCount)
    metaParts.push(`Pages: ${analysis.processingMetadata.pageCount}`);
  if (analysis.processingMetadata?.slideCount)
    metaParts.push(`Slides: ${analysis.processingMetadata.slideCount}`);
  if (analysis.processingMetadata?.sheetCount)
    metaParts.push(`Sheets: ${analysis.processingMetadata.sheetCount}`);
  if (analysis.processingMetadata?.wordCount)
    metaParts.push(`Words: ${analysis.processingMetadata.wordCount.toLocaleString()}`);

  if (metaParts.length > 0) {
    doc.save();
    doc.roundedRect(left, doc.y, contentW, 28, 6).fillAndStroke(COLORS.cream, COLORS.border);
    doc.restore();
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.green)
      .text(safePdfText(metaParts.join('   •   ')), left + 12, doc.y + 9, {
        width: contentW - 24,
        ellipsis: true,
      });
    doc.y += 40;
  }

  // ── EXECUTIVE SUMMARY ──
  if (analysis.overview?.summary) {
    drawSectionHeading(doc, 'Executive Summary');
    doc
      .font('Helvetica')
      .fontSize(10.2)
      .fillColor(COLORS.muted)
      .text(safePdfText(analysis.overview.summary), left, doc.y, {
        width: contentW,
        lineGap: 3,
      });
    doc.moveDown(0.5);

    if (analysis.overview.problem) {
      drawCardItem(doc, {
        title: 'Primary Problem / Challenge',
        body: analysis.overview.problem,
      });
    }
    if (analysis.overview.solution) {
      drawCardItem(doc, {
        title: 'Primary Solution / Approach',
        body: analysis.overview.solution,
      });
    }
  }

  // ── DETAILED SUMMARY ──
  if (analysis.detailedSummary) {
    drawSectionHeading(doc, 'Detailed Summary');
    doc
      .font('Helvetica')
      .fontSize(9.8)
      .fillColor(COLORS.muted)
      .text(safePdfText(analysis.detailedSummary), left, doc.y, {
        width: contentW,
        lineGap: 2.5,
      });
    doc.moveDown(0.4);
  }

  // ── KEY POINTS ──
  if (analysis.keyPoints?.length > 0) {
    drawSectionHeading(doc, 'Key Points');
    for (const kp of analysis.keyPoints) {
      drawCardItem(doc, {
        title: kp.title || '',
        body: kp.text,
        ref: kp.sourceRef || kp.timestamp || '',
      });
    }
  }

  // ── IMPORTANT CONCEPTS ──
  if (analysis.concepts?.length > 0) {
    drawSectionHeading(doc, 'Important Concepts');
    for (const c of analysis.concepts) {
      drawCardItem(doc, {
        title: c.name,
        body: c.explanation,
        ref: c.sourceRef || '',
      });
    }
  }

  // ── TOPICS & SUBTOPICS ──
  if (analysis.topics?.length > 0) {
    drawSectionHeading(doc, 'Topics & Subtopics');
    for (const t of analysis.topics) {
      drawCardItem(doc, {
        title: t.name,
        body: t.explanation || '',
        meta: t.range ? `Timeframe: ${t.range}` : '',
        ref: t.sourceRef || t.timestamps?.[0] || '',
      });
    }
  }

  // ── PROBLEMS & SOLUTIONS ──
  if (analysis.problemsIdentified?.length > 0) {
    drawSectionHeading(doc, 'Problems Identified');
    for (const p of analysis.problemsIdentified) {
      drawCardItem(doc, {
        title: p.title,
        body: p.explanation,
        ref: p.sourceRef || p.timestamp || '',
      });
    }
  }

  if (analysis.proposedSolutions?.length > 0) {
    drawSectionHeading(doc, 'Proposed Solutions');
    for (const s of analysis.proposedSolutions) {
      drawCardItem(doc, {
        title: s.title,
        body: s.explanation,
        ref: s.sourceRef || s.timestamp || '',
      });
    }
  }

  // ── DECISIONS & CONCLUSIONS ──
  if (analysis.decisions?.length > 0) {
    drawSectionHeading(doc, 'Decisions & Conclusions');
    for (const d of analysis.decisions) {
      drawCardItem(doc, {
        title: d.title,
        body: d.detail,
        ref: d.sourceRef || d.timestamp || '',
      });
    }
  }

  // ── RECOMMENDATIONS ──
  if (analysis.recommendations?.length > 0) {
    drawSectionHeading(doc, 'Recommendations');
    for (const r of analysis.recommendations) {
      drawCardItem(doc, {
        title: r.title,
        body: r.detail,
        ref: r.sourceRef || '',
      });
    }
  }

  // ── ACTION ITEMS ──
  if (analysis.actionItems?.length > 0) {
    drawSectionHeading(doc, 'Action Items');
    for (const a of analysis.actionItems) {
      drawCardItem(doc, {
        title: a.task,
        meta: `Owner: ${a.owner || 'Unassigned'}   |   Deadline: ${a.deadline || 'Not specified'}`,
        ref: a.sourceRef || a.timestamp || '',
      });
    }
  }

  // ── FIGURES, DATES & STATISTICS ──
  if (analysis.figuresAndStats?.length > 0) {
    drawSectionHeading(doc, 'Dates, Figures & Statistics');
    for (const f of analysis.figuresAndStats) {
      drawCardItem(doc, {
        title: `${f.label}: ${f.value}`,
        body: f.context || '',
        ref: f.sourceRef || '',
      });
    }
  }

  // ── ENTITIES / MENTIONS ──
  if (analysis.mentions?.length > 0) {
    drawSectionHeading(doc, 'Important Names & Entities');
    for (const m of analysis.mentions) {
      drawCardItem(doc, {
        title: `${m.person}${m.entityType ? ` (${m.entityType})` : ''}`,
        body: m.context || '',
        ref: m.sourceRef || m.timestamp || '',
      });
    }
  }

  // ── QUESTIONS & ANSWERS ──
  if (analysis.questionsAndAnswers?.length > 0) {
    drawSectionHeading(doc, 'Questions & Answers');
    for (const q of analysis.questionsAndAnswers) {
      drawCardItem(doc, {
        title: `Q: ${q.question}`,
        body: q.answer ? `A: ${q.answer}` : '',
        ref: q.sourceRef || '',
      });
    }
  }

  // ── RISKS & LIMITATIONS ──
  if (analysis.risksAndLimitations?.length > 0) {
    drawSectionHeading(doc, 'Risks & Limitations');
    for (const r of analysis.risksAndLimitations) {
      drawCardItem(doc, {
        title: r.title,
        body: r.detail,
        ref: r.sourceRef || '',
      });
    }
  }

  // ── ADDITIONAL INSIGHTS ──
  if (analysis.additionalInsights?.length > 0) {
    drawSectionHeading(doc, 'Additional Insights');
    for (const insight of analysis.additionalInsights) {
      ensureSpace(doc, 22);
      doc
        .font('Helvetica')
        .fontSize(9.6)
        .fillColor(COLORS.muted)
        .text(safePdfText(`- ${insight}`), left + 6, doc.y, {
          width: contentW - 12,
        });
      doc.moveDown(0.35);
    }
  }

  // ── FINAL SOURCE INFO SECTION ──
  drawSectionHeading(doc, 'Source Information');
  const sourceLines = [
    `Title: ${recording.title}`,
    recording.originalFilename ? `Original Filename: ${recording.originalFilename}` : null,
    `Content Type: ${typeLabel}`,
    recording.mediaUrl ? `Source URL: ${recording.mediaUrl}` : null,
    `Analysis Generated: ${analysedDate}`,
    'Report generated by MinuteMind from saved AI analysis.',
  ].filter(Boolean);

  drawCardItem(doc, {
    body: sourceLines.join('\n'),
  });

  // ── RUNNING HEADER & FOOTER WITH PAGE NUMBERS ──
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    const pageNum = i - range.start + 1;

    if (pageNum > 1) {
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(
          safePdfText(`MinuteMind  |  ${recording.title}`),
          left,
          20,
          { width: contentW, align: 'left', ellipsis: true, lineBreak: false }
        );
      doc
        .strokeColor(COLORS.border)
        .lineWidth(0.5)
        .moveTo(left, 32)
        .lineTo(pageW - doc.page.margins.right, 32)
        .stroke();
    }

    const footerY = doc.page.height - 32;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(
        'Generated by MinuteMind  -  Don\'t consume everything. Understand what matters.',
        left,
        footerY,
        { width: contentW - 70, align: 'left', lineBreak: false }
      );
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(COLORS.green)
      .text(`Page ${pageNum} of ${range.count}`, left, footerY, {
        width: contentW,
        align: 'right',
        lineBreak: false,
      });
  }

  doc.end();
  return doc;
}
