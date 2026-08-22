# 📊 L-TRPG Engine 项目进度与演进文档 (Project Progress Report)

> **版本 (Version)**: `v1.2.0-stable`  
> **更新时间 (Last Updated)**: `2026-08-22`  
> **当前状态 (Current Status)**: `全功能就绪 / 局域网与移动端深度适配 / 自动化测试 100% 通过`

---

## 🎯 1. 项目整体概述 (Project Overview)

**L-TRPG Engine** 是一款专为跑团爱好者、剧本创作者与开发者设计的**大模型（LLM）+ 本地 ComfyUI 扩散生图驱动的无状态沉浸式文字 RPG 与酒馆剧本引擎**。

本项目彻底打破了传统文字冒险游戏固定的剧情分支树限制，结合现代大语言模型的自由语义理解与推演能力，配合本地 Stable Diffusion XL 高速生图流水线，实现“**自由输入即时演义、人物属性动态流转、场景配图一键生成、全设备局域网随心畅玩**”。

---

## 🗓️ 2. 核心里程碑与研发历程 (Milestone Tracking)

| 里程碑编号 | 版本号 | 发布周期 | 核心交付内容 | 验收状态 |
|:---|:---|:---|:---|:---:|
| **M1: 核心引擎与状态机** | `v0.1.0` | 2026-08-03 | • Express 后端与无状态架构<br>• React 19 + Vite 现代化前端<br>• JSON 故事解析器与基础跑团推演 | ✅ 已完成 |
| **M2: 大模型导演与容错** | `v0.5.0` | 2026-08-05 | • AI GM (Game Master) 提示词工程<br>• Thinking 模型（DeepSeek-R1 / o1）`<think>` 自动清洗<br>• 自愈式 JSON 截断修复与多重容错降级 | ✅ 已完成 |
| **M3: 酒馆剧本工坊与触发器** | `v0.8.0` | 2026-08-10 | • SillyTavern 风格可视化剧本工坊 (Story Creator)<br>• 条件软触发器系统（时空/数值/关键词）<br>• 剧情流触发器激活实时 Logs 与隐式 GM 上下文注入 | ✅ 已完成 |
| **M4: 本地 ComfyUI 绘图流水线** | `v1.0.0` | 2026-08-15 | • ComfyUI HTTP/WebSocket 异步生图代理<br>• SDXL / Juggernaut XL v9 极速 12 步工作流整合<br>• 插画专家 LLM 视觉提示词合成器与纯英文降级防呆<br>• 全屏 Lightbox 预览与一键下载 | ✅ 已完成 |
| **M5: 异步状态追踪与性能优化** | `v1.1.0` | 2026-08-20 | • 非阻塞 World State Tracker（异步提取时间/地点/NPC/任务）<br>• 历史记录超长渐进式摘要压缩（Context Rollup）<br>• 单回合自由编辑与一键重新推演（Inline Edit & Rollback） | ✅ 已完成 |
| **M6: 局域网互通与移动端响应式** | `v1.2.0` | 2026-08-22 | • Vite 与 Express 全接口 `0.0.0.0` 局域网绑定<br>• 移动端抽屉式状态面板与 Safe Area 适配<br>• 绘图提示词无审查无约束政策注入<br>• 31 项全量自动化测试套件通过 | ✅ 已完成 (当前) |

---

## 🧩 3. 已完成核心功能清单 (Delivered Features)

### 3.1 🧠 智能 GM 剧情推演系统
- [x] **自由自然语言交互**：玩家可输入任意行动、对话或战术意图，GM 实时推演下一步故事发展。
- [x] **多维状态双向联动**：GM 依据玩家属性（血量/理智/金钱等）与 NPC 好感度判定推演结果，并即时返回增量修改（`attributeChanges`）。
- [x] **动态角色注册**：支持 GM 在剧情中动态创造新 NPC（`newNpc`），自动同步至玩家状态栏。
- [x] **单步编辑与撤销重掷**：玩家可随时行内修改上一轮行动描述，一键重新生成本轮剧情。

### 3.2 🎨 视觉渲染与 ComfyUI 流水线
- [x] **一键本幕插图绘制**：在开局叙事与每幕剧情气泡下方一键调用本地 SDXL / Juggernaut XL 模型。
- [x] **插画专家 LLM 提示词合成器**：综合世界观、时空环境、角色装备与剧情动作，自动提炼高质量 Diffusion 提示词。
- [x] **自由无审查创作政策**：彻底移除绘图提示词对暴力、黑暗、性感、成人等题材的自我审查，如实呈现真实剧情张力。
- [x] **双工作流模式**：支持内置标准工作流（可微调步数、CFG、尺寸、采样器）与自定义 ComfyUI API JSON 工作流导入。
- [x] **全屏画廊与大图 Lightbox**：支持高分辨率原图缩放、Prompt 查阅与一键保存到本地。

