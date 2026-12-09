/**
 * 双端同构回合核心规则模块（服务端 / 独立引擎共享，零 Node 内置依赖）
 * 涵盖修仙打坐与功法修正、初始状态构建、属性变更与触发器判定。
 */
import { VALID_DISPOSITIONS, getEffectiveAttrMax, isDossierEnabledStory, resolveFallbackDisposition } from './gameState.js';
import {
  computeDerivedStats,
  getSpellProficiencyInfo,
  getXianxiaMajorBreakthroughCap,
  sanitizePlayerDossier,
  syncXianxiaNeigongLayers,
  createDefaultXianxiaAbode,
  sanitizeXianxiaAbode,
  deployAbodeFormation,
  getAbodeDefenseProfile,
  normalizeName
} from './dossierEngine.js';
import { createFanrenCompendiumLookup } from './fanrenCompendium.js';
import { getStoryWorldMap, createInitialMapState } from './worldMap.js';

export const XIANXIA_MEDITATION_RE = /打坐|吐纳|闭关|炼化|运转|吸收药力|修炼|调息|引气/;
export const XIANXIA_BREAKTHROUGH_RE = /筑基|结丹|凝丹|破境|冲关|突破瓶颈|大境界/;

export const isXianxiaStory = (story, gameState = null) => Boolean(
  story?.genre === 'xianxia'
  || story?.id === 'fanren_xiuxian'
  || gameState?.storyId === 'fanren_xiuxian'
  || gameState?.genre === 'xianxia'
);

export const getActiveXianxiaNeigong = (gameState) => {
  const learned = Array.isArray(gameState?.playerDossier?.neigong?.learned)
    ? gameState.playerDossier.neigong.learned
    : [];
  if (learned.length === 0) return null;
  const activeId = gameState?.playerDossier?.neigong?.activeId;
  return learned.find((n) => n && n.id === activeId) || learned[0] || null;
};

export const ABODE_LOCATION_RE = /小院|洞府|静室|石室|青瓦/;

export const ensureXianxiaAbode = (gameState, story = null) => {
  if (!gameState || typeof gameState !== 'object') return gameState;
  if (!isXianxiaStory(story, gameState)) return gameState;
  gameState.abode = gameState.abode
    ? sanitizeXianxiaAbode(gameState.abode)
    : createDefaultXianxiaAbode();
  return gameState;
};

export const isPlayerAtAbode = (gameState) => {
  if (!gameState || typeof gameState !== 'object' || !gameState.abode) return false;
  const loc = String(gameState.currentLocation || '').trim();
  if (!loc) return false;
  const abodeName = String(gameState.abode.name || '').trim();
  if (abodeName && loc.includes(abodeName)) return true;
  return ABODE_LOCATION_RE.test(loc);
};

export const hasWoodAffinity = (gameState, story = null) => {
  const activeNg = getActiveXianxiaNeigong(gameState);
  const parts = [
    activeNg?.name,
    activeNg?.summary,
    activeNg?.element,
    gameState?.playerDossier?.spiritRoot,
    gameState?.playerDossier?.background,
    gameState?.spiritRoot,
    gameState?.playerBackground,
    story?.playerBackground
  ].filter(Boolean);
  return /木/.test(parts.join(' '));
};

export const mergeItemIntoDossierBag = (gameState, yieldItem, dossierOptions = {}) => {
  if (!gameState || !yieldItem) return;
  gameState.playerDossier = sanitizePlayerDossier(gameState.playerDossier, dossierOptions);
  const items = gameState.playerDossier.bag.items;
  const addQty = Math.max(1, Math.round(Number(yieldItem.qty) || 1));
  const normTarget = normalizeName(yieldItem.name || '');
  const existing = items.find((i) =>
    (yieldItem.id && i.id === yieldItem.id)
    || (normTarget && normalizeName(i.name || '') === normTarget)
  );
  if (existing) {
    existing.qty = Math.max(1, Number(existing.qty) || 1) + addQty;
  } else {
    items.push({ ...yieldItem, qty: addQty });
  }
};

