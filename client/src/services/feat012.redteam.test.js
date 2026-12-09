/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getStoryDetail,
  initGameState,
  executeAction,
  absorbOfflineSpiritStone
} from './standaloneEngine';
import { absorbSpiritStoneClient } from './gameClient';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('RedTeam FEAT-012 standalone & client boundary checks', () => {
  it('keeps jiuyin_sandbox and jiuyin_mortal NPCs free of xianxia pouch/equipped and blocks spirit stone absorption', () => {
    for (const storyId of ['jiuyin_sandbox', 'jiuyin_mortal']) {
      const story = getStoryDetail(storyId);
      expect(story).toBeTruthy();
      const { gameState: gs } = initGameState(story);
      for (const npc of Object.values(gs.npcs || {})) {
        expect(npc.equipped).toBeUndefined();
        expect(npc.pouch).toBeUndefined();
      }
      const res = absorbOfflineSpiritStone(gs, story, 1);
      expect(res.ok).toBe(false);
    }

    const fanrenStory = getStoryDetail('fanren_xiuxian');
    const { gameState: fanrenGs } = initGameState(fanrenStory);
    const fanrenNpcs = Object.values(fanrenGs.npcs || {});
    expect(fanrenNpcs.length).toBeGreaterThan(0);
    expect(fanrenNpcs.every((npc) => npc.equipped && npc.pouch)).toBe(true);
  });

  it('aligns absorbOfflineSpiritStone and absorbSpiritStoneClient online/fallback paths', async () => {
    const fanrenStory = getStoryDetail('fanren_xiuxian');
    const gs = {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      playerAttributes: { hp: 100, silver: 4, lingli: 10 },
      playerAttributeMax: { lingli: 60 },
      pendingItemEvents: []
    };

    const offlineRes = await absorbSpiritStoneClient({
      saveId: 'fanren_xiuxian',
      count: 1,
      gameState: gs,
      story: fanrenStory,
      standaloneMode: true
    });
    expect(offlineRes.ok).toBe(true);
    expect(offlineRes.fallbackToStandalone).toBe(false);
    expect(offlineRes.nextSilver).toBe(3);
    expect(offlineRes.nextLingli).toBe(40);
    expect(gs.playerAttributes.silver).toBe(4);

    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('network down');
    }));
    const fallbackRes = await absorbSpiritStoneClient({
      saveId: 'fanren_xiuxian',
      count: 1,
      gameState: gs,
      story: fanrenStory,
      standaloneMode: false
    });
    expect(fallbackRes.ok).toBe(true);
    expect(fallbackRes.fallbackToStandalone).toBe(true);
    expect(fallbackRes.nextSilver).toBe(3);
  });

  it('aligns standalone executeAction: mitigates conflict hp/injury, skips hp tax on craft failure, and deducts active NPC pouch', async () => {
    const fanrenStory = getStoryDetail('fanren_xiuxian');
    const { gameState: baseGs } = initGameState(fanrenStory);
    baseGs.activeNpcs = ['npc_rogue'];
    baseGs.npcs = {
      ...baseGs.npcs,
      npc_rogue: {
        id: 'npc_rogue',
        name: '山野劫修',
        tier: 'novice',
        disposition: 'hostile',
        isDynamic: true,
        location: baseGs.currentLocation,
        equipped: {
          weapon: { id: 'w_rogue', name: '青竹飞剑', slot: 'weapon', tier: '下品法器', stats: { atk: 2 }, traits: [] },
          armor: null
        },
        pouch: {
          silver: 12,
          items: [{ id: 'pill_huiqi', name: '回气散', qty: 2, category: 'consumable', summary: '回灵' }],
          gears: [],
          revealed: false,
          looted: false
        }
      }
    };
    baseGs.playerDossier.equipment.armor = {
      id: 'arm_test',
      name: '玄龟甲',
      slot: 'armor',
      tier: '上品法器',
      stats: { def: 11, maxHpBonus: 0 },
      traits: ['护体']
    };

    // Mock Director + Tracker LLM calls (conflict partial_success hit + loot deduction)
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                storyText: '你与山野劫修斗法交锋，护甲挡去数分剑气，反手夺过其袋中回气散与灵石。',
                attributeChanges: { player: { hp: -10, injury: 3, silver: 5 } },
                dossierChanges: { addItems: [{ name: '回气散', qty: 1 }] }
              })
            }
          }]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ message: { content: '{}' } }] })
      });
    vi.stubGlobal('fetch', fetchMock);

    const conflictOut = await executeAction({
      playerInput: '我祭出法器与山野劫修斗法抢攻',
      gameState: JSON.parse(JSON.stringify(baseGs)),
      story: fanrenStory,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1', modelName: 'test-model' }
    });

    // hp -10 with totalDef=11 mitigates 2 (Wait: floor(10*0.6)=6, floor(12/4)=3 -> -7), injury 3 - 1 = 2
    expect(conflictOut.gameState.playerAttributes.hp).toBe(93);
    expect(conflictOut.gameState.playerAttributes.injury).toBe(2);
    expect(conflictOut.gameState.npcs.npc_rogue.pouch.silver).toBe(7);
    expect(conflictOut.gameState.npcs.npc_rogue.pouch.items[0].qty).toBe(1);
    expect(conflictOut.gameState.npcs.npc_rogue.pouch.revealed).toBe(true);

    // Non-combat craft failure: no forced -8 hp
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const craftFetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                storyText: '炉火微偏，此番炼丹未成。',
                attributeChanges: { player: {} }
              })
            }
          }]
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ message: { content: '{}' } }] })
      });
    vi.stubGlobal('fetch', craftFetch);

    const craftOut = await executeAction({
      playerInput: '我开炉炼丹试手',
      gameState: JSON.parse(JSON.stringify(baseGs)),
      story: fanrenStory,
      config: { apiKey: 'test-key', baseUrl: 'https://api.example.com/v1', modelName: 'test-model' }
    });
    expect(craftOut.gameState.playerAttributes.hp).toBe(100);
  });
});
