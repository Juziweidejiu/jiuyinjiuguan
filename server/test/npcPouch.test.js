import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NPC_TIER_BASE_COMBAT,
  generateNpcLoadout,
  ensureNpcLoadout,
  getNpcCombatProfile,
  canInspectNpcPouch,
  deductNpcPouchItems,
  addNpcPouchItems,
  computeNpcGiftAffinityDelta,
  giftAssetToNpc,
  applyNarrativeNpcTransfers,
  diffRemovedBagAssets,
  formatActiveNpcPouchPromptBlock,
  formatPendingNpcGiftPromptBlock,
  consumePendingNpcGiftEvents
} from '../../shared/npcPouch.js';
import { XIANXIA_BLACKLIST_RE } from '../../shared/dossierEngine.js';
import { reconcileGameStateWithStory, sanitizeTrackerState } from '../../shared/gameState.js';

const TIER_RANK = { 下品法器: 1, 上品法器: 2, 符宝: 3, 法宝: 4 };

test('NPC_TIER_BASE_COMBAT 导出五档基础攻防与神识门槛', () => {
  assert.deepEqual(NPC_TIER_BASE_COMBAT, {
    mortal: { atk: 3, def: 3, spiritReq: 10 },
    novice: { atk: 8, def: 8, spiritReq: 20 },
    adept: { atk: 16, def: 16, spiritReq: 45 },
    master: { atk: 28, def: 28, spiritReq: 85 },
    grandmaster: { atk: 42, def: 42, spiritReq: 140 }
  });
});

test('generateNpcLoadout 确定性生成且严格校验修仙语境', () => {
  const npc = { id: 'npc_zhao', name: '赵严', tier: 'novice' };
  const a = generateNpcLoadout(npc, { storyId: 'fanren_xiuxian' });
  const b = generateNpcLoadout(npc, { genre: 'xianxia' });
  const c = generateNpcLoadout(npc);
  assert.deepEqual(a, b);
  assert.deepEqual(a, c);

  assert.equal(generateNpcLoadout(npc, { storyId: 'jiuyin_sandbox' }), null);
  assert.equal(generateNpcLoadout(npc, { genre: 'wuxia' }), null);
});

test('generateNpcLoadout 按五档境界控制灵石范围与装备品阶上限', () => {
  const cases = [
    { tier: 'mortal', silverMin: 2, silverMax: 10, maxRank: 1, requireWeapon: false },
    { tier: 'novice', silverMin: 12, silverMax: 35, maxRank: 2, requireWeapon: true },
    { tier: 'adept', silverMin: 60, silverMax: 160, maxRank: 3, requireWeapon: true },
    { tier: 'master', silverMin: 220, silverMax: 500, maxRank: 4, requireWeapon: true },
    { tier: 'grandmaster', silverMin: 600, silverMax: 1200, maxRank: 4, requireWeapon: true }
  ];

  for (const c of cases) {
    const loadout = generateNpcLoadout({ id: `npc_${c.tier}_1`, name: `测试修士_${c.tier}`, tier: c.tier });
    assert.ok(loadout && loadout.pouch && loadout.equipped);
    assert.ok(loadout.pouch.silver >= c.silverMin && loadout.pouch.silver <= c.silverMax);
    assert.ok(loadout.pouch.items.length >= 2 && loadout.pouch.items.length <= 4);
    assert.ok(loadout.pouch.gears.length <= 1);
    assert.equal(loadout.pouch.revealed, false);
    assert.equal(loadout.pouch.looted, false);

    if (c.requireWeapon) {
      assert.ok(loadout.equipped.weapon, `${c.tier} 应配备明面武器`);
    }
    const allGears = [loadout.equipped.weapon, loadout.equipped.armor, ...loadout.pouch.gears].filter(Boolean);
    for (const g of allGears) {
      assert.ok((TIER_RANK[g.tier] || 0) <= c.maxRank, `${c.tier} 装备 ${g.name}(${g.tier}) 超出允许品阶`);
    }
  }
});

test('generateNpcLoadout 优先实例化 lootTags 图鉴条目并保留未命中标签', () => {
  const npc = {
    id: 'npc_sun',
    name: '孙老道',
    tier: 'novice',
    lootTags: ['青竹飞剑', '妖兽皮甲', '玄铁重刀', '神行符', '陈旧残卷手札']
  };
  const loadout = generateNpcLoadout(npc, { storyId: 'fanren_xiuxian' });

  assert.equal(loadout.equipped.weapon?.name, '青竹飞剑');
  assert.equal(loadout.equipped.armor?.name, '妖兽皮甲');
  assert.ok(loadout.pouch.gears.some((g) => g.name === '玄铁重刀'));
  assert.ok(loadout.pouch.items.some((i) => i.name === '神行符'));
  const fallbackItem = loadout.pouch.items.find((i) => i.name === '陈旧残卷手札');
  assert.ok(fallbackItem);
  assert.equal(fallbackItem.category, 'manual');
});

