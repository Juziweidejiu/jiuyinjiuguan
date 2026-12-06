/**
 * 《九阴残卷》双端同构精简典籍库（零外部依赖纯 ES Module）
 * 严格保持 server/utils/jiuyinCompendium.js 与 client/src/utils/jiuyinCompendium.js 逐字节一致。
 */

export const MARTIAL_SEED = [
  {
    id: 'luohan_quan',
    name: '罗汉拳',
    sect: '少林',
    weapon: '拳脚',
    attr: 'yang',
    summary: '拳势沉厚，近身稳住阵脚后以刚猛外功破敌。',
    tags: ['少林', '嵩山', '藏经阁', '范铁山', '觉明', '铁匠'],
    moves: {
      real: [
        { id: 'luohan_fuhu', name: '罗汉伏虎', summary: '沉肩踏步连环重拳，劲透三叠震退来敌。' },
        { id: 'tongchui_guanger', name: '铜锤贯耳', summary: '双拳齐出如锤贯耳，刚风激荡撼人心神。' },
      ],
      feint: [{ id: 'jingang_xiangmo', name: '金刚降魔', summary: '猛踏震地逼乱敌势，沉腰立桩稳固下盘。' }],
      parry: [{ id: 'jinzhong_zhaoti', name: '金钟罩体', summary: '气沉丹田横臂硬挡，厚劲如钟卸去来势。' }],
      rage: [{ id: 'weituo_fumo', name: '韦陀伏魔', summary: '蓄势重拳直捣中门，刚猛拳风封死退路。' }],
    },
  },
  {
    id: 'damo_staff',
    name: '达摩棍法',
    sect: '少林',
    weapon: '棍棒',
    attr: 'yang',
    summary: '长棍攻守兼备，以横扫压制与沉棍护身打乱敌手节奏。',
    tags: ['少林', '嵩山', '藏经阁', '范铁山', '觉明', '长棍'],
    moves: {
      real: [
        { id: 'bacao_xunshe', name: '拨草寻蛇', summary: '棍梢贴地低扫急刺，专攻下盘迟滞步法。' },
        { id: 'fengjuan_canyun', name: '风卷残云', summary: '长棍借腰力周身横扫，劲风如卷震退敌手。' },
      ],
      feint: [{ id: 'yiwei_dujiang', name: '一苇渡江', summary: '点棍纵身疾进佯攻，迫使对手仓促回防。' }],
      parry: [{ id: 'tiebi_chanxin', name: '铁壁禅心', summary: '沉棍横胸如铸铁壁，稳稳封死周身门户。' }],
      rage: [{ id: 'damo_hengsao', name: '达摩横扫', summary: '长棍三叠连环重扫，劲势排山震散防线。' }],
    },
  },
  {
    id: 'taiji_quan',
    name: '太极拳',
    sect: '武当',
    weapon: '拳脚',
    attr: 'taiji',
    summary: '以柔化刚，借力打力，善用卸劲反震牵制对手攻势。',
    tags: ['武当', '紫霄', '周小棠', '小师妹', '太极', '糖糕'],
    moves: {
      real: [
        { id: 'yunshou_tuibo', name: '云手推波', summary: '双掌如云轻揉慢推，绵柔劲力挫弱锋芒。' },
        { id: 'yema_fenzong', name: '野马分鬃', summary: '错步斜靠双臂分展，截断连势震开空门。' },
      ],
      feint: [{ id: 'rufeng_sibi', name: '如封似闭', summary: '双掌合拢虚按中门，引敌先动寻隙制敌。' }],
      parry: [{ id: 'siliang_boqianjin', name: '四两拨千斤', summary: '偏锋轻引圆转卸力，顺势借劲反震来敌。' }],
      rage: [{ id: 'lianque_wei', name: '揽雀尾', summary: '掤捋挤按四劲相连，粘身暗劲震滞步法。' }],
    },
  },
  {
    id: 'taiji_jian',
    name: '太极剑法',
    sect: '武当',
    weapon: '剑法',
    attr: 'taiji',
    summary: '以圆转剑势化去来力，借招蓄劲，攻守绵密不绝。',
    tags: ['武当', '紫霄', '周小棠', '小师妹', '剑', '画舫', '太极'],
    moves: {
      real: [
        { id: 'sanhuan_taoyue', name: '三环套月', summary: '剑走连环画圆直刺，绵密剑意层层进逼。' },
        { id: 'yanzi_chaoshui', name: '燕子抄水', summary: '剑尖掠低轻点急挑，缠丝劲力牵缓身法。' },
      ],
      feint: [{ id: 'xiniu_wangyue', name: '犀牛望月', summary: '回身拧腕剑走偏锋，虚晃一招卸去束缚。' }],
      parry: [{ id: 'tianma_xingkong', name: '天马行空', summary: '侧身引剑避实就虚，顺势反腕回护周身。' }],
      rage: [{ id: 'liangyi_jianzhen', name: '两仪剑阵', summary: '剑光分合连环急刺，圆转剑气穿透防线。' }],
    },
  },
  {
    id: 'xianglong_zhang',
    name: '降龙十八掌',
    sect: '丐帮',
    weapon: '拳脚',
    attr: 'yang',
    summary: '至刚至猛的江湖名掌，掌风雄浑沉厚，善以重劲破阵压敌。',
    tags: ['丐帮', '洪老七', '破庙', '酒仙', '酒', '女儿红', '掌法'],
    moves: {
      real: [
        { id: 'jianlong_zaitian', name: '见龙在田', summary: '沉腰坐马平推双掌，刚猛掌风直破防线。' },
        { id: 'feilong_zaitian', name: '飞龙在天', summary: '纵身腾起居高下击，掌势沛然势如泰山。' },
      ],
      feint: [{ id: 'zhenjing_baili', name: '震惊百里', summary: '双掌齐吐浑厚掌风，震裂对手护身架势。' }],
      parry: [{ id: 'qianlong_wuyong', name: '潜龙勿用', summary: '收势含劲蓄而不发，沉步硬抗稳住阵脚。' }],
      rage: [{ id: 'kanglong_youhui', name: '亢龙有悔', summary: '刚柔并济催动十成掌力，轰然震退强敌。' }],
    },
  },
  {
    id: 'dagou_bang',
    name: '打狗棒法',
    sect: '丐帮',
    weapon: '棍棒',
    attr: 'yang',
    summary: '竹棒轻灵刁钻，善以连环点戳与巧劲牵制打乱对手步法。',
    tags: ['丐帮', '洪老七', '破庙', '酒仙', '竹棒'],
    moves: {
      real: [
        { id: 'bangda_shuangquan', name: '棒打双犬', summary: '竹棒一抖连点双处，虚实相生难顾首尾。' },
        { id: 'egou_lanlu', name: '恶狗拦路', summary: '棒梢贴地斜挑疾绊，令敌失衡踉跄失势。' },
      ],
      feint: [{ id: 'bangda_goutou', name: '棒打狗头', summary: '巧劲封死兵刃去路，劈开防御逼出空门。' }],
      parry: [{ id: 'bogou_chaotian', name: '拨狗朝天', summary: '圆转挑拨卸去来势，借劲换步灵动护身。' }],
      rage: [{ id: 'tianxia_wugou', name: '天下无狗', summary: '四方八面尽是凌厉棒影，连环急点难避。' }],
    },
  },
  {
    id: 'xuezhai_jian',
    name: '雪斋剑法',
    sect: '君子堂',
    weapon: '剑法',
    attr: 'yin',
    summary: '寒剑自带霜气，善以连刺凝寒迟滞身法，再以残影急杀。',
    tags: ['君子堂', '苏州', '太湖', '画舫', '书局', '聚文书局', '雅集', '剑'],
    moves: {
      real: [
        { id: 'taxue_wuhen', name: '踏雪无痕', summary: '轻步递剑冷若踏雪，寒意暗藏滞缓敌身。' },
        { id: 'linfeng_pixue', name: '临风披雪', summary: '长剑挥洒寒意漫卷，绵密剑影封锁进路。' },
      ],
      feint: [{ id: 'jingxue_wuchang', name: '惊雪无常', summary: '剑势陡变诡谲难防，贴身斜刺直指空门。' }],
      parry: [{ id: 'bingxin_yingxue', name: '冰心映雪', summary: '剑映冰心沉静拆挡，借寒意卸开兵刃锋芒。' }],
      rage: [{ id: 'hanxin_henxue', name: '寒心恨雪', summary: '剑走寒光连吐凛冽剑气，锋芒专切要害。' }],
    },
  },
  {
    id: 'mihun_biao',
    name: '迷魂镖',
    sect: '唐门',
    weapon: '暗器',
    attr: 'yin',
    summary: '毒镖阴狠诡谲，善以远程暗算、蚀骨积毒与连发疾射制敌。',
    tags: ['唐门', '蜀中', '唐念欢', '机关', '毒镖'],
    moves: {
      real: [
        { id: 'zhuihun_yibiao', name: '追魂一镖', summary: '腕底暗劲疾射冷镖，寒芒如电直取要害。' },
        { id: 'hansha_sheying', name: '含沙射影', summary: '袖中骤撒细密毒针，银光迷眼令敌难辨。' },
      ],
      feint: [{ id: 'mihun_sanyan', name: '迷魂散烟', summary: '甩出迷烟掩护身形，扰乱对手目力与节奏。' }],
      parry: [{ id: 'jianxue_fenghou', name: '见血封喉', summary: '侧身避锋反手甩镖，趁隙冷箭直逼咽喉。' }],
      rage: [{ id: 'mantian_huayu', name: '漫天花雨', summary: '双袖翻飞洒出漫天寒镖，封死所有退路。' }],
    },
  },
  {
    id: 'fenguang_ci',
    name: '分光捉影刺',
    sect: '唐门',
    weapon: '奇门',
    attr: 'yin',
    summary: '双刺轻捷冷冽，善借诡步绕隙刺杀，以急攻步步追命。',
    tags: ['唐门', '蜀中', '唐念欢', '机关', '双刺', '分水刺'],
    moves: {
      real: [
        { id: 'fenguang_jici', name: '分光疾刺', summary: '双刺寒光疾闪，趁对手失势连扎要害。' },
        { id: 'zhuoying_bu', name: '捉影步', summary: '身如掠影绕背急进，寒刺直透防线空门。' },
      ],
      feint: [{ id: 'duanjin_jiemai', name: '断筋截脉', summary: '双刺交错绞向腕脉，佯攻逼退封锁转圜。' }],
      parry: [{ id: 'yingdun_tuoshen', name: '影遁脱身', summary: '骤然收刺化影后撤，借虚步脱离锋芒。' }],
      rage: [{ id: 'guiying_duanhun', name: '鬼影断魂', summary: '身化残影六刺齐发，刁钻难防直透护体。' }],
    },
  },
  {
    id: 'shenghuo_ling',
    name: '圣火令秘诀',
    sect: '明教',
    weapon: '奇门',
    attr: 'yang',
    summary: '西域奇门诡谲难测，善以炽烈内劲隔空逼压灼烧敌势。',
    tags: ['明教', '雪夜', '煮酒', '大漠', '西域', '圣火'],
    moves: {
      real: [
        { id: 'shenghuo_fenxin', name: '圣火焚心', summary: '短令挟烈焰劲力直击心脉，炽热难当。' },
        { id: 'lingchu_fengyun', name: '令出风云', summary: '短令脱手飞旋撞击，诡谲路线难测防备。' },
      ],
      feint: [{ id: 'nuoyi_jiehuo', name: '挪移借火', summary: '身法斜挪卸去来势，反手牵引灼热劲风。' }],
      parry: [{ id: 'xinhuo_xiangchuan', name: '薪火相传', summary: '横令格挡暗渡火劲，震退兵刃令手发麻。' }],
      rage: [{ id: 'shenghuo_liaoyuan', name: '圣火燎原', summary: '催动烈劲席卷周遭，短令疾旋攻势如潮。' }],
    },
  },
  {
    id: 'duanhun_dao',
    name: '断魂刀法',
    sect: '江湖',
    weapon: '刀法',
    attr: 'yang',
    summary: '快刀凌厉专破防守，凭沉猛透劲与狠辣追杀速决胜负。',
    tags: ['江湖', '锦衣卫', '官差', '客栈', '快刀', '短刀'],
    moves: {
      real: [
        { id: 'lipi_huashan', name: '力劈华山', summary: '沉刀自上直劈而下，势沉力猛硬破外门。' },
        { id: 'pojia_duanfeng', name: '破甲断锋', summary: '刀锋斜斩专磕兵刃，猛力震开对手防线。' },
      ],
      feint: [{ id: 'suohou_jina', name: '锁喉缉拿', summary: '刀背一勾逼近锁喉，虚晃诱敌露出破绽。' }],
      parry: [{ id: 'lengyan_xunxi', name: '冷眼寻隙', summary: '横刀静守冷眼伺机，待敌势竭反刀削腕。' }],
      rage: [{ id: 'shibu_duanhun', name: '十步断魂', summary: '十步疾掠刀光一闪，一刀斩落势不可挡。' }],
    },
  },
  {
    id: 'dafumo_quan',
    name: '大伏魔拳',
    sect: '九阴',
    weapon: '拳脚',
    attr: 'yang',
    summary: '九阴刚猛外功拳路，力雄势沉，正面交锋所向披靡。',
    tags: ['九阴', '残卷', '华山', '石刻', '古墓'],
    moves: {
      real: [
        { id: 'fumo_pozhen', name: '伏魔破阵', summary: '沉腰直冲拳势浑厚，一往无前震破防线。' },
        { id: 'gangquan_guandou', name: '罡拳贯斗', summary: '双拳交错连击中门，刚劲透体声势沉雄。' },
      ],
      feint: [{ id: 'xuhuang_yinquan', name: '虚晃引拳', summary: '左手佯攻肩井要穴，诱敌换势再击肋下。' }],
      parry: [{ id: 'budong_rushan', name: '不动如山', summary: '沉桩立定稳卸来力，暗蓄余劲伺机反击。' }],
      rage: [{ id: 'shenwei_fumo', name: '神威伏魔', summary: '十成刚猛拳劲轰然倾泻，震慑敌手气脉。' }],
    },
  },
  {
    id: 'cuixin_zhang',
    name: '摧心掌',
    sect: '九阴',
    weapon: '拳脚',
    attr: 'yin',
    summary: '九阴阴寒透骨掌法，掌势轻灵而暗劲深入脏腑。',
    tags: ['九阴', '残卷', '大漠', '西域', '客栈', '掌法'],
    moves: {
      real: [
        { id: 'yinfeng_tougu', name: '阴风透骨', summary: '掌势轻飘似无着落，透体暗劲直震心脉。' },
        { id: 'anjin_cuixin', name: '暗劲摧心', summary: '指掌含柔拍落膻中，阴寒劲力渗入肺腑。' },
      ],
      feint: [{ id: 'fuxiu_qishen', name: '拂袖欺身', summary: '长袖虚拂遮蔽视线，滑步贴近敌身空门。' }],
      parry: [{ id: 'huajin_xiefeng', name: '化劲卸锋', summary: '掌缘轻搭顺势牵引，将刚猛来势引偏卸净。' }],
      rage: [{ id: 'hanyin_liefei', name: '寒阴裂肺', summary: '阴寒掌力骤然勃发，劲透背心震伤脏腑。' }],
    },
  },
  {
    id: 'jiuyin_zhua',
    name: '九阴白骨爪',
    sect: '九阴',
    weapon: '拳脚',
    attr: 'yin',
    summary: '九阴凌厉爪功，指风如刃专锁筋骨要害，疾狠无比。',
    tags: ['九阴', '残卷', '古墓', '华山', '爪功'],
    moves: {
      real: [
        { id: 'guizhua_tanyou', name: '鬼爪探幽', summary: '五指如钩凌空急抓，专锁腕肘筋骨要害。' },
        { id: 'lieshi_chuanyun', name: '裂石穿云', summary: '指风尖锐破空直取，力透金石凌厉无比。' },
      ],
      feint: [{ id: 'xuying_kouwan', name: '虚影扣腕', summary: '左爪虚张扣向咽喉，右爪疾绕拿住腕脉。' }],
      parry: [{ id: 'suogu_shanfeng', name: '缩骨闪锋', summary: '身形微侧缩肩避锐，指锋擦刃寻隙反扣。' }],
      rage: [{ id: 'cuijin_duangu', name: '摧筋断骨', summary: '双爪合击疾如闪电，十指阴劲直扣天灵。' }],
    },
  },
  {
    id: 'taizu_changquan',
    name: '太祖长拳',
    sect: '江湖',
    weapon: '拳脚',
    attr: 'yang',
    summary: '流传民间的朴实大开大合拳路，架子稳健，最宜草莽打底。',
    tags: ['江湖', '苏州', '武馆', '草莽', '长拳', '入门'],
    moves: {
      real: [
        { id: 'taizu_chongtianpao', name: '冲天炮', summary: '塌腰沉肩直拳冲撞，拳势沉实稳打中门。' },
        { id: 'taizu_shunbu_chui', name: '顺步双捶', summary: '上步连环左右砸捶，朴实无华却劲力十足。' },
      ],
      feint: [{ id: 'taizu_zhuanhuan_zhang', name: '探海虚掌', summary: '前手虚点眉眼晃神，后步悄悄欺进下盘。' }],
      parry: [{ id: 'taizu_jiaoliang_jia', name: '架梁护顶', summary: '双臂交叠横架额前，沉桩硬挡来拳劈砸。' }],
      rage: [{ id: 'taizu_kuangfeng_chui', name: '翻身连环捶', summary: '借拧腰旋身连出三捶，刚猛劲势逼退敌手。' }],
    },
  },
  {
    id: 'wuhu_duanmendao',
    name: '五虎断门刀',
    sect: '江湖',
    weapon: '刀法',
    attr: 'yang',
    summary: '镖局行脚常用的刚猛快刀，大劈大砍稳扎稳打。',
    tags: ['江湖', '镖局', '刀', '柴刀', '柳叶刀', '苏州'],
    moves: {
      real: [
        { id: 'wuhu_kandao', name: '猛虎扑食', summary: '跨步横刀斜劈肩井，刀势凶猛逼人退步。' },
        { id: 'wuhu_lianzhan', name: '连环断门', summary: '刀背翻腕连斩两刀，厚重刀风封死进路。' },
      ],
      feint: [{ id: 'wuhu_xuwei_zhan', name: '回身藏刀', summary: '佯装收刀退步卖破绽，实则暗蓄反撩一斩。' }],
      parry: [{ id: 'wuhu_tiebi_hengdao', name: '横刀拦门', summary: '双手持柄沉刀格挡，硬生生架住来刃锋芒。' }],
      rage: [{ id: 'wuhu_xiashan_zhan', name: '白虎下山', summary: '纵步跃起力劈而下，刀风呼啸势若千钧。' }],
    },
  },
  {
    id: 'qingfeng_jian',
    name: '清风十三式',
    sect: '江湖',
    weapon: '剑法',
    attr: 'taiji',
    summary: '清灵圆转的江湖入门剑法，招式秀雅匀整，进退有度。',
    tags: ['江湖', '剑', '剑谱', '抄本', '苏州', '书局'],
    moves: {
      real: [
        { id: 'qingfeng_fuxiu', name: '清风拂袖', summary: '腕底轻抖连刺三点，剑尖轻快如风拂柳梢。' },
        { id: 'qingfeng_chuanyun', name: '分云逐月', summary: '踏步斜挑划开空门，剑势绵密连绵不绝。' },
      ],
      feint: [{ id: 'qingfeng_yinhun', name: '轻云蔽日', summary: '剑光轻颤遮人耳目，借步法转折斜插肋下。' }],
      parry: [{ id: 'qingfeng_xiefeng', name: '柳絮卸锋', summary: '剑脊轻贴顺势画半圆，引偏敌刃来势不硬拼。' }],
      rage: [{ id: 'qingfeng_juexiang', name: '松风叠浪', summary: '步踏七星连递五剑，清冽剑意层层逼退强敌。' }],
    },
  },
  {
    id: 'fengmo_gun',
    name: '疯魔棍法',
    sect: '江湖',
    weapon: '棍棒',
    attr: 'yang',
    summary: '路数狂放泼辣的实战棍法，借大开大合抡砸制住群敌。',
    tags: ['江湖', '棍', '破庙', '草莽', '齐眉棍'],
    moves: {
      real: [
        { id: 'fengmo_pishan', name: '举火劈山', summary: '双手抡棍当头砸落，劲风沉猛难容闪避。' },
        { id: 'fengmo_saotang', name: '狂风扫叶', summary: '沉腰转胯贴地横扫，逼得敌手跃起失了根基。' },
      ],
      feint: [{ id: 'fengmo_zhikong', name: '拨草惊蛇', summary: '棍梢虚挑面门晃影，棍尾顺势猛击敌膝。' }],
      parry: [{ id: 'fengmo_panlong', name: '盘龙护身', summary: '长棍舞成一团浑圆影，水泼不进护住周身。' }],
      rage: [{ id: 'fengmo_luanshi', name: '疯魔乱舞', summary: '气势豁出连环重砸七棍，力猛势狂乱敌阵脚。' }],
    },
  },
];

