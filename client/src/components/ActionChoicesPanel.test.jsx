/* @vitest-environment jsdom */

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionChoicesPanel } from './ActionChoicesPanel';

afterEach(() => {
  cleanup();
});

describe('ActionChoicesPanel', () => {
  it('returns null when choices are empty or contain only blank entries', () => {
    const { container, rerender } = render(<ActionChoicesPanel choices={[]} />);
    expect(container.firstChild).toBeNull();

    rerender(<ActionChoicesPanel choices={['', '   ', { text: '  ' }, null]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders up to 3 valid choices as A/B/C plus trailing custom entry D', () => {
    const { container } = render(
      <ActionChoicesPanel
        choices={[
          '抱拳试探对方来意',
          { text: '亮出令牌震慑宵小' },
          '   ',
          '悄然退入暗巷观望',
          '多余的第四项不应显示'
        ]}
      />
    );

    expect(screen.getByText('此刻抉择')).toBeDefined();
    expect(screen.getByText('点选直接行事，或选末项自行提笔')).toBeDefined();

    const keys = Array.from(container.querySelectorAll('.jy-choice-key')).map((el) => el.textContent);
    expect(keys).toEqual(['A', 'B', 'C', 'D']);

    expect(screen.getByText('抱拳试探对方来意')).toBeDefined();
    expect(screen.getByText('亮出令牌震慑宵小')).toBeDefined();
    expect(screen.getByText('悄然退入暗巷观望')).toBeDefined();
    expect(screen.queryByText('多余的第四项不应显示')).toBeNull();
    expect(screen.getByText('自行提笔抉择（在下方自由输入行动...）')).toBeDefined();
  });

  it('triggers onSelectChoice, onEditChoice, and onFocusCustom accurately', () => {
    const onSelectChoice = vi.fn();
    const onEditChoice = vi.fn();
    const onFocusCustom = vi.fn();

    render(
      <ActionChoicesPanel
        choices={['抱拳试探对方来意', { text: '亮出令牌震慑宵小' }, '悄然退入暗巷观望']}
        onSelectChoice={onSelectChoice}
        onEditChoice={onEditChoice}
        onFocusCustom={onFocusCustom}
      />
    );

    fireEvent.click(screen.getByText('抱拳试探对方来意'));
    expect(onSelectChoice).toHaveBeenCalledTimes(1);
    expect(onSelectChoice).toHaveBeenCalledWith('抱拳试探对方来意');
    expect(onEditChoice).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '填入修改：亮出令牌震慑宵小' }));
    expect(onEditChoice).toHaveBeenCalledTimes(1);
    expect(onEditChoice).toHaveBeenCalledWith('亮出令牌震慑宵小');
    expect(onSelectChoice).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('自行提笔抉择（在下方自由输入行动...）'));
    expect(onFocusCustom).toHaveBeenCalledTimes(1);
  });

  it('toggles collapse and expand states properly', () => {
    const { container } = render(
      <ActionChoicesPanel choices={['方案甲', '方案乙', '方案丙']} />
    );

    expect(container.querySelector('.jy-choices-list')).not.toBeNull();

    const collapseBtn = screen.getByRole('button', { name: '收起' });
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(collapseBtn);
    expect(container.querySelector('.jy-choices-list')).toBeNull();

    const expandBtn = screen.getByRole('button', { name: '展开抉择 (3)' });
    expect(expandBtn.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(expandBtn);
    expect(container.querySelector('.jy-choices-list')).not.toBeNull();
    expect(screen.getByRole('button', { name: '收起' })).toBeDefined();
  });

  it('disables choice, edit, and custom buttons when disabled is true', () => {
    const onSelectChoice = vi.fn();
    const onEditChoice = vi.fn();
    const onFocusCustom = vi.fn();

    render(
      <ActionChoicesPanel
        choices={['抱拳试探', '亮出令牌', '退入暗巷']}
        disabled
        onSelectChoice={onSelectChoice}
        onEditChoice={onEditChoice}
        onFocusCustom={onFocusCustom}
      />
    );

    const choiceBtn = screen.getByText('抱拳试探').closest('button');
    const editBtn = screen.getByRole('button', { name: '填入修改：抱拳试探' });
    const customBtn = screen.getByText('自行提笔抉择（在下方自由输入行动...）').closest('button');

    expect(choiceBtn.disabled).toBe(true);
    expect(editBtn.disabled).toBe(true);
    expect(customBtn.disabled).toBe(true);

    fireEvent.click(choiceBtn);
    fireEvent.click(editBtn);
    fireEvent.click(customBtn);

    expect(onSelectChoice).not.toHaveBeenCalled();
    expect(onEditChoice).not.toHaveBeenCalled();
    expect(onFocusCustom).not.toHaveBeenCalled();
  });
});
