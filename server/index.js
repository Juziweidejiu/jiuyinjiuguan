import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseMarkdownStory } from './utils/storyParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const STORIES_DIR = path.join(__dirname, 'stories');

// Helpers to load stories safely with path validation
const loadStoryFile = (storyId) => {
  if (!storyId || typeof storyId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(storyId)) {
    return null;
  }
  const filePath = path.join(STORIES_DIR, `${storyId}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
};

// API: Get available stories list
app.get('/api/stories', (req, res) => {
  try {
    const files = fs.readdirSync(STORIES_DIR);
    const list = [];
    for (const file of files) {
      if (file.endsWith('.json')) {
        try {
          const data = JSON.parse(fs.readFileSync(path.join(STORIES_DIR, file), 'utf-8'));
          if (data && data.id && data.title && data.description) {
            list.push({
              id: data.id,
              title: data.title,
              description: data.description,
              globalAttributes: data.globalAttributes || [],
              npcTemplates: data.npcTemplates || [],
              startNode: data.startNode || null
            });
          }
        } catch {
          // Skip corrupted or invalid JSON files
        }
      }
    }
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Get full details of a specific story
app.get('/api/stories/:storyId', (req, res) => {
  try {
    const { storyId } = req.params;
    const story = loadStoryFile(storyId);
    if (!story) {
      return res.status(404).json({ error: '未找到指定剧本！' });
    }
    res.json(story);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Save or Update a visual story directly as structured JSON
app.post('/api/stories/save', (req, res) => {
  try {
    const story = req.body;
    if (!story || typeof story !== 'object') {
      return res.status(400).json({ error: '请提供有效的剧本数据对象！' });
    }

    const storyId = (story.id || '').trim();
    if (!storyId || !/^[a-zA-Z0-9_-]+$/.test(storyId)) {
      return res.status(400).json({ error: '剧本 ID 不合法，必须由英文字母、数字、下划线或连字符组成！' });
    }

    if (!story.title || typeof story.title !== 'string' || !story.title.trim()) {
      return res.status(400).json({ error: '剧本标题 (title) 不能为空！' });
    }

    if (!story.description || typeof story.description !== 'string' || !story.description.trim()) {
      return res.status(400).json({ error: '剧本世界观描述 (description) 不能为空！' });
    }

    // Normalize and clean story structure
    const cleanedStory = {
      id: storyId,
      title: story.title.trim(),
      description: story.description.trim(),
      globalAttributes: Array.isArray(story.globalAttributes) ? story.globalAttributes.map(attr => ({
        key: (attr.key || '').trim(),
        name: (attr.name || attr.key || '').trim(),
        default: Number.isFinite(attr.default) ? attr.default : 100,
        min: Number.isFinite(attr.min) ? attr.min : 0,
        max: Number.isFinite(attr.max) ? attr.max : 100
      })).filter(a => a.key) : [],
      npcTemplates: Array.isArray(story.npcTemplates) ? story.npcTemplates.map(npc => ({
        id: (npc.id || '').trim(),
        name: (npc.name || '').trim(),
        description: (npc.description || '').trim(),
        attributes: (npc.attributes && typeof npc.attributes === 'object') ? npc.attributes : {
          relation: { name: '好感度', default: 50, min: 0, max: 100 }
        }
      })).filter(n => n.id && n.name) : [],
      startNode: {
        text: (story.startNode?.text || '游戏开始...').trim(),
        currentTime: (story.startNode?.currentTime || '第1天 开始').trim(),
        currentLocation: (story.startNode?.currentLocation || '起始地点').trim(),
        questStatus: (story.startNode?.questStatus || '探索世界').trim(),
        activeNpcs: Array.isArray(story.startNode?.activeNpcs) ? story.startNode.activeNpcs : [],
        choices: Array.isArray(story.startNode?.choices) ? story.startNode.choices.map(c => ({
          text: (c.text || '').trim(),
          ...(c.nextNodeId ? { nextNodeId: c.nextNodeId.trim() } : {})
        })).filter(c => c.text) : []
      },
      triggers: Array.isArray(story.triggers) ? story.triggers.map(t => ({
        id: (t.id || `trig_${Date.now()}`).trim(),
        name: t.name ? t.name.trim() : undefined,
        once: Boolean(t.once),
        conditions: (t.conditions && typeof t.conditions === 'object') ? t.conditions : {},
        prompt: (t.prompt || '').trim()
      })).filter(t => t.id && t.prompt) : [],
      storyNodes: (story.storyNodes && typeof story.storyNodes === 'object') ? story.storyNodes : {}
    };

    const targetPath = path.join(STORIES_DIR, `${storyId}.json`);
    fs.writeFileSync(targetPath, JSON.stringify(cleanedStory, null, 2), 'utf-8');

    res.json({ success: true, storyId, story: cleanedStory });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Delete a story from stories directory
app.delete('/api/stories/:storyId', (req, res) => {
  try {
    const { storyId } = req.params;
    if (!storyId || !/^[a-zA-Z0-9_-]+$/.test(storyId)) {
      return res.status(400).json({ error: '剧本 ID 不合法！' });
    }
    const targetPath = path.join(STORIES_DIR, `${storyId}.json`);
    if (!fs.existsSync(targetPath)) {
      return res.status(404).json({ error: '未找到指定剧本！' });
    }
    fs.unlinkSync(targetPath);
    res.json({ success: true, message: `剧本 ${storyId} 已删除` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Import a story from Markdown text or JSON text
app.post('/api/stories/import', (req, res) => {
  try {
    const { storyId, content } = req.body;
    const scriptText = content || req.body.markdown;

    if (!storyId || !/^[a-zA-Z0-9_-]+$/.test(storyId)) {
      return res.status(400).json({ error: '剧本ID不合法，必须由英文字母、数字和下划线组成！' });
    }
    if (!scriptText || typeof scriptText !== 'string') {
      return res.status(400).json({ error: '请提供剧本的 JSON 或 Markdown 文本内容！' });
    }

    let parsedStory;
    const trimmed = scriptText.trim();
    if (trimmed.startsWith('{')) {
      try {
        parsedStory = JSON.parse(trimmed);
      } catch (err) {
        return res.status(400).json({ error: 'JSON 格式解析错误：' + err.message });
      }
    } else {
      parsedStory = parseMarkdownStory(scriptText);
    }

    parsedStory.id = storyId;

    // Securely write parsed JSON story back to server/stories/
    const targetPath = path.join(STORIES_DIR, `${storyId}.json`);
    fs.writeFileSync(targetPath, JSON.stringify(parsedStory, null, 2), 'utf-8');

    res.json({ success: true, storyId, title: parsedStory.title });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Initialize or Reset Game
app.post('/api/game/init', (req, res) => {
  try {
    const { storyId } = req.body;
    const story = loadStoryFile(storyId);
    if (!story) return res.status(404).json({ error: 'Story not found' });

    // Init Player Attributes
    const playerAttributes = {};
    story.globalAttributes.forEach(attr => {
      playerAttributes[attr.key] = attr.default;
    });

    // Init NPCs status
    const npcs = {};
    story.npcTemplates.forEach(npc => {
      const status = {};
      Object.entries(npc.attributes).forEach(([k, v]) => {
        status[k] = v.default;
      });
      npcs[npc.id] = {
        name: npc.name,
        description: npc.description,
        status
      };
    });

    const newGameState = {
      storyId,
      currentNodeId: 'start',
      playerAttributes,
      npcs,
      triggeredEvents: [],
      currentTime: story.startNode.currentTime || "第1天 开始",
      currentLocation: story.startNode.currentLocation || "诊所前大厅",
      questStatus: story.startNode.questStatus || "探索世界",
      activeNpcs: story.startNode.activeNpcs || [],
      history: [
        { role: 'system', content: story.startNode.text }
      ]
    };

    res.json({
      gameState: newGameState,
      title: story.title,
      startNode: story.startNode,
      globalAttributes: story.globalAttributes
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Make predefined choice
app.post('/api/game/choice', async (req, res) => {
  try {
    const { gameState, nextNodeId, choiceText, apiKey, baseUrl, modelName, trackerConfig } = req.body;
    if (!gameState || !gameState.storyId) return res.status(400).json({ error: 'Game state not provided or invalid' });

    const story = loadStoryFile(gameState.storyId);
    if (!story) return res.status(404).json({ error: 'Story not found' });

    const node = story.storyNodes[nextNodeId];
    if (!node) return res.status(404).json({ error: 'Node not found' });

    // Deep copy state to keep server stateless and avoid mutating incoming payload directly
    const currentGameState = JSON.parse(JSON.stringify(gameState));

    // Apply node effects using DRY helper
    if (node.effects) {
      applyAttributeChanges(currentGameState, story, node.effects);
    }

    currentGameState.currentNodeId = nextNodeId;
    currentGameState.history.push({
      role: 'player',
      content: choiceText ? `👉 选择：${choiceText}` : `👉 选择分支：${nextNodeId}`
    });
    currentGameState.history.push({ role: 'system', content: node.text });

    const { activePromptsText, matchedTriggers } = evaluateActiveTriggers(currentGameState, story, choiceText);

    // Record trigger logs in history so players are immediately aware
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

    const staticChoices = Array.isArray(node.choices) ? node.choices : [];

    // If API Key is configured, automatically trigger Director deduction to chain AI narrative onto static node
    if (apiKey) {
      let parsed = null;
      const maxRetries = 3;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const rawOutput = await fetchLLMDirector({
            playerInput: choiceText ? `（剧本分支发展：主角做出了抉择《${choiceText}》，触发剧情这一幕）` : `（剧本跳转到节点：${nextNodeId}）`,
            gameState: currentGameState,
            story,
            apiKey,
            baseUrl,
            modelName,
            activeTriggersText
          });
          parsed = extractJson(rawOutput);
          if (parsed) break;
        } catch (err) {
          console.error(`--- Choice LLM Fetch Failed on Attempt ${attempt} ---`, err);
        }
      }

      if (parsed && typeof parsed.storyText === 'string' && parsed.storyText.trim().length > 0) {
        applyAttributeChanges(currentGameState, story, parsed.attributeChanges);

        if (parsed.newNpc && typeof parsed.newNpc === 'object' && parsed.newNpc.id && parsed.newNpc.name) {
          const { id, name, description, status } = parsed.newNpc;
          currentGameState.npcs[id] = {
            name,
            description: description || '',
            status: status || {}
          };
        }

        currentGameState.history.push({ role: 'director', content: parsed.storyText });

        // Synchronize state tracker
        const trackerState = await fetchWorldStateTracker({
          playerInput: choiceText || nextNodeId,
          storyText: parsed.storyText,
          currentGameState,
          trackerConfig,
          mainConfig: { apiKey, baseUrl, modelName }
        });
        if (trackerState) {
          if (trackerState.currentTime) currentGameState.currentTime = trackerState.currentTime;
          if (trackerState.currentLocation) currentGameState.currentLocation = trackerState.currentLocation;
          if (trackerState.questStatus) currentGameState.questStatus = trackerState.questStatus;
          if (Array.isArray(trackerState.activeNpcs)) currentGameState.activeNpcs = trackerState.activeNpcs;
        }

        const rawChoices = Array.isArray(parsed.nextSuggestedChoices) ? parsed.nextSuggestedChoices : [];
        const dynamicChoices = rawChoices.map(c => typeof c === 'string' ? { text: c } : c);

        // Merge static nodes and dynamic AI choices together
        const mixedChoices = [...staticChoices, ...dynamicChoices];

        return res.json({
          gameState: currentGameState,
          nodeText: node.text,
          choices: mixedChoices,
          triggeredEvents: matchedTriggers
        });
      }
    }

    res.json({ gameState: currentGameState, nodeText: node.text, choices: staticChoices });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export const extractJson = (text) => {
  if (!text || typeof text !== 'string') return null;

  // 1. Scrub thinking tags aggressively (including unclosed <think> blocks)
  let cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, '');
  cleaned = cleaned.replace(/<think>[\s\S]*/g, '');
  cleaned = cleaned.trim();

  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;

  const jsonStr = match[0];
  try {
    return JSON.parse(jsonStr);
  } catch (err) {
    // 2. Fallback fix: try to patch missing trailing braces due to mid-token truncation
    let fixedStr = jsonStr;
    const openBraces = (fixedStr.match(/\{/g) || []).length;
    const closeBraces = (fixedStr.match(/\}/g) || []).length;
    if (openBraces > closeBraces) {
      fixedStr += '}'.repeat(openBraces - closeBraces);
    }
    try {
      return JSON.parse(fixedStr);
    } catch (innerErr) {
      // 3. Fallback fix: strip non-printable ASCII control characters
      try {
        const sanitized = jsonStr.replace(/[\u0000-\u0019]+/g, "").trim();
        return JSON.parse(sanitized);
      } catch (e) {
        return null;
      }
    }
  }
};

// Helper to apply attribute updates and clamp player attributes within script bounds
export const applyAttributeChanges = (currentGameState, story, attributeChanges) => {
  if (!attributeChanges || typeof attributeChanges !== 'object') return;

  const globalAttrs = story.globalAttributes || [];

  const updatePlayerAttr = (key, delta) => {
    const attrDef = globalAttrs.find(a => a.key === key);
    if (!attrDef) return; // Guard clause: never write undeclared properties

    let curVal = currentGameState.playerAttributes[key] !== undefined
      ? currentGameState.playerAttributes[key]
      : (attrDef.default !== undefined ? attrDef.default : 0);
    curVal += (Number(delta) || 0);
    if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
    if (attrDef.max !== undefined) curVal = Math.min(attrDef.max, curVal);
    currentGameState.playerAttributes[key] = curVal;
  };

  const updateNpcStatus = (npcId, key, delta) => {
    if (!Object.prototype.hasOwnProperty.call(currentGameState.npcs, npcId)) return;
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

    if (Object.prototype.hasOwnProperty.call(currentGameState.npcs, target) && typeof updates === 'object' && updates !== null) {
      Object.entries(updates).forEach(([key, delta]) => {
        updateNpcStatus(target, key, delta);
      });
    } else if (globalAttrs.some(a => a.key === target) && !isNaN(Number(updates))) {
      updatePlayerAttr(target, updates);
    }
  });
};

// Evaluate all active triggers (location, time, keyword, attributes) and collect details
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

    // 1. Location Condition Check
    if (cond.location) {
      const curLoc = currentGameState.currentLocation || '';
      if (curLoc !== cond.location && !curLoc.includes(cond.location)) {
        allSatisfied = false;
      }
    }

    // 2. Time Condition Check
    if (cond.time && allSatisfied) {
      const curTime = currentGameState.currentTime || '';
      if (curTime !== cond.time && !curTime.includes(cond.time)) {
        allSatisfied = false;
      }
    }

    // 3. Keyword / Contains Condition Check (supports both string and array of strings)
    const rawKeyword = cond.contains !== undefined ? cond.contains : cond.keyword;
    if (rawKeyword && allSatisfied) {
      const inputVal = (playerInput || '').toLowerCase();
      if (Array.isArray(rawKeyword)) {
        const matched = rawKeyword.some(kw => inputVal.includes((kw || '').toLowerCase()));
        if (!matched) {
          allSatisfied = false;
        }
      } else {
        const targetKw = String(rawKeyword).toLowerCase();
        if (!inputVal.includes(targetKw)) {
          allSatisfied = false;
        }
      }
    }

    // 4. Attributes Condition Check
    if (cond.attributes && allSatisfied) {
      const playerAttrs = currentGameState.playerAttributes || {};
      for (const [attrKey, rules] of Object.entries(cond.attributes)) {
        const val = playerAttrs[attrKey] !== undefined ? playerAttrs[attrKey] : 0;

        if (typeof rules === 'object' && rules !== null) {
          const gt = rules['>'] !== undefined ? rules['>'] : rules.gt;
          const lt = rules['<'] !== undefined ? rules['<'] : rules.lt;
          const gte = rules['>='] !== undefined ? rules['>='] : rules.gte;
          const lte = rules['<='] !== undefined ? rules['<='] : rules.lte;
          const eq = rules['='] !== undefined ? rules['='] : (rules['=='] !== undefined ? rules['=='] : rules.eq);

          if (gt !== undefined && !(val > gt)) allSatisfied = false;
          if (lt !== undefined && !(val < lt)) allSatisfied = false;
          if (gte !== undefined && !(val >= gte)) allSatisfied = false;
          if (lte !== undefined && !(val <= lte)) allSatisfied = false;
          if (eq !== undefined && !(val === eq)) allSatisfied = false;
        } else {
          if (val !== rules) allSatisfied = false;
        }
      }
    }

    if (allSatisfied) {
      currentGameState.triggeredEvents.push(trigger.id);
      matchedTriggers.push(trigger);
      if (trigger.prompt) {
        activePrompts.push(`- [事件: ${trigger.name || trigger.id}] ${trigger.prompt}`);
      }
    }
  }

  let activePromptsText = '';
  if (activePrompts.length > 0) {
    activePromptsText = `\n【⚠️ 世界突发事件/环境设定已激活。请务必在本次推演中将其非常自然、逻辑合理地融入到剧情发展中，并在 attributeChanges 里体现对应属性扣减与角色状态影响，在新选项中增加后续行为】：\n${activePrompts.join('\n')}\n`;
  }

  return { activePromptsText, matchedTriggers };
};

// Check for all active triggers (location, time, keyword, attributes) and collect prompts for LLM context
export const checkAndCollectActiveTriggers = (currentGameState, story, playerInput) => {
  const { activePromptsText } = evaluateActiveTriggers(currentGameState, story, playerInput);
  return activePromptsText;
};

const fetchLLMDirector = async ({ playerInput, gameState, story, apiKey, baseUrl, modelName, activeTriggersText }) => {
  const triggersNotice = activeTriggersText || '';
  const systemPrompt = `你是一个文字RPG游戏的AI游戏主持人（Game Master，简称 GM）。
故事标题：${story.title}
故事背景描述：${story.description}
全局属性规则定义：${JSON.stringify(story.globalAttributes)}

当前玩家属性：${JSON.stringify(gameState.playerAttributes)}
当前NPC列表及状态：${JSON.stringify(gameState.npcs)}
${triggersNotice}
请扮演游戏 GM，根据当前故事背景、玩家属性、NPC状态、历史记录以及玩家最新的自由输入行动或对话，生动而富有沉浸感地推动故事剧情发展。
要求：
1. 生成接下来的故事叙述 (storyText)。
2. 如有必要，修改玩家属性或NPC状态 (attributeChanges)。
3. 如果引入了新NPC，可以通过 newNpc (包含 id, name, description, status) 注册新角色，否则为 null。

你必须仅输出格式规范的JSON对象，不要有任何多余文字或markdown包裹之外的解释：
{
  "storyText": "故事后续段落...",
  "attributeChanges": {
    "player": { "属性名": 增量数值 },
    "npcId": { "状态名": 增量数值 }
  },
  "newNpc": {
    "id": "npc-id",
    "name": "名字",
    "description": "描述",
    "status": { "好感度": 50 }
  }
}`;

  const historyMessages = (gameState.history || []).map(item => {
    let role = 'user';
    if (item.role === 'player') {
      role = 'user';
    } else if (item.role === 'system' || item.role === 'director') {
      role = 'assistant';
    } else if (item.role === 'assistant' || item.role === 'user') {
      role = item.role;
    }
    return { role, content: item.content };
  });

  let cleanBaseUrl = (baseUrl || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '');
  
  // Strip trailing chat/completions if present
  if (cleanBaseUrl.endsWith('/chat/completions')) {
    cleanBaseUrl = cleanBaseUrl.slice(0, -'/chat/completions'.length).replace(/\/+$/, '');
  }
  
  // Canonical OpenRouter domains expansion
  if (cleanBaseUrl === 'https://openrouter.ai' || cleanBaseUrl === 'http://openrouter.ai') {
    cleanBaseUrl = 'https://openrouter.ai/api/v1';
  } else if (cleanBaseUrl === 'https://openrouter.ai/api' || cleanBaseUrl === 'http://openrouter.ai/api') {
    cleanBaseUrl = 'https://openrouter.ai/api/v1';
  }
  
  const endpoint = `${cleanBaseUrl}/chat/completions`;
  const modelLower = (modelName || 'deepseek/deepseek-r1:free').toLowerCase();
  const isReasoning = modelLower.includes('r1') || modelLower.includes('thinking') || modelLower.includes('o1') || modelLower.includes('o3');

  const requestParams = {
    model: modelName || 'deepseek/deepseek-r1:free',
    messages: [
      { role: 'system', content: systemPrompt },
      ...historyMessages,
      { role: 'user', content: playerInput }
    ]
  };

  if (isReasoning) {
    // Omit response_format for reasoning models and use temperature 1 to avoid endpoint rejection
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
      'X-Title': 'L-TRPG Engine'
    },
    body: JSON.stringify(requestParams)
  });

  if (!response.ok) {
    throw new Error(`LLM API error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
};

// Helper to update world state tracking (time, location, npcs, quests) using independent config
export const fetchWorldStateTracker = async ({
  playerInput,
  storyText,
  currentGameState,
  trackerConfig,
  mainConfig
}) => {
  const resolvedApiKey = (trackerConfig?.apiKey || mainConfig.apiKey || '').trim();
  if (!resolvedApiKey) return null;

  let resolvedBaseUrl = (trackerConfig?.baseUrl || mainConfig.baseUrl || 'https://openrouter.ai/api/v1').trim();
  let resolvedModel = (trackerConfig?.modelName || mainConfig.modelName || 'google/gemini-2.5-flash').trim();

  resolvedBaseUrl = resolvedBaseUrl.replace(/\/+$/, '');
  if (resolvedBaseUrl.endsWith('/chat/completions')) {
    resolvedBaseUrl = resolvedBaseUrl.slice(0, -'/chat/completions'.length).replace(/\/+$/, '');
  }
  if (resolvedBaseUrl === 'https://openrouter.ai' || resolvedBaseUrl === 'http://openrouter.ai' ||
      resolvedBaseUrl === 'https://openrouter.ai/api' || resolvedBaseUrl === 'http://openrouter.ai/api') {
    resolvedBaseUrl = 'https://openrouter.ai/api/v1';
  }
  const endpoint = `${resolvedBaseUrl}/chat/completions`;

  const oldTime = currentGameState.currentTime || '第1天 开始';
  const oldLoc = currentGameState.currentLocation || '未知地点';
  const oldQuest = currentGameState.questStatus || '暂无核心目标';
  const availableNpcIds = Object.keys(currentGameState.npcs || {});

  const systemPrompt = `你是一个高精度的 TRPG 游戏世界状态追踪器。你的唯一职责是阅读游戏最新一轮的发展（玩家做出的选择行动与导演推演出的最新一幕剧情），并精准提取更新后的世界状态。

系统上一轮的状态如下：
- 当前时间 (currentTime): "${oldTime}"
- 当前地点 (currentLocation): "${oldLoc}"
- 全局核心目标/任务监控 (questStatus): "${oldQuest}"
- 系统已注册的所有 NPC ID 列表: ${JSON.stringify(availableNpcIds)}

请结合上一轮状态，阅读最新发生的这一幕，提取更新这 4 个状态：
1. "currentTime" (当前时间): 经过这一轮剧情后，时间是否有明显的推移？（若是历经了一场战斗、长途跋涉或大段的场景切换，请按常理顺延天数或修改时段；若是极短暂或一瞬间的谈话，时间可维持原状不变。字数在 10 字以内）。
2. "currentLocation" (当前地点): 经过这一轮剧情后，主角是否走动或移动到了新的地点？如果是，请精准提取该新地点；若没有移动，请严格维持原样。字数在 10 字以内。
3. "activeNpcs" (当前在场的 NPC 列表): 请分析在最新的这一轮剧情中，有哪些 NPC（必须从已注册的 NPC ID 列表中匹配，或者是本轮最新出现的 NPC ID，通常是英文字母/数字格式，如 'npc-temp-xxx' 或 'npc-k'）在当前场景中同主角共处一室、正与主角对话或参与在场互动？请以字符串数组的形式返回这些 NPC ID。
4. "questStatus" (核心目标/任务): 请分析当前的情势发展，用最客观的字句精简归纳当下的核心目标（字数控制在 25 字以内）。

你必须只输出如下格式的 JSON 块，不要有任何 Markdown 包裹，不要有任何其他多余文本：
{
  "currentTime": "...",
  "currentLocation": "...",
  "activeNpcs": ["...", "..."],
  "questStatus": "..."
}`;

  const promptContent = `最新发生的剧情如下：
[玩家选择/行动]: "${playerInput}"
[导演演义剧情]: "${storyText}"`;

  const modelLower = resolvedModel.toLowerCase();
  const isReasoning = modelLower.includes('r1') || modelLower.includes('thinking') || modelLower.includes('o1') || modelLower.includes('o3');

  const requestParams = {
    model: resolvedModel,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: promptContent }
    ]
  };

  if (isReasoning) {
    requestParams.temperature = 1;
  } else {
    requestParams.temperature = 0.3;
    requestParams.response_format = { type: "json_object" };
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resolvedApiKey}`,
        'HTTP-Referer': 'https://github.com/google/trpg-frame',
        'X-Title': 'L-TRPG Engine Tracker'
      },
      body: JSON.stringify(requestParams)
    });

    if (!response.ok) return null;
    const resData = await response.json();
    const rawText = resData.choices?.[0]?.message?.content || '';
    return extractJson(rawText);
  } catch (err) {
    console.error('Tracker LLM call failed:', err);
    return null;
  }
};

// Helper to progressive summary rollup (compress long history)
export const compressHistory = async (currentGameState, apiKey, baseUrl, modelName) => {
  const history = currentGameState.history || [];
  
  // Trigger threshold: 21 items (1 initial + 10 rounds of interactions)
  if (history.length <= 21 || !apiKey) return;
  
  const keepCount = 6; // Keep the last 3 rounds (6 messages) untouched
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
  
  let prompt = '';
  if (oldSummary) {
    prompt = `你是一个小说整理师。目前已发生剧情的【前情提要】如下：
