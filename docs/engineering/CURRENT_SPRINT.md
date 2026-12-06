# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-004（《问剑九阴：江湖草莽》）+ FIX-006 / FIX-007 / FEEL-003 已完成独立红队 QA 复测销单，全量门禁全绿 `PASS`。**

## 1. 本轮已销单（2026-12-06）
- 规格蓝图：[FEAT-004_JIUYIN_MORTAL_SPEC.md](./FEAT-004_JIUYIN_MORTAL_SPEC.md)
- **FEAT-004**：`jiuyin_mortal.json` / `defaultStories.js` / 双端同构引擎 / `codexOverlay.js` / `server/index.js` / `standaloneEngine.js` / 四组件 UI 与 `CODE_REGISTRY.md`。
- **FIX-006**：`server/index.js:2416-2436` 动态 `newNpc` 接入 `sanitizeNpcExtensions`，保留 5 项扩展字段并落实新手村/传功锁。
- **FIX-007**：`server/utils/codexOverlay.js:45-55` 与 `standaloneEngine.js:104-113` 保留中文防坍缩，纯符号/无 ID 确定性走短哈希。
- **FEEL-003**：`chaosEngine.js:121-124` `hasHostileMaster` 同时判定 `'master'` 与 `'grandmaster'` 触发 `deadly` DC。

## 2. QA 复测全绿门禁实测数据（2026-12-06）
- 服务端单测：`96/96 passed`（`$env:NODE_ENV='test'; node --test server/test/*.test.js`，含 2 条 QA 边界用例）
- 前端 Lint：`oxlint` `0 errors`（5 warnings）
- 前端核心单测：`6 files, 71/71 passed`（`vitest`）
- 前端生产构建：`$env:NODE_ENV=''; npm run build --prefix client` 成功（`dist/` 产物落盘）
- 范围与登记：`node scripts/check-scope.mjs --strict` 通过
- 三对同构哈希 SHA256 逐字节一致：
  - `chaosEngine.js`: `0BC0BAE874F21411392420DA2E90C6CA084EF4B2B5764213CCC1AF5CABB172EC`
  - `dossierEngine.js`: `1D6B0555E340C3FE18D55B457B72F553446D7356EA261E2F95465D729C16A5C1`
  - `jiuyinCompendium.js`: `FA95079F50D532A35AEE12589E65298C74C5C00DA8B6195304285A91BE265EB3`
- 红线审计：`jiuyin_sandbox.json` 零改动；`server/saves/` 无测试残留 `codex_overlay_*.json`；业务源码零改动。

## 3. 上一轮归档基线（FEAT-003，2026-12-06 QA PASS）
- 服务端 `78/78 passed` · `oxlint` 0 errors · `vitest` 58/58 passed · `vite build` & `check-scope.mjs --strict` 均通过。
