/**
 * 零依赖同构《九阴残卷》账本引擎与正文去出戏净化模块（服务端/前端共享契约）
 */

export const LAYER_LABELS = ['一重', '二重', '三重', '四重', '五重', '六重', '七重', '八重', '九重'];
export const BRACKET_LAYER_RE = /[（(]\s*第?\s*(?:\d+|[一二三四五六七八九十]+)\s*[层重阶]\s*[)）]/g;
export const MECHANIC_LEAK_RE = /【\s*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极)(?:[·\-\s]*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极|属性|相性|克制|加成|相生|相克))*\s*】|(?:使出|施展|打出|切换|转为|祭出|催动|变招为)(?:了)?(?:一记|一式|一招)?(?:(?:阳刚|阴柔|太极)[·\-\s]*)?(?:实招|虚招|架招|怒招)|(?:实招|虚招|架招|怒招)|(?:阳刚|阴柔|太极)(?:属性|相性)(?:克制|加成|相生|相克)?|[（(]\s*第?\s*(?:\d+|[一二三四五六七八九十]+)\s*[层重阶]\s*[)）]/g;

const L0_L1_BLACKLIST_RE = /灵气|灵力|灵脉|灵石|筑基|炼气|金丹|元婴|化神|渡劫|飞升|法宝|飞剑|雷劫|洞天福地|灵根|叮|宿主|系统面板|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|元宝|钻石|点券|魔力|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|传世|走火入魔|石桥镇|六合行会|天工匠门|芦洲|漕帮|发条木甲|山魈|胶妖|箱魅/;

const MOVE_SLOTS = ['real', 'feint', 'parry', 'rage'];
const MOVE_SLOT_CAPS = { real: 4, feint: 2, parry: 2, rage: 2 };
const VALID_WEAPONS = new Set(['拳脚', '剑法', '刀法', '棍棒', '奇门', '暗器']);
const VALID_ATTRS = new Set(['yang', 'yin', 'taiji']);
const VALID_EQUIP_SLOTS = new Set(['weapon', 'armor', 'accessory']);
const VALID_ITEM_CATEGORIES = new Set(['consumable', 'manual', 'curio']);
const MOVE_TYPE_ALIAS = { 实招: '硬招', 虚招: '虚着', 架招: '守势', 怒招: '杀着' };
const ATTR_FORCE_ALIAS = { 阳刚: '刚猛劲力', 阴柔: '阴柔劲力', 太极: '圆转劲力' };

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
const cloneJson = (obj) => JSON.parse(JSON.stringify(obj));
const clampLayer = (val) => { const n = Math.round(Number(val)); return Number.isFinite(n) ? clamp(n, 1, 9) : 1; };

export function formatLayerLabel(layer) {
  return LAYER_LABELS[clampLayer(layer) - 1];
}

export function stripLayerSuffix(name) {
  if (typeof name !== 'string') return '';
  return name
    .replace(new RegExp(BRACKET_LAYER_RE.source, 'g'), '')
    .replace(/[（(]\s*[)）]/g, '')
    .replace(/\s*·\s*$/g, '').replace(/^\s*·\s*/g, '').replace(/\s*·\s*·\s*/g, '·')
    .replace(/\s+/g, ' ').trim();
}