test('ensureNpcLoadout 幂等保留已有储物袋，绝不覆盖已扣减库存', () => {
  const rawNpc = { id: 'npc_lu', name: '吕煞', tier: 'adept' };
  const initialized = ensureNpcLoadout(rawNpc, { storyId: 'fanren_xiuxian' });
  assert.ok(initialized.pouch && initialized.equipped);

  const depleted = {
    ...initialized,
    equipped: { weapon: null, armor: null },
    pouch: { silver: 0, items: [], gears: [], revealed: true, looted: true }
  };
  const ensuredAgain = ensureNpcLoadout(depleted, { storyId: 'fanren_xiuxian' });
  assert.equal(ensuredAgain.pouch.silver, 0);
  assert.deepEqual(ensuredAgain.pouch.items, []);
  assert.deepEqual(ensuredAgain.pouch.gears, []);
  assert.equal(ensuredAgain.pouch.looted, true);
  assert.equal(ensuredAgain.equipped.weapon, null);
});

test('getNpcCombatProfile 叠加明面佩器攻防并暴露神识门槛', () => {
  const npc = {
    id: 'npc_yan',
    name: '严烈',
    tier: 'adept',
    equipped: {
      weapon: { id: 'w1', name: '金光砖', slot: 'weapon', tier: '上品法器', stats: { atk: 6, def: 0, rollMod: 2 }, traits: [] },
      armor: { id: 'a1', name: '玄龟重盾', slot: 'armor', tier: '上品法器', stats: { atk: 0, def: 6, maxHpBonus: 30 }, traits: [] }
    }
  };
  const profile = getNpcCombatProfile(npc);
  assert.deepEqual(profile, { atk: 22, def: 22, spiritThreshold: 45 });

  const fallback = getNpcCombatProfile({ tier: 'unknown' });
  assert.deepEqual(fallback, { atk: 8, def: 8, spiritThreshold: 20 });
});

test('canInspectNpcPouch 严格判定神识大于门槛或已显露/搜空', () => {
  const npc = {
    id: 'npc_a',
    name: '散修甲',
    tier: 'novice',
    pouch: { silver: 15, items: [], gears: [], revealed: false, looted: false }
  };
  assert.equal(canInspectNpcPouch(npc, 19), false);
  assert.equal(canInspectNpcPouch(npc, 20), false);
  assert.equal(canInspectNpcPouch(npc, 21), true);

  assert.equal(canInspectNpcPouch({ ...npc, pouch: { ...npc.pouch, revealed: true } }, 5), true);
  assert.equal(canInspectNpcPouch({ ...npc, pouch: { ...npc.pouch, looted: true } }, 5), true);
});

test('deductNpcPouchItems 同步扣减物品、备器、明面佩器与灵石并更新 revealed/looted', () => {
  const npc = {
    id: 'npc_bandit',
    name: '血煞散修',
    tier: 'novice',
    equipped: {
      weapon: { id: 'eq_qingzhu_feijian', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2, def: 0, rollMod: 1 }, traits: [] },
      armor: null
    },
    pouch: {
      silver: 18,
      items: [
        { id: 'tal_huodan', name: '火弹符', qty: 2, category: 'consumable', summary: '' },
        { id: 'pill_huiqi_san', name: '回气散', qty: 1, category: 'consumable', summary: '' }
      ],
      gears: [
        { id: 'eq_xuantie_zhongdao', name: '玄铁重刀', slot: 'weapon', tier: '下品法器', stats: { atk: 3, def: 0, rollMod: 1 }, traits: [] }
      ],
      revealed: false,
      looted: false
    }
  };

  // 第一次部分扣减
  const r1 = deductNpcPouchItems(npc, {
    items: [{ name: '《火弹符》', qty: 1 }],
    gears: ['玄铁重刀'],
    silverDelta: 10
  });
  assert.equal(r1.nextNpc.pouch.silver, 8);
  assert.equal(r1.nextNpc.pouch.items.find((i) => i.name === '火弹符')?.qty, 1);
  assert.equal(r1.nextNpc.pouch.gears.length, 0);
  assert.equal(r1.nextNpc.pouch.revealed, true);
  assert.equal(r1.nextNpc.pouch.looted, false);
  assert.deepEqual(r1.deductedNames, ['火弹符', '玄铁重刀', '灵石×10']);
  // 确认未原地修改原对象
  assert.equal(npc.pouch.silver, 18);
  assert.equal(npc.pouch.gears.length, 1);

  // 第二次扣空剩余物品、明面武器和灵石
  const r2 = deductNpcPouchItems(r1.nextNpc, {
    items: ['火弹符', '回气散'],
    gears: ['青竹飞剑'],
    silverDelta: 50
  });
  assert.equal(r2.nextNpc.pouch.silver, 0);
  assert.equal(r2.nextNpc.pouch.items.length, 0);
  assert.equal(r2.nextNpc.equipped.weapon, null);
  assert.equal(r2.nextNpc.pouch.looted, true);
});

