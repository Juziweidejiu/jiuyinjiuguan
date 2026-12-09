import {
  useOfflineDossierItem as applyOfflineDossierItem,
  absorbOfflineSpiritStone,
  previewStandaloneNeigongRespec,
  respecStandaloneNeigong,
  deployStandaloneAbodeFormation,
  plantStandaloneAbodeHerb,
  harvestStandaloneAbodeHerb,
  promoteOfflineCodexEntry,
  getOfflineCodexOverlay
} from './standaloneEngine';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

const postJson = (url, body) => fetch(url, {
  method: 'POST',
  headers: JSON_HEADERS,
  body: JSON.stringify(body)
});

/**
 * 发送 POST JSON 请求；若后端返回 404 且具备存档上下文，则补传一次云端存档后重试。
 */
export const postWithSaveRetry = async (url, body, saveContext = null) => {
  let res = await postJson(url, body);
  if (res.status === 404 && saveContext?.storyId && saveContext?.gameState) {
    await postJson('/api/game/save', {
      storyId: saveContext.storyId,
      savePayload: {
        storyId: saveContext.storyId,
        storyTitle: saveContext.storyTitle || saveContext.storyId,
        gameState: saveContext.gameState,
        savedAt: new Date().toISOString()
      }
    });
    res = await postJson(url, body);
  }
  return res;
};

export const fetchServerSavesApi = async () => {
  try {
    const res = await fetch('/api/game/saves');
    if (res.ok) {
      const data = await res.json();
      if (data?.saves) return data.saves;
    }
  } catch (err) {
    console.error('Failed to fetch server saves:', err);
  }
  return null;
};

export const syncSaveToServerApi = async (payload) => {
  if (!payload?.storyId) return false;
  try {
    await postJson('/api/game/save', { storyId: payload.storyId, savePayload: payload });
    return true;
  } catch (err) {
    console.error('Sync save to server error:', err);
    return false;
  }
};

export const deleteServerSaveApi = async (storyId) => {
  if (!storyId) return false;
  try {
    await fetch(`/api/game/save/${storyId}`, { method: 'DELETE' });
    return true;
  } catch (err) {
    console.error('Delete save error:', err);
    return false;
  }
};

export const previewNeigongRespecClient = async ({ gameState, targetNeigongId, standaloneMode, saveContext }) => {
  if (!gameState || !targetNeigongId) {
    return { preview: { ok: false, reason: '当前状态不可转修' }, fallbackToStandalone: false };
  }
  const storyId = saveContext?.storyId || gameState.storyId || '';
  const storyDetail = saveContext?.storyDetail || null;
  const runOffline = (fallbackToStandalone) => ({
    preview: previewStandaloneNeigongRespec(storyDetail, gameState, targetNeigongId),
    fallbackToStandalone
  });
  if (standaloneMode) return runOffline(false);
  try {
    const res = await postWithSaveRetry(
      '/api/dossier/respec-neigong',
      { storyId, neigongId: targetNeigongId, preview: true },
      { ...saveContext, storyId, gameState }
    );
    const data = await res.json();
    if (data?.preview) return { preview: data.preview, fallbackToStandalone: false };
    return { preview: { ok: false, reason: data?.error || '无法获取转修预览' }, fallbackToStandalone: false };
  } catch {
    return runOffline(true);
  }
};

export const respecNeigongClient = async ({ gameState, targetNeigongId, standaloneMode, saveContext }) => {
  if (!gameState || !targetNeigongId) {
    return { ok: false, reason: '当前无法执行转修', fallbackToStandalone: false };
  }
  const storyId = saveContext?.storyId || gameState.storyId || '';
  const storyDetail = saveContext?.storyDetail || null;
  const runOffline = (fallbackToStandalone) => {
    const res = respecStandaloneNeigong(storyDetail, gameState, targetNeigongId);
    if (!res.ok) return { ok: false, reason: res.reason || '转修失败', fallbackToStandalone };
    return { ok: true, gameState: res.gameState, preview: res.preview, fallbackToStandalone };
  };
  if (standaloneMode) return runOffline(false);
  try {
    const res = await postWithSaveRetry(
      '/api/dossier/respec-neigong',
      { storyId, neigongId: targetNeigongId, preview: false },
      { ...saveContext, storyId, gameState }
    );
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.gameState) {
      return { ok: false, reason: data?.error || '转修失败', fallbackToStandalone: false };
    }
    return { ok: true, gameState: data.gameState, preview: data.preview, fallbackToStandalone: false };
  } catch {
    return runOffline(true);
  }
};

