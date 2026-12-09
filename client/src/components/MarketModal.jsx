import React, { useEffect, useMemo, useState } from 'react';
import { sanitizePlayerDossier } from '../utils/dossierEngine.js';
import {
  computeSellPrice,
  getNodeMarkets,
  hasOwnerMark,
  resolveCurrentNodeId,
} from '../utils/marketEngine.js';
import { FANREN_WORLD_MAP } from '../utils/worldMap.js';
import { AuctionPanel } from './AuctionPanel.jsx';

const AUCTION_TAB_KEY = '__auction__';

const resolveTierTone = (tier = '', category = '') => {
  const text = `${tier} ${category}`;
  if (text.includes('法宝')) return 'crimson';
  if (text.includes('符宝') || text.includes('未鉴定') || text.includes('极品')) return 'gold';
  if (text.includes('上品') || text.includes('中品') || text.includes('功法') || text.includes('manual')) return 'indigo';
  return 'jade';
};

const formatBadgeNum = (val) => (val > 0 ? `+${val}` : `${val}`);

function buildListingMicroBadges(listing) {
  const badges = [];
  const p = listing?.payload;
  if (!p || typeof p !== 'object') return badges;

  if (listing.entryType === 'gear' && p.stats && typeof p.stats === 'object') {
    const s = p.stats;
    if (Number(s.atk)) badges.push(`攻${s.atk}`);
    if (Number(s.def)) badges.push(`防${s.def}`);
    if (Number(s.rollMod)) badges.push(`斗${formatBadgeNum(Number(s.rollMod))}`);
    if (Number(s.neiliBonus)) badges.push(`修${formatBadgeNum(Number(s.neiliBonus))}`);
    if (Number(s.maxHpBonus)) badges.push(`血${formatBadgeNum(Number(s.maxHpBonus))}`);
    if (Number(s.compBonus)) badges.push(`识${formatBadgeNum(Number(s.compBonus))}`);
    if (Number(s.stealthMod)) badges.push(`匿${formatBadgeNum(Number(s.stealthMod))}`);
    return badges.slice(0, 3);
  }

  const eff = p.effects;
  if (eff && typeof eff === 'object') {
    const delta = eff.attrDelta || {};
    if (Number(delta.lingli)) badges.push(`灵${formatBadgeNum(Number(delta.lingli))}`);
    if (Number(delta.neili)) badges.push(`修${formatBadgeNum(Number(delta.neili))}`);
    if (Number(delta.hp)) badges.push(`血${formatBadgeNum(Number(delta.hp))}`);
    if (Number(delta.injury)) badges.push(`毒${formatBadgeNum(Number(delta.injury))}`);
    if (Number(delta.comprehension)) badges.push(`识${formatBadgeNum(Number(delta.comprehension))}`);
    if (Number(eff.nextRollBuff?.rollMod)) badges.push(`斗${formatBadgeNum(Number(eff.nextRollBuff.rollMod))}`);
    if (eff.unlockArtId) badges.push('参悟功法');
  }
  return badges.slice(0, 3);
}

