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
        let curVal = gameState.playerAttributes[key] !== undefined ? gameState.playerAttributes[key] : (attrDef ? attrDef.default : 0);
        curVal += val;
        if (attrDef) {
          if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
          if (attrDef.max !== undefined) curVal = Math.min(attrDef.max, curVal);
        }
        gameState.playerAttributes[key] = curVal;
      });
    }

    Object.entries(node.effects).forEach(([target, updates]) => {
      if (target !== 'player' && gameState.npcs[target]) {
        Object.entries(updates).forEach(([key, val]) => {
          let curVal = gameState.npcs[target].status[key] || 0;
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

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`TRPG Server running on port ${PORT}`);
  });
}

export default app;
