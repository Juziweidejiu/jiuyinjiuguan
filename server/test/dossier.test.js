import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  LAYER_LABELS,
  BRACKET_LAYER_RE,
  MECHANIC_LEAK_RE,
  GEAR_TIER_BOUNDS,
  VALID_GEAR_TRAITS,
  L0_L1_BLACKLIST_RE,
  XIANXIA_BLACKLIST_RE,
  hasBlacklistedTerm,
  formatLayerLabel,
  stripLayerSuffix,
  createEmptyPlayerDossier,
  sanitizePlayerDossier,
  sanitizeNarrativeText,
  calcEquippedGearFloor,
  computeSyncedGearAttr,
  switchActiveNeigong,
  equipDossierGear,
  unequipDossierSlot,
  applySectAction,
  sanitizeDynamicEntry,
  computeDerivedStats,
  useDossierItem,
  autoUseMentionedCombatItems,
  autoConsumeMentionedPills,
  refinePendingMeditationPower,
  getXianxiaMajorBreakthroughCap,
  applyDossierChanges,
  getXianxiaRealmInfo,
  inferFallbackItemCategory,
  discardDossierItem,
  absorbSpiritStone,
  getXianxiaMaxActiveGears,
  resolveInvokedBagGears,
  VALID_ITEM_QUALITIES,
  extractItemQuality
} from '../utils/dossierEngine.js';
import { buildDossierRuleBudgetBlock } from '../../shared/prompts.js';
import {
  getXianxiaEffectiveCultivationRate,
  settleXianxiaMeditationPreTurn
} from '../../shared/turnRules.js';
import { resolveFateRoll } from '../utils/chaosEngine.js';
import { lookupFanrenEntry, estimateItemPrice } from '../utils/fanrenCompendium.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ENGINE_PATH = path.join(__dirname, '../utils/dossierEngine.js');
const CLIENT_ENGINE_PATH = path.join(__dirname, '../../client/src/utils/dossierEngine.js');
const SHARED_ENGINE_PATH = path.join(__dirname, '../../shared/dossierEngine.js');

const mockStory = {
  id: 'jiuyin_sandbox',
  globalAttributes: [
    { key: 'gear', name: '兵刃', default: 35, min: 0, max: 200, hardMax: 2000 }
  ]
};

const mockCompendium = {
  findMartial(q) {
    if (q === 'taiji_quan' || q === '太极拳') {
      return {
        id: 'taiji_quan',
        name: '太极拳',
        sect: '武当',
        weapon: '拳脚',
        attr: 'taiji',
        summary: '以柔化刚，借力打力。',
        moves: {
          real: [
            { id: 'yunshou_tuibo', name: '云手推波', summary: '双掌如云轻揉慢推。' },
            { id: 'yema_fenzong', name: '野马分鬃', summary: '错步斜靠截断连招。' }
          ],
          feint: [{ id: 'rufeng_sibi', name: '如封似闭', summary: '虚按封门引敌出招。' }],
          parry: [{ id: 'siliang_boqianjin', name: '四两拨千斤', summary: '圆转卸劲化解重击。' }],
          rage: [{ id: 'lianque_wei', name: '揽雀尾', summary: '四劲合一震伤敌手。' }]
        }
      };
    }
    return null;
  },
  findNeigong(q) {
    if (q === 'ng_taiji_shengong' || q === '太极神功') {
      return { id: 'ng_taiji_shengong', name: '太极神功', sect: '武当', attr: 'taiji', summary: '武当镇派圆转心法。' };
    }
    return null;
  },
  findGear(q) {
    if (q === 'eq_bailian_sword' || q === '百炼钢剑') {
      return { id: 'eq_bailian_sword', name: '百炼钢剑', slot: 'weapon', tier: '精良', gearBonus: 90, summary: '百炼精钢所铸。' };
    }
    return null;
  },
  findItem(q) {
    if (q === 'item_jinchuang' || q === '金创伤药') {
      return { id: 'item_jinchuang', name: '金创伤药', category: 'consumable', effectHint: '止血疗伤', summary: '名门金创散剂。' };
    }
    return null;
  }
};

test('双端同构：shared/dossierEngine.js 零外部 import 且双端薄壳指向同一单源导出', async () => {
  assert.equal(fs.existsSync(SHARED_ENGINE_PATH), true, 'shared/dossierEngine.js 必须存在');
  const sharedText = fs.readFileSync(SHARED_ENGINE_PATH, 'utf8');
  assert.ok(sharedText.trim().length > 0, 'shared/dossierEngine.js 不得为空');
  assert.equal(/\bimport\s+/.test(sharedText), false, 'shared/dossierEngine.js 必须零外部 import 依赖');

  const serverShellText = fs.readFileSync(SERVER_ENGINE_PATH, 'utf8');
  const clientShellText = fs.readFileSync(CLIENT_ENGINE_PATH, 'utf8');
  assert.match(serverShellText, /shared\/dossierEngine\.js/, 'server 壳文件必须指向 shared/dossierEngine.js');
  assert.match(clientShellText, /shared\/dossierEngine\.js/, 'client 壳文件必须指向 shared/dossierEngine.js');

  const [serverMod, clientMod] = await Promise.all([
    import(pathToFileURL(SERVER_ENGINE_PATH).href),
    import(pathToFileURL(CLIENT_ENGINE_PATH).href)
  ]);
  const serverKeys = Object.keys(serverMod).sort();
  const clientKeys = Object.keys(clientMod).sort();
  assert.ok(serverKeys.length > 0, 'dossierEngine.js 导出不得为空');
  assert.deepEqual(serverKeys, clientKeys, '双端 dossierEngine.js 导出键必须完全一致');
  for (const key of serverKeys) {
    assert.equal(serverMod[key], clientMod[key], `双端 dossierEngine.js 导出成员 ${key} 引用必须严格相等`);
  }
});

test('命名与火候工具：formatLayerLabel 越界钳位与 stripLayerSuffix 保留纯名', () => {
  assert.equal(LAYER_LABELS.length, 9);
  assert.equal(formatLayerLabel(1), '一重');
  assert.equal(formatLayerLabel(9), '九重');
  assert.equal(formatLayerLabel(-3), '一重');
  assert.equal(formatLayerLabel(99), '九重');
  assert.equal(formatLayerLabel(NaN), '一重');

  assert.equal(stripLayerSuffix('九阴总纲（第1层）'), '九阴总纲');
  assert.equal(stripLayerSuffix('武当太极功 · (3重)'), '武当太极功');
  assert.equal(stripLayerSuffix('降龙十八掌（三阶）'), '降龙十八掌');
  assert.equal(stripLayerSuffix('九阴总纲'), '九阴总纲');
  assert.equal(BRACKET_LAYER_RE.test('九阴总纲（第2重）'), true);
  BRACKET_LAYER_RE.lastIndex = 0;
});

