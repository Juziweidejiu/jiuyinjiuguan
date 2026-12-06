# TODO.md — 权威任务与缺陷台账

> 状态约定：`[ ]` 待开始 / `[~]` 进行中 / `[x]` 已验收 / `[-]` 已搁置
> 编号约定：功能任务 `FEAT-xxx`，专项规划 `PLAN-xxx`，缺陷修复 `FIX-xxx`，体验微调 `FEEL-xxx`。

---

## 进行中 / 当前排期（P0 / P1）

_暂无进行中 P0 / P1 任务。_

---

## Backlog / 待排期（P2）

- [ ] **FEEL-001**：检查移动端长文滚动与底部动作栏输入遮挡体验。
- [ ] **FEEL-002**：为 `.console-wrapper` 显式补齐防御性 `min-width: 0` 与 `.attr-item` 读屏 `aria-label`（QA 验收 P2 建议）。
- [ ] **FEAT-001**：评估《九阴残卷》武学三元相性（阳刚/阴柔/太极）在骰点修正中的加权联动。

---

## 已完成里程碑（近期摘要）

- [x] **FEAT-005**：《问道凡尘：青松坊市》v2 凡人流修仙沙盒剧本（`fanren_xiuxian.json` 9 属性/14 NPC/20 触发器/慢热开局 + 双端 88 项百宝词典 `fanrenCompendium.js` + 武侠/修仙黑名单按题材隔离 + 三阶修仙神谕池 + 4 档法器钳制与 Codex 隔离 + 修仙语境 UI），经独立红队 QA 验收 **PASS**（服务端 107/107、前端 74/74、4 对同构 SHA256 一致、武侠零回归）。

- [x] **FEAT-004**：《问剑九阴：江湖草莽》独立剧本（`jiuyin_mortal.json`）与双端同构全机制重构（三档 DC/搏命/12&2 极值/3 层神谕池 + 门派锁/四档品阶数值化/动态生成四步 Clamp/`useDossierItem` + 外置只增 Codex Overlay 扩展池），经独立红队 QA 复测销单 **PASS**。
  - [x] **FIX-006**：补齐 `server/index.js` `/api/game/action` 对动态 `newNpc` 接入 `sanitizeNpcExtensions` 与新手村/传功锁校验，附服务端回归测试。
  - [x] **FIX-007**：双端 `normalizeCodexId`（`server/utils/codexOverlay.js` & `client/src/services/standaloneEngine.js`）保留中文字符并兜底短哈希，消除 `dyn_eq_<中文>`/`dyn_item_<中文>` 坍缩覆盖与状态丢失，附双端回归测试。
  - [x] **FEEL-003**：`chaosEngine.js` `classifyDifficultyTier` 中 `hasHostileMaster` 已同时涵盖 `'master'` 与 `'grandmaster'`（宗师）触发 `deadly` DC，双端同步并附单测。
- [x] **FEAT-003**：本地 TTS 旁白+对白双声线自动配音（服务端多协议代理 `/api/tts/status` & `/api/tts/speak` + `ttsSegmenter` 双声线去引号切片 + `ttsPlayer` 并发预加载/代理回落直连/`AbortController` 停播释放 + `TtsSettingsTab` 设置与试听 + `App.jsx` 顶栏静音/气泡朗读与全生命周期打断），经全新独立红队 QA 验收 **PASS**。
- [x] **FEAT-002**：反重力式古卷 `A/B/C` 抉择卡片与末项自定义 `D`（`ActionChoicesPanel.jsx` + `App.jsx` 行动栏集成 + 双端 `nextSuggestedChoices` 生成/`currentChoices` 存档持久化 + 开局 3 选），经全新独立红队 QA 验收 **PASS**。
- [x] **PLAN-004**：《九阴残卷》正文去出戏隔离 + 全空开局武学/内功/装备/物品账本（`playerDossier`）+ 双端精简典籍库与派生速查手册 + 左侧三页签与点招入框交互，经全新独立红队 QA 验收 **PASS**。
  - [x] **FIX-005**：为 `client/src/services/standaloneEngine.test.js:430` 补齐 `Math.random()` 确定性上签骰点桩并加 `try...finally` 恢复，消除随机波动（连续 3 次 15/15 通过）。
- [x] **PLAN-003**：重塑《九阴残卷》开放沙盒剧本与双端奇遇神谕池并经全新独立红队 QA 验收 **PASS**（彻底剔除《问剑三岔口》与 12 旬论剑，沿用 L0/L1 去 AI 味门禁，10 项量化属性含 `jiuyin_pages`/`cover` + 16 条明朗触发器 + 双端 8 条欢乐奇遇神谕）。
- [x] **PLAN-002**：桌面三栏典籍布局与侧栏信息减负落地并经全新独立红队 QA 验收 **PASS**（`>=1280px` 左身世·中演义·右江湖三栏、中栏 `820px` 阅读宽、属性极境同行角标+悬停提示、江湖名录在场置顶展开/离场单行折叠、双主题与移动端单抽屉兼容）。
- [x] **PLAN-001**：高动荡开放沙盒引擎全套落地并经全新独立红队 QA 复测 **PASS**（双端 `chaosEngine.js` 2d6 三段式天命裁决 + 分池神谕 + 暗流时钟 Clocks + NPC 自主反制 + 动作栏三档分寸 + 古卷签文条）。
  - [x] **FIX-001**：固定 `server/test/llm.test.js` 境界突破测试的确定性骰点桩，消除随机波动。
  - [x] **FIX-002**：修复 `client/src/utils/gameState.js` 与 `StatusPanel.jsx` 漏判 `isDynamic: true` 导致无前缀动态 NPC 误删/缺徽标问题。
  - [x] **FIX-003**：修正 `client/src/App.jsx` 底部「稳妥/搏命」悬停算筹提示写反问题。
  - [x] **FIX-004**：对齐 `standaloneEngine.js` 伤势时钟重算与危殆生机文本追加，以及 `server/index.js` 动态 `newNpc` 态度枚举兜底。
- [x] **HARNESS-000**：初始化 Full 档 Engineering Harness 基线文档与 `scripts/check-scope.mjs`。
- [x] **FEEL-000**：藏经阁·古卷苍黄 / 玄檀泥金双主题排版优化与阅读字体（雅黑/宋体/楷韵）可切换，已部署线上并推送 `57d7f1a`。
- [x] **FEAT-000**：角色气血/内力/武学心得/兵刃/威望动态上限破限体系（`playerAttributeMax` + `hardMax`）上线。
