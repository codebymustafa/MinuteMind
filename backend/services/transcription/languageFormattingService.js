import Groq from 'groq-sdk';

const ROMAN_URDU_LANGS = new Set(['hi', 'hindi', 'ur', 'urdu', 'pa', 'punjabi']);

function isRomanUrduEligible(lang) {
  if (!lang) return false;
  return ROMAN_URDU_LANGS.has(String(lang).trim().toLowerCase());
}

async function transliterateBatchToRomanUrdu(groq, model, segments) {
  const input = segments.map((s, idx) => ({
    index: idx,
    text: s.originalText,
  }));

  const prompt = `Transliterate the following Hindi/Urdu/Punjabi speech segments into natural Roman Urdu / Roman Punjabi (Latin script).
RULES:
- Preserve the exact original words and meaning. Do NOT translate into English.
- If the speech is Punjabi, preserve actual Punjabi vocabulary in Roman Punjabi (do not translate into Urdu).
- Keep any English words, names, and technical terms as English.
- Do NOT summarize or omit words.
- Return ONLY a JSON object: { "items": [ { "index": 0, "roman": "..." } ] }

Segments:
${JSON.stringify(input)}`;

  let content = '';
  try {
    const completion = await groq.chat.completions.create({
      model,
      messages: [
        {
          role: 'system',
          content:
            'You are a precise Hindi/Urdu/Punjabi to Roman Urdu transliterator. Return valid JSON only.',
        },
        { role: 'user', content: prompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
      max_tokens: 3000,
    });
    content = completion.choices?.[0]?.message?.content || '';
  } catch {
    const fallback = await groq.chat.completions.create({
      model,
      messages: [
        {
          role: 'system',
          content:
            'You are a precise Hindi/Urdu/Punjabi to Roman Urdu transliterator. Return valid JSON only.',
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1,
      max_tokens: 3000,
    });
    content = fallback.choices?.[0]?.message?.content || '';
  }

  const first = content.indexOf('{');
  const last = content.lastIndexOf('}');
  const parsed =
    first !== -1 && last > first ? JSON.parse(content.slice(first, last + 1)) : {};
  const map = new Map();
  if (Array.isArray(parsed.items)) {
    for (const item of parsed.items) {
      if (typeof item.index === 'number' && typeof item.roman === 'string') {
        map.set(item.index, item.roman.trim());
      }
    }
  }
  return map;
}

export async function formatTranscriptSegments(rawSegments, detectedLanguage) {
  const lang = detectedLanguage ? String(detectedLanguage).toLowerCase() : 'unknown';
  const eligible = isRomanUrduEligible(lang);

  const formatted = rawSegments.map((seg) => ({
    startSeconds: seg.startSeconds,
    endSeconds: seg.endSeconds,
    timestamp: seg.timestamp,
    text: seg.text,
    originalText: seg.text,
    displayText: seg.text,
    detectedLanguage: lang,
    displayScript: lang === 'en' || lang === 'english' ? 'latin' : 'original',
    transliterationApplied: false,
  }));

  if (!eligible || !process.env.GROQ_API_KEY) {
    return formatted;
  }

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const model = process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-20b';
  const batchSize = 20;

  for (let i = 0; i < formatted.length; i += batchSize) {
    const batch = formatted.slice(i, i + batchSize);
    try {
      const romanMap = await transliterateBatchToRomanUrdu(groq, model, batch);
      for (let j = 0; j < batch.length; j += 1) {
        const roman = romanMap.get(j);
        if (roman) {
          formatted[i + j].displayText = roman;
          formatted[i + j].displayScript = 'roman-urdu';
          formatted[i + j].transliterationApplied = true;
        }
      }
    } catch {
      // Fallback: keep originalText if transliteration batch fails
    }
  }

  return formatted;
}
