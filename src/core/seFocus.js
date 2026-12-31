// File: src/core/seFocus.js
// 音の主役（2026-12-31）：主役の音が鳴っているあいだ、ほかの音がよける。AudioEngine（core/audio.js）へ取り込む
//   なぜ：音を足して厚くすると、混ざって何も聞こえない。主役を決めて、そのあいだだけ、まわりを下げる
//   どの音が主役か・小さな音かは data/seFocus.js、下げる量・戻る速さは balance/audio.js の focus（enabled: false で、前の鳴り方）
import { SE_LEAD, seRank } from '../data/seFocus.js';

const db = (v) => 10 ** (v / 20);

export const seFocusMethods = {
  focusConf() {
    const F = this.B.audio.focus;
    return F?.enabled ? F : null;
  },

  /** 主役が鳴っているあいだの、その音の大きさ（1 ならそのまま） */
  focusDuck(rank, strength) {
    const F = this.focusConf();
    if (!F || (rank !== 1 && rank !== 2)) return 1;
    return db((rank === 1 ? F.smallDb : F.midDb)[Math.max(0, Math.min(3, strength))]);
  },

  /**
   * 鳴らしてよいか：主役が鳴っているあいだの小さな音は、同時に smallMax まで（こえた分は、どうせ聞こえないので鳴らさない）
   * @returns {boolean} 鳴らさないなら true
   */
  focusSkips(id, now) {
    const F = this.focusConf();
    if (!F || seRank(id) !== 1 || !(now < (this.focusUntil ?? 0))) return false;
    const max = F.smallMax[this.focusPower ?? 0];
    return this.voices.filter((v) => v.rank === 1 && v.endAt > now + 0.05).length >= max;
  },

  /**
   * 音を鳴らしはじめたとき：主役なら、いま鳴っているほかの音を下げる。主役でなければ、主役が鳴り終わるまで下がっておく
   * @param {object} voice @param {string} id @param {number} now @param {number} level もとの大きさ @param {{ focus?: number, hold?: number }} o
   */
  focusVoice(voice, id, now, level, { focus = null, hold = null } = {}) {
    voice.rank = seRank(id);
    voice.level = level;
    const F = this.focusConf();
    if (!F) return;
    if (voice.rank !== 3) {
      if (voice.rank > 0 && now < (this.focusUntil ?? 0)) this.focusDip(voice, now, this.focusUntil, true);
      return;
    }
    const strength = Math.max(0, Math.min(3, Math.round(focus ?? SE_LEAD[id] ?? 1)));
    const until = now + Math.min(F.holdMax, hold ?? (voice.endAt - now) * F.holdPart);
    const going = now < (this.focusUntil ?? 0);
    this.focusPower = going ? Math.max(this.focusPower ?? 0, strength) : strength;
    this.focusUntil = going ? Math.max(this.focusUntil, until) : until;
    if (this.focusDuck(1, this.focusPower) >= 1) return;
    for (const v of this.voices) if (v !== voice && (v.rank === 1 || v.rank === 2) && v.endAt > now + 0.03) this.focusDip(v, now, this.focusUntil);
  },

  /** 下げて、主役が終わったら、すっと戻す。atOnce：これから鳴る音（はじめから小さく） */
  focusDip(v, now, until, atOnce = false) {
    const F = this.focusConf(), g = v.voiceGain?.gain;
    if (!g?.setTargetAtTime) return;
    const to = v.level * this.focusDuck(v.rank, this.focusPower ?? 0);
    g.cancelScheduledValues(now);
    if (atOnce) g.setValueAtTime(to, now); else g.setTargetAtTime(to, now, F.attack);
    g.setTargetAtTime(v.level, until, F.recover);
  }
};
