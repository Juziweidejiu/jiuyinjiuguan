/**
 * 《问道凡尘》双端同构修士明面佩器与储物袋引擎（零 Node/DOM 依赖纯 ESM）
 */
import {
  FANREN_EQUIPMENT,
  FANREN_TALISMANS,
  FANREN_PILLS,
  FANREN_ARRAYS_AND_MATERIALS,
  lookupFanrenEntry,
  estimateItemPrice
} from './fanrenCompendium.js';
import {
  isXianxiaContext,
  normalizeName,
  inferFallbackItemCategory
} from './dossierEngine.js';

export const NPC_TIER_BASE_COMBAT = {
  mortal: { atk: 3, def: 3, spiritReq: 10 },
  novice: { atk: 8, def: 8, spiritReq: 20 },
  adept: { atk: 16, def: 16, spiritReq: 45 },
  master: { atk: 28, def: 28, spiritReq: 85 },
  grandmaster: { atk: 42, def: 42, spiritReq: 140 }
};

const TIER_CONFIG = {
  mortal: {
    label: '凡俗',
    silverRange: [2, 10],
    maxGearTierNum: 1,
    preferredGearTiers: [1],
    allowedGrades: new Set(['初阶']),
    weaponChance: 0.5,
    armorChance: 0.15,
    backupGearChance: 0
  },
  novice: {
    label: '炼气',
    silverRange: [12, 35],
    maxGearTierNum: 2,
    preferredGearTiers: [1, 2],
    allowedGrades: new Set(['初阶']),
    weaponChance: 1,
    armorChance: 0.45,
    backupGearChance: 0.35
  },
  adept: {
    label: '筑基',
    silverRange: [60, 160],
    maxGearTierNum: 3,
    preferredGearTiers: [2, 3],
    allowedGrades: new Set(['初阶', '中阶']),
    weaponChance: 1,
    armorChance: 0.85,
    backupGearChance: 0.6
  },
  master: {
    label: '结丹',
    silverRange: [220, 500],
    maxGearTierNum: 4,
    preferredGearTiers: [3, 4],
    allowedGrades: new Set(['初阶', '中阶', '高阶']),
    weaponChance: 1,
    armorChance: 1,
    backupGearChance: 0.75
  },
  grandmaster: {
    label: '元婴',
    silverRange: [600, 1200],
    maxGearTierNum: 4,
    preferredGearTiers: [4, 3],
    allowedGrades: new Set(['中阶', '高阶']),
    weaponChance: 1,
    armorChance: 1,
    backupGearChance: 0.85
  }
};

const TIER_NUM_TO_LABEL = {
  1: '下品法器',
  2: '上品法器',
  3: '符宝',
  4: '法宝'
};

const EXCLUDED_RANDOM_ITEM_IDS = new Set(['curio_wuming_chuwudai']);

function shouldUseXianxiaLoadout(options = {}) {
  if (!options || typeof options !== 'object') return true;
  const hasExplicitContext = Boolean(
    options.storyId || options.genre || options.story || options.gameState
  );
  if (!hasExplicitContext) return true;
  return isXianxiaContext(options);
}

