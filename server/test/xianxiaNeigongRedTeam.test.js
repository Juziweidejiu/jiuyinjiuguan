import test, { before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../index.js';
import { createFanrenCompendiumLookup } from '../utils/fanrenCompendium.js';
import {
  discardDossierItem,
  computeNeigongLayerByNeili,
  syncXianxiaNeigongLayers,
  previewNeigongRespec,
  respecActiveNeigong,
  advanceSpellProficiency,
  getSpellProficiencyInfo
} from '../utils/dossierEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAVES_DIR = path.join(__dirname, '../saves');
const fanrenLookup = createFanrenCompendiumLookup();

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://localhost:${port}`;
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

test('discardDossierItem preserves xianxia spell weapon="法器" when xianxia options are passed', () => {
  const dossier = {
    martialArts: [
      {
        id: 'spell_lingmu_konghuo',
        name: '灵木控火术',
        sect: '散修',
        weapon: '法器',
        element: '木火',
        role: '攻伐术法',
        layer: 1,
        proficiency: 25,
        moves: { real: [{ id: 'mv_1', name: '灵火指' }], feint: [], parry: [], rage: [] }
      }
    ],
    neigong: { activeId: 'art_qingmu_changchun', learned: [{ id: 'art_qingmu_changchun', name: '青木长春诀', layer: 2 }] },
    equipment: { weapon: null, armor: null, accessory: null },
    bag: {
      gears: [],
      items: [{ id: 'it_trash', name: '破损灵石袋', category: 'curio', qty: 1 }]
    }
  };

  const res = discardDossierItem(dossier, 'it_trash', 'all', { storyId: 'fanren_xiuxian', genre: 'xianxia' });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.nextDossier.bag.items.length, 0);
  assert.strictEqual(res.nextDossier.martialArts[0].weapon, '法器', '修仙模式下术法 weapon 不可被洗成拳脚');
  assert.strictEqual(res.nextDossier.martialArts[0].proficiency, 25);
});

test('computeNeigongLayerByNeili and syncXianxiaNeigongLayers sync active layer monotonically up to 9', () => {
  assert.strictEqual(computeNeigongLayerByNeili(0, 150), 1);
  assert.strictEqual(computeNeigongLayerByNeili(75, 150), 5);
  assert.strictEqual(computeNeigongLayerByNeili(150, 150), 9);
  assert.strictEqual(computeNeigongLayerByNeili(300, 150), 9);

  const state = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { neili: 80 },
    playerDossier: {
      neigong: {
        activeId: 'art_qingmu_changchun',
        learned: [
          { id: 'art_qingmu_changchun', name: '青木长春诀', layer: 1 },
          { id: 'art_gengjin_yangjian', name: '庚金养剑录', layer: 2 }
        ]
      }
    }
  };

  const synced = syncXianxiaNeigongLayers(state, fanrenLookup);
  const active = synced.playerDossier.neigong.learned.find((n) => n.id === 'art_qingmu_changchun');
  const inactive = synced.playerDossier.neigong.learned.find((n) => n.id === 'art_gengjin_yangjian');
  assert.strictEqual(active.layer, computeNeigongLayerByNeili(80, 150));
  assert.strictEqual(active.maxNeili, 150);
  assert.strictEqual(active.cultivationRate, 1.15);
  assert.strictEqual(inactive.layer, 2, '非主修功法层数不应被主修修为强改');

  // 单调不降：已修至 7 重时即便修为回落也不倒退
  const higherState = {
    ...synced,
    playerAttributes: { neili: 10 },
    playerDossier: {
      neigong: {
        activeId: 'art_qingmu_changchun',
        learned: [{ ...active, layer: 7 }]
      }
    }
  };
  const syncedAgain = syncXianxiaNeigongLayers(higherState, fanrenLookup);
  assert.strictEqual(syncedAgain.playerDossier.neigong.learned[0].layer, 7);
});

