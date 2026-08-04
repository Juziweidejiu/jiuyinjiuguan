# L-TRPG Engine (大模型驱动文字 RPG 引擎框架)

L-TRPG 是一款完全解耦、无状态（Stateless）设计、由大模型扮演 **Game Master (GM)** 驱动剧情推演的文字 RPG 游戏引擎。该框架融合了“静态脚本走向”与“动态 AI 自由演绎”，并集成了状态 HUD 追踪面板、存档读档、Silly Tavern 风格的突发事件软触发系统、超长上下文对话摘要压缩、以及针对思考推理型模型（如 DeepSeek-R1）的专属净化自愈机制。

---

## 1. 核心功能特性

- **🎭 GM 剧情推演 (AI GM Deduction)**：整合剧本走向与玩家的即兴行动，由 AI 扮演 GM 实时输出包含新剧情叙述、属性改变建议、临时新 NPC 登场、以及推荐行动分支的规范结构化 JSON。
- **⚡️ Silly Tavern 风格“软触发”（Context Injection）**：告别传统的硬性逻辑跳转，当玩家属性越界、提到特定词汇或处于特定时空时，系统会自动捕获对应的剧情片段与演绎指示，作为**隐藏上下文**注入 GM 的 Context 中，由大模型在文字叙述与属性变动中进行最自然的剧情编织。
- **⏱️ 世界状态追踪器 (World State Tracker)**：配有独立的轻量状态提取器，实时对剧情中发生的时间流逝、地点变迁、任务状态以及 NPC 在场状态（绿点角标 HUD）进行同步提取并渲染在仪表盘上。支持独立模型配置（例如主模型使用 DeepSeek/Gemini，追踪器使用更快速便宜的 Flash 模型）。
- **🧬 推理模型自适应 (Self-Correction & Self-Healing)**：自动识别 DeepSeek-R1 或 o1/o3-mini 等思维链模型，自动剔除可能导致接口 400 报错的 `response_format` 字段，并在提取时利用强力正则自动剥离 `<think>` 思考过程，对残缺 JSON 实施专有补齐自愈。
- **📂 多剧本独立存档与自动保存**：前端具备自动保存机制，在退出或切换剧本时，自动在浏览器 `localStorage` 中将玩家血量、背包、剧情历史、触发历史进行多剧本隔离存档，支持一键保存与读取。

---

## 2. 目录结构

```
trpg_frame/
├── package.json               # 根目录配置：集成 concurrently 一键联调启动命令
├── README.md                  # 本使用说明文档与剧本编写指南
├── server/                    # Node.js Express 后端服务
│   ├── package.json           
│   ├── index.js               # 后端主控逻辑：路由分发、属性更新与 LLM 拼装
│   ├── stories/               # 静态剧本库 (支持 .json)
│   ├── utils/
│   │   └── storyParser.js     # Markdown 剧本编译器 (YAML + 多分支语法解析)
│   └── test/                  # 自动化测试 (story.test.js, llm.test.js)
└── client/                    # Vite React 前端客户端 (HUD 终端风格)
    ├── package.json           
    ├── vite.config.js         # 前端代理配置 (转发 /api 转发至 3001 端口)
    └── src/
        ├── App.jsx            # 游戏主界面与核心状态调度控制台
        ├── index.css          # 全局 Cyberpunk 暗色调 HUD 终端 CSS 变量与动画系统
        ├── components/
        │   ├── StatusPanel.jsx   # 侧边栏主角属性进度条与 NPC 监控面板
        │   └── SettingsModal.jsx # API 密钥、主模型与状态追踪模型设置面板
```

---

## 3. 📖 故事剧本编写指南

引擎支持 **JSON** 格式剧本以及 **Markdown** 格式剧本的导入与读取。

### 3.1 JSON 剧本编写规范（推荐）

JSON 格式是引擎的核心标准，适用于定义包含复杂属性、预设 NPC 状态以及突发事件软触发器的深度剧本。

#### 完整字段解析

