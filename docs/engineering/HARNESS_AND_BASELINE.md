# HARNESS_AND_BASELINE.md — 工程基线与防回归红线

> 适用范围：`f:\workBench\llm-trpg-frame` 全仓（服务端 + 前端 + 沙盒剧本 + 工程脚本）。

---

## 1. 协作流程与 Scope Lock（范围锁）
1. **设计先于复杂开发**：涉及 ≥ 3 个模块或需拆 ≥ 2 个开发切片的新需求，先由 `role-designer` 只读探查并产出规划与待拍板歧义清单（≤ 5 条），经用户确认后再按 Wave 派发 `role-dev`。
2. **单切片粒度上限**：单个开发任务包原则上至多修改 2~3 个文件，且单文件新增/重写控制在小步可验证范围内（避免大文件全量重写引发断流或回归）。
3. **先复用后新建**：改动前先查 `docs/engineering/CODE_REGISTRY.md`；凡新增非测试源码文件，必须在同一变更中登记到 `CODE_REGISTRY.md`，可通过 `node scripts/check-scope.mjs --strict` 校验。

---

## 2. 技术栈与已知环境陷阱（防踩坑基线）
1. **Windows Shell**：工作区在 Windows PowerShell 5.1 运行，不支持 `&&` / `||` 链式拼接与 `rg` 命令；使用 `;` 与 `Select-String`。
2. **服务端测试隔离**：运行 `node --test server/test/*.test.js` 前必须设置 `$env:NODE_ENV='test'`，避免误触发线上退避等待或启动监听；注意测试可能会写入本地 `server/saves/config.json`，部署时**严禁**将该测试存档上传覆盖服务器 `/opt/llm-trpg-frame/data/saves/config.json`。
3. **前端测试注意事项**：`client/src/App.illustration.test.jsx` 若直接在未配 `--localstorage-file` 的 Node 环境跑可能因 `localStorage` 报环境异常；开发期优先运行已通过的精准单测或带好隔离参数。
4. **中文与字体规范**：
   - `jiuyinTheme.css` 中宋体栈禁用 Windows 原生 `SimSun` 作为正文首选，防止锯齿发虚。
   - 正文排版保持 `white-space: pre-wrap`、`text-align: left` 与安全 `**加粗**` 解析（禁止直接 `dangerouslySetInnerHTML`）。
5. **动态属性与旧存档兼容**：任何新增 `gameState` 字段必须兼容既有存档结构，读取时提供安全默认值并在 `reconcileGameStateWithStory` 中完成无感补全。

---

## 3. 分层验证门禁

| 阶段 | 命令 | 适用场景 |
| :--- | :--- | :--- |
| 前端静态检查 | `npm run lint --prefix client` | 每次前端源码改动必跑 |
| 前端核心单测 | `npx --prefix client vitest run src/components/StatusPanel.test.jsx src/services/standaloneEngine.test.js` | 每次状态/引擎/面板改动必跑 |
| 服务端单测 | `$env:NODE_ENV='test'; node --test server/test/*.test.js` | 每次服务端/状态迁移改动必跑 |
| 前端全量构建 | `npm run build --prefix client` | 阶段收口与部署前必跑 |
| 范围核对 | `node scripts/check-scope.mjs` | 提交或交接前核对增量与登记 |
