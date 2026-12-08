# TODO.md — 权威任务与缺陷台账

> 状态约定：`[ ]` 待开始 / `[~]` 进行中 / `[x]` 已验收 / `[-]` 已搁置
> 编号约定：功能 `FEAT-xxx` / 规划 `PLAN-xxx` / 重构 `REFACTOR-xxx` / 缺陷 `FIX-xxx` / 体验 `FEEL-xxx`。

---

## 进行中 / 当前排期（P0 / P1）

- [x] **FIX-016**（P1 · Red-Team QA `CHANGES_REQUESTED`）：`shared/worldMap.js` `buildWorldMapPromptBlock` 第 953 行读取 `gameState?.attributes?.neili`，但全项目 `gameState` 玩家属性字段为 `playerAttributes`（导致筑基期及以上修士 `playerAttributes.neili >= 100` 时，前端 `WorldMapModal` 显示已减免 1 回合而注入 LLM 的 `[地理硬约束]` 仍按 `neili = 0` 输出未减免回合数）。
  - **复现命令**：`$env:NODE_ENV='test'; node --test server/test/worldMap.redteam.test.js`
  - **实际现象**：`playerAttributes.neili = 120` 时，`computeTravelEstimate` 返回 `百药堂` 为 `1 回合`，但 `buildWorldMapPromptBlock` 输出 `百药堂(2回合·安稳)`。
  - **期望行为**：`buildWorldMapPromptBlock` 应优先读取 `gameState?.playerAttributes?.neili ?? gameState?.attributes?.neili`，与前端 `WorldMapModal` / `computeTravelEstimate` 保持单源口径一致。
  - **根因线索**：`shared/worldMap.js#L953`（及建议补充 `server/test/worldMap.test.js#L251` 同步使用 `playerAttributes` 校验筑基期减免）。
  - **修复记录（2026-12-08）**：`FIXED_PENDING_QA` -> 已修正 `shared/worldMap.js#L953` 优先读取 `gameState?.playerAttributes?.neili ?? gameState?.attributes?.neili`（核查全文件无其他 `gameState.attributes` 误用），并同步将 `server/test/worldMap.test.js#L251` 入参修正为 `playerAttributes: { neili: 40 }`；全量门禁（服务端 `142/142`、前端 `99/99`、Lint `0 errors`、构建与 `check-scope --strict`）全绿通过。

---

## Backlog / 待排期（P2）

- [ ] **FIX-015**：增强 `shared/dossierEngine.js` `parseMentionedPillCount` 与 `autoConsumeMentionedPills`，支持量词「个」、药名后置数量词及形容词隔开写法（如「吃两个黄龙丹」「服下两颗新炼成的黄龙丹」「服下黄龙丹两颗」）。
- [ ] **FEEL-001**：检查移动端长文滚动与底部动作栏输入遮挡体验。
- [ ] **FEEL-002**：为 `.console-wrapper` 补齐防御性 `min-width: 0` 与 `.attr-item` 读屏 `aria-label`。
- [ ] **FEAT-001**：评估《九阴残卷》武学三元相性（阳刚/阴柔/太极）在骰点修正中的加权联动。

---

## 已完成里程碑（精简归档）

- [x] **FEAT-011 & FIX-016**（2026-12-08）：《五方山河图》世界/区域舆图系统 + UI 2.0 沉浸书案式前端重构——新增 `shared/worldMap.js` 单源舆图引擎（松川全图/10 节点/秘境动态/临探点 FIFO/筑基遁速减免/`[地理硬约束]` Prompt 注入）、双端 12 步回合自动定位同步、UI 2.0 书案顶栏 `DeskTopBar`、缩略舆图卡 `MiniMapCard` 与大舆图弹窗 `WorldMapModal`（含武侠零回归隔离）；并修复 `FIX-016`（`shared/worldMap.js#L953` 兼容 `playerAttributes.neili`），全量门禁（服务端 `142/142`、前端 `99/99`、`oxlint 0 errors`、生产构建与 `check-scope --strict`）全绿验收。
- [x] **FEAT-010**（2026-12-08）：《问道凡尘：青松坊市》洞府持久化与护院阵法拦截 + 药圃灵田 + 修仙百艺四维变化徽章与跨档提示 + 全品类结构化物价基准（100 条图录 `priceRange` + 自创兜底估价 + 三渠道折率 + 在线/离线洞府操作接口 + 行迹页洞府折叠卡片与储物袋估价标签），经独立红队 QA 验收 **PASS**（服务端 132/132、前端 Vitest 64/64、构建与 `check-scope --strict` 全绿，武侠零回归）。
- [x] **REFACTOR-001**（2026-12-07）：全仓代码精简与双端单源化（Wave 1~4 + 独立红队 QA **PASS**）——新建 `shared/` 8 模块单源层（消灭 5 组双端副本与回合引擎重复）、主线剧本 JSON 单源化、CSS 保守清理、抽离 `gameClient.js` 与双弹窗、新建 172 行 `FEATURE_MAP.md` 并精简过期文档；生产代码净减 `7,546` 行（`-22.6%`），服务端 128/128、前端 89/89、构建与 `check-scope --strict` 全绿。
- [x] **FEAT-009**（2026-12-07）：《问道凡尘》19 门校准主修功法、转修重修、双轨术法火候与修仙去武侠化 UI。
- [x] **FEAT-008**（2026-12-06）：《问道凡尘》丹方/阵诀图谱账本、丹药待炼化严格结算与大境界瓶颈锁。
- [x] **FIX-011 ~ FIX-014**（2026-12-06）：灵力/修为分离、战利品限额与防重复装备就地升阶、`removeGears` 与触发器收紧。
- [x] **FEAT-005**（2026-12-06）：《问道凡尘：青松坊市》凡人流修仙开放沙盒剧本 + 88 项百宝词典 + 题材隔离。
- [x] **FEAT-004**（2026-12-06）：《问剑九阴：江湖草莽》独立剧本 + 三档 DC/四档装备钳制 + Codex Overlay 外置扩展池。
- [x] **FEAT-003**（2026-12-06）：本地 TTS 旁白+对白双声线自动配音（代理 + 切片 + 预加载队列）。
- [x] **FEAT-000 ~ FEAT-002 / PLAN-001 ~ PLAN-004**（前期基线）：高动荡 2d6 沙盒引擎、三栏典籍布局与双主题、A/B/C 抉择卡片、武学行囊账本、动态上限破限与《九阴残卷》重塑。
