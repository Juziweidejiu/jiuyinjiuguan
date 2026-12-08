/**
 * 《问道凡尘》五方山河舆图单源引擎（纯 ESM，零 Node / DOM 依赖）
 * 供服务端与前端离线独立引擎同构复用。
 */

export const FANREN_WORLD_MAP = {
  title: '五方山河图',
  defaultRegionId: 'region_songchuan',
  defaultNodeId: 'node_qingsong',
  regions: [
    {
      id: 'region_songchuan',
      name: '松川',
      shortTitle: '三江松川',
      status: 'open',
      realmRange: '炼气期至结丹初期',
      terrain: '三江冲积丘陵与溶谷',
      ecology: '灵脉温和，稻泽药谷相间，坊市与正道三宗错落其间',
      factions: ['青霜谷', '赤焰门', '百药堂', '散修盟'],
      accessHint: '开局所居之域，三江水陆通达',
      labelPos: [50, 54],
      svgPath: 'M 32,34 L 68,32 L 74,64 L 54,74 L 30,66 Z',
    },
    {
      id: 'region_kuhai',
      name: '枯海原',
      shortTitle: '北境枯海',
      status: 'locked',
      realmRange: '筑基期至元婴期',
      terrain: '北境盐碱冻土与风雪石林',
      ecology: '阴煞凛冽，冰原残骨遍野，偶生千年玄冰草与幽冥矿脉',
      factions: ['玄阴宗', '北境诸魔脉'],
      accessHint: '须越镇寒关或凭结丹遁光强渡北境风雪',
      labelPos: [52, 16],
      svgPath: 'M 26,6 L 78,6 L 72,28 L 30,28 Z',
    },
    {
      id: 'region_hongyan',
      name: '红岩峡',
      shortTitle: '西南红岩',
      status: 'locked',
      realmRange: '筑基期至结丹后期',
      terrain: '西南千里地火裂谷与红岩栈道',
      ecology: '地肺炎气蒸腾，赤铜火晶富集，常有火鸦与岩蟒盘踞',
      factions: ['铸器世家', '火脉宗门'],
      accessHint: '须备火避符或乘高阶灵舟凌空飞渡裂谷',
      labelPos: [22, 78],
      svgPath: 'M 8,62 L 32,68 L 40,92 L 10,92 Z',
    },
    {
      id: 'region_baiyan',
      name: '白盐泽',
      shortTitle: '东南盐泽',
      status: 'locked',
      realmRange: '筑基后期至元婴期',
      terrain: '东南千里咸水大泽与盐柱浮洲',
      ecology: '盐雾弥漫，水下古阵残存，盛产沧溟灵珠与海兽内丹',
      factions: ['沧溟拍卖行总阁', '大泽水帮'],
      accessHint: '须自盐津口乘定标灵舟，或借跨州传送阵远渡',
      labelPos: [82, 74],
      svgPath: 'M 72,54 L 95,56 L 94,92 L 60,90 Z',
    },
    {
      id: 'region_gaofeng',
      name: '高风台',
      shortTitle: '西极高风',
      status: 'locked',
      realmRange: '结丹期至元婴期',
      terrain: '西极高空罡风青石高原与古剑断碑',
      ecology: '九天罡风终年不息，剑意残留断碑，凡修难近半步',
      factions: ['隐世古族', '元婴老怪'],
      accessHint: '非结丹修为不可登台，筑基以下触罡风即溃',
      labelPos: [16, 40],
      svgPath: 'M 6,22 L 28,28 L 28,58 L 8,56 Z',
    },
  ],
  nodes: [
    {
      id: 'node_qingsong',
      regionId: 'region_songchuan',
      name: '青松坊市',
      type: 'market',
      pos: [48, 56],
      terrain: '青松坪丘陵坊镇',
      auraTier: 1,
      realmCeiling: { common: '炼气期', maxPresent: '筑基后期' },
      localLaw: '三宗联巡禁明斗，暗巷鬼市各安天命',
      specialties: ['初阶符箓', '黄龙丹', '青叶灵草', '散修杂货'],
      aliases: [
        '青松', '青松坊市', '长租小院', '青瓦小院', '外街青瓦小院', '小院',
        '早市', '青松茶楼', '茶楼', '悬赏栏', '百宝阁', '百宝阁分号', '地下鬼市', '鬼市',
      ],
      subLocations: ['外街青瓦小院', '早市', '青松茶楼', '悬赏栏', '百宝阁分号', '地下鬼市'],
      faction: '三宗共管·散修云集',
      summary: '松川腹地散修聚居坊市，早市、茶楼与百宝阁分号一应俱全，安稳宜居。',
      defaultDiscovered: true,
    },
    {
      id: 'node_qingshuang',
      regionId: 'region_songchuan',
      name: '青霜谷',
      type: 'sect',
      pos: [24, 24],
      terrain: '寒泉青崖幽谷',
      auraTier: 3,
      realmCeiling: { common: '炼气后期至筑基期', maxPresent: '结丹初期' },
      localLaw: '护山剑阵常启，外客须持引荐令入谷',
      specialties: ['青竹飞剑', '寒霜剑典残页', '灵泉青莲'],
      aliases: ['青霜', '青霜谷', '青霜剑谷', '青霜山门'],
      faction: '青霜谷',
      summary: '正道剑阵与灵植大宗所在，山谷寒气清冽，灵脉居松川之冠。',
      defaultDiscovered: true,
    },
    {
      id: 'node_chiyan',
      regionId: 'region_songchuan',
      name: '赤焰门',
      type: 'sect',
      pos: [20, 66],
      terrain: '赤石熔岭与地火窟',
      auraTier: 2,
      realmCeiling: { common: '炼气后期至筑基期', maxPresent: '结丹初期' },
      localLaw: '门风尚武霸道，重器坯轻虚礼',
      specialties: ['玄铁器胚', '离火符', '地火精金'],
      aliases: ['赤焰', '赤焰门', '赤石岭', '地火炉'],
      faction: '赤焰门',
      summary: '炼器与火法大宗山门，终年炉火不熄，常向坊市采办精金寒铁。',
      defaultDiscovered: true,
    },
    {
      id: 'node_baiyao',
      regionId: 'region_songchuan',
      name: '百药堂',
      type: 'sect',
      pos: [78, 46],
      terrain: '温润药谷与梯田灵圃',
      auraTier: 2,
      realmCeiling: { common: '炼气中期至筑基期', maxPresent: '结丹初期' },
      localLaw: '禁私采灵圃，各宗皆卖薄面少有寻衅',
      specialties: ['清灵洗髓丹', '生肌续骨膏', '凝露灵花'],
      aliases: ['百药', '百药堂', '药谷', '百药灵圃'],
      faction: '百药堂',
      summary: '丹道立宗的清幽药谷，药香盈野，是松川最安稳的求药修身之所。',
      defaultDiscovered: true,
    },
    {
      id: 'node_kuteng',
      regionId: 'region_songchuan',
      name: '枯藤坞',
      type: 'market',
      pos: [46, 34],
      terrain: '三岔古藤驿坞',
      auraTier: 1,
      realmCeiling: { common: '炼气期', maxPresent: '筑基中期' },
      localLaw: '散修盟主事，讲规矩但不保私怨',
      specialties: ['旧符残卷', '北境风声', '行路辟瘴丸'],
      aliases: ['枯藤', '枯藤坞', '散修盟据点', '三岔坞'],
      faction: '散修盟',
      summary: '散修盟北上三岔据点，往来货队与探路散修常在此歇脚换信。',
      defaultDiscovered: true,
    },
    {
      id: 'node_yanjin',
      regionId: 'region_songchuan',
      name: '盐津口',
      type: 'port',
      pos: [82, 78],
      terrain: '三江入泽水运渡口',
      auraTier: 2,
      realmCeiling: { common: '炼气后期至筑基期', maxPresent: '结丹后期' },
      localLaw: '沧溟护卫严密，渡口商规森严',
      specialties: ['跨州奇珍', '定标灵舟渡票', '海兽妖丹'],
      aliases: ['盐津', '盐津口', '沧溟货栈', '跨州传送别院', '渡口'],
      faction: '沧溟拍卖行',
      summary: '沧溟拍卖行水运货栈与跨州传送别院所在，通往东南白盐泽的门户。',
      defaultDiscovered: true,
    },
    {
      id: 'node_laotong',
      regionId: 'region_songchuan',
      name: '老铜坑',
      type: 'wild',
      pos: [30, 80],
      terrain: '前朝废铜灵矿塌坑',
      auraTier: 1,
      realmCeiling: { common: '炼气中后期', maxPresent: '筑基初期' },
      localLaw: '法外荒矿，劫修与地穴妖鼠出没无常',
      specialties: ['废铜灵矿', '地阴石', '前朝残器'],
      aliases: ['老铜', '老铜坑', '废铜矿', '古铜坑'],
      faction: '无主荒地',
      summary: '前朝开采殆尽的废铜灵矿坑，坑道幽深，偶有散修深入掘宝遇险。',
      defaultDiscovered: false,
    },
    {
      id: 'node_yelian',
      regionId: 'region_songchuan',
      name: '野莲洼',
      type: 'wild',
      pos: [54, 84],
      terrain: '浅水芦荡与荒泽泥洼',
      auraTier: 1,
      realmCeiling: { common: '炼气期', maxPresent: '筑基初期' },
      localLaw: '无宗门巡守，雾起时易遭毒虫与劫修伏击',
      specialties: ['野泽青莲', '水蟒胆', '湿瘴灵草'],
      aliases: ['野莲', '野莲洼', '荒泽', '浅水荒泽'],
      faction: '无主荒泽',
      summary: '松川南侧浅水荒泽采药地，低阶灵草丰茂，亦是散修试手常见去处。',
      defaultDiscovered: true,
    },
    {
      id: 'node_zhenhan',
      regionId: 'region_songchuan',
      name: '镇寒关',
      type: 'fort',
      pos: [48, 11],
      terrain: '北境雪隘石关',
      auraTier: 2,
      realmCeiling: { common: '炼气后期至筑基期', maxPresent: '结丹中期' },
      localLaw: '正道联军戍边重地，盘查极严，违令以通魔论',
      specialties: ['军功敕令', '辟寒灵酒', '北境妖兽筋骨'],
      aliases: ['镇寒', '镇寒关', '北境雄关', '防魔关'],
      faction: '正道联防',
      summary: '扼守松川极北的防魔雄关，关外即是枯海原冻土，常年烽烟暗涌。',
      defaultDiscovered: true,
    },
  ],
  edges: [
    { from: 'node_qingsong', to: 'node_kuteng', baseTurns: 1, mode: 'road', dangerTier: 0, note: '官道平阔，商旅常行' },
    { from: 'node_qingsong', to: 'node_yelian', baseTurns: 1, mode: 'water', dangerTier: 1, note: '轻舟顺溪入洼，偶有水雾毒虫' },
    { from: 'node_qingsong', to: 'node_baiyao', baseTurns: 2, mode: 'road', dangerTier: 0, note: '药商往来驿道，治安最稳' },
    { from: 'node_qingsong', to: 'node_chiyan', baseTurns: 2, mode: 'mountain', dangerTier: 1, note: '赤石山路崎岖，偶见散修拦路' },
    { from: 'node_qingsong', to: 'node_yanjin', baseTurns: 2, mode: 'water', dangerTier: 1, note: '沿江顺流而下，暗礁处须防劫舟' },
    { from: 'node_qingsong', to: 'node_laotong', baseTurns: 2, mode: 'mountain', dangerTier: 1, note: '荒岭矿道人迹渐稀' },
    { from: 'node_kuteng', to: 'node_qingshuang', baseTurns: 2, mode: 'mountain', dangerTier: 1, note: '寒谷石阶盘旋，雾气较重' },
    { from: 'node_kuteng', to: 'node_zhenhan', baseTurns: 3, mode: 'road', dangerTier: 2, note: '北行军道漫长，时有魔修探子游弋' },
    { from: 'node_qingshuang', to: 'node_zhenhan', baseTurns: 2, mode: 'hazard', dangerTier: 2, note: '雪岭险径凛冽，风雪易迷神识' },
    { from: 'node_qingshuang', to: 'node_baiyao', baseTurns: 3, mode: 'mountain', dangerTier: 1, note: '横穿群山药林，路远但少强敌' },
    { from: 'node_baiyao', to: 'node_yanjin', baseTurns: 2, mode: 'water', dangerTier: 0, note: '药船常行水道，沿途多有巡舟' },
    { from: 'node_chiyan', to: 'node_laotong', baseTurns: 1, mode: 'mountain', dangerTier: 1, note: '矿岭近径，赤焰矿役常经此路' },
    { from: 'node_laotong', to: 'node_yelian', baseTurns: 2, mode: 'hazard', dangerTier: 2, note: '塌坑毒泽交界，瘴气与伏匪并存' },
    { from: 'node_yelian', to: 'node_yanjin', baseTurns: 2, mode: 'water', dangerTier: 2, note: '大泽暗汊交错，夜间常有水匪' },
  ],
  crossRegionLinks: [
    {
      fromNodeId: 'node_zhenhan',
      toRegionId: 'region_kuhai',
      label: '出镇寒关赴枯海原',
      requirement: '须持正道军令或凭结丹遁光越过风雪防线',
    },
    {
      fromNodeId: 'node_yanjin',
      toRegionId: 'region_baiyan',
      label: '自盐津口乘定标灵舟赴白盐泽',
      requirement: '须备沧溟渡舟牌或借跨州传送别院远渡',
    },
  ],
  secretSites: [
    {
      id: 'secret_blood_mist',
      regionId: 'region_songchuan',
      name: '血雾禁地',
      pos: [72, 66],
      triggerType: 'clock',
      linkedClockId: 'clock_blood_mist',
      rumorAtRatio: 0.5,
      durationTurns: 8,
      realmRule: '古禁压制筑基以上，限炼气后期修士入内角逐',
      nearNodeId: 'node_yanjin',
      summary: '上古药园残阵所化毒瘴禁地，禁制松动时盛产百年紫猴花与古修遗物。',
      specialties: ['百年紫猴花', '筑基主药', '古修储物袋'],
    },
    {
      id: 'secret_ship_market',
      regionId: 'region_songchuan',
      name: '沉船市',
      pos: [90, 84],
      triggerType: 'cycle',
      cycleInterval: 24,
      cycleDuration: 4,
      minTurn: 12,
      realmRule: '大泽退潮夜起雾现世，不问来历只认灵石与奇货',
      nearNodeId: 'node_yanjin',
      summary: '浮沉于盐津口外暗泽的无名水市，每逢大潮隐现，专易见不得光的奇珍。',
      specialties: ['无主古宝残片', '秘传残方', '异域海珍'],
    },
    {
      id: 'secret_tashan_cave',
      regionId: 'region_songchuan',
      name: '塌山旧窟',
      pos: [39, 87],
      triggerType: 'discovery',
      durationTurns: 10,
      realmRule: '须探得矿脉暗缝或持残图方可寻入，窟内塌石与残阵犹存',
      nearNodeId: 'node_laotong',
      summary: '老铜坑深处塌方露出的前朝散修坐化旧窟，藏有残缺阵盘与丹瓶。',
      specialties: ['前朝残阵盘', '封蜡旧丹瓶', '精铜矿母'],
    },
    {
      id: 'secret_bailu_meadow',
      regionId: 'region_songchuan',
      name: '白露药坪',
      pos: [55, 29],
      triggerType: 'solarTerm',
      solarTerms: ['白露', '寒露'],
      durationTurns: 6,
      realmRule: '仅白露、寒露二节凝霜之际显露灵坪入口',
      nearNodeId: 'node_qingshuang',
      summary: '隐于青霜谷外寒林中的天然药坪，秋霜降时灵露成珠，百草竞绽。',
      specialties: ['霜露灵草', '凝露灵珠', '清心寒花'],
    },
  ],
};

