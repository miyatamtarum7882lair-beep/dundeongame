// File: src/battle/combatDefense.js
// 防御力（2026-12-29。docs/defense.md）：戦いの中での使い方。Combat に mixin で取り込む。計算は battle/defense.js
//   我慢を削るところは、どこも defMul を掛ける。掛けないのは、次の 2 つだけ
//     ・自分から受けたもの：賭け・契約・誘いに乗ったあと・自分で払うもの
//     ・限界の絶頂ゲージと、絶頂の最中（defMul が、いつも 1 を返す）
//   経験値を吸うところ（drainHeroExp）には、掛けない
import { defenseParts, defenseTotal, defenseMul, defBreakOf } from './defense.js';
import { isSoftSkill, defBreakChance, DEF_BREAK_LINES, DEF_BREAK_MAX_LINES } from '../data/defenseSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { treeEffects } from './skillTree.js';
import { heroDefUps } from './heroUps.js';
import { pickLine } from '../core/util.js';

export const defenseMethods = {
  /** いまの防御力の内訳（ステータス画面・HUD も、これを読む） */
  heroDefenseParts() {
    return defenseParts(this.save, this.B, { buffs: this.buffs?.items, guarding: this.guarding });
  },
  heroDefense() {
    return defenseTotal(this.heroDefenseParts(), this.B);
  },

  /** 防御力が関係ないとき：限界（減るのは絶頂ゲージ）・絶頂の最中 */
  defenseOff() {
    return Boolean(this.save.currentRun.limit) || Boolean(this.climax?.isClimax?.());
  },

  /**
   * 防御力が無視される割合。soft：体に触れないもの（視線・声・香り・気持ち）
   *   技なら、触れない技か・最上位技かを、技から決める。その子のウェブの「守りをすり抜ける」も足す
   */
  defPierceOf({ soft = false, e = null, skillId = null } = {}) {
    const D = this.B.defense;
    let p = soft || isSoftSkill(skillId) ? D.softPierce : 0;
    if (SKILL_DEFS[skillId]?.ultimate) p = Math.max(p, D.ultimatePierce);
    if (e?.speciesId) for (const x of treeEffects(this.p, e.speciesId, this.B)) if (x.kind === 'defPierce') p += x.value;
    return Math.min(D.pierceMax, p);
  },

  /** 削られる我慢の倍率（我慢を削る量を丸める前に掛ける） */
  defMul(opt = {}) {
    if (this.defenseOff()) return 1;
    return defenseMul(this.heroDefense(), this.defPierceOf(opt), this.B);
  },

  /** 勇者のウェブ「勝ちの勢い」：敵を倒すと、しばらく防御力が上がる（重ならず、ターンが戻る） */
  winGuard() {
    const def = heroDefUps(this.p, this.B).win;
    if (def > 0) this.buffs.add('winGuard', this.B.defense.winTurns, { def });
  },

  // ---- 守りくずれ ----
  /** 技が当たった・拘束した：守りくずしの技なら、1 つ重ねる。その子のウェブで開いた「守りくずし」も見る */
  defBreakBySkill(e, skillId) {
    let chance = defBreakChance(skillId);
    if (e?.speciesId) for (const x of treeEffects(this.p, e.speciesId, this.B)) if (x.kind === 'defBreak' && (x.skills === 'any' || x.skills?.includes(skillId))) chance = Math.max(chance, x.chance ?? 1);
    if (!(chance > 0) || (chance < 1 && Math.random() >= chance)) return 0;
    return this.addDefBreak(1, e);
  },

  /** 守りくずれを重ねる（返り値：いまの重なり。かからなければ 0） */
  addDefBreak(n = 1, e = null) {
    const C = this.B.defense.break;
    if (this.defeated || this.defenseOff() || this.conditions.blockStatus?.('defBreak')) return 0;   // 不動の心
    const st = this.conditions.run;
    const before = defBreakOf(this.save)?.n ?? 0;
    const now = Math.min(this.defBreakMax(), before + n);
    if (now <= 0) return 0;
    st.defBreak = { n: now, turns: this.defBreakTurns() };
    if (now > before) this.defBreakFx(now, e);
    this.emit('log', 'girlNote', { text: `守りくずれ ×${now}：防御力 -${C.per * now}（${st.defBreak.turns} ターンごとに、1 つ戻る）` });
    return now;
  },
  /** 重なる上限・1 つ戻るまでのターン（勇者のウェブ「立てなおし」で縮む） */
  defBreakMax() { return this.B.defense.break.max; },
  defBreakTurns() {
    const lv = this.p.baseUpgrades?.defFirm ?? 0;
    return Math.max(2, this.B.defense.break.turns - Math.round(lv * (this.B.baseUpgradeValues.defFirm ?? 0)));
  },

  /** 1 ターンすぎた（主人公の番の終わり）：turns ごとに 1 つ戻る。拘束・絶頂のあいだは進まない */
  defBreakTick() {
    const st = this.conditions.run;
    if (!defBreakOf(this.save)) { if (st.defBreak) delete st.defBreak; return; }
    st.defBreak.turns -= 1;
    if (st.defBreak.turns > 0) return;
    st.defBreak.n -= 1;
    st.defBreak.turns = this.defBreakTurns();
    if (st.defBreak.n > 0) return;
    delete st.defBreak;
    this.emit('log', 'girlNote', { text: '守りくずれが、もとに戻った' });
  },

  defBreakFx(n, e) {
    const hero = this.exp?.hero;
    if (!hero) return;
    const hb = this.body(hero);
    this.fx({ type: 'ring', delay: 0.3, x: hb.x, y: hb.y - 12, r: 46, color: '#9fc4ff', width: 4, alpha: 0.85, life: 0.6 });
    this.fx({ type: 'burst', delay: 0.3, x: hb.x, y: hb.y - 16, shapes: ['heartLine', 'dot'], colors: ['#9fc4ff', '#dfeaff', '#ffc6e2'], count: 8 + 3 * n, speed: [40, 120], size: [3, 6], life: 0.8, gravity: 90 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 92, text: `守りくずれ ×${n}（防御力 -${this.B.defense.break.per * n}）`, color: '#9fc4ff', size: 20, life: 1.6, rise: 10 });
    this.emit('se', { id: 'statusAfflict', delay: 0.3, gain: 0.7, params: { id: 'weakExposed' } });
    if (e && Math.random() < (n >= this.defBreakMax() ? 0.6 : 0.3)) {
      this.later(0.7, () => { if (this.exp.units.includes(e) && !this.defeated) this.speak(e, pickLine(n >= this.defBreakMax() ? DEF_BREAK_MAX_LINES : DEF_BREAK_LINES)); });
    }
  },

  // ---- 敵の選び方 ----
  /** 守りが固いほど、守りくずしの技・触れない技を選びやすい（はじめの防御力のままなら、何も変わらない） */
  defenseWeights(e, actions) {
    const D = this.B.defense;
    const A = D.ai;
    const over = this.heroDefense() - D.base - A.aboveAt;
    if (over < 0 || this.defenseOff()) return;
    const k = Math.min(A.max, 1 + A.per * (1 + Math.floor(over / A.step)));
    const full = (defBreakOf(this.save)?.n ?? 0) >= this.defBreakMax();
    for (const a of actions) if (a.skillId && ((!full && defBreakChance(a.skillId) > 0) || isSoftSkill(a.skillId))) a.weight *= k;
  }
};
