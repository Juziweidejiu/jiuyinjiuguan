import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  readCodexOverlay,
  promoteCodexEntry,
  deleteCodexEntry,
  mergeOverlayWithCompendium,
  getCodexOverlayPath
} from '../utils/codexOverlay.js';
import {
  reconcileGameStateWithStory as serverReconcile,
  sanitizeTrackerState as serverSanitizeTracker,
  sanitizeNpcExtensions as serverSanitizeNpcExtensions
} from '../utils/gameState.js';
import {
  reconcileGameStateWithStory as clientReconcile,
  sanitizeTrackerState as clientSanitizeTracker,
  sanitizeNpcExtensions as clientSanitizeNpcExtensions
} from '../../client/src/utils/gameState.js';

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ltrpg-codex-test-'));
}

test('readCodexOverlay returns safe empty structure when missing or corrupted', (t) => {
  const tmpDir = makeTempDir();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const empty = readCodexOverlay('jiuyin_mortal', tmpDir);
  assert.deepEqual(empty, {
    storyId: 'jiuyin_mortal',
    updatedAt: null,
    npcs: [],
    equipment: [],
    items: []
  });

  const filePath = getCodexOverlayPath('jiuyin_mortal', tmpDir);
  fs.writeFileSync(filePath, '{ broken json', 'utf8');
  const recovered = readCodexOverlay('jiuyin_mortal', tmpDir);
  assert.deepEqual(recovered.npcs, []);
  assert.deepEqual(recovered.equipment, []);
  assert.deepEqual(recovered.items, []);

  fs.writeFileSync(filePath, '["not", "an", "object"]', 'utf8');
  const recoveredArr = readCodexOverlay('jiuyin_mortal', tmpDir);
  assert.deepEqual(recoveredArr.items, []);
});

