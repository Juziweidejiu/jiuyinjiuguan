/**
 * 零依赖同构高动荡沙盒引擎纯函数模块（服务端/前端共享契约）
 */

export const DISPOSITION_LABELS = { friendly: '友善', neutral: '中立', wary: '戒备', hostile: '敌对' };

export const STANCE_CONFIG = {
  cautious: { key: 'cautious', label: '稳妥', rollModifier: 1, chaosDelta: -2, riskNote: '稳扎稳打，收放有度' },
  normal: { key: 'normal', label: '寻常', rollModifier: 0, chaosDelta: 0, riskNote: '依势而行，不偏不倚' },
  reckless: { key: 'reckless', label: '搏命', rollModifier: -1, chaosDelta: 8, riskNote: '孤注一掷，锋芒外露' }
};

export const FATE_TIER_META = {
  routine: { key: 'routine', label: '日常', title: '行止如常', summary: '寻常行止，无须问卜定数' },
  great_success: { key: 'great_success', label: '上签', title: '上签·顺水行舟', summary: '天时人和皆顺，顺势可成' },
  partial_success: { key: 'partial_success', label: '中签', title: '中签·险渡暗礁', summary: '事虽可成，然必有所损或生余波' },
  failure: { key: 'failure', label: '下签', title: '下签·折戟惊涛', summary: '势逆招滞，意图落空且必遭反制' }
};

const ACTION_RULES = [
  { actionClass: 'conflict', reason: '涉及交手、冲突或强硬对抗', pattern: /拔刀|出剑|动手|偷袭|强攻|强行|夺路|突围|脱身|闪避|招架|还手|交手|切磋|比武|击杀|刺杀|硬闯|夺取|抢夺|反击|阻拦|暗器|放毒|格挡|破阵|拼命|搏杀|开火|射击|开枪|砍|劈|刺|砸/ },
  { actionClass: 'stealth', reason: '涉及潜行、掩藏或暗中试探', pattern: /潜行|潜入|摸黑|跟踪|尾随|偷听|窃听|撬锁|偷窃|躲藏|隐匿|翻墙|夜探|乔装|易容|下药|迷药|潜伏|骇入|黑入/ },
  { actionClass: 'craft', reason: '涉及练功、疗伤、铸兵或钻研破境', pattern: /练功|吐纳|打坐|运功|破境|突破|闭关|参悟|研读|残页|锻造|铸剑|修补|磨刀|配药|治伤|调息|疗伤|包扎|改装/ },
  { actionClass: 'explore', reason: '涉及险地搜查、解谜或探查线索', pattern: /探索|搜查|搜刮|翻找|入洞|下矿|禁地|密室|机关|陷阱|攀爬|涉水|追踪|拆解|验尸|探查/ },
  { actionClass: 'social', reason: '涉及交涉、盘问、施压或利益博弈', pattern: /威胁|勒索|套话|说服|讨价|讲价|欺瞒|威逼|贿赂|求医|赊账|结交|打听|打探|试探|谈判|质问|盘问|押镖|接单|交易/ }
];

const ROUTINE_PATTERN = /闲聊|闲谈|寒暄|赶路|歇脚|喝茶|饮茶|喝水|吃干粮|整理行囊|收拾包袱|休息|睡觉|打盹|散步|看风景/;

