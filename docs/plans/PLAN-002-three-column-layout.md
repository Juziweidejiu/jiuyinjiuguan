# PLAN-002：桌面三栏典籍布局与侧栏信息减负

> 适用仓库：`llm-trpg-frame` | 方向：**方案 A（三栏典籍工作台）+ 侧栏三项信息减负** | 兼容目标：古卷苍黄 / 玄檀泥金双主题同步、`< 1280px` 平板两栏与 `<= 768px` 移动端单抽屉平滑降级、`StatusPanel.test.jsx` 既有契约明确衔接。

---

## 1. 现状诊断（基于实读代码）

1. **桌面宽屏信息挤压于单一左侧栏**（`client/src/App.jsx` L1132-1173、`client/src/styles/jiuyinTheme.css` L476-484）：
   - `.main-container` 当前仅含 `.sidebar-wrapper`（`336px`）与 `.console-wrapper`（`flex: 1`）。
   - `StatusPanel.jsx`（302 行）将「行迹与志向」「江湖暗流」「根骨与修为」「江湖名录」4 大板块纵向堆叠在左侧 336px 窄栏中，在 1440px/1920px 宽屏下右侧大量留白，而左侧须频繁滚屏。
   - 中栏叙事 `.chat-row` 与 `.action-bar-form` 在 `jiuyinTheme.css` L802、L990 限定为 `max-width: 740px`，进入三栏工作台后可在大屏微调放宽以提升阅读舒展度。
2. **侧栏信息过载的三处痛点**（`client/src/components/StatusPanel.jsx`）：
   - **属性动态上限提示冗长**（L191-196）：每个带 `hardMax` 的属性下均单占一行 `.attr-cap-hint`（`↗ 随...提升上限` + `极境 N`），5 个属性额外占用 ~110px 垂直空间。
   - **江湖名录全量展开**（L214-295）：无论在场与否，每个 NPC 均全量平铺描述、所在、盘算、心念、近谋/远志与状态标签；登场人数一多即淹没在场核心角色。
   - **行迹与志向留白偏松**（L72-109、`jiuyinTheme.css` L527-616）：外层 `marginBottom: 1.1rem / paddingBottom: 1.05rem` 与每项 `.jy-goal-block` 顶部的 `1px dashed` 分隔线拉长了首屏高度，挤占下方属性条空间。
3. **既有单测契约预警**（`client/src/components/StatusPanel.test.jsx`）：
   - L96-97 断言 `screen.getAllByText(/极境 5000/)` 与 `screen.getAllByText(/随境界 \/ 内功提升上限/)`；若将 `growthSource` 移入 `title` 悬停提示，需同步调整该单测为 `getAllByTitle` 或对应属性断言。
   - L256-273 中 `npc-3`（黑衣捕快）**不在** `activeNpcs` 内，但原单测断言 `.npc-stance-intent` 长度为 `3`；若非在场 NPC 默认折叠，该单测需同步补充「默认折叠仅显示 2 条，点击展开 `npc-3` 后显示 3 条」的交互断言。

---

## 2. 响应式三栏布局与降级契约

### 2.1 断点划分
| 视口宽度 | 布局形态 | 左栏（`.sidebar-left`） | 中栏（`.console-wrapper`） | 右栏（`.sidebar-right`） |
| :--- | :--- | :--- | :--- | :--- |
| **`>= 1280px`** | **三栏典籍工作台** | 「行迹与志向」+「根骨与修为」<br>宽度 `clamp(276px, 20vw, 320px)` | 演义对话流 + 底部立场执笔框<br>内容区 `max-width: 820px` | 「江湖暗流」+「江湖名录」（+ 可选生图状态条）<br>宽度 `clamp(292px, 21vw, 344px)` |
| **`769px ~ 1279px`** | **经典两栏降级** | 合并渲染：`layoutMode="full"`（个人卷宗 + 江湖局势），不丢右栏数据 | 演义对话流 + 底部执笔框<br>内容区 `max-width: 740px` | 不渲染（`isThreeColumnDesktop === false`） |
| **`<= 768px`** | **移动端单抽屉** | 保持现有左滑固定抽屉（`88vw / max 340px`）与 `.mobile-bottom-nav` 4 键底栏，渲染 `layoutMode="full"` | 全宽对话流 + 底部三档执笔框 | 不渲染 |

