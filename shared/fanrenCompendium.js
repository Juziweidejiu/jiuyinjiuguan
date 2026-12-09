/**
 * 《问道凡尘：青松坊市》双端同构修仙百宝图录（零外部依赖纯 ES Module）
 * 严格保持 server/utils/fanrenCompendium.js 与 client/src/utils/fanrenCompendium.js 逐字节一致。
 */

export const FANREN_REALMS = {
  tiers: [
    {
      id: 'qi_refining',
      name: '炼气期',
      neiliRange: [0, 99],
      lifespanCap: 110,
      maxGearTier: 2,
      maxGearLabel: '2档·顶阶法器（奇遇上限：一次性3档符宝）',
      maxAtk: 6,
      maxDef: 6,
      maxHpBonus: 30,
      maxRollMod: 2,
      silverPerEvent: [30, 80],
      enemyRealmLabel: '炼气一层至十二层',
    },
    {
      id: 'foundation',
      name: '筑基期',
      neiliRange: [100, 299],
      lifespanCap: 220,
      maxGearTier: 3,
      maxGearLabel: '3档·伪法宝或符宝（奇遇上限：残缺4档古宝）',
      maxAtk: 10,
      maxDef: 10,
      maxHpBonus: 50,
      maxRollMod: 3,
      silverPerEvent: [150, 400],
      enemyRealmLabel: '筑基初至后期',
    },
    {
      id: 'golden_core',
      name: '结丹期',
      neiliRange: [300, 5000],
      lifespanCap: 500,
      maxGearTier: 4,
      maxGearLabel: '4档·本命法宝或上古奇宝',
      maxAtk: 14,
      maxDef: 14,
      maxHpBonus: 90,
      maxRollMod: 4,
      silverPerEvent: [800, 2000],
      enemyRealmLabel: '结丹初至后期（偶现元婴威压）',
    },
  ],
  antiInflationRules: [
    '第一步·定界：依主角当前法力修为锁定当回合允许生成的最高品阶，炼气期不常驻3档以上法宝。',
    '第二步·钳数：动态装备攻防与气血加成不得越过当前境界上限（炼气攻防+6血+30，筑基+10血+50，结丹+14血+90）。',
    '第三步·限骰：单一功法、法器或符箓带来的单轮修仙检定修正不超过境界上限（炼气+2，筑基+3，结丹+4）。',
    '第四步·净词：放行古典修仙词，严禁网游面板腔、现代穿越词、西幻奇幻词、网文油腻套话及括号层数后缀。',
  ],
};

export const FANREN_SECTS = [
  {
    id: 'qingshuanggu',
    name: '青霜谷',
    alias: '青霜谷',
    alignment: 'righteous',
    singleSectLocked: true,
    positioning: '正道剑阵与灵植大宗',
    joinRequirement: '炼气四层过灵根勘验，或持本谷修士引荐令可入外门',
    benefits: {
      outer: '月例5下品灵石，《青木长春诀》，青竹飞剑',
      inner: '筑基分配灵脉洞府，可择《寒霜剑典》或《青元剑芒》，享筑基丹兑换权',
      elder: '结丹出师转客卿长老，赐护山阵令与本命剑材',
    },
    hiddenRule: '规矩森严，严禁明面残杀同门；但灵药园与禁地名额暗中按山头派系分配。',
    graduationAndBetrayal: '结丹可体面出师转客卿；未结丹叛宗则追杀风声+60，激活执法堂锁魂并封锁青松坊市。',
  },
  {
    id: 'chiyanmen',
    name: '赤焰门',
    alias: '赤焰门',
    alignment: 'righteous',
    singleSectLocked: true,
    positioning: '炼器与火法大宗',
    joinRequirement: '炼气四层配火或金灵根，或献上寒铁精金可入外门',
    benefits: {
      outer: '月例6下品灵石，《离火指》，玄铁重刀',
      inner: '筑基可习《丹火御灵诀》，低价兑换金光砖或裂山铜印',
      elder: '结丹授《焚天真炎诀》并开放地火炼器室',
    },
    hiddenRule: '实力为尊、门风霸道，上好矿脉与地火炉位向真灵根与嫡系倾斜。',
    graduationAndBetrayal: '结丹须留一件3档以上炼器成品方可出师；叛宗追杀风声+70，遭好战门人悬赏追猎。',
  },
  {
    id: 'baiyaotang',
    name: '百药堂',
    alias: '百药堂',
    alignment: 'righteous',
    singleSectLocked: true,
    positioning: '丹道立宗，前期最安稳',
    joinRequirement: '炼气三层配木或火灵根，或当堂炼制黄龙丹过关',
    benefits: {
      outer: '月例4下品灵石，药园灵草配额，黄龙丹丹方',
      inner: '筑基授《枯荣生生经》，平价购清灵洗髓丹',
      elder: '结丹享百年灵草优先配额与降尘丹丹方',
    },
    hiddenRule: '外门药农采药指标颇紧，本门斗法偏弱，但各宗皆卖几分薄面、少遭寻衅。',
    graduationAndBetrayal: '结丹出师仍享全州药铺九折；叛宗则被正道药铺联合拉黑，丹药采购价翻倍。',
  },
  {
    id: 'xuanyinzong',
    name: '玄阴宗',
    alias: '玄阴宗',
    alignment: 'demonic',
    singleSectLocked: true,
    positioning: '北境魔道鬼道大宗',
    joinRequirement: '炼气四层且煞气不低于15，或递交投名状（与正道三宗互斥）',
    benefits: {
      outer: '赐燃血丹、子母追魂刃',
      inner: '筑基授血雾隐身符法门与伪法宝借用权',
      elder: '结丹授《玄阴化影遁》与《大衍炼神诀》残篇',
    },
    hiddenRule: '同门相残不留把柄即默许，进境极快但丹毒与煞气累积猛烈。',
    graduationAndBetrayal: '无和平出师之例，须结丹实力压服长老方可自立；叛宗追杀风声+80，遭魔修搜魂夺宝。',
  },
  {
    id: 'sanxiumeng',
    name: '散修盟',
    alias: '散修盟 / 地下鬼市',
    alignment: 'neutral',
    singleSectLocked: false,
    positioning: '自由散修网络（不占单宗门锁）',
    joinRequirement: '青松坊市或茶楼登记名册即可，随时可拜入四大宗门或回归',
    benefits: {
      outer: '无月例与靠山，但免受宗门战时征召',
      inner: '凭道号声望解锁鬼市销赃、淘古修残缺玉简与高阶符箓黑市',
      elder: '结丹散修长老可享沧溟拍卖行贵宾密室席位',
    },
    hiddenRule: '认灵石不认交情，交易概不退换，财露白极易被暗中尾随。',
    graduationAndBetrayal: '无叛宗惩罚；若在鬼市黑吃黑破坏规矩，将被鬼市永久拉黑并挂暗花追杀。',
  },
];

