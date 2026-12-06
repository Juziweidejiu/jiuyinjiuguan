import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanNarrativeForTts, segmentNarrativeToVoiceChunks } from './ttsSegmenter.js';
import {
  STORAGE_KEY, TTS_PROVIDER_DEFAULTS, DEFAULT_TTS_CONFIG,
  normalizeTtsConfig, getStoredLLMConfig, saveLLMConfig, fetchAndSyncConfig
} from './storage.js';

describe('cleanNarrativeForTts', () => {
  it('剥离 Markdown、分割线、列表前缀与常见装饰图标并压缩空行', () => {
    const raw = [
      '# 第一章 暗巷',
      '> 👉 **黑衣人**缓缓走出，目光*冷冽*。',
      '---',
      '***',
      '- ⚡ 查看`腰间玉佩`',
      '* 🔹 试探来意',
      '1. ✦ 原地戒备   ',
      '',
      '',
      '夜风呼啸。'
    ].join('\n');

    expect(cleanNarrativeForTts(raw)).toBe(
      '第一章 暗巷\n黑衣人缓缓走出，目光冷冽。\n查看腰间玉佩\n试探来意\n原地戒备\n夜风呼啸。'
    );
  });

  it('空值或非字符串输入安全返回空串', () => {
    expect(cleanNarrativeForTts('')).toBe('');
    expect(cleanNarrativeForTts(null)).toBe('');
    expect(cleanNarrativeForTts(undefined)).toBe('');
  });
});

