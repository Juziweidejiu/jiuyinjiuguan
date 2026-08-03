# L-TRPG Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a lightweight, highly extensible LLM-driven Text RPG framework featuring structured json scripts, an LLM Game Director for dynamic event/NPC generation, and a dark-theme React dashboard for status tracking.

**Architecture:** A decoupled fullstack Node/React project. The Express backend handles local script loading, session state saving, and proxying LLM requests with fallbacks. The Vite React client provides an atmospheric dark-mode terminal HUD with static/dynamic attribute monitors.

**Tech Stack:** React (Vite), Express, Node.js, `node:test` (for backend unit testing), standard fetch API.

---

### Task 1: Express Server & Story Loading API

**Files:**
- Create: `server/package.json`
- Create: `server/stories/cyberpunk.json`
- Create: `server/stories/wuxia.json`
- Create: `server/index.js`
- Create: `server/test/story.test.js`

- [ ] **Step 1: Create server package.json & install dependencies**

```json
{
  "name": "trpg-server",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node index.js",
    "test": "node --test test/*.test.js"
  },
  "dependencies": {
    "express": "^4.19.2",
    "cors": "^2.8.5"
  }
}
```

Run inside `server/` directory:
`npm install`

- [ ] **Step 2: Create story templates**

Create `server/stories/cyberpunk.json`:
```json
{
  "id": "cyberpunk",
  "title": "赛博朋克：霓虹深处",
  "description": "你在不夜城的下层街区，展开一场关于生存与义体改造的私家侦探探险。",
  "globalAttributes": [
    {"key": "sanity", "name": "理智", "default": 100, "min": 0, "max": 100},
    {"key": "implants", "name": "义体负荷", "default": 10, "min": 0, "max": 100}
  ],
  "npcTemplates": [
    {
      "id": "npc-k",
      "name": "老K",
      "description": "黑市义体医生",
      "attributes": {
        "relation": {"name": "好感度", "default": 60, "min": 0, "max": 100},
        "is_alive": {"name": "存活状态", "default": true}
      }
    }
  ],
  "startNode": {
    "text": "老K递给你一个未知芯片，低声说：'这里有件关乎你命门的好差事，敢接吗？'",
    "choices": [
      {"text": "插进脑机接口", "nextNodeId": "accept"},
      {"text": "警惕地推开芯片", "nextNodeId": "reject"}
    ]
  },
  "storyNodes": {
    "accept": {
      "text": "芯片载入的瞬间，过载警报响起。老K咧嘴笑了：'很好，荒坂派了莉莉丝来追回它，我们得快跑！'",
      "effects": {
        "player": {"implants": 15, "sanity": -10}
      }
    },
    "reject": {
      "text": "你拒绝了。老K叹了口气收起芯片，但此时门外突然传来了脚步声...",
      "effects": {
        "player": {"sanity": -5}
      }
    }
  }
}
```

Create `server/stories/wuxia.json`:
```json
{
  "id": "wuxia",
  "title": "武侠：寒江夜雨",
  "description": "烟雨朦胧的寒江孤舟，你是一名背负家仇的浪客。",
  "globalAttributes": [
    {"key": "hp", "name": "气血值", "default": 100, "min": 0, "max": 100},
    {"key": "force", "name": "内力值", "default": 50, "min": 0, "max": 200}
  ],
  "npcTemplates": [
    {
      "id": "npc-boatman",
      "name": "神秘船夫",
      "description": "江上摆渡人，斗笠下露出一双锐利的眼睛",
      "attributes": {
        "trust": {"name": "信任度", "default": 30, "min": 0, "max": 100}
      }
    }
  ],
  "startNode": {
    "text": "扁舟破浪前行，蒙蒙细雨里，船夫突然停下桨，指着水面：'少侠，有客到了。'江面水花翻滚，似有刺客潜行。",
    "choices": [
      {"text": "按住剑柄，沉声发问", "nextNodeId": "hold-sword"},
      {"text": "运起内功，准备迎敌", "nextNodeId": "use-force"}
    ]
  },
  "storyNodes": {
    "hold-sword": {
      "text": "你按住剑柄，利刃微微出鞘。船夫见你气定神闲，微微点头，对你的信任度提升了。",
      "effects": {
        "npc-boatman": {"trust": 10}
      }
    },
    "use-force": {
      "text": "你运起真气，浑身气脉暴涨。内力运转之下，你做好了万全准备，但内力有所消耗。",
      "effects": {
        "player": {"force": -10}
      }
    }
  }
}
```

