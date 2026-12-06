import React, { useState } from 'react';

const CHOICE_KEYS = ['A', 'B', 'C', 'D'];

const extractChoiceText = (item) => {
  if (typeof item === 'string') return item.trim();
  if (item && typeof item.text === 'string') return item.text.trim();
  return '';
};

export function ActionChoicesPanel({
  choices = [],
  disabled = false,
  onSelectChoice,
  onEditChoice,
  onFocusCustom
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const visibleChoices = Array.isArray(choices)
    ? choices.map(extractChoiceText).filter(Boolean).slice(0, 3)
    : [];

  if (visibleChoices.length === 0) {
    return null;
  }

  const customKey = CHOICE_KEYS[visibleChoices.length];

  return (
    <section
      className={`jy-choices-panel${isCollapsed ? ' is-collapsed' : ''}`}
      aria-label="此刻抉择"
    >
      <div className="jy-choices-header">
        <div className="jy-choices-title-group">
          <span className="jy-choices-title">此刻抉择</span>
          <span className="jy-choices-hint">点选直接行事，或选末项自行提笔</span>
        </div>
        <button
          type="button"
          className="jy-choices-toggle"
          aria-expanded={!isCollapsed}
          onClick={() => setIsCollapsed((prev) => !prev)}
        >
          {isCollapsed ? `展开抉择 (${visibleChoices.length})` : '收起'}
        </button>
      </div>

      {!isCollapsed && (
        <div className="jy-choices-list">
          {visibleChoices.map((text, idx) => {
            const keyLabel = CHOICE_KEYS[idx];
            return (
              <div key={keyLabel} className="jy-choice-item">
                <button
                  type="button"
                  className="jy-choice-btn"
                  disabled={disabled}
                  onClick={() => onSelectChoice?.(text)}
                >
                  <span className="jy-choice-key">{keyLabel}</span>
                  <span className="jy-choice-text">{text}</span>
                </button>
                <button
                  type="button"
                  className="jy-choice-edit-btn"
                  title="填入输入框微调"
                  aria-label={`填入修改：${text}`}
                  disabled={disabled}
                  onClick={() => onEditChoice?.(text)}
                >
                  ✎
                </button>
              </div>
            );
          })}

          <div className="jy-choice-item jy-choice-item-custom">
            <button
              type="button"
              className="jy-choice-btn jy-choice-custom"
              disabled={disabled}
              onClick={() => onFocusCustom?.()}
            >
              <span className="jy-choice-key">{customKey}</span>
              <span className="jy-choice-text">自行提笔抉择（在下方自由输入行动...）</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default ActionChoicesPanel;
