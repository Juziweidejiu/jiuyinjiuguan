import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  FANREN_WORLD_MAP,
  getStoryWorldMap,
  createInitialMapState,
  sanitizeMapState,
  resolveLocationNode,
  computeSecretSiteStates,
  getNodeAlerts,
  computeTravelEstimate,
  buildWorldMapPromptBlock,
  formatTravelActionText,
} from '../../shared/worldMap.js';
import { reconcileGameStateWithStory } from '../../shared/gameState.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('FANREN_WORLD_MAP 数据契约完整性、零非法词与零 Node/DOM 依赖', () => {
  assert.strictEqual(FANREN_WORLD_MAP.title, '五方山河图');
  assert.strictEqual(FANREN_WORLD_MAP.defaultRegionId, 'region_songchuan');
  assert.strictEqual(FANREN_WORLD_MAP.defaultNodeId, 'node_qingsong');

  // 5 大域
  assert.strictEqual(FANREN_WORLD_MAP.regions.length, 5);
  const regionIds = FANREN_WORLD_MAP.regions.map((r) => r.id);
  assert.deepStrictEqual(regionIds, [
    'region_songchuan',
    'region_kuhai',
    'region_hongyan',
    'region_baiyan',
    'region_gaofeng',
  ]);
  assert.strictEqual(FANREN_WORLD_MAP.regions.filter((r) => r.status === 'open').length, 1);
  assert.strictEqual(FANREN_WORLD_MAP.regions.filter((r) => r.status === 'locked').length, 4);

  // 松川 9 大主节点
  assert.strictEqual(FANREN_WORLD_MAP.nodes.length, 9);
  const nodeIds = new Set(FANREN_WORLD_MAP.nodes.map((n) => n.id));
  assert.strictEqual(nodeIds.size, 9);
  for (const node of FANREN_WORLD_MAP.nodes) {
    assert.strictEqual(node.regionId, 'region_songchuan');
    assert.ok(node.pos[0] >= 0 && node.pos[0] <= 100);
    assert.ok(node.pos[1] >= 0 && node.pos[1] <= 100);
    assert.ok([1, 2, 3].includes(node.auraTier));
    assert.ok(node.realmCeiling?.common && node.realmCeiling?.maxPresent);
  }

  const qingsong = FANREN_WORLD_MAP.nodes.find((n) => n.id === 'node_qingsong');
  assert.strictEqual(qingsong.subLocations.length, 6);
  const laotong = FANREN_WORLD_MAP.nodes.find((n) => n.id === 'node_laotong');
  assert.strictEqual(laotong.defaultDiscovered, false);

  // 14 条双向拓扑边
  assert.strictEqual(FANREN_WORLD_MAP.edges.length, 14);
  for (const edge of FANREN_WORLD_MAP.edges) {
    assert.ok(nodeIds.has(edge.from), `边起点非法: ${edge.from}`);
    assert.ok(nodeIds.has(edge.to), `边终点非法: ${edge.to}`);
    assert.ok(edge.baseTurns >= 1 && edge.baseTurns <= 3);
  }

  // 2 条跨州链接与 4 个动态秘境
  assert.strictEqual(FANREN_WORLD_MAP.crossRegionLinks.length, 2);
  assert.strictEqual(FANREN_WORLD_MAP.secretSites.length, 4);
  assert.deepStrictEqual(
    FANREN_WORLD_MAP.secretSites.map((s) => s.id),
    ['secret_blood_mist', 'secret_ship_market', 'secret_tashan_cave', 'secret_bailu_meadow']
  );

  // 文案红线与零 Node/DOM 依赖静态核验
  const src = fs.readFileSync(path.join(__dirname, '../../shared/worldMap.js'), 'utf8');
  const BLACKLIST_RE = /系统面板|经验值|法力值|血瓶|签到|抽卡|氪金|哥布林|史莱姆|瞳孔骤缩|倒吸一口凉气|桀桀|传送门|副本/;
  assert.strictEqual(BLACKLIST_RE.test(src), false, 'worldMap.js 不得包含网游系统词或廉价 AI 词');
  assert.strictEqual(/\b(process|window|document|require|fs|path)\b/.test(src), false, 'shared/worldMap.js 不得依赖 Node 或 DOM 全局对象');
});

