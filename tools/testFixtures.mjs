// File: tools/testFixtures.mjs
// テスト専用の仮の子。ゲームの名簿（src/data/enemies.js）には入れず、テストの最初に足す。
//   部位の組み合わせなど、仮の子 2 人（kissDevil・thiefChan）だけでは作れない場面を確かめるため
import { ENEMIES, ENEMIES_BY_ID } from '../src/data/enemies.js';
import { B } from '../src/data/balance.js';
import { heroCapacityBonus } from '../src/battle/heroBonus.js';

const FIXTURES = [
  { id: 'fixBust', name: 'テスト用（胸）', attr: 'bust', trial: true, spriteFallback: 'thiefChan.twin_tail',
    normalSkill: 'pafuAttack', bindSkills: ['onechanPafu'], skills: ['sexyPose'], advancedSkill: null, choiceSkill: null },
  { id: 'fixHand', name: 'テスト用（手）', attr: 'hand', trial: true, spriteFallback: 'thiefChan.straight',
    normalSkill: 'normalAttack', bindSkills: [], skills: ['sexyPose'], advancedSkill: null, choiceSkill: null },
  { id: 'fixMouth', name: 'テスト用（口）', attr: 'mouth', trial: true, spriteFallback: 'thiefChan.straight',
    normalSkill: 'kissAttack', bindSkills: ['levelDrainKiss'], skills: ['blowKiss'], advancedSkill: null, choiceSkill: null }
];

/**
 * 特別な階（1 階は 4 回に 1 回）と、はじめの向きを外す。床を平らにしたテストで、startFloor のすぐあとに呼ぶ
 *   なぜ：狩りの夜は防御力 +50、背中を向けていると技の重み ×1.4 …… と、種によって、数や技の選び方が変わる（2026-12-31：種 43 だけ落ちた）
 */
export function plainFloor(exp) {
  exp.save.currentRun.floorTheme = null;
  if (exp.map) exp.map.theme = null;
  if (exp.combat?.buffs) exp.combat.buffs.items = [];
  exp.hero.setDir(1, 0);
}

/**
 * 主人公のとなりで、体の届くます { x, y }。本物の階で、拘束を始めるテストに使う
 *   なぜ：高台の上と下からは拘束できない（combatBind.js の bindReachOk）。となりが高台の種だけ、落ちていた（2026-12-31：種 51・135・143）
 */
export function besideHero(exp) {
  const h = exp.hero;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = h.tx + dx, y = h.ty + dy;
    if (exp.map.isWalkable(x, y) && !exp.units.some((u) => u.tx === x && u.ty === y) && exp.combat.bindReachOk({ tx: x, ty: y })) return { x, y };
  }
  throw new Error('主人公のとなりに、体の届く所が無い');
}

/**
 * 主人公の我慢の最大値を、手で決める（いまの我慢も満タン）。ウェブと拠点の強化の分は「もう足してある」ことにする
 *   なぜ：hero.maxMp だけを書くと、途中でノードを奪われたときの計算し直し（economy.applyBaseStats）で、ウェブの分（+1500）が急に足され、
 *   我慢の割合で決まるもの（限界のとどめ など）が、その種だけ変わる（2026-12-31：種 110）
 */
export function setGauge(save, max) {
  const cap = heroCapacityBonus(save.persistent, B);
  Object.assign(save.currentRun.hero, { mp: max, maxMp: max, upMp: cap.mp, upMana: cap.mana });
}

/** テスト用の子を名簿に足す（何度呼んでもよい） */
export function addFixtureGirls() {
  for (const f of FIXTURES) {
    if (ENEMIES_BY_ID[f.id]) continue;
    ENEMIES.push(f);
    ENEMIES_BY_ID[f.id] = f;
  }
}
