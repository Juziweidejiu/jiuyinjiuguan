export const STORAGE_KEY = 'trpg_llm_config';
const UI_THEME_KEY = 'trpg_ui_theme';

export const getStoredUiTheme = () => {
  try {
    const val = localStorage.getItem(UI_THEME_KEY);
    if (val === 'gujuan' || val === 'xuantan') return val;
  } catch {}
  return 'gujuan';
};

export const applyUiTheme = (theme = 'gujuan') => {
  const safeTheme = theme === 'xuantan' ? 'xuantan' : 'gujuan';
  try {
    localStorage.setItem(UI_THEME_KEY, safeTheme);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', safeTheme);
      const tc = document.querySelector('meta[name="theme-color"]');
      if (tc) tc.setAttribute('content', safeTheme === 'xuantan' ? '#0b0a09' : '#b8aa8e');
    }
  } catch {}
  return safeTheme;
};

export const Z_IMAGE_TURBO_WORKFLOW = {
  "28": {
    "class_type": "UnetLoaderGGUF",
    "inputs": { "unet_name": "z-image-turbo-Q5_K_M.gguf" }
  },
  "30": {
    "class_type": "CLIPLoader",
    "inputs": { "clip_name": "qwen_3_4b_fp8_mixed.safetensors", "type": "lumina2", "device": "default" }
  },
  "29": {
    "class_type": "VAELoader",
    "inputs": { "vae_name": "ae.safetensors" }
  },
  "11": {
    "class_type": "ModelSamplingAuraFlow",
    "inputs": { "model": ["28", 0], "shift": 3.0 }
  },
  "27": {
    "class_type": "CLIPTextEncode",
    "inputs": { "clip": ["30", 0], "text": "中国顶级3D国漫动画风格，虚幻引擎5电影级写实国风CG渲染，大明古风武侠实景" }
  },
  "33": {
    "class_type": "ConditioningZeroOut",
    "inputs": { "conditioning": ["27", 0] }
  },
  "13": {
    "class_type": "EmptySD3LatentImage",
    "inputs": { "width": 1408, "height": 784, "batch_size": 1 }
  },
  "3": {
    "class_type": "KSampler",
    "inputs": {
      "model": ["11", 0],
      "positive": ["27", 0],
      "negative": ["33", 0],
      "latent_image": ["13", 0],
      "seed": 123456789,
      "steps": 9,
      "cfg": 1.0,
      "sampler_name": "res_multistep",
      "scheduler": "simple",
      "denoise": 1.0
    }
  },
  "8": {
    "class_type": "VAEDecode",
    "inputs": { "samples": ["3", 0], "vae": ["29", 0] }
  },
  "9": {
    "class_type": "SaveImage",
    "inputs": { "images": ["8", 0], "filename_prefix": "JIUYIN_Scene" }
  }
};

export const HIGH_QUALITY_ILLUSTRIOUS_WORKFLOW = {
  "1": {
    "class_type": "CheckpointLoaderSimple",
    "inputs": { "ckpt_name": "waiIllustriousSDXL_v170.safetensors" }
  },
  "2": {
    "class_type": "CLIPSetLastLayer",
    "inputs": { "clip": ["1", 1], "stop_at_clip_layer": -2 }
  },
  "3": {
    "class_type": "CLIPTextEncode",
    "inputs": { "clip": ["2", 0], "text": "masterpiece, best quality, absurdres" }
  },
  "4": {
    "class_type": "CLIPTextEncode",
    "inputs": { "clip": ["2", 0], "text": "bad quality, worst quality" }
  },
  "5": {
    "class_type": "EmptyLatentImage",
    "inputs": { "width": 1152, "height": 768, "batch_size": 1 }
  },
  "6": {
    "class_type": "KSampler",
    "inputs": {
      "model": ["1", 0],
      "positive": ["3", 0],
      "negative": ["4", 0],
      "latent_image": ["5", 0],
      "seed": 123456789,
      "steps": 28,
      "cfg": 5.5,
      "sampler_name": "euler_ancestral",
      "scheduler": "karras",
      "denoise": 1.0
    }
  },
  "7": {
    "class_type": "VAEDecode",
    "inputs": { "samples": ["6", 0], "vae": ["1", 2] }
  },
  "8": {
    "class_type": "UpscaleModelLoader",
    "inputs": { "model_name": "4x-UltraSharp.pth" }
  },
  "9": {
    "class_type": "ImageUpscaleWithModel",
    "inputs": { "upscale_model": ["8", 0], "image": ["7", 0] }
  },
  "10": {
    "class_type": "ImageScale",
    "inputs": {
      "image": ["9", 0],
      "upscale_method": "lanczos",
      "width": 1728,
      "height": 1152,
      "crop": "disabled"
    }
  },
  "11": {
    "class_type": "VAEEncode",
    "inputs": { "pixels": ["10", 0], "vae": ["1", 2] }
  },
  "12": {
    "class_type": "KSampler",
    "inputs": {
      "model": ["1", 0],
      "positive": ["3", 0],
      "negative": ["4", 0],
      "latent_image": ["11", 0],
      "seed": 123456790,
      "steps": 14,
      "cfg": 5.0,
      "sampler_name": "euler_ancestral",
      "scheduler": "karras",
      "denoise": 0.42
    }
  },
  "13": {
    "class_type": "VAEDecode",
    "inputs": { "samples": ["12", 0], "vae": ["1", 2] }
  },
  "14": {
    "class_type": "SaveImage",
    "inputs": { "images": ["13", 0], "filename_prefix": "TRPG_Scene_HD" }
  }
};