export const applyAbodeChangesFromDossier = (gameState, abodeChanges) => {
  if (!gameState?.abode || !abodeChanges || typeof abodeChanges !== 'object' || Array.isArray(abodeChanges)) {
    return;
  }
  let nextAbode = sanitizeXianxiaAbode(gameState.abode);
  const targetTier = Number(abodeChanges.upgradeTier);
  if ((targetTier === 2 || targetTier === 3) && targetTier > nextAbode.tier) {
    const upgradedPreset = createDefaultXianxiaAbode({ tier: targetTier });
    nextAbode = sanitizeXianxiaAbode({
      ...nextAbode,
      tier: upgradedPreset.tier,
      patrolTier: upgradedPreset.patrolTier,
      auraBonus: upgradedPreset.auraBonus,
      maxFormationSlots: upgradedPreset.maxFormationSlots,
      maxHerbPlots: upgradedPreset.maxHerbPlots,
      maxHerbTier: upgradedPreset.maxHerbTier,
      name: typeof abodeChanges.rename === 'string' && abodeChanges.rename.trim()
        ? abodeChanges.rename.trim().slice(0, 24)
        : upgradedPreset.name
    });
  } else if (typeof abodeChanges.rename === 'string' && abodeChanges.rename.trim()) {
    nextAbode = sanitizeXianxiaAbode({
      ...nextAbode,
      name: abodeChanges.rename.trim().slice(0, 24)
    });
  }
  if (abodeChanges.deployFormation && typeof abodeChanges.deployFormation === 'object') {
    const depRes = deployAbodeFormation(nextAbode, abodeChanges.deployFormation);
    if (depRes.ok && depRes.abode) {
      nextAbode = depRes.abode;
    }
  }
  gameState.abode = nextAbode;
};

export const getXianxiaEffectiveCultivationRate = (gameState, activeNg) => {
  const baseRate = Number(activeNg?.cultivationRate) > 0 ? Number(activeNg.cultivationRate) : 1.0;
  const curNeili = Number(gameState?.playerAttributes?.neili ?? 0) || 0;
  const peakNeili = Number(gameState?.peakNeili || 0) || 0;
  const peakBonus = curNeili < peakNeili ? 0.25 : 0;
  const abodeBonus = (gameState?.abode && isPlayerAtAbode(gameState))
    ? (getAbodeDefenseProfile(gameState.abode).totalAuraBonus || 0)
    : 0;
  const traitCultivateBonus = Number(
    computeDerivedStats(gameState?.playerDossier, { gameState }).traitBonuses?.cultivateBonus || 0
  );
  return Number((baseRate + peakBonus + abodeBonus + traitCultivateBonus).toFixed(2));
};