const MAX_EPHEMERAL_NODES = 6;
const EPHEMERAL_OFFSETS = [
  [7, -5],
  [-7, -5],
  [8, 4],
  [-8, 4],
  [0, -8],
  [0, 8],
];

const SUB_LOCATION_ALIAS_MAP = {
  长租小院: '外街青瓦小院',
  青瓦小院: '外街青瓦小院',
  外街青瓦小院: '外街青瓦小院',
  小院: '外街青瓦小院',
  早市: '早市',
  青松茶楼: '青松茶楼',
  茶楼: '青松茶楼',
  悬赏栏: '悬赏栏',
  百宝阁: '百宝阁分号',
  百宝阁分号: '百宝阁分号',
  地下鬼市: '地下鬼市',
  鬼市: '地下鬼市',
};

const MODE_LABELS = {
  road: '驿道官路',
  mountain: '山岭小径',
  water: '江河水道',
  hazard: '险恶荒径',
  local: '坊内步履',
};

const DANGER_LABELS = ['安稳', '偶有散匪', '凶险多伏', '绝险重地'];
const RUMOR_SOLAR_TERMS = ['处暑', '秋分'];

function clampCoord(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 50;
  return Math.max(4, Math.min(96, Math.round(n)));
}

function dedupeStrings(arr) {
  return Array.from(new Set((Array.isArray(arr) ? arr : []).filter((v) => typeof v === 'string' && v.trim())));
}