export const FANREN_ARTS = [
  // 炼气期（6门）
  {
    id: 'art_qingmu_changchun',
    name: '青木长春诀',
    realm: '炼气',
    tierNum: 1,
    tier: '1档中品',
    role: '主修吐纳',
    sect: '青霜谷',
    element: '木',
    maxNeili: 150,
    cultivationRate: 1.15,
    breakthroughMod: 0,
    passiveStats: { maxHpBonus: 10, lifespanBonus: 10 },
    rollBonus: null,
    meditateSideEffect: { injuryDelta: -1, lingliBonus: 3 },
    requirements: { minNeili: 0 },
    rollMod: 1,
    priceRange: [55, 80],
    summary: '青霜谷入门木系吐纳法，温润延寿、微缓丹毒，稳健过渡至筑基初期。',
    tags: ['炼气', '青霜谷', '百药堂', '木火', '青松坊市', '陈青石', '许晚晴'],
  },
  {
    id: 'art_gengjin_yangjian',
    name: '庚金养剑录',
    realm: '炼气',
    tierNum: 1,
    tier: '1档中品',
    role: '主修吐纳',
    sect: '赤焰门',
    element: '金',
    maxNeili: 150,
    cultivationRate: 1.1,
    breakthroughMod: 0,
    passiveStats: { atk: 2 },
    rollBonus: { mod: 1, scopes: ['conflict'] },
    meditateSideEffect: null,
    requirements: { minNeili: 0 },
    rollMod: 1,
    priceRange: [55, 80],
    summary: '以庚金灵气蕴养飞剑，斗法锋锐，适合前期护卫与御剑起步。',
    tags: ['炼气', '金水', '飞剑', '游剑门徒', '马山河', '青霜谷'],
  },
  {
    id: 'art_xuanshui_tuna',
    name: '玄水吐纳经',
    realm: '炼气',
    tierNum: 1,
    tier: '1档中品',
    role: '主修吐纳',
    sect: '散修盟',
    element: '水',
    maxNeili: 150,
    cultivationRate: 1.12,
    breakthroughMod: 0,
    passiveStats: { def: 2, spiritBonus: 2 },
    rollBonus: { mod: 1, scopes: ['stealth'] },
    meditateSideEffect: { lingliBonus: 6 },
    requirements: { minNeili: 0 },
    rollMod: 1,
    priceRange: [50, 75],
    summary: '散修流传的水行法门，回灵迅捷、气息绵柔，擅隐匿避险与守御。',
    tags: ['炼气', '金土水', '画符', '散修盟', '孙老道'],
  },
  {
    id: 'art_lihuo_zhi',
    name: '离火指',
    realm: '炼气',
    tierNum: 1,
    tier: '1档·下品',
    role: '攻伐术法',
    sect: '赤焰门',
    element: '火',
    rollMod: 1,
    priceRange: [25, 55],
    summary: '凝火于指的实用小术，单体攻伐检定+1，专克阴魂木魅。',
    tags: ['炼气', '赤焰门', '火法', '攻伐'],
  },
  {
    id: 'art_houtu_lingdun',
    name: '厚土灵盾术',
    realm: '炼气',
    tierNum: 1,
    tier: '1档·下品',
    role: '防御护体',
    sect: '青霜谷',
    element: '土',
    rollMod: 1,
    priceRange: [30, 65],
    summary: '瞬发土系灵光盾，临阵防御检定+1，可抵消一次寻常伤害。',
    tags: ['炼气', '青霜谷', '赵严', '护体', '防御'],
  },
  {
    id: 'art_guixi_lianqi',
    name: '龟息敛气法',
    realm: '炼气',
    tierNum: 2,
    tier: '2档·中品',
    role: '遁术敛息',
    sect: '散修盟',
    element: '水',
    rollMod: 1,
    priceRange: [120, 220],
    summary: '主动压低显露修为一至三层，隐匿与防神识探查检定+1。',
    tags: ['炼气', '散修盟', '孙老道', '早市', '敛息', '钓鱼'],
  },
  // 筑基期（6门）
  {
    id: 'art_kurong_shengsheng',
    name: '枯荣生生经',
    realm: '筑基',
    tierNum: 3,
    tier: '3档上品',
    role: '主修吐纳',
    sect: '百药堂',
    element: '木',
    maxNeili: 999,
    cultivationRate: 1.5,
    breakthroughMod: 1,
    passiveStats: { def: 3, maxHpBonus: 30, lifespanBonus: 30 },
    rollBonus: null,
    meditateSideEffect: { injuryDelta: -3, lingliBonus: 5 },
    requirements: { minNeili: 100 },
    rollMod: 2,
    priceRange: [850, 1400],
    summary: '百药堂镇宗延寿奇功，以荣化枯强效逼除丹毒，嗑药冲境最佳兜底。',
    tags: ['筑基', '百药堂', '宋清虚', '丹毒', '内门'],
  },
  {
    id: 'art_hanshuang_jiandian',
    name: '寒霜剑典',
    realm: '筑基',
    tierNum: 3,
    tier: '3档上品',
    role: '主修吐纳',
    sect: '青霜谷',
    element: '水',
    maxNeili: 999,
    cultivationRate: 1.52,
    breakthroughMod: 1,
    passiveStats: { atk: 5, def: 3, spiritBonus: 3 },
    rollBonus: { mod: 2, scopes: ['conflict'] },
    meditateSideEffect: null,
    requirements: { minNeili: 100 },
    rollMod: 2,
    priceRange: [900, 1500],
    summary: '青霜谷内门水剑真传，凝寒霜入剑芒，正面斗法攻守兼备。',
    tags: ['筑基', '青霜谷', '韩无咎', '内门', '剑修'],
  },
  {
    id: 'art_danhuo_yuling',
    name: '丹火御灵诀',
    realm: '筑基',
    tierNum: 2,
    tier: '2档·中品',
    role: '百艺辅修',
    sect: '赤焰门',
    element: '火',
    rollMod: 2,
    priceRange: [160, 280],
    summary: '以丹田真火替代凡火，炼丹与炼器检定+2，大幅降低炸炉损材。',
    tags: ['筑基', '赤焰门', '严烈', '炼丹', '炼器'],
  },
  {
    id: 'art_qingyuan_jianmang',
    name: '青元剑芒',
    realm: '筑基',
    tierNum: 3,
    tier: '3档·上品',
    role: '攻伐术法',
    sect: '青霜谷',
    element: '木',
    rollMod: 2,
    priceRange: [260, 420],
    summary: '化法力为数道凝实剑芒，配合搏命姿态爆发检定+2，擅破灵盾。',
    tags: ['筑基', '青霜谷', '赵严', '剑芒', '斗法'],
  },
  {
    id: 'art_jingang_huti',
    name: '金刚护体罩',
    realm: '筑基',
    tierNum: 2,
    tier: '2档·中品',
    role: '防御护体',
    sect: '散修盟',
    element: '金',
    rollMod: 2,
    priceRange: [140, 240],
    summary: '周身凝结淡金光幕，抵御法器轰击与偷袭暗算检定+2。',
    tags: ['筑基', '防御', '护体', '散修盟'],
  },
  {
    id: 'art_yufeng_qingshen',
    name: '御风轻身遁',
    realm: '筑基',
    tierNum: 3,
    tier: '3档·上品',
    role: '遁术敛息',
    sect: '散修盟',
    element: '风',
    rollMod: 2,
    priceRange: [280, 450],
    summary: '化青虹疾驰远遁，配合稳妥姿态脱战逃跑检定+2，跨阶保命技。',
    tags: ['筑基', '吴长风', '遁术', '逃遁', '血雾禁地'],
  },
  // 结丹期（6门）
  {
    id: 'art_dayan_lianshen',
    name: '大衍炼神诀',
    realm: '结丹',
    tierNum: 4,
    tier: '4档极品',
    role: '主修神识',
    sect: '散修盟',
    element: '神',
    maxNeili: 2000,
    cultivationRate: 1.75,
    breakthroughMod: 2,
    passiveStats: { atk: 2, def: 2, spiritBonus: 12 },
    rollBonus: { mod: 3, scopes: ['stealth', 'craft'] },
    meditateSideEffect: { karmaDelta: -2, lingliBonus: 8 },
    requirements: { minNeili: 300 },
    rollMod: 3,
    priceRange: [4200, 6000],
    priceNote: '高阶难求',
    summary: '古传神识秘法，识海浩瀚可御百器破奇阵，清心镇煞却偏弱肉搏。',
    tags: ['结丹', '吴长风', '玄阴宗', '神识', '抹印'],
  },
  {
    id: 'art_fentian_zhenyan',
    name: '焚天真炎诀',
    realm: '结丹',
    tierNum: 4,
    tier: '4档极品',
    role: '主修吐纳',
    sect: '赤焰门',
    element: '火',
    maxNeili: 2000,
    cultivationRate: 1.85,
    breakthroughMod: 2,
    passiveStats: { atk: 7, def: 2, maxHpBonus: 15 },
    rollBonus: { mod: 3, scopes: ['conflict', 'craft'] },
    meditateSideEffect: { injuryDelta: 2, lingliBonus: 10 },
    requirements: { minNeili: 300 },
    rollMod: 3,
    priceRange: [4000, 5800],
    priceNote: '高阶难求',
    summary: '赤焰门至高火法，真炎焚敌炼宝皆臻绝顶，唯烈火灼脉须常备清毒灵药。',
    tags: ['结丹', '赤焰门', '严烈', '本命法宝'],
  },
  {
    id: 'art_jiugong_zhenyue',
    name: '九宫镇岳印',
    realm: '结丹',
    tierNum: 4,
    tier: '4档·上品',
    role: '攻伐术法',
    sect: '青霜谷',
    element: '土',
    rollMod: 3,
    priceRange: [3500, 5000],
    priceNote: '高阶难求',
    summary: '引动厚重灵压镇杀敌手，群战、破阵与压制低阶修士检定+3。',
    tags: ['结丹', '魔道南侵', '镇压', '破阵'],
  },
  {
    id: 'art_xuanyin_huaying',
    name: '玄阴化影遁',
    realm: '结丹',
    tierNum: 4,
    tier: '4档·极品',
    role: '遁术敛息',
    sect: '玄阴宗',
    element: '阴',
    rollMod: 3,
    priceRange: [3600, 5200],
    priceNote: '高阶难求',
    summary: '损耗一成气血化影瞬移百里，绝险包围或元婴威压下脱逃检定+3。',
    tags: ['结丹', '玄阴宗', '遁术', '保命'],
  },
  {
    id: 'art_zhoutian_xingdou',
    name: '周天星斗阵解',
    realm: '结丹',
    tierNum: 4,
    tier: '4档·上品',
    role: '百艺辅修',
    sect: '沧溟拍卖行',
    element: '星',
    rollMod: 3,
    priceRange: [3500, 5000],
    priceNote: '高阶难求',
    summary: '精通高阶阵盘布设与古禁破解，洞府护阵与秘境破禁检定+3。',
    tags: ['结丹', '郑玄机', '阵法', '破禁', '古修洞府'],
  },
  {
    id: 'art_taiyi_qingxin',
    name: '太乙清心咒',
    realm: '结丹',
    tierNum: 4,
    tier: '4档·上品',
    role: '百艺护体',
    sect: '青霜谷',
    element: '清',
    rollMod: 2,
    priceRange: [3500, 4800],
    priceNote: '高阶难求',
    summary: '静心镇压煞气，抵御心魔劫检定+2，并免疫同阶神识搜魂。',
    tags: ['结丹', '青霜谷', '韩无咎', '心魔', '清心'],
  },
  // 新增主修功法（12门）
  {
    id: 'art_tuna_yinqi',
    name: '吐纳引气诀',
    realm: '炼气',
    tierNum: 1,
    tier: '1档凡品',
    role: '主修吐纳',
    sect: '散修盟',
    element: '杂',
    maxNeili: 99,
    cultivationRate: 1.0,
    breakthroughMod: 0,
    passiveStats: {},
    rollBonus: null,
    meditateSideEffect: { lingliBonus: 3 },
    requirements: { minNeili: 0 },
    rollMod: 0,
    priceRange: [35, 55],
    summary: '坊市最常见的大路引气法，五行不拘无反噬，仅能修至炼气圆满。',
    tags: ['炼气', '散修盟', '吐纳', '入门', '青松坊市'],
  },
  {
    id: 'art_houtu_peiyuan',
    name: '厚土培元功',
    realm: '炼气',
    tierNum: 1,
    tier: '1档凡品',
    role: '主修吐纳',
    sect: '青松坊市',
    element: '土',
    maxNeili: 99,
    cultivationRate: 1.02,
    breakthroughMod: 0,
    passiveStats: { def: 2, maxHpBonus: 12 },
    rollBonus: null,
    meditateSideEffect: { injuryDelta: -1 },
    requirements: { minNeili: 0 },
    rollMod: 0,
    priceRange: [40, 65],
    summary: '土行入门培元法，固本培元抗伤耐耗，惟灵力略滞且止步炼气。',
    tags: ['炼气', '青松坊市', '土行', '培元', '防御'],
  },
  {
    id: 'art_ranmu_xiaohuo',
    name: '燃木小火功',
    realm: '炼气',
    tierNum: 1,
    tier: '1档凡品',
    role: '主修吐纳',
    sect: '百药堂',
    element: '木火',
    maxNeili: 99,
    cultivationRate: 1.05,
    breakthroughMod: 0,
    passiveStats: { spiritBonus: 1 },
    rollBonus: { mod: 1, scopes: ['craft'] },
    meditateSideEffect: null,
    requirements: { minNeili: 0 },
    rollMod: 1,
    priceRange: [40, 65],
    summary: '药堂杂役控火小法，炼丹画符皆顺手，但攻伐乏力全凭外物护身。',
    tags: ['炼气', '百药堂', '木火', '炼丹', '画符'],
  },
  {
    id: 'art_chisha_lianhuo',
    name: '赤砂炼火经',
    realm: '筑基',
    tierNum: 2,
    tier: '2档中品',
    role: '主修吐纳',
    sect: '赤焰门',
    element: '火',
    maxNeili: 299,
    cultivationRate: 1.25,
    breakthroughMod: 1,
    passiveStats: { atk: 3 },
    rollBonus: { mod: 1, scopes: ['conflict', 'craft'] },
    meditateSideEffect: { injuryDelta: 1, lingliBonus: 5 },
    requirements: { minNeili: 0 },
    rollMod: 1,
    priceRange: [180, 320],
    summary: '赤焰门筑基火法，催动炉火与火系法器凌厉，久修微积燥热丹毒。',
    tags: ['筑基', '赤焰门', '火法', '炼器', '斗法'],
  },
  {
    id: 'art_xuanyin_nasha',
    name: '玄阴纳煞录',
    realm: '筑基',
    tierNum: 2,
    tier: '2档中品',
    role: '主修吐纳',
    sect: '玄阴宗',
    element: '阴',
    maxNeili: 299,
    cultivationRate: 1.35,
    breakthroughMod: 1,
    passiveStats: { atk: 3, spiritBonus: 2 },
    rollBonus: { mod: 1, scopes: ['stealth'] },
    meditateSideEffect: { karmaDelta: 2 },
    requirements: { minNeili: 0, minKarma: 15 },
    rollMod: 1,
    priceRange: [200, 360],
    summary: '北境魔宗速成法门，借煞气催谷修为进境奇快，然煞气日重易引心魔。',
    tags: ['筑基', '玄阴宗', '阴煞', '魔道', '隐匿'],
  },
  {
    id: 'art_jinshi_duangu',
    name: '金石锻骨诀',
    realm: '筑基',
    tierNum: 2,
    tier: '2档中品',
    role: '主修吐纳',
    sect: '散修盟',
    element: '金土',
    maxNeili: 299,
    cultivationRate: 1.2,
    breakthroughMod: 0,
    passiveStats: { atk: 3, def: 4, maxHpBonus: 25 },
    rollBonus: { mod: 2, scopes: ['conflict'] },
    meditateSideEffect: null,
    requirements: { minNeili: 0 },
    rollMod: 2,
    priceRange: [160, 300],
    summary: '散修体修淬体法，肉身堪比上品法器、近战硬撼，惟吐纳偏缓。',
    tags: ['筑基', '散修盟', '体修', '金土', '斗法'],
  },
  {
    id: 'art_wutu_zhenyue',
    name: '戊土镇岳经',
    realm: '结丹',
    tierNum: 3,
    tier: '3档上品',
    role: '主修吐纳',
    sect: '青霜谷',
    element: '土',
    maxNeili: 999,
    cultivationRate: 1.45,
    breakthroughMod: 1,
    passiveStats: { def: 6, maxHpBonus: 30, lifespanBonus: 10 },
    rollBonus: { mod: 2, scopes: ['craft'] },
    meditateSideEffect: { karmaDelta: -1, lingliBonus: 10 },
    requirements: { minNeili: 100 },
    rollMod: 2,
    priceRange: [650, 1150],
    summary: '青霜谷厚土守御真传，灵力醇厚擅布阵守关，稳如山岳而耗时偏长。',
    tags: ['结丹', '青霜谷', '土行', '阵法', '守御'],
  },
  {
    id: 'art_baigu_huamo',
    name: '白骨化魔经',
    realm: '结丹',
    tierNum: 3,
    tier: '3档上品',
    role: '主修吐纳',
    sect: '玄阴宗',
    element: '魔',
    maxNeili: 999,
    cultivationRate: 1.6,
    breakthroughMod: 1,
    passiveStats: { atk: 6, def: 4, maxHpBonus: 35 },
    rollBonus: { mod: 2, scopes: ['conflict'] },
    meditateSideEffect: { injuryDelta: 1, karmaDelta: 3 },
    requirements: { minNeili: 100, minKarma: 30 },
    rollMod: 2,
    priceRange: [750, 1300],
    summary: '玄阴宗杀伐魔功，斗法凶悍、以煞养战，煞气暴涨且为正道所不容。',
    tags: ['结丹', '玄阴宗', '魔道', '杀伐', '斗法'],
  },
  {
    id: 'art_yimu_qinglian',
    name: '乙木青莲诀',
    realm: '结丹',
    tierNum: 3,
    tier: '3档上品',
    role: '主修吐纳',
    sect: '百药堂',
    element: '木火',
    maxNeili: 999,
    cultivationRate: 1.55,
    breakthroughMod: 2,
    passiveStats: { def: 2, spiritBonus: 6, lifespanBonus: 10 },
    rollBonus: { mod: 2, scopes: ['craft'] },
    meditateSideEffect: { karmaDelta: -1, lingliBonus: 8 },
    requirements: { minNeili: 100 },
    rollMod: 2,
    priceRange: [800, 1350],
    summary: '百药堂木火丹道真传，控火成丹与稳心破境极佳，正面攻伐则须倚重外物。',
    tags: ['结丹', '百药堂', '木火', '炼丹', '破境'],
  },
  {
    id: 'art_taixu_jianyuan',
    name: '太虚剑元真经',
    realm: '元婴',
    tierNum: 4,
    tier: '4档极品',
    role: '主修吐纳',
    sect: '青霜谷',
    element: '金',
    maxNeili: 2000,
    cultivationRate: 1.8,
    breakthroughMod: 2,
    passiveStats: { atk: 8, def: 2, spiritBonus: 6 },
    rollBonus: { mod: 3, scopes: ['conflict'] },
    meditateSideEffect: { injuryDelta: 1 },
    requirements: { minNeili: 300 },
    rollMod: 3,
    priceRange: [4500, 6000],
    priceNote: '高阶难求',
    summary: '青霜谷古传剑道绝学，剑元凝练至极、攻伐冠绝同阶，然锐气易伤经脉。',
    tags: ['元婴', '青霜谷', '剑修', '金行', '斗法'],
  },
  {
    id: 'art_xuanming_zhenshui',
    name: '玄冥真水典',
    realm: '元婴',
    tierNum: 4,
    tier: '4档极品',
    role: '主修吐纳',
    sect: '散修盟/鬼市',
    element: '水',
    maxNeili: 2000,
    cultivationRate: 1.9,
    breakthroughMod: 2,
    passiveStats: { def: 6, maxHpBonus: 35, lifespanBonus: 20 },
    rollBonus: { mod: 3, scopes: ['stealth'] },
    meditateSideEffect: { injuryDelta: -1, lingliBonus: 15 },
    requirements: { minNeili: 300 },
    rollMod: 3,
    priceRange: [4200, 5800],
    priceNote: '高阶难求',
    summary: '鬼市残卷拼合的古修水典，灵力渊深如海，持久周旋与千里远遁难逢敌手。',
    tags: ['元婴', '散修盟', '鬼市', '水行', '隐匿'],
  },
  {
    id: 'art_jiuzhuan_niepan',
    name: '九转涅槃体经',
    realm: '元婴',
    tierNum: 4,
    tier: '4档极品',
    role: '主修吐纳',
    sect: '古修遗府',
    element: '体',
    maxNeili: 2000,
    cultivationRate: 1.7,
    breakthroughMod: 2,
    passiveStats: { atk: 6, def: 8, maxHpBonus: 60, lifespanBonus: 35 },
    rollBonus: { mod: 3, scopes: ['conflict'] },
    meditateSideEffect: { injuryDelta: -2 },
    requirements: { minNeili: 300 },
    rollMod: 3,
    priceRange: [3800, 5600],
    priceNote: '高阶难求',
    summary: '遗府古传炼体至宝，肉身堪比古宝气血浩瀚、硬撼法宝天劫，惟吐纳最缓耗资极巨。',
    tags: ['元婴', '古修遗府', '体修', '延寿', '斗法'],
  },
];