- [ ] **Step 3: Create Express app for loading stories and managing session states**

Create `server/index.js` with basic state management:
```javascript
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const STORIES_DIR = path.join(__dirname, 'stories');
let gameState = null;

// Helpers to load stories
const loadStoryFile = (storyId) => {
  const filePath = path.join(STORIES_DIR, `${storyId}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
};

// API: Get available stories list
app.get('/api/stories', (req, res) => {
  try {
    const files = fs.readdirSync(STORIES_DIR);
    const list = files
      .filter(file => file.endsWith('.json'))
      .map(file => {
        const data = JSON.parse(fs.readFileSync(path.join(STORIES_DIR, file), 'utf-8'));
        return { id: data.id, title: data.title, description: data.description };
      });
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// API: Initialize or Reset Game
app.post('/api/game/init', (req, res) => {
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

  gameState = {
    storyId,
    currentNodeId: 'start',
    playerAttributes,
    npcs,
    history: [
      { role: 'system', content: story.startNode.text }
    ]
  };

  res.json({
    gameState,
    title: story.title,
    startNode: story.startNode,
    globalAttributes: story.globalAttributes
  });
});

// API: Make predefined choice
app.post('/api/game/choice', (req, res) => {
  const { nextNodeId } = req.body;
  if (!gameState) return res.status(400).json({ error: 'Game not initialized' });

  const story = loadStoryFile(gameState.storyId);
  const node = story.storyNodes[nextNodeId];
  if (!node) return res.status(404).json({ error: 'Node not found' });

  // Apply node effects
  if (node.effects) {
    if (node.effects.player) {
      Object.entries(node.effects.player).forEach(([key, val]) => {
        const attrDef = story.globalAttributes.find(a => a.key === key);
        let curVal = gameState.playerAttributes[key] || attrDef.default;
        curVal += val;
        if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
        if (attrDef.max !== undefined) curVal = Math.min(attrDef.max, curVal);
        gameState.playerAttributes[key] = curVal;
      });
    }

    Object.entries(node.effects).forEach(([target, updates]) => {
      if (target !== 'player' && gameState.npcs[target]) {
        Object.entries(updates).forEach(([key, val]) => {
          let curVal = gameState.npcs[target].status[key];
          curVal += val;
          gameState.npcs[target].status[key] = curVal;
        });
      }
    });
  }

  gameState.currentNodeId = nextNodeId;
  gameState.history.push({ role: 'player', content: `👉 选择分支：${nextNodeId}` });
  gameState.history.push({ role: 'system', content: node.text });

  res.json({ gameState, nodeText: node.text });
});

app.listen(PORT, () => {
  console.log(`TRPG Server running on port ${PORT}`);
});
```

- [ ] **Step 4: Create a unit test to verify loading and state initialization**

Create `server/test/story.test.js`:
```javascript
import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('Verify script files exist and parse correctly', (t) => {
  const storiesDir = path.join(__dirname, '../stories');
  const files = fs.readdirSync(storiesDir).filter(f => f.endsWith('.json'));
  assert.ok(files.length >= 2, 'Should contain at least two stories');

  files.forEach(file => {
    const fileContent = fs.readFileSync(path.join(storiesDir, file), 'utf-8');
    const parsed = JSON.parse(fileContent);
    assert.ok(parsed.id, 'Story ID should exist');
    assert.ok(parsed.globalAttributes, 'Global attributes list should exist');
    assert.ok(parsed.startNode, 'Start node should exist');
  });
});
```

Run test to verify:
`npm run test --prefix server`
Expected output: 1 test passed.

- [ ] **Step 5: Commit server initial setup**

```bash
git add server/package.json server/stories/ server/index.js server/test/
git commit -m "feat: setup Express backend with story template schemas"
```

---

### Task 2: LLM Director Interaction & JSON Fallback Parser

**Files:**
- Modify: `server/index.js`
- Create: `server/test/llm.test.js`

- [ ] **Step 1: Implement LLM action route with JSON extraction**

In `server/index.js`, add route `/api/game/action`:
```javascript
// Add route for custom prompt execution
app.post('/api/game/action', async (req, res) => {
  const { playerInput, apiKey, baseUrl, modelName } = req.body;
  if (!gameState) return res.status(400).json({ error: 'Game not initialized' });
  if (!apiKey) return res.status(400).json({ error: 'Please configure LLM API key first' });

  const story = loadStoryFile(gameState.storyId);
  const apiEndpoint = `${baseUrl || 'https://api.openai.com/v1'}/chat/completions`;
  const targetModel = modelName || 'gpt-4o';

  // Construct prompt
  const systemPrompt = `
你是一个桌面文字 RPG 游戏的导演 (Game Director)。你必须根据现有的游戏世界观、当前剧情、玩家状态和玩家输入的【即兴行动】，合理且戏剧化地推演下一段剧情，并更新玩家的属性和环境人物状态。

# 游戏世界观与背景
${story.description}

# 玩家当前属性 (请务必遵循这里的 key, min, max 值)
${JSON.stringify(gameState.playerAttributes, null, 2)}

# 登场人物状态
${JSON.stringify(gameState.npcs, null, 2)}

# 历史对话记录
${JSON.stringify(gameState.history.slice(-10), null, 2)}

# 导演指南与约束条件
1. 剧情推演必须承接上文，符合世界观。
2. 你可以动态创造新人物，若创造，请在返回 of newNpc 字段中定义。
3. 请合理扣除或增加玩家的属性。如果玩家做了高风险行为，应该扣减健康或理智，并给出说明。
4. 如果玩家的行为改变了 NPC 关系，请在 attributeChanges 中体现。
5. 必须返回标准的 JSON 格式，不要包含任何 markdown 标记（如 \`\`\`json）。

# 返回 JSON 格式规范 (不可有其他无关文字):
{
  "storyText": "后续剧情演变文字，包含对玩家行动的结果判定与周围反应。",
  "attributeChanges": {
    "player": {
      "sanity": -5
    },
    "npc-k": {
      "relation": 5
    }
  },
  "newNpc": {
    "id": "new-npc-id",
    "name": "新角色名",
    "description": "描述",
    "status": {
      "relation": 50,
      "is_alive": true
    }
  },
  "nextSuggestedChoices": [
    "选项建议 1",
    "选项建议 2"
  ]
}
`;

  try {
    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: targetModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: playerInput }
        ],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`LLM upstream error: ${response.status} - ${errText}`);
    }

    const resData = await response.json();
    const rawText = resData.choices[0].message.content.trim();

    // Regex extraction for JSON block
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON block found in LLM response');
    const parsedData = JSON.parse(jsonMatch[0]);

    // Apply player state changes with schema validation
    if (parsedData.attributeChanges && parsedData.attributeChanges.player) {
      Object.entries(parsedData.attributeChanges.player).forEach(([key, val]) => {
        const attrDef = story.globalAttributes.find(a => a.key === key);
        if (attrDef) {
          let curVal = gameState.playerAttributes[key] || attrDef.default;
          curVal += val;
          if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
          if (attrDef.max !== undefined) curVal = Math.min(attrDef.max, curVal);
          gameState.playerAttributes[key] = curVal;
        }
      });
    }

    // Apply NPC state changes
    if (parsedData.attributeChanges) {
      Object.entries(parsedData.attributeChanges).forEach(([target, updates]) => {
        if (target !== 'player' && gameState.npcs[target]) {
          Object.entries(updates).forEach(([key, val]) => {
            if (gameState.npcs[target].status[key] !== undefined) {
              gameState.npcs[target].status[key] += val;
            }
          });
        }
      });
    }

    // Inject new NPC if any
    if (parsedData.newNpc && parsedData.newNpc.id) {
      const n = parsedData.newNpc;
      gameState.npcs[n.id] = {
        name: n.name,
        description: n.description,
        status: n.status || {}
      };
    }

    // Append to logs history
    gameState.history.push({ role: 'player', content: playerInput });
    gameState.history.push({ role: 'director', content: parsedData.storyText });

    res.json({
      gameState,
      storyText: parsedData.storyText,
      nextSuggestedChoices: parsedData.nextSuggestedChoices || []
    });

  } catch (error) {
    console.error('LLM process error:', error);
    const fallbackText = `（你的这一步行动没有得到清晰的后续反馈，但世界依然在前行。周围的人似乎都警惕起来。）`;
    gameState.history.push({ role: 'player', content: playerInput });
    gameState.history.push({ role: 'director', content: fallbackText });

    res.json({
      gameState,
      storyText: fallbackText,
      nextSuggestedChoices: ['试着理清思绪', '环顾四周']
    });
  }
});
```

- [ ] **Step 2: Add JSON parsing and extraction unit test**

Create `server/test/llm.test.js`:
```javascript
import test from 'node:test';
import assert from 'node:assert';

