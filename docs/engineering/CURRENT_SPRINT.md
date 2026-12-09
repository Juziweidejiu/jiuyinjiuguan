# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-015（修仙坊市 / 百宝阁 / 流动地摊 / 鬼市 / 拍卖会双轨交易系统）已完成独立红队全量门禁验收，全绿 `PASS`。**

## 1. 本轮已销单（2026-12-09）
- **FEAT-015（修仙坊市与拍卖会双轨交易系统）**：
  - **双端单源坊市引擎**：新增 `shared/marketEngine.js`（及 `client/src/utils/marketEngine.js` 1 行转发壳），内建 7 家商铺（青松百宝阁/百药铺/赤焰铁铺/早市地摊/地下鬼市、枯藤坞驿市、盐津口沧溟货栈），按回合数确定性补货与上新（常驻商铺 8 回合、早市/鬼市 4 回合），支持好感/宗门收购溢价、带印记战利品仅鬼市销赃。
  - **定期拍卖会状态机**：每 16 回合周期在青松小拍与盐津口沧溟大拍轮换，支持预展清单、行囊珍品寄拍（跨期自动结算入账 `claimAuctionPayout`）、开拍期 `+5/+10/+20` 确定性 NPC 竞价与放弃落槌。
  - **双端编排、5 端点与 Prompt 硬约束**：`shared/gameState.js` 懒迁移、`shared/prompts.js` 注入在售清单/拍卖预告与近期交易流水、`server/index.js` 新增 5 个 `/api/game/market/*` 确定性端点、`standaloneEngine.js` 与 `gameClient.js` 全量离线回退对齐，武侠剧本零侵入。
  - **古风坊市与拍卖 UI**：新增 `MarketModal.jsx` 与 `AuctionPanel.jsx`，左侧卷签轨底部与顶栏接入「坊市」入口（开拍期朱红徽点提示），支持直接秒结算 +「议价」一键回填输入框双轨交互。

## 2. 全量门禁实测数据（2026-12-09）
- 服务端单测：`185/185 passed`（`$env:NODE_ENV='test'; node --test server/test/*.test.js`）
- 前端核心单测：`11 files, 122/122 passed`（`$env:NODE_OPTIONS='--no-experimental-webstorage'; npm test --prefix client`）
- 前端 Lint：`oxlint` `0 errors, 2 warnings`（`npm run lint --prefix client`）
- 前端生产构建：`$env:NODE_ENV=''; npm run build --prefix client` 成功（262ms）
- 范围与登记：`node scripts/check-scope.mjs --strict` 通过（exit 0）

## 3. 上一里程碑归档
- **FEAT-014（2026-12-09）**：修仙五档非重叠法器数值平衡 + `中品法器` 独立品阶 + 消耗品 `quality` 缩放与堆叠。
- **FEAT-013（2026-12-09）**：神识御器多法器阵位（3→6 件）、行囊法器临阵祭出与储物百宝格 7 类古风网格。
- **FEAT-012 / FIX-017（2026-12-09）**：法器数值实战化 + 修士储物袋明账化与神识探查 + 非战斗止血与确定性回灵/吸灵石。
