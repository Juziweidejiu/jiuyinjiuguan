import test, { before, after } from 'node:test';
import assert from 'node:assert';
import app, { extractJson, applyAttributeChanges, applyAttributeMaxChanges, getEffectiveAttrMax, compressHistory, checkAndCollectActiveTriggers, evaluateActiveTriggers, buildComfyUIWorkflow, fetchComfyUIStatus, generateIllustrationPrompt, buildVisualPromptFallback, trimHistoryForBudget, createBasicAuthMiddleware } from '../index.js';
import { reconcileGameStateWithStory } from '../utils/gameState.js';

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

  // Thinking wrapped block (Scrubbing <think>...</think>)
  const thinkingJson = `<think>I need to think carefully.
I must output a JSON object.
</think>
{
  "storyText": "Thinking finished",
  "attributeChanges": { "player": { "sanity": 10 } }
}`;
  assert.deepStrictEqual(extractJson(thinkingJson), {
    storyText: "Thinking finished",
    attributeChanges: { player: { sanity: 10 } }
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
    ],
    npcTemplates: [
      {
        id: 'npc-k',
        name: '老K',
        attributes: {
          relation: { default: 50, min: 0, max: 100 }
        }
      }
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
    'npc-k': { relation: 100 }
  });

  assert.strictEqual(gameState.playerAttributes.sanity, 0); // clamped at min 0
  assert.strictEqual(gameState.playerAttributes.implants, 100); // clamped at max 100
  assert.strictEqual(gameState.npcs['npc-k'].status.relation, 100); // clamped at max 100
});

test('applyAttributeChanges guards against undeclared attributes and prototype property access', () => {
  const story = {
    globalAttributes: [
      { key: 'sanity', name: '理智', default: 100, min: 0, max: 100 }
    ]
  };

  const gameState = {
    playerAttributes: { sanity: 50 },
    npcs: {
      'npc-k': { name: '老K', status: { relation: 50 } }
    }
  };

  // Attempt prototype pollution / undeclared key injection
  applyAttributeChanges(gameState, story, {
    player: { sanity: 10, hackedAdminKey: 999, __proto__: { evil: true } },
    toString: { relation: 10 },
    '__proto__': { evil: true }
  });

  assert.strictEqual(gameState.playerAttributes.sanity, 60);
  assert.strictEqual(gameState.playerAttributes.hackedAdminKey, undefined);
  assert.strictEqual(Object.prototype.evil, undefined);
});

test('/api/game/action maps history roles correctly and handles non-array choices defensively', async () => {
  const originalFetch = globalThis.fetch;
  let lastCapturedMessages = null;

  globalThis.fetch = async (url, options) => {
    if (typeof url === 'string' && url.includes('/chat/completions')) {
      const body = JSON.parse(options.body);
      const isTracker = body.messages?.[0]?.content?.includes('TRPG 游戏世界状态追踪器');
      if (isTracker) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  currentTime: "第1天 下午",
                  currentLocation: "诊所后巷",
                  activeNpcs: ["npc-k"],
                  questStatus: "寻找被盗芯片"
                })
              }
            }]
          })
        };
      }
      lastCapturedMessages = body.messages;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  storyText: "Valid response with string choice output",
                  nextSuggestedChoices: "Single choice string fallback"
                })
              }
            }
          ]
        })
      };
    }
    return originalFetch(url, options);
  };

  try {
    const gameState = {
      storyId: 'cyberpunk',
      playerAttributes: { sanity: 100, implants: 10 },
      npcs: {},
      history: [
        { role: 'system', content: 'Initial narrative' },
        { role: 'player', content: 'Player move' },
        { role: 'director', content: 'Director narrative' }
      ]
    };

    const actionRes = await fetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: "Test action",
        gameState,
        apiKey: "fake-test-key"
      })
    });

    assert.strictEqual(actionRes.status, 200);
    const data = await actionRes.json();

    // Defensive array check handled string nextSuggestedChoices without crashing
    assert.deepStrictEqual(data.choices, []);

    // Verify role mapping sent to LLM
    // 0: system prompt, 1: assistant (mapped from system), 2: user (mapped from player), 3: assistant (mapped from director), 4: user (current playerInput)
    assert.strictEqual(lastCapturedMessages[0].role, 'system');
    assert.strictEqual(lastCapturedMessages[1].role, 'assistant');
    assert.strictEqual(lastCapturedMessages[2].role, 'user');
    assert.strictEqual(lastCapturedMessages[3].role, 'assistant');
    assert.strictEqual(lastCapturedMessages[4].role, 'user');
    assert.strictEqual(lastCapturedMessages[4].content, 'Test action');

  } finally {
    globalThis.fetch = originalFetch;
  }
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

test('compressHistory does not compress if history length <= 21', async () => {
  const shortGameState = {
    history: [
      { role: 'system', content: 'Initial text' },
      { role: 'player', content: 'Action 1' },
      { role: 'system', content: 'Story 1' }
    ]
  };
  await compressHistory(shortGameState, 'fake-key', 'https://openrouter.ai/api/v1', 'model');
  assert.strictEqual(shortGameState.history.length, 3);
});

