# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**PLAN-002（桌面三栏典籍布局与侧栏信息减负）已完成全部 4 Wave 开发、独立红队 QA 验收（PASS）与模块登记，待按需部署线上并推送远端。**

## 1. 本轮已完成（PLAN-002）
- [x] **角色 00 设计与用户拍板**：完成 [PLAN-002-three-column-layout.md](../plans/PLAN-002-three-column-layout.md) 并拍板全部 5 项设计决策。
- [x] **Wave 1（1A）**：新建 `WorldSituationPanel.jsx` + `WorldSituationPanel.test.jsx`（江湖暗流 + 可选生图条 + 在场置顶默认展开/离场单行折叠江湖名录）。
- [x] **Wave 2（2A / 2B）**：改造 `StatusPanel.jsx` 支持 `layoutMode` 分段、极境同行角标 + 悬停 `title`、行迹紧凑化；在 `App.jsx` 与 `index.css` 装配 `>= 1280px` 三栏断点与 `< 1280px` / `<= 768px` 降级隔离。
- [x] **Wave 3（3A）**：在 `jiuyinTheme.css` 适配古卷苍黄 / 玄檀泥金双主题右栏、防套娃嵌套重置、折叠交互与 `1280px+` `820px` 中栏阅读宽。
- [x] **Wave 4（独立红队验收 & 登记）**：全新 `role-qa` 审计确认 **PASS**，同步登记 [CODE_REGISTRY.md](./CODE_REGISTRY.md) 与 [TODO.md](../../TODO.md)。

## 2. 最新全量门禁基线（2026-12-05）
- `$env:NODE_ENV='test'; node --test server/test/*.test.js`：**55/55 passed**
- `npm run lint --prefix client`：**0 errors**（4 pre-existing warnings）
- `npx --prefix client vitest run src/components/StatusPanel.test.jsx src/components/WorldSituationPanel.test.jsx src/services/standaloneEngine.test.js`：**3 files, 28 passed**
- `npm run build --prefix client`：**passed**
- `node scripts/check-scope.mjs --strict`：**OK: 范围核对通过**

## 3. 交接备注
- `client/src/App.illustration.test.jsx` 在 Node `v26.13.1` 无 `--localstorage-file` 时因历史 `localStorage.clear()` 调用失败（与本轮改动无关）。
- 如需线上体验：可上传前端构建/变动文件至美西服务器重建 Docker 容器，并推送至 `origin/master`。
