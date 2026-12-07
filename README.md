# 🎲 L-TRPG Engine (ST-Light)

<p align="center">
  <a href="#english">English</a> | <a href="#chinese">简体中文</a>
</p>

<p align="center">
  <strong>The Modern, Lightweight SillyTavern Alternative for AI Tabletop RPGs, Interactive Lorebooks & Dynamic Storytelling.</strong>
  <br/>
  <strong>更轻、更快、更现代的轻量级 AI 酒馆与跑团引擎（ST-Light）：原生内置 GM 状态机、可视化剧本工坊与局域网多端云同步。</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/SillyTavern-Lightweight%20Alternative-blueviolet.svg" alt="ST Light" />
  <img src="https://img.shields.io/badge/Node.js-v18.0%2B-green.svg" alt="Node.js" />
  <img src="https://img.shields.io/badge/React-19-blue.svg" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-purple.svg" alt="Vite" />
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
| 🚀 **Setup & Startup** | Heavy & complex (Termux/Node setup, reverse proxies, extra ports) | **Zero-Config 1-Click Launch**: Native `start.bat` / `start.sh`, up and running in seconds |
| 🎭 **TRPG & State Tracking** | Primarily 1-on-1 chat; RPG state tracking requires complex regex & scripts | **Built-in GM Director**: Dynamic HP/Sanity bars, inventory, NPC affection, time & location state machine |
| 📝 **Lorebook & Triggers** | Lorebook JSON syntax learning curve | **Visual Story Creator & Soft Triggers**: Interactive UI for worldbuilding, character matrices, and condition triggers |
| 📱 **Mobile & Multi-Device** | Tedious mobile setup, separate auth proxies & file syncing | **LAN Cloud Sync & Zero-Auth Mobile**: Scan/visit on phone, auto-inherits PC API keys & cloud saves |
| ⚡ **Performance & UX** | Heavy memory footprint, cluttered UI with 100+ buttons | **Blazing Fast (<100ms UI, ~2.5s turn turnaround)**: Modern Cyberpunk HUD without cognitive fatigue |
| 🎨 **Scene Visuals (Optional)** | Requires complex SD WebUI extension setups; prompts often polluted | **Built-in ComfyUI Pipeline**: One-click scene visuals with context-aware prompt synthesis (Optional) |

---

### 🌟 Core Features

1. **🎭 Intelligent AI Game Master (Director LLM)**
   - **Open-Ended Natural Language Gameplay**: Type any action, dialogue, or improvised strategy without rigid pre-scripted buttons.
   - **Dynamic RPG State Machine**: Automatically tracks character HP, sanity, mana/Qi, inventory items, NPC relationships, and in-game time & locations.
   - **Single-Turn Inline Rollback & Re-Roll**: Edit any previous action directly in the chat bubble and re-generate the story branch instantly.
   - **Reasoning Model Ready**: Native support for DeepSeek-R1, OpenAI o1/o3-mini, Gemini, Claude, and local models.

2. **📝 SillyTavern-Style Visual Story Creator & Soft Triggers**
   - **Zero-Code World Creation**: Build custom worlds, player stats, NPC rosters, and opening acts in a visual GUI.
   - **Soft Triggers System**: Set up state conditions (e.g. `Sanity < 30`), keywords, or time triggers that silently inject contextual story beats when satisfied.

3. **📱 Multi-Device LAN Cloud Sync & Mobile Optimization**
   - **Instant Phone Play**: Automatically shares PC settings and saves over Wi-Fi. Pick up your phone, open the browser, and continue your game in bed.
   - **Mobile Drawer HUD**: Responsive layout with a slide-out status drawer, touch-friendly controls, and safe-area optimization.

4. **⚡ Async Fast Responses & Long-Term Memory**
   - **~2.5s Turn Turnaround**: Story narration and action options return rapidly while world state tracking runs asynchronously in the background.
   - **Progressive Memory Rollup**: Long sessions automatically summarize, preserving narrative continuity across dozens of turns.

5. **🎨 Built-in Scene Illustrations (Optional)**
   - **One-Click Scene Art**: Generate illustrations for any story turn via local ComfyUI with smart prompt synthesis and full-screen lightbox preview.

---

### 📖 Built-in Stories

- 🌆 **Cyberpunk: Deep in the Neon** (`cyberpunk`): Cybernetic overload, street mercenaries, encrypted microchips, and corporate espionage in Night City.
- 🗡️ **Wuxia: Cold River Night Rain** (`wuxia`): Rainstorms at a remote inn, ancient sword techniques, assassin encounters, and internal Qi cultivation.
- ⚡ **Cultivation Cataclysm** (`xiuxian`): Catastrophic realm battles, spirit stone cultivation, mystical sects, and tribulation breakthrough.
- 🏜️ **Wasteland: Dust Sea** (`dust_sea`): Post-apocalyptic survival, radiation hazards, scavenger barter, and mutant beast hunts.

---

### 🚀 Quick Start (1-Click Launch)

