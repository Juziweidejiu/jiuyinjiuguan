/* @vitest-environment jsdom */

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
  executeAction,
  useOfflineDossierItem,
  previewStandaloneNeigongRespec,
  respecStandaloneNeigong,
  getOfflineCodexOverlay,
  promoteOfflineCodexEntry,
  deleteOfflineCodexEntry,
  deployStandaloneAbodeFormation,
  plantStandaloneAbodeHerb,
  harvestStandaloneAbodeHerb,
  buyOfflineMarketListing,
  sellOfflineDossierAsset,
  bidOfflineAuctionLot,
  passOfflineAuctionLot,
  consignOfflineAuctionLot,
  giftOfflineAssetToNpc
} from './standaloneEngine';
import { createEmptyPlayerDossier } from '../utils/dossierEngine';
import * as clientChaosEngine from '../utils/chaosEngine';
import * as serverChaosEngine from '../../../server/utils/chaosEngine';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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
    expect(directorSystemPrompt).toContain('"disposition":"wary"');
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

  it('verifies single-source isomorphism for jiuyinCompendium.js and dossierEngine.js', async () => {
    for (const name of ['jiuyinCompendium', 'dossierEngine']) {
      const sharedPath = path.resolve(__dirname, `../../../shared/${name}.js`);
      expect(fs.existsSync(sharedPath)).toBe(true);
      expect(fs.readFileSync(sharedPath, 'utf8').trim().length).toBeGreaterThan(0);
    }

    const [clientCompendium, serverCompendium, clientDossier, serverDossier] = await Promise.all([
      import('../utils/jiuyinCompendium.js'),
      import('../../../server/utils/jiuyinCompendium.js'),
      import('../utils/dossierEngine.js'),
      import('../../../server/utils/dossierEngine.js')
    ]);

    for (const [clientMod, serverMod] of [
      [clientCompendium, serverCompendium],
      [clientDossier, serverDossier]
    ]) {
      const clientKeys = Object.keys(clientMod).sort();
      const serverKeys = Object.keys(serverMod).sort();
      expect(clientKeys.length).toBeGreaterThan(0);
      expect(clientKeys).toEqual(serverKeys);
      for (const key of clientKeys) {
        expect(clientMod[key]).toBe(serverMod[key]);
      }
    }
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
      expect(trackerPrompt).toContain('主角武学与行囊只读摘要');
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

  it('settles useOfflineDossierItem deterministically and caps pendingItemEvents to 3', () => {
    const story = getStoryDetail('jiuyin_mortal');
    const { gameState } = initGameState(story);
    expect(gameState.activeBuffs).toEqual([]);
    expect(gameState.pendingItemEvents).toEqual([]);

    const missingRes = useOfflineDossierItem(gameState, 'non_existent_item');
    expect(missingRes.ok).toBe(false);
    expect(missingRes.reason).toContain('未找到');

    gameState.playerAttributes.hp = 60;
    gameState.playerAttributes.injury = 20;
    gameState.playerDossier.bag.items = [
      {
        id: 'item_jinchuang',
        name: '金创伤药',
        category: 'consumable',
        useMode: 'instant',
        qty: 2,
        req: {},
        effects: { attrDelta: { hp: 25, injury: -10 }, nextRollBuff: null, unlockArtId: null },
        narrativeCue: '敷上药粉，伤口清凉止血。'
      },
      {
        id: 'item_smoke_bomb',
        name: '石灰迷烟包',
        category: 'consumable',
        useMode: 'combat_buff',
        qty: 3,
        req: {},
        effects: { attrDelta: {}, nextRollBuff: { rollMod: 2, tag: '迷烟掩护' }, unlockArtId: null },
        narrativeCue: '袖中扣紧药包，随时可扬尘脱身。'
      }
    ];

    const res1 = useOfflineDossierItem(gameState, 'item_jinchuang');
    expect(res1.ok).toBe(true);
    expect(res1.gameState.playerAttributes.hp).toBe(85);
    expect(res1.gameState.playerAttributes.injury).toBe(10);
    expect(res1.gameState.playerDossier.bag.items.find(i => i.id === 'item_jinchuang')?.qty).toBe(1);
    expect(res1.itemEvent).toContain('金创伤药');
    expect(res1.gameState.pendingItemEvents.length).toBe(1);

    const res2 = useOfflineDossierItem(res1.gameState, 'item_smoke_bomb');
    expect(res2.ok).toBe(true);
    expect(res2.gameState.activeBuffs.length).toBe(1);
    expect(res2.gameState.activeBuffs[0].rollMod).toBe(2);
    expect(res2.gameState.activeBuffs[0].actionClass).toBe('all');
    expect(res2.gameState.pendingItemEvents.length).toBe(2);

    const res3 = useOfflineDossierItem(res2.gameState, 'item_smoke_bomb');
    const res4 = useOfflineDossierItem(res3.gameState, 'item_smoke_bomb');
    expect(res4.ok).toBe(true);
    expect(res4.gameState.pendingItemEvents.length).toBe(3);
    expect(res4.gameState.pendingItemEvents[0]).toContain('石灰迷烟包');
  });

  it('reads, promotes, deletes offline codex overlay safely and merges NPCs on initGameState', () => {
    // 1. Safe fallback when localStorage is unavailable
    vi.stubGlobal('localStorage', undefined);
    const noStorageOverlay = getOfflineCodexOverlay('jiuyin_mortal');
    expect(noStorageOverlay).toEqual({
      storyId: 'jiuyin_mortal',
      updatedAt: '',
      npcs: [],
      equipment: [],
      items: []
    });

    // Stub clean in-memory localStorage for offline overlay persistence checks
    const store = {};
    vi.stubGlobal('localStorage', {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      clear: () => { Object.keys(store).forEach(k => delete store[k]); }
    });

    // 2. Reject invalid bucket or L0/L1 blacklisted terms
    expect(promoteOfflineCodexEntry('jiuyin_mortal', 'bad_bucket', { name: '甲' }).ok).toBe(false);
    expect(promoteOfflineCodexEntry('jiuyin_mortal', 'npcs', { name: '散修', bio: '灵气充盈欲筑基' }).ok).toBe(false);

    // 3. Promote NPC (strips session state, forces neutral/alive, normalizes codex_ prefix)
    const npcPromo = promoteOfflineCodexEntry('jiuyin_mortal', 'npcs', {
      id: 'dyn_ferryman',
      name: '渡口老陈',
      title: '摆渡人',
      sectId: 'none',
      tier: 'elite',
      quirk: '摇橹前必先吐一口浓痰试风向',
      teachableArts: ['五虎断门刀'],
      lootTags: ['船桨', '碎银'],
      bio: '太湖老船夫。',
      disposition: 'hostile',
      status: 'dead',
      innerThought: '不应保留',
      location: '码头'
    });
    expect(npcPromo.ok).toBe(true);
    expect(npcPromo.entry.id).toBe('codex_dyn_ferryman');
    expect(npcPromo.entry.tier).toBe('adept');
    expect(npcPromo.entry.disposition).toBe('neutral');
    expect(npcPromo.entry.status).toBe('alive');
    expect(npcPromo.entry.innerThought).toBeUndefined();
    expect(npcPromo.entry.location).toBeUndefined();

    // Promote item & equipment
    const eqPromo = promoteOfflineCodexEntry('jiuyin_mortal', 'equipment', {
      id: 'eq_iron_staff',
      name: '熟铜短棍',
      slot: 'weapon',
      tier: '良品',
      stats: { weaponType: '棍棒', atk: 9, rollMod: 1, traits: ['固本'] }
    });
    expect(eqPromo.ok).toBe(true);
    expect(eqPromo.entry.id).toBe('codex_eq_iron_staff');

    const stored = getOfflineCodexOverlay('jiuyin_mortal');
    expect(stored.npcs.length).toBe(1);
    expect(stored.equipment.length).toBe(1);

    // 4. initGameState merges overlay NPCs off-stage without overwriting template IDs
    const customStory = {
      id: 'jiuyin_mortal',
      title: '测试剧本',
      description: '明代江湖',
      enableDossier: true,
      globalAttributes: [{ key: 'hp', name: '气血', default: 100, min: 0, max: 100 }],
      npcTemplates: [
        { id: 'codex_dyn_ferryman', name: '主剧本已有同名同ID人物', disposition: 'friendly' }
      ],
      startNode: { text: '开局', currentTime: '第1天', currentLocation: '苏州', questStatus: '历练', activeNpcs: [] }
    };
    const promoSecond = promoteOfflineCodexEntry('jiuyin_mortal', 'npcs', {
      id: 'codex_dyn_smith',
      name: '范铁匠',
      bio: '隐居打铁'
    });
    expect(promoSecond.ok).toBe(true);

    const init = initGameState(customStory);
    expect(init.gameState.npcs.codex_dyn_ferryman.name).toBe('主剧本已有同名同ID人物');
    expect(init.gameState.npcs.codex_dyn_smith).toBeDefined();
    expect(init.gameState.npcs.codex_dyn_smith.disposition).toBe('neutral');
    expect(init.gameState.activeNpcs).not.toContain('codex_dyn_smith');
    expect(init.gameState.activeBuffs).toEqual([]);
    expect(init.gameState.pendingItemEvents).toEqual([]);

    // 5. Delete entry
    const delRes = deleteOfflineCodexEntry('jiuyin_mortal', 'equipment', 'codex_eq_iron_staff');
    expect(delRes.ok).toBe(true);
    expect(getOfflineCodexOverlay('jiuyin_mortal').equipment.length).toBe(0);
  });

  it('preserves Chinese characters in offline codex dynamic IDs without collapsing or overwriting', () => {
    const store = {};
    vi.stubGlobal('localStorage', {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      clear: () => { Object.keys(store).forEach(k => delete store[k]); }
    });
    const eq1 = promoteOfflineCodexEntry('jiuyin_mortal', 'equipment', {
      id: 'dyn_eq_玄铁重剑',
      name: '玄铁重剑',
      slot: 'weapon',
      tier: '奇珍',
      stats: { atk: 24, rollMod: 2 }
    });
    const eq2 = promoteOfflineCodexEntry('jiuyin_mortal', 'equipment', {
      id: 'dyn_eq_青钢短刀',
      name: '青钢短刀',
      slot: 'weapon',
      tier: '良品',
      stats: { atk: 10, rollMod: 1 }
    });

    expect(eq1.ok).toBe(true);
    expect(eq2.ok).toBe(true);
    expect(eq1.entry.id).toBe('codex_dyn_eq_玄铁重剑');
    expect(eq2.entry.id).toBe('codex_dyn_eq_青钢短刀');
    expect(eq1.entry.id.slice(6)).toBe('dyn_eq_玄铁重剑');
    expect(eq2.entry.id.slice(6)).toBe('dyn_eq_青钢短刀');

    const it1 = promoteOfflineCodexEntry('jiuyin_mortal', 'items', {
      id: 'dyn_item_玉露丸',
      name: '玉露丸',
      category: 'consumable',
      useMode: 'instant'
    });
    const it2 = promoteOfflineCodexEntry('jiuyin_mortal', 'items', {
      id: 'dyn_item_百草膏',
      name: '百草膏',
      category: 'consumable',
      useMode: 'instant'
    });

    expect(it1.ok).toBe(true);
    expect(it2.ok).toBe(true);
    expect(it1.entry.id).toBe('codex_dyn_item_玉露丸');
    expect(it2.entry.id).toBe('codex_dyn_item_百草膏');

    const stored = getOfflineCodexOverlay('jiuyin_mortal');
    expect(stored.equipment.length).toBe(2);
    expect(stored.items.length).toBe(2);
  });

  it('executeAction consumes activeBuffs, injects/clears pendingItemEvents & budget prompt, and settles guaranteedGain/recklessCost/sectPenalties', async () => {
    const story = {
      id: 'jiuyin_mortal',
      title: '江湖草莽测试',
      description: '明代写实武侠',
      enableDossier: true,
      globalAttributes: [
        { key: 'hp', name: '气血', default: 100, min: 0, max: 100, hardMax: 5000 },
        { key: 'injury', name: '内伤', default: 0, min: 0, max: 100 },
        { key: 'neili', name: '内力', default: 25, min: 0, max: 100, hardMax: 1000 },
        { key: 'comprehension', name: '悟性', default: 5, min: 0, max: 200 },
        { key: 'gear', name: '兵刃', default: 0, min: 0, max: 200, hardMax: 2000 },
        { key: 'notoriety', name: '江湖风声', default: 0, min: 0, max: 100 }
      ],
      npcTemplates: [],
      startNode: { text: '暮色沉沉。', currentTime: '第1天 戌时', currentLocation: '苏州城郊', questStatus: '求生', activeNpcs: [] }
    };
    const { gameState } = initGameState(story);
    gameState.playerDossier.sectProfile = {
      sectId: 'shaolin',
      sectName: '少林派',
      rank: '外门弟子',
      contribution: 20,
      status: 'active',
      formerSects: []
    };
    gameState.playerDossier.equipment.weapon = {
      id: 'eq_test_blade',
      name: '精铁短刀',
      slot: 'weapon',
      tier: '良品',
      gearBonus: 40,
      stats: { weaponType: '刀法', atk: 10, rollMod: 1, traits: ['利刃'] }
    };
    gameState.playerDossier.bag.items = [
      {
        id: 'item_wine_buff',
        name: '壮胆烧刀子',
        category: 'consumable',
        useMode: 'combat_buff',
        qty: 1,
        req: {},
        effects: { attrDelta: {}, nextRollBuff: { rollMod: 2, tag: '烈酒壮胆' }, unlockArtId: null },
        narrativeCue: '一口烈酒入喉，胆气陡生。'
      }
    ];

    const used = useOfflineDossierItem(gameState, 'item_wine_buff');
    expect(used.ok).toBe(true);
    expect(used.gameState.activeBuffs.length).toBe(1);
    expect(used.gameState.pendingItemEvents.length).toBe(1);

    // 1. 搏命上签：验证 consumedBuffIds 剔除、derivedStats 生效、Prompt 注入、pendingItemEvents 清空、recklessCost 扣减
    vi.spyOn(Math, 'random').mockReturnValue(0.95); // 6+6=12 crit great_success
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '你借烈酒余劲拔刀破围，刀锋震退来敌，自身亦气血翻涌。',
              attributeChanges: {},
              nextSuggestedChoices: ['收刀调息']
            })
          }
        }]
      })
    });

    const res1 = await executeAction({
      playerInput: '拔刀强攻围堵山门的恶徒',
      gameState: used.gameState,
      story,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' },
      stance: 'reckless'
    });

    const prompt1 = JSON.parse(fetchMock.mock.calls[0][1].body).messages[0].content;
    expect(prompt1).toContain('壮胆烧刀子');
    expect(prompt1).toContain('少林派');
    expect(prompt1).toContain('攻+10');
    expect(prompt1).toContain('四档器物与动态人物预算铁律');

    expect(res1.fateResult.consumedBuffIds.length).toBe(1);
    expect(res1.fateResult.modifierBreakdown.some(m => m.label === '兵刃态势' && m.value === 1)).toBe(true);
    expect(res1.gameState.activeBuffs).toEqual([]);
    expect(res1.gameState.pendingItemEvents).toEqual([]);
    // recklessCost (hp -8, injury +5) + crit guaranteedGain (comprehension +2)
    expect(res1.gameState.playerAttributes.hp).toBe(92);
    expect(res1.gameState.playerAttributes.injury).toBe(5);
    expect(res1.gameState.playerAttributes.comprehension).toBe(7);

    // 2. 叛师动作：验证 sectPenalties 结算 notoriety +25 与 清理门户 worldClocks
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '你扯下僧衣转身离寺，从此与少林再无瓜葛。',
              dossierChanges: {
                sectChange: { action: 'betray' }
              },
              nextSuggestedChoices: ['连夜南下避风头']
            })
          }
        }]
      })
    });

    const res2 = await executeAction({
      playerInput: '在山门前当众叛师离去',
      gameState: res1.gameState,
      story,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' },
      stance: 'normal'
    });

    expect(res2.gameState.playerDossier.sectProfile.status).toBe('traitor');
    expect(res2.gameState.playerAttributes.notoriety).toBe(25);
    const sectClock = res2.clockEvents.worldClocks.find(c => c.title.includes('清理门户'));
    expect(sectClock).toBeDefined();
    expect(sectClock.segments).toBe(6);
    expect(sectClock.progress).toBe(1);
  });

  it('supports fanren_xiuxian offline init, action, pill/talisman usage, and promoteOfflineCodexEntry', async () => {
    const store = {};
    vi.stubGlobal('localStorage', {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      clear: () => { Object.keys(store).forEach(k => delete store[k]); }
    });

    // 1. Offline init
    const story = getStoryDetail('fanren_xiuxian');
    expect(story.id).toBe('fanren_xiuxian');
    expect(story.genre).toBe('xianxia');

    const init = initGameState(story);
    expect(init.gameState.storyId).toBe('fanren_xiuxian');
    expect(init.gameState.genre).toBe('xianxia');
    expect(Object.keys(init.gameState.playerAttributes).length).toBe(10);
    expect(init.gameState.playerAttributes.lingli).toBe(40);
    expect(init.gameState.playerAttributeMax.lingli).toBe(40);
    expect(Object.keys(init.gameState.npcs).length).toBe(14);
    expect(init.choices.length).toBe(3);
    expect(init.gameState.worldClocks.length).toBe(2);
    expect(init.gameState.worldClocks.some(c => c.id === 'clock_blood_mist')).toBe(true);
    expect(init.gameState.worldClocks.some(c => c.id === 'clock_demon_invasion')).toBe(true);
    expect(init.gameState.playerDossier).toBeDefined();

    // 2. Offline promoteOfflineCodexEntry: isolates xianxia vs wuxia blacklist & supports 4 xianxia gear tiers
    const wuxiaBlocked = promoteOfflineCodexEntry('jiuyin_mortal', 'items', {
      name: '下品灵石',
      summary: '蕴含灵气，可助筑基。'
    });
    expect(wuxiaBlocked.ok).toBe(false);

    const xianxiaBlocked = promoteOfflineCodexEntry('fanren_xiuxian', 'items', {
      name: '系统面板抽奖券',
      summary: '恭喜宿主签到'
    });
    expect(xianxiaBlocked.ok).toBe(false);

    const npcPromo = promoteOfflineCodexEntry('fanren_xiuxian', 'npcs', {
      id: 'codex_zhao_san',
      name: '赵三',
      tier: '筑基期',
      sectId: 'qingshuanggu',
      bio: '青霜谷外门筑基执事，携灵石与青竹飞剑行于坊市。'
    });
    expect(npcPromo.ok).toBe(true);
    expect(npcPromo.entry.tier).toBe('adept');

    const gearPromo = promoteOfflineCodexEntry('fanren_xiuxian', 'equipment', {
      id: 'codex_qingfeng_fubao',
      name: '青元飞剑符宝',
      slot: 'weapon',
      tier: '伪法宝',
      stats: { atk: 20, rollMod: 2 },
      summary: '筑基修士炼制，需灵石催动。'
    });
    expect(gearPromo.ok).toBe(true);
    expect(gearPromo.entry.tier).toBe('符宝');

    const pillPromo = promoteOfflineCodexEntry('fanren_xiuxian', 'items', {
      id: 'codex_zhuji_lingye',
      name: '筑基灵液',
      category: '丹药',
      effects: { attrDelta: { neili: 12 } },
      summary: '辅助炼气修士冲击筑基的灵药。'
    });
    expect(pillPromo.ok).toBe(true);
    expect(pillPromo.entry.category).toBe('consumable');

    // 3. Offline executeAction: injects fanren prompt, keeps xianxia gear/pills, blocks system/greasy terms
    vi.spyOn(Math, 'random').mockReturnValue(0.7);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '青松小院内灵石微亮，你御使青锋飞剑吐纳灵气，丹田渐厚，离筑基又近一寸。',
              attributeChanges: { player: { neili: 5 } },
              dossierChanges: {
                addNeigong: [
                  { id: 'ng_sys_bad', name: '系统面板神功', sect: '散修', summary: '恭喜宿主签到' }
                ],
                addGears: [
                  {
                    id: 'dyn_eq_qingfeng',
                    name: '青锋飞剑',
                    slot: 'weapon',
                    tier: '上品法器',
                    stats: { weaponType: '飞剑', atk: 12, rollMod: 1, traits: ['聚灵'] },
                    summary: '吐纳灵气的青竹飞剑'
                  }
                ],
                addItems: [
                  { id: 'pill_huanglong', name: '黄龙丹', qty: 1 },
                  { id: 'tal_huodan', name: '火弹符', qty: 1 },
                  { id: 'dyn_item_bad_sys', name: '恭喜宿主大礼包', category: 'consumable', summary: '签到奖励' }
                ]
              },
              newNpc: {
                id: 'dyn_xiu_li',
                name: '李二狗',
                description: '坊市炼丹散修。',
                disposition: 'neutral',
                tier: '筑基后期',
                sectId: 'baiyaotang',
                status: { 好感度: 55 }
              },
              nextSuggestedChoices: ['服下黄龙丹打坐', '激发火弹符试招', '逛青松早市']
            })
          }
        }]
      })
    });

    const actionRes = await executeAction({
      playerInput: '在青松小院内打坐吐纳，擦拭青竹飞剑',
      gameState: init.gameState,
      story,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' }
    });

    expect(actionRes.isFallback).toBe(false);
    const directorPrompt = JSON.parse(fetchMock.mock.calls[0][1].body).messages[0].content;
    expect(directorPrompt).toContain('问道凡尘·百宝图录与境界约束');
    expect(directorPrompt).toContain('单宗门锁');
    expect(directorPrompt).toContain('下品法器/中品法器/上品法器/符宝/法宝');
    expect(directorPrompt).not.toContain('当前机缘关联参考典籍');

    expect(actionRes.storyText).toContain('灵石');
    expect(actionRes.storyText).toContain('飞剑');
    expect(actionRes.storyText).toContain('筑基');

    const bagGears = actionRes.gameState.playerDossier.bag.gears;
    const bagItems = actionRes.gameState.playerDossier.bag.items;
    expect(bagGears.some(g => g.name === '青锋飞剑' && g.tier === '上品法器')).toBe(true);
    expect(bagItems.some(i => i.id === 'pill_huanglong' && i.name === '黄龙丹')).toBe(true);
    expect(bagItems.some(i => i.id === 'tal_huodan' && i.name === '火弹符')).toBe(true);
    expect(actionRes.gameState.playerDossier.neigong.learned.some(n => n.name.includes('系统面板'))).toBe(false);
    expect(bagItems.some(i => i.name.includes('恭喜宿主'))).toBe(false);
    expect(actionRes.gameState.npcs.dyn_xiu_li.tier).toBe('adept');

    // 4. Offline pill & talisman usage
    const neiliBefore = actionRes.gameState.playerAttributes.neili;
    const pillUse = useOfflineDossierItem(actionRes.gameState, 'pill_huanglong');
    expect(pillUse.ok).toBe(true);
    expect(pillUse.gameState.playerAttributes.neili).toBe(neiliBefore);
    expect(pillUse.gameState.pendingRefinement?.neili).toBe(8);
    expect(pillUse.gameState.playerAttributes.injury).toBe(4);
    expect(pillUse.itemEvent).toContain('黄龙丹');
    expect(pillUse.itemEvent).toContain('药力待炼化(修为+8)');

    const talUse = useOfflineDossierItem(pillUse.gameState, 'tal_huodan');
    expect(talUse.ok).toBe(true);
    expect(talUse.gameState.activeBuffs.some(b => b.sourceItemId === 'tal_huodan' && b.rollMod === 1)).toBe(true);
    expect(talUse.gameState.pendingItemEvents.length).toBe(2);
  });

  it('FIX-011: auto-uses mentioned combat talismans without false positives or T05 trigger misfire', async () => {
    const story = getStoryDetail('fanren_xiuxian');
    expect(story).toBeTruthy();

    const makeMockFetch = () => vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '青松巷口灵光一闪，护盾与火弹先后激射。',
              attributeChanges: {},
              nextSuggestedChoices: ['观察敌情', '收拢战利品']
            })
          }
        }]
      })
    });

    const buildReadyState = () => {
      const { gameState } = initGameState(story);
      gameState.playerDossier.bag.items = [
        { id: 'tal_qingmu_hudun', name: '轻木护盾符', category: 'consumable', qty: 2 },
        { id: 'tal_huodan', name: '火弹符', category: 'consumable', qty: 2 }
      ];
      return gameState;
    };

    // 1. 斗法激发双符：自动扣减各 1 张、2 条 buff 生效并被本轮检定消费，且不误触 T05
    const combatInput = '激发轻木护盾符硬抗反打火弹符';
    const combatState = buildReadyState();
    const triggerCheck = evaluateActiveTriggers(combatState, story, combatInput);
    expect(triggerCheck.matchedTriggers.some(t => t.id === 'T05_alchemy_talisman_craft')).toBe(false);

    const combatFetch = makeMockFetch();
    vi.stubGlobal('fetch', combatFetch);
    const combatRes = await executeAction({
      playerInput: combatInput,
      gameState: combatState,
      story,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' }
    });
    expect(combatRes.isFallback).toBe(false);
    expect(combatRes.fateResult.actionClass).toBe('conflict');
    expect(combatRes.fateResult.consumedBuffIds.length).toBe(2);
    expect(combatRes.fateResult.modifierBreakdown.some(b => b.label === '轻木护盾' && b.value === 1)).toBe(true);
    expect(combatRes.fateResult.modifierBreakdown.some(b => b.label === '火弹符攻伐' && b.value === 1)).toBe(true);
    expect(combatRes.gameState.playerDossier.bag.items.find(i => i.id === 'tal_qingmu_hudun')?.qty).toBe(1);
    expect(combatRes.gameState.playerDossier.bag.items.find(i => i.id === 'tal_huodan')?.qty).toBe(1);
    expect(combatRes.gameState.activeBuffs).toEqual([]);
    const combatPrompt = JSON.parse(combatFetch.mock.calls[0][1].body).messages[0].content;
    expect(combatPrompt).toContain('切勿在 dossierChanges.consumeItems 中重复扣除');
    expect(combatPrompt).not.toContain('T05_百艺开炉画符');

    // 2. 画符与购买场景绝不误扣行囊中已有火弹符
    for (const nonUseInput of ['在院内执笔画一张火弹符', '去百宝阁买一张火弹符']) {
      vi.stubGlobal('fetch', makeMockFetch());
      const nonUseState = buildReadyState();
      const res = await executeAction({
        playerInput: nonUseInput,
        gameState: nonUseState,
        story,
        config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' }
      });
      expect(res.gameState.playerDossier.bag.items.find(i => i.id === 'tal_huodan')?.qty).toBe(2);
      expect(res.fateResult.consumedBuffIds).toEqual([]);
    }

    // 3. 激发小聚灵阵打坐吐纳仍判 craft，不被误判为 conflict
    vi.stubGlobal('fetch', makeMockFetch());
    const cultRes = await executeAction({
      playerInput: '激发小聚灵阵打坐吐纳',
      gameState: buildReadyState(),
      story,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1' }
    });
    expect(cultRes.fateResult.actionClass).toBe('craft');
    expect(cultRes.fateResult.isTraining).toBe(true);
  });

  it('red-team: previewStandaloneNeigongRespec & respecStandaloneNeigong enforce keepRate, majorFloor, peakNeili, and requirements', () => {
    const story = getStoryDetail('fanren_xiuxian');
    const baseState = {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { neili: 110, karma: 10, injury: 2 },
      playerAttributeMax: { neili: 300, injury: 100, karma: 100 },
      activeBuffs: [],
      pendingItemEvents: [],
      playerDossier: {
        martialArts: [],
        neigong: {
          activeId: 'art_qingmu_changchun',
          learned: [
            { id: 'art_qingmu_changchun', name: '青木长春诀', layer: 7 },
            { id: 'art_kurong_shengsheng', name: '枯荣生生经', layer: 1 },
            { id: 'art_baigu_huamo', name: '白骨化魔经', layer: 1 }
          ]
        },
        equipment: { weapon: null, armor: null, accessory: null },
        bag: { gears: [], items: [] }
      }
    };

    // 1) 不满足 minKarma: 30 时预览与执行均拦截
    const blockedPreview = previewStandaloneNeigongRespec(story, baseState, 'art_baigu_huamo');
    expect(blockedPreview.ok).toBe(false);
    expect(blockedPreview.reason).toContain('煞气不足');
    const blockedExec = respecStandaloneNeigong(story, baseState, 'art_baigu_huamo');
    expect(blockedExec.ok).toBe(false);
    expect(blockedExec.gameState.playerDossier.neigong.activeId).toBe('art_qingmu_changchun');

    // 2) 同源转修：筑基 110 折算 85%=93，触发大境界保底 100，赐重修根基厚实 Buff，记录 peakNeili=110
    const samePreview = previewStandaloneNeigongRespec(story, baseState, 'art_kurong_shengsheng');
    expect(samePreview.ok).toBe(true);
    expect(samePreview.type).toBe('same');
    expect(samePreview.majorFloor).toBe(100);
    expect(samePreview.nextNeili).toBe(100);
    expect(samePreview.grantRootBuff).toBe(true);

    const sameExec = respecStandaloneNeigong(story, baseState, 'art_kurong_shengsheng');
    expect(sameExec.ok).toBe(true);
    expect(sameExec.gameState.playerDossier.neigong.activeId).toBe('art_kurong_shengsheng');
    expect(sameExec.gameState.playerAttributes.neili).toBe(100);
    expect(sameExec.gameState.peakNeili).toBe(110);
    expect(sameExec.gameState.activeBuffs.some((b) => b.tag === '重修根基厚实' && b.rollMod === 1)).toBe(true);
  });

  it('Wave 4 QA: deployStandaloneAbodeFormation, plantStandaloneAbodeHerb, harvestStandaloneAbodeHerb offline flows & non-xianxia guard', () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const wuxiaStory = getStoryDetail('jiuyin_mortal');

    // 1) 非修仙剧本全部拒绝
    const wuxiaInit = initGameState(wuxiaStory);
    expect(deployStandaloneAbodeFormation('jiuyin_mortal', { gameState: wuxiaInit.gameState, story: wuxiaStory, formationName: '测试阵' }).ok).toBe(false);
    expect(plantStandaloneAbodeHerb('jiuyin_mortal', { gameState: wuxiaInit.gameState, story: wuxiaStory, slotIndex: 0, seedId: 'seed_huangling' }).ok).toBe(false);
    expect(harvestStandaloneAbodeHerb('jiuyin_mortal', { gameState: wuxiaInit.gameState, story: wuxiaStory, slotIndex: 0 }).ok).toBe(false);

    // 2) 修仙剧本：耗阵盘布阵（扣 qty） + 阵诀扣 3 灵石 + 灵石不足拦截
    const { gameState } = initGameState(xianxiaStory);
    gameState.playerAttributes.silver = 5;
    gameState.playerDossier.bag.items = [
      { id: 'array_xiaojuling', name: '小聚灵阵盘', category: 'formation', qty: 2, tier: 1 },
      { id: 'mat_huanglingcao', name: '黄灵草', category: 'curio', qty: 1 }
    ];
    gameState.playerDossier.blueprints = [
      { id: 'bp_conceal', name: '隔绝敛气阵诀', kind: 'formation', summary: '隐匿气息' }
    ];

    const depItem = deployStandaloneAbodeFormation('fanren_xiuxian', {
      gameState,
      story: xianxiaStory,
      itemId: 'array_xiaojuling'
    });
    expect(depItem.ok).toBe(true);
    expect(depItem.gameState.abode.formations.length).toBe(1);
    expect(depItem.gameState.abode.formations[0].role).toBe('gather');
    expect(depItem.gameState.playerDossier.bag.items.find((i) => i.id === 'array_xiaojuling')?.qty).toBe(1);

    const depBp = deployStandaloneAbodeFormation('fanren_xiuxian', {
      gameState: depItem.gameState,
      story: xianxiaStory,
      blueprintId: 'bp_conceal'
    });
    expect(depBp.ok).toBe(true);
    expect(depBp.gameState.playerAttributes.silver).toBe(2); // 5 - 3
    expect(depBp.gameState.abode.formations.length).toBe(2);

    // 灵石不足无法用阵诀布阵
    const lowSilverState = JSON.parse(JSON.stringify(depItem.gameState));
    lowSilverState.playerAttributes.silver = 1;
    const depPoor = deployStandaloneAbodeFormation('fanren_xiuxian', {
      gameState: lowSilverState,
      story: xianxiaStory,
      blueprintId: 'bp_conceal'
    });
    expect(depPoor.ok).toBe(false);
    expect(depPoor.error).toContain('灵石不足');

    // 3) 播种：越档拦截（2阶紫猴花）+ 正常扣灵石播种
    const plantTierFail = plantStandaloneAbodeHerb('fanren_xiuxian', {
      gameState: depBp.gameState,
      story: xianxiaStory,
      slotIndex: 0,
      seedId: 'seed_zihou'
    });
    expect(plantTierFail.ok).toBe(false);
    expect(plantTierFail.error).toContain('最高仅能培育 1 阶');

    const plantOk = plantStandaloneAbodeHerb('fanren_xiuxian', {
      gameState: depBp.gameState,
      story: xianxiaStory,
      slotIndex: 0,
      seedId: 'seed_huangling'
    });
    expect(plantOk.ok).toBe(true);
    expect(plantOk.gameState.playerAttributes.silver).toBe(0); // 2 - 2
    expect(plantOk.gameState.abode.plots[0].seedId).toBe('seed_huangling');

    // 4) 采收：未成熟拦截 + 成熟后采收入袋与已有黄灵草合并数量
    const harvestEarly = harvestStandaloneAbodeHerb('fanren_xiuxian', {
      gameState: plantOk.gameState,
      story: xianxiaStory,
      slotIndex: 0
    });
    expect(harvestEarly.ok).toBe(false);
    expect(harvestEarly.error).toContain('尚未成熟');

    const matureState = JSON.parse(JSON.stringify(plantOk.gameState));
    matureState.abode.plots[0].elapsedTurns = matureState.abode.plots[0].growTurns;
    const harvestOk = harvestStandaloneAbodeHerb('fanren_xiuxian', {
      gameState: matureState,
      story: xianxiaStory,
      slotIndex: 0
    });
    expect(harvestOk.ok).toBe(true);
    expect(harvestOk.yieldItem.id).toBe('mat_huanglingcao');
    const mergedHerb = harvestOk.gameState.playerDossier.bag.items.find((i) => i.id === 'mat_huanglingcao');
    expect(mergedHerb.qty).toBe(1 + harvestOk.yieldItem.qty);
    expect(harvestOk.gameState.abode.plots[0].seedId).toBeNull();
    expect(harvestOk.gameState.abode.plots[0].soilFertility).toBe(60);
  });

  it('invokes backup gear from storage bag in xianxia turn: deducts 6 lingli and applies stats/traits to fate roll', async () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const makeState = () => {
      const { gameState } = initGameState(xianxiaStory);
      gameState.playerAttributes.lingli = 20;
      gameState.playerDossier.activeGears = [];
      gameState.playerDossier.equipment = { weapon: null, armor: null, accessory: null };
      gameState.playerDossier.bag.gears = [
        {
          id: 'eq_jinfu_blade',
          name: '金蚨子母刃',
          slot: 'weapon',
          tier: '上品法器',
          atk: 12,
          def: 4,
          traits: ['锋锐']
        }
      ];
      return gameState;
    };

    const capturedBodies = [];
    vi.stubGlobal('fetch', vi.fn(async (_url, opts) => {
      capturedBodies.push(String(opts?.body || ''));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                storyText: '剑光纵横，灵气激荡。',
                nextSuggestedChoices: ['乘胜追击', '收招蓄势']
              })
            }
          }]
        })
      };
    }));
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    const baselineRes = await executeAction({
      playerInput: '正面强攻面前的邪修',
      gameState: makeState(),
      story: xianxiaStory,
      config: { apiKey: 'test-key', baseUrl: 'https://mock.local/v1', modelName: 'mock-model' }
    });

    const invokedRes = await executeAction({
      playerInput: '催动储物袋中的金蚨子母刃强攻面前的邪修',
      gameState: makeState(),
      story: xianxiaStory,
      config: { apiKey: 'test-key', baseUrl: 'https://mock.local/v1', modelName: 'mock-model' }
    });

    expect(baselineRes.gameState.playerAttributes.lingli).toBe(20);
    expect(invokedRes.gameState.playerAttributes.lingli).toBe(14);
    expect(baselineRes.fateResult.requiresRoll).toBe(true);
    expect(invokedRes.fateResult.requiresRoll).toBe(true);
    expect(invokedRes.fateResult.total).toBeGreaterThan(baselineRes.fateResult.total);
    expect(invokedRes.fateResult.modifier).toBeGreaterThan(baselineRes.fateResult.modifier);
    expect(capturedBodies[1]).toContain('临阵祭出储物袋法器【金蚨子母刃】，耗灵力 -6');
  });

  it('does not deduct lingli or buff fate roll when lingli is below 6 for backup bag gear invocation', async () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const { gameState } = initGameState(xianxiaStory);
    gameState.playerAttributes.lingli = 4;
    gameState.playerDossier.activeGears = [];
    gameState.playerDossier.equipment = { weapon: null, armor: null, accessory: null };
    gameState.playerDossier.bag.gears = [
      {
        id: 'eq_jinfu_blade',
        name: '金蚨子母刃',
        slot: 'weapon',
        tier: '上品法器',
        atk: 12,
        def: 4,
        traits: ['锋锐']
      }
    ];

    let capturedBody = '';
    vi.stubGlobal('fetch', vi.fn(async (_url, opts) => {
      capturedBody = String(opts?.body || '');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                storyText: '灵力滞涩，法器未能出袋。',
                nextSuggestedChoices: ['后撤调息']
              })
            }
          }]
        })
      };
    }));
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    const res = await executeAction({
      playerInput: '催动储物袋中的金蚨子母刃攻向散修',
      gameState,
      story: xianxiaStory,
      config: { apiKey: 'test-key', baseUrl: 'https://mock.local/v1', modelName: 'mock-model' }
    });

    expect(res.gameState.playerAttributes.lingli).toBe(4);
    expect(capturedBody).toContain('灵力不足（需 6 点），未能临阵祭出储物袋法器【金蚨子母刃】');
  });
});