const parseLLMResponse = (rawText) => {
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON block found');
  return JSON.parse(jsonMatch[0]);
};

test('Verify JSON regex extractor handles markdown wrappers', (t) => {
  const mockMarkdownResponse = "```json\\n{\\n  \"storyText\": \"Test passed\",\\n  \"attributeChanges\": {}\\n}\\n```";
  const cleanStr = mockMarkdownResponse.replace(/\\\\n/g, '\\n');
  const parsed = parseLLMResponse(cleanStr);
  assert.strictEqual(parsed.storyText, 'Test passed');
});
```

Run test to verify:
`npm run test --prefix server`
Expected output: 2 tests passed.

- [ ] **Step 3: Commit LLM director routing**

```bash
git add server/index.js server/test/llm.test.js
git commit -m "feat: add LLM game director router with fallback mechanics"
```

---

### Task 3: Vite React App & Core Configuration Panel

**Files:**
- Create: `client/` Vite app structure
- Create: `client/src/index.css`
- Create: `client/src/components/SettingsModal.jsx`
- Create: `client/src/App.jsx`

- [ ] **Step 1: Scaffold client Vite app**

Run at project root:
`npx -y create-vite client --template react`

Run inside `client/` directory:
`npm install`

- [ ] **Step 2: Define Dark-Mode CSS Design Tokens**

Replace `client/src/index.css` to build an atmospheric layout:
```css
:root {
  --bg-darker: #0f111a;
  --bg-panel: #1a1b26;
  --bg-element: #24283b;
  --fg-default: #a9b1d6;
  --fg-highlight: #ff9e64;
  --accent-blue: #3d59a1;
  --accent-green: #9ece6a;
  --accent-red: #f7768e;
  --border-color: #1f2335;
  font-family: Inter, system-ui, -apple-system, sans-serif;
  color-scheme: dark;
  background-color: var(--bg-darker);
  color: var(--fg-default);
  margin: 0;
  padding: 0;
}