export const FANREN_EQUIPMENT = [
  // 1档（6件）
  {
    id: 'eq_qingzhu_feijian',
    name: '青竹飞剑',
    slot: 'weapon',
    tierNum: 1,
    tier: '1档·下品',
    gearBonus: 12,
    priceRange: [22, 36],
    stats: { atk: 2, rollMod: 1, traits: ['轻灵'] },
    summary: '青竹灵木配寒铁剑脊炼成，耗法力极低，木金灵根御使尤顺手。',
    tags: ['1档', '青霜谷', '赵严', '飞剑', '游剑门徒'],
  },
  {
    id: 'eq_xuantie_zhongdao',
    name: '玄铁重刀',
    slot: 'weapon',
    tierNum: 1,
    tier: '1档·中品',
    gearBonus: 16,
    priceRange: [30, 45],
    stats: { atk: 3, rollMod: 1, traits: ['破甲'] },
    summary: '沉厚玄铁锻成，刀势势大力沉，对低阶护罩与妖兽硬皮颇有效。',
    tags: ['1档', '赤焰门', '马山河', '重刀'],
  },
  {
    id: 'eq_qingmu_xiaodun',
    name: '青木小盾',
    slot: 'armor',
    tierNum: 1,
    tier: '1档·下品',
    gearBonus: 10,
    priceRange: [20, 34],
    stats: { def: 2, maxHpBonus: 10, traits: ['木盾'] },
    summary: '青木灵皮蒙铁制成的小盾，受击时可耗少量法力减免擦伤。',
    tags: ['1档', '护甲', '青松坊市', '周明远'],
  },
  {
    id: 'eq_yaoshou_pijia',
    name: '妖兽皮甲',
    slot: 'armor',
    tierNum: 1,
    tier: '1档·中品',
    gearBonus: 14,
    priceRange: [28, 44],
    stats: { def: 3, maxHpBonus: 15, traits: ['韧皮'] },
    summary: '一阶荒兽厚皮鞣制，不耗法力常驻护身，专防冷箭暗器。',
    tags: ['1档', '护甲', '马山河', '防暗器'],
  },
  {
    id: 'eq_juling_yupei',
    name: '聚灵玉佩',
    slot: 'accessory',
    tierNum: 1,
    tier: '1档·下品',
    gearBonus: 8,
    priceRange: [24, 38],
    stats: { meditationBonus: 10, neiliBonus: 4, traits: ['温润'] },
    summary: '青玉雕成，佩戴后日常打坐进境提速一成，毫无副作用。',
    tags: ['1档', '饰品', '打坐', '青松坊市'],
  },
  {
    id: 'eq_bidu_xiangnang',
    name: '辟毒香囊',
    slot: 'accessory',
    tierNum: 1,
    tier: '1档·中品',
    gearBonus: 10,
    priceRange: [26, 42],
    stats: { detoxMod: 1, rollMod: 1, traits: ['清瘴'] },
    summary: '内盛清瘴灵草碎末，入沼泽药谷或服低阶丹药时减缓毒素累积。',
    tags: ['1档', '饰品', '陈青石', '清毒', '药谷'],
  },
  // 2档（6件）
  {
    id: 'eq_zimu_zhuihunren',
    name: '子母追魂刃',
    slot: 'weapon',
    tierNum: 2,
    tier: '2档·上品',
    gearBonus: 32,
    priceRange: [120, 190],
    stats: { atk: 5, rollMod: 1, stealthMod: 1, traits: ['双刃齐飞'] },
    summary: '一母三子乌金短刃，偷袭与追击检定额外+1，玄阴宗弟子常用。',
    tags: ['2档', '玄阴宗', '吕煞', '偷袭'],
  },
  {
    id: 'eq_jinguang_zhuan',
    name: '金光砖',
    slot: 'weapon',
    tierNum: 2,
    tier: '2档·顶阶',
    gearBonus: 40,
    priceRange: [280, 420],
    stats: { atk: 6, rollMod: 2, traits: ['重压破盾'] },
    summary: '朴实无华的金精方砖，灵气一催化作十丈巨砖压顶，专克同阶防御法器。',
    tags: ['2档', '赤焰门', '严烈', '青松三年小拍卖', '破盾'],
  },
  {
    id: 'eq_xuangui_zhongdun',
    name: '玄龟重盾',
    slot: 'armor',
    tierNum: 2,
    tier: '2档·顶阶',
    gearBonus: 38,
    priceRange: [260, 400],
    stats: { def: 6, maxHpBonus: 30, rollMod: 1, traits: ['不动如山'] },
    summary: '二阶玄龟背甲炼成，配合稳妥姿态极难被同阶击破。',
    tags: ['2档', '青霜谷', '韩无咎', '重盾'],
  },
  {
    id: 'eq_bingcan_fayi',
    name: '冰蚕法衣',
    slot: 'armor',
    tierNum: 2,
    tier: '2档·上品',
    gearBonus: 30,
    priceRange: [110, 180],
    stats: { def: 5, maxHpBonus: 25, traits: ['水火不侵'] },
    summary: '冰蚕灵丝织就，轻便不碍遁速，大幅削弱火弹与寒冰法术伤害。',
    tags: ['2档', '法衣', '周明远', '血雾禁地'],
  },
  {
    id: 'eq_huiwu_doufeng',
    name: '灰雾敛息斗篷',
    slot: 'accessory',
    tierNum: 2,
    tier: '2档·上品',
    gearBonus: 26,
    priceRange: [130, 200],
    stats: { stealthMod: 2, rollMod: 2, traits: ['藏拙'] },
    summary: '遮掩真实修为与灵力波动的坊市苟命重宝，鬼市与小拍卖皆偶有现身。',
    tags: ['2档', '胡三娘', '鬼市', '青松三年小拍卖', '敛息', '钓鱼'],
  },
  {
    id: 'eq_jifeng_xingyunxue',
    name: '疾风行云靴',
    slot: 'accessory',
    tierNum: 2,
    tier: '2档·顶阶',
    gearBonus: 30,
    priceRange: [240, 380],
    stats: { rollMod: 2, stealthMod: 1, traits: ['瞬步'] },
    summary: '风行符纹刻于靴底，大幅提升撤离成功率，减少长途赶路寿元损耗。',
    tags: ['2档', '吴长风', '逃遁', '赶路'],
  },
  // 3档（6件）
  {
    id: 'eq_fubao_chixiao',
    name: '符宝·赤霄剑影',
    slot: 'weapon',
    tierNum: 3,
    tier: '3档·符宝',
    gearBonus: 75,
    priceRange: [240, 380],
    stats: { atk: 10, rollMod: 3, charges: 3, maxCharges: 3, traits: ['威能有限'] },
    summary: '封印结丹修士赤霄本命剑一击之威，可越阶重创强敌，三次用尽即毁。',
    tags: ['3档', '符宝', '严烈', '血雾禁地', '越阶'],
  },
  {
    id: 'eq_lieshan_tongyin',
    name: '裂山铜印',
    slot: 'weapon',
    tierNum: 3,
    tier: '3档·伪法宝',
    gearBonus: 68,
    priceRange: [620, 950],
    stats: { atk: 9, rollMod: 2, traits: ['灵压沉重'] },
    summary: '可常驻催动的半成品法宝，灵压厚重惊人，唯法力耗费颇巨。',
    tags: ['3档', '伪法宝', '严烈', '赤焰门'],
  },
  {
    id: 'eq_fubao_xuanhuang',
    name: '符宝·玄黄宝塔',
    slot: 'armor',
    tierNum: 3,
    tier: '3档·符宝',
    gearBonus: 72,
    priceRange: [220, 360],
    stats: { def: 10, rollMod: 3, charges: 3, maxCharges: 3, traits: ['威能有限'] },
    summary: '祭出垂落玄黄母气，可硬抗结丹修士全力一击，三次用尽即毁。',
    tags: ['3档', '符宝', '防御', '结丹', '越阶'],
  },
  {
    id: 'eq_jinlv_lingjia',
    name: '金缕灵甲',
    slot: 'armor',
    tierNum: 3,
    tier: '3档·伪法宝',
    gearBonus: 65,
    priceRange: [600, 900],
    stats: { def: 9, maxHpBonus: 50, rollMod: 2, traits: ['自动护主'] },
    summary: '赤金灵丝混炼而成的护身宝甲，遭遇隐匿偷袭或暗算时自动激发灵罩。',
    tags: ['3档', '伪法宝', '护甲', '筑基'],
  },
  {
    id: 'eq_ningshen_yanghunmu',
    name: '凝神养魂木',
    slot: 'accessory',
    tierNum: 3,
    tier: '3档·伪法宝',
    gearBonus: 55,
    priceRange: [550, 850],
    stats: { compBonus: 15, rollMod: 2, traits: ['温养神魂'] },
    summary: '千年雷击养魂木心雕琢，常驻滋养神识，大幅降低冲关与心魔风险。',
    tags: ['3档', '饰品', '吴长风', '神识', '结丹冲关'],
  },
  {
    id: 'eq_baibao_qiankunjie',
    name: '百宝乾坤戒',
    slot: 'accessory',
    tierNum: 3,
    tier: '3档·伪法宝',
    gearBonus: 58,
    priceRange: [580, 880],
    stats: { stealthMod: 2, rollMod: 2, traits: ['隐秘空间'] },
    summary: '内辟三丈须弥空间，隔绝灵草与高阶法器气息，避免财露白招祸。',
    tags: ['3档', '饰品', '郑玄机', '沧溟拍卖行', '储物'],
  },
  // 4档（6件）
  {
    id: 'eq_qinglian_jianzhen',
    name: '青莲本命剑阵',
    slot: 'weapon',
    tierNum: 4,
    tier: '4档·本命法宝',
    gearBonus: 130,
    priceRange: [2200, 3500],
    stats: { atk: 14, rollMod: 4, traits: ['剑阵合一'] },
    summary: '十二口青莲飞剑随修为温养成长，攻防一体，结丹斗法顶尖利器。',
    tags: ['4档', '本命法宝', '结丹', '剑阵'],
  },
  {
    id: 'eq_gubao_zijinzhong',
    name: '古宝·镇魂紫金钟',
    slot: 'weapon',
    tierNum: 4,
    tier: '4档·上古奇宝',
    gearBonus: 122,
    priceRange: [2000, 3200],
    stats: { atk: 13, rollMod: 3, compBonus: 10, traits: ['震魂夺魄'] },
    summary: '上古遗留紫金古钟，钟声直击神识，无视常规肉身护甲，专克魔修。',
    tags: ['4档', '古宝', '结丹', '魔道南侵'],
  },
  {
    id: 'eq_yinyang_huxinjing',
    name: '阴阳护心古镜',
    slot: 'armor',
    tierNum: 4,
    tier: '4档·上古奇宝',
    gearBonus: 128,
    priceRange: [2100, 3300],
    stats: { def: 14, maxHpBonus: 80, rollMod: 3, traits: ['灵光反震'] },
    summary: '上古修士所炼护心宝镜，防御检定上签时可反弹部分法术伤害。',
    tags: ['4档', '古宝', '护甲', '结丹'],
  },
  {
    id: 'eq_xuanming_zhenshuijia',
    name: '玄冥真水甲',
    slot: 'armor',
    tierNum: 4,
    tier: '4档·本命法宝',
    gearBonus: 125,
    priceRange: [2000, 3200],
    stats: { def: 13, maxHpBonus: 90, rollMod: 3, traits: ['生生不息'] },
    summary: '引玄冥真水祭炼的本命水甲，每回合自动耗法力修补破损，极擅持久战。',
    tags: ['4档', '本命法宝', '水灵根', '结丹'],
  },
  {
    id: 'eq_gubao_pojieluopan',
    name: '古宝·破界罗盘',
    slot: 'accessory',
    tierNum: 4,
    tier: '4档·上古奇宝',
    gearBonus: 110,
    priceRange: [1600, 2600],
    stats: { rollMod: 3, stealthMod: 2, traits: ['寻脉破禁'] },
    summary: '古修探秘遗宝，可预判秘境高危陷阱并寻得古禁薄弱生门。',
    tags: ['4档', '古宝', '破阵', '古洞', '结丹'],
  },
  {
    id: 'eq_jiuqu_lingshenpei',
    name: '九曲灵参佩',
    slot: 'accessory',
    tierNum: 4,
    tier: '4档·上古奇宝',
    gearBonus: 112,
    priceRange: [1800, 2800],
    stats: { maxHpBonus: 60, detoxMod: 4, rollMod: 2, traits: ['续命延寿'] },
    summary: '万年九曲灵参化玉佩成，大限危急或重伤垂危时吊住生机、减缓道损。',
    tags: ['4档', '古宝', '延寿', '疗伤'],
  },
];