export const settleXianxiaMeditationPreTurn = (gameState, playerInput, story) => {
  const events = [];
  if (!isXianxiaStory(story, gameState) || typeof playerInput !== 'string' || !XIANXIA_MEDITATION_RE.test(playerInput)) {
    return { isMeditating: false, activeNg: null, effectiveRate: 1, hardNeiliCap: Infinity, ngMaxNeili: Infinity, cappedAtNeigong: false, events };
  }

  const activeNg = getActiveXianxiaNeigong(gameState);
  const attrs = gameState.playerAttributes || (gameState.playerAttributes = {});
  const curNeili = Math.max(0, Math.round(Number(attrs.neili ?? 0) || 0));
  const majorCap = getXianxiaMajorBreakthroughCap(curNeili);
  const ngMaxNeili = Number(activeNg?.maxNeili) > 0 ? Math.round(Number(activeNg.maxNeili)) : Infinity;
  const attrMaxNeili = Number(gameState?.playerAttributeMax?.neili);
  const hardNeiliCap = Math.min(majorCap, ngMaxNeili, Number.isFinite(attrMaxNeili) ? attrMaxNeili : Infinity);
  const effectiveRate = getXianxiaEffectiveCultivationRate(gameState, activeNg);
  const pendingNeili = Math.max(0, Math.round(Number(gameState?.pendingRefinement?.neili || 0)));
  let cappedAtNeigong = curNeili >= ngMaxNeili;

  if (pendingNeili > 0) {
    if (cappedAtNeigong) {
      events.push(`已至《${activeNg?.name || '当前功法'}》极境，打坐不再增修为，需转修高阶功法`);
    } else {
      const scaledGain = Math.max(1, Math.round(pendingNeili * effectiveRate));
      const nextNeili = Math.max(curNeili, Math.min(hardNeiliCap, curNeili + scaledGain));
      const gained = Math.max(0, nextNeili - curNeili);
      attrs.neili = nextNeili;
      gameState.pendingRefinement = null;
      if (nextNeili >= ngMaxNeili) {
        cappedAtNeigong = true;
        events.push(`本次打坐炼化丹药药力（修为+${gained}），已至《${activeNg?.name || '当前功法'}》极境，打坐不再增修为，需转修高阶功法`);
      } else if (curNeili + scaledGain > majorCap) {
        events.push(`本次打坐炼化丹药药力（修为+${gained}），已抵当前大境界圆满瓶颈（${majorCap}），须闭关冲关方能破境（系统已精确结算，切勿在 attributeChanges 中重复加算丹药修为）`);
      } else {
        const rateHint = effectiveRate !== 1 ? `（功法与明悟倍率×${effectiveRate}）` : '';
        events.push(`本次打坐已将体内丹药药力尽数炼化（修为+${gained}）${rateHint}（系统已精确结算，切勿在 attributeChanges 中重复加算丹药修为）`);
      }
    }
  } else if (cappedAtNeigong && activeNg?.name) {
    events.push(`已至《${activeNg.name}》极境，打坐不再增修为，需转修高阶功法`);
  }

  const attrMax = gameState.playerAttributeMax || {};
  const getAttrMax = (key, fallback) => {
    if (attrMax[key] !== undefined && attrMax[key] !== null && Number.isFinite(Number(attrMax[key]))) {
      return Number(attrMax[key]);
    }
    const def = Array.isArray(story?.globalAttributes) ? story.globalAttributes.find((a) => a?.key === key) : null;
    return (def?.max !== undefined && def?.max !== null && Number.isFinite(Number(def.max))) ? Number(def.max) : fallback;
  };

  const maxLingli = getAttrMax('lingli', 40);
  const baseMaxHp = getAttrMax('hp', 100);
  const effectiveHpMax = baseMaxHp + computeDerivedStats(gameState.playerDossier, { story, gameState }).maxHpBonus;
  const recoverParts = [];
  let actualLingliGain = 0;
  let actualHpGain = 0;

  if (attrs.lingli !== undefined && Number(attrs.lingli) < maxLingli) {
    const curLingli = Number(attrs.lingli) || 0;
    const ratio = (gameState?.abode && isPlayerAtAbode(gameState))
      ? Math.min(0.85, 0.65 + (getAbodeDefenseProfile(gameState.abode).totalAuraBonus || 0))
      : 0.5;
    const lingliGain = Math.max(12, Math.round(maxLingli * ratio));
    const nextLingli = Math.min(maxLingli, curLingli + lingliGain);
    actualLingliGain = nextLingli - curLingli;
    attrs.lingli = nextLingli;
    if (actualLingliGain > 0) {
      recoverParts.push(`灵力+${actualLingliGain}（${nextLingli}/${maxLingli}）`);
    }
  }

  if (attrs.hp !== undefined && Number(attrs.hp) < effectiveHpMax && Number(attrs.injury ?? 0) < 60) {
    const curHp = Number(attrs.hp) || 0;
    const hpGain = Math.max(8, Math.round(effectiveHpMax * 0.15));
    const nextHp = Math.min(effectiveHpMax, curHp + hpGain);
    actualHpGain = nextHp - curHp;
    attrs.hp = nextHp;
    if (actualHpGain > 0) {
      recoverParts.push(`气血+${actualHpGain}（${nextHp}/${effectiveHpMax}）`);
    }
  }

  if (actualLingliGain > 0 || actualHpGain > 0) {
    events.push(`本次打坐调息回复${recoverParts.join('、')}（系统已精确结算，切勿在 attributeChanges 中重复加算打坐回灵）`);
  }

  const side = activeNg?.meditateSideEffect && typeof activeNg.meditateSideEffect === 'object' ? activeNg.meditateSideEffect : null;
  if (side) {
    const sideNotes = [];
    const applySideDelta = (key, rawDelta, defaultMax, label, onlyPositive = false) => {
      const delta = Math.round(Number(rawDelta) || 0);
      if ((onlyPositive ? delta <= 0 : delta === 0) || attrs[key] === undefined) return;
      const prev = Number(attrs[key]) || 0;
      const next = Math.max(0, Math.min(getAttrMax(key, defaultMax), prev + delta));
      if (next !== prev) {
        attrs[key] = next;
        sideNotes.push(`${label}${next - prev > 0 ? `+${next - prev}` : next - prev}`);
      }
    };
    applySideDelta('injury', side.injuryDelta, 100, '丹毒/道伤');
    applySideDelta('karma', side.karmaDelta, Infinity, '煞气');
    applySideDelta('lingli', side.lingliBonus, 100, '灵力', true);
    if (sideNotes.length > 0) events.push(`运转《${activeNg.name}》吐纳余韵：${sideNotes.join('，')}`);
  }

  return { isMeditating: true, activeNg, effectiveRate, hardNeiliCap, ngMaxNeili, cappedAtNeigong, events };
};

