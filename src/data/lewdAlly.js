// File: src/data/lewdAlly.js
// 淫魔のおねえさん（2026-12-09）：味方の淫魔。仲間が 3 人ともさらわれて戻らなかったら、拠点に現れる。
//   連れていくと、ずっとそばにいて、わざとらしく胸を当てたり、耳元でささやいたり、敵の女の子と組んだりしてくる。
//   戦いでは助けない（攻撃も、加護も無い）。我慢を削るけれど、自分では果てさせない（いつも生殺し止まり。続きは、敵の子に）。
//   連れていくだけ損。……でも、ついてきてほしいと思ってしまう。
//   しくみは battle/combatLewdAlly.js、数値は balance.lewdAlly（仮）、拠点の画面は ui/lewdAllyView.js
//   保存：persistent.lewdAlly = { met, join, web: { pts: { cling, whisper, collude }, core }, runs, teases }
//         currentRun.lewdAlly = { status: 'ACTIVE', t, boundSeen, ... }（連れていった冒険だけ）
import { COMPANION_IDS } from './companions.js';

export const LEWD_ALLY_ID = 'lewdAlly';

export const LEWD_ALLY = {
  id: LEWD_ALLY_ID, name: '淫魔のおねえさん', spriteId: LEWD_ALLY_ID,
  color: '#ff7ab8', ring: '#ff4fa3', glow: '#ffd6ec',
  charmAttrs: ['bust', 'hip', 'mouth'],
  role: '味方の淫魔。戦いでは助けない。そばで、わざとらしく誘惑してくる（果てさせはしない）'
};