export const FANREN_TALISMANS = [
  {
    id: 'tal_huodan',
    name: '火弹符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '攻伐',
    grade: '初阶',
    tierNum: 1,
    priceRange: [4, 7],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 1, tag: '火弹符攻伐' } },
    narrativeCue: '指诀轻点激发朱砂符纹，一团赤红火球呼啸破空而去。',
    effectHint: '临阵攻伐检定+1，可引燃木阵与阴煞',
    summary: '初阶攻伐符箓，瞬发火弹砸敌。',
    tags: ['初阶', '攻伐', '画符', '火弹符'],
  },
  {
    id: 'tal_jinjian',
    name: '金剑符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '攻伐',
    grade: '初阶',
    tierNum: 1,
    priceRange: [5, 8],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 1, tag: '金剑符破甲' } },
    narrativeCue: '符纸化作三道寸许锐金剑气凌空斩落，锋芒逼人。',
    effectHint: '临阵攻伐检定+1，对低阶护盾破甲有效',
    summary: '初阶金系攻伐符，擅破低阶护罩。',
    tags: ['初阶', '攻伐', '金剑符'],
  },
  {
    id: 'tal_tianlei',
    name: '掌心天雷符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '攻伐',
    grade: '中阶',
    tierNum: 2,
    priceRange: [110, 175],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 2, tag: '天雷震慑' } },
    narrativeCue: '银白霹雳自掌心符篆炸裂劈落，对阴魂邪祟尤具威慑。',
    effectHint: '临阵攻伐检定+2，对魔修与阴魂附加震慑',
    summary: '中阶雷法符箓，克制玄阴鬼祟。',
    tags: ['中阶', '攻伐', '雷法', '魔道南侵'],
  },
  {
    id: 'tal_jianyi_zhensha',
    name: '剑意镇杀符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '攻伐',
    grade: '高阶',
    tierNum: 3,
    priceRange: [380, 580],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 3, tag: '结丹剑意' } },
    narrativeCue: '符箓燃尽刹那透出一道凌厉绝伦的结丹剑意，直斩敌手护身灵光。',
    effectHint: '临阵攻伐检定+3，可无视中阶护罩反杀强敌',
    summary: '高阶珍稀杀伐符箓，封存结丹剑意。',
    tags: ['高阶', '攻伐', '鬼市', '结丹'],
  },
  {
    id: 'tal_qingmu_hudun',
    name: '轻木护盾符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '防身',
    grade: '初阶',
    tierNum: 1,
    priceRange: [4, 7],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 1, tag: '轻木护盾' } },
    narrativeCue: '淡青木系灵光在身前三尺撑起一面柔韧灵盾。',
    effectHint: '临阵防御检定+1，抵消一次寻常伤害',
    summary: '初阶护身符，坊市散修常备防身符。',
    tags: ['初阶', '防身', '护盾', '开局'],
  },
  {
    id: 'tal_jingang',
    name: '金刚符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '防身',
    grade: '初阶',
    tierNum: 1,
    priceRange: [12, 22],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 1, tag: '金刚护体' } },
    narrativeCue: '金光透体凝作厚实虚罩，沉稳护住周身要害。',
    effectHint: '持续2回合防御检定+1，防飞剑冷箭',
    summary: '初阶耐久护体符，可连护两回合。',
    tags: ['初阶', '防身', '画符', '开局'],
  },
  {
    id: 'tal_xuanbingjia',
    name: '玄冰甲符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '防身',
    grade: '中阶',
    tierNum: 2,
    priceRange: [95, 155],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 2, tag: '玄冰战甲' } },
    narrativeCue: '寒气骤凝为剔透玄冰战甲覆体，灼热火法近身即溃。',
    effectHint: '持续2回合防御检定+2，削弱敌方火法伤害',
    summary: '中阶水冰护甲符，擅抗火法攻伐。',
    tags: ['中阶', '防身', '玄冰甲符'],
  },
  {
    id: 'tal_tisi_caoren',
    name: '替死草人符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '防身',
    grade: '高阶',
    tierNum: 3,
    priceRange: [450, 650],
    useMode: 'combat_buff',
    effects: { attrDelta: { hp: 10 }, nextRollBuff: { rollMod: 3, tag: '替死脱险' } },
    narrativeCue: '怀中稻草人偶骤然替死化灰，藉机遁出致命绝杀范围。',
    effectHint: '遭致命伤害或绝险大拙时自动破碎代死，保留一成气血脱险',
    summary: '高阶保命奇符，修仙界一符难求。',
    tags: ['高阶', '防身', '替死', '保命'],
  },
  {
    id: 'tal_shenxing',
    name: '神行符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '遁逃',
    grade: '初阶',
    tierNum: 1,
    priceRange: [14, 24],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 1, tag: '神行疾步' } },
    narrativeCue: '双腿贴上神行符后身轻如燕，一步便跨出数丈之外。',
    effectHint: '脱战逃跑检定+1；长途赶路减少时间与寿元损耗',
    summary: '散修最常备的赶路与脱身初阶符。',
    tags: ['初阶', '遁逃', '孙老道', '钓鱼', '赶路'],
  },
  {
    id: 'tal_tudun',
    name: '土遁符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '遁逃',
    grade: '初阶',
    tierNum: 1,
    priceRange: [22, 38],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 2, tag: '借土遁走' } },
    narrativeCue: '脚下土石蓦然化柔，整个人借土行水纹般沉入地底数里外再现。',
    effectHint: '配合稳妥姿态撤离检定+2（水域失效）',
    summary: '初阶土系遁符，陆地脱身良策。',
    tags: ['初阶', '遁逃', '孙老道', '土遁符'],
  },
  {
    id: 'tal_xuewu_yinshen',
    name: '血雾隐身符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '遁逃',
    grade: '中阶',
    tierNum: 2,
    priceRange: [105, 165],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 2, tag: '血雾蔽识' } },
    narrativeCue: '符纸爆散一团腥甜血雾遮断视线与神识追踪，身形趁乱远去。',
    effectHint: '脱离仇家锁定与隐匿检定+2',
    summary: '中阶隐匿遁逃符，玄阴宗与鬼市常见。',
    tags: ['中阶', '遁逃', '玄阴宗', '吕煞'],
  },
  {
    id: 'tal_qianli_suodi',
    name: '千里缩地符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '遁逃',
    grade: '高阶',
    tierNum: 3,
    priceRange: [400, 620],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 3, tag: '缩地百里' } },
    narrativeCue: '空间阵纹在足底一闪即逝，瞬息已挪移至百里外荒野。',
    effectHint: '面对高阶威压时强行脱逃检定+3',
    summary: '高阶空间挪移逃命符，珍稀极少流通。',
    tags: ['高阶', '遁逃', '沧溟拍卖行', '保命'],
  },
  {
    id: 'tal_chuanyin',
    name: '传音符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '辅修',
    grade: '初阶',
    tierNum: 1,
    priceRange: [3, 6],
    useMode: 'instant',
    effects: { attrDelta: {} },
    narrativeCue: '对折符纸化作一束流萤火光破空飞去，向百里外同道递出讯息。',
    effectHint: '联系坊市同道、预约交易或提前示警',
    summary: '修仙界通用传讯初阶符箓。',
    tags: ['初阶', '辅修', '田老四', '传讯'],
  },
  {
    id: 'tal_lianxi',
    name: '敛息符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '辅修',
    grade: '初阶',
    tierNum: 1,
    priceRange: [18, 32],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 1, tag: '敛息藏修' } },
    narrativeCue: '贴于胸口后周身灵力气息尽数内收，外人观之如低阶微末散修。',
    effectHint: '临时压低显露修为一至二层，持续3回合，防探查检定+1',
    summary: '初阶防探查符，行走坊市与黑市利器。',
    tags: ['初阶', '辅修', '田老四', '敛息'],
  },
  {
    id: 'tal_pojin',
    name: '破禁符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '辅修',
    grade: '中阶',
    tierNum: 2,
    priceRange: [120, 180],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 2, tag: '破禁撕阵' } },
    narrativeCue: '符纸贴上光幕随即化作刺耳金芒撕开一道阵法缺口。',
    effectHint: '强行撕裂低中阶洞府禁制或阵法缺口，破阵检定+2',
    summary: '中阶探秘破禁符，鬼市与探险修士青睐。',
    tags: ['中阶', '辅修', '胡三娘', '鬼市', '血雾禁地'],
  },
  {
    id: 'tal_jingxin_qingshen',
    name: '静心清神符',
    category: 'consumable',
    subType: 'talisman',
    talismanType: '辅修',
    grade: '高阶',
    tierNum: 3,
    priceRange: [300, 480],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 2, tag: '静心抗魔' } },
    narrativeCue: '贴于眉心顿觉灵台一片冰清玉洁，杂念煞气尽数退散。',
    effectHint: '冲关破境前贴于眉心，本轮破境抗心魔检定+2，稳固神识',
    summary: '筑基冲结丹护道必备的高阶辅助符。',
    tags: ['高阶', '辅修', '冲关', '结丹'],
  },
];

