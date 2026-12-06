# FEAT-004：《问剑九阴：江湖草莽》独立剧本与全机制重构规格书

> 状态：已切片待排期 | 目标：新增纯正明代草莽开局剧本 `jiuyin_mortal`，重构双端同构骰子、门派身份、数值化装备物品、动态生成边界与外置只增 Overlay 扩展池。

## 1. 范围边界与歧义收口

### 明确非目标（Out of Scope）
- **零回归冻结**：`server/stories/jiuyin_sandbox.json` 内容与机制零改动；`L0_L1_BLACKLIST_RE` 规则与 `window.speechSynthesis` 禁令不变。
- **不改视觉/音频基础架构**：不改动 TTS 代理、ComfyUI 生图与 CSS 主题大框架；不写持久化数据库迁移脚本。

### 待拍板歧义清单（≤ 5 条，均附推荐默认方案）
1. **开场白“魂穿”与 `L0_L1_BLACKLIST_RE` 冲突**：黑名单含字面词 `魂穿`，且要求不修改 `L0_L1_BLACKLIST_RE`。**推荐**：`startNode.text` 用“梦魇初醒、魂灵借身重活”白描一笔带过宿世残忆，不出现字面“魂穿”二字，避免自触发清洗。
2. **动态装备/物品兼容 `jiuyin_sandbox`**：旧剧本无 `notoriety` 或四档品阶字段。**推荐**：`chaosEngine`/`dossierEngine` 对缺失 `notoriety`、`sectProfile`、`stats` 的旧档走零值安全兜底，确保 `jiuyin_sandbox` 零回归。
3. **离线端 Overlay 存储键**：离线模式无服务端文件系统。**推荐**：使用 `localStorage` 键 `ltrpg_codex_overlay_<storyId>` 存储同构结构，并随【收录入志】同步读写。
4. **`useDossierItem` 与回合消耗关系**：点击【使用】丹药/抄本是立即消耗还是占一回合。**推荐**：即时确定性结算属性/Buff 并压入 `pendingItemEvents`（最多保留 3 条），由下一回合 Director 叙事消化并清空。

---

## 2. 核心技术契约（双端同构铁律）

### 2.1 独立剧本 `server/stories/jiuyin_mortal.json` & `client/src/data/defaultStories.js`
- **基础配置**：`id: "jiuyin_mortal"`, `title: "问剑九阴：江湖草莽"`, `enableDossier: true`, `artProfile: "jiuyin_3d"`。
- **白板属性**：`hp:100`, `injury:0`, `neili:0`, `comprehension:5`, `silver:2`, `gear:0`, `reputation:0`, `karma:50`, `notoriety:0`, `jiuyin_pages:0`（其中 `neili/comprehension/gear/reputation/hp` 配 `hardMax`）。
- **开局起点**：`苏州城郊·暮色之村` 货行杂役遭劫火余生；`activeNpcs: []`；开局 3 选（求医/寻工/摸尸探路）。
- **20 条四轨触发器**：生存破冰 5 + 门派（拜师/晋升/出师/叛师/清门）6 + 奇遇黑市锻造 5 + 九阴暗线 4。

### 2.2 骰子与神谕重构（`chaosEngine.js`）
- **三档 DC**：`routine(6/9)` 寻常、`risky(7/10)` 险事、`deadly(8/11)` 绝险（由动作分类与敌我阶差映射）。
- **姿态重做（`STANCE_CONFIG`）**：`cautious`（`rollMod:+1, costMod:-2` 保底免大伤）、`normal`（`0/0`）、`desperate`（`rollMod:+2, costMod:+6` 必扣气血或加内伤，上签触发暴击收益）。
- **极值与保底**：裸骰 `12`（天成：强制上签 + `comprehension +2`）；裸骰 `2`（大拙：强制下签吃伤 + `comprehension +2`）；普通下签保底 `comprehension +1` 或执念属性 `+1`。
- **日常与练功**：收缩 `ROUTINE_PATTERN` 仅匹配纯粹无风险生活动作（避免误放行涉险）；练功事件采用“底薪稳增 + 顿悟暴击”双轨。
- **修正聚合**：接入 `derivedStats.combatRollMod` / `stealthRollMod` 与 `activeBuffs`，总修正硬封顶 `clamp(totalMod, -4, +4)`。
- **3 层境界神谕池**：依据 `neili` 与 `jiuyin_pages` 路由 `grassroots`（草根市井）/ `jianghu`（门派江湖）/ `jiuyin`（九阴暗流）三池。

