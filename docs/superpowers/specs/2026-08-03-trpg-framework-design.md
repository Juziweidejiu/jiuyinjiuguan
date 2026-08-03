# 大模型驱动的文字 RPG 框架设计文档 (L-TRPG Engine)

本文档定义了“大模型驱动的文字 RPG 框架”的设计规格，确立了系统的核心架构、数据协议、导演（Director）机制及界面交互流。

---

## 1. 概述与核心功能
本框架是一个轻量、高扩展性的大模型文字 RPG 引擎，支持多种题材故事（如科幻、修仙、侦探）的一键切换。其主要特点是：
1. **混合剧本驱动**：主线剧情由结构化的 JSON 文件定义，保障核心叙事方向不偏离。
2. **LLM 导演机制**：大模型充当“演出执行/导演”角色，在玩家输入即兴行动时，动态推演情节、生成新 NPC，并驱动角色属性与 NPC 关系网的即时更新。
3. **可定制属性系统**：支持故事剧本完全自定义属性（如生命值、理智度、内力值），以及自定义 NPC 关系和状态。
4. **轻量前后端架构**：使用 Vite React 提供高级暗色系氛围 UI，Node.js Express 负责本地剧本及存档的持久化，并代理 LLM API 请求。

---

## 2. 核心架构与数据流

系统采用前后端分离架构，本地运行时使用一键命令同时启动前端和后端。

```mermaid
graph TD
    A[Vite React 前端] -->|1. 玩家操作 / 自由文本 / 切换剧本| B[Node.js Express 后端]
    B -->|2. 读取本地 JSON 剧本| C[(本地 stories 目录)]
    B -->|3. 拼装 Prompt | D[LLM API / OpenAI / DeepSeek]
    D -->|4. 返回结构化 JSON 演出决策| B
    B -->|5. 更新运行时状态 GameState| E[(本地 saves 存档目录)]
    B -->|6. 返回更新后的数据和剧情| A
```

### 2.1 故事剧本配置 (JSON Schema)
每个故事被定义为一个独立的 JSON 文件，存放于 `server/stories/` 下。示例 `cyberpunk.json`：
```json
{
  "id": "cyberpunk",
  "title": "赛博朋克：霓虹深处",
  "description": "你在不夜城的下层街区，展开一场关于生存与义体改造的私家侦探探险。",
  "globalAttributes": [
    {"key": "sanity", "name": "理智", "type": "number", "default": 100, "min": 0, "max": 100},
    {"key": "implants", "name": "义体负荷", "type": "number", "default": 10, "min": 0, "max": 100}
  ],
  "npcTemplates": [
    {
      "id": "npc-k",
      "name": "老K",
      "description": "黑市义体医生",
      "attributes": {
        "relation": {"name": "好感度", "default": 60, "min": 0, "max": 100},
        "is_alive": {"name": "存活状态", "default": true}
      }
    }
  ],
  "startNode": {
    "text": "老K递给你一个未知芯片，低声说：'这里有件关乎你命门的好差事，敢接吗？'",
    "choices": [
      {"text": "插进脑机接口", "nextNodeId": "accept"},
      {"text": "警惕地推开芯片", "nextNodeId": "reject"}
    ]
  },
  "storyNodes": {
    "accept": {
      "text": "芯片载入的瞬间，过载警报响起。老K咧嘴笑了：'很好，荒坂派了莉莉丝来追回它，我们得快跑！'",
      "effects": {
        "player": {"implants": 15, "sanity": -10}
      }
    },
    "reject": {
      "text": "你拒绝了。老K叹了口气收起芯片，但此时门外突然传来了脚步声...",
      "effects": {
        "player": {"sanity": -5}
      }
    }
  }
}
```

### 2.2 游戏存档状态 (GameState)
游戏运行时的实时状态，支持被持久化存储为 `saves/<storyId>.json`。
```json
{
  "storyId": "cyberpunk",
  "currentNodeId": "accept",
  "playerAttributes": {
    "sanity": 90,
    "implants": 25
  },
  "npcs": {
    "npc-k": {
      "name": "老K",
      "description": "黑市义体医生",
      "status": {
        "relation": 60,
        "is_alive": true
      }
    },
    "npc-temp-1": {
      "name": "刺客莉莉丝",
      "description": "LLM 导演动态创造的人物",
      "status": {
        "relation": 20,
        "is_alive": true
      }
    }
  },
  "history": [
    {"role": "system", "content": "老K递给你一个未知芯片..."},
    {"role": "player", "content": "插进脑机接口"},
    {"role": "director", "content": "芯片载入的瞬间，过载警报响起。"}
  ]
}
```

