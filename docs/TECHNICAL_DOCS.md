# 📖 L-TRPG Engine 深度技术架构与开发文档 (Technical Architecture & Reference)

> **版本**: `v1.2.0-stable`  
> **适用对象**: 开发者、架构师与高级玩家  
> **技术栈**: Node.js (Express ESM) + React 19 + Vite 8 + ComfyUI SDXL + LLM Director

---

## 🏗️ 1. 系统总体架构设计 (System Architecture)

L-TRPG Engine 采用**前后端解耦、无状态推演机与异步视觉微服务**设计：

```
+-----------------------------------------------------------------------------------+
|                           局域网客户端 (LAN Clients)                              |
|   +--------------------------+   +-----------------------+   +------------------+ |
|   | 桌面浏览器 (Desktop)     |   | 移动端手机 (Mobile)   |   | 平板设备 (iPad)  | |
|   +--------------------------+   +-----------------------+   +------------------+ |
+----------------------------------------+------------------------------------------+
                                         | HTTP / REST (端口: 5173 / 3001)
                                         v
+-----------------------------------------------------------------------------------+
|                        Node.js 后端主控 (Express ESM Engine)                      |
|                                                                                   |
|  +---------------------+   +---------------------+   +--------------------------+ |
|  | 剧本解析与工坊存储  |   | 软触发器评估引擎    |   | 渐进式历史压缩器         | |
|  | (Story / Triggers)  |   | (Condition Matcher) |   | (Context Rollup)         | |
|  +---------------------+   +---------------------+   +--------------------------+ |
|                                                                                   |
|  +-----------------------------------------------+   +--------------------------+ |
|  | 🧠 LLM 导演推演控制器 (Director Agent)        |   | 🌐 异步时空状态追踪器    | |
|  | (Thinking 清洗 / JSON 自愈 / 属性增量结算)    |   | (World State Tracker)    | |
|  +-----------------------------------------------+   +--------------------------+ |
|                                                                                   |
|  +------------------------------------------------------------------------------+ |
|  | 🎨 ComfyUI 视觉中继代理与插画专家提示词合成器 (Visual Synthesis Proxy)       | |
|  +------------------------------------------------------------------------------+ |
+----------------------+------------------------------------+-----------------------+
                       |                                    |
                       | OpenAI / OpenRouter REST           | JSON Workflow / View
                       v                                    v
+--------------------------------------+   +----------------------------------------+
|      大语言模型网关 (LLMs)           |   |       本地 ComfyUI 扩散生图服务        |
|  • DeepSeek-V3 / R1                  |   |  • Juggernaut XL v9 / SDXL Base        |
|  • Google Gemini 2.5 Flash           |   |  • 12 步 DPM++ 2M Karras 高速采样器    |
|  • OpenAI GPT-4o / Claude 3.5 Sonnet |   |  • 端口: 127.0.0.1:8188                |
+--------------------------------------+   +----------------------------------------+
```

---

## 🧠 2. 核心推演流水线与状态机 (Core Game Pipeline)

每当玩家在前端输入行动或做出抉择时，服务端执行以下严格的有序流水线：

```
[玩家输入行动]
       │
       ▼
1. 历史记录长度检测 ──(超过阈值)──> [触发渐进式滚动摘要压缩 (compressHistory)]
       │
       ▼
2. 软触发器评估 (evaluateActiveTriggers)
   • 检测当前地点、时间、属性数值条件与玩家输入关键词
   • 命中则将 triggerPrompt 格式化为 GM 隐式指导指令
       │
       ▼
3. 注入时空与角色状态，调用 LLM 导演 (fetchLLMDirector)
   • 注入 System Prompt、世界观背景、玩家属性、NPC 好感度、激活触发器
   • 自动过滤 Thinking 模型的 `<think>...</think>` 过程
   • 自愈解析截断 JSON 对象，提取 storyText、imagePrompt、attributeChanges、newNpc
       │
       ▼
4. 执行属性增量变更与上下限钳位 (applyAttributeChanges)
   • 变更 playerAttributes 与 npcs[id].status
   • 如有 newNpc 则动态注册入局
       │
       ▼
5. 异步触发时空状态追踪 (fetchWorldStateTracker)
   • 后台独立线程分析地点转移、时间流逝、在场 NPC 变动与核心任务目标
   • 异步持久化至客户端状态栏
```

---

## 🎨 3. 视觉渲染与 ComfyUI 代理架构 (Visual Pipeline)

