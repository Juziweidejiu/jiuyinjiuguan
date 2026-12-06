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
