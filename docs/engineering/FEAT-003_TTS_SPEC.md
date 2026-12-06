# FEAT-003：本地 TTS 旁白+对白双声线自动配音 — 技术规格与研发切片

> 状态：设计定稿（待用户拍板歧义后进入 Wave 1 开发）
> 关联文档：[TODO.md](../../TODO.md) | [CURRENT_SPRINT.md](./CURRENT_SPRINT.md) | [CODE_REGISTRY.md](./CODE_REGISTRY.md)

---

## 1. 核心目标与明确非目标（Out of Scope）

### 核心目标
1. **双模式路由**：在线服务端模式通过 Express 代理 `/api/tts/status` 与 `/api/tts/speak` 转发音频流（避免浏览器 HTTPS 混用与跨域问题）；无后端可达时（`standaloneEngine` 单机模式）或显式切换直连时，由浏览器直连本地/隧道 TTS 服务。
2. **多协议支持**：内置 `openai`（兼容 Kokoro-FastAPI / CosyVoice OpenAI 壳）、`gpt-sovits`（v2 `/tts`）、`fish-speech`（`/v1/tts`）三种下拉预设。
3. **双声线自动切分与队列预加载**：剥离叙事 Markdown 与符号装饰后，按中文配对引号（`“……”`、`「……」`、`『……』`）切分为 `narrator`（旁白）与 `dialogue`（对白）片段，分别使用对应音色；采用“首句立播 + 后续片段并发预加载”队列降低首字等待。
4. **交互闭环与防膨胀**：玩家提交行动瞬间同步解锁音频播放权；新回合/重推/切剧本/点停止时以 `AbortController` 取消在途请求并停播；所有新增逻辑独立模块化，保证 `SettingsModal.jsx`（931 行）与 `App.jsx`（2169 行）仅作薄挂接。

### 明确非目标（Out of Scope）
- **严禁降级 `window.speechSynthesis`**：TTS 未启用、服务离线或 6~8s 短超时时，自动播音安静跳过（仅手动点击朗读时提示），绝不回退浏览器机械合成音，绝不阻塞游戏主流程。
- 不在本期引入浏览器端 WebAudio 变声器/混响或本地模型下载管理。
- 不修改 `server/stories/*.json` 文案，不改造现有 `comfy-tunnel.ps1`（用户可按需补充 `-R` 端口转发，本文档仅作配置说明）。

---

## 2. `ttsConfig` 配置数据结构（`client/src/utils/storage.js`）

在 `STORAGE_KEY`（`trpg_llm_config`）中新增 `ttsConfig` 字段，并由 `getStoredLLMConfig` / `saveLLMConfig` / `fetchAndSyncConfig` 读写与局域网同步：

```js
export const TTS_PROVIDER_DEFAULTS = {
  openai: { label: 'OpenAI 兼容 (Kokoro / CosyVoice)', defaultUrl: 'http://127.0.0.1:8880', defaultModel: 'kokoro', defaultFormat: 'mp3' },
  'gpt-sovits': { label: 'GPT-SoVITS v2 (/tts)', defaultUrl: 'http://127.0.0.1:9880', defaultModel: '', defaultFormat: 'wav' },
  'fish-speech': { label: 'Fish-Speech (/v1/tts)', defaultUrl: 'http://127.0.0.1:8080', defaultModel: '', defaultFormat: 'mp3' }
};

export const DEFAULT_TTS_CONFIG = {
  enabled: false,              // 配音总开关（导航栏快捷开关绑定此项）
  autoPlay: true,              // enabled=true 时，新导演回合到来自动播音
  provider: 'openai',          // 'openai' | 'gpt-sovits' | 'fish-speech'
  url: 'http://127.0.0.1:8880',// 本地/隧道/远程 TTS 根地址
  directMode: 'auto',          // 'auto' | 'proxy' | 'direct'（auto: 优先 /api/tts/*，不可达回落直连）
  apiKey: '',                  // 可选 Bearer Key（OpenAI 兼容 / Fish-Speech）
  model: 'kokoro',             // OpenAI 协议 model 字段（如 kokoro / tts-1）
  narratorVoice: 'zf_xiaoxiao',// 旁白音色标识（OpenAI voice / GPT-SoVITS ref_audio_path / Fish reference_id）
  dialogueVoice: '',           // 对白音色标识（留空则自动回落 narratorVoice）
  gptSovitsPromptText: '',     // GPT-SoVITS 旁白参考音频文本（可选）
  gptSovitsDialoguePromptText: '', // GPT-SoVITS 对白参考音频文本（可选）
  gptSovitsPromptLang: 'zh',   // GPT-SoVITS text_lang / prompt_lang
  speed: 1.0,                  // 语速 [0.7, 1.5]
  format: 'mp3',               // 'mp3' | 'wav' | 'opus'
  timeoutMs: 8000              // 单句请求超时（clamp 3000~15000，默认 8000ms）
};
```

