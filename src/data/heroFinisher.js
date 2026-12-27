// File: src/data/heroFinisher.js
// 主人公の必殺技・必殺魔法（溜め）と、溜めの最中の誘惑・刷り込み、ヒールの音の条件付け（2026-12-08。battle/combatFinisher.js・docs/girls/finisher-imprint.md）
//   台詞は、主人公は話さない。女の子が、彼の気持ちを代わりに言う
import { keyName, keyNote } from './keys.js';

/** 武器ごとの名前（杖だけ「必殺魔法」） */
export const FINISHER_BY_WEAPON = {
  sword: { kind: '必殺技', name: '星断ち', icon: '★', color: '#ffe066' },
  fist: { kind: '必殺技', name: '流星拳', icon: '★', color: '#ffb36b' },
  spear: { kind: '必殺技', name: '天穿ち', icon: '★', color: '#9fd8ff' },
  bow: { kind: '必殺技', name: '星降りの矢', icon: '★', color: '#c8f7a8' },
  staff: { kind: '必殺魔法', name: '星墜とし', icon: '★', color: '#ffd6ff' }
};

export const finisherOf = (weapon) => FINISHER_BY_WEAPON[weapon] ?? FINISHER_BY_WEAPON.sword;

/** 溜めの最中の誘惑（選択肢 chargeAsk） */
export const CHARGE = {
  // はじめて・たまに
  intro: [
    'ねえ、その力……もう溜まりきってるんでしょ？　撃つ前に、ちょっとだけこっち見て？',
    'すごい力……でも、耳はがら空き。ふーって、されたら……どうなっちゃうかな♡',
    'ずーっと溜めてきたんだよね？　じゃあ……それ、わたしのために使って♡',
    'その力、ぜんぶわたしに向けて撃つの？　……撃つより、ここに出しちゃうほうが、気持ちいいよ♡',
    '満タンなのに、撃つのためらってる。……ほんとは、わたしに抜いてほしいんでしょ？',
    '撃てば勝てるかもね。……でも、抜いたら、とろけるよ？　どっちがいい？♡'
  ],
  // 前にも乗った（刷り込まれている）：溜めると、もう来る
  again: [
    'また溜まったね……♡　ほら、満タンになると、わたしの声が聞きたくなるんでしょ？',
    'ふふ、その構え。もう体が覚えちゃったね。構えたら、こっち見るんだよ♡',
    '溜まるたびに、来てあげる。……だって、待ってたでしょ？',
    'いい子。溜めて、溜めて……ぜんぶ、わたしのところで抜いちゃおうね♡',
    '満タンの合図、聞こえたよ♡　……前も、ここで抜いちゃったよね',
    '撃つ構えなのに、目はこっちを探してる。……もう、くせになってるね♡'
  ],
  acceptLabel: '溜まった力を、あの子へ抜いてしまう',
  resistLabel: '目を閉じて、力をとどめる',
  acceptLine: 'あは……力、抜けちゃった♡　溜めると、こうなるんだって……覚えちゃったね',
  resistLine: 'ちぇ……がまんしてる顔も、好きだけど。……次は、待っててあげない',
  timeoutLine: '答えないの？　……じゃあ、抜けちゃうまで見ててあげる♡',
  // 刷り込み：溜めはじめると、我慢が削れる
  // 構えた瞬間に、耳によみがえる、あの子の声（主人公の心の声にはしない）
  imprintStart: ['（……また構えたね♡　こっち、見て？）', '（……溜まったら、どうするんだっけ？♡）', '（……撃つより、抜いちゃうほうが気持ちいいよ？）', '（……ほら、構えただけで、力が抜けてく♡）', '（……集中なんて、させてあげない♡）'],
  imprintLabel: (n) => `刷り込み ×${n}`,
  imprintDesc: '満タンの力への誘いに乗った。必殺を構えると我慢が削れ、あの子たちは満タンになるたびに来るようになる',
  resistFree: '振り切った……溜まった力が、ひとつ澄んだ',
  leakCallout: '溜めた力が、抜けていく……',
  log: (name) => `${name}が、満タンの力にささやいてきた`,
  acceptLog: (name, n) => `溜まった力を、${name}へ抜いてしまった（必殺ゲージが空に。刷り込み ×${n}。満タンになるたびに、あの子たちが来る）`,
  resistLog: (turns) => `誘いを振り切って、力をとどめた（次の必殺が強くなる。しばらく誘いに来ない：${turns} ターン）`
};

