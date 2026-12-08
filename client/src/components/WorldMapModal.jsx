import React, { useEffect, useMemo, useState } from 'react';
import {
  computeSecretSiteStates,
  computeTravelEstimate,
  formatTravelActionText,
  getNodeAlerts,
  sanitizeMapState,
} from '../utils/worldMap.js';

const SVG_W = 1000;
const SVG_H = 620;
const toX = (px) => (Number(px) || 0) * 10;
const toY = (py) => (Number(py) || 0) * 6.2;

const NODE_TYPE_LABELS = {
  market: '坊市',
  sect: '宗门',
  port: '渡口',
  wild: '荒野',
  fort: '雄关',
};

const MODE_LABELS = {
  road: '驿道官路',
  mountain: '山岭小径',
  water: '江河水道',
  hazard: '险恶荒径',
  local: '坊内步履',
};

const DANGER_LABELS = ['安稳', '偶有散匪', '凶险多伏', '绝险重地'];

const EDGE_STYLE_MAP = {
  road: { stroke: 'var(--jy-gold)', strokeWidth: 2.8, dash: undefined },
  mountain: { stroke: 'var(--jy-text-muted)', strokeWidth: 2.2, dash: '7 4' },
  water: { stroke: 'var(--jy-indigo)', strokeWidth: 2.6, dash: '10 4 3 4' },
  hazard: { stroke: 'var(--jy-crimson)', strokeWidth: 2.3, dash: '4 3 2 3' },
};

const CROSS_LINK_TARGETS = {
  node_zhenhan: [48, 2.5],
  node_yanjin: [94, 90],
};

function resolveAbodeNodeId(abode, worldMap) {
  if (!abode || !worldMap?.nodes?.length) return null;
  if (typeof abode === 'object' && abode.nodeId) {
    const hit = worldMap.nodes.find((n) => n.id === abode.nodeId);
    if (hit) return hit.id;
  }
  const text = typeof abode === 'string'
    ? abode
    : `${abode.location || ''} ${abode.name || ''}`.trim();
  if (!text) return null;
  for (const node of worldMap.nodes) {
    if (text.includes(node.name)) return node.id;
    if (Array.isArray(node.subLocations) && node.subLocations.some((s) => text.includes(s))) return node.id;
    if (Array.isArray(node.aliases) && node.aliases.some((a) => a.length >= 2 && text.includes(a))) return node.id;
  }
  return worldMap.defaultNodeId || worldMap.nodes[0].id;
}

const STROKE_LABEL_STYLE = {
  paintOrder: 'stroke',
  stroke: 'var(--jy-bg-paper)',
  strokeWidth: 4.5,
  strokeLinejoin: 'round',
};

