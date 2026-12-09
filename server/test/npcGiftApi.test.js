import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../index.js';
import { buildDirectorPromptPayload } from '../../shared/prompts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAVES_DIR = path.join(__dirname, '../saves');

let server;
let baseUrl;
const createdSaves = [];

function writeTempSave(storyId, gameState, wrapped = true) {
  fs.mkdirSync(SAVES_DIR, { recursive: true });
  const filePath = path.join(SAVES_DIR, `${storyId}.json`);
  const payload = wrapped
    ? { gameState, playerAttributes: gameState.playerAttributes, savedAt: new Date().toISOString() }
    : gameState;
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf-8');
  createdSaves.push(filePath);
  return filePath;
}

function makeXianxiaState(storyId = 'fanren_gift_test') {
  return {
    storyId,
    genre: 'xianxia',
    playerName: '雪微',
    currentLocation: '青云坊市',
    currentTime: '第2日 午时',
    questStatus: '坊市采买',
    activeNpcs: ['npc_lin', 'npc_hostile'],
    playerAttributes: { hp: 100, neili: 40, lingli: 60, silver: 120, comprehension: 25, injury: 0 },
    playerAttributeMax: { hp: 100, neili: 80, lingli: 80, comprehension: 100, injury: 100 },
    playerDossier: {
      sectProfile: { sectId: 'none', sectName: '无宗散修', status: 'none' },
      equipment: { weapon: null, armor: null, accessory: null },
      activeGears: [],
      bag: {
        items: [
          { id: 'pill_huanglong', name: '黄龙丹', qty: 3, category: 'consumable', summary: '增进炼气修为' }
        ],
        gears: [
          {
            id: 'eq_qingfeng',
            name: '青锋灵剑',
            slot: 'weapon',
            tier: '上品法器',
            stats: { atk: 12, def: 2, rollMod: 2 },
            traits: ['锋锐']
          }
        ]
      },
      martialArts: [],
      neigong: { activeId: '', learned: [] }
    },
    npcs: {
      npc_lin: {
        id: 'npc_lin',
        name: '林素衣',
        tier: 'novice',
        sectId: 'baiyaotang',
        disposition: 'neutral',
        isDynamic: true,
        status: { 好感度: 40 },
        equipped: {
          weapon: {
            id: 'eq_iron_sword',
            name: '凡铁短剑',
            slot: 'weapon',
            tier: '下品法器',
            stats: { atk: 4, def: 0, rollMod: 0 },
            traits: []
          },
          armor: null
        },
        pouch: { silver: 15, items: [], gears: [], revealed: false, looted: false }
      },
      npc_hostile: {
        id: 'npc_hostile',
        name: '血煞散人',
        tier: 'adept',
        disposition: 'hostile',
        status: { 好感度: 5 },
        equipped: { weapon: null, armor: null },
        pouch: { silver: 50, items: [], gears: [], revealed: false, looted: false }
      },
      npc_away: {
        id: 'npc_away',
        name: '远山道人',
        tier: 'novice',
        disposition: 'friendly',
        status: { 好感度: 70 },
        equipped: { weapon: null, armor: null },
        pouch: { silver: 20, items: [], gears: [], revealed: false, looted: false }
      }
    },
    history: [],
    pendingNpcGiftEvents: []
  };
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  for (const fp of createdSaves) {
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
});

