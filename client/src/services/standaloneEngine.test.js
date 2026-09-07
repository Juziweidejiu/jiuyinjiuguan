/* @vitest-environment jsdom */

import { describe, expect, it } from 'vitest';
import {
  getAvailableStories,
  getStoryDetail,
  initGameState,
  extractJson,
  applyAttributeChanges,
  evaluateActiveTriggers,
  executeAction
} from './standaloneEngine';

describe('standaloneEngine', () => {
  it('loads built-in stories correctly', () => {
    const stories = getAvailableStories();
    expect(stories.length).toBeGreaterThanOrEqual(4);
    const cyberpunk = getStoryDetail('cyberpunk');
    expect(cyberpunk.id).toBe('cyberpunk');
    expect(cyberpunk.title).toBe('赛博朋克：霓虹深处');
  });

  it('initializes game state with proper NPC and protagonist tracking fields', () => {
    const story = getStoryDetail('cyberpunk');
    const init = initGameState(story);
    expect(init.gameState.storyId).toBe('cyberpunk');
    expect(init.gameState.currentTime).toBe('第1天 开始');
    expect(init.gameState.npcs['npc-k']).toBeDefined();
    expect(init.gameState.npcs['npc-k'].innerThought).toBe('');
    expect(init.gameState.npcs['npc-k'].location).toBeDefined();
    expect(init.gameState.playerInnerThought).toBe('');
  });

  it('extracts JSON from markdown codeblock or raw json', () => {
    const text1 = '```json\n{"storyText": "测试剧情", "nextSuggestedChoices": ["选择1"]}\n```';
    const parsed1 = extractJson(text1);
    expect(parsed1.storyText).toBe('测试剧情');

    const text2 = '导演回复如下：\n{"storyText": "直接json"}\n祝游玩愉快！';
    const parsed2 = extractJson(text2);
    expect(parsed2.storyText).toBe('直接json');
  });

  it('evaluates active triggers based on keywords and attributes', () => {
    const story = getStoryDetail('cyberpunk');
    const gameState = {
      playerAttributes: { sanity: 15, implants: 10 },
      currentLocation: '起始地点',
      currentTime: '第1天 开始',
      triggeredEvents: []
    };

    const result = evaluateActiveTriggers(gameState, story, '我走到后巷');
    expect(result.matchedTriggers.length).toBe(2); // low_sanity_event (<30) + backdoor_event (后巷)
    expect(result.activePromptsText).toContain('low_sanity_event');
    expect(result.activePromptsText).toContain('backdoor_event');
  });

  it('applies attribute changes to player and npcs within bounds', () => {
    const story = getStoryDetail('cyberpunk');
    const gameState = {
      playerAttributes: { sanity: 100, implants: 10 },
      npcs: {
        'npc-k': { name: '老K', status: { 好感度: 60 } }
      }
    };

    applyAttributeChanges(gameState, story, {
      player: { sanity: -20, implants: 15 },
      'npc-k': { 好感度: 10 }
    });

    expect(gameState.playerAttributes.sanity).toBe(80);
    expect(gameState.playerAttributes.implants).toBe(25);
    expect(gameState.npcs['npc-k'].status['好感度']).toBe(70);
  });

  it('gracefully falls back when API key is missing without crashing', async () => {
    const story = getStoryDetail('cyberpunk');
    const { gameState } = initGameState(story);

    const actionResult = await executeAction({
      playerInput: '向前走',
      gameState,
      story,
      config: { apiKey: '' }
    });

    expect(actionResult.isFallback).toBe(true);
    expect(actionResult.storyText).toContain('未配置 API Key');
    expect(actionResult.choices.length).toBeGreaterThan(0);
  });
});
