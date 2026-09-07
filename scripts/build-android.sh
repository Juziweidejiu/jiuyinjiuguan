#!/usr/bin/env bash
set -e

# ==============================================================================
#  📱 L-TRPG 一键编译 Android APK 脚本
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
CLIENT_DIR="$ROOT_DIR/client"
ANDROID_DIR="$CLIENT_DIR/android"

echo "=========================================="
echo "🚀 [1/3] 编译前端 Web 静态资源..."
echo "=========================================="
cd "$CLIENT_DIR"
npm run build

echo ""
echo "=========================================="
echo "🔄 [2/3] 同步资源至 Capacitor Android 工程..."
echo "=========================================="
npx cap sync android

echo ""
echo "=========================================="
echo "📦 [3/3] 检查并构建 Android APK..."
echo "=========================================="
cd "$ANDROID_DIR"
chmod +x gradlew

if command -v javac >/dev/null 2>&1 && [ -n "$ANDROID_HOME" -o -d "$HOME/Library/Android/sdk" ]; then
  if [ -z "$ANDROID_HOME" ] && [ -d "$HOME/Library/Android/sdk" ]; then
    export ANDROID_HOME="$HOME/Library/Android/sdk"
  fi
  echo "✓ 检测到本地 Android SDK: $ANDROID_HOME"
  echo "⚡ 正在调用 Gradle 编译 Debug APK..."
  ./gradlew assembleDebug
  APK_PATH="$ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk"
  if [ -f "$APK_PATH" ]; then
    echo ""
    echo "🎉 APK 编译成功！"
    echo "📁 文件位置: $APK_PATH"
  fi
else
  echo "ℹ️  本地未配置完整 Android SDK 环境。"
  echo "👉 您可以通过以下两种超低成本方式获取 APK："
  echo ""
  echo "1. 【免安装环境 · 推荐】：代码推送到 GitHub，GitHub Actions 会自动编译并输出 APK 下载！"
  echo "2. 【使用 Android Studio】：打开 $ANDROID_DIR 目录，点击 Run 或 Build -> Build APK(s)。"
  echo "3. 【PWA 手机直装】：手机浏览器打开游戏网页，点击菜单中的「添加到主屏幕」即可一秒安装！"
fi
