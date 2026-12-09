import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FANREN_ARTS,
  FANREN_EQUIPMENT,
  FANREN_TALISMANS,
  FANREN_PILLS,
  FANREN_ARRAYS_AND_MATERIALS,
  FANREN_HERB_SEEDS,
  FANREN_TRADE_CHANNELS,
  createFanrenCompendiumLookup,
  estimateItemPrice,
  formatPriceAnchorPrompt
} from '../utils/fanrenCompendium.js';
import {
  createDefaultXianxiaAbode,
  deployAbodeFormation,
  plantAbodeHerb,
  harvestAbodeHerb,
  advanceAbodeTurn,
  getAbodeDefenseProfile,
  formatAbodeLockPrompt
} from '../utils/dossierEngine.js';
import { evaluateChaosOracle } from '../utils/chaosEngine.js';

test('fanrenCompendium: all 100 compendium entries have valid priceRange [min, max]', () => {
  const allEntries = [
    ...FANREN_ARTS,
    ...FANREN_EQUIPMENT,
    ...FANREN_TALISMANS,
    ...FANREN_PILLS,
    ...FANREN_ARRAYS_AND_MATERIALS
  ];
  assert.equal(allEntries.length, 100, `expected 100 entries, got ${allEntries.length}`);
  for (const entry of allEntries) {
    assert.ok(Array.isArray(entry.priceRange) && entry.priceRange.length === 2, `${entry.id} missing priceRange`);
    const [min, max] = entry.priceRange;
    assert.ok(Number.isFinite(min) && min > 0, `${entry.id} invalid min price: ${min}`);
    assert.ok(Number.isFinite(max) && max >= min, `${entry.id} invalid max price: ${max} < ${min}`);
  }
  const anchor = formatPriceAnchorPrompt();
  assert.ok(anchor.includes('青松坊市物价锚点') && anchor.includes('下品灵石'));
});

test('estimateItemPrice: compendium lookup, LLM custom fallback, and trade channel ratios', () => {
  const lookup = createFanrenCompendiumLookup();

  // 1) 词典查表覆盖五大品类：法器、丹药、符箓、功法、阵盘
  const gearEst = estimateItemPrice({ id: 'eq_qingzhu_feijian', name: '青竹飞剑' }, lookup);
  assert.equal(gearEst.source, 'compendium');
  assert.deepEqual([gearEst.min, gearEst.max], [22, 36]);
  assert.equal(gearEst.buybackMid, Math.max(1, Math.round(gearEst.mid * FANREN_TRADE_CHANNELS.shopBuyback)));
  assert.equal(gearEst.blackMarketMid, Math.max(1, Math.round(gearEst.mid * FANREN_TRADE_CHANNELS.blackMarket)));

  const pillEst = estimateItemPrice({ id: 'pill_zhuji', name: '筑基丹' }, lookup);
  assert.equal(pillEst.source, 'compendium');
  assert.deepEqual([pillEst.min, pillEst.max], [500, 800]);
  assert.equal(pillEst.buybackMid, Math.round(650 * 0.6));
  assert.equal(pillEst.blackMarketMid, Math.round(650 * 0.45));

  const talEst = estimateItemPrice({ id: 'tal_huodan', name: '火弹符' }, lookup);
  assert.equal(talEst.source, 'compendium');
  assert.deepEqual([talEst.min, talEst.max], [4, 7]);

  const artEst = estimateItemPrice({ id: 'art_qingmu_changchun', name: '青木长春诀' }, lookup);
  assert.equal(artEst.source, 'compendium');
  assert.ok(artEst.min > 0 && artEst.max >= artEst.min);

  const arrayEst = estimateItemPrice({ name: '小聚灵阵盘' }, lookup);
  assert.equal(arrayEst.source, 'compendium');
  assert.ok(arrayEst.min >= 30 && arrayEst.max >= arrayEst.min);

  // 2) LLM 自创物品兜底估价（含品类、品阶、残缺折价）
  const customGear = estimateItemPrice({ id: 'dyn_eq_xuanfeng', name: '玄风灵刃', slot: 'weapon', tier: '2档·上品' }, lookup);
  assert.equal(customGear.source, 'fallback');
  assert.deepEqual([customGear.min, customGear.max], [100, 200]);

  const brokenManual = estimateItemPrice({
    id: 'dyn_item_broken_jade',
    name: '青元剑诀残篇玉简',
    category: 'manual',
    tier: '2档'
  }, lookup);
  const intactManual = estimateItemPrice({
    id: 'dyn_item_full_jade',
    name: '青元剑诀玉简',
    category: 'manual',
    tier: '2档'
  }, lookup);
  assert.equal(brokenManual.source, 'fallback');
  assert.ok(brokenManual.mid < intactManual.mid, 'broken manual should be discounted');

  const customArray = estimateItemPrice({ name: '三阶护山阵盘', tier: '3档' }, lookup);
  assert.equal(customArray.source, 'fallback');
  assert.deepEqual([customArray.min, customArray.max], [1500, 2500]);
});