test('POST /api/game/npc/gift supports item, gear auto-equip upgrade, and silver with save persistence', async () => {
  const storyId = `fanren_gift_ok_${Date.now()}`;
  const savePath = writeTempSave(storyId, makeXianxiaState(storyId));

  // 1. 赠物品
  const itemRes = await fetch(`${baseUrl}/api/game/npc/gift`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId, npcId: 'npc_lin', assetType: 'item', assetId: 'pill_huanglong', qty: 2 })
  });
  assert.equal(itemRes.status, 200);
  const itemData = await itemRes.json();
  assert.equal(itemData.ok, true);
  assert.ok(itemData.relationDelta > 0);
  assert.match(itemData.eventSummary, /黄龙丹/);
  assert.equal(itemData.gameState.playerDossier.bag.items[0].qty, 1);
  assert.equal(itemData.gameState.npcs.npc_lin.pouch.items.find((i) => i.name === '黄龙丹')?.qty, 2);
  assert.equal(itemData.gameState.pendingNpcGiftEvents.length, 1);

  // 2. 赠法器自动换装
  const gearRes = await fetch(`${baseUrl}/api/game/npc/gift`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId, npcId: 'npc_lin', assetType: 'gear', assetId: 'eq_qingfeng' })
  });
  assert.equal(gearRes.status, 200);
  const gearData = await gearRes.json();
  assert.equal(gearData.ok, true);
  assert.equal(gearData.equippedUpgrade, '青锋灵剑');
  assert.equal(gearData.gameState.npcs.npc_lin.equipped.weapon.name, '青锋灵剑');
  assert.ok(gearData.gameState.npcs.npc_lin.pouch.gears.some((g) => g.name === '凡铁短剑'));
  assert.equal(gearData.gameState.playerDossier.bag.gears.length, 0);

  // 3. 赠灵石
  const silverRes = await fetch(`${baseUrl}/api/game/npc/gift`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storyId, npcId: 'npc_lin', assetType: 'silver', silver: 30 })
  });
  assert.equal(silverRes.status, 200);
  const silverData = await silverRes.json();
  assert.equal(silverData.ok, true);
  assert.equal(silverData.gameState.playerAttributes.silver, 90);
  assert.equal(silverData.gameState.npcs.npc_lin.pouch.silver, 45);

  // 验证存档已落盘持久化
  const saved = JSON.parse(fs.readFileSync(savePath, 'utf-8'));
  assert.equal(saved.gameState.playerAttributes.silver, 90);
  assert.equal(saved.gameState.npcs.npc_lin.equipped.weapon.name, '青锋灵剑');
  assert.equal(saved.gameState.pendingNpcGiftEvents.length, 3);
});

test('POST /api/game/npc/gift returns 400 without corrupting save on hostile, absent, insufficient silver, or non-xianxia', async () => {
  const storyId = `fanren_gift_err_${Date.now()}`;
  const savePath = writeTempSave(storyId, makeXianxiaState(storyId));
  const beforeRaw = fs.readFileSync(savePath, 'utf-8');

  const cases = [
    { npcId: 'npc_hostile', assetType: 'silver', silver: 10 },
    { npcId: 'npc_away', assetType: 'silver', silver: 10 },
    { npcId: 'npc_lin', assetType: 'silver', silver: 999 }
  ];

  for (const payload of cases) {
    const res = await fetch(`${baseUrl}/api/game/npc/gift`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId, ...payload })
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.ok, false);
    assert.ok(data.error);
  }

  // 原存档未被破坏
  assert.equal(fs.readFileSync(savePath, 'utf-8'), beforeRaw);

  // 非修仙剧本（无存档文件，走 body.gameState 兜底）返回 400
  const nonXianxiaRes = await fetch(`${baseUrl}/api/game/npc/gift`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      storyId: 'cyberpunk',
      npcId: 'npc-k',
      assetType: 'silver',
      silver: 10,
      gameState: {
        storyId: 'cyberpunk',
        genre: 'cyberpunk',
        activeNpcs: ['npc-k'],
        playerAttributes: { silver: 50 },
        npcs: { 'npc-k': { id: 'npc-k', name: 'K', disposition: 'friendly' } }
      }
    })
  });
  assert.equal(nonXianxiaRes.status, 400);
  const nonXianxiaData = await nonXianxiaRes.json();
  assert.equal(nonXianxiaData.ok, false);
});

test('buildDirectorPromptPayload injects pendingNpcGiftEvents next to npcPouchNotice and documents npcTransfers', () => {
  const gs = makeXianxiaState('fanren_sandbox');
  gs.pendingNpcGiftEvents = ['主角赠予林素衣「黄龙丹」×1（好感+5）'];
  const { systemPrompt } = buildDirectorPromptPayload({
    playerInput: '与林素衣寒暄',
    gameState: gs,
    story: { id: 'fanren_sandbox', genre: 'xianxia', title: '问道凡尘', description: '修仙沙盒', globalAttributes: [] }
  });

  const pouchIdx = systemPrompt.indexOf('【在场修士佩器与储物袋实账铁律】');
  const giftIdx = systemPrompt.indexOf('【本回合前主角赠礼事实】');
  assert.ok(pouchIdx !== -1, 'npcPouchNotice should be present');
  assert.ok(giftIdx !== -1, 'pendingNpcGiftNotice should be present');
  assert.ok(giftIdx > pouchIdx, 'pendingNpcGiftNotice should follow npcPouchNotice');
  assert.match(systemPrompt, /黄龙丹/);
  assert.match(systemPrompt, /"npcTransfers"/);
  assert.match(systemPrompt, /itemName/);
});

