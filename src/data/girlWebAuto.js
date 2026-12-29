// File: src/data/girlWebAuto.js
// スキルウェブを、その子のデータから組み立てる（2026-12-11。docs/skill-web.md「その子らしい小さなノード」）。
//   ・小さなノード（各ゾーン 4 つ・1 人 12）：前は全員おなじ「吸う量 +2%」だったのを、その子の技・しくみで作る
//       魅了（charm）：誘いの技・チャームポイントの技・看板の技
//       系統（cruel）：拘束・絶頂の瞬間・大技
//       固有（tease）：たまっていくもの（girlMeters）・遠距離攻撃（girlShots）・こぼれ（spillSkills）
//   ・あとから足したしくみのノード（data/girlWebExtras.js）：小さなノードの決まった席（EXTRA_SLOTS）を、その子だけのノードで置きかえる
//   ・ウェブが書かれていない子（あとから足した子）：大きなノードも、ここで組み立てる（autoTree）。
//     子を足すときは、敵の一覧（data/enemies.js）と系統（data/lineages.js の members）に足すだけで、ウェブ・全体図の席・結び目が付く
import { ENEMIES_BY_ID, ATTRS } from './enemies.js';
import { SKILL_DEFS } from './skills.js';
import { SKILL_STAGES } from './skillStages.js';
import { GIRL_METERS } from './girlMeters.js';
import { isShooter } from './girlShots.js';
import { isSpillSkill, SPILL_BINDS } from './spillSkills.js';
import { isIndirect } from './indirectSkills.js';
import { GIRL_WEB_EXTRAS } from './girlWebExtras.js';
import { mul, defBreak, defPierce } from './girlWebParts.js';

// たまっていくもののうち、溜まる量の倍率（meterGain）が効かないもの・主人公の得になってしまうもの
//   （addMeter を通らずに数え直す・上納は倒すと半分戻る）。この子たちは「多いほど吸う」（meterDrain）で伸ばす
export const METER_NO_GAIN = new Set(['fallenSister.count', 'headMaid.menu', 'pirate.cargo', 'bully.nick', 'collarImp.tribute']);
// 多いほど吸う（meterDrain）にも向かないもの（数え下ろす・上限が主人公の我慢で決まる・お金）
const METER_NO_DRAIN = new Set(['fallenSister.count', 'fallingAngel.debt', 'collarImp.tribute']);

export const skillName = (id) => SKILL_STAGES[id]?.name ?? id;
const q = (id) => `「${skillName(id)}」`;
// ノードの名前に使う、チャームポイントの呼び名
const ATTR_WORD = { mouth: '唇', bust: '胸', hip: 'お尻', foot: '足', hand: '指先', all: '全身' };
export const uniq = (a) => [...new Set(a.filter(Boolean))];
const list = (ids) => ids.map((s) => `「${skillName(s)}」`).join('');

/** その子の技・しくみのまとめ（ウェブを組み立てる材料） */
export function girlProfile(id) {
  const e = ENEMIES_BY_ID[id];
  if (!e) return null;
  const ok = (s) => s && SKILL_DEFS[s];
  const normal = ok(e.normalSkill) ? e.normalSkill : null;
  const skills = (e.skills ?? []).filter(ok);
  const binds = (e.bindSkills ?? []).filter(ok);
  const all = uniq([normal, ...skills, ...binds]);
  const attr = e.attr;
  const hits = skills.filter((s) => !isIndirect(s));   // 吸う技だけ（分身・蜜室・結界などは、吸わない。2026-12-29。data/indirectSkills.js）
  const nonBind = uniq([normal, ...hits]);
  const mine = attr === 'all' ? nonBind : nonBind.filter((s) => SKILL_DEFS[s].attr === attr);
  const choice = ok(e.choiceSkill) ? e.choiceSkill : null;
  const sig = hits.find((s) => /Sig$/.test(s)) ?? hits.find((s) => SKILL_DEFS[s].windupSe && !/Big$/.test(s)) ?? null;
  const big = hits.find((s) => /Big$/.test(s)) ?? null;
  const poses = hits.filter((s) => SKILL_DEFS[s].fx === 'pose' && s !== choice);
  const plain = hits.filter((s) => s !== choice && s !== sig && s !== big && !poses.includes(s));
  const spills = all.filter((s) => !isIndirect(s) && (isSpillSkill(s) || SPILL_BINDS[s]));
  const meters = Object.keys(GIRL_METERS).filter((k) => k.startsWith(`${id}.`));
  const gainMeter = meters.find((k) => !METER_NO_GAIN.has(k)) ?? null;
  const drainMeter = meters.find((k) => !METER_NO_DRAIN.has(k) && Number.isFinite(GIRL_METERS[k].max) && GIRL_METERS[k].max < 1000) ?? null;
  return {
    id, e, name: e.name ?? id, attr, attrLabel: ATTR_WORD[attr] ?? ATTRS[attr]?.label ?? '', normal, skills, binds, all, mine: mine.length ? mine : nonBind,
    choice, sig, big, poses, plain, spills, meters, gainMeter, drainMeter, shooter: isShooter(id)
  };
}