describe('FEAT-015 离线坊市与拍卖结算', () => {
  it('supports offline market buy and sell with silver, stock, dossier and eventSummary updates', () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const { gameState } = initGameState(xianxiaStory);
    expect(gameState.marketState).toBeDefined();
    expect(gameState.marketState.shops?.qingsong_baibaoge).toBeDefined();

    gameState.currentLocation = '青松坊市';
    gameState.playerAttributes.silver = 200;

    const shop = gameState.marketState.shops.qingsong_baibaoge;
    const listing = shop.staples.find((l) => l.stock > 0 && l.entryType === 'item') || shop.staples[0];
    expect(listing).toBeDefined();

    const buyRes = buyOfflineMarketListing(gameState, {
      shopId: 'qingsong_baibaoge',
      listingId: listing.listingId,
      qty: 1
    });

    expect(buyRes.ok).toBe(true);
    expect(buyRes.error).toBe('');
    expect(buyRes.eventSummary).toContain(listing.name);
    expect(buyRes.gameState.playerAttributes.silver).toBe(200 - listing.price);
    const updatedListing = buyRes.gameState.marketState.shops.qingsong_baibaoge.staples.find(
      (l) => l.listingId === listing.listingId
    );
    expect(updatedListing.stock).toBe(listing.stock - 1);
    expect(buyRes.gameState.marketState.pendingMarketEvents.length).toBeGreaterThan(0);

    const purchasedItem = buyRes.gameState.playerDossier.bag.items.find((it) => it.name === listing.name);
    const purchasedGear = buyRes.gameState.playerDossier.bag.gears.find((g) => g.name === listing.name);
    const assetType = purchasedItem ? 'item' : 'gear';
    const assetId = purchasedItem ? purchasedItem.id : purchasedGear?.id;
    expect(assetId).toBeTruthy();

    const silverBeforeSell = buyRes.gameState.playerAttributes.silver;
    const sellRes = sellOfflineDossierAsset(buyRes.gameState, {
      shopId: 'qingsong_baibaoge',
      assetType,
      assetId,
      qty: 1
    });

    expect(sellRes.ok).toBe(true);
    expect(sellRes.error).toBe('');
    expect(sellRes.eventSummary).toContain('售出');
    expect(sellRes.gameState.playerAttributes.silver).toBeGreaterThan(silverBeforeSell);
  });

  it('supports offline auction bidding and passing during open phase', () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const { gameState } = initGameState(xianxiaStory);
    const auction = gameState.marketState.auction;
    auction.phase = 'open';
    gameState.turnCount = auction.openTurn;
    gameState.currentLocation = auction.venueName;
    gameState.playerAttributes.silver = 5000;

    const firstLot = auction.lots[0];
    const secondLot = auction.lots[1];
    expect(firstLot).toBeDefined();
    expect(secondLot).toBeDefined();

    const maxNpcBid = Math.max(
      firstLot.startingPrice,
      ...(firstLot.bidders || []).map((b) => Number(b.maxBid) || 0)
    );
    const winningBid = maxNpcBid + firstLot.minStep;

    const bidRes = bidOfflineAuctionLot(gameState, {
      lotId: firstLot.lotId,
      bidAmount: winningBid
    });

    expect(bidRes.ok).toBe(true);
    expect(bidRes.won).toBe(true);
    expect(bidRes.eventSummary).toContain(firstLot.name);
    expect(bidRes.gameState.playerAttributes.silver).toBe(5000 - winningBid);
    expect(bidRes.gameState.marketState.auction.lots[0].status).toBe('sold');
    expect(bidRes.gameState.marketState.auction.lots[0].winner).toBe('主角');

    const passRes = passOfflineAuctionLot(bidRes.gameState, {
      lotId: secondLot.lotId
    });

    expect(passRes.ok).toBe(true);
    expect(passRes.error).toBe('');
    expect(passRes.eventSummary.length).toBeGreaterThan(0);
    expect(['sold', 'passed']).toContain(passRes.gameState.marketState.auction.lots[1].status);
  });

  it('advances market turn in executeAction, auto-claims consignment payout, and consumes old market events', async () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const { gameState } = initGameState(xianxiaStory);
    gameState.currentLocation = '青松坊市';
    gameState.playerAttributes.silver = 50;
    gameState.playerDossier.bag.gears.push({
      id: 'eq_test_consign_blade',
      name: '青云飞剑',
      slot: 'weapon',
      tier: '上品法器',
      atk: 14,
      def: 2,
      basePrice: 120,
      traits: ['锋锐']
    });

    const consignRes = consignOfflineAuctionLot(gameState, {
      assetType: 'gear',
      assetId: 'eq_test_consign_blade'
    });
    expect(consignRes.ok).toBe(true);
    expect(consignRes.gameState.marketState.pendingMarketEvents.length).toBeGreaterThan(0);

    // 将回合推进到当前拍卖会 closeTurn，下一次 executeAction（turnCount = closeTurn + 1）将触发结拍并自动领款
    const nextState = consignRes.gameState;
    nextState.turnCount = nextState.marketState.auction.closeTurn;

    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '坊市钟声回荡，本期拍卖会顺利落幕。',
              nextSuggestedChoices: ['清点灵石', '前往坊市']
            })
          }
        }]
      })
    })));
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    const actionRes = await executeAction({
      playerInput: '在茶楼静候拍卖会散场消息',
      gameState: nextState,
      story: xianxiaStory,
      config: { apiKey: 'test-key', baseUrl: 'https://mock.local/v1', modelName: 'mock-model' }
    });

    expect(actionRes.isFallback).toBe(false);
    expect(actionRes.gameState.marketState.pendingPayoutSilver).toBe(0);
    expect(actionRes.gameState.playerAttributes.silver).toBeGreaterThan(50);
    // 上回合寄拍事件已被消费，本回合只保留新产生的寄拍成交结算事件
    expect(actionRes.gameState.marketState.pendingMarketEvents.every((ev) => !ev.includes('寄拍于'))).toBe(true);
    expect(actionRes.gameState.marketState.pendingMarketEvents.some((ev) => ev.includes('青云飞剑'))).toBe(true);
  });

  it('keeps wuxia stories completely untouched with zero market intrusion', () => {
    const wuxiaStory = getStoryDetail('wuxia');
    const { gameState } = initGameState(wuxiaStory);
    expect(gameState.marketState).toBeUndefined();

    const buyRes = buyOfflineMarketListing(gameState, { shopId: 'qingsong_baibaoge', listingId: 'any', qty: 1 });
    const sellRes = sellOfflineDossierAsset(gameState, { shopId: 'qingsong_baibaoge', assetType: 'item', assetId: 'any', qty: 1 });
    const bidRes = bidOfflineAuctionLot(gameState, { lotId: 'any', bidAmount: 100 });
    const passRes = passOfflineAuctionLot(gameState, { lotId: 'any' });
    const consignRes = consignOfflineAuctionLot(gameState, { assetType: 'item', assetId: 'any' });

    for (const res of [buyRes, sellRes, bidRes, passRes, consignRes]) {
      expect(res.ok).toBe(false);
      expect(res.error).toBeTruthy();
      expect(res.gameState.marketState).toBeUndefined();
    }
  });
});