### 3.1 插画专家 LLM 提示词合成器 (`generateIllustrationPrompt`)
不同于直接将中文剧情送入生图模型的简陋做法，系统内建**插画概念专家 Agent**：
1. **多维上下文提炼**：综合世界观美术风格、当前时空光影、角色装备/神态、动作交互。
2. **完全去审查化政策（Unrestricted Art Policy）**：明确指示 LLM 忠实呈现场景中张力、战斗损伤、性感穿着与暗黑氛围，严禁自动软化。
3. **输出标准化 JSON**：
   ```json
   {
     "positivePrompt": "masterpiece, best quality, cinematic shot of cybernetic doctor in rain-slicked clinic...",
     "negativePrompt": "low quality, bad anatomy, blurry, distorted, text, watermark"
   }
   ```
4. **纯英文语义降级兜底（Fallback）**：若未配置 API Key，服务端通过关键字规则库自动生成高质量纯英文 Prompt，杜绝 SDXL 产生古装肖像等无关幻觉。

### 3.2 ComfyUI 局域网透明代理机制
- 前端请求 `/api/comfyui/prompt` 提交绘图任务，获取 `promptId`；
- 前端轮询 `/api/comfyui/progress/:promptId` 获取执行状态；
- 图片渲染完成后，生成的图片通过 `/api/comfyui/view?filename=...` 流式代理回传给移动端/局域网设备，移动端无需直连 `8188` 端口。

---

## 📱 4. 局域网互通与移动端响应式设计 (LAN & Mobile Design)

### 4.1 局域网全接口绑定
- **Vite 客户端配置 (`vite.config.js`)**：
  ```javascript
  server: {
    host: '0.0.0.0', // 允许局域网任何 IP 访问
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3001', changeOrigin: true }
    }
  }
  ```
- **Node.js 服务端配置 (`server/index.js`)**：
  ```javascript
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRPG Server running on http://0.0.0.0:${PORT}`);
  });
  ```

### 4.2 移动端响应式架构
- **视口与 Safe Area 适配**：采用 `100dvh` 解决移动浏览器地址栏伸缩导致的布局跳动，底部工具栏加入 `padding-bottom: max(0.5rem, env(safe-area-inset-bottom))`。
- **抽屉式状态面板（Off-canvas Drawer）**：
  - 屏幕宽度 `<= 768px` 时，侧边栏通过 CSS `transform: translateX(-100%)` 隐藏为左侧抽屉；
  - 点击顶部导航栏的 **`📊 状态`** 按钮时，抽屉平滑滑出，伴随高斯模糊半透明背景遮罩；
  - 玩家可在移动端随时查阅属性与 NPC 状态，点击遮罩或右上角 `✕` 即可关闭。
- **密码防劫持保护**：所有 API Key 输入框统一使用 `autoComplete="new-password"`，彻底解决 Chrome/Safari 密码管理器在表单提交时静默覆盖修改后 Key 的问题。

---

## 📡 5. REST API 接口完整规范 (API Reference)

### 5.1 故事剧本管理 (Story Endpoints)
- **`GET /api/stories`**：获取可用故事剧本列表；
- **`GET /api/stories/:storyId`**：获取指定故事的完整结构；
- **`POST /api/stories/save-visual`**：保存可视化编辑的剧本（支持即时写入本地 `server/stories/`）；
- **`DELETE /api/stories/:storyId`**：删除自定义故事。

### 5.2 跑团推演核心 (Game Action Endpoints)
- **`POST /api/game/init`**：初始化或重置游戏状态机；
  - **Body**: `{ "storyId": "string" }`
- **`POST /api/game/action`**：执行自由行动推演；
  - **Body**: `{ "playerInput": "string", "gameState": Object, "apiKey": "string", "baseUrl": "string", "modelName": "string", "compressThreshold": 20 }`
  - **Response**: `{ "gameState": Object, "storyText": "string", "imagePrompt": "string" }`
- **`POST /api/game/track-state`**：异步时空与世界状态追踪；
  - **Body**: `{ "playerInput": "string", "storyText": "string", "currentGameState": Object, "trackerConfig": Object, "mainConfig": Object }`
  - **Response**: `{ "trackerState": { "currentTime": "...", "currentLocation": "...", "activeNpcs": [...], "questStatus": "..." } }`

### 5.3 ComfyUI 配图服务 (ComfyUI Endpoints)
- **`GET /api/comfyui/status`**：检查 ComfyUI 连接状态并返回已安装 Checkpoint 列表；
- **`POST /api/comfyui/prompt`**：提交绘图任务（支持智能合成提示词与工作流覆盖）；
- **`GET /api/comfyui/progress/:promptId`**：查询绘图任务执行进度与产出图片 URL；
- **`GET /api/comfyui/view`**：图片流式代理。

---

## 🛠️ 6. 开发者调试与部署 (Developer Guide)

```bash
# 1. 安装前后端依赖
npm run install:all

# 2. 启动全栈开发服务 (支持局域网访问)
npm run dev

# 3. 运行全量自动化测试 (31 项测试)
npm run test --prefix server

# 4. 生产编译构建
npm run build --prefix client
```