**同步规则（`fetchAndSyncConfig`）**：与 `comfyConfig` 一致，若服务端存在 `config.ttsConfig` 且本地为占位地址（`127.0.0.1` 或 `.trycloudflare.com`）而服务端下发了新的 `https://` 隧道地址，则同步更新 `ttsConfig.url`；`saveLLMConfig` 时归一化 `speed`、`timeoutMs` 与合法 `provider`/`directMode`。

---

## 3. 服务端代理 API 契约（`server/utils/ttsProxy.js` + `server/index.js`）

### 3.1 `GET /api/tts/status`
- **Query**：`?url=<encodedBaseUrl>&provider=<openai|gpt-sovits|fish-speech>`（可选 header `x-tts-api-key` 避免 URL 泄露密钥）
- **逻辑**：校验 `url` 为合法 `http:` / `https:` 地址，4s 超时探测对应服务存活状态：
  - `openai`：请求 `GET {base}/v1/models`（若 404 再试 `GET {base}/health`）；如存在 `GET {base}/v1/audio/voices` 则顺带抓取可用音色名列表 `voices`（限前 60 项）。
  - `gpt-sovits`：请求 `GET {base}/`（GPT-SoVITS v2 无固定 `/health`，能完成 HTTP 握手非 `ECONNREFUSED`/超时即判定 `connected: true`）。
  - `fish-speech`：请求 `GET {base}/v1/health`（回落 `GET {base}/`）。
- **Response 200**：`{ connected: boolean, provider, url: base, voices: string[], error?: string }`（非法 `url` 或不支持的 `provider` 返回 `400 { connected: false, error }`）。

### 3.2 `POST /api/tts/speak`
- **Request JSON**：
  ```json
  {
    "text": "黑衣人冷哼一声。",
    "voice": "zf_xiaoxiao",
    "provider": "openai",
    "url": "http://127.0.0.1:8880",
    "apiKey": "",
    "model": "kokoro",
    "speed": 1.0,
    "format": "mp3",
    "promptText": "",
    "promptLang": "zh",
    "timeoutMs": 8000
  }
  ```
- **校验与取消**：
  - `text` trim 后非空、`url` 为合法 `http/https`、`provider` 在白名单内，否则 `400`。
  - 使用 `AbortController`，合并 `AbortSignal.timeout(clamp(timeoutMs, 3000, 15000))` 与 `req.on('close', ...)` 断流取消上游请求。
- **Response**：
  - 成功：状态码 `200`，透传 `Content-Type`（兜底 `audio/mpeg` 或 `audio/wav`）与音频二进制 `Buffer`。
  - 上游超时：`504 { error: 'TTS request timed out' }`；上游非 2xx：`502 { error: 'TTS upstream failed (status): ...' }`。

### 3.3 多协议请求映射表（`buildTtsUpstreamSpec(params)`）

| `provider` | 上游路径 | Headers | Request JSON Body |
| :--- | :--- | :--- | :--- |
| `openai` | `POST {base}/v1/audio/speech` | `Content-Type: application/json`；有 `apiKey` 加 `Authorization: Bearer ...` | `{ model: model \|\| 'kokoro', input: text, voice: voice \|\| 'alloy', response_format: format \|\| 'mp3', speed }` |
| `gpt-sovits` | `POST {base}/tts` | `Content-Type: application/json` | `{ text, text_lang: promptLang \|\| 'zh', ref_audio_path: voice, prompt_lang: promptLang \|\| 'zh', prompt_text: promptText \|\| '', speed_factor: speed, media_type: format \|\| 'wav', streaming_mode: false }` |
| `fish-speech` | `POST {base}/v1/tts` | `Content-Type: application/json`；有 `apiKey` 加 `Authorization: Bearer ...` | `{ text, reference_id: voice \|\| undefined, format: format \|\| 'mp3', normalize: true }` |

---

## 4. 前端核心模块接口签名与边界规则

### 4.1 双声线切分器 `client/src/utils/ttsSegmenter.js`
- **导出**：
  - `cleanNarrativeForTts(rawText: string): string`
  - `segmentNarrativeToVoiceChunks(rawText: string, options?: { minMergeLength?: number, maxChunkLength?: number }): Array<{ index: number, role: 'narrator' | 'dialogue', text: string }>`
