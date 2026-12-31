// File: src/data/comboHome.js
// 組み合わせの「本拠地」（2026-12-10 組み合わせの改革。docs/combo-reform.md）
//   組は、そろうステージでだけ組む。相方を連れてくる（combatSynergy.synergyInvite）・呼び寄せ（combatPlot.schemeTryCall）は、ここを見る
//   迷宮・草原・繁華街・東洋の町・サキュバス学園・水の都：組の全員が、そのステージの子か、そのステージのゲスト（data/stageGuests.js）で、そのステージの子が 1 人以上
//   屋敷：部屋の組（data/mansionRooms.js の MANSION_COMBOS）に入っている組
//   淫魔城：どの組も（2026-12-31：来る子が、そのつど変わる。その地図に、組の子がそろっているときだけ組む。battle/castleCall.js）
//   ボスの組（メイド長・カジノのバニーなど）：ボス戦で組む。どこでも可
import { GIRL_COMBOS } from './girlCombos.js';
import { ENEMIES } from './enemies.js';
import { STAGE_GUESTS } from './stageGuests.js';
import { MANSION_COMBOS } from './mansionRooms.js';

const FIELD = { 1: 'dungeon', 2: 'meadow', 3: 'district', 6: 'east', 7: 'academy', 8: 'lagoon' };
const ROSTER = {};
const BOSS = new Set(), AWAY = new Set();   // AWAY：ふだんは出ない子（召喚の子など）
for (const e of ENEMIES) {
  if (e.boss) BOSS.add(e.id);
  if (e.npcOnly) AWAY.add(e.id);
  if (e.boss || e.npcOnly || !FIELD[e.stage]) continue;
  (ROSTER[FIELD[e.stage]] ??= new Set()).add(e.id);
}
const inMansion = new Set(Object.values(MANSION_COMBOS).flat());

/** 組 id → その組がそろうステージ（ステージの id・'boss'） */
export const COMBO_HOMES = Object.fromEntries(GIRL_COMBOS.map((E) => {
  const at = [];
  for (const [st, roster] of Object.entries(ROSTER)) {
    const guests = STAGE_GUESTS[st]?.girls ?? [];
    if (E.members.every((m) => roster.has(m) || guests.includes(m)) && E.members.some((m) => roster.has(m))) at.push(st);
  }
  if (inMansion.has(E.id)) at.push('mansion');
  if (!E.members.some((m) => BOSS.has(m) || AWAY.has(m))) at.push('brothel');
  if (E.members.some((m) => BOSS.has(m))) at.push('boss');
  return [E.id, at];
}));

/** その組が、そのステージで組めるか（stageId が無い：試合場・テストなどは、どれでも） */
export function comboFormsIn(E, stageId) {
  if (!E) return false;
  if (!stageId) return true;
  const at = COMBO_HOMES[E.id] ?? [];
  return at.includes(stageId) || at.includes('boss');
}
