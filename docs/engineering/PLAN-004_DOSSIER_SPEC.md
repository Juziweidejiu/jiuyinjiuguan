# PLAN-004 技术规格与波次切片方案

> **专题范围**：正文去机械标签隔离 + 全部空开局武学/内功/装备/物品账本（`playerDossier`）+ 精简典籍库（`jiuyinCompendium`）+ 左侧卷宗三页签与点招交互  
> **适用基线**：`AGENTS.md`、`docs/engineering/HARNESS_AND_BASELINE.md`、L0/L1 去 AI 味红线、双端同构与 `scripts/check-scope.mjs` 范围锁。

---

## 0. 核心目标、边界与已拍板前提

### 已拍板前提（不可逆转）
1. **全部空开局**：新开局 `playerDossier` 初始全空（零已学武学、零已学内功、零装备、空行囊），一招一式一物全凭剧情经历获取；旧存档由 `reconcileGameStateWithStory` 自动兜底补全空骨架。
2. **纯净古风命名**：严禁 `九阴·梵文总纲（第1层）` 类网游拼装名或括号层数后缀；内功与武学只存纯净名称（如 `九阴总纲`、`易筋锻骨篇`、`武当太极功`），火候单独用整数 `layer`（`1~9`）存储，UI 独立小标显示 `一重`~`九重`。
3. **正文零出戏标签**：`storyText` 与 NPC 对白彻底禁绝 `【实招】/【虚招】/【架招】/【怒招】` 及 `的实招/的架招`、`阳刚属性/太极相性` 等机制词（不得误杀《太极拳》《太极剑》或“掌风阳刚”等正常描写）；保留 UI 徽章中 `实 / 虚 / 架 / 怒` 与 `阳 / 阴 / 太` 分类展示。
4. **Docker 双端物理隔离约束**：`Dockerfile` 分别独立构建 `client/` 与 `server/`，故典籍库与账本纯函数必须采用 **`server/utils/<mod>.js` <-> `client/src/utils/<mod>.js` 双端同构镜像 + SHA256 单测校验**（同 `chaosEngine.js` 模式），严禁跨目录直接 `import`。

### 明确非目标（Out of Scope）
- 不做网游式商店购买界面、不加背包格子上限背包拖拽、不做复杂打造合成工作台。
- 不额外增加第二次 LLM 调用来做“正文润色/二审”，正文去出戏通过 `combatEval` 隐藏槽 + 规则正则零成本完成。
- 不更改 `server/saves/` 线上存档文件，不破坏 `cyberpunk` / `dust_sea` / `wuxia` / `xiuxian` 等非武侠剧本的既有布局。

---

## 1. 核心数据契约（`playerDossier` & `dossierChanges`）

### 1.1 `gameState.playerDossier` 精确 JSON Schema

```json
{
  "martialArts": [
    {
      "id": "taiji_quan",
      "name": "太极拳",
      "sect": "武当",
      "weapon": "拳脚",
      "attr": "taiji",
      "layer": 1,
      "summary": "以柔化刚，借力打力。",
      "moves": {
        "real": [
          { "id": "yunshou_tuibo", "name": "云手推波", "summary": "双掌如云轻揉慢推，挫弱锋芒。" },
          { "id": "yema_fenzong", "name": "野马分鬃", "summary": "错步斜靠分展双臂，截断连招。" }
        ],
        "feint": [
          { "id": "rufeng_sibi", "name": "如封似闭", "summary": "虚按封门引敌出招，顺势寻隙。" }
        ],
        "parry": [
          { "id": "siliang_boqianjin", "name": "四两拨千斤", "summary": "圆转卸劲借力打力，化解重击。" }
        ],
        "rage": [
          { "id": "lianque_wei", "name": "揽雀尾", "summary": "掤捋挤按四劲合一，震伤敌手。" }
        ]
      }
    }
  ],
  "neigong": {
    "activeId": "ng_taiji_shengong",
    "learned": [
      {
        "id": "ng_taiji_shengong",
        "name": "太极神功",
        "sect": "武当",
        "attr": "taiji",
        "layer": 1,
        "summary": "武当镇派圆转心法，内息绵长。"
      }
    ]
  },
  "equipment": {
    "weapon": null,
    "armor": null,
    "accessory": null
  },
  "bag": {
    "gears": [
      {
        "id": "eq_bailian_sword",
        "name": "百炼钢剑",
        "slot": "weapon",
        "tier": "精良",
        "gearBonus": 90,
        "summary": "百炼精钢所铸，锋刃清亮。"
      }
    ],
    "items": [
      {
        "id": "item_jinchuang",
        "name": "金创伤药",
        "category": "consumable",
        "qty": 2,
        "effectHint": "止血疗伤，略消内伤",
        "summary": "江湖名门配制的金创散剂。"
      }
    ]
  }
}
```

