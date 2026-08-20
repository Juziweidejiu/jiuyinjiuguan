# 🎲 L-TRPG Engine (大模型驱动沉浸式跑团与 AI 插画游戏引擎)

<p align="center">
  <strong>一款基于大语言模型（LLM）+ 本地 ComfyUI 扩散生图模型驱动的无状态沉浸式文字 RPG 与酒馆剧本引擎</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-v18.0%2B-green.svg" alt="Node.js" />
  <img src="https://img.shields.io/badge/React-19-blue.svg" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-purple.svg" alt="Vite" />
  <img src="https://img.shields.io/badge/ComfyUI-Supported-orange.svg" alt="ComfyUI" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-brightgreen.svg" alt="Cross Platform" />
</p>

---

## 🌟 核心特性概览

### 1. 🎭 智能 AI 导演（Game Master）
- **纯自由自然语言交互**：告别死板预设分支，支持玩家输入任意即兴行动与对话；
- **自愈式 JSON 状态机**：AI GM 实时推演输出生动的叙事文本（`storyText`）、玩家/NPC 属性变动（`attributeChanges`）以及场景视觉描述（`imagePrompt`）；
- **推理模型全兼容**：自适应 DeepSeek-R1、OpenAI o1/o3-mini 等思维链模型，自动剥离 `<think>` 思考过程并自愈残缺 JSON。

### 2. 🎨 本地 ComfyUI 场景插画与视觉渲染系统
- **对话气泡一键绘图**：在开局叙事与每幕剧情气泡下方一键点击 **`🎨 绘制本幕插图`**；
- **🧠 插画专家 LLM 提示词合成器**：多维深度综合 **剧本世界观**、**当前时空环境**、**在场角色装备与神态** 及 **当幕剧情动作**，自动生成顶级纯英文 Diffusion Prompt；
- **纯英文语义降级防呆**：彻底避免由于原始中文 Token 导致 SDXL 扩散模型坍缩为无关肖像（如古装人像）；
- **全屏 Lightbox 预览与下载**：支持高清大图全屏缩放、Prompt 查阅与一键保存；
- **双工作流模式**：
  - **⚙️ 标准通用配置**：支持模型切换（自动检测已安装模型）、快速尺寸预设、采样步数（8步极速/12步推荐/20步精细）、采样器与 CFG 微调；
  - **🛠️ 自定义 API 工作流 JSON**：支持直接粘贴或一键导入在 ComfyUI 导出的任意复杂工作流（包含 LoRA、ControlNet、面部修复等），系统自动注入场景 Prompt！

### 3. 📝 酒馆风格可视化剧本工坊 (Story Creator)
- **零代码可视化创建剧本**：类似 SillyTavern 酒馆体验，支持在 UI 中直观配置剧本世界观、主角属性、预设 NPC 状态与开局叙事；
- **Silly Tavern 风格软触发器 (Triggers)**：支持配置时空条件（如“暴雨深夜”）、数值条件（如“理智 < 30”）、关键词条件（包含特定词汇），当条件满足时作为隐藏上下文自然注入 GM 推演；
- **游戏内触发器实时 Logs**：当触发器被激活时，实时在对话流中展示醒目的事件激活提示。

### 4. ⏱️ 实时 HUD 仪表盘与上下文智能压缩
- **动态状态追踪器 (World State Tracker)**：实时同步当前时间流逝、地点变迁、任务目标与 NPC 好感度/在场角标；
- **超长会话渐进式摘要压缩**：历史记录超长时自动滚动合并压缩，确保持续几十轮对话依然保持极佳上下文记忆与响应速度。

---

## 🚀 极速一键启动 (全平台兼容)

本项目提供了 **100% 兼容 Windows、macOS 和 Linux** 的全自动一键启动套件，自动检查环境、安装依赖并拉起前后端服务：

### 🍏 macOS / Linux 用户
在终端执行：
```bash
./start.sh
```
或：
```bash
npm start
```

### 🪟 Windows 用户
- 在文件资源管理器中 **直接双击 `start.bat`** 即可启动！
- 或在命令行中运行：
```cmd
start.bat
```

