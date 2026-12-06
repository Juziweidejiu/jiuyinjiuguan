import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseMarkdownStory } from '../utils/storyParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('Verify script files exist and parse correctly', (t) => {
  const storiesDir = path.join(__dirname, '../stories');
  const files = fs.readdirSync(storiesDir).filter(f => f.endsWith('.json'));
  assert.ok(files.length >= 2, 'Should contain at least two stories');

  files.forEach(file => {
    const fileContent = fs.readFileSync(path.join(storiesDir, file), 'utf-8');
    const parsed = JSON.parse(fileContent);
    assert.ok(parsed.id, 'Story ID should exist');
    assert.ok(parsed.title, 'Story title should exist');
    assert.ok(parsed.description, 'Story description should exist');
    assert.ok(Array.isArray(parsed.globalAttributes), 'Global attributes list should exist as array');
    assert.ok(Array.isArray(parsed.npcTemplates), 'NPC templates list should exist as array');
    assert.ok(parsed.startNode, 'Start node should exist');
    assert.ok(parsed.storyNodes, 'Story nodes should exist');
  });
});

test('parseMarkdownStory compiles Markdown script into compliant JSON', () => {
  const md = `---
title: "修仙路"
description: "凡人修仙之旅"
attributes:
  - key: "qi"
    name: "真气"
    default: 10
    min: 0
    max: 100
npcs:
  - id: "master"
    name: "清虚道长"
    description: "领路师父"
    favorability: 40
triggers:
  - id: "low_qi_hallucination"
    once: true
    attr_qi_lt: 20
    location: "幻境"
    keyword: "迷雾"
    prompt: "触发幻觉"
---
## start
这是第一幕。
+ qi: 10
- [进入大殿](--> temple)
- [下山历练](--> mountain)

## temple
大殿空无一人。
- [折返](--> start)
`;

  const parsed = parseMarkdownStory(md);
  assert.strictEqual(parsed.title, "修仙路");
  assert.strictEqual(parsed.description, "凡人修仙之旅");
  assert.strictEqual(parsed.globalAttributes[0].key, "qi");
  assert.strictEqual(parsed.globalAttributes[0].default, 10);
  assert.strictEqual(parsed.npcTemplates[0].id, "master");
  assert.strictEqual(parsed.npcTemplates[0].attributes.favorability.default, 40);
  
  // Triggers assertion
  assert.strictEqual(parsed.triggers.length, 1);
  assert.strictEqual(parsed.triggers[0].id, "low_qi_hallucination");
  assert.strictEqual(parsed.triggers[0].once, true);
  assert.strictEqual(parsed.triggers[0].conditions.location, "幻境");
  assert.strictEqual(parsed.triggers[0].conditions.keyword, "迷雾");
  assert.strictEqual(parsed.triggers[0].conditions.attributes.qi.lt, 20);
  assert.strictEqual(parsed.triggers[0].prompt, "触发幻觉");

  assert.strictEqual(parsed.startNode.text, "这是第一幕。");
  assert.deepStrictEqual(parsed.startNode.effects, { player: { qi: 10 } });
  assert.strictEqual(parsed.startNode.choices[0].text, "进入大殿");
  assert.strictEqual(parsed.startNode.choices[0].nextNodeId, "temple");
  assert.strictEqual(parsed.storyNodes.temple.text, "大殿空无一人。");
  assert.strictEqual(parsed.storyNodes.temple.choices[0].nextNodeId, "start");
});

