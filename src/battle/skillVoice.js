// File: src/battle/skillVoice.js
// Combat のメソッド群：技の「ふし」を鳴らす所（2026-12-28）。設計は data/skillSounds.js、音は core/synth/charm.js
//   予告（voiceTell）→ 技が来る（voiceCast）→ 当たって我慢が減る（voiceSink）→ 吸った子が満ちる（drainFill。app/wire/drains.js）
//   よけた・押し返した（voiceCut）：ふしが途中で切れて、すべり落ちる → 耳でも「しのいだ」と分かる
//   いまの音（当たった手ざわり・録音のキス）は、そのまま鳴る。ここは、その上に 1 本だけ重ねる
import { skillSoundOf, girlTuneOf } from '../data/skillSounds.js';
import { fallLevelOf } from '../data/corruption.js';
import { clamp01 } from '../core/util.js';

const PACE = [0.2, 0.165, 0.135];                       // core/synth/charm.js の PACE と同じ（1 音の間）
/** 技が来たときの音の、いちばん甘い所（ふしが落ちる音・飲みこむ音）までの秒 */
const PEAK = {
  charm: (s) => 0.14 + s * 3, drain: (s) => 0.05 + s * 3.24, hold: (s) => 0.08 + s * 4.05, omen: (s) => 0.06 + s * 3.6,
  trick: (s) => 0.03 + s * 2.4, spell: (s) => 0.05 + s * 2.2, hit: (s) => s * 0.85, ult: (s) => 0.24 + s * 3.54
};
const GAIN = { hit: 0.55, trick: 1, spell: 0.95, omen: 0.95, charm: 1, drain: 1, hold: 1, ult: 1.05 };
/** 強さは 3 段（作り置きの数を増やしすぎない） */
const tier = (k) => (k < 0.4 ? 0.2 : k < 0.75 ? 0.6 : 1);

export const skillVoiceMethods = {
  /** その子・その技の、音の設計図（charm.js の params） */
  voiceParams(u, skillId, over = null) {
    const s = skillSoundOf(skillId);
    const t = girlTuneOf(u.speciesId);
    return { v: s.voice, m: s.mood, f: t.fig, r: t.reg, p: t.pace, ...(over ?? {}) };
  },

  /** 予告：ふしの前半（警告の音のすぐあと） */
  voiceTell(u, skillId, { delay = 0.16, gain = 1 } = {}) {
    if (!u || !skillId) return;
    this.emit('se', { id: 'skillTell', tx: u.tx, ty: u.ty, delay, gain, params: this.voiceParams(u, skillId) });
  },

  /**
   * 技が来た：ふしを最後まで。at：技の山（当たる瞬間）までの秒。ふしの落ちる音が、そこに重なるように鳴らし始める
   *   cut：しのいだ（ふしが途中で切れる）
   */
  voiceCast(u, skillId, { at = 0, k = null, cut = false, over = null, gain = 1, clear = false } = {}) {
    if (!u || !skillId) return;
    const P = this.voiceParams(u, skillId, over);
    const hs = this.hs;
    const low = hs?.maxMp > 0 ? 1 - hs.mp / hs.maxMp : 0;   // 我慢が残り少ないほど、甘く強く響く
    const base = P.m === 'ult' ? 0.8 : P.m === 'hit' ? 0.2 : 0.45;
    const power = tier(k ?? clamp01(base + 0.45 * low));
    if (cut) {
      this.emit('se', { id: 'skillCut', tx: u.tx, ty: u.ty, gain: 0.9 * gain, params: { v: P.v, f: P.f, r: P.r, p: P.p } });
      return;
    }
    const peak = (PEAK[P.m] ?? PEAK.charm)(PACE[P.p] ?? PACE[1]);
    this.emit('se', { id: 'skillAura', tx: u.tx, ty: u.ty, delay: Math.max(0, at - peak), gain: (GAIN[P.m] ?? 1) * gain, clear, params: { ...P, k: power } });
  },

  /** 我慢が、まとまって減った（技の終わり）。mp：減った量 */
  voiceSink(mp, delay = 0.05) {
    const max = this.hs?.maxMp ?? 0;
    if (!(max > 0) || !(mp > 0)) return;
    const part = mp / max;
    if (part < 0.05) return;   // 少しだけの減りは、いつもの「じゅわっ」（ui/lossAudio.js）だけ
    this.emit('se', { id: 'charmSink', delay, gain: 0.8 + 0.3 * Math.min(1, part * 3), params: { k: tier(part * 3.2) } });
  },

  /** 主人公のスキル：堕ちているほど・我慢が少ないほど、甘い声が混じる（堕ち度 0 で、我慢が半分より多ければ、何も混じらない） */
  voiceHeroSweet() {
    const fall = fallLevelOf(this.save?.persistent) / 5;
    const hs = this.hs;
    const low = hs?.maxMp > 0 ? clamp01(1 - (hs.mp / hs.maxMp) * 2) : 0;
    const k = Math.max(fall, 0.7 * low);
    if (k < 0.15) return;
    this.emit('se', { id: 'heroSweet', delay: 0.06, gain: 0.7 + 0.5 * k, params: { k: Math.round(k * 5) / 5 } });
  }
};
