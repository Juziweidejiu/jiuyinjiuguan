# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**PLAN-001 高动荡开放沙盒引擎已完成全部 4 Wave 开发、QA 缺陷闭环修复与红队复测 PASS，待按需部署线上与推送远端。**

## 1. 本轮已完成
- [x] 初始化 Full 档 Engineering Harness 基线文档与 `scripts/check-scope.mjs`。
- [x] **Wave 1**：完成双端同构 `chaosEngine.js` 纯函数底座（2d6 三段式裁决 / 分池神谕 / 暗流时钟 / L0-L1 黑名单）与双端 `gameState.js` 扩展字段及 NPC 态度追踪。
- [x] **Wave 2**：接入 `server/index.js`（`/api/game/init` & `/api/game/action`）与 `client/src/services/standaloneEngine.js`，修复旧版丢失 NPC 心思与 `newNpc.isDynamic` 缺陷。
- [x] **Wave 3**：完成 `StatusPanel.jsx` 江湖暗流刻痕时钟与 NPC 态度展示、`App.jsx` 剧情流可折叠古风签文条与底部「稳妥/寻常/搏命」开关、`jiuyinTheme.css` 双主题适配。
- [x] **Wave 4（红队复测 & 修复闭环）**：修复 `FIX-001 ~ FIX-004`，由全新 `role-qa` 复测确认 **PASS**，并同步登记 `CODE_REGISTRY.md` 与 `TODO.md`。

## 2. 最新全量门禁基线（2026-12-05）
- `$env:NODE_ENV='test'; node --test server/test/*.test.js`：**55/55 passed**
- `npm run lint --prefix client`：**0 errors**（4 pre-existing warnings）
- `npx --prefix client vitest run src/components/StatusPanel.test.jsx src/services/standaloneEngine.test.js`：**2 files, 22 passed**
- `npm run build --prefix client`：**passed**
- `node scripts/check-scope.mjs --strict`：待终检确认通过

## 3. 交接备注
- 若需上线体验：可本地构建/上传变动文件至美西服务器重建 Docker 容器，并推送至 `origin/master`。
- 建议本轮收尾后执行 `/compact` 释放长对话上下文窗口。