test('空骨架生成与旧档兜底消毒：sanitizePlayerDossier 完备性校验', () => {
  const empty = createEmptyPlayerDossier();
  assert.deepEqual(empty, {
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
  assert.deepEqual(sanitizePlayerDossier(null), empty);

  const dirty = {
    martialArts: [
      {
        id: 'taiji',
        name: '太极拳（第2层）',
        layer: 15,
        weapon: '激光剑',
        attr: 'unknown',
        moves: {
          real: [
            { name: '云手推波(1重)' },
            { name: '云手推波' },
            { name: '野马分鬃' },
            { name: '单鞭' },
            { name: '高探马' },
            { name: '第五招应截断' }
          ],
          feint: [{ name: '虚一' }, { name: '虚二' }, { name: '虚三截断' }],
          parry: [{ name: '架一' }, { name: '架二' }, { name: '架三截断' }],
          rage: [{ name: '怒一' }, { name: '怒二' }, { name: '怒三截断' }]
        }
      },
      { name: '   ' }
    ],
    neigong: {
      activeId: 'non_existent',
      learned: [{ id: 'ng_1', name: '九阴总纲（三阶）', layer: 0 }]
    },
    equipment: { weapon: '无效字符串', armor: { name: '青布短衫', gearBonus: -5 }, accessory: null },
    bag: {
      gears: [],
      items: [
        { id: 'it_1', name: '火漆密信（第1层）', unique: true, qty: 4 },
        { id: 'it_2', name: '金创伤药', qty: -2 },
        { id: 'it_2', name: '金创伤药', qty: 3 }
      ]
    }
  };

  const clean = sanitizePlayerDossier(dirty);
  assert.equal(clean.martialArts.length, 1);
  assert.equal(clean.martialArts[0].name, '太极拳');
  assert.equal(clean.martialArts[0].layer, 9);
  assert.equal(clean.martialArts[0].weapon, '拳脚');
  assert.equal(clean.martialArts[0].attr, 'taiji');
  assert.deepEqual(clean.martialArts[0].moves.real.map((m) => m.name), ['云手推波', '野马分鬃', '单鞭', '高探马']);
  assert.equal(clean.martialArts[0].moves.feint.length, 2);
  assert.equal(clean.martialArts[0].moves.parry.length, 2);
  assert.equal(clean.martialArts[0].moves.rage.length, 2);
  assert.equal(clean.neigong.activeId, 'ng_1');
  assert.equal(clean.neigong.learned[0].name, '九阴总纲');
  assert.equal(clean.neigong.learned[0].layer, 1);
  assert.equal(clean.equipment.weapon, null);
  assert.equal(clean.equipment.armor.gearBonus, 0);
  assert.equal(clean.bag.items[0].qty, 1);
  assert.equal(clean.bag.items[1].qty, 4);
});

test('正文防泄露净化：5 类去出戏场景平滑替换且零误杀正常武侠词', () => {
  const c1 = sanitizeNarrativeText('周小棠摆出坚若磐石的【架招】！');
  assert.equal(c1, '周小棠摆出坚若磐石的守势！');

  const c1b = sanitizeNarrativeText('洪老七递出一记堂堂正正的阳刚【实招】');
  assert.equal(c1b, '洪老七递出一记堂堂正正的阳刚硬招');

  const c2 = sanitizeNarrativeText('你使出实招「云手推波」，对方施展一记架招“揽雀尾”，你顺势打出阳刚实招「亢龙有悔」。');
  assert.equal(c2, '你使出「云手推波」，对方施展一记“揽雀尾”，你顺势打出「亢龙有悔」。');

  const c3 = sanitizeNarrativeText('岂能硬接老夫七成功力的实招，反倒落入虚晃的虚招与蓄势之怒招！');
  assert.equal(c3, '岂能硬接老夫七成功力的硬招，反倒落入虚晃的虚着与蓄势之杀着！');

  const c4 = sanitizeNarrativeText('凭借阳刚属性克制与太极相性加成，化解了阴柔相性攻势。');
  assert.equal(c4, '凭借刚猛劲力与圆转劲力，化解了阴柔劲力攻势。');

  const c5 = sanitizeNarrativeText('内功(第1层)冲破关窍至（三阶）  ，气息归于丹田。');
  assert.equal(c5, '内功冲破关窍至，气息归于丹田。');

  [c1, c1b, c2, c3, c4, c5].forEach((txt) => {
    MECHANIC_LEAK_RE.lastIndex = 0;
    assert.equal(MECHANIC_LEAK_RE.test(txt), false, `净化后仍残留机制词: ${txt}`);
  });

  const safeProse = '周小棠使出《太极拳》与《太极剑》，掌风阳刚却暗藏阴柔暗劲，实打实地逼退来敌。';
  assert.equal(sanitizeNarrativeText(safeProse), safeProse);
  MECHANIC_LEAK_RE.lastIndex = 0;
  assert.equal(MECHANIC_LEAK_RE.test(safeProse), false);
});

test('装备评分联动与快捷纯函数：双向搬运、gear 差值联动与上限抬升', () => {
  const floor = calcEquippedGearFloor({
    weapon: { gearBonus: 90 },
    armor: { gearBonus: 120 },
    accessory: { gearBonus: 35 }
  });
  assert.equal(floor, Math.round(90 + 24 + 5.25)); // 119

  const state0 = {
    playerAttributes: { gear: 35 },
    playerAttributeMax: { gear: 200 },
    playerDossier: {
      martialArts: [],
      neigong: { activeId: 'ng_a', learned: [{ id: 'ng_a', name: '太极神功' }, { id: 'ng_b', name: '青山吐纳诀' }] },
      equipment: { weapon: null, armor: null, accessory: null },
      bag: {
        gears: [
          { id: 'eq_sword', name: '百炼钢剑', slot: 'weapon', gearBonus: 90 },
          { id: 'eq_legend', name: '玄铁分水刺', slot: 'weapon', gearBonus: 320 }
        ],
        items: []
      }
    }
  };

  const stateSwitched = switchActiveNeigong(state0, 'ng_b');
  assert.equal(stateSwitched.playerDossier.neigong.activeId, 'ng_b');
  assert.equal(state0.playerDossier.neigong.activeId, 'ng_a'); // 入参未变

  const state1 = equipDossierGear(state0, 'eq_sword', mockStory);
  assert.equal(state1.playerDossier.equipment.weapon.id, 'eq_sword');
  assert.equal(state1.playerAttributes.gear, 125); // 35 + 90
  assert.equal(state1.playerAttributeMax.gear, 200);

  const state2 = equipDossierGear(state1, 'eq_legend', mockStory);
  assert.equal(state2.playerDossier.equipment.weapon.id, 'eq_legend');
  assert.equal(state2.playerDossier.bag.gears.some((g) => g.id === 'eq_sword'), true);
  assert.equal(state2.playerAttributeMax.gear, 320); // 上限抬升至不低于 nextFloor
  assert.equal(state2.playerAttributes.gear, 320); // 125 + (320-90)=355 钳位至 320

  const state3 = unequipDossierSlot(state2, 'weapon', mockStory);
  assert.equal(state3.playerDossier.equipment.weapon, null);
  assert.equal(state3.playerAttributes.gear, 0);

  const syncCheck = computeSyncedGearAttr({
    currentGearVal: 50,
    currentGearMax: 200,
    gearHardMax: 2000,
    prevEquipment: { weapon: { gearBonus: 0 } },
    nextEquipment: { weapon: { gearBonus: 250 } }
  });
  assert.equal(syncCheck.nextGearMax, 250);
  assert.equal(syncCheck.nextGearAttr, 250);
});

test('5 道防幻觉硬闸门：下签剥离、限额、黑名单、空壳与典籍库补全、幂等与自动换装', () => {
  // 1. 下签禁获（剥离 triggerGrants 与 dossierChanges 正向收益，仅放行 consumeItems）
  const failRes = applyDossierChanges({
    gameState: {
      playerAttributes: { gear: 35 },
      playerAttributeMax: { gear: 200 },
      playerDossier: {
        martialArts: [],
        neigong: { activeId: null, learned: [] },
        equipment: { weapon: null, armor: null, accessory: null },
        bag: { gears: [], items: [{ id: 'item_jinchuang', name: '金创伤药', category: 'consumable', qty: 2 }] }
      }
    },
    triggerGrants: [{ addItems: [{ id: 'item_wine', name: '竹叶青老酒', qty: 1 }] }],
    dossierChanges: {
      addMartialArts: [{ name: '太极拳' }],
      addNeigong: [{ name: '太极神功' }],
      upgradeLayers: [{ target: 'martial', name: '太极拳', delta: 1 }],
      addGears: [{ name: '百炼钢剑', slot: 'weapon', gearBonus: 90 }],
      addItems: [{ name: '金创伤药', qty: 3 }],
      consumeItems: [{ id: 'item_jinchuang', qty: 1 }]
    },
    fateResult: { requiresRoll: true, tier: 'failure' },
    story: mockStory,
    compendiumLookup: mockCompendium
  });
  assert.equal(failRes.nextDossier.martialArts.length, 0);
  assert.equal(failRes.nextDossier.neigong.learned.length, 0);
  assert.equal(failRes.nextDossier.bag.gears.length, 0);
  assert.equal(failRes.nextDossier.bag.items.length, 1);
  assert.equal(failRes.nextDossier.bag.items[0].qty, 1);
  assert.equal(failRes.guardNotes.some((n) => n.includes('下签禁获')), true);

  // 2~5. triggerGrants + LLM 重复幂等、典籍库补全、黑名单丢弃、空壳拦截、单回合限额、autoEquip 联动
  const okRes = applyDossierChanges({
    gameState: {
      playerAttributes: { gear: 35 },
      playerAttributeMax: { gear: 200 },
      playerDossier: createEmptyPlayerDossier()
    },
    triggerGrants: [
      {
        addMartialArts: [{ id: 'taiji_quan', name: '太极拳（第1层）' }],
        addItems: [{ id: 'item_jinchuang', name: '金创伤药', qty: 2 }]
      }
    ],
    dossierChanges: {
      addMartialArts: [
        { name: '太极拳' }, // 与 triggerGrants 幂等去重
        { name: '御剑飞升诀', moves: { real: [{ name: '灵气斩' }] } }, // 黑名单拦截
        { name: '无招空壳拳', moves: {} }, // 空壳拦截
        { name: '第二门新武学', moves: { real: [{ name: '直拳' }] } } // 超出单回合 1 门上限
      ],
      addNeigong: [
        { name: '传世神功' }, // 黑名单拦截（传世）
        { id: 'ng_taiji_shengong', name: '太极神功' },
        { name: '多余第二内功' } // 超出单回合 1 门上限
      ],
      upgradeLayers: [
        { target: 'martial', id: 'taiji_quan', delta: 5 }, // 强制 +1
        { target: 'martial', name: '不存在的武学', delta: 1 }
      ],
      addGears: [
        { id: 'eq_bailian_sword', name: '百炼钢剑', autoEquip: true },
        { id: 'eq_cloth', name: '青布短衫', slot: 'armor', gearBonus: 10 },
        { id: 'eq_extra', name: '多余第三件', slot: 'accessory', gearBonus: 10 } // 超出 2 件上限
      ],
      addItems: [
        { id: 'item_jinchuang', name: '金创伤药', qty: 99 }, // 钳位单次 <= 5 -> 2+5=7
        { id: 'item_letter', name: '火漆密信', unique: true, qty: 4 },
        { id: 'item_extra', name: '多余第三种物品', qty: 1 } // 超出 2 种上限
      ]
    },
    fateResult: { requiresRoll: true, tier: 'great_success' },
    story: mockStory,
    compendiumLookup: mockCompendium
  });

  assert.equal(okRes.changed, true);
  assert.equal(okRes.nextDossier.martialArts.length, 1);
  assert.equal(okRes.nextDossier.martialArts[0].name, '太极拳');
  assert.equal(okRes.nextDossier.martialArts[0].moves.real.length, 2); // 由典籍库补全
  assert.equal(okRes.nextDossier.martialArts[0].layer, 2); // delta=5 强制钳位 +1
  assert.equal(okRes.nextDossier.neigong.learned.length, 1);
  assert.equal(okRes.nextDossier.neigong.activeId, 'ng_taiji_shengong');
  assert.equal(okRes.nextDossier.equipment.weapon.id, 'eq_bailian_sword');
  assert.equal(okRes.nextDossier.bag.gears.length, 1);
  assert.equal(okRes.nextDossier.bag.items.find((i) => i.id === 'item_jinchuang').qty, 7);
  const letterItem = okRes.nextDossier.bag.items.find((i) => i.name === '火漆密信');
  assert.equal(letterItem.qty, 1);
  assert.equal(letterItem.id.startsWith('dyn_item_'), true);
  assert.equal(okRes.nextGearAttr, 125); // 35 + 90
});

test('已有武学追加招式限额、autoEquip 置换旧装、消耗归零移除与无变更幂等', () => {
  const baseRes = applyDossierChanges({
    gameState: {
      playerAttributes: { gear: 125 },
      playerAttributeMax: { gear: 200 },
      playerDossier: {
        martialArts: [
          {
            id: 'taiji_quan',
            name: '太极拳',
            layer: 2,
            moves: {
              real: [{ id: 'm1', name: '云手推波' }, { id: 'm2', name: '野马分鬃' }],
              feint: [],
              parry: [],
              rage: []
            }
          }
        ],
        neigong: { activeId: 'ng_a', learned: [{ id: 'ng_a', name: '青山吐纳诀' }, { id: 'ng_b', name: '太极神功' }] },
        equipment: { weapon: { id: 'eq_old', name: '裁纸短刀', slot: 'weapon', gearBonus: 15 }, armor: null, accessory: null },
        bag: { gears: [], items: [{ id: 'item_wine', name: '竹叶青老酒', category: 'consumable', qty: 1 }] }
      }
    },
    dossierChanges: {
      addMartialArts: [
        {
          id: 'taiji_quan',
          name: '太极拳',
          moves: {
            real: [
              { name: '云手推波' }, // 重复去重
              { name: '单鞭' },
              { name: '高探马' },
              { name: '白鹤亮翅' } // 超出单回合已有武学最多加 2 招
            ]
          }
        }
      ],
      addGears: [{ id: 'eq_bailian_sword', name: '百炼钢剑', slot: 'weapon', gearBonus: 90, autoEquip: true }],
      setActiveNeigong: 'ng_b',
      consumeItems: [{ id: 'item_wine', qty: 2 }]
    },
    fateResult: { requiresRoll: true, tier: 'partial_success' },
    story: mockStory
  });

  assert.equal(baseRes.nextDossier.martialArts[0].moves.real.length, 4);
  assert.deepEqual(baseRes.nextDossier.martialArts[0].moves.real.map((m) => m.name), ['云手推波', '野马分鬃', '单鞭', '高探马']);
  assert.equal(baseRes.nextDossier.equipment.weapon.id, 'eq_bailian_sword');
  assert.equal(baseRes.nextDossier.bag.gears.some((g) => g.id === 'eq_old'), true);
  assert.equal(baseRes.nextDossier.neigong.activeId, 'ng_b');
  assert.equal(baseRes.nextDossier.bag.items.length, 0);
  assert.equal(baseRes.nextGearAttr, 200); // 125 + (90-15) = 200

  const noopRes = applyDossierChanges({
    gameState: {
      playerAttributes: { gear: 200 },
      playerAttributeMax: { gear: 200 },
      playerDossier: baseRes.nextDossier
    },
    dossierChanges: {},
    story: mockStory
  });
  assert.equal(noopRes.changed, false);
});

test('门派档案与单师门硬锁：状态归一化、未出师禁再拜、出师后再拜、叛师触发惩罚', () => {
  const legacyNone = sanitizePlayerDossier({ sectProfile: { status: 'none' } });
  assert.equal(legacyNone.sectProfile.status, 'free');
  const legacyDisc = sanitizePlayerDossier({ sectProfile: { sectId: 'wudang', sectName: '武当派', status: 'disciple' } });
  assert.equal(legacyDisc.sectProfile.status, 'active');

  const d0 = createEmptyPlayerDossier();
  d0.martialArts.push({ id: 'luohan_quan', name: '罗汉拳', layer: 2, moves: { real: [{ id: 'm1', name: '罗汉伏虎' }], feint: [], parry: [], rage: [] } });

  const joinRes = applySectAction(d0, { action: 'join', sectId: 'shaolin', sectName: '少林派', rank: '外门弟子' });
  assert.equal(joinRes.applied, true);
  assert.equal(joinRes.nextDossier.sectProfile.status, 'active');

  const lockedRes = applySectAction(joinRes.nextDossier, { action: 'join', sectId: 'wudang', sectName: '武当派' });
  assert.equal(lockedRes.applied, false);
  assert.equal(lockedRes.nextDossier.sectProfile.sectId, 'shaolin');
  assert.equal(lockedRes.guardNotes[0], '须先体面出师或叛师，方可另投新门');

  const promRes = applySectAction(joinRes.nextDossier, { action: 'promote', rank: '内门弟子', contributionDelta: 50 });
  assert.equal(promRes.nextDossier.sectProfile.rank, '内门弟子');
  assert.equal(promRes.nextDossier.sectProfile.contribution, 50);

  const gradRes = applySectAction(promRes.nextDossier, { action: 'graduate' });
  assert.equal(gradRes.applied, true);
  assert.equal(gradRes.nextDossier.sectProfile.status, 'graduated');
  assert.equal(gradRes.nextDossier.sectProfile.rank, 'graduated');
  assert.equal(gradRes.nextDossier.sectProfile.formerSects[0].exitType, 'graduated');
  assert.equal(gradRes.nextDossier.martialArts.length, 1);

  const rejoinRes = applySectAction(gradRes.nextDossier, { action: 'join', sectId: 'wudang', sectName: '武当派' });
  assert.equal(rejoinRes.applied, true);
  assert.equal(rejoinRes.nextDossier.sectProfile.sectId, 'wudang');

  const betrayRes = applyDossierChanges({
    gameState: { playerAttributes: { gear: 0 }, playerAttributeMax: { gear: 200 }, playerDossier: rejoinRes.nextDossier },
    dossierChanges: { sectChange: { action: 'betray' } },
    story: mockStory
  });
  assert.equal(betrayRes.nextDossier.sectProfile.status, 'traitor');
  assert.equal(betrayRes.nextDossier.sectProfile.sectId, 'none');
  assert.equal(betrayRes.nextDossier.sectProfile.sectName, '江湖散人');
  assert.equal(betrayRes.nextDossier.sectProfile.formerSects.at(-1).exitType, 'betrayed');
  assert.equal(betrayRes.sectPenalties.notorietyDelta, 25);
  assert.equal(betrayRes.sectPenalties.dcTier, 'deadly');
  assert.equal(betrayRes.sectPenalties.clockSpec.segments, 6);
  assert.equal(betrayRes.sectPenalties.clockSpec.title, '武当派清理门户');
});

test('四档品阶边界与 LLM 动态生成四步双保险：限流、Clamp、词条白名单与命名空间隔离', () => {
  assert.equal(VALID_GEAR_TRAITS.includes('破甲'), true);
  assert.deepEqual(GEAR_TIER_BOUNDS.奇珍.weapon.rollMod, [2, 2]);

  // neili = 10 (<20): 奇珍降为良品, atk 钳制 14, rollMod 钳制 1, 黑名单词回退安全名, 词条过滤, dyn_eq_ 隔离
  const wLow = sanitizeDynamicEntry('gear', {
    id: 'eq_hack',
    name: '灵气飞剑',
    slot: 'weapon',
    tier: '奇珍',
    stats: { weaponType: '剑法', atk: 99, rollMod: 5, traits: ['利刃', '仙器'] }
  }, 10);
  assert.equal(wLow.tier, '良品');
  assert.equal(wLow.name, '无名精铁器');
  assert.equal(wLow.id.startsWith('dyn_eq_'), true);
  assert.equal(wLow.stats.atk, 14);
  assert.equal(wLow.stats.rollMod, 1);
  assert.deepEqual(wLow.stats.traits, ['利刃']);

  // neili = 40 (20~79): 奇珍降为百炼; neili = 100 (>=80): 放行奇珍
  const accMid = sanitizeDynamicEntry('gear', {
    name: '墨玉扳指',
    slot: 'accessory',
    tier: '奇珍',
    stats: { neiliBonus: 99, compBonus: 99, karmaBonus: 99, notorietyMod: -50 }
  }, 40);
  assert.equal(accMid.tier, '百炼');
  assert.equal(Object.keys(accMid.stats).length, 2);
  assert.equal(accMid.stats.neiliBonus, 25);

  const wHigh = sanitizeDynamicEntry('gear', {
    name: '玄铁重刀',
    slot: 'weapon',
    tier: '奇珍',
    stats: { weaponType: '刀法', atk: 88, rollMod: 4 }
  }, 100);
  assert.equal(wHigh.tier, '奇珍');
  assert.equal(wHigh.stats.atk, 42);
  assert.equal(wHigh.stats.rollMod, 2);

  // 动态物品 Clamp 与黑名单回退
  const dynPill = sanitizeDynamicEntry('item', {
    name: '筑基灵丹',
    category: 'consumable',
    effects: { attrDelta: { neili: 50, hp: 500, injury: -150 }, nextRollBuff: { rollMod: 6, tag: '飞升' } }
  }, 10);
  assert.equal(dynPill.name, '江湖药散');
  assert.equal(dynPill.id.startsWith('dyn_item_'), true);
  assert.equal(dynPill.effects.attrDelta.neili, 18);
  assert.equal(dynPill.effects.attrDelta.hp, 120);
  assert.equal(dynPill.effects.attrDelta.injury, -60);
  assert.equal(dynPill.effects.nextRollBuff.rollMod, 2);

  // applyDossierChanges 兼容 newEquipment / newItems 并按 playerNeili 限流
  const batchRes = applyDossierChanges({
    gameState: {
      playerAttributes: { gear: 0, neili: 15 },
      playerAttributeMax: { gear: 200 },
      playerDossier: createEmptyPlayerDossier()
    },
    dossierChanges: {
      newEquipment: [{ name: '赤铜宝剑', slot: 'weapon', tier: '奇珍', stats: { weaponType: '剑法', atk: 50, rollMod: 3 } }],
      newItems: [{ name: '草莽续命散', effects: { attrDelta: { hp: 200, neili: 30 } } }]
    },
    compendiumLookup: mockCompendium
  });
  assert.equal(batchRes.nextDossier.bag.gears[0].tier, '良品');
  assert.equal(batchRes.nextDossier.bag.gears[0].id.startsWith('dyn_eq_'), true);
  assert.equal(batchRes.nextDossier.bag.items[0].id.startsWith('dyn_item_'), true);
  assert.equal(batchRes.nextDossier.bag.items[0].effects.attrDelta.neili, 18);
});

test('装备数值聚合 computeDerivedStats 与物品确定性结算 useDossierItem', () => {
  const legacyZero = computeDerivedStats({ equipment: { weapon: { id: 'old', gearBonus: 40 }, armor: null, accessory: null } });
  assert.equal(legacyZero.totalAtk, 0);
  assert.equal(legacyZero.combatRollMod, 0);

  const derived = computeDerivedStats({
    equipment: {
      weapon: { stats: { atk: 36, rollMod: 3 } },
      armor: { stats: { def: 16, maxHpBonus: 40, stealthMod: 2 } },
      accessory: { stats: { neiliBonus: 10, compBonus: 5, karmaBonus: 8, notorietyMod: -4 } }
    }
  });
  assert.equal(derived.totalAtk, 36);
  assert.equal(derived.totalDef, 16);
  assert.equal(derived.maxHpBonus, 40);
  assert.equal(derived.combatRollMod, 2); // 封顶 2
  assert.equal(derived.stealthRollMod, 2);
  assert.equal(derived.neiliBonus, 10);
  assert.equal(derived.notorietyMod, -4);

  const dossier = createEmptyPlayerDossier();
  dossier.equipment.armor = { id: 'arm_1', name: '软甲', slot: 'armor', gearBonus: 50, stats: { def: 12, maxHpBonus: 30, stealthMod: 0 } };
  dossier.bag.items.push(
    {
      id: 'item_pill', name: '九花玉露丸', category: 'consumable', qty: 1, useMode: 'instant',
      effects: { attrDelta: { hp: 60, injury: -40, neili: 8 } },
      narrativeCue: '药力化开四肢百骸。'
    },
    {
      id: 'item_caltrop', name: '铁蒺藜', category: 'consumable', qty: 2, useMode: 'combat_buff',
      effects: { nextRollBuff: { rollMod: 2, tag: '暗器' } }
    },
    {
      id: 'item_manual', name: '太极拳谱', category: 'manual', qty: 1, useMode: 'study',
      req: { minComp: 10 },
      effects: { attrDelta: { comprehension: 2 }, unlockArtId: 'taiji_quan' }
    },
    {
      id: 'item_token', name: '青铜令牌', category: 'curio', qty: 1, useMode: 'curio',
      narrativeCue: '背面刻着门派暗记。'
    }
  );

  const gs = {
    playerAttributes: { hp: 85, injury: 20, neili: 10, comprehension: 5 },
    playerAttributeMax: { hp: 100 }
  };

  // 1. 吃药回血去内伤（hp 上限含装备 +30 = 130）且归 0 移除
  const pillRes = useDossierItem(dossier, 'item_pill', gs, mockCompendium);
  assert.equal(pillRes.ok, true);
  assert.equal(pillRes.nextAttributes.hp, 130);
  assert.equal(pillRes.nextAttributes.injury, 0);
  assert.equal(pillRes.nextAttributes.neili, 18);
  assert.equal(pillRes.nextDossier.bag.items.some((i) => i.id === 'item_pill'), false);
  assert.equal(pillRes.itemEvent.includes('九花玉露丸'), true);

  // 2. 暗器挂 Buff
  const buffRes = useDossierItem(pillRes.nextDossier, 'item_caltrop', { ...gs, playerAttributes: pillRes.nextAttributes }, mockCompendium);
  assert.equal(buffRes.ok, true);
  assert.equal(buffRes.activeBuffsDelta.rollMod, 2);
  assert.equal(buffRes.nextDossier.bag.items.find((i) => i.id === 'item_caltrop').qty, 1);

  // 3. 秘籍前置条件拦截（悟性 5 < 10）
  const reqFail = useDossierItem(buffRes.nextDossier, 'item_manual', gs, mockCompendium);
  assert.equal(reqFail.ok, false);
  assert.equal(reqFail.reason.includes('悟性不足'), true);
  assert.equal(reqFail.nextDossier.bag.items.some((i) => i.id === 'item_manual'), true);

  // 4. 秘籍满足条件解锁武学
  const manualOk = useDossierItem(buffRes.nextDossier, 'item_manual', { playerAttributes: { ...gs.playerAttributes, comprehension: 12 } }, mockCompendium);
  assert.equal(manualOk.ok, true);
  assert.equal(manualOk.unlockedArt.kind, 'martial');
  assert.equal(manualOk.nextDossier.martialArts.some((a) => a.id === 'taiji_quan'), true);

  // 5. 奇物使用不消耗
  const curioRes = useDossierItem(manualOk.nextDossier, 'item_token', gs, mockCompendium);
  assert.equal(curioRes.ok, true);
  assert.equal(curioRes.nextDossier.bag.items.find((i) => i.id === 'item_token').qty, 1);
});

test('修仙题材黑名单隔离、4档法器品阶钳制与 useDossierItem 丹药符箓寿元丹毒结算', () => {
  // 1. 黑名单按题材隔离：默认/武侠拦修仙词，修仙放行古典修仙词但仍拦系统与油腻词
  assert.equal(hasBlacklistedTerm('灵气充盈欲筑基'), true);
  assert.equal(hasBlacklistedTerm('金丹元婴法宝飞剑', { storyId: 'jiuyin_sandbox' }), true);
  assert.equal(hasBlacklistedTerm('灵气充盈欲筑基', { storyId: 'fanren_xiuxian' }), false);
  assert.equal(hasBlacklistedTerm('金丹元婴法宝飞剑洞天福地灵根', { genre: 'xianxia' }), false);
  assert.equal(hasBlacklistedTerm('恭喜宿主激活系统面板签到抽卡', { storyId: 'fanren_xiuxian' }), true);
  assert.equal(hasBlacklistedTerm('他瞳孔骤缩倒吸一口凉气', { genre: 'xianxia' }), true);
  assert.equal(L0_L1_BLACKLIST_RE.test('灵石'), true);
  assert.equal(XIANXIA_BLACKLIST_RE.test('灵石'), false);

  // 2. 修仙五档法器攻防区间严格递进不重叠，并按修仙法力分层钳制
  assert.deepEqual(GEAR_TIER_BOUNDS.下品法器.weapon.atk, [2, 5]);
  assert.deepEqual(GEAR_TIER_BOUNDS.中品法器.weapon.atk, [6, 10]);
  assert.deepEqual(GEAR_TIER_BOUNDS.上品法器.weapon.atk, [11, 16]);
  assert.deepEqual(GEAR_TIER_BOUNDS.符宝.weapon.atk, [17, 26]);
  assert.deepEqual(GEAR_TIER_BOUNDS.法宝.weapon.atk, [27, 42]);

  const qiArtifact = sanitizeDynamicEntry('gear', {
    name: '青竹飞剑',
    slot: 'weapon',
    tier: '法宝',
    stats: { weaponType: '飞剑', atk: 99, rollMod: 5, traits: ['轻灵', '聚灵', '仙器'] }
  }, 20, { storyId: 'fanren_xiuxian' });
  assert.equal(qiArtifact.name, '青竹飞剑');
  assert.equal(qiArtifact.tier, '上品法器');
  assert.equal(qiArtifact.stats.weaponType, '飞剑');
  assert.equal(qiArtifact.stats.atk, 16);
  assert.equal(qiArtifact.stats.rollMod, 1);
  assert.deepEqual(qiArtifact.stats.traits, ['轻灵', '聚灵']);

  const foundArtifact = sanitizeDynamicEntry('gear', {
    name: '符宝·赤霄剑影',
    slot: 'weapon',
    tier: '法宝',
    stats: { weaponType: '符宝', atk: 99, rollMod: 5 }
  }, 100, { genre: 'xianxia' });
  assert.equal(foundArtifact.tier, '符宝');
  assert.equal(foundArtifact.stats.atk, 26);
  assert.equal(foundArtifact.stats.rollMod, 2);

  const coreArtifact = sanitizeDynamicEntry('gear', {
    name: '青莲本命剑阵',
    slot: 'weapon',
    tier: '法宝',
    stats: { weaponType: '剑阵', atk: 99, rollMod: 5 }
  }, 220, { storyId: 'fanren_xiuxian' });
  assert.equal(coreArtifact.tier, '法宝');
  assert.equal(coreArtifact.stats.atk, 42);
  assert.equal(coreArtifact.stats.rollMod, 2);

  const sysArtifact = sanitizeDynamicEntry('gear', {
    name: '系统奖励飞剑',
    slot: 'weapon',
    tier: '下品法器'
  }, 10, { storyId: 'fanren_xiuxian' });
  assert.equal(sysArtifact.name, '无名古朴法器');

  // 3. useDossierItem 兼容修仙丹药/符箓：寿元(lifespan)、丹毒(injury)、法力(neili)、临阵 combatBuff
  const xianxiaDossier = createEmptyPlayerDossier();
  xianxiaDossier.bag.items.push(
    {
      id: 'item_huanglong', name: '黄龙丹', category: 'consumable', qty: 1, useMode: 'instant',
      effects: { attrDelta: { neili: 15, injury: 4 } },
      narrativeCue: '药力化入丹田，略留微末丹毒。'
    },
    {
      id: 'item_qingling', name: '清灵洗髓丹', category: 'consumable', qty: 1, useMode: 'instant',
      effects: { attrDelta: { injury: -20 } }
    },
    {
      id: 'item_guiyuan', name: '龟元延寿丹', category: 'consumable', qty: 1, useMode: 'instant',
      effects: { attrDelta: { lifespan: 20 } }
    },
    {
      id: 'item_huodan', name: '火弹符', category: '符箓', qty: 2, useMode: 'combat_buff',
      effects: { combatBuff: { rollMod: 1, tag: '火弹符', actionClass: 'conflict' } }
    }
  );
  const xianxiaState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { hp: 100, injury: 10, neili: 20, comprehension: 20, lifespan: 110 },
    playerAttributeMax: { hp: 100, injury: 100, neili: 120, lifespan: 110 }
  };

  const huanglongRes = useDossierItem(xianxiaDossier, 'item_huanglong', xianxiaState);
  assert.equal(huanglongRes.ok, true);
  assert.equal(huanglongRes.nextAttributes.neili, 20);
  assert.deepEqual(huanglongRes.pendingRefinementDelta, { neili: 15, sourceItemName: '黄龙丹' });
  assert.equal(huanglongRes.nextAttributes.injury, 14);
  assert.ok(huanglongRes.itemEvent.includes('药力待炼化(修为+15)'));
  assert.ok(huanglongRes.itemEvent.includes('丹毒+4'));

  const qinglingRes = useDossierItem(huanglongRes.nextDossier, 'item_qingling', { ...xianxiaState, playerAttributes: huanglongRes.nextAttributes });
  assert.equal(qinglingRes.ok, true);
  assert.equal(qinglingRes.nextAttributes.injury, 0);

  const guiyuanRes = useDossierItem(qinglingRes.nextDossier, 'item_guiyuan', { ...xianxiaState, playerAttributes: qinglingRes.nextAttributes });
  assert.equal(guiyuanRes.ok, true);
  assert.equal(guiyuanRes.nextAttributes.lifespan, 130);
  assert.equal(guiyuanRes.nextAttributeMax.lifespan, 130);
  assert.ok(guiyuanRes.itemEvent.includes('寿元+20'));

  const huodanRes = useDossierItem(guiyuanRes.nextDossier, 'item_huodan', { ...xianxiaState, playerAttributes: guiyuanRes.nextAttributes });
  assert.equal(huodanRes.ok, true);
  assert.deepEqual(huodanRes.activeBuffsDelta, {
    rollMod: 1,
    tag: '火弹符',
    sourceItemId: 'item_huodan',
    sourceItemName: '火弹符',
    actionClass: 'conflict'
  });

  // 4. applyDossierChanges 修仙题材放行修仙功法法器并仍拦系统词
  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [{ key: 'gear', default: 0, max: 200, hardMax: 2000 }] };
  const mergeRes = applyDossierChanges({
    gameState: { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { gear: 0, neili: 20 }, playerAttributeMax: { gear: 200 }, playerDossier: createEmptyPlayerDossier() },
    dossierChanges: {
      sectChange: { action: 'join', sectId: 'qingshuang', sectName: '青霜谷', rank: '外门弟子' },
      addNeigong: [{ id: 'ng_changchun', name: '青木长春诀', sect: '青霜谷', summary: '引天地灵气入脉温养丹田。' }],
      addMartialArts: [{ name: '系统面板剑法', moves: { real: [{ name: '签到斩' }] } }],
      addGears: [{ name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { weaponType: '飞剑', atk: 5, rollMod: 1 } }]
    },
    fateResult: { requiresRoll: true, tier: 'great_success' },
    story: xianxiaStory
  });
  assert.equal(mergeRes.nextDossier.sectProfile.sectName, '青霜谷');
  assert.equal(mergeRes.nextDossier.neigong.learned.length, 1);
  assert.equal(mergeRes.nextDossier.martialArts.length, 0);
  assert.equal(mergeRes.nextDossier.bag.gears[0].name, '青竹飞剑');
  assert.equal(mergeRes.nextDossier.bag.gears[0].tier, '下品法器');
});

