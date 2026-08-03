import test, { before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import app, { extractJson, applyAttributeChanges } from '../index.js';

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

test('extractJson parses standard and markdown-wrapped JSON text', () => {
  // Standard JSON
  const rawJson = '{"storyText": "Hello world", "nextSuggestedChoices": ["A", "B"]}';
  assert.deepStrictEqual(extractJson(rawJson), {
    storyText: "Hello world",
    nextSuggestedChoices: ["A", "B"]
  });

  // Markdown wrapped JSON block
  const markdownJson = '```json\n{\n  "storyText": "Wrapped in markdown",\n  "attributeChanges": { "player": { "sanity": -5 } }\n}\n```';
  assert.deepStrictEqual(extractJson(markdownJson), {
    storyText: "Wrapped in markdown",
    attributeChanges: { player: { sanity: -5 } }
  });

  // Surrounding extra text
  const mixedText = 'Here is the response:\n```json\n{"storyText": "Mixed text"}\n```\nHope that helps!';
  assert.deepStrictEqual(extractJson(mixedText), {
    storyText: "Mixed text"
  });

  // Invalid JSON
  assert.strictEqual(extractJson('Not a JSON string'), null);
  assert.strictEqual(extractJson('{"incomplete": true'), null);
  assert.strictEqual(extractJson(null), null);
});

test('applyAttributeChanges clamps player attributes and updates NPCs', () => {
  const story = {
    globalAttributes: [
      { key: 'sanity', name: '理智', default: 100, min: 0, max: 100 },
      { key: 'implants', name: '义体负荷', default: 10, min: 0, max: 100 }
    ]
  };

  const gameState = {
    playerAttributes: { sanity: 10, implants: 90 },
    npcs: {
      'npc-k': { name: '老K', status: { relation: 50 } }
    }
  };

  // Test underflow min clamp and overflow max clamp
  applyAttributeChanges(gameState, story, {
    player: { sanity: -50, implants: 30 },
    'npc-k': { relation: 15 }
  });

  assert.strictEqual(gameState.playerAttributes.sanity, 0); // clamped at min 0
  assert.strictEqual(gameState.playerAttributes.implants, 100); // clamped at max 100
  assert.strictEqual(gameState.npcs['npc-k'].status.relation, 65);
});

test('/api/game/action handles successful LLM response with state updates', async () => {
  const originalFetch = globalThis.fetch;

  const mockLlmResponse = {
    storyText: "你偷偷溜进了黑市诊所的后门，发现了一台旧终端。",
    attributeChanges: {
      player: { sanity: -10, implants: 20 },
      "npc-k": { relation: 10 }
    },
    newNpc: {
      id: "npc-hacker",
      name: "零度",
      description: "黑客少女",
      status: { trust: 40 }
    },
    nextSuggestedChoices: [
      "黑入终端获取数据",
      "与零度交谈",
      "默默离开"
    ]
  };

  globalThis.fetch = async (url, options) => {
    // Intercept LLM API call
    if (typeof url === 'string' && url.includes('/chat/completions')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: "```json\n" + JSON.stringify(mockLlmResponse) + "\n```"
              }
            }
          ]
        })
      };
    }
    return originalFetch(url, options);
  };

  try {
    // 1. Init game state
    const initRes = await fetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'cyberpunk' })
    });
    const { gameState } = await initRes.json();

    // 2. Perform action
    const actionRes = await fetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: "去诊所后门看看",
        gameState,
        apiKey: "fake-test-key",
        baseUrl: "https://api.openai.com/v1",
        modelName: "gpt-4o"
      })
    });

    assert.strictEqual(actionRes.status, 200);
    const data = await actionRes.json();

    assert.strictEqual(data.storyText, mockLlmResponse.storyText);
    assert.strictEqual(data.gameState.playerAttributes.sanity, 90); // 100 - 10
    assert.strictEqual(data.gameState.playerAttributes.implants, 30); // 10 + 20
    assert.strictEqual(data.gameState.npcs['npc-k'].status.relation, 70); // 60 + 10
    assert.ok(data.gameState.npcs['npc-hacker']);
    assert.strictEqual(data.gameState.npcs['npc-hacker'].name, '零度');
    assert.strictEqual(data.choices.length, 3);
    assert.strictEqual(data.choices[0].text, "黑入终端获取数据");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('/api/game/action falls back on invalid JSON output from LLM', async () => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (url, options) => {
    if (typeof url === 'string' && url.includes('/chat/completions')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: { content: "Sorry, I am not feeling well today." }
            }
          ]
        })
      };
    }
    return originalFetch(url, options);
  };

  try {
    const initRes = await fetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'cyberpunk' })
    });
    const { gameState } = await initRes.json();

    const actionRes = await fetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: "做些危险的事情",
        gameState,
        apiKey: "fake-test-key"
      })
    });

    assert.strictEqual(actionRes.status, 200);
    const data = await actionRes.json();

    assert.strictEqual(data.isFallback, true);
    assert.strictEqual(data.storyText, "（你的这一步行动没有得到清晰的后续反馈，但世界依然在前行。周围的人似乎都警惕起来。）");
    assert.strictEqual(data.gameState.playerAttributes.sanity, 100); // Preserved
    assert.strictEqual(data.choices.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('/api/game/action falls back on network failure or missing apiKey', async () => {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (url, options) => {
    if (typeof url === 'string' && url.includes('/chat/completions')) {
      throw new Error("Network connection error");
    }
    return originalFetch(url, options);
  };

  try {
    const initRes = await fetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'cyberpunk' })
    });
    const { gameState } = await initRes.json();

    // With network error
    const actionRes1 = await fetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: "向前走",
        gameState,
        apiKey: "fake-test-key"
      })
    });
    assert.strictEqual(actionRes1.status, 200);
    const data1 = await actionRes1.json();
    assert.strictEqual(data1.isFallback, true);
    assert.strictEqual(data1.storyText, "（你的这一步行动没有得到清晰的后续反馈，但世界依然在前行。周围的人似乎都警惕起来。）");

    // Without apiKey
    const actionRes2 = await fetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: "向前走",
        gameState
      })
    });
    assert.strictEqual(actionRes2.status, 200);
    const data2 = await actionRes2.json();
    assert.strictEqual(data2.isFallback, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('/api/game/action returns 400 when gameState is missing', async () => {
  const actionRes = await fetch(`${baseUrl}/api/game/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerInput: "Hello" })
  });
  assert.strictEqual(actionRes.status, 400);
});
