# L-TRPG Engine (大模型驱动文字 RPG 引擎框架)

这是一个完全解耦、无状态（Stateless）设计、由大模型扮演“游戏导演 (Game Director)”驱动剧情推演的文字 RPG（TRPG）游戏框架。该项目集成了静态脚本模板、动态 AI 抉择、超长上下文滚动提要压缩、Markdown 剧本编译导入、以及针对思考推理型模型（如 DeepSeek-R1）的专属净化自愈机制。

---

## 1. 系统架构与目录结构

整个项目分为 `server` (Node.js 后端) 和 `client` (React Vite 前端) 两部分，采用无状态的数据流设计，彻底杜绝了并发冲突。

```
trpg_frame/
├── package.json               # 根目录配置：集成 concurrently 一键联调启动命令
├── server/                    # Node.js Express 后端服务
│   ├── package.json           
│   ├── index.js               # 后端主控逻辑：提供无状态路由、属性更新器及 LLM 拼装
│   ├── stories/               # 静态 JSON 剧本库 (如 cyberpunk.json, wuxia.json)
│   ├── utils/
│   │   └── storyParser.js     # Markdown 剧本编译器 (YAML + 多分支语法解析)
│   └── test/                  # 原生集成与单元测试 (story.test.js, llm.test.js, api.test.js)
└── client/                    # Vite React 前端客户端 (HUD 终端风格)
    ├── package.json           
    ├── vite.config.js         # 前端代理配置 (将 /api 转发至 3001 端口，消除 CORS 限制)
    ├── src/
    │   ├── App.jsx            # 游戏主界面与核心状态调度控制台
    │   ├── index.css          # 全局 Cyberpunk 暗色调 HUD 终端 CSS 变量与动画系统
    │   ├── components/
    │   │   ├── StatusPanel.jsx   # 侧边栏主角属性进度条与 NPC 监控面板
    │   │   └── SettingsModal.jsx # API Key 密钥与模型设置面板
    │   └── utils/
    │       └── storage.js     # 本地 localStorage 固化助手 (抽离以保护 Vite HMR 热重载)
```

---

## 2. 核心调用逻辑与数据流

本引擎采用 **无状态设计 (Stateless Architecture)**。后端不在内存中保持任何玩家状态 (`gameState`)。前端在游玩时维护最新的 state 副本，并在每次交互时通过 JSON Body 发送给后端，后端计算/推演并返回修改后的全新 `gameState` 给前端覆盖渲染。

### 2.1 剧情推演核心数据流 (LLM Action Sequence)

以下是玩家输入即兴行动（Custom Action）时，系统的完整推演时序：

```mermaid
sequenceDiagram
    autonumber
    actor Player as 玩家 (Browser)
    participant Client as React 客户端
    participant Server as Express 后端
    participant LLM as AI 导演 (OpenRouter)

    Player->>Client: 输入即兴行动文本 (e.g. "拔出飞刀")
    Client->>Client: 校验 localStorage 中是否已配置 API Key
    Client->>Server: POST /api/game/action (携带 playerInput, gameState, LLM配置)
    Note over Server: 进入无状态计算流程
    Server->>Server: 1. 执行自动滚动摘要压缩 (compressHistory)
    Server->>Server: 2. 组装 System Prompt (注入剧本大纲、主角属性、NPC态度、历史上下文)
    Server->>Server: 3. 判断是否为推理模型 (R1/o1) 动态调整参数 (response_format / temp)
    Server->>LLM: 发送 Chat Completion 请求 (Payload)
    LLM-->>Server: 返回剧情推演原文字符串 (含思维链或 JSON 块)
    Note over Server: 进入健壮性防御与自愈提取流程
    Server->>Server: 4. 强力净化 <think> 标签 (剥除思考推演段落)
    Server->>Server: 5. 正则提取 JSON 块并执行解析
    Server->>Server: 6. 执行属性修改器 (applyAttributeChanges) 进行 min/max 阀值限幅
    Server->>Server: 7. 注册/登记大模型临时编造出的新 NPC
    Server-->>Client: 返回全新的 gameState (含剧情、修改后的属性、最新推荐分支)
    Client->>Client: 渲染剧情气泡，更新左侧 StatusPanel 的进度条及 NPC 好感
```

---

### 2.2 关键机制细节