test('getStoryWorldMap 仅对凡人修仙或显式 worldMap 剧本返回舆图，武侠剧本返回 null', () => {
  assert.strictEqual(getStoryWorldMap('fanren_xiuxian'), FANREN_WORLD_MAP);
  assert.strictEqual(getStoryWorldMap({ id: 'fanren_xiuxian' }), FANREN_WORLD_MAP);
  assert.strictEqual(getStoryWorldMap({ id: 'custom_xianxia', genre: 'xianxia' }), FANREN_WORLD_MAP);

  const customMap = { title: '自定义山河图', defaultRegionId: 'r1', defaultNodeId: 'n1', nodes: [], regions: [] };
  assert.strictEqual(getStoryWorldMap({ id: 'custom', worldMap: customMap }), customMap);

  assert.strictEqual(getStoryWorldMap('jiuyin_sandbox'), null);
  assert.strictEqual(getStoryWorldMap('jiuyin_mortal'), null);
  assert.strictEqual(getStoryWorldMap({ id: 'jiuyin_sandbox', genre: 'wuxia' }), null);
  assert.strictEqual(getStoryWorldMap(null), null);
});

test('createInitialMapState 与 sanitizeMapState 兼容老存档并钳制非法数据', () => {
  const init = createInitialMapState(FANREN_WORLD_MAP, '青松坊市·长租小院');
  assert.strictEqual(init.regionId, 'region_songchuan');
  assert.strictEqual(init.nodeId, 'node_qingsong');
  assert.strictEqual(init.subLocation, '外街青瓦小院');
  assert.strictEqual(init.discoveredNodeIds.includes('node_qingsong'), true);
  assert.strictEqual(init.discoveredNodeIds.includes('node_laotong'), false);

  // 老存档为 null 时懒迁移
  const migrated = sanitizeMapState(null, FANREN_WORLD_MAP, '枯藤坞');
  assert.strictEqual(migrated.nodeId, 'node_kuteng');

  // 非法字段过滤 + ephemeralNodes 钳制最多 6 个
  const dirty = {
    regionId: 'region_invalid',
    nodeId: 'node_invalid',
    discoveredNodeIds: ['node_laotong', 'node_fake'],
    discoveredSecretIds: ['secret_tashan_cave', 'secret_fake'],
    secretOpenedAt: { secret_tashan_cave: 5, secret_fake: 10 },
    ephemeralNodes: Array.from({ length: 9 }, (_, i) => ({
      id: `ep_${i}`,
      name: `荒坡${i + 1}`,
      anchorNodeId: 'node_qingsong',
      pos: [120, -10],
    })),
  };
  const cleaned = sanitizeMapState(dirty, FANREN_WORLD_MAP, '盐津口');
  assert.strictEqual(cleaned.regionId, 'region_songchuan');
  assert.strictEqual(cleaned.nodeId, 'node_yanjin');
  assert.strictEqual(cleaned.discoveredNodeIds.includes('node_fake'), false);
  assert.strictEqual(cleaned.discoveredNodeIds.includes('node_laotong'), true);
  assert.deepStrictEqual(cleaned.discoveredSecretIds, ['secret_tashan_cave']);
  assert.deepStrictEqual(cleaned.secretOpenedAt, { secret_tashan_cave: 5 });
  assert.strictEqual(cleaned.ephemeralNodes.length, 6);
  assert.strictEqual(cleaned.ephemeralNodes[0].name, '荒坡4');
  assert.deepStrictEqual(cleaned.ephemeralNodes[0].pos, [96, 4]);
});