describe('FEAT-016 离线道友赠礼与叙事入袋', () => {
  it('supports giftOfflineAssetToNpc for silver, item, and gear with affinity boost, auto-upgrade, and event recording', () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const { gameState } = initGameState(xianxiaStory);
    gameState.playerAttributes.silver = 100;
    gameState.npcs.npc_gift_ally = {
      id: 'npc_gift_ally',
      name: '林素衣',
      sectId: 'baiyaotang',
      tier: 'novice',
      disposition: 'neutral',
      status: { 好感度: 58 },
      equipped: {
        weapon: {
          id: 'eq_old_dagger',
          name: '锈铁灵匕',
          slot: 'weapon',
          tier: '下品法器',
          stats: { atk: 4, def: 0, rollMod: 0 },
          traits: []
        },
        armor: null
      },
      pouch: { silver: 10, items: [], gears: [], revealed: false, looted: false }
    };
    gameState.activeNpcs = ['npc_gift_ally'];
    gameState.playerDossier.bag.items.push({
      id: 'item_gift_pill',
      name: '聚气丹',
      qty: 2,
      category: 'consumable',
      summary: '炼气期常用丹药'
    });
    gameState.playerDossier.bag.gears.push({
      id: 'eq_gift_sword',
      name: '青霜灵剑',
      slot: 'weapon',
      tier: '上品法器',
      stats: { atk: 18, def: 2, rollMod: 1 },
      traits: ['锋锐']
    });

    const silverRes = giftOfflineAssetToNpc(gameState, {
      npcId: 'npc_gift_ally',
      assetType: 'silver',
      silver: 30
    });
    expect(silverRes.ok).toBe(true);
    expect(silverRes.error).toBe('');
    expect(silverRes.relationDelta).toBeGreaterThan(0);
    expect(silverRes.gameState.playerAttributes.silver).toBe(70);
    expect(silverRes.gameState.npcs.npc_gift_ally.pouch.silver).toBe(40);
    expect(silverRes.gameState.pendingNpcGiftEvents.length).toBe(1);

    const itemRes = giftOfflineAssetToNpc(silverRes.gameState, {
      npcId: 'npc_gift_ally',
      assetType: 'item',
      assetId: 'item_gift_pill',
      qty: 1
    });
    expect(itemRes.ok).toBe(true);
    expect(itemRes.gameState.playerDossier.bag.items.find((i) => i.id === 'item_gift_pill')?.qty).toBe(1);
    expect(itemRes.gameState.npcs.npc_gift_ally.pouch.items.some((i) => i.name === '聚气丹')).toBe(true);
    expect(itemRes.gameState.npcs.npc_gift_ally.disposition).toBe('friendly');

    const gearRes = giftOfflineAssetToNpc(itemRes.gameState, {
      npcId: 'npc_gift_ally',
      assetType: 'gear',
      assetId: 'eq_gift_sword'
    });
    expect(gearRes.ok).toBe(true);
    expect(gearRes.equippedUpgrade).toBeTruthy();
    expect(gearRes.gameState.playerDossier.bag.gears.some((g) => g.id === 'eq_gift_sword')).toBe(false);
    expect(gearRes.gameState.npcs.npc_gift_ally.equipped.weapon.name).toBe('青霜灵剑');
    expect(gearRes.gameState.npcs.npc_gift_ally.pouch.gears.some((g) => g.name === '锈铁灵匕')).toBe(true);
    expect(gearRes.gameState.pendingNpcGiftEvents.length).toBe(3);
  });

  it('rejects hostile, off-scene, insufficient-asset, and non-xianxia gifts without mutating state', () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const { gameState } = initGameState(xianxiaStory);
    gameState.playerAttributes.silver = 5;
    gameState.npcs.npc_hostile = {
      id: 'npc_hostile',
      name: '血煞散修',
      tier: 'novice',
      disposition: 'hostile',
      status: { 好感度: 0 }
    };
    gameState.npcs.npc_absent = {
      id: 'npc_absent',
      name: '远行道友',
      tier: 'novice',
      disposition: 'friendly',
      status: { 好感度: 70 }
    };
    gameState.npcs.npc_present = {
      id: 'npc_present',
      name: '韩师兄',
      tier: 'novice',
      disposition: 'friendly',
      status: { 好感度: 60 }
    };
    gameState.activeNpcs = ['npc_hostile', 'npc_present'];

    const hostileRes = giftOfflineAssetToNpc(gameState, { npcId: 'npc_hostile', assetType: 'silver', silver: 2 });
    expect(hostileRes.ok).toBe(false);
    expect(hostileRes.error).toContain('敌对');

    const absentRes = giftOfflineAssetToNpc(gameState, { npcId: 'npc_absent', assetType: 'silver', silver: 2 });
    expect(absentRes.ok).toBe(false);
    expect(absentRes.error).toContain('不在当前场景');

    const poorRes = giftOfflineAssetToNpc(gameState, { npcId: 'npc_present', assetType: 'silver', silver: 50 });
    expect(poorRes.ok).toBe(false);
    expect(poorRes.error).toContain('灵石不足');
    expect(gameState.playerAttributes.silver).toBe(5);

    const wuxiaStory = getStoryDetail('wuxia');
    const { gameState: wuxiaState } = initGameState(wuxiaStory);
    const wuxiaRes = giftOfflineAssetToNpc(wuxiaState, { npcId: 'any', assetType: 'silver', silver: 1 });
    expect(wuxiaRes.ok).toBe(false);
    expect(wuxiaRes.error).toContain('不支持');
  });

  it('syncs narrative gift removals into NPC pouch and consumes pendingNpcGiftEvents on both normal and fallback turns', async () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const { gameState } = initGameState(xianxiaStory);
    gameState.npcs.npc_lin = {
      id: 'npc_lin',
      name: '林素衣',
      sectId: 'baiyaotang',
      tier: 'novice',
      disposition: 'friendly',
      isDynamic: true,
      status: { 好感度: 65 },
      equipped: { weapon: null, armor: null },
      pouch: { silver: 20, items: [], gears: [], revealed: false, looted: false }
    };
    gameState.activeNpcs = ['npc_lin'];
    gameState.playerDossier.bag.items.push({
      id: 'item_huichun_dan',
      name: '回春丹',
      qty: 2,
      category: 'consumable',
      summary: '疗伤回气'
    });
    gameState.pendingNpcGiftEvents = ['主角赠予林素衣 10 块下品灵石（好感+3）'];

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '你取出回春丹递给林素衣，林素衣拱手致谢，小心收入储物袋中。',
              dossierChanges: {
                consumeItems: [{ id: 'item_huichun_dan', name: '回春丹', qty: 1 }]
              },
              nextSuggestedChoices: ['继续商议', '告辞离去']
            })
          }
        }]
      })
    })));

    const normalRes = await executeAction({
      playerInput: '取出一枚回春丹赠予林素衣',
      gameState,
      story: xianxiaStory,
      config: { apiKey: 'test-key', baseUrl: 'https://mock.local/v1', modelName: 'mock-model' }
    });

    expect(normalRes.isFallback).toBe(false);
    expect(normalRes.gameState.playerDossier.bag.items.find((i) => i.id === 'item_huichun_dan')?.qty).toBe(1);
    expect(normalRes.gameState.npcs.npc_lin.pouch.items.some((i) => i.name === '回春丹' && i.qty === 1)).toBe(true);
    expect(normalRes.gameState.pendingNpcGiftEvents).toEqual([]);

    // Fallback 分支同样消费 pendingNpcGiftEvents
    normalRes.gameState.pendingNpcGiftEvents = ['主角赠予林素衣「回春丹」×1（好感+4）'];
    const fallbackRes = await executeAction({
      playerInput: '与林素衣寒暄片刻',
      gameState: normalRes.gameState,
      story: xianxiaStory,
      config: { apiKey: '' }
    });
    expect(fallbackRes.isFallback).toBe(true);
    expect(fallbackRes.gameState.pendingNpcGiftEvents).toEqual([]);
  });

  it('applies explicit npcTransfers using itemName alias in standalone, and drops forged transfers', async () => {
    const xianxiaStory = getStoryDetail('fanren_xiuxian');
    const { gameState } = initGameState(xianxiaStory);
    gameState.playerAttributes.silver = 20;
    gameState.npcs.npc_lin = {
      id: 'npc_lin',
      name: '林素衣',
      tier: 'novice',
      disposition: 'friendly',
      isDynamic: true,
      status: { 好感度: 65 },
      equipped: { weapon: null, armor: null },
      pouch: { silver: 20, items: [], gears: [], revealed: false, looted: false }
    };
    gameState.activeNpcs = ['npc_lin'];
    gameState.playerDossier.bag.items.push({
      id: 'item_huichun_dan',
      name: '回春丹',
      qty: 2,
      category: 'consumable',
      summary: '疗伤回气'
    });

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              storyText: '林素衣微微颔首，神色温和。',
              dossierChanges: {
                consumeItems: [{ id: 'item_huichun_dan', name: '回春丹', qty: 1 }]
              },
              npcTransfers: [
                { from: 'player', to: '林素衣', itemName: '回春丹', qty: 50 },
                { from: 'player', to: '林素衣', itemName: '凭空丹', qty: 3 },
                { from: 'player', to: '林素衣', silver: 999 }
              ],
              nextSuggestedChoices: ['继续商议', '告辞离去']
            })
          }
        }]
      })
    })));

    const res = await executeAction({
      playerInput: '与林素衣闲谈',
      gameState,
      story: xianxiaStory,
      config: { apiKey: 'test-key', baseUrl: 'https://mock.local/v1', modelName: 'mock-model' }
    });

    expect(res.isFallback).toBe(false);
    const pouch = res.gameState.npcs.npc_lin.pouch;
    expect(pouch.items.find((i) => i.name === '回春丹')?.qty).toBe(1);
    expect(pouch.items.some((i) => i.name === '凭空丹')).toBe(false);
    expect(pouch.silver).toBe(20);
  });
});
