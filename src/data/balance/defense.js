// File: src/data/balance/defense.js
// 防御力（2026-12-29。しくみは battle/defense.js・battle/combatDefense.js、決まりは docs/defense.md。数値は仮）
//   軽くなるのは、削られる我慢だけ。経験値（レベル）を吸われる量・限界の絶頂ゲージ・絶頂で減る HP には、効かない。レベルでは上がらない
//   削られる我慢 ＝ 技の強さ ×（100 + base）/（100 + 防御力）。防御力 100 で、0 のときの半分。base のとき、ちょうど ×1（はじめの強さ）
//   0 より下がると、|防御力| % ずつ多く削られる
export const DEFENSE = {
  defense: {
    base: 20,            // 旅の服（はじめから持っている分）
    min: -80, max: 400,  // 合計の下限・上限
    // 効き目が半分になる技：体に触れない技（視線・声・香り・投げキッス・見せつけ）と、最上位技
    //   数は「無視される割合」。女の子のウェブの「守りをすり抜ける」を足しても、pierceMax まで
    softPierce: 0.5, ultimatePierce: 0.5, pierceMax: 0.8,
    guard: 120,          // 身構えているあいだ（経験値を吸われる量が半分になるのは、いままでどおり battle.guardMul）
    fallPer: -10,        // 堕ち度 1 段ごと
    reason: 20,          // レアスキル「鋼の理性」
    // 防具：傷むほど守りが薄くなる（残りの耐久が 0 に近づくと、wornKeep の割合まで下がる）
    wornKeep: 0.4,
    // 勇者のウェブ：土壇場の守りが効く我慢の割合・勝ちの勢いのターン
    lastAt: 0.25, winTurns: 6,
    // 状態異常「守りくずれ」：重なるほど防御力が下がる。turns ターンごとに 1 つ戻る
    break: { per: 15, max: 3, turns: 7 },
    // 敵の選び方：防御力が base より aboveAt 以上高いと、守りくずしの技・触れない技を選びやすくなる（step ごとに +per、最大 ×max）
    ai: { aboveAt: 30, step: 40, per: 0.25, max: 1.75 }
  }
};