const JIUYIN_ORACLE_POOL = [
  { id: 'oracle_caobang_check', category: 'third_party', title: '漕帮暗桩盘查', clockTitle: '芦洲漕帮水路盘查', clockCategory: 'faction', consequence: '芦洲漕帮水手借盘查私货拦路索要过路茶钱，拒交便强行扣人', prompt: '正值风紧之际，芦洲漕帮的两名巡路汉子提着铁尺靠拢盘问来历与行囊底细，顺势索要过路茶钱，应对失据便会强行扣货生事。' },
  { id: 'oracle_broker_betrayal', category: 'betrayal', title: '市井牙人临时变卦', clockTitle: '市井口风走漏生变', clockCategory: 'faction', consequence: '中间人临时抬价毁约，甚至暗中将你的落脚处卖给对头', prompt: '原定说好的行情或门路骤生变故，牵线人见利起意临时翻脸加码，非得多出碎银或另立凭据才肯松口。' },
  { id: 'oracle_delayed_grudge', category: 'delayed_hook', title: '暗记落眼·因果埋伏', spawnsHook: true, hookLabel: '茶肆暗记寻仇', hookPrompt: '先前与你擦肩或吃过亏的江湖帮闲暗中记下了你的衣着招数，如今纠集两名好手循着市井口风堵上门来算总账！', prompt: '角落里有人不动声色地记下了你的面貌与腰间兵刃，旋即转身消失在巷口人流中——此番梁子虽未当场爆发，日后多半要回头寻仇。' },
  { id: 'oracle_rain_and_miasma', category: 'environment', title: '骤雨毒瘴与旧垒异动', clockTitle: '近三十年旧垒机括惊醒', clockCategory: 'threat', consequence: '天时湿寒引动内息滞涩，或近三十年废矿旧垒的发条木甲卫被震动惊醒封路', prompt: '天色骤阴，湿冷山风夹着微弱瘴气扑面而来，弓弦受潮发沉；若身处荒矿旧垒附近，壁间前朝遗留的发条木甲卫似被动静惊动，发出喀嚓机括声。' }
];

const GENERIC_ORACLE_POOL = [
  { id: 'oracle_generic_intercept', category: 'third_party', title: '旁路势力半途截胡', clockTitle: '第三方势力合围', clockCategory: 'faction', consequence: '第三方人马趁乱插手，企图抢占先机或封锁退路', prompt: '局外势力闻风而动，悄然卡住要道，企图在双方相持之际坐收渔利。' },
  { id: 'oracle_generic_betrayal', category: 'betrayal', title: '协作者临时变卦', clockTitle: '盟约裂痕扩大', clockCategory: 'faction', consequence: '原本口头应承的中间人撕毁约定，反手索要更高筹码', prompt: '牵涉利益的在场人物临时反悔，开出更苛刻的条件，逼迫主角当场让步。' },
  { id: 'oracle_generic_hook', category: 'delayed_hook', title: '暗处耳目记下破绽', spawnsHook: true, hookLabel: '旧怨循迹寻来', hookPrompt: '先前暗中盯梢的耳目已摸清你的行踪，如今带着增援迎面拦路讨要说法！', prompt: '暗处有耳目盯上了你的破绽并悄然退去，暂未动手，但日后势必引来后续麻烦。' },
  { id: 'oracle_generic_hazard', category: 'environment', title: '地势环境骤生险阻', clockTitle: '险境恶化逼近', clockCategory: 'threat', consequence: '周遭环境骤然恶化，退路收窄且行动受限', prompt: '天时地利骤变，狂风骤雨或险恶地形打乱原有节奏，稍有不慎便会陷于被动。' }
];

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

/** 判定玩家输入所属行动类型，日常非对抗行为豁免掷骰。 */
export function classifyAction(playerInput, gameState) {
  const text = typeof playerInput === 'string' ? playerInput.trim() : '';
  if (!text) return { actionClass: 'routine', requiresRoll: false, reason: '空输入按日常静默处理' };
  for (const rule of ACTION_RULES) {
    if (rule.pattern.test(text)) return { actionClass: rule.actionClass, requiresRoll: true, reason: rule.reason };
  }
  if (ROUTINE_PATTERN.test(text)) {
    return { actionClass: 'routine', requiresRoll: false, reason: '日常行止、饮茶赶路或整理行囊，无须掷骰' };
  }
  const hasHostilePresent = Array.isArray(gameState?.activeNpcs) && gameState.activeNpcs.some((id) => {
    const disp = gameState?.npcs?.[id]?.disposition;
    return disp === 'hostile' || disp === 'wary';
  });
  if (hasHostilePresent && text.length >= 6) {
    return { actionClass: 'social', requiresRoll: true, reason: '戒备或敌对人物在场，言语举止牵动局势' };
  }
  return { actionClass: 'routine', requiresRoll: false, reason: '寻常叙事推进，无须掷骰' };
}

