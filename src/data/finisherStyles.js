// File: src/data/finisherStyles.js
// 必殺技（自分から食らいに行ったとき）の、敵ごとの演出と攻撃回数。
//   技の部位で型が決まり、敵ごとに回数・言葉・色が少しずつ変わる。始まりに、その子の一枚絵のカットインが入る。
//   hits：攻撃回数（敵ごとに +0〜2）／spread：最初から最後の一撃までの秒数／texts：一撃ごとの言葉／finish：最後の言葉
//   shapes：一撃ごとに散る形／heavy：一撃が重い（画面が白く光って大きく揺れる）／ring：一撃ごとに輪が広がる

export const FINISHER_STYLES = {
  kissRain: {
    label: 'キスの雨', hits: 6, spread: 2.2,
    texts: ['ちゅっ♡', 'ちゅ♡', 'ちゅぱ♡', 'んむ♡', 'ちゅぅ♡'], finish: 'ちゅぅぅ……っ♡ ごちそうさま',
    shapes: ['lips', 'heart'], kissMark: true
  },
  breathHaze: {
    label: '吐息のとろみ', hits: 4, spread: 2.0,
    texts: ['ふぅ……♡', 'はぁ……♡', 'ふーっ♡'], finish: 'とろけちゃえ……♡',
    shapes: ['fluff', 'heart', 'bubble'], swirl: true
  },
  pafuPress: {
    label: 'ぱふぱふ圧', hits: 3, spread: 2.0,
    texts: ['むにゅ♡', 'ぎゅぅ……♡', 'ぱふっ♡'], finish: 'ぎゅうぅぅ〜っ♡ 溺れちゃえ',
    shapes: ['heart', 'bubble'], ring: true
  },
  hipCrush: {
    label: 'ヒップクラッシュ', hits: 2, spread: 0.8, variance: 1,
    texts: ['ずしっ♡', 'どすんっ♡'], finish: 'つぶれちゃえ♡',
    shapes: ['heart', 'star'], heavy: true
  },
  footStomp: {
    label: '踏みしだき', hits: 5, spread: 1.6,
    texts: ['ぎゅっ♡', 'ぐりっ♡', 'ふみっ♡', 'ぐりぐり♡'], finish: 'ふみふみ、おしまい♡',
    shapes: ['star', 'heart'], ring: true
  },
  // 濃くする専門の子：一撃ごとに、経験値をぐつぐつ煮詰める（densify：一撃ごとに、MP に関係なく濃くなる量）
  densityBrew: {
    label: '極濃煮詰め', hits: 7, spread: 2.6, variance: 0,
    texts: ['ぐつぐつ……♡', 'もっと濃く♡', 'どろっ……♡', '煮詰まってきた♡', 'まだ薄い♡', 'とろっとろ♡', 'ぐつぐつぐつ……♡'],
    finish: 'はい、極濃♡ ……ぜーんぶ、ちょうだい',
    shapes: ['heart', 'bubble', 'dot'], swirl: true, densify: 14
  },
  handTease: {
    label: '指先の連弾', hits: 8, spread: 1.8,
    texts: ['つー♡', 'くりっ♡', 'すり♡', 'こちょ♡'], finish: 'ぜんぶ、触っちゃった♡',
    shapes: ['petal', 'heart', 'star'], sparkle: true
  }
};

function hashOf(s) {
  let h = 17;
  for (const ch of String(s)) h = (h * 131 + ch.charCodeAt(0) * 3) >>> 0;
  return h;
}

/**
 * その子の必殺技の型（技の部位と、敵ごとの違い）
 * @param {string} speciesId
 * @param {{ attr?: string, fx?: string }} def 技の定義
 */
// 子によっては、技の部位に関係なく決まった型
const STYLE_BY_RACE = { cosplayer: 'densityBrew' };

export function finisherStyleOf(speciesId, def) {
  const attr = def?.attr;
  const key0 = def?.fx === 'breath' ? 'breathHaze'
    : attr === 'mouth' ? (hashOf(speciesId) % 3 === 0 ? 'breathHaze' : 'kissRain')
      : attr === 'bust' ? 'pafuPress'
        : attr === 'hip' ? 'hipCrush'
          : attr === 'foot' ? 'footStomp'
            : attr === 'hand' ? 'handTease'
              : 'kissRain';
  const key = STYLE_BY_RACE[speciesId] ?? key0;
  const base = FINISHER_STYLES[key];
  const h = hashOf(`${speciesId}:${key}`);
  const extra = h % ((base.variance ?? 2) + 1);   // 敵ごとに回数が少し違う
  return { ...base, key, hits: base.hits + extra, spread: base.spread + 0.15 * extra };
}

/** 必殺技の台本：攻撃回数と間隔を、その型に合わせる（吸う量は回数で割る） */
export function finisherStage(stage, style) {
  const count = Math.max(1, style.hits);
  const startSec = 0.3;
  const endSec = startSec + (count > 1 ? style.spread : 0);
  const share = 1 / count;
  return {
    ...stage,
    flashSec: Math.max(stage.flashSec ?? 0, 0.45),
    durationSec: Math.min(7.5, endSec + 0.8),
    hits: { count, startSec, endSec },
    perHit: { hp: share, mp: share, exp: share },
    hitNumbers: true
  };
}
