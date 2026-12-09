/* @vitest-environment jsdom */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MarketModal } from './MarketModal.jsx';
import { createInitialMarketState } from '../utils/marketEngine.js';

afterEach(() => {
  cleanup();
});

function buildFixtureGameState(overrides = {}) {
  const base = {
    storyId: 'fanren_xiuxian',
    genre: 'xianxia',
    turnCount: 2,
    currentLocation: '青松坊市',
    mapState: { nodeId: 'node_qingsong', regionId: 'region_songchuan' },
    playerAttributes: { silver: 300, neili: 20 },
    playerDossier: {
      activeGears: [
        { id: 'eq_equipped', name: '青竹飞剑', slot: 'weapon', tier: '下品法器' },
      ],
      bag: {
        items: [
          {
            id: 'pill_qingling_xisui',
            name: '清灵洗髓丹',
            category: 'consumable',
            subType: 'pill',
            qty: 2,
          },
          {
            id: 'curio_wuming_chuwudai',
            name: '带印记的无名储物袋',
            category: 'curio',
            subType: 'loot',
            marked: true,
            qty: 1,
            basePrice: 30,
          },
          {
            id: 'mat_cheap_herb',
            name: '干枯野草',
            category: 'curio',
            qty: 1,
            basePrice: 4,
          },
        ],
        gears: [
          {
            id: 'eq_bag_shield',
            name: '青木小盾',
            slot: 'armor',
            tier: '下品法器',
            basePrice: 40,
            stats: { def: 4 },
          },
        ],
      },
    },
    npcs: {},
    ...overrides,
  };
  if (!base.marketState) {
    base.marketState = createInitialMarketState(base);
  }
  return base;
}

