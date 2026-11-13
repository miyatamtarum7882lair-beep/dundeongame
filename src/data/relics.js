// File: src/data/relics.js
// 床に落ちている装身具（その冒険だけ）。拾って着けるまで、呪われているか分からない（拠点の「呪いの目利き」で見抜けることがある）。
//   祝福：小さな得だけ。呪い：大きな得と、代償。呪いは外せない（解呪の札・行商ちゃんで解ける）。
//   効き目（eff）は battle/heroBonus.js の relicEff で合わせる。数値は balance.js の relics
//     attackMul 攻撃力 / comboAdd 連撃率 / noCombo 連撃が起きない / expMul 倒したときの経験値 / drainMul 吸われる MP
//     touchAny 攻撃するたび、この確率でチャームポイントに触れてしまう（どの武器でも） / killDensity 倒すたびに濃さ +
//     spawnMul 援軍の間隔 / stairsAtStart 階に入るとすぐ階段が分かる / pursuerAlways いちばん吸った子が必ず追ってくる（早く）
//     debuffMul 永続デバフ（重なる堕落・負け癖）の効果
//     killHeal 倒すたびに、最大MPのこの割合が戻る / resistAll 全部位の耐性 + / goldMul 拾うお金 / rangeAdd 弓・杖の射程 +
//     densityMul 経験値が濃くなる量 / firstStrike 無傷の子へのダメージ / eliteMul エリートへのダメージ
//     lowMpAttack MP が 3 割以下のときの攻撃 / skillCdMul スキルの待ち時間 / climaxHpMul 絶頂で減る HP
export const RELICS = {
  // ---- 祝福 ----
  luckyBell: { name: '幸運の鈴', icon: '♪', desc: '倒したときの経験値 +15%', eff: { expMul: 1.15 } },
  warmRing: { name: 'ぬくもりの指輪', icon: '◌', desc: '吸われる MP -10%', eff: { drainMul: 0.9 } },
  sharpCharm: { name: '鋭い護符', icon: '◇', desc: '攻撃力 +10%', eff: { attackMul: 1.1 } },
  healEarring: { name: '癒しの耳飾り', icon: '✚', desc: '敵を倒すたびに、最大MPの 5% が戻る', eff: { killHeal: 0.05 } },
  guardBrooch: { name: '守りのブローチ', icon: '⛉', desc: 'すべての部位の耐性 +6', eff: { resistAll: 6 } },
  luckyCat: { name: '招き猫の根付', icon: '¥', desc: '拾うお金 +35%', eff: { goldMul: 1.35 } },
  hawkMonocle: { name: '鷹の目の片眼鏡', icon: '◉', desc: '弓・杖の射程 +1', eff: { rangeAdd: 1 } },
  coolFan: { name: '涼風の扇', icon: '≋', desc: '経験値が濃くなる量 -25%', eff: { densityMul: 0.75 } },
  firstRing: { name: '先手の指輪', icon: '➶', desc: '無傷の敵へのダメージ +35%', eff: { firstStrike: 1.35 } },
  sandGlass: { name: '時の砂時計', icon: '⧗', desc: 'スキルの待ち時間 -30%', eff: { skillCdMul: 0.7 } },
  hunterBadge: { name: '狩人の徽章', icon: '★', desc: 'エリートへのダメージ +30%', eff: { eliteMul: 1.3 } },
  // ---- 呪い（cursed） ----
  cravingBlade: { cursed: true, name: '渇望の刃', icon: '⚔', desc: '攻撃力 ×1.5', cost: '敵を倒すたびに、経験値の濃さ +15', eff: { attackMul: 1.5, killDensity: 15 } },
  clingyHands: { cursed: true, name: '甘える手', icon: '✋', desc: '連撃率 +30%', cost: '攻撃するたび 15% で、敵のチャームポイントに触れてしまう（ダメージ無し。どの武器でも）', eff: { comboAdd: 0.3, touchAny: 0.15 } },
  lovePotion: { cursed: true, name: '惚れ薬の指輪', icon: '♥', desc: '倒したときの経験値 ×1.5', cost: '敵が湧く間隔 ×0.6', eff: { expMul: 1.5, spawnMul: 0.6 } },
  dullArmor: { cursed: true, name: '鈍い鎧', icon: '⛨', desc: '吸われる MP -30%', cost: '連撃が起きない', eff: { drainMul: 0.7, noCombo: true } },
  watcherCollar: { cursed: true, name: '見張られの首輪', icon: '◎', desc: '階に入るとすぐ、階段の場所が分かる', cost: 'その階でいちばん吸った子が、必ず・早く追ってくる', eff: { stairsAtStart: true, pursuerAlways: true } },
  fallBrand: { cursed: true, name: '堕落の烙印', icon: '❣', desc: '攻撃力 ×1.4', cost: '永続デバフ（重なる堕落・負け癖）の効果 ×1.5', eff: { attackMul: 1.4, debuffMul: 1.5 } },
  berserkNeck: { cursed: true, name: '狂戦士の首飾り', icon: '☄', desc: 'MP が 3 割以下のとき、攻撃 ×2', cost: '吸われる MP +20%', eff: { lowMpAttack: 2, drainMul: 1.2 } },
  honeyPot: { cursed: true, name: '蜜壺のペンダント', icon: '❦', desc: '倒したときの経験値 ×1.8', cost: '経験値が濃くなる量 ×1.6', eff: { expMul: 1.8, densityMul: 1.6 } },
  ironMaiden: { cursed: true, name: '鉄の処女', icon: '⛊', desc: 'すべての部位の耐性 +18', cost: '攻撃力 ×0.8', eff: { resistAll: 18, attackMul: 0.8 } },
  sweetShackle: { cursed: true, name: '甘い足枷', icon: '⛓', desc: '吸われる MP -40%', cost: '絶頂で減る HP ×1.6', eff: { drainMul: 0.6, climaxHpMul: 1.6 } },
  goldenCollar: { cursed: true, name: '黄金の首輪', icon: '♛', desc: '拾うお金 ×2.2', cost: '敵が湧く間隔 ×0.7', eff: { goldMul: 2.2, spawnMul: 0.7 } },
  twinRing: { cursed: true, name: '双子の指輪', icon: '∞', desc: '連撃率 +45%', cost: 'すべての部位の耐性 -10', eff: { comboAdd: 0.45, resistAll: -10 } },
  bloodChalice: { cursed: true, name: '血の聖杯', icon: '♆', desc: '敵を倒すたびに、最大MPの 12% が戻る', cost: '攻撃するたび 8% で、敵のチャームポイントに触れてしまう', eff: { killHeal: 0.12, touchAny: 0.08 } },
  glassCannon: { cursed: true, name: '硝子の剣帯', icon: '✧', desc: '攻撃力 ×1.7', cost: '吸われる MP +35%', eff: { attackMul: 1.7, drainMul: 1.35 } },
  shadowVeil: { cursed: true, name: '闇の目隠し', icon: '◐', desc: '無傷の敵へのダメージ ×1.6・エリートへのダメージ ×1.4', cost: '敵が湧く間隔 ×0.75', eff: { firstStrike: 1.6, eliteMul: 1.4, spawnMul: 0.75 } }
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