test('formatActiveNpcPouchPromptBlock 仅在修仙剧本输出在场修士清单且无禁用词', () => {
  const wuxiaState = {
    storyId: 'jiuyin_sandbox',
    activeNpcs: ['npc_1'],
    npcs: { npc_1: { id: 'npc_1', name: '周捕头', tier: 'novice' } }
  };
  assert.equal(formatActiveNpcPouchPromptBlock(wuxiaState), '');

  const xianxiaState = {
    storyId: 'fanren_xiuxian',
    activeNpcs: ['npc_chen'],
    npcs: {
      npc_chen: { id: 'npc_chen', name: '陈青石', tier: 'novice', lootTags: ['青竹飞剑', '回气散'] },
      npc_absent: { id: 'npc_absent', name: '韩无咎', tier: 'master' }
    }
  };
  const block = formatActiveNpcPouchPromptBlock(xianxiaState);
  assert.ok(block.includes('陈青石(npc_chen|炼气)'));
  assert.ok(block.includes('青竹飞剑'));
  assert.ok(block.includes('回气散'));
  assert.ok(block.includes('【在场修士佩器与储物袋实账铁律】'));
  assert.equal(block.includes('韩无咎'), false);
  assert.equal(XIANXIA_BLACKLIST_RE.test(block), false);
});

test('addNpcPouchItems 支持物品叠加、保留元数据、更强佩器自动换装与 looted 复位', () => {
  const npc = {
    id: 'npc_chen',
    name: '陈青石',
    tier: 'novice',
    equipped: {
      weapon: { id: 'eq_qingzhu_feijian', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2, def: 0, rollMod: 1 }, traits: ['轻灵'] },
      armor: null
    },
    pouch: {
      silver: 0,
      items: [
        { id: 'pill_huiqi_san', name: '回气散', qty: 1, category: 'consumable', summary: '恢复灵力' }
      ],
      gears: [],
      revealed: true,
      looted: true
    }
  };

  const res = addNpcPouchItems(npc, {
    items: [
      { id: 'pill_huiqi_san', name: '回气散', qty: 2, quality: '上品', effects: { attrDelta: { lingli: 20 } } },
      { id: 'pill_huanglong_dan', name: '黄龙丹', qty: 1, quality: '中品', category: 'consumable', summary: '助炼气修为', effects: { attrDelta: { neili: 8 } } }
    ],
    gears: [
      { id: 'eq_jinguang_zhuan', name: '金光砖', slot: 'weapon', tier: '上品法器', stats: { atk: 6, def: 0, rollMod: 2 }, traits: ['破盾'] },
      { id: 'eq_xuantie_zhongdao', name: '玄铁重刀', slot: 'weapon', tier: '下品法器', stats: { atk: 3, def: 0, rollMod: 1 }, traits: ['破甲'] }
    ],
    silverDelta: 15
  });

  assert.equal(res.equippedUpgrade, '金光砖');
  assert.equal(res.nextNpc.equipped.weapon.name, '金光砖');
  assert.ok(res.nextNpc.pouch.gears.some((g) => g.name === '青竹飞剑'));
  assert.ok(res.nextNpc.pouch.gears.some((g) => g.name === '玄铁重刀'));
  assert.equal(res.nextNpc.pouch.silver, 15);
  assert.equal(res.nextNpc.pouch.looted, false);
  const huiqi = res.nextNpc.pouch.items.find((i) => i.id === 'pill_huiqi_san');
  assert.equal(huiqi.qty, 3);
  assert.equal(huiqi.quality, '上品');
  assert.deepEqual(huiqi.effects, { attrDelta: { lingli: 20 } });
  // 原对象未被原地修改
  assert.equal(npc.pouch.silver, 0);
  assert.equal(npc.equipped.weapon.name, '青竹飞剑');
});

