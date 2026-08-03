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
            list.push({ id: data.id, title: data.title, description: data.description });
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
    const { gameState, nextNodeId } = req.body;
    if (!gameState || !gameState.storyId) return res.status(400).json({ error: 'Game state not provided or invalid' });

    const story = loadStoryFile(gameState.storyId);
    if (!story) return res.status(404).json({ error: 'Story not found' });

    const node = story.storyNodes[nextNodeId];
    if (!node) return res.status(404).json({ error: 'Node not found' });

    // Deep copy state to keep server stateless and avoid mutating incoming payload directly
    const currentGameState = JSON.parse(JSON.stringify(gameState));

    // Apply node effects
    if (node.effects) {
      if (node.effects.player) {
        Object.entries(node.effects.player).forEach(([key, val]) => {
          const attrDef = story.globalAttributes.find(a => a.key === key);
          let curVal = currentGameState.playerAttributes[key] !== undefined 
            ? currentGameState.playerAttributes[key] 
            : (attrDef ? attrDef.default : 0);
          curVal += val;
          if (attrDef) {
            if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
            if (attrDef.max !== undefined) curVal = Math.min(attrDef.max, curVal);
          }
          currentGameState.playerAttributes[key] = curVal;
        });
      }

      Object.entries(node.effects).forEach(([target, updates]) => {
        if (target !== 'player' && currentGameState.npcs[target]) {
          Object.entries(updates).forEach(([key, val]) => {
            let curVal = currentGameState.npcs[target].status[key] || 0;
            curVal += val;
            currentGameState.npcs[target].status[key] = curVal;
          });
        }
      });
    }

    currentGameState.currentNodeId = nextNodeId;
    currentGameState.history.push({ role: 'player', content: `👉 选择分支：${nextNodeId}` });
    currentGameState.history.push({ role: 'system', content: node.text });

    res.json({ gameState: currentGameState, nodeText: node.text });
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
