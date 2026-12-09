import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  DISPOSITION_LABELS,
  STANCE_CONFIG,
  DC_TIER_CONFIG,
  FATE_TIER_META,
  classifyAction,
  resolveActiveTargetDefense,
  resolveFateRoll,
  evaluateChaosOracle,
  advanceWorldClocks,
  buildDirectorChaosPromptBlock,
  enforceFateOutcomeGuard
} from '../utils/chaosEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHAOS_ENGINE_PATH = path.join(__dirname, '../utils/chaosEngine.js');
const CLIENT_CHAOS_ENGINE_PATH = path.join(__dirname, '../../client/src/utils/chaosEngine.js');
const SHARED_CHAOS_ENGINE_PATH = path.join(__dirname, '../../shared/chaosEngine.js');

const L0_L1_BLACKLIST_RE = /灵气|灵力|灵脉|灵石|筑基|炼气|金丹|元婴|化神|渡劫|飞升|法宝|飞剑|雷劫|洞天福地|灵根|叮|宿主|系统面板|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|元宝|钻石|点券|魔力|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|传世|走火入魔|石桥镇|六合行会|天工匠门|芦洲|漕帮|发条木甲|山魈|胶妖|箱魅/;
const XIANXIA_BLACKLIST_RE = /系统|叮|宿主|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|元宝|钻石|点券|魔力|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|石桥镇|六合行会|天工匠门|芦洲|漕帮|发条木甲|山魈|胶妖|箱魅/;

const makeSeqRng = (values) => {
  let idx = 0;
  return () => {
    const val = values[Math.min(idx, values.length - 1)];
    idx += 1;
    return val;
  };
};

const baseJiuyinState = (overrides = {}) => ({
  storyId: 'jiuyin_sandbox',
  currentLocation: '苏州城郊',
  turnCount: 2,
  chaosLevel: 20,
  chaosCooldown: 0,
  pendingHooks: [],
  worldClocks: [],
  activeNpcs: [],
  npcs: {},
  playerAttributes: {
    hp: 100,
    injury: 0,
    neili: 10,
    comprehension: 5,
    silver: 15,
    gear: 35,
    reputation: 0,
    karma: 50
  },
  playerAttributeMax: { hp: 100, neili: 300, comprehension: 300, gear: 200, reputation: 500 },
  ...overrides
});

test('导出常量契约完整', () => {
  assert.deepEqual(Object.keys(DISPOSITION_LABELS), ['friendly', 'neutral', 'wary', 'hostile']);
  assert.deepEqual(Object.keys(STANCE_CONFIG), ['cautious', 'normal', 'reckless']);
  assert.equal(STANCE_CONFIG.reckless.rollModifier, 2);
  assert.equal(STANCE_CONFIG.reckless.chaosDelta, 6);
  assert.deepEqual(STANCE_CONFIG.reckless.recklessCost, { hpLoss: 8, injuryDelta: 5 });
  assert.deepEqual(Object.keys(DC_TIER_CONFIG), ['routine', 'risky', 'deadly']);
  assert.deepEqual(Object.keys(FATE_TIER_META), ['routine', 'great_success', 'partial_success', 'failure']);
});

test('classifyAction 正确区分日常豁免、练功标记与五大高张力类别', () => {
  const gs = baseJiuyinState();
  for (const input of ['沿官道赶路去苏州城郊', '在茶摊喝茶休息', '整理行囊歇脚', '向路人问路去城西', '买点寻常干粮与茶水', '与店小二闲谈几句', '']) {
    const res = classifyAction(input, gs);
    assert.equal(res.actionClass, 'routine');
    assert.equal(res.requiresRoll, false);
  }
  assert.equal(classifyAction('拔刀逼退拦路恶汉', gs).actionClass, 'conflict');
  assert.equal(classifyAction('夜探青云堡并翻墙潜入', gs).actionClass, 'stealth');
  assert.equal(classifyAction('盘问掌柜打听失踪镖车下落', gs).actionClass, 'social');
  const trainRes = classifyAction('打坐吐纳练功调息', gs);
  assert.equal(trainRes.actionClass, 'craft');
  assert.equal(trainRes.requiresRoll, true);
  assert.equal(trainRes.isTraining, true);
  assert.equal(classifyAction('下矿探查荒窑密室机关', gs).actionClass, 'explore');

  const hostileState = baseJiuyinState({
    activeNpcs: ['npc_guard'],
    npcs: { npc_guard: { name: '巡防捕头', disposition: 'wary' } }
  });
  const tenseTalk = classifyAction('拱手道明来意试试口风', hostileState);
  assert.equal(tenseTalk.actionClass, 'social');
  assert.equal(tenseTalk.requiresRoll, true);
});

