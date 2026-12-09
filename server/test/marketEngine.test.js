import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MARKET_SHOP_DEFS,
  isMarketEnabledStory,
  createInitialMarketState,
  sanitizeMarketState,
  advanceMarketTurn,
  getNodeMarkets,
  computeSellPrice,
  buyMarketListing,
  sellDossierAsset,
  placeAuctionBid,
  passAuctionLot,
  consignAuctionLot,
  claimAuctionPayout,
  formatMarketPromptBlock,
  consumePendingMarketEvents
} from '../../shared/marketEngine.js';

function makeXianxiaState(overrides = {}) {
  return {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    turnCount: 0,
    currentLocation: '青松坊市·百宝阁分号',
    playerAttributes: {
      silver: 500,
      neili: 35,
      comprehension: 25
    },
    playerDossier: {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: { weapon: null, armor: null, accessory: null },
      activeGears: [
        {
          id: 'eq_active_sword',
          name: '青竹飞剑',
          slot: 'weapon',
          tier: '下品法器',
          gearBonus: 12,
          stats: { atk: 2, rollMod: 1, traits: ['轻灵'] },
          summary: '已御使的佩剑'
        }
      ],
      bag: {
        gears: [
          {
            id: 'eq_spare_shield',
            name: '青木小盾',
            slot: 'armor',
            tier: '下品法器',
            gearBonus: 10,
            stats: { def: 2, maxHpBonus: 10 },
            summary: '行囊备用小盾'
          }
        ],
        items: [
          {
            id: 'pill_huanglong',
            name: '黄龙丹',
            category: 'consumable',
            subType: 'pill',
            qty: 3,
            summary: '炼气期修为丹药'
          },
          {
            id: 'curio_wuming_chuwudai',
            name: '无名储物袋（带印记）',
            category: 'curio',
            subType: 'loot',
            qty: 1,
            summary: '尚带原主神识印记的战利品储物袋'
          },
          {
            id: 'arr_xiao_juling',
            name: '小聚灵阵盘',
            category: 'curio',
            subType: 'array',
            qty: 1,
            summary: '入门聚灵阵盘'
          }
        ]
      },
      sectProfile: {
        sectId: 'qingshuanggu',
        sectName: '青霜谷',
        rank: '外门弟子',
        contribution: 10,
        status: 'active',
        formerSects: []
      }
    },
    npcs: {
      npc_zhou_mingyuan: { id: 'npc_zhou_mingyuan', name: '周明远', affection: 70 },
      npc_xu_wanqing: { id: 'npc_xu_wanqing', name: '许晚晴', affection: 30 }
    },
    ...overrides
  };
}

test('isMarketEnabledStory: 仅对修仙剧本启用，武侠剧本零侵入', () => {
  assert.equal(isMarketEnabledStory({ id: 'fanren_xiuxian', genre: 'xianxia' }), true);
  assert.equal(isMarketEnabledStory({ id: 'jiuyin_sandbox', genre: 'wuxia' }), false);
  const wuxiaState = { storyId: 'jiuyin_sandbox', genre: 'wuxia', turnCount: 5 };
  assert.equal(createInitialMarketState(wuxiaState), null);
  assert.equal(sanitizeMarketState({}, wuxiaState), null);
  assert.equal(advanceMarketTurn({}, wuxiaState), null);
  assert.equal(formatMarketPromptBlock(wuxiaState), '');
});

test('createInitialMarketState & seeded PRNG: 7家商铺确定性一致且老存档可懒迁移', () => {
  assert.equal(MARKET_SHOP_DEFS.length, 7);
  const state = makeXianxiaState({ turnCount: 0 });
  const m1 = createInitialMarketState(state);
  const m2 = createInitialMarketState(state);
  assert.deepEqual(m1, m2);
  assert.equal(Object.keys(m1.shops).length, 7);
  assert.equal(m1.shops.qingsong_zaoshi.staples.length, 0);
  assert.ok(m1.shops.qingsong_zaoshi.rotations.length >= 4);
  assert.equal(m1.auction.phase, 'preview');
  assert.equal(m1.auction.lots.length, 4);
  assert.equal(m1.auction.venueNodeId, 'node_qingsong');

  // 老存档缺 marketState 时 sanitizeMarketState 懒迁移补全
  const migrated = sanitizeMarketState(undefined, state);
  assert.equal(Object.keys(migrated.shops).length, 7);
  assert.equal(migrated.auction.cycle, 1);
});

