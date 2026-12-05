/* @vitest-environment jsdom */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusPanel } from './StatusPanel';
import { sanitizeTrackerState } from '../utils/gameState';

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
    render(
      <StatusPanel
        playerAttributes={{ hp: 180, neili: 25 }}
        playerAttributeMax={{ hp: 250, neili: 300 }}
        globalAttributes={globalAttributes}
        npcs={{}}
      />
    );

    expect(screen.getByText('180 / 250')).toBeDefined();
    expect(screen.getByText('25 / 300')).toBeDefined();
    expect(screen.getAllByText(/极境 5000/).length).toBe(2);
    expect(screen.getAllByText(/随境界 \/ 内功提升上限/).length).toBe(2);
  });
});
