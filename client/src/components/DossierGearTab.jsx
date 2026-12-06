import React from 'react';

const EQUIP_SLOTS = [
  { key: 'weapon', label: '兵刃' },
  { key: 'armor', label: '护甲' },
  { key: 'accessory', label: '饰品' }
];

const SLOT_LABELS = {
  weapon: '兵刃',
  armor: '护甲',
  accessory: '饰品'
};

const ITEM_CATEGORY_META = {
  consumable: { label: '丹药饮馔', actionText: '使用', actionTitle: '取出使用并填入输入框' },
  manual: { label: '书册', actionText: '研读', actionTitle: '翻阅研读并填入输入框' },
  curio: { label: '奇珍', actionText: null, actionTitle: '' }
};

const formatGearBonus = (bonus) => {
  const num = Number(bonus);
  return Number.isFinite(num) && num !== 0 ? `+${num}` : '+0';
};

const buildItemTooltip = (item) => {
  const parts = [];
  if (item.effectHint) parts.push(item.effectHint);
  if (item.summary) parts.push(item.summary);
  return parts.join(' · ') || item.name;
};

export function DossierGearTab({
  equipment = {},
  bag = {},
  onEquipGear,
  onUnequipSlot,
  onQuickInsert
}) {
  const safeEquipment = equipment && typeof equipment === 'object' ? equipment : {};
  const safeBag = bag && typeof bag === 'object' ? bag : {};
  const bagGears = Array.isArray(safeBag.gears) ? safeBag.gears : [];
  const bagItems = Array.isArray(safeBag.items) ? safeBag.items : [];

  return (
    <div className="jy-dossier-pane">
      {/* 佩身装备三槽 */}
      <div className="status-section jy-dossier-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-gold" aria-hidden="true" />
          <h3 className="jy-heading-text">佩身装备</h3>
        </div>

        <div className="jy-dossier-list">
          {EQUIP_SLOTS.map((slot) => {
            const gear = safeEquipment[slot.key];
            const hasGear = Boolean(gear && typeof gear === 'object' && gear.name);

            return (
              <div
                key={slot.key}
                className={`jy-dossier-equip-slot${hasGear ? ' is-filled' : ' is-empty'}`}
                title={hasGear ? (gear.summary || gear.name) : `${slot.label}空悬未佩`}
              >
                <span className="jy-dossier-slot-label">{slot.label}</span>
                {hasGear ? (
                  <div className="jy-dossier-equip-body">
                    <div className="jy-dossier-equip-info">
                      <span className="jy-dossier-name">{gear.name}</span>
                      {gear.tier && <span className="jy-dossier-tag">{gear.tier}</span>}
                      <span className="jy-dossier-bonus">{formatGearBonus(gear.gearBonus)}</span>
                    </div>
                    <button
                      type="button"
                      className="jy-dossier-mini-btn"
                      title={`卸下${slot.label}「${gear.name}」收入行囊`}
                      aria-label={`卸下${slot.label}「${gear.name}」`}
                      onClick={() => onUnequipSlot?.(slot.key)}
                    >
                      卸下
                    </button>
                  </div>
                ) : (
                  <span className="jy-dossier-empty-slot">空悬未佩</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 行囊备用器具 */}
      <div className="status-section jy-dossier-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-jade" aria-hidden="true" />
          <h3 className="jy-heading-text">行囊器具</h3>
        </div>

        {bagGears.length === 0 ? (
          <p className="jy-dossier-empty">行囊内无备用兵刃护具</p>
        ) : (
          <div className="jy-dossier-list">
            {bagGears.map((gear, idx) => {
              if (!gear || typeof gear !== 'object') return null;
              const gearKey = gear.id || gear.name || `gear-${idx}`;
              const slotLabel = SLOT_LABELS[gear.slot] || gear.slot || '器具';

              return (
                <div
                  key={gearKey}
                  className="jy-dossier-card jy-dossier-gear-card"
                  title={gear.summary || gear.name}
                >
                  <div className="jy-dossier-row">
                    <div className="jy-dossier-equip-info">
                      <span className="jy-dossier-name">{gear.name}</span>
                      <span className="jy-dossier-tag">{slotLabel}</span>
                      {gear.tier && <span className="jy-dossier-tag">{gear.tier}</span>}
                      <span className="jy-dossier-bonus">{formatGearBonus(gear.gearBonus)}</span>
                    </div>
                    <button
                      type="button"
                      className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                      title={`佩带「${gear.name}」至${slotLabel}槽`}
                      aria-label={`佩带「${gear.name}」`}
                      onClick={() => onEquipGear?.(gear.id)}
                    >
                      佩带
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 丹药书册与杂物 */}
      <div className="status-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar" aria-hidden="true" />
          <h3 className="jy-heading-text">丹药书册</h3>
        </div>

        {bagItems.length === 0 ? (
          <p className="jy-dossier-empty">随身空空，未携丹药秘札</p>
        ) : (
          <div className="jy-dossier-list">
            {bagItems.map((item, idx) => {
              if (!item || typeof item !== 'object') return null;
              const itemKey = item.id || item.name || `item-${idx}`;
              const catMeta = ITEM_CATEGORY_META[item.category] || {
                label: '杂物',
                actionText: null,
                actionTitle: ''
              };
              const qty = Number.isFinite(Number(item.qty)) ? Number(item.qty) : 1;
              const tooltip = buildItemTooltip(item);

              return (
                <div
                  key={itemKey}
                  className="jy-dossier-card jy-dossier-item-card"
                  title={tooltip}
                >
                  <div className="jy-dossier-row">
                    <div className="jy-dossier-equip-info">
                      <span className="jy-dossier-name">{item.name}</span>
                      <span className="jy-dossier-qty">×{qty}</span>
                      <span className="jy-dossier-cat-tag" data-category={item.category || 'curio'}>
                        {catMeta.label}
                      </span>
                    </div>
                    {catMeta.actionText && (
                      <button
                        type="button"
                        className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                        title={`${catMeta.actionTitle}：${tooltip}`}
                        aria-label={`${catMeta.actionText}「${item.name}」`}
                        onClick={() => onQuickInsert?.({ kind: 'item', item })}
                      >
                        {catMeta.actionText}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default DossierGearTab;