export const FANREN_PILLS = [
  {
    id: 'pill_huanglong',
    name: '黄龙丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '精进',
    grade: '初阶',
    priceRange: [10, 16],
    realmReq: '炼气初至中期',
    toxicity: 4,
    useMode: 'instant',
    effects: { attrDelta: { neili: 8, injury: 4 } },
    narrativeCue: '吞服黄龙丹后盘膝炼化，一股温润药力散入经脉，法力稳步涨进一截。',
    effectHint: '打坐修为进境增三成五，丹毒+4%',
    summary: '炼气期最常规的修为口粮丹药。',
    tags: ['炼气', '丹药', '陈青石', '百药堂', '黄龙丹'],
  },
  {
    id: 'pill_jinsui',
    name: '金髓丸',
    category: 'consumable',
    subType: 'pill',
    pillType: '精进',
    grade: '初阶',
    priceRange: [14, 20],
    realmReq: '炼气中至后期',
    toxicity: 6,
    useMode: 'instant',
    effects: { attrDelta: { neili: 12, injury: 6 } },
    narrativeCue: '金髓丸入口即化为炽烈灵流冲刷丹田，药力偏燥但精进甚快。',
    effectHint: '打坐修为进境增五成五，丹毒+6%',
    summary: '炼气中后期猛药，连服易积丹毒。',
    tags: ['炼气', '丹药', '精进', '金髓丸'],
  },
  {
    id: 'pill_heqi',
    name: '合气丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '精进',
    grade: '中阶',
    priceRange: [32, 52],
    realmReq: '筑基期',
    toxicity: 5,
    useMode: 'instant',
    effects: { attrDelta: { neili: 18, injury: 5 } },
    narrativeCue: '合气丹温养液态真元，四肢百骸法力如春水汇流般充盈。',
    effectHint: '筑基打坐修为进境增四成五，丹毒+5%',
    summary: '筑基期修士日常主修丹药。',
    tags: ['筑基', '丹药', '宋清虚', '百药堂'],
  },
  {
    id: 'pill_xuelian_ningyuan',
    name: '雪莲凝元丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '精进',
    grade: '高阶',
    priceRange: [1500, 2200],
    realmReq: '结丹期',
    toxicity: 4,
    useMode: 'instant',
    effects: { attrDelta: { neili: 24, injury: 4 } },
    narrativeCue: '冰清灵气沉入丹田绕金丹流转，法力更趋凝练浑厚。',
    effectHint: '结丹打坐进境增四成并微增法力上限，丹毒+4%',
    summary: '结丹期高阶精进灵丹，同阶超十颗药效减半。',
    tags: ['结丹', '丹药', '雪莲凝元丹'],
  },
  {
    id: 'pill_dingling_san',
    name: '定灵散',
    category: 'consumable',
    subType: 'pill',
    pillType: '破境',
    grade: '初阶',
    priceRange: [12, 18],
    realmReq: '炼气小层突破',
    toxicity: 3,
    useMode: 'combat_buff',
    effects: { attrDelta: { injury: 3 }, nextRollBuff: { rollMod: 1, tag: '定灵破境' } },
    narrativeCue: '服下定灵散后气海波澜瞬间平复，顺势冲击小境界关隘。',
    effectHint: '炼气小境界突破检定+1，丹毒+3%',
    summary: '炼气小层突破辅助散剂，无耐药之虞。',
    tags: ['炼气', '破境', '突破'],
  },
  {
    id: 'pill_zhuji',
    name: '筑基丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '破境',
    grade: '中阶',
    priceRange: [500, 800],
    realmReq: '炼气大圆满',
    toxicity: 8,
    useMode: 'combat_buff',
    effects: { attrDelta: { injury: 8 }, nextRollBuff: { rollMod: 2, tag: '筑基冲关' } },
    narrativeCue: '筑基丹沛然药力护住经脉气海，助炼气圆满修士化气为液冲击筑基。',
    effectHint: '筑基冲关降一档难度且检定+2，丹毒+8%（最多生效3颗）',
    summary: '炼气冲筑基的稀世破境丹药，各宗与血雾禁地核心争夺物。',
    tags: ['筑基', '破境', '血雾禁地', '筑基丹', '宋清虚', '赵严'],
  },
  {
    id: 'pill_jiangchen',
    name: '降尘丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '破境',
    grade: '高阶',
    priceRange: [1600, 2400],
    realmReq: '筑基后期或假丹',
    toxicity: 10,
    useMode: 'combat_buff',
    effects: { attrDelta: { injury: 10 }, nextRollBuff: { rollMod: 2, tag: '降尘镇心魔' } },
    narrativeCue: '降尘丹药力如清泉镇下心猿意马，将杂念煞气强行压在丹田之外。',
    effectHint: '结丹冲关检定+2，抵消一半煞气心魔，丹毒+10%',
    summary: '冲击结丹期的重要辅助灵丹，服后须闭关稳固。',
    tags: ['结丹', '破境', '郑玄机', '降尘丹'],
  },
  {
    id: 'pill_ningjin',
    name: '凝金丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '破境',
    grade: '高阶',
    priceRange: [2000, 3000],
    realmReq: '假丹冲结丹',
    toxicity: 12,
    useMode: 'combat_buff',
    effects: { attrDelta: { injury: 12 }, nextRollBuff: { rollMod: 3, tag: '凝金结丹' } },
    narrativeCue: '磅礴丹力催动液态法力向丹田中心剧烈坍缩，凝出一粒金丹雏形。',
    effectHint: '结丹冲关检定+3并稳固金丹雏形，丹毒+12%（一生仅首颗有效）',
    summary: '结丹核心至宝丹药，可遇不可求。',
    tags: ['结丹', '破境', '凝金丹'],
  },
  {
    id: 'pill_huiqi_san',
    name: '回气散',
    category: 'consumable',
    subType: 'pill',
    pillType: '回复',
    grade: '初阶',
    priceRange: [3, 5],
    realmReq: '炼气至筑基',
    toxicity: 2,
    useMode: 'instant',
    effects: { attrDelta: { lingli: 20, injury: 2 } },
    narrativeCue: '扯开蜡封倒入口中，清凉药气迅速补回枯竭灵力。',
    effectHint: '临阵立刻回复灵力，丹毒+2%（单场限服2次）',
    summary: '斗法保命与百艺炼制最常备的回气药散。',
    tags: ['炼气', '筑基', '回复', '许晚晴', '百艺'],
  },
  {
    id: 'pill_shengji_xugu',
    name: '生肌续骨膏',
    category: 'consumable',
    subType: 'pill',
    pillType: '疗伤',
    grade: '初阶',
    priceRange: [4, 6],
    realmReq: '炼气至筑基',
    toxicity: 0,
    useMode: 'instant',
    effects: { attrDelta: { hp: 45 } },
    narrativeCue: '抹上清凉药膏，翻卷皮肉止血结痂，痛楚大减。',
    effectHint: '恢复四成五气血，止血愈合外伤，无丹毒',
    summary: '百药堂常售的扎实外伤药膏，无法清除道伤。',
    tags: ['疗伤', '许晚晴', '外伤', '生肌续骨膏'],
  },
  {
    id: 'pill_qingling_xisui',
    name: '清灵洗髓丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '清毒',
    grade: '中阶',
    priceRange: [35, 55],
    realmReq: '炼气至结丹',
    toxicity: 0,
    useMode: 'instant',
    effects: { attrDelta: { injury: -20 } },
    narrativeCue: '清灵药力透入经脉洗刷淤塞斑驳，沉积丹毒化作汗渍排出体外。',
    effectHint: '立刻清除20%丹毒或道伤，解除修为锁上限，无丹毒',
    summary: '散修与丹修极力搜求的洗毒灵丹，半年内连服效果递减。',
    tags: ['清毒', '丹毒', '宋清虚', '青松三年小拍卖', '清灵洗髓丹'],
  },
  {
    id: 'pill_wannian_lingru',
    name: '万年灵乳',
    category: 'consumable',
    subType: 'pill',
    pillType: '续命',
    grade: '高阶',
    priceRange: [1800, 2800],
    realmReq: '筑基至结丹',
    toxicity: 0,
    useMode: 'instant',
    effects: { attrDelta: { hp: 100, lingli: 40, injury: -35 } },
    narrativeCue: '一滴乳白灵液入喉，枯竭气血与受损道基以肉眼可见之势迅速回春。',
    effectHint: '瞬间回满气血灵力并清除35%道伤，无丹毒',
    summary: '钟乳灵脉万年方成一滴的天材地宝，滴水千金。',
    tags: ['续命', '高阶', '郑玄机', '万年灵乳'],
  },
  {
    id: 'pill_ranxue',
    name: '燃血丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '秘药',
    grade: '初阶',
    priceRange: [12, 20],
    realmReq: '炼气至筑基',
    toxicity: 10,
    useMode: 'combat_buff',
    effects: { attrDelta: { hp: -25, injury: 10 }, nextRollBuff: { rollMod: 2, tag: '燃血搏命' } },
    narrativeCue: '血气逆涌双目微赤，透支精血换取短瞬凌厉杀力。',
    effectHint: '临阵2回合攻伐检定+2；战后气血-25、道伤+10%',
    summary: '玄阴宗偏爱之伤敌损己秘药，非绝境不可轻用。',
    tags: ['秘药', '玄阴宗', '吕煞', '燃血丹'],
  },
  {
    id: 'pill_tianyuan_shenye',
    name: '天元神液',
    category: 'consumable',
    subType: 'pill',
    pillType: '秘药',
    grade: '中阶',
    priceRange: [40, 60],
    realmReq: '筑基至结丹',
    toxicity: 0,
    useMode: 'combat_buff',
    effects: { attrDelta: { comprehension: 8 }, nextRollBuff: { rollMod: 2, tag: '神识清明' } },
    narrativeCue: '幽蓝药液润泽识海，周遭十丈尘埃风动纤毫毕现。',
    effectHint: '临阵3回合神识大增，探查与御器检定+2；药效后神识疲惫',
    summary: '罕见的增强神识秘液，斗法御器与识破潜伏奇佳。',
    tags: ['秘药', '神识', '筑基', '结丹'],
  },
  {
    id: 'pill_baicao_jiedu',
    name: '百草解毒丸',
    category: 'consumable',
    subType: 'pill',
    pillType: '解毒',
    grade: '初阶',
    priceRange: [4, 6],
    realmReq: '炼气至筑基',
    toxicity: 1,
    useMode: 'instant',
    effects: { attrDelta: { injury: -8 } },
    narrativeCue: '药丸微苦入腹，黑青毒气顺着指尖逼散，神智立清。',
    effectHint: '驱除妖兽毒瘴与阴毒暗器异常，丹毒+1%',
    summary: '进入毒沼与禁地探险的常备解毒良药。',
    tags: ['解毒', '血雾禁地', '百草解毒丸'],
  },
  {
    id: 'pill_guiyuan_yanshou',
    name: '龟元延寿丹',
    category: 'consumable',
    subType: 'pill',
    pillType: '延寿',
    grade: '高阶',
    priceRange: [2200, 3000],
    realmReq: '筑基至结丹',
    toxicity: 0,
    useMode: 'instant',
    effects: { attrDelta: { lifespan: 20 } },
    narrativeCue: '温厚绵长的生机潜伏五脏六腑，枯槁发梢竟重现几丝黑润。',
    effectHint: '寿元大限永久加20年，无丹毒（一生仅首颗有效）',
    summary: '老迈修士砸锅卖铁也要抢购的延寿圣药。',
    tags: ['延寿', '高阶', '寿元', '龟元延寿丹'],
  },
];

