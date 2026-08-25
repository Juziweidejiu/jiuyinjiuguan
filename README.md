# 🎲 L-TRPG Engine (ST-Light)

<p align="center">
  <a href="#english">English</a> | <a href="#chinese">简体中文</a>
</p>

<p align="center">
  <strong>The Modern, Lightweight SillyTavern Alternative for AI RPGs, Interactive Lorebooks & Storytelling with Local ComfyUI Scene Illustrations.</strong>
  <br/>
  <strong>更轻、更快、更现代的轻量级 AI 酒馆与跑团引擎（ST-Light）：原生内置 GM 状态机、本地 ComfyUI 插画与局域网多端云同步。</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/SillyTavern-Lightweight%20Alternative-blueviolet.svg" alt="ST Light" />
  <img src="https://img.shields.io/badge/Node.js-v18.0%2B-green.svg" alt="Node.js" />
  <img src="https://img.shields.io/badge/React-19-blue.svg" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-purple.svg" alt="Vite" />
  <img src="https://img.shields.io/badge/ComfyUI-Supported-orange.svg" alt="ComfyUI" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-brightgreen.svg" alt="Cross Platform" />
  <img src="https://img.shields.io/badge/Mobile-Responsive-ff69b4.svg" alt="Mobile Ready" />
  <img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License" />
</p>

---

<a name="english"></a>
## 🌐 English Documentation

### ⚔️ Why ST-Light vs. Traditional SillyTavern?

| Feature / Dimension | Traditional SillyTavern (ST) | L-TRPG Engine (ST-Light) |
|---|---|---|
| 🚀 **Setup & Startup** | Heavy & complex (Termux/Node setup, reverse proxies, extra ports) | **Zero-Config 1-Click Launch**: Native `start.bat` / `start.sh`, out-of-the-box in seconds |
| 🎭 **TRPG & State Tracking** | Primarily 1-on-1 chat; RPG state tracking requires complex regex & scripts | **Built-in Self-Healing GM Director**: Dynamic HP/Sanity bars, inventory, NPC affection, time & location state machine |
| 🎨 **Scene Illustrations** | Requires complex SD WebUI extension setups; prompts often polluted | **Native ComfyUI Expert Pipeline**: Multi-dimensional prompt synthesizer + Uncensored dramatic prompt policy |
| 📱 **Mobile & Multi-Device** | Tedious mobile setup, separate auth proxies & file syncing | **LAN Cloud Sync & Zero-Auth Mobile**: Scan/visit on phone, auto-inherits PC API keys & cloud saves |
| ⚡ **Performance & UX** | Heavy memory footprint, cluttered UI with 100+ buttons | **Blazing Fast (<100ms UI, ~2.5s turn turnaround)**: Modern Cyberpunk HUD without cognitive fatigue |
| 📝 **Lorebook & Triggers** | Lorebook JSON syntax learning curve | **Visual Story Creator & Soft Triggers**: Interactive UI for worldbuilding, character matrices, and condition triggers |

---

### 🌟 Core Highlights

1. **🎭 Intelligent AI Game Master (Director LLM)**
   - **Open-Ended Natural Language Gameplay**: No rigid pre-scripted choices; players can type any improvised action, dialogue, or strategy.
   - **Self-Healing JSON State Machine**: The Director LLM dynamically outputs vivid narrative text (`storyText`), player/NPC attribute mutations (`attributeChanges`), and visual scene prompts (`imagePrompt`).
   - **Reasoning Model Compatibility**: Native support for DeepSeek-R1, OpenAI o1/o3-mini, and standard models with automatic `<think>` scrubbing and corrupted JSON repair.
   - **Single-Turn Inline Rollback & Re-Roll**: Edit previous actions directly in the chat bubble and re-generate the story branch on the fly.

