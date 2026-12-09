import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getEffectiveAttrMax,
  applyAttributeMaxChanges,
  reconcileGameStateWithStory,
  sanitizeTrackerState
} from '../../shared/gameState.js';
import {
  buildDossierRuleBudgetBlock,
  buildDirectorPromptPayload
} from '../../shared/prompts.js';

const XIANXIA_STORY = {
  id: 'fanren_xiuxian',
  title: '问道凡尘',
  genre: 'xianxia',
  enableDossier: true,
  globalAttributes: [
    { key: 'hp', name: '气血', default: 100, min: 0, max: 100, hardMax: 500 },
    { key: 'lingli', name: '灵力', default: 40, min: 0, max: 40, hardMax: 400 },
    { key: 'neili', name: '修为', default: 10, min: 0, max: 100, hardMax: 5000 }
  ],
  npcTemplates: [
    {
      id: 'npc_elder_chen',
      name: '陈药师',
      description: '坊市百草堂掌柜',
      tier: 'novice',
      sectId: 'baiyaotang',
      lootTags: ['青钢剑', '回气散'],
      attributes: { 好感度: { default: 40 } }
    }
  ]
};

test('getEffectiveAttrMax overlays maxHpBonus for hp when dossier exists and avoids double-counting in applyAttributeMaxChanges', () => {
  const hpDef = XIANXIA_STORY.globalAttributes[0];
  const lingliDef = XIANXIA_STORY.globalAttributes[1];

  // 无 playerDossier 时无回归
  const plainState = { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributeMax: { hp: 120, lingli: 60 } };
  assert.strictEqual(getEffectiveAttrMax(plainState, hpDef, XIANXIA_STORY), 120);
  assert.strictEqual(getEffectiveAttrMax(plainState, lingliDef, XIANXIA_STORY), 60);

  // 含装备 maxHpBonus + 主修功法 passiveStats.maxHpBonus
  const dossierState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributeMax: { hp: 120, lingli: 60 },
    playerDossier: {
      equipment: {
        weapon: null,
        armor: { id: 'arm_1', name: '玄铁护心甲', slot: 'armor', tier: '上品法器', stats: { def: 8, maxHpBonus: 20 }, traits: ['护体'] },
        accessory: null
      },
      neigong: {
        activeId: 'ng_qingmu',
        learned: [{ id: 'ng_qingmu', name: '青木长春诀', layer: 2, passiveStats: { maxHpBonus: 15 } }]
      }
    }
  };
  assert.strictEqual(getEffectiveAttrMax(dossierState, hpDef, XIANXIA_STORY), 155);
  assert.strictEqual(getEffectiveAttrMax(dossierState, lingliDef, XIANXIA_STORY), 60);

  // applyAttributeMaxChanges 应基于基础上限累加，不把装备加成固化进 playerAttributeMax
  applyAttributeMaxChanges(dossierState, XIANXIA_STORY, { hp: 30 });
  assert.strictEqual(dossierState.playerAttributeMax.hp, 150);
  assert.strictEqual(getEffectiveAttrMax(dossierState, hpDef, XIANXIA_STORY), 185);
});

test('reconcileGameStateWithStory auto-populates equipped + pouch for xianxia NPCs and skips wuxia', () => {
  const legacyXianxiaSave = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    currentLocation: '青松坊市',
    npcs: {
      npc_elder_chen: { name: '陈药师', tier: 'novice', status: { 好感度: 55 } }
    },
    activeNpcs: ['npc_elder_chen'],
    playerAttributes: { hp: 100, lingli: 40, neili: 15 }
  };

  const reconciled = reconcileGameStateWithStory(legacyXianxiaSave, XIANXIA_STORY);
  const chen = reconciled.npcs.npc_elder_chen;
  assert.ok(chen.equipped && typeof chen.equipped === 'object');
  assert.ok(chen.pouch && typeof chen.pouch === 'object');
  assert.ok(Array.isArray(chen.pouch.items));
  assert.strictEqual(chen.status['好感度'], 55);

  const wuxiaStory = {
    id: 'jiuyin_sandbox',
    genre: 'wuxia',
    enableDossier: true,
    globalAttributes: [{ key: 'hp', name: '气血', default: 100, max: 100 }],
    npcTemplates: [{ id: 'npc_guard', name: '守门武师', attributes: { 好感度: { default: 30 } } }]
  };
  const wuxiaRec = reconcileGameStateWithStory({ storyId: 'jiuyin_sandbox', npcs: {} }, wuxiaStory);
  assert.strictEqual(wuxiaRec.npcs.npc_guard.equipped, undefined);
  assert.strictEqual(wuxiaRec.npcs.npc_guard.pouch, undefined);
});