---

## 3. 大模型导演 (Director) 运行机制

### 3.1 Prompt 构造设计
当玩家输入即兴文本（如：“拔出老K桌上的激光枪，向门外盲射两枪”）时，后端将向 LLM 发起推演请求。Prompt 拼接模板如下：

```
# 角色
你是一个桌面文字 RPG 游戏的导演 (Game Director)。你必须根据现有的游戏世界观、当前剧情、玩家状态和玩家输入的【即兴行动】，合理且戏剧化地推演下一段剧情，并更新玩家的属性和环境人物状态。

# 游戏世界观与背景
{{storyDescription}}

# 玩家当前属性
{{playerAttributesJson}}

# 登场人物状态
{{npcsJson}}

# 历史对话记录
{{historyJson}}

# 玩家最新即兴行动
玩家说/做：“{{playerInput}}”

# 导演指南与约束条件
1. 剧情推演必须承接上文，符合世界观。
2. 你可以动态创造新人物，若创造，请在返回的 newNpc 字段中定义。
3. 请合理扣除或增加玩家的属性。如果玩家做了高风险行为，应该扣减健康或理智，并给出说明。
4. 如果玩家的行为改变了 NPC 关系（比如老K的好感度上升），请在 attributeChanges 中体现。
5. 必须返回标准的 JSON 格式，不要包含任何 markdown 标记（如 ```json）。

# 返回 JSON 格式规范
{
  "storyText": "导演生成的后续剧情演变文字，包含对玩家行动的结果判定与周围反应。",
  "attributeChanges": {
    "player": {
      "sanity": -5,
      "implants": 10
    },
    "npc-k": {
      "relation": 5
    }
  },
  "newNpc": {
    "id": "unique-npc-id",
    "name": "NPC 名字",
    "description": "对新人物的简短描述",
    "status": {
      "relation": 50,
      "is_alive": true
    }
  },
  "nextSuggestedChoices": [
    "选项建议 1",
    "选项建议 2",
    "选项建议 3"
  ]
}
```

### 3.2 响应处理与 Fallback 机制
为了防止大模型输出非标准 JSON 导致前端崩溃：
- **JSON 提取**：后端使用正则表达式提取 `{ ... }` 块并进行 `JSON.parse`。
- **降级处理 (Fallback)**：如果解析完全失败，或者超时：
  - 后端生成默认回复：“（你突然感到一阵精神恍惚，但一切似乎还在掌控之中）”。
  - 属性不发生改变，提供预设的 3 个安全选项继续游戏。

---

## 4. UI 界面布局与交互设计

交互界面采用暗色极简风格，使用 CSS Flex 布局，保证在不同尺寸屏幕上的自适应。

### 4.1 主游戏界面布局
*   **左侧：属性与状态监控面板 (Status Panel)**
    *   **玩家属性列表**：根据当前剧本配置（`globalAttributes`）动态生成，使用 HTML 进度条组件（`<div class="progress-bar">`）展示。
    *   **NPC 列表**：显示老K及其他动态 NPC。如果 NPC 状态有重大变化（如死亡），呈现灰色划线。带有“导演动态创造”徽章以作标识。
*   **中部：剧情渲染台 (Console)**
    *   **滚动剧情区**：使用不同颜色和图标区分“系统叙述”、“玩家选择”和“导演动作”。
    *   **输入及选项区**：
        *   **快捷预设按钮**：当处于特定剧情节点时，横向排列展示预设选择按钮。
        *   **即兴行动文本框**：供玩家键入任意探索动作，回车或点击“行动”提交大模型导演推演。
*   **右上角：设置与切换入口**
    *   **“切换故事”**：展示故事选择抽屉，展示已加载故事的卡片并支持一键重置当前故事进度。
    *   **“LLM 设置”**：弹窗式面板，支持输入 API Key, Base URL, Model 名，并保存在浏览器的 localStorage 中。

---

## 5. 错误处理与边界测试用例

为保障系统稳定运行，需要覆盖以下边界场景：
1. **模型配置不完整**：在玩家尚未配置 API Key 时，点击“行动”按钮应弹出友好提示：“请先前往右上角设置 LLM 密钥”。
2. **大模型回复内容截断/错乱**：后端对大模型返回的属性加减项进行安全边界检查，确保数值不会超出 JSON schema 里设定的 `min` 和 `max` 边界。
3. **剧本读取失败**：如果 `server/stories/` 下的 JSON 文件损坏，后端在载入时自动过滤并提示错误，加载默认故事。
