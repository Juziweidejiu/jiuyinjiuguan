# AGENTS.md — L-TRPG Engine（问剑九阴跑团沙盒）工程基线

> 本文件为 AI 协作与研发调度入口（Engineering Harness）。详细规范与登记见 `docs/engineering/`，日常运维背景见 `docs/CONTEXT.md`。

## 1. 项目定位与目录职责
- **定位**：AI 文字跑团（TRPG）引擎 + 《问剑九阴：初入江湖（开放沙盒）》孵化器，支持服务端模式与纯前端独立引擎（Android/离线）。
- `shared/`：双端单源共享引擎（`package.json` 声明 ESM；含 `gameState.js`、`chaosEngine.js`、`dossierEngine.js`、`jiuyinCompendium.js`、`fanrenCompendium.js`、`llmClient.js`、`turnRules.js`、`prompts.js`，零 Node/DOM 依赖）。
- `server/`：Express 服务端、`server/index.js`（12 步回合编排 / Summary / ComfyUI / TTS / Basic Auth）、`server/utils/*`（5 组 `shared/` 1 行转发壳 + `codexOverlay`/`storyParser`/`ttsProxy`）、`server/stories/*.json`、`server/test/*.test.js`。
- `client/`：React 19 + Vite 前端、`client/src/App.jsx`、`client/src/components/`、`client/src/services/gameClient.js` & `standaloneEngine.js`、`client/src/utils/*`（5 组 `shared/` 1 行转发壳 + TTS/存储工具）、`client/src/styles/jiuyinTheme.css`。
- `scripts/`：工程与运维脚本（含 `comfy-tunnel.ps1`、`check-scope.mjs`）。
- **双端对齐约束**：**优先修改 `shared/` 单源**（核心规则、数值钳制、Prompt 与 LLM 工具统一在 `shared/` 维护，严禁在 `server/utils/*` 或 `client/src/utils/*` 的 1 行转发壳写逻辑）；编排层 `server/index.js` 与 `client/src/services/standaloneEngine.js` 须保持 12 步流水线顺序一致。

## 2. 分层验证命令（Windows PowerShell）
- **开发期快测（1~5s）**：
  - 前端 Lint：`npm run lint --prefix client`
  - 前端单测：`npx --prefix client vitest run src/components/StatusPanel.test.jsx src/services/standaloneEngine.test.js`
  - 服务端单测：`$env:NODE_ENV='test'; node --test server/test/*.test.js`
- **收口期全检（阶段末尾 / 上线前）**：
  - 前端构建：`npm run build --prefix client`
  - 范围核对：`node scripts/check-scope.mjs`

## 3. 工程红线（不可违背）
1. **Scope Lock（范围锁）**：每次任务只改动确认过的 Allowed Files；新增非测试源码文件须同步登记到 `docs/engineering/CODE_REGISTRY.md`。
2. **禁止提交私密与本地运行存档**：严禁提交或向线上覆写 `server/saves/*.json`（除 `.gitkeep` 外）及 `.env`。
3. **Windows 中文防乱码**：严禁使用 PowerShell `>` / 无编码声明的 `Get-Content` 写入含中文源文件；统一用结构化编辑工具或显式 UTF-8 无 BOM。
4. **《问剑九阴》文案红线**：剧本、触发器、签文与神谕文案严禁使用修仙/系统/穿越/网文油腻禁用词（L0/L1 黑名单详见 `server/stories/jiuyin_sandbox.json`）。
5. **诚实汇报与证据闭环**：所有完成声明必须附带实际运行后的命令结果与文件范围核对。

## 4. Harness 文档索引
- AI 功能速查与精准定位地图：[docs/engineering/FEATURE_MAP.md](./docs/engineering/FEATURE_MAP.md)
- 权威任务与缺陷台账：[TODO.md](./TODO.md)
- 当前迭代接力棒（≤ 100 行）：[docs/engineering/CURRENT_SPRINT.md](./docs/engineering/CURRENT_SPRINT.md)
- 完整基线与回归红线：[docs/engineering/HARNESS_AND_BASELINE.md](./docs/engineering/HARNESS_AND_BASELINE.md)
- 公共模块与工具登记：[docs/engineering/CODE_REGISTRY.md](./docs/engineering/CODE_REGISTRY.md)