export const FANREN_ARRAYS_AND_MATERIALS = [
  // 阵盘（5种）
  {
    id: 'arr_xiao_juling',
    name: '小聚灵阵盘',
    category: 'curio',
    subType: 'array',
    grade: '初阶',
    priceRange: [40, 60],
    useMode: 'curio',
    effects: { attrDelta: {} },
    effectHint: '布设于长租小院或洞府，耗灵石运转，打坐进境额外加一成五',
    summary: '青松坊市散修最常置办的入门级聚灵阵盘。',
    tags: ['阵盘', '闭关', '周明远', '长租小院'],
  },
  {
    id: 'arr_mizong_huanwu',
    name: '迷踪幻雾阵盘',
    category: 'curio',
    subType: 'array',
    grade: '初阶',
    priceRange: [35, 55],
    useMode: 'curio',
    effects: { attrDelta: {} },
    effectHint: '洞府外围警戒与遮蔽，大幅降低夜间被偷袭概率',
    summary: '遇外人靠近便起白雾迷向的实用警戒小阵盘。',
    tags: ['阵盘', '警戒', '小院', '洞府'],
  },
  {
    id: 'arr_diandao_wuxing',
    name: '颠倒五行阵盘',
    category: 'curio',
    subType: 'array',
    grade: '中阶',
    priceRange: [220, 320],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 2, tag: '五行困阵' } },
    effectHint: '攻防一体困阵，闭关护法或野外设伏，布阵与控场检定+2',
    summary: '中阶攻防兼备阵盘，足可困住筑基初期修士半个时辰。',
    tags: ['阵盘', '中阶', '设伏', '筑基'],
  },
  {
    id: 'arr_gejue_lianqi',
    name: '隔绝敛气阵盘',
    category: 'curio',
    subType: 'array',
    grade: '中阶',
    priceRange: [180, 260],
    useMode: 'curio',
    effects: { nextRollBuff: { rollMod: 2, tag: '隔绝抹印' } },
    effectHint: '彻底隔绝洞府灵压与宝光，安全抹除法器印记与分赃必备',
    summary: '抹除他人储物袋与法器残存印记时防止宝光外泄的必备阵盘。',
    tags: ['阵盘', '抹印', '分赃', '隔绝敛气阵盘'],
  },
  {
    id: 'arr_jiugong_suoling',
    name: '九宫锁灵大阵盘',
    category: 'curio',
    subType: 'array',
    grade: '高阶',
    priceRange: [1500, 2500],
    useMode: 'combat_buff',
    effects: { nextRollBuff: { rollMod: 3, tag: '九宫锁灵' } },
    effectHint: '结丹级护府困杀大阵，洞府防御与困杀强敌检定+3',
    summary: '青霜谷护山分支阵盘，可锁绝方圆百丈灵气为己所用。',
    tags: ['阵盘', '高阶', '韩无咎', '结丹'],
  },
  // 灵草（3种）
  {
    id: 'mat_qingye_ninglu',
    name: '青叶草与凝露花',
    category: 'curio',
    subType: 'herb',
    grade: '初阶',
    priceRange: [2, 5],
    useMode: 'curio',
    effectHint: '炼制黄龙丹、回气散的常见主药，坊市药园可种可收购',
    summary: '一年生基础灵草，丹房学徒每日照料之物。',
    tags: ['灵草', '初阶', '陈青石', '许晚晴', '炼丹'],
  },
  {
    id: 'mat_zihouhua',
    name: '百年紫猴花',
    category: 'curio',
    subType: 'herb',
    grade: '中阶',
    priceRange: [120, 200],
    useMode: 'curio',
    effectHint: '炼制筑基丹的核心主药之一，产于血雾禁地或绝壁',
    summary: '通体紫纹形似猴面的百年灵药，历次血雾禁地必争之物。',
    tags: ['灵草', '中阶', '筑基丹', '血雾禁地'],
  },
  {
    id: 'mat_tianxinzhi',
    name: '天心芝',
    category: 'curio',
    subType: 'herb',
    grade: '高阶',
    priceRange: [600, 1000],
    useMode: 'curio',
    effectHint: '五百年火候，炼制清灵洗髓丹、降尘丹的珍稀灵药',
    summary: '五百年份天心芝，大小拍卖会稳稳成交的硬通货。',
    tags: ['灵草', '高阶', '降尘丹', '清灵洗髓丹', '拍卖会'],
  },
  // 符材 / 妖丹 / 灵矿（4种）
  {
    id: 'mat_huangzhi_zhusha',
    name: '黄灵纸与妖兽朱砂',
    category: 'curio',
    subType: 'talisman_mat',
    grade: '初阶',
    priceRange: [3, 6],
    useMode: 'curio',
    effectHint: '绘制初阶符箓（火弹符、神行符、金刚符）的基础百艺耗材套组',
    summary: '青松坊市杂货铺与孙老道摊位常售的成套符材。',
    tags: ['符材', '初阶', '画符', '孙老道', '百艺'],
  },
  {
    id: 'mat_erjie_yaodan',
    name: '二阶妖兽内丹',
    category: 'curio',
    subType: 'monster_core',
    grade: '中阶',
    priceRange: [90, 150],
    useMode: 'curio',
    effectHint: '筑基级妖兽精华，用于炼制中阶符箓、阵盘核心或筑基丹药',
    summary: '灵气精纯温热的妖兽内丹，猎妖修士核心进项。',
    tags: ['妖丹', '中阶', '筑基', '阵盘'],
  },
  {
    id: 'mat_hantie_jingjin',
    name: '寒铁精金',
    category: 'curio',
    subType: 'ore',
    grade: '中阶',
    priceRange: [80, 130],
    useMode: 'curio',
    effectHint: '炼制2档顶阶飞剑与重盾的核心矿石，赤焰门高价收购',
    summary: '百斤寒铁方炼一两的精金矿块，沉冷彻骨。',
    tags: ['灵矿', '中阶', '赤焰门', '马山河', '炼器'],
  },
  {
    id: 'mat_wannian_xuanmuxin',
    name: '万年玄木心',
    category: 'curio',
    subType: 'ore',
    grade: '高阶',
    priceRange: [800, 1400],
    useMode: 'curio',
    effectHint: '炼制木系本命法宝或养魂木饰品的顶级灵材',
    summary: '万年古木核心凝结如玉的灵髓，木水剑修垂涎之材。',
    tags: ['灵矿', '高阶', '本命法宝', '养魂木'],
  },
  // 奇物（2种）
  {
    id: 'curio_guxiu_yujian',
    name: '古修残缺玉简',
    category: 'manual',
    subType: 'curio',
    grade: '盲盒',
    priceRange: [15, 100],
    useMode: 'study',
    req: { minComp: 18 },
    effects: { attrDelta: { comprehension: 3 } },
    narrativeCue: '神识探入斑驳玉简深处，断续古篆缓缓浮现脑海。',
    effectHint: '坊市地摊或古洞淘获，耗神识研读，可开出丹方、阵图或残功',
    summary: '来历不明的古修旧玉简，早市地摊与鬼市偶有所见。',
    tags: ['奇物', '早市', '周明远', '鬼市', '玉简'],
  },
  {
    id: 'curio_wuming_chuwudai',
    name: '无名储物袋（带印记）',
    category: 'curio',
    subType: 'loot',
    grade: '战利品',
    priceRange: [30, 300],
    useMode: 'curio',
    req: { minComp: 20 },
    effects: { attrDelta: {} },
    narrativeCue: '袋口残存一层淡薄神识烙印，贸然佩戴恐被原主同门循迹追索。',
    effectHint: '夺宝所得，需经神识检定抹除原主印记方可安全开启，或赴鬼市折价销赃',
    summary: '尚带原主神识印记的战利品储物袋，处置需慎之又慎。',
    tags: ['奇物', '战利品', '抹印', '胡三娘', '鬼市', '血雾禁地'],
  },
];

