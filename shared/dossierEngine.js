/**
 * 零依赖同构《九阴残卷》账本引擎与正文去出戏净化模块（服务端/前端共享契约）
 */

export const LAYER_LABELS = ['一重', '二重', '三重', '四重', '五重', '六重', '七重', '八重', '九重'];
export const BRACKET_LAYER_RE = /[（(]\s*第?\s*(?:\d+|[一二三四五六七八九十]+)\s*[层重阶]\s*[)）]/g;
export const MECHANIC_LEAK_RE = /【\s*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极)(?:[·\-\s]*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极|属性|相性|克制|加成|相生|相克))*\s*】|(?:使出|施展|打出|切换|转为|祭出|催动|变招为)(?:了)?(?:一记|一式|一招)?(?:(?:阳刚|阴柔|太极)[·\-\s]*)?(?:实招|虚招|架招|怒招)|(?:实招|虚招|架招|怒招)|(?:阳刚|阴柔|太极)(?:属性|相性)(?:克制|加成|相生|相克)?|[（(]\s*第?\s*(?:\d+|[一二三四五六七八九十]+)\s*[层重阶]\s*[)）]/g;

export const L0_L1_BLACKLIST_RE = /灵气|灵力|灵脉|灵石|筑基|炼气|金丹|元婴|化神|渡劫|飞升|法宝|飞剑|雷劫|洞天福地|灵根|叮|宿主|系统面板|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|元宝|钻石|点券|魔力|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|传世|走火入魔|石桥镇|六合行会|天工匠门|芦洲|漕帮|发条木甲|山魈|胶妖|箱魅/;
export const XIANXIA_BLACKLIST_RE = /系统|叮|宿主|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|元宝|钻石|点券|魔力|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|石桥镇|六合行会|天工匠门|芦洲|漕帮|发条木甲|山魈|胶妖|箱魅/;

const MOVE_SLOTS = ['real', 'feint', 'parry', 'rage'];
const MOVE_SLOT_CAPS = { real: 4, feint: 2, parry: 2, rage: 2 };
const VALID_WEAPONS = new Set(['拳脚', '剑法', '刀法', '棍棒', '奇门', '暗器']);
const XIANXIA_WEAPONS = new Set(['拳脚', '剑法', '刀法', '棍棒', '奇门', '暗器', '飞剑', '法器', '剑阵', '印玺', '法宝', '符箓', '阵盘']);
const VALID_ATTRS = new Set(['yang', 'yin', 'taiji']);
const VALID_EQUIP_SLOTS = new Set(['weapon', 'armor', 'accessory']);
const VALID_ITEM_CATEGORIES = new Set(['consumable', 'manual', 'curio']);
const ITEM_CATEGORY_ALIAS = { pill: 'consumable', elixir: 'consumable', talisman: 'consumable', formation: 'curio', material: 'curio', jade_slip: 'manual', 丹药: 'consumable', 符箓: 'consumable', 玉简: 'manual', 功法: 'manual', 秘籍: 'manual', 阵盘: 'curio', 灵材: 'curio', 灵草: 'curio', 奇物: 'curio' };
const MANUAL_ITEM_NAME_RE = /玉简|残图|地图|竹片|丹方|器谱|符谱|功法|秘籍|心法|剑诀|手札|秘录|卷轴|残卷|书册|典籍/;
const CURIO_ITEM_NAME_RE = /储物袋|储物戒|灵纸|朱砂|灵草|灵药|妖丹|灵矿|精金|玄铁|矿石|令牌|信符|玉佩|阵盘|阵旗|香囊|残片|碎片|兽皮|鳞片|紫猴花|青叶草|凝露花|寒铁/;

export function inferFallbackItemCategory(name) {
  const s = typeof name === 'string' ? name.trim() : '';
  if (!s) return 'consumable';
  if (MANUAL_ITEM_NAME_RE.test(s)) return 'manual';
  if (CURIO_ITEM_NAME_RE.test(s)) return 'curio';
  return 'consumable';
}
const VALID_ITEM_USE_MODES = new Set(['instant', 'combat_buff', 'study', 'curio']);
const VALID_BUFF_ACTIONS = new Set(['conflict', 'stealth', 'craft', 'explore', 'social', 'breakthrough', 'all']);
const VALID_SECT_STATUS = new Set(['free', 'active', 'graduated', 'traitor']);
export const VALID_GEAR_TRAITS = ['易损', '利刃', '破甲', '轻灵', '断金', '淬毒', '隐匿', '固本'];
const VALID_GEAR_TRAIT_SET = new Set(VALID_GEAR_TRAITS);
const XIANXIA_GEAR_TRAIT_SET = new Set([...VALID_GEAR_TRAITS, '聚灵', '辟毒', '敛息', '护体', '镇魂', '御风', '温养', '破盾', '反震', '瞬步', '藏拙', '威能有限']);
const TIER_1_BOUNDS = { weapon: { atk: [2, 6], rollMod: [0, 0] }, armor: { def: [1, 4], maxHpBonus: [0, 10], stealthMod: [-1, 1] }, accessory: { statMax: 5, notorietyRange: [0, 0], maxCount: 2 } };
const TIER_2_BOUNDS = { weapon: { atk: [7, 14], rollMod: [0, 1] }, armor: { def: [5, 10], maxHpBonus: [10, 25], stealthMod: [-1, 1] }, accessory: { statMax: 12, notorietyRange: [-5, 5], maxCount: 2 } };
const TIER_3_BOUNDS = { weapon: { atk: [15, 26], rollMod: [1, 2] }, armor: { def: [11, 18], maxHpBonus: [25, 50], stealthMod: [-1, 2] }, accessory: { statMax: 25, notorietyRange: [-10, 10], maxCount: 2 } };
const TIER_4_BOUNDS = { weapon: { atk: [27, 42], rollMod: [2, 2] }, armor: { def: [19, 28], maxHpBonus: [50, 90], stealthMod: [0, 2] }, accessory: { statMax: 45, notorietyRange: [-20, 20], maxCount: 2 } };
const XIANXIA_TIER_1_BOUNDS = { weapon: { atk: [2, 5], rollMod: [0, 0] }, armor: { def: [1, 3], maxHpBonus: [0, 10], stealthMod: [-1, 1] }, accessory: { statMax: 5, notorietyRange: [0, 0], maxCount: 2 } };
const XIANXIA_TIER_1_5_BOUNDS = { weapon: { atk: [6, 10], rollMod: [0, 1] }, armor: { def: [4, 7], maxHpBonus: [12, 22], stealthMod: [-1, 1] }, accessory: { statMax: 9, notorietyRange: [-2, 2], maxCount: 2 } };
const XIANXIA_TIER_2_BOUNDS = { weapon: { atk: [11, 16], rollMod: [1, 1] }, armor: { def: [8, 12], maxHpBonus: [24, 38], stealthMod: [-1, 1] }, accessory: { statMax: 14, notorietyRange: [-5, 5], maxCount: 2 } };
const XIANXIA_TIER_3_BOUNDS = { weapon: { atk: [17, 26], rollMod: [1, 2] }, armor: { def: [13, 18], maxHpBonus: [40, 60], stealthMod: [-1, 2] }, accessory: { statMax: 25, notorietyRange: [-10, 10], maxCount: 2 } };
const XIANXIA_TIER_4_BOUNDS = { weapon: { atk: [27, 42], rollMod: [2, 2] }, armor: { def: [19, 28], maxHpBonus: [65, 95], stealthMod: [0, 2] }, accessory: { statMax: 45, notorietyRange: [-20, 20], maxCount: 2 } };
export const GEAR_TIER_BOUNDS = {
  凡品: TIER_1_BOUNDS,
  良品: TIER_2_BOUNDS,
  百炼: TIER_3_BOUNDS,
  奇珍: TIER_4_BOUNDS,
  下品法器: XIANXIA_TIER_1_BOUNDS,
  中品法器: XIANXIA_TIER_1_5_BOUNDS,
  上品法器: XIANXIA_TIER_2_BOUNDS,
  符宝: XIANXIA_TIER_3_BOUNDS,
  法宝: XIANXIA_TIER_4_BOUNDS
};
const TIER_ALIAS = { 寻常: '凡品', 精良: '良品', 传世: '奇珍' };
const XIANXIA_TIER_ALIAS = { 顶阶法器: '上品法器', 伪法宝: '符宝', 本命法宝: '法宝', 上古奇宝: '法宝', 寻常: '凡品', 精良: '良品', 传世: '奇珍' };
const XIANXIA_TIER_SET = new Set(['下品法器', '中品法器', '上品法器', '符宝', '法宝']);
const TIER_RANK = { 凡品: 1, 下品法器: 1, 中品法器: 1.5, 良品: 2, 上品法器: 2, 百炼: 3, 符宝: 3, 奇珍: 4, 法宝: 4 };
export const VALID_ITEM_QUALITIES = new Set(['下品', '中品', '上品', '极品']);
const ITEM_QUALITY_RANK = { '': 0, 下品: 0, 中品: 1, 上品: 2, 极品: 3 };
const ITEM_QUALITY_ID_SUFFIX = { 中品: 'mid', 上品: 'high', 极品: 'supreme' };
const ACCESSORY_STAT_KEYS = ['neiliBonus', 'compBonus', 'karmaBonus', 'notorietyMod'];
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
    .replace(/【\s*(?:上签|中签|下签)(?:[·\-\s][^】]{0,12})?\s*】(?:的)?/g, '')
    .replace(/[（(]\s*(?:上签|中签|下签)(?:[·\-\s][^）)]{0,12})?\s*[）)]/g, '')
    .replace(new RegExp(BRACKET_LAYER_RE.source, 'g'), '')
    .replace(/[（(]\s*[)）]/g, '')
    .replace(/\s*·\s*$/g, '').replace(/^\s*·\s*/g, '').replace(/\s*·\s*·\s*/g, '·')
    .replace(/\s+/g, ' ').trim();
}