/** 台詞（主人公は話さない。気持ちは、おねえさんが代わりに言う） */
export const LEWD_ALLY_LINES = {
  appear: ['……みんな、いなくなっちゃったね。ふふ、さみしい？', 'わたし？ 淫魔だよ♡ でも安心して。あなたの味方。……ほんとだよ？', 'ひとりじゃ、この夢から出られないでしょ？ わたしが、ついていってあげる♡'],
  greet: ['おかえり、勇者くん♡ ……今日も、いっぱい吸われてきた？', 'あは、また会えたね♡ さみしかった？', 'ねえ、次はいつ行くの？ わたし、ついていきたいな♡'],
  join: ['やった♡ 勇者くんのそば、ずーっと離れないからね', 'まかせて♡ ……ちゃんと、味方してあげる', 'ふふ、連れてってくれるんだ♡ ……後悔しないでね？'],
  stay: ['えー、置いてくの？ ……ま、いいけど♡ 帰ってきたら、いっぱい聞かせてね', 'ふーん。わたし抜きで、我慢できるかな？♡', 'いってらっしゃい♡ ……次は、連れてってね？'],
  floor: ['さ、行こ♡ 腕、組んであげる', 'ここの子たち、いい匂い……あ、勇者くんもそう思う？♡', '迷子にならないように、くっついててあげるね♡', 'ねえ、今日は何回、負けちゃうのかな♡'],
  press: ['あっ、ごめんね〜？ 当たっちゃった♡', 'せまいから、しかたないよね〜♡ ……むにゅって', 'え？ わざとじゃないよ〜？♡', '勇者くん、顔まっか……どうしたの〜？♡', 'ほら、腕、組も？ ……あ、胸に当たってる？ 気のせい気のせい♡'],
  pressEdge: ['あ、だめだめ♡ ここで終わったら、もったいないでしょ？', 'ふふ、ぎりぎり……♡ わたしは、ここまで。続きは、あの子たちにね', '止めてあげる♡ ……味方だもん', 'いま、イきそうだった？ ……だーめ♡'],
  whisper: ['（ねえ……ほんとは、あの子に負けたいんでしょ？♡）', '（我慢、えらいね〜……いつまで、もつかな♡）', '（さっき、あの子の胸、見てたでしょ。わたし、知ってるよ♡）', '（目を閉じても、むだだよ〜？ 声は、聞こえちゃうもんね♡）', '（負けたくない……って顔。かわいい♡）'],
  voice: ['（勇者くんの気持ち、言ってあげよっか？ ……「もっと見たい」でしょ♡）', '（あの子に、ぎゅってされたいなぁ……って、顔に書いてあるよ♡）', '（「負けちゃいたい」……ふふ、言えないなら、わたしが言ってあげる♡）'],
  collude: ['ねえねえ、この子、すっごく弱いところがあるの♡ 教えてあげよっか', 'ほら、いまなら隙だらけだよ♡ どうぞ〜', 'この勇者くん、あなたのこと、ずっと見てたよ？♡', 'わたしが押さえててあげるから、ね♡'],
  hold: ['はい、つかまえた〜♡ ほら、逃げちゃだめ', '暴れないの♡ ……ほら、あの子が来るよ？', 'うしろから、ぎゅ〜♡ 味方だから、守ってあげてるの', 'え？ 動けない？ ……あは、ごめんね〜♡'],
  lure: ['おーい、こっちこっち〜♡ 勇者くん、ここにいるよ〜', 'みんな〜、勇者くんが会いたいって〜♡', 'ねえ、この子、さみしいんだって♡ 来てあげて？'],
  boundJoin: ['あは、つかまっちゃった♡ じゃあ、わたしは後ろから……ぎゅ〜♡', 'がんばれ〜♡ ……もがいても、わたしが押さえてるけど', '暴れる？ へ〜、がんばれ〜♡ へっこ♡ へっこ♡', 'ふたりがかりだね♡ 味方がいて、よかったね？'],
  heroClimax: ['あ〜あ、いっちゃった♡ ……わたしのせいじゃないよね？', 'はいは〜い、負けちゃったね〜♡', '見てたよ、ぜんぶ♡ ……かわいかった', 'ふふ、わたしの胸の感触、思い出しちゃった？♡'],
  idle: ['ねえ、勇者くん♡ ……なんでもない', '（腕に、すりすりと頬を寄せてくる）', 'ふふ、あったかい♡', '（わざと、胸を腕に押しつけたまま歩く）'],
  afterRun: ['今日もいっぱい負けちゃったね♡ ……でも、わたしは、ずっと味方だよ？', 'ねえ、次も連れてってね♡ もっと、そばで見たいの', 'おつかれさま♡ ……ほら、ぎゅ〜。……あ、また顔あかい'],
  webGrow: ['ふふ、勇者くんのこと、だんだん分かってきた♡', 'もっと上手に、味方してあげられそう♡', 'わたし、勇者くんの弱いところ……ぜんぶ覚えちゃった♡']
};

/** おねえさんのウェブ（2026-12-09）：そばで誘惑するたびに点が入り、枝の段が開く（冒険をまたいで残る）。開くほど、連れていく損が大きくなる */
export const LEWD_WEB_BRANCHES = ['cling', 'whisper', 'collude'];
export const LEWD_WEB = {
  labels: { cling: 'くっつき', whisper: 'ささやき', collude: '共謀' },
  cling: [
    { name: 'わざとらしい密着', desc: '胸を当てたときの我慢の削れ ×1.3', fx: { pressMul: 1.3 } },
    { name: 'ぴったり離れない', desc: '誘惑の間が 1 ターン縮まる', fx: { everyCut: 1 } },
    { name: '甘い残り香', desc: '胸を当てるたびに、甘い濃さが倍たまる', fx: { pressDensity: 2 } },
    { name: '生殺しの達人', desc: '我慢が少ないときに胸を当てると、見とれてしまう（吸われやすくなる）', fx: { edgeLock: true } }
  ],
  whisper: [
    { name: '耳元で', desc: 'ささやきで、ぼうっとする時間が 1 ターン延びる', fx: { temptAdd: 1 } },
    { name: '気持ちの代弁', desc: 'ささやくたびに、ときどき勇者くんの気持ちを代わりに言う（甘い濃さがたまる）', fx: { voice: true } },
    { name: '弱点の告げ口', desc: 'ささやくたびに、近くの女の子に弱点を教える（その子の吸う量 ×1.1）', fx: { tellWeak: true } },
    { name: '甘い言いつけ', desc: 'ささやきの我慢の削れ ×1.5', fx: { whisperMul: 1.5 } }
  ],
  collude: [
    { name: '呼び寄せ', desc: '離れた女の子を、大きな声で呼び寄せる', fx: { lure: true } },
    { name: '羽交い締め', desc: '女の子が近いと、後ろから抱きついて動けなくする（1 ターン）', fx: { hold: true } },
    { name: 'ふたりがかり', desc: '捕まったとき、後ろから押さえる力が強くなる（もがいた分が、もっと抜ける）', fx: { boundMore: true } },
    { name: 'はさみ撃ち', desc: '女の子が勇者くんのとなりにいると、反対側から胸を押しつける（我慢の削れ ×1.5）', fx: { sandwich: true } }
  ],
  core: { name: 'あなた専属の淫魔', desc: '誘惑の間が、さらに 1 ターン縮まり、どの誘惑も ×1.2', fx: { core: true, everyCut: 1, allMul: 1.2 } }
};