export const useDossierItemClient = async ({ gameState, itemId, standaloneMode, saveContext }) => {
  if (!gameState || !itemId) {
    return { ok: false, reason: '物品使用失败', fallbackToStandalone: false };
  }
  const storyId = saveContext?.storyId || gameState.storyId || '';
  const runOffline = (fallbackToStandalone) => {
    const res = applyOfflineDossierItem(gameState, itemId);
    if (!res.ok) return { ok: false, reason: res.reason || '物品使用失败', fallbackToStandalone };
    return { ok: true, gameState: res.gameState, itemEvent: res.itemEvent || '已使用行囊物品', fallbackToStandalone };
  };
  if (standaloneMode) return runOffline(false);
  try {
    const res = await postWithSaveRetry(
      '/api/game/use-item',
      { storyId, itemId },
      { ...saveContext, storyId, gameState }
    );
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.gameState) {
      return { ok: false, reason: data?.error || '物品使用失败', fallbackToStandalone: false };
    }
    return { ok: true, gameState: data.gameState, itemEvent: data.itemEvent || '已使用行囊物品', fallbackToStandalone: false };
  } catch {
    return runOffline(true);
  }
};

export const absorbSpiritStoneClient = async ({
  saveId,
  count = 1,
  gameState,
  story = null,
  isOffline = false,
  standaloneMode = false,
  saveContext = null
} = {}) => {
  if (!gameState) {
    return { ok: false, error: '当前状态不可汲取灵石', fallbackToStandalone: false };
  }
  const effectiveSaveId = saveId || saveContext?.storyId || gameState.storyId || '';
  const effectiveStory = story || saveContext?.storyDetail || null;
  const offline = Boolean(isOffline || standaloneMode);
  const runOffline = (fallbackToStandalone) => {
    const res = absorbOfflineSpiritStone(gameState, effectiveStory, count);
    if (!res?.ok) return { ok: false, error: res?.error || '汲取灵石失败', fallbackToStandalone };
    return { ...res, fallbackToStandalone };
  };
  if (offline) return runOffline(false);
  try {
    const res = await postWithSaveRetry(
      '/api/game/absorb-spirit-stone',
      { saveId: effectiveSaveId, count },
      { ...(saveContext || {}), storyId: effectiveSaveId, gameState }
    );
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.gameState) {
      return { ok: false, error: data?.error || '汲取灵石失败', fallbackToStandalone: false };
    }
    return {
      ok: true,
      gameState: data.gameState,
      spentSilver: data.spentSilver,
      gainedLingli: data.gainedLingli,
      nextLingli: data.nextLingli,
      maxLingli: data.maxLingli,
      nextSilver: data.nextSilver,
      itemEvent: data.itemEvent,
      fallbackToStandalone: false
    };
  } catch {
    return runOffline(true);
  }
};

export const fetchCodexOverlayClient = async (storyId, standaloneMode) => {
  if (!storyId) return { overlay: null, fallbackToStandalone: false };
  if (standaloneMode) return { overlay: getOfflineCodexOverlay(storyId), fallbackToStandalone: false };
  try {
    const res = await fetch(`/api/codex/${encodeURIComponent(storyId)}`);
    if (!res.ok) throw new Error('获取收录志失败');
    const data = await res.json();
    return { overlay: data?.overlay || null, fallbackToStandalone: false };
  } catch {
    return { overlay: getOfflineCodexOverlay(storyId), fallbackToStandalone: false };
  }
};

export const promoteCodexClient = async ({ storyId, bucket, entry, standaloneMode }) => {
  if (!storyId || !bucket || !entry) {
    return { ok: false, error: '收录失败', fallbackToStandalone: false };
  }
  const runOffline = (fallbackToStandalone) => {
    const res = promoteOfflineCodexEntry(storyId, bucket, entry);
    if (!res?.ok) return { ok: false, error: res?.error || '收录失败', fallbackToStandalone };
    return { ok: true, entry: res.entry, fallbackToStandalone };
  };
  if (standaloneMode) return runOffline(false);
  try {
    const res = await postJson('/api/codex/promote', { storyId, bucket, entry });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || '收录失败', fallbackToStandalone: false };
    }
    return { ok: true, entry: data.entry, fallbackToStandalone: false };
  } catch {
    return runOffline(true);
  }
};

