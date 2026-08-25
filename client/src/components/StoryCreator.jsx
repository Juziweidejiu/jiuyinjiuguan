import React, { useState, useEffect } from 'react';

// Preset Story Templates for 1-click inspiration
const PRESET_STORIES = {
  cyberpunk: {
    id: 'cyber_underworld',
    title: '赛博朋克：暗网猎手',
    description: '你在不夜城的下层街区，作为一名自由义体猎手展开一场关于生存与科技阴谋的探险。大模型GM将营造压抑而充满霓虹光影的黑色赛博朋克氛围。',
    globalAttributes: [
      { key: 'sanity', name: '理智值', default: 100, min: 0, max: 100 },
      { key: 'implants', name: '义体过载', default: 10, min: 0, max: 100 },
      { key: 'credits', name: '信用点', default: 500, min: 0, max: 99999 }
    ],
    npcTemplates: [
      {
        id: 'doc_k',
        name: '义体医生·老K',
        description: '黑市义体改造专家，贪财但信守黑市道义。',
        attributes: {
          relation: { name: '好感度', default: 60, min: 0, max: 100 }
        }
      },
      {
        id: 'hacker_nyx',
        name: '黑客·尼克斯',
        description: '潜伏在深网的数据掮客，掌握着巨型企业的致命秘密。',
        attributes: {
          relation: { name: '信任度', default: 30, min: 0, max: 100 }
        }
      }
    ],
    startNode: {
      text: '霓虹灯在酸雨中闪烁，老K将一块带有荒坂公司防伪水印的军工级加密芯片推到你面前：“有单要命的生意，佣金够你在上层区买套公寓。敢不敢接？”',
      currentTime: '第1天 23:45 暴雨',
      currentLocation: '不夜城·歌舞伎町黑诊所',
      questStatus: '抉择：是否接下神秘军工芯片'
    },
    triggers: [
      {
        id: 'sanity_low_hallucination',
        name: '理智崩溃幻觉',
        once: true,
        conditions: {
          attributes: { sanity: { '<': 30 } }
        },
        prompt: '【突发剧情软触发】主角理智值跌破30，视网膜HUD出现大面积乱码报错与耳鸣幻听，隐约看到死去的故人向自己走来。请GM在推演中生动描写这突如其来的义体神经紊乱，并扣减5点理智。'
      },
      {
        id: 'back_alley_ambush',
        name: '后巷黑帮伏击',
        once: true,
        conditions: {
          contains: ['后巷', '小巷', '死胡同', '暗巷'],
          location: '歌舞伎町'
        },
        prompt: '【突发剧情软触发】几名身穿虎爪帮刺青的武装分子突然从后巷垃圾堆后包抄现身，拔出热能武士刀厉声喝问。请GM推演这场遭遇战并扣减主角10点义体过载。'
      },
      {
        id: 'implants_overheat',
        name: '义体过载失控',
        once: false,
        conditions: {
          attributes: { implants: { '>=': 80 } }
        },
        prompt: '【状态警告软触发】主角义体负荷过高，关节液沸腾，全身产生灼烧刺痛。请GM在剧情中强调主角行动受限与高温警报。'
      }
    ],
    storyNodes: {}
  },
  xiuxian: {
    id: 'immortal_disaster',
    title: '修真大劫：问道求生',
    description: '天道崩塌，魔劫降临九天十地。你作为宗门筑基期弟子，在生死存亡的乱世中抉择自己的道心。大模型GM将呈现浩瀚玄妙、仙魔激战的东方仙侠风格。',
    globalAttributes: [
      { key: 'qi', name: '气血', default: 100, min: 0, max: 100 },
      { key: 'mana', name: '真元内力', default: 80, min: 0, max: 100 },
      { key: 'karma', name: '功德因果', default: 50, min: 0, max: 100 }
    ],
    npcTemplates: [
      {
        id: 'master_qingxu',
        name: '清虚仙子',
        description: '冷若冰霜的佩剑师尊，道法通玄但性格孤傲。',
        attributes: {
          favorability: { name: '好感度', default: 40, min: 0, max: 100 }
        }
      }
    ],
    startNode: {
      text: '天际裂开万丈血光，魔云遮天蔽日。清虚仙子脚踏青锋飞剑回首疾呼：“徒儿！护山大阵已破，速随为师退守藏经阁，或是助长老们殿后？！”',
      currentTime: '甲子年 申时 魔劫初起',
      currentLocation: '青云宗·凌霄主峰',
      questStatus: '逃生与御敌抉择'
    },
    triggers: [
      {
        id: 'low_mana_backlash',
        name: '真元枯竭反噬',
        once: true,
        conditions: {
          attributes: { mana: { '<': 15 } }
        },
        prompt: '【突发剧情软触发】主角真元耗尽，气海经脉产生撕裂般的剧痛，飞剑光华暗淡险些坠落。请GM描写经脉逆行的虚弱，并扣减10点气血。'
      },
      {
        id: 'scripture_pavilion_ruins',
        name: '藏经阁禁制暗启',
        once: true,
        conditions: {
          contains: ['藏经阁', '古经', '密室']
        },
        prompt: '【突发剧情软触发】主角靠近藏经阁时，祖师留下的太虚封魔阵残痕被主角气息引发共鸣，阁顶浮现一道金色古篆。请GM推演这一奇遇机缘。'
      }
    ],
    storyNodes: {}
  },
  cthulhu: {
    id: 'eldritch_investigation',
    title: '克苏鲁：印斯茅斯的阴影',
    description: '1920年代新英格兰荒僻渔村，你作为一名受雇调查失踪案的私家侦探，逐渐触及远古不可名状的恐怖真相。大模型GM将维持神秘、压抑与心理惊悚风格。',
    globalAttributes: [
      { key: 'sanity', name: '理智度(SAN)', default: 100, min: 0, max: 100 },
      { key: 'hp', name: '生命体征', default: 100, min: 0, max: 100 },
      { key: 'insight', name: '灵视窥探', default: 5, min: 0, max: 100 }
    ],
    npcTemplates: [
      {
        id: 'npc_innkeeper',
        name: '旅馆老板·吉尔曼',
        description: '眼球凸出、面部浮肿带着鱼腥味的古怪老人。',
        attributes: {
          suspicion: { name: '戒备度', default: 70, min: 0, max: 100 }
        }
      }
    ],
    startNode: {
      text: '破旧的公交车在浓雾中将你抛在咸湿泥泞的码头街口。旅馆老板用几乎没有眼睑的鼓胀眼睛死死盯着你：“外乡人，这里太阳落山后千万别出门锁好门栓。”',
      currentTime: '1928年11月 浓雾黄昏',
      currentLocation: '印斯茅斯小镇·码头旅馆前',
      questStatus: '调查失踪学者并寻找住处'
    },
    triggers: [
      {
        id: 'san_loss_whispers',
        name: '不可名状之低语',
        once: true,
        conditions: {
          attributes: { sanity: { '<=': 40 } }
        },
        prompt: '【突发剧情软触发】主角理智跌至40以下，空气中仿佛传来如胶质摩擦般的古老呢喃，海浪声化作沉入海底的群星呼唤。请GM描写深邃狂乱的梦呓体验并增加15点灵视。'
      },
      {
        id: 'gold_tiara_discovery',
        name: '发现异教金冠',
        once: true,
        conditions: {
          contains: ['地下室', '暗格', '祭坛', '金冠', '雕像']
        },
        prompt: '【突发剧情软触发】主角触碰到了刻有非人水生图腾的黄金祭器，寒气直刺骨髓。请GM描写祭器的诡异花纹并扣减10点理智。'
      }
    ],
    storyNodes: {}
  }
};

