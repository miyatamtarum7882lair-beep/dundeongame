// File: src/ui/lossAudio.js
// 2026-12-11：主人公が「失う」ことを、耳で分かるようにする見張り役。音そのものは core/lossSynth.js。
//   我慢・HP は、減らす所がとても多い（技・拘束・罠・仲間の事件……）ので、一つずつ音を足すのではなく、
//   ここで毎フレーム値を見て、まとめて鳴らす（ui/hudBarFx.js と同じ考え）：
//     ・我慢が段（75・50・25・10%）を下へ越えた → patienceThread（いちばん深く越えた段だけ。戻って 4% 上がるまで、同じ段では鳴らない）
//     ・我慢が削れた → patienceMelt（ためておいて、最大値の 5% 以上たまったら。間は 0.8 秒あける）
//     ・HP が減った（絶頂のときだけ）→ hpCrack
//   経験値の濃さは combat の 'expDensity'（onDensity）から：
//     ・濃くなった → densityThicken（ためておいて、間をあけて）
//     ・倍率の段（×2・×3・×5・×10・×20・×40）を越えた → densityTier
//   拠点・止まっている間は鳴らさない（値は見て、比べる元だけ更新する）

const PATIENCE_STEPS = [
  { at: 0.75, k: 0.25 },
  { at: 0.5, k: 0.5 },
  { at: 0.25, k: 0.75 },
  { at: 0.1, k: 1 }
];
const REARM = 0.04;          // 段の上へ、これだけ戻ったら、もう一度鳴る
const MELT_MIN = 0.05;       // 我慢が、最大値のこの割合だけ削れたら鳴らす
const MELT_GAP = 0.8;        // 我慢の「じゅわっ」の間（秒）
const MELT_FORGET = 2.5;     // 少しずつしか減らないときは、この秒でためた分を忘れる（細かな減りで鳴りっぱなしにしない）
const DENSITY_TIERS = [2, 3, 5, 10, 20, 40];
const DENSITY_MIN = 8;       // 濃さがこれだけたまったら鳴らす
const DENSITY_GAP = 0.7;

export class LossAudio {
  /** @param {{ B: object, playSE: (id: string, o?: object) => void }} o */
  constructor({ B, playSE }) {
    this.B = B;
    this.playSE = playSE;
    this.reset();
  }

  /** 走りなおし・拠点へ戻ったときなど：比べる元を捨てる */
  reset() {
    this.mp = null;
    this.maxMp = null;
    this.hp = null;
    this.maxHp = null;
    this.armed = PATIENCE_STEPS.map(() => true);
    this.meltAcc = 0;
    this.meltAge = 0;
    this.meltCd = 0;
    this.hpCd = 0;
    this.denAcc = 0;
    this.denCd = 0;
    this.denTotal = 0;
    this.tierCd = 0;
  }

  /**
   * 毎フレーム
   * @param {number} dt 実時間の秒
   * @param {object|null} hero save.currentRun.hero（hp・maxHp・mp・maxMp）
   * @param {{ live: boolean }} o live：鳴らしてよいとき（冒険中で、止まっていない）
   */
  update(dt, hero, { live = true } = {}) {
    this.meltCd = Math.max(0, this.meltCd - dt);
    this.hpCd = Math.max(0, this.hpCd - dt);
    this.denCd = Math.max(0, this.denCd - dt);
    this.tierCd = Math.max(0, this.tierCd - dt);
    if (!hero) return;
    this.watchPatience(dt, hero.mp, hero.maxMp, live);
    this.watchHp(hero.hp, hero.maxHp, live);
    if (live && this.denAcc >= DENSITY_MIN && this.denCd <= 0) this.flushDensity();
  }

