/* @vitest-environment jsdom */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NpcGiftModal from './NpcGiftModal';
import WorldSituationPanel from './WorldSituationPanel';
import { computeNpcGiftAffinityDelta } from '../utils/npcPouch';

const buildXianxiaState = ({ silver = 15 } = {}) => ({
  storyId: 'fanren_xiuxian',
  genre: 'xianxia',
  playerAttributes: { silver },
  playerDossier: {
    activeGears: [
      { id: 'eq_active_sword', name: '青竹剑', slot: 'weapon', tier: '上品法器', stats: { atk: 12 } }
    ],
    bag: {
      items: [
        {
          id: 'item_huichun',
          name: '回春丹',
          qty: 3,
          quality: '初阶丹药',
          category: 'pill',
          summary: '回复气血的常规丹药'
        }
      ],
      gears: [
        {
          id: 'gear_chiyan_blade',
          name: '赤炎飞剑',
          slot: 'weapon',
          tier: '上品法器',
          stats: { atk: 18, def: 4, rollMod: 2 }
        }
      ]
    }
  }
});

const buildTargetNpc = () => ({
  id: 'npc_li',
  name: '李青霜',
  tier: 'novice',
  sectId: 'baiyaotang',
  disposition: 'neutral',
  status: { 好感度: 32 }
});

describe('NpcGiftModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders target npc header, item list with estimated affinity delta, and sends item gift', async () => {
    const npc = buildTargetNpc();
    const gameState = buildXianxiaState();
    const expectedDelta = computeNpcGiftAffinityDelta(npc, {
      item: { ...gameState.playerDossier.bag.items[0], qty: 1 }
    });
    const onGiftAsset = vi.fn().mockResolvedValue({
      ok: true,
      relationDelta: expectedDelta,
      eventSummary: '主角赠予李青霜「回春丹」×1'
    });

    render(
      <NpcGiftModal
        isOpen
        npc={npc}
        gameState={gameState}
        onClose={vi.fn()}
        onGiftAsset={onGiftAsset}
      />
    );

    expect(screen.getByText('向 李青霜 赠礼')).toBeTruthy();
    expect(screen.getByText('炼气')).toBeTruthy();
    expect(screen.getByText('百药堂')).toBeTruthy();
    expect(screen.getByText('好感度 32/100')).toBeTruthy();
    expect(screen.getByText('回春丹')).toBeTruthy();
    expect(screen.getByText(`预计好感 +${expectedDelta}`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '赠出' }));

    await waitFor(() => {
      expect(onGiftAsset).toHaveBeenCalledWith({
        npcId: 'npc_li',
        assetType: 'item',
        assetId: 'item_huichun',
        qty: 1
      });
    });

    expect(await screen.findByText(`赠予成功 · 好感度 +${expectedDelta}`)).toBeTruthy();
  });

  it('shows equipped upgrade highlight banner when gifting bag gear', async () => {
    const npc = buildTargetNpc();
    const gameState = buildXianxiaState();
    const onGiftAsset = vi.fn().mockResolvedValue({
      ok: true,
      relationDelta: 8,
      equippedUpgrade: '赤炎飞剑',
      eventSummary: '对方当即换上佩用'
    });

    render(
      <NpcGiftModal
        isOpen
        npc={npc}
        gameState={gameState}
        onClose={vi.fn()}
        onGiftAsset={onGiftAsset}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: /未御法器/ }));

    expect(screen.getByText(/已御使法器需先收回行囊/)).toBeTruthy();
    expect(screen.getByText('赤炎飞剑')).toBeTruthy();
    expect(screen.getByText('攻 18')).toBeTruthy();
    expect(screen.getByText('防 4')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '赠出' }));

    await waitFor(() => {
      expect(onGiftAsset).toHaveBeenCalledWith({
        npcId: 'npc_li',
        assetType: 'gear',
        assetId: 'gear_chiyan_blade'
      });
    });

    expect(await screen.findByText('赠予成功 · 好感度 +8')).toBeTruthy();
    expect(screen.getByText('对方欣喜换装了新佩器：赤炎飞剑！')).toBeTruthy();
  });

  it('handles silver presets, disables presets exceeding balance, and submits custom silver gift', async () => {
    const npc = buildTargetNpc();
    const gameState = buildXianxiaState({ silver: 15 });
    const onGiftAsset = vi.fn().mockResolvedValue({
      ok: true,
      relationDelta: 3,
      eventSummary: '主角赠予李青霜 12 块下品灵石'
    });

    render(
      <NpcGiftModal
        isOpen
        npc={npc}
        gameState={gameState}
        onClose={vi.fn()}
        onGiftAsset={onGiftAsset}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '赠予灵石' }));

    expect(screen.getByText('15')).toBeTruthy();
    expect(screen.getByRole('button', { name: '5 灵石' }).disabled).toBe(false);
    expect(screen.getByRole('button', { name: '10 灵石' }).disabled).toBe(false);
    expect(screen.getByRole('button', { name: '20 灵石' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: '50 灵石' }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: '5 灵石' }));
    const input = screen.getByLabelText('赠予灵石数量');
    expect(input.value).toBe('5');

    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: '赠出灵石' }));

    await waitFor(() => {
      expect(onGiftAsset).toHaveBeenCalledWith({
        npcId: 'npc_li',
        assetType: 'silver',
        silver: 12
      });
    });

    expect(await screen.findByText('赠予成功 · 好感度 +3')).toBeTruthy();
  });

  it('returns null when closed or npc is null', () => {
    const { container: closedContainer } = render(
      <NpcGiftModal isOpen={false} npc={buildTargetNpc()} gameState={buildXianxiaState()} />
    );
    expect(closedContainer.firstChild).toBeNull();

    const { container: noNpcContainer } = render(
      <NpcGiftModal isOpen npc={null} gameState={buildXianxiaState()} />
    );
    expect(noNpcContainer.firstChild).toBeNull();
  });
});

describe('WorldSituationPanel gift button visibility', () => {
  afterEach(() => {
    cleanup();
  });

  const npcs = {
    npc_friendly: { name: '韩立', tier: 'novice', disposition: 'friendly' },
    npc_hostile: { name: '墨居仁', tier: 'adept', disposition: 'hostile' },
    npc_absent: { name: '南宫婉', tier: 'master', disposition: 'neutral' }
  };

  it('shows gift button only for active non-hostile NPCs in xianxia mode and stops propagation', () => {
    const onOpenGiftNpc = vi.fn();

    render(
      <WorldSituationPanel
        npcs={npcs}
        activeNpcs={['npc_friendly', 'npc_hostile']}
        isXianxia
        onOpenGiftNpc={onOpenGiftNpc}
      />
    );

    const giftButtons = screen.getAllByRole('button', { name: /赠礼$/ });
    expect(giftButtons).toHaveLength(1);
    expect(giftButtons[0].getAttribute('aria-label')).toBe('向韩立赠礼');

    const collapseBtn = screen.getByRole('button', { expanded: true, name: /韩立/ });
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(giftButtons[0]);

    expect(onOpenGiftNpc).toHaveBeenCalledTimes(1);
    expect(onOpenGiftNpc).toHaveBeenCalledWith(expect.objectContaining({
      id: 'npc_friendly',
      name: '韩立'
    }));
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');
  });

  it('hides gift button in non-xianxia stories', () => {
    render(
      <WorldSituationPanel
        npcs={npcs}
        activeNpcs={['npc_friendly']}
        isXianxia={false}
        onOpenGiftNpc={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /赠礼$/ })).toBeNull();
  });
});
