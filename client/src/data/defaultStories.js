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
  }
];
