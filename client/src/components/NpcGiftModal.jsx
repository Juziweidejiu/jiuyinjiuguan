import React, { useEffect, useState } from 'react';
import { computeNpcGiftAffinityDelta } from '../utils/npcPouch';

const XIANXIA_NPC_TIER_LABELS = {
  mortal: '凡人',
  novice: '炼气',
  adept: '筑基',
  master: '结丹',
  grandmaster: '元婴'
};

const XIANXIA_SECT_LABELS = {
  qingshuanggu: '青霜谷',
  chiyanmen: '赤焰门',
  baiyaotang: '百药堂',
  xuanyinzong: '玄阴宗',
  sanxiumeng: '散修盟',
  baibaoge: '百宝阁',
  cangming: '沧溟拍卖行'
};

const SILVER_PRESETS = [5, 10, 20, 50];

function buildGearStatBadges(gear) {
  const stats = gear?.stats && typeof gear.stats === 'object' ? gear.stats : {};
  const badges = [];
  if (Number(stats.atk)) badges.push(`攻 ${stats.atk}`);
  if (Number(stats.def)) badges.push(`防 ${stats.def}`);
  if (Number(stats.rollMod)) badges.push(`斗 ${stats.rollMod > 0 ? `+${stats.rollMod}` : stats.rollMod}`);
  if (Number(stats.maxHpBonus)) badges.push(`血 +${stats.maxHpBonus}`);
  if (Number(stats.neiliBonus)) badges.push(`修 +${stats.neiliBonus}`);
  return badges;
}

