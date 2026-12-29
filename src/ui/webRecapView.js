// File: src/ui/webRecapView.js
// 冒険の終わり（クリア・撤退・ゲームオーバー）に、スキルウェブの全体図を出して、この冒険でどれだけ進んだかを見せる（2026-12-09）
//   1. 全体図を、進んだ子たちが収まるように寄せる
//   2. 子ごとに、新しく開いたノードを光らせる（輪が広がる・数字が増える・音が一段ずつ上がる）
//   3. 数え終えたら、全体を映す。押す（Enter・Space）と閉じる。途中で押すと、残りを一度に光らせる
//   位置はすべて WEB_WORLD（lineages.js の席から自動で並ぶ）と layoutFor（子の ID）から取る。並べ方を変えても、そのまま動く
import { el } from './uiKit.js';
import { registerWorldCover } from './worldCover.js';
import { createWebViewer, WEB_WORLD } from './webWorld.js';
import { nodeRadius } from './webDraw.js';
import { layoutFor } from '../data/webLayout.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { LINEAGES } from '../data/lineages.js';
import { webSnapshotAll, webDiff, webTotalOf } from '../battle/webProgress.js';

const PER_GIRL = 0.42;   // 1 人ごとの間（秒）
const MAX_EACH = 14;     // 1 人ずつ見せるのは、ここまで（残りは最後にまとめて）

/**
 * @param {{ save, B, before: object, title?: string, sub?: string, playSE?: Function, fontFamily?: string, onClose?: Function }} o
 *   before：冒険に入ったときの webSnapshotAll
 */
