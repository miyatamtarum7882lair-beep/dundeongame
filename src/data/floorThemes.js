// File: src/data/floorThemes.js
// 特別な階。階に入るとき、ときどき（balance.floorThemes.chanceByFloor）どれか一つになる。デバッグで決め打ちもできる。
//   ここは名前・説明・どの子が出るか・地形。数値は balance.js の floorThemes、効果は battle/combatFloor.js
import { ENEMIES } from './enemies.js';
import { ENEMY_GROUPS } from './enemyGroups.js';
import { COMBOS } from './comboSkills.js';
import { charmAttrsOf } from './charmAttrs.js';
import { SHOOTERS } from './girlShots.js';

const ATTR_FLOOR = { mouth: '口', bust: '胸', hip: '尻', foot: '足', hand: '手' };

export const FLOOR_THEMES = {
  kissRain: {
    name: '投げキッスの雨', color: '#ff4f7a',
    desc: 'リアルタイムの遠距離攻撃をする子だけが出る。あちこちから飛んでくる。向き（正面・背後・左右）に気をつけて',
    species: () => [...SHOOTERS]
  },
  maidManor: {
    name: 'メイド屋敷', color: '#ff8fc4', notStages: ['meadow'],   // ステージ 2 にはメイドがいない（姫のお茶会が代わり）
    desc: 'メイドだけの屋敷。呼び鈴で集まり、組み合わせ技が起きやすい。最奥にメイド長が待っている',
    species: () => ENEMIES.filter((e) => e.maid).map((e) => e.id)
  },
  bunnyCasino: {
    name: 'バニーズのカジノ', color: '#ffd36b',
    desc: 'バニーだけのカジノ。ルーレットのマスを踏むと、何かが起きる（当たれば雪辱ポイント）',
    species: () => ENEMY_GROUPS.bunny?.members ?? []
  },
  comboTrial: {
    name: '組み合わせ技の試練', color: '#ff4fa3',
    desc: '固有の組み合わせ技を持つ二人組だけが出る。二人とも倒すと、その技が図鑑に載る',
    pairs: 'combo'
  },
  edgeCorridor: {
    name: '寸止めの回廊', color: '#ffb347',
    desc: '焦らしが2倍の長さ。抜けると、焦らさせ癖が1段浅くなる'
  },
  darkness: {
    name: '暗闇の階', color: '#8a6fb0', notStages: ['meadow', 'district'],   // ステージ 2 は、夕暮れの野ばら。ステージ 3 は、街区（地下のクラブ・雨の裏通り）が暗い
    desc: '視界が狭い。経験値が濃いほど、匂いで見つかりやすい',
    dark: true
  },
  attrFloor: {
    name: '{attr}の階', color: '#ff7ab8',
    desc: '{attr}がチャームポイントの子だけ。{attr}の耐性が下がっている。抜けると、{attr}の耐性が少し戻る',
    attr: true,
    species: (attr) => ENEMIES.filter((e) => charmAttrsOf(e.id).includes(attr)).map((e) => e.id)
  },
  bigHall: {
    name: '大広間の宴', color: '#ff6fb5',
    desc: '仕切りのない大広間がひとつだけ。最初から全員が見えていて、こすり合わせがあちこちで始まる',
    layout: 'hall'
  },
  lureFloor: {
    name: '必殺技の印の床', color: '#ffd36b',
    desc: '床のあちこちに必殺技の印。踏むと近くの子の必殺技を食らうが、踏んだ数だけ帰りに雪辱ポイント'
  },
  backCorridor: {
    name: '後ろを向いて♡の回廊', color: '#ff7ac8',
    desc: '細い通路ばかり。何人かが後ろからついてくる。後ろからの技が来やすく、強い',
    layout: 'corridor'
  },
  dojo: {
    name: '先輩と後輩の道場', color: '#9fe3ff',
    desc: '先輩と後輩が組で出る。放っておくと、後輩が目の前で教わって、どんどん強くなる',
    pairs: 'dojo'
  },
  // ---- ステージ 2（甘い香りの草原）だけ（2026-11-23。battle/combatMeadowFloors.js）----
  teaParty: {
    name: '姫のお茶会', color: '#ffb3d9', stages: ['meadow'],
    desc: '階段のそばに、お茶会の席。姫の分身とお客の子が座って待っている。席のそばにいると、みんなの「お茶うけ」にされる'
  },
  harvestFest: {
    name: '収穫祭', color: '#ffd36b', stages: ['meadow'],
    desc: '女の子たちが、主人公から搾った量を競う。いちばんの子は収穫の女王（吸う量が増える）。ときどき鐘が鳴って、みんな集まってくる'
  },
  duskRoses: {
    name: '夕暮れの野ばら', color: '#ff9a6b', stages: ['meadow'],
    desc: 'だんだん日が暮れて、見える範囲が狭くなる。濃いほど匂いで見つかり、野ばらの香りも濃くなっていく'
  },
  // ---- 誘惑して狩る（2026-12-07。battle/combatHunt.js）----
  huntedNight: {
    name: '狩人が狩られる夜', color: '#c58bff',
    desc: '抑制の香が効いているあいだ、女の子は怖がって逃げる。逃げた先には、通りすがりの誰かが仕掛けた罠。香が切れると、みんな振り返る'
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

/** その特別な階を作れるか（出てよい子・二人組がいるか・そのステージの階か）。子がそろっていない階は選ばない */
function themeAvailable(id, attr, stageId = null) {
  const def = FLOOR_THEMES[id];
  if (def.stages && !def.stages.includes(stageId)) return false;
  if (def.notStages?.includes(stageId)) return false;
  if (def.species && def.species(attr).length === 0) return false;
  if (def.pairs === 'combo' && COMBOS.length === 0) return false;
  if (def.pairs === 'dojo' && !ENEMIES.some((e) => !e.npcOnly)) return false;
  return true;
}

/** その階に出てよい子（null なら、いつもどおり） */
export function floorThemeSpecies(theme) {
  const def = FLOOR_THEMES[theme?.id];
  if (!def?.species) return null;
  return def.species(theme.attr);
}

/** 二人組の並べ方（固有の組み合わせ技の二人・先輩と後輩） */
export function floorThemePairs(theme, rnd) {
  const def = FLOOR_THEMES[theme?.id];
  if (def?.pairs === 'combo') {
    if (!COMBOS.length) return null;
    const c = COMBOS[Math.floor(rnd() * COMBOS.length)];
    return { members: c.members, comboId: c.id };
  }
  if (def?.pairs === 'dojo') {
    const ids = ENEMIES.filter((e) => !e.npcOnly).map((e) => e.id);
    if (!ids.length) return null;
    const a = ids[Math.floor(rnd() * ids.length)];
    let b = ids[Math.floor(rnd() * ids.length)];
    if (b === a) b = ids[(ids.indexOf(a) + 1) % ids.length];
    return { members: [a, b], roles: ['senior', 'junior'] };
  }
  return null;
}

/**
 * 階に入るとき、特別な階にするか。force（デバッグ）があればそれ
 * @returns {{ id: string, attr?: string } | null}
 */
export function pickFloorTheme(floor, B, rnd, force = null, stageId = null) {
  const F = B.floorThemes;
  const pickAttr = () => Object.keys(ATTR_FLOOR)[Math.floor(rnd() * 5)];
  if (force && FLOOR_THEMES[force]) return { id: force, ...(FLOOR_THEMES[force].attr ? { attr: pickAttr() } : {}) };
  if (!F.enabled) return null;
  const chance = F.chanceByFloor[Math.min(F.chanceByFloor.length, Math.max(1, floor)) - 1] ?? 0;
  if (rnd() >= chance) return null;
  const attr = pickAttr();
  const ids = FLOOR_THEME_IDS.filter((id) => (F.weights[id] ?? 1) > 0 && themeAvailable(id, attr, stageId));
  const total = ids.reduce((s, id) => s + (F.weights[id] ?? 1), 0);
  let r = rnd() * total;
  for (const id of ids) {
    r -= F.weights[id] ?? 1;
    if (r < 0) return { id, ...(FLOOR_THEMES[id].attr ? { attr } : {}) };
  }
  return null;
}
