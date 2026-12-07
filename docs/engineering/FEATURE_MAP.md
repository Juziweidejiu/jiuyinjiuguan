# FEATURE_MAP.md — L-TRPG Engine（问剑九阴 / 问道凡尘）AI 功能速查与定位地图

> 面向 AI 协作的高密度单源定位手册。**改核心规则、数值钳制或 Prompt 一律先改 `shared/`**；`server/utils/*` 与 `client/src/utils/*` 中的 5 组同名文件仅为 1 行 `export *` 转发壳，严禁在壳内覆写逻辑。

---

## §1 单源共享架构总览

### 1.1 `shared/` 单源引擎层（纯 ESM，零 Node/DOM 依赖）
- `shared/package.json`：声明 `"type": "module"`，保障 Node 服务端与 Vite 前端跨目录同构 import。
- `shared/gameState.js`：状态对齐（`reconcileGameStateWithStory`）、动态上限（`getEffectiveAttrMax` / `applyAttributeMaxChanges`）、Tracker 与动态 NPC 扩展字段消毒（`sanitizeTrackerState` / `sanitizeNpcExtensions`）。
- `shared/chaosEngine.js`：行动分类（`classifyAction`）、2d6 天命裁决（`resolveFateRoll`）、暗流神谕（`evaluateChaosOracle`）、世界时钟（`advanceWorldClocks`）、下签护栏（`enforceFateOutcomeGuard`）。
- `shared/dossierEngine.js`：武学/功法/法器/储物袋/宗门/百艺/图谱全账本（`applyDossierChanges`、`computeDerivedStats`、`useDossierItem`、`autoUseMentionedCombatItems`、`autoConsumeMentionedPills`、`syncXianxiaNeigongLayers`、`respecActiveNeigong`、`advanceSpellProficiency`、`sanitizeNarrativeText`）。
- `shared/jiuyinCompendium.js`：《九阴》武学/内功/四档装备/物品种子与上下文预算注入（`createCompendiumLookup`、`buildCompendiumContextBlock`）。
- `shared/fanrenCompendium.js`：《问道凡尘》5 宗门、18 功法术法、24 装备、16 符箓、16 丹药、14 阵盘灵材与 4 步防膨胀 Prompt（`createFanrenCompendiumLookup`、`buildFanrenCompendiumPrompt`）。
- `shared/llmClient.js`：LLM URL 归一化（`normalizeLlmBaseUrl`）、请求头（`buildLlmHeaders`）、容错 JSON 提取（`extractJson`）、历史字符裁剪（`trimHistoryForBudget`）与渐进摘要压缩（`compressHistory`）。
- `shared/turnRules.js`：回合初始态（`buildInitialGameState`）、修仙打坐预结算（`settleXianxiaMeditationPreTurn`）、功法倍率（`getXianxiaEffectiveCultivationRate`）、虚拟 Buff 组装（`buildXianxiaEffectiveRollBuffs`）、属性变更（`applyAttributeChanges`）与触发器判定（`evaluateActiveTriggers`）。
- `shared/prompts.js`：Director 主 Prompt 与实时账本预算拼装（`buildDirectorPromptPayload`、`buildDossierRuleBudgetBlock`）、Tracker Prompt 拼装（`buildTrackerPromptPayload`、`buildTrackerDossierSummary`）。

### 1.2 `server/` 路由与持久化壳
- `server/index.js`：Express 路由装配、12 步回合编排（`POST /api/game/action`）、本地存档 JSON（`server/saves/`）、ComfyUI/TTS 代理与前端静态托管。
- `server/utils/*` 转发壳：`gameState.js`、`chaosEngine.js`、`dossierEngine.js`、`jiuyinCompendium.js`、`fanrenCompendium.js` 均为 1 行 `export * from '../../shared/...'`。
- `server/utils/` 服务端专用工具：`codexOverlay.js`（只增 Overlay 持久化）、`storyParser.js`（剧本加载）、`ttsProxy.js`（三协议 TTS 代理）。