test('computeNpcGiftAffinityDelta 按估价与宗门偏好计算并严格钳制在 [1, 15]', () => {
  const pill = { id: 'pill_huanglong_dan', name: '黄龙丹', qty: 1, category: 'consumable' };
  const plainDelta = computeNpcGiftAffinityDelta({ id: 'n1', sectId: 'none' }, { item: pill });
  const baiyaoDelta = computeNpcGiftAffinityDelta({ id: 'n2', sectId: 'baiyaotang' }, { item: pill });
  assert.ok(baiyaoDelta > plainDelta);
  assert.ok(plainDelta >= 1 && baiyaoDelta <= 15);

  const highGear = { id: 'eq_top', name: '本命飞剑', slot: 'weapon', tier: '法宝', price: 2000 };
  const capped = computeNpcGiftAffinityDelta({ id: 'n3', sectId: 'chiyanmen' }, { gear: highGear });
  assert.equal(capped, 15);

  const tiny = computeNpcGiftAffinityDelta({ id: 'n4', sectId: 'none' }, { silver: 1 });
  assert.equal(tiny, 1);
});

test('giftAssetToNpc 支持赠物品/法器/灵石与边界拦截及好感升级钳制', () => {
  const baseState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    activeNpcs: ['npc_chen', 'npc_hostile'],
    playerAttributes: { silver: 50 },
    playerDossier: {
      activeGears: [
        { id: 'eq_active_sword', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 3 } }
      ],
      bag: {
        items: [
          { id: 'pill_huiqi_san', name: '回气散', qty: 3, category: 'consumable', summary: '回灵' }
        ],
        gears: [
          { id: 'eq_jinguang_zhuan', name: '金光砖', slot: 'weapon', tier: '上品法器', stats: { atk: 6, rollMod: 2 } }
        ]
      }
    },
    npcs: {
      npc_chen: {
        id: 'npc_chen',
        name: '陈青石',
        tier: 'novice',
        sectId: 'baiyaotang',
        disposition: 'neutral',
        status: { 好感度: 62 },
        attributes: { relation: 62 },
        equipped: {
          weapon: { id: 'eq_old', name: '旧木剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2 } },
          armor: null
        },
        pouch: { silver: 10, items: [], gears: [], revealed: false, looted: false }
      },
      npc_hostile: {
        id: 'npc_hostile',
        name: '血煞散修',
        tier: 'novice',
        disposition: 'hostile',
        status: { 好感度: 0 }
      },
      npc_absent: {
        id: 'npc_absent',
        name: '韩无咎',
        tier: 'master',
        disposition: 'neutral',
        status: { 好感度: 20 }
      }
    },
    pendingNpcGiftEvents: ['e1', 'e2', 'e3', 'e4', 'e5', 'e6']
  };

  // 1. 赠物品：精准扣减 + 好感升级 neutral -> friendly + pendingNpcGiftEvents 最多保留 6 条
  const rItem = giftAssetToNpc(baseState, { npcId: 'npc_chen', assetType: 'item', assetId: 'pill_huiqi_san', qty: 2 });
  assert.equal(rItem.ok, true);
  assert.equal(rItem.gameState.playerDossier.bag.items[0].qty, 1);
  assert.equal(rItem.gameState.npcs.npc_chen.pouch.items.find((i) => i.id === 'pill_huiqi_san')?.qty, 2);
  assert.equal(rItem.gameState.npcs.npc_chen.disposition, 'friendly');
  assert.equal(rItem.gameState.npcs.npc_chen.status['好感度'], rItem.gameState.npcs.npc_chen.attributes.relation);
  assert.equal(rItem.gameState.pendingNpcGiftEvents.length, 6);
  assert.equal(rItem.gameState.pendingNpcGiftEvents[5], rItem.eventSummary);

  // 2. 赠行囊法器：自动换装更强法器，旧佩器退回袋内
  const rGear = giftAssetToNpc(rItem.gameState, { npcId: 'npc_chen', assetType: 'gear', assetId: 'eq_jinguang_zhuan' });
  assert.equal(rGear.ok, true);
  assert.equal(rGear.equippedUpgrade, '金光砖');
  assert.equal(rGear.gameState.playerDossier.bag.gears.length, 0);
  assert.equal(rGear.gameState.npcs.npc_chen.equipped.weapon.name, '金光砖');
  assert.ok(rGear.gameState.npcs.npc_chen.pouch.gears.some((g) => g.name === '旧木剑'));

  // 3. 拦截赠出已御使法器
  const rActiveGear = giftAssetToNpc(rGear.gameState, { npcId: 'npc_chen', assetType: 'gear', assetId: 'eq_active_sword' });
  assert.equal(rActiveGear.ok, false);
  assert.match(rActiveGear.error, /已御使/);

  // 4. 赠灵石 + 好感钳制不超过 100
  const nearMaxState = {
    ...rGear.gameState,
    npcs: {
      ...rGear.gameState.npcs,
      npc_chen: { ...rGear.gameState.npcs.npc_chen, status: { 好感度: 96 }, attributes: { relation: 96 } }
    }
  };
  const rSilver = giftAssetToNpc(nearMaxState, { npcId: 'npc_chen', assetType: 'silver', silver: 30 });
  assert.equal(rSilver.ok, true);
  assert.equal(rSilver.gameState.playerAttributes.silver, 20);
  assert.equal(rSilver.gameState.npcs.npc_chen.pouch.silver, 40);
  assert.equal(rSilver.gameState.npcs.npc_chen.status['好感度'], 100);
  assert.equal(rSilver.gameState.npcs.npc_chen.attributes.relation, 100);

  // 5. 敌对、不在场、非法数量拦截
  assert.equal(giftAssetToNpc(baseState, { npcId: 'npc_hostile', assetType: 'silver', silver: 5 }).ok, false);
  assert.equal(giftAssetToNpc(baseState, { npcId: 'npc_absent', assetType: 'silver', silver: 5 }).ok, false);
  assert.equal(giftAssetToNpc(baseState, { npcId: 'npc_chen', assetType: 'silver', silver: -5 }).ok, false);
  assert.equal(giftAssetToNpc(baseState, { npcId: 'npc_chen', assetType: 'silver', silver: 1.5 }).ok, false);
  assert.equal(giftAssetToNpc(baseState, { npcId: 'npc_chen', assetType: 'silver', silver: 999 }).ok, false);
  assert.equal(giftAssetToNpc(baseState, { npcId: 'npc_chen', assetType: 'item', assetId: 'pill_huiqi_san', qty: 0 }).ok, false);
  assert.equal(giftAssetToNpc(baseState, { npcId: 'npc_chen', assetType: 'item', assetId: 'pill_huiqi_san', qty: 5 }).ok, false);

  // 6. 赠礼提示块 ≤ 260 字且无禁用词，消费后清空
  const block = formatPendingNpcGiftPromptBlock(rSilver.gameState);
  assert.ok(block.length > 0 && block.length <= 260);
  assert.equal(XIANXIA_BLACKLIST_RE.test(block), false);
  const consumed = consumePendingNpcGiftEvents(rSilver.gameState);
  assert.deepEqual(consumed.pendingNpcGiftEvents, []);
  assert.equal(formatPendingNpcGiftPromptBlock(consumed), '');
});

