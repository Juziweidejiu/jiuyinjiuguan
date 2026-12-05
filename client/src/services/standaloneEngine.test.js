/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getAvailableStories,
  getStoryDetail,
  initGameState,
  extractJson,
  applyAttributeChanges,
  evaluateActiveTriggers,
  fetchLLMDirector,
  fetchWorldStateTracker,
  executeAction
} from './standaloneEngine';
import * as clientChaosEngine from '../utils/chaosEngine';
import * as serverChaosEngine from '../../../server/utils/chaosEngine';

afterEach(() => {
  vi.restoreAllMocks();
});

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
    expect(init.gameState.npcs['npc-k'].disposition).toBeDefined();
    expect(init.gameState.npcs['npc-k'].stanceIntent).toBe('');
    expect(init.gameState.playerInnerThought).toBe('');
    expect(init.gameState.turnCount).toBe(0);
    expect(init.gameState.chaosLevel).toBe(20);
    expect(init.gameState.chaosCooldown).toBe(0);
    expect(init.gameState.pendingHooks).toEqual([]);
    expect(init.gameState.worldClocks).toEqual([]);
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
    expect(actionResult.fateResult).toBeDefined();
    expect(actionResult.fateResult.tier).toBe('routine');
    expect(typeof actionResult.chaosLevel).toBe('number');
    expect(actionResult.clockEvents).toEqual({
      triggeredClocks: [],
      worldClocks: []
    });
    const lastDirector = actionResult.gameState.history[actionResult.gameState.history.length - 1];
    expect(lastDirector.role).toBe('director');
    expect(lastDirector.fateResult).toEqual(actionResult.fateResult);
  });

  it('preserves NPC inner state/disposition and injects chaosPromptBlock in fetchLLMDirector & tracker', async () => {
    const story = getStoryDetail('wuxia');
    const { gameState } = initGameState(story);
    const firstNpcId = Object.keys(gameState.npcs)[0];
    gameState.npcs[firstNpcId] = {
      ...gameState.npcs[firstNpcId],
      innerThought: '此人来意不明，不可轻信',
      shortTermGoal: '暗中试探底细',
      longTermGoal: '守住矿洞秘辛',
      disposition: 'wary',
      stanceIntent: '按剑戒备退后半步'
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ storyText: 'ok' }) } }]
      })
    });

    await fetchLLMDirector({
      playerInput: '拱手试探',
      gameState,
      story,
      apiKey: 'test-key',
      baseUrl: 'https://api.example.com/v1',
      modelName: 'deepseek/deepseek-chat',
      activeTriggersText: '',
      chaosPromptBlock: '【测试天命铁律块】'
    });

    const directorBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    const directorSystemPrompt = directorBody.messages[0].content;
    expect(directorSystemPrompt).toContain('此人来意不明，不可轻信');
    expect(directorSystemPrompt).toContain('暗中试探底细');
    expect(directorSystemPrompt).toContain('守住矿洞秘辛');
    expect(directorSystemPrompt).toContain('"disposition": "wary"');
    expect(directorSystemPrompt).toContain('按剑戒备退后半步');
    expect(directorSystemPrompt).toContain('【测试天命铁律块】');

    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              currentTime: '第1天 戌时',
              currentLocation: '青石镇茶肆',
              questStatus: '探明矿脉异动',
              playerInnerThought: '先稳住局面',
              playerShortTermGoal: '套问线索',
              playerLongTermGoal: '查清幕后主使',
              activeNpcs: [firstNpcId],
              npcs: {
                [firstNpcId]: {
                  location: '青石镇茶肆',
                  innerThought: '他果真冲着旧矿而来',
                  shortTermGoal: '引开话题',
                  longTermGoal: '保全帮众',
                  disposition: 'hostile',
                  stanceIntent: '桌下扣住短匕'
                }
              }
            })
          }
        }]
      })
    });

    const tracked = await fetchWorldStateTracker({
      playerInput: '追问废矿下落',
      storyText: '茶客脸色微沉，指节叩了叩桌面。',
      currentGameState: gameState,
      trackerConfig: {},
      mainConfig: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' }
    });

    const trackerBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    const trackerSystemPrompt = trackerBody.messages[0].content;
    expect(trackerSystemPrompt).toContain('disposition');
    expect(trackerSystemPrompt).toContain('stanceIntent');
    expect(tracked.npcs[firstNpcId].disposition).toBe('hostile');
    expect(tracked.npcs[firstNpcId].stanceIntent).toBe('桌下扣住短匕');
  });

  it('runs chaos pipeline, strips illegal failure gains, marks newNpc.isDynamic, and writes turbulence state', async () => {
    const story = {
      id: 'jiuyin_sandbox',
      title: '九阴沙盒测试',
      description: '江湖试炼',
      globalAttributes: [
        { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
        { key: 'neili', name: '内力', default: 10, min: 0, max: 100, hardMax: 300 },
        { key: 'reputation', name: '威望', default: 5, min: 0, max: 500 },
        { key: 'comprehension', name: '悟性', default: 10, min: 0, max: 200 }
      ],
      npcTemplates: [],
      startNode: {
        text: '夜色微凉。',
        currentTime: '第1天 子时',
        currentLocation: '芦洲码头',
        questStatus: '探查漕帮异动',
        activeNpcs: []
      }
    };
    const { gameState } = initGameState(story);

    // 固定 rng = 0：2d6 掷出 1+1=2，稳落 failure（下签）
    vi.spyOn(Math, 'random').mockReturnValue(0);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '你拔刀硬闯，却被暗桩铁尺震退，虎口发麻。',
              attributeChanges: {
                player: { reputation: 30, hp: 15, comprehension: 5 }
              },
              attributeMaxChanges: { neili: 20 },
              newNpc: {
                id: 'dyn_caobang_guard',
                name: '漕帮巡夜头目',
                description: '提着铁尺的精瘦汉子',
                disposition: 'hostile',
                stanceIntent: '挥尺封住退路',
                status: { 敌意: 75 }
              },
              nextSuggestedChoices: ['收刀退走', '丢出烟尘脱身']
            })
          }
        }]
      })
    });

    const initialHp = gameState.playerAttributes.hp;
    const initialRep = gameState.playerAttributes.reputation;

    const result = await executeAction({
      playerInput: '拔刀硬闯暗桩据点',
      gameState,
      story,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' },
      stance: 'reckless'
    });

    expect(result.isFallback).toBe(false);
    expect(result.fateResult.requiresRoll).toBe(true);
    expect(result.fateResult.tier).toBe('failure');
    expect(result.attributeChanges.player.reputation).toBeUndefined();
    expect(result.attributeChanges.player.comprehension).toBeUndefined();
    expect(result.attributeChanges.player.hp).toBe(-8);
    expect(result.attributeMaxChanges).toEqual({});
    expect(result.gameState.playerAttributes.reputation).toBe(initialRep);
    expect(result.gameState.playerAttributes.hp).toBe(initialHp - 8);
    expect(result.gameState.npcs.dyn_caobang_guard).toBeDefined();
    expect(result.gameState.npcs.dyn_caobang_guard.isDynamic).toBe(true);
    expect(result.gameState.npcs.dyn_caobang_guard.disposition).toBe('hostile');
    expect(result.gameState.turnCount).toBe(1);
    expect(result.chaosLevel).toBe(result.gameState.chaosLevel);
    expect(result.chaosLevel).toBeGreaterThan(20);
    expect(Array.isArray(result.clockEvents.worldClocks)).toBe(true);
    expect(result.clockEvents.worldClocks.length).toBeGreaterThan(0);
    expect(typeof result.nearDeathTriggered).toBe('boolean');

    const lastDirector = result.gameState.history[result.gameState.history.length - 1];
    expect(lastDirector.role).toBe('director');
    expect(lastDirector.fateResult.tier).toBe('failure');
    expect(lastDirector.oracleEvent).toBeDefined();
    expect(Array.isArray(lastDirector.triggeredClocks)).toBe(true);
  });

  it('exports isomorphic symbols matching server chaosEngine', () => {
    expect(Object.keys(clientChaosEngine).sort()).toEqual(Object.keys(serverChaosEngine).sort());
    expect(clientChaosEngine.STANCE_CONFIG).toEqual(serverChaosEngine.STANCE_CONFIG);
    expect(clientChaosEngine.FATE_TIER_META).toEqual(serverChaosEngine.FATE_TIER_META);
    expect(clientChaosEngine.DISPOSITION_LABELS).toEqual(serverChaosEngine.DISPOSITION_LABELS);
  });

  it('recomputes worldClocks after applyAttributeChanges even when director omits clockUpdates (injury >= 60)', async () => {
    const story = {
      id: 'wuxia_injury_clock_test',
      title: '内伤时钟测试',
      description: '测试',
      globalAttributes: [
        { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
        { key: 'injury', name: '内伤', default: 40, min: 0, max: 100 }
      ],
      npcTemplates: [],
      startNode: {
        text: '测试开局。',
        currentTime: '第1天 午时',
        currentLocation: '客栈',
        questStatus: '休整',
        activeNpcs: []
      }
    };
    const { gameState } = initGameState(story);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '你强行运功，却觉经脉隐隐作痛。',
              attributeChanges: { player: { injury: 25 } },
              nextSuggestedChoices: ['调息']
            })
          }
        }]
      })
    });

    const result = await executeAction({
      playerInput: '察看客栈大堂',
      gameState,
      story,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' }
    });

    expect(result.gameState.playerAttributes.injury).toBe(65);
    const injuryClock = result.clockEvents.worldClocks.find(c => c.id === 'clock_injury_worsen');
    expect(injuryClock).toBeDefined();
    expect(injuryClock.progress).toBe(1);
    expect(result.gameState.worldClocks.find(c => c.id === 'clock_injury_worsen')?.progress).toBe(1);
  });

  it('appends near-death hint to storyText and history when nearDeathTriggered is true', async () => {
    const story = {
      id: 'wuxia_neardeath_test',
      title: '危殆生机测试',
      description: '测试',
      globalAttributes: [
        { key: 'hp', name: '气血', default: 5, min: 0, max: 100 }
      ],
      npcTemplates: [],
      startNode: {
        text: '测试开局。',
        currentTime: '第1天 子时',
        currentLocation: '破庙',
        questStatus: '求生',
        activeNpcs: []
      }
    };
    const { gameState } = initGameState(story);

    vi.spyOn(Math, 'random').mockReturnValue(0);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '对方一掌印在你胸口，震得你踉跄后退。',
              attributeChanges: { player: { hp: -20 } },
              nextSuggestedChoices: ['勉力稳住身形']
            })
          }
        }]
      })
    });

    const result = await executeAction({
      playerInput: '拔刀硬闯敌阵',
      gameState,
      story,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' },
      stance: 'reckless'
    });

    const expectedHint = '（【危殆一线生机】你气血已逼近极限，虽勉力保住一命，然稍有风吹草动便可能命悬一线。）';
    expect(result.nearDeathTriggered).toBe(true);
    expect(result.gameState.playerAttributes.hp).toBe(1);
    expect(result.storyText).toContain(expectedHint);
    expect(result.storyText.endsWith(expectedHint)).toBe(true);
    const lastDirector = result.gameState.history[result.gameState.history.length - 1];
    expect(lastDirector.role).toBe('director');
    expect(lastDirector.content).toBe(result.storyText);
  });
});
