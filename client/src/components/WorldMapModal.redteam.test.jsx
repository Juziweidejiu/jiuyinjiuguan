/* @vitest-environment jsdom */

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorldMapModal } from './WorldMapModal';
import { DeskTopBar } from './DeskTopBar';
import { FANREN_WORLD_MAP } from '../utils/worldMap';

afterEach(() => {
  cleanup();
});

describe('WorldMapModal & DeskTopBar Red-Team Boundary Checks', () => {
  it('DeskTopBar enforces wuxia isolation when hasWorldMap=false and handles study dropdown controls', () => {
    const onChangeUiTheme = vi.fn();
    const onChangeFontSize = vi.fn();
    const onChangeFontFamily = vi.fn();
    const onOpenWorldMap = vi.fn();

    const { rerender } = render(
      <DeskTopBar
        storyTitle="九阴残卷"
        currentLocation="金陵·聚文书局"
        currentTime="春分 午后"
        hasWorldMap={false}
        onOpenWorldMap={onOpenWorldMap}
        uiTheme="gujuan"
        onChangeUiTheme={onChangeUiTheme}
        chatFontSize={17}
        onChangeFontSize={onChangeFontSize}
        chatFontFamily="sans"
        onChangeFontFamily={onChangeFontFamily}
      />
    );

    // 武侠模式下不出现舆图按钮，也不存在可点击的定位按钮
    expect(screen.queryByRole('button', { name: /舆图/ })).toBeNull();
    expect(screen.queryByTitle(/点击展开舆图/)).toBeNull();

    // 打开「书案」收纳菜单并验证主题/字号/字体回调
    fireEvent.click(screen.getByRole('button', { name: /书案/ }));
    fireEvent.click(screen.getByRole('button', { name: /玄檀夜读/ }));
    expect(onChangeUiTheme).toHaveBeenCalledWith('xuantan');

    fireEvent.click(screen.getByRole('button', { name: '放大字号' }));
    expect(onChangeFontSize).toHaveBeenCalledWith(18);

    fireEvent.click(screen.getByRole('button', { name: '楷韵' }));
    expect(onChangeFontFamily).toHaveBeenCalledWith('kai');

    // 切到修仙剧本（hasWorldMap=true）：显示舆图按钮与可点击定位胶囊
    rerender(
      <DeskTopBar
        storyTitle="问道凡尘"
        currentLocation="青松坊市"
        currentTime="元年 立春"
        hasWorldMap={true}
        onOpenWorldMap={onOpenWorldMap}
      />
    );

    fireEvent.click(screen.getByTitle(/点击展开舆图/));
    fireEvent.click(screen.getByRole('button', { name: /舆图/ }));
    expect(onOpenWorldMap).toHaveBeenCalledTimes(2);
  });

  it('WorldMapModal references exact map assets and applies foundation neili speed discount safely with dirty mapState', () => {
    const { container } = render(
      <WorldMapModal
        isOpen={true}
        onClose={vi.fn()}
        worldMap={FANREN_WORLD_MAP}
        mapState={{ regionId: 'bad_region', nodeId: 'bad_node', ephemeralNodes: null }}
        currentLocation="未知荒村"
        neili={120}
        onSelectTravel={vi.fn()}
      />
    );

    // 松川详图底图引用核验
    const regionImg = container.querySelector('img.world-map-base-img');
    expect(regionImg).not.toBeNull();
    expect(regionImg.getAttribute('src')).toBe('/assets/maps/songchuan_map.png');

    // 筑基期遁速减免（neili >= 100）：青松坊市 -> 百药堂 由 2 回合减免为 1 回合
    fireEvent.click(screen.getByText('百药堂'));
    expect(screen.getByText(/1 回合/)).toBeDefined();

    // 切到五方总览核验世界底图引用
    fireEvent.click(screen.getByRole('tab', { name: '五方总览' }));
    const worldImg = container.querySelector('img.world-map-base-img');
    expect(worldImg).not.toBeNull();
    expect(worldImg.getAttribute('src')).toBe('/assets/maps/world_map.png');
  });
});