test('applyNarrativeNpcTransfers 支持显式 npcTransfers、storyText 兜底入袋且同件不重复', () => {
  const state = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    activeNpcs: ['npc_chen', 'npc_zhao'],
    npcs: {
      npc_chen: {
        id: 'npc_chen',
        name: '陈青石',
        tier: 'novice',
        equipped: { weapon: null, armor: null },
        pouch: { silver: 5, items: [], gears: [], revealed: false, looted: false }
      },
      npc_zhao: {
        id: 'npc_zhao',
        name: '赵严',
        tier: 'novice',
        equipped: { weapon: null, armor: null },
        pouch: { silver: 5, items: [], gears: [], revealed: false, looted: false }
      }
    }
  };

  const { nextGameState, appliedTransfers } = applyNarrativeNpcTransfers(state, {
    npcTransfers: [
      { from: 'player', to: '陈青石', item: '黄龙丹', qty: 1 },
      { from: '主角', to: 'npc_chen', silver: 8 }
    ],
    removedItems: [
      { id: 'pill_huanglong_dan', name: '黄龙丹', qty: 1, quality: '上品', category: 'consumable', summary: '炼气佳丹' },
      { id: 'tal_shenxing', name: '神行符', qty: 2, category: 'consumable', summary: '提速遁走' }
    ],
    removedGears: [
      { id: 'eq_qingzhu_feijian', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2, rollMod: 1 } }
    ],
    removedSilver: 8,
    storyText: '你将黄龙丹递给陈青石，随后又把神行符与青竹飞剑一并交予赵严，赵严拱手接过收起。'
  });

  assert.equal(appliedTransfers.length, 4);
  // 黄龙丹仅由显式路径入陈青石袋，绝不被兜底重复入袋
  const chenPill = nextGameState.npcs.npc_chen.pouch.items.find((i) => i.name === '黄龙丹');
  assert.equal(chenPill?.qty, 1);
  assert.equal(chenPill?.quality, '上品');
  assert.equal(nextGameState.npcs.npc_chen.pouch.silver, 13);
  assert.equal(nextGameState.npcs.npc_zhao.pouch.items.find((i) => i.name === '黄龙丹'), undefined);

  // 神行符与青竹飞剑由叙事兜底入赵严袋（青竹飞剑自动装备）
  assert.equal(nextGameState.npcs.npc_zhao.pouch.items.find((i) => i.name === '神行符')?.qty, 2);
  assert.equal(nextGameState.npcs.npc_zhao.equipped.weapon?.name, '青竹飞剑');
});

