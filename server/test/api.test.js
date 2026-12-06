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

test('POST /api/game/init explicitly initializes turbulence fields', async () => {
  const res = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'wuxia' })
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.gameState.turnCount, 0);
  assert.strictEqual(data.gameState.chaosLevel, 20);
  assert.strictEqual(data.gameState.chaosCooldown, 0);
  assert.deepStrictEqual(data.gameState.pendingHooks, []);
  assert.deepStrictEqual(data.gameState.worldClocks, []);
});

test('POST /api/game/action returns fateResult, chaosLevel and clockEvents on fallback without apiKey', async () => {
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'wuxia' })
  });
  const { gameState } = await initRes.json();

  const actionRes = await fetch(`${baseUrl}/api/game/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerInput: '拔刀强攻守门帮众',
      stance: 'reckless',
      gameState
    })
  });
  assert.strictEqual(actionRes.status, 200);
  const data = await actionRes.json();
  assert.strictEqual(data.isFallback, true);
  assert.ok(data.fateResult && data.fateResult.requiresRoll === true);
  assert.strictEqual(data.fateResult.stance, 'reckless');
  assert.ok(typeof data.chaosLevel === 'number' && data.chaosLevel >= 10);
  assert.ok(data.clockEvents && Array.isArray(data.clockEvents.triggeredClocks) && Array.isArray(data.clockEvents.worldClocks));
  assert.strictEqual(data.nearDeathTriggered, false);
  assert.strictEqual(data.gameState.turnCount, 1);

  const lastHistory = data.gameState.history[data.gameState.history.length - 1];
  assert.strictEqual(lastHistory.role, 'director');
  assert.ok(lastHistory.fateResult);
  assert.ok('oracleEvent' in lastHistory);
  assert.ok(Array.isArray(lastHistory.triggeredClocks));
});

test('POST /api/game/action integrates chaos prompt, outcome guard, clockUpdates and tracker disposition/stanceIntent', async () => {
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'wuxia' })
  });
  const { gameState } = await initRes.json();
  gameState.playerAttributes.hp = 5;

  const originalFetch = globalThis.fetch;
  let capturedDirectorSystemPrompt = '';
  let capturedTrackerSystemPrompt = '';

  globalThis.fetch = async (url, options) => {
    if (typeof url === 'string' && url.includes('/chat/completions')) {
      const body = JSON.parse(options.body);
      const sys = body.messages?.[0]?.content || '';
      if (sys.includes('世界与角色状态追踪器')) {
        capturedTrackerSystemPrompt = sys;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  currentTime: '第1天 黄昏',
                  currentLocation: '山门外',
                  questStatus: '求生脱险',
                  playerInnerThought: '形势不妙',
                  playerShortTermGoal: '稳住伤势',
                  playerLongTermGoal: '查明真相',
                  activeNpcs: Object.keys(gameState.npcs).slice(0, 1),
                  npcs: Object.fromEntries(
                    Object.keys(gameState.npcs).slice(0, 1).map(id => [id, {
                      location: '山门外',
                      disposition: 'wary',
                      stanceIntent: '暗中试探主角虚实',
                      innerThought: '此人来意不明',
                      shortTermGoal: '盘问来历',
                      longTermGoal: '守住门户'
                    }])
                  )
                })
              }
            }]
          })
        };
      }
      capturedDirectorSystemPrompt = sys;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                storyText: '对方剑势沉猛，逼得你连退数步。',
                imagePrompt: 'martial arts duel at dusk',
                attributeChanges: { player: { hp: -20 } },
                attributeMaxChanges: {},
                clockUpdates: [{ title: '强敌追缉', category: 'threat', segments: 4, delta: 2, consequence: '援兵合围' }],
                newNpc: null
              })
            }
          }]
        })
      };
    }
    return originalFetch(url, options);
  };

  try {
    const actionRes = await originalFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '拔刀拼命硬闯',
        stance: 'reckless',
        gameState,
        apiKey: 'test-mock-key',
        baseUrl: 'https://mock.llm.local/v1',
        modelName: 'gpt-4o-mini'
      })
    });
    assert.strictEqual(actionRes.status, 200);
    const data = await actionRes.json();

    assert.ok(capturedDirectorSystemPrompt.includes('天命裁决铁律'));
    assert.ok(capturedDirectorSystemPrompt.includes('clockUpdates'));
    assert.ok(data.fateResult.requiresRoll);
    assert.ok(data.clockEvents.worldClocks.some(c => c.title === '强敌追缉'));
    assert.ok(typeof data.chaosLevel === 'number');
    assert.ok(data.gameState.playerAttributes.hp >= 1);

    const trackRes = await originalFetch(`${baseUrl}/api/game/track-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '拔刀拼命硬闯',
        storyText: data.storyText,
        currentGameState: data.gameState,
        mainConfig: { apiKey: 'test-mock-key', baseUrl: 'https://mock.llm.local/v1', modelName: 'gpt-4o-mini' }
      })
    });
    assert.strictEqual(trackRes.status, 200);
    const trackData = await trackRes.json();
    assert.ok(capturedTrackerSystemPrompt.includes('"disposition"'));
    assert.ok(capturedTrackerSystemPrompt.includes('"stanceIntent"'));
    const firstNpcId = Object.keys(gameState.npcs)[0];
    if (firstNpcId) {
      assert.strictEqual(trackData.trackerState.npcs[firstNpcId].disposition, 'wary');
      assert.strictEqual(trackData.trackerState.npcs[firstNpcId].stanceIntent, '暗中试探主角虚实');
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('POST /api/game/action validates dynamic newNpc disposition and falls back by status thresholds', async () => {
  const originalFetch = globalThis.fetch;

  const cases = [
    { id: 'dyn_hostile', disposition: 'invalid_mood', status: { 敌意: 60 }, expected: 'hostile' },
    { id: 'dyn_wary', disposition: undefined, status: { 警惕度: 60 }, expected: 'wary' },
    { id: 'dyn_friendly', disposition: '', status: { 好感度: 65 }, expected: 'friendly' },
    { id: 'dyn_neutral', disposition: 'unknown', status: { 敌意: 20, 警惕度: 30, 好感度: 40 }, expected: 'neutral' },
    { id: 'dyn_valid', disposition: 'wary', status: { 敌意: 90 }, expected: 'wary' }
  ];

  try {
    for (const c of cases) {
      const initRes = await originalFetch(`${baseUrl}/api/game/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId: 'wuxia' })
      });
      const { gameState } = await initRes.json();

      globalThis.fetch = async (url, options) => {
        if (typeof url === 'string' && url.includes('/chat/completions')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              choices: [{
                message: {
                  content: JSON.stringify({
                    storyText: '一名江湖客自街角踱步而出。',
                    attributeChanges: {},
                    newNpc: {
                      id: c.id,
                      name: `测试人物_${c.id}`,
                      description: '临时登场人物',
                      disposition: c.disposition,
                      stanceIntent: '打量来人',
                      status: c.status
                    }
                  })
                }
              }]
            })
          };
        }
        return originalFetch(url, options);
      };

      const actionRes = await originalFetch(`${baseUrl}/api/game/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerInput: '拱手打招呼',
          gameState,
          apiKey: 'test-mock-key',
          baseUrl: 'https://mock.llm.local/v1',
          modelName: 'gpt-4o-mini'
        })
      });
      assert.strictEqual(actionRes.status, 200);
      const data = await actionRes.json();
      assert.strictEqual(
        data.gameState.npcs[c.id].disposition,
        c.expected,
        `case ${c.id} expected disposition=${c.expected}`
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('POST /api/game/init initializes empty playerDossier for jiuyin_sandbox and omits it for cyberpunk', async () => {
  const jyRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'jiuyin_sandbox' })
  });
  assert.strictEqual(jyRes.status, 200);
  const jyData = await jyRes.json();
  assert.deepStrictEqual(jyData.gameState.playerDossier, {
    martialArts: [],
    neigong: { activeId: null, learned: [] },
    equipment: { weapon: null, armor: null, accessory: null },
    bag: { gears: [], items: [] }
  });

  const cpRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'cyberpunk' })
  });
  assert.strictEqual(cpRes.status, 200);
  const cpData = await cpRes.json();
  assert.strictEqual(cpData.gameState.playerDossier, undefined);
});

