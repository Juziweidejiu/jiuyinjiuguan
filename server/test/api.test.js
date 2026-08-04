import test, { before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => {
    if (server) {
      server.close(resolve);
    } else {
      resolve();
    }
  });
});

test('GET /api/stories returns available story list', async () => {
  const res = await fetch(`${baseUrl}/api/stories`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data));
  assert.ok(data.length >= 2);
  const ids = data.map(s => s.id);
  assert.ok(ids.includes('cyberpunk'));
  assert.ok(ids.includes('wuxia'));
});

test('GET /api/stories safely handles corrupted story JSON files', async () => {
  const corruptFilePath = path.join(__dirname, '../stories/corrupt_test_invalid.json');
  fs.writeFileSync(corruptFilePath, '{ invalid json content ...');
  try {
    const res = await fetch(`${baseUrl}/api/stories`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data));
  } finally {
    if (fs.existsSync(corruptFilePath)) {
      fs.unlinkSync(corruptFilePath);
    }
  }
});

test('POST /api/game/init initializes game state statelessly', async () => {
  const res = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'cyberpunk' })
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(data.gameState);
  assert.strictEqual(data.gameState.storyId, 'cyberpunk');
  assert.strictEqual(data.gameState.playerAttributes.sanity, 100);
  assert.strictEqual(data.gameState.playerAttributes.implants, 10);
  assert.ok(data.gameState.npcs['npc-k']);
});

test('POST /api/game/init blocks path traversal attempts', async () => {
  const res = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: '../package' })
  });
  assert.strictEqual(res.status, 404);
});

test('POST /api/game/choice updates game state based on provided payload', async () => {
  // First init
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'cyberpunk' })
  });
  const { gameState } = await initRes.json();

  // Make choice passing state without choiceText
  const choiceRes = await fetch(`${baseUrl}/api/game/choice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameState, nextNodeId: 'accept' })
  });
  assert.strictEqual(choiceRes.status, 200);
  const choiceData = await choiceRes.json();
  assert.strictEqual(choiceData.gameState.currentNodeId, 'accept');
  // Initial implants 10 + 15 = 25, sanity 100 - 10 = 90
  assert.strictEqual(choiceData.gameState.playerAttributes.implants, 25);
  assert.strictEqual(choiceData.gameState.playerAttributes.sanity, 90);
  assert.strictEqual(choiceData.gameState.history.length, 3);
  assert.strictEqual(choiceData.gameState.history[1].content, '👉 选择分支：accept');
  assert.ok(Array.isArray(choiceData.choices));
  assert.strictEqual(choiceData.choices.length, 0);

  // Make choice passing choiceText
  const choiceWithTextRes = await fetch(`${baseUrl}/api/game/choice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameState, nextNodeId: 'accept', choiceText: '接受芯片植入' })
  });
  const choiceWithTextData = await choiceWithTextRes.json();
  assert.strictEqual(choiceWithTextData.gameState.history[1].content, '👉 选择：接受芯片植入');
});

test('POST /api/game/choice rejects request without gameState', async () => {
  const res = await fetch(`${baseUrl}/api/game/choice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nextNodeId: 'accept' })
  });
  assert.strictEqual(res.status, 400);
});
