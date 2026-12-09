/**
 * 零依赖同构高动荡沙盒引擎纯函数模块（服务端/前端共享契约）
 */

export const DISPOSITION_LABELS = { friendly: '友善', neutral: '中立', wary: '戒备', hostile: '敌对' };

export const STANCE_CONFIG = {
  cautious: { key: 'cautious', label: '稳妥', rollModifier: 1, chaosDelta: -2, riskNote: '稳扎稳打，收放有度，保底稳妥但上签收益收敛' },
  normal: { key: 'normal', label: '寻常', rollModifier: 0, chaosDelta: 0, riskNote: '依势而行，不偏不倚' },
  reckless: { key: 'reckless', label: '搏命', rollModifier: 2, chaosDelta: 6, riskNote: '搏命强攻，以伤换胜，无论成败必付气血内伤代价', recklessCost: { hpLoss: 8, injuryDelta: 5 } }
};

export const DC_TIER_CONFIG = {
  routine: { key: 'routine', label: '寻常', partialSuccessMin: 6, greatSuccessMin: 9, failureMax: 5 },
  risky: { key: 'risky', label: '险事', partialSuccessMin: 7, greatSuccessMin: 10, failureMax: 6 },
  deadly: { key: 'deadly', label: '绝险', partialSuccessMin: 8, greatSuccessMin: 11, failureMax: 7 }
};

const normalizeStance = (stance) => {
  if (stance === 'desperate') return 'reckless';
  return STANCE_CONFIG[stance] ? stance : 'normal';
};

export const FATE_TIER_META = {
  routine: { key: 'routine', label: '日常', title: '行止如常', summary: '寻常行止，无须问卜定数' },
  great_success: { key: 'great_success', label: '上签', title: '上签·顺水行舟', summary: '天时人和皆顺，顺势可成' },
  partial_success: { key: 'partial_success', label: '中签', title: '中签·险渡暗礁', summary: '事虽可成，然必有所损或生余波' },
  failure: { key: 'failure', label: '下签', title: '下签·折戟惊涛', summary: '势逆招滞，意图落空且必遭反制' }
};

const ACTION_RULES = [
  { actionClass: 'conflict', reason: '涉及交手、冲突或强硬对抗', pattern: /拔刀|出剑|动手|偷袭|强攻|强行|夺路|突围|脱身|闪避|招架|还手|交手|切磋|比武|击杀|刺杀|硬闯|硬撼|单挑|挑战|夺取|抢夺|反击|阻拦|暗器|放毒|格挡|破阵|拼命|搏杀|开火|射击|开枪|砍|劈|刺|砸|御剑|祭出|斗法|破禁|催动(?!.*(?:打坐|吐纳|闭关|调息|炼丹|画符))|硬抗|反打|拍出|掷出|打出|迎击|抵挡|护盾|轰击|祭起|激发(?!.*(?:打坐|吐纳|闭关|调息|聚灵阵|阵眼))/ },
  { actionClass: 'stealth', reason: '涉及潜行、掩藏或暗中试探', pattern: /潜行|潜入|摸黑|跟踪|尾随|偷听|窃听|撬锁|偷窃|躲藏|隐匿|敛息|翻墙|夜探|乔装|易容|下药|迷药|潜伏|骇入|黑入/ },
  { actionClass: 'craft', reason: '涉及练功、疗伤、铸兵或钻研破境', pattern: /练功|吐纳|打坐|运功|习武|站桩|研习|破境|突破|闭关|参悟|强参|研读|残页|残卷|锻造|铸剑|修补|磨刀|配药|治伤|调息|疗伤|包扎|改装|引气|炼丹|画符|布阵|炼器|冲关|筑基|结丹|抹印|采药|温养法器|温养法宝/ },
  { actionClass: 'explore', reason: '涉及险地搜查、解谜或探查线索', pattern: /探索|搜查|搜刮|翻找|入洞|下矿|禁地|密室|机关|陷阱|攀爬|涉水|追踪|拆解|验尸|探查|神识/ },
  { actionClass: 'social', reason: '涉及交涉、盘问、施压或利益博弈', pattern: /威胁|勒索|套话|说服|讨价|讲价|欺瞒|威逼|贿赂|求医|赊账|结交|打听|打探|试探|谈判|质问|盘问|押镖|接单|交易|摆摊|竞拍|竞价/ }
];

const ROUTINE_PATTERN = /闲聊|闲谈|寒暄|问路|买茶|买水|买酒|买干粮|买吃食|买寻常|购置寻常|买日用|赶路|歇脚|喝茶|饮茶|喝水|吃干粮|整理行囊|收拾包袱|休息|睡觉|打盹|散步|看风景/;
const TRAINING_PATTERN = /练功|吐纳|打坐|运功|习武|站桩|研习|调息|引气/;
const DEADLY_INPUT_PATTERN = /宗师|掌门|门主|锦衣卫|厂卫|叛师|叛宗|废功|清理门户|强参|高阶残卷|九阴真经|死战|硬撼|元婴|化神|搜魂|魔道围杀/;
const ROUTINE_INPUT_PATTERN = /打听|打探|套话|讨价|讲价|求医|结交|翻墙|练功|吐纳|打坐|运功|习武|站桩|调息|疗伤|包扎|磨刀|修补|引气|炼丹|画符|采药|摆摊/;
const RISKY_OVERRIDE_PATTERN = /偷袭|暗器|庄院|破境|突破|冲关|抹印|破禁|斗法|禁地|秘境|锻造|铸剑|强参|残卷|残页|威胁|勒索|威逼|欺瞒|贿赂|刺杀|硬闯|夺路|突围|拼命|搏杀/;

const JIUYIN_ORACLE_POOL = [
  { id: 'oracle_cover_treasure', category: 'environment', title: '封皮藏宝', clockTitle: '荒窑藏宝草图', clockCategory: 'opportunity', consequence: '循旧话本封皮夹层抖落的草图寻去，可得荒窑陈酿竹叶青与前辈留银', prompt: '你在灯下翻检或修补旧话本时，脆裂的牛皮纸封皮夹层竟悄然抖落半张泛黄藏宝草图，墨迹标着城外荒窑一处暗窖，悄然引出一条寻宝岔路。' },
  { id: 'oracle_beggar_repay', category: 'third_party', title: '酒仙还债', clockTitle: '丐帮前辈还情', clockCategory: 'opportunity', consequence: '丐帮净衣派前辈依约上门，还清旧酒钱并画下一招听风辨位行功图', prompt: '一名邋遢爱酒的老乞丐拍着腰间葫芦大笑走来，言称昨日在赌坊赢了彩头特来还清旧日酒账，顺手拍开酒封，豪爽传你一招听风辨位的实用口诀。' },
  { id: 'oracle_delayed_grudge', category: 'delayed_hook', title: '名帖邀约·三日之期', spawnsHook: true, hookLabel: '高檐三招之约', hookPrompt: '先前对你的身手另眼相看的那位好手依约递来红漆名帖，邀你今夜在城东高檐拆三招见高下——赢则饮美酒换残页，败亦哈哈一笑结为知交！', prompt: '席间一位性情豪爽的江湖客看穿你步法不凡却不拆穿，只笑眯眯留下一张红漆约战名帖，约好数日后在屋檐试你三招。' },
  { id: 'oracle_rooftop_zither', category: 'environment', title: '瓦上听琴', clockTitle: '君子堂琴音助悟', clockCategory: 'opportunity', consequence: '顺着屋脊飘来的《广陵散》节拍调息半个时辰，内息暗涌自畅、心得有所进益', prompt: '夜风送来隔壁院中君子堂高手的抚琴之声，琴韵铮然起落，竟暗合吐纳行气的节奏，令你心神一澄。' },
  { id: 'oracle_shaolin_biscuit', category: 'third_party', title: '以武换饼', clockTitle: '市井奇人暗助', clockCategory: 'opportunity', consequence: '曾任少林伙房烧火僧的烧饼老汉拍开你肩井滞气，伤势减轻而气血舒泰', prompt: '路边推车卖烧饼的老汉顺手帮你稳住歪斜的货车，掌锋托起百斤重物却连车架灰尘都未震落，暗露深厚少林拳意，临走还笑呵呵拍了拍你肩头。' },
  { id: 'oracle_emei_mistake', category: 'betrayal', title: '错认宗师乌龙', clockTitle: '名门错认乌龙', clockCategory: 'faction', consequence: '峨眉小师妹把正在扫地看铺的你错认成隐世宗师，毕恭毕敬留下金创药与蜜饯传开江湖乌龙名声', prompt: '两名路过的峨眉女弟子见你扫地看铺气定神闲，竟将你错认成隐居市井的前辈宗师，行完大礼硬塞下名门金创药与蜜饯果盒，反倒逼得你哭笑不得地圆住场面。' },
  { id: 'oracle_ghost_market_find', category: 'environment', title: '鬼市捡漏', clockTitle: '玄铁残料待锻', clockCategory: 'opportunity', consequence: '夜集三钱买下的旧铁镇纸经擦拭竟是上好玄铁边角料，交少林还俗铁匠范铁山融剑可升兵刃品阶', prompt: '夜半鬼市灯火昏黄，你花三钱碎银从杂货摊捡来一块沉手生锈的旧铁镇纸，拂去浮灰后竟隐现冷冽星纹，原是难得的上好玄铁残料。' },
  { id: 'oracle_know_it_all_scroll', category: 'delayed_hook', title: '知音赠卷之约', spawnsHook: true, hookLabel: '游方学究送来译注', hookPrompt: '前日与你论武投机的白须老学究果真依约带着手札上门，里面注满各派掌故与《九阴》梵文译音对照，足以令你武学心得大进！', prompt: '一位游方白须老学究和你谈起旧书掌故极为投契，笑着许诺下趟路过便把珍藏的梵文译注抄本送来相赠。' }
];