- **清洗规则**：
  - 剥离 `**bold**` / `*italic*` / `` `code` `` / `# 标题` / `> 引用` / `---` 分割线 / 列表符号 `- `、`1. `；过滤常见前缀装饰图标（`👉 `、`⚡ `）；压缩连续空行为 `\n` 并 trim。
- **切分与防顿挫边界规则**：
  1. 按单行内配对中文引号切分：`“...”`、`「...」`、`『...』`（正则 `/([“「『][^”」』\n]+[”」』])/g`）。
  2. 引号片段剥除首尾引号字符后标记 `role: 'dialogue'`；其余文本标记 `role: 'narrator'`。
  3. 丢弃空串及仅含标点符号的片段（如 `“”`、`，`、`。`、`……`）。
  4. **同角色过短合并（防串音红线）**：若片段长度 `< minMergeLength`（默认 `8`），仅与**相邻同角色**片段合并，**绝不跨越 `narrator` ↔ `dialogue` 边界**（如 2 字对白“住手！”保持独立 `dialogue` 片段）。
  5. **超长温和切分**：单片段 `> maxChunkLength`（默认 `160`）时，按句末标点 `。！？；\n` 拆分为同角色多段，确保首句请求轻量快速。
  6. 返回前统一赋连续 `index: 0, 1, 2, ...`。

### 4.2 音频队列播放器 `client/src/utils/ttsPlayer.js`
- **导出**：
  - `buildDirectTtsRequest(ttsConfig, chunk)`（供直连模式构造直连 `fetch` 参数，与后端协议映射表一致）
  - `createTtsPlayer(deps?)`（支持注入 `fetchImpl`、`AudioImpl`、`createObjectURL`、`revokeObjectURL` 便于无头单测）
  - `ttsPlayer`（默认单例）
- **方法与状态机**：
  - `unlock(): void`：在用户手势回调内同步调用，触发极轻静音 `AudioContext` resume / 预热，避免浏览器 Autoplay Policy 拦截异步返回的音频。
  - `playText({ text, messageKey, ttsConfig, isManual = false, onStateChange }): Promise<{ started: boolean, reason?: string }>`：
    1. 进入即调用 `stop()`，确保上一条队列与在途 `fetch` 立即中止。
    2. `!isManual && (!ttsConfig?.enabled || !ttsConfig?.autoPlay)` -> 直接返回 `{ started: false, reason: 'disabled' }`。
    3. 切分 `chunks = segmentNarrativeToVoiceChunks(text)`；若空 -> `{ started: false, reason: 'empty' }`。
    4. 新建 `AbortController` 与递增 `sessionId`；状态推进 `'loading'` -> `'playing'` -> `'idle'`（或手动失败 `'error'`）。
    5. **并发预加载队列（`CONCURRENCY = 2`）**：优先发出 `chunk[0]` 并立即播放；同时预加载 `chunk[1]`、`chunk[2]` 的音频 `Blob`（`URL.createObjectURL`），按序播放并在 `onended` / `stop()` 时即时 `URL.revokeObjectURL` 释放内存。
    6. **路由降级（仅限代理 ↔ 直连，绝不降级 `speechSynthesis`）**：
       - `directMode === 'proxy'`：仅走 `POST /api/tts/speak`。
       - `directMode === 'direct'`：直接按 `buildDirectTtsRequest` 请求 `ttsConfig.url`。
       - `directMode === 'auto'`：优先 `POST /api/tts/speak`；若遇到网络错误或 404（离线/standalone 环境无后端），自动切为 `direct` 直连请求。
    7. **静默容错**：`isManual === false` 时遇到超时/离线，静默跳过或结束本轮归 `'idle'`；`isManual === true` 时抛出摘要错误通知气泡展示非阻断提示。
  - `stop(): void`：中止 `AbortController`，暂停并清空当前 `Audio`，释放所有缓存 `ObjectURL`，状态重置 `'idle'`。
  - `getState(): { status, messageKey, activeChunkIndex, totalChunks, error }`

---

## 5. 前端生命周期与薄挂接清单

