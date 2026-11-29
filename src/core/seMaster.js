// File: src/core/seMaster.js
// 効果音の仕上げ（2026-11-29。core/audio.js から。数値は balance.audio.fx）：すべての SE に効く、ミックスの段。
//   1. 低い揺れを切る（lowCutHz）
//   2. 低音を、小さなスピーカーでも聞こえるように：低い帯域だけを軽く歪ませて倍音を作り、足す（exciter）
//   3. つや：高い帯域を少し持ち上げる（shelfHighDb）・こもった中低域を少し引く（mudCutDb）
//   4. 温かみ：ゆるい飽和（drive。強い音ほど丸く）
//   5. まとめる：コンプレッサー（comp）→ 割れないように、リミッター（limiter）
//   6. 部屋の響き：共通の残響（stereo のインパルスを、その場で作る）。声ごとの送り量は audio.playSE で決める（耳元の音は乾いて、背後は響く）
//   BGM は通さない（SE だけ）

/** ゆるい飽和の形（tanh。drive が大きいほど、強い音が丸まる。小さい音は、ほぼそのまま） */
export function softCurve(drive = 1.5, n = 2048) {
  const c = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(drive * x) / norm;
  }
  return c;
}

/** 最後の安全弁：0.8 まではそのまま、その上はなめらかに丸めて、1 を越えない（リミッターをすり抜けた一瞬の山を、割らずに止める） */
export function safetyCurve(n = 4096) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= 0.8 ? a : 0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18));
  }
  return c;
}

/**
 * 部屋の響きのインパルス（2 チャンネル。左右で少し違う）。
 *   はじめに、まばらな反射（early）→ なめらかに減衰する残響。時間がたつほど高い音が先に消える（壁に吸われる）
 */
export function makeImpulse(ctx, { sec = 1.6, preDelay = 0.012, damp = 0.55, seed = 1 } = {}) {
  const rate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(rate * sec));
  const buf = ctx.createBuffer(2, len, rate);
  let s = seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s / 4294967296) * 2 - 1; };
  const pre = Math.floor(rate * preDelay);
  let peak = 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / rate;
      const env = Math.pow(1 - (i - pre) / (len - pre), 2.2) * Math.exp(-t * 3.2);
      // 時間がたつほど、こもる（一極のローパスの係数を、だんだん小さく）
      const a = Math.max(0.06, 1 - damp * Math.min(1, t / (sec * 0.6)));
      lp += a * (rnd() - lp);
      d[i] = lp * env;
    }
    // まばらな反射（左右で、ずらす）
    for (let k = 0; k < 7; k++) {
      const at = pre + Math.floor(rate * (0.006 + 0.011 * k + 0.004 * ch + 0.003 * Math.abs(rnd())));
      if (at < len) d[at] += (k % 2 ? -1 : 1) * 0.5 * Math.pow(0.72, k);
    }
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
  }
  // 大きさをそろえる
  const g = peak > 0 ? 0.9 / peak : 1;
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] *= g; }
  return buf;
}

/** 左右で少しずつ違うノイズ（湿った音・吐息が、左右に広がる。corr：左右の似かた） */
export function makeStereoNoise(ctx, { sec = 3, corr = 0.7 } = {}) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  const k = Math.sqrt(1 - corr * corr);
  for (let i = 0; i < len; i++) {
    const a = Math.random() * 2 - 1;
    const b = Math.random() * 2 - 1;
    L[i] = a;
    R[i] = corr * a + k * b;
  }
  // つなぎ目で「プツッ」と鳴らないように、端を短くフェード
  const f = Math.min(len >> 1, Math.floor(ctx.sampleRate * 0.01));
  for (let i = 0; i < f; i++) { const w = i / f; L[i] *= w; R[i] *= w; L[len - 1 - i] *= w; R[len - 1 - i] *= w; }
  return buf;
}

/**
 * 仕上げの段を組む。戻り値：{ input（乾いた音の入り口）, reverbIn（響きへの送り）, output }
 */
export function buildSeMaster(ctx, F, dest) {
  const input = ctx.createGain();
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = F.lowCutHz ?? 35;
  lowCut.Q.value = 0.7;
  input.connect(lowCut);

  // 低音の倍音（並列）
  const sum = ctx.createGain();
  lowCut.connect(sum);
  if ((F.exciter ?? 0) > 0) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;
    const sh = ctx.createWaveShaper();
    sh.curve = softCurve(4);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 200;
    const g = ctx.createGain();
    g.gain.value = F.exciter;
    lowCut.connect(lp).connect(sh).connect(hp).connect(g).connect(sum);
  }

  // 響き
  const reverbIn = ctx.createGain();
  const conv = ctx.createConvolver();
  conv.normalize = true;
  conv.buffer = makeImpulse(ctx, { sec: F.reverbSec ?? 1.6, damp: F.reverbDamp ?? 0.55 });
  const revHp = ctx.createBiquadFilter();   // 響きの低い濁りを切る
  revHp.type = 'highpass';
  revHp.frequency.value = 220;
  const revRet = ctx.createGain();
  revRet.gain.value = F.reverbReturn ?? 0.9;
  reverbIn.connect(conv).connect(revHp).connect(revRet).connect(sum);

  // つや・濁り
  const mud = ctx.createBiquadFilter();
  mud.type = 'peaking';
  mud.frequency.value = 320;
  mud.Q.value = 0.9;
  mud.gain.value = F.mudCutDb ?? -1.5;
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 8500;
  air.gain.value = F.shelfHighDb ?? 1.5;
  sum.connect(mud).connect(air);

  // 飽和 → コンプ → リミッター
  const sat = ctx.createWaveShaper();
  sat.curve = softCurve(F.drive ?? 1.4);
  sat.oversample = '2x';   // 2026-11-29：4x → 2x（音がたくさん重なったときの処理の重さ）
  const pre = ctx.createGain();
  pre.gain.value = 0.8;   // 飽和の手前で、少し下げる（小さい音は、ほぼ歪まない）
  const comp = ctx.createDynamicsCompressor();
  const C = F.comp ?? {};
  comp.threshold.value = C.threshold ?? -18;
  comp.knee.value = C.knee ?? 12;
  comp.ratio.value = C.ratio ?? 3;
  comp.attack.value = C.attack ?? 0.004;
  comp.release.value = C.release ?? 0.18;
  const lim = ctx.createDynamicsCompressor();
  const L = F.limiter ?? {};
  lim.threshold.value = L.threshold ?? -3;
  lim.knee.value = 0;
  lim.ratio.value = L.ratio ?? 20;
  lim.attack.value = L.attack ?? 0.001;
  lim.release.value = L.release ?? 0.08;
  const makeup = ctx.createGain();   // 大きさを戻すのは、リミッターの手前（後ろで持ち上げると、割れる）
  makeup.gain.value = (F.makeup ?? 1.1) / 0.8;
  const out = ctx.createGain();
  out.gain.value = 1;
  const safe = ctx.createWaveShaper();
  safe.curve = safetyCurve();
  safe.oversample = '2x';
  air.connect(pre).connect(sat).connect(comp).connect(makeup).connect(lim).connect(safe).connect(out).connect(dest);
  return { input, reverbIn, output: out };
}