const GENERIC_ORACLE_POOL = [
  { id: 'oracle_generic_intercept', category: 'third_party', title: '旁路势力半途截胡', clockTitle: '第三方势力合围', clockCategory: 'faction', consequence: '第三方人马趁乱插手，企图抢占先机或封锁退路', prompt: '局外势力闻风而动，悄然卡住要道，企图在双方相持之际坐收渔利。' },
  { id: 'oracle_generic_betrayal', category: 'betrayal', title: '协作者临时变卦', clockTitle: '盟约裂痕扩大', clockCategory: 'faction', consequence: '原本口头应承的中间人撕毁约定，反手索要更高筹码', prompt: '牵涉利益的在场人物临时反悔，开出更苛刻的条件，逼迫主角当场让步。' },
  { id: 'oracle_generic_hook', category: 'delayed_hook', title: '暗处耳目记下破绽', spawnsHook: true, hookLabel: '旧怨循迹寻来', hookPrompt: '先前暗中盯梢的耳目已摸清你的行踪，如今带着增援迎面拦路讨要说法！', prompt: '暗处有耳目盯上了你的破绽并悄然退去，暂未动手，但日后势必引来后续麻烦。' },
  { id: 'oracle_generic_hazard', category: 'environment', title: '地势环境骤生险阻', clockTitle: '险境恶化逼近', clockCategory: 'threat', consequence: '周遭环境骤然恶化，退路收窄且行动受限', prompt: '天时地利骤变，狂风骤雨或险恶地形打乱原有节奏，稍有不慎便会陷于被动。' }
];

const MORTAL_GRASSROOTS_ORACLES = [
  { id: 'oracle_mortal_dojo_challenge', category: 'third_party', title: '武馆踢馆风波', clockTitle: '武馆外门踢馆', clockCategory: 'threat', consequence: '外地拳师上门踢馆折辱街坊武馆，若挺身护馆可得馆主厚谢', prompt: '临街武馆门前锣声急响，几名外乡硬手正踹碎木牌上门踢馆，馆主年迈气喘，街坊弟子连连退让。' },
  { id: 'oracle_mortal_wounded_entrust', category: 'delayed_hook', title: '伤客临终托付', spawnsHook: true, hookLabel: '寄信寻亲之托', hookPrompt: '先前托付你半枚铜牌的伤客同门寻到此处，愿以一门粗浅外功要诀与碎银酬谢你当初义举！', prompt: '暗巷墙根一名胸口染血的走方客死死拽住你衣角，将半枚磨平的铜牌塞入你掌心，恳请你日后代送至城南老茶肆。' },
  { id: 'oracle_mortal_black_market_manual', category: 'environment', title: '市井黑市残谱', clockTitle: '鬼市旧谱争抢', clockCategory: 'opportunity', consequence: '黑市摊角夹在旧账本中的残破拳谱引发几路混混暗盯，抢先识货可得真本', prompt: '晚市收摊前的破布摊上，一本沾满油渍的旧账册页间露出一页墨绘吐纳行气图，旁侧两名地痞也在斜眼打量。' },
  { id: 'oracle_mortal_bailiff_extortion', category: 'betrayal', title: '官差借故盘剥', clockTitle: '县衙皂隶勒索', clockCategory: 'threat', consequence: '巡街皂隶借口路引查验强索茶水钱，不破财便要被扣押盘查', prompt: '两名提着水火棍的县衙皂隶堵住巷口，挑眉上下打量你包袱，冷笑着要查验路引与夹带违禁铁器。' },
  { id: 'oracle_mortal_veteran_escort_tip', category: 'third_party', title: '老镖头随口点拨', clockTitle: '老镖头指点门道', clockCategory: 'opportunity', consequence: '卸甲归田的老镖头见你步履沉实，顺手点破你发力时的两处破绽', prompt: '茶棚角落独酌的独臂老镖头瞥见你起身提气的架势，淡淡开口点出你肩肘虚浮之弊，随手用茶水在桌沿画了三道发力弧线。' }
];

const MORTAL_JIANGHU_ORACLES = [
  { id: 'oracle_mortal_escort_ambush', category: 'third_party', title: '押镖半途劫道', clockTitle: '山道响马劫镖', clockCategory: 'threat', consequence: '绿林响马掐准山坳窄道拉起绊马索，劫货伤人一触即发', prompt: '前方林梢几声响箭破空，十余名蒙面劫匪推倒断木封死官道，亮出雪亮朴刀逼住过往镖车。' },
  { id: 'oracle_mortal_sect_trial', category: 'delayed_hook', title: '门派试炼帖至', spawnsHook: true, hookLabel: '演武台三关试炼', hookPrompt: '各大门派外事执事已摆开木桩与沙袋，邀你赴演武台连过三关，过关即可记名提拔！', prompt: '一名青衣小厮快步送来盖着朱砂印的试炼帖子，言明三日后城西演武场将考校外门好手身手。' },
  { id: 'oracle_mortal_evil_intercept', category: 'betrayal', title: '邪派高手截杀', clockTitle: '血煞门暗桩截杀', clockCategory: 'faction', consequence: '邪派暗桩认出你身上所带物件或门路，已派两名好手在必经路口布网', prompt: '街角卖糖画的驼背汉子忽然收摊冷笑，袖口滑出一截淬蓝短刺，显然早已将你认作眼中钉。' },
  { id: 'oracle_mortal_smith_material', category: 'environment', title: '名匠觅料之邀', clockTitle: '名匠锻兵寻材', clockCategory: 'opportunity', consequence: '隐居炉匠愿以百炼兵刃相酬，只求你替他寻来一块寒潭沉铁或上好牛筋', prompt: '铁匠铺后院炉火正旺，赤膊老匠人擦着汗水叹息手头缺一块合用的寒铁精胚，否则便能开炉打出一柄好剑。' },
  { id: 'oracle_mortal_painted_boat', category: 'environment', title: '画舫夜宴暗流', clockTitle: '秦淮画舫暗交易', clockCategory: 'faction', consequence: '水榭画舫丝竹声下实则在暗中竞价各派密报，稍有风吹草动便引来多方试探', prompt: '灯火通明的秦淮画舫缓缓泊岸，丝竹靡靡之间，几名佩刀护卫悄然封住船桥，舱内正有人压低嗓门清点名录。' }
];

const MORTAL_JIUYIN_ORACLES = [
  { id: 'oracle_mortal_qingyun_rumor', category: 'environment', title: '青云堡残卷风声', clockTitle: '青云堡残卷流言', clockCategory: 'faction', consequence: '江湖传言青云堡暗库现出半部梵文《九阴》残卷，各派高手正连夜赶赴姑苏', prompt: '酒楼邻桌几名佩剑客压低声线议论青云堡密室走水一事，隐约提及半页泛黄梵文秘录不知落入谁手。' },
  { id: 'oracle_mortal_jinyiwei_watch', category: 'third_party', title: '厂卫暗哨盯梢', clockTitle: '北镇抚司暗桩合围', clockCategory: 'threat', consequence: '锦衣卫与东厂番子已盯上你近来的武学动向，随时可能亮牌拿人问话', prompt: '对面瓦檐上一名着青布短衫的汉子虽未佩绣春刀，眼神却如鹰隼般牢牢锁住你的落脚点，指节轻叩腰牌。' },
  { id: 'oracle_mortal_ancient_tomb', category: 'delayed_hook', title: '古墓秘闻重现', spawnsHook: true, hookLabel: '终南石室暗道开启', hookPrompt: '先前提及的那名摸金后人依约送来火折与石室拓图，邀你共探古墓石壁遗刻的奇门步法！', prompt: '一名满身泥灰的老道压低笠帽凑近你身侧，低声道出终南古墓塌出一条未曾被历代掌门封死的石壁通道。' },
  { id: 'oracle_mortal_grandmaster_duel', category: 'delayed_hook', title: '宗师帖下约战', spawnsHook: true, hookLabel: '寒山寺顶宗师论剑', hookPrompt: '那位威震江南的大宗师已立于寒山寺飞檐之上，只待你登阶一战，不论胜负皆指点一式绝学精义！', prompt: '一枚沉甸甸的玄铁剑令无声钉在你案前木柱上，力透三寸木纹，背面仅刻着“三日后子时，寒山寺钟楼一会”。' }
];