test('previewNeigongRespec & respecActiveNeigong cover same/cross/conflict, majorFloor, peakNeili, and requirements gate', () => {
  const buildState = ({ neili = 160, karma = 0, injury = 5, activeId = 'art_qingmu_changchun', learned }) => ({
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    playerAttributes: { neili, karma, injury },
    playerAttributeMax: { neili: 300, injury: 100, karma: 100 },
    activeBuffs: [],
    pendingItemEvents: [],
    playerDossier: {
      neigong: { activeId, learned }
    }
  });

  // 1) 同源进阶：青木长春诀(木) -> 枯荣生生经(木)，85% 保留 + 重修根基厚实 Buff，无道伤
  const sameState = buildState({
    neili: 160,
    learned: [
      { id: 'art_qingmu_changchun', name: '青木长春诀', layer: 8 },
      { id: 'art_kurong_shengsheng', name: '枯荣生生经', layer: 1 }
    ]
  });
  const samePreview = previewNeigongRespec(sameState, 'art_kurong_shengsheng', fanrenLookup);
  assert.strictEqual(samePreview.ok, true);
  assert.strictEqual(samePreview.type, 'same');
  assert.strictEqual(samePreview.keepRate, 0.85);
  assert.strictEqual(samePreview.injuryDelta, 0);
  assert.strictEqual(samePreview.grantRootBuff, true);
  assert.strictEqual(samePreview.nextNeili, 136);

  const sameRes = respecActiveNeigong(sameState, 'art_kurong_shengsheng', fanrenLookup);
  assert.strictEqual(sameRes.ok, true);
  assert.strictEqual(sameRes.nextGameState.playerAttributes.neili, 136);
  assert.strictEqual(sameRes.nextGameState.peakNeili, 160);
  assert.strictEqual(sameRes.nextGameState.playerDossier.neigong.activeId, 'art_kurong_shengsheng');
  assert.ok(sameRes.nextGameState.activeBuffs.some((b) => b.tag === '重修根基厚实' && b.rollMod === 1 && b.actionClass === 'breakthrough'));

  // 2) 跨脉转修：青木长春诀(木) -> 赤砂炼火经(火)，75% 保留 + 道伤 8
  const crossState = buildState({
    neili: 200,
    learned: [
      { id: 'art_qingmu_changchun', name: '青木长春诀', layer: 9 },
      { id: 'art_chisha_lianhuo', name: '赤砂炼火经', layer: 1 }
    ]
  });
  const crossRes = respecActiveNeigong(crossState, 'art_chisha_lianhuo', fanrenLookup);
  assert.strictEqual(crossRes.ok, true);
  assert.strictEqual(crossRes.preview.type, 'cross');
  assert.strictEqual(crossRes.preview.keepRate, 0.75);
  assert.strictEqual(crossRes.preview.injuryDelta, 8);
  assert.strictEqual(crossRes.nextGameState.playerAttributes.neili, 150);
  assert.strictEqual(crossRes.nextGameState.playerAttributes.injury, 13);

  // 3) 改道重修（正转魔）+ 大境界保底：筑基 110 转白骨化魔经(魔，minKarma: 30)
  // 先测不满足 minKarma: 30 时拦截
  const blockedKarmaState = buildState({
    neili: 110,
    karma: 10,
    learned: [
      { id: 'art_qingmu_changchun', name: '青木长春诀', layer: 7 },
      { id: 'art_baigu_huamo', name: '白骨化魔经', layer: 1 }
    ]
  });
  const blockedRes = previewNeigongRespec(blockedKarmaState, 'art_baigu_huamo', fanrenLookup);
  assert.strictEqual(blockedRes.ok, false);
  assert.ok(blockedRes.reason.includes('煞气不足'));

  // 满足 minKarma: 30 后执行：60% 折算 66，触发筑基大境界保底 100，道伤 +15，煞气 +5
  const demonicState = buildState({
    neili: 110,
    karma: 35,
    injury: 4,
    learned: [
      { id: 'art_qingmu_changchun', name: '青木长春诀', layer: 7 },
      { id: 'art_baigu_huamo', name: '白骨化魔经', layer: 1 }
    ]
  });
  const demonicRes = respecActiveNeigong(demonicState, 'art_baigu_huamo', fanrenLookup);
  assert.strictEqual(demonicRes.ok, true);
  assert.strictEqual(demonicRes.preview.type, 'conflict');
  assert.strictEqual(demonicRes.preview.keepRate, 0.60);
  assert.strictEqual(demonicRes.preview.majorFloor, 100);
  assert.strictEqual(demonicRes.preview.nextNeili, 100, '筑基 110 转修不可跌落炼气，必须保底 100');
  assert.strictEqual(demonicRes.nextGameState.playerAttributes.neili, 100);
  assert.strictEqual(demonicRes.nextGameState.playerAttributes.injury, 19);
  assert.strictEqual(demonicRes.nextGameState.playerAttributes.karma, 40);
  assert.strictEqual(demonicRes.nextGameState.peakNeili, 110);
});

