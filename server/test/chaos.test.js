import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DISPOSITION_LABELS,
  STANCE_CONFIG,
  FATE_TIER_META,
  classifyAction,
  resolveFateRoll,
  evaluateChaosOracle,
  advanceWorldClocks,
  buildDirectorChaosPromptBlock,
  enforceFateOutcomeGuard
} from '../utils/chaosEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHAOS_ENGINE_PATH = path.join(__dirname, '../utils/chaosEngine.js');

const L0_L1_BLACKLIST_RE = /灵气|灵力|灵脉|灵石|筑基|炼气|金丹|元婴|化神|渡劫|飞升|法宝|飞剑|雷劫|洞天福地|灵根|叮|宿主|系统面板|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|元宝|钻石|点券|魔力|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|传世|走火入魔|石桥镇|六合行会|天工匠门|芦洲|漕帮|发条木甲|山魈|胶妖|箱魅/;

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
  assert.deepEqual(Object.keys(FATE_TIER_META), ['routine', 'great_success', 'partial_success', 'failure']);
});

test('classifyAction 正确区分日常豁免与五大高张力类别', () => {
  const gs = baseJiuyinState();
  for (const input of ['沿官道赶路去苏州城郊', '在茶摊喝茶休息', '整理行囊歇脚', '与店小二闲谈几句', '']) {
    const res = classifyAction(input, gs);
    assert.equal(res.actionClass, 'routine');
    assert.equal(res.requiresRoll, false);
  }
  assert.equal(classifyAction('拔刀逼退拦路恶汉', gs).actionClass, 'conflict');
  assert.equal(classifyAction('夜探青云堡并翻墙潜入', gs).actionClass, 'stealth');
  assert.equal(classifyAction('盘问掌柜打听失踪镖车下落', gs).actionClass, 'social');
  assert.equal(classifyAction('运功调息并研读残页', gs).actionClass, 'craft');
  assert.equal(classifyAction('下矿探查荒窑密室机关', gs).actionClass, 'explore');

  const hostileState = baseJiuyinState({
    activeNpcs: ['npc_guard'],
    npcs: { npc_guard: { name: '巡防捕头', disposition: 'wary' } }
  });
  const tenseTalk = classifyAction('拱手道明来意试试口风', hostileState);
  assert.equal(tenseTalk.actionClass, 'social');
  assert.equal(tenseTalk.requiresRoll, true);
});

test('resolveFateRoll 三段式裁决、调档修正、伤势钳位与鲁莽压力', () => {
  const routineRes = resolveFateRoll({ playerInput: '整理行囊喝口茶', gameState: baseJiuyinState() });
  assert.equal(routineRes.requiresRoll, false);
  assert.equal(routineRes.tier, 'routine');

  // 2d6 = 5 + 5 = 10, cautious(+1) => 11 => great_success
  const great = resolveFateRoll({
    playerInput: '拔刀护住商队',
    gameState: baseJiuyinState(),
    stance: 'cautious',
    rng: makeSeqRng([0.75, 0.75])
  });
  assert.equal(great.d1, 5);
  assert.equal(great.d2, 5);
  assert.equal(great.modifier, 1);
  assert.equal(great.total, 11);
  assert.equal(great.tier, 'great_success');

  // 2d6 = 4 + 4 = 8, normal(0) => 8 => partial_success
  const partial = resolveFateRoll({
    playerInput: '暗中尾随可疑牙人',
    gameState: baseJiuyinState(),
    stance: 'normal',
    rng: makeSeqRng([0.55, 0.55])
  });
  assert.equal(partial.total, 8);
  assert.equal(partial.tier, 'partial_success');

  // 2d6 = 2 + 2 = 4, reckless(-1) + injury>=60(-2) + low hp(-1) + high chaos(-1) => raw -5 clamped to -4
  const woundedState = baseJiuyinState({
    chaosLevel: 75,
    playerAttributes: { hp: 15, injury: 65, neili: 5, comprehension: 5, silver: 10, gear: 30, reputation: 0, karma: 50 }
  });
  const fail = resolveFateRoll({
    playerInput: '强行硬闯宗师演武厅',
    gameState: woundedState,
    stance: 'reckless',
    rng: makeSeqRng([0.2, 0.2])
  });
  assert.equal(fail.modifier, -4);
  assert.equal(fail.total, 0);
  assert.equal(fail.tier, 'failure');
  assert.equal(fail.recklessPressure, true);
  assert.ok(fail.penaltyHint.length > 0);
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
  assert.equal(cooled.nextChaosLevel, 34); // 20 + 8(reckless) + 6(failure)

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

  // 非 jiuyin_sandbox 走通用池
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
  assert.ok(block.includes('【在场与暗处 NPC 自主意志铁律】'));
  assert.ok(block.includes('周铁尺[敌对]'));
  assert.ok(block.includes('宋掌柜'));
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

test('L0/L1 禁用词红线：chaosEngine 源码及 jiuyin_sandbox 输出零命中黑名单', () => {
  const sourceText = fs.readFileSync(CHAOS_ENGINE_PATH, 'utf8');
  assert.equal(L0_L1_BLACKLIST_RE.test(sourceText), false, 'chaosEngine.js 不得包含任何 L0/L1 禁用词');

  // 逐一抽取 jiuyin_sandbox 池并检查 Prompt 组装结果
  for (let i = 0; i < 8; i += 1) {
    const gs = baseJiuyinState({ chaosLevel: 90, chaosCooldown: 0 });
    const fate = resolveFateRoll({ playerInput: '硬闯荒窑禁地', gameState: gs, stance: 'reckless', rng: makeSeqRng([0.1, 0.1]) });
    const oracle = evaluateChaosOracle({ gameState: gs, storyId: 'jiuyin_sandbox', fateResult: fate, rng: makeSeqRng([0.01, i * 0.125 + 0.05, 0.5, 0.5]) });
    const clocks = advanceWorldClocks({ gameState: gs, fateResult: fate, oracleResult: oracle, turnCount: 3 });
    const block = buildDirectorChaosPromptBlock({ fateResult: fate, oracleResult: oracle, clockResult: clocks, gameState: gs });
    assert.equal(L0_L1_BLACKLIST_RE.test(block), false, `jiuyin_sandbox 第 ${i} 号神谕输出不得含禁用词`);
  }
});