export function normalizeName(name) {
  return stripLayerSuffix(name).replace(/[\s·•・\-_'"「」『』“”‘’《》【】()（）]/g, '').trim();
}

function hasBlacklistedTerm(...texts) {
  return texts.some((t) => typeof t === 'string' && t.length > 0 && L0_L1_BLACKLIST_RE.test(t));
}

export function createEmptyPlayerDossier() {
  return {
    martialArts: [],
    neigong: { activeId: null, learned: [] },
    equipment: { weapon: null, armor: null, accessory: null },
    bag: { gears: [], items: [] }
  };
}

function sanitizeMoves(rawMoves) {
  const result = { real: [], feint: [], parry: [], rage: [] };
  if (!rawMoves || typeof rawMoves !== 'object') return result;
  for (const slot of MOVE_SLOTS) {
    const seen = new Set();
    for (const m of (Array.isArray(rawMoves[slot]) ? rawMoves[slot] : [])) {
      if (result[slot].length >= MOVE_SLOT_CAPS[slot] || !m || typeof m !== 'object') continue;
      const mName = stripLayerSuffix(m.name);
      const norm = normalizeName(mName);
      if (!mName || !norm || seen.has(norm)) continue;
      seen.add(norm);
      result[slot].push({
        id: (typeof m.id === 'string' && m.id.trim()) ? m.id.trim() : `mv_${norm}`,
        name: mName,
        summary: stripLayerSuffix(m.summary || '')
      });
    }
  }
  return result;
}

function buildMartialEntry(raw, comp = null) {
  const name = stripLayerSuffix(comp?.name || raw?.name);
  const norm = normalizeName(name);
  if (!name || !norm) return null;
  const id = comp?.id || (typeof raw.id === 'string' && raw.id.trim()) || `ma_${norm}`;
  return {
    id, name,
    sect: stripLayerSuffix(comp?.sect || raw.sect || '') || '江湖',
    weapon: VALID_WEAPONS.has(comp?.weapon || raw.weapon) ? (comp?.weapon || raw.weapon) : '拳脚',
    attr: VALID_ATTRS.has(comp?.attr || raw.attr) ? (comp?.attr || raw.attr) : 'taiji',
    layer: clampLayer(raw.layer ?? 1),
    summary: stripLayerSuffix(raw.summary || comp?.summary || ''),
    moves: sanitizeMoves(raw.moves)
  };
}

function buildNeigongEntry(raw, comp = null) {
  const name = stripLayerSuffix(comp?.name || raw?.name);
  const norm = normalizeName(name);
  if (!name || !norm) return null;
  const id = comp?.id || (typeof raw.id === 'string' && raw.id.trim()) || `ng_${norm}`;
  return {
    id, name,
    sect: stripLayerSuffix(comp?.sect || raw.sect || '') || '江湖',
    attr: VALID_ATTRS.has(comp?.attr || raw.attr) ? (comp?.attr || raw.attr) : 'taiji',
    layer: clampLayer(raw.layer ?? 1),
    summary: stripLayerSuffix(raw.summary || comp?.summary || '')
  };
}

function sanitizeGearEntry(raw, forcedSlot = null) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const gName = stripLayerSuffix(raw.name);
  if (!gName) return null;
  const slot = forcedSlot && VALID_EQUIP_SLOTS.has(forcedSlot) ? forcedSlot : (VALID_EQUIP_SLOTS.has(raw.slot) ? raw.slot : 'weapon');
  const bonus = Math.round(Number(raw.gearBonus));
  return {
    id: (typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim() : `eq_${normalizeName(gName)}`,
    name: gName, slot,
    tier: stripLayerSuffix(raw.tier || '') || '寻常',
    gearBonus: Number.isFinite(bonus) ? Math.max(0, bonus) : 0,
    summary: stripLayerSuffix(raw.summary || '')
  };
}

function buildItemEntry(raw, comp = null, maxQty = Infinity) {
  const name = stripLayerSuffix(comp?.name || raw?.name);
  const norm = normalizeName(name);
  if (!name || !norm) return null;
  const id = comp?.id || (typeof raw.id === 'string' && raw.id.trim()) || `item_${norm}`;
  const unique = Boolean(raw.unique ?? comp?.unique);
  const rawQty = Math.round(Number(raw.qty));
  const qty = unique ? 1 : clamp(Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1, 1, maxQty);
  return {
    id, name,
    category: VALID_ITEM_CATEGORIES.has(comp?.category || raw.category) ? (comp?.category || raw.category) : 'consumable',
    qty,
    ...(unique ? { unique: true } : {}),
    ...(raw.effectHint || comp?.effectHint ? { effectHint: stripLayerSuffix(String(raw.effectHint || comp?.effectHint)) } : {}),
    summary: stripLayerSuffix(raw.summary || comp?.summary || '')
  };
}

export function sanitizePlayerDossier(rawDossier) {
  const empty = createEmptyPlayerDossier();
  if (!rawDossier || typeof rawDossier !== 'object' || Array.isArray(rawDossier)) return empty;

  const seenArts = new Set();
  for (const raw of (Array.isArray(rawDossier.martialArts) ? rawDossier.martialArts : [])) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = buildMartialEntry(raw);
    const norm = entry ? normalizeName(entry.name) : '';
    if (!entry || seenArts.has(entry.id) || seenArts.has(norm)) continue;
    seenArts.add(entry.id); seenArts.add(norm);
    empty.martialArts.push(entry);
  }

  const seenNg = new Set();
  for (const raw of (Array.isArray(rawDossier.neigong?.learned) ? rawDossier.neigong.learned : [])) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = buildNeigongEntry(raw);
    const norm = entry ? normalizeName(entry.name) : '';
    if (!entry || seenNg.has(entry.id) || seenNg.has(norm)) continue;
    seenNg.add(entry.id); seenNg.add(norm);
    empty.neigong.learned.push(entry);
  }
  const reqActive = rawDossier.neigong?.activeId;
  empty.neigong.activeId = (typeof reqActive === 'string' && empty.neigong.learned.some((n) => n.id === reqActive))
    ? reqActive : (empty.neigong.learned[0]?.id || null);

  for (const slot of VALID_EQUIP_SLOTS) empty.equipment[slot] = sanitizeGearEntry(rawDossier.equipment?.[slot], slot);

  const seenGearIds = new Set();
  for (const g of (Array.isArray(rawDossier.bag?.gears) ? rawDossier.bag.gears : [])) {
    const gear = sanitizeGearEntry(g);
    if (gear && !seenGearIds.has(gear.id)) { seenGearIds.add(gear.id); empty.bag.gears.push(gear); }
  }

  const itemIdxByKey = new Map();
  for (const it of (Array.isArray(rawDossier.bag?.items) ? rawDossier.bag.items : [])) {
    if (!it || typeof it !== 'object') continue;
    const entry = buildItemEntry(it);
    if (!entry) continue;
    const norm = normalizeName(entry.name);
    const idx = itemIdxByKey.get(entry.id) ?? itemIdxByKey.get(norm);
    if (idx !== undefined) {
      const ex = empty.bag.items[idx];
      ex.unique = ex.unique || Boolean(entry.unique);
      ex.qty = ex.unique ? 1 : ex.qty + entry.qty;
    } else {
      itemIdxByKey.set(entry.id, empty.bag.items.length);
      itemIdxByKey.set(norm, empty.bag.items.length);
      empty.bag.items.push(entry);
    }
  }
  return empty;
}

