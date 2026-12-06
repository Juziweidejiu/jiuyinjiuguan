const QUOTE_RE = /([“「『][^”」』\n]+[”」』])/g;
const EXACT_QUOTE_RE = /^[“「『]([^”」』\n]+)[”」』]$/;
const DECOR_ICON_RE = /[👉⚡✦🔹][ \t]*/gu;
const HAS_ALNUM_OR_LETTER_RE = /[\p{L}\p{N}]/u;
const SENTENCE_SPLIT_RE = /[^。！？；\n]+[。！？；\n]*|[。！？；\n]+/g;
const END_PUNCT_RE = /[。！？；，、：…—.!?,;:]$/;

/**
 * 清理叙事文本中的 Markdown 语法与常见装饰图标，便于 TTS 自然朗读。
 */
export function cleanNarrativeForTts(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  const lines = rawText
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => {
      if (/^[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*$/.test(line)) return '';
      return line
        .replace(/^(?:[ \t]*>[ \t]?)+/, '')
        .replace(/^[ \t]*#{1,6}[ \t]+/, '')
        .replace(/^[ \t]*(?:[-*+]|\d+\.)[ \t]+/, '')
        .replace(DECOR_ICON_RE, '')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/(\*\*|__)(.*?)\1/g, '$2')
        .replace(/\*([^*\n]+)\*/g, '$1')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
    })
    .filter(Boolean);

  return lines.join('\n').trim();
}

function splitLongText(text, maxLen) {
  if (text.length <= maxLen) return [text];
  const sentences = text.match(SENTENCE_SPLIT_RE) || [text];
  const parts = [];
  let buf = '';

  for (const rawS of sentences) {
    const s = rawS.trim();
    if (!s) continue;
    if (buf && buf.length + s.length <= maxLen) {
      buf += s;
    } else {
      if (buf) parts.push(buf);
      if (s.length <= maxLen) {
        buf = s;
      } else {
        for (let i = 0; i < s.length; i += maxLen) {
          parts.push(s.slice(i, i + maxLen));
        }
        buf = '';
      }
    }
  }
  if (buf) parts.push(buf);
  return parts;
}

function joinSameRoleText(a, b) {
  return END_PUNCT_RE.test(a) ? `${a}${b}` : `${a} ${b}`;
}

/**
 * 将叙事文本切分为旁白（narrator）与对白（dialogue）语音队列片段。
 */
export function segmentNarrativeToVoiceChunks(rawText, options = {}) {
  const minMergeLength = Number.isFinite(Number(options?.minMergeLength))
    ? Math.max(0, Number(options.minMergeLength))
    : 8;
  const maxChunkLength = Number.isFinite(Number(options?.maxChunkLength))
    ? Math.max(1, Number(options.maxChunkLength))
    : 160;

  const cleaned = cleanNarrativeForTts(rawText);
  if (!cleaned) return [];

  const rawChunks = [];
  for (const token of cleaned.split(QUOTE_RE)) {
    if (!token) continue;
    const quoteMatch = token.match(EXACT_QUOTE_RE);
    if (quoteMatch) {
      const inner = quoteMatch[1].trim();
      if (inner && HAS_ALNUM_OR_LETTER_RE.test(inner)) {
        rawChunks.push({ role: 'dialogue', text: inner });
      }
    } else {
      for (const subLine of token.split('\n')) {
        const text = subLine.trim();
        if (text && HAS_ALNUM_OR_LETTER_RE.test(text)) {
          rawChunks.push({ role: 'narrator', text });
        }
      }
    }
  }

  const boundedChunks = [];
  for (const chunk of rawChunks) {
    for (const part of splitLongText(chunk.text, maxChunkLength)) {
      if (part && HAS_ALNUM_OR_LETTER_RE.test(part)) {
        boundedChunks.push({ role: chunk.role, text: part });
      }
    }
  }

  const merged = [];
  for (const cur of boundedChunks) {
    if (merged.length > 0) {
      const prev = merged[merged.length - 1];
      if (prev.role === cur.role && (cur.text.length < minMergeLength || prev.text.length < minMergeLength)) {
        const combined = joinSameRoleText(prev.text, cur.text);
        if (combined.length <= maxChunkLength) {
          prev.text = combined;
          continue;
        }
      }
    }
    merged.push({ ...cur });
  }

  return merged.map((chunk, index) => ({
    index,
    role: chunk.role,
    text: chunk.text
  }));
}