function getNodeById(worldMap, nodeId) {
  if (!worldMap?.nodes || !nodeId) return null;
  return worldMap.nodes.find((n) => n.id === nodeId) || null;
}

function normalizeSubLocation(node, candidate) {
  if (!candidate) return '';
  const text = String(candidate).trim();
  if (!text) return '';
  if (SUB_LOCATION_ALIAS_MAP[text] && Array.isArray(node?.subLocations) && node.subLocations.includes(SUB_LOCATION_ALIAS_MAP[text])) {
    return SUB_LOCATION_ALIAS_MAP[text];
  }
  if (Array.isArray(node?.subLocations)) {
    const exact = node.subLocations.find((s) => s === text || text.includes(s));
    if (exact) return exact;
  }
  return text.slice(0, 32);
}

/**
 * 获取剧本对应的世界舆图配置。武侠剧本返回 null。
 */
export function getStoryWorldMap(storyOrId) {
  if (!storyOrId) return null;
  if (typeof storyOrId === 'string') {
    return storyOrId === 'fanren_xiuxian' ? FANREN_WORLD_MAP : null;
  }
  if (typeof storyOrId === 'object') {
    if (storyOrId.worldMap && typeof storyOrId.worldMap === 'object') {
      return storyOrId.worldMap;
    }
    if (storyOrId.id === 'fanren_xiuxian') {
      return FANREN_WORLD_MAP;
    }
    if (storyOrId.genre === 'xianxia' && storyOrId.worldMap !== null) {
      return FANREN_WORLD_MAP;
    }
  }
  return null;
}

