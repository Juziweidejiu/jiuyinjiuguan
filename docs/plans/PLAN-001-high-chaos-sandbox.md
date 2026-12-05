# PLAN-001：高动荡开放沙盒引擎架构规划

> 适用仓库：`llm-trpg-frame` | 原则：**引擎定生死、AI 负责演** | 兼容目标：服务端 + 纯前端独立引擎双端同构、老存档无感迁移、严格遵守 `jiuyin_sandbox.json` L0/L1 文案红线。

---

## 1. 现状诊断（基于实读代码）

1. **零外部概率裁决（LLM 顺从偏置源头）**：
   - `server/index.js`（`/api/game/action` L1909-2058、`fetchLLMDirector` L1549-1663）与 `client/src/services/standaloneEngine.js`（`executeAction` L529-651、`fetchLLMDirector` L344-444）均将玩家输入直接交给大模型，没有任何事前掷骰或成功率判定，也无事后数值纠偏；大模型默认顺水推舟，导致“想干啥一回合必成”。
2. **触发器纯静态被动，缺江湖反作用力**：
   - 双端 `evaluateActiveTriggers`（`server/index.js` L1018-1109、`standaloneEngine.js` L198-271）仅匹配 `location`/`time`/`contains`/`attributes`，缺乏随动荡度触发的随机变数池与延时兑现的滞后因果。
3. **缺世界“暗流时钟（Clocks）”**：
   - 现有 `gameState` 无后台推进的进度槽机制；追捕、内伤恶化、暗桩合围无法随回合或失手自动累积并满格引爆。
4. **NPC 自主意志“只存不用”（Tracker → Director 断层）**：
   - `fetchWorldStateTracker` 已提取并经 `sanitizeTrackerState` 保存 NPC 的 `innerThought`、`shortTermGoal`、`longTermGoal`，但存在两处断层：
     - `standaloneEngine.js`（L353-362）构造 `npcsContext` 时**直接丢弃了**上述 3 个字段（仅传 `name`/`description`/`location`/`status`）。
     - `server/index.js`（L1572）虽将 `gameState.npcs` 序列化入 Prompt，但缺乏“按 NPC 目标/敌意强制反制或同步行动”的导演约束，且双端均缺少可量化的 `disposition`（态度/敌意层级）抓手。
5. **双端细节漂移与镜像可行性核查**：
   - 核查 `Dockerfile`（两阶段分别仅 `COPY client/ ./` 与 `COPY server/ ./`）、`client/vite.config.js` 及 Capacitor Android 打包目录后确认：**不可新建根目录 `shared/`**（会导致 Docker 构建与 Android 独立打包缺失文件）。
   - **唯一安全方案**：延续 `server/utils/gameState.js` ↔ `client/src/utils/gameState.js` 先例，采用**双端零依赖 ESM 同构镜像模块**（`server/utils/chaosEngine.js` 与 `client/src/utils/chaosEngine.js`），并在测试中加入开发期自动一致性比对（带 `fs.existsSync` 守卫以兼容 Docker 单侧环境）。
   - 附带发现：`standaloneEngine.js` L594 创建 `newNpc` 时漏了 `isDynamic: true`，Wave 2 需顺手补齐对齐。

---

## 2. 兼容老存档的 `gameState` 扩展契约

以下字段全部为可选扩展；在双端 `reconcileGameStateWithStory` 中无感补全默认值，保证 `server/saves/wuxia.json` 等旧存档零报错加载：

```ts
interface GameStateChaosExt {
  turnCount?: number;              // 默认 0，每次有效行动 +1
  chaosLevel?: number;             // 默认 20，区间 [10, 100]（江湖动荡度）
  chaosCooldown?: number;          // 默认 0，重磅变数触发后冷却回合数
  pendingHooks?: Array<{           // 滞后因果队列（上限 3 条）
    id: string;
    label: string;                 // 简短白描，如 "漕帮暗记"
    triggerAtTurn: number;
    source: string;
    prompt: string;
  }>;
  worldClocks?: Array<{            // 江湖暗流时钟（活跃上限 3 条）
    id: string;
    title: string;                 // <= 14 字，如 "六扇门缉捕网收拢"
    category: 'threat' | 'faction' | 'injury' | 'opportunity';
    segments: number;              // 4 或 6
    progress: number;              // 0 ~ segments
    consequence: string;           // 满格引爆后果
    status: 'active' | 'triggered' | 'resolved';
    sourceNpcId?: string;
    updatedTurn: number;
  }>;
}
```

