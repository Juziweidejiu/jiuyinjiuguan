import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import app from '../index.js';
import { reconcileGameStateWithStory, sanitizeTrackerState } from '../../shared/gameState.js';
import { absorbSpiritStone, computeDerivedStats, sanitizePlayerDossier } from '../../shared/dossierEngine.js';
import { deductNpcPouchItems, formatActiveNpcPouchPromptBlock } from '../../shared/npcPouch.js';
import { enforceFateOutcomeGuard } from '../../shared/chaosEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAVES_DIR = path.join(__dirname, '../saves');
const STORIES_DIR = path.join(__dirname, '../stories');

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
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

test('RedTeam FEAT-012: POST /api/game/absorb-spirit-stone 边界与异常处理', async () => {
  const badIdRes = await fetch(`${baseUrl}/api/game/absorb-spirit-stone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ saveId: '../bad_path', count: 1 })
  });
  assert.equal(badIdRes.status, 400);

  const notFoundRes = await fetch(`${baseUrl}/api/game/absorb-spirit-stone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ saveId: 'nonexistent_feat012_save', count: 1 })
  });
  assert.equal(notFoundRes.status, 404);

  const wuxiaSaveId = 'feat012_redteam_wuxia';
  const xianxiaSaveId = 'feat012_redteam_xianxia';
  const wuxiaSavePath = path.join(SAVES_DIR, `${wuxiaSaveId}.json`);
  const xianxiaSavePath = path.join(SAVES_DIR, `${xianxiaSaveId}.json`);

  try {
    fs.writeFileSync(wuxiaSavePath, JSON.stringify({
      storyId: 'jiuyin_sandbox',
      gameState: {
        storyId: 'jiuyin_sandbox',
        genre: 'wuxia',
        playerAttributes: { hp: 100, silver: 20, lingli: 0 }
      }
    }), 'utf-8');

    const wuxiaRes = await fetch(`${baseUrl}/api/game/absorb-spirit-stone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveId: wuxiaSaveId, count: 1 })
    });
    assert.equal(wuxiaRes.status, 400);
    const wuxiaData = await wuxiaRes.json();
    assert.equal(wuxiaData.ok, false);
    assert.match(wuxiaData.error, /不支持/);

    fs.writeFileSync(xianxiaSavePath, JSON.stringify({
      storyId: 'fanren_xiuxian',
      gameState: {
        storyId: 'fanren_xiuxian',
        genre: 'xianxia',
        playerAttributes: { hp: 100, silver: 2, lingli: 10 },
        playerAttributeMax: { lingli: 60 },
        pendingItemEvents: ['e1', 'e2', 'e3', 'e4', 'e5']
      }
    }), 'utf-8');

    const okRes = await fetch(`${baseUrl}/api/game/absorb-spirit-stone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveId: xianxiaSaveId, count: 1 })
    });
    assert.equal(okRes.status, 200);
    const okData = await okRes.json();
    assert.equal(okData.ok, true);
    assert.equal(okData.spentSilver, 1);
    assert.equal(okData.gainedLingli, 30);
    assert.equal(okData.nextLingli, 40);
    assert.equal(okData.nextSilver, 1);
    assert.equal(okData.gameState.pendingItemEvents.length, 5);
    assert.match(okData.gameState.pendingItemEvents[4], /灵石/);

    const persisted = JSON.parse(fs.readFileSync(xianxiaSavePath, 'utf-8'));
    assert.equal(persisted.gameState.playerAttributes.silver, 1);
    assert.equal(persisted.gameState.playerAttributes.lingli, 40);

    const overRes = await fetch(`${baseUrl}/api/game/absorb-spirit-stone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveId: xianxiaSaveId, count: 2 })
    });
    assert.equal(overRes.status, 400);
    const overData = await overRes.json();
    assert.equal(overData.error, '灵石不足');
  } finally {
    if (fs.existsSync(wuxiaSavePath)) fs.unlinkSync(wuxiaSavePath);
    if (fs.existsSync(xianxiaSavePath)) fs.unlinkSync(xianxiaSavePath);
  }
});

test('RedTeam FEAT-012: 武侠剧本严格零回归与 shared/npcPouch 零 Node/DOM 依赖审计', () => {
  const sharedNpcPouchSrc = fs.readFileSync(path.join(__dirname, '../../shared/npcPouch.js'), 'utf-8');
  assert.equal(/\b(fs|path|process|window|document|localStorage)\b|node:/.test(sharedNpcPouchSrc), false);

  const clientWrapperSrc = fs.readFileSync(path.join(__dirname, '../../client/src/utils/npcPouch.js'), 'utf-8').trim();
  assert.equal(clientWrapperSrc, "export * from '../../../shared/npcPouch.js';");

  for (const storyFile of ['jiuyin_sandbox.json', 'jiuyin_mortal.json']) {
    const story = JSON.parse(fs.readFileSync(path.join(STORIES_DIR, storyFile), 'utf-8'));
    const rec = reconcileGameStateWithStory({ storyId: story.id, npcs: {} }, story);
    for (const npc of Object.values(rec.npcs || {})) {
      assert.equal(npc.equipped, undefined, `${story.id} 不应生成修仙 equipped`);
      assert.equal(npc.pouch, undefined, `${story.id} 不应生成修仙 pouch`);
    }
    const tracked = sanitizeTrackerState({
      currentLocation: rec.currentLocation,
      activeNpcs: Object.keys(rec.npcs || {}).slice(0, 1),
      npcs: {}
    }, rec);
    for (const npc of Object.values(tracked.npcs || {})) {
      assert.equal(npc.equipped, undefined);
      assert.equal(npc.pouch, undefined);
    }
    assert.equal(formatActiveNpcPouchPromptBlock(rec, story), '');
    assert.equal(absorbSpiritStone(rec, story, 1).ok, false);
  }
});

test('RedTeam FEAT-012: non-combat 剥离非法增益且不强行扣 hp；deductNpcPouchItems 边界防护', () => {
  for (const actionClass of ['craft', 'social', 'explore', 'stealth']) {
    const res = enforceFateOutcomeGuard({
      fateResult: { requiresRoll: true, tier: 'failure', actionClass },
      parsedDirector: {
        storyText: '未能成事',
        attributeChanges: { player: { hp: 6, neili: 5, injury: -2 } },
        attributeMaxChanges: { hp: 10 }
      },
      currentGameState: { playerAttributes: { hp: 80 } }
    });
    assert.equal(res.guardApplied, true);
    assert.equal(res.guardedDirector.attributeChanges.player.hp, undefined);
    assert.equal(res.guardedDirector.attributeChanges.player.neili, undefined);
    assert.equal(res.guardedDirector.attributeChanges.player.injury, undefined);
    assert.deepEqual(res.guardedDirector.attributeMaxChanges, {});
  }

  const npc = {
    id: 'npc_edge',
    name: '劫修',
    tier: 'novice',
    equipped: {
      weapon: null,
      armor: { id: 'arm_1', name: '玄铁护心镜', slot: 'armor', tier: '下品法器', stats: { def: 4 }, traits: [] }
    },
    pouch: { silver: 5, items: [], gears: [], revealed: false, looted: false }
  };
  const r = deductNpcPouchItems(npc, {
    items: ['不存在之物'],
    gears: ['玄铁护心镜'],
    silverDelta: -10
  });
  assert.deepEqual(r.deductedNames, ['玄铁护心镜']);
  assert.equal(r.nextNpc.equipped.armor, null);
  assert.equal(r.nextNpc.pouch.silver, 5);
  assert.equal(r.nextNpc.pouch.revealed, true);
  assert.equal(r.nextNpc.pouch.looted, false);

  const countClamp = absorbSpiritStone(
    { storyId: 'fanren_xiuxian', genre: 'xianxia', playerAttributes: { silver: 3, lingli: 10 }, playerAttributeMax: { lingli: 40 } },
    null,
    -5
  );
  assert.equal(countClamp.ok, true);
  assert.equal(countClamp.spentSilver, 1);
  assert.equal(countClamp.nextSilver, 2);
});

test('RedTeam FIX-017: computeDerivedStats 兼容 stats.traits 与 sanitizePlayerDossier 持久化且同件去重不重复叠加', () => {
  const opts = { genre: 'xianxia', storyId: 'fanren_xiuxian' };
  const sanitized = sanitizePlayerDossier({
    equipment: {
      weapon: { name: '青竹剑', slot: 'weapon', stats: { atk: 6 }, traits: ['破甲'] },
      armor: { name: '玄龟甲', slot: 'armor', stats: { def: 8 }, traits: ['护体'] },
      accessory: { name: '隐息玉佩', slot: 'accessory', stats: {}, traits: ['敛息', '聚灵'] }
    }
  }, opts);
  assert.deepEqual(sanitized.equipment.armor.stats.traits, ['护体']);
  assert.equal(sanitized.equipment.armor.traits, undefined);

  const afterSanitize = computeDerivedStats(sanitized, opts);
  assert.deepEqual(afterSanitize.traitBonuses, {
    armorPiercing: 4,
    cultivateBonus: 0.1,
    stealthBonus: 1,
    injuryResist: 1
  });

  // 同件法器同时存在顶层 traits 与 stats.traits 且含非法非字符串元素时，按 Set 去重不重复叠加
  const deduped = computeDerivedStats({
    equipment: {
      weapon: { traits: ['破甲', null, 123], stats: { traits: ['破甲'] } },
      armor: { traits: ['护体'], stats: { traits: ['护体'] } },
      accessory: { traits: ['聚灵', '敛息'], stats: { traits: ['聚灵', '敛息'] } }
    }
  });
  assert.deepEqual(deduped.traitBonuses, {
    armorPiercing: 4,
    cultivateBonus: 0.1,
    stealthBonus: 1,
    injuryResist: 1
  });
});
