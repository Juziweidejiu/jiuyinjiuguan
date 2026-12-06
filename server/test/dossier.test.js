import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LAYER_LABELS,
  BRACKET_LAYER_RE,
  MECHANIC_LEAK_RE,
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
  applyDossierChanges
} from '../utils/dossierEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_ENGINE_PATH = path.join(__dirname, '../utils/dossierEngine.js');
const CLIENT_ENGINE_PATH = path.join(__dirname, '../../client/src/utils/dossierEngine.js');

const sha256 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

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

test('双端同构：server 与 client dossierEngine.js SHA256 一致且零外部 import', () => {
  const serverText = fs.readFileSync(SERVER_ENGINE_PATH, 'utf8');
  assert.equal(/\bimport\s+/.test(serverText), false, 'dossierEngine.js 必须零外部 import 依赖');
  assert.equal(sha256(SERVER_ENGINE_PATH), sha256(CLIENT_ENGINE_PATH));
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
    bag: { gears: [], items: [] }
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
  assert.equal(okRes.nextDossier.bag.items.find((i) => i.id === 'item_letter').qty, 1);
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