const FANREN_QI_ORACLES = [
  { id: 'oracle_fanren_market_slip', category: 'environment', title: '早市残简遗墨', clockTitle: '古修残简待参', clockCategory: 'opportunity', consequence: '青松早市破布摊角淘得的半片残简隐含一门冷僻敛息或配药小诀，耗神识研读可得心得', prompt: '青松坊市早市将散之际，你在杂货老摊的旧木匣底层瞥见半枚焦边青玉简，摊主只当作废石零头，上面却隐约刻着几行古拙行气口诀。' },
  { id: 'oracle_fanren_herb_garden', category: 'third_party', title: '药园托付除虫', clockTitle: '药园灵草收成', clockCategory: 'opportunity', consequence: '照料百药堂外围药圃驱除噬叶虫害后，管事依诺分出两株青叶草与数块下品灵石酬劳', prompt: '外街百药堂的采药女修抱着账册匆匆寻来，言说西坡两亩青叶草遭阴虫啃噬，人手不足，愿出几块下品灵石外加采摘分成请人相助三日。' },
  { id: 'oracle_fanren_escort_errand', category: 'delayed_hook', title: '商队护行暗约', spawnsHook: true, hookLabel: '青松商队回程结账', hookPrompt: '前日相约护送药材往邻镇的老掌柜平安回坊，依约敲响你小院木门，捧着红布包好的灵石与两张神行符登门道谢！', prompt: '常在坊市进货的一名老实散修掌柜压低嗓音邀你三日后顺路同行一趟邻集，路途平缓少有邪修，只求多一双眼睛照应车马。' },
  { id: 'oracle_fanren_alley_meditation', category: 'environment', title: '微弱聚灵潮汐', clockTitle: '坊市地脉微涌', clockCategory: 'opportunity', consequence: '青松小院地底支脉偶生半日温润灵潮，此时闭关吐纳事半功倍且不积丹毒', prompt: '入夜后小院青石缝隙间悄然渗出一缕清凉湿润的天地灵气，院角聚灵阵纹微微亮起，正是安坐吐纳、顺畅引气的难得良机。' },
  { id: 'oracle_fanren_pill_discount', category: 'third_party', title: '老丹师试炉余丹', clockTitle: '丹铺余丹平价售', clockCategory: 'opportunity', consequence: '坊市炼丹老修新开一炉虽火候略欠却无大碍，肯按成本价让给熟面孔散修几粒', prompt: '巷尾丹铺门口刚掀开炉盖飘出微苦药香，老丹师嫌这一炉成色未达上品不愿摆上柜台，见你路过便招手问你要不要以两块下品灵石低价收去几粒。' }
];

const FANREN_FOUNDATION_ORACLES = [
  { id: 'oracle_fanren_auction_tail', category: 'third_party', title: '坊会散场尾随', clockTitle: '散修暗桩尾随', clockCategory: 'threat', consequence: '小拍卖会或大宗交易落幕后，两名图谋不轨的蒙面散修已在坊市外十里荒林暗中盯梢', prompt: '沧溟散市散场时细雨霏霏，你刚收好储物袋步出北门，神识边缘便隐约察觉两道敛去灵压的身影不远不近地缀在官道林梢后。' },
  { id: 'oracle_fanren_blood_mist', category: 'environment', title: '血雾禁地异兆', clockTitle: '血雾禁地将启', clockCategory: 'faction', consequence: '州境血雾禁地外围禁制每甲子一松，各大宗门已开始核验筑基弟子与外援名额', prompt: '茶楼与宗门执事殿同日贴出朱砂告示，言明千里外血雾谷外围瘴气渐薄，下月将放出一批炼气圆满与筑基修士入内采摘百年紫猴花。' },
  { id: 'oracle_fanren_ancient_cave', category: 'delayed_hook', title: '古修洞府残图', spawnsHook: true, hookLabel: '荒山古修石门现世', hookPrompt: '先前凑齐两半残图的那名散修道友依约传音而来，荒山瀑布后的古修石门今夜灵潮退去，正可联手破禁探入！', prompt: '一名衣袍破损的中年散修在酒肆角落悄悄摊开半张兽皮阵图，言称其前辈曾于某处无名荒山见过半掩的古修洞府石门，独力难破禁制，有意寻稳重道友合伙一探。' },
  { id: 'oracle_fanren_imprint_leak', category: 'betrayal', title: '残印招引故主', clockTitle: '旧主同门寻迹', clockCategory: 'threat', consequence: '未彻底抹净的原主神识残印在灵力激荡时微弱回响，引来其生前所属小宗执事循迹查访', prompt: '坊市巡查阵盘闪过一丝微不可察的暗红波纹，茶楼耳目悄声提醒你，近几日有两名外州修士正持着寻魂罗盘挨家打听一件失落法器的下落。' },
  { id: 'oracle_fanren_demon_spy', category: 'third_party', title: '魔道暗桩试探', clockTitle: '玄阴宗暗桩渗透', clockCategory: 'faction', consequence: '北境魔宗暗桩伪装成游方货郎套取正道宗门布防与灵脉矿区动向', prompt: '茶棚隔壁一名自称贩卖寒铁的瘦削修士看似闲聊，话里话外却不断打听青霜谷与百药堂近期抽调筑基战力的去向，指尖隐有阴寒灵力流转。' }
];

const FANREN_CORE_ORACLES = [
  { id: 'oracle_fanren_nascent_ruin', category: 'delayed_hook', title: '元婴遗府现世风声', spawnsHook: true, hookLabel: '沧溟海眼古禁开启', hookPrompt: '沧溟拍卖行客卿传音相告：那处传闻坐化过元婴老怪的海外古修遗府外阵已裂，几大宗门结丹长老正陆续驾遁光赶赴海眼！', prompt: '高阶坊市暗市突发异动，一截刻有古篆“玄清”字样的破损玉符被人以天价竞走，各方结丹修士暗中传闻那是某座元婴遗府的开启信物。' },
  { id: 'oracle_fanren_demon_invasion', category: 'environment', title: '北境魔道大举南侵', clockTitle: '北境魔潮逼近', clockCategory: 'threat', consequence: '玄阴宗联手魔道大军越过界山，沿线坊市戒严、战时灵丹与高阶符箓价格骤涨', prompt: '天际一道百里传讯赤虹划破云层，各大正道宗门齐鸣护山钟鼓，北境魔道前锋已破开三座边陲灵矿，凡结丹战力皆在征召或观望之列。' },
  { id: 'oracle_fanren_sect_purge', category: 'betrayal', title: '执法堂锁魂清账', clockTitle: '宗门执法队合围', clockCategory: 'threat', consequence: '宗门长老或仇家结丹修士联手祭出困杀阵盘，封锁退路讨要昔年因果', prompt: '数道凌厉遁光忽然在数十里外云端停驻，隐隐构成合围之势，对方未急于现身，却已悄然抛下几面封锁虚空的阵旗。' },
  { id: 'oracle_fanren_ancient_teleport', category: 'delayed_hook', title: '上古跨州传送阵线索', spawnsHook: true, hookLabel: '地底古传送阵修复', hookPrompt: '精通阵法的沧溟老友传讯称已凑齐修复跨州古传送阵所需的最后几枚高阶妖丹，只待你携足灵石前去一同开启远行之路！', prompt: '一份泛黄的古阵拓本在结丹小圈层悄悄流传，上面标注的荒废地宫深处似乎残存着一座通往中州富庶灵脉的上古传送阵基座。' }
];

const XIANXIA_CRAFT_ROLL_RULES = [
  { key: 'alchemy', name: '丹道', pattern: /炼丹|开炉|丹炉|配药|丹药|药草|灵草|提纯|凝露|回气散|黄龙丹|聚灵丹|清灵|炼制.*丹|熬药/ },
  { key: 'forging', name: '器道', pattern: /炼器|锻造|铸剑|磨刀|修补法器|祭炼|法器|器胚|淬火|抹印|重铸|玄铁|炼制.*剑|炼制.*器/ },
  { key: 'talisman', name: '符箓', pattern: /画符|制符|符箓|灵纸|朱砂|灵纹|护盾符|神行符|火弹符|破禁符|敛息符|传音符|符宝/ },
  { key: 'formation', name: '阵法', pattern: /布阵|破阵|阵法|阵盘|阵旗|禁制|聚灵阵|阵纹|护院阵|困阵|推演.*阵/ }
];