### 2.2 信息减负三项改造明细
1. **属性动态上限提示瘦身**（`StatusPanel.jsx`）：
   - 取消下方独立整行 `.attr-cap-hint`；
   - 当 `hasDynamicCap === true` 时，在 `.attr-label-row` 右侧 `.attr-value` 同行追加轻量角标 `<span className="attr-cap-badge">极境 {hardMax}</span>`（或满破时 `极境已满 ({hardMax})`）；
   - 将完整突破来源说明（`attr.growthSource ? \`↗ 随\${attr.growthSource}提升上限\` : '↗ 上限可突破'`）写入 `.attr-item`（或 `.attr-cap-badge`）的 `title` 与 `aria-label`，悬停可查、日常零占行。
2. **江湖名录默认在场展开、离场折叠**（`WorldSituationPanel.jsx`）：
   - 对 `Object.entries(npcs)` 自动分组排序：**在场 NPC（`activeNpcList.includes(npcId)`）置顶**，离场 NPC 置后（组内保留原顺序）。
   - 单张卡片维护展开态：`isExpanded = overrideExpandedMap[npcId] ?? isActive`（在场默认 `true`，离场默认 `false`），切换 `storyKey`（剧本 ID）时清空 `overrideExpandedMap`。
   - **折叠态（紧凑单行 button/header）**：仅渲染 `npc.name` + 态度徽章 `.npc-disposition-tag` + 所在摘要 `.npc-location-compact`（若存在 `npc.location`）+ 展开指示箭头（`aria-expanded={isExpanded}`）。
   - **展开态**：渲染完整 `🟢 在场` / `萍水相逢`、`npc-stance-intent`、`npc-location-row`、`npc-desc`、`npc-os-box`、`npc-goals-box`、`npc-status-grid`。
3. **行迹与志向紧凑化**（`StatusPanel.jsx` + `jiuyinTheme.css`）：
   - 移除 `StatusPanel.jsx` L72 硬编码大间距 `style={{ marginBottom: '1.1rem', ... paddingBottom: '1.05rem' }}`，改用 CSS class `.jy-dossier-section`（`padding-bottom: 0.65rem; margin-bottom: 0.7rem;`）。
   - `.jy-meta-grid` 间距收敛（`gap: 0.28rem`），「时辰」与「所在」保持紧凑同行；`.jy-goal-block` 弱化或收敛虚线分隔间距（`margin-top: 0.15rem; padding-top: 0.3rem;`），保留「当前志向」「近期筹谋」「长远宿愿」「心声批注」全部可读字段。

---

## 3. 组件、Props 与 CSS 契约（Frozen Signatures）

### 3.1 新增组件：`client/src/components/WorldSituationPanel.jsx`
```ts
export interface DrawingStatus {
  stage: 'synthesizing' | 'sampling';
  seconds: number;
}

export interface WorldSituationPanelProps {
  npcs?: Record<string, any>;
  activeNpcs?: string[];
  chaosLevel?: number;
  worldClocks?: Array<any>;
  storyKey?: string | number;
  drawingStatus?: DrawingStatus | null;
}
```
- 保留既有类名契约：`.jy-chaos-panel`、`.jy-chaos-compact`、`.jy-chaos-header`、`.jy-chaos-title`、`.jy-chaos-badge[data-level]`、`.jy-clock-list`、`.jy-clock-item`、`.jy-clock-title`、`.jy-clock-cat`、`.jy-clock-dots`、`.jy-clock-dot(.filled)`、`.jy-clock-consequence`、`.npc-list`、`.npc-card(.npc-card-active)`、`.npc-disposition-tag[data-disposition]`、`.npc-stance-intent`。
- 新增类名契约：`.world-situation-panel`、`.jy-drawing-pill`、`.npc-card-collapsed`、`.npc-collapse-toggle`、`.npc-location-compact`、`.npc-chevron`。

### 3.2 改造组件：`client/src/components/StatusPanel.jsx`
- 保留全部既有 Props 默认值，**仅新增可选 Props**：
  - `layoutMode = 'full'`（可选值：`'full' | 'character' | 'world'`）
  - `storyKey = ''`
  - `drawingStatus = null`
