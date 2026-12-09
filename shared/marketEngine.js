/**
 * 《问道凡尘》双端单源坊市货架、动态刷新与周期拍卖会引擎（纯 ES Module，零 Node/DOM 依赖）
 * 仅对修仙剧本（fanren_xiuxian / genre === 'xianxia'）生效，武侠剧本零侵入。
 */
import {
  FANREN_EQUIPMENT,
  FANREN_TALISMANS,
  FANREN_PILLS,
  FANREN_ARRAYS_AND_MATERIALS,
  FANREN_ARTS,
  FANREN_HERB_SEEDS,
  lookupFanrenEntry,
  estimateItemPrice
} from './fanrenCompendium.js';
import {
  sanitizePlayerDossier,
  normalizeName,
  inferFallbackItemCategory,
  getXianxiaRealmInfo
} from './dossierEngine.js';
import {
  FANREN_WORLD_MAP,
  resolveLocationNode
} from './worldMap.js';

export const MARKET_AUCTION_CYCLE_LENGTH = 16;
export const MARKET_AUCTION_FIRST_OPEN_TURN = 8;
export const MARKET_AUCTION_DURATION = 3; // openTurn ~ openTurn + 3（共4回合）
export const MAX_PENDING_MARKET_EVENTS = 6;
export const MIN_CONSIGN_VALUE = 15;
export const MAX_CONSIGN_PER_CYCLE = 2;

const OWNER_MARK_RE = /带印记|原主印记|神识烙印|残存印记|赃物/;
const CONCEAL_TRAIT_RE = /敛息|藏拙|隐匿|隐秘空间|灰雾敛息斗篷|百宝乾坤戒/;

/**
 * 仅对修仙剧本启用坊市与拍卖会引擎，武侠剧本完全零侵入。
 */
export function isMarketEnabledStory(story = null, state = null) {
  if (typeof story === 'string') return story === 'fanren_xiuxian';
  const storyId = story?.id || story?.storyId || state?.storyId || '';
  const genre = story?.genre || state?.genre || '';
  return storyId === 'fanren_xiuxian' || genre === 'xianxia';
}

