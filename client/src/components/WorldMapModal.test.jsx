/* @vitest-environment jsdom */

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorldMapModal } from './WorldMapModal';
import { MiniMapCard } from './MiniMapCard';
import { FANREN_WORLD_MAP, createInitialMapState } from '../utils/worldMap';

afterEach(() => {
  cleanup();
});

describe('WorldMapModal & MiniMapCard', () => {
  it('does not render when closed or when worldMap is missing', () => {
    const { container: c1 } = render(
      <WorldMapModal isOpen={false} onClose={vi.fn()} worldMap={FANREN_WORLD_MAP} />
    );
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(
      <WorldMapModal isOpen={true} onClose={vi.fn()} worldMap={null} />
    );
    expect(c2.firstChild).toBeNull();

    const { container: c3 } = render(
      <MiniMapCard worldMap={null} onOpenMap={vi.fn()} />
    );
    expect(c3.firstChild).toBeNull();
  });

  it('switches between 五方总览 and 松川详图 and drills down on open region', () => {
    const mapState = createInitialMapState(FANREN_WORLD_MAP, '青松坊市');
    render(
      <WorldMapModal
        isOpen={true}
        onClose={vi.fn()}
        worldMap={FANREN_WORLD_MAP}
        mapState={mapState}
      />
    );

    expect(screen.getByText('《五方山河图》')).toBeDefined();
    expect(screen.getByText('松川详图')).toBeDefined();

    // 切到五方总览
    fireEvent.click(screen.getByRole('tab', { name: '五方总览' }));
    expect(screen.getByText('枯海原')).toBeDefined();
    expect(screen.getByText('红岩峡')).toBeDefined();
    expect(screen.getByText('白盐泽')).toBeDefined();
    expect(screen.getByText('高风台')).toBeDefined();

    // 点击未开放大域显示风土、势力与跨域门槛
    fireEvent.click(screen.getByText('枯海原'));
    expect(screen.getByText(/北境盐碱冻土与风雪石林/)).toBeDefined();
    expect(screen.getByText(/玄阴宗、北境诸魔脉/)).toBeDefined();
    expect(screen.getByText(/须越镇寒关或凭结丹遁光强渡北境风雪/)).toBeDefined();

    // 点击已开放大域（松川）下钻回松川详图
    fireEvent.click(screen.getByText('松川'));
    expect(screen.getAllByText('青松坊市').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('百药堂')).toBeDefined();
  });

  it('displays node terrain, localLaw, specialties, travel estimate and triggers onSelectTravel', () => {
    const mapState = createInitialMapState(FANREN_WORLD_MAP, '青松坊市');
    const onSelectTravel = vi.fn();
    const onClose = vi.fn();

    render(
      <WorldMapModal
        isOpen={true}
        onClose={onClose}
        worldMap={FANREN_WORLD_MAP}
        mapState={mapState}
        neili={20}
        onSelectTravel={onSelectTravel}
      />
    );

    // 默认选中青松坊市：可点击坊内子地标
    fireEvent.click(screen.getByRole('button', { name: '百宝阁分号' }));
    expect(onSelectTravel).toHaveBeenCalledTimes(1);
    expect(onSelectTravel.mock.calls[0][0]).toContain('青松坊市·百宝阁分号');
    expect(onClose).toHaveBeenCalledTimes(1);

    // 点击百药堂查看详情并启程前往
    fireEvent.click(screen.getByText('百药堂'));
    expect(screen.getByText(/温润药谷与梯田灵圃/)).toBeDefined();
    expect(screen.getByText(/禁私采灵圃/)).toBeDefined();
    expect(screen.getByText('清灵洗髓丹')).toBeDefined();
    expect(screen.getByText(/2 回合/)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: '启程前往' }));
    expect(onSelectTravel).toHaveBeenCalledTimes(2);
    expect(onSelectTravel.mock.calls[1][0]).toContain('百药堂');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders secret sites, node alerts, abode badge, zoom toggle, and image fallback', () => {
    const baseState = createInitialMapState(FANREN_WORLD_MAP, '青松坊市');
    const mapState = {
      ...baseState,
      secretOpenedAt: { secret_blood_mist: 5 },
      ephemeralNodes: [
        { id: 'ep_1', name: '古修荒坟', anchorNodeId: 'node_qingsong', pos: [55, 51], discoveredAt: 2 },
      ],
    };
    const worldClocks = [
      { id: 'clock_blood_mist', title: '血雾禁地', segments: 8, progress: 8, status: 'resolved' },
      { id: 'clock_demon_invasion', title: '北境魔道', segments: 10, progress: 6, status: 'active' },
    ];

    const { container } = render(
      <WorldMapModal
        isOpen={true}
        onClose={vi.fn()}
        worldMap={FANREN_WORLD_MAP}
        mapState={mapState}
        worldClocks={worldClocks}
        turnCount={7}
        abode={{ name: '外街青瓦小院' }}
        onSelectTravel={vi.fn()}
      />
    );

    // 动态秘境（open）与北境魔道警示
    expect(screen.getByText(/血雾禁地（秘境已启）/)).toBeDefined();
    expect(screen.getByText(/⚠ 北境告急/)).toBeDefined();
    expect(screen.getByText('古修荒坟')).toBeDefined();
    expect(screen.getByText(/洞府所在：外街青瓦小院/)).toBeDefined();

    // 缩放按钮切换
    const zoomBtn = screen.getByRole('button', { name: '切换地图缩放' });
    expect(zoomBtn.textContent).toBe('1×');
    fireEvent.click(zoomBtn);
    expect(zoomBtn.textContent).toBe('1.35×');

    // 底图加载失败时优雅降级隐藏 img
    const img = container.querySelector('img.world-map-base-img');
    expect(img).not.toBeNull();
    fireEvent.error(img);
    expect(container.querySelector('img.world-map-base-img')).toBeNull();
  });

  it('renders MiniMapCard with current region, node, open secret count and triggers onOpenMap', () => {
    const mapState = {
      ...createInitialMapState(FANREN_WORLD_MAP, '青松坊市'),
      secretOpenedAt: { secret_blood_mist: 4 },
    };
    const worldClocks = [
      { id: 'clock_blood_mist', title: '血雾禁地', segments: 8, progress: 8, status: 'resolved' },
    ];
    const onOpenMap = vi.fn();

    render(
      <MiniMapCard
        worldMap={FANREN_WORLD_MAP}
        mapState={mapState}
        worldClocks={worldClocks}
        turnCount={5}
        abode={{ name: '外街青瓦小院' }}
        onOpenMap={onOpenMap}
      />
    );

    expect(screen.getByText(/《五方山河图》· 松川/)).toBeDefined();
    expect(screen.getByText('展开')).toBeDefined();
    expect(screen.getByText('秘境开启 1')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: '打开《五方山河图》' }));
    expect(onOpenMap).toHaveBeenCalledTimes(1);
  });

  it('MiniMapCard displays secret site name directly without near-node prefix when inside a secret site', () => {
    const mapState = {
      ...createInitialMapState(FANREN_WORLD_MAP, '盐津口·血雾禁地'),
      secretOpenedAt: { secret_blood_mist: 4 },
    };
    const worldClocks = [
      { id: 'clock_blood_mist', title: '血雾禁地', segments: 8, progress: 8, status: 'resolved' },
    ];

    const { container } = render(
      <MiniMapCard
        worldMap={FANREN_WORLD_MAP}
        mapState={mapState}
        worldClocks={worldClocks}
        turnCount={5}
        onOpenMap={vi.fn()}
      />
    );

    const footerText = container.textContent || '';
    expect(footerText).toContain('所在：血雾禁地');
    expect(footerText).not.toContain('所在：盐津口 · 血雾禁地');
  });

  it('WorldMapModal defaults selection to active secret site and offers exit action on near node', () => {
    const mapState = {
      ...createInitialMapState(FANREN_WORLD_MAP, '盐津口·血雾禁地'),
      secretOpenedAt: { secret_blood_mist: 4 },
    };
    const worldClocks = [
      { id: 'clock_blood_mist', title: '血雾禁地', segments: 8, progress: 8, status: 'resolved' },
    ];

    render(
      <WorldMapModal
        isOpen={true}
        onClose={vi.fn()}
        worldMap={FANREN_WORLD_MAP}
        mapState={mapState}
        worldClocks={worldClocks}
        turnCount={5}
        onSelectTravel={vi.fn()}
      />
    );

    expect(screen.getByText('当前正身处此秘境')).toBeDefined();
    expect(screen.getByRole('button', { name: '在秘境内继续探查' })).toBeDefined();

    fireEvent.click(screen.getAllByText('盐津口')[0]);
    expect(screen.getByRole('button', { name: '撤出秘境返回盐津口' })).toBeDefined();
  });
});