test('POST /api/game/action applies explicit npcTransfers & narrative gear transfer and consumes pendingNpcGiftEvents', async () => {
  const origFetch = globalThis.fetch;
  let mockPayload = null;
  globalThis.fetch = async (url, init) => {
    if (typeof url === 'string' && url.startsWith('https://mock-llm.local')) {
      return new Response(JSON.stringify({
        choices: [{ message: { content: JSON.stringify(mockPayload) } }]
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return origFetch(url, init);
  };

  try {
    // 1. 显式 npcTransfers（含 itemName）+ 消费 pendingNpcGiftEvents
    const gs1 = makeXianxiaState('fanren_xiuxian');
    gs1.pendingNpcGiftEvents = ['主角赠予林素衣 10 块下品灵石（好感+2）'];
    mockPayload = {
      storyText: '你取出两枚黄龙丹递与林素衣，她含笑收入储物袋中。',
      imagePrompt: 'xianxia cultivator handing elixir bottle in market',
      attributeChanges: {},
      attributeMaxChanges: {},
      clockUpdates: [],
      newNpc: null,
      dossierChanges: {
        consumeItems: [{ id: 'pill_huanglong', name: '黄龙丹', qty: 2 }]
      },
      npcTransfers: [
        { from: 'player', to: '林素衣', itemName: '黄龙丹', qty: 2, silver: 0 }
      ],
      nextSuggestedChoices: ['继续交谈', '查看坊市', '告辞离去']
    };

    const res1 = await origFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '把两枚黄龙丹送给林素衣',
        gameState: gs1,
        baseUrl: 'https://mock-llm.local/v1',
        apiKey: 'test-key',
        modelName: 'mock-model'
      })
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.gameState.npcs.npc_lin.pouch.items.find((i) => i.name === '黄龙丹')?.qty, 2);
    assert.deepEqual(data1.gameState.pendingNpcGiftEvents, []);

    // 2. 兜底叙事流转（无显式 npcTransfers，仅 removeGears + 正文赠予）
    const gs2 = makeXianxiaState('fanren_xiuxian');
    mockPayload = {
      storyText: '你将青锋灵剑郑重赠予林素衣防身，她微微颔首收下。',
      imagePrompt: 'xianxia cultivator gifting spirit sword',
      attributeChanges: {},
      attributeMaxChanges: {},
      clockUpdates: [],
      newNpc: null,
      dossierChanges: {
        removeGears: [{ id: 'eq_qingfeng', name: '青锋灵剑' }]
      },
      nextSuggestedChoices: ['共探秘境', '回洞府调息', '前往百宝阁']
    };

    const res2 = await origFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '将青锋灵剑赠予林素衣',
        gameState: gs2,
        baseUrl: 'https://mock-llm.local/v1',
        apiKey: 'test-key',
        modelName: 'mock-model'
      })
    });
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.gameState.npcs.npc_lin.equipped.weapon.name, '青锋灵剑');

    // 3. 兜底回合路径（无 apiKey 触发 fallback）同样消费 pendingNpcGiftEvents
    const gs3 = makeXianxiaState('fanren_xiuxian');
    gs3.pendingNpcGiftEvents = ['主角赠予林素衣「黄龙丹」×1（好感+5）'];
    const res3 = await origFetch(`${baseUrl}/api/game/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerInput: '原地观察片刻',
        gameState: gs3
      })
    });
    assert.equal(res3.status, 200);
    const data3 = await res3.json();
    assert.equal(data3.isFallback, true);
    assert.deepEqual(data3.gameState.pendingNpcGiftEvents, []);
  } finally {
    globalThis.fetch = origFetch;
  }
});