/**
 * 创建初始舆图状态，并根据开局地名解析落点。
 */
export function createInitialMapState(worldMap, currentLocation = '') {
  if (!worldMap || !Array.isArray(worldMap.nodes) || worldMap.nodes.length === 0) {
    return null;
  }
  const defaultNode = getNodeById(worldMap, worldMap.defaultNodeId) || worldMap.nodes[0];
  const defaultDiscovered = worldMap.nodes
    .filter((n) => n.defaultDiscovered)
    .map((n) => n.id);
  const discoveredNodeIds = dedupeStrings([...defaultDiscovered, defaultNode.id]);

  const base = {
    regionId: defaultNode.regionId || worldMap.defaultRegionId || 'region_songchuan',
    nodeId: defaultNode.id,
    subLocation: '',
    activeSecretId: null,
    discoveredNodeIds,
    visitedNodeIds: [defaultNode.id],
    discoveredSecretIds: [],
    secretOpenedAt: {},
    ephemeralNodes: [],
  };

  if (typeof currentLocation === 'string' && currentLocation.trim()) {
    return resolveLocationNode(currentLocation, worldMap, base).nextMapState;
  }
  return base;
}

/**
 * 清洗并兼容老存档的舆图状态（过滤非法 ID、补齐默认已发现节点、钳制临时节点上限）。
 */
export function sanitizeMapState(raw, worldMap, currentLocation = '') {
  if (!worldMap || !Array.isArray(worldMap.nodes) || worldMap.nodes.length === 0) {
    return null;
  }
  if (!raw || typeof raw !== 'object') {
    return createInitialMapState(worldMap, currentLocation);
  }

  const validRegionIds = new Set((worldMap.regions || []).map((r) => r.id));
  const validNodeIds = new Set(worldMap.nodes.map((n) => n.id));
  const validSecretIds = new Set((worldMap.secretSites || []).map((s) => s.id));
  const defaultDiscovered = worldMap.nodes.filter((n) => n.defaultDiscovered).map((n) => n.id);

  const hasValidNode = typeof raw.nodeId === 'string' && validNodeIds.has(raw.nodeId);
  const fallbackNodeId = validNodeIds.has(worldMap.defaultNodeId)
    ? worldMap.defaultNodeId
    : worldMap.nodes[0].id;
  const nodeId = hasValidNode ? raw.nodeId : fallbackNodeId;
  const currentNode = getNodeById(worldMap, nodeId);

  const regionId = (typeof raw.regionId === 'string' && validRegionIds.has(raw.regionId))
    ? raw.regionId
    : (currentNode?.regionId || worldMap.defaultRegionId || 'region_songchuan');

  const subLocation = typeof raw.subLocation === 'string' ? raw.subLocation.trim().slice(0, 40) : '';
  const activeSecretId = (typeof raw.activeSecretId === 'string' && validSecretIds.has(raw.activeSecretId))
    ? raw.activeSecretId
    : null;

  const discoveredNodeIds = dedupeStrings([
    ...defaultDiscovered,
    ...(Array.isArray(raw.discoveredNodeIds) ? raw.discoveredNodeIds.filter((id) => validNodeIds.has(id)) : []),
    nodeId,
  ]);

  const visitedNodeIds = dedupeStrings([
    ...(Array.isArray(raw.visitedNodeIds) ? raw.visitedNodeIds.filter((id) => validNodeIds.has(id)) : []),
    nodeId,
  ]);

  const discoveredSecretIds = dedupeStrings(
    (Array.isArray(raw.discoveredSecretIds) ? raw.discoveredSecretIds : []).filter((id) => validSecretIds.has(id))
  );

  const secretOpenedAt = {};
  if (raw.secretOpenedAt && typeof raw.secretOpenedAt === 'object') {
    for (const [sid, turn] of Object.entries(raw.secretOpenedAt)) {
      if (validSecretIds.has(sid) && Number.isFinite(Number(turn)) && Number(turn) >= 0) {
        secretOpenedAt[sid] = Math.floor(Number(turn));
      }
    }
  }

  const rawEphemeral = Array.isArray(raw.ephemeralNodes) ? raw.ephemeralNodes : [];
  const ephemeralNodes = [];
  const seenEpNames = new Set();
  for (const item of rawEphemeral) {
    if (!item || typeof item !== 'object') continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 32) : '';
    if (!name || seenEpNames.has(name)) continue;
    seenEpNames.add(name);
    const anchorNodeId = validNodeIds.has(item.anchorNodeId) ? item.anchorNodeId : nodeId;
    const anchor = getNodeById(worldMap, anchorNodeId) || currentNode;
    const pos = Array.isArray(item.pos) && item.pos.length === 2
      ? [clampCoord(item.pos[0]), clampCoord(item.pos[1])]
      : [clampCoord((anchor?.pos?.[0] ?? 50) + 6), clampCoord((anchor?.pos?.[1] ?? 50) - 4)];
    ephemeralNodes.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `ep_${ephemeralNodes.length + 1}_${name}`,
      name,
      anchorNodeId,
      pos,
      discoveredAt: Number.isFinite(Number(item.discoveredAt)) ? Math.floor(Number(item.discoveredAt)) : 0,
    });
  }
  const trimmedEphemeral = ephemeralNodes.slice(-MAX_EPHEMERAL_NODES);

  const cleaned = {
    regionId,
    nodeId,
    subLocation,
    activeSecretId,
    discoveredNodeIds,
    visitedNodeIds,
    discoveredSecretIds,
    secretOpenedAt,
    ephemeralNodes: trimmedEphemeral,
  };

  if (!hasValidNode && typeof currentLocation === 'string' && currentLocation.trim()) {
    return resolveLocationNode(currentLocation, worldMap, cleaned).nextMapState;
  }
  return cleaned;
}