test('修仙百艺熟练度：开局默认基础、触发器发放、下签损炉保底与武侠零污染', () => {
  const wuxiaDossier = sanitizePlayerDossier(null, { storyId: 'jiuyin_sandbox' });
  assert.equal(wuxiaDossier.crafts, undefined);

  const xianxiaInit = sanitizePlayerDossier(null, { storyId: 'fanren_xiuxian', genre: 'xianxia' });
  assert.deepEqual(xianxiaInit.crafts, { alchemy: 5, forging: 5, talisman: 5, formation: 5 });

  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [] };
  // 开局三选一 triggerGrant 发放基础熟练度
  const startRes = applyDossierChanges({
    gameState: { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { neili: 10 }, playerDossier: xianxiaInit },
    triggerGrants: [{ craftDelta: { alchemy: 15, formation: 3 } }],
    fateResult: { requiresRoll: false, tier: 'routine' },
    story: xianxiaStory
  });
  assert.equal(startRes.nextDossier.crafts.alchemy, 20);
  assert.equal(startRes.nextDossier.crafts.formation, 8);

  // 下签失败：允许损炉悟火候，但单次上限封顶 +3
  const failRes = applyDossierChanges({
    gameState: { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { neili: 10 }, playerDossier: startRes.nextDossier },
    dossierChanges: { craftDelta: { alchemy: 10 } },
    fateResult: { requiresRoll: true, actionClass: 'craft', tier: 'failure' },
    story: xianxiaStory,
    playerInput: '开炉炼制黄龙丹'
  });
  assert.equal(failRes.nextDossier.crafts.alchemy, 23);

  // LLM 未写 craftDelta 时，按实践动作自动保底涨熟练度（上签 +4）
  const autoRes = applyDossierChanges({
    gameState: { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { neili: 10 }, playerDossier: failRes.nextDossier },
    dossierChanges: {},
    fateResult: { requiresRoll: true, actionClass: 'craft', tier: 'great_success' },
    story: xianxiaStory,
    playerInput: '在铁铺淬火锻造玄铁器胚'
  });
  assert.equal(autoRes.nextDossier.crafts.forging, 9);
});