test('POST /api/game/action blocks dossier gains on failure roll while preserving hp loss, and syncs gear on equip', async () => {
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'jiuyin_sandbox' })
  });
  assert.strictEqual(initRes.status, 200);
  const { gameState } = await initRes.json();

  const originalFetch = globalThis.fetch;
  const origRandom = Math.random;
  try {
    // 1. 下签（failure）：拦截正向授招与银两增益，保留扣血与正文净化
    Math.random = () => 0.05;
    globalThis.fetch = async (url, options) => {
      if (typeof url === 'string' && url.includes('/chat/completions')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  storyText: '恶徒使出【实招】直劈肩头，你仓促以【架招】招架，仍被一记沉重的实招震伤胸口。',
                  combatEval: { playerMoveType: 'parry', enemyMoveType: 'real', attrMatch: 'countered', note: '仓促受创' },
                  attributeChanges: { player: { hp: -12, silver: 25 } },
                  dossierChanges: {
                    addMartialArts: [{ id: 'luohan_quan', name: '罗汉拳' }],
                    addItems: [{ id: 'item_jinchuang', name: '金创伤药', qty: 1 }]
                  }
                })
              }
            }]
          })
        };
      }
      return originalFetch(url, options);
    };

    const failRes = await originalFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '拔剑强攻围堵山门的恶徒',
        stance: 'reckless',
        gameState,
        apiKey: 'test-mock-key',
        baseUrl: 'https://mock.llm.local/v1',
        modelName: 'gpt-4o-mini'
      })
    });
    assert.strictEqual(failRes.status, 200);
    const failData = await failRes.json();
    assert.strictEqual(failData.fateResult.tier, 'failure');
    assert.strictEqual(failData.gameState.playerAttributes.hp, 88);
    assert.strictEqual(failData.gameState.playerAttributes.silver, 35);
    assert.strictEqual(failData.gameState.playerDossier.martialArts.length, 0);
    assert.strictEqual(failData.gameState.playerDossier.bag.items.length, 0);
    assert.strictEqual(failData.combatEval, undefined);
    assert.strictEqual(/【\s*(?:实招|架招)\s*】|实招|架招/.test(failData.storyText), false);

    // 2. 上签（success）换装名刃：联动提升 gear 数值与动态上限
    Math.random = () => 0.9;
    globalThis.fetch = async (url, options) => {
      if (typeof url === 'string' && url.includes('/chat/completions')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  storyText: '你在古匣中寻得一柄寒光流转的「青霜名刃」，顺手佩于腰间。',
                  attributeChanges: {},
                  dossierChanges: {
                    addGears: [{ id: 'eq_qingshuang_blade', name: '青霜名刃', autoEquip: true }]
                  }
                })
              }
            }]
          })
        };
      }
      return originalFetch(url, options);
    };

    const equipRes = await originalFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '试剑并佩带青霜名刃',
        gameState: failData.gameState,
        apiKey: 'test-mock-key',
        baseUrl: 'https://mock.llm.local/v1',
        modelName: 'gpt-4o-mini'
      })
    });
    assert.strictEqual(equipRes.status, 200);
    const equipData = await equipRes.json();
    assert.strictEqual(equipData.gameState.playerDossier.equipment.weapon.id, 'eq_qingshuang_blade');
    assert.strictEqual(equipData.gameState.playerAttributeMax.gear, 550);
    assert.strictEqual(equipData.gameState.playerAttributes.gear, 550);
  } finally {
    Math.random = origRandom;
    globalThis.fetch = originalFetch;
  }
});