export function normalizeName(name) {
  return stripLayerSuffix(name).replace(/[\s·•・\-_'"「」『』“”‘’《》【】()（）]/g, '').trim();
}

function stripBracketQualifier(name) {
  if (typeof name !== 'string') return '';
  return name.replace(/[（(][^()（）]*[)）]/g, '').trim();
}

const GEAR_QUALITY_BRACKET_RE = /(?:（[^（）]*(?:锋锐|修缮|重铸|淬火|精制|强化|上品|中品|下品|极品|改良|加强|升级|进阶|附魔|开锋|修复|温养|祭炼|自制)[^（）]*）|\([^()]*(?:锋锐|修缮|重铸|淬火|精制|强化|上品|中品|下品|极品|改良|加强|升级|进阶|附魔|开锋|修复|温养|祭炼|自制)[^()]*\))\s*$/;

function stripGearBracketSuffix(name) {
  if (typeof name !== 'string') return '';
  let cur = name.trim();
  const suffixRe = /(?:（[^（）]{1,10}）|\([^()]{1,10}\))\s*$/;
  while (suffixRe.test(cur)) {
    cur = cur.replace(suffixRe, '').trim();
  }
  return cur || name.trim();
}

function computeGearPowerScore(stats) {
  if (!stats || typeof stats !== 'object') return 0;
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return (
    n(stats.atk) * 3
    + n(stats.def) * 3
    + n(stats.rollMod) * 8
    + n(stats.stealthMod) * 6
    + n(stats.maxHpBonus) * 0.5
    + n(stats.neiliBonus) * 2
    + n(stats.compBonus) * 2
  );
}

function findEntryIndexByIdOrName(list, rawId, rawName, stripFn) {
  if (!Array.isArray(list) || list.length === 0) return -1;
  if (rawId) {
    const byId = list.findIndex((entry) => entry && entry.id === rawId);
    if (byId !== -1) return byId;
  }
  const norm = normalizeName(rawName);
  if (!norm) return -1;
  const exact = list.findIndex((entry) => entry && normalizeName(entry.name) === norm);
  if (exact !== -1) return exact;
  if (typeof stripFn === 'function') {
    const baseNorm = normalizeName(stripFn(rawName));
    if (baseNorm) {
      const baseMatches = [];
      list.forEach((entry, idx) => {
        if (!entry) return;
        if (normalizeName(stripFn(entry.name)) === baseNorm) baseMatches.push(idx);
      });
      if (baseMatches.length === 1) return baseMatches[0];
    }
  }
  return -1;
}

function findConsumeItemIndex(items, c) {
  if (!Array.isArray(items) || items.length === 0 || !c || typeof c !== 'object') return -1;
  if (c.id) {
    const byId = items.findIndex((i) => i && i.id === c.id);
    if (byId !== -1) return byId;
  }
  const rawName = typeof c.name === 'string' ? c.name.trim() : '';
  const targetQuality = typeof c.quality === 'string' && VALID_ITEM_QUALITIES.has(c.quality.trim())
    ? c.quality.trim()
    : null;
  const pickBestIndex = (indices) => {
    if (indices.length === 0) return -1;
    if (targetQuality) {
      const qHit = indices.find((idx) => items[idx]?.quality === targetQuality);
      if (qHit !== undefined) return qHit;
    }
    return indices.slice().sort((a, b) => (ITEM_QUALITY_RANK[items[a]?.quality || ''] ?? 0) - (ITEM_QUALITY_RANK[items[b]?.quality || ''] ?? 0))[0];
  };
  const norm = normalizeName(rawName);
  if (norm) {
    const exactMatches = [];
    items.forEach((i, itemIdx) => {
      if (i && normalizeName(i.name) === norm) exactMatches.push(itemIdx);
    });
    if (exactMatches.length > 0) return pickBestIndex(exactMatches);
  }
  // 兜底 1：去掉括号修饰后缀（如「神行符（自制上品）」→「神行符」）后按唯一基础名匹配
  const baseNorm = normalizeName(stripBracketQualifier(rawName));
  if (baseNorm) {
    const baseMatches = [];
    const baseNames = new Set();
    items.forEach((i, itemIdx) => {
      if (!i) return;
      const itemBaseNorm = normalizeName(stripBracketQualifier(i.name));
      if (itemBaseNorm === baseNorm) {
        baseMatches.push(itemIdx);
        baseNames.add(normalizeName(i.name));
      }
    });
    if (baseMatches.length === 1 || (baseMatches.length > 1 && baseNames.size === 1)) {
      return pickBestIndex(baseMatches);
    }
  }
  // 兜底 2：子串包含且唯一命中（避免多义误扣）
  if (norm.length >= 2) {
    const subMatches = [];
    items.forEach((i, itemIdx) => {
      if (!i) return;
      const itemNorm = normalizeName(i.name);
      if (itemNorm.includes(norm) || (baseNorm && baseNorm.length >= 2 && itemNorm.includes(baseNorm))) {
        subMatches.push(itemIdx);
      }
    });
    if (subMatches.length === 1) return subMatches[0];
  }
  return -1;
}

function findRemoveGearIndex(gears, target) {
  if (!Array.isArray(gears) || gears.length === 0 || !target) return -1;
  const isStr = typeof target === 'string';
  if (!isStr && typeof target !== 'object') return -1;
  const rawId = isStr ? target.trim() : (typeof target.id === 'string' ? target.id.trim() : '');
  const rawName = isStr ? target.trim() : (typeof target.name === 'string' ? target.name.trim() : '');
  return findEntryIndexByIdOrName(gears, rawId, rawName, stripGearBracketSuffix);
}

export function discardDossierItem(dossier, itemId, qty = 'all', options = {}) {
  const next = sanitizePlayerDossier(dossier, options);
  if (!itemId) return { ok: false, reason: '缺少物品标识', nextDossier: next };
  const idx = next.bag.items.findIndex((i) => i && (i.id === itemId || i.name === itemId));
  if (idx === -1) return { ok: false, reason: '储物袋中未找到该物品', nextDossier: next };
  const target = next.bag.items[idx];
  const removedName = target.name;
  if (qty === 'all' || qty === Infinity) {
    next.bag.items.splice(idx, 1);
  } else {
    const dec = Math.max(1, Math.round(Number(qty) || 1));
    target.qty = (Number(target.qty) || 1) - dec;
    if (target.qty <= 0) next.bag.items.splice(idx, 1);
  }
  return { ok: true, removedName, nextDossier: next };
}

export function isXianxiaContext(options = {}) {
  if (!options || typeof options !== 'object') return false;
  const storyId = options.storyId || options.story?.id || options.gameState?.storyId;
  const genre = options.genre || options.story?.genre || options.gameState?.genre;
  return storyId === 'fanren_xiuxian' || genre === 'xianxia';
}

export function hasBlacklistedTerm(...args) {
  let options = {};
  let texts = args;
  const last = args[args.length - 1];
  if (last && typeof last === 'object' && !Array.isArray(last)) {
    options = last;
    texts = args.slice(0, -1);
  }
  if (texts.length === 1 && Array.isArray(texts[0])) texts = texts[0];
  const re = isXianxiaContext(options) ? XIANXIA_BLACKLIST_RE : L0_L1_BLACKLIST_RE;
  return texts.some((t) => typeof t === 'string' && t.length > 0 && re.test(t));
}

export const XIANXIA_CRAFT_KEYS = ['alchemy', 'forging', 'talisman', 'formation'];
export const XIANXIA_CRAFT_MAX = 300;
export const XIANXIA_CRAFT_DEFAULT = 5;
export const XIANXIA_CRAFT_META = {
  alchemy: { key: 'alchemy', name: '丹道', shortName: '炼丹', hint: '开炉炼丹、灵草提纯与丹毒控制' },
  forging: { key: 'forging', name: '器道', shortName: '炼器', hint: '法器锻造、祭炼修补与抹印' },
  talisman: { key: 'talisman', name: '符箓', shortName: '画符', hint: '灵纸制符、朱砂勾纹与符宝临摹' },
  formation: { key: 'formation', name: '阵法', shortName: '阵法', hint: '阵盘布设、禁制推演与破阵' }
};
const XIANXIA_CRAFT_TIERS = [
  { min: 180, max: 300, label: '宗师', rollMod: 2, nextMin: null },
  { min: 100, max: 179, label: '精通', rollMod: 2, nextMin: 180 },
  { min: 45, max: 99, label: '熟练', rollMod: 1, nextMin: 100 },
  { min: 15, max: 44, label: '入门', rollMod: 1, nextMin: 45 },
  { min: 0, max: 14, label: '初窥', rollMod: 0, nextMin: 15 }
];
const XIANXIA_CRAFT_PATTERNS = [
  { key: 'alchemy', pattern: /炼丹|开炉|丹炉|配药|丹药|药草|灵草|提纯|凝露|回气散|黄龙丹|聚灵丹|清灵|炼制.*丹|熬药/ },
  { key: 'forging', pattern: /炼器|锻造|铸剑|磨刀|修补法器|祭炼|法器|器胚|淬火|抹印|重铸|玄铁|炼制.*剑|炼制.*器/ },
  { key: 'talisman', pattern: /画符|制符|符箓|灵纸|朱砂|灵纹|护盾符|神行符|火弹符|破禁符|敛息符|传音符|符宝/ },
  { key: 'formation', pattern: /布阵|破阵|阵法|阵盘|阵旗|禁制|聚灵阵|阵纹|护院阵|困阵|推演.*阵/ }
];

export function createDefaultXianxiaCrafts() {
  return {
    alchemy: XIANXIA_CRAFT_DEFAULT,
    forging: XIANXIA_CRAFT_DEFAULT,
    talisman: XIANXIA_CRAFT_DEFAULT,
    formation: XIANXIA_CRAFT_DEFAULT
  };
}

export function getCraftTierInfo(value) {
  const n = clamp(Math.round(Number(value) || 0), 0, XIANXIA_CRAFT_MAX);
  const tier = XIANXIA_CRAFT_TIERS.find((t) => n >= t.min) || XIANXIA_CRAFT_TIERS[XIANXIA_CRAFT_TIERS.length - 1];
  return { value: n, label: tier.label, rollMod: tier.rollMod, nextMin: tier.nextMin, max: XIANXIA_CRAFT_MAX };
}

export function detectXianxiaCraftKey(text) {
  const s = typeof text === 'string' ? text.trim() : '';
  if (!s) return null;
  for (const item of XIANXIA_CRAFT_PATTERNS) {
    if (item.pattern.test(s)) return item.key;
  }
  return null;
}

export function sanitizeXianxiaCrafts(rawCrafts) {
  const base = createDefaultXianxiaCrafts();
  if (!rawCrafts || typeof rawCrafts !== 'object' || Array.isArray(rawCrafts)) return base;
  for (const k of XIANXIA_CRAFT_KEYS) {
    if (rawCrafts[k] !== undefined && Number.isFinite(Number(rawCrafts[k]))) {
      base[k] = clamp(Math.round(Number(rawCrafts[k])), 0, XIANXIA_CRAFT_MAX);
    }
  }
  return base;
}

export const XIANXIA_REALM_TIERS = [
  { min: 5000, stage: 'yuanying', majorLabel: '元婴期', label: '元婴大圆满', nextMin: null, nextLabel: null, lifespanCap: 1000 },
  { min: 3500, stage: 'yuanying', majorLabel: '元婴期', label: '元婴后期', nextMin: 5000, nextLabel: '元婴大圆满', lifespanCap: 1000 },
  { min: 2000, stage: 'yuanying', majorLabel: '元婴期', label: '元婴中期', nextMin: 3500, nextLabel: '元婴后期', lifespanCap: 1000 },
  { min: 1000, stage: 'yuanying', majorLabel: '元婴期', label: '元婴初期', nextMin: 2000, nextLabel: '元婴中期', lifespanCap: 1000 },
  { min: 950, stage: 'jiedan', majorLabel: '结丹期', label: '结丹大圆满', nextMin: 1000, nextLabel: '元婴初期', lifespanCap: 500 },
  { min: 750, stage: 'jiedan', majorLabel: '结丹期', label: '结丹后期', nextMin: 950, nextLabel: '结丹大圆满', lifespanCap: 500 },
  { min: 500, stage: 'jiedan', majorLabel: '结丹期', label: '结丹中期', nextMin: 750, nextLabel: '结丹后期', lifespanCap: 500 },
  { min: 300, stage: 'jiedan', majorLabel: '结丹期', label: '结丹初期', nextMin: 500, nextLabel: '结丹中期', lifespanCap: 500 },
  { min: 280, stage: 'zhuji', majorLabel: '筑基期', label: '筑基大圆满', nextMin: 300, nextLabel: '结丹初期', lifespanCap: 220 },
  { min: 240, stage: 'zhuji', majorLabel: '筑基期', label: '筑基后期', nextMin: 280, nextLabel: '筑基大圆满', lifespanCap: 220 },
  { min: 170, stage: 'zhuji', majorLabel: '筑基期', label: '筑基中期', nextMin: 240, nextLabel: '筑基后期', lifespanCap: 220 },
  { min: 100, stage: 'zhuji', majorLabel: '筑基期', label: '筑基初期', nextMin: 170, nextLabel: '筑基中期', lifespanCap: 220 },
  { min: 90, stage: 'lianqi', majorLabel: '炼气期', label: '炼气大圆满', nextMin: 100, nextLabel: '筑基初期', lifespanCap: 110 },
  { min: 65, stage: 'lianqi', majorLabel: '炼气期', label: '炼气后期', nextMin: 90, nextLabel: '炼气大圆满', lifespanCap: 110 },
  { min: 33, stage: 'lianqi', majorLabel: '炼气期', label: '炼气中期', nextMin: 65, nextLabel: '炼气后期', lifespanCap: 110 },
  { min: 0, stage: 'lianqi', majorLabel: '炼气期', label: '炼气初期', nextMin: 33, nextLabel: '炼气中期', lifespanCap: 110 }
];

export const XIANXIA_BLUEPRINT_KIND_LABELS = { alchemy: '丹方', formation: '阵法', forging: '器谱', talisman: '符录' };
const VALID_BLUEPRINT_KINDS = new Set(Object.keys(XIANXIA_BLUEPRINT_KIND_LABELS));
const BLUEPRINT_MANUAL_NAME_RE = /丹方|阵诀|阵图|阵法|器谱|符录|残方/;

function inferBlueprintKind(name, summary = '') {
  const s = `${name || ''} ${summary || ''}`;
  if (/丹方|药方|散方|炼丹/.test(s)) return 'alchemy';
  if (/阵诀|阵图|阵法|阵盘|布阵/.test(s)) return 'formation';
  if (/器谱|炼器|锻造|铸剑/.test(s)) return 'forging';
  if (/符录|符箓|画符|符经/.test(s)) return 'talisman';
  return /阵/.test(s) ? 'formation' : 'alchemy';
}

function sanitizeBlueprintEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = stripLayerSuffix(raw.name || '');
  const norm = normalizeName(name);
  if (!name || !norm) return null;
  const summary = stripLayerSuffix(raw.summary || '');
  const kind = VALID_BLUEPRINT_KINDS.has(raw.kind) ? raw.kind : inferBlueprintKind(name, summary);
  const id = (typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim() : `bp_${norm}`;
  return { id, name, kind, summary };
}

export function getXianxiaMajorBreakthroughCap(neili) {
  const n = Number(neili) || 0;
  if (n < 100) return 99;
  if (n < 300) return 299;
  if (n < 1000) return 999;
  return Infinity;
}

export function getXianxiaRealmInfo(neili) {
  const n = Math.max(0, Math.round(Number(neili) || 0));
  const tier = XIANXIA_REALM_TIERS.find((t) => n >= t.min) || XIANXIA_REALM_TIERS[XIANXIA_REALM_TIERS.length - 1];
  return {
    neili: n,
    stage: tier.stage,
    majorLabel: tier.majorLabel,
    label: tier.label,
    min: tier.min,
    nextMin: tier.nextMin,
    nextLabel: tier.nextLabel,
    lifespanCap: tier.lifespanCap
  };
}

export function createEmptyPlayerDossier() {
  return {
    martialArts: [],
    neigong: { activeId: null, learned: [] },
    equipment: { weapon: null, armor: null, accessory: null },
    bag: { gears: [], items: [] },
    sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'free', formerSects: [] }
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

function sanitizeNeigongPassiveStats(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const k of ['atk', 'def', 'maxHpBonus', 'spiritBonus', 'lifespanBonus']) {
    if (raw[k] !== undefined && raw[k] !== null && Number.isFinite(Number(raw[k]))) {
      out[k] = Math.round(Number(raw[k]));
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

function sanitizeNeigongRollBonus(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const mod = Number(raw.mod);
  if (!Number.isFinite(mod) || mod === 0) return null;
  const scopes = Array.isArray(raw.scopes)
    ? [...new Set(raw.scopes.filter((s) => typeof s === 'string' && s.trim()))]
    : [];
  return { mod: Math.round(mod), scopes };
}

function sanitizeNeigongMeditateSideEffect(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const k of ['injuryDelta', 'karmaDelta', 'lingliBonus']) {
    if (raw[k] !== undefined && raw[k] !== null && Number.isFinite(Number(raw[k]))) {
      out[k] = Math.round(Number(raw[k]));
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

function sanitizeNeigongRequirements(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  for (const k of ['minNeili', 'minKarma', 'minComp']) {
    if (raw[k] !== undefined && raw[k] !== null && Number.isFinite(Number(raw[k]))) {
      out[k] = Math.round(Number(raw[k]));
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

function buildMartialEntry(raw, comp = null, options = {}) {
  const xianxia = isXianxiaContext(options);
  const weaponSet = xianxia ? XIANXIA_WEAPONS : VALID_WEAPONS;
  const name = stripLayerSuffix(comp?.name || raw?.name);
  const norm = normalizeName(name);
  if (!name || !norm) return null;
  const id = comp?.id || (typeof raw.id === 'string' && raw.id.trim()) || `ma_${norm}`;
  const entry = {
    id, name,
    sect: stripLayerSuffix(comp?.sect || raw.sect || '') || (xianxia ? '散修' : '江湖'),
    weapon: weaponSet.has(comp?.weapon || raw.weapon) ? (comp?.weapon || raw.weapon) : (xianxia ? '法器' : '拳脚'),
    attr: VALID_ATTRS.has(comp?.attr || raw.attr) ? (comp?.attr || raw.attr) : 'taiji',
    layer: clampLayer(raw.layer ?? 1),
    summary: stripLayerSuffix(raw.summary || comp?.summary || ''),
    moves: sanitizeMoves(raw.moves)
  };
  if (xianxia) {
    const el = stripLayerSuffix(String(comp?.element || raw.element || ''));
    const role = stripLayerSuffix(String(comp?.role || raw.role || ''));
    if (el) entry.element = el;
    if (role) entry.role = role;
    entry.proficiency = clamp(Math.round(Number(raw.proficiency ?? comp?.proficiency ?? 0) || 0), 0, 100);
  }
  return entry;
}

function buildNeigongEntry(raw, comp = null, options = {}) {
  const xianxia = isXianxiaContext(options);
  const name = stripLayerSuffix(comp?.name || raw?.name);
  const norm = normalizeName(name);
  if (!name || !norm) return null;
  const id = comp?.id || (typeof raw.id === 'string' && raw.id.trim()) || `ng_${norm}`;
  const entry = {
    id, name,
    sect: stripLayerSuffix(comp?.sect || raw.sect || '') || (xianxia ? '散修' : '江湖'),
    attr: VALID_ATTRS.has(comp?.attr || raw.attr) ? (comp?.attr || raw.attr) : 'taiji',
    layer: clampLayer(raw.layer ?? 1),
    summary: stripLayerSuffix(raw.summary || comp?.summary || '')
  };
  const tierNumRaw = comp?.tierNum ?? raw.tierNum;
  if (tierNumRaw !== undefined && tierNumRaw !== null && Number.isFinite(Number(tierNumRaw))) {
    entry.tierNum = clamp(Math.round(Number(tierNumRaw)), 1, 9);
  }
  const tierStr = stripLayerSuffix(String(comp?.tier || raw.tier || ''));
  if (tierStr) entry.tier = tierStr;
  const elementStr = stripLayerSuffix(String(comp?.element || raw.element || ''));
  if (elementStr) entry.element = elementStr;
  const maxNeiliRaw = comp?.maxNeili ?? raw.maxNeili;
  if (maxNeiliRaw !== undefined && maxNeiliRaw !== null && Number.isFinite(Number(maxNeiliRaw)) && Number(maxNeiliRaw) > 0) {
    entry.maxNeili = Math.round(Number(maxNeiliRaw));
  }
  const rateRaw = comp?.cultivationRate ?? raw.cultivationRate;
  if (rateRaw !== undefined && rateRaw !== null && Number.isFinite(Number(rateRaw)) && Number(rateRaw) > 0) {
    entry.cultivationRate = Number(rateRaw);
  }
  const btRaw = comp?.breakthroughMod ?? raw.breakthroughMod;
  if (btRaw !== undefined && btRaw !== null && Number.isFinite(Number(btRaw))) {
    entry.breakthroughMod = Math.round(Number(btRaw));
  }
  const passiveStats = sanitizeNeigongPassiveStats(comp?.passiveStats ?? raw.passiveStats);
  if (passiveStats) entry.passiveStats = passiveStats;
  const rollBonus = sanitizeNeigongRollBonus(comp?.rollBonus ?? raw.rollBonus);
  if (rollBonus) entry.rollBonus = rollBonus;
  const meditateSideEffect = sanitizeNeigongMeditateSideEffect(comp?.meditateSideEffect ?? raw.meditateSideEffect);
  if (meditateSideEffect) entry.meditateSideEffect = meditateSideEffect;
  const requirements = sanitizeNeigongRequirements(comp?.requirements ?? raw.requirements);
  if (requirements) entry.requirements = requirements;
  return entry;
}

function sanitizeGearStats(rawStats, rawTop = null, options = {}) {
  const xianxia = isXianxiaContext(options);
  const weaponSet = xianxia ? XIANXIA_WEAPONS : VALID_WEAPONS;
  const traitSet = xianxia ? XIANXIA_GEAR_TRAIT_SET : VALID_GEAR_TRAIT_SET;
  const src = rawStats && typeof rawStats === 'object' && !Array.isArray(rawStats) ? rawStats : {};
  const top = rawTop && typeof rawTop === 'object' && !Array.isArray(rawTop) ? rawTop : {};
  if (!((rawStats && typeof rawStats === 'object' && !Array.isArray(rawStats)) || top.weaponType !== undefined || Array.isArray(top.traits))) return null;
  const stats = {};
  const wt = src.weaponType ?? top.weaponType;
  if (typeof wt === 'string' && weaponSet.has(wt)) stats.weaponType = wt;
  for (const k of ['atk', 'rollMod', 'def', 'maxHpBonus', 'stealthMod', ...ACCESSORY_STAT_KEYS]) {
    if (src[k] !== undefined && Number.isFinite(Number(src[k]))) stats[k] = Math.round(Number(src[k]));
  }
  for (const [stdKey, aliases] of [['compBonus', ['comprehension', 'spirit']], ['neiliBonus', ['neili', 'mana']], ['maxHpBonus', ['hp']]]) {
    if (stats[stdKey] !== undefined) continue;
    const aliasVal = aliases.map((a) => src[a]).find((v) => v !== undefined && v !== null && Number.isFinite(Number(v)));
    if (aliasVal !== undefined) stats[stdKey] = Math.round(Number(aliasVal));
  }
  const rawTraits = Array.isArray(src.traits) ? src.traits : (Array.isArray(top.traits) ? top.traits : null);
  if (rawTraits) stats.traits = [...new Set(rawTraits.filter((t) => typeof t === 'string' && traitSet.has(t)))];
  return stats;
}

const GEAR_NUMERIC_STAT_KEYS = ['atk', 'def', 'maxHpBonus', 'rollMod', 'stealthMod', ...ACCESSORY_STAT_KEYS];

function inferAccessoryFallbackStats(name, tier) {
  const resolvedTier = GEAR_TIER_BOUNDS[tier] ? tier : (XIANXIA_TIER_ALIAS[tier] || TIER_ALIAS[tier]);
  const statMax = GEAR_TIER_BOUNDS[resolvedTier]?.accessory?.statMax || 5;
  const baseVal = Math.max(2, Math.min(statMax, Math.round(statMax * 0.8)));
  const n = String(name || '');
  if (/聚灵|法力|灵珠|灵石|丹|葫芦/.test(n)) return { neiliBonus: baseVal };
  if (/护|盾|甲|衣|袍|符|平安/.test(n)) return { def: Math.max(1, Math.round(baseVal / 2)), maxHpBonus: baseVal * 3 };
  if (/定神|神识|魂|灵簪|清心|悟|镜|玉簪|玉佩/.test(n)) return { compBonus: baseVal };
  return { compBonus: Math.max(2, Math.round(baseVal / 2)), neiliBonus: Math.max(2, Math.round(baseVal / 2)) };
}

function inferWeaponOrArmorFallbackStats(name, slot, tier) {
  const resolvedTier = GEAR_TIER_BOUNDS[tier] ? tier : (XIANXIA_TIER_ALIAS[tier] || TIER_ALIAS[tier] || '下品法器');
  const bounds = GEAR_TIER_BOUNDS[resolvedTier] || TIER_1_BOUNDS;
  const n = String(name || '');
  if (slot === 'weapon') {
    const [minAtk, maxAtk] = bounds.weapon?.atk || [2, 6];
    const atk = Math.round((minAtk + maxAtk) / 2);
    const [, maxRm] = bounds.weapon?.rollMod || [0, 0];
    const weaponType = /剑/.test(n) ? '飞剑' : (/刀|斧|戟/.test(n) ? '重器' : (/符|幡|印|钟|塔|镜/.test(n) ? '法器' : '法器'));
    return { weaponType, atk, ...(maxRm > 0 ? { rollMod: 1 } : {}) };
  }
  const [minDef, maxDef] = bounds.armor?.def || [1, 4];
  const [minHp, maxHp] = bounds.armor?.maxHpBonus || [0, 10];
  return {
    def: Math.round((minDef + maxDef) / 2),
    maxHpBonus: Math.max(4, Math.round((minHp + maxHp) / 2))
  };
}

function sanitizeGearEntry(raw, forcedSlot = null, options = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const gName = stripLayerSuffix(raw.name);
  if (!gName) return null;
  const xianxia = isXianxiaContext(options);
  const slot = forcedSlot && VALID_EQUIP_SLOTS.has(forcedSlot) ? forcedSlot : (VALID_EQUIP_SLOTS.has(raw.slot) ? raw.slot : 'weapon');
  const bonus = Math.round(Number(raw.gearBonus));
  const rawTierClean = stripLayerSuffix(raw.tier || '');
  let tier = rawTierClean || (xianxia ? '下品法器' : '寻常');
  const summaryClean = stripLayerSuffix(raw.summary || '');
  if (xianxia) {
    const descText = `${gName} ${summaryClean}`;
    const mentionsMid = /中品/.test(descText) && !/上品|顶阶|极品/.test(descText);
    if (/中品/.test(rawTierClean)) {
      tier = '中品法器';
    } else if (!raw._compendiumTierLocked && mentionsMid && (!rawTierClean || tier === '下品法器' || tier === '上品法器')) {
      tier = '中品法器';
    }
  }
  let stats = sanitizeGearStats(raw.stats, raw, options);
  const hasNumericStat = stats && GEAR_NUMERIC_STAT_KEYS.some((k) => Number.isFinite(stats[k]) && stats[k] !== 0);
  if (!hasNumericStat && (slot === 'accessory' || (xianxia && (slot === 'weapon' || slot === 'armor')))) {
    const inferredStats = slot === 'accessory'
      ? inferAccessoryFallbackStats(gName, tier)
      : inferWeaponOrArmorFallbackStats(gName, slot, tier);
    stats = {
      ...(Array.isArray(stats?.traits) && stats.traits.length > 0 ? { traits: stats.traits } : {}),
      ...inferredStats
    };
  }
  return {
    id: (typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim() : `eq_${normalizeName(gName)}`,
    name: gName, slot, tier,
    gearBonus: Number.isFinite(bonus) ? Math.max(0, bonus) : 0,
    ...(stats ? { stats } : {}), summary: summaryClean
  };
}

export function extractItemQuality(raw, options = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const explicit = typeof raw.quality === 'string' ? raw.quality.trim() : '';
  if (VALID_ITEM_QUALITIES.has(explicit)) return explicit;
  if (!isXianxiaContext(options)) return null;
  const text = `${String(raw.name || '')} ${String(raw.summary || '')}`;
  if (/极品/.test(text)) return '极品';
  if (/上品/.test(text)) return '上品';
  if (/中品/.test(text)) return '中品';
  return null;
}

function getItemStackKey(item, xianxia = false) {
  const norm = normalizeName(item?.name || '');
  if (!xianxia) return norm;
  const q = typeof item?.quality === 'string' && VALID_ITEM_QUALITIES.has(item.quality) ? item.quality : '';
  return `${norm}::${q}`;
}

function applyQualityScalingToItemEffects(effects, { name = '', category = '', quality = null } = {}) {
  if (!quality || quality === '下品' || !VALID_ITEM_QUALITIES.has(quality)) return effects;
  const next = effects ? cloneJson(effects) : {};
  const isTalisman = category === 'consumable' && /符/.test(String(name || ''));
  if (isTalisman) {
    const isShield = /盾|护|甲|御/.test(String(name || ''));
    if (next.nextRollBuff && typeof next.nextRollBuff === 'object') {
      if (quality === '中品') {
        next.nextRollBuff.rollMod = Math.max(1, Number(next.nextRollBuff.rollMod) || 0);
        if (!next.attrDelta || typeof next.attrDelta !== 'object') next.attrDelta = {};
        if (isShield) next.attrDelta.hp = (Number(next.attrDelta.hp) || 0) + 8;
        else next.attrDelta.lingli = (Number(next.attrDelta.lingli) || 0) + 4;
      } else if (quality === '上品') {
        next.nextRollBuff.rollMod = Math.max(2, Number(next.nextRollBuff.rollMod) || 0);
      } else if (quality === '极品') {
        next.nextRollBuff.rollMod = Math.max(2, Number(next.nextRollBuff.rollMod) || 0);
        if (!next.attrDelta || typeof next.attrDelta !== 'object') next.attrDelta = {};
        if (isShield) next.attrDelta.hp = (Number(next.attrDelta.hp) || 0) + 12;
        else next.attrDelta.lingli = (Number(next.attrDelta.lingli) || 0) + 6;
      }
      return next;
    }
  }
  if (next.attrDelta && typeof next.attrDelta === 'object') {
    const ad = next.attrDelta;
    for (const [k, rawV] of Object.entries(ad)) {
      const v = Math.round(Number(rawV) || 0);
      if (k === 'injury') {
        if (v > 0) {
          if (quality === '中品') {
            const reduced = Math.max(0, v - 1);
            if (reduced <= 0) delete ad.injury;
            else ad.injury = reduced;
          } else if (quality === '上品') {
            const reduced = Math.floor(v / 2);
            if (reduced <= 0) delete ad.injury;
            else ad.injury = reduced;
          } else if (quality === '极品') {
            delete ad.injury;
          }
        }
      } else if (v > 0) {
        if (quality === '中品') ad[k] = Math.max(v + 1, Math.round(v * 1.25));
        else if (quality === '上品') ad[k] = Math.max(v + 2, Math.round(v * 1.5));
        else if (quality === '极品') ad[k] = Math.max(v + 3, Math.round(v * 1.8));
      }
    }
  }
  return Object.keys(next).length > 0 ? next : null;
}

function sanitizeItemEffects(rawEffects) {
  if (!rawEffects || typeof rawEffects !== 'object' || Array.isArray(rawEffects)) return null;
  const out = {};
  if (rawEffects.attrDelta && typeof rawEffects.attrDelta === 'object' && !Array.isArray(rawEffects.attrDelta)) {
    const ad = {};
    for (const [k, v] of Object.entries(rawEffects.attrDelta)) if (Number.isFinite(Number(v))) ad[k] = Math.round(Number(v));
    out.attrDelta = ad;
  }
  const rawBuff = (rawEffects.nextRollBuff && typeof rawEffects.nextRollBuff === 'object' && !Array.isArray(rawEffects.nextRollBuff))
    ? rawEffects.nextRollBuff
    : (rawEffects.combatBuff && typeof rawEffects.combatBuff === 'object' && !Array.isArray(rawEffects.combatBuff) ? rawEffects.combatBuff : null);
  if (rawBuff) {
    const rm = Number(rawBuff.rollMod);
    const ac = typeof rawBuff.actionClass === 'string' && VALID_BUFF_ACTIONS.has(rawBuff.actionClass) ? rawBuff.actionClass : null;
    out.nextRollBuff = { rollMod: Number.isFinite(rm) ? Math.round(rm) : 0, tag: stripLayerSuffix(String(rawBuff.tag || '')) || '助势', ...(ac ? { actionClass: ac } : {}) };
  }
  if (typeof rawEffects.unlockArtId === 'string' && rawEffects.unlockArtId.trim()) out.unlockArtId = rawEffects.unlockArtId.trim();
  return Object.keys(out).length > 0 ? out : null;
}

function inferXianxiaTalismanFallback(name = '', summary = '') {
  const s = String(name || '').trim();
  if (!s || !/符/.test(s) || /符纸|符笔|符谱|符墨|信符|传音符|引路符|令牌/.test(s)) return null;
  const text = `${s} ${String(summary || '')}`;
  const isHighTier = /符宝|高阶|三阶|上阶|极品|中阶|二阶/.test(text);
  const rollMod = isHighTier ? 2 : 1;
  if (/回春|疗伤|治伤|续命|愈伤/.test(text)) {
    return {
      useMode: 'instant',
      effects: { attrDelta: { hp: isHighTier ? 35 : 18 } },
      effectHint: `激发疗伤，恢复气血+${isHighTier ? 35 : 18}`
    };
  }
  if (/回灵|聚灵|补灵/.test(text)) {
    return {
      useMode: 'instant',
      effects: { attrDelta: { lingli: isHighTier ? 28 : 14 } },
      effectHint: `激发引灵，恢复灵力+${isHighTier ? 28 : 14}`
    };
  }
  if (/敛息|隐身|潜行|匿踪|隐匿|闭气|龟息/.test(text)) {
    return {
      useMode: 'combat_buff',
      effects: { nextRollBuff: { rollMod, actionClass: 'stealth', tag: '敛息隐匿' } },
      effectHint: `隐匿潜行检定+${rollMod}`
    };
  }
  if (/清心|静心|定神|凝神|破境|镇魂/.test(text)) {
    return {
      useMode: 'combat_buff',
      effects: { nextRollBuff: { rollMod, actionClass: 'breakthrough', tag: '静心凝神' } },
      effectHint: `破境/抗心魔检定+${rollMod}`
    };
  }
  if (/神行|轻身|御风|土遁|水遁|遁行|破禁|寻踪|探查/.test(text)) {
    const tag = /破禁/.test(text) ? '破禁探微' : '遁行提速';
    return {
      useMode: 'combat_buff',
      effects: { nextRollBuff: { rollMod, actionClass: 'explore', tag } },
      effectHint: `探索/遁逃检定+${rollMod}`
    };
  }
  const tag = /盾|护|甲|御|壁|金刚|防/.test(text) ? '护体灵盾' : '符箓攻伐';
  return {
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod, tag } },
    effectHint: `临阵检定+${rollMod}`
  };
}

function inferXianxiaPillFallback(name = '', summary = '') {
  const s = String(name || '').trim();
  if (!s || !/丹|散|膏|丸|液|露|乳|茶|酒|药/.test(s) || /丹炉|药鼎|丹方|药方|药锄|药篓|药田/.test(s)) return null;
  const text = `${s} ${String(summary || '')}`;
  const isHighTier = /二阶|三阶|中品|上品|极品|筑基|结丹|百年|千年|万年/.test(text);
  if (/清毒|解毒|洗髓|化毒|辟毒|祛毒|清灵/.test(text)) {
    const detox = isHighTier ? -24 : -15;
    return {
      useMode: 'instant',
      effects: { attrDelta: { injury: detox } },
      effectHint: `清化丹毒/道伤 ${detox}`
    };
  }
  if (/回春|疗伤|治伤|生肌|续骨|补血|愈伤|金创/.test(text)) {
    const hp = isHighTier ? 38 : 20;
    const inj = isHighTier ? -8 : -4;
    return {
      useMode: 'instant',
      effects: { attrDelta: { hp, injury: inj } },
      effectHint: `恢复气血+${hp}，减轻道伤${inj}`
    };
  }
  if (/回气|回灵|补灵|复灵|聚灵液|灵乳|灵茶/.test(text)) {
    const lingli = isHighTier ? 30 : 16;
    return {
      useMode: 'instant',
      effects: { attrDelta: { lingli } },
      effectHint: `补充灵力+${lingli}`
    };
  }
  if (/筑基|降尘|凝金|破境|结丹/.test(text)) {
    const rollMod = isHighTier ? 2 : 1;
    return {
      useMode: 'combat_buff',
      effects: { nextRollBuff: { rollMod, actionClass: 'breakthrough', tag: '破境丹力' } },
      effectHint: `破境冲关检定+${rollMod}`
    };
  }
  if (/养魂|凝神|清神|神识|定神|悟道/.test(text)) {
    const comp = isHighTier ? 4 : 2;
    return {
      useMode: 'instant',
      effects: { attrDelta: { comprehension: comp } },
      effectHint: `滋养神识+${comp}`
    };
  }
  if (/延寿|长生|驻颜|增寿/.test(text)) {
    const life = isHighTier ? 8 : 3;
    return {
      useMode: 'instant',
      effects: { attrDelta: { lifespan: life } },
      effectHint: `滋补生机，寿元+${life}`
    };
  }
  const neili = isHighTier ? 10 : 5;
  const inj = isHighTier ? 3 : 2;
  return {
    useMode: 'instant',
    effects: { attrDelta: { neili, injury: inj } },
    effectHint: `服后打坐炼化修为+${neili}（丹毒+${inj}）`
  };
}

function inferXianxiaManualFallback(name = '', summary = '') {
  const s = String(name || '').trim();
  if (!s) return null;
  const text = `${s} ${String(summary || '')}`;
  const isHighTier = /古修|上古|筑基|结丹|秘传|真解|全篇|高阶|二阶|三阶/.test(text);
  const comp = isHighTier ? 3 : 1;
  return {
    useMode: 'study',
    effects: { attrDelta: { comprehension: comp } },
    effectHint: `研读参悟，神识+${comp}并收录图谱`
  };
}

function buildItemEntry(raw, comp = null, maxQty = Infinity, options = {}) {
  const xianxia = isXianxiaContext(options);
  const name = stripLayerSuffix(comp?.name || raw?.name);
  const norm = normalizeName(name);
  if (!name || !norm) return null;
  const id = comp?.id || (typeof raw.id === 'string' && raw.id.trim()) || `item_${norm}`;
  const unique = Boolean(raw.unique ?? comp?.unique);
  const rawQty = Math.round(Number(raw.qty));
  const qty = unique ? 1 : clamp(Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1, 1, maxQty);
  const rawCat = comp?.category || raw.category;
  const mappedCat = xianxia ? (ITEM_CATEGORY_ALIAS[rawCat] || rawCat) : rawCat;
  const category = VALID_ITEM_CATEGORIES.has(mappedCat) ? mappedCat : inferFallbackItemCategory(name);
  const summaryText = stripLayerSuffix(raw.summary || comp?.summary || '');
  let useModeRaw = comp?.useMode ?? raw.useMode;
  const reqRaw = comp?.req ?? raw.req;
  let effects = sanitizeItemEffects(comp?.effects ?? raw.effects);
  let fallbackHint = '';
  const isPresetItemId = /^(tal_|pill_|mat_|curio_)/.test(id);
  if (xianxia && !comp && !effects && !isPresetItemId) {
    let inferred = null;
    if (category === 'consumable') {
      inferred = inferXianxiaTalismanFallback(name, summaryText) || inferXianxiaPillFallback(name, summaryText);
    } else if (category === 'manual') {
      inferred = inferXianxiaManualFallback(name, summaryText);
    }
    if (inferred) {
      effects = inferred.effects;
      if (!VALID_ITEM_USE_MODES.has(useModeRaw)) useModeRaw = inferred.useMode;
      fallbackHint = inferred.effectHint;
    }
  }
  const quality = xianxia ? extractItemQuality({ ...raw, name, summary: summaryText }, options) : null;
  const hasExplicitRawId = !comp?.id && typeof raw.id === 'string' && Boolean(raw.id.trim());
  let finalId = id;
  if (xianxia && !hasExplicitRawId && quality && ITEM_QUALITY_ID_SUFFIX[quality]) {
    const suf = `_q_${ITEM_QUALITY_ID_SUFFIX[quality]}`;
    if (!finalId.endsWith(suf)) finalId = `${finalId}${suf}`;
  }
  let qualityApplied = Boolean(raw.qualityApplied);
  if (xianxia && !qualityApplied && quality && quality !== '下品' && effects) {
    effects = applyQualityScalingToItemEffects(effects, { name, category, quality });
    qualityApplied = true;
  }
  const cue = stripLayerSuffix(String(comp?.narrativeCue || raw.narrativeCue || ''));
  return {
    id: finalId, name, category, qty,
    ...(quality ? { quality } : {}),
    ...(qualityApplied ? { qualityApplied: true } : {}),
    ...(unique ? { unique: true } : {}),
    ...(VALID_ITEM_USE_MODES.has(useModeRaw) ? { useMode: useModeRaw } : {}),
    ...(reqRaw && typeof reqRaw === 'object' && !Array.isArray(reqRaw) ? { req: cloneJson(reqRaw) } : {}),
    ...(effects ? { effects } : {}),
    ...(cue ? { narrativeCue: cue } : {}),
    ...(raw.effectHint || comp?.effectHint || fallbackHint ? { effectHint: stripLayerSuffix(String(raw.effectHint || comp?.effectHint || fallbackHint)) } : {}),
    summary: summaryText
  };
}

export function getXianxiaMaxActiveGears(source) {
  let comp = 0;
  if (typeof source === 'number') {
    comp = Number.isFinite(source) ? source : 0;
  } else if (source && typeof source === 'object') {
    const raw = source.playerAttributes?.comprehension
      ?? source.playerStats?.comprehension
      ?? source.comprehension
      ?? 0;
    comp = Number.isFinite(Number(raw)) ? Number(raw) : 0;
  } else if (source !== undefined && source !== null) {
    comp = Number.isFinite(Number(source)) ? Number(source) : 0;
  }
  return comp >= 200 ? 6 : comp >= 100 ? 5 : comp >= 50 ? 4 : 3;
}

export function syncEquipmentMirrorFromActiveGears(activeGears) {
  const list = Array.isArray(activeGears) ? activeGears : [];
  return {
    weapon: list.find((g) => g && g.slot === 'weapon') || null,
    armor: list.find((g) => g && g.slot === 'armor') || null,
    accessory: list.find((g) => g && g.slot === 'accessory') || null
  };
}

export function sanitizePlayerDossier(rawDossier, options = {}) {
  const empty = createEmptyPlayerDossier();
  if (!rawDossier || typeof rawDossier !== 'object' || Array.isArray(rawDossier)) {
    if (isXianxiaContext(options)) {
      empty.activeGears = [];
      empty.crafts = createDefaultXianxiaCrafts();
      empty.blueprints = [];
    }
    return empty;
  }

  const seenArts = new Set();
  for (const raw of (Array.isArray(rawDossier.martialArts) ? rawDossier.martialArts : [])) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = buildMartialEntry(raw, null, options);
    const norm = entry ? normalizeName(entry.name) : '';
    if (!entry || seenArts.has(entry.id) || seenArts.has(norm)) continue;
    seenArts.add(entry.id); seenArts.add(norm);
    empty.martialArts.push(entry);
  }

  const seenNg = new Set();
  for (const raw of (Array.isArray(rawDossier.neigong?.learned) ? rawDossier.neigong.learned : [])) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = buildNeigongEntry(raw, null, options);
    const norm = entry ? normalizeName(entry.name) : '';
    if (!entry || seenNg.has(entry.id) || seenNg.has(norm)) continue;
    seenNg.add(entry.id); seenNg.add(norm);
    empty.neigong.learned.push(entry);
  }
  const reqActive = rawDossier.neigong?.activeId;
  empty.neigong.activeId = (typeof reqActive === 'string' && empty.neigong.learned.some((n) => n.id === reqActive))
    ? reqActive : (empty.neigong.learned[0]?.id || null);

  for (const slot of VALID_EQUIP_SLOTS) empty.equipment[slot] = sanitizeGearEntry(rawDossier.equipment?.[slot], slot, options);

  if (isXianxiaContext(options)) {
    const activeGears = [];
    const seenActive = new Set();
    const pushActive = (rawG, forcedSlot = null) => {
      if (activeGears.length >= 6) return;
      const g = sanitizeGearEntry(rawG, forcedSlot, options);
      if (!g) return;
      const norm = normalizeName(g.name);
      if (seenActive.has(g.id) || (norm && seenActive.has(norm))) return;
      seenActive.add(g.id);
      if (norm) seenActive.add(norm);
      activeGears.push(g);
    };
    if (Array.isArray(rawDossier.activeGears)) {
      for (const g of rawDossier.activeGears) pushActive(g, null);
    }
    if (activeGears.length === 0) {
      for (const slot of VALID_EQUIP_SLOTS) {
        if (empty.equipment[slot]) pushActive(empty.equipment[slot], slot);
      }
    }
    empty.activeGears = activeGears;
    empty.equipment = syncEquipmentMirrorFromActiveGears(activeGears);
  }

  const seenGearIds = new Set();
  for (const g of (Array.isArray(rawDossier.bag?.gears) ? rawDossier.bag.gears : [])) {
    const gear = sanitizeGearEntry(g, null, options);
    if (gear && !seenGearIds.has(gear.id)) { seenGearIds.add(gear.id); empty.bag.gears.push(gear); }
  }

  const xianxia = isXianxiaContext(options);
  const itemIdxByKey = new Map();
  for (const it of (Array.isArray(rawDossier.bag?.items) ? rawDossier.bag.items : [])) {
    if (!it || typeof it !== 'object') continue;
    const entry = buildItemEntry(it, null, Infinity, options);
    if (!entry) continue;
    const stackKey = getItemStackKey(entry, xianxia);
    const idx = xianxia
      ? itemIdxByKey.get(stackKey)
      : (itemIdxByKey.get(entry.id) ?? itemIdxByKey.get(stackKey));
    if (idx !== undefined) {
      const ex = empty.bag.items[idx];
      ex.unique = ex.unique || Boolean(entry.unique);
      ex.qty = ex.unique ? 1 : ex.qty + entry.qty;
    } else {
      if (!xianxia) itemIdxByKey.set(entry.id, empty.bag.items.length);
      itemIdxByKey.set(stackKey, empty.bag.items.length);
      empty.bag.items.push(entry);
    }
  }
  empty.sectProfile = sanitizeSectProfile(rawDossier.sectProfile);
  if (isXianxiaContext(options) || (rawDossier.crafts && typeof rawDossier.crafts === 'object' && !Array.isArray(rawDossier.crafts))) {
    empty.crafts = sanitizeXianxiaCrafts(rawDossier.crafts);
  }
  if (isXianxiaContext(options) || Array.isArray(rawDossier.blueprints)) {
    const seenBp = new Set();
    const blueprints = [];
    for (const rawBp of (Array.isArray(rawDossier.blueprints) ? rawDossier.blueprints : [])) {
      if (blueprints.length >= 40) break;
      const bp = sanitizeBlueprintEntry(rawBp);
      if (!bp) continue;
      const norm = normalizeName(bp.name);
      if (seenBp.has(bp.id) || seenBp.has(norm)) continue;
      seenBp.add(bp.id);
      seenBp.add(norm);
      blueprints.push(bp);
    }
    empty.blueprints = blueprints;
  }
  return empty;
}

function sanitizeSectProfile(raw) {
  const def = createEmptyPlayerDossier().sectProfile;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const sectId = (typeof raw.sectId === 'string' && raw.sectId.trim()) ? raw.sectId.trim() : 'none';
  const rawName = stripLayerSuffix(raw.sectName || '');
  const status = raw.status === 'none' ? 'free' : (raw.status === 'disciple' ? 'active' : (VALID_SECT_STATUS.has(raw.status) ? raw.status : (sectId !== 'none' ? 'active' : 'free')));
  const formerSects = (Array.isArray(raw.formerSects) ? raw.formerSects : []).reduce((acc, fs) => {
    const fName = fs && typeof fs === 'object' ? stripLayerSuffix(fs.sectName || '') : '';
    if (fName) acc.push({ sectId: (typeof fs.sectId === 'string' && fs.sectId.trim()) ? fs.sectId.trim() : `sect_${normalizeName(fName)}`, sectName: fName, rank: stripLayerSuffix(fs.rank || '') || 'none', exitType: fs.exitType === 'betrayed' ? 'betrayed' : 'graduated' });
    return acc;
  }, []);
  return { sectId, sectName: (sectId === 'none' && !rawName) ? '江湖散人' : (rawName || '江湖散人'), rank: stripLayerSuffix(raw.rank || '') || 'none', contribution: Math.max(0, Math.round(Number(raw.contribution ?? 0) || 0)), status, formerSects };
}

export function applySectAction(dossier, sectChange, gameState = {}, options = {}) {
  const effOptions = (options && Object.keys(options).length > 0) ? options : { storyId: gameState?.storyId, genre: gameState?.genre };
  const xianxia = isXianxiaContext(effOptions);
  const nextDossier = sanitizePlayerDossier(dossier, effOptions);
  const reject = (msg) => ({ nextDossier, applied: false, guardNotes: msg ? [msg] : [], penalties: null });
  if (!sectChange || typeof sectChange !== 'object' || Array.isArray(sectChange)) return reject('');
  const cur = nextDossier.sectProfile;
  const action = String(sectChange.action || '').trim();
  const inSect = cur.status === 'active' && cur.sectId !== 'none';

  if (action === 'join') {
    if (inSect) return reject('须先体面出师或叛师，方可另投新门');
    const cleanName = stripLayerSuffix(sectChange.sectName || '');
    if (!cleanName || hasBlacklistedTerm(cleanName, effOptions)) return reject('门派名称无效或含禁词');
    const sectId = (typeof sectChange.sectId === 'string' && sectChange.sectId.trim()) ? sectChange.sectId.trim() : `sect_${normalizeName(cleanName)}`;
    nextDossier.sectProfile = { ...cur, sectId, sectName: cleanName, rank: stripLayerSuffix(sectChange.rank || '') || '外门弟子', contribution: Math.max(0, Math.round(Number(sectChange.contribution ?? 0) || 0)), status: 'active' };
    return { nextDossier, applied: true, guardNotes: [], penalties: null };
  }
  if (!inSect && ['promote', 'contribute', 'graduate', 'betray'].includes(action)) return reject('当前未在师门中，无法执行该门派动作');
  if (action === 'promote') {
    const nextRank = stripLayerSuffix(sectChange.rank || '');
    if (nextRank && !hasBlacklistedTerm(nextRank, effOptions)) cur.rank = nextRank;
    if (sectChange.contribution !== undefined) cur.contribution = Math.max(0, Math.round(Number(sectChange.contribution) || 0));
    else if (sectChange.contributionDelta !== undefined) cur.contribution = Math.max(0, cur.contribution + Math.round(Number(sectChange.contributionDelta) || 0));
    return { nextDossier, applied: true, guardNotes: [], penalties: null };
  }
  if (action === 'contribute') {
    cur.contribution = Math.max(0, cur.contribution + Math.round(Number(sectChange.delta ?? sectChange.contributionDelta ?? sectChange.amount ?? 0) || 0));
    return { nextDossier, applied: true, guardNotes: [], penalties: null };
  }
  if (action === 'graduate') {
    cur.formerSects.push({ sectId: cur.sectId, sectName: cur.sectName, rank: cur.rank, exitType: 'graduated' });
    cur.status = 'graduated'; cur.rank = 'graduated';
    return { nextDossier, applied: true, guardNotes: [], penalties: null };
  }
  if (action === 'betray') {
    const oldSectName = cur.sectName || '原师门';
    cur.formerSects.push({ sectId: cur.sectId, sectName: oldSectName, rank: cur.rank, exitType: 'betrayed' });
    Object.assign(cur, { status: 'traitor', sectId: 'none', sectName: xianxia ? '无门散修' : '江湖散人', rank: 'none', contribution: 0 });
    return { nextDossier, applied: true, guardNotes: [], penalties: { notorietyDelta: 25, clockSpec: { title: `${oldSectName}清理门户`, category: 'threat', segments: 6, delta: 1, consequence: '原师门执法长老循迹追杀' }, dcTier: 'deadly' } };
  }
  return reject(`未知门派动作：${action}`);
}

export function sanitizeNarrativeText(storyText, _options = {}) {
  if (typeof storyText !== 'string' || !storyText) return '';
  return storyText
    .replace(/(的|之|一记|一式|一招)(阳刚|阴柔|太极)?【\s*(实招|虚招|架招|怒招)\s*】(?=[，。！？、；：,.!?;:\s]|$)/g,
      (_, prep, attr, type) => `${prep}${attr || ''}${MOVE_TYPE_ALIAS[type]}`)
    .replace(/【\s*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极)(?:[·\-\s]*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极|属性|相性|克制|加成|相生|相克))*\s*】/g, '')
    .replace(/(使出|施展|打出|切换|转为|祭出|催动|变招为)((?:了)?(?:一记|一式|一招)?)(?:(?:阳刚|阴柔|太极)[·\-\s]*)?(?:实招|虚招|架招|怒招)(?:的)?\s*(?=[「『“"《])/g, '$1$2')
    .replace(/(的|之)(?:(?:阳刚|阴柔|太极)[·\-\s]*)?(?:实招|虚招|架招|怒招)\s*(?=[「『“"《])/g, '$1')
    .replace(/(实招|虚招|架招|怒招)/g, (m) => MOVE_TYPE_ALIAS[m])
    .replace(/(阳刚|阴柔|太极)(?:属性|相性)(?:克制|加成|相生|相克)?/g, (_, attr) => ATTR_FORCE_ALIAS[attr])
    .replace(/【\s*(?:上签|中签|下签)(?:[·\-\s][^】]{0,12})?\s*】(?:的)?/g, '')
    .replace(/[（(]\s*(?:上签|中签|下签)(?:[·\-\s][^）)]{0,12})?\s*[）)]/g, '')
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

function equipFromBag(dossier, { id, name, slot }, options = {}) {
  const norm = normalizeName(name || '');
  const idx = dossier.bag.gears.findIndex((g) => (id && g.id === id) || (norm && normalizeName(g.name) === norm));
  if (idx === -1) return { ok: false, reason: isXianxiaContext(options) ? '储物袋中未找到该法器' : '行囊中未找到该装备' };
  const target = dossier.bag.gears[idx];
  const finalSlot = VALID_EQUIP_SLOTS.has(slot) ? slot : (VALID_EQUIP_SLOTS.has(target.slot) ? target.slot : 'weapon');
  if (isXianxiaContext(options)) {
    if (!Array.isArray(dossier.activeGears)) {
      dossier.activeGears = [dossier.equipment?.weapon, dossier.equipment?.armor, dossier.equipment?.accessory].filter(Boolean);
    }
    const maxSlots = getXianxiaMaxActiveGears(options.comprehension ?? options.gameState ?? 0);
    if (dossier.activeGears.length >= maxSlots) {
      return { ok: false, reason: `当前神识最多同时御使 ${maxSlots} 件法器，请先收回一件` };
    }
    dossier.bag.gears.splice(idx, 1);
    dossier.activeGears.push({ ...target, slot: finalSlot });
    dossier.equipment = syncEquipmentMirrorFromActiveGears(dossier.activeGears);
    return { ok: true, reason: '' };
  }
  const displaced = dossier.equipment[finalSlot];
  dossier.bag.gears.splice(idx, 1);
  if (displaced) dossier.bag.gears.push({ ...displaced, slot: finalSlot });
  dossier.equipment[finalSlot] = { ...target, slot: finalSlot };
  return { ok: true, reason: '' };
}

export function switchActiveNeigong(gameState, neigongId) {
  const dossier = sanitizePlayerDossier(gameState?.playerDossier, { storyId: gameState?.storyId, genre: gameState?.genre });
  const found = typeof neigongId === 'string' && dossier.neigong.learned.find((n) => n.id === neigongId);
  if (found) dossier.neigong.activeId = found.id;
  return { ...(gameState || {}), playerDossier: dossier };
}

export function equipDossierGear(target, gearId, storyOrOptions = null) {
  const isGameState = Boolean(target && typeof target === 'object' && ('playerDossier' in target || 'playerAttributes' in target));
  const opts = storyOrOptions && typeof storyOrOptions === 'object' ? storyOrOptions : {};
  const effOptions = isGameState
    ? {
      ...opts,
      storyId: opts.id || opts.storyId || target?.storyId,
      genre: opts.genre || target?.genre,
      gameState: opts.gameState || target
    }
    : opts;
  const dossier = sanitizePlayerDossier(isGameState ? target.playerDossier : target, effOptions);
  const prevEquipment = cloneJson(dossier.equipment);
  const res = equipFromBag(dossier, { id: gearId, name: gearId }, effOptions);
  if (!isGameState) {
    return { ok: res.ok, reason: res.reason, nextDossier: dossier };
  }
  if (!res.ok) return { ...(target || {}), playerDossier: dossier };
  const story = Array.isArray(opts.globalAttributes) ? opts : null;
  const sync = computeSyncedGearAttr({ ...getGearCaps(target, story), prevEquipment, nextEquipment: dossier.equipment });
  return {
    ...(target || {}), playerDossier: dossier,
    playerAttributes: { ...(target?.playerAttributes || {}), gear: sync.nextGearAttr },
    playerAttributeMax: { ...(target?.playerAttributeMax || {}), gear: sync.nextGearMax }
  };
}

export function unequipDossierSlot(target, slotOrGearId, storyOrOptions = null) {
  const isGameState = Boolean(target && typeof target === 'object' && ('playerDossier' in target || 'playerAttributes' in target));
  const opts = storyOrOptions && typeof storyOrOptions === 'object' ? storyOrOptions : {};
  const effOptions = isGameState
    ? {
      ...opts,
      storyId: opts.id || opts.storyId || target?.storyId,
      genre: opts.genre || target?.genre,
      gameState: opts.gameState || target
    }
    : opts;
  const dossier = sanitizePlayerDossier(isGameState ? target.playerDossier : target, effOptions);
  const prevEquipment = cloneJson(dossier.equipment);

  if (isXianxiaContext(effOptions)) {
    if (!Array.isArray(dossier.activeGears)) {
      dossier.activeGears = [dossier.equipment?.weapon, dossier.equipment?.armor, dossier.equipment?.accessory].filter(Boolean);
    }
    const key = typeof slotOrGearId === 'string' ? slotOrGearId.trim() : '';
    const keyNorm = normalizeName(key);
    let idx = dossier.activeGears.findIndex((g) => g && (g.id === key || g.name === key || (keyNorm && normalizeName(g.name) === keyNorm)));
    if (idx === -1 && VALID_EQUIP_SLOTS.has(key) && dossier.equipment[key]) {
      const mirrorGear = dossier.equipment[key];
      idx = dossier.activeGears.findIndex((g) => g && (g.id === mirrorGear.id || g === mirrorGear));
    }
    if (idx === -1) {
      return isGameState
        ? { ...(target || {}), playerDossier: dossier }
        : { ok: false, reason: '未找到可收回的已御使法器', nextDossier: dossier };
    }
    const [removed] = dossier.activeGears.splice(idx, 1);
    dossier.bag.gears.push({ ...removed });
    dossier.equipment = syncEquipmentMirrorFromActiveGears(dossier.activeGears);
    if (!isGameState) return { ok: true, reason: '', nextDossier: dossier };
    const story = Array.isArray(opts.globalAttributes) ? opts : null;
    const sync = computeSyncedGearAttr({ ...getGearCaps(target, story), prevEquipment, nextEquipment: dossier.equipment });
    return {
      ...(target || {}), playerDossier: dossier,
      playerAttributes: { ...(target?.playerAttributes || {}), gear: sync.nextGearAttr },
      playerAttributeMax: { ...(target?.playerAttributeMax || {}), gear: sync.nextGearMax }
    };
  }

  if (!VALID_EQUIP_SLOTS.has(slotOrGearId) || !dossier.equipment[slotOrGearId]) {
    return isGameState
      ? { ...(target || {}), playerDossier: dossier }
      : { ok: false, reason: '该槽位当前无已佩装备', nextDossier: dossier };
  }
  const current = dossier.equipment[slotOrGearId];
  dossier.equipment[slotOrGearId] = null;
  dossier.bag.gears.push({ ...current, slot: slotOrGearId });
  if (!isGameState) return { ok: true, reason: '', nextDossier: dossier };
  const story = Array.isArray(opts.globalAttributes) ? opts : null;
  const sync = computeSyncedGearAttr({ ...getGearCaps(target, story), prevEquipment, nextEquipment: dossier.equipment });
  return {
    ...(target || {}), playerDossier: dossier,
    playerAttributes: { ...(target?.playerAttributes || {}), gear: sync.nextGearAttr },
    playerAttributeMax: { ...(target?.playerAttributeMax || {}), gear: sync.nextGearMax }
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

function resolveTierByNeili(rawTier, playerNeili = 0, options = {}) {
  const xianxia = isXianxiaContext(options);
  const neili = Number(playerNeili) || 0;
  const raw = stripLayerSuffix(rawTier || '');
  if (!xianxia) {
    const cleaned = TIER_ALIAS[raw] || raw;
    const baseTier = (GEAR_TIER_BOUNDS[cleaned] && !XIANXIA_TIER_SET.has(cleaned)) ? cleaned : '凡品';
    if (neili < 20 && (baseTier === '百炼' || baseTier === '奇珍')) return '良品';
    if (neili < 80 && baseTier === '奇珍') return '百炼';
    return baseTier;
  }
  const cleaned = XIANXIA_TIER_ALIAS[raw] || TIER_ALIAS[raw] || raw;
  const baseTier = GEAR_TIER_BOUNDS[cleaned] ? cleaned : '下品法器';
  const rawRank = TIER_RANK[baseTier] || 1;
  let clampedRank = rawRank;
  if (neili < 80 && clampedRank > 2) clampedRank = 2;
  else if (neili < 200 && clampedRank > 3) clampedRank = 3;
  if (clampedRank === 1.5) return '中品法器';
  const useXianxiaNames = XIANXIA_TIER_SET.has(baseTier) || !GEAR_TIER_BOUNDS[cleaned];
  return (useXianxiaNames ? ['下品法器', '上品法器', '符宝', '法宝'] : ['凡品', '良品', '百炼', '奇珍'])[clampedRank - 1];
}

function resolveBatchDynamic(kind, raw, comp, playerNeili, compendiumLookup, guardNotes, options = {}) {
  const cleanName = stripLayerSuffix(raw.name);
  if (comp) {
    return kind === 'gear'
      ? sanitizeGearEntry({ ...raw, ...comp, id: comp.id, name: comp.name, _compendiumTierLocked: Boolean(comp.tier) }, null, options)
      : buildItemEntry(raw, comp, 5, options);
  }
  const dyn = sanitizeDynamicEntry(kind, raw, playerNeili, options);
  if (!dyn) return null;
  if (!compendiumLookup && typeof raw.id === 'string' && raw.id.trim() && !raw.id.startsWith('dyn_')) {
    dyn.id = raw.id.trim();
  }
  if (hasBlacklistedTerm(cleanName, options)) guardNotes.push(`动态${kind === 'gear' ? '装备' : '物品'}含禁词已清洗：${cleanName}`);
  return kind === 'gear' ? sanitizeGearEntry(dyn, null, options) : buildItemEntry(dyn, null, 5, options);
}

export function sanitizeDynamicEntry(kind, raw, playerNeili = 0, options = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const xianxia = isXianxiaContext(options);
  const rawName = stripLayerSuffix(raw.name || '');
  if (!rawName || !normalizeName(rawName)) return null;
  const safeName = hasBlacklistedTerm(rawName, options)
    ? (kind === 'gear' ? (xianxia ? '无名古朴法器' : '无名精铁器') : (xianxia ? '散修丹散' : '江湖药散'))
    : rawName;
  const cleanText = (v) => { const s = stripLayerSuffix(String(v || '')); return hasBlacklistedTerm(s, options) ? '' : s; };

  if (kind === 'gear') {
    const weaponSet = xianxia ? XIANXIA_WEAPONS : VALID_WEAPONS;
    const traitSet = xianxia ? XIANXIA_GEAR_TRAIT_SET : VALID_GEAR_TRAIT_SET;
    const slot = VALID_EQUIP_SLOTS.has(raw.slot) ? raw.slot : 'weapon';
    let effectiveRawTier = raw.tier;
    if (xianxia) {
      const descText = `${safeName} ${cleanText(raw.summary)}`;
      const mentionsMid = /中品/.test(descText) && !/上品|顶阶|极品/.test(descText);
      const rawTierStr = stripLayerSuffix(raw.tier || '');
      if (/中品/.test(rawTierStr) || (mentionsMid && (!rawTierStr || rawTierStr === '下品法器' || rawTierStr === '上品法器'))) {
        effectiveRawTier = '中品法器';
      }
    }
    const tier = resolveTierByNeili(effectiveRawTier, playerNeili, options);
    const bounds = GEAR_TIER_BOUNDS[tier];
    const src = (raw.stats && typeof raw.stats === 'object' && !Array.isArray(raw.stats)) ? raw.stats : {};
    const stats = {};
    const traits = [...new Set((Array.isArray(src.traits) ? src.traits : (Array.isArray(raw.traits) ? raw.traits : [])).filter((t) => typeof t === 'string' && traitSet.has(t)))];
    if (traits.length > 0) stats.traits = traits;
    if (slot === 'weapon') {
      const wt = src.weaponType ?? raw.weaponType;
      stats.weaponType = weaponSet.has(wt) ? wt : (xianxia ? '法器' : '拳脚');
      stats.atk = clamp(Math.round(Number(src.atk ?? raw.atk ?? bounds.weapon.atk[0]) || bounds.weapon.atk[0]), ...bounds.weapon.atk);
      stats.rollMod = clamp(Math.round(Number(src.rollMod ?? raw.rollMod ?? bounds.weapon.rollMod[0]) || 0), ...bounds.weapon.rollMod);
    } else if (slot === 'armor') {
      stats.def = clamp(Math.round(Number(src.def ?? raw.def ?? bounds.armor.def[0]) || bounds.armor.def[0]), ...bounds.armor.def);
      stats.maxHpBonus = clamp(Math.round(Number(src.maxHpBonus ?? raw.maxHpBonus ?? bounds.armor.maxHpBonus[0]) || 0), ...bounds.armor.maxHpBonus);
      stats.stealthMod = clamp(Math.round(Number(src.stealthMod ?? raw.stealthMod ?? 0) || 0), ...bounds.armor.stealthMod);
    } else {
      const accAliasMap = [
        ['neiliBonus', ['neiliBonus', 'neili', 'mana']],
        ['compBonus', ['compBonus', 'comprehension', 'spirit']],
        ['def', ['def']],
        ['maxHpBonus', ['maxHpBonus', 'hp']],
        ['karmaBonus', ['karmaBonus']],
        ['notorietyMod', ['notorietyMod']]
      ];
      let count = 0;
      for (const [key, aliases] of accAliasMap) {
        if (count >= bounds.accessory.maxCount) break;
        const rawVal = aliases.map((a) => src[a] ?? raw[a]).find((v) => v !== undefined && v !== null && Number.isFinite(Number(v)));
        if (rawVal === undefined) continue;
        if (key === 'notorietyMod') {
          const val = clamp(Math.round(Number(rawVal)), ...bounds.accessory.notorietyRange);
          if (val !== 0) {
            stats[key] = val;
            count += 1;
          }
        } else {
          const statMax = key === 'maxHpBonus' ? bounds.accessory.statMax * 3 : bounds.accessory.statMax;
          const val = clamp(Math.round(Number(rawVal)), 0, statMax);
          if (val > 0) {
            stats[key] = val;
            count += 1;
          }
        }
      }
      if (count === 0) {
        Object.assign(stats, inferAccessoryFallbackStats(safeName, tier));
      }
    }
    const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
    const id = rawId.startsWith('dyn_eq_') ? rawId : `dyn_eq_${normalizeName(safeName) || 'gear'}`;
    const bonus = Math.round(Number(raw.gearBonus));
    return { id, name: safeName, slot, tier, gearBonus: Number.isFinite(bonus) ? Math.max(0, bonus) : (stats.atk || stats.def || 5) * 4, stats, summary: cleanText(raw.summary) };
  }

  const mappedCat = xianxia ? (ITEM_CATEGORY_ALIAS[raw.category] || raw.category) : raw.category;
  const category = VALID_ITEM_CATEGORIES.has(mappedCat) ? mappedCat : inferFallbackItemCategory(safeName);
  const rawEffects = (raw.effects && typeof raw.effects === 'object' && !Array.isArray(raw.effects)) ? raw.effects : {};
  const effects = {};
  if (rawEffects.attrDelta && typeof rawEffects.attrDelta === 'object' && !Array.isArray(rawEffects.attrDelta)) {
    const ad = {};
    const caps = { neili: [-18, 18], lingli: [-80, 80], hp: [-120, 120], injury: [-60, 60], comprehension: [-20, 20], lifespan: [-50, 50] };
    for (const [k, v] of Object.entries(rawEffects.attrDelta)) {
      if (Number.isFinite(Number(v))) ad[k] = clamp(Math.round(Number(v)), ...(caps[k] || [-100, 100]));
    }
    if (Object.keys(ad).length > 0) effects.attrDelta = ad;
  }
  const rawBuff = (rawEffects.nextRollBuff && typeof rawEffects.nextRollBuff === 'object' && !Array.isArray(rawEffects.nextRollBuff))
    ? rawEffects.nextRollBuff
    : (rawEffects.combatBuff && typeof rawEffects.combatBuff === 'object' && !Array.isArray(rawEffects.combatBuff) ? rawEffects.combatBuff : null);
  if (rawBuff) {
    const ac = typeof rawBuff.actionClass === 'string' && VALID_BUFF_ACTIONS.has(rawBuff.actionClass) ? rawBuff.actionClass : null;
    effects.nextRollBuff = { rollMod: clamp(Math.round(Number(rawBuff.rollMod) || 0), -2, 2), tag: cleanText(rawBuff.tag) || '器物助势', ...(ac ? { actionClass: ac } : {}) };
  }
  if (typeof rawEffects.unlockArtId === 'string' && rawEffects.unlockArtId.trim()) effects.unlockArtId = rawEffects.unlockArtId.trim();
  const rawId = typeof raw.id === 'string' ? raw.id.trim() : '';
  const quality = xianxia ? extractItemQuality({ ...raw, name: safeName, summary: cleanText(raw.summary) }, options) : null;
  const qSuf = xianxia && quality && ITEM_QUALITY_ID_SUFFIX[quality] ? `_q_${ITEM_QUALITY_ID_SUFFIX[quality]}` : '';
  const id = rawId.startsWith('dyn_item_') ? rawId : `dyn_item_${normalizeName(safeName) || 'item'}${qSuf}`;
  const useMode = VALID_ITEM_USE_MODES.has(raw.useMode) ? raw.useMode : (category === 'manual' ? 'study' : (category === 'curio' ? 'curio' : (effects.nextRollBuff ? 'combat_buff' : 'instant')));
  const cue = cleanText(raw.narrativeCue), hint = cleanText(raw.effectHint);
  return {
    id, name: safeName, category,
    ...(quality ? { quality } : {}),
    ...(raw.qualityApplied ? { qualityApplied: true } : {}),
    qty: raw.unique ? 1 : clamp(Math.round(Number(raw.qty) || 1), 1, 99),
    ...(raw.unique ? { unique: true } : {}), useMode,
    ...(raw.req && typeof raw.req === 'object' && !Array.isArray(raw.req) ? { req: cloneJson(raw.req) } : {}),
    ...(Object.keys(effects).length > 0 ? { effects } : {}),
    ...(cue ? { narrativeCue: cue } : {}), ...(hint ? { effectHint: hint } : {}), summary: cleanText(raw.summary)
  };
}

export function computeDerivedStats(dossier, options = {}) {
  const out = {
    totalAtk: 0,
    totalDef: 0,
    maxHpBonus: 0,
    combatRollMod: 0,
    stealthRollMod: 0,
    neiliBonus: 0,
    compBonus: 0,
    karmaBonus: 0,
    notorietyMod: 0,
    spiritBonus: 0,
    lifespanBonus: 0,
    traitBonuses: {
      armorPiercing: 0,
      cultivateBonus: 0,
      stealthBonus: 0,
      injuryResist: 0
    }
  };
  const xianxia = isXianxiaContext(options);
  const eq = dossier?.equipment;
  const useXianxiaMultiGear = xianxia && (Array.isArray(dossier?.activeGears) || Array.isArray(options?.tempGears));

  const applyGearTraits = (gear, s) => {
    const mergedTraits = new Set([
      ...(Array.isArray(gear.traits) ? gear.traits : []),
      ...(Array.isArray(s?.traits) ? s.traits : [])
    ]);
    for (const trait of mergedTraits) {
      if (typeof trait !== 'string') continue;
      if (trait.includes('破甲') || trait.includes('利刃') || trait.includes('断金')) {
        out.traitBonuses.armorPiercing += 4;
      }
      if (trait.includes('聚灵') || trait.includes('温养')) {
        out.traitBonuses.cultivateBonus += 0.1;
      }
      if (trait.includes('敛息') || trait.includes('隐匿') || trait.includes('御风')) {
        out.traitBonuses.stealthBonus += 1;
      }
      if (trait.includes('护体') || trait.includes('固本') || trait.includes('反震')) {
        out.traitBonuses.injuryResist += 1;
      }
    }
  };

  if (useXianxiaMultiGear) {
    const seenIds = new Set();
    const seenNames = new Set();
    const gearsToCalc = [];
    const addGear = (g) => {
      if (!g || typeof g !== 'object') return;
      const gid = typeof g.id === 'string' && g.id.trim() ? g.id.trim() : '';
      const gnorm = typeof g.name === 'string' && g.name.trim() ? normalizeName(g.name) : '';
      if ((gid && seenIds.has(gid)) || (gnorm && seenNames.has(gnorm))) return;
      if (gid) seenIds.add(gid);
      if (gnorm) seenNames.add(gnorm);
      gearsToCalc.push(g);
    };
    const baseGears = Array.isArray(dossier?.activeGears)
      ? dossier.activeGears
      : [eq?.weapon, eq?.armor, eq?.accessory].filter(Boolean);
    baseGears.forEach(addGear);
    if (Array.isArray(options?.tempGears)) options.tempGears.forEach(addGear);

    const atks = [];
    const defs = [];
    const hps = [];
    for (const gear of gearsToCalc) {
      const s = gear.stats;
      if (s && typeof s === 'object') {
        const atk = Number(s.atk) || 0;
        const def = Number(s.def) || 0;
        const hp = Number(s.maxHpBonus) || 0;
        if (atk > 0) atks.push(atk);
        if (def > 0) defs.push(def);
        if (hp > 0) hps.push(hp);
        out.combatRollMod += Number(s.rollMod) || 0;
        out.stealthRollMod += Number(s.stealthMod) || 0;
        out.neiliBonus += Number(s.neiliBonus) || 0;
        out.compBonus += Number(s.compBonus) || 0;
        out.karmaBonus += Number(s.karmaBonus) || 0;
        out.notorietyMod += Number(s.notorietyMod) || 0;
      }
      applyGearTraits(gear, s);
    }
    atks.sort((a, b) => b - a);
    defs.sort((a, b) => b - a);
    hps.sort((a, b) => b - a);
    out.totalAtk = atks.length > 0 ? Math.round(atks[0] + atks.slice(1).reduce((s, v) => s + v, 0) * 0.35) : 0;
    out.totalDef = defs.length > 0 ? Math.round(defs[0] + defs.slice(1).reduce((s, v) => s + v, 0) * 0.35) : 0;
    out.maxHpBonus = hps.length > 0 ? Math.round(hps[0] + hps.slice(1).reduce((s, v) => s + v, 0) * 0.35) : 0;
  } else if (eq && typeof eq === 'object') {
    for (const slot of VALID_EQUIP_SLOTS) {
      const gear = eq[slot];
      if (!gear || typeof gear !== 'object') continue;
      const s = gear.stats;
      if (s && typeof s === 'object') {
        out.totalAtk += Number(s.atk) || 0;
        out.totalDef += Number(s.def) || 0;
        out.maxHpBonus += Number(s.maxHpBonus) || 0;
        out.combatRollMod += Number(s.rollMod) || 0;
        out.stealthRollMod += Number(s.stealthMod) || 0;
        out.neiliBonus += Number(s.neiliBonus) || 0;
        out.compBonus += Number(s.compBonus) || 0;
        out.karmaBonus += Number(s.karmaBonus) || 0;
        out.notorietyMod += Number(s.notorietyMod) || 0;
      }
      applyGearTraits(gear, s);
    }
  }
  if (xianxia) {
    const activeId = dossier?.neigong?.activeId;
    const learned = Array.isArray(dossier?.neigong?.learned) ? dossier.neigong.learned : [];
    const activeNg = activeId ? learned.find((n) => n && n.id === activeId) : null;
    const ps = activeNg?.passiveStats;
    if (ps && typeof ps === 'object') {
      out.totalAtk += Number(ps.atk) || 0;
      out.totalDef += Number(ps.def) || 0;
      out.maxHpBonus += Number(ps.maxHpBonus) || 0;
      out.spiritBonus += Number(ps.spiritBonus) || 0;
      out.lifespanBonus += Number(ps.lifespanBonus) || 0;
    }
  }
  out.combatRollMod = clamp(out.combatRollMod, -2, 2);
  out.stealthRollMod = clamp(out.stealthRollMod, -1, 2);
  out.traitBonuses.armorPiercing = clamp(out.traitBonuses.armorPiercing, 0, 6);
  out.traitBonuses.cultivateBonus = Number(clamp(out.traitBonuses.cultivateBonus, 0, 0.25).toFixed(2));
  out.traitBonuses.stealthBonus = clamp(out.traitBonuses.stealthBonus, 0, 2);
  out.traitBonuses.injuryResist = clamp(out.traitBonuses.injuryResist, 0, 2);
  return out;
}

export function resolveInvokedBagGears(playerInput, gameState, story = null) {
  const inputText = typeof playerInput === 'string' ? playerInput.trim() : '';
  const curLingliInit = Math.max(0, Math.round(Number(gameState?.playerAttributes?.lingli ?? 0) || 0));
  if (!isXianxiaContext({ story, gameState }) || !inputText) {
    return { invokedGears: [], lingliSpent: 0, nextLingli: curLingliInit, events: [] };
  }
  const bagGears = Array.isArray(gameState?.playerDossier?.bag?.gears) ? gameState.playerDossier.bag.gears : [];
  if (bagGears.length === 0) {
    return { invokedGears: [], lingliSpent: 0, nextLingli: curLingliInit, events: [] };
  }
  const COST_PER_GEAR = 6;
  const inputNorm = normalizeName(inputText);
  const invokedGears = [];
  const events = [];
  const seenKeys = new Set();
  let curLingli = curLingliInit;
  let lingliSpent = 0;

  for (const gear of bagGears) {
    if (invokedGears.length >= 2) break;
    if (!gear || typeof gear !== 'object') continue;
    const gName = typeof gear.name === 'string' ? gear.name.trim() : '';
    const gNorm = normalizeName(gName);
    if (!gName || gNorm.length < 2) continue;
    const matched = inputText.includes(gName) || (inputNorm && inputNorm.includes(gNorm));
    if (!matched) continue;
    const dedupKey = gear.id || gNorm;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    if (curLingli < COST_PER_GEAR) {
      events.push(`灵力不足（需 ${COST_PER_GEAR} 点），未能临阵祭出储物袋法器【${gName}】`);
      continue;
    }
    curLingli -= COST_PER_GEAR;
    lingliSpent += COST_PER_GEAR;
    invokedGears.push(gear);
    events.push(`临阵祭出储物袋法器【${gName}】，耗灵力 -${COST_PER_GEAR}，本回合攻伐护体与词条同步生效`);
  }

  return { invokedGears, lingliSpent, nextLingli: curLingli, events };
}

export function absorbSpiritStone(gameState, story = null, count = 1) {
  if (!isXianxiaContext({ story, gameState })) {
    return { ok: false, reason: '当前剧本不支持汲取灵石' };
  }
  const qty = Math.max(1, Math.round(Number(count) || 1));
  const attrs = gameState?.playerAttributes || {};
  const attrMax = gameState?.playerAttributeMax || {};
  const curSilver = Number(attrs.silver ?? 0) || 0;
  if (curSilver < qty) {
    return { ok: false, reason: '灵石不足' };
  }
  const curLingli = Number(attrs.lingli ?? 0) || 0;
  const storyLingliDef = Array.isArray(story?.globalAttributes)
    ? story.globalAttributes.find((a) => a && a.key === 'lingli')
    : null;
  const maxLingli = (attrMax.lingli !== undefined && attrMax.lingli !== null && Number.isFinite(Number(attrMax.lingli)))
    ? Number(attrMax.lingli)
    : ((storyLingliDef?.max !== undefined && storyLingliDef?.max !== null && Number.isFinite(Number(storyLingliDef.max)))
      ? Number(storyLingliDef.max)
      : 40);
  if (curLingli >= maxLingli) {
    return { ok: false, reason: '灵力已满，无须汲取灵石' };
  }
  const perStone = Math.max(25, Math.round(maxLingli * 0.5));
  const nextLingli = Math.min(maxLingli, curLingli + perStone * qty);
  const gainedLingli = nextLingli - curLingli;
  const nextSilver = curSilver - qty;
  return {
    ok: true,
    spentSilver: qty,
    gainedLingli,
    nextLingli,
    maxLingli,
    nextSilver,
    nextAttributes: { ...attrs, silver: nextSilver, lingli: nextLingli },
    itemEvent: `指尖捏碎${qty}块下品灵石汲取灵气，灵力恢复+${gainedLingli}（当前${nextLingli}/${maxLingli}）`
  };
}

const ATTR_ZH_LABEL = { hp: '气血', injury: '内伤', neili: '内力', lingli: '灵力', comprehension: '悟性', silver: '银两', lifespan: '寿元', reputation: '声望', karma: '善恶', notoriety: '恶名' };
const XIANXIA_ATTR_ZH_LABEL = { hp: '气血', injury: '丹毒', neili: '法力', lingli: '灵力', comprehension: '神识', silver: '灵石', lifespan: '寿元', reputation: '道号声望', karma: '煞气', notoriety: '追杀风声' };

function applyDossierItemUse(dossier, itemId, gameState = {}, compendiumLookup = null, options = {}) {
  const effOptions = (options && Object.keys(options).length > 0) ? options : { storyId: gameState?.storyId, genre: gameState?.genre };
  const xianxia = isXianxiaContext(effOptions);
  const attrLabels = xianxia ? XIANXIA_ATTR_ZH_LABEL : ATTR_ZH_LABEL;
  const nextDossier = sanitizePlayerDossier(dossier, effOptions);
  const nextAttributes = cloneJson(gameState?.playerAttributes || {});
  const nextAttributeMax = cloneJson(gameState?.playerAttributeMax || {});
  const lookup = compendiumLookup || gameState?.compendiumLookup || null;
  const fail = (reason) => ({ ok: false, reason, nextDossier, nextAttributes, nextAttributeMax, activeBuffsDelta: null, unlockedArt: null, unlockedBlueprint: null, pendingRefinementDelta: null, itemEvent: '', guardNotes: [reason] });

  const idx = nextDossier.bag.items.findIndex((i) => i.id === itemId || normalizeName(i.name) === normalizeName(itemId || ''));
  if (idx === -1 || (nextDossier.bag.items[idx].qty || 0) < 1) return fail('行囊中未找到可用物品');

  const item = nextDossier.bag.items[idx];
  const req = item.req && typeof item.req === 'object' ? item.req : {};
  const reqNeili = Number(req.minNeili ?? req.neili ?? 0) || 0;
  const reqComp = Number(req.minComp ?? req.comprehension ?? 0) || 0;
  if ((Number(nextAttributes.neili ?? 0) || 0) < reqNeili) return fail(`${xianxia ? '法力' : '内力'}不足（需 ${reqNeili}）`);
  if ((Number(nextAttributes.comprehension ?? 0) || 0) < reqComp) return fail(`${xianxia ? '神识' : '悟性'}不足（需 ${reqComp}）`);

  const guardNotes = [];
  const summaryParts = [];
  if (!(item.category === 'curio' && item.useMode === 'curio')) {
    item.qty -= 1;
    if (item.qty <= 0) nextDossier.bag.items.splice(idx, 1);
  }

  const effects = item.effects && typeof item.effects === 'object' ? item.effects : {};
  let pendingRefinementDelta = null;
  const effectiveHpMax = (Number(nextAttributeMax?.hp ?? 100) || 100) + computeDerivedStats(nextDossier, effOptions).maxHpBonus;
  if (effects.attrDelta && typeof effects.attrDelta === 'object') {
    for (const [k, rawDelta] of Object.entries(effects.attrDelta)) {
      const delta = Math.round(Number(rawDelta) || 0);
      if (!delta) continue;
      if (xianxia && k === 'neili' && delta > 0) {
        pendingRefinementDelta = { neili: delta, sourceItemName: item.name };
        summaryParts.push(`药力待炼化(修为+${delta})`);
        continue;
      }
      const cur = Number(nextAttributes[k] ?? 0) || 0;
      const capMax = k === 'hp' ? effectiveHpMax : Number(nextAttributeMax?.[k]);
      if (k === 'lifespan' && delta > 0) {
        const nextVal = Math.max(0, cur + delta);
        nextAttributes[k] = nextVal;
        if (Number.isFinite(capMax) && nextVal > capMax) nextAttributeMax[k] = nextVal;
      } else {
        nextAttributes[k] = Number.isFinite(capMax) ? clamp(cur + delta, 0, capMax) : Math.max(0, cur + delta);
      }
      summaryParts.push(`${attrLabels[k] || k}${delta > 0 ? `+${delta}` : delta}`);
    }
  }

  let activeBuffsDelta = null;
  const buffSpec = (effects.nextRollBuff && typeof effects.nextRollBuff === 'object')
    ? effects.nextRollBuff
    : (effects.combatBuff && typeof effects.combatBuff === 'object' ? effects.combatBuff : null);
  if (buffSpec) {
    const rollMod = clamp(Math.round(Number(buffSpec.rollMod) || 0), -2, 3);
    const tag = stripLayerSuffix(buffSpec.tag || '') || item.name;
    const ac = typeof buffSpec.actionClass === 'string' && VALID_BUFF_ACTIONS.has(buffSpec.actionClass) ? buffSpec.actionClass : null;
    activeBuffsDelta = { rollMod, tag, sourceItemId: item.id, sourceItemName: item.name, ...(ac ? { actionClass: ac } : {}) };
    summaryParts.push(`下次检定${rollMod >= 0 ? `+${rollMod}` : rollMod}`);
  }

  let unlockedArt = null;
  let matchedCompArt = false;
  if (effects.unlockArtId) {
    const compM = lookupCompendium(lookup, 'martial', effects.unlockArtId);
    const compN = compM ? null : lookupCompendium(lookup, 'neigong', effects.unlockArtId);
    if (compM) {
      matchedCompArt = true;
      const entry = buildMartialEntry({ ...compM, layer: 1 }, compM, effOptions);
      if (entry && !nextDossier.martialArts.some((a) => a.id === entry.id || normalizeName(a.name) === normalizeName(entry.name))) {
        nextDossier.martialArts.push(entry);
        unlockedArt = { kind: 'martial', entry };
        summaryParts.push(`领悟「${entry.name}」`);
      } else if (entry) guardNotes.push(`已习得「${entry.name}」`);
    } else if (compN) {
      matchedCompArt = true;
      const entry = buildNeigongEntry({ ...compN, layer: 1 }, compN, effOptions);
      if (entry && !nextDossier.neigong.learned.some((n) => n.id === entry.id || normalizeName(n.name) === normalizeName(entry.name))) {
        nextDossier.neigong.learned.push(entry);
        if (!nextDossier.neigong.activeId) nextDossier.neigong.activeId = entry.id;
        unlockedArt = { kind: 'neigong', entry };
        summaryParts.push(`领悟「${entry.name}」`);
      } else if (entry) guardNotes.push(`已习得「${entry.name}」`);
    } else {
      guardNotes.push(`未在典籍库找到${xianxia ? '功法' : '武学'}「${effects.unlockArtId}」`);
    }
  }

  let unlockedBlueprint = null;
  if (item.category === 'manual' && !unlockedArt && !matchedCompArt && (xianxia || BLUEPRINT_MANUAL_NAME_RE.test(item.name))) {
    const bp = sanitizeBlueprintEntry({
      id: item.id ? `bp_${item.id}` : undefined,
      name: item.name,
      kind: inferBlueprintKind(item.name, item.summary || item.effectHint || ''),
      summary: item.summary || item.effectHint || ''
    });
    if (bp) {
      if (!Array.isArray(nextDossier.blueprints)) nextDossier.blueprints = [];
      const bpNorm = normalizeName(bp.name);
      const exists = nextDossier.blueprints.some((b) => b && (b.id === bp.id || normalizeName(b.name) === bpNorm));
      if (exists) {
        guardNotes.push(`已掌握「${bp.name}」`);
      } else {
        if (nextDossier.blueprints.length < 40) nextDossier.blueprints.push(bp);
        unlockedBlueprint = bp;
        const kindLabel = XIANXIA_BLUEPRINT_KIND_LABELS[bp.kind] || '图谱';
        summaryParts.push(`收录${kindLabel}「${bp.name}」`);
      }
    }
  }

  const head = summaryParts.length > 0 ? `使用「${item.name}」（${summaryParts.join('，')}）` : `使用「${item.name}」`;
  const itemEvent = item.narrativeCue ? `${head}：${item.narrativeCue}` : head;
  return { ok: true, reason: '', nextDossier, nextAttributes, nextAttributeMax, activeBuffsDelta, unlockedArt, unlockedBlueprint, pendingRefinementDelta, itemEvent, guardNotes };
}

export function useDossierItem(...args) {
  return applyDossierItemUse(...args);
}

function resolveAutoItemEffects(item, compendiumLookup, predicate) {
  const itemName = typeof item?.name === 'string' ? item.name.trim() : '';
  const ownEffects = item?.effects && typeof item.effects === 'object' ? item.effects : null;
  const hasOwn = Boolean(predicate(ownEffects));
  const compItem = !hasOwn ? lookupCompendium(compendiumLookup, 'item', item?.id, itemName) : null;
  const compEffects = compItem?.effects && typeof compItem.effects === 'object' ? compItem.effects : null;
  const hasComp = !hasOwn && Boolean(predicate(compEffects));
  return {
    matched: hasOwn || hasComp,
    needsHydrate: !hasOwn && hasComp,
    ownEffects,
    compEffects
  };
}

function hydrateDossierItemEffects(dossier, item, compEffects, ownEffects) {
  if (!compEffects) return dossier;
  const itemName = typeof item?.name === 'string' ? item.name.trim() : '';
  const cloned = cloneJson(dossier);
  const targetIdx = cloned?.bag?.items?.findIndex(
    (b) => b && (b.id === item?.id || normalizeName(b.name) === normalizeName(itemName))
  );
  if (targetIdx >= 0) {
    cloned.bag.items[targetIdx].effects = {
      ...compEffects,
      ...(ownEffects || {})
    };
  }
  return cloned;
}

function pushPendingItemEvent(list, text, limit = 5) {
  const next = Array.isArray(list) ? [...list, text] : [text];
  return next.length > limit ? next.slice(-limit) : next;
}

const COMBAT_ITEM_USE_INTENT_RE = /使用|激发|催动|祭出|祭起|拍出|掷出|打出|扔出|引爆|贴上|捏碎|吞服|服下|饮下|用出|甩出|亮出|施展|反打|硬抗/;
const COMBAT_ITEM_NON_USE_PREFIX_RE = /画|制|炼|买|购|卖|售|换|收购|打听|询问|研究|查看|清点|收起|收入|放进|藏|丢弃|弃置/;
const COMBAT_ITEM_FORCE_USE_PREFIX_RE = /激发|催动|祭出|祭起|拍出|掷出|打出|扔出|引爆|反打|硬抗|使用|用出|甩出/;

export function autoUseMentionedCombatItems(gameState, playerInput, compendiumLookup = null, options = null) {
  const baseActiveBuffs = Array.isArray(gameState?.activeBuffs) ? gameState.activeBuffs : [];
  const basePendingItemEvents = Array.isArray(gameState?.pendingItemEvents) ? gameState.pendingItemEvents : [];
  const noopResult = () => ({
    usedItems: [],
    nextDossier: gameState?.playerDossier,
    nextAttributes: gameState?.playerAttributes,
    nextAttributeMax: gameState?.playerAttributeMax,
    nextActiveBuffs: baseActiveBuffs,
    nextPendingItemEvents: basePendingItemEvents
  });

  if (typeof playerInput !== 'string' || !playerInput.trim() || !Array.isArray(gameState?.playerDossier?.bag?.items)) {
    return noopResult();
  }
  if (!COMBAT_ITEM_USE_INTENT_RE.test(playerInput)) {
    return noopResult();
  }

  const effOptions = options || { storyId: gameState?.storyId, genre: gameState?.genre };
  const bagSnapshot = gameState.playerDossier.bag.items.slice();
  let curDossier = gameState.playerDossier;
  let curAttributes = gameState.playerAttributes;
  let curAttributeMax = gameState.playerAttributeMax;
  const nextActiveBuffs = baseActiveBuffs.slice();
  let nextPendingItemEvents = basePendingItemEvents.slice();
  const usedItems = [];
  const usedIds = new Set();

  for (const item of bagSnapshot) {
    if (!item || (Number(item.qty) || 0) <= 0) continue;
    const itemName = typeof item.name === 'string' ? item.name.trim() : '';
    if (itemName.length < 2) continue;

    const effectInfo = resolveAutoItemEffects(
      item,
      compendiumLookup,
      (eff) => (eff?.nextRollBuff && typeof eff.nextRollBuff === 'object') || (eff?.combatBuff && typeof eff.combatBuff === 'object')
    );
    if (!effectInfo.matched) continue;

    const pos = playerInput.indexOf(itemName);
    if (pos === -1) continue;

    const prefix = playerInput.slice(Math.max(0, pos - 6), pos);
    if (COMBAT_ITEM_NON_USE_PREFIX_RE.test(prefix) && !COMBAT_ITEM_FORCE_USE_PREFIX_RE.test(prefix)) {
      continue;
    }

    const dedupKey = item.id || itemName;
    if (usedIds.has(dedupKey)) continue;

    const dossierForUse = effectInfo.needsHydrate
      ? hydrateDossierItemEffects(curDossier, item, effectInfo.compEffects, effectInfo.ownEffects)
      : curDossier;

    const curState = {
      ...gameState,
      playerAttributes: curAttributes,
      playerAttributeMax: curAttributeMax
    };
    const useRes = applyDossierItemUse(dossierForUse, item.id || itemName, curState, compendiumLookup, effOptions);
    if (useRes.ok && useRes.activeBuffsDelta) {
      usedIds.add(dedupKey);
      curDossier = useRes.nextDossier;
      curAttributes = useRes.nextAttributes;
      curAttributeMax = useRes.nextAttributeMax;
      nextActiveBuffs.push({
        id: `buff_auto_${Date.now()}_${usedItems.length}_${Math.random().toString(16).slice(2, 6)}`,
        actionClass: useRes.activeBuffsDelta.actionClass || 'all',
        label: useRes.activeBuffsDelta.tag || useRes.activeBuffsDelta.sourceItemName || itemName,
        ...useRes.activeBuffsDelta
      });
      nextPendingItemEvents = pushPendingItemEvent(
        nextPendingItemEvents,
        `${useRes.itemEvent}（已自动扣除并计入本轮检定，切勿在 dossierChanges.consumeItems 中重复扣除）`
      );
      usedItems.push({
        id: item.id,
        name: item.name,
        rollMod: useRes.activeBuffsDelta.rollMod,
        tag: useRes.activeBuffsDelta.tag
      });
    }
  }

  return {
    usedItems,
    nextDossier: curDossier,
    nextAttributes: curAttributes,
    nextAttributeMax: curAttributeMax,
    nextActiveBuffs,
    nextPendingItemEvents
  };
}

const MEDITATION_REFINE_RE = /打坐|吐纳|闭关|炼化|运转|吸收药力|修炼|调息|引气/;

export function refinePendingMeditationPower(gameState, playerInput, options = null) {
  const effOptions = options || { storyId: gameState?.storyId, genre: gameState?.genre };
  const xianxia = isXianxiaContext(effOptions);
  const pendingNeili = Math.max(0, Math.round(Number(gameState?.pendingRefinement?.neili || 0)));
  if (!xianxia || pendingNeili <= 0 || typeof playerInput !== 'string' || !MEDITATION_REFINE_RE.test(playerInput)) {
    return {
      refined: false,
      gained: 0,
      cappedAtMajor: false,
      majorCap: Infinity,
      nextAttributes: gameState?.playerAttributes,
      nextPendingRefinement: gameState?.pendingRefinement ?? null,
      eventText: ''
    };
  }
  const nextAttributes = cloneJson(gameState?.playerAttributes || {});
  const curNeili = Number(nextAttributes.neili || 0);
  const attrMax = Number(gameState?.playerAttributeMax?.neili ?? 300);
  const majorCap = getXianxiaMajorBreakthroughCap(curNeili);
  const effectiveCap = Math.min(Number.isFinite(attrMax) ? attrMax : Infinity, majorCap);
  const nextNeili = clamp(curNeili + pendingNeili, curNeili, effectiveCap);
  const gained = Math.max(0, nextNeili - curNeili);
  const cappedAtMajor = (curNeili + pendingNeili) > majorCap;
  nextAttributes.neili = nextNeili;
  const nextPendingRefinement = null;
  const eventText = cappedAtMajor
    ? `本次打坐炼化丹药药力（修为+${gained}），已抵当前大境界圆满瓶颈（${majorCap}），须闭关冲关方能破境（系统已精确结算，切勿在 attributeChanges 中重复加算丹药修为）`
    : `本次打坐已将体内丹药药力尽数炼化（修为+${gained}）（系统已精确结算，切勿在 attributeChanges 中重复加算丹药修为）`;
  return {
    refined: true,
    gained,
    cappedAtMajor,
    majorCap,
    nextAttributes,
    nextPendingRefinement,
    eventText
  };
}

const PILL_CONSUME_INTENT_RE = /服下|吃下|吞服|服用|吞下|吃掉|饮下|炼化/;
const PILL_NON_CONSUME_PREFIX_RE = /炼制|炼丹|开炉|买|购|卖|售|换|收购|打听|询问|研究|查看|清点|收起|丢弃|弃置/;
const PILL_FORCE_CONSUME_PREFIX_RE = /服下|吃下|吞服|服用|吞下|吃掉|饮下/;
const CN_PILL_NUM_MAP = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5 };

function parseMentionedPillCount(prefix) {
  if (typeof prefix !== 'string' || !prefix) return 1;
  const m = prefix.match(/([1-5一二两三四五])\s*[颗粒枚瓶丸份剂]?$/);
  if (!m) return 1;
  return CN_PILL_NUM_MAP[m[1]] || Number(m[1]) || 1;
}

export function autoConsumeMentionedPills(gameState, playerInput, compendiumLookup = null, options = null) {
  const basePendingItemEvents = Array.isArray(gameState?.pendingItemEvents) ? gameState.pendingItemEvents : [];
  const basePendingRefinement = gameState?.pendingRefinement && typeof gameState.pendingRefinement === 'object'
    ? cloneJson(gameState.pendingRefinement)
    : null;
  const noopResult = () => ({
    consumedPills: [],
    nextDossier: gameState?.playerDossier,
    nextAttributes: gameState?.playerAttributes,
    nextAttributeMax: gameState?.playerAttributeMax,
    nextPendingRefinement: basePendingRefinement,
    nextPendingItemEvents: basePendingItemEvents
  });

  if (typeof playerInput !== 'string' || !playerInput.trim() || !Array.isArray(gameState?.playerDossier?.bag?.items)) {
    return noopResult();
  }
  if (!PILL_CONSUME_INTENT_RE.test(playerInput)) {
    return noopResult();
  }

  const effOptions = options || { storyId: gameState?.storyId, genre: gameState?.genre };
  const bagSnapshot = gameState.playerDossier.bag.items.slice();
  let curDossier = gameState.playerDossier;
  let curAttributes = gameState.playerAttributes;
  let curAttributeMax = gameState.playerAttributeMax;
  let curPendingRefinement = basePendingRefinement;
  let nextPendingItemEvents = basePendingItemEvents.slice();
  const consumedPills = [];
  const consumedIds = new Set();

  for (const item of bagSnapshot) {
    if (!item || (Number(item.qty) || 0) <= 0 || item.category !== 'consumable') continue;
    const itemName = typeof item.name === 'string' ? item.name.trim() : '';
    if (itemName.length < 2) continue;

    const effectInfo = resolveAutoItemEffects(
      item,
      compendiumLookup,
      (eff) => eff?.attrDelta && typeof eff.attrDelta === 'object' && Object.keys(eff.attrDelta).length > 0
    );
    if (!effectInfo.matched) continue;

    const pos = playerInput.indexOf(itemName);
    if (pos === -1) continue;

    const prefix = playerInput.slice(Math.max(0, pos - 6), pos);
    if (PILL_NON_CONSUME_PREFIX_RE.test(prefix) && !PILL_FORCE_CONSUME_PREFIX_RE.test(prefix)) {
      continue;
    }

    const dedupKey = item.id || itemName;
    if (consumedIds.has(dedupKey)) continue;

    const liveItem = curDossier?.bag?.items?.find((b) => b && (b.id === item.id || normalizeName(b.name) === normalizeName(itemName)));
    const availQty = Math.max(0, Math.round(Number(liveItem?.qty) || 0));
    if (availQty <= 0) continue;

    const reqCount = clamp(parseMentionedPillCount(prefix), 1, Math.min(availQty, 5));
    let actualCount = 0;
    let totalPendingNeili = 0;
    let lastItemEvent = '';

    for (let i = 0; i < reqCount; i += 1) {
      const dossierForUse = effectInfo.needsHydrate
        ? hydrateDossierItemEffects(curDossier, item, effectInfo.compEffects, effectInfo.ownEffects)
        : curDossier;

      const curState = {
        ...gameState,
        playerAttributes: curAttributes,
        playerAttributeMax: curAttributeMax
      };
      const useRes = applyDossierItemUse(dossierForUse, item.id || itemName, curState, compendiumLookup, effOptions);
      if (!useRes.ok) break;
      actualCount += 1;
      curDossier = useRes.nextDossier;
      curAttributes = useRes.nextAttributes;
      curAttributeMax = useRes.nextAttributeMax;
      lastItemEvent = useRes.itemEvent;
      if (useRes.pendingRefinementDelta?.neili > 0) {
        totalPendingNeili += useRes.pendingRefinementDelta.neili;
        const prevNeili = Math.max(0, Math.round(Number(curPendingRefinement?.neili || 0)));
        const prevSources = Array.isArray(curPendingRefinement?.sources) ? curPendingRefinement.sources : [];
        curPendingRefinement = {
          neili: prevNeili + useRes.pendingRefinementDelta.neili,
          sources: [...prevSources, useRes.pendingRefinementDelta.sourceItemName || itemName].slice(-6)
        };
      }
    }

    if (actualCount > 0) {
      consumedIds.add(dedupKey);
      const countText = actualCount > 1 ? `×${actualCount}` : '';
      const eventBase = actualCount > 1
        ? `服下「${itemName}」${countText}${totalPendingNeili > 0 ? `（累计药力待炼化：修为+${totalPendingNeili}）` : ''}`
        : lastItemEvent;
      nextPendingItemEvents = pushPendingItemEvent(
        nextPendingItemEvents,
        `${eventBase}（系统已自动扣除并精确结算，切勿在 consumeItems 或 attributeChanges 中重复扣除/加算）`
      );
      consumedPills.push({
        id: item.id,
        name: itemName,
        qty: actualCount,
        pendingNeili: totalPendingNeili
      });
    }
  }

  return {
    consumedPills,
    nextDossier: curDossier,
    nextAttributes: curAttributes,
    nextAttributeMax: curAttributeMax,
    nextPendingRefinement: curPendingRefinement,
    nextPendingItemEvents
  };
}

export function applyDossierChanges({ gameState, dossierChanges, triggerGrants = [], fateResult = null, story = null, compendiumLookup = null, options = null, playerInput = '' }) {
  const effOptions = options || { storyId: story?.id || gameState?.storyId, genre: story?.genre || gameState?.genre };
  const xianxia = isXianxiaContext(effOptions);
  const prevDossier = sanitizePlayerDossier(gameState?.playerDossier, effOptions);
  let nextDossier = cloneJson(prevDossier);
  const prevEquipment = cloneJson(prevDossier.equipment);
  const guardNotes = [];
  let sectPenalties = null;
  const isFailure = fateResult?.tier === 'failure';
  const playerNeili = Number(gameState?.playerAttributes?.neili ?? 0) || 0;
  const caps = getGearCaps(gameState, story);
  const triggerList = Array.isArray(triggerGrants) ? triggerGrants : (triggerGrants && typeof triggerGrants === 'object' ? [triggerGrants] : []);
  const batches = [
    ...triggerList.map((b) => ({ batch: b, fromTrigger: true })),
    ...(dossierChanges && typeof dossierChanges === 'object' ? [{ batch: dossierChanges, fromTrigger: false }] : [])
  ];
  const quota = { newMartial: 0, addedMoves: 0, newNeigong: 0, newGear: 0, newBlueprint: 0, itemKeys: new Set() };
  const craftGainedKeys = new Set();

  for (const { batch, fromTrigger } of batches) {
    if (!batch || typeof batch !== 'object') continue;
    if (batch.craftDelta && typeof batch.craftDelta === 'object' && !Array.isArray(batch.craftDelta)) {
      if (!nextDossier.crafts) nextDossier.crafts = sanitizeXianxiaCrafts(null);
      for (const k of XIANXIA_CRAFT_KEYS) {
        const rawDelta = Number(batch.craftDelta[k]);
        if (!Number.isFinite(rawDelta) || rawDelta === 0) continue;
        const maxGain = fromTrigger ? 30 : (isFailure ? 3 : 15);
        const clampedDelta = clamp(Math.round(rawDelta), -10, maxGain);
        if (clampedDelta !== 0) {
          nextDossier.crafts[k] = clamp((Number(nextDossier.crafts[k]) || 0) + clampedDelta, 0, XIANXIA_CRAFT_MAX);
          if (clampedDelta > 0) craftGainedKeys.add(k);
        }
      }
    }
    if (batch.sectChange && typeof batch.sectChange === 'object') {
      const sectRes = applySectAction(nextDossier, batch.sectChange, gameState, effOptions);
      nextDossier = sectRes.nextDossier;
      if (sectRes.guardNotes?.length) guardNotes.push(...sectRes.guardNotes);
      if (sectRes.penalties) sectPenalties = sectRes.penalties;
    }
    if (isFailure) {
      for (const k of ['addMartialArts', 'addNeigong', 'addGears', 'newEquipment', 'addItems', 'newItems', 'addBlueprints']) {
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
        if (!cleanName || hasBlacklistedTerm(...texts, effOptions)) { guardNotes.push(`黑名单或空名拦截武学：${rawArt.name || ''}`); continue; }
        const comp = lookupCompendium(compendiumLookup, 'martial', rawArt.id, cleanName);
        const entry = buildMartialEntry(rawArt, comp, effOptions);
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
        if (!cleanName || hasBlacklistedTerm(cleanName, rawNg.summary, rawNg.sect, effOptions)) { guardNotes.push(`黑名单或空名拦截内功：${rawNg.name || ''}`); continue; }
        const entry = buildNeigongEntry(rawNg, lookupCompendium(compendiumLookup, 'neigong', rawNg.id, cleanName), effOptions);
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

      for (const rawGear of [...(Array.isArray(batch.addGears) ? batch.addGears : []), ...(Array.isArray(batch.newEquipment) ? batch.newEquipment : [])]) {
        if (!rawGear || typeof rawGear !== 'object') continue;
        const cleanName = stripLayerSuffix(rawGear.name);
        if (!cleanName) continue;
        const comp = lookupCompendium(compendiumLookup, 'gear', rawGear.id, cleanName);
        const gear = resolveBatchDynamic('gear', rawGear, comp, playerNeili, compendiumLookup, guardNotes, effOptions);
        if (!gear) continue;
        const baseName = stripGearBracketSuffix(gear.name);
        const baseNorm = normalizeName(baseName);
        const isSameGear = (ex) => {
          if (!ex) return false;
          if (ex.id === gear.id) return true;
          return ex.slot === gear.slot && Boolean(baseNorm) && normalizeName(stripGearBracketSuffix(ex.name)) === baseNorm;
        };
        const activeList = xianxia && Array.isArray(nextDossier.activeGears) ? nextDossier.activeGears : Object.values(nextDossier.equipment);
        const existing = activeList.find(isSameGear) || nextDossier.bag.gears.find(isSameGear);
        if (existing) {
          if (computeGearPowerScore(gear.stats) > computeGearPowerScore(existing.stats)) {
            existing.name = stripGearBracketSuffix(existing.name) || existing.name;
            existing.stats = gear.stats;
            if (gear.tier) existing.tier = gear.tier;
            if (gear.summary) existing.summary = gear.summary;
            if (xianxia && Array.isArray(nextDossier.activeGears)) {
              nextDossier.equipment = syncEquipmentMirrorFromActiveGears(nextDossier.activeGears);
            }
            guardNotes.push(`法器就地升阶：「${existing.name}」`);
          } else {
            if (!existing.summary && gear.summary) existing.summary = gear.summary;
            guardNotes.push(`重复法器拦截：「${gear.name}」`);
          }
          continue;
        }
        if (GEAR_QUALITY_BRACKET_RE.test(gear.name) && baseName) {
          gear.name = baseName;
        }
        if (quota.newGear >= 2) { guardNotes.push(`单回合限额：超出获取器具上限，丢弃「${gear.name}」`); continue; }
        if (rawGear.autoEquip === true) {
          if (xianxia) {
            if (!Array.isArray(nextDossier.activeGears)) nextDossier.activeGears = [];
            const maxSlots = getXianxiaMaxActiveGears(gameState);
            if (nextDossier.activeGears.length < maxSlots) {
              nextDossier.activeGears.push(gear);
              nextDossier.equipment = syncEquipmentMirrorFromActiveGears(nextDossier.activeGears);
            } else {
              nextDossier.bag.gears.push(gear);
              guardNotes.push(`当前神识已满 ${maxSlots} 件法器，「${gear.name}」已收入储物袋`);
            }
          } else {
            const prevEquipped = nextDossier.equipment[gear.slot];
            if (prevEquipped) nextDossier.bag.gears.push({ ...prevEquipped, slot: gear.slot });
            nextDossier.equipment[gear.slot] = gear;
          }
        } else {
          nextDossier.bag.gears.push(gear);
        }
        quota.newGear += 1;
      }

      for (const rawItem of [...(Array.isArray(batch.addItems) ? batch.addItems : []), ...(Array.isArray(batch.newItems) ? batch.newItems : [])]) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const cleanName = stripLayerSuffix(rawItem.name);
        if (!cleanName) continue;
        const comp = lookupCompendium(compendiumLookup, 'item', rawItem.id, cleanName);
        const entry = resolveBatchDynamic('item', rawItem, comp, playerNeili, compendiumLookup, guardNotes, effOptions);
        if (!entry) continue;
        const stackKey = getItemStackKey(entry, xianxia);
        const quotaKey = xianxia ? stackKey : entry.id;
        if (!quota.itemKeys.has(quotaKey) && quota.itemKeys.size >= 6) { guardNotes.push(`单回合限额：超出物品种类上限，丢弃「${entry.name}」`); continue; }
        quota.itemKeys.add(quotaKey);
        const existing = xianxia
          ? nextDossier.bag.items.find((i) => getItemStackKey(i, true) === stackKey)
          : nextDossier.bag.items.find((i) => i.id === entry.id || normalizeName(i.name) === normalizeName(entry.name));
        if (existing) {
          existing.unique = existing.unique || Boolean(entry.unique);
          existing.qty = existing.unique ? 1 : existing.qty + entry.qty;
        } else {
          nextDossier.bag.items.push(entry);
        }
      }

      for (const rawBp of (Array.isArray(batch.addBlueprints) ? batch.addBlueprints : [])) {
        if (!rawBp || typeof rawBp !== 'object') continue;
        const cleanName = stripLayerSuffix(rawBp.name);
        if (!cleanName || hasBlacklistedTerm(cleanName, rawBp.summary, effOptions)) {
          guardNotes.push(`黑名单或空名拦截图谱：${rawBp.name || ''}`);
          continue;
        }
        const bp = sanitizeBlueprintEntry(rawBp);
        if (!bp) continue;
        if (!Array.isArray(nextDossier.blueprints)) nextDossier.blueprints = [];
        const bpNorm = normalizeName(bp.name);
        if (nextDossier.blueprints.some((b) => b && (b.id === bp.id || normalizeName(b.name) === bpNorm))) continue;
        if (quota.newBlueprint >= 2) {
          guardNotes.push(`单回合限额：超出图谱上限，丢弃「${bp.name}」`);
          continue;
        }
        if (nextDossier.blueprints.length < 40) {
          nextDossier.blueprints.push(bp);
          quota.newBlueprint += 1;
        }
      }
    }

    if (batch.setActiveNeigong) {
      const key = typeof batch.setActiveNeigong === 'string' ? batch.setActiveNeigong : batch.setActiveNeigong?.id;
      const ng = nextDossier.neigong.learned.find((n) => n.id === key || normalizeName(n.name) === normalizeName(key || ''));
      if (ng) nextDossier.neigong.activeId = ng.id;
      else guardNotes.push(`切换内功失败：未习得「${key || ''}」`);
    }
    if (batch.equipSlot && typeof batch.equipSlot === 'object') {
      const eqRes = equipFromBag(nextDossier, batch.equipSlot, { ...effOptions, gameState });
      if (!eqRes.ok) {
        guardNotes.push(`换装失败：${eqRes.reason || `行囊中未找到「${batch.equipSlot.name || batch.equipSlot.id || ''}」`}`);
      }
    }
    for (const c of (Array.isArray(batch.consumeItems) ? batch.consumeItems : [])) {
      if (!c || typeof c !== 'object') continue;
      const idx = findConsumeItemIndex(nextDossier.bag.items, c);
      if (idx === -1) {
        const gearIdx = findRemoveGearIndex(nextDossier.bag.gears, c);
        if (gearIdx !== -1) {
          nextDossier.bag.gears.splice(gearIdx, 1);
          continue;
        }
        guardNotes.push(`消耗校验失败：行囊无「${c.name || c.id || ''}」`);
        continue;
      }
      nextDossier.bag.items[idx].qty -= Math.max(1, Math.round(Number(c.qty ?? 1) || 1));
      if (nextDossier.bag.items[idx].qty <= 0) nextDossier.bag.items.splice(idx, 1);
    }
    for (const rg of [...(Array.isArray(batch.removeGears) ? batch.removeGears : []), ...(Array.isArray(batch.consumeGears) ? batch.consumeGears : [])]) {
      if (!rg || (typeof rg !== 'string' && typeof rg !== 'object')) continue;
      const bagIdx = findRemoveGearIndex(nextDossier.bag.gears, rg);
      if (bagIdx !== -1) {
        nextDossier.bag.gears.splice(bagIdx, 1);
        continue;
      }
      const isStr = typeof rg === 'string';
      const rgId = isStr ? rg.trim() : (typeof rg.id === 'string' ? rg.id.trim() : '');
      const rgName = isStr ? rg.trim() : (typeof rg.name === 'string' ? rg.name.trim() : '');
      const rgBaseNorm = normalizeName(stripGearBracketSuffix(rgName));
      let removedEquipped = false;
      if (xianxia && Array.isArray(nextDossier.activeGears)) {
        const activeIdx = nextDossier.activeGears.findIndex((eqGear) => eqGear && (
          (rgId && eqGear.id === rgId) || (rgBaseNorm && normalizeName(stripGearBracketSuffix(eqGear.name)) === rgBaseNorm)
        ));
        if (activeIdx !== -1) {
          nextDossier.activeGears.splice(activeIdx, 1);
          nextDossier.equipment = syncEquipmentMirrorFromActiveGears(nextDossier.activeGears);
          removedEquipped = true;
        }
      } else {
        for (const slot of VALID_EQUIP_SLOTS) {
          const eqGear = nextDossier.equipment[slot];
          if (!eqGear) continue;
          if ((rgId && eqGear.id === rgId) || (rgBaseNorm && normalizeName(stripGearBracketSuffix(eqGear.name)) === rgBaseNorm)) {
            nextDossier.equipment[slot] = null;
            removedEquipped = true;
            break;
          }
        }
      }
      if (!removedEquipped) {
        const label = isStr ? rg.trim() : (rg.name || rg.id || '');
        guardNotes.push(`移除法器校验失败：未持有「${label}」`);
      }
    }
  }

  if (xianxia && fateResult?.requiresRoll && fateResult?.actionClass === 'craft') {
    const detectedKey = detectXianxiaCraftKey(playerInput);
    if (detectedKey && !craftGainedKeys.has(detectedKey)) {
      if (!nextDossier.crafts) nextDossier.crafts = sanitizeXianxiaCrafts(null);
      const autoDelta = fateResult.tier === 'great_success' ? 4 : (fateResult.tier === 'partial_success' ? 2 : 1);
      nextDossier.crafts[detectedKey] = clamp((Number(nextDossier.crafts[detectedKey]) || 0) + autoDelta, 0, XIANXIA_CRAFT_MAX);
    }
  }

  const sync = computeSyncedGearAttr({ ...caps, prevEquipment, nextEquipment: nextDossier.equipment });
  const changed = JSON.stringify(prevDossier) !== JSON.stringify(nextDossier)
    || sync.nextGearAttr !== caps.currentGearVal || sync.nextGearMax !== caps.currentGearMax;
  return { nextDossier, nextGearAttr: sync.nextGearAttr, nextGearMax: sync.nextGearMax, guardNotes, sectPenalties, changed };
}

// ============================================================================
// 修仙功法层数联动、元数据补齐、转修重修与术法五档火候
// ============================================================================

export function computeNeigongLayerByNeili(neili, maxNeili = 150) {
  const n = Math.max(0, Number(neili) || 0);
  const cap = Math.max(1, Number(maxNeili) || 150);
  if (n >= cap) return 9;
  return clamp(Math.floor((n / cap) * 8) + 1, 1, 9);
}

export function enrichNeigongSpec(ng, compendiumLookup = null) {
  if (!ng || typeof ng !== 'object') return null;
  const comp = lookupCompendium(compendiumLookup, 'neigong', ng.id, ng.name);
  const tierNumRaw = ng.tierNum ?? comp?.tierNum;
  const maxNeiliRaw = ng.maxNeili ?? comp?.maxNeili;
  const rateRaw = ng.cultivationRate ?? comp?.cultivationRate;
  const btRaw = ng.breakthroughMod ?? comp?.breakthroughMod;
  const passiveStats = sanitizeNeigongPassiveStats(ng.passiveStats ?? comp?.passiveStats);
  const rollBonus = sanitizeNeigongRollBonus(ng.rollBonus ?? comp?.rollBonus);
  const meditateSideEffect = sanitizeNeigongMeditateSideEffect(ng.meditateSideEffect ?? comp?.meditateSideEffect);
  const requirements = sanitizeNeigongRequirements(ng.requirements ?? comp?.requirements);
  const tier = stripLayerSuffix(String(ng.tier || comp?.tier || ''));
  const element = stripLayerSuffix(String(ng.element || comp?.element || ''));
  return {
    ...ng,
    sect: stripLayerSuffix(ng.sect || comp?.sect || '') || '散修',
    summary: stripLayerSuffix(ng.summary || comp?.summary || ''),
    tierNum: Number.isFinite(Number(tierNumRaw)) ? clamp(Math.round(Number(tierNumRaw)), 1, 9) : 1,
    ...(tier ? { tier } : {}),
    ...(element ? { element } : {}),
    maxNeili: Number.isFinite(Number(maxNeiliRaw)) && Number(maxNeiliRaw) > 0 ? Math.round(Number(maxNeiliRaw)) : 150,
    cultivationRate: Number.isFinite(Number(rateRaw)) && Number(rateRaw) > 0 ? Number(rateRaw) : 1.0,
    breakthroughMod: Number.isFinite(Number(btRaw)) ? Math.round(Number(btRaw)) : 0,
    ...(passiveStats ? { passiveStats } : {}),
    ...(rollBonus ? { rollBonus } : {}),
    ...(meditateSideEffect ? { meditateSideEffect } : {}),
    ...(requirements ? { requirements } : {})
  };
}

export function syncXianxiaNeigongLayers(gameState, compendiumLookup = null) {
  if (!gameState || typeof gameState !== 'object') return gameState;
  if (!isXianxiaContext({ gameState })) return gameState;
  const dossier = gameState.playerDossier;
  if (!dossier?.neigong || !Array.isArray(dossier.neigong.learned) || dossier.neigong.learned.length === 0) {
    return gameState;
  }
  const activeId = dossier.neigong.activeId || dossier.neigong.learned[0]?.id || null;
  const attrs = gameState.playerAttributes || gameState.playerStats || {};
  const neili = Number(attrs.neili ?? 0) || 0;
  const nextLearned = dossier.neigong.learned.map((ng) => {
    const enriched = enrichNeigongSpec(ng, compendiumLookup);
    if (!enriched) return ng;
    if (enriched.id === activeId) {
      const targetLayer = computeNeigongLayerByNeili(neili, enriched.maxNeili);
      enriched.layer = Math.min(9, Math.max(clampLayer(enriched.layer), targetLayer));
    }
    return enriched;
  });
  return {
    ...gameState,
    playerDossier: {
      ...dossier,
      neigong: {
        ...dossier.neigong,
        activeId,
        learned: nextLearned
      }
    }
  };
}

const ROLL_SCOPE_ZH = { conflict: '斗法', stealth: '隐匿', craft: '百艺', explore: '探秘', social: '交涉' };

export function formatNeigongEffectTags(ng) {
  if (!ng || typeof ng !== 'object') return [];
  const tags = [];
  if (Number.isFinite(Number(ng.maxNeili)) && Number(ng.maxNeili) > 0) {
    const maxN = Math.round(Number(ng.maxNeili));
    const realmInfo = getXianxiaRealmInfo(maxN);
    tags.push(`上限·${realmInfo.label}${maxN}`);
  }
  if (Number.isFinite(Number(ng.cultivationRate)) && Number(ng.cultivationRate) > 0 && Number(ng.cultivationRate) !== 1) {
    tags.push(`吐纳×${Number(ng.cultivationRate)}`);
  }
  if (Number.isFinite(Number(ng.breakthroughMod)) && Number(ng.breakthroughMod) > 0) {
    tags.push(`破境+${Math.round(Number(ng.breakthroughMod))}`);
  }
  const ps = ng.passiveStats && typeof ng.passiveStats === 'object' ? ng.passiveStats : null;
  if (ps) {
    if (Number(ps.atk)) tags.push(`攻伐+${Math.round(Number(ps.atk))}`);
    if (Number(ps.def)) tags.push(`防御+${Math.round(Number(ps.def))}`);
    if (Number(ps.maxHpBonus)) tags.push(`气血+${Math.round(Number(ps.maxHpBonus))}`);
    if (Number(ps.spiritBonus)) tags.push(`神识+${Math.round(Number(ps.spiritBonus))}`);
    if (Number(ps.lifespanBonus)) tags.push(`寿元+${Math.round(Number(ps.lifespanBonus))}`);
  }
  const rb = ng.rollBonus && typeof ng.rollBonus === 'object' ? ng.rollBonus : null;
  if (rb && Number(rb.mod) > 0) {
    const scopeLabels = (Array.isArray(rb.scopes) ? rb.scopes : []).map((s) => ROLL_SCOPE_ZH[s] || s).filter(Boolean);
    const prefix = scopeLabels.length > 0 ? scopeLabels.join('/') : '检定';
    tags.push(`${prefix}+${Math.round(Number(rb.mod))}`);
  }
  const ms = ng.meditateSideEffect && typeof ng.meditateSideEffect === 'object' ? ng.meditateSideEffect : null;
  if (ms) {
    if (Number(ms.injuryDelta) < 0) tags.push(`打坐丹毒${Math.round(Number(ms.injuryDelta))}`);
    else if (Number(ms.injuryDelta) > 0) tags.push(`打坐积毒+${Math.round(Number(ms.injuryDelta))}`);
    if (Number(ms.karmaDelta) < 0) tags.push(`打坐清煞${Math.round(Number(ms.karmaDelta))}`);
    else if (Number(ms.karmaDelta) > 0) tags.push(`打坐煞气+${Math.round(Number(ms.karmaDelta))}`);
    if (Number(ms.lingliBonus) > 0) tags.push(`打坐回灵+${Math.round(Number(ms.lingliBonus))}`);
  }
  return tags;
}

const ELEMENT_SHARED_CHARS = ['木', '火', '金', '水', '土', '神', '体', '阴', '魔'];
const ELEMENT_CONFLICT_PAIRS = [['金', '木'], ['木', '土'], ['土', '水'], ['水', '火'], ['火', '金']];

function classifyNeigongRespec(oldElement, newElement) {
  const oldEl = String(oldElement || '');
  const newEl = String(newElement || '');
  const oldIsDemonic = /[魔阴]/.test(oldEl);
  const targetIsDemonic = /[魔阴]/.test(newEl);
  if (oldIsDemonic !== targetIsDemonic) {
    return {
      type: 'conflict',
      label: '改道重修',
      keepRate: 0.60,
      injuryDelta: 15,
      karmaDelta: targetIsDemonic ? 5 : 0,
      grantRootBuff: false
    };
  }
  const hasShared = ELEMENT_SHARED_CHARS.some((ch) => oldEl.includes(ch) && newEl.includes(ch));
  if (hasShared) {
    return {
      type: 'same',
      label: '同源进阶',
      keepRate: 0.85,
      injuryDelta: 0,
      karmaDelta: 0,
      grantRootBuff: true
    };
  }
  const isElementConflict = ELEMENT_CONFLICT_PAIRS.some(
    ([a, b]) => (oldEl.includes(a) && newEl.includes(b)) || (oldEl.includes(b) && newEl.includes(a))
  );
  if (isElementConflict) {
    return {
      type: 'conflict',
      label: '改道重修',
      keepRate: 0.60,
      injuryDelta: 15,
      karmaDelta: targetIsDemonic ? 5 : 0,
      grantRootBuff: false
    };
  }
  return {
    type: 'cross',
    label: '跨脉转修',
    keepRate: 0.75,
    injuryDelta: 8,
    karmaDelta: 0,
    grantRootBuff: false
  };
}

export function previewNeigongRespec(gameState, targetNeigongId, compendiumLookup = null) {
  const learned = Array.isArray(gameState?.playerDossier?.neigong?.learned)
    ? gameState.playerDossier.neigong.learned
    : [];
  const activeId = gameState?.playerDossier?.neigong?.activeId || null;
  const targetNorm = normalizeName(targetNeigongId || '');
  const rawTarget = learned.find((n) => n && (n.id === targetNeigongId || (targetNorm && normalizeName(n.name) === targetNorm)));
  if (!rawTarget) {
    return { ok: false, reason: '未习得目标功法，无法转修', current: null, target: null };
  }
  if (rawTarget.id === activeId) {
    return { ok: false, reason: '该功法已是当前主修功法', current: enrichNeigongSpec(rawTarget, compendiumLookup), target: enrichNeigongSpec(rawTarget, compendiumLookup) };
  }
  const rawCurrent = activeId ? learned.find((n) => n && n.id === activeId) : null;
  const current = rawCurrent ? enrichNeigongSpec(rawCurrent, compendiumLookup) : null;
  const target = enrichNeigongSpec(rawTarget, compendiumLookup);

  const attrs = gameState?.playerAttributes || gameState?.playerStats || {};
  const curNeili = Math.max(0, Math.round(Number(attrs.neili ?? 0) || 0));
  const curKarma = Math.round(Number(attrs.karma ?? 0) || 0);
  const req = target?.requirements || {};
  if (Number(req.minNeili) > 0 && curNeili < Number(req.minNeili)) {
    return { ok: false, reason: `法力修为不足（需至少 ${req.minNeili}）`, current, target };
  }
  if (Number(req.minKarma) > 0 && curKarma < Number(req.minKarma)) {
    return { ok: false, reason: `煞气不足（需至少 ${req.minKarma}）`, current, target };
  }

  const cls = classifyNeigongRespec(current?.element || '', target?.element || '');
  const majorFloor = curNeili >= 1000 ? 1000 : curNeili >= 300 ? 300 : curNeili >= 100 ? 100 : 0;
  const nextNeili = Math.max(majorFloor, Math.floor(curNeili * cls.keepRate));
  const neiliLoss = Math.max(0, curNeili - nextNeili);
  return {
    ok: true,
    reason: '',
    current,
    target,
    ...cls,
    curNeili,
    majorFloor,
    nextNeili,
    neiliLoss
  };
}

export function respecActiveNeigong(gameState, targetNeigongId, compendiumLookup = null) {
  const preview = previewNeigongRespec(gameState, targetNeigongId, compendiumLookup);
  if (!preview.ok) {
    return { ok: false, reason: preview.reason, preview, nextGameState: gameState };
  }

  const nextState = cloneJson(gameState || {});
  const attrMax = nextState.playerAttributeMax || {};
  const applyStatUpdates = (targetObj) => {
    targetObj.neili = preview.nextNeili;
    if (preview.injuryDelta) {
      const curInj = Number(targetObj.injury ?? 0) || 0;
      const injMax = Number.isFinite(Number(attrMax.injury)) ? Number(attrMax.injury) : 100;
      targetObj.injury = clamp(curInj + preview.injuryDelta, 0, injMax);
    }
    if (preview.karmaDelta) {
      const curK = Number(targetObj.karma ?? 0) || 0;
      const kMax = Number(attrMax.karma);
      targetObj.karma = Number.isFinite(kMax) ? clamp(curK + preview.karmaDelta, 0, kMax) : Math.max(0, curK + preview.karmaDelta);
    }
  };

  if (nextState.playerAttributes && typeof nextState.playerAttributes === 'object') {
    applyStatUpdates(nextState.playerAttributes);
  }
  if (nextState.playerStats && typeof nextState.playerStats === 'object') {
    applyStatUpdates(nextState.playerStats);
  }
  if (!nextState.playerAttributes && !nextState.playerStats) {
    nextState.playerAttributes = {};
    applyStatUpdates(nextState.playerAttributes);
  }

  nextState.peakNeili = Math.max(Number(nextState.peakNeili || 0), preview.curNeili);

  if (!Array.isArray(nextState.activeBuffs)) nextState.activeBuffs = [];
  if (preview.grantRootBuff) {
    nextState.activeBuffs = nextState.activeBuffs.filter((b) => b && b.tag !== '重修根基厚实');
    nextState.activeBuffs.push({
      id: 'buff_respec_root',
      tag: '重修根基厚实',
      rollMod: 1,
      actionClass: 'breakthrough',
      source: preview.target.name
    });
  }

  if (nextState.playerDossier?.neigong) {
    nextState.playerDossier.neigong.activeId = preview.target.id;
  }

  const syncedState = syncXianxiaNeigongLayers(nextState, compendiumLookup);
  const events = Array.isArray(syncedState.pendingItemEvents) ? syncedState.pendingItemEvents.slice() : [];
  const oldName = preview.current?.name || '旧功';
  const extraParts = [];
  if (preview.injuryDelta > 0) extraParts.push(`丹毒/道伤+${preview.injuryDelta}`);
  if (preview.karmaDelta > 0) extraParts.push(`煞气+${preview.karmaDelta}`);
  if (preview.grantRootBuff) extraParts.push('获得「重修根基厚实」(破境+1)');
  events.push(
    `散功转修【${preview.label}】：由《${oldName}》改修《${preview.target.name}》，法力 ${preview.curNeili}→${preview.nextNeili}${extraParts.length > 0 ? `（${extraParts.join('，')}）` : ''}`
  );
  syncedState.pendingItemEvents = events.slice(-5);

  return { ok: true, reason: '', preview, nextGameState: syncedState };
}

export const XIANXIA_SPELL_PROFICIENCY_TIERS = [
  { min: 100, label: '化境', rollMod: 1, nextMin: null },
  { min: 75, label: '圆满', rollMod: 1, nextMin: 100 },
  { min: 45, label: '大成', rollMod: 1, nextMin: 75 },
  { min: 20, label: '小成', rollMod: 0, nextMin: 45 },
  { min: 0, label: '初成', rollMod: 0, nextMin: 20 }
];

export function getSpellProficiencyInfo(proficiency) {
  const val = clamp(Math.round(Number(proficiency) || 0), 0, 100);
  const tier = XIANXIA_SPELL_PROFICIENCY_TIERS.find((t) => val >= t.min)
    || XIANXIA_SPELL_PROFICIENCY_TIERS[XIANXIA_SPELL_PROFICIENCY_TIERS.length - 1];
  return {
    value: val,
    label: tier.label,
    rollMod: tier.rollMod,
    nextMin: tier.nextMin,
    max: 100
  };
}

const SPELL_PRACTICE_RE = /演练|参悟|练习|打磨|揣摩|熟悉|修习/;
const SPELL_COMBAT_RE = /斗法|交手|击杀|反杀|斩向|轰向|攻向|偷袭|迎敌|杀敌|生死|妖兽|魔修|强敌|恶斗|激战|对敌|格挡|抵挡|反击/;

function matchesSpellAction(art, actionText) {
  if (!art || typeof art !== 'object') return false;
  if (art.name && actionText.includes(art.name)) return true;
  if (art.moves && typeof art.moves === 'object') {
    for (const slot of MOVE_SLOTS) {
      const list = Array.isArray(art.moves[slot]) ? art.moves[slot] : [];
      if (list.some((m) => m?.name && actionText.includes(m.name))) return true;
    }
  }
  return false;
}

export function advanceSpellProficiency(gameState, actionText, { mode = 'auto', rollOutcome = 'mid' } = {}) {
  const arts = gameState?.playerDossier?.martialArts;
  if (!Array.isArray(arts) || arts.length === 0 || typeof actionText !== 'string' || !actionText.trim()) {
    return { updated: [], notes: [] };
  }
  const resolvedMode = (mode === 'practice' || mode === 'combat')
    ? mode
    : (SPELL_PRACTICE_RE.test(actionText) && !SPELL_COMBAT_RE.test(actionText) ? 'practice' : 'combat');

  const isHigh = rollOutcome === 'high' || rollOutcome === 'great_success';
  const isLow = rollOutcome === 'low' || rollOutcome === 'failure';
  const gain = resolvedMode === 'practice'
    ? (isHigh ? 9 : (isLow ? 4 : 7))
    : (isHigh ? 12 : (isLow ? 5 : 10));
  const cap = resolvedMode === 'practice' ? 45 : 100;

  const updated = [];
  const notes = [];
  for (const art of arts) {
    if (!matchesSpellAction(art, actionText)) continue;
    const prev = clamp(Math.round(Number(art.proficiency) || 0), 0, 100);
    if (resolvedMode === 'practice' && prev >= 45) {
      const info = getSpellProficiencyInfo(prev);
      updated.push({
        id: art.id,
        name: art.name,
        mode: resolvedMode,
        prev,
        next: prev,
        delta: 0,
        tierLabel: info.label,
        upgraded: false,
        cappedByPractice: true
      });
      notes.push(`《${art.name}》已至大成火候（${prev}/100），日常演练难再寸进，须经实战斗法方能突破圆满`);
      continue;
    }
    const next = Math.min(cap, prev + gain);
    const delta = next - prev;
    const cappedByPractice = resolvedMode === 'practice' && next === 45 && (prev + gain) >= 45;
    art.proficiency = next;
    const prevInfo = getSpellProficiencyInfo(prev);
    const nextInfo = getSpellProficiencyInfo(next);
    const upgraded = nextInfo.label !== prevInfo.label;
    updated.push({
      id: art.id,
      name: art.name,
      mode: resolvedMode,
      prev,
      next,
      delta,
      tierLabel: nextInfo.label,
      upgraded,
      cappedByPractice
    });
    if (upgraded) {
      notes.push(`《${art.name}》火候精进至【${nextInfo.label}】（${next}/100）`);
    } else if (delta > 0) {
      notes.push(`《${art.name}》熟练度+${delta}（${nextInfo.label} ${next}/100）`);
    }
  }
  return { updated, notes };
}

const ABODE_TIER_DEFAULTS = {
  1: { name: '青松坊市·青瓦小院', patrolTier: 2, auraBonus: 0.1, maxFormationSlots: 2, maxHerbPlots: 2, maxHerbTier: 1 },
  2: { name: '灵脉洞府', patrolTier: 3, auraBonus: 0.3, maxFormationSlots: 3, maxHerbPlots: 4, maxHerbTier: 2 },
  3: { name: '结丹洞府', patrolTier: 3, auraBonus: 0.6, maxFormationSlots: 4, maxHerbPlots: 6, maxHerbTier: 3 }
};
const VALID_FORMATION_ROLES = new Set(['conceal', 'gather', 'ward']);
const VALID_FORMATION_STATUS = new Set(['active', 'inactive']);

function createEmptyHerbPlot(slotIndex) {
  return {
    slotIndex,
    seedId: null,
    herbName: null,
    yieldItemId: null,
    yieldItemName: null,
    yieldRange: null,
    tier: 1,
    plantedTurn: 0,
    growTurns: 0,
    elapsedTurns: 0,
    soilFertility: 100,
    restTurnsLeft: 0
  };
}

function inferFormationRole(spec) {
  if (typeof spec?.role === 'string' && VALID_FORMATION_ROLES.has(spec.role)) return spec.role;
  const text = `${spec?.name || ''} ${spec?.summary || ''}`;
  if (/隔绝|敛气|隐匿/.test(text)) return 'conceal';
  if (/聚灵/.test(text)) return 'gather';
  return 'ward';
}

function inferFormationTier(spec) {
  const n = Number(spec?.tier ?? spec?.tierNum);
  if (Number.isFinite(n) && n >= 1) return clamp(Math.round(n), 1, 4);
  const text = `${spec?.grade || ''} ${spec?.name || ''}`;
  if (/高阶|结丹|大阵/.test(text)) return 3;
  if (/中阶|筑基|颠倒五行|隔绝敛气/.test(text)) return 2;
  return 1;
}

export function createDefaultXianxiaAbode(overrides = {}) {
  const src = overrides && typeof overrides === 'object' && !Array.isArray(overrides) ? overrides : {};
  const tier = clamp(Math.round(Number(src.tier) || 1), 1, 3);
  const preset = ABODE_TIER_DEFAULTS[tier] || ABODE_TIER_DEFAULTS[1];
  const base = {
    name: preset.name,
    tier,
    patrolTier: preset.patrolTier,
    auraBonus: preset.auraBonus,
    maxFormationSlots: preset.maxFormationSlots,
    formations: [],
    maxHerbPlots: preset.maxHerbPlots,
    maxHerbTier: preset.maxHerbTier,
    plots: Array.from({ length: preset.maxHerbPlots }, (_, idx) => createEmptyHerbPlot(idx))
  };
  return sanitizeXianxiaAbode({ ...base, ...src, tier });
}

export function sanitizeXianxiaAbode(rawAbode) {
  const raw = rawAbode && typeof rawAbode === 'object' && !Array.isArray(rawAbode) ? rawAbode : {};
  const tier = clamp(Math.round(Number(raw.tier) || 1), 1, 3);
  const preset = ABODE_TIER_DEFAULTS[tier] || ABODE_TIER_DEFAULTS[1];
  const name = stripLayerSuffix(typeof raw.name === 'string' ? raw.name : '') || preset.name;
  const patrolTier = Number.isFinite(Number(raw.patrolTier)) ? clamp(Math.round(Number(raw.patrolTier)), 0, 4) : preset.patrolTier;
  const auraBonus = Number.isFinite(Number(raw.auraBonus)) ? Math.max(0, Number(Number(raw.auraBonus).toFixed(2))) : preset.auraBonus;
  const maxFormationSlots = Number.isFinite(Number(raw.maxFormationSlots)) ? clamp(Math.round(Number(raw.maxFormationSlots)), 1, 6) : preset.maxFormationSlots;
  const maxHerbPlots = Number.isFinite(Number(raw.maxHerbPlots)) ? clamp(Math.round(Number(raw.maxHerbPlots)), 1, 8) : preset.maxHerbPlots;
  const maxHerbTier = Number.isFinite(Number(raw.maxHerbTier)) ? clamp(Math.round(Number(raw.maxHerbTier)), 1, 4) : preset.maxHerbTier;

  const formations = [];
  const seenForm = new Set();
  for (const f of (Array.isArray(raw.formations) ? raw.formations : [])) {
    if (formations.length >= maxFormationSlots || !f || typeof f !== 'object') continue;
    const fName = stripLayerSuffix(String(f.name || ''));
    const norm = normalizeName(fName);
    if (!fName || !norm || seenForm.has(norm)) continue;
    seenForm.add(norm);
    formations.push({
      id: (typeof f.id === 'string' && f.id.trim()) ? f.id.trim() : `form_${norm}`,
      name: fName,
      role: inferFormationRole(f),
      tier: inferFormationTier(f),
      status: VALID_FORMATION_STATUS.has(f.status) ? f.status : 'active',
      summary: stripLayerSuffix(String(f.summary || ''))
    });
  }

  const rawPlots = Array.isArray(raw.plots) ? raw.plots : [];
  const plots = Array.from({ length: maxHerbPlots }, (_, idx) => {
    const src = rawPlots.find((p) => p && Number(p.slotIndex) === idx) || rawPlots[idx];
    const empty = createEmptyHerbPlot(idx);
    if (!src || typeof src !== 'object') return empty;
    const seedId = (typeof src.seedId === 'string' && src.seedId.trim()) ? src.seedId.trim() : null;
    const herbName = seedId ? (stripLayerSuffix(String(src.herbName || '')) || seedId) : null;
    const growTurns = seedId ? Math.max(1, Math.round(Number(src.growTurns) || 4)) : 0;
    const elapsedTurns = seedId ? clamp(Math.round(Number(src.elapsedTurns) || 0), 0, growTurns) : 0;
    const rawRange = Array.isArray(src.yieldRange) && src.yieldRange.length >= 2
      ? [Math.max(1, Math.round(Number(src.yieldRange[0]) || 1)), Math.max(1, Math.round(Number(src.yieldRange[1]) || 1))]
      : null;
    return {
      slotIndex: idx,
      seedId,
      herbName,
      yieldItemId: seedId && typeof src.yieldItemId === 'string' && src.yieldItemId.trim() ? src.yieldItemId.trim() : null,
      yieldItemName: seedId && typeof src.yieldItemName === 'string' && src.yieldItemName.trim() ? stripLayerSuffix(src.yieldItemName) : herbName,
      yieldRange: seedId && rawRange ? [rawRange[0], Math.max(rawRange[0], rawRange[1])] : null,
      tier: clamp(Math.round(Number(src.tier) || 1), 1, 4),
      plantedTurn: seedId ? Math.max(0, Math.round(Number(src.plantedTurn) || 0)) : 0,
      growTurns,
      elapsedTurns,
      soilFertility: Number.isFinite(Number(src.soilFertility)) ? clamp(Math.round(Number(src.soilFertility)), 0, 100) : 100,
      restTurnsLeft: seedId ? 0 : Math.max(0, Math.round(Number(src.restTurnsLeft) || 0))
    };
  });

  return { name, tier, patrolTier, auraBonus, maxFormationSlots, formations, maxHerbPlots, maxHerbTier, plots };
}

export function deployAbodeFormation(abode, formationSpec) {
  const next = sanitizeXianxiaAbode(abode);
  if (!formationSpec || typeof formationSpec !== 'object') {
    return { ok: false, error: '缺少阵法配置' };
  }
  const fName = stripLayerSuffix(String(formationSpec.name || ''));
  const norm = normalizeName(fName);
  if (!fName || !norm) {
    return { ok: false, error: '阵法名称无效' };
  }
  const entry = {
    id: (typeof formationSpec.id === 'string' && formationSpec.id.trim()) ? formationSpec.id.trim() : `form_${norm}`,
    name: fName,
    role: inferFormationRole(formationSpec),
    tier: inferFormationTier(formationSpec),
    status: 'active',
    summary: stripLayerSuffix(String(formationSpec.summary || ''))
  };
  const existIdx = next.formations.findIndex((f) => f.id === entry.id || normalizeName(f.name) === norm);
  if (existIdx !== -1) {
    next.formations[existIdx] = { ...next.formations[existIdx], ...entry, status: 'active' };
    return {
      ok: true,
      abode: next,
      formation: next.formations[existIdx],
      message: `已重新激发【${entry.name}】，阵光流转稳固如初。`
    };
  }
  if (next.formations.length >= next.maxFormationSlots) {
    return { ok: false, error: `洞府阵眼已满（${next.formations.length}/${next.maxFormationSlots}），无法再布设新阵法` };
  }
  next.formations.push(entry);
  return {
    ok: true,
    abode: next,
    formation: entry,
    message: `已在${next.name}布设并激活【${entry.name}】。`
  };
}

export function plantAbodeHerb(abode, slotIndex, seedSpec, options = {}) {
  const next = sanitizeXianxiaAbode(abode);
  const idx = Math.round(Number(slotIndex));
  if (!Number.isInteger(idx) || idx < 0 || idx >= next.plots.length) {
    return { ok: false, error: '无效的灵田槽位' };
  }
  if (!seedSpec || typeof seedSpec !== 'object') {
    return { ok: false, error: '缺少灵草种子配置' };
  }
  const plot = next.plots[idx];
  if (plot.seedId) {
    return { ok: false, error: `第 ${idx + 1} 号灵田已有「${plot.herbName}」在生长` };
  }
  if (plot.restTurnsLeft > 0) {
    return { ok: false, error: `第 ${idx + 1} 号灵田地气耗损休耕中，尚需休养 ${plot.restTurnsLeft} 回合` };
  }
  const seedTier = clamp(Math.round(Number(seedSpec.tier) || 1), 1, 4);
  if (seedTier > next.maxHerbTier) {
    return { ok: false, error: `当前洞府灵田最高仅能培育 ${next.maxHerbTier} 阶灵草，无法栽种 ${seedTier} 阶灵药` };
  }
  const herbName = stripLayerSuffix(String(seedSpec.herbName || seedSpec.yieldItemName || seedSpec.name || '灵草'));
  const seedId = (typeof seedSpec.id === 'string' && seedSpec.id.trim()) ? seedSpec.id.trim() : `seed_${normalizeName(herbName)}`;
  let growTurns = Math.max(1, Math.round(Number(seedSpec.growTurns) || 4));
  if (options?.woodAffinity) {
    growTurns = Math.max(2, Math.round(growTurns * 0.8));
  }
  if (plot.soilFertility < 30) {
    growTurns *= 2;
  }
  const yieldRange = Array.isArray(seedSpec.yieldRange) && seedSpec.yieldRange.length >= 2
    ? [Math.max(1, Math.round(Number(seedSpec.yieldRange[0]) || 1)), Math.max(1, Math.round(Number(seedSpec.yieldRange[1]) || 1))]
    : [1, 2];

  next.plots[idx] = {
    ...plot,
    seedId,
    herbName,
    yieldItemId: (typeof seedSpec.yieldItemId === 'string' && seedSpec.yieldItemId.trim()) ? seedSpec.yieldItemId.trim() : `mat_${normalizeName(herbName)}`,
    yieldItemName: stripLayerSuffix(String(seedSpec.yieldItemName || herbName)),
    yieldRange: [yieldRange[0], Math.max(yieldRange[0], yieldRange[1])],
    tier: seedTier,
    plantedTurn: Math.max(0, Math.round(Number(options?.currentTurn) || 0)),
    growTurns,
    elapsedTurns: 0,
    restTurnsLeft: 0
  };
  return {
    ok: true,
    abode: next,
    message: `已在第 ${idx + 1} 号灵田播下「${herbName}」，预计 ${growTurns} 回合后成熟。`
  };
}

export function harvestAbodeHerb(abode, slotIndex, options = {}) {
  const next = sanitizeXianxiaAbode(abode);
  const idx = Math.round(Number(slotIndex));
  if (!Number.isInteger(idx) || idx < 0 || idx >= next.plots.length) {
    return { ok: false, error: '无效的灵田槽位' };
  }
  const plot = next.plots[idx];
  if (!plot.seedId) {
    return { ok: false, error: `第 ${idx + 1} 号灵田当前空闲，无灵草可采` };
  }
  if (plot.elapsedTurns < plot.growTurns) {
    return { ok: false, error: `「${plot.herbName}」尚未成熟（进度 ${plot.elapsedTurns}/${plot.growTurns} 回合）` };
  }
  const rng = typeof options?.rng === 'function' ? options.rng : Math.random;
  const minY = Array.isArray(plot.yieldRange) ? plot.yieldRange[0] : 1;
  const maxY = Array.isArray(plot.yieldRange) ? Math.max(minY, plot.yieldRange[1]) : Math.max(minY, 2);
  let qty = minY + Math.floor(rng() * (maxY - minY + 1));
  const woodBonusTriggered = Boolean(options?.woodAffinity) && (Boolean(options?.bonusYield) || rng() < 0.35);
  if (woodBonusTriggered) qty += 1;

  const itemName = plot.yieldItemName || plot.herbName || '灵草';
  const itemId = plot.yieldItemId || `mat_${normalizeName(itemName)}`;
  const nextFertility = Math.max(0, plot.soilFertility - 40);
  const nextRest = nextFertility < 30 ? 3 : 0;

  next.plots[idx] = {
    ...createEmptyHerbPlot(idx),
    soilFertility: nextFertility,
    restTurnsLeft: nextRest
  };

  const yieldItem = {
    id: itemId,
    name: itemName,
    category: 'curio',
    qty,
    summary: `洞府药圃亲手培育采收的${plot.tier}阶灵草。`
  };
  return {
    ok: true,
    abode: next,
    yieldItem,
    message: `采收第 ${idx + 1} 号灵田，获「${itemName}」×${qty}${woodBonusTriggered ? '（木灵根催旺多得1株）' : ''}${nextRest > 0 ? '；地气耗损过甚，须休耕3回合。' : '。'}`
  };
}

export function advanceAbodeTurn(abode, deltaTurns = 1) {
  const next = sanitizeXianxiaAbode(abode);
  const steps = Math.max(0, Math.round(Number(deltaTurns) || 0));
  if (steps === 0) return next;
  next.plots = next.plots.map((plot) => {
    const p = { ...plot };
    for (let i = 0; i < steps; i += 1) {
      if (p.seedId) {
        if (p.elapsedTurns < p.growTurns) {
          p.elapsedTurns = Math.min(p.growTurns, p.elapsedTurns + 1);
        }
      } else if (p.restTurnsLeft > 0) {
        p.restTurnsLeft = Math.max(0, p.restTurnsLeft - 1);
        p.soilFertility = Math.min(100, p.soilFertility + 35);
      } else {
        p.soilFertility = Math.min(100, p.soilFertility + 15);
      }
    }
    return p;
  });
  return next;
}

export function getAbodeDefenseProfile(abode) {
  const safe = sanitizeXianxiaAbode(abode);
  const active = safe.formations.filter((f) => f.status === 'active');
  const concealTiers = active.filter((f) => f.role === 'conceal').map((f) => f.tier);
  const wardTiers = active.filter((f) => f.role === 'ward').map((f) => f.tier);
  const hasConceal = concealTiers.length > 0;
  const concealTier = hasConceal ? Math.max(...concealTiers) : 0;
  const hasWard = wardTiers.length > 0;
  const wardTier = hasWard ? Math.max(...wardTiers) : 0;
  const hasGather = active.some((f) => f.role === 'gather');
  const gatherBonus = hasGather ? 0.15 : 0;
  const totalAuraBonus = Number((safe.auraBonus + gatherBonus).toFixed(2));
  const effectiveTier = Math.max(safe.patrolTier, safe.tier, concealTier, wardTier);
  return {
    effectiveTier,
    hasConceal,
    concealTier,
    hasWard,
    wardTier,
    gatherBonus,
    totalAuraBonus,
    activeFormationNames: active.map((f) => f.name)
  };
}

export function formatAbodeLockPrompt(abode, isAtAbode) {
  const safe = sanitizeXianxiaAbode(abode);
  const def = getAbodeDefenseProfile(safe);
  const formDesc = def.activeFormationNames.length > 0 ? def.activeFormationNames.join('、') : '基础坊市巡防禁制';
  const maturePlots = safe.plots.filter((p) => p.seedId && p.elapsedTurns >= p.growTurns);
  const growingPlots = safe.plots.filter((p) => p.seedId && p.elapsedTurns < p.growTurns);
  const plotLedger = safe.plots
    .map((p, i) => {
      if (!p.seedId) return `灵田${i + 1}=空闲`;
      return p.elapsedTurns >= p.growTurns
        ? `灵田${i + 1}=${p.herbName}(已成熟待采)`
        : `灵田${i + 1}=${p.herbName}(${p.elapsedTurns}/${p.growTurns})`;
    })
    .join('；');
  const herbParts = [];
  if (maturePlots.length > 0) herbParts.push(`已成熟待采：${maturePlots.map((p) => p.herbName).join('、')}`);
  if (growingPlots.length > 0) herbParts.push(`生长中：${growingPlots.map((p) => `${p.herbName}(${p.elapsedTurns}/${p.growTurns})`).join('、')}`);
  const hasAnyHerb = maturePlots.length > 0 || growingPlots.length > 0;
  const herbRule = hasAnyHerb
    ? `药圃实时台账（${plotLedger}；${herbParts.join('；')}）。药圃铁律：仅存在上述台账所列灵草，严禁凭历史记忆续写已收割或未入账的灵草生长！`
    : `药圃实时台账（${plotLedger}）：全部 ${safe.plots.length} 亩灵田均为空闲，土中无任何在种灵草！药圃铁律：严禁凭历史记忆描写泥中仍有灵草幼苗生长、催生或待采！`;

  if (isAtAbode) {
    return `[洞府禁制锁] 主角正身处【${safe.name}】（防护等级${def.effectiveTier}，激活阵法：${formDesc}，聚灵加成+${Math.round(def.totalAuraBonus * 100)}%）。禁制铁律：严禁同阶修士神识窥探、翻墙潜入、破门袭杀或强行打断闭关/抹印；除非结丹以上大敌以力破阵，否则外界威胁一律拦在阵外。${herbRule}`;
  }
  const matureTip = maturePlots.length > 0
    ? `；药圃已有灵草成熟可归院采收（${maturePlots.map((p) => p.herbName).join('、')}）`
    : (growingPlots.length > 0
      ? `；药圃生长中：${growingPlots.map((p) => `${p.herbName}(${p.elapsedTurns}/${p.growTurns})`).join('、')}`
      : `；药圃全部 ${safe.plots.length} 亩灵田均为空闲无草（严禁虚构灵草生长）`);
  return `[洞府远程概览] 【${safe.name}】护院阵法（${formDesc}）运转正常${matureTip}。`;
}