**结构说明**：
- **空开局工厂函数 `createEmptyPlayerDossier()`**：返回 `{ martialArts: [], neigong: { activeId: null, learned: [] }, equipment: { weapon: null, armor: null, accessory: null }, bag: { gears: [], items: [] } }`。
- **字段枚举约定**：
  - `weapon`: `'拳脚' | '剑法' | '刀法' | '棍棒' | '奇门' | '暗器'`
  - `attr`: `'yang' | 'yin' | 'taiji'`（UI 角标显示 `阳 / 阴 / 太`，不直出叙事）
  - `layer`: `1~9` 整数（UI 映射 `['一重','二重','三重','四重','五重','六重','七重','八重','九重']`）
  - `equipment` 槽位：固定 `weapon | armor | accessory` 三槽，直接存完整 `EquipEntry`（空为 `null`），`bag.gears` 存未装备备用器具，换装时双向搬运。
  - `bag.items` 统一收纳耗材/秘籍/奇珍：`category: 'consumable' | 'manual' | 'curio'`，支持 `qty >= 1` 堆叠（归零即移除）；`unique: true` 物品上限锁定 `1`。

### 1.2 Director 输出 `dossierChanges` 契约

Director JSON 新增可选字段 `dossierChanges`（无变化可省略或传 `{}`）：

```json
{
  "dossierChanges": {
    "addMartialArts": [
      {
        "id": "taiji_quan",
        "name": "太极拳",
        "sect": "武当",
        "weapon": "拳脚",
        "attr": "taiji",
        "layer": 1,
        "moves": {
          "real": [{ "name": "云手推波", "summary": "..." }]
        }
      }
    ],
    "upgradeLayers": [
      { "target": "martial|neigong", "id": "taiji_quan", "name": "太极拳", "delta": 1 }
    ],
    "addNeigong": [
      { "id": "ng_qingshan", "name": "青山吐纳诀", "sect": "江湖", "attr": "taiji", "layer": 1 }
    ],
    "setActiveNeigong": "ng_qingshan",
    "addGears": [
      { "id": "eq_bailian_sword", "name": "百炼钢剑", "slot": "weapon", "gearBonus": 90, "autoEquip": false }
    ],
    "equipSlot": { "slot": "weapon", "id": "eq_bailian_sword" },
    "addItems": [
      { "id": "item_jinchuang", "name": "金创伤药", "category": "consumable", "qty": 1 }
    ],
    "consumeItems": [
      { "id": "item_jinchuang", "name": "金创伤药", "qty": 1 }
    ]
  }
}
```

### 1.3 `gear` 数值联动策略（增量差值基准法）
- 主角 `playerAttributes.gear`（`0~200, hardMax 2000`）继续驱动 `resolveFateRoll` 与五阶兵刃叙述，不破坏已有 `chaosEngine.js` 公式。
- 计算当前已装备三槽加权基准值 `calcEquippedGearFloor(equipment)`：
  - `weapon.gearBonus`（权重 `1.0`）+ `armor.gearBonus`（权重 `0.2`）+ `accessory.gearBonus`（权重 `0.15`），四舍五入。
- 当换装/卸装导致 `nextFloor !== prevFloor` 时：
  - 执行差值联动：`delta = nextFloor - prevFloor`；若 `delta > 0` 且当前 `effectiveMax < nextFloor`，先按 `applyAttributeMaxChanges` 将 `gear` 上限抬升至不低于 `nextFloor`（不超过 `hardMax`），再将 `playerAttributes.gear` 加上 `delta` 并钳位于 `[0, effectiveMax]`。
  - 既保留范铁山打铁淬炼攒下的额外锋锐增量，又让换剑立刻反映在面板与算筹修正上。

