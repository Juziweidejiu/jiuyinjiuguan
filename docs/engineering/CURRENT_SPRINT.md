# CURRENT_SPRINT.md — 当前迭代接力棒（硬限 ≤ 100 行）

> 当前状态：**FEAT-003（本地 TTS 旁白+对白双声线自动配音）已完成全量落地，并经全新独立红队 QA 验收 PASS。**

## 1. 本轮已完成并验收（FEAT-003 — 2026-12-06 QA PASS）
- 规格文档：[FEAT-003_TTS_SPEC.md](./FEAT-003_TTS_SPEC.md)
- **Wave 1**：`server/utils/ttsProxy.js` + `server/index.js`（`/api/tts/status`、`/api/tts/speak`）+ `server/test/tts.test.js`；`client/src/utils/storage.js`（`ttsConfig` 归一化与同步）+ `client/src/utils/ttsSegmenter.js` + `client/src/utils/ttsSegmenter.test.js`
- **Wave 2**：`client/src/utils/ttsPlayer.js` + `client/src/utils/ttsPlayer.test.js`；`client/src/components/TtsSettingsTab.jsx` + `client/src/components/SettingsModal.jsx`
- **Wave 3**：`client/src/App.jsx` + `client/src/styles/jiuyinTheme.css` + [CODE_REGISTRY.md](./CODE_REGISTRY.md)

## 2. QA 独立红队全量门禁实测结果（2026-12-06）
- `$env:NODE_ENV='test'; node --test server/test/*.test.js`：**78/78 passed**（0 fail, 0 skipped）
- `npm run lint --prefix client`：**0 errors**（4 pre-existing warnings，零新增告警）
- `npx --prefix client vitest run src/utils/ttsSegmenter.test.js src/utils/ttsPlayer.test.js src/components/ActionChoicesPanel.test.jsx src/components/StatusPanel.test.jsx src/components/WorldSituationPanel.test.jsx src/services/standaloneEngine.test.js`：**58/58 passed**（6/6 test files）
- `$env:NODE_ENV=''; npm run build --prefix client`：**passed**（`vite build` 183ms）
- `node scripts/check-scope.mjs --strict`：**passed**（范围与 `CODE_REGISTRY.md` 同步核对通过）
- 源码零篡改自证：`git diff --name-only server client scripts` 执行前后无任何 QA 改动。

## 3. 上一轮归档基线（FEAT-002，2026-12-06 QA PASS）
- 服务端 `73/73 passed` · 前端 `oxlint` 0 errors · `vitest` 42/42 passed · 构建与范围检查均通过。

## 4. 交接备注
- `server/saves/` 线上存档目录、`chaosEngine.js`、`dossierEngine.js`、`server/stories/*.json`、`.env` 均零变动；严禁使用 `window.speechSynthesis`。
- 低优先 P2 观察（非阻断）：`ttsProxy.js` `opus` 兜底 MIME 可显式区分 `audio/ogg; codecs=opus`；`TtsSettingsTab.jsx` 探测代理状态可与 `ttsPlayer.js` 对齐增加 `405/501` 回落直连。