test('Story API endpoints: GET detail, POST save visual story, and DELETE story', async () => {
  const { default: app } = await import('../index.js');
  
  let server;
  let baseUrl;
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });

  try {
    // 1. GET /api/stories/:id for existing story
    const getRes = await fetch(`${baseUrl}/api/stories/cyberpunk`);
    assert.strictEqual(getRes.status, 200);
    const storyData = await getRes.json();
    assert.strictEqual(storyData.id, 'cyberpunk');
    assert.strictEqual(storyData.title, '赛博朋克：霓虹深处');

    // 2. GET /api/stories/not_exist_story returns 404
    const notFoundRes = await fetch(`${baseUrl}/api/stories/not_exist_story_404`);
    assert.strictEqual(notFoundRes.status, 404);

    // 3. POST /api/stories/save rejects invalid payload
    const invalidRes = await fetch(`${baseUrl}/api/stories/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'invalid id with spaces' })
    });
    assert.strictEqual(invalidRes.status, 400);

    // 4. POST /api/stories/save saves a new visual story
    const testStory = {
      id: 'test_tavern_story',
      title: '测试酒馆故事',
      description: '这是一个通过酒馆可视化UI创建的测试剧本',
      globalAttributes: [
        { key: 'sanity', name: '理智', default: 100, min: 0, max: 100 }
      ],
      npcTemplates: [
        {
          id: 'barkeeper',
          name: '酒保杰克',
          description: '沉默的酒保',
          attributes: { relation: { name: '好感度', default: 50, min: 0, max: 100 } }
        }
      ],
      startNode: {
        text: '你推开酒馆沉重的木门...',
        currentTime: '夜晚',
        currentLocation: '酒馆大厅',
        questStatus: '打探情报',
        choices: [
          { text: '走向吧台' }
        ]
      },
      triggers: [
        {
          id: 'whisper_event',
          once: true,
          conditions: {
            contains: ['低语', '暗号'],
            attributes: { sanity: { '<': 50 } }
          },
          prompt: '角落里的神秘人听到了暗号，向你招手。'
        }
      ]
    };

    const saveRes = await fetch(`${baseUrl}/api/stories/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testStory)
    });
    assert.strictEqual(saveRes.status, 200);
    const saveResult = await saveRes.json();
    assert.strictEqual(saveResult.success, true);
    assert.strictEqual(saveResult.storyId, 'test_tavern_story');

    // Verify it can be retrieved via GET /api/stories/:id
    const verifyGet = await fetch(`${baseUrl}/api/stories/test_tavern_story`);
    assert.strictEqual(verifyGet.status, 200);
    const savedStory = await verifyGet.json();
    assert.strictEqual(savedStory.title, '测试酒馆故事');
    assert.strictEqual(savedStory.triggers.length, 1);
    assert.deepStrictEqual(savedStory.triggers[0].conditions.contains, ['低语', '暗号']);

    // 5. DELETE /api/stories/:id removes the test story
    const deleteRes = await fetch(`${baseUrl}/api/stories/test_tavern_story`, {
      method: 'DELETE'
    });
    assert.strictEqual(deleteRes.status, 200);

    // Verify it is gone
    const verifyDeleted = await fetch(`${baseUrl}/api/stories/test_tavern_story`);
    assert.strictEqual(verifyDeleted.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('jiuyin_mortal story meets FEAT-004 schema, L0/L1, 20-trigger and offline parity contract', async () => {
  const mortalPath = path.join(__dirname, '../stories/jiuyin_mortal.json');
  const mortal = JSON.parse(fs.readFileSync(mortalPath, 'utf-8'));

  assert.strictEqual(mortal.id, 'jiuyin_mortal');
  assert.strictEqual(mortal.title, '问剑九阴：江湖草莽');
  assert.strictEqual(mortal.artProfile, 'jiuyin_3d');
  assert.strictEqual(mortal.enableDossier, true);

  assert.strictEqual(mortal.globalAttributes.length, 10);
  const attrMap = Object.fromEntries(mortal.globalAttributes.map((a) => [a.key, a]));
  assert.strictEqual(attrMap.hp.default, 100);
  assert.strictEqual(attrMap.hp.hardMax, 5000);
  assert.strictEqual(attrMap.injury.default, 0);
  assert.strictEqual(attrMap.neili.default, 0);
  assert.strictEqual(attrMap.neili.hardMax, 5000);
  assert.strictEqual(attrMap.comprehension.default, 5);
  assert.strictEqual(attrMap.comprehension.hardMax, 3000);
  assert.strictEqual(attrMap.silver.default, 2);
  assert.strictEqual(attrMap.gear.default, 0);
  assert.strictEqual(attrMap.gear.hardMax, 2000);
  assert.strictEqual(attrMap.reputation.default, 0);
  assert.strictEqual(attrMap.reputation.hardMax, 10000);
  assert.strictEqual(attrMap.karma.default, 50);
  assert.strictEqual(attrMap.notoriety.default, 0);
  assert.strictEqual(attrMap.notoriety.name, '江湖风声');
  assert.strictEqual(attrMap.jiuyin_pages.default, 0);
  assert.strictEqual(attrMap.jiuyin_pages.hardMax, 9);
  assert.strictEqual(attrMap.jiuyin_pages.hiddenUntilPositive, true);

  assert.strictEqual(mortal.startNode.currentTime, '惊蛰 寅时');
  assert.strictEqual(mortal.startNode.currentLocation, '苏州城郊·暮色之村破庙');
  assert.deepStrictEqual(mortal.startNode.activeNpcs, []);
  assert.strictEqual(mortal.startNode.choices.length, 3);

  assert.strictEqual(mortal.triggers.length, 20);
  const triggerIds = new Set(mortal.triggers.map((t) => t.id));
  assert.strictEqual(triggerIds.size, 20, '20 条触发器 ID 不可重复');

  const L0_L1_BLACKLIST_RE = /灵气|灵力|灵脉|灵石|筑基|炼气|金丹|元婴|化神|渡劫|飞升|法宝|飞剑|雷劫|洞天福地|灵根|叮|宿主|系统面板|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|元宝|钻石|点券|魔力|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|传世|走火入魔|石桥镇|六合行会|天工匠门|芦洲|漕帮|发条木甲|山魈|胶妖|箱魅/;
  const textsToCheck = [
    mortal.title,
    mortal.description,
    mortal.startNode.text,
    mortal.startNode.questStatus,
    ...mortal.startNode.choices.map((c) => c.text),
    ...mortal.triggers.flatMap((t) => [t.name || '', t.prompt || '']),
  ];
  for (const text of textsToCheck) {
    assert.strictEqual(L0_L1_BLACKLIST_RE.test(text), false, `jiuyin_mortal 命中禁用词: ${text.slice(0, 60)}`);
  }

  // 验证 evaluateActiveTriggers 对代表性触发器正确求值
  const { evaluateActiveTriggers } = await import('../index.js');
  const testState = {
    currentLocation: '苏州城郊·暮色之村破庙',
    currentTime: '惊蛰 寅时',
    playerAttributes: { silver: 2, neili: 0, comprehension: 18, jiuyin_pages: 2, notoriety: 50 },
    triggeredEvents: [],
  };
  const { matchedTriggers } = evaluateActiveTriggers(testState, mortal, '止血包扎摸索草垛铁牌并找差事干粮');
  const matchedIds = matchedTriggers.map((t) => t.id);
  assert.ok(matchedIds.includes('mortal_temple_salvage'));
  assert.ok(matchedIds.includes('mortal_penny_pinch'));
  assert.ok(matchedIds.includes('mortal_first_qigan'));
  assert.ok(matchedIds.includes('mortal_palace_guard_hunt'));

  // 验证离线端 defaultStories.js 与服务端一致
  const { DEFAULT_STORIES } = await import('../../client/src/data/defaultStories.js');
  const offlineMortal = DEFAULT_STORIES.find((s) => s.id === 'jiuyin_mortal');
  assert.ok(offlineMortal, 'defaultStories.js 缺少 jiuyin_mortal');
  assert.strictEqual(offlineMortal.title, mortal.title);
  assert.strictEqual(offlineMortal.globalAttributes.length, 10);
  assert.strictEqual(offlineMortal.triggers.length, 20);
  assert.deepStrictEqual(offlineMortal.startNode, mortal.startNode);
});

test('fanren_xiuxian story meets FEAT-005 schema, 10-attr, 14-NPC, 20-trigger, worldClocks and offline parity contract', async () => {
  const fanrenPath = path.join(__dirname, '../stories/fanren_xiuxian.json');
  const fanren = JSON.parse(fs.readFileSync(fanrenPath, 'utf-8'));

  assert.strictEqual(fanren.id, 'fanren_xiuxian');
  assert.strictEqual(fanren.title, '问道凡尘：青松坊市');
  assert.strictEqual(fanren.genre, 'xianxia');
  assert.strictEqual(fanren.enableDossier, true);
  assert.strictEqual(fanren.author, 'L-TRPG Studio');

  assert.strictEqual(fanren.globalAttributes.length, 10);
  const attrMap = Object.fromEntries(fanren.globalAttributes.map((a) => [a.key, a]));
  assert.strictEqual(attrMap.hp.default, 100);
  assert.strictEqual(attrMap.hp.max, 100);
  assert.strictEqual(attrMap.lingli.name, '灵力');
  assert.strictEqual(attrMap.lingli.default, 40);
  assert.strictEqual(attrMap.lingli.max, 40);
  assert.strictEqual(attrMap.lingli.hardMax, 5000);
  assert.strictEqual(attrMap.injury.default, 0);
  assert.strictEqual(attrMap.injury.max, 90);
  assert.strictEqual(attrMap.neili.name, '修为');
  assert.strictEqual(attrMap.neili.default, 10);
  assert.strictEqual(attrMap.neili.max, 300);
  assert.strictEqual(attrMap.comprehension.default, 15);
  assert.strictEqual(attrMap.comprehension.max, 100);
  assert.strictEqual(attrMap.silver.default, 15);
  assert.strictEqual(attrMap.silver.max, 99999);
  assert.strictEqual(attrMap.lifespan.default, 94);
  assert.strictEqual(attrMap.lifespan.max, 110);
  assert.strictEqual(attrMap.reputation.default, 5);
  assert.strictEqual(attrMap.reputation.max, 500);
  assert.strictEqual(attrMap.karma.default, 0);
  assert.strictEqual(attrMap.karma.max, 100);
  assert.strictEqual(attrMap.notoriety.default, 0);
  assert.strictEqual(attrMap.notoriety.max, 100);

  assert.strictEqual(fanren.npcTemplates.length, 14);
  const BANNED_SURNAME_RE = /^(顾|陆|裴|墨|楚|季|洛|慕容|南宫|沈)/;
  for (const npc of fanren.npcTemplates) {
    assert.ok(npc.id && npc.name, 'NPC 须有 id 与 name');
    assert.strictEqual(BANNED_SURNAME_RE.test(npc.name), false, `NPC 命中禁用姓氏: ${npc.name}`);
    assert.ok(npc.tier, `${npc.name} 缺少 tier`);
    assert.ok(npc.sectId, `${npc.name} 缺少 sectId`);
    assert.ok(npc.quirk, `${npc.name} 缺少 quirk`);
    assert.ok(Array.isArray(npc.teachableArts), `${npc.name} 缺少 teachableArts`);
    assert.ok(Array.isArray(npc.lootTags), `${npc.name} 缺少 lootTags`);
    assert.ok(npc.disposition, `${npc.name} 缺少 disposition`);
    assert.ok(npc.status && typeof npc.status === 'object', `${npc.name} 缺少 status`);
    assert.ok(npc.attributes && typeof npc.attributes === 'object', `${npc.name} 缺少 attributes`);
  }

  assert.strictEqual(fanren.startNode.currentLocation, '青松坊市·长租小院');
  assert.strictEqual(fanren.startNode.choices.length, 3);
  assert.ok(fanren.startNode.choices[0].text.includes('木火双灵根'));
  assert.ok(fanren.startNode.choices[1].text.includes('金水双灵根'));
  assert.ok(fanren.startNode.choices[2].text.includes('金土水三灵根'));

  assert.strictEqual(fanren.worldClocks.length, 2);
  assert.strictEqual(fanren.worldClocks[0].segments, 8);
  assert.strictEqual(fanren.worldClocks[1].segments, 10);

  assert.strictEqual(fanren.triggers.length, 20);
  const triggerIds = new Set(fanren.triggers.map((t) => t.id));
  assert.strictEqual(triggerIds.size, 20, '20 条触发器 ID 不可重复');

  const XIANXIA_BLACKLIST_RE = /叮|宿主|系统面板|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|点券|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|走火入魔|[（(]\s*第?\s*\d+\s*[层重阶]\s*[)）]/;
  const textsToCheck = [
    fanren.title,
    fanren.description,
    fanren.startNode.text,
    fanren.startNode.questStatus,
    ...fanren.startNode.choices.map((c) => c.text),
    ...fanren.triggers.flatMap((t) => [t.name || '', t.prompt || '']),
    ...fanren.npcTemplates.flatMap((n) => [n.name, n.description, n.quirk]),
  ];
  for (const text of textsToCheck) {
    assert.strictEqual(XIANXIA_BLACKLIST_RE.test(text), false, `fanren_xiuxian 命中禁用词: ${text.slice(0, 80)}`);
  }

  // 验证 evaluateActiveTriggers 对代表性触发器求值
  const { evaluateActiveTriggers } = await import('../index.js');
  const testState = {
    currentLocation: '青松坊市·长租小院',
    currentTime: '元年 立春',
    playerAttributes: { neili: 10, comprehension: 22, silver: 60, injury: 30, notoriety: 55 },
    triggeredEvents: [],
  };
  const { matchedTriggers } = evaluateActiveTriggers(testState, fanren, '木火双灵根药庐学徒闭关打坐并去早市地摊拍卖清毒抹印');
  const matchedIds = matchedTriggers.map((t) => t.id);
  assert.ok(matchedIds.includes('T01_herb_apprentice'));
  assert.ok(matchedIds.includes('T04_courtyard_meditation'));
  assert.ok(matchedIds.includes('T07_morning_market_find'));
  assert.ok(matchedIds.includes('T09_triennial_mini_auction'));
  assert.ok(matchedIds.includes('T10_detox_meditation'));
  assert.ok(matchedIds.includes('T17_imprint_erasure_fence'));

  // 验证离线端 defaultStories.js 与服务端一致
  const { DEFAULT_STORIES } = await import('../../client/src/data/defaultStories.js');
  const offlineFanren = DEFAULT_STORIES.find((s) => s.id === 'fanren_xiuxian');
  assert.ok(offlineFanren, 'defaultStories.js 缺少 fanren_xiuxian');
  assert.strictEqual(offlineFanren.title, fanren.title);
  assert.strictEqual(offlineFanren.genre, 'xianxia');
  assert.strictEqual(offlineFanren.globalAttributes.length, 10);
  assert.ok(offlineFanren.globalAttributes.some((a) => a.key === 'lingli' && a.default === 40));
  assert.strictEqual(offlineFanren.npcTemplates.length, 14);
  assert.strictEqual(offlineFanren.triggers.length, 20);
  assert.deepStrictEqual(offlineFanren.startNode, fanren.startNode);
  assert.deepStrictEqual(offlineFanren.worldClocks, fanren.worldClocks);
});

test('POST /api/stories/save preserves genre, enableDossier, worldClocks, hardMax, grantDossier and NPC extensions', async () => {
  const { default: app } = await import('../index.js');
  const server = app.listen(0);
  const port = server.address().port;
  const tempId = 'temp_preserve_ext_test';
  try {
    const payload = {
      id: tempId,
      title: '扩展字段保留测试',
      genre: 'xianxia',
      artProfile: 'jiuyin_3d',
      enableDossier: true,
      author: 'QA',
      description: '测试剧本工坊保存时不丢失扩展字段',
      globalAttributes: [
        { key: 'hp', name: '气血', default: 100, min: 0, max: 100, hardMax: 5000, growthSource: '破境' },
        { key: 'secret', name: '暗线', default: 0, min: 0, max: 9, hiddenUntilPositive: true }
      ],
      npcTemplates: [
        { id: 'npc_t1', name: '陈青石', description: '邻居', tier: 'novice', sectId: 'qingshuanggu', quirk: '晒药', teachableArts: ['炼丹'], lootTags: ['黄龙丹'], disposition: 'friendly', status: { '好感度': 65 } }
      ],
      worldClocks: [
        { id: 'clock_test_8', title: '血雾禁地', category: 'opportunity', segments: 8, progress: 0, status: 'active', consequence: '开启禁地' }
      ],
      startNode: { text: '开局', currentTime: '元年', currentLocation: '青松坊市', questStatus: '发育', activeNpcs: [], choices: [{ text: '打坐' }] },
      triggers: [
        { id: 't1', name: '开局', once: true, conditions: { contains: ['打坐'] }, prompt: '开始打坐', grantDossier: { addItems: [{ id: 'tal_1', name: '神行符', qty: 2 }] } }
      ]
    };
    const res = await fetch(`http://127.0.0.1:${port}/api/stories/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.story.genre, 'xianxia');
    assert.strictEqual(data.story.enableDossier, true);
    assert.strictEqual(data.story.artProfile, 'jiuyin_3d');
    assert.strictEqual(data.story.globalAttributes[0].hardMax, 5000);
    assert.strictEqual(data.story.globalAttributes[0].growthSource, '破境');
    assert.strictEqual(data.story.globalAttributes[1].hiddenUntilPositive, true);
    assert.strictEqual(data.story.npcTemplates[0].tier, 'novice');
    assert.strictEqual(data.story.npcTemplates[0].sectId, 'qingshuanggu');
    assert.strictEqual(data.story.worldClocks.length, 1);
    assert.strictEqual(data.story.worldClocks[0].segments, 8);
    assert.deepStrictEqual(data.story.triggers[0].grantDossier, payload.triggers[0].grantDossier);
  } finally {
    await fetch(`http://127.0.0.1:${port}/api/stories/${tempId}`, { method: 'DELETE' }).catch(() => {});
    server.close();
  }
});