function evaluateAttributeModifier(actionClass, gameState, story) {
  const attrs = gameState?.playerAttributes || {};
  if (['neili', 'comprehension', 'gear', 'reputation', 'karma'].some((k) => k in attrs)) {
    const neili = Number(attrs.neili ?? 0);
    const comp = Number(attrs.comprehension ?? 0);
    const gear = Number(attrs.gear ?? 0);
    const rep = Number(attrs.reputation ?? 0);
    const karma = Number(attrs.karma ?? 50);
    if (actionClass === 'conflict') return (neili >= 120 || gear >= 120) ? 2 : (neili >= 45 || gear >= 60 || comp >= 50) ? 1 : (gear <= 15 && neili < 10) ? -1 : 0;
    if (actionClass === 'stealth') return (comp >= 80 || karma >= 75) ? 2 : (comp >= 35 || karma >= 60) ? 1 : karma <= 25 ? -1 : 0;
    if (actionClass === 'social') return rep >= 180 ? 2 : (rep >= 50 || karma >= 65) ? 1 : (rep <= 0 && karma <= 30) ? -1 : 0;
    if (actionClass === 'craft') return (comp >= 100 || neili >= 100) ? 2 : (comp >= 30 || neili >= 30) ? 1 : (comp <= 2 && neili <= 5) ? -1 : 0;
    return (karma >= 80 || comp >= 80) ? 2 : (karma >= 60 || comp >= 30) ? 1 : karma <= 25 ? -1 : 0;
  }
  const defs = Array.isArray(story?.globalAttributes) ? story.globalAttributes : [];
  const ratios = defs.filter((d) => d?.key && d.key !== 'injury' && typeof attrs[d.key] === 'number')
    .map((d) => attrs[d.key] / Math.max(1, Number(d.max ?? 100)));
  if (ratios.length === 0) return 0;
  const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  return avg >= 0.75 ? 2 : avg >= 0.5 ? 1 : avg <= 0.15 ? -1 : 0;
}

/** 执行 2d6 + 封顶修正 [-4, +4] 天命裁决。 */
export function resolveFateRoll({ playerInput, gameState, story, stance = 'normal', rng = Math.random }) {
  const normalizedStance = STANCE_CONFIG[stance] ? stance : 'normal';
  const classification = classifyAction(playerInput, gameState);
  if (!classification.requiresRoll) {
    const m = FATE_TIER_META.routine;
    return { requiresRoll: false, actionClass: classification.actionClass, reason: classification.reason, stance: normalizedStance, d1: null, d2: null, modifier: 0, total: null, modifierBreakdown: [], tier: 'routine', tierLabel: m.label, title: m.title, summary: m.summary, penaltyHint: '', recklessPressure: false };
  }

  const rollDie = () => clamp(Math.floor(rng() * 6) + 1, 1, 6);
  const d1 = rollDie();
  const d2 = rollDie();
  const breakdown = [];
  const attrMod = evaluateAttributeModifier(classification.actionClass, gameState, story);
  if (attrMod !== 0) breakdown.push({ label: '功底态势', value: attrMod });

  const attrs = gameState?.playerAttributes || {};
  const injury = Number(attrs.injury ?? 0);
  if (injury >= 60) breakdown.push({ label: '重创内伤', value: -2 });
  else if (injury >= 30) breakdown.push({ label: '内伤牵掣', value: -1 });

  const hpDefMax = Array.isArray(story?.globalAttributes) ? (story.globalAttributes.find((a) => a.key === 'hp')?.max ?? 100) : 100;
  const maxHp = Number(gameState?.playerAttributeMax?.hp ?? hpDefMax);
  if (Number(attrs.hp ?? maxHp) <= Math.max(20, Math.round(maxHp * 0.25))) breakdown.push({ label: '气血垂危', value: -1 });

  const stanceMod = STANCE_CONFIG[normalizedStance].rollModifier;
  if (stanceMod !== 0) breakdown.push({ label: `行事·${STANCE_CONFIG[normalizedStance].label}`, value: stanceMod });
  if (Number(gameState?.chaosLevel ?? 20) >= 70) breakdown.push({ label: '动荡压迫', value: -1 });

  const modifier = clamp(breakdown.reduce((sum, item) => sum + item.value, 0), -4, 4);
  const total = d1 + d2 + modifier;
  const recklessPressure = (classification.actionClass === 'conflict' || classification.actionClass === 'social')
    && Number(attrs.neili ?? 0) <= 15 && Number(attrs.reputation ?? 0) <= 10
    && (normalizedStance === 'reckless' || /硬闯|挑战|宗师|门主|掌门|刺杀|强夺|单挑|六扇门|围攻/.test(String(playerInput || '')));

  const tier = total >= 10 ? 'great_success' : total <= 6 ? 'failure' : 'partial_success';
  const meta = FATE_TIER_META[tier];
  const penaltyHint = tier === 'failure'
    ? (recklessPressure ? '根基浅薄而强撼险局，此番折戟必遭重创或引动强敌反制。' : '此番失手受挫，必损气血、失财物或招致局势恶化。')
    : tier === 'partial_success'
      ? (recklessPressure ? '虽勉强涉险得手，但根基不足已露破绽，须防后患或内伤损耗。' : '事虽可成，然必付气血耗损、兵刃磨损或暗流推进之代价。')
      : (recklessPressure ? '侥幸抢得先机，然名微力浅，暗处已有人盯上你的动向。' : '');

  return { requiresRoll: true, actionClass: classification.actionClass, reason: classification.reason, stance: normalizedStance, d1, d2, modifier, total, modifierBreakdown: breakdown, tier, tierLabel: meta.label, title: meta.title, summary: meta.summary, penaltyHint, recklessPressure };
}