### 1.4 单回合防幻觉硬闸门与幂等去重
由纯函数 `applyDossierChanges({ gameState, dossierChanges, fateResult, story, compendiumLookup })` 执行 5 道门禁：
1. **下签禁获闸门**：若 `fateResult?.requiresRoll && fateResult.tier === 'failure'`，剥离所有 `addMartialArts`、`addNeigong`、`upgradeLayers(delta > 0)`、`addGears`、`addItems(qty > 0)`；仅允许 `consumeItems`（消耗/遗失），结果记入 `guardNotes`。
2. **单回合限额（Rate Limit）**：单回合至多新学 `1` 门武学（或为已有武学追加 `≤ 2` 招）、至多新学 `1` 门内功、至多获得 `2` 件器具与 `2` 种物品（单项 `qty ≤ 5`）、`upgradeLayers.delta` 强制钳位 `+1`（总 `layer` 钳位 `1~9`）。
3. **纯净命名与黑名单门禁**：所有 `name` / `move.name` / `summary` 清洗括号等级后缀 `BRACKET_LAYER_RE`（`/[（(]\s*第?\s*\d+\s*[层重阶]\s*[)）]/g`）；若命中 L0/L1 黑名单（修仙/系统/西幻/网游词），整条变更丢弃。
4. **招式槽位上限与空壳拦截**：每门武学 `real ≤ 4`、`feint/parry/rage ≤ 2`；若新学武学名命中典籍库且缺招式则自动从典籍库补全；若名录外自创武学且四槽全空，拒绝入账。
5. **幂等去重与存在性校验**：
   - 以 `id`（优先典籍库 `id`）或标准化中文名 `normalizeName(name)` 联合匹配；重复获得同门武学时合并去重新招式进 `moves`；重复获得同门内功保持幂等不跳层；`addItems` 同类自动累加 `qty`（`unique: true` 锁死为 `1`）；`consumeItems` / `upgradeLayers` / `setActiveNeigong` 必须命中已持有条目，且 `qty` 扣至 `0` 自动移除。

### 1.5 触发器固定授招/赠物扩展（`trigger.grantDossier`）
- `story.triggers[]` 支持可选字段 `grantDossier`（结构同 `dossierChanges`）。
- **生效条件**：`evaluateActiveTriggers` 命中且本轮 LLM 推演成功且 `fateResult?.tier !== 'failure'` 时，引擎将 `grantDossier` 作为确定性基线在 `applyDossierChanges` 中优先入账（若与 LLM 返回的 `dossierChanges` 重复则自动幂等去重）。
- `jiuyin_sandbox.json` 首批可配置：`temple_aid_beggar_sect` 附 `grantDossier`（赠 `竹叶青老酒` 或 `降龙十八掌` 起手招）、`snow_night_mingjiao` 附 `grantDossier`（赠 `火漆密信`）。

---

## 2. 精简典籍库设计（`jiuyinCompendium`）

### 2.1 文件落点与双端同构
- 服务端：`server/utils/jiuyinCompendium.js`
- 前端镜像：`client/src/utils/jiuyinCompendium.js`
- 强约束：零外部依赖纯 ES Module，两份文件由单测做 **SHA256 逐字节一致校验**，保证 `standaloneEngine` 与服务端完全对齐。

### 2.2 精选种子条目概览（参考 `jiuyinSeedArts.ts` / `jiuyinSeedNeigong.ts`）
| 分类 | 数量 | 精选清单（纯净古风名，绝无括号后缀） |
| :--- | :--- | :--- |
| **武学 `MARTIAL_SEED`** | 14 门 | 少林：`罗汉拳`、`达摩棍法`；武当：`太极拳`、`太极剑法`；丐帮：`降龙十八掌`、`打狗棒法`；君子堂：`雪斋剑法`；唐门：`迷魂镖`、`分光捉影刺`；明教：`圣火令秘诀`；江湖：`断魂刀法`；九阴外功：`大伏魔拳`、`摧心掌`、`九阴白骨爪`（每门含 2 实 + 1 虚 + 1 架 + 1 怒，招式摘要 ≤24字） |
| **内功 `NEIGONG_SEED`** | 8 门 | `九阴总纲`（九阴·太极）、`易筋锻骨篇`（九阴·阳刚）、`易筋经`（少林·阳刚）、`太极神功`（武当·太极）、`混天功`（丐帮·阳刚）、`寒玉冰心诀`（古墓/峨眉·阴柔）、`圣火神功`（明教·阳刚）、`青山吐纳诀`（江湖·太极） |
| **装备 `GEAR_SEED`** | 10 件 | 兵刃：`裁纸短刀`(15)、`百炼钢剑`(90)、`精钢长棍`(95)、`寒铁软剑`(220)、`玄铁分水刺`(320)、`青霜名刃`(550)；护甲：`青布短衫`(10)、`软猬轻甲`(120)；饰品：`旧墨玉佩`(10)、`素绢护腕`(35) |
| **耗材/书册/奇珍 `ITEM_SEED`** | 10 件 | 耗材：`金创伤药`、`九花玉露丸`、`竹叶青老酒`、`桂花糖糕`、`干粮`；书册：`坊间剑谱抄本`、`九阴残页手札`；奇珍：`玄铁残料`、`火漆密信`、`青铜令牌` |

