# CODE_REGISTRY.md — 公共模块、引擎与组件登记表

> 新增任何非测试源码文件时，请同步在此登记路径、职责与关键导出，防止重复造轮子。

---

## 1. 服务端引擎与状态工具（`server/`）

| 文件路径 | 职责说明 | 关键导出 / 端点 |
| :--- | :--- | :--- |
| `server/index.js` | Express 主服务、LLM 导演/追踪/摘要/生图/TTS 代理端点、Basic Auth、静态托管（含 `playerDossier` 落账、`pendingItemEvents` 注入与清空、Overlay 浅合并、`use-item` 与 `codex` 端点） | `/api/game/action`、`/api/game/use-item`、`/api/codex/:storyId`、`/api/codex/promote`、`/api/tts/status`、`/api/tts/speak`、`fetchLLMDirector`、`fetchWorldStateTracker`、`compressHistory` |
| `server/utils/gameState.js` | 服务端状态对齐、动态属性上限计算、Tracker 输出消毒、动态 NPC 扩展字段消毒与传功阶位锁校验 | `isDossierEnabledStory`、`reconcileGameStateWithStory`、`getEffectiveAttrMax`、`applyAttributeMaxChanges`、`isValidTrackedString`、`sanitizeNpcExtensions`、`sanitizeTrackerState`、`VALID_DISPOSITIONS`、`VALID_NPC_TIERS`、`resolveFallbackDisposition` |
| `server/utils/chaosEngine.js` | 高动荡沙盒核心纯函数（三档 DC、三姿态、`derivedStats`/`activeBuffs` 修正封顶、三层境界神谕、练功双轨与暗流时钟） | `DISPOSITION_LABELS`、`STANCE_CONFIG`、`DC_TIER_CONFIG`、`FATE_TIER_META`、`classifyAction`、`resolveFateRoll`、`evaluateChaosOracle`、`advanceWorldClocks`、`buildDirectorChaosPromptBlock`、`enforceFateOutcomeGuard` |
| `server/utils/jiuyinCompendium.js` | 《九阴》双端同构典籍库（武学/内功/四档数值化装备/四模式物品种子、上下文提示块与动态预算表） | `MARTIAL_SEED`、`NEIGONG_SEED`、`GEAR_SEED`、`ITEM_SEED`、`normalizeCompendiumName`、`findCompendiumEntry`、`createCompendiumLookup`、`buildCompendiumContextBlock` |
| `server/utils/fanrenCompendium.js` | 《问道凡尘》双端同构修仙百宝词典（18 功法术法 + 24 装备 + 16 符箓 + 16 丹药 + 14 阵盘灵材、5 势力单宗门锁与 4 步防膨胀 Prompt） | `FANREN_REALMS`、`FANREN_SECTS`、`FANREN_ARTS`、`FANREN_EQUIPMENT`、`FANREN_TALISMANS`、`FANREN_PILLS`、`FANREN_ARRAYS_AND_MATERIALS`、`FANREN_COMPENDIUM_COUNTS`、`buildFanrenCompendiumPrompt`、`lookupFanrenEntry` |
| `server/utils/dossierEngine.js` | 双端同构武学与行囊账本引擎（门派档案与叛师惩罚、四档品阶 Clamp、衍生属性聚合、确定性物品结算、`dyn_eq_`/`dyn_item_` 消毒与 L0/L1 清洗） | `createEmptyPlayerDossier`、`sanitizePlayerDossier`、`applySectAction`、`sanitizeNarrativeText`、`applyDossierChanges`、`computeDerivedStats`、`useDossierItem`、`sanitizeDynamicEntry`、`switchActiveNeigong`、`equipDossierGear`、`unequipDossierSlot`、`calcEquippedGearFloor`、`computeSyncedGearAttr` |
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
| `client/src/services/standaloneEngine.js` | 纯前端/离线独立跑团引擎（对齐服务端主循环、`pendingItemEvents`、离线 Overlay 扩展池与确定性物品结算） | `initGameState`、`executeAction`、`fetchLLMDirector`、`fetchWorldStateTracker`、`evaluateActiveTriggers`、`applyAttributeChanges`、`getOfflineCodexOverlay`、`promoteOfflineCodexEntry`、`deleteOfflineCodexEntry`、`useOfflineDossierItem` |
| `client/src/utils/gameState.js` | 前端状态对齐、动态属性上限、Tracker 与动态 NPC 扩展字段消毒工具 | `isDossierEnabledStory`、`reconcileGameStateWithStory`、`getEffectiveAttrMax`、`applyAttributeMaxChanges`、`sanitizeNpcExtensions`、`sanitizeTrackerState` |
| `client/src/utils/chaosEngine.js` | 服务端 `chaosEngine.js` 的浏览器零依赖同构镜像 | 与 `server/utils/chaosEngine.js` 完全一致（SHA256 同构校验） |
| `client/src/utils/jiuyinCompendium.js` | 服务端 `jiuyinCompendium.js` 的浏览器零依赖同构镜像 | 与 `server/utils/jiuyinCompendium.js` 完全一致（SHA256 同构校验） |
| `client/src/utils/fanrenCompendium.js` | 服务端 `fanrenCompendium.js` 的浏览器零依赖同构镜像 | 与 `server/utils/fanrenCompendium.js` 完全一致（SHA256 同构校验） |
| `client/src/utils/dossierEngine.js` | 服务端 `dossierEngine.js` 的浏览器零依赖同构镜像 | 与 `server/utils/dossierEngine.js` 完全一致（SHA256 同构校验） |
| `client/src/utils/storage.js` | 浏览器本地配置（API/Tracker/ComfyUI/TTS/主题/字体字号）读写与自动纠偏 | `getStoredLLMConfig`、`saveLLMConfig`、`fetchAndSyncConfig`、`TTS_PROVIDER_DEFAULTS`、`DEFAULT_TTS_CONFIG`、`normalizeTtsConfig` |
| `client/src/utils/ttsSegmenter.js` | 叙事文本 Markdown 剥离与旁白（`narrator`）/对白（`dialogue`）双声线语音切片器 | `cleanNarrativeForTts`、`segmentNarrativeToVoiceChunks` |
| `client/src/utils/ttsPlayer.js` | 双声线并发预加载音频队列播放器（代理优先自动回落直连、手势解锁、`AbortController` 停播与对象 URL 释放） | `resolveChunkVoice`、`buildDirectTtsRequest`、`createTtsPlayer`、`ttsPlayer` |
| `client/src/data/defaultStories.js` | 内置离线兜底剧本列表 | `DEFAULT_STORIES` |

---

## 3. 前端页面与主题样式（`client/src/`）

| 文件路径 | 职责说明 | 关键导出 |
| :--- | :--- | :--- |
| `client/src/App.jsx` | 主舞台、导航栏快捷切换、剧情消息流、双端物品使用（`use-item` / `useOfflineDossierItem`）、收录入志（`codex/promote`）与状态提示横幅接线 | `App`、`READING_FONT_MODES` |
| `client/src/components/ActionChoicesPanel.jsx` | 古卷 A/B/C + 自定义末项行动抉择面板（支持折叠收起、点选直接行事、填入输入框微调与聚焦自定义输入） | `ActionChoicesPanel` |
| `client/src/components/StatusPanel.jsx` | 主角行迹、门派身份（`sectProfile`）与衍生战力摘要展示（含三页签、`layoutMode` 分段、`attr-cap-badge` 与传透物品/收录回调） | `StatusPanel` |
| `client/src/components/DossierMartialTab.jsx` | 左栏「武学」页签组件（已修内功切换、招式展开与直攻/破防/守御/绝杀四维徽标点按回填） | `DossierMartialTab` |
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