describe('segmentNarrativeToVoiceChunks', () => {
  it('混合切分 “”/「」/『』 并剥除首尾引号且保持先后顺序', () => {
    const text = '她冷笑一声，“别装了。”转头又对掌柜说：「上茶。」掌柜低声回：『客官稍候。』';
    expect(segmentNarrativeToVoiceChunks(text, { minMergeLength: 2 })).toEqual([
      { index: 0, role: 'narrator', text: '她冷笑一声，' },
      { index: 1, role: 'dialogue', text: '别装了。' },
      { index: 2, role: 'narrator', text: '转头又对掌柜说：' },
      { index: 3, role: 'dialogue', text: '上茶。' },
      { index: 4, role: 'narrator', text: '掌柜低声回：' },
      { index: 5, role: 'dialogue', text: '客官稍候。' }
    ]);
  });

  it('2字对白绝不与前后旁白串音合并', () => {
    const text = '黑衣人一步步逼近。“住手！”少年拔剑相向。';
    expect(segmentNarrativeToVoiceChunks(text)).toEqual([
      { index: 0, role: 'narrator', text: '黑衣人一步步逼近。' },
      { index: 1, role: 'dialogue', text: '住手！' },
      { index: 2, role: 'narrator', text: '少年拔剑相向。' }
    ]);
  });

  it('同角色短句相邻合并且受 maxChunkLength 限制', () => {
    const chunks = segmentNarrativeToVoiceChunks('风起。\n雨落。\n远处传来低沉的鼓声。', { minMergeLength: 8, maxChunkLength: 160 });
    expect(chunks).toEqual([{ index: 0, role: 'narrator', text: '风起。雨落。远处传来低沉的鼓声。' }]);

    const limited = segmentNarrativeToVoiceChunks('短句一。\n短句二。', { minMergeLength: 8, maxChunkLength: 6 });
    expect(limited).toEqual([
      { index: 0, role: 'narrator', text: '短句一。' },
      { index: 1, role: 'narrator', text: '短句二。' }
    ]);
  });

  it('超长段落按句末标点拆分，无标点单句兜底切分不死循环', () => {
    const longText = '第一句很长很长。第二句也很长很长！第三句接着往下走？第四句收尾；';
    const chunks = segmentNarrativeToVoiceChunks(longText, { minMergeLength: 2, maxChunkLength: 20 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.role === 'narrator' && c.text.length <= 20)).toBe(true);
    expect(chunks.map((c) => c.text).join('')).toBe(longText);

    const hardChunks = segmentNarrativeToVoiceChunks('甲'.repeat(45), { minMergeLength: 2, maxChunkLength: 20 });
    expect(hardChunks.map((c) => c.text.length)).toEqual([20, 20, 5]);
  });

  it('纯标点与空引号输入返回空数组', () => {
    expect(segmentNarrativeToVoiceChunks('“” ，。…… —— ！ ？ ---')).toEqual([]);
    expect(segmentNarrativeToVoiceChunks('“” ，。…… —— ！ ？ ---', { singleVoice: true })).toEqual([]);
    expect(segmentNarrativeToVoiceChunks('   \n\n  ')).toEqual([]);
  });

  it('双声线模式合并非引号旁白块内多行避免换行顿挫，且不与对白串音', () => {
    const text = [
      '夜幕低垂',
      '山风掠过荒庙檐角。',
      '庙门外响起沉重的脚步声。',
      '“谁！”',
      '灰衣人缓缓收刀',
      '转身望向石阶。'
    ].join('\n');

    expect(segmentNarrativeToVoiceChunks(text)).toEqual([
      { index: 0, role: 'narrator', text: '夜幕低垂，山风掠过荒庙檐角。庙门外响起沉重的脚步声。' },
      { index: 1, role: 'dialogue', text: '谁！' },
      { index: 2, role: 'narrator', text: '灰衣人缓缓收刀，转身望向石阶。' }
    ]);
  });

  it('singleVoice 模式默认启用首句极速短切并保留后续大段合并，超 220 字按句末标点切分', () => {
    const wuxia160 = [
      '残阳如血，古道西风紧，枯树鸦啼。',
      '黑衣剑客按剑而立，冷声道：“阁下跟踪三百里，莫非真以为我不敢出剑？”',
      '青衫老者轻捋长须，笑道：「少侠剑气凌厉，老夫只是惜才。」',
      '话音未落，酒肆二楼忽然传来一声轻笑，有人隔窗传音：『两位再不动手，这壶竹叶青可就要凉透了。』',
      '刹那间落叶骤停，寒意透骨，三人气息在青石街心无声交锋。',
      '暮色渐沉，长街尽头悄然亮起一盏孤灯。'
    ].join('\n');

    const singleChunks = segmentNarrativeToVoiceChunks(wuxia160, { singleVoice: true });
    expect(singleChunks).toHaveLength(2);
    expect(singleChunks[0]).toEqual({
      index: 0,
      role: 'narrator',
      text: '残阳如血，古道西风紧，枯树鸦啼。'
    });
    expect(singleChunks[1].index).toBe(1);
    expect(singleChunks[1].role).toBe('narrator');
    expect(singleChunks[1].text).toContain('“阁下跟踪三百里，莫非真以为我不敢出剑？”');
    expect(singleChunks[1].text).toContain('「少侠剑气凌厉，老夫只是惜才。」');
    expect(singleChunks[1].text).toContain('『两位再不动手，这壶竹叶青可就要凉透了。』');
    expect(singleChunks[1].text.length).toBeLessThanOrEqual(220);

    const noFastChunks = segmentNarrativeToVoiceChunks(wuxia160, {
      singleVoice: true,
      fastFirstChunk: false
    });
    expect(noFastChunks).toHaveLength(1);
    expect(noFastChunks[0].index).toBe(0);
    expect(noFastChunks[0].role).toBe('narrator');
    expect(noFastChunks[0].text).toBe(singleChunks[0].text + singleChunks[1].text);

    const wuxiaLong = `${wuxia160}\n${wuxia160}`;
    const longChunks = segmentNarrativeToVoiceChunks(wuxiaLong, { singleVoice: true });
    expect(longChunks.length).toBeGreaterThan(2);
    expect(longChunks[0]).toEqual({
      index: 0,
      role: 'narrator',
      text: '残阳如血，古道西风紧，枯树鸦啼。'
    });
    expect(longChunks.every((c, idx) => c.index === idx && c.role === 'narrator' && c.text.length <= 220)).toBe(true);
    expect(longChunks.map((c) => c.text).join('')).toBe(noFastChunks[0].text + noFastChunks[0].text);
  });

  it('singleVoice 首句短切边界：<=55字不切、前55字无句末标点不强切、句末闭引号不孤立遗留', () => {
    const short55 = '一二三四五六七八九十。十一十二十三十四十五十六十七十八十九二十一二三四五六七八九十，现在终于刚好凑够五十五字。';
    expect(short55).toHaveLength(55);
    expect(segmentNarrativeToVoiceChunks(short55, { singleVoice: true })).toEqual([
      { index: 0, role: 'narrator', text: short55 }
    ]);

    const noPunctFirst55 = `${'长夜漫漫古道西风吹过荒村驿站石碑'.repeat(4)}。后面还有一段补充描述文字。`;
    expect(noPunctFirst55.slice(0, 55)).not.toMatch(/[。！？；]/);
    expect(segmentNarrativeToVoiceChunks(noPunctFirst55, { singleVoice: true })).toEqual([
      { index: 0, role: 'narrator', text: noPunctFirst55 }
    ]);

    const quoteAtEnd = '黑衣人冷冷开口：“今夜谁也别想离开这里。”院外随即响起整齐沉重的脚步声，火把瞬间照亮了整座荒废已久的庭院与青石台阶。';
    expect(quoteAtEnd.length).toBeGreaterThan(55);
    const quoteChunks = segmentNarrativeToVoiceChunks(quoteAtEnd, { singleVoice: true });
    expect(quoteChunks).toEqual([
      { index: 0, role: 'narrator', text: '黑衣人冷冷开口：“今夜谁也别想离开这里。”' },
      { index: 1, role: 'narrator', text: '院外随即响起整齐沉重的脚步声，火把瞬间照亮了整座荒废已久的庭院与青石台阶。' }
    ]);
  });
});

