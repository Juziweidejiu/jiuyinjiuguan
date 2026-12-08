import React from 'react';
import {
  computeSecretSiteStates,
  getNodeAlerts,
  sanitizeMapState,
} from '../utils/worldMap.js';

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

export function MiniMapCard({
  worldMap,
  mapState,
  worldClocks = [],
  turnCount = 0,
  currentTime = '',
  abode = null,
  onOpenMap,
}) {
  if (!worldMap || !Array.isArray(worldMap.nodes) || worldMap.nodes.length === 0) {
    return null;
  }

  const safeMapState = sanitizeMapState(mapState, worldMap);
  const currentRegion = (worldMap.regions || []).find((r) => r.id === safeMapState?.regionId)
    || worldMap.regions?.[0];
  const currentNode = worldMap.nodes.find((n) => n.id === safeMapState?.nodeId)
    || worldMap.nodes[0];

  const neighborIds = new Set();
  for (const edge of (worldMap.edges || [])) {
    if (edge.from === currentNode.id) neighborIds.add(edge.to);
    else if (edge.to === currentNode.id) neighborIds.add(edge.from);
  }

  const visibleNodes = worldMap.nodes.filter(
    (n) => n.id === currentNode.id || neighborIds.has(n.id) || safeMapState?.discoveredNodeIds?.includes(n.id)
  );
  const neighborEdges = (worldMap.edges || []).filter(
    (e) => e.from === currentNode.id || e.to === currentNode.id
  );

  const secretStates = computeSecretSiteStates(
    worldMap,
    safeMapState,
    worldClocks,
    turnCount,
    currentTime
  );
  const activeSecrets = secretStates.filter((s) => s.status === 'open' || s.status === 'rumored');
  const openSecretCount = secretStates.filter((s) => s.status === 'open').length;
  const currentSecret = (worldMap.secretSites || []).find((s) => s.id === safeMapState?.activeSecretId)
    || (safeMapState?.subLocation
      ? (worldMap.secretSites || []).find((s) => safeMapState.subLocation === s.name || safeMapState.subLocation.includes(s.name))
      : null);
  const secretExtraSub = (currentSecret && safeMapState?.subLocation
    && safeMapState.subLocation !== currentSecret.name
    && !safeMapState.subLocation.includes(currentSecret.name))
    ? safeMapState.subLocation
    : '';
  const alerts = getNodeAlerts(worldMap, worldClocks);
  const abodeNodeId = resolveAbodeNodeId(abode, worldMap);

  const toX = (px) => px * 2.4;
  const toY = (py) => py * 1.24;

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpenMap?.();
    }
  };

  return (
    <div
      className="mini-map-card"
      role="button"
      tabIndex={0}
      aria-label={`打开《${worldMap.title || '五方山河图'}》`}
      onClick={() => onOpenMap?.()}
      onKeyDown={handleKeyDown}
      style={{
        background: 'var(--jy-bg-paper)',
        border: '1px solid var(--jy-border-outer)',
        borderRadius: '3px',
        padding: '0.55rem 0.65rem',
        marginBottom: '0.65rem',
        cursor: 'pointer',
        boxShadow: 'var(--jy-shadow-card)',
        color: 'var(--jy-text-primary)',
        transition: 'border-color 0.2s ease, transform 0.15s ease',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.4rem',
          fontSize: '0.78rem',
          fontFamily: 'var(--font-serif-cn)',
          borderBottom: '1px solid var(--jy-border-inner)',
          paddingBottom: '0.28rem',
        }}
      >
        <span style={{ fontWeight: 700, color: 'var(--jy-text-primary)' }}>
          《{worldMap.title || '五方山河图'}》· {currentRegion?.name || '松川'}
        </span>
        <span
          style={{
            fontSize: '0.7rem',
            color: 'var(--jy-gold)',
            background: 'var(--jy-gold-soft)',
            padding: '0.08rem 0.35rem',
            borderRadius: '2px',
            border: '1px solid var(--jy-border-inner)',
          }}
        >
          展开
        </span>
      </div>

      <div
        style={{
          position: 'relative',
          borderRadius: '2px',
          overflow: 'hidden',
          border: '1px solid var(--jy-border-outer)',
          background: 'var(--jy-bg-slot)',
        }}
      >
        <svg
          viewBox="0 0 240 124"
          width="100%"
          height="112"
          style={{ display: 'block' }}
          aria-hidden="true"
        >
          {/* 水墨淡山川底纹 */}
          <path
            d="M 0,98 Q 48,74 96,92 T 192,84 T 240,96 L 240,124 L 0,124 Z"
            fill="var(--jy-gold-soft)"
            opacity="0.7"
          />
          <path
            d="M 12,30 Q 70,55 130,44 T 226,88"
            fill="none"
            stroke="var(--jy-indigo)"
            strokeOpacity="0.22"
            strokeWidth="2.4"
          />

          {/* 普通连通淡线 */}
          {(worldMap.edges || []).map((edge) => {
            const from = worldMap.nodes.find((n) => n.id === edge.from);
            const to = worldMap.nodes.find((n) => n.id === edge.to);
            if (!from || !to) return null;
            return (
              <line
                key={`mini-base-${edge.from}-${edge.to}`}
                x1={toX(from.pos[0])}
                y1={toY(from.pos[1])}
                x2={toX(to.pos[0])}
                y2={toY(to.pos[1])}
                stroke="var(--jy-border-outer)"
                strokeWidth="0.9"
                strokeOpacity="0.55"
              />
            );
          })}

          {/* 当前节点直连邻近线高亮 */}
          {neighborEdges.map((edge) => {
            const from = worldMap.nodes.find((n) => n.id === edge.from);
            const to = worldMap.nodes.find((n) => n.id === edge.to);
            if (!from || !to) return null;
            return (
              <line
                key={`mini-adj-${edge.from}-${edge.to}`}
                x1={toX(from.pos[0])}
                y1={toY(from.pos[1])}
                x2={toX(to.pos[0])}
                y2={toY(to.pos[1])}
                stroke="var(--jy-gold)"
                strokeWidth="1.6"
                strokeDasharray={edge.mode === 'water' || edge.mode === 'hazard' ? '3 2' : undefined}
              />
            );
          })}

          {/* 开启或传闻秘境红点 */}
          {activeSecrets.map((site) => {
            const isInSecret = currentSecret?.id === site.id;
            return (
              <g key={`mini-sec-${site.id}`} transform={`translate(${toX(site.pos[0])}, ${toY(site.pos[1])})`}>
                <circle
                  r={isInSecret ? 6.8 : (site.status === 'open' ? 5.5 : 4.2)}
                  fill={site.status === 'open' || isInSecret ? 'var(--jy-crimson-soft)' : 'none'}
                  stroke="var(--jy-crimson)"
                  strokeWidth={isInSecret ? '1.4' : '1'}
                  strokeDasharray={site.status === 'rumored' && !isInSecret ? '2 1.5' : undefined}
                />
                <circle
                  r={isInSecret ? 3.8 : (site.status === 'open' ? 2.4 : 1.7)}
                  fill="var(--jy-crimson)"
                  stroke={isInSecret ? 'var(--jy-bg-paper)' : 'none'}
                  strokeWidth={isInSecret ? '1' : '0'}
                />
                {isInSecret && (
                  <text
                    x="0"
                    y="-8.5"
                    textAnchor="middle"
                    fontSize="8"
                    fontWeight="700"
                    fill="var(--jy-crimson)"
                    style={{
                      paintOrder: 'stroke',
                      stroke: 'var(--jy-bg-paper)',
                      strokeWidth: 2.5,
                      strokeLinejoin: 'round',
                    }}
                  >
                    {site.name}
                  </text>
                )}
              </g>
            );
          })}

          {/* 节点点位 */}
          {visibleNodes.map((node) => {
            const isCurrent = !currentSecret && node.id === currentNode.id;
            const isAnchorNearSecret = Boolean(currentSecret) && node.id === currentNode.id;
            const isNeighbor = neighborIds.has(node.id) || isAnchorNearSecret;
            const hasAlert = Boolean(alerts[node.id]?.length);
            const hasAbode = abodeNodeId === node.id;
            const x = toX(node.pos[0]);
            const y = toY(node.pos[1]);

            return (
              <g key={`mini-node-${node.id}`} transform={`translate(${x}, ${y})`}>
                {hasAlert && (
                  <circle
                    r="6.5"
                    fill="none"
                    stroke="var(--jy-crimson)"
                    strokeWidth="1.1"
                    strokeDasharray="2 1.5"
                  />
                )}
                <circle
                  r={isCurrent ? 4.2 : isNeighbor ? 3 : 2.1}
                  fill={isCurrent ? 'var(--jy-crimson)' : isNeighbor ? 'var(--jy-gold)' : 'var(--jy-text-muted)'}
                  stroke="var(--jy-bg-paper)"
                  strokeWidth="1"
                />
                {hasAbode && (
                  <rect
                    x="3.5"
                    y="-6.5"
                    width="4.5"
                    height="4.5"
                    rx="0.8"
                    fill="var(--jy-jade)"
                    stroke="var(--jy-bg-paper)"
                    strokeWidth="0.6"
                  />
                )}
                {(isCurrent || isNeighbor) && (
                  <text
                    x="0"
                    y={isCurrent ? -6.5 : 9.5}
                    textAnchor="middle"
                    fontSize={isCurrent ? '8' : '6.8'}
                    fontWeight={isCurrent ? '700' : '500'}
                    fill={isCurrent ? 'var(--jy-crimson)' : 'var(--jy-text-secondary)'}
                    style={{
                      paintOrder: 'stroke',
                      stroke: 'var(--jy-bg-paper)',
                      strokeWidth: 2.5,
                      strokeLinejoin: 'round',
                    }}
                  >
                    {node.name}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.35rem',
          marginTop: '0.38rem',
          fontSize: '0.73rem',
          color: 'var(--jy-text-secondary)',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          所在：<strong style={{ color: 'var(--jy-text-primary)' }}>{currentSecret ? currentSecret.name : currentNode.name}</strong>
          {currentSecret
            ? (secretExtraSub ? ` · ${secretExtraSub}` : '')
            : (safeMapState?.subLocation ? ` · ${safeMapState.subLocation}` : '')}
        </span>
        <span
          style={{
            flexShrink: 0,
            color: openSecretCount > 0 ? 'var(--jy-crimson)' : 'var(--jy-text-muted)',
            fontWeight: openSecretCount > 0 ? 700 : 400,
          }}
        >
          秘境开启 {openSecretCount}
        </span>
      </div>
    </div>
  );
}

export default MiniMapCard;