test('resolveFateRoll 三档 DC、白板免罚、搏命 +2/+6 代价与总修正 [-4,4] 封顶', () => {
  const routineRes = resolveFateRoll({ playerInput: '整理行囊喝口茶', gameState: baseJiuyinState() });
  assert.equal(routineRes.requiresRoll, false);
  assert.equal(routineRes.tier, 'routine');
  assert.equal(routineRes.dcTier, 'routine');

  // 白板干 routine 寻常事（打听/翻墙/练基础功）不吃 -1 惩罚，2d6=3+3=6 => >=6 中签
  const blankMortal = baseJiuyinState({
    storyId: 'jiuyin_mortal',
    playerAttributes: { hp: 100, injury: 0, neili: 0, comprehension: 5, silver: 2, gear: 0, reputation: 0, karma: 50 }
  });
  const routineInquiry = resolveFateRoll({
    playerInput: '向茶客打听城门消息',
    gameState: blankMortal,
    rng: makeSeqRng([0.35, 0.35]) // 3 + 3 = 6
  });
  assert.equal(routineInquiry.dcTier, 'routine');
  assert.equal(routineInquiry.dc, 6);
  assert.equal(routineInquiry.modifier, 0);
  assert.equal(routineInquiry.tier, 'partial_success');

  const routineWall = resolveFateRoll({
    playerInput: '寻常翻墙进院避雨',
    gameState: blankMortal,
    rng: makeSeqRng([0.7, 0.5]) // 5 + 4 = 9 >= 9
  });
  assert.equal(routineWall.dcTier, 'routine');
  assert.equal(routineWall.tier, 'great_success');

  // risky: 2d6 = 5 + 5 = 10, cautious(+1) => 11 => great_success
  const great = resolveFateRoll({
    playerInput: '拔刀护住商队',
    gameState: baseJiuyinState(),
    stance: 'cautious',
    rng: makeSeqRng([0.75, 0.75])
  });
  assert.equal(great.dcTier, 'risky');
  assert.equal(great.d1, 5);
  assert.equal(great.d2, 5);
  assert.equal(great.modifier, 1);
  assert.equal(great.total, 11);
  assert.equal(great.tier, 'great_success');

  // risky: 2d6 = 4 + 4 = 8, normal(0) => 8 => partial_success
  const partial = resolveFateRoll({
    playerInput: '暗中尾随可疑牙人',
    gameState: baseJiuyinState(),
    stance: 'normal',
    rng: makeSeqRng([0.55, 0.55])
  });
  assert.equal(partial.dcTier, 'risky');
  assert.equal(partial.total, 8);
  assert.equal(partial.tier, 'partial_success');

  // 白板草莽干 risky 险事也不再吃功底态势 -1 惩罚，2d6=4+3=7 => >=7 中签
  const blankRisky = resolveFateRoll({
    playerInput: '拔刀逼退拦路地痞',
    gameState: blankMortal,
    stance: 'normal',
    rng: makeSeqRng([0.55, 0.35]) // 4 + 3 = 7
  });
  assert.equal(blankRisky.dcTier, 'risky');
  assert.equal(blankRisky.modifier, 0);
  assert.equal(blankRisky.total, 7);
  assert.equal(blankRisky.tier, 'partial_success');

  // deadly + desperate 归一化为 reckless (+2) + injury(-2) + hp(-1) + chaos(-1) + attr(0) => -2
  const woundedState = baseJiuyinState({
    chaosLevel: 75,
    playerAttributes: { hp: 15, injury: 65, neili: 5, comprehension: 5, silver: 10, gear: 10, reputation: 0, karma: 50 }
  });
  const fail = resolveFateRoll({
    playerInput: '强行硬闯宗师演武厅',
    gameState: woundedState,
    stance: 'desperate',
    rng: makeSeqRng([0.2, 0.2]) // 2 + 2 = 4
  });
  assert.equal(fail.dcTier, 'deadly');
  assert.equal(fail.dc, 8);
  assert.equal(fail.stance, 'reckless');
  assert.equal(fail.modifier, -2);
  assert.equal(fail.total, 2);
  assert.equal(fail.tier, 'failure');
  assert.equal(fail.recklessPressure, true);
  assert.deepEqual(fail.recklessCost, { hpLoss: 8, injuryDelta: 5 });
  assert.deepEqual(fail.guaranteedGain, { comprehension: 1, gritBonus: 1 });
  assert.ok(fail.penaltyHint.includes('搏命必付气血 -8'));

  // 搏命上签触发反杀暴击提示
  const recklessCrit = resolveFateRoll({
    playerInput: '出剑搏杀山匪头目',
    gameState: baseJiuyinState({ playerAttributes: { hp: 100, injury: 0, neili: 50, comprehension: 20, gear: 60, reputation: 10, karma: 50 } }),
    stance: 'reckless',
    rng: makeSeqRng([0.55, 0.55]) // 4+4=8, +1 attr +2 reckless = 11 >= 10
  });
  assert.equal(recklessCrit.tier, 'great_success');
  assert.deepEqual(recklessCrit.recklessCost, { hpLoss: 8, injuryDelta: 5 });
  assert.ok(recklessCrit.summary.includes('反杀暴击'));
});

test('resolveFateRoll 裸骰 12 天成、裸骰 2 大拙、装备与 Buff 封顶 [-4,4] 及练功保底', () => {
  // 裸骰 12 无视重伤 -4 修正强制上签
  const critRoll = resolveFateRoll({
    playerInput: '与锦衣卫千户拼死交手',
    gameState: baseJiuyinState({
      chaosLevel: 90,
      playerAttributes: { hp: 10, injury: 80, neili: 0, gear: 0, reputation: 0, karma: 50 }
    }),
    stance: 'normal',
    rng: makeSeqRng([0.99, 0.99]) // 6 + 6 = 12
  });
  assert.equal(critRoll.dcTier, 'deadly');
  assert.equal(critRoll.rawRoll, 12);
  assert.equal(critRoll.crit, true);
  assert.equal(critRoll.fumble, false);
  assert.equal(critRoll.modifier, -4);
  assert.equal(critRoll.tier, 'great_success');
  assert.deepEqual(critRoll.guaranteedGain, { comprehension: 2 });

  // 裸骰 2 无视高属性与装备加成强制下签，且给出大拙 comprehension +2
  const fumbleRoll = resolveFateRoll({
    playerInput: '出剑切磋武艺',
    gameState: baseJiuyinState({
      playerAttributes: { hp: 100, injury: 0, neili: 150, comprehension: 100, gear: 150, reputation: 100, karma: 60 }
    }),
    stance: 'reckless',
    derivedStats: { combatRollMod: 3 },
    rng: makeSeqRng([0.0, 0.0]) // 1 + 1 = 2
  });
  assert.equal(fumbleRoll.rawRoll, 2);
  assert.equal(fumbleRoll.crit, false);
  assert.equal(fumbleRoll.fumble, true);
  assert.equal(fumbleRoll.modifier, 4); // +2 attr +2 combat(clamped) +2 reckless => clamped to 4
  assert.equal(fumbleRoll.tier, 'failure');
  assert.deepEqual(fumbleRoll.guaranteedGain, { comprehension: 2 });

  // 装备 stealthRollMod + activeBuffs 接入与消费列表，且封顶 +4
  const buffState = baseJiuyinState({
    playerAttributes: { hp: 100, injury: 0, neili: 10, comprehension: 90, gear: 30, reputation: 0, karma: 80 },
    derivedStats: { stealthRollMod: 2 },
    activeBuffs: [
      { id: 'buff_smoke', label: '迷烟掩护', actionClass: 'stealth', rollMod: 2 },
      { id: 'buff_dart', label: '淬毒袖箭', actionClass: 'conflict', rollMod: 1 }
    ]
  });
  const stealthRoll = resolveFateRoll({
    playerInput: '夜探山庄潜入暗室',
    gameState: buffState,
    stance: 'cautious',
    rng: makeSeqRng([0.5, 0.5])
  });
  assert.equal(stealthRoll.modifier, 4); // +2 attr +2 stealth +2 buff +1 cautious => clamped 4
  assert.deepEqual(stealthRoll.consumedBuffIds, ['buff_smoke']);

  // 练功底薪 + 顿悟提示
  const trainingFail = resolveFateRoll({
    playerInput: '打坐吐纳练功',
    gameState: baseJiuyinState({ playerAttributes: { hp: 100, injury: 0, neili: 0, comprehension: 5, gear: 0, reputation: 0, karma: 50 } }),
    rng: makeSeqRng([0.1, 0.1]) // 1+1=2 (or 2+2=4) -> failure
  });
  assert.equal(trainingFail.isTraining, true);
  assert.equal(trainingFail.dcTier, 'routine');
  assert.ok(trainingFail.summary.includes('练功必得基础进度'));
  assert.ok(trainingFail.penaltyHint.includes('仅耗些许气力'));
});