test('advanceMarketTurn: 商铺按 refreshInterval 刷新，拍卖会按 16 回合周期流转与异地切换', () => {
  const state = makeXianxiaState({ turnCount: 0 });
  let market = createInitialMarketState(state);

  // 第 4 回合：地摊/鬼市/枯藤驿市(4回合)应刷新，常驻铺(8回合)未刷新
  const mTurn4 = advanceMarketTurn(market, { ...state, turnCount: 4 });
  assert.equal(mTurn4.shops.qingsong_zaoshi.refreshCycle, 1);
  assert.equal(mTurn4.shops.qingsong_zaoshi.nextRefreshTurn, 8);
  assert.equal(mTurn4.shops.qingsong_baibaoge.refreshCycle, 0);
  assert.equal(mTurn4.auction.phase, 'preview');

  // 第 8 回合：常驻铺刷新，且首期拍卖会进入 open（青松坊市）
  const mTurn8 = advanceMarketTurn(mTurn4, { ...state, turnCount: 8 });
  assert.equal(mTurn8.shops.qingsong_baibaoge.refreshCycle, 1);
  assert.equal(mTurn8.auction.phase, 'open');
  assert.equal(mTurn8.auction.venueNodeId, 'node_qingsong');

  // 第 12 回合：超过 closeTurn(11)，自动滚动到第 2 期（盐津口·沧溟大拍，preview）
  const mTurn12 = advanceMarketTurn(mTurn8, { ...state, turnCount: 12 });
  assert.equal(mTurn12.auction.cycle, 2);
  assert.equal(mTurn12.auction.phase, 'preview');
  assert.equal(mTurn12.auction.venueNodeId, 'node_yanjin');
});

test('getNodeMarkets & buyMarketListing: 校验位置、扣灵石、扣库存、写入 bag 与事件摘要', () => {
  const state = makeXianxiaState({ turnCount: 0 });
  state.marketState = createInitialMarketState(state);

  const view = getNodeMarkets(state.marketState, null, state);
  assert.equal(view.currentNodeId, 'node_qingsong');
  assert.equal(view.localShops.length, 5);
  assert.equal(view.remoteShops.length, 2);
  assert.equal(view.isAtAuctionVenue, true);

  // 异地商铺禁止购买
  const yanjinListing = state.marketState.shops.yanjin_huozhan.staples[0];
  const wrongLocRes = buyMarketListing(state, {
    shopId: 'yanjin_huozhan',
    listingId: yanjinListing.listingId,
    qty: 1
  });
  assert.equal(wrongLocRes.ok, false);

  // 购买百药堂种子 -> 进入 bag.items 且保留 subType: 'seed'
  const seedListing = state.marketState.shops.qingsong_yaopu.staples.find((l) => l.subType === 'seed');
  assert.ok(seedListing);
  const buySeedRes = buyMarketListing(state, {
    shopId: 'qingsong_yaopu',
    listingId: seedListing.listingId,
    qty: 2
  });
  assert.equal(buySeedRes.ok, true);
  assert.equal(buySeedRes.gameState.playerAttributes.silver, 500 - seedListing.price * 2);
  const ownedSeed = buySeedRes.gameState.playerDossier.bag.items.find((i) => i.id === seedListing.itemId);
  assert.ok(ownedSeed);
  assert.equal(ownedSeed.qty, 2);
  assert.equal(ownedSeed.subType, 'seed');
  assert.equal(buySeedRes.gameState.marketState.pendingMarketEvents.length, 1);

  // 原 state 未被污染（纯函数）
  assert.equal(state.playerAttributes.silver, 500);

  // 购买铁铺法器 -> 进入 bag.gears 含 slot/tier/stats
  const gearListing = buySeedRes.gameState.marketState.shops.qingsong_tiepu.rotations.find((l) => l.entryType === 'gear');
  assert.ok(gearListing);
  const buyGearRes = buyMarketListing(buySeedRes.gameState, {
    shopId: 'qingsong_tiepu',
    listingId: gearListing.listingId,
    qty: 1
  });
  assert.equal(buyGearRes.ok, true);
  const ownedGear = buyGearRes.gameState.playerDossier.bag.gears.find((g) => g.name === gearListing.name);
  assert.ok(ownedGear);
  assert.ok(ownedGear.slot);
  assert.ok(ownedGear.tier);
  assert.ok(ownedGear.stats);
});

