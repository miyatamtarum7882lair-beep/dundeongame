// File: src/data/girlWebRim.js
// 女の子のスキルウェブの「尖り」と「縁」（2026-12-20。docs/skill-web.md「形・尖り・縁」）。1 人 21 個（ゾーンごとに 尖り 3・縁 4）。
//
//   尖り（edges）：その子の、いちばんの持ち味（focus）だけを伸ばすノード。3 つのゾーンの、輪の糸の上（大きなノードと小さなノードのあいだ）に 1 つずつ。
//     持ち味は、その子のデータから決まる：たまっていくもの → 遠距離攻撃 → 遠隔耳舐め魔法 → 金的 → もみほぐし → こぼれ技 → 拘束 → 看板の技。
//     ゾーンごとに、持ち味の別の面を伸ばす（例：たまっていくもの ＝ 看板の技・多いほど吸う・溜まり方）。段ごとに ×1.1 → ×1.15 → ×1.2
//
//   縁（rims）：ウェブの外枠（data/webShapes.js の形）の線の上のノード。外周 1 の先。4 つ目（いちばん遠い所）は「習得」：
//     魅了の縁 → 遠隔耳舐め魔法・系統の縁 → 金的・固有の縁 → もみほぐし。もとから使える子は、「◯◯の極み」（その技が強くなる）。
//     ほかの 3 つは、濃くする腕（その子の技で、経験値の濃さが上がりやすい）・技の磨き・絶頂の瞬間・拘束・拾い・こぼれ など
//
//   開く点（周の中の、そのゾーンの点。battle/skillTree.js。数値は balance.skillTree.edgeNeed・rimNeed）
//   効果の種類（新しいもの）：
//     { kind: 'learn', art }               その技（'lick' 遠隔耳舐め魔法・'kick' 金的・'knead' もみほぐし）を使えるようになる
//     { kind: 'art', art, power, speed }   その技の強さ（power：効き目・speed：出やすさ／かけ直しの早さ）
//     { kind: 'mul', key: 'density' }      その子の技が当たったときの、濃くなる量（battle/combatDensity.js）
import { ATTRS } from './enemies.js';
import { GIRL_METERS } from './girlMeters.js';
import { SKILL_STAGES } from './skillStages.js';
import { girlProfile } from './girlWebAuto.js';
import { EAR_LICKERS } from './earLickers.js';
import { KICKERS } from './kickLines.js';
import { KNEADERS } from './kneadLines.js';

export const EDGE_SIZE = 3;
export const RIM_SIZE = 4;
export const ART_NAMES = { lick: '遠隔耳舐め魔法', kick: '金的', knead: 'もみほぐし' };
/** その子が、もとから、その技を使うか */
export const nativeArt = (id, art) => Boolean((art === 'lick' ? EAR_LICKERS : art === 'kick' ? KICKERS : KNEADERS)[id]);

const STEP = [1.1, 1.15, 1.2];
const skillName = (id) => SKILL_STAGES[id]?.name ?? id;
const q = (id) => `「${skillName(id)}」`;
const uniq = (a) => [...new Set(a.filter(Boolean))];
const x = (v) => `×${Math.round(v * 100) / 100}`;
const N = (name, desc, effects, icon) => ({ name, desc, effects, icon });
const mul = (key, value) => ({ kind: 'mul', key, value });
const skillMul = (skills, value) => ({ kind: 'skillMul', skills: uniq(skills), value });
const RANK = ['', '・二', '・三'];

// その子だけ、持ち味を決めてある子（データからだと、別のものになる子）
const FOCUS_OF = { brattyMaid: 'lick', kneadKickSwimmer: 'knead', soleImp: 'kick', kissBunny: 'shot', sexyBunny: 'shot', loveBunny: 'shot' };
export const FOCUS_NAMES = { meter: 'しくみ', shot: '遠くからの技', lick: '耳舐め魔法', kick: '金的', knead: 'もみほぐし', spill: 'こぼし', bind: '拘束', sig: '看板の技' };

/** その子の持ち味 */
export function focusOf(id) {
  const P = girlProfile(id);
  if (!P) return null;
  if (FOCUS_OF[id]) return FOCUS_OF[id];
  if (P.gainMeter || P.drainMeter) return 'meter';
  if (P.shooter) return 'shot';
  if (nativeArt(id, 'lick')) return 'lick';
  if (nativeArt(id, 'kick')) return 'kick';
  if (nativeArt(id, 'knead')) return 'knead';
  if (P.spills.length) return 'spill';
  if (P.binds.length >= 2) return 'bind';
  return 'sig';
}