### 3.3 📱 局域网与移动端全适配 (LAN & Mobile Ready)
- [x] **全网卡监听与代理穿透**：Vite 前端（5173）与 Node 后端（3001）均绑定 `0.0.0.0`，在局域网内任意手机、平板、电脑通过 `http://<LAN_IP>:5173` 即可畅玩。
- [x] **ComfyUI 远程穿透**：移动端无需直接访问 ComfyUI 端口，所有绘图指令与图像查看均由 Node 后端安全透明代理。
- [x] **响应式抽屉侧边栏**：移动端自动隐藏侧边栏，提供顶部快捷 `📊 状态` 按钮唤出平滑滑动抽屉。
- [x] **Safe Area 与触摸优化**：适配 iOS / Android 底部手势栏安全区（`env(safe-area-inset-bottom)`），触控区域均达到 44px+。
- [x] **弹窗自适应流式排版**：剧本选择弹窗、设置面板、故事工坊均在移动端支持分屏转垂直流式堆叠。

### 3.4 🛠️ 酒馆风格剧本工坊 (Story Creator)
- [x] **全图形化剧本编辑器**：零代码配置世界观描述、主角全局属性规则、预设 NPC 模板与开局设定。
- [x] **SillyTavern 风格软触发器**：支持配置时空（地点/时间）、数值阈值（`>`、`<`、`>=`、`<=`、`=`）、关键词（`contains`）等多重激活条件。
- [x] **Markdown / JSON 双模导入导出**：支持剧本在纯文本与可视化数据之间双向无损互转。

---

## 🧪 4. 质量保障与测试验证 (Quality Assurance)

项目配建了 31 项严格的单元与集成自动化测试套件（运行在 Node.js 原生 Test Runner 下）：

```text
✔ 1. GET /api/stories returns array of available stories
✔ 2. GET /api/stories/:id returns correct story detail
✔ 3. POST /api/game/init initializes player attributes and npc status correctly
✔ 4. /api/game/action returns 400 when gameState is missing
✔ 5. extractJson scrubs thinking tags and extracts valid JSON
✔ 6. extractJson fixes unclosed braces from truncated responses
✔ 7. extractJson strips non-printable ASCII control characters
✔ 8. applyAttributeChanges updates player and NPC attributes within bounds
✔ 9. applyAttributeChanges guards against undeclared attributes
✔ 10. /api/game/action maps history roles correctly and handles choices defensively
✔ 11. /api/game/action handles successful LLM response with state updates
✔ 12. /api/game/action falls back on invalid JSON output from LLM
✔ 13. /api/game/action falls back on network failure or missing apiKey
✔ 14. /api/game/action returns 400 when gameState is missing
✔ 15. compressHistory does not compress if history length <= 21
✔ 16. compressHistory triggers progressive summary rollup when history is long
✔ 17. compressHistory respects custom compressThreshold parameter (clamped >= 10)
✔ 18. checkAndCollectActiveTriggers aggregates active prompts upon satisfying conditions
✔ 19. checkAndCollectActiveTriggers supports all symbol operators: >, <, >=, <=, =
✔ 20. checkAndCollectActiveTriggers supports contains keyword checks (string & array)
✔ 21. evaluateActiveTriggers returns matchedTriggers and records triggers in history
✔ 22. buildComfyUIWorkflow constructs valid standard API workflow graph
✔ 23. /api/comfyui/status checks connectivity and returns status schema
✔ 24. /api/comfyui/generate returns error on missing prompt
✔ 25. /api/comfyui/view requires filename parameter
✔ 26. generateIllustrationPrompt synthesizes context-aware prompt correctly
✔ 27. /api/comfyui/progress/:promptId returns status object
✔ 28. POST /api/game/track-state handles background tracking and returns tracker state
✔ 29. Verify script files exist and parse correctly
✔ 30. parseMarkdownStory compiles Markdown script into compliant JSON
✔ 31. Story API endpoints: GET detail, POST save visual story, and DELETE story

============================================================
Tests: 31 passed, 0 failed, 31 total (320ms)
============================================================
```

---

## 🔮 5. 后续规划与路线图 (Future Roadmap)

1. **多模态视觉输入支持**：支持玩家上传手绘地图或角色参考图，由视觉 LLM 进行识图并代入剧情推演。
2. **多玩家联机跑团房间 (Multiplayer TRPG Room)**：基于 WebSocket 实现多名玩家在同一局域网/互联网房间共同跑团，由 AI GM 主持多角色回合制交互。
3. **语音合成与配音 (TTS Voice Acting)**：接入本地或云端 TTS（如 Edge-TTS / ChatTTS），为 GM 旁白与不同 NPC 生成个性化语音播报。
4. **LoRA 角色资产库绑定**：在故事工坊中为每个 NPC 绑定专用 LoRA 与触发词，确保 AI 生成的 NPC 插图形象保持 100% 一致性。
