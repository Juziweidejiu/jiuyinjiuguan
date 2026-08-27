/**
 * Reconcile in-memory or saved game state with the latest story definitions
 * (e.g. when an NPC is edited, added, or removed in StoryCreator, or attributes change).
 *
 * Preserves in-game progression (accumulated affection, current health/sanity),
 * while updating NPC names, descriptions, adding newly created NPCs,
 * removing deleted template NPCs, and updating protagonist attributes.
 */
export function reconcileGameStateWithStory(currentGameState, story) {
  if (!currentGameState || !story) return currentGameState;

  if (!currentGameState.npcs || typeof currentGameState.npcs !== 'object') {
    currentGameState.npcs = {};
  }
  if (!currentGameState.playerAttributes || typeof currentGameState.playerAttributes !== 'object') {
    currentGameState.playerAttributes = {};
  }
  if (!Array.isArray(currentGameState.activeNpcs)) {
    currentGameState.activeNpcs = [];
  }

  // 1. Reconcile NPCs from story.npcTemplates
  const templateMap = new Map();
  if (Array.isArray(story.npcTemplates)) {
    story.npcTemplates.forEach(t => {
      if (t && t.id) templateMap.set(t.id, t);
    });
  }

  // Handle NPC ID rename: check if an old ID was renamed to a new ID with matching name
  templateMap.forEach((template, id) => {
    if (!currentGameState.npcs[id]) {
      const orphanOldId = Object.keys(currentGameState.npcs).find(
        oldId => !templateMap.has(oldId) && currentGameState.npcs[oldId]?.name === template.name
      );
      if (orphanOldId) {
        currentGameState.npcs[id] = {
          ...currentGameState.npcs[orphanOldId],
          name: template.name,
          description: template.description !== undefined ? template.description : (currentGameState.npcs[orphanOldId].description || '')
        };
        delete currentGameState.npcs[orphanOldId];
        currentGameState.activeNpcs = currentGameState.activeNpcs.map(aId => aId === orphanOldId ? id : aId);
      }
    }
  });

  // Update existing template NPCs and add newly added template NPCs
  templateMap.forEach((template, id) => {
    if (currentGameState.npcs[id]) {
      const existing = currentGameState.npcs[id];
      existing.name = template.name || existing.name || id;
      existing.description = template.description !== undefined ? template.description : (existing.description || '');

      if (!existing.status || typeof existing.status !== 'object') {
        existing.status = {};
      }
      if (template.attributes && typeof template.attributes === 'object') {
        Object.entries(template.attributes).forEach(([attrKey, attrDef]) => {
          if (existing.status[attrKey] === undefined) {
            existing.status[attrKey] = attrDef?.default !== undefined ? attrDef.default : 0;
          }
        });
      }
    } else {
      // Newly added NPC
      const status = {};
      if (template.attributes && typeof template.attributes === 'object') {
        Object.entries(template.attributes).forEach(([attrKey, attrDef]) => {
          status[attrKey] = attrDef?.default !== undefined ? attrDef.default : 0;
        });
      }
      currentGameState.npcs[id] = {
        name: template.name || id,
        description: template.description || '',
        status
      };
    }
  });

  // Remove template NPCs that were deleted in the story editor
  // Keep in-game dynamically spawned NPCs (prefixed with npc-temp, temp_, dyn_, or dynamic_)
  Object.keys(currentGameState.npcs).forEach(id => {
    const isDynamic = id.startsWith('npc-temp') || id.startsWith('temp_') || id.startsWith('dyn_') || id.startsWith('dynamic_');
    if (!isDynamic && !templateMap.has(id)) {
      delete currentGameState.npcs[id];
      currentGameState.activeNpcs = currentGameState.activeNpcs.filter(activeId => activeId !== id);
    }
  });

  // 2. Reconcile Player Attributes
  if (Array.isArray(story.globalAttributes)) {
    const globalKeySet = new Set(story.globalAttributes.map(a => a.key).filter(Boolean));
    story.globalAttributes.forEach(attr => {
      if (attr && attr.key) {
        if (currentGameState.playerAttributes[attr.key] === undefined) {
          currentGameState.playerAttributes[attr.key] = attr.default !== undefined ? attr.default : 0;
        }
      }
    });
    Object.keys(currentGameState.playerAttributes).forEach(k => {
      if (!globalKeySet.has(k)) {
        delete currentGameState.playerAttributes[k];
      }
    });
  }

  // 3. Reconcile Triggered Events (prune IDs that no longer exist in story triggers)
  if (Array.isArray(currentGameState.triggeredEvents) && Array.isArray(story.triggers)) {
    const validTriggerIds = new Set(story.triggers.map(t => t.id).filter(Boolean));
    currentGameState.triggeredEvents = currentGameState.triggeredEvents.filter(id => validTriggerIds.has(id));
  }

  return currentGameState;
}

/**
 * Strict validator for non-empty text strings
 */
export function isValidTrackedString(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed.length === 0) return false;
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined' || lower === 'none' || lower === 'n/a' || lower === '无') {
    return false;
  }
  return true;
}