test('reconcileGameStateWithStory 与 sanitizeTrackerState 钳制 NPC 好感度/警惕度/敌意在 [0, 100] 并消毒 pendingNpcGiftEvents', () => {
  const story = {
    id: 'fanren_xiuxian',
    genre: 'xianxia',
    npcTemplates: [{ id: 'npc_chen', name: '陈青石', description: '药师' }],
    globalAttributes: [{ key: 'hp', default: 100, max: 100 }]
  };
  const dirtyState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    npcs: {
      npc_chen: {
        name: '陈青石',
        status: { 好感度: 540, 警惕度: -12, 敌意: 180, 备注: '稳重' },
        attributes: { relation: 540 }
      }
    },
    pendingNpcGiftEvents: ['a1', '', null, 'a2', 'a3', 'a4', 'a5', 'a6', 'a7']
  };

  const reconciled = reconcileGameStateWithStory(dirtyState, story);
  assert.equal(reconciled.npcs.npc_chen.status['好感度'], 100);
  assert.equal(reconciled.npcs.npc_chen.status['警惕度'], 0);
  assert.equal(reconciled.npcs.npc_chen.status['敌意'], 100);
  assert.equal(reconciled.npcs.npc_chen.status['备注'], '稳重');
  assert.equal(reconciled.npcs.npc_chen.attributes.relation, 100);
  assert.deepEqual(reconciled.pendingNpcGiftEvents, ['a2', 'a3', 'a4', 'a5', 'a6', 'a7']);

  const tracked = sanitizeTrackerState({
    npcs: {
      npc_chen: { location: '青松坊市', status: { 好感度: 999, 敌意: -5 } }
    },
    newNpc: {
      id: 'dyn_guest',
      name: '青袍散修',
      status: { 好感度: 220, 警惕度: -8 }
    }
  }, reconciled);
  assert.equal(tracked.npcs.npc_chen.status['好感度'], 100);
  assert.equal(tracked.npcs.npc_chen.status['敌意'], 0);
  assert.equal(tracked.newNpc.status['好感度'], 100);
  assert.equal(tracked.newNpc.status['警惕度'], 0);
});

test('武侠剧本零侵入：赠礼、叙事流转与赠礼提示块均不生效', () => {
  const wuxiaState = {
    storyId: 'jiuyin_sandbox',
    genre: 'wuxia',
    activeNpcs: ['npc_zhou'],
    playerAttributes: { silver: 100 },
    npcs: { npc_zhou: { id: 'npc_zhou', name: '周捕头', disposition: 'neutral', status: { 好感度: 30 } } },
    pendingNpcGiftEvents: ['测试事件']
  };
  const giftRes = giftAssetToNpc(wuxiaState, { npcId: 'npc_zhou', assetType: 'silver', silver: 10 });
  assert.equal(giftRes.ok, false);
  const narRes = applyNarrativeNpcTransfers(wuxiaState, {
    npcTransfers: [{ from: 'player', to: '周捕头', silver: 10 }],
    storyText: '你把十两碎银递给周捕头。'
  });
  assert.equal(narRes.nextGameState, wuxiaState);
  assert.deepEqual(narRes.appliedTransfers, []);
  assert.equal(formatPendingNpcGiftPromptBlock(wuxiaState), '');
});


// ===== FEAT-016 红队 QA 回归（P1-1 ~ P2-2）=====
function makeNpc(id, name, extra = {}) {
  return {
    id,
    name,
    tier: 'novice',
    disposition: 'neutral',
    status: { 好感度: 40 },
    equipped: { weapon: null, armor: null },
    pouch: { silver: 5, items: [], gears: [], revealed: false, looted: false },
    ...extra
  };
}

function makeXianxiaState(npcs, extra = {}) {
  return {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    activeNpcs: Object.keys(npcs),
    npcs,
    ...extra
  };
}

const PILL = { id: 'pill_huanglong_dan', name: '黄龙丹', qty: 1, category: 'consumable', summary: '炼气佳丹' };

