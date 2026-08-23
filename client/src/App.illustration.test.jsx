/* @vitest-environment jsdom */

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' }
});

describe('scene illustration generation', () => {
  beforeEach(() => {
    localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('alert', vi.fn());
    vi.stubGlobal('fetch', vi.fn(async (input) => {
      const url = String(input);

      if (url === '/api/stories') {
        return jsonResponse([{ id: 'test-story', title: 'Test Story' }]);
      }
      if (url === '/api/game/init') {
        return jsonResponse({
          title: 'Test Story',
          globalAttributes: [],
          gameState: {
            storyId: 'test-story',
            history: [{ role: 'system', content: 'A storm gathers over the ruins.' }]
          }
        });
      }
      if (url === '/api/comfyui/prompt') {
        return jsonResponse({
          success: true,
          promptId: 'prompt-1',
          positivePrompt: 'cinematic storm over ancient ruins'
        });
      }
      if (url.startsWith('/api/comfyui/progress/prompt-1')) {
        return jsonResponse({
          completed: true,
          success: true,
          viewUrl: '/api/comfyui/view?filename=scene.png'
        });
      }

      throw new Error(`Unexpected request: ${url}`);
    }));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('starts drawing when clicked and renders the completed illustration', async () => {
    render(<App />);

    const drawButton = await screen.findByRole('button', { name: '🎨 绘制本幕插图' });
    fireEvent.click(drawButton);

    expect(await screen.findByText(/ComfyUI 正在进行扩散采样绘制/)).toBeTruthy();

    const illustration = await screen.findByRole(
      'img',
      { name: '场景插画' },
      { timeout: 4000 }
    );
    expect(illustration.getAttribute('src')).toBe('/api/comfyui/view?filename=scene.png');

    const saved = JSON.parse(localStorage.getItem('trpg_save_test-story'));
    expect(saved.gameState.history[0]).toMatchObject({
      imageUrl: '/api/comfyui/view?filename=scene.png',
      imagePrompt: 'cinematic storm over ancient ruins'
    });
  });
});