/**
 * 将自由文本地名解析为舆图节点、子地标或临时探索点。
 */
export function resolveLocationNode(locationText, worldMap, prevMapState = null) {
  if (!worldMap || !Array.isArray(worldMap.nodes) || worldMap.nodes.length === 0) {
    return {
      nextMapState: prevMapState || null,
      matchedNodeId: null,
      subLocation: '',
      changedNode: false,
      isEphemeral: false,
    };
  }

  const base = sanitizeMapState(prevMapState, worldMap);
  const rawText = String(locationText || '').trim();
  if (!rawText) {
    return {
      nextMapState: base,
      matchedNodeId: base.nodeId,
      subLocation: base.subLocation,
      changedNode: false,
      isEphemeral: false,
    };
  }

  const parts = rawText.split(/[·\-—/:：\s]+/).map((p) => p.trim()).filter(Boolean);
  let matchedNode = null;
  let subLocation = '';
  let discoveredSecretId = null;

  // 1. 优先精确命中节点名、子地标或别名
  for (const node of worldMap.nodes) {
    if (rawText === node.name || parts.includes(node.name)) {
      matchedNode = node;
      const extraPart = parts.find((p) => p !== node.name);
      if (extraPart) subLocation = normalizeSubLocation(node, extraPart);
      break;
    }
    if (Array.isArray(node.subLocations)) {
      const hitSub = node.subLocations.find((sub) => rawText === sub || parts.includes(sub) || rawText.includes(sub));
      if (hitSub) {
        matchedNode = node;
        subLocation = hitSub;
        break;
      }
    }
  }

  if (!matchedNode) {
    // 按别名长度降序匹配，避免短词误判
    const aliasPairs = [];
    for (const node of worldMap.nodes) {
      for (const alias of (node.aliases || [])) {
        if (typeof alias === 'string' && alias.trim()) {
          aliasPairs.push({ node, alias: alias.trim() });
        }
      }
    }
    aliasPairs.sort((a, b) => b.alias.length - a.alias.length);
    for (const { node, alias } of aliasPairs) {
      if (rawText === alias || parts.includes(alias) || rawText.includes(alias)) {
        matchedNode = node;
        if (SUB_LOCATION_ALIAS_MAP[alias]) {
          subLocation = SUB_LOCATION_ALIAS_MAP[alias];
        } else {
          const extraPart = parts.find((p) => p !== alias && p !== node.name);
          if (extraPart) subLocation = normalizeSubLocation(node, extraPart);
        }
        break;
      }
    }
  }

  // 2. 模糊包含命中节点名或核心前缀
  if (!matchedNode) {
    for (const node of worldMap.nodes) {
      const stem = node.name.length >= 3 ? node.name.slice(0, 2) : node.name;
      if (rawText.includes(node.name) || (stem.length >= 2 && rawText.includes(stem))) {
        matchedNode = node;
        const extraPart = parts.find((p) => !p.includes(stem));
        if (extraPart) subLocation = normalizeSubLocation(node, extraPart);
        break;
      }
    }
  }

  // 3. 检查是否命中秘境名称，自动归口至邻近节点并记录发现
  if (!matchedNode && Array.isArray(worldMap.secretSites)) {
    const hitSite = worldMap.secretSites.find((site) => rawText.includes(site.name));
    if (hitSite) {
      matchedNode = getNodeById(worldMap, hitSite.nearNodeId) || getNodeById(worldMap, base.nodeId);
      subLocation = hitSite.name;
      discoveredSecretId = hitSite.id;
    }
  }

  // 4. 命中主节点
  if (matchedNode) {
    const discoveredNodeIds = dedupeStrings([...base.discoveredNodeIds, matchedNode.id]);
    const visitedNodeIds = dedupeStrings([...base.visitedNodeIds, matchedNode.id]);
    const mentionedSecrets = Array.isArray(worldMap.secretSites)
      ? worldMap.secretSites.filter((site) => site?.name && rawText.includes(site.name))
      : [];
    const mentionedSecretIds = mentionedSecrets.map((site) => site.id);
    const activeSecretHit = discoveredSecretId
      ? (worldMap.secretSites || []).find((site) => site.id === discoveredSecretId) || null
      : mentionedSecrets.find((site) => site.nearNodeId === matchedNode.id) || null;
    const discoveredSecretIds = dedupeStrings([
      ...base.discoveredSecretIds,
      ...(discoveredSecretId ? [discoveredSecretId] : []),
      ...mentionedSecretIds,
    ]);
    const changedNode = matchedNode.id !== base.nodeId;
    const nextMapState = {
      ...base,
      regionId: matchedNode.regionId || base.regionId,
      nodeId: matchedNode.id,
      subLocation,
      activeSecretId: activeSecretHit ? activeSecretHit.id : null,
      discoveredNodeIds,
      visitedNodeIds,
      discoveredSecretIds,
    };
    return {
      nextMapState,
      matchedNodeId: matchedNode.id,
      subLocation,
      changedNode,
      isEphemeral: false,
    };
  }

  // 5. 未命中任何主节点或秘境：作为临时探索点挂靠在当前锚点旁（FIFO 最多 6 个）
  const anchorNode = getNodeById(worldMap, base.nodeId) || worldMap.nodes[0];
  const existing = base.ephemeralNodes.find((ep) => ep.name === rawText);
  let nextEphemerals = base.ephemeralNodes;
  if (!existing) {
    const slotIdx = base.ephemeralNodes.length % EPHEMERAL_OFFSETS.length;
    const [dx, dy] = EPHEMERAL_OFFSETS[slotIdx];
    const newEp = {
      id: `ep_${anchorNode.id}_${base.ephemeralNodes.length + 1}_${rawText.slice(0, 8)}`,
      name: rawText.slice(0, 32),
      anchorNodeId: anchorNode.id,
      pos: [clampCoord(anchorNode.pos[0] + dx), clampCoord(anchorNode.pos[1] + dy)],
      discoveredAt: 0,
    };
    nextEphemerals = [...base.ephemeralNodes, newEp].slice(-MAX_EPHEMERAL_NODES);
  }

  const nextMapState = {
    ...base,
    subLocation: rawText.slice(0, 32),
    activeSecretId: null,
    ephemeralNodes: nextEphemerals,
  };
  return {
    nextMapState,
    matchedNodeId: anchorNode.id,
    subLocation: nextMapState.subLocation,
    changedNode: false,
    isEphemeral: true,
  };
}