test('compressHistory triggers progressive summary rollup when history is long', async () => {
  const history = [{ role: 'system', content: 'Initial startup context' }];
  for (let i = 0; i < 11; i++) {
    history.push({ role: 'player', content: `Player action ${i}` });
    history.push({ role: 'system', content: `Story response ${i}` });
  }

  const longGameState = { history };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "这是整理出来的大纲提要" } }]
      })
    };
  };

  try {
    await compressHistory(longGameState, 'fake-key', 'https://openrouter.ai/api/v1', 'model', 20);
    assert.strictEqual(longGameState.history.length, 8);
    assert.strictEqual(longGameState.history[0].content, 'Initial startup context');
    assert.match(longGameState.history[1].content, /🎬 \[前情提要\]/);
    assert.strictEqual(longGameState.history[2].content, 'Player action 8');
    assert.strictEqual(longGameState.history[7].content, 'Story response 10');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('compressHistory respects custom compressThreshold parameter and clamps to minimum 10', async () => {
  const history = [{ role: 'system', content: 'Initial startup context' }];
  for (let i = 0; i < 6; i++) {
    history.push({ role: 'player', content: `Action ${i}` });
    history.push({ role: 'system', content: `Story ${i}` });
  } // total 13 items

  const testGameState = { history };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: "这是自定义阈值整理的大纲" } }] })
  });

  try {
    // Threshold 10 should trigger with 13 items
    await compressHistory(testGameState, 'fake-key', 'https://openrouter.ai/api/v1', 'model', 10);
    assert.strictEqual(testGameState.history[0].content, 'Initial startup context');
    assert.match(testGameState.history[1].content, /🎬 \[前情提要\]/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('compressHistory prompts demand faithful summary without content censorship', async () => {
  const history = [{ role: 'system', content: 'Initial startup context' }];
  for (let i = 0; i < 6; i++) {
    history.push({ role: 'player', content: `Action ${i}` });
    history.push({ role: 'system', content: `Story ${i}` });
  }

  const testGameState = { history };

  const originalFetch = globalThis.fetch;
  let capturedBody = null;
  globalThis.fetch = async (url, options) => {
    capturedBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "忠实大纲" } }] })
    };
  };

  try {
    await compressHistory(testGameState, 'fake-key', 'https://openrouter.ai/api/v1', 'model', 10);

    // The LLM request must carry the faithful-summary / no-censorship instructions
    const systemMsg = capturedBody.messages.find(m => m.role === 'system');
    assert.ok(systemMsg.content.includes('忠实于剧情原文'), 'system prompt should require faithful summary');
    assert.ok(systemMsg.content.includes('不得省略、淡化或回避'), 'system prompt should forbid omitting sensitive content');

    const userMsg = capturedBody.messages.find(m => m.role === 'user');
    assert.ok(userMsg.content.includes('忠实于剧情原文'), 'user prompt should require faithful summary');
    assert.ok(userMsg.content.includes('不得省略、淡化、美化、回避或进行道德评判'), 'user prompt should forbid censoring sensitive plots');
    assert.ok(userMsg.content.includes('暴力、成人、黑暗'), 'user prompt should explicitly cover sensitive content types');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkAndCollectActiveTriggers aggregates active prompts upon satisfying conditions', () => {
  const story = {
    globalAttributes: [
      { key: "sanity", name: "理智", min: 0, max: 100 }
    ],
    triggers: [
      {
        id: "low_sanity_test",
        once: true,
        conditions: {
          attributes: { sanity: { "<": 30 } }  // 使用符号语法
        },
        prompt: "你开始有些疯狂。"
      },
      {
        id: "backdoor_keyword_test",
        once: true,
        conditions: {
          keyword: "暗号"
        },
        prompt: "你发现了一扇暗门。"
      }
    ]
  };

  const gameState = {
    playerAttributes: { sanity: 25 },
    triggeredEvents: [],
    history: []
  };

  // Test 1: 属性符号条件 (<) 匹配
  const res1 = checkAndCollectActiveTriggers(gameState, story, "进行普通探索");
  assert.match(res1, /你开始有些疯狂/);
  assert.deepStrictEqual(gameState.triggeredEvents, ["low_sanity_test"]);

  // Test 2: once: true 不应重复触发
  const res2 = checkAndCollectActiveTriggers(gameState, story, "进行普通探索");
  assert.strictEqual(res2, '');

  // Test 3: 关键词触发
  const res3 = checkAndCollectActiveTriggers(gameState, story, "我说出暗号");
  assert.match(res3, /你发现了一扇暗门/);
  assert.deepStrictEqual(gameState.triggeredEvents, ["low_sanity_test", "backdoor_keyword_test"]);
});

test('checkAndCollectActiveTriggers supports all symbol operators: >, <, >=, <=, =', () => {
  const story = {
    globalAttributes: [],
    triggers: [
      {
        id: "gt_test",
        conditions: { attributes: { hp: { ">": 80 } } },
        prompt: "hp大于80触发。"
      },
      {
        id: "lte_test",
        conditions: { attributes: { mp: { "<=": 10 } } },
        prompt: "mp小于等于10触发。"
      },
      {
        id: "eq_test",
        conditions: { attributes: { level: { "=": 5 } } },
        prompt: "level等于5触发。"
      }
    ]
  };

  const gameState = {
    playerAttributes: { hp: 90, mp: 10, level: 5 },
    triggeredEvents: [],
    history: []
  };

  const res = checkAndCollectActiveTriggers(gameState, story, "");
  assert.match(res, /hp大于80触发/);
  assert.match(res, /mp小于等于10触发/);
  assert.match(res, /level等于5触发/);
});

test('checkAndCollectActiveTriggers supports contains (keyword) check for both array and string', () => {
  const story = {
    globalAttributes: [],
    triggers: [
      {
        id: "contains_string_test",
        conditions: { contains: "荒坂" },
        prompt: "提及荒坂触发。"
      },
      {
        id: "contains_array_test",
        conditions: { contains: ["后巷", "死胡同", "胡同"] },
        prompt: "提及后巷相关区域触发。"
      }
    ]
  };

  const gameState = {
    playerAttributes: {},
    triggeredEvents: [],
    history: []
  };

  // Test string match
  const res1 = checkAndCollectActiveTriggers(gameState, story, "荒坂公司的追兵来了");
  assert.match(res1, /提及荒坂触发/);

  // Test array match
  const res2 = checkAndCollectActiveTriggers(gameState, story, "我躲进了旁边的死胡同里");
  assert.match(res2, /提及后巷相关区域触发/);
});

