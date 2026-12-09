import { sanitizePlayerDossier, computeDerivedStats } from './dossierEngine.js';
import { ensureNpcLoadout } from './npcPouch.js';
import { getStoryWorldMap, resolveLocationNode, sanitizeMapState } from './worldMap.js';
import { isMarketEnabledStory, sanitizeMarketState } from './marketEngine.js';

export const VALID_DISPOSITIONS = new Set(['friendly', 'neutral', 'wary', 'hostile']);
export const VALID_NPC_TIERS = new Set(['mortal', 'novice', 'adept', 'master', 'grandmaster']);
const NPC_TIER_ORDER = ['mortal', 'novice', 'adept', 'master', 'grandmaster'];
const NPC_TIER_ALIASES = { grassroots: 'mortal', elite: 'adept' };
const STARTER_VILLAGE_RE = /(暮色之村|破庙|村口|青松坊市|青松小院)/;
const TEACH_CAP_BY_TIER = { mortal: 1, novice: 1, adept: 2 };
const CLAMPED_NPC_STATUS_KEYS = ['好感度', '警惕度', '敌意'];

function sanitizeNpcStatus(rawStatus) {
  if (!rawStatus || typeof rawStatus !== 'object' || Array.isArray(rawStatus)) {
    return {};
  }
  const next = { ...rawStatus };
  for (const key of CLAMPED_NPC_STATUS_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(next, key)) continue;
    const rawVal = next[key];
    if (typeof rawVal === 'number' || (typeof rawVal === 'string' && rawVal.trim() !== '' && Number.isFinite(Number(rawVal)))) {
      const n = Number(rawVal);
      next[key] = Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
    } else if (rawVal !== undefined && rawVal !== null) {
      next[key] = 0;
    }
  }
  return next;
}

export const isDossierEnabledStory = (story, state) => Boolean(
  story?.enableDossier === true
  || story?.id === 'jiuyin_sandbox'
  || state?.storyId === 'jiuyin_sandbox'
  || story?.id === 'fanren_xiuxian'
  || state?.storyId === 'fanren_xiuxian'
  || state?.playerDossier
);

export function resolveFallbackDisposition(prevNpc) {
  if (VALID_DISPOSITIONS.has(prevNpc?.disposition)) {
    return prevNpc.disposition;
  }
  const status = prevNpc?.status && typeof prevNpc.status === 'object' ? prevNpc.status : {};
  if (Number(status['敌意']) >= 60) return 'hostile';
  if (Number(status['警惕度']) >= 60) return 'wary';
  if (Number(status['好感度']) >= 65) return 'friendly';
  return 'neutral';
}

function reconcileTurbulenceAndDispositions(state) {
  state.turnCount = (Number.isInteger(state.turnCount) && state.turnCount >= 0) ? state.turnCount : 0;
  state.chaosLevel = (typeof state.chaosLevel === 'number' && Number.isFinite(state.chaosLevel))
    ? Math.min(100, Math.max(10, state.chaosLevel))
    : 20;
  state.chaosCooldown = (typeof state.chaosCooldown === 'number' && Number.isFinite(state.chaosCooldown))
    ? Math.max(0, Math.round(state.chaosCooldown))
    : 0;
  state.pendingHooks = Array.isArray(state.pendingHooks)
    ? state.pendingHooks.filter(h => h && typeof h === 'object' && !Array.isArray(h)).slice(0, 3)
    : [];
  state.activeBuffs = Array.isArray(state.activeBuffs)
    ? state.activeBuffs.filter(b => b && typeof b === 'object' && !Array.isArray(b))
    : [];
  state.pendingItemEvents = Array.isArray(state.pendingItemEvents)
    ? state.pendingItemEvents.filter(e => (typeof e === 'string' && e.trim().length > 0) || (e && typeof e === 'object' && !Array.isArray(e))).slice(0, 3)
    : [];
  state.pendingNpcGiftEvents = Array.isArray(state.pendingNpcGiftEvents)
    ? state.pendingNpcGiftEvents.filter(e => typeof e === 'string' && e.trim().length > 0).map(e => e.trim()).slice(-6)
    : [];

  if (!Array.isArray(state.worldClocks)) {
    state.worldClocks = [];
  } else {
    let activeClockCount = 0;
    const validClocks = [];
    state.worldClocks.forEach(clock => {
      if (!clock || typeof clock !== 'object' || Array.isArray(clock)) return;
      const hasIdentity =
        (typeof clock.id === 'string' && clock.id.trim().length > 0) ||
        (typeof clock.title === 'string' && clock.title.trim().length > 0) ||
        (typeof clock.name === 'string' && clock.name.trim().length > 0) ||
        (typeof clock.label === 'string' && clock.label.trim().length > 0);
      if (!hasIdentity) return;
      if (clock.status !== undefined && typeof clock.status !== 'string') return;
      if (clock.status === 'active') {
        if (activeClockCount >= 3) return;
        activeClockCount += 1;
      }
      validClocks.push(clock);
    });
    state.worldClocks = validClocks;
  }

  Object.entries(state.npcs).forEach(([id, npc]) => {
    if (!npc || typeof npc !== 'object') return;
    const cleanedStatus = (npc.status && typeof npc.status === 'object' && !Array.isArray(npc.status))
      ? sanitizeNpcStatus(npc.status)
      : npc.status;
    let nextAttributes = npc.attributes;
    if (npc.attributes && typeof npc.attributes === 'object' && !Array.isArray(npc.attributes)
      && Object.prototype.hasOwnProperty.call(npc.attributes, 'relation')) {
      const rel = Number(npc.attributes.relation);
      nextAttributes = {
        ...npc.attributes,
        relation: Number.isFinite(rel) ? Math.max(0, Math.min(100, Math.round(rel))) : 0
      };
    }
    const baseNpc = {
      ...npc,
      ...(cleanedStatus !== undefined ? { status: cleanedStatus } : {}),
      ...(nextAttributes !== npc.attributes ? { attributes: nextAttributes } : {})
    };
    state.npcs[id] = VALID_DISPOSITIONS.has(baseNpc.disposition)
      ? baseNpc
      : { ...baseNpc, disposition: resolveFallbackDisposition(baseNpc) };
  });
}