### 1.3 `client/` 前端展示与离线适配壳
- `client/src/services/gameClient.js`：双端在线 API 调度（含 `postWithSaveRetry` 遇 404 自动补传存档重试）与离线 `standaloneEngine.js` 回退层。
- `client/src/services/standaloneEngine.js`：浏览器端离线 12 步镜像闭环（复用 `shared/*`），管理 `localStorage` 自定义剧本、离线 Overlay 收录池与离线转修/道具结算。
- `client/src/utils/*` 转发壳：与服务端对应的 5 组 1 行 `export * from '../../../shared/...'`；前端专用工具为 `storage.js`、`ttsSegmenter.js`、`ttsPlayer.js`。
- `client/src/data/defaultStories.js`：两部主线剧本直接 import `server/stories/jiuyin_mortal.json` 与 `fanren_xiuxian.json`，消除双份剧本拷贝。
- `client/src/App.jsx` & `components/`：主舞台与模块化 UI（`LoadGameModal.jsx`、`StorySwitcherModal.jsx`、`StatusPanel.jsx`、`DossierMartialTab.jsx`、`DossierGearTab.jsx`、`WorldSituationPanel.jsx`、`ActionChoicesPanel.jsx`、`SettingsModal.jsx`、`TtsSettingsTab.jsx`、`StoryCreator.jsx`）。

### 1.4 剧本与主题样式真源
- `server/stories/*.json`：`jiuyin_sandbox.json`（《九阴残卷》）、`jiuyin_mortal.json`（《江湖草莽》）、`fanren_xiuxian.json`（《问道凡尘》）。
- `client/src/styles/jiuyinTheme.css`：藏经阁·古卷苍黄 / 玄檀泥金双主题 CSS 变量（`--jy-*`）与阅读字体（`--font-*-cn`）。

---

## §2 单回合执行流水线（12 节点精确先后顺序）

> 在线入口：`server/index.js`（`POST /api/game/action`）；离线镜像入口：`client/src/services/standaloneEngine.js`（`executeAction`）。

0. **回合前置对齐与摘要** — `shared/gameState.js` / `shared/dossierEngine.js` / `shared/llmClient.js`
   - `reconcileGameStateWithStory` 补齐剧本字段与 NPC 模板；修仙分支跑 `syncXianxiaNeigongLayers`；`compressHistory` 超阈值异步滚动摘要。
1. **触发器判定** — `shared/turnRules.js` → `evaluateActiveTriggers`
   - 校验关键词与属性条件，产出 `activePromptsText` 与触发器直授 `grantDossier`（`triggerGrants`）。
2. **自动扣符 / 战备物** — `shared/dossierEngine.js` → `autoUseMentionedCombatItems`
   - 扫描玩家输入提及的库存符箓/战备消耗品，先扣库存并注入 `activeBuffs` 与 `pendingItemEvents`。
3. **自动扣丹** — `shared/dossierEngine.js` → `autoConsumeMentionedPills`
   - 扫描提及丹药先扣库存；修仙缓释丹药将待炼化药力写入 `pendingRefinement.neili`，不直接暴涨修为。
4. **打坐预结算** — `shared/turnRules.js` → `settleXianxiaMeditationPreTurn`（武侠分支走 `shared/dossierEngine.js` → `refinePendingMeditationPower`）
   - 修仙打坐触发：按 `getXianxiaEffectiveCultivationRate`（含转修明悟 `+0.25`）炼化 `pendingRefinement`，受 `getXianxiaMajorBreakthroughCap` 与 `ngMaxNeili` 封顶。
   - 同步结算功法 `meditateSideEffect`（丹毒/煞气/灵力），随后再次调用 `syncXianxiaNeigongLayers`。
5. **2d6 检定** — `shared/turnRules.js` → `buildXianxiaEffectiveRollBuffs` + `shared/chaosEngine.js` → `resolveFateRoll`
   - 经 `classifyAction` 判别动作域与 DC 档位，汇总功底、兵刃、百艺、主修功法 `rollBonus`/`breakthroughMod`、术法火候、姿态与 `activeBuffs`（总修正封顶 `[-4, +4]`）。
   - 检定落地后按 `consumedBuffIds` 从 `gameState.activeBuffs` 自动剔除已消耗增益。