function hashSeed(input) {
  const str = String(input || 'npc');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr) {
  let state = hashSeed(seedStr) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function nextInt(rng, min, max) {
  if (max <= min) return min;
  return min + Math.floor(rng() * (max - min + 1));
}

function pickOne(rng, list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  return list[Math.floor(rng() * list.length)];
}

function toNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toGearObject(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const slot = entry.slot === 'armor' || entry.slot === 'accessory' ? entry.slot : 'weapon';
  const tierNum = Math.max(1, Math.min(4, Math.round(toNum(entry.tierNum, 1))));
  const tier = TIER_NUM_TO_LABEL[tierNum] || '下品法器';
  const rawStats = entry.stats && typeof entry.stats === 'object' ? entry.stats : {};
  const traits = Array.isArray(entry.traits)
    ? [...entry.traits]
    : (Array.isArray(rawStats.traits) ? [...rawStats.traits] : []);

  let stats;
  if (slot === 'weapon') {
    stats = {
      atk: Math.round(toNum(rawStats.atk, 0)),
      def: Math.round(toNum(rawStats.def, 0)),
      rollMod: Math.round(toNum(rawStats.rollMod, 0))
    };
  } else if (slot === 'armor') {
    stats = {
      atk: Math.round(toNum(rawStats.atk, 0)),
      def: Math.round(toNum(rawStats.def, 0)),
      maxHpBonus: Math.round(toNum(rawStats.maxHpBonus, 0))
    };
  } else {
    stats = {
      atk: Math.round(toNum(rawStats.atk, 0)),
      def: Math.round(toNum(rawStats.def, 0)),
      rollMod: Math.round(toNum(rawStats.rollMod, 0)),
      maxHpBonus: Math.round(toNum(rawStats.maxHpBonus, 0))
    };
  }

  return {
    id: String(entry.id || `eq_${normalizeName(entry.name)}`),
    name: String(entry.name || '无名法器'),
    slot,
    tier,
    stats,
    traits
  };
}

function toPouchItem(entry, qty = 1) {
  const name = String(entry.name || '').trim();
  const category = entry.category || inferFallbackItemCategory(name);
  return {
    id: String(entry.id || `item_${normalizeName(name)}`),
    name,
    qty: Math.max(1, Math.round(toNum(qty, 1))),
    category,
    summary: String(entry.summary || entry.effectHint || '').trim()
  };
}

function addOrMergeItem(items, newItem) {
  if (!newItem || !newItem.name) return;
  const norm = normalizeName(newItem.name);
  const existing = items.find((i) => i.id === newItem.id || (norm && normalizeName(i.name) === norm));
  if (existing) {
    existing.qty = Math.max(1, toNum(existing.qty, 1) + toNum(newItem.qty, 1));
    return;
  }
  items.push(newItem);
}

function filterEquipmentPool(slot, maxTierNum, preferredTiers, usedNames) {
  const allAllowed = FANREN_EQUIPMENT.filter(
    (e) => (!slot || e.slot === slot)
      && toNum(e.tierNum, 1) <= maxTierNum
      && !usedNames.has(normalizeName(e.name))
  );
  if (allAllowed.length === 0) return [];
  const prefSet = new Set(preferredTiers);
  const preferred = allAllowed.filter((e) => prefSet.has(toNum(e.tierNum, 1)));
  return preferred.length > 0 ? preferred : allAllowed;
}

function getAllowedItemPool(allowedGrades, usedNames) {
  const combined = [...FANREN_PILLS, ...FANREN_TALISMANS, ...FANREN_ARRAYS_AND_MATERIALS];
  return combined.filter((entry) => {
    if (!entry || EXCLUDED_RANDOM_ITEM_IDS.has(entry.id)) return false;
    if (usedNames.has(normalizeName(entry.name))) return false;
    if (entry.grade && allowedGrades.has(entry.grade)) return true;
    return !entry.grade && allowedGrades.has('初阶');
  });
}

function isValidLoadout(npc) {
  return Boolean(
    npc
    && typeof npc === 'object'
    && npc.equipped
    && typeof npc.equipped === 'object'
    && !Array.isArray(npc.equipped)
    && npc.pouch
    && typeof npc.pouch === 'object'
    && !Array.isArray(npc.pouch)
    && Array.isArray(npc.pouch.items)
    && Number.isFinite(Number(npc.pouch.silver))
  );
}

function clonePlain(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  return JSON.parse(JSON.stringify(obj));
}

function sanitizePouchItem(i) {
  const name = String(i.name || '').trim();
  const base = {
    ...i,
    id: String(i.id || `item_${normalizeName(name)}`),
    name,
    qty: Math.max(1, Math.round(toNum(i.qty, 1))),
    category: String(i.category || inferFallbackItemCategory(name)),
    summary: String(i.summary || i.effectHint || '')
  };
  if (i.effects && typeof i.effects === 'object') base.effects = clonePlain(i.effects);
  if (i.req && typeof i.req === 'object') base.req = clonePlain(i.req);
  return base;
}

function sanitizeExistingLoadout(npc) {
  const rawEq = npc.equipped || {};
  const rawPouch = npc.pouch || {};
  const items = rawPouch.items
    .filter((i) => i && typeof i === 'object' && typeof i.name === 'string' && i.name.trim())
    .map(sanitizePouchItem);
  const gears = (Array.isArray(rawPouch.gears) ? rawPouch.gears : [])
    .filter((g) => g && typeof g === 'object' && typeof g.name === 'string' && g.name.trim())
    .map((g) => ({
      ...g,
      stats: g.stats && typeof g.stats === 'object' ? { ...g.stats } : {},
      traits: Array.isArray(g.traits) ? [...g.traits] : []
    }));
  const silver = Math.max(0, Math.round(toNum(rawPouch.silver, 0)));
  const looted = Boolean(rawPouch.looted || (silver === 0 && items.length === 0 && gears.length === 0));

  return {
    equipped: {
      weapon: rawEq.weapon && typeof rawEq.weapon === 'object'
        ? { ...rawEq.weapon, stats: { ...(rawEq.weapon.stats || {}) }, traits: Array.isArray(rawEq.weapon.traits) ? [...rawEq.weapon.traits] : [] }
        : null,
      armor: rawEq.armor && typeof rawEq.armor === 'object'
        ? { ...rawEq.armor, stats: { ...(rawEq.armor.stats || {}) }, traits: Array.isArray(rawEq.armor.traits) ? [...rawEq.armor.traits] : [] }
        : null
    },
    pouch: {
      silver,
      items,
      gears,
      revealed: Boolean(rawPouch.revealed),
      looted
    }
  };
}

export function generateNpcLoadout(npc, options = {}) {
  if (!shouldUseXianxiaLoadout(options)) return null;
  const safeNpc = npc && typeof npc === 'object' ? npc : {};
  const tierKey = TIER_CONFIG[safeNpc.tier] ? safeNpc.tier : 'novice';
  const cfg = TIER_CONFIG[tierKey];
  const rng = createRng(`${safeNpc.id || ''}|${safeNpc.name || ''}`);

  const equipped = { weapon: null, armor: null };
  const pouch = {
    silver: nextInt(rng, cfg.silverRange[0], cfg.silverRange[1]),
    items: [],
    gears: [],
    revealed: false,
    looted: false
  };

  const usedGearNames = new Set();
  const lootTags = Array.isArray(safeNpc.lootTags) ? safeNpc.lootTags : [];

  for (const rawTag of lootTags) {
    if (typeof rawTag !== 'string' || !rawTag.trim()) continue;
    const tag = rawTag.trim();
    const hit = lookupFanrenEntry(tag);
    if (hit) {
      if (hit.kind === 'equipment') {
        const gear = toGearObject(hit);
        const gNorm = normalizeName(gear.name);
        if (usedGearNames.has(gNorm)) continue;
        usedGearNames.add(gNorm);
        if (gear.slot === 'weapon' && !equipped.weapon) {
          equipped.weapon = gear;
        } else if (gear.slot === 'armor' && !equipped.armor) {
          equipped.armor = gear;
        } else {
          pouch.gears.push(gear);
        }
      } else if (hit.kind === 'art') {
        addOrMergeItem(pouch.items, {
          id: `manual_${hit.id}`,
          name: hit.name,
          qty: 1,
          category: 'manual',
          summary: String(hit.summary || '')
        });
      } else {
        const qty = hit.grade === '初阶' ? nextInt(rng, 1, 2) : 1;
        addOrMergeItem(pouch.items, toPouchItem(hit, qty));
      }
    } else {
      const norm = normalizeName(tag);
      if (!norm) continue;
      addOrMergeItem(pouch.items, {
        id: `item_${norm}`,
        name: tag,
        qty: 1,
        category: inferFallbackItemCategory(tag),
        summary: `${tag}，修士随身所携之物。`
      });
    }
  }

  // 补足明面佩器
  if (!equipped.weapon && rng() < cfg.weaponChance) {
    const weaponPool = filterEquipmentPool('weapon', cfg.maxGearTierNum, cfg.preferredGearTiers, usedGearNames);
    const chosen = pickOne(rng, weaponPool);
    if (chosen) {
      equipped.weapon = toGearObject(chosen);
      usedGearNames.add(normalizeName(equipped.weapon.name));
    }
  }

  if (!equipped.armor && rng() < cfg.armorChance) {
    const armorPool = filterEquipmentPool('armor', cfg.maxGearTierNum, cfg.preferredGearTiers, usedGearNames);
    const chosen = pickOne(rng, armorPool);
    if (chosen) {
      equipped.armor = toGearObject(chosen);
      usedGearNames.add(normalizeName(equipped.armor.name));
    }
  }

  // 补足 0~1 件备用法器
  if (pouch.gears.length === 0 && cfg.backupGearChance > 0 && rng() < cfg.backupGearChance) {
    const backupPool = filterEquipmentPool(null, cfg.maxGearTierNum, cfg.preferredGearTiers, usedGearNames);
    const chosen = pickOne(rng, backupPool);
    if (chosen) {
      const gear = toGearObject(chosen);
      pouch.gears.push(gear);
      usedGearNames.add(normalizeName(gear.name));
    }
  }

  // 补足 2~4 件随身丹药/符箓/灵材
  const targetItems = nextInt(rng, 2, 4);
  const usedItemNames = new Set(pouch.items.map((i) => normalizeName(i.name)));
  let safety = 0;
  while (pouch.items.length < targetItems && safety < 16) {
    safety += 1;
    const pool = getAllowedItemPool(cfg.allowedGrades, usedItemNames);
    if (pool.length === 0) break;
    const chosen = pickOne(rng, pool);
    if (!chosen) break;
    const qty = chosen.grade === '初阶' && chosen.category === 'consumable' ? nextInt(rng, 1, 2) : 1;
    addOrMergeItem(pouch.items, toPouchItem(chosen, qty));
    usedItemNames.add(normalizeName(chosen.name));
  }

  return { equipped, pouch };
}

export function ensureNpcLoadout(npc, options = {}) {
  if (!npc || typeof npc !== 'object') return npc;
  if (isValidLoadout(npc)) {
    const cleaned = sanitizeExistingLoadout(npc);
    return { ...npc, equipped: cleaned.equipped, pouch: cleaned.pouch };
  }
  const generated = generateNpcLoadout(npc, options);
  if (!generated) return { ...npc };
  return { ...npc, equipped: generated.equipped, pouch: generated.pouch };
}

export function getNpcCombatProfile(npc) {
  const base = NPC_TIER_BASE_COMBAT[npc?.tier] || NPC_TIER_BASE_COMBAT.novice;
  const wStats = npc?.equipped?.weapon?.stats || {};
  const aStats = npc?.equipped?.armor?.stats || {};
  return {
    atk: base.atk + Math.round(toNum(wStats.atk, 0)) + Math.round(toNum(aStats.atk, 0)),
    def: base.def + Math.round(toNum(wStats.def, 0)) + Math.round(toNum(aStats.def, 0)),
    spiritThreshold: base.spiritReq
  };
}

export function canInspectNpcPouch(npc, playerComprehension) {
  return Boolean(
    npc?.pouch?.revealed
    || npc?.pouch?.looted
    || Number(playerComprehension || 0) > getNpcCombatProfile(npc).spiritThreshold
  );
}

function matchEntryByIdOrName(entry, target) {
  if (!entry || !target) return false;
  const isStr = typeof target === 'string';
  const rawId = isStr ? target.trim() : String(target.id || '').trim();
  const rawName = isStr ? target.trim() : String(target.name || '').trim();
  if (rawId && entry.id === rawId) return true;
  const targetNorm = normalizeName(rawName);
  const entryNorm = normalizeName(entry.name);
  return Boolean(targetNorm && entryNorm && targetNorm === entryNorm);
}

export function deductNpcPouchItems(npc, { items = [], gears = [], silverDelta = 0 } = {}) {
  if (!npc || typeof npc !== 'object') {
    return { nextNpc: npc, deductedNames: [] };
  }
  const base = isValidLoadout(npc)
    ? sanitizeExistingLoadout(npc)
    : {
      equipped: { weapon: npc.equipped?.weapon || null, armor: npc.equipped?.armor || null },
      pouch: { silver: Math.max(0, Math.round(toNum(npc.pouch?.silver, 0))), items: [], gears: [], revealed: Boolean(npc.pouch?.revealed), looted: Boolean(npc.pouch?.looted) }
    };

  const nextEquipped = base.equipped;
  const nextPouch = base.pouch;
  const deductedNames = [];
  let didDeduct = false;

  for (const target of (Array.isArray(items) ? items : [])) {
    if (!target) continue;
    const decQty = typeof target === 'object' ? Math.max(1, Math.round(toNum(target.qty, 1))) : 1;
    const idx = nextPouch.items.findIndex((entry) => matchEntryByIdOrName(entry, target));
    if (idx === -1) continue;
    const entry = nextPouch.items[idx];
    const actualDec = Math.min(entry.qty, decQty);
    entry.qty -= actualDec;
    didDeduct = true;
    deductedNames.push(entry.name);
    if (entry.qty <= 0) {
      nextPouch.items.splice(idx, 1);
    }
  }

  for (const target of (Array.isArray(gears) ? gears : [])) {
    if (!target) continue;
    const gIdx = nextPouch.gears.findIndex((entry) => matchEntryByIdOrName(entry, target));
    if (gIdx !== -1) {
      const [removed] = nextPouch.gears.splice(gIdx, 1);
      didDeduct = true;
      deductedNames.push(removed.name);
      continue;
    }
    if (nextEquipped.weapon && matchEntryByIdOrName(nextEquipped.weapon, target)) {
      deductedNames.push(nextEquipped.weapon.name);
      nextEquipped.weapon = null;
      didDeduct = true;
      continue;
    }
    if (nextEquipped.armor && matchEntryByIdOrName(nextEquipped.armor, target)) {
      deductedNames.push(nextEquipped.armor.name);
      nextEquipped.armor = null;
      didDeduct = true;
    }
  }

  const silverDec = Math.round(toNum(silverDelta, 0));
  if (silverDec > 0 && nextPouch.silver > 0) {
    const actualSilver = Math.min(nextPouch.silver, silverDec);
    nextPouch.silver = Math.max(0, nextPouch.silver - actualSilver);
    if (actualSilver > 0) {
      didDeduct = true;
      deductedNames.push(`灵石×${actualSilver}`);
    }
  }

  if (didDeduct) {
    nextPouch.revealed = true;
  }
  if (nextPouch.silver === 0 && nextPouch.items.length === 0 && nextPouch.gears.length === 0) {
    nextPouch.looted = true;
  }

  return {
    nextNpc: { ...npc, equipped: nextEquipped, pouch: nextPouch },
    deductedNames
  };
}

function resolveActiveNpcObject(ref, npcMap) {
  if (typeof ref === 'string') {
    const found = npcMap[ref];
    return found && typeof found === 'object' ? { id: ref, ...found } : null;
  }
  if (ref && typeof ref === 'object') {
    const fromMap = ref.id && npcMap[ref.id] ? npcMap[ref.id] : null;
    return fromMap ? { ...fromMap, ...ref } : ref;
  }
  return null;
}

export function formatActiveNpcPouchPromptBlock(gameState, story = null) {
  if (!isXianxiaContext({ gameState, story })) return '';
  const activeRefs = Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : [];
  if (activeRefs.length === 0) return '';

  const npcMap = gameState?.npcs && typeof gameState.npcs === 'object' ? gameState.npcs : {};
  const lines = [];
  const seenIds = new Set();

  for (const ref of activeRefs) {
    const rawNpc = resolveActiveNpcObject(ref, npcMap);
    if (!rawNpc || !rawNpc.name) continue;
    const id = String(rawNpc.id || rawNpc.name);
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const npc = ensureNpcLoadout(rawNpc, { gameState, story });
    const realmLabel = npc.realm || TIER_CONFIG[npc.tier]?.label || '炼气';
    const eqParts = [];
    if (npc.equipped?.weapon) eqParts.push(`${npc.equipped.weapon.name}(${npc.equipped.weapon.tier})`);
    if (npc.equipped?.armor) eqParts.push(`${npc.equipped.armor.name}(${npc.equipped.armor.tier})`);
    const eqText = eqParts.length > 0 ? eqParts.join('、') : '无';

    const pouchParts = [`灵石${npc.pouch?.silver ?? 0}`];
    if (Array.isArray(npc.pouch?.items) && npc.pouch.items.length > 0) {
      pouchParts.push(npc.pouch.items.map((i) => `${i.name}×${i.qty}`).join('、'));
    }
    if (Array.isArray(npc.pouch?.gears) && npc.pouch.gears.length > 0) {
      pouchParts.push(`备器${npc.pouch.gears.map((g) => g.name).join('、')}`);
    }
    const pouchText = npc.pouch?.looted && pouchParts.length === 1 && (npc.pouch?.silver ?? 0) === 0
      ? '已空'
      : pouchParts.join('；');

    lines.push(`- ${npc.name}(${id}|${realmLabel})：明面佩器=[${eqText}] | 储物袋=[${pouchText}]`);
  }

  if (lines.length === 0) return '';

  lines.push(
    '【在场修士佩器与储物袋实账铁律】：斗法须体现对方明面佩器；凡交易、赠与、搜身或击杀缴获，必须优先从上述对应修士储物袋实有清单中出货（并在 dossierChanges 落账，引擎将自动同步扣减对方储物袋），严禁凭空捏造超规格宝物或重复摸出同一件物品。'
  );
  return lines.join('\n');
}

const GEAR_TIER_RANK_MAP = {
  凡品: 1,
  下品法器: 1,
  中品法器: 1.5,
  良品: 2,
  上品法器: 2,
  顶阶法器: 2.2,
  百炼: 3,
  符宝: 3,
  伪法宝: 3.2,
  奇珍: 4,
  法宝: 4,
  本命法宝: 4.2,
  上古奇宝: 4.5
};

function getGearTierRank(gear) {
  if (!gear || typeof gear !== 'object') return 0;
  const rawTier = String(gear.tier || '').trim();
  if (rawTier && GEAR_TIER_RANK_MAP[rawTier] !== undefined) {
    return GEAR_TIER_RANK_MAP[rawTier];
  }
  const tierNum = Number(gear.tierNum);
  if (Number.isFinite(tierNum) && tierNum > 0) return tierNum;
  if (/4档|法宝|奇珍|古宝/.test(rawTier)) return 4;
  if (/3档|符宝|伪法宝|百炼/.test(rawTier)) return 3;
  if (/2档|顶阶|上品|良品/.test(rawTier)) return 2;
  if (/中品/.test(rawTier)) return 1.5;
  return 1;
}

function compareGearStrength(candidate, current) {
  if (!candidate || typeof candidate !== 'object') return -1;
  if (!current || typeof current !== 'object') return 1;
  const tierDiff = getGearTierRank(candidate) - getGearTierRank(current);
  if (tierDiff !== 0) return tierDiff;
  const cStats = candidate.stats && typeof candidate.stats === 'object' ? candidate.stats : {};
  const curStats = current.stats && typeof current.stats === 'object' ? current.stats : {};
  if (candidate.slot === 'armor') {
    const defDiff = toNum(cStats.def, 0) - toNum(curStats.def, 0);
    if (defDiff !== 0) return defDiff;
    const hpDiff = toNum(cStats.maxHpBonus, 0) - toNum(curStats.maxHpBonus, 0);
    if (hpDiff !== 0) return hpDiff;
    return toNum(cStats.atk, 0) - toNum(curStats.atk, 0);
  }
  const atkDiff = toNum(cStats.atk, 0) - toNum(curStats.atk, 0);
  if (atkDiff !== 0) return atkDiff;
  const rollDiff = toNum(cStats.rollMod, 0) - toNum(curStats.rollMod, 0);
  if (rollDiff !== 0) return rollDiff;
  return toNum(cStats.def, 0) - toNum(curStats.def, 0);
}

function normalizeIncomingGear(rawGear) {
  if (!rawGear) return null;
  if (typeof rawGear === 'string') {
    const trimmed = rawGear.trim();
    if (!trimmed) return null;
    const hit = lookupFanrenEntry(trimmed);
    if (hit && hit.kind === 'equipment') return toGearObject(hit);
    return toGearObject({
      id: `eq_${normalizeName(trimmed)}`,
      name: trimmed,
      slot: /甲|盾|衣|袍|胄/.test(trimmed) ? 'armor' : (/玉佩|香囊|斗篷|靴|戒|佩/.test(trimmed) ? 'accessory' : 'weapon'),
      tierNum: 1,
      stats: { atk: 2, def: 0, rollMod: 0 }
    });
  }
  if (typeof rawGear !== 'object' || typeof rawGear.name !== 'string' || !rawGear.name.trim()) return null;
  const name = rawGear.name.trim();
  const hit = (!rawGear.slot || !rawGear.stats) ? lookupFanrenEntry(rawGear.id || name) : null;
  const base = hit && hit.kind === 'equipment' ? toGearObject(hit) : null;
  const slot = rawGear.slot === 'weapon' || rawGear.slot === 'armor' || rawGear.slot === 'accessory'
    ? rawGear.slot
    : (base?.slot || (/甲|盾|衣|袍|胄/.test(name) ? 'armor' : (/玉佩|香囊|斗篷|靴|戒|佩/.test(name) ? 'accessory' : 'weapon')));
  const tier = typeof rawGear.tier === 'string' && rawGear.tier.trim()
    ? rawGear.tier.trim()
    : (base?.tier || TIER_NUM_TO_LABEL[Math.max(1, Math.min(4, Math.round(toNum(rawGear.tierNum, 1))))] || '下品法器');
  const stats = rawGear.stats && typeof rawGear.stats === 'object'
    ? { ...rawGear.stats }
    : (base?.stats ? { ...base.stats } : {});
  const traits = Array.isArray(rawGear.traits)
    ? [...rawGear.traits]
    : (Array.isArray(base?.traits) ? [...base.traits] : []);
  return {
    ...rawGear,
    id: String(rawGear.id || base?.id || `eq_${normalizeName(name)}`),
    name,
    slot,
    tier,
    stats,
    traits
  };
}

function normalizeIncomingItem(rawItem) {
  if (!rawItem) return null;
  if (typeof rawItem === 'string') {
    const trimmed = rawItem.trim();
    if (!trimmed) return null;
    const hit = lookupFanrenEntry(trimmed);
    if (hit && hit.kind !== 'equipment') {
      return sanitizePouchItem({ ...toPouchItem(hit, 1), ...(hit.effects ? { effects: hit.effects } : {}) });
    }
    return sanitizePouchItem({ name: trimmed, qty: 1 });
  }
  if (typeof rawItem !== 'object' || typeof rawItem.name !== 'string' || !rawItem.name.trim()) return null;
  const name = rawItem.name.trim();
  const hit = (!rawItem.summary && !rawItem.effects) ? lookupFanrenEntry(rawItem.id || name) : null;
  const merged = hit && hit.kind !== 'equipment'
    ? {
      category: hit.category,
      summary: hit.summary || hit.effectHint || '',
      ...(hit.effects ? { effects: hit.effects } : {}),
      ...rawItem,
      name
    }
    : { ...rawItem, name };
  return sanitizePouchItem(merged);
}

function buildLoadoutSnapshot(npc) {
  if (isValidLoadout(npc)) return sanitizeExistingLoadout(npc);
  const rawEq = npc.equipped && typeof npc.equipped === 'object' ? npc.equipped : {};
  const rawPouch = npc.pouch && typeof npc.pouch === 'object' ? npc.pouch : {};
  return {
    equipped: {
      weapon: rawEq.weapon && typeof rawEq.weapon === 'object'
        ? { ...rawEq.weapon, stats: { ...(rawEq.weapon.stats || {}) }, traits: Array.isArray(rawEq.weapon.traits) ? [...rawEq.weapon.traits] : [] }
        : null,
      armor: rawEq.armor && typeof rawEq.armor === 'object'
        ? { ...rawEq.armor, stats: { ...(rawEq.armor.stats || {}) }, traits: Array.isArray(rawEq.armor.traits) ? [...rawEq.armor.traits] : [] }
        : null
    },
    pouch: {
      silver: Math.max(0, Math.round(toNum(rawPouch.silver, 0))),
      items: Array.isArray(rawPouch.items)
        ? rawPouch.items.filter((i) => i && typeof i === 'object' && typeof i.name === 'string' && i.name.trim()).map(sanitizePouchItem)
        : [],
      gears: Array.isArray(rawPouch.gears)
        ? rawPouch.gears.filter((g) => g && typeof g === 'object' && typeof g.name === 'string' && g.name.trim()).map((g) => ({
          ...g,
          stats: g.stats && typeof g.stats === 'object' ? { ...g.stats } : {},
          traits: Array.isArray(g.traits) ? [...g.traits] : []
        }))
        : [],
      revealed: Boolean(rawPouch.revealed),
      looted: Boolean(rawPouch.looted)
    }
  };
}

export function addNpcPouchItems(npc, { items = [], gears = [], silverDelta = 0, autoEquipBetterGear = true } = {}) {
  if (!npc || typeof npc !== 'object') {
    return { nextNpc: npc, addedNames: [], equippedUpgrade: null };
  }
  const base = buildLoadoutSnapshot(npc);
  const nextEquipped = base.equipped;
  const nextPouch = base.pouch;
  const addedNames = [];
  let equippedUpgrade = null;
  let didAdd = false;

  for (const rawItem of (Array.isArray(items) ? items : [])) {
    const clean = normalizeIncomingItem(rawItem);
    if (!clean) continue;
    const norm = normalizeName(clean.name);
    const existing = nextPouch.items.find(
      (entry) => entry.id === clean.id || (norm && normalizeName(entry.name) === norm)
    );
    if (existing) {
      existing.qty = Math.max(1, toNum(existing.qty, 1) + clean.qty);
      if (!existing.summary && clean.summary) existing.summary = clean.summary;
      if (!existing.quality && clean.quality) existing.quality = clean.quality;
      if (!existing.effects && clean.effects) existing.effects = clonePlain(clean.effects);
    } else {
      nextPouch.items.push(clean);
    }
    didAdd = true;
    addedNames.push(clean.name);
  }

  for (const rawGear of (Array.isArray(gears) ? gears : [])) {
    const cleanGear = normalizeIncomingGear(rawGear);
    if (!cleanGear) continue;
    const slot = cleanGear.slot;
    const alreadyEquippedSame = (slot === 'weapon' || slot === 'armor')
      && nextEquipped[slot]
      && matchEntryByIdOrName(nextEquipped[slot], cleanGear);
    const alreadyInPouch = nextPouch.gears.some((g) => matchEntryByIdOrName(g, cleanGear));

    if (autoEquipBetterGear && (slot === 'weapon' || slot === 'armor')) {
      if (alreadyEquippedSame) continue;
      if (compareGearStrength(cleanGear, nextEquipped[slot]) > 0) {
        const prevGear = nextEquipped[slot];
        if (prevGear && !nextPouch.gears.some((g) => matchEntryByIdOrName(g, prevGear))) {
          nextPouch.gears.push(prevGear);
        }
        if (alreadyInPouch) {
          const dupIdx = nextPouch.gears.findIndex((g) => matchEntryByIdOrName(g, cleanGear));
          if (dupIdx !== -1) nextPouch.gears.splice(dupIdx, 1);
        }
        nextEquipped[slot] = cleanGear;
        equippedUpgrade = cleanGear.name;
        didAdd = true;
        addedNames.push(cleanGear.name);
        continue;
      }
    }

    if (!alreadyEquippedSame && !alreadyInPouch) {
      nextPouch.gears.push(cleanGear);
      didAdd = true;
      addedNames.push(cleanGear.name);
    }
  }

  const silverAdd = Math.round(toNum(silverDelta, 0));
  if (silverAdd > 0) {
    nextPouch.silver = Math.max(0, nextPouch.silver + silverAdd);
    didAdd = true;
    addedNames.push(`灵石×${silverAdd}`);
  }

  if (didAdd) {
    nextPouch.looted = false;
  }

  return {
    nextNpc: { ...npc, equipped: nextEquipped, pouch: nextPouch },
    addedNames,
    equippedUpgrade
  };
}

function estimateBaseGiftValue({ item = null, gear = null, silver = 0 } = {}) {
  if (Number.isFinite(Number(silver)) && Number(silver) > 0) {
    return Number(silver);
  }
  if (gear && typeof gear === 'object') {
    const explicitPrice = Number(gear.price);
    if (Number.isFinite(explicitPrice) && explicitPrice > 0) return explicitPrice;
    return estimateItemPrice(gear).mid;
  }
  if (item && typeof item === 'object') {
    const qty = Math.max(1, Math.round(toNum(item.qty, 1)));
    const explicitPrice = Number(item.price);
    const unit = Number.isFinite(explicitPrice) && explicitPrice > 0
      ? explicitPrice
      : estimateItemPrice(item).mid;
    return unit * qty;
  }
  return 1;
}

function computeSectPreferenceBonus(npc, { item = null, gear = null } = {}) {
  const sectId = String(npc?.sectId || '').trim().toLowerCase();
  if (!sectId) return 0;
  const target = gear || item;
  if (!target || typeof target !== 'object') return 0;
  const text = `${target.name || ''} ${target.category || ''} ${target.slot || ''} ${target.summary || ''} ${target.tier || ''}`;

  if (sectId === 'baiyaotang') {
    if (/丹|散|丸|膏|灵草|灵药|芝|花|叶|草/.test(text)) return 3;
    if (/药|幼苗|种子/.test(text)) return 2;
  } else if (sectId === 'chiyanmen') {
    if (gear || /法器|飞剑|重刀|重盾|铜印|法宝|符宝/.test(text)) return 3;
    if (/灵矿|寒铁|精金|玄铁|矿石|器谱/.test(text)) return 2;
  } else if (sectId === 'sanxiumeng') {
    if (target.category === 'manual' || /符|玉简|残图|功法|秘籍|心法|剑诀|手札|符谱/.test(text)) return 3;
  } else if (sectId === 'qingshuanggu') {
    if (/剑|阵盘|阵旗|阵图|阵诀/.test(text)) return 3;
    if (/灵草|灵药|青霜|青木|花|叶|芝/.test(text)) return 2;
  }
  return 0;
}

export function computeNpcGiftAffinityDelta(npc, { item = null, gear = null, silver = 0 } = {}) {
  const value = estimateBaseGiftValue({ item, gear, silver });
  let base = 1;
  if (value >= 300) base = 12;
  else if (value >= 160) base = 10;
  else if (value >= 90) base = 8;
  else if (value >= 50) base = 6;
  else if (value >= 25) base = 4;
  else if (value >= 12) base = 3;
  else if (value >= 5) base = 2;

  const bonus = computeSectPreferenceBonus(npc, { item, gear });
  return Math.max(1, Math.min(15, Math.round(base + bonus)));
}

function isNpcActiveInScene(gameState, npcId, npc) {
  const activeRefs = Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : [];
  const npcNameNorm = normalizeName(npc?.name || '');
  return activeRefs.some((ref) => {
    if (typeof ref === 'string') {
      return ref === npcId || (npcNameNorm && normalizeName(ref) === npcNameNorm);
    }
    if (ref && typeof ref === 'object') {
      return ref.id === npcId || (npcNameNorm && normalizeName(ref.name || '') === npcNameNorm);
    }
    return false;
  });
}

function applyNpcAffinityUpdate(npc, delta) {
  const nextStatus = npc.status && typeof npc.status === 'object' && !Array.isArray(npc.status)
    ? { ...npc.status }
    : {};
  const hasAttrRelation = Boolean(
    npc.attributes
    && typeof npc.attributes === 'object'
    && !Array.isArray(npc.attributes)
    && Object.prototype.hasOwnProperty.call(npc.attributes, 'relation')
  );
  const rawBase = Number.isFinite(Number(nextStatus['好感度']))
    ? Number(nextStatus['好感度'])
    : (hasAttrRelation && Number.isFinite(Number(npc.attributes.relation)) ? Number(npc.attributes.relation) : 0);
  const clampedAff = Math.max(0, Math.min(100, Math.round(rawBase + delta)));
  nextStatus['好感度'] = clampedAff;

  const nextNpc = {
    ...npc,
    status: nextStatus
  };
  if (hasAttrRelation) {
    nextNpc.attributes = { ...npc.attributes, relation: clampedAff };
  }
  if (clampedAff >= 65 && nextNpc.disposition === 'neutral') {
    nextNpc.disposition = 'friendly';
  }
  return nextNpc;
}

export function giftAssetToNpc(gameState, { npcId, assetType, assetId, qty = 1, silver = 0 } = {}) {
  if (!gameState || typeof gameState !== 'object' || !isXianxiaContext({ gameState })) {
    return { ok: false, error: '当前剧本不支持修士赠礼', gameState };
  }
  const npcs = gameState.npcs && typeof gameState.npcs === 'object' ? gameState.npcs : {};
  const targetId = typeof npcId === 'string' ? npcId.trim() : '';
  const rawNpc = targetId ? npcs[targetId] : null;
  if (!rawNpc || typeof rawNpc !== 'object') {
    return { ok: false, error: '未找到目标修士', gameState };
  }
  if (rawNpc.disposition === 'hostile') {
    return { ok: false, error: '对方与你敌对，拒收赠礼', gameState };
  }
  if (!isNpcActiveInScene(gameState, targetId, rawNpc)) {
    return { ok: false, error: '目标修士不在当前场景中', gameState };
  }

  const targetNpc = ensureNpcLoadout({ id: targetId, ...rawNpc }, { gameState });
  const npcName = targetNpc.name || targetId;
  const nextPlayerAttributes = gameState.playerAttributes && typeof gameState.playerAttributes === 'object'
    ? { ...gameState.playerAttributes }
    : {};
  const nextDossier = gameState.playerDossier && typeof gameState.playerDossier === 'object'
    ? clonePlain(gameState.playerDossier)
    : null;

  let addedResult = null;
  let relationDelta = 0;
  let eventSummary = '';

  if (assetType === 'silver') {
    if (typeof silver !== 'number' || !Number.isInteger(silver) || !Number.isFinite(silver) || silver <= 0) {
      return { ok: false, error: '赠予灵石数量须为正整数', gameState };
    }
    const curSilver = Number(nextPlayerAttributes.silver ?? 0);
    if (!Number.isFinite(curSilver) || silver > curSilver) {
      return { ok: false, error: '灵石不足', gameState };
    }
    nextPlayerAttributes.silver = curSilver - silver;
    addedResult = addNpcPouchItems(targetNpc, { silverDelta: silver });
    relationDelta = computeNpcGiftAffinityDelta(targetNpc, { silver });
    eventSummary = `主角赠予${npcName} ${silver} 块下品灵石（好感+${relationDelta}）`;
  } else if (assetType === 'item') {
    if (typeof qty !== 'number' || !Number.isInteger(qty) || !Number.isFinite(qty) || qty <= 0) {
      return { ok: false, error: '赠予物品数量须为正整数', gameState };
    }
    const bagItems = Array.isArray(nextDossier?.bag?.items) ? nextDossier.bag.items : null;
    if (!bagItems || !assetId) {
      return { ok: false, error: '储物袋中未找到该物品', gameState };
    }
    const idx = bagItems.findIndex((i) => matchEntryByIdOrName(i, assetId));
    if (idx === -1) {
      return { ok: false, error: '储物袋中未找到该物品', gameState };
    }
    const sourceItem = bagItems[idx];
    const haveQty = Math.max(1, Math.round(toNum(sourceItem.qty, 1)));
    if (qty > haveQty) {
      return { ok: false, error: '该物品数量不足', gameState };
    }
    const giftedItem = { ...clonePlain(sourceItem), qty };
    addedResult = addNpcPouchItems(targetNpc, { items: [giftedItem] });
    if (addedResult.addedNames.length === 0) {
      return { ok: false, error: '对方无法收下此物', gameState };
    }
    if (haveQty === qty) {
      bagItems.splice(idx, 1);
    } else {
      sourceItem.qty = haveQty - qty;
    }
    relationDelta = computeNpcGiftAffinityDelta(targetNpc, { item: giftedItem });
    eventSummary = `主角赠予${npcName}「${giftedItem.name}」×${qty}（好感+${relationDelta}）`;
  } else if (assetType === 'gear') {
    const bagGears = Array.isArray(nextDossier?.bag?.gears) ? nextDossier.bag.gears : [];
    const activeGears = Array.isArray(nextDossier?.activeGears) ? nextDossier.activeGears : [];
    if (!assetId) {
      return { ok: false, error: '行囊中未找到该法器', gameState };
    }
    const gIdx = bagGears.findIndex((g) => matchEntryByIdOrName(g, assetId));
    if (gIdx === -1) {
      const inActive = activeGears.some((g) => matchEntryByIdOrName(g, assetId));
      return {
        ok: false,
        error: inActive ? '已御使法器不可直接赠出，请先卸下入袋' : '行囊中未找到该法器',
        gameState
      };
    }
    const giftedGear = bagGears[gIdx];
    addedResult = addNpcPouchItems(targetNpc, { gears: [giftedGear], autoEquipBetterGear: true });
    if (addedResult.addedNames.length === 0) {
      return { ok: false, error: '对方已持有此物，无需重复赠予', gameState };
    }
    bagGears.splice(gIdx, 1);
    relationDelta = computeNpcGiftAffinityDelta(targetNpc, { gear: giftedGear });
    const upgradeSuffix = addedResult.equippedUpgrade ? '，对方当即换上佩用' : '';
    eventSummary = `主角赠予${npcName}法器「${giftedGear.name}」${upgradeSuffix}（好感+${relationDelta}）`;
  } else {
    return { ok: false, error: '不支持的赠礼类型', gameState };
  }

  const updatedNpc = applyNpcAffinityUpdate(addedResult.nextNpc, relationDelta);
  const prevEvents = Array.isArray(gameState.pendingNpcGiftEvents)
    ? gameState.pendingNpcGiftEvents.filter((e) => typeof e === 'string' && e.trim().length > 0)
    : [];
  const nextEvents = [...prevEvents, eventSummary].slice(-6);

  const nextState = {
    ...gameState,
    playerAttributes: nextPlayerAttributes,
    ...(nextDossier ? { playerDossier: nextDossier } : {}),
    npcs: {
      ...npcs,
      [targetId]: updatedNpc
    },
    pendingNpcGiftEvents: nextEvents
  };

  return {
    ok: true,
    gameState: nextState,
    eventSummary,
    relationDelta,
    equippedUpgrade: addedResult.equippedUpgrade || null
  };
}

function getActiveNpcEntries(gameState) {
  const activeRefs = Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : [];
  const npcMap = gameState?.npcs && typeof gameState.npcs === 'object' ? gameState.npcs : {};
  const entries = [];
  const seen = new Set();
  for (const ref of activeRefs) {
    const raw = resolveActiveNpcObject(ref, npcMap);
    if (!raw || !raw.name) continue;
    const id = String(raw.id || (typeof ref === 'string' ? ref : raw.name));
    if (seen.has(id) || !npcMap[id]) continue;
    seen.add(id);
    entries.push({ id, name: String(raw.name).trim(), normName: normalizeName(raw.name) });
  }
  return entries;
}

function isFromPlayer(rawFrom, gameState) {
  if (typeof rawFrom !== 'string') return false;
  const trimmed = rawFrom.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower === 'player' || lower === 'protagonist' || trimmed === '主角' || trimmed === '你' || trimmed === '我') {
    return true;
  }
  const playerNames = [gameState?.playerName, gameState?.playerDossier?.name]
    .filter((n) => typeof n === 'string' && n.trim())
    .map((n) => normalizeName(n));
  const norm = normalizeName(trimmed);
  return Boolean(norm && playerNames.includes(norm));
}