/**
 * Reconcile in-memory or saved game state with the latest story definitions
 * (e.g. when an NPC is edited, added, or removed in StoryCreator, or attributes change).
 *
 * Preserves in-game progression (accumulated affection, current health/sanity),
 * while updating NPC names, descriptions, adding newly created NPCs,
 * removing deleted template NPCs, and updating protagonist attributes.
 */
export function reconcileGameStateWithStory(currentGameState, story) {
  if (!currentGameState || !story) return currentGameState;

  const nextState = {
    ...currentGameState,
    npcs: (currentGameState.npcs && typeof currentGameState.npcs === 'object' && !Array.isArray(currentGameState.npcs))
      ? { ...currentGameState.npcs }
      : {},
    playerAttributes: (currentGameState.playerAttributes && typeof currentGameState.playerAttributes === 'object' && !Array.isArray(currentGameState.playerAttributes))
      ? { ...currentGameState.playerAttributes }
      : {},
    playerAttributeMax: (currentGameState.playerAttributeMax && typeof currentGameState.playerAttributeMax === 'object' && !Array.isArray(currentGameState.playerAttributeMax))
      ? { ...currentGameState.playerAttributeMax }
      : {},
    activeNpcs: Array.isArray(currentGameState.activeNpcs) ? [...currentGameState.activeNpcs] : []
  };

  // 1. Reconcile NPCs from story.npcTemplates
  const templateMap = new Map();
  if (Array.isArray(story.npcTemplates)) {
    story.npcTemplates.forEach(t => {
      if (t && t.id) templateMap.set(t.id, t);
    });
  }

  // Handle NPC ID rename: check if an old ID was renamed to a new ID with matching name
  templateMap.forEach((template, id) => {
    if (!nextState.npcs[id]) {
      const orphanOldId = Object.keys(nextState.npcs).find(
        oldId => !templateMap.has(oldId) && nextState.npcs[oldId]?.name === template.name
      );
      if (orphanOldId) {
        nextState.npcs[id] = {
          ...nextState.npcs[orphanOldId],
          name: template.name,
          description: template.description !== undefined ? template.description : (nextState.npcs[orphanOldId].description || '')
        };
        delete nextState.npcs[orphanOldId];
        nextState.activeNpcs = nextState.activeNpcs.map(aId => aId === orphanOldId ? id : aId);
      }
    }
  });

  // Update existing template NPCs and add newly added template NPCs
  templateMap.forEach((template, id) => {
    if (nextState.npcs[id]) {
      const existing = nextState.npcs[id];
      const status = (existing.status && typeof existing.status === 'object' && !Array.isArray(existing.status))
        ? { ...existing.status }
        : {};

      if (template.attributes && typeof template.attributes === 'object') {
        Object.entries(template.attributes).forEach(([attrKey, attrDef]) => {
          if (status[attrKey] === undefined) {
            status[attrKey] = attrDef?.default !== undefined ? attrDef.default : 0;
          }
        });
      }

      const xianxiaDefaults = {};
      if (story.genre === 'xianxia') {
        if (existing.tier === undefined && template.tier !== undefined) xianxiaDefaults.tier = template.tier;
        if (existing.sectId === undefined && template.sectId !== undefined) xianxiaDefaults.sectId = template.sectId;
        if (existing.quirk === undefined && template.quirk !== undefined) xianxiaDefaults.quirk = template.quirk;
        if (existing.teachableArts === undefined && Array.isArray(template.teachableArts)) xianxiaDefaults.teachableArts = [...template.teachableArts];
        if (existing.lootTags === undefined && Array.isArray(template.lootTags)) xianxiaDefaults.lootTags = [...template.lootTags];
        if (existing.disposition === undefined && VALID_DISPOSITIONS.has(template.disposition)) xianxiaDefaults.disposition = template.disposition;
      }

      nextState.npcs[id] = {
        ...existing,
        ...xianxiaDefaults,
        name: template.name || existing.name || id,
        description: template.description !== undefined ? template.description : (existing.description || ''),
        status
      };
    } else {
      // Newly added NPC from story editor
      const status = {};
      if (template.attributes && typeof template.attributes === 'object') {
        Object.entries(template.attributes).forEach(([attrKey, attrDef]) => {
          status[attrKey] = attrDef?.default !== undefined ? attrDef.default : 0;
        });
      }
      nextState.npcs[id] = {
        name: template.name || id,
        description: template.description || '',
        status,
        ...(story.genre === 'xianxia' ? {
          ...(template.tier !== undefined ? { tier: template.tier } : {}),
          ...(template.sectId !== undefined ? { sectId: template.sectId } : {}),
          ...(template.quirk !== undefined ? { quirk: template.quirk } : {}),
          ...(Array.isArray(template.teachableArts) ? { teachableArts: [...template.teachableArts] } : {}),
          ...(Array.isArray(template.lootTags) ? { lootTags: [...template.lootTags] } : {}),
          ...(VALID_DISPOSITIONS.has(template.disposition) ? { disposition: template.disposition } : {})
        } : {})
      };
    }
  });

  // Remove template NPCs that were deleted in the story editor
  // Keep in-game dynamically spawned NPCs (marked isDynamic or prefixed with npc-temp, temp_, dyn_, or dynamic_)
  Object.keys(nextState.npcs).forEach(id => {
    const isDynamic = Boolean(nextState.npcs[id]?.isDynamic) || id.startsWith('npc-temp') || id.startsWith('temp_') || id.startsWith('dyn_') || id.startsWith('dynamic_');
    if (!isDynamic && !templateMap.has(id)) {
      delete nextState.npcs[id];
      nextState.activeNpcs = nextState.activeNpcs.filter(activeId => activeId !== id);
    }
  });

  // 2. Reconcile Player Attributes & Dynamic Caps
  if (Array.isArray(story.globalAttributes)) {
    const globalKeySet = new Set(story.globalAttributes.map(a => a.key).filter(Boolean));
    story.globalAttributes.forEach(attr => {
      if (attr && attr.key) {
        const curVal = nextState.playerAttributes[attr.key];
        if (curVal === undefined || (attr.key === 'notoriety' && (typeof curVal !== 'number' || Number.isNaN(curVal)))) {
          nextState.playerAttributes[attr.key] = attr.default !== undefined ? attr.default : 0;
        }
        if (attr.max !== undefined) {
          const existingCap = nextState.playerAttributeMax[attr.key];
          const hardMax = attr.hardMax !== undefined ? Math.max(attr.max, attr.hardMax) : attr.max;
          nextState.playerAttributeMax[attr.key] = (typeof existingCap === 'number' && !Number.isNaN(existingCap))
            ? Math.min(hardMax, Math.max(attr.max, existingCap))
            : attr.max;
        }
      }
    });
    Object.keys(nextState.playerAttributes).forEach(k => {
      if (!globalKeySet.has(k)) {
        delete nextState.playerAttributes[k];
      }
    });
    Object.keys(nextState.playerAttributeMax).forEach(k => {
      if (!globalKeySet.has(k)) {
        delete nextState.playerAttributeMax[k];
      }
    });
  }

  // 3. Reconcile Triggered Events (prune IDs that no longer exist in story triggers)
  if (Array.isArray(nextState.triggeredEvents) && Array.isArray(story.triggers)) {
    const validTriggerIds = new Set(story.triggers.map(t => t.id).filter(Boolean));
    nextState.triggeredEvents = nextState.triggeredEvents.filter(id => validTriggerIds.has(id));
  }

  // 4. Reconcile legacy saves for turbulence fields & NPC disposition defaults
  if (story.genre) {
    nextState.genre = story.genre;
  }
  if (story.id && !nextState.storyId) {
    nextState.storyId = story.id;
  }
  reconcileTurbulenceAndDispositions(nextState);

  const isXianxia = story?.genre === 'xianxia'
    || story?.id === 'fanren_xiuxian'
    || nextState.genre === 'xianxia'
    || nextState.storyId === 'fanren_xiuxian';
  if (isXianxia) {
    Object.entries(nextState.npcs).forEach(([id, npc]) => {
      if (npc && typeof npc === 'object') {
        const ensured = ensureNpcLoadout({ id, ...npc }, { story, gameState: nextState });
        nextState.npcs[id] = {
          ...npc,
          equipped: ensured.equipped,
          pouch: ensured.pouch
        };
      }
    });
  }

  // 5. Reconcile playerDossier for dossier-enabled / jiuyin_sandbox / fanren_xiuxian stories (or legacy saves carrying playerDossier)
  if (isDossierEnabledStory(story, nextState)) {
    const dossierOpts = {
      storyId: story?.id || nextState.storyId,
      genre: story?.genre || nextState.genre
    };
    nextState.playerDossier = sanitizePlayerDossier(nextState.playerDossier, dossierOpts);
    if (dossierOpts.storyId === 'fanren_xiuxian' || dossierOpts.genre === 'xianxia') {
      backfillXianxiaStarterArts(nextState, story, dossierOpts);
    }
  }

  // 6. Reconcile worldMap state for xianxia / map-enabled stories (lazy migration & currentLocation sync)
  const worldMap = getStoryWorldMap(story || nextState?.storyId);
  if (worldMap) {
    const sanitizedMap = sanitizeMapState(nextState.mapState, worldMap, nextState.currentLocation);
    nextState.mapState = (typeof nextState.currentLocation === 'string' && nextState.currentLocation.trim())
      ? resolveLocationNode(nextState.currentLocation, worldMap, sanitizedMap).nextMapState
      : sanitizedMap;
  }

  // 7. Reconcile marketState for xianxia / market-enabled stories (idempotent lazy migration; zero intrusion for non-xianxia)
  if (isMarketEnabledStory(story, nextState)) {
    nextState.marketState = sanitizeMarketState(nextState.marketState, nextState);
  }

  return nextState;
}

