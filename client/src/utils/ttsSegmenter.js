const QUOTE_RE = /([“「『][^”」』\n]+[”」』])/g;
const EXACT_QUOTE_RE = /^[“「『]([^”」』\n]+)[”」』]$/;
const DECOR_ICON_RE = /[👉⚡✦🔹][ \t]*/gu;
const HAS_ALNUM_OR_LETTER_RE = /[\p{L}\p{N}]/u;
const SENTENCE_SPLIT_RE = /[^。！？；\n]+[。！？；\n]*[”」』]*|[。！？；\n]+[”」』]*/g;
const END_PUNCT_RE = /[。！？；，、：…—.!?,;:][”」』]?$/;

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
  return END_PUNCT_RE.test(a) ? `${a}${b}` : `${a}，${b}`;
}

function joinLines(lines) {
  return lines.reduce((acc, line) => (acc ? joinSameRoleText(acc, line) : line), '');
}

/**
 * 将叙事文本切分为旁白（narrator）与对白（dialogue）语音队列片段。
 */
export function segmentNarrativeToVoiceChunks(rawText, options = {}) {
  const singleVoice = Boolean(options?.singleVoice);
  const fastFirstChunk = options?.fastFirstChunk !== false;
  const minMergeLength = Number.isFinite(Number(options?.minMergeLength))
    ? Math.max(0, Number(options.minMergeLength))
    : 8;
  const defaultMaxChunkLength = singleVoice ? 220 : 160;
  const hasCustomMax =
    options?.maxChunkLength !== undefined &&
    options?.maxChunkLength !== null &&
    Number.isFinite(Number(options.maxChunkLength));
  const maxChunkLength = hasCustomMax
    ? Math.max(1, Number(options.maxChunkLength))
    : defaultMaxChunkLength;

  const cleaned = cleanNarrativeForTts(rawText);
  if (!cleaned) return [];

  if (singleVoice) {
    const lines = cleaned
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const fullText = joinLines(lines);
    if (!fullText || !HAS_ALNUM_OR_LETTER_RE.test(fullText)) return [];

    let parts = null;
    if (fastFirstChunk && fullText.length > 55 && maxChunkLength > 55) {
      const limit = Math.min(55, fullText.length);
      for (let i = 10; i < limit; i += 1) {
        if (/[。！？；]/.test(fullText[i])) {
          let splitEnd = i + 1;
          if (splitEnd < fullText.length && /[”」』]/.test(fullText[splitEnd])) {
            splitEnd += 1;
          }
          const first = fullText.slice(0, splitEnd).trim();
          const rest = fullText.slice(splitEnd).trim();
          if (first && HAS_ALNUM_OR_LETTER_RE.test(first) && rest && HAS_ALNUM_OR_LETTER_RE.test(rest)) {
            parts = [first, ...splitLongText(rest, maxChunkLength)];
          }
          break;
        }
      }
    }

    if (!parts) {
      parts = splitLongText(fullText, maxChunkLength);
    }

    return parts
      .filter((part) => part && HAS_ALNUM_OR_LETTER_RE.test(part))
      .map((text, index) => ({ index, role: 'narrator', text }));
  }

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
      const lines = token
        .split('\n')
        .map((subLine) => subLine.trim())
        .filter((text) => text && HAS_ALNUM_OR_LETTER_RE.test(text));
      if (lines.length > 0) {
        rawChunks.push({ role: 'narrator', text: joinLines(lines) });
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
