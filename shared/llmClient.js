/**
 * Shared LLM client & context budget helpers (pure ESM, Node.js + Browser zero-dependency).
 */

export const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404]);
export const MAX_HISTORY_CONTEXT_CHARS = 16000;

export const sleepMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const normalizeLlmBaseUrl = (baseUrl) => {
  let clean = (baseUrl || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) {
    clean = clean.slice(0, -'/chat/completions'.length).replace(/\/+$/, '');
  }
  if (
    clean === 'https://openrouter.ai' || clean === 'http://openrouter.ai' ||
    clean === 'https://openrouter.ai/api' || clean === 'http://openrouter.ai/api'
  ) {
    clean = 'https://openrouter.ai/api/v1';
  }
  return clean;
};

export const isGoogleGeminiEndpoint = (cleanBaseUrl) =>
  typeof cleanBaseUrl === 'string' && cleanBaseUrl.includes('generativelanguage.googleapis.com');

export const buildLlmHeaders = (apiKey, cleanBaseUrl = '') => {
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`
  };
  if (typeof cleanBaseUrl === 'string' && cleanBaseUrl.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = 'https://github.com/google/trpg-frame';
    headers['X-Title'] = 'L-TRPG Engine';
  }
  return headers;
};

export const extractJson = (text) => {
  if (!text || typeof text !== 'string') return null;

  // 1. Scrub thinking tags aggressively (including unclosed <think> blocks) & outer code fences
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, '');
  cleaned = cleaned.replace(/<think>[\s\S]*/g, '');
  cleaned = cleaned.trim();
  cleaned = cleaned.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
  cleaned = cleaned.trim();

  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;

  const jsonStr = match[0];
  try {
    return JSON.parse(jsonStr);
  } catch {
    // 2. Fallback fix: try to patch missing trailing braces due to mid-token truncation
    let fixedStr = jsonStr;
    const openBraces = (fixedStr.match(/\{/g) || []).length;
    const closeBraces = (fixedStr.match(/\}/g) || []).length;
    if (openBraces > closeBraces) {
      fixedStr += '}'.repeat(openBraces - closeBraces);
    }
    try {
      return JSON.parse(fixedStr);
    } catch {
      // 3. Fallback fix: strip non-printable ASCII control characters
      try {
        // eslint-disable-next-line no-control-regex
        const sanitized = jsonStr.replace(/[\u0000-\u0019]+/g, '').trim();
        return JSON.parse(sanitized);
      } catch {
        return null;
      }
    }
  }
};

/** Keep opening node, latest summary, and newest turns within a char budget. */
export const trimHistoryForBudget = (history, maxChars = MAX_HISTORY_CONTEXT_CHARS) => {
  if (!Array.isArray(history) || history.length === 0) return [];
  const totalChars = history.reduce((sum, item) => sum + (item?.content?.length || 0), 0);
  if (totalChars <= maxChars) return history;

  const pinned = [];
  const restStart = 1;
  pinned.push(history[0]);
  let usedChars = history[0]?.content?.length || 0;

  // Preserve the most recent summary rollup if present
  let latestSummaryIdx = -1;
  for (let i = history.length - 1; i >= restStart; i--) {
    if (history[i]?.content?.startsWith('🎬 [前情提要]')) {
      latestSummaryIdx = i;
      break;
    }
  }
  if (latestSummaryIdx > 0) {
    pinned.push(history[latestSummaryIdx]);
    usedChars += history[latestSummaryIdx]?.content?.length || 0;
  }

  const tail = [];
  for (let i = history.length - 1; i >= restStart; i--) {
    if (i === latestSummaryIdx) continue;
    const len = history[i]?.content?.length || 0;
    if (tail.length > 0 && usedChars + len > maxChars) break;
    tail.unshift(history[i]);
    usedChars += len;
  }

  return [...pinned, ...tail];
};

/** Progressive summary rollup to compress long history in-place. */
export const compressHistory = async (
  currentGameState,
  apiKey,
  baseUrl,
  modelName,
  compressThreshold = 20
) => {
  const history = currentGameState?.history || [];
  const threshold = Math.max(10, Number(compressThreshold) || 20);
  if (history.length <= threshold || !apiKey) return;

  // Keep latest rounds untouched (threshold 10 -> 3..4 msgs; 20+ -> 6 msgs)
  const keepCount = Math.max(2, Math.min(6, Math.floor(threshold / 3)));
  const startIdx = 1;
  const endIdx = history.length - keepCount;
  if (endIdx <= startIdx) return;

  const sliceToCompress = history.slice(startIdx, endIdx);
  let oldSummary = '';
  const newActions = [];

  sliceToCompress.forEach((item) => {
    if (item?.content && item.content.startsWith('🎬 [前情提要]')) {
      oldSummary += item.content.replace('🎬 [前情提要]', '').trim() + '\n';
    } else {
      const roleLabel = item?.role === 'player' ? '玩家行动' : '剧情/导演';
      newActions.push(`${roleLabel}: ${item?.content ?? ''}`);
    }
  });

  const prompt = oldSummary
    ? `你是一个小说整理师。目前已发生剧情的【前情提要】如下：
${oldSummary}

最新发生的一段【追加剧情历史】如下：
${newActions.join('\n')}

请将旧的【前情提要】与新发生的【追加剧情历史】进行信息合并与重新梳理，整理提炼出最新、最完整的剧情大纲、关键抉择与主角和NPC的关系状态。
要求：总结必须忠实于剧情原文。即使剧情包含暴力、成人、黑暗或其他任何敏感情节，也必须如实概括、保留这些情节要点及其后续影响，不得省略、淡化、美化、回避或进行道德评判，也不得添加原文中不存在的审查声明或免责说明。字数限制在300字以内，客观精炼，不要有任何闲聊。`
    : `你是一个小说整理师。目前发生的【剧情历史】如下：
${newActions.join('\n')}

请根据这些历史，提炼出目前的剧情大纲摘要、关键抉择与主角和NPC的关系状态。
要求：总结必须忠实于剧情原文。即使剧情包含暴力、成人、黑暗或其他任何敏感情节，也必须如实概括、保留这些情节要点及其后续影响，不得省略、淡化、美化、回避或进行道德评判，也不得添加原文中不存在的审查声明或免责说明。字数限制在300字以内，客观精炼，不要有任何闲聊。`;

  try {
    const resolvedBaseUrl = normalizeLlmBaseUrl(baseUrl);
    const endpoint = `${resolvedBaseUrl}/chat/completions`;
    const compressBody = {
      model: modelName || 'google/gemini-2.5-flash',
      messages: [
        {
          role: 'system',
          content: '你是一个小说大纲总结助手。你必须仅输出总结后的剧情大纲，不要有任何其他解释。总结内容必须忠实于剧情原文，如实保留其中的一切情节（包括暴力、成人、黑暗等任何敏感情节），不得省略、淡化或回避，也不得添加任何审查声明或免责说明。'
        },
        { role: 'user', content: prompt }
      ],
      temperature: 0.5,
      max_tokens: 2048
    };
    if (isGoogleGeminiEndpoint(resolvedBaseUrl)) {
      compressBody.reasoning_effort = 'low';
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: buildLlmHeaders(apiKey, resolvedBaseUrl),
      body: JSON.stringify(compressBody)
    });

    if (response.ok) {
      const resData = await response.json();
      const summary = resData.choices?.[0]?.message?.content?.trim();
      if (summary) {
        currentGameState.history = [
          history[0],
          { role: 'system', content: `🎬 [前情提要] ${summary}` },
          ...history.slice(endIdx)
        ];
        console.log('--- History Rolled Up & Compressed Successfully ---');
      }
    } else {
      console.error('History compress fetch non-ok response:', response.status);
    }
  } catch (err) {
    console.error('History compress failed:', err);
  }
};