#### 2.2.1 思考推理模型自适应与思维链剥离
为兼容 **DeepSeek-R1** 类型的推理思考模型，系统设计了双重机制：
1. **参数自适应**：在 `fetchLLMDirector` 中，若模型名包含 `r1` / `thinking` / `o1` / `o3` 等，后端会**自动剔除** `response_format` 参数并将 `temperature` 设为 `1`，规避因协议冲突引发的 `400 Bad Request` 报错。对于常规模型（如 `gemini` 或 `deepseek-chat`），则强制开启 JSON Mode，保证 100% 格式规范率。
2. **`<think>` 标签净化**：在解析返回时，通过正则：
   `text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/<think>[\s\S]*/g, '')`
   强力剔除思维链（包括被强行截断未闭合的 `<think>`），防止思维链内部的花括号干扰正文 JSON 块正则提取。
3. **残缺 JSON 自愈**：若模型生成因长度受限被突然掐断，自愈逻辑会自动补齐末尾缺失的 `}` 闭合花括号，实现最大程度的容错解析。

#### 2.2.2 累进式对话摘要压缩 (Progressive Summary Rollup)
当历史对话轮次超过 **21 条**（约 10 轮交互）时，系统会自动在后台触发提要压缩：
- **记忆缓冲**：强力保留最近的 **3 轮（6条）** 对话不做压缩，维护大模型当前的细节“短时记忆”。
- **累进式大纲合并**：提取 3 轮之前的所有历史对话。若之前已存在 `🎬 [前情提要]`，则将其与这 10 轮对话打包成“老提要+新历史”，命令大模型整合为一段 300 字以内的“新前情提要”。
- **无状态覆盖**：将压缩后的 history 随 gameState 返给前端，自动在聊天区顶部收缩为一条 `🎬 [前情提要] ...` 大气泡，极大释放了 Context Token 和浏览器 DOM 渲染压力。

#### 2.2.3 Markdown 剧本编译器与导入规范
为让创作者和大模型能一键生成剧本，系统设计了 **Markdown 剧本导入规范**：
- **YAML Frontmatter**：用来配置故事标题、描述、可自定义属性区间以及预设 NPC 初始阵容。
- **Markdown Headings**：使用 `## [节点ID]` 来分割不同的剧情节点、分支选项（`- [选择描述](--> 目标NodeId)`）以及属性修正（`+ qi: 10` 或 `- mana: 5`）。
- **导入端点 `/api/stories/import`**：通过 `storyParser.js` 对上述格式执行零依赖解析、词法切割，并在校验 `storyId` 符合安全正则后写入 `server/stories/` json 文件库中，前端加载后即可立刻游玩。

---

## 3. 本地部署与开发联调

### 3.1 环境要求
- Node.js (推荐 v18 或更高版本，以支持原生内置 `fetch` 请求)

### 3.2 一键部署
1. **拉取源码并安装全部依赖**：
   在项目根目录下运行以下命令，系统会自动前往前端和后端目录分别安装所需的全部依赖包（包括 express, cors, concurrently 等）：
   ```bash
   npm run install:all
   ```

2. **一键并行启动前后端**：
   运行以下命令，将通过 `concurrently` 同时拉起 Node.js 后端服务 (3001 端口) 和 Vite 前端服务 (5173 端口)，前端热重载 HMR 保持完美可用：
   ```bash
   npm run dev
   ```
   *启动后在浏览器中打开 [http://localhost:5173](http://localhost:5173) 即可进入游戏界面！*

---

## 4. 自动化测试

后端配备了极轻量、高可信度且不带冗余依赖的 Node.js 内置原生测试框架 `node:test` 进行质量验证。

### 4.1 运行测试
在根目录下运行：
```bash
npm run test --prefix server
```

### 4.2 覆盖的测试场景 (共 18 个测试用例，100% Passed)
- 故事剧本配置文件的读取与错误 JSON 忽略。
- 玩家属性 Clamping 限幅与越界 Clamping 拦截。
- `gameState` 初始化与路径穿越攻击过滤防御。
- 包含 Markdown 包裹和 `<think>` 标签的 JSON 正则容错提取。
- 大模型接口连接超时/未配置 Key 时的 Fallback 剧情生成。
- 大纲整理切片和 Progressive 摘要合并重组逻辑。
- Markdown 剧本的 YAML 前置以及 Heading 分支提取与编译。