  watchPatience(dt, v, max, live) {
    if (!(max > 0) || !Number.isFinite(v)) return;
    if (this.mp == null || this.maxMp !== max) {   // はじめて・最大値が変わった（奪われた・鍛えた）：比べる元だけ
      this.mp = v;
      this.maxMp = max;
      this.armed = PATIENCE_STEPS.map((s) => v / max > s.at);
      return;
    }
    const r0 = this.mp / max;
    const r1 = v / max;
    this.mp = v;
    // 段：戻ったら、また鳴らせるように
    PATIENCE_STEPS.forEach((s, i) => { if (r1 >= s.at + REARM) this.armed[i] = true; });
    if (r1 >= r0) {
      this.meltAge += dt;
      if (this.meltAge > MELT_FORGET) this.meltAcc = 0;
      return;
    }
    const drop = r0 - r1;
    // いちばん深く越えた段
    let crossed = -1;
    PATIENCE_STEPS.forEach((s, i) => { if (this.armed[i] && r0 > s.at && r1 <= s.at) crossed = i; });
    if (crossed >= 0) {
      for (let i = 0; i <= crossed; i++) if (r1 <= PATIENCE_STEPS[i].at) this.armed[i] = false;
      if (live) this.playSE('patienceThread', { params: { k: PATIENCE_STEPS[crossed].k }, gain: 0.85 + 0.25 * PATIENCE_STEPS[crossed].k });
      this.meltAcc = 0;   // 段の音が、削れた音もかねる
      this.meltCd = MELT_GAP;
      return;
    }
    this.meltAcc += drop;
    this.meltAge = 0;
    if (live && this.meltAcc >= MELT_MIN && this.meltCd <= 0) {
      const k = Math.min(1, this.meltAcc * 4);   // 25% 減って k=1
      this.playSE('patienceMelt', { params: { k }, gain: 0.6 + 0.5 * k });
      this.meltAcc = 0;
      this.meltCd = MELT_GAP;
    }
    if (!live) this.meltAcc = 0;
  }

  watchHp(v, max, live) {
    if (!(max > 0) || !Number.isFinite(v)) return;
    if (this.hp == null || this.maxHp !== max) { this.hp = v; this.maxHp = max; return; }
    const drop = this.hp - v;
    this.hp = v;
    if (!(drop > 0) || !live || this.hpCd > 0) return;
    const k = Math.min(1, (drop / max) * 3);
    this.playSE('hpCrack', { params: { k }, gain: 0.8 + 0.3 * k });
    this.hpCd = 1.2;
  }

  /** combat の 'expDensity'：{ gain, total, before, decay } */
  onDensity({ gain = 0, total = 0, before = 0, decay = false } = {}, { live = true } = {}) {
    this.denTotal = total;
    if (decay || !(gain > 0) || !live) return;
    // 倍率の段を越えた：まとめずに、すぐ（大事な知らせ）
    const per = this.B.expDensity?.expPer ?? 0.01;
    const m0 = 1 + before * per;
    const m1 = 1 + total * per;
    let tier = -1;
    DENSITY_TIERS.forEach((t, i) => { if (m0 < t && m1 >= t) tier = i; });
    if (tier >= 0 && this.tierCd <= 0) {
      this.playSE('densityTier', { params: { k: tier / (DENSITY_TIERS.length - 1) } });
      this.tierCd = 1.5;
      this.denAcc = 0;
      this.denCd = DENSITY_GAP * 1.5;   // 段の音の上に、泡の音を重ねない
      return;
    }
    this.denAcc += gain;
  }

  flushDensity() {
    const per = this.B.expDensity?.expPer ?? 0.01;
    const mul = 1 + this.denTotal * per;
    const k = Math.min(1, Math.log(Math.max(1, mul)) / Math.log(40));   // ×1 → 0、×40 → 1
    const amt = Math.min(1, this.denAcc / 60);
    this.playSE('densityThicken', { params: { k, amt }, gain: 0.6 + 0.45 * amt });
    this.denAcc = 0;
    this.denCd = DENSITY_GAP;
  }
}