```json
{
  "id": "cyberpunk_template",            // 剧本唯一标识 (英文字母/下划线)
  "title": "剧本名称",
  "description": "剧本的背景描述，大模型会基于它理解当前世界的画风和格调",
  "globalAttributes": [
    // 定义主角的初始属性、上下限，以及在侧边栏 HUD 的展示名称
    {"key": "sanity", "name": "理智", "default": 100, "min": 0, "max": 100},
    {"key": "implants", "name": "义体负荷", "default": 10, "min": 0, "max": 100}
  ],
  "npcTemplates": [
    // 预设的 NPC 列表
    {
      "id": "npc-k",
      "name": "老K",
      "description": "黑市义体医生",
      "attributes": {
        // NPC 的自定义好感度或存活属性
        "relation": {"name": "好感度", "default": 60, "min": 0, "max": 100}
      }
    }
  ],
  "startNode": {
    // 游戏开局的第一幕内容
    "text": "你睁开眼，霓虹光穿过破窗，老K正抽着合成烟看着你...",
    "choices": [
      // 玩家可以选择的静态剧情分支 (触发后跳转到对应的 storyNodes 键)
      {"text": "接过老K递来的义体芯片", "nextNodeId": "accept_chip"},
      {"text": "警惕地推开芯片", "nextNodeId": "reject_chip"}
    ]
  },
  
  // 🎭 Silly Tavern 风格软触发器 (重要，详见第 4 节)
  "triggers": [
    {
      "id": "insanity_event",
      "once": true,
      "conditions": {
        "attributes": {
          "sanity": { "<": 30 }
        }
      },
      "prompt": "主角由于理智低于30，产生严重幻觉。请GM在推演中展示耳鸣与视野乱码，并扣减其5点理智度。"
    }
  ],

  // 固定的剧本分叉故事树 (当走向这些固定节点时会强制执行其 effects 修改属性)
  "storyNodes": {
    "accept_chip": {
      "text": "芯片插进脖颈，一阵火辣的痛楚传来，系统自检度提升。",
      "effects": {
        "player": { "implants": 15, "sanity": -10 }
      }
    },
    "reject_chip": {
      "text": "老K耸了耸肩，把芯片塞回了口袋：'随便你，但追杀你的荒坂特工已经快到后巷了。'",
      "effects": {
        "player": { "sanity": -5 }
      }
    }
  }
}
```

---

### 3.2 Markdown 剧本编写规范

如果您希望快速搭建剧本框架，也可以使用 Markdown 编写，再由引擎的 `storyParser.js` 编译器一键转化并导入系统。

#### Markdown 语法模板格式

```markdown
---
title: "修仙大劫"
description: "天道崩塌，魔劫降临，你作为宗门弟子需要作出生死选择。"
attributes:
  - key: "qi"
    name: "气血"
    default: 100
    min: 0
    max: 100
  - key: "mana"
    name: "内力"
    default: 50
    min: 0
    max: 100
npcs:
  - id: "master"
    name: "清虚仙子"
    description: "冷若冰霜的年轻师尊。"
    favorability: 20
triggers:
  - id: "low_mana_alert"
    once: true
    attr_mana_<: 15                      // 👈 支持通过 [attr]_[key]_[操作符] 声明属性阈值条件
    prompt: "主角气海枯竭，请GM在本次推演中特别描述主角的虚弱，并扣除10点气血。"
  - id: "backdoor_alert"
    once: true
    contains: "藏经阁"                   // 👈 支持使用 contains 声明包含特定文字时触发
    prompt: "主角走近了藏经阁，触发了荒废的守护阵法。请GM推演法阵激活动作。"
---

## start
天空中裂开一道血红色的缝隙，无数魔物蜂拥而至。师尊飞剑横空，对你疾呼：“徒儿，随我御敌还是去藏经阁？！”
- [前往藏经阁](--> library)            // 👈 - [选项文本](--> 目标节点ID) 表示选择分支
- [与师尊并肩作战](--> fight)

## library
你跑进藏经阁，四周静悄悄的，魔物的嘶吼逐渐逼近。
- qi: -10                              // 👈 - [属性名]: [值] 表示该节点运送扣减
- [翻找秘籍](--> find_scroll)
- [反悔折返](--> start)

## fight
你御起飞剑冲上云霄！清虚仙子大吃了一惊。
- mana: -15
+ npcs: master: favorability: 15       // 👈 + npcs: [id]: [属性]: [值] 表示修改NPC属性
```

