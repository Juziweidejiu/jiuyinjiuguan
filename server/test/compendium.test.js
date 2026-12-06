import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  MARTIAL_SEED,
  NEIGONG_SEED,
  GEAR_SEED,
  ITEM_SEED,
  normalizeCompendiumName,
  findCompendiumEntry,
  createCompendiumLookup,
  buildCompendiumContextBlock,
} from '../utils/jiuyinCompendium.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVER_COMPENDIUM_PATH = path.join(__dirname, '../utils/jiuyinCompendium.js');
const CLIENT_COMPENDIUM_PATH = path.join(__dirname, '../../client/src/utils/jiuyinCompendium.js');

const L0_L1_BLACKLIST_RE = /灵气|灵力|灵脉|灵石|筑基|炼气|金丹|元婴|化神|渡劫|飞升|法宝|飞剑|雷劫|洞天福地|灵根|叮|宿主|系统面板|任务已发放|奖励已到账|恭喜宿主|签到|抽卡|氪金|属性点|经验值|魂穿|金币|银币|元宝|钻石|点券|魔力|法力值|血瓶|哥布林|史莱姆|超古代|远古文明|失落科技|先祖遗迹|青铜守卫|古代傀儡|瞳孔骤缩|倒吸一口凉气|桀桀|血雾弥漫|脑浆迸裂|嘴角勾起一抹弧度|恐怖如斯|气息暴涨|节节攀升|传世|走火入魔|石桥镇|六合行会|天工匠门|芦洲|漕帮|发条木甲|山魈|胶妖|箱魅/;
const OUT_OF_LORE_RE = /(?:实|虚|架|怒)招|第\s*\d+\s*[层重阶]|[（(]\s*(?:一|二|三|四|五|六|七|八|九)重\s*[)）]|属性|相性|加成/;

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

test('双端典籍库文件内容逐字节一致（SHA256 相同）', () => {
  const serverHash = sha256File(SERVER_COMPENDIUM_PATH);
  const clientHash = sha256File(CLIENT_COMPENDIUM_PATH);
  assert.equal(serverHash, clientHash);
});

test('种子数量、精确 ID、必填字段与已拍板规则完整', () => {
  assert.equal(MARTIAL_SEED.length, 14);
  assert.equal(NEIGONG_SEED.length, 8);
  assert.equal(GEAR_SEED.length, 10);
  assert.equal(ITEM_SEED.length, 10);

  const expectedMartialIds = [
    'luohan_quan', 'damo_staff', 'taiji_quan', 'taiji_jian',
    'xianglong_zhang', 'dagou_bang', 'xuezhai_jian', 'mihun_biao',
    'fenguang_ci', 'shenghuo_ling', 'duanhun_dao', 'dafumo_quan',
    'cuixin_zhang', 'jiuyin_zhua',
  ];
  assert.deepEqual(MARTIAL_SEED.map((m) => m.id), expectedMartialIds);

  const expectedNeigongIds = [
    'ng_jiuyin_zonggang', 'ng_yijin_duangu', 'ng_yijinjing', 'ng_taiji_shengong',
    'ng_huntian_gong', 'ng_hanyu_bingxin', 'ng_shenghuo_shengong', 'ng_qingshan_tuna',
  ];
  assert.deepEqual(NEIGONG_SEED.map((n) => n.id), expectedNeigongIds);

  const yijinDuangu = findCompendiumEntry('neigong', 'ng_yijin_duangu');
  assert.equal(yijinDuangu?.name, '易筋锻骨篇');
  assert.equal(yijinDuangu?.attr, 'taiji');

  for (const art of MARTIAL_SEED) {
    assert.ok(art.id && art.name && art.sect && art.weapon && art.attr && art.summary);
    assert.ok(Array.isArray(art.tags) && art.tags.length > 0);
    assert.ok(art.moves.real.length >= 2, `${art.name} real 招式不足 2 招`);
    assert.ok(art.moves.feint.length >= 1, `${art.name} feint 招式不足`);
    assert.ok(art.moves.parry.length >= 1, `${art.name} parry 招式不足`);
    assert.ok(art.moves.rage.length >= 1, `${art.name} rage 招式不足`);
    for (const slot of ['real', 'feint', 'parry', 'rage']) {
      for (const mv of art.moves[slot]) {
        assert.ok(mv.id && mv.name && mv.summary);
        assert.ok(mv.summary.length <= 24, `${art.name}-${mv.name} 摘要超过24字`);
      }
    }
  }

  for (const ng of NEIGONG_SEED) {
    assert.ok(ng.id && ng.name && ng.sect && ng.attr && ng.summary);
    assert.ok(['yang', 'yin', 'taiji'].includes(ng.attr));
  }

  const gearSlots = new Set(GEAR_SEED.map((g) => g.slot));
  assert.deepEqual([...gearSlots].sort(), ['accessory', 'armor', 'weapon']);
  for (const g of GEAR_SEED) {
    assert.ok(g.id && g.name && g.slot && g.tier && typeof g.gearBonus === 'number' && g.summary);
  }

  const itemCats = new Set(ITEM_SEED.map((i) => i.category));
  assert.deepEqual([...itemCats].sort(), ['consumable', 'curio', 'manual']);
  for (const it of ITEM_SEED) {
    assert.ok(it.id && it.name && it.category && it.effectHint && it.summary);
  }
  assert.equal(findCompendiumEntry('item', '九阴残页手札')?.unique, true);
});

