# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-012（法器数值实战化 + 修士储物袋明账化与神识探查 + 非战斗止血与确定性回灵/吸灵石）与 FIX-017 已完成独立红队全量门禁验收，全绿 `PASS`。**

## 1. 本轮已销单（2026-12-09）
- **FEAT-012**：
  - **修士储物袋单源引擎**：新增 `shared/npcPouch.js`（及 `client/src/utils/npcPouch.js` 1 行转发壳），为预设与动态修士按境界/宗门确定性生成 `equipped`（明面佩器）与 `pouch`（灵石/物品/法器）；老存档懒迁移自动补全；Tracker 防覆写；仅在场 NPC 实账注入 Prompt；缴获/交易真实扣减对方储物袋；右侧道友名录直接展示明面佩器，储物袋严格按「主角神识 > 对方门槛或已搜身」门控展示。
  - **法器数值实战化**：`shared/dossierEngine.js` 扩展 `computeDerivedStats` 词条加成（破甲/聚灵/敛息/护体），`shared/chaosEngine.js` 接入攻伐压制修正与护体法器真实减伤，`shared/gameState.js` 与 `StatusPanel.jsx` 统一叠加 `maxHpBonus` 至有效气血上限。
  - **非战斗止血与确定性回灵/吸灵石**：`shared/chaosEngine.js` 取消非战斗行动的中/下签零代价强制扣血；`shared/turnRules.js` 打坐吐纳由引擎确定性回复灵力与气血；新增 `absorbSpiritStone` 纯函数、`/api/game/absorb-spirit-stone` 双端接口与状态栏「吸灵石」即时快捷按钮。
- **FIX-017**：
  - 修复 `shared/dossierEngine.js` `computeDerivedStats` 仅读顶层 `gear.traits` 遗漏 `gear.stats.traits` 导致消毒后法器词条失效的 P0 缺陷，统一按 `Set` 合并去重。

## 2. 全量门禁实测数据（2026-12-09）
- 服务端单测：`166/166 passed`（`$env:NODE_ENV='test'; node --test server/test/*.test.js`）
- 前端核心单测：`10 files, 107/107 passed`（`$env:NODE_OPTIONS='--no-experimental-webstorage'; npm test --prefix client`）
- 前端 Lint：`oxlint` `0 errors, 2 warnings`（`npm run lint --prefix client`）
- 前端生产构建：`$env:NODE_ENV=''; npm run build --prefix client` 成功（228ms）
- 范围与登记：`node scripts/check-scope.mjs --strict` 通过（exit 0）

## 3. 上一里程碑归档
- **FEAT-011 / FIX-016**（2026-12-08）：《五方山河图》世界/区域舆图系统 + 动态秘境定位 + UI 2.0 沉浸书案式前端重构。
- **FEAT-010**（2026-12-08）：洞府持久化与护院阵法拦截 + 药圃灵田 + 百艺四维变化徽章 + 全品类结构化物价体系。
- **REFACTOR-001**（2026-12-07）：全仓代码精简、`shared/` 双端单源化与 `FEATURE_MAP.md`。