### 2.3 账本、门派、数值化与动态边界（`dossierEngine.js` + `jiuyinCompendium.js`）
- **门派档案 `playerDossier.sectProfile`**：`{ sectId, sectName, rank, contribution, status, formerSects }`（`status`: `'none'|'disciple'|'graduated'|'traitor'`）。硬锁：`status === 'disciple'` 时禁止拜入新门；叛师（转 `'traitor'`）强制触发 DC `8/11` 废功检定 + 6 格 `清理门户` 世界时钟 + `notoriety +25`。
- **四档品阶硬边界表**（`凡品 / 良品 / 百炼 / 奇珍`）：
  | 品阶 | 武器 `atk / rollMod` | 防具 `def / maxHpBonus / stealthMod` | 饰品（最多 2 项） |
  | :--- | :--- | :--- | :--- |
  | 凡品 | `atk:2~6, rollMod:0` | `def:1~4, maxHpBonus:0~10, stealthMod:-1~1` | `neili/comp/karma:0~5` |
  | 良品 | `atk:7~14, rollMod:0~1` | `def:5~10, maxHpBonus:10~25, stealthMod:0~1` | `单项<=12, notorietyMod:-5~5` |
  | 百炼 | `atk:15~26, rollMod:1~2` | `def:11~18, maxHpBonus:25~50, stealthMod:0~2` | `单项<=25, notorietyMod:-10~10` |
  | 奇珍 | `atk:27~42, rollMod:2~3` | `def:19~28, maxHpBonus:50~90, stealthMod:1~2` | `单项<=45, notorietyMod:-20~20` |
  - 武器必含 `weaponType` & `traits`（白名单：`易损/利刃/破甲/轻灵/断金/淬毒/隐匿/固本`）；物品含 `useMode('instant'|'combat_buff'|'study'|'curio')`、`req`、`effects({ attrDelta, nextRollBuff, unlockArtId })`、`narrativeCue`。
- **确定性结算导出**：`computeDerivedStats(dossier)`、`useDossierItem(dossier, itemId, gameState)`（返回 `{ nextDossier, nextAttributes, activeBuffsDelta, unlockedArt, itemEvent, guardNotes }`）、`pendingItemEvents`（挂于 `gameState` 供导演消费）。
- **LLM 动态生成四步双保险**：① 境界限流（`neili<20` 限良品，`20~79` 限百炼，`>=80` 放行奇珍）；② 数值按品阶硬 Clamp；③ 词条白名单过滤 + `L0_L1_BLACKLIST_RE` 清洗；④ ID 强制 `dyn_eq_` / `dyn_item_` 前缀隔离。
- **动态 NPC 扩展字段**（`gameState.js`）：`tier('grassroots'|'elite'|'master')`、`sectId`、`quirk`、`teachableArts[]`、`lootTags[]`，叠加地域境界锁与传功阶位锁校验。

### 2.4 外置只增 Overlay 扩展池（`codexOverlay.js` + 前端镜像）
- **存储隔离**：服务端写入 `server/saves/codex_overlay_<storyId>.json`（永不改写 `server/stories/*.json`）；离线写入 `localStorage['ltrpg_codex_overlay_' + storyId]`。
- **HTTP API**：`GET /api/codex/:storyId`、`POST /api/codex/promote`（入参 `{ storyId, bucket, entry }`，校验洗净后追加）、`DELETE /api/codex/:storyId/:bucket/:id`。开新档（`/api/game/init` & `initGameState`）浅合并 Overlay 到运行时目录。