test('sanitizeTrackerState preserves existing NPC equipped/pouch against LLM overwrite and generates loadout for dynamic newNpc', () => {
  const originalPouch = {
    silver: 7,
    items: [{ id: 'item_huiqisan', name: '回气散', qty: 1, category: 'consumable', summary: '回复灵力' }],
    gears: [],
    revealed: true,
    looted: false
  };
  const originalEquipped = {
    weapon: { id: 'eq_qinggang', name: '青钢剑', slot: 'weapon', tier: '下品法器', stats: { atk: 5 }, traits: ['利刃'] },
    armor: null
  };

  const currentGameState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    currentLocation: '青松坊市',
    activeNpcs: ['npc_elder_chen'],
    npcs: {
      npc_elder_chen: {
        name: '陈药师',
        tier: 'novice',
        location: '青松坊市',
        disposition: 'friendly',
        equipped: originalEquipped,
        pouch: originalPouch
      }
    }
  };

  // Tracker LLM 试图清空/覆写既有 NPC 储物袋，同时引入动态新修士
  const tracked = sanitizeTrackerState({
    currentLocation: '青松坊市',
    activeNpcs: ['npc_elder_chen', 'dyn_sanxiu_liu'],
    npcs: {
      npc_elder_chen: {
        location: '百草堂',
        disposition: 'friendly',
        equipped: { weapon: null, armor: null },
        pouch: { silver: 99999, items: [], gears: [] }
      }
    },
    newNpc: {
      id: 'dyn_sanxiu_liu',
      name: '刘散修',
      description: '游方炼气修士',
      tier: 'novice',
      disposition: 'wary'
    }
  }, currentGameState);

  // 既有 NPC 的 equipped 与 pouch 必须原样保留
  assert.strictEqual(tracked.npcs.npc_elder_chen.pouch.silver, 7);
  assert.strictEqual(tracked.npcs.npc_elder_chen.pouch.items.length, 1);
  assert.strictEqual(tracked.npcs.npc_elder_chen.pouch.items[0].name, '回气散');
  assert.strictEqual(tracked.npcs.npc_elder_chen.equipped.weapon.name, '青钢剑');

  // 动态新修士必须自动生成 equipped + pouch
  assert.ok(tracked.newNpc.equipped && typeof tracked.newNpc.equipped === 'object');
  assert.ok(tracked.newNpc.pouch && typeof tracked.newNpc.pouch === 'object');
  assert.ok(tracked.npcs.dyn_sanxiu_liu.equipped && tracked.npcs.dyn_sanxiu_liu.pouch);

  // 非法 rawTracked 回退也必须保留既有 NPC 的 equipped + pouch
  const fallback = sanitizeTrackerState(null, currentGameState);
  assert.strictEqual(fallback.npcs.npc_elder_chen.pouch.silver, 7);
  assert.strictEqual(fallback.npcs.npc_elder_chen.equipped.weapon.name, '青钢剑');
});

test('prompts inject traitBonuses, lingli non-combat conservation rule, and active NPC pouch block', () => {
  const gameState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    currentLocation: '青松坊市',
    activeNpcs: ['npc_elder_chen'],
    playerAttributes: { hp: 100, lingli: 40, neili: 25 },
    playerAttributeMax: { hp: 100, lingli: 40, neili: 100 },
    npcs: {
      npc_elder_chen: {
        id: 'npc_elder_chen',
        name: '陈药师',
        tier: 'novice',
        lootTags: ['青钢剑', '回气散']
      }
    },
    playerDossier: {
      equipment: {
        weapon: { id: 'w1', name: '青锋剑', slot: 'weapon', tier: '上品法器', stats: { atk: 10, rollMod: 1 }, traits: ['破甲'] },
        armor: { id: 'a1', name: '隐息道袍', slot: 'armor', tier: '上品法器', stats: { def: 6, maxHpBonus: 15 }, traits: ['护体', '敛息'] },
        accessory: { id: 'acc1', name: '聚灵玉佩', slot: 'accessory', tier: '下品法器', stats: {}, traits: ['聚灵'] }
      },
      bag: { items: [], gears: [] },
      neigong: { activeId: '', learned: [] },
      martialArts: []
    }
  };

  const budgetBlock = buildDossierRuleBudgetBlock(gameState, XIANXIA_STORY);
  assert.match(budgetBlock, /破甲\+4/);
  assert.match(budgetBlock, /聚灵\+10%/);
  assert.match(budgetBlock, /潜行词条\+1/);
  assert.match(budgetBlock, /抗伤\+1/);
  assert.match(budgetBlock, /日常赶路、闲谈、寻常神识一扫不扣灵力，仅实战斗法、催动法器\/阵法、开炉炼丹\/画符时才按量扣减灵力/);

  const payload = buildDirectorPromptPayload({
    playerInput: '向陈药师打听回气散市价',
    gameState,
    story: XIANXIA_STORY
  });
  assert.match(payload.systemPrompt, /陈药师\(npc_elder_chen\|炼气\)/);
  assert.match(payload.systemPrompt, /【在场修士佩器与储物袋实账铁律】/);
});
