// File: src/battle/expDrain.js
/**
 * 主人公の経験値を減らす。足りなければレベルが下がる（レベルアップの逆）。
 * レベルが下がるたび、我慢の最大値も戻す。魔力はレベルに依存しない。
 *
 * @param {{level:number, exp:number, mp:number, maxMp:number}} hs
 * @param {number} amount 失う経験値
 * @param {{needFn:(level:number)=>number, levelUp:{mp:number}, minLevel?:number}} opt
 * @returns {{lost:number, levelsLost:number, atFloor:boolean}}
 */
export function loseHeroExp(hs, amount, { needFn, levelUp, minLevel = 1 }) {
  let left = Math.max(0, Math.round(amount));
  const start = left;
  let levelsLost = 0;
  while (left > 0) {
    if (hs.exp >= left) {
      hs.exp -= left;
      left = 0;
      break;
    }
    left -= hs.exp;
    hs.exp = 0;
    if (hs.level <= minLevel) break;
    hs.level -= 1;
    hs.maxMp = Math.max(1, hs.maxMp - levelUp.mp);   // 1 より下げない（ほかの所と同じ。0 にすると、我慢 1 で「最大を超えた」になる。2026-12-31）
    // 必要値ちょうどだと次の加算で即レベルアップするため、1手前まで戻す
    hs.exp = Math.max(0, needFn(hs.level) - 1);
    levelsLost += 1;
  }
  hs.mp = Math.min(hs.mp, hs.maxMp);
  return { lost: start - left, levelsLost, atFloor: left > 0 };
}
