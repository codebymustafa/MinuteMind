import Groq from 'groq-sdk';

const ANALYSIS_SYSTEM_PROMPT = `You are MinuteMind's AI Intelligence Engine.
Analyze the provided timestamped transcript and return ONLY a valid JSON object matching this exact structure:
{
  "overview": {
    "summary": "Detailed, informative executive summary (approximately 250-350 words for sufficiently long recordings, or proportionally concise for short recordings) covering the central subject, key discussion points, conclusions, important names/dates/terms, and overall outcome.",
    "problem": "Main problem or challenge discussed (or 'None explicitly identified' if none).",
    "solution": "Main solution proposed (or 'None explicitly proposed' if none)."
  },
  "topics": [
    { "name": "Topic title", "explanation": "Short explanation", "range": "MM:SS - MM:SS", "timestamps": ["MM:SS"] }
  ],
  "keyPoints": [
    { "title": "Short title", "timestamp": "MM:SS", "text": "Key observation or fact" }
  ],
  "decisions": [
    { "title": "Decision title", "timestamp": "MM:SS", "detail": "What was decided" }
  ],
  "actionItems": [
    { "task": "Task description", "owner": "Person name or 'Unassigned'", "deadline": "Deadline or 'Not specified'", "timestamp": "MM:SS" }
  ],
  "mentions": [
    { "person": "Name/Entity", "entityType": "Person|Organization|Tool|Location", "timestamp": "MM:SS", "context": "Surrounding context" }
  ],
  "problemsIdentified": [
    { "title": "Problem title", "explanation": "Details", "timestamp": "MM:SS" }
  ],
  "proposedSolutions": [
    { "title": "Solution title", "explanation": "Details", "timestamp": "MM:SS" }
  ],
  "additionalInsights": ["Notable pattern or unresolved question"]
}

STRICT GROUNDING RULES:
- Base everything ONLY on the provided transcript.
- Never invent decisions, deadlines, or responsible people. If none exist, return an empty array [].
- Every timestamp must come from the transcript.`;

function formatTranscriptForPrompt(segments) {
  return segments.map((s) => `[${s.timestamp}] ${s.text}`).join('\n');
}

function chunkTranscriptSegments(segments, maxChars = 12000) {
  const chunks = [];
  let current = [];
  let currentLen = 0;

  for (const seg of segments) {
    const lineLen = seg.text.length + 15;
    if (currentLen + lineLen > maxChars && current.length > 0) {
      chunks.push(current);
      current = [];
      currentLen = 0;
    }
    current.push(seg);
    currentLen += lineLen;
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

function validateAndNormalizeAnalysis(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('AI returned invalid analysis structure.');
  }

  return {
    overview: {
      summary: String(raw.overview?.summary || 'Summary unavailable.'),
      problem: String(raw.overview?.problem || 'None explicitly identified.'),
      solution: String(raw.overview?.solution || 'None explicitly proposed.'),
    },
    topics: Array.isArray(raw.topics)
      ? raw.topics
          .filter((t) => t && t.name)
          .map((t) => ({
            name: String(t.name),
            explanation: String(t.explanation || ''),
            range: String(t.range || ''),
            timestamps: Array.isArray(t.timestamps) ? t.timestamps.map(String) : [],
          }))
      : [],
    keyPoints: Array.isArray(raw.keyPoints)
      ? raw.keyPoints
          .filter((k) => k && k.text)
          .map((k) => ({
            title: String(k.title || ''),
            timestamp: String(k.timestamp || ''),
            text: String(k.text),
          }))
      : [],
    decisions: Array.isArray(raw.decisions)
      ? raw.decisions
          .filter((d) => d && d.title)
          .map((d) => ({
            title: String(d.title),
            timestamp: String(d.timestamp || ''),
            detail: String(d.detail || ''),
          }))
      : [],
    actionItems: Array.isArray(raw.actionItems)
      ? raw.actionItems
          .filter((a) => a && a.task)
          .map((a) => ({
            task: String(a.task),
            owner: String(a.owner || 'Unassigned'),
            deadline: String(a.deadline || 'Not specified'),
            timestamp: String(a.timestamp || ''),
          }))
      : [],
    mentions: Array.isArray(raw.mentions)
      ? raw.mentions
          .filter((m) => m && m.person)
          .map((m) => ({
            person: String(m.person),
            entityType: String(m.entityType || 'Person'),
            timestamp: String(m.timestamp || ''),
            context: String(m.context || ''),
          }))
      : [],
    problemsIdentified: Array.isArray(raw.problemsIdentified)
      ? raw.problemsIdentified
          .filter((p) => p && p.title)
          .map((p) => ({
            title: String(p.title),
            explanation: String(p.explanation || ''),
            timestamp: String(p.timestamp || ''),
          }))
      : [],
    proposedSolutions: Array.isArray(raw.proposedSolutions)
      ? raw.proposedSolutions
          .filter((s) => s && s.title)
          .map((s) => ({
            title: String(s.title),
            explanation: String(s.explanation || ''),
            timestamp: String(s.timestamp || ''),
          }))
      : [],
    additionalInsights: Array.isArray(raw.additionalInsights)
      ? raw.additionalInsights.map(String)
      : [],
  };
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
        { role: 'system', content: ANALYSIS_SYSTEM_PROMPT },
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
    } catch (parseErr) {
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

export async function generateIntelligenceReport(segments, title) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured.');
  }

  const groq = new Groq({ apiKey });
  const model = process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-20b';
  const chunks = chunkTranscriptSegments(segments);

  if (chunks.length === 1) {
    const prompt = `Recording Title: "${title}"\n\nTranscript:\n${formatTranscriptForPrompt(chunks[0])}`;
    const raw = await callGroqJson(groq, model, prompt);
    return {
      ...validateAndNormalizeAnalysis(raw),
      model,
      chunkCount: 1,
    };
  }

  // Hierarchical aggregation for long transcripts
  const partialReports = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const prompt = `Recording Title: "${title}" (Part ${i + 1} of ${chunks.length})\n\nTranscript:\n${formatTranscriptForPrompt(chunks[i])}`;
    const raw = await callGroqJson(groq, model, prompt);
    partialReports.push(validateAndNormalizeAnalysis(raw));
  }

  const mergePrompt = `Combine these ${partialReports.length} partial analyses of "${title}" into one cohesive, deduplicated Intelligence Report JSON:\n${JSON.stringify(partialReports)}`;
  const mergedRaw = await callGroqJson(groq, model, mergePrompt);

  return {
    ...validateAndNormalizeAnalysis(mergedRaw),
    model,
    chunkCount: chunks.length,
  };
}