test('evaluateActiveTriggers returns matchedTriggers and records triggers in game action history', async () => {
  const customStory = {
    id: "test_trigger_logging_story",
    title: "触发器测试",
    description: "测试故事",
    globalAttributes: [{ key: "sanity", name: "理智", default: 100, min: 0, max: 100 }],
    startNode: {
      text: "你站在小巷口。",
      currentTime: "白天",
      currentLocation: "不夜城",
      questStatus: "探索",
      choices: [{ text: "走向后巷深处" }]
    },
    triggers: [
      {
        id: "alley_ambush",
        name: "后巷伏击",
        once: true,
        conditions: {
          contains: ["后巷", "小巷"]
        },
        prompt: "突然有伏兵出现！"
      }
    ]
  };

  const gameState = {
    storyId: "cyberpunk",
    playerAttributes: { sanity: 100 },
    triggeredEvents: [],
    history: []
  };

  const { activePromptsText, matchedTriggers } = evaluateActiveTriggers(gameState, customStory, "我快步走向后巷");
  assert.strictEqual(matchedTriggers.length, 1);
  assert.strictEqual(matchedTriggers[0].id, "alley_ambush");
  assert.strictEqual(matchedTriggers[0].name, "后巷伏击");
  assert.match(activePromptsText, /后巷伏击/);
  assert.deepStrictEqual(gameState.triggeredEvents, ["alley_ambush"]);

  // Test action API records role: trigger in history
  const res = await fetch(`${baseUrl}/api/game/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      gameState: {
        storyId: "cyberpunk",
        playerAttributes: { sanity: 10 }, // Triggers cyberpunk low sanity event
        triggeredEvents: [],
        history: []
      },
      playerInput: "我感到一阵头晕"
    })
  });
  const data = await res.json();
  assert.strictEqual(res.status, 200);
  const triggerLogs = data.gameState.history.filter(h => h.role === 'trigger');
  assert.ok(triggerLogs.length >= 1, "Should have recorded trigger event in history");
  assert.match(triggerLogs[0].content, /已被激活/);
});

test('buildComfyUIWorkflow constructs valid standard API workflow graph', () => {
  const workflow = buildComfyUIWorkflow({
    promptText: 'rainy cyberpunk alley',
    negativePrompt: 'blurry, ugly',
    checkpoint: 'sd_xl_base_1.0.safetensors',
    width: 1024,
    height: 1024,
    steps: 25,
    cfg: 8.0,
    sampler_name: 'dpmpp_2m',
    scheduler: 'karras',
    seed: 99999
  });

  assert.strictEqual(workflow["3"].class_type, "KSampler");
  assert.strictEqual(workflow["3"].inputs.steps, 25);
  assert.strictEqual(workflow["3"].inputs.cfg, 8.0);
  assert.strictEqual(workflow["3"].inputs.sampler_name, "dpmpp_2m");
  assert.strictEqual(workflow["3"].inputs.scheduler, "karras");
  assert.strictEqual(workflow["3"].inputs.seed, 99999);
  assert.strictEqual(workflow["4"].inputs.ckpt_name, "sd_xl_base_1.0.safetensors");
  assert.strictEqual(workflow["5"].inputs.width, 1024);
  assert.strictEqual(workflow["5"].inputs.height, 1024);
  assert.match(workflow["6"].inputs.text, /rainy cyberpunk alley/);
  assert.strictEqual(workflow["7"].inputs.text, "blurry, ugly");
  assert.strictEqual(workflow["9"].class_type, "SaveImage");
});

test('/api/comfyui/status checks connectivity and returns status schema', async () => {
  const res = await fetch(`${baseUrl}/api/comfyui/status?url=http://127.0.0.1:8188`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(typeof data.connected, 'boolean');
  assert.ok(Array.isArray(data.checkpoints));
});

test('/api/comfyui/generate returns error on missing prompt', async () => {
  const res = await fetch(`${baseUrl}/api/comfyui/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.match(data.error, /required/);
});

test('/api/comfyui/view requires filename parameter', async () => {
  const res = await fetch(`${baseUrl}/api/comfyui/view`);
  assert.strictEqual(res.status, 400);
});

test('generateIllustrationPrompt synthesizes context-aware prompt correctly with and without apiKey', async () => {
  const mockStory = {
    title: '赛博朋克：不夜城',
    description: '霓虹闪烁的黑暗未来都市。',
    npcTemplates: [{ id: 'k', name: '老K', description: '义体医生' }]
  };

  const mockGameState = {
    currentTime: '暴雨深夜',
    currentLocation: '黑诊所后巷',
    questStatus: '交付未知芯片',
    npcs: { k: { name: '老K', description: '黑市义体医生', status: { 好感度: 60 } } }
  };

  // Test fallback without apiKey
  const fallback = await generateIllustrationPrompt({
    story: mockStory,
    gameState: mockGameState,
    currentSceneText: '老K在无影灯下递给你一块泛着幽蓝光芒的军工加密芯片。',
    apiKey: ''
  });

  assert.ok(fallback.positivePrompt.includes('masterpiece'));
  assert.ok(fallback.positivePrompt.includes('cyberpunk'));
  assert.ok(fallback.positivePrompt.includes('cybernetic doctor'));
  assert.ok(fallback.positivePrompt.includes('microchip'));
  assert.ok(fallback.negativePrompt.includes('low quality'));

  // Test LLM synthesis when fetch is mocked
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (typeof url === 'string' && url.includes('/chat/completions')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                positivePrompt: "masterpiece, best quality, cinematic shot of cybernetic doctor in dark neon rain-slicked clinic holding a glowing encrypted data chip, highly detailed, 8k",
                negativePrompt: "low quality, bad anatomy, blurry, distorted, modern clothes, text"
              })
            }
          }]
        })
      };
    }
    return originalFetch(url, options);
  };

  try {
    const result = await generateIllustrationPrompt({
      story: mockStory,
      gameState: mockGameState,
      currentSceneText: '老K在无影灯下递给你一块泛着幽蓝光芒的军工加密芯片。',
      apiKey: 'test-key',
      baseUrl: 'https://openrouter.ai/api/v1',
      modelName: 'gpt-4o'
    });

    assert.match(result.positivePrompt, /cybernetic doctor/);
    assert.match(result.positivePrompt, /glowing encrypted data chip/);
    assert.match(result.negativePrompt, /bad anatomy/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('/api/comfyui/progress/:promptId returns status object', async () => {
  const res = await fetch(`${baseUrl}/api/comfyui/progress/fake-prompt-id?comfyUrl=http://127.0.0.1:8188`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(typeof data.completed, 'boolean');
});

test('POST /api/game/track-state handles background tracking and returns tracker state', async () => {
  const res = await fetch(`${baseUrl}/api/game/track-state`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerInput: '去诊所后门',
      storyText: '你穿过狭窄的走廊，来到了地下黑诊所的后门。',
      currentGameState: {
        storyId: 'cyberpunk',
        currentTime: '第1天 上午',
        currentLocation: '黑诊所',
        questStatus: '探索诊所',
        npcs: { k: { name: '老K' } }
      }
    })
  });

  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.trackerState, null); // null without apiKey, handled safely
});

