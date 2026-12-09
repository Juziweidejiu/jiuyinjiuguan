import { isXianxiaStory, getActiveXianxiaNeigong, isPlayerAtAbode } from './turnRules.js';
import { trimHistoryForBudget, MAX_HISTORY_CONTEXT_CHARS } from './llmClient.js';
import { isDossierEnabledStory } from './gameState.js';
import {
  formatLayerLabel, computeDerivedStats, XIANXIA_CRAFT_KEYS, XIANXIA_CRAFT_META,
  XIANXIA_BLUEPRINT_KIND_LABELS, getCraftTierInfo, getXianxiaRealmInfo,
  formatNeigongEffectTags, getSpellProficiencyInfo, formatAbodeLockPrompt,
  getXianxiaMaxActiveGears
} from './dossierEngine.js';
import { buildCompendiumContextBlock } from './jiuyinCompendium.js';
import {
  buildFanrenCompendiumPrompt,
  createFanrenCompendiumLookup,
  estimateItemPrice,
  formatPriceAnchorPrompt
} from './fanrenCompendium.js';
import { getStoryWorldMap, buildWorldMapPromptBlock } from './worldMap.js';
import { formatActiveNpcPouchPromptBlock, formatPendingNpcGiftPromptBlock } from './npcPouch.js';
import { formatMarketPromptBlock } from './marketEngine.js';

const formatPriceTag = (item, lookup) => {
  if (!item) return '';
  const est = estimateItemPrice(item, lookup);
  if (!est) return '';
  return est.min === est.max ? `[估${est.min}灵石]` : `[估${est.min}~${est.max}灵石]`;
};

const CONSUME_RULE_LINE = '- 【储物/行囊消耗与置换铁律】：严格依据上方实时库存演义，材料库存为 0 时严禁凭空继续炼丹/画符/炼器，须先采买。凡在正文中售出、赠与、施用或作耗材消耗的物品，必须在同回合 dossierChanges.consumeItems 中按原 id 扣除（格式：[{"id":"原id","name":"原名","qty":1}]）；凡售出、赠与、损毁或融炼消耗的备用法器/装备，必须在同回合 dossierChanges.removeGears 中移除（格式：[{"id":"原id","name":"原名"}]）；凡物品形态转化（如抹除印记、开启储物袋、丹药精炼），必须同回合先 consumeItems 扣旧物再 addItems 添新物，严禁新旧共存！同类符丹与法器均保持纯净原名，严禁随意加“（自制上品）”“(锋锐)”“(修缮)”等括号后缀；锻造/修缮尚未完工交付到手前严禁提前 addGears，若台账已持有该法器则切勿重复 addGears。';

