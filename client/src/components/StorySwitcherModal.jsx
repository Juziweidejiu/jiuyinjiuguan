import React from 'react';

export function StorySwitcherModal({
  isOpen,
  onClose,
  availableStories = [],
  selectedStoryId,
  onSelectStory,
  saves = [],
  onLoadSave,
  onDeleteSave,
  onInitGame,
  onOpenCreator,
  importId = '',
  onChangeImportId,
  importMd = '',
  onChangeImportMd,
  importError = '',
  importSuccess = false,
  onSelectImportMode,
  onLoadTemplate,
  onImportStory,
  isSubmitting = false
}) {
  if (!isOpen) return null;

  const allSaves = Array.isArray(saves) ? saves : [];
  const selectedStory = availableStories.find((s) => s.id === selectedStoryId) || availableStories[0];
  const selectedStorySave = selectedStory ? allSaves.find((s) => s.storyId === selectedStory.id) : null;
  const activeSelectedSave = selectedStoryId ? allSaves.find((s) => s.storyId === selectedStoryId) : null;

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-content-large" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>📂 选择故事剧本</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body modal-body-split">
          {/* Left side: list of stories */}
          <div className="story-list-panel">
            {availableStories.map((story) => {
              const storySave = allSaves.find((s) => s.storyId === story.id);
              const hasSave = Boolean(storySave);
              const isSelected = selectedStoryId === story.id;
              return (
                <div
                  key={story.id}
                  className={`story-select-card ${isSelected ? 'active' : ''}`}
                  onClick={() => onSelectStory(story.id)}
                >
                  <div className="story-select-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>📖 {story.title}</span>
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                      {hasSave && (
                        <span className="save-indicator-badge">
                          {storySave?.isCloud ? '🌐 云存档' : '💾 有存档'}
                        </span>
                      )}
                      {isSelected && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--hud-blue)', fontWeight: 600 }}>✓ 选中</span>
                      )}
                    </div>
                  </div>
                  <div className="story-select-desc">{story.description}</div>
                  <div className="story-card-quick-actions" style={{ display: 'flex', gap: '0.35rem', marginTop: '0.45rem', flexWrap: 'wrap' }}>
                    {hasSave ? (
                      <button
                        type="button"
                        className="hud-button hud-button-sm hud-button-success"
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onLoadSave(story.id, storySave);
                        }}
                      >
                        ⏳ 读档继续
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="hud-button hud-button-sm hud-button-primary"
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onInitGame(story.id);
                        }}
                      >
                        🚀 开始游戏
                      </button>
                    )}
                    <button
                      type="button"
                      className="hud-button hud-button-sm"
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onInitGame(story.id);
                      }}
                    >
                      🔄 新开局
                    </button>
                  </div>
                </div>
              );
            })}
            <div
              className="story-select-card"
              onClick={() => onOpenCreator('__new__')}
              style={{ borderColor: 'var(--jy-gold)', borderStyle: 'dashed' }}
            >
              <div className="story-select-title" style={{ color: 'var(--jy-gold)' }}>
                ✨ 可视化创建新剧本 (工坊)
              </div>
              <div className="story-select-desc">
                可视化配置世界观、NPC与软触发器。
              </div>
            </div>
            <div
              className={`story-select-card ${selectedStoryId === '__import__' ? 'active' : ''}`}
              onClick={onSelectImportMode}
              style={{ borderColor: 'var(--jy-indigo)', borderStyle: 'dashed' }}
            >
              <div className="story-select-title" style={{ color: 'var(--jy-indigo)' }}>
                ➕ 导入新故事剧本 (代码)
              </div>
              <div className="story-select-desc">
                通过编写 Markdown 或 JSON 文本一键生成/导入游戏。
              </div>
            </div>
          </div>

          {/* Right side: details preview */}
          <div className="story-detail-panel">
            {selectedStoryId === '__import__' ? (
              <div className="story-preview-container" style={{ width: '100%' }}>
                <h4 className="preview-section-title" style={{ color: 'var(--hud-blue)' }}>➕ 导入新剧本 (JSON)</h4>
                <p className="preview-desc">
                  粘贴一份符合规范的 JSON (或 Markdown) 剧本配置，系统将自动编译并加载为新的可切换剧本。
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="hud-label" htmlFor="import-story-id" style={{ fontSize: '0.8rem' }}>剧本 ID (英文字母/数字/下划线)</label>
                    <input
                      id="import-story-id"
                      type="text"
                      className="hud-input"
                      placeholder="e.g. wuxia_journey, darkness_palace"
                      value={importId}
                      onChange={(e) => onChangeImportId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                      style={{ padding: '0.5rem 0.75rem', fontSize: '0.85rem' }}
                    />
                  </div>

                  <div className="form-group" style={{ margin: 0, display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <label className="hud-label" htmlFor="import-story-md" style={{ fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
                      <span>剧本配置文本 (JSON / Markdown)</span>
                      <button
                        type="button"
                        onClick={onLoadTemplate}
                        style={{ background: 'none', border: 'none', color: 'var(--hud-blue)', cursor: 'pointer', padding: 0, fontSize: '0.75rem', textDecoration: 'underline' }}
                      >
                        载入模版示例
                      </button>
                    </label>
                    <textarea
                      id="import-story-md"
                      className="hud-input"
                      rows={12}
                      placeholder="请在这里编写或粘贴 JSON 或 Markdown 剧本配置..."
                      value={importMd}
                      onChange={(e) => onChangeImportMd(e.target.value)}
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.78rem',
                        lineHeight: '1.4',
                        resize: 'vertical',
                        padding: '0.75rem'
                      }}
                    />
                  </div>

                  {importError && (
                    <div style={{ color: 'var(--hud-red)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                      ✕ 导入失败: {importError}
                    </div>
                  )}

                  {importSuccess && (
                    <div style={{ color: 'var(--hud-green)', fontSize: '0.85rem', marginTop: '0.25rem', fontWeight: '500' }}>
                      ✓ 剧本编译并导入成功！已添加到您的剧本库中。
                    </div>
                  )}
                </div>
              </div>
            ) : selectedStory ? (
              <div className="story-preview-container">
                <div className="pane-header-row" style={{ marginBottom: '0.5rem' }}>
                  <h4 className="preview-section-title" style={{ margin: 0 }}>📖 剧本：{selectedStory.title}</h4>
                  <button
                    type="button"
                    className="hud-button hud-button-sm hud-button-blue"
                    style={{ fontSize: '0.75rem' }}
                    onClick={() => onOpenCreator(selectedStory.id)}
                  >
                    🖋️ 在工坊中编辑此剧本
                  </button>
                </div>
                <p className="preview-desc">{selectedStory.description}</p>

                {/* Save Game Snapshot preview banner if available */}
                {selectedStorySave && (() => {
                  const saveTime = selectedStorySave.savedAtFormatted || (selectedStorySave.savedAt ? new Date(selectedStorySave.savedAt).toLocaleString() : '云端存档');
                  const turns = selectedStorySave.turnCount !== undefined ? selectedStorySave.turnCount : 0;
                  const loc = selectedStorySave.currentLocation || '未知地点';
                  const curTime = selectedStorySave.currentTime || '';
                  return (
                    <div className="story-save-preview-card">
                      <div className="story-save-preview-header">
                        <div className="story-save-preview-title">
                          {selectedStorySave.isCloud ? '🌐 发现局域网云端历史存档' : '💾 发现本地历史存档'}
                        </div>
                        <span className="story-save-preview-time">🕒 {saveTime}</span>
                      </div>
                      <div className="story-save-preview-meta">
                        <span>📍 地点: <strong>{loc}</strong></span>
                        {curTime && <span>⏱️ 时间: <strong>{curTime}</strong></span>}
                        <span>⚔️ 进度: <strong>{turns} 轮行动</strong></span>
                      </div>
                      <div className="story-save-preview-actions">
                        <button
                          type="button"
                          className="hud-button hud-button-sm hud-button-primary"
                          onClick={() => onLoadSave(selectedStory.id, selectedStorySave)}
                        >
                          ⏳ 立即读取此存档继续游戏
                        </button>
                        <button
                          type="button"
                          className="hud-button hud-button-sm hud-button-danger"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSave(selectedStory.id, selectedStory.title);
                          }}
                        >
                          🗑️ 删除存档
                        </button>
                      </div>
                    </div>
                  );
                })()}

                <div className="preview-grid">
                  <div className="preview-item">
                    <span className="preview-label">👤 主角属性定义:</span>
                    <div className="preview-tags">
                      {selectedStory.globalAttributes?.map((attr) => (
                        <span key={attr.key} className="preview-tag-badge">
                          {attr.name} ({attr.min}-{attr.max})
                        </span>
                      )) || '无'}
                    </div>
                  </div>
                  <div className="preview-item">
                    <span className="preview-label">🎭 预设 NPC 阵容:</span>
                    <div className="preview-tags">
                      {selectedStory.npcTemplates?.map((npc) => (
                        <span key={npc.id} className="preview-tag-badge npc-tag">
                          👤 {npc.name}
                        </span>
                      )) || '无'}
                    </div>
                  </div>
                </div>

                {selectedStory.startNode && (
                  <div className="preview-start-node">
                    <span className="preview-label">🎬 开局第一幕剧情:</span>
                    <div className="preview-node-text text-bubble bubble-system">
                      {selectedStory.startNode.text}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="story-preview-empty">
                请选择左侧的故事剧本以预览详细信息。
              </div>
            )}
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="hud-button" onClick={onClose}>关闭</button>
          {selectedStoryId === '__import__' ? (
            <button
              type="button"
              className="hud-button hud-button-blue"
              disabled={isSubmitting || !importId.trim() || !importMd.trim()}
              onClick={onImportStory}
            >
              {isSubmitting ? '编译中...' : '🚀 编译并导入'}
            </button>
          ) : (
            <>
              {selectedStoryId && (
                <button type="button" className="hud-button hud-button-blue" onClick={() => onOpenCreator(selectedStoryId)}>
                  🖋️ 在工坊中编辑
                </button>
              )}
              {activeSelectedSave && (
                <button type="button" className="hud-button hud-button-success" disabled={isSubmitting} onClick={() => onLoadSave(selectedStoryId)}>
                  ⏳ 恢复上次进度 (Load)
                </button>
              )}
              <button type="button" className="hud-button hud-button-primary" disabled={!selectedStoryId || isSubmitting} onClick={() => selectedStoryId && onInitGame(selectedStoryId)}>
                {isSubmitting ? '加载中...' : '🚀 全新开局'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default StorySwitcherModal;