const EMPTY_STORY_TEMPLATE = {
  id: '',
  title: '',
  description: '',
  globalAttributes: [
    { key: 'hp', name: '生命值', default: 100, min: 0, max: 100 },
    { key: 'sanity', name: '理智值', default: 100, min: 0, max: 100 }
  ],
  npcTemplates: [
    {
      id: 'npc_guide',
      name: '向导',
      description: '为你指引方向的关键人物',
      attributes: {
        relation: { name: '好感度', default: 50, min: 0, max: 100 }
      }
    }
  ],
  startNode: {
    text: '你站在十字路口，前方的迷雾正在慢慢散去...',
    currentTime: '第1天 早晨',
    currentLocation: '起始之地',
    questStatus: '探索这片未知的世界'
  },
  triggers: [
    {
      id: 'low_hp_warning',
      name: '濒死危机',
      once: true,
      conditions: {
        attributes: { hp: { '<=': 20 } }
      },
      prompt: '【突发剧情软触发】主角身负重伤，视线模糊，脚步踉跄。请GM在推导中描写身体的剧痛和濒死喘息。'
    },
    {
      id: 'secret_keyword_trigger',
      name: '神秘暗号触发',
      once: true,
      conditions: {
        contains: ['秘密', '暗号', '藏宝图']
      },
      prompt: '【突发剧情软触发】主角提及了关键线索，引发了周围NPC的警惕或暗中观察。请GM顺势推演剧情。'
    }
  ],
  storyNodes: {}
};