export const FANREN_COMPENDIUM_COUNTS = {
  arts: FANREN_ARTS.length,
  equipment: FANREN_EQUIPMENT.length,
  talismans: FANREN_TALISMANS.length,
  pills: FANREN_PILLS.length,
  arraysAndMaterials: FANREN_ARRAYS_AND_MATERIALS.length,
  total:
    FANREN_ARTS.length +
    FANREN_EQUIPMENT.length +
    FANREN_TALISMANS.length +
    FANREN_PILLS.length +
    FANREN_ARRAYS_AND_MATERIALS.length,
};

function normalizeFanrenKey(val) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[《》「」『』【】[\]()（）'"“”‘’\s·・]/g, '')
    .trim()
    .toLowerCase();
}

const ALL_FANREN_POOLS = [
  ['art', FANREN_ARTS],
  ['equipment', FANREN_EQUIPMENT],
  ['talisman', FANREN_TALISMANS],
  ['pill', FANREN_PILLS],
  ['material', FANREN_ARRAYS_AND_MATERIALS],
];

/**
 * 按 ID、精确名称或归一化名称检索 88 项修仙百宝图录条目。
 */
export function lookupFanrenEntry(nameOrId) {
  if (typeof nameOrId !== 'string') return null;
  const raw = nameOrId.trim();
  if (!raw) return null;
  const norm = normalizeFanrenKey(raw);

  for (const [kind, list] of ALL_FANREN_POOLS) {
    const byId = list.find((e) => e.id === raw);
    if (byId) return { ...byId, kind };
    const byName = list.find((e) => e.name === raw);
    if (byName) return { ...byName, kind };
    if (norm) {
      const byNorm = list.find((e) => normalizeFanrenKey(e.name) === norm);
      if (byNorm) return { ...byNorm, kind };
    }
  }
  return null;
}

const MAIN_NEIGONG_ROLES = new Set(['主修吐纳', '主修神识']);

export function findFanrenNeigong(nameOrId) {
  if (typeof nameOrId !== 'string') return null;
  const raw = nameOrId.trim();
  if (!raw) return null;
  const norm = normalizeFanrenKey(raw);
  const found = FANREN_ARTS.find((a) => a.id === raw || a.name === raw || (norm && normalizeFanrenKey(a.name) === norm));
  if (!found || !MAIN_NEIGONG_ROLES.has(found.role)) return null;
  return { ...found };
}

export function createFanrenCompendiumLookup() {
  return {
    findNeigong: (q) => findFanrenNeigong(q),
    findMartial: (q) => {
      const entry = lookupFanrenEntry(q);
      return entry && entry.kind === 'art' && !MAIN_NEIGONG_ROLES.has(entry.role) ? entry : null;
    },
    findGear: (q) => {
      const entry = lookupFanrenEntry(q);
      return entry && entry.kind === 'equipment' ? entry : null;
    },
    findItem: (q) => {
      const entry = lookupFanrenEntry(q);
      return entry && (entry.kind === 'talisman' || entry.kind === 'pill' || entry.kind === 'material') ? entry : null;
    },
  };
}

function resolveCurrentRealm(neili = 10) {
  const val = Number(neili) || 0;
  if (val >= 300) return FANREN_REALMS.tiers[2];
  if (val >= 100) return FANREN_REALMS.tiers[1];
  return FANREN_REALMS.tiers[0];
}