启动完成后，程序会自动为您打开浏览器并访问：👉 **[http://localhost:5173/](http://localhost:5173/)**

---

## ⚙️ 游戏设置指南

进入游戏后，点击顶部导航栏右上角的 **`⚙️ 设置`**：

### 1. 🤖 大模型配置 (LLM Director)
- **API Key**：填入您的 API 密钥（推荐使用 [OpenRouter](https://openrouter.ai/) 获取，亦支持 OpenAI、DeepSeek、硅基流动或本地 Ollama）；
- **Base URL**：例如 `https://openrouter.ai/api/v1` 或 `https://api.deepseek.com/v1`；
- **Model Name**：推荐 `google/gemini-2.5-flash`、`deepseek/deepseek-chat` 或 `openai/gpt-4o`。

### 2. 🎨 ComfyUI 本地配图配置
- **ComfyUI 服务地址**：默认 `http://127.0.0.1:8188`（点击 **`🔍 测试连接`** 可实时检测在线状态并自动列出本地全部 Checkpoint 模型）；
- **标准模式**：
  - **Checkpoint 模型**：下拉选择本地模型（如 `sd_xl_base_1.0.safetensors`）；
  - **采样步数**：点击快捷预设 **`8 步(极速)`** / **`12 步(推荐)`** / **`20 步(精细)`**；
  - **画面比例**：支持 `512x512`（极速）、`768x768`（高清）、`832x1216`（竖屏 9:16）等；
- **自定义 API 工作流模式**：
  - 支持直接粘贴在 ComfyUI 导出的 API 格式工作流 JSON，或点击 **`📁 导入文件`** 一键载入。

---

## 📁 项目目录结构

```
trpg_frame/
├── start.mjs                  # Node.js 原生跨平台一键启动器 (Win/Mac/Linux)
├── start.sh                   # macOS / Linux 一键启动入口
├── start.bat                  # Windows 双击一键启动批处理
├── package.json               # 根项目配置与 npm 脚本
├── README.md                  # 项目详细文档
├── server/                    # 后端 Express API 服务 (端口: 3001)
│   ├── index.js               # 后端主控：LLM 导演推演、触发器评估、ComfyUI 代理
│   ├── stories/               # 剧本库 (JSON 格式，支持可视化工坊即时保存)
│   ├── utils/
│   │   └── storyParser.js     # Markdown / JSON 剧本解析器
│   └── test/
│       └── llm.test.js        # 自动化测试套件 (包含 29 项完整单元与集成测试)
└── client/                    # 前端 Vite + React 19 应用 (端口: 5173)
    ├── vite.config.js         # 前端代理配置 (将 /api 自动转发至 3001)
    └── src/
        ├── App.jsx            # 游戏主控制台、聊天流、插画 Lightbox、剧本工坊入口
        ├── index.css          # Cyberpunk 霓虹发光与 HUD 终端样式
        ├── components/
        │   ├── StoryCreator.jsx  # 酒馆风格可视化剧本工坊
        │   ├── StatusPanel.jsx   # 侧边栏属性、时空状态机与 NPC 监控面板
        │   └── SettingsModal.jsx # 大模型与 ComfyUI 双模设置面板
        └── utils/
            └── storage.js        # localStorage 配置持久化
```

---

## 📖 剧本创作与触发器指南

您可以在游戏中点击顶部 **`✨ 剧本工坊`** 进行全图形化编辑，也可直接在 `server/stories/` 目录下编写 JSON 文件。

### 完整 JSON 剧本规范示例：

```json
{
  "id": "cyberpunk_template",
  "title": "赛博朋克：霓虹深处",
  "description": "2088年夜之城地下黑诊所与义体改造的黑暗世界。",
  "globalAttributes": [
    { "key": "sanity", "name": "理智", "default": 100, "min": 0, "max": 100 },
    { "key": "implants", "name": "义体负荷", "default": 20, "min": 0, "max": 100 }
  ],
  "npcTemplates": [
    {
      "id": "k",
      "name": "老K",
      "description": "黑市义体医生，机械臂，电子义眼植入",
      "attributes": {
        "favor": { "name": "好感度", "default": 60, "min": 0, "max": 100 }
      }
    }
  ],
  "startNode": {
    "text": "暴雨深夜，在弥漫着消毒水与机油味的地下黑诊所里，老K递给你一个未知芯片，低声说：'这里有件关乎你命门的好差事，敢接吗？'"
  },
  "triggers": [
    {
      "id": "insanity_hallucination",
      "name": "理智崩溃事件",
      "once": true,
      "conditions": {
        "attributes": {
          "sanity": { "<": 30 }
        }
      },
      "prompt": "【⚠️ 触发器已激活】主角理智低于30，视野出现剧烈霓虹乱码与杂音幻觉。请 GM 在本幕剧情中展现其精神混乱，并进一步扣减5点理智。"
    },
    {
      "id": "keyword_trap",
      "name": "芯片解密伏击",
      "once": true,
      "conditions": {
        "keywords": ["解密", "读取芯片", "接入插槽"]
      },
      "prompt": "【⚠️ 触发器已激活】玩家尝试读取芯片，触发了军用冰壁防御反噬。请 GM 描写诊所警报大作，并扣减义体负荷与血量。"
    }
  ]
}
```

---

## 🧪 自动化测试

项目内建完备的自动化测试套件，全面覆盖剧情推演、状态追踪、触发器判定、ComfyUI 工作流构建与提示词合成器：

```bash
# 运行后端全量自动化测试
npm run test --prefix server

# 运行前端生产编译构建检查
npm run build --prefix client
```

---

## 📄 开源许可证

本项目基于 [MIT License](LICENSE) 开源发布。
欢迎提交 Issue 和 Pull Request 共建更强大、更具沉浸感的 AI TRPG 引擎！
