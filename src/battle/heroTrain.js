// File: src/battle/heroTrain.js
// 鍛錬（2026-12-12 作り直し。数値は balance.heroTrain）
//   冒険ごと（周回ごと）に 1 回だけ鍛えられる。雪辱ポイントは使わない。
//   ・武闘家ちゃんと稽古（ui/companionView.js）：伸ばす方向（型）を選ぶと、いくつもの値がいっしょに上がる
//   ・武闘家ちゃんがさらわれて、いなくなったら、拠点に「鍛錬の柱」が現れる（ui/heroTrainView.js）：ひとつだけ選んで上げる
//   上がるもの：部位の耐性（-100〜100）・攻撃力・会心率・会心倍率・防御力・我慢の最大値・振りほどく力
//   耐性は persistent.resistances に直接足す（ほかの値は persistent.heroTrain に段で持つ）
//
//   部位への抵抗（guard。2026-11-29 の旧仕様）：もう鍛えられないが、持っている段はそのまま効く（吸われる量 100 / (100 + %)）。
//   我慢の最大値と部位への抵抗の段は、まき散らし・拘束で吸い出される（combatSpill / combatHarvest）
export const TRAIN_PARTS = ['mouth', 'bust', 'hip', 'foot', 'hand'];

/** 段で持つ値 */
export const TRAIN_STATS = ['atk', 'critRate', 'critMul', 'def', 'maxMp', 'escape'];

/** 耐性の範囲（2026-12-12） */
export const RESIST_MIN = -100;
export const RESIST_MAX = 100;
export const clampResist = (v) => Math.max(RESIST_MIN, Math.min(RESIST_MAX, Math.round(v)));

export function trainState(p) {
  p.heroTrain ??= { maxMp: 0, guard: {} };
  p.heroTrain.guard ??= {};
  return p.heroTrain;
}

/** 段（key：TRAIN_STATS か 'guard.<部位>'） */
export function trainLv(p, key) {
  const t = trainState(p);
  return key.startsWith('guard.') ? t.guard[key.slice(6)] ?? 0 : t[key] ?? 0;
}

export function setTrainLv(p, key, v) {
  const t = trainState(p);
  const n = Math.max(0, Math.round(v));
  if (key.startsWith('guard.')) t.guard[key.slice(6)] = n;
  else t[key] = n;
  return n;
}

const cfg = (B, key) => B.heroTrain?.[key] ?? {};

/** デバッグの立て札「鍛錬を無制限に」（2026-12-12）：1 周に 1 回の制限・段の上限・割合の上限を外す（耐性の ±100 はそのまま） */
export const trainUnlimited = (p) => Boolean(p?.debugSettings?.trainUnlimited);

/** 段の上限（無ければ上限なし。デバッグの無制限なら上限なし） */
export const trainMax = (B, key, p = null) => (trainUnlimited(p) ? Infinity : cfg(B, key).max ?? Infinity);
const capOf = (p, B, key, def) => (trainUnlimited(p) ? Infinity : cfg(B, key).cap ?? def);

// ---- 効き目 ----
/** 鍛錬で足す、我慢の最大値（economy.applyBaseStats） */
export const trainMaxMp = (p, B) => trainLv(p, 'maxMp') * (cfg(B, 'maxMp').per ?? 0);
/** 攻撃力の倍率（heroBonus.attackBreakdown） */
export const trainAtkMul = (p, B) => 1 + trainLv(p, 'atk') * (cfg(B, 'atk').per ?? 0);
/** 鍛錬で足す、防御力（2026-12-29。battle/defense.js） */
export const trainDefense = (p, B) => trainLv(p, 'def') * (cfg(B, 'def').per ?? 0);
/** 会心率（0〜1。combatHero） */
export const trainCritRate = (p, B) => Math.min(1, capOf(p, B, 'critRate', 1), trainLv(p, 'critRate') * (cfg(B, 'critRate').per ?? 0));
/** 会心の倍率に足す分 */
export const trainCritAdd = (p, B) => trainLv(p, 'critMul') * (cfg(B, 'critMul').per ?? 0);
/** 振りほどくのに要る回数の倍率（combatBind.getRequiredClicks） */
export const trainEscapeMul = (p, B) => Math.max(0.05, 1 - Math.min(capOf(p, B, 'escape', 0.5), trainLv(p, 'escape') * (cfg(B, 'escape').per ?? 0)));

/** 会心の倍率（土台は深層の要石と同じ heroWebDeep.bladeMul） */
export const critMulOf = (p, B) => (B.heroWebDeep?.bladeMul ?? 2) + trainCritAdd(p, B);