test('P1-1 giftAssetToNpc 赠重复法器被拒绝：NPC 袋内已持同 id 同名，主角法器与好感度均不变', () => {
  const sword = { id: 'eq_qingzhu', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2 } };
  const state = makeXianxiaState(
    {
      npc_a: makeNpc('npc_a', '陈青石', {
        equipped: { weapon: { id: 'eq_strong', name: '玄铁重剑', slot: 'weapon', tier: '上品法器', stats: { atk: 9 } }, armor: null },
        pouch: { silver: 5, items: [], gears: [{ ...sword }], revealed: false, looted: false }
      })
    },
    {
      playerAttributes: { silver: 10 },
      playerDossier: { activeGears: [], bag: { items: [], gears: [{ ...sword }] } }
    }
  );
  const res = giftAssetToNpc(state, { npcId: 'npc_a', assetType: 'gear', assetId: 'eq_qingzhu' });
  assert.equal(res.ok, false);
  assert.match(res.error, /已持有/);
  assert.equal(res.gameState, state);
  assert.equal(state.playerDossier.bag.gears.length, 1);
  assert.equal(state.npcs.npc_a.status['好感度'], 40);
  assert.equal(state.pendingNpcGiftEvents, undefined);
});

test('P1-1 giftAssetToNpc 赠重复法器被拒绝：NPC 已装备同名（含异 id 同名、同 id 异名）且不更强', () => {
  const gift = { id: 'eq_qingzhu', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2 } };
  const mkState = (equippedWeapon) => makeXianxiaState(
    { npc_a: makeNpc('npc_a', '陈青石', { equipped: { weapon: equippedWeapon, armor: null } }) },
    { playerAttributes: { silver: 0 }, playerDossier: { activeGears: [], bag: { items: [], gears: [{ ...gift }] } } }
  );

  const sameName = mkState({ id: 'eq_other_id', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2 } });
  const r1 = giftAssetToNpc(sameName, { npcId: 'npc_a', assetType: 'gear', assetId: 'eq_qingzhu' });
  assert.equal(r1.ok, false);
  assert.equal(r1.gameState, sameName);
  assert.equal(sameName.playerDossier.bag.gears.length, 1);
  assert.equal(sameName.npcs.npc_a.status['好感度'], 40);

  const sameId = mkState({ id: 'eq_qingzhu', name: '旧名飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2 } });
  const r2 = giftAssetToNpc(sameId, { npcId: 'npc_a', assetType: 'gear', assetId: 'eq_qingzhu' });
  assert.equal(r2.ok, false);
  assert.equal(sameId.playerDossier.bag.gears.length, 1);
  assert.equal(sameId.npcs.npc_a.status['好感度'], 40);
});

test('P1-2 applyNarrativeNpcTransfers 伪造 npcTransfers（未持有物品/法器/超额灵石）被丢弃，NPC 袋无变化', () => {
  const state = makeXianxiaState({ npc_chen: makeNpc('npc_chen', '陈青石') });
  const res = applyNarrativeNpcTransfers(state, {
    npcTransfers: [
      { from: 'player', to: '陈青石', item: '凭空丹', qty: 3 },
      { from: 'player', to: '陈青石', items: [{ name: '虚构符', qty: 2 }] },
      { from: 'player', to: '陈青石', gear: { name: '伪造神剑', slot: 'weapon', tier: '法宝', stats: { atk: 99 } } },
      { from: 'player', to: '陈青石', name: '凭空护甲', kind: 'gear' },
      { from: 'player', to: '陈青石', silver: 999 }
    ],
    removedItems: [],
    removedGears: [],
    removedSilver: 0,
    storyText: ''
  });
  assert.deepEqual(res.appliedTransfers, []);
  assert.equal(res.nextGameState, state);
  assert.equal(state.npcs.npc_chen.pouch.silver, 5);
  assert.deepEqual(state.npcs.npc_chen.pouch.items, []);
});

test('P1-2 显式灵石转移封顶为主角本回合实际减少量，且跨 transfer 累计扣减', () => {
  const state = makeXianxiaState({ npc_chen: makeNpc('npc_chen', '陈青石') });
  const res = applyNarrativeNpcTransfers(state, {
    npcTransfers: [
      { from: 'player', to: '陈青石', silver: 999 },
      { from: 'player', to: '陈青石', silver: 50 }
    ],
    removedSilver: 5
  });
  assert.equal(res.nextGameState.npcs.npc_chen.pouch.silver, 10);
});

test('P1-3 显式 qty 封顶为 removed 实际减少量，多条 transfer 不重复消耗同一记录', () => {
  const state = makeXianxiaState({ npc_chen: makeNpc('npc_chen', '陈青石'), npc_zhao: makeNpc('npc_zhao', '赵严') });
  const over = applyNarrativeNpcTransfers(state, {
    npcTransfers: [{ from: 'player', to: '陈青石', item: '黄龙丹', qty: 50 }],
    removedItems: [{ ...PILL, qty: 1 }]
  });
  assert.equal(over.nextGameState.npcs.npc_chen.pouch.items.find((i) => i.name === '黄龙丹')?.qty, 1);

  const dup = applyNarrativeNpcTransfers(state, {
    npcTransfers: [
      { from: 'player', to: '陈青石', item: '黄龙丹', qty: 1 },
      { from: 'player', to: '赵严', item: '黄龙丹', qty: 1 },
      { from: 'player', to: '陈青石', items: [{ name: '黄龙丹', qty: 1 }] }
    ],
    removedItems: [{ ...PILL, qty: 1 }]
  });
  assert.equal(dup.nextGameState.npcs.npc_chen.pouch.items.find((i) => i.name === '黄龙丹')?.qty, 1);
  assert.equal(dup.nextGameState.npcs.npc_zhao.pouch.items.find((i) => i.name === '黄龙丹'), undefined);
});