const XIANXIA_STARTER_HINTS = [
  { id: 'T01_herb_apprentice', re: /青木长春诀|木火双灵根|药庐学徒/ },
  { id: 'T02_wandering_sword', re: /庚金养剑录|金水双灵根|游剑门徒/ },
  { id: 'T03_talisman_heir', re: /玄水吐纳经|金土水三灵根|画符世家/ }
];

function backfillXianxiaStarterArts(targetState, story, dossierOpts) {
  const dossier = targetState?.playerDossier;
  if (!dossier || !Array.isArray(story?.triggers)) return;
  const needNeigong = !Array.isArray(dossier.neigong?.learned) || dossier.neigong.learned.length === 0;
  const needSpells = !Array.isArray(dossier.martialArts) || dossier.martialArts.length === 0;
  if (!needNeigong && !needSpells) return;

  const triggered = Array.isArray(targetState.triggeredEvents) ? targetState.triggeredEvents : [];
  let starterId = XIANXIA_STARTER_HINTS.find((h) => triggered.includes(h.id))?.id || null;
  if (!starterId) {
    const textParts = [
      targetState.playerInnerThought || '',
      targetState.questStatus || '',
      ...(Array.isArray(targetState.history)
        ? targetState.history.slice(0, 6).map((m) => (typeof m?.content === 'string' ? m.content : ''))
        : [])
    ];
    const probeText = textParts.join(' ');
    starterId = XIANXIA_STARTER_HINTS.find((h) => h.re.test(probeText))?.id || null;
  }
  if (!starterId) return;

  const trigger = story.triggers.find((t) => t && t.id === starterId);
  const grant = trigger?.grantDossier;
  if (!grant || typeof grant !== 'object') return;

  let changed = false;
  if (needNeigong && Array.isArray(grant.addNeigong) && grant.addNeigong.length > 0) {
    dossier.neigong.learned = grant.addNeigong.map((item) => ({ ...item }));
    if (!dossier.neigong.activeId && dossier.neigong.learned[0]?.id) {
      dossier.neigong.activeId = dossier.neigong.learned[0].id;
    }
    changed = true;
  }
  if (needSpells && Array.isArray(grant.addMartialArts) && grant.addMartialArts.length > 0) {
    dossier.martialArts = grant.addMartialArts.map((item) => JSON.parse(JSON.stringify(item)));
    changed = true;
  }
  if (changed) {
    targetState.playerDossier = sanitizePlayerDossier(dossier, dossierOpts);
  }
}