2. **🎨 Local ComfyUI Scene Illustration & Visual Synthesis**
   - **One-Click Visual Generation**: Generate high-definition scene illustrations for opening narrations and story turns.
   - **🧠 Prompt Synthesizer LLM**: Context-aware prompt generation synthesizing story lore, spatio-temporal atmosphere, active character equipment, and action dynamics into optimized English Diffusion Prompts.
   - **Uncensored Dramatic Fidelity**: Prompts faithfully reflect intense, noir, dark fantasy, or gothic story themes without excessive censorship filtering.
   - **Dual Workflow Modes**:
     - *Standard Mode*: Model selector (auto-discovers local checkpoints), quick aspect ratio presets (512x512, 768x768, 832x1216 9:16, 1216x832 16:9), sampling steps (8/12/20), and CFG guidance.
     - *Custom API Workflow JSON*: Directly paste or import any exported ComfyUI API JSON (including LoRAs, ControlNet, etc.) with automatic prompt slot injection.
   - **Full-Screen Lightbox**: High-res zoom, prompt inspection, and one-click image download.

3. **📝 SillyTavern-Style Visual Story & Lorebook Workshop (Story Creator)**
   - **Visual Script Authoring**: Create custom worlds, define protagonist stats, NPC rosters, and opening acts in a dedicated visual GUI.
   - **Soft Triggers System**: Configure state-based (e.g. `Sanity < 30`), keyword-based, or temporal conditions that silently inject GM context when satisfied.
   - **Real-Time Trigger Event Logs**: Visual notification badges in the dialogue stream when soft triggers fire.

4. **📱 Multi-Device LAN Synchronization & Mobile Optimization**
   - **LAN Cloud Saves & Shared Config**: Automatic server-side persistence (`server/saves/`) allowing instant game resume from PC to phone without manual API key entry.
   - **Mobile Drawer HUD**: Responsive layout with a slide-out status panel, touch-friendly navigation, and zero screen obstruction.
   - **Transparent ComfyUI Relay**: Phones generate and view images via backend proxy without requiring direct mobile access to port 8188.

5. **⚡ Async Non-Blocking State Tracker & Context Rollup**
   - **Async World State Tracker**: Story narrative and choices return in ~2.5s while time, location, quests, and active NPCs update silently in the background.
   - **Progressive History Rollup**: Long sessions automatically roll up into faithful summaries, preserving continuity across 50+ turns.

---

### 🗺️ System Architecture

```text
  [ Mobile / Tablet Browser ]   [ PC Desktop Browser ]
              │                           │
              └─────────────┬─────────────┘
                            │ (HTTP / WebSocket)
                            ▼
          ┌───────────────────────────────────────┐
          │  Express Gateway Relay (Port 3001)    │
          │  - Local Cloud Saves (server/saves/)  │
          │  - Multi-Story State Manager          │
          │  - ComfyUI Transparent Proxy         │
          └──────┬──────────────────────┬─────────┘
                 │                      │
                 ▼                      ▼
 ┌───────────────────────────┐  ┌───────────────────────────────┐
 │   LLM Inference Services  │  │  Local ComfyUI Daemon (:8188) │
 │ - Fast Story Turn (~2.5s) │  │ - Checkpoint Auto-Discovery   │
 │ - Async State Tracker     │  │ - Custom Workflow API Parser  │
 │ - Prompt Synthesizer      │  │ - Queue & Progress Stream     │
 └───────────────────────────┘  └───────────────────────────────┘
```

---

### 📖 Built-in Stories

- 🌆 **Cyberpunk: Deep in the Neon** (`cyberpunk`): Cybernetic overload, street mercenaries, encrypted microchips, and corporate espionage in Night City.
- 🗡️ **Wuxia: Cold River Night Rain** (`wuxia`): Rainstorms at a remote inn, ancient sword techniques, assassin encounters, and internal Qi cultivation.
- ⚡ **Cultivation Cataclysm** (`xiuxian`): Catastrophic realm battles, spirit stone cultivation, mystical sects, and tribulation breakthrough.
- 🏜️ **Wasteland: Dust Sea** (`dust_sea`): Post-apocalyptic survival, radiation hazards, scavenger barter, and mutant beast hunts.

