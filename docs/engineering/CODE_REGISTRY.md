# CODE_REGISTRY.md — 公共模块、引擎与组件登记表

> 新增任何非测试源码文件时，请同步在此登记路径、职责与关键导出，防止重复造轮子。

---

## 0. 双端单源共享引擎（`shared/`）

> 所有双端同构纯函数规则的唯一真源（零 Node 内置模块与 DOM 依赖）；`shared/package.json` 声明 `{ "type": "module" }` 以保障 Node 与 Vite 跨目录同构导入。

| 文件路径 | 职责说明 | 关键导出 |
| :--- | :--- | :--- |
| `shared/gameState.js` | 双端状态对齐、动态属性上限计算、Tracker 输出消毒、动态 NPC 扩展字段消毒与传功阶位锁校验 | `isDossierEnabledStory`、`reconcileGameStateWithStory`、`getEffectiveAttrMax`、`applyAttributeMaxChanges`、`isValidTrackedString`、`sanitizeNpcExtensions`、`sanitizeTrackerState`、`VALID_DISPOSITIONS`、`VALID_NPC_TIERS`、`resolveFallbackDisposition` |
| `shared/chaosEngine.js` | 高动荡沙盒核心纯函数（三档 DC、三姿态、`derivedStats`/`activeBuffs` 修正封顶、三层境界神谕、练功双轨、暗流时钟与下签护栏） | `DISPOSITION_LABELS`、`STANCE_CONFIG`、`DC_TIER_CONFIG`、`FATE_TIER_META`、`classifyAction`、`resolveFateRoll`、`evaluateChaosOracle`、`advanceWorldClocks`、`buildDirectorChaosPromptBlock`、`enforceFateOutcomeGuard` |
| `shared/dossierEngine.js` | 武学/功法/法器/行囊账本引擎（门派与叛师惩罚、四档品阶 Clamp、衍生属性、自动扣符扣丹、打坐炼化、百艺与图谱、功法层数同步与转修、术法火候、L0/L1 清洗） | `createEmptyPlayerDossier`、`sanitizePlayerDossier`、`applySectAction`、`sanitizeNarrativeText`、`applyDossierChanges`、`computeDerivedStats`、`useDossierItem`、`discardDossierItem`、`autoUseMentionedCombatItems`、`autoConsumeMentionedPills`、`refinePendingMeditationPower`、`syncXianxiaNeigongLayers`、`previewNeigongRespec`、`respecActiveNeigong`、`advanceSpellProficiency`、`switchActiveNeigong`、`equipDossierGear`、`unequipDossierSlot`、`getCraftTierInfo`、`getXianxiaMajorBreakthroughCap`、`getXianxiaRealmInfo` |
| `shared/jiuyinCompendium.js` | 《九阴》双端同构典籍库（武学/内功/四档数值化装备/四模式物品种子、上下文提示块与动态预算表） | `MARTIAL_SEED`、`NEIGONG_SEED`、`GEAR_SEED`、`ITEM_SEED`、`normalizeCompendiumName`、`findCompendiumEntry`、`createCompendiumLookup`、`buildCompendiumContextBlock` |
| `shared/fanrenCompendium.js` | 《问道凡尘》双端同构修仙百宝词典（18 功法术法 + 24 装备 + 16 符箓 + 16 丹药 + 14 阵盘灵材、5 势力单宗门锁与 4 步防膨胀 Prompt） | `FANREN_REALMS`、`FANREN_SECTS`、`FANREN_ARTS`、`FANREN_EQUIPMENT`、`FANREN_TALISMANS`、`FANREN_PILLS`、`FANREN_ARRAYS_AND_MATERIALS`、`FANREN_COMPENDIUM_COUNTS`、`buildFanrenCompendiumPrompt`、`lookupFanrenEntry`、`findFanrenNeigong`、`createFanrenCompendiumLookup` |
| `shared/llmClient.js` | 双端同构 LLM HTTP 辅助与上下文预算管理（URL 归一化、Gemini/OpenRouter 请求头、容错 JSON 提取、历史裁剪与渐进摘要压缩） | `NON_RETRYABLE_STATUSES`、`MAX_HISTORY_CONTEXT_CHARS`、`sleepMs`、`normalizeLlmBaseUrl`、`isGoogleGeminiEndpoint`、`buildLlmHeaders`、`extractJson`、`trimHistoryForBudget`、`compressHistory` |
| `shared/turnRules.js` | 双端同构回合核心规则（修仙打坐预结算、功法倍率与虚拟 Buff 组装、初始状态构建、属性变更应用与触发器判定） | `XIANXIA_MEDITATION_RE`、`XIANXIA_BREAKTHROUGH_RE`、`isXianxiaStory`、`getActiveXianxiaNeigong`、`getXianxiaEffectiveCultivationRate`、`settleXianxiaMeditationPreTurn`、`buildXianxiaEffectiveRollBuffs`、`buildInitialGameState`、`applyAttributeChanges`、`evaluateActiveTriggers` |
| `shared/prompts.js` | 双端同构 Prompt 模板拼装（实时账本/百艺/图谱/待炼化药力预算块、Director 导演上下文与 Tracker 追踪器载荷） | `buildDossierRuleBudgetBlock`、`buildDirectorPromptPayload`、`buildTrackerDossierSummary`、`buildTrackerPromptPayload` |
| `shared/worldMap.js` | 双端同构世界/区域舆图单源引擎（《五方山河图》5 大域、松川 9 节点、14 条拓扑边、4 类动态秘境、老存档懒迁移、自由文本归口与防幻觉地理 Prompt 预算） | `FANREN_WORLD_MAP`、`getStoryWorldMap`、`createInitialMapState`、`sanitizeMapState`、`resolveLocationNode`、`computeSecretSiteStates`、`getNodeAlerts`、`computeTravelEstimate`、`buildWorldMapPromptBlock`、`formatTravelActionText` |
| `shared/npcPouch.js` | 双端同构修仙修士佩器与储物袋单源引擎（五档境界攻防基准、确定性明面佩器与储物袋生成、老存档幂等补全、神识探查门槛、缴获/交易扣减与在场实账 Prompt 注入） | `NPC_TIER_BASE_COMBAT`、`generateNpcLoadout`、`ensureNpcLoadout`、`getNpcCombatProfile`、`canInspectNpcPouch`、`deductNpcPouchItems`、`formatActiveNpcPouchPromptBlock` |
| `shared/marketEngine.js` | 双端同构修仙坊市/百宝阁/流动地摊/地下鬼市/拍卖会核心引擎（7 商铺回合制补货上新、好感/宗门收购折算、带印战利品鬼市销赃、拍卖会预展/竞价/寄拍状态机与 Prompt 硬约束） | `MARKET_SHOP_DEFS`、`isMarketEnabledStory`、`createInitialMarketState`、`sanitizeMarketState`、`advanceMarketTurn`、`getNodeMarkets`、`computeSellPrice`、`buyMarketListing`、`sellDossierAsset`、`placeAuctionBid`、`passAuctionLot`、`consignAuctionLot`、`claimAuctionPayout`、`formatMarketPromptBlock`、`consumePendingMarketEvents` |