function getBaseAttrMax(gameState, attrDef) {
  if (!attrDef) return 100;
  const baseMax = attrDef.max !== undefined ? attrDef.max : 100;
  const hardMax = attrDef.hardMax !== undefined ? Math.max(baseMax, attrDef.hardMax) : baseMax;
  const customMax = gameState?.playerAttributeMax?.[attrDef.key];
  if (typeof customMax === 'number' && !Number.isNaN(customMax)) {
    return Math.min(hardMax, Math.max(baseMax, customMax));
  }
  return baseMax;
}

/**
 * Resolve current effective maximum cap for a player attribute.
 * Uses gameState.playerAttributeMax when the script allows dynamic growth via hardMax.
 */
export function getEffectiveAttrMax(gameState, attrDef, story = null) {
  const baseCap = getBaseAttrMax(gameState, attrDef);
  if (attrDef?.key === 'hp' && gameState?.playerDossier && isDossierEnabledStory(story, gameState)) {
    const derived = computeDerivedStats(gameState.playerDossier, {
      story,
      gameState,
      storyId: story?.id || gameState?.storyId,
      genre: story?.genre || gameState?.genre
    });
    const bonus = Math.max(0, Number(derived?.maxHpBonus || 0));
    return baseCap + bonus;
  }
  return baseCap;
}

