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
    targetNodeId: "hallucination_node"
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
  assert.strictEqual(parsed.triggers[0].targetNodeId, "hallucination_node");

  assert.strictEqual(parsed.startNode.text, "这是第一幕。");
  assert.deepStrictEqual(parsed.startNode.effects, { player: { qi: 10 } });
  assert.strictEqual(parsed.startNode.choices[0].text, "进入大殿");
  assert.strictEqual(parsed.startNode.choices[0].nextNodeId, "temple");
  assert.strictEqual(parsed.storyNodes.temple.text, "大殿空无一人。");
  assert.strictEqual(parsed.storyNodes.temple.choices[0].nextNodeId, "start");
});