export const DEFAULT_COMFY_CONFIG = {
  url: 'http://127.0.0.1:8188',
  checkpoint: 'waiIllustriousSDXL_v170.safetensors',
  width: 1408,
  height: 784,
  steps: 9,
  cfg: 1.0,
  sampler_name: 'res_multistep',
  scheduler: 'simple',
  stylePrefix: '',
  negativePrompt: 'floating island, glowing magic circle, western architecture, roman columns, japanese shrine, torii, kimono, katana, modern building, blurry, lowres, watermark, text, logo',
  autoGenerate: false,
  workflowMode: 'custom', // 'standard' | 'custom'
  customWorkflowJson: JSON.stringify(Z_IMAGE_TURBO_WORKFLOW, null, 2),
  positiveNodeId: '27',
  negativeNodeId: ''
};

export const TTS_PROVIDER_DEFAULTS = {
  openai: { label: 'OpenAI 兼容 (Kokoro / CosyVoice)', defaultUrl: 'http://127.0.0.1:8880', defaultModel: 'kokoro', defaultFormat: 'wav' },
  'gpt-sovits': { label: 'GPT-SoVITS v2 (/tts)', defaultUrl: 'http://127.0.0.1:9880', defaultModel: '', defaultFormat: 'wav' },
  'fish-speech': { label: 'Fish-Speech (/v1/tts)', defaultUrl: 'http://127.0.0.1:8080', defaultModel: '', defaultFormat: 'mp3' }
};

export const DEFAULT_TTS_CONFIG = {
  enabled: false, autoPlay: true, provider: 'openai', url: 'http://127.0.0.1:8880',
  directMode: 'auto', apiKey: '', model: 'kokoro', voiceMode: 'single', narratorVoice: 'zf_xiaoxiao',
  dialogueVoice: '', gptSovitsPromptText: '', gptSovitsDialoguePromptText: '',
  gptSovitsPromptLang: 'zh', speed: 1.0, format: 'wav', timeoutMs: 20000
};

const TTS_STR_KEYS = ['url', 'apiKey', 'model', 'narratorVoice', 'dialogueVoice', 'gptSovitsPromptText', 'gptSovitsDialoguePromptText', 'gptSovitsPromptLang'];
const clampNum = (v, min, max, fb) => (v !== '' && v != null && Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : fb);

export const normalizeTtsConfig = (raw) => {
  const s = raw && typeof raw === 'object' ? raw : {};
  const provider = ['openai', 'gpt-sovits', 'fish-speech'].includes(s.provider) ? s.provider : DEFAULT_TTS_CONFIG.provider;
  const out = { ...DEFAULT_TTS_CONFIG, provider };
  for (const k of TTS_STR_KEYS) if (typeof s[k] === 'string') out[k] = s[k];
  out.enabled = Boolean(s.enabled ?? DEFAULT_TTS_CONFIG.enabled);
  out.autoPlay = Boolean(s.autoPlay ?? DEFAULT_TTS_CONFIG.autoPlay);
  out.directMode = ['auto', 'proxy', 'direct'].includes(s.directMode) ? s.directMode : DEFAULT_TTS_CONFIG.directMode;
  out.voiceMode = s.voiceMode === 'dual' ? 'dual' : 'single';
  out.format = ['mp3', 'wav', 'opus'].includes(s.format) ? s.format : 'wav';
  out.speed = clampNum(s.speed, 0.7, 1.5, DEFAULT_TTS_CONFIG.speed);
  out.timeoutMs = Math.round(clampNum(s.timeoutMs, 3000, 45000, 20000));
  return out;
};