export function WorldMapModal({
  isOpen,
  onClose,
  worldMap,
  mapState,
  worldClocks = [],
  turnCount = 0,
  currentTime = '',
  currentLocation = '',
  neili = 0,
  abode = null,
  onSelectTravel,
}) {
  const safeMapState = useMemo(
    () => (worldMap ? sanitizeMapState(mapState, worldMap, currentLocation) : null),
    [worldMap, mapState, currentLocation]
  );

  const currentNodeId = safeMapState?.nodeId || worldMap?.defaultNodeId || worldMap?.nodes?.[0]?.id || '';
  const currentRegionId = safeMapState?.regionId || worldMap?.defaultRegionId || 'region_songchuan';
  const currentSecret = useMemo(() => {
    if (!worldMap) return null;
    return (worldMap.secretSites || []).find((s) => s.id === safeMapState?.activeSecretId)
      || (safeMapState?.subLocation
        ? (worldMap.secretSites || []).find((s) => safeMapState.subLocation === s.name || safeMapState.subLocation.includes(s.name))
        : null);
  }, [worldMap, safeMapState]);
  const currentSecretId = currentSecret?.id || null;

  const [viewMode, setViewMode] = useState('region');
  const [zoomScale, setZoomScale] = useState(1);
  const [worldImgError, setWorldImgError] = useState(false);
  const [regionImgError, setRegionImgError] = useState(false);
  const [selected, setSelected] = useState(() => (
    currentSecretId ? { kind: 'secret', id: currentSecretId } : { kind: 'node', id: currentNodeId }
  ));

  useEffect(() => {
    if (!isOpen || !worldMap) return;
    setViewMode('region');
    setZoomScale(1);
    setSelected(currentSecretId ? { kind: 'secret', id: currentSecretId } : { kind: 'node', id: currentNodeId });
  }, [isOpen, worldMap, currentNodeId, currentSecretId]);

  if (!isOpen || !worldMap) return null;

  const nodes = Array.isArray(worldMap.nodes) ? worldMap.nodes : [];
  const regions = Array.isArray(worldMap.regions) ? worldMap.regions : [];
  const edges = Array.isArray(worldMap.edges) ? worldMap.edges : [];
  const crossLinks = Array.isArray(worldMap.crossRegionLinks) ? worldMap.crossRegionLinks : [];
  const discoveredSet = new Set(safeMapState?.discoveredNodeIds || []);
  const ephemeralNodes = Array.isArray(safeMapState?.ephemeralNodes) ? safeMapState.ephemeralNodes : [];
  const secretStates = computeSecretSiteStates(worldMap, safeMapState, worldClocks, turnCount, currentTime);
  const nodeAlerts = getNodeAlerts(worldMap, worldClocks);
  const abodeNodeId = resolveAbodeNodeId(abode, worldMap);

  const switchView = (nextView) => {
    setViewMode(nextView);
    if (nextView === 'world') {
      setSelected({ kind: 'region', id: currentRegionId });
    } else {
      setSelected(currentSecretId ? { kind: 'secret', id: currentSecretId } : { kind: 'node', id: currentNodeId });
    }
  };

  const triggerTravel = (actionText) => {
    if (!actionText) return;
    onSelectTravel?.(actionText);
    onClose?.();
  };

  const selectedNode = selected.kind === 'node' ? nodes.find((n) => n.id === selected.id) : null;
  const selectedRegion = selected.kind === 'region' ? regions.find((r) => r.id === selected.id) : null;
  const selectedSecret = selected.kind === 'secret' ? secretStates.find((s) => s.id === selected.id) : null;
  const selectedEphemeral = selected.kind === 'ephemeral' ? ephemeralNodes.find((e) => e.id === selected.id) : null;

  const activeSecrets = secretStates.filter((s) => s.status === 'open' || s.status === 'rumored');

  return (
    <div className="modal-overlay world-map-modal-overlay" onClick={onClose}>
      <style>{`
        .modal-content.world-map-modal-shell,
        .world-map-modal-shell {
          width: min(1100px, 94vw) !important;
          max-width: min(1100px, 94vw) !important;
          max-height: 92vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        .world-map-modal-shell .modal-header {
          background: var(--jy-bg-slot);
          color: var(--jy-text-primary);
          border-bottom: 1px solid var(--jy-border-outer);
        }
        .world-map-modal-shell .modal-header h3 {
          color: var(--jy-text-primary);
        }
        .world-map-body {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 310px;
          gap: 0.85rem;
          padding: 0.85rem;
          overflow: hidden;
          flex: 1;
          min-height: 0;
        }
        .world-map-canvas-wrap {
          position: relative;
          overflow: auto;
          border: 1px solid var(--jy-border-outer);
          border-radius: 3px;
          background: var(--jy-bg-paper);
          box-shadow: inset 0 0 28px rgba(84, 62, 39, 0.12);
        }
        .world-map-canvas-inner {
          position: relative;
          width: 100%;
          min-width: 0;
          aspect-ratio: 1000 / 620;
          transform-origin: top left;
          transition: width 0.2s ease;
        }
        .world-map-base-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          opacity: 0.56;
          pointer-events: none;
          mix-blend-mode: multiply;
        }
        html[data-theme="xuantan"] .world-map-base-img {
          filter: invert(0.86) hue-rotate(180deg) brightness(0.72) sepia(0.28);
          mix-blend-mode: screen;
          opacity: 0.42;
        }
        @keyframes worldMapPulse {
          0%, 100% { transform: scale(1); opacity: 0.85; }
          50% { transform: scale(1.32); opacity: 0.22; }
        }
        .world-map-secret-pulse {
          transform-box: fill-box;
          transform-origin: center;
          animation: worldMapPulse 2.1s ease-in-out infinite;
        }
        .world-map-detail-card {
          background: var(--jy-bg-paper);
          border: 1px solid var(--jy-border-outer);
          border-radius: 3px;
          padding: 0.75rem 0.85rem;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
          font-size: 0.83rem;
          color: var(--jy-text-primary);
        }
        .world-map-tag {
          display: inline-flex;
          align-items: center;
          padding: 0.14rem 0.45rem;
          border-radius: 2px;
          font-size: 0.74rem;
          background: var(--jy-gold-soft);
          color: var(--jy-gold);
          border: 1px solid var(--jy-border-inner);
        }
        .world-map-sub-btn {
          background: var(--jy-bg-paper-soft);
          border: 1px solid var(--jy-border-outer);
          color: var(--jy-text-primary);
          border-radius: 2px;
          padding: 0.22rem 0.5rem;
          font-size: 0.76rem;
          cursor: pointer;
          transition: border-color 0.15s ease, background 0.15s ease;
        }
        .world-map-sub-btn:hover {
          border-color: var(--jy-gold);
          background: var(--jy-gold-soft);
        }
        @media (max-width: 860px) {
          .world-map-body {
            grid-template-columns: 1fr;
            grid-template-rows: minmax(250px, 1fr) auto;
            overflow-y: auto;
          }
        }
      `}</style>

      <div
        className="modal-content world-map-modal-shell"
        role="dialog"
        aria-modal="true"
        aria-label={`《${worldMap.title || '五方山河图'}》`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部卷首栏 */}
        <div
          className="modal-header"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.6rem',
            padding: '0.7rem 0.95rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
              《{worldMap.title || '五方山河图'}》
            </h3>
            <div style={{ display: 'flex', gap: '0.35rem' }} role="tablist" aria-label="舆图视图切换">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'world'}
                className={`hud-button hud-button-sm ${viewMode === 'world' ? 'hud-button-primary' : ''}`}
                onClick={() => switchView('world')}
              >
                五方总览
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'region'}
                className={`hud-button hud-button-sm ${viewMode === 'region' ? 'hud-button-primary' : ''}`}
                onClick={() => switchView('region')}
              >
                松川详图
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <button
              type="button"
              className="hud-button hud-button-sm"
              aria-label="切换地图缩放"
              onClick={() => setZoomScale((z) => (z === 1 ? 1.35 : 1))}
            >
              {zoomScale === 1 ? '1×' : '1.35×'}
            </button>
            <button
              type="button"
              className="modal-close"
              aria-label="关闭舆图"
              onClick={onClose}
              style={{ padding: '0.2rem 0.55rem', cursor: 'pointer' }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* 主体区：左画布 + 右/下地标签卡 */}
        <div className="world-map-body">
          <div className="world-map-canvas-wrap">
            <div
              className="world-map-canvas-inner"
              style={{ width: zoomScale > 1 ? `${Math.round(zoomScale * 100)}%` : '100%' }}
            >
              {viewMode === 'world' && !worldImgError && (
                <img
                  src="/assets/maps/world_map.png"
                  alt="五方山河总览底图"
                  className="world-map-base-img"
                  onError={() => setWorldImgError(true)}
                />
              )}
              {viewMode === 'region' && !regionImgError && (
                <img
                  src="/assets/maps/songchuan_map.png"
                  alt="松川详图底图"
                  className="world-map-base-img"
                  onError={() => setRegionImgError(true)}
                />
              )}

              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                width="100%"
                height="100%"
                style={{ position: 'relative', display: 'block', zIndex: 1 }}
              >
                {/* 宣纸水墨山川水纹底纹（图片缺省时作为主视觉，存在时叠印山川线） */}
                <defs>
                  <pattern id="jyMapGrid" width="80" height="80" patternUnits="userSpaceOnUse">
                    <path
                      d="M 80 0 L 0 0 0 80"
                      fill="none"
                      stroke="var(--jy-border-outer)"
                      strokeWidth="0.6"
                      strokeOpacity="0.22"
                    />
                  </pattern>
                </defs>
                <rect width={SVG_W} height={SVG_H} fill="url(#jyMapGrid)" />
                <path
                  d="M 0,130 Q 190,82 360,126 T 720,104 T 1000,140"
                  fill="none"
                  stroke="var(--jy-gold)"
                  strokeOpacity="0.18"
                  strokeWidth="2.4"
                />
                <path
                  d="M 40,520 Q 240,468 480,502 T 960,478"
                  fill="none"
                  stroke="var(--jy-indigo)"
                  strokeOpacity="0.18"
                  strokeWidth="3"
                />
                <path
                  d="M 120,210 Q 450,330 680,350 T 910,520"
                  fill="none"
                  stroke="var(--jy-indigo)"
                  strokeOpacity="0.15"
                  strokeWidth="4"
                />

                {viewMode === 'world' ? (
                  <>
                    {/* 五方大域轮廓 */}
                    <g transform="scale(10, 6.2)">
                      {regions.map((region) => {
                        const isOpenRegion = region.status === 'open';
                        const isCurrentRegion = region.id === currentRegionId;
                        const isSel = selected.kind === 'region' && selected.id === region.id;
                        return (
                          <path
                            key={region.id}
                            d={region.svgPath}
                            vectorEffect="non-scaling-stroke"
                            fill={
                              isCurrentRegion
                                ? 'var(--jy-gold-soft)'
                                : isSel
                                  ? 'var(--jy-indigo-soft)'
                                  : 'var(--jy-bg-slot)'
                            }
                            fillOpacity={isOpenRegion ? 0.72 : 0.42}
                            stroke={
                              isCurrentRegion
                                ? 'var(--jy-crimson)'
                                : isSel
                                  ? 'var(--jy-gold)'
                                  : 'var(--jy-border-outer)'
                            }
                            strokeWidth={isCurrentRegion || isSel ? 2.6 : 1.5}
                            strokeDasharray={isOpenRegion ? undefined : '6 4'}
                            style={{ cursor: 'pointer' }}
                            onClick={() => {
                              if (isOpenRegion) {
                                switchView('region');
                              } else {
                                setSelected({ kind: 'region', id: region.id });
                              }
                            }}
                          />
                        );
                      })}
                    </g>

                    {/* 五方大域标签与徽记 */}
                    {regions.map((region) => {
                      const [lx, ly] = region.labelPos || [50, 50];
                      const x = toX(lx);
                      const y = toY(ly);
                      const isOpenRegion = region.status === 'open';
                      const isCurrentRegion = region.id === currentRegionId;
                      return (
                        <g
                          key={`rlabel-${region.id}`}
                          transform={`translate(${x}, ${y})`}
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            if (isOpenRegion) switchView('region');
                            else setSelected({ kind: 'region', id: region.id });
                          }}
                        >
                          <text
                            textAnchor="middle"
                            y="-6"
                            fontSize="22"
                            fontWeight="700"
                            fontFamily="var(--font-serif-cn)"
                            fill={isOpenRegion ? 'var(--jy-text-primary)' : 'var(--jy-text-muted)'}
                            style={STROKE_LABEL_STYLE}
                          >
                            {region.name}
                          </text>
                          <text
                            textAnchor="middle"
                            y="16"
                            fontSize="12"
                            fill={isOpenRegion ? 'var(--jy-jade)' : 'var(--jy-text-muted)'}
                            style={STROKE_LABEL_STYLE}
                          >
                            {isOpenRegion ? `${region.shortTitle} · 已通达（点击进入）` : `${region.shortTitle} · ${region.realmRange}`}
                          </text>
                          {isCurrentRegion && (
                            <g transform="translate(52, -24)">
                              <rect x="-12" y="-12" width="24" height="24" rx="3" fill="var(--jy-crimson)" />
                              <text
                                textAnchor="middle"
                                y="5"
                                fontSize="14"
                                fontWeight="700"
                                fill="#f9f3e7"
                              >
                                身
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </>
                ) : (
                  <>
                    {/* 跨域虚线 */}
                    {crossLinks.map((link) => {
                      const fromNode = nodes.find((n) => n.id === link.fromNodeId);
                      const destPct = CROSS_LINK_TARGETS[link.fromNodeId];
                      if (!fromNode || !destPct) return null;
                      const x1 = toX(fromNode.pos[0]);
                      const y1 = toY(fromNode.pos[1]);
                      const x2 = toX(destPct[0]);
                      const y2 = toY(destPct[1]);
                      const isNorth = link.fromNodeId === 'node_zhenhan';
                      const labelX = isNorth ? x1 + 44 : Math.min(SVG_W - 14, x2 - 4);
                      const labelY = isNorth ? (y1 + y2) / 2 + 4 : y1 - 16;
                      const labelAnchor = isNorth ? 'start' : 'end';
                      return (
                        <g key={`cross-${link.fromNodeId}-${link.toRegionId}`}>
                          <line
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="var(--jy-text-muted)"
                            strokeWidth="2"
                            strokeDasharray="6 6"
                          />
                          <text
                            x={labelX}
                            y={labelY}
                            textAnchor={labelAnchor}
                            fontSize="11"
                            fill="var(--jy-text-muted)"
                            style={STROKE_LABEL_STYLE}
                          >
                            {link.label}
                          </text>
                        </g>
                      );
                    })}

                    {/* 14 条松川道路连线 */}
                    {edges.map((edge) => {
                      const from = nodes.find((n) => n.id === edge.from);
                      const to = nodes.find((n) => n.id === edge.to);
                      if (!from || !to) return null;
                      const style = EDGE_STYLE_MAP[edge.mode] || EDGE_STYLE_MAP.road;
                      const isConnectedToSelected = selectedNode
                        && (edge.from === selectedNode.id || edge.to === selectedNode.id);
                      return (
                        <line
                          key={`edge-${edge.from}-${edge.to}`}
                          x1={toX(from.pos[0])}
                          y1={toY(from.pos[1])}
                          x2={toX(to.pos[0])}
                          y2={toY(to.pos[1])}
                          stroke={style.stroke}
                          strokeWidth={isConnectedToSelected ? style.strokeWidth + 1.4 : style.strokeWidth}
                          strokeOpacity={isConnectedToSelected ? 0.95 : 0.62}
                          strokeDasharray={style.dash}
                        />
                      );
                    })}

                    {/* LLM 临时探索点 */}
                    {ephemeralNodes.map((ep) => {
                      const anchor = nodes.find((n) => n.id === ep.anchorNodeId);
                      const ex = toX(ep.pos[0]);
                      const ey = toY(ep.pos[1]);
                      const isSel = selected.kind === 'ephemeral' && selected.id === ep.id;
                      return (
                        <g
                          key={ep.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => setSelected({ kind: 'ephemeral', id: ep.id })}
                        >
                          {anchor && (
                            <line
                              x1={toX(anchor.pos[0])}
                              y1={toY(anchor.pos[1])}
                              x2={ex}
                              y2={ey}
                              stroke="var(--jy-text-muted)"
                              strokeWidth="1.5"
                              strokeDasharray="3 3"
                            />
                          )}
                          <circle
                            cx={ex}
                            cy={ey}
                            r={isSel ? 9 : 7}
                            fill="var(--jy-bg-paper)"
                            stroke="var(--jy-text-muted)"
                            strokeWidth="1.8"
                            strokeDasharray="3 2"
                          />
                          <text
                            x={ex}
                            y={ey + 18}
                            textAnchor="middle"
                            fontSize="11"
                            fill="var(--jy-text-muted)"
                            style={STROKE_LABEL_STYLE}
                          >
                            {ep.name}
                          </text>
                        </g>
                      );
                    })}

                    {/* 动态秘境（rumored / open） */}
                    {activeSecrets.map((site) => {
                      const sx = toX(site.pos[0]);
                      const sy = toY(site.pos[1]);
                      const isOpenSecret = site.status === 'open';
                      const isSel = selected.kind === 'secret' && selected.id === site.id;
                      const isHereSecret = site.id === currentSecretId;
                      return (
                        <g
                          key={site.id}
                          transform={`translate(${sx}, ${sy})`}
                          style={{ cursor: 'pointer' }}
                          onClick={() => setSelected({ kind: 'secret', id: site.id })}
                        >
                          {isOpenSecret ? (
                            <>
                              <circle
                                r="18"
                                fill="var(--jy-crimson-soft)"
                                stroke="var(--jy-crimson)"
                                strokeWidth="1.6"
                                className="world-map-secret-pulse"
                              />
                              <polygon
                                points="0,-11 10,0 0,11 -10,0"
                                fill="var(--jy-crimson)"
                                stroke="var(--jy-bg-paper)"
                                strokeWidth={isSel ? 2.5 : 1.5}
                              />
                            </>
                          ) : (
                            <circle
                              r={isSel ? 12 : 10}
                              fill="var(--jy-bg-paper-soft)"
                              stroke="var(--jy-crimson)"
                              strokeWidth="1.8"
                              strokeDasharray="4 3"
                            />
                          )}
                          {isHereSecret && (
                            <g transform="translate(18, -14)">
                              <rect
                                x="-10"
                                y="-10"
                                width="20"
                                height="20"
                                rx="2"
                                fill="var(--jy-crimson)"
                                stroke="var(--jy-bg-paper)"
                                strokeWidth="1.2"
                              />
                              <text y="4" textAnchor="middle" fontSize="12" fontWeight="700" fill="#faf4e8">
                                身
                              </text>
                            </g>
                          )}
                          <text
                            y="22"
                            textAnchor="middle"
                            fontSize="12"
                            fontWeight="700"
                            fill="var(--jy-crimson)"
                            style={STROKE_LABEL_STYLE}
                          >
                            {site.name}（{site.statusLabel}）
                          </text>
                        </g>
                      );
                    })}

                    {/* 9 大主节点印章 */}
                    {nodes.map((node) => {
                      const nx = toX(node.pos[0]);
                      const ny = toY(node.pos[1]);
                      const isCurrent = !currentSecretId && node.id === currentNodeId;
                      const isDiscovered = discoveredSet.has(node.id);
                      const isSel = selected.kind === 'node' && selected.id === node.id;
                      const alerts = nodeAlerts[node.id] || [];
                      const hasAbode = abodeNodeId === node.id;

                      return (
                        <g
                          key={node.id}
                          transform={`translate(${nx}, ${ny})`}
                          style={{ cursor: 'pointer', opacity: isDiscovered ? 1 : 0.56 }}
                          onClick={() => setSelected({ kind: 'node', id: node.id })}
                        >
                          {alerts.length > 0 && (
                            <circle
                              r="23"
                              fill="var(--jy-crimson-soft)"
                              stroke="var(--jy-crimson)"
                              strokeWidth="2"
                              strokeDasharray="5 3"
                            />
                          )}
                          {isSel && (
                            <circle
                              r="19"
                              fill="none"
                              stroke="var(--jy-gold)"
                              strokeWidth="2.2"
                            />
                          )}
                          <circle
                            r="14"
                            fill={isDiscovered ? 'var(--jy-bg-paper)' : 'var(--jy-bg-slot)'}
                            stroke={
                              isCurrent
                                ? 'var(--jy-crimson)'
                                : isDiscovered
                                  ? 'var(--jy-gold)'
                                  : 'var(--jy-text-muted)'
                            }
                            strokeWidth={isCurrent ? 2.8 : 2}
                            strokeDasharray={isDiscovered ? undefined : '4 3'}
                          />
                          <text
                            y="4"
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="700"
                            fill={isDiscovered ? 'var(--jy-text-primary)' : 'var(--jy-text-muted)'}
                          >
                            {NODE_TYPE_LABELS[node.type] || '地'}
                          </text>
                          <text
                            y="29"
                            textAnchor="middle"
                            fontSize="14"
                            fontWeight="700"
                            fontFamily="var(--font-serif-cn)"
                            fill={isCurrent ? 'var(--jy-crimson)' : 'var(--jy-text-primary)'}
                            style={STROKE_LABEL_STYLE}
                          >
                            {node.name}{isDiscovered ? '' : '（待探）'}
                          </text>
                          {alerts.length > 0 && (
                            <text
                              y="-26"
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="700"
                              fill="var(--jy-crimson)"
                              style={STROKE_LABEL_STYLE}
                            >
                              ⚠ {alerts[0].label}
                            </text>
                          )}
                          {hasAbode && (
                            <g transform="translate(-20, -16)">
                              <rect
                                x="-9"
                                y="-9"
                                width="18"
                                height="18"
                                rx="3"
                                fill="var(--jy-jade)"
                                stroke="var(--jy-bg-paper)"
                                strokeWidth="1.2"
                              />
                              <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#f7f2e7">
                                府
                              </text>
                            </g>
                          )}
                          {isCurrent && (
                            <g transform="translate(20, -16)">
                              <rect
                                x="-10"
                                y="-10"
                                width="20"
                                height="20"
                                rx="2"
                                fill="var(--jy-crimson)"
                                stroke="var(--jy-bg-paper)"
                                strokeWidth="1.2"
                              />
                              <text y="4" textAnchor="middle" fontSize="12" fontWeight="700" fill="#faf4e8">
                                身
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </>
                )}
              </svg>
            </div>
          </div>

          {/* 右侧/底部地标签卡 */}
          <div className="world-map-detail-card">
            {selectedRegion && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--jy-border-inner)', paddingBottom: '0.4rem' }}>
                  <strong style={{ fontSize: '1rem', fontFamily: 'var(--font-serif-cn)' }}>{selectedRegion.name}</strong>
                  <span className="world-map-tag">
                    {selectedRegion.status === 'open' ? '已通达' : '未开放'} · {selectedRegion.realmRange}
                  </span>
                </div>
                <div style={{ color: 'var(--jy-text-secondary)', lineHeight: 1.55 }}>{selectedRegion.ecology}</div>
                <div><strong>地貌风土：</strong>{selectedRegion.terrain}</div>
                <div><strong>主要势力：</strong>{(selectedRegion.factions || []).join('、') || '暂无定论'}</div>
                <div style={{ padding: '0.45rem 0.55rem', background: 'var(--jy-bg-slot)', borderRadius: '2px', borderLeft: '3px solid var(--jy-gold)' }}>
                  <strong>跨域门槛：</strong>{selectedRegion.accessHint}
                </div>
                {selectedRegion.status === 'open' && (
                  <button
                    type="button"
                    className="hud-button hud-button-primary"
                    style={{ marginTop: 'auto' }}
                    onClick={() => switchView('region')}
                  >
                    进入{selectedRegion.name}详图
                  </button>
                )}
              </>
            )}

            {selectedNode && (() => {
              const est = computeTravelEstimate(worldMap, currentNodeId, selectedNode.id, neili);
              const isHere = !currentSecretId && selectedNode.id === currentNodeId;
              const isExitForCurrentSecret = Boolean(currentSecret) && selectedNode.id === currentNodeId;
              const alerts = nodeAlerts[selectedNode.id] || [];
              const nearSecrets = activeSecrets.filter((s) => s.nearNodeId === selectedNode.id);
              const dangerLabel = DANGER_LABELS[Math.min(DANGER_LABELS.length - 1, est?.maxDangerTier || 0)];
              const modeLabel = MODE_LABELS[est?.primaryMode] || '山道';
              const travelText = isExitForCurrentSecret
                ? `自「${currentSecret.name}」撤出，返回${selectedNode.name}休整`
                : formatTravelActionText(worldMap, currentNodeId, selectedNode.id, { neili });

              return (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--jy-border-inner)', paddingBottom: '0.4rem' }}>
                    <strong style={{ fontSize: '1rem', fontFamily: 'var(--font-serif-cn)' }}>
                      {selectedNode.name}
                    </strong>
                    <span className="world-map-tag">
                      {NODE_TYPE_LABELS[selectedNode.type] || '地标'} · {selectedNode.faction}
                    </span>
                  </div>

                  {selectedNode.summary && (
                    <div style={{ color: 'var(--jy-text-secondary)', lineHeight: 1.5 }}>
                      {selectedNode.summary}
                    </div>
                  )}

                  <div><strong>地貌：</strong>{selectedNode.terrain}</div>
                  <div><strong>治安规则：</strong>{selectedNode.localLaw}</div>
                  <div>
                    <strong>常驻境界：</strong>
                    {selectedNode.realmCeiling?.common}（最高常驻 {selectedNode.realmCeiling?.maxPresent}）
                  </div>

                  {abodeNodeId === selectedNode.id && (
                    <div style={{ padding: '0.35rem 0.5rem', background: 'var(--jy-jade-soft)', color: 'var(--jy-jade)', border: '1px solid var(--jy-border-inner)', borderRadius: '2px', fontSize: '0.78rem' }}>
                      洞府所在：{typeof abode === 'object' ? (abode.name || '落脚小院') : String(abode)}
                    </div>
                  )}

                  {alerts.map((al) => (
                    <div key={al.id} style={{ padding: '0.38rem 0.55rem', background: 'var(--jy-crimson-soft)', color: 'var(--jy-crimson)', borderRadius: '2px', borderLeft: '3px solid var(--jy-crimson)', fontSize: '0.78rem' }}>
                      <strong>{al.label}：</strong>{al.detail}
                    </div>
                  ))}

                  {Array.isArray(selectedNode.specialties) && selectedNode.specialties.length > 0 && (
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: '0.28rem' }}>当地特产：</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                        {selectedNode.specialties.map((sp) => (
                          <span key={sp} className="world-map-tag">{sp}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {Array.isArray(selectedNode.subLocations) && selectedNode.subLocations.length > 0 && (
                    <div>
                      <div style={{ fontWeight: 700, marginBottom: '0.28rem' }}>坊内子地标（点击直接前往）：</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.32rem' }}>
                        {selectedNode.subLocations.map((sub) => (
                          <button
                            key={sub}
                            type="button"
                            className="world-map-sub-btn"
                            onClick={() => triggerTravel(
                              formatTravelActionText(
                                worldMap,
                                currentNodeId,
                                { type: 'subLocation', nodeId: selectedNode.id, subLocation: sub },
                                { neili }
                              )
                            )}
                          >
                            {sub}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ padding: '0.45rem 0.55rem', background: 'var(--jy-bg-slot)', borderRadius: '2px', fontSize: '0.79rem' }}>
                    {isHere ? (
                      <span>当前正身处此地</span>
                    ) : isExitForCurrentSecret ? (
                      <span>当前身处「{currentSecret.name}」，撤出秘境即可返回此地</span>
                    ) : est?.reachable ? (
                      <span>
                        距当前位置约 <strong>{est.turns} 回合</strong>（{modeLabel} · {dangerLabel}）
                      </span>
                    ) : (
                      <span>暂不可直达</span>
                    )}
                  </div>

                  {nearSecrets.map((sec) => (
                    <div key={sec.id} style={{ padding: '0.38rem 0.55rem', background: 'var(--jy-crimson-soft)', color: 'var(--jy-crimson)', borderRadius: '2px', fontSize: '0.77rem' }}>
                      秘境动态：<strong>{sec.name}</strong>（{sec.statusLabel}
                      {sec.remainingTurns != null ? ` · 余 ${sec.remainingTurns} 回合` : ''}）
                    </div>
                  ))}

                  <button
                    type="button"
                    className="hud-button hud-button-primary"
                    style={{ marginTop: 'auto' }}
                    onClick={() => triggerTravel(travelText)}
                  >
                    {isHere ? '在本地巡行打探' : (isExitForCurrentSecret ? `撤出秘境返回${selectedNode.name}` : '启程前往')}
                  </button>
                </>
              );
            })()}

            {selectedSecret && (() => {
              const nearNode = nodes.find((n) => n.id === selectedSecret.nearNodeId);
              const est = nearNode ? computeTravelEstimate(worldMap, currentNodeId, nearNode.id, neili) : null;
              const isOpenSecret = selectedSecret.status === 'open';
              const isInThisSecret = selectedSecret.id === currentSecretId;
              const travelText = isInThisSecret
                ? `在「${selectedSecret.name}」内谨慎前行，探查灵药与古修遗迹`
                : formatTravelActionText(
                  worldMap,
                  currentNodeId,
                  { type: 'secret', id: selectedSecret.id },
                  { neili }
                );

              return (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--jy-border-inner)', paddingBottom: '0.4rem' }}>
                    <strong style={{ fontSize: '1rem', fontFamily: 'var(--font-serif-cn)', color: 'var(--jy-crimson)' }}>
                      {selectedSecret.name}
                    </strong>
                    <span className="world-map-tag">{selectedSecret.statusLabel}</span>
                  </div>
                  <div style={{ color: 'var(--jy-text-secondary)', lineHeight: 1.5 }}>{selectedSecret.summary}</div>
                  <div><strong>禁制规则：</strong>{selectedSecret.realmRule}</div>
                  {nearNode && <div><strong>毗邻节点：</strong>{nearNode.name}</div>}
                  {selectedSecret.remainingTurns != null && (
                    <div style={{ color: 'var(--jy-crimson)', fontWeight: 700 }}>
                      剩余时限：约 {selectedSecret.remainingTurns} 回合后闭合
                    </div>
                  )}
                  {Array.isArray(selectedSecret.specialties) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                      {selectedSecret.specialties.map((sp) => (
                        <span key={sp} className="world-map-tag">{sp}</span>
                      ))}
                    </div>
                  )}
                  <div style={{ padding: '0.4rem 0.55rem', background: 'var(--jy-bg-slot)', borderRadius: '2px', fontSize: '0.78rem' }}>
                    {isInThisSecret ? (
                      <span>当前正身处此秘境</span>
                    ) : est && est.reachable ? (
                      <span>
                        经 {nearNode.name} 前往约 <strong>{est.turns} 回合</strong>
                      </span>
                    ) : (
                      <span>暂不可直达</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="hud-button hud-button-primary"
                    disabled={!isOpenSecret && !isInThisSecret}
                    style={{ marginTop: 'auto', opacity: (isOpenSecret || isInThisSecret) ? 1 : 0.6 }}
                    onClick={() => triggerTravel(travelText)}
                  >
                    {isInThisSecret ? '在秘境内继续探查' : (isOpenSecret ? '启程前往秘境' : '尚在传闻中，暂未开启')}
                  </button>
                </>
              );
            })()}

            {selectedEphemeral && (() => {
              const anchor = nodes.find((n) => n.id === selectedEphemeral.anchorNodeId);
              const est = anchor ? computeTravelEstimate(worldMap, currentNodeId, anchor.id, neili) : null;
              const travelText = formatTravelActionText(
                worldMap,
                currentNodeId,
                { type: 'ephemeral', name: selectedEphemeral.name, anchorNodeId: selectedEphemeral.anchorNodeId },
                { neili }
              );
              return (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--jy-border-inner)', paddingBottom: '0.4rem' }}>
                    <strong style={{ fontSize: '1rem', fontFamily: 'var(--font-serif-cn)' }}>{selectedEphemeral.name}</strong>
                    <span className="world-map-tag">临时探索点</span>
                  </div>
                  <div><strong>所依附地标：</strong>{anchor?.name || '附近荒野'}</div>
                  {est && est.reachable && (
                    <div style={{ padding: '0.4rem 0.55rem', background: 'var(--jy-bg-slot)', borderRadius: '2px', fontSize: '0.78rem' }}>
                      前往约 <strong>{est.turns} 回合</strong>
                    </div>
                  )}
                  <button
                    type="button"
                    className="hud-button hud-button-primary"
                    style={{ marginTop: 'auto' }}
                    onClick={() => triggerTravel(travelText)}
                  >
                    启程前往
                  </button>
                </>
              );
            })()}

            {activeSecrets.length > 0 && !selectedSecret && (
              <div style={{ borderTop: '1px dashed var(--jy-border-outer)', paddingTop: '0.45rem', fontSize: '0.76rem', color: 'var(--jy-text-muted)' }}>
                域内动向：{activeSecrets.map((s) => `${s.name}(${s.statusLabel}${s.remainingTurns != null ? `·余${s.remainingTurns}回合` : ''})`).join('、')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default WorldMapModal;