/** 评估江湖变数神谕、滞后因果队列（pendingHooks）与动荡度更新。 */
export function evaluateChaosOracle({ gameState, storyId, fateResult, stance = 'normal', rng = Math.random }) {
  const effectiveStance = STANCE_CONFIG[stance] ? stance : (fateResult?.stance || 'normal');
  const nextTurnCount = (Number.isFinite(gameState?.turnCount) ? gameState.turnCount : 0) + 1;
  const prevChaos = clamp(Number.isFinite(gameState?.chaosLevel) ? gameState.chaosLevel : 20, 10, 100);
  const prevCooldown = Math.max(0, Number.isFinite(gameState?.chaosCooldown) ? gameState.chaosCooldown : 0);
  const prevHooks = Array.isArray(gameState?.pendingHooks) ? gameState.pendingHooks : [];

  const tierDelta = fateResult?.tier === 'failure' ? 6 : fateResult?.tier === 'partial_success' ? 2 : fateResult?.tier === 'great_success' ? -3 : -1;
  const nextChaosLevel = clamp(prevChaos + STANCE_CONFIG[effectiveStance].chaosDelta + tierDelta, 10, 100);

  const dueIdx = prevHooks.findIndex((h) => Number(h?.triggerAtTurn) <= nextTurnCount);
  if (dueIdx !== -1) {
    const dueHook = prevHooks[dueIdx];
    const triggeredOracle = { id: dueHook.id || `hook_${nextTurnCount}`, category: 'delayed_hook', title: dueHook.label || '旧账兑现', prompt: dueHook.prompt || '先前埋下的因果如今骤然找上门来。', source: dueHook.source || 'pending_hook' };
    return { nextChaosLevel, nextCooldown: Math.max(1, prevCooldown > 0 ? prevCooldown - 1 : 1), triggeredOracle, spawnedHook: null, nextPendingHooks: prevHooks.filter((_, i) => i !== dueIdx).slice(0, 3), oraclePromptText: `【滞后因果兑现·${triggeredOracle.title}】：${triggeredOracle.prompt}` };
  }

  if (prevCooldown > 0 || fateResult?.requiresRoll === false) {
    return { nextChaosLevel, nextCooldown: Math.max(0, prevCooldown - 1), triggeredOracle: null, spawnedHook: null, nextPendingHooks: prevHooks.slice(0, 3), oraclePromptText: '' };
  }

  const threshold = (15 + Math.floor(prevChaos * 0.45) + (fateResult?.tier === 'failure' ? 25 : 0)) / 100;
  if (rng() >= threshold) {
    return { nextChaosLevel, nextCooldown: 0, triggeredOracle: null, spawnedHook: null, nextPendingHooks: prevHooks.slice(0, 3), oraclePromptText: '' };
  }

  const pool = storyId === 'jiuyin_sandbox' ? JIUYIN_ORACLE_POOL : GENERIC_ORACLE_POOL;
  const picked = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  const nextCooldown = 1 + Math.floor(rng() * 2);
  let spawnedHook = null;
  let nextPendingHooks = prevHooks.slice(0, 3);
  if (picked.spawnsHook && nextPendingHooks.length < 3) {
    spawnedHook = { id: `hook_${nextTurnCount}_${Math.floor(rng() * 1000)}`, label: picked.hookLabel || picked.title, triggerAtTurn: nextTurnCount + 2 + Math.floor(rng() * 3), source: picked.id, prompt: picked.hookPrompt || picked.prompt };
    nextPendingHooks = [...nextPendingHooks, spawnedHook].slice(0, 3);
  }
  return { nextChaosLevel, nextCooldown, triggeredOracle: { ...picked }, spawnedHook, nextPendingHooks, oraclePromptText: `【江湖变数神谕·${picked.title}】：${picked.prompt}` };
}