/**
 * 计算所有动态秘境当前状态（hidden | rumored | open | closed）。
 */
export function computeSecretSiteStates(worldMap, mapState = null, worldClocks = [], turnCount = 0, currentTime = '') {
  if (!worldMap || !Array.isArray(worldMap.secretSites)) return [];

  const clocks = Array.isArray(worldClocks) ? worldClocks : [];
  const turn = Math.max(0, Math.floor(Number(turnCount) || 0));
  const timeText = String(currentTime || '');
  const discoveredSecrets = new Set(Array.isArray(mapState?.discoveredSecretIds) ? mapState.discoveredSecretIds : []);
  const openedAtMap = (mapState?.secretOpenedAt && typeof mapState.secretOpenedAt === 'object')
    ? mapState.secretOpenedAt
    : {};

  return worldMap.secretSites.map((site) => {
    let status = 'hidden';
    let remainingTurns = null;
    let progressRatio = 0;
    let statusLabel = '尚未显迹';

    if (site.triggerType === 'clock') {
      const clock = clocks.find((c) => c && c.id === site.linkedClockId);
      const segments = Math.max(1, Number(clock?.segments) || 8);
      const progress = Math.max(0, Number(clock?.progress) || 0);
      progressRatio = Math.min(1, Number((progress / segments).toFixed(2)));
      const isTriggered = clock?.status === 'resolved' || progress >= segments;
      const duration = Math.max(1, Number(site.durationTurns) || 8);

      if (isTriggered) {
        const openedAt = openedAtMap[site.id];
        if (openedAt != null && turn - openedAt >= duration) {
          status = 'closed';
          remainingTurns = 0;
          statusLabel = '禁制已闭';
        } else {
          status = 'open';
          remainingTurns = openedAt != null ? Math.max(1, duration - (turn - openedAt)) : duration;
          statusLabel = '秘境已启';
        }
      } else if (progressRatio >= (site.rumorAtRatio ?? 0.5)) {
        status = 'rumored';
        statusLabel = '风声渐起';
      } else {
        status = 'hidden';
        statusLabel = '尚未显迹';
      }
    } else if (site.triggerType === 'cycle') {
      const minTurn = Math.max(0, Number(site.minTurn) || 0);
      const interval = Math.max(1, Number(site.cycleInterval) || 24);
      const duration = Math.max(1, Number(site.cycleDuration) || 4);

      if (turn < minTurn) {
        progressRatio = minTurn > 0 ? Math.min(1, Number((turn / minTurn).toFixed(2))) : 0;
        if (minTurn - turn <= 2) {
          status = 'rumored';
          statusLabel = '潮信将至';
        } else {
          status = 'hidden';
          statusLabel = '隐于大泽';
        }
      } else {
        const offset = (turn - minTurn) % interval;
        if (offset < duration) {
          status = 'open';
          remainingTurns = duration - offset;
          progressRatio = 1;
          statusLabel = '夜市现世';
        } else if (interval - offset <= 2) {
          status = 'rumored';
          progressRatio = Number((offset / interval).toFixed(2));
          statusLabel = '潮信将至';
        } else {
          status = 'hidden';
          progressRatio = Number((offset / interval).toFixed(2));
          statusLabel = '隐于大泽';
        }
      }
    } else if (site.triggerType === 'discovery') {
      const duration = Math.max(1, Number(site.durationTurns) || 10);
      if (discoveredSecrets.has(site.id)) {
        progressRatio = 1;
        const openedAt = openedAtMap[site.id];
        if (openedAt != null && turn - openedAt >= duration) {
          status = 'closed';
          remainingTurns = 0;
          statusLabel = '旧窟已竭';
        } else {
          status = 'open';
          remainingTurns = openedAt != null ? Math.max(1, duration - (turn - openedAt)) : duration;
          statusLabel = '旧窟已现';
        }
      } else {
        status = 'hidden';
        statusLabel = '未探得踪迹';
      }
    } else if (site.triggerType === 'solarTerm') {
      const terms = Array.isArray(site.solarTerms) ? site.solarTerms : [];
      const isOpen = terms.some((t) => timeText.includes(t));
      if (isOpen) {
        status = 'open';
        progressRatio = 1;
        statusLabel = '应节而开';
      } else if (RUMOR_SOLAR_TERMS.some((t) => timeText.includes(t))) {
        status = 'rumored';
        progressRatio = 0.6;
        statusLabel = '霜露将凝';
      } else {
        status = 'hidden';
        statusLabel = '未至节候';
      }
    }

    return {
      ...site,
      status,
      remainingTurns,
      progressRatio,
      statusLabel,
    };
  });
}

