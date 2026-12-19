import Groq from 'groq-sdk';

const DOC_ANALYSIS_SYSTEM_PROMPT = `You are MinuteMind's Universal Document Intelligence Engine.
Analyze the provided structured document (with explicit source references like [Page 1], [Slide 3], [Sheet Sales], or [Section 2]) and return ONLY a valid JSON object matching this exact schema:
{
  "documentType": "academic|business|spreadsheet|presentation|contract|research|general",
  "overview": {
    "summary": "Concise, high-impact executive summary tailored to the document type (not generic filler).",
    "problem": "Primary problem, challenge, or question addressed (or '' if not applicable).",
    "solution": "Primary solution, approach, or answer presented (or '' if not applicable)."
  },
  "detailedSummary": "Thorough, well-structured detailed summary (200-400 words for substantial documents, proportionally concise for short ones) preserving key names, figures, dates, and conclusions.",
  "topics": [
    { "name": "Topic title", "explanation": "Short explanation", "sourceRef": "Page 1" }
  ],
  "concepts": [
    { "name": "Important concept or term", "explanation": "Clear explanation grounded in the document", "sourceRef": "Page 2" }
  ],
  "keyPoints": [
    { "title": "Short title", "text": "Important finding, fact, or argument", "sourceRef": "Slide 3" }
  ],
  "problemsIdentified": [
    { "title": "Problem or issue", "explanation": "Details", "sourceRef": "Page 4" }
  ],
  "proposedSolutions": [
    { "title": "Proposed solution", "explanation": "Details", "sourceRef": "Page 5" }
  ],
  "decisions": [
    { "title": "Decision or conclusion", "detail": "Details", "sourceRef": "Page 6" }
  ],
  "recommendations": [
    { "title": "Recommendation", "detail": "Details", "sourceRef": "Page 7" }
  ],
  "figuresAndStats": [
    { "label": "Metric or date label", "value": "Exact value from document", "context": "What it represents", "sourceRef": "Sheet Sales" }
  ],
  "mentions": [
    { "person": "Name/Organization/Product/Tool", "entityType": "Person|Organization|Tool|Location|Other", "context": "Why it matters", "sourceRef": "Page 1" }
  ],
  "questionsAndAnswers": [
    { "question": "Key question raised or answered by the document", "answer": "Answer grounded in the document", "sourceRef": "Page 2" }
  ],
  "risksAndLimitations": [
    { "title": "Risk, clause concern, or limitation", "detail": "Details (never give legal advice for contracts)", "sourceRef": "Page 8" }
  ],
  "actionItems": [
    { "task": "Task or obligation", "owner": "Responsible party or 'Unassigned'", "deadline": "Deadline or 'Not specified'", "sourceRef": "Section 3" }
  ],
  "additionalInsights": ["Notable cross-section insight or pattern"]
}

CONTENT-TYPE TAILORING:
- academic: emphasize concepts, key arguments, explanations, Q&A.
- research: emphasize objective, methodology, findings, figures, limitations, conclusions.
- business: emphasize findings, decisions, risks, recommendations, action items, metrics.
- spreadsheet: analyze actual sheet data, column trends, verified min/max/sum/avg statistics, anomalies; never invent missing numbers.
- presentation: capture the main message, slide-by-slide highlights, conclusions, recommendations.
- contract: identify key clauses, obligations, dates, and potential risks without claiming to give legal advice.
- general: summarize accurately using only the sections that apply.

STRICT GROUNDING RULES:
- Base EVERY claim strictly on the provided document content.
- Use exact sourceRef values matching the bracketed labels in the prompt (e.g., "Page 1", "Slide 2", "Sheet Sales", "Section 1"). NEVER invent page numbers, slide numbers, or cell references.
- Return an empty array [] for any section that is not supported by the document—do not force filler.
- Return ONLY valid JSON.`;

function formatSectionsForPrompt(sections) {
  return sections
    .map((s) => `[${s.refLabel}]${s.title ? ` ${s.title}` : ''}\n${s.content}`)
    .join('\n\n---\n\n');
}

