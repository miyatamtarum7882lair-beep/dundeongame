// File: src/ui/webProgressToast.js
// 戦闘でスキルウェブが進んだときの、小さな知らせ（2026-12-09）。画面の右上に、その子のウェブを小さく出して、
//   新しく開いたノードを、中央に近い順に 1 つずつ光らせる（輪が広がる・数字が増える・音が一段ずつ上がる）。シンプルに、進んだ感だけ
//   ノードの位置は layoutFor（子の ID）から取るので、ウェブの形・全体図の並べ方を変えても、そのまま動く
import { drawWeb, nodeRadius } from './webDraw.js';
import { layoutFor, webNodeInfo } from '../data/webLayout.js';
import { treeView } from '../battle/skillTree.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { webDiff, webTotalOf, orderFromCenter } from '../battle/webProgress.js';
import { weaveSource, drawWeaveIn, drawWebWave } from './webGrowFx.js';

const MAX_QUEUE = 4;      // ためておく子の数（あふれた分は「ほか N 人」）
const MAX_STEPS = 8;      // 1 つずつ光らせるのは、ここまで（残りは最後にまとめて）

//   2026-12-12：anchor()（{ top, right }：CSS px）で置き場所を決める。右上の地図（ミニマップ）に重ならないよう、その左に出す
export function createWebProgressToast({ save, B, playSE = () => {}, fontFamily = 'sans-serif', anchor = null }) {
  const queue = [];
  let extra = 0;
  let busy = false;

  /** 知らせを 1 つ足す（before / after：webProgress.js の snapshot。rank：1 ノード・2 ブリッジ・3 中央） */
  function push({ speciesId, before, after, rank = 1 }) {
    const d = webDiff(before, after, speciesId);
    if (!d.gained) return;
    const same = queue.find((q) => q.speciesId === speciesId);
    if (same) { same.after = after; same.diff = webDiff(same.before, after, speciesId); same.rank = Math.max(same.rank, rank); return; }
    if (queue.length >= MAX_QUEUE) { extra += 1; return; }
    queue.push({ speciesId, before, after, diff: d, rank });
    if (!busy) next();
  }

  function next() {
    const item = queue.shift();
    if (!item) { busy = false; return; }
    busy = true;
    const more = queue.length + extra;
    if (!queue.length) extra = 0;
    show(item, more, () => next());
  }

  function show({ speciesId, before, after, diff, rank }, rushed, done) {
    const name = ENEMIES_BY_ID[speciesId]?.name ?? speciesId;
    const view = treeView(save.persistent, speciesId, B);
    const L = layoutFor(speciesId);
    const ext = Math.max(...L.nodes.map((n) => Math.hypot(n.x, n.y) + nodeRadius(n.kind))) + 10;
    const gold = rank >= 2 || diff.lapUp > 0;
    const accent = gold ? '#ffd36b' : '#ff6fb5';
    const W = 220;
    const H = 168;
    const box = document.createElement('div');
    Object.assign(box.style, {
      position: 'fixed', top: `${Math.round(anchor?.()?.top ?? 78)}px`, right: `${Math.round(anchor?.()?.right ?? 14)}px`, width: `${W + 16}px`, padding: '8px', boxSizing: 'border-box', zIndex: '900', pointerEvents: 'none',
      background: 'rgba(18,10,24,0.88)', border: `2px solid ${accent}`, borderRadius: '14px', boxShadow: `0 0 18px ${accent}66`, color: '#fff0f7',
      fontFamily, opacity: '0', transform: 'translateX(24px)', transition: 'opacity .2s, transform .2s'
    });
    const title = document.createElement('div');
    title.textContent = `${name}のウェブ`;
    Object.assign(title.style, { fontSize: '13px', fontWeight: 'bold', color: accent, marginBottom: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' });
    const canvas = document.createElement('canvas');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    Object.assign(canvas.style, { width: `${W}px`, height: `${H}px`, display: 'block' });
    const count = document.createElement('div');
    Object.assign(count.style, { fontSize: '13px', marginTop: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' });
    const bar = document.createElement('div');
    Object.assign(bar.style, { height: '5px', borderRadius: '3px', background: '#ffffff1c', marginTop: '4px', overflow: 'hidden' });
    const fill = document.createElement('div');
    Object.assign(fill.style, { height: '100%', width: '0%', background: `linear-gradient(90deg, #ff2d86, ${accent})`, transition: 'width .18s' });
    bar.append(fill);
    box.append(title, canvas, count, bar);
    if (rushed > 0) {
      const m = document.createElement('div');
      m.textContent = `ほか ${rushed} 人のウェブも進んだ`;
      Object.assign(m.style, { fontSize: '11px', color: '#d9c4e0', marginTop: '3px' });
      box.append(m);
    }
    document.body.append(box);
    requestAnimationFrame(() => { box.style.opacity = '1'; box.style.transform = 'translateX(0)'; });

    const order = orderFromCenter(speciesId, diff.fresh);
    const talents = order.map((id) => webNodeInfo(view, id, speciesId)?.node).filter((n) => n?.talent).slice(0, 2).map((n) => n.name);   // 新しく身についた素質（2026-12-31）
    const stepped = order.slice(0, MAX_STEPS);
    const hide = new Set(order);
    const total0 = webTotalOf(before, speciesId);
    const total1 = webTotalOf(after, speciesId);
    const lapSize = Math.max(1, L.nodes.filter((n) => n.kind !== 'socket' && n.kind !== 'rare').length);
    let shown = total0;
    const fast = rushed > 0;
    const gap = fast ? 0.12 : 0.2;
    const pulses = [];   // { id, t, from }
    let waveAt = null;   // 中央から広がる光の輪（2026-12-11）
    const t0 = performance.now();
    const startAt = 0.35;
    const revealEnd = startAt + gap * (stepped.length + (order.length > stepped.length ? 1 : 0));
    const holdEnd = revealEnd + (fast ? 0.7 : 1.2);
    let revealed = 0;
    const setCount = () => {
      const inLap = ((shown % lapSize) + lapSize) % lapSize;
      count.replaceChildren();
      const a = document.createElement('span');
      a.textContent = `開いたノード ${shown - total0 > 0 ? `+${shown - total0}` : ''}`;
      a.style.color = '#ffd6ec';
      const b = document.createElement('span');
      b.textContent = diff.lapUp > 0 ? `${diff.lapUp} 周 回った！` : `${inLap || (shown ? lapSize : 0)} / ${lapSize}`;
      Object.assign(b.style, { color: accent, fontWeight: 'bold' });
      count.append(a, b);
      fill.style.width = `${Math.min(100, ((inLap || (shown ? lapSize : 0)) / lapSize) * 100)}%`;
    };
    setCount();

    function revealOne(ids) {
      const many = ids.length > 1;
      for (const id of ids) { const from = many ? null : weaveSource(speciesId, id, view, hide); hide.delete(id); pulses.push({ id, t: performance.now(), from }); }
      if (many) waveAt = performance.now();
      shown = Math.min(total1, shown + ids.length);
      if (!hide.size) shown = total1;
      setCount();
      playSE('enemyWebStep', { params: { step: Math.min(revealed, 10) }, gain: 0.7 });   // 2026-12-11：女の子が育つ＝こちらの損。進むほど、近く重い鼓動で（core/lossSynth.js）
    }

    function frame() {
      const t = (performance.now() - t0) / 1000;
      while (revealed < stepped.length && t >= startAt + gap * revealed) { revealed += 1; revealOne([stepped[revealed - 1]]); }
      if (revealed >= stepped.length && hide.size && t >= startAt + gap * stepped.length) { revealed += 1; revealOne([...hide]); }
      const g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const sc = Math.min(W, H) / 2 / ext;
      const cx = W / 2;
      const cy = H / 2;
      drawWeb(g, view, { x: cx, y: cy, scale: sc, seed: speciesId, hide });
      // 2026-12-11：光の糸が編まれて伸び、届いたノードが咲く（ui/webGrowFx.js）。まとめて開いた・周がそろったら、中央から光の輪
      const now = performance.now();
      for (const p of pulses) drawWeaveIn(g, { seed: speciesId, id: p.id, from: p.from, cam: { x: cx, y: cy, scale: sc }, k: (now - p.t) / 1000, color: accent });
      if (waveAt == null && gold && !hide.size) waveAt = now;
      if (waveAt != null) drawWebWave(g, { x: cx, y: cy, R: Math.min(W, H) / 2, k: (now - waveAt) / 1100, color: accent, time: t });
      const ka = Math.min(1, Math.max(0, (t - revealEnd + 0.2) / 0.3));
      if (talents.length && ka > 0) {
        g.save();
        g.globalAlpha = ka; g.font = `900 14px ${fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,22,0.95)'; g.fillStyle = '#ffd36b';
        talents.forEach((n, i) => { const y = H - 6 - 18 * (talents.length - 1 - i); g.strokeText(`素質「${n}」`, cx, y); g.fillText(`素質「${n}」`, cx, y); });
        g.restore();
      }
      if (t < holdEnd) { requestAnimationFrame(frame); return; }
      box.style.opacity = '0';
      box.style.transform = 'translateX(24px)';
      setTimeout(() => { box.remove(); done(); }, 250);
    }
    requestAnimationFrame(frame);
  }

  return { push, clear: () => { queue.length = 0; extra = 0; } };
}