function evaluateXianxiaCraftModifier(playerInput, gameState, story) {
  const isXianxia = story?.genre === 'xianxia'
    || story?.id === 'fanren_xiuxian'
    || gameState?.storyId === 'fanren_xiuxian'
    || gameState?.genre === 'xianxia';
  const crafts = gameState?.playerDossier?.crafts;
  if (!isXianxia && (!crafts || typeof crafts !== 'object')) return null;
  const text = String(playerInput || '');
  const matched = XIANXIA_CRAFT_ROLL_RULES.find((r) => r.pattern.test(text));
  if (!matched) return null;
  const val = clamp(Math.round(Number(crafts?.[matched.key] ?? 0) || 0), 0, 300);
  if (val >= 100) return { key: matched.key, label: `${matched.name}精通`, value: 2 };
  if (val >= 15) return { key: matched.key, label: `${matched.name}入门`, value: 1 };
  return null;
}

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

const NPC_TIER_DEF_FALLBACK = { mortal: 3, novice: 8, adept: 16, master: 28, grandmaster: 42 };

/** 估算当前在场对抗目标（或按主角修为估算的基准目标）的护体防御值。 */
export function resolveActiveTargetDefense(gameState) {
  const activeIds = Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : [];
  const npcs = gameState?.npcs || {};
  const presentNpcs = activeIds.map((id) => npcs[id]).filter((npc) => npc && typeof npc === 'object');
  if (presentNpcs.length > 0) {
    const target = presentNpcs.find((npc) => npc.disposition === 'hostile' || npc.disposition === 'wary') || presentNpcs[0];
    const baseDef = NPC_TIER_DEF_FALLBACK[target.tier] ?? 8;
    const weaponDef = Number(target?.equipped?.weapon?.stats?.def || 0);
    const armorDef = Number(target?.equipped?.armor?.stats?.def || 0);
    return baseDef + (Number.isFinite(weaponDef) ? weaponDef : 0) + (Number.isFinite(armorDef) ? armorDef : 0);
  }
  const neili = Number(gameState?.playerAttributes?.neili ?? 0);
  return neili >= 200 ? 26 : neili >= 80 ? 15 : 7;
}

/** 判定玩家输入所属行动类型，日常非对抗行为豁免掷骰。 */
export function classifyAction(playerInput, gameState) {
  const text = typeof playerInput === 'string' ? playerInput.trim() : '';
  if (!text) return { actionClass: 'routine', requiresRoll: false, isTraining: false, reason: '空输入按日常静默处理' };
  for (const rule of ACTION_RULES) {
    if (rule.pattern.test(text)) {
      const isTraining = rule.actionClass === 'craft'
        && TRAINING_PATTERN.test(text)
        && !/锻造|铸剑|磨刀|修补|配药|治伤|疗伤|包扎|改装|炼丹|画符|炼器|布阵|抹印|采药|冲关|筑基|结丹/.test(text);
      return { actionClass: rule.actionClass, requiresRoll: true, isTraining, reason: rule.reason };
    }
  }
  if (ROUTINE_PATTERN.test(text)) {
    return { actionClass: 'routine', requiresRoll: false, isTraining: false, reason: '日常行止、问路购杂或饮茶歇脚，无须掷骰' };
  }
  const hasHostilePresent = Array.isArray(gameState?.activeNpcs) && gameState.activeNpcs.some((id) => {
    const disp = gameState?.npcs?.[id]?.disposition;
    return disp === 'hostile' || disp === 'wary';
  });
  if (hasHostilePresent && text.length >= 6) {
    return { actionClass: 'social', requiresRoll: true, isTraining: false, reason: '戒备或敌对人物在场，言语举止牵动局势' };
  }
  return { actionClass: 'routine', requiresRoll: false, isTraining: false, reason: '寻常叙事推进，无须掷骰' };
}

function classifyDifficultyTier(actionClass, playerInput, gameState) {
  const text = String(playerInput || '');
  const attrs = gameState?.playerAttributes || {};
  const neili = Number(attrs.neili ?? 0);
  const rep = Number(attrs.reputation ?? 0);
  const injury = Number(attrs.injury ?? 0);
  const hp = Number(attrs.hp ?? 100);
  const activeIds = Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : [];
  const hasHostileMaster = activeIds.some((id) => {
    const npc = gameState?.npcs?.[id];
    return npc && (npc.tier === 'master' || npc.tier === 'grandmaster') && (npc.disposition === 'hostile' || npc.disposition === 'wary');
  });
  const hasHostileNpc = activeIds.some((id) => gameState?.npcs?.[id]?.disposition === 'hostile');

  if (
    DEADLY_INPUT_PATTERN.test(text)
    || (injury >= 60 && (actionClass === 'conflict' || /突围|脱身/.test(text)))
    || (hp <= 25 && actionClass === 'conflict')
    || (hasHostileMaster && (actionClass === 'conflict' || actionClass === 'stealth'))
    || (neili < 15 && rep <= 10 && /硬闯|挑战|刺杀|强夺|单挑|围攻/.test(text))
  ) {
    return 'deadly';
  }

  if (!RISKY_OVERRIDE_PATTERN.test(text)) {
    if (actionClass === 'craft' && ROUTINE_INPUT_PATTERN.test(text) && !/冲关|筑基|结丹|抹印|布阵/.test(text)) return 'routine';
    if (actionClass === 'social' && !hasHostileNpc && /打听|打探|套话|讨价|讲价|求医|结交|赊账|交易|摆摊/.test(text)) return 'routine';
    if (actionClass === 'stealth' && /翻墙/.test(text) && !/夜探|潜入|偷窃|窃听|下药|迷药|撬锁/.test(text)) return 'routine';
  }
  return 'risky';
}

function evaluateAttributeModifier(actionClass, gameState, story) {
  const attrs = gameState?.playerAttributes || {};
  let mod = 0;
  if (['neili', 'comprehension', 'gear', 'reputation', 'karma'].some((k) => k in attrs)) {
    const neili = Number(attrs.neili ?? 0);
    const comp = Number(attrs.comprehension ?? 0);
    const gear = Number(attrs.gear ?? 0);
    const rep = Number(attrs.reputation ?? 0);
    const karma = Number(attrs.karma ?? 50);
    if (actionClass === 'conflict') mod = (neili >= 120 || gear >= 120) ? 2 : (neili >= 45 || gear >= 60 || comp >= 50) ? 1 : 0;
    else if (actionClass === 'stealth') mod = (comp >= 80 || karma >= 75) ? 2 : (comp >= 35 || karma >= 60) ? 1 : 0;
    else if (actionClass === 'social') mod = rep >= 180 ? 2 : (rep >= 50 || karma >= 65) ? 1 : 0;
    else if (actionClass === 'craft') mod = (comp >= 100 || neili >= 100) ? 2 : (comp >= 30 || neili >= 30) ? 1 : 0;
    else mod = (karma >= 80 || comp >= 80) ? 2 : (karma >= 60 || comp >= 30) ? 1 : 0;
  } else {
    const defs = Array.isArray(story?.globalAttributes) ? story.globalAttributes : [];
    const ratios = defs.filter((d) => d?.key && d.key !== 'injury' && typeof attrs[d.key] === 'number')
      .map((d) => attrs[d.key] / Math.max(1, Number(d.max ?? 100)));
    if (ratios.length > 0) {
      const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
      mod = avg >= 0.75 ? 2 : avg >= 0.5 ? 1 : 0;
    }
  }
  return Math.max(0, mod);
}

function collectBuffModifiers(actionClass, buffList, breakdown) {
  const consumedBuffIds = [];
  buffList.forEach((buff) => {
    if (!buff || typeof buff !== 'object' || buff.consumed) return;
    if (buff.uses != null && Number(buff.uses) <= 0) return;
    const matchesAction = buff.actionClass === actionClass
      || buff.actionClass === 'all'
      || buff.scope === actionClass
      || buff.scope === 'all'
      || (Array.isArray(buff.actionClasses) && buff.actionClasses.includes(actionClass));
    if (!matchesAction) return;
    const val = Math.trunc(Number(buff.rollMod ?? buff.modifier ?? buff.value ?? 0));
    if (val === 0) return;
    breakdown.push({ label: buff.label || buff.name || '临阵增益', value: val });
    if (buff.id) consumedBuffIds.push(buff.id);
  });
  return consumedBuffIds;
}