function chunkDocumentSections(sections, maxChars = 11000) {
  const chunks = [];
  let current = [];
  let currentLen = 0;

  for (const sec of sections) {
    // If a single section exceeds maxChars, split its content cleanly preserving refLabel
    if (sec.content.length > maxChars) {
      if (current.length > 0) {
        chunks.push(current);
        current = [];
        currentLen = 0;
      }
      for (let i = 0; i < sec.content.length; i += maxChars) {
        chunks.push([
          {
            ...sec,
            content: sec.content.slice(i, i + maxChars),
          },
        ]);
      }
      continue;
    }

    const secLen = sec.content.length + sec.refLabel.length + 25;
    if (currentLen + secLen > maxChars && current.length > 0) {
      chunks.push(current);
      current = [];
      currentLen = 0;
    }
    current.push(sec);
    currentLen += secLen;
  }

  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

function extractJsonObject(text) {
  const cleaned = String(text || '')
    .replace(/^```json\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('No JSON object found in AI response');
  }
  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
}

async function repairMalformedJson(groq, model, malformedText) {
  const completion = await groq.chat.completions.create({
    model,
    messages: [
      {
        role: 'system',
        content:
          'Fix the JSON syntax error in the provided text and return ONLY the valid JSON object. Do not add new facts.',
      },
      {
        role: 'user',
        content: malformedText.slice(0, 14000),
      },
    ],
    temperature: 0,
    max_tokens: 4096,
  });
  const repaired = completion.choices?.[0]?.message?.content;
  if (!repaired) throw new Error('Empty JSON repair response');
  return extractJsonObject(repaired);
}

async function callGroqJson(groq, model, userPrompt, attempt = 1, useStrictJson = true) {
  try {
    const params = {
      model,
      messages: [
        { role: 'system', content: DOC_ANALYSIS_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
      max_tokens: 4096,
    };
    if (useStrictJson) {
      params.response_format = { type: 'json_object' };
    }

    const completion = await groq.chat.completions.create(params);
    const choice = completion.choices?.[0];
    const content = choice?.message?.content;
    if (!content) throw new Error('Empty AI response');

    try {
      return extractJsonObject(content);
    } catch {
      if (choice?.finish_reason === 'length') {
        throw new Error('AI response was truncated before completing JSON.');
      }
      return await repairMalformedJson(groq, model, content);
    }
  } catch (err) {
    const isJsonValidateErr =
      err?.status === 400 &&
      (err?.error?.code === 'json_validate_failed' ||
        String(err?.message || '').includes('json_validate_failed'));

    if (isJsonValidateErr && useStrictJson) {
      return callGroqJson(groq, model, userPrompt, attempt, false);
    }
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 1200));
      return callGroqJson(groq, model, userPrompt, attempt + 1, useStrictJson);
    }
    throw err;
  }
}

const VALID_DOC_TYPES = new Set([
  'academic',
  'business',
  'spreadsheet',
  'presentation',
  'contract',
  'research',
  'general',
]);

function normalizeDocumentAnalysis(raw, validRefs) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI returned an invalid document analysis structure.');
  }

  const sanitizeRef = (ref) => {
    const str = String(ref || '').trim();
    if (!str) return '';
    // Keep only refs that loosely match an extracted section label to avoid fabricated refs
    if (validRefs.size > 0) {
      const lower = str.toLowerCase();
      for (const known of validRefs) {
        if (lower === known.toLowerCase() || lower.startsWith(known.toLowerCase())) {
          return known;
        }
      }
      // If AI wrote "Page 3" and we have "Page 3", caught above; otherwise keep empty instead of fabricating
      return '';
    }
    return str;
  };

  const docType = String(raw.documentType || 'general').toLowerCase();

  return {
    documentType: VALID_DOC_TYPES.has(docType) ? docType : 'general',
    overview: {
      summary: String(raw.overview?.summary || 'Summary unavailable.'),
      problem: String(raw.overview?.problem || ''),
      solution: String(raw.overview?.solution || ''),
    },
    detailedSummary: String(raw.detailedSummary || ''),
    topics: Array.isArray(raw.topics)
      ? raw.topics
          .filter((t) => t && t.name)
          .map((t) => ({
            name: String(t.name),
            explanation: String(t.explanation || ''),
            range: '',
            timestamps: [],
            sourceRef: sanitizeRef(t.sourceRef),
          }))
      : [],
    concepts: Array.isArray(raw.concepts)
      ? raw.concepts
          .filter((c) => c && c.name)
          .map((c) => ({
            name: String(c.name),
            explanation: String(c.explanation || ''),
            sourceRef: sanitizeRef(c.sourceRef),
          }))
      : [],
    keyPoints: Array.isArray(raw.keyPoints)
      ? raw.keyPoints
          .filter((k) => k && k.text)
          .map((k) => ({
            title: String(k.title || ''),
            timestamp: '',
            sourceRef: sanitizeRef(k.sourceRef),
            text: String(k.text),
          }))
      : [],
    problemsIdentified: Array.isArray(raw.problemsIdentified)
      ? raw.problemsIdentified
          .filter((p) => p && p.title)
          .map((p) => ({
            title: String(p.title),
            explanation: String(p.explanation || ''),
            timestamp: '',
            sourceRef: sanitizeRef(p.sourceRef),
          }))
      : [],
    proposedSolutions: Array.isArray(raw.proposedSolutions)
      ? raw.proposedSolutions
          .filter((s) => s && s.title)
          .map((s) => ({
            title: String(s.title),
            explanation: String(s.explanation || ''),
            timestamp: '',
            sourceRef: sanitizeRef(s.sourceRef),
          }))
      : [],
    decisions: Array.isArray(raw.decisions)
      ? raw.decisions
          .filter((d) => d && d.title)
          .map((d) => ({
            title: String(d.title),
            timestamp: '',
            sourceRef: sanitizeRef(d.sourceRef),
            detail: String(d.detail || ''),
          }))
      : [],
    recommendations: Array.isArray(raw.recommendations)
      ? raw.recommendations
          .filter((r) => r && r.title)
          .map((r) => ({
            title: String(r.title),
            detail: String(r.detail || ''),
            sourceRef: sanitizeRef(r.sourceRef),
          }))
      : [],
    figuresAndStats: Array.isArray(raw.figuresAndStats)
      ? raw.figuresAndStats
          .filter((f) => f && f.label)
          .map((f) => ({
            label: String(f.label),
            value: String(f.value || ''),
            context: String(f.context || ''),
            sourceRef: sanitizeRef(f.sourceRef),
          }))
      : [],
    mentions: Array.isArray(raw.mentions)
      ? raw.mentions
          .filter((m) => m && m.person)
          .map((m) => ({
            person: String(m.person),
            entityType: String(m.entityType || 'Other'),
            timestamp: '',
            sourceRef: sanitizeRef(m.sourceRef),
            context: String(m.context || ''),
          }))
      : [],
    questionsAndAnswers: Array.isArray(raw.questionsAndAnswers)
      ? raw.questionsAndAnswers
          .filter((q) => q && q.question)
          .map((q) => ({
            question: String(q.question),
            answer: String(q.answer || ''),
            sourceRef: sanitizeRef(q.sourceRef),
          }))
      : [],
    risksAndLimitations: Array.isArray(raw.risksAndLimitations)
      ? raw.risksAndLimitations
          .filter((r) => r && r.title)
          .map((r) => ({
            title: String(r.title),
            detail: String(r.detail || ''),
            sourceRef: sanitizeRef(r.sourceRef),
          }))
      : [],
    actionItems: Array.isArray(raw.actionItems)
      ? raw.actionItems
          .filter((a) => a && a.task)
          .map((a) => ({
            task: String(a.task),
            owner: String(a.owner || 'Unassigned'),
            deadline: String(a.deadline || 'Not specified'),
            timestamp: '',
            sourceRef: sanitizeRef(a.sourceRef),
          }))
      : [],
    additionalInsights: Array.isArray(raw.additionalInsights)
      ? raw.additionalInsights.map(String)
      : [],
  };
}

export async function generateDocumentIntelligenceReport(
  sections,
  title,
  documentTypeHint
) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured.');
  }

  const groq = new Groq({ apiKey });
  const model = process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-20b';
  const validRefs = new Set(sections.map((s) => s.refLabel));
  const chunks = chunkDocumentSections(sections);

  if (chunks.length === 1) {
    const prompt = `Document Title: "${title}"\nFormat Hint: ${documentTypeHint || 'document'}\n\nExtracted Content:\n${formatSectionsForPrompt(chunks[0])}`;
    const raw = await callGroqJson(groq, model, prompt);
    return {
      ...normalizeDocumentAnalysis(raw, validRefs),
      model,
      chunkCount: 1,
    };
  }

  // Hierarchical chunking for large multi-page/multi-sheet documents
  // Cap parallel/sequential batches responsibly while never silently dropping early/late content
  const partialReports = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const prompt = `Document Title: "${title}" (Part ${i + 1} of ${chunks.length}, Format Hint: ${documentTypeHint || 'document'})\n\nExtracted Content:\n${formatSectionsForPrompt(chunks[i])}`;
    const raw = await callGroqJson(groq, model, prompt);
    partialReports.push(normalizeDocumentAnalysis(raw, validRefs));
  }

  // Compact merge payload if very large
  let toMerge = partialReports;
  while (JSON.stringify(toMerge).length > 18000 && toMerge.length > 2) {
    const nextLevel = [];
    for (let i = 0; i < toMerge.length; i += 3) {
      const group = toMerge.slice(i, i + 3);
      if (group.length === 1) {
        nextLevel.push(group[0]);
      } else {
        const subPrompt = `Merge these ${group.length} partial document analyses of "${title}" into one cohesive, deduplicated JSON report preserving valid sourceRef values:\n${JSON.stringify(group)}`;
        const subRaw = await callGroqJson(groq, model, subPrompt);
        nextLevel.push(normalizeDocumentAnalysis(subRaw, validRefs));
      }
    }
    toMerge = nextLevel;
  }

  const mergePrompt = `Combine these ${toMerge.length} partial analyses of "${title}" into one final, comprehensive, deduplicated Intelligence Report JSON preserving all valid sourceRef values:\n${JSON.stringify(toMerge)}`;
  const mergedRaw = await callGroqJson(groq, model, mergePrompt);

  return {
    ...normalizeDocumentAnalysis(mergedRaw, validRefs),
    model,
    chunkCount: chunks.length,
  };
}
