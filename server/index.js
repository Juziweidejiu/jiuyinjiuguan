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

// API: Import a story from Markdown text
app.post('/api/stories/import', (req, res) => {
  try {
    const { storyId, markdown } = req.body;
    if (!storyId || !/^[a-zA-Z0-9_-]+$/.test(storyId)) {
      return res.status(400).json({ error: '剧本ID不合法，必须由英文字母、数字和下划线组成！' });
    }
    if (!markdown || typeof markdown !== 'string') {
      return res.status(400).json({ error: '请提供剧本的 Markdown 文本内容！' });
    }

    const parsedStory = parseMarkdownStory(markdown);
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
app.post('/api/game/choice', (req, res) => {
  try {
    const { gameState, nextNodeId, choiceText } = req.body;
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

    const choices = Array.isArray(node.choices) ? node.choices : [];
    res.json({ gameState: currentGameState, nodeText: node.text, choices });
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

const fetchLLMDirector = async ({ playerInput, gameState, story, apiKey, baseUrl, modelName }) => {
  const systemPrompt = `你是一个文字RPG游戏的AI游戏导演（Game Director）。
故事标题：${story.title}
故事背景描述：${story.description}
全局属性规则定义：${JSON.stringify(story.globalAttributes)}

当前玩家属性：${JSON.stringify(gameState.playerAttributes)}
当前NPC列表及状态：${JSON.stringify(gameState.npcs)}

请扮演游戏导演，根据当前故事背景、玩家属性、NPC状态、历史记录以及玩家最新的输入，推动故事剧情发展。
要求：
1. 生成接下来的故事叙述 (storyText)。
2. 如有必要，修改玩家属性或NPC状态 (attributeChanges)。
3. 如果引入了新NPC，可以通过 newNpc (包含 id, name, description, status) 注册新角色，否则为 null。
4. 推荐3个后续行动选项 (nextSuggestedChoices)。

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
  },
  "nextSuggestedChoices": [
    "选项一",
    "选项二",
    "选项三"
  ]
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
    const { playerInput, gameState, apiKey, baseUrl, modelName } = req.body;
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
            modelName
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

      currentGameState.history.push({ role: 'player', content: inputStr });
      currentGameState.history.push({ role: 'director', content: parsed.storyText });

      const rawChoices = Array.isArray(parsed.nextSuggestedChoices) ? parsed.nextSuggestedChoices : [];
      const choices = rawChoices.map(c => typeof c === 'string' ? { text: c } : c);

      return res.json({
        gameState: currentGameState,
        storyText: parsed.storyText,
        choices,
        nextSuggestedChoices: rawChoices.map(c => typeof c === 'string' ? c : (c.text || '')),
        attributeChanges: parsed.attributeChanges || {},
        newNpc: parsed.newNpc || null
      });
    }

    // Fallback block if network fails, apiKey missing, or JSON is invalid
    const isTest = process.env.NODE_ENV === 'test';
    const reasonSuffix = (fallbackReason && !isTest) ? ` [调试详情: ${fallbackReason}]` : '';
    const FALLBACK_TEXT = `（你的这一步行动没有得到清晰的后续反馈${reasonSuffix}，但世界依然在前行。周围的人似乎都警惕起来。）`;
    currentGameState.history.push({ role: 'player', content: inputStr });
    currentGameState.history.push({ role: 'director', content: FALLBACK_TEXT });

    const safeChoices = [
      { text: "观察四周环境" },
      { text: "小心警惕地前行" }
    ];

    return res.json({
      gameState: currentGameState,
      storyText: FALLBACK_TEXT,
      choices: safeChoices,
      isFallback: true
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