test('evaluateChaosOracle 滞后因果优先兑现、冷却控制与剧本池隔离', () => {
  const hookState = baseJiuyinState({
    turnCount: 4,
    chaosLevel: 40,
    pendingHooks: [
      { id: 'h1', label: '高檐三招之约', triggerAtTurn: 5, source: 'oracle_delayed_grudge', prompt: '红漆名帖邀你今夜在城东高檐拆三招见高下' },
      { id: 'h2', label: '远期伏笔', triggerAtTurn: 9, source: 'test', prompt: '后患未发' }
    ]
  });
  const dueRes = evaluateChaosOracle({
    gameState: hookState,
    storyId: 'jiuyin_sandbox',
    fateResult: { requiresRoll: true, tier: 'partial_success', stance: 'normal' },
    rng: makeSeqRng([0.99])
  });
  assert.equal(dueRes.triggeredOracle.id, 'h1');
  assert.equal(dueRes.nextPendingHooks.length, 1);
  assert.equal(dueRes.nextPendingHooks[0].id, 'h2');
  assert.ok(dueRes.oraclePromptText.includes('高檐三招之约'));

  // 冷却中不触发新随机变数且冷却 -1
  const cooled = evaluateChaosOracle({
    gameState: baseJiuyinState({ chaosCooldown: 2 }),
    storyId: 'jiuyin_sandbox',
    fateResult: { requiresRoll: true, tier: 'failure', stance: 'reckless' },
    stance: 'reckless',
    rng: makeSeqRng([0.01])
  });
  assert.equal(cooled.triggeredOracle, null);
  assert.equal(cooled.nextCooldown, 1);
  assert.equal(cooled.nextChaosLevel, 32); // 20 + 6(reckless) + 6(failure)

  // 命中延迟钩子池（index 2 => 0.3）写入 pendingHooks，且池内无禁用词
  const spawned = evaluateChaosOracle({
    gameState: baseJiuyinState({ chaosLevel: 60, chaosCooldown: 0 }),
    storyId: 'jiuyin_sandbox',
    fateResult: { requiresRoll: true, tier: 'failure', stance: 'normal' },
    rng: makeSeqRng([0.05, 0.3, 0.2, 0.5, 0.3])
  });
  assert.equal(spawned.triggeredOracle.id, 'oracle_delayed_grudge');
  assert.ok(spawned.spawnedHook);
  assert.equal(spawned.nextPendingHooks.length, 1);
  assert.ok(spawned.nextCooldown >= 1 && spawned.nextCooldown <= 2);

  // jiuyin_mortal 按 neili / jiuyin_pages / notoriety 自动路由三层神谕池
  const mortalGrass = evaluateChaosOracle({
    gameState: baseJiuyinState({ storyId: 'jiuyin_mortal', chaosLevel: 90, playerAttributes: { neili: 10, jiuyin_pages: 0, notoriety: 0 } }),
    storyId: 'jiuyin_mortal',
    fateResult: { requiresRoll: true, tier: 'failure', stance: 'normal' },
    rng: makeSeqRng([0.05, 0.0, 0.2])
  });
  assert.equal(mortalGrass.oracleTier, 'grassroots');
  assert.equal(mortalGrass.triggeredOracle.id, 'oracle_mortal_dojo_challenge');

  const mortalJianghu = evaluateChaosOracle({
    gameState: baseJiuyinState({ storyId: 'jiuyin_mortal', chaosLevel: 90, playerAttributes: { neili: 40, jiuyin_pages: 0, notoriety: 10 } }),
    storyId: 'jiuyin_mortal',
    fateResult: { requiresRoll: true, tier: 'failure', stance: 'normal' },
    rng: makeSeqRng([0.05, 0.0, 0.2])
  });
  assert.equal(mortalJianghu.oracleTier, 'jianghu');
  assert.equal(mortalJianghu.triggeredOracle.id, 'oracle_mortal_escort_ambush');

  const mortalJiuyin = evaluateChaosOracle({
    gameState: baseJiuyinState({ storyId: 'jiuyin_mortal', chaosLevel: 90, playerAttributes: { neili: 30, jiuyin_pages: 1, notoriety: 0 } }),
    storyId: 'jiuyin_mortal',
    fateResult: { requiresRoll: true, tier: 'failure', stance: 'normal' },
    rng: makeSeqRng([0.05, 0.0, 0.2])
  });
  assert.equal(mortalJiuyin.oracleTier, 'jiuyin');
  assert.equal(mortalJiuyin.triggeredOracle.id, 'oracle_mortal_qingyun_rumor');

  // 非 jiuyin_sandbox / jiuyin_mortal 走通用池
  const generic = evaluateChaosOracle({
    gameState: baseJiuyinState({ storyId: 'cyberpunk', chaosLevel: 60 }),
    storyId: 'cyberpunk',
    fateResult: { requiresRoll: true, tier: 'failure', stance: 'normal' },
    rng: makeSeqRng([0.05, 0.0, 0.0])
  });
  assert.equal(generic.triggeredOracle.id, 'oracle_generic_intercept');
});

test('advanceWorldClocks 时钟创建、推进、满格引爆与上签消解', () => {
  // 下签无活跃威胁时钟时自动派生 4 格时钟
  const step1 = advanceWorldClocks({
    gameState: baseJiuyinState(),
    fateResult: { requiresRoll: true, tier: 'failure', actionClass: 'conflict' },
    oracleResult: null,
    turnCount: 1
  });
  assert.equal(step1.worldClocks.length, 1);
  assert.equal(step1.worldClocks[0].progress, 1);
  assert.equal(step1.worldClocks[0].segments, 4);
  assert.equal(step1.triggeredClocks.length, 0);

  // 满格引爆并转 triggered，且同时验证内伤>=60推进 injury 时钟与活跃上限 3
  const nearFullState = baseJiuyinState({
    playerAttributes: { hp: 50, injury: 65, neili: 10, comprehension: 5, silver: 15, gear: 35, reputation: 0, karma: 50 },
    worldClocks: [
      { id: 'c1', title: '锦衣卫缉捕合围', category: 'threat', segments: 4, progress: 3, consequence: '校尉带人封门拿人', status: 'active', updatedTurn: 2 },
      { id: 'c2', title: '江南盐帮截货', category: 'faction', segments: 4, progress: 1, consequence: '货船被扣', status: 'active', updatedTurn: 2 },
      { id: 'c3', title: '镖局押镖期限', category: 'opportunity', segments: 4, progress: 2, consequence: '错失赏银', status: 'active', updatedTurn: 2 }
    ]
  });
  const step2 = advanceWorldClocks({
    gameState: nearFullState,
    fateResult: { requiresRoll: true, tier: 'failure', actionClass: 'conflict' },
    directorClockUpdates: [{ title: '第四条不该挤爆上限', category: 'threat', delta: 1 }],
    turnCount: 3
  });
  assert.equal(step2.triggeredClocks.length, 1);
  assert.equal(step2.triggeredClocks[0].id, 'c1');
  assert.equal(step2.worldClocks.find((c) => c.id === 'c1').status, 'triggered');
  assert.ok(step2.clockPromptText.includes('满格引爆'));
  assert.ok(step2.worldClocks.filter((c) => c.status === 'active').length <= 3);

  // 上签消解危机时钟至 0 转 resolved
  const resolveState = baseJiuyinState({
    worldClocks: [{ id: 'c_one', title: '野店追兵', category: 'threat', segments: 4, progress: 1, consequence: '围堵', status: 'active', updatedTurn: 1 }]
  });
  const resolved = advanceWorldClocks({
    gameState: resolveState,
    fateResult: { requiresRoll: true, tier: 'great_success', actionClass: 'stealth' },
    turnCount: 4
  });
  assert.equal(resolved.worldClocks[0].progress, 0);
  assert.equal(resolved.worldClocks[0].status, 'resolved');
});

