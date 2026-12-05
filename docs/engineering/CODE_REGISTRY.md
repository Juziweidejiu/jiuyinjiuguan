# CODE_REGISTRY.md — 公共模块、引擎与组件登记表

> 新增任何非测试源码文件时，请同步在此登记路径、职责与关键导出，防止重复造轮子。

---

## 1. 服务端引擎与状态工具（`server/`）

| 文件路径 | 职责说明 | 关键导出 / 端点 |
| :--- | :--- | :--- |
| `server/index.js` | Express 主服务、LLM 导演/追踪/摘要/生图调用、Basic Auth、静态托管 | `/api/game/action`、`fetchLLMDirector`、`fetchWorldStateTracker`、`compressHistory` |
| `server/utils/gameState.js` | 服务端状态对齐、动态属性上限计算与 Tracker 输出消毒 | `reconcileGameStateWithStory`、`getEffectiveAttrMax`、`applyAttributeMaxChanges`、`sanitizeTrackerState`、`VALID_DISPOSITIONS`、`resolveFallbackDisposition` |
| `server/utils/chaosEngine.js` | 高动荡沙盒核心纯函数（2d6 三段式裁决、分池神谕、暗流时钟、结局护栏、NPC 反制指令） | `classifyAction`、`resolveFateRoll`、`evaluateChaosOracle`、`advanceWorldClocks`、`buildDirectorChaosPromptBlock`、`enforceFateOutcomeGuard` |
| `server/utils/storyParser.js` | 剧本加载与解析校验 | `loadStoryFile` 等剧本解析方法 |
| `server/stories/jiuyin_sandbox.json` | 《九阴残卷》开放沙盒剧本定义（10 项量化成长、16 条触发器、L0/L1 文案铁律） | `globalAttributes`、`triggers`、`startNode` |

---

## 2. 前端核心引擎与工具（`client/src/`）

| 文件路径 | 职责说明 | 关键导出 |
| :--- | :--- | :--- |
| `client/src/services/standaloneEngine.js` | 纯前端/离线独立跑团引擎（需与服务端主循环保持规则一致） | `initGameState`、`executeAction`、`fetchLLMDirector`、`fetchWorldStateTracker`、`evaluateActiveTriggers`、`applyAttributeChanges` |
| `client/src/utils/gameState.js` | 前端状态对齐、动态属性上限与 Tracker 消毒工具 | `reconcileGameStateWithStory`、`getEffectiveAttrMax`、`applyAttributeMaxChanges`、`sanitizeTrackerState` |
| `client/src/utils/chaosEngine.js` | 服务端 `chaosEngine.js` 的浏览器零依赖同构镜像 | 与 `server/utils/chaosEngine.js` 完全一致（SHA256 同构校验） |
| `client/src/utils/storage.js` | 浏览器本地配置（API/Tracker/ComfyUI/主题/字体字号）读写与自动纠偏 | `getStoredLLMConfig`、`saveLLMConfig`、`fetchAndSyncConfig` |
| `client/src/data/defaultStories.js` | 内置离线兜底剧本列表 | `DEFAULT_STORIES` |

---

## 3. 前端页面与主题样式（`client/src/`）

| 文件路径 | 职责说明 | 关键导出 |
| :--- | :--- | :--- |
| `client/src/App.jsx` | 主舞台、导航栏快捷字号/字体/主题切换、剧情消息流与 `renderNarrativeContent` | `App`、`READING_FONT_MODES` |
| `client/src/components/StatusPanel.jsx` | 主角行迹与根骨修为展示（含 `layoutMode` 分段、`attr-cap-badge` 极境角标与组合 `WorldSituationPanel`） | `StatusPanel` |
| `client/src/components/WorldSituationPanel.jsx` | 江湖暗流、世界时钟、生图进度条与可折叠江湖名录（在场置顶展开、离场折叠单行） | `WorldSituationPanel` |
| `client/src/components/SettingsModal.jsx` | API / 追踪器 / ComfyUI / 外观排版实时预览弹窗 | `SettingsModal` |
| `client/src/components/StoryCreator.jsx` | 剧本工坊可视化编辑器 | `StoryCreator` |
| `client/src/styles/jiuyinTheme.css` | 藏经阁·古卷苍黄 / 玄檀泥金双主题变量与阅读字体样式覆盖 | `--jy-*`、`--font-*-cn` |

---

## 4. 工程脚本（`scripts/`）

| 文件路径 | 职责说明 |
| :--- | :--- |
| `scripts/comfy-tunnel.ps1` | 本地 RTX 4060 Ti ComfyUI (`127.0.0.1:8188`) 反向 SSH 隧道守护脚本 |
| `scripts/check-scope.mjs` | 零依赖 Git 变更范围汇总与 `CODE_REGISTRY.md` 同步核对脚本 |