test('resolveLocationNode 精确/别名/模糊匹配、秘境归口与临时探索点 FIFO 挂靠', () => {
  const init = createInitialMapState(FANREN_WORLD_MAP, '青松坊市·长租小院');

  // 别名子地标匹配
  const r1 = resolveLocationNode('地下鬼市', FANREN_WORLD_MAP, init);
  assert.strictEqual(r1.matchedNodeId, 'node_qingsong');
  assert.strictEqual(r1.subLocation, '地下鬼市');
  assert.strictEqual(r1.changedNode, false);
  assert.strictEqual(r1.isEphemeral, false);

  // 模糊命中未发现节点（老铜坑）并自动点亮
  const r2 = resolveLocationNode('老铜坑深处矿道', FANREN_WORLD_MAP, r1.nextMapState);
  assert.strictEqual(r2.matchedNodeId, 'node_laotong');
  assert.strictEqual(r2.changedNode, true);
  assert.strictEqual(r2.nextMapState.discoveredNodeIds.includes('node_laotong'), true);

  // 命中发现型秘境名称，自动归口并加入 discoveredSecretIds
  const r3 = resolveLocationNode('塌山旧窟入口', FANREN_WORLD_MAP, r2.nextMapState);
  assert.strictEqual(r3.matchedNodeId, 'node_laotong');
  assert.strictEqual(r3.subLocation, '塌山旧窟');
  assert.strictEqual(r3.isEphemeral, false);
  assert.strictEqual(r3.nextMapState.discoveredSecretIds.includes('secret_tashan_cave'), true);

  // 野外全新地名挂靠 ephemeralNodes，FIFO 上限 6 个
  let state = r3.nextMapState;
  for (let i = 1; i <= 7; i += 1) {
    const res = resolveLocationNode(`无名野崖${i}号`, FANREN_WORLD_MAP, state);
    assert.strictEqual(res.isEphemeral, true);
    assert.strictEqual(res.matchedNodeId, 'node_laotong');
    state = res.nextMapState;
  }
  assert.strictEqual(state.ephemeralNodes.length, 6);
  assert.strictEqual(state.ephemeralNodes[0].name, '无名野崖2号');
  assert.strictEqual(state.ephemeralNodes[5].name, '无名野崖7号');
});

test('computeSecretSiteStates 与 getNodeAlerts 准确计算四类秘境与北境告警', () => {
  const clocksEarly = [
    { id: 'clock_blood_mist', segments: 8, progress: 2, status: 'active' },
    { id: 'clock_demon_invasion', segments: 10, progress: 4, status: 'active' },
  ];
  const sEarly = computeSecretSiteStates(FANREN_WORLD_MAP, null, clocksEarly, 5, '元年 立春');
  assert.strictEqual(sEarly.find((s) => s.id === 'secret_blood_mist').status, 'hidden');
  assert.strictEqual(sEarly.find((s) => s.id === 'secret_ship_market').status, 'hidden');
  assert.strictEqual(sEarly.find((s) => s.id === 'secret_tashan_cave').status, 'hidden');
  assert.strictEqual(sEarly.find((s) => s.id === 'secret_bailu_meadow').status, 'hidden');
  assert.deepStrictEqual(getNodeAlerts(FANREN_WORLD_MAP, clocksEarly), {});

  const clocksMid = [
    { id: 'clock_blood_mist', segments: 8, progress: 4, status: 'active' },
    { id: 'clock_demon_invasion', segments: 10, progress: 5, status: 'active' },
  ];
  const sMid = computeSecretSiteStates(FANREN_WORLD_MAP, null, clocksMid, 10, '元年 处暑');
  assert.strictEqual(sMid.find((s) => s.id === 'secret_blood_mist').status, 'rumored');
  assert.strictEqual(sMid.find((s) => s.id === 'secret_ship_market').status, 'rumored');
  assert.strictEqual(sMid.find((s) => s.id === 'secret_bailu_meadow').status, 'rumored');
  const alertsMid = getNodeAlerts(FANREN_WORLD_MAP, clocksMid);
  assert.strictEqual(alertsMid.node_zhenhan[0].level, 'warning');
  assert.strictEqual(alertsMid.node_zhenhan[0].label, '北境告急');

  const clocksOpen = [
    { id: 'clock_blood_mist', segments: 8, progress: 8, status: 'resolved' },
    { id: 'clock_demon_invasion', segments: 10, progress: 10, status: 'resolved' },
  ];
  const mapState = {
    discoveredSecretIds: ['secret_tashan_cave'],
    secretOpenedAt: { secret_blood_mist: 10, secret_tashan_cave: 10 },
  };
  const sOpen = computeSecretSiteStates(FANREN_WORLD_MAP, mapState, clocksOpen, 13, '二年 白露');
  const blood = sOpen.find((s) => s.id === 'secret_blood_mist');
  assert.strictEqual(blood.status, 'open');
  assert.strictEqual(blood.remainingTurns, 5);
  const ship = sOpen.find((s) => s.id === 'secret_ship_market');
  assert.strictEqual(ship.status, 'open');
  assert.strictEqual(ship.remainingTurns, 3);
  const cave = sOpen.find((s) => s.id === 'secret_tashan_cave');
  assert.strictEqual(cave.status, 'open');
  assert.strictEqual(cave.remainingTurns, 7);
  const meadow = sOpen.find((s) => s.id === 'secret_bailu_meadow');
  assert.strictEqual(meadow.status, 'open');

  const alertsDanger = getNodeAlerts(FANREN_WORLD_MAP, clocksOpen);
  assert.strictEqual(alertsDanger.node_zhenhan[0].level, 'danger');
  assert.strictEqual(alertsDanger.node_zhenhan[0].label, '魔道压境');

  // 超期关闭
  const sClosed = computeSecretSiteStates(FANREN_WORLD_MAP, mapState, clocksOpen, 22, '三年 立冬');
  assert.strictEqual(sClosed.find((s) => s.id === 'secret_blood_mist').status, 'closed');
  assert.strictEqual(sClosed.find((s) => s.id === 'secret_tashan_cave').status, 'closed');
});