function matchActiveNpc(rawTo, activeEntries) {
  if (typeof rawTo !== 'string' || !rawTo.trim()) return null;
  const trimmed = rawTo.trim();
  const norm = normalizeName(trimmed);
  return activeEntries.find(
    (entry) => entry.id === trimmed || entry.name === trimmed || (norm && entry.normName === norm)
  ) || null;
}

const GIVE_VERB_SRC = '递给|递与|递向|递过去|递上|赠予|赠与|相赠|赠送|送给|送与|送予|交予|交给|交与|塞给|推给|奉上';
const RECEIVE_VERB_SRC = '接过|收起|收下|收入储物袋';
const GIFT_ACTION_RE = new RegExp(`(?:${GIVE_VERB_SRC}|${RECEIVE_VERB_SRC})`);
const SELF_USE_SRC = '服下|吞服|服用|吞下|嚼服|饮下|使用|用掉';
const CLAUSE_BREAK_CLASS = '[^，,。！？!?\n；;]';

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeTransferEntry(t) {
  if (typeof t.name === 'string' && t.name.trim()) return t;
  const alias = [t.itemName, t.item_name].find((s) => typeof s === 'string' && s.trim());
  return alias ? { ...t, name: alias.trim() } : t;
}

function wantQtyOf(raw) {
  const n = Number(raw);
  return raw !== null && raw !== undefined && raw !== '' && Number.isFinite(n)
    ? Math.max(1, Math.round(n))
    : Infinity;
}