6. **暗流神谕 / 时钟预推进** — `shared/chaosEngine.js` → `evaluateChaosOracle` & `advanceWorldClocks`
   - 评估动荡值/冷却并预推世界时钟，拼装 `chaosPromptBlock` 供导演感知当前凶吉与突发暗线。
7. **拼装 Prompt** — `shared/prompts.js` → `buildDirectorPromptPayload`
   - 组装 `buildDossierRuleBudgetBlock`（实时库存/百艺/图谱/待炼化药力）、典籍上下文、`trimHistoryForBudget` 裁剪历史及 `pendingItemEvents` 防重扣提示。
8. **LLM 导演** — `server/index.js` / `standaloneEngine.js` → `fetchLLMDirector` + `shared/llmClient.js` → `extractJson`
   - 最多 3 次请求（`NON_RETRYABLE_STATUSES` 400/401/403/404 不重试，429/5xx 指数退避），剥离 `<think>` 与代码围栏解析 JSON。
   - 若请求失败或 JSON 非法则转入 Fallback 分支：跳过属性/账本改写，仍同步功法/术法、推进终局时钟并返回安全抉择。
9. **下签护栏** — `shared/chaosEngine.js` → `enforceFateOutcomeGuard`
   - `failure` 剥离正向 `attributeChanges`/`attributeMaxChanges` 并兜底扣血 `-8`；`partial_success` 零代价时兜底 `-4`；触发 `nearDeathTriggered` 保底至少 `hp >= 1`。
10. **属性应用** — `shared/gameState.js` → `applyAttributeMaxChanges` + `shared/turnRules.js` → `applyAttributeChanges`
    - 先应用动态上限变更，再应用普通属性增量；修仙打坐回合的 `neili` 增益再乘 `effectiveRate` 并截断于大境界与功法极境上限。
    - 叠加 `fateResult.guaranteedGain`（保底悟性）与 `fateResult.recklessCost`（激进姿态补扣气血/内伤）。
11. **账本落账** — `shared/dossierEngine.js` → `applyDossierChanges`
    - 顺序合并 `triggerGrants` 与 `dossierChanges`：百艺 `craftDelta`、宗门 `sectChange`（单宗门锁）、下签禁获过滤、武学/内功/法器/储物袋/图谱限额与四档品阶钳制。
    - 同步更新 `playerAttributes.gear` 与 `playerAttributeMax.gear`；若触发叛宗惩罚 `sectPenalties`，追加扣名望并推入 `directorClockUpdates`。
12. **功法术法同步 + 终局时钟与清洗 + 异步 Tracker**
    - **12a 功法与术法同步**：`shared/dossierEngine.js` → `syncXianxiaNeigongLayers` & `advanceSpellProficiency`（重算功法重数并按签位推进术法火候，升级播报入 `pendingItemEvents`）。
    - **12b 终局时钟与清洗**：`shared/chaosEngine.js` → `advanceWorldClocks`（汇总 `clockUpdates`）+ `shared/dossierEngine.js` → `sanitizeNarrativeText`（清洗叙事与选项中的 L0/L1 黑名单及机械术语）。
    - **12c 异步 Tracker 刷新**：`server/index.js`（`POST /api/game/track-state`）/ `standaloneEngine.js` → `fetchWorldStateTracker` + `shared/prompts.js` → `buildTrackerPromptPayload` + `shared/gameState.js` → `sanitizeTrackerState`。

---

## §3 功能模块反查表（12 条核心玩法与工程域）

### 3.1 模块反查矩阵