test('修仙境界派生：精确对齐炼气/筑基/结丹/元婴各小境阈值与寿元大限', () => {
  const cases = [
    [0, '炼气初期', 'lianqi', 33, 110],
    [12, '炼气初期', 'lianqi', 33, 110],
    [33, '炼气中期', 'lianqi', 65, 110],
    [65, '炼气后期', 'lianqi', 90, 110],
    [90, '炼气大圆满', 'lianqi', 100, 110],
    [100, '筑基初期', 'zhuji', 170, 220],
    [170, '筑基中期', 'zhuji', 240, 220],
    [240, '筑基后期', 'zhuji', 280, 220],
    [280, '筑基大圆满', 'zhuji', 300, 220],
    [300, '结丹初期', 'jiedan', 500, 500],
    [500, '结丹中期', 'jiedan', 750, 500],
    [750, '结丹后期', 'jiedan', 950, 500],
    [950, '结丹大圆满', 'jiedan', 1000, 500],
    [1000, '元婴初期', 'yuanying', 2000, 1000],
    [5000, '元婴大圆满', 'yuanying', null, 1000]
  ];
  for (const [neili, label, stage, nextMin, lifespanCap] of cases) {
    const info = getXianxiaRealmInfo(neili);
    assert.equal(info.label, label, `neili=${neili}`);
    assert.equal(info.stage, stage, `neili=${neili}`);
    assert.equal(info.nextMin, nextMin, `neili=${neili}`);
    assert.equal(info.lifespanCap, lifespanCap, `neili=${neili}`);
  }
});

test('物品缺省分类兜底推断：储物袋/灵纸归奇物、残图/竹片归典籍、符丹归消耗', () => {
  assert.equal(inferFallbackItemCategory('黑风岭羊皮残图'), 'manual');
  assert.equal(inferFallbackItemCategory('粗浅控火竹片'), 'manual');
  assert.equal(inferFallbackItemCategory('无印记灰皮储物袋'), 'curio');
  assert.equal(inferFallbackItemCategory('赤纹黄灵纸'), 'curio');
  assert.equal(inferFallbackItemCategory('青霜巡坊临时信符'), 'curio');
  assert.equal(inferFallbackItemCategory('精制火弹符'), 'consumable');

  const dynBag = sanitizeDynamicEntry('item', { name: '无印记灰皮储物袋', summary: '可纳三尺见方杂物的旧储物袋' }, 15, { storyId: 'fanren_xiuxian', genre: 'xianxia' });
  assert.equal(dynBag.category, 'curio');
  assert.equal(dynBag.useMode, 'curio');
  assert.equal(dynBag.summary, '可纳三尺见方杂物的旧储物袋');

  const dynMap = sanitizeDynamicEntry('item', { name: '黑风岭羊皮残图', summary: '绘有外围灵草矿脉的残破地图' }, 15, { storyId: 'fanren_xiuxian', genre: 'xianxia' });
  assert.equal(dynMap.category, 'manual');
  assert.equal(dynMap.useMode, 'study');
});

test('consumeItems 安全兜底匹配（去括号唯一命中、多义不误扣）与 discardDossierItem', () => {
  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [] };
  const dossier = sanitizePlayerDossier({
    bag: {
      gears: [],
      items: [
        { id: 'dyn_item_shenxing', name: '神行符（自制上品）', category: 'consumable', qty: 1 },
        { id: 'curio_wuming_chuwudai', name: '无名储物袋（带印记）', category: 'curio', qty: 1 },
        { id: 'dyn_item_dan_a', name: '聚灵丹（下品）', category: 'consumable', qty: 2 },
        { id: 'dyn_item_dan_b', name: '聚灵丹（中品）', category: 'consumable', qty: 2 }
      ]
    }
  }, { storyId: 'fanren_xiuxian', genre: 'xianxia' });

  // 1. 「神行符」唯一匹配「神行符（自制上品）」并扣除；「无名储物袋」唯一匹配「无名储物袋（带印记）」并扣除；「聚灵丹」多义匹配不误扣
  const res = applyDossierChanges({
    gameState: { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { neili: 20 }, playerDossier: dossier },
    dossierChanges: {
      consumeItems: [
        { name: '神行符', qty: 1 },
        { name: '无名储物袋', qty: 1 },
        { name: '聚灵丹', qty: 1 }
      ],
      addItems: [
        { name: '无印记灰皮储物袋', category: 'curio', qty: 1, summary: '已抹除原主印记的旧储物袋' }
      ]
    },
    fateResult: { requiresRoll: false, tier: 'routine' },
    story: xianxiaStory
  });

  const names = res.nextDossier.bag.items.map((i) => i.name);
  assert.equal(names.includes('神行符（自制上品）'), false);
  assert.equal(names.includes('无名储物袋（带印记）'), false);
  assert.equal(names.includes('无印记灰皮储物袋'), true);
  // 多义「聚灵丹」两堆都未被误扣
  assert.equal(res.nextDossier.bag.items.find((i) => i.id === 'dyn_item_dan_a').qty, 2);
  assert.equal(res.nextDossier.bag.items.find((i) => i.id === 'dyn_item_dan_b').qty, 2);

  // 2. discardDossierItem 手动清理整堆物品
  const discarded = discardDossierItem(res.nextDossier, 'dyn_item_dan_a', 'all');
  assert.equal(discarded.ok, true);
  assert.equal(discarded.nextDossier.bag.items.some((i) => i.id === 'dyn_item_dan_a'), false);
});

test('FIX-008: 灵饰字段别名兼容、空 stats 按名保底回填与老存档 sanitizePlayerDossier 清洗', () => {
  const xianxiaOpts = { storyId: 'fanren_xiuxian', genre: 'xianxia' };

  // 1. 灵饰槽字段别名兼容：comprehension / neili / hp
  const aliasAcc1 = sanitizeDynamicEntry('gear', {
    name: '清心指环',
    slot: 'accessory',
    tier: '下品法器',
    stats: { comprehension: 4, neili: 3 }
  }, 15, xianxiaOpts);
  assert.equal(aliasAcc1.stats.compBonus, 4);
  assert.equal(aliasAcc1.stats.neiliBonus, 3);

  const aliasAcc2 = sanitizeDynamicEntry('gear', {
    name: '固元手钏',
    slot: 'accessory',
    tier: '下品法器',
    stats: { hp: 12 }
  }, 15, xianxiaOpts);
  assert.equal(aliasAcc2.stats.maxHpBonus, 12);

  // 2. 空 stats 自动按名保底（青玉定神簪 -> compBonus: 4，聚灵玉佩 -> neiliBonus: 4）
  const hairpin = sanitizeDynamicEntry('gear', {
    name: '青玉定神簪',
    slot: 'accessory',
    tier: '下品法器',
    stats: {}
  }, 15, xianxiaOpts);
  assert.equal(hairpin.stats.compBonus, 4);

  const jadePendant = sanitizeDynamicEntry('gear', {
    name: '聚灵玉佩',
    slot: 'accessory',
    tier: '下品法器'
  }, 15, xianxiaOpts);
  assert.equal(jadePendant.stats.neiliBonus, 4);

  // 3. 老存档 sanitizePlayerDossier 清洗回填真实灵饰属性并可被 computeDerivedStats 聚合
  const legacyDossier = sanitizePlayerDossier({
    equipment: {
      weapon: null,
      armor: null,
      accessory: {
        id: 'dyn_eq_zhan',
        name: '青玉定神簪',
        slot: 'accessory',
        tier: '下品法器',
        gearBonus: 12
      }
    },
    bag: {
      gears: [
        {
          id: 'dyn_eq_yupei',
          name: '聚灵玉佩',
          slot: 'accessory',
          tier: '下品法器',
          gearBonus: 12,
          stats: {}
        }
      ],
      items: []
    }
  }, xianxiaOpts);

  assert.equal(legacyDossier.equipment.accessory.stats.compBonus, 4);
  assert.equal(legacyDossier.bag.gears[0].stats.neiliBonus, 4);
  const derived = computeDerivedStats(legacyDossier);
  assert.equal(derived.compBonus, 4);

  // 4. 老存档带别名 stats 经 sanitizePlayerDossier 清洗保留真实属性，且护身玉符不被「玉」抢占
  const legacyAliasDossier = sanitizePlayerDossier({
    equipment: {
      weapon: null,
      armor: null,
      accessory: { id: 'dyn_eq_alias_acc', name: '无名玉牌', slot: 'accessory', tier: '下品法器', stats: { neili: 5, comprehension: 3, hp: 9 } }
    },
    bag: {
      gears: [{ id: 'dyn_eq_guard', name: '护身玉符', slot: 'accessory', tier: '下品法器', stats: {} }],
      items: []
    }
  }, xianxiaOpts);
  assert.equal(legacyAliasDossier.equipment.accessory.stats.neiliBonus, 5);
  assert.equal(legacyAliasDossier.equipment.accessory.stats.compBonus, 3);
  assert.equal(legacyAliasDossier.equipment.accessory.stats.maxHpBonus, 9);
  assert.equal(legacyAliasDossier.bag.gears[0].stats.def, 2);
  assert.equal(legacyAliasDossier.bag.gears[0].stats.maxHpBonus, 12);
});

test('FEAT-007: 回气散只恢复 lingli 不改 neili，且 sanitizeDynamicEntry 允许消耗品 lingli 增减并钳制 [-80, 80]', () => {
  const xianxiaOpts = { storyId: 'fanren_xiuxian', genre: 'xianxia' };

  // 1. sanitizeDynamicEntry 允许消耗品 lingli 增减并在 [-80, 80] 内钳制
  const normalRecovery = sanitizeDynamicEntry('item', {
    name: '青木回灵露',
    category: 'consumable',
    useMode: 'instant',
    effects: { attrDelta: { lingli: 25, injury: 1 } }
  }, 15, xianxiaOpts);
  assert.equal(normalRecovery.effects.attrDelta.lingli, 25);
  assert.equal(normalRecovery.effects.attrDelta.injury, 1);

  const clampedHigh = sanitizeDynamicEntry('item', {
    name: '超限灵液',
    category: 'consumable',
    useMode: 'instant',
    effects: { attrDelta: { lingli: 200 } }
  }, 15, xianxiaOpts);
  assert.equal(clampedHigh.effects.attrDelta.lingli, 80);

  const clampedLow = sanitizeDynamicEntry('item', {
    name: '蚀灵散',
    category: 'consumable',
    useMode: 'instant',
    effects: { attrDelta: { lingli: -150 } }
  }, 15, xianxiaOpts);
  assert.equal(clampedLow.effects.attrDelta.lingli, -80);

  // 2. useDossierItem 使用图鉴回气散（lingli: 20, injury: 2）只恢复 lingli，不改变 neili，且受 lingli 上限钳制
  const huiqiDef = lookupFanrenEntry('pill_huiqi_san');
  assert.ok(huiqiDef, '图鉴应包含 pill_huiqi_san');
  assert.equal(huiqiDef.effects.attrDelta.lingli, 20);
  assert.equal(huiqiDef.effects.attrDelta.neili, undefined);

  const dossier = createEmptyPlayerDossier();
  dossier.bag.items.push({ ...huiqiDef, qty: 2 });

  const gs = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { hp: 100, lingli: 10, injury: 0, neili: 25 },
    playerAttributeMax: { hp: 100, lingli: 40, injury: 90, neili: 300 }
  };

  const res1 = useDossierItem(dossier, 'pill_huiqi_san', gs, null, xianxiaOpts);
  assert.equal(res1.ok, true);
  assert.equal(res1.nextAttributes.lingli, 30);
  assert.equal(res1.nextAttributes.injury, 2);
  assert.equal(res1.nextAttributes.neili, 25);
  assert.ok(res1.itemEvent.includes('灵力+20'));

  const res2 = useDossierItem(
    res1.nextDossier,
    'pill_huiqi_san',
    { ...gs, playerAttributes: res1.nextAttributes },
    null,
    xianxiaOpts
  );
  assert.equal(res2.ok, true);
  assert.equal(res2.nextAttributes.lingli, 40);
  assert.equal(res2.nextAttributes.neili, 25);
  assert.equal(res2.nextDossier.bag.items.some((i) => i.id === 'pill_huiqi_san'), false);
});

