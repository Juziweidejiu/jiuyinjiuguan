# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-002（《九阴残卷》古卷 A/B/C + 自定义 D 抉择面板与双端 `currentChoices` 联动）已通过全新独立红队 `role-qa` 验收（PASS），待用户确认推送与部署上线。**

## 1. 本轮已完成（FEAT-002）
- [x] **Wave 1 · 双端 `currentChoices` 与面板组件**：[server/index.js](../../server/index.js) 与 [standaloneEngine.js](../../client/src/services/standaloneEngine.js) 接入 `currentChoices` 抽取与兜底落盘（含 [jiuyin_sandbox.json](../../server/stories/jiuyin_sandbox.json) 开局选项）；新增 [ActionChoicesPanel.jsx](../../client/src/components/ActionChoicesPanel.jsx) 及 [jiuyinTheme.css](../../client/src/styles/jiuyinTheme.css) 古卷样式。
- [x] **Wave 2 · 主舞台接线与台账登记**：[App.jsx](../../client/src/App.jsx) 接入 `activeChoices`（优先 `gameState.currentChoices`，首回合兜底回落 `activeStoryDetail.startNode.choices`）并在 `.action-bar-container` 上方挂载 `<ActionChoicesPanel>`，支持点选直接提交、填入输入框微调与聚焦自定义输入；[CODE_REGISTRY.md](./CODE_REGISTRY.md) 已同步登记与修订职责。

## 2. 本轮实跑门禁结果（2026-12-06）
- `$env:NODE_ENV='test'; node --test server/test/*.test.js`：**73/73 passed**（0 fail, 0 skipped）
- `npm run lint --prefix client`：**0 errors**（4 pre-existing warnings，无新增 error/warning）
- `npx --prefix client vitest run src/components/ActionChoicesPanel.test.jsx src/components/StatusPanel.test.jsx src/components/WorldSituationPanel.test.jsx src/services/standaloneEngine.test.js`：**4/4 files passed, 42/42 passed**（0 failed, 0 skipped）
- `npm run build --prefix client`：**passed**（`vite build`）
- `node scripts/check-scope.mjs --strict`：**OK: 范围核对通过**

## 3. 上一轮归档基线（PLAN-004，含 `FIX-005`）
- 已由独立红队 `role-qa` 终验 PASS（`server/test/*.test.js` 71/71 passed，三页签与双端同构账本已合入工作区）。

## 4. 交接备注
- `client/src/App.illustration.test.jsx` 在 Node 无 `--localstorage-file` 时因历史 `localStorage.clear()` 调用失败（与本轮改动无关）。
- `server/saves/` 线上存档目录保持只读不动；待 `role-qa` 对 FEAT-002 验收通过后一并确认提交/部署。