/**
 * 对比回合前后主角储物袋，得出本回合实际减少的物品（含数量差额）与法器。
 * 物品/法器均以 id 或 normalizeName 后的名称匹配；仍在袋中或已御使的法器不计为移出。
 */
export function diffRemovedBagAssets(prevDossier, nextDossier) {
  const prevItems = Array.isArray(prevDossier?.bag?.items) ? prevDossier.bag.items : [];
  const prevGears = Array.isArray(prevDossier?.bag?.gears) ? prevDossier.bag.gears : [];
  const nextItems = Array.isArray(nextDossier?.bag?.items) ? nextDossier.bag.items : [];
  const nextBagGears = Array.isArray(nextDossier?.bag?.gears) ? nextDossier.bag.gears : [];
  const nextEquippedGears = [
    nextDossier?.equipment?.weapon,
    nextDossier?.equipment?.armor,
    nextDossier?.equipment?.accessory,
    ...(Array.isArray(nextDossier?.activeGears) ? nextDossier.activeGears : [])
  ].filter(Boolean);
  const removedItems = [];
  const removedGears = [];

  for (const prevItem of prevItems) {
    const prevQty = Math.max(1, Math.round(Number(prevItem?.qty) || 1));
    const prevNorm = normalizeName(prevItem?.name || '');
    const matchedNext = nextItems.find((it) => (
      (prevItem?.id && it?.id === prevItem.id)
      || (prevNorm && normalizeName(it?.name || '') === prevNorm)
    ));
    const nextQty = matchedNext ? Math.max(1, Math.round(Number(matchedNext.qty) || 1)) : 0;
    if (nextQty < prevQty) {
      removedItems.push({ ...prevItem, qty: prevQty - nextQty });
    }
  }
  const nextAllGears = [...nextBagGears, ...nextEquippedGears];
  for (const prevGear of prevGears) {
    const prevNorm = normalizeName(prevGear?.name || '');
    const stillOwned = nextAllGears.some((g) => (
      (prevGear?.id && g?.id === prevGear.id)
      || (prevNorm && normalizeName(g?.name || '') === prevNorm)
    ));
    if (!stillOwned) {
      removedGears.push({ ...prevGear });
    }
  }
  return { removedItems, removedGears };
}

