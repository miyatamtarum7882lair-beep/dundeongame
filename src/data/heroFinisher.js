// File: src/data/heroFinisher.js
// 主人公の必殺技・必殺魔法（溜め）と、溜めの最中の誘惑・刷り込み、ヒールの音の条件付け（2026-12-08。battle/combatFinisher.js・docs/girls/finisher-imprint.md）
//   台詞は、主人公は話さない。女の子が、彼の気持ちを代わりに言う

export const pick = (a) => a[Math.floor(Math.random() * a.length)];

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
    'ねえ、それ溜めてるの？　……がんばってる顔、かわいい♡　ちょっとだけ、こっち見て？',
    'すごい集中……でも、耳はがら空き。ふーって、されたら……どうなっちゃうかな♡',
    '溜めてるあいだ、動けないんだよね？　じゃあ……そのあいだ、わたしのこと考えてて♡',
    'その力、ぜんぶわたしに向けて撃つの？　……撃つより、ここに出しちゃうほうが、気持ちいいよ♡'
  ],
  // 前にも乗った（刷り込まれている）：溜めると、もう来る
  again: [
    'また溜めてる……♡　ほら、溜めると、わたしの声が聞きたくなるんでしょ？',
    'ふふ、その構え。もう体が覚えちゃったね。構えたら、こっち見るんだよ♡',
    '溜めるたびに、来てあげる。……だって、待ってたでしょ？',
    'いい子。溜めて、溜めて……ぜんぶ、わたしのところで抜いちゃおうね♡'
  ],
  acceptLabel: '溜めた力を、あの子へ抜いてしまう',
  resistLabel: '目を閉じて、溜めを続ける',
  acceptLine: 'あは……力、抜けちゃった♡　溜めると、こうなるんだって……覚えちゃったね',
  resistLine: 'ちぇ……集中してる顔も、好きだけど。……次は、待っててあげない',
  timeoutLine: '答えないの？　……じゃあ、抜けちゃうまで見ててあげる♡',
  // 刷り込み：溜めはじめると、我慢が削れる
  imprintStart: ['（構えた瞬間、あの子の声が耳によみがえる……）', '（溜めると、力が、勝手に抜けていく……）', '（集中したいのに、あの子の顔が浮かぶ……）'],
  imprintLabel: (n) => `刷り込み ×${n}`,
  imprintDesc: '溜めの最中の誘いに乗った。溜めはじめると我慢が削れ、あの子たちは溜めのたびに来るようになる',
  resistFree: '振り切った……溜めの力が、ひとつ澄んだ',
  leakCallout: '溜めた力が、抜けていく……',
  log: (name) => `${name}が、溜めの最中にささやいてきた`,
  acceptLog: (name, n) => `溜めた力を、${name}へ抜いてしまった（刷り込み ×${n}。溜めるたびに、あの子たちが来る）`,
  resistLog: (turns) => `誘いを振り切って、溜めを続けた（しばらく、溜めの最中には来ない：${turns} ターン）`
};

/** 必殺の台詞（溜め・発動・取り消し） */
export const FIN = {
  start: (f) => `${f.kind}「${f.name}」──溜め`,
  charge: (n, need) => `溜め ${n}／${need}`,
  fire: (f) => `${f.kind}「${f.name}」！`,
  cancel: '溜めが、ほどけた',
  blockedBound: '今は溜められない',
  wait: (n) => `${n} ターンで、また溜められる`,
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
    'ふふ……かかとで、ここ、押されたの……忘れられないでしょ'
  ],
  gainCallout: '（あの靴の音が、耳に残っている……）',
  heard: ['コツ、コツ……', 'コツ……コツ……', 'カツ、カツ……'],
  heardThought: '（あの音……体が、勝手に思い出す……）',
  gainLog: (name, n) => `${name}のヒールの足で、果てさせられた。ヒールの足音を聞くと、我慢が削れるようになった（×${n}）`,
  heardLog: (cut) => `ヒールの足音が聞こえる……体が覚えていて、我慢が削れる（−${cut}）`,
  fadeLog: 'ヒールの音の記憶が、少し薄れた'
};