export function MarketModal({
  isOpen = false,
  onClose,
  gameState = null,
  story = null,
  onBuyListing,
  onSellAsset,
  onBidAuction,
  onPassAuction,
  onConsignAuction,
  onHaggleInsert,
  busy = false,
}) {
  const effectiveState = useMemo(() => {
    const base = gameState && typeof gameState === 'object' ? gameState : {};
    if (base.storyId || base.genre) return base;
    return {
      ...base,
      storyId: story?.id || story?.storyId || 'fanren_xiuxian',
      genre: story?.genre || 'xianxia',
    };
  }, [gameState, story]);

  const currentNodeId = useMemo(
    () => resolveCurrentNodeId(effectiveState),
    [effectiveState]
  );

  const currentNodeName = useMemo(() => {
    const node = (FANREN_WORLD_MAP?.nodes || []).find((n) => n.id === currentNodeId);
    return node?.name || effectiveState.currentLocation || '青松坊市';
  }, [currentNodeId, effectiveState.currentLocation]);

  const marketView = useMemo(
    () => getNodeMarkets(effectiveState.marketState, currentNodeId, effectiveState),
    [effectiveState, currentNodeId]
  );

  const allShops = useMemo(() => ([
    ...(marketView.localShops || []).map((s) => ({ ...s, isLocal: true })),
    ...(marketView.remoteShops || []).map((s) => ({ ...s, isLocal: false })),
  ]), [marketView.localShops, marketView.remoteShops]);

  const [selectedKey, setSelectedKey] = useState('');
  const [subView, setSubView] = useState('shelf');
  const [localBusy, setLocalBusy] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedKey(allShops[0]?.id || AUCTION_TAB_KEY);
    setSubView('shelf');
    setToast(null);
    setLocalBusy(false);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const isBusy = Boolean(busy || localBusy);
  const silver = Math.max(0, Math.round(Number(effectiveState.playerAttributes?.silver) || 0));
  const dossier = sanitizePlayerDossier(effectiveState.playerDossier, {
    storyId: effectiveState.storyId,
    genre: effectiveState.genre,
  });
  const bagItems = Array.isArray(dossier?.bag?.items) ? dossier.bag.items : [];
  const bagGears = Array.isArray(dossier?.bag?.gears) ? dossier.bag.gears : [];
  const activeGears = Array.isArray(dossier?.activeGears) ? dossier.activeGears : [];
  const pendingPayoutSilver = Math.max(0, Math.round(Number(effectiveState.marketState?.pendingPayoutSilver) || 0));

  const isAuctionTab = selectedKey === AUCTION_TAB_KEY;
  const selectedShop = !isAuctionTab
    ? (allShops.find((s) => s.id === selectedKey) || allShops[0] || null)
    : null;

  const runAction = async (handler, payload) => {
    if (!handler || isBusy) return;
    setLocalBusy(true);
    try {
      const res = await handler(payload);
      if (res && res.ok === false) {
        setToast({ type: 'error', text: res.error || res.reason || '未能成行' });
      } else {
        setToast({ type: 'success', text: res?.eventSummary || res?.message || '交割已毕' });
      }
    } catch (err) {
      setToast({ type: 'error', text: err?.message || '坊市交割受阻' });
    } finally {
      setLocalBusy(false);
    }
  };

  const renderListingCard = (listing, { showHaggle = false } = {}) => {
    const microBadges = buildListingMicroBadges(listing);
    const outOfStock = (listing.stock ?? 0) <= 0;
    const lackSilver = silver < listing.price;
    const canTradeHere = Boolean(selectedShop?.isLocal);
    const tone = resolveTierTone(listing.tier, listing.category);

    return (
      <article
        key={listing.listingId}
        className={`jy-market-card ${outOfStock ? 'is-soldout' : ''}`}
      >
        <div className="jy-market-card-head">
          <span className="jy-market-item-name">{listing.name}</span>
          <div className="jy-market-badges">
            {listing.tier && (
              <span className="jy-market-tier-badge" data-tone={tone}>{listing.tier}</span>
            )}
            {listing.quality && (
              <span className="jy-market-quality-badge">{listing.quality}</span>
            )}
            {listing.tag && (
              <span className="jy-market-tag-badge">{listing.tag}</span>
            )}
          </div>
        </div>

        {microBadges.length > 0 ? (
          <div className="jy-market-micro-row">
            {microBadges.map((b) => (
              <span key={b} className="jy-market-micro-badge">{b}</span>
            ))}
          </div>
        ) : listing.effectHint ? (
          <p className="jy-market-hint" title={listing.effectHint}>{listing.effectHint}</p>
        ) : null}

        <div className="jy-market-card-foot">
          <div className="jy-market-price-stock">
            <span className="jy-market-price">
              <strong>{listing.price}</strong> 灵石
            </span>
            <span className={`jy-market-stock ${outOfStock ? 'is-empty' : ''}`}>
              {outOfStock ? '已售罄' : `余 ${listing.stock}`}
            </span>
          </div>

          <div className="jy-market-card-actions">
            <button
              type="button"
              className="hud-button hud-button-sm hud-button-primary"
              disabled={!canTradeHere || outOfStock || lackSilver || isBusy}
              title={!canTradeHere
                ? `须前往${selectedShop?.nodeName}方可购入`
                : lackSilver
                  ? `灵石不足（需 ${listing.price}）`
                  : '立即购入'}
              onClick={() => runAction(onBuyListing, {
                shopId: selectedShop.id,
                listingId: listing.listingId,
                qty: 1,
              })}
            >
              购入
            </button>
            {showHaggle && (
              <button
                type="button"
                className="hud-button hud-button-sm"
                disabled={!canTradeHere || outOfStock || isBusy}
                title={!canTradeHere ? `须前往${selectedShop?.nodeName}方可议价` : '填入行动框试探议价'}
                onClick={() => {
                  onHaggleInsert?.(`前往${selectedShop.name}向${selectedShop.keeperName}查验「${listing.name}」成色并试探议价`);
                  onClose?.();
                }}
              >
                议价
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const sellAssets = [
    ...bagItems.map((asset, idx) => ({ asset, assetType: 'item', key: `item-${asset.id || asset.name}-${idx}` })),
    ...bagGears.map((asset, idx) => ({ asset, assetType: 'gear', key: `gear-${asset.id || asset.name}-${idx}` })),
  ];

  return (
    <div className="modal-overlay jy-market-overlay" onClick={onClose}>
      <div
        className="modal-content jy-market-modal"
        role="dialog"
        aria-modal="true"
        aria-label="坊市百宝"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部栏 */}
        <header className="modal-header jy-market-header">
          <div className="jy-market-title-group">
            <h3>坊市百宝</h3>
            <span className="jy-market-pill jy-market-pill-loc">{currentNodeName}</span>
            <span className="jy-market-pill jy-market-pill-silver">灵石 {silver}</span>
          </div>
          <button
            type="button"
            className="modal-close jy-market-close"
            aria-label="关闭坊市"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        {/* 操作反馈提示条 */}
        {toast && (
          <div
            className={`jy-market-toast ${toast.type === 'error' ? 'is-error' : 'is-success'}`}
            role="status"
            aria-live="polite"
          >
            <span>{toast.text}</span>
            <button
              type="button"
              className="jy-market-toast-close"
              aria-label="关闭提示"
              onClick={() => setToast(null)}
            >
              ×
            </button>
          </div>
        )}

        {/* 商铺 / 拍卖会导航条 */}
        <nav className="jy-market-nav" role="tablist" aria-label="坊市商铺切换">
          <div className="jy-market-shop-tabs">
            {allShops.map((shop) => {
              const active = !isAuctionTab && selectedShop?.id === shop.id;
              return (
                <button
                  key={shop.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`jy-market-tab ${shop.isLocal ? 'is-local' : 'is-remote'} ${active ? 'is-active' : ''}`}
                  onClick={() => {
                    setSelectedKey(shop.id);
                    setSubView('shelf');
                  }}
                >
                  <span>{shop.name}</span>
                  {!shop.isLocal && <span className="jy-market-remote-badge">异地·仅阅</span>}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            role="tab"
            aria-selected={isAuctionTab}
            className={`jy-market-tab jy-market-auction-tab ${isAuctionTab ? 'is-active' : ''}`}
            onClick={() => setSelectedKey(AUCTION_TAB_KEY)}
          >
            <span>拍卖会</span>
            {marketView.auction?.phase === 'open' && (
              <span className="jy-market-open-badge">开拍中</span>
            )}
          </button>
        </nav>

        {/* 主内容区 */}
        <div className="jy-market-body">
          {isAuctionTab ? (
            <AuctionPanel
              auction={marketView.auction}
              isAtAuctionVenue={marketView.isAtAuctionVenue}
              silver={silver}
              bagItems={bagItems}
              bagGears={bagGears}
              pendingPayoutSilver={pendingPayoutSilver}
              busy={isBusy}
              onBidAuction={(payload) => runAction(onBidAuction, payload)}
              onPassAuction={(payload) => runAction(onPassAuction, payload)}
              onConsignAuction={(payload) => runAction(onConsignAuction, payload)}
            />
          ) : selectedShop ? (
            <div className="jy-market-shop-view">
              {/* 商铺信息与子视角切换 */}
              <div className="jy-market-subbar">
                <div className="jy-market-shop-meta">
                  <strong>{selectedShop.name}</strong>
                  <span>掌柜：{selectedShop.keeperName} · {selectedShop.sectName}</span>
                </div>
                <div className="jy-market-subtabs" role="tablist" aria-label="商铺视角">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={subView === 'shelf'}
                    className={`hud-button hud-button-sm ${subView === 'shelf' ? 'hud-button-primary' : ''}`}
                    onClick={() => setSubView('shelf')}
                  >
                    逛货架
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={subView === 'sell'}
                    className={`hud-button hud-button-sm ${subView === 'sell' ? 'hud-button-primary' : ''}`}
                    onClick={() => setSubView('sell')}
                  >
                    出售变现
                  </button>
                </div>
              </div>

              {!selectedShop.isLocal && (
                <div className="jy-market-remote-banner" role="status">
                  当前身处【{currentNodeName}】，仅可查阅上次抄录市价，需前往【{selectedShop.nodeName}】方可交易
                </div>
              )}

              {subView === 'shelf' ? (
                <div className="jy-market-shelf">
                  {Array.isArray(selectedShop.staples) && selectedShop.staples.length > 0 && (
                    <section className="jy-market-section">
                      <div className="jy-market-section-head">
                        <h4>常驻底货</h4>
                        <span className="jy-market-section-note">长年备货 · 随需采买</span>
                      </div>
                      <div className="jy-market-grid">
                        {selectedShop.staples.map((l) => renderListingCard(l, { showHaggle: false }))}
                      </div>
                    </section>
                  )}

                  <section className="jy-market-section">
                    <div className="jy-market-section-head">
                      <h4>{selectedShop.kind === 'stall' ? '摊位奇珍' : '本轮特货'}</h4>
                      <span className="jy-market-countdown">
                        距下次上新还剩 {selectedShop.turnsUntilRefresh ?? 0} 回合
                      </span>
                    </div>
                    {Array.isArray(selectedShop.rotations) && selectedShop.rotations.length > 0 ? (
                      <div className="jy-market-grid">
                        {selectedShop.rotations.map((l) => renderListingCard(l, { showHaggle: true }))}
                      </div>
                    ) : (
                      <div className="jy-market-empty">本轮特货已售罄，静候下轮补货。</div>
                    )}
                  </section>
                </div>
              ) : (
                <div className="jy-market-sell">
                  <div className="jy-market-sell-tip">
                    <span>
                      已御使法器需先收回行囊方可售出
                      {activeGears.length > 0 ? `（当前已御使 ${activeGears.length} 件）` : ''}
                    </span>
                  </div>

                  {sellAssets.length === 0 ? (
                    <div className="jy-market-empty">储物袋中暂无可出手之物品或法器。</div>
                  ) : (
                    <div className="jy-market-sell-list">
                      {sellAssets.map(({ asset, assetType, key }) => {
                        const quote = computeSellPrice(asset, selectedShop, effectiveState);
                        const marked = hasOwnerMark(asset);
                        const qty = assetType === 'item' ? Math.max(1, Math.round(Number(asset.qty) || 1)) : 1;
                        const rejectMarked = marked && !selectedShop.acceptsMarkedLoot;
                        const canSell = Boolean(selectedShop.isLocal && quote.allowed && !isBusy);

                        return (
                          <div key={key} className="jy-market-sell-row">
                            <div className="jy-market-sell-info">
                              <div className="jy-market-sell-title">
                                <span className="jy-market-item-name">{asset.name}</span>
                                <span
                                  className="jy-market-tier-badge"
                                  data-tone={resolveTierTone(asset.tier || asset.quality || '')}
                                >
                                  {assetType === 'gear' ? (asset.tier || '法器') : (asset.quality || asset.category || '行囊物')}
                                </span>
                                {qty > 1 && <span className="jy-market-qty-text">×{qty}</span>}
                              </div>

                              {rejectMarked || !quote.allowed ? (
                                <span className="jy-market-reject-note">
                                  正规商铺拒收（需往鬼市销赃）
                                </span>
                              ) : (
                                <div className="jy-market-quote-meta">
                                  <span className="jy-market-price">
                                    收购价 <strong>{quote.unitPrice}</strong> 灵石
                                  </span>
                                  {quote.bonusNote && (
                                    <span className="jy-market-tag-badge">{quote.bonusNote}</span>
                                  )}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              className="hud-button hud-button-sm hud-button-primary"
                              disabled={!canSell}
                              title={!selectedShop.isLocal
                                ? `须前往${selectedShop.nodeName}方可售出`
                                : !quote.allowed
                                  ? '该商铺拒收此物'
                                  : '售出 1 件'}
                              onClick={() => runAction(onSellAsset, {
                                shopId: selectedShop.id,
                                assetType,
                                assetId: asset.id || asset.name,
                                qty: 1,
                              })}
                            >
                              售出
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default MarketModal;