test('dossierEngine abode pure functions: default, formations, herb planting/growth/harvest, immutability', () => {
  // 默认 1 档青瓦小院
  const base = createDefaultXianxiaAbode();
  assert.equal(base.tier, 1);
  assert.equal(base.name, '青松坊市·青瓦小院');
  assert.equal(base.patrolTier, 2);
  assert.equal(base.maxFormationSlots, 2);
  assert.equal(base.maxHerbPlots, 2);
  assert.equal(base.maxHerbTier, 1);
  assert.equal(base.plots.length, 2);

  const baseSnapshot = JSON.stringify(base);

  // 布阵：角色识别（conceal / gather / ward）、重复刷新不占槽、槽满拦截
  const d1 = deployAbodeFormation(base, { id: 'f_conceal', name: '隔绝敛气阵盘' });
  assert.equal(d1.ok, true);
  assert.equal(d1.formation.role, 'conceal');
  assert.equal(d1.formation.tier, 2);
  assert.equal(JSON.stringify(base), baseSnapshot, 'deployAbodeFormation must not mutate input');

  // 重复布设同名阵法仅刷新，不新增槽位
  const d1Refresh = deployAbodeFormation(d1.abode, { id: 'f_conceal', name: '隔绝敛气阵盘', summary: '重炼阵眼' });
  assert.equal(d1Refresh.ok, true);
  assert.equal(d1Refresh.abode.formations.length, 1);

  const d2 = deployAbodeFormation(d1Refresh.abode, { id: 'f_gather', name: '小聚灵阵盘', tier: 1 });
  assert.equal(d2.ok, true);
  assert.equal(d2.formation.role, 'gather');
  assert.equal(d2.abode.formations.length, 2);

  // 槽满拦截（1 档上限 2 槽）
  const d3Blocked = deployAbodeFormation(d2.abode, { id: 'f_ward', name: '金刚护院阵', tier: 2 });
  assert.equal(d3Blocked.ok, false);
  assert.match(d3Blocked.error, /阵眼已满/);

  const defProfile = getAbodeDefenseProfile(d2.abode);
  assert.equal(defProfile.hasConceal, true);
  assert.equal(defProfile.concealTier, 2);
  assert.equal(defProfile.gatherBonus, 0.15);
  assert.equal(defProfile.totalAuraBonus, 0.25);
  assert.equal(defProfile.effectiveTier, 2);

  // 药圃播种：越档拦截（1档种2阶紫猴花）、木系缩时、低地气翻倍
  const huanglingSeed = FANREN_HERB_SEEDS.find((s) => s.id === 'seed_huangling');
  const zihouSeed = FANREN_HERB_SEEDS.find((s) => s.id === 'seed_zihou');

  const tierBlocked = plantAbodeHerb(d2.abode, 0, zihouSeed);
  assert.equal(tierBlocked.ok, false);
  assert.match(tierBlocked.error, /最高仅能培育 1 阶/);

  // 木系缩时：黄灵草 4 回合 * 0.8 -> 3 回合
  const plantedWood = plantAbodeHerb(d2.abode, 0, huanglingSeed, { woodAffinity: true, currentTurn: 5 });
  assert.equal(plantedWood.ok, true);
  assert.equal(plantedWood.abode.plots[0].growTurns, 3);

  // 低地气翻倍（soilFertility < 30 -> growTurns * 2 = 8）
  const lowFertAbode = {
    ...plantedWood.abode,
    plots: plantedWood.abode.plots.map((p, i) => (i === 1 ? { ...p, soilFertility: 25 } : p))
  };
  const plantedLowFert = plantAbodeHerb(lowFertAbode, 1, huanglingSeed, { woodAffinity: false });
  assert.equal(plantedLowFert.ok, true);
  assert.equal(plantedLowFert.abode.plots[1].growTurns, 8);

  // 回合推进与未成熟采收拦截
  const after2 = advanceAbodeTurn(plantedLowFert.abode, 2);
  assert.equal(after2.plots[0].elapsedTurns, 2);
  const premature = harvestAbodeHerb(after2, 0);
  assert.equal(premature.ok, false);
  assert.match(premature.error, /尚未成熟/);

  // 第 3 回合后 0 号田成熟；采收入袋并扣减 40 地气
  const after3 = advanceAbodeTurn(after2, 1);
  assert.equal(after3.plots[0].elapsedTurns, 3);
  const lockPromptAt = formatAbodeLockPrompt(after3, true);
  const lockPromptAway = formatAbodeLockPrompt(after3, false);
  assert.ok(lockPromptAt.includes('[洞府禁制锁]') && lockPromptAt.includes('已成熟待采：黄灵草'));
  assert.ok(lockPromptAway.includes('[洞府远程概览]') && lockPromptAway.includes('归院采收'));

  const beforeHarvestSnap = JSON.stringify(after3);
  const harv1 = harvestAbodeHerb(after3, 0, { woodAffinity: true, bonusYield: true, rng: () => 0 });
  assert.equal(harv1.ok, true);
  assert.equal(JSON.stringify(after3), beforeHarvestSnap, 'harvestAbodeHerb must not mutate input');
  assert.equal(harv1.yieldItem.id, 'mat_huanglingcao');
  assert.equal(harv1.yieldItem.qty, 3); // min 2 + wood bonus 1
  assert.equal(harv1.abode.plots[0].soilFertility, 60);
  assert.equal(harv1.abode.plots[0].restTurnsLeft, 0);
  const emptyAbode = createDefaultXianxiaAbode();
  const emptyPromptAt = formatAbodeLockPrompt(emptyAbode, true);
  const emptyPromptAway = formatAbodeLockPrompt(emptyAbode, false);
  assert.ok(emptyPromptAt.includes('均为空闲') && emptyPromptAt.includes('严禁凭历史记忆描写泥中仍有灵草幼苗生长'));
  assert.ok(emptyPromptAway.includes('均为空闲无草'));

  // 连续采收导致地气 < 30 触发休耕 3 回合，且休耕每回合恢复 +35 地气
  const lowSoilMature = {
    ...harv1.abode,
    plots: harv1.abode.plots.map((p, i) => (
      i === 0
        ? { ...p, seedId: 'seed_huangling', herbName: '黄灵草', yieldItemId: 'mat_huanglingcao', yieldItemName: '黄灵草', yieldRange: [2, 2], growTurns: 3, elapsedTurns: 3, soilFertility: 50 }
        : p
    ))
  };
  const harvRest = harvestAbodeHerb(lowSoilMature, 0, { rng: () => 0 });
  assert.equal(harvRest.ok, true);
  assert.equal(harvRest.abode.plots[0].soilFertility, 10);
  assert.equal(harvRest.abode.plots[0].restTurnsLeft, 3);

  // 休耕期间禁止播种
  const restBlocked = plantAbodeHerb(harvRest.abode, 0, huanglingSeed);
  assert.equal(restBlocked.ok, false);
  assert.match(restBlocked.error, /休耕中/);

  // 推进 3 回合后休耕结束，地气恢复（10 + 35*3 -> clamp 100）
  const afterRest = advanceAbodeTurn(harvRest.abode, 3);
  assert.equal(afterRest.plots[0].restTurnsLeft, 0);
  assert.equal(afterRest.plots[0].soilFertility, 100);
});

