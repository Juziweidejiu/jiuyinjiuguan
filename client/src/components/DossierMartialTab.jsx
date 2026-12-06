import React, { useState } from 'react';
import { formatNeigongEffectTags, getSpellProficiencyInfo } from '../utils/dossierEngine';

const LAYER_LABELS = ['一重', '二重', '三重', '四重', '五重', '六重', '七重', '八重', '九重'];

const ATTR_BADGE = {
  yang: { label: '阳', tone: 'yang' },
  yin: { label: '阴', tone: 'yin' },
  taiji: { label: '太', tone: 'taiji' }
};

const SLOT_META = [
  { key: 'real', label: '实', hint: '直攻 · 多招并蓄' },
  { key: 'feint', label: '虚', hint: '破防 · 撩隙变招' },
  { key: 'parry', label: '架', hint: '守御 · 沉桩卸力' },
  { key: 'rage', label: '怒', hint: '绝杀 · 蓄势爆发' }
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

const collectFlatArtMoves = (moves) => {
  if (!moves || typeof moves !== 'object') return [];
  const result = [];
  SLOT_META.forEach((slot) => {
    const list = Array.isArray(moves[slot.key]) ? moves[slot.key] : [];
    list.forEach((move, idx) => {
      if (move && typeof move === 'object' && move.name) {
        result.push({ move, slotKey: slot.key, key: move.id || `${slot.key}-${move.name}-${idx}` });
      }
    });
  });
  return result;
};

export function DossierMartialTab({
  martialArts = [],
  neigong = { activeId: null, learned: [] },
  blueprints,
  dossier,
  pendingRefinement = null,
  playerNeili = 0,
  onSwitchNeigong,
  onPreviewRespecNeigong,
  onRespecNeigong,
  onQuickInsert,
  isXianxia = false
}) {
  const [expandedMap, setExpandedMap] = useState({});
  const [respecState, setRespecState] = useState(null);

  const safeNeigong = neigong && typeof neigong === 'object' ? neigong : { activeId: null, learned: [] };
  const learnedNeigong = Array.isArray(safeNeigong.learned) ? safeNeigong.learned : [];
  const activeNeigongId = safeNeigong.activeId || null;
  const artsList = Array.isArray(martialArts) ? martialArts : [];
  const pendingNeiliVal = Math.max(0, Math.round(Number(pendingRefinement?.neili || 0)));
  const currentNeiliVal = Math.max(0, Number(playerNeili) || 0);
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

  const handleRequestRespecPreview = async (ngId) => {
    if (!ngId) return;
    if (!onPreviewRespecNeigong) {
      onSwitchNeigong?.(ngId);
      return;
    }
    setRespecState({ neigongId: ngId, loading: true, preview: null, error: '', confirming: false });
    try {
      const preview = await Promise.resolve(onPreviewRespecNeigong(ngId));
      if (!preview || typeof preview !== 'object') {
        setRespecState({ neigongId: ngId, loading: false, preview: null, error: '无法获取转修预览', confirming: false });
        return;
      }
      setRespecState({
        neigongId: ngId,
        loading: false,
        preview,
        error: preview.ok ? '' : (preview.reason || '当前不满足转修条件'),
        confirming: false
      });
    } catch (err) {
      setRespecState({
        neigongId: ngId,
        loading: false,
        preview: null,
        error: err?.message || '获取转修预览失败',
        confirming: false
      });
    }
  };

  const handleConfirmRespec = async (ngId) => {
    if (!ngId || !onRespecNeigong) return;
    setRespecState((prev) => (prev ? { ...prev, confirming: true } : prev));
    try {
      const res = await Promise.resolve(onRespecNeigong(ngId));
      if (res && res.ok === false) {
        setRespecState((prev) => (prev ? { ...prev, confirming: false, error: res.reason || res.error || '转修失败' } : null));
        return;
      }
      setRespecState(null);
    } catch (err) {
      setRespecState((prev) => (prev ? { ...prev, confirming: false, error: err?.message || '转修失败' } : null));
    }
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
              const attrMeta = ATTR_BADGE[ng.attr] || ATTR_BADGE.taiji;
              const layerLabel = getLayerLabel(ng.layer);
              const ngTooltip = ng.summary ? `${ng.name}：${ng.summary}` : `${ng.name}（${layerLabel}）`;
              const hasPendingRefine = isXianxia && pendingNeiliVal > 0;
              const meditateLabel = isXianxia
                ? (hasPendingRefine ? '入定炼化' : '打坐吐纳')
                : '调息';
              const quickInsertPayload = hasPendingRefine
                ? { kind: 'refine', neigong: ng, pendingNeili: pendingNeiliVal }
                : { kind: 'neigong', neigong: ng };
              const effectTags = isXianxia ? formatNeigongEffectTags(ng) : [];
              const isAtCap = isXianxia && Number(ng.maxNeili) > 0 && currentNeiliVal >= Number(ng.maxNeili);
              const isRespecOpen = isXianxia && respecState?.neigongId === ng.id;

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
                      onClick={() => onQuickInsert?.(quickInsertPayload)}
                    >
                      <span className="jy-dossier-name">{ng.name}</span>
                    </button>
                    <div className="jy-dossier-badges">
                      <span className="jy-dossier-layer">{layerLabel}</span>
                      {isXianxia ? (
                        ng.element && (
                          <span className="jy-dossier-element" title={ngTooltip}>
                            {ng.element}
                          </span>
                        )
                      ) : (
                        <span className="jy-dossier-attr" data-tone={attrMeta.tone} title={ngTooltip}>
                          {attrMeta.label}
                        </span>
                      )}
                    </div>
                  </div>

                  {isXianxia && effectTags.length > 0 && (
                    <div className="jy-neigong-tags">
                      {effectTags.map((tag) => (
                        <span key={tag} className="jy-neigong-tag">{tag}</span>
                      ))}
                    </div>
                  )}

                  {isAtCap && (
                    <div className="jy-neigong-cap-alert">
                      已至本卷极境 · 需转修高阶功法
                    </div>
                  )}

                  <div className="jy-dossier-subrow">
                    <span className="jy-dossier-meta-note" title={ng.summary || undefined}>
                      {ng.sect ? `${ng.sect}${isXianxia ? '功法' : '心法'}` : (isXianxia ? '散修功法' : '内功修持')}
                    </span>
                    <div className="jy-dossier-actions">
                      {isActive ? (
                        (!isXianxia || learnedNeigong.length > 1) && (
                          <span className="jy-dossier-active-seal">主修</span>
                        )
                      ) : isXianxia ? (
                        <button
                          type="button"
                          className="jy-dossier-mini-btn"
                          title={`预览转修「${ng.name}」的修为保留与代价`}
                          aria-label={`转修「${ng.name}」为主修功法`}
                          onClick={() => handleRequestRespecPreview(ng.id)}
                        >
                          转修
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="jy-dossier-mini-btn"
                          title={`切换「${ng.name}」为主修内功`}
                          aria-label={`运转「${ng.name}」为主修内功`}
                          onClick={() => onSwitchNeigong?.(ng.id)}
                        >
                          运转
                        </button>
                      )}
                      <button
                        type="button"
                        className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                        title={hasPendingRefine
                          ? `运转「${ng.name}」入定炼化体内待炼化药力（+${pendingNeiliVal}）`
                          : `将运转「${ng.name}」${meditateLabel}填入输入框`}
                        aria-label={`以「${ng.name}」${meditateLabel}`}
                        onClick={() => onQuickInsert?.(quickInsertPayload)}
                      >
                        {meditateLabel}
                      </button>
                    </div>
                  </div>

                  {isRespecOpen && (
                    <div className="jy-respec-confirm-box" role="region" aria-label={`转修${ng.name}确认`}>
                      {respecState.loading ? (
                        <div className="jy-respec-line">正在推演散功转修折损……</div>
                      ) : respecState.preview?.ok ? (
                        <>
                          <div className="jy-respec-title">
                            <span>转修类型：{respecState.preview.label}</span>
                            <span className="jy-respec-rate">保留 {Math.round((respecState.preview.keepRate || 0) * 100)}%</span>
                          </div>
                          <div className="jy-respec-line">
                            法力修为：{respecState.preview.curNeili} → {respecState.preview.nextNeili}
                            {respecState.preview.neiliLoss > 0 ? `（折损 ${respecState.preview.neiliLoss}，重修追赶期吐纳+0.25）` : '（无折损）'}
                          </div>
                          {respecState.preview.majorFloor > 0 && (
                            <div className="jy-respec-line is-floor">
                              大境界保底：不低于 {respecState.preview.majorFloor}，绝不跌落大境界
                            </div>
                          )}
                          <div className="jy-respec-line">
                            代价与增益：
                            {[
                              respecState.preview.injuryDelta > 0 ? `丹毒/道伤+${respecState.preview.injuryDelta}` : null,
                              respecState.preview.karmaDelta > 0 ? `煞气+${respecState.preview.karmaDelta}` : null,
                              respecState.preview.grantRootBuff ? '赐「重修根基厚实」(破境+1)' : null
                            ].filter(Boolean).join(' · ') || '无额外反噬'}
                          </div>
                          {respecState.error && (
                            <div className="jy-respec-error">{respecState.error}</div>
                          )}
                          <div className="jy-respec-actions">
                            <button
                              type="button"
                              className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                              disabled={respecState.confirming}
                              onClick={() => handleConfirmRespec(ng.id)}
                            >
                              {respecState.confirming ? '转修中…' : '确认转修'}
                            </button>
                            <button
                              type="button"
                              className="jy-dossier-mini-btn"
                              disabled={respecState.confirming}
                              onClick={() => setRespecState(null)}
                            >
                              取消
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="jy-respec-error">{respecState.error || '当前无法转修该功法'}</div>
                          <div className="jy-respec-actions">
                            <button
                              type="button"
                              className="jy-dossier-mini-btn"
                              onClick={() => setRespecState(null)}
                            >
                              取消
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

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
              const attrMeta = ATTR_BADGE[art.attr] || ATTR_BADGE.taiji;
              const layerLabel = getLayerLabel(art.layer);
              const totalMoves = countArtMoves(art.moves);
              const profInfo = isXianxia ? getSpellProficiencyInfo(art.proficiency) : null;
              const flatMoves = isXianxia ? collectFlatArtMoves(art.moves) : [];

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
                    title={art.summary || `${art.name}（${isXianxia ? `${profInfo.label} ${profInfo.value}/100` : layerLabel}）`}
                    onClick={() => toggleArt(artKey, isExpanded)}
                  >
                    <span className="jy-dossier-art-title-wrap">
                      <span className="jy-dossier-name">{art.name}</span>
                      {isXianxia ? (
                        <>
                          {art.element && <span className="jy-dossier-element">{art.element}</span>}
                          {art.role && <span className="jy-dossier-tag">{art.role}</span>}
                          <span
                            className={`jy-spell-prof-badge${profInfo.value >= 100 ? ' is-huajing' : profInfo.value >= 45 ? ' is-dacheng' : ''}`}
                            title={profInfo.rollMod > 0 ? `火候已达大成，施展检定 +${profInfo.rollMod}` : '演练或实战可精进火候'}
                          >
                            {profInfo.label} {profInfo.value}/100
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="jy-dossier-layer">{layerLabel}</span>
                          {art.weapon && <span className="jy-dossier-tag">{art.weapon}</span>}
                          <span className="jy-dossier-attr" data-tone={attrMeta.tone}>{attrMeta.label}</span>
                        </>
                      )}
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

                      {isXianxia ? (
                        <>
                          <div className="jy-spell-prof-bar-wrap">
                            <div className="jy-spell-prof-bar">
                              <div
                                className="jy-spell-prof-bar-fill"
                                style={{ width: `${Math.max(0, Math.min(100, profInfo.value))}%` }}
                              />
                            </div>
                          </div>

                          {flatMoves.length > 0 && (
                            <div className="jy-spell-move-flat-list">
                              {flatMoves.map(({ move, slotKey, key }) => (
                                <button
                                  key={key}
                                  type="button"
                                  className="jy-dossier-move-btn"
                                  data-slot={slotKey}
                                  title={move.summary || `施展「${art.name}·${move.name}」`}
                                  aria-label={`施展${art.name}「${move.name}」`}
                                  onClick={() => onQuickInsert?.({ kind: 'move', art, move, slot: slotKey })}
                                >
                                  {move.name}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="jy-spell-practice-row">
                            <span className="jy-spell-practice-hint">
                              {profInfo.value >= 100
                                ? '已臻化境 · 可施意境变招'
                                : profInfo.value >= 45
                                  ? '演练已至大成，需实战破入圆满'
                                  : `演练可至大成(45)，实战破圆满(75+)`}
                            </span>
                            <button
                              type="button"
                              className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                              title={profInfo.value >= 45
                                ? '演练已至大成，需实战破入圆满'
                                : `静心演练「${art.name}」精进火候`}
                              aria-label={`演练术法「${art.name}」`}
                              onClick={() => onQuickInsert?.({ kind: 'practice', art })}
                            >
                              演练
                            </button>
                          </div>
                        </>
                      ) : (
                        SLOT_META.map((slotMeta) => {
                          const moves = Array.isArray(art.moves?.[slotMeta.key]) ? art.moves[slotMeta.key] : [];

                          return (
                            <div key={slotMeta.key} className="jy-dossier-slot-row">
                              <span
                                className="jy-dossier-slot-badge"
                                data-slot={slotMeta.key}
                                title={`${slotMeta.label}招 · ${slotMeta.hint}`}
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
                                  [{slotMeta.label}] 尚未领悟 · 观战或请教可补齐
                                </span>
                              )}
                            </div>
                          );
                        })
                      )}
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
