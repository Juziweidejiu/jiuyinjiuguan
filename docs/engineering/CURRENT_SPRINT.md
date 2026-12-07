# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**REFACTOR-001（全仓代码精简、`shared/` 双端单源化、前端瘦身与 AI 速查地图 `FEATURE_MAP.md`）已完成独立红队 QA 验收，全量门禁全绿 `PASS`。**

## 1. 本轮已销单（2026-12-07）
- **REFACTOR-001**：
  - Wave 1：`shared/` 单源基建（`shared/package.json`、`Dockerfile`、`vite.config.js`）、5 组双端镜像单源化（`chaosEngine`/`dossierEngine`/`jiuyinCompendium`/`fanrenCompendium`/`gameState` 留 1 行薄转发壳）、`defaultStories.js` 主线剧本 JSON 复用与 5 组同构单测升级。
  - Wave 2：抽离 `shared/llmClient.js`、`shared/turnRules.js`、`shared/prompts.js`，瘦身 `server/index.js`（-903 行）与 `standaloneEngine.js`（-730 行）。
  - Wave 3：删死文件 `client/src/App.css`、保守精简 `index.css` / `jiuyinTheme.css`（合计 -583 行），从 `App.jsx` 抽离 `gameClient.js`、`LoadGameModal.jsx`、`StorySwitcherModal.jsx`（-584 行），并完成 `shared/dossierEngine.js` 内部去重。
  - Wave 4：新建 172 行 AI 精准定位地图 `docs/engineering/FEATURE_MAP.md`，同步 `CODE_REGISTRY.md`、`AGENTS.md` 并清理过期历史规划文档。
  - **体量实测**：生产代码 `33,433` → `25,887` 行（**-7,546 行 / -22.6%**，纯 JS/JSX `-6,963` 行 / `-26.3%`）。

## 2. QA 全绿门禁实测数据（2026-12-07）
- 服务端单测：`128/128 passed`（`$env:NODE_ENV='test'; node --test server/test/*.test.js`）
- 前端单测：`7 files, 89/89 passed`（`npx --prefix client vitest run src`）
- 前端 Lint：`oxlint` `0 errors, 2 warnings`
- 前端生产构建：`$env:NODE_ENV=''; npm run build --prefix client` 成功（630ms，49 modules）
- 范围与登记：`node scripts/check-scope.mjs --strict` 通过（exit 0）
- 红线审计：`server/saves/`、`.env`、`server/stories/*.json` 零 Git 变动；`shared/dossierEngine.js` 零外部 import。

## 3. 上一里程碑归档
- **FEAT-008 / FEAT-009**（2026-12-06~07）：《问道凡尘》丹方图谱账本、丹药严格待炼化、大境界瓶颈、19 门校准功法、转修重修与双轨术法火候。
- **FEAT-005**（2026-12-06）：《问道凡尘：青松坊市》凡人流修仙开放沙盒剧本与双端 88 项百宝词典。
