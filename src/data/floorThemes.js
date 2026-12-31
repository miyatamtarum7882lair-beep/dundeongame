// File: src/data/floorThemes.js
// 特別な階。階に入るとき、ときどき（balance.floorThemes.chanceByFloor）どれか一つになる。デバッグで決め打ちもできる。
//   ここは名前・説明・どの子が出るか・地形。数値は balance.js の floorThemes、効果は battle/combatFloor.js
import { ENEMIES, ENEMIES_BY_ID } from './enemies.js';
import { COMBOS } from './comboSkills.js';
import { charmAttrsOf } from './charmAttrs.js';
import { SHOOTERS } from './girlShots.js';
import { lineageMembers } from './lineages.js';

const ATTR_FLOOR = { mouth: '口', bust: '胸', hip: '尻', foot: '足', hand: '手' };

/**
 * カジノの階に出るバニー（2026-12-31。利用者：「出る子を決めます」）。繁華街の 8 人。ボスのカジノのバニーは、館で待っているので入れない
 *   前は、作り直しで空になった「まとまり」の表を見ていて、一度も選ばれなかった
 */
export const CASINO_BUNNIES = ['sexyBunny', 'kissBunny', 'meltBunny', 'bigHipBunny', 'pleadBunny', 'backBunny', 'loveBunny', 'clingBunny'];

export const FLOOR_THEMES = {
  kissRain: {
    name: '投げキッスの雨', color: '#ff4f7a', notStages: ['lagoon'],   // 水の都の子は、投げキッスではなく小物を投げる（2026-12-30）
    desc: '飛び道具を使う子だけ。あちこちから飛んでくる',
    species: () => [...SHOOTERS]
  },
  maidManor: {
    name: 'メイド屋敷', color: '#ff8fc4', stages: ['mansion'],   // メイドがそろうのは、夢見の屋敷だけ（2026-12-31）
    desc: 'メイドだけ。呼び鈴で集まる。奥にメイド頭',
    species: () => lineageMembers('maid').filter((id) => !ENEMIES_BY_ID[id].boss)   // 2026-12-31：メイドの系統の子みんな。前は、印のあるメイドさん 1 人だけで、同じ子ばかりの階だった
  },
  bunnyCasino: {
    name: 'バニーズのカジノ', color: '#ffd36b', stages: ['district'],   // バニーがそろうのは、繁華街だけ
    desc: 'バニーだけ。ルーレットのマスで、何かが起きる',
    species: () => [...CASINO_BUNNIES]
  },
  comboTrial: {
    name: '組み合わせ技の試練', color: '#ff4fa3',
    desc: '組み合わせ技を持つ二人組だけ。二人とも倒すと、技が図鑑に載る',
    pairs: 'combo'
  },
  edgeCorridor: {
    name: '寸止めの回廊', color: '#ffb347',
    desc: '焦らしが 2 倍の長さ。抜けると、焦らさせ癖が 1 段浅くなる'
  },
  darkness: {
    name: '暗闇の階', color: '#8a6fb0', notStages: ['meadow', 'district', 'lagoon'],   // ステージ 2 は、夕暮れの野ばら。ステージ 3 は、街区（地下のクラブ・雨の裏通り）が暗い。水の都は、遠くの岸と灯りが見えてこその道えらび（2026-12-30）
    desc: '視界が狭い。濃いほど、匂いで見つかる',
    dark: true
  },
  attrFloor: {
    name: '{attr}の階', color: '#ff7ab8',
    desc: '{attr}がチャームポイントの子だけ。{attr}の耐性が下がる',
    attr: true,
    species: (attr) => ENEMIES.filter((e) => charmAttrsOf(e.id).includes(attr)).map((e) => e.id)
  },
  bigHall: {
    name: '大広間の宴', color: '#ff6fb5',
    desc: '大広間がひとつだけ。最初から全員が見えている',
    layout: 'hall'
  },
  lureFloor: {
    name: '必殺技の印の床', color: '#ffd36b',
    desc: '床の印を踏むと、必殺技を食らう。踏んだ数だけ、冒険の報酬が増える'
  },
  backCorridor: {
    name: '後ろを向いて♡の回廊', color: '#ff7ac8',
    desc: '細い通路ばかり。後ろからの技が、強い',
    layout: 'corridor'
  },
  dojo: {
    name: '先輩と後輩の道場', color: '#9fe3ff',
    desc: '先輩と後輩の組。放っておくと、後輩が強くなる',
    pairs: 'dojo'
  },
  // ---- ステージ 2（甘い香りの草原）だけ（2026-11-23。battle/combatMeadowFloors.js）----
  teaParty: {
    name: '姫のお茶会', color: '#ffb3d9', stages: ['meadow'],
    desc: '階段のそばに、お茶会の席。近づくと、みんなに責められる'
  },
  harvestFest: {
    name: '収穫祭', color: '#ffd36b', stages: ['meadow'],
    desc: 'いちばん搾った子が、強くなる。鐘が鳴ると、みんな集まる'
  },
  duskRoses: {
    name: '夕暮れの野ばら', color: '#ff9a6b', stages: ['meadow'],
    desc: 'だんだん見える範囲が狭くなる。濃いほど、匂いで見つかる'
  },
  // ---- 誘惑して狩る（2026-12-07。battle/combatHunt.js）----
  huntedNight: {
    name: '狩人が狩られる夜', color: '#c58bff',
    desc: '香が効くあいだ、女の子は逃げる。逃げた先に、罠。香が切れると、みんな振り返る'
  }
};