/** 部位への抵抗（%。旧仕様の段） */
export const guardPct = (p, attr, B) => (trainState(p).guard[attr] ?? 0) * (B.heroTrain?.guard?.per ?? 0);

/** その部位で吸われる量の倍率（抵抗が高いほど小さい。0 にはならない） */
export function guardDrainMul(p, attr, B) {
  if (!attr || !TRAIN_PARTS.includes(attr)) return 1;
  return 100 / (100 + guardPct(p, attr, B));
}

// ---- 1 周に 1 回 ----
/** この周回（persistent.runCount）で、まだ鍛えていない */
export const trainReady = (p) => trainUnlimited(p) || trainState(p).lastRun !== (p.runCount ?? 0);

// ---- 上げ方 ----
// gain：{ atk: 段, critRate: 段, ..., resist: { mouth: 量, ... } }。耐性の 'weak' は、いま低い部位から（weakN 個）
/** 足すと、どう変わるか（まだ足さない）。[{ key, label, from, to, text }] */
export function previewGain(p, B, gain) {
  const out = [];
  for (const key of TRAIN_STATS) {
    const n = gain[key] ?? 0;
    if (!n) continue;
    const lv0 = trainLv(p, key);
    const lv1 = Math.min(trainMax(B, key, p), lv0 + n);
    if (lv1 <= lv0) continue;
    out.push({ key, label: STAT_LABEL[key], from: statText(p, B, key, lv0), to: statText(p, B, key, lv1), bar: { from: lv0, to: lv1, floor: trainMax(B, key, p) } });
  }
  for (const [attr, n] of Object.entries(resistGainOf(p, gain))) {
    const r0 = p.resistances?.[attr] ?? 0;
    const r1 = clampResist(r0 + n);
    if (r1 === r0) continue;
    out.push({ key: `resist.${attr}`, attr, from: signed(r0), to: signed(r1), bar: { from: r0, to: r1, floor: 60 } });
  }
  return out;
}

/** 鍛える（1 周に 1 回。ready でなければ何もしない）。返り値：previewGain と同じ形（上がらなければ []） */
export function applyTrain(p, B, gain, { force = false } = {}) {
  if (!force && !trainReady(p)) return [];
  const rows = previewGain(p, B, gain);
  const res = resistGainOf(p, gain);
  for (const key of TRAIN_STATS) if (gain[key]) setTrainLv(p, key, Math.min(trainMax(B, key, p), trainLv(p, key) + gain[key]));
  p.resistances ??= {};
  for (const [attr, n] of Object.entries(res)) p.resistances[attr] = clampResist((p.resistances[attr] ?? 0) + n);
  trainState(p).lastRun = p.runCount ?? 0;
  return rows;
}

/** gain の耐性を、部位ごとの量に（'all'：全部位・'weak'：低い部位から weakN 個・部位名） */
function resistGainOf(p, gain) {
  const out = {};
  const r = gain.resist ?? {};
  const add = (a, n) => { if (n) out[a] = (out[a] ?? 0) + n; };
  for (const [k, n] of Object.entries(r)) {
    if (k === 'all') for (const a of TRAIN_PARTS) add(a, n);
    else if (k === 'weak') {
      const order = [...TRAIN_PARTS].sort((a, b) => (p.resistances?.[a] ?? 0) - (p.resistances?.[b] ?? 0));
      for (const a of order.slice(0, gain.weakN ?? 1)) add(a, n);
    } else if (TRAIN_PARTS.includes(k)) add(k, n);
  }
  return out;
}

const signed = (v) => (v > 0 ? `+${v}` : String(v));

export const STAT_LABEL = { atk: '攻撃力', critRate: '会心率', critMul: '会心倍率', def: '防御力', maxMp: '我慢の最大値', escape: '振りほどく力' };

/** 値の見せ方 */
export function statText(p, B, key, lv = trainLv(p, key)) {
  const C = cfg(B, key);
  if (key === 'atk') return `+${Math.round(lv * (C.per ?? 0) * 100)}%`;
  if (key === 'critRate') return `${Math.round(Math.min(1, capOf(p, B, key, 1), lv * (C.per ?? 0)) * 100)}%`;
  if (key === 'critMul') return `×${((B.heroWebDeep?.bladeMul ?? 2) + lv * (C.per ?? 0)).toFixed(2)}`;
  if (key === 'maxMp' || key === 'def') return `+${lv * (C.per ?? 0)}`;
  if (key === 'escape') return `−${Math.round(Math.min(0.95, capOf(p, B, key, 0.5), lv * (C.per ?? 0)) * 100)}%`;
  return String(lv);
}