/**
 * Expand (or adjust) dynamic player attribute caps within [attr.max, attr.hardMax].
 */
export function applyAttributeMaxChanges(currentGameState, story, attributeMaxChanges) {
  if (!currentGameState || !story || !attributeMaxChanges || typeof attributeMaxChanges !== 'object') return;
  const globalAttrs = Array.isArray(story.globalAttributes) ? story.globalAttributes : [];
  if (!currentGameState.playerAttributeMax || typeof currentGameState.playerAttributeMax !== 'object') {
    currentGameState.playerAttributeMax = {};
  }

  const updates = (attributeMaxChanges.player && typeof attributeMaxChanges.player === 'object')
    ? attributeMaxChanges.player
    : attributeMaxChanges;

  Object.entries(updates).forEach(([key, delta]) => {
    const attrDef = globalAttrs.find(a => a.key === key);
    if (!attrDef || attrDef.hardMax === undefined) return;
    const numDelta = Number(delta);
    if (!Number.isFinite(numDelta) || numDelta === 0) return;

    const curCap = getBaseAttrMax(currentGameState, attrDef);
    const baseMax = attrDef.max !== undefined ? attrDef.max : 100;
    const hardMax = Math.max(baseMax, attrDef.hardMax);
    currentGameState.playerAttributeMax[key] = Math.min(hardMax, Math.max(baseMax, Math.round(curCap + numDelta)));
  });
}

/**
 * Strict validator for non-empty text strings
 */
export function isValidTrackedString(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length === 0) return false;
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined' || lower === 'none' || lower === 'n/a' || lower === '无') {
    return false;
  }
  return true;
}

function isValidSectString(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length === 0) return false;
  const lower = trimmed.toLowerCase();
  return lower !== 'null' && lower !== 'undefined' && lower !== 'n/a' && lower !== '无';
}

function cleanNpcStringArray(rawList, fallbackList = [], maxLen = Infinity) {
  const source = Array.isArray(rawList) ? rawList : (Array.isArray(fallbackList) ? fallbackList : []);
  const seen = new Set();
  const out = [];
  for (const item of source) {
    if (!isValidTrackedString(item)) continue;
    const trimmed = item.trim();
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxLen) break;
  }
  return out;
}

