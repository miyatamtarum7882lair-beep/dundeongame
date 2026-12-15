// File: src/core/drainBed.js
// 吸われ続けている音（2026-12-15）：経験値を吸われているあいだ、下にずっと鳴っている「じゅるる……どくん、どくん」。
//   ひとつひとつの吸われる音（expSquish・expDrained）の下に敷く。吸われるたびに feed(k) で強まり、止まると、すっと消える。
//   ・吸い上げ：ノイズを細い帯域に通し、帯域をゆっくり上下させる（じゅるる）。短い遅れの帰還で、管を通って吸われる響き（くぐもった筒の音）
//   ・脈：こもった低いノイズと、ごく低い音が、吸い上げに合わせてどくん、どくんと
//   強いほど（k → 1）：大きく・脈が速く・吸い上げの帯域が高く
//   しばらく吸われなければ、部品を止めて外す（idleStopSec。鳴っていないあいだは処理を食わない）
//   数値は balance.audio.drainBed
import { clamp } from './util.js';

export function createDrainBed(engine) {
  let g = null;   // 鳴らしている部品
  let k = 0;
  let lastAt = 0;
  let idleTimer = 0;

  const cfg = () => engine.B.audio.drainBed ?? {};

  function build() {
    const { ctx } = engine;
    const C = cfg();
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = 0;
    const src = ctx.createBufferSource();
    src.buffer = engine.noiseBuffer;
    src.loop = true;
    // 吸い上げ（じゅるる）：細い帯域 → 管の響き（短い遅れの帰還）
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4.5;
    bp.frequency.value = 700;
    const tube = ctx.createDelay(0.05);
    tube.delayTime.value = C.tubeSec ?? 0.0042;
    const fb = ctx.createGain();
    fb.gain.value = C.tubeFeedback ?? 0.5;
    const suck = ctx.createGain();
    suck.gain.value = 0.9;
    const soft = ctx.createBiquadFilter();   // 管の響きの、高いざらつきを落とす（耳に刺さらない、くぐもった吸い上げ）
    soft.type = 'lowpass';
    soft.frequency.value = C.topHz ?? 2000;
    soft.Q.value = 0.7;
    const soft2 = ctx.createBiquadFilter();   // 2 段にして、急に落とす（仕上げの段のつやで、ざらつきが持ち上がらないように）
    soft2.type = 'lowpass';
    soft2.frequency.value = C.topHz ?? 2000;
    soft2.Q.value = 0.7;
    src.connect(bp);
    bp.connect(suck);
    bp.connect(tube);
    tube.connect(fb).connect(tube);
    tube.connect(suck);
    suck.connect(soft).connect(soft2).connect(out);
    // 脈（どくん）：こもった低いノイズ＋ごく低い音。大きさを LFO で上下
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 240;
    lp.Q.value = 1.4;
    const pump = ctx.createGain();
    pump.gain.value = 0.34;
    src.connect(lp).connect(pump).connect(out);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 46;
    const subG = ctx.createGain();
    subG.gain.value = 0.13;
    sub.connect(subG).connect(out);
    // 揺れ：吸い上げの帯域・脈・低い音を、同じ速さで（吸って・送る、のひと続き）
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 1;
    const toBp = ctx.createGain();
    toBp.gain.value = 320;
    const toPump = ctx.createGain();
    toPump.gain.value = 0.3;
    const toSub = ctx.createGain();
    toSub.gain.value = 0.11;
    lfo.connect(toBp).connect(bp.frequency);
    lfo.connect(toPump).connect(pump.gain);
    lfo.connect(toSub).connect(subG.gain);
    out.connect(engine.seBus);
    let send = null;
    if (engine.fx?.reverbIn) {
      send = ctx.createGain();
      send.gain.value = C.reverb ?? 0.12;
      out.connect(send).connect(engine.fx.reverbIn);
    }
    src.start(now, Math.random() * 2);
    sub.start(now);
    lfo.start(now);
    return { out, src, sub, lfo, bp, nodes: [out, src, bp, tube, fb, suck, soft, soft2, lp, pump, sub, subG, lfo, toBp, toPump, toSub, send].filter(Boolean) };
  }

  function teardown() {
    if (!g) return;
    for (const n of [g.src, g.sub, g.lfo]) { try { n.stop(); } catch { /* 止まっている */ } }
    for (const n of g.nodes) { try { n.disconnect(); } catch { /* 外れている */ } }
    g = null;
  }

  return {
    /** 吸われた：strength（0〜1。吸われた多さ）だけ強める */
    feed(strength = 0.5) {
      const C = cfg();
      const { ctx } = engine;
      if (C.enabled === false || !ctx || ctx.state !== 'running' || !engine.noiseBuffer || !engine.seBus) return;
      const now = ctx.currentTime;
      k = k * Math.exp(-Math.max(0, now - lastAt) / (C.holdSec ?? 0.9));
      k = clamp(k + clamp(strength, 0, 1) * (C.add ?? 0.35) + 0.08, 0, 1);
      lastAt = now;
      g ??= build();
      const level = (C.gain ?? 0.16) * (0.35 + 0.65 * k);
      const hold = (C.holdSec ?? 0.9) * (0.5 + 0.5 * k);
      const P = g.out.gain;
      P.cancelScheduledValues(now);
      P.setValueAtTime(P.value, now);
      P.setTargetAtTime(level, now, 0.05);
      P.setTargetAtTime(0, now + hold, (C.releaseSec ?? 0.6) / 3);
      g.lfo.frequency.setTargetAtTime(0.8 + 1.7 * k, now, 0.2);
      g.bp.frequency.setTargetAtTime(560 + 760 * k, now, 0.2);
      clearTimeout(idleTimer);
      idleTimer = setTimeout(teardown, ((C.idleStopSec ?? 4) + hold) * 1000);
    },
    /** いま鳴らしている強さ（0〜1。確かめる用） */
    level: () => (g ? k * Math.exp(-Math.max(0, (engine.ctx?.currentTime ?? 0) - lastAt) / (cfg().holdSec ?? 0.9)) : 0),
    stop: teardown
  };
}