test('advanceSpellProficiency caps practice at 45 (大成) and allows combat to reach 75 (圆满) and 100 (化境)', () => {
  const gs = {
    playerDossier: {
      martialArts: [
        {
          id: 'art_lihuo_zhi',
          name: '离火指',
          proficiency: 40,
          moves: { real: [{ id: 'mv_1', name: '凝火点穴' }], feint: [], parry: [], rage: [] }
        }
      ]
    }
  };

  // 演练冲至 45 封顶（大成）
  const p1 = advanceSpellProficiency(gs, '我在院中静心演练离火指', { mode: 'auto', rollOutcome: 'high' });
  assert.strictEqual(p1.updated.length, 1);
  assert.strictEqual(p1.updated[0].mode, 'practice');
  assert.strictEqual(gs.playerDossier.martialArts[0].proficiency, 45);
  assert.strictEqual(p1.updated[0].cappedByPractice, true);
  assert.strictEqual(getSpellProficiencyInfo(45).label, '大成');

  // 45 后继续演练硬封顶 0 增长并提示需实战破限
  const p2 = advanceSpellProficiency(gs, '继续打磨参悟离火指', { mode: 'practice', rollOutcome: 'high' });
  assert.strictEqual(p2.updated[0].delta, 0);
  assert.strictEqual(p2.updated[0].cappedByPractice, true);
  assert.ok(p2.notes[0].includes('实战斗法'));

  // 实战斗法突破至圆满(75+) 与 化境(100)
  gs.playerDossier.martialArts[0].proficiency = 70;
  const c1 = advanceSpellProficiency(gs, '与魔修斗法，施展凝火点穴击杀强敌', { mode: 'auto', rollOutcome: 'mid' });
  assert.strictEqual(c1.updated[0].mode, 'combat');
  assert.strictEqual(gs.playerDossier.martialArts[0].proficiency, 80);
  assert.strictEqual(c1.updated[0].tierLabel, '圆满');
  assert.strictEqual(c1.updated[0].upgraded, true);

  gs.playerDossier.martialArts[0].proficiency = 94;
  const c2 = advanceSpellProficiency(gs, '生死激战中祭出离火指反杀妖兽', { mode: 'combat', rollOutcome: 'high' });
  assert.strictEqual(gs.playerDossier.martialArts[0].proficiency, 100);
  assert.strictEqual(c2.updated[0].tierLabel, '化境');
});

test('POST /api/dossier/respec-neigong and POST /api/dossier/discard-item work end-to-end and clean up temp save', async () => {
  const tempStoryId = `qa_respec_tmp_${Date.now()}`;
  const savePath = path.join(SAVES_DIR, `${tempStoryId}.json`);
  const initialSave = {
    storyId: tempStoryId,
    gameState: {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { neili: 120, karma: 0, injury: 0 },
      playerAttributeMax: { neili: 300, injury: 100, karma: 100 },
      activeBuffs: [],
      pendingItemEvents: [],
      playerDossier: {
        martialArts: [
          {
            id: 'spell_test',
            name: '离火指',
            weapon: '法器',
            element: '火',
            role: '攻伐术法',
            layer: 1,
            proficiency: 20,
            moves: { real: [{ id: 'm1', name: '离火点杀' }], feint: [], parry: [], rage: [] }
          }
        ],
        neigong: {
          activeId: 'art_qingmu_changchun',
          learned: [
            { id: 'art_qingmu_changchun', name: '青木长春诀', layer: 6 },
            { id: 'art_kurong_shengsheng', name: '枯荣生生经', layer: 1 }
          ]
        },
        equipment: { weapon: null, armor: null, accessory: null },
        bag: {
          gears: [],
          items: [{ id: 'it_drop_me', name: '废弃符纸', category: 'curio', qty: 1 }]
        }
      }
    }
  };

  fs.writeFileSync(savePath, JSON.stringify(initialSave, null, 2), 'utf-8');
  try {
    // 1) preview=true 不修改存档
    const prevRes = await fetch(`${baseUrl}/api/dossier/respec-neigong`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: tempStoryId, neigongId: 'art_kurong_shengsheng', preview: true })
    });
    assert.strictEqual(prevRes.status, 200);
    const prevData = await prevRes.json();
    assert.strictEqual(prevData.ok, true);
    assert.strictEqual(prevData.preview.type, 'same');
    assert.strictEqual(prevData.preview.nextNeili, 102);

    // 2) preview=false 执行转修并持久化
    const execRes = await fetch(`${baseUrl}/api/dossier/respec-neigong`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: tempStoryId, neigongId: 'art_kurong_shengsheng', preview: false })
    });
    assert.strictEqual(execRes.status, 200);
    const execData = await execRes.json();
    assert.strictEqual(execData.ok, true);
    assert.strictEqual(execData.gameState.playerDossier.neigong.activeId, 'art_kurong_shengsheng');
    assert.strictEqual(execData.gameState.playerAttributes.neili, 102);
    assert.strictEqual(execData.gameState.peakNeili, 120);

    // 3) discard-item 丢弃物品且不把修仙术法 weapon='法器' 洗成 '拳脚'
    const discardRes = await fetch(`${baseUrl}/api/dossier/discard-item`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: tempStoryId, itemId: 'it_drop_me', qty: 'all' })
    });
    assert.strictEqual(discardRes.status, 200);
    const discardData = await discardRes.json();
    assert.strictEqual(discardData.ok, true);
    assert.strictEqual(discardData.gameState.playerDossier.bag.items.length, 0);
    assert.strictEqual(discardData.gameState.playerDossier.martialArts[0].weapon, '法器');

    // 4) 异常参数校验
    const badRes = await fetch(`${baseUrl}/api/dossier/respec-neigong`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyId: '../evil', neigongId: 'art_kurong_shengsheng' })
    });
    assert.strictEqual(badRes.status, 400);
  } finally {
    if (fs.existsSync(savePath)) fs.unlinkSync(savePath);
  }
});
