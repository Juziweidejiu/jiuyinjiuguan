export const DEFAULT_STORIES = [
  {
    id: "cyberpunk",
    title: "赛博朋克：霓虹深处",
    description: "你在不夜城的下层街区，展开一场关于生存与义体改造的私家侦探探险。",
    globalAttributes: [
      { key: "sanity", name: "理智", default: 100, min: 0, max: 100 },
      { key: "implants", name: "义体负荷", default: 10, min: 0, max: 100 }
    ],
    npcTemplates: [
      {
        id: "npc-k",
        name: "老K",
        description: "黑市义体医生",
        attributes: {
          relation: { name: "好感度", default: 60, min: 0, max: 100 },
          is_alive: { name: "存活状态", default: true }
        }
      },
      {
        id: "lili",
        name: "LiLisi",
        description: "某帮派的神秘女成员，战斗技术高超",
        attributes: {
          relation: { name: "好感度", default: 50, min: 0, max: 100 }
        }
      }
    ],
    startNode: {
      text: "老K递给你一个未知芯片，低声说：'这里有件关乎你命门的好差事，敢接吗？'",
      currentTime: "第1天 开始",
      currentLocation: "起始地点",
      questStatus: "探索世界",
      activeNpcs: [],
      choices: []
    },
    triggers: [
      {
        id: "low_sanity_event",
        once: true,
        conditions: {
          attributes: { sanity: { "<": 30 } }
        },
        prompt: "主角的视野里突然亮起一排霓虹故障码，空气中回荡着刺耳的机械低语。这是由于理智值过低导致的义体幻觉发作，请你以此为背景自然推演并描述这段幻觉经历，同时扣减其5点理智度。"
      },
      {
        id: "backdoor_event",
        once: true,
        conditions: { keyword: "后巷" },
        prompt: "几个打扮粗暴的帮派分子在阴暗后巷里突然围了上来，厉声高喝并动手。请你自然推演并描写这场突袭，并增加主角10点义体负荷。"
      }
    ]
  },
  {
    id: "dust_sea",
    title: "尘埃之海",
    description: "狂沙卷过废土，电磁风暴撕裂天空。你作为一个拾荒者，在废弃的核反应堆边缘作出了抉择。",
    globalAttributes: [
      { key: "radiation", name: "辐射度", default: 20, min: 0, max: 100 },
      { key: "credits", name: "信用点", default: 150, min: 0, max: 9999 }
    ],
    npcTemplates: [
      {
        id: "merchant",
        name: "独眼巴克",
        description: "废车场的机械义肢商人，贪婪但知道很多废土秘密。",
        attributes: {
          favorability: { name: "好感度", default: 30, min: 0, max: 100 }
        }
      }
    ],
    startNode: {
      text: "狂风卷着刺鼻的黄沙，核废墟的废铁在风中哀鸣。独眼巴克用那只蓝色的电子眼盯着你，敲了敲身后的动力装甲残骸：“嘿，拾荒的小子！反应堆深处传出了求救信号。你是想跟我平分里面的核心，还是拿了我的信用点，装作什么都不知道？”",
      currentTime: "第1天 清晨",
      currentLocation: "废车场边缘",
      questStatus: "搜寻反应堆核心",
      activeNpcs: ["merchant"],
      choices: [
        { text: "深入反应堆调查", nextNodeId: "reactor" },
        { text: "拿钱走人", nextNodeId: "take_money" }
      ]
    }
  },
  {
    id: "wuxia",
    title: "武侠：寒江夜雨",
    description: "烟雨朦胧的寒江孤舟，你是一名背负家仇的浪客。",
    globalAttributes: [
      { key: "hp", name: "气血值", default: 100, min: 0, max: 100 },
      { key: "force", name: "内力值", default: 50, min: 0, max: 200 }
    ],
    npcTemplates: [
      {
        id: "npc-boatman",
        name: "神秘船夫",
        description: "江上摆渡人，斗笠下露出一双锐利的眼睛",
        attributes: {
          trust: { name: "信任度", default: 30, min: 0, max: 100 }
        }
      }
    ],
    startNode: {
      text: "扁舟破浪前行，蒙蒙细雨里，船夫突然停下桨，指着水面：'少侠，有客到了。'江面水花翻滚，似有刺客潜行。",
      currentTime: "第1天 夜晚",
      currentLocation: "寒江孤舟",
      questStatus: "渡江查探仇敌下落",
      activeNpcs: ["npc-boatman"],
      choices: [
        { text: "按住剑柄，沉声发问" },
        { text: "运起内功，准备迎敌" }
      ]
    },
    triggers: [
      {
        id: "low_force_event",
        once: true,
        conditions: { attributes: { force: { "<": 20 } } },
        prompt: "主角内力枯竭导致真气回流，经脉剧烈震荡。请GM在剧情中描写其气喘吁吁、体力透支的虚弱表现，并扣减其10点气血值。"
      }
    ]
  },
  {
    id: "xiuxian",
    title: "修真大劫",
    description: "天道崩塌，魔劫降临，你作为宗门弟子需要作出生死选择。",
    globalAttributes: [
      { key: "qi", name: "气血", default: 100, min: 0, max: 100 },
      { key: "mana", name: "内力", default: 50, min: 0, max: 100 }
    ],
    npcTemplates: [
      {
        id: "master",
        name: "清虚仙子",
        description: "容颜冷若冰霜的年轻师尊，对你寄予厚望。",
        attributes: {
          favorability: { name: "好感度", default: 20, min: 0, max: 100 }
        }
      }
    ],
    startNode: {
      text: "天空中裂开一道血红色的缝隙，无数魔物蜂拥而至。师尊清虚仙子飞剑横空，回首对你疾呼：“徒儿，魔劫已至，速去藏经阁带走神功，或是随我一同御敌？！”",
      currentTime: "第1天 危机时刻",
      currentLocation: "宗门天峰广场",
      questStatus: "抵御魔劫抉择",
      activeNpcs: ["master"],
      choices: [
        { text: "前往藏经阁" },
        { text: "与师尊并肩作战" }
      ]
    }
  },
  {
    id: "jiuyin_mortal",
    title: "问剑九阴：江湖草莽",
    artProfile: "jiuyin_3d",
    enableDossier: true,
    description: "【《问剑九阴：江湖草莽》· 明代大江湖草莽逆袭沙盒】\n\n【核心基调：草莽微末·硬桥硬马·绝不强塞】：\n1. 纯正明代写实江湖，绝无预设主线锁链，也不强塞固定同伴。主角自苏州城郊货行劫火余生，一穷二白、白板无功，全凭市井谋生、拜师学艺、奇遇历练走出自己的江湖路。\n2. **五阶武学境界（以 `neili` 为准）**：凡夫外家（0~19）→ 初通气感（20~49）→ 江湖好手（50~99）→ 一方名宿（100~179）→ 绝顶宗师（180+）。凡夫阶段绝不空降绝学神兵，须先打牢外家筋骨方能寻机通脉。\n3. **门派生态与硬规则**：可拜入少林、武当、丐帮、君子堂、唐门等明代江湖名门，依「外门弟子 → 内门弟子 → 真传弟子」逐阶晋升；若尚在师门（`status === 'disciple'`），**必须先体面出师或叛师方可再拜新门**。叛师将背负江湖骂名（`notoriety +25`）并招致清理门户追杀。\n4. **四档装备与动态生成边界**：兵刃、护甲、饰品严分「凡品 / 良品 / 百炼 / 奇珍」四档；丹药、暗器与武谱各有服用、临战备携与研读门槛。`neili < 20` 最多见良品，20~79 最高百炼，80 以上方有机缘触及奇珍。\n5. **《九阴真经》怀璧暗线**：`jiuyin_pages` 初始为 0（正数为零前隐匿不显），并非必选之路；一旦中后期意外觅得残卷且 `notoriety`（江湖风声）走高，黑白两道与厂卫密探便会循迹而来。\n\n【去 AI 味铁律（L0/L1 零容忍）】：\n1. 严格守住明代传统武侠纯净度，严禁修仙、网游提示、穿越、西幻及网文油腻词；正文及对白严禁出现“实招、虚招、架招、怒招、属性、相性、加成”或 `(第X层)` 等出戏机制词。\n2. 人物命名采用张、陈、周、王、李、林、徐、唐、宋、许、方、吴、郑、范、洪等常见大姓配朴实名字或响亮绰号，严禁冷门古偶姓氏。",
    globalAttributes: [
      { key: "hp", name: "气血", default: 100, min: 0, max: 100, hardMax: 5000, growthSource: "境界 / 易筋锻骨" },
      { key: "injury", name: "内伤锁血%", default: 0, min: 0, max: 100 },
      { key: "neili", name: "内力修为", default: 0, min: 0, max: 100, hardMax: 5000, growthSource: "吐纳内功 / 突破" },
      { key: "comprehension", name: "武学心得", default: 5, min: 0, max: 100, hardMax: 3000, growthSource: "练功 / 悟招" },
      { key: "silver", name: "碎银(两)", default: 2, min: 0, max: 9999 },
      { key: "gear", name: "兵刃", default: 0, min: 0, max: 200, hardMax: 2000, growthSource: "兵刃锻造" },
      { key: "reputation", name: "江湖威望", default: 0, min: 0, max: 500, hardMax: 10000, growthSource: "江湖扬名" },
      { key: "karma", name: "福缘", default: 50, min: 0, max: 100 },
      { key: "notoriety", name: "江湖风声", default: 0, min: 0, max: 100 },
      { key: "jiuyin_pages", name: "九阴残卷", default: 0, min: 0, max: 9, hardMax: 9, hiddenUntilPositive: true, growthSource: "九阴真经残卷" }
    ],
    npcTemplates: [],
    startNode: {
      text: "惊蛰寅时，寒风从破庙漏瓦间灌进来，吹得供桌残灰扑簌簌往下落。你从一场漫长梦魇中猛然呛醒，胸口闷痛如遭重捶——原主这名苏州货行小杂役昨夜在官道替东家押运粗瓷时撞上山匪劫货，拼死滚下土坡逃进这间暮色之村破庙，险些气绝，只余这一缕借身重活的清醒念头。借着门缝透入的微青天光一摸周身：粗布短褂沾满泥血，贴肉袋里只剩二两碎银；肩臂被划开一道口子，好在神智还稳。墙角湿冷稻草堆里似乎还埋着昨夜劫匪仓促遗落的一块冷铁牌子，而村口鸡鸣已起，再往东走十余里便是繁华苏州城。",
      currentTime: "惊蛰 寅时",
      currentLocation: "苏州城郊·暮色之村破庙",
      questStatus: "劫火余生，自救寻路",
      activeNpcs: [],
      choices: [
        { text: "扯下破庙旧幡布包扎伤口止血，顺手摸索草垛里泛冷光的无名铁牌" },
        { text: "趁天未大亮捂着伤处赶往村口，找老郎中求药顺便打探昨晚劫匪来路" },
        { text: "咬牙整束衣襟，趁早沿着官道直奔苏州城寻一份糊口差事" }
      ]
    },
    triggers: [
      {
        id: "mortal_temple_salvage",
        name: "破庙残血自救",
        once: true,
        conditions: { location: "破庙", contains: ["止血", "包扎", "草垛", "铁牌"] },
        prompt: "主角在破庙供桌与稻草堆中翻找应急物件，清理外伤并拾得一块边角磨光的黑铁牌。请用写实白描写出泥泞求生的狼狈与谨慎，勿出现神兵天降，可顺势在 attributeChanges 中微调气血并引导后续赴村或入城寻路。",
        grantDossier: {
          addGears: [
            {
              id: "eq_wuchang_token",
              name: "无名铁牌",
              slot: "accessory",
              tier: "凡品",
              gearBonus: 12,
              stats: { compBonus: 4, karmaBonus: 2 },
              summary: "边角磨光的黑铁牌，背面刻着残缺云纹，似有来历。"
            }
          ]
        }
      },
      {
        id: "mortal_penny_pinch",
        name: "一文钱难倒英雄",
        once: false,
        conditions: { contains: ["工", "差事", "打杂", "搬货", "银", "钱", "干粮"], attributes: { silver: { "<=": 3 } } },
        prompt: "手头拮据只余碎银数两，市井讨生活寸步难行。请生动描写主角在码头、货行或茶铺替人扛包跑腿、受尽掌柜计较却咬牙攒下几钱铜板或半两碎银的真实市井酸辛，酌情小幅增加 silver 并结识市井消息。"
      },
      {
        id: "mortal_street_sparring",
        name: "街头观武破冰",
        once: true,
        conditions: { contains: ["武馆", "拳", "看", "演武", "切磋", "拜师"], attributes: { neili: { "<": 20 } } },
        prompt: "苏州街巷武馆或校场外正有人演练朴实外家拳脚或柴刀路数。主角站在人群外缘细看发力架子与步法换劲，若肯下力气打扫练场或凑上几钱拜礼，可获教头指点两式基础架势（优先使用 taizu_changquan 太祖长拳 或 wuhu_duanmendao 五虎断门刀），切忌一次给全套神功。"
      },
      {
        id: "mortal_iron_token_trace",
        name: "无名铁牌溯源",
        once: true,
        conditions: { contains: ["铁牌", "当铺", "铁匠", "查", "溯源", "来历"] },
        prompt: "主角拿无名铁牌去城中老当铺或铁匠铺试探来历，掌柜或老匠人扫过背面残缺云纹后神色微凛，压低嗓门道出这牌子牵连苏州城外某伙剪径黑道或旧镖局旧案，由此引出一条可查可避的江湖线索。"
      },
      {
        id: "mortal_first_qigan",
        name: "初通气感劫",
        once: true,
        conditions: { attributes: { comprehension: { ">=": 18 }, neili: { "<": 20 } } },
        prompt: "连日苦熬筋骨与静夜调息终于水到渠成，主角在吐纳收势之际忽觉小腹丹田隐隐生出一丝微热游走经脉，正式跨越凡夫外家槛迈入「初通气感」。请写出实感而不浮夸，可在 attributeMaxChanges 中略提 neili 与 hp 上限，并授以基础吐纳法门（如 ng_jichu_tuna）。"
      },
      {
        id: "mortal_outer_sect_trial",
        name: "外门收徒试炼",
        once: true,
        conditions: { contains: ["拜师", "入门", "投师", "外门", "试炼", "少林", "武当", "丐帮", "君子堂", "唐门"] },
        prompt: "名门大派山门或分舵正在考校外门新徒，考校脚力、心性与桩功底子。注意检查主角是否尚在别派门下：若无门无派且通过试炼，方可通过 sectChange 正式记为外门弟子（rank: 外门弟子, status: disciple），绝不可跨门双拜。"
      },
      {
        id: "mortal_sect_patrol_duty",
        name: "师门巡山差事",
        once: false,
        conditions: { contains: ["巡山", "差事", "门规", "师兄", "师父", "贡献"] },
        prompt: "师门传下日常巡山、护送文书或押运药材的差事。请写出同门师兄妹间的烟火气与门规约束，妥善办妥差事可增加师门 contribution 贡献与少许碎银、药草。"
      },
      {
        id: "mortal_inner_sect_promotion",
        name: "内门较艺晋升",
        once: true,
        conditions: { contains: ["内门", "较艺", "大比", "切磋"], attributes: { neili: { ">=": 30 } } },
        prompt: "门中举行季末较艺，外门弟子凡气感稳固、招式纯熟者可登台一试。交手前先白描对手起手架势征兆，胜出后可依门规晋升为内门弟子（rank: 内门弟子），获准借阅中阶拳剑谱或内功心法。"
      },
      {
        id: "mortal_true_disciple_test",
        name: "真传秘试",
        once: true,
        conditions: { contains: ["真传", "秘试", "掌门", "衣钵", "长老"], attributes: { neili: { ">=": 65 }, reputation: { ">=": 60 } } },
        prompt: "门中宿老见主角根骨心性俱佳，暗中设下真传秘试——或是独闯旧阵、或是护持本门秘辛不外泄。过关后方能列入真传弟子（rank: 真传弟子），传授镇派绝艺一二式与百炼兵刃。"
      },
      {
        id: "mortal_honorable_graduation",
        name: "体面出师大托",
        once: true,
        conditions: { contains: ["出师", "下山", "辞行", "独闯"], attributes: { neili: { ">=": 50 }, reputation: { ">=": 40 } } },
        prompt: "师门见主角武艺初成、有心独闯大江湖，摆酒饯行并立下体面出师重托（status 转为 graduated）。此后主角可光明正大行走江湖，日后若有缘亦不妨碍再入他门研学。"
      },
      {
        id: "mortal_traitor_purge_lure",
        name: "清理门户与邪道招揽",
        once: false,
        conditions: { contains: ["叛师", "偷学", "私逃", "黑道", "清理门户"], attributes: { notoriety: { ">=": 25 } } },
        prompt: "若主角叛出师门或恶名传开，既有旧门执法弟子循风声而来「清理门户」（交手前先写其起手架势），亦会有青竹帮、极乐谷或暗桩掮客趁虚递来阴狠招揽帖子。请写出江湖恩怨难清的压迫感。"
      },
      {
        id: "mortal_suzhou_ghost_market",
        name: "苏州鬼市淘货",
        once: false,
        conditions: { contains: ["鬼市", "黑市", "地摊", "淘货", "当铺"], attributes: { silver: { ">=": 10 } } },
        prompt: "子夜过后苏州偏巷灯笼微晃，三教九流的鬼市开张。摊布上摆着缺页旧拳谱、淬毒铁蒺藜、粗鞣皮甲乃至混在废铁堆里的寒铁旧器。请营造掌眼议价、真假掺半的黑市博弈感，绝不无端塞给超出当前内力阶位的神兵。"
      },
      {
        id: "mortal_smith_forging",
        name: "名匠开炉锻兵",
        once: false,
        conditions: { contains: ["打铁", "锻兵", "重铸", "铁匠", "玄铁", "磨刀"], attributes: { silver: { ">=": 15 } } },
        prompt: "城郊铁匠铺炉火通红，打铁声铿锵震耳。若主角带着碎银或玄铁残料登门求锻，老铁匠（可用张、陈、范等姓氏）会依主角内力火候与手中旧刃开出实在价码，淬炼良品或百炼兵刃，实打实提升 gear 与兵刃战力。"
      },
      {
        id: "mortal_wounded_guest_night",
        name: "伤客夜叩门",
        once: true,
        conditions: { contains: ["客栈", "夜", "投宿", "敲门", "救人", "诊治"], attributes: { karma: { ">=": 40 } } },
        prompt: "夜雨急骤，客栈或破屋门板忽遭急促叩响，门外倒着一名肩背带箭的负伤江湖客（可用 dyn_ 前缀 newNpc 引入）。若肯搭手施救或匀出金创药，对方伤愈前或会留下一本江湖抄本、半枚腰牌或一条关乎宝藏山庄的秘讯。"
      },
      {
        id: "mortal_teahouse_duel",
        name: "茶寮约战踢馆",
        once: false,
        conditions: { contains: ["茶寮", "茶肆", "踢馆", "约战", "比武"], attributes: { neili: { ">=": 35 } } },
        prompt: "茶寮二楼剑拔弩张，地头恶霸或别馆教头存心借比武立威踩脸。请先用传统武侠白描写出对方挑衅起手架势，胜出后可赢得江湖威望 reputation 与茶客赌彩碎银，亦可扬名立万。"
      },
      {
        id: "mortal_hermit_guidance",
        name: "散人奇遇高人点拨",
        once: true,
        conditions: { contains: ["竹林", "山涧", "破亭", "老者", "垂钓", "指点"], attributes: { karma: { ">=": 55 }, comprehension: { ">=": 20 } } },
        prompt: "竹林深处或溪畔破亭偶遇一位看似垂钓晒网的江湖散人前辈（可用 dyn_ 引入，姓氏用宋、许、郑等常见大姓）。老人看中主角几分韧性与悟性，顺手以竹枝指点两式巧劲拆招或一套清冷吐纳诀（如 ng_ziqi_donglai），不收徒亦不留名。"
      },
      {
        id: "mortal_jiuyin_teahouse_rumor",
        name: "茶肆九阴流言",
        once: true,
        conditions: { contains: ["茶肆", "茶馆", "听书", "打听", "残卷", "传闻"], attributes: { neili: { ">=": 40 } } },
        prompt: "茶馆角落几位走南闯北的镖师与道士压低声音议论：近来江南风声紧得很，听说青云堡与孔雀山庄一带竟流出绘着古拙梵文行气图的素绢残卷，惹得各路高手暗中云集。主角听在耳里，九阴暗线由此缓缓浮出水面。"
      },
      {
        id: "mortal_qingyun_peacock_scroll",
        name: "青云堡孔雀山庄残卷现世",
        once: true,
        conditions: { contains: ["青云堡", "孔雀山庄", "山庄", "密道", "残卷"], attributes: { neili: { ">=": 70 } } },
        prompt: "青云堡或孔雀山庄夜色暗流涌动，多方势力正为密室石匣中的一卷《九阴真经》残本撕破脸皮。请写出硬桥硬马的险局夺卷或暗中潜入周旋；唯有主角真正夺获完整残本真迹时方令 jiuyin_pages +1，并同步抬升江湖风声 notoriety。"
      },
      {
        id: "mortal_reckless_scroll_study",
        name: "强参残卷走险",
        once: false,
        conditions: { contains: ["强行", "参悟", "强练", "九阴", "吐纳"], attributes: { jiuyin_pages: { ">=": 1 } } },
        prompt: "主角闭门照着《九阴真经》残卷行气脉络强行搬运周天，阴柔与阳刚之气在经脉中剧烈冲撞。若内力根基或武学心得尚浅，极易引发内息逆冲与沉重内伤（injury 上升）；若稳住心神参破关窍，则可大增内力与心得。"
      },
      {
        id: "mortal_palace_guard_hunt",
        name: "厂卫密捕怀璧其罪",
        once: false,
        conditions: { attributes: { jiuyin_pages: { ">=": 2 }, notoriety: { ">=": 45 } } },
        prompt: "怀璧其罪，风声终究瞒不过北镇抚司锦衣卫与东厂暗桩！客栈外竹哨三响，数名精悍番役配合江湖死士合围盘查（先白描领头校尉亮刀起手架势）。主角须在硬杀突围、巧言脱身或贿赂避祸间做出抉择。"
      }
    ],
    storyNodes: {}
  },
  {
    id: "fanren_xiuxian",
    title: "问道凡尘：青松坊市",
    genre: "xianxia",
    artProfile: "jiuyin_3d",
    enableDossier: true,
    author: "L-TRPG Studio",
    description: "【《问道凡尘：青松坊市》· 凡人流修仙开放沙盒】\n\n【核心基调：中上资质·慢热长生·无外挂无催命】：\n1. 本剧本无随身外挂与奇巧捷径，亦无催命驱逐倒计时。主角已过青松坊市灵根勘验，在坊市外街长租一间预付整年租金的青瓦小院，择定灵根百艺路子后从容打坐、炼丹、画符、接安全委托、逛早市、赴三年小拍卖。\n2. **三大境界与寿元大限**：炼气期（法力修为 0~99，寿元大限 110 年）→ 筑基期（100~299，大限 220 年）→ 结丹期（300+，大限 500 年）。丹毒/道伤（injury）积高会锁死小层突破，须靠清毒调息或清灵洗髓丹化解。\n3. **五大势力与单宗门锁**：青霜谷、赤焰门、百药堂、玄阴宗四宗受单宗门锁约束（一次仅拜一宗，须结丹体面出师或叛宗方可另投）；散修盟/地下鬼市为自由散修网络，不占宗门锁。\n4. **四步防膨胀铁律**：炼气期最高产出 2 档顶阶法器（奇遇上限一次性 3 档符宝），筑基期最高 3 档伪法宝或符宝，结丹期方触及 4 档本命法宝或上古奇宝。\n5. **古典凡人修仙文案红线**：放行古典修仙语汇（灵气、丹田、神识、筑基、结丹、符宝、阵盘、寿元、心魔），严禁网游面板腔、现代穿越词、西幻词、括号层数后缀及油腻套话；人物全用朴实常见大姓，严禁顾、陆、裴、墨、楚、季、洛、慕容、南宫、沈等禁用姓氏。",
    globalAttributes: [
      { key: "hp", name: "气血", default: 100, min: 0, max: 100, hardMax: 5000, growthSource: "炼气吐纳 / 破境" },
      { key: "lingli", name: "灵力", default: 40, min: 0, max: 40, hardMax: 5000, growthSource: "境界突破 / 功法精进" },
      { key: "injury", name: "丹毒/道伤", default: 0, min: 0, max: 90 },
      { key: "neili", name: "修为", default: 10, min: 0, max: 300, hardMax: 5000, growthSource: "打坐吐纳 / 丹药破境" },
      { key: "comprehension", name: "神识", default: 15, min: 0, max: 100, hardMax: 3000, growthSource: "研读玉简 / 大衍秘法" },
      { key: "silver", name: "灵石", default: 15, min: 0, max: 99999 },
      { key: "lifespan", name: "寿元", default: 94, min: 0, max: 110, hardMax: 500, growthSource: "筑基结丹 / 延寿丹" },
      { key: "reputation", name: "道号声望", default: 5, min: 0, max: 500, hardMax: 10000, growthSource: "坊市委托 / 宗门扬名" },
      { key: "karma", name: "煞气", default: 0, min: 0, max: 100 },
      { key: "notoriety", name: "追杀风声", default: 0, min: 0, max: 100 }
    ],
    npcTemplates: [
      { id: "npc_chen_qingshi", name: "陈青石", description: "青松坊市散修老邻，炼气七层，平日爱在小院门前晒药喝粗茶，对坊市灵草行情门儿清。", tier: "novice", sectId: "none", quirk: "爱在小院门前晒药喝粗茶，逢人先聊灵草行情", teachableArts: ["灵植照料", "基础炼丹"], lootTags: ["青叶草与凝露花", "黄龙丹", "辟毒香囊"], disposition: "friendly", status: { 好感度: 65 }, attributes: { relation: { name: "好感度", default: 65, min: 0, max: 100 } } },
      { id: "npc_sun_laodao", name: "孙老道", description: "散修盟老道士，炼气九层，盘踞早市摊位卖些旧符与灵纸，抠门惜命但口风尚算实在。", tier: "novice", sectId: "sanxiumeng", quirk: "抠门惜命只收下品灵石，爱吹嘘年轻时逛古洞", teachableArts: ["龟息敛气法", "初阶画符"], lootTags: ["神行符", "土遁符", "黄灵纸与妖兽朱砂"], disposition: "neutral", status: { 好感度: 55 }, attributes: { relation: { name: "好感度", default: 55, min: 0, max: 100 } } },
      { id: "npc_zhou_mingyuan", name: "周明远", description: "百宝阁青松分号掌柜，筑基初期修为，八面玲珑只认成色与灵石，从不多打听货源来历。", tier: "adept", sectId: "baibaoge", quirk: "笑眯眯打算盘，绝不问货物来路，只认成色与灵石", teachableArts: ["法器鉴宝"], lootTags: ["青木小盾", "小聚灵阵盘", "古修残缺玉简"], disposition: "neutral", status: { 好感度: 50 }, attributes: { relation: { name: "好感度", default: 50, min: 0, max: 100 } } },
      { id: "npc_xu_wanqing", name: "许晚晴", description: "百药堂外门女弟子，炼气六层，常驻坊市药铺采买低阶灵草，常为完不成宗门采药指标发愁。", tier: "novice", sectId: "baiyaotang", quirk: "认真核对药材账本，常因完不成采药指标发愁", teachableArts: ["青木长春诀", "回气散配伍"], lootTags: ["生肌续骨膏", "青叶草与凝露花", "百药堂引荐信"], disposition: "friendly", status: { 好感度: 65 }, attributes: { relation: { name: "好感度", default: 65, min: 0, max: 100 } } },
      { id: "npc_ma_shanhe", name: "马山河", description: "赤焰门驻坊铁铺锻师，炼气八层，光着膀子抡锤锻打玄铁器胚，最喜结交爽利实干的剑修汉子。", tier: "novice", sectId: "chiyanmen", quirk: "爱喝烈酒打铁，嫌弃文绉绉修士，看重实干", teachableArts: ["基础炼器", "修补法器"], lootTags: ["玄铁重刀", "寒铁精金", "妖兽皮甲"], disposition: "friendly", status: { 好感度: 60 }, attributes: { relation: { name: "好感度", default: 60, min: 0, max: 100 } } },
      { id: "npc_tian_laosi", name: "田老四", description: "青松茶楼跑堂兼包打听，炼气五层，消息最是灵通，给足灵石便吐实情，极怕沾染血光之灾。", tier: "mortal", sectId: "none", quirk: "消息极灵通，给灵石才吐真话，最怕惹上血光之灾", teachableArts: ["坊市暗语与避坑"], lootTags: ["传音符", "敛息符", "拍卖会风声"], disposition: "neutral", status: { 好感度: 50 }, attributes: { relation: { name: "好感度", default: 50, min: 0, max: 100 } } },
      { id: "npc_hu_sanniang", name: "胡三娘", description: "地下鬼市销赃暗桩，炼气大圆满，终年灰纱蒙面不示真容，专收来历不明的储物袋与带印残器。", tier: "adept", sectId: "sanxiumeng", quirk: "蒙面示人从不露真名，专收来历不明的储物袋与残器", teachableArts: ["法器抹印技巧"], lootTags: ["灰雾敛息斗篷", "破禁符", "无名储物袋（带印记）"], disposition: "wary", status: { 好感度: 40, 警惕度: 60 }, attributes: { relation: { name: "好感度", default: 40, min: 0, max: 100 } } },
      { id: "npc_zhao_yan", name: "赵严", description: "青霜谷外事执事，筑基后期修为，奉命驻守青松坊市考核入宗苗子，冷脸重规矩却不亏待勤勉之人。", tier: "adept", sectId: "qingshuanggu", quirk: "极重门规，对偷懒杂役冷脸，对勤勉弟子暗中照拂", teachableArts: ["厚土灵盾术", "青元剑芒"], lootTags: ["青竹飞剑", "青霜外门令牌", "筑基丹线索"], disposition: "neutral", status: { 好感度: 45 }, attributes: { relation: { name: "好感度", default: 45, min: 0, max: 100 } } },
      { id: "npc_yan_lie", name: "严烈", description: "赤焰门炼器长老，结丹初期，终日守着地火炉台脾气火爆，若献上稀缺灵矿便肯破例指点炼器炉火。", tier: "master", sectId: "chiyanmen", quirk: "脾气暴躁，痴迷炼制顶阶法宝，献上稀缺灵矿便肯破例指点", teachableArts: ["丹火御灵诀", "焚天真炎诀"], lootTags: ["金光砖", "裂山铜印", "符宝·赤霄剑影"], disposition: "wary", status: { 好感度: 40 }, attributes: { relation: { name: "好感度", default: 40, min: 0, max: 100 } } },
      { id: "npc_song_qingxu", name: "宋清虚", description: "百药堂丹室主事，筑基大圆满，毕生痴迷控火提纯，最痛恨糟蹋灵草与滥服劣丹积毒之辈。", tier: "adept", sectId: "baiyaotang", quirk: "痴迷控火提纯，极痛恨浪费灵草与滥嗑劣质丹药者", teachableArts: ["枯荣生生经", "中阶炼丹"], lootTags: ["清灵洗髓丹", "合气丹", "筑基丹"], disposition: "friendly", status: { 好感度: 60 }, attributes: { relation: { name: "好感度", default: 60, min: 0, max: 100 } } },
      { id: "npc_han_wujiu", name: "韩无咎", description: "青霜谷执法堂长老，结丹中期修为，面如寒铁、言出法随，凡涉叛宗与残杀同门者无不追查到底。", tier: "master", sectId: "qingshuanggu", quirk: "眼里容不得沙子，凡涉叛宗与残杀同门必追查到底", teachableArts: ["寒霜剑典", "太乙清心咒"], lootTags: ["玄龟重盾", "九宫锁灵大阵盘", "执法令"], disposition: "wary", status: { 好感度: 35, 警惕度: 65 }, attributes: { relation: { name: "好感度", default: 35, min: 0, max: 100 } } },
      { id: "npc_lu_sha", name: "吕煞", description: "玄阴宗南下密探，筑基后期修为，常扮作落魄散修在茶楼巷尾套近乎，专门诱拉缺灵石的好苗子入魔。", tier: "adept", sectId: "xuanyinzong", quirk: "常扮作落魄散修套近乎，专拉缺资源的好苗子入魔", teachableArts: ["血雾隐身符法门", "煞气炼体"], lootTags: ["子母追魂刃", "燃血丹", "玄阴引路符"], disposition: "wary", status: { 好感度: 40, 警惕度: 60 }, attributes: { relation: { name: "好感度", default: 40, min: 0, max: 100 } } },
      { id: "npc_wu_changfeng", name: "吴长风", description: "散修盟名宿，结丹初期修为，草莽散修硬冲结丹活下来的狠角色，奉行活得久才是真本事。", tier: "master", sectId: "sanxiumeng", quirk: "散修出身硬冲结丹，奉行活得久才是真本事", teachableArts: ["御风轻身遁", "大衍炼神诀"], lootTags: ["疾风行云靴", "凝神养魂木", "古洞残图"], disposition: "neutral", status: { 好感度: 50 }, attributes: { relation: { name: "好感度", default: 50, min: 0, max: 100 } } },
      { id: "npc_zheng_xuanji", name: "郑玄机", description: "沧溟拍卖行大管事，结丹后期修为，深不可测，手握高阶以物易物渠道及跨州古宝线索。", tier: "grandmaster", sectId: "cangming", quirk: "坐镇高阶拍卖会以物易物，握有跨州传送与古宝情报", teachableArts: ["周天星斗阵解"], lootTags: ["万年灵乳", "降尘丹", "百宝乾坤戒"], disposition: "neutral", status: { 好感度: 50 }, attributes: { relation: { name: "好感度", default: 50, min: 0, max: 100 } } }
    ],
    startNode: {
      text: "立春晨光穿过青松坊市外街的青瓦檐角，院中石桌上一壶粗茶还冒着微温。你已顺利通过青霜谷外围的灵根勘验，凭家底在坊市安静一隅长租下这间带微弱聚灵阵的小院——整年租金已一次结清，至少一年内不必为房契发愁。贴身储物袋里躺着十五块下品灵石、一本传至炼气十层的入门吐纳玉简，以及三张防身初阶符箓。屋外青松街市早摊渐次热闹起来，隔壁晒药的老邻陈青石刚掀开竹帘，茶楼与悬赏栏方向隐约飘来茶香与议论声。无随身外挂，亦无催命期限，你的长生仙路自这座青瓦小院从容启步。",
      currentTime: "元年 立春",
      currentLocation: "青松坊市·长租小院",
      questStatus: "初入坊市，安顿道途",
      activeNpcs: [],
      choices: [
        { text: "【木火双灵根·药庐学徒】摆正药鼎，研习《青木长春诀》，备妥防身符箓稳健炼丹起步" },
        { text: "【金水双灵根·游剑门徒】拭亮青竹飞剑与磨剑石，参悟《庚金养剑录》，走坊市护卫务实剑修路" },
        { text: "【金土水三灵根·画符世家】铺开黄灵纸与朱砂备好符笔，修习《玄水吐纳经》，以符阵生财周旋" }
      ]
    },
    worldClocks: [
      { id: "clock_blood_mist", title: "血雾禁地开启", category: "opportunity", segments: 8, progress: 0, status: "active", consequence: "血雾禁地外围古禁松动，各大宗门征召炼气十层以上弟子与散修入内采摘百年紫猴花并角逐筑基机缘" },
      { id: "clock_demon_invasion", title: "北境魔道南侵", category: "threat", segments: 10, progress: 0, status: "active", consequence: "玄阴宗联合北境魔修大举南下，青松坊市戒严涨价，正道各宗下达前线征召令" }
    ],
    triggers: [
      {
        id: "T01_herb_apprentice", name: "T01_药庐木火开局", once: true,
        conditions: { location: "青松", contains: ["木火", "药庐学徒", "青木长春诀"] },
        prompt: "主角选定「木火双灵根·药庐学徒」入驻青松小院，在院中摆好基础药鼎、十五块灵石与三张轻木护盾符。请用朴实古典的凡人修仙笔触描写打坐入静、灵草清香与散修老邻陈青石（npc_chen_qingshi）端着粗茶上门闲聊灵草行情的温馨慢热氛围。提示木火灵根在炼丹与灵植检定+1、丹毒累积减缓。",
        grantDossier: {
          addNeigong: [{ id: "art_qingmu_changchun", name: "青木长春诀", sect: "青霜谷", attr: "taiji", layer: 1, summary: "打坐保底进境加一成五，寿元大限增十年；木火灵根修炼可略减丹毒。" }],
          addMartialArts: [{ id: "spell_lingmu_konghuo", name: "灵木控火术", sect: "散修", weapon: "法器", attr: "taiji", layer: 1, summary: "木火双灵根入门小术，兼顾炼丹控火与低阶斗法牵制。", moves: { real: [{ id: "mv_linghuo_zhi", name: "灵火指", summary: "指尖凝出赤青小火苗，炼丹引火与近身御敌皆宜。" }], feint: [{ id: "mv_chanrao_shu", name: "缠绕术", summary: "催生草木藤蔓缠绕对手双足，寻隙脱身或破防。" }] } }],
          addItems: [{ id: "tal_qingmu_hudun", name: "轻木护盾符", qty: 3 }, { id: "mat_qingye_ninglu", name: "青叶草与凝露花", qty: 2 }],
          craftDelta: { alchemy: 15, formation: 3 }
        }
      },
      {
        id: "T02_wandering_sword", name: "T02_游剑金水开局", once: true,
        conditions: { location: "青松", contains: ["金水", "游剑门徒", "庚金养剑录"] },
        prompt: "主角选定「金水双灵根·游剑门徒」安顿青松小院，清点磨剑石、青竹飞剑与十五块灵石家底。请写出御剑试锋的克制实感，并可顺势引出坊市铁铺赤焰门锻师马山河（npc_ma_shanhe）提着烈酒打招呼结交。提示金水灵根在御剑攻伐、炼器与水盾检定+1。",
        grantDossier: {
          addNeigong: [{ id: "art_gengjin_yangjian", name: "庚金养剑录", sect: "赤焰门", attr: "yang", layer: 1, summary: "法力精纯锐利，御使飞剑与金系法器攻伐检定+1。" }],
          addMartialArts: [{ id: "spell_jichu_yujian", name: "基础御剑术", sect: "散修", weapon: "飞剑", attr: "yang", layer: 1, summary: "金水双灵根入门剑诀，以神识御使飞剑并凝水幕护身。", moves: { real: [{ id: "mv_yujian_jici", name: "御剑疾刺", summary: "催动庚金法力御剑破空，直刺敌手破绽。" }], parry: [{ id: "mv_shuimu_xiaodun", name: "水幕小盾", summary: "凝水灵气化作薄幕，格挡低阶飞刃与火弹。" }] } }],
          addGears: [{ id: "eq_qingzhu_feijian", name: "青竹飞剑", slot: "weapon", tier: "1档·下品", gearBonus: 12, autoEquip: true, stats: { atk: 2, rollMod: 1 }, summary: "青竹灵木配寒铁剑脊炼成，耗法力极低，木金灵根御使尤顺手。" }],
          craftDelta: { forging: 15, talisman: 3 }
        }
      },
      {
        id: "T03_talisman_heir", name: "T03_符家三灵开局", once: true,
        conditions: { location: "青松", contains: ["金土水", "画符世家", "玄水吐纳经"] },
        prompt: "主角选定「金土水三灵根·画符世家」入住青松小院，摊开基础符笔、三套黄灵纸朱砂与十五块灵石。请写出研墨净手、试画灵纹的从容专注，并顺势引出散修盟孙老道（npc_sun_laodao）路过早市吆喝引路。提示三灵根在画符、阵法与神识探查检定+1。",
        grantDossier: {
          addNeigong: [{ id: "art_xuanshui_tuna", name: "玄水吐纳经", sect: "散修盟", attr: "yin", layer: 1, summary: "法力回复绵长，催动水盾与画符时法力损耗明显减轻。" }],
          addMartialArts: [{ id: "spell_xiaowuxing", name: "散修小五行术", sect: "散修盟", weapon: "符箓", attr: "yin", layer: 1, summary: "坊市散修广为流传的低阶五行小术，攻守均衡耗灵少。", moves: { real: [{ id: "mv_shuijian_shu", name: "水箭术", summary: "凝结数道锐利水箭远程试探与牵制。" }], parry: [{ id: "mv_houtu_lingdun", name: "厚土灵盾", summary: "借土行灵气凝成方寸灵盾，护住周身要害。" }] } }],
          addItems: [{ id: "mat_huangzhi_zhusha", name: "黄灵纸与妖兽朱砂", qty: 3 }, { id: "tal_jingang", name: "金刚符", qty: 2 }],
          craftDelta: { talisman: 15, formation: 12 }
        }
      },
      {
        id: "T04_courtyard_meditation", name: "T04_小院布阵闭关", once: false,
        conditions: { location: "小院", contains: ["闭关", "打坐", "吐纳", "聚灵阵", "修炼"] },
        prompt: "主角在长租青瓦小院内关闭门户静心打坐吐纳（若已购置小聚灵阵盘则可耗少许灵石激活阵眼，进境额外提升且全程免受低阶散修打扰）。请写出灵气一丝丝归入丹田的漫长扎实积累感，在 attributeChanges 中稳步微增 neili，避免一步登天。"
      },
      {
        id: "T05_alchemy_talisman_craft", name: "T05_百艺开炉画符", once: false,
        conditions: { contains: ["炼丹", "开炉", "炼器", "锻造", "画符", "制符", "布阵", "药鼎", "符笔", "黄龙丹", "火弹符", "神行符"] },
        prompt: "主角携灵草、器胚或黄灵纸朱砂在院内开炉炼丹、锻造修器、执笔画符或演练阵盘（按寻常难度检定）。产出须严格遵守当前修仙百艺档位门槛：初窥/入门仅触及一阶低品丹、下品法器修补与初阶符；熟练方可稳出黄龙丹/上品法器雏形/中阶符；精通方触筑基辅助丹与伪法宝。无论成败皆可通过 dossierChanges.craftDelta 记录火候进境（下签损炉亦可悟火候 +1~+3，中/上签 +2~+8），并诚实扣除原材料。"
      },
      {
        id: "T06_safe_bounty_errand", name: "T06_坊市安全委托", once: false,
        conditions: { contains: ["悬赏", "委托", "跑腿", "护商", "除虫", "抄录", "药园"], attributes: { neili: { "<": 100 } } },
        prompt: "青松坊市悬赏栏张贴着药园驱虫、短途护商、抄录玉简、代守丹铺等寻常难度安全活计（许晚晴或周明远常有此类差事）。低风险稳步赚取 8~15 下品灵石与少许道号声望，绝不无故强行塞入结丹老怪埋伏。"
      },
      {
        id: "T07_morning_market_find", name: "T07_早市地摊捡漏", once: true,
        conditions: { contains: ["早市", "地摊", "捡漏", "摊位", "玉简", "淘宝"], attributes: { comprehension: { ">=": 20 } } },
        prompt: "天色微明时主角逛青松早市地摊（孙老道或散修旧货摊），神识扫过一堆破铜烂铁时忽觉一块斑驳古修残缺玉简灵纹尚存。耗 15~30 灵石拿下后需经神识检定研读，过关可领悟《龟息敛气法》或古传丹方残篇。",
        grantDossier: { addItems: [{ id: "curio_guxiu_yujian", name: "古修残缺玉简", qty: 1 }] }
      },
      {
        id: "T08_teahouse_rumor", name: "T08_茶楼听风结交", once: false,
        conditions: { contains: ["茶楼", "喝茶", "听风", "打听", "消息", "田老四"] },
        prompt: "青松茶楼二楼散修云集，主角花一两块下品灵石请田老四（npc_tian_laosi）或老邻陈青石喝茶，套问近来坊市灵草丹符行情涨跌、三年小拍卖会压轴拍品、或荒野妖兽出没预警，可降低后续外出遇险概率。"
      },
      {
        id: "T09_triennial_mini_auction", name: "T09_青松三年小拍卖", once: false,
        conditions: { contains: ["拍卖", "竞拍", "竞价", "小拍卖会"], attributes: { silver: { ">=": 50 } } },
        prompt: "三年一度的青松小拍卖会启幕，周明远与外地商修主持拍席。拍品常见 2 档法器（金光砖、灰雾敛息斗篷）、清灵洗髓丹或百年灵草。请写出现场灵石加价的克制博弈感，并提醒：若高调砸钱露白，散场后易招贪财散修尾随。"
      },
      {
        id: "T10_detox_meditation", name: "T10_清毒调息祛丹毒", once: false,
        conditions: { contains: ["逼毒", "清毒", "丹毒", "洗髓", "调息", "祛毒"], attributes: { injury: { ">=": 25 } } },
        prompt: "体内丹毒/道伤沉积偏高，若放任不管将锁死小境界突破且突破检定附加-1。主角闭关运转行气逼毒，或服用百药堂清灵洗髓丹，可清除 15%~20% 丹毒与道伤，令经脉重归澄澈。"
      },
      {
        id: "T11_outer_sect_induction", name: "T11_外门试炼拜宗", once: true,
        conditions: { contains: ["拜宗", "拜入", "入宗", "外门", "青霜谷", "赤焰门", "百药堂", "玄阴宗"], attributes: { neili: { ">=": 30 } } },
        prompt: "青霜谷赵严、赤焰门严烈门下、百药堂宋清虚或玄阴宗吕煞各自收拢门人。严格校验单宗门锁：若主角当前尚未拜入四大宗门，过关后可通过 sectChange 正式拜入一宗为外门弟子（散修盟不占单宗门锁），领外门月例与入门器物。"
      },
      {
        id: "T12_blood_mist_expedition", name: "T12_血雾禁地征召", once: true,
        conditions: { contains: ["血雾禁地", "禁地", "征召", "紫猴花", "秘境"], attributes: { neili: { ">=": 65 } } },
        prompt: "血雾禁地外围禁制松动，各宗炼气后期弟子与持名额散修纷纷结队或独行入内。禁地内毒瘴暗伏、同阶夺宝凶险万分（险事检定）。成则有机会采获炼制筑基丹核心主药「百年紫猴花」或夺得带印记的无名储物袋。",
        grantDossier: { addItems: [{ id: "mat_zihouhua", name: "百年紫猴花", qty: 1 }, { id: "curio_wuming_chuwudai", name: "无名储物袋（带印记）", qty: 1 }] }
      },
      {
        id: "T13_foundation_breakthrough", name: "T13_炼气圆满冲筑基", once: true,
        conditions: { contains: ["筑基", "冲关", "破境", "筑基丹"], attributes: { neili: { ">=": 90 } } },
        prompt: "主角气海充盈至炼气大圆满，准备化气为液冲击筑基期。无筑基丹强冲为绝险，服筑基丹则降为险事且检定+2；成功则正式跨入筑基初期，通过 attributeMaxChanges 扩展 lingli、neili 与 hp 上限，并将 lifespan 寿元上限抬升至 220 年！"
      },
      {
        id: "T14_inner_sect_promotion", name: "T14_晋升内门赐洞府", once: true,
        conditions: { contains: ["内门", "洞府", "晋升", "功法"], attributes: { neili: { ">=": 100 } } },
        prompt: "既已成就筑基（或在禁地立下大功），若主角身在四大宗门中，可依宗门规矩晋升内门弟子（sectChange: promote），获赐独立灵脉洞府并择修本宗筑基上品功法（如青霜谷《寒霜剑典》或百药堂《枯荣生生经》）。"
      },
      {
        id: "T15_golden_core_breakthrough", name: "T15_筑基假丹冲结丹", once: true,
        conditions: { contains: ["结丹", "金丹", "降尘丹", "凝金丹", "假丹"], attributes: { neili: { ">=": 280 } } },
        prompt: "筑基后期臻至假丹圆满，主角闭生死关冲击结丹大道。此关受煞气 karma 与丹毒 injury 负修正影响；备齐降尘丹、凝金丹与静心清神符可稳住灵台防心魔反噬。功成则晋入结丹初期，通过 attributeMaxChanges 扩展 lingli、neili 与 hp 上限，寿元大限跃升至 500 年，可温养 4 档本命法宝。"
      },
      {
        id: "T16_honorable_graduation", name: "T16_结丹功成出师", once: true,
        conditions: { contains: ["出师", "客卿", "自立", "辞宗"], attributes: { neili: { ">=": 300 } } },
        prompt: "正道宗门修士既已结丹成尊，按门规可体面申请出师转为自由客卿长老（sectChange: graduate）。此举和平解除单宗门锁，既保有旧宗人脉与药铺、炼器便利，又免涨追杀风声。"
      },
      {
        id: "T17_imprint_erasure_fence", name: "T17_法器抹印与销赃", once: false,
        conditions: { contains: ["抹印", "印记", "销赃", "鬼市", "胡三娘", "储物袋"] },
        prompt: "主角手中获有带残存神识印记的储物袋或法器。若布设隔绝敛气阵盘并通过神识检定抹除印记方可安全自用；或悄然潜入地下鬼市找蒙面胡三娘（npc_hu_sanniang）折价销赃；若未经抹印直接佩戴招摇过市，数回合后必招原主同门循迹追杀。"
      },
      {
        id: "T18_concealed_bait_ambush", name: "T18_敛息藏拙钓鱼", once: false,
        conditions: { contains: ["敛息", "藏拙", "龟息", "钓鱼", "劫修", "斗篷"] },
        prompt: "主角穿戴灰雾敛息斗篷或运转《龟息敛气法》刻意压低显露修为出坊市行走，果然引来误判底细的贪婪劫修半道拦路。识破阵势后可雷霆反杀夺宝（煞气 karma 微增），亦可拍一张神行符飘然远遁避祸。"
      },
      {
        id: "T19_sect_betrayal_purge", name: "T19_叛宗清理门户", once: false,
        conditions: { contains: ["叛宗", "叛逃", "清理门户", "执法堂"], attributes: { notoriety: { ">=": 50 } } },
        prompt: "主角未达结丹便强行叛出师门，或残杀同门行迹败露！单宗门锁强行崩断但追杀风声 notoriety 暴涨，立刻引来执法堂锁魂追索，青霜谷韩无咎（npc_han_wujiu）或赤焰门好战长老随时可能在坊市外堵门问罪。"
      },
      {
        id: "T20_demon_invasion_summon", name: "T20_魔道南侵征召令", once: false,
        conditions: { contains: ["魔道", "南侵", "征召令", "前线", "玄阴宗", "军功"], attributes: { neili: { ">=": 80 } } },
        prompt: "北境魔道玄阴宗举兵南侵风声压境，青松坊市戒严、丹药符箓齐涨。正道三宗下达前线征召令（赴战赚军功可兑换结丹灵物，抗命视作叛宗）；散修盟亦可在大后方倒卖军需或接护卫急活，风起云涌之际各自寻觅生路。"
      }
    ],
    storyNodes: {}
  }
];