function normalizeNpcTier(rawTier, fallbackTier = 'mortal', isXianxia = false) {
  const resolveOne = (t) => {
    if (typeof t !== 'string') return null;
    const trimmed = t.trim();
    const lower = trimmed.toLowerCase();
    const mapped = NPC_TIER_ALIASES[lower] || lower;
    if (VALID_NPC_TIERS.has(mapped)) return mapped;
    if (isXianxia && trimmed) {
      if (/元婴|化神|炼虚|合体|大乘|渡劫/.test(trimmed)) return 'grandmaster';
      if (/结丹|金丹|假丹/.test(trimmed)) return 'master';
      if (/筑基/.test(trimmed)) return 'adept';
      if (/炼气/.test(trimmed)) return 'novice';
      if (/凡人|俗世|杂役/.test(trimmed)) return 'mortal';
    }
    return null;
  };
  return resolveOne(rawTier) || resolveOne(fallbackTier) || 'mortal';
}

export function sanitizeNpcExtensions(rawNpc = {}, prevNpc = {}, { id = '', currentLocation = '', isNewNpc = false, genre = '', storyId = '' } = {}) {
  const safeRaw = rawNpc && typeof rawNpc === 'object' && !Array.isArray(rawNpc) ? rawNpc : {};
  const safePrev = prevNpc && typeof prevNpc === 'object' && !Array.isArray(prevNpc) ? prevNpc : {};
  const isXianxia = genre === 'xianxia' || storyId === 'fanren_xiuxian';

  let tier = normalizeNpcTier(safeRaw.tier, safePrev.tier || 'mortal', isXianxia);
  const locText = `${currentLocation || ''} ${safeRaw.location || safePrev.location || ''}`;
  if (isNewNpc && typeof id === 'string' && id.startsWith('dyn_') && STARTER_VILLAGE_RE.test(locText)) {
    if (NPC_TIER_ORDER.indexOf(tier) > NPC_TIER_ORDER.indexOf('adept')) {
      tier = 'adept';
    }
  }

  const sectId = isValidSectString(safeRaw.sectId)
    ? safeRaw.sectId.trim().slice(0, 40)
    : (isValidSectString(safePrev.sectId) ? safePrev.sectId.trim().slice(0, 40) : 'none');

  const quirk = isValidTrackedString(safeRaw.quirk)
    ? safeRaw.quirk.trim().slice(0, 60)
    : (isValidTrackedString(safePrev.quirk) ? safePrev.quirk.trim().slice(0, 60) : '');

  const teachCap = TEACH_CAP_BY_TIER[tier] ?? Infinity;
  const teachableArts = cleanNpcStringArray(safeRaw.teachableArts, safePrev.teachableArts, teachCap);
  const lootTags = cleanNpcStringArray(safeRaw.lootTags, safePrev.lootTags, 3);

  return { tier, sectId, quirk, teachableArts, lootTags };
}

function attachXianxiaLoadout(targetNpc, prevNpc, id, { isXianxia, gameState }) {
  if (!isXianxia) return targetNpc;
  const seedNpc = {
    ...targetNpc,
    id: targetNpc.id || id,
    name: targetNpc.name || prevNpc?.name || id,
    ...(prevNpc?.equipped !== undefined ? { equipped: prevNpc.equipped } : {}),
    ...(prevNpc?.pouch !== undefined ? { pouch: prevNpc.pouch } : {})
  };
  const ensured = ensureNpcLoadout(seedNpc, { gameState });
  return {
    ...targetNpc,
    equipped: ensured.equipped,
    pouch: ensured.pouch
  };
}

/**
 * Sanitize and validate tracker output from LLM.
 * "如果 llm 的 tracker 给的非法 就用上一个状态的"
 * Strictly falls back to previous state for any missing, malformed, or illegal fields.
 */