test('Cloud save and config sync endpoints (POST/GET/DELETE /api/game/save and /api/config)', async () => {
  // 1. Sync config
  const configRes = await fetch(`${baseUrl}/api/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      config: {
        apiKey: 'test-sync-key',
        baseUrl: 'https://openrouter.ai/api/v1',
        modelName: 'google/gemini-2.5-flash',
        chatFontSize: 18,
        chatLineHeight: 1.8
      }
    })
  });
  assert.strictEqual(configRes.status, 200);

  const getConfigRes = await fetch(`${baseUrl}/api/config`);
  assert.strictEqual(getConfigRes.status, 200);
  const configData = await getConfigRes.json();
  assert.strictEqual(configData.config.apiKey, 'test-sync-key');
  assert.strictEqual(configData.config.chatFontSize, 18);
  assert.strictEqual(configData.config.chatLineHeight, 1.8);

  // 2. Save game progress
  const savePayload = {
    storyId: 'test_sync_story',
    storyTitle: '测试同步故事',
    savedAt: new Date().toISOString(),
    savedAtFormatted: '刚刚',
    turnCount: 5,
    totalMessages: 10,
    currentLocation: '测试地点',
    currentTime: '第1天',
    gameState: {
      storyId: 'test_sync_story',
      history: [{ role: 'system', content: '开局' }]
    }
  };

  const saveRes = await fetch(`${baseUrl}/api/game/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storyId: 'test_sync_story',
      savePayload
    })
  });
  assert.strictEqual(saveRes.status, 200);

  // 3. Get all saves
  const getAllRes = await fetch(`${baseUrl}/api/game/saves`);
  assert.strictEqual(getAllRes.status, 200);
  const allData = await getAllRes.json();
  const foundSave = allData.saves.find(s => s.storyId === 'test_sync_story');
  assert.ok(foundSave);
  assert.strictEqual(foundSave.storyTitle, '测试同步故事');

  // 4. Get specific save
  const getSingleRes = await fetch(`${baseUrl}/api/game/save/test_sync_story`);
  assert.strictEqual(getSingleRes.status, 200);
  const singleData = await getSingleRes.json();
  assert.strictEqual(singleData.save.storyId, 'test_sync_story');

  // 5. Delete save
  const delRes = await fetch(`${baseUrl}/api/game/save/test_sync_story`, {
    method: 'DELETE'
  });
  assert.strictEqual(delRes.status, 200);

  const checkDelRes = await fetch(`${baseUrl}/api/game/save/test_sync_story`);
  assert.strictEqual(checkDelRes.status, 404);
});

test('POST /api/game/init successfully switches and initializes different stories', async () => {
  const storiesListRes = await fetch(`${baseUrl}/api/stories`);
  assert.strictEqual(storiesListRes.status, 200);
  const stories = await storiesListRes.json();
  assert.ok(stories.length >= 3);

  for (const story of stories) {
    const initRes = await fetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: story.id })
    });
    assert.strictEqual(initRes.status, 200);
    const data = await initRes.json();
    assert.strictEqual(data.gameState.storyId, story.id);
    assert.ok(data.gameState.history.length >= 1);
    assert.strictEqual(data.gameState.history[0].role, 'system');
    assert.strictEqual(data.title, story.title);
  }
});

test('reconcileGameStateWithStory correctly synchronizes edited, added, and removed NPCs', async () => {
  const { reconcileGameStateWithStory } = await import('../utils/gameState.js');

  const initialGameState = {
    storyId: 'test_story',
    playerAttributes: { hp: 80, old_attr: 10 },
    npcs: {
      'npc-k': {
        name: '老K',
        description: '原黑市医生',
        status: { favor: 65, injury: 'none' }
      },
      'npc-deleted': {
        name: '将被删除的角色',
        description: '即将离开',
        status: { favor: 10 }
      },
      'npc-temp-1': {
        name: '路过的巡警',
        description: 'GM临场生成NPC',
        status: { alert: true }
      }
    },
    activeNpcs: ['npc-k', 'npc-deleted']
  };

  const updatedStory = {
    id: 'test_story',
    title: '更新后的故事标题',
    globalAttributes: [
      { key: 'hp', name: '生命', default: 100 },
      { key: 'mana', name: '魔力', default: 50 }
    ],
    npcTemplates: [
      {
        id: 'npc-k',
        name: '李医生（原老K）',
        description: '反抗军核心医生，已脱离黑市',
        attributes: {
          favor: { default: 50 },
          trust: { default: 30 }
        }
      },
      {
        id: 'npc-new-ally',
        name: '新盟友阿尔法',
        description: '刚刚加入的同伴',
        attributes: {
          favor: { default: 40 }
        }
      }
    ]
  };

  const reconciled = reconcileGameStateWithStory(initialGameState, updatedStory);

  // 1. Existing NPC npc-k: name and description updated, in-game favor (65) preserved, missing 'trust' added (30)
  assert.strictEqual(reconciled.npcs['npc-k'].name, '李医生（原老K）');
  assert.strictEqual(reconciled.npcs['npc-k'].description, '反抗军核心医生，已脱离黑市');
  assert.strictEqual(reconciled.npcs['npc-k'].status.favor, 65);
  assert.strictEqual(reconciled.npcs['npc-k'].status.trust, 30);

  // 2. Newly added NPC npc-new-ally created with default status
  assert.ok(reconciled.npcs['npc-new-ally']);
  assert.strictEqual(reconciled.npcs['npc-new-ally'].name, '新盟友阿尔法');
  assert.strictEqual(reconciled.npcs['npc-new-ally'].status.favor, 40);

  // 3. Removed template NPC deleted, but dynamic in-game NPC npc-temp-1 preserved
  assert.strictEqual(reconciled.npcs['npc-deleted'], undefined);
  assert.ok(reconciled.npcs['npc-temp-1']);
  assert.strictEqual(reconciled.npcs['npc-temp-1'].name, '路过的巡警');

  // 4. activeNpcs pruned
  assert.deepStrictEqual(reconciled.activeNpcs, ['npc-k']);

  // 5. Player attributes: hp (80) preserved, old_attr removed, mana (50) added
  assert.strictEqual(reconciled.playerAttributes.hp, 80);
  assert.strictEqual(reconciled.playerAttributes.old_attr, undefined);
  assert.strictEqual(reconciled.playerAttributes.mana, 50);
});

