// Helper to parse YAML Frontmatter without external dependencies
const parseYamlFrontmatter = (yamlText) => {
  const config = {
    title: '',
    description: '',
    globalAttributes: [],
    npcTemplates: [],
    triggers: []
  };

  const lines = yamlText.split('\n');
  let currentSection = null; // 'attributes' | 'npcs' | 'triggers'
  let currentItem = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Detect section headers
    if (line.startsWith('title:')) {
      config.title = line.replace('title:', '').trim().replace(/^['"]|['"]$/g, '');
      currentSection = null;
    } else if (line.startsWith('description:')) {
      config.description = line.replace('description:', '').trim().replace(/^['"]|['"]$/g, '');
      currentSection = null;
    } else if (line.startsWith('attributes:')) {
      currentSection = 'attributes';
      currentItem = null;
    } else if (line.startsWith('npcs:')) {
      currentSection = 'npcs';
      currentItem = null;
    } else if (line.startsWith('triggers:')) {
      currentSection = 'triggers';
      currentItem = null;
    } else if (line.startsWith('  -') || line.startsWith('    -') || trimmed.startsWith('-')) {
      if (currentSection === 'attributes') {
        currentItem = { key: '', name: '', default: 0, min: 0, max: 100 };
        config.globalAttributes.push(currentItem);
      } else if (currentSection === 'npcs') {
        currentItem = {
          id: '',
          name: '',
          description: '',
          attributes: {
            favorability: { name: '好感度', default: 50, min: 0, max: 100 }
          }
        };
        config.npcTemplates.push(currentItem);
      } else if (currentSection === 'triggers') {
        currentItem = {
          id: '',
          once: false,
          conditions: { attributes: {} },
          targetNodeId: ''
        };
        config.triggers.push(currentItem);
      }
    }

    if (currentItem && trimmed.includes(':')) {
      const parts = trimmed.replace(/^- /, '').split(':');
      const key = parts[0].trim();
      const val = parts.slice(1).join(':').trim().replace(/^['"]|['"]$/g, '');

      if (currentSection === 'attributes') {
        if (key === 'key') currentItem.key = val;
        else if (key === 'name') currentItem.name = val;
        else if (key === 'default') currentItem.default = Number(val) || 0;
        else if (key === 'min') currentItem.min = Number(val) || 0;
        else if (key === 'max') currentItem.max = Number(val) || 100;
      } else if (currentSection === 'npcs') {
        if (key === 'id') currentItem.id = val;
        else if (key === 'name') currentItem.name = val;
        else if (key === 'description') currentItem.description = val;
        else if (key === 'favorability') {
          currentItem.attributes.favorability.default = Number(val) || 50;
        }
      } else if (currentSection === 'triggers') {
        if (key === 'id') currentItem.id = val;
        else if (key === 'once') currentItem.once = (val === 'true');
        else if (key === 'targetNodeId') currentItem.targetNodeId = val;
        else if (key === 'location') currentItem.conditions.location = val;
        else if (key === 'time') currentItem.conditions.time = val;
        else if (key === 'keyword') currentItem.conditions.keyword = val;
        else if (key === 'contains') currentItem.conditions.contains = val;
        else if (key === 'prompt') currentItem.prompt = val;
        else if (key.startsWith('attr_')) {
          const subparts = key.split('_');
          if (subparts.length >= 3) {
            const attrName = subparts[1];
            const op = subparts[2];
            currentItem.conditions.attributes[attrName] = currentItem.conditions.attributes[attrName] || {};
            currentItem.conditions.attributes[attrName][op] = Number(val);
          } else if (subparts.length === 2) {
            const attrName = subparts[1];
            currentItem.conditions.attributes[attrName] = Number(val);
          }
        }
      }
    }
  }

  return config;
};

// Main compiler converting Markdown into structured TRPG node JSON definitions
export const parseMarkdownStory = (mdContent) => {
  if (!mdContent || typeof mdContent !== 'string') {
    throw new Error('未提供任何内容');
  }

  const parts = mdContent.split('---');
  if (parts.length < 3) {
    throw new Error('Markdown 剧本格式有误，必须包含 Frontmatter 声明区域！');
  }

  const yamlText = parts[1];
  const bodyText = parts.slice(2).join('---');

  const config = parseYamlFrontmatter(yamlText);
  config.storyNodes = {};
  config.startNode = null;

  // Split by headings "## [NodeId]"
  const nodeBlocks = bodyText.split(/(?=^##\s+)/m);
  let isFirstNode = true;

  for (const block of nodeBlocks) {
    const trimmedBlock = block.trim();
    if (!trimmedBlock || !trimmedBlock.startsWith('##')) continue;

    const lines = trimmedBlock.split('\n');
    const headerLine = lines[0];
    const nodeId = headerLine.replace(/^##\s+/, '').trim();
    if (!nodeId) continue;

    const nodeTextLines = [];
    const choices = [];
    const effects = { player: {} };

    for (let i = 1; i < lines.length; i++) {
      const rawLine = lines[i];
      const line = rawLine.trim();
      if (!line) {
        nodeTextLines.push('');
        continue;
      }

      // 1. Detect choices: - [选择分支](--> targetNodeId)
      const choiceMatch = line.match(/^-\s*\[([^\]]+)\]\(\s*-->\s*([^\)]+)\)/);
      if (choiceMatch) {
        choices.push({
          text: choiceMatch[1].trim(),
          nextNodeId: choiceMatch[2].trim()
        });
        continue;
      }

      // 2. Detect effects: + sanity: 15 or - sanity: 5
      const effectMatch = line.match(/^([+-])\s*([a-zA-Z0-9_-]+)\s*:\s*(\d+)/);
      if (effectMatch) {
        const sign = effectMatch[1];
        const attrKey = effectMatch[2];
        const val = Number(effectMatch[3]) * (sign === '-' ? -1 : 1);
        effects.player[attrKey] = val;
        continue;
      }

      // Regular line
      nodeTextLines.push(rawLine);
    }

    const text = nodeTextLines.join('\n').trim();
    const nodeObj = {
      text,
      choices,
      effects: Object.keys(effects.player).length > 0 ? effects : null
    };

    config.storyNodes[nodeId] = nodeObj;

    if (isFirstNode) {
      config.startNode = nodeObj;
      isFirstNode = false;
    }
  }

  if (!config.startNode) {
    throw new Error('未检测到任何故事节点！请确保剧本中包含类似 ## start 的节点标记。');
  }

  return config;
};
