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
  const origRandom = Math.random;
  Math.random = () => 0.2;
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
    Math.random = origRandom;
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
    bag: { gears: [], items: [] },
    sectProfile: {
      sectId: 'none',
      sectName: '江湖散人',
      rank: 'none',
      contribution: 0,
      status: 'free',
      formerSects: []
    }
  });
  assert.deepStrictEqual(jyData.gameState.activeBuffs, []);
  assert.deepStrictEqual(jyData.gameState.pendingItemEvents, []);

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

test('POST /api/game/use-item validates save/req, updates buffs & pendingItemEvents(max 3), and integrates with /api/game/action', async () => {
  const savesDir = path.join(__dirname, '../saves');
  const savePath = path.join(savesDir, 'jiuyin_mortal.json');
  const prevSave = fs.existsSync(savePath) ? fs.readFileSync(savePath, 'utf-8') : null;
  const originalFetch = globalThis.fetch;
  const origRandom = Math.random;

  try {
    // 1. 存档不存在时返回 404
    if (fs.existsSync(savePath)) fs.unlinkSync(savePath);
    const missingRes = await fetch(`${baseUrl}/api/game/use-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'jiuyin_mortal', itemId: 'item_jinchuang' })
    });
    assert.strictEqual(missingRes.status, 404);

    // 2. 初始化 jiuyin_mortal 并写入存档
    const initRes = await fetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'jiuyin_mortal' })
    });
    assert.strictEqual(initRes.status, 200);
    const { gameState } = await initRes.json();
    gameState.playerAttributes.hp = 60;
    gameState.playerAttributes.neili = 10;
    gameState.playerAttributes.comprehension = 5;
    gameState.playerDossier.sectProfile = {
      sectId: 'sect_shaolin',
      sectName: '少林外院',
      rank: '外门弟子',
      contribution: 20,
      status: 'active',
      formerSects: []
    };
    gameState.playerDossier.equipment.weapon = {
      id: 'eq_test_blade',
      name: '短铁刀',
      slot: 'weapon',
      tier: '凡品',
      gearBonus: 10,
      stats: { atk: 5, rollMod: 1 }
    };
    gameState.playerDossier.bag.items = [
      {
        id: 'item_test_buff_pill',
        name: '壮胆酒',
        category: 'consumable',
        useMode: 'combat_buff',
        qty: 3,
        effects: { attrDelta: { hp: 15 }, nextRollBuff: { rollMod: 2, tag: '壮胆助势' } },
        narrativeCue: '烈酒入喉，气血微畅。'
      },
      {
        id: 'item_test_manual',
        name: '罗汉拳图谱',
        category: 'manual',
        useMode: 'study',
        qty: 1,
        effects: { unlockArtId: 'luohan_quan' },
        narrativeCue: '翻阅图谱，拳势轮廓渐明。'
      },
      {
        id: 'item_test_locked',
        name: '大还丹',
        category: 'consumable',
        useMode: 'instant',
        qty: 1,
        req: { minNeili: 50 },
        effects: { attrDelta: { hp: 50 } }
      }
    ];

    const saveRes = await fetch(`${baseUrl}/api/game/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'jiuyin_mortal', savePayload: { storyId: 'jiuyin_mortal', gameState } })
    });
    assert.strictEqual(saveRes.status, 200);

    // 3. 门槛不足返回 400
    const reqFailRes = await fetch(`${baseUrl}/api/game/use-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'jiuyin_mortal', itemId: 'item_test_locked' })
    });
    assert.strictEqual(reqFailRes.status, 400);
    const reqFailData = await reqFailRes.json();
    assert.ok(reqFailData.error.includes('内力不足'));

    // 4. 连续使用 4 次物品（测试 buff 写入、武学解锁、pendingItemEvents 保留最新 3 条）
    const use1Res = await fetch(`${baseUrl}/api/game/use-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'jiuyin_mortal', itemId: 'item_test_buff_pill' })
    });
    assert.strictEqual(use1Res.status, 200);
    const use1 = await use1Res.json();
    assert.strictEqual(use1.ok, true);
    assert.strictEqual(use1.gameState.playerAttributes.hp, 75);
    assert.strictEqual(use1.gameState.activeBuffs.length, 1);
    assert.strictEqual(use1.gameState.activeBuffs[0].rollMod, 2);
    assert.strictEqual(use1.gameState.pendingItemEvents.length, 1);

    await fetch(`${baseUrl}/api/game/use-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'jiuyin_mortal', itemId: 'item_test_buff_pill' })
    });
    await fetch(`${baseUrl}/api/game/use-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'jiuyin_mortal', itemId: 'item_test_buff_pill' })
    });
    const use4Res = await fetch(`${baseUrl}/api/game/use-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'jiuyin_mortal', itemId: 'item_test_manual' })
    });
    assert.strictEqual(use4Res.status, 200);
    const use4 = await use4Res.json();
    assert.strictEqual(use4.unlockedArt?.entry?.id, 'luohan_quan');
    assert.strictEqual(use4.gameState.pendingItemEvents.length, 3);
    assert.ok(use4.gameState.pendingItemEvents[2].includes('罗汉拳'));

    // 5. 推进 /api/game/action：验证提示词注入、buff 消耗、guaranteedGain、recklessCost 与叛师惩罚
    Math.random = () => 0.05; // 裸骰 2（fumble），guaranteedGain: { comprehension: 2 }
    let capturedPrompt = '';
    globalThis.fetch = async (url, options) => {
      if (typeof url === 'string' && url.includes('/chat/completions')) {
        const body = JSON.parse(options.body);
        capturedPrompt = body.messages?.[0]?.content || '';
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  storyText: '你借着酒意硬闯山门，虽负伤受挫却因叛门之举惹动少林追缉。',
                  attributeChanges: {},
                  dossierChanges: {
                    sectChange: { action: 'betray' }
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
        playerInput: '拔刀硬闯山门并叛出少林',
        stance: 'reckless',
        gameState: use4.gameState,
        apiKey: 'test-mock-key',
        baseUrl: 'https://mock.llm.local/v1',
        modelName: 'gpt-4o-mini'
      })
    });
    assert.strictEqual(actionRes.status, 200);
    const actionData = await actionRes.json();

    assert.ok(capturedPrompt.includes('罗汉拳'));
    assert.ok(capturedPrompt.includes('门派与器物态势'));
    assert.ok(capturedPrompt.includes('四档器物与动态人物预算铁律'));
    assert.ok(actionData.fateResult.consumedBuffIds.length > 0);
    assert.strictEqual(actionData.gameState.activeBuffs.length, 0);
    assert.deepStrictEqual(actionData.gameState.pendingItemEvents, []);
    // guaranteedGain.comprehension (+2): 5 + 2 = 7
    assert.strictEqual(actionData.gameState.playerAttributes.comprehension, 7);
    // recklessCost (hpLoss: 8, injuryDelta: 5): hp 100 -> 92, injury 0 -> 5
    assert.strictEqual(actionData.gameState.playerAttributes.hp, 92);
    assert.strictEqual(actionData.gameState.playerAttributes.injury, 5);
    // 叛师惩罚：notoriety +25 且推进清理门户时钟
    assert.strictEqual(actionData.gameState.playerAttributes.notoriety, 25);
    assert.ok(actionData.gameState.worldClocks.some((c) => c.title.includes('清理门户')));
  } finally {
    Math.random = origRandom;
    globalThis.fetch = originalFetch;
    if (prevSave !== null) fs.writeFileSync(savePath, prevSave, 'utf-8');
    else if (fs.existsSync(savePath)) fs.unlinkSync(savePath);
  }
});

test('Codex Overlay endpoints CRUD, blacklist guard, /api/game/init merge, and saves isolation', async () => {
  const savesDir = path.join(__dirname, '../saves');
  const overlayPath = path.join(savesDir, 'codex_overlay_wuxia.json');
  const prevOverlay = fs.existsSync(overlayPath) ? fs.readFileSync(overlayPath, 'utf-8') : null;

  try {
    if (fs.existsSync(overlayPath)) fs.unlinkSync(overlayPath);

    // 1. GET empty overlay
    const getEmptyRes = await fetch(`${baseUrl}/api/codex/wuxia`);
    assert.strictEqual(getEmptyRes.status, 200);
    const emptyData = await getEmptyRes.json();
    assert.strictEqual(emptyData.ok, true);
    assert.deepStrictEqual(emptyData.overlay.npcs, []);

    // 2. POST promote rejects blacklisted text
    const badRes = await fetch(`${baseUrl}/api/codex/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: 'wuxia',
        bucket: 'npcs',
        entry: { name: '筑基长老', bio: '灵气环绕' }
      })
    });
    assert.strictEqual(badRes.status, 400);

    // 3. POST promote valid NPC (and attempt colliding template id -> should not overwrite template on init)
    const promNpcRes = await fetch(`${baseUrl}/api/codex/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: 'wuxia',
        bucket: 'npcs',
        entry: { id: 'codex_lin_tie', name: '林铁匠', tier: 'novice', sectId: 'none', bio: '城西铁铺老匠人' }
      })
    });
    assert.strictEqual(promNpcRes.status, 200);
    const promNpcData = await promNpcRes.json();
    assert.strictEqual(promNpcData.ok, true);
    assert.strictEqual(promNpcData.entry.id, 'codex_lin_tie');

    const promEqRes = await fetch(`${baseUrl}/api/codex/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: 'wuxia',
        bucket: 'equipment',
        entry: { id: 'codex_tie_hammer', name: '玄铁锻锤', slot: 'weapon', tier: '良品', stats: { atk: 9 } }
      })
    });
    assert.strictEqual(promEqRes.status, 200);

    // 4. GET /api/game/saves does not leak codex_overlay_wuxia.json
    const savesRes = await fetch(`${baseUrl}/api/game/saves`);
    assert.strictEqual(savesRes.status, 200);
    const savesData = await savesRes.json();
    assert.strictEqual(savesData.saves.some((s) => Array.isArray(s.npcs) && Array.isArray(s.equipment)), false);

    // 5. POST /api/game/init merges overlay NPC off-stage without touching activeNpcs
    const initRes = await fetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'wuxia' })
    });
    assert.strictEqual(initRes.status, 200);
    const initData = await initRes.json();
    assert.ok(initData.gameState.npcs.codex_lin_tie);
    assert.strictEqual(initData.gameState.npcs.codex_lin_tie.name, '林铁匠');
    assert.strictEqual(initData.gameState.npcs.codex_lin_tie.isDynamic, true);
    assert.strictEqual(initData.gameState.activeNpcs.includes('codex_lin_tie'), false);

    // 6. DELETE /api/codex/:storyId/:bucket/:id removes entry
    const delRes = await fetch(`${baseUrl}/api/codex/wuxia/npcs/codex_lin_tie`, { method: 'DELETE' });
    assert.strictEqual(delRes.status, 200);
    const delData = await delRes.json();
    assert.strictEqual(delData.ok, true);
    assert.strictEqual(delData.overlay.npcs.length, 0);
    assert.strictEqual(delData.overlay.equipment.length, 1);
  } finally {
    if (prevOverlay !== null) fs.writeFileSync(overlayPath, prevOverlay, 'utf-8');
    else if (fs.existsSync(overlayPath)) fs.unlinkSync(overlayPath);
  }
});