export const buildXianxiaEffectiveRollBuffs = (gameState, playerInput, story) => {
  const baseBuffs = Array.isArray(gameState?.activeBuffs) ? gameState.activeBuffs : [];
  if (!isXianxiaStory(story, gameState)) return baseBuffs;
  const text = String(playerInput || '');
  const isBreakthrough = XIANXIA_BREAKTHROUGH_RE.test(text);
  const mappedBuffs = baseBuffs.map((b) => (b && b.actionClass === 'breakthrough' && isBreakthrough ? { ...b, actionClass: 'all' } : b));
  const virtualBuffs = [];
  const activeNg = getActiveXianxiaNeigong(gameState);
  if (activeNg) {
    const rb = activeNg.rollBonus && typeof activeNg.rollBonus === 'object' ? activeNg.rollBonus : null;
    if (rb && Number(rb.mod) > 0 && Array.isArray(rb.scopes) && rb.scopes.length > 0) {
      virtualBuffs.push({ label: `功法·${activeNg.name}`, actionClasses: rb.scopes, rollMod: Math.round(Number(rb.mod)) });
    }
    if (isBreakthrough && Number(activeNg.breakthroughMod) > 0) {
      virtualBuffs.push({ label: `破境·${activeNg.name}`, actionClass: 'all', rollMod: Math.round(Number(activeNg.breakthroughMod)) });
    }
  }
  const arts = Array.isArray(gameState?.playerDossier?.martialArts) ? gameState.playerDossier.martialArts : [];
  const matchedArt = arts.find((art) => {
    if (!art || typeof art !== 'object' || getSpellProficiencyInfo(art.proficiency).rollMod <= 0) return false;
    if (art.name && text.includes(art.name)) return true;
    const moves = art.moves && typeof art.moves === 'object' ? art.moves : {};
    return ['real', 'feint', 'parry', 'rage'].some((slot) => Array.isArray(moves[slot]) && moves[slot].some((m) => m?.name && text.includes(m.name)));
  });
  if (matchedArt) virtualBuffs.push({ label: `术法火候·${matchedArt.name}`, actionClass: 'all', rollMod: 1 });
  return [...mappedBuffs, ...virtualBuffs];
};