---

## 4. 🎭 Silly Tavern 风格软触发器机制

所谓**“软触发” (Context Injection)**，指的是当玩家的当前属性、文字输入、位置或时间符合设定阈值时，不强制劫持游戏或生硬跳转节点，而是将配置好的 `prompt`（剧情细节和额外要求）**隐式且自然地融入到大模型 GM 的系统提示词中**，交由大模型的演义大脑自动消化并推演。

### 4.1 属性触发条件 (Attributes Comparison)
支持以下最直观的数学操作符对玩家当前的某项全球属性进行判断：
- **`<`**：小于（例如 `{"sanity": { "<": 30 }}`）
- **`>`**：大于（例如 `{"qi": { ">": 80 }}`）
- **`<=`**：小于等于（例如 `{"mana": { "<=": 10 }}`）
- **`>=`**：大于等于（例如 `{"implants": { ">=": 80 }}`）
- **`=`** / **`==`**：等于（例如 `{"level": { "=": 5 }}`）

### 4.2 包含词触发条件 (Keyword / Phrase Matching)
支持检查玩家输入的动作或对话内容中，是否包含特定的某段敏感文字：
- **单关键词包含**：
  ```json
  "conditions": { "contains": "荒坂" }
  ```
- **多关键词 OR 匹配（包含其中任意一个即触发）**：
  ```json
  "conditions": { "contains": ["后巷", "死胡同", "胡同", "小巷"] }
  ```

### 4.3 once 条件约束
- `once: true`：事件一旦被注入大模型并写入 triggered 记录，以后即使条件依然满足，也绝对不会重复注入大模型，通常用于偶发性的剧情大转折。
- `once: false`（默认）：只要玩家一直维持着低理智或处在特定词的触发中，大模型就会反复收到隐式提示（例如“在脑海中不断听到奇怪的支配者耳鸣”），直到玩家摆脱了低属性区间。

---

## 5. 本地开发与启动联调

### 5.1 环境要求
- **Node.js**：推荐使用 v18 或更高版本（因为包含原生内置 `fetch` 和测试套件）。

### 5.2 依赖部署
在项目根目录下运行一键安装脚本，即可自动前往 `client` 和 `server` 完成各自全部依赖的拉取：
```bash
npm run install:all
```

### 5.3 启动开发服务器
运行以下命令，将通过 `concurrently` 同时启动前端 dev（Vite，默认 [http://localhost:5173](http://localhost:5173)）和后端服务器（Express，默认 [http://localhost:3001](http://localhost:3001)）。
```bash
npm run dev
```

### 5.4 自动化单元测试
本框架在后端配备了极轻量、免除冗余依赖的 Node.js 原生测试框架 `node:test`，验证属性更新、大模型 fallback 触发、摘要合并等逻辑。在根目录下运行即可执行测试：
```bash
npm run test --prefix server
```

---

## 6. 🏆 跑团与创作建议

- **给 AI 注入灵魂**：大模型 GM 在生成剧情时会严格遵守您在 JSON/Markdown 剧本里设定的 `description`（背景描述）以及突发事件里的 `prompt`，想要写出高质量、有厚重感的故事，建议在此处把环境、NPC 的说话风格以及要表现的意境写得尽可能丰满。
- **让状态追踪器分工**：在游戏界面侧边栏顶部，有时空与任务 HUD，您可以在“⚙️ 设置”面板里单独为追踪器（Tracker）配置更小、响应更快的模型（如 `gemini-2.5-flash` 或 `gpt-4o-mini`），因为追踪器只需要结构化提取状态，不需要文学创作，这样可以大幅提升提取的速率和准确度。
