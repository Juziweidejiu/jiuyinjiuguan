export const STORAGE_KEY = 'trpg_llm_config';

export const getStoredLLMConfig = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        apiKey: parsed.apiKey || '',
        baseUrl: parsed.baseUrl || '',
        modelName: parsed.modelName || '',
      };
    }
  } catch (err) {
    console.error('Failed to parse trpg_llm_config from localStorage:', err);
  }
  return {
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    modelName: 'gpt-4o',
  };
};

export const saveLLMConfig = (config) => {
  const data = {
    apiKey: config.apiKey || '',
    baseUrl: config.baseUrl || '',
    modelName: config.modelName || '',
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  return data;
};