export const NEIGONG_SEED = [
  { id: 'ng_jiuyin_zonggang', name: '九阴总纲', sect: '九阴', attr: 'taiji', summary: '九阴根本吐纳总诀，调和周天脉络，内息绵长澄澈。', tags: ['九阴', '残卷', '书局', '聚文书局', '梵文', '古墓', '华山'] },
  { id: 'ng_yijin_duangu', name: '易筋锻骨篇', sect: '九阴', attr: 'taiji', summary: '九阴洗髓锻骨心法，调和阴阳滋养筋脉，固本培元。', tags: ['九阴', '残卷', '易筋', '锻骨', '古墓', '华山'] },
  { id: 'ng_yijinjing', name: '易筋经', sect: '少林', attr: 'yang', summary: '少林镇山刚猛心法，气血浑厚，筋骨外防沉稳如铁。', tags: ['少林', '嵩山', '藏经阁', '范铁山', '觉明'] },
  { id: 'ng_taiji_shengong', name: '太极神功', sect: '武当', attr: 'taiji', summary: '武当镇派圆转心法，内息绵长，擅以柔劲卸力护脉。', tags: ['武当', '紫霄', '周小棠', '小师妹', '太极'] },
  { id: 'ng_huntian_gong', name: '混天功', sect: '丐帮', attr: 'yang', summary: '丐帮上乘刚猛内功，战意愈盛劲力愈悍，破防如竹。', tags: ['丐帮', '洪老七', '破庙', '酒仙', '酒'] },
  { id: 'ng_hanyu_bingxin', name: '寒玉冰心诀', sect: '古墓', attr: 'yin', summary: '寒玉静脉心法，清心宁神，擅护心脉并缓急疗伤。', tags: ['古墓', '峨眉', '金顶', '寒玉', '疗伤', '冰心'] },
  { id: 'ng_shenghuo_shengong', name: '圣火神功', sect: '明教', attr: 'yang', summary: '西域烈阳心法，内外兼修，催动炽热内劲灼压敌手。', tags: ['明教', '雪夜', '煮酒', '西域', '大漠'] },
  { id: 'ng_qingshan_tuna', name: '青山吐纳诀', sect: '江湖', attr: 'taiji', summary: '中正平和的江湖吐纳入门法，固本培元，稳步养气。', tags: ['江湖', '书局', '吐纳', '客栈', '茶摊'] },
  { id: 'ng_jichu_tuna', name: '基础吐纳诀', sect: '江湖', attr: 'taiji', summary: '市井武馆流传的粗浅导引术，虽增进缓慢却无岔气之虞。', tags: ['江湖', '草莽', '武馆', '吐纳', '入门', '破庙'] },
  { id: 'ng_shaolin_xinfa', name: '少林入门心法', sect: '少林', attr: 'yang', summary: '嵩山外门弟子必修打底禅功，稳固下盘、强健筋骨。', tags: ['少林', '嵩山', '外门', '试炼', '拜师'] },
  { id: 'ng_wudang_chunyang', name: '纯阳无极功', sect: '武当', attr: 'yang', summary: '武当内门培元阳功，内息温煦醇厚，久练可驱阴寒内伤。', tags: ['武当', '紫霄', '内门', '真传', '拜师'] },
  { id: 'ng_ziqi_donglai', name: '紫气东来诀', sect: '江湖', attr: 'yin', summary: '散人高人偶授的清冷行气诀，讲究吐故纳新、借势凝神。', tags: ['江湖', '散人', '高人', '竹林', '奇遇'] },
];

