// File: src/data/enemyDialogue.js
// 敵の台詞。選択肢付きの技は各敵ちょうど1つ（v6）。その他の技は吹き出しとログで話す。
//
// choice      選択肢付きの技。intro は選択肢の画面の台詞、resist / accept はボタンと返事
// speech      技の台詞が無いときの決まり文句
// skillLines  技ごとの台詞 { windup: 構えたとき, use: [使ったとき（どれか1つ）] }
// lines       場面ごとの台詞（拘束・進化など）
// 台詞は mdungeon_pack の口調設定に合わせた仮の文。
//
// 作り直し（docs/rework-plan.md）で、子ごとの台詞はすべて外した。新しい子の台詞は ENEMY_DIALOGUE に足す。
// 台詞の無い子は、下の決まり文句（GENERIC_SPEECH・GENERIC_SCENE）で話す。

export const ENEMY_DIALOGUE = {
};

// ---- 新しい子の台詞は、子ごとのファイル（data/dialogue/<子のID>.js）----
import { THIEF_DIALOGUE } from './dialogue/thiefChan.js';
import { KISS_DIALOGUE } from './dialogue/kissDevil.js';
import { PEACH_DIALOGUE } from './dialogue/peachGal.js';
import { MAID_DIALOGUE } from './dialogue/jitoMaid.js';
import { SWEET_DIALOGUE } from './dialogue/sweetOnee.js';
import { SISTER_DIALOGUE } from './dialogue/fallenSister.js';
import { DANCER_DIALOGUE } from './dialogue/fallenDancer.js';
import { IMP_DIALOGUE } from './dialogue/pinkBreathImp.js';
import { SUCC_DIALOGUE } from './dialogue/bustSuccubus.js';
import { PLUMP_DIALOGUE } from './dialogue/plumpGal.js';
ENEMY_DIALOGUE.thiefChan = THIEF_DIALOGUE;
ENEMY_DIALOGUE.kissDevil = KISS_DIALOGUE;
ENEMY_DIALOGUE.peachGal = PEACH_DIALOGUE;
ENEMY_DIALOGUE.jitoMaid = MAID_DIALOGUE;
ENEMY_DIALOGUE.sweetOnee = SWEET_DIALOGUE;
ENEMY_DIALOGUE.fallenSister = SISTER_DIALOGUE;
ENEMY_DIALOGUE.fallenDancer = DANCER_DIALOGUE;
ENEMY_DIALOGUE.pinkBreathImp = IMP_DIALOGUE;
ENEMY_DIALOGUE.bustSuccubus = SUCC_DIALOGUE;
ENEMY_DIALOGUE.plumpGal = PLUMP_DIALOGUE;
// ステージ 2（data/dialogue/stage2.js）
import { NEKO_DIALOGUE, SOLE_DIALOGUE, BUNNY_DIALOGUE, TRN_DIALOGUE, BO_DIALOGUE, HO_DIALOGUE, HTH_DIALOGUE, IDOL_DIALOGUE, TB_DIALOGUE, HIME_DIALOGUE } from './dialogue/stage2.js';
import { STAGE3_DIALOGUE } from './dialogue/stage3.js';
import { STAGE4_DIALOGUE } from './dialogue/stage4.js';
import { STAGE5_DIALOGUE } from './dialogue/stage5.js';
import { FALLEN_DIALOGUE } from './dialogue/fallenCompanions.js';
import { pickLine } from '../core/util.js';
import { freshOrder } from '../core/freshPick.js';
Object.assign(ENEMY_DIALOGUE, {
  nekoMaid: NEKO_DIALOGUE, soleImp: SOLE_DIALOGUE, sexyBunny: BUNNY_DIALOGUE, traineeSuccubus: TRN_DIALOGUE, bustOnee: BO_DIALOGUE,
  hipOnee: HO_DIALOGUE, hipThief: HTH_DIALOGUE, nigiIdol: IDOL_DIALOGUE, thighBunny: TB_DIALOGUE, princess: HIME_DIALOGUE
});

// ステージ 3（data/dialogue/stage3.js）
Object.assign(ENEMY_DIALOGUE, STAGE3_DIALOGUE);
Object.assign(ENEMY_DIALOGUE, STAGE4_DIALOGUE);   // ステージ 4（2026-12-01）
Object.assign(ENEMY_DIALOGUE, STAGE5_DIALOGUE);   // 最後のステージ（2026-12-05）
Object.assign(ENEMY_DIALOGUE, FALLEN_DIALOGUE);   // 堕ちた仲間（2026-12-04）

const GENERIC_SPEECH = {
  mouth: ['こっち向いて？ ……ちゅっ♡', 'くちびる、ちょうだい？', 'ん……逃げないで、そのまま'],
  bust: ['ほら、力を抜いて？ ……むにゅっ♡', '胸に、顔うずめちゃお？', 'ぎゅーってしたら、とろけちゃうよ'],
  hip: ['わたしのお尻から、逃げられる？', 'よいしょ……♡ 重たい？', 'ほら、しっかり受けとめてね'],
  foot: ['動いちゃだめ。……ふみっ♡', '足の裏、気持ちいいでしょ？', 'じっとしてて。……ぐりぐり♡'],
  all: ['さあ、わたしの番♡', 'ふふ、つかまえた♡', 'こっちに集中して？']
};


export function choiceFor(speciesId, skillId) {
  const entry = ENEMY_DIALOGUE[speciesId];
  const choice = entry?.choice;
  if (choice?.skillId === skillId) return choice;
  return entry?.choices?.[skillId] ?? null;   // イベントの選択肢など（2 つ目から）
}