---

### 🚀 Quick Start

#### macOS / Linux
```bash
./start.sh
# or
npm start
```

#### Windows
Double-click `start.bat` in File Explorer, or run in Command Prompt:
```cmd
start.bat
```

The launcher will automatically verify dependencies, start the backend (Port 3001) and frontend (Port 5173), and open your browser at **http://localhost:5173/**.

---

### ⚙️ Configuration Guide

Click the **`⚙️ Settings`** icon in the top right navbar:

1. **LLM Director**:
   - **API Key**: Your API key (Supports [OpenRouter](https://openrouter.ai/), OpenAI, DeepSeek, SiliconFlow, or local Ollama).
   - **Base URL**: e.g., `https://openrouter.ai/api/v1` or `https://api.deepseek.com/v1`.
   - **Model Name**: Recommended `google/gemini-2.5-flash`, `deepseek/deepseek-chat`, or `openai/gpt-4o`.
2. **Local ComfyUI**:
   - **URL**: Default `http://127.0.0.1:8188`. Click **`🔍 Test Connection`** to test availability and list installed checkpoints.
   - Choose **Standard Mode** or **Custom API Workflow JSON Mode**.

---

### 📱 Access from Mobile over LAN

1. Find your computer's local IP address:
   - **macOS / Linux**: `ifconfig | grep "inet " | grep -v 127.0.0.1` (e.g., `192.168.1.100`)
   - **Windows**: `ipconfig` -> `IPv4 Address`
2. Open your mobile browser and navigate to:
   👉 **`http://<YOUR_PC_LAN_IP>:5173`**
3. Your mobile device will automatically inherit PC settings and sync cloud saves!

---

### ❓ FAQ & Troubleshooting

- **Q: My phone cannot connect to the PC port 5173?**  
  *A: Ensure both devices are connected to the same Wi-Fi network, and check if Windows Firewall or macOS Firewall allows inbound connections on ports 5173 and 3001.*
- **Q: ComfyUI test connection fails?**  
  *A: Verify ComfyUI is running locally. If running in a virtual environment or Docker, ensure it is started with `--listen 0.0.0.0` or `--listen 127.0.0.1`.*
- **Q: Can I use local models without cloud API keys?**  
  *A: Yes! You can point Base URL to local [Ollama](https://ollama.ai/) (`http://127.0.0.1:11434/v1`) or LM Studio (`http://127.0.0.1:1234/v1`).*

---

### 🧪 Automated Tests

```bash
# Run server test suite (34 unit & integration tests)
npm run test --prefix server

# Run client production build verification
npm run build --prefix client
```

---

<a name="chinese"></a>
## 🇨🇳 中文文档

### ⚔️ 为什么选择 ST-Light？（与传统 SillyTavern 酒馆对比）

| 对比维度 | 传统 SillyTavern (ST 酒馆) | L-TRPG Engine (ST-Light) |
|---|---|---|
| 🚀 **部署与启动** | 繁琐复杂（需配 Node/Termux、反向代理、端口映射与依赖） | **0 配置极速秒启**：原生跨平台 `start.bat` / `start.sh` 双击直接玩 |
| 🎭 **TRPG 跑团与状态机** | 本质是 1 对 1 单聊；跑团需繁琐手写正则提取与复杂扩展 | **原生内置 AI 导演 (GM)**：动态生命/理智/真气能量条、NPC 好感度、时空流转自愈式状态机 |
| 🎨 **场景插画生成** | 需折腾 SD WebUI 插件，提示词常被多重污染，画风难控 | **原生 ComfyUI 专家插画流水线**：多维语境提取纯英文 Prompt + 无审查戏剧张力策略 |
| 📱 **移动端与多端畅玩** | 移动端适配繁琐，需额外搭建反代授权与文件同步 | **局域网免密全端同步**：手机扫码/输 IP 秒进，自动继承 PC 端 API Key 与云存档 |
| ⚡ **响应速度与界面** | 插件越多越卡顿，界面堆砌 100+ 按钮易产生视觉疲劳 | **非阻塞极速推演（<100ms 交互，~2.5s 极速出字）**：现代 Cyberpunk HUD 风格，无认知负担 |
| 📝 **剧本设定与软触发** | 世界书 (Lorebook) JSON 学习与配置门槛高 | **可视化剧本工坊 (Story Creator)**：可视化世界观构建、NPC 关系网与 SillyTavern 风格软触发器 |

---

### 🌟 核心特性概览

### 1. 🎭 智能 AI 导演（Game Master）
- **纯自由自然语言交互**：告别死板预设分支，支持玩家输入任意即兴行动与对话；
- **自愈式 JSON 状态机**：AI GM 实时推演输出生动的叙事文本（`storyText`）、玩家/NPC 属性变动（`attributeChanges`）以及场景视觉描述（`imagePrompt`）；
- **推理模型全兼容**：自适应 DeepSeek-R1、OpenAI o1/o3-mini 等思维链模型，自动剥离 `<think>` 思考过程并自愈残缺 JSON；
- **单步撤销重掷**：支持对上一轮玩家行动行内修改并一键重新推演。

### 2. 🎨 本地 ComfyUI 场景插画与视觉渲染系统
- **对话气泡一键绘图**：在开局叙事与每幕剧情气泡下方一键点击 **`🎨 绘制本幕插图`**；
- **🧠 插画专家 LLM 提示词合成器**：多维深度综合 **剧本世界观**、**当前时空环境**、**在场角色装备与神态** 及 **当幕剧情动作**，自动生成顶级纯英文 Diffusion Prompt；
- **无审查创作政策**：忠实还原成人、黑暗悬疑、克苏鲁、赛博朋克等场景张力；
- **纯英文语义降级防呆**：彻底避免由于原始中文 Token 导致 SDXL 扩散模型坍缩为无关肖像；
- **全屏 Lightbox 预览与下载**：支持高清大图全屏缩放、Prompt 查阅与一键保存；
- **双工作流模式**：
  - **⚙️ 标准通用配置**：支持模型切换（自动检测已安装模型）、快速尺寸预设、采样步数（8步极速/12步推荐/20步精细）、采样器与 CFG 微调；
  - **🛠️ 自定义 API 工作流 JSON**：支持直接粘贴或一键导入在 ComfyUI 导出的任意复杂工作流（包含 LoRA、ControlNet 等），系统自动注入场景 Prompt！

### 3. 📝 酒馆风格可视化剧本工坊 (Story Creator)
- **零代码可视化创建剧本**：类似 SillyTavern 酒馆体验，支持在 UI 中直观配置剧本世界观、主角属性、预设 NPC 状态与开局叙事；
- **Silly Tavern 风格软触发器 (Triggers)**：支持配置时空条件（如“暴雨深夜”）、数值条件（如“理智 < 30”）、关键词条件（包含特定词汇），当条件满足时作为隐藏上下文自然注入 GM 推演；
- **游戏内触发器实时 Logs**：当触发器被激活时，实时在对话流中展示醒目的事件激活提示。

### 4. 📱 局域网互通与全设备移动端适配 (LAN & Mobile Ready)
- **局域网云端自动同步**：PC 端保存的进度与配置自动同步至服务端（`server/saves/`），手机随时开局与无缝读档；
- **局域网跨端免密开局**：手机访问自动继承 PC 端配置的大模型 API Key，免去移动端重复输入的繁琐；
- **移动端抽屉式状态面板**：屏幕宽度缩小自动切换为移动端紧凑布局，点击顶部 **`📊 状态`** 平滑滑出角色属性与 NPC 监控；
- **ComfyUI 远程透明代理**：移动端无需直连 ComfyUI 端口，所有生图任务与图片查看由后端流式中继，随时随地享受本地显卡算力；
- **iOS / Android 深度适配**：支持动态视口高度（`100dvh`）与底部安全区域（`env(safe-area-inset-bottom)`）。

### 5. ⚡ 异步非阻塞状态追踪与长程记忆压缩
- **非阻塞 World State Tracker**：剧情演义与分支选项 2.5 秒极速返回，状态追踪器后台异步运行并静默刷新 HUD；
- **超长会话渐进式摘要压缩**：历史记录超长时自动滚动合并压缩，确保持续几十轮对话依然保持极佳上下文记忆与响应速度。

---

### 🗺️ 架构与数据流

```text
  [ 手机 / 平板移动端浏览器 ]     [ PC 桌面端浏览器 ]
              │                           │
              └─────────────┬─────────────┘
                            │ (HTTP / WebSocket)
                            ▼
          ┌───────────────────────────────────────┐
          │   Express 服务网关 (端口 3001)        │
          │   - 局域网云端持久化 (server/saves/)  │
          │   - 剧本解析与状态机调度              │
          │   - ComfyUI 远程流式代理              │
          └──────┬──────────────────────┬─────────┘
                 │                      │
                 ▼                      ▼
 ┌───────────────────────────┐  ┌───────────────────────────────┐
 │   大语言模型推理集群      │  │  本地 ComfyUI 绘图服务 (:8188) │
 │ - 快速剧情生成 (~2.5s)    │  │ - 自动扫描本地 Checkpoint     │
 │ - 异步时空状态追踪器      │  │ - 自定义 API 工作流 JSON 解析 │
 │ - 场景视觉 Prompt 合成器  │  │ - 实时进度流式广播与图片缓存   │
 └───────────────────────────┘  └───────────────────────────────┘
```

---

### 📖 内置开箱即用剧本

- 🌆 **《赛博朋克：霓虹深处》** (`cyberpunk`)：义体过载危机、地下黑客暗战、加密芯片谜团与夜之城生存；
- 🗡️ **《武侠：寒江夜雨》** (`wuxia`)：风雨孤舟客栈、黑道杀手围攻、内力与真气对决、快意恩仇；
- ⚡ **《修真大劫》** (`xiuxian`)：宗门倾覆浩劫、灵石吐纳炼气、九天神雷天劫突破；
- 🏜️ **《废土：尘海孤行》** (`dust_sea`)：末日废土拾荒、辐射变异兽潮、机械聚落与黑市交易。

---

### 🚀 极速一键启动 (全平台兼容)

#### 🍏 macOS / Linux 用户
在终端执行：
```bash
./start.sh
# 或
npm start
```

#### 🪟 Windows 用户
在文件资源管理器中 **直接双击 `start.bat`** 即可启动！或在命令行运行：
```cmd
start.bat
```

启动完成后，程序会自动为您打开浏览器并访问：👉 **[http://localhost:5173/](http://localhost:5173/)**

---

### ⚙️ 游戏设置指南

进入游戏后，点击顶部导航栏右上角的 **`⚙️ 设置`**：

1. **🤖 大模型配置 (LLM Director)**：
   - **API Key**：填入您的 API 密钥（推荐使用 [OpenRouter](https://openrouter.ai/) 获取，亦支持 OpenAI、DeepSeek、硅基流动或本地 Ollama）；
   - **Base URL**：例如 `https://openrouter.ai/api/v1` 或 `https://api.deepseek.com/v1`；
   - **Model Name**：推荐 `google/gemini-2.5-flash`、`deepseek/deepseek-chat` 或 `openai/gpt-4o`。
2. **🎨 ComfyUI 本地配图配置**：
   - **ComfyUI 服务地址**：默认 `http://127.0.0.1:8188`（点击 **`🔍 测试连接`** 可实时检测在线状态并自动列出本地全部 Checkpoint 模型）；
   - **标准模式**：可自由调整 Checkpoint 模型、采样步数（8/12/20步）、画面比例（支持竖屏 9:16 与宽屏 16:9）；
   - **自定义 API 工作流模式**：支持导入包含 LoRA / ControlNet 的完整 API 格式 JSON。

---

### 🌐 局域网与手机端访问指南

1. **查看电脑局域网 IP**：
   - **macOS / Linux**：终端运行 `ipconfig getifaddr en0`（例如 `192.168.1.100`）；
   - **Windows**：命令提示符运行 `ipconfig`，查看 `IPv4 地址`。
2. **手机/平板浏览器访问**：
   - 打开手机浏览器，输入：👉 **`http://<电脑局域网IP>:5173`**
   - 自动继承 PC 配置，随时随地开启跑团！

---

### ❓ 常见问题排查 (FAQ)

- **问：手机浏览器输入 IP 提示无法连接？**  
  *答：请确认手机与电脑连接的是同一个 Wi-Fi 网络；检查电脑防火墙是否放行了 5173 与 3001 端口。*
- **问：ComfyUI 测试连接失败？**  
  *答：请确认 ComfyUI 已在本地启动。如在虚拟环境或 Docker 运行，请确保添加 `--listen 0.0.0.0` 或 `--listen 127.0.0.1` 启动参数。*
- **问：不使用付费云端 API，可以使用本地离线大模型吗？**  
  *答：完全支持！Base URL 可直接填写本地 [Ollama](https://ollama.ai/)（`http://127.0.0.1:11434/v1`）或 LM Studio（`http://127.0.0.1:1234/v1`），API Key 填任意字符即可。*

---

### 📁 项目目录结构

```
trpg_frame/
├── start.mjs                  # Node.js 原生跨平台一键启动器 (Win/Mac/Linux)
├── start.sh                   # macOS / Linux 一键启动入口
├── start.bat                  # Windows 双击一键启动批处理
├── package.json               # 根项目配置与 npm 脚本
├── README.md                  # 中英双语主说明文档
├── LICENSE                    # MIT 开源许可证
├── docs/                      # 架构与进度文档库
│   ├── PROJECT_PROGRESS.md    # 📊 项目进度与里程碑文档
│   └── TECHNICAL_DOCS.md      # 📖 深度技术架构与 API 参考
├── server/                    # 后端 Express API 服务 (端口: 3001, 绑定 0.0.0.0)
│   ├── index.js               # 后端主控：LLM 导演推演、触发器评估、ComfyUI 代理
│   ├── saves/                 # 局域网云端持久化存档目录 (已被 gitignore)
│   ├── stories/               # 剧本库 (JSON 格式，支持可视化工坊即时保存)
│   ├── utils/
│   │   └── storyParser.js     # Markdown / JSON 剧本解析器
│   └── test/
│       └── llm.test.js        # 自动化测试套件 (34 项完整单元与集成测试)
└── client/                    # 前端 Vite + React 19 应用 (端口: 5173, 绑定 0.0.0.0)
    ├── vite.config.js         # 前端代理配置 (支持局域网互通)
    └── src/
        ├── App.jsx            # 游戏主控制台、聊天流、插画 Lightbox、移动抽屉
        ├── index.css          # 响应式布局、Cyberpunk HUD 样式与移动端样式
        ├── components/
        │   ├── StoryCreator.jsx  # 酒馆风格可视化剧本工坊
        │   ├── StatusPanel.jsx   # 侧边栏属性、时空状态机与 NPC 监控面板
        │   └── SettingsModal.jsx # 大模型与 ComfyUI 双模设置面板
        └── utils/
            └── storage.js        # localStorage 配置持久化与局域网自动同步
```

---

### 🧪 自动化测试

```bash
# 运行后端全量自动化测试 (34 项测试)
npm run test --prefix server

# 运行前端生产编译构建检查
npm run build --prefix client
```

---

### 📄 开源许可证

本项目基于 [MIT License](LICENSE) 开源发布。
欢迎提交 Issue 和 Pull Request 共建更强大、更具沉浸感的 AI TRPG 引擎！
