// File: src/data/girlTalents.js
// 素質（2026-12-31）：女の子のウェブの、大きなノードの中身。戦っていて、見て分かる変化だけにする。説明は docs/skill-web.md 1 章「素質」
//   前は、大きなノード 1,875 のうち 667 が「吸う量 ×1.2」のように数が増えるだけで、育っても、何が変わったのか分からなかった
//   ・言葉は、蜜室の効き目（data/girlDomains.js）と同じ。蜜室の中だけで起きていたことが、その子の身について、どこでも起きる
//   ・1 本の道に 1〜2 つ、1 人に 3〜6 つ。同じ物は、1 人に 1 つ。周を重ねると、I → II → III と強くなる（数値は B.talent の並び）
//   ・効き目は battle/combatTalents.js。働いた瞬間に、その子の上に短い言葉が出る
import { B } from './balance.js';
import { ENEMIES_BY_ID } from './enemies.js';
import { lineageOf } from './lineages.js';
import { girlDomainOf } from './girlDomains.js';

const pct = (v) => `${Math.round(v * 100)}%`;
/**
 * name 名前（ノード・図鑑・戦闘で、同じ言葉）・mark ノードの絵の中の 1 文字・desc 説明（n：その段の数値）・pop 働いた瞬間の言葉
 * se 働いた瞬間の音（core/synth/talents.js。2026-12-31）。call と mana は、呼ぶ声（callGirl）・魔力を吸われる音（manaPull）が、もう鳴っているので無し
 */
export const TALENTS = {
  swift: { name: '速く動く', mark: '速', pop: 'はやい♡', se: 'talSwift', desc: (n) => (n.every > 1 ? `離れていると、${n.every} ターンに 1 回、2 マス動く` : '離れていると、2 マスずつ動く') },
  reach: { name: '離れても触れてくる', mark: '届', pop: '届いちゃった♡', se: 'talReach', desc: (n) => `となりでしか使えない技が、${1 + n.add} マス先まで届く` },
  hold: { name: 'ほどきにくい', mark: '離', pop: '離さない♡', se: 'talHold', desc: (n) => `捕まると、ほどくのに ×${n.mul} かかる` },
  mend: { name: '傷がふさがる', mark: '治', pop: 'おいしい♡', se: 'talMend', desc: (n) => `技で経験値を吸うと、HP +${pct(n.hpRate)}` },
  guard: { name: '攻撃が通りにくい', mark: '守', pop: 'きかないよ♡', se: 'talGuard', desc: (n) => `はじめの ${n.hits} 回は、攻撃が半分しか通らない` },
  sure: { name: 'よけられない', mark: '必', pop: 'よけられない！', se: 'talSure', desc: (n) => `よけたはずの技が、曲がって当たる（${n.every} ターンに 1 回）` },
  gather: { name: 'こぼれを集める', mark: '拾', pop: 'もーらい♡', se: 'talGather', desc: (n) => `${n.r} マス以内のこぼれを、毎ターン 1 つ、引き寄せて拾う` },
  heat: { name: '濃くなっていく', mark: '熱', pop: 'あつくなってきた♡', se: 'talHeat', desc: (n) => `となりにいるあいだ、経験値の濃さ +${n.density}` },
  again: { name: 'つづけざま', mark: '連', pop: 'もう一回♡', se: 'talAgain', desc: (n) => `技が当たると、${pct(n.chance)} で、次の番に 2 回動く` },
  call: { name: 'みんなを呼ぶ', mark: '呼', pop: 'みんな、おいで♡', desc: (n) => `捕まえると、${n.r} マス以内の子が、${n.steps} マスずつ寄ってくる` },
  rise: { name: '立ちなおる', mark: '起', pop: 'まだ、終わってないよ♡', se: 'talRise', desc: (n) => `倒れても、1 回だけ HP ${pct(n.hpRate)} で立ちなおる` },
  mana: { name: '魔力も吸う', mark: '魔', pop: '魔力も、ちょうだい♡', desc: (n) => `技が当たると、魔力も ${pct(n.rate)} 吸う` },
  share: { name: 'おすそわけ', mark: '分', pop: 'おすそわけ♡', se: 'talShare', desc: (n) => `技で経験値を吸うと、${n.r} マス以内の子の HP +${pct(n.hpRate)}・${n.turns} ターン強くなる` },
  pluck: { name: 'もうひと粒', mark: '奪', pop: 'もうひとつ、もらうね♡', se: 'talPluck', desc: (n) => `果てさせると、${pct(n.chance)} で、勇者のウェブをもう 1 つ奪う` }
};
export const TALENT_IDS = Object.keys(TALENTS);
export const TALENT_MAX = 3;
export const TALENT_ROMAN = ['', 'I', 'II', 'III'];

/** その段の数値（B.talent の並びから） */
export function talentNums(id, lv, cfg = B) {
  const out = {};
  for (const [k, v] of Object.entries(cfg.talent[id])) out[k] = Array.isArray(v) ? v[Math.max(1, Math.min(TALENT_MAX, lv)) - 1] : v;
  return out;
}
export const talentDesc = (id, lv, cfg = B) => TALENTS[id].desc(talentNums(id, lv, cfg));