const N = (name, desc, effects, more = {}) => ({ name, desc, effects, ...more });
export const skillMul = (skills, value) => ({ kind: 'skillMul', skills: uniq(skills), value });
export const pctUp = (v) => `×${Math.round(v * 100) / 100}`;

/** 技の吸う量のノード（技が無ければ、吸う量の小さな上乗せ） */
function skillNode(name, skills, value, fallback = 1.02) {
  const s = uniq(skills);
  if (!s.length) return N(name, `吸う量 ${pctUp(fallback)}`, [mul('drain', fallback)]);
  return N(name, `${list(s)}の吸う量 ${pctUp(value)}`, [skillMul(s, value)]);
}

/**
 * その子の小さなノード（{ charm: [4], cruel: [4], tease: [4] }）。
 *   大きなノードより小さく、そのかわり、その子の得意なところだけを伸ばす（全員おなじ +2% はやめる）
 */
function baseMinors(P, extras = []) {
  const lead = P.choice ?? P.mine[0] ?? P.normal;   // 誘いの技（無ければ、チャームポイントの技）
  const star = P.sig ?? P.big ?? P.plain[0] ?? lead;   // 看板の技
  const heavy = [P.big, ...P.plain, P.normal].find((x) => x && x !== star && x !== lead) ?? star;   // 重い技（看板の技とは別のもの）
  const has = (kind, meter) => extras.some((n) => n.effects?.some((x) => x.kind === kind && x.meter === meter));
  const meterLabel = (k) => GIRL_METERS[k]?.label ?? '';
  const charm = [
    skillNode(`${q(lead)}の誘い上手`, [lead], 1.1),
    skillNode(`${P.attrLabel}の手ごたえ`, P.mine, 1.05),
    skillNode(`${q(star)}の冴え`, [star], 1.1),
    N(`${P.attrLabel}のとりこ`, `${P.attrLabel}の技の吸う量 ×1.04・吸う量 ×1.01`, [skillMul(P.mine, 1.04), mul('drain', 1.01)])
  ];
  const bindName = P.binds[0] ? skillName(P.binds[0]) : '拘束';
  const cruel = [
    P.binds.length ? skillNode(`${P.binds[0] ? q(P.binds[0]) : bindName}の締めつけ`, P.binds, 1.08) : N('離さない力', '絶頂の瞬間の吸い上げ ×1.02', [mul('climaxDrain', 1.02)]),
    N('一滴残らず', '絶頂の瞬間の吸い上げ ×1.03', [mul('climaxDrain', 1.03)]),
    heavy ? N(`${q(heavy)}の重み`, `${q(heavy)}の吸う量 ×1.1・当たると、25% の確率で守りくずれ`, [skillMul([heavy], 1.1), defBreak([heavy], 0.25)]) : skillNode('重み', [], 1.1),   // 守りくずし（2026-12-29。docs/defense.md）
    N(`${P.name}の底なし`, '絶頂の瞬間の吸い上げ ×1.04', [mul('climaxDrain', 1.04)])
  ];
  // 固有：その子のしくみ（たまっていくもの → 遠距離 → こぼれ）の順に、あるものを伸ばす
  const traits = [];
  if (P.gainMeter) traits.push(N(`${meterLabel(P.gainMeter)}の育ち`, `「${meterLabel(P.gainMeter)}」の溜まり方 ×1.12`, [{ kind: 'meterGain', meter: P.gainMeter, value: 1.12 }]));
  if (P.drainMeter && !has('meterDrain', P.drainMeter)) {   // あとから足したノードに同じものがあれば、そちらだけ
    const max = GIRL_METERS[P.drainMeter].max;
    traits.push(N(`${meterLabel(P.drainMeter)}の重み`, `「${meterLabel(P.drainMeter)}」が多いほど吸う量が増える（いっぱいで ×1.08）`, [{ kind: 'meterDrain', meter: P.drainMeter, per: 0.08, max }]));
  }
  if (P.shooter) traits.push(N('遠くからの手管', '遠距離攻撃：威力 ×1.08・間隔 ×0.95', [{ kind: 'shot', power: 1.08, every: 0.95, grow: 0 }]));
  if (P.spills.length) traits.push(N('こぼさせ上手', `こぼれ技（${list(P.spills)}）でこぼれる量 +0.25 つぶん`, [{ kind: 'spillAdd', add: 0.25 }]));
  const fill = [
    N('こぼれへの嗅覚', 'こぼれに気づくマス +1', [{ kind: 'pickReach', add: 1 }]),
    N('拾い食いの癖', '拾ったこぼれで育つ量 ×1.1', [{ kind: 'pickMul', value: 1.1 }]),
    skillNode(`${P.poses[0] ? skillName(P.poses[0]) : '見せつけ'}の見せ場`, P.poses, 1.08)
  ];
  const tease = [...traits, ...fill].slice(0, 3);
  tease.push(N(`${P.name}らしさ`, '吸う量 ×1.02・絶頂の瞬間 ×1.01', [mul('drain', 1.02), mul('climaxDrain', 1.01)]));
  return { charm, cruel, tease };
}

