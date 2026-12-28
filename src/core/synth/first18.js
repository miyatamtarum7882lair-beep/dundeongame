// File: src/core/synth/first18.js
// 合成音（core/enemySynth.js）：はじめの 18 体（前半）
import { whoosh, tone, chime, noise, sparkle, vib, smack, glass, pad, heartbeat, boing, slosh, bubble, syllables, breath, hum, suckReal } from '../synthParts.js';
import { sputter, leakOut, wetBits, roomTail, insultGiggleLite, giggle } from './parts.js';

export const FIRST9_SYNTH = {

  // ---- 前半9体 ----
  // シーフちゃん：さっと掠め取る（布をかすめる音＋小さな鈴）
  thiefSwipe(rig) {
    whoosh(rig, { dur: 0.14, f0: 1800, f1: 4200, gain: 0.16, q: 0.8 });
    tone(rig, { type: 'triangle', f0: 1760, f1: 2349, start: 0.08, dur: 0.08, gain: 0.06 });
    chime(rig, { f: 2637, start: 0.12, dur: 0.3, gain: 0.05 });
  },
  // ハートを抜き取る（吸い上げて、ぽんっと手に収まる）
  heartSteal(rig) {
    // 2026-12-29：せり上がる合成音をやめて、吸い上げの録音の粒に
    noise(rig, { f0: 600, f1: 3200, q: 4, dur: 0.4, gain: 0.18, attack: 0.3 });
    suckReal(rig, { start: 0.02, dur: 0.38, gain: 0.09, s: 0.4 });
    bubble(rig, { start: 0.4, f: 520, rise: 1.8, dur: 0.06, gain: 0.16 });
    heartbeat(rig, { start: 0.44, gain: 0.3 });
    sparkle(rig, { start: 0.42, count: 4, spread: 0.2, base: 1760, gain: 0.05 });
  },
  // ウインク（ちらっ）
  peekWink(rig) {
    tone(rig, { type: 'triangle', f0: 1319, f1: 1976, dur: 0.1, gain: 0.08 });
    chime(rig, { f: 2093, start: 0.08, dur: 0.5, gain: 0.07 });
    whoosh(rig, { start: 0.02, dur: 0.2, f0: 2500, f1: 4500, gain: 0.06, q: 0.7 });
  },
  // ミクちゃん：「おねがい♡」の甘い上がり調子
  mikuPlease(rig) {
    vib(rig, { type: 'triangle', f0: 660, f1: 990, dur: 0.22, gain: 0.1, attack: 0.02, vibHz: 9, vibDepth: 14 });
    vib(rig, { type: 'triangle', f0: 880, f1: 1320, start: 0.24, dur: 0.26, gain: 0.1, attack: 0.02, vibHz: 9, vibDepth: 18 });
    chime(rig, { f: 1760, start: 0.48, dur: 0.6, gain: 0.07 });
  },
  // おねだりバニー：恥ずかしそうな小さな声（震える高音と吐息）
  shyPlea(rig) {
    // 2026-12-29：ふるえる合成音をやめて、鼻にかかった声と息に
    hum(rig, { dur: 0.46, f: 330, bend: 0.88, gain: 0.05, shape: 'n', breathy: 0.9 });
    noise(rig, { f0: 1500, f1: 900, q: 0.8, dur: 0.5, gain: 0.08, attack: 0.2 });
    breath(rig, { start: 0.36, dur: 0.4, gain: 0.06, mouth: 0.4 });
  },
  // 味見（ちゅるっ）
  tasteLick(rig) {
    noise(rig, { f0: 1200, f1: 2600, q: 5, dur: 0.18, gain: 0.16, attack: 0.08 });
    smack(rig, { start: 0.16, gain: 0.14, pitch: 1.1 });
    tone(rig, { type: 'triangle', f0: 1046, f1: 1568, start: 0.2, dur: 0.12, gain: 0.05 });
  },
  // 天使ちゃん：聖なる鐘（明るい和音）
  holyChime(rig) {
    // 2026-12-22：礼拝堂の大きな鐘を、ゆっくり 2 つ。うしろで、声のような響き
    for (const [f, t] of [[523, 0], [784, 0.32]]) { glass(rig, { f, start: t, dur: 1.3, gain: 0.09 }); tone(rig, { type: 'sine', f0: f / 2, start: t, dur: 1.0, gain: 0.05, attack: 0.01 }); }
    pad(rig, { f: 392, dur: 1.3, gain: 0.028, attack: 0.5 });
  },
  // 子守唄のハープ
  harpLullaby(rig) {
    // 2026-12-29：ハープのふしをやめて、添い寝の寝息に。すぅ……すぅ……と、小さなハミングひとつ
    for (const t of [0, 0.62]) { breath(rig, { start: t, dur: 0.26, gain: 0.08, inhale: true, mouth: 0.2 }); breath(rig, { start: t + 0.28, dur: 0.34, gain: 0.1, mouth: 0.25 }); }
    hum(rig, { start: 0.3, dur: 0.7, f: 233, bend: 0.94, gain: 0.05, shape: 'n', breathy: 0.8 });
  },
  // 慈愛の魔眼（吸い込まれるようなうなり）
  angelGaze(rig) {
    noise(rig, { filter: 'bandpass', f0: 1300, f1: 520, q: 1.2, dur: 0.8, gain: 0.08, attack: 0.3 });   // 2026-12-29：ゆれる合成音をやめて、羽の下の空気に
    breath(rig, { start: 0.3, dur: 0.5, gain: 0.06, mouth: 0.4 });
    chime(rig, { f: 1319, start: 0.1, dur: 0.9, gain: 0.07 });
    chime(rig, { f: 1397, start: 0.12, dur: 0.9, gain: 0.05 });
    heartbeat(rig, { start: 0.45, gain: 0.35 });
  },
  // 羽で包む（ふわっ）
  featherHug(rig) {
    noise(rig, { filter: 'highpass', f0: 2500, f1: 1500, dur: 0.4, gain: 0.1, attack: 0.15 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 300, dur: 0.35, gain: 0.12, attack: 0.08 });
    chime(rig, { f: 1568, start: 0.15, dur: 0.6, gain: 0.05 });
  },
  // グラマーバニーさん：ぱふっ（柔らかく弾む）
  pafuBounce(rig) {
    noise(rig, { filter: 'lowpass', f0: 600, f1: 250, dur: 0.16, gain: 0.26, attack: 0.01 });
    tone(rig, { f0: 140, f1: 90, dur: 0.18, gain: 0.2, attack: 0.01 });
    boing(rig, { start: 0.04, f0: 220, f1: 160, dur: 0.24, gain: 0.08 });
  },
  // ぎゅ〜っと締める
  squeezeHug(rig) {
    noise(rig, { filter: 'lowpass', f0: 300, f1: 700, q: 1, dur: 0.6, gain: 0.2, attack: 0.3 });
    vib(rig, { f0: 196, f1: 165, dur: 0.6, gain: 0.07, attack: 0.25, vibHz: 6, vibDepth: 5 });
    heartbeat(rig, { start: 0.3, gain: 0.3 });
  },
  // 逃がさない視線（ロックするような甘い一音）
  gazeLock(rig) {
    // 2026-12-29：合成音の「ピッ」をやめて、息をのむ間と、吸い寄せられる空気に
    breath(rig, { dur: 0.32, gain: 0.08, inhale: true, mouth: 0.4 });
    whoosh(rig, { start: 0.12, dur: 0.4, f0: 400, f1: 1600, gain: 0.14 });
    heartbeat(rig, { start: 0.34, gain: 0.34 });
  },
  // 必殺技で吸い取られる：低いうなり・吸い込む逆さの風・不協和の下降（悪魔が魂をすする）
  demonSteal(rig) {
    vib(rig, { type: 'sawtooth', f0: 82, f1: 55, dur: 1.4, gain: 0.16, attack: 0.08, vibHz: 7, vibDepth: 6, release: 0.5 });
    vib(rig, { type: 'sawtooth', f0: 116, f1: 78, dur: 1.4, gain: 0.1, attack: 0.1, vibHz: 5.5, vibDepth: 5, release: 0.5 });   // 三全音（悪魔の音程）
    whoosh(rig, { dur: 1.0, f0: 3200, f1: 260, gain: 0.22, q: 1.6 });   // 吸い込む
    noise(rig, { filter: 'lowpass', f0: 300, f1: 90, dur: 1.2, gain: 0.18, attack: 0.3 });
    suckReal(rig, { start: 0.1, dur: 0.85, gain: 0.1, s: 0.8, pitch: 0.8 });   // 2026-12-29：下がっていく合成音をやめた
    heartbeat(rig, { start: 1.0, gain: 0.5 });
  },
  // 吸い取った力を、自分のものにする：暗い和音が持ち上がり、低いくすくす笑い
  demonAbsorb(rig) {
    // 2026-12-29：四つの合成音がせり上がるのをやめて、低い空気のうねりと、吸い上げに
    noise(rig, { filter: 'lowpass', f0: 130, f1: 480, q: 1.8, dur: 0.92, gain: 0.26, attack: 0.6 });
    suckReal(rig, { start: 0.08, dur: 0.8, gain: 0.11, s: 0.8, pitch: 0.85 });
    chime(rig, { f: 233, start: 0.6, dur: 1.4, gain: 0.1, bright: 1.6 });   // 低い鐘ひとつ
    giggle(rig, { start: 0.9, n: 4, f: 230, gain: 0.05 });   // ふふふ……
    noise(rig, { filter: 'bandpass', f0: 900, f1: 220, q: 2, start: 0.55, dur: 0.6, gain: 0.08 });
  },
  // 青髪ギャル：むぎゅっ（重く柔らかい）
  muchiPress(rig) {
    tone(rig, { type: 'triangle', f0: 130, f1: 48, dur: 0.3, gain: 0.42, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 200, dur: 0.22, gain: 0.26, attack: 0.004 });
    boing(rig, { start: 0.05, f0: 200, f1: 140, dur: 0.3, gain: 0.1 });
  },
  // 太もものむにゅっとした圧
  thighSquish(rig) {
    noise(rig, { filter: 'lowpass', f0: 450, f1: 900, q: 1.5, dur: 0.45, gain: 0.22, attack: 0.15 });
    vib(rig, { f0: 175, dur: 0.45, gain: 0.06, attack: 0.15, vibHz: 7, vibDepth: 5 });
  },
  // よしよし（なでる衣擦れと、甘い鈴）
  pamperPat(rig) {
    noise(rig, { filter: 'highpass', f0: 2000, f1: 3000, dur: 0.15, gain: 0.08, attack: 0.05 });
    noise(rig, { filter: 'highpass', f0: 2000, f1: 3000, start: 0.2, dur: 0.15, gain: 0.08, attack: 0.05 });
    chime(rig, { f: 1319, start: 0.3, dur: 0.6, gain: 0.06 });
  },
  // 主人公の力が、女の子に移る（2026-11-23）：①力が抜ける（低い音が沈み、湿った吸いこみが遠ざかる・主人公の遅く弱くなる鼓動）
  //   ②受け渡し（二つの鼓動が重なって入れ替わる）③満ちる（甘い和音が上がり、きらめき・その子の速く明るい鼓動）。params.k（0〜1）：強さ（約 2.2 秒）
  powerShift(rig) {
    const k = Math.max(0, Math.min(1, rig.params?.k ?? 0.5));
    // ① 抜ける
    tone(rig, { type: 'sine', f0: 220, f1: 55, dur: 0.9, gain: 0.22, attack: 0.05 });
    noise(rig, { filter: 'bandpass', f0: 1600, f1: 300, q: 3, dur: 0.8, gain: 0.12, attack: 0.1 });
    noise(rig, { filter: 'lowpass', f0: 600, f1: 120, q: 1.2, dur: 0.9, gain: 0.14, attack: 0.2 });
    heartbeat(rig, { start: 0.05, gain: 0.5 });
    heartbeat(rig, { start: 0.62, gain: 0.32 });
    // ② 受け渡し：遠ざかる鼓動と、近づく鼓動が重なる
    heartbeat(rig, { start: 1.05, gain: 0.18 });
    heartbeat(rig, { start: 1.2, gain: 0.4 + 0.2 * k });
    // ③ 満ちる：あたたかい圧がふくらみ、低い鐘がひとつ・満ちた息・速い鼓動
    noise(rig, { filter: 'lowpass', f0: 180, f1: 620, q: 1.8, start: 1.0, dur: 1.1, gain: 0.16 + 0.06 * k, attack: 0.6 });
    chime(rig, { f: 196, start: 1.3, dur: 1.4, gain: 0.08 + 0.02 * k, bright: 0.8 });
    breath(rig, { start: 1.4, dur: 0.8, gain: 0.09, mouth: 0.45 });
    sparkle(rig, { start: 1.3, count: 6 + Math.round(4 * k), spread: 0.6, base: 1760, gain: 0.05 });
    heartbeat(rig, { start: 1.55, gain: 0.5 + 0.2 * k });
    heartbeat(rig, { start: 1.85, gain: 0.55 + 0.2 * k });
  },
  // 踏みこぼし（2026-11-23）：経験値が、ぽたっ、ぽたっ……と床に落ちる。湿った粒の落ちる音と、床ではねる小さな音。params.n：粒の数
  //   2026-11-23：とろっとした粘り気。にゅるっと垂れて（下がる狭い帯域）、べちゃっと床に広がる（低い湿った破裂と、粘る粒）
  //   2026-11-23：もっと深刻に。こらえきれずに漏れ出す、湿った ぶりゅっ → べちゃっ → ぽたっ（こぼれる数だけ、重く）。最後に沈む低いうなり
  //   2026-11-29：経験値の量と、まき散らさせた子のスキルウェブで変わる（combatSpill.spillSeParams）
  //     amt（0〜1）：多いほど、低く・重く・長く。半分を越えると、はじめに「どぷっ」と重いかたまり／huge：特大の雫ができた（どぷっ、を深く）
  //     skilled：ウェブにまき散らしのノード（ぬちゅっ、と粘る）／web（0〜1）：甘い息（ウェブが進むほど、長く近い）
  //     lap：回り終えた周。2 から鼓動（その子の、満ちていく鼓動）・4 からきらめき・7 から低い和音（取りこまれていく）
  spillDrop(rig) {
    const P = rig.params ?? {};
    const c01 = (v) => Math.max(0, Math.min(1, v));
    const n = Math.max(1, Math.min(6, P.n ?? 2));
    const amt = c01(P.amt ?? 0.3);
    const web = c01(P.web ?? 0);
    const lap = Math.max(0, Math.min(10, P.lap ?? 0));
    vib(rig, { type: 'sine', f0: 62 - 16 * amt, f1: 44 - 12 * amt, dur: 0.5 + 0.2 * n + 0.5 * amt, gain: 0.08 + 0.08 * amt, attack: 0.08, vibHz: 4 - amt, vibDepth: 2 + 2 * amt });   // 腹の底の、いやな低さ
    let lead = 0;
    if (amt >= 0.5 || P.huge) {   // どぷっ：重いかたまりが、押し出される
      const h = P.huge ? 1 : amt;
      tone(rig, { type: 'sine', f0: 110 - 25 * h, f1: 45, dur: 0.22 + 0.14 * h, gain: 0.2 + 0.12 * h, attack: 0.004 });   // 2026-11-29：太鼓に聞こえないよう、弱く短く
      slosh(rig, { start: 0.02, dur: 0.35 + 0.2 * h, count: 12 + Math.round(10 * h), lo: 160, hi: 1100, gain: 0.08 + 0.04 * h, dense: 0.7 });   // どぷっ：重い塊の中で、泡がはじける
      noise(rig, { filter: 'lowpass', f0: 520, f1: 90, q: 1.6, dur: 0.4 + 0.2 * h, gain: 0.2 + 0.12 * h, attack: 0.01 });
      sputter(rig, { start: 0.05, dur: 0.3 + 0.2 * h, f0: 80, f1: 40, gain: 0.2 + 0.1 * h, flutter: 16, cutoff: 360 });
      lead = 0.2;
    }
    let end = 0;
    const gap = 0.32 - 0.08 * amt;
    for (let i = 0; i < n; i++) end = leakOut(rig, lead + i * (gap + 0.06 * Math.random()), Math.min(1, 0.4 + 0.12 * i + 0.3 * amt));
    if (P.skilled) wetBits(rig, { start: lead + 0.1, dur: Math.max(0.3, end - lead), count: 10 + 4 * n, lo: 200, hi: 1400, q: 12, gain: 0.06 });   // ぬちゅ、ぬちゅっ
    if (web > 0.05) breath(rig, { start: lead + 0.35, dur: 0.4 + 0.4 * web, gain: 0.05 + 0.05 * web, mouth: 0.5 });   // その子のウェブが進むほど、甘い息が近い
    if (lap >= 2) { heartbeat(rig, { start: lead + 0.4, gain: 0.2 + 0.03 * lap }); heartbeat(rig, { start: lead + 0.75, gain: 0.25 + 0.03 * lap }); }
    if (lap >= 4) sparkle(rig, { start: lead + 0.35, count: 2 + lap, spread: 0.7, base: 1760, gain: 0.035 });
    if (lap >= 7) [196, 247, 294].forEach((f) => vib(rig, { type: 'triangle', f0: f, f1: f * 0.94, start: lead + 0.2, dur: 1.3, gain: 0.03, attack: 0.3, vibHz: 5, vibDepth: 4 }));
    roomTail(rig, end, 0.04 + 0.03 * amt, 0.25 + 0.25 * amt);
  },
  // こぼれたスキル（金）：はっきり目立つように。きらめきが落ちてきて、ずしっ、べちゃっ。金の鈴が、ゆっくり下がる（大事なものが落ちた）
  spillSkill(rig) {
    leakOut(rig, 0, 1);   // 2026-11-23：まず、深く漏れ出す
    const base = rig;
    rig = { ...rig, t0: rig.t0 + 0.55, end: 0 };   // 鈴などは、漏れ出したあとに（長さは base へ返す）
    sparkle(rig, { count: 8, spread: 0.3, base: 2093, gain: 0.07 });
    noise(rig, { filter: 'bandpass', f0: 3600, f1: 500, q: 1.3, dur: 0.46, gain: 0.12, attack: 0.03 });   // 落ちていく
    tone(rig, { type: 'sine', f0: 140, f1: 45, start: 0.42, dur: 0.4, gain: 0.5, attack: 0.003 });   // ずしっ
    noise(rig, { filter: 'lowpass', f0: 900, f1: 120, q: 1.2, start: 0.42, dur: 0.3, gain: 0.3, attack: 0.002 });
    wetBits(rig, { start: 0.44, dur: 0.25, count: 9, lo: 300, hi: 1600, q: 12, gain: 0.09 });   // べちゃっ
    chime(rig, { f: 392, start: 0.5, dur: 1.4, gain: 0.13, bright: 1.2 });   // 金の鐘をひとつ
    heartbeat(rig, { start: 0.9, gain: 0.6 });
    base.end = Math.max(base.end, rig.end + 0.55);
  },
  // こぼれたノード（青）：もっと重く。低いうなりが沈み、ガラスが割れるように砕けて、冷たい鈴。体の芯が抜けた感じ
  spillNode(rig) {
    leakOut(rig, 0, 1);   // 2026-11-23：まず、深く漏れ出す（いちばん長く）
    sputter(rig, { start: 0.45, dur: 0.5, f0: 70, f1: 38, gain: 0.25, flutter: 18, cutoff: 380 });
    const base = rig;
    rig = { ...rig, t0: rig.t0 + 0.8, end: 0 };
    vib(rig, { type: 'sawtooth', f0: 110, f1: 46, dur: 0.9, gain: 0.1, attack: 0.05, vibHz: 6, vibDepth: 3 });   // 沈むうなり
    tone(rig, { type: 'sine', f0: 90, f1: 30, start: 0.3, dur: 0.6, gain: 0.55, attack: 0.003 });   // どすん
    for (let i = 0; i < 10; i++) noise(rig, { filter: 'bandpass', f0: 3000 + 3000 * Math.random(), f1: 1500 + 2000 * Math.random(), q: 14, start: 0.32 + Math.random() * 0.2, dur: 0.05 + 0.05 * Math.random(), gain: 0.06, attack: 0.001 });   // 砕ける
    noise(rig, { filter: 'highpass', f0: 5200, f1: 2600, q: 0.8, start: 0.3, dur: 0.25, gain: 0.07, attack: 0.002 });
    wetBits(rig, { start: 0.34, dur: 0.22, count: 7, lo: 300, hi: 1400, q: 12, gain: 0.08 });   // べちゃっ
    chime(rig, { f: 208, start: 0.6, dur: 1.6, gain: 0.12, bright: 0.7 });   // 冷たい鐘をひとつ
    heartbeat(rig, { start: 1.1, gain: 0.5 });
    heartbeat(rig, { start: 1.6, gain: 0.35 });
    base.end = Math.max(base.end, rig.end + 0.8);
  },
  // こぼれを拾われた：ずるっ、ちゅるっと吸い上げられて、甘く鳴る（スキル・ノードなら、低く沈んでから冷たい鈴）
  spillPick(rig) {
    const web = rig.params?.kind ? rig.params.kind !== 'exp' : Boolean(rig.params?.web);
    noise(rig, { filter: 'bandpass', f0: 300, f1: 900, q: 6, dur: 0.12, gain: 0.08, attack: 0.04 });   // ずるっ（粘りが、はがれる）
    noise(rig, { filter: 'bandpass', f0: 600, f1: 2200, q: 7, dur: 0.18, gain: 0.1, attack: 0.08 });
    slosh(rig, { start: 0.02, dur: 0.2, count: 9, lo: 500, hi: 2400, gain: 0.05, dense: 0.2 });   // ちゅるっ（すすり上げる泡。2026-11-29）
    tone(rig, { type: 'triangle', f0: 660, f1: 1320, start: 0.05, dur: 0.16, gain: 0.05, attack: 0.02 });
    if (web) {
      tone(rig, { type: 'sine', f0: 180, f1: 60, start: 0.15, dur: 0.4, gain: 0.25, attack: 0.01 });
      [1319, 988, 784].forEach((f, i) => chime(rig, { f, start: 0.25 + 0.08 * i, dur: 0.8, gain: 0.06 }));
    } else chime(rig, { f: 1568, start: 0.14, dur: 0.4, gain: 0.05 });
  },
  // 拾ったこぼれを、女の子が飲み込む（2026-11-28）：ちゅるっと口に含んで、喉が鳴る「ゴクッ」。
  //   params.size（1〜4）：雫が大きいほど、喉の音が低く・深く・長く。大なら「ゴクッ、ゴクン」と二度。特大（4。2026-11-29）は三度。web：能力なら、最後に冷たい鈴
  spillGulp(rig) {
    const size = Math.max(1, Math.min(4, rig.params?.size ?? 1));
    const k = Math.min(1, (size - 1) / 2);   // 0〜1
    noise(rig, { filter: 'bandpass', f0: 700, f1: 1600, q: 6, dur: 0.1 + 0.04 * size, gain: 0.08 + 0.03 * size, attack: 0.03 });   // ちゅるっ（口に含む）
    const gulp = (t, g) => {
      noise(rig, { filter: 'bandpass', f0: 360 - 60 * k, f1: 110, q: 6, start: t, dur: 0.15 + 0.05 * k, gain: 0.4 * g, attack: 0.01 });   // 喉の共鳴
      tone(rig, { type: 'sine', f0: 105 - 25 * k, f1: 50 - 8 * k, start: t, dur: 0.14 + 0.06 * k, gain: 0.32 * g, attack: 0.005 });   // ゴク（押し下げ。2026-11-29：弱く短く）
      noise(rig, { filter: 'bandpass', f0: 1800, f1: 1100, q: 3, start: t + 0.005, dur: 0.012, gain: 0.16 * g, attack: 0.0008 });   // コクッ（喉の、短い鳴り）
      slosh(rig, { start: t + 0.01, dur: 0.12, count: 5 + Math.round(3 * k), lo: 160, hi: 700, gain: 0.08 * g, dense: 0.6 });   // 液が喉を通る
      tone(rig, { type: 'triangle', f0: 210 - 40 * k, f1: 90, start: t + 0.01, dur: 0.09, gain: 0.12 * g, attack: 0.004 });
      noise(rig, { filter: 'bandpass', f0: 950, f1: 520, q: 4, start: t + 0.14 + 0.03 * k, dur: 0.04, gain: 0.12 * g, attack: 0.003 });   // 「ッ」
      noise(rig, { filter: 'lowpass', f0: 280, f1: 80, q: 1, start: t + 0.15, dur: 0.2 + 0.1 * k, gain: 0.12 * g, attack: 0.02 });   // 喉の奥へ落ちていく
    };
    gulp(0.1 + 0.03 * size, 0.8 + 0.2 * k);
    if (size >= 3) gulp(0.5, 0.85);   // 大：ゴクッ、ゴクン
    if (size >= 4) gulp(0.88, 1);   // 特大：ゴクッ、ゴクッ……ゴクン
    if (rig.params?.web) [1175, 880, 659].forEach((f, i) => chime(rig, { f, start: 0.45 + 0.1 * i, dur: 0.7, gain: 0.05 }));
    else chime(rig, { f: 1568 - 300 * k, start: 0.4 + 0.15 * k + (size >= 4 ? 0.45 : 0), dur: 0.35, gain: 0.03 + 0.02 * k });   // 甘い余韻
  },
  // 主人公が拾い戻した：ちゅぽん、と戻ってきて、明るく上がる（スキル・ノードなら、和音も）
  spillRegain(rig) {
    const kind = rig.params?.kind ?? 'exp';
    noise(rig, { filter: 'bandpass', f0: 400, f1: 1400, q: 7, dur: 0.14, gain: 0.08, attack: 0.04 });
    bubble(rig, { start: 0.12, f: 420, rise: 2.3, dur: 0.05, gain: 0.16 });   // ちゅぽん（2026-11-29：泡に）
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 300, q: 1.5, start: 0.12, dur: 0.04, gain: 0.1, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 440, f1: 880, start: 0.16, dur: 0.25, gain: 0.07, attack: 0.01 });
    if (kind !== 'exp') [523, 659, 784, 1047].forEach((f, i) => chime(rig, { f, start: 0.2 + i * 0.06, dur: 0.9, gain: 0.07 }));
    else chime(rig, { f: 1319, start: 0.2, dur: 0.5, gain: 0.06 });
  },
  // 移った力を使った：きらっと弾ける、短い決めの音（金の鈴と、甘い上昇）
  powerUse(rig) {
    // 2026-12-22：下からせり上がって、どんっと決まる（力を使う）
    tone(rig, { type: 'sawtooth', f0: 110, f1: 440, dur: 0.26, gain: 0.05, attack: 0.12 });
    noise(rig, { filter: 'bandpass', f0: 300, f1: 2400, q: 1.4, dur: 0.26, gain: 0.1, attack: 0.16 });
    tone(rig, { type: 'triangle', f0: 180, f1: 62, start: 0.26, dur: 0.24, gain: 0.26, attack: 0.002 });
    pad(rig, { f: 330, start: 0.27, dur: 0.6, gain: 0.05, attack: 0.02 });
  },
  // 数える（2026-11-22。にぎにぎアイドルの握手会）：どくん、どくん……と鼓動が二つ。数が減るほど速く・強く・低く、
  //   うしろで張りつめた唸りが高くなっていく（ドキドキ）。params.n：残りの数（10〜0）／back：数を戻された（ふっと緩む）
  countHeart(rig) {
    const n = Math.max(0, Math.min(10, rig.params?.n ?? 5));
    const q = 1 - n / 10;   // 0（はじめ）〜 1（0 の直前）
    const back = Boolean(rig.params?.back);
    const gap = 0.24 - 0.1 * q;   // どくん と どくん の間（速くなる）
    for (let i = 0; i < 2; i++) {
      const t = i * gap;
      const g = (i ? 0.7 : 1) * (0.55 + 0.45 * q);
      // どくん：胸の奥の、低く重い鼓動（すばやく沈む）と、体に響くこもった厚み
      tone(rig, { type: 'sine', f0: 78 - 14 * q, f1: 38, start: t, dur: 0.16 + 0.04 * q, gain: 0.55 * g, attack: 0.004 });
      noise(rig, { filter: 'lowpass', f0: 260, f1: 70, q: 1.2, start: t, dur: 0.12, gain: 0.3 * g, attack: 0.003 });
      tone(rig, { type: 'sine', f0: 150, f1: 90, start: t + 0.005, dur: 0.05, gain: 0.12 * g, attack: 0.002 });
    }
    // 張りつめる：数が減るほど、大きく（息をのむ）
    breath(rig, { start: 0.02, dur: 0.46, gain: 0.05 + 0.05 * q, inhale: true, mouth: 0.4 + 0.2 * q });   // 2026-12-29：数ごとに上がる唸りをやめて、のんだ息に
    noise(rig, { filter: 'bandpass', f0: 1800 + 1400 * q, f1: 2400 + 1600 * q, q: 6, start: 0.04, dur: 0.4, gain: 0.015 + 0.03 * q, attack: 0.15 });
    if (back) {
      // 数を戻された：張りつめたのが、ふっと緩んで下がる（でも鼓動は止まらない）
      noise(rig, { filter: 'bandpass', f0: 1800, f1: 500, q: 1.4, start: 0.05, dur: 0.35, gain: 0.08, attack: 0.02 });
      chime(rig, { f: 1319, start: 0.02, dur: 0.5, gain: 0.05 });
    }
  },
  // シスターさん：カウントの鐘（params.progress で少しずつ低く、重く）
  countBell(rig) {
    const p = rig.params?.progress ?? 0;
    const f = 660 - 260 * p;
    chime(rig, { f, dur: 1.2, gain: 0.12 + 0.08 * p, bright: 1.2 });
    chime(rig, { f: f * 1.5, start: 0.01, dur: 0.6, gain: 0.04 });
    heartbeat(rig, { start: 0.15, gain: 0.25 + 0.3 * p });
  },
  // 懺悔の鐘（低く重い）
  repentToll(rig) {
    chime(rig, { f: 262, dur: 1.4, gain: 0.16, bright: 1.4 });
    chime(rig, { f: 247, start: 0.03, dur: 1.4, gain: 0.08 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 150, dur: 0.6, gain: 0.08, attack: 0.1 });
  },
  // 黒羽の告解（羽ばたきと暗い和音）
  featherConfess(rig) {
    for (let i = 0; i < 3; i++) whoosh(rig, { start: i * 0.12, dur: 0.14, f0: 900, f1: 2200, gain: 0.1, q: 0.8 });
    hum(rig, { start: 0.24, dur: 0.6, f: 294, bend: 0.92, gain: 0.045, shape: 'u', breathy: 0.9 });   // 2026-12-29：和音の合成音をやめて、打ち明ける声の気配に
    breath(rig, { start: 0.5, dur: 0.5, gain: 0.07, mouth: 0.4 });
  },
  // 夢見のお姉さん：オルゴール
  musicBox(rig) {
    [1568, 1319, 1175, 1047, 1175, 1319].forEach((f, i) => chime(rig, { f, start: i * 0.16, dur: 0.7, gain: 0.06, bright: 0.6 }));
  },
  // ふわふわと漂う
  dreamFloat(rig) {
    // 2026-12-29：ゆれながら上がる合成音をやめて、まどろみの息と、とおくのハミングに
    breath(rig, { dur: 0.42, gain: 0.06, inhale: true, mouth: 0.35 });
    breath(rig, { start: 0.42, dur: 0.66, gain: 0.08, mouth: 0.4 });
    hum(rig, { start: 0.3, dur: 0.7, f: 262, bend: 0.94, gain: 0.045, shape: 'u', breathy: 0.9 });
    noise(rig, { f0: 1200, f1: 800, q: 0.7, dur: 0.9, gain: 0.05, attack: 0.4 });
  },
  // キスハンター：ロックオン（ぴぴっ＋ハート）
  markLock(rig) {
    tone(rig, { type: 'square', f0: 1760, dur: 0.05, gain: 0.04 });
    tone(rig, { type: 'square', f0: 1760, start: 0.09, dur: 0.05, gain: 0.04 });
    tone(rig, { type: 'triangle', f0: 1319, f1: 2093, start: 0.2, dur: 0.15, gain: 0.08 });
    chime(rig, { f: 2093, start: 0.32, dur: 0.5, gain: 0.06 });
  },
  // ハンターのキス（素早く吸う）
  //   part（2026-12-25）：'in' 風の「ひゅっ」だけ／'kiss' 「ちゅっ」だけ（頭から）。投げキッスは、「ひゅっ」を着く前に鳴らして、着く瞬間に「ちゅっ」を合わせる（battle/blownKiss.js）。無ければ、続けて両方
  hunterKiss(rig) {
    const part = rig.params?.part;
    if (part !== 'kiss') noise(rig, { f0: 700, f1: 3600, q: 4, dur: 0.3, gain: 0.2, attack: 0.18 });
    if (part !== 'in') smack(rig, { start: part === 'kiss' ? 0 : 0.28, gain: 0.2, pitch: 1.1 });
  },
  // 追いかけてくるハート（ひゅんひゅん）
  homingHeart(rig) {
    whoosh(rig, { dur: 0.2, f0: 800, f1: 2400, gain: 0.12 });
    whoosh(rig, { start: 0.14, dur: 0.2, f0: 1000, f1: 2800, gain: 0.1 });
    tone(rig, { f0: 820, f1: 1500, start: 0.32, dur: 0.08, gain: 0.12 });
  }
};

