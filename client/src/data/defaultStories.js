import jiuyinMortalStory from '../../../server/stories/jiuyin_mortal.json' with { type: 'json' };
import fanrenXiuxianStory from '../../../server/stories/fanren_xiuxian.json' with { type: 'json' };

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
  jiuyinMortalStory,
  fanrenXiuxianStory
];