/** 推进、合并并引爆江湖暗流时钟（活跃上限 3 条，格数为 4 或 6）。 */
export function advanceWorldClocks({ gameState, fateResult, oracleResult, directorClockUpdates, turnCount }) {
  const safeTurn = Number.isFinite(turnCount) ? turnCount : (Number(gameState?.turnCount ?? 0) + 1);
  const validCategories = new Set(['threat', 'faction', 'injury', 'opportunity']);
  const clocks = (Array.isArray(gameState?.worldClocks) ? gameState.worldClocks : []).map((c) => {
    const segments = c?.segments === 6 ? 6 : 4;
    return { ...c, category: validCategories.has(c?.category) ? c.category : 'threat', segments, progress: clamp(Number(c?.progress ?? 0), 0, segments), status: ['active', 'triggered', 'resolved'].includes(c?.status) ? c.status : 'active' };
  });

  const findUrgentActive = (cats) => clocks.filter((c) => c.status === 'active' && (!cats || cats.includes(c.category))).sort((a, b) => (b.progress / b.segments) - (a.progress / a.segments))[0];
  const addOrAdvanceClock = (spec) => {
    const cat = validCategories.has(spec.category) ? spec.category : 'threat';
    const existing = clocks.find((c) => c.status === 'active' && ((spec.id && c.id === spec.id) || (spec.title && c.title === spec.title)));
    if (existing) {
      existing.progress = clamp(existing.progress + Number(spec.delta ?? 1), 0, existing.segments);
      existing.updatedTurn = safeTurn;
      if (existing.progress === 0 && Number(spec.delta ?? 0) < 0) existing.status = 'resolved';
      return;
    }
    if (clocks.filter((c) => c.status === 'active').length >= 3 || !spec.title) return;
    const segments = spec.segments === 6 ? 6 : 4;
    clocks.push({ id: spec.id || `clock_${safeTurn}_${clocks.length + 1}`, title: String(spec.title).slice(0, 14), category: cat, segments, progress: clamp(Number(spec.delta ?? 1), 0, segments), consequence: spec.consequence || '暗流合围，局面骤然失控', status: 'active', ...(spec.sourceNpcId ? { sourceNpcId: spec.sourceNpcId } : {}), updatedTurn: safeTurn });
  };

  if (Array.isArray(directorClockUpdates)) directorClockUpdates.forEach((u) => { if (u && typeof u === 'object') addOrAdvanceClock(u); });

  const tier = fateResult?.tier;
  if (tier === 'failure') {
    const urgent = findUrgentActive(['threat', 'faction']);
    if (urgent) {
      urgent.progress = clamp(urgent.progress + 1, 0, urgent.segments);
      urgent.updatedTurn = safeTurn;
    } else {
      const oracle = oracleResult?.triggeredOracle;
      const loc = gameState?.currentLocation || '江湖暗处';
      addOrAdvanceClock({ title: oracle?.clockTitle || `${loc.slice(0, 8)}危机渐近`, category: oracle?.clockCategory || 'threat', segments: 4, delta: 1, consequence: oracle?.consequence || '失手风声走漏，盯梢人马合围而来' });
    }
  } else if (tier === 'partial_success' && oracleResult?.triggeredOracle && !oracleResult.triggeredOracle.spawnsHook) {
    const oracle = oracleResult.triggeredOracle;
    addOrAdvanceClock({ title: oracle.clockTitle || oracle.title.slice(0, 14), category: oracle.clockCategory || 'threat', segments: 4, delta: 1, consequence: oracle.consequence || '余波未平，暗处局势趋紧' });
  } else if (tier === 'great_success') {
    const crisis = findUrgentActive(['threat', 'faction', 'injury']);
    if (crisis) {
      crisis.progress = Math.max(0, crisis.progress - 1);
      crisis.updatedTurn = safeTurn;
      if (crisis.progress <= 0) crisis.status = 'resolved';
    }
  }

  if (Number(gameState?.playerAttributes?.injury ?? 0) >= 60 && fateResult?.actionClass !== 'craft') {
    addOrAdvanceClock({ id: 'clock_injury_worsen', title: '内伤沉疴侵脉', category: 'injury', segments: 4, delta: 1, consequence: '内伤瘀血攻心，气血运转不畅，急须调息求医' });
  }

  const triggeredClocks = [];
  clocks.forEach((c) => {
    if (c.status === 'active' && c.progress >= c.segments) {
      c.progress = c.segments;
      c.status = 'triggered';
      triggeredClocks.push({ ...c });
    }
  });

  const activeLines = clocks.filter((c) => c.status === 'active').map((c) => `- ${c.title} [${c.progress}/${c.segments}]（满格后果：${c.consequence}）`);
  const triggeredLines = triggeredClocks.map((c) => `- 【暗流时钟满格引爆·${c.title}】：${c.consequence}（必须在本幕兑现此后果！）`);
  const clockPromptText = [...triggeredLines, ...(activeLines.length > 0 ? ['【当前活跃暗流时钟】：', ...activeLines] : [])].join('\n');
  return { worldClocks: clocks, triggeredClocks, clockPromptText };
}

