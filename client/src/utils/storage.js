export const STORAGE_KEY = 'trpg_llm_config';

export const DEFAULT_COMFY_CONFIG = {
  url: 'http://127.0.0.1:8188',
  checkpoint: 'sd_xl_base_1.0.safetensors',
  width: 768,
  height: 768,
  steps: 12,
  cfg: 7.0,
  sampler_name: 'euler',
  scheduler: 'normal',
  stylePrefix: 'masterpiece, high quality, highly detailed, cinematic lighting, ',
  negativePrompt: 'low quality, bad anatomy, blurry, distorted, watermark, text',
  autoGenerate: false,
  workflowMode: 'standard', // 'standard' | 'custom'
  customWorkflowJson: '',
  positiveNodeId: '',
  negativeNodeId: ''
};

export const getStoredLLMConfig = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        apiKey: parsed.apiKey || '',
        baseUrl: parsed.baseUrl || 'https://openrouter.ai/api/v1',
        modelName: parsed.modelName || 'google/gemini-2.5-flash',
        compressThreshold: Math.max(10, Number(parsed.compressThreshold) || 20),
        chatFontSize: Math.min(28, Math.max(12, Number(parsed.chatFontSize) || 16)),
        chatLineHeight: Math.min(2.4, Math.max(1.3, Number(parsed.chatLineHeight) || 1.7)),
        trackerConfig: parsed.trackerConfig || { apiKey: '', baseUrl: '', modelName: '' },
        comfyConfig: { ...DEFAULT_COMFY_CONFIG, ...(parsed.comfyConfig || {}) }
      };
    }
  } catch (err) {
    console.error('Failed to parse trpg_llm_config from localStorage:', err);
  }
  return {
    apiKey: '',
    baseUrl: 'https://openrouter.ai/api/v1',
    modelName: 'google/gemini-2.5-flash',
    compressThreshold: 20,
    chatFontSize: 16,
    chatLineHeight: 1.7,
    trackerConfig: { apiKey: '', baseUrl: '', modelName: '' },
    comfyConfig: DEFAULT_COMFY_CONFIG
  };
};

export const saveLLMConfig = (config) => {
  const data = {
    apiKey: config.apiKey || '',
    baseUrl: config.baseUrl || '',
    modelName: config.modelName || '',
    compressThreshold: Math.max(10, Number(config.compressThreshold) || 20),
    chatFontSize: Math.min(28, Math.max(12, Number(config.chatFontSize) || 16)),
    chatLineHeight: Math.min(2.4, Math.max(1.3, Number(config.chatLineHeight) || 1.7)),
    trackerConfig: config.trackerConfig || { apiKey: '', baseUrl: '', modelName: '' },
    comfyConfig: { ...DEFAULT_COMFY_CONFIG, ...(config.comfyConfig || {}) }
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

  // Sync to server non-blockingly for LAN multi-device auto-config
  fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config: data })
  }).catch(() => {});

  return data;
};

export const fetchAndSyncConfig = async () => {
  const local = getStoredLLMConfig();
  try {
    const res = await fetch('/api/config');
    if (res.ok) {
      const { config } = await res.json();
      if (config && typeof config === 'object') {
        // If local has no apiKey or server has config, merge server config
        if (!local.apiKey && config.apiKey) {
          const merged = { ...local, ...config };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          return merged;
        }
      }
    }
  } catch {}
  return local;
};