---

## 3. 波次切片排期（Wave 1 ~ Wave 4）

> 粒度铁律：每 Slice ≤ 3 核心文件、单文件净增/改 ≤ 350 行；双端同构文件须保持 SHA256 一致。

### Wave 1（基础剧本、典籍数值化与骰子重构，A/B 并行）
- **Slice 1A — 剧本与典籍数值化扩充**（模型：`pro`，依赖：无）
  - **Allowed Files**：`server/stories/jiuyin_mortal.json`、`client/src/data/defaultStories.js`、`server/utils/jiuyinCompendium.js`、`client/src/utils/jiuyinCompendium.js`、`server/test/story.test.js`、`server/test/compendium.test.js`
  - **Frozen Modules**：`server/stories/jiuyin_sandbox.json`、`server/utils/chaosEngine.js`、`server/utils/dossierEngine.js`
  - **共享契约**：`GEAR_SEED` 补齐 `tier/stats`（含 `weaponType/atk/rollMod/traits` 或防具/饰品字段）；`ITEM_SEED` 补齐 `useMode/req/effects/narrativeCue`；扩充草莽前中后期入门武学、内功与装备；`jiuyin_mortal.json` 含 20 触发器且通过 `storyParser` 校验。
  - **AC**：`node --test server/test/story.test.js server/test/compendium.test.js` 全绿；`jiuyin_sandbox.json` 零改动；双端 `jiuyinCompendium.js` 哈希一致。
- **Slice 1B — 双端同构骰子与神谕重构**（模型：`pro`，依赖：无）
  - **Allowed Files**：`server/utils/chaosEngine.js`、`client/src/utils/chaosEngine.js`、`server/test/chaos.test.js`
  - **Frozen Modules**：`server/utils/dossierEngine.js`、`server/index.js`、`server/stories/jiuyin_sandbox.json`
  - **共享契约**：`resolveFateRoll({ ..., derivedStats, activeBuffs })` 输出含 `dcTier('routine'|'risky'|'deadly')`、`dc`、`rawRoll`、`crit`、`fumble`、`guaranteedGain`；`evaluateChaosOracle({ ..., neili, jiuyinPages })` 支持三层神谕池。
  - **AC**：`node --test server/test/chaos.test.js` 覆盖三档 DC、三姿态、裸骰 12/2、总修正 `[-4,4]` 封顶、3 层神谕与练功底薪顿悟全绿；双端 `chaosEngine.js` 哈希一致。

### Wave 2（账本机制、Overlay 存储与状态消毒，A/B 并行，依赖 Wave 1）
- **Slice 2A — 门派锁、装备属性聚合与物品结算**（模型：`pro`，依赖：Wave 1A）
  - **Allowed Files**：`server/utils/dossierEngine.js`、`client/src/utils/dossierEngine.js`、`server/test/dossier.test.js`
  - **Frozen Modules**：`server/utils/chaosEngine.js`、`server/index.js`、`client/` 组件
  - **共享契约**：新增导出 `computeDerivedStats(dossier)`、`useDossierItem(dossier, itemId, gameState)`、`applySectAction(dossier, sectChange, gameState)`、`sanitizeDynamicEntry(kind, raw, neili)`；`createEmptyPlayerDossier()` 含 `sectProfile`；`applyDossierChanges` 集成叛师惩罚与动态 Clamp。
  - **AC**：`node --test server/test/dossier.test.js` 覆盖拜师/出师/叛师锁、4 档 Clamp、词条白名单、`dyn_eq_`/`dyn_item_` 隔离、`useDossierItem` 确定性结算全绿；单文件修改 ≤ 350 行；双端哈希一致。
