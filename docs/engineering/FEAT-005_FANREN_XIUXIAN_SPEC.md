# FEAT-005：《问道凡尘》凡人流修仙沙盒剧本开发规格与排期

## 1. 目标与边界
- 新增独立原创修仙沙盒剧本 `server/stories/fanren_xiuxian.json`（`id: "fanren_xiuxian"`，`genre: "xianxia"`，`enableDossier: true`），完整复用 L-TRPG 沙盒引擎。
- **零回归红线**：严禁改动 `server/stories/jiuyin_sandbox.json` 与 `server/stories/jiuyin_mortal.json`；武侠剧本黑名单、神谕池与 UI 文案保持 100% 不变。

## 2. 核心设计契约
1. **中上资质 + 慢热开局**：《青松坊市·长租小院》（已预付整年租金，无催命期限），开局 3 选 1 特色灵根（木火双灵根/金水双灵根/金土水三灵根），前期 15~30 回合主打安心打坐、炼丹画符、安全委托、早市淘货与三年小拍卖会。
2. **9 项核心属性**：`hp`（气血）、`injury`（丹毒/道伤）、`neili`（法力修为）、`comprehension`（神识）、`silver`（灵石）、`lifespan`（寿元，炼气110/筑基220/结丹500）、`reputation`（道号声望）、`karma`（煞气）、`notoriety`（追杀风声）。
3. **88 项预设百宝词典**（双端同构 `fanrenCompendium.js`）：18 门功法术法 + 24 件 4 阶法器/符宝/法宝 + 16 种符箓 + 16 种丹药 + 14 种阵盘与灵材奇物 + 五大势力（青霜谷/赤焰门/百药堂/玄阴宗/散修盟鬼市）+ 单宗门锁。
4. **14 位预设 NPC + 20 个核心触发器**：全朴实古典姓氏（禁顾/陆/裴/墨/楚/季/洛/慕容/南宫/沈），覆盖开局择路(3) + 前期慢热百艺委托(7) + 拜宗破境禁地(6) + 夺宝抹印/敛息钓鱼/叛宗追杀/魔道南侵(4)。
5. **题材黑名单隔离**：
   - 武侠线（默认）：继续沿用原 `L0_L1_BLACKLIST_RE`（严禁修仙词 + 系统词 + 油腻词）。
   - 修仙线（`storyId === 'fanren_xiuxian'` 或 `genre === 'xianxia'`）：启用 `XIANXIA_BLACKLIST_RE`，**放行古典修仙词**，继续严禁系统面板/签到/抽卡/经验值/西幻词/油腻套话。

## 3. 四波次切片排期（Scope Lock）
| Wave | 职责 | Allowed Files | 验收门禁 |
| :--- | :--- | :--- | :--- |
| **Wave 1** | 修仙剧本 + 双端 88 项百宝词典 + 离线同步 | `server/stories/fanren_xiuxian.json`, `server/utils/fanrenCompendium.js`, `client/src/utils/fanrenCompendium.js`, `client/src/data/defaultStories.js`, `server/test/story.test.js`, `server/test/fanrenCompendium.test.js` | `node --test server/test/story.test.js server/test/fanrenCompendium.test.js` + 双端 SHA256 一致 |
| **Wave 2** | 双端引擎修仙适配（神谕池/动词/黑名单隔离/品阶/Codex/坊市锁） | `server/utils/chaosEngine.js`, `client/src/utils/chaosEngine.js`, `server/utils/dossierEngine.js`, `client/src/utils/dossierEngine.js`, `server/utils/codexOverlay.js`, `server/utils/gameState.js`, `client/src/utils/gameState.js`, `server/test/chaos.test.js`, `server/test/dossier.test.js`, `server/test/codex.test.js` | `node --test server/test/chaos.test.js server/test/dossier.test.js server/test/codex.test.js` + 3 对同构 SHA256 一致 |
| **Wave 3** | 服务端 & 纯前端离线引擎接入 | `server/index.js`, `client/src/services/standaloneEngine.js`, `server/test/api.test.js`, `client/src/services/standaloneEngine.test.js` | `node --test server/test/api.test.js` + `vitest run src/services/standaloneEngine.test.js` |
| **Wave 4** | 前端修仙语境 UI + 红队 QA + 部署上线 | `client/src/components/StatusPanel.jsx`, `client/src/components/DossierGearTab.jsx`, `client/src/components/WorldSituationPanel.jsx`, `client/src/components/StatusPanel.test.jsx`, `client/src/components/WorldSituationPanel.test.jsx`, `docs/engineering/CODE_REGISTRY.md`, `TODO.md`, `docs/engineering/CURRENT_SPRINT.md` | 全量服务端单测 + `oxlint` + `vitest` + `vite build` + `check-scope.mjs --strict` + 远端 Docker 冒烟 |