test('computeSellPrice & sellDossierAsset: 好感/同宗加成、禁卖已穿戴、鬼市专收带印战利品', () => {
  const state = makeXianxiaState({ turnCount: 0 });
  state.marketState = createInitialMarketState(state);

  const markedLoot = state.playerDossier.bag.items.find((i) => i.id === 'curio_wuming_chuwudai');
  // 正规商铺拒收带印战利品
  const normalQuote = computeSellPrice(markedLoot, 'qingsong_baibaoge', state);
  assert.equal(normalQuote.allowed, false);
  const rejectSell = sellDossierAsset(state, { shopId: 'qingsong_baibaoge', assetType: 'item', assetId: 'curio_wuming_chuwudai' });
  assert.equal(rejectSell.ok, false);

  // 鬼市允许 60% 收购
  const blackQuote = computeSellPrice(markedLoot, 'qingsong_guishi', state);
  assert.equal(blackQuote.allowed, true);
  assert.equal(blackQuote.rate, 0.6);
  const blackSell = sellDossierAsset(state, { shopId: 'qingsong_guishi', assetType: 'item', assetId: 'curio_wuming_chuwudai' });
  assert.equal(blackSell.ok, true);
  assert.equal(blackSell.gameState.playerAttributes.silver, 500 + blackQuote.unitPrice);
  assert.equal(
    blackSell.gameState.playerDossier.bag.items.some((i) => i.id === 'curio_wuming_chuwudai'),
    false
  );

  // 好感 >= 65 且同宗门（周明远/青霜谷）享受加成
  const spareGear = state.playerDossier.bag.gears[0];
  const friendlyQuote = computeSellPrice(spareGear, 'qingsong_baibaoge', state);
  const plainQuote = computeSellPrice(spareGear, 'qingsong_yaopu', state);
  assert.ok(friendlyQuote.rate > plainQuote.rate);

  // 严禁卖出已御使（activeGears）法器
  const activeSell = sellDossierAsset(state, { shopId: 'qingsong_tiepu', assetType: 'gear', assetId: 'eq_active_sword' });
  assert.equal(activeSell.ok, false);
  assert.match(activeSell.reason, /已御使法器/);
});

test('拍卖会闭环: 预展寄拍 -> 开拍竞价/NPC跟价/落槌与显财警示 -> 放弃 -> 结算领款', () => {
  let state = makeXianxiaState({
    turnCount: 2,
    playerAttributes: { silver: 2000, neili: 40, comprehension: 25 }
  });
  state.marketState = createInitialMarketState(state);

  // 1. 预展期寄拍「小聚灵阵盘」（价值 >= 15）
  const consignRes = consignAuctionLot(state, { assetType: 'item', assetId: 'arr_xiao_juling' });
  assert.equal(consignRes.ok, true);
  state = consignRes.gameState;
  assert.equal(state.playerDossier.bag.items.some((i) => i.id === 'arr_xiao_juling'), false);
  assert.equal(state.marketState.auction.lots.length, 5);

  // 2. 推进至第 8 回合开拍
  state = { ...state, turnCount: 8 };
  state.marketState = advanceMarketTurn(state.marketState, state);
  assert.equal(state.marketState.auction.phase, 'open');

  // 3. 对第 1 件拍品先出起拍价触发 NPC 跟价，再直接压过所有 NPC maxBid 落槌
  const lot0 = state.marketState.auction.lots[0];
  const maxNpcBid = Math.max(...lot0.bidders.map((b) => b.maxBid));
  const firstBid = placeAuctionBid(state, { lotId: lot0.lotId, bidAmount: lot0.startingPrice });
  assert.equal(firstBid.ok, true);
  assert.equal(firstBid.won, false);
  assert.ok(firstBid.currentBid > lot0.startingPrice);
  state = firstBid.gameState;

  const winningBidAmount = Math.max(80, maxNpcBid + lot0.minStep);
  const winRes = placeAuctionBid(state, { lotId: lot0.lotId, bidAmount: winningBidAmount });
  assert.equal(winRes.ok, true);
  assert.equal(winRes.won, true);
  assert.equal(winRes.exposedWealth, true);
  assert.match(winRes.message, /拍场显财，散场恐引宵小窥伺/);
  state = winRes.gameState;

  // 4. 对第 2 件拍品放弃竞拍 -> 判给最高 NPC
  const lot1 = state.marketState.auction.lots[1];
  const passRes = passAuctionLot(state, { lotId: lot1.lotId });
  assert.equal(passRes.ok, true);
  assert.equal(passRes.settled, 'sold');
  state = passRes.gameState;

  // 5. 推进至第 12 回合自动结算寄拍品并滚入下期 -> 领取净款
  state = { ...state, turnCount: 12 };
  state.marketState = advanceMarketTurn(state.marketState, state);
  assert.equal(state.marketState.auction.cycle, 2);
  assert.ok(state.marketState.pendingPayoutSilver > 0);
  const silverBeforeClaim = state.playerAttributes.silver;
  const claimRes = claimAuctionPayout(state);
  assert.equal(claimRes.ok, true);
  assert.equal(claimRes.gameState.playerAttributes.silver, silverBeforeClaim + claimRes.amount);
  assert.equal(claimRes.gameState.marketState.pendingPayoutSilver, 0);
});