/** 执行 2d6 + 封顶修正 [-4, +4] 天命裁决。 */
export function resolveFateRoll({ playerInput, gameState, story, stance = 'normal', derivedStats, activeBuffs, rng = Math.random }) {
  const normalizedStance = normalizeStance(stance);
  const classification = classifyAction(playerInput, gameState);
  if (!classification.requiresRoll) {
    const m = FATE_TIER_META.routine;
    return {
      requiresRoll: false,
      actionClass: classification.actionClass,
      isTraining: false,
      reason: classification.reason,
      stance: normalizedStance,
      dcTier: 'routine',
      dc: DC_TIER_CONFIG.routine.partialSuccessMin,
      d1: null,
      d2: null,
      rawRoll: null,
      crit: false,
      fumble: false,
      modifier: 0,
      total: null,
      modifierBreakdown: [],
      consumedBuffIds: [],
      guaranteedGain: null,
      recklessCost: null,
      tier: 'routine',
      tierLabel: m.label,
      title: m.title,
      summary: m.summary,
      penaltyHint: '',
      gearCombatNote: '',
      recklessPressure: false
    };
  }

  const dcTier = classifyDifficultyTier(classification.actionClass, playerInput, gameState);
  const dcMeta = DC_TIER_CONFIG[dcTier];
  const rollDie = () => clamp(Math.floor(rng() * 6) + 1, 1, 6);
  const d1 = rollDie();
  const d2 = rollDie();
  const rawRoll = d1 + d2;
  const breakdown = [];
  const attrMod = evaluateAttributeModifier(classification.actionClass, gameState, story);
  if (attrMod !== 0) breakdown.push({ label: '功底态势', value: attrMod });

  const effDerived = derivedStats || gameState?.derivedStats || {};
  let gearAdvMod = 0;
  let gearCombatNote = '';
  if (classification.actionClass === 'conflict') {
    const combatMod = clamp(Math.trunc(Number(effDerived.combatRollMod ?? 0)), -2, 2);
    const totalAtk = Number(effDerived.totalAtk || 0);
    const armorPiercing = Number(effDerived.traitBonuses?.armorPiercing || 0);
    const effectiveAtk = totalAtk + armorPiercing;
    const totalDef = Math.max(0, Number(effDerived.totalDef || 0));
    let gearAdvLabel = '';
    if (effectiveAtk > 0) {
      const targetDef = resolveActiveTargetDefense(gameState);
      const diff = effectiveAtk - targetDef;
      if (diff >= 6) {
        gearAdvMod = 2;
        gearAdvLabel = '法器锋锐压制';
      } else if (diff >= 1 || (effectiveAtk >= 4 && targetDef <= 8)) {
        gearAdvMod = 1;
        gearAdvLabel = '器物攻伐占优';
      } else if (diff <= -12) {
        gearAdvMod = -1;
        gearAdvLabel = '器物难破护体';
      }
      gearCombatNote = `攻伐${effectiveAtk} vs 目标护体${targetDef}（${gearAdvMod > 0 ? `器物占优+${gearAdvMod}` : gearAdvMod < 0 ? '破防吃力' : '势均力敌'}），护体${totalDef}可减免斗法损血`;
    } else if (totalDef > 0) {
      const targetDef = resolveActiveTargetDefense(gameState);
      gearCombatNote = `攻伐0 vs 目标护体${targetDef}（势均力敌），护体${totalDef}可减免斗法损血`;
    }
    const combinedCombatMod = clamp(combatMod + gearAdvMod, -2, 3);
    if (combatMod !== 0) breakdown.push({ label: '兵刃态势', value: combatMod });
    const appliedGearAdv = combinedCombatMod - combatMod;
    if (appliedGearAdv !== 0) breakdown.push({ label: gearAdvLabel || '器物攻伐占优', value: appliedGearAdv });
  } else if (classification.actionClass === 'stealth') {
    const rawStealth = Math.trunc(Number(effDerived.stealthRollMod ?? 0)) + Math.trunc(Number(effDerived.traitBonuses?.stealthBonus ?? 0));
    const stealthMod = clamp(rawStealth, -2, 2);
    if (stealthMod !== 0) breakdown.push({ label: '潜踪身法', value: stealthMod });
  } else if (classification.actionClass === 'craft') {
    const craftMod = evaluateXianxiaCraftModifier(playerInput, gameState, story);
    if (craftMod && craftMod.value !== 0) breakdown.push({ label: craftMod.label, value: craftMod.value });
  }

  const effBuffs = Array.isArray(activeBuffs) ? activeBuffs : (Array.isArray(gameState?.activeBuffs) ? gameState.activeBuffs : []);
  const consumedBuffIds = collectBuffModifiers(classification.actionClass, effBuffs, breakdown);

  const attrs = gameState?.playerAttributes || {};
  const injury = Number(attrs.injury ?? 0);
  if (injury >= 60) breakdown.push({ label: '重创内伤', value: -2 });
  else if (injury >= 30) breakdown.push({ label: '内伤牵掣', value: -1 });

  const hpDefMax = Array.isArray(story?.globalAttributes) ? (story.globalAttributes.find((a) => a.key === 'hp')?.max ?? 100) : 100;
  const maxHp = Number(gameState?.playerAttributeMax?.hp ?? hpDefMax);
  const effectiveMaxHp = maxHp + Math.max(0, Number(effDerived.maxHpBonus || 0));
  if (Number(attrs.hp ?? effectiveMaxHp) <= Math.max(20, Math.round(effectiveMaxHp * 0.25))) breakdown.push({ label: '气血垂危', value: -1 });

  const stanceMod = STANCE_CONFIG[normalizedStance].rollModifier;
  if (stanceMod !== 0) breakdown.push({ label: `行事·${STANCE_CONFIG[normalizedStance].label}`, value: stanceMod });
  if (Number(gameState?.chaosLevel ?? 20) >= 70) breakdown.push({ label: '动荡压迫', value: -1 });

  const maxMod = gearAdvMod > 0 ? 5 : 4;
  const modifier = clamp(breakdown.reduce((sum, item) => sum + item.value, 0), -4, maxMod);
  const total = rawRoll + modifier;
  const recklessPressure = (classification.actionClass === 'conflict' || classification.actionClass === 'social')
    && Number(attrs.neili ?? 0) <= 15 && Number(attrs.reputation ?? 0) <= 10
    && (normalizedStance === 'reckless' || /硬闯|挑战|宗师|门主|掌门|刺杀|强夺|单挑|锦衣卫|围攻/.test(String(playerInput || '')));

  const crit = rawRoll === 12;
  const fumble = rawRoll === 2;
  const tier = crit
    ? 'great_success'
    : fumble
      ? 'failure'
      : total >= dcMeta.greatSuccessMin
        ? 'great_success'
        : total <= dcMeta.failureMax
          ? 'failure'
          : 'partial_success';

  const guaranteedGain = (crit || fumble)
    ? { comprehension: 2 }
    : tier === 'failure'
      ? { comprehension: 1, gritBonus: 1 }
      : null;

  const recklessCost = normalizedStance === 'reckless' ? { ...STANCE_CONFIG.reckless.recklessCost } : null;
  const meta = FATE_TIER_META[tier];
  let summary = meta.summary;
  if (classification.isTraining) {
    summary = tier === 'great_success'
      ? '练功必得基础进度，此番上签更触发顿悟破层，内息心得进境斐然。'
      : '练功必得基础进度，上签触发顿悟破层，下签仅耗精力且进境偏缓，绝不空转伤及根本。';
  } else if (crit) {
    summary = '裸骰十二天成一掷！顺势破局更生豁然顿悟。';
  } else if (fumble) {
    summary = '裸骰二点大拙见真章！虽遭反制受挫，生死之际却识破自身破绽。';
  } else if (normalizedStance === 'reckless' && tier === 'great_success') {
    summary = '搏命强攻掷得上签，触发反杀暴击加成，以小伤搏得压制胜势！';
  }

  let penaltyHint = '';
  if (classification.isTraining) {
    penaltyHint = tier === 'failure'
      ? '练功下签仅耗些许气力、进境偏缓，仍保底微涨根基，绝不空转伤及根本。'
      : tier === 'partial_success'
        ? '练功中签稳步积累基础进度，仅微耗精力气血。'
        : '';
  } else {
    penaltyHint = tier === 'failure'
      ? (recklessPressure ? '根基浅薄而强撼险局，此番折戟必遭重创或引动强敌反制。' : '此番失手受挫，必损气血、失财物或招致局势恶化。')
      : tier === 'partial_success'
        ? (recklessPressure ? '虽勉强涉险得手，但根基不足已露破绽，须防后患或内伤损耗。' : '事虽可成，然必付气血耗损、兵刃磨损或暗流推进之代价。')
        : (recklessPressure ? '侥幸抢得先机，然名微力浅，暗处已有人盯上你的动向。' : '');
    if (recklessCost) {
      const costPrefix = `搏命必付气血 -${recklessCost.hpLoss}、内伤 +${recklessCost.injuryDelta}`;
      penaltyHint = penaltyHint ? `${costPrefix}；${penaltyHint}` : (tier === 'great_success' ? `${costPrefix}，换得上签反杀暴击！` : costPrefix);
    }
  }

  return {
    requiresRoll: true,
    actionClass: classification.actionClass,
    isTraining: classification.isTraining,
    reason: classification.reason,
    stance: normalizedStance,
    dcTier,
    dc: dcMeta.partialSuccessMin,
    d1,
    d2,
    rawRoll,
    crit,
    fumble,
    modifier,
    total,
    modifierBreakdown: breakdown,
    consumedBuffIds,
    guaranteedGain,
    recklessCost,
    tier,
    tierLabel: meta.label,
    title: meta.title,
    summary,
    penaltyHint,
    gearCombatNote,
    recklessPressure
  };
}

