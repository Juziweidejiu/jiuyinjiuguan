import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

import {
  FANREN_REALMS,
  FANREN_SECTS,
  FANREN_ARTS,
  FANREN_EQUIPMENT,
  FANREN_TALISMANS,
  FANREN_PILLS,
  FANREN_ARRAYS_AND_MATERIALS,
  FANREN_COMPENDIUM_COUNTS,
  buildFanrenCompendiumPrompt,
  lookupFanrenEntry,
} from '../utils/fanrenCompendium.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('server and client fanrenCompendium.js must share single source with strictly identical exports', async () => {
  const sharedFile = path.join(__dirname, '../../shared/fanrenCompendium.js');
  const serverFile = path.join(__dirname, '../utils/fanrenCompendium.js');
  const clientFile = path.join(__dirname, '../../client/src/utils/fanrenCompendium.js');

  assert.strictEqual(fs.existsSync(sharedFile), true, 'shared/fanrenCompendium.js 必须存在');
  assert.ok(fs.readFileSync(sharedFile, 'utf8').trim().length > 0, 'shared/fanrenCompendium.js 不得为空');

  const [serverMod, clientMod] = await Promise.all([
    import(pathToFileURL(serverFile).href),
    import(pathToFileURL(clientFile).href),
  ]);
  const serverKeys = Object.keys(serverMod).sort();
  const clientKeys = Object.keys(clientMod).sort();
  assert.ok(serverKeys.length > 0, 'fanrenCompendium.js 导出不得为空');
  assert.deepStrictEqual(serverKeys, clientKeys, '双端 fanrenCompendium.js 导出键必须完全一致');
  for (const key of serverKeys) {
    assert.strictEqual(serverMod[key], clientMod[key], `双端 fanrenCompendium.js 导出成员 ${key} 引用必须严格相等`);
  }
});

test('fanrenCompendium contains exact 100 entries (19 main neigong + 11 spells) with unique IDs, names, and valid stats', () => {
  assert.strictEqual(FANREN_ARTS.length, 30);
  assert.strictEqual(FANREN_EQUIPMENT.length, 24);
  assert.strictEqual(FANREN_TALISMANS.length, 16);
  assert.strictEqual(FANREN_PILLS.length, 16);
  assert.strictEqual(FANREN_ARRAYS_AND_MATERIALS.length, 14);

  assert.deepStrictEqual(FANREN_COMPENDIUM_COUNTS, {
    arts: 30,
    equipment: 24,
    talismans: 16,
    pills: 16,
    arraysAndMaterials: 14,
    total: 100,
  });

  const allEntries = [
    ...FANREN_ARTS,
    ...FANREN_EQUIPMENT,
    ...FANREN_TALISMANS,
    ...FANREN_PILLS,
    ...FANREN_ARRAYS_AND_MATERIALS,
  ];
  assert.strictEqual(allEntries.length, 100);

  const idSet = new Set(allEntries.map((e) => e.id));
  const nameSet = new Set(allEntries.map((e) => e.name));
  assert.strictEqual(idSet.size, 100, '100 项图鉴 ID 不可重复');
  assert.strictEqual(nameSet.size, 100, '100 项图鉴名称不可重复');

  // 红队边界校验：19 门主修功法 + 11 门术法，无黑名单词，主修功法均具备 maxNeili 与 cultivationRate
  const MAIN_ROLES = new Set(['主修吐纳', '主修神识']);
  const mainNeigong = FANREN_ARTS.filter((a) => MAIN_ROLES.has(a.role));
  const spells = FANREN_ARTS.filter((a) => !MAIN_ROLES.has(a.role));
  assert.strictEqual(mainNeigong.length, 19, '主修功法应恰好为 19 门');
  assert.strictEqual(spells.length, 11, '术法神通应恰好为 11 门');

  const XIANXIA_BLACKLIST_RE = /叮|宿主|系统面板|签到|抽卡|氪金|属性点|经验值|法力值|血瓶|哥布林|史莱姆|瞳孔骤缩|倒吸一口凉气|桀桀|走火入魔/;
  for (const ng of mainNeigong) {
    assert.ok(Number.isFinite(ng.maxNeili) && ng.maxNeili > 0, `${ng.name} 缺少合法 maxNeili`);
    assert.ok(Number.isFinite(ng.cultivationRate) && ng.cultivationRate >= 1.0, `${ng.name} 缺少合法 cultivationRate`);
    assert.ok(typeof ng.element === 'string' && ng.element.trim().length > 0, `${ng.name} 缺少 element`);
    assert.strictEqual(XIANXIA_BLACKLIST_RE.test(`${ng.name} ${ng.summary || ''} ${ng.sect || ''}`), false, `${ng.name} 命中黑名单词`);
  }
  for (const sp of spells) {
    assert.strictEqual(XIANXIA_BLACKLIST_RE.test(`${sp.name} ${sp.summary || ''} ${sp.sect || ''}`), false, `${sp.name} 命中黑名单词`);
  }

  // 验证 24 件装备均具备量化攻防/修正与 traits
  for (const eq of FANREN_EQUIPMENT) {
    assert.ok(['weapon', 'armor', 'accessory'].includes(eq.slot), `${eq.name} 槽位非法`);
    assert.ok([1, 2, 3, 4].includes(eq.tierNum), `${eq.name} 品阶非法`);
    assert.ok(eq.stats && typeof eq.stats === 'object', `${eq.name} 缺少 stats`);
    assert.ok(Array.isArray(eq.stats.traits) && eq.stats.traits.length > 0, `${eq.name} 缺少 traits`);
    const hasNumericStat = eq.stats.rollMod !== undefined || eq.stats.atk !== undefined || eq.stats.def !== undefined || eq.stats.meditationBonus !== undefined;
    assert.ok(hasNumericStat, `${eq.name} 缺少量化数值`);
  }
});