test('POST /api/game/action preserves dynamic newNpc extensions and enforces starter-area realm lock', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // 1. 新手村（暮色之村）下，dyn_ 前缀的 grandmaster 被钳制为 adept，teachableArts 截断至 2，lootTags 截断至 3，quirk 截断至 60
    const initRes1 = await originalFetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'wuxia' })
    });
    const { gameState: gsStarter } = await initRes1.json();
    gsStarter.currentLocation = '苏州城郊·暮色之村破庙';

    const longQuirk = '乙'.repeat(80);
    globalThis.fetch = async (url, options) => {
      if (typeof url === 'string' && url.includes('/chat/completions')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  storyText: '破庙门外走入一名玄衣老僧。',
                  attributeChanges: {},
                  newNpc: {
                    id: 'dyn_monk_starter',
                    name: '玄衣老僧',
                    description: '眉目深邃的游方僧人',
                    disposition: 'neutral',
                    stanceIntent: '合十静立',
                    status: { 好感度: 50 },
                    tier: 'grandmaster',
                    sectId: 'shaolin',
                    quirk: longQuirk,
                    teachableArts: ['罗汉拳', '达摩棍法', '易筋经'],
                    lootTags: ['紫金钵', '佛珠', '旧僧衣', '多余物件']
                  }
                })
              }
            }]
          })
        };
      }
      return originalFetch(url, options);
    };

    const res1 = await originalFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '拱手迎上前去',
        gameState: gsStarter,
        apiKey: 'test-mock-key',
        baseUrl: 'https://mock.llm.local/v1',
        modelName: 'gpt-4o-mini'
      })
    });
    assert.strictEqual(res1.status, 200);
    const data1 = await res1.json();
    const npc1 = data1.gameState.npcs.dyn_monk_starter;
    assert.ok(npc1);
    assert.strictEqual(npc1.isDynamic, true);
    assert.strictEqual(npc1.tier, 'adept');
    assert.strictEqual(npc1.sectId, 'shaolin');
    assert.strictEqual(npc1.quirk.length, 60);
    assert.deepStrictEqual(npc1.teachableArts, ['罗汉拳', '达摩棍法']);
    assert.deepStrictEqual(npc1.lootTags, ['紫金钵', '佛珠', '旧僧衣']);

    // 2. 非新手村场景允许保留 grandmaster 与 3 门可传武学
    const initRes2 = await originalFetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'wuxia' })
    });
    const { gameState: gsOutside } = await initRes2.json();
    gsOutside.currentLocation = '苏州太湖画舫';

    globalThis.fetch = async (url, options) => {
      if (typeof url === 'string' && url.includes('/chat/completions')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  storyText: '画舫珠帘后走出一袭白衣剑客。',
                  attributeChanges: {},
                  newNpc: {
                    id: 'dyn_hermit_lake',
                    name: '太湖隐士',
                    description: '深不可测的江湖隐世名宿',
                    disposition: 'wary',
                    tier: 'grandmaster',
                    sectId: 'gusu_murong',
                    quirk: '常以竹枝代剑点水而立',
                    teachableArts: ['斗转星移', '参合指', '柳絮剑法'],
                    lootTags: ['青竹枝', '玉佩']
                  }
                })
              }
            }]
          })
        };
      }
      return originalFetch(url, options);
    };

    const res2 = await originalFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '拱手行礼请教',
        gameState: gsOutside,
        apiKey: 'test-mock-key',
        baseUrl: 'https://mock.llm.local/v1',
        modelName: 'gpt-4o-mini'
      })
    });
    assert.strictEqual(res2.status, 200);
    const data2 = await res2.json();
    const npc2 = data2.gameState.npcs.dyn_hermit_lake;
    assert.ok(npc2);
    assert.strictEqual(npc2.tier, 'grandmaster');
    assert.strictEqual(npc2.sectId, 'gusu_murong');
    assert.deepStrictEqual(npc2.teachableArts, ['斗转星移', '参合指', '柳絮剑法']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fanren_xiuxian E2E: /api/game/init, /api/game/action, /api/game/use-item, and /api/codex/fanren_xiuxian', async () => {
  const savesDir = path.join(__dirname, '../saves');
  const savePath = path.join(savesDir, 'fanren_xiuxian.json');
  const overlayPath = path.join(savesDir, 'codex_overlay_fanren_xiuxian.json');
  const prevSave = fs.existsSync(savePath) ? fs.readFileSync(savePath, 'utf-8') : null;
  const prevOverlay = fs.existsSync(overlayPath) ? fs.readFileSync(overlayPath, 'utf-8') : null;
  const originalFetch = globalThis.fetch;
  const origRandom = Math.random;

  try {
    if (fs.existsSync(savePath)) fs.unlinkSync(savePath);
    if (fs.existsSync(overlayPath)) fs.unlinkSync(overlayPath);
    Math.random = () => 0.7;

    // 1. /api/game/init: 9 attributes, 14 NPCs, 3 initial choices, 2 slow-burn clocks
    const initRes = await originalFetch(`${baseUrl}/api/game/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'fanren_xiuxian' })
    });
    assert.strictEqual(initRes.status, 200);
    const initData = await initRes.json();
    assert.strictEqual(initData.gameState.storyId, 'fanren_xiuxian');
    assert.strictEqual(initData.gameState.genre, 'xianxia');
    assert.strictEqual(Object.keys(initData.gameState.playerAttributes).length, 10);
    assert.strictEqual(initData.gameState.playerAttributes.lingli, 40);
    assert.strictEqual(Object.keys(initData.gameState.npcs).length, 14);
    assert.strictEqual(initData.choices.length, 3);
    assert.strictEqual(initData.gameState.currentChoices.length, 3);
    assert.strictEqual(initData.gameState.worldClocks.length, 2);
    assert.ok(initData.gameState.worldClocks.some((c) => c.id === 'clock_blood_mist'));
    assert.ok(initData.gameState.worldClocks.some((c) => c.id === 'clock_demon_invasion'));
    assert.ok(initData.gameState.playerDossier);

    // 2. /api/game/action: injects fanren compendium prompt, allows classical xianxia terms, blocks system/greasy terms
    let capturedDirectorPrompt = '';
    globalThis.fetch = async (url, options) => {
      if (typeof url === 'string' && url.includes('/chat/completions')) {
        const body = JSON.parse(options.body);
        capturedDirectorPrompt = body.messages?.[0]?.content || '';
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [{
              message: {
                content: JSON.stringify({
                  storyText: '青松坊市晨雾未散，你以灵石温养青竹飞剑，丹田法力渐趋圆融，距离筑基又近半步。',
                  imagePrompt: 'ancient Chinese cultivator courtyard at dawn',
                  attributeChanges: { player: { neili: 5 } },
                  dossierChanges: {
                    addNeigong: [
                      { id: 'ng_sys_bad', name: '恭喜宿主签到神功', sect: '散修', summary: '系统面板奖励' }
                    ],
                    addGears: [
                      {
                        id: 'dyn_eq_qingfeng',
                        name: '青锋飞剑',
                        slot: 'weapon',
                        tier: '上品法器',
                        stats: { weaponType: '飞剑', atk: 12, rollMod: 1, traits: ['聚灵'] },
                        summary: '吐纳灵气的青竹飞剑法器'
                      }
                    ],
                    addItems: [
                      {
                        id: 'pill_huanglong',
                        name: '黄龙丹',
                        qty: 1
                      },
                      {
                        id: 'dyn_item_bad_sys',
                        name: '系统面板灵石礼袋',
                        category: 'consumable',
                        summary: '恭喜宿主签到'
                      }
                    ]
                  },
                  newNpc: {
                    id: 'dyn_xiu_zhao',
                    name: '赵铁柱',
                    description: '坊市游方散修，身背旧剑匣。',
                    disposition: 'neutral',
                    tier: '筑基中期',
                    sectId: 'sanxiumeng',
                    status: { 好感度: 52 }
                  },
                  nextSuggestedChoices: ['盘膝吞服黄龙丹', '擦拭青锋飞剑', '去早市打听灵草']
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
        playerInput: '在青瓦小院内静坐吐纳，擦拭飞剑并打探灵石行市',
        gameState: initData.gameState,
        apiKey: 'test-mock-key',
        baseUrl: 'https://mock.llm.local/v1',
        modelName: 'gpt-4o-mini'
      })
    });
    assert.strictEqual(actionRes.status, 200);
    const actionData = await actionRes.json();

    assert.ok(capturedDirectorPrompt.includes('问道凡尘·百宝图录与境界约束'));
    assert.ok(capturedDirectorPrompt.includes('单宗门锁'));
    assert.ok(capturedDirectorPrompt.includes('下品法器/中品法器/上品法器/符宝/法宝'));
    assert.strictEqual(capturedDirectorPrompt.includes('当前机缘关联参考典籍'), false);

    assert.ok(actionData.storyText.includes('灵石'));
    assert.ok(actionData.storyText.includes('飞剑'));
    assert.ok(actionData.storyText.includes('筑基'));

    const bagGears = actionData.gameState.playerDossier.bag.gears;
    const bagItems = actionData.gameState.playerDossier.bag.items;
    const learnedNg = actionData.gameState.playerDossier.neigong.learned;

    assert.ok(bagGears.some((g) => g.name === '青锋飞剑' && g.tier === '上品法器'));
    assert.ok(bagItems.some((i) => i.id === 'pill_huanglong' && i.name === '黄龙丹'));
    // System/greasy terms must still be blocked/sanitized
    assert.strictEqual(learnedNg.some((n) => n.name.includes('签到') || n.name.includes('宿主')), false);
    assert.strictEqual(bagItems.some((i) => i.name.includes('系统面板')), false);
    // Xianxia dynamic NPC tier parsed correctly
    assert.strictEqual(actionData.gameState.npcs.dyn_xiu_zhao.tier, 'adept');

    // 3. /api/game/use-item: use xianxia pill & talisman from compendium
    actionData.gameState.playerDossier.bag.items.push({
      id: 'tal_huodan',
      name: '火弹符',
      category: 'consumable',
      useMode: 'combat_buff',
      qty: 1,
      effects: { nextRollBuff: { rollMod: 1, tag: '火弹符攻伐' } },
      narrativeCue: '指诀轻点激发朱砂符纹，火球呼啸破空。'
    });
    const saveRes = await originalFetch(`${baseUrl}/api/game/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: 'fanren_xiuxian',
        savePayload: { storyId: 'fanren_xiuxian', gameState: actionData.gameState, savedAt: new Date().toISOString() }
      })
    });
    assert.strictEqual(saveRes.status, 200);

    const neiliBefore = actionData.gameState.playerAttributes.neili;
    const usePillRes = await originalFetch(`${baseUrl}/api/game/use-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'fanren_xiuxian', itemId: 'pill_huanglong' })
    });
    assert.strictEqual(usePillRes.status, 200);
    const usePillData = await usePillRes.json();
    assert.strictEqual(usePillData.ok, true);
    assert.strictEqual(usePillData.gameState.playerAttributes.neili, neiliBefore);
    assert.strictEqual(usePillData.gameState.pendingRefinement?.neili, 8);
    assert.strictEqual(usePillData.gameState.playerAttributes.injury, 4);
    assert.ok(usePillData.itemEvent.includes('黄龙丹'));
    assert.ok(usePillData.itemEvent.includes('药力待炼化(修为+8)'));

    const useTalRes = await originalFetch(`${baseUrl}/api/game/use-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: 'fanren_xiuxian', itemId: 'tal_huodan' })
    });
    assert.strictEqual(useTalRes.status, 200);
    const useTalData = await useTalRes.json();
    assert.strictEqual(useTalData.ok, true);
    assert.ok(useTalData.gameState.activeBuffs.some((b) => b.sourceItemId === 'tal_huodan' && b.rollMod === 1));

    // 4. /api/codex/fanren_xiuxian: promotes xianxia terms (灵石/飞剑/筑基) and rejects system/greasy terms
    const badCodexRes = await originalFetch(`${baseUrl}/api/codex/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: 'fanren_xiuxian',
        bucket: 'items',
        entry: { name: '系统面板抽奖券', summary: '恭喜宿主签到' }
      })
    });
    assert.strictEqual(badCodexRes.status, 400);

    const goodNpcCodex = await originalFetch(`${baseUrl}/api/codex/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: 'fanren_xiuxian',
        bucket: 'npcs',
        entry: {
          id: 'codex_wang_san',
          name: '王三',
          tier: '筑基期',
          sectId: 'qingshuanggu',
          bio: '筑基初期游剑修士，常以灵石擦拭青竹飞剑。'
        }
      })
    });
    assert.strictEqual(goodNpcCodex.status, 200);
    const goodNpcData = await goodNpcCodex.json();
    assert.strictEqual(goodNpcData.entry.tier, 'adept');

    const goodGearCodex = await originalFetch(`${baseUrl}/api/codex/promote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: 'fanren_xiuxian',
        bucket: 'equipment',
        entry: {
          id: 'codex_feijian_fubao',
          name: '青元飞剑符宝',
          slot: 'weapon',
          tier: '符宝',
          stats: { atk: 20, rollMod: 2 },
          summary: '蕴含筑基剑修一击之威，需耗灵石温养。'
        }
      })
    });
    assert.strictEqual(goodGearCodex.status, 200);
    const goodGearData = await goodGearCodex.json();
    assert.strictEqual(goodGearData.entry.tier, '符宝');

    const getCodexRes = await originalFetch(`${baseUrl}/api/codex/fanren_xiuxian`);
    assert.strictEqual(getCodexRes.status, 200);
    const codexData = await getCodexRes.json();
    assert.strictEqual(codexData.ok, true);
    assert.strictEqual(codexData.overlay.npcs.length, 1);
    assert.strictEqual(codexData.overlay.equipment.length, 1);
  } finally {
    Math.random = origRandom;
    globalThis.fetch = originalFetch;
    if (prevSave !== null) fs.writeFileSync(savePath, prevSave, 'utf-8');
    else if (fs.existsSync(savePath)) fs.unlinkSync(savePath);
    if (prevOverlay !== null) fs.writeFileSync(overlayPath, prevOverlay, 'utf-8');
    else if (fs.existsSync(overlayPath)) fs.unlinkSync(overlayPath);
  }
});
