import test, { before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../index.js';
import { reconcileGameStateWithStory } from '../../shared/gameState.js';
import { buildDirectorPromptPayload } from '../../shared/prompts.js';
import { sanitizeMarketState, advanceMarketTurn } from '../../shared/marketEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAVES_DIR = path.join(__dirname, '../saves');
const STORIES_DIR = path.join(__dirname, '../stories');

const fanrenStory = JSON.parse(fs.readFileSync(path.join(STORIES_DIR, 'fanren_xiuxian.json'), 'utf-8'));
const jiuyinStory = JSON.parse(fs.readFileSync(path.join(STORIES_DIR, 'jiuyin_sandbox.json'), 'utf-8'));

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => {
    if (server) server.close(resolve);
    else resolve();
  });
});

function buildXianxiaState(overrides = {}) {
  const base = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    turnCount: 1,
    currentTime: '第1天 巳时',
    currentLocation: '青松坊市',
    questStatus: '在坊市采买灵材',
    playerAttributes: { hp: 100, neili: 20, lingli: 60, silver: 200, injury: 0, lifespan: 80 },
    playerAttributeMax: { hp: 100, neili: 80, lingli: 60 },
    npcs: {},
    activeNpcs: [],
    history: [],
    playerDossier: {
      bag: {
        gears: [
          {
            id: 'eq_test_blade',
            name: '玄铁重刀',
            slot: 'weapon',
            tier: '下品法器',
            basePrice: 40,
            stats: { atk: 6 }
          }
        ],
        items: [
          {
            id: 'pill_huanglong',
            name: '黄龙丹',
            category: 'consumable',
            qty: 3,
            basePrice: 12,
            summary: '炼气期常见丹药'
          },
          {
            id: 'curio_wuming_chuwudai',
            name: '无名储物袋（带原主印记）',
            category: 'curio',
            subType: 'loot',
            qty: 1,
            basePrice: 50,
            marked: true,
            summary: '带有原主神识印记的战利品'
          }
        ]
      }
    }
  };
  const merged = { ...base, ...overrides };
  if (!Object.prototype.hasOwnProperty.call(overrides, 'marketState')) {
    merged.marketState = sanitizeMarketState(null, merged);
  }
  return merged;
}