function scoreContextMatches(list, text, limit) {
  const scored = list.map((entry, idx) => {
    let score = 0;
    if (text) {
      if (entry.name && text.includes(entry.name)) score += 10;
      if (entry.sect && text.includes(entry.sect)) score += 4;
      if (entry.realm && text.includes(entry.realm)) score += 2;
      if (Array.isArray(entry.tags)) {
        for (const t of entry.tags) {
          if (t && text.includes(t)) score += 3;
        }
      }
    }
    return { entry, idx, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .slice(0, limit)
    .map((s) => s.entry);
}

/**
 * 构建注入修仙剧本 Director Prompt 的百宝词典与 4 步防膨胀提示块。
 * 兼容传入 gameState 或 { gameState, playerInput, matchedTriggers }。
 */
export function buildFanrenCompendiumPrompt(input) {
  const isWrapper = input && typeof input === 'object' && 'gameState' in input;
  const gameState = isWrapper ? input.gameState : input;
  const playerInput = isWrapper ? input.playerInput || '' : '';
  const matchedTriggers = isWrapper && Array.isArray(input.matchedTriggers) ? input.matchedTriggers : [];

  const neili = Number(gameState?.playerAttributes?.neili ?? 10);
  const realm = resolveCurrentRealm(neili);

  const ctxParts = [
    gameState?.currentLocation || '',
    playerInput || '',
    ...matchedTriggers.map((t) => `${t?.name || ''} ${t?.prompt || ''}`),
  ];
  const npcs = gameState?.npcs && typeof gameState.npcs === 'object' ? gameState.npcs : {};
  for (const ref of (Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : [])) {
    if (typeof ref === 'string') {
      const obj = npcs[ref];
      ctxParts.push(ref, obj?.name || '', obj?.sectId || '', obj?.description || '');
    } else if (ref && typeof ref === 'object') {
      ctxParts.push(ref.name || '', ref.sectId || '', ref.description || '');
    }
  }
  const ctxText = ctxParts.join(' ');

  const realmArts = FANREN_ARTS.filter((a) => a.tierNum <= realm.maxGearTier);
  const realmGear = FANREN_EQUIPMENT.filter((g) => g.tierNum <= realm.maxGearTier);
  const matchedArts = scoreContextMatches(realmArts, ctxText, 3);
  const arts = matchedArts.length > 0 ? matchedArts : realmArts.slice(0, 3);

  const matchedGear = scoreContextMatches(realmGear, ctxText, 3);
  const gears = matchedGear.length > 0 ? matchedGear : realmGear.slice(0, 2);

  const matchedProps = scoreContextMatches(
    [...FANREN_TALISMANS, ...FANREN_PILLS, ...FANREN_ARRAYS_AND_MATERIALS],
    ctxText,
    4
  );
  const props = matchedProps.length > 0
    ? matchedProps
    : [FANREN_PILLS[0], FANREN_TALISMANS[0], FANREN_TALISMANS[8], FANREN_ARRAYS_AND_MATERIALS[0]];

  const lines = [
    `【问道凡尘·百宝图录与境界约束（当前：${realm.name} / 寿元大限${realm.lifespanCap}年）】`,
    `防膨胀边界：最高${realm.maxGearLabel}；攻/防上限+${realm.maxAtk}/+${realm.maxDef}，血量加成上限+${realm.maxHpBonus}，单轮修正上限+${realm.maxRollMod}，单次灵石产出${realm.silverPerEvent[0]}~${realm.silverPerEvent[1]}，常规敌手${realm.enemyRealmLabel}。`,
    `功法参考：${arts.map((a) => `${a.id}|${a.name}(${a.tier})`).join('；')}`,
    `法器参考：${gears.map((g) => `${g.id}|${g.name}(${g.tier})`).join('；')}`,
    `符丹奇物：${props.map((p) => `${p.id}|${p.name}`).join('；')}`,
    '宗门契约：青霜谷/赤焰门/百药堂/玄阴宗受单宗门锁约束（结丹出师或叛宗方可另投），散修盟不占宗门锁。',
    '文风红线：守古典凡人修仙白描，严禁网游面板腔、出戏现代词、西幻词、括号层数后缀及油腻套话。',
  ];

  return lines.join('\n');
}

export const FANREN_TRADE_CHANNELS = {
  retail: 1.0,
  shopBuyback: 0.6,
  blackMarket: 0.45,
  auction: 1.5,
};

export const FANREN_ABODE_TIERS = {
  1: {
    tier: 1,
    name: '青松坊市·青瓦小院',
    patrolTier: 2,
    auraBonus: 0.1,
    maxFormationSlots: 2,
    maxHerbPlots: 2,
    maxHerbTier: 1,
  },
  2: {
    tier: 2,
    name: '灵脉洞府',
    patrolTier: 3,
    auraBonus: 0.3,
    maxFormationSlots: 3,
    maxHerbPlots: 4,
    maxHerbTier: 2,
  },
  3: {
    tier: 3,
    name: '结丹洞府',
    patrolTier: 3,
    auraBonus: 0.6,
    maxFormationSlots: 4,
    maxHerbPlots: 6,
    maxHerbTier: 3,
  },
};

export const FANREN_HERB_SEEDS = [
  {
    id: 'seed_huangling',
    name: '黄灵草种子',
    herbName: '黄灵草',
    tier: 1,
    seedPrice: 2,
    priceRange: [2, 3],
    growTurns: 4,
    yieldRange: [2, 3],
    yieldItemId: 'mat_huanglingcao',
    yieldItemName: '黄灵草',
    summary: '炼制黄龙丹与回气散的常见一阶灵草，生长期短、易成活。',
  },
  {
    id: 'seed_ninglu',
    name: '凝露花种子',
    herbName: '凝露花',
    tier: 1,
    seedPrice: 8,
    priceRange: [7, 10],
    growTurns: 6,
    yieldRange: [1, 2],
    yieldItemId: 'mat_ningluhua',
    yieldItemName: '凝露花',
    summary: '晨露凝灵所育的一阶清润灵花，炼制疗伤与洗毒丹药的常用辅药。',
  },
  {
    id: 'seed_chiyang',
    name: '赤阳草种子',
    herbName: '赤阳草',
    tier: 1,
    seedPrice: 12,
    priceRange: [10, 15],
    growTurns: 7,
    yieldRange: [1, 2],
    yieldItemId: 'mat_chiyangcao',
    yieldItemName: '赤阳草',
    summary: '一阶上品火性灵草，叶脉透赤，可入精进丹药或提纯火属灵墨。',
  },
  {
    id: 'seed_qingshuang',
    name: '青霜叶种子',
    herbName: '青霜叶',
    tier: 1,
    seedPrice: 10,
    priceRange: [9, 13],
    growTurns: 6,
    yieldRange: [1, 2],
    yieldItemId: 'mat_qingshuangye',
    yieldItemName: '青霜叶',
    summary: '一阶上品寒性灵草，清心解燥，青霜谷药圃与坊市丹房常年收购。',
  },
  {
    id: 'seed_zihou',
    name: '紫猴花幼苗',
    herbName: '百年紫猴花',
    tier: 2,
    seedPrice: 55,
    priceRange: [50, 70],
    growTurns: 16,
    yieldRange: [1, 1],
    yieldItemId: 'mat_zihouhua',
    yieldItemName: '百年紫猴花',
    summary: '二阶珍稀灵药幼苗，需二档灵脉洞府药圃方可培育成株，乃筑基丹核心主药。',
  },
];

function buildPriceEstimate(minRaw, maxRaw, source) {
  const min = Math.max(1, Math.round(Number(minRaw) || 1));
  const max = Math.max(min, Math.round(Number(maxRaw) || min));
  const mid = Math.round((min + max) / 2);
  return {
    min,
    max,
    mid,
    unit: '下品灵石',
    buybackMid: Math.max(1, Math.round(mid * FANREN_TRADE_CHANNELS.shopBuyback)),
    blackMarketMid: Math.max(1, Math.round(mid * FANREN_TRADE_CHANNELS.blackMarket)),
    source,
  };
}

function resolveLookupEntry(item, lookup) {
  const queries = [];
  if (typeof item === 'string') {
    queries.push(item);
  } else if (item && typeof item === 'object') {
    if (typeof item.id === 'string' && item.id.trim()) queries.push(item.id.trim());
    if (typeof item.name === 'string' && item.name.trim()) queries.push(item.name.trim());
  }
  if (queries.length === 0) return null;

  for (const q of queries) {
    if (lookup && typeof lookup === 'object') {
      for (const fnName of ['findItem', 'findGear', 'findNeigong', 'findMartial']) {
        if (typeof lookup[fnName] === 'function') {
          const hit = lookup[fnName](q);
          if (hit && Array.isArray(hit.priceRange) && hit.priceRange.length >= 2) return hit;
        }
      }
    } else if (typeof lookup === 'function') {
      const hit = lookup(q);
      if (hit && Array.isArray(hit.priceRange) && hit.priceRange.length >= 2) return hit;
    }

    const direct = lookupFanrenEntry(q);
    if (direct && Array.isArray(direct.priceRange) && direct.priceRange.length >= 2) return direct;

    const norm = normalizeFanrenKey(q);
    const seedHit = FANREN_HERB_SEEDS.find(
      (s) => s.id === q || s.name === q || (norm && normalizeFanrenKey(s.name) === norm)
    );
    if (seedHit) return seedHit;
  }
  return null;
}

function inferFallbackTierNum(item, text) {
  const n = Number(item?.tierNum);
  if (Number.isFinite(n) && n >= 1 && n <= 4) return Math.round(n);
  if (/4档|四阶|结丹|元婴|本命法宝|上古奇宝|古宝|极品法宝/.test(text)) return 4;
  if (/3档|三阶|高阶|符宝|伪法宝|筑基丹|结丹/.test(text)) return 3;
  if (/2档|二阶|中阶|上品|顶阶|筑基|百年/.test(text)) return 2;
  return 1;
}

const ITEM_QUALITY_PRICE_MULT = { 中品: 1.35, 上品: 1.8, 极品: 2.6 };

/**
 * 估价函数：优先按 id / name 匹配百宝词典，未命中时按品类/品阶/关键词自动映射区间。
 */
export function estimateItemPrice(item, lookup = null) {
  const qualityMult = (item && typeof item === 'object' && ITEM_QUALITY_PRICE_MULT[item.quality]) || 1;
  const hit = resolveLookupEntry(item, lookup);
  if (hit && Array.isArray(hit.priceRange) && hit.priceRange.length >= 2) {
    return buildPriceEstimate(
      Math.round(hit.priceRange[0] * qualityMult),
      Math.round(hit.priceRange[1] * qualityMult),
      'compendium'
    );
  }

  const obj = item && typeof item === 'object' ? item : { name: String(item || '') };
  const name = String(obj.name || '');
  const tierStr = String(obj.tier || obj.grade || '');
  const category = String(obj.category || '');
  const slot = String(obj.slot || '');
  const text = `${name} ${tierStr} ${String(obj.summary || '')}`;
  const tierNum = inferFallbackTierNum(obj, text);
  const isBroken = /残缺|残篇|残页|破损|半张|残图/.test(text);

  let range = [8, 18];

  if (/种子|幼苗/.test(name)) {
    range = tierNum >= 2 ? [45, 70] : [2, 12];
  } else if (/符宝/.test(text)) {
    range = [200, 380];
  } else if (/伪法宝/.test(text)) {
    range = [550, 950];
  } else if (/法宝|古宝/.test(text)) {
    range = [1600, 3500];
  } else if (slot && ['weapon', 'armor', 'accessory'].includes(slot) || /法器|飞剑|重刀|重盾|法衣|斗篷|玉佩|宝甲|印/.test(name)) {
    const isMidGear = /中品/.test(tierStr) || (/中品/.test(text) && !/上品|顶阶|极品|符宝|法宝/.test(text));
    if (tierNum >= 4) range = [1600, 3500];
    else if (tierNum === 3) range = [550, 950];
    else if (tierNum === 2) range = /顶阶|极品/.test(text) ? [240, 420] : [100, 200];
    else if (isMidGear) range = [55, 110];
    else range = [20, 45];
  } else if (/阵盘|阵旗/.test(name)) {
    range = tierNum >= 3 ? [1500, 2500] : tierNum === 2 ? [180, 320] : [35, 60];
  } else if (/丹方|阵诀|阵图|器谱|符谱|符录|功法|玉简|秘籍|心法|剑诀/.test(name) || category === 'manual') {
    if (tierNum >= 4) range = [3500, 6000];
    else if (tierNum === 3) range = [650, 1500];
    else if (tierNum === 2) range = [160, 360];
    else range = [35, 80];
    if (isBroken) range = [Math.max(10, Math.round(range[0] * 0.45)), Math.max(25, Math.round(range[1] * 0.5))];
  } else if (/符/.test(name)) {
    range = tierNum >= 3 ? [300, 650] : tierNum === 2 ? [90, 180] : /中品|上品|神行|土遁|敛息|金刚/.test(text) ? [12, 45] : [3, 8];
  } else if (/丹|丸|散|膏|灵乳|神液/.test(name)) {
    if (/筑基丹/.test(name)) range = [500, 800];
    else if (tierNum >= 3) range = [1500, 3000];
    else if (tierNum === 2) range = [30, 60];
    else range = /黄龙|金髓|定灵|燃血|上品|中品/.test(text) ? [10, 20] : [3, 6];
  } else if (/灵草|灵药|芝|花|叶|草|妖丹|精金|玄铁|灵矿|灵纸|朱砂/.test(name)) {
    range = tierNum >= 3 ? [600, 1200] : tierNum === 2 ? [80, 180] : [2, 12];
  } else if (category === 'curio') {
    range = tierNum >= 3 ? [300, 800] : tierNum === 2 ? [60, 150] : [10, 30];
  }

  return buildPriceEstimate(
    Math.round(range[0] * qualityMult),
    Math.round(range[1] * qualityMult),
    'fallback'
  );
}

/**
 * 生成约 100 字的精简物价锚点字符串（供 Director Prompt 注入）。
 */
export function formatPriceAnchorPrompt() {
  return '【青松坊市物价锚点（下品灵石）】一阶低品丹药3~6、黄龙丹10~16、筑基丹500~800；初阶符箓3~8（神行/金刚12~38）、中阶90~180；下品法器20~45、上品100~200、顶阶240~420；入门功法玉简35~80；小聚灵阵盘40~60；一阶灵草2~12。商铺回收约六折，黑市销赃约四五折，拍卖溢价约一点五倍。';
}