test('buildDirectorChaosPromptBlock 包含天命铁律与 NPC 自主反制约束', () => {
  const gs = baseJiuyinState({
    activeNpcs: ['npc_a', 'npc_b'],
    npcs: {
      npc_a: { name: '周铁尺', disposition: 'hostile', innerThought: '这小子来路不明', shortTermGoal: '先扣下他的包袱', stanceIntent: '暗摸铁尺' },
      npc_b: { name: '宋掌柜', disposition: 'neutral', shortTermGoal: '趁乱抬高伤药价格' }
    }
  });
  const fateResult = resolveFateRoll({ playerInput: '强行夺路', gameState: gs, rng: makeSeqRng([0.1, 0.1]) });
  const block = buildDirectorChaosPromptBlock({
    fateResult,
    oracleResult: { oraclePromptText: '【江湖变数神谕·酒仙还债】：丐帮前辈依约上门还清旧酒钱' },
    clockResult: { clockPromptText: '【当前活跃暗流时钟】：\n- 丐帮前辈还情 [1/4]' },
    gameState: gs
  });
  assert.ok(block.includes('【天命裁决铁律（引擎已定生死，严禁擅改结局）】'));
  assert.ok(block.includes('难度档位：'));
  assert.ok(block.includes('【在场与暗处 NPC 自主意志铁律】'));
  assert.ok(block.includes('周铁尺[敌对]'));
  assert.ok(block.includes('宋掌柜'));

  const trainFate = resolveFateRoll({ playerInput: '吐纳练功', gameState: gs, stance: 'reckless', rng: makeSeqRng([0.99, 0.99]) });
  const trainBlock = buildDirectorChaosPromptBlock({ fateResult: trainFate, gameState: gs });
  assert.ok(trainBlock.includes('天成异象'));
  assert.ok(trainBlock.includes('搏命代价铁律'));
  assert.ok(trainBlock.includes('练功底薪与顿悟铁律'));
});

test('enforceFateOutcomeGuard 剥离下签非法收益、补扣代价与非致命危殆兜底', () => {
  const gs = baseJiuyinState();
  const parsed = {
    storyText: '对方顺从地点头赞许，赠你碎银与心得。',
    attributeChanges: {
      player: { reputation: 10, comprehension: 5, silver: 20, neili: 5, injury: -10 },
      npc_a: { trust: -5 }
    },
    attributeMaxChanges: { hp: 20 }
  };

  const failGuard = enforceFateOutcomeGuard({
    fateResult: { requiresRoll: true, tier: 'failure' },
    parsedDirector: parsed,
    currentGameState: gs
  });
  assert.equal(failGuard.guardApplied, true);
  assert.equal(failGuard.nearDeathTriggered, false);
  assert.equal(failGuard.guardedDirector.attributeChanges.player.reputation, undefined);
  assert.equal(failGuard.guardedDirector.attributeChanges.player.comprehension, undefined);
  assert.equal(failGuard.guardedDirector.attributeChanges.player.silver, undefined);
  assert.equal(failGuard.guardedDirector.attributeChanges.player.neili, undefined);
  assert.equal(failGuard.guardedDirector.attributeChanges.player.injury, undefined);
  assert.equal(failGuard.guardedDirector.attributeChanges.player.hp, -8);
  assert.equal(failGuard.guardedDirector.attributeChanges.npc_a.trust, -5);
  assert.deepEqual(failGuard.guardedDirector.attributeMaxChanges, {});

  // 中签零代价时补扣 hp: -4；若已有时钟推进则不重复扣血
  const partialFree = enforceFateOutcomeGuard({
    fateResult: { requiresRoll: true, tier: 'partial_success' },
    parsedDirector: { storyText: '勉强过关', attributeChanges: { player: {} } },
    currentGameState: gs
  });
  assert.equal(partialFree.guardApplied, true);
  assert.equal(partialFree.guardedDirector.attributeChanges.player.hp, -4);

  const partialWithClock = enforceFateOutcomeGuard({
    fateResult: { requiresRoll: true, tier: 'partial_success' },
    parsedDirector: { storyText: '虽成但惊动暗桩', attributeChanges: { player: {} }, clockUpdates: [{ title: '暗桩惊动', delta: 1 }] },
    currentGameState: gs
  });
  assert.equal(partialWithClock.guardApplied, false);

  // 非致命危机兜底：气血跌穿 0 钳位至保留 1 点气血并置 nearDeathTriggered
  const nearDeath = enforceFateOutcomeGuard({
    fateResult: { requiresRoll: true, tier: 'failure' },
    parsedDirector: { storyText: '胸口挨了一掌', attributeChanges: { player: { hp: -25 } } },
    currentGameState: baseJiuyinState({ playerAttributes: { hp: 10, injury: 0 } })
  });
  assert.equal(nearDeath.nearDeathTriggered, true);
  assert.equal(nearDeath.guardedDirector.attributeChanges.player.hp, -9); // 10 + (-9) === 1
});

