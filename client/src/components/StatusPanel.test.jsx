/* @vitest-environment jsdom */

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatusPanel } from './StatusPanel';
import { reconcileGameStateWithStory, sanitizeTrackerState } from '../utils/gameState';

afterEach(() => {
  cleanup();
});

describe('StatusPanel & NPC Inner OS', () => {
  it('renders protagonist inner OS, goals, and world state', () => {
    render(
      <StatusPanel
        currentTime="第1天 傍晚"
        currentLocation="地下诊所"
        questStatus="调查幕后黑手"
        playerInnerThought="老K看起来神色慌张，背后一定有鬼。"
        playerShortTermGoal="套出芯片密码"
        playerLongTermGoal="逃离夜之城"
        npcs={{}}
      />
    );

    expect(screen.getByText('第1天 傍晚')).toBeDefined();
    expect(screen.getByText('地下诊所')).toBeDefined();
    expect(screen.getByText('调查幕后黑手')).toBeDefined();
    expect(screen.getByText(/老K看起来神色慌张，背后一定有鬼。/)).toBeDefined();
    expect(screen.getByText('套出芯片密码')).toBeDefined();
    expect(screen.getByText('逃离夜之城')).toBeDefined();
  });

  it('renders NPC inner OS, location, short & long term goals, and active badge', () => {
    const npcs = {
      'npc-k': {
        name: '老K',
        location: '诊所暗室',
        innerThought: '这小子居然发现了端倪，绝不能让他活着出去。',
        shortTermGoal: '把手伸向桌底的手枪',
        longTermGoal: '独吞芯片赏金',
        status: { 好感度: -10 }
      }
    };

    render(
      <StatusPanel
        npcs={npcs}
        activeNpcs={['npc-k']}
      />
    );

    expect(screen.getByText('老K')).toBeDefined();
    expect(screen.getByText('🟢 在场')).toBeDefined();
    expect(screen.getByText('诊所暗室')).toBeDefined();
    expect(screen.getByText(/这小子居然发现了端倪，绝不能让他活着出去。/)).toBeDefined();
    expect(screen.getByText('把手伸向桌底的手枪')).toBeDefined();
    expect(screen.getByText('独吞芯片赏金')).toBeDefined();
    expect(screen.getByText(/好感度: -10/)).toBeDefined();
  });

  it('client-side sanitizeTrackerState properly falls back on illegal output and updates on valid output', () => {
    const prev = {
      playerInnerThought: '旧主角OS',
      npcs: {
        'npc-k': {
          innerThought: '旧NPC OS'
        }
      }
    };

    // Illegal output -> fallback
    const fallback = sanitizeTrackerState({ playerInnerThought: '', npcs: { 'npc-k': { innerThought: 'none' } } }, prev);
    expect(fallback.playerInnerThought).toBe('旧主角OS');
    expect(fallback.npcs['npc-k'].innerThought).toBe('旧NPC OS');

    // Valid output -> update
    const updated = sanitizeTrackerState({ playerInnerThought: '新主角OS', npcs: { 'npc-k': { innerThought: '新NPC OS' } } }, prev);
    expect(updated.playerInnerThought).toBe('新主角OS');
    expect(updated.npcs['npc-k'].innerThought).toBe('新NPC OS');
  });

  it('renders expanded dynamic caps and growthSource/hardMax hints for growing attributes', () => {
    const globalAttributes = [
      { key: 'hp', name: '气血', default: 100, min: 0, max: 100, hardMax: 5000, growthSource: '境界 / 内功' },
      { key: 'neili', name: '内力修为', default: 10, min: 0, max: 300, hardMax: 5000, growthSource: '境界 / 内功' }
    ];
    const { container } = render(
      <StatusPanel
        playerAttributes={{ hp: 180, neili: 25 }}
        playerAttributeMax={{ hp: 250, neili: 300 }}
        globalAttributes={globalAttributes}
        npcs={{}}
      />
    );

    expect(screen.getByText('180 / 250')).toBeDefined();
    expect(screen.getByText('25 / 300')).toBeDefined();
    const badges = Array.from(container.querySelectorAll('.attr-cap-badge'));
    expect(badges.length).toBe(2);
    badges.forEach((badge) => {
      expect(badge.textContent).toContain('极境 5000');
    });
    expect(screen.getAllByTitle(/随境界 \/ 内功提升上限/).length).toBe(2);
    expect(container.querySelector('.attr-cap-hint')).toBeNull();
  });

  it('reconcileGameStateWithStory backfills legacy saves with turbulence defaults and validates clocks/hooks', () => {
    const legacySave = {
      turnCount: -3,
      chaosLevel: 150,
      chaosCooldown: 2.6,
      pendingHooks: [{ id: 'h1' }, 'invalid', { id: 'h2' }, { id: 'h3' }, { id: 'h4' }],
      worldClocks: [
        null,
        {},
        { id: 'c1', title: '警报1', status: 'active' },
        { id: 'c2', title: '警报2', status: 'active' },
        { id: 'c3', title: '警报3', status: 'active' },
        { id: 'c4', title: '溢出警报', status: 'active' },
        { id: 'c0', title: '已完成事件', status: 'completed' }
      ],
      npcs: {
        'npc-hostile': { name: '杀手', status: { 敌意: 75 } },
        'npc-keep': { name: '老K', disposition: 'friendly', status: { 敌意: 90 } }
      }
    };
    const story = {
      npcTemplates: [
        { id: 'npc-hostile', name: '杀手', attributes: {} },
        { id: 'npc-keep', name: '老K', attributes: {} }
      ],
      globalAttributes: []
    };

    const reconciled = reconcileGameStateWithStory(legacySave, story);
    expect(reconciled.turnCount).toBe(0);
    expect(reconciled.chaosLevel).toBe(100);
    expect(reconciled.chaosCooldown).toBe(3);
    expect(reconciled.pendingHooks).toEqual([{ id: 'h1' }, { id: 'h2' }, { id: 'h3' }]);
    expect(reconciled.worldClocks.map(c => c.id)).toEqual(['c1', 'c2', 'c3', 'c0']);
    expect(reconciled.npcs['npc-hostile'].disposition).toBe('hostile');
    expect(reconciled.npcs['npc-keep'].disposition).toBe('friendly');
  });

  it('sanitizeTrackerState preserves/sanitizes disposition and stanceIntent with fallback rules', () => {
    const prev = {
      npcs: {
        'npc-wary': { disposition: undefined, stanceIntent: '暗中观察', status: { 警惕度: 65 } },
        'npc-friendly': { status: { 好感度: 70 } },
        'npc-neutral': { disposition: 'neutral', stanceIntent: '保持距离' }
      }
    };

    // Full invalid rawTracked fallback
    const fullFallback = sanitizeTrackerState(null, prev);
    expect(fullFallback.npcs['npc-wary'].disposition).toBe('wary');
    expect(fullFallback.npcs['npc-wary'].stanceIntent).toBe('暗中观察');
    expect(fullFallback.npcs['npc-friendly'].disposition).toBe('friendly');

    // Partial invalid & valid updates (including 25-char truncation)
    const longIntent = '一二三四五六七八九十甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未';
    const result = sanitizeTrackerState({
      npcs: {
        'npc-wary': { disposition: 'invalid_val', stanceIntent: '无' },
        'npc-friendly': { disposition: 'hostile', stanceIntent: `  ${longIntent}  ` }
      }
    }, prev);

    expect(result.npcs['npc-wary'].disposition).toBe('wary');
    expect(result.npcs['npc-wary'].stanceIntent).toBe('暗中观察');
    expect(result.npcs['npc-friendly'].disposition).toBe('hostile');
    expect(result.npcs['npc-friendly'].stanceIntent).toBe(longIntent.slice(0, 25));
    expect(result.npcs['npc-neutral'].disposition).toBe('neutral');
    expect(result.npcs['npc-neutral'].stanceIntent).toBe('保持距离');
  });

  it('renders chaos level tiers (calm / stirring / storm) with compact default state', () => {
    const { container, rerender } = render(<StatusPanel />);
    const badgeCalm = container.querySelector('.jy-chaos-badge');
    expect(badgeCalm).not.toBeNull();
    expect(badgeCalm.getAttribute('data-level')).toBe('calm');
    expect(badgeCalm.textContent).toContain('风平浪静');
    expect(badgeCalm.textContent).toContain('动荡度 20');
    expect(container.querySelector('.jy-clock-list')).toBeNull();

    rerender(<StatusPanel chaosLevel={45} />);
    const badgeStirring = container.querySelector('.jy-chaos-badge');
    expect(badgeStirring.getAttribute('data-level')).toBe('stirring');
    expect(badgeStirring.textContent).toContain('暗潮涌动');
    expect(badgeStirring.textContent).toContain('动荡度 45');

    rerender(<StatusPanel chaosLevel={70} />);
    const badgeStorm = container.querySelector('.jy-chaos-badge');
    expect(badgeStorm.getAttribute('data-level')).toBe('storm');
    expect(badgeStorm.textContent).toContain('风雨欲来');
    expect(badgeStorm.textContent).toContain('动荡度 70');
  });

  it('renders 4-segment and 6-segment world clocks (max 3, prioritizing active, skipping resolved)', () => {
    const worldClocks = [
      { id: 'done', title: '已平息的风波', category: 'threat', progress: 4, segments: 4, status: 'completed', consequence: '不应显示' },
      { id: 'trig', title: '神秘请帖', category: 'opportunity', progress: 1, segments: 4, status: 'triggered', consequence: '城西茶楼一会' },
      { id: 'act1', title: '官府搜捕', category: 'threat', progress: 3, segments: 4, status: 'active', consequence: '全城戒严封锁' },
      { id: 'act2', title: '六扇门暗桩', category: 'faction', progress: 4, segments: 6, status: 'active', consequence: '帮派内应暴露' },
      { id: 'act3', title: '寒毒侵脉', category: 'injury', progress: 2, segments: 6, status: 'active', consequence: '内力运转受阻' }
    ];

    const { container } = render(
      <StatusPanel chaosLevel={60} worldClocks={worldClocks} />
    );

    const items = container.querySelectorAll('.jy-clock-item');
    expect(items.length).toBe(3);

    // Active clocks prioritized before triggered, resolved filtered out
    expect(container.textContent).not.toContain('已平息的风波');
    expect(container.textContent).not.toContain('神秘请帖');

    // First clock: 4 segments, 3 filled
    expect(items[0].querySelector('.jy-clock-title').textContent).toBe('官府搜捕');
    expect(items[0].querySelector('.jy-clock-cat').textContent).toBe('威胁');
    expect(items[0].querySelectorAll('.jy-clock-dot').length).toBe(4);
    expect(items[0].querySelectorAll('.jy-clock-dot.filled').length).toBe(3);
    expect(items[0].querySelector('.jy-clock-dots').textContent).toContain('3/4');
    expect(items[0].querySelector('.jy-clock-consequence').textContent).toBe('全城戒严封锁');

    // Second clock: 6 segments, 4 filled
    expect(items[1].querySelector('.jy-clock-title').textContent).toBe('六扇门暗桩');
    expect(items[1].querySelector('.jy-clock-cat').textContent).toBe('势力');
    expect(items[1].querySelectorAll('.jy-clock-dot').length).toBe(6);
    expect(items[1].querySelectorAll('.jy-clock-dot.filled').length).toBe(4);
    expect(items[1].querySelector('.jy-clock-dots').textContent).toContain('4/6');

    // Third clock: injury category
    expect(items[2].querySelector('.jy-clock-cat').textContent).toBe('伤势');
    expect(items[2].querySelector('.jy-clock-dots').textContent).toContain('2/6');
  });

  it('renders triggered opportunity clock and handles null/missing chaos & clocks gracefully', () => {
    const { container, rerender } = render(
      <StatusPanel
        chaosLevel={35}
        worldClocks={[{ id: 'opp1', title: '奇遇机缘', category: 'opportunity', progress: 2, segments: 4, status: 'triggered' }]}
      />
    );
    expect(container.querySelector('.jy-clock-cat').textContent).toBe('机缘');
    expect(container.querySelector('.jy-clock-dots').textContent).toContain('2/4');

    rerender(<StatusPanel chaosLevel={null} worldClocks={null} />);
    expect(container.querySelector('.jy-chaos-badge').textContent).toContain('动荡度 20');
    expect(container.querySelector('.jy-clock-list')).toBeNull();
  });

  it('renders NPC disposition tags and stanceIntent, and gracefully skips when absent', () => {
    const npcs = {
      'npc-1': { name: '林掌柜', disposition: 'friendly', stanceIntent: '暗中相助渡江' },
      'npc-2': { name: '店小二', disposition: 'neutral' },
      'npc-3': { name: '黑衣捕快', disposition: 'wary', stanceIntent: '试探来历' },
      'npc-4': { name: '血刀老祖', disposition: 'hostile', stanceIntent: '伺机灭口' },
      'npc-plain': { name: '路人甲' }
    };

    const { container } = render(<StatusPanel npcs={npcs} activeNpcs={['npc-1', 'npc-4']} />);

    const tags = container.querySelectorAll('.npc-disposition-tag');
    expect(tags.length).toBe(4);
    expect(tags[0].getAttribute('data-disposition')).toBe('friendly');
    expect(tags[0].textContent).toBe('友善');
    expect(tags[1].getAttribute('data-disposition')).toBe('hostile');
    expect(tags[1].textContent).toBe('敌意');
    expect(tags[2].getAttribute('data-disposition')).toBe('neutral');
    expect(tags[2].textContent).toBe('中立');
    expect(tags[3].getAttribute('data-disposition')).toBe('wary');
    expect(tags[3].textContent).toBe('警惕');

    const initialIntents = container.querySelectorAll('.npc-stance-intent');
    expect(initialIntents.length).toBe(2);
    expect(initialIntents[0].textContent).toBe('盘算：暗中相助渡江');
    expect(initialIntents[1].textContent).toBe('盘算：伺机灭口');

    const npc3Card = Array.from(container.querySelectorAll('.npc-card'))
      .find((card) => card.textContent.includes('黑衣捕快'));
    expect(npc3Card).toBeDefined();
    const toggleBtn = npc3Card.querySelector('.npc-collapse-toggle');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggleBtn);

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    const expandedIntents = container.querySelectorAll('.npc-stance-intent');
    expect(expandedIntents.length).toBe(3);
    expect(expandedIntents[2].textContent).toBe('盘算：试探来历');
  });

  it('preserves prefixless isDynamic NPC through reconcileGameStateWithStory and renders dynamic badge', () => {
    const gameState = {
      npcs: {
        'npc-stranger': {
          name: '无名游侠',
          isDynamic: true,
          disposition: 'neutral',
          status: { 好感度: 5 }
        },
        'npc-removed': {
          name: '已删模板角色',
          status: {}
        }
      },
      activeNpcs: ['npc-stranger', 'npc-removed']
    };
    const story = {
      npcTemplates: [],
      globalAttributes: []
    };

    const reconciled = reconcileGameStateWithStory(gameState, story);
    expect(reconciled.npcs['npc-stranger']).toBeDefined();
    expect(reconciled.npcs['npc-stranger'].isDynamic).toBe(true);
    expect(reconciled.npcs['npc-removed']).toBeUndefined();
    expect(reconciled.activeNpcs).toEqual(['npc-stranger']);

    const { container } = render(<StatusPanel npcs={reconciled.npcs} activeNpcs={reconciled.activeNpcs} />);
    expect(container.querySelector('.npc-name')?.textContent).toBe('无名游侠');
    const badges = Array.from(container.querySelectorAll('.npc-badge')).map(el => el.textContent.trim());
    expect(badges).toContain('🟢 在场');
    expect(badges).toContain('萍水相逢');
  });

  it('supports layoutMode="character" and layoutMode="world" without duplicate sections', () => {
    const { container, rerender } = render(
      <StatusPanel
        layoutMode="character"
        currentTime="第2天 午时"
        globalAttributes={[{ key: 'hp', name: '气血', default: 100, min: 0, max: 100 }]}
        npcs={{ 'npc-1': { name: '林掌柜' } }}
        activeNpcs={['npc-1']}
      />
    );

    expect(screen.getByText('行迹与志向')).toBeDefined();
    expect(screen.getByText('根骨与修为')).toBeDefined();
    expect(screen.queryByText('江湖暗流')).toBeNull();
    expect(screen.queryByText('江湖名录')).toBeNull();
    expect(container.querySelector('.jy-dossier-section')).not.toBeNull();
    expect(container.querySelector('.jy-attrs-section')).not.toBeNull();
    expect(container.querySelector('.world-situation-panel')).toBeNull();

    rerender(
      <StatusPanel
        layoutMode="world"
        currentTime="第2天 午时"
        globalAttributes={[{ key: 'hp', name: '气血', default: 100, min: 0, max: 100 }]}
        npcs={{ 'npc-1': { name: '林掌柜' } }}
        activeNpcs={['npc-1']}
        storyKey="story-2"
        drawingStatus={{ stage: 'sampling', seconds: 5 }}
      />
    );

    expect(screen.queryByText('行迹与志向')).toBeNull();
    expect(screen.queryByText('根骨与修为')).toBeNull();
    expect(screen.getByText('江湖暗流')).toBeDefined();
    expect(screen.getByText('江湖名录')).toBeDefined();
    expect(container.querySelector('.world-situation-panel')).not.toBeNull();
    expect(container.querySelector('.jy-drawing-pill')).not.toBeNull();
  });

  it('does not render dossier tabs when enableDossier is false', () => {
    const { container } = render(
      <StatusPanel
        enableDossier={false}
        currentTime="第1天 卯时"
        currentLocation="夜之城诊所"
      />
    );

    expect(container.querySelector('.jy-dossier-tabs')).toBeNull();
    expect(screen.queryByRole('tab', { name: '武学' })).toBeNull();
    expect(screen.queryByRole('tab', { name: '行囊' })).toBeNull();
    expect(screen.getByText('行迹与志向')).toBeDefined();
  });

  it('switches to martial and gear tabs with empty-state prompts and resets on storyKey change', () => {
    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        storyKey="jiuyin_sandbox"
        currentTime="第1天 辰时"
      />
    );

    expect(container.querySelector('.jy-dossier-tabs')).not.toBeNull();
    expect(screen.getByRole('tab', { name: '行迹' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: '武学' }));
    expect(screen.getByRole('tab', { name: '武学' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('尚未习得任何内功心法，入世寻缘可破初阶。')).toBeDefined();
    expect(screen.getByText('尚未习得任何外功招式，切磋或翻阅残谱可得传授。')).toBeDefined();

    fireEvent.click(screen.getByRole('tab', { name: '行囊' }));
    expect(screen.getByRole('tab', { name: '行囊' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getAllByText('空悬未佩').length).toBe(3);
    expect(screen.getByText('行囊空空，未携器具杂物')).toBeDefined();
    expect(screen.getByText('当前分类暂无物件')).toBeDefined();

    rerender(
      <StatusPanel
        enableDossier={true}
        storyKey="another_story"
        currentTime="第1天 巳时"
      />
    );
    expect(screen.getByRole('tab', { name: '行迹' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('行迹与志向')).toBeDefined();
  });

  it('renders neigong, multi-real martial moves, parry placeholder, and triggers callbacks', () => {
    const onSwitchNeigong = vi.fn();
    const onQuickInsert = vi.fn();
    const playerDossier = {
      neigong: {
        activeId: 'ng_zuowang',
        learned: [
          { id: 'ng_zuowang', name: '坐忘功', sect: '武当', attr: 'taiji', layer: 2, summary: '吐纳绵长' },
          { id: 'ng_hanbing', name: '寒冰真气', sect: '嵩山', attr: 'yin', layer: 1, summary: '劲力阴寒' }
        ]
      },
      martialArts: [
        {
          id: 'ma_taizu',
          name: '太祖长拳',
          weapon: '拳脚',
          attr: 'yang',
          layer: 3,
          moves: {
            real: [
              { id: 'mv_1', name: '冲拳', summary: '直击面门' },
              { id: 'mv_2', name: '劈掌', summary: '沉肩下劈' }
            ],
            feint: [{ id: 'mv_3', name: '虚晃步' }],
            parry: [],
            rage: [{ id: 'mv_4', name: '双龙出海' }]
          }
        }
      ],
      equipment: { weapon: null, armor: null, accessory: null },
      bag: { gears: [], items: [] }
    };

    render(
      <StatusPanel
        enableDossier={true}
        playerDossier={playerDossier}
        onSwitchNeigong={onSwitchNeigong}
        onQuickInsert={onQuickInsert}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '武学' }));
    expect(screen.getByText('主修')).toBeDefined();
    expect(screen.getByText('冲拳')).toBeDefined();
    expect(screen.getByText('劈掌')).toBeDefined();
    expect(screen.getByText('[架] 尚未领悟 · 观战或请教可补齐')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: '施展太祖长拳「冲拳」（实）' }));
    expect(onQuickInsert).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'move',
      slot: 'real',
      move: expect.objectContaining({ id: 'mv_1', name: '冲拳' }),
      art: expect.objectContaining({ id: 'ma_taizu', name: '太祖长拳' })
    }));

    fireEvent.click(screen.getByRole('button', { name: '运转「寒冰真气」为主修内功' }));
    expect(onSwitchNeigong).toHaveBeenCalledWith('ng_hanbing');
  });

  it('triggers onEquipGear, onUnequipSlot, and onQuickInsert from gear tab', () => {
    const onEquipGear = vi.fn();
    const onUnequipSlot = vi.fn();
    const onQuickInsert = vi.fn();
    const playerDossier = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: {
        weapon: { id: 'eq_iron_sword', name: '青钢剑', slot: 'weapon', tier: '精良', gearBonus: 18 },
        armor: null,
        accessory: null
      },
      bag: {
        gears: [
          { id: 'eq_cloth', name: '软猬轻甲', slot: 'armor', tier: '上乘', gearBonus: 25 }
        ],
        items: [
          { id: 'it_pill', name: '九花玉露丸', category: 'consumable', qty: 2, effectHint: '回气疗伤' },
          { id: 'it_manual', name: '残破剑谱', category: 'manual', qty: 1, unique: true }
        ]
      }
    };

    render(
      <StatusPanel
        enableDossier={true}
        playerDossier={playerDossier}
        onEquipGear={onEquipGear}
        onUnequipSlot={onUnequipSlot}
        onQuickInsert={onQuickInsert}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '行囊' }));

    // 默认选中储物百宝格第 1 项「软猬轻甲」
    fireEvent.click(screen.getByRole('button', { name: '佩带「软猬轻甲」' }));
    expect(onEquipGear).toHaveBeenCalledWith('eq_cloth');

    // 点选顶部已佩兵刃「青钢剑」并在详情卡点「卸下」
    fireEvent.click(screen.getByRole('button', { name: '查看兵刃「青钢剑」' }));
    fireEvent.click(screen.getByRole('button', { name: '卸下兵刃「青钢剑」' }));
    expect(onUnequipSlot).toHaveBeenCalledWith('weapon');

    // 点选百宝格中的「九花玉露丸」并在详情卡点「使用」
    fireEvent.click(screen.getByRole('button', { name: '查看「九花玉露丸」' }));
    fireEvent.click(screen.getByRole('button', { name: '使用「九花玉露丸」' }));
    expect(onQuickInsert).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'item',
      item: expect.objectContaining({ id: 'it_pill', name: '九花玉露丸' })
    }));
  });

  it('hides attributes with hiddenUntilPositive until value becomes positive', () => {
    const globalAttributes = [
      { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
      { key: 'jiuyin_pages', name: '九阴残卷', default: 0, min: 0, max: 9, hiddenUntilPositive: true }
    ];

    const { rerender } = render(
      <StatusPanel
        globalAttributes={globalAttributes}
        playerAttributes={{ hp: 100, jiuyin_pages: 0 }}
      />
    );

    expect(screen.getByText('气血')).toBeDefined();
    expect(screen.queryByText('九阴残卷')).toBeNull();

    rerender(
      <StatusPanel
        globalAttributes={globalAttributes}
        playerAttributes={{ hp: 100, jiuyin_pages: 2 }}
      />
    );

    expect(screen.getByText('九阴残卷')).toBeDefined();
    expect(screen.getByText('2 / 9')).toBeDefined();
  });

  it('renders sectProfile card (active, traitor, free) and derived stats summary when enableDossier is true', () => {
    const baseDossier = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: {
        weapon: { id: 'eq_1', name: '百炼长剑', slot: 'weapon', tier: '百炼', stats: { atk: 18, rollMod: 1 } },
        armor: { id: 'eq_2', name: '玄铁软甲', slot: 'armor', tier: '良品', stats: { def: 8, maxHpBonus: 20 } },
        accessory: null
      },
      bag: { gears: [], items: [] },
      sectProfile: { sectId: 'huashan', sectName: '华山派', rank: 'inner', contribution: 120, status: 'active', formerSects: [] }
    };

    const { rerender } = render(
      <StatusPanel enableDossier={true} playerDossier={baseDossier} />
    );

    expect(screen.getByText('华山派')).toBeDefined();
    expect(screen.getByText('内门')).toBeDefined();
    expect(screen.getByText('门贡 120')).toBeDefined();
    expect(screen.queryByText('叛师')).toBeNull();
    expect(screen.getByText('劲力 18')).toBeDefined();
    expect(screen.getByText('护身 8')).toBeDefined();
    expect(screen.getByText('修正 +1')).toBeDefined();

    rerender(
      <StatusPanel
        enableDossier={true}
        playerDossier={{
          ...baseDossier,
          sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'traitor', formerSects: [] }
        }}
      />
    );

    expect(screen.getByText('江湖散人')).toBeDefined();
    expect(screen.getByText('散人')).toBeDefined();
    expect(screen.getByText('叛师')).toBeDefined();
    expect(screen.queryByText(/门贡/)).toBeNull();
  });

  it('renders gear stats tags, item effects tags, onUseItem callback, and dynamic codex promote buttons', () => {
    const onUseItem = vi.fn();
    const onQuickInsert = vi.fn();
    const onPromoteCodex = vi.fn();

    const playerDossier = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: {
        weapon: {
          id: 'dyn_eq_black_blade',
          name: '墨铁弯刀',
          slot: 'weapon',
          tier: '良品',
          stats: { weaponType: '刀法', atk: 8, rollMod: 1, traits: ['利刃'] }
        },
        armor: null,
        accessory: null
      },
      bag: {
        gears: [
          {
            id: 'dyn_eq_silk_robe',
            name: '天蚕护心衣',
            slot: 'armor',
            tier: '百炼',
            stats: { def: 4, maxHpBonus: 12, traits: ['固本'] }
          }
        ],
        items: [
          {
            id: 'dyn_item_lotus_pill',
            name: '雪莲回气丹',
            category: 'consumable',
            qty: 2,
            effects: { attrDelta: { hp: 35, injury: -15, neili: 10 }, nextRollBuff: { rollMod: 1, tag: '提气' } }
          },
          {
            id: 'it_manual_wind',
            name: '清风剑残谱',
            category: 'manual',
            qty: 1,
            effects: { unlockArtId: 'qingfeng_jian' }
          }
        ]
      },
      sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'free', formerSects: [] }
    };

    const { rerender } = render(
      <StatusPanel
        enableDossier={true}
        playerDossier={playerDossier}
        onUseItem={onUseItem}
        onQuickInsert={onQuickInsert}
        onPromoteCodex={onPromoteCodex}
        promotedCodexIds={['codex_dyn_eq_silk_robe']}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '行囊' }));

    // Derived stats header & default selected bag gear「天蚕护心衣」
    expect(screen.getByText('劲力 8')).toBeDefined();
    expect(screen.getByText('交手修正 +1')).toBeDefined();
    expect(screen.getByText('护+4')).toBeDefined();
    expect(screen.getByText('血+12')).toBeDefined();
    expect(screen.getByText('固本')).toBeDefined();
    const alreadyPromotedBtn = screen.getByRole('button', { name: '「天蚕护心衣」已入志' });
    expect(alreadyPromotedBtn.disabled).toBe(true);
    expect(alreadyPromotedBtn.textContent).toBe('已入志');

    // 点选顶部已佩兵刃「墨铁弯刀」
    fireEvent.click(screen.getByRole('button', { name: '查看兵刃「墨铁弯刀」' }));
    expect(screen.getByText('劲+8')).toBeDefined();
    expect(screen.getByText('交手+1')).toBeDefined();
    expect(screen.getByText('利刃')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '将「墨铁弯刀」收录入志' }));
    expect(onPromoteCodex).toHaveBeenCalledWith('equipment', expect.objectContaining({ id: 'dyn_eq_black_blade' }));

    // 点选「清风剑残谱」（静态秘籍无入志按钮）
    fireEvent.click(screen.getByRole('button', { name: '查看「清风剑残谱」' }));
    expect(screen.getByText('研读解锁武学')).toBeDefined();
    expect(screen.queryByRole('button', { name: /清风剑残谱.*入志/ })).toBeNull();

    // 点选「雪莲回气丹」检查效果徽标、onUseItem 优先于 onQuickInsert、入志按钮
    fireEvent.click(screen.getByRole('button', { name: '查看「雪莲回气丹」' }));
    expect(screen.getByText('气血+35')).toBeDefined();
    expect(screen.getByText('内伤-15')).toBeDefined();
    expect(screen.getByText('内力+10')).toBeDefined();
    expect(screen.getByText('下次交手+1')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '使用「雪莲回气丹」' }));
    expect(onUseItem).toHaveBeenCalledWith('dyn_item_lotus_pill');
    expect(onQuickInsert).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '将「雪莲回气丹」收录入志' }));
    expect(onPromoteCodex).toHaveBeenCalledWith('items', expect.objectContaining({ id: 'dyn_item_lotus_pill' }));

    // Updating promotedCodexIds Set disables promoted item button
    rerender(
      <StatusPanel
        enableDossier={true}
        playerDossier={playerDossier}
        onUseItem={onUseItem}
        onPromoteCodex={onPromoteCodex}
        promotedCodexIds={new Set(['dyn_item_lotus_pill'])}
      />
    );
    expect(screen.getByRole('button', { name: '「雪莲回气丹」已入志' }).disabled).toBe(true);
  });

  it('renders xianxia terminology, sect profile, 4-tier artifact badges, talismans/pills, and callbacks for fanren_xiuxian', () => {
    const onUseItem = vi.fn();
    const onQuickInsert = vi.fn();
    const onPromoteCodex = vi.fn();

    const xianxiaDossier = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: {
        weapon: {
          id: 'dyn_eq_qingzhu',
          name: '青竹飞剑',
          slot: 'weapon',
          tier: '1档·下品',
          stats: { weaponType: '飞剑', atk: 4, rollMod: 1, traits: ['轻灵'] }
        },
        armor: {
          id: 'eq_xuanwu_dun',
          name: '玄龟护心甲',
          slot: 'armor',
          tier: '上品法器',
          stats: { def: 8, maxHpBonus: 20 }
        },
        accessory: {
          id: 'eq_fubao_jian',
          name: '赤霄剑影符宝',
          slot: 'accessory',
          tier: '符宝',
          stats: { neiliBonus: 15, compBonus: 6 }
        }
      },
      bag: {
        gears: [
          {
            id: 'dyn_eq_benming',
            name: '九霄星辰剑',
            slot: 'weapon',
            tier: '法宝',
            stats: { atk: 30, rollMod: 2, traits: ['温养'] }
          }
        ],
        items: [
          {
            id: 'dyn_item_huanglong',
            name: '黄龙丹',
            category: 'consumable',
            qty: 3,
            effects: { attrDelta: { neili: 20, injury: -15, comprehension: 5 }, nextRollBuff: { rollMod: 1 } }
          },
          {
            id: 'tal_jingang',
            name: '金刚符',
            category: 'talisman',
            qty: 2,
            effectHint: '护体金光'
          },
          {
            id: 'jade_qingmu',
            name: '青木长春诀玉简',
            category: 'jade_slip',
            qty: 1,
            effects: { unlockArtId: 'art_qingmu_changchun' }
          }
        ]
      },
      sectProfile: {
        sectId: 'qingshuanggu',
        sectName: '青霜谷',
        rank: 'outer',
        contribution: 80,
        status: 'active',
        formerSects: []
      }
    };

    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        playerDossier={xianxiaDossier}
        onUseItem={onUseItem}
        onQuickInsert={onQuickInsert}
        onPromoteCodex={onPromoteCodex}
      />
    );

    // Tabs & sect card & world headers in xianxia mode
    expect(screen.getByRole('tab', { name: '行迹' })).toBeDefined();
    expect(screen.getByRole('tab', { name: '功法' })).toBeDefined();
    expect(screen.getByRole('tab', { name: '储物袋' })).toBeDefined();
    expect(screen.getByText('宗门·青霜谷')).toBeDefined();
    expect(screen.getByText('外门')).toBeDefined();
    expect(screen.getByText('攻伐 4')).toBeDefined();
    expect(screen.getByText('护体 8')).toBeDefined();
    expect(screen.getByText('灵根与修为')).toBeDefined();
    expect(screen.getByText('沧溟暗流')).toBeDefined();
    expect(screen.getByText('道友名录')).toBeDefined();

    // Switch to 储物袋 tab
    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    expect(screen.getByText('神识御器阵位')).toBeDefined();
    expect(screen.getByText('储物百宝格')).toBeDefined();

    // 4 xianxia artifact tiers rendered with data-tier badges upon selecting each artifact
    const verifyGearTier = (btnName, expectedSlot, expectedTier) => {
      fireEvent.click(screen.getByRole('button', { name: btnName }));
      expect(screen.getByText(expectedSlot)).toBeDefined();
      const badge = container.querySelector('.jy-gear-tier-badge');
      expect(badge).not.toBeNull();
      expect(badge.textContent).toBe(expectedTier);
      expect(badge.getAttribute('data-tier')).toBe(expectedTier);
      expect(badge.style.color).toBeTruthy();
      expect(badge.style.background).toBeTruthy();
    };
    verifyGearTier('查看已御法器「青竹飞剑」', '攻伐法器', '下品法器');
    fireEvent.click(screen.getByRole('button', { name: '将「青竹飞剑」收录入志' }));
    expect(onPromoteCodex).toHaveBeenCalledWith('equipment', expect.objectContaining({ id: 'dyn_eq_qingzhu' }));

    verifyGearTier('查看已御法器「玄龟护心甲」', '护体法宝', '上品法器');
    verifyGearTier('查看已御法器「赤霄剑影符宝」', '灵饰法宝', '符宝');
    verifyGearTier('查看「九霄星辰剑」', '攻伐法器', '法宝');

    // Structured xianxia item tags & 【使用】/【入志】callbacks
    fireEvent.click(screen.getByRole('button', { name: '查看「黄龙丹」' }));
    expect(screen.getByText('修为+20')).toBeDefined();
    expect(screen.getByText('丹毒-15')).toBeDefined();
    expect(screen.getByText('神识+5')).toBeDefined();
    expect(screen.getAllByText('下次斗法+1').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: '使用「黄龙丹」' }));
    expect(onUseItem).toHaveBeenCalledWith('dyn_item_huanglong');
    fireEvent.click(screen.getByRole('button', { name: '将「黄龙丹」收录入志' }));
    expect(onPromoteCodex).toHaveBeenCalledWith('items', expect.objectContaining({ id: 'dyn_item_huanglong' }));

    fireEvent.click(screen.getByRole('button', { name: '查看「金刚符」' }));
    fireEvent.click(screen.getByRole('button', { name: '使用「金刚符」' }));
    expect(onUseItem).toHaveBeenCalledWith('tal_jingang');

    fireEvent.click(screen.getByRole('button', { name: '查看「青木长春诀玉简」' }));
    expect(screen.getByText('研读解锁功法')).toBeDefined();

    // Empty bag & traitor/free sect states in xianxia, plus zero-regression switch back to wuxia
    rerender(
      <StatusPanel
        enableDossier={true}
        gameState={{ storyId: 'fanren_xiuxian' }}
        storyKey="fanren_xiuxian"
        playerDossier={{
          ...xianxiaDossier,
          bag: { gears: [], items: [] },
          sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'traitor' }
        }}
      />
    );
    fireEvent.click(screen.getByRole('tab', { name: '行迹' }));
    expect(screen.getByText('散修')).toBeDefined();
    expect(screen.getByText('叛宗')).toBeDefined();
    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    expect(screen.getByText('储物袋空空，未携灵器丹符')).toBeDefined();

    rerender(
      <StatusPanel
        enableDossier={true}
        storyKey="jiuyin_sandbox"
        playerDossier={{
          ...xianxiaDossier,
          sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );
    expect(screen.getByRole('tab', { name: '武学' })).toBeDefined();
    expect(screen.getByRole('tab', { name: '行囊' })).toBeDefined();
    expect(screen.getByText('江湖散人')).toBeDefined();
    expect(screen.getByText('江湖暗流')).toBeDefined();
    expect(screen.getByText('江湖名录')).toBeDefined();
  });

  it('renders collapsible Xianxia four crafts section only in xianxia mode', () => {
    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: { weapon: null, armor: null, accessory: null },
          bag: { gears: [], items: [] },
          sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' },
          crafts: { alchemy: 20, forging: 110, talisman: 5, formation: 8 }
        }}
      />
    );

    expect(screen.getByText('修仙百艺')).toBeDefined();
    expect(screen.getByText('丹道')).toBeDefined();
    expect(screen.getByText('器道')).toBeDefined();
    expect(screen.getByText('符箓')).toBeDefined();
    expect(screen.getByText('阵法')).toBeDefined();
    expect(screen.getByText('入门 +1')).toBeDefined();
    expect(screen.getByText('精通 +2')).toBeDefined();

    const toggleBtn = container.querySelector('.jy-crafts-toggle');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('.jy-crafts-grid')).toBeNull();

    // 武侠模式下不渲染修仙百艺
    rerender(
      <StatusPanel
        enableDossier={true}
        storyKey="jiuyin_sandbox"
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: { weapon: null, armor: null, accessory: null },
          bag: { gears: [], items: [] },
          sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );
    expect(container.querySelector('.jy-crafts-section')).toBeNull();
  });

  it('renders player cultivation realm badges in xianxia mode and omits them in wuxia mode', () => {
    const xianxiaAttrs = [
      { key: 'neili', name: '法力修为', default: 10, min: 0, max: 300, hardMax: 5000 }
    ];
    const baseDossier = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: { weapon: null, armor: null, accessory: null },
      bag: { gears: [], items: [] },
      sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
    };
    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        globalAttributes={xianxiaAttrs}
        playerAttributes={{ neili: 12 }}
        playerDossier={baseDossier}
      />
    );

    const initialBadges = container.querySelectorAll('.jy-realm-badge');
    expect(initialBadges.length).toBe(1);
    expect(initialBadges[0].textContent).toBe('炼气初期');
    expect(initialBadges[0].className).toContain('is-lianqi');
    expect(initialBadges[0].closest('.jy-sect-card')).not.toBeNull();

    // 筑基中期
    rerender(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        globalAttributes={xianxiaAttrs}
        playerAttributes={{ neili: 185 }}
        playerDossier={baseDossier}
      />
    );
    const zhujiBadges = container.querySelectorAll('.jy-realm-badge');
    expect(zhujiBadges.length).toBe(1);
    expect(zhujiBadges[0].textContent).toBe('筑基中期');
    expect(zhujiBadges[0].className).toContain('is-zhuji');

    // 武侠模式不展示修仙境界徽章
    rerender(
      <StatusPanel
        enableDossier={true}
        storyKey="jiuyin_sandbox"
        globalAttributes={[{ key: 'neili', name: '内力', default: 12, min: 0, max: 100 }]}
        playerAttributes={{ neili: 12 }}
        playerDossier={{
          ...baseDossier,
          sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );
    expect(container.querySelectorAll('.jy-realm-badge').length).toBe(0);
  });

  it('renders item summary/effect descriptions directly on cards and enriches legacy compendium items', () => {
    const { container } = render(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        onPromoteCodex={() => {}}
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: { weapon: null, armor: null, accessory: null },
          bag: {
            gears: [],
            items: [
              // 老存档图录物品：无 summary，但 id 命中修仙图录
              { id: 'curio_wuming_chuwudai', name: '无名储物袋（带印记）', category: 'curio', qty: 1 },
              // AI 动态物品：带 summary
              { id: 'dyn_item_huodan', name: '精制火弹符', category: 'consumable', qty: 1, summary: '催动后化作火弹攻敌，对炼气期目标有效' },
              // 既无 effects 也无 summary 的旧动态物品
              { id: 'dyn_item_blank', name: '无名灵符', category: 'consumable', qty: 1 }
            ]
          },
          sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    // 默认选中第 1 件老存档图录物品
    expect(container.querySelector('.jy-dossier-item-desc')?.textContent).toContain('印记');

    // 点选「精制火弹符」查看描述与入志按钮
    fireEvent.click(screen.getByRole('button', { name: '查看「精制火弹符」' }));
    expect(container.querySelector('.jy-dossier-item-desc')?.textContent).toContain('催动后化作火弹攻敌');
    const promoteBtn = screen.getByRole('button', { name: '将「精制火弹符」收录入志' });
    expect(promoteBtn.textContent).toBe('入志');
    expect(promoteBtn.getAttribute('title')).toContain('永久记入本剧本图鉴');

    // 点选「无名灵符」查看无详述兜底提示
    fireEvent.click(screen.getByRole('button', { name: '查看「无名灵符」' }));
    expect(container.querySelector('.jy-dossier-item-desc')?.textContent).toContain('未录详述');
  });

  it('adapts martial tab to xianxia terminology (去武侠化: 五行徽章/效果胶囊/平铺施法与演练按钮) and omits wuxia 4-slot placeholders', () => {
    const onQuickInsert = vi.fn();
    const { container } = render(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        onQuickInsert={onQuickInsert}
        playerDossier={{
          martialArts: [
            {
              id: 'spell_lingmu_konghuo',
              name: '灵木控火术',
              sect: '散修',
              weapon: '法器',
              element: '木火',
              role: '攻伐术法',
              attr: 'taiji',
              layer: 1,
              proficiency: 22,
              summary: '木火双灵根入门小术，兼顾炼丹控火与低阶斗法牵制。',
              moves: {
                real: [{ id: 'mv_linghuo_zhi', name: '灵火指', summary: '指尖凝出赤青小火苗' }],
                feint: [{ id: 'mv_chanrao_shu', name: '缠绕术', summary: '催生草木藤蔓绊敌' }],
                parry: [],
                rage: []
              }
            }
          ],
          neigong: {
            activeId: 'art_qingmu_changchun',
            learned: [
              {
                id: 'art_qingmu_changchun',
                name: '青木长春诀',
                sect: '青霜谷',
                element: '木',
                maxNeili: 150,
                cultivationRate: 1.15,
                passiveStats: { maxHpBonus: 10, lifespanBonus: 10 },
                attr: 'taiji',
                layer: 1,
                summary: '打坐保底进境加一成五，寿元大限增十年。'
              }
            ]
          },
          equipment: { weapon: null, armor: null, accessory: null },
          bag: { gears: [], items: [] },
          sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '功法' }));
    expect(screen.getByText('主修功法')).toBeDefined();
    expect(screen.getByText('术法神通')).toBeDefined();
    expect(screen.getByText('青霜谷功法')).toBeDefined();
    expect(screen.getByText('打坐保底进境加一成五，寿元大限增十年。')).toBeDefined();
    // 五行徽章与数值效果胶囊
    expect(screen.getByText('木')).toBeDefined();
    expect(screen.getByText('木火')).toBeDefined();
    expect(screen.getByText('吐纳×1.15')).toBeDefined();
    expect(screen.getByText('寿元+10')).toBeDefined();
    // 术法火候与平铺施法/演练按钮
    expect(screen.getByText('灵木控火术')).toBeDefined();
    expect(screen.getByText('2式')).toBeDefined();
    expect(screen.getByText('灵火指')).toBeDefined();
    expect(screen.getByText('缠绕术')).toBeDefined();
    expect(screen.getByText('小成 22/100')).toBeDefined();
    // 去武侠化：无 4 式空槽、无刚柔太极徽章、无内功/外功旧称
    expect(container.querySelector('.jy-dossier-slot-placeholder')).toBeNull();
    expect(container.querySelector('.jy-dossier-attr')).toBeNull();
    expect(container.textContent).not.toContain('尚未领悟');
    expect(container.textContent).not.toContain('内功心法');
    expect(container.textContent).not.toContain('外功武学');
    expect(container.textContent).not.toContain('拳脚');
    // 单功法隐藏「主修」印章
    expect(container.querySelector('.jy-dossier-active-seal')).toBeNull();

    // 平铺施法与演练回调
    fireEvent.click(screen.getByRole('button', { name: '施展灵木控火术「灵火指」' }));
    expect(onQuickInsert).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'move',
      move: expect.objectContaining({ name: '灵火指' })
    }));
    fireEvent.click(screen.getByRole('button', { name: '演练术法「灵木控火术」' }));
    expect(onQuickInsert).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'practice',
      art: expect.objectContaining({ id: 'spell_lingmu_konghuo' })
    }));
  });

  it('reconcileGameStateWithStory backfills missing xianxia starter neigong and spell on legacy saves', () => {
    const story = {
      id: 'fanren_xiuxian',
      genre: 'xianxia',
      enableDossier: true,
      globalAttributes: [{ key: 'neili', name: '法力修为', default: 10, min: 0, max: 300 }],
      triggers: [
        {
          id: 'T01_herb_apprentice',
          grantDossier: {
            addNeigong: [{ id: 'art_qingmu_changchun', name: '青木长春诀', sect: '青霜谷', attr: 'taiji', layer: 1, summary: '打坐进境加一成五' }],
            addMartialArts: [{ id: 'spell_lingmu_konghuo', name: '灵木控火术', sect: '散修', weapon: '法器', attr: 'taiji', layer: 1, moves: { real: [{ id: 'mv_1', name: '灵火指' }] } }]
          }
        }
      ]
    };
    const legacySave = {
      storyId: 'fanren_xiuxian',
      playerInnerThought: '青木长春诀果真妙用无穷',
      triggeredEvents: ['T01_herb_apprentice'],
      playerDossier: {
        martialArts: [],
        neigong: { activeId: null, learned: [] },
        equipment: { weapon: null, armor: null, accessory: null },
        bag: { gears: [], items: [] },
        sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
      }
    };
    const reconciled = reconcileGameStateWithStory(legacySave, story);
    expect(reconciled.playerDossier.neigong.activeId).toBe('art_qingmu_changchun');
    expect(reconciled.playerDossier.neigong.learned[0].name).toBe('青木长春诀');
    expect(reconciled.playerDossier.martialArts[0].name).toBe('灵木控火术');
  });

  it('requires two-step confirmation before invoking onDiscardItem in gear tab', () => {
    const onDiscardItem = vi.fn();
    render(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        onDiscardItem={onDiscardItem}
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: { weapon: null, armor: null, accessory: null },
          bag: {
            gears: [],
            items: [
              { id: 'dyn_item_oldbag', name: '带印记的粗制储物袋', category: 'curio', qty: 1 }
            ]
          },
          sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    const discardBtn = screen.getByRole('button', { name: '弃置「带印记的粗制储物袋」' });
    // 第一次点击只进入确认态，不立刻删除
    fireEvent.click(discardBtn);
    expect(onDiscardItem).not.toHaveBeenCalled();
    const confirmBtn = screen.getByRole('button', { name: '确认弃置「带印记的粗制储物袋」' });
    expect(confirmBtn.textContent).toBe('确认?');
    // 第二次点击才触发回调
    fireEvent.click(confirmBtn);
    expect(onDiscardItem).toHaveBeenCalledWith('dyn_item_oldbag');
  });

  it('renders lastAttrDeltas pills with semantic positive/negative polarity and omits zero deltas', () => {
    const attrs = [
      { key: 'neili', name: '法力修为', default: 10, min: 0, max: 300 },
      { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
      { key: 'injury', name: '丹毒', default: 0, min: 0, max: 100 },
      { key: 'notoriety', name: '追杀风声', default: 0, min: 0, max: 100 },
      { key: 'silver', name: '灵石', default: 10, min: 0, max: 9999 }
    ];
    const { container } = render(
      <StatusPanel
        globalAttributes={attrs}
        playerAttributes={{ neili: 12, hp: 95, injury: 10, notoriety: 2, silver: 10 }}
        lastAttrDeltas={{ neili: 2, hp: -5, injury: 10, notoriety: -3, silver: 0 }}
      />
    );

    const pills = Array.from(container.querySelectorAll('.attr-delta-pill'));
    expect(pills.length).toBe(4);

    const findPillByAttrName = (name) => {
      const row = Array.from(container.querySelectorAll('.attr-item'))
        .find((el) => el.querySelector('.attr-name')?.textContent === name);
      return row?.querySelector('.attr-delta-pill') || null;
    };

    const neiliPill = findPillByAttrName('法力修为');
    expect(neiliPill?.textContent).toBe('+2');
    expect(neiliPill?.classList.contains('is-positive')).toBe(true);

    const hpPill = findPillByAttrName('气血');
    expect(hpPill?.textContent).toBe('-5');
    expect(hpPill?.classList.contains('is-negative')).toBe(true);

    const injuryPill = findPillByAttrName('丹毒');
    expect(injuryPill?.textContent).toBe('+10');
    expect(injuryPill?.classList.contains('is-negative')).toBe(true);

    const notorietyPill = findPillByAttrName('追杀风声');
    expect(notorietyPill?.textContent).toBe('-3');
    expect(notorietyPill?.classList.contains('is-positive')).toBe(true);

    expect(findPillByAttrName('灵石')).toBeNull();
  });

  it('omits 器威 and shows 待查属性 in xianxia mode while preserving 器重 in wuxia mode, plus backfills equipped gear summary', () => {
    const dossierWithPureBonusAndEquipped = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: {
        weapon: { id: 'eq_qingzhu_feijian', name: '青竹飞剑', slot: 'weapon', tier: '1档·下品', gearBonus: 12 },
        armor: null,
        accessory: null
      },
      bag: {
        gears: [
          { id: 'dyn_eq_plain', name: '古拙铜印', slot: 'accessory', tier: '上品法器', gearBonus: 20 }
        ],
        items: []
      },
      sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
    };

    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        playerDossier={dossierWithPureBonusAndEquipped}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    expect(screen.queryByText(/器威/)).toBeNull();
    // 默认选中百宝格第 1 项「古拙铜印」
    expect(screen.getByText('待查属性')).toBeDefined();
    // 点选顶部已御法器「青竹飞剑」校验图录描述回填
    fireEvent.click(screen.getByRole('button', { name: '查看已御法器「青竹飞剑」' }));
    const detailDesc = container.querySelector('.jy-bag-detail-card .jy-dossier-item-desc');
    expect(detailDesc).not.toBeNull();
    expect(detailDesc.textContent).toContain('青竹灵木配寒铁剑脊炼成');

    rerender(
      <StatusPanel
        enableDossier={true}
        storyKey="jiuyin_sandbox"
        playerDossier={{
          ...dossierWithPureBonusAndEquipped,
          equipment: { weapon: null, armor: null, accessory: null },
          bag: {
            gears: [
              { id: 'dyn_eq_wuxia', name: '精钢护腕', slot: 'armor', tier: '良品', gearBonus: 20 }
            ],
            items: []
          },
          sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );
    fireEvent.click(screen.getByRole('tab', { name: '行囊' }));
    expect(screen.getByText('器重 +20')).toBeDefined();
  });

  it('renders accessory compBonus/neiliBonus in derived summary bar and two-row NPC header layout', () => {
    const { container } = render(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        npcs={{
          npc_han: {
            name: '韩师兄',
            tier: 'core',
            sectId: 'qingshuanggu',
            sectName: '青霜谷',
            disposition: 'friendly',
            location: '青霜谷外山药园'
          }
        }}
        activeNpcs={['npc_han']}
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: {
            weapon: null,
            armor: null,
            accessory: {
              id: 'dyn_eq_acc_test',
              name: '聚灵定神佩',
              slot: 'accessory',
              tier: '下品法器',
              stats: { compBonus: 4, neiliBonus: 4 }
            }
          },
          bag: { gears: [], items: [] },
          sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );

    const npcCard = container.querySelector('.npc-card');
    expect(npcCard).not.toBeNull();
    const headMain = npcCard.querySelector('.npc-head-main');
    const headMeta = npcCard.querySelector('.npc-head-meta');
    expect(headMain).not.toBeNull();
    expect(headMeta).not.toBeNull();
    expect(headMain.textContent).toContain('韩师兄');
    expect(headMain.textContent).toContain('在场');
    expect(headMeta.textContent).toContain('青霜谷');

    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    expect(screen.getByText('神识加成 +4')).toBeDefined();
    expect(screen.getByText('法力加成 +4')).toBeDefined();
  });

  it('renders separated lingli (indigo) and neili/xiuwei (jade) attribute tones and lingli item tag', () => {
    const { container } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        globalAttributes={[
          { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
          { key: 'lingli', name: '灵力', default: 40, min: 0, max: 40 },
          { key: 'neili', name: '修为', default: 10, min: 0, max: 300 }
        ]}
        playerAttributes={{ hp: 100, lingli: 25, neili: 32 }}
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: { weapon: null, armor: null, accessory: null },
          bag: {
            gears: [],
            items: [
              {
                id: 'pill_huiqi',
                name: '回气散',
                category: 'consumable',
                qty: 2,
                effects: { attrDelta: { lingli: 20, injury: 2 } }
              }
            ]
          },
          sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
        }}
      />
    );

    const findAttrTone = (label) => {
      const item = Array.from(container.querySelectorAll('.attr-item')).find(
        (el) => el.querySelector('.attr-name')?.textContent === label
      );
      return item?.getAttribute('data-attr-tone') || null;
    };

    expect(findAttrTone('灵力')).toBe('indigo');
    expect(findAttrTone('修为')).toBe('jade');

    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    expect(screen.getByText('灵力+20')).toBeDefined();
    expect(screen.getByText('丹毒+2')).toBeDefined();
  });

  it('FEAT-008: renders learned blueprints section with kind badges and quick-insert callback in xianxia martial tab only', () => {
    const onQuickInsert = vi.fn();
    const dossierWithBlueprints = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: { weapon: null, armor: null, accessory: null },
      bag: { gears: [], items: [] },
      sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' },
      blueprints: [
        { id: 'bp_yangling', name: '养灵散丹方', kind: 'alchemy', summary: '青灵草配黄精炼制养灵散' },
        { id: 'bp_lianqi', name: '隔绝敛气阵诀', kind: 'formation', summary: '四杆阵旗遮蔽灵气波动' }
      ]
    };

    const { rerender } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        playerDossier={dossierWithBlueprints}
        onQuickInsert={onQuickInsert}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '功法' }));
    expect(screen.getByText('已悟丹方与阵诀')).toBeDefined();
    expect(screen.getByText('丹方')).toBeDefined();
    expect(screen.getByText('阵法')).toBeDefined();
    expect(screen.getByText('养灵散丹方')).toBeDefined();
    expect(screen.getByText('隔绝敛气阵诀')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: '炼丹「养灵散丹方」' }));
    expect(onQuickInsert).toHaveBeenCalledWith({
      kind: 'blueprint',
      blueprint: expect.objectContaining({ id: 'bp_yangling', name: '养灵散丹方', kind: 'alchemy' })
    });

    fireEvent.click(screen.getByRole('button', { name: '布阵「隔绝敛气阵诀」' }));
    expect(onQuickInsert).toHaveBeenCalledWith({
      kind: 'blueprint',
      blueprint: expect.objectContaining({ id: 'bp_lianqi', name: '隔绝敛气阵诀', kind: 'formation' })
    });

    // 武侠模式下不渲染修仙丹方/阵诀区块
    rerender(
      <StatusPanel
        enableDossier={true}
        storyKey="jiuyin_sandbox"
        playerDossier={dossierWithBlueprints}
        onQuickInsert={onQuickInsert}
      />
    );
    fireEvent.click(screen.getByRole('tab', { name: '武学' }));
    expect(screen.queryByText('已悟丹方与阵诀')).toBeNull();
  });

  it('red-team: multi-neigong respec inline confirm bar, pendingRefinement switch to 入定炼化, and wuxia zero-regression', async () => {
    const onPreviewRespecNeigong = vi.fn().mockResolvedValue({
      ok: true,
      label: '同源进阶',
      keepRate: 0.85,
      curNeili: 120,
      nextNeili: 102,
      neiliLoss: 18,
      majorFloor: 100,
      injuryDelta: 0,
      karmaDelta: 0,
      grantRootBuff: true
    });
    const onRespecNeigong = vi.fn().mockResolvedValue({ ok: true });
    const onQuickInsert = vi.fn();

    const multiNeigongDossier = {
      martialArts: [],
      neigong: {
        activeId: 'art_qingmu_changchun',
        learned: [
          { id: 'art_qingmu_changchun', name: '青木长春诀', sect: '青霜谷', element: '木', maxNeili: 150, cultivationRate: 1.15, layer: 6 },
          { id: 'art_kurong_shengsheng', name: '枯荣生生经', sect: '百药堂', element: '木', maxNeili: 999, cultivationRate: 1.5, layer: 1 }
        ]
      },
      equipment: { weapon: null, armor: null, accessory: null },
      bag: { gears: [], items: [] },
      sectProfile: { sectId: 'qingshuanggu', sectName: '青霜谷', rank: 'inner', contribution: 40, status: 'active' }
    };

    const { rerender } = render(
      <StatusPanel
        enableDossier={true}
        storyKey="fanren_xiuxian"
        playerAttributes={{ neili: 120 }}
        gameState={{ storyId: 'fanren_xiuxian', pendingRefinement: { neili: 24, sources: ['黄龙丹'] } }}
        playerDossier={multiNeigongDossier}
        onPreviewRespecNeigong={onPreviewRespecNeigong}
        onRespecNeigong={onRespecNeigong}
        onQuickInsert={onQuickInsert}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '功法' }));
    // 多功法显示「主修」印章与「转修」按钮
    expect(screen.getByText('主修')).toBeDefined();
    // 有待炼化药力时按钮切换「入定炼化」
    const refineBtn = screen.getByRole('button', { name: '以「青木长春诀」入定炼化' });
    expect(refineBtn.textContent).toBe('入定炼化');
    fireEvent.click(refineBtn);
    expect(onQuickInsert).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'refine',
      pendingNeili: 24
    }));

    // 点击「转修」弹出内联确认条并可确认执行
    fireEvent.click(screen.getByRole('button', { name: '转修「枯荣生生经」为主修功法' }));
    expect(onPreviewRespecNeigong).toHaveBeenCalledWith('art_kurong_shengsheng');
    const confirmBtn = await screen.findByRole('button', { name: '确认转修' });
    expect(screen.getByText(/同源进阶/)).toBeDefined();
    expect(screen.getByText(/大境界保底：不低于 100/)).toBeDefined();
    fireEvent.click(confirmBtn);
    expect(onRespecNeigong).toHaveBeenCalledWith('art_kurong_shengsheng');

    // 武侠模式 100% 零回归：保留「运转」「调息」与刚柔太极徽章
    rerender(
      <StatusPanel
        enableDossier={true}
        storyKey="jiuyin_sandbox"
        pendingRefinement={{ neili: 24 }}
        playerDossier={{
          martialArts: [
            {
              id: 'ma_wudang',
              name: '武当长拳',
              weapon: '拳脚',
              attr: 'taiji',
              layer: 2,
              moves: { real: [{ id: 'm1', name: '揽雀尾' }], feint: [], parry: [], rage: [] }
            }
          ],
          neigong: {
            activeId: 'ng_zuowang',
            learned: [
              { id: 'ng_zuowang', name: '坐忘功', sect: '武当', attr: 'taiji', layer: 2 },
              { id: 'ng_hanbing', name: '寒冰真气', sect: '嵩山', attr: 'yin', layer: 1 }
            ]
          },
          equipment: { weapon: null, armor: null, accessory: null },
          bag: { gears: [], items: [] }
        }}
      />
    );
    fireEvent.click(screen.getByRole('tab', { name: '武学' }));
    expect(screen.getByRole('button', { name: '运转「寒冰真气」为主修内功' })).toBeDefined();
    expect(screen.getByRole('button', { name: '以「坐忘功」调息' })).toBeDefined();
    expect(screen.getByText('[架] 尚未领悟 · 观战或请教可补齐')).toBeDefined();
  });

  it('Wave 4 QA: renders craft deltas, promotion banner, abode card interactions, price tags, and keeps wuxia zero regression', () => {
    const onDeployAbodeFormation = vi.fn();
    const onPlantAbodeHerb = vi.fn();
    const onHarvestAbodeHerb = vi.fn();

    const xianxiaDossier = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: {
        weapon: { id: 'eq_qingzhu_feijian', name: '青竹飞剑', slot: 'weapon', tier: '1档·下品', stats: { atk: 2, rollMod: 1 } },
        armor: null,
        accessory: null
      },
      bag: {
        gears: [],
        items: [
          { id: 'pill_huanglong', name: '黄龙丹', category: 'consumable', qty: 2 },
          { id: 'array_xiaojuling', name: '小聚灵阵盘', category: 'formation', qty: 1, tier: 1 }
        ]
      },
      blueprints: [
        { id: 'bp_conceal', name: '隔绝敛气阵诀', kind: 'formation', summary: '隐匿院落灵气' }
      ],
      crafts: { alchemy: 22, forging: 10, talisman: 15, formation: 8 },
      sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
    };

    const abodeState = {
      name: '青松坊市·青瓦小院',
      tier: 1,
      patrolTier: 2,
      auraBonus: 0.1,
      maxFormationSlots: 2,
      formations: [
        { id: 'form_conceal', name: '隔绝敛气阵', role: 'conceal', tier: 2, status: 'active' }
      ],
      maxHerbPlots: 2,
      maxHerbTier: 1,
      plots: [
        {
          slotIndex: 0,
          seedId: 'seed_huangling',
          herbName: '黄灵草',
          yieldItemId: 'mat_huanglingcao',
          yieldItemName: '黄灵草',
          yieldRange: [2, 3],
          tier: 1,
          plantedTurn: 1,
          growTurns: 4,
          elapsedTurns: 4,
          soilFertility: 100,
          restTurnsLeft: 0
        },
        {
          slotIndex: 1,
          seedId: null,
          herbName: null,
          tier: 1,
          plantedTurn: 0,
          growTurns: 0,
          elapsedTurns: 0,
          soilFertility: 100,
          restTurnsLeft: 0
        }
      ]
    };

    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        playerDossier={xianxiaDossier}
        lastCraftDeltas={{
          alchemy: { delta: 3, promoted: true, nextTier: { label: '入门', rollMod: 1 } },
          talisman: { delta: -1, promoted: false }
        }}
        abode={abodeState}
        onDeployAbodeFormation={onDeployAbodeFormation}
        onPlantAbodeHerb={onPlantAbodeHerb}
        onHarvestAbodeHerb={onHarvestAbodeHerb}
      />
    );

    // 1) 修仙百艺四维变化徽章与跨档晋升提示条
    const promoBanner = container.querySelector('.jy-craft-promoted-banner');
    expect(promoBanner).not.toBeNull();
    expect(promoBanner.textContent).toContain('【百艺精进】');
    expect(promoBanner.textContent).toContain('丹道步入「入门」');
    expect(promoBanner.textContent).toContain('对应检定 +1');
    const craftDeltas = Array.from(container.querySelectorAll('.jy-craft-delta')).map((el) => el.textContent);
    expect(craftDeltas).toContain('+3');
    expect(craftDeltas).toContain('-1');

    // 2) 行迹页不再挤占洞府卡片；切到独立「洞府」Tab 后展示已布阵法、成熟灵田一键采收、空闲灵田展开播种、布设阵法
    expect(container.querySelector('.jy-abode-section')).toBeNull();
    const abodeTab = screen.getByRole('tab', { name: '洞府' });
    expect(abodeTab).toBeDefined();
    fireEvent.click(abodeTab);

    expect(container.querySelector('.jy-abode-section')).not.toBeNull();
    expect(screen.getByText('洞府 · 青松坊市·青瓦小院')).toBeDefined();
    expect(screen.getByText('隔绝敛气阵')).toBeDefined();
    expect(screen.getByText('已成熟')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: '采收入袋' }));
    expect(onHarvestAbodeHerb).toHaveBeenCalledWith(0);

    fireEvent.click(screen.getByRole('button', { name: '播种' }));
    const huanglingOpt = screen.getByRole('button', { name: /黄灵草/ });
    fireEvent.click(huanglingOpt);
    expect(onPlantAbodeHerb).toHaveBeenCalledWith(1, 'seed_huangling');

    fireEvent.click(screen.getByRole('button', { name: '布设阵法' }));
    fireEvent.click(screen.getByRole('button', { name: /小聚灵阵盘/ }));
    expect(onDeployAbodeFormation).toHaveBeenCalledWith(expect.objectContaining({
      itemId: 'array_xiaojuling',
      formationName: '小聚灵阵盘'
    }));

    // 3) 储物袋 Tab 渲染法器与修仙物品的 .jy-price-tag 估值标签
    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    // 默认选中第 1 件物品「黄龙丹」
    const pillPriceTag = container.querySelector('.jy-price-tag');
    expect(pillPriceTag).not.toBeNull();
    expect(pillPriceTag.textContent).toContain('估 10~16 灵石');
    expect(pillPriceTag.getAttribute('title')).toContain('百宝阁收购');
    expect(pillPriceTag.getAttribute('title')).toContain('鬼市');

    // 点选已御法器「青竹飞剑」校验法器估价标签
    fireEvent.click(screen.getByRole('button', { name: '查看已御法器「青竹飞剑」' }));
    const gearPriceTag = container.querySelector('.jy-price-tag');
    expect(gearPriceTag).not.toBeNull();
    expect(gearPriceTag.textContent).toContain('估 22~36 灵石');

    // 4) 武侠模式完全不渲染洞府 Tab、洞府卡片与估价标签
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'jiuyin_sandbox', genre: 'wuxia' }}
        storyKey="jiuyin_sandbox"
        playerDossier={{
          ...xianxiaDossier,
          sectProfile: { sectId: 'none', sectName: '江湖散人', rank: 'none', contribution: 0, status: 'free' }
        }}
        abode={abodeState}
      />
    );
    expect(screen.queryByRole('tab', { name: '洞府' })).toBeNull();
    expect(container.querySelector('.jy-abode-section')).toBeNull();
    expect(container.querySelector('.jy-crafts-section')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: '行囊' }));
    expect(container.querySelectorAll('.jy-price-tag').length).toBe(0);
  });

  it('Wave 2B-1: supports controlledTab, hideInternalTabs, onTabChange, abode fallback, and world map trigger', () => {
    const onTabChange = vi.fn();
    const onOpenWorldMap = vi.fn();
    const abodeState = {
      name: '青松坊市·青瓦小院',
      tier: 1,
      patrolTier: 1,
      auraBonus: 0.1,
      maxFormationSlots: 2,
      formations: [{ id: 'form_1', name: '小聚灵阵', role: 'gather', tier: 1, status: 'active' }],
      maxHerbPlots: 2,
      maxHerbTier: 1,
      plots: [
        { slotIndex: 0, seedId: null, herbName: null, tier: 1, plantedTurn: 0, growTurns: 0, elapsedTurns: 0, soilFertility: 100, restTurnsLeft: 0 }
      ]
    };

    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        currentLocation="青松坊市"
        abode={abodeState}
        hideInternalTabs={true}
        controlledTab="abode"
        onTabChange={onTabChange}
        hasWorldMap={true}
        onOpenWorldMap={onOpenWorldMap}
      />
    );

    // hideInternalTabs 隐藏顶部横排 Tab 条，controlledTab="abode" 直接驱动洞府渲染
    expect(container.querySelector('.jy-dossier-tabs')).toBeNull();
    expect(container.querySelector('.jy-abode-section')).not.toBeNull();
    expect(screen.getByText('洞府 · 青松坊市·青瓦小院')).toBeDefined();
    expect(screen.getByText('小聚灵阵')).toBeDefined();

    // controlledTab="stats" 时展示「舆图」按钮并触发 onOpenWorldMap
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        currentLocation="青松坊市"
        abode={abodeState}
        hideInternalTabs={false}
        controlledTab="stats"
        onTabChange={onTabChange}
        hasWorldMap={true}
        onOpenWorldMap={onOpenWorldMap}
      />
    );
    expect(container.querySelector('.jy-abode-section')).toBeNull();
    const mapBtn = screen.getByRole('button', { name: '舆图' });
    fireEvent.click(mapBtn);
    expect(onOpenWorldMap).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('tab', { name: '洞府' }));
    expect(onTabChange).toHaveBeenCalledWith('abode');

    // 武侠/无洞府场景即使传入 controlledTab="abode" 也回退到 stats（行迹）且不渲染洞府 Tab
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'jiuyin_sandbox', genre: 'wuxia' }}
        storyKey="jiuyin_sandbox"
        currentLocation="临安城"
        abode={abodeState}
        controlledTab="abode"
        hasWorldMap={false}
      />
    );
    expect(screen.queryByRole('tab', { name: '洞府' })).toBeNull();
    expect(container.querySelector('.jy-abode-section')).toBeNull();
    expect(screen.getByText('行迹与志向')).toBeDefined();
    expect(screen.queryByRole('button', { name: '舆图' })).toBeNull();
  });

  it('FEAT-012 Wave 3A: applies maxHpBonus to hp bar cap and handles xianxia absorb-spirit-stone button states', () => {
    const onAbsorbSpiritStone = vi.fn();
    const xianxiaAttrs = [
      { key: 'hp', name: '气血', default: 100, min: 0, max: 100 },
      { key: 'lingli', name: '灵力', default: 60, min: 0, max: 100 },
      { key: 'silver', name: '灵石', default: 10, min: 0, max: 999999 }
    ];
    const dossierWithArmor = {
      equipment: {
        weapon: null,
        armor: {
          id: 'armor_jade_robe',
          name: '青云护体法袍',
          slot: 'armor',
          tier: 2,
          stats: { def: 8, maxHpBonus: 20 }
        },
        accessory: null
      },
      bag: { gears: [], items: [] }
    };

    const { rerender } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        globalAttributes={xianxiaAttrs}
        playerAttributes={{ hp: 90, lingli: 40, silver: 5 }}
        playerAttributeMax={{ hp: 100, lingli: 100 }}
        playerDossier={dossierWithArmor}
        onAbsorbSpiritStone={onAbsorbSpiritStone}
      />
    );

    // 1) 气血上限正确叠加 maxHpBonus (+20 -> 120) 且 title 注明含护体法器
    expect(screen.getByText('90 / 120')).toBeDefined();
    expect(screen.getByTitle(/含护体法器 \+20/)).toBeDefined();

    // 2) 灵力未满且灵石>=1 时吸灵石按钮可点并触发 onAbsorbSpiritStone(1)
    const absorbBtn = screen.getByRole('button', { name: '吸灵石' });
    expect(absorbBtn.disabled).toBe(false);
    expect(absorbBtn.getAttribute('title')).toBe('消耗 1 块灵石汲取灵气恢复灵力');
    fireEvent.click(absorbBtn);
    expect(onAbsorbSpiritStone).toHaveBeenCalledTimes(1);
    expect(onAbsorbSpiritStone).toHaveBeenCalledWith(1);

    // 3) 灵力已满时禁用
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        globalAttributes={xianxiaAttrs}
        playerAttributes={{ hp: 90, lingli: 100, silver: 5 }}
        playerAttributeMax={{ hp: 100, lingli: 100 }}
        playerDossier={dossierWithArmor}
        onAbsorbSpiritStone={onAbsorbSpiritStone}
      />
    );
    const fullBtn = screen.getByRole('button', { name: '吸灵石' });
    expect(fullBtn.disabled).toBe(true);
    expect(fullBtn.getAttribute('title')).toBe('灵力已满，无须汲取灵石');

    // 4) 灵石为 0 时禁用
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        globalAttributes={xianxiaAttrs}
        playerAttributes={{ hp: 90, lingli: 40, silver: 0 }}
        playerAttributeMax={{ hp: 100, lingli: 100 }}
        playerDossier={dossierWithArmor}
        onAbsorbSpiritStone={onAbsorbSpiritStone}
      />
    );
    const noStoneBtn = screen.getByRole('button', { name: '吸灵石' });
    expect(noStoneBtn.disabled).toBe(true);
    expect(noStoneBtn.getAttribute('title')).toBe('灵石不足（需至少 1 块下品灵石）');

    // 5) 武侠剧本不渲染吸灵石按钮
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'jiuyin_sandbox', genre: 'wuxia' }}
        storyKey="jiuyin_sandbox"
        globalAttributes={xianxiaAttrs}
        playerAttributes={{ hp: 90, lingli: 40, silver: 5 }}
        playerAttributeMax={{ hp: 100, lingli: 100 }}
        playerDossier={dossierWithArmor}
        onAbsorbSpiritStone={onAbsorbSpiritStone}
      />
    );
    expect(screen.queryByRole('button', { name: '吸灵石' })).toBeNull();
  });

  it('FEAT-013 Wave 3: renders xianxia multi-gear active array, invoke button, absorb button class, and keeps wuxia 3-slot layout', () => {
    const onUnequipSlot = vi.fn();
    const onEquipGear = vi.fn();
    const onInvokeGear = vi.fn();
    const onAbsorbSpiritStone = vi.fn();

    const activeSword1 = {
      id: 'eq_qingzhu_1',
      name: '青竹蜂云剑',
      slot: 'weapon',
      tier: '上品法器',
      stats: { atk: 12, rollMod: 1, traits: ['利刃'] }
    };
    const activeSword2 = {
      id: 'eq_jinmu_2',
      name: '金光砖',
      slot: 'weapon',
      tier: '上品法器',
      stats: { atk: 10, traits: ['破甲'] }
    };
    const spareGear = {
      id: 'eq_xuanwu_shield',
      name: '玄武灵盾',
      slot: 'armor',
      tier: '下品法器',
      stats: { def: 6, maxHpBonus: 15 }
    };

    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        globalAttributes={[
          { key: 'lingli', name: '灵力', default: 40, min: 0, max: 100 },
          { key: 'comprehension', name: '神识', default: 105, min: 0, max: 500 },
          { key: 'silver', name: '灵石', default: 10, min: 0, max: 9999 }
        ]}
        playerAttributes={{ lingli: 40, comprehension: 105, silver: 10 }}
        playerAttributeMax={{ lingli: 100 }}
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: { weapon: activeSword1, armor: null, accessory: null },
          activeGears: [activeSword1, activeSword2],
          bag: { gears: [spareGear], items: [] },
          sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
        }}
        onUnequipSlot={onUnequipSlot}
        onEquipGear={onEquipGear}
        onInvokeGear={onInvokeGear}
        onAbsorbSpiritStone={onAbsorbSpiritStone}
      />
    );

    // 1) 行迹页「吸灵石」按钮带专属松绿样式类 jy-absorb-stone-btn
    const absorbBtn = screen.getByRole('button', { name: '吸灵石' });
    expect(absorbBtn.classList.contains('jy-absorb-stone-btn')).toBe(true);

    // 2) 切到储物袋 Tab：展示神识御器阵位与 已御 2 / 5 件（神识 105 → 上限 5 件）
    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));
    expect(screen.getByText('神识御器阵位')).toBeDefined();
    const countBadge = container.querySelector('.jy-active-gear-count');
    expect(countBadge).not.toBeNull();
    expect(countBadge.textContent).toBe('已御 2 / 5 件');
    expect(countBadge.getAttribute('title')).toContain('神识50→4件 · 100→5件 · 200→6件');

    // 3) 渲染两件同名槽位法器，点选「金光砖」后在详情卡点击「收回」传入 gear.id
    expect(screen.getByText('青竹蜂云剑')).toBeDefined();
    expect(screen.getByText('金光砖')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '查看已御法器「金光砖」' }));
    fireEvent.click(screen.getByRole('button', { name: '收回「金光砖」' }));
    expect(onUnequipSlot).toHaveBeenCalledWith('eq_jinmu_2');

    // 4) 点选备用法器「玄武灵盾」并在详情卡点击「祭出」触发 onInvokeGear(gear)
    fireEvent.click(screen.getByRole('button', { name: '查看「玄武灵盾」' }));
    const invokeBtn = screen.getByRole('button', { name: '祭出「玄武灵盾」' });
    expect(invokeBtn.getAttribute('title')).toBe('临阵祭出（本回合自动生效，耗灵力6）');
    fireEvent.click(invokeBtn);
    expect(onInvokeGear).toHaveBeenCalledWith(expect.objectContaining({ id: 'eq_xuanwu_shield', name: '玄武灵盾' }));

    // 5) 达神识御器上限（神识 20 → 上限 3 件，已御 3 件）时禁用「御使」但「祭出」仍可用
    const activeRing3 = { id: 'eq_ring_3', name: '定神玉环', slot: 'accessory', tier: '下品法器', stats: { compBonus: 3 } };
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        playerAttributes={{ comprehension: 20 }}
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: { weapon: activeSword1, armor: null, accessory: activeRing3 },
          activeGears: [activeSword1, activeSword2, activeRing3],
          bag: { gears: [spareGear], items: [] }
        }}
        onEquipGear={onEquipGear}
        onInvokeGear={onInvokeGear}
      />
    );
    expect(screen.getByText('已御 3 / 3 件')).toBeDefined();
    const equipBtnFull = screen.getByRole('button', { name: '御使「玄武灵盾」' });
    expect(equipBtnFull.disabled).toBe(true);
    expect(equipBtnFull.getAttribute('title')).toBe('神识御器位已满，请先收回一件或直接点「祭出」临阵使用');
    expect(screen.getByRole('button', { name: '祭出「玄武灵盾」' }).disabled).toBe(false);

    // 6) 空态提示
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        playerAttributes={{ comprehension: 20 }}
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: { weapon: null, armor: null, accessory: null },
          activeGears: [],
          bag: { gears: [spareGear], items: [] }
        }}
      />
    );
    expect(screen.getByText('尚未御使法器，可从下方储物袋点选『御使』')).toBeDefined();

    // 7) 武侠剧本仍显示经典三槽（兵刃/护甲/饰品），不显示「神识御器阵位」与「祭出」
    rerender(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'jiuyin_sandbox', genre: 'wuxia' }}
        storyKey="jiuyin_sandbox"
        playerAttributes={{ comprehension: 105 }}
        playerDossier={{
          martialArts: [],
          neigong: { activeId: null, learned: [] },
          equipment: {
            weapon: { id: 'eq_wuxia_sword', name: '青钢长剑', slot: 'weapon', tier: '良品', stats: { atk: 8 } },
            armor: null,
            accessory: null
          },
          bag: {
            gears: [{ id: 'eq_wuxia_armor', name: '软猬甲', slot: 'armor', tier: '百炼', stats: { def: 6 } }],
            items: []
          }
        }}
      />
    );
    fireEvent.click(screen.getByRole('tab', { name: '行囊' }));
    expect(screen.getByText('佩身装备')).toBeDefined();
    const wuxiaSlotLabels = Array.from(container.querySelectorAll('.jy-dossier-slot-label')).map((el) => el.textContent);
    expect(wuxiaSlotLabels).toEqual(['兵刃', '护甲', '饰品']);
    expect(screen.queryByText('神识御器阵位')).toBeNull();
    expect(screen.queryByRole('button', { name: /祭出/ })).toBeNull();
  });

  it('gamified xianxia treasure-grid: filters by 6 category pills, updates bottom detail card, and triggers unequip/equip/invoke', () => {
    const onUnequipSlot = vi.fn();
    const onEquipGear = vi.fn();
    const onInvokeGear = vi.fn();
    const onUseItem = vi.fn();

    const dossier = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: { weapon: null, armor: null, accessory: null },
      activeGears: [
        {
          id: 'eq_active_sword',
          name: '青云飞剑',
          slot: 'weapon',
          tier: '上品法器',
          stats: { atk: 14, rollMod: 1, traits: ['破风'] },
          summary: '青云宗制式飞剑，御剑迅疾。'
        }
      ],
      bag: {
        gears: [
          {
            id: 'eq_spare_shield',
            name: '玄龟灵盾',
            slot: 'armor',
            tier: '下品法器',
            stats: { def: 8, maxHpBonus: 12 },
            summary: '龟甲炼制的护体灵盾。'
          }
        ],
        items: [
          {
            id: 'it_pill_juqi',
            name: '聚气丹',
            category: 'consumable',
            qty: 3,
            effects: { attrDelta: { lingli: 15, injury: 2 } },
            summary: '炼气期常用补灵丹药。'
          },
          {
            id: 'it_tal_fire',
            name: '烈火符',
            category: 'consumable',
            qty: 2,
            effects: { nextRollBuff: { rollMod: 1 } },
            summary: '催动化作炽烈火球攻敌。'
          },
          {
            id: 'it_manual_jade',
            name: '御风诀玉简',
            category: 'manual',
            qty: 1,
            effects: { unlockArtId: 'spell_yufeng' },
            summary: '记载御风遁术之法。'
          },
          {
            id: 'it_mat_ore',
            name: '赤铜精矿',
            category: 'curio',
            qty: 4,
            summary: '炼制低阶火系法器的常见灵材。'
          },
          {
            id: 'it_curio_furnace',
            name: '古修玄铁丹炉',
            category: 'curio',
            qty: 1,
            summary: '古修遗留丹炉，不易炸炉。'
          },
          {
            id: 'it_curio_letter',
            name: '百药堂引荐信',
            category: 'curio',
            qty: 1,
            summary: '许晚晴亲笔引荐信。'
          },
          {
            id: 'it_curio_array',
            name: '九宫微火阵盘',
            category: 'curio',
            qty: 1,
            summary: '一阶极品防杀阵盘残具。'
          },
          {
            id: 'it_curio_compass',
            name: '定风罗盘',
            category: 'curio',
            qty: 1,
            summary: '辨位寻路的实用奇物。'
          }
        ]
      },
      sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
    };

    const { container } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        playerAttributes={{ comprehension: 30 }}
        playerDossier={dossier}
        onUnequipSlot={onUnequipSlot}
        onEquipGear={onEquipGear}
        onInvokeGear={onInvokeGear}
        onUseItem={onUseItem}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));

    // 1) 顶部常驻阵位：1 件已御法器 + 2 个空位（神识 30 → 上限 3 件）
    expect(container.querySelectorAll('.jy-equipped-cell.is-filled').length).toBe(1);
    expect(container.querySelectorAll('.jy-equipped-cell.is-empty-slot').length).toBe(2);
    expect(screen.getAllByText('+ 空位').length).toBe(2);

    // 2) 7 个修仙分类页签均存在且件数正确（丹炉/引荐信/阵盘/罗盘归入「奇物」，不误判为丹药或灵材）
    const catTabs = Array.from(container.querySelectorAll('.jy-bag-cat-pill'));
    expect(catTabs.map((el) => el.textContent)).toEqual([
      '全部9',
      '法器1',
      '丹药1',
      '符箓1',
      '玉简1',
      '奇物4',
      '灵材1'
    ]);

    // 3) 切换「符箓」分类，仅显示「烈火符」并自动选中到详情卡
    fireEvent.click(screen.getByRole('tab', { name: /符箓/ }));
    expect(container.querySelectorAll('.jy-bag-grid .jy-bag-cell').length).toBe(1);
    expect(container.querySelector('.jy-bag-detail-name')?.textContent).toBe('烈火符');
    expect(screen.getByText('下次斗法+1')).toBeDefined();

    // 切换「丹药」分类，自动选中「聚气丹」并可点击使用
    fireEvent.click(screen.getByRole('tab', { name: /丹药/ }));
    expect(container.querySelector('.jy-bag-detail-name')?.textContent).toBe('聚气丹');
    expect(screen.getByText('灵力+15')).toBeDefined();
    expect(screen.getByText('丹毒+2')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '使用「聚气丹」' }));
    expect(onUseItem).toHaveBeenCalledWith('it_pill_juqi');

    // 切换「玉简」与「灵材」分类
    fireEvent.click(screen.getByRole('tab', { name: /玉简/ }));
    expect(container.querySelector('.jy-bag-detail-name')?.textContent).toBe('御风诀玉简');
    expect(screen.getByText('研读解锁功法')).toBeDefined();

    fireEvent.click(screen.getByRole('tab', { name: /灵材/ }));
    expect(container.querySelector('.jy-bag-detail-name')?.textContent).toBe('赤铜精矿');
    expect(screen.getByText('炼制低阶火系法器的常见灵材。')).toBeDefined();

    // 切回「全部」，点选不同百宝格物品切换详情卡
    fireEvent.click(screen.getByRole('tab', { name: /全部/ }));
    expect(container.querySelectorAll('.jy-bag-grid .jy-bag-cell').length).toBe(9);
    fireEvent.click(screen.getByRole('button', { name: '查看「烈火符」' }));
    expect(container.querySelector('.jy-bag-detail-name')?.textContent).toBe('烈火符');

    // 4) 点选储物备用法器「玄龟灵盾」，触发「御使」与「祭出」
    fireEvent.click(screen.getByRole('button', { name: '查看「玄龟灵盾」' }));
    expect(container.querySelector('.jy-bag-detail-name')?.textContent).toBe('玄龟灵盾');
    expect(screen.getByText('护+8')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '御使「玄龟灵盾」' }));
    expect(onEquipGear).toHaveBeenCalledWith('eq_spare_shield');
    fireEvent.click(screen.getByRole('button', { name: '祭出「玄龟灵盾」' }));
    expect(onInvokeGear).toHaveBeenCalledWith(expect.objectContaining({ id: 'eq_spare_shield', name: '玄龟灵盾' }));

    // 5) 点选顶部已御法器「青云飞剑」，详情卡展示「收回」并触发 onUnequipSlot(gear.id)
    const activeCell = screen.getByRole('button', { name: '查看已御法器「青云飞剑」' });
    fireEvent.click(activeCell);
    expect(activeCell.classList.contains('is-selected')).toBe(true);
    expect(container.querySelector('.jy-bag-detail-name')?.textContent).toBe('青云飞剑');
    expect(screen.getByText('破风')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '收回「青云飞剑」' }));
    expect(onUnequipSlot).toHaveBeenCalledWith('eq_active_sword');
  });

  it('treasure-grid UX: compact cell effects, portal hover tooltip, and inline-top vs sticky-bottom detail card', () => {
    const dossier = {
      martialArts: [],
      neigong: { activeId: null, learned: [] },
      equipment: { weapon: null, armor: null, accessory: null },
      activeGears: [
        {
          id: 'eq_active_azure',
          name: '青云飞剑',
          slot: 'weapon',
          tier: '上品法器',
          stats: { atk: 14, rollMod: 1, traits: ['破风'] },
          summary: '青云宗制式飞剑，御剑迅疾。'
        }
      ],
      bag: {
        gears: [],
        items: [
          {
            id: 'it_pill_juqi',
            name: '聚气丹',
            category: 'consumable',
            qty: 3,
            effects: { attrDelta: { lingli: 15, injury: 2 } },
            summary: '炼气期常用补灵丹药。'
          },
          {
            id: 'it_tal_fire',
            name: '烈火符',
            category: 'consumable',
            qty: 2,
            effects: { nextRollBuff: { rollMod: 1 } },
            summary: '催动化作炽烈火球攻敌。'
          },
          {
            id: 'it_jade_wind',
            name: '御风诀玉简',
            category: 'manual',
            qty: 1,
            effects: { unlockArtId: 'spell_yufeng' },
            summary: '记载御风遁术之法。'
          },
          {
            id: 'it_mat_ore',
            name: '赤铜精矿',
            category: 'curio',
            qty: 4,
            summary: '炼制低阶火系法器的常见灵材。'
          }
        ]
      },
      sectProfile: { sectId: 'none', sectName: '散修', rank: 'none', contribution: 0, status: 'free' }
    };

    const { container } = render(
      <StatusPanel
        enableDossier={true}
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        storyKey="fanren_xiuxian"
        playerAttributes={{ comprehension: 30 }}
        playerDossier={dossier}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));

    // 1) 格内极简效果微字：聚气丹→灵+15，烈火符→斗+1，御风诀玉简→功法，赤铜精矿保持格面干净
    const pillCell = screen.getByRole('button', { name: '查看「聚气丹」' });
    const talCell = screen.getByRole('button', { name: '查看「烈火符」' });
    const jadeCell = screen.getByRole('button', { name: '查看「御风诀玉简」' });
    const oreCell = screen.getByRole('button', { name: '查看「赤铜精矿」' });
    expect(pillCell.querySelector('.jy-bag-cell-eff')?.textContent).toBe('灵+15');
    expect(pillCell.querySelector('.jy-bag-cell-corner')?.textContent).toBe('×3');
    expect(talCell.querySelector('.jy-bag-cell-eff')?.textContent).toBe('斗+1');
    expect(jadeCell.querySelector('.jy-bag-cell-eff')?.textContent).toBe('功法');
    expect(oreCell.querySelector('.jy-bag-cell-eff')).toBeNull();

    // 2) 鼠标悬停 Portal 浮窗：mouseEnter 渲染到 document.body 并展示完整描述，mouseLeave 后消失
    expect(document.body.querySelector('.jy-bag-hover-tooltip')).toBeNull();
    fireEvent.mouseEnter(talCell);
    const tip = document.body.querySelector('.jy-bag-hover-tooltip');
    expect(tip).not.toBeNull();
    expect(tip.textContent).toContain('烈火符');
    expect(tip.textContent).toContain('催动化作炽烈火球攻敌。');
    expect(tip.textContent).toContain('下次斗法+1');
    fireEvent.mouseLeave(talCell);
    expect(document.body.querySelector('.jy-bag-hover-tooltip')).toBeNull();

    // 3) 初始选中储物袋物品时，详情卡吸底在底部；点顶部已御法器时，详情卡就近渲染在神识御器阵位区内
    const equippedSection = container.querySelector('.jy-equipped-section');
    expect(equippedSection).not.toBeNull();
    expect(equippedSection.querySelector('.jy-bag-detail-card')).toBeNull();
    expect(container.querySelectorAll('.jy-bag-detail-card').length).toBe(1);
    expect(container.querySelector('.jy-bag-detail-card.is-sticky')).not.toBeNull();

    const activeCell = screen.getByRole('button', { name: '查看已御法器「青云飞剑」' });
    fireEvent.click(activeCell);
    expect(container.querySelectorAll('.jy-bag-detail-card').length).toBe(1);
    const inlineTopCard = equippedSection.querySelector('.jy-bag-detail-card.is-inline-top');
    expect(inlineTopCard).not.toBeNull();
    expect(inlineTopCard.querySelector('.jy-bag-detail-name')?.textContent).toBe('青云飞剑');
    expect(inlineTopCard.textContent).toContain('青云宗制式飞剑，御剑迅疾。');

    // 点「收起」按钮可收起顶部详情卡并回到储物袋吸底详情卡
    fireEvent.click(screen.getByRole('button', { name: '收起「青云飞剑」详情' }));
    expect(equippedSection.querySelector('.jy-bag-detail-card')).toBeNull();
    expect(container.querySelector('.jy-bag-detail-card.is-sticky')).not.toBeNull();
  });

  it('FEAT-014 Wave 2: renders 中品法器 tier, item quality pills/badges, scaled stats, and disambiguates same-name/id qualities', () => {
    const xianxiaStory = { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [], npcTemplates: [] };
    const reconciled = reconcileGameStateWithStory({
      storyId: 'fanren_xiuxian',
      playerDossier: {
        activeGears: [
          {
            id: 'eq_mid_sword',
            name: '青元灵剑',
            slot: 'weapon',
            tier: '中品法器',
            stats: { atk: 11, rollMod: 1 },
            summary: '中品攻伐法器。'
          }
        ],
        bag: {
          gears: [
            {
              id: 'eq_mid_bell',
              name: '玄音钟',
              slot: 'accessory',
              tier: '中品法器',
              stats: { def: 5, compBonus: 2 },
              summary: '中品护魂灵饰。'
            }
          ],
          items: [
            {
              id: 'it_juqi_raw',
              name: '聚气丹',
              category: 'consumable',
              qty: 1,
              quality: '中品',
              effects: { attrDelta: { lingli: 15, injury: 2 } },
              summary: '中品炼气丹药。'
            },
            {
              id: 'it_fire_tal_raw',
              name: '烈火符',
              category: 'consumable',
              qty: 1,
              quality: '上品',
              effects: { nextRollBuff: { rollMod: 1 } },
              summary: '上品火符。'
            },
            {
              id: 'it_plain_pill',
              name: '回春散',
              category: 'consumable',
              qty: 2,
              quality: '下品',
              effects: { attrDelta: { hp: 20 } },
              summary: '寻常疗伤散剂。'
            }
          ]
        }
      }
    }, xianxiaStory);

    const { container, rerender } = render(
      <StatusPanel
        enableDossier={true}
        story={xianxiaStory}
        storyKey="fanren_xiuxian"
        playerAttributes={{ comprehension: 30 }}
        playerDossier={reconciled.playerDossier}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: '储物袋' }));

    // 1) 中品法器独立渲染为 中品法器（data-tier="中品法器", data-tone="jade"），不被映射为下品或上品
    const activeMidCell = screen.getByRole('button', { name: '查看已御法器「青元灵剑」' });
    expect(activeMidCell.getAttribute('data-tier')).toBe('中品法器');
    expect(activeMidCell.getAttribute('data-tone')).toBe('jade');
    fireEvent.click(activeMidCell);
    const activeTierBadge = container.querySelector('.jy-gear-tier-badge');
    expect(activeTierBadge).not.toBeNull();
    expect(activeTierBadge.textContent).toBe('中品法器');
    expect(activeTierBadge.getAttribute('data-tier')).toBe('中品法器');

    const bagMidCell = screen.getByRole('button', { name: '查看「玄音钟」' });
    expect(bagMidCell.getAttribute('data-tier')).toBe('中品法器');
    expect(bagMidCell.getAttribute('data-tone')).toBe('jade');
    fireEvent.click(bagMidCell);
    expect(container.querySelector('.jy-gear-tier-badge')?.textContent).toBe('中品法器');

    // 2) 成色角标与徽标：中品→中、上品→上；下品不显示；详情卡与悬停浮窗显示完整徽标与加成后数值
    const pillCell = screen.getByRole('button', { name: '查看「聚气丹」' });
    const pillQualityTag = pillCell.querySelector('.jy-bag-quality-pill');
    expect(pillQualityTag).not.toBeNull();
    expect(pillQualityTag.textContent).toBe('中');
    expect(pillQualityTag.getAttribute('data-quality')).toBe('中品');
    // 聚气丹 15 -> round(15 * 1.25) = 19, injury 2 -> 1
    expect(pillCell.querySelector('.jy-bag-cell-eff')?.textContent).toBe('灵+19');

    const talCell = screen.getByRole('button', { name: '查看「烈火符」' });
    const talQualityTag = talCell.querySelector('.jy-bag-quality-pill');
    expect(talQualityTag).not.toBeNull();
    expect(talQualityTag.textContent).toBe('上');
    expect(talQualityTag.getAttribute('data-quality')).toBe('上品');
    // 烈火符 上品 nextRollBuff.rollMod -> 2
    expect(talCell.querySelector('.jy-bag-cell-eff')?.textContent).toBe('斗+2');

    const plainCell = screen.getByRole('button', { name: '查看「回春散」' });
    expect(plainCell.querySelector('.jy-bag-quality-pill')).toBeNull();

    // 点选聚气丹：详情卡展示「中品」徽标与加成后数值
    fireEvent.click(pillCell);
    const detailCard = container.querySelector('.jy-bag-detail-card');
    const detailBadge = detailCard.querySelector('.jy-quality-badge');
    expect(detailBadge).not.toBeNull();
    expect(detailBadge.textContent).toBe('中品');
    expect(detailBadge.getAttribute('data-quality')).toBe('中品');
    expect(detailCard.textContent).toContain('灵力+19');
    expect(detailCard.textContent).toContain('丹毒+1');

    // 悬停烈火符：浮窗展示「上品」徽标与加成后数值
    fireEvent.mouseEnter(talCell);
    const tip = document.body.querySelector('.jy-bag-hover-tooltip');
    expect(tip).not.toBeNull();
    const tipBadge = tip.querySelector('.jy-quality-badge');
    expect(tipBadge).not.toBeNull();
    expect(tipBadge.textContent).toBe('上品');
    expect(tipBadge.getAttribute('data-quality')).toBe('上品');
    expect(tip.textContent).toContain('下次斗法+2');
    fireEvent.mouseLeave(talCell);

    // 3) 同名且相同 id、不同成色物品不冲突，可分别点选查看
    const sameIdDossier = {
      activeGears: [],
      equipment: { weapon: null, armor: null, accessory: null },
      bag: {
        gears: [],
        items: [
          {
            id: 'it_same_juqi',
            name: '聚气丹',
            category: 'consumable',
            qty: 2,
            effects: { attrDelta: { lingli: 15 } },
            summary: '寻常下品聚气丹。'
          },
          {
            id: 'it_same_juqi',
            name: '聚气丹',
            category: 'consumable',
            qty: 1,
            quality: '中品',
            effects: { attrDelta: { lingli: 19 } },
            summary: '成色上佳的中品聚气丹。'
          },
          {
            id: 'it_same_juqi',
            name: '聚气丹',
            category: 'consumable',
            qty: 1,
            quality: '极品',
            effects: { attrDelta: { lingli: 27 } },
            summary: '丹晕流转的极品聚气丹。'
          }
        ]
      }
    };

    rerender(
      <StatusPanel
        enableDossier={true}
        story={xianxiaStory}
        storyKey="fanren_xiuxian"
        playerAttributes={{ comprehension: 30 }}
        playerDossier={sameIdDossier}
      />
    );

    const sameNameCells = screen.getAllByRole('button', { name: '查看「聚气丹」' });
    expect(sameNameCells.length).toBe(3);
    expect(sameNameCells[0].querySelector('.jy-bag-quality-pill')).toBeNull();
    expect(sameNameCells[1].querySelector('.jy-bag-quality-pill')?.textContent).toBe('中');
    expect(sameNameCells[2].querySelector('.jy-bag-quality-pill')?.textContent).toBe('极');

    // 分别点选第2个（中品）和第3个（极品），仅当前点击格高亮且详情卡展示对应数值
    fireEvent.click(sameNameCells[1]);
    expect(sameNameCells[0].classList.contains('is-selected')).toBe(false);
    expect(sameNameCells[1].classList.contains('is-selected')).toBe(true);
    expect(sameNameCells[2].classList.contains('is-selected')).toBe(false);
    expect(container.querySelector('.jy-bag-detail-card .jy-quality-badge')?.textContent).toBe('中品');
    expect(container.querySelector('.jy-bag-detail-card')?.textContent).toContain('灵力+19');

    fireEvent.click(sameNameCells[2]);
    expect(sameNameCells[1].classList.contains('is-selected')).toBe(false);
    expect(sameNameCells[2].classList.contains('is-selected')).toBe(true);
    expect(container.querySelector('.jy-bag-detail-card .jy-quality-badge')?.textContent).toBe('极品');
    expect(container.querySelector('.jy-bag-detail-card')?.textContent).toContain('灵力+27');
  });
});