${oldSummary}

最新发生的一段【追加剧情历史】如下：
${newActions.join('\n')}

请将旧的【前情提要】与新发生的【追加剧情历史】进行信息合并与重新梳理，整理提炼出最新、最完整的剧情大纲、关键抉择与主角和NPC的关系状态。
要求：字数限制在300字以内，客观精炼，不要有任何闲聊。`;
  } else {
    prompt = `你是一个小说整理师。目前发生的【剧情历史】如下：
${newActions.join('\n')}

请根据这些历史，提炼出目前的剧情大纲摘要、关键抉择与主角和NPC的关系状态。
要求：字数限制在300字以内，客观精炼，不要有任何闲聊。`;
  }
  
  try {
    const cleanBaseUrl = (baseUrl || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '');
    let resolvedBaseUrl = cleanBaseUrl;
    if (resolvedBaseUrl.endsWith('/chat/completions')) {
      resolvedBaseUrl = resolvedBaseUrl.slice(0, -'/chat/completions'.length).replace(/\/+$/, '');
    }
    if (resolvedBaseUrl === 'https://openrouter.ai' || resolvedBaseUrl === 'http://openrouter.ai') {
      resolvedBaseUrl = 'https://openrouter.ai/api/v1';
    } else if (resolvedBaseUrl === 'https://openrouter.ai/api' || resolvedBaseUrl === 'http://openrouter.ai/api') {
      resolvedBaseUrl = 'https://openrouter.ai/api/v1';
    }
    const endpoint = `${resolvedBaseUrl}/chat/completions`;
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://github.com/google/trpg-frame',
        'X-Title': 'L-TRPG Engine'
      },
      body: JSON.stringify({
        model: modelName || 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: '你是一个小说大纲总结助手。你必须仅输出总结后的剧情大纲，不要有任何其他解释。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.5
      })
    });
    
    if (response.ok) {
      const resData = await response.json();
      const summary = resData.choices?.[0]?.message?.content?.trim();
      if (summary) {
        const initialNode = history[0];
        const recentNodes = history.slice(endIdx);
        
        currentGameState.history = [
          initialNode,
          { role: 'system', content: `🎬 [前情提要] ${summary}` },
          ...recentNodes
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

// API: LLM Push and Pull game action
app.post('/api/game/action', async (req, res) => {
  try {
    const { playerInput, gameState, apiKey, baseUrl, modelName, trackerConfig } = req.body;
    console.log('--- Action API Triggered ---');
    console.log('playerInput:', playerInput);
    console.log('Payload apiKey length:', apiKey ? apiKey.length : 0);
    console.log('Payload baseUrl:', baseUrl);
    console.log('Payload modelName:', modelName);

    if (!gameState || !gameState.storyId) {
      return res.status(400).json({ error: 'Game state not provided or invalid' });
    }

    const story = loadStoryFile(gameState.storyId);
    if (!story) {
      return res.status(404).json({ error: 'Story not found' });
    }

    const currentGameState = JSON.parse(JSON.stringify(gameState));
    const inputStr = playerInput || '';

    // Run progressive summary rollup if history grows too long
    await compressHistory(currentGameState, apiKey, baseUrl, modelName);

    const { activePromptsText: activeTriggersText, matchedTriggers } = evaluateActiveTriggers(currentGameState, story, inputStr);

    let parsed = null;
    let fallbackReason = '';
    const maxRetries = 3;

    if (apiKey) {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          console.log(`--- LLM Fetch Attempt ${attempt}/${maxRetries} ---`);
          const rawOutput = await fetchLLMDirector({
            playerInput: inputStr,
            gameState: currentGameState,
            story,
            apiKey,
            baseUrl,
            modelName,
            activeTriggersText
          });
          parsed = extractJson(rawOutput);
          if (parsed) {
            console.log(`--- LLM Fetch Succeed on Attempt ${attempt} ---`);
            break;
          } else {
            console.error(`--- LLM Fetch Succeed but JSON extraction failed on Attempt ${attempt} ---`);
            console.error(rawOutput);
            fallbackReason = '大模型未按规范返回JSON格式';
          }
        } catch (err) {
          console.error(`--- LLM Fetch Failed on Attempt ${attempt} ---`, err);
          fallbackReason = err.message || String(err);
        }
      }
    } else {
      fallbackReason = '未配置 API Key';
    }

    // Helper to push player action and any triggered event logs before director narrative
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

    if (parsed && typeof parsed.storyText === 'string' && parsed.storyText.trim().length > 0) {
      applyAttributeChanges(currentGameState, story, parsed.attributeChanges);

      if (parsed.newNpc && typeof parsed.newNpc === 'object' && parsed.newNpc.id && parsed.newNpc.name) {
        const { id, name, description, status } = parsed.newNpc;
        currentGameState.npcs[id] = {
          name,
          description: description || '',
          status: status || {}
        };
      }

      recordPlayerActionAndTriggers();
      currentGameState.history.push({ role: 'director', content: parsed.storyText });

      const trackerState = await fetchWorldStateTracker({
        playerInput: inputStr,
        storyText: parsed.storyText,
        currentGameState,
        trackerConfig,
        mainConfig: { apiKey, baseUrl, modelName }
      });
      if (trackerState) {
        if (trackerState.currentTime) currentGameState.currentTime = trackerState.currentTime;
        if (trackerState.currentLocation) currentGameState.currentLocation = trackerState.currentLocation;
        if (trackerState.questStatus) currentGameState.questStatus = trackerState.questStatus;
        if (Array.isArray(trackerState.activeNpcs)) currentGameState.activeNpcs = trackerState.activeNpcs;
      }

      const rawChoices = Array.isArray(parsed.nextSuggestedChoices) ? parsed.nextSuggestedChoices : [];
      const choices = rawChoices.map(c => typeof c === 'string' ? { text: c } : c);

      return res.json({
        gameState: currentGameState,
        storyText: parsed.storyText,
        choices,
        nextSuggestedChoices: rawChoices.map(c => typeof c === 'string' ? c : (c.text || '')),
        attributeChanges: parsed.attributeChanges || {},
        newNpc: parsed.newNpc || null,
        triggeredEvents: matchedTriggers
      });
    }

    // Fallback block if network fails, apiKey missing, or JSON is invalid
    const isTest = process.env.NODE_ENV === 'test';
    const reasonSuffix = (fallbackReason && !isTest) ? ` [调试详情: ${fallbackReason}]` : '';
    const FALLBACK_TEXT = `（你的这一步行动没有得到清晰的后续反馈${reasonSuffix}，但世界依然在前行。周围的人似乎都警惕起来。）`;
    recordPlayerActionAndTriggers();
    currentGameState.history.push({ role: 'director', content: FALLBACK_TEXT });

    const safeChoices = [
      { text: "观察四周环境" },
      { text: "小心警惕地前行" }
    ];

    return res.json({
      gameState: currentGameState,
      storyText: FALLBACK_TEXT,
      choices: safeChoices,
      isFallback: true,
      triggeredEvents: matchedTriggers
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const isDirectRun = Boolean(process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url));
if (isDirectRun && process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`TRPG Server running on port ${PORT}`);
  });
}

export default app;


