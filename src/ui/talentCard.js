// File: src/ui/talentCard.js
// 図鑑の「素質」のカード（2026-12-31。data/girlTalents.js・docs/skill-web.md 1 章「素質」）
//   上：その子の素質。身についたものは明るく、段（I〜III）を点で。まだのものは、うすく（何が身につくかは、先に見える）
//   下：吸う強さの棒。小さなノード（1 人 36 こ。どれも数 % ずつ）は、1 つずつ読まなくても、この棒を見れば分かる
import { card, el } from './uiKit.js';
import { GIRL_TALENTS, TALENTS, TALENT_MAX, talentDesc } from '../data/girlTalents.js';
import { girlProfile } from '../data/girlWebAuto.js';
import { BRANCH_IDS } from '../data/skillTrees.js';
import { lapStart, treeLap, treeMul, webSkillMul, webTalents } from '../battle/skillTree.js';
import { themeOf } from '../data/enemyThemes.js';

/** 吸う強さ：[見出し, 倍率]。いちばん伸びた技で見る */
export function webStrength(p, id, B) {
  const P = girlProfile(id);
  const drain = treeMul(p, id, 'drain', B), best = (ids) => Math.max(1, ...ids.map((s) => webSkillMul(p, id, s, B)));
  return [['技', drain * best(P?.all.filter((s) => !P.binds.includes(s)) ?? [])], ['拘束', drain * best(P?.binds ?? [])], ['絶頂の瞬間', treeMul(p, id, 'climaxDrain', B)]];
}
/** いまの周を回り終えたときの強さ（いちばん大きい数が、棒の右はし） */
function strengthAtLapEnd(p, id, B) {
  const n = lapStart(treeLap(p, id, B) + 1, B);
  return webStrength({ ...p, skillTrees: { ...p.skillTrees, [id]: { pts: Object.fromEntries(BRANCH_IDS.map((b) => [b, n])), complete: true } } }, id, B);
}

export function buildTalentCard({ p, B, id }) {
  const list = GIRL_TALENTS[id] ?? [], lv = webTalents(p, id, B).lv, main = themeOf(id).main;
  const box = card(`素質　${list.filter((x) => lv[x.id]).length} / ${list.length}`, { compact: true, help: 'ウェブの大きなノードで身につく。\n周を重ねると、強くなる（3 段まで）' });
  const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 10px', alignItems: 'center' });
  for (const { id: t } of list) {
    const n = lv[t] ?? 0, T = TALENTS[t];
    const badge = el('div', T.mark, {
      width: '28px', height: '28px', borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: '900', fontSize: '15px', boxSizing: 'border-box',
      color: n ? '#fff' : '#9a869f', background: n ? `${main}66` : 'rgba(255,255,255,.05)', border: `2px solid ${n ? main : '#ffffff22'}`
    });
    const body = el('div', '', { minWidth: '0', opacity: n ? '1' : '.62' }), head = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 'bold' });
    const pips = el('span', '●'.repeat(n) + '○'.repeat(TALENT_MAX - n), { color: n ? main : '#9a869f', fontSize: '10px', letterSpacing: '2px' });
    pips.setAttribute('aria-label', n ? `${n} 段` : 'まだ');
    head.append(el('span', T.name), pips);
    body.append(head, el('div', talentDesc(t, Math.max(1, n), B), { fontSize: '12px', color: '#d9c4e0', lineHeight: '1.45' }));
    grid.append(badge, body);
  }
  box.append(grid, strengthBars(p, B, id, main));
  return box;
}

function strengthBars(p, B, id, main) {
  const now = webStrength(p, id, B);
  const top = Math.max(...now.map(([, v]) => v), ...strengthAtLapEnd(p, id, B).map(([, v]) => v));   // 3 本とも、同じものさし（2026-12-31。前は 1 本ずつ違って、×2.3 と ×1.0 が同じ長さだった）
  const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '4px 10px', alignItems: 'center', fontSize: '12px', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #ffffff14' });
  grid.append(el('div', '吸う強さ', { gridColumn: '1 / -1', color: '#e6d8ea', fontWeight: 'bold' }));
  for (const [label, v] of now) {
    const track = el('div', '', { height: '9px', borderRadius: '5px', background: 'rgba(0,0,0,.45)', overflow: 'hidden' });
    track.append(el('div', '', { height: '100%', width: `${Math.round(100 * v / top)}%`, borderRadius: '5px', background: `linear-gradient(90deg, #ff2d86, ${main})` }));
    grid.append(el('span', label, { color: '#cbbbd0' }), track, el('span', `×${v >= 10 ? Math.round(v) : v.toFixed(1)}`, { fontWeight: 'bold', color: v > 1.05 ? '#ffd6ec' : '#cbbbd0', textAlign: 'right' }));
  }
  return grid;
}