test('P1-4 itemName / item_name 在 shared 内归一化为 name，显式转移生效', () => {
  const state = makeXianxiaState({ npc_chen: makeNpc('npc_chen', '陈青石') });
  const a = applyNarrativeNpcTransfers(state, {
    npcTransfers: [{ from: 'player', to: '陈青石', itemName: '黄龙丹', qty: 1 }],
    removedItems: [{ ...PILL }]
  });
  assert.equal(a.appliedTransfers.length, 1);
  assert.equal(a.appliedTransfers[0].source, 'explicit');
  assert.equal(a.nextGameState.npcs.npc_chen.pouch.items.find((i) => i.name === '黄龙丹')?.qty, 1);

  const b = applyNarrativeNpcTransfers(state, {
    npcTransfers: [{ from: 'player', to: '陈青石', item_name: '黄龙丹', qty: 1 }],
    removedItems: [{ ...PILL }]
  });
  assert.equal(b.appliedTransfers[0]?.source, 'explicit');
});

test('P2-1 diffRemovedBagAssets 使用 normalizeName 比对并返回 qty 差额，仍在袋/已御使的法器不计移出', () => {
  const prev = {
    bag: {
      items: [
        { id: 'a', name: '回 春 丹', qty: 3 },
        { id: 'b', name: '神行符', qty: 1 }
      ],
      gears: [
        { id: 'g1', name: '青竹飞剑' },
        { id: 'g2', name: '金光砖' },
        { id: 'g3', name: '寒铁盾' }
      ]
    }
  };
  const next = {
    bag: {
      items: [{ id: 'zzz', name: '回春丹', qty: 1 }],
      gears: [{ id: 'g1', name: '青竹飞剑' }]
    },
    equipment: { weapon: { id: 'gx', name: '金光砖' } },
    activeGears: []
  };
  const { removedItems, removedGears } = diffRemovedBagAssets(prev, next);
  assert.deepEqual(removedItems.map((i) => [i.name, i.qty]), [['回 春 丹', 2], ['神行符', 1]]);
  assert.deepEqual(removedGears.map((g) => g.id), ['g3']);
});

test('P2-2 兜底路径：NPC 递给主角、主角自用服下均不入袋；主角递给 NPC 仍入袋', () => {
  const state = makeXianxiaState({ npc_chen: makeNpc('npc_chen', '陈青石') }, { playerName: '雪微' });
  const run = (storyText) => applyNarrativeNpcTransfers(state, { removedItems: [{ ...PILL }], storyText });
  const pillOf = (r) => r.nextGameState.npcs.npc_chen.pouch.items.find((i) => i.name === '黄龙丹');

  assert.equal(pillOf(run('陈青石把黄龙丹递给你，你道谢收下。')), undefined);
  assert.equal(pillOf(run('陈青石将黄龙丹递给雪微，雪微接过收起。')), undefined);
  assert.equal(pillOf(run('你服下黄龙丹，陈青石在一旁接过空瓶收起。')), undefined);
  assert.equal(pillOf(run('你取出黄龙丹吞服，陈青石点了点头。')), undefined);

  assert.equal(pillOf(run('你将黄龙丹递给陈青石，对方道谢。'))?.qty, 1);
  assert.equal(pillOf(run('你取出黄龙丹，陈青石伸手接过黄龙丹收起。'))?.qty, 1);
});

test('P2-2 显式与兜底路径均不向 hostile NPC 转移', () => {
  const state = makeXianxiaState({ npc_foe: makeNpc('npc_foe', '血煞散修', { disposition: 'hostile' }) });
  const explicit = applyNarrativeNpcTransfers(state, {
    npcTransfers: [{ from: 'player', to: '血煞散修', item: '黄龙丹', qty: 1 }],
    removedItems: [{ ...PILL }]
  });
  assert.deepEqual(explicit.appliedTransfers, []);
  assert.equal(explicit.nextGameState, state);

  const narrative = applyNarrativeNpcTransfers(state, {
    removedItems: [{ ...PILL }],
    storyText: '你将黄龙丹递给血煞散修。'
  });
  assert.deepEqual(narrative.appliedTransfers, []);
});