test('POST /api/game/init returns 3 start choices and persists currentChoices for jiuyin_sandbox', async () => {
  const res = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'jiuyin_sandbox' })
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data.choices));
  assert.strictEqual(data.choices.length, 3);
  assert.deepStrictEqual(data.gameState.currentChoices, data.choices);
  assert.strictEqual(data.choices[0].text, '不动声色收好素绢，端茶套问君子堂少侠洛阳风波始末');
  assert.strictEqual(data.choices[1].text, '出门查看悬赏红榜来历，打探秦淮画舫武当秘册失窃风声');
  assert.strictEqual(data.choices[2].text, '掩门留铺先参详素绢行气脉络，静候街坊或夜色动静');
});

test('POST /api/game/action includes nextSuggestedChoices in director prompt, sanitizes & caps to 3 choices, and persists currentChoices', async () => {
  const initRes = await fetch(`${baseUrl}/api/game/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId: 'jiuyin_sandbox' })
  });
  assert.strictEqual(initRes.status, 200);
  const { gameState } = await initRes.json();

  const originalFetch = globalThis.fetch;
  let capturedDirectorSystemPrompt = '';

  try {
    globalThis.fetch = async (url, options) => {
      if (typeof url === 'string' && url.includes('/chat/completions')) {
        const body = JSON.parse(options.body);
        capturedDirectorSystemPrompt = body.messages?.[0]?.content || '';
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  storyText: '茶烟未散，少侠忽地压低嗓音，提起秦淮画舫昨夜的动静。',
                  imagePrompt: 'traditional Jiangnan bookstore counter with tea steam, wuxia atmosphere',
                  attributeChanges: {},
                  nextSuggestedChoices: [
                    '顺势使出【实招】试探少侠佩剑',
                    '   ',
                    '添茶追问画舫失窃那夜的船家口供',
                    { text: '借口取书帖悄然绕到门边窥看红榜' },
                    '第四条多余选项应当被截断'
                  ]
                })
              }
            }]
          })
        };
      }
      return originalFetch(url, options);
    };

    const actionRes = await originalFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '不动声色收好素绢，端茶套问君子堂少侠洛阳风波始末',
        gameState,
        apiKey: 'test-mock-key',
        baseUrl: 'https://mock.llm.local/v1',
        modelName: 'gpt-4o-mini'
      })
    });
    assert.strictEqual(actionRes.status, 200);
    const data = await actionRes.json();

    assert.ok(capturedDirectorSystemPrompt.includes('nextSuggestedChoices'));
    assert.ok(Array.isArray(data.choices));
    assert.strictEqual(data.choices.length, 3);
    assert.strictEqual(/【\s*(?:实招|虚招|架招|怒招)\s*】|实招|虚招|架招|怒招/.test(data.choices[0].text), false);
    assert.strictEqual(data.choices[1].text, '添茶追问画舫失窃那夜的船家口供');
    assert.strictEqual(data.choices[2].text, '借口取书帖悄然绕到门边窥看红榜');
    assert.deepStrictEqual(data.gameState.currentChoices, data.choices);
    assert.deepStrictEqual(data.nextSuggestedChoices, data.choices.map(c => c.text));
  } finally {
    globalThis.fetch = originalFetch;
  }

  // Fallback 分支同样写入 currentChoices
  const fallbackRes = await fetch(`${baseUrl}/api/game/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerInput: '出门查看悬赏红榜来历',
      gameState
    })
  });
  assert.strictEqual(fallbackRes.status, 200);
  const fallbackData = await fallbackRes.json();
  assert.strictEqual(fallbackData.isFallback, true);
  assert.deepStrictEqual(fallbackData.gameState.currentChoices, fallbackData.choices);
  assert.strictEqual(fallbackData.gameState.currentChoices.length, 2);
});