export const deployAbodeFormationClient = async ({ gameState, payload = {}, standaloneMode, saveContext }) => {
  if (!gameState) return { ok: false, error: '当前状态不可布阵', fallbackToStandalone: false };
  const storyId = saveContext?.storyId || gameState.storyId || '';
  const storyDetail = saveContext?.storyDetail || null;
  const runOffline = (fallbackToStandalone) => {
    const res = deployStandaloneAbodeFormation(storyId, { ...payload, gameState, story: storyDetail });
    if (!res?.ok) return { ok: false, error: res?.error || '布阵失败', fallbackToStandalone };
    return { ok: true, gameState: res.gameState, message: res.message || '已布设护院阵法', fallbackToStandalone };
  };
  if (standaloneMode) return runOffline(false);
  try {
    const res = await postWithSaveRetry(
      '/api/abode/deploy-formation',
      { storyId, ...payload },
      { ...saveContext, storyId, gameState }
    );
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.gameState) {
      return { ok: false, error: data?.error || '布阵失败', fallbackToStandalone: false };
    }
    return { ok: true, gameState: data.gameState, message: data.message || '已布设护院阵法', fallbackToStandalone: false };
  } catch {
    return runOffline(true);
  }
};

export const plantAbodeHerbClient = async ({ gameState, slotIndex, seedId, standaloneMode, saveContext }) => {
  if (!gameState || !seedId) return { ok: false, error: '当前状态不可播种', fallbackToStandalone: false };
  const storyId = saveContext?.storyId || gameState.storyId || '';
  const storyDetail = saveContext?.storyDetail || null;
  const runOffline = (fallbackToStandalone) => {
    const res = plantStandaloneAbodeHerb(storyId, { slotIndex, seedId, gameState, story: storyDetail });
    if (!res?.ok) return { ok: false, error: res?.error || '播种失败', fallbackToStandalone };
    return { ok: true, gameState: res.gameState, message: res.message || '已播下灵草种子', fallbackToStandalone };
  };
  if (standaloneMode) return runOffline(false);
  try {
    const res = await postWithSaveRetry(
      '/api/abode/plant',
      { storyId, slotIndex, seedId },
      { ...saveContext, storyId, gameState }
    );
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.gameState) {
      return { ok: false, error: data?.error || '播种失败', fallbackToStandalone: false };
    }
    return { ok: true, gameState: data.gameState, message: data.message || '已播下灵草种子', fallbackToStandalone: false };
  } catch {
    return runOffline(true);
  }
};

export const harvestAbodeHerbClient = async ({ gameState, slotIndex, standaloneMode, saveContext }) => {
  if (!gameState) return { ok: false, error: '当前状态不可采收', fallbackToStandalone: false };
  const storyId = saveContext?.storyId || gameState.storyId || '';
  const storyDetail = saveContext?.storyDetail || null;
  const runOffline = (fallbackToStandalone) => {
    const res = harvestStandaloneAbodeHerb(storyId, { slotIndex, gameState, story: storyDetail });
    if (!res?.ok) return { ok: false, error: res?.error || '采收失败', fallbackToStandalone };
    return { ok: true, gameState: res.gameState, yieldItem: res.yieldItem, message: res.message || '已采收成熟灵草', fallbackToStandalone };
  };
  if (standaloneMode) return runOffline(false);
  try {
    const res = await postWithSaveRetry(
      '/api/abode/harvest',
      { storyId, slotIndex },
      { ...saveContext, storyId, gameState }
    );
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.gameState) {
      return { ok: false, error: data?.error || '采收失败', fallbackToStandalone: false };
    }
    return { ok: true, gameState: data.gameState, yieldItem: data.yieldItem, message: data.message || '已采收成熟灵草', fallbackToStandalone: false };
  } catch {
    return runOffline(true);
  }
};