test('POST /api/game/action automatically reconciles game state with modified story on disk', async () => {
  // Init game with cyberpunk
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'cyberpunk' })
  });
  assert.strictEqual(initRes.status, 200);
  const initData = await initRes.json();

  // Send an action with outdated NPC name in gameState
  const modifiedClientState = JSON.parse(JSON.stringify(initData.gameState));
  modifiedClientState.npcs['npc-k'].name = '已被客户端覆盖的旧名';

  const actionRes = await fetch(`${baseUrl}/api/game/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerInput: '环顾四周',
      gameState: modifiedClientState,
      apiKey: '' // triggers safe fallback
    })
  });
  assert.strictEqual(actionRes.status, 200);
  const actionData = await actionRes.json();

  // The server must reconcile with cyberpunk.json on disk where npc-k name is '老K'
  assert.strictEqual(actionData.gameState.npcs['npc-k'].name, '老K');
  assert.ok(Array.isArray(actionData.globalAttributes));
  assert.ok(typeof actionData.title === 'string');
});

test('triggers added and deleted in story dynamically synchronize and activate in actions', async () => {
  const dynamicStoryId = 'test_dynamic_trig_story';
  const customStory = {
    id: dynamicStoryId,
    title: '触发器动态测试',
    description: '测试触发器动态添加与删除',
    globalAttributes: [{ key: 'hp', name: '生命', default: 100 }],
    npcTemplates: [],
    startNode: {
      text: '测试开局',
      currentTime: '第1天',
      currentLocation: '起始大厅',
      questStatus: '进行中',
      activeNpcs: []
    },
    triggers: [
      {
        id: 'trig_secret_room',
        name: '发现暗室',
        conditions: { contains: '暗室' },
        prompt: '【剧情演义】玩家发现暗室，触发隐藏剧情'
      }
    ]
  };

  // 1. Save initial story with trig_secret_room
  const saveRes = await fetch(`${baseUrl}/api/stories/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(customStory)
  });
  assert.strictEqual(saveRes.status, 200);

  // 2. Initialize game state
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: dynamicStoryId })
  });
  assert.strictEqual(initRes.status, 200);
  let { gameState } = await initRes.json();

  // 3. Trigger condition met: input contains '暗室' -> trig_secret_room activates!
  const actionRes1 = await fetch(`${baseUrl}/api/game/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerInput: '我搜索墙壁上的暗室开关',
      gameState,
      apiKey: ''
    })
  });
  assert.strictEqual(actionRes1.status, 200);
  const data1 = await actionRes1.json();
  assert.ok(data1.triggeredEvents.some(t => t.id === 'trig_secret_room'));
  gameState = data1.gameState;

  // 4. Now update story: DELETE trig_secret_room and ADD trig_trap
  customStory.triggers = [
    {
      id: 'trig_trap',
      name: '触发毒刺陷阱',
      conditions: { contains: '踩雷' },
      prompt: '【剧情演义】玩家踩中机关毒刺'
    }
  ];
  const saveRes2 = await fetch(`${baseUrl}/api/stories/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(customStory)
  });
  assert.strictEqual(saveRes2.status, 200);

  // 5. Action with old keyword '暗室' -> must NOT trigger anymore because it was deleted
  const actionRes2 = await fetch(`${baseUrl}/api/game/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerInput: '我再次观察暗室',
      gameState,
      apiKey: ''
    })
  });
  assert.strictEqual(actionRes2.status, 200);
  const data2 = await actionRes2.json();
  assert.strictEqual(data2.triggeredEvents.some(t => t.id === 'trig_secret_room'), false);
  gameState = data2.gameState;

  // 6. Action with new keyword '踩雷' -> newly added trig_trap activates!
  const actionRes3 = await fetch(`${baseUrl}/api/game/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerInput: '我不小心踩雷了',
      gameState,
      apiKey: ''
    })
  });
  assert.strictEqual(actionRes3.status, 200);
  const data3 = await actionRes3.json();
  assert.ok(data3.triggeredEvents.some(t => t.id === 'trig_trap'));

  // Clean up test story
  await fetch(`${baseUrl}/api/stories/${dynamicStoryId}`, { method: 'DELETE' });
});

test('sanitizeTrackerState falls back to previous state when tracker output is invalid, null, or has illegal fields', async () => {
  const { sanitizeTrackerState } = await import('../utils/gameState.js');

  const prevGameState = {
    storyId: 'cyberpunk',
    currentTime: '第1天 下午',
    currentLocation: '老K的黑诊所',
    questStatus: '向老K打探芯片情报',
    playerInnerThought: '必须步步为营，老K眼神很不自然。',
    playerShortTermGoal: '确认芯片真伪',
    playerLongTermGoal: '赎回自己的神经义体',
    activeNpcs: ['npc-k'],
    npcs: {
      'npc-k': {
        name: '老K',
        location: '诊所内室工作台',
        innerThought: '这芯片价值连城，我绝不能放他走。',
        shortTermGoal: '拖延时间进行深度扫描',
        longTermGoal: '赚大钱脱离底层',
        status: { 信任度: 40 }
      }
    }
  };

  // Case 1: Tracker gives completely illegal / null / non-object output -> fallback 100% to previous state
  const fallback1 = sanitizeTrackerState(null, prevGameState);
  assert.strictEqual(fallback1.currentTime, '第1天 下午');
  assert.strictEqual(fallback1.currentLocation, '老K的黑诊所');
  assert.strictEqual(fallback1.questStatus, '向老K打探芯片情报');
  assert.strictEqual(fallback1.playerInnerThought, '必须步步为营，老K眼神很不自然。');
  assert.strictEqual(fallback1.playerShortTermGoal, '确认芯片真伪');
  assert.strictEqual(fallback1.playerLongTermGoal, '赎回自己的神经义体');
  assert.deepStrictEqual(fallback1.activeNpcs, ['npc-k']);
  assert.strictEqual(fallback1.npcs['npc-k'].location, '诊所内室工作台');
  assert.strictEqual(fallback1.npcs['npc-k'].innerThought, '这芯片价值连城，我绝不能放他走。');
  assert.strictEqual(fallback1.npcs['npc-k'].shortTermGoal, '拖延时间进行深度扫描');
  assert.strictEqual(fallback1.npcs['npc-k'].longTermGoal, '赚大钱脱离底层');

  // Case 2: Tracker gives partial / illegal fields (e.g. empty string, 'null', invalid types) -> illegal fields fall back to previous state
  const badTrackerOutput = {
    currentTime: '   ', // whitespace only -> illegal
    currentLocation: 'null', // illegal string
    questStatus: 12345, // non-string -> illegal
    playerInnerThought: '', // empty -> illegal
    playerShortTermGoal: '找到暗门逃离', // valid!
    playerLongTermGoal: 'undefined', // illegal
    activeNpcs: 'npc-k', // not an array -> illegal
    npcs: {
      'npc-k': {
        location: '', // illegal -> fallback to previous
        innerThought: 'none', // illegal -> fallback
        shortTermGoal: '拔枪威吓', // valid!
        longTermGoal: null // illegal -> fallback
      }
    }
  };

  const fallback2 = sanitizeTrackerState(badTrackerOutput, prevGameState);
  assert.strictEqual(fallback2.currentTime, '第1天 下午'); // kept
  assert.strictEqual(fallback2.currentLocation, '老K的黑诊所'); // kept
  assert.strictEqual(fallback2.questStatus, '向老K打探芯片情报'); // kept
  assert.strictEqual(fallback2.playerInnerThought, '必须步步为营，老K眼神很不自然。'); // kept
  assert.strictEqual(fallback2.playerShortTermGoal, '找到暗门逃离'); // updated
  assert.strictEqual(fallback2.playerLongTermGoal, '赎回自己的神经义体'); // kept
  assert.deepStrictEqual(fallback2.activeNpcs, ['npc-k']); // kept
  assert.strictEqual(fallback2.npcs['npc-k'].location, '诊所内室工作台'); // kept
  assert.strictEqual(fallback2.npcs['npc-k'].innerThought, '这芯片价值连城，我绝不能放他走。'); // kept
  assert.strictEqual(fallback2.npcs['npc-k'].shortTermGoal, '拔枪威吓'); // updated
  assert.strictEqual(fallback2.npcs['npc-k'].longTermGoal, '赚大钱脱离底层'); // kept

  // Case 3: Valid tracker output -> completely updates
  const goodTrackerOutput = {
    currentTime: '第1天 傍晚',
    currentLocation: '下层霓虹小巷',
    questStatus: '甩掉追兵',
    playerInnerThought: '老K果然不可信，幸好溜得快。',
    playerShortTermGoal: '隐入雨夜人潮',
    playerLongTermGoal: '寻找反抗军联络点',
    activeNpcs: [],
    npcs: {
      'npc-k': {
        location: '诊所门前',
        innerThought: '居然让他跑了，得立刻向帮派汇报。',
        shortTermGoal: '联系虎爪帮打手封锁街区',
        longTermGoal: '免遭帮派惩罚'
      }
    }
  };

  const result3 = sanitizeTrackerState(goodTrackerOutput, prevGameState);
  assert.strictEqual(result3.currentTime, '第1天 傍晚');
  assert.strictEqual(result3.currentLocation, '下层霓虹小巷');
  assert.strictEqual(result3.questStatus, '甩掉追兵');
  assert.strictEqual(result3.playerInnerThought, '老K果然不可信，幸好溜得快。');
  assert.strictEqual(result3.playerShortTermGoal, '隐入雨夜人潮');
  assert.strictEqual(result3.playerLongTermGoal, '寻找反抗军联络点');
  assert.deepStrictEqual(result3.activeNpcs, []);
  assert.strictEqual(result3.npcs['npc-k'].location, '诊所门前');
  assert.strictEqual(result3.npcs['npc-k'].innerThought, '居然让他跑了，得立刻向帮派汇报。');
  assert.strictEqual(result3.npcs['npc-k'].shortTermGoal, '联系虎爪帮打手封锁街区');
  assert.strictEqual(result3.npcs['npc-k'].longTermGoal, '免遭帮派惩罚');
});

