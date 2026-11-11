// File: src/battle/combatDebuffGlow.js
// Combat のメソッド群：永続デバフが「いま効いている」かどうか（右上の欄で光らせる）。
//   activeDebuffIds()   いま効いている永続デバフの ID（欄の id と同じ。cond:<id> / edge / rubGaze など）。ずっと光る
//   fireDebuff(id)      その瞬間に効いた（吸われた瞬間など）。'debuffFire' を出す → 欄のアイコンが一瞬強く光る
//   fireDrainDebuffs(e) 敵に吸われた瞬間：その子の蓄積デバフの永続段階が光る
import { CONDITIONS } from '../data/conditioning.js';

export const debuffGlowMethods = {
  activeDebuffIds() {
    const out = new Set();
    const p = this.p;
    if (!p) return out;
    const C = this.B.conditioning;
    // 蓄積デバフの永続段階：発症している（状態がついている・ゲージが発症域）、最終段階でその子が見えている
    for (const [id, st] of Object.entries(p.conditioning ?? {})) {
      const def = CONDITIONS[id];
      if (!def || !(st?.stage > 0)) continue;
      const onset = this.conditions.value(id) >= C.onsetAt || this.conditions.has(def.onsetStatus);
      const seen = st.stage >= 5 && this.exp.units.some((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === def.source
        && (this.exp.map?.isVisible?.(u.tx, u.ty) ?? true));
      if (onset || seen) out.add(`cond:${id}`);
    }
    // 焦らさせ癖：焦らされている間
    if ((p.debuffs.edgeHabit?.stage ?? 0) > 0 && this.bound?.edge?.phase === 'edge') out.add('edge');
    // レベル漏れ癖：経験値を吸われうる間（拘束中・絶頂中）
    if ((p.debuffs.levelLeakHabit?.stage ?? 0) > 0 && (this.climax?.isClimax?.() || this.bound?.climaxed)) out.add('levelLeak');
    return out;
  },

  fireDebuff(id) {
    this.emit('debuffFire', { id });
  },

  fireDrainDebuffs(enemy) {
    if (!enemy?.speciesId || !this.p) return;
    for (const [id, st] of Object.entries(this.p.conditioning ?? {})) {
      if (st?.stage > 0 && CONDITIONS[id]?.source === enemy.speciesId) this.fireDebuff(`cond:${id}`);
    }
    // 拘束されていれば、焦らさせ癖も（焦らしの間）
    if (this.bound?.edge?.phase === 'edge' && (this.p.debuffs.edgeHabit?.stage ?? 0) > 0) this.fireDebuff('edge');
  }
};
