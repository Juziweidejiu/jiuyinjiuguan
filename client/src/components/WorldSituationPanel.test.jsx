/* @vitest-environment jsdom */

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WorldSituationPanelDefault, { WorldSituationPanel } from './WorldSituationPanel';

afterEach(() => {
  cleanup();
});

describe('WorldSituationPanel', () => {
  it('exports both named and default WorldSituationPanel', () => {
    expect(WorldSituationPanelDefault).toBe(WorldSituationPanel);
  });

  it('omits .jy-drawing-pill when drawingStatus is null and renders synthesizing/sampling states when provided', () => {
    const { container, rerender } = render(<WorldSituationPanel drawingStatus={null} />);
    expect(container.querySelector('.jy-drawing-pill')).toBeNull();

    rerender(<WorldSituationPanel drawingStatus={{ stage: 'sampling', seconds: 12 }} />);
    const samplingPill = container.querySelector('.jy-drawing-pill');
    expect(samplingPill).not.toBeNull();
    expect(samplingPill.getAttribute('role')).toBe('status');
    expect(samplingPill.getAttribute('aria-live')).toBe('polite');
    expect(samplingPill.textContent).toContain('正在绘制本幕画境…');
    expect(samplingPill.textContent).toContain('12s');

    rerender(<WorldSituationPanel drawingStatus={{ stage: 'synthesizing', seconds: 3 }} />);
    const synthPill = container.querySelector('.jy-drawing-pill');
    expect(synthPill).not.toBeNull();
    expect(synthPill.textContent).toContain('正在构想本幕画境…');
    expect(synthPill.textContent).toContain('3s');

    rerender(<WorldSituationPanel drawingStatus={{ stage: 'sampling', seconds: 'invalid' }} />);
    expect(container.querySelector('.jy-drawing-pill').textContent).toContain('0s');
  });

  it('renders chaos tiers, isCompactCalm class, and up to 3 unresolved world clocks', () => {
    const { container, rerender } = render(<WorldSituationPanel chaosLevel={20} worldClocks={[]} />);

    const chaosPanelCalm = container.querySelector('.jy-chaos-panel');
    expect(chaosPanelCalm.classList.contains('jy-chaos-compact')).toBe(true);
    const badgeCalm = container.querySelector('.jy-chaos-badge');
    expect(badgeCalm.getAttribute('data-level')).toBe('calm');
    expect(badgeCalm.textContent).toContain('风平浪静 · 动荡度 20');
    expect(container.querySelector('.jy-clock-list')).toBeNull();

    rerender(<WorldSituationPanel chaosLevel={45} worldClocks={[]} />);
    expect(container.querySelector('.jy-chaos-panel').classList.contains('jy-chaos-compact')).toBe(false);
    expect(container.querySelector('.jy-chaos-badge').getAttribute('data-level')).toBe('stirring');
    expect(container.querySelector('.jy-chaos-badge').textContent).toContain('暗潮涌动 · 动荡度 45');

    const worldClocks = [
      { id: 'done', title: '已散风波', category: 'threat', progress: 4, segments: 4, status: 'completed', consequence: '不应出现' },
      { id: 'trig', title: '英雄帖至', category: 'opportunity', progress: 1, segments: 4, status: 'triggered', consequence: '城南茶肆一聚' },
      { id: 'act1', title: '六扇门封街', category: 'threat', progress: 3, segments: 4, status: 'active', consequence: '城门盘查趋严' },
      { id: 'act2', title: '漕帮暗桩', category: 'faction', progress: 4, segments: 6, status: 'active', consequence: '码头眼线暴露' },
      { id: 'act3', title: '寒毒未清', category: 'injury', progress: 2, segments: 6, status: 'active', consequence: '内息运转滞涩' }
    ];

    rerender(<WorldSituationPanel chaosLevel={75} worldClocks={worldClocks} />);
    expect(container.querySelector('.jy-chaos-panel').classList.contains('jy-chaos-compact')).toBe(false);
    expect(container.querySelector('.jy-chaos-badge').getAttribute('data-level')).toBe('storm');
    expect(container.querySelector('.jy-chaos-badge').textContent).toContain('风雨欲来 · 动荡度 75');

    const clockItems = container.querySelectorAll('.jy-clock-item');
    expect(clockItems.length).toBe(3);
    expect(container.textContent).not.toContain('已散风波');
    expect(container.textContent).not.toContain('英雄帖至');
    expect(clockItems[0].querySelector('.jy-clock-title').textContent).toBe('六扇门封街');
    expect(clockItems[0].querySelector('.jy-clock-cat').textContent).toBe('威胁');
    expect(clockItems[0].querySelectorAll('.jy-clock-dot').length).toBe(4);
    expect(clockItems[0].querySelectorAll('.jy-clock-dot.filled').length).toBe(3);
    expect(clockItems[0].querySelector('.jy-clock-count').textContent).toBe('3/4');
    expect(clockItems[0].querySelector('.jy-clock-consequence').textContent).toBe('城门盘查趋严');
  });

  it('sorts active NPCs first, expands active by default, collapses inactive by default, and toggles individually', () => {
    const npcs = {
      'npc-inactive-1': {
        name: '沈掌柜',
        disposition: 'friendly',
        location: '悦来客栈',
        stanceIntent: '暗中照应江湖客',
        description: '笑眯眯的客栈东家。',
        innerThought: '今夜风声太紧。',
        shortTermGoal: '打发走官差',
        longTermGoal: '保住祖传客栈',
        status: { 交情: 30 }
      },
      'npc-active-1': {
        name: '白衣剑客',
        disposition: 'wary',
        location: '客栈二楼',
        stanceIntent: '静观其变',
        description: '腰悬长剑，神色冷峻。',
        innerThought: '此人步法似出名门。',
        shortTermGoal: '探明来者底细',
        longTermGoal: '追查失窃剑谱',
        status: { 警惕: 60 }
      },
      'npc-temp-inactive': {
        name: '青衫书生',
        isDynamic: true,
        disposition: 'neutral',
        location: '街角茶摊',
        stanceIntent: '旁听风声'
      },
      'npc-active-2': {
        name: '铁面捕头',
        disposition: 'hostile',
        location: '客栈大堂',
        stanceIntent: '伺机拿人'
      }
    };

    const { container } = render(
      <WorldSituationPanel npcs={npcs} activeNpcs={['npc-active-1', 'npc-active-2']} />
    );

    const cards = Array.from(container.querySelectorAll('.npc-card'));
    expect(cards.map((card) => card.querySelector('.npc-name').textContent)).toEqual([
      '白衣剑客',
      '铁面捕头',
      '沈掌柜',
      '青衫书生'
    ]);

    // Active NPCs expanded by default
    expect(cards[0].classList.contains('npc-card-active')).toBe(true);
    expect(cards[0].classList.contains('npc-card-collapsed')).toBe(false);
    expect(cards[0].querySelector('.npc-collapse-toggle').getAttribute('aria-expanded')).toBe('true');
    expect(cards[0].querySelector('.npc-chevron').textContent).toBe('▾');
    expect(cards[0].querySelector('.npc-badge-active').textContent.trim()).toBe('🟢 在场');
    expect(cards[0].querySelector('.npc-location-compact')).toBeNull();
    expect(cards[0].querySelector('.npc-stance-intent').textContent).toBe('盘算：静观其变');
    expect(cards[0].querySelector('.npc-location-row').textContent).toContain('客栈二楼');
    expect(cards[0].querySelector('.npc-desc').textContent).toBe('腰悬长剑，神色冷峻。');
    expect(cards[0].querySelector('.npc-os-box').textContent).toContain('此人步法似出名门。');
    expect(cards[0].querySelector('.npc-goals-box').textContent).toContain('探明来者底细');
    expect(cards[0].querySelector('.npc-status-grid').textContent).toContain('警惕: 60');

    // Inactive NPCs collapsed by default
    expect(cards[2].classList.contains('npc-card-active')).toBe(false);
    expect(cards[2].classList.contains('npc-card-collapsed')).toBe(true);
    expect(cards[2].querySelector('.npc-collapse-toggle').getAttribute('aria-expanded')).toBe('false');
    expect(cards[2].querySelector('.npc-chevron').textContent).toBe('▸');
    expect(cards[2].querySelector('.npc-disposition-tag').textContent).toBe('友善');
    expect(cards[2].querySelector('.npc-location-compact').textContent).toBe('悦来客栈');
    expect(cards[2].querySelector('.npc-stance-intent')).toBeNull();
    expect(cards[2].querySelector('.npc-location-row')).toBeNull();

    // Dynamic temp badge hidden while collapsed, shown once expanded
    expect(cards[3].textContent).not.toContain('萍水相逢');
    fireEvent.click(cards[3].querySelector('.npc-collapse-toggle'));
    expect(cards[3].classList.contains('npc-card-collapsed')).toBe(false);
    expect(cards[3].querySelector('.npc-collapse-toggle').getAttribute('aria-expanded')).toBe('true');
    expect(cards[3].textContent).toContain('萍水相逢');
    expect(cards[3].querySelector('.npc-stance-intent').textContent).toBe('盘算：旁听风声');

    // Expand inactive NPC-1 and collapse active NPC-1 individually
    fireEvent.click(cards[2].querySelector('.npc-collapse-toggle'));
    expect(cards[2].classList.contains('npc-card-collapsed')).toBe(false);
    expect(cards[2].querySelector('.npc-stance-intent').textContent).toBe('盘算：暗中照应江湖客');
    expect(cards[2].querySelector('.npc-location-compact')).toBeNull();

    fireEvent.click(cards[0].querySelector('.npc-collapse-toggle'));
    expect(cards[0].classList.contains('npc-card-collapsed')).toBe(true);
    expect(cards[0].querySelector('.npc-collapse-toggle').getAttribute('aria-expanded')).toBe('false');
    expect(cards[0].querySelector('.npc-stance-intent')).toBeNull();
    expect(cards[0].querySelector('.npc-location-compact').textContent).toBe('客栈二楼');
  });

  it('resets manual expand/collapse overrides when storyKey changes', () => {
    const npcs = {
      'npc-a': {
        name: '风清扬',
        disposition: 'friendly',
        location: '思过崖',
        stanceIntent: '指点剑意'
      },
      'npc-b': {
        name: '余沧海',
        disposition: 'hostile',
        location: '青城山',
        stanceIntent: '图谋辟邪剑谱'
      }
    };

    const { container, rerender } = render(
      <WorldSituationPanel npcs={npcs} activeNpcs={['npc-a']} storyKey="story-1" />
    );

    const getToggle = (idx) => container.querySelectorAll('.npc-collapse-toggle')[idx];
    const getCard = (idx) => container.querySelectorAll('.npc-card')[idx];

    // Manually collapse active npc-a and expand inactive npc-b
    fireEvent.click(getToggle(0));
    fireEvent.click(getToggle(1));
    expect(getCard(0).classList.contains('npc-card-collapsed')).toBe(true);
    expect(getCard(1).classList.contains('npc-card-collapsed')).toBe(false);

    // Same storyKey keeps overrides
    rerender(<WorldSituationPanel npcs={npcs} activeNpcs={['npc-a']} storyKey="story-1" />);
    expect(getCard(0).classList.contains('npc-card-collapsed')).toBe(true);
    expect(getCard(1).classList.contains('npc-card-collapsed')).toBe(false);

    // Changing storyKey resets overrides back to default (active expanded, inactive collapsed)
    rerender(<WorldSituationPanel npcs={npcs} activeNpcs={['npc-a']} storyKey="story-2" />);
    expect(getCard(0).classList.contains('npc-card-collapsed')).toBe(false);
    expect(getToggle(0).getAttribute('aria-expanded')).toBe('true');
    expect(getCard(1).classList.contains('npc-card-collapsed')).toBe(true);
    expect(getToggle(1).getAttribute('aria-expanded')).toBe('false');
  });

  it('renders NPC tier, sectId (when not none), quirk, and promote-to-codex button for dynamic NPCs', () => {
    const onPromoteCodex = vi.fn();
    const npcs = {
      dyn_ferryman: {
        name: '渡口老船夫',
        tier: 'adept',
        sectId: '漕帮',
        quirk: '嗜酒如命，逢人必问旧闻',
        disposition: 'neutral'
      },
      'npc-grandmaster': {
        name: '无崖子',
        tier: 'grandmaster',
        sectId: 'none',
        quirk: '深不可测',
        disposition: 'friendly'
      },
      'npc-dyn-flag': {
        name: '黑衣刀客',
        isDynamic: true,
        tier: 'master',
        disposition: 'wary'
      }
    };

    const { container, rerender } = render(
      <WorldSituationPanel
        npcs={npcs}
        activeNpcs={['dyn_ferryman', 'npc-grandmaster', 'npc-dyn-flag']}
        onPromoteCodex={onPromoteCodex}
        promotedCodexIds={['codex_npc-dyn-flag']}
      />
    );

    expect(screen.getByText('好手')).toBeDefined();
    expect(screen.getByText('宗师')).toBeDefined();
    expect(screen.getByText('名宿')).toBeDefined();
    expect(screen.getByText('漕帮')).toBeDefined();
    expect(screen.queryByText('none')).toBeNull();
    expect(container.textContent).toContain('嗜酒如命，逢人必问旧闻');
    expect(container.textContent).toContain('深不可测');

    // Dynamic NPC promote callback
    fireEvent.click(screen.getByRole('button', { name: '将「渡口老船夫」收录入志' }));
    expect(onPromoteCodex).toHaveBeenCalledWith('npcs', expect.objectContaining({
      id: 'dyn_ferryman',
      name: '渡口老船夫',
      tier: 'adept',
      sectId: '漕帮'
    }));

    // Already promoted dynamic NPC is disabled
    const promotedBtn = screen.getByRole('button', { name: '「黑衣刀客」已入志' });
    expect(promotedBtn.disabled).toBe(true);

    // Non-dynamic NPC has no promote button
    expect(screen.queryByRole('button', { name: /无崖子.*入志/ })).toBeNull();

    // Also verifies mortal & novice tier labels
    rerender(
      <WorldSituationPanel
        npcs={{
          a: { name: '村童', tier: 'mortal' },
          b: { name: '外门弟子', tier: 'novice' }
        }}
      />
    );
    expect(screen.getByText('凡夫')).toBeDefined();
    expect(screen.getByText('初窥')).toBeDefined();
  });

  it('renders xianxia chaos labels, Daoist roster, sect labels, and realm tier badges without affecting wuxia', () => {
    const onPromoteCodex = vi.fn();
    const xianxiaNpcs = {
      npc_tian: { name: '田老四', tier: 'mortal', sectId: 'none', disposition: 'neutral' },
      npc_chen: { name: '陈青石', tier: 'novice', sectId: 'sanxiumeng', disposition: 'friendly' },
      dyn_zhao: { name: '赵严', isDynamic: true, tier: 'adept', sectId: 'qingshuanggu', disposition: 'wary' },
      npc_yan: { name: '严烈', tier: 'master', sectId: 'chiyanmen', disposition: 'neutral' },
      npc_cangming: { name: '沧溟大管事', tier: 'grandmaster', sectId: 'cangming', disposition: 'friendly' }
    };

    const { container, rerender } = render(
      <WorldSituationPanel
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        chaosLevel={55}
        npcs={xianxiaNpcs}
        activeNpcs={['npc_tian', 'npc_chen', 'dyn_zhao', 'npc_yan', 'npc_cangming']}
        onPromoteCodex={onPromoteCodex}
      />
    );

    expect(screen.getByText('沧溟暗流')).toBeDefined();
    expect(container.querySelector('.jy-chaos-badge').textContent).toContain('暗潮涌动 · 沧溟动荡 55');
    expect(screen.getByText('道友名录')).toBeDefined();
    expect(screen.getByText('凡人')).toBeDefined();
    expect(screen.getByText('炼气')).toBeDefined();
    expect(screen.getByText('筑基')).toBeDefined();
    expect(screen.getByText('结丹')).toBeDefined();
    expect(screen.getByText('元婴')).toBeDefined();
    expect(screen.getByText('散修盟')).toBeDefined();
    expect(screen.getByText('青霜谷')).toBeDefined();
    expect(screen.getByText('赤焰门')).toBeDefined();
    expect(screen.getByText('沧溟拍卖行')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: '将「赵严」收录入志' }));
    expect(onPromoteCodex).toHaveBeenCalledWith('npcs', expect.objectContaining({ id: 'dyn_zhao', name: '赵严' }));

    // Also recognizes gameState.storyId and empty NPC xianxia copy
    rerender(
      <WorldSituationPanel
        gameState={{ storyId: 'fanren_xiuxian' }}
        npcs={{}}
      />
    );
    expect(screen.getByText('此地尚无结交之道友')).toBeDefined();
    expect(screen.getByText('沧溟暗流')).toBeDefined();

    // Wuxia mode preserves original labels
    rerender(
      <WorldSituationPanel
        storyKey="jiuyin_mortal"
        chaosLevel={20}
        npcs={{ w1: { name: '无名散人', tier: 'adept' } }}
      />
    );
    expect(screen.getByText('江湖暗流')).toBeDefined();
    expect(container.querySelector('.jy-chaos-badge').textContent).toContain('风平浪静 · 动荡度 20');
    expect(screen.getByText('江湖名录')).toBeDefined();
    expect(screen.getByText('好手')).toBeDefined();
  });

  it('truncates long NPC rosters past 5 entries, supports expanding all, active-only filter, and search', () => {
    const npcs = {
      n1: { name: '陈青石', tier: 'novice', sectId: 'none', location: '青松坊市·东街' },
      n2: { name: '孙老道', tier: 'novice', sectId: 'sanxiumeng', location: '旧符摊' },
      n3: { name: '周明远', tier: 'adept', sectId: 'baibaoge', location: '百宝阁' },
      n4: { name: '许晚晴', tier: 'novice', sectId: 'baiyaotang', location: '药铺' },
      n5: { name: '马山河', tier: 'novice', sectId: 'chiyanmen', location: '铁铺' },
      n6: { name: '田老四', tier: 'mortal', sectId: 'none', location: '茶楼' },
      n7: { name: '胡三娘', tier: 'adept', sectId: 'sanxiumeng', location: '地下鬼市' }
    };

    const { container } = render(
      <WorldSituationPanel
        storyKey="fanren_xiuxian"
        npcs={npcs}
        activeNpcs={['n1']}
      />
    );

    // Default truncates to 5 entries + expand button for remaining 2
    expect(container.querySelectorAll('.npc-card').length).toBe(5);
    const moreBtn = screen.getByRole('button', { name: /展开其余 2 位道友/ });
    fireEvent.click(moreBtn);
    expect(container.querySelectorAll('.npc-card').length).toBe(7);

    // Active-only tab filters to 1 active NPC
    fireEvent.click(screen.getByRole('tab', { name: '在场 1' }));
    expect(container.querySelectorAll('.npc-card').length).toBe(1);
    expect(container.querySelector('.npc-name').textContent).toBe('陈青石');

    // Back to all + search by sect or name
    fireEvent.click(screen.getByRole('tab', { name: '全部 7' }));
    const searchInput = screen.getByLabelText('筛选名录');
    fireEvent.change(searchInput, { target: { value: '胡三娘' } });
    expect(container.querySelectorAll('.npc-card').length).toBe(1);
    expect(container.querySelector('.npc-name').textContent).toBe('胡三娘');
  });

  it('shows open equipped gears and gates NPC pouch visibility strictly by player comprehension in xianxia', () => {
    const xianxiaNpcs = {
      npc_chen: {
        name: '陈青石',
        tier: 'novice',
        sectId: 'sanxiumeng',
        equipped: {
          weapon: { id: 'w1', name: '青竹飞剑', tier: '上品法器' },
          armor: { id: 'a1', name: '玄铁护心镜', tier: '下品法器' }
        },
        pouch: {
          silver: 36,
          items: [{ id: 'i1', name: '回春丹', qty: 2 }],
          gears: [{ id: 'g1', name: '炎阳符宝', tier: '符宝' }],
          revealed: false,
          looted: false
        }
      },
      npc_empty: {
        name: '寒酸散修',
        tier: 'mortal',
        pouch: {
          silver: 0,
          items: [],
          gears: [],
          revealed: true,
          looted: true
        }
      }
    };

    // 1. 神识 <= 门槛 (novice spiritThreshold = 20): 佩器可见，储物袋隐藏且只显示门槛提示
    const { container, rerender } = render(
      <WorldSituationPanel
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        npcs={xianxiaNpcs}
        activeNpcs={['npc_chen', 'npc_empty']}
        playerComprehension={20}
      />
    );

    const cards = container.querySelectorAll('.npc-card');
    expect(cards[0].textContent).toContain('佩器：');
    expect(screen.getByText('青竹飞剑(上品法器)')).toBeDefined();
    expect(screen.getByText('玄铁护心镜(下品法器)')).toBeDefined();
    expect(cards[0].textContent).toContain('储物袋：神识未及（需神识 > 20 方可窥探）');
    expect(cards[0].textContent).not.toContain('神识洞见·储物袋');
    expect(cards[0].textContent).not.toContain('回春丹');
    expect(cards[0].textContent).not.toContain('炎阳符宝');
    expect(cards[0].textContent).not.toContain('灵石 36');
    // 已搜身/空袋可见「储物袋已空」，且无佩器时不渲染佩器行
    expect(cards[1].textContent).toContain('神识洞见·储物袋');
    expect(cards[1].textContent).toContain('储物袋已空');
    expect(container.querySelectorAll('.npc-equipped-row').length).toBe(1);

    // 2. 神识 > 门槛（通过 gameState.playerAttributes.comprehension 兜底读取）
    rerender(
      <WorldSituationPanel
        story={{ id: 'fanren_xiuxian', genre: 'xianxia' }}
        gameState={{ storyId: 'fanren_xiuxian', playerAttributes: { comprehension: 21 } }}
        npcs={xianxiaNpcs}
        activeNpcs={['npc_chen']}
      />
    );

    expect(screen.getByText('神识洞见·储物袋')).toBeDefined();
    expect(screen.getByText('灵石 36')).toBeDefined();
    expect(screen.getByText('回春丹×2')).toBeDefined();
    expect(screen.getByText('炎阳符宝(符宝)')).toBeDefined();
    expect(container.textContent).not.toContain('神识未及');

    // 3. 非修仙剧本完全不渲染佩器或储物袋区块
    rerender(
      <WorldSituationPanel
        storyKey="jiuyin_mortal"
        npcs={xianxiaNpcs}
        activeNpcs={['npc_chen']}
        playerComprehension={99}
      />
    );

    expect(container.querySelector('.npc-equipped-row')).toBeNull();
    expect(container.querySelector('.npc-pouch-box')).toBeNull();
    expect(container.querySelector('.npc-pouch-locked')).toBeNull();
    expect(container.textContent).not.toContain('青竹飞剑');
    expect(container.textContent).not.toContain('神识洞见·储物袋');
    expect(container.textContent).not.toContain('回春丹');
  });
});