export const GEAR_SEED = [
  {
    id: 'eq_paper_knife', name: '裁纸短刀', slot: 'weapon', tier: '凡品', gearBonus: 15,
    stats: { weaponType: '刀法', atk: 5, rollMod: 0, traits: ['隐匿'] },
    summary: '书铺案头常用的精铁裁纸短刀，轻便顺手。', tags: ['书局', '聚文书局', '短刀', '刀'],
  },
  {
    id: 'eq_bailian_sword', name: '百炼钢剑', slot: 'weapon', tier: '良品', gearBonus: 90,
    stats: { weaponType: '剑法', atk: 12, rollMod: 1, traits: ['利刃'] },
    summary: '百炼精钢所铸长剑，剑身清亮，斩金断玉。', tags: ['武当', '君子堂', '剑', '周小棠', '洛阳'],
  },
  {
    id: 'eq_jinggang_staff', name: '精钢长棍', slot: 'weapon', tier: '良品', gearBonus: 95,
    stats: { weaponType: '棍棒', atk: 13, rollMod: 1, traits: ['破甲'] },
    summary: '少林铁匠精打细磨的沉实长棍，趁手耐砸。', tags: ['少林', '丐帮', '范铁山', '觉明', '打铁', '棍'],
  },
  {
    id: 'eq_hantie_softsword', name: '寒铁软剑', slot: 'weapon', tier: '百炼', gearBonus: 220,
    stats: { weaponType: '剑法', atk: 20, rollMod: 1, traits: ['轻灵', '隐匿'] },
    summary: '玄寒百炼软剑，可盘绕腰间，出鞘柔韧生寒。', tags: ['苏州', '太湖', '画舫', '秦淮', '剑', '君子堂'],
  },
  {
    id: 'eq_xuantie_ci', name: '玄铁分水刺', slot: 'weapon', tier: '百炼', gearBonus: 320,
    stats: { weaponType: '奇门', atk: 24, rollMod: 2, traits: ['破甲', '断金'] },
    summary: '乌沉沉的分水双刺，破甲劲透，乃唐门巧匠旧物。', tags: ['唐门', '蜀中', '唐念欢', '机关', '分水刺'],
  },
  {
    id: 'eq_qingshuang_blade', name: '青霜名刃', slot: 'weapon', tier: '奇珍', gearBonus: 550,
    stats: { weaponType: '剑法', atk: 36, rollMod: 3, traits: ['利刃', '断金'] },
    summary: '剑脊隐泛青霜的古制名刃，挥动间寒意逼人。', tags: ['画舫', '苏州', '太湖', '名刃', '剑', '华山'],
  },
  {
    id: 'eq_qingbu_shirt', name: '青布短衫', slot: 'armor', tier: '凡品', gearBonus: 10,
    stats: { def: 2, maxHpBonus: 5, stealthMod: 0 },
    summary: '江湖行脚常穿的粗麻青布衫，耐磨透气。', tags: ['书局', '江湖', '客栈', '布衫'],
  },
  {
    id: 'eq_ruanwei_armor', name: '软猬轻甲', slot: 'armor', tier: '百炼', gearBonus: 120,
    stats: { def: 16, maxHpBonus: 40, stealthMod: 1 },
    summary: '细密金丝与熟皮编就的贴身软甲，可卸利刃暗器。', tags: ['唐门', '画舫', '秦淮', '软甲', '暗器'],
  },
  {
    id: 'eq_moyupe', name: '旧墨玉佩', slot: 'accessory', tier: '凡品', gearBonus: 10,
    stats: { neiliBonus: 4, karmaBonus: 3 },
    summary: '微温旧墨玉佩，常佩可凝神静气、稳住心脉。', tags: ['古墓', '武当', '书局', '玉佩'],
  },
  {
    id: 'eq_sujuan_bracer', name: '素绢护腕', slot: 'accessory', tier: '良品', gearBonus: 35,
    stats: { compBonus: 8, notorietyMod: -2 },
    summary: '内衬熟铁片的素绢护腕，发力时稳固腕脉。', tags: ['锦衣卫', '官差', '江湖', '丐帮', '护腕'],
  },
  {
    id: 'eq_chipped_cleaver', name: '卷刃柴刀', slot: 'weapon', tier: '凡品', gearBonus: 8,
    stats: { weaponType: '刀法', atk: 4, rollMod: 0, traits: ['易损'] },
    summary: '乡野砍柴用的钝口铁刀，刀锋略卷却胜在趁手防身。', tags: ['破庙', '村口', '草莽', '柴刀', '刀'],
  },
  {
    id: 'eq_coarse_tunic', name: '粗布短打', slot: 'armor', tier: '凡品', gearBonus: 8,
    stats: { def: 3, maxHpBonus: 8, stealthMod: 1 },
    summary: '货行脚夫常穿的麻布短褂，不起眼却耐泥耐扯。', tags: ['草莽', '苏州', '杂役', '破庙', '短打'],
  },
  {
    id: 'eq_wuchang_token', name: '无名铁牌', slot: 'accessory', tier: '凡品', gearBonus: 12,
    stats: { compBonus: 4, karmaBonus: 2 },
    summary: '边角磨光的黑铁牌，背面刻着残缺云纹，似有来历。', tags: ['破庙', '铁牌', '草垛', '苏州', '溯源'],
  },
  {
    id: 'eq_leather_cuirass', name: '粗鞣护心皮甲', slot: 'armor', tier: '良品', gearBonus: 55,
    stats: { def: 8, maxHpBonus: 20, stealthMod: 0 },
    summary: '水牛生皮反复鞣制并嵌了护心铜镜的皮甲，最受镖师欢迎。', tags: ['镖局', '皮甲', '苏州', '鬼市', '铁匠'],
  },
  {
    id: 'eq_jade_safety_clasp', name: '青玉平安扣', slot: 'accessory', tier: '良品', gearBonus: 40,
    stats: { karmaBonus: 10, notorietyMod: -4 },
    summary: '质地温润的青玉圆扣，江湖人佩之求个逢凶化吉。', tags: ['苏州', '鬼市', '茶寮', '玉扣', '平安'],
  },
  {
    id: 'eq_bailian_willow_blade', name: '百炼柳叶刀', slot: 'weapon', tier: '百炼', gearBonus: 160,
    stats: { weaponType: '刀法', atk: 19, rollMod: 2, traits: ['利刃', '轻灵'] },
    summary: '刀身修长微弯如柳叶，百炼折花出鞘冷冽轻快。', tags: ['铁匠', '锻兵', '刀', '鬼市', '苏州'],
  },
  {
    id: 'eq_xuantie_heavy_sword', name: '玄铁重剑', slot: 'weapon', tier: '奇珍', gearBonus: 520,
    stats: { weaponType: '剑法', atk: 40, rollMod: 2, traits: ['破甲', '断金'] },
    summary: '通体乌黑无锋却沉重无比的古剑，重剑无锋，大巧不工。', tags: ['玄铁', '铁匠', '华山', '奇珍', '剑'],
  },
  {
    id: 'eq_golden_silk_armor', name: '金丝软甲', slot: 'armor', tier: '奇珍', gearBonus: 420,
    stats: { def: 24, maxHpBonus: 75, stealthMod: 1 },
    summary: '金丝绞银线织就的贴身内甲，水火难侵且轻薄无声。', tags: ['奇珍', '软甲', '鬼市', '青云堡', '山庄'],
  },
  {
    id: 'eq_lengyue_saber', name: '冷月宝刀', slot: 'weapon', tier: '奇珍', gearBonus: 480,
    stats: { weaponType: '刀法', atk: 35, rollMod: 3, traits: ['利刃', '轻灵'] },
    summary: '刀背嵌银弯如冷月，挥劈时寒芒如水银泻地。', tags: ['宝刀', '刀', '奇珍', '名匠', '苏州'],
  },
  {
    id: 'eq_tiancan_robe', name: '天蚕宝衣', slot: 'armor', tier: '奇珍', gearBonus: 460,
    stats: { def: 26, maxHpBonus: 85, stealthMod: 2 },
    summary: '西域冰蚕丝织成的轻软外袍，刀枪难伤且毫不碍身法。', tags: ['宝衣', '奇珍', '大漠', '青云堡'],
  },
];

