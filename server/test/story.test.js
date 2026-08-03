import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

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