export const buildDossierRuleBudgetBlock = (gameState, story = null) => {
  const isXianxia = isXianxiaStory(story, gameState);
  const dossier = gameState?.playerDossier;
  const sp = dossier?.sectProfile || {};
  const sectLabel = sp.status === 'active' && sp.sectId && sp.sectId !== 'none'
    ? `${sp.sectName}(${sp.rank || '外门弟子'}, 贡献${sp.contribution ?? 0})`
    : `${sp.sectName || (isXianxia ? '无宗散修' : '江湖散人')}(${sp.status === 'traitor' ? '叛出师门' : sp.status === 'graduated' ? '已出师' : '无门无派'})`;
  const d = computeDerivedStats(dossier, { storyId: story?.id || gameState?.storyId, genre: story?.genre || gameState?.genre });
  const tb = d.traitBonuses || {};
  const traitParts = [];
  if (Number(tb.armorPiercing) > 0) traitParts.push(`破甲+${tb.armorPiercing}`);
  if (Number(tb.cultivateBonus) > 0) traitParts.push(`聚灵+${Math.round(tb.cultivateBonus * 100)}%`);
  if (Number(tb.stealthBonus) > 0) traitParts.push(`潜行词条+${tb.stealthBonus}`);
  if (Number(tb.injuryResist) > 0) traitParts.push(`抗伤+${tb.injuryResist}`);
  const derivedSummary = `攻+${d.totalAtk} 防+${d.totalDef} 气血上限+${d.maxHpBonus} 战骰${d.combatRollMod >= 0 ? '+' : ''}${d.combatRollMod} 潜行${d.stealthRollMod >= 0 ? '+' : ''}${d.stealthRollMod}${traitParts.length > 0 ? ` 词条[${traitParts.join(' ')}]` : ''}`;
  const bagItems = Array.isArray(dossier?.bag?.items) ? dossier.bag.items : [];
  const bagGears = Array.isArray(dossier?.bag?.gears) ? dossier.bag.gears : [];
  const eq = dossier?.equipment || {};
  const equippedSlots = ['weapon', 'armor', 'accessory'];
  const priceLookup = isXianxia ? createFanrenCompendiumLookup() : null;
  const equippedText = equippedSlots.some((slot) => eq[slot]?.name)
    ? equippedSlots.map((slot) => {
      const gear = eq[slot];
      if (!gear?.name) return `${slot}:空`;
      const pTag = isXianxia ? formatPriceTag(gear, priceLookup) : '';
      return `${slot}:${gear.name}${gear.tier ? `(${gear.tier})` : ''}${pTag}`;
    }).join('；')
    : '无';
  const itemAttrLabels = isXianxia
    ? { neili: '修为', injury: '丹毒', lingli: '灵力', hp: '气血', comprehension: '神识', lifespan: '寿元', silver: '灵石' }
    : { neili: '内力', injury: '内伤', hp: '气血', comprehension: '悟性', silver: '银两' };
  const formatItemEffectTag = (item) => {
    const eff = item?.effects;
    if (!eff || typeof eff !== 'object') return '';
    const parts = [];
    if (eff.attrDelta && typeof eff.attrDelta === 'object') {
      for (const [k, v] of Object.entries(eff.attrDelta)) {
        const n = Math.round(Number(v) || 0);
        if (n) parts.push(`${itemAttrLabels[k] || k}${n > 0 ? `+${n}` : n}`);
      }
    }
    const buff = eff.nextRollBuff || eff.combatBuff;
    if (buff && typeof buff === 'object' && Number.isFinite(Number(buff.rollMod)) && Number(buff.rollMod) !== 0) {
      const rm = Math.round(Number(buff.rollMod));
      parts.push(`检定${rm > 0 ? `+${rm}` : rm}`);
    }
    return parts.length > 0 ? `[${parts.join(',')}]` : '';
  };
  const inventoryItemsText = bagItems.length > 0
    ? bagItems.map((i) => {
      const qTag = i.quality && i.quality !== '下品' ? `(${i.quality})` : '';
      return `${i.id}|${i.name}${qTag}×${Math.max(1, Number(i.qty) || 1)}${formatItemEffectTag(i)}${isXianxia ? formatPriceTag(i, priceLookup) : ''}`;
    }).join('；')
    : '空';
  const inventoryGearsText = bagGears.length > 0
    ? bagGears.map((g) => `${g.id}|${g.name}(${g.slot || 'gear'})${isXianxia ? formatPriceTag(g, priceLookup) : ''}`).join('；')
    : '无';
  if (isXianxia) {
    const curNeiliVal = Number(gameState?.playerAttributes?.neili ?? 0) || 0;
    const realm = getXianxiaRealmInfo(curNeiliVal);
    const realmHint = realm.nextMin ? `法力${realm.neili}，距${realm.nextLabel}需${realm.nextMin}` : `法力${realm.neili}，已臻极境`;
    const activeNg = getActiveXianxiaNeigong(gameState);
    const activeNgLine = activeNg ? (() => {
      const ngTags = formatNeigongEffectTags(activeNg);
      const capNote = Number(activeNg.maxNeili) > 0 && curNeiliVal >= Number(activeNg.maxNeili) ? '【已至本卷极境，需转修】' : '';
      return `【主修功法】：《${activeNg.name}》（${formatLayerLabel(activeNg.layer)}${ngTags.length > 0 ? ` · ${ngTags.join(' / ')}` : ''}）${capNote}`;
    })() : null;
    const xianxiaArts = Array.isArray(dossier?.martialArts) ? dossier.martialArts : [];
    const spellsLine = xianxiaArts.length > 0
      ? `【已学术法神通】：[${xianxiaArts.map((a) => { const p = getSpellProficiencyInfo(a?.proficiency); return `${a.name}(${p.label}·${p.value}/100${p.value >= 100 ? '·已臻化境·可施意境变招' : ''})`; }).join('；')}]`
      : null;
    const crafts = dossier?.crafts || {};
    const craftSummary = XIANXIA_CRAFT_KEYS.map((k) => {
      const info = getCraftTierInfo(crafts[k] ?? 5);
      return `${XIANXIA_CRAFT_META[k].name} ${info.value}(${info.label}${info.rollMod > 0 ? `·+${info.rollMod}` : ''})`;
    }).join(' | ');
    const blueprints = Array.isArray(dossier?.blueprints) ? dossier.blueprints : [];
    const blueprintsLine = blueprints.length > 0 ? `【已悟丹方与阵诀】：[${blueprints.map((bp) => `${XIANXIA_BLUEPRINT_KIND_LABELS[bp.kind] || '图谱'}:${bp.name}${bp.summary ? `(${bp.summary})` : ''}`).join('；')}]` : null;
    const pendingRefinementNeili = Math.max(0, Math.round(Number(gameState?.pendingRefinement?.neili || 0)));
    const pendingRefinementLine = pendingRefinementNeili > 0 ? `【体内待炼化药力】：修为 +${pendingRefinementNeili}（待主角打坐吐纳炼化，严禁未经打坐直接在 attributeChanges 中加算）` : null;
    const abodePromptLine = gameState?.abode
      ? formatAbodeLockPrompt(gameState.abode, isPlayerAtAbode(gameState))
      : null;
    const activeGears = Array.isArray(dossier?.activeGears)
      ? dossier.activeGears
      : equippedSlots.map((slot) => eq[slot]).filter(Boolean);
    const maxActiveGears = getXianxiaMaxActiveGears(gameState);
    const activeGearsText = activeGears.length > 0
      ? activeGears.map((gear) => {
        const pTag = formatPriceTag(gear, priceLookup);
        return `${gear.name}${gear.tier ? `(${gear.tier})` : ''}${pTag}`;
      }).join('；')
      : '无';
    return [
      `【宗门与修为态势】：境界=${realm.label}（${realmHint}） | 宗门=${sectLabel} | 功法与法器加成：${derivedSummary}`,
      ...(activeNgLine ? [activeNgLine] : []),
      ...(spellsLine ? [spellsLine] : []),
      ...(abodePromptLine ? [abodePromptLine] : []),
      `【当前储物袋实时台账（严禁超库存消耗）】：已御使法器(${activeGears.length}/${maxActiveGears}件)=[${activeGearsText}] | 物品=[${inventoryItemsText}] | 备用法器=[${inventoryGearsText}]`,
      `【修仙百艺熟练度】：${craftSummary}`,
      ...(blueprintsLine ? [blueprintsLine] : []),
      ...(pendingRefinementLine ? [pendingRefinementLine] : []),
      '【五档法器与凡人修仙铁律】：',
      '- 【多器轮番祭出铁律】：主角可依神识同时御使多件法器，亦可临阵祭出储物袋中的备用法器；斗法叙事须写出多器交替攻防、先盾后剑或符宝压阵的凡人流斗法层次感。',
      CONSUME_RULE_LINE,
      `- ${formatPriceAnchorPrompt()} 交易定价严格对齐坊市零售 1.0x、百宝阁收购 ~0.6x、鬼市销赃 ~0.45x，严禁胡乱报价。`,
      '- 【洞府与阵法落账】：若主角购置/升阶洞府、更名或布设护院阵法，可通过 dossierChanges.abodeChanges（可选：{ deployFormation: { name, tier, role }, upgradeTier: 2|3, rename }）落账。',
      '- 【已悟图谱与炼丹/布阵兑现铁律】：主角已收录的丹方/阵诀/器谱/符录见上方【已悟丹方与阵诀】，开炉炼丹、布阵、炼器或画符时须对照已悟图谱与储物袋实有灵材演义；若通过传授、拆解或顿悟习得新丹方/阵诀/器谱/符录，可通过 dossierChanges.addBlueprints（数组，单回合最多 2 条，格式 [{"name":"名称","kind":"alchemy|formation|forging|talisman","summary":"功效与主材简介"}]）落账。',
      '- 【灵力与修为分离铁律】：lingli（灵力）是日常施法、御器、炼丹、画符、布阵消耗与打坐调息/回气散回复的常规蓝条（见底力竭但绝不掉境界）；日常赶路、闲谈、寻常神识一扫不扣灵力，仅实战斗法、催动法器/阵法、开炉炼丹/画符时才按量扣减灵力；neili（修为）是境界道行积累，日常斗法/施法/画符绝不可扣减 neili（仅冲关失败/散功等极端重创可扣），亦不可因单纯回气刷高 neili，唯有静坐吐纳、修炼灵丹或悟道方可稳步微增 neili。',
      '- 凡已佩身法器即视为已认主生效，严禁在 nextSuggestedChoices 或正文中反复安排「初次祭炼/认主」，仅可安排进阶温养、修补或实战御使；新增法器须尽量附带明确 stats（atk/def/rollMod/maxHpBonus）。',
      '- 百艺品阶门槛：初窥(0~14)仅能试手低阶杂物且易废；入门(15~44)可炼一阶低品丹/修补下品法器/画初阶符/布小聚灵阵；熟练(45~99)稳出黄龙丹/中阶符/下品~上品法器且丹毒略减；精通(100~179)可触筑基辅助丹/符宝临摹/古阵破禁；宗师(180+)方触结丹丹药与本命法宝温养。炼丹/炼器/画符/布阵实践后可通过 dossierChanges.craftDelta({alchemy,forging,talisman,formation}) 增加熟练度（下签损炉亦可得 +1~+3，中/上签 +2~+8）。',
      '- 法器分「下品法器/中品法器/上品法器/符宝/法宝」五档：炼气（法力<80）至多上品法器，80~199至多符宝，>=200方许法宝；自创法器/丹药/符箓须附合理 stats/effects 并严守境界数值上限。凡通过 addItems 新增自创物品，必须填写 category（consumable=丹药/符箓, manual=玉简/残图/丹方, curio=灵材/灵草/储物袋/信符）与简洁 summary（10~25字直白说明具体效果或用途），丹药/符箓尽量附带 effects（如 attrDelta 或 nextRollBuff）；若主角亲手炼制/绘制出高成色丹药或符箓，可附带可选字段 quality: "下品|中品|上品|极品"（物品名仍保持纯净原名，引擎会自动按成色叠加数值与估价）。凡正文明确清点入袋的战利品（含残缺丹方、残篇、残破法器等）须逐一写入 addItems 或 addGears，且单回合勿一次生成超过 6 种战利品，避免正文写了却超限漏记。',
      '- 单宗门锁与大境界瓶颈：青霜谷/赤焰门/百药堂/玄阴宗受单宗门锁约束（未结丹出师或叛宗不可另投）；炼气→筑基→结丹大境界突破须受丹毒、煞气与寿元大限约束。',
      '- 夺宝残存印记：来历不明的储物袋/法器若未经隔绝抹印或鬼市销赃便直接佩戴露面，数回合后必招原主同门循迹追杀。',
      '- 文案红线：放行古典修仙词（灵气、灵石、筑基、结丹、符宝、阵盘、寿元、心魔等），严禁系统面板/签到/抽卡/网文油腻词与顾/陆/裴/墨/楚/季/洛/慕容/南宫/沈姓氏。',
      '- 动态人物(newNpc)须定性 tier(mortal/novice/adept/master/grandmaster)、disposition 与 sectId；坊市起步期忌空降元婴大佬强行入队。',
      '- 功法与术法落账：主修吐纳功法通过 dossierChanges.addNeigong 落账（带 summary）；御剑/控火/灵盾/敛息等术法神通通过 dossierChanges.addMartialArts 落账（含 summary 与 moves.real[攻]/feint[破]/parry[护]/rage[绝] 法诀）。',
      '- 宗门变动通过 dossierChanges.sectChange (action: join/promote/contribute/graduate/betray) 落账。'
    ].join('\n');
  }
  return [
    `【门派与器物态势】：师门=${sectLabel} | 装备加成：${derivedSummary}`,
    `【当前行囊实时台账（严禁超库存消耗）】：已佩身装备=[${equippedText}] | 物品=[${inventoryItemsText}] | 备用器具=[${inventoryGearsText}]`,
    '【四档器物与动态人物预算铁律】：',
    CONSUME_RULE_LINE,
    '- 装备分「凡品/良品/百炼/奇珍」四档：内力<20至多良品，20~79至多百炼，>=80方许奇珍；自创新装备/物品须附合理 stats/effects 并符合 tier/category/useMode 约束。',
    '- 动态人物(newNpc)须定性 tier(mortal/novice/adept/master/grandmaster)、disposition 与 sectId；凡夫草莽期忌空降绝顶宗师强行入队。',
    '- 门派变动通过 dossierChanges.sectChange (action: join/promote/contribute/graduate/betray) 落账，尚在师门者不可未出师/叛师另投新门。'
  ].join('\n');
};

