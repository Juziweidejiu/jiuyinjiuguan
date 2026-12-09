/**
 * 《问道凡尘》双端同构修士明面佩器与储物袋引擎（零 Node/DOM 依赖纯 ESM）
 */
import {
  FANREN_EQUIPMENT,
  FANREN_TALISMANS,
  FANREN_PILLS,
  FANREN_ARRAYS_AND_MATERIALS,
  lookupFanrenEntry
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

function sanitizeExistingLoadout(npc) {
  const rawEq = npc.equipped || {};
  const rawPouch = npc.pouch || {};
  const items = rawPouch.items
    .filter((i) => i && typeof i === 'object' && typeof i.name === 'string' && i.name.trim())
    .map((i) => ({
      id: String(i.id || `item_${normalizeName(i.name)}`),
      name: i.name.trim(),
      qty: Math.max(1, Math.round(toNum(i.qty, 1))),
      category: String(i.category || inferFallbackItemCategory(i.name)),
      summary: String(i.summary || '')
    }));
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