// ---- 武闘家ちゃんの稽古：伸ばす方向（型）。いくつもの値がいっしょに上がる ----
export const MONK_COURSES = [
  { id: 'guard', icon: '◇', name: '受けの型', desc: '防御力と、すべての部位の耐性・我慢の最大値', color: '#9fe3ff',
    gain: { def: 2, resist: { all: 5 }, maxMp: 1 },
    lines: ['受けるときは、ぐっと腰を落として……そう！ からだが覚えるまで、何回でも！', 'あたしが打ち込むから、ぜんぶ受けてね。……えいっ、えいっ♪', 'ほら、背中まるめない！ 女の子に押されて、すぐ倒れちゃだめだよ', 'いまの、痛くなかった？ ……うん、ゆうしゃくん、ちょっと硬くなってきた！', '受け流すのも立派な技なんだよ。こう、ふわっと……そう、それ！'] },
  { id: 'strike', icon: '✊', name: '攻めの型', desc: '攻撃力・会心率・会心倍率', color: '#ff8a2a',
    gain: { atk: 2, critRate: 1, critMul: 1 },
    lines: ['踏み込みは、こう！ ……ゆうしゃくん、いまの一本、すっごくよかった！', '迷ったら、まっすぐ突く！ ほら、もう一回！', '腰がひけてる！ 相手が女の子でも、ためらったら負けだよ？', 'えいっ……わっ、あたしのほうが押された！ やるじゃん、ゆうしゃくん！', '一本取るまで、今日は帰さないからね！ ……なーんて、えへへ'] },
  { id: 'breath', icon: '≈', name: '息の型', desc: '我慢の最大値と、いちばん弱い部位の耐性', color: '#c9a0ff',
    gain: { maxMp: 2, resist: { weak: 8 }, weakN: 1 },
    lines: ['すって……はいて……。こらえるのは、息からだよ。……あたしの息、聞こえる？', '苦しくなったら、あたしの声を思い出して。……ほら、すって、はいて', '息が浅いと、甘い声に流されちゃうよ。ゆっくり、おなかで、ね', '目をつぶって、数えよ？ ひとつ、ふたつ……あたしの声だけ聞いてて', '囁かれても、息を止めない！ ……うん、さっきより、ずっと落ち着いてる'] },
  { id: 'grapple', icon: '⇄', name: '組み手', desc: '振りほどく力と、手・お尻の耐性', color: '#ffc08a',
    gain: { escape: 2, resist: { hand: 6, hip: 6 } },
    lines: ['つかまれたら、ひねって、抜ける！ ……って、あたしがくっついたままじゃ練習にならないね、えへへ', 'ほら、あたしを振りほどいてみて？ ……ぎゅー♡ ……あっ、ちがう、稽古、稽古！', '手首をつかまれたら、親指のほうへ抜く！ ……そう、上手！', 'うしろから抱きつかれたら、肘を張って……あれ、力、抜けてない？', 'あたしに勝てたら、サキュバスの腕なんて、すぐほどけるよ！'] },
  { id: 'weak', icon: '♡', name: '苦手つぶし', desc: '耐性の低い部位を 2 つ、大きく', color: '#ff9fd0',
    gain: { resist: { weak: 9 }, weakN: 2 },
    lines: ['ゆうしゃくんの苦手なところ、あたし、ちゃんと見てたよ。……今日は、そこを鍛えよ！', 'そこ、弱いでしょ？ ……だから、いっしょに強くしよ', '苦手なまま放っておくと、女の子たち、すぐそこばっかり狙ってくるよ？', 'ちょっと触っただけで、びくってした。……うん、今日はここ重点ね！', '弱いところって、恥ずかしいよね。でも、あたしには隠さなくていいよ'] }
];

// ---- 鍛錬の柱（武闘家ちゃんがいないとき）：ひとつだけ選ぶ ----
export function pillarChoices(B) {
  const P = B.heroTrain?.pillar ?? {};
  return [
    ...TRAIN_PARTS.map((a) => ({ id: `resist.${a}`, gain: { resist: { [a]: P.resist ?? 8 } } })),
    { id: 'atk', gain: { atk: P.atk ?? 2 } },
    { id: 'critRate', gain: { critRate: P.critRate ?? 2 } },
    { id: 'critMul', gain: { critMul: P.critMul ?? 2 } },
    { id: 'def', gain: { def: P.def ?? 3 } },
    { id: 'maxMp', gain: { maxMp: P.maxMp ?? 2 } },
    { id: 'escape', gain: { escape: P.escape ?? 2 } }
  ];
}