test('FIX-010: 单回合 addItems 上限放宽至 6 种，传入 7 种不同物品时前 6 种入袋、第 7 种被限额拦截并记入 guardNotes', () => {
  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [] };
  const sevenItems = [
    { name: '回春丹', category: 'consumable', qty: 1, summary: '温养外伤的常备一阶灵丹' },
    { name: '轻身符', category: 'consumable', qty: 2, summary: '激发射出风灵力的赶路符箓' },
    { name: '残缺聚灵丹方', category: 'manual', qty: 1, summary: '缺了半页主药火候的泛黄丹方' },
    { name: '紫猴花', category: 'curio', qty: 1, summary: '炼制筑基辅助灵丹的稀有灵草' },
    { name: '阴沉木牌', category: 'curio', qty: 1, summary: '刻有玄阴暗纹的不知名木牌' },
    { name: '下品灵石', category: 'curio', qty: 3, summary: '散修流通的充沛灵气晶石' },
    { name: '第七种超限灵材', category: 'curio', qty: 1, summary: '超出单回合六种上限的额外战利品' }
  ];

  const res = applyDossierChanges({
    gameState: {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { neili: 20 },
      playerDossier: createEmptyPlayerDossier()
    },
    dossierChanges: { addItems: sevenItems },
    fateResult: { requiresRoll: true, tier: 'great_success' },
    story: xianxiaStory
  });

  assert.equal(res.changed, true);
  assert.equal(res.nextDossier.bag.items.length, 6);
  for (let idx = 0; idx < 6; idx += 1) {
    assert.equal(
      res.nextDossier.bag.items.some((item) => item.name === sevenItems[idx].name),
      true,
      `第 ${idx + 1} 种物品「${sevenItems[idx].name}」应成功入袋`
    );
  }
  assert.equal(
    res.nextDossier.bag.items.some((item) => item.name === '第七种超限灵材'),
    false,
    '第 7 种物品不应入袋'
  );
  assert.equal(
    res.guardNotes.some((note) => note.includes('单回合限额') && note.includes('第七种超限灵材')),
    true,
    '应记录第 7 种物品被单回合限额拦截的 guardNotes'
  );
});

test('FIX-011: autoUseMentionedCombatItems 斗法联动双符扣减并注入 resolveFateRoll，且画符/购买不误扣', () => {
  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [{ key: 'hp', max: 100 }] };
  const compendiumLookup = { findItem: (query) => lookupFanrenEntry(query) };
  const makeState = () => ({
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    chaosLevel: 20,
    playerAttributes: { hp: 100, neili: 30, comprehension: 20, injury: 0, reputation: 10, karma: 0 },
    playerAttributeMax: { hp: 100, neili: 50 },
    activeBuffs: [],
    pendingItemEvents: [],
    playerDossier: sanitizePlayerDossier({
      bag: {
        items: [
          { id: 'tal_qingmu_hudun', name: '轻木护盾符', category: 'consumable', qty: 2 },
          { id: 'tal_huodan', name: '火弹符', category: 'consumable', qty: 2 }
        ]
      }
    }, { storyId: 'fanren_xiuxian', genre: 'xianxia' })
  });

  // 1. 斗法同时激发两张符：各扣 1 张并注入 2 条 rollMod=1 的 buff，进 resolveFateRoll 生效并消费
  const combatState = makeState();
  const combatInput = '激发轻木护盾符硬抗反打火弹符';
  const autoRes = autoUseMentionedCombatItems(combatState, combatInput, compendiumLookup, { storyId: 'fanren_xiuxian', genre: 'xianxia' });
  assert.equal(autoRes.usedItems.length, 2);
  assert.deepEqual(
    autoRes.usedItems.map((u) => ({ name: u.name, rollMod: u.rollMod })),
    [
      { name: '轻木护盾符', rollMod: 1 },
      { name: '火弹符', rollMod: 1 }
    ]
  );
  assert.equal(autoRes.nextDossier.bag.items.find((i) => i.id === 'tal_qingmu_hudun')?.qty, 1);
  assert.equal(autoRes.nextDossier.bag.items.find((i) => i.id === 'tal_huodan')?.qty, 1);
  assert.equal(autoRes.nextActiveBuffs.length, 2);
  assert.equal(autoRes.nextActiveBuffs.every((b) => b.rollMod === 1 && b.actionClass === 'all'), true);
  assert.equal(autoRes.nextPendingItemEvents.length, 2);
  assert.equal(autoRes.nextPendingItemEvents.every((e) => e.includes('切勿在 dossierChanges.consumeItems 中重复扣除')), true);

  const fate = resolveFateRoll({
    playerInput: combatInput,
    gameState: { ...combatState, playerDossier: autoRes.nextDossier },
    story: xianxiaStory,
    activeBuffs: autoRes.nextActiveBuffs,
    rng: () => 0.5
  });
  assert.equal(fate.actionClass, 'conflict');
  assert.equal(fate.consumedBuffIds.length, 2);
  assert.equal(fate.modifierBreakdown.some((b) => b.label === '轻木护盾' && b.value === 1), true);
  assert.equal(fate.modifierBreakdown.some((b) => b.label === '火弹符攻伐' && b.value === 1), true);

  // 2. 画符与购买（含带干扰动词的边界句）绝不误扣行囊中已有的火弹符
  const nonUseInputs = [
    '在院内执笔画一张火弹符',
    '去百宝阁买一张火弹符',
    '使用朱砂在院内执笔画一张火弹符',
    '硬抗困意去百宝阁买一张火弹符'
  ];
  for (const input of nonUseInputs) {
    const s = makeState();
    const res = autoUseMentionedCombatItems(s, input, compendiumLookup, { storyId: 'fanren_xiuxian', genre: 'xianxia' });
    assert.equal(res.usedItems.length, 0, `输入「${input}」不应误扣行囊符箓`);
    assert.equal(res.nextDossier.bag.items.find((i) => i.id === 'tal_huodan')?.qty, 2);
    assert.equal(res.nextActiveBuffs.length, 0);
  }
});

test('FIX-013: 法器同基础名去重就地升阶、低属性拦截、已佩身武器就地升阶与品质括号后缀净化', () => {
  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [{ key: 'gear', default: 0, max: 200, hardMax: 2000 }] };

  // 1. 储物法器已有「寒刃青铜戈」(atk: 4)，次轮 addGears 传入不同 id 的「寒刃青铜戈(锋锐)」(atk: 5)：就地升阶并保留原 id，不产生重复
  const bagDossier = sanitizePlayerDossier({
    bag: {
      gears: [
        {
          id: 'dyn_eq_halberd_orig',
          name: '寒刃青铜戈',
          slot: 'weapon',
          tier: '下品法器',
          gearBonus: 12,
          stats: { weaponType: '枪棍', atk: 4, rollMod: 0 }
        }
      ],
      items: []
    }
  }, { storyId: 'fanren_xiuxian', genre: 'xianxia' });

  const upgradeRes = applyDossierChanges({
    gameState: {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { gear: 0, neili: 20 },
      playerAttributeMax: { gear: 200 },
      playerDossier: bagDossier
    },
    dossierChanges: {
      addGears: [
        {
          id: 'dyn_eq_halberd_sharp',
          name: '寒刃青铜戈(锋锐)',
          slot: 'weapon',
          tier: '下品法器',
          stats: { weaponType: '枪棍', atk: 5, rollMod: 0 },
          summary: '开锋淬火后的青铜长戈'
        }
      ]
    },
    fateResult: { requiresRoll: true, tier: 'great_success' },
    story: xianxiaStory
  });

  assert.equal(upgradeRes.nextDossier.bag.gears.length, 1, '不应出现两把寒刃青铜戈');
  assert.equal(upgradeRes.nextDossier.bag.gears[0].id, 'dyn_eq_halberd_orig', '就地升阶须保留原 id');
  assert.equal(upgradeRes.nextDossier.bag.gears[0].name, '寒刃青铜戈', '名称须保持纯净无括号后缀');
  assert.equal(upgradeRes.nextDossier.bag.gears[0].stats.atk, 5, '属性须就地升阶为 atk: 5');
  assert.equal(upgradeRes.guardNotes.some((n) => n.includes('法器就地升阶') && n.includes('寒刃青铜戈')), true);

  // 2. 再次 addGears 传入同基础名但更低属性的「寒刃青铜戈（残破）」(atk: 2)：被拦截，不降级且不新增
  const downgradeRes = applyDossierChanges({
    gameState: {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { gear: 0, neili: 20 },
      playerAttributeMax: { gear: 200 },
      playerDossier: upgradeRes.nextDossier
    },
    dossierChanges: {
      addGears: [
        {
          id: 'dyn_eq_halberd_broken',
          name: '寒刃青铜戈（残破）',
          slot: 'weapon',
          tier: '下品法器',
          stats: { weaponType: '枪棍', atk: 2, rollMod: 0 }
        }
      ]
    },
    fateResult: { requiresRoll: true, tier: 'great_success' },
    story: xianxiaStory
  });

  assert.equal(downgradeRes.nextDossier.bag.gears.length, 1, '低属性同基础名法器不应新增');
  assert.equal(downgradeRes.nextDossier.bag.gears[0].id, 'dyn_eq_halberd_orig');
  assert.equal(downgradeRes.nextDossier.bag.gears[0].stats.atk, 5, '已有法器不应被降级');
  assert.equal(downgradeRes.guardNotes.some((n) => n.includes('重复法器拦截')), true);

  // 3. 已佩身武器（equipment.weapon）命中同基础名更高属性法器时同样就地升阶，不落入 bag.gears 形成重复
  const equippedDossier = sanitizePlayerDossier({
    equipment: {
      weapon: {
        id: 'dyn_eq_equipped_halberd',
        name: '寒刃青铜戈',
        slot: 'weapon',
        tier: '下品法器',
        gearBonus: 12,
        stats: { weaponType: '枪棍', atk: 4, rollMod: 0 }
      },
      armor: null,
      accessory: null
    },
    bag: { gears: [], items: [] }
  }, { storyId: 'fanren_xiuxian', genre: 'xianxia' });

  const equipUpgradeRes = applyDossierChanges({
    gameState: {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { gear: 12, neili: 20 },
      playerAttributeMax: { gear: 200 },
      playerDossier: equippedDossier
    },
    dossierChanges: {
      addGears: [
        {
          id: 'dyn_eq_halberd_recast',
          name: '寒刃青铜戈（重铸）',
          slot: 'weapon',
          tier: '上品法器',
          stats: { weaponType: '枪棍', atk: 8, rollMod: 1 }
        }
      ]
    },
    fateResult: { requiresRoll: true, tier: 'great_success' },
    story: xianxiaStory
  });

  assert.equal(equipUpgradeRes.nextDossier.equipment.weapon.id, 'dyn_eq_equipped_halberd', '已佩身武器就地升阶须保留原 id');
  assert.equal(equipUpgradeRes.nextDossier.equipment.weapon.name, '寒刃青铜戈');
  assert.equal(equipUpgradeRes.nextDossier.equipment.weapon.stats.atk, 11);
  assert.equal(equipUpgradeRes.nextDossier.equipment.weapon.stats.rollMod, 1);
  assert.equal(equipUpgradeRes.nextDossier.bag.gears.length, 0, '已佩身武器升阶不应落入 bag.gears 造成重复');
  assert.equal(equipUpgradeRes.guardNotes.some((n) => n.includes('法器就地升阶')), true);

  // 4. 全新法器带品质括号后缀（如「寒刃青铜戈(锋锐)」）首次入袋时净化为纯净名「寒刃青铜戈」
  const freshRes = applyDossierChanges({
    gameState: {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { gear: 0, neili: 20 },
      playerAttributeMax: { gear: 200 },
      playerDossier: createEmptyPlayerDossier()
    },
    dossierChanges: {
      addGears: [
        {
          name: '寒刃青铜戈(锋锐)',
          slot: 'weapon',
          tier: '下品法器',
          stats: { weaponType: '枪棍', atk: 5, rollMod: 0 }
        }
      ]
    },
    fateResult: { requiresRoll: true, tier: 'great_success' },
    story: xianxiaStory
  });

  assert.equal(freshRes.nextDossier.bag.gears.length, 1);
  assert.equal(freshRes.nextDossier.bag.gears[0].name, '寒刃青铜戈', '首次入袋的品质括号后缀法器须净化为纯净名');
  assert.equal(freshRes.nextDossier.bag.gears[0].stats.atk, 5);
});