| 功能域 | 唯一核心源码与函数 | 关联前端组件 | 精准快测命令 |
| :--- | :--- | :--- | :--- |
| **1. 丹药服用与打坐炼化** | `shared/dossierEngine.js`: `autoConsumeMentionedPills`, `useDossierItem`, `refinePendingMeditationPower`; `shared/turnRules.js`: `settleXianxiaMeditationPreTurn` | `DossierGearTab.jsx`, `StatusPanel.jsx` | `$env:NODE_ENV='test'; node --test server/test/dossier.test.js` |
| **2. 功法倍率与极境 / 转修重修** | `shared/turnRules.js`: `getActiveXianxiaNeigong`, `getXianxiaEffectiveCultivationRate`; `shared/dossierEngine.js`: `syncXianxiaNeigongLayers`, `previewNeigongRespec`, `respecActiveNeigong` | `DossierMartialTab.jsx`, `StatusPanel.jsx` | `$env:NODE_ENV='test'; node --test server/test/xianxiaNeigongRedTeam.test.js` |
| **3. 大境界突破与丹毒 / 煞气** | `shared/dossierEngine.js`: `getXianxiaMajorBreakthroughCap`, `getXianxiaRealmInfo`, `XIANXIA_REALM_TIERS`; `shared/turnRules.js`: `XIANXIA_BREAKTHROUGH_RE`, `buildXianxiaEffectiveRollBuffs` | `StatusPanel.jsx`, `DossierMartialTab.jsx` | `$env:NODE_ENV='test'; node --test server/test/xianxiaNeigongRedTeam.test.js` |
| **4. 2d6 检定与神谕时钟** | `shared/chaosEngine.js`: `classifyAction`, `resolveFateRoll`, `evaluateChaosOracle`, `advanceWorldClocks`, `enforceFateOutcomeGuard`, `buildDirectorChaosPromptBlock` | `WorldSituationPanel.jsx`, `ActionChoicesPanel.jsx` | `$env:NODE_ENV='test'; node --test server/test/chaos.test.js` |
| **5. 武学 / 法器 / 储物袋与四档钳制** | `shared/dossierEngine.js`: `applyDossierChanges`, `sanitizeDynamicEntry`, `computeDerivedStats`, `equipDossierGear`, `unequipDossierSlot`, `discardDossierItem` | `DossierMartialTab.jsx`, `DossierGearTab.jsx`, `StatusPanel.jsx` | `$env:NODE_ENV='test'; node --test server/test/dossier.test.js` |
| **6. 百艺熟练度与丹方图谱** | `shared/dossierEngine.js`: `getCraftTierInfo`, `detectXianxiaCraftKey`, `sanitizeXianxiaCrafts`, `applyDossierChanges`（`craftDelta` / `addBlueprints`）, `useDossierItem` | `StatusPanel.jsx`, `DossierGearTab.jsx` | `$env:NODE_ENV='test'; node --test server/test/fanrenCompendium.test.js` |
| **7. 动态收录入志 Overlay** | `server/utils/codexOverlay.js`: `promoteCodexEntry`, `readCodexOverlay`, `mergeOverlayWithCompendium`; `standaloneEngine.js`: `promoteOfflineCodexEntry`; `gameClient.js` | `DossierGearTab.jsx`, `WorldSituationPanel.jsx`, `App.jsx` | `$env:NODE_ENV='test'; node --test server/test/codex.test.js` |
| **8. Director / Tracker / 历史摘要** | `shared/prompts.js`: `buildDirectorPromptPayload`, `buildDossierRuleBudgetBlock`, `buildTrackerPromptPayload`; `shared/llmClient.js`: `compressHistory`, `trimHistoryForBudget`; `shared/gameState.js`: `sanitizeTrackerState` | `App.jsx`, `SettingsModal.jsx` | `$env:NODE_ENV='test'; node --test server/test/llm.test.js` |
| **9. L0 / L1 黑名单清洗** | `shared/dossierEngine.js`: `L0_L1_BLACKLIST_RE`, `XIANXIA_BLACKLIST_RE`, `MECHANIC_LEAK_RE`, `hasBlacklistedTerm`, `sanitizeNarrativeText`, `sanitizeDynamicEntry` | `App.jsx` | `$env:NODE_ENV='test'; node --test server/test/compendium.test.js` |
| **10. TTS 双声线配音** | `server/utils/ttsProxy.js`: `probeTtsStatus`, `synthesizeTtsSpeech`; `client/src/utils/ttsSegmenter.js`: `segmentNarrativeToVoiceChunks`; `client/src/utils/ttsPlayer.js`: `ttsPlayer` | `TtsSettingsTab.jsx`, `SettingsModal.jsx`, `App.jsx` | `npx --prefix client vitest run src/utils/ttsSegmenter.test.js src/utils/ttsPlayer.test.js` |
| **11. ComfyUI 场景插画** | `server/index.js`: `/api/comfyui/status`, `/api/comfyui/prompt`, `/api/comfyui/progress/:promptId`, `/api/comfyui/generate`, `/api/comfyui/view`; `scripts/comfy-tunnel.ps1` | `App.jsx`, `SettingsModal.jsx` | `npx --prefix client vitest run src/App.illustration.test.jsx` |
| **12. 在线 / 离线切换与存档 / 剧本** | `client/src/services/gameClient.js`: `postWithSaveRetry`, `fetchServerSavesApi`, `syncSaveToServerApi`; `standaloneEngine.js`; `server/utils/storyParser.js`; `defaultStories.js` | `LoadGameModal.jsx`, `StorySwitcherModal.jsx`, `StoryCreator.jsx` | `npx --prefix client vitest run src/services/standaloneEngine.test.js` |