/**
 * 计算节点态势告警（例如北境魔道南侵进度 >= 50% 时，镇寒关亮起警示）。
 */
export function getNodeAlerts(worldMap, worldClocks = []) {
  const alerts = {};
  if (!worldMap || !Array.isArray(worldClocks)) return alerts;

  const demonClock = worldClocks.find((c) => c && c.id === 'clock_demon_invasion');
  if (demonClock && getNodeById(worldMap, 'node_zhenhan')) {
    const segments = Math.max(1, Number(demonClock.segments) || 10);
    const progress = Math.max(0, Number(demonClock.progress) || 0);
    const ratio = Math.min(1, Number((progress / segments).toFixed(2)));
    if (demonClock.status === 'resolved' || ratio >= 0.5) {
      const isDanger = demonClock.status === 'resolved' || ratio >= 1;
      alerts.node_zhenhan = [
        {
          id: 'alert_demon_invasion',
          level: isDanger ? 'danger' : 'warning',
          label: isDanger ? '魔道压境' : '北境告急',
          detail: isDanger
            ? '玄阴宗联军南压镇寒关，北境烽烟大起'
            : '镇寒关外魔修探子频现，正道各宗已起戒备',
          clockId: demonClock.id,
          progressRatio: ratio,
        },
      ];
    }
  }
  return alerts;
}

/**
 * 基于加权最短路（优先最少回合、次最少跳数、次最低风险）计算两节点行程估算。
 * 筑基及以上（neili >= 100）总耗时减 1 回合（最低 1 回合）。
 */
export function computeTravelEstimate(worldMap, fromNodeId, toNodeId, neili = 0) {
  if (!worldMap || !getNodeById(worldMap, fromNodeId) || !getNodeById(worldMap, toNodeId)) {
    return null;
  }
  if (fromNodeId === toNodeId) {
    return {
      turns: 0,
      baseTurns: 0,
      hops: 0,
      maxDangerTier: 0,
      primaryMode: 'local',
      pathNodeIds: [fromNodeId],
      reachable: true,
    };
  }

  const adj = new Map();
  for (const node of worldMap.nodes) adj.set(node.id, []);
  for (const edge of (worldMap.edges || [])) {
    if (!adj.has(edge.from) || !adj.has(edge.to)) continue;
    adj.get(edge.from).push({ to: edge.to, edge });
    adj.get(edge.to).push({ to: edge.from, edge });
  }

  const best = new Map();
  best.set(fromNodeId, {
    baseTurns: 0,
    hops: 0,
    maxDangerTier: 0,
    pathNodeIds: [fromNodeId],
    edges: [],
  });
  const queue = [fromNodeId];

  const isBetter = (a, b) => {
    if (!b) return true;
    if (a.baseTurns !== b.baseTurns) return a.baseTurns < b.baseTurns;
    if (a.hops !== b.hops) return a.hops < b.hops;
    return a.maxDangerTier < b.maxDangerTier;
  };

  while (queue.length > 0) {
    queue.sort((idA, idB) => {
      const a = best.get(idA);
      const b = best.get(idB);
      if (a.baseTurns !== b.baseTurns) return a.baseTurns - b.baseTurns;
      if (a.hops !== b.hops) return a.hops - b.hops;
      return a.maxDangerTier - b.maxDangerTier;
    });
    const curId = queue.shift();
    const cur = best.get(curId);
    if (curId === toNodeId) break;

    for (const { to, edge } of (adj.get(curId) || [])) {
      const candidate = {
        baseTurns: cur.baseTurns + Math.max(1, Number(edge.baseTurns) || 1),
        hops: cur.hops + 1,
        maxDangerTier: Math.max(cur.maxDangerTier, Number(edge.dangerTier) || 0),
        pathNodeIds: [...cur.pathNodeIds, to],
        edges: [...cur.edges, edge],
      };
      if (isBetter(candidate, best.get(to))) {
        best.set(to, candidate);
        if (!queue.includes(to)) queue.push(to);
      }
    }
  }

  const result = best.get(toNodeId);
  if (!result) {
    return {
      turns: Infinity,
      baseTurns: Infinity,
      hops: -1,
      maxDangerTier: 0,
      primaryMode: 'none',
      pathNodeIds: [],
      reachable: false,
    };
  }

  const modeCounts = {};
  let primaryMode = 'road';
  let maxCount = 0;
  for (const edge of result.edges) {
    const mode = edge.mode || 'road';
    modeCounts[mode] = (modeCounts[mode] || 0) + 1;
    if (modeCounts[mode] >= maxCount) {
      maxCount = modeCounts[mode];
      primaryMode = mode;
    }
  }

  const isFoundationOrAbove = (Number(neili) || 0) >= 100;
  const turns = isFoundationOrAbove
    ? Math.max(1, result.baseTurns - 1)
    : result.baseTurns;

  return {
    turns,
    baseTurns: result.baseTurns,
    hops: result.hops,
    maxDangerTier: result.maxDangerTier,
    primaryMode,
    pathNodeIds: result.pathNodeIds,
    reachable: true,
  };
}

/**
 * 构建注入 LLM 的精炼 [地理硬约束] 段落（约 90~130 tokens）。
 */