test('promoteCodexEntry validates bucket/name/blacklist, normalizes codex_ ID, and cleans npc/equipment/items', (t) => {
  const tmpDir = makeTempDir();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  // 1. Invalid bucket / empty name / L0-L1 blacklist
  assert.equal(promoteCodexEntry('jiuyin_mortal', 'invalid', { name: '甲' }, tmpDir).ok, false);
  assert.equal(promoteCodexEntry('jiuyin_mortal', 'npcs', { name: '  ' }, tmpDir).ok, false);
  assert.equal(
    promoteCodexEntry('jiuyin_mortal', 'npcs', { name: '林散人', bio: '体内灵气充盈欲筑基' }, tmpDir).ok,
    false
  );
  assert.equal(
    promoteCodexEntry('jiuyin_mortal', 'equipment', { name: '飞剑', summary: '神兵' }, tmpDir).ok,
    false
  );

  // 2. NPC promotion strips session state and resets disposition/status
  const npcRes1 = promoteCodexEntry('jiuyin_mortal', 'npcs', {
    id: 'dyn_npc_chen',
    name: '陈老铁',
    title: '渡口铁匠',
    sectId: 'none',
    tier: 'elite',
    quirk: '喝酒前必先敲三下铁砧以试成色',
    teachableArts: ['五虎断门刀', '太祖长拳'],
    lootTags: ['铁锤', '碎银', '粗布', '多余标签'],
    bio: '昔年随镖局走过北地，如今在苏州渡口打铁度日。',
    disposition: 'hostile',
    status: 'dead',
    innerThought: '会话心声应剥离',
    shortTermGoal: '会话短期目标应剥离',
    longTermGoal: '会话长期目标应剥离',
    location: '破庙'
  }, tmpDir);

  assert.equal(npcRes1.ok, true);
  assert.equal(npcRes1.entry.id, 'codex_dyn_npc_chen');
  assert.equal(npcRes1.entry.tier, 'adept');
  assert.equal(npcRes1.entry.disposition, 'neutral');
  assert.equal(npcRes1.entry.status, 'alive');
  assert.deepEqual(npcRes1.entry.lootTags, ['铁锤', '碎银', '粗布']);
  assert.equal(npcRes1.entry.innerThought, undefined);
  assert.equal(npcRes1.entry.location, undefined);

  // Deduplicate/overwrite same codex_ ID
  const npcRes2 = promoteCodexEntry('jiuyin_mortal', 'npcs', {
    id: 'codex_dyn_npc_chen',
    name: '陈老铁',
    tier: 'master',
    bio: '更新后的生平'
  }, tmpDir);
  assert.equal(npcRes2.ok, true);
  assert.equal(npcRes2.overlay.npcs.length, 1);
  assert.equal(npcRes2.overlay.npcs[0].bio, '更新后的生平');

  // 3. Equipment promotion never collides with static ID (eq_paper_knife -> codex_eq_paper_knife)
  const eqRes = promoteCodexEntry('jiuyin_mortal', 'equipment', {
    id: 'eq_paper_knife',
    name: '铁匠改制短刃',
    slot: 'weapon',
    tier: '良品',
    stats: { weaponType: '刀法', atk: 10, rollMod: 1, traits: ['利刃'] },
    summary: '重新淬火打磨的精铁短刃。',
    equipped: true,
    qty: 99
  }, tmpDir);
  assert.equal(eqRes.ok, true);
  assert.equal(eqRes.entry.id, 'codex_eq_paper_knife');
  assert.equal(eqRes.entry.equipped, undefined);
  assert.equal(eqRes.entry.qty, undefined);
  assert.deepEqual(eqRes.entry.stats, { weaponType: '刀法', atk: 10, rollMod: 1, traits: ['利刃'] });

  // 4. Item promotion cleans useMode/req/effects/narrativeCue
  const itemRes = promoteCodexEntry('jiuyin_mortal', 'items', {
    name: '草乌止痛散',
    category: 'consumable',
    useMode: 'instant',
    req: { minComp: 0 },
    effects: { attrDelta: { hp: 18, injury: -8 }, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '苦涩药末咽下，伤口火辣渐退。',
    summary: '乡野郎中配制的土方伤药。',
    qty: 5
  }, tmpDir);
  assert.equal(itemRes.ok, true);
  assert.ok(itemRes.entry.id.startsWith('codex_'));
  assert.equal(itemRes.entry.useMode, 'instant');
  assert.equal(itemRes.entry.qty, undefined);

  // 5. Delete entry
  const afterDelete = deleteCodexEntry('jiuyin_mortal', 'equipment', 'codex_eq_paper_knife', tmpDir);
  assert.equal(afterDelete.equipment.length, 0);
  assert.equal(afterDelete.npcs.length, 1);
  assert.equal(afterDelete.items.length, 1);
});

test('mergeOverlayWithCompendium shallow-merges equipment/items without overwriting static IDs', () => {
  const base = {
    gears: [{ id: 'eq_paper_knife', name: '裁纸短刀', slot: 'weapon' }],
    items: [{ id: 'item_jinchuang', name: '金创伤药', category: 'consumable' }]
  };
  const overlay = {
    equipment: [
      { id: 'eq_paper_knife', name: '企图覆盖静态装备', slot: 'weapon' },
      { id: 'codex_dyn_eq_1', name: '玄铁手刺', slot: 'weapon', tier: '百炼' }
    ],
    items: [
      { id: 'item_jinchuang', name: '企图覆盖静态物品', category: 'consumable' },
      { id: 'codex_dyn_item_1', name: '桂花酒', category: 'consumable' }
    ]
  };

  const merged = mergeOverlayWithCompendium(base, overlay);
  assert.equal(merged.gears.length, 2);
  assert.equal(merged.gears[0].name, '裁纸短刀');
  assert.equal(merged.gears[1].id, 'codex_dyn_eq_1');
  assert.equal(merged.items.length, 2);
  assert.equal(merged.items[0].name, '金创伤药');
  assert.equal(merged.items[1].id, 'codex_dyn_item_1');
  // Base untouched
  assert.equal(base.gears.length, 1);
  assert.equal(base.items.length, 1);
});

test('reconcileGameStateWithStory backfills activeBuffs, pendingItemEvents, and story-defined notoriety', () => {
  const mortalStory = {
    id: 'jiuyin_mortal',
    enableDossier: true,
    globalAttributes: [
      { key: 'hp', name: '气血', default: 100, min: 0, max: 100, hardMax: 5000 },
      { key: 'notoriety', name: '江湖风声', default: 0, min: 0, max: 100 }
    ],
    npcTemplates: []
  };
  const legacyMortalSave = {
    storyId: 'jiuyin_mortal',
    playerAttributes: { hp: 85 }
  };

  const sState = serverReconcile(structuredClone(legacyMortalSave), mortalStory);
  const cState = clientReconcile(structuredClone(legacyMortalSave), mortalStory);

  for (const st of [sState, cState]) {
    assert.deepEqual(st.activeBuffs, []);
    assert.deepEqual(st.pendingItemEvents, []);
    assert.equal(st.playerAttributes.hp, 85);
    assert.equal(st.playerAttributes.notoriety, 0);
  }

  // Legacy non-notoriety story should NOT have notoriety forced
  const oldStory = {
    id: 'jiuyin_sandbox',
    enableDossier: true,
    globalAttributes: [
      { key: 'hp', name: '气血', default: 100, min: 0, max: 100 }
    ],
    npcTemplates: []
  };
  const oldSave = { storyId: 'jiuyin_sandbox', playerAttributes: { hp: 90 } };
  const sOld = serverReconcile(structuredClone(oldSave), oldStory);
  const cOld = clientReconcile(structuredClone(oldSave), oldStory);
  for (const st of [sOld, cOld]) {
    assert.equal(st.playerAttributes.notoriety, undefined);
    assert.deepEqual(st.activeBuffs, []);
    assert.deepEqual(st.pendingItemEvents, []);
  }
});

test('sanitizeTrackerState enforces starter-area realm lock and teachableArts tier caps on both server and client', () => {
  const basePrev = {
    currentLocation: '苏州城郊·暮色之村破庙',
    npcs: {}
  };
  const longQuirk = '甲'.repeat(80);

  // 1. Starter village + dyn_ prefix clamps grandmaster -> adept, caps teachableArts to 2, lootTags to 3, quirk to 60
  const trackedStarter = {
    currentLocation: '暮色之村村口',
    npcs: {
      dyn_stranger: {
        location: '村口老槐树下',
        tier: 'grandmaster',
        sectId: 'shaolin',
        quirk: longQuirk,
        teachableArts: ['罗汉拳', '达摩棍法', '易筋经'],
        lootTags: ['旧酒壶', '碎银', '草药', '多余']
      },
      dyn_peddler: {
        location: '破庙外',
        tier: 'grassroots',
        teachableArts: ['太祖长拳', '五虎断门刀'],
        lootTags: ['干粮']
      }
    },
    newNpc: {
      id: 'dyn_monk',
      name: '游方僧',
      tier: 'master',
      sectId: 'shaolin',
      quirk: '低眉捻珠',
      teachableArts: ['罗汉拳', '达摩棍法', '金刚掌'],
      lootTags: ['木鱼', '禅杖']
    }
  };

  for (const fn of [serverSanitizeTracker, clientSanitizeTracker]) {
    const out = fn(trackedStarter, basePrev);
    assert.equal(out.npcs.dyn_stranger.tier, 'adept');
    assert.equal(out.npcs.dyn_stranger.sectId, 'shaolin');
    assert.equal(out.npcs.dyn_stranger.quirk.length, 60);
    assert.deepEqual(out.npcs.dyn_stranger.teachableArts, ['罗汉拳', '达摩棍法']);
    assert.deepEqual(out.npcs.dyn_stranger.lootTags, ['旧酒壶', '碎银', '草药']);

    assert.equal(out.npcs.dyn_peddler.tier, 'mortal');
    assert.equal(out.npcs.dyn_peddler.sectId, 'none');
    assert.deepEqual(out.npcs.dyn_peddler.teachableArts, ['太祖长拳']);

    assert.equal(out.newNpc.tier, 'adept');
    assert.deepEqual(out.newNpc.teachableArts, ['罗汉拳', '达摩棍法']);
  }

  // 2. Outside starter area allows grandmaster and >2 teachableArts; novice caps at 1
  const outsidePrev = { currentLocation: '嵩山少室山脚', npcs: {} };
  const trackedOutside = {
    currentLocation: '苏州太湖画舫',
    npcs: {
      dyn_hermit: {
        tier: 'grandmaster',
        teachableArts: ['九阴白骨爪', '摧心掌', '大伏魔拳']
      },
      dyn_apprentice: {
        tier: 'novice',
        teachableArts: ['太祖长拳', '基础吐纳']
      }
    }
  };

  for (const fn of [serverSanitizeTracker, clientSanitizeTracker]) {
    const out = fn(trackedOutside, outsidePrev);
    assert.equal(out.npcs.dyn_hermit.tier, 'grandmaster');
    assert.equal(out.npcs.dyn_hermit.teachableArts.length, 3);
    assert.equal(out.npcs.dyn_apprentice.tier, 'novice');
    assert.deepEqual(out.npcs.dyn_apprentice.teachableArts, ['太祖长拳']);
  }
});

test('promoteCodexEntry preserves Chinese characters in dynamic IDs without collapsing or overwriting', (t) => {
  const tmpDir = makeTempDir();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const eq1 = promoteCodexEntry('jiuyin_mortal', 'equipment', {
    id: 'dyn_eq_玄铁重剑',
    name: '玄铁重剑',
    slot: 'weapon',
    tier: '奇珍',
    stats: { atk: 24, rollMod: 2 }
  }, tmpDir);
  const eq2 = promoteCodexEntry('jiuyin_mortal', 'equipment', {
    id: 'dyn_eq_青钢短刀',
    name: '青钢短刀',
    slot: 'weapon',
    tier: '良品',
    stats: { atk: 10, rollMod: 1 }
  }, tmpDir);

  assert.equal(eq1.ok, true);
  assert.equal(eq2.ok, true);
  assert.equal(eq1.entry.id, 'codex_dyn_eq_玄铁重剑');
  assert.equal(eq2.entry.id, 'codex_dyn_eq_青钢短刀');
  assert.equal(eq2.overlay.equipment.length, 2);
  // 剥离 codex_ 前缀后可准确还原原始 ID（匹配 App.jsx extractCodexOverlayIds）
  assert.equal(eq1.entry.id.slice(6), 'dyn_eq_玄铁重剑');
  assert.equal(eq2.entry.id.slice(6), 'dyn_eq_青钢短刀');

  const it1 = promoteCodexEntry('jiuyin_mortal', 'items', {
    id: 'dyn_item_玉露丸',
    name: '玉露丸',
    category: 'consumable',
    useMode: 'instant'
  }, tmpDir);
  const it2 = promoteCodexEntry('jiuyin_mortal', 'items', {
    id: 'dyn_item_百草膏',
    name: '百草膏',
    category: 'consumable',
    useMode: 'instant'
  }, tmpDir);

  assert.equal(it1.ok, true);
  assert.equal(it2.ok, true);
  assert.equal(it1.entry.id, 'codex_dyn_item_玉露丸');
  assert.equal(it2.entry.id, 'codex_dyn_item_百草膏');
  assert.equal(it2.overlay.items.length, 2);
});

test('promoteCodexEntry falls back to hash for symbol-only IDs and stays idempotent for prefixed Chinese IDs', (t) => {
  const tmpDir = makeTempDir();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const sym1 = promoteCodexEntry('jiuyin_mortal', 'items', {
    id: '***',
    name: '无名药丸',
    category: 'consumable',
    useMode: 'instant'
  }, tmpDir);
  const sym2 = promoteCodexEntry('jiuyin_mortal', 'items', {
    id: 'codex_dyn_item_倚天碎片',
    name: '倚天碎片',
    category: 'quest',
    useMode: 'passive'
  }, tmpDir);

  assert.equal(sym1.ok, true);
  assert.match(sym1.entry.id, /^codex_[0-9a-f]{10}$/);
  assert.equal(sym2.ok, true);
  assert.equal(sym2.entry.id, 'codex_dyn_item_倚天碎片');
  assert.equal(sym2.overlay.items.length, 2);
});

test('server & client sanitizeNpcExtensions enforce invalid tier fallback and mortal teachableArts cap', () => {
  const raw = {
    tier: 'immortal',
    sectId: '   ',
    quirk: '常年隐居深巷',
    teachableArts: ['绝世神功', '九阴真经'],
    lootTags: ['银票', '药膏', '干粮', '多余标签']
  };
  const ctx = { id: 'dyn_peddler', currentLocation: '暮色之村茶摊', isNewNpc: true };
  const sOut = serverSanitizeNpcExtensions(raw, {}, ctx);
  const cOut = clientSanitizeNpcExtensions(raw, {}, ctx);

  assert.deepEqual(sOut, cOut);
  assert.equal(sOut.tier, 'mortal');
  assert.equal(sOut.sectId, 'none');
  assert.deepEqual(sOut.teachableArts, ['绝世神功']);
  assert.deepEqual(sOut.lootTags, ['银票', '药膏', '干粮']);
});

test('codexOverlay isolates blacklist for fanren_xiuxian, supports xianxia 4 gear tiers and item categories, while wuxia keeps blocking xianxia terms', (t) => {
  const tmpDir = makeTempDir();
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  // 1. 武侠剧本继续严拦修仙词
  assert.equal(
    promoteCodexEntry('jiuyin_sandbox', 'equipment', {
      name: '青竹飞剑',
      slot: 'weapon',
      tier: '下品法器',
      summary: '蕴含灵气的低阶法宝'
    }, tmpDir).ok,
    false
  );

  // 2. fanren_xiuxian 放行古典修仙词，但仍拦系统/出戏/油腻词
  assert.equal(
    promoteCodexEntry('fanren_xiuxian', 'items', {
      name: '系统签到礼包',
      summary: '恭喜宿主领取经验值'
    }, tmpDir).ok,
    false
  );

  // 3. 收录修仙 4 档法器/符宝/法宝
  for (const [id, name, tier] of [
    ['eq_qingzhu', '青竹飞剑', '下品法器'],
    ['eq_zimu', '子母追魂刃', '上品法器'],
    ['eq_chixiao', '符宝·赤霄剑影', '符宝'],
    ['eq_qinglian', '青莲本命剑阵', '法宝']
  ]) {
    const res = promoteCodexEntry('fanren_xiuxian', 'equipment', {
      id,
      name,
      slot: 'weapon',
      tier,
      stats: { weaponType: '飞剑', atk: 12, rollMod: 1 },
      summary: '引灵力催动的古修器物'
    }, tmpDir);
    assert.equal(res.ok, true, `应允许收录修仙装备 ${name}`);
    assert.equal(res.entry.tier, tier);
  }

  // 4. 收录修仙丹药 / 符箓 / 玉简 / 阵盘与修仙 NPC
  const pillRes = promoteCodexEntry('fanren_xiuxian', 'items', {
    name: '黄龙丹',
    category: '丹药',
    effects: { attrDelta: { neili: 20, injury: 4 } },
    summary: '炼气期日常吐纳灵丹'
  }, tmpDir);
  assert.equal(pillRes.ok, true);
  assert.equal(pillRes.entry.category, 'consumable');
  assert.equal(pillRes.entry.useMode, 'instant');

  const talismanRes = promoteCodexEntry('fanren_xiuxian', 'items', {
    name: '火弹符',
    category: '符箓',
    effects: { combatBuff: { rollMod: 1, tag: '火弹符', actionClass: 'conflict' } },
    summary: '瞬发赤红火球的初阶攻击符箓'
  }, tmpDir);
  assert.equal(talismanRes.ok, true);
  assert.equal(talismanRes.entry.category, 'consumable');
  assert.equal(talismanRes.entry.useMode, 'combat_buff');
  assert.equal(talismanRes.entry.effects.nextRollBuff.actionClass, 'conflict');

  const slipRes = promoteCodexEntry('fanren_xiuxian', 'items', {
    name: '古修残缺玉简',
    category: '玉简',
    effects: { unlockArtId: 'ng_guixi' }
  }, tmpDir);
  assert.equal(slipRes.ok, true);
  assert.equal(slipRes.entry.category, 'manual');
  assert.equal(slipRes.entry.useMode, 'study');

  const arrayRes = promoteCodexEntry('fanren_xiuxian', 'items', {
    name: '小聚灵阵盘',
    category: '阵盘',
    summary: '耗下品灵石引动天地灵气'
  }, tmpDir);
  assert.equal(arrayRes.ok, true);
  assert.equal(arrayRes.entry.category, 'curio');
  assert.equal(arrayRes.entry.useMode, 'curio');

  const npcRes = promoteCodexEntry('fanren_xiuxian', 'npcs', {
    name: '赵严',
    sectId: 'qingshuang',
    tier: '筑基后期',
    quirk: '极重门规，对勤勉弟子暗中照拂',
    teachableArts: ['厚土灵盾术', '青元剑芒'],
    lootTags: ['青竹飞剑', '筑基丹线索'],
    bio: '青霜谷外门执事，守山门检验灵根与灵石账册。'
  }, tmpDir);
  assert.equal(npcRes.ok, true);
  assert.equal(npcRes.entry.tier, 'adept');
});

test('gameState (server & client) enforces 青松坊市 starter realm lock and reconciles genre: xianxia', () => {
  const ctxMarket = { id: 'dyn_market_elder', currentLocation: '青松坊市·百宝阁', isNewNpc: true, genre: 'xianxia', storyId: 'fanren_xiuxian' };
  const sMarket = serverSanitizeNpcExtensions({ tier: '元婴', teachableArts: ['A', 'B', 'C'] }, {}, ctxMarket);
  const cMarket = clientSanitizeNpcExtensions({ tier: '元婴', teachableArts: ['A', 'B', 'C'] }, {}, ctxMarket);
  assert.deepEqual(sMarket, cMarket);
  assert.equal(sMarket.tier, 'adept');
  assert.deepEqual(sMarket.teachableArts, ['A', 'B']);

  const ctxOutside = { id: 'dyn_sea_elder', currentLocation: '沧溟拍卖行', isNewNpc: true, genre: 'xianxia', storyId: 'fanren_xiuxian' };
  const sOutside = serverSanitizeNpcExtensions({ tier: '元婴', teachableArts: ['A', 'B', 'C'] }, {}, ctxOutside);
  const cOutside = clientSanitizeNpcExtensions({ tier: '元婴', teachableArts: ['A', 'B', 'C'] }, {}, ctxOutside);
  assert.deepEqual(sOutside, cOutside);
  assert.equal(sOutside.tier, 'grandmaster');
  assert.equal(sOutside.teachableArts.length, 3);

  const trackedResS = serverSanitizeTracker(
    { currentLocation: '青松坊市早市', npcs: { dyn_rogue: { tier: 'grandmaster', teachableArts: ['法1', '法2', '法3'] } } },
    { storyId: 'fanren_xiuxian', genre: 'xianxia', currentLocation: '青松坊市', npcs: {} }
  );
  const trackedResC = clientSanitizeTracker(
    { currentLocation: '青松坊市早市', npcs: { dyn_rogue: { tier: 'grandmaster', teachableArts: ['法1', '法2', '法3'] } } },
    { storyId: 'fanren_xiuxian', genre: 'xianxia', currentLocation: '青松坊市', npcs: {} }
  );
  assert.equal(trackedResS.npcs.dyn_rogue.tier, 'adept');
  assert.equal(trackedResC.npcs.dyn_rogue.tier, 'adept');

  const xianxiaStory = {
    id: 'fanren_xiuxian',
    genre: 'xianxia',
    enableDossier: true,
    globalAttributes: [
      { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
      { key: 'neili', name: '法力', default: 15, min: 0, max: 120, hardMax: 600 },
      { key: 'lifespan', name: '寿元', default: 110, min: 0, max: 110, hardMax: 800 }
    ],
    npcTemplates: [
      { id: 'npc_chen', name: '陈青石', description: '青松小院邻居散修', tier: 'novice', sectId: 'none', disposition: 'friendly' }
    ]
  };
  const save = {
    storyId: 'fanren_xiuxian',
    playerAttributes: { hp: 90, neili: 20 },
    playerDossier: {
      equipment: { weapon: { id: 'eq_qingzhu', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', gearBonus: 12, stats: { weaponType: '飞剑', atk: 4, rollMod: 1, traits: ['聚灵'] } }, armor: null, accessory: null },
      bag: { gears: [], items: [{ id: 'it_fu', name: '火弹符', category: '符箓', qty: 3 }] }
    }
  };
  const sRec = serverReconcile(structuredClone(save), xianxiaStory);
  const cRec = clientReconcile(structuredClone(save), xianxiaStory);
  for (const st of [sRec, cRec]) {
    assert.equal(st.genre, 'xianxia');
    assert.equal(st.playerAttributes.lifespan, 110);
    assert.equal(st.npcs.npc_chen.tier, 'novice');
    assert.equal(st.npcs.npc_chen.disposition, 'friendly');
    assert.equal(st.playerDossier.equipment.weapon.stats.weaponType, '飞剑');
    assert.deepEqual(st.playerDossier.equipment.weapon.stats.traits, ['聚灵']);
    assert.equal(st.playerDossier.bag.items[0].category, 'consumable');
  }
});