### 3.2 关键数值阈值与单回合落账限额速查
- **修仙大境界瓶颈（`XIANXIA_REALM_TIERS`）**：炼气圆满 `80`（法器限至多上品法器）、筑基圆满 `200`（限至多符宝）、结丹圆满 `400`（`>=200` 方许法宝）。
- **武侠与修仙四档品阶（`GEAR_TIER_BOUNDS`）**：武侠为凡品 / 良品（内力 `<20`）/ 百炼（`20~79`）/ 奇珍（`>=80`）；修仙为下品法器 / 上品法器 / 符宝 / 法宝。
- **百艺 5 阶门槛（`XIANXIA_CRAFT_MAX = 300`）**：初窥 `0~14` → 入门 `15~44` → 熟练 `45~99` → 精通 `100~179` → 宗师 `180~300`。
- **术法火候 5 档（`XIANXIA_SPELL_PROFICIENCY_TIERS`）**：0~100 分 5 档，达标后由 `buildXianxiaEffectiveRollBuffs` 附加 `+1` 虚拟检定修正。
- **2d6 检定与三姿态（`STANCE_CONFIG` / `DC_TIER_CONFIG`）**：姿态分 `normal`、`cautious`、`reckless`；总修正严格钳制 `[-4, +4]`。
- **宗门单宗门锁（`applySectAction`）**：支持 `join`、`promote`、`contribute`、`graduate`、`betray`；未出师/未叛宗禁止另投新宗门。
- **单回合账本限额（`applyDossierChanges`）**：新武学 `<=1`、已有武学追加招式 `<=2`、新内功 `<=1`、图谱 `<=2`（总量 `<=40`）、常规战利品 `<=6`、`craftDelta` 普通回合 `[-10, +15]`（下签 `<=+3`，触发器 `<=+30`）。

---

## §4 核心状态契约速览

- **`gameState`（运行态根对象）**：由 `shared/turnRules.js` → `buildInitialGameState` 创建、`shared/gameState.js` → `reconcileGameStateWithStory` 对齐：
  - 基础叙事态：`storyId`、`title`、`genre`、`currentNodeId`、`currentTime`、`currentLocation`、`questStatus`、`activeNpcs`、`npcs`、`currentChoices`（最多 3 项）。
  - 属性与境界态：`playerAttributes`、`playerAttributeMax`、`peakNeili`（转修历史峰值，低于峰值打坐触发 `+0.25` 明悟倍率）、`triggeredEvents`。
  - 动荡与事件态：`turnCount`、`chaosLevel`（默认 20）、`chaosCooldown`、`pendingHooks`、`worldClocks`、`activeBuffs`、`pendingItemEvents`（最多保留最近 5 条）、`pendingRefinement`。
  - 历史与摘要态：`history`、`historySummary`、`historySummaryCount`（`trimHistoryForBudget` 按 `MAX_HISTORY_CONTEXT_CHARS = 16000` 保留首节点 + 最新前情提要 + 尾部对话）。
