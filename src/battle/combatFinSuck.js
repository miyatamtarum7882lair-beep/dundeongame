// File: src/battle/combatFinSuck.js
// Combat のメソッド群：必殺ゲージに吸いつく（2026-12-16。数値は balance の finSuck・言葉は data/finSuckLines.js）。
//   口の子（attr が mouth）が、となりにいて、主人公の必殺ゲージが minGauge 以上溜まっていると、ときどき襲うかわりに、くちびるで吸いつく。
//     ・吸いついた番から、その子の番ごとに 1 回吸う（いまのゲージの rate・最低 minDrain ターン分）。turns 回吸ったら、ちゅぽんっと離れる
//     ・吸った力は、その子のもの（girlBoost ×boostPer）。主人公の経験値の濃さも、吸われるたびに上がる（densityPer × 吸った量）
//     ・となりから離れれば、外れる（何も起きない）。吸われているのに同じマスにとどまったら、自分から吸わせた（堕ち度。fallSting stayFall）
//   見た目は、左上の必殺ゲージ（ui/finGauge.js）の右のはしに、くちびるが吸いついて、中の光を吸い上げる。音は statVacuum（ちゅうちゅう）
//   吸いつくのは、同時にひとりだけ。拘束中・一枚絵の最中・絶頂のあいだはしない。階をまたがない
import { chebyshev } from '../dungeon/gridMath.js';
import { FIN_SUCK_LATCH_LINES, FIN_SUCK_LINES, FIN_SUCK_STAY_LINES, FIN_SUCK_END_LINES, FIN_SUCK_ESCAPE_LINES } from '../data/finSuckLines.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const S = (c) => c.B.finSuck ?? {};