/** はじめの 18 体（後半） */
export const SECOND9_SYNTH = {

  // ---- 後半9体 ----
  // 小悪魔お嬢さん：優雅なお辞儀（衣擦れと上品な鈴）
  ladyCurtsy(rig) {
    // スカートをつまんで、ふわり
    for (const t of [0, 0.2]) noise(rig, { filter: 'bandpass', f0: 1900, f1: 3000, q: 0.8, start: t, dur: 0.26, gain: 0.11, attack: 0.1 });
    for (let i = 0; i < 7; i++) noise(rig, { filter: 'highpass', f0: 3000, f1: 4400, q: 0.7, start: 0.05 + 0.4 * Math.random(), dur: 0.035, gain: 0.05, attack: 0.004 });
    chime(rig, { f: 1319, start: 0.3, dur: 0.6, gain: 0.05 });
  },
  // ヒールの小走り
  ladyStepSe(rig) {
    for (let i = 0; i < 4; i++) {
      tone(rig, { type: 'triangle', f0: 1700, f1: 900, start: i * 0.07, dur: 0.035, gain: 0.07 });
      noise(rig, { filter: 'highpass', f0: 2500, start: i * 0.07, dur: 0.03, gain: 0.06 });
    }
    chime(rig, { f: 1568, start: 0.3, dur: 0.5, gain: 0.06 });
  },
  // 脚が絡む（すべすべと擦れる）
  legWrap(rig) {
    noise(rig, { filter: 'highpass', f0: 1800, f1: 3200, dur: 0.5, gain: 0.12, attack: 0.2 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 800, dur: 0.5, gain: 0.12, attack: 0.2 });
    vib(rig, { f0: 220, dur: 0.5, gain: 0.04, attack: 0.2, vibHz: 6, vibDepth: 4 });
  },
  // 甘やかしレディ：やわらかな鼻歌
  pamperHum(rig) {
    hum(rig, { dur: 0.46, f: 294, bend: 0.94, gain: 0.07, shape: 'n', breathy: 0.8 });
    hum(rig, { start: 0.48, dur: 0.6, f: 311, bend: 0.86, gain: 0.075, shape: 'n', breathy: 0.9 });
    breath(rig, { start: 0.9, dur: 0.4, gain: 0.07, mouth: 0.3 });
  },
  // 怪力バニーさん：突進の溜め（上がっていくうなり）
  rocketCharge(rig) {
    tone(rig, { type: 'sawtooth', f0: 80, f1: 260, dur: 0.9, gain: 0.05, attack: 0.3 });
    noise(rig, { filter: 'lowpass', f0: 200, f1: 1600, dur: 0.9, gain: 0.16, attack: 0.5 });
    tone(rig, { type: 'triangle', f0: 400, f1: 1200, start: 0.5, dur: 0.4, gain: 0.06, attack: 0.2 });
  },
  // 突進の衝突（どかんっ）
  rocketImpact(rig) {
    whoosh(rig, { dur: 0.16, f0: 300, f1: 2400, gain: 0.25 });
    tone(rig, { type: 'triangle', f0: 120, f1: 36, start: 0.14, dur: 0.45, gain: 0.55, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 120, start: 0.14, dur: 0.35, gain: 0.35, attack: 0.002 });
    boing(rig, { start: 0.2, f0: 260, f1: 160, dur: 0.3, gain: 0.1 });
  },
  // どっかーんヒップ（もっと重く、地響き）
  dokkan(rig) {
    whoosh(rig, { dur: 0.2, f0: 250, f1: 1400, gain: 0.22 });
    tone(rig, { type: 'triangle', f0: 100, f1: 30, start: 0.2, dur: 0.6, gain: 0.6, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 80, start: 0.2, dur: 0.6, gain: 0.35, attack: 0.002 });
    boing(rig, { start: 0.26, f0: 240, f1: 140, dur: 0.4, gain: 0.12 });
  },
  // 銀狐メイドさん：呼び鈴（ちりん）
  maidBell(rig) {
    chime(rig, { f: 2349, dur: 0.9, gain: 0.1, bright: 1.2 });
    chime(rig, { f: 2349, start: 0.12, dur: 0.7, gain: 0.06 });
  },
  // 魔力がしたたる（ぽた、ぽた）
  manaDrip(rig) {
    for (let i = 0; i < 4; i++) tone(rig, { f0: 1400 - i * 120, f1: 700, start: i * 0.15, dur: 0.08, gain: 0.08 });
    noise(rig, { f0: 900, f1: 600, q: 2, dur: 0.6, gain: 0.05, attack: 0.2 });
  },
  // 回収のストンプ（ヒールで踏み、吸い上げる）
  collectStomp(rig) {
    tone(rig, { type: 'triangle', f0: 1700, f1: 900, dur: 0.04, gain: 0.08 });
    tone(rig, { type: 'triangle', f0: 140, f1: 55, start: 0.02, dur: 0.22, gain: 0.35 });
    noise(rig, { f0: 500, f1: 3000, q: 4, start: 0.15, dur: 0.4, gain: 0.16, attack: 0.25 });
  },
  // ベルベットバニー：重い圧（ずしっ）
  wallPress(rig) {
    noise(rig, { filter: 'lowpass', f0: 250, f1: 600, q: 1, dur: 0.6, gain: 0.26, attack: 0.2 });
    tone(rig, { type: 'triangle', f0: 90, f1: 60, dur: 0.6, gain: 0.25, attack: 0.15 });
    heartbeat(rig, { start: 0.35, gain: 0.3 });
  },
  // ハートの刻印（どすっ＋ぽんっ）
  heartStampSe(rig) {
    tone(rig, { type: 'triangle', f0: 150, f1: 50, dur: 0.25, gain: 0.45, attack: 0.003 });
    tone(rig, { f0: 820, f1: 1500, start: 0.08, dur: 0.08, gain: 0.14 });
    chime(rig, { f: 1760, start: 0.12, dur: 0.5, gain: 0.06 });
  },
  // ぽしょぽしょ悪魔ちゃん：たくさんの囁き
  whisperPosho(rig) {
    syllables(rig, { count: 10, gap: 0.085, f0: 3200, spread: 1400, gain: 0.12 });
    noise(rig, { f0: 1000, f1: 700, q: 0.7, dur: 0.9, gain: 0.05, attack: 0.3 });
  },
  // くすくす笑い
  insultGiggle(rig) {
    giggle(rig, { n: 4, f: 350, gain: 0.07 });
    syllables(rig, { start: 0.42, count: 3, gap: 0.09, f0: 3000, gain: 0.08 });
  },
  // 手のひらで吸い取る（吸い上げと、きらめき）
  handDrain(rig) {
    // 2026-12-29：せり上がる合成音をやめて、吸い上げの録音の粒に
    noise(rig, { f0: 400, f1: 2800, q: 3, dur: 0.5, gain: 0.36, attack: 0.35 });
    noise(rig, { filter: 'lowpass', f0: 240, f1: 520, q: 1.4, dur: 0.48, gain: 0.14, attack: 0.34 });
    suckReal(rig, { start: 0.06, dur: 0.44, gain: 0.2, s: 0.5 });
    sparkle(rig, { start: 0.48, count: 4, spread: 0.2, base: 1568, gain: 0.05 });
  },
  // 魔性のチャイナ娘：小さな銅鑼
  chinaGong(rig) {
    chime(rig, { f: 330, dur: 1.4, gain: 0.14, bright: 1.6 });
    chime(rig, { f: 349, start: 0.01, dur: 1.2, gain: 0.08, bright: 1.3 });
    noise(rig, { filter: 'bandpass', f0: 600, f1: 400, q: 3, dur: 0.6, gain: 0.08, attack: 0.01 });
  },
  // お仕置き（ぺしっ）
  punishSlap(rig) {
    noise(rig, { filter: 'highpass', f0: 1500, f1: 800, dur: 0.06, gain: 0.32, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 600, f1: 200, dur: 0.08, gain: 0.12 });
    tone(rig, { type: 'triangle', f0: 1319, start: 0.12, dur: 0.06, gain: 0.06 });
  },
  // 金的の構え（2026-12-15）：ヒールで床をこつん、足を引く衣ずれ、張りつめていく低いうなり、くすっ
  kickWindup(rig) {
    tone(rig, { type: 'triangle', f0: 1800, f1: 1100, dur: 0.04, gain: 0.12 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 2000, dur: 0.03, gain: 0.14, attack: 0.001 });
    whoosh(rig, { start: 0.08, dur: 0.45, f0: 2200, f1: 500, gain: 0.09, q: 0.8 });
    vib(rig, { type: 'triangle', f0: 110, f1: 165, start: 0.1, dur: 0.8, gain: 0.07, attack: 0.5, vibHz: 6, vibDepth: 4 });
    insultGiggleLite(rig, 0.55);
  },
  // 金的（2026-12-15）：振り上げる風切り → 重く鈍い当たり → ぶら下がったものが、ぶるんと揺れる → こぼれる雫と、くすくす
  kickUp(rig) {
    whoosh(rig, { dur: 0.12, f0: 500, f1: 2600, gain: 0.16, q: 1.4 });
    tone(rig, { type: 'sine', f0: 150, f1: 48, start: 0.11, dur: 0.32, gain: 0.5, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 200, start: 0.11, dur: 0.12, gain: 0.32, attack: 0.001 });
    smack(rig, { start: 0.115, gain: 0.2, pitch: 0.7 });
    boing(rig, { start: 0.2, f0: 230, f1: 120, dur: 0.38, gain: 0.14 });
    boing(rig, { start: 0.5, f0: 190, f1: 110, dur: 0.32, gain: 0.08 });
    slosh(rig, { start: 0.28, dur: 0.45, count: 9, lo: 400, hi: 2000, gain: 0.05, dense: 0.5 });
    insultGiggleLite(rig, 0.75);
  },
  // おたま肥大の魔法を唱える（2026-12-15）：きらきらした詠唱の上り音と、魔法陣のうなり、ハートの鈴
  otamaCast(rig) {
    vib(rig, { type: 'triangle', f0: 330, f1: 660, dur: 0.6, gain: 0.08, attack: 0.15, vibHz: 7, vibDepth: 8 });
    sparkle(rig, { start: 0.05, count: 6, spread: 0.45, base: 1568, gain: 0.05 });
    chime(rig, { f: 1319, start: 0.5, dur: 0.6, gain: 0.07, bright: 1.2 });
    insultGiggleLite(rig, 0.55);
  },
  // 玉が、むくむくっとふくらむ（2026-12-15）：低く膨らんでいく音・ぷくっとした泡・最後に、たぷんと重い揺れ
  otamaSwell(rig) {
    tone(rig, { type: 'sine', f0: 70, f1: 140, dur: 0.7, gain: 0.32, attack: 0.25 });
    tone(rig, { type: 'triangle', f0: 180, f1: 320, dur: 0.6, gain: 0.08, attack: 0.3 });
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.15 + i * 0.09, f: 500 + i * 120, gain: 0.06 });
    boing(rig, { start: 0.62, f0: 160, f1: 90, dur: 0.42, gain: 0.16 });
    slosh(rig, { start: 0.66, dur: 0.35, count: 6, lo: 300, hi: 1400, gain: 0.04, dense: 0.5 });
  },
  // 歩くたびに、ふくらんだ玉がこすれる（2026-12-15）：小さな、すりっ・たぷん
  otamaRub(rig) {
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 900, q: 1.6, dur: 0.16, gain: 0.07, attack: 0.04 });
    boing(rig, { start: 0.08, f0: 140, f1: 95, dur: 0.22, gain: 0.07 });
    slosh(rig, { start: 0.1, dur: 0.18, count: 3, lo: 400, hi: 1200, gain: 0.025, dense: 0.6 });
  }
};