// ============================================================================
// 确定性伪随机（FNV-1a + LCG，与 shared/npcPouch.js 同源算法）
// ============================================================================
function hashSeed(input) {
  const str = String(input || 'market');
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

function pickUnique(rng, pool, count) {
  if (!Array.isArray(pool) || pool.length === 0 || count <= 0) return [];
  const copy = pool.slice();
  const out = [];
  const limit = Math.min(count, copy.length);
  for (let i = 0; i < limit; i += 1) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

function toPosInt(val, fallback = 0) {
  const n = Math.round(Number(val));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function cloneObj(obj) {
  return obj == null ? obj : JSON.parse(JSON.stringify(obj));
}

// ============================================================================
// 7 个具名商铺定义（青松坊市5家 + 枯藤坞1家 + 盐津口1家）
// ============================================================================
export const MARKET_SHOP_DEFS = [
  {
    id: 'qingsong_baibaoge',
    name: '青松百宝阁',
    nodeId: 'node_qingsong',
    nodeName: '青松坊市',
    kind: 'permanent',
    keeperId: 'npc_zhou_mingyuan',
    keeperName: '周明远',
    sectName: '青霜谷',
    refreshInterval: 8,
    acceptsMarkedLoot: false,
    specialtyCategories: ['manual', 'curio', 'gear'],
    desc: '青霜谷参股的坊市老字号，常备符材阵盘与低阶丹药，定期轮换法器玉简，偶有上品法器压店。'
  },
  {
    id: 'qingsong_yaopu',
    name: '百药堂分铺',
    nodeId: 'node_qingsong',
    nodeName: '青松坊市',
    kind: 'permanent',
    keeperId: 'npc_xu_wanqing',
    keeperName: '许晚晴',
    sectName: '百药堂',
    refreshInterval: 8,
    acceptsMarkedLoot: false,
    specialtyCategories: ['consumable'],
    specialtySubTypes: ['pill', 'herb', 'seed'],
    desc: '百药堂驻青松分号，常年供应灵草种子、黄龙丹、回气散与疗伤膏，轮换清毒破障灵丹。'
  },
  {
    id: 'qingsong_tiepu',
    name: '赤焰门铁铺',
    nodeId: 'node_qingsong',
    nodeName: '青松坊市',
    kind: 'permanent',
    keeperId: 'npc_ma_shanhe',
    keeperName: '马山河',
    sectName: '赤焰门',
    refreshInterval: 8,
    acceptsMarkedLoot: false,
    specialtyCategories: ['gear'],
    specialtySubTypes: ['ore'],
    desc: '赤焰门外事器铺，炉火终年不熄，专售攻伐护体法器与灵矿修器耗材。'
  },
  {
    id: 'qingsong_zaoshi',
    name: '青松早市地摊',
    nodeId: 'node_qingsong',
    nodeName: '青松坊市',
    kind: 'stall',
    keeperId: 'npc_sun_laodao',
    keeperName: '孙老道',
    sectName: '散修盟',
    refreshInterval: 4,
    acceptsMarkedLoot: false,
    specialtyCategories: ['consumable', 'manual', 'curio'],
    desc: '晨雾未散便摆开的散修地摊，无常驻底货，时价起伏不定，常能淘到急售符箓与未鉴定古修残简。'
  },
  {
    id: 'qingsong_guishi',
    name: '青松地下鬼市',
    nodeId: 'node_qingsong',
    nodeName: '青松坊市',
    kind: 'blackmarket',
    keeperId: 'npc_hu_sanniang',
    keeperName: '胡三娘',
    sectName: '散修盟',
    refreshInterval: 4,
    acceptsMarkedLoot: true,
    specialtyCategories: ['curio', 'gear', 'consumable'],
    desc: '入夜方启的暗巷鬼市，不问来历只认灵石，专收带原主印记的战利品，亦售隐匿破禁奇货。'
  },
  {
    id: 'kuteng_yishi',
    name: '枯藤坞散修驿市',
    nodeId: 'node_kuteng',
    nodeName: '枯藤坞',
    kind: 'stall',
    keeperId: 'npc_kuteng_steward',
    keeperName: '散修盟执事',
    sectName: '散修盟',
    refreshInterval: 4,
    acceptsMarkedLoot: false,
    specialtyCategories: ['consumable', 'curio'],
    desc: '北上三岔古藤驿坞的散修补给集市，常备辟瘴解毒药丸、旧符残卷与行路灵药。'
  },
  {
    id: 'yanjin_huozhan',
    name: '盐津口沧溟货栈',
    nodeId: 'node_yanjin',
    nodeName: '盐津口',
    kind: 'permanent',
    keeperId: 'npc_zheng_xuanji',
    keeperName: '郑玄机',
    sectName: '沧溟拍卖行',
    refreshInterval: 8,
    acceptsMarkedLoot: false,
    specialtyCategories: ['gear', 'curio', 'consumable'],
    desc: '沧溟拍卖行水运大栈，汇聚跨州灵材、二阶妖丹与中高阶法器丹药，货色远胜内陆坊市。'
  }
];

export const MARKET_SHOP_MAP = Object.freeze(
  MARKET_SHOP_DEFS.reduce((acc, def) => {
    acc[def.id] = def;
    return acc;
  }, {})
);

// 铁铺与坊市专属定制中品法器/修补耗材（规范 stats，符合 GEAR_TIER_BOUNDS）
const MARKET_CUSTOM_GEARS = [
  {
    id: 'eq_market_chiyan_dao',
    name: '赤焰淬锋刀',
    slot: 'weapon',
    tierNum: 1.5,
    tier: '中品法器',
    gearBonus: 22,
    priceRange: [65, 95],
    stats: { weaponType: '刀法', atk: 8, rollMod: 1, traits: ['破甲'] },
    summary: '赤焰门地火二次淬炼的中品法刀，刀脊隐泛赤纹，破盾颇具威势。'
  },
  {
    id: 'eq_market_qingfeng_jian',
    name: '青锋灵剑',
    slot: 'weapon',
    tierNum: 1.5,
    tier: '中品法器',
    gearBonus: 22,
    priceRange: [68, 98],
    stats: { weaponType: '飞剑', atk: 8, rollMod: 1, traits: ['轻灵'] },
    summary: '百宝阁特炼的中品飞剑，剑身轻韧迅疾，炼气中后期修士称手兵刃。'
  },
  {
    id: 'eq_market_xuantie_dun',
    name: '玄铁护心盾',
    slot: 'armor',
    tierNum: 1.5,
    tier: '中品法器',
    gearBonus: 20,
    priceRange: [62, 92],
    stats: { def: 6, maxHpBonus: 18, traits: ['护体'] },
    summary: '精铁混炼的中品护体圆盾，灵力一催便现厚重玄光，颇耐轰击。'
  },
  {
    id: 'eq_market_ningyuan_pei',
    name: '凝元青玉佩',
    slot: 'accessory',
    tierNum: 1.5,
    tier: '中品法器',
    gearBonus: 18,
    priceRange: [60, 88],
    stats: { neiliBonus: 6, compBonus: 3, traits: ['聚灵'] },
    summary: '温润青灵玉雕成的中品佩饰，常佩可助吐纳聚气、清明神识。'
  }
];

const MARKET_CUSTOM_ITEMS = [
  {
    id: 'mat_xiuqi_sha',
    name: '赤铜修器砂',
    category: 'curio',
    subType: 'ore',
    grade: '初阶',
    priceRange: [6, 10],
    useMode: 'curio',
    effectHint: '修补磨损法器与祭炼器胚的基础耗材',
    summary: '赤焰门铁铺常备的炼器修补灵砂，可稳固器纹。'
  },
  {
    id: 'curio_guxiu_yujian_unid',
    name: '未鉴定古修残缺玉简',
    category: 'manual',
    subType: 'curio',
    grade: '未鉴定',
    priceRange: [18, 42],
    useMode: 'study',
    req: { minComp: 16 },
    effects: { attrDelta: { comprehension: 2 } },
    narrativeCue: '神识探入蒙尘玉简，断续古篆若隐若现，似藏残方或旧诀。',
    effectHint: '早市地摊淘获的古修旧简，耗神识研读可悟残功或丹阵图谱',
    summary: '来历难辨的蒙尘古玉简，品相残缺却偶藏机缘。'
  }
];

// ============================================================================
// 位置解析 & 货品构造工具
// ============================================================================
export function resolveCurrentNodeId(gameState) {
  if (!gameState || typeof gameState !== 'object') return 'node_qingsong';
  const loc = typeof gameState.currentLocation === 'string' ? gameState.currentLocation.trim() : '';
  if (loc) {
    const resolved = resolveLocationNode(loc, FANREN_WORLD_MAP, gameState.mapState || null);
    if (resolved?.matchedNodeId) return resolved.matchedNodeId;
  }
  if (typeof gameState.mapState?.nodeId === 'string' && gameState.mapState.nodeId.trim()) {
    return gameState.mapState.nodeId.trim();
  }
  return FANREN_WORLD_MAP.defaultNodeId || 'node_qingsong';
}

function mapCompendiumGearTier(entry) {
  const raw = String(entry?.tier || '');
  if (raw.includes('法宝') && !raw.includes('伪')) return '法宝';
  if (raw.includes('符宝') || raw.includes('伪法宝')) return '符宝';
  if (raw.includes('上品') || raw.includes('顶阶')) return '上品法器';
  if (raw.includes('中品')) return '中品法器';
  const n = Number(entry?.tierNum || 1);
  if (n >= 4) return '法宝';
  if (n >= 3) return '符宝';
  if (n >= 2) return '上品法器';
  if (n >= 1.5) return '中品法器';
  return '下品法器';
}

function buildGearPayload(entry) {
  const tier = mapCompendiumGearTier(entry);
  const slot = entry.slot === 'armor' || entry.slot === 'accessory' ? entry.slot : 'weapon';
  const stats = cloneObj(entry.stats || {});
  if (Array.isArray(entry.traits) && !Array.isArray(stats.traits)) {
    stats.traits = [...entry.traits];
  }
  return {
    id: String(entry.id),
    name: String(entry.name),
    slot,
    tier,
    gearBonus: toPosInt(entry.gearBonus, 12),
    stats,
    summary: String(entry.summary || '')
  };
}

function buildManualPayloadFromArt(art) {
  return {
    id: `manual_${art.id}`,
    name: `《${art.name}》玉简`,
    category: 'manual',
    subType: 'manual',
    qty: 1,
    useMode: 'study',
    effects: {
      unlockArtId: art.id,
      attrDelta: { comprehension: art.tierNum >= 2 ? 2 : 1 }
    },
    effectHint: `研读可参悟${art.realm || '修仙'}功法《${art.name}》`,
    narrativeCue: `神识沉入玉简，行功路线与法诀要义历历在目。`,
    summary: String(art.summary || '')
  };
}

function buildSeedPayload(seed) {
  return {
    id: String(seed.id),
    name: String(seed.name),
    category: 'curio',
    subType: 'seed',
    qty: 1,
    useMode: 'curio',
    effectHint: `洞府药圃灵种：${seed.growTurns}回合育成${seed.herbName}`,
    summary: String(seed.summary || '')
  };
}

function buildItemPayload(entry) {
  const category = entry.category || inferFallbackItemCategory(entry.name);
  return {
    id: String(entry.id),
    name: String(entry.name),
    category,
    ...(entry.subType ? { subType: entry.subType } : {}),
    qty: 1,
    ...(entry.quality ? { quality: entry.quality } : {}),
    ...(entry.useMode ? { useMode: entry.useMode } : {}),
    ...(entry.req ? { req: cloneObj(entry.req) } : {}),
    ...(entry.effects ? { effects: cloneObj(entry.effects) } : {}),
    ...(entry.narrativeCue ? { narrativeCue: entry.narrativeCue } : {}),
    ...(entry.effectHint ? { effectHint: entry.effectHint } : {}),
    summary: String(entry.summary || '')
  };
}

function getBasePrice(entry) {
  if (Array.isArray(entry?.priceRange) && entry.priceRange.length >= 2) {
    return Math.max(1, Math.round((Number(entry.priceRange[0]) + Number(entry.priceRange[1])) / 2));
  }
  if (Number.isFinite(Number(entry?.seedPrice)) && Number(entry.seedPrice) > 0) {
    return Math.round(Number(entry.seedPrice));
  }
  return estimateItemPrice(entry).mid;
}

function makeListing(shopId, cycle, idx, spec, rng, opts = {}) {
  const { isStaple = false, priceMult = 1, stock = 1, tag = '' } = opts;
  let entryType = 'item';
  let payload;
  let category;
  let subType;
  let tier;
  let basePrice;
  let summary;
  let effectHint;

  if (spec._kind === 'gear') {
    entryType = 'gear';
    payload = buildGearPayload(spec);
    category = 'gear';
    subType = payload.slot;
    tier = payload.tier;
    basePrice = getBasePrice(spec);
    summary = payload.summary;
    effectHint = `${payload.tier} · ${payload.slot === 'weapon' ? '攻伐' : payload.slot === 'armor' ? '护体' : '佩饰'}`;
  } else if (spec._kind === 'art') {
    entryType = 'item';
    payload = buildManualPayloadFromArt(spec);
    category = 'manual';
    subType = 'manual';
    tier = spec.tier || `${spec.realm || '炼气'}功法`;
    basePrice = getBasePrice(spec);
    summary = payload.summary;
    effectHint = payload.effectHint;
  } else if (spec._kind === 'seed') {
    entryType = 'item';
    payload = buildSeedPayload(spec);
    category = 'curio';
    subType = 'seed';
    tier = `${spec.tier || 1}阶灵种`;
    basePrice = getBasePrice(spec);
    summary = payload.summary;
    effectHint = payload.effectHint;
  } else {
    entryType = 'item';
    payload = buildItemPayload(spec);
    category = payload.category;
    subType = spec.subType || payload.category;
    tier = spec.grade || spec.tier || '初阶';
    basePrice = getBasePrice(spec);
    summary = payload.summary;
    effectHint = payload.effectHint || payload.summary;
  }

  const finalPrice = Math.max(1, Math.round(basePrice * priceMult));
  const finalStock = Math.max(1, Math.round(stock));
  return {
    listingId: `${shopId}_${isStaple ? 'st' : 'rot'}_${cycle}_${idx}_${payload.id}`,
    itemId: payload.id,
    name: payload.name,
    entryType,
    category,
    subType,
    tier,
    quality: payload.quality || null,
    basePrice,
    price: finalPrice,
    stock: finalStock,
    maxStock: finalStock,
    isStaple,
    tag,
    summary,
    effectHint,
    payload
  };
}

// ============================================================================
// 货品索引与 7 商铺确定性货架生成
// ============================================================================
function findCatalogSpec(id) {
  const customGear = MARKET_CUSTOM_GEARS.find((g) => g.id === id);
  if (customGear) return { ...customGear, _kind: 'gear' };
  const customItem = MARKET_CUSTOM_ITEMS.find((i) => i.id === id);
  if (customItem) return { ...customItem, _kind: 'item' };
  const seed = FANREN_HERB_SEEDS.find((s) => s.id === id);
  if (seed) return { ...seed, _kind: 'seed' };
  const eq = FANREN_EQUIPMENT.find((e) => e.id === id);
  if (eq) return { ...eq, _kind: 'gear' };
  const art = FANREN_ARTS.find((a) => a.id === id);
  if (art) return { ...art, _kind: 'art' };
  const entry = lookupFanrenEntry(id);
  if (entry) {
    const _kind = entry.kind === 'equipment' ? 'gear' : entry.kind === 'art' ? 'art' : 'item';
    return { ...entry, _kind };
  }
  return null;
}

function specsByIds(ids) {
  return ids.map((id) => findCatalogSpec(id)).filter(Boolean);
}

function generateShopInventory(shopDef, { storyId = 'fanren_xiuxian', refreshCycle = 0, turnCount = 0 } = {}) {
  const rng = createRng(`${storyId}|${shopDef.id}|${refreshCycle}|${turnCount}`);
  const staples = [];
  const rotations = [];
  let stIdx = 0;
  let rotIdx = 0;

  const pushStaple = (id, stock, priceMult = 1, tag = '') => {
    const spec = findCatalogSpec(id);
    if (!spec) return;
    staples.push(makeListing(shopDef.id, refreshCycle, stIdx++, spec, rng, { isStaple: true, stock, priceMult, tag }));
  };

  const pushRotation = (spec, stock = 1, priceMult = 1, tag = '') => {
    if (!spec) return;
    rotations.push(makeListing(shopDef.id, refreshCycle, rotIdx++, spec, rng, { isStaple: false, stock, priceMult, tag }));
  };

  if (shopDef.id === 'qingsong_baibaoge') {
    pushStaple('mat_huangzhi_zhusha', 8, 1);
    pushStaple('arr_xiao_juling', 2, 1);
    pushStaple('arr_mizong_huanwu', 2, 1);
    pushStaple('pill_huiqi_san', 6, 1);
    pushStaple('tal_huodan', 5, 1);
    pushStaple('tal_qingmu_hudun', 5, 1);

    const gearPool = specsByIds([
      'eq_qingzhu_feijian', 'eq_qingmu_xiaodun', 'eq_juling_yupei', 'eq_bidu_xiangnang',
      'eq_market_qingfeng_jian', 'eq_market_xuantie_dun', 'eq_market_ningyuan_pei'
    ]);
    for (const g of pickUnique(rng, gearPool, 2)) pushRotation(g, 1, 1);

    const arrayOrArtPool = specsByIds([
      'arr_diandao_wuxing', 'arr_gejue_lianqi',
      'art_qingmu_changchun', 'art_xuanshui_tuna', 'art_lihuo_zhi', 'art_houtu_lingdun', 'art_guixi_lianqi'
    ]);
    for (const item of pickUnique(rng, arrayOrArtPool, 2)) pushRotation(item, 1, 1);

    // 小概率 1 件上品法器压店
    if (rng() < 0.3) {
      const rarePool = specsByIds(['eq_bingcan_fayi', 'eq_huiwu_doufeng', 'eq_zimu_zhuihunren']);
      const rare = pickUnique(rng, rarePool, 1)[0];
      if (rare) pushRotation(rare, 1, 1.05, '压店珍品');
    }
  } else if (shopDef.id === 'qingsong_yaopu') {
    pushStaple('seed_huangling', 6, 1);
    pushStaple('seed_ninglu', 4, 1);
    pushStaple('seed_chiyang', 3, 1);
    pushStaple('seed_qingshuang', 3, 1);
    pushStaple('pill_huanglong', 5, 1);
    pushStaple('pill_huiqi_san', 6, 1);
    pushStaple('pill_shengji_xugu', 6, 1);

    const rotPool = specsByIds([
      'pill_qingling_xisui', 'pill_dingling_san', 'pill_baicao_jiedu',
      'pill_jinsui', 'pill_heqi', 'mat_qingye_ninglu', 'seed_zihou'
    ]);
    for (const item of pickUnique(rng, rotPool, 3)) {
      pushRotation(item, item.id === 'mat_qingye_ninglu' ? 4 : 2, 1);
    }
  } else if (shopDef.id === 'qingsong_tiepu') {
    pushStaple('mat_xiuqi_sha', 8, 1);
    pushStaple('mat_hantie_jingjin', 2, 1);

    const rotPool = specsByIds([
      'eq_xuantie_zhongdao', 'eq_yaoshou_pijia', 'eq_qingzhu_feijian', 'eq_qingmu_xiaodun',
      'eq_market_chiyan_dao', 'eq_market_xuantie_dun', 'eq_market_qingfeng_jian'
    ]);
    for (const g of pickUnique(rng, rotPool, 4)) pushRotation(g, 1, 1);
  } else if (shopDef.id === 'qingsong_zaoshi') {
    // 地摊无常驻底货，每4回合刷4~5件，价格在基准价75%~125%波动，偶现「急售8折」
    const count = nextInt(rng, 4, 5);
    const stallPool = specsByIds([
      'tal_shenxing', 'tal_tudun', 'tal_jingang', 'tal_jinjian', 'tal_lianxi', 'tal_chuanyin',
      'mat_qingye_ninglu', 'seed_huangling', 'eq_qingzhu_feijian', 'eq_qingmu_xiaodun',
      'eq_bidu_xiangnang', 'curio_guxiu_yujian'
    ]);
    // 保底放1件未鉴定古修残缺玉简
    const unid = findCatalogSpec('curio_guxiu_yujian_unid');
    const picked = pickUnique(rng, stallPool, Math.max(3, count - 1));
    if (unid) picked.push(unid);

    for (const spec of picked) {
      const isUrgent = rng() < 0.28;
      const mult = isUrgent ? 0.8 : (0.75 + rng() * 0.5);
      const tag = isUrgent ? '急售8折' : (spec.id === 'curio_guxiu_yujian_unid' ? '未鉴定' : '');
      const stock = spec._kind === 'gear' || spec.id.includes('yujian') ? 1 : nextInt(rng, 1, 3);
      pushRotation(spec, stock, mult, tag);
    }
  } else if (shopDef.id === 'qingsong_guishi') {
    const blackPool = specsByIds([
      'tal_pojin', 'tal_xuewu_yinshen', 'tal_lianxi', 'pill_ranxue',
      'eq_huiwu_doufeng', 'eq_zimu_zhuihunren', 'arr_gejue_lianqi',
      'curio_wuming_chuwudai', 'curio_guxiu_yujian'
    ]);
    const picked = pickUnique(rng, blackPool, 4);
    for (const spec of picked) {
      const mult = 0.95 + rng() * 0.25;
      const tag = spec.id === 'curio_wuming_chuwudai' ? '带印战利品' : '黑市奇货';
      const stock = spec._kind === 'gear' || spec.id.startsWith('curio_') || spec.id.startsWith('arr_') ? 1 : nextInt(rng, 1, 2);
      pushRotation(spec, stock, mult, tag);
    }
  } else if (shopDef.id === 'kuteng_yishi') {
    pushStaple('pill_baicao_jiedu', 5, 1);
    pushStaple('pill_huiqi_san', 5, 1);
    const rotPool = specsByIds([
      'tal_shenxing', 'tal_tudun', 'tal_huodan', 'tal_jingang',
      'seed_chiyang', 'mat_qingye_ninglu', 'pill_shengji_xugu', 'curio_guxiu_yujian'
    ]);
    for (const spec of pickUnique(rng, rotPool, 4)) {
      const mult = 0.9 + rng() * 0.2;
      pushRotation(spec, spec.id === 'curio_guxiu_yujian' ? 1 : nextInt(rng, 1, 3), mult);
    }
  } else if (shopDef.id === 'yanjin_huozhan') {
    pushStaple('pill_qingling_xisui', 3, 1);
    pushStaple('pill_heqi', 4, 1);
    pushStaple('mat_erjie_yaodan', 2, 1);

    const rotPool = specsByIds([
      'eq_bingcan_fayi', 'eq_jinguang_zhuan', 'eq_xuangui_zhongdun', 'eq_jifeng_xingyunxue',
      'mat_hantie_jingjin', 'mat_zihouhua', 'tal_tianlei', 'tal_xuanbingjia',
      'arr_diandao_wuxing', 'pill_tianyuan_shenye', 'art_chisha_lianhuo', 'art_yufeng_qingshen'
    ]);
    for (const spec of pickUnique(rng, rotPool, 4)) {
      const stock = spec._kind === 'gear' || spec._kind === 'art' || spec.id.startsWith('arr_') ? 1 : 2;
      pushRotation(spec, stock, 1, spec.tierNum >= 2 ? '跨州奇珍' : '');
    }
  }

  return { staples, rotations };
}

// ============================================================================
// 周期拍卖会生成与状态机
// ============================================================================
const AUCTION_NPC_POOL = [
  { name: '赵严', sect: '青霜谷' },
  { name: '严烈', sect: '赤焰门' },
  { name: '宋清虚', sect: '百药堂' },
  { name: '吴长风', sect: '散修盟' },
  { name: '墨渊散人', sect: '白盐泽商客' },
  { name: '沈青禾', sect: '青霜谷' },
  { name: '赤铜客', sect: '赤焰门' },
  { name: '鬼面客', sect: '北境散修' }
];

function getRealmAuctionPool(neili = 0) {
  const realm = getXianxiaRealmInfo(neili);
  if (realm.stage === 'jiedan' || realm.stage === 'yuanying') {
    return specsByIds([
      'pill_jiangchen', 'pill_ningjin', 'eq_lieshan_tongyin', 'eq_jinlv_lingjia',
      'eq_ningshen_yanghunmu', 'eq_baibao_qiankunjie', 'mat_tianxinzhi', 'arr_jiugong_suoling'
    ]);
  }
  if (realm.stage === 'zhuji') {
    return specsByIds([
      'pill_zhuji', 'eq_fubao_chixiao', 'eq_fubao_xuanhuang', 'eq_jinguang_zhuan',
      'eq_xuangui_zhongdun', 'eq_jifeng_xingyunxue', 'mat_zihouhua', 'arr_diandao_wuxing',
      'tal_tianlei', 'art_hanshuang_jiandian'
    ]);
  }
  // 炼气期：含筑基丹线索/上品法器/一次性符宝/百年灵草/中阶阵盘
  return specsByIds([
    'eq_bingcan_fayi', 'eq_huiwu_doufeng', 'eq_zimu_zhuihunren', 'eq_fubao_chixiao',
    'mat_zihouhua', 'arr_diandao_wuxing', 'arr_gejue_lianqi', 'pill_qingling_xisui',
    'pill_tianyuan_shenye', 'art_guixi_lianqi'
  ]);
}

function buildAuctionLot(spec, cycle, idx, rng) {
  const listing = makeListing('auction', cycle, idx, spec, rng, { isStaple: false, stock: 1, priceMult: 1 });
  const startingPrice = Math.max(15, Math.round(listing.basePrice * 0.9));
  const minStep = Math.max(5, Math.round(startingPrice * 0.1));
  const bidderCount = nextInt(rng, 2, 3);
  const pickedNpcs = pickUnique(rng, AUCTION_NPC_POOL, bidderCount);
  const bidders = pickedNpcs.map((npc) => ({
    name: npc.name,
    sect: npc.sect,
    maxBid: Math.max(startingPrice + minStep, Math.round(startingPrice * (1.15 + rng() * 0.45)))
  }));

  return {
    lotId: `lot_c${cycle}_${idx}_${listing.itemId}`,
    itemId: listing.itemId,
    name: listing.name,
    entryType: listing.entryType,
    category: listing.category,
    subType: listing.subType,
    tier: listing.tier,
    basePrice: listing.basePrice,
    startingPrice,
    minStep,
    currentBid: 0,
    highestBidder: null,
    bidders,
    status: 'pending', // 'pending' | 'sold' | 'passed'
    isPlayerConsigned: false,
    soldPrice: 0,
    winner: null,
    summary: listing.summary,
    effectHint: listing.effectHint,
    payload: listing.payload,
    history: []
  };
}

function createAuctionCycle(cycle, gameState) {
  const safeCycle = Math.max(1, Math.round(Number(cycle) || 1));
  const openTurn = MARKET_AUCTION_FIRST_OPEN_TURN + (safeCycle - 1) * MARKET_AUCTION_CYCLE_LENGTH;
  const closeTurn = openTurn + MARKET_AUCTION_DURATION;
  const isOdd = safeCycle % 2 === 1;
  const venueNodeId = isOdd ? 'node_qingsong' : 'node_yanjin';
  const venueName = isOdd ? '青松坊市·百宝小拍' : '盐津口·沧溟大拍';
  const storyId = gameState?.storyId || 'fanren_xiuxian';
  const neili = Number(gameState?.playerAttributes?.neili || 0);
  const rng = createRng(`${storyId}|auction|${safeCycle}|${venueNodeId}`);
  const pool = getRealmAuctionPool(neili);
  const picked = pickUnique(rng, pool, 4);
  const lots = picked.map((spec, idx) => buildAuctionLot(spec, safeCycle, idx, rng));
  const turnCount = toPosInt(gameState?.turnCount, 0);
  const phase = turnCount < openTurn ? 'preview' : (turnCount <= closeTurn ? 'open' : 'settled');

  return {
    cycle: safeCycle,
    phase,
    openTurn,
    closeTurn,
    venueNodeId,
    venueName,
    lots
  };
}

function appendMarketEvent(events, text) {
  if (!text) return Array.isArray(events) ? events.slice(-MAX_PENDING_MARKET_EVENTS) : [];
  const list = Array.isArray(events) ? events.slice() : [];
  list.push(String(text).trim());
  return list.slice(-MAX_PENDING_MARKET_EVENTS);
}

/**
 * 创建初始坊市与拍卖会状态；非修仙剧本返回 null。
 */
export function createInitialMarketState(gameState) {
  if (!isMarketEnabledStory(null, gameState)) return null;
  const storyId = gameState?.storyId || 'fanren_xiuxian';
  const turnCount = toPosInt(gameState?.turnCount, 0);
  const shops = {};
  for (const def of MARKET_SHOP_DEFS) {
    const inv = generateShopInventory(def, { storyId, refreshCycle: 0, turnCount });
    shops[def.id] = {
      shopId: def.id,
      refreshCycle: 0,
      lastRefreshTurn: turnCount,
      nextRefreshTurn: turnCount + def.refreshInterval,
      staples: inv.staples,
      rotations: inv.rotations
    };
  }
  const initialCycle = turnCount <= MARKET_AUCTION_FIRST_OPEN_TURN + MARKET_AUCTION_DURATION
    ? 1
    : Math.floor((turnCount - MARKET_AUCTION_FIRST_OPEN_TURN) / MARKET_AUCTION_CYCLE_LENGTH) + 1;

  return {
    version: 1,
    shops,
    auction: createAuctionCycle(initialCycle, gameState),
    pendingMarketEvents: [],
    pendingPayoutSilver: 0,
    lastSettledLots: []
  };
}

/**
 * 清洗并兼容老存档的坊市状态（懒迁移）。非修仙剧本返回 null。
 */
export function sanitizeMarketState(raw, gameState) {
  if (!isMarketEnabledStory(null, gameState)) return null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialMarketState(gameState);
  }
  const base = createInitialMarketState(gameState);
  const shops = {};
  for (const def of MARKET_SHOP_DEFS) {
    const rawShop = raw.shops?.[def.id];
    if (rawShop && typeof rawShop === 'object' && Array.isArray(rawShop.staples) && Array.isArray(rawShop.rotations)) {
      shops[def.id] = {
        shopId: def.id,
        refreshCycle: toPosInt(rawShop.refreshCycle, 0),
        lastRefreshTurn: toPosInt(rawShop.lastRefreshTurn, 0),
        nextRefreshTurn: Math.max(1, toPosInt(rawShop.nextRefreshTurn, def.refreshInterval)),
        staples: cloneObj(rawShop.staples),
        rotations: cloneObj(rawShop.rotations)
      };
    } else {
      shops[def.id] = base.shops[def.id];
    }
  }

  const rawAuction = raw.auction;
  const auction = (rawAuction && typeof rawAuction === 'object' && Array.isArray(rawAuction.lots) && rawAuction.lots.length > 0)
    ? cloneObj(rawAuction)
    : base.auction;

  return {
    version: 1,
    shops,
    auction,
    pendingMarketEvents: Array.isArray(raw.pendingMarketEvents)
      ? raw.pendingMarketEvents.filter((s) => typeof s === 'string' && s.trim()).slice(-MAX_PENDING_MARKET_EVENTS)
      : [],
    pendingPayoutSilver: toPosInt(raw.pendingPayoutSilver, 0),
    lastSettledLots: Array.isArray(raw.lastSettledLots) ? cloneObj(raw.lastSettledLots).slice(-6) : []
  };
}

function calcConsignmentPayout(lot, storyId, cycle) {
  const rng = createRng(`${storyId}|consign|${cycle}|${lot.lotId}`);
  const mult = 1.15 + rng() * 0.2; // 115% ~ 135%
  const grossPrice = Math.max(lot.startingPrice, Math.round(lot.basePrice * mult));
  const commission = Math.max(1, Math.round(grossPrice * 0.1));
  const netPayout = Math.max(1, grossPrice - commission);
  return { grossPrice, commission, netPayout };
}

/**
 * 回合推进：按各商铺 refreshInterval 刷新货架，并驱动拍卖会 preview -> open -> settled/下期滚动。
 * 纯函数，不修改入参。
 */
export function advanceMarketTurn(marketState, gameState) {
  if (!isMarketEnabledStory(null, gameState)) return null;
  const current = sanitizeMarketState(marketState, gameState);
  const storyId = gameState?.storyId || 'fanren_xiuxian';
  const turnCount = toPosInt(gameState?.turnCount, 0);

  const nextShops = {};
  for (const def of MARKET_SHOP_DEFS) {
    const shop = current.shops[def.id];
    if (turnCount >= shop.nextRefreshTurn) {
      const nextCycle = shop.refreshCycle + 1;
      const inv = generateShopInventory(def, { storyId, refreshCycle: nextCycle, turnCount });
      nextShops[def.id] = {
        shopId: def.id,
        refreshCycle: nextCycle,
        lastRefreshTurn: turnCount,
        nextRefreshTurn: turnCount + def.refreshInterval,
        staples: inv.staples,
        rotations: inv.rotations
      };
    } else {
      nextShops[def.id] = cloneObj(shop);
    }
  }

  let nextAuction = cloneObj(current.auction);
  let pendingEvents = current.pendingMarketEvents.slice();
  let pendingPayoutSilver = current.pendingPayoutSilver;
  let lastSettledLots = current.lastSettledLots.slice();

  // 推进拍卖会状态机；若一次跳过多个周期则循环结算滚动
  while (turnCount > nextAuction.closeTurn) {
    for (const lot of nextAuction.lots) {
      if (lot.status !== 'pending') continue;
      if (lot.isPlayerConsigned) {
        const { grossPrice, commission, netPayout } = calcConsignmentPayout(lot, storyId, nextAuction.cycle);
        lot.status = 'sold';
        lot.soldPrice = grossPrice;
        lot.winner = '场内散修';
        pendingPayoutSilver += netPayout;
        lastSettledLots.push({
          lotId: lot.lotId,
          name: lot.name,
          grossPrice,
          commission,
          netPayout,
          cycle: nextAuction.cycle,
          turn: turnCount
        });
        pendingEvents = appendMarketEvent(
          pendingEvents,
          `寄拍品「${lot.name}」在${nextAuction.venueName}以${grossPrice}灵石成交（扣佣${commission}，待领${netPayout}灵石）`
        );
      } else {
        const topBidder = (lot.bidders || []).slice().sort((a, b) => b.maxBid - a.maxBid)[0];
        if (topBidder && topBidder.maxBid >= lot.startingPrice) {
          lot.status = 'sold';
          lot.soldPrice = Math.max(lot.startingPrice, lot.currentBid || lot.startingPrice);
          lot.winner = `${topBidder.name}（${topBidder.sect}）`;
        } else {
          lot.status = 'passed';
        }
      }
    }
    nextAuction = createAuctionCycle(nextAuction.cycle + 1, { ...gameState, turnCount });
  }

  if (turnCount < nextAuction.openTurn) {
    nextAuction.phase = 'preview';
  } else if (turnCount <= nextAuction.closeTurn) {
    nextAuction.phase = 'open';
  }

  return {
    version: 1,
    shops: nextShops,
    auction: nextAuction,
    pendingMarketEvents: pendingEvents,
    pendingPayoutSilver,
    lastSettledLots: lastSettledLots.slice(-6)
  };
}

/**
 * 获取当前据点本地商铺、异地商铺摘要与拍卖会视图。
 */
export function getNodeMarkets(marketState, nodeId = null, gameState = null) {
  const effectiveNodeId = (typeof nodeId === 'string' && nodeId.trim())
    ? nodeId.trim()
    : resolveCurrentNodeId(gameState);
  const safeState = sanitizeMarketState(marketState, gameState || { storyId: 'fanren_xiuxian' });
  if (!safeState) {
    return {
      currentNodeId: effectiveNodeId,
      localShops: [],
      remoteShops: [],
      auction: null,
      isAtAuctionVenue: false
    };
  }
  const turnCount = toPosInt(gameState?.turnCount, 0);

  const localShops = [];
  const remoteShops = [];
  for (const def of MARKET_SHOP_DEFS) {
    const shopData = safeState.shops[def.id];
    const enriched = {
      ...def,
      ...shopData,
      turnsUntilRefresh: Math.max(0, shopData.nextRefreshTurn - turnCount)
    };
    if (def.nodeId === effectiveNodeId) {
      localShops.push(enriched);
    } else {
      remoteShops.push(enriched);
    }
  }

  const auction = safeState.auction
    ? {
        ...safeState.auction,
        turnsUntilOpen: Math.max(0, safeState.auction.openTurn - turnCount),
        turnsUntilClose: Math.max(0, safeState.auction.closeTurn - turnCount + 1)
      }
    : null;

  return {
    currentNodeId: effectiveNodeId,
    localShops,
    remoteShops,
    auction,
    isAtAuctionVenue: Boolean(auction && auction.venueNodeId === effectiveNodeId)
  };
}

// ============================================================================
// 收购估价、行囊读写与财露白判定
// ============================================================================
export function hasOwnerMark(asset) {
  if (!asset || typeof asset !== 'object') return false;
  if (asset.marked === true || asset.id === 'curio_wuming_chuwudai' || asset.subType === 'loot') return true;
  const text = `${asset.name || ''} ${asset.summary || ''} ${asset.effectHint || ''}`;
  return OWNER_MARK_RE.test(text);
}

function getNpcAffection(gameState, keeperId, keeperName) {
  const npcs = gameState?.npcs;
  if (!npcs || typeof npcs !== 'object') return 0;
  const direct = keeperId ? npcs[keeperId] : null;
  if (direct && typeof direct === 'object') {
    return Number(direct.affection ?? direct.affinity ?? 0) || 0;
  }
  if (keeperName) {
    for (const npc of Object.values(npcs)) {
      if (npc && typeof npc === 'object' && npc.name === keeperName) {
        return Number(npc.affection ?? npc.affinity ?? 0) || 0;
      }
    }
  }
  return 0;
}

/**
 * 计算商铺收购单价与是否允许收购。
 * 正规商铺拒收带原主印记的战利品；鬼市允许收购并给 60%。
 * 正常物品 65%~75% 基准价，NPC 好感 ≥ 65 或同宗门 +5%~10%。
 */
export function computeSellPrice(asset, shopDefOrId, gameState = null) {
  const shopDef = typeof shopDefOrId === 'string' ? MARKET_SHOP_MAP[shopDefOrId] : shopDefOrId;
  if (!asset || typeof asset !== 'object') {
    return { allowed: false, unitPrice: 0, basePrice: 0, rate: 0, reason: '无效物品' };
  }
  if (!shopDef) {
    return { allowed: false, unitPrice: 0, basePrice: 0, rate: 0, reason: '未找到对应商铺' };
  }

  const basePrice = Math.max(1, Number(asset.basePrice) || estimateItemPrice(asset).mid);

  if (hasOwnerMark(asset)) {
    if (!shopDef.acceptsMarkedLoot) {
      return {
        allowed: false,
        unitPrice: 0,
        basePrice,
        rate: 0,
        reason: `${shopDef.name}拒收带有原主神识印记的战利品，可携往青松地下鬼市销赃`
      };
    }
    return {
      allowed: true,
      unitPrice: Math.max(1, Math.round(basePrice * 0.6)),
      basePrice,
      rate: 0.6,
      bonusNote: '鬼市销赃六折'
    };
  }

  const isSpecialty = Boolean(
    (Array.isArray(shopDef.specialtyCategories) && shopDef.specialtyCategories.includes(asset.category))
    || (Array.isArray(shopDef.specialtySubTypes) && shopDef.specialtySubTypes.includes(asset.subType))
    || (shopDef.id === 'qingsong_tiepu' && Boolean(asset.slot))
  );

  let rate = shopDef.kind === 'permanent' ? (isSpecialty ? 0.75 : 0.68) : 0.65;
  let bonus = 0;
  const bonusTags = [];

  const affection = getNpcAffection(gameState, shopDef.keeperId, shopDef.keeperName);
  if (affection >= 65) {
    bonus += affection >= 85 ? 0.08 : 0.05;
    bonusTags.push(`${shopDef.keeperName}厚待`);
  }

  const sectProfile = gameState?.playerDossier?.sectProfile;
  if (sectProfile?.status === 'active' && sectProfile.sectName && sectProfile.sectName === shopDef.sectName) {
    bonus += 0.05;
    bonusTags.push('同门照拂');
  }

  if (bonus > 0) {
    rate += Math.min(0.1, bonus);
  }

  const finalRate = Number(Math.min(0.85, rate).toFixed(2));
  return {
    allowed: true,
    unitPrice: Math.max(1, Math.round(basePrice * finalRate)),
    basePrice,
    rate: finalRate,
    bonusNote: bonusTags.join('、')
  };
}

function getDossierOptions(gameState) {
  return { storyId: gameState?.storyId || 'fanren_xiuxian', genre: gameState?.genre || 'xianxia' };
}

function addPayloadToDossier(dossier, entryType, payload, qty = 1, turnCount = 0) {
  const next = cloneObj(dossier);
  if (!next.bag) next.bag = { gears: [], items: [] };
  if (!Array.isArray(next.bag.gears)) next.bag.gears = [];
  if (!Array.isArray(next.bag.items)) next.bag.items = [];

  if (entryType === 'gear') {
    for (let i = 0; i < qty; i += 1) {
      const gear = cloneObj(payload);
      const exists = next.bag.gears.some((g) => g && g.id === gear.id)
        || (Array.isArray(next.activeGears) && next.activeGears.some((g) => g && g.id === gear.id));
      if (exists) {
        gear.id = `${gear.id}_m${turnCount}_${next.bag.gears.length + 1}`;
      }
      next.bag.gears.push(gear);
    }
    return next;
  }

  const item = cloneObj(payload);
  item.qty = Math.max(1, Math.round(qty));
  const norm = normalizeName(item.name);
  const existing = next.bag.items.find((it) => (
    it
    && (it.id === item.id || (norm && normalizeName(it.name) === norm))
    && (it.quality || '') === (item.quality || '')
  ));
  if (existing) {
    existing.qty = Math.max(1, toPosInt(existing.qty, 1) + item.qty);
    if (item.subType && !existing.subType) existing.subType = item.subType;
  } else {
    next.bag.items.push(item);
  }
  return next;
}

function isGearEquipped(dossier, assetId) {
  const norm = normalizeName(assetId || '');
  const active = Array.isArray(dossier?.activeGears) ? dossier.activeGears : [];
  const eq = dossier?.equipment ? Object.values(dossier.equipment).filter(Boolean) : [];
  return [...active, ...eq].some((g) => g && (g.id === assetId || (norm && normalizeName(g.name) === norm)));
}

function findBagAsset(dossier, assetType, assetId) {
  const gears = Array.isArray(dossier?.bag?.gears) ? dossier.bag.gears : [];
  const items = Array.isArray(dossier?.bag?.items) ? dossier.bag.items : [];
  const norm = normalizeName(assetId || '');
  const match = (entry) => entry && (entry.id === assetId || (norm && normalizeName(entry.name) === norm));

  if (assetType === 'gear') {
    const idx = gears.findIndex(match);
    return idx !== -1 ? { kind: 'gear', idx, asset: gears[idx] } : null;
  }
  if (assetType === 'item') {
    const idx = items.findIndex(match);
    return idx !== -1 ? { kind: 'item', idx, asset: items[idx] } : null;
  }
  const itemIdx = items.findIndex(match);
  if (itemIdx !== -1) return { kind: 'item', idx: itemIdx, asset: items[itemIdx] };
  const gearIdx = gears.findIndex(match);
  if (gearIdx !== -1) return { kind: 'gear', idx: gearIdx, asset: gears[gearIdx] };
  return null;
}

function hasConcealmentGear(dossier) {
  const active = Array.isArray(dossier?.activeGears) ? dossier.activeGears : [];
  const eq = dossier?.equipment ? Object.values(dossier.equipment).filter(Boolean) : [];
  return [...active, ...eq].some((g) => {
    if (!g) return false;
    const traits = [
      ...(Array.isArray(g.traits) ? g.traits : []),
      ...(Array.isArray(g.stats?.traits) ? g.stats.traits : [])
    ].join(' ');
    const text = `${g.name || ''} ${traits} ${g.summary || ''}`;
    return CONCEAL_TRAIT_RE.test(text);
  });
}

// ============================================================================
// 商铺买卖纯函数
// ============================================================================
export function buyMarketListing(gameState, { shopId, listingId, qty = 1 } = {}) {
  if (!isMarketEnabledStory(null, gameState)) {
    return { ok: false, reason: '当前剧本未启用坊市交易', gameState };
  }
  const shopDef = MARKET_SHOP_MAP[shopId];
  if (!shopDef) return { ok: false, reason: '未找到指定商铺', gameState };

  const currentNodeId = resolveCurrentNodeId(gameState);
  if (currentNodeId !== shopDef.nodeId) {
    return { ok: false, reason: `须亲赴${shopDef.nodeName}方可在${shopDef.name}采买`, gameState };
  }

  const parsedQty = Number(qty);
  if (!Number.isFinite(parsedQty) || !Number.isInteger(parsedQty) || parsedQty <= 0) {
    return { ok: false, reason: '交易数量须为正整数', error: '交易数量须为正整数', gameState };
  }
  const buyQty = parsedQty;
  const marketState = sanitizeMarketState(gameState.marketState, gameState);
  const shopState = marketState.shops[shopId];
  let bucket = 'staples';
  let idx = shopState.staples.findIndex((l) => l.listingId === listingId);
  if (idx === -1) {
    bucket = 'rotations';
    idx = shopState.rotations.findIndex((l) => l.listingId === listingId);
  }
  if (idx === -1) return { ok: false, reason: '货架上已无此物', gameState };

  const listing = shopState[bucket][idx];
  if (listing.stock < buyQty) {
    return { ok: false, reason: `「${listing.name}」库存不足（仅余 ${listing.stock}）`, gameState };
  }

  const totalCost = listing.price * buyQty;
  const silver = toPosInt(gameState.playerAttributes?.silver, 0);
  if (silver < totalCost) {
    return { ok: false, reason: `灵石不足，需 ${totalCost} 下品灵石（当前 ${silver}）`, gameState };
  }

  const nextMarket = cloneObj(marketState);
  nextMarket.shops[shopId][bucket][idx].stock -= buyQty;
  const eventText = `在${shopDef.name}以${totalCost}灵石购入「${listing.name}」×${buyQty}`;
  nextMarket.pendingMarketEvents = appendMarketEvent(nextMarket.pendingMarketEvents, eventText);

  const dossier = sanitizePlayerDossier(gameState.playerDossier, getDossierOptions(gameState));
  const nextDossier = addPayloadToDossier(
    dossier,
    listing.entryType,
    listing.payload,
    buyQty,
    toPosInt(gameState.turnCount, 0)
  );

  const nextGameState = {
    ...gameState,
    playerAttributes: {
      ...(gameState.playerAttributes || {}),
      silver: silver - totalCost
    },
    playerDossier: nextDossier,
    marketState: nextMarket
  };

  return { ok: true, totalCost, listingName: listing.name, qty: buyQty, message: eventText, gameState: nextGameState };
}

export function sellDossierAsset(gameState, { shopId, assetType, assetId, qty = 1 } = {}) {
  if (!isMarketEnabledStory(null, gameState)) {
    return { ok: false, reason: '当前剧本未启用坊市交易', gameState };
  }
  const shopDef = MARKET_SHOP_MAP[shopId];
  if (!shopDef) return { ok: false, reason: '未找到指定商铺', gameState };

  const currentNodeId = resolveCurrentNodeId(gameState);
  if (currentNodeId !== shopDef.nodeId) {
    return { ok: false, reason: `须亲赴${shopDef.nodeName}方可在${shopDef.name}出手货品`, gameState };
  }

  const parsedQty = Number(qty);
  if (!Number.isFinite(parsedQty) || !Number.isInteger(parsedQty) || parsedQty <= 0) {
    return { ok: false, reason: '交易数量须为正整数', error: '交易数量须为正整数', gameState };
  }

  const dossier = sanitizePlayerDossier(gameState.playerDossier, getDossierOptions(gameState));
  const found = findBagAsset(dossier, assetType, assetId);
  if (!found) {
    if (isGearEquipped(dossier, assetId)) {
      return { ok: false, reason: '已御使法器不可直接出售，请先收回储物袋', gameState };
    }
    return { ok: false, reason: '储物袋中未找到该物品或法器', gameState };
  }

  const quote = computeSellPrice(found.asset, shopDef, gameState);
  if (!quote.allowed) {
    return { ok: false, reason: quote.reason, gameState };
  }

  const nextDossier = cloneObj(dossier);
  let sellQty = 1;
  if (found.kind === 'gear') {
    nextDossier.bag.gears.splice(found.idx, 1);
  } else {
    const ownedQty = Math.max(1, toPosInt(found.asset.qty, 1));
    sellQty = Math.min(ownedQty, parsedQty);
    const remain = ownedQty - sellQty;
    if (remain <= 0) {
      nextDossier.bag.items.splice(found.idx, 1);
    } else {
      nextDossier.bag.items[found.idx].qty = remain;
    }
  }

  const totalGain = quote.unitPrice * sellQty;
  const silver = toPosInt(gameState.playerAttributes?.silver, 0);
  const nextMarket = cloneObj(sanitizeMarketState(gameState.marketState, gameState));
  const eventText = `在${shopDef.name}售出「${found.asset.name}」×${sellQty}，得${totalGain}灵石`;
  nextMarket.pendingMarketEvents = appendMarketEvent(nextMarket.pendingMarketEvents, eventText);

  const nextGameState = {
    ...gameState,
    playerAttributes: {
      ...(gameState.playerAttributes || {}),
      silver: silver + totalGain
    },
    playerDossier: nextDossier,
    marketState: nextMarket
  };

  return { ok: true, totalGain, unitPrice: quote.unitPrice, qty: sellQty, message: eventText, gameState: nextGameState };
}

// ============================================================================
// 拍卖会竞拍、放弃、寄拍与领款纯函数
// ============================================================================
export function placeAuctionBid(gameState, { lotId, bidAmount } = {}) {
  if (!isMarketEnabledStory(null, gameState)) {
    return { ok: false, reason: '当前剧本未启用拍卖会', gameState };
  }
  const marketState = sanitizeMarketState(gameState.marketState, gameState);
  const auction = marketState.auction;
  if (!auction || auction.phase !== 'open') {
    return { ok: false, reason: '拍卖会尚未开拍，当前仅可阅览预展或寄拍', gameState };
  }

  const currentNodeId = resolveCurrentNodeId(gameState);
  if (currentNodeId !== auction.venueNodeId) {
    return { ok: false, reason: `须亲临${auction.venueName}现场方可举牌竞价`, gameState };
  }

  const lotIdx = auction.lots.findIndex((l) => l.lotId === lotId);
  if (lotIdx === -1) return { ok: false, reason: '未找到该拍品', gameState };
  const lot = auction.lots[lotIdx];
  if (lot.status !== 'pending') return { ok: false, reason: '该拍品已落槌结拍', gameState };
  if (lot.isPlayerConsigned) return { ok: false, reason: '不可竞拍自己寄拍的物品', gameState };

  const bid = Math.round(Number(bidAmount));
  const minRequired = lot.currentBid > 0 ? lot.currentBid + lot.minStep : lot.startingPrice;
  if (!Number.isFinite(bid) || bid < minRequired) {
    return { ok: false, reason: `出价须不低于 ${minRequired} 灵石`, gameState };
  }

  const silver = toPosInt(gameState.playerAttributes?.silver, 0);
  if (silver < bid) {
    return { ok: false, reason: `灵石不足，当前仅有 ${silver} 下品灵石`, gameState };
  }

  const turn = toPosInt(gameState.turnCount, 0);
  const nextMarket = cloneObj(marketState);
  const nextLot = nextMarket.auction.lots[lotIdx];
  nextLot.currentBid = bid;
  nextLot.highestBidder = '主角';
  nextLot.history.push({ bidder: '主角', amount: bid, turn });

  const contenders = (nextLot.bidders || [])
    .filter((b) => b.maxBid >= bid + nextLot.minStep)
    .sort((a, b) => b.maxBid - a.maxBid);

  if (contenders.length > 0) {
    const rival = contenders[0];
    const npcBid = Math.min(rival.maxBid, bid + nextLot.minStep);
    const rivalLabel = `${rival.name}（${rival.sect}）`;
    nextLot.currentBid = npcBid;
    nextLot.highestBidder = rivalLabel;
    nextLot.history.push({ bidder: rivalLabel, amount: npcBid, turn });

    const nextGameState = { ...gameState, marketState: nextMarket };
    return {
      ok: true,
      won: false,
      currentBid: npcBid,
      outbidBy: rival,
      message: `${rivalLabel}紧随举牌，将「${nextLot.name}」叫价推至${npcBid}灵石`,
      gameState: nextGameState
    };
  }

  // 压过所有竞争者，玩家落槌成交
  nextLot.status = 'sold';
  nextLot.soldPrice = bid;
  nextLot.winner = '主角';

  const dossier = sanitizePlayerDossier(gameState.playerDossier, getDossierOptions(gameState));
  const nextDossier = addPayloadToDossier(dossier, nextLot.entryType, nextLot.payload, 1, turn);
  const exposedWealth = bid >= 80 && !hasConcealmentGear(dossier);
  const eventText = exposedWealth
    ? `在${auction.venueName}以${bid}灵石拍得「${nextLot.name}」（拍场显财，散场恐引宵小窥伺）`
    : `在${auction.venueName}以${bid}灵石拍得「${nextLot.name}」`;
  nextMarket.pendingMarketEvents = appendMarketEvent(nextMarket.pendingMarketEvents, eventText);

  const nextGameState = {
    ...gameState,
    playerAttributes: {
      ...(gameState.playerAttributes || {}),
      silver: silver - bid
    },
    playerDossier: nextDossier,
    marketState: nextMarket
  };

  return {
    ok: true,
    won: true,
    soldPrice: bid,
    exposedWealth,
    message: eventText,
    gameState: nextGameState
  };
}

export function passAuctionLot(gameState, { lotId } = {}) {
  if (!isMarketEnabledStory(null, gameState)) {
    return { ok: false, reason: '当前剧本未启用拍卖会', gameState };
  }
  const marketState = sanitizeMarketState(gameState.marketState, gameState);
  const auction = marketState.auction;
  if (!auction || auction.phase !== 'open') {
    return { ok: false, reason: '拍卖会当前未处于开拍期', gameState };
  }
  const currentNodeId = resolveCurrentNodeId(gameState);
  if (currentNodeId !== auction.venueNodeId) {
    const venueErr = `须亲临${auction.venueName}现场方可操作拍品`;
    return { ok: false, reason: venueErr, error: venueErr, gameState };
  }
  const lotIdx = auction.lots.findIndex((l) => l.lotId === lotId);
  if (lotIdx === -1) return { ok: false, reason: '未找到该拍品', gameState };
  const lot = auction.lots[lotIdx];
  if (lot.status !== 'pending') return { ok: false, reason: '该拍品已结拍', gameState };

  const nextMarket = cloneObj(marketState);
  const nextLot = nextMarket.auction.lots[lotIdx];

  // 玩家寄拍品在开拍期主动落槌结算
  if (nextLot.isPlayerConsigned) {
    const storyId = gameState?.storyId || 'fanren_xiuxian';
    const { grossPrice, commission, netPayout } = calcConsignmentPayout(nextLot, storyId, auction.cycle);
    nextLot.status = 'sold';
    nextLot.soldPrice = grossPrice;
    nextLot.winner = '场内散修';
    const silver = toPosInt(gameState.playerAttributes?.silver, 0);
    const eventText = `寄拍品「${nextLot.name}」当场以${grossPrice}灵石落槌，扣佣${commission}后实得${netPayout}灵石`;
    nextMarket.pendingMarketEvents = appendMarketEvent(nextMarket.pendingMarketEvents, eventText);
    return {
      ok: true,
      settled: 'consigned_sold',
      netPayout,
      message: eventText,
      gameState: {
        ...gameState,
        playerAttributes: { ...(gameState.playerAttributes || {}), silver: silver + netPayout },
        marketState: nextMarket
      }
    };
  }

  const sortedBidders = (nextLot.bidders || []).slice().sort((a, b) => b.maxBid - a.maxBid);
  const floor = Math.max(nextLot.startingPrice, nextLot.currentBid || 0);
  if (sortedBidders.length > 0 && sortedBidders[0].maxBid >= floor) {
    const top = sortedBidders[0];
    const secondMax = sortedBidders[1]?.maxBid || nextLot.startingPrice;
    const finalPrice = Math.max(floor, Math.min(top.maxBid, secondMax + nextLot.minStep));
    nextLot.status = 'sold';
    nextLot.soldPrice = finalPrice;
    nextLot.winner = `${top.name}（${top.sect}）`;
    const msg = `放弃竞拍，「${nextLot.name}」由${nextLot.winner}以${finalPrice}灵石拍走`;
    return { ok: true, settled: 'sold', winner: nextLot.winner, soldPrice: finalPrice, message: msg, gameState: { ...gameState, marketState: nextMarket } };
  }

  nextLot.status = 'passed';
  const msg = `「${nextLot.name}」无人应价，宣告流拍`;
  return { ok: true, settled: 'passed', message: msg, gameState: { ...gameState, marketState: nextMarket } };
}

export function consignAuctionLot(gameState, { assetType, assetId } = {}) {
  if (!isMarketEnabledStory(null, gameState)) {
    return { ok: false, reason: '当前剧本未启用拍卖会', gameState };
  }
  const marketState = sanitizeMarketState(gameState.marketState, gameState);
  const auction = marketState.auction;
  if (!auction || auction.phase !== 'preview') {
    return { ok: false, reason: '仅在拍卖会预展期受理寄拍登记', gameState };
  }
  const consignedCount = auction.lots.filter((l) => l.isPlayerConsigned).length;
  if (consignedCount >= MAX_CONSIGN_PER_CYCLE) {
    return { ok: false, reason: `每期拍卖会最多寄拍 ${MAX_CONSIGN_PER_CYCLE} 件拍品`, gameState };
  }

  const dossier = sanitizePlayerDossier(gameState.playerDossier, getDossierOptions(gameState));
  const found = findBagAsset(dossier, assetType, assetId);
  if (!found) {
    if (isGearEquipped(dossier, assetId)) {
      return { ok: false, reason: '已御使法器不可直接寄拍，请先收回储物袋', gameState };
    }
    return { ok: false, reason: '储物袋中未找到可寄拍的物品或法器', gameState };
  }
  if (hasOwnerMark(found.asset)) {
    return { ok: false, reason: '拍卖行拒收带原主神识印记的战利品', gameState };
  }

  const basePrice = Math.max(1, Number(found.asset.basePrice) || estimateItemPrice(found.asset).mid);
  if (basePrice < MIN_CONSIGN_VALUE) {
    return { ok: false, reason: `寄拍品估价须不低于 ${MIN_CONSIGN_VALUE} 下品灵石（当前约 ${basePrice}）`, gameState };
  }

  const nextDossier = cloneObj(dossier);
  const payload = cloneObj(found.asset);
  if (found.kind === 'gear') {
    nextDossier.bag.gears.splice(found.idx, 1);
  } else {
    payload.qty = 1;
    const remain = Math.max(1, toPosInt(found.asset.qty, 1)) - 1;
    if (remain <= 0) nextDossier.bag.items.splice(found.idx, 1);
    else nextDossier.bag.items[found.idx].qty = remain;
  }

  const nextMarket = cloneObj(marketState);
  const lotId = `lot_consign_c${auction.cycle}_${consignedCount + 1}_${payload.id}`;
  nextMarket.auction.lots.push({
    lotId,
    itemId: payload.id,
    name: payload.name,
    entryType: found.kind,
    category: found.kind === 'gear' ? 'gear' : (payload.category || 'curio'),
    subType: payload.subType || payload.slot || 'curio',
    tier: payload.tier || payload.quality || '寄拍品',
    basePrice,
    startingPrice: basePrice,
    minStep: Math.max(5, Math.round(basePrice * 0.1)),
    currentBid: 0,
    highestBidder: null,
    bidders: [],
    status: 'pending',
    isPlayerConsigned: true,
    soldPrice: 0,
    winner: null,
    summary: payload.summary || '',
    effectHint: payload.effectHint || '玩家寄拍品，成交后扣一成佣金发还灵石',
    payload,
    history: []
  });

  const eventText = `将「${payload.name}」寄拍于${auction.venueName}（起拍${basePrice}灵石）`;
  nextMarket.pendingMarketEvents = appendMarketEvent(nextMarket.pendingMarketEvents, eventText);

  return {
    ok: true,
    lotId,
    basePrice,
    message: eventText,
    gameState: {
      ...gameState,
      playerDossier: nextDossier,
      marketState: nextMarket
    }
  };
}

export function claimAuctionPayout(gameState) {
  if (!isMarketEnabledStory(null, gameState)) {
    return { ok: false, amount: 0, reason: '当前剧本未启用拍卖会', gameState };
  }
  const marketState = sanitizeMarketState(gameState.marketState, gameState);
  const amount = toPosInt(marketState.pendingPayoutSilver, 0);
  if (amount <= 0) {
    return { ok: false, amount: 0, reason: '当前无待领寄拍款项', gameState };
  }
  const nextMarket = cloneObj(marketState);
  nextMarket.pendingPayoutSilver = 0;
  const silver = toPosInt(gameState.playerAttributes?.silver, 0);
  return {
    ok: true,
    amount,
    message: `已领取寄拍净款 ${amount} 下品灵石`,
    gameState: {
      ...gameState,
      playerAttributes: { ...(gameState.playerAttributes || {}), silver: silver + amount },
      marketState: nextMarket
    }
  };
}

// ============================================================================
// Director Prompt 紧凑摘要与事件消费
// ============================================================================
export function formatMarketPromptBlock(gameState) {
  if (!isMarketEnabledStory(null, gameState)) return '';
  const marketState = sanitizeMarketState(gameState.marketState, gameState);
  if (!marketState) return '';

  const nodeId = resolveCurrentNodeId(gameState);
  const { localShops, auction } = getNodeMarkets(marketState, nodeId, gameState);
  const lines = [];

  if (localShops.length > 0) {
    const shopSummaries = localShops.slice(0, 4).map((shop) => {
      const picks = [...shop.rotations, ...shop.staples]
        .filter((l) => l.stock > 0)
        .slice(0, 2)
        .map((l) => `${l.name}(${l.price}灵石${l.tag ? `·${l.tag}` : ''})`)
        .join('、');
      return `${shop.name}：${picks || '货架暂空'}`;
    });
    lines.push(`【当前据点坊市】${shopSummaries.join('；')}`);
  } else {
    lines.push('【当前据点坊市】此地无常设坊市铺面，须返青松坊市/枯藤坞/盐津口交易。');
  }

  if (auction) {
    const lotNames = auction.lots.slice(0, 3).map((l) => l.name).join('、');
    const phaseDesc = auction.phase === 'open'
      ? `正在开拍（余${auction.turnsUntilClose}回合落幕）`
      : `预展中（${auction.turnsUntilOpen}回合后开拍）`;
    lines.push(`【拍卖会】${auction.venueName}${phaseDesc}，拍品含：${lotNames}。`);
  }

  if (Array.isArray(marketState.pendingMarketEvents) && marketState.pendingMarketEvents.length > 0) {
    lines.push(`【近期交易】${marketState.pendingMarketEvents.slice(-3).join('；')}。`);
  }

  lines.push('【坊市约束】严格依上述在售清单与灵石标价叙事，严禁凭空编造货架外稀缺法宝或无视库存乱报价。');

  const text = lines.join('\n');
  return text.length > 450 ? `${text.slice(0, 447)}...` : text;
}

export function consumePendingMarketEvents(marketState) {
  if (!marketState || typeof marketState !== 'object') return marketState;
  return {
    ...marketState,
    pendingMarketEvents: []
  };
}
