// File: src/ui/webMini.js
// キャンバスに描く、小さなスキルウェブ（2026-12-11）。拘束中に、その子の絵の横で「ウェブが進んだ」を見せる（ui/boundCharmView.js）。
//   新しく開いたノードを、中央に近い順に 1 つずつ光らせる（右上の知らせ ui/webProgressToast.js と同じ考え。こちらは DOM ではなくキャンバス）
import { drawWeb, nodeRadius } from './webDraw.js';
import { layoutFor } from '../data/webLayout.js';
import { treeView } from '../battle/skillTree.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { webDiff, webTotalOf, orderFromCenter, webLapSize } from '../battle/webProgress.js';
import { drawShape } from './fxShapes.js';
import { weaveSource, drawWeaveIn, drawWebWave } from './webGrowFx.js';

const MAX_STEPS = 8;

/**
 * @param {{ p: object, B: object, speciesId: string, before: object|null, after: object, rank?: number, playSE?: Function, font?: string }} o
 * @returns {{ done: boolean, merge: Function, update: Function, draw: Function } | null}  進んでいなければ null
 */
export function createWebMini({ p, B, speciesId, before, after, rank = 1, playSE = () => {}, font = 'sans-serif' }) {
  let diff = webDiff(before, after, speciesId);
  if (!diff.gained) return null;
  const L = layoutFor(speciesId);
  const ext = Math.max(...L.nodes.map((n) => Math.hypot(n.x, n.y) + nodeRadius(n.kind))) + 10;
  const lapSize = Math.max(1, webLapSize(speciesId));
  const name = ENEMIES_BY_ID[speciesId]?.name ?? speciesId;
  let view = treeView(p, speciesId, B);
  let order = orderFromCenter(speciesId, diff.fresh);
  let hide = new Set(order);
  let total0 = webTotalOf(before, speciesId);
  let total1 = webTotalOf(after, speciesId);
  let shown = total0;
  let revealed = 0;
  let age = 0;
  let gold = rank >= 2 || diff.lapUp > 0;
  const pulses = [];   // { id, t, from }
  let waveAt = null;   // 残りをまとめて光らせた・周がそろったとき（中央から広がる輪）
  const sparks = [];   // ノードから舞い上がるハート
  const startAt = 0.45;
  const gap = 0.2;
  const reveals = () => Math.min(order.length, MAX_STEPS) + (order.length > MAX_STEPS ? 1 : 0);
  const holdEnd = () => startAt + gap * reveals() + 1.5;

  const self = {
    done: false,
    /** 同じ子が、表示の途中でまた進んだ：終わりの状態だけ差し替えて、続きを光らせる */
    merge({ after: a2, rank: r2 = 1 }) {
      diff = webDiff(before, a2, speciesId);
      view = treeView(p, speciesId, B);
      const fresh = orderFromCenter(speciesId, diff.fresh).filter((id) => !order.slice(0, revealed).includes(id));
      order = [...order.slice(0, revealed), ...fresh];
      hide = new Set(fresh);
      total1 = webTotalOf(a2, speciesId);
      gold = gold || r2 >= 2 || diff.lapUp > 0;
      age = Math.min(age, startAt + gap * revealed);   // 消えかけていても、もう一度見せる
    },
    update(dt) {
      age += dt;
      const stepped = order.slice(0, MAX_STEPS);
      while (revealed < stepped.length && age >= startAt + gap * revealed) {
        const id = stepped[revealed];
        revealed += 1;
        hide.delete(id);
        pulses.push({ id, t: age, from: weaveSource(speciesId, id, view, hide) });
        for (let k = 0; k < 4; k++) sparks.push({ id, t: age, a: Math.random() * Math.PI * 2, v: 18 + Math.random() * 26, s: 3 + Math.random() * 3 });
        shown = Math.min(total1, shown + 1);
        playSE('enemyWebStep', { params: { step: Math.min(revealed, 10) }, gain: 0.8 });   // 2026-12-11：相手が育つ＝こちらの損。進むほど、近く重い鼓動で（core/lossSynth.js）
      }
      if (revealed >= stepped.length && hide.size && age >= startAt + gap * stepped.length) {
        revealed += 1;
        for (const id of hide) pulses.push({ id, t: age, from: null });
        hide.clear();
        waveAt = age;
        shown = total1;
        playSE('enemyWebBloom', { gain: 0.85 });
      }
      if (!hide.size) shown = total1;
      for (let i = pulses.length - 1; i >= 0; i--) if (age - pulses[i].t > 1.0) pulses.splice(i, 1);
      for (let i = sparks.length - 1; i >= 0; i--) if (age - sparks[i].t > 0.9) sparks.splice(i, 1);
      if (age > holdEnd() + 0.35) self.done = true;
    },
    /** cx, cy：ウェブの中央・R：半径（画面の px） */
    draw(g, cx, cy, R) {
      const a = Math.max(0, Math.min(1, age / 0.3, (holdEnd() + 0.35 - age) / 0.35));
      if (a <= 0) return;
      const accent = gold ? '#ffd36b' : '#ff6fb5';
      const pop = 1 + 0.12 * Math.max(0, 1 - age / 0.25);
      g.save();
      g.globalAlpha = a;
      g.translate(cx, cy);
      g.scale(pop, pop);
      // 下地：暗い円と、色のふち（ゆっくり息をする）
      const breathe = 0.5 + 0.5 * Math.sin(age * 4);
      g.fillStyle = 'rgba(18, 8, 24, 0.82)';
      g.beginPath();
      g.arc(0, 0, R + 10, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = accent;
      g.shadowColor = accent;
      g.shadowBlur = 10 + 8 * breathe;
      g.stroke();
      g.shadowBlur = 0;
      const sc = R / ext;
      drawWeb(g, view, { x: 0, y: 0, scale: sc, seed: speciesId, hide });
      // 2026-12-11：新しいノードへ、光の糸が編まれて伸び、届いたところで咲く（ui/webGrowFx.js）。周がそろったら、中央から光の輪
      for (const q of pulses) drawWeaveIn(g, { seed: speciesId, id: q.id, from: q.from, cam: { x: 0, y: 0, scale: sc }, k: age - q.t, color: accent });
      if (waveAt == null && (gold || diff.lapUp > 0) && revealed >= reveals()) waveAt = age;
      if (waveAt != null) drawWebWave(g, { x: 0, y: 0, R, k: (age - waveAt) / 1.1, color: accent, time: age });
      for (const s of sparks) {
        const k = (age - s.t) / 0.9;
        const n = L.byId[s.id];
        if (!n || k < 0) continue;
        g.save();
        g.globalAlpha = a * (1 - k);
        g.translate(n.x * sc + Math.cos(s.a) * s.v * k, n.y * sc + Math.sin(s.a) * s.v * k - 16 * k);
        drawShape(g, 'heart', s.s, accent);
        g.restore();
      }
      // 名前と、開いたノードの数
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.font = `900 14px ${font}`;
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(30, 0, 18, 0.95)';
      const title = `♡ ${name}のウェブ`;
      g.textBaseline = 'bottom';
      g.strokeText(title, 0, -R - 14);
      g.fillStyle = accent;
      g.fillText(title, 0, -R - 14);
      const inLap = ((shown % lapSize) + lapSize) % lapSize || (shown ? lapSize : 0);
      const gained = shown - total0;
      const sub = diff.lapUp > 0 && !hide.size ? `${diff.lapUp} 周 回った！` : `${gained > 0 ? `+${gained}　` : ''}${inLap} / ${lapSize}`;
      g.textBaseline = 'top';
      g.font = `900 15px ${font}`;
      g.strokeText(sub, 0, R + 14);
      g.fillStyle = '#ffe9f4';
      g.fillText(sub, 0, R + 14);
      // 周の進み（細い弧）
      g.lineCap = 'round';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(255,255,255,0.14)';
      g.beginPath();
      g.arc(0, 0, R + 10, Math.PI * 0.62, Math.PI * 2.38);
      g.stroke();
      g.strokeStyle = accent;
      g.beginPath();
      g.arc(0, 0, R + 10, Math.PI * 0.62, Math.PI * (0.62 + 1.76 * (inLap / lapSize)));
      g.stroke();
      g.restore();
    }
  };
  return self;
}