// ---- だれが、どれを持つか ----
//   チャームポイントの道：部位から／系統の道：系統から／固有の道：その子の蜜室の効き目から（蜜室は、子ごとに手で決めてある）
const BY_PART = {
  bust: ['hold', 'heat', 'mend'], mouth: ['mana', 'mend', 'heat'], hand: ['again', 'gather', 'mana'],
  foot: ['reach', 'sure', 'hold'], hip: ['heat', 'guard', 'hold'], all: ['share', 'again', 'heat']
};
const BY_LINEAGE = {
  thief: ['gather', 'swift', 'again'], imp: ['swift', 'again', 'pluck'], maid: ['call', 'share', 'sure'], succubus: ['mend', 'pluck', 'mana'],
  gal: ['call', 'guard', 'share'], onee: ['hold', 'mend', 'guard'], fallen: ['guard', 'rise', 'reach'], idol: ['share', 'call', 'swift'],
  bunny: ['swift', 'heat', 'again'], monster: ['rise', 'reach', 'swift'], school: ['sure', 'pluck', 'call'], other: ['pluck', 'rise', 'mana']
};
const BY_DOMAIN = { mire: 'reach', hop: 'swift', crowd: 'call', dice: 'pluck', swell: 'gather' };   // 蜜室だけの効き目は、いちばん近いものへ。ほかは、同じ名前

const numericOnly = new Set(['mul', 'skillMul', 'spillAdd', 'pickMul', 'pickReach', 'ultMul', 'defPierce', 'art', 'shot']);
/** 数が増えるだけのノードか */
export const isNumericNode = (n) => Boolean(n?.effects?.length) && n.effects.every((e) => numericOnly.has(e.kind));

/** 経験値を吸う技が、拘束のほかに無い子：吸ったときに働く素質（傷がふさがる・おすそわけ）は、起きないので出さない（tools/test-girl-talents.mjs が見張る） */
const NO_SIP = new Set(['witchSuccubus']);
const SIP = new Set(['mend', 'share']);

/** 素質のノード（説明は、1 周目の段。画面では、いまの周の段で書きなおす：battle/skillTree.js の treeView） */
const nodeOf = (id, more = {}) => ({ name: TALENTS[id].name, desc: talentDesc(id, 1, B), talent: id, icon: 'talent', mark: TALENTS[id].mark, effects: [{ kind: 'talent', id }], ...more });

/** その子の道ごとの、置く席：数が増えるだけの大きなノードの、はじめと終わり（無い道は、その先の外周 1） */
function seatsOf(tree, road) {
  const at = [0, 1, 2, 3, 4].filter((i) => isNumericNode(tree[road]?.[i]));
  return at.length > 1 ? [at[0], at.at(-1)] : at.length ? at : ['outer'];
}

/** 外周に置いた素質（data/girlOuter.js が、作るときに見る） */
const OUTER = new Map();
export const outerTalent = (id, road) => OUTER.get(id)?.[road] ?? null;

/** 子ごとの素質：{ 子: [{ id, road, at（0〜4・'outer'）}] } */
export const GIRL_TALENTS = {};

/** ウェブに素質を置く（data/skillTrees.js の終わりで 1 回。trees を書きかえる） */
export function plantTalents(trees) {
  const count = Object.fromEntries(TALENT_IDS.map((t) => [t, 0]));   // 持っている人数：候補の中から、いま少ないものを選ぶ（ひとつに偏らないように）
  for (const [id, tree] of Object.entries(trees)) {
    const e = ENEMIES_BY_ID[id];
    if (!e) continue;
    const own = girlDomainOf(id).traits.map((t) => BY_DOMAIN[t] ?? t);
    const part = BY_PART[e.attr] ?? BY_PART.all, line = BY_LINEAGE[lineageOf(id)] ?? BY_LINEAGE.other;
    const used = new Set();
    const few = (list) => list.filter((x) => !used.has(x) && !(NO_SIP.has(id) && SIP.has(x))).sort((a, b) => count[a] - count[b])[0];
    const take = (list) => { const t = few(list) ?? few(TALENT_IDS); used.add(t); count[t] += 1; return t; };
    // 固有の道から先に取る（その子の持ち味が、よその道に取られないように）
    const got = {};
    for (const [road, list] of [['tease', own], ['charm', part], ['cruel', line]]) got[road] = seatsOf(tree, road).map((at) => ({ at, id: take(list) }));
    const next = { ...tree };
    for (const road of ['charm', 'cruel', 'tease']) for (const t of got[road]) {
      (GIRL_TALENTS[id] ??= []).push({ id: t.id, road, at: t.at });
      if (t.at === 'outer') { if (!OUTER.has(id)) OUTER.set(id, {}); OUTER.get(id)[road] = nodeOf(t.id, { outer: true }); continue; }
      if (next[road] === tree[road]) next[road] = [...tree[road]];
      next[road][t.at] = nodeOf(t.id);
    }
    trees[id] = next;
  }
}