export const ITEM_SEED = [
  {
    id: 'item_jinchuang', name: '金创伤药', category: 'consumable',
    useMode: 'instant', req: {},
    effects: { attrDelta: { hp: 25, injury: -15 }, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '撕开油纸将金创药末均匀敷上伤口，凉意渗入筋骨，血势顿时止住。',
    effectHint: '止血疗伤，略消内伤', summary: '江湖常备金创散剂，敷之可止血愈伤。', tags: ['疗伤', '受伤', '内伤', '江湖', '药'],
  },
  {
    id: 'item_jiuhua_pill', name: '九花玉露丸', category: 'consumable',
    useMode: 'instant', req: {},
    effects: { attrDelta: { hp: 60, injury: -35, neili: 8 }, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '咽下清香醒神的丸药，一股温润药力化开四肢百骸，沉疴内伤渐消。',
    effectHint: '大补气血，调理沉重内伤', summary: '采集花露配制的名贵丸药，清香醒神、益气疗伤。', tags: ['疗伤', '峨眉', '古墓', '画舫', '重伤'],
  },
  {
    id: 'item_zhuyeqing', name: '竹叶青老酒', category: 'consumable',
    useMode: 'combat_buff', req: {},
    effects: { attrDelta: { hp: 5 }, nextRollBuff: { rollMod: 1, tag: '壮胆' }, unlockArtId: null },
    narrativeCue: '仰首饮尽烈酒，胸臆间一股豪气直冲眉宇，出手更显果决。',
    effectHint: '提神壮胆，赠友结缘', summary: '陈年竹叶青佳酿，酒香清冽，最受酒仙青睐。', tags: ['酒', '洪老七', '破庙', '丐帮', '酒楼', '客栈', '煮酒'],
  },
  {
    id: 'item_osmanthus_cake', name: '桂花糖糕', category: 'consumable',
    useMode: 'instant', req: {},
    effects: { attrDelta: { hp: 10 }, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '咬下一块软糯清甜的桂花糖糕，腹中暖意融融，气力回升几分。',
    effectHint: '微添气力，讨好嗜甜之人', summary: '金陵街市刚出笼的桂花蜜糖糕，软糯清甜。', tags: ['周小棠', '武当', '书局', '金陵', '甜', '糕'],
  },
  {
    id: 'item_dry_rations', name: '干粮', category: 'consumable',
    useMode: 'instant', req: {},
    effects: { attrDelta: { hp: 12 }, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '就着冷水嚼咽炙饼肉干，虽粗糙却颇顶饿，周身乏意渐散。',
    effectHint: '充饥解乏，长途必备', summary: '油纸包好的炙饼肉干，耐放顶饿。', tags: ['赶路', '大漠', '破庙', '江湖', '干粮'],
  },
  {
    id: 'item_sword_copy', name: '坊间剑谱抄本', category: 'manual',
    useMode: 'study', req: { minComp: 5 },
    effects: { attrDelta: { comprehension: 6 }, nextRollBuff: null, unlockArtId: 'qingfeng_jian' },
    narrativeCue: '借灯展卷临摹抄本中的运腕折步要诀，隐约摸清十三式轻灵剑路。',
    effectHint: '研读可悟剑理心得', summary: '书铺收来的残旧剑谱抄本，字迹工整可堪参详。', tags: ['书局', '聚文书局', '君子堂', '武当', '剑谱', '抄本'],
  },
  {
    id: 'item_jiuyin_notes', name: '九阴残页手札', category: 'manual',
    useMode: 'study', req: { minComp: 25, minNeili: 30 },
    effects: { attrDelta: { comprehension: 15, neili: 10 }, nextRollBuff: null, unlockArtId: 'ng_jiuyin_zonggang' },
    narrativeCue: '凝神默诵素绢朱砂梵文音注，忽觉周天脉络隐隐呼应，豁然开朗。',
    effectHint: '参悟九阴真气脉络', summary: '夹在旧书脊里的朱砂梵文素绢残札，字迹古拙。', unique: true, tags: ['九阴', '残卷', '书局', '古墓', '华山', '峨眉'],
  },
  {
    id: 'item_xuantie_scrap', name: '玄铁残料', category: 'curio',
    useMode: 'curio', req: {},
    effects: { attrDelta: {}, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '摩挲沉甸甸的玄铁坯料，须觅老练铁匠方能开炉重铸。',
    effectHint: '重铸淬炼兵刃之奇材', summary: '沉重黝黑的玄铁坯料，寻巧匠可重铸神兵。', tags: ['范铁山', '觉明', '打铁', '少林', '唐门', '秦淮', '画舫'],
  },
  {
    id: 'item_wax_letter', name: '火漆密信', category: 'curio',
    useMode: 'curio', req: {},
    effects: { attrDelta: {}, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '指腹抚过完好无损的圣火火漆印记，此信干系重大，不可轻拆。',
    effectHint: '江湖暗线信物凭证', summary: '火漆封口的密信，印着西域圣火暗纹。', tags: ['明教', '雪夜', '煮酒', '锦衣卫', '密信'],
  },
  {
    id: 'item_bronze_token', name: '青铜令牌', category: 'curio',
    useMode: 'curio', req: {},
    effects: { attrDelta: {}, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '翻看铜牌背面磨亮的门派暗记，关键时刻亮出或许能通融关隘。',
    effectHint: '叩关示信之江湖腰牌', summary: '边角磨亮的旧青铜腰牌，背面刻着门派暗记。', tags: ['锦衣卫', '丐帮', '明教', '江湖', '令牌'],
  },
  {
    id: 'item_jinchuang_yao', name: '金创药', category: 'consumable',
    useMode: 'instant', req: {},
    effects: { attrDelta: { hp: 22, injury: -12 }, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '拆开粗纸药包将药粉按在皮肉伤口上，刺痛过后血珠缓缓凝住。',
    effectHint: '止血收口，缓解皮肉伤痛', summary: '村口药铺配制的寻常金创散，外伤急救颇为灵验。', tags: ['村口', '求医', '破庙', '草莽', '疗伤'],
  },
  {
    id: 'item_poison_caltrops', name: '淬毒铁蒺藜', category: 'consumable',
    useMode: 'combat_buff', req: {},
    effects: { attrDelta: {}, nextRollBuff: { rollMod: 2, tag: '暗器' }, unlockArtId: null },
    narrativeCue: '指间捻起一枚蓝汪汪的三棱铁蒺藜，借夜色或步法斜甩而出扰敌退路。',
    effectHint: '撒地阻敌，下次交手占尽先机', summary: '尖刺淬过麻药的精铁蒺藜，窄巷脱身或抢攻极趁手。', tags: ['鬼市', '暗器', '唐门', '黑市', '苏州'],
  },
  {
    id: 'item_taizu_manual', name: '《残破太祖长拳谱》', category: 'manual',
    useMode: 'study', req: { minComp: 3 },
    effects: { attrDelta: { comprehension: 4 }, nextRollBuff: null, unlockArtId: 'taizu_changquan' },
    narrativeCue: '借着月光翻阅泛黄拳谱图解，依样塌腰出拳，摸清了基础发力架子。',
    effectHint: '习得太祖长拳起手架势', summary: '缺了封皮的线装拳谱，画着简明扎实的太祖长拳架式。', tags: ['草莽', '武馆', '太祖长拳', '鬼市', '入门'],
  },
  {
    id: 'item_rainstorm_needle', name: '暴雨梨花针筒', category: 'consumable',
    useMode: 'combat_buff', req: { minNeili: 30 },
    effects: { attrDelta: {}, nextRollBuff: { rollMod: 3, tag: '暗器' }, unlockArtId: null },
    narrativeCue: '沉腕扣紧银光暗藏的机括筒身，二十七枚细针蓄势待发，骇人心魄。',
    effectHint: '蜀中机括暗器，爆发克敌', summary: '蜀中巧匠遗落的一次性梨花针筒，破空疾射威势惊人。', tags: ['唐门', '鬼市', '暗器', '青云堡', '孔雀山庄'],
  },
  {
    id: 'item_qingyun_order', name: '青云堡密令', category: 'curio',
    useMode: 'curio', req: {},
    effects: { attrDelta: {}, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '摩挲冷硬铁牌上的青云飞檐暗纹，此乃潜入或通融青云堡的关键凭证。',
    effectHint: '青云堡出入暗记信物', summary: '青云堡巡庄护卫所佩冷铁腰令，背面刻着密道暗记。', tags: ['青云堡', '孔雀山庄', '九阴', '残卷', '厂卫'],
  },
  {
    id: 'item_dahuan_pill', name: '大还丹', category: 'consumable',
    useMode: 'instant', req: {},
    effects: { attrDelta: { hp: 120, injury: -60, neili: 25 }, nextRollBuff: null, unlockArtId: null },
    narrativeCue: '吞下龙眼大小的紫红大还丹，丹田骤然暖如春阳，受损经脉迅速滋养复原。',
    effectHint: '起死回生级疗伤大药，大幅补气增力', summary: '少林秘传炼制的珍贵大还丹，可救垂危重伤并益气培元。', tags: ['少林', '奇遇', '重伤', '九阴', '真传'],
  },
];

const KIND_SEEDS = {
  martial: MARTIAL_SEED,
  neigong: NEIGONG_SEED,
  gear: GEAR_SEED,
  item: ITEM_SEED,
};

const LAYER_LABELS = ['一重', '二重', '三重', '四重', '五重', '六重', '七重', '八重', '九重'];

export function normalizeCompendiumName(name) {
  if (typeof name !== 'string') return '';
  return name
    .replace(/[（(]\s*第?\s*[0-9一二三四五六七八九十]+\s*[层重阶]\s*[)）]/g, '')
    .replace(/[《》「」『』【】[\]()（）'"“”‘’\s·・]/g, '')
    .trim();
}

export function findCompendiumEntry(kind, idOrName) {
  const list = KIND_SEEDS[kind];
  if (!list || typeof idOrName !== 'string') return null;
  const raw = idOrName.trim();
  if (!raw) return null;

  const byId = list.find((entry) => entry.id === raw);
  if (byId) return byId;

  const byExactName = list.find((entry) => entry.name === raw);
  if (byExactName) return byExactName;

  const normalized = normalizeCompendiumName(raw);
  if (!normalized) return null;
  return list.find((entry) => normalizeCompendiumName(entry.name) === normalized) || null;
}

export function createCompendiumLookup() {
  return {
    findMartial: (idOrName) => findCompendiumEntry('martial', idOrName),
    findNeigong: (idOrName) => findCompendiumEntry('neigong', idOrName),
    findGear: (idOrName) => findCompendiumEntry('gear', idOrName),
    findItem: (idOrName) => findCompendiumEntry('item', idOrName),
  };
}

function formatLayer(layer) {
  const n = Math.max(1, Math.min(9, Math.round(Number(layer) || 1)));
  return LAYER_LABELS[n - 1];
}

function buildPlayerSummarySection(dossier) {
  const martialArts = Array.isArray(dossier?.martialArts) ? dossier.martialArts : [];
  const learnedNeigong = Array.isArray(dossier?.neigong?.learned) ? dossier.neigong.learned : [];
  const activeNeigongId = dossier?.neigong?.activeId || null;
  const equipment = dossier?.equipment || {};
  const bagGears = Array.isArray(dossier?.bag?.gears) ? dossier.bag.gears : [];
  const bagItems = Array.isArray(dossier?.bag?.items) ? dossier.bag.items : [];

  const hasEquipped = Boolean(equipment.weapon || equipment.armor || equipment.accessory);
  if (
    martialArts.length === 0 &&
    learnedNeigong.length === 0 &&
    !hasEquipped &&
    bagGears.length === 0 &&
    bagItems.length === 0
  ) {
    return '【主角当前行囊与已学摘要】\n当前尚未习得任何武学与内功，空手无装备，行囊未备物件。';
  }

  const lines = ['【主角当前行囊与已学摘要】'];

  if (learnedNeigong.length > 0) {
    const active = learnedNeigong.find((n) => n.id === activeNeigongId) || learnedNeigong[0];
    const others = learnedNeigong.filter((n) => n.id !== active.id);
    const activeStr = `主修内功：${active.name} ${formatLayer(active.layer)}`;
    const otherStr = others.length > 0
      ? `；兼修：${others.map((n) => `${n.name} ${formatLayer(n.layer)}`).join('、')}`
      : '';
    lines.push(`${activeStr}${otherStr}`);
  } else {
    lines.push('内功：尚未习得');
  }

  if (martialArts.length > 0) {
    const artParts = martialArts.map((art) => {
      const m = art.moves || {};
      const moveNames = [
        ...(Array.isArray(m.real) ? m.real : []),
        ...(Array.isArray(m.feint) ? m.feint : []),
        ...(Array.isArray(m.parry) ? m.parry : []),
        ...(Array.isArray(m.rage) ? m.rage : []),
      ]
        .map((mv) => mv?.name)
        .filter(Boolean);
      const moveText = moveNames.length > 0 ? moveNames.join('/') : '起手未全';
      return `${art.name} ${formatLayer(art.layer)}:${moveText}`;
    });
    lines.push(`已学武学：${artParts.join('；')}`);
  } else {
    lines.push('武学：尚未习得');
  }

  const eqText = [
    ['兵刃', equipment.weapon],
    ['护甲', equipment.armor],
    ['饰品', equipment.accessory],
  ]
    .map(([label, eq]) => (eq ? `${label}:${eq.name}(+${eq.gearBonus ?? 0})` : `${label}:空`))
    .join(' | ');
  lines.push(`佩带：${eqText}`);

  const bagParts = [
    ...bagGears.map((g) => `${g.name}(+${g.gearBonus ?? 0})`),
    ...bagItems.map((it) => `${it.name}×${Math.max(1, Number(it.qty) || 1)}`),
  ];
  if (bagParts.length > 0) {
    lines.push(`行囊：${bagParts.join('、')}`);
  }

  return lines.join('\n');
}

function collectContextText({ gameState, playerInput, matchedTriggers }) {
  const parts = [];
  if (gameState?.currentLocation) parts.push(String(gameState.currentLocation));
  if (playerInput) parts.push(String(playerInput));

  const npcsMap = gameState?.npcs && typeof gameState.npcs === 'object' ? gameState.npcs : {};
  const activeNpcs = Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : [];
  for (const npcRef of activeNpcs) {
    if (typeof npcRef === 'string') {
      parts.push(npcRef);
      const npcObj = npcsMap[npcRef];
      if (npcObj && typeof npcObj === 'object') {
        parts.push(npcObj.name || '', npcObj.sect || '', npcObj.role || '', npcObj.description || '', npcObj.summary || '');
      }
    } else if (npcRef && typeof npcRef === 'object') {
      parts.push(npcRef.name || '', npcRef.sect || '', npcRef.role || '', npcRef.description || '', npcRef.summary || '');
    }
  }

  const triggers = Array.isArray(matchedTriggers) ? matchedTriggers : [];
  for (const trig of triggers) {
    if (typeof trig === 'string') {
      parts.push(trig);
    } else if (trig && typeof trig === 'object') {
      parts.push(trig.id || '', trig.name || '', trig.prompt || '');
      if (Array.isArray(trig.conditions?.contains)) parts.push(trig.conditions.contains.join(' '));
      if (trig.conditions?.location) parts.push(String(trig.conditions.location));
    }
  }

  return parts.join(' ').trim();
}

function scoreEntry(entry, text) {
  if (!text) return 0;
  let score = 0;
  if (entry.name && text.includes(entry.name)) score += 10;
  if (entry.sect && text.includes(entry.sect)) score += 4;
  if (entry.weapon && text.includes(entry.weapon)) score += 2;
  if (Array.isArray(entry.tags)) {
    for (const tag of entry.tags) {
      if (tag && text.includes(tag)) score += 3;
    }
  }
  return score;
}

function pickTopEntries(list, text, limit, fallbackIds = []) {
  const scored = list.map((entry, idx) => ({ entry, idx, score: scoreEntry(entry, text) }));
  const matched = scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .slice(0, limit)
    .map((item) => item.entry);

  if (matched.length > 0) return matched;
  return fallbackIds
    .map((id) => list.find((entry) => entry.id === id))
    .filter(Boolean)
    .slice(0, limit);
}

function formatMartialRef(art) {
  const moves = [
    ...(art.moves?.real || []).slice(0, 2),
    ...(art.moves?.rage || []).slice(0, 1),
  ]
    .map((m) => m.name)
    .join('/');
  return `${art.id}|${art.name}(${art.sect}):${moves}`;
}

export function buildCompendiumContextBlock({ gameState, playerInput, matchedTriggers, storyId, story } = {}) {
  const effectiveStoryId = storyId ?? gameState?.storyId;
  if (effectiveStoryId !== 'jiuyin_sandbox' && effectiveStoryId !== 'jiuyin_mortal' && story?.enableDossier !== true) {
    return '';
  }

  const summarySection = buildPlayerSummarySection(gameState?.playerDossier);
  const contextText = collectContextText({ gameState, playerInput, matchedTriggers });

  const martials = pickTopEntries(MARTIAL_SEED, contextText, 4, ['luohan_quan', 'taiji_quan']);
  const neigongs = pickTopEntries(NEIGONG_SEED, contextText, 3, ['ng_qingshan_tuna', 'ng_jiuyin_zonggang']);

  const gearAndItems = [
    ...GEAR_SEED.map((g) => ({ ...g, _kind: 'gear' })),
    ...ITEM_SEED.map((i) => ({ ...i, _kind: 'item' })),
  ];
  const props = pickTopEntries(gearAndItems, contextText, 4, [
    'eq_paper_knife',
    'item_jinchuang',
    'item_sword_copy',
  ]);

  const refLines = ['【当前机缘关联参考典籍】'];
  if (martials.length > 0) {
    refLines.push(`武学：${martials.map(formatMartialRef).join('；')}`);
  }
  if (neigongs.length > 0) {
    refLines.push(`内功：${neigongs.map((n) => `${n.id}|${n.name}(${n.sect})`).join('；')}`);
  }
  if (props.length > 0) {
    const propStr = props
      .map((p) => (p._kind === 'gear' ? `${p.id}|${p.name}(+${p.gearBonus})` : `${p.id}|${p.name}`))
      .join('；');
    refLines.push(`器物：${propStr}`);
  }
  refLines.push('优先选用上述ID；若名录外自创须守明代写实武侠，禁括号层数与出戏词。');

  let refSection = refLines.join('\n');
  if (refSection.length > 350) {
    refSection = `${refSection.slice(0, 347)}...`;
  }

  const full = `${summarySection}\n\n${refSection}`;
  if (full.length <= 420) return full;

  // 若总长略超 420 字，优先精简参考段长度，尽量保留摘要完整性
  const budgetForRef = Math.max(120, 420 - summarySection.length - 2);
  if (refSection.length > budgetForRef) {
    refSection = `${refSection.slice(0, budgetForRef - 3)}...`;
  }
  return `${summarySection}\n\n${refSection}`;
}
