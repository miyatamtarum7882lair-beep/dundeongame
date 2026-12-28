// File: src/battle/skillVoice.js
// Combat のメソッド群：技に「からだの音」を重ねる所（2026-12-28。12-29 に、ふしをやめて息・吸い上げ・鼓動に）。設計は data/skillSounds.js、音は core/synth/charm.js
//   予告（voiceTell）→ 技が来る（voiceCast）→ 当たって我慢が減る（voiceSink）→ 吸った子が満ちる（drainFill。app/wire/drains.js）
//   よけた・押し返した（voiceCut）：吸いかけた息が、途中で抜ける → 耳でも「しのいだ」と分かる
//   いまの音（当たった手ざわり・録音のキス）は、そのまま鳴る。ここは、その上に 1 本だけ重ねる
import { skillSoundOf, girlBreathOf } from '../data/skillSounds.js';
import { fallLevelOf } from '../data/corruption.js';
import { clamp01 } from '../core/util.js';

/** 技が来たときの音の、いちばん甘い所（息がほどける・飲みこむ）までの秒（core/synth/charm.js の MOODS と合わせる） */
const PEAK = { charm: 0.32, drain: 0.72, hold: 0.6, omen: 0.78, trick: 0.24, spell: 0.46, hit: 0.06, ult: 1.02 };
const GAIN = { hit: 0.55, trick: 1, spell: 0.95, omen: 0.95, charm: 1, drain: 1, hold: 1, ult: 1.05 };
/** 強さは 3 段（作り置きの数を増やしすぎない） */
const tier = (k) => (k < 0.4 ? 0.2 : k < 0.75 ? 0.6 : 1);

export const skillVoiceMethods = {
  /** その子・その技の、音の設計図（charm.js の params） */
  voiceParams(u, skillId, over = null) {
    return { m: skillSoundOf(skillId).mood, b: girlBreathOf(u.speciesId), ...(over ?? {}) };
  },

  /** 予告：息を吸う・衣ずれ・吸い上げの気配（警告の音のすぐあと） */
  voiceTell(u, skillId, { delay = 0.16, gain = 1 } = {}) {
    if (!u || !skillId) return;
    this.emit('se', { id: 'skillTell', tx: u.tx, ty: u.ty, delay, gain, params: this.voiceParams(u, skillId) });
  },

  /**
   * 技が来た。at：技の山（当たる瞬間）までの秒。いちばん甘い所が、そこに重なるように鳴らし始める
   *   cut：しのいだ（息が途中で抜ける）
   */
  voiceCast(u, skillId, { at = 0, k = null, cut = false, over = null, gain = 1, clear = false } = {}) {
    if (!u || !skillId) return;
    const P = this.voiceParams(u, skillId, over);
    const hs = this.hs;
    const low = hs?.maxMp > 0 ? 1 - hs.mp / hs.maxMp : 0;   // 我慢が残り少ないほど、甘く強く響く
    const base = P.m === 'ult' ? 0.8 : P.m === 'hit' ? 0.2 : 0.45;
    const power = tier(k ?? clamp01(base + 0.45 * low));
    if (cut) {
      this.emit('se', { id: 'skillCut', tx: u.tx, ty: u.ty, gain: 0.9 * gain, params: { b: P.b } });
      return;
    }
    this.emit('se', { id: 'skillAura', tx: u.tx, ty: u.ty, delay: Math.max(0, at - (PEAK[P.m] ?? PEAK.charm)), gain: (GAIN[P.m] ?? 1) * gain, clear, params: { ...P, k: power } });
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
