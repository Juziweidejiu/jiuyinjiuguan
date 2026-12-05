# L-TRPG Engine 运维与跨会话上下文文档 (CONTEXT.md)

> **最后更新**：2026-12-05  
> **本地仓库路径**：`f:\workBench\llm-trpg-frame`（上游：`mongolia19/llm-trpg-frame`）  
> **关联项目**：`f:\workBench\jiuyinGame`（《九阴宗门录》，本工具兼作其玩法/剧情/NPC 特质孵化沙盒）  
> **线上访问地址**：`https://trpg.orange-fit.top`（已启用 HTTP Basic Auth 鉴权）

---

## 1. 当前运行与改动总览

本项目在原仓库基础上完成了以下定制改造，所有关键修改均保留在本地工作区并已同步部署至美西服务器：

### 1.1 Google Gemini API 兼容与省额度保护
* **前端默认配置与缓存自愈**（`client/src/utils/storage.js`、`client/src/components/SettingsModal.jsx`）：
  * 默认 `baseUrl`：`https://generativelanguage.googleapis.com/v1beta/openai`
  * 默认主导演 `modelName`：`gemini-3.8-flash`
  * 默认后台状态追踪 `trackerConfig.modelName`：`gemini-3.5-flash-lite`（自动复用主 API Key 与 Base URL）
  * 默认自动摘要阈值 `compressThreshold`：`12`（预设快捷按钮提供 10 / 12 / 20 / 30）
  * 自动纠偏逻辑：若浏览器 `localStorage` 存有 Google Key（`AQ.` 或 `AIza` 开头）但地址仍指向 `openrouter.ai`，会自动修正为 Google Gemini OpenAI 兼容端点与 `gemini-3.8-flash`；若 `comfyConfig.checkpoint` 仍为占位值 `sd_xl_base_1.0.safetensors`，自动升级为下述高质量 Hires.fix 预设。
* **后端限流、预算与兼容增强**（`server/index.js`）：
  * `normalizeLlmBaseUrl` / `buildLlmHeaders`：统一归一化端点，非 OpenRouter 地址不再发送 `HTTP-Referer` 与 `X-Title` 请求头。
  * `trimHistoryForBudget`：硬性保留开场节点、最新 `🎬 [前情提要]` 与最新轮次，历史上下文总字符上限 `16000`（`MAX_HISTORY_CONTEXT_CHARS`）。
  * 输出与思考约束：主导演 `max_tokens: 4096`，其余任务（Tracker / Summary / Illustration）`max_tokens: 2048`；对 Google Gemini 端点（Flash 主导演及后台任务）附带 `reasoning_effort: 'low'`。
  * 智能重试熔断：遇到 `400 / 401 / 403 / 404` 立即终止重试；遇到 `429` 或 `5xx`（非测试环境）按 `1500ms * attempt` 退避重试。

### 1.2 UI 修复与生产静态托管/鉴权
* **设置弹窗滚动修复**（`client/src/components/SettingsModal.jsx`、`client/src/index.css`）：
  * 为 `<form>` 增加 `settings-modal-form`，并在全局 CSS 中配置 `.settings-modal-content`（`max-height: 90dvh` + `flex-direction: column`）、固定头尾栏与 `.settings-modal-body` 内部独立滚动，解决桌面端弹窗内容过长时顶部 Tab 与底部 `Save Settings` 按钮被裁切的问题。
* **生产单端口与整站 Basic Auth**（`server/index.js`、`Dockerfile`、`.dockerignore`、`docker-compose.yml`）：
  * 支持 `PORT` 环境变量（默认 `3001`）。
  * 新增 `createBasicAuthMiddleware`：当环境变量 `TRPG_AUTH_PASS` 非空时启用整站 HTTP Basic Auth（使用 SHA-256 + `crypto.timingSafeEqual` 校验 `TRPG_AUTH_USER` / `TRPG_AUTH_PASS`，未携带或错误凭据返回 `401`）。
  * 非测试环境下，若 `client/dist` 存在，Express 自动托管静态前端并回退 SPA 路由。