export function sanitizeNarrativeText(storyText) {
  if (typeof storyText !== 'string' || !storyText) return '';
  return storyText
    .replace(/(的|之|一记|一式|一招)(阳刚|阴柔|太极)?【\s*(实招|虚招|架招|怒招)\s*】(?=[，。！？、；：,.!?;:\s]|$)/g,
      (_, prep, attr, type) => `${prep}${attr || ''}${MOVE_TYPE_ALIAS[type]}`)
    .replace(/【\s*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极)(?:[·\-\s]*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极|属性|相性|克制|加成|相生|相克))*\s*】/g, '')
    .replace(/(使出|施展|打出|切换|转为|祭出|催动|变招为)((?:了)?(?:一记|一式|一招)?)(?:(?:阳刚|阴柔|太极)[·\-\s]*)?(?:实招|虚招|架招|怒招)(?:的)?\s*(?=[「『“"《])/g, '$1$2')
    .replace(/(的|之)(?:(?:阳刚|阴柔|太极)[·\-\s]*)?(?:实招|虚招|架招|怒招)\s*(?=[「『“"《])/g, '$1')
    .replace(/(实招|虚招|架招|怒招)/g, (m) => MOVE_TYPE_ALIAS[m])
    .replace(/(阳刚|阴柔|太极)(?:属性|相性)(?:克制|加成|相生|相克)?/g, (_, attr) => ATTR_FORCE_ALIAS[attr])
    .replace(new RegExp(BRACKET_LAYER_RE.source, 'g'), '')
    .replace(/【\s*】|\(\s*\)|（\s*）/g, '')
    .replace(/[ \t]+([，。！？、；：」』”])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ').trim();
}

export function calcEquippedGearFloor(equipment) {
  if (!equipment || typeof equipment !== 'object') return 0;
  const w = Math.max(0, Number(equipment.weapon?.gearBonus) || 0);
  const a = Math.max(0, Number(equipment.armor?.gearBonus) || 0);
  const acc = Math.max(0, Number(equipment.accessory?.gearBonus) || 0);
  return Math.round(w * 1 + a * 0.2 + acc * 0.15);
}

export function computeSyncedGearAttr({ currentGearVal, currentGearMax, gearHardMax, prevEquipment, nextEquipment }) {
  const prevFloor = calcEquippedGearFloor(prevEquipment);
  const nextFloor = calcEquippedGearFloor(nextEquipment);
  const delta = nextFloor - prevFloor;
  const hardMax = Number.isFinite(Number(gearHardMax)) ? Number(gearHardMax) : 2000;
  const baseMax = Number.isFinite(Number(currentGearMax)) ? Number(currentGearMax) : 200;
  const curVal = Number.isFinite(Number(currentGearVal)) ? Number(currentGearVal) : 0;
  const nextGearMax = (delta > 0 && baseMax < nextFloor) ? Math.min(hardMax, Math.max(baseMax, nextFloor)) : Math.min(hardMax, baseMax);
  return { prevFloor, nextFloor, delta, nextGearAttr: clamp(Math.round(curVal + delta), 0, nextGearMax), nextGearMax };
}

function getGearCaps(gameState, story) {
  const gearDef = Array.isArray(story?.globalAttributes) ? story.globalAttributes.find((a) => a?.key === 'gear') : null;
  return {
    currentGearVal: Number(gameState?.playerAttributes?.gear ?? gearDef?.default ?? 0),
    currentGearMax: Number(gameState?.playerAttributeMax?.gear ?? gearDef?.max ?? 200),
    gearHardMax: Number(gearDef?.hardMax ?? 2000)
  };
}

function equipFromBag(dossier, { id, name, slot }) {
  const norm = normalizeName(name || '');
  const idx = dossier.bag.gears.findIndex((g) => (id && g.id === id) || (norm && normalizeName(g.name) === norm));
  if (idx === -1) return false;
  const target = dossier.bag.gears[idx];
  const finalSlot = VALID_EQUIP_SLOTS.has(slot) ? slot : (VALID_EQUIP_SLOTS.has(target.slot) ? target.slot : 'weapon');
  const displaced = dossier.equipment[finalSlot];
  dossier.bag.gears.splice(idx, 1);
  if (displaced) dossier.bag.gears.push({ ...displaced, slot: finalSlot });
  dossier.equipment[finalSlot] = { ...target, slot: finalSlot };
  return true;
}

export function switchActiveNeigong(gameState, neigongId) {
  const dossier = sanitizePlayerDossier(gameState?.playerDossier);
  const found = typeof neigongId === 'string' && dossier.neigong.learned.find((n) => n.id === neigongId);
  if (found) dossier.neigong.activeId = found.id;
  return { ...(gameState || {}), playerDossier: dossier };
}

export function equipDossierGear(gameState, gearId, story = null) {
  const dossier = sanitizePlayerDossier(gameState?.playerDossier);
  const prevEquipment = cloneJson(dossier.equipment);
  if (!equipFromBag(dossier, { id: gearId })) return { ...(gameState || {}), playerDossier: dossier };
  const sync = computeSyncedGearAttr({ ...getGearCaps(gameState, story), prevEquipment, nextEquipment: dossier.equipment });
  return {
    ...(gameState || {}), playerDossier: dossier,
    playerAttributes: { ...(gameState?.playerAttributes || {}), gear: sync.nextGearAttr },
    playerAttributeMax: { ...(gameState?.playerAttributeMax || {}), gear: sync.nextGearMax }
  };
}

export function unequipDossierSlot(gameState, slot, story = null) {
  const dossier = sanitizePlayerDossier(gameState?.playerDossier);
  if (!VALID_EQUIP_SLOTS.has(slot) || !dossier.equipment[slot]) return { ...(gameState || {}), playerDossier: dossier };
  const prevEquipment = cloneJson(dossier.equipment);
  const current = dossier.equipment[slot];
  dossier.equipment[slot] = null;
  dossier.bag.gears.push({ ...current, slot });
  const sync = computeSyncedGearAttr({ ...getGearCaps(gameState, story), prevEquipment, nextEquipment: dossier.equipment });
  return {
    ...(gameState || {}), playerDossier: dossier,
    playerAttributes: { ...(gameState?.playerAttributes || {}), gear: sync.nextGearAttr },
    playerAttributeMax: { ...(gameState?.playerAttributeMax || {}), gear: sync.nextGearMax }
  };
}

function lookupCompendium(compendiumLookup, kind, id, name) {
  if (!compendiumLookup) return null;
  const query = id || name;
  const fn = compendiumLookup[{ martial: 'findMartial', neigong: 'findNeigong', gear: 'findGear', item: 'findItem' }[kind]];
  if (typeof fn === 'function') return fn(query) || (id && name ? fn(name) : null);
  if (typeof compendiumLookup.findCompendiumEntry === 'function') {
    return compendiumLookup.findCompendiumEntry(kind, query) || (id && name ? compendiumLookup.findCompendiumEntry(kind, name) : null);
  }
  return typeof compendiumLookup === 'function' ? (compendiumLookup(kind, query) || null) : null;
}

const countMoves = (moves) => MOVE_SLOTS.reduce((sum, s) => sum + (Array.isArray(moves?.[s]) ? moves[s].length : 0), 0);

function mergeSlotMoves(targetMoves, incomingMoves, limit = Infinity) {
  let added = 0;
  for (const slot of MOVE_SLOTS) {
    const seen = new Set(targetMoves[slot].map((m) => normalizeName(m.name)));
    for (const m of (Array.isArray(incomingMoves?.[slot]) ? incomingMoves[slot] : [])) {
      if (added >= limit || targetMoves[slot].length >= MOVE_SLOT_CAPS[slot]) break;
      const norm = normalizeName(m?.name);
      if (!m?.name || !norm || seen.has(norm)) continue;
      seen.add(norm); targetMoves[slot].push({ ...m }); added += 1;
    }
  }
  return added;
}

export function applyDossierChanges({ gameState, dossierChanges, triggerGrants = [], fateResult = null, story = null, compendiumLookup = null }) {
  const prevDossier = sanitizePlayerDossier(gameState?.playerDossier);
  const nextDossier = cloneJson(prevDossier);
  const prevEquipment = cloneJson(prevDossier.equipment);
  const guardNotes = [];
  const isFailure = fateResult?.tier === 'failure';
  const caps = getGearCaps(gameState, story);
  const batches = [
    ...(Array.isArray(triggerGrants) ? triggerGrants : (triggerGrants && typeof triggerGrants === 'object' ? [triggerGrants] : [])),
    ...(dossierChanges && typeof dossierChanges === 'object' ? [dossierChanges] : [])
  ];
  const quota = { newMartial: 0, addedMoves: 0, newNeigong: 0, newGear: 0, itemKeys: new Set() };

  for (const batch of batches) {
    if (!batch || typeof batch !== 'object') continue;
    if (isFailure) {
      for (const k of ['addMartialArts', 'addNeigong', 'addGears', 'addItems']) {
        if (Array.isArray(batch[k]) && batch[k].length > 0) guardNotes.push(`下签禁获：剥离 ${k}`);
      }
      if (Array.isArray(batch.upgradeLayers) && batch.upgradeLayers.some((u) => Number(u?.delta ?? 1) > 0)) {
        guardNotes.push('下签禁获：剥离 upgradeLayers');
      }
    } else {
      for (const rawArt of (Array.isArray(batch.addMartialArts) ? batch.addMartialArts : [])) {
        if (!rawArt || typeof rawArt !== 'object') continue;
        const cleanName = stripLayerSuffix(rawArt.name);
        const texts = [cleanName, rawArt.summary, rawArt.sect];
        MOVE_SLOTS.forEach((s) => (Array.isArray(rawArt.moves?.[s]) ? rawArt.moves[s] : []).forEach((m) => texts.push(m?.name, m?.summary)));
        if (!cleanName || hasBlacklistedTerm(...texts)) { guardNotes.push(`黑名单或空名拦截武学：${rawArt.name || ''}`); continue; }
        const comp = lookupCompendium(compendiumLookup, 'martial', rawArt.id, cleanName);
        const entry = buildMartialEntry(rawArt, comp);
        if (!entry) continue;
        const existing = nextDossier.martialArts.find((a) => a.id === entry.id || normalizeName(a.name) === normalizeName(entry.name));
        if (existing) {
          const remain = Math.max(0, 2 - quota.addedMoves);
          if (remain > 0) quota.addedMoves += mergeSlotMoves(existing.moves, entry.moves, remain);
          else if (countMoves(entry.moves) > 0) guardNotes.push(`单回合限额：已有武学「${entry.name}」追加招式超限`);
          continue;
        }
        if (quota.newMartial >= 1) { guardNotes.push(`单回合限额：超出新学武学上限，丢弃「${entry.name}」`); continue; }
        if (comp?.moves) mergeSlotMoves(entry.moves, sanitizeMoves(comp.moves));
        if (countMoves(entry.moves) === 0) { guardNotes.push(`空壳拦截：自创武学「${entry.name}」四槽皆空`); continue; }
        nextDossier.martialArts.push(entry);
        quota.newMartial += 1;
      }

      for (const rawNg of (Array.isArray(batch.addNeigong) ? batch.addNeigong : [])) {
        if (!rawNg || typeof rawNg !== 'object') continue;
        const cleanName = stripLayerSuffix(rawNg.name);
        if (!cleanName || hasBlacklistedTerm(cleanName, rawNg.summary, rawNg.sect)) { guardNotes.push(`黑名单或空名拦截内功：${rawNg.name || ''}`); continue; }
        const entry = buildNeigongEntry(rawNg, lookupCompendium(compendiumLookup, 'neigong', rawNg.id, cleanName));
        if (!entry || nextDossier.neigong.learned.some((n) => n.id === entry.id || normalizeName(n.name) === normalizeName(entry.name))) continue;
        if (quota.newNeigong >= 1) { guardNotes.push(`单回合限额：超出新学内功上限，丢弃「${entry.name}」`); continue; }
        nextDossier.neigong.learned.push(entry);
        if (!nextDossier.neigong.activeId) nextDossier.neigong.activeId = entry.id;
        quota.newNeigong += 1;
      }

      for (const up of (Array.isArray(batch.upgradeLayers) ? batch.upgradeLayers : [])) {
        if (!up || typeof up !== 'object' || Number(up.delta ?? 1) <= 0) continue;
        const norm = normalizeName(up.name || '');
        const matchEntry = (list) => list.find((e) => (up.id && e.id === up.id) || (norm && normalizeName(e.name) === norm));
        const target = up.target === 'neigong' ? matchEntry(nextDossier.neigong.learned)
          : up.target === 'martial' ? matchEntry(nextDossier.martialArts)
          : (matchEntry(nextDossier.martialArts) || matchEntry(nextDossier.neigong.learned));
        if (!target) { guardNotes.push(`升重校验失败：未持有「${up.name || up.id || ''}」`); continue; }
        target.layer = clamp(target.layer + 1, 1, 9);
      }

      for (const rawGear of (Array.isArray(batch.addGears) ? batch.addGears : [])) {
        if (!rawGear || typeof rawGear !== 'object') continue;
        const cleanName = stripLayerSuffix(rawGear.name);
        if (!cleanName || hasBlacklistedTerm(cleanName, rawGear.summary, rawGear.tier)) { guardNotes.push(`黑名单或空名拦截器具：${rawGear.name || ''}`); continue; }
        const comp = lookupCompendium(compendiumLookup, 'gear', rawGear.id, cleanName);
        const gear = sanitizeGearEntry({ ...(comp || {}), ...rawGear, id: comp?.id || rawGear.id, name: comp?.name || cleanName });
        if (!gear) continue;
        if (Object.values(nextDossier.equipment).some((e) => e?.id === gear.id) || nextDossier.bag.gears.some((g) => g.id === gear.id)) continue;
        if (quota.newGear >= 2) { guardNotes.push(`单回合限额：超出获取器具上限，丢弃「${gear.name}」`); continue; }
        if (rawGear.autoEquip === true) {
          const prevEquipped = nextDossier.equipment[gear.slot];
          if (prevEquipped) nextDossier.bag.gears.push({ ...prevEquipped, slot: gear.slot });
          nextDossier.equipment[gear.slot] = gear;
        } else {
          nextDossier.bag.gears.push(gear);
        }
        quota.newGear += 1;
      }

      for (const rawItem of (Array.isArray(batch.addItems) ? batch.addItems : [])) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const cleanName = stripLayerSuffix(rawItem.name);
        if (!cleanName || hasBlacklistedTerm(cleanName, rawItem.summary, rawItem.effectHint)) { guardNotes.push(`黑名单或空名拦截物品：${rawItem.name || ''}`); continue; }
        const entry = buildItemEntry(rawItem, lookupCompendium(compendiumLookup, 'item', rawItem.id, cleanName), 5);
        if (!entry) continue;
        if (!quota.itemKeys.has(entry.id) && quota.itemKeys.size >= 2) { guardNotes.push(`单回合限额：超出物品种类上限，丢弃「${entry.name}」`); continue; }
        quota.itemKeys.add(entry.id);
        const existing = nextDossier.bag.items.find((i) => i.id === entry.id || normalizeName(i.name) === normalizeName(entry.name));
        if (existing) {
          existing.unique = existing.unique || Boolean(entry.unique);
          existing.qty = existing.unique ? 1 : existing.qty + entry.qty;
        } else {
          nextDossier.bag.items.push(entry);
        }
      }
    }

    if (batch.setActiveNeigong) {
      const key = typeof batch.setActiveNeigong === 'string' ? batch.setActiveNeigong : batch.setActiveNeigong?.id;
      const ng = nextDossier.neigong.learned.find((n) => n.id === key || normalizeName(n.name) === normalizeName(key || ''));
      if (ng) nextDossier.neigong.activeId = ng.id;
      else guardNotes.push(`切换内功失败：未习得「${key || ''}」`);
    }
    if (batch.equipSlot && typeof batch.equipSlot === 'object' && !equipFromBag(nextDossier, batch.equipSlot)) {
      guardNotes.push(`换装失败：行囊中未找到「${batch.equipSlot.name || batch.equipSlot.id || ''}」`);
    }
    for (const c of (Array.isArray(batch.consumeItems) ? batch.consumeItems : [])) {
      if (!c || typeof c !== 'object') continue;
      const norm = normalizeName(c.name || '');
      const idx = nextDossier.bag.items.findIndex((i) => (c.id && i.id === c.id) || (norm && normalizeName(i.name) === norm));
      if (idx === -1) { guardNotes.push(`消耗校验失败：行囊无「${c.name || c.id || ''}」`); continue; }
      nextDossier.bag.items[idx].qty -= Math.max(1, Math.round(Number(c.qty ?? 1) || 1));
      if (nextDossier.bag.items[idx].qty <= 0) nextDossier.bag.items.splice(idx, 1);
    }
  }

  const sync = computeSyncedGearAttr({ ...caps, prevEquipment, nextEquipment: nextDossier.equipment });
  const changed = JSON.stringify(prevDossier) !== JSON.stringify(nextDossier)
    || sync.nextGearAttr !== caps.currentGearVal || sync.nextGearMax !== caps.currentGearMax;
  return { nextDossier, nextGearAttr: sync.nextGearAttr, nextGearMax: sync.nextGearMax, guardNotes, changed };
}