test('formatMarketPromptBlock & consumePendingMarketEvents: 紧凑 <= 450 字且含硬约束', () => {
  const state = makeXianxiaState({ turnCount: 0 });
  state.marketState = createInitialMarketState(state);
  const buyRes = buyMarketListing(state, {
    shopId: 'qingsong_yaopu',
    listingId: state.marketState.shops.qingsong_yaopu.staples[0].listingId,
    qty: 1
  });
  const block = formatMarketPromptBlock(buyRes.gameState);
  assert.ok(block.length > 0 && block.length <= 450, `prompt length=${block.length}`);
  assert.match(block, /严禁凭空编造货架外稀缺法宝或无视库存乱报价/);
  assert.match(block, /拍卖会/);

  const cleared = consumePendingMarketEvents(buyRes.gameState.marketState);
  assert.equal(cleared.pendingMarketEvents.length, 0);
});

test('回归测试: 非修仙剧本 getNodeMarkets 安全返回空结构，不抛空指针', () => {
  const wuxiaState = {
    storyId: 'jiuyin_sandbox',
    genre: 'wuxia',
    turnCount: 3,
    currentLocation: '苏州城·杏花楼'
  };
  const view = getNodeMarkets(null, null, wuxiaState);
  assert.deepEqual(view.localShops, []);
  assert.deepEqual(view.remoteShops, []);
  assert.equal(view.auction, null);
  assert.equal(view.isAtAuctionVenue, false);
  assert.equal(typeof view.currentNodeId, 'string');
});

test('回归测试: passAuctionLot 异地被拒，禁止跨据点落槌结算', () => {
  let state = makeXianxiaState({
    turnCount: 8,
    currentLocation: '枯藤坞·驿市',
    mapState: { nodeId: 'node_kuteng' }
  });
  state.marketState = createInitialMarketState(state);
  assert.equal(state.marketState.auction.phase, 'open');
  assert.equal(state.marketState.auction.venueNodeId, 'node_qingsong');

  const lot0 = state.marketState.auction.lots[0];
  const passRes = passAuctionLot(state, { lotId: lot0.lotId });
  assert.equal(passRes.ok, false);
  assert.equal(passRes.gameState.marketState.auction.lots[0].status, 'pending');
});

test('回归测试: buyMarketListing 与 sellDossierAsset 拒绝 qty <= 0 或非正整数', () => {
  const state = makeXianxiaState({ turnCount: 0 });
  state.marketState = createInitialMarketState(state);
  const listing = state.marketState.shops.qingsong_yaopu.staples[0];

  for (const badQty of [0, -3, 1.5, NaN]) {
    const buyRes = buyMarketListing(state, {
      shopId: 'qingsong_yaopu',
      listingId: listing.listingId,
      qty: badQty
    });
    assert.equal(buyRes.ok, false, `buy qty=${badQty} should fail`);
    assert.equal(buyRes.gameState.playerAttributes.silver, 500);

    const sellRes = sellDossierAsset(state, {
      shopId: 'qingsong_yaopu',
      assetType: 'item',
      assetId: 'pill_huanglong',
      qty: badQty
    });
    assert.equal(sellRes.ok, false, `sell qty=${badQty} should fail`);
    assert.equal(sellRes.gameState.playerAttributes.silver, 500);
  }
});
