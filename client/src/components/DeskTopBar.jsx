import React, { useEffect, useRef, useState } from 'react';

const READING_FONT_MODES = [
  { key: 'sans', label: '雅黑', title: '清朗雅黑（最清晰省眼）' },
  { key: 'serif', label: '宋体', title: '书卷宋体（纸书小说感）' },
  { key: 'kai', label: '楷韵', title: '古籍楷韵（古典墨卷感）' },
];

export function DeskTopBar({
  storyTitle = '',
  currentLocation = '',
  currentTime = '',
  hasWorldMap = false,
  onOpenWorldMap,
  showMarketButton = false,
  hasOpenAuction = false,
  onOpenMarket,
  ttsEnabled = false,
  onToggleTts,
  hasGameState = false,
  onSaveGame,
  uiTheme = 'gujuan',
  onChangeUiTheme,
  chatFontSize = 17,
  onChangeFontSize,
  chatFontFamily = 'sans',
  onChangeFontFamily,
  onOpenCreator,
  onOpenLoadModal,
  onOpenStoryModal,
  onOpenSettings,
  onToggleMobileSidebar,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handlePointerDown = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const locationLabel = [currentLocation, currentTime].filter(Boolean).join(' · ');

  return (
    <header className="top-navbar jy-desk-topbar">
      <div className="jy-desk-topbar-left">
        <button
          type="button"
          className="mobile-sidebar-toggle-btn jy-desk-btn"
          onClick={onToggleMobileSidebar}
          title="展开角色卷册与世局"
          aria-label="展开角色卷册"
        >
          <span aria-hidden="true">📜</span>
          <span className="jy-desk-btn-label">卷册</span>
        </button>

        <div className="jy-desk-brand" title={storyTitle || '九阴跑团录'}>
          <span className="jy-desk-seal" aria-hidden="true">卷</span>
          <span className="jy-desk-title">{storyTitle || '九阴跑团录'}</span>
        </div>

        {locationLabel && (
          hasWorldMap ? (
            <button
              type="button"
              className="jy-desk-loc-capsule is-clickable"
              onClick={onOpenWorldMap}
              title={`当前所在：${locationLabel}（点击展开舆图）`}
            >
              <span className="jy-desk-loc-dot" aria-hidden="true" />
              <span className="jy-desk-loc-text">{locationLabel}</span>
            </button>
          ) : (
            <span className="jy-desk-loc-capsule" title={locationLabel}>
              <span className="jy-desk-loc-dot" aria-hidden="true" />
              <span className="jy-desk-loc-text">{locationLabel}</span>
            </span>
          )
        )}
      </div>

      <div className="jy-desk-topbar-right" ref={dropdownRef}>
        {hasWorldMap && (
          <button
            type="button"
            className="jy-desk-btn jy-desk-btn-map"
            onClick={onOpenWorldMap}
            title="展开《五方山河图》舆图"
          >
            <span aria-hidden="true">🗺️</span>
            <span className="jy-desk-btn-label">舆图</span>
          </button>
        )}

        {showMarketButton && (
          <button
            type="button"
            className="jy-desk-btn jy-desk-btn-map jy-desk-btn-market"
            style={{ position: 'relative' }}
            onClick={onOpenMarket}
            title={hasOpenAuction ? '前往坊市（秘境拍卖会正在开拍）' : '前往修仙坊市交易与寄拍'}
          >
            <span aria-hidden="true">🏮</span>
            <span className="jy-desk-btn-label">坊市</span>
            {hasOpenAuction && (
              <span
                aria-label="拍卖会开拍中"
                style={{
                  position: 'absolute',
                  top: 3,
                  right: 3,
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: '#b91c1c',
                  boxShadow: '0 0 0 1.5px var(--jy-bg-paper, #f7f1e3)'
                }}
              />
            )}
          </button>
        )}

        <button
          type="button"
          className={`jy-desk-btn jy-desk-btn-tts ${ttsEnabled ? 'is-active' : ''}`}
          onClick={onToggleTts}
          aria-pressed={ttsEnabled}
          title={ttsEnabled ? '关闭语音配音（当前：已开启）' : '开启语音配音（当前：已静音）'}
        >
          <span aria-hidden="true">{ttsEnabled ? '🔊' : '🔇'}</span>
          <span className="jy-desk-btn-label">{ttsEnabled ? '配音' : '静音'}</span>
        </button>

        {hasGameState && (
          <button
            type="button"
            className="jy-desk-btn jy-desk-btn-save"
            onClick={onSaveGame}
            title="保存当前进度到本地与云端"
          >
            <span aria-hidden="true">💾</span>
            <span className="jy-desk-btn-label">存档</span>
          </button>
        )}

        <div className="jy-desk-menu-wrap">
          <button
            type="button"
            className={`jy-desk-btn jy-desk-btn-study ${menuOpen ? 'is-active' : ''}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            title="书案排版、画卷主题与卷宗切换"
          >
            <span aria-hidden="true">📜</span>
            <span className="jy-desk-btn-label">书案 ▾</span>
          </button>

          {menuOpen && (
            <div className="jy-desk-dropdown" role="menu" aria-label="书案菜单">
              <div className="jy-desk-dd-section">
                <div className="jy-desk-dd-label">画卷主题</div>
                <div className="jy-desk-dd-seg">
                  <button
                    type="button"
                    className={`jy-desk-dd-btn ${uiTheme === 'gujuan' ? 'is-active' : ''}`}
                    onClick={() => onChangeUiTheme?.('gujuan')}
                  >
                    📜 古卷苍黄
                  </button>
                  <button
                    type="button"
                    className={`jy-desk-dd-btn ${uiTheme === 'xuantan' ? 'is-active' : ''}`}
                    onClick={() => onChangeUiTheme?.('xuantan')}
                  >
                    🏮 玄檀夜读
                  </button>
                </div>
              </div>

              <div className="jy-desk-dd-row">
                <span className="jy-desk-dd-label">叙事字号</span>
                <div className="jy-desk-dd-stepper">
                  <button
                    type="button"
                    className="jy-desk-dd-btn"
                    onClick={() => onChangeFontSize?.(Math.max(12, chatFontSize - 1))}
                    aria-label="缩小字号"
                  >
                    A-
                  </button>
                  <span className="jy-desk-dd-val">{chatFontSize}px</span>
                  <button
                    type="button"
                    className="jy-desk-dd-btn"
                    onClick={() => onChangeFontSize?.(Math.min(26, chatFontSize + 1))}
                    aria-label="放大字号"
                  >
                    A+
                  </button>
                </div>
              </div>

              <div className="jy-desk-dd-section">
                <div className="jy-desk-dd-label">正文字体</div>
                <div className="jy-desk-dd-seg jy-desk-dd-seg-3">
                  {READING_FONT_MODES.map((mode) => (
                    <button
                      key={mode.key}
                      type="button"
                      className={`jy-desk-dd-btn ${chatFontFamily === mode.key ? 'is-active' : ''}`}
                      title={mode.title}
                      onClick={() => onChangeFontFamily?.(mode.key)}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="jy-desk-dd-divider" />

              <div className="jy-desk-dd-actions">
                <button
                  type="button"
                  role="menuitem"
                  className="jy-desk-dd-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenCreator?.();
                  }}
                >
                  <span>🖋️ 故事工坊</span>
                  <span className="jy-desk-dd-hint">创作/编辑</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="jy-desk-dd-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenLoadModal?.();
                  }}
                >
                  <span>⏳ 读取存档</span>
                  <span className="jy-desk-dd-hint">云端/本地</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="jy-desk-dd-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenStoryModal?.();
                  }}
                >
                  <span>📂 切换剧本</span>
                  <span className="jy-desk-dd-hint">导入/开档</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="jy-desk-btn jy-desk-btn-settings"
          onClick={onOpenSettings}
          title="大模型、界面排版与 ComfyUI 配置"
        >
          <span aria-hidden="true">⚙️</span>
          <span className="jy-desk-btn-label">设置</span>
        </button>
      </div>
    </header>
  );
}

export default DeskTopBar;
