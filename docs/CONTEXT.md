# L-TRPG Engine 运维与部署速查 (CONTEXT.md)

> **最后更新**：2026-12-07 | **线上地址**：`https://trpg.orange-fit.top`（HTTP Basic Auth）
> 代码结构与功能定位已迁至 [docs/engineering/FEATURE_MAP.md](./engineering/FEATURE_MAP.md)，本文件仅保留生产部署、隧道与 ComfyUI 运维信息。

---

## 1. 美西服务器生产部署
- **主机**：阿里云轻量应用服务器（美西硅谷 `47.254.56.105`，直连 Google Gemini API 无需代理），SSH 别名 `aliyun` / `aliyun-root`。
- **部署目录**：`/opt/llm-trpg-frame/`（容器名 `llm-trpg-frame`，宿主机映射 `3088 -> 3001`，加入外部 Docker 网络 `apps_default`；3001 端口被 `apps-uptime-kuma-1` 占用）。
- **持久化挂载**：
  - `./data/saves:/app/server/saves`（运行时 `config.json` 与所有游戏存档）
  - `./data/stories:/app/server/stories`（内置及工坊自建剧本）
- **鉴权配置**：`/opt/llm-trpg-frame/.env`（权限 `600`，严禁入库）配置 `TRPG_AUTH_USER` 与 `TRPG_AUTH_PASS`，非空时由 Express 启用整站 HTTP Basic Auth。
- **Cloudflare Tunnel**：复用 `/home/admin/apps/` 栈的 `apps` 隧道（`trpg.orange-fit.top` → `http://host.docker.internal:3088`）。

```bash
# 查看容器与日志
cd /opt/llm-trpg-frame && docker compose ps && docker compose logs --tail 50

# 代码更新后重新构建（保留 data/saves 与 data/stories）
cd /opt/llm-trpg-frame && docker compose up -d --build
```

> **运维红线**：本地跑 `server/test/llm.test.js` 会向本地 `server/saves/config.json` 写入测试配置，**严禁**覆盖上传到服务器 `/opt/llm-trpg-frame/data/saves/config.json`。

---

## 2. 默认 LLM 与 ComfyUI 生图环境
- **LLM 默认预设**（`client/src/utils/storage.js` + `shared/llmClient.js`）：Google Gemini OpenAI 兼容端点，自动摘要阈值 `12`，上下文预算硬上限 `16000` 字符（`MAX_HISTORY_CONTEXT_CHARS`），`400/401/403/404` 立即熔断不重试。
- **ComfyUI 默认预设**（两阶段 Hires.fix）：底模 `waiIllustriousSDXL_v170.safetensors` + `4x-UltraSharp.pth`（1152×768 → 1728×1152），默认手动生图（`autoGenerate: false`）。
- **接入方式**：
  1. **本地 RTX 4060 Ti**：`F:\ComfyUI`（端口 `8188`），本机联调直接连 `http://127.0.0.1:8188`；给美西线上使用时通过 `scripts/comfy-tunnel.ps1` 建反向 SSH 隧道。
  2. **Google Colab（外出备选）**：WSL 执行 `colab new -s comfy-gpu --gpu T4`，启动 ComfyUI + `cloudflared tunnel --url http://127.0.0.1:8188`，将临时公网地址填入前端 `⚙️ 设置 → ComfyUI`；用完务必 `colab stop -s comfy-gpu` 停计费。