export const FLOOR_THEME_IDS = Object.keys(FLOOR_THEMES);

/** 名前・説明（部位の階は、部位の名前を入れる） */
export function floorThemeLabel(theme) {
  if (!theme) return null;
  const def = FLOOR_THEMES[theme.id];
  if (!def) return null;
  const a = ATTR_FLOOR[theme.attr] ?? '';
  return { name: def.name.replace('{attr}', a), desc: def.desc.replaceAll('{attr}', a), color: def.color };
}

/** 道場に出せる子（2026-12-19）。can：その階に出せる子か */
function dojoIds(can = null) {
  return ENEMIES.filter((e) => !e.npcOnly && !e.boss && (!can || can(e.id))).map((e) => e.id);
}

/** 試練に出せる、固有の二人組（2026-12-19）。can：そのステージに出る子か（ゲストも）。二人とも出る子の組だけ */
function trialCombos(can = null) {
  return can ? COMBOS.filter((c) => c.members.every(can)) : COMBOS;
}

/**
 * その特別な階を作れるか（出てよい子・二人組がいるか・そのステージの階か）。子がそろっていない階は選ばない
 *   2026-12-19：can（そのステージに出る子か）があれば、そのステージに出る子で数える。前は、ほかのステージにだけいる子でも「作れる」になり、
 *   学園・東洋の町で、名前だけの特別な階になっていた（メイド屋敷にメイドがいない・試練に二人組がいない）
 */
function themeAvailable(id, attr, stageId = null, can = null, minKinds = 1) {
  const def = FLOOR_THEMES[id];
  if (def.stages && !def.stages.includes(stageId)) return false;
  if (def.notStages?.includes(stageId)) return false;
  //   「◯◯だけ」：minKinds 種類から（2026-12-31。1〜2 種類しかいないと、同じ子ばかりの階になる）
  if (def.species && def.species(attr).filter((x) => !can || can(x)).length < (can ? minKinds : 1)) return false;
  //   試練：そのステージに、組が 2 つ以上（1 つだけだと、同じ二人ばかりの階になる。学園は、いまはゲストの 1 組だけ）
  if (def.pairs === 'combo' && trialCombos(can).length < (can ? 2 : 1)) return false;
  if (def.pairs === 'dojo' && dojoIds(can).length < 2) return false;
  return true;
}

/** その階に出てよい子（null なら、いつもどおり） */
export function floorThemeSpecies(theme) {
  const def = FLOOR_THEMES[theme?.id];
  if (!def?.species) return null;
  return def.species(theme.attr);
}

/** 二人組の並べ方（固有の組み合わせ技の二人・先輩と後輩）。can：その階に出せる子か（試練は、二人とも出せる組から選ぶ） */
export function floorThemePairs(theme, rnd, can = null) {
  const def = FLOOR_THEMES[theme?.id];
  if (def?.pairs === 'combo') {
    if (!COMBOS.length) return null;
    const r = rnd();   // 乱数は、組が無くても 1 回ひく（階の作りが変わらないように）
    const list = trialCombos(can);
    if (!list.length) return null;
    const c = list[Math.floor(r * list.length)];
    return { members: c.members, comboId: c.id };
  }
  if (def?.pairs === 'dojo') {
    // 2026-12-19：その階に出せる子から選ぶ（前は、全部の子からひいて、出せない子なら、ふつうの二人になっていた）
    const ids = can ? dojoIds(can) : ENEMIES.filter((e) => !e.npcOnly).map((e) => e.id);
    const ra = rnd();
    const rb = rnd();
    if (ids.length < 2) return null;
    const a = ids[Math.floor(ra * ids.length)];
    let b = ids[Math.floor(rb * ids.length)];
    if (b === a) b = ids[(ids.indexOf(a) + 1) % ids.length];
    return { members: [a, b], roles: ['senior', 'junior'] };
  }
  return null;
}

/**
 * 階に入るとき、特別な階にするか。force（デバッグ）があればそれ
 *   can（2026-12-19）：そのステージに出る子か。当てはまる子・二人組のいない特別な階は選ばない
 * @returns {{ id: string, attr?: string } | null}
 */
export function pickFloorTheme(floor, B, rnd, force = null, stageId = null, can = null) {
  const F = B.floorThemes;
  const pickAttr = () => Object.keys(ATTR_FLOOR)[Math.floor(rnd() * 5)];
  if (force && FLOOR_THEMES[force]) return { id: force, ...(FLOOR_THEMES[force].attr ? { attr: pickAttr() } : {}) };
  if (!F.enabled) return null;
  const chance = F.chanceByFloor[Math.min(F.chanceByFloor.length, Math.max(1, floor)) - 1] ?? 0;
  if (rnd() >= chance) return null;
  const attr = pickAttr();
  const ids = FLOOR_THEME_IDS.filter((id) => (F.weights[id] ?? 1) > 0 && themeAvailable(id, attr, stageId, can, F.minKinds));
  const total = ids.reduce((s, id) => s + (F.weights[id] ?? 1), 0);
  let r = rnd() * total;
  for (const id of ids) {
    r -= F.weights[id] ?? 1;
    if (r < 0) return { id, ...(FLOOR_THEMES[id].attr ? { attr } : {}) };
  }
  return null;
}