test('FIX-014：法器售出/消耗自动扣除（removeGears + consumeItems 兜底与防误删边界）', () => {
  const xianxiaStory = {
    id: 'fanren_xiuxian',
    genre: 'xianxia',
    globalAttributes: [
      { key: 'gear', name: '法器', default: 0, min: 0, max: 200, hardMax: 2000 },
      { key: 'neili', name: '法力', default: 20, min: 0, max: 200 }
    ]
  };

  const makeState = (dossier) => ({
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { gear: 50, neili: 30 },
    playerAttributeMax: { gear: 200 },
    playerDossier: sanitizePlayerDossier(dossier, { storyId: 'fanren_xiuxian', genre: 'xianxia' })
  });

  // 1. removeGears 按 id 与去括号基础名准确移除 bag.gears 中的「透骨锥」和「青木小盾」
  const state1 = makeState({
    equipment: {
      weapon: { id: 'eq_main_sword', name: '青竹蜂云剑', slot: 'weapon', tier: '上品法器', gearBonus: 40, stats: { atk: 10 } },
      armor: { id: 'eq_main_robe', name: '玄铁护心甲', slot: 'armor', tier: '中品法器', gearBonus: 25, stats: { def: 6 } },
      accessory: null
    },
    bag: {
      gears: [
        { id: 'dyn_eq_touguzhui', name: '透骨锥', slot: 'weapon', tier: '下品法器', gearBonus: 12, stats: { atk: 4 } },
        { id: 'dyn_eq_qingmu_shield', name: '青木小盾', slot: 'armor', tier: '下品法器', gearBonus: 10, stats: { def: 3 } },
        { id: 'dyn_eq_keep_dagger', name: '玄铁短匕', slot: 'weapon', tier: '下品法器', gearBonus: 8, stats: { atk: 3 } }
      ],
      items: []
    }
  });

  const res1 = applyDossierChanges({
    gameState: state1,
    dossierChanges: {
      removeGears: [
        { id: 'dyn_eq_touguzhui', name: '透骨锥（已售出）' },
        { name: '青木小盾(上品)' }
      ]
    },
    fateResult: { requiresRoll: false },
    story: xianxiaStory
  });

  assert.equal(res1.changed, true);
  assert.deepEqual(res1.nextDossier.bag.gears.map((g) => g.id), ['dyn_eq_keep_dagger'], '透骨锥与青木小盾须被准确移除且不影响其他备用法器');
  assert.equal(res1.nextDossier.equipment.weapon.id, 'eq_main_sword', '已佩身主武器不受影响');
  assert.equal(res1.guardNotes.length, 0);

  // 2. consumeItems 在 bag.items 未命中时兜底移除 bag.gears 备用法器，但绝不误删已佩身 equipment 里的法器
  const state2 = makeState({
    equipment: {
      weapon: { id: 'eq_main_sword', name: '青竹蜂云剑', slot: 'weapon', tier: '上品法器', gearBonus: 40, stats: { atk: 10 } },
      armor: { id: 'eq_equipped_shield', name: '青木小盾', slot: 'armor', tier: '中品法器', gearBonus: 20, stats: { def: 5 } },
      accessory: null
    },
    bag: {
      gears: [
        { id: 'dyn_eq_touguzhui', name: '透骨锥', slot: 'weapon', tier: '下品法器', gearBonus: 12, stats: { atk: 4 } }
      ],
      items: [
        { id: 'item_huodan', name: '火弹符', category: 'consumable', qty: 2 }
      ]
    }
  });

  const res2 = applyDossierChanges({
    gameState: state2,
    dossierChanges: {
      consumeItems: [
        { id: 'dyn_eq_touguzhui', name: '透骨锥', qty: 1 }, // bag.items 未命中 -> 兜底移除 bag.gears
        { id: 'eq_main_sword', name: '青竹蜂云剑', qty: 1 }, // 仅在 equipment -> 绝不误删
        { name: '青木小盾', qty: 1 }, // 仅在 equipment -> 绝不误删
        { id: 'item_huodan', name: '火弹符', qty: 1 } // bag.items 正常扣减
      ]
    },
    fateResult: { requiresRoll: true, tier: 'failure' }, // 下签同样放行消耗/兜底移除
    story: xianxiaStory
  });

  assert.equal(res2.nextDossier.bag.gears.length, 0, 'consumeItems 应兜底移除 bag.gears 中的备用法器透骨锥');
  assert.equal(res2.nextDossier.equipment.weapon?.id, 'eq_main_sword', 'consumeItems 绝不可误删已佩身武器');
  assert.equal(res2.nextDossier.equipment.armor?.id, 'eq_equipped_shield', 'consumeItems 绝不可误删已佩身护具');
  assert.equal(res2.nextDossier.bag.items.find((i) => i.id === 'item_huodan')?.qty, 1);
  assert.equal(res2.guardNotes.some((n) => n.includes('消耗校验失败') && n.includes('青竹蜂云剑')), true);
  assert.equal(res2.guardNotes.some((n) => n.includes('消耗校验失败') && n.includes('青木小盾')), true);

  // 3. removeGears 支持移除已佩身槽位法器（精确匹配 id / 去括号基础名），且绝不因宽泛子串误删相似法器
  const state3 = makeState({
    equipment: {
      weapon: { id: 'eq_main_sword', name: '青竹蜂云剑', slot: 'weapon', tier: '上品法器', gearBonus: 40, stats: { atk: 10 } },
      armor: { id: 'eq_equipped_shield', name: '青木小盾', slot: 'armor', tier: '中品法器', gearBonus: 20, stats: { def: 5 } },
      accessory: { id: 'eq_jade_pendant', name: '青木玉佩', slot: 'accessory', tier: '下品法器', gearBonus: 10 }
    },
    bag: {
      gears: [
        { id: 'dyn_eq_qingmu_shield_bak', name: '青木圆盾', slot: 'armor', tier: '下品法器', gearBonus: 8 }
      ],
      items: []
    }
  });

  // 3a. 宽泛子串/相近名不可误删，且正确写入 guardNotes
  const res3Substr = applyDossierChanges({
    gameState: state3,
    dossierChanges: {
      removeGears: [
        { name: '青木' },
        { name: '小盾' },
        { name: '青竹剑' },
        '不存在的法器'
      ]
    },
    fateResult: { requiresRoll: false },
    story: xianxiaStory
  });

  assert.equal(res3Substr.changed, false, '宽泛子串与不存在目标不得改动任何法器');
  assert.equal(res3Substr.nextDossier.equipment.weapon?.id, 'eq_main_sword');
  assert.equal(res3Substr.nextDossier.equipment.armor?.id, 'eq_equipped_shield');
  assert.equal(res3Substr.nextDossier.equipment.accessory?.id, 'eq_jade_pendant');
  assert.equal(res3Substr.nextDossier.bag.gears.length, 1);
  assert.equal(res3Substr.guardNotes.filter((n) => n.includes('移除法器校验失败')).length, 4);

  // 3b. 精确匹配已佩身槽位法器（id 与去括号基础名）成功移除并同步下调 gear 属性
  const res3Exact = applyDossierChanges({
    gameState: state3,
    dossierChanges: {
      removeGears: [
        'eq_main_sword',
        { name: '青木小盾（破损）' }
      ]
    },
    fateResult: { requiresRoll: true, tier: 'failure' },
    story: xianxiaStory
  });

  assert.equal(res3Exact.changed, true);
  assert.equal(res3Exact.nextDossier.equipment.weapon, null, '按 id 精确匹配应移除已佩身武器');
  assert.equal(res3Exact.nextDossier.equipment.armor, null, '按去括号基础名精确匹配应移除已佩身护具');
  assert.equal(res3Exact.nextDossier.equipment.accessory?.id, 'eq_jade_pendant', '未指定的佩身饰品不受影响');
  assert.equal(res3Exact.nextDossier.bag.gears.length, 1, '袋中相似名「青木圆盾」不受影响');
  assert.equal(res3Exact.guardNotes.length, 0);
  assert.equal(res3Exact.nextGearAttr < state3.playerAttributes.gear, true, '移除已佩身法器后装备评分应同步下降');
});

test('FEAT-008 红队验收：研读丹方/阵诀自动收录防重与 addBlueprints 限额/黑名单/下签约束', () => {
  const xianxiaOpts = { storyId: 'fanren_xiuxian', genre: 'xianxia' };
  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [] };
  const baseDossier = sanitizePlayerDossier({
    bag: {
      gears: [],
      items: [
        { id: 'manual_yangling', name: '养灵散丹方', category: 'manual', qty: 2, summary: '以青灵草与黄精炼制养灵散' },
        { id: 'manual_lianqi_arr', name: '隔绝敛气阵诀', category: 'manual', qty: 1, summary: '四杆阵旗遮蔽灵气波动' }
      ]
    }
  }, xianxiaOpts);
  const baseState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { hp: 100, neili: 20, comprehension: 20 },
    playerAttributeMax: { hp: 100, neili: 300, comprehension: 100 },
    playerDossier: baseDossier
  };

  // 1. 研读丹方自动收录为 alchemy
  const readPillBp = useDossierItem(baseDossier, 'manual_yangling', baseState, null, xianxiaOpts);
  assert.equal(readPillBp.ok, true);
  assert.equal(readPillBp.unlockedBlueprint?.kind, 'alchemy');
  assert.equal(readPillBp.unlockedBlueprint?.name, '养灵散丹方');
  assert.equal(readPillBp.nextDossier.blueprints.length, 1);

  // 2. 再次研读同名丹方防重复收录
  const readPillBpDup = useDossierItem(readPillBp.nextDossier, 'manual_yangling', baseState, null, xianxiaOpts);
  assert.equal(readPillBpDup.ok, true);
  assert.equal(readPillBpDup.unlockedBlueprint, null);
  assert.equal(readPillBpDup.nextDossier.blueprints.length, 1);
  assert.ok(readPillBpDup.guardNotes.some((n) => n.includes('已掌握')));

  // 3. 研读阵诀自动收录为 formation
  const readFormBp = useDossierItem(readPillBpDup.nextDossier, 'manual_lianqi_arr', baseState, null, xianxiaOpts);
  assert.equal(readFormBp.ok, true);
  assert.equal(readFormBp.unlockedBlueprint?.kind, 'formation');
  assert.equal(readFormBp.unlockedBlueprint?.name, '隔绝敛气阵诀');
  assert.equal(readFormBp.nextDossier.blueprints.length, 2);

  // 4. applyDossierChanges.addBlueprints 正常收录、去重、黑名单拦截与单回合限额(2)
  const addRes = applyDossierChanges({
    gameState: { ...baseState, playerDossier: readFormBp.nextDossier },
    dossierChanges: {
      addBlueprints: [
        { name: '养灵散丹方', kind: 'alchemy', summary: '重复项应跳过' },
        { name: '系统面板炼丹术', kind: 'alchemy', summary: '黑名单应拦截' },
        { name: '青锋剑器谱', kind: 'forging', summary: '玄铁锻造飞剑坯' },
        { name: '火弹符录', kind: 'talisman', summary: '朱砂绘火弹符' },
        { name: '超限阵图', kind: 'formation', summary: '超出单回合2条限额应丢弃' }
      ]
    },
    fateResult: { requiresRoll: true, tier: 'success' },
    story: xianxiaStory
  });
  assert.equal(addRes.nextDossier.blueprints.length, 4);
  assert.ok(addRes.nextDossier.blueprints.some((b) => b.name === '青锋剑器谱' && b.kind === 'forging'));
  assert.ok(addRes.nextDossier.blueprints.some((b) => b.name === '火弹符录' && b.kind === 'talisman'));
  assert.equal(addRes.nextDossier.blueprints.some((b) => b.name === '超限阵图'), false);
  assert.ok(addRes.guardNotes.some((n) => n.includes('黑名单')));
  assert.ok(addRes.guardNotes.some((n) => n.includes('单回合限额')));

  // 5. 下签失败禁获 addBlueprints
  const failRes = applyDossierChanges({
    gameState: { ...baseState, playerDossier: addRes.nextDossier },
    dossierChanges: {
      addBlueprints: [{ name: '九转还魂丹方', kind: 'alchemy', summary: '下签应剥离' }]
    },
    fateResult: { requiresRoll: true, tier: 'failure' },
    story: xianxiaStory
  });
  assert.equal(failRes.nextDossier.blueprints.length, 4);
  assert.ok(failRes.guardNotes.some((n) => n.includes('addBlueprints')));
});

test('FEAT-008 红队验收：服丹自动结算(不缩水/不误扣)与打坐炼化大境界硬锁(99/299)', () => {
  const xianxiaOpts = { storyId: 'fanren_xiuxian', genre: 'xianxia' };
  const makeState = (neili = 20, pillQty = 3) => ({
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { hp: 100, neili, injury: 0, comprehension: 20 },
    playerAttributeMax: { hp: 100, neili: 500, injury: 100, comprehension: 100 },
    pendingRefinement: null,
    pendingItemEvents: [],
    playerDossier: sanitizePlayerDossier({
      bag: {
        gears: [],
        items: [
          {
            id: 'pill_huanglong',
            name: '黄龙丹',
            category: 'consumable',
            qty: pillQty,
            effects: { attrDelta: { neili: 8, injury: 4 } }
          }
        ]
      }
    }, xianxiaOpts)
  });

  // 1. 非服用语境（买两颗黄龙丹）绝不误扣
  const buyState = makeState(20, 3);
  const buyRes = autoConsumeMentionedPills(buyState, '去百药堂买两颗黄龙丹', null, xianxiaOpts);
  assert.equal(buyRes.consumedPills.length, 0);
  assert.equal(buyRes.nextDossier.bag.items[0].qty, 3);
  assert.equal(buyRes.nextPendingRefinement, null);

  // 2. 输入「服下两颗黄龙丹并打坐炼化」：精确扣 2 颗，精确 +16 修为与 +8 丹毒，不缩水
  const eatState = makeState(20, 3);
  const eatRes = autoConsumeMentionedPills(eatState, '服下两颗黄龙丹并打坐炼化', null, xianxiaOpts);
  assert.equal(eatRes.consumedPills.length, 1);
  assert.equal(eatRes.consumedPills[0].qty, 2);
  assert.equal(eatRes.consumedPills[0].pendingNeili, 16);
  assert.equal(eatRes.nextDossier.bag.items[0].qty, 1);
  assert.equal(eatRes.nextAttributes.neili, 20);
  assert.equal(eatRes.nextAttributes.injury, 8);
  assert.equal(eatRes.nextPendingRefinement?.neili, 16);

  const refineRes = refinePendingMeditationPower({
    ...eatState,
    playerDossier: eatRes.nextDossier,
    playerAttributes: eatRes.nextAttributes,
    pendingRefinement: eatRes.nextPendingRefinement
  }, '服下两颗黄龙丹并打坐炼化', xianxiaOpts);
  assert.equal(refineRes.refined, true);
  assert.equal(refineRes.gained, 16);
  assert.equal(refineRes.cappedAtMajor, false);
  assert.equal(refineRes.nextAttributes.neili, 36);
  assert.equal(refineRes.nextPendingRefinement, null);

  // 3. 大境界硬锁：neili = 95 炼化 +16 药力，锁死在 99（炼气大圆满），绝不跨过 100
  assert.equal(getXianxiaMajorBreakthroughCap(95), 99);
  assert.equal(getXianxiaMajorBreakthroughCap(295), 299);
  const cap99Res = refinePendingMeditationPower({
    ...makeState(95, 1),
    pendingRefinement: { neili: 16, sources: ['黄龙丹', '黄龙丹'] }
  }, '盘膝打坐吐纳炼化药力', xianxiaOpts);
  assert.equal(cap99Res.refined, true);
  assert.equal(cap99Res.nextAttributes.neili, 99);
  assert.equal(cap99Res.gained, 4);
  assert.equal(cap99Res.cappedAtMajor, true);
  assert.equal(cap99Res.majorCap, 99);
  assert.equal(cap99Res.nextPendingRefinement, null);

  // 4. 大境界硬锁：neili = 295 炼化 +16 药力，锁死在 299（筑基大圆满），绝不跨过 300
  const cap299Res = refinePendingMeditationPower({
    ...makeState(295, 1),
    pendingRefinement: { neili: 16, sources: ['黄龙丹', '黄龙丹'] }
  }, '闭关打坐炼化丹药', xianxiaOpts);
  assert.equal(cap299Res.refined, true);
  assert.equal(cap299Res.nextAttributes.neili, 299);
  assert.equal(cap299Res.gained, 4);
  assert.equal(cap299Res.cappedAtMajor, true);
  assert.equal(cap299Res.majorCap, 299);
});