NPC 追踪结构（`sanitizeTrackerState` 向后兼容扩展）：
```ts
interface TrackedNpcExt {
  location: string;
  innerThought: string;
  shortTermGoal: string;
  longTermGoal: string;
  disposition?: 'friendly' | 'neutral' | 'wary' | 'hostile'; // 缺省按 status 或 'neutral' 兜底
  stanceIntent?: string; // <= 20 字，本轮对主角盘算，缺省 ''
}
```

---

## 3. 四大核心机制与模块导出契约

统一封装于同构纯函数模块 `chaosEngine.js`（零第三方依赖、支持 `rng` 注入以便单测 100% 复现）：

### 机制 A：外部「天命裁决掷骰」（2d6 + 封顶修正）
- **导出签名**：
  - `classifyAction(playerInput, gameState)` → `{ actionClass: 'routine' | 'conflict' | 'stealth' | 'social' | 'craft' | 'explore', requiresRoll: boolean, reason: string }`
    - 日常赶路、闲谈、整理行囊等无对抗行为判定为 `'routine'`，豁免硬掷骰，保持叙事流畅。
  - `resolveFateRoll({ playerInput, gameState, story, stance = 'normal', rng = Math.random })` → `FateResult`
    - 玩家调档 `stance`：`'cautious'`（稳妥 `+1` 修正，收益收敛）、`'normal'`（寻常 `0`）、`'reckless'`（搏命 `-1` 修正，高波动且动荡度 `+8`）。
    - 总修正值 `modifier` 严格钳位 `[-4, +4]`：由关联属性顺势修正（`-1..+2`）+ 内伤/残血拖累（`injury>=60` 为 `-2`，`>=30` 为 `-1`）+ 调档修正 + 高动荡压迫（`chaosLevel>=70` 为 `-1`）。
    - 三段式裁决（`total = d1 + d2 + modifier`）：
      - `total >= 10` → `'great_success'`（**上签·顺水行舟**）
      - `7 <= total <= 9` → `'partial_success'`（**中签·险渡暗礁**：事虽可成，必付真实代价）
      - `total <= 6` → `'failure'`（**下签·折戟惊涛**：意图落空并遭反制/受创）
  - `enforceFateOutcomeGuard({ fateResult, parsedDirector, currentGameState, story })` → `GuardReport`
    - **Pre-Director 约束**：向 `systemPrompt` 注入 `【天命裁决铁律（引擎已定生死，严禁擅改结局）】`。
    - **Post-Director 引擎护栏**：若 `tier === 'failure'` 而大模型仍返回正向 `reputation`/`comprehension`/`silver`/`neili` 增益或零惩罚，引擎**直接剥离非法正增益并补扣最小兜底代价**（如 `hp: -8` 或推进威胁时钟）；若 `tier === 'partial_success'` 而零代价白送，自动补扣轻量代价（如 `hp: -4` / `gear: -3` 或时钟 `+1`）。

### 机制 B：「江湖变数神谕 & 动荡度（Chaos）」触发池
- **导出签名**：`evaluateChaosOracle({ gameState, storyId, fateResult, rng = Math.random })` → `{ nextChaosLevel, nextCooldown, triggeredOracle, spawnedHook, nextPendingHooks, oraclePromptText }`
- **逻辑**：
  1. 优先检查 `pendingHooks` 中是否有 `triggerAtTurn <= turnCount` 的滞后因果，命中则立即引爆兑现。
  2. 否则当 `chaosCooldown === 0` 且命中 `15 + Math.floor(chaosLevel * 0.45) + (tier === 'failure' ? 25 : 0)` 概率阈值时，按剧本隔离池抽取一条变数（`jiuyin_sandbox` 使用纯正九阴低魔池，其它剧本使用通用兜底池），并置冷却 `1~2` 回合。
  3. 四类纯武侠低魔变数：第三方截胡（漕帮/六扇门盘查/野店黑手）、人物私心变卦（临时加价/毁约）、江湖暗账滞后挂钩（写入 `pendingHooks` 在 2~4 回合后寻仇）、天时地利异象（骤雨湿弦/毒瘴漫起/近三十年废矿发条木甲卫惊醒）。
- **L0/L1 文案红线**：所有签文、神谕与 Prompt 禁用修仙词、系统词、西幻词及网文油腻词（如“灵力/宿主/哥布林/瞳孔骤缩/气息暴涨”），仅使用“碎银/木板告示/百草堂/伤药/内伤/发条木甲卫”等合规白描。