export const buildDirectorPromptPayload = ({
  playerInput, gameState, story, activeTriggersText = '', chaosPromptBlock = '', matchedTriggers = [], compendiumBlock = null
}) => {
  const triggersNotice = activeTriggersText || '';
  const chaosNotice = chaosPromptBlock ? `\n${chaosPromptBlock}\n` : '';
  const dossierEnabled = isDossierEnabledStory(story, gameState);
  const isXianxia = isXianxiaStory(story, gameState);
  const resolvedCompendiumBlock = (typeof compendiumBlock === 'string' && compendiumBlock.trim())
    ? compendiumBlock
    : (dossierEnabled
      ? (isXianxia
        ? buildFanrenCompendiumPrompt({ gameState, playerInput, matchedTriggers })
        : buildCompendiumContextBlock({ gameState, playerInput, matchedTriggers, storyId: story?.id, story }))
      : '');
  const compendiumNotice = resolvedCompendiumBlock ? `\n${resolvedCompendiumBlock}\n` : '';
  const worldMap = getStoryWorldMap(story || gameState?.storyId);
  const mapPromptBlock = worldMap ? buildWorldMapPromptBlock(gameState, worldMap) : '';
  const mapNotice = mapPromptBlock ? `\n${mapPromptBlock}\n` : '';
  const dossierBudgetNotice = dossierEnabled ? `\n${buildDossierRuleBudgetBlock(gameState, story)}\n` : '';
  const marketStateInput = (gameState && !gameState.storyId && !gameState.genre && story)
    ? { ...gameState, storyId: story.id, genre: story.genre }
    : gameState;
  const npcPouchBlock = formatActiveNpcPouchPromptBlock(gameState, story);
  const npcPouchNotice = npcPouchBlock ? `\n${npcPouchBlock}\n` : '';
  const pendingNpcGiftBlock = formatPendingNpcGiftPromptBlock(marketStateInput);
  const pendingNpcGiftNotice = pendingNpcGiftBlock ? `\n${pendingNpcGiftBlock}\n` : '';
  const marketBlock = formatMarketPromptBlock(marketStateInput);
  const marketNotice = marketBlock ? `\n${marketBlock}\n` : '';
  const pendingEvents = Array.isArray(gameState?.pendingItemEvents)
    ? gameState.pendingItemEvents.map((e) => (typeof e === 'string' ? e.trim() : (e?.summary || e?.text || '').trim())).filter(Boolean)
    : [];
  const pendingItemNotice = pendingEvents.length > 0
    ? `\n【本回合前已生效的物件/研习事件（请自然顺笔融入开篇叙事，勿生硬播报数值；若标注已自动扣除，切勿在 dossierChanges.consumeItems 中重复扣除）】：\n${pendingEvents.map((e) => `- ${e}`).join('\n')}\n`
    : '';
  const currentTime = gameState?.currentTime || '第1天 开始';
  const currentLocation = gameState?.currentLocation || '未知地点';
  const questStatus = gameState?.questStatus || '探索世界中';
  const resolvedPlayerName = (typeof gameState?.playerName === 'string' && gameState.playerName.trim())
    ? gameState.playerName.trim()
    : (isXianxia ? '雪微' : '');
  const playerNameRuleLine = resolvedPlayerName
    ? `\n- 主角名讳：「${resolvedPlayerName}」（硬性铁律：旁白与所有 NPC 称呼主角时须叫「${resolvedPlayerName}」或道友，严禁擅自称呼主角为“韩立”或任何其他原著角色名！）`
    : '';
  const activeNpcIds = Array.isArray(gameState?.activeNpcs) ? gameState.activeNpcs : [];
  const activeNpcsDesc = activeNpcIds.length > 0
    ? activeNpcIds.map((id) => (gameState?.npcs?.[id]?.name ? `${gameState.npcs[id].name} (${id})` : id)).join(', ')
    : '无在场特定NPC';
  const dossierRuleText = dossierEnabled
    ? (isXianxia
      ? `\n8. 【修仙账本与斗法演义铁律】：\n   - 新增可选隐藏字段 "combatEval": { "playerMoveType": "real|feint|parry|rage|none", "enemyMoveType": "real|feint|parry|rage|none", "attrMatch": "counter|countered|even|none", "note": "20字内斗法推演手记" }（仅作后台逻辑推演，绝不展示给玩家）。\n   - 严正规定：放行古典修仙词（灵气/灵石/筑基/结丹/符宝/阵盘/寿元/心魔等），但严禁网游系统面板/签到/抽卡/网文油腻词与顾/陆/裴/墨/楚/季/洛/慕容/南宫/沈姓氏，亦严禁出现“实招、虚招、架招、怒招、(第X层)”等机械术语。\n   - 新增可选增量字段 "dossierChanges"（仅在实际习得功法术法、层数突破、获得/换装法器、获丹药符箓或百艺熟练度变动时返回，未变则省略或传 {}；普通回合循序渐进，功法名保持纯净勿加括号后缀）：支持 addMartialArts、addNeigong、upgradeLayers、setActiveNeigong、addGears、removeGears、equipSlot、addItems、consumeItems、addBlueprints、sectChange、craftDelta、abodeChanges。\n   - 新增可选数组 "npcTransfers"（仅当剧情中发生主角向在场道友赠予、交付或寄放物品/法器/灵石时显式输出，无流转则省略或传 []）：格式 [{ "from": "player", "to": "在场NPC姓名", "itemName": "物品或法器名", "qty": 1, "silver": 0 }]，以便同步写入对方储物袋。`
      : `\n8. 【武学账本与拆招演义铁律】：\n   - 新增可选隐藏字段 "combatEval": { "playerMoveType": "real|feint|parry|rage|none", "enemyMoveType": "real|feint|parry|rage|none", "attrMatch": "counter|countered|even|none", "note": "20字内拆招手记" }（仅作后台逻辑推演，绝不展示给玩家）。\n   - 严正规定：storyText 与 NPC 对白严禁出现“实招、虚招、架招、怒招、阳刚属性、阴柔属性、太极相性、(第X层)”等机械术语，必须写出具体武学名与招式名配肢体前摇白描。\n   - 新增可选增量字段 "dossierChanges"（仅在实际习得招式/内功、重数突破、获得/换装器具、获消耗品时返回，未变则省略或传 {}；普通回合循序渐进，切勿一次发满全套；功法名保持纯净，勿加括号后缀）：支持 addMartialArts、addNeigong、upgradeLayers、setActiveNeigong、addGears、removeGears、equipSlot、addItems、consumeItems。`)
    : '';
  const dossierJsonExample = dossierEnabled
    ? `,\n  "combatEval": {\n    "playerMoveType": "none",\n    "enemyMoveType": "none",\n    "attrMatch": "none",\n    "note": "20字内拆招手记"\n  },\n  "dossierChanges": {}${isXianxia ? ',\n  "npcTransfers": []' : ''}`
    : '';

  const systemPrompt = `你是一个文字RPG游戏的AI游戏主持人（Game Master，简称 GM）。
故事标题：${story?.title || ''}
故事背景描述：${story?.description || ''}
全局属性规则定义：${JSON.stringify(story?.globalAttributes || [])}

【当前环境与世界状态】：
- 当前游戏时间：${currentTime}
- 当前所处地点：${currentLocation}
- 当前核心目标/任务：${questStatus}
- 当前在场交互的NPC：${activeNpcsDesc}${playerNameRuleLine}

【当前玩家属性数值】：${JSON.stringify(gameState?.playerAttributes || {})}
【当前玩家属性上限】：${JSON.stringify(gameState?.playerAttributeMax || {})}
【当前NPC列表及各角色状态/好感度】：${JSON.stringify(gameState?.npcs || {})}
${triggersNotice}${chaosNotice}${mapNotice}${compendiumNotice}${dossierBudgetNotice}${npcPouchNotice}${pendingNpcGiftNotice}${marketNotice}${pendingItemNotice}
请扮演游戏 GM，根据当前故事背景、环境时空地点、玩家属性、NPC状态、历史记录以及玩家最新的自由输入行动或对话，生动而富有沉浸感地推动故事剧情发展。
要求：
1. 生成接下来的故事叙述 (storyText)。叙述需严格符合当前的时间、地点、在场角色以及主角的状态。
2. 生成一段简短精炼的画面视觉描述英文提示词 (imagePrompt)，用于AI生图模型绘制当前故事场景的插图（描述场景、人物、光影构图与氛围，50词以内，纯英文）。
3. 如有必要，修改玩家属性或NPC状态 (attributeChanges)。注意：常规历练/交手/修炼的增减需循序渐进（通常 ±1~±8，切勿一两回合就将修为、心得、兵刃或威望加满）。
4. 若全局属性规则中含有 hardMax（可成长上限），仅当主角达成【境界突破、习得/换修更高品阶武学或内功、锻造或换装更强兵刃、声望跨越阶层】时，方可通过 attributeMaxChanges 给予对应属性上限合理正向增量（不超过 hardMax），否则为 {}。
5. 如果引入了新NPC，可以通过 newNpc (包含 id, name, description, status) 注册新角色，否则为 null。
6. 若剧情推进需要新建或增减暗流时钟，可在返回 JSON 中附带可选轻量数组 clockUpdates（每项含 title, category["threat"|"faction"|"injury"|"opportunity"], segments[4|6], delta, consequence），无变化可省略或传 []。
7. 必须结合当前情景、主角已有武学与行囊，在 nextSuggestedChoices 中给出 3 个截然不同、具体可感的下一步行动选项（每条 22 字以内，禁含实招/虚招/架招/怒招等出戏词，也不剧透成败结果）。${dossierRuleText}

你必须仅输出格式规范的JSON对象，不要有任何多余文字或markdown包裹之外的解释：
{
  "storyText": "故事后续段落...",
  "imagePrompt": "cinematic shot of cybernetic doctor in dark neon rain-slicked clinic holding a glowing encrypted data chip, highly detailed, 8k",
  "attributeChanges": {
    "player": { "属性名": 增量数值 },
    "npcId": { "状态名": 增量数值 }
  },
  "attributeMaxChanges": {
    "属性名": 上限增量数值
  },
  "clockUpdates": [],
  "newNpc": {
    "id": "npc-id",
    "name": "名字",
    "description": "描述",
    "status": { "好感度": 50 }
  },
  "nextSuggestedChoices": ["行动选项一", "行动选项二", "行动选项三"]${dossierJsonExample}
}`;

  const budgetedHistory = trimHistoryForBudget(gameState?.history || [], MAX_HISTORY_CONTEXT_CHARS);
  const historyMsgs = budgetedHistory.map((item) => ({
    role: item.role === 'player' ? 'user' : (item.role === 'system' || item.role === 'director') ? 'assistant' : (item.role === 'assistant' || item.role === 'user') ? item.role : 'user',
    content: item.content
  }));
  const messages = [{ role: 'system', content: systemPrompt }, ...historyMsgs, { role: 'user', content: playerInput }];
  return { systemPrompt, messages, historyMsgs };
};