test('动态修仙符箓/丹药/秘籍/法器缺失属性时自动按名与品阶推断补全', () => {
  const xianxiaOpts = { storyId: 'fanren_xiuxian', genre: 'xianxia' };
  const sanitized = sanitizePlayerDossier({
    bag: {
      gears: [
        { id: 'dyn_eq_blade', name: '青锋法剑', slot: 'weapon', tier: '上品法器' },
        { id: 'dyn_eq_robe', name: '流云道袍', slot: 'armor', tier: '下品法器' }
      ],
      items: [
        { id: 'dyn_item_shield', name: '厚土灵盾符', category: 'consumable', qty: 5, summary: '初阶防御灵符，护体抵御冲击' },
        { id: 'dyn_item_thorn', name: '青木刺符', category: 'consumable', qty: 2, summary: '初阶攻击灵符，木行尖刺袭敌' },
        { id: 'dyn_item_pill_qi', name: '青木聚气丹', category: 'consumable', qty: 3, summary: '一阶聚气辅修灵丹' },
        { id: 'dyn_item_pill_detox', name: '碧露清毒丸', category: 'consumable', qty: 1, summary: '二阶中品清化丹毒丸药' },
        { id: 'dyn_item_manual', name: '青云炼器残篇玉简', category: 'manual', qty: 1, summary: '古修筑基炼器心得' }
      ]
    }
  }, xianxiaOpts);

  const blade = sanitized.bag.gears.find((g) => g.id === 'dyn_eq_blade');
  const robe = sanitized.bag.gears.find((g) => g.id === 'dyn_eq_robe');
  assert.ok(blade.stats.atk >= 7 && blade.stats.weaponType === '飞剑');
  assert.ok(robe.stats.def >= 2 && robe.stats.maxHpBonus >= 4);

  const shield = sanitized.bag.items.find((i) => i.id === 'dyn_item_shield');
  const thorn = sanitized.bag.items.find((i) => i.id === 'dyn_item_thorn');
  const pillQi = sanitized.bag.items.find((i) => i.id === 'dyn_item_pill_qi');
  const pillDetox = sanitized.bag.items.find((i) => i.id === 'dyn_item_pill_detox');
  const manual = sanitized.bag.items.find((i) => i.id === 'dyn_item_manual');

  assert.equal(shield.useMode, 'combat_buff');
  assert.equal(shield.effects.nextRollBuff.rollMod, 1);
  assert.equal(thorn.useMode, 'combat_buff');
  assert.equal(thorn.effects.nextRollBuff.rollMod, 1);
  assert.equal(pillQi.useMode, 'instant');
  assert.equal(pillQi.effects.attrDelta.neili, 5);
  assert.equal(pillDetox.effects.attrDelta.injury, -24);
  assert.equal(manual.useMode, 'study');
  assert.equal(manual.effects.attrDelta.comprehension, 3);
});

test('FEAT-012 Wave 1C: computeDerivedStats 聚合装备词条 traitBonuses 并严格钳位', () => {
  const single = computeDerivedStats({
    equipment: {
      weapon: { traits: ['破甲'] },
      armor: { traits: ['护体', '敛息'] },
      accessory: { traits: ['聚灵'] }
    }
  });
  assert.deepEqual(single.traitBonuses, {
    armorPiercing: 4,
    cultivateBonus: 0.1,
    stealthBonus: 1,
    injuryResist: 1
  });

  const capped = computeDerivedStats({
    equipment: {
      weapon: { stats: { atk: 10 }, traits: ['破甲', '利刃', '断金', '聚灵'] },
      armor: { stats: { def: 8 }, traits: ['护体', '固本', '反震', '隐匿', '御风'] },
      accessory: { stats: { compBonus: 3 }, traits: ['聚灵', '温养', '敛息'] }
    }
  });
  assert.deepEqual(capped.traitBonuses, {
    armorPiercing: 6,
    cultivateBonus: 0.25,
    stealthBonus: 2,
    injuryResist: 2
  });
});

test('FEAT-012 Wave 1C: absorbSpiritStone 纯函数校验剧本/灵石/上限且不修改原入参', () => {
  const nonXianxia = absorbSpiritStone(
    { storyId: 'jiuyin_sandbox', playerAttributes: { silver: 10, lingli: 0 } },
    { id: 'jiuyin_sandbox' }
  );
  assert.equal(nonXianxia.ok, false);
  assert.equal(nonXianxia.reason, '当前剧本不支持汲取灵石');

  const noStone = absorbSpiritStone(
    { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { silver: 1, lingli: 5 }, playerAttributeMax: { lingli: 60 } },
    null,
    2
  );
  assert.equal(noStone.ok, false);
  assert.equal(noStone.reason, '灵石不足');

  const fullLingli = absorbSpiritStone(
    { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { silver: 5, lingli: 40 } },
    null,
    1
  );
  assert.equal(fullLingli.ok, false);
  assert.equal(fullLingli.reason, '灵力已满，无须汲取灵石');

  const state = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { silver: 10, lingli: 10 },
    playerAttributeMax: { lingli: 60 }
  };
  const ok1 = absorbSpiritStone(state, null, 1);
  assert.equal(ok1.ok, true);
  assert.equal(ok1.spentSilver, 1);
  assert.equal(ok1.gainedLingli, 30);
  assert.equal(ok1.nextLingli, 40);
  assert.equal(ok1.maxLingli, 60);
  assert.equal(ok1.nextSilver, 9);
  assert.match(ok1.itemEvent, /指尖捏碎1块下品灵石汲取灵气，灵力恢复\+30（当前40\/60）/);
  // 纯函数不 mutate 入参
  assert.equal(state.playerAttributes.silver, 10);
  assert.equal(state.playerAttributes.lingli, 10);

  // 从 story.globalAttributes 获取 maxLingli 并钳位
  const okStoryMax = absorbSpiritStone(
    { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { silver: 5, lingli: 35 } },
    { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [{ key: 'lingli', max: 50 }] },
    2
  );
  assert.equal(okStoryMax.ok, true);
  assert.equal(okStoryMax.maxLingli, 50);
  assert.equal(okStoryMax.gainedLingli, 15);
  assert.equal(okStoryMax.nextLingli, 50);
  assert.equal(okStoryMax.nextSilver, 3);
});

test('FEAT-012 Wave 1C: getXianxiaEffectiveCultivationRate 叠加聚灵/温养词条与 settleXianxiaMeditationPreTurn 确定性回灵回血', () => {
  const story = {
    id: 'fanren_xiuxian',
    genre: 'xianxia',
    globalAttributes: [
      { key: 'hp', max: 100 },
      { key: 'lingli', max: 60 }
    ]
  };
  const activeNg = { id: 'ng_qyc', name: '长春功', cultivationRate: 1.0, maxNeili: 100 };

  const gsAbode = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    currentLocation: '青瓦小院',
    abode: { name: '青瓦小院', tier: 1, patrolTier: 1, auraBonus: 0.1, formations: [{ name: '小聚灵阵', role: 'gather', tier: 1, status: 'active' }] },
    playerAttributes: { neili: 20, lingli: 10, hp: 70, injury: 20 },
    playerAttributeMax: { lingli: 60, hp: 100 },
    playerDossier: {
      neigong: { activeId: 'ng_qyc', learned: [activeNg] },
      equipment: {
        weapon: null,
        armor: { stats: { maxHpBonus: 20 } },
        accessory: { traits: ['聚灵', '温养'] }
      }
    },
    pendingRefinement: { neili: 10 }
  };

  // baseRate 1.0 + abodeBonus (0.1 + 0.15 = 0.25) + traitBonus (0.2) = 1.45
  assert.equal(getXianxiaEffectiveCultivationRate(gsAbode, activeNg), 1.45);

  const resAbode = settleXianxiaMeditationPreTurn(gsAbode, '我在静室打坐调息', story);
  assert.equal(resAbode.isMeditating, true);
  // 炼化 10 * 1.45 = 15 → neili = 35
  assert.equal(gsAbode.playerAttributes.neili, 35);
  // 洞府回灵比例 min(0.85, 0.65 + 0.25) = 0.85 -> round(60 * 0.85) = 51 -> 10 + 51 clamped to 60 (+50)
  assert.equal(gsAbode.playerAttributes.lingli, 60);
  // effectiveHpMax = 100 + 20 = 120 -> round(120 * 0.15) = 18 -> 70 + 18 = 88
  assert.equal(gsAbode.playerAttributes.hp, 88);
  assert.ok(resAbode.events.some((e) => e.includes('本次打坐调息回复') && e.includes('灵力+50') && e.includes('气血+18')));

  // 洞府外 & 重伤(injury >= 60)不回血
  const gsOutside = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    currentLocation: '嘉元城客栈',
    playerAttributes: { neili: 20, lingli: 5, hp: 50, injury: 60 },
    playerAttributeMax: { lingli: 20, hp: 100 },
    playerDossier: {
      neigong: { activeId: 'ng_qyc', learned: [activeNg] },
      equipment: { weapon: null, armor: null, accessory: null }
    }
  };
  const resOut = settleXianxiaMeditationPreTurn(gsOutside, '我原地打坐吐纳', story);
  assert.equal(resOut.isMeditating, true);
  // 洞府外 ratio=0.5, max(12, round(20 * 0.5)) = 12 -> 5 + 12 = 17
  assert.equal(gsOutside.playerAttributes.lingli, 17);
  // injury >= 60 不回血
  assert.equal(gsOutside.playerAttributes.hp, 50);
  assert.ok(resOut.events.some((e) => e.includes('灵力+12') && !e.includes('气血')));
});