### 机制 C：「江湖暗流时钟（Clocks）」推进与引爆闭环
- **导出签名**：`advanceWorldClocks({ gameState, fateResult, oracleResult, directorClockUpdates, turnCount })` → `{ worldClocks, triggeredClocks, clockPromptText }`
- **推进规则**：
  - `failure` 自动推进最紧迫活跃威胁时钟 `+1`（若无则按场景/神谕派生 1 个 4 格时钟）；`partial_success` 视情况 `+1`；`great_success` 可消解危机时钟 `-1`（归零转 `'resolved'`）。
  - `injury >= 60` 且未调息时自动推进 `'injury'` 类时钟；高敌意在场 NPC 推进其关联威胁时钟。
  - Director 可在返回 JSON 中附带轻量 `clockUpdates`（由引擎校验并限制活跃时钟 `<= 3`）。
  - 任意时钟 `progress >= segments` 时立刻生成强引爆指令喂给下一幕（或当幕）Director，并流转为 `'triggered'` 防重复爆炸。

### 机制 D：NPC 自主反制闭环（Tracker → State → Director）
- **双向打通**：
  1. 补齐 `standaloneEngine.js`（L353-362）丢弃 `innerThought`/`shortTermGoal`/`longTermGoal` 的缺陷，双端一致透传并纳入新增 `disposition` 与 `stanceIntent`。
  2. `buildDirectorChaosPromptBlock({ fateResult, oracleResult, clockResult, gameState })` 生成统一导演尾注，追加 `【在场与暗处 NPC 自主意志铁律】`：
     - 凡 `disposition` 为 `'wary'` 或 `'hostile'` 者，**严禁轻易顺从主角请求、泄密或留手**，必须按其 `innerThought` 与 `shortTermGoal` 采取试探、拒斥、虚与委蛇或先手反制。
     - 凡具备 `shortTermGoal` 的在场 NPC，即使玩家忽视他，也必须同步推进其自身图谋（如趁隙拔刀、先行夺宝或脱身报信）。

---

## 4. UI 与交互呈现方案（保持藏经阁古卷体验）

1. **剧情流「天命签文 & 变数短笺」**（`App.jsx` + `jiuyinTheme.css`）：
   - 对非日常行动，在 `director` 气泡顶部展示一行极简古风印章签文条（如 `[中签] 险渡暗礁 · 2d6(5+3)+1=9`，可点击折叠查看修正明细与触发的暗流/变数）；日常行动静默隐藏，不破坏纯文学阅读节奏。
   - 若同时触发神谕变数或满格时钟引爆，附一条朱砂/泥金暗笺标明来龙去脉。
2. **左侧 `StatusPanel` 新增「江湖暗流」紧凑区块**：
   - 显示全局江湖态势标签（风平浪静 / 暗潮涌动 / 风雨欲来）及最多 3 条 4/6 格刻痕时钟（`● ● ○ ○ 2/4`）；无活跃时钟且动荡度平缓时自动收起成单行态势，不挤占属性栏。
3. **底部动作栏「行事分寸」三档印章轻切换**：
   - 输入框旁提供极简三档开关：**稳妥** / **寻常（默认）** / **搏命**，透传 `stance` 至 `/api/game/action` 与 `executeStandaloneAction`。

---

## 5. Wave 开发波次切片排期

> 约束：每个开发切片最多改 2~3 个文件，单文件新增/重写 ≤ ~350 行；Wave 内同号切片无文件冲突，可并行派发。