### 2.3 Runtime 按需动态注入策略（绝不全文喂给 AI）
提供纯函数 `buildCompendiumContextBlock({ gameState, playerInput, matchedTriggers, storyId })`：
- 仅当 `storyId === 'jiuyin_sandbox'`（或 `story.enableDossier === true`）时激活。
- **第 1 段【主角当前行囊与已学摘要】**（必注）：紧凑列出已学武学名+已有招式名、当前主修与已学内功名+重数、已装备三槽、行囊物品 `名×数`（全空时输出 `当前尚未习得任何武学与内功，空手无装备`）。
- **第 2 段【当前机缘关联参考典籍】**（动态召回，总长控制在 **≤ 400 字**）：
  - 扫描 `currentLocation`、`playerInput`、在场 `activeNpcs` 名称/描述、`matchedTriggers` 关键词匹配门派/兵器标签（如命中 `武当/周小棠/剑` → 召回 `太极拳/太极剑法/太极神功`；命中 `金创/疗伤/峨眉` → 召回 `金创伤药/九花玉露丸/寒玉冰心诀`）；
  - 召回上限：武学 `≤ 4` 门（只列 `id | name | 代表招式`）、内功 `≤ 3` 门、装备/物品 `≤ 4` 件。
- **名录外自创边界**：Prompt 明确「优先选用参考典籍 ID；若因江湖奇遇需要名录外新功法/器具，可按明代写实武侠风自创条目并填齐结构，严禁修仙/网游/括号层数后缀」。

---

## 3. 正文去出戏隔离方案（零额外 LLM 调用）

### 3.1 Prompt 改写与 `combatEval` 隐藏推理槽
1. **更新 `jiuyin_sandbox.json` 第 5 条**：删除 `【实招/虚招/架招/怒招】` 与 `【阳刚/阴柔/太极】三元相性` 的显式外露要求，改为：「交手拆招需在返回 JSON 的 `combatEval` 隐藏槽内暗自推演起手、变招、架挡与刚柔劲路克制；**`storyText` 正文与 NPC 对白中严禁出现任何机制标签或属性相性术语**，只许以传统武侠动作白描呈现」。
2. **Director JSON Schema 新增 `combatEval`（可选，不入 `history`、不传给前端展示）**：
   ```json
   "combatEval": {
     "playerMoveType": "real|feint|parry|rage|none",
     "enemyMoveType": "real|feint|parry|rage|none",
     "attrMatch": "counter|countered|even|none",
     "note": "20字内拆招手记"
   }
   ```
   - 大模型把机制计算排泄在 `combatEval`，从而极大降低污染 `storyText` 的概率。

