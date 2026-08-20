#!/usr/bin/env bash

# L-TRPG macOS / Linux 一键启动入口
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未检测到 Node.js，请先安装 Node.js (v18+): https://nodejs.org/"
    exit 1
fi

node start.mjs
