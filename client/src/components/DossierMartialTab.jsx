import React, { useState } from 'react';

const LAYER_LABELS = ['一重', '二重', '三重', '四重', '五重', '六重', '七重', '八重', '九重'];

const ATTR_BADGE = {
  yang: { label: '阳', tone: 'yang' },
  yin: { label: '阴', tone: 'yin' },
  taiji: { label: '太', tone: 'taiji' }
};

const XIANXIA_ATTR_BADGE = {
  yang: { label: '刚', tone: 'yang' },
  yin: { label: '柔', tone: 'yin' },
  taiji: { label: '和', tone: 'taiji' }
};

const SLOT_META = [
  { key: 'real', label: '实', hint: '直攻 · 多招并蓄' },
  { key: 'feint', label: '虚', hint: '破防 · 撩隙变招' },
  { key: 'parry', label: '架', hint: '守御 · 沉桩卸力' },
  { key: 'rage', label: '怒', hint: '绝杀 · 蓄势爆发' }
];

const XIANXIA_SLOT_META = [
  { key: 'real', label: '攻', hint: '直攻术法 · 御器攻伐' },
  { key: 'feint', label: '破', hint: '牵制破禁 · 寻隙扰敌' },
  { key: 'parry', label: '护', hint: '护体灵盾 · 御敌卸力' },
  { key: 'rage', label: '绝', hint: '秘术绝杀 · 蓄灵一击' }
];

const BLUEPRINT_KIND_LABELS = {
  alchemy: '丹方',
  formation: '阵法',
  forging: '器谱',
  talisman: '符录'
};

const BLUEPRINT_ACTION_LABELS = {
  alchemy: '炼丹',
  formation: '布阵',
  forging: '炼器',
  talisman: '画符'
};

const getLayerLabel = (layer) => {
  const idx = Math.max(0, Math.min(LAYER_LABELS.length - 1, (Number(layer) || 1) - 1));
  return LAYER_LABELS[idx];
};

const countArtMoves = (moves) => {
  if (!moves || typeof moves !== 'object') return 0;
  return SLOT_META.reduce((total, slot) => (
    total + (Array.isArray(moves[slot.key]) ? moves[slot.key].length : 0)
  ), 0);
};