test('L0/L1 禁用词红线及双端 chaosEngine.js 单源同构一致', async () => {
  assert.equal(fs.existsSync(SHARED_CHAOS_ENGINE_PATH), true, 'shared/chaosEngine.js 必须存在');
  const sourceText = fs.readFileSync(SHARED_CHAOS_ENGINE_PATH, 'utf8');
  assert.ok(sourceText.trim().length > 0, 'shared/chaosEngine.js 不得为空');
  assert.equal(XIANXIA_BLACKLIST_RE.test(sourceText), false, 'chaosEngine.js 不得包含任何系统/油腻禁用词');

  const [serverMod, clientMod] = await Promise.all([
    import(pathToFileURL(CHAOS_ENGINE_PATH).href),
    import(pathToFileURL(CLIENT_CHAOS_ENGINE_PATH).href)
  ]);
  const serverKeys = Object.keys(serverMod).sort();
  const clientKeys = Object.keys(clientMod).sort();
  assert.ok(serverKeys.length > 0, 'chaosEngine.js 导出不得为空');
  assert.deepEqual(serverKeys, clientKeys, '服务端与前端 chaosEngine.js 导出键必须完全一致');
  for (const key of serverKeys) {
    assert.equal(serverMod[key], clientMod[key], `服务端与前端 chaosEngine.js 导出成员 ${key} 引用必须严格相等`);
  }

  // 逐一抽取 jiuyin_sandbox 池并检查 Prompt 组装结果
  for (let i = 0; i < 8; i += 1) {
    const gs = baseJiuyinState({ chaosLevel: 90, chaosCooldown: 0 });
    const fate = resolveFateRoll({ playerInput: '硬闯荒窑禁地', gameState: gs, stance: 'reckless', rng: makeSeqRng([0.1, 0.1]) });
    const oracle = evaluateChaosOracle({ gameState: gs, storyId: 'jiuyin_sandbox', fateResult: fate, rng: makeSeqRng([0.01, i * 0.125 + 0.05, 0.5, 0.5]) });
    const clocks = advanceWorldClocks({ gameState: gs, fateResult: fate, oracleResult: oracle, turnCount: 3 });
    const block = buildDirectorChaosPromptBlock({ fateResult: fate, oracleResult: oracle, clockResult: clocks, gameState: gs });
    assert.equal(L0_L1_BLACKLIST_RE.test(block), false, `jiuyin_sandbox 第 ${i} 号神谕输出不得含禁用词`);
  }

  // 抽检 jiuyin_mortal 三层神谕池零禁用词
  const mortalConfigs = [
    { neili: 5, count: 5 },
    { neili: 40, count: 5 },
    { neili: 90, count: 4 }
  ];
  for (const cfg of mortalConfigs) {
    for (let i = 0; i < cfg.count; i += 1) {
      const gs = baseJiuyinState({ storyId: 'jiuyin_mortal', chaosLevel: 90, chaosCooldown: 0, playerAttributes: { hp: 100, injury: 0, neili: cfg.neili, jiuyin_pages: 0, notoriety: 0 } });
      const fate = resolveFateRoll({ playerInput: '拔刀迎敌', gameState: gs, rng: makeSeqRng([0.1, 0.1]) });
      const oracle = evaluateChaosOracle({ gameState: gs, storyId: 'jiuyin_mortal', fateResult: fate, rng: makeSeqRng([0.01, (i + 0.2) / cfg.count, 0.5, 0.5]) });
      const block = buildDirectorChaosPromptBlock({ fateResult: fate, oracleResult: oracle, gameState: gs });
      assert.equal(L0_L1_BLACKLIST_RE.test(block), false, `jiuyin_mortal neili=${cfg.neili} 第 ${i} 号神谕不得含禁用词`);
    }
  }
});

test('修仙题材（fanren_xiuxian / genre: xianxia）动词分类、三阶神谕池路由与炼气慢热降频', () => {
  const gsQi = baseJiuyinState({
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    currentLocation: '青松坊市·长租小院',
    turnCount: 3,
    playerAttributes: { hp: 100, injury: 0, neili: 15, comprehension: 25, silver: 15, gear: 10, reputation: 0, karma: 0 }
  });

  // 修仙动词分类与难度档位
  const meditate = classifyAction('引气吐纳打坐', gsQi);
  assert.equal(meditate.actionClass, 'craft');
  assert.equal(meditate.isTraining, true);
  assert.equal(resolveFateRoll({ playerInput: '引气吐纳打坐', gameState: gsQi, rng: makeSeqRng([0.5, 0.5]) }).dcTier, 'routine');

  const arrayMeditate = classifyAction('催动聚灵阵盘打坐', gsQi);
  assert.equal(arrayMeditate.actionClass, 'craft');
  assert.equal(arrayMeditate.isTraining, true);

  for (const routineCraft of ['院中开炉炼丹', '绘制初阶符箓画符', '去药园采药']) {
    const c = classifyAction(routineCraft, gsQi);
    assert.equal(c.actionClass, 'craft');
    assert.equal(c.isTraining, false);
    assert.equal(resolveFateRoll({ playerInput: routineCraft, gameState: gsQi, rng: makeSeqRng([0.5, 0.5]) }).dcTier, 'routine');
  }

  for (const riskyCraft of ['布置颠倒五行阵盘布阵', '服筑基丹冲关筑基', '闭关尝试结丹', '神识抹印开启无名储物袋']) {
    const c = classifyAction(riskyCraft, gsQi);
    assert.equal(c.actionClass, 'craft');
    assert.equal(resolveFateRoll({ playerInput: riskyCraft, gameState: gsQi, rng: makeSeqRng([0.5, 0.5]) }).dcTier, 'risky');
  }

  assert.equal(classifyAction('御剑迎敌破禁', gsQi).actionClass, 'conflict');
  assert.equal(classifyAction('祭出青竹飞剑斗法', gsQi).actionClass, 'conflict');
  assert.equal(classifyAction('催动火弹符击退妖兽', gsQi).actionClass, 'conflict');
  assert.equal(classifyAction('放出神识探查古修洞府', gsQi).actionClass, 'explore');
  assert.equal(classifyAction('施展龟息术敛息避祸', gsQi).actionClass, 'stealth');
  assert.equal(resolveFateRoll({ playerInput: '去坊市摆摊售卖符箓', gameState: gsQi, rng: makeSeqRng([0.5, 0.5]) }).dcTier, 'routine');
  assert.equal(resolveFateRoll({ playerInput: '硬撼元婴修士', gameState: gsQi, rng: makeSeqRng([0.5, 0.5]) }).dcTier, 'deadly');

  // 炼气前 10 回合慢热降频：chaosLevel=20, partial_success 时 0.20 在武侠(<0.24)触发，但在炼气前10回合(<0.14)不意外触发
  const slowBurnMiss = evaluateChaosOracle({
    gameState: baseJiuyinState({ storyId: 'fanren_xiuxian', turnCount: 2, chaosLevel: 20, chaosCooldown: 0, playerAttributes: { neili: 20 } }),
    storyId: 'fanren_xiuxian',
    fateResult: { requiresRoll: true, tier: 'partial_success', stance: 'reckless' },
    stance: 'reckless',
    rng: makeSeqRng([0.20])
  });
  assert.equal(slowBurnMiss.triggeredOracle, null);
  assert.equal(slowBurnMiss.nextChaosLevel, 24); // raw +8 慢热减半 +4

  // 三阶神谕池路由及零出戏词校验
  const tierConfigs = [
    { neili: 20, expectedTier: 'qi_refining', count: 5, story: { id: 'fanren_xiuxian', genre: 'xianxia' } },
    { neili: 120, expectedTier: 'foundation', count: 5, story: { id: 'custom_cultivation', genre: 'xianxia' } },
    { neili: 240, expectedTier: 'core_formation', count: 4, story: { id: 'fanren_xiuxian', genre: 'xianxia' } }
  ];
  for (const cfg of tierConfigs) {
    for (let i = 0; i < cfg.count; i += 1) {
      const gs = baseJiuyinState({
        storyId: cfg.story.id,
        genre: cfg.story.genre,
        turnCount: 15,
        chaosLevel: 90,
        chaosCooldown: 0,
        playerAttributes: { hp: 100, injury: 0, neili: cfg.neili, comprehension: 30, gear: 30, reputation: 10, karma: 0 }
      });
      const fate = resolveFateRoll({ playerInput: '御剑斗法', gameState: gs, story: cfg.story, rng: makeSeqRng([0.5, 0.5]) });
      const oracle = evaluateChaosOracle({
        gameState: gs,
        storyId: cfg.story.id,
        story: cfg.story,
        fateResult: fate,
        rng: makeSeqRng([0.01, (i + 0.2) / cfg.count, 0.5, 0.5])
      });
      assert.equal(oracle.oracleTier, cfg.expectedTier);
      assert.ok(oracle.triggeredOracle?.id?.startsWith('oracle_fanren_'));
      const block = buildDirectorChaosPromptBlock({ fateResult: fate, oracleResult: oracle, gameState: gs, story: cfg.story });
      assert.equal(XIANXIA_BLACKLIST_RE.test(block), false, `fanren_xiuxian neili=${cfg.neili} 第 ${i} 号神谕不得含系统/油腻禁用词`);
      if (fate.tier === 'great_success') {
        assert.ok(block.includes('古典凡人修仙克制白描'));
      }
    }
  }
});

