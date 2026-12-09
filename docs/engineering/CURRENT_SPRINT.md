# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-016（NPC 储物袋双向流转 + 道友名录快捷赠礼 + 好感度 0~100 钳制）已完成独立红队全量门禁验收，全绿 `PASS`。**

## 1. 本轮已销单（2026-12-09）
- **FEAT-016（NPC 储物袋双向流转与快捷赠礼）**：
  - **双向入袋与防刷账本引擎**：`shared/npcPouch.js` 新增 `addNpcPouchItems`（物品叠加/更强法器自动换装佩器）、`computeNpcGiftAffinityDelta`、`giftAssetToNpc`（赠物品/未御法器/灵石、重复法器防空扣账平、敌对/离场/非法数量拦截）、`diffRemovedBagAssets` 与 `applyNarrativeNpcTransfers`（显式 `npcTransfers` 封顶主角本回合实减量 + 方向性叙事兜底入袋），`shared/gameState.js` 统一钳制 NPC `好感度/警惕度/敌意` 在 `0~100`。
  - **双端编排与确定性接口**：`shared/prompts.js` 注入 `pendingNpcGiftEvents` 与 `npcTransfers` 协议；`server/index.js` 新增 `POST /api/game/npc/gift`；`standaloneEngine.js` 与 `gameClient.js` 全量离线回退对齐，武侠剧本零侵入。
  - **道友名录赠礼 UI**：新增 `client/src/components/NpcGiftModal.jsx`（行囊物品/未御法器/赠予灵石三页签 + 预估好感 + 换装惊喜提示），`WorldSituationPanel.jsx` 对修仙在场非敌对道友展示「赠礼」按钮。

## 2. 全量门禁实测数据（2026-12-09）
- 服务端单测：`204/204 passed`（`$env:NODE_ENV='test'; node --test server/test/*.test.js`）
- 前端核心单测：`12 files, 132/132 passed`（`$env:NODE_OPTIONS='--no-experimental-webstorage'; npm test --prefix client`）
- 前端 Lint：`oxlint` `0 errors, 2 warnings`（`npm run lint --prefix client`）
- 前端生产构建：`$env:NODE_ENV=''; npm run build --prefix client` 成功（259ms）
- 范围与登记：`node scripts/check-scope.mjs --strict` 通过（exit 0）

## 3. 上一里程碑归档
- **FEAT-015（2026-12-09）**：修仙坊市 / 百宝阁 / 流动地摊 / 鬼市 / 拍卖会双轨交易系统。
- **FEAT-014（2026-12-09）**：修仙五档非重叠法器数值平衡 + `中品法器` 独立品阶 + 消耗品 `quality` 缩放与堆叠。
- **FEAT-013（2026-12-09）**：神识御器多法器阵位（3→6 件）、行囊法器临阵祭出与储物百宝格 7 类古风网格。
- **FEAT-012 / FIX-017（2026-12-09）**：法器数值实战化 + 修士储物袋明账化与神识探查 + 非战斗止血与确定性回灵/吸灵石。
