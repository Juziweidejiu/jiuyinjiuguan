# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-010（《问道凡尘：青松坊市》洞府与护院阵法拦截 + 药圃灵田 + 百艺四维变化徽章 + 全品类结构化物价体系）已完成并适配 `shared/` 单源架构，全量门禁全绿 `PASS`。**

## 1. 本轮已销单（2026-12-08）
- **FEAT-010**：
  - 全品类物价基准：`shared/fanrenCompendium.js` 补齐 100 条图录 `priceRange`，新增 `FANREN_TRADE_CHANNELS`、`FANREN_ABODE_TIERS`、`FANREN_HERB_SEEDS`、`estimateItemPrice`（词典查表 + 自创兜底）与 `formatPriceAnchorPrompt`。
  - 洞府与护院阵法拦截：`shared/dossierEngine.js` 新增 8 个洞府/阵法/药圃纯函数；`shared/chaosEngine.js` 在洞府内激活隔绝/防护阵时拦截同阶窥伺与入室威胁并顺延至离院外出触发 `pendingOutsideThreat`。
  - 单源规则与双端交互：`shared/turnRules.js`、`shared/prompts.js`、`server/index.js`、`standaloneEngine.js`、`gameClient.js` 接入洞府初始化、聚灵加成、回合推进、Director 禁制锁与物价锚点及 3 个洞府操作接口；前端新增百艺变化徽章/跨档提示、行迹页洞府折叠卡片与储物袋估价标签。

## 2. 全量门禁实测数据（2026-12-08）
- 服务端单测：`132/132 passed`（`$env:NODE_ENV='test'; node --test server/test/*.test.js`）
- 前端核心单测：`3 files, 64/64 passed`（`vitest`）
- 前端 Lint：`oxlint` `0 errors, 2 warnings`
- 前端生产构建：`$env:NODE_ENV=''; npm run build --prefix client` 成功（221ms）
- 范围与登记：`node scripts/check-scope.mjs --strict` 通过（exit 0）
- 红线审计：`server/saves/`、`.env`、`server/utils/*` 与 `client/src/utils/*` 转发壳零越界改动；武侠零回归。

## 3. 上一里程碑归档
- **REFACTOR-001**（2026-12-07）：全仓代码精简、`shared/` 双端单源化与 `FEATURE_MAP.md`（生产代码净减 7,546 行）。
- **FEAT-008 / FEAT-009**（2026-12-06~07）：《问道凡尘》丹方图谱账本、丹药严格待炼化、大境界瓶颈、19 门校准功法、转修重修与双轨术法火候。