test('classifyDifficultyTier 对敌对或戒备的 grandmaster 与 master 均触发 deadly DC', () => {
  for (const tier of ['master', 'grandmaster']) {
    for (const disposition of ['hostile', 'wary']) {
      const gs = baseJiuyinState({
        activeNpcs: ['npc_boss'],
        npcs: { npc_boss: { name: '隐世高人', tier, disposition } }
      });
      const conflictRes = resolveFateRoll({
        playerInput: '拔刀抢攻试招',
        gameState: gs,
        rng: makeSeqRng([0.5, 0.5])
      });
      assert.equal(conflictRes.dcTier, 'deadly', `${tier}/${disposition} conflict 应为 deadly`);
      assert.equal(conflictRes.dc, 8);

      const stealthRes = resolveFateRoll({
        playerInput: '夜探潜入后院',
        gameState: gs,
        rng: makeSeqRng([0.5, 0.5])
      });
      assert.equal(stealthRes.dcTier, 'deadly', `${tier}/${disposition} stealth 应为 deadly`);
      assert.equal(stealthRes.dc, 8);
    }
  }
});

test('修仙百艺熟练度精准挂钩 craft 判定且不跨艺串台', () => {
  const fanrenStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [{ key: 'hp', max: 100 }] };
  const gs = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    chaosLevel: 20,
    playerAttributes: { hp: 100, injury: 0, neili: 10, comprehension: 15, reputation: 5, karma: 0 },
    playerDossier: { crafts: { alchemy: 20, forging: 110, talisman: 5, formation: 5 } }
  };

  // 炼丹 20（入门）=> +1 丹道入门
  const alchemyRoll = resolveFateRoll({
    playerInput: '在院内开炉炼丹提纯灵草',
    gameState: gs,
    story: fanrenStory,
    rng: makeSeqRng([0.5, 0.5])
  });
  assert.equal(alchemyRoll.actionClass, 'craft');
  assert.ok(alchemyRoll.modifierBreakdown.some((b) => b.label === '丹道入门' && b.value === 1));

  // 炼器 110（精通）=> +2 器道精通
  const forgingRoll = resolveFateRoll({
    playerInput: '以地火锻造修补法器器胚',
    gameState: gs,
    story: fanrenStory,
    rng: makeSeqRng([0.5, 0.5])
  });
  assert.ok(forgingRoll.modifierBreakdown.some((b) => b.label === '器道精通' && b.value === 2));

  // 画符 5（初窥）=> 不吃丹道/器道修正
  const talismanRoll = resolveFateRoll({
    playerInput: '研墨朱砂试画火弹符',
    gameState: gs,
    story: fanrenStory,
    rng: makeSeqRng([0.5, 0.5])
  });
  assert.equal(talismanRoll.modifierBreakdown.some((b) => /丹道|器道|符箓|阵法/.test(b.label)), false);
});

test('FIX-011: 激发小聚灵阵打坐吐纳仍判 craft，斗法双符判 conflict 且不误触 T05_alchemy_talisman_craft', () => {
  const gs = { storyId: 'fanren_xiuxian', genre: 'xianxia', activeNpcs: [], npcs: {} };

  const cultClass = classifyAction('激发小聚灵阵打坐吐纳', gs);
  assert.equal(cultClass.actionClass, 'craft');
  assert.equal(cultClass.requiresRoll, true);
  assert.equal(cultClass.isTraining, true);

  const combatInput = '激发轻木护盾符硬抗反打火弹符';
  const combatClass = classifyAction(combatInput, gs);
  assert.equal(combatClass.actionClass, 'conflict');
  assert.equal(combatClass.requiresRoll, true);

  const fanrenStory = JSON.parse(fs.readFileSync(path.join(__dirname, '../stories/fanren_xiuxian.json'), 'utf8'));
  const t05 = (fanrenStory.triggers || []).find((t) => t.id === 'T05_alchemy_talisman_craft');
  assert.ok(t05 && Array.isArray(t05.conditions?.contains));
  assert.equal(
    t05.conditions.contains.some((kw) => combatInput.includes(kw)),
    false,
    '斗法激发护盾符/火弹符不应触发 T05_alchemy_talisman_craft'
  );
});