/** 评估江湖变数神谕、滞后因果队列（pendingHooks）与动荡度更新。 */
export function evaluateChaosOracle({ gameState, storyId, story, fateResult, stance, neili, jiuyinPages, notoriety, abodeContext, rng = Math.random }) {
  const effectiveStance = normalizeStance(stance ?? fateResult?.stance ?? 'normal');
  const nextTurnCount = (Number.isFinite(gameState?.turnCount) ? gameState.turnCount : 0) + 1;
  const prevChaos = clamp(Number.isFinite(gameState?.chaosLevel) ? gameState.chaosLevel : 20, 10, 100);
  const prevCooldown = Math.max(0, Number.isFinite(gameState?.chaosCooldown) ? gameState.chaosCooldown : 0);
  const prevHooks = Array.isArray(gameState?.pendingHooks) ? gameState.pendingHooks : [];

  const effStoryId = storyId || story?.id || gameState?.storyId;
  const isXianxia = effStoryId === 'fanren_xiuxian' || story?.genre === 'xianxia' || gameState?.genre === 'xianxia';
  const effNeili = Number(neili ?? gameState?.playerAttributes?.neili ?? 0);
  const isEarlyQiSlowBurn = isXianxia && effNeili < 80 && nextTurnCount <= 10;

  const tierDelta = fateResult?.tier === 'failure' ? 6 : fateResult?.tier === 'partial_success' ? 2 : fateResult?.tier === 'great_success' ? -3 : -1;
  const rawDelta = STANCE_CONFIG[effectiveStance].chaosDelta + tierDelta;
  const adjustedDelta = (isEarlyQiSlowBurn && rawDelta > 0) ? Math.ceil(rawDelta * 0.5) : rawDelta;
  const nextChaosLevel = clamp(prevChaos + adjustedDelta, 10, isEarlyQiSlowBurn ? Math.max(prevChaos, 55) : 100);

  const chaosWorld = isXianxia
    ? ((gameState?.chaosWorld && typeof gameState.chaosWorld === 'object')
      ? gameState.chaosWorld
      : (abodeContext?.chaosWorld && typeof abodeContext.chaosWorld === 'object' ? abodeContext.chaosWorld : null))
    : null;
  const existingOutsideThreat = isXianxia ? (chaosWorld?.pendingOutsideThreat || gameState?.pendingOutsideThreat || null) : null;

  if (isXianxia && abodeContext && !abodeContext.isAtAbode && existingOutsideThreat) {
    if (chaosWorld) chaosWorld.pendingOutsideThreat = null;
    const triggeredOracle = { ...existingOutsideThreat };
    return {
      nextChaosLevel,
      nextCooldown: Math.max(1, prevCooldown > 0 ? prevCooldown - 1 : 1),
      triggeredOracle,
      spawnedHook: null,
      nextPendingHooks: prevHooks.slice(0, 3),
      intercepted: false,
      consumedOutsideThreat: true,
      pendingOutsideThreat: null,
      oraclePromptText: `【离院旧患触发·${triggeredOracle.title || '门外暗流'}】：${triggeredOracle.prompt || '先前被洞府禁制拦在门外的暗流，趁你离院外出之际骤然找上门来。'}`
    };
  }

  const dueIdx = prevHooks.findIndex((h) => Number(h?.triggerAtTurn) <= nextTurnCount);
  if (dueIdx !== -1) {
    const dueHook = prevHooks[dueIdx];
    const triggeredOracle = { id: dueHook.id || `hook_${nextTurnCount}`, category: 'delayed_hook', title: dueHook.label || '旧账兑现', prompt: dueHook.prompt || '先前埋下的因果如今骤然找上门来。', source: dueHook.source || 'pending_hook' };
    return { nextChaosLevel, nextCooldown: Math.max(1, prevCooldown > 0 ? prevCooldown - 1 : 1), triggeredOracle, spawnedHook: null, nextPendingHooks: prevHooks.filter((_, i) => i !== dueIdx).slice(0, 3), oraclePromptText: `【滞后因果兑现·${triggeredOracle.title}】：${triggeredOracle.prompt}` };
  }

  if (prevCooldown > 0 || fateResult?.requiresRoll === false) {
    return { nextChaosLevel, nextCooldown: Math.max(0, prevCooldown - 1), triggeredOracle: null, spawnedHook: null, nextPendingHooks: prevHooks.slice(0, 3), oraclePromptText: '' };
  }

  const threshold = isEarlyQiSlowBurn
    ? (8 + Math.floor(prevChaos * 0.3) + (fateResult?.tier === 'failure' ? 15 : 0)) / 100
    : (15 + Math.floor(prevChaos * 0.45) + (fateResult?.tier === 'failure' ? 25 : 0)) / 100;
  if (rng() >= threshold) {
    return { nextChaosLevel, nextCooldown: 0, triggeredOracle: null, spawnedHook: null, nextPendingHooks: prevHooks.slice(0, 3), oraclePromptText: '' };
  }

  const effPages = Number(jiuyinPages ?? gameState?.playerAttributes?.jiuyin_pages ?? 0);
  const effNotoriety = Number(notoriety ?? gameState?.playerAttributes?.notoriety ?? 0);
  let pool = GENERIC_ORACLE_POOL;
  let oracleTier = 'generic';
  if (isXianxia) {
    if (effNeili >= 200) {
      pool = FANREN_CORE_ORACLES;
      oracleTier = 'core_formation';
    } else if (effNeili >= 80) {
      pool = FANREN_FOUNDATION_ORACLES;
      oracleTier = 'foundation';
    } else {
      pool = FANREN_QI_ORACLES;
      oracleTier = 'qi_refining';
    }
  } else if (effStoryId === 'jiuyin_sandbox') {
    pool = JIUYIN_ORACLE_POOL;
    oracleTier = 'sandbox';
  } else if (effStoryId === 'jiuyin_mortal') {
    if (effNeili >= 80 || effPages >= 1 || effNotoriety >= 45) {
      pool = MORTAL_JIUYIN_ORACLES;
      oracleTier = 'jiuyin';
    } else if (effNeili >= 25) {
      pool = MORTAL_JIANGHU_ORACLES;
      oracleTier = 'jianghu';
    } else {
      pool = MORTAL_GRASSROOTS_ORACLES;
      oracleTier = 'grassroots';
    }
  }

  const picked = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  const nextCooldown = isEarlyQiSlowBurn ? (2 + Math.floor(rng() * 2)) : (1 + Math.floor(rng() * 2));

  if (
    isXianxia
    && abodeContext?.isAtAbode
    && (abodeContext.hasConceal || Number(abodeContext.effectiveTier || 0) >= 2)
    && oracleTier !== 'core_formation'
    && (picked.category === 'third_party' || picked.clockCategory === 'threat')
  ) {
    const nextPendingOutsideThreat = existingOutsideThreat || { ...picked };
    if (chaosWorld && !chaosWorld.pendingOutsideThreat) {
      chaosWorld.pendingOutsideThreat = nextPendingOutsideThreat;
    }
    const abodeLabel = abodeContext.abodeName || '小院';
    const interceptedOracle = {
      id: 'oracle_abode_intercepted',
      category: 'environment',
      intercepted: true,
      title: '护院阵禁微颤',
      prompt: `阵外似有陌生神识掠过试探，却被${abodeLabel}阵法与坊市巡防拦在门外，片刻后悄然退去。`,
      blockedOracleId: picked.id,
      blockedOracleTitle: picked.title
    };
    return {
      nextChaosLevel,
      nextCooldown,
      oracleTier,
      triggeredOracle: interceptedOracle,
      spawnedHook: null,
      nextPendingHooks: prevHooks.slice(0, 3),
      intercepted: true,
      pendingOutsideThreat: nextPendingOutsideThreat,
      oraclePromptText: `【洞府禁制拦截·${interceptedOracle.title}】：${interceptedOracle.prompt}`
    };
  }

  let spawnedHook = null;
  let nextPendingHooks = prevHooks.slice(0, 3);
  if (picked.spawnsHook && nextPendingHooks.length < 3) {
    spawnedHook = { id: `hook_${nextTurnCount}_${Math.floor(rng() * 1000)}`, label: picked.hookLabel || picked.title, triggerAtTurn: nextTurnCount + 2 + Math.floor(rng() * 3), source: picked.id, prompt: picked.hookPrompt || picked.prompt };
    nextPendingHooks = [...nextPendingHooks, spawnedHook].slice(0, 3);
  }
  const oraclePrefix = isXianxia ? '修真变数神谕' : '江湖变数神谕';
  return { nextChaosLevel, nextCooldown, oracleTier, triggeredOracle: { ...picked }, spawnedHook, nextPendingHooks, oraclePromptText: `【${oraclePrefix}·${picked.title}】：${picked.prompt}` };
}