- 渲染规则：
  - `layoutMode !== 'world'` 时渲染「行迹与志向」（`.jy-dossier-section`）+「根骨与修为」（`.jy-attrs-section`，含 `.attr-cap-badge`）；
  - `layoutMode !== 'character'` 时组合渲染 `<WorldSituationPanel npcs={npcs} activeNpcs={activeNpcs} chaosLevel={chaosLevel} worldClocks={worldClocks} storyKey={storyKey} drawingStatus={drawingStatus} />`。
- **向后兼容**：默认 `layoutMode === 'full'`，确保所有未传 `layoutMode` 的调用方与单测继续完整渲染全部 4 个板块，且无重复 DOM 节点。

### 3.3 `client/src/App.jsx` 装配契约
- 新增响应式 Hook 状态：
  ```js
  const [isThreeColumnDesktop, setIsThreeColumnDesktop] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1280px)').matches
      : false
  );
  ```
- 监听 `(min-width: 1280px)` `change` 事件；切换至 `true` 时自动 `setIsMobileSidebarOpen(false)`。
- `.main-container` 内部结构：
  1. `<aside className={\`sidebar-wrapper sidebar-left \${isMobileSidebarOpen ? 'sidebar-mobile-open' : ''}\`}>`：传 `layoutMode={isThreeColumnDesktop ? 'character' : 'full'}`、`storyKey={gameState?.storyId}`、`drawingStatus={...}`。
  2. `<main className="console-wrapper">`：保持现有对话流与底部执笔框。
  3. `{isThreeColumnDesktop && (<aside className="sidebar-wrapper sidebar-right" aria-label="江湖局势"><WorldSituationPanel ... /></aside>)}`。

---

## 4. 待用户拍板歧义清单（共 5 条）

1. **三栏启用断点与中栏阅读宽度**：
   - **选项 A**：`>= 1280px` 启用三栏（左右栏各 `276~344px` 自适应），中栏 `.chat-row` / `.action-bar-form` `max-width` 从 `740px` 微调放宽至 `820px`；`< 1280px` 降级为左栏合并两栏 / 移动端抽屉。
   - **选项 B**：仅 `>= 1440px` 启用三栏，中栏保持 `740px`；`1280px~1439px` 维持两栏。
   - **推荐默认**：**选项 A**（覆盖常见 1280~1440px 笔记本与高分屏 125%/150% 缩放，中栏仍留足 700px+ 舒适阅读空间）。
2. **ComfyUI 生图状态与最新画境是否进右栏**：
   - **选项 A**：右栏平时只承载「江湖暗流 + 江湖名录」；**仅当正在生图（`drawingImageIndex !== null`）**时在右栏顶部显示一条紧凑生图进度条（`synthesizing/sampling + 秒数`），完成后自动收起，成图仍在主叙事区对应幕展示。
   - **选项 B**：在右栏固定增加「最新画境」缩略图卡片，常驻展示最近一张插图。
   - **推荐默认**：**选项 A**（平时零挤占右栏情报密度，生成时又有全局可见的进度提示）。
3. **江湖名录排序与点击折叠规则**：
   - **选项 A**：自动「在场 NPC 置顶，离场 NPC 置后」；在场默认展开、离场默认折叠为单行（姓名 + 态度徽章 + 所在），**两者均支持点击标题行单独展开/收起**，切换剧本/存档时重置手动折叠状态。
   - **选项 B**：不重排序，维持 `npcs` 原始键序，仅离场 NPC 折叠。
   - **推荐默认**：**选项 A**（保证在场角色永远处于右栏首屏焦点）。
4. **属性动态上限提示瘦身形态**：
   - **选项 A**：取消属性条下方独立一行 `.attr-cap-hint`，将 `极境 N` 并入数值同行轻量角标 `.attr-cap-badge`，将完整 `growthSource` 移入 `title` 悬停提示，并同步更新 `StatusPanel.test.jsx` 断言。
   - **选项 B**：保留下方独立行，仅缩小字号与内边距。
   - **推荐默认**：**选项 A**（5 个属性直接节省 ~110px 高度，左栏首屏即可同时看全行迹与全部属性）。