test('FIX-012: 凡人修仙传 5 个软触发器双端关键词一致、防误触且保留主动意图命中', async () => {
  const { evaluateActiveTriggers } = await import('../index.js');
  const { DEFAULT_STORIES } = await import('../../client/src/data/defaultStories.js');
  const serverStory = JSON.parse(fs.readFileSync(path.join(__dirname, '../stories/fanren_xiuxian.json'), 'utf8'));
  const clientStory = DEFAULT_STORIES.find((s) => s.id === 'fanren_xiuxian');
  assert.ok(clientStory, 'defaultStories.js 缺少 fanren_xiuxian');

  const targetIds = [
    'T07_morning_market_find',
    'T11_outer_sect_induction',
    'T14_inner_sect_promotion',
    'T17_imprint_erasure_fence',
    'T18_concealed_bait_ambush'
  ];
  for (const id of targetIds) {
    const sTrig = (serverStory.triggers || []).find((t) => t.id === id);
    const cTrig = (clientStory.triggers || []).find((t) => t.id === id);
    assert.ok(sTrig && cTrig, `双端均应存在触发器 ${id}`);
    assert.deepEqual(
      cTrig.conditions?.contains,
      sTrig.conditions?.contains,
      `双端 ${id} 的 conditions.contains 必须完全一致`
    );
  }

  const evalIds = (playerInput, attrOverrides = {}) => {
    const state = {
      storyId: 'fanren_xiuxian',
      currentLocation: '青松坊市·长租小院',
      currentTime: '清晨',
      triggeredEvents: [],
      playerAttributes: {
        hp: 100,
        injury: 0,
        neili: 120,
        comprehension: 30,
        silver: 50,
        gear: 20,
        reputation: 10,
        karma: 0,
        ...attrOverrides
      }
    };
    return evaluateActiveTriggers(state, serverStory, playerInput).matchedTriggers.map((t) => t.id);
  };

  // 负例防误触
  const bagMatched = evalIds('继续查看无名劫修储物袋');
  assert.equal(bagMatched.includes('T17_imprint_erasure_fence'), false, '查看无名劫修储物袋不应误触 T17');
  assert.equal(bagMatched.includes('T18_concealed_bait_ambush'), false, '查看无名劫修储物袋不应误触 T18');

  const jadeMatched = evalIds('在小院研读玉简', { comprehension: 30 });
  assert.equal(jadeMatched.includes('T07_morning_market_find'), false, '在小院研读玉简不应误触 T07');

  const shopMatched = evalIds('去百药堂买两瓶丹药', { neili: 40 });
  assert.equal(shopMatched.includes('T11_outer_sect_induction'), false, '去百药堂买两瓶丹药不应误触 T11');

  const skillMatched = evalIds('闭关研习筑基功法', { neili: 120 });
  assert.equal(skillMatched.includes('T14_inner_sect_promotion'), false, '闭关研习筑基功法不应误触 T14');

  // 正例主动意图正常命中
  assert.equal(evalIds('去鬼市找胡三娘销赃').includes('T17_imprint_erasure_fence'), true, '主动鬼市销赃应命中 T17');
  assert.equal(evalIds('运转龟息藏拙钓鱼').includes('T18_concealed_bait_ambush'), true, '主动龟息藏拙钓鱼应命中 T18');
  assert.equal(evalIds('去青松早市地摊捡漏', { comprehension: 25 }).includes('T07_morning_market_find'), true, '主动逛早市地摊捡漏应命中 T07');
  assert.equal(evalIds('参加外门试炼拜入百药堂', { neili: 35 }).includes('T11_outer_sect_induction'), true, '主动参加外门试炼拜入应命中 T11');
  assert.equal(evalIds('申请晋升内门获赐洞府', { neili: 120 }).includes('T14_inner_sect_promotion'), true, '主动晋升内门赐洞府应命中 T14');
});

test('FEAT-012 Wave 1B: resolveActiveTargetDefense 与法器攻伐压制、潜行词条、有效气血上限及 Prompt 注入', () => {
  // 1. resolveActiveTargetDefense 优先级与修为回退
  const mixedNpcState = baseJiuyinState({
    activeNpcs: ['npc_friendly', 'npc_hostile'],
    npcs: {
      npc_friendly: { name: '店小二', tier: 'mortal', disposition: 'friendly' },
      npc_hostile: {
        name: '黑衣劫修',
        tier: 'adept',
        disposition: 'hostile',
        equipped: { weapon: { stats: { def: 2 } }, armor: { stats: { def: 4 } } }
      }
    }
  });
  assert.equal(resolveActiveTargetDefense(mixedNpcState), 22); // adept(16) + 2 + 4

  const friendlyOnlyState = baseJiuyinState({
    activeNpcs: ['npc_friendly'],
    npcs: { npc_friendly: { name: '店小二', tier: 'mortal', disposition: 'friendly' } }
  });
  assert.equal(resolveActiveTargetDefense(friendlyOnlyState), 3);

  assert.equal(resolveActiveTargetDefense(baseJiuyinState({ playerAttributes: { neili: 20 } })), 7);
  assert.equal(resolveActiveTargetDefense(baseJiuyinState({ playerAttributes: { neili: 100 } })), 15);
  assert.equal(resolveActiveTargetDefense(baseJiuyinState({ playerAttributes: { neili: 240 } })), 26);

  // 2. 法器锋锐压制 (+2)、破甲词条、combatMod+gearAdvMod 钳制 [-2,3] 与总修正上限放宽至 5
  const highGearRoll = resolveFateRoll({
    playerInput: '祭出青竹剑斗法抢攻',
    gameState: baseJiuyinState({
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { hp: 100, injury: 0, neili: 130, comprehension: 40, gear: 120, reputation: 20, karma: 50 },
      activeNpcs: ['npc_thug'],
      npcs: { npc_thug: { name: '散修恶汉', tier: 'novice', disposition: 'hostile' } } // targetDef = 8
    }),
    stance: 'reckless', // +2
    derivedStats: {
      combatRollMod: 2,
      totalAtk: 12,
      totalDef: 11,
      traitBonuses: { armorPiercing: 3 } // effectiveAtk = 15, diff = +7 >= 6 => gearAdvMod = +2
    },
    rng: makeSeqRng([0.5, 0.5]) // 4 + 4 = 8
  });
  // attr(+2) + combat(+2) + gearAdv(+1, clamped to combined 3) + reckless(+2) = 7 => clamped to 5
  assert.equal(highGearRoll.modifier, 5);
  assert.ok(highGearRoll.modifierBreakdown.some((b) => b.label === '法器锋锐压制' && b.value === 1));
  assert.ok(highGearRoll.gearCombatNote.includes('攻伐15 vs 目标护体8（器物占优+2）'));
  assert.ok(highGearRoll.gearCombatNote.includes('护体11可减免斗法损血'));

  const promptBlock = buildDirectorChaosPromptBlock({ fateResult: highGearRoll, gameState: baseJiuyinState() });
  assert.ok(promptBlock.includes(`- 器物交锋态势：${highGearRoll.gearCombatNote}`));

  // 3. 器物攻伐占优 (+1) 与器物难破护体 (-1)
  const advOneRoll = resolveFateRoll({
    playerInput: '拔刀迎敌',
    gameState: baseJiuyinState({ playerAttributes: { hp: 100, injury: 0, neili: 10, gear: 10, karma: 50 } }), // targetDef = 7
    derivedStats: { totalAtk: 4, totalDef: 2 }, // effectiveAtk = 4, targetDef <= 8 => +1
    rng: makeSeqRng([0.5, 0.5])
  });
  assert.ok(advOneRoll.modifierBreakdown.some((b) => b.label === '器物攻伐占优' && b.value === 1));

  const hardBreakRoll = resolveFateRoll({
    playerInput: '出剑强攻老怪',
    gameState: baseJiuyinState({
      activeNpcs: ['npc_gm'],
      npcs: { npc_gm: { name: '宗师', tier: 'grandmaster', disposition: 'hostile' } } // targetDef = 42
    }),
    derivedStats: { totalAtk: 5, totalDef: 3 }, // diff = -37 <= -12 => -1
    rng: makeSeqRng([0.5, 0.5])
  });
  assert.ok(hardBreakRoll.modifierBreakdown.some((b) => b.label === '器物难破护体' && b.value === -1));
  assert.ok(hardBreakRoll.gearCombatNote.includes('破防吃力'));

  // 4. stealth 合并 stealthRollMod + traitBonuses.stealthBonus 并钳制 [-2, 2]
  const stealthTraitRoll = resolveFateRoll({
    playerInput: '夜探府库潜入',
    gameState: baseJiuyinState({ playerAttributes: { hp: 100, injury: 0, neili: 10, comprehension: 10, karma: 50 } }),
    derivedStats: { stealthRollMod: 1, traitBonuses: { stealthBonus: 2 } },
    rng: makeSeqRng([0.5, 0.5])
  });
  assert.ok(stealthTraitRoll.modifierBreakdown.some((b) => b.label === '潜踪身法' && b.value === 2));

  // 5. effectiveMaxHp = maxHp + maxHpBonus 参与危殆气血判定
  const hpBonusRoll = resolveFateRoll({
    playerInput: '拔刀硬撼对手',
    gameState: baseJiuyinState({
      playerAttributes: { hp: 45, injury: 0, neili: 10, comprehension: 10, gear: 10, karma: 50 },
      playerAttributeMax: { hp: 100 }
    }),
    derivedStats: { maxHpBonus: 100 }, // effectiveMaxHp = 200, 25% = 50 => hp 45 触发气血垂危 -1
    rng: makeSeqRng([0.5, 0.5])
  });
  assert.ok(hpBonusRoll.modifierBreakdown.some((b) => b.label === '气血垂危' && b.value === -1));
});