/** 推进、合并并引爆江湖暗流时钟（活跃上限 3 条，格数为 4 或 6）。 */
export function advanceWorldClocks({ gameState, fateResult, oracleResult, directorClockUpdates, turnCount }) {
  const safeTurn = Number.isFinite(turnCount) ? turnCount : (Number(gameState?.turnCount ?? 0) + 1);
  const validCategories = new Set(['threat', 'faction', 'injury', 'opportunity']);
  const clocks = (Array.isArray(gameState?.worldClocks) ? gameState.worldClocks : []).map((c) => {
    const rawSeg = Number(c?.segments);
    const segments = Number.isFinite(rawSeg) && rawSeg >= 2 ? clamp(Math.round(rawSeg), 2, 12) : 4;
    return { ...c, category: validCategories.has(c?.category) ? c.category : 'threat', segments, progress: clamp(Number(c?.progress ?? 0), 0, segments), status: ['active', 'triggered', 'resolved'].includes(c?.status) ? c.status : 'active' };
  });

  const findUrgentActive = (cats) => clocks.filter((c) => c.status === 'active' && (!cats || cats.includes(c.category))).sort((a, b) => (b.progress / b.segments) - (a.progress / a.segments))[0];
  const addOrAdvanceClock = (spec) => {
    const cat = validCategories.has(spec.category) ? spec.category : 'threat';
    const existing = clocks.find((c) => c.status === 'active' && ((spec.id && c.id === spec.id) || (spec.title && c.title === spec.title)));
    if (existing) {
      existing.progress = clamp(existing.progress + Number(spec.delta ?? 1), 0, existing.segments);
      existing.updatedTurn = safeTurn;
      if (existing.progress === 0 && Number(spec.delta ?? 0) < 0) existing.status = 'resolved';
      return;
    }
    if (clocks.filter((c) => c.status === 'active').length >= 3 || !spec.title) return;
    const rawSpecSeg = Number(spec.segments);
    const segments = Number.isFinite(rawSpecSeg) && rawSpecSeg >= 2 ? clamp(Math.round(rawSpecSeg), 2, 12) : 4;
    clocks.push({ id: spec.id || `clock_${safeTurn}_${clocks.length + 1}`, title: String(spec.title).slice(0, 14), category: cat, segments, progress: clamp(Number(spec.delta ?? 1), 0, segments), consequence: spec.consequence || '暗流合围，局面骤然失控', status: 'active', ...(spec.sourceNpcId ? { sourceNpcId: spec.sourceNpcId } : {}), updatedTurn: safeTurn });
  };

  if (Array.isArray(directorClockUpdates)) directorClockUpdates.forEach((u) => { if (u && typeof u === 'object') addOrAdvanceClock(u); });

  const tier = fateResult?.tier;
  if (tier === 'failure') {
    const urgent = findUrgentActive(['threat', 'faction']);
    if (urgent) {
      urgent.progress = clamp(urgent.progress + 1, 0, urgent.segments);
      urgent.updatedTurn = safeTurn;
    } else {
      const oracle = oracleResult?.triggeredOracle;
      const loc = gameState?.currentLocation || '江湖暗处';
      addOrAdvanceClock({ title: oracle?.clockTitle || `${loc.slice(0, 8)}危机渐近`, category: oracle?.clockCategory || 'threat', segments: 4, delta: 1, consequence: oracle?.consequence || '失手风声走漏，盯梢人马合围而来' });
    }
  } else if (tier === 'partial_success' && oracleResult?.triggeredOracle && !oracleResult.triggeredOracle.spawnsHook && !oracleResult.triggeredOracle.intercepted) {
    const oracle = oracleResult.triggeredOracle;
    addOrAdvanceClock({ title: oracle.clockTitle || oracle.title.slice(0, 14), category: oracle.clockCategory || 'threat', segments: 4, delta: 1, consequence: oracle.consequence || '余波未平，暗处局势趋紧' });
  } else if (tier === 'great_success') {
    const crisis = findUrgentActive(['threat', 'faction', 'injury']);
    if (crisis) {
      crisis.progress = Math.max(0, crisis.progress - 1);
      crisis.updatedTurn = safeTurn;
      if (crisis.progress <= 0) crisis.status = 'resolved';
    }
  }

  if (Number(gameState?.playerAttributes?.injury ?? 0) >= 60 && fateResult?.actionClass !== 'craft') {
    addOrAdvanceClock({ id: 'clock_injury_worsen', title: '内伤沉疴侵脉', category: 'injury', segments: 4, delta: 1, consequence: '内伤瘀血攻心，气血运转不畅，急须调息求医' });
  }

  const triggeredClocks = [];
  clocks.forEach((c) => {
    if (c.status === 'active' && c.progress >= c.segments) {
      c.progress = c.segments;
      c.status = 'triggered';
      triggeredClocks.push({ ...c });
    }
  });

  const activeLines = clocks.filter((c) => c.status === 'active').map((c) => `- ${c.title} [${c.progress}/${c.segments}]（满格后果：${c.consequence}）`);
  const triggeredLines = triggeredClocks.map((c) => `- 【暗流时钟满格引爆·${c.title}】：${c.consequence}（必须在本幕兑现此后果！）`);
  const clockPromptText = [...triggeredLines, ...(activeLines.length > 0 ? ['【当前活跃暗流时钟】：', ...activeLines] : [])].join('\n');
  return { worldClocks: clocks, triggeredClocks, clockPromptText };
}

/** 组装注入 Director System Prompt 的天命硬约束与 NPC 自主反制铁律。 */
export function buildDirectorChaosPromptBlock({ fateResult, oracleResult, clockResult, gameState, story }) {
  const isXianxia = story?.genre === 'xianxia' || gameState?.storyId === 'fanren_xiuxian' || gameState?.genre === 'xianxia';
  const parts = [];
  if (fateResult?.requiresRoll) {
    const modStr = fateResult.modifier >= 0 ? `+${fateResult.modifier}` : `${fateResult.modifier}`;
    const dcMeta = DC_TIER_CONFIG[fateResult.dcTier] || DC_TIER_CONFIG.risky;
    const extraRules = [];
    if (fateResult.crit) extraRules.push('- 天成异象：裸骰 12 天成，无视阻力强制上签，额外触发顿悟(comprehension +2)！');
    if (fateResult.fumble) extraRules.push('- 大拙见真章：裸骰 2 大拙，强制下签受挫，然生死关头悟出破绽(comprehension +2)！');
    if (!fateResult.crit && !fateResult.fumble && fateResult.guaranteedGain) {
      extraRules.push('- 吃亏长记性保底：引擎已记入保底心得(comprehension +1, gritBonus +1)，叙事须写出吃亏后的警醒，但不得擅自额外赏赐钱财或内力。');
    }
    if (fateResult.recklessCost) {
      extraRules.push(`- 搏命代价铁律：本次以搏命姿态行事，无论成败必付气血 -${fateResult.recklessCost.hpLoss}、内伤 +${fateResult.recklessCost.injuryDelta}；${fateResult.tier === 'great_success' ? '因掷得上签，触发反杀暴击加成，可重创压制对手！' : ''}`);
    }
    if (fateResult.isTraining) {
      extraRules.push('- 练功底薪与顿悟铁律：练功必得基础进度，上签触发顿悟破层；下签仅耗气力、进境偏缓，绝不空转伤及根本。');
    }
    if (fateResult.gearCombatNote) {
      extraRules.push(`- 器物交锋态势：${fateResult.gearCombatNote}`);
    }
    const tierRule = fateResult.tier === 'failure'
      ? (fateResult.isTraining
        ? '- 铁律：本次练功偏缓耗力，不可凭空大进，但允许给予微幅基础进度与切磋磨砺感，绝不空转伤及根本。'
        : '- 铁律：本轮必败或遭明显反制，严禁让主角顺利达成意图，严禁给予威望、心得、碎银或内力正向增长！')
      : fateResult.tier === 'partial_success'
        ? '- 铁律：本轮虽可勉力成事，但必须在叙事与 attributeChanges 中体现真实代价（损气血、耗财物、磨兵刃或招惹是非）。'
        : (isXianxia ? '- 铁律：顺水行舟，可自然给予合理推进或微幅正反馈，仍须守住古典凡人修仙克制白描。' : '- 铁律：顺水行舟，可自然给予合理推进或微幅正反馈，仍须守住武侠克制白描。');
    const extraBlock = extraRules.length > 0 ? `\n${extraRules.join('\n')}` : '';
    parts.push(`【天命裁决铁律（引擎已定生死，严禁擅改结局）】：\n- 行动类别：${fateResult.actionClass} | 难度档位：${dcMeta.label}(${dcMeta.key}, 成事>=${dcMeta.partialSuccessMin}/上签>=${dcMeta.greatSuccessMin}) | 行事分寸：${STANCE_CONFIG[fateResult.stance]?.label || '寻常'}\n- 算筹裁决：2d6(${fateResult.d1}+${fateResult.d2}) + 修正(${modStr}) = ${fateResult.total} → 【${fateResult.title}】\n- 裁决要旨：${fateResult.summary}${fateResult.penaltyHint ? `\n- 硬性代价要求：${fateResult.penaltyHint}` : ''}${extraBlock}\n${tierRule}\n- 去出戏铁律：以上算筹、2d6、修正值与“【上签·顺水行舟】/【中签·险渡暗礁】/【下签·折戟惊涛】”仅为后台裁决指令，严禁在 storyText 正文中直接出现上述签文标签或算筹术语，须全部化为自然剧情白描。`);
  }
  if (oracleResult?.oraclePromptText) parts.push(oracleResult.oraclePromptText);
  if (clockResult?.clockPromptText) parts.push(clockResult.clockPromptText);

  const npcs = gameState?.npcs || {};
  const resistantLines = [];
  const goalLines = [];
  (Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : []).forEach((id) => {
    const npc = npcs[id];
    if (!npc) return;
    const disp = npc.disposition || 'neutral';
    const intent = npc.stanceIntent ? `（盘算：${npc.stanceIntent}）` : '';
    if (disp === 'wary' || disp === 'hostile') {
      resistantLines.push(`- ${npc.name || id}[${DISPOSITION_LABELS[disp]}]${intent}：内心想法「${npc.innerThought || '心存防备'}」，短期图谋「${npc.shortTermGoal || '审时度势'}」`);
    } else if (npc.shortTermGoal) {
      goalLines.push(`- ${npc.name || id}：短期图谋「${npc.shortTermGoal}」${intent}`);
    }
  });
  if (resistantLines.length > 0 || goalLines.length > 0) {
    parts.push(`【在场与暗处 NPC 自主意志铁律】：\n${resistantLines.length > 0 ? `凡态度为「戒备」或「敌对」者，严禁轻易顺从主角请求、泄密或留手，必须依其内心与图谋采取试探、拒斥、虚与委蛇或先手反制：\n${resistantLines.join('\n')}\n` : ''}${goalLines.length > 0 ? `凡具备短期图谋的在场人物，即便主角忽略他，也须同步推进其自身算计：\n${goalLines.join('\n')}` : ''}`.trim());
  }
  return parts.join('\n\n');
}