export const getStoredLLMConfig = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const apiKey = parsed.apiKey || '';
      const isGoogleKey = apiKey.startsWith('AQ.') || apiKey.startsWith('AIza');
      let baseUrl = parsed.baseUrl || 'https://generativelanguage.googleapis.com/v1beta/openai';
      let modelName = parsed.modelName || 'gemini-3.8-flash';
      let migrated = false;

      if (isGoogleKey && baseUrl.includes('openrouter.ai')) {
        baseUrl = 'https://generativelanguage.googleapis.com/v1beta/openai';
        if (modelName === 'google/gemini-2.5-flash') {
          modelName = 'gemini-3.8-flash';
        } else if (modelName.startsWith('google/')) {
          modelName = modelName.slice('google/'.length);
        }
        migrated = true;
      }

      let comfyConfig = { ...DEFAULT_COMFY_CONFIG, ...(parsed.comfyConfig || {}) };
      if (
        !parsed.comfyConfig ||
        parsed.comfyConfig.checkpoint === 'sd_xl_base_1.0.safetensors' ||
        (parsed.comfyConfig.positiveNodeId === '3' && parsed.comfyConfig.customWorkflowJson?.includes('TRPG_Scene_HD'))
      ) {
        comfyConfig = { ...DEFAULT_COMFY_CONFIG, url: parsed.comfyConfig?.url || DEFAULT_COMFY_CONFIG.url };
        migrated = true;
      }

      const validFonts = ['sans', 'serif', 'kai'];
      const result = {
        apiKey,
        baseUrl,
        modelName,
        compressThreshold: Math.max(10, Number(parsed.compressThreshold) || 12),
        chatFontSize: Math.min(28, Math.max(12, Number(parsed.chatFontSize) || 17)),
        chatLineHeight: Math.min(2.4, Math.max(1.3, Number(parsed.chatLineHeight) || 1.85)),
        chatFontFamily: validFonts.includes(parsed.chatFontFamily) ? parsed.chatFontFamily : 'sans',
        trackerConfig: parsed.trackerConfig || { apiKey: '', baseUrl: '', modelName: 'gemini-3.5-flash-lite' },
        comfyConfig,
        ttsConfig: normalizeTtsConfig(parsed.ttsConfig)
      };
      if (migrated) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
      }
      return result;
    }
  } catch (err) {
    console.error('Failed to parse trpg_llm_config from localStorage:', err);
  }
  return {
    apiKey: '',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    modelName: 'gemini-3.8-flash',
    compressThreshold: 12,
    chatFontSize: 17,
    chatLineHeight: 1.85,
    chatFontFamily: 'sans',
    trackerConfig: { apiKey: '', baseUrl: '', modelName: 'gemini-3.5-flash-lite' },
    comfyConfig: DEFAULT_COMFY_CONFIG,
    ttsConfig: { ...DEFAULT_TTS_CONFIG }
  };
};

export const saveLLMConfig = (config) => {
  const validFonts = ['sans', 'serif', 'kai'];
  const data = {
    apiKey: config.apiKey || '',
    baseUrl: config.baseUrl || '',
    modelName: config.modelName || '',
    compressThreshold: Math.max(10, Number(config.compressThreshold) || 12),
    chatFontSize: Math.min(28, Math.max(12, Number(config.chatFontSize) || 17)),
    chatLineHeight: Math.min(2.4, Math.max(1.3, Number(config.chatLineHeight) || 1.85)),
    chatFontFamily: validFonts.includes(config.chatFontFamily) ? config.chatFontFamily : 'sans',
    trackerConfig: config.trackerConfig || { apiKey: '', baseUrl: '', modelName: '' },
    comfyConfig: { ...DEFAULT_COMFY_CONFIG, ...(config.comfyConfig || {}) },
    ttsConfig: normalizeTtsConfig(config.ttsConfig)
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
        // If local has no apiKey and server has config, merge full server config
        if (!local.apiKey && config.apiKey) {
          const merged = { ...local, ...config, ttsConfig: normalizeTtsConfig(config.ttsConfig ?? local.ttsConfig) };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          return merged;
        }
        // Sync updated remote/tunnel ComfyUI and TTS URLs without overwriting each other
        let merged = local;
        let synced = false;
        const serverComfyUrl = config.comfyConfig?.url;
        const localComfyUrl = local.comfyConfig?.url || '';
        const localIsPlaceholderOrTunnel =
          !localComfyUrl ||
          localComfyUrl === 'http://127.0.0.1:8188' ||
          localComfyUrl.includes('.trycloudflare.com');
        const serverHasTurboUpgrade =
          config.comfyConfig?.positiveNodeId === '27' && local.comfyConfig?.positiveNodeId !== '27';
        if (
          serverComfyUrl &&
          ((serverComfyUrl !== localComfyUrl &&
            (serverComfyUrl.startsWith('https://') || localComfyUrl.includes('.trycloudflare.com')) &&
            localIsPlaceholderOrTunnel) ||
            serverHasTurboUpgrade)
        ) {
          merged = {
            ...merged,
            comfyConfig: { ...merged.comfyConfig, ...config.comfyConfig, url: serverComfyUrl }
          };
          synced = true;
        }
        const sTtsUrl = config.ttsConfig?.url, lTtsUrl = local.ttsConfig?.url || '';
        if (sTtsUrl && sTtsUrl !== lTtsUrl && sTtsUrl.startsWith('https://') && (!lTtsUrl || lTtsUrl.includes('127.0.0.1') || lTtsUrl.includes('.trycloudflare.com'))) {
          merged = { ...merged, ttsConfig: { ...merged.ttsConfig, url: sTtsUrl } };
          synced = true;
        }
        if (synced) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          return merged;
        }
      }
    }
  } catch {}
  return local;
};