describe('storage.js ttsConfig 持久化与归一化', () => {
  let store;
  beforeEach(() => {
    store = {};
    vi.stubGlobal('localStorage', {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
  });

  it('默认常量与 getStoredLLMConfig 空存储回落正确', () => {
    expect(TTS_PROVIDER_DEFAULTS['gpt-sovits'].defaultFormat).toBe('wav');
    expect(getStoredLLMConfig().ttsConfig).toEqual(DEFAULT_TTS_CONFIG);
  });

  it('normalizeTtsConfig 与 saveLLMConfig 正确校验并 clamp 边界值', () => {
    const norm = normalizeTtsConfig({
      enabled: true, autoPlay: false, provider: 'bad', directMode: 'bad',
      speed: 3.2, timeoutMs: 1200, format: 'ogg', narratorVoice: 'custom_narrator'
    });
    expect(norm).toMatchObject({
      enabled: true, autoPlay: false, provider: 'openai', directMode: 'auto',
      speed: 1.5, timeoutMs: 3000, format: 'wav', narratorVoice: 'custom_narrator'
    });

    saveLLMConfig({ apiKey: 'k', ttsConfig: { provider: 'gpt-sovits', format: 'bad', speed: 0.1, timeoutMs: 99999 } });
    const loaded = getStoredLLMConfig();
    expect(loaded.ttsConfig).toMatchObject({ provider: 'gpt-sovits', format: 'wav', speed: 0.7, timeoutMs: 45000 });
    expect(JSON.parse(store[STORAGE_KEY]).ttsConfig.format).toBe('wav');
  });

  it('fetchAndSyncConfig 同时同步 comfyConfig 与 ttsConfig 的 https 地址不互相覆盖', async () => {
    saveLLMConfig({
      apiKey: 'local-key',
      comfyConfig: { url: 'http://127.0.0.1:8188' },
      ttsConfig: { url: 'http://127.0.0.1:8880', narratorVoice: 'my_voice' }
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        config: {
          comfyConfig: { url: 'https://comfy.trycloudflare.com' },
          ttsConfig: { url: 'https://tts.trycloudflare.com' }
        }
      })
    }));

    const synced = await fetchAndSyncConfig();
    expect(synced.comfyConfig.url).toBe('https://comfy.trycloudflare.com');
    expect(synced.ttsConfig.url).toBe('https://tts.trycloudflare.com');
    expect(synced.ttsConfig.narratorVoice).toBe('my_voice');
  });
});