test('computeTravelEstimate 最短路与筑基遁速减免', () => {
  const same = computeTravelEstimate(FANREN_WORLD_MAP, 'node_qingsong', 'node_qingsong', 20);
  assert.strictEqual(same.turns, 0);
  assert.strictEqual(same.hops, 0);

  // 炼气期：青松 -> 枯藤(1) -> 镇寒关(3) = 4 回合
  const qiToFort = computeTravelEstimate(FANREN_WORLD_MAP, 'node_qingsong', 'node_zhenhan', 50);
  assert.strictEqual(qiToFort.turns, 4);
  assert.strictEqual(qiToFort.hops, 2);
  assert.deepStrictEqual(qiToFort.pathNodeIds, ['node_qingsong', 'node_kuteng', 'node_zhenhan']);
  assert.strictEqual(qiToFort.maxDangerTier, 2);

  // 筑基期（neili >= 100）：总回合 -1，最低 1
  const foundToFort = computeTravelEstimate(FANREN_WORLD_MAP, 'node_qingsong', 'node_zhenhan', 120);
  assert.strictEqual(foundToFort.turns, 3);
  const foundShort = computeTravelEstimate(FANREN_WORLD_MAP, 'node_qingsong', 'node_kuteng', 120);
  assert.strictEqual(foundShort.turns, 1);

  assert.strictEqual(computeTravelEstimate(FANREN_WORLD_MAP, 'node_qingsong', 'node_unknown', 10), null);
});

