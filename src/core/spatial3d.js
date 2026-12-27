// File: src/core/spatial3d.js
// 2026-12-02：効果音の立体定位（両耳）。core/audio.js の playSE・playHandle から使う。数値は balance.spatial.ear3d
//   StereoPanner（左右の音量差だけ）をやめて、耳に届くまでの違いを作る：
//     ・両耳の時間差（ITD）：遠い側の耳には、最大 itdSec 遅れて届く
//     ・頭の影（ILD）：遠い側の耳は、小さく・高い音が削られる（横ほど強く）
//     ・背後：耳たぶの影で、高い音がこもり（behindHz）、耳の形のくぼみ（8 kHz あたり）が抜ける
//     ・距離：遠いほど小さく（distK）・空気に高い音を吸われ（airHzFar）・部屋の響きが増える
//     ・耳元（near 0〜1）：横の隣から、耳のすぐそばで鳴る。近い耳だけに、乾いて（響きなし）・低音がふくらみ（近接効果）・
//       息の細かいところが聞こえる（高い棚）。反対の耳には、ほとんど届かない
//   左右の向き pan（-1 左〜1 右）・前後 vertical（1 前〜-1 後ろ）・dist（マス）・near は、app/core.js の spatialAudioOptions が決める
import { clamp } from './util.js';

/** 定位の数値（純粋な計算。テストしやすいように分けた） */
export function earParams(pos = {}, cfg = {}) {
  const C = { itdSec: 0.00066, shadowHz: 1700, farGain: 0.12, nearEarGain: 0.18, behindHz: 3400, notchDb: -7, distK: 0.11, distMin: 0.42, airHzNear: 20000, airHzFar: 5200, airTiles: 12,
    reverbPerTile: 0.1, width: 0.1, ...cfg };
  const N = { farCut: 0.9, farHz: 650, nearBoost: 0.4, lowDb: 6.5, lowHz: 230, highDb: 4.5, highHz: 5200, dry: 0.92, ...(cfg.near ?? {}) };
  const pan = clamp(pos.pan ?? 0, -1, 1);
  const near = clamp(pos.near ?? 0, 0, 1);
  const s = Math.abs(pan);                       // 横の度合い（0：正面か背後・1：真横）
  const right = pan >= 0;
  const back = clamp(-(pos.vertical ?? 0), 0, 1);   // 背後の度合い
  const dist = Math.max(0, pos.dist ?? 1);
  // 両耳
  //   近さ（near）は両耳を同じだけ大きく。反対の耳を消すのは、横に寄っているぶんだけ（正面の隣は、左右そろったまま近い）
  const boost = 1 + N.nearBoost * near;
  const farLin = (1 - (1 - C.farGain) * s) * (1 - N.farCut * near * s) * boost;
  const nearLin = (1 + C.nearEarGain * s) * boost;
  const farHz = Math.min(C.airHzNear, C.shadowHz * Math.pow(20000 / C.shadowHz, 1 - s)) * (near > 0 ? Math.pow(N.farHz / C.shadowHz, near * s) : 1);
  const itd = C.itdSec * s;
  // 距離
  const far = Math.max(0, dist - 1);
  const distGain = Math.max(C.distMin, 1 / (1 + C.distK * far));
  const airHz = C.airHzNear * Math.pow(C.airHzFar / C.airHzNear, Math.min(1, far / C.airTiles));
  // 背後
  const behindHz = 20000 * Math.pow(C.behindHz / 20000, back);
  return {
    L: { gain: right ? farLin : nearLin, delay: right ? itd : 0, hz: right ? farHz : 20000 },
    R: { gain: right ? nearLin : farLin, delay: right ? 0 : itd, hz: right ? 20000 : farHz },
    gain: distGain,
    lowpass: Math.min(airHz, behindHz),
    notchDb: C.notchDb * back,
    lowDb: N.lowDb * near, lowHz: N.lowHz,
    highDb: N.highDb * near, highHz: N.highHz,
    width: C.width * (1 - s) * (1 - near),       // 真ん中の音だけ、少し広がりを残す（湿った音が左右に）
    reverbMul: (1 + C.reverbPerTile * far) * (1 - N.dry * near),
    near
  };
}

/**
 * 立体定位の段を組む。input（声の音量の段）→ … → dest（SE の母線）。
 *   戻り値：{ out（響きへの送りをつなぐ所）, nodes（あとで切るもの）, update(pos)（なめらかに動かす）, reverbMul }
 *   moving: false（2026-12-25）：鳴っているあいだ動かさない音（playSE の短い音）。効いていない段（素通しのフィルタ・時間差 0 など）を作らない。
 *     1 つの音に 14 個の部品がつき、戦闘で重なると、音の処理が間に合わなくなっていた。聞こえ方の差は、12 kHz より上で 1.6 dB まで（測った値）
 */