export const buildInitialGameState = (story, options = {}) => {
  const safeStory = story && typeof story === 'object' ? story : {};
  const startNode = safeStory.startNode && typeof safeStory.startNode === 'object' ? safeStory.startNode : {};
  const storyId = options.storyId || safeStory.id || '';

  const playerAttributes = {};
  const playerAttributeMax = {};
  (safeStory.globalAttributes || []).forEach((attr) => {
    if (!attr || !attr.key) return;
    playerAttributes[attr.key] = attr.default !== undefined ? attr.default : 0;
    if (attr.max !== undefined) playerAttributeMax[attr.key] = attr.max;
  });

  const npcs = {};
  (safeStory.npcTemplates || []).forEach((npc) => {
    if (!npc || !npc.id) return;
    const status = {};
    if (npc.attributes && typeof npc.attributes === 'object') {
      Object.entries(npc.attributes).forEach(([k, def]) => {
        status[k] = def && typeof def === 'object' ? (def.default !== undefined ? def.default : 50) : def;
      });
    }
    npcs[npc.id] = {
      name: npc.name || npc.id,
      description: npc.description || '',
      location: startNode.currentLocation || '未知地点',
      innerThought: '',
      shortTermGoal: '',
      longTermGoal: '',
      disposition: resolveFallbackDisposition({ disposition: npc.disposition, status }),
      stanceIntent: npc.stanceIntent || '',
      status,
      ...(safeStory.genre === 'xianxia' ? {
        ...(npc.tier !== undefined ? { tier: npc.tier } : {}),
        ...(npc.sectId !== undefined ? { sectId: npc.sectId } : {}),
        ...(npc.quirk !== undefined ? { quirk: npc.quirk } : {}),
        ...(Array.isArray(npc.teachableArts) ? { teachableArts: [...npc.teachableArts] } : {}),
        ...(Array.isArray(npc.lootTags) ? { lootTags: [...npc.lootTags] } : {})
      } : {})
    };
  });

  (Array.isArray(options.overlayNpcs) ? options.overlayNpcs : []).forEach((npc) => {
    if (!npc || typeof npc !== 'object' || !npc.id || npcs[npc.id]) return;
    npcs[npc.id] = {
      name: npc.name || npc.id,
      title: npc.title || '',
      description: npc.bio || npc.description || '',
      bio: npc.bio || '',
      sectId: npc.sectId || 'none',
      tier: npc.tier || 'mortal',
      quirk: npc.quirk || '',
      teachableArts: Array.isArray(npc.teachableArts) ? [...npc.teachableArts] : [],
      lootTags: Array.isArray(npc.lootTags) ? [...npc.lootTags] : [],
      location: '江湖各处',
      innerThought: '',
      shortTermGoal: '',
      longTermGoal: '',
      disposition: VALID_DISPOSITIONS.has(npc.disposition) ? npc.disposition : 'neutral',
      stanceIntent: '',
      status: (npc.status && typeof npc.status === 'object' && !Array.isArray(npc.status)) ? { ...npc.status } : {},
      isDynamic: true,
      isCodexOverlay: true
    };
  });

  const currentChoices = (Array.isArray(startNode.choices) ? startNode.choices : [])
    .map((c) => {
      if (typeof c === 'string') return c.trim() ? { text: c.trim() } : null;
      if (c && typeof c === 'object') return typeof c.text === 'string' && c.text.trim() ? { ...c, text: c.text.trim() } : null;
      return null;
    })
    .filter(Boolean);

  const worldMap = getStoryWorldMap(safeStory) || getStoryWorldMap(storyId);

  const gameState = {
    storyId,
    title: safeStory.title || '',
    ...(safeStory.genre ? { genre: safeStory.genre } : {}),
    currentNodeId: 'start',
    currentTime: startNode.currentTime || '第1天 开始',
    currentLocation: startNode.currentLocation || options.defaultLocation || '起始地点',
    questStatus: startNode.questStatus || '探索世界',
    activeNpcs: Array.isArray(startNode.activeNpcs) ? [...startNode.activeNpcs] : [],
    playerAttributes,
    playerAttributeMax,
    npcs,
    triggeredEvents: [],
    turnCount: 0,
    chaosLevel: 20,
    chaosCooldown: 0,
    pendingHooks: [],
    worldClocks: Array.isArray(safeStory.worldClocks)
      ? safeStory.worldClocks.map((c) => (c && typeof c === 'object' ? { ...c } : null)).filter(Boolean)
      : [],
    activeBuffs: [],
    pendingItemEvents: [],
    pendingRefinement: null,
    playerInnerThought: '',
    playerShortTermGoal: '',
    playerLongTermGoal: '',
    history: startNode.text ? [{ role: options.initialHistoryRole || 'system', content: startNode.text }] : [],
    currentChoices,
    ...(isDossierEnabledStory(safeStory, null)
      ? { playerDossier: sanitizePlayerDossier(null, { storyId, genre: safeStory.genre }) }
      : {}),
    ...(worldMap
      ? { mapState: createInitialMapState(worldMap, startNode.currentLocation || '') }
      : {})
  };

  return isXianxiaStory(safeStory, gameState)
    ? ensureXianxiaAbode(syncXianxiaNeigongLayers(gameState, createFanrenCompendiumLookup()), safeStory)
    : gameState;
};

export const applyAttributeChanges = (currentGameState, story, attributeChanges) => {
  if (!currentGameState || !attributeChanges || typeof attributeChanges !== 'object') return;
  const globalAttrs = story?.globalAttributes || [];
  const playerAttrs = currentGameState.playerAttributes || (currentGameState.playerAttributes = {});

  const updatePlayerAttr = (key, delta) => {
    const attrDef = globalAttrs.find((a) => a.key === key);
    if (!attrDef) return;
    let curVal = playerAttrs[key] !== undefined ? playerAttrs[key] : (attrDef.default !== undefined ? attrDef.default : 0);
    curVal += (Number(delta) || 0);
    if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
    const effectiveMax = getEffectiveAttrMax(currentGameState, attrDef);
    if (effectiveMax !== undefined) curVal = Math.min(effectiveMax, curVal);
    playerAttrs[key] = curVal;
  };

  const updateNpcStatus = (npcId, key, delta) => {
    if (!currentGameState.npcs || !Object.prototype.hasOwnProperty.call(currentGameState.npcs, npcId)) return;
    const npcObj = currentGameState.npcs[npcId];
    if (!npcObj || !npcObj.status) return;
    let curVal = npcObj.status[key] !== undefined ? npcObj.status[key] : 0;
    curVal += (Number(delta) || 0);
    const attrDef = (story?.npcTemplates || []).find((t) => t.id === npcId)?.attributes?.[key];
    if (attrDef) {
      if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
      if (attrDef.max !== undefined) curVal = Math.min(attrDef.max, curVal);
    }
    npcObj.status[key] = curVal;
  };

  if (attributeChanges.player && typeof attributeChanges.player === 'object') {
    Object.entries(attributeChanges.player).forEach(([key, delta]) => updatePlayerAttr(key, delta));
  }

  Object.entries(attributeChanges).forEach(([target, updates]) => {
    if (target === 'player') return;
    if (currentGameState.npcs && Object.prototype.hasOwnProperty.call(currentGameState.npcs, target) && typeof updates === 'object' && updates !== null) {
      Object.entries(updates).forEach(([key, delta]) => updateNpcStatus(target, key, delta));
    } else if (globalAttrs.some((a) => a.key === target) && updates !== null && !isNaN(Number(updates))) {
      updatePlayerAttr(target, updates);
    }
  });
};