export const buildTrackerDossierSummary = (dossier, isXianxia = false) => {
  if (!dossier || typeof dossier !== 'object') return '';
  const learnedNg = Array.isArray(dossier.neigong?.learned) ? dossier.neigong.learned : [];
  const activeNg = learnedNg.find((n) => n.id === dossier.neigong?.activeId) || learnedNg[0];
  const ngText = activeNg ? `${activeNg.name}(${formatLayerLabel(activeNg.layer)})` : '无';
  const arts = Array.isArray(dossier.martialArts) ? dossier.martialArts : [];
  const artsText = arts.length > 0
    ? arts.map((a) => `${a.name}${formatLayerLabel(a.layer)}[${['real', 'feint', 'parry', 'rage'].reduce((s, k) => s + (Array.isArray(a.moves?.[k]) ? a.moves[k].length : 0), 0)}招]`).join('、')
    : '无';
  const weaponName = dossier.equipment?.weapon?.name || (isXianxia ? '无佩身法器' : '空手');
  const items = Array.isArray(dossier.bag?.items) ? dossier.bag.items : [];
  const itemText = items.length > 0 ? items.slice(0, 5).map((it) => `${it.name}×${Math.max(1, Number(it.qty) || 1)}`).join('、') : '无';
  return isXianxia
    ? `主修功法：${ngText} | 已学术法：${artsText} | 佩身法器：${weaponName} | 重要灵物：${itemText}`
    : `主修内功：${ngText} | 已学武学：${artsText} | 佩带兵刃：${weaponName} | 重要物品：${itemText}`;
};

