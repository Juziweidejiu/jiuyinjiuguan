export const STORAGE_KEY = 'trpg_llm_config';

export const getStoredLLMConfig = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        apiKey: parsed.apiKey || '',
        baseUrl: parsed.baseUrl || 'https://openrouter.ai/api/v1',
        modelName: parsed.modelName || 'google/gemini-2.5-flash',
        trackerConfig: parsed.trackerConfig || { apiKey: '', baseUrl: '', modelName: '' }
      };
    }
  } catch (err) {
    console.error('Failed to parse trpg_llm_config from localStorage:', err);
  }
  return {
    apiKey: '',
    baseUrl: 'https://openrouter.ai/api/v1',
    modelName: 'google/gemini-2.5-flash',
    trackerConfig: { apiKey: '', baseUrl: '', modelName: '' }
  };
};

export const saveLLMConfig = (config) => {
  const data = {
    apiKey: config.apiKey || '',
    baseUrl: config.baseUrl || '',
    modelName: config.modelName || '',
    trackerConfig: config.trackerConfig || { apiKey: '', baseUrl: '', modelName: '' }
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  return data;
};
