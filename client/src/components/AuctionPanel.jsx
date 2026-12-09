import React, { useMemo, useState } from 'react';
import { estimateItemPrice } from '../utils/fanrenCompendium.js';
import {
  hasOwnerMark,
  MAX_CONSIGN_PER_CYCLE,
  MIN_CONSIGN_VALUE,
} from '../utils/marketEngine.js';
import { FANREN_WORLD_MAP } from '../utils/worldMap.js';

const BID_STEPS = [5, 10, 20];

const getTierTone = (tier = '') => {
  if (tier.includes('法宝')) return 'crimson';
  if (tier.includes('符宝') || tier.includes('极品')) return 'gold';
  if (tier.includes('上品') || tier.includes('二阶') || tier.includes('功法')) return 'indigo';
  return 'jade';
};

const getVenueNodeName = (venueNodeId) => {
  const hit = (FANREN_WORLD_MAP?.nodes || []).find((n) => n.id === venueNodeId);
  return hit?.name || '青松坊市';
};

export function AuctionPanel({
  auction = null,
  isAtAuctionVenue = false,
  silver = 0,
  bagItems = [],
  bagGears = [],
  pendingPayoutSilver = 0,
  busy = false,
  onBidAuction,
  onPassAuction,
  onConsignAuction,
}) {
  const [consignOpen, setConsignOpen] = useState(false);

  const consignCandidates = useMemo(() => {
    const list = [];
    for (const item of bagItems) {
      if (!item || typeof item !== 'object' || hasOwnerMark(item)) continue;
      const est = Math.max(1, Number(item.basePrice) || estimateItemPrice(item).mid);
      if (est >= MIN_CONSIGN_VALUE) {
        list.push({
          assetType: 'item',
          assetId: item.id || item.name,
          key: `item-${item.id || item.name}-${item.quality || ''}`,
          name: item.name,
          tier: item.quality || item.tier || '物品',
          qty: Math.max(1, Math.round(Number(item.qty) || 1)),
          estPrice: est,
        });
      }
    }
    for (const gear of bagGears) {
      if (!gear || typeof gear !== 'object' || hasOwnerMark(gear)) continue;
      const est = Math.max(1, Number(gear.basePrice) || estimateItemPrice(gear).mid);
      if (est >= MIN_CONSIGN_VALUE) {
        list.push({
          assetType: 'gear',
          assetId: gear.id || gear.name,
          key: `gear-${gear.id || gear.name}`,
          name: gear.name,
          tier: gear.tier || '法器',
          qty: 1,
          estPrice: est,
        });
      }
    }
    return list;
  }, [bagItems, bagGears]);

  if (!auction) {
    return (
      <div className="jy-auction-empty">
        暂无拍卖会日程消息，请先在坊市打探风声。
      </div>
    );
  }

  const lots = Array.isArray(auction.lots) ? auction.lots : [];
  const phase = auction.phase || 'preview';
  const venueNodeName = getVenueNodeName(auction.venueNodeId);
  const consignedCount = lots.filter((l) => l.isPlayerConsigned).length;

  return (
    <div className="jy-auction-panel">
      {/* 拍卖会卷首状态栏 */}
      <div className="jy-auction-banner">
        <div className="jy-auction-banner-main">
          <span className="jy-auction-cycle">第 {auction.cycle} 期</span>
          <strong className="jy-auction-venue">{auction.venueName || venueNodeName}</strong>
          <span className="jy-auction-venue-node">（{venueNodeName}）</span>
          {phase === 'open' ? (
            <span className="jy-auction-phase-tag is-open">开拍中</span>
          ) : phase === 'preview' ? (
            <span className="jy-auction-phase-tag is-preview">预展期</span>
          ) : (
            <span className="jy-auction-phase-tag is-settled">已结拍</span>
          )}
        </div>
        <div className="jy-auction-countdown">
          {phase === 'preview' && (
            <span>距开拍还剩 <strong>{auction.turnsUntilOpen ?? 0}</strong> 回合</span>
          )}
          {phase === 'open' && (
            <span>距落幕还剩 <strong>{auction.turnsUntilClose ?? 0}</strong> 回合</span>
          )}
          {pendingPayoutSilver > 0 && (
            <span className="jy-auction-payout-note">待领寄拍款 {pendingPayoutSilver} 灵石</span>
          )}
        </div>
      </div>

      {/* 开拍期异地入场提示 */}
      {phase === 'open' && !isAtAuctionVenue && (
        <div className="jy-market-remote-banner" role="status">
          拍卖会已开拍，请前往【{venueNodeName}】（{auction.venueName}）入场竞价。
        </div>
      )}

      {/* 拍品清单网格 */}
      <div className="jy-auction-lots-grid">
        {lots.map((lot) => {
          const isSold = lot.status === 'sold';
          const isPassed = lot.status === 'passed';
          const isPending = lot.status === 'pending';
          const recentHistory = Array.isArray(lot.history) ? lot.history.slice(-3) : [];
          const currentBase = lot.currentBid > 0 ? lot.currentBid : lot.startingPrice;
          const minRequired = lot.currentBid > 0
            ? lot.currentBid + (lot.minStep || 5)
            : lot.startingPrice;
          const tone = getTierTone(lot.tier);

          return (
            <article
              key={lot.lotId}
              className={`jy-auction-lot-card ${isSold ? 'is-sold' : ''} ${isPassed ? 'is-passed' : ''}`}
            >
              <div className="jy-market-card-head">
                <span className="jy-market-item-name">{lot.name}</span>
                <div className="jy-market-badges">
                  {lot.tier && (
                    <span className="jy-market-tier-badge" data-tone={tone}>
                      {lot.tier}
                    </span>
                  )}
                  {lot.isPlayerConsigned && (
                    <span className="jy-market-tag-badge">我方寄拍</span>
                  )}
                </div>
              </div>

              {(lot.summary || lot.effectHint) && (
                <p className="jy-auction-lot-desc">{lot.summary || lot.effectHint}</p>
              )}

              <div className="jy-auction-lot-meta">
                <span>起拍价：<strong>{lot.startingPrice}</strong> 灵石</span>
                {phase === 'open' && isPending && !lot.isPlayerConsigned && (
                  <span>
                    当前最高：
                    <strong>
                      {lot.currentBid > 0 ? `${lot.currentBid} 灵石` : '暂无出价'}
                    </strong>
                  </span>
                )}
              </div>

              {phase === 'open' && isPending && !lot.isPlayerConsigned && (
                <>
                  <div className="jy-auction-leader">
                    领先者：<strong>{lot.highestBidder || '待举牌'}</strong>
                    {lot.currentBid > 0 && (
                      <span className="jy-auction-step-hint">（最低加价 {lot.minStep || 5}）</span>
                    )}
                  </div>

                  {recentHistory.length > 0 && (
                    <ul className="jy-auction-history" aria-label="近期叫价记录">
                      {recentHistory.map((item, idx) => (
                        <li key={`${lot.lotId}-h-${idx}`}>
                          <span>{item.bidder}</span>
                          <span>{item.amount} 灵石</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {isAtAuctionVenue && (
                    <div className="jy-auction-actions">
                      {BID_STEPS.map((step) => {
                        const targetAmount = currentBase + step;
                        const belowMin = targetAmount < minRequired;
                        const lackSilver = silver < targetAmount;
                        const disabled = busy || belowMin || lackSilver;
                        const title = belowMin
                          ? `须不低于 ${minRequired} 灵石`
                          : lackSilver
                            ? `灵石不足（需 ${targetAmount}）`
                            : `出价 ${targetAmount} 灵石`;
                        return (
                          <button
                            key={step}
                            type="button"
                            className="hud-button hud-button-sm hud-button-primary"
                            disabled={disabled}
                            title={title}
                            onClick={() => onBidAuction?.({ lotId: lot.lotId, bidAmount: targetAmount })}
                          >
                            +{step} 灵石
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className="hud-button hud-button-sm"
                        disabled={busy}
                        onClick={() => onPassAuction?.({ lotId: lot.lotId })}
                      >
                        放弃
                      </button>
                    </div>
                  )}
                </>
              )}

              {phase === 'open' && isPending && lot.isPlayerConsigned && isAtAuctionVenue && (
                <div className="jy-auction-actions">
                  <button
                    type="button"
                    className="hud-button hud-button-sm hud-button-primary"
                    disabled={busy}
                    onClick={() => onPassAuction?.({ lotId: lot.lotId })}
                  >
                    当场落槌结算
                  </button>
                </div>
              )}

              {isSold && (
                <div className="jy-auction-settled-box is-sold">
                  <span>落槌价 <strong>{lot.soldPrice}</strong> 灵石</span>
                  <span>
                    得主：
                    <strong>
                      {lot.winner === '主角' ? '我方拍得' : (lot.winner || '场内拍走')}
                    </strong>
                  </span>
                </div>
              )}

              {isPassed && (
                <div className="jy-auction-settled-box is-passed">
                  <span>无人应价 · 已流拍</span>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* 预展期：寄拍行囊珍品折叠区 */}
      {phase === 'preview' && (
        <div className="jy-auction-consign-wrap">
          <button
            type="button"
            className="jy-auction-consign-toggle"
            aria-expanded={consignOpen}
            onClick={() => setConsignOpen((prev) => !prev)}
          >
            <span>寄拍行囊珍品（{consignedCount}/{MAX_CONSIGN_PER_CYCLE}）</span>
            <span>{consignOpen ? '收起 ▲' : '展开 ▼'}</span>
          </button>

          {consignOpen && (
            <div className="jy-auction-consign-body">
              <p className="jy-auction-consign-hint">
                仅受理估价 ≥ {MIN_CONSIGN_VALUE} 灵石、无原主印记的行囊物品或未御使法器；成交后扣一成佣金。
              </p>
              {consignCandidates.length === 0 ? (
                <div className="jy-auction-consign-empty">
                  行囊中暂无符合寄拍条件的珍品（已御使法器须先收回，带印记战利品不予受理）。
                </div>
              ) : (
                <div className="jy-auction-consign-list">
                  {consignCandidates.map((cand) => {
                    const quotaFull = consignedCount >= MAX_CONSIGN_PER_CYCLE;
                    return (
                      <div key={cand.key} className="jy-auction-consign-row">
                        <div className="jy-auction-consign-info">
                          <span className="jy-market-item-name">{cand.name}</span>
                          <span className="jy-market-tier-badge" data-tone={getTierTone(cand.tier)}>
                            {cand.tier}
                          </span>
                          {cand.qty > 1 && <span className="jy-market-qty-text">×{cand.qty}</span>}
                          <span className="jy-auction-est-price">估价约 {cand.estPrice} 灵石</span>
                        </div>
                        <button
                          type="button"
                          className="hud-button hud-button-sm hud-button-primary"
                          disabled={busy || quotaFull}
                          title={quotaFull ? '本期寄拍名额已满' : '寄拍该物品'}
                          onClick={() => onConsignAuction?.({
                            assetType: cand.assetType,
                            assetId: cand.assetId,
                          })}
                        >
                          寄拍
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AuctionPanel;
