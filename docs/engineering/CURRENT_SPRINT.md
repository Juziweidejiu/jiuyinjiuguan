# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**PLAN-003（《九阴残卷》剧本重塑与双端奇遇神谕池升级）已完成开发、独立红队 QA 验收（PASS）与台账更新。**

## 1. 本轮已完成（PLAN-003）
- [x] **网页端共创与定调**：完成 3 轮讨论，确认精简书名《九阴残卷》、金陵「聚文书局」双面潜龙开局、明朗快意奇遇风、全面剔除《问剑三岔口》设定与“12旬论剑”，沿用 L0/L1 去 AI 味门禁。
- [x] **Wave 1（1A 核心剧本）**：重写 [jiuyin_sandbox.json](../../server/stories/jiuyin_sandbox.json)（10 项可量化成长含 `jiuyin_pages`/`cover` + `startNode` + 16 条创意触发器 + 4 位性格锚点）。
- [x] **Wave 1（1B 双端奇遇神谕池）**：同步替换 [server/utils/chaosEngine.js](../../server/utils/chaosEngine.js) 与 [client/src/utils/chaosEngine.js](../../client/src/utils/chaosEngine.js) 8 条欢乐奇遇神谕，同步更新 [chaos.test.js](../../server/test/chaos.test.js)。
- [x] **Wave 2（独立红队验收 & 登记）**：全新 `role-qa` 审计确认 **PASS**，双端 SHA256 同构校验通过，同步更新 [CODE_REGISTRY.md](./CODE_REGISTRY.md) 与 [TODO.md](../../TODO.md)。

## 2. 最新全量门禁基线（2026-12-05）
- `$env:NODE_ENV='test'; node --test server/test/*.test.js`：**55/55 passed**
- `npm run lint --prefix client`：**0 errors**（4 pre-existing warnings）
- `npx --prefix client vitest run client/src/components/StatusPanel.test.jsx client/src/components/WorldSituationPanel.test.jsx client/src/services/standaloneEngine.test.js`：**3 files, 28 passed**
- `npm run build --prefix client`：**passed**
- `node scripts/check-scope.mjs --strict`：**OK: 范围核对通过**

## 3. 交接备注
- `client/src/App.illustration.test.jsx` 在 Node `v26.13.1` 无 `--localstorage-file` 时因历史 `localStorage.clear()` 调用失败（与本轮改动无关）。
- `server/saves/` 线上存档目录保持只读不动；本次上线需同时覆盖美西 `/opt/llm-trpg-frame/data/stories/jiuyin_sandbox.json`（容器挂载卷）与 `server/stories/`、`server/utils/`、`client/src/utils/` 后重建容器。