body {
  margin: 0;
  overflow: hidden;
}

::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: var(--bg-darker);
}
::-webkit-scrollbar-thumb {
  background: var(--border-color);
  border-radius: 3px;
}

.hud-panel {
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 15px;
}

.button-primary {
  background: var(--accent-blue);
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  transition: opacity 0.2s;
}
.button-primary:hover {
  opacity: 0.9;
}

.button-secondary {
  background: var(--bg-element);
  border: 1px solid var(--border-color);
  color: var(--fg-default);
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
}
.button-secondary:hover {
  background: var(--border-color);
}
```

- [ ] **Step 3: Build SettingsModal for API & Script Configuration**

Create `client/src/components/SettingsModal.jsx`:
```jsx
import React, { useState } from 'react';

export default function SettingsModal({ onClose, onSave, config }) {
  const [apiKey, setApiKey] = useState(config.apiKey || '');
  const [baseUrl, setBaseUrl] = useState(config.baseUrl || 'https://api.openai.com/v1');
  const [modelName, setModelName] = useState(config.modelName || 'gpt-4o');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ apiKey, baseUrl, modelName });
    onClose();
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex',
      alignItems: 'center', justifyContent: 'center', zIndex: 1000
    }}>
      <div className="hud-panel" style={{ width: '400px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
        <h3 style={{ margin: 0, color: 'var(--fg-highlight)' }}>⚙️ 导演配置 (LLM Settings)</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ fontSize: '0.85em', display: 'block', marginBottom: '4px' }}>API Key</label>
            <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)}
              placeholder="sk-..." required
              style={{ width: '100%', boxSizing: 'border-box', background: 'var(--bg-element)', border: '1px solid var(--border-color)', color: 'white', padding: '8px', borderRadius: '4px' }} />
          </div>
          <div>
            <label style={{ fontSize: '0.85em', display: 'block', marginBottom: '4px' }}>Base URL</label>
            <input type="text" value={baseUrl} onChange={e => setBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              style={{ width: '100%', boxSizing: 'border-box', background: 'var(--bg-element)', border: '1px solid var(--border-color)', color: 'white', padding: '8px', borderRadius: '4px' }} />
          </div>
          <div>
            <label style={{ fontSize: '0.85em', display: 'block', marginBottom: '4px' }}>Model Name</label>
            <input type="text" value={modelName} onChange={e => setModelName(e.target.value)}
              placeholder="gpt-4o"
              style={{ width: '100%', boxSizing: 'border-box', background: 'var(--bg-element)', border: '1px solid var(--border-color)', color: 'white', padding: '8px', borderRadius: '4px' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" onClick={onClose} className="button-secondary">取消</button>
            <button type="submit" className="button-primary">保存</button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Setup CORS proxy configuration in Vite**

Modify `client/vite.config.js`:
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
```

- [ ] **Step 5: Commit client project structure**

```bash
git add client/package.json client/vite.config.js client/src/index.css client/src/components/
git commit -m "feat: scaffold React app structure & setup config modal"
```

---

### Task 4: Complete Front-End HUD Interface

**Files:**
- Create: `client/src/components/StatusPanel.jsx`
- Modify: `client/src/App.jsx`
- Create: `package.json` (root orchestrator)

- [ ] **Step 1: Create side status panel component**

Create `client/src/components/StatusPanel.jsx`:
```jsx
import React from 'react';

export default function StatusPanel({ attributes, npcs, globalAttributes }) {
  return (
    <div style={{
      width: '240px', background: 'var(--bg-panel)',
      borderRight: '1px solid var(--border-color)', padding: '15px',
      display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto'
    }}>
      <div>
        <h4 style={{ color: 'var(--accent-blue)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px', margin: '0 0 10px 0' }}>👤 主角属性</h4>
        {globalAttributes.map(attr => {
          const val = attributes[attr.key] !== undefined ? attributes[attr.key] : attr.default;
          const min = attr.min !== undefined ? attr.min : 0;
          const max = attr.max !== undefined ? attr.max : 100;
          const percentage = ((val - min) / (max - min)) * 100;

          return (
            <div key={attr.key} style={{ fontSize: '0.9em', marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>{attr.name}</span>
                <span style={{ fontWeight: 'bold' }}>{val}</span>
              </div>
              <div style={{ background: 'var(--bg-element)', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{
                  background: attr.key === 'sanity' || attr.key === 'hp' ? 'var(--accent-green)' : 'var(--accent-red)',
                  width: `${Math.min(100, Math.max(0, percentage))}%`, height: '100%'
                }}></div>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ flex: 1 }}>
        <h4 style={{ color: 'var(--fg-highlight)', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px', margin: '0 0 10px 0' }}>👥 场景人物</h4>
        {Object.entries(npcs).map(([id, npc]) => (
          <div key={id} style={{
            background: 'var(--bg-element)', padding: '10px',
            borderRadius: '6px', marginBottom: '8px', borderLeft: '3px solid var(--accent-blue)',
            fontSize: '0.85em'
          }}>
            <div style={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '5px' }}>
              {npc.name}
              {id.startsWith('npc-temp') && (
                <span style={{ fontSize: '0.8em', background: 'var(--fg-highlight)', color: 'black', padding: '0 3px', borderRadius: '2px' }}>导演创造</span>
              )}
            </div>
            <div style={{ color: '#565f89', fontSize: '0.9em', marginTop: '2px' }}>{npc.description}</div>
            {Object.entries(npc.status || {}).map(([key, val]) => (
              <div key={key} style={{ color: 'var(--fg-default)', marginTop: '4px', fontSize: '0.95em' }}>
                {key === 'relation' ? '🤝 好感度' : key === 'trust' ? '🤝 信任度' : key}: <span style={{ color: 'var(--fg-highlight)' }}>{val}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Build orchestrator in App.jsx**

Replace `client/src/App.jsx`:
```jsx
import React, { useState, useEffect, useRef } from 'react';
import StatusPanel from './components/StatusPanel';
import SettingsModal from './components/SettingsModal';

export default function App() {
  const [stories, setStories] = useState([]);
  const [currentStoryId, setCurrentStoryId] = useState('');
  const [gameState, setGameState] = useState(null);
  const [globalAttributes, setGlobalAttributes] = useState([]);
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showStorySelector, setShowStorySelector] = useState(false);
  const [llmConfig, setLlmConfig] = useState({ apiKey: '', baseUrl: '', modelName: '' });

  const historyEndRef = useRef(null);

  useEffect(() => {
    const saved = localStorage.getItem('trpg_llm_config');
    if (saved) setLlmConfig(JSON.parse(saved));
    fetchStories();
  }, []);

  useEffect(() => {
    if (historyEndRef.current) {
      historyEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [gameState?.history]);

  const fetchStories = async () => {
    try {
      const res = await fetch('/api/stories');
      const data = await res.json();
      setStories(data);
      if (data.length > 0 && !currentStoryId) {
        initGame(data[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const initGame = async (storyId) => {
    try {
      const res = await fetch('/api/game/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId })
      });
      const data = await res.json();
      setGameState(data.gameState);
      setGlobalAttributes(data.globalAttributes);
      setCurrentStoryId(storyId);
      setShowStorySelector(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAction = async (e) => {
    e.preventDefault();
    if (!inputVal.trim() || loading) return;
    if (!llmConfig.apiKey) {
      alert('请先打开右上角设置，配置 API Key！');
      setIsSettingsOpen(true);
      return;
    }

    const actionText = inputVal.trim();
    setInputVal('');
    setLoading(true);

    try {
      setGameState(prev => ({
        ...prev,
        history: [...prev.history, { role: 'player', content: actionText }]
      }));

      const res = await fetch('/api/game/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerInput: actionText,
          ...llmConfig
        })
      });
      const data = await res.json();
      setGameState(data.gameState);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = (newConfig) => {
    setLlmConfig(newConfig);
    localStorage.setItem('trpg_llm_config', JSON.stringify(newConfig));
  };

  if (!gameState) {
    return <div style={{ padding: '20px', color: 'white' }}>加载中...</div>;
  }

  const currentStory = stories.find(s => s.id === currentStoryId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-darker)' }}>
      <div style={{
        background: 'var(--bg-panel)', padding: '12px 20px',
        display: 'flex', justifycontent: 'space-between', alignItems: 'center',
        borderBottom: '1px solid var(--border-color)'
      }}>
        <div style={{ fontWeight: 'bold', color: 'var(--fg-highlight)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1.2em' }}>🎲</span> L-TRPG Engine
          <span style={{ fontSize: '0.85em', color: '#565f89', fontWeight: 'normal' }}>
            | 当前故事: {currentStory?.title || '加载中...'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={() => setShowStorySelector(!showStorySelector)} className="button-secondary">📂 切换故事</button>
          <button onClick={() => setIsSettingsOpen(true)} className="button-secondary">⚙️ 设置 (LLM)</button>
        </div>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <StatusPanel attributes={gameState.playerAttributes} npcs={gameState.npcs} globalAttributes={globalAttributes} />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#1a1b26' }}>
          <div style={{ flex: 1, padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {gameState.history.map((h, i) => (
              <div key={i} style={{
                alignSelf: h.role === 'player' ? 'flex-end' : 'flex-start',
                maxWidth: '80%',
                display: 'flex', flexDirection: 'column', gap: '4px',
                alignItems: h.role === 'player' ? 'flex-end' : 'flex-start'
              }}>
                <div style={{ fontSize: '0.75em', color: '#565f89' }}>
                  {h.role === 'system' ? '🎬 剧本' : h.role === 'player' ? '👤 你的行动' : '🎭 导演演义'}
                </div>
                <div style={{
                  background: h.role === 'player' ? 'var(--accent-blue)' : 'var(--bg-element)',
                  color: 'white', padding: '12px', borderRadius: '8px', lineHeight: '1.5',
                  borderLeft: h.role === 'director' ? '3px solid var(--fg-highlight)' : 'none'
                }}>{h.content}</div>
              </div>
            ))}
            {loading && (
              <div style={{ alignSelf: 'flex-start', color: '#565f89', fontSize: '0.9em' }}>
                🎬 导演正在推演后续剧情...
              </div>
            )}
            <div ref={historyEndRef} />
          </div>

          <div style={{ background: 'var(--bg-panel)', padding: '15px', borderTop: '1px solid var(--border-color)' }}>
            <form onSubmit={handleAction} style={{ display: 'flex', gap: '10px' }}>
              <input type="text" value={inputVal} onChange={e => setInputVal(e.target.value)}
                disabled={loading}
                placeholder="输入你想做出的即兴行动..."
                style={{
                  flex: 1, background: 'var(--bg-element)', border: '1px solid var(--border-color)',
                  color: 'white', padding: '10px', borderRadius: '4px', outline: 'none'
                }} />
              <button type="submit" disabled={loading} className="button-primary" style={{ background: 'var(--accent-green)', color: 'black', fontWeight: 'bold' }}>行动</button>
            </form>
          </div>
        </div>
      </div>

      {showStorySelector && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 999
        }}>
          <div className="hud-panel" style={{ width: '450px', maxHeight: '80vh', overflowY: 'auto' }}>
            <h3 style={{ margin: '0 0 15px 0', color: 'var(--fg-highlight)' }}>📂 选择故事剧本</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {stories.map(s => (
                <div key={s.id} onClick={() => initGame(s.id)} style={{
                  background: 'var(--bg-element)', padding: '12px', borderRadius: '6px',
                  cursor: 'pointer', border: s.id === currentStoryId ? '2px solid var(--accent-blue)' : '1px solid var(--border-color)',
                  transition: 'background 0.2s'
                }} className="story-card">
                  <div style={{ fontWeight: 'bold', color: 'white' }}>{s.title}</div>
                  <div style={{ fontSize: '0.85em', color: '#565f89', marginTop: '4px' }}>{s.description}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '15px' }}>
              <button onClick={() => setShowStorySelector(false)} className="button-secondary">关闭</button>
            </div>
          </div>
        </div>
      )}

      {isSettingsOpen && (
        <SettingsModal onClose={() => setIsSettingsOpen(false)} onSave={saveSettings} config={llmConfig} />
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create root orchestrator package.json to launch both concurrently**

Create `package.json` at the project root:
```json
{
  "name": "trpg-engine",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "install:all": "npm install --prefix server && npm install --prefix client",
    "dev": "npx concurrently \"npm run start --prefix server\" \"npm run dev --prefix client\""
  },
  "devDependencies": {
    "concurrently": "^8.2.2"
  }
}
```

Run:
`npm install` at root directory to install `concurrently`.

- [ ] **Step 4: Commit UI components & root launcher**

```bash
git add client/src/components/StatusPanel.jsx client/src/App.jsx package.json
git commit -m "feat: complete interactive HUD views & concurrently runner setup"
```

---

## Verification Plan

### Automated Tests
Run backend tests to verify core script parsing and state manager:
```bash
npm run test --prefix server
```

### Manual Verification
1. Start the client and server locally:
   ```bash
   npm run dev
   ```
2. Verify:
   - Access `http://localhost:5173` on browser.
   - Click "切换故事" -> select "赛博朋克：霓虹深处" or "武侠：寒江夜雨"，verify left status attributes panel refresh.
   - Click "设置 (LLM)" -> input key, endpoint, model -> Save.
   - Type prompt actions "拔出旁边的剑向窗外刺去" -> click "行动" -> verify LLM director response, dynamic character status updates, and history append.