test('chaosEngine abode interception: blocks same-tier threat in abode, triggers outside, preserves wuxia zero regression', () => {
  const xianxiaState = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    turnCount: 6,
    chaosLevel: 70,
    chaosCooldown: 0,
    pendingHooks: [],
    currentLocation: '青松坊市·青瓦小院',
    playerAttributes: { neili: 25, notoriety: 20 }
  };
  const fateNormal = { requiresRoll: true, tier: 'failure', stance: 'normal' };

  // 1) 在洞府内且有效防护 >= 2（或有隔绝敛气阵），rng 选择到威胁/第三方神谕时应拦截并写入 pendingOutsideThreat
  let interceptedRes = null;
  for (let i = 0; i < 20; i += 1) {
    const rollVal = i / 20;
    const res = evaluateChaosOracle({
      gameState: xianxiaState,
      storyId: 'fanren_xiuxian',
      story: { id: 'fanren_xiuxian', genre: 'xianxia' },
      fateResult: fateNormal,
      stance: 'normal',
      abodeContext: { isAtAbode: true, hasConceal: true, effectiveTier: 2, abodeName: '青瓦小院' },
      rng: () => rollVal
    });
    if (res.intercepted) {
      interceptedRes = res;
      break;
    }
  }
  assert.ok(interceptedRes, 'expected at least one threat oracle to be intercepted inside protected abode');
  assert.equal(interceptedRes.triggeredOracle.id, 'oracle_abode_intercepted');
  assert.ok(interceptedRes.oraclePromptText.includes('洞府禁制拦截'));
  assert.ok(interceptedRes.pendingOutsideThreat && interceptedRes.pendingOutsideThreat.id);

  // 2) 离院外出时立即触发并消费 pendingOutsideThreat
  const outsideRes = evaluateChaosOracle({
    gameState: {
      ...xianxiaState,
      currentLocation: '青松坊市早市',
      pendingOutsideThreat: interceptedRes.pendingOutsideThreat
    },
    storyId: 'fanren_xiuxian',
    story: { id: 'fanren_xiuxian', genre: 'xianxia' },
    fateResult: fateNormal,
    stance: 'normal',
    abodeContext: { isAtAbode: false, hasConceal: true, effectiveTier: 2, abodeName: '青瓦小院' },
    rng: () => 0.99
  });
  assert.equal(outsideRes.consumedOutsideThreat, true);
  assert.equal(outsideRes.intercepted, false);
  assert.equal(outsideRes.pendingOutsideThreat, null);
  assert.equal(outsideRes.triggeredOracle.id, interceptedRes.pendingOutsideThreat.id);
  assert.ok(outsideRes.oraclePromptText.includes('离院旧患触发'));

  // 3) 结丹期大敌（neili >= 300）不被普通洞府拦截
  for (let i = 0; i < 10; i += 1) {
    const coreRes = evaluateChaosOracle({
      gameState: { ...xianxiaState, playerAttributes: { neili: 350, notoriety: 40 } },
      storyId: 'fanren_xiuxian',
      story: { id: 'fanren_xiuxian', genre: 'xianxia' },
      fateResult: fateNormal,
      stance: 'normal',
      abodeContext: { isAtAbode: true, hasConceal: true, effectiveTier: 2, abodeName: '青瓦小院' },
      rng: () => i / 10
    });
    assert.ok(!coreRes.intercepted, 'core_formation tier oracle should not be intercepted');
  }

  // 4) 无 abodeContext / 武侠模式零回归
  const wuxiaRes = evaluateChaosOracle({
    gameState: {
      storyId: 'jiuyin_sandbox',
      genre: 'wuxia',
      turnCount: 6,
      chaosLevel: 80,
      chaosCooldown: 0,
      pendingHooks: [],
      playerAttributes: { neili: 20, notoriety: 30 }
    },
    storyId: 'jiuyin_sandbox',
    story: { id: 'jiuyin_sandbox', genre: 'wuxia' },
    fateResult: fateNormal,
    stance: 'normal',
    abodeContext: { isAtAbode: true, hasConceal: true, effectiveTier: 3, abodeName: '客栈' },
    rng: () => 0.05
  });
  assert.ok(!wuxiaRes.intercepted, 'wuxia mode must never trigger xianxia abode interception');
});