export const evaluateActiveTriggers = (currentGameState, story, playerInput) => {
  const triggers = story?.triggers || [];
  if (!currentGameState || triggers.length === 0) return { activePromptsText: '', matchedTriggers: [] };
  if (!Array.isArray(currentGameState.triggeredEvents)) currentGameState.triggeredEvents = [];

  const activePrompts = [];
  const matchedTriggers = [];

  for (const trigger of triggers) {
    if (trigger.once && currentGameState.triggeredEvents.includes(trigger.id)) continue;
    const cond = trigger.conditions || {};
    let allSatisfied = true;

    if (cond.location) {
      const curLoc = currentGameState.currentLocation || '';
      if (curLoc !== cond.location && !curLoc.includes(cond.location)) allSatisfied = false;
    }
    if (cond.time && allSatisfied) {
      const curTime = currentGameState.currentTime || '';
      if (curTime !== cond.time && !curTime.includes(cond.time)) allSatisfied = false;
    }
    const rawKeyword = cond.contains !== undefined ? cond.contains : cond.keyword;
    if (rawKeyword && allSatisfied) {
      const inputVal = (playerInput || '').toLowerCase();
      if (Array.isArray(rawKeyword)) {
        if (!rawKeyword.some((kw) => inputVal.includes((kw || '').toLowerCase()))) allSatisfied = false;
      } else if (!inputVal.includes(String(rawKeyword).toLowerCase())) {
        allSatisfied = false;
      }
    }
    if (cond.attributes && allSatisfied) {
      const playerAttrs = currentGameState.playerAttributes || {};
      for (const [attrKey, rules] of Object.entries(cond.attributes)) {
        const val = playerAttrs[attrKey] !== undefined ? playerAttrs[attrKey] : 0;
        if (typeof rules === 'object' && rules !== null) {
          const gt = rules['>'] !== undefined ? rules['>'] : rules.gt;
          const lt = rules['<'] !== undefined ? rules['<'] : rules.lt;
          const gte = rules['>='] !== undefined ? rules['>='] : rules.gte;
          const lte = rules['<='] !== undefined ? rules['<='] : rules.lte;
          const eq = rules['='] !== undefined ? rules['='] : (rules['=='] !== undefined ? rules['=='] : rules.eq);
          if (gt !== undefined && !(val > gt)) allSatisfied = false;
          if (lt !== undefined && !(val < lt)) allSatisfied = false;
          if (gte !== undefined && !(val >= gte)) allSatisfied = false;
          if (lte !== undefined && !(val <= lte)) allSatisfied = false;
          if (eq !== undefined && !(val === eq)) allSatisfied = false;
        } else if (val !== rules) {
          allSatisfied = false;
        }
      }
    }

    if (allSatisfied) {
      currentGameState.triggeredEvents.push(trigger.id);
      matchedTriggers.push(trigger);
      if (trigger.prompt) activePrompts.push(`- [事件: ${trigger.name || trigger.id}] ${trigger.prompt}`);
    }
  }

  const activePromptsText = activePrompts.length > 0
    ? `\n【⚠️ 世界突发事件/环境设定已激活。请务必在本次推演中将其非常自然、逻辑合理地融入到剧情发展中，并在 attributeChanges 里体现对应属性扣减与角色状态影响，在新选项中增加后续行为】：\n${activePrompts.join('\n')}\n`
    : '';

  return { activePromptsText, matchedTriggers };
};
