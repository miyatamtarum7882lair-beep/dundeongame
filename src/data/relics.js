// File: src/data/relics.js
// 床に落ちている装身具（その冒険だけ）。拾って着けるまで、呪われているか分からない（拠点の「呪いの目利き」で見抜けることがある）。
//   祝福：小さな得だけ。呪い：大きな得と、代償。呪いは外せない（解呪の札・行商ちゃんで解ける）。
//   効き目（eff）は battle/heroBonus.js の relicEff で合わせる。数値は balance.js の relics
//     attackMul 攻撃力 / comboAdd 連撃率 / noCombo 連撃が起きない / expMul 倒したときの経験値 / drainMul 吸われる MP
//     touchAny 攻撃するたび、この確率でチャームポイントに触れてしまう（どの武器でも） / killDensity 倒すたびに濃さ +
//     spawnMul 援軍の間隔 / stairsAtStart 階に入るとすぐ階段が分かる / pursuerAlways いちばん吸った子が必ず追ってくる（早く）
//     debuffMul 永続デバフ（重なる堕落・負け癖）の効果
export const RELICS = {
  // ---- 祝福 ----
  luckyBell: { name: '幸運の鈴', icon: '♪', desc: '倒したときの経験値 +15%', eff: { expMul: 1.15 } },
  warmRing: { name: 'ぬくもりの指輪', icon: '◌', desc: '吸われる MP -10%', eff: { drainMul: 0.9 } },
  sharpCharm: { name: '鋭い護符', icon: '◇', desc: '攻撃力 +10%', eff: { attackMul: 1.1 } },
  // ---- 呪い（cursed） ----
  cravingBlade: { cursed: true, name: '渇望の刃', icon: '⚔', desc: '攻撃力 ×1.5', cost: '敵を倒すたびに、経験値の濃さ +15', eff: { attackMul: 1.5, killDensity: 15 } },
  clingyHands: { cursed: true, name: '甘える手', icon: '✋', desc: '連撃率 +30%', cost: '攻撃するたび 15% で、敵のチャームポイントに触れてしまう（ダメージ無し。どの武器でも）', eff: { comboAdd: 0.3, touchAny: 0.15 } },
  lovePotion: { cursed: true, name: '惚れ薬の指輪', icon: '♥', desc: '倒したときの経験値 ×1.5', cost: '敵が湧く間隔 ×0.6', eff: { expMul: 1.5, spawnMul: 0.6 } },
  dullArmor: { cursed: true, name: '鈍い鎧', icon: '⛨', desc: '吸われる MP -30%', cost: '連撃が起きない', eff: { drainMul: 0.7, noCombo: true } },
  watcherCollar: { cursed: true, name: '見張られの首輪', icon: '◎', desc: '階に入るとすぐ、階段の場所が分かる', cost: 'その階でいちばん吸った子が、必ず・早く追ってくる', eff: { stairsAtStart: true, pursuerAlways: true } },
  fallBrand: { cursed: true, name: '堕落の烙印', icon: '❣', desc: '攻撃力 ×1.4', cost: '永続デバフ（重なる堕落・負け癖）の効果 ×1.5', eff: { attackMul: 1.4, debuffMul: 1.5 } }
};
export const RELIC_IDS = Object.keys(RELICS);
export const BLESSED_IDS = RELIC_IDS.filter((id) => !RELICS[id].cursed);
export const CURSED_IDS = RELIC_IDS.filter((id) => RELICS[id].cursed);

/** 着けている装身具（その冒険だけ）。[{ id }] */
export function relicsOf(run) {
  return (run?.relics ?? []).filter((r) => RELICS[r.id]);
}

/** 呪いを着けているか */
export function hasCurse(run) {
  return relicsOf(run).some((r) => RELICS[r.id].cursed);
}

/** 落ちている装身具を 1 つ作る。cursed：呪われているか。known：見抜けたか（拠点の「呪いの目利き」） */
export function rollRelic(B, persistent, rnd = Math.random) {
  const R = B.relics;
  const cursed = rnd() < R.cursedChance;
  const ids = cursed ? CURSED_IDS : BLESSED_IDS;
  const id = ids[Math.floor(rnd() * ids.length)];
  const known = rnd() < (R.appraisePerLevel ?? 0) * (persistent?.baseUpgrades?.appraise ?? 0);
  return { id, cursed, known };
}