function stripItemParens(name) {
  return String(name || '').replace(/[（(][^()（）]*[)）]/g, '').trim();
}

export function applyNarrativeNpcTransfers(
  gameState,
  { npcTransfers = [], removedItems = [], removedGears = [], removedSilver = 0, storyText = '' } = {}
) {
  if (!gameState || typeof gameState !== 'object' || !isXianxiaContext({ gameState })) {
    return { nextGameState: gameState, appliedTransfers: [] };
  }
  const activeEntries = getActiveNpcEntries(gameState);
  if (activeEntries.length === 0) {
    return { nextGameState: gameState, appliedTransfers: [] };
  }

  const nextNpcs = { ...(gameState.npcs || {}) };
  const appliedTransfers = [];
  const consumedGearIdx = new Set();
  const safeRemovedItems = Array.isArray(removedItems) ? removedItems : [];
  const safeRemovedGears = Array.isArray(removedGears) ? removedGears : [];
  // 每条 removedItems 记录的剩余可转移量，防止多条 transfer 重复消耗同一记录
  const itemLeft = safeRemovedItems.map((e) => Math.max(0, Math.round(toNum(e?.qty, 1))));
  let silverBudget = Math.max(0, Math.round(toNum(removedSilver, 0)));

  const takeRemovedItem = (target, wantQty = Infinity) => {
    const idx = safeRemovedItems.findIndex(
      (entry, i) => itemLeft[i] > 0 && matchEntryByIdOrName(entry, target)
    );
    if (idx === -1) return null;
    const taken = Math.min(itemLeft[idx], wantQty);
    itemLeft[idx] -= taken;
    return { ...safeRemovedItems[idx], qty: taken };
  };

  const takeRemovedGear = (target) => {
    const idx = safeRemovedGears.findIndex(
      (entry, i) => !consumedGearIdx.has(i) && matchEntryByIdOrName(entry, target)
    );
    if (idx !== -1) {
      consumedGearIdx.add(idx);
      return safeRemovedGears[idx];
    }
    return null;
  };

  const applyToNpc = (npcEntry, payload, source) => {
    const current = ensureNpcLoadout({ id: npcEntry.id, ...nextNpcs[npcEntry.id] }, { gameState });
    const res = addNpcPouchItems(current, payload);
    if (res.addedNames.length > 0) {
      nextNpcs[npcEntry.id] = res.nextNpc;
      appliedTransfers.push({
        npcId: npcEntry.id,
        npcName: npcEntry.name,
        addedNames: res.addedNames,
        equippedUpgrade: res.equippedUpgrade,
        source
      });
    }
  };

  // 1. 显式路径：处理 npcTransfers
  for (const rawT of (Array.isArray(npcTransfers) ? npcTransfers : [])) {
    if (!rawT || typeof rawT !== 'object') continue;
    const t = normalizeTransferEntry(rawT);
    if (!isFromPlayer(t.from, gameState)) continue;
    const targetEntry = matchActiveNpc(t.to, activeEntries);
    if (!targetEntry) continue;
    if (nextNpcs[targetEntry.id]?.disposition === 'hostile') continue;

    const itemsToAdd = [];
    const gearsToAdd = [];
    let silverReq = Math.max(0, Math.round(toNum(t.silver ?? t.silverDelta, 0)));

    // 显式条目仅在命中本回合主角实际减少的 removedItems/removedGears 时有效，未命中一律丢弃
    if (Array.isArray(t.items)) {
      for (const it of t.items) {
        const matched = takeRemovedItem(it, wantQtyOf(it?.qty));
        if (matched) itemsToAdd.push(matched);
      }
    }
    if (Array.isArray(t.gears)) {
      for (const g of t.gears) {
        const matched = takeRemovedGear(g);
        if (matched) gearsToAdd.push(matched);
      }
    }
    if (t.gear) {
      const matched = takeRemovedGear(t.gear);
      if (matched) gearsToAdd.push(matched);
    }
    if (t.item) {
      const matched = takeRemovedItem(t.item, wantQtyOf(t.qty ?? t.item?.qty));
      if (matched) itemsToAdd.push(matched);
    }
    if (!t.item && !t.gear && !Array.isArray(t.items) && !Array.isArray(t.gears) && typeof t.name === 'string' && t.name.trim()) {
      const rawName = t.name.trim();
      const kind = String(t.kind || t.assetType || '').toLowerCase();
      if (kind === 'silver' || rawName === '灵石' || rawName === '下品灵石') {
        silverReq = Math.max(silverReq, Math.max(1, Math.round(toNum(t.qty, 1))));
      } else if (kind === 'gear' || kind === 'equipment') {
        const matched = takeRemovedGear(rawName);
        if (matched) gearsToAdd.push(matched);
      } else {
        const matchedGear = takeRemovedGear(rawName);
        if (matchedGear) {
          gearsToAdd.push(matchedGear);
        } else {
          const matchedItem = takeRemovedItem(rawName, wantQtyOf(t.qty));
          if (matchedItem) itemsToAdd.push(matchedItem);
        }
      }
    }

    // 灵石仅能在主角本回合实际减少额度内转移，跨 transfer 累计扣减
    const silverDelta = Math.min(silverReq, silverBudget);
    silverBudget -= silverDelta;

    if (itemsToAdd.length > 0 || gearsToAdd.length > 0 || silverDelta > 0) {
      applyToNpc(targetEntry, { items: itemsToAdd, gears: gearsToAdd, silverDelta, autoEquipBetterGear: true }, 'explicit');
    }
  }

  // 2. 兜底路径：扫描未消费的 removedItems / removedGears 与 storyText 赠予语境
  const text = typeof storyText === 'string' ? storyText.trim() : '';
  if (text && GIFT_ACTION_RE.test(text)) {
    const clauses = text.split(/[，,。！？!?\n；;]+/).map((s) => s.trim()).filter(Boolean);
    const sentences = text.split(/[。！？!?\n；;]+/).map((s) => s.trim()).filter(Boolean);
    const windows = [...clauses];
    for (let i = 0; i < sentences.length; i += 1) {
      windows.push(sentences[i]);
      if (i + 1 < sentences.length) {
        windows.push(`${sentences[i]}，${sentences[i + 1]}`);
      }
    }

    const playerRefSrc = ['你', '我', '主角', gameState.playerName, gameState.playerDossier?.name]
      .filter((n) => typeof n === 'string' && n.trim())
      .map((n) => escapeRegExp(n.trim()))
      .join('|');

    // 主角自用动词（服下/吞服/使用…）前置主语不是在场修士时，该句不得判为赠予
    const hasPlayerSelfUse = (win) => {
      for (const m of win.matchAll(new RegExp(SELF_USE_SRC, 'g'))) {
        const before = win.slice(Math.max(0, m.index - 6), m.index);
        if (!activeEntries.some((e) => before.includes(e.name))) return true;
      }
      return false;
    };

    // 仅当“主角为施予方”：赠予动词之后出现 NPC（宾语位置），或 NPC 接过/收下/收起；且排除 NPC 递给主角的反向语义
    const isGiftRecipientInWindow = (win, entry) => {
      const npcSrc = escapeRegExp(entry.name);
      if (playerRefSrc) {
        const reverseRe = new RegExp(
          `${npcSrc}${CLAUSE_BREAK_CLASS}{0,8}?(?:${GIVE_VERB_SRC})${CLAUSE_BREAK_CLASS}{0,3}?(?:${playerRefSrc})`
        );
        if (reverseRe.test(win)) return false;
      }
      const npcPos = win.indexOf(entry.name);
      for (const m of win.matchAll(new RegExp(GIVE_VERB_SRC, 'g'))) {
        if (m.index + m[0].length <= npcPos) return true;
      }
      return new RegExp(`${npcSrc}${CLAUSE_BREAK_CLASS}{0,4}?(?:${RECEIVE_VERB_SRC})`).test(win);
    };

    const findNarrativeRecipient = (entryName) => {
      const candidates = [entryName, stripItemParens(entryName)].filter((n) => n && n.length >= 2);
      if (candidates.length === 0) return null;
      for (const win of windows) {
        const itemPos = candidates.reduce((best, c) => {
          const p = win.indexOf(c);
          return p !== -1 && (best === -1 || p < best) ? p : best;
        }, -1);
        if (itemPos === -1 || !GIFT_ACTION_RE.test(win) || hasPlayerSelfUse(win)) continue;
        const matchedNpcs = activeEntries
          .filter((e) => nextNpcs[e.id]?.disposition !== 'hostile')
          .map((e) => ({ entry: e, pos: win.indexOf(e.name) }))
          .filter((x) => x.pos !== -1 && isGiftRecipientInWindow(win, x.entry))
          .sort((a, b) => {
            const aAfter = a.pos >= itemPos ? 0 : 1;
            const bAfter = b.pos >= itemPos ? 0 : 1;
            if (aAfter !== bAfter) return aAfter - bAfter;
            return Math.abs(a.pos - itemPos) - Math.abs(b.pos - itemPos);
          });
        if (matchedNpcs.length > 0) return matchedNpcs[0].entry;
      }
      return null;
    };

    safeRemovedItems.forEach((item, idx) => {
      if (itemLeft[idx] <= 0 || !item || typeof item.name !== 'string') return;
      const recipient = findNarrativeRecipient(item.name);
      if (!recipient) return;
      const giftQty = itemLeft[idx];
      itemLeft[idx] = 0;
      applyToNpc(recipient, { items: [{ ...item, qty: giftQty }] }, 'narrative');
    });

    safeRemovedGears.forEach((gear, idx) => {
      if (consumedGearIdx.has(idx) || !gear || typeof gear.name !== 'string') return;
      const recipient = findNarrativeRecipient(gear.name);
      if (!recipient) return;
      consumedGearIdx.add(idx);
      applyToNpc(recipient, { gears: [gear], autoEquipBetterGear: true }, 'narrative');
    });
  }

  if (appliedTransfers.length === 0) {
    return { nextGameState: gameState, appliedTransfers: [] };
  }

  return {
    nextGameState: { ...gameState, npcs: nextNpcs },
    appliedTransfers
  };
}