async function postJson(endpoint, payload) {
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('reconcileGameStateWithStory: xianxia lazy migration is idempotent & wuxia has zero intrusion', () => {
  const legacyXianxia = {
    storyId: 'fanren_xiuxian',
    turnCount: 2,
    currentLocation: '青松坊市',
    playerAttributes: { hp: 100, neili: 15, silver: 30 },
    npcs: {},
    activeNpcs: []
  };
  const reconciled1 = reconcileGameStateWithStory(legacyXianxia, fanrenStory);
  assert.ok(reconciled1.marketState, 'xianxia save should lazily initialize marketState');
  assert.ok(reconciled1.marketState.shops.qingsong_baibaoge);
  assert.ok(reconciled1.marketState.auction);

  const firstListing = reconciled1.marketState.shops.qingsong_baibaoge.staples[0];
  const mutated = JSON.parse(JSON.stringify(reconciled1));
  mutated.marketState.shops.qingsong_baibaoge.staples[0].stock = Math.max(0, firstListing.stock - 1);
  const reconciled2 = reconcileGameStateWithStory(mutated, fanrenStory);
  assert.strictEqual(
    reconciled2.marketState.shops.qingsong_baibaoge.staples[0].stock,
    Math.max(0, firstListing.stock - 1),
    'reconcileGameStateWithStory should preserve existing shop stock idempotently'
  );

  const wuxiaState = {
    storyId: 'jiuyin_sandbox',
    turnCount: 1,
    currentLocation: '暮色之村',
    playerAttributes: { hp: 100, neili: 10, silver: 10 },
    npcs: {},
    activeNpcs: []
  };
  const reconciledWuxia = reconcileGameStateWithStory(wuxiaState, jiuyinStory);
  assert.strictEqual(reconciledWuxia.marketState, undefined, 'wuxia save must not attach marketState');
});

test('buildDirectorPromptPayload injects formatMarketPromptBlock only for xianxia stories', () => {
  const xState = buildXianxiaState();
  xState.marketState.pendingMarketEvents = ['在青松百宝阁以12灵石购入「黄龙丹」×1'];

  const xPayload = buildDirectorPromptPayload({
    playerInput: '在坊市逛逛',
    gameState: xState,
    story: fanrenStory
  });
  assert.ok(xPayload.systemPrompt.includes('【当前据点坊市】'));
  assert.ok(xPayload.systemPrompt.includes('【拍卖会】'));
  assert.ok(xPayload.systemPrompt.includes('【近期交易】'));
  assert.ok(xPayload.systemPrompt.includes('在青松百宝阁以12灵石购入「黄龙丹」×1'));
  assert.ok(xPayload.systemPrompt.includes('【坊市约束】'));

  const wPayload = buildDirectorPromptPayload({
    playerInput: '在村口闲逛',
    gameState: { storyId: 'jiuyin_sandbox', currentLocation: '暮色之村', playerAttributes: {}, npcs: {} },
    story: jiuyinStory
  });
  assert.ok(!wPayload.systemPrompt.includes('【当前据点坊市】'));
  assert.ok(!wPayload.systemPrompt.includes('【坊市约束】'));
});

test('POST /api/game/market/buy succeeds and blocks insufficient silver / wrong location / wuxia', async () => {
  const state = buildXianxiaState();
  const listing = state.marketState.shops.qingsong_baibaoge.staples[0];
  assert.ok(listing && listing.stock >= 1);

  const okRes = await postJson('/api/game/market/buy', {
    storyId: 'fanren_xiuxian',
    shopId: 'qingsong_baibaoge',
    listingId: listing.listingId,
    qty: 1,
    gameState: state
  });
  assert.strictEqual(okRes.status, 200);
  assert.strictEqual(okRes.data.ok, true);
  assert.strictEqual(okRes.data.error, null);
  assert.ok(okRes.data.eventSummary.includes(listing.name));
  assert.strictEqual(okRes.data.gameState.playerAttributes.silver, 200 - listing.price);
  assert.strictEqual(
    okRes.data.gameState.marketState.shops.qingsong_baibaoge.staples[0].stock,
    listing.stock - 1
  );

  // 余额不足拦截
  const poorState = buildXianxiaState({
    playerAttributes: { hp: 100, neili: 20, lingli: 60, silver: 0, injury: 0, lifespan: 80 }
  });
  const poorRes = await postJson('/api/game/market/buy', {
    storyId: 'fanren_xiuxian',
    shopId: 'qingsong_baibaoge',
    listingId: listing.listingId,
    qty: 1,
    gameState: poorState
  });
  assert.strictEqual(poorRes.status, 400);
  assert.strictEqual(poorRes.data.ok, false);
  assert.ok(poorRes.data.error.includes('灵石不足'));

  // 不在坊市据点拦截（身处异地枯藤坞不可买青松百宝阁货品）
  const awayState = buildXianxiaState({
    currentLocation: '枯藤坞',
    mapState: { currentNodeId: 'node_kuteng', discoveredNodeIds: ['node_qingsong', 'node_kuteng'] }
  });
  const awayRes = await postJson('/api/game/market/buy', {
    storyId: 'fanren_xiuxian',
    shopId: 'qingsong_baibaoge',
    listingId: listing.listingId,
    qty: 1,
    gameState: awayState
  });
  assert.strictEqual(awayRes.status, 400);
  assert.strictEqual(awayRes.data.ok, false);
  assert.ok(awayRes.data.error.includes('青松坊市'));

  // 非修仙剧本拒绝
  const wuxiaRes = await postJson('/api/game/market/buy', {
    storyId: 'jiuyin_sandbox',
    shopId: 'qingsong_baibaoge',
    listingId: listing.listingId,
    qty: 1,
    gameState: { storyId: 'jiuyin_sandbox', genre: 'wuxia', currentLocation: '暮色之村', playerAttributes: { silver: 100 } }
  });
  assert.strictEqual(wuxiaRes.status, 400);
  assert.strictEqual(wuxiaRes.data.ok, false);
});

test('POST /api/game/market/sell handles normal sale and blocks marked loot at permanent shop', async () => {
  const state = buildXianxiaState();
  const okRes = await postJson('/api/game/market/sell', {
    storyId: 'fanren_xiuxian',
    shopId: 'qingsong_yaopu',
    assetType: 'item',
    assetId: 'pill_huanglong',
    qty: 1,
    gameState: state
  });
  assert.strictEqual(okRes.status, 200);
  assert.strictEqual(okRes.data.ok, true);
  assert.ok(okRes.data.gameState.playerAttributes.silver > 200);
  assert.ok(okRes.data.eventSummary.includes('黄龙丹'));

  // 正规商铺拒收带印记战利品
  const markedRes = await postJson('/api/game/market/sell', {
    storyId: 'fanren_xiuxian',
    shopId: 'qingsong_baibaoge',
    assetType: 'item',
    assetId: 'curio_wuming_chuwudai',
    qty: 1,
    gameState: state
  });
  assert.strictEqual(markedRes.status, 400);
  assert.strictEqual(markedRes.data.ok, false);
  assert.ok(markedRes.data.error.includes('印记'));
});

test('POST /api/game/market/auction/consign persists to save file and does not corrupt save on 400', async () => {
  const tempSaveId = `market_test_${Date.now()}`;
  const savePath = path.join(SAVES_DIR, `${tempSaveId}.json`);
  const state = buildXianxiaState({ turnCount: 2 });
  // 顺带放一笔待领寄拍款，验证端点进入时自动入账
  state.marketState.pendingPayoutSilver = 25;
  fs.writeFileSync(savePath, JSON.stringify({ storyId: 'fanren_xiuxian', gameState: state }, null, 2), 'utf-8');

  try {
    // 1. 非法寄拍（带印记物品）应返回 400 且不破坏磁盘原存档
    const badRes = await postJson('/api/game/market/auction/consign', {
      storyId: tempSaveId,
      assetType: 'item',
      assetId: 'curio_wuming_chuwudai'
    });
    assert.strictEqual(badRes.status, 400);
    assert.strictEqual(badRes.data.ok, false);
    const savedAfterBad = JSON.parse(fs.readFileSync(savePath, 'utf-8'));
    assert.strictEqual(savedAfterBad.gameState.playerAttributes.silver, 200, '400 failure must not mutate saved file');

    // 2. 合法寄拍：自动入账 pendingPayoutSilver=25 并成功写入寄拍拍品
    const okRes = await postJson('/api/game/market/auction/consign', {
      storyId: tempSaveId,
      assetType: 'gear',
      assetId: 'eq_test_blade'
    });
    assert.strictEqual(okRes.status, 200);
    assert.strictEqual(okRes.data.ok, true);
    assert.strictEqual(okRes.data.gameState.playerAttributes.silver, 225);
    assert.strictEqual(okRes.data.gameState.marketState.pendingPayoutSilver, 0);
    assert.ok(okRes.data.gameState.marketState.auction.lots.some((l) => l.isPlayerConsigned && l.itemId === 'eq_test_blade'));

    const savedAfterOk = JSON.parse(fs.readFileSync(savePath, 'utf-8'));
    assert.strictEqual(savedAfterOk.gameState.playerAttributes.silver, 225);
  } finally {
    if (fs.existsSync(savePath)) fs.unlinkSync(savePath);
  }
});

test('POST /api/game/market/auction/bid and /pass work during open phase and reject preview phase', async () => {
  // 预展期竞拍应拦截
  const previewState = buildXianxiaState({ turnCount: 2 });
  const previewLot = previewState.marketState.auction.lots[0];
  const previewRes = await postJson('/api/game/market/auction/bid', {
    storyId: 'fanren_xiuxian',
    lotId: previewLot.lotId,
    bidAmount: previewLot.startingPrice,
    gameState: previewState
  });
  assert.strictEqual(previewRes.status, 400);
  assert.strictEqual(previewRes.data.ok, false);

  // 开拍期（turnCount = 8，会场为青松坊市）
  const openState = buildXianxiaState({
    turnCount: 8,
    currentLocation: '青松坊市',
    playerAttributes: { hp: 100, neili: 20, lingli: 60, silver: 5000, injury: 0, lifespan: 80 }
  });
  openState.marketState = advanceMarketTurn(openState.marketState, openState);
  assert.strictEqual(openState.marketState.auction.phase, 'open');

  const lot0 = openState.marketState.auction.lots[0];
  const highBid = Math.max(lot0.startingPrice, ...(lot0.bidders || []).map((b) => b.maxBid)) + lot0.minStep;
  const bidRes = await postJson('/api/game/market/auction/bid', {
    storyId: 'fanren_xiuxian',
    lotId: lot0.lotId,
    bidAmount: highBid,
    gameState: openState
  });
  assert.strictEqual(bidRes.status, 200);
  assert.strictEqual(bidRes.data.ok, true);
  assert.strictEqual(bidRes.data.won, true);
  assert.strictEqual(bidRes.data.gameState.playerAttributes.silver, 5000 - highBid);

  // 对第二个拍品执行放弃（pass）
  const lot1 = bidRes.data.gameState.marketState.auction.lots[1];
  const passRes = await postJson('/api/game/market/auction/pass', {
    storyId: 'fanren_xiuxian',
    lotId: lot1.lotId,
    gameState: bidRes.data.gameState
  });
  assert.strictEqual(passRes.status, 200);
  assert.strictEqual(passRes.data.ok, true);
  const settledLot1 = passRes.data.gameState.marketState.auction.lots.find((l) => l.lotId === lot1.lotId);
  assert.ok(settledLot1.status === 'sold' || settledLot1.status === 'passed');
});

test('POST /api/game/action advances market turn, consumes pendingMarketEvents, and auto-claims payout', async () => {
  const state = buildXianxiaState({ turnCount: 7 });
  state.marketState.pendingMarketEvents = ['旧交易事件：在青松百宝阁购入黄龙丹'];
  state.marketState.pendingPayoutSilver = 35;

  const { status, data } = await postJson('/api/game/action', {
    playerInput: '在坊市静坐片刻',
    gameState: state
  });
  assert.strictEqual(status, 200);
  assert.strictEqual(data.gameState.turnCount, 8);
  assert.strictEqual(data.gameState.marketState.auction.phase, 'open');
  assert.strictEqual(data.gameState.marketState.pendingPayoutSilver, 0);
  assert.strictEqual(data.gameState.playerAttributes.silver, 235);
  assert.deepStrictEqual(data.gameState.marketState.pendingMarketEvents, []);
});