---

## 1. 服务端引擎与状态工具（`server/`）

| 文件路径 | 职责说明 | 关键导出 / 端点 |
| :--- | :--- | :--- |
| `server/index.js` | Express 路由装配与 12 步回合编排壳（调用 `shared/*` 执行规则/Prompt/LLM 摘要，负责存档 JSON 读写、Overlay 浅合并、ComfyUI/TTS 代理、Basic Auth 与静态托管） | `/api/game/action`、`/api/game/init`、`/api/game/saves`、`/api/game/use-item`、`/api/dossier/respec-neigong`、`/api/codex/:storyId`、`/api/codex/promote`、`/api/comfyui/*`、`/api/tts/*`、`fetchLLMDirector`、`fetchWorldStateTracker` |
| `server/utils/gameState.js` | `shared/gameState.js` 的 1 行薄转发壳（`export * from '../../shared/gameState.js'`，严禁在此写业务） | 转发 `shared/gameState.js` 全量导出 |
| `server/utils/chaosEngine.js` | `shared/chaosEngine.js` 的 1 行薄转发壳（`export * from '../../shared/chaosEngine.js'`，严禁在此写业务） | 转发 `shared/chaosEngine.js` 全量导出 |
| `server/utils/jiuyinCompendium.js` | `shared/jiuyinCompendium.js` 的 1 行薄转发壳（`export * from '../../shared/jiuyinCompendium.js'`，严禁在此写业务） | 转发 `shared/jiuyinCompendium.js` 全量导出 |
| `server/utils/fanrenCompendium.js` | `shared/fanrenCompendium.js` 的 1 行薄转发壳（`export * from '../../shared/fanrenCompendium.js'`，严禁在此写业务） | 转发 `shared/fanrenCompendium.js` 全量导出 |
| `server/utils/dossierEngine.js` | `shared/dossierEngine.js` 的 1 行薄转发壳（`export * from '../../shared/dossierEngine.js'`，严禁在此写业务） | 转发 `shared/dossierEngine.js` 全量导出 |
| `server/utils/codexOverlay.js` | 外置只增 Overlay 扩展池持久化（黑名单过滤、原子写入、与基础典籍浅合并，不改写原始剧本 JSON） | `VALID_CODEX_BUCKETS`、`getCodexOverlayPath`、`readCodexOverlay`、`promoteCodexEntry`、`deleteCodexEntry`、`mergeOverlayWithCompendium` |
| `server/utils/storyParser.js` | 剧本加载与解析校验 | `loadStoryFile` 等剧本解析方法 |
| `server/utils/ttsProxy.js` | 本地/远程 TTS 服务多协议代理与连通性探测（OpenAI 兼容 / GPT-SoVITS v2 / Fish-Speech、超时与断流中止） | `VALID_TTS_PROVIDERS`、`normalizeTtsBaseUrl`、`buildTtsUpstreamSpec`、`probeTtsStatus`、`synthesizeTtsSpeech` |
| `server/stories/jiuyin_sandbox.json` | 《九阴残卷》开放沙盒剧本定义（启用 `enableDossier`、10 项量化成长、16 条触发器含 `grantDossier`、L0/L1 文案铁律） | `enableDossier`、`globalAttributes`、`triggers`、`startNode` |
| `server/stories/jiuyin_mortal.json` | 《问剑九阴：江湖草莽》独立草莽开局剧本（白板起家、五阶境界、门派生态、20 条四轨触发器与九阴暗线） | `enableDossier`、`globalAttributes`、`triggers`、`startNode` |
| `server/stories/fanren_xiuxian.json` | 《问道凡尘：青松坊市》凡人流修仙开放沙盒剧本（`genre: "xianxia"`、3 选 1 中上灵根慢热开局、9 属性含寿元/丹毒、14 NPC、20 触发器与慢热时钟） | `genre`、`enableDossier`、`globalAttributes`、`npcs`、`worldClocks`、`triggers`、`startNode` |