export function DossierMartialTab({
  martialArts = [],
  neigong = { activeId: null, learned: [] },
  blueprints,
  dossier,
  onSwitchNeigong,
  onQuickInsert,
  isXianxia = false
}) {
  const [expandedMap, setExpandedMap] = useState({});
  const attrBadgeMap = isXianxia ? XIANXIA_ATTR_BADGE : ATTR_BADGE;
  const slotMetaList = isXianxia ? XIANXIA_SLOT_META : SLOT_META;

  const safeNeigong = neigong && typeof neigong === 'object' ? neigong : { activeId: null, learned: [] };
  const learnedNeigong = Array.isArray(safeNeigong.learned) ? safeNeigong.learned : [];
  const activeNeigongId = safeNeigong.activeId || null;
  const artsList = Array.isArray(martialArts) ? martialArts : [];
  const rawBlueprints = Array.isArray(blueprints)
    ? blueprints
    : (Array.isArray(dossier?.blueprints) ? dossier.blueprints : []);
  const blueprintsList = rawBlueprints.filter(
    (bp) => bp && typeof bp === 'object' && typeof bp.name === 'string' && bp.name.trim()
  );

  const toggleArt = (artKey, currentExpanded) => {
    setExpandedMap((prev) => ({
      ...prev,
      [artKey]: !currentExpanded
    }));
  };

  return (
    <div className="jy-dossier-pane">
      {/* 内功心法 / 主修功法区块 */}
      <div className="status-section jy-dossier-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-jade" aria-hidden="true" />
          <h3 className="jy-heading-text">{isXianxia ? '主修功法' : '内功心法'}</h3>
        </div>

        {learnedNeigong.length === 0 ? (
          <p className="jy-dossier-empty">
            {isXianxia
              ? '尚未习得任何主修功法，研读入门玉简或拜宗可得真传。'
              : '尚未习得任何内功心法，入世寻缘可破初阶。'}
          </p>
        ) : (
          <div className="jy-dossier-list">
            {learnedNeigong.map((ng, idx) => {
              if (!ng || typeof ng !== 'object') return null;
              const ngKey = ng.id || ng.name || `ng-${idx}`;
              const isActive = Boolean(activeNeigongId && ng.id === activeNeigongId);
              const attrMeta = attrBadgeMap[ng.attr] || attrBadgeMap.taiji;
              const layerLabel = getLayerLabel(ng.layer);
              const ngTooltip = ng.summary ? `${ng.name}：${ng.summary}` : `${ng.name}（${layerLabel}）`;
              const meditateLabel = isXianxia ? '吐纳' : '调息';

              return (
                <div
                  key={ngKey}
                  className={`jy-dossier-card jy-dossier-ng-card${isActive ? ' is-active' : ''}`}
                >
                  <div className="jy-dossier-row">
                    <button
                      type="button"
                      className="jy-dossier-name-btn"
                      title={`点按填入「${ng.name}」${meditateLabel}句式${ng.summary ? ` · ${ng.summary}` : ''}`}
                      aria-label={`填入${isXianxia ? '功法' : '内功'}「${ng.name}」${meditateLabel}`}
                      onClick={() => onQuickInsert?.({ kind: 'neigong', neigong: ng })}
                    >
                      <span className="jy-dossier-name">{ng.name}</span>
                    </button>
                    <div className="jy-dossier-badges">
                      <span className="jy-dossier-layer">{layerLabel}</span>
                      <span className="jy-dossier-attr" data-tone={attrMeta.tone} title={ngTooltip}>
                        {attrMeta.label}
                      </span>
                    </div>
                  </div>

                  <div className="jy-dossier-subrow">
                    <span className="jy-dossier-meta-note" title={ng.summary || undefined}>
                      {ng.sect ? `${ng.sect}${isXianxia ? '功法' : '心法'}` : (isXianxia ? '散修功法' : '内功修持')}
                    </span>
                    <div className="jy-dossier-actions">
                      {isActive ? (
                        <span className="jy-dossier-active-seal">主修</span>
                      ) : (
                        <button
                          type="button"
                          className="jy-dossier-mini-btn"
                          title={`切换「${ng.name}」为主修${isXianxia ? '功法' : '内功'}`}
                          aria-label={`运转「${ng.name}」为主修${isXianxia ? '功法' : '内功'}`}
                          onClick={() => onSwitchNeigong?.(ng.id)}
                        >
                          运转
                        </button>
                      )}
                      <button
                        type="button"
                        className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                        title={`将运转「${ng.name}」${meditateLabel}填入输入框`}
                        aria-label={`以「${ng.name}」${meditateLabel}`}
                        onClick={() => onQuickInsert?.({ kind: 'neigong', neigong: ng })}
                      >
                        {meditateLabel}
                      </button>
                    </div>
                  </div>
                  {ng.summary && (
                    <div className="jy-dossier-item-desc">{ng.summary}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 外功武学 / 术法神通区块 */}
      <div className="status-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar" aria-hidden="true" />
          <h3 className="jy-heading-text">{isXianxia ? '术法神通' : '外功武学'}</h3>
        </div>

        {artsList.length === 0 ? (
          <p className="jy-dossier-empty">
            {isXianxia
              ? '尚未习得任何术法神通，参悟玉简、坊市请教或拜宗可得传授。'
              : '尚未习得任何外功招式，切磋或翻阅残谱可得传授。'}
          </p>
        ) : (
          <div className="jy-dossier-list">
            {artsList.map((art, idx) => {
              if (!art || typeof art !== 'object') return null;
              const artKey = art.id || art.name || `art-${idx}`;
              const isExpanded = expandedMap[artKey] ?? (idx === 0);
              const attrMeta = attrBadgeMap[art.attr] || attrBadgeMap.taiji;
              const layerLabel = getLayerLabel(art.layer);
              const totalMoves = countArtMoves(art.moves);

              return (
                <div
                  key={artKey}
                  className={`jy-dossier-card jy-dossier-art-card${isExpanded ? ' is-expanded' : ''}`}
                >
                  <button
                    type="button"
                    className="jy-dossier-art-toggle"
                    aria-expanded={isExpanded}
                    aria-label={`${isExpanded ? '收起' : '展开'}${isXianxia ? '术法' : '武学'}「${art.name}」${isXianxia ? '法诀' : '招式'}`}
                    title={art.summary || `${art.name}（${layerLabel}）`}
                    onClick={() => toggleArt(artKey, isExpanded)}
                  >
                    <span className="jy-dossier-art-title-wrap">
                      <span className="jy-dossier-name">{art.name}</span>
                      <span className="jy-dossier-layer">{layerLabel}</span>
                      {art.weapon && <span className="jy-dossier-tag">{art.weapon}</span>}
                      <span className="jy-dossier-attr" data-tone={attrMeta.tone}>{attrMeta.label}</span>
                    </span>
                    <span className="jy-dossier-art-right">
                      <span className="jy-dossier-count">{totalMoves}{isXianxia ? '式' : '招'}</span>
                      <span className="jy-dossier-chevron" aria-hidden="true">{isExpanded ? '▾' : '▸'}</span>
                    </span>
                  </button>

                  {isExpanded && (
                    <div className="jy-dossier-slots">
                      {art.summary && (
                        <div className="jy-dossier-item-desc" style={{ marginTop: 0, borderTop: 'none', paddingTop: 0 }}>
                          {art.summary}
                        </div>
                      )}
                      {slotMetaList.map((slotMeta) => {
                        const moves = Array.isArray(art.moves?.[slotMeta.key]) ? art.moves[slotMeta.key] : [];

                        return (
                          <div key={slotMeta.key} className="jy-dossier-slot-row">
                            <span
                              className="jy-dossier-slot-badge"
                              data-slot={slotMeta.key}
                              title={`${slotMeta.label}${isXianxia ? '法' : '招'} · ${slotMeta.hint}`}
                            >
                              {slotMeta.label}
                            </span>

                            {moves.length > 0 ? (
                              <div className="jy-dossier-move-list">
                                {moves.map((move, moveIdx) => {
                                  if (!move || typeof move !== 'object') return null;
                                  const moveKey = move.id || move.name || `${slotMeta.key}-${moveIdx}`;
                                  const hoverTip = move.summary ? `${move.summary}（${slotMeta.hint}）` : slotMeta.hint;

                                  return (
                                    <button
                                      key={moveKey}
                                      type="button"
                                      className="jy-dossier-move-btn"
                                      data-slot={slotMeta.key}
                                      title={hoverTip}
                                      aria-label={`施展${art.name}「${move.name}」（${slotMeta.label}）`}
                                      onClick={() => onQuickInsert?.({ kind: 'move', art, move, slot: slotMeta.key })}
                                    >
                                      {move.name}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="jy-dossier-slot-placeholder">
                                [{slotMeta.label}] 尚未领悟 · {isXianxia ? '参悟玉简或请教道友可补齐' : '观战或请教可补齐'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 已悟丹方与阵诀（仅仙侠模式且有图谱时显示） */}
      {isXianxia && blueprintsList.length > 0 && (
        <div className="status-section jy-dossier-section">
          <div className="jy-section-heading">
            <span className="jy-heading-bar jy-heading-bar-jade" aria-hidden="true" />
            <h3 className="jy-heading-text">已悟丹方与阵诀</h3>
          </div>

          <div className="jy-dossier-list">
            {blueprintsList.map((bp, idx) => {
              const bpKey = bp.id || bp.name || `bp-${idx}`;
              const kindLabel = BLUEPRINT_KIND_LABELS[bp.kind] || '图谱';
              const actionLabel = BLUEPRINT_ACTION_LABELS[bp.kind] || '施用';

              return (
                <div key={bpKey} className="jy-dossier-card">
                  <div className="jy-dossier-row">
                    <span className="jy-dossier-art-title-wrap">
                      <span className="jy-blueprint-kind" data-kind={bp.kind || 'other'}>
                        {kindLabel}
                      </span>
                      <button
                        type="button"
                        className="jy-dossier-name-btn"
                        title={`点按填入「${bp.name}」${actionLabel}草稿${bp.summary ? ` · ${bp.summary}` : ''}`}
                        aria-label={`以${kindLabel}「${bp.name}」${actionLabel}`}
                        onClick={() => onQuickInsert?.({ kind: 'blueprint', blueprint: bp })}
                      >
                        <span className="jy-dossier-name">{bp.name}</span>
                      </button>
                    </span>
                    <div className="jy-dossier-actions">
                      <button
                        type="button"
                        className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                        title={`将「${bp.name}」${actionLabel}填入输入框`}
                        aria-label={`${actionLabel}「${bp.name}」`}
                        onClick={() => onQuickInsert?.({ kind: 'blueprint', blueprint: bp })}
                      >
                        {actionLabel}
                      </button>
                    </div>
                  </div>
                  {bp.summary && (
                    <div className="jy-dossier-item-desc">{bp.summary}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default DossierMartialTab;