test('修仙神识多器位(3→6件)、主100%+副35%协同、临阵祭出储物袋法器与武侠零污染', () => {
  const xianxiaOpts = { storyId: 'fanren_xiuxian', genre: 'xianxia' };
  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia' };

  // 1. getXianxiaMaxActiveGears 四档阈值（数字与 gameState 对象）
  assert.equal(getXianxiaMaxActiveGears(0), 3);
  assert.equal(getXianxiaMaxActiveGears(49), 3);
  assert.equal(getXianxiaMaxActiveGears(50), 4);
  assert.equal(getXianxiaMaxActiveGears(99), 4);
  assert.equal(getXianxiaMaxActiveGears(100), 5);
  assert.equal(getXianxiaMaxActiveGears(199), 5);
  assert.equal(getXianxiaMaxActiveGears(200), 6);
  assert.equal(getXianxiaMaxActiveGears({ playerAttributes: { comprehension: 120 } }), 5);

  // 2. 老存档 equipment 自动懒迁移至 activeGears，武侠剧本不附加 activeGears
  const legacyXianxia = sanitizePlayerDossier({
    equipment: {
      weapon: { id: 'g_sword', name: '青竹蜂云剑', slot: 'weapon', tier: '上品法器', stats: { atk: 12 } },
      armor: { id: 'g_shield', name: '玄铁盾', slot: 'armor', tier: '下品法器', stats: { def: 6, maxHpBonus: 12 } },
      accessory: null
    }
  }, xianxiaOpts);
  assert.equal(Array.isArray(legacyXianxia.activeGears), true);
  assert.equal(legacyXianxia.activeGears.length, 2);
  assert.equal(legacyXianxia.equipment.weapon.id, 'g_sword');
  assert.equal(legacyXianxia.equipment.armor.id, 'g_shield');
  assert.equal(legacyXianxia.equipment.accessory, null);

  const wuxiaDossier = sanitizePlayerDossier({
    equipment: { weapon: { id: 'w1', name: '铁剑', slot: 'weapon', stats: { atk: 6 } } }
  }, { storyId: 'jiuyin_sandbox' });
  assert.equal(wuxiaDossier.activeGears, undefined);

  // 3. 多件攻击/护体法器主 100% + 副 35% 协同计算与词条全生效
  const multiDossier = sanitizePlayerDossier({
    activeGears: [
      { id: 'w1', name: '青竹剑', slot: 'weapon', stats: { atk: 20, traits: ['利刃'] } },
      { id: 'w2', name: '赤焰针', slot: 'weapon', stats: { atk: 10, traits: ['破甲'] } },
      { id: 'a1', name: '玄铁盾', slot: 'armor', stats: { def: 12, maxHpBonus: 20, traits: ['护体'] } },
      { id: 'a2', name: '金丝道袍', slot: 'armor', stats: { def: 8, maxHpBonus: 10, traits: ['敛息'] } }
    ]
  }, xianxiaOpts);
  const derived = computeDerivedStats(multiDossier, xianxiaOpts);
  // atk: 20 + 10 * 0.35 = 23.5 -> 24
  assert.equal(derived.totalAtk, 24);
  // def: 12 + 8 * 0.35 = 14.8 -> 15
  assert.equal(derived.totalDef, 15);
  // maxHpBonus: 20 + 10 * 0.35 = 23.5 -> 24
  assert.equal(derived.maxHpBonus, 24);
  // 词条全部生效（利刃+破甲=8 钳位6，护体=1，敛息=1）
  assert.equal(derived.traitBonuses.armorPiercing, 6);
  assert.equal(derived.traitBonuses.injuryResist, 1);
  assert.equal(derived.traitBonuses.stealthBonus, 1);

  // 4. 神识上限拦截超额御使 + 按 gearId 精准收回
  const capDossier = sanitizePlayerDossier({
    activeGears: [
      { id: 'g1', name: '青钢剑', slot: 'weapon', stats: { atk: 6 } },
      { id: 'g2', name: '玄铁盾', slot: 'armor', stats: { def: 4 } },
      { id: 'g3', name: '聚灵玉佩', slot: 'accessory', stats: { neiliBonus: 4 } }
    ],
    bag: {
      gears: [{ id: 'g4', name: '金光砖', slot: 'weapon', stats: { atk: 10 } }],
      items: []
    }
  }, xianxiaOpts);

  const blocked = equipDossierGear(capDossier, 'g4', { ...xianxiaOpts, comprehension: 30 });
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /最多同时御使 3 件法器/);
  assert.equal(blocked.nextDossier.activeGears.length, 3);

  const allowed = equipDossierGear(capDossier, 'g4', { ...xianxiaOpts, comprehension: 60 });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.nextDossier.activeGears.length, 4);
  assert.equal(allowed.nextDossier.bag.gears.length, 0);

  // 按 gearId 精准收回第 4 件，不影响第一件 weapon 镜像
  const unequippedById = unequipDossierSlot(allowed.nextDossier, 'g4', xianxiaOpts);
  assert.equal(unequippedById.ok, true);
  assert.equal(unequippedById.nextDossier.activeGears.length, 3);
  assert.equal(unequippedById.nextDossier.equipment.weapon.id, 'g1');
  assert.equal(unequippedById.nextDossier.bag.gears.some((g) => g.id === 'g4'), true);

  // 5. resolveInvokedBagGears 临阵祭出（最多 2 件封顶、灵力不足拦截、不 mutate 原对象）+ tempGears 协同
  const bagGears = [
    { id: 'bg1', name: '金光砖', slot: 'weapon', stats: { atk: 14, traits: ['破甲'] } },
    { id: 'bg2', name: '玄龟甲', slot: 'armor', stats: { def: 10, traits: ['护体'] } },
    { id: 'bg3', name: '风雷扇', slot: 'weapon', stats: { atk: 12 } }
  ];
  const gsInvoke = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { lingli: 20, comprehension: 30 },
    playerDossier: sanitizePlayerDossier({
      activeGears: [{ id: 'w0', name: '青竹剑', slot: 'weapon', stats: { atk: 20 } }],
      bag: { gears: bagGears, items: [] }
    }, xianxiaOpts)
  };
  const invRes = resolveInvokedBagGears('我临阵祭出金光砖、玄龟甲与风雷扇夹击敌修', gsInvoke, xianxiaStory);
  assert.equal(invRes.invokedGears.length, 2); // 最多 2 件封顶
  assert.equal(invRes.lingliSpent, 12);
  assert.equal(invRes.nextLingli, 8);
  assert.equal(gsInvoke.playerAttributes.lingli, 20); // 未 mutate 入参
  assert.ok(invRes.events[0].includes('临阵祭出储物袋法器【金光砖】，耗灵力 -6'));

  // 灵力不足拦截（当前 8 点，仅够祭出 1 件，第 2 件跳过）
  const lowLingliGs = { ...gsInvoke, playerAttributes: { lingli: 8, comprehension: 30 } };
  const lowRes = resolveInvokedBagGears('祭出金光砖与玄龟甲', lowLingliGs, xianxiaStory);
  assert.equal(lowRes.invokedGears.length, 1);
  assert.equal(lowRes.invokedGears[0].id, 'bg1');
  assert.equal(lowRes.lingliSpent, 6);
  assert.equal(lowRes.nextLingli, 2);
  assert.ok(lowRes.events.some((e) => e.includes('灵力不足') && e.includes('玄龟甲')));

  // tempGears 接入 computeDerivedStats
  const derivedWithTemp = computeDerivedStats(gsInvoke.playerDossier, {
    ...xianxiaOpts,
    tempGears: invRes.invokedGears
  });
  // atk: 20 + 14 * 0.35 = 24.9 -> 25; def: 10; traits 破甲(4) + 护体(1)
  assert.equal(derivedWithTemp.totalAtk, 25);
  assert.equal(derivedWithTemp.totalDef, 10);
  assert.equal(derivedWithTemp.traitBonuses.armorPiercing, 4);
  assert.equal(derivedWithTemp.traitBonuses.injuryResist, 1);

  // 武侠剧本不触发临阵祭出
  const wuxiaInvoke = resolveInvokedBagGears('祭出金光砖', {
    storyId: 'jiuyin_sandbox',
    playerAttributes: { lingli: 20 },
    playerDossier: { bag: { gears: bagGears, items: [] } }
  });
  assert.equal(wuxiaInvoke.invokedGears.length, 0);
  assert.equal(wuxiaInvoke.lingliSpent, 0);

  // 6. prompts.js 修仙多器位台账与多器斗法铁律
  const promptBlock = buildDossierRuleBudgetBlock(gsInvoke, xianxiaStory);
  assert.ok(promptBlock.includes('已御使法器(1/3件)=[青竹剑'));
  assert.ok(promptBlock.includes('【多器轮番祭出铁律】'));
});

test('FEAT-014 Wave 1: 中品法器独立档位、丹药/符箓成色加成(幂等)、分开堆叠、估价联动与武侠零回归', () => {
  const xianxiaOpts = { storyId: 'fanren_xiuxian', genre: 'xianxia' };
  const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia' };

  // 1. 中品法器独立档位与数值/估价区间
  assert.ok(GEAR_TIER_BOUNDS['中品法器']);
  assert.deepEqual(GEAR_TIER_BOUNDS['中品法器'].weapon.atk, [6, 10]);

  const dynMidSword = sanitizeDynamicEntry('gear', {
    name: '青竹剑',
    slot: 'weapon',
    tier: '中品法器',
    stats: { atk: 9, rollMod: 1 }
  }, 30, xianxiaOpts);
  assert.equal(dynMidSword.tier, '中品法器');
  assert.equal(dynMidSword.stats.atk, 9);
  assert.equal(dynMidSword.stats.rollMod, 1);

  // 未显式传 tier 或误传上品法器，但描述明确为中品且不含上品/顶阶 → 识别为中品法器
  const inferredMidShield = sanitizeDynamicEntry('gear', {
    name: '玄木灵盾',
    slot: 'armor',
    tier: '上品法器',
    summary: '以百年青木炼制的中品防御法器',
    stats: { def: 6, maxHpBonus: 14 }
  }, 30, xianxiaOpts);
  assert.equal(inferredMidShield.tier, '中品法器');
  assert.equal(inferredMidShield.stats.def, 6);
  assert.equal(inferredMidShield.stats.maxHpBonus, 14);

  // 中品法器独立估价 [55, 110]
  const midGearPrice = estimateItemPrice(dynMidSword);
  assert.equal(midGearPrice.min, 55);
  assert.equal(midGearPrice.max, 110);

  // 2. 丹药成色（中/上/极品）真实增幅 + 减丹毒/无丹毒 + 100% 幂等不滚雪球
  assert.equal(VALID_ITEM_QUALITIES.has('极品'), true);
  assert.equal(extractItemQuality({ name: '黄龙丹', summary: '炉火纯青炼出的上品丹药' }, xianxiaOpts), '上品');

  const pillsOnce = sanitizePlayerDossier({
    bag: {
      items: [
        { id: 'pill_a', name: '黄龙丹', category: 'consumable', qty: 1, quality: '中品', effects: { attrDelta: { neili: 8, injury: 4 } } },
        { id: 'pill_b', name: '黄龙丹', category: 'consumable', qty: 1, quality: '上品', effects: { attrDelta: { neili: 8, injury: 4 } } },
        { id: 'pill_c', name: '黄龙丹', category: 'consumable', qty: 1, quality: '极品', effects: { attrDelta: { neili: 8, injury: 4 } } }
      ]
    }
  }, xianxiaOpts);

  const midPill = pillsOnce.bag.items.find((i) => i.quality === '中品');
  const highPill = pillsOnce.bag.items.find((i) => i.quality === '上品');
  const supPill = pillsOnce.bag.items.find((i) => i.quality === '极品');
  // 中品: max(9, round(8*1.25)=10) = 10, injury 4-1=3
  assert.equal(midPill.effects.attrDelta.neili, 10);
  assert.equal(midPill.effects.attrDelta.injury, 3);
  assert.equal(midPill.qualityApplied, true);
  // 上品: max(10, round(8*1.5)=12) = 12, injury floor(4/2)=2
  assert.equal(highPill.effects.attrDelta.neili, 12);
  assert.equal(highPill.effects.attrDelta.injury, 2);
  // 极品: max(11, round(8*1.8)=14) = 14, injury 清零
  assert.equal(supPill.effects.attrDelta.neili, 14);
  assert.equal(supPill.effects.attrDelta.injury, undefined);

  // 二次 sanitizePlayerDossier 100% 幂等
  const pillsTwice = sanitizePlayerDossier(pillsOnce, xianxiaOpts);
  assert.deepEqual(pillsTwice, pillsOnce);

  // 3. 符箓成色（中/上/极品）真实顺势增益与检定+2 + 同品名不同成色分开堆叠
  const baseState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { neili: 30, silver: 50 },
    playerDossier: sanitizePlayerDossier({
      bag: {
        items: [
          { id: 'tal_fireball', name: '火弹符', category: 'consumable', qty: 2, effects: { nextRollBuff: { rollMod: 1, tag: '符箓攻伐' } } }
        ]
      }
    }, xianxiaOpts)
  };
  const addedRes = applyDossierChanges({
    gameState: baseState,
    dossierChanges: {
      addItems: [
        { name: '火弹符', category: 'consumable', qty: 1, quality: '中品', effects: { nextRollBuff: { rollMod: 1, tag: '符箓攻伐' } } },
        { name: '火弹符', category: 'consumable', qty: 1, quality: '上品', effects: { nextRollBuff: { rollMod: 1, tag: '符箓攻伐' } } },
        { name: '火弹符', category: 'consumable', qty: 1, quality: '极品', effects: { nextRollBuff: { rollMod: 1, tag: '符箓攻伐' } } },
        { name: '厚土护盾符', category: 'consumable', qty: 1, quality: '中品', effects: { nextRollBuff: { rollMod: 1, tag: '护体灵盾' } } },
        { name: '厚土护盾符', category: 'consumable', qty: 1, quality: '极品', effects: { nextRollBuff: { rollMod: 1, tag: '护体灵盾' } } }
      ]
    },
    story: xianxiaStory
  });

  const fireItems = addedRes.nextDossier.bag.items.filter((i) => i.name === '火弹符');
  assert.equal(fireItems.length, 4); // 普通、中品、上品、极品分开堆叠
  const fireMid = fireItems.find((i) => i.quality === '中品');
  const fireHigh = fireItems.find((i) => i.quality === '上品');
  const fireSup = fireItems.find((i) => i.quality === '极品');
  assert.equal(fireMid.effects.nextRollBuff.rollMod, 1);
  assert.equal(fireMid.effects.attrDelta.lingli, 4);
  assert.equal(fireHigh.effects.nextRollBuff.rollMod, 2);
  assert.equal(fireSup.effects.nextRollBuff.rollMod, 2);
  assert.equal(fireSup.effects.attrDelta.lingli, 6);

  const shieldMid = addedRes.nextDossier.bag.items.find((i) => i.name === '厚土护盾符' && i.quality === '中品');
  const shieldSup = addedRes.nextDossier.bag.items.find((i) => i.name === '厚土护盾符' && i.quality === '极品');
  assert.equal(shieldMid.effects.attrDelta.hp, 8);
  assert.equal(shieldSup.effects.nextRollBuff.rollMod, 2);
  assert.equal(shieldSup.effects.attrDelta.hp, 12);

  // consumeItems 按原名扣减优先扣低品相（普通火弹符 qty 2→1，高品相不受影响）
  const consumeRes = applyDossierChanges({
    gameState: { ...baseState, playerDossier: addedRes.nextDossier },
    dossierChanges: { consumeItems: [{ name: '火弹符', qty: 1 }] },
    story: xianxiaStory
  });
  const normalFireAfter = consumeRes.nextDossier.bag.items.find((i) => i.name === '火弹符' && !i.quality);
  assert.equal(normalFireAfter.qty, 1);
  assert.equal(consumeRes.nextDossier.bag.items.find((i) => i.name === '火弹符' && i.quality === '中品').qty, 1);

  // 4. 估价随 quality 缩放 + Prompt 台账展示成色与五档法器说明
  const basePillPrice = estimateItemPrice({ name: '黄龙丹' });
  const midPillPrice = estimateItemPrice({ name: '黄龙丹', quality: '中品' });
  const highPillPrice = estimateItemPrice({ name: '黄龙丹', quality: '上品' });
  const supPillPrice = estimateItemPrice({ name: '黄龙丹', quality: '极品' });
  assert.equal(midPillPrice.min, Math.round(basePillPrice.min * 1.35));
  assert.equal(highPillPrice.max, Math.round(basePillPrice.max * 1.8));
  assert.equal(supPillPrice.max, Math.round(basePillPrice.max * 2.6));

  const promptBlock = buildDossierRuleBudgetBlock(
    { ...baseState, playerDossier: addedRes.nextDossier },
    xianxiaStory
  );
  assert.ok(promptBlock.includes('下品法器/中品法器/上品法器/符宝/法宝'));
  assert.ok(promptBlock.includes('火弹符(中品)×1'));
  assert.ok(promptBlock.includes('quality: "下品|中品|上品|极品"'));

  // 5. 武侠剧本零回归（不提取修仙成色、不加 quality 字段）
  const wuxiaSanitized = sanitizePlayerDossier({
    bag: {
      items: [
        { id: 'w_pill', name: '金创药', category: 'consumable', qty: 2, summary: '中品止血良药', effects: { attrDelta: { hp: 20 } } }
      ]
    }
  }, { storyId: 'jiuyin_sandbox' });
  assert.equal(wuxiaSanitized.bag.items[0].quality, undefined);
  assert.equal(wuxiaSanitized.bag.items[0].qualityApplied, undefined);
  assert.equal(wuxiaSanitized.bag.items[0].effects.attrDelta.hp, 20);
});