/** Post-Director 引擎护栏：剥离下签非法正增益、补扣兜底代价、护体法器减伤并执行非致命危殆兜底。 */
export function enforceFateOutcomeGuard({ fateResult, parsedDirector, currentGameState, story, derivedStats }) {
  if (!parsedDirector || typeof parsedDirector !== 'object' || !fateResult?.requiresRoll) {
    return { guardedDirector: parsedDirector, guardApplied: false, guardNotes: [], nearDeathTriggered: false, mitigatedHp: 0 };
  }
  const tier = fateResult.tier;
  const isConflict = fateResult.actionClass === 'conflict' || (fateResult.actionClass == null && !fateResult.isTraining);
  if (tier !== 'failure' && tier !== 'partial_success' && !isConflict) {
    return { guardedDirector: parsedDirector, guardApplied: false, guardNotes: [], nearDeathTriggered: false, mitigatedHp: 0 };
  }

  const rawChanges = (parsedDirector.attributeChanges && typeof parsedDirector.attributeChanges === 'object') ? parsedDirector.attributeChanges : {};
  const otherChanges = {};
  const playerChanges = (rawChanges.player && typeof rawChanges.player === 'object') ? { ...rawChanges.player } : {};
  Object.entries(rawChanges).forEach(([k, v]) => {
    if (k === 'player') return;
    if (v && typeof v === 'object') otherChanges[k] = v;
    else if (!rawChanges.player && typeof v === 'number') playerChanges[k] = v;
  });

  const guardNotes = [];
  let guardApplied = false;
  let nearDeathTriggered = false;
  let mitigatedHp = 0;
  let maxChanges = parsedDirector.attributeMaxChanges ? { ...parsedDirector.attributeMaxChanges } : {};

  if (tier === 'failure') {
    ['reputation', 'comprehension', 'silver', 'neili', 'gear', 'hp'].forEach((key) => {
      if (typeof playerChanges[key] === 'number' && playerChanges[key] > 0) {
        guardNotes.push(`下签剥离非法正向收益 ${key}: +${playerChanges[key]}`);
        delete playerChanges[key];
        guardApplied = true;
      }
    });
    if (typeof playerChanges.injury === 'number' && playerChanges.injury < 0) {
      guardNotes.push(`下签剥离非法疗伤收益 injury: ${playerChanges.injury}`);
      delete playerChanges.injury;
      guardApplied = true;
    }
    if (Object.keys(maxChanges).length > 0) {
      guardNotes.push('下签剥离上限突破 attributeMaxChanges');
      maxChanges = {};
      guardApplied = true;
    }
  }

  const hasNegativeCost = () => ['hp', 'silver', 'gear', 'neili', 'reputation'].some((k) => typeof playerChanges[k] === 'number' && playerChanges[k] < 0)
    || (typeof playerChanges.injury === 'number' && playerChanges.injury > 0);
  const hasClockCost = Array.isArray(parsedDirector.clockUpdates) && parsedDirector.clockUpdates.some((u) => Number(u?.delta) > 0);

  if (isConflict) {
    if (tier === 'failure' && !hasNegativeCost()) {
      playerChanges.hp = -8;
      guardNotes.push('下签零代价兜底：补扣气血 -8');
      guardApplied = true;
    } else if (tier === 'partial_success' && !hasNegativeCost() && !hasClockCost) {
      playerChanges.hp = -4;
      guardNotes.push('中签零代价兜底：补扣气血 -4');
      guardApplied = true;
    }

    const effDerived = derivedStats || currentGameState?.derivedStats || {};
    const totalDef = Math.max(0, Number(effDerived.totalDef || 0));
    if (typeof playerChanges.hp === 'number' && playerChanges.hp < 0 && totalDef >= 3) {
      const rawLoss = Math.abs(playerChanges.hp);
      const mitigated = Math.min(Math.floor(rawLoss * 0.6), Math.floor((totalDef + 1) / 4));
      if (mitigated > 0 && rawLoss - mitigated >= 1) {
        playerChanges.hp = -(rawLoss - mitigated);
        mitigatedHp = mitigated;
        guardApplied = true;
        guardNotes.push(`护体法器减伤 ${mitigated} 点气血`);
      }
    }

    const injuryResist = Math.max(0, Math.trunc(Number(effDerived.traitBonuses?.injuryResist || 0)));
    if (typeof playerChanges.injury === 'number' && playerChanges.injury > 0 && injuryResist > 0) {
      const injMit = playerChanges.injury === 1
        ? Math.min(playerChanges.injury, injuryResist)
        : Math.min(playerChanges.injury - 1, injuryResist);
      if (injMit > 0) {
        playerChanges.injury -= injMit;
        guardApplied = true;
        guardNotes.push(`护体词条减免 ${injMit} 点内伤`);
      }
    }
  }

  const curHp = Number(currentGameState?.playerAttributes?.hp ?? (story?.globalAttributes?.find((a) => a.key === 'hp')?.default ?? 100));
  const hpDelta = Number(playerChanges.hp ?? 0);
  if (hpDelta < 0 && curHp + hpDelta <= 0) {
    playerChanges.hp = Math.min(0, 1 - curHp);
    nearDeathTriggered = true;
    guardApplied = true;
    guardNotes.push('气血垂危触发非致命兜底，钳位保留一线生机(hp=1)');
  }

  if (tier !== 'failure' && tier !== 'partial_success' && !guardApplied) {
    return { guardedDirector: parsedDirector, guardApplied: false, guardNotes: [], nearDeathTriggered: false, mitigatedHp: 0 };
  }

  const useNested = Boolean(rawChanges.player) || Object.keys(otherChanges).length > 0 || Object.keys(rawChanges).length === 0;
  const nextAttributeChanges = useNested ? { ...otherChanges, player: playerChanges } : playerChanges;
  return { guardedDirector: { ...parsedDirector, attributeChanges: nextAttributeChanges, attributeMaxChanges: maxChanges }, guardApplied, guardNotes, nearDeathTriggered, mitigatedHp };
}