export function buildEarChain(ctx, input, dest, pos, cfg, { moving = true } = {}) {
  if (!moving) return buildStillChain(ctx, input, dest, earParams(pos, cfg));
  const nodes = [];
  const mk = (n) => { nodes.push(n); return n; };
  const p0 = earParams(pos, cfg);
  // 共通：空気・背後のこもり → 耳の形のくぼみ → 近接効果（低い棚）・息の細部（高い棚）
  const lp = mk(ctx.createBiquadFilter()); lp.type = 'lowpass'; lp.Q.value = 0.5;
  const notch = mk(ctx.createBiquadFilter()); notch.type = 'peaking'; notch.frequency.value = 8200; notch.Q.value = 2.2;
  const low = mk(ctx.createBiquadFilter()); low.type = 'lowshelf';
  const high = mk(ctx.createBiquadFilter()); high.type = 'highshelf';
  const dist = mk(ctx.createGain());
  input.connect(lp).connect(notch).connect(low).connect(high).connect(dist);
  // 左右の耳：時間差 → 頭の影 → 大きさ → まとめる
  const merger = mk(ctx.createChannelMerger(2));
  const ear = (ch) => {
    const d = mk(ctx.createDelay(0.01));
    const f = mk(ctx.createBiquadFilter()); f.type = 'lowpass'; f.Q.value = 0.6;
    const g = mk(ctx.createGain());
    dist.connect(d).connect(f).connect(g).connect(merger, 0, ch);
    return { d, f, g };
  };
  const L = ear(0);
  const R = ear(1);
  // 広がり（真ん中の音だけ）：もとのステレオを、そのまま少し
  const wide = mk(ctx.createGain());
  dist.connect(wide);
  const out = mk(ctx.createGain());
  merger.connect(out);
  wide.connect(out);
  out.connect(dest);
  const apply = (p, smooth) => {
    const t = ctx.currentTime;
    const set = (param, v) => (smooth ? param.setTargetAtTime(v, t, 0.05) : param.setValueAtTime(v, t));
    set(lp.frequency, Math.max(200, p.lowpass));
    set(notch.gain, p.notchDb);
    low.frequency.value = p.lowHz; set(low.gain, p.lowDb);
    high.frequency.value = p.highHz; set(high.gain, p.highDb);
    set(dist.gain, p.gain);
    for (const [e, q] of [[L, p.L], [R, p.R]]) {
      set(e.d.delayTime, q.delay);
      set(e.f.frequency, Math.max(200, q.hz));
      set(e.g.gain, q.gain * (1 - p.width));
    }
    set(wide.gain, p.width);
  };
  apply(p0, false);
  return {
    out,
    nodes,
    reverbMul: p0.reverbMul,
    params: p0,
    update(pos2) { const p = earParams(pos2, cfg); apply(p, true); this.params = p; return p; }
  };
}

const OPEN = 19000;   // これより高いローパスは、素通しとみなす

/** 動かさない音の段：効いているものだけを、値を決めてつなぐ */
function buildStillChain(ctx, input, dest, p) {
  const nodes = [];
  const mk = (n) => { nodes.push(n); return n; };
  const filter = (from, type, hz, set) => {
    const f = mk(ctx.createBiquadFilter());
    f.type = type;
    f.frequency.value = hz;
    set(f);
    from.connect(f);
    return f;
  };
  let node = input;
  if (p.lowpass < OPEN) node = filter(node, 'lowpass', Math.max(200, p.lowpass), (f) => { f.Q.value = 0.5; });
  if (Math.abs(p.notchDb) > 0.3) node = filter(node, 'peaking', 8200, (f) => { f.Q.value = 2.2; f.gain.value = p.notchDb; });
  if (Math.abs(p.lowDb) > 0.3) node = filter(node, 'lowshelf', p.lowHz, (f) => { f.gain.value = p.lowDb; });
  if (Math.abs(p.highDb) > 0.3) node = filter(node, 'highshelf', p.highHz, (f) => { f.gain.value = p.highDb; });
  const dist = mk(ctx.createGain());
  dist.gain.value = p.gain;
  node.connect(dist);
  const merger = mk(ctx.createChannelMerger(2));
  for (const [ch, q] of [[0, p.L], [1, p.R]]) {
    let n = dist;
    if (q.delay > 1e-5) {
      const d = mk(ctx.createDelay(0.01));
      d.delayTime.value = q.delay;
      n.connect(d);
      n = d;
    }
    if (q.hz < OPEN) n = filter(n, 'lowpass', Math.max(200, q.hz), (f) => { f.Q.value = 0.6; });
    const g = mk(ctx.createGain());
    g.gain.value = q.gain * (1 - p.width);
    n.connect(g);
    g.connect(merger, 0, ch);
  }
  const out = mk(ctx.createGain());
  merger.connect(out);
  if (p.width > 0.005) {   // 広がり（真ん中の音だけ）
    const wide = mk(ctx.createGain());
    wide.gain.value = p.width;
    dist.connect(wide);
    wide.connect(out);
  }
  out.connect(dest);
  return { out, nodes, reverbMul: p.reverbMul, params: p, update() { return p; } };
}