test('FANREN_SECTS and FANREN_REALMS define 5 sects, single-sect lock and 4-step anti-inflation rules', () => {
  assert.strictEqual(FANREN_SECTS.length, 5);
  const sectNames = FANREN_SECTS.map((s) => s.name);
  assert.deepStrictEqual(sectNames, ['青霜谷', '赤焰门', '百药堂', '玄阴宗', '散修盟']);

  const locked = FANREN_SECTS.filter((s) => s.singleSectLocked).map((s) => s.name);
  const free = FANREN_SECTS.filter((s) => !s.singleSectLocked).map((s) => s.name);
  assert.deepStrictEqual(locked, ['青霜谷', '赤焰门', '百药堂', '玄阴宗']);
  assert.deepStrictEqual(free, ['散修盟']);

  assert.strictEqual(FANREN_REALMS.tiers.length, 3);
  assert.strictEqual(FANREN_REALMS.antiInflationRules.length, 4);
  assert.strictEqual(FANREN_REALMS.tiers[0].lifespanCap, 110);
  assert.strictEqual(FANREN_REALMS.tiers[1].lifespanCap, 220);
  assert.strictEqual(FANREN_REALMS.tiers[2].lifespanCap, 500);
});

test('lookupFanrenEntry supports id, exact name, and normalized name lookup', () => {
  const byId = lookupFanrenEntry('eq_fubao_chixiao');
  assert.ok(byId);
  assert.strictEqual(byId.name, '符宝·赤霄剑影');
  assert.strictEqual(byId.kind, 'equipment');

  const byName = lookupFanrenEntry('筑基丹');
  assert.ok(byName);
  assert.strictEqual(byName.id, 'pill_zhuji');
  assert.strictEqual(byName.kind, 'pill');

  const byWrapped = lookupFanrenEntry('《青木长春诀》');
  assert.ok(byWrapped);
  assert.strictEqual(byWrapped.id, 'art_qingmu_changchun');
  assert.strictEqual(byWrapped.kind, 'art');

  const byArray = lookupFanrenEntry('隔绝敛气阵盘');
  assert.ok(byArray);
  assert.strictEqual(byArray.kind, 'material');

  assert.strictEqual(lookupFanrenEntry('不存在的仙器'), null);
});

test('buildFanrenCompendiumPrompt scales anti-inflation bounds by neili realm and respects blacklist', () => {
  const qiPrompt = buildFanrenCompendiumPrompt({
    currentLocation: '青松坊市·长租小院',
    playerAttributes: { neili: 20 },
    activeNpcs: ['npc_chen_qingshi'],
    npcs: { npc_chen_qingshi: { name: '陈青石', sectId: 'none', description: '炼气七层晒药老邻' } },
  });
  assert.ok(qiPrompt.includes('炼气期'));
  assert.ok(qiPrompt.includes('寿元大限110年'));
  assert.ok(qiPrompt.includes('单轮修正上限+2'));

  const foundationPrompt = buildFanrenCompendiumPrompt({
    currentLocation: '青霜谷内门洞府',
    playerAttributes: { neili: 150 },
    activeNpcs: [],
  });
  assert.ok(foundationPrompt.includes('筑基期'));
  assert.ok(foundationPrompt.includes('寿元大限220年'));
  assert.ok(foundationPrompt.includes('单轮修正上限+3'));

  const corePrompt = buildFanrenCompendiumPrompt({
    currentLocation: '沧溟拍卖行',
    playerAttributes: { neili: 350 },
    activeNpcs: [],
  });
  assert.ok(corePrompt.includes('结丹期'));
  assert.ok(corePrompt.includes('寿元大限500年'));
  assert.ok(corePrompt.includes('单轮修正上限+4'));

  const XIANXIA_BLACKLIST_RE = /叮|宿主|系统面板|签到|抽卡|氪金|属性点|经验值|法力值|血瓶|哥布林|史莱姆|瞳孔骤缩|倒吸一口凉气|桀桀|走火入魔/;
  assert.strictEqual(XIANXIA_BLACKLIST_RE.test(qiPrompt), false);
  assert.strictEqual(XIANXIA_BLACKLIST_RE.test(foundationPrompt), false);
  assert.strictEqual(XIANXIA_BLACKLIST_RE.test(corePrompt), false);
});