- **`SettingsModal.jsx` + `TtsSettingsTab.jsx`**：`SettingsModal.jsx` 仅增加第 4 个 Tab `🎙️ 语音配音` 与 `ttsConfig` state 透传 `<TtsSettingsTab>`，并接受可选 `onPreviewTts(draftTtsConfig)` prop 触发双声线试听。
- **`App.jsx` 生命周期挂接**：
  1. `executeAction` 入口**最顶部同步位置**（任何 `await` 之前）：调用 `ttsPlayer.unlock()` 与 `ttsPlayer.stop()`。
  2. `handleRegenerateLastTurn`、`handleConfirmEditAndRerun`、`initGame`、`loadGameProgress` 与卸载 `useEffect` cleanup：调用 `ttsPlayer.stop()`。
  3. `executeAction` 收到新 `director` 回复并更新 `gameState` 后：若 `currentTts.enabled && currentTts.autoPlay`，调用 `ttsPlayer.playText({ text: lastMsg.content, messageKey, ttsConfig: currentTts, isManual: false, onStateChange: setTtsPlayState })`。
  4. **顶部导航栏（`.top-navbar-right`）**：新增紧凑快捷按钮（`🔊 配音开` / `🔇 静音`），一键切换 `ttsConfig.enabled` 并持久化；关闭时立即 `ttsPlayer.stop()`。
  5. **消息气泡头部（`.bubble-header-actions`）**：所有 `isDirectorOrOpening` 消息显示「🔊 朗读」或「⏹ 停止」按钮（loading/playing 时显示停止）；手动点击失败时在该气泡内显示非阻断短提示。

---

## 6. Wave 切片排期（`role-dev` 任务蓝图）

> 粒度红线：每片 ≤ 3 个文件，单文件新增/重写 ≤ 350 行；Wave 1 各片零冲突可并行，Wave 2 各片零冲突可并行，Wave 3 统一集成与台账收口。

### Wave 1（并行基础包：服务端代理 + 配置与文本切分）

| Slice ID | 依赖 | Allowed Files（精确） | Frozen Modules | 共享契约 | 验收标准（AC）与建议模型 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **FEAT-003-1A**<br>服务端 TTS 代理 | 无 | 1. `server/utils/ttsProxy.js`（新建 ≤180 行）<br>2. `server/index.js`（仅挂载 `/api/tts/status`、`/api/tts/speak`，增量 ≤45 行）<br>3. `server/test/tts.test.js`（新建 ≤180 行） | `server/utils/gameState.js`、`chaosEngine.js`、`dossierEngine.js`、`client/**` | 实现第 3 节 `GET /api/tts/status`、`POST /api/tts/speak` 与 3 种协议映射 | 1. `node --test server/test/tts.test.js` 覆盖 3 协议请求构建、空文本/非法 URL 校验、超时 504、音频流透传与 `/api/tts/status` 全绿。<br>2. `$env:NODE_ENV='test'; node --test server/test/*.test.js` 零回归。<br>**模型**：`inherit` |
| **FEAT-003-1B**<br>配置扩展与双声线切分 | 无 | 1. `client/src/utils/storage.js`（增加 `TTS_PROVIDER_DEFAULTS`、`DEFAULT_TTS_CONFIG` 及同步逻辑，增量 ≤55 行）<br>2. `client/src/utils/ttsSegmenter.js`（新建 ≤150 行）<br>3. `client/src/utils/ttsSegmenter.test.js`（新建 ≤150 行） | `server/**`、`client/src/App.jsx`、`client/src/components/**` | 导出第 2 节 `DEFAULT_TTS_CONFIG` 与第 4.1 节 `cleanNarrativeForTts`、`segmentNarrativeToVoiceChunks` | 1. 单测覆盖 `“”`/`「」`/`『』` 混合切分、Markdown 剥离、同角色短句合并、跨角色不串音、超长句拆分与空串保护。<br>2. `npx --prefix client vitest run src/utils/ttsSegmenter.test.js` 全绿，`npm run lint --prefix client` 0 error。<br>**模型**：`flash` |

### Wave 2（并行核心与设置 UI：播放器引擎 + 语音设置 Tab）