test('trimHistoryForBudget preserves opening, latest summary, and newest turns within budget', () => {
  const history = [
    { role: 'system', content: 'OPENING' },
    { role: 'player', content: 'A'.repeat(200) },
    { role: 'director', content: 'B'.repeat(200) },
    { role: 'system', content: '🎬 [前情提要] SUMMARY' },
    { role: 'player', content: 'C'.repeat(200) },
    { role: 'director', content: 'LATEST_DIR' }
  ];
  const trimmed = trimHistoryForBudget(history, 260);
  assert.strictEqual(trimmed[0].content, 'OPENING');
  assert.strictEqual(trimmed[1].content, '🎬 [前情提要] SUMMARY');
  assert.strictEqual(trimmed[trimmed.length - 1].content, 'LATEST_DIR');
  assert.ok(trimmed.length < history.length);
});

test('/api/game/action sends Gemini compat params and aborts retries immediately on 401', async () => {
  const originalFetch = globalThis.fetch;
  let callCount = 0;
  let capturedBody = null;
  let capturedHeaders = null;

  globalThis.fetch = async (url, options) => {
    if (typeof url === 'string' && url.includes('generativelanguage.googleapis.com')) {
      callCount += 1;
      capturedBody = JSON.parse(options.body);
      capturedHeaders = options.headers;
      return {
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        json: async () => ({ error: { message: 'API key not valid' } })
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
        playerInput: '查看街角',
        gameState,
        apiKey: 'bad-google-key',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        modelName: 'gemini-3.8-flash'
      })
    });
    assert.strictEqual(actionRes.status, 200);
    const data = await actionRes.json();
    assert.strictEqual(data.isFallback, true);
    assert.strictEqual(callCount, 1);
    assert.strictEqual(capturedBody.max_tokens, 4096);
    assert.strictEqual(capturedBody.reasoning_effort, 'low');
    assert.strictEqual(capturedHeaders['HTTP-Referer'], undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('createBasicAuthMiddleware enforces credentials when password is set and bypasses when empty', () => {
  const openMw = createBasicAuthMiddleware('player', '');
  let passed = false;
  openMw({ headers: {} }, {}, () => { passed = true; });
  assert.strictEqual(passed, true);

  const lockedMw = createBasicAuthMiddleware('wuxia', 'secret-123');
  let status = 200;
  let headers = {};
  const mockRes = {
    setHeader: (k, v) => { headers[k] = v; },
    status: (code) => { status = code; return { send: () => {} }; }
  };

  passed = false;
  lockedMw({ headers: {} }, mockRes, () => { passed = true; });
  assert.strictEqual(passed, false);
  assert.strictEqual(status, 401);
  assert.match(headers['WWW-Authenticate'], /Basic/);

  status = 200;
  passed = false;
  const goodToken = Buffer.from('wuxia:secret-123').toString('base64');
  lockedMw({ headers: { authorization: `Basic ${goodToken}` } }, mockRes, () => { passed = true; });
  assert.strictEqual(passed, true);
  assert.strictEqual(status, 200);
});

test('generateIllustrationPrompt and buildVisualPromptFallback enforce Jiuyin Ming-dynasty 3D art guide', async () => {
  const jiuyinStory = {
    id: 'jiuyin_sandbox',
    artProfile: 'jiuyin_3d',
    title: '问剑九阴：大明江湖沙盒',
    description: '大明正德年间写实武侠江湖，包含青云堡与七大宗门。'
  };
  const gameState = {
    currentTime: '正德三年 · 四月中旬',
    currentLocation: '苏州官道雨巷',
    npcs: {}
  };

  // 1. Offline fallback with Z-Turbo (preferChinesePrompt: true) — even with 青云/宗门 keywords must NOT become xianxia
  const cnFallback = await generateIllustrationPrompt({
    story: jiuyinStory,
    gameState,
    currentSceneText: '细雨打湿青石板，少年侠客背剑前行。',
    apiKey: '',
    preferChinesePrompt: true
  });
  assert.match(cnFallback.positivePrompt, /凡人修仙传/);
  assert.match(cnFallback.positivePrompt, /大明九阴武侠江湖实景/);
  assert.match(cnFallback.positivePrompt, /绝无浮空岛/);
  assert.match(cnFallback.positivePrompt, /江南青石板/);

  // 2. Offline fallback for SDXL/Illustrious (preferChinesePrompt: false)
  const enFallback = buildVisualPromptFallback({
    story: jiuyinStory,
    gameState,
    currentSceneText: '细雨苏州街巷',
    preferChinesePrompt: false
  });
  assert.match(enFallback.positivePrompt, /Ming dynasty/i);
  assert.match(enFallback.negativePrompt, /floating island/i);
  assert.match(enFallback.negativePrompt, /japanese torii/i);

  // 3. /api/comfyui/prompt with Z-Turbo custom workflow auto-selects Chinese prompt, skips legacy Danbooru prefix, injects node 27
  const originalFetch = globalThis.fetch;
  let capturedLlmSystemPrompt = '';
  let capturedComfyPayload = null;
  try {
    globalThis.fetch = async (url, opts) => {
      const targetUrl = String(url);
      if (targetUrl.startsWith(baseUrl)) {
        return originalFetch(url, opts);
      }
      if (targetUrl.includes('/chat/completions')) {
        const body = JSON.parse(opts.body);
        capturedLlmSystemPrompt = body.messages?.[0]?.content || '';
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  positivePrompt: '中国顶级3D国漫动画风格，《凡人修仙传》动画风格，虚幻引擎5电影级写实国风CG渲染，苏州水乡青石板雨巷，年轻剑客伫立，绝无浮空岛、发光法阵及文字水印',
                  negativePrompt: 'floating island, blurry'
                })
              }
            }]
          })
        };
      }
      if (targetUrl.includes('/prompt')) {
        capturedComfyPayload = JSON.parse(opts.body);
        return {
          ok: true,
          status: 200,
          json: async () => ({ prompt_id: 'mock-zturbo-123' })
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    const customZTurbo = JSON.stringify({
      "28": { class_type: "UnetLoaderGGUF", inputs: { unet_name: "z-image-turbo-Q5_K_M.gguf" } },
      "27": { class_type: "CLIPTextEncode", inputs: { text: "" } },
      "33": { class_type: "ConditioningZeroOut", inputs: { conditioning: ["27", 0] } },
      "3": { class_type: "KSampler", inputs: { seed: 1, steps: 9, cfg: 1.0 } }
    });

    const res = await fetch(`${baseUrl}/api/comfyui/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        comfyUrl: 'http://127.0.0.1:8188',
        storyId: 'jiuyin_sandbox',
        gameState: { ...gameState, storyId: 'jiuyin_sandbox' },
        currentSceneText: '细雨落苏州青石巷',
        stylePrefix: 'masterpiece, best quality, absurdres, ',
        workflowMode: 'custom',
        customWorkflowJson: customZTurbo,
        positiveNodeId: '27',
        negativeNodeId: '',
        apiKey: 'mock-key',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        modelName: 'gemini-3.8-flash'
      })
    });

    assert.strictEqual(res.status, 200);
    assert.match(capturedLlmSystemPrompt, /凡人修仙传/);
    assert.match(capturedLlmSystemPrompt, /Z-Image-Turbo/);
    const node27Text = capturedComfyPayload?.prompt?.['27']?.inputs?.text || '';
    assert.match(node27Text, /《凡人修仙传》/);
    assert.strictEqual(node27Text.includes('absurdres'), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('dynamic attribute caps expand via realm/gear progression and reconcile legacy saves cleanly', async () => {
  const story = {
    id: 'jiuyin_test',
    globalAttributes: [
      { key: 'hp', name: '气血', default: 100, min: 0, max: 100, hardMax: 5000 },
      { key: 'neili', name: '内力修为', default: 10, min: 0, max: 300, hardMax: 5000 },
      { key: 'karma', name: '福缘', default: 50, min: 0, max: 100 }
    ]
  };

  // 1. Legacy save reconciliation initializes missing caps and clamps safely
  let legacyState = {
    playerAttributes: { hp: 100, neili: 50, karma: 60 },
    playerAttributeMax: { hp: 220, obsolete_key: 99 }
  };
  legacyState = reconcileGameStateWithStory(legacyState, story);
  assert.strictEqual(legacyState.playerAttributeMax.hp, 220);
  assert.strictEqual(legacyState.playerAttributeMax.neili, 300);
  assert.strictEqual(legacyState.playerAttributeMax.obsolete_key, undefined);

  // 2. applyAttributeMaxChanges expands caps bounded by hardMax & ignores non-dynamic karma
  applyAttributeMaxChanges(legacyState, story, { hp: 150, neili: 10000, karma: 50 });
  assert.strictEqual(getEffectiveAttrMax(legacyState, story.globalAttributes[0]), 370);
  assert.strictEqual(getEffectiveAttrMax(legacyState, story.globalAttributes[1]), 5000);
  assert.strictEqual(getEffectiveAttrMax(legacyState, story.globalAttributes[2]), 100);

  // 3. applyAttributeChanges clamps against expanded dynamic cap instead of base max
  applyAttributeChanges(legacyState, story, { player: { hp: 200, karma: 80 } });
  assert.strictEqual(legacyState.playerAttributes.hp, 300);
  assert.strictEqual(legacyState.playerAttributes.karma, 100);

  // 4. End-to-end jiuyin_sandbox init & action applies attributeMaxChanges BEFORE attributeChanges
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'jiuyin_sandbox' })
  });
  assert.strictEqual(initRes.status, 200);
  const initData = await initRes.json();
  assert.strictEqual(initData.gameState.playerAttributeMax.hp, 100);
  assert.strictEqual(initData.gameState.playerAttributeMax.neili, 300);
  assert.strictEqual(initData.gameState.playerAttributeMax.comprehension, 300);
  assert.strictEqual(initData.gameState.playerAttributeMax.gear, 200);
  assert.strictEqual(initData.gameState.playerAttributeMax.reputation, 500);

  const originalFetch = globalThis.fetch;
  const origRandom = Math.random;
  try {
    // 固定掷骰为上签，避免 chaosEngine 随机掷出下签/中签时触发护栏剥离或扣血
    Math.random = () => 0.85;
    globalThis.fetch = async (url, opts) => {
      if (String(url).startsWith(baseUrl)) {
        return originalFetch(url, opts);
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                storyText: '主角冲破初窥门径关隘，打熬筋骨并换上百炼精钢剑。',
                attributeMaxChanges: { hp: 150, gear: 300 },
                attributeChanges: { player: { hp: 50, gear: 120 } },
                nextSuggestedChoices: ['继续闯荡']
              })
            }
          }]
        })
      };
    };

    const actionRes = await fetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: 'jiuyin_sandbox',
        playerInput: '突破境界并换装精钢剑',
        gameState: initData.gameState,
        apiKey: 'mock-key',
        baseUrl: 'https://api.openai.com/v1',
        modelName: 'gpt-4o'
      })
    });
    assert.strictEqual(actionRes.status, 200);
    const actionData = await actionRes.json();
    assert.strictEqual(actionData.gameState.playerAttributeMax.hp, 250);
    assert.strictEqual(actionData.gameState.playerAttributes.hp, 150);
    assert.strictEqual(actionData.gameState.playerAttributeMax.gear, 500);
    assert.strictEqual(actionData.gameState.playerAttributes.gear, 155);
  } finally {
    Math.random = origRandom;
    globalThis.fetch = originalFetch;
  }
});

test('jiuyin_sandbox /api/game/action injects compendium prompt, merges dossierChanges + trigger.grantDossier, sanitizes narrative, and hides combatEval', async () => {
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'jiuyin_sandbox' })
  });
  assert.strictEqual(initRes.status, 200);
  const { gameState } = await initRes.json();

  const originalFetch = globalThis.fetch;
  const origRandom = Math.random;
  let capturedDirectorSystemPrompt = '';
  try {
    Math.random = () => 0.9;
    globalThis.fetch = async (url, opts) => {
      if (String(url).startsWith(baseUrl)) {
        return originalFetch(url, opts);
      }
      const body = JSON.parse(opts.body);
      capturedDirectorSystemPrompt = body.messages?.[0]?.content || '';
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                storyText: '破庙雨夜里洪老七灌了一口酒，使出【实招】「见龙在田」，又点拨你一式的实招「云手推波」与【架招】「四两拨千斤」。',
                combatEval: { playerMoveType: 'real', enemyMoveType: 'parry', attrMatch: 'counter', note: '沉掌破守势' },
                attributeChanges: { player: { silver: -15 } },
                dossierChanges: {
                  addNeigong: [{ id: 'ng_qingshan_tuna', name: '青山吐纳诀(第1层)' }],
                  addItems: [{ id: 'item_zhuyeqing', name: '竹叶青老酒', qty: 1 }]
                },
                nextSuggestedChoices: ['谢过前辈继续赶路']
              })
            }
          }]
        })
      };
    };

    const actionRes = await fetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '在破庙买酒替丐帮老前辈解围',
        gameState,
        apiKey: 'mock-key',
        baseUrl: 'https://api.openai.com/v1',
        modelName: 'gpt-4o'
      })
    });
    assert.strictEqual(actionRes.status, 200);
    const data = await actionRes.json();

    assert.match(capturedDirectorSystemPrompt, /【主角当前行囊与已学摘要】/);
    assert.match(capturedDirectorSystemPrompt, /【当前机缘关联参考典籍】/);
    assert.match(capturedDirectorSystemPrompt, /"combatEval"/);
    assert.match(capturedDirectorSystemPrompt, /"dossierChanges"/);
    assert.match(capturedDirectorSystemPrompt, /实招、虚招、架招、怒招/);

    assert.ok(data.triggeredEvents.some((t) => t.id === 'temple_aid_beggar_sect'));
    assert.ok(data.gameState.playerDossier.martialArts.some((a) => a.id === 'xianglong_zhang'));
    assert.ok(data.gameState.playerDossier.neigong.learned.some((n) => n.id === 'ng_qingshan_tuna' && n.name === '青山吐纳诀'));
    assert.strictEqual(data.gameState.playerDossier.neigong.activeId, 'ng_qingshan_tuna');
    assert.ok(data.gameState.playerDossier.bag.items.some((i) => i.id === 'item_zhuyeqing' && i.qty === 1));

    assert.strictEqual(/【\s*(?:实招|架招)\s*】|实招|架招/.test(data.storyText), false);
    assert.strictEqual(data.combatEval, undefined);
    const lastDirEntry = [...data.gameState.history].reverse().find((h) => h.role === 'director');
    assert.ok(lastDirEntry);
    assert.strictEqual(lastDirEntry.combatEval, undefined);
    assert.strictEqual(/【\s*(?:实招|架招)\s*】|实招|架招/.test(lastDirEntry.content), false);
  } finally {
    Math.random = origRandom;
    globalThis.fetch = originalFetch;
  }
});

test('POST /api/game/track-state injects read-only playerDossier summary without modifying dossier', async () => {
  const originalFetch = globalThis.fetch;
  let capturedTrackerSystemPrompt = '';
  try {
    globalThis.fetch = async (url, opts) => {
      if (String(url).startsWith(baseUrl)) {
        return originalFetch(url, opts);
      }
      const body = JSON.parse(opts.body);
      capturedTrackerSystemPrompt = body.messages?.[0]?.content || '';
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                currentTime: '第1天 傍晚',
                currentLocation: '金陵·破庙',
                questStatus: '参详降龙掌法',
                playerInnerThought: '此番收获颇丰',
                playerShortTermGoal: '稳固内息',
                playerLongTermGoal: '集齐九阴真经',
                activeNpcs: [],
                npcs: {}
              })
            }
          }]
        })
      };
    };

    const res = await fetch(`${baseUrl}/api/game/track-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '运功调息',
        storyText: '主角在破庙廊下稳住内息。',
        currentGameState: {
          currentTime: '第1天 午后',
          currentLocation: '金陵·破庙',
          questStatus: '寻访奇遇',
          playerAttributes: { hp: 100 },
          npcs: {},
          playerDossier: {
            martialArts: [{ id: 'xianglong_zhang', name: '降龙十八掌', layer: 1, moves: { real: [{ id: 'jianlong_zaitian', name: '见龙在田' }], feint: [], parry: [], rage: [] } }],
            neigong: { activeId: 'ng_qingshan_tuna', learned: [{ id: 'ng_qingshan_tuna', name: '青山吐纳诀', layer: 2 }] },
            equipment: { weapon: { id: 'eq_bailian_sword', name: '百炼钢剑', gearBonus: 90 }, armor: null, accessory: null },
            bag: { gears: [], items: [{ id: 'item_jinchuang', name: '金创伤药', qty: 2 }] }
          }
        },
        mainConfig: { apiKey: 'mock-key', baseUrl: 'https://api.openai.com/v1', modelName: 'gpt-4o-mini' }
      })
    });
    assert.strictEqual(res.status, 200);
    const trackData = await res.json();
    assert.match(capturedTrackerSystemPrompt, /青山吐纳诀\(二重\)/);
    assert.match(capturedTrackerSystemPrompt, /降龙十八掌/);
    assert.match(capturedTrackerSystemPrompt, /百炼钢剑/);
    assert.match(capturedTrackerSystemPrompt, /金创伤药×2/);
    assert.strictEqual(trackData.trackerState.playerDossier, undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});