### 3.2 仅扫 `storyText` 的 `MECHANIC_LEAK_RE` 与无感净化
由纯函数 `sanitizeNarrativeText(storyText)` 仅对 `guardedDirector.storyText` 执行后处理（绝不修改 `playerInput`、`combatEval` 与 UI 数据）：
- **规则 1（括号机制标签全清）**：`/【\s*(?:实招|虚招|架招|怒招|阳刚|阴柔|太极)(?:[·\-\s]*(?:属性|相性|克制|加成))?\s*】/g` → `''`
- **规则 2（出招修饰短语剥离）**：`/(?:使出|施展|打出|切换|转为|祭出)(?:了)?(?:一记|一式|一招)?(?:实招|虚招|架招|怒招)(?=[「『“"\s]|$)/g` → 保留前缀动作词（如 `使出实招「云手推波」` → `使出「云手推波」`）
- **规则 3（的字机制定语清理）**：`/(?:的|之)?(?:实招|虚招|架招|怒招)(?=[「『“"：:\s，。！？])/g` → `''`；孤立 `(?<![一-龥])(实招|虚招|架招|怒招)(?![一-龥])` 中，仅在明显为招式分类前缀时清理（不误伤“实打实”等）。
- **规则 4（相性术语平滑替换，不误杀太极拳/掌风阳刚）**：
  - `/(阳刚|阴柔|太极)(?:属性|相性)(?:克制|加成|相生|相克)?/g` → 分别替换为 `刚猛劲力` / `阴柔劲力` / `圆转劲力`（完全不会命中 `太极拳`、`太极剑`、`掌风阳刚`、`性情阴柔`）。
- **规则 5（正文括号层数清理）**：`/[（(]\s*第?\s*\d+\s*[层重阶]\s*[)）]/g` → `''`
- 同步清理因去标签产生的连续空格与空括号，0 额外请求开销。

---

## 4. 前端三页签与轻量交互方案

### 4.1 组件拆分与 `StatusPanel.jsx` 瘦身
- 仅当 `enableDossier` 为真（即 `storyId === 'jiuyin_sandbox'` 或剧本声明 `enableDossier: true`）时，`StatusPanel.jsx` 渲染古卷书签式三页签导航（`.jy-dossier-tabs`）：`行迹` | `武学` | `行囊`。非九阴/非启用剧本保持原单页视图，100% 向后兼容。
- 为控制单文件 ≤ 350 行，`StatusPanel.jsx` 仅保留页签状态、`行迹` 视图（行迹与志向 + 根骨与修为）及右下角移动端 `WorldSituationPanel` 挂载，拆出两个子组件：
  - **`client/src/components/DossierMartialTab.jsx`**（≤ 240 行）：
    - **内功心法区**：空态文案「未习任何内功心法」；每门展示纯净内功名、`一重`~`九重` 火候角标、UI 专属 `阳/阴/太` 小印、主修标记；非主修项提供 `运转为主修` 按钮（调用 `onSwitchNeigong(id)`）。
    - **武学套路区**：空态文案「未习任何外功招式」；每门卡片含纯净名 + 火候角标 + 兵器标签；招式按四组徽章渲染：`[实]`（支持多招并列按钮）、`[虚]`、`[架]`、`[怒]`。点击任一招式按钮触发 `onQuickInsert({ kind: 'move', artName, moveName, weapon })`。
  - **`client/src/components/DossierGearTab.jsx`**（≤ 240 行）：
    - **佩带三槽**：`兵刃`、`护甲`、`饰品` 固定三格，已装备显示名、`+gearBonus` 与 `卸下` 按钮；空槽提示「空悬未佩」。
    - **行囊物件区**：分「随身器具（`bag.gears`）」与「丹药杂物（`bag.items`）」；器具点击 `佩带` 换装；`consumable` 与 `manual` 分别提供 `使用` / `研读` 按钮（触发 `onQuickInsert({ kind: 'item', item })`）；`curio` 展示数量与悬停简述。

### 4.2 轻量状态同步与点招拼接细节
- **主修内功切换与换装同步（零额外后端接口、零 LLM Token）**：
  - 在 `App.jsx` 内调用同构纯函数 `switchActiveNeigong(prevState, neigongId)` / `equipDossierGear(prevState, gearId)` / `unequipDossierSlot(prevState, slot)`，直接更新 `gameState` 并调用现有 `persistGameState(storyId, nextState)`（同时写入 `localStorage` 与 `POST /api/game/save`）。
  - 下一轮 `POST /api/game/action` 自动携带最新 `gameState` 到服务端，服务端通过 `sanitizePlayerDossier` 校验合法性后直接生效。
