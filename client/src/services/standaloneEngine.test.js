/* @vitest-environment jsdom */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
import { createEmptyPlayerDossier } from '../utils/dossierEngine';
import * as clientChaosEngine from '../utils/chaosEngine';
import * as serverChaosEngine from '../../../server/utils/chaosEngine';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sha256File = (relPath) => crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname, relPath))).digest('hex');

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
    expect(init.gameState.currentChoices).toEqual(init.choices);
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
    expect(actionResult.gameState.currentChoices).toEqual(actionResult.choices);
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

  it('verifies byte-for-byte SHA256 isomorphism for jiuyinCompendium.js and dossierEngine.js', () => {
    expect(sha256File('../utils/jiuyinCompendium.js')).toBe(sha256File('../../../server/utils/jiuyinCompendium.js'));
    expect(sha256File('../utils/dossierEngine.js')).toBe(sha256File('../../../server/utils/dossierEngine.js'));
  });

  it('initializes empty playerDossier only for enableDossier / jiuyin_sandbox stories', () => {
    const normalInit = initGameState(getStoryDetail('cyberpunk'));
    expect(normalInit.gameState.playerDossier).toBeUndefined();

    const dossierStory = {
      id: 'custom_wuxia_dossier',
      title: '自定义卷宗剧本',
      description: '江湖试炼',
      enableDossier: true,
      globalAttributes: [{ key: 'hp', name: '气血', default: 100, min: 0, max: 100 }],
      npcTemplates: [],
      startNode: { text: '开局。', currentTime: '第1天', currentLocation: '金陵', questStatus: '历练', activeNpcs: [] }
    };
    const dossierInit = initGameState(dossierStory);
    expect(dossierInit.gameState.playerDossier).toEqual(createEmptyPlayerDossier());
  });

  it('injects compendium block, sanitizes mechanic leaks, merges dossierChanges + triggerGrants, and hides combatEval', async () => {
    const story = {
      id: 'custom_jiuyin_test',
      title: '九阴测试',
      description: '明代武侠',
      enableDossier: true,
      globalAttributes: [
        { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
        { key: 'gear', name: '兵刃', default: 35, min: 0, max: 200, hardMax: 2000 }
      ],
      npcTemplates: [],
      triggers: [
        {
          id: 'beggar_gift',
          name: '破庙赠招',
          once: true,
          conditions: { contains: ['破庙'] },
          prompt: '丐帮老者赠予降龙掌起手与老酒。',
          grantDossier: {
            addMartialArts: [{ id: 'xianglong_zhang', name: '降龙十八掌' }],
            addItems: [{ id: 'item_zhuyeqing', name: '竹叶青老酒', qty: 1 }]
          }
        }
      ],
      startNode: { text: '细雨微凉。', currentTime: '春分 午后', currentLocation: '城外破庙', questStatus: '历练', activeNpcs: [] }
    };
    const { gameState } = initGameState(story);

    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '你施展【实招】「云手推波」，以【架招】卸开来力，借太极拳的实招「揽雀尾」(第1层)震退恶徒，掌风阳刚却不显阳刚属性。',
              combatEval: { playerMoveType: 'real', enemyMoveType: 'parry', attrMatch: 'counter', note: '以实破架' },
              dossierChanges: {
                addMartialArts: [{ id: 'taiji_quan', name: '太极拳' }],
                addGears: [{ id: 'eq_bailian_sword', name: '百炼钢剑', slot: 'weapon', gearBonus: 90, autoEquip: true }]
              },
              attributeChanges: { player: { hp: -2 } },
              nextSuggestedChoices: ['收势调息']
            })
          }
        }]
      })
    });

    try {
      const result = await executeAction({
        playerInput: '走进破庙与武当弟子切磋太极拳',
        gameState,
        story,
        config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' },
        stance: 'normal'
      });

      expect(result.fateResult.tier).toBe('great_success');

      const directorPrompt = JSON.parse(fetchMock.mock.calls[0][1].body).messages[0].content;
      expect(directorPrompt).toContain('【主角当前行囊与已学摘要】');
      expect(directorPrompt).toContain('【当前机缘关联参考典籍】');
      expect(directorPrompt).toContain('combatEval');
      expect(directorPrompt).toContain('dossierChanges');
      expect(directorPrompt).toContain('实招、虚招、架招、怒招');

      expect(result.storyText).not.toMatch(/【实招】|【架招】|的实招|\(第1层\)|阳刚属性/);
      expect(result.storyText).toContain('太极拳');
      expect(result.storyText).toContain('掌风阳刚');
      expect(result.combatEval).toBeUndefined();
      const lastDirector = result.gameState.history[result.gameState.history.length - 1];
      expect(lastDirector.combatEval).toBeUndefined();

      // triggerGrants (降龙十八掌 + 竹叶青老酒) 与 dossierChanges (太极拳受单回合新学1门上限拦截，百炼钢剑自动装备) 合并生效
      expect(result.gameState.playerDossier.martialArts.map(a => a.id)).toEqual(['xianglong_zhang']);
      expect(result.gameState.playerDossier.bag.items.some(i => i.id === 'item_zhuyeqing' && i.qty === 1)).toBe(true);
      expect(result.gameState.playerDossier.equipment.weapon?.id).toBe('eq_bailian_sword');
      expect(result.gameState.playerAttributes.gear).toBe(125);
      expect(result.dossierGuardNotes.some(n => n.includes('单回合限额'))).toBe(true);

      // Tracker 仅附带一行只读账本摘要且不修改 playerDossier
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: JSON.stringify({ currentLocation: '城外破庙', activeNpcs: [] }) } }]
        })
      });
      const tracked = await fetchWorldStateTracker({
        playerInput: '收势调息',
        storyText: result.storyText,
        currentGameState: result.gameState,
        trackerConfig: {},
        mainConfig: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' }
      });
      const trackerPrompt = JSON.parse(fetchMock.mock.calls[1][1].body).messages[0].content;
      expect(trackerPrompt).toContain('主角只读武学行囊摘要');
      expect(trackerPrompt).toContain('降龙十八掌');
      expect(trackerPrompt).toContain('百炼钢剑');
      expect(tracked.playerDossier).toBeUndefined();
    } finally {
      randomSpy.mockRestore();
      fetchMock.mockRestore();
    }
  });

  it('strips newly acquired martial arts and gear rewards on failure fate roll', async () => {
    const story = {
      id: 'jiuyin_sandbox',
      title: '九阴残卷',
      description: '明代武侠',
      enableDossier: true,
      globalAttributes: [
        { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
        { key: 'gear', name: '兵刃', default: 35, min: 0, max: 200, hardMax: 2000 }
      ],
      npcTemplates: [],
      triggers: [
        {
          id: 'fail_grant',
          name: '险地奇遇',
          once: true,
          conditions: { contains: ['硬闯'] },
          prompt: '强闯禁地。',
          grantDossier: { addItems: [{ id: 'item_jinchuang', name: '金创伤药', qty: 1 }] }
        }
      ],
      startNode: { text: '夜色沉沉。', currentTime: '子时', currentLocation: '破庙', questStatus: '历练', activeNpcs: [] }
    };
    const { gameState } = initGameState(story);

    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '你硬闯失手，反被震退。',
              dossierChanges: {
                addMartialArts: [{ id: 'luohan_quan', name: '罗汉拳' }],
                addGears: [{ id: 'eq_bailian_sword', name: '百炼钢剑', slot: 'weapon', gearBonus: 90, autoEquip: true }]
              },
              nextSuggestedChoices: ['撤退']
            })
          }
        }]
      })
    });

    try {
      const result = await executeAction({
        playerInput: '拔刀硬闯禁地',
        gameState,
        story,
        config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' },
        stance: 'reckless'
      });

      expect(result.fateResult.tier).toBe('failure');
      expect(result.gameState.playerDossier).toEqual(createEmptyPlayerDossier());
      expect(result.gameState.playerAttributes.gear).toBe(35);
      expect(result.dossierGuardNotes.some(n => n.includes('下签禁获'))).toBe(true);
    } finally {
      randomSpy.mockRestore();
      fetchMock.mockRestore();
    }
  });

  it('persists normalized currentChoices in initGameState and sanitizes/caps executeAction choices on success & fallback', async () => {
    const story = {
      id: 'custom_choices_dossier_test',
      title: '选项持久化测试',
      description: '明代武侠',
      enableDossier: true,
      globalAttributes: [{ key: 'hp', name: '气血', default: 100, min: 0, max: 100 }],
      npcTemplates: [],
      startNode: {
        text: '细雨打湿青石板。',
        currentTime: '第1天 申时',
        currentLocation: '茶寮',
        questStatus: '探查线索',
        activeNpcs: [],
        choices: ['推门入茶寮', { text: '绕到后窗偷听' }]
      }
    };

    const init = initGameState(story);
    expect(init.choices).toEqual([
      { text: '推门入茶寮' },
      { text: '绕到后窗偷听' }
    ]);
    expect(init.gameState.currentChoices).toEqual(init.choices);

    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '茶寮内烛火微晃，几名江湖客低声交谈。',
              nextSuggestedChoices: [
                '   ',
                '【实招】',
                '施展【实招】「云手」(第1层)',
                { text: '暗运阳刚属性推开木门', tag: 'probe' },
                '借问路之名上前搭话',
                '第四条超出上限应被截断'
              ]
            })
          }
        }]
      })
    });

    try {
      const successResult = await executeAction({
        playerInput: '推门入茶寮',
        gameState: init.gameState,
        story,
        config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' }
      });

      const directorPrompt = JSON.parse(fetchMock.mock.calls[0][1].body).messages[0].content;
      expect(directorPrompt).toContain('nextSuggestedChoices');
      expect(directorPrompt).toContain('22 字以内');

      expect(successResult.isFallback).toBe(false);
      expect(successResult.choices).toEqual([
        { text: '施展「云手」' },
        { text: '暗运刚猛劲力推开木门', tag: 'probe' },
        { text: '借问路之名上前搭话' }
      ]);
      expect(successResult.gameState.currentChoices).toEqual(successResult.choices);
      expect(successResult.nextSuggestedChoices).toEqual([
        '施展「云手」',
        '暗运刚猛劲力推开木门',
        '借问路之名上前搭话'
      ]);

      const fallbackResult = await executeAction({
        playerInput: '继续试探',
        gameState: successResult.gameState,
        story,
        config: { apiKey: '' }
      });

      expect(fallbackResult.isFallback).toBe(true);
      expect(fallbackResult.choices).toEqual([
        { text: '观察四周环境' },
        { text: '小心警惕地前行' }
      ]);
      expect(fallbackResult.gameState.currentChoices).toEqual(fallbackResult.choices);
      expect(fallbackResult.nextSuggestedChoices).toEqual(['观察四周环境', '小心警惕地前行']);
    } finally {
      randomSpy.mockRestore();
      fetchMock.mockRestore();
    }
  });
});
