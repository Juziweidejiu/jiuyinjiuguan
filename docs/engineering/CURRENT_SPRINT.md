# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**PLAN-004（《九阴残卷》双端武学招式与行囊账本系统，含 `FIX-005`）已完成开发、台账登记与全新独立红队 `role-qa` 终验（PASS），待用户确认提交/上线。**

## 1. 本轮已完成（PLAN-004）
- [x] **双端同构典籍与账本引擎**：新增 [server/utils/jiuyinCompendium.js](../../server/utils/jiuyinCompendium.js) / [client/src/utils/jiuyinCompendium.js](../../client/src/utils/jiuyinCompendium.js)（14 武学、8 内功、10 装备、10 物品，SHA256 逐字节一致）与 [server/utils/dossierEngine.js](../../server/utils/dossierEngine.js) / [client/src/utils/dossierEngine.js](../../client/src/utils/dossierEngine.js)（增量结算、L0/L1 出戏词清洗、兵刃属性联动、穿脱/切内功，SHA256 逐字节一致）。
- [x] **双端主循环与剧本接入**：[server/utils/gameState.js](../../server/utils/gameState.js) 与 [client/src/utils/gameState.js](../../client/src/utils/gameState.js) 新增 `isDossierEnabledStory`；[server/stories/jiuyin_sandbox.json](../../server/stories/jiuyin_sandbox.json) 启用 `enableDossier` 与触发器 `grantDossier`；[server/index.js](../../server/index.js) 与 [standaloneEngine.js](../../client/src/services/standaloneEngine.js) 接入 `playerDossier` 与 `combatEval` 隐藏推演。
- [x] **左栏三页签与交互组件**：[StatusPanel.jsx](../../client/src/components/StatusPanel.jsx) 新增「行迹 / 武学 / 行囊」三页签，落地 [DossierMartialTab.jsx](../../client/src/components/DossierMartialTab.jsx) 与 [DossierGearTab.jsx](../../client/src/components/DossierGearTab.jsx) 并接入 [App.jsx](../../client/src/App.jsx)。
- [x] **台账登记与派生手册（Wave 3 · Slice 3B）**：更新 [CODE_REGISTRY.md](./CODE_REGISTRY.md)（登记 6 个新增非测试源码文件及既有模块新职责），由典籍库动态生成 [JIUYIN_COMPENDIUM_GUIDE.md](./JIUYIN_COMPENDIUM_GUIDE.md)。

## 2. 最新全量门禁基线（2026-12-06 实跑）
- `$env:NODE_ENV='test'; node --test server/test/*.test.js`：**71/71 passed**
- `npm run lint --prefix client`：**0 errors**（4 pre-existing warnings）
- `npx vitest run src/components/StatusPanel.test.jsx src/components/WorldSituationPanel.test.jsx src/services/standaloneEngine.test.js`（`client/` 目录）：**3/3 files passed, 36/36 passed**（0 failed, 0 skipped；`FIX-005` 已固定 `Math.random()` 确定性桩并连续 3 次全绿）
- `npm run build --prefix client`：**passed**
- `node scripts/check-scope.mjs --strict`：**OK: 范围核对通过**

## 3. 交接备注
- `client/src/App.illustration.test.jsx` 在 Node 无 `--localstorage-file` 时因历史 `localStorage.clear()` 调用失败（与本轮改动无关）。
- `server/saves/` 线上存档目录保持只读不动；验收通过并部署时需同步更新服务端 `server/stories/jiuyin_sandbox.json`、`server/utils/`、`server/index.js` 及前端构建产物。