| Slice ID | 依赖 | Allowed Files（精确） | Frozen Modules | 共享契约 | 验收标准（AC）与建议模型 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **FEAT-003-2A**<br>双声线音频队列引擎 | Wave 1 (`1B`) | 1. `client/src/utils/ttsPlayer.js`（新建 ≤260 行）<br>2. `client/src/utils/ttsPlayer.test.js`（新建 ≤200 行） | `server/**`、`client/src/App.jsx`、`client/src/components/**`、`storage.js` | 导入 `ttsSegmenter.js`，导出第 4.2 节 `buildDirectTtsRequest`、`createTtsPlayer`、`ttsPlayer` | 1. 单测覆盖：代理失败自动回落直连、并发预加载顺序播放、`stop()` 中止 `AbortSignal` 与释放 `ObjectURL`、`isManual=false` 超时静默跳过、严禁调用 `speechSynthesis`。<br>2. `npx --prefix client vitest run src/utils/ttsPlayer.test.js` 全绿，`npm run lint --prefix client` 0 error。<br>**模型**：`inherit` |
| **FEAT-003-2B**<br>设置弹窗语音 Tab | Wave 1 (`1B`) | 1. `client/src/components/TtsSettingsTab.jsx`（新建 ≤260 行）<br>2. `client/src/components/SettingsModal.jsx`（仅加第 4 Tab、状态透传与 `onPreviewTts` prop，增量 ≤40 行） | `server/**`、`client/src/App.jsx`、`client/src/utils/ttsPlayer.js` | `TtsSettingsTab` 接收 `{ ttsConfig, setTtsConfig, onPreviewTts }`；协议切换自动联动默认本地端口 | 1. 支持 3 协议预设切换、连通性测试（调用 `/api/tts/status`，失败尝试直连探测）、旁白/对白音色、语速、超时、直连模式选择与试听按钮。<br>2. `npm run lint --prefix client` 0 error & `npm run build --prefix client` 通过。<br>**模型**：`flash` |

### Wave 3（主舞台薄集成与台账收口）

| Slice ID | 依赖 | Allowed Files（精确） | Frozen Modules | 共享契约 | 验收标准（AC）与建议模型 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **FEAT-003-3A**<br>App 主舞台集成与台账登记 | Wave 1 (`1A/1B`) + Wave 2 (`2A/2B`) | 1. `client/src/App.jsx`（导航栏静音开关、气泡朗读/停止按钮、行动解锁与打断生命周期、`onPreviewTts` 透传，增量 ≤95 行）<br>2. `client/src/styles/jiuyinTheme.css`（补充 `.navbar-btn-tts`、`.btn-bubble-action-tts`、`.tts-bubble-error` 极简样式 ≤45 行）<br>3. `docs/engineering/CODE_REGISTRY.md`（登记 4 个新增源码文件） | `server/**`、`SettingsModal.jsx`、`TtsSettingsTab.jsx`、`ttsPlayer.js`、`ttsSegmenter.js` | 调用 `ttsPlayer.unlock()` / `playText()` / `stop()` 并订阅 `ttsPlayState` | 1. 行动提交同步解锁、`stop()` 覆盖重推/编辑/切剧本/读档/卸载。<br>2. 全量门禁通过：`server/test/*.test.js` 全绿、`npm run lint --prefix client` 0 error、`vitest` 新老单测全绿、`npm run build --prefix client` 通过、`node scripts/check-scope.mjs --strict` 通过。<br>**模型**：`inherit` |

---

## 7. 待用户拍板歧义清单（≤ 5 条，附推荐方案）

1. **默认协议与示例端口**：默认选用 `'openai'`（`http://127.0.0.1:8880`，兼容 Kokoro-FastAPI / CosyVoice OpenAI 壳），还是 `'gpt-sovits'`（`http://127.0.0.1:9880`）？
   - **推荐方案**：默认 `'openai'` + `http://127.0.0.1:8880`；切换协议下拉框时若 URL 仍为其他协议默认端口，自动联动切换为 `8880` / `9880` / `8080`。
2. **对白引号是否送入 TTS 发音**：切分 `“……”`/`「……」`/`『……』` 后，传给 TTS 引擎的文本是否剥除首尾引号字符？
   - **推荐方案**：剥除首尾引号字符后再合成语音，避免部分本地 TTS 模型将引号念出异常停顿。
3. **GPT-SoVITS v2 参考文本（`prompt_text`）**：部分 GPT-SoVITS v2 实例要求传入参考音频对应台词文本。
   - **推荐方案**：仅当协议选为 `gpt-sovits` 时展示可选的「旁白/对白参考文本」与「语种（默认 `zh`）」输入框，默认留空。
4. **单机直连模式的浏览器 CORS 提示**：纯浏览器直连本地/远程 TTS 时，若服务端未开 `--cors` 会触发 `TypeError: Failed to fetch`。
   - **推荐方案**：捕获直连网络错误后在测试按钮与手动朗读轻提示中明确提示“请为本地 TTS 开启 CORS 或改用后端代理模式”，自动播音仍保持静默跳过。
5. **开场白是否自动朗读**：进入剧本时的第 0 条开场白无用户点击手势，浏览器默认禁止自动播放音频。
   - **推荐方案**：开场白与历史消息均提供「🔊 朗读」按钮手动触发，不强行自动播音；仅玩家提交行动/选项后的新 `director` 回合自动播音。
