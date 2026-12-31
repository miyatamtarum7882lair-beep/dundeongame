// File: src/battle/girls/four/common.js
// 4 人（ご奉仕メイドちゃん・おっぱいギャルちゃん・黒チャイナのおねえさん・恋人ねこちゃん。2026-12-31。docs/four-girls.md）のしくみで使う、小さな道具
//   光るマスの形・よけ道の見方・引き寄せなどは、水の都の子と同じ物（../lagoon/common.js）を使う
import { say, over, matesNear, engaged, turnOf, distTo } from '../lagoon/common.js';

export { say, busy, waver, over, those, engaged, matesNear, healGirl, canDodge, drawNear, catchSoon, preferSig, besideHero, turnOf, heroOf, distTo, kitOf, note } from '../lagoon/common.js';

/** 誘いに乗ったか（答えないまま時間が過ぎたときも、乗った） */
export const yes = (answer) => answer === 'accept' || answer === 'timeout';
/** その技で、我慢か経験値が減ったか */
export const touched = (pl) => (pl.total?.mp ?? 0) > 0 || (pl.total?.exp ?? 0) > 0;
/** 主人公に、一時状態を付ける */
export const afflict = (c, e, status, turns, skillId = null) => c.handleEvents(c.conditions.addStatus(status, Math.round(turns)), e, skillId);
/** その技の重みを、変える */
export const weigh = (actions, skillId, k) => { for (const a of actions) if (a.skillId === skillId) a.weight *= k; };
/** その子のいる所で鳴る音 */
export const sound = (c, e, id, gain = 0.8, delay = 0) => c.emit('se', { id, tx: e.tx, ty: e.ty, gain, delay });

/**
 * コースを、次の段へ進めて、いま出た段を返す（誘いに乗るたびに 1 つ。最後の段のあとは、また 1 段めから）。
 *   いまの段は、冒険のあいだ残る（meter）。見えるのは、その子の頭の上の、段の名前だけ
 * @param {{ key: string, steps: { key: string, label: string }[], n?: number, density?: number }} o  n：1 回で進む段（ウェブで増える）・density：1 段めの濃さ（段が進むほど増える）
 */
export function serveCourse(c, e, { key, steps, n = 1, density = 0 }) {
  const was = c.meter(key), at = was >= steps.length ? 1 : Math.min(steps.length, was + Math.max(1, Math.round(n))), step = steps[at - 1];
  c.setMeter(key, at);
  over(c, e, `${step.label}（${at}／${steps.length}）`, { size: 18, life: 1.9 });
  if (density > 0) c.addDensity(density * (1 + 0.25 * (at - 1)), { noMpCut: true });
  say(c, e, step.key);
  return step;
}

/** 呼べる子：その子のまわり r マスにいて、手のあいている、主人公のとなりではない子。主人公に近い順 */
export const callable = (c, e, r) => matesNear(c, e, r).filter((u) => !engaged(c, u) && distTo(c, u) > 1).sort((a, b) => distTo(c, a) - distTo(c, b));

/** 近くの子を n 人まで、steps 歩ずつ寄せる（lure：誘われた印も付ける）。寄ってきた子の一覧 */
export function comeCloser(c, e, { r, n = 1, steps = 1, lure = false }) {
  const list = callable(c, e, r).slice(0, Math.max(0, Math.round(n)));
  for (const u of list) {
    u.noticed = true;
    if (lure) u.lured = true;
    for (let k = 0; k < Math.round(steps) && distTo(c, u) > 1; k++) if (!c.exp.stepToward(u)) break;
  }
  return list;
}

/** 元気にする：しばらく、吸う量が増える（踊り子の声援と同じ印） */
export function cheer(c, u, turns) {
  u.cheerUntil = Math.max(u.cheerUntil ?? -1, turnOf(c) + Math.round(turns));
  over(c, u, '元気♡', { size: 15, delay: 0.3 });
}