/** 必殺の台詞（溜め・発動・取り消し） */
export const FIN = {
  start: (f) => `${f.kind}「${f.name}」──溜め`,
  charge: (n, need) => `溜め ${n}／${need}`,
  fire: (f) => `${f.kind}「${f.name}」！`,
  cancel: '溜めが、ほどけた',
  blockedBound: '今は溜められない',
  wait: (n) => `必殺ゲージが、まだ溜まっていない（あと ${n} ターン）`,
  ready: (f) => `必殺ゲージ満タン！　${f.kind}「${f.name}」${keyNote('finisher')}`,
  readyLog: (f) => `必殺ゲージが満タンになった。${keyName('finisher') ? `${keyName('finisher')} キー` : '左上のゲージ'}で${f.kind}「${f.name}」を放てる`,
  noFoe: '溜めても、撃つ相手がいない',
  log: (f, n) => `${f.kind}「${f.name}」を放った（${n} 人に当たった）`,
  startLog: (f, need) => `${f.kind}「${f.name}」の溜めをはじめた（${need} 回で放つ。ほかの行動をすると、ほどける）`
};

/**
 * ヒールを履いている子（docs/girls/prompts の「- 脚」の行で、ヒール・パンプスのある子。2026-12-08 に調べた）
 *   この子たちに「足」で果てさせられると、ヒールの足音を聞くだけで我慢が削れるようになる
 */
export const HEEL_GIRLS = new Set([
  'fallenSister',
  'hipOnee', 'princess', 'sexyBunny', 'thighBunny',
  'backBunny', 'bigHipBunny', 'casinoBunny', 'clingBunny', 'kissBunny', 'loveBunny', 'meltBunny', 'pamperOnee', 'shrinkWitch', 'witchSuccubus',
  'bustFox', 'glassSaint', 'headMaid', 'oldFox', 'peonyFox', 'secretarySucc',
  'copyImp', 'fallingAngel', 'pinkSaint', 'queenSucc', 'scentBunny', 'squatBunny', 'violetHorn', 'whiteSucc'
]);

export const HEEL = {
  markLabel: (n) => `ヒールの音 ×${n}`,
  markDesc: 'ヒールの足で果てさせられた。ヒールの足音が聞こえるだけで、我慢が削れる',
  gain: [
    'ねえ、覚えた？　この靴の音……♡　コツ、コツって聞こえたら、今日のこと、思い出すんだよ',
    'ヒールの音、好きになっちゃったね♡　……次からは、聞こえただけで、ね？',
    'ふふ……かかとで、ここ、押されたの……忘れられないでしょ',
    '次にこの音が近づいてきたら……逃げる？　それとも、待っちゃう？♡',
    'コツ、コツ……ほら、いまの音と、いまの気持ちよさ。セットで覚えてね'
  ],
  gainCallout: '（……コツ、コツ。この音、忘れちゃだめだよ？♡）',
  heard: ['コツ、コツ……', 'コツ……コツ……', 'カツ、カツ……'],
  heardThought: '（……思い出した？　あの時のこと♡）',
  gainLog: (name, n) => `${name}のヒールの足で、果てさせられた。ヒールの足音を聞くと、我慢が削れるようになった（×${n}）`,
  heardLog: (cut) => `ヒールの足音が聞こえる……体が覚えていて、我慢が削れる（−${cut}）`,
  fadeLog: 'ヒールの音の記憶が、少し薄れた'
};