---

## 2. 前端核心引擎与工具（`client/src/`）

| 文件路径 | 职责说明 | 关键导出 |
| :--- | :--- | :--- |
| `client/src/services/gameClient.js` | 双端在线 API 调度与离线回退层（封装云端存档读写、`404` 自动补传存档重试 `postWithSaveRetry`，以及断网回退 `standaloneEngine.js`） | `postWithSaveRetry`、`fetchServerSavesApi`、`syncSaveToServerApi`、`deleteServerSaveApi`、`previewNeigongRespecClient`、`respecNeigongClient`、`useDossierItemClient`、`fetchCodexOverlayClient`、`promoteCodexClient` |
| `client/src/services/standaloneEngine.js` | 纯前端/离线独立跑团编排壳（复用 `shared/*` 保持与服务端单源规则一致，管理浏览器 `localStorage` 剧本、离线 Overlay 扩展池、离线道具结算与转修） | `initGameState`、`executeAction`、`fetchLLMDirector`、`fetchWorldStateTracker`、`evaluateActiveTriggers`、`applyAttributeChanges`、`getOfflineCodexOverlay`、`promoteOfflineCodexEntry`、`deleteOfflineCodexEntry`、`useOfflineDossierItem`、`previewStandaloneNeigongRespec`、`respecStandaloneNeigong` |
| `client/src/utils/gameState.js` | `shared/gameState.js` 的 1 行薄转发壳（`export * from '../../../shared/gameState.js'`，严禁在此写业务） | 转发 `shared/gameState.js` 全量导出 |
| `client/src/utils/chaosEngine.js` | `shared/chaosEngine.js` 的 1 行薄转发壳（`export * from '../../../shared/chaosEngine.js'`，严禁在此写业务） | 转发 `shared/chaosEngine.js` 全量导出 |
| `client/src/utils/jiuyinCompendium.js` | `shared/jiuyinCompendium.js` 的 1 行薄转发壳（`export * from '../../../shared/jiuyinCompendium.js'`，严禁在此写业务） | 转发 `shared/jiuyinCompendium.js` 全量导出 |
| `client/src/utils/fanrenCompendium.js` | `shared/fanrenCompendium.js` 的 1 行薄转发壳（`export * from '../../../shared/fanrenCompendium.js'`，严禁在此写业务） | 转发 `shared/fanrenCompendium.js` 全量导出 |
| `client/src/utils/dossierEngine.js` | `shared/dossierEngine.js` 的 1 行薄转发壳（`export * from '../../../shared/dossierEngine.js'`，严禁在此写业务） | 转发 `shared/dossierEngine.js` 全量导出 |
| `client/src/utils/worldMap.js` | `shared/worldMap.js` 的 1 行薄转发壳（`export * from '../../../shared/worldMap.js'`，严禁在此写业务） | 转发 `shared/worldMap.js` 全量导出 |
| `client/src/utils/npcPouch.js` | `shared/npcPouch.js` 的 1 行薄转发壳（`export * from '../../../shared/npcPouch.js'`，严禁在此写业务） | 转发 `shared/npcPouch.js` 全量导出 |
| `client/src/utils/marketEngine.js` | `shared/marketEngine.js` 的 1 行薄转发壳（`export * from '../../../shared/marketEngine.js'`，严禁在此写业务） | 转发 `shared/marketEngine.js` 全量导出 |
| `client/src/utils/storage.js` | 浏览器本地配置（API/Tracker/ComfyUI/TTS/主题/字体字号）读写与自动纠偏 | `getStoredLLMConfig`、`saveLLMConfig`、`fetchAndSyncConfig`、`TTS_PROVIDER_DEFAULTS`、`DEFAULT_TTS_CONFIG`、`normalizeTtsConfig` |
| `client/src/utils/ttsSegmenter.js` | 叙事文本 Markdown 剥离与旁白（`narrator`）/对白（`dialogue`）双声线语音切片器 | `cleanNarrativeForTts`、`segmentNarrativeToVoiceChunks` |
| `client/src/utils/ttsPlayer.js` | 双声线并发预加载音频队列播放器（代理优先自动回落直连、手势解锁、`AbortController` 停播与对象 URL 释放） | `resolveChunkVoice`、`buildDirectTtsRequest`、`createTtsPlayer`、`ttsPlayer` |
| `client/src/data/defaultStories.js` | 内置离线兜底剧本列表（两部主线剧本直接 import `server/stories/jiuyin_mortal.json` 与 `fanren_xiuxian.json`，消除双份剧本拷贝） | `DEFAULT_STORIES` |

