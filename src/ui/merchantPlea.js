// File: src/ui/merchantPlea.js
// 行商ちゃんの引き止め（2026-12-23）：何も買わずに店を閉じると、座りこんで両手を合わせる姿（beg のコマ）で、ひとことお願いする。
//   行商ちゃんは勇者の味方なので、売りつけるのではなく、心配して。1 つの階で 1 回だけ。損得は変わらない（時間も止めない）
//   お金が足りなくて何も買えないときは、お願いではなく、気づかう言葉（姿は出さない）
//   テスト：tools/test-merchant-plea.mjs
export const PLEA_LINES = [
  'ま、待ってください……！ せめて、おひとつだけでも……',
  '手ぶらで奥へ行かれるのは、心配なんです……お願いします、勇者さま……！',
  'お役に立てるもの、きっとあります。もう一度だけ、見ていってくださいませんか……？'
];
export const BROKE_LINES = [
  'お代は、また今度でいいですからね。……どうか、ご無事で',
  'お金は、床にも落ちていますよ。拾えたら、また来てくださいね'
];
const POSE_SEC = 2.4;    // 両手を合わせている秒
const DELAY_SEC = 0.35;  // 店を閉じてから

/**
 * 店を閉じたとき
 * @param {{ npc: object|null, bought: boolean, affordable: boolean, combat: object, exploration: object, later: (sec: number, fn: () => void) => void, random?: () => number }} o
 *   npc：店を開いた行商ちゃん（階の上のユニット）。affordable：いまの所持金で買えるものがあった
 * @returns {'plea'|'broke'|null} 何を見せるか
 */
export function merchantPlea({ npc, bought, affordable, combat, exploration, later, random = Math.random }) {
  if (!npc) return null;
  const said = npc.pleaded;
  npc.pleaded = true;   // 買ってくれた階・もう言った階では、言わない（階が変われば、別のユニットなので、また言う）
  if (bought || said) return null;
  const kind = affordable ? 'plea' : 'broke';
  const lines = affordable ? PLEA_LINES : BROKE_LINES;
  const line = lines[Math.floor(random() * lines.length)];
  later(DELAY_SEC, () => {
    if (!exploration.units.includes(npc) || combat.bound || combat.defeated) return;   // その間に、階を移った・つかまった
    if (affordable) combat.emit('anim', { unit: npc, tag: 'beg', sec: POSE_SEC });
    combat.speak(npc, line);
  });
  return kind;
}