- **点招填入底部输入框拼接体验**：
  - `App.jsx` 为 `<input className="action-input" />` 绑定 `actionInputRef`：
    - 输入框为空时：武学点招填入 `施展「${artName}·${moveName}」`；内功运转填入 `运转「${neigongName}」调息`；消耗品填入 `取出「${itemName}」使用`；书册填入 `翻阅研读「${itemName}」`。
    - 输入框已有文本且未包含该名称时：智能追加 `，并使出「${artName}·${moveName}」`（若末尾已有逗号/句号则不重复加逗号），已包含则不重复追加。
    - 填入后自动 `actionInputRef.current?.focus()`，且移动端自动 `setIsMobileSidebarOpen(false)`，绝不自动替玩家提交。

---

## 5. 波次切片排期（Wave 1 ~ Wave 3）

> 严格遵循：每包 ≤ 3 文件、单文件新增/改写 ≤ 350 行、同 Wave 零文件冲突、每包附带可独立执行的验收命令。

| Wave | Slice ID | 依赖 | Allowed Files（精确范围） | Frozen Modules（禁动） | 共享契约 / 职责 | 建议模型 | 验收命令 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Wave 1** | **Slice 1A**<br>双端典籍库 | 无 | `server/utils/jiuyinCompendium.js`<br>`client/src/utils/jiuyinCompendium.js`<br>`server/test/compendium.test.js` | `server/index.js`<br>`client/src/App.jsx` | 导出 `MARTIAL_SEED`, `NEIGONG_SEED`, `GEAR_SEED`, `ITEM_SEED`, `findCompendiumEntry`, `buildCompendiumContextBlock`；双端 SHA256 一致 + L0/L1 黑名单零命中 | `flash` | `$env:NODE_ENV='test'; node --test server/test/compendium.test.js` |
| **Wave 1** | **Slice 1B**<br>双端账本引擎与净化 | 无 | `server/utils/dossierEngine.js`<br>`client/src/utils/dossierEngine.js`<br>`server/test/dossier.test.js` | `server/index.js`<br>`server/utils/chaosEngine.js` | 导出 `createEmptyPlayerDossier`, `sanitizePlayerDossier`, `applyDossierChanges`, `sanitizeNarrativeText`, `MECHANIC_LEAK_RE`, `switchActiveNeigong`, `equipDossierGear`, `unequipDossierSlot`（通过参数接收 `compendiumLookup` 解耦 1A） | `inherit` | `$env:NODE_ENV='test'; node --test server/test/dossier.test.js` |
| **Wave 1** | **Slice 1C**<br>武学与行囊 UI 子页签 | 无 | `client/src/components/DossierMartialTab.jsx`<br>`client/src/components/DossierGearTab.jsx`<br>`client/src/styles/jiuyinTheme.css` | `client/src/App.jsx`<br>`StatusPanel.jsx` | 锁定 Props：`DossierMartialTab({ martialArts, neigong, onSwitchNeigong, onQuickInsert })`、`DossierGearTab({ equipment, bag, onEquipGear, onUnequipSlot, onQuickInsert })`；补齐古卷/玄檀双主题三页签与徽章样式 | `flash` | `npm run lint --prefix client` |
| **Wave 2** | **Slice 2A**<br>状态对齐与剧本规则 | 1B | `server/utils/gameState.js`<br>`client/src/utils/gameState.js`<br>`server/stories/jiuyin_sandbox.json` | `server/index.js`<br>`chaosEngine.js` | `reconcileGameStateWithStory` 自动兜底补全 `playerDossier` 空骨架；`jiuyin_sandbox.json` 改写规则 5（机制内隐）+ 补充 2 条 `grantDossier` 示例 | `flash` | `$env:NODE_ENV='test'; node --test server/test/*.test.js` |
| **Wave 2** | **Slice 2B**<br>服务端主循环集成 | 1A, 1B, 2A | `server/index.js`<br>`server/test/llm.test.js`<br>`server/test/api.test.js` | `client/**`<br>`chaosEngine.js` | `/api/game/init` 注入空 `playerDossier`；`fetchLLMDirector` 按需注入典籍库 + `combatEval` + 去标签铁律；`/api/game/action` 串联 `grantDossier`、`applyDossierChanges`、`sanitizeNarrativeText` | `inherit` | `$env:NODE_ENV='test'; node --test server/test/*.test.js` |
| **Wave 2** | **Slice 2C**<br>离线引擎对齐 | 1A, 1B, 2A | `client/src/services/standaloneEngine.js`<br>`client/src/services/standaloneEngine.test.js` | `server/**`<br>`client/src/App.jsx` | 对齐 `initGameState`、`fetchLLMDirector`、`executeAction`（含同构 SHA256 校验 `jiuyinCompendium` 与 `dossierEngine`） | `inherit` | `npx --prefix client vitest run src/services/standaloneEngine.test.js` |
| **Wave 3** | **Slice 3A**<br>左栏总装与点招交互 | 1B, 1C, 2C | `client/src/components/StatusPanel.jsx`<br>`client/src/App.jsx`<br>`client/src/components/StatusPanel.test.jsx` | `server/**`<br>`WorldSituationPanel.jsx` | `StatusPanel` 接入三页签切换（`enableDossier` 门控）；`App.jsx` 注入 `onSwitchNeigong`、`onEquipGear`、`onUnequipSlot`、`onQuickInsert` 与 `actionInputRef` 智能拼接 | `inherit` | `npx --prefix client vitest run src/components/StatusPanel.test.jsx src/services/standaloneEngine.test.js` |
| **Wave 3** | **Slice 3B**<br>收口全检与台账登记 | 3A | `docs/engineering/CODE_REGISTRY.md`<br>`docs/engineering/CURRENT_SPRINT.md`<br>`TODO.md` | 全部源码与测试 | 登记新增 6 个源码文件，跑通全部前端构建与 `--strict` 范围校验 | `flash` | `npm run build --prefix client` & `node scripts/check-scope.mjs --strict` |

