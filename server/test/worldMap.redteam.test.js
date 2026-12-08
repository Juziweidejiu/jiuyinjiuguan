import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as sharedWorldMap from '../../shared/worldMap.js';
import * as clientWorldMap from '../../client/src/utils/worldMap.js';
import { buildInitialGameState } from '../../shared/turnRules.js';
import { buildDirectorPromptPayload } from '../../shared/prompts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');

test('红队核验：client/src/utils/worldMap.js 严格为 1 行转发壳且导出同构', () => {
  const wrapperPath = path.join(ROOT_DIR, 'client/src/utils/worldMap.js');
  const raw = fs.readFileSync(wrapperPath, 'utf8').trim();
  const lines = raw.split(/\r?\n/).filter(Boolean);
  assert.strictEqual(lines.length, 1);
  assert.strictEqual(lines[0], "export * from '../../../shared/worldMap.js';");
  assert.deepStrictEqual(Object.keys(clientWorldMap).sort(), Object.keys(sharedWorldMap).sort());
});

test('红队核验：武侠剧本（jiuyin_sandbox / jiuyin_mortal）零回归隔离', () => {
  for (const storyFile of ['jiuyin_sandbox.json', 'jiuyin_mortal.json']) {
    const story = JSON.parse(
      fs.readFileSync(path.join(ROOT_DIR, 'server/stories', storyFile), 'utf8')
    );
    assert.strictEqual(sharedWorldMap.getStoryWorldMap(story), null);
    assert.strictEqual(sharedWorldMap.getStoryWorldMap(story.id), null);

    const initState = buildInitialGameState(story);
    assert.strictEqual(initState.mapState, undefined, `${story.id} 不应初始化 mapState`);

    const promptPayload = buildDirectorPromptPayload({
      story,
      gameState: initState,
      playerInput: '四下打量一番',
      matchedTriggers: [],
      fateResult: null,
      chaosResult: null,
    });
    const combinedPrompt = [
      promptPayload.systemPrompt || '',
      promptPayload.userPrompt || '',
      ...(Array.isArray(promptPayload.messages) ? promptPayload.messages.map((m) => m.content || '') : []),
    ].join('\n');
    assert.strictEqual(
      combinedPrompt.includes('[地理硬约束]'),
      false,
      `${story.id} 不应向 Director Prompt 注入 [地理硬约束]`
    );
  }
});

test('红队核验：筑基期（playerAttributes.neili >= 100）buildWorldMapPromptBlock 与 computeTravelEstimate 口径一致', () => {
  const fanrenStory = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'server/stories/fanren_xiuxian.json'), 'utf8')
  );
  const initState = buildInitialGameState(fanrenStory);
  initState.playerAttributes = { ...(initState.playerAttributes || {}), neili: 120 };

  const estBaiyao = sharedWorldMap.computeTravelEstimate(
    sharedWorldMap.FANREN_WORLD_MAP,
    'node_qingsong',
    'node_baiyao',
    initState.playerAttributes.neili
  );
  assert.strictEqual(estBaiyao.turns, 1, '筑基期青松至百药堂应减免为 1 回合');

  const promptBlock = sharedWorldMap.buildWorldMapPromptBlock(initState, sharedWorldMap.FANREN_WORLD_MAP);
  assert.ok(
    promptBlock.includes(`百药堂(${estBaiyao.turns}回合`),
    `[地理硬约束] 应与前端舆图一致显示 百药堂(${estBaiyao.turns}回合...)，实际输出：\n${promptBlock}`
  );
});