/** 组装注入 Director System Prompt 的天命硬约束与 NPC 自主反制铁律。 */
export function buildDirectorChaosPromptBlock({ fateResult, oracleResult, clockResult, gameState }) {
  const parts = [];
  if (fateResult?.requiresRoll) {
    const modStr = fateResult.modifier >= 0 ? `+${fateResult.modifier}` : `${fateResult.modifier}`;
    const tierRule = fateResult.tier === 'failure'
      ? '- 铁律：本轮必败或遭明显反制，严禁让主角顺利达成意图，严禁给予威望、心得、碎银或内力正向增长！'
      : fateResult.tier === 'partial_success'
        ? '- 铁律：本轮虽可勉力成事，但必须在叙事与 attributeChanges 中体现真实代价（损气血、耗财物、磨兵刃或招惹是非）。'
        : '- 铁律：顺水行舟，可自然给予合理推进或微幅正反馈，仍须守住武侠克制白描。';
    parts.push(`【天命裁决铁律（引擎已定生死，严禁擅改结局）】：\n- 行动类别：${fateResult.actionClass} | 行事分寸：${STANCE_CONFIG[fateResult.stance]?.label || '寻常'}\n- 算筹裁决：2d6(${fateResult.d1}+${fateResult.d2}) + 修正(${modStr}) = ${fateResult.total} → 【${fateResult.title}】\n- 裁决要旨：${fateResult.summary}${fateResult.penaltyHint ? `\n- 硬性代价要求：${fateResult.penaltyHint}` : ''}\n${tierRule}`);
  }
  if (oracleResult?.oraclePromptText) parts.push(oracleResult.oraclePromptText);
  if (clockResult?.clockPromptText) parts.push(clockResult.clockPromptText);

  const npcs = gameState?.npcs || {};
  const resistantLines = [];
  const goalLines = [];
  (Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : []).forEach((id) => {
    const npc = npcs[id];
    if (!npc) return;
    const disp = npc.disposition || 'neutral';
    const intent = npc.stanceIntent ? `（盘算：${npc.stanceIntent}）` : '';
    if (disp === 'wary' || disp === 'hostile') {
      resistantLines.push(`- ${npc.name || id}[${DISPOSITION_LABELS[disp]}]${intent}：内心想法「${npc.innerThought || '心存防备'}」，短期图谋「${npc.shortTermGoal || '审时度势'}」`);
    } else if (npc.shortTermGoal) {
      goalLines.push(`- ${npc.name || id}：短期图谋「${npc.shortTermGoal}」${intent}`);
    }
  });
  if (resistantLines.length > 0 || goalLines.length > 0) {
    parts.push(`【在场与暗处 NPC 自主意志铁律】：\n${resistantLines.length > 0 ? `凡态度为「戒备」或「敌对」者，严禁轻易顺从主角请求、泄密或留手，必须依其内心与图谋采取试探、拒斥、虚与委蛇或先手反制：\n${resistantLines.join('\n')}\n` : ''}${goalLines.length > 0 ? `凡具备短期图谋的在场人物，即便主角忽略他，也须同步推进其自身算计：\n${goalLines.join('\n')}` : ''}`.trim());
  }
  return parts.join('\n\n');
}