| Wave | Slice | 并行/依赖 | Allowed Files | Frozen Modules | 验收标准与快测命令 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Wave 1**<br>纯函数底座与存档兼容 | **1A** | 可与 1B 并行 | `server/utils/chaosEngine.js`（新建）<br>`server/test/chaos.test.js`（新建） | `server/index.js`<br>`client/**` | 覆盖 `classifyAction`、`resolveFateRoll`、`enforceFateOutcomeGuard`、`evaluateChaosOracle`、`advanceWorldClocks` 确定性 `rng` 单测 + L0/L1 黑名单正则断言。`$env:NODE_ENV='test'; node --test server/test/chaos.test.js` |
| **Wave 1** | **1B** | 可与 1A 并行 | `server/utils/gameState.js`<br>`client/src/utils/gameState.js`<br>`client/src/components/StatusPanel.test.jsx` | `server/index.js`<br>`client/src/services/standaloneEngine.js` | `reconcileGameStateWithStory` 无感补全老存档缺省字段；`sanitizeTrackerState` 支持 `disposition` & `stanceIntent` 并兼容缺省回退。`npx --prefix client vitest run src/components/StatusPanel.test.jsx` |
| **Wave 2**<br>双端引擎接入 | **2A** | 依赖 Wave 1；可与 2B 并行 | `server/index.js`（微调 Director/Tracker/action/init）<br>`server/test/api.test.js` | `client/**`<br>`server/stories/**` | `/api/game/action` 接收 `stance`、跑天命掷骰+神谕+时钟、注入硬指令与护栏、返回 `fateResult`/`clockEvents`；`fetchWorldStateTracker` 提取 `disposition`。`$env:NODE_ENV='test'; node --test server/test/*.test.js` |
| **Wave 2** | **2B** | 依赖 Wave 1；可与 2A 并行 | `client/src/utils/chaosEngine.js`（新建镜像）<br>`client/src/services/standaloneEngine.js`<br>`client/src/services/standaloneEngine.test.js` | `server/**`<br>`client/src/App.jsx` | 镜像与 `server/utils/chaosEngine.js` 零漂移；修复 `standaloneEngine.js` 丢弃 NPC 心思与 `newNpc.isDynamic` 缺陷；单测覆盖缺失 API Key 兜底与三段式裁决。`npx --prefix client vitest run src/services/standaloneEngine.test.js` |
| **Wave 3**<br>古卷 UI 呈献 | **3A** | 依赖 Wave 1；可与 3B 协调契约后并行 | `client/src/components/StatusPanel.jsx`<br>`client/src/components/StatusPanel.test.jsx` | `server/**`<br>`client/src/services/**` | 渲染「江湖暗流」动荡态势与最多 3 条刻痕时钟；老存档缺省字段不报错、不影响现有测试。`npx --prefix client vitest run src/components/StatusPanel.test.jsx` |
| **Wave 3** | **3B** | 依赖 Wave 2 & 3A Props 契约 | `client/src/App.jsx`<br>`client/src/styles/jiuyinTheme.css` | `server/**`<br>`client/src/services/**` | 底部动作栏「稳妥/寻常/搏命」三档切换透传 `stance`；剧情流渲染紧凑天命签文与变数短笺；合并 Tracker 新字段。`npm run lint --prefix client` |
| **Wave 4**<br>收口与全检 | **4A** | 依赖 Wave 1~3 | `docs/engineering/CODE_REGISTRY.md`<br>`TODO.md`<br>`docs/engineering/CURRENT_SPRINT.md` | 所有业务源码 | 登记双端 `chaosEngine.js`；跑全套门禁：`npm run lint --prefix client`、`npx --prefix client vitest run ...`、`$env:NODE_ENV='test'; node --test server/test/*.test.js`、`npm run build --prefix client`、`node scripts/check-scope.mjs --strict`。 |

---

## 6. 待用户拍板歧义清单（共 5 条）

1. **天命掷骰触发范围**：
   - 选项 A：仅对有对抗、潜行、交涉、探索、破境等张力行为掷骰；日常闲谈、赶路、整理行囊等 `routine` 行为豁免掷骰。
   - 选项 B：除开场外，所有玩家输入一律执行 2d6 掷骰判定。
   - **推荐默认**：**选项 A**（避免玩家“喝口茶问路”也骰出下签招来横祸，保持传统武侠呼吸感）。
2. **剧情流中签文与数值的可见度**：
   - 选项 A：仅对有掷骰/变数的回合，在叙事上方展示紧凑一行古风签文条（默认收起算筹公式，点击可展开 `2d6 + 修正` 明细）。
   - 选项 B：后台纯暗骰，不在对话流中展示任何签文与点数提示。
   - **推荐默认**：**选项 A**（既不打断阅读，又能明确告知玩家“阻拦来自江湖定数而非 AI 抽风”）。
3. **“下签失手”与极端败局（气血归零）的底线**：
   - 选项 A：非致命危机兜底——失手导致受创、损财、东西被截胡或推进危机时钟；若气血跌至 0，触发“重伤昏迷/被救或被擒/留后患”抢救事件，不直接强制删档死局。
   - 选项 B：硬核即死——气血归零直接判定身死道消、强制重开档。
   - **推荐默认**：**选项 A**（保住开放沙盒的长期人物羁绊与叙事连续性）。
4. **“行事分寸（稳妥 / 寻常 / 搏命）”交互位置**：
   - 选项 A：在底部输入框旁放极简三档印章开关，默认「寻常」，无需每次点选。
   - 选项 B：不提供前端调档，完全由引擎自动从玩家字句关键词推断鲁莽度。
   - **推荐默认**：**选项 A**（给玩家低成本的策略博弈感，且不影响直接打字回车习惯）。
5. **跨剧本适用策略**：
   - 选项 A：机制 A/B/C/D 对全剧本开启；神谕池按 `storyId` 隔离，`jiuyin_sandbox` 用纯正九阴低魔江湖池，其余剧本（`wuxia`/`cyberpunk`/`dust_sea`/`xiuxian`）走各自或通用泛化变数池。
   - 选项 B：仅对 `jiuyin_sandbox` 生效，其余剧本保持旧版顺从模式。
   - **推荐默认**：**选项 A**（一并提升所有剧本的耐玩度，同时用分池隔离确保《问剑九阴》零串味）。
