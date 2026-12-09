import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NPC_TIER_BASE_COMBAT,
  generateNpcLoadout,
  ensureNpcLoadout,
  getNpcCombatProfile,
  canInspectNpcPouch,
  deductNpcPouchItems,
  formatActiveNpcPouchPromptBlock
} from '../../shared/npcPouch.js';
import { XIANXIA_BLACKLIST_RE } from '../../shared/dossierEngine.js';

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