---

## 3. 前端页面与主题样式（`client/src/`）

| 文件路径 | 职责说明 | 关键导出 |
| :--- | :--- | :--- |
| `client/src/App.jsx` | 主舞台精简接线层（UI 2.0 沉浸书案布局：左侧竖排卷签导航轨与可折叠面板、剧情消息流、右侧世局与迷你舆图、手机 5 键导航、ComfyUI 生图与 TTS 播控） | `App`、`READING_FONT_MODES` |
| `client/src/components/DeskTopBar.jsx` | UI 2.0 极简 48px 顶部栏组件（卷名印章、可点定位胶囊直达舆图、高频按钮与「书案」收纳下拉菜单） | `DeskTopBar` |
| `client/src/components/WorldMapModal.jsx` | 《五方山河图》居中可交互舆图大浮层（五方总览↔松川详图切换、宋画水墨底图与 SVG 优雅降级、节点/路径/动态秘境/洞府标与地标签卡启程回填） | `WorldMapModal` |
| `client/src/components/MarketModal.jsx` | 修仙坊市百宝弹窗（本地置顶与异地只阅商铺切换、常驻底货/定时特货倒计时、一键购入与议价回填、出售变现与鬼市销赃、内嵌拍卖会页签） | `MarketModal` |
| `client/src/components/NpcGiftModal.jsx` | 道友赠礼古风浮层（行囊物品/未御法器/灵石三页签、预估好感增幅、赠出后好感与换装提示；由道友名录「赠礼」按钮唤起，仅修仙剧本挂载） | `NpcGiftModal` |
| `client/src/components/AuctionPanel.jsx` | 修仙拍卖会预展与确定性竞价面板（青松小拍/沧溟大拍倒计时、行囊珍品寄拍、NPC 叫价动态记录与 `+5/+10/+20` 加价/放弃落槌） | `AuctionPanel` |
| `client/src/components/MiniMapCard.jsx` | 右侧栏顶部迷你松川缩略舆图卡（展示当前节点、直连邻近点与秘境预警，点击展开《五方山河图》） | `MiniMapCard` |
| `client/src/components/LoadGameModal.jsx` | 游戏存档管理器弹窗组件（展示本地/云端存档列表，支持一键读档与删除存档） | `LoadGameModal` |
| `client/src/components/StorySwitcherModal.jsx` | 剧本切换与 Markdown 剧本导入弹窗组件（剧本列表、当前存档衔接、新开冒险、导入校验与跳转工坊） | `StorySwitcherModal` |
| `client/src/components/ActionChoicesPanel.jsx` | 古卷 A/B/C + 自定义末项行动抉择面板（支持折叠收起、点选直接行事、填入输入框微调与聚焦自定义输入） | `ActionChoicesPanel` |
| `client/src/components/StatusPanel.jsx` | 主角行迹、门派身份（`sectProfile`）与衍生战力摘要展示（含三页签、`layoutMode` 分段、`attr-cap-badge` 与传透物品/收录回调） | `StatusPanel` |
| `client/src/components/DossierMartialTab.jsx` | 左栏「武学」页签组件（已修内功切换与转修、招式展开与直攻/破防/守御/绝杀四维徽标点按回填） | `DossierMartialTab` |
| `client/src/components/DossierGearTab.jsx` | 左栏「行囊」页签组件（三槽位穿戴卸下、四档品阶/攻防词条展示、丹药抄本【使用】结算与动态条目【收录入志】） | `DossierGearTab` |
| `client/src/components/WorldSituationPanel.jsx` | 江湖暗流、世界时钟、生图进度条与可折叠江湖名录（在场置顶、动态 NPC 境界/门派标签展示与【收录入志】） | `WorldSituationPanel` |
| `client/src/components/SettingsModal.jsx` | API / 追踪器 / ComfyUI / 语音配音（TTS）/ 外观排版实时预览弹窗 | `SettingsModal` |
| `client/src/components/TtsSettingsTab.jsx` | 设置弹窗「🎙️ 语音配音」页签（3 协议预设切换、连通探测、音色填入、语速超时与双声线试听） | `TtsSettingsTab` |
| `client/src/components/StoryCreator.jsx` | 剧本工坊可视化编辑器 | `StoryCreator` |
| `client/src/styles/jiuyinTheme.css` | 藏经阁·古卷苍黄 / 玄檀泥金双主题变量、阅读字体与 TTS 配音控件样式覆盖 | `--jy-*`、`--font-*-cn` |

---

## 4. 工程脚本（`scripts/`）

| 文件路径 | 职责说明 |
| :--- | :--- |
| `scripts/comfy-tunnel.ps1` | 本地 RTX 4060 Ti ComfyUI (`127.0.0.1:8188`) 反向 SSH 隧道守护脚本 |
| `scripts/check-scope.mjs` | 零依赖 Git 变更范围汇总与 `CODE_REGISTRY.md` 同步核对脚本 |