5. **移动端（`<= 768px`）单抽屉内合并呈现方式**：
   - **选项 A**：保持现有左滑单抽屉与 4 键底栏不变，在信息减负后以紧凑单流顺序展示（行迹 → 根骨 → 江湖暗流 → 江湖名录），不增加额外点击层级。
   - **选项 B**：在移动端抽屉顶部新增「个人卷宗 | 江湖局势」双标签切换。
   - **推荐默认**：**选项 A**（零额外交互成本，信息减负后单抽屉总高已大幅压缩，且完全兼容现有 `.mobile-bottom-nav`）。

---

## 5. Wave 开发波次切片排期

> 约束：每个 `role-dev` 切片最多改动 **2~3 个文件**，单文件新增/改写控制在 **~350 行以内**；同 Wave 内切片无文件重叠，可并行执行。

| Wave | Slice | 建议模型 | 并行/依赖 | Allowed Files | Frozen Modules | 可量化验收标准（AC）与验证命令 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Wave 1**<br>右栏独立组件 | **1A** | `flash` | 独立前置 | `client/src/components/WorldSituationPanel.jsx`（新建）<br>`client/src/components/WorldSituationPanel.test.jsx`（新建） | `server/**`<br>`client/src/App.jsx`<br>`client/src/components/StatusPanel.jsx`<br>`client/src/styles/**` | 渲染江湖暗流+时钟+江湖名录；在场置顶默认展开、离场默认折叠单行（含姓名/态度/所在）且点击可单独展开/收起；`storyKey` 变更重置折叠态；支持可选 `drawingStatus` 进度条。`npx --prefix client vitest run src/components/WorldSituationPanel.test.jsx` |
| **Wave 2**<br>左栏减负与三栏装配 | **2A** | `flash` | 依赖 1A；可与 2B 并行 | `client/src/components/StatusPanel.jsx`<br>`client/src/components/StatusPanel.test.jsx` | `server/**`<br>`client/src/App.jsx`<br>`client/src/styles/**`<br>`client/src/components/WorldSituationPanel.jsx` | 支持 `layoutMode`（`full` / `character` / `world`）；属性 `极境` 角标同行化 + `title` 悬停 `growthSource`；行迹与志向紧凑化；更新并全过单测。`npx --prefix client vitest run src/components/StatusPanel.test.jsx` |
| **Wave 2** | **2B** | `inherit` | 依赖 1A；可与 2A 并行 | `client/src/App.jsx`<br>`client/src/index.css` | `server/**`<br>`client/src/components/StatusPanel.jsx`<br>`client/src/components/WorldSituationPanel.jsx`<br>`client/src/styles/jiuyinTheme.css` | `App.jsx` 仅在 `>=1280px` 渲染左右双栏（左 `layoutMode="character"`、右 `WorldSituationPanel`），`<1280px` 降级单侧合并 `layoutMode="full"` 且自动收起遮罩；`index.css` 补全 `.sidebar-left` / `.sidebar-right` 结构与 `@media (max-width: 768px)` 抽屉隔离。`npm run lint --prefix client` |
| **Wave 3**<br>双主题与排版精修 | **3A** | `flash` | 依赖 Wave 2 | `client/src/styles/jiuyinTheme.css` | `server/**`<br>`client/src/**/*.jsx` | 古卷苍黄 & 玄檀泥金双主题覆盖 `.sidebar-right`、`.world-situation-panel`、`.jy-dossier-section` 紧凑间距、`.attr-cap-badge`、`.npc-card-collapsed`、`.jy-drawing-pill`，并在 `@media (min-width: 1280px)` 放宽中栏阅读宽至 `820px`。`npm run build --prefix client` |
| **Wave 4**<br>登记与全量门禁 | **4A** | `flash` | 依赖 Wave 1~3 | `docs/engineering/CODE_REGISTRY.md`<br>`TODO.md`<br>`docs/engineering/CURRENT_SPRINT.md` | 所有业务源码与测试源码 | 登记 `WorldSituationPanel.jsx`；全量通过：`npm run lint --prefix client`、`npx --prefix client vitest run src/components/StatusPanel.test.jsx src/components/WorldSituationPanel.test.jsx src/services/standaloneEngine.test.js`、`npm run build --prefix client`、`$env:NODE_ENV='test'; node --test server/test/*.test.js`、`node scripts/check-scope.mjs --strict`。 |
