import { DEFAULT_STORIES } from '../data/defaultStories';
import {
  reconcileGameStateWithStory,
  sanitizeTrackerState,
  getEffectiveAttrMax,
  applyAttributeMaxChanges,
  VALID_DISPOSITIONS,
  resolveFallbackDisposition,
  isDossierEnabledStory
} from '../utils/gameState';
import {
  resolveFateRoll,
  evaluateChaosOracle,
  advanceWorldClocks,
  buildDirectorChaosPromptBlock,
  enforceFateOutcomeGuard
} from '../utils/chaosEngine';
import {
  createEmptyPlayerDossier,
  applyDossierChanges,
  sanitizeNarrativeText
} from '../utils/dossierEngine';
import {
  createCompendiumLookup,
  buildCompendiumContextBlock
} from '../utils/jiuyinCompendium';

const CUSTOM_STORIES_STORAGE_KEY = 'ltrpg_custom_stories';

export const getStoredCustomStories = () => {
  try {
    const raw = localStorage.getItem(CUSTOM_STORIES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveCustomStory = (story) => {
  if (!story || !story.id) return;
  const current = getStoredCustomStories();
  const existingIdx = current.findIndex(s => s.id === story.id);
  let updated;
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = story;
  } else {
    updated = [story, ...current];
  }
  localStorage.setItem(CUSTOM_STORIES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const getAvailableStories = () => {
  const custom = getStoredCustomStories();
  const customIds = new Set(custom.map(s => s.id));
  const builtIn = DEFAULT_STORIES.filter(s => !customIds.has(s.id));
  return [...builtIn, ...custom];
};

export const getStoryDetail = (storyId) => {
  const all = getAvailableStories();
  return all.find(s => s.id === storyId) || DEFAULT_STORIES[0];
};

export const initGameState = (story) => {
  const playerAttrs = {};
  const playerAttrMax = {};
  (story.globalAttributes || []).forEach(attr => {
    playerAttrs[attr.key] = attr.default !== undefined ? attr.default : 0;
    if (attr.max !== undefined) {
      playerAttrMax[attr.key] = attr.max;
    }
  });

  const npcs = {};
  (story.npcTemplates || []).forEach(npc => {
    const status = {};
    if (npc.attributes) {
      Object.entries(npc.attributes).forEach(([k, def]) => {
        status[k] = def.default !== undefined ? def.default : (typeof def === 'object' ? 50 : def);
      });
    }
    npcs[npc.id] = {
      name: npc.name || npc.id,
      description: npc.description || '',
      location: story.startNode?.currentLocation || '未知地点',
      innerThought: '',
      shortTermGoal: '',
      longTermGoal: '',
      disposition: resolveFallbackDisposition({ disposition: npc.disposition, status }),
      stanceIntent: npc.stanceIntent || '',
      status
    };
  });

  const activeNpcs = Array.isArray(story.startNode?.activeNpcs) ? [...story.startNode.activeNpcs] : [];

  const initialHistory = [];
  if (story.startNode?.text) {
    initialHistory.push({
      role: 'director',
      content: story.startNode.text
    });
  }

  const rawChoices = Array.isArray(story.startNode?.choices) ? story.startNode.choices : [];
  const choices = rawChoices.map(c => typeof c === 'string' ? { text: c } : c);

  const gameState = {
    storyId: story.id,
    playerAttributes: playerAttrs,
    playerAttributeMax: playerAttrMax,
    npcs,
    activeNpcs,
    history: initialHistory,
    triggeredEvents: [],
    currentTime: story.startNode?.currentTime || '第1天 开始',
    currentLocation: story.startNode?.currentLocation || '起始地点',
    questStatus: story.startNode?.questStatus || '探索世界',
    playerInnerThought: '',
    playerShortTermGoal: '',
    playerLongTermGoal: '',
    turnCount: 0,
    chaosLevel: 20,
    chaosCooldown: 0,
    pendingHooks: [],
    worldClocks: [],
    currentChoices: choices
  };
  if (isDossierEnabledStory(story, null)) {
    gameState.playerDossier = createEmptyPlayerDossier();
  }

  return {
    storyId: story.id,
    title: story.title,
    globalAttributes: story.globalAttributes || [],
    gameState,
    choices
  };
};

export const extractJson = (text) => {
  if (!text || typeof text !== 'string') return null;

  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
  cleaned = cleaned.trim();

  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;

  const jsonStr = match[0];
  try {
    return JSON.parse(jsonStr);
  } catch {
    let fixedStr = jsonStr;
    const openBraces = (fixedStr.match(/\{/g) || []).length;
    const closeBraces = (fixedStr.match(/\}/g) || []).length;
    if (openBraces > closeBraces) {
      fixedStr += '}'.repeat(openBraces - closeBraces);
    }
    try {
      return JSON.parse(fixedStr);
    } catch {
      try {
        // eslint-disable-next-line no-control-regex
        const sanitized = jsonStr.replace(/[\u0000-\u0019]+/g, "").trim();
        return JSON.parse(sanitized);
      } catch {
        return null;
      }
    }
  }
};

export const applyAttributeChanges = (currentGameState, story, attributeChanges) => {
  if (!attributeChanges || typeof attributeChanges !== 'object') return;

  const globalAttrs = story.globalAttributes || [];

  const updatePlayerAttr = (key, delta) => {
    const attrDef = globalAttrs.find(a => a.key === key);
    if (!attrDef) return;

    let curVal = currentGameState.playerAttributes[key] !== undefined
      ? currentGameState.playerAttributes[key]
      : (attrDef.default !== undefined ? attrDef.default : 0);
    curVal += (Number(delta) || 0);
    if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
    const effectiveMax = getEffectiveAttrMax(currentGameState, attrDef);
    if (effectiveMax !== undefined) curVal = Math.min(effectiveMax, curVal);
    currentGameState.playerAttributes[key] = curVal;
  };

  const updateNpcStatus = (npcId, key, delta) => {
    if (!currentGameState.npcs || !currentGameState.npcs[npcId]) return;
    const npcObj = currentGameState.npcs[npcId];
    if (!npcObj || !npcObj.status) return;

    let curVal = npcObj.status[key] !== undefined ? npcObj.status[key] : 0;
    curVal += (Number(delta) || 0);

    const npcTemplates = story.npcTemplates || [];
    const template = npcTemplates.find(t => t.id === npcId);
    if (template && template.attributes && template.attributes[key]) {
      const attrDef = template.attributes[key];
      if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
      if (attrDef.max !== undefined) curVal = Math.min(attrDef.max, curVal);
    }

    npcObj.status[key] = curVal;
  };

  if (attributeChanges.player && typeof attributeChanges.player === 'object') {
    Object.entries(attributeChanges.player).forEach(([key, delta]) => {
      updatePlayerAttr(key, delta);
    });
  }

  Object.entries(attributeChanges).forEach(([target, updates]) => {
    if (target === 'player') return;

    if (currentGameState.npcs && currentGameState.npcs[target] && typeof updates === 'object' && updates !== null) {
      Object.entries(updates).forEach(([key, delta]) => {
        updateNpcStatus(target, key, delta);
      });
    } else if (globalAttrs.some(a => a.key === target) && !isNaN(Number(updates))) {
      updatePlayerAttr(target, updates);
    }
  });
};

export const evaluateActiveTriggers = (currentGameState, story, playerInput) => {
  const triggers = story.triggers || [];
  if (triggers.length === 0) return { activePromptsText: '', matchedTriggers: [] };

  if (!Array.isArray(currentGameState.triggeredEvents)) {
    currentGameState.triggeredEvents = [];
  }

  const activePrompts = [];
  const matchedTriggers = [];

  for (const trigger of triggers) {
    if (trigger.once && currentGameState.triggeredEvents.includes(trigger.id)) {
      continue;
    }

    const cond = trigger.conditions || {};
    let allSatisfied = true;

    if (cond.location) {
      const curLoc = currentGameState.currentLocation || '';
      if (curLoc !== cond.location && !curLoc.includes(cond.location)) {
        allSatisfied = false;
      }
    }

    if (cond.time && allSatisfied) {
      const curTime = currentGameState.currentTime || '';
      if (curTime !== cond.time && !curTime.includes(cond.time)) {
        allSatisfied = false;
      }
    }

    const rawKeyword = cond.contains !== undefined ? cond.contains : cond.keyword;
    if (rawKeyword && allSatisfied) {
      const inputVal = (playerInput || '').toLowerCase();
      if (Array.isArray(rawKeyword)) {
        const matched = rawKeyword.some(kw => inputVal.includes((kw || '').toLowerCase()));
        if (!matched) allSatisfied = false;
      } else {
        const targetKw = String(rawKeyword).toLowerCase();
        if (!inputVal.includes(targetKw)) allSatisfied = false;
      }
    }

    if (cond.attributes && allSatisfied) {
      const pAttrs = currentGameState.playerAttributes || {};
      for (const [attrKey, rules] of Object.entries(cond.attributes)) {
        const val = pAttrs[attrKey] !== undefined ? pAttrs[attrKey] : 0;
        if (typeof rules === 'object' && rules !== null) {
          for (const [op, targetVal] of Object.entries(rules)) {
            const numTarget = Number(targetVal);
            if (op === '>' && !(val > numTarget)) allSatisfied = false;
            else if (op === '<' && !(val < numTarget)) allSatisfied = false;
            else if (op === '>=' && !(val >= numTarget)) allSatisfied = false;
            else if (op === '<=' && !(val <= numTarget)) allSatisfied = false;
            else if ((op === '=' || op === '==') && !(val === numTarget)) allSatisfied = false;
          }
        }
      }
    }

    if (allSatisfied) {
      activePrompts.push(`【突发剧情触发器 - ${trigger.id}】: ${trigger.prompt}`);
      matchedTriggers.push(trigger);
      currentGameState.triggeredEvents.push(trigger.id);
    }
  }

  return {
    activePromptsText: activePrompts.length > 0 ? `\n\n【注意：以下剧情触发器当前被激活，你必须优先响应并将其自然编织进当前演义中】：\n${activePrompts.join('\n')}` : '',
    matchedTriggers
  };
};

export const normalizeBaseUrl = (baseUrl) => {
  let clean = (baseUrl || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) {
    clean = clean.slice(0, -'/chat/completions'.length).replace(/\/+$/, '');
  }
  if (clean === 'https://openrouter.ai' || clean === 'http://openrouter.ai' ||
      clean === 'https://openrouter.ai/api' || clean === 'http://openrouter.ai/api') {
    clean = 'https://openrouter.ai/api/v1';
  }
  return clean;
};

export const compressHistory = async (currentGameState, apiKey, baseUrl, modelName, compressThreshold = 20) => {
  const history = currentGameState.history || [];
  const threshold = Math.max(10, Number(compressThreshold) || 20);
  if (history.length <= threshold || !apiKey) return;

  const keepCount = Math.max(2, Math.min(6, Math.floor(threshold / 3)));
  const startIdx = 1;
  const endIdx = history.length - keepCount;
  if (endIdx <= startIdx) return;

  const sliceToCompress = history.slice(startIdx, endIdx);
  let oldSummary = '';
  const newActions = [];

  sliceToCompress.forEach(item => {
    if (item.content && item.content.startsWith('🎬 [前情提要]')) {
      oldSummary += item.content.replace('🎬 [前情提要]', '').trim() + '\n';
    } else {
      const roleLabel = item.role === 'player' ? '玩家行动' : '剧情/导演';
      newActions.push(`${roleLabel}: ${item.content}`);
    }
  });

  const prompt = oldSummary
    ? `你是一个小说整理师。目前已发生剧情的【前情提要】如下：\n${oldSummary}\n最新发生的一段【追加剧情历史】如下：\n${newActions.join('\n')}\n请将旧的【前情提要】与新发生的【追加剧情历史】进行信息合并与重新梳理，整理提炼出最新、最完整的剧情大纲、关键抉择与主角和NPC的关系状态。300字以内。`
    : `你是一个小说整理师。目前发生的【剧情历史】如下：\n${newActions.join('\n')}\n请根据这些历史，提炼出目前的剧情大纲摘要、关键抉择与主角和NPC的关系状态。300字以内。`;

  try {
    const endpoint = `${normalizeBaseUrl(baseUrl)}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://github.com/google/trpg-frame',
        'X-Title': 'L-TRPG Standalone Engine'
      },
      body: JSON.stringify({
        model: modelName || 'deepseek/deepseek-chat',
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (response.ok) {
      const resData = await response.json();
      const summaryText = resData.choices?.[0]?.message?.content?.trim();
      if (summaryText) {
        currentGameState.history = [
          history[0],
          { role: 'director', content: `🎬 [前情提要]\n${summaryText}` },
          ...history.slice(endIdx)
        ];
      }
    }
  } catch (err) {
    console.warn('Standalone history compression failed:', err);
  }
};

export const fetchLLMDirector = async ({
  playerInput,
  gameState,
  story,
  apiKey,
  baseUrl,
  modelName,
  activeTriggersText,
  chaosPromptBlock,
  matchedTriggers = []
}) => {
  const currentNpcs = gameState.npcs || {};
  const npcsContext = {};
  Object.entries(currentNpcs).forEach(([id, npc]) => {
    npcsContext[id] = {
      name: npc.name || id,
      description: npc.description || '',
      location: npc.location || gameState.currentLocation || '未知地点',
      innerThought: npc.innerThought || '',
      shortTermGoal: npc.shortTermGoal || '',
      longTermGoal: npc.longTermGoal || '',
      disposition: VALID_DISPOSITIONS.has(npc.disposition) ? npc.disposition : resolveFallbackDisposition(npc),
      stanceIntent: npc.stanceIntent || '',
      status: npc.status || {}
    };
  });

  const effectiveChaosBlock = chaosPromptBlock !== undefined
    ? chaosPromptBlock
    : buildDirectorChaosPromptBlock({ gameState });

  const dossierEnabled = isDossierEnabledStory(story, gameState);
  const compendiumBlock = dossierEnabled
    ? buildCompendiumContextBlock({
      gameState,
      playerInput,
      matchedTriggers,
      storyId: story?.id,
      story
    })
    : '';
  const dossierPromptRules = dossierEnabled
    ? `\n\n【武学行囊与叙事隔离铁律】：
1. 交手拆招须在返回 JSON 的隐藏推演槽 "combatEval" 中暗自推演起手、变招、架挡与刚柔劲路克制（绝不写入正文与历史）。
2. "storyText" 正文与 NPC 对白严禁出现“实招、虚招、架招、怒招、阳刚属性、阴柔属性、太极相性”及“(第X层)”等机制标签与括号层数后缀，必须写出具体武学名称与传统动作白描。
3. 主角武学、内功、佩带器具与行囊物品变更须通过 "dossierChanges" 增量字段返回（无变化可省略或传 {}），优先选用参考典籍 ID；若名录外自创须守明代写实武侠且填齐招式结构。`
    : '';
  const dossierSchemaBlock = dossierEnabled
    ? `
  "combatEval": { "playerMoveType": "real|feint|parry|rage|none", "enemyMoveType": "real|feint|parry|rage|none", "attrMatch": "counter|countered|even|none", "note": "20字内拆招手记" },
  "dossierChanges": {},`
    : '';

  const systemPrompt = `你是一个高自由度的文字跑团 (TRPG) / 酒馆互动剧本游戏的导演与主控 GM (Game Master)。
世界观设定：${story.title}
世界观背景详情：${story.description}
全局属性规则定义：${JSON.stringify(story.globalAttributes || [])}
主角当前全套属性数值：${JSON.stringify(gameState.playerAttributes || {})}
主角当前属性上限：${JSON.stringify(gameState.playerAttributeMax || {})}
当前已知登场 NPC 状态、心声与态度：${JSON.stringify(npcsContext, null, 2)}
当前剧情时间：${gameState.currentTime || '第1天 开始'}
当前地点：${gameState.currentLocation || '未知地点'}
当前主线核心目标：${gameState.questStatus || '探索世界'}${activeTriggersText || ''}${effectiveChaosBlock ? `\n\n${effectiveChaosBlock}` : ''}${compendiumBlock ? `\n\n${compendiumBlock}` : ''}${dossierPromptRules}

请注意：日常修炼/交手/历练的属性增量应循序渐进（通常 ±1~±8）；当且仅当主角达成境界突破、修习更高阶武学/内功或锻造/换装更强兵刃、威望跨阶时，可通过 attributeMaxChanges 适当提升对应拥有 hardMax 的属性上限。clockUpdates 为可选字段，仅在需要新建或推进暗流时钟时返回。nextSuggestedChoices 须返回 3 个具体可感、互不重复的行动建议（每条 22 字以内，不剧透成败，禁含出戏机制词）。
请根据玩家的行动输入推进剧情，并必须以严格的 JSON 对象返回，不要包含 Markdown 代码块标记（如 \`\`\`json）：
{
  "storyText": "描述接下来发生的故事推进与现场情景（200-400字，文学感强，沉浸式）",${dossierSchemaBlock}
  "attributeChanges": {
    "player": { "属性名": 增减数值 },
    "npcId": { "好感度或状态名": 增减数值 }
  },
  "attributeMaxChanges": {
    "属性名": 上限增量数值
  },
  "clockUpdates": [
    { "title": "可选暗流名(12字内)", "category": "threat|faction|injury|opportunity", "segments": 4, "delta": 1, "consequence": "满格后果" }
  ],
  "nextSuggestedChoices": [
    "行动选项1",
    "行动选项2",
    "行动选项3"
  ]
}`;

  const historyMessages = (gameState.history || []).slice(-10).map(item => ({
    role: item.role === 'player' ? 'user' : 'assistant',
    content: item.content
  }));

  const endpoint = `${normalizeBaseUrl(baseUrl)}/chat/completions`;
  const modelLower = (modelName || 'deepseek/deepseek-chat').toLowerCase();
  const isReasoning = modelLower.includes('r1') || modelLower.includes('thinking') || modelLower.includes('o1') || modelLower.includes('o3');

  const requestParams = {
    model: modelName || 'deepseek/deepseek-chat',
    messages: [
      { role: 'system', content: systemPrompt },
      ...historyMessages,
      { role: 'user', content: playerInput }
    ]
  };

  if (isReasoning) {
    requestParams.temperature = 1;
  } else {
    requestParams.temperature = 0.7;
    requestParams.response_format = { type: "json_object" };
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://github.com/google/trpg-frame',
      'X-Title': 'L-TRPG Standalone Engine'
    },
    body: JSON.stringify(requestParams)
  });

  if (!response.ok) {
    let errorDetail = '';
    try {
      const errData = await response.json();
      errorDetail = errData.error?.message || (typeof errData === 'string' ? errData : JSON.stringify(errData));
    } catch {
      try {
        errorDetail = await response.text();
      } catch {}
    }
    throw new Error(`LLM API error: ${response.status} ${response.statusText}${errorDetail ? ` - ${errorDetail}` : ''}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
};

const buildTrackerDossierSummaryLine = (playerDossier) => {
  if (!playerDossier || typeof playerDossier !== 'object') return '';
  const arts = Array.isArray(playerDossier.martialArts)
    ? playerDossier.martialArts.map(a => a?.name).filter(Boolean)
    : [];
  const learnedNg = Array.isArray(playerDossier.neigong?.learned) ? playerDossier.neigong.learned : [];
  const activeNg = learnedNg.find(n => n?.id === playerDossier.neigong?.activeId) || learnedNg[0];
  const eq = playerDossier.equipment || {};
  const equipped = [eq.weapon?.name, eq.armor?.name, eq.accessory?.name].filter(Boolean);
  const gears = Array.isArray(playerDossier.bag?.gears)
    ? playerDossier.bag.gears.map(g => g?.name).filter(Boolean)
    : [];
  const items = Array.isArray(playerDossier.bag?.items)
    ? playerDossier.bag.items.map(i => `${i?.name || ''}×${Math.max(1, Number(i?.qty) || 1)}`).filter(s => !s.startsWith('×'))
    : [];
  const bagList = [...gears, ...items];
  return `\n主角只读武学行囊摘要（仅作参考，严禁修改或输出）：武学:${arts.length > 0 ? arts.join('/') : '无'} | 内功:${activeNg?.name || '无'} | 佩带:${equipped.length > 0 ? equipped.join('/') : '空'} | 行囊:${bagList.length > 0 ? bagList.join('/') : '空'}`;
};

export const fetchWorldStateTracker = async ({
  playerInput,
  storyText,
  currentGameState,
  trackerConfig,
  mainConfig
}) => {
  const resolvedApiKey = (trackerConfig?.apiKey || mainConfig.apiKey || '').trim();
  if (!resolvedApiKey) return null;

  const resolvedBaseUrl = normalizeBaseUrl(trackerConfig?.baseUrl || mainConfig.baseUrl);
  const resolvedModel = (trackerConfig?.modelName || mainConfig.modelName || 'google/gemini-2.5-flash').trim();

  const endpoint = `${resolvedBaseUrl}/chat/completions`;

  const npcsContext = {};
  Object.entries(currentGameState.npcs || {}).forEach(([id, npc]) => {
    npcsContext[id] = {
      name: npc.name || id,
      location: npc.location || currentGameState.currentLocation || '未知地点',
      innerThought: npc.innerThought || '',
      shortTermGoal: npc.shortTermGoal || '',
      longTermGoal: npc.longTermGoal || '',
      disposition: VALID_DISPOSITIONS.has(npc.disposition) ? npc.disposition : resolveFallbackDisposition(npc),
      stanceIntent: npc.stanceIntent || ''
    };
  });

  const dossierSummaryLine = currentGameState?.playerDossier
    ? buildTrackerDossierSummaryLine(currentGameState.playerDossier)
    : '';

  const systemPrompt = `你是一个高精度的 TRPG 角色心声与状态追踪器。
当前已知 NPC 参考：${JSON.stringify(npcsContext)}${dossierSummaryLine}
请阅读最新发生的这一幕：
1. 提取主角表面之下的内心OS（playerInnerThought，30字以内）；
2. 提取主角即时短期目标（playerShortTermGoal，20字以内）与长期目标（playerLongTermGoal，20字以内）；
3. 提取在场 NPC 表面之下的真实内心OS（innerThought，30字以内）、所在地（location）、短期目标（shortTermGoal）、长期目标（longTermGoal）、对主角当前态度（disposition，严格取值 friendly/neutral/wary/hostile 之一）以及即时打算（stanceIntent，20字以内）；
4. 提取当前是否推移了时间（currentTime）或变换了地点（currentLocation）以及在场NPC列表（activeNpcs）。

必须只输出如下格式的纯 JSON 对象：
{
  "currentTime": "...",
  "currentLocation": "...",
  "questStatus": "...",
  "playerInnerThought": "...",
  "playerShortTermGoal": "...",
  "playerLongTermGoal": "...",
  "activeNpcs": ["..."],
  "npcs": {
    "npcId": {
      "location": "...",
      "innerThought": "...",
      "shortTermGoal": "...",
      "longTermGoal": "...",
      "disposition": "friendly|neutral|wary|hostile",
      "stanceIntent": "..."
    }
  }
}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resolvedApiKey}`,
        'HTTP-Referer': 'https://github.com/google/trpg-frame',
        'X-Title': 'L-TRPG Standalone Tracker'
      },
      body: JSON.stringify({
        model: resolvedModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `[玩家行动]: ${playerInput}\n[剧情推演]: ${storyText}` }
        ],
        temperature: 0.3,
        response_format: { type: "json_object" }
      })
    });

    if (!response.ok) return sanitizeTrackerState(null, currentGameState);
    const resData = await response.json();
    const rawText = resData.choices?.[0]?.message?.content || '';
    const parsed = extractJson(rawText);
    return sanitizeTrackerState(parsed, currentGameState);
  } catch (err) {
    console.warn('Standalone tracker failed:', err);
    return sanitizeTrackerState(null, currentGameState);
  }
};

export const executeAction = async ({
  playerInput,
  gameState,
  story,
  config,
  stance = 'normal'
}) => {
  const currentGameState = reconcileGameStateWithStory({
    ...gameState,
    history: Array.isArray(gameState?.history) ? [...gameState.history] : []
  }, story);

  const inputStr = playerInput || '';
  const apiKey = (config?.apiKey || '').trim();
  const baseUrl = config?.baseUrl || '';
  const modelName = config?.modelName || '';
  const compressThreshold = config?.compressThreshold || 20;

  await compressHistory(currentGameState, apiKey, baseUrl, modelName, compressThreshold);
  const { activePromptsText: activeTriggersText, matchedTriggers } = evaluateActiveTriggers(currentGameState, story, inputStr);

  const nextTurnCount = (Number.isFinite(currentGameState.turnCount) ? currentGameState.turnCount : 0) + 1;
  const fateResult = resolveFateRoll({
    playerInput: inputStr,
    gameState: currentGameState,
    story,
    stance
  });
  const oracleResult = evaluateChaosOracle({
    gameState: currentGameState,
    storyId: story?.id,
    fateResult,
    stance
  });
  const preClockResult = advanceWorldClocks({
    gameState: currentGameState,
    fateResult,
    oracleResult,
    turnCount: nextTurnCount
  });
  const chaosPromptBlock = buildDirectorChaosPromptBlock({
    fateResult,
    oracleResult,
    clockResult: preClockResult,
    gameState: currentGameState
  });

  let parsed = null;
  let fallbackReason = '';

  if (apiKey) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const rawOutput = await fetchLLMDirector({
          playerInput: inputStr,
          gameState: currentGameState,
          story,
          apiKey,
          baseUrl,
          modelName,
          activeTriggersText,
          chaosPromptBlock,
          matchedTriggers
        });
        parsed = extractJson(rawOutput);
        if (parsed && parsed.storyText) break;
        fallbackReason = '大模型未按规范返回JSON格式';
      } catch (err) {
        fallbackReason = err.message || String(err);
      }
    }
  } else {
    fallbackReason = '未配置 API Key，请点击右上角 ⚙️ 设置配置';
  }

  const recordPlayerActionAndTriggers = () => {
    currentGameState.history.push({ role: 'player', content: inputStr });
    if (matchedTriggers && matchedTriggers.length > 0) {
      matchedTriggers.forEach(trig => {
        const trigTitle = trig.name || trig.id;
        currentGameState.history.push({
          role: 'trigger',
          triggerId: trig.id,
          triggerName: trigTitle,
          triggerPrompt: trig.prompt || '',
          conditions: trig.conditions || {},
          content: `突发剧情触发器【${trigTitle}】已被激活！`
        });
      });
    }
  };

  const oracleEvent = oracleResult.triggeredOracle || null;

  const dossierEnabled = isDossierEnabledStory(story, currentGameState);

  if (parsed && typeof parsed.storyText === 'string' && parsed.storyText.trim().length > 0) {
    const triggerGrants = (matchedTriggers || [])
      .map(t => t?.grantDossier)
      .filter(g => g && typeof g === 'object');

    const { guardedDirector, nearDeathTriggered } = enforceFateOutcomeGuard({
      fateResult,
      parsedDirector: parsed,
      currentGameState,
      story
    });

    applyAttributeMaxChanges(currentGameState, story, guardedDirector.attributeMaxChanges);
    applyAttributeChanges(currentGameState, story, guardedDirector.attributeChanges);

    let dossierGuardNotes = [];
    if (dossierEnabled) {
      const dossierResult = applyDossierChanges({
        gameState: currentGameState,
        dossierChanges: guardedDirector.dossierChanges,
        triggerGrants,
        fateResult,
        story,
        compendiumLookup: createCompendiumLookup()
      });
      currentGameState.playerDossier = dossierResult.nextDossier;
      const hasGearAttr = Array.isArray(story?.globalAttributes) && story.globalAttributes.some(a => a?.key === 'gear');
      if (hasGearAttr || currentGameState.playerAttributes?.gear !== undefined || dossierResult.nextGearAttr > 0) {
        currentGameState.playerAttributes.gear = dossierResult.nextGearAttr;
        if (!currentGameState.playerAttributeMax || typeof currentGameState.playerAttributeMax !== 'object') {
          currentGameState.playerAttributeMax = {};
        }
        currentGameState.playerAttributeMax.gear = dossierResult.nextGearMax;
      }
      dossierGuardNotes = dossierResult.guardNotes || [];
    }

    const finalClockResult = advanceWorldClocks({
      gameState: currentGameState,
      fateResult,
      oracleResult,
      directorClockUpdates: guardedDirector.clockUpdates,
      turnCount: nextTurnCount
    });

    if (guardedDirector.newNpc && typeof guardedDirector.newNpc === 'object' && guardedDirector.newNpc.id && guardedDirector.newNpc.name) {
      const { id, name, description, status, disposition, stanceIntent } = guardedDirector.newNpc;
      currentGameState.npcs[id] = {
        name,
        description: description || '',
        location: currentGameState.currentLocation || '当前场景',
        innerThought: '',
        shortTermGoal: '',
        longTermGoal: '',
        disposition: VALID_DISPOSITIONS.has(disposition) ? disposition : resolveFallbackDisposition({ status: status || {} }),
        stanceIntent: typeof stanceIntent === 'string' ? stanceIntent : '',
        isDynamic: true,
        status: status || {}
      };
    }

    const cleanStoryText = dossierEnabled
      ? (sanitizeNarrativeText(guardedDirector.storyText) || guardedDirector.storyText)
      : guardedDirector.storyText;

    const finalStoryText = nearDeathTriggered
      ? `${cleanStoryText}\n\n（【危殆一线生机】你气血已逼近极限，虽勉力保住一命，然稍有风吹草动便可能命悬一线。）`
      : cleanStoryText;

    currentGameState.turnCount = nextTurnCount;
    currentGameState.chaosLevel = oracleResult.nextChaosLevel;
    currentGameState.chaosCooldown = oracleResult.nextCooldown;
    currentGameState.pendingHooks = oracleResult.nextPendingHooks;
    currentGameState.worldClocks = finalClockResult.worldClocks;

    recordPlayerActionAndTriggers();
    currentGameState.history.push({
      role: 'director',
      content: finalStoryText,
      fateResult,
      oracleEvent,
      triggeredClocks: finalClockResult.triggeredClocks
    });

    const rawChoices = Array.isArray(guardedDirector.nextSuggestedChoices) ? guardedDirector.nextSuggestedChoices : [];
    const choices = rawChoices
      .map((c) => {
        if (typeof c === 'string') {
          const text = (dossierEnabled ? sanitizeNarrativeText(c) : c).trim();
          return text ? { text } : null;
        }
        if (c && typeof c === 'object' && typeof c.text === 'string') {
          const text = (dossierEnabled ? sanitizeNarrativeText(c.text) : c.text).trim();
          return text ? { ...c, text } : null;
        }
        return null;
      })
      .filter(Boolean)
      .slice(0, 3);
    currentGameState.currentChoices = choices;

    return {
      gameState: currentGameState,
      globalAttributes: story.globalAttributes,
      title: story.title,
      storyText: finalStoryText,
      choices,
      nextSuggestedChoices: choices.map(c => c.text),
      attributeChanges: guardedDirector.attributeChanges || {},
      attributeMaxChanges: guardedDirector.attributeMaxChanges || {},
      newNpc: guardedDirector.newNpc || null,
      triggeredEvents: matchedTriggers,
      fateResult,
      oracleEvent,
      clockEvents: {
        triggeredClocks: finalClockResult.triggeredClocks,
        worldClocks: finalClockResult.worldClocks
      },
      chaosLevel: currentGameState.chaosLevel,
      nearDeathTriggered,
      ...(dossierEnabled ? { dossierGuardNotes } : {}),
      isFallback: false
    };
  }

  currentGameState.turnCount = nextTurnCount;
  currentGameState.chaosLevel = oracleResult.nextChaosLevel;
  currentGameState.chaosCooldown = oracleResult.nextCooldown;
  currentGameState.pendingHooks = oracleResult.nextPendingHooks;
  currentGameState.worldClocks = preClockResult.worldClocks;

  const reasonSuffix = fallbackReason ? ` [调试详情: ${fallbackReason}]` : '';
  const FALLBACK_TEXT = `（你的这一步行动没有得到清晰的后续反馈${reasonSuffix}，但世界依然在前行。周围的人似乎都警惕起来。）`;
  recordPlayerActionAndTriggers();
  currentGameState.history.push({
    role: 'director',
    content: FALLBACK_TEXT,
    fateResult,
    oracleEvent,
    triggeredClocks: preClockResult.triggeredClocks
  });

  const safeChoices = [
    { text: "观察四周环境" },
    { text: "小心警惕地前行" }
  ];
  currentGameState.currentChoices = safeChoices;

  return {
    gameState: currentGameState,
    globalAttributes: story.globalAttributes,
    title: story.title,
    storyText: FALLBACK_TEXT,
    choices: safeChoices,
    nextSuggestedChoices: safeChoices.map(c => c.text),
    attributeChanges: {},
    newNpc: null,
    triggeredEvents: matchedTriggers || [],
    fateResult,
    oracleEvent,
    clockEvents: {
      triggeredClocks: preClockResult.triggeredClocks,
      worldClocks: preClockResult.worldClocks
    },
    chaosLevel: currentGameState.chaosLevel,
    nearDeathTriggered: false,
    isFallback: true
  };
};