test('全部名称与描述零命中 L0/L1 黑名单及出戏机制词/拼装后缀', () => {
  const texts = [];
  for (const art of MARTIAL_SEED) {
    assert.equal(art.name.includes('·'), false, `武学名含拼接符: ${art.name}`);
    texts.push(art.name, art.summary, ...(art.tags || []));
    for (const slot of ['real', 'feint', 'parry', 'rage']) {
      for (const mv of art.moves[slot]) {
        assert.equal(mv.name.includes('·'), false, `招式名含拼接符: ${mv.name}`);
        texts.push(mv.name, mv.summary);
      }
    }
  }
  for (const ng of NEIGONG_SEED) {
    assert.equal(ng.name.includes('·'), false, `内功名含拼接符: ${ng.name}`);
    texts.push(ng.name, ng.summary, ...(ng.tags || []));
  }
  for (const g of GEAR_SEED) {
    texts.push(g.name, g.summary, ...(g.tags || []));
  }
  for (const it of ITEM_SEED) {
    texts.push(it.name, it.effectHint, it.summary, ...(it.tags || []));
  }

  for (const t of texts) {
    assert.equal(L0_L1_BLACKLIST_RE.test(t), false, `命中 L0/L1 黑名单: ${t}`);
    assert.equal(OUT_OF_LORE_RE.test(t), false, `命中出戏机制词: ${t}`);
  }
});

test('normalizeCompendiumName 与查表函数正确工作', () => {
  assert.equal(normalizeCompendiumName('《太极拳》（第1层）'), '太极拳');
  assert.equal(normalizeCompendiumName('九阴总纲(三重)'), '九阴总纲');
  assert.equal(normalizeCompendiumName('  金创伤药  '), '金创伤药');

  const lookup = createCompendiumLookup();
  assert.equal(lookup.findMartial('太极剑法')?.id, 'taiji_jian');
  assert.equal(lookup.findMartial('《降龙十八掌》(第2层)')?.id, 'xianglong_zhang');
  assert.equal(lookup.findNeigong('ng_taiji_shengong')?.name, '太极神功');
  assert.equal(lookup.findGear('eq_bailian_sword')?.gearBonus, 90);
  assert.equal(lookup.findItem('item_jinchuang')?.name, '金创伤药');
  assert.equal(findCompendiumEntry('unknown', '太极拳'), null);
  assert.equal(findCompendiumEntry('martial', '不存在的武学'), null);
});