#### Prerequisites
- [Node.js](https://nodejs.org/) v18.0 or higher.

#### 🪟 Windows Users
- **Double-click `start.bat`** in the project folder, or run:
  ```cmd
  start.bat
  ```

#### 🍏 macOS / Linux Users
- Run the startup script in terminal:
  ```bash
  ./start.sh
  # or
  npm start
  ```

The launcher will automatically install dependencies, start the services, and open **http://localhost:5173/** in your browser.

---

### 🎮 How to Play & Configure

1. **Configure LLM Settings**:
   - Click the top right **`⚙️ Settings`** icon.
   - Enter your **API Key** (Supports [OpenRouter](https://openrouter.ai/), OpenAI, DeepSeek, SiliconFlow, or free local Ollama / LM Studio).
   - Enter **Base URL** (e.g. `https://openrouter.ai/api/v1`) and **Model Name** (e.g. `google/gemini-2.5-flash` or `deepseek/deepseek-chat`). Click **Save**.
2. **Select or Create a Story**:
   - Click **`📂 Stories`** to choose from built-in stories or click **`🖋️ Workshop`** to design your own world.
3. **Play on Mobile / Tablet (LAN)**:
   - Check your PC's local IP address (e.g. `192.168.1.100`).
   - Open your mobile browser and go to `http://<YOUR_PC_IP>:5173`.
   - Your phone will automatically inherit your PC's API key and sync cloud saves!

---

### ❓ FAQ & Troubleshooting

- **Q: How do I play completely for free with local models?**  
  *A: Start [Ollama](https://ollama.ai/) or LM Studio locally. In Settings, set Base URL to `http://127.0.0.1:11434/v1` and Model Name to your downloaded model (e.g. `qwen2.5:7b`), then set API Key to any dummy text.*
- **Q: My phone cannot open the game page over LAN?**  
  *A: Ensure your phone and PC are connected to the same Wi-Fi. Check if your computer's firewall allows inbound connections on port 5173 and 3001.*
- **Q: Where are my game progress saves stored?**  
  *A: Saves are automatically persisted both in browser `localStorage` and on the local server in `server/saves/` for multi-device sync.*

---

<a name="chinese"></a>
## 🇨🇳 中文文档

### ⚔️ 为什么选择 ST-Light？（与传统 SillyTavern 酒馆对比）

| 对比维度 | 传统 SillyTavern (ST 酒馆) | L-TRPG Engine (ST-Light) |
|---|---|---|
| 🚀 **部署与启动** | 繁琐复杂（需配 Node/Termux、反向代理、端口映射与依赖） | **0 配置极速秒启**：原生跨平台 `start.bat` / `start.sh` 双击直接玩 |
| 🎭 **TRPG 跑团与状态机** | 本质是 1 对 1 单聊；跑团需繁琐手写正则提取与复杂扩展 | **原生内置 AI 导演 (GM)**：动态生命/理智/真气能量条、NPC 好感度、时空流转自愈式状态机 |
| 📝 **剧本工坊与软触发** | 世界书 (Lorebook) JSON 学习与配置门槛高 | **可视化剧本工坊 (Story Creator)**：可视化世界观构建、NPC 关系网与 SillyTavern 风格软触发器 |
| 📱 **移动端与多端畅玩** | 移动端适配繁琐，需额外搭建反代授权与文件同步 | **局域网免密全端同步**：手机扫码/输 IP 秒进，自动继承 PC 端 API Key 与云存档 |
| ⚡ **响应速度与界面** | 插件越多越卡顿，界面堆砌 100+ 按钮易产生视觉疲劳 | **非阻塞极速推演（<100ms 交互，~2.5s 极速出字）**：现代 Cyberpunk HUD 风格，无认知负担 |
| 🎨 **场景插画生成 (可选)** | 需折腾 SD WebUI 插件，提示词常被多重污染，画风难控 | **内置 ComfyUI 插画流水线**：一键生成场景插图，多维语境提取纯英文 Prompt (可选) |

---

### 🌟 核心特性与亮点

### 1. 🎭 智能 AI 导演（Game Master）
- **纯自由自然语言交互**：告别死板预设选项，支持玩家输入任意即兴行动与对话；
- **动态角色与世界状态机**：自动追踪玩家生命/理智/真气、道具背包、NPC 好感度、时空流转与环境变化；
- **单步撤销与行内重掷**：在聊天气泡上直接修改上一轮行动并一键重新推演后续剧情；
- **推理大模型深度适配**：原生兼容 DeepSeek-R1、OpenAI o1/o3-mini、Claude、Gemini 以及本地离线模型。

### 2. 📝 酒馆风格可视化剧本工坊 (Story Creator)
- **零代码可视化创建剧本**：类似 SillyTavern 酒馆体验，在 UI 中直观配置剧本世界观、主角属性、NPC 关系网与开局剧情；
- **Silly Tavern 风格软触发器 (Triggers)**：支持配置时空条件（如“暴雨深夜”）、数值条件（如“理智 < 30”）、关键词条件，满足时作为隐藏上下文自然注入 GM 推演。

### 3. 📱 局域网多端云同步与移动端深度适配
- **手机扫码/输 IP 秒玩**：自动同步 PC 端配置的 API Key 与游戏进度，躺在床上用手机/iPad 随时无缝续玩；
- **抽屉式移动端 HUD**：专为触屏优化的滑动式属性抽屉，全屏视野无遮挡，完美适配全面屏与底部手势区。

### 4. ⚡ 异步非阻塞推演与长程记忆压缩
- **2.5 秒极速出字**：剧情演义与行动建议优先极速返回，状态追踪后台异步更新；
- **超长会话渐进式摘要**：历史记录超长时自动滚动合并压缩，持续游玩几十轮依然保持极佳上下文连贯性。

### 5. 🎨 内置场景插画生成 (可选)
- **对话气泡一键绘图**：在剧情气泡下方点击 **`🎨 绘制本幕插图`**，通过本地 ComfyUI 自动生成场景插画，支持全屏预览与一键下载。

---

### 📖 内置开箱即用剧本

- 🌆 **《赛博朋克：霓虹深处》** (`cyberpunk`)：义体过载危机、地下黑客暗战、加密芯片谜团与夜之城生存；
- 🗡️ **《武侠：寒江夜雨》** (`wuxia`)：风雨孤舟客栈、黑道杀手围攻、内力与真气对决、快意恩仇；
- ⚡ **《修真大劫》** (`xiuxian`)：宗门倾覆浩劫、灵石吐纳炼气、九天神雷天劫突破；
- 🏜️ **《废土：尘海孤行》** (`dust_sea`)：末日废土拾荒、辐射变异兽潮、机械聚落与黑市交易。

---

### 🚀 极速一键安装与启动

#### 前置要求
- 电脑已安装 [Node.js](https://nodejs.org/) v18.0 或更高版本。

#### 🪟 Windows 用户
- 在项目文件夹中 **直接双击 `start.bat`** 即可自动安装依赖并启动！
- 或在命令行中运行：
  ```cmd
  start.bat
  ```

#### 🍏 macOS / Linux 用户
- 在终端中执行一键启动脚本：
  ```bash
  ./start.sh
  # 或
  npm start
  ```

启动成功后，浏览器将自动打开并访问：👉 **[http://localhost:5173/](http://localhost:5173/)**

---

### 🎮 新手快速上手与配置

1. **配置大模型 API**：
   - 点击右上角 **`⚙️ 设置`**；
   - 填入 **API Key**（推荐使用 [OpenRouter](https://openrouter.ai/) 获取，亦支持 OpenAI、DeepSeek、硅基流动或本地 Ollama）；
   - 填入 **Base URL**（例如 `https://openrouter.ai/api/v1`）与 **Model Name**（推荐 `google/gemini-2.5-flash`、`deepseek/deepseek-chat` 或 `openai/gpt-4o`），点击 **保存设置**。
2. **选择或创作剧本**：
   - 点击 **`📂 剧本`** 挑选内置剧本（或点击 **`🖋️ 工坊`** 零代码可视化设计专属世界观），即可开启沉浸式跑团！
3. **手机局域网畅玩**：
   - 查看电脑局域网 IP（macOS 在终端运行 `ipconfig getifaddr en0`，Windows 运行 `ipconfig` 查看 IPv4 地址，例如 `192.168.1.100`）；
   - 在手机浏览器中输入 `http://<电脑局域网IP>:5173`，直接免输 Key 开玩并同步存档！

---

### ❓ 常见问题排查 (FAQ)

- **问：想完全免费白嫖，可以使用本地离线大模型吗？**  
  *答：完全可以！本地启动 [Ollama](https://ollama.ai/) 或 LM Studio 后，在设置中将 Base URL 填为 `http://127.0.0.1:11434/v1`，Model Name 填下载好的模型（如 `qwen2.5:7b`），API Key 填任意字符即可完全离线免费畅玩。*
- **问：手机浏览器输入 IP 提示无法连接？**  
  *答：请确认手机与电脑连接的是同一个 Wi-Fi 网络；检查电脑防火墙是否允许 5173 与 3001 端口的局域网入站连接。*
- **问：游戏存档保存在哪里？**  
  *答：存档会自动保存在浏览器本地 `localStorage` 以及服务端的 `server/saves/` 目录中，支持多端自动读取与持久化保存。*

---

### 📚 进阶开发者技术文档 (Developer Docs)

- 🗺️ **[AI 功能速查与精准定位地图 (FEATURE_MAP.md)](docs/engineering/FEATURE_MAP.md)**：`shared/` 单源架构、单回合 12 步推演流水线、核心玩法模块反查与排障索引；
- 📦 **[公共模块与引擎登记表 (CODE_REGISTRY.md)](docs/engineering/CODE_REGISTRY.md)**：全仓共享层、服务端、前端组件与脚本导出清单；
- 📋 **[当前迭代与待办台账 (TODO.md)](TODO.md)**：最新里程碑与 Backlog 追踪。

---

### 📄 开源许可证

本项目基于 [MIT License](LICENSE) 开源发布。
欢迎提交 Issue 和 Pull Request 共建更强大、更具沉浸感的 AI TRPG 引擎！
