import React from 'react';

export function LoadGameModal({
  isOpen,
  onClose,
  saves = [],
  activeStoryId,
  onLoadSave,
  onDeleteSave
}) {
  if (!isOpen) return null;

  const allSaves = Array.isArray(saves) ? saves : [];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content load-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0, color: 'var(--hud-cyan)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            ⏳ 游戏存档管理器 (Load Game)
          </h3>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="modal-body load-modal-body">
          {allSaves.length === 0 ? (
            <div className="empty-saves-container">
              <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📭</div>
              <div style={{ color: 'var(--text-main)', fontSize: '1rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                暂无任何游戏存档
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: '1.5', maxWidth: '360px', margin: '0 auto' }}>
                在游玩过程中，点击顶部导航栏的「💾 存档」按钮即可将当前跑团进度保存到本地。
              </div>
            </div>
          ) : (
            <div className="saves-list-container">
              <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', margin: '0 0 0.75rem 0' }}>
                已发现 {allSaves.length} 个本地游戏存档，点击「🚀 读取」即可直接恢复冒险：
              </p>
              {allSaves.map((save) => {
                const isCurrentActive = activeStoryId === save.storyId;
                return (
                  <div key={save.key} className={`save-item-card ${isCurrentActive ? 'save-item-current' : ''}`}>
                    <div className="save-item-header">
                      <div className="save-item-title-group">
                        <span className="save-item-title">📖 {save.storyTitle}</span>
                        {save.isCloud && (
                          <span className="save-cloud-badge" style={{ background: 'var(--jy-indigo-soft)', color: 'var(--jy-indigo)', padding: '2px 6px', borderRadius: '2px', fontSize: '0.72rem', border: '1px solid var(--jy-indigo)' }}>
                            🌐 局域网云同步
                          </span>
                        )}
                        {isCurrentActive && <span className="save-current-badge">当前运行中</span>}
                      </div>
                      <span className="save-item-timestamp">🕒 {save.savedAtFormatted}</span>
                    </div>

                    <div className="save-item-details">
                      <div className="save-detail-col">
                        <span className="save-detail-label">📍 地点:</span>
                        <span className="save-detail-value">{save.currentLocation}</span>
                      </div>
                      {save.currentTime && (
                        <div className="save-detail-col">
                          <span className="save-detail-label">⏱️ 时间:</span>
                          <span className="save-detail-value">{save.currentTime}</span>
                        </div>
                      )}
                      <div className="save-detail-col">
                        <span className="save-detail-label">⚔️ 进度:</span>
                        <span className="save-detail-value">{save.turnCount} 轮行动 ({save.totalMessages} 条对话)</span>
                      </div>
                    </div>

                    {save.playerAttributes && Object.keys(save.playerAttributes).length > 0 && (
                      <div className="save-item-attributes">
                        <span className="save-attr-label">状态快照:</span>
                        <div className="save-attr-tags">
                          {Object.entries(save.playerAttributes).map(([k, v]) => (
                            <span key={k} className="save-attr-tag">
                              {k}: {typeof v === 'object' ? v.current ?? JSON.stringify(v) : v}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="save-item-actions">
                      <button
                        type="button"
                        className="hud-button hud-button-primary save-btn-load"
                        onClick={() => onLoadSave(save.storyId)}
                      >
                        🚀 读取此存档 (Load)
                      </button>
                      <button
                        type="button"
                        className="hud-button save-btn-delete"
                        onClick={() => onDeleteSave(save.storyId, save.storyTitle)}
                      >
                        🗑️ 删除
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button
            type="button"
            className="hud-button"
            onClick={onClose}
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}

export default LoadGameModal;
