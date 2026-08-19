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