export function formatPendingNpcGiftPromptBlock(gameState) {
  if (!gameState || typeof gameState !== 'object' || !isXianxiaContext({ gameState })) return '';
  const events = Array.isArray(gameState.pendingNpcGiftEvents)
    ? gameState.pendingNpcGiftEvents.filter((e) => typeof e === 'string' && e.trim().length > 0).map((e) => e.trim()).slice(-6)
    : [];
  if (events.length === 0) return '';

  const prefix = '【本回合前主角赠礼事实】：';
  const suffix = '。请在本回合叙事中自然承接对方收礼反应，勿重复索要或复制赠物。';
  const maxBodyLen = Math.max(20, 260 - prefix.length - suffix.length);
  const picked = [];
  let usedLen = 0;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const part = events[i];
    const addLen = picked.length === 0 ? part.length : part.length + 1;
    if (usedLen + addLen <= maxBodyLen) {
      picked.unshift(part);
      usedLen += addLen;
    } else if (picked.length === 0) {
      picked.unshift(part.slice(0, maxBodyLen));
      break;
    } else {
      break;
    }
  }
  return `${prefix}${picked.join('；')}${suffix}`.slice(0, 260);
}

export function consumePendingNpcGiftEvents(gameState) {
  if (!gameState || typeof gameState !== 'object') return gameState;
  if (!Array.isArray(gameState.pendingNpcGiftEvents) || gameState.pendingNpcGiftEvents.length === 0) {
    return gameState;
  }
  return {
    ...gameState,
    pendingNpcGiftEvents: []
  };
}