// 技を使ったときの台詞。skillId を渡すと、その技の台詞を優先する
//   known：この子に負けたこと・この子の誘いに乗ったことがある（誘いの技は「また来たね」の言い方になる。2026-12-28）
export function speechFor(speciesId, attr, skillId = null, { known = false } = {}) {
  const entry = ENEMY_DIALOGUE[speciesId];
  if (known && skillId && entry?.askAgain && entry.choice?.skillId === skillId) return pickLine(entry.askAgain);
  const use = skillId ? entry?.skillLines?.[skillId]?.use : null;
  return pickLine(use) ?? entry?.speech ?? pickLine(GENERIC_SPEECH[attr] ?? GENERIC_SPEECH.all);
}

/** 長い技のまん中のひとこと（2026-12-05）：その技の台詞のうち、最初に言ったのと別のもの。無ければ、その子の mid（技の最中の言葉責め） */
export function midLineFor(speciesId, skillId, said = null) {
  const entry = ENEMY_DIALOGUE[speciesId];
  const use = skillId ? entry?.skillLines?.[skillId]?.use : null;
  const list = [...(Array.isArray(use) ? use : use ? [use] : []), ...(entry?.lines?.mid ?? [])].filter((l) => l && l !== said);
  return list.length ? pickLine(list) : null;
}

export function windupLineFor(speciesId, skillId) {
  return pickLine(ENEMY_DIALOGUE[speciesId]?.skillLines?.[skillId]?.windup) ?? null;
}

// 固有の台詞が無い敵の、場面ごとの決まり文句
const GENERIC_SCENE = {
  idle: ['ふふっ♡', 'どうしたの？ 来ないの？', '見とれちゃった？', 'ゆっくり遊んであげる♡', 'こっち見てるの、気づいてるよ？', '近づいてきたら……つかまえちゃう♡'],
  familiar: [
    ['また会ったね♡', 'あ、この前の人だ♡'],
    ['あなたの弱いところ、覚えてるよ♡', '前は、どこで負けたんだっけ？ ……教えてあげよっか'],
    ['もう、わたしの顔を見ただけで力が抜けちゃうのね……♡', 'おかえり♡ ……今日も、負けにきたんでしょ？']
  ],
  request: ['一回だけ、きもちよ〜くなっちゃおうよ……♡', '力、抜いて……？♡', 'だしてだしてぇ……♡ 経験値、おねが〜い……♡', 'ね、ちょっとだけ……♡ 損するのは、わかってるよね？', 'がまん、つらいでしょ？ ……うなずくだけでいいよ♡'],
  requestAccept: ['すきすき♡ いい子……♡', 'うなずいちゃったね♡ ……いい子', 'えらいえらい♡ ……じゃあ、ぜんぶちょうだい'],
  requestRefuse: ['ふーん……じゃあ、もっと吸っちゃお♡', 'がまんするんだ？ ……そのぶん、あとがつらいよ？', '断ったのに、ちょっと残念そう♡'],
  climaxStart: ['イけ♡', 'は〜い……♡ ど〜ぞ……♡', 'ぜ〜ろっ♡', 'いいよ……ぜんぶ出して♡', 'はい、おしまい♡ ……出しちゃえ'],
  // 絶頂の最中、吸い続けながらの言葉責め（数秒ごとに入れ替わる）
  drain: ['まだ出てるよ？ ……ぜんぶ、ちょうだい♡', 'とまらないね？ とめてあげないけど♡', 'ほら、もっと。からっぽになるまで♡', 'こんなに出しちゃって……かわいい♡', 'まだ残ってるでしょ？ 知ってるよ♡', 'あなたの経験値、わたしの中であったかい♡', 'レベル、どんどん軽くなってくね♡'],
  defeat: ['経験値、ごちそうさま♡', 'また来てね……♡ 次も、いっぱい吸ってあげる', 'たくさんもらっちゃった♡ ……おかげで、わたし強くなったよ', '負けちゃったね。……ううん、負けたかったんだよね♡', 'またね♡ ……顔、覚えたから'],
  danger: [
    'いいの……？♡ 今、受け入れたら……覚えて、好きになって……もう二度と倒せなくなっちゃうけど……それでも、いい？♡',
    'ここで負けたら、体が覚えちゃうよ？ ……わかってて、来たんだよね♡',
    '負けたら損なのに……顔は、負けたいって言ってる♡'
  ],
  lowMp: [
    'だめっ♡ 女の子に意識を集中しちゃだめ♡ 集中すると、ほんとにそうなっちゃうからっ……♡',
    'もう我慢、ほとんど残ってないね♡ ……あとひと押し',
    'ぷるぷるしてる……♡ がまん、もう限界でしょ？'
  ]
};

// 絶頂のときの「びゅー」の言い方。性格で言い分ける（甘い♡／とろける……♡／からかう笑・w／事務的な。）
export const CLIMAX_VOICE = {};

export function climaxVoiceFor(speciesId) {
  return CLIMAX_VOICE[speciesId] ?? 'びゅ〜……♡';
}

/** 絶頂の最中の言葉責め（順に入れ替える。並びは毎回まぜる） */
export function drainLinesFor(speciesId) {
  const v = ENEMY_DIALOGUE[speciesId]?.lines?.drain ?? GENERIC_SCENE.drain;
  const out = [...v];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return freshOrder(out);   // しばらく言っていないものから
}

export function sceneLineFor(speciesId, scene) {
  return pickLine(ENEMY_DIALOGUE[speciesId]?.lines?.[scene]) ?? pickLine(GENERIC_SCENE[scene]) ?? null;
}

// 負けた回数に応じた、再会の台詞（tier 0〜2）
export function familiarLineFor(speciesId, tier) {
  const tiers = ENEMY_DIALOGUE[speciesId]?.lines?.familiar ?? GENERIC_SCENE.familiar;
  return pickLine(tiers[Math.min(tier, tiers.length - 1)]);
}