export function openWebRecap({ save, B, before, title = '冒険の終わり', sub = '', playSE = () => {}, fontFamily = 'sans-serif', onClose = () => {} }) {
  const p = save.persistent;
  const after = webSnapshotAll(p, B);
  const rows = [];
  let total0 = 0;
  let total1 = 0;
  for (const s of WEB_WORLD.places) {
    if (!s.id || !after[s.id]) continue;
    const b = before?.[s.id] ?? { laps: 0, ids: [] };
    total0 += webTotalOf(b, s.id);
    total1 += webTotalOf(after[s.id], s.id);
    const d = webDiff(b, after[s.id], s.id);
    if (d.gained > 0) rows.push({ place: s, id: s.id, diff: d });
  }
  rows.sort((a, c) => c.diff.gained - a.diff.gained);
  const gainedAll = rows.reduce((n, r) => n + r.diff.gained, 0);

  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '1200', display: 'flex', flexDirection: 'column', background: '#0b0810', color: '#fff', fontFamily, opacity: '0', transition: 'opacity .35s' });
  const top = el('div', '', { display: 'flex', alignItems: 'baseline', gap: '16px', padding: '12px 18px', borderBottom: '2px solid #ff6fb555', flexWrap: 'wrap' });
  const head = el('div', `${title}　女の子のウェブ`, { fontSize: '24px', fontWeight: 'bold', color: '#ffb9dc' });
  const counter = el('div', '', { fontSize: '18px', color: '#ffd6ec' });
  const plus = el('div', '', { fontSize: '26px', fontWeight: 'bold', color: '#ff4fa3', textShadow: '0 0 12px #ff2d8688' });
  top.append(head, counter, plus);
  if (sub) top.append(el('div', sub, { fontSize: '13px', color: '#d9c4e0' }));
  const wrap = el('div', '', { flex: '1', position: 'relative' });
  const chips = el('div', '', { display: 'flex', gap: '6px', flexWrap: 'wrap', padding: '8px 18px', borderTop: '1px solid #ffffff14', minHeight: '30px', alignItems: 'center' });
  const foot = el('div', '', { padding: '6px 18px 10px', color: '#9c8aa3', fontSize: '12px' });
  root.append(top, wrap, chips, foot);
  document.body.append(root);
  registerWorldCover(root);   // 濃さが 1 になったら、下のマップを描かない（2026-12-19）
  requestAnimationFrame(() => { root.style.opacity = '1'; });

  const hide = Object.fromEntries(rows.map((r) => [r.id, new Set(r.diff.fresh)]));
  const pulses = [];   // { x, y, r, t, color }（世界の座標）
  let shownTotal = total0;
  const setCounter = () => {
    counter.textContent = `開いたノード ${shownTotal.toLocaleString()}`;
    plus.textContent = shownTotal > total0 ? `+${(shownTotal - total0).toLocaleString()}` : rows.length ? '' : '±0';
  };
  setCounter();
  const chipOf = {};
  for (const r of rows.slice(0, 24)) {
    const def = ENEMIES_BY_ID[r.id];
    const c = el('div', `${def?.name ?? r.id} +${r.diff.gained}${r.diff.lapUp ? `（${r.diff.lapUp} 周）` : ''}`, { fontSize: '12px', padding: '3px 8px', borderRadius: '10px', border: `1px solid ${LINEAGES[r.place.lineage]?.color ?? '#ff6fb5'}88`, color: '#9c8aa3', transition: 'color .2s, background .2s' });
    chipOf[r.id] = c;
    chips.append(c);
  }
  if (rows.length > 24) chips.append(el('div', `ほか ${rows.length - 24} 人`, { fontSize: '12px', color: '#9c8aa3' }));
  if (!rows.length) chips.append(el('div', '今回の冒険では、ウェブは進まなかった', { fontSize: '13px', color: '#d9c4e0' }));

  const overlay = (g, { W2S, z }) => {
    const now = performance.now();
    for (const q of pulses) {
      const k = (now - q.t) / 700;
      if (k >= 1 || k < 0) continue;
      const s = W2S(q.x, q.y);
      g.save();
      g.globalAlpha = 1 - k;
      g.strokeStyle = q.color;
      g.lineWidth = Math.max(1.5, 4 * z);
      g.shadowColor = q.color;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(s.x, s.y, q.r * z + 6 + 26 * k, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  };
  const viewer = createWebViewer({ save, B, container: wrap, hide, overlay, layers: false });

  // ---- カメラ：世界の範囲が画面に収まるように、なめらかに動く ----
  const fitOf = (minX, maxX, minY, maxY) => {
    const w = viewer.canvas.clientWidth || 800;
    const h = viewer.canvas.clientHeight || 600;
    const z = Math.min(w / Math.max(1, maxX - minX), h / Math.max(1, maxY - minY), 0.9);
    return { z, x: w / 2 - ((minX + maxX) / 2) * z, y: h / 2 - ((minY + maxY) / 2) * z };
  };
  let fly = null;
  const flyTo = (to, sec) => { fly = { from: { ...viewer.cam }, to, t0: performance.now(), sec }; };
  const allBox = () => { const b = WEB_WORLD.bounds; return fitOf(b.minX, b.maxX, b.minY, b.maxY); };
  const placesBox = (list) => {
    const xs = list.map((r) => r.place.x);
    const ys = list.map((r) => r.place.y);
    return fitOf(Math.min(...xs) - 520, Math.max(...xs) + 520, Math.min(...ys) - 560, Math.max(...ys) + 520);
  };

  // ---- 進んだ分を、子ごとに光らせる ----
  const steps = [];
  const each = rows.slice(0, MAX_EACH);
  each.forEach((r, k) => steps.push({ at: 1.2 + k * PER_GIRL, rows: [r] }));
  if (rows.length > MAX_EACH) steps.push({ at: 1.2 + each.length * PER_GIRL, rows: rows.slice(MAX_EACH) });
  const endAt = (steps.at(-1)?.at ?? 0.6) + 0.5;
  let done = 0;
  let finished = false;
  let closing = false;
  const t0 = performance.now();

  function light(r, k) {
    const L = layoutFor(r.id);
    const col = r.diff.lapUp ? '#ffd36b' : '#ff4fa3';
    for (const id of r.diff.fresh) {
      const n = L.byId[id];
      if (n) pulses.push({ x: r.place.x + n.x, y: r.place.y + n.y, r: nodeRadius(n.kind), t: performance.now() + Math.random() * 180, color: col });
    }
    pulses.push({ x: r.place.x, y: r.place.y, r: 380, t: performance.now(), color: col });   // ウェブ全体に、ふわっと輪
    hide[r.id]?.clear();
    shownTotal += r.diff.gained;
    setCounter();
    const c = chipOf[r.id];
    if (c) Object.assign(c.style, { color: '#fff0f7', background: '#ff2d8633' });
    playSE('webStep', { params: { step: Math.min(10, k) }, gain: 0.85 });
  }
  function finish(sound = true) {
    if (finished) return;
    finished = true;
    for (const st of steps.slice(done)) for (const r of st.rows) light(r, 10);
    done = steps.length;
    shownTotal = total1;
    setCounter();
    if (sound && rows.length) playSE('webRecap', { params: { n: Math.min(6, 2 + Math.floor(gainedAll / 8)) } });
    flyTo(allBox(), 1.4);
    foot.textContent = '押すと閉じる（Enter・Space）。ドラッグで動かす・ホイールで拡大縮小';
  }

  if (rows.length) requestAnimationFrame(() => flyTo(placesBox(rows.slice(0, MAX_EACH)), 0.9));
  else finished = true;
  foot.textContent = rows.length ? '押すと、残りを一度に見せる' : '押すと閉じる（Enter・Space）';

  // 2026-12-19：描き直すのは、動いているあいだだけ（カメラが飛んでいる・光の輪が広がっている・子を光らせた）。
  //   前は、止まった全体図も毎コマ描き直していた（ウェブを全員ぶん描くので、1 回が重い）。糸を流れる光などは、ビューワーが自分で動かす（ui/webWorld.js の anim）
  let again = 3;
  let raf = 0;
  function frame() {
    const now = performance.now();
    const t = (now - t0) / 1000;
    const done0 = done;
    if (fly || pulses.some((q) => now < q.t + 700)) again = 2;
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / 1000 / fly.sec);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      viewer.cam.z = fly.from.z + (fly.to.z - fly.from.z) * e;
      viewer.cam.x = fly.from.x + (fly.to.x - fly.from.x) * e;
      viewer.cam.y = fly.from.y + (fly.to.y - fly.from.y) * e;
      if (k >= 1) fly = null;
    }
    while (!finished && done < steps.length && t >= steps[done].at) { for (const r of steps[done].rows) light(r, done); done += 1; }
    if (!finished && done >= steps.length && t >= endAt) finish();
    if (done !== done0 || fly) again = 2;
    if (again > 0) { again -= 1; viewer.render(); }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  const openedAt = performance.now();
  function close() {
    if (closing) return;
    closing = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    root.style.opacity = '0';
    setTimeout(() => { viewer.destroy(); root.remove(); onClose(); }, 300);
  }
  function press() {
    if (performance.now() - openedAt < 600) return;
    if (!finished) { finish(); return; }
    close();
  }
  function onKey(ev) {
    if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (ev.key === 'Escape') { finish(false); close(); } else press(); }
  }
  window.addEventListener('keydown', onKey, true);
  // ドラッグ（全体図を動かす）と区別：押して、ほとんど動かさずに離したとき
  let down = null;
  root.addEventListener('mousedown', (ev) => { down = { x: ev.clientX, y: ev.clientY }; });
  root.addEventListener('mouseup', (ev) => { if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 5) press(); down = null; });
  return { close, gained: gainedAll };
}