/** 持ち味の 3 つの面（魅了・系統・固有のゾーンに、1 つずつ）。それぞれ (段 0〜2) → ノード */
function aspects(P, focus) {
  const star = P.sig ?? P.big ?? P.plain[0] ?? P.choice ?? P.mine[0] ?? P.normal ?? P.all[0];
  const sigNode = (i) => N(`${q(star)}の尖り${RANK[i]}`, `${q(star)}の吸う量 ${x(STEP[i])}`, [skillMul([star], STEP[i])], 'edge');
  const mineNode = (i) => N(`${P.attrLabel}の尖り${RANK[i]}`, `${P.attrLabel}の技の吸う量 ${x(STEP[i])}`, [skillMul(P.mine, STEP[i])], 'edge');
  const climaxNode = (i) => N(`果てさせ上手${RANK[i]}`, `絶頂の瞬間の吸い上げ ${x(1 + (STEP[i] - 1) * 0.6)}`, [mul('climaxDrain', 1 + (STEP[i] - 1) * 0.6)], 'edge');
  const art = (a, field, label) => (i) => N(`${ART_NAMES[a]}の${label}${RANK[i]}`, `${ART_NAMES[a]}：${field === 'power' ? '効き目' : '出やすさ・かけ直しの早さ'} ${x(STEP[i])}`, [{ kind: 'art', art: a, [field]: STEP[i] }], 'edge');
  if (focus === 'meter') {
    const gm = P.gainMeter;
    const dm = P.drainMeter;
    const gl = gm ? GIRL_METERS[gm].label : '';
    const dl = dm ? GIRL_METERS[dm].label : '';
    const gain = gm ? (i) => N(`${gl}の尖り${RANK[i]}`, `「${gl}」の溜まり方 ${x(STEP[i])}`, [{ kind: 'meterGain', meter: gm, value: STEP[i] }], 'edge') : null;
    const drain = dm ? (i) => N(`${dl}の重さ${RANK[i]}`, `「${dl}」が多いほど吸う量が増える（いっぱいで ${x(STEP[i])}）`, [{ kind: 'meterDrain', meter: dm, per: STEP[i] - 1, max: GIRL_METERS[dm].max }], 'edge') : null;
    return [sigNode, drain ?? climaxNode, gain ?? mineNode];
  }
  if (focus === 'shot') {
    return [
      (i) => N(`遠くからの威力${RANK[i]}`, `遠距離攻撃：威力 ${x(STEP[i])}`, [{ kind: 'shot', power: STEP[i], every: 1, grow: 0 }], 'edge'),
      (i) => N(`遠くからの連射${RANK[i]}`, `遠距離攻撃：間隔 ${x(1 - (STEP[i] - 1) * 0.5)}`, [{ kind: 'shot', power: 1, every: 1 - (STEP[i] - 1) * 0.5, grow: 0 }], 'edge'),
      (i) => N(`遠くからの育ち${RANK[i]}`, `遠距離攻撃：育ち方 +${Math.round((STEP[i] - 1) * 200) / 100}`, [{ kind: 'shot', power: 1, every: 1, grow: (STEP[i] - 1) * 2 }], 'edge')
    ];
  }
  if (focus === 'lick' || focus === 'kick' || focus === 'knead') return [art(focus, 'power', '効き目'), art(focus, 'speed', '手数'), mineNode];
  if (focus === 'spill') {
    return [
      (i) => N(`こぼし技の尖り${RANK[i]}`, `こぼれ技の吸う量 ${x(STEP[i])}`, [skillMul(P.spills, STEP[i])], 'edge'),
      (i) => N(`こぼさせ上手${RANK[i]}`, `こぼれ技でこぼれる量 +${[0.3, 0.4, 0.5][i]} つぶん`, [{ kind: 'spillAdd', add: [0.3, 0.4, 0.5][i] }], 'edge'),
      (i) => N(`拾い食いの尖り${RANK[i]}`, `こぼれを拾うと ${x(STEP[i])} で育つ`, [{ kind: 'pickMul', value: STEP[i] }], 'edge')
    ];
  }
  if (focus === 'bind') {
    const b = P.binds;
    return [
      (i) => N(`${q(b[0])}の尖り${RANK[i]}`, `${q(b[0])}で吸う量 ${x(STEP[i])}`, [skillMul([b[0]], STEP[i])], 'edge'),
      climaxNode,
      (i) => N(`離さない腕${RANK[i]}`, `拘束で吸う量 ${x(1 + (STEP[i] - 1) * 0.7)}`, [skillMul(b, 1 + (STEP[i] - 1) * 0.7)], 'edge')
    ];
  }
  return [sigNode, climaxNode, mineNode];
}

/** その子に合った、金的・もみほぐしの型（習った子が、data/kickLines.js・kneadLines.js の、どの型の言葉・手つきを使うか） */
export function learnedStyle(id, art) {
  if (art === 'kick') return KICKERS[id] ?? (/Maid|Clerk|Nurse/.test(id) ? 'maid' : /Onee|Sister|Mama|Sensei|Nun|Saint|Witch/.test(id) ? 'onee' : /queen|Empress|princess|President|Fiend/i.test(id) ? 'queen' : 'imp');
  const P = girlProfile(id);
  return KNEADERS[id] ?? (P?.attr === 'foot' ? 'foot' : /Maid|Clerk|Nurse/.test(id) ? 'maid' : /Onee|Mama|Sister|Saint|Nun/.test(id) ? 'sweet' : 'hand');
}