/** 技の吸う量・当たると一時状態だけのノードは、説明を技の本当の名前から作る（書き手の言いかえとずれないように） */
function effectDesc(effects) {
  if (!effects?.length || !effects.every((x) => x.kind === 'skillMul' || x.kind === 'onHit')) return null;
  return effects.map((x) => (x.kind === 'skillMul'
    ? `${list(x.skills)}の吸う量 ${pctUp(x.value)}`
    : `${list(x.skills)}が当たると、${Math.round((x.chance ?? 1) * 100)}% の確率で${ST_NAME[x.status] ?? x.status}（${x.turns ?? 1} ターン）`)).join('。');
}

// あとから足したしくみのノード（data/girlWebExtras.js）を置く席（この順に埋める）。
//   どれも、全員おなじ形の「らしさ・とりこ・底なし」から先に置きかえる（その子の芯の小さなノードは残す）
export const EXTRA_SLOTS = [['tease', 3], ['charm', 3], ['cruel', 3], ['cruel', 1], ['charm', 1]];

const minorCache = new Map();
/** その子の小さなノード（{ charm, cruel, tease }。敵の一覧に無い子は null） */
export function minorNodesOf(id) {
  if (minorCache.has(id)) return minorCache.get(id);
  const P = girlProfile(id);
  if (!P) { minorCache.set(id, null); return null; }
  const extras = GIRL_WEB_EXTRAS[id] ?? [];
  const out = baseMinors(P, extras);
  extras.slice(0, EXTRA_SLOTS.length).forEach((node, k) => {
    const [z, i] = EXTRA_SLOTS[k];
    out[z][i] = { ...node, desc: effectDesc(node.effects) ?? node.desc, extra: true };
  });
  minorCache.set(id, out);
  return out;
}

// ---- ウェブが書かれていない子（あとから足した子）の、大きなノード・ブリッジ・中央 ----
const ST_NAME = { gazeLocked: '見とれる', weakExposed: '吸われやすくなる', handLed: '脱力する', limp: '骨抜きになる', manaLeak: '我慢がゆるむ', dreamFog: '夢の霧に包まれる', footTamed: '足どめされる' };
const onHit = (skills, status, turns, chance) => ({ kind: 'onHit', skills: uniq(skills), status, turns, chance });