/**
 * Sanitize and validate tracker output from LLM.
 * "如果 llm 的 tracker 给的非法 就用上一个状态的"
 * Strictly falls back to previous state for any missing, malformed, or illegal fields.
 */
export function sanitizeTrackerState(rawTracked, currentGameState) {
  const prevState = currentGameState || {};
  const prevNpcs = prevState.npcs || {};

  // If rawTracked is completely invalid or non-object, preserve 100% of previous state
  if (!rawTracked || typeof rawTracked !== 'object' || Array.isArray(rawTracked)) {
    const fallbackNpcs = {};
    Object.entries(prevNpcs).forEach(([id, npc]) => {
      fallbackNpcs[id] = {
        location: npc.location || prevState.currentLocation || '未知地点',
        innerThought: npc.innerThought || '',
        shortTermGoal: npc.shortTermGoal || '',
        longTermGoal: npc.longTermGoal || ''
      };
    });
    return {
      currentTime: prevState.currentTime || '第1天 开始',
      currentLocation: prevState.currentLocation || '未知地点',
      questStatus: prevState.questStatus || '探索世界',
      playerInnerThought: prevState.playerInnerThought || '',
      playerShortTermGoal: prevState.playerShortTermGoal || '',
      playerLongTermGoal: prevState.playerLongTermGoal || '',
      activeNpcs: Array.isArray(prevState.activeNpcs) ? prevState.activeNpcs : [],
      npcs: fallbackNpcs
    };
  }

  // 1. Time
  const currentTime = isValidTrackedString(rawTracked.currentTime)
    ? rawTracked.currentTime.trim()
    : (prevState.currentTime || '第1天 开始');

  // 2. Location
  const currentLocation = isValidTrackedString(rawTracked.currentLocation)
    ? rawTracked.currentLocation.trim()
    : (prevState.currentLocation || '未知地点');

  // 3. Quest
  const questStatus = isValidTrackedString(rawTracked.questStatus)
    ? rawTracked.questStatus.trim()
    : (prevState.questStatus || '探索世界');

  // 4. Protagonist Inner Thought & Goals
  const playerInnerThought = isValidTrackedString(rawTracked.playerInnerThought)
    ? rawTracked.playerInnerThought.trim()
    : (prevState.playerInnerThought || '');

  const playerShortTermGoal = isValidTrackedString(rawTracked.playerShortTermGoal)
    ? rawTracked.playerShortTermGoal.trim()
    : (prevState.playerShortTermGoal || '');

  const playerLongTermGoal = isValidTrackedString(rawTracked.playerLongTermGoal)
    ? rawTracked.playerLongTermGoal.trim()
    : (prevState.playerLongTermGoal || '');

  // 5. Active NPCs
  const activeNpcs = (Array.isArray(rawTracked.activeNpcs) && rawTracked.activeNpcs.every(id => typeof id === 'string'))
    ? rawTracked.activeNpcs
    : (Array.isArray(prevState.activeNpcs) ? prevState.activeNpcs : []);

  // 6. NPC-specific tracking (location, innerThought, shortTermGoal, longTermGoal)
  const sanitizedNpcs = {};
  const rawNpcs = (rawTracked.npcs && typeof rawTracked.npcs === 'object' && !Array.isArray(rawTracked.npcs))
    ? rawTracked.npcs
    : {};

  const allNpcIds = new Set([...Object.keys(prevNpcs), ...Object.keys(rawNpcs)]);

  allNpcIds.forEach(id => {
    const prevNpc = prevNpcs[id] || {};
    const trackedNpc = rawNpcs[id];

    if (trackedNpc && typeof trackedNpc === 'object' && !Array.isArray(trackedNpc)) {
      sanitizedNpcs[id] = {
        location: isValidTrackedString(trackedNpc.location)
          ? trackedNpc.location.trim()
          : (prevNpc.location || currentLocation || '未知地点'),
        innerThought: isValidTrackedString(trackedNpc.innerThought)
          ? trackedNpc.innerThought.trim()
          : (prevNpc.innerThought || ''),
        shortTermGoal: isValidTrackedString(trackedNpc.shortTermGoal)
          ? trackedNpc.shortTermGoal.trim()
          : (prevNpc.shortTermGoal || ''),
        longTermGoal: isValidTrackedString(trackedNpc.longTermGoal)
          ? trackedNpc.longTermGoal.trim()
          : (prevNpc.longTermGoal || '')
      };
    } else {
      // Fall back 100% to previous NPC state
      sanitizedNpcs[id] = {
        location: prevNpc.location || currentLocation || '未知地点',
        innerThought: prevNpc.innerThought || '',
        shortTermGoal: prevNpc.shortTermGoal || '',
        longTermGoal: prevNpc.longTermGoal || ''
      };
    }
  });

  return {
    currentTime,
    currentLocation,
    questStatus,
    playerInnerThought,
    playerShortTermGoal,
    playerLongTermGoal,
    activeNpcs,
    npcs: sanitizedNpcs
  };
}