export function sanitizeTrackerState(rawTracked, currentGameState) {
  const prevState = currentGameState || {};
  const prevNpcs = prevState.npcs || {};
  const fallbackLoc = prevState.currentLocation || '未知地点';
  const trackerCtx = { genre: prevState.genre || '', storyId: prevState.storyId || '' };
  const isXianxia = trackerCtx.genre === 'xianxia' || trackerCtx.storyId === 'fanren_xiuxian';
  const loadoutCtx = { isXianxia, gameState: prevState };

  // If rawTracked is completely invalid or non-object, preserve 100% of previous state
  if (!rawTracked || typeof rawTracked !== 'object' || Array.isArray(rawTracked)) {
    const fallbackNpcs = {};
    Object.entries(prevNpcs).forEach(([id, npc]) => {
      const ext = sanitizeNpcExtensions(npc, npc, { id, currentLocation: fallbackLoc, isNewNpc: false, ...trackerCtx });
      fallbackNpcs[id] = attachXianxiaLoadout({
        location: npc.location || fallbackLoc,
        innerThought: npc.innerThought || '',
        shortTermGoal: npc.shortTermGoal || '',
        longTermGoal: npc.longTermGoal || '',
        disposition: resolveFallbackDisposition(npc),
        stanceIntent: npc.stanceIntent || '',
        ...ext
      }, npc, id, loadoutCtx);
    });
    return {
      currentTime: prevState.currentTime || '第1天 开始',
      currentLocation: fallbackLoc,
      questStatus: prevState.questStatus || '探索世界',
      playerInnerThought: prevState.playerInnerThought || '',
      playerShortTermGoal: prevState.playerShortTermGoal || '',
      playerLongTermGoal: prevState.playerLongTermGoal || '',
      activeNpcs: Array.isArray(prevState.activeNpcs) ? prevState.activeNpcs : [],
      npcs: fallbackNpcs
    };
  }

  // 1. Time
  const currentTime = isValidTrackedString(rawTracked.currentTime)
    ? rawTracked.currentTime.trim()
    : (prevState.currentTime || '第1天 开始');

  // 2. Location
  const currentLocation = isValidTrackedString(rawTracked.currentLocation)
    ? rawTracked.currentLocation.trim()
    : fallbackLoc;

  // 3. Quest
  const questStatus = isValidTrackedString(rawTracked.questStatus)
    ? rawTracked.questStatus.trim()
    : (prevState.questStatus || '探索世界');

  // 4. Protagonist Inner Thought & Goals
  const playerInnerThought = isValidTrackedString(rawTracked.playerInnerThought)
    ? rawTracked.playerInnerThought.trim()
    : (prevState.playerInnerThought || '');

  const playerShortTermGoal = isValidTrackedString(rawTracked.playerShortTermGoal)
    ? rawTracked.playerShortTermGoal.trim()
    : (prevState.playerShortTermGoal || '');

  const playerLongTermGoal = isValidTrackedString(rawTracked.playerLongTermGoal)
    ? rawTracked.playerLongTermGoal.trim()
    : (prevState.playerLongTermGoal || '');

  // 5. Active NPCs
  const activeNpcs = (Array.isArray(rawTracked.activeNpcs) && rawTracked.activeNpcs.every(id => typeof id === 'string'))
    ? rawTracked.activeNpcs
    : (Array.isArray(prevState.activeNpcs) ? prevState.activeNpcs : []);

  // 6. NPC-specific tracking (location, innerThought, shortTermGoal, longTermGoal + extended fields)
  const sanitizedNpcs = {};
  const rawNpcs = (rawTracked.npcs && typeof rawTracked.npcs === 'object' && !Array.isArray(rawTracked.npcs))
    ? rawTracked.npcs
    : {};

  const allNpcIds = new Set([...Object.keys(prevNpcs), ...Object.keys(rawNpcs)]);

  allNpcIds.forEach(id => {
    const hasPrev = Object.prototype.hasOwnProperty.call(prevNpcs, id);
    const prevNpc = prevNpcs[id] || {};
    const trackedNpc = rawNpcs[id];

    if (trackedNpc && typeof trackedNpc === 'object' && !Array.isArray(trackedNpc)) {
      const ext = sanitizeNpcExtensions(trackedNpc, prevNpc, { id, currentLocation, isNewNpc: !hasPrev, ...trackerCtx });
      const trackedStatus = trackedNpc.status && typeof trackedNpc.status === 'object' && !Array.isArray(trackedNpc.status)
        ? sanitizeNpcStatus(trackedNpc.status)
        : null;
      sanitizedNpcs[id] = attachXianxiaLoadout({
        location: isValidTrackedString(trackedNpc.location)
          ? trackedNpc.location.trim()
          : (prevNpc.location || currentLocation || '未知地点'),
        innerThought: isValidTrackedString(trackedNpc.innerThought)
          ? trackedNpc.innerThought.trim()
          : (prevNpc.innerThought || ''),
        shortTermGoal: isValidTrackedString(trackedNpc.shortTermGoal)
          ? trackedNpc.shortTermGoal.trim()
          : (prevNpc.shortTermGoal || ''),
        longTermGoal: isValidTrackedString(trackedNpc.longTermGoal)
          ? trackedNpc.longTermGoal.trim()
          : (prevNpc.longTermGoal || ''),
        disposition: VALID_DISPOSITIONS.has(trackedNpc.disposition)
          ? trackedNpc.disposition
          : resolveFallbackDisposition(prevNpc),
        stanceIntent: isValidTrackedString(trackedNpc.stanceIntent)
          ? trackedNpc.stanceIntent.trim().slice(0, 25)
          : (prevNpc.stanceIntent || ''),
        ...(trackedStatus ? { status: trackedStatus } : {}),
        ...ext
      }, hasPrev ? prevNpc : null, id, loadoutCtx);
    } else {
      // Fall back 100% to previous NPC state
      const ext = sanitizeNpcExtensions(prevNpc, prevNpc, { id, currentLocation, isNewNpc: false, ...trackerCtx });
      sanitizedNpcs[id] = attachXianxiaLoadout({
        location: prevNpc.location || currentLocation || '未知地点',
        innerThought: prevNpc.innerThought || '',
        shortTermGoal: prevNpc.shortTermGoal || '',
        longTermGoal: prevNpc.longTermGoal || '',
        disposition: resolveFallbackDisposition(prevNpc),
        stanceIntent: prevNpc.stanceIntent || '',
        ...ext
      }, hasPrev ? prevNpc : null, id, loadoutCtx);
    }
  });

  const result = {
    currentTime,
    currentLocation,
    questStatus,
    playerInnerThought,
    playerShortTermGoal,
    playerLongTermGoal,
    activeNpcs,
    npcs: sanitizedNpcs
  };

  if (Object.prototype.hasOwnProperty.call(rawTracked, 'newNpc')) {
    const rawNewNpc = rawTracked.newNpc;
    if (rawNewNpc && typeof rawNewNpc === 'object' && !Array.isArray(rawNewNpc) && typeof rawNewNpc.id === 'string' && rawNewNpc.id.trim()) {
      const newId = rawNewNpc.id.trim();
      const hasPrev = Object.prototype.hasOwnProperty.call(prevNpcs, newId);
      const prevNpc = prevNpcs[newId] || {};
      const ext = sanitizeNpcExtensions(rawNewNpc, prevNpc, { id: newId, currentLocation, isNewNpc: !hasPrev, ...trackerCtx });
      const cleanNewStatus = sanitizeNpcStatus(
        rawNewNpc.status && typeof rawNewNpc.status === 'object' && !Array.isArray(rawNewNpc.status)
          ? rawNewNpc.status
          : (prevNpc.status || {})
      );
      const cleanNewNpc = attachXianxiaLoadout({
        id: newId,
        name: isValidTrackedString(rawNewNpc.name) ? rawNewNpc.name.trim() : (prevNpc.name || newId),
        description: typeof rawNewNpc.description === 'string' ? rawNewNpc.description.trim() : (prevNpc.description || ''),
        status: cleanNewStatus,
        disposition: VALID_DISPOSITIONS.has(rawNewNpc.disposition)
          ? rawNewNpc.disposition
          : resolveFallbackDisposition({ status: cleanNewStatus }),
        stanceIntent: isValidTrackedString(rawNewNpc.stanceIntent)
          ? rawNewNpc.stanceIntent.trim().slice(0, 25)
          : (prevNpc.stanceIntent || ''),
        location: isValidTrackedString(rawNewNpc.location) ? rawNewNpc.location.trim() : currentLocation,
        isDynamic: newId.startsWith('dyn_') ? true : Boolean(rawNewNpc.isDynamic ?? prevNpc.isDynamic),
        ...ext
      }, hasPrev ? prevNpc : null, newId, loadoutCtx);
      result.newNpc = cleanNewNpc;
      if (!sanitizedNpcs[newId]) {
        sanitizedNpcs[newId] = {
          location: cleanNewNpc.location,
          innerThought: prevNpc.innerThought || '',
          shortTermGoal: prevNpc.shortTermGoal || '',
          longTermGoal: prevNpc.longTermGoal || '',
          disposition: cleanNewNpc.disposition,
          stanceIntent: cleanNewNpc.stanceIntent,
          ...ext,
          ...(isXianxia ? { equipped: cleanNewNpc.equipped, pouch: cleanNewNpc.pouch } : {})
        };
      }
    } else {
      result.newNpc = null;
    }
  }

  return result;
}