/**
 * 縁の 4 つ目（縁の果て。2026-12-21：技の「習得」は、やめた。耳舐め魔法・金的・もみほぐしを使うのは、もとから使える子だけ：data/earLickers.js・kickers.js・kneaders.js）
 *   もとから使える子：その技の極み。ほかの子：その道の果て（魅了：吸う量と濃さ・系統：絶頂の瞬間・固有：濃さとこぼれ）
 */
const FAR = {
  lick: (P) => N('魅了の果て', `吸う量 ×1.1・${P.attrLabel || 'この子'}の技の吸う量 ×1.1`, [mul('drain', 1.1), skillMul(P.mine, 1.1)], 'passive'),
  kick: () => N('非情の果て', '絶頂の瞬間の吸い上げ ×1.2', [mul('climaxDrain', 1.2)], 'passive'),
  knead: () => N('戯れの果て', 'この子の技が当たったときの、経験値の濃くなる量 ×1.2・吸う量 ×1.05', [mul('density', 1.2), mul('drain', 1.05)], 'dense')
};
function farNode(P, art) {
  const name = ART_NAMES[art];
  if (nativeArt(P.id, art)) { const [pw, sp] = art === 'lick' ? [1.5, 1.25] : [1.3, 1.15]; return N(`${name}の極み`, `${name}：効き目 ×${pw}・出やすさ ×${sp}`, [{ kind: 'art', art, power: pw, speed: sp }], art); }   // 耳舐め魔法は、大きく伸びる（2026-12-20）
  return FAR[art](P);
}

const cache = new Map();
/** その子の尖りと縁（{ charm: { edges: [3], rims: [4] }, cruel: …, tease: … }。子の一覧に無い ID は null） */
export function rimNodes(id) {
  if (cache.has(id)) return cache.get(id);
  const P = girlProfile(id);
  if (!P) { cache.set(id, null); return null; }
  const focus = focusOf(id);
  const A = aspects(P, focus);
  const edges = (k) => STEP.map((_, i) => ({ ...A[k](i), edge: true, focus }));
  const part = P.attrLabel || ATTRS[P.attr]?.label || '';
  const bindSkills = P.binds;
  const gm = P.gainMeter;
  const dm = P.drainMeter;
  const trait = gm ? N(`${GIRL_METERS[gm].label}の縁`, `「${GIRL_METERS[gm].label}」の溜まり方 ×1.15`, [{ kind: 'meterGain', meter: gm, value: 1.15 }], 'stat')
    : dm ? N(`${GIRL_METERS[dm].label}の縁`, `「${GIRL_METERS[dm].label}」が多いほど吸う量が増える（いっぱいで ×1.15）`, [{ kind: 'meterDrain', meter: dm, per: 0.15, max: GIRL_METERS[dm].max }], 'stat')
      : P.shooter ? N('遠くからの縁', '遠距離攻撃：威力 ×1.12・間隔 ×0.94', [{ kind: 'shot', power: 1.12, every: 0.94, grow: 0 }], 'skill')
        : N(`${P.name}の縁`, '吸う量 ×1.05', [mul('drain', 1.05)], 'stat');
  const out = {
    charm: {
      edges: edges(0),
      rims: [
        N(`${part}で濃くする腕`, 'この子の技が当たったときの、経験値の濃くなる量 ×1.1', [mul('density', 1.1)], 'dense'),
        N(`${part}の磨き`, `${part}の技の吸う量 ×1.12`, [skillMul(P.mine, 1.12)], 'stat'),
        N('とろかす手管', '吸う量 ×1.04・絶頂の瞬間 ×1.03', [mul('drain', 1.04), mul('climaxDrain', 1.03)], 'stat'),
        farNode(P, 'lick')
      ]
    },
    cruel: {
      edges: edges(1),
      rims: [
        N('一滴も残さない', '絶頂の瞬間の吸い上げ ×1.08', [mul('climaxDrain', 1.08)], 'stat'),
        bindSkills.length ? N('ほどけない腕', '拘束で吸う量 ×1.15', [skillMul(bindSkills, 1.15)], 'stat') : N('逃がさない目', '吸う量 ×1.05', [mul('drain', 1.05)], 'stat'),
        N('煮つめる腕', 'この子の技が当たったときの、経験値の濃くなる量 ×1.1', [mul('density', 1.1)], 'dense'),
        farNode(P, 'kick')
      ]
    },
    tease: {
      edges: edges(2),
      rims: [
        N('拾い上手', 'こぼれを拾うと ×1.15 で育つ', [{ kind: 'pickMul', value: 1.15 }], 'passive'),
        trait,
        P.spills.length ? N('こぼさせる縁', 'こぼれ技でこぼれる量 +0.3 つぶん', [{ kind: 'spillAdd', add: 0.3 }], 'debuff') : N('鼻のきく縁', 'こぼれに気づくマス +1', [{ kind: 'pickReach', add: 1 }], 'passive'),
        farNode(P, 'knead')
      ]
    }
  };
  for (const z of Object.values(out)) z.rims = z.rims.map((n, i) => ({ ...n, rim: true, ...(i === RIM_SIZE - 1 ? { far: true } : {}) }));
  cache.set(id, out);
  return out;
}