### 1.3 ComfyUI 高质量两阶段生图流水线
* **默认预设工作流**（`client/src/utils/storage.js` 中 `HIGH_QUALITY_ILLUSTRIOUS_WORKFLOW`）：
  * 模式：`workflowMode: 'custom'`（`positiveNodeId: '3'`、`negativeNodeId: '4'`）
  * 底模：`waiIllustriousSDXL_v170.safetensors` + `CLIPSetLastLayer`（`stop_at_clip_layer: -2`）
  * 一阶段采样：`1152×768`、28 步、CFG `5.5`、`euler_ancestral` + `karras`
  * 二阶段 Hires.fix：`4x-UltraSharp.pth` 放大后 `lanczos` 缩放到 `1728×1152`，再用 14 步 / `denoise: 0.42` / CFG `5.0` 重绘细节
* **后端注入优化**（`server/index.js`）：
  * 自定义工作流模式下每次生成自动为所有 `KSampler` 节点分配新随机 `seed`。
  * 自动叠加 `stylePrefix`，且当负面提示词包含 `photorealistic` 时自动剔除 LLM 生成提示词里的 `photorealistic` 标签。

### 1.4 《九阴宗门录》专用孵化剧本
* **剧本文件**：`server/stories/jiuyin_sandbox.json`（标题：`九阴江湖：百相试炼（全玩法孵化沙盒）`）
* **设计用途**：严格锁定冷峻传统武侠白描与九阴机制（实虚架克制、阳刚/阴柔/太极内功、内伤锁血%、六大境界），专门用于跑出有江湖味与反差代价的 **NPC 特质原型** 及 **跑商、装备、比武、禁地、情缘、修炼突破、奇遇** 7 条玩法线剧情。
* **预设角色**：`npc-shen`（沈缺）、`npc-yan`（燕十三娘）、`npc-du`（杜孤鸣）、`npc-qing`（苏晚照），配合 7 个状态/关键词软触发器。

---

## 2. 美西服务器生产部署架构

### 2.1 服务器与路径
* **主机**：阿里云轻量应用服务器（美西硅谷，`47.254.56.105`），本地 SSH 配置别名 `aliyun`（`admin`）与 `aliyun-root`（`root`，使用 `C:\Users\A\.ssh\id_rsa`）。
* **网络特性**：服务器直接连通 `generativelanguage.googleapis.com`（无需代理）；Docker 版本 `29.10.0`。
* **部署目录**：`/opt/llm-trpg-frame/`
  * `docker-compose.yml`：构建并运行容器 `llm-trpg-frame`，宿主机端口映射 `3088 -> 3001`，挂载持久化卷：
    * `./data/saves:/app/server/saves`（存放运行时 `config.json` 与所有游戏存档）
    * `./data/stories:/app/server/stories`（存放内置及工坊自建剧本）
  * `.env`（权限 `600`，**不入库**）：存放 `TRPG_AUTH_USER` 与 `TRPG_AUTH_PASS`（当前用户名为 `wuxia`，密码见服务器 `/opt/llm-trpg-frame/.env`）。
  * 注意：服务器宿主机的 `127.0.0.1:3001` 已被 `apps-uptime-kuma-1` 占用，因此本项目映射至宿主机 `3088` 端口，并加入了服务器现有的外部 Docker 网络 `apps_default`。

### 2.2 公网域名与 Cloudflare Tunnel 路由
* 服务器域名为 `orange-fit.top`（无国内 ICP 备案，统一走 Cloudflare Tunnel 出站隧道暴露）。
* 复用了 `/home/admin/apps/` 栈的 `apps` 隧道（ID：`889d3384-8c59-4846-906c-23c6b0a559d7`，容器 `apps-cloudflared-1`），主站 `sparkyfitness`（`/home/admin/life/`）未做任何改动：
  * DNS CNAME 已通过 `/home/admin/life/cloudflared/cert.pem` 注册：`trpg.orange-fit.top` → `889d3384-8c59-4846-906c-23c6b0a559d7.cfargotunnel.com`。
  * `/home/admin/apps/cloudflared/config.yml` 新增 ingress（改前已自动生成 `.bak.*` 备份）：
    ```yaml
      - hostname: trpg.orange-fit.top
        service: http://host.docker.internal:3088
    ```
* **常用运维命令**（在美西服务器上执行）：
  ```bash
  # 查看容器与日志
  cd /opt/llm-trpg-frame && docker compose ps && docker compose logs --tail 50

  # 查看 Basic Auth 登录凭证（勿外传）
  cat /opt/llm-trpg-frame/.env

  # 代码更新后重新构建（保留 data/saves 与 data/stories）
  cd /opt/llm-trpg-frame && docker compose up -d --build
  ```

