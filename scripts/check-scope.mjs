#!/usr/bin/env node
/**
 * 通用轻量级 Scope Diff 与公共模块登记核对脚本（零第三方依赖）
 * 用法：node scripts/check-scope.mjs [--strict]
 */
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import process from 'node:process';

const isStrict = process.argv.includes('--strict');
const REGISTRY_PATH = 'docs/engineering/CODE_REGISTRY.md';

function git(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

const status = git('git status --short -uall');
if (status === null) {
  console.log('[WARN] 未检测到 Git 仓库，跳过范围核对。');
  process.exit(0);
}

const diffStat = git('git diff --stat HEAD') || git('git diff --stat') || '(无已追踪文件改动)';
console.log('\n=== [Scope Diff Summary] ===\n' + diffStat + '\n============================\n');

if (!status) {
  console.log('OK: 工作区干净。');
  process.exit(0);
}

if (!existsSync(REGISTRY_PATH)) {
  console.log('OK: 当前为 Lite Harness（无 CODE_REGISTRY.md），范围汇总已输出。');
  process.exit(0);
}

const lines = status.split(/\r?\n/).filter(Boolean);
const addedFiles = [];
let registryTouched = false;

for (const line of lines) {
  const flag = line.slice(0, 2);
  const filePath = line.slice(3).trim().replace(/^"|"$/g, '').replace(/\\/g, '/');
  if (filePath === REGISTRY_PATH) registryTouched = true;
  const isNew = flag.includes('?') || flag.includes('A');
  const isCode = /\.(ts|tsx|js|jsx|py|go|rs|java)$/.test(filePath);
  const isTest = /(\.test\.|\.spec\.|__tests__|tests\/|test_)/.test(filePath);
  if (isNew && isCode && !isTest) addedFiles.push(filePath);
}

if (addedFiles.length > 0 && !registryTouched) {
  console.warn('[WARN] 检测到新增源码文件，但未同步更新 ' + REGISTRY_PATH + ':');
  for (const f of addedFiles) console.warn('  - ' + f);
  if (isStrict) {
    console.error('[ERROR] --strict 模式下范围核对未通过。');
    process.exit(1);
  }
} else {
  console.log('OK: 范围核对通过。');
}