- **`playerDossier`（个人账本）**：由 `createEmptyPlayerDossier` / `sanitizePlayerDossier` 维护：
  - `martialArts`：已学武学/术法（含 `moves.{real,feint,parry,rage}` 与修仙 `proficiency` 0~100）。
  - `neigong`：`{ activeId, learned }`（含 `layer`、`maxNeili`、`cultivationRate`、`breakthroughMod`、`rollBonus`、`meditateSideEffect`、`requirements`）。
  - `equipment`：`{ weapon, armor, accessory }` 三槽位（驱动 `computeDerivedStats` 与 `gear` 属性联动）。
  - `bag`：`{ gears, items }`（备用器具与 `consumable`/`manual`/`curio` 物品库存）。
  - `sectProfile`：`{ sectId, sectName, rank, contribution, status, formerSects }`（含单宗门锁与叛师记录）。
  - `crafts` & `blueprints`：修仙百艺 `{ alchemy, forging, talisman, formation }` 与已悟图谱。
- **`pendingRefinement`**：`{ neili, sourceItemName } | null`。
  - 服丹先扣库存写入待炼化池，打坐触发 `settleXianxiaMeditationPreTurn` / `refinePendingMeditationPower` 结算后置 `null`，防丹药与叙事双倍加修为。
- **`activeBuffs`**：`[{ id, rollMod, actionClass | actionClasses, tag, sourceItemId, sourceItemName }]`。
  - 作用范围受 `VALID_BUFF_ACTIONS`（`conflict`/`stealth`/`craft`/`explore`/`social`/`breakthrough`/`all`）约束，检定消耗后按 `consumedBuffIds` 自动剔除。
- **`attributeChanges`**：Director 输出增量 `{ player: { hp, neili, lingli, injury, karma, comprehension, silver, notoriety, ... }, [npcId]: { relation, ... } }`。
  - 经 `enforceFateOutcomeGuard` 下签护栏过滤后，再由 `applyAttributeChanges` 按区间上下限钳制落盘。
- **`dossierChanges`**：Director 账本增量（`addMartialArts`、`addNeigong`、`upgradeLayers`、`setActiveNeigong`、`addGears`、`removeGears`、`equipSlot`、`addItems`、`consumeItems`、`addBlueprints`、`sectChange`、`craftDelta`）。
  - 统一经 `applyDossierChanges` 校验单回合限额、四档上下限与黑名单；下签回合剥离全部正向获取类字段。
- **在线存档与状态端接口**：`/api/game/init`、`/api/game/saves`、`/api/game/save/:storyId`、`/api/game/use-item`、`/api/dossier/respec-neigong`、`/api/codex/:storyId`。
- **存档红线**：
  - 严禁提交或向线上覆写 `server/saves/*.json`（除 `.gitkeep`）与 `.env`。
  - 读档入口（`server/index.js` `/api/game/save/:storyId` 与客户端读档）均需经过 `reconcileGameStateWithStory` + `syncXianxiaNeigongLayers`。
  - `gameClient.js` 在线 POST 遇 404 时通过 `postWithSaveRetry` 自动补传存档重试，断网自动回退 `standaloneEngine.js`。

---

## §5 高频排障定位第一跳索引

- **修为 / 丹药数值不符或翻倍**
  - 第一跳：`shared/turnRules.js`（`settleXianxiaMeditationPreTurn`、`getXianxiaEffectiveCultivationRate`）、`shared/dossierEngine.js`（`autoConsumeMentionedPills`、`useDossierItem`）、`server/index.js`（第 1948~1973 行 `neili` 截断）。
  - 核查点：确认 `pendingRefinement` 是否在打坐前已被清零、Director 是否无视提示再次返回正 `neili`。
  - 快测：`$env:NODE_ENV='test'; node --test server/test/dossier.test.js`