- **Slice 2B — 外置 Overlay 池与 NPC 扩展字段消毒**（模型：`flash`，依赖：Wave 1A）
  - **Allowed Files**：`server/utils/codexOverlay.js`（新建）、`server/utils/gameState.js`、`client/src/utils/gameState.js`、`server/test/api.test.js`
  - **Frozen Modules**：`server/stories/*.json`、`server/utils/dossierEngine.js`
  - **共享契约**：`codexOverlay.js` 导出 `readCodexOverlay(storyId)`、`promoteCodexEntry(storyId, bucket, entry)`、`deleteCodexEntry(storyId, bucket, id)`、`mergeOverlayWithCompendium(base, overlay)`；`gameState.js` 兼容旧档缺失 `notoriety/activeBuffs/pendingItemEvents` 并消毒动态 NPC `tier/sectId/quirk/teachableArts/lootTags`。
  - **AC**：Overlay CRUD 与传功阶位锁单测通过；旧档 `reconcileGameStateWithStory` 零崩溃；单文件变更 ≤ 350 行。

### Wave 3（双端主循环接线，A/B 并行，依赖 Wave 2）
- **Slice 3A — 服务端主循环与 Codex/物品端点**（模型：`pro`，依赖：Wave 2A, 2B）
  - **Allowed Files**：`server/index.js`、`server/test/api.test.js`、`server/test/llm.test.js`
  - **Frozen Modules**：`client/`、`server/utils/*.js`
  - **共享契约**：新增 `POST /api/game/use-item`、`GET /api/codex/:storyId`、`POST /api/codex/promote`、`DELETE /api/codex/:storyId/:bucket/:id`；`/api/game/init` 浅合并 Overlay；`/api/game/action` 传入 `derivedStats`/`activeBuffs` 给 `resolveFateRoll` 并将 `pendingItemEvents` 与预算表注入 Director Prompt 后清空。
  - **AC**：`node --test server/test/*.test.js` 全绿；`server/index.js` 外科手术式增量改动 ≤ 260 行。
- **Slice 3B — 离线独立引擎全规则对齐**（模型：`pro`，依赖：Wave 2A, 2B）
  - **Allowed Files**：`client/src/services/standaloneEngine.js`、`client/src/services/standaloneEngine.test.js`
  - **Frozen Modules**：`server/`、`client/src/components/`
  - **共享契约**：新增导出 `useOfflineDossierItem(gameState, itemId)`、`getOfflineCodexOverlay(storyId)`、`promoteOfflineCodexEntry(storyId, bucket, entry)`、`deleteOfflineCodexEntry(storyId, bucket, id)`；`initGameState` 与 `executeAction` 对齐服务端 `pendingItemEvents`、Overlay 合并、动态 NPC 锁与 Prompt 预算表。
  - **AC**：`npx --prefix client vitest run src/services/standaloneEngine.test.js` 全绿；离线与服务端状态结构一致。

### Wave 4（前端 UI 展示交互与基线收口，依赖 Wave 3）
- **Slice 4 — 门派/数值化装备/物品使用与收录入志 UI**（模型：`inherit`，依赖：Wave 3A, 3B）
  - **Allowed Files**：`client/src/components/StatusPanel.jsx`、`client/src/components/DossierGearTab.jsx`、`client/src/components/WorldSituationPanel.jsx`、`client/src/App.jsx`、`client/src/components/StatusPanel.test.jsx`、`client/src/components/WorldSituationPanel.test.jsx`、`docs/engineering/CODE_REGISTRY.md`
  - **Frozen Modules**：`server/`、`client/src/utils/`、`client/src/styles/jiuyinTheme.css`（仅按需微调徽标）
  - **共享契约**：`StatusPanel` 展示 `sectProfile`（门派/阶位/状态）与 `derivedStats` 摘要；`DossierGearTab` 展示品阶徽标/攻防词条、支持【使用】触发 `use-item`（在线走 API / 离线走 `useOfflineDossierItem`）及动态条目【收录入志】按钮；`WorldSituationPanel` 展示动态 NPC `tier/sectId` 标签并支持【收录入志】；同步登记新文件到 `CODE_REGISTRY.md`。
  - **AC**：`npm run lint --prefix client` 0 errors；前端 `vitest` 全套通过；`npm run build --prefix client` 成功；`node scripts/check-scope.mjs --strict` 通过。