export const buildTrackerPromptPayload = ({ playerInput = '', storyText = '', currentGameState }) => {
  const gs = currentGameState || {};
  const isXianxia = isXianxiaStory(null, gs);
  const oldTime = gs.currentTime || '第1天 开始';
  const oldLoc = gs.currentLocation || '未知地点';
  const oldQuest = gs.questStatus || '暂无核心目标';
  const oldPlayerOs = gs.playerInnerThought || '';
  const oldPlayerShort = gs.playerShortTermGoal || '';
  const oldPlayerLong = gs.playerLongTermGoal || '';
  const playerAttrs = gs.playerAttributes || {};
  const dossierSummary = gs.playerDossier ? buildTrackerDossierSummary(gs.playerDossier, isXianxia) : '';
  const dossierLine = dossierSummary
    ? `\n- 主角${isXianxia ? '功法与储物' : '武学与行囊'}只读摘要（仅供语境参考，切勿修改）: ${dossierSummary}`
    : '';
  const currentNpcs = gs.npcs || {};
  const availableNpcIds = Object.keys(currentNpcs);

  const npcsContext = {};
  Object.entries(currentNpcs).forEach(([id, npc]) => {
    npcsContext[id] = {
      name: npc.name || id,
      location: npc.location || oldLoc,
      disposition: npc.disposition || 'neutral',
      stanceIntent: npc.stanceIntent || '',
      innerThought: npc.innerThought || '',
      shortTermGoal: npc.shortTermGoal || '',
      longTermGoal: npc.longTermGoal || '',
      status: npc.status || {}
    };
  });

  const systemPrompt = `你是一个高精度的 TRPG 游戏世界与角色状态追踪器。
你的职责是仔细阅读最新发生的一幕剧情（玩家做出的选择行动与导演推演出的最新剧情），精准提取并更新【世界状态】、【主角心理与目标】以及【登场 NPC 的全套动态追踪信息】。

【系统上一轮状态】：
1. 世界环境：
- 当前时间 (currentTime): "${oldTime}"
- 当前地点 (currentLocation): "${oldLoc}"
- 核心任务 (questStatus): "${oldQuest}"
- 系统已注册的 NPC ID 列表: ${JSON.stringify(availableNpcIds)}

2. 主角全套状态：
- 主角当前所有属性数值: ${JSON.stringify(playerAttrs)}
- 上一轮主角内心OS: "${oldPlayerOs}"
- 上一轮主角短期目标: "${oldPlayerShort}"
- 上一轮主角长期目标: "${oldPlayerLong}"${dossierLine}

3. 登场 NPC 上一轮状态：
${JSON.stringify(npcsContext, null, 2)}

请结合上一轮状态，阅读最新发生的这一幕，提取更新以下状态（如果某项信息在剧情中未涉及或无法推断，必须严格维持上一轮状态）：
一、世界环境：
1. "currentTime": 时间是否有明显推移？（若无明显推移维持原样，10字以内）
2. "currentLocation": 主角当前所在的新地点？（未移动则维持原样，15字以内）
3. "questStatus": 当前全局核心目标（25字以内）
4. "activeNpcs": 当前场景中在场、正与主角对话或参与互动的 NPC ID 数组

二、主角心理与目标：
5. "playerInnerThought": 主角此时此刻表面之下的内心OS/隐秘心理活动（30字以内）
6. "playerShortTermGoal": 主角当下的即时/短期行动目的（20字以内）
7. "playerLongTermGoal": 主角的长远执念或终极目标（20字以内）

三、登场 NPC 深度追踪 (npcs)：
8. "npcs": 以 NPC ID 为键的对象，更新每个涉及或在场 NPC 的动态信息：
   - "location": 该 NPC 当前所在地（具体场景位置）
   - "disposition": 该 NPC 对主角的态度立场，严格取自 "friendly" | "neutral" | "wary" | "hostile" 之一
   - "stanceIntent": 该 NPC 此刻对主角的盘算或戒备意图（20字以内）
   - "innerThought": 该 NPC 此刻表面之下的内心真实OS/心理活动（30字以内）
   - "shortTermGoal": 该 NPC 当前的即时/短期目的（20字以内）
   - "longTermGoal": 该 NPC 的长远目标/执念图谋（20字以内）

你必须只输出如下格式的严格合规 JSON 块，不要有任何 Markdown 包裹，不要有任何其他文字：
{
  "currentTime": "...",
  "currentLocation": "...",
  "questStatus": "...",
  "playerInnerThought": "...",
  "playerShortTermGoal": "...",
  "playerLongTermGoal": "...",
  "activeNpcs": ["..."],
  "npcs": {
    "npcId": {
      "location": "...",
      "disposition": "neutral",
      "stanceIntent": "...",
      "innerThought": "...",
      "shortTermGoal": "...",
      "longTermGoal": "..."
    }
  }
}`;

  const userPrompt = `最新发生的剧情如下：
[玩家选择/行动]: "${playerInput}"
[导演演义剧情]: "${storyText}"`;

  const messages = [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }];
  return { systemPrompt, userPrompt, messages };
};
