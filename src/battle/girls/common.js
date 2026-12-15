// File: src/battle/girls/common.js
// 女の子ごとのしくみ（battle/girls/*.js）で共通に使う部品。c は Combat
import { chebyshev } from '../../dungeon/gridMath.js';
import { webMeterGain } from '../skillTree.js';

export const pick = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);

/**
 * たまっていくもの（save.currentRun.girlMeters[key]）を動かす。動いた後の値を返す
 * @param {{ max: number, label?: string, color?: string, popupAt?: number }} o  popupAt 以上動いたら、主人公の横に小さく出す
 */
const SHOW_METER_POPUPS = false;   // 2026-12-15：主人公の上に「安心 +10」などを出さない

export function addMeter(c, key, n, { max, label = null, color = '#ff9fd0', popupAt = 5 } = {}) {
  if (n > 0 && c.p) {   // スキルウェブ：溜まりやすい（meterGain）
    const g = webMeterGain(c.p, key, c.B);
    // 1 つずつ数えるもの（印・お願いの段など。上限 10 まで）は、端数を確率にして整数のまま（2026-12-11：お願いの段が小数になって飛んでいた）
    if (g !== 1 && Number.isInteger(n) && max <= 10) { const x = n * g; n = Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0); }
    else n *= g;
  }
  const before = c.meter(key);
  const after = Math.max(0, Math.min(max, before + n));
  if (after === before) return after;
  c.setMeter(key, after);
  const hero = c.exp?.hero;
  if (SHOW_METER_POPUPS && label && hero && Math.abs(after - before) >= popupAt) {
    const hb = c.body(hero);
    const d = after - before;
    c.fx({ type: 'callout', x: hb.x + 46, y: c.head(hero).y - 18, text: `${label} ${d > 0 ? '+' : ''}${Math.round(d)}`, color: d > 0 ? color : '#9fe3ff', size: 14, life: 1.0, rise: 12 });
  }
  return after;
}

/** 越えたしきい値（before < t <= after）のうち、いちばん大きいもの（無ければ null） */
export function crossed(before, after, list) {
  let out = null;
  for (const t of list) if (before < t && after >= t) out = t;
  return out;
}

/** 主人公の背後にいるか */
export function behindHero(c, e) {
  const hero = c.exp.hero;
  const d = hero.dir ?? { dx: 0, dy: 1 };
  return (e.tx - hero.tx) * d.dx + (e.ty - hero.ty) * d.dy < 0;
}

/** その子のうち、主人公にいちばん近い子 */
export function nearestOf(c, speciesId, { visible = false } = {}) {
  const hero = c.exp.hero;
  let best = null;
  let bd = Infinity;
  for (const u of c.exp.units) {
    if (u.kind !== 'enemy' || u.speciesId !== speciesId || u.hp <= 0) continue;
    if (visible && !c.exp.map?.isVisible?.(u.tx, u.ty)) continue;
    const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
    if (d < bd) { bd = d; best = u; }
  }
  return best ? { unit: best, dist: bd } : null;
}

/** その子の言葉で、ひとこと（いまも階にいれば） */
export function sayLater(c, e, sec, line) {
  if (!line) return;
  c.later(sec, () => { if (c.exp.units.includes(e)) c.speak(e, line); });
}