function StoryCreator({
  initialStoryId,
  availableStories = [],
  onClose,
  onSaveStory,
  onPlayStory
}) {
  const [activeTab, setActiveTab] = useState('basic');
  const [story, setStory] = useState(EMPTY_STORY_TEMPLATE);
  const [selectedPreset, setSelectedPreset] = useState('cyberpunk');
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [jsonText, setJsonText] = useState('');
  const [jsonParseError, setJsonParseError] = useState('');

  // Active trigger editing helper state
  const [activeTriggerIndex, setActiveTriggerIndex] = useState(0);

  // Keyword tag input temporary state for active trigger
  const [keywordInput, setKeywordInput] = useState('');

  // Load existing story if initialStoryId is provided
  useEffect(() => {
    if (initialStoryId && initialStoryId !== '__new__') {
      loadExistingStory(initialStoryId);
    } else {
      // Default to cyberpunk preset for an engaging starting experience
      applyPreset('cyberpunk');
    }
  }, [initialStoryId]);

  // Keep JSON view updated when story state changes
  useEffect(() => {
    try {
      setJsonText(JSON.stringify(story, null, 2));
      setJsonParseError('');
    } catch {
      // Ignore
    }
  }, [story]);

  const showStatus = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage({ type: '', text: '' });
    }, 4000);
  };

  const loadExistingStory = async (storyId) => {
    try {
      const res = await fetch(`/api/stories/${storyId}`);
      if (!res.ok) throw new Error('加载剧本失败');
      const data = await res.json();
      setStory(data);
      showStatus('success', `已成功载入现有剧本《${data.title}》进行编辑！`);
    } catch (err) {
      console.error('Error loading story:', err);
      showStatus('error', '无法读取剧本，将使用默认空白模板。');
      setStory(EMPTY_STORY_TEMPLATE);
    }
  };

  const applyPreset = (presetKey) => {
    if (PRESET_STORIES[presetKey]) {
      const presetData = JSON.parse(JSON.stringify(PRESET_STORIES[presetKey]));
      setStory(presetData);
      setSelectedPreset(presetKey);
      setActiveTriggerIndex(0);
      showStatus('success', `已载入【${presetData.title}】预设模板！`);
    }
  };

  // --- Story Field Modifiers ---
  const handleBasicChange = (field, value) => {
    setStory(prev => {
      const next = { ...prev, [field]: value };
      // Auto suggest an ID slug if title is typed and ID is empty or matches previous slug
      if (field === 'title' && !prev.id) {
        const slug = value.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_').slice(0, 20);
        if (slug) next.id = slug;
      }
      return next;
    });
  };

  // --- Global Attributes Handlers ---
  const handleAddAttribute = () => {
    const nextKey = `attr_${Date.now().toString().slice(-4)}`;
    setStory(prev => ({
      ...prev,
      globalAttributes: [
        ...prev.globalAttributes,
        { key: nextKey, name: '新属性', default: 100, min: 0, max: 100 }
      ]
    }));
  };

  const handleUpdateAttribute = (index, field, value) => {
    setStory(prev => {
      const attrs = [...prev.globalAttributes];
      attrs[index] = { ...attrs[index], [field]: value };
      return { ...prev, globalAttributes: attrs };
    });
  };

  const handleRemoveAttribute = (index) => {
    setStory(prev => ({
      ...prev,
      globalAttributes: prev.globalAttributes.filter((_, i) => i !== index)
    }));
  };

  const handleQuickAddCommonAttr = (presetAttr) => {
    setStory(prev => {
      if (prev.globalAttributes.some(a => a.key === presetAttr.key)) {
        showStatus('info', `属性 "${presetAttr.name}" 已存在！`);
        return prev;
      }
      return {
        ...prev,
        globalAttributes: [...prev.globalAttributes, { ...presetAttr }]
      };
    });
  };

  // --- NPC Templates Handlers ---
  const handleAddNpc = () => {
    const nextId = `npc_${Date.now().toString().slice(-4)}`;
    setStory(prev => ({
      ...prev,
      npcTemplates: [
        ...prev.npcTemplates,
        {
          id: nextId,
          name: '新NPC角色',
          description: 'NPC背景与性格设定',
          attributes: {
            relation: { name: '好感度', default: 50, min: 0, max: 100 }
          }
        }
      ]
    }));
  };

  const handleUpdateNpc = (index, field, value) => {
    setStory(prev => {
      const npcs = [...prev.npcTemplates];
      npcs[index] = { ...npcs[index], [field]: value };
      return { ...prev, npcTemplates: npcs };
    });
  };

  const handleRemoveNpc = (index) => {
    setStory(prev => ({
      ...prev,
      npcTemplates: prev.npcTemplates.filter((_, i) => i !== index)
    }));
  };

  // --- Start Node Handlers ---
  const handleStartNodeChange = (field, value) => {
    setStory(prev => ({
      ...prev,
      startNode: {
        ...prev.startNode,
        [field]: value
      }
    }));
  };

  // --- Silly Tavern Style Trigger Handlers ---
  const handleAddTrigger = () => {
    const newTrig = {
      id: `trigger_${Date.now().toString().slice(-4)}`,
      name: '新剧情软触发器',
      once: true,
      conditions: {
        contains: [],
        location: '',
        time: '',
        attributes: {}
      },
      prompt: '【突发剧情软触发】请GM在此处根据当前情景自然演绎一段突发事件。'
    };
    setStory(prev => ({
      ...prev,
      triggers: [...(prev.triggers || []), newTrig]
    }));
    setActiveTriggerIndex((story.triggers || []).length);
  };

  const handleDuplicateTrigger = (index) => {
    const src = story.triggers[index];
    const cloned = JSON.parse(JSON.stringify(src));
    cloned.id = `${src.id}_copy_${Date.now().toString().slice(-3)}`;
    cloned.name = `${src.name || src.id} (副本)`;
    setStory(prev => {
      const list = [...prev.triggers];
      list.splice(index + 1, 0, cloned);
      return { ...prev, triggers: list };
    });
    setActiveTriggerIndex(index + 1);
  };

  const handleRemoveTrigger = (index) => {
    setStory(prev => {
      const triggers = prev.triggers.filter((_, i) => i !== index);
      return { ...prev, triggers };
    });
    if (activeTriggerIndex >= index && activeTriggerIndex > 0) {
      setActiveTriggerIndex(activeTriggerIndex - 1);
    }
  };

  const handleUpdateActiveTrigger = (field, value) => {
    setStory(prev => {
      const triggers = [...(prev.triggers || [])];
      if (!triggers[activeTriggerIndex]) return prev;
      triggers[activeTriggerIndex] = { ...triggers[activeTriggerIndex], [field]: value };
      return { ...prev, triggers };
    });
  };

  const handleUpdateActiveTriggerCondition = (condField, value) => {
    setStory(prev => {
      const triggers = [...(prev.triggers || [])];
      if (!triggers[activeTriggerIndex]) return prev;
      const cond = { ...(triggers[activeTriggerIndex].conditions || {}) };
      if (value === undefined || value === '') {
        delete cond[condField];
      } else {
        cond[condField] = value;
      }
      triggers[activeTriggerIndex] = { ...triggers[activeTriggerIndex], conditions: cond };
      return { ...prev, triggers };
    });
  };

  // Keyword tag management for active trigger (supports multi-word comma separation)
  const handleAddKeywordTag = (customVal) => {
    const raw = customVal !== undefined ? customVal : keywordInput;
    if (!raw || !String(raw).trim()) return;
    const currentTrigger = (story.triggers || [])[activeTriggerIndex];
    if (!currentTrigger) return;

    // Split by Chinese comma, English comma, semicolon, space, or newline
    const newKeywords = String(raw)
      .split(/[,，;；\s\n]+/)
      .map(w => w.trim())
      .filter(Boolean);

    if (newKeywords.length === 0) return;

    const existingKeywords = Array.isArray(currentTrigger.conditions?.contains)
      ? [...currentTrigger.conditions.contains]
      : currentTrigger.conditions?.contains
        ? [currentTrigger.conditions.contains]
        : (currentTrigger.conditions?.keyword ? [currentTrigger.conditions.keyword] : []);

    const merged = [...existingKeywords];
    let addedCount = 0;
    for (const kw of newKeywords) {
      if (!merged.includes(kw)) {
        merged.push(kw);
        addedCount++;
      }
    }

    handleUpdateActiveTriggerCondition('contains', merged);
    setKeywordInput('');
    if (addedCount > 0) {
      showStatus('success', `✓ 已成功添加 ${addedCount} 个触发词: ${newKeywords.join(', ')}`);
    } else {
      showStatus('info', '该触发词已存在，无需重复添加。');
    }
  };

  const handleRemoveKeywordTag = (tagToRemove) => {
    const currentTrigger = (story.triggers || [])[activeTriggerIndex];
    if (!currentTrigger) return;
    const existingKeywords = Array.isArray(currentTrigger.conditions?.contains)
      ? currentTrigger.conditions.contains
      : currentTrigger.conditions?.contains
        ? [currentTrigger.conditions.contains]
        : (currentTrigger.conditions?.keyword ? [currentTrigger.conditions.keyword] : []);

    const updated = existingKeywords.filter(k => k !== tagToRemove);
    handleUpdateActiveTriggerCondition('contains', updated.length > 0 ? updated : undefined);
  };

  // Attribute condition management for active trigger
  const handleAddAttributeCondition = (attrKey) => {
    if (!attrKey) return;
    const currentTrigger = (story.triggers || [])[activeTriggerIndex];
    if (!currentTrigger) return;
    const currentAttrs = { ...(currentTrigger.conditions?.attributes || {}) };
    currentAttrs[attrKey] = { '<': 30 }; // Default condition
    handleUpdateActiveTriggerCondition('attributes', currentAttrs);
  };

  const handleUpdateAttrConditionOp = (attrKey, op, value) => {
    const currentTrigger = (story.triggers || [])[activeTriggerIndex];
    if (!currentTrigger) return;
    const currentAttrs = { ...(currentTrigger.conditions?.attributes || {}) };
    currentAttrs[attrKey] = { [op]: Number(value) || 0 };
    handleUpdateActiveTriggerCondition('attributes', currentAttrs);
  };

  const handleRemoveAttrCondition = (attrKey) => {
    const currentTrigger = (story.triggers || [])[activeTriggerIndex];
    if (!currentTrigger) return;
    const currentAttrs = { ...(currentTrigger.conditions?.attributes || {}) };
    delete currentAttrs[attrKey];
    handleUpdateActiveTriggerCondition(
      'attributes',
      Object.keys(currentAttrs).length > 0 ? currentAttrs : undefined
    );
  };

  // --- Save / Export / Import Handlers ---
  const validateStory = () => {
    if (!story.id || !story.id.trim()) {
      showStatus('error', '请输入合法的剧本 ID (英文字母/数字/下划线)！');
      setActiveTab('basic');
      return false;
    }
    if (!story.title || !story.title.trim()) {
      showStatus('error', '剧本标题不能为空！');
      setActiveTab('basic');
      return false;
    }
    if (!story.description || !story.description.trim()) {
      showStatus('error', '世界观总体描述不能为空！');
      setActiveTab('basic');
      return false;
    }
    return true;
  };

  const handleSaveToServer = async (launchAfterSave = false) => {
    if (!validateStory()) return;
    setIsSaving(true);
    try {
      const res = await fetch('/api/stories/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(story)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '保存剧本失败');

      showStatus('success', `✓ 剧本《${story.title}》已成功保存到剧本库！`);
      if (onSaveStory) {
        await onSaveStory(data.story || story);
      }
      if (launchAfterSave && onPlayStory) {
        onPlayStory(story.id);
      }
    } catch (err) {
      console.error('Save story error:', err);
      showStatus('error', `保存失败: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(story, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${story.id || 'story'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showStatus('success', `已导出并下载 ${story.id || 'story'}.json 剧本文件！`);
  };

  const handleImportJsonFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result);
        if (parsed.title && parsed.description) {
          setStory(parsed);
          showStatus('success', `成功导入剧本《${parsed.title}》！`);
        } else {
          showStatus('error', '导入的 JSON 文件缺少必要的 title 或 description 字段！');
        }
      } catch (err) {
        showStatus('error', `JSON 文件解析失败: ${err.message}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleApplyJsonText = () => {
    try {
      const parsed = JSON.parse(jsonText);
      setStory(parsed);
      setJsonParseError('');
      showStatus('success', '已成功同步 JSON 内容至可视化编辑器！');
    } catch (err) {
      setJsonParseError(`JSON 语法解析错误: ${err.message}`);
    }
  };

  const currentTrigger = (story.triggers || [])[activeTriggerIndex];

  const currentKeywords = currentTrigger?.conditions?.contains
    ? (Array.isArray(currentTrigger.conditions.contains)
        ? currentTrigger.conditions.contains
        : [currentTrigger.conditions.contains])
    : (currentTrigger?.conditions?.keyword ? [currentTrigger.conditions.keyword] : []);

  return (
    <div className="story-creator-container">
      {/* Top Header Bar */}
      <header className="creator-header">
        <div className="creator-header-left">
          <button
            type="button"
            className="hud-button hud-button-sm creator-back-btn"
            onClick={onClose}
          >
            ← <span className="btn-text-full">返回游戏</span><span className="btn-text-short">返回</span>
          </button>
          <div className="creator-title-block">
            <span className="creator-badge">SillyTavern 风格</span>
            <h2 className="creator-main-title">
              🖋️ <span className="title-text-full">剧本与世界观工坊</span><span className="title-text-short">工坊</span>
              <span className="creator-subtitle">Story & Lorebook Workshop</span>
            </h2>
          </div>
          <div className="creator-header-primary-actions">
            <button
              type="button"
              className="hud-button hud-button-blue hud-button-sm creator-btn-save"
              disabled={isSaving}
              onClick={() => handleSaveToServer(false)}
            >
              {isSaving ? '...' : <>💾 <span className="btn-text-full">保存剧本</span><span className="btn-text-short">保存</span></>}
            </button>

            <button
              type="button"
              className="hud-button hud-button-primary hud-button-sm creator-btn-play"
              disabled={isSaving}
              onClick={() => handleSaveToServer(true)}
            >
              {isSaving ? '...' : <>🚀 <span className="btn-text-full">保存并立即试玩</span><span className="btn-text-short">试玩</span></>}
            </button>
          </div>
        </div>

        <div className="creator-header-actions">
          {/* Quick Preset Selector */}
          <div className="preset-selector-group">
            <label className="preset-label">
              <span className="preset-text-full">✨ 加载预设:</span>
              <span className="preset-text-short">✨ 预设:</span>
            </label>
            <select
              className="hud-select"
              value={selectedPreset}
              onChange={(e) => applyPreset(e.target.value)}
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.6rem' }}
            >
              <option value="cyberpunk">🏙️ 赛博朋克 (Cyberpunk)</option>
              <option value="xiuxian">⚔️ 修真大劫 (Cultivation)</option>
              <option value="cthulhu">🐙 克苏鲁探秘 (Cthulhu)</option>
            </select>
          </div>

          <label className="hud-button hud-button-sm creator-btn-import" style={{ cursor: 'pointer', margin: 0 }}>
            📥 <span className="btn-text-full">导入 JSON</span><span className="btn-text-short">导入</span>
            <input
              type="file"
              accept=".json"
              onChange={handleImportJsonFile}
              style={{ display: 'none' }}
            />
          </label>

          <button
            type="button"
            className="hud-button hud-button-sm creator-btn-export"
            onClick={handleExportJson}
          >
            📤 <span className="btn-text-full">导出 JSON</span><span className="btn-text-short">导出</span>
          </button>

          <button
            type="button"
            className="hud-button hud-button-blue hud-button-sm creator-btn-save desktop-only-btn"
            disabled={isSaving}
            onClick={() => handleSaveToServer(false)}
          >
            {isSaving ? '保存中...' : '💾 保存剧本'}
          </button>

          <button
            type="button"
            className="hud-button hud-button-primary hud-button-sm creator-btn-play desktop-only-btn"
            disabled={isSaving}
            onClick={() => handleSaveToServer(true)}
          >
            {isSaving ? '处理中...' : '🚀 保存并立即试玩'}
          </button>
        </div>
      </header>

      {/* Global Notification Banner */}
      {statusMessage.text && (
        <div className={`creator-banner banner-${statusMessage.type}`}>
          {statusMessage.type === 'success' ? '✓ ' : statusMessage.type === 'error' ? '✕ ' : 'ℹ '}
          {statusMessage.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <nav className="creator-nav-tabs">
        <button
          type="button"
          className={`creator-tab-btn ${activeTab === 'basic' ? 'active' : ''}`}
          onClick={() => setActiveTab('basic')}
        >
          🌟 <span className="tab-name-full">基础设定与世界观</span><span className="tab-name-short">基础设定</span>
        </button>
        <button
          type="button"
          className={`creator-tab-btn ${activeTab === 'attributes' ? 'active' : ''}`}
          onClick={() => setActiveTab('attributes')}
        >
          👤 <span className="tab-name-full">主角属性</span><span className="tab-name-short">属性</span> ({story.globalAttributes?.length || 0})
        </button>
        <button
          type="button"
          className={`creator-tab-btn ${activeTab === 'npcs' ? 'active' : ''}`}
          onClick={() => setActiveTab('npcs')}
        >
          🎭 <span className="tab-name-full">NPC 阵容</span><span className="tab-name-short">NPC</span> ({story.npcTemplates?.length || 0})
        </button>
        <button
          type="button"
          className={`creator-tab-btn ${activeTab === 'start' ? 'active' : ''}`}
          onClick={() => setActiveTab('start')}
        >
          🎬 <span className="tab-name-full">开局第一幕</span><span className="tab-name-short">第一幕</span>
        </button>
        <button
          type="button"
          className={`creator-tab-btn ${activeTab === 'triggers' ? 'active' : ''}`}
          onClick={() => setActiveTab('triggers')}
          style={{ position: 'relative' }}
        >
          ⚡️ <span className="tab-name-full">软触发器 (Triggers)</span><span className="tab-name-short">触发器</span>
          <span className="tab-counter-badge">{story.triggers?.length || 0}</span>
        </button>
        <button
          type="button"
          className={`creator-tab-btn ${activeTab === 'json' ? 'active' : ''}`}
          onClick={() => setActiveTab('json')}
        >
          💻 <span className="tab-name-full">实时 JSON / 调试</span><span className="tab-name-short">JSON</span>
        </button>
      </nav>

      {/* Tab Content Panel */}
      <main className="creator-content-body">
        {/* --- TAB 1: BASIC INFO & WORLD LORE --- */}
        {activeTab === 'basic' && (
          <div className="tab-pane">
            <div className="form-card hud-panel">
              <h3 className="pane-section-title">🌟 世界观设定与基本信息 (World Lore & Identity)</h3>
              <p className="pane-section-desc">
                定义故事剧本的标识、对外展示标题，以及交由大模型 Game Master 理解并演绎的核心世界观背景与基调风格。
              </p>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="hud-label">
                    剧本 ID (Story ID Slug) <span className="field-required">*</span>
                  </label>
                  <input
                    type="text"
                    className="hud-input"
                    placeholder="e.g. cyberpunk_detective, xianxia_journey"
                    value={story.id || ''}
                    onChange={(e) => handleBasicChange('id', e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                  />
                  <span className="field-hint">用于存档隔离与文件保存，限英文、数字与下划线。</span>
                </div>

                <div className="form-group">
                  <label className="hud-label">
                    剧本标题 (Title) <span className="field-required">*</span>
                  </label>
                  <input
                    type="text"
                    className="hud-input"
                    placeholder="e.g. 赛博朋克：霓虹暗影"
                    value={story.title || ''}
                    onChange={(e) => handleBasicChange('title', e.target.value)}
                  />
                  <span className="field-hint">展示在故事选择列表与顶部状态栏的华丽标题。</span>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '1rem' }}>
                <label className="hud-label">
                  总体世界观背景描述 (World Description / Scenario Prompt) <span className="field-required">*</span>
                </label>
                <textarea
                  className="hud-input"
                  rows={5}
                  placeholder="详细描述故事所处的时空背景、氛围格调、社会规则、危险来源与玩家的初始处境。AI GM 将基于此描述生成有深度、有沉浸感的故事演义..."
                  value={story.description || ''}
                  onChange={(e) => handleBasicChange('description', e.target.value)}
                  style={{ lineHeight: '1.6' }}
                />
                <span className="field-hint">
                  💡 提示：越丰满的背景与风格指导（如“黑色电影悬疑”、“凡人修仙残酷修真界”、“克苏鲁不可名状”），AI 的遣词造句和故事分支就越具沉浸感。
                </span>
              </div>
            </div>
          </div>
        )}

        {/* --- TAB 2: PROTAGONIST ATTRIBUTES --- */}
        {activeTab === 'attributes' && (
          <div className="tab-pane">
            <div className="form-card hud-panel">
              <div className="pane-header-row">
                <div>
                  <h3 className="pane-section-title">👤 主角属性定义 (Global Attributes)</h3>
                  <p className="pane-section-desc">
                    定义主角在游戏中需要追踪的数值。数值将在左侧 HUD 面板动态渲染为能量条，并可与突发事件软触发器联动。
                  </p>
                </div>
                <button
                  type="button"
                  className="hud-button hud-button-blue"
                  onClick={handleAddAttribute}
                >
                  ➕ 添加自定义属性
                </button>
              </div>

              {/* Quick Preset Buttons */}
              <div className="quick-presets-bar">
                <span className="quick-presets-label">快捷填入常用属性:</span>
                <button
                  type="button"
                  className="quick-chip-btn"
                  onClick={() => handleQuickAddCommonAttr({ key: 'sanity', name: '理智值', default: 100, min: 0, max: 100 })}
                >
                  + 理智 (Sanity)
                </button>
                <button
                  type="button"
                  className="quick-chip-btn"
                  onClick={() => handleQuickAddCommonAttr({ key: 'hp', name: '生命值', default: 100, min: 0, max: 100 })}
                >
                  + 生命 (HP)
                </button>
                <button
                  type="button"
                  className="quick-chip-btn"
                  onClick={() => handleQuickAddCommonAttr({ key: 'implants', name: '义体负荷', default: 10, min: 0, max: 100 })}
                >
                  + 义体负荷 (Implants)
                </button>
                <button
                  type="button"
                  className="quick-chip-btn"
                  onClick={() => handleQuickAddCommonAttr({ key: 'qi', name: '气血真元', default: 100, min: 0, max: 100 })}
                >
                  + 气血 (Qi)
                </button>
                <button
                  type="button"
                  className="quick-chip-btn"
                  onClick={() => handleQuickAddCommonAttr({ key: 'mana', name: '法力内力', default: 50, min: 0, max: 100 })}
                >
                  + 内力 (Mana)
                </button>
                <button
                  type="button"
                  className="quick-chip-btn"
                  onClick={() => handleQuickAddCommonAttr({ key: 'credits', name: '货币/信用点', default: 100, min: 0, max: 99999 })}
                >
                  + 货币 (Credits)
                </button>
              </div>

              {/* Attributes Table / List */}
              <div className="attributes-grid">
                {(story.globalAttributes || []).map((attr, idx) => (
                  <div key={idx} className="attribute-card-item">
                    <div className="attr-card-header">
                      <span className="attr-card-badge">#{idx + 1}</span>
                      <button
                        type="button"
                        className="attr-delete-btn"
                        onClick={() => handleRemoveAttribute(idx)}
                        title="删除该属性"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="attr-card-fields">
                      <div className="form-group">
                        <label className="hud-label">属性键名 (Key)</label>
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="e.g. sanity, hp"
                          value={attr.key}
                          onChange={(e) => handleUpdateAttribute(idx, 'key', e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                        />
                      </div>

                      <div className="form-group">
                        <label className="hud-label">显示名称 (Name)</label>
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="e.g. 理智, 生命值"
                          value={attr.name}
                          onChange={(e) => handleUpdateAttribute(idx, 'name', e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="hud-label">初始默认值</label>
                        <input
                          type="number"
                          className="hud-input"
                          value={attr.default}
                          onChange={(e) => handleUpdateAttribute(idx, 'default', Number(e.target.value))}
                        />
                      </div>

                      <div className="attr-range-row">
                        <div className="form-group">
                          <label className="hud-label">最小值 (Min)</label>
                          <input
                            type="number"
                            className="hud-input"
                            value={attr.min}
                            onChange={(e) => handleUpdateAttribute(idx, 'min', Number(e.target.value))}
                          />
                        </div>
                        <div className="form-group">
                          <label className="hud-label">最大值 (Max)</label>
                          <input
                            type="number"
                            className="hud-input"
                            value={attr.max}
                            onChange={(e) => handleUpdateAttribute(idx, 'max', Number(e.target.value))}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* --- TAB 3: NPC ROSTER --- */}
        {activeTab === 'npcs' && (
          <div className="tab-pane">
            <div className="form-card hud-panel">
              <div className="pane-header-row">
                <div>
                  <h3 className="pane-section-title">🎭 预设 NPC 角色阵容 (Character Templates)</h3>
                  <p className="pane-section-desc">
                    配置故事中具有独立好感度、存活状态以及鲜明性格特征的关键 NPC 角色。
                  </p>
                </div>
                <button
                  type="button"
                  className="hud-button hud-button-blue"
                  onClick={handleAddNpc}
                >
                  ➕ 添加新角色 (NPC)
                </button>
              </div>

              <div className="npc-cards-container">
                {(story.npcTemplates || []).map((npc, idx) => (
                  <div key={idx} className="npc-editor-card">
                    <div className="npc-card-header">
                      <div className="npc-avatar-badge">👤 NPC #{idx + 1}</div>
                      <h4 className="npc-name-heading">{npc.name || '未命名NPC'}</h4>
                      <button
                        type="button"
                        className="attr-delete-btn"
                        onClick={() => handleRemoveNpc(idx)}
                        title="删除该NPC"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="hud-label">NPC ID (唯一标识)</label>
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="e.g. master, doc_k"
                          value={npc.id}
                          onChange={(e) => handleUpdateNpc(idx, 'id', e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                        />
                      </div>
                      <div className="form-group">
                        <label className="hud-label">NPC 姓名 / 称呼</label>
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="e.g. 清虚仙子, 独眼巴克"
                          value={npc.name}
                          onChange={(e) => handleUpdateNpc(idx, 'name', e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-group" style={{ marginTop: '0.5rem' }}>
                      <label className="hud-label">形象设定与人设性格 (Description)</label>
                      <textarea
                        className="hud-input"
                        rows={2}
                        placeholder="描述该角色的外貌、口头禅、性格弱点、与主角的关系以及处事态度..."
                        value={npc.description}
                        onChange={(e) => handleUpdateNpc(idx, 'description', e.target.value)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* --- TAB 4: START NODE --- */}
        {activeTab === 'start' && (
          <div className="tab-pane">
            <div className="form-card hud-panel">
              <h3 className="pane-section-title">🎬 游戏开局第一幕 (Initial Scene & Prompt)</h3>
              <p className="pane-section-desc">
                玩家点击全新开局时展示的第一幕剧情文本、初始所处的时空地点与初始可选择的分支选项。
              </p>

              <div className="form-group">
                <label className="hud-label">
                  开局剧情第一幕叙述 (Opening Text) <span className="field-required">*</span>
                </label>
                <textarea
                  className="hud-input"
                  rows={4}
                  placeholder="描写玩家睁开眼看到的第一幕场景、氛围、身边的NPC以及即将面临的危机或悬念..."
                  value={story.startNode?.text || ''}
                  onChange={(e) => handleStartNodeChange('text', e.target.value)}
                  style={{ lineHeight: '1.6' }}
                />
              </div>

              <div className="form-grid-3" style={{ marginTop: '0.75rem' }}>
                <div className="form-group">
                  <label className="hud-label">初始时间 (Time)</label>
                  <input
                    type="text"
                    className="hud-input"
                    placeholder="e.g. 第1天 清晨 / 暴雨午夜"
                    value={story.startNode?.currentTime || ''}
                    onChange={(e) => handleStartNodeChange('currentTime', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="hud-label">初始地点 (Location)</label>
                  <input
                    type="text"
                    className="hud-input"
                    placeholder="e.g. 歌舞伎町黑诊所 / 青云主峰"
                    value={story.startNode?.currentLocation || ''}
                    onChange={(e) => handleStartNodeChange('currentLocation', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="hud-label">初始任务目标 (Quest Status)</label>
                  <input
                    type="text"
                    className="hud-input"
                    placeholder="e.g. 决定是否接下加密芯片"
                    value={story.startNode?.questStatus || ''}
                    onChange={(e) => handleStartNodeChange('questStatus', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- TAB 5: SILLY TAVERN STYLE SOFT TRIGGERS --- */}
        {activeTab === 'triggers' && (
          <div className="tab-pane triggers-split-layout">
            {/* Left Column: Triggers List */}
            <div className="triggers-sidebar-list hud-panel">
              <div className="pane-header-row">
                <h4 className="sidebar-list-title">⚡️ 软触发器列表</h4>
                <button
                  type="button"
                  className="hud-button hud-button-sm hud-button-blue"
                  onClick={handleAddTrigger}
                >
                  ➕ 新增触发器
                </button>
              </div>

              <div className="trigger-items-container">
                {(story.triggers || []).map((trig, tIdx) => {
                  const isActive = tIdx === activeTriggerIndex;
                  const hasKeywords = trig.conditions?.contains && (
                    Array.isArray(trig.conditions.contains)
                      ? trig.conditions.contains.length > 0
                      : Boolean(trig.conditions.contains)
                  );
                  const hasAttrs = trig.conditions?.attributes && Object.keys(trig.conditions.attributes).length > 0;

                  return (
                    <div
                      key={trig.id || tIdx}
                      className={`trigger-nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => setActiveTriggerIndex(tIdx)}
                    >
                      <div className="trigger-nav-header">
                        <span className="trigger-nav-name">
                          {trig.name || trig.id || `触发器 #${tIdx + 1}`}
                        </span>
                        <span className={`trigger-once-badge ${trig.once ? 'badge-once' : 'badge-repeat'}`}>
                          {trig.once ? '单次' : '常驻'}
                        </span>
                      </div>

                      <div className="trigger-nav-summary">
                        {hasKeywords && <span className="summary-pill pill-keyword">🔑 关键词</span>}
                        {hasAttrs && <span className="summary-pill pill-attr">📊 属性</span>}
                        {trig.conditions?.location && <span className="summary-pill pill-loc">📍 地点</span>}
                        {trig.conditions?.time && <span className="summary-pill pill-time">⏰ 时间</span>}
                      </div>
                    </div>
                  );
                })}

                {(!story.triggers || story.triggers.length === 0) && (
                  <div className="empty-triggers-hint">
                    暂无触发器，点击上方按钮新增一个 SillyTavern 软触发器！
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Trigger Details Editor */}
            <div className="trigger-detail-editor hud-panel">
              {currentTrigger ? (
                <div className="trigger-form-flow">
                  {/* Top Bar for active trigger */}
                  <div className="trigger-card-topbar">
                    <div className="trigger-id-display">
                      <span className="hud-badge">触发器配置 #{activeTriggerIndex + 1}</span>
                    </div>

                    <div className="trigger-card-actions">
                      <button
                        type="button"
                        className="hud-button hud-button-sm"
                        onClick={() => handleDuplicateTrigger(activeTriggerIndex)}
                      >
                        📋 复制该触发器
                      </button>
                      <button
                        type="button"
                        className="hud-button hud-button-sm"
                        style={{ color: 'var(--hud-red)', borderColor: 'var(--hud-red)' }}
                        onClick={() => handleRemoveTrigger(activeTriggerIndex)}
                      >
                        🗑️ 删除
                      </button>
                    </div>
                  </div>

                  {/* Trigger Basic Info */}
                  <div className="form-grid-2" style={{ marginTop: '0.5rem' }}>
                    <div className="form-group">
                      <label className="hud-label">触发器名称 / 备注</label>
                      <input
                        type="text"
                        className="hud-input"
                        placeholder="e.g. 义体过载幻觉 / 遭遇伏击"
                        value={currentTrigger.name || ''}
                        onChange={(e) => handleUpdateActiveTrigger('name', e.target.value)}
                      />
                    </div>

                    <div className="form-group">
                      <label className="hud-label">触发模式 (Once Constraint)</label>
                      <div className="once-toggle-row">
                        <label className="radio-label">
                          <input
                            type="radio"
                            name={`once_${activeTriggerIndex}`}
                            checked={Boolean(currentTrigger.once)}
                            onChange={() => handleUpdateActiveTrigger('once', true)}
                          />
                          <span>🔒 仅触发一次 (Once: true) - 事件触发后不再重复注入</span>
                        </label>
                        <label className="radio-label">
                          <input
                            type="radio"
                            name={`once_${activeTriggerIndex}`}
                            checked={!currentTrigger.once}
                            onChange={() => handleUpdateActiveTrigger('once', false)}
                          />
                          <span>🔄 条件持续满足时重复生效 (Once: false)</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Trigger Conditions Builder (Silly Tavern Core) */}
                  <div className="conditions-master-card">
                    <h4 className="conditions-card-title">🎯 触发条件组 (Conditions)</h4>
                    <p className="conditions-card-desc">
                      当玩家的输入动作、当前所处位置或数值属性满足以下规则时，系统将触发软性上下文注入：
                    </p>

                    {/* 1. Keyword / Contains Tag Input */}
                    <div className="condition-block">
                      <div className="pane-header-row" style={{ marginBottom: '0.35rem' }}>
                        <label className="hud-label" style={{ margin: 0 }}>
                          🔑 触发词 / 包含词 (Contains Keywords - 包含其中任一词即激活)
                        </label>
                        <span className="field-hint" style={{ margin: 0, color: 'var(--hud-blue)' }}>
                          已设置 {currentKeywords.length} 个词
                        </span>
                      </div>

                      <div className="keyword-tags-container">
                        {currentKeywords.map((tag, tagIdx) => (
                          <span key={tagIdx} className="keyword-chip">
                            🏷️ {tag}
                            <button
                              type="button"
                              className="chip-remove"
                              onClick={() => handleRemoveKeywordTag(tag)}
                              title="移除此触发词"
                            >
                              ✕
                            </button>
                          </span>
                        ))}

                        <div className="tag-input-row">
                          <input
                            type="text"
                            className="hud-input tag-input"
                            placeholder="输入关键词（支持逗号分隔多个），按回车或点击添加..."
                            value={keywordInput}
                            onChange={(e) => setKeywordInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddKeywordTag();
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="hud-button hud-button-sm hud-button-blue"
                            onClick={() => handleAddKeywordTag()}
                          >
                            + 添加词
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 2. Attributes Comparison Conditions */}
                    <div className="condition-block" style={{ marginTop: '1rem' }}>
                      <div className="pane-header-row" style={{ marginBottom: '0.4rem' }}>
                        <label className="hud-label" style={{ margin: 0 }}>📊 属性阈值条件 (Attribute Thresholds)</label>
                        <div className="add-attr-cond-dropdown">
                          <select
                            className="hud-select"
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAddAttributeCondition(e.target.value);
                                e.target.value = '';
                              }
                            }}
                            style={{ fontSize: '0.8rem', padding: '0.2rem 0.5rem' }}
                          >
                            <option value="" disabled>+ 添加属性比较条件...</option>
                            {(story.globalAttributes || []).map(a => (
                              <option key={a.key} value={a.key}>
                                {a.name} ({a.key})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="attr-conditions-list">
                        {Object.entries(currentTrigger.conditions?.attributes || {}).map(([attrKey, rule]) => {
                          const targetAttr = story.globalAttributes?.find(a => a.key === attrKey);
                          const op = typeof rule === 'object' && rule !== null
                            ? Object.keys(rule)[0] || '<'
                            : '=';
                          const val = typeof rule === 'object' && rule !== null
                            ? Object.values(rule)[0]
                            : rule;

                          return (
                            <div key={attrKey} className="attr-condition-row">
                              <span className="attr-name-badge">
                                {targetAttr ? targetAttr.name : attrKey}
                              </span>

                              <select
                                className="hud-select attr-op-select"
                                value={op}
                                onChange={(e) => handleUpdateAttrConditionOp(attrKey, e.target.value, val)}
                              >
                                <option value="<">小于 (&lt;)</option>
                                <option value="<=">小于等于 (&lt;=)</option>
                                <option value=">">大于 (&gt;)</option>
                                <option value=">=">大于等于 (&gt;=)</option>
                                <option value="=">等于 (=)</option>
                              </select>

                              <input
                                type="number"
                                className="hud-input attr-val-input"
                                value={val}
                                onChange={(e) => handleUpdateAttrConditionOp(attrKey, op, e.target.value)}
                              />

                              <button
                                type="button"
                                className="attr-delete-btn"
                                onClick={() => handleRemoveAttrCondition(attrKey)}
                                title="删除该属性条件"
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}

                        {Object.keys(currentTrigger.conditions?.attributes || {}).length === 0 && (
                          <div className="condition-empty-text">（未设置属性限制，任何数值均可激活）</div>
                        )}
                      </div>
                    </div>

                    {/* 3. Location & Time Conditions */}
                    <div className="form-grid-2" style={{ marginTop: '1rem' }}>
                      <div className="form-group">
                        <label className="hud-label">📍 地点包含条件 (Location Contains)</label>
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="例如: 歌舞伎町, 藏经阁 (为空则不限地点)"
                          value={currentTrigger.conditions?.location || ''}
                          onChange={(e) => handleUpdateActiveTriggerCondition('location', e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label className="hud-label">⏰ 时间包含条件 (Time Contains)</label>
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="例如: 夜晚, 暴雨, 第3天 (为空则不限时间)"
                          value={currentTrigger.conditions?.time || ''}
                          onChange={(e) => handleUpdateActiveTriggerCondition('time', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  {/* GM Injected Prompt Directive */}
                  <div className="form-group" style={{ marginTop: '1.25rem' }}>
                    <div className="pane-header-row">
                      <label className="hud-label" style={{ color: 'var(--hud-orange)', fontWeight: 'bold' }}>
                        📜 GM 剧情注入指令 (Injected Narrative & Effect Prompt) <span className="field-required">*</span>
                      </label>
                      <span className="field-hint">隐式注入大模型 GM 的剧情演义提示词</span>
                    </div>

                    <textarea
                      className="hud-input"
                      rows={5}
                      placeholder="【突发剧情指令】描写当上述条件满足时，大模型应当如何推演剧情细节与改变属性。例如：'主角理智过低产生严重视觉乱码幻觉，请GM在推导中描写耳鸣与虚弱，并扣除5点理智。'"
                      value={currentTrigger.prompt || ''}
                      onChange={(e) => handleUpdateActiveTrigger('prompt', e.target.value)}
                      style={{ lineHeight: '1.6', borderColor: 'rgba(249, 115, 22, 0.4)' }}
                    />
                  </div>
                </div>
              ) : (
                <div className="trigger-empty-detail">
                  请在左侧选择一个触发器进行编辑，或点击“➕ 新增触发器”。
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- TAB 6: LIVE JSON & DEBUGGING --- */}
        {activeTab === 'json' && (
          <div className="tab-pane">
            <div className="form-card hud-panel">
              <div className="pane-header-row">
                <div>
                  <h3 className="pane-section-title">💻 实时 JSON 编译与调试 (Live JSON View & Sync)</h3>
                  <p className="pane-section-desc">
                    查看当前剧本配置编译后的完整结构化 JSON。你可以直接在此修改并点击“同步修改”，或直接一键复制。
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="hud-button hud-button-sm hud-button-blue"
                    onClick={handleApplyJsonText}
                  >
                    🔄 从下方文本同步回界面
                  </button>
                  <button
                    type="button"
                    className="hud-button hud-button-sm"
                    onClick={() => {
                      navigator.clipboard.writeText(jsonText);
                      showStatus('success', '已复制 JSON 到剪贴板！');
                    }}
                  >
                    📋 复制 JSON
                  </button>
                </div>
              </div>

              {jsonParseError && (
                <div className="creator-banner banner-error" style={{ marginBottom: '0.5rem' }}>
                  ✕ {jsonParseError}
                </div>
              )}

              <textarea
                className="hud-input json-editor-area"
                rows={22}
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.8rem',
                  lineHeight: '1.45',
                  background: '#070a0f',
                  borderColor: '#1e293b'
                }}
              />
            </div>
          </div>
        )}
      </main>

      {/* Sticky Bottom Actions Bar */}
      <footer className="creator-footer-bar">
        <div className="footer-left-info">
          <span className="footer-info-item">
            📖 剧本: <strong>{story.title || '未命名'}</strong> ({story.id || 'no_id'})
          </span>
          <span className="footer-info-item">
            ⚡️ 触发器: <strong>{story.triggers?.length || 0} 个</strong>
          </span>
          <span className="footer-info-item">
            👤 属性: <strong>{story.globalAttributes?.length || 0} 项</strong>
          </span>
        </div>

        <div className="footer-right-buttons">
          <button
            type="button"
            className="hud-button"
            onClick={onClose}
          >
            取消 / 关闭工坊
          </button>
          <button
            type="button"
            className="hud-button hud-button-blue"
            disabled={isSaving}
            onClick={() => handleSaveToServer(false)}
          >
            {isSaving ? '保存中...' : '💾 仅保存到剧本库'}
          </button>
          <button
            type="button"
            className="hud-button hud-button-primary"
            disabled={isSaving}
            onClick={() => handleSaveToServer(true)}
          >
            {isSaving ? '启动中...' : '🚀 保存并立即试玩'}
          </button>
        </div>
      </footer>
    </div>
  );
}

export default StoryCreator;