---

## 3. 图像生成（ComfyUI）环境现状

线上跑团服务默认配置为手动生图（`autoGenerate: false`），可通过以下两种方式接入 ComfyUI：

### 3.1 Google Colab + WSL `colab` CLI 方案（外出常用）
* **本机控制入口**：Windows WSL（Ubuntu）已安装并认证 `/home/a/.local/bin/colab`（Colab Pro 账户，余额约 `199.88 compute units`）。
* **实测流程**：
  1. 使用 `colab new -s comfy-gpu --gpu T4` 分配 T4 实例（`1.40 units/hr`）。
  2. 在 Colab VM 安装 `ComfyUI`、`aria2`、`cloudflared`，下载 `waiIllustriousSDXL_v170.safetensors`（来源：`LyliaEngine/waiIllustriousSDXL_v170`）与 `4x-UltraSharp.pth`（来源：`lokCX/4x-Ultrasharp`）。
  3. 后台启动 `python main.py --listen 127.0.0.1 --port 8188` 与 `cloudflared tunnel --url http://127.0.0.1:8188`，获取临时 `https://*.trycloudflare.com` 公网地址。
  4. 将该临时地址填入 `https://trpg.orange-fit.top` 的 `⚙️ 设置 → 🎨 ComfyUI 本地配图 → ComfyUI 服务地址`（或同步更新服务器 `/opt/llm-trpg-frame/data/saves/config.json`）。
* **当前状态（2026-12-05 12:22）**：为停止计费，已执行 `colab stop -s comfy-gpu` 释放实例（`Active assignments: 0`，`Usage rate: 0.00/hr`）。下次唤醒时需重新创建会话并更新新的 `trycloudflare.com` 地址。

### 3.2 本地家里电脑 ComfyUI（`F:\ComfyUI`）
* 本地路径：`F:\ComfyUI`（RTX 4060 Ti，端口 `8188`，启动脚本 `F:\ComfyUI\start_comfyui.bat`），已安装 `waiIllustriousSDXL_v170.safetensors` 与 `4x-UltraSharp.pth`。
* 本地开发联调直接运行 `f:\workBench\llm-trpg-frame` 下的 `npm run dev` 或 `start.bat` 即可连本地 `http://127.0.0.1:8188`；若需从美西服务器调用家中 8188，可在美西容器加 `extra_hosts` 并从家中挂 SSH 反向隧道。

---

## 4. 验证记录（2026-12-05）

* **后端单测**：`NODE_ENV=test node --test server/test/*.test.js` → **41/41 通过**（含 `trimHistoryForBudget`、Gemini 401 熔断、`createBasicAuthMiddleware`）。
* **前端校验与构建**：`npm run lint --prefix client` → **0 错误**（4 条原项目既有 warning）；`npm run build --prefix client` → **构建通过**。*(注：原仓库 `client` Vitest 套件中 `src/App.illustration.test.jsx` 在 Node v26 下存在既有的 `localStorage` 环境报错，未改动测试框架。)*
* **线上可用性**：外网访问 `https://trpg.orange-fit.top/api/stories` 无凭证返回 `401`、带凭证返回 `200`（含 `jiuyin_sandbox`）；服务端已存好用户 Google API Key（`hasApiKey: true`）。
* **注意**：本地跑 `server/test/llm.test.js` 会向本地 `server/saves/config.json` 写入测试样例配置，**切勿**将本地测试后的 `server/saves/config.json` 直接覆盖上传到美西 `/opt/llm-trpg-frame/data/saves/config.json`。

---

## 5. 后续会话衔接建议

1. **睡醒后重新用 Colab 画图**：在 WSL 执行 `colab new -s comfy-gpu --gpu T4`，拉起 ComfyUI 与 `cloudflared` 临时隧道后，把新生成的 `https://*.trycloudflare.com` 写入美西 `data/saves/config.json`（并在网页设置保存一次更新浏览器缓存）。
2. **往《九阴宗门录》回流素材**：游玩《九阴江湖：百相试炼》后，从服务器 `/opt/llm-trpg-frame/data/saves/jiuyin_sandbox.json` 提取跑出的 NPC 特质原型、奇遇/跑商/装备/比武/禁地/情缘事件，对照 `f:\workBench\jiuyinGame\src\data\traitsData.ts`、`travelDestinations.ts`、`tournamentData.ts` 等模块结构做转换导入。