export function buildWorldMapPromptBlock(gameState, worldMap) {
  if (!worldMap || !Array.isArray(worldMap.nodes)) return '';

  const mapState = sanitizeMapState(gameState?.mapState, worldMap, gameState?.currentLocation);
  const region = (worldMap.regions || []).find((r) => r.id === mapState.regionId) || worldMap.regions?.[0];
  const node = getNodeById(worldMap, mapState.nodeId) || worldMap.nodes[0];
  const neili = Number(gameState?.playerAttributes?.neili ?? gameState?.attributes?.neili) || 0;

  const directNeighbors = [];
  for (const edge of (worldMap.edges || [])) {
    const otherId = edge.from === node.id ? edge.to : (edge.to === node.id ? edge.from : null);
    if (!otherId) continue;
    const other = getNodeById(worldMap, otherId);
    if (!other) continue;
    const turns = neili >= 100 ? Math.max(1, edge.baseTurns - 1) : edge.baseTurns;
    const danger = DANGER_LABELS[Math.min(DANGER_LABELS.length - 1, edge.dangerTier || 0)];
    directNeighbors.push(`${other.name}(${turns}回合·${danger})`);
  }

  const secretStates = computeSecretSiteStates(
    worldMap,
    mapState,
    gameState?.worldClocks,
    gameState?.turnCount,
    gameState?.currentTime
  ).filter((s) => s.status === 'open' || s.status === 'rumored');

  const alerts = getNodeAlerts(worldMap, gameState?.worldClocks);
  const activeSecret = mapState.activeSecretId
    ? (worldMap.secretSites || []).find((s) => s.id === mapState.activeSecretId) || null
    : null;
  const secretExtraSub = (activeSecret && mapState.subLocation && mapState.subLocation !== activeSecret.name && !mapState.subLocation.includes(activeSecret.name))
    ? mapState.subLocation
    : '';
  const locHeader = activeSecret
    ? `${region?.name || '松川'}·${activeSecret.name}${secretExtraSub ? `·${secretExtraSub}` : ''}（秘境，出口邻近${node.name}）`
    : (mapState.subLocation
      ? `${region?.name || '松川'}·${node.name}·${mapState.subLocation}`
      : `${region?.name || '松川'}·${node.name}`);

  const lines = [
    `[地理硬约束] 当前所在：${locHeader}（${node.terrain}；治安：${node.localLaw}；常驻境界：${node.realmCeiling.common}，最高常驻${node.realmCeiling.maxPresent}）。`,
    `直达邻近：${directNeighbors.join('、') || '无直连驿道'}。`,
  ];

  if (secretStates.length > 0) {
    const secretSummary = secretStates
      .map((s) => {
        const nearNode = getNodeById(worldMap, s.nearNodeId);
        const nearTag = nearNode ? `[近${nearNode.name}]` : '';
        return `${s.name}${nearTag}(${s.statusLabel}${s.remainingTurns != null ? `·余${s.remainingTurns}回合` : ''})`;
      })
      .join('、');
    lines.push(`域内秘境动态：${secretSummary}。`);
  }

  if (alerts.node_zhenhan?.length) {
    lines.push(`边关态势：镇寒关${alerts.node_zhenhan[0].label}（${alerts.node_zhenhan[0].detail}）。`);
  }

  lines.push('铁律：严禁单回合跨非直连节点瞬移，前往秘境须自其邻近节点入内，亦不得凭空降临超出本节点最高常驻境界的陌生老怪。');
  return lines.join('\n');
}

/**
 * 生成规范的“启程前往”行动文案（支持普通节点、子地标、已开启秘境、临时探索点）。
 */
export function formatTravelActionText(worldMap, fromNodeId, target, options = {}) {
  if (!worldMap || !target) return '';
  const fromNode = getNodeById(worldMap, fromNodeId) || getNodeById(worldMap, worldMap.defaultNodeId) || worldMap.nodes[0];
  const neili = Number(options?.neili) || 0;

  // 支持直接传 nodeId 字符串
  const spec = typeof target === 'string'
    ? { type: options?.subLocation ? 'subLocation' : 'node', id: target, subLocation: options?.subLocation }
    : target;

  const targetType = spec.type || (spec.subLocation ? 'subLocation' : 'node');

  if (targetType === 'subLocation') {
    const targetNode = getNodeById(worldMap, spec.nodeId || spec.id) || fromNode;
    const sub = String(spec.subLocation || options?.subLocation || '').trim();
    if (!targetNode || !sub) return '';
    if (targetNode.id === fromNode.id) {
      return `起身前往${targetNode.name}·${sub}走动办事`;
    }
    const est = computeTravelEstimate(worldMap, fromNode.id, targetNode.id, neili);
    const danger = DANGER_LABELS[Math.min(DANGER_LABELS.length - 1, est?.maxDangerTier || 0)];
    return `启程离开${fromNode.name}，前往${targetNode.name}·${sub}（约${est?.turns || 1}回合，${danger}）`;
  }

  if (targetType === 'secret') {
    const site = (worldMap.secretSites || []).find((s) => s.id === (spec.id || spec.siteId));
    if (!site) return '';
    const nearNode = getNodeById(worldMap, site.nearNodeId) || fromNode;
    if (fromNode.id === nearNode.id) {
      return `自${fromNode.name}整备出发，探入已现世的「${site.name}」`;
    }
    const est = computeTravelEstimate(worldMap, fromNode.id, nearNode.id, neili);
    return `启程经${nearNode.name}前往探访「${site.name}」（约${est?.turns || 1}回合）`;
  }

  if (targetType === 'ephemeral') {
    const name = String(spec.name || '').trim();
    if (!name) return '';
    const anchorNode = getNodeById(worldMap, spec.anchorNodeId) || fromNode;
    if (fromNode.id === anchorNode.id) {
      return `自${fromNode.name}折往附近的「${name}」继续探查`;
    }
    const est = computeTravelEstimate(worldMap, fromNode.id, anchorNode.id, neili);
    return `启程经${anchorNode.name}前往「${name}」探查（约${est?.turns || 1}回合）`;
  }

  // 默认普通节点
  const targetNode = getNodeById(worldMap, spec.id || spec.nodeId);
  if (!targetNode) return '';
  if (targetNode.id === fromNode.id) {
    return `在${targetNode.name}一带巡行打探`;
  }
  const est = computeTravelEstimate(worldMap, fromNode.id, targetNode.id, neili);
  const modeLabel = MODE_LABELS[est?.primaryMode] || '山道';
  const danger = DANGER_LABELS[Math.min(DANGER_LABELS.length - 1, est?.maxDangerTier || 0)];
  return `启程离开${fromNode.name}，沿${modeLabel}前往${targetNode.name}（约${est?.turns || 1}回合，${danger}）`;
}