---

## 6. 待拍板歧义清单（≤ 5 条）

> 以下 5 项设计抉择均已附上推荐方案，请在启动 Wave 1 开发前一次性确认：

1. **点按「丹药/干粮」消耗品的交互方式**  
   - **A（推荐）**：点击「使用」后将动作短句（如 `取出「金创伤药」运功敷治内伤`）填入底部输入框并聚焦，交由 Director 统一演义剧情、判断局势并扣减数量（`consumeItems`）。  
   - **B**：点击后前端直接静默扣减数量并回血，不走回合叙事。  
   - *推荐原因*：符合跑团叙事自由度（危急交战中掏药可能被打断或触发奇遇），且防刷属性。

2. **武学与内功「火候重数（`一重`~`九重`）」的提升方式**  
   - **A（推荐）**：仅通过游戏内修炼/点拨/破境剧情由 Director 触发 `upgradeLayers`（单回合硬上限 `+1`）稳步晋升，UI 不设「消耗心得点击+1级」按钮。  
   - **B**：在左侧「武学」页签中直接提供消耗 `comprehension` 一键升重按钮。  
   - *推荐原因*：保持纯正文字跑团沉浸感，避免滑向数值网游。

3. **非《九阴残卷》剧本的左侧栏兼容策略**  
   - **A（推荐）**：仅 `storyId === 'jiuyin_sandbox'`（或剧本配置 `enableDossier: true`）开启「行迹 / 武学 / 行囊」三页签；赛博/废土/旧武侠剧本保持原单页展示，不注入九阴典籍库。  
   - **B**：所有剧本统一强行开启三页签。  
   - *推荐原因*：避免赛博/废土剧本出现空“武学/内功”页签造成强烈违和，且零回归风险。

4. **更换装备对 `playerAttributes.gear`（兵刃数值）的联动方式**  
   - **A（推荐）**：差值联动（计算新旧装备 `gearBonus` 差额叠加到 `playerAttributes.gear`，若新兵刃阶位更高则同步抬高 `gear` 上限），保留范铁山打铁淬炼攒下的额外锋锐值。  
   - **B**：完全覆盖（换装时直接令 `gear = equipBonus`）。  
   - *推荐原因*：既体现换得神兵的立竿见影效果，又不吞掉先前打磨淬炼的累积进度。

5. **点招快捷填入与底部「行事分寸（稳妥 / 寻常 / 搏命）」的联动**  
   - **A（推荐）**：点招只负责拼接招式句式到输入框，保持玩家当前选中的分寸档位不变。  
   - **B**：点「怒招」自动切为「搏命」，点「架招」自动切为「稳妥」。  
   - *推荐原因*：玩家可能想“稳妥地使出怒招收尾”，由玩家通过按钮或 `Alt+1/2/3` 自主把控风险更稳妥可控。