test('FEAT-012 Wave 1B: enforceFateOutcomeGuard 非战斗止血铁律、护体减伤与内伤减免', () => {
  const gs = baseJiuyinState();

  // 1. 非战斗行动（craft / social / explore / stealth / isTraining）零代价绝不补扣 hp
  for (const actionClass of ['craft', 'social', 'explore', 'stealth']) {
    const failRes = enforceFateOutcomeGuard({
      fateResult: { requiresRoll: true, tier: 'failure', actionClass },
      parsedDirector: { storyText: '未能如愿', attributeChanges: { player: {} } },
      currentGameState: gs
    });
    assert.equal(failRes.guardedDirector.attributeChanges.player.hp, undefined, `${actionClass} failure 不应补扣气血`);
    assert.equal(failRes.mitigatedHp, 0);

    const partialRes = enforceFateOutcomeGuard({
      fateResult: { requiresRoll: true, tier: 'partial_success', actionClass },
      parsedDirector: { storyText: '勉强推进', attributeChanges: { player: {} } },
      currentGameState: gs
    });
    assert.equal(partialRes.guardedDirector.attributeChanges.player.hp, undefined, `${actionClass} partial_success 不应补扣气血`);
  }

  const trainingFail = enforceFateOutcomeGuard({
    fateResult: { requiresRoll: true, tier: 'failure', isTraining: true },
    parsedDirector: { storyText: '吐纳微滞', attributeChanges: { player: {} } },
    currentGameState: gs
  });
  assert.equal(trainingFail.guardedDirector.attributeChanges.player.hp, undefined, '练功下签不应补扣气血');

  // 2. 战斗行动（conflict）在 failure / great_success 均触发护体减伤且保底至少扣 1 血
  const conflictMitigated = enforceFateOutcomeGuard({
    fateResult: { requiresRoll: true, tier: 'failure', actionClass: 'conflict' },
    parsedDirector: { storyText: '遭剑气扫中', attributeChanges: { player: { hp: -10, injury: 5 } } },
    currentGameState: gs,
    derivedStats: { totalDef: 11, traitBonuses: { injuryResist: 2 } } // mitigated = min(6, 3) = 3; injMit = min(4, 2) = 2
  });
  assert.equal(conflictMitigated.guardedDirector.attributeChanges.player.hp, -7);
  assert.equal(conflictMitigated.mitigatedHp, 3);
  assert.equal(conflictMitigated.guardedDirector.attributeChanges.player.injury, 3);
  assert.ok(conflictMitigated.guardNotes.some((n) => n.includes('护体法器减伤 3 点气血')));
  assert.ok(conflictMitigated.guardNotes.some((n) => n.includes('护体词条减免 2 点内伤')));

  // great_success 下若有斗法扣血也走护体减伤，且 injury === 1 可被 resist 减至 0
  const greatMitigated = enforceFateOutcomeGuard({
    fateResult: { requiresRoll: true, tier: 'great_success', actionClass: 'conflict' },
    parsedDirector: { storyText: '以伤换胜破敌', attributeChanges: { player: { hp: -10, injury: 1 } } },
    currentGameState: gs,
    derivedStats: { totalDef: 15, traitBonuses: { injuryResist: 1 } } // mitigated = min(6, 4) = 4
  });
  assert.equal(greatMitigated.guardApplied, true);
  assert.equal(greatMitigated.guardedDirector.attributeChanges.player.hp, -6);
  assert.equal(greatMitigated.mitigatedHp, 4);
  assert.equal(greatMitigated.guardedDirector.attributeChanges.player.injury, 0);

  // 保底至少扣 1 血（rawLoss = 1 时不减至 0）
  const minOneLoss = enforceFateOutcomeGuard({
    fateResult: { requiresRoll: true, tier: 'partial_success', actionClass: 'conflict' },
    parsedDirector: { storyText: '轻擦衣袖', attributeChanges: { player: { hp: -1 } } },
    currentGameState: gs,
    derivedStats: { totalDef: 20 }
  });
  assert.equal(minOneLoss.guardedDirector.attributeChanges.player.hp, -1);
  assert.equal(minOneLoss.mitigatedHp, 0);
});