/** 保存（無ければ作る） */
export function lewdAllyState(p) {
  p.lewdAlly ??= { met: false, join: false };
  const s = p.lewdAlly;
  s.web ??= { pts: {}, core: false };
  s.web.pts ??= {};
  for (const b of LEWD_WEB_BRANCHES) s.web.pts[b] = Math.max(0, Number(s.web.pts[b]) || 0);
  s.runs ??= 0;
  s.teases ??= 0;
  return s;
}

/** 拠点に現れるか：仲間が 3 人とも、さらわれて戻らなかった */
export function lewdAllyAvailable(p) {
  return COMPANION_IDS.every((id) => p?.companions?.[id]?.lost);
}

/** 点 → 開いた段の数 */
export function lewdStageOf(pts, need) {
  let total = 0;
  let n = 0;
  for (const k of need) { total += k; if (pts >= total) n += 1; else break; }
  return n;
}

const needOf = (B) => B?.lewdAlly?.webNeed ?? [3, 5, 8, 12];

/** 開いているノード [{ branch, i, node }]（中央を含む） */
export function lewdWebOpen(p, B) {
  const w = p?.lewdAlly?.web;
  if (!w) return [];
  const out = [];
  for (const b of LEWD_WEB_BRANCHES) {
    const n = lewdStageOf(w.pts?.[b] ?? 0, needOf(B));
    for (let i = 0; i < n; i++) out.push({ branch: b, i, node: LEWD_WEB[b][i] });
  }
  if (w.core) out.push({ branch: 'core', i: 0, node: LEWD_WEB.core });
  return out;
}

/** 開いたノードの効果をまとめる（数は掛け合わせ・足し合わせ、フラグは true） */
export function lewdWebFx(p, B) {
  const fx = { pressMul: 1, whisperMul: 1, allMul: 1, everyCut: 0, temptAdd: 0, pressDensity: 1 };
  for (const { node } of lewdWebOpen(p, B)) {
    for (const [k, v] of Object.entries(node.fx ?? {})) {
      if (k === 'everyCut' || k === 'temptAdd') fx[k] += v;
      else if (typeof v === 'number') fx[k] = (fx[k] ?? 1) * v;
      else fx[k] = v;
    }
  }
  return fx;
}

/** 点を足す。戻り値：新しく開いたノード */
export function lewdWebAdd(p, points, B) {
  const s = lewdAllyState(p);
  const before = new Set(lewdWebOpen(p, B).map((x) => `${x.branch}:${x.i}`));
  for (const [b, n] of Object.entries(points ?? {})) if (LEWD_WEB_BRANCHES.includes(b) && n > 0) s.web.pts[b] += n;
  if (!s.web.core && LEWD_WEB_BRANCHES.every((b) => lewdStageOf(s.web.pts[b], needOf(B)) >= LEWD_WEB[b].length)) s.web.core = true;
  return lewdWebOpen(p, B).filter((x) => !before.has(`${x.branch}:${x.i}`));
}