/** その子のデータだけから作るウェブ（data/skillTrees.js の SKILL_TREES に無い子に使う） */
export function autoTree(id) {
  const P = girlProfile(id);
  if (!P) return null;
  const lead = P.choice ?? P.mine[0] ?? P.normal;
  const star = P.sig ?? P.big ?? P.plain[0] ?? lead;
  const heavy = P.big ?? P.sig ?? star;
  const hitNode = (name, skills, status, turns, chance) => {
    const s = uniq(skills);
    return s.length
      ? N(name, `${list(s)}が当たると、${Math.round(chance * 100)}% の確率で${ST_NAME[status]}（${turns} ターン）`, [onHit(s, status, turns, chance)])
      : N(name, '吸う量 ×1.05', [mul('drain', 1.05)]);
  };
  const meter = P.gainMeter ?? null;
  return {
    auto: true,
    branchNames: { charm: `${P.attrLabel}の道`, cruel: '拘束の道', tease: `${P.name}の道` },
    favorite: P.binds.length ? ['bind', 'skill'] : ['skill', 'gaze'],
    charm: [
      skillNode(`${P.attrLabel}のひと押し`, P.mine, 1.2, 1.05),
      hitNode(`${skillName(lead)}の誘惑`, [lead], 'gazeLocked', 1, 0.3),
      skillNode(`${skillName(star)}の主`, [star], 1.3, 1.05),
      N(`${P.attrLabel}の極み`, `${P.attrLabel}の技の吸う量 ×1.2・絶頂の瞬間 ×1.1`, [skillMul(P.mine, 1.2), mul('climaxDrain', 1.1)]),
      N(`${P.name}の甘い熱`, '絶頂の瞬間の吸い上げ ×1.2・吸う量 ×1.05', [mul('climaxDrain', 1.2), mul('drain', 1.05)])
    ],
    cruel: [
      skillNode('離さない腕', P.binds, 1.2, 1.05),
      N('搾りの手つき', '絶頂の瞬間の吸い上げ ×1.1', [mul('climaxDrain', 1.1)]),
      skillNode(`${skillName(heavy)}の重み`, [heavy], 1.25, 1.05),
      (() => { const n = hitNode('追い打ち', P.binds.length ? P.binds : [heavy], 'limp', 2, 0.4); return N(n.name, `${n.desc}・この子の技は、防御力を 10% 無視する`, [...n.effects, defPierce(0.1)]); })(),
      N('こぼさせの手', 'こぼれ技でこぼれる量 +0.5 つぶん・こぼれに気づくマス +2', [{ kind: 'spillAdd', add: 0.5 }, { kind: 'pickReach', add: 2 }])
    ],
    tease: [
      meter ? N(`${GIRL_METERS[meter].label}の高まり`, `「${GIRL_METERS[meter].label}」の溜まり方 ×1.3`, [{ kind: 'meterGain', meter, value: 1.3 }]) : N('くすくす笑い', '吸う量 ×1.08', [mul('drain', 1.08)]),
      skillNode(`${skillName(lead)}の見せ場`, [lead, ...P.poses], 1.3, 1.05),
      hitNode('甘い罠', [lead], 'weakExposed', 2, 0.5),
      N(`${P.name}の虜`, '吸う量 ×1.1', [mul('drain', 1.1)]),
      N('目の前の収穫', '拾ったこぼれで育つ量 ×1.4・こぼれに気づくマス +1', [{ kind: 'pickMul', value: 1.4 }, { kind: 'pickReach', add: 1 }])
    ],
    complete: N(`完全な${P.name}`, '吸う量 ×1.5・絶頂の瞬間 ×1.5', [mul('drain', 1.5), mul('climaxDrain', 1.5)])
  };
}

/** 外周の名前が書かれていない子の名前（[チャーム 1, チャーム 2, 系統 1, 系統 2, 固有 1, 固有 2]） */
export function autoOuterNames(id) {
  const P = girlProfile(id);
  if (!P) return null;
  return [`${P.attrLabel}の極み`, 'こぼし上手', `${P.name}の搾り`, `${P.binds[0] ? skillName(P.binds[0]) : '腕の中'}の檻`, `${P.name}の手口`, '拾い上手'];
}