test('buildCompendiumContextBlock 门控、空开局与场景精准召回', () => {
  // 非九阴剧本返回空串
  assert.equal(
    buildCompendiumContextBlock({
      storyId: 'cyberpunk',
      gameState: { storyId: 'cyberpunk', currentLocation: '夜之城' },
      playerInput: '洪老七 破庙',
    }),
    '',
  );

  // enableDossier 开关放行
  const enabledCustom = buildCompendiumContextBlock({
    storyId: 'custom_wuxia',
    story: { enableDossier: true },
    gameState: { currentLocation: '金陵·聚文书局' },
    playerInput: '擦拭柜台',
  });
  assert.ok(enabledCustom.includes('【主角当前行囊与已学摘要】'));

  // 空开局输出
  const emptyStart = buildCompendiumContextBlock({
    storyId: 'jiuyin_sandbox',
    gameState: {
      storyId: 'jiuyin_sandbox',
      currentLocation: '金陵·聚文书局',
      playerDossier: {
        martialArts: [],
        neigong: { activeId: null, learned: [] },
        equipment: { weapon: null, armor: null, accessory: null },
        bag: { gears: [], items: [] },
      },
    },
    playerInput: '留铺看书',
  });
  assert.ok(emptyStart.includes('尚未习得任何武学与内功'));
  assert.ok(emptyStart.includes('空手无装备'));
  assert.ok(emptyStart.includes('【当前机缘关联参考典籍】'));
  assert.ok(emptyStart.length <= 420);

  // 场景召回：洪老七 破庙
  const templeBlock = buildCompendiumContextBlock({
    storyId: 'jiuyin_sandbox',
    gameState: { storyId: 'jiuyin_sandbox', currentLocation: '城外破庙' },
    playerInput: '请洪老七喝一杯老酒解围',
  });
  assert.ok(templeBlock.includes('xianglong_zhang') || templeBlock.includes('降龙十八掌'));
  assert.ok(templeBlock.includes('ng_huntian_gong') || templeBlock.includes('混天功'));
  assert.ok(templeBlock.includes('item_zhuyeqing') || templeBlock.includes('竹叶青老酒'));
  assert.equal(OUT_OF_LORE_RE.test(templeBlock), false);
  assert.ok(templeBlock.length <= 420, `破庙上下文超长: ${templeBlock.length}`);

  // 场景召回：周小棠 武当（含 activeNpcs 与已有武学行囊渲染）
  const wudangBlock = buildCompendiumContextBlock({
    storyId: 'jiuyin_sandbox',
    gameState: {
      storyId: 'jiuyin_sandbox',
      currentLocation: '武当紫霄外坡',
      activeNpcs: ['dyn_zhou'],
      npcs: { dyn_zhou: { name: '周小棠', description: '武当小师妹，嗜甜爱吃桂花糖糕' } },
      playerDossier: {
        martialArts: [
          {
            id: 'taiji_quan',
            name: '太极拳',
            layer: 2,
            moves: {
              real: [{ id: 'yunshou_tuibo', name: '云手推波' }],
              feint: [],
              parry: [{ id: 'siliang_boqianjin', name: '四两拨千斤' }],
              rage: [],
            },
          },
        ],
        neigong: {
          activeId: 'ng_qingshan_tuna',
          learned: [{ id: 'ng_qingshan_tuna', name: '青山吐纳诀', layer: 1 }],
        },
        equipment: {
          weapon: { id: 'eq_paper_knife', name: '裁纸短刀', gearBonus: 15 },
          armor: null,
          accessory: null,
        },
        bag: { gears: [], items: [{ id: 'item_osmanthus_cake', name: '桂花糖糕', qty: 2 }] },
      },
    },
    playerInput: '掏出糖糕递过去切磋剑法',
  });
  assert.ok(wudangBlock.includes('青山吐纳诀 一重'));
  assert.ok(wudangBlock.includes('太极拳 二重:云手推波/四两拨千斤'));
  assert.ok(wudangBlock.includes('桂花糖糕×2'));
  assert.ok(wudangBlock.includes('taiji_jian') || wudangBlock.includes('太极剑法'));
  assert.ok(wudangBlock.includes('ng_taiji_shengong') || wudangBlock.includes('太极神功'));
  assert.equal(OUT_OF_LORE_RE.test(wudangBlock), false);
  const refPart = wudangBlock.split('【当前机缘关联参考典籍】')[1] || '';
  assert.ok(refPart.length <= 360, `参考段超长: ${refPart.length}`);
  assert.ok(wudangBlock.length <= 420, `总块超长: ${wudangBlock.length}`);
});
