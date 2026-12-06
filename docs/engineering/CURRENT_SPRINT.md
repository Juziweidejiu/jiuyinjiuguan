# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-005（《问道凡尘：青松坊市》v2 凡人流修仙沙盒剧本）已完成独立红队 QA 验收，全量门禁全绿 `PASS`。**

## 1. 本轮已销单（2026-12-06）
- 规格蓝图：[FEAT-005_FANREN_XIUXIAN_SPEC.md](./FEAT-005_FANREN_XIUXIAN_SPEC.md)
- **FEAT-005**：`fanren_xiuxian.json`（9 属性/14 NPC/20 触发器/慢热开局）/ 双端同构 88 项 `fanrenCompendium.js` / `defaultStories.js` / 双端 `chaosEngine.js` & `dossierEngine.js` & `gameState.js` 题材隔离与修仙神谕池 / `codexOverlay.js` / `server/index.js` / `standaloneEngine.js` / 修仙语境 UI 三组件 / `CODE_REGISTRY.md`。

## 2. QA 全绿门禁实测数据（2026-12-06）
- 服务端单测：`107/107 passed`（`$env:NODE_ENV='test'; node --test server/test/*.test.js`）
- 前端 Lint：`oxlint` `0 errors`（5 warnings）
- 前端核心单测：`6 files, 74/74 passed`（`vitest`）
- 前端生产构建：`$env:NODE_ENV=''; npm run build --prefix client` 成功（196ms）
- 范围与登记：`node scripts/check-scope.mjs --strict` 通过
- 四对同构哈希 SHA256 逐字节一致：
  - `chaosEngine.js`: `649B37170BF55764C5D5067F94E523CDB818ACA1D15093136C1EC0FE2CFB3CA0`
  - `dossierEngine.js`: `257979FFA743C95707557DA8666C10D60F603E2FB4D4BC323B4962736AC9829D`
  - `jiuyinCompendium.js`: `FA95079F50D532A35AEE12589E65298C74C5C00DA8B6195304285A91BE265EB3`
  - `fanrenCompendium.js`: `E54DAE09E7BDF459C875B3E1EE1ABBE49A95FF28FED28E7C4B8F15EC1BE37CE9`
- 红线审计：`jiuyin_sandbox.json` 与 `jiuyin_mortal.json` 零改动；`server/saves/` 无测试残留。

## 3. 上一轮归档基线（FEAT-004，2026-12-06 QA PASS）
- 服务端 `96/96 passed` · `oxlint` 0 errors · `vitest` 71/71 passed · `vite build` & `check-scope.mjs --strict` 均通过。
