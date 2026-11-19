// File: src/battle/combatDebuffGlow.js
// Combat のメソッド群：永続デバフ「◯◯に弱い」が「いま効いている」かどうか（右上の欄で光らせる）。
//   activeDebuffIds()   いま効いている永続デバフの ID（欄の id と同じ：weak:<弱さのID>）。ずっと光る
//   fireDebuff(id)      その瞬間に効いた（吸われた瞬間など）。'debuffFire' を出す → 欄のアイコンが一瞬強く光る
//   fireDrainDebuffs(e) 敵に吸われた瞬間：その子の部位の弱さが光る
import { charmAttrsOf } from '../data/charmAttrs.js';
import { weakPct } from './weakness.js';

export const debuffGlowMethods = {
  activeDebuffIds() {
    const out = new Set();
    const p = this.p;
    if (!p) return out;
    const has = (id) => weakPct(p, id) > 0;
    // 部位：その部位の子に拘束されている間
    for (const b of this.bound?.binders ?? []) if (b.attr && has(b.attr)) out.add(`weak:${b.attr}`);
    if (this.bound?.edge?.phase === 'edge' && has('edge')) out.add('weak:edge');
    if ((this.bound?.binders?.length ?? 0) >= 2 && has('crowd')) out.add('weak:crowd');
    if (this.climax?.isAfterglow?.() && has('afterglow')) out.add('weak:afterglow');
    if ((this.gaze?.target || this.solo?.kind === 'gaze') && has('gaze')) out.add('weak:gaze');
    if (this.solo && has('finisher')) out.add('weak:finisher');
    if ((this.bound?.giveUp || this.bound?.pressing) && has('tempt')) out.add('weak:tempt');
    return out;
  },

  fireDebuff(id) {
    this.emit('debuffFire', { id });
  },

  fireDrainDebuffs(enemy) {
    if (!enemy?.speciesId || !this.p) return;
    for (const a of charmAttrsOf(enemy.speciesId)) if (weakPct(this.p, a) > 0) this.fireDebuff(`weak:${a}`);
  }
};
