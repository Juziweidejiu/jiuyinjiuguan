# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-011（《五方山河图》世界/区域舆图系统 + UI 2.0 沉浸书案式前端重构）与 FIX-016 已完成修复与全量门禁验收，全绿 `PASS`。**

## 1. 本轮已销单（2026-12-08）
- **FEAT-011**：
  - 单源舆图引擎：`shared/worldMap.js`（及 `client/src/utils/worldMap.js` 1 行转发壳）实现《松川舆图》世界/区域节点拓扑、四类秘境动态状态、临时探索点 FIFO 挂靠、最短路与筑基遁速减免，以及 `[地理硬约束]` Prompt 注入。
  - 双端对齐与流水线接入：`shared/gameState.js`、`shared/turnRules.js`、`shared/prompts.js`、`server/index.js`、`standaloneEngine.js` 接入舆图状态初始化与每回合自动定位同步；武侠剧本严格零回归隔离。
  - UI 2.0 沉浸书案式前端重构：新增 `DeskTopBar`、`MiniMapCard`、`WorldMapModal` 与古风宣纸/松烟书案样式体系，支持节点/子地标/秘境一键启程与遁速时间预估。
- **FIX-016**：
  - 修复 `shared/worldMap.js#L953` `buildWorldMapPromptBlock` 误读 `gameState?.attributes?.neili`，统一为 `gameState?.playerAttributes?.neili ?? gameState?.attributes?.neili`（同步修正 `server/test/worldMap.test.js#L251`），消除筑基期 LLM 硬约束与前端舆图回合数不一致问题。

## 2. 全量门禁实测数据（2026-12-08）
- 服务端单测：`142/142 passed`（`$env:NODE_ENV='test'; node --test server/test/*.test.js`）
- 前端核心单测：`9 files, 99/99 passed`（`$env:NODE_OPTIONS='--no-experimental-webstorage'; npm test --prefix client`）
- 前端 Lint：`oxlint` `0 errors, 2 warnings`（`npm run lint --prefix client`）
- 前端生产构建：`$env:NODE_ENV=''; npm run build --prefix client` 成功（220ms）
- 范围与登记：`node scripts/check-scope.mjs --strict` 通过（exit 0）

## 3. 上一里程碑归档
- **FEAT-010**（2026-12-08）：洞府持久化与护院阵法拦截 + 药圃灵田 + 百艺四维变化徽章 + 全品类结构化物价体系。
- **REFACTOR-001**（2026-12-07）：全仓代码精简、`shared/` 双端单源化与 `FEATURE_MAP.md`（生产代码净减 7,546 行）。
- **FEAT-008 / FEAT-009**（2026-12-06~07）：《问道凡尘》丹方图谱账本、丹药严格待炼化、大境界瓶颈、19 门校准功法、转修重修与双轨术法火候。
