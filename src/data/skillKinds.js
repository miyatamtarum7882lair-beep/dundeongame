// File: src/data/skillKinds.js
// 技の種類（2026-12-01。docs/skill-kinds.md）。どの種類の技かで、演出・予告の札・効果音・チャームポイントの絵の出し方を変える。
//   種類は、技の定義（data/skills.js の category・setup・ultimate・resist・pull など）と数値（balance.skills）から決める。
//   結界・封印は、子ごとのしくみ（battle/girls/*.js・data/girlEscalation.js の rework）が付けるので、ここに技の名前で並べる。
import { SKILL_DEFS } from './skills.js';
import { B } from './balance.js';

/**
 * 種類の一覧（並びは判定の優先順ではなく、図鑑・説明の順）
 *   label：札・知らせの名前／color：札・演出の色／se：構えたときの音（null は技の音のまま）
 *   charm：チャームポイントの絵（押し当て・数字を絵の上に）を出すか
 */
export const SKILL_KINDS = {
  attack:   { id: 'attack',   label: '攻撃',     color: '#ffffff', se: null,          charm: true,  desc: 'ふつうの一撃。我慢を少し削る' },
  bind:     { id: 'bind',     label: '拘束',     color: '#c24dff', se: null,          charm: true,  desc: '捕まえて、焦らしながら吸う' },
  special:  { id: 'special',  label: '技',       color: '#ff9fd0', se: null,          charm: true,  desc: 'その子のチャームポイントで責める技' },
  drain:    { id: 'drain',    label: '吸精',     color: '#ff4f7a', se: null,          charm: true,  desc: '経験値を直接吸う技' },
  ranged:   { id: 'ranged',   label: '遠くから', color: '#ffb3e0', se: null,          charm: true,  desc: '3 マス以上離れていても届く技' },
  tempt:    { id: 'tempt',    label: '誘惑',     color: '#ff2d86', se: null,          charm: true,  desc: '受けるか断るかを選ばせる技' },
  move:     { id: 'move',     label: '引き寄せ', color: '#ff8fc8', se: null,          charm: true,  desc: '主人公を動かす・回り込む技' },
  strike:   { id: 'strike',   label: '予告',     color: '#ffd36b', se: null,          charm: false, desc: '床に予告を刻み、何ターンか後に降らせる技' },
  field:    { id: 'field',    label: '地形',     color: '#ffb36b', se: null,          charm: false, desc: '床に霧・ソファなどを置く技' },
  declare:  { id: 'declare',  label: '宣言',     color: '#c9b6ff', se: null,          charm: false, desc: '「あと◯回で果てる」と数える技' },
  barrier:  { id: 'barrier',  label: '結界',     color: '#9fe3ff', se: 'barrierRise', charm: false, desc: '主人公だけを通さない壁で、囲む・ふさぐ技' },
  domain:   { id: 'domain',   label: '領域',     color: '#ffb3e0', se: null,          charm: false, desc: '床に領域を広げ、その中で効く技' },   // 2026-12-02
  seal:     { id: 'seal',     label: '封印',     color: '#b49bff', se: 'sealLock',    charm: true,  desc: '主人公のスキルを、何ターンか使えなくする技' },
  ultimate: { id: 'ultimate', label: '最上位技', color: '#ffd36b', se: null,          charm: true,  desc: 'その子のいちばん強い技' }
};

// 結界を張る技（子ごとのしくみ）
export const BARRIER_SKILLS = new Set(['wchRoad', 'hypSway', 'pldStay', 'gooCage', 'casBet', 'mnRoom', 'saCage']);   // 2026-12-02：懺悔室・天使の檻
// 領域を広げる技（2026-12-02。チャームポイントの絵は出さない）
export const DOMAIN_SKILLS = new Set(['mmCradle', 'vdStage', 'hsTrace', 'hsUlt']);
// 封印する技（子ごとのしくみ・作り替えた技）
export const SEAL_SKILLS = new Set(['hoSeal', 'hoShow', 'hoCounter', 'maidReport', 'sisterDecree']);

const cache = new Map();

/** 技の種類（SKILL_KINDS の 1 つ） */
export function skillKindOf(skillId) {
  if (cache.has(skillId)) return cache.get(skillId);
  const def = SKILL_DEFS[skillId] ?? {};
  const nums = B.skills?.[skillId] ?? {};
  const setups = Array.isArray(def.setup) ? def.setup : def.setup ? [def.setup] : [];
  const has = (k) => setups.some((s) => s.kind === k);
  let id = 'special';
  if (def.category === 'bind') id = 'bind';
  else if (BARRIER_SKILLS.has(skillId) || has('barrier')) id = 'barrier';
  else if (DOMAIN_SKILLS.has(skillId)) id = 'domain';
  else if (SEAL_SKILLS.has(skillId)) id = 'seal';
  else if (has('strike')) id = 'strike';
  else if (has('terrain')) id = 'field';
  else if (has('declare')) id = 'declare';
  else if (has('push') || def.pull || def.blink) id = 'move';
  else if (def.ultimate) id = 'ultimate';
  else if (def.resist) id = 'tempt';
  else if (def.category === 'attack') id = 'attack';
  else if (nums.expRate) id = 'drain';
  else if ((nums.range ?? 1) >= 3) id = 'ranged';
  const k = SKILL_KINDS[id];
  cache.set(skillId, k);
  return k;
}

/** 種類ごとの技の一覧（図鑑・説明・テスト用） */
export function skillsByKind() {
  const out = {};
  for (const id of Object.keys(SKILL_DEFS)) (out[skillKindOf(id).id] ??= []).push(id);
  return out;
}
