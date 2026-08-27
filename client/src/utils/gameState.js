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

  const nextState = {
    ...currentGameState,
    npcs: { ...(currentGameState.npcs || {}) },
    playerAttributes: { ...(currentGameState.playerAttributes || {}) },
    activeNpcs: Array.isArray(currentGameState.activeNpcs) ? [...currentGameState.activeNpcs] : []
  };

  // 1. Reconcile NPCs from story.npcTemplates
  const templateMap = new Map();
  if (Array.isArray(story.npcTemplates)) {
    story.npcTemplates.forEach(t => {
      if (t && t.id) templateMap.set(t.id, t);
    });
  }

  // Handle NPC ID rename: check if an old ID was renamed to a new ID with matching name
  templateMap.forEach((template, id) => {
    if (!nextState.npcs[id]) {
      const orphanOldId = Object.keys(nextState.npcs).find(
        oldId => !templateMap.has(oldId) && nextState.npcs[oldId]?.name === template.name
      );
      if (orphanOldId) {
        nextState.npcs[id] = {
          ...nextState.npcs[orphanOldId],
          name: template.name,
          description: template.description !== undefined ? template.description : (nextState.npcs[orphanOldId].description || '')
        };
        delete nextState.npcs[orphanOldId];
        nextState.activeNpcs = nextState.activeNpcs.map(aId => aId === orphanOldId ? id : aId);
      }
    }
  });

  // Update existing template NPCs and add newly added template NPCs
  templateMap.forEach((template, id) => {
    if (nextState.npcs[id]) {
      const existing = nextState.npcs[id];
      const status = { ...(existing.status || {}) };

      if (template.attributes && typeof template.attributes === 'object') {
        Object.entries(template.attributes).forEach(([attrKey, attrDef]) => {
          if (status[attrKey] === undefined) {
            status[attrKey] = attrDef?.default !== undefined ? attrDef.default : 0;
          }
        });
      }

      nextState.npcs[id] = {
        ...existing,
        name: template.name || existing.name || id,
        description: template.description !== undefined ? template.description : (existing.description || ''),
        status
      };
    } else {
      // Newly added NPC from story editor
      const status = {};
      if (template.attributes && typeof template.attributes === 'object') {
        Object.entries(template.attributes).forEach(([attrKey, attrDef]) => {
          status[attrKey] = attrDef?.default !== undefined ? attrDef.default : 0;
        });
      }
      nextState.npcs[id] = {
        name: template.name || id,
        description: template.description || '',
        status
      };
    }
  });

  // Remove template NPCs that were deleted in the story editor
  // Keep in-game dynamically spawned NPCs (prefixed with npc-temp, temp_, dyn_, or dynamic_)
  Object.keys(nextState.npcs).forEach(id => {
    const isDynamic = id.startsWith('npc-temp') || id.startsWith('temp_') || id.startsWith('dyn_') || id.startsWith('dynamic_');
    if (!isDynamic && !templateMap.has(id)) {
      delete nextState.npcs[id];
      nextState.activeNpcs = nextState.activeNpcs.filter(activeId => activeId !== id);
    }
  });

  // 2. Reconcile Player Attributes
  if (Array.isArray(story.globalAttributes)) {
    const globalKeySet = new Set(story.globalAttributes.map(a => a.key).filter(Boolean));
    story.globalAttributes.forEach(attr => {
      if (attr && attr.key) {
        if (nextState.playerAttributes[attr.key] === undefined) {
          nextState.playerAttributes[attr.key] = attr.default !== undefined ? attr.default : 0;
        }
      }
    });
    Object.keys(nextState.playerAttributes).forEach(k => {
      if (!globalKeySet.has(k)) {
        delete nextState.playerAttributes[k];
      }
    });
  }

  // 3. Reconcile Triggered Events (prune IDs that no longer exist in story triggers)
  if (Array.isArray(nextState.triggeredEvents) && Array.isArray(story.triggers)) {
    const validTriggerIds = new Set(story.triggers.map(t => t.id).filter(Boolean));
    nextState.triggeredEvents = nextState.triggeredEvents.filter(id => validTriggerIds.has(id));
  }

  return nextState;
}