describe('MarketModal & AuctionPanel', () => {
  it('renders local shops, silver pill, countdown, and calls onBuyListing on purchase', async () => {
    const gameState = buildFixtureGameState();
    const firstShopId = 'qingsong_baibaoge';
    const firstListing = gameState.marketState.shops[firstShopId].staples[0];
    const onBuyListing = vi.fn().mockResolvedValue({
      ok: true,
      eventSummary: `已购入「${firstListing.name}」`,
    });

    render(
      <MarketModal
        isOpen
        onClose={vi.fn()}
        gameState={gameState}
        onBuyListing={onBuyListing}
      />
    );

    expect(screen.getByRole('dialog', { name: '坊市百宝' })).toBeDefined();
    expect(screen.getAllByText('青松坊市').length).toBeGreaterThan(0);
    expect(screen.getByText('灵石 300')).toBeDefined();
    expect(screen.getByText(/距下次上新还剩 \d+ 回合/)).toBeDefined();

    const buyButtons = screen.getAllByRole('button', { name: '购入' });
    fireEvent.click(buyButtons[0]);

    await waitFor(() => {
      expect(onBuyListing).toHaveBeenCalledWith({
        shopId: firstShopId,
        listingId: firstListing.listingId,
        qty: 1,
      });
    });
    expect(screen.getByText(`已购入「${firstListing.name}」`)).toBeDefined();
  });

  it('disables buying, haggling, and selling when viewing a remote shop', () => {
    const gameState = buildFixtureGameState();
    render(
      <MarketModal
        isOpen
        onClose={vi.fn()}
        gameState={gameState}
      />
    );

    const remoteTab = screen.getByRole('tab', { name: /盐津口沧溟货栈/ });
    expect(within(remoteTab).getByText('异地·仅阅')).toBeDefined();
    fireEvent.click(remoteTab);

    expect(
      screen.getByText('当前身处【青松坊市】，仅可查阅上次抄录市价，需前往【盐津口】方可交易')
    ).toBeDefined();

    const buyButtons = screen.getAllByRole('button', { name: '购入' });
    buyButtons.forEach((btn) => {
      expect(btn.disabled).toBe(true);
    });
    const haggleButtons = screen.getAllByRole('button', { name: '议价' });
    haggleButtons.forEach((btn) => {
      expect(btn.disabled).toBe(true);
    });

    fireEvent.click(screen.getByRole('tab', { name: '出售变现' }));
    const sellButtons = screen.getAllByRole('button', { name: '售出' });
    sellButtons.forEach((btn) => {
      expect(btn.disabled).toBe(true);
    });
  });

  it('inserts haggle prompt and closes modal when clicking 议价 on rotation listing', () => {
    const gameState = buildFixtureGameState();
    const firstShopId = 'qingsong_baibaoge';
    const firstRot = gameState.marketState.shops[firstShopId].rotations[0];
    const onHaggleInsert = vi.fn();
    const onClose = vi.fn();

    render(
      <MarketModal
        isOpen
        onClose={onClose}
        gameState={gameState}
        onHaggleInsert={onHaggleInsert}
      />
    );

    const haggleButtons = screen.getAllByRole('button', { name: '议价' });
    fireEvent.click(haggleButtons[0]);

    expect(onHaggleInsert).toHaveBeenCalledWith(
      `前往青松百宝阁向周明远查验「${firstRot.name}」成色并试探议价`
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('handles sell view differences between regular shop and blackmarket for marked loot', async () => {
    const gameState = buildFixtureGameState();
    const onSellAsset = vi.fn().mockResolvedValue({
      ok: true,
      eventSummary: '已销赃成交',
    });

    render(
      <MarketModal
        isOpen
        onClose={vi.fn()}
        gameState={gameState}
        onSellAsset={onSellAsset}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '出售变现' }));
    expect(screen.getByText(/已御使法器需先收回行囊方可售出/)).toBeDefined();
    expect(screen.getByText('正规商铺拒收（需往鬼市销赃）')).toBeDefined();

    const markedRow = screen.getByText('带印记的无名储物袋').closest('.jy-market-sell-row');
    expect(within(markedRow).getByRole('button', { name: '售出' }).disabled).toBe(true);

    // 切换至青松地下鬼市，带印记战利品可售
    fireEvent.click(screen.getByRole('tab', { name: /青松地下鬼市/ }));
    fireEvent.click(screen.getByRole('tab', { name: '出售变现' }));

    const blackMarketRow = screen.getByText('带印记的无名储物袋').closest('.jy-market-sell-row');
    const sellBtn = within(blackMarketRow).getByRole('button', { name: '售出' });
    expect(sellBtn.disabled).toBe(false);
    fireEvent.click(sellBtn);

    await waitFor(() => {
      expect(onSellAsset).toHaveBeenCalledWith({
        shopId: 'qingsong_guishi',
        assetType: 'item',
        assetId: 'curio_wuming_chuwudai',
        qty: 1,
      });
    });
  });

  it('renders auction preview with consignment filter and open bidding actions', async () => {
    const onConsignAuction = vi.fn().mockResolvedValue({ ok: true, eventSummary: '寄拍已受理' });
    const previewState = buildFixtureGameState({ turnCount: 3 });

    const { rerender } = render(
      <MarketModal
        isOpen
        onClose={vi.fn()}
        gameState={previewState}
        onConsignAuction={onConsignAuction}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: /拍卖会/ }));
    expect(screen.getByText('预展期')).toBeDefined();
    expect(screen.getByText(/距开拍还剩/)).toBeDefined();

    // 展开寄拍区，仅显示估价 >= 15 且无印记物品（清灵洗髓丹 45、青木小盾 27），排除干枯野草(<15)与带印记战利品
    fireEvent.click(screen.getByRole('button', { name: /寄拍行囊珍品/ }));
    expect(screen.getByText('清灵洗髓丹')).toBeDefined();
    expect(screen.getByText('青木小盾')).toBeDefined();
    expect(screen.queryByText('干枯野草')).toBeNull();
    expect(screen.queryByText('带印记的无名储物袋')).toBeNull();

    const consignButtons = screen.getAllByRole('button', { name: '寄拍' });
    fireEvent.click(consignButtons[0]);
    await waitFor(() => {
      expect(onConsignAuction).toHaveBeenCalledWith({
        assetType: 'item',
        assetId: 'pill_qingling_xisui',
      });
    });

    // 切换为开拍期（第8回合，青松小拍在 node_qingsong）
    const openState = buildFixtureGameState({ turnCount: 8, playerAttributes: { silver: 500, neili: 20 } });
    openState.marketState.auction.phase = 'open';
    openState.marketState.auction.lots[0].startingPrice = 50;
    openState.marketState.auction.lots[0].minStep = 5;
    openState.marketState.auction.lots[0].currentBid = 60;
    openState.marketState.auction.lots[0].highestBidder = '赵严（青霜谷）';
    openState.marketState.auction.lots[0].history = [{ bidder: '赵严（青霜谷）', amount: 60, turn: 8 }];
    openState.marketState.auction.lots[1].status = 'sold';
    openState.marketState.auction.lots[1].soldPrice = 120;
    openState.marketState.auction.lots[1].winner = '主角';

    const onBidAuction = vi.fn().mockResolvedValue({ ok: true, eventSummary: '已举牌竞价' });
    const onPassAuction = vi.fn().mockResolvedValue({ ok: true, eventSummary: '已放弃该拍品' });

    rerender(
      <MarketModal
        isOpen
        onClose={vi.fn()}
        gameState={openState}
        onBidAuction={onBidAuction}
        onPassAuction={onPassAuction}
      />
    );

    expect(screen.getAllByText('开拍中').length).toBeGreaterThan(0);
    expect(screen.getAllByText('赵严（青霜谷）').length).toBe(2);
    expect(screen.getByText('我方拍得')).toBeDefined();

    const firstLotCard = screen.getByText(openState.marketState.auction.lots[0].name).closest('.jy-auction-lot-card');
    fireEvent.click(within(firstLotCard).getByRole('button', { name: '+5 灵石' }));
    await waitFor(() => {
      expect(onBidAuction).toHaveBeenCalledWith({
        lotId: openState.marketState.auction.lots[0].lotId,
        bidAmount: 65,
      });
    });

    fireEvent.click(within(firstLotCard).getByRole('button', { name: '放弃' }));
    await waitFor(() => {
      expect(onPassAuction).toHaveBeenCalledWith({
        lotId: openState.marketState.auction.lots[0].lotId,
      });
    });

    // 若玩家身处枯藤坞（非举办地），提示前往举办地入场竞价
    const awayOpenState = buildFixtureGameState({
      turnCount: 8,
      currentLocation: '枯藤坞',
      mapState: { nodeId: 'node_kuteng', regionId: 'region_songchuan' },
      marketState: openState.marketState,
    });
    rerender(
      <MarketModal
        isOpen
        onClose={vi.fn()}
        gameState={awayOpenState}
        onBidAuction={onBidAuction}
        onPassAuction={onPassAuction}
      />
    );
    expect(screen.getByText(/拍卖会已开拍，请前往【青松坊市】.*入场竞价/)).toBeDefined();
  });
});