export const finSuckMethods = {
  /** その子が、必殺ゲージに吸いつく子か（口の子） */
  finSucker(e) {
    return Boolean(e && e.kind === 'enemy' && this.attrOf?.(e.speciesId, null) === 'mouth');
  },

  /** いま吸いついている子 */
  finSuckBy() {
    const s = this.finSuckState;
    if (!s) return null;
    return this.exp?.units?.find((u) => u.id === s.by && u.hp > 0) ?? null;
  },

  finSuckBlocked() {
    return Boolean(this.bound || this.solo || this.defeated || this.choice || this.encore || this.climax?.isClimax?.() || this.exp?.arena || this.exp?.base);
  },

  // ================= 敵の番（exploration.actEnemy から）。吸いついた・吸ったら true =================
  finSuckAct(e, boundPhase = false) {
    if (boundPhase || !this.finSucker(e) || e.hp <= 0) return false;
    const C = S(this);
    if (!C.enabled && C.enabled !== undefined) return false;
    if (!this.finCfg?.().enabled) return false;
    const hero = this.exp?.hero;
    if (!hero) return false;
    const st = this.finSuckState;
    if (st && st.by === e.id) {
      if (this.finSuckBlocked()) { this.finSuckEnd(false); return false; }
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) { this.finSuckEnd(true); return false; }   // 離れた：外れる（その子は、ふつうに動く）
      this.finSuckPulse(e);
      return true;
    }
    if (st || this.finSuckBlocked()) return false;
    if (e.greeter && !e.greeterFree) return false;
    if (e.intent?.skillId) return false;
    const turn = this.exp?.turnCount ?? 0;
    if ((e.finSuckAt ?? -Infinity) + (C.cooldown ?? 9) > turn) return false;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    if (this.finGauge() < (C.minGauge ?? 20)) return false;
    if (Math.random() >= (C.chance ?? 0.2)) return false;
    this.finSuckLatch(e);
    return true;
  },

  /** 吸いつく（最初のひと吸いも） */
  finSuckLatch(e) {
    const hero = this.exp.hero;
    const color = this.theme(e)?.main ?? '#ff6fb5';
    e.finSuckAt = this.exp?.turnCount ?? 0;
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    this.finSuckState = { by: e.id, name: e.name, color, left: S(this).turns ?? 3, total: 0, at: { x: hero.tx, y: hero.ty } };
    this.emit('anim', { unit: e, tag: 'attack' });
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: '必殺ゲージに、ちゅっ♡', color, size: 21, life: 1.5, wobble: 0.04 });
    this.speak?.(e, pick(FIN_SUCK_LATCH_LINES));
    this.emit('se', { id: 'bindSuck', gain: 1.0 });
    this.emit('log', 'girlNote', { text: `${e.name}が、必殺ゲージに吸いついた……（溜めた力を吸われる。となりから離れれば、外れる）` });
    this.emit('finSuck', { phase: 'latch', color, name: e.name, by: e.id });
    this.finSuckPulse(e, true);
  },

  /** ひと吸い */
  finSuckPulse(e, first = false) {
    const C = S(this);
    const st = this.finSuckState;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const g0 = this.finGauge();
    const take = Math.min(g0, Math.max(C.minDrain ?? 10, Math.round(g0 * (C.rate ?? 0.25))));
    run.finGauge = g0 - take;
    st.total += take;
    st.left -= 1;
    if (take > 0) {
      e.girlBoost = (e.girlBoost ?? 1) * (1 + (C.boostPer ?? 0.04) * (take / 10));
      if ((C.densityPer ?? 0) > 0) this.addDensity?.(take * C.densityPer, { noMpCut: true });
    }
    // 吸われているのに、同じマスにとどまった：自分から吸わせた（最初のひと吸いは、まだ選んでいない）
    const stayed = !first && st.at && st.at.x === hero.tx && st.at.y === hero.ty;
    st.at = { x: hero.tx, y: hero.ty };
    if (stayed) {
      this.fallSting?.(C.stayFall ?? 0.15, 'choice');
      if (Math.random() < 0.5) this.speak?.(e, pick(FIN_SUCK_STAY_LINES));
    } else if (!first && Math.random() < 0.6) this.speak?.(e, pick(FIN_SUCK_LINES));
    const hb = this.body(hero);
    this.fx({ type: 'onoma', text: pick(['ちゅうう♡', 'ずぞぞっ♡', 'ちゅるるっ♡', 'んく、んく♡']), x: hb.x + 46, y: this.head(hero).y - 18, size: 22 });
    this.emit('se', { id: 'statVacuum', gain: 0.95 });
    this.emit('finSuck', { phase: 'pulse', take, gauge: run.finGauge, need: this.finNeed(), color: st.color, by: e.id });
    this.emit('log', 'girlNote', { text: `${e.name}に、必殺ゲージを吸われた（−${take}・のこり ${run.finGauge}／${this.finNeed()}）` });
    this.emit('persist');
    if (st.left <= 0 || run.finGauge <= 0) this.finSuckEnd(false, true);
  },

  /** 離れる。escaped：主人公が離れて外れた／done：吸いきった */
  finSuckEnd(escaped = false, done = false) {
    const st = this.finSuckState;
    if (!st) return;
    this.finSuckState = null;
    const e = this.exp?.units?.find((u) => u.id === st.by);
    if (e && e.hp > 0) {
      if (escaped) this.speak?.(e, pick(FIN_SUCK_ESCAPE_LINES));
      else if (done) this.speak?.(e, pick(FIN_SUCK_END_LINES));
    }
    if (done) {
      this.emit('se', { id: 'statVacuumGulp', gain: 1.0 });
      this.emit('log', 'girlNote', { text: `${st.name}が、ちゅぽんっと離れた……（必殺ゲージを ぜんぶで −${st.total}。吸った力は、あの子のものに）` });
    } else if (escaped) {
      this.emit('se', { id: 'vacuumKiss', gain: 0.7 });
      this.emit('log', 'girlNote', { text: `${st.name}のくちびるが、必殺ゲージから外れた` });
    }
    this.emit('finSuck', { phase: 'end', escaped, done, total: st.total, color: st.color, by: st.by });
  },

  /** 階をまたがない */
  finSuckFloorStart() {
    if (this.finSuckState) this.finSuckEnd(false);
  }
};