test('buildWorldMapPromptBlock 与 formatTravelActionText 输出规范古典文本', () => {
  const mapState = createInitialMapState(FANREN_WORLD_MAP, '青松坊市·长租小院');
  const promptBlock = buildWorldMapPromptBlock(
    {
      currentLocation: '青松坊市·长租小院',
      currentTime: '二年 白露',
      turnCount: 12,
      playerAttributes: { neili: 40 },
      mapState,
      worldClocks: [
        { id: 'clock_blood_mist', segments: 8, progress: 4, status: 'active' },
        { id: 'clock_demon_invasion', segments: 10, progress: 6, status: 'active' },
      ],
    },
    FANREN_WORLD_MAP
  );

  assert.ok(promptBlock.includes('[地理硬约束]'));
  assert.ok(promptBlock.includes('松川·青松坊市·外街青瓦小院'));
  assert.ok(promptBlock.includes('直达邻近：'));
  assert.ok(promptBlock.includes('血雾禁地[近盐津口]'));
  assert.ok(promptBlock.includes('白露药坪[近青霜谷]'));
  assert.ok(promptBlock.includes('镇寒关北境告急'));
  assert.ok(promptBlock.includes('严禁单回合跨非直连节点瞬移'));
  assert.ok(promptBlock.includes('前往秘境须自其邻近节点入内'));
  assert.ok(promptBlock.length < 460, `Prompt 块应保持精炼，当前长度 ${promptBlock.length}`);

  // formatTravelActionText 四类目标
  const aNode = formatTravelActionText(FANREN_WORLD_MAP, 'node_qingsong', 'node_baiyao', { neili: 40 });
  assert.ok(aNode.includes('启程离开青松坊市') && aNode.includes('百药堂') && aNode.includes('2回合'));

  const aSub = formatTravelActionText(FANREN_WORLD_MAP, 'node_qingsong', {
    type: 'subLocation',
    nodeId: 'node_qingsong',
    subLocation: '青松茶楼',
  });
  assert.ok(aSub.includes('青松坊市·青松茶楼'));

  const aSecret = formatTravelActionText(FANREN_WORLD_MAP, 'node_qingsong', {
    type: 'secret',
    id: 'secret_blood_mist',
  });
  assert.ok(aSecret.includes('盐津口') && aSecret.includes('血雾禁地'));

  const aEphemeral = formatTravelActionText(FANREN_WORLD_MAP, 'node_qingsong', {
    type: 'ephemeral',
    name: '断碑古林',
    anchorNodeId: 'node_qingsong',
  });
  assert.ok(aEphemeral.includes('断碑古林'));
});

test('复合地名同步与存档 reconcile 自动对齐 currentLocation 与 mapState', () => {
  const prevMap = createInitialMapState(FANREN_WORLD_MAP, '青松坊市·百药堂青松分铺侧廊');
  const res = resolveLocationNode('血雾禁地外围·枯藤坞幽谷', FANREN_WORLD_MAP, prevMap);
  assert.strictEqual(res.matchedNodeId, 'node_kuteng');
  assert.strictEqual(res.nextMapState.nodeId, 'node_kuteng');
  assert.ok(res.nextMapState.discoveredSecretIds.includes('secret_blood_mist'));

  const reconciled = reconcileGameStateWithStory(
    {
      storyId: 'fanren_xiuxian',
      genre: 'xianxia',
      currentLocation: '血雾禁地外围·枯藤坞幽谷',
      mapState: prevMap,
      playerAttributes: {},
      npcs: {},
    },
    { id: 'fanren_xiuxian', genre: 'xianxia', globalAttributes: [], npcTemplates: [] }
  );
  assert.strictEqual(reconciled.mapState.nodeId, 'node_kuteng');
  assert.ok(reconciled.mapState.discoveredSecretIds.includes('secret_blood_mist'));

  // 进入血雾禁地后，activeSecretId 设为 secret_blood_mist，且 Prompt 明确标为秘境（出口邻近盐津口）
  const enterRes = resolveLocationNode('盐津口·血雾禁地', FANREN_WORLD_MAP, prevMap);
  assert.strictEqual(enterRes.nextMapState.nodeId, 'node_yanjin');
  assert.strictEqual(enterRes.nextMapState.activeSecretId, 'secret_blood_mist');
  const secretPrompt = buildWorldMapPromptBlock(
    {
      currentLocation: '盐津口·血雾禁地',
      mapState: enterRes.nextMapState,
      playerAttributes: { neili: 50 },
      worldClocks: [],
    },
    FANREN_WORLD_MAP
  );
  assert.ok(secretPrompt.includes('松川·血雾禁地（秘境，出口邻近盐津口）'));
});