/** Post-Director 引擎护栏：剥离下签非法正增益、补扣兜底代价并执行非致命危殆兜底。 */
export function enforceFateOutcomeGuard({ fateResult, parsedDirector, currentGameState, story }) {
  if (!parsedDirector || typeof parsedDirector !== 'object' || !fateResult?.requiresRoll) {
    return { guardedDirector: parsedDirector, guardApplied: false, guardNotes: [], nearDeathTriggered: false };
  }
  const tier = fateResult.tier;
  if (tier !== 'failure' && tier !== 'partial_success') {
    return { guardedDirector: parsedDirector, guardApplied: false, guardNotes: [], nearDeathTriggered: false };
  }

  const rawChanges = (parsedDirector.attributeChanges && typeof parsedDirector.attributeChanges === 'object') ? parsedDirector.attributeChanges : {};
  const otherChanges = {};
  const playerChanges = (rawChanges.player && typeof rawChanges.player === 'object') ? { ...rawChanges.player } : {};
  Object.entries(rawChanges).forEach(([k, v]) => {
    if (k === 'player') return;
    if (v && typeof v === 'object') otherChanges[k] = v;
    else if (!rawChanges.player && typeof v === 'number') playerChanges[k] = v;
  });

  const guardNotes = [];
  let guardApplied = false;
  let nearDeathTriggered = false;
  let maxChanges = parsedDirector.attributeMaxChanges ? { ...parsedDirector.attributeMaxChanges } : {};

  if (tier === 'failure') {
    ['reputation', 'comprehension', 'silver', 'neili', 'gear', 'hp'].forEach((key) => {
      if (typeof playerChanges[key] === 'number' && playerChanges[key] > 0) {
        guardNotes.push(`下签剥离非法正向收益 ${key}: +${playerChanges[key]}`);
        delete playerChanges[key];
        guardApplied = true;
      }
    });
    if (typeof playerChanges.injury === 'number' && playerChanges.injury < 0) {
      guardNotes.push(`下签剥离非法疗伤收益 injury: ${playerChanges.injury}`);
      delete playerChanges.injury;
      guardApplied = true;
    }
    if (Object.keys(maxChanges).length > 0) {
      guardNotes.push('下签剥离上限突破 attributeMaxChanges');
      maxChanges = {};
      guardApplied = true;
    }
  }

  const hasNegativeCost = () => ['hp', 'silver', 'gear', 'neili', 'reputation'].some((k) => typeof playerChanges[k] === 'number' && playerChanges[k] < 0)
    || (typeof playerChanges.injury === 'number' && playerChanges.injury > 0);
  const hasClockCost = Array.isArray(parsedDirector.clockUpdates) && parsedDirector.clockUpdates.some((u) => Number(u?.delta) > 0);

  if (tier === 'failure' && !hasNegativeCost()) {
    playerChanges.hp = -8;
    guardNotes.push('下签零代价兜底：补扣气血 -8');
    guardApplied = true;
  } else if (tier === 'partial_success' && !hasNegativeCost() && !hasClockCost) {
    playerChanges.hp = -4;
    guardNotes.push('中签零代价兜底：补扣气血 -4');
    guardApplied = true;
  }

  const curHp = Number(currentGameState?.playerAttributes?.hp ?? (story?.globalAttributes?.find((a) => a.key === 'hp')?.default ?? 100));
  const hpDelta = Number(playerChanges.hp ?? 0);
  if (hpDelta < 0 && curHp + hpDelta <= 0) {
    playerChanges.hp = Math.min(0, 1 - curHp);
    nearDeathTriggered = true;
    guardApplied = true;
    guardNotes.push('气血垂危触发非致命兜底，钳位保留一线生机(hp=1)');
  }

  const useNested = Boolean(rawChanges.player) || Object.keys(otherChanges).length > 0 || Object.keys(rawChanges).length === 0;
  const nextAttributeChanges = useNested ? { ...otherChanges, player: playerChanges } : playerChanges;
  return { guardedDirector: { ...parsedDirector, attributeChanges: nextAttributeChanges, attributeMaxChanges: maxChanges }, guardApplied, guardNotes, nearDeathTriggered };
}
