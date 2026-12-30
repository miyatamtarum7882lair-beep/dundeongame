// File: src/core/ambience.js
// マップごとの環境音（2026-12-28。docs/ambience.md）：本物の録音だけを、小さく敷く。どのマップで何が鳴るかは data/ambience.js、数値は balance.audio.ambience
//   beds：流し続ける録音（雨・川・虫の声・ざわめき）。つなぎ目の無い輪にしてあるので、AudioBuffer のまま回す（<audio> の loop は、つなぎ目で途切れる）
//   shots：ときどき鳴る録音（ふくろう・鎖・きしみ・鐘）
//   向き（2026-12-29）：噴水の水は噴水から、本のページは本棚から。場所は、呼ぶ側が place で教える（dungeon/ambienceSpots.js）。教えなければ、どこからともなく
//   音量は、設定の「環境音」（audio.ambBus）。BGM・効果音の仕上げ（コンプ）は通さない（大きな音のたびに、雨が引っこまないように）
//   鳴るしくみだけ。乱数は、ゲームの乱数を使わない（同じ種の結果を変えない）

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const OPEN_HZ = 20000;

export class AmbiencePlayer {
  /**
   * @param {object} o
   * @param {object} o.audio core/audio.js の AudioEngine
   * @param {object} o.B
   * @param {() => number} [o.rand] 見た目・音だけの乱数
   * @param {(id: string) => Promise<ArrayBuffer>} [o.load]
   */
  constructor({ audio, B, rand = Math.random, load = null }) {
    this.audio = audio;
    this.C = B.audio.ambience;
    this.rand = rand;
    this.load = load ?? (async (id) => { const r = await fetch(`assets/ambience/${id}.ogg`); if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); });
    this.scene = null;
    this.beds = new Map();      // id → { gain, src, level, dying }
    this.buffers = new Map();   // id → AudioBuffer | Promise | null（読めなかった）
    this.shotAt = new Map();    // shot の id → つぎに鳴るまでの秒
    this.duck = 1;
    this.driftT = 0;
    this.placeT = 0;
    this.place = null;   // { bed(id, bed), shot(id, rand) } → { pan, k, lp } | null・under() → 地下にどれだけ下りているか（0〜1）
  }

  /** 場面を替える（data/ambience.js の ambienceOf。null なら、静かに消える） */
  setScene(scene) {
    if (scene?.key === this.scene?.key) return;
    this.scene = scene ?? null;
    this.shotAt.clear();
    for (const s of scene?.shots ?? []) this.shotAt.set(s.id, s.every[0] * (0.4 + this.rand() * 0.8));
    this.sync();
  }

  /** いまの場面に合わせて、足りない音を始め、要らない音を消す */
  sync() {
    const { ctx } = this.audio;
    if (!ctx) return;
    const want = new Map((this.scene?.beds ?? []).map((b) => [b.id, b]));
    for (const [id, bed] of this.beds) if (!want.has(id)) this.stopBed(id, bed);
    for (const b of want.values()) {
      const now = this.beds.get(b.id);
      if (now) { this.level(now, b); continue; }
      const buf = this.bufferOf(b.id);
      if (buf && !(buf instanceof Promise)) this.startBed(b, buf);
    }
    for (const id of this.shotFiles()) this.bufferOf(id);   // 先に読んでおく
    this.forget(want);
  }

  /** 録音を読む。まだなら読み始めて、読めたら sync する */
  bufferOf(id) {
    if (this.buffers.has(id)) return this.buffers.get(id);
    const job = this.load(id).then((ab) => this.audio.ctx.decodeAudioData(ab)).then(
      (buf) => { this.buffers.set(id, buf); this.sync(); },
      (e) => { this.buffers.set(id, null); console.warn(`環境音を読めませんでした: ${id}（${e?.message ?? e}）`); }
    );
    this.buffers.set(id, job);
    return job;
  }

  /** いまの場面の、単発の録音の名前（of：いくつかの中から、毎回どれか） */
  shotFiles() { return new Set((this.scene?.shots ?? []).flatMap((s) => s.of ?? [s.id])); }

  /** 使っていない録音を手放す（1 本で 15 MB ほどあるので、いまの場面のものと、直前のもの少しだけを残す） */
  forget(want) {
    const shots = this.shotFiles();
    const idle = [...this.buffers].filter(([id, b]) => b && !(b instanceof Promise) && !want.has(id) && !this.beds.has(id) && !shots.has(id));
    for (const [id] of idle.slice(0, Math.max(0, idle.length - this.C.keep))) this.buffers.delete(id);
  }

  gainOf(b) { return b.gain * this.C.gain; }

  startBed(b, buf) {
    const { ctx, ambBus } = this.audio;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    lp.frequency.value = b.lp ?? OPEN_HZ;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const near = ctx.createGain(), pan = ctx.createStereoPanner();   // 場所：近さと、左右
    src.connect(lp).connect(gain).connect(near).connect(pan).connect(ambBus);
    src.start(t, this.rand() * buf.duration);
    const bed = { src, lp, gain, near, pan, level: 0, at: null };
    this.beds.set(b.id, bed);
    this.level(bed, b);
    this.placeBed(b, bed, true);
  }

  /** 大きさと、こもり（壁や窓の向こう）を、ゆっくり合わせる */
  level(bed, b, k = 1, sec = this.C.inSec) {
    const t = this.audio.ctx.currentTime;
    bed.level = this.gainOf(b) * k;
    bed.gain.gain.setTargetAtTime(bed.level, t, sec / 3);
    if (!bed.at) bed.lp.frequency.setTargetAtTime(b.lp ?? OPEN_HZ, t, sec / 3);
  }

  /** 流し続ける音を、いまの場所に合わせる（now：始めたところなので、すべらせずに置く） */
  placeBed(b, bed, now = false) {
    const at = this.place?.bed(b.id, b) ?? null, P = this.C.place, t = this.audio.ctx.currentTime;
    const u = b.deep ? this.place?.under?.() ?? 0 : 0, deep = b.deep ? b.deep[0] + (b.deep[1] - b.deep[0]) * u : 1;   // 地下の音（2026-12-31）：下りるにつれて入り、上がると消える
    const k = (at?.k ?? 1) * deep, pan = at?.pan ?? 0, lp = Math.min(b.lp ?? OPEN_HZ, at?.lp ?? OPEN_HZ);
    const was = bed.at;
    if (!at && !was && deep === 1) return;
    if (was && Math.abs(was.k - k) < 0.01 && Math.abs(was.pan - pan) < 0.01 && Math.abs(was.lp - lp) < 60) return;   // ほとんど動いていない
    bed.at = { k, pan, lp };
    const sec = now ? 0.01 : P.glideSec;
    bed.near.gain.setTargetAtTime(k, t, sec);
    bed.pan.pan.setTargetAtTime(pan, t, sec);
    bed.lp.frequency.setTargetAtTime(lp, t, sec * 1.5);
  }

  stopBed(id, bed) {
    const t = this.audio.ctx.currentTime;
    this.beds.delete(id);
    bed.gain.gain.cancelScheduledValues(t);
    bed.gain.gain.setTargetAtTime(0, t, this.C.outSec / 3);
    bed.src.stop(t + this.C.outSec * 2);
    bed.src.onended = () => { for (const n of [bed.src, bed.lp, bed.gain, bed.near, bed.pan]) n.disconnect(); };
  }

  playShot(s) {
    const { ctx, ambBus } = this.audio;
    const file = s.of ? s.of[Math.floor(this.rand() * s.of.length)] : s.id;
    const buf = this.buffers.get(file);
    if (!ctx || !buf || buf instanceof Promise) { if (!this.buffers.has(file)) this.bufferOf(file); return false; }
    const at = this.place?.shot(s.id, this.rand) ?? null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 1 + (this.rand() - 0.5) * 2 * (s.sway ?? this.C.shotSway);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    lp.frequency.value = Math.min(s.lp ?? OPEN_HZ, at?.lp ?? OPEN_HZ);
    const gain = ctx.createGain();
    gain.gain.value = this.gainOf(s) * (0.7 + this.rand() * 0.3) * (at?.k ?? 1);
    const pan = ctx.createStereoPanner();
    pan.pan.value = at ? at.pan : (this.rand() * 2 - 1) * (s.pan ?? this.C.shotPan);
    src.connect(lp).connect(gain).connect(pan).connect(ambBus);
    src.onended = () => { for (const n of [src, lp, gain, pan]) n.disconnect(); };
    src.start();
    return true;
  }

  /**
   * 毎フレーム。duck：0〜1（拘束中・メニュー中は小さく。0 で無音）
   * @param {number} dt
   * @param {{ duck?: number, place?: { bed: (id: string, b: object) => object|null, shot: (id: string, rand: () => number) => object|null, under?: () => number }|null }} [o] place：音の出どころ
   */
  update(dt, { duck = 1, place = null } = {}) {
    const { ctx } = this.audio;
    if (!ctx) return;
    if (!this.woke) { this.woke = true; this.sync(); }   // 音は、1 回さわってから使える
    const k = clamp01(duck);
    if (Math.abs(k - this.duck) > 0.001) { this.duck = k; this.audio.setAmbDuck(k, this.C.duckSec); }
    this.place = place;
    if (!this.scene || !(dt > 0)) return;
    this.placeT -= dt;
    if (this.placeT <= 0) {
      this.placeT = this.C.place?.everySec ?? 0.15;
      for (const b of this.scene.beds) { const bed = this.beds.get(b.id); if (bed) this.placeBed(b, bed); }
    }
    // 大きさが、ゆっくりゆれる（風や人の波。同じ大きさで鳴り続けると、機械の音に聞こえる）
    this.driftT -= dt;
    if (this.driftT <= 0) {
      this.driftT = this.C.driftEvery;
      for (const b of this.scene.beds) { const bed = this.beds.get(b.id); if (bed) this.level(bed, b, this.C.driftLow + this.rand() * (1 - this.C.driftLow), this.C.driftEvery); }
    }
    if (k < this.C.shotDuckMin) return;   // 拘束中・メニュー中は、単発の音を足さない
    for (const s of this.scene.shots ?? []) {
      const left = (this.shotAt.get(s.id) ?? s.every[0]) - dt;
      if (left > 0) { this.shotAt.set(s.id, left); continue; }
      this.shotAt.set(s.id, s.every[0] + this.rand() * (s.every[1] - s.every[0]));
      this.playShot(s);
    }
  }
}

