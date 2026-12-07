# HARNESS_AND_BASELINE.md — 工程基线与防回归红线

> 适用范围：L-TRPG Engine 全仓（`shared/` + `server/` + `client/` + `scripts/`）。模块定位见 [FEATURE_MAP.md](./FEATURE_MAP.md) 与 [CODE_REGISTRY.md](./CODE_REGISTRY.md)。

---

## 1. 协作流程与 Scope Lock（范围锁）
1. **设计先于复杂开发**：涉及 ≥ 3 个模块或需拆 ≥ 2 个切片的新需求，先由 `role-designer` 只读探查并产出切片与歧义清单（≤ 5 条），再按 Wave 派发 `role-dev`。
2. **单切片粒度上限**：单个开发任务包原则上至多修改 2~3 个文件，严禁对 >400 行文件整文件重写；超长任务必须分片并设看门狗防流式 EOF 静默卡死。
3. **先复用后新建**：改动前先查 `FEATURE_MAP.md` 与 `CODE_REGISTRY.md`；凡新增非测试源码文件，须同步登记到 `CODE_REGISTRY.md`，并以 `node scripts/check-scope.mjs --strict` 核验。
4. **双端单源铁律**：核心规则、数值钳制、词典、Prompt 与 LLM 工具一律在 `shared/` 单源维护；严禁在 `server/utils/*` 或 `client/src/utils/*` 的 1 行薄转发壳写逻辑。

---

## 2. 技术栈与已知环境陷阱（防踩坑基线）
1. **Windows Shell & 编码**：Windows PowerShell 5.1 不支持 `&&` / `||` 与 `rg`，请用 `;` 与 `Select-String`；禁止用 `>` 或无编码声明的 `Set-Content` 写入含中文源文件。
2. **容器与 ESM 解析**：`shared/package.json`（`{"type":"module"}`）是容器内 `server/index.js` 导入 `../shared/*.js` 的必需文件，严禁删除；`client/src/data/defaultStories.js` 导入 `server/stories/*.json` 必须保留 `with { type: 'json' }`；`client/vite.config.js` 须保留 `server.fs.allow: ['..']`。
3. **服务端测试隔离**：运行 `node --test server/test/*.test.js` 前必须设置 `$env:NODE_ENV='test'`；测试会向本地 `server/saves/config.json` 写入样例配置，部署时**严禁**将该文件上传覆盖线上 `/opt/llm-trpg-frame/data/saves/config.json`。
4. **前端单测命令**：执行 Vitest 时请指定 `npx --prefix client vitest run src`（避免在仓库根目录误扫 `server/test/*.test.js`）；`App.illustration.test.jsx` 有严格 `fetch` 白名单，不得在挂载阶段擅自新增请求。
5. **字体、排版与旧存档兼容**：`jiuyinTheme.css` 宋体栈禁用 `SimSun` 首选；正文保持安全 `**加粗**` 解析（禁 `dangerouslySetInnerHTML`）；新增 `gameState` 字段须在 `shared/gameState.js` 的 `reconcileGameStateWithStory` 中提供无感默认补全（注意该函数为**不可变返回 `nextState`**，调用方必须接收返回值）。

---

## 3. 分层验证门禁

| 阶段 | 命令 | 适用场景 |
| :--- | :--- | :--- |
| 前端静态检查 | `npm run lint --prefix client` | 每次前端源码改动必跑 |
| 前端核心快测 | `npx --prefix client vitest run src/components/StatusPanel.test.jsx src/services/standaloneEngine.test.js` | 每次状态/引擎/面板改动必跑 |
| 前端全量单测 | `npx --prefix client vitest run src` | 阶段收口与 QA 验收必跑 |
| 服务端全量单测 | `$env:NODE_ENV='test'; node --test server/test/*.test.js` | 每次 `shared/` 或服务端改动必跑 |
| 前端生产构建 | `$env:NODE_ENV=''; npm run build --prefix client` | 阶段收口与部署前必跑 |
| 范围与登记核对 | `node scripts/check-scope.mjs --strict` | 提交或交接前必跑 |