- **物品 / 符箓被重复扣除或超库存**
  - 第一跳：`shared/dossierEngine.js`（`autoUseMentionedCombatItems`、`autoConsumeMentionedPills`、`applyDossierChanges`）、`shared/prompts.js`（`CONSUME_RULE_LINE` 与 `pendingItemEvents` 注入）。
  - 核查点：前置已扣物品须写入 `pendingItemEvents` 告知 Director 勿在 `dossierChanges.consumeItems` 二次扣除。
  - 快测：`$env:NODE_ENV='test'; node --test server/test/dossier.test.js`
- **破境卡死 / 极境打坐不涨修为**
  - 第一跳：`shared/dossierEngine.js`（`getXianxiaMajorBreakthroughCap`、`XIANXIA_REALM_TIERS`、`respecActiveNeigong`）、`shared/turnRules.js`（`XIANXIA_BREAKTHROUGH_RE`、`buildXianxiaEffectiveRollBuffs`）。
  - 核查点：是否已触及当前功法 `ngMaxNeili` 极境（需转修高阶功法）或未输入 `XIANXIA_BREAKTHROUGH_RE` 破境关键词导致卡在大境界瓶颈。
  - 快测：`$env:NODE_ENV='test'; node --test server/test/xianxiaNeigongRedTeam.test.js`
- **动态 NPC / Tracker 字段污染或丢失**
  - 第一跳：`shared/gameState.js`（`sanitizeTrackerState`、`sanitizeNpcExtensions`、`isValidTrackedString`、`reconcileGameStateWithStory`）。
  - 核查点：核查 `newNpc` 或 Tracker 输出是否触发无效占位词过滤，或 `story.npcs`/`npcTemplates` 合并逻辑覆盖了动态字段。
  - 快测：`$env:NODE_ENV='test'; node --test server/test/llm.test.js`
- **双端文案或数值逻辑不一致**
  - 第一跳：`shared/*`、`server/index.js`（`POST /api/game/action`）、`client/src/services/standaloneEngine.js`（`executeAction`）。
  - 核查点：确认未误改 `server/utils/*` 或 `client/src/utils/*` 1 行转发壳；比对两端 12 步流水线调用顺序与参数是否漂移。
  - 快测：`npx --prefix client vitest run src/services/standaloneEngine.test.js`
- **在线 404 / 读档切换或离线回退异常**
  - 第一跳：`client/src/services/gameClient.js`（`postWithSaveRetry`、`fetchServerSavesApi`、`respecNeigongClient`）、`client/src/components/LoadGameModal.jsx`、`client/src/components/StorySwitcherModal.jsx`。
  - 核查点：核查云端无存档时 `saveContext` 是否传全（`storyId` + `gameState`）以触发 404 补传重试。
  - 快测：`$env:NODE_ENV='test'; node --test server/test/api.test.js`
- **ComfyUI 插画或 TTS 配音失败**
  - 第一跳：插画查 `server/index.js`（`/api/comfyui/*`）、`scripts/comfy-tunnel.ps1`、`client/src/App.jsx`；TTS 查 `server/utils/ttsProxy.js`（`probeTtsStatus`、`synthesizeTtsSpeech`）、`client/src/utils/ttsPlayer.js`（`ttsPlayer.unlock`、`buildDirectTtsRequest`）。
  - 核查点：本地隧道存活、浏览器自动播放手势解锁、代理失败回落直连 CORS。
  - 快测：`$env:NODE_ENV='test'; node --test server/test/tts.test.js` & `npx --prefix client vitest run src/App.illustration.test.jsx`
- **Docker 构建或 Vite 跨目录导入报错**
  - 第一跳：`shared/package.json`、`client/vite.config.js`、`Dockerfile`、`client/src/data/defaultStories.js`。
  - 核查点：确认 `shared/package.json` 含 `"type": "module"`、`vite.config.js` 保留 `server.fs.allow: ['..']`、`Dockerfile` 同时 `COPY shared/` 与 `COPY server/stories/`。
  - 快测：`npm run build --prefix client`
