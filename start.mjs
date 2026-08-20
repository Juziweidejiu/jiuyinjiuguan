#!/usr/bin/env node

/**
 * ==============================================================================
 *  🎮 L-TRPG 跨平台一键启动器 (Cross-Platform One-Click Launcher)
 *  兼容 Windows / macOS / Linux
 * ==============================================================================
 */

import { spawn, exec } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Terminal Color Formatting
const colors = {
  cyan: (str) => `\x1b[36m${str}\x1b[0m`,
  green: (str) => `\x1b[32m${str}\x1b[0m`,
  yellow: (str) => `\x1b[33m${str}\x1b[0m`,
  red: (str) => `\x1b[31m${str}\x1b[0m`,
  blue: (str) => `\x1b[34m${str}\x1b[0m`,
  bold: (str) => `\x1b[1m${str}\x1b[0m`
};

console.clear();
console.log(colors.cyan(colors.bold(`
  ╔══════════════════════════════════════════════════════════════════╗
  ║                                                                  ║
  ║      🎲 L-TRPG: 大模型驱动的沉浸式跑团与酒馆剧本游戏系统        ║
  ║                                                                  ║
  ╚══════════════════════════════════════════════════════════════════╝
`)));

const isWindows = process.platform === 'win32';
const isMac = process.platform === 'darwin';

// Helper to run a command and wait for completion
const runCommand = (command, args, cwd) => {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: 'inherit',
      shell: isWindows
    });
    child.on('close', (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`Command failed with exit code ${code}`));
    });
    child.on('error', reject);
  });
};

// Helper to check HTTP connectivity
const checkComfyUI = () => {
  return new Promise((resolveCheck) => {
    const req = http.get('http://127.0.0.1:8188/system_stats', { timeout: 1500 }, (res) => {
      resolveCheck(res.statusCode === 200);
    });
    req.on('error', () => resolveCheck(false));
    req.on('timeout', () => {
      req.destroy();
      resolveCheck(false);
    });
  });
};

// Helper to open browser
const openBrowser = (url) => {
  if (isMac) {
    exec(`open "${url}"`);
  } else if (isWindows) {
    exec(`start "" "${url}"`);
  } else {
    exec(`xdg-open "${url}"`);
  }
};

async function main() {
  try {
    // 1. Check Node.js
    console.log(colors.blue('🔍 [1/4] 检查基础运行环境...'));
    console.log(colors.green(`  ✓ 操作系统: ${process.platform} (${process.arch})`));
    console.log(colors.green(`  ✓ Node.js 已就绪: ${process.version}`));

    // 2. Check Dependencies
    console.log('\n' + colors.blue('📦 [2/4] 检查项目依赖...'));
    const rootModules = existsSync(resolve(__dirname, 'node_modules'));
    const serverModules = existsSync(resolve(__dirname, 'server', 'node_modules'));
    const clientModules = existsSync(resolve(__dirname, 'client', 'node_modules'));

    if (!rootModules || !serverModules || !clientModules) {
      console.log(colors.yellow('  ⚡ 首次运行或依赖缺失，正在自动安装依赖包（请稍候）...'));
      const npmCmd = isWindows ? 'npm.cmd' : 'npm';
      await runCommand(npmCmd, ['run', 'install:all'], __dirname);
      console.log(colors.green('  ✓ 依赖安装完成！'));
    } else {
      console.log(colors.green('  ✓ 前后端依赖包均已就绪'));
    }

    // 3. Check ComfyUI
    console.log('\n' + colors.blue('🎨 [3/4] 探测本地 ComfyUI 绘图服务 (8188 端口)...'));
    const comfyOnline = await checkComfyUI();
    if (comfyOnline) {
      console.log(colors.green('  ✓ 检测到本地 ComfyUI 在线 (http://127.0.0.1:8188)，AI 场景插画功能已就绪！'));
    } else {
      console.log(colors.yellow('  ℹ️  未检测到本地 ComfyUI 服务 (127.0.0.1:8188)。'));
      console.log(colors.cyan('     提示: 文字跑团与状态机完全不受影响。如需场景配图，可随时启动本地 ComfyUI。'));
    }

    // 4. Start Services
    console.log('\n' + colors.blue('🚀 [4/4] 正在启动 L-TRPG 游戏服务...'));
    console.log(`  🌐 后端 API 服务: ${colors.cyan('http://localhost:3001')}`);
    console.log(`  🎮 前端游戏界面: ${colors.green(colors.bold('http://localhost:5173'))}`);
    console.log('\n' + colors.yellow('按 Ctrl+C 可一键退出所有服务\n'));
    console.log(colors.cyan('──────────────────────────────────────────────────────────────────\n'));

    const npmCmd = isWindows ? 'npm.cmd' : 'npm';

    const serverProc = spawn(npmCmd, ['run', 'start'], {
      cwd: resolve(__dirname, 'server'),
      stdio: 'inherit',
      shell: isWindows
    });

    const clientProc = spawn(npmCmd, ['run', 'dev'], {
      cwd: resolve(__dirname, 'client'),
      stdio: 'inherit',
      shell: isWindows
    });

    // Auto open browser after 2 seconds
    setTimeout(() => {
      console.log(colors.green('✨ 正在自动为您打开浏览器...'));
      openBrowser('http://localhost:5173');
    }, 2000);

    const cleanup = () => {
      console.log('\n' + colors.yellow('🛑 正在关闭所有游戏服务...'));
      try {
        serverProc.kill('SIGINT');
      } catch {}
      try {
        clientProc.kill('SIGINT');
      } catch {}
      if (isWindows) {
        try {
          exec(`taskkill /pid ${serverProc.pid} /t /f`);
        } catch {}
        try {
          exec(`taskkill /pid ${clientProc.pid} /t /f`);
        } catch {}
      }
      console.log(colors.green('✓ 服务已安全退出。感谢游玩！'));
      process.exit(0);
    };

    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);

    serverProc.on('exit', () => cleanup());
    clientProc.on('exit', () => cleanup());

  } catch (err) {
    console.error(colors.red(`❌ 启动失败: ${err.message}`));
    process.exit(1);
  }
}

main();