export function NpcGiftModal({
  isOpen = false,
  npc = null,
  gameState = null,
  onClose,
  onGiftAsset,
  busy = false
}) {
  const [activeTab, setActiveTab] = useState('items');
  const [silverInput, setSilverInput] = useState('10');
  const [localBusy, setLocalBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const npcId = npc?.id || '';

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('items');
    setSilverInput('10');
    setLocalBusy(false);
    setFeedback(null);
  }, [isOpen, npcId]);

  if (!isOpen || !npc) return null;

  const isBusy = Boolean(busy || localBusy);
  const npcName = npc.name || npcId || '道友';
  const tierLabel = npc.tier ? (XIANXIA_NPC_TIER_LABELS[npc.tier] || npc.tier) : '';
  const rawSectId = typeof npc.sectId === 'string' ? npc.sectId.trim() : '';
  const sectLabel = (rawSectId && rawSectId !== 'none')
    ? (npc.sectName || XIANXIA_SECT_LABELS[rawSectId] || rawSectId)
    : '';
  const rawAffinity = Number(npc.status?.['好感度'] ?? npc.attributes?.relation ?? 0);
  const affinity = Math.max(0, Math.min(100, Math.round(Number.isFinite(rawAffinity) ? rawAffinity : 0)));

  const bag = gameState?.playerDossier?.bag || {};
  const bagItems = Array.isArray(bag.items)
    ? bag.items.filter((item) => item && typeof item === 'object' && item.name)
    : [];
  const bagGears = Array.isArray(bag.gears)
    ? bag.gears.filter((gear) => gear && typeof gear === 'object' && gear.name)
    : [];
  const activeGears = Array.isArray(gameState?.playerDossier?.activeGears)
    ? gameState.playerDossier.activeGears
    : [];
  const playerSilver = Math.max(0, Math.round(Number(gameState?.playerAttributes?.silver) || 0));

  const trimmedSilver = String(silverInput ?? '').trim();
  const parsedSilver = trimmedSilver === '' ? NaN : Number(trimmedSilver);
  const isValidSilverInt = Number.isInteger(parsedSilver) && Number.isFinite(parsedSilver) && parsedSilver > 0;
  const isSilverWithinBalance = isValidSilverInt && parsedSilver <= playerSilver;
  const silverEstDelta = isSilverWithinBalance
    ? computeNpcGiftAffinityDelta(npc, { silver: parsedSilver })
    : 0;

  const handleGift = async (payload) => {
    if (typeof onGiftAsset !== 'function' || isBusy) return;
    setLocalBusy(true);
    try {
      const res = await onGiftAsset(payload);
      if (res && res.ok === false) {
        setFeedback({
          type: 'error',
          text: res.error || '赠礼未能送出',
          equippedUpgrade: ''
        });
      } else {
        const deltaNum = Number(res?.relationDelta);
        const hasDelta = Number.isFinite(deltaNum) && deltaNum > 0;
        const upgradeName = typeof res?.equippedUpgrade === 'string'
          ? res.equippedUpgrade.trim()
          : String(res?.equippedUpgrade?.name || '').trim();
        setFeedback({
          type: 'success',
          text: hasDelta
            ? `赠予成功 · 好感度 +${deltaNum}`
            : (res?.eventSummary || '赠予成功'),
          equippedUpgrade: upgradeName
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || '赠礼未能送出',
        equippedUpgrade: ''
      });
    } finally {
      setLocalBusy(false);
    }
  };

  return (
    <div
      className="jy-market-overlay jy-gift-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`向${npcName}赠礼`}
      onClick={() => onClose?.()}
    >
      <div className="jy-gift-modal" onClick={(e) => e.stopPropagation()}>
        <header className="jy-gift-header">
          <div className="jy-gift-title-group">
            <h3>{`向 ${npcName} 赠礼`}</h3>
            <div className="jy-gift-meta-badges">
              {tierLabel && <span className="jy-gift-badge jy-gift-badge-tier">{tierLabel}</span>}
              {sectLabel && <span className="jy-gift-badge jy-gift-badge-sect">{sectLabel}</span>}
              <span className="jy-gift-badge jy-gift-badge-affinity">{`好感度 ${affinity}/100`}</span>
            </div>
          </div>
          <button
            type="button"
            className="hud-button hud-button-sm jy-gift-close"
            aria-label="关闭赠礼浮层"
            onClick={() => onClose?.()}
          >
            ×
          </button>
        </header>

        {feedback && (
          <div
            className={`jy-gift-feedback ${feedback.type === 'error' ? 'is-error' : 'is-success'}`}
            role="status"
          >
            <div className="jy-gift-feedback-main">
              <span>{feedback.text}</span>
              {feedback.equippedUpgrade && (
                <span className="jy-gift-upgrade-banner">
                  {`对方欣喜换装了新佩器：${feedback.equippedUpgrade}！`}
                </span>
              )}
            </div>
            <button
              type="button"
              className="jy-gift-feedback-close"
              aria-label="关闭提示"
              onClick={() => setFeedback(null)}
            >
              ×
            </button>
          </div>
        )}

        <nav className="jy-gift-tabs" role="tablist" aria-label="赠礼类别">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'items'}
            className={`jy-gift-tab${activeTab === 'items' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('items')}
          >
            {`行囊物品 (${bagItems.length})`}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'gears'}
            className={`jy-gift-tab${activeTab === 'gears' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('gears')}
          >
            {`未御法器 (${bagGears.length})`}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'silver'}
            className={`jy-gift-tab${activeTab === 'silver' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('silver')}
          >
            赠予灵石
          </button>
        </nav>

        <div className="jy-gift-body">
          {activeTab === 'items' && (
            bagItems.length === 0 ? (
              <div className="jy-gift-empty">行囊之中暂无可赠之物品。</div>
            ) : (
              <div className="jy-gift-list">
                {bagItems.map((item, idx) => {
                  const qty = Math.max(1, Math.round(Number(item.qty) || 1));
                  const estDelta = computeNpcGiftAffinityDelta(npc, { item: { ...item, qty: 1 } });
                  const qualityLabel = item.quality || item.category || '行囊物';
                  return (
                    <div key={item.id || `${item.name}-${idx}`} className="jy-gift-row">
                      <div className="jy-gift-row-info">
                        <div className="jy-gift-row-title">
                          <span className="jy-gift-item-name">{item.name}</span>
                          <span className="jy-gift-qty">{`×${qty}`}</span>
                          <span className="jy-gift-tag">{qualityLabel}</span>
                          <span className="jy-gift-est">{`预计好感 +${estDelta}`}</span>
                        </div>
                        {item.summary && <div className="jy-gift-item-desc">{item.summary}</div>}
                      </div>
                      <button
                        type="button"
                        className="hud-button hud-button-sm hud-button-primary jy-gift-send-btn"
                        disabled={isBusy}
                        onClick={() => handleGift({
                          npcId,
                          assetType: 'item',
                          assetId: item.id || item.name,
                          qty: 1
                        })}
                      >
                        赠出
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {activeTab === 'gears' && (
            <div className="jy-gift-gears-wrap">
              <div className="jy-gift-tip">
                {`已御使法器需先收回行囊方可相赠${activeGears.length > 0 ? `（当前已御使 ${activeGears.length} 件）` : ''}`}
              </div>
              {bagGears.length === 0 ? (
                <div className="jy-gift-empty">行囊中暂无未御法器。</div>
              ) : (
                <div className="jy-gift-list">
                  {bagGears.map((gear, idx) => {
                    const estDelta = computeNpcGiftAffinityDelta(npc, { gear });
                    const statBadges = buildGearStatBadges(gear);
                    return (
                      <div key={gear.id || `${gear.name}-${idx}`} className="jy-gift-row">
                        <div className="jy-gift-row-info">
                          <div className="jy-gift-row-title">
                            <span className="jy-gift-item-name">{gear.name}</span>
                            <span className="jy-gift-tag">{gear.tier || '法器'}</span>
                            <span className="jy-gift-est">{`预计好感 +${estDelta}`}</span>
                          </div>
                          {statBadges.length > 0 && (
                            <div className="jy-gift-stat-row">
                              {statBadges.map((badge) => (
                                <span key={badge} className="jy-gift-stat-badge">{badge}</span>
                              ))}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="hud-button hud-button-sm hud-button-primary jy-gift-send-btn"
                          disabled={isBusy}
                          onClick={() => handleGift({
                            npcId,
                            assetType: 'gear',
                            assetId: gear.id || gear.name
                          })}
                        >
                          赠出
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'silver' && (
            <div className="jy-gift-silver-panel">
              <div className="jy-gift-silver-balance">
                <span>当前灵石余额：</span>
                <strong>{playerSilver}</strong>
              </div>

              <div className="jy-gift-silver-presets">
                {SILVER_PRESETS.map((preset) => {
                  const isActivePreset = isValidSilverInt && parsedSilver === preset;
                  const disabled = preset > playerSilver || isBusy;
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={`jy-gift-preset-btn${isActivePreset ? ' is-active' : ''}`}
                      disabled={disabled}
                      onClick={() => setSilverInput(String(preset))}
                    >
                      {`${preset} 灵石`}
                    </button>
                  );
                })}
              </div>

              <div className="jy-gift-silver-custom">
                <label htmlFor="jy-gift-silver-input" className="jy-gift-silver-label">
                  自定义数额：
                </label>
                <input
                  id="jy-gift-silver-input"
                  type="number"
                  min={1}
                  max={Math.max(1, playerSilver)}
                  step={1}
                  className="jy-gift-silver-input"
                  value={silverInput}
                  onChange={(e) => setSilverInput(e.target.value)}
                  aria-label="赠予灵石数量"
                />
                {isSilverWithinBalance ? (
                  <span className="jy-gift-est">{`预计好感 +${silverEstDelta}`}</span>
                ) : (
                  <span className="jy-gift-silver-warn">
                    {!isValidSilverInt ? '请输入正整数灵石数' : '灵石余额不足'}
                  </span>
                )}
              </div>

              <div className="jy-gift-silver-actions">
                <button
                  type="button"
                  className="hud-button hud-button-sm hud-button-primary jy-gift-send-btn"
                  disabled={!isSilverWithinBalance || isBusy}
                  onClick={() => handleGift({
                    npcId,
                    assetType: 'silver',
                    silver: parsedSilver
                  })}
                >
                  赠出灵石
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default NpcGiftModal;
