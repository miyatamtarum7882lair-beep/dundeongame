// File: src/battle/combatSynergy.js
// Combat のメソッド群：敵どうしの相乗効果（data/enemySynergies.js）。数値は balance.js の synergy。
//   固有の組み合わせ技を持つ二人が synergy.range マス以内にいると、そばにいるだけで効く（組み合わせ技とは別）
//   階の始めに、ときどき組み合わせの相方が一緒に出てくる（synergyInvite）
import { chebyshev } from '../dungeon/gridMath.js';
import { healShare } from './enemyStats.js';
import { uniqueComboOf } from '../data/comboSkills.js';
import { combosWith } from '../data/girlCombos.js';
import { comboFormsIn } from '../data/comboHome.js';
import { SYNERGY_OF, SYNERGY_KINDS } from '../data/enemySynergies.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { syncToughHp } from './combatElite.js';
import { SISTERS } from '../data/lineages.js';
import { pickLine, shuffle } from '../core/util.js';
import { isCopy } from './unitQuery.js';

const pairId = (a, b) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);

export const enemySynergyMethods = {
  synergyOk(u) {
    return Boolean(u && u.kind === 'enemy' && u.hp > 0 && !isCopy(u) && this.exp.units.includes(u));
  },

  /** いま効いている二人組：[{ a, b, combo, kinds }] */
  synergyLinks() {
    const R = this.B.synergy.range;
    const list = this.exp.units.filter((u) => this.synergyOk(u));
    const out = [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        if (a.speciesId === b.speciesId || chebyshev(a.tx, a.ty, b.tx, b.ty) > R) continue;
        const combo = uniqueComboOf(a.speciesId, b.speciesId);
        const kinds = combo ? SYNERGY_OF[combo.id] : null;
        if (kinds?.length) out.push({ a, b, combo, kinds });
      }
    }
    return out;
  },

  /** その子に効いている相乗効果：kind → 相方の一覧 */
  synergyOf(e) {
    const out = new Map();
    if (!this.synergyOk(e)) return out;
    for (const l of this.synergyLinks()) {
      if (l.a !== e && l.b !== e) continue;
      const p = l.a === e ? l.b : l.a;
      for (const k of l.kinds) {
        if (!out.has(k)) out.set(k, []);
        out.get(k).push(p);
      }
    }
    return out;
  },

  // ---------- 技の威力・受けるダメージ・触れやすさ ----------
  synergyPowerMul(e, def, flags = {}) {
    const S = this.B.synergy;
    let mul = e?.synAvenge ? S.avengeMul : 1;
    const syn = this.synergyOf(e);
    if (syn.has('power')) mul *= S.powerMul;
    // pincer（挟み撃ち）は、行動予告の挟み撃ち（combatIntents.pincerMates）で、相方とよく狙う（2026-12-01 にまとめた）
    return mul;
  },

  synergyGuardMul(u) {
    return this.synergyOf(u).has('guard') ? this.B.synergy.guardMul : 1;
  },

  synergyTouchAdd(e) {
    return this.synergyOf(e).has('soft') ? this.B.synergy.softTouch : 0;
  },

  /** 技が当たったあと：癖の上塗り・味比べ */
  synergyAfterHit(pl) {
    const { e, def, flags = {} } = pl;
    if (!e || !def || (flags.resisted && def.resist === 'guard')) return;
    const S = this.B.synergy;
    const syn = this.synergyOf(e);
    for (const p of syn.get('soak') ?? []) {
      const cond = SKILL_DEFS[ENEMIES_BY_ID[p.speciesId]?.normalSkill]?.cond;
      if (cond) this.handleEvents(this.conditions.gain(cond.id, S.soakGain, { floorKey: this.floorKey() }), p, null);
    }
    if (syn.has('taste')) this.addDensity?.(S.tasteDensity);
  },

  // ---------- 敵の番・ターンの終わり ----------
  /** exploration.actEnemy から：追い込み（離れていても、1 歩よけいに詰める） */
  synergyAct(e) {
    const hero = this.exp.hero;
    if (!this.synergyOf(e).has('hunt')) return;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) >= 2 && (e.lured || this.exp.map.isVisible?.(e.tx, e.ty))) this.exp.stepToward(e);
  },

  synergyTurn() {
    const S = this.B.synergy;
    const hero = this.exp.hero;
    const busy = Boolean(this.bound || this.solo || this.defeated);
    const turn = this.exp.turnCount;
    const st = this.exp.synergy ?? (this.exp.synergy = { active: new Set(), revived: new Set() });
    const links = this.synergyLinks();
    const now = new Set();
    for (const l of links) {
      const key = pairId(l.a, l.b);
      now.add(key);
      const seen = this.exp.map.isVisible?.(l.a.tx, l.a.ty) || this.exp.map.isVisible?.(l.b.tx, l.b.ty);
      // 効き始め：二人のあいだに、ハートをつなぐ
      if (!st.active.has(key) && seen) {
        const pa = this.body(l.a);
        const pb = this.body(l.b);
        const color = SYNERGY_KINDS[l.kinds[0]]?.color ?? '#ff7ac0';
        this.fx({ type: 'flow', from: { x: pa.x, y: pa.y - 30 }, to: { x: pb.x, y: pb.y - 30 }, shapes: ['heart', 'heartLine'], colors: [color, '#ffffff'], count: 10, life: 0.5, spanSec: 0.3, arc: 40, size: [4, 8], glow: true });
        this.fx({ type: 'callout', x: (pa.x + pb.x) / 2, y: Math.min(this.head(l.a).y, this.head(l.b).y) - 40, text: `相乗効果「${l.kinds.map((k) => SYNERGY_KINDS[k].label).join('・')}」`, color, size: 18, life: 1.8 });
        this.emit('se', { id: 'formationOn', tx: l.a.tx, ty: l.a.ty, gain: 0.6 });   // 2026-12-11：SE（前は無音）
        this.emit('log', 'note', { text: `${l.a.name}と${l.b.name}の相乗効果「${l.kinds.map((k) => SYNERGY_KINDS[k].label).join('・')}」（${l.kinds.map((k) => SYNERGY_KINDS[k].desc).join('／')}）` });
      }
      if (busy) continue;
      if (l.kinds.includes('mend')) {
        for (const u of [l.a, l.b]) {
          if (u.hp >= u.maxHp) continue;
          const heal = Math.max(1, Math.round(u.maxHp * S.mendRate * healShare(u, this.B)));
          u.hp = Math.min(u.maxHp, u.hp + heal);
          if (this.exp.map.isVisible?.(u.tx, u.ty)) this.fx({ type: 'damage', x: this.body(u).x, y: this.head(u).y, text: `+${heal}`, style: 'heal' });
        }
      }
      if (l.kinds.includes('gaze') && this.exp.map.isVisible?.(l.a.tx, l.a.ty) && this.exp.map.isVisible?.(l.b.tx, l.b.ty)
        && chebyshev(l.a.tx, l.a.ty, hero.tx, hero.ty) <= S.gazeRange && chebyshev(l.b.tx, l.b.ty, hero.tx, hero.ty) <= S.gazeRange) {
        this.handleEvents(this.conditions.addStatus('feinted', 1), l.a, null);
      }
      if (l.kinds.includes('breath') && chebyshev(l.a.tx, l.a.ty, hero.tx, hero.ty) <= S.breathRange && chebyshev(l.b.tx, l.b.ty, hero.tx, hero.ty) <= S.breathRange) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '右から、左から……ふぅっ♡', color: SYNERGY_KINDS.breath.color, size: 18 });
        this.emit('se', { id: 'breath', gain: 0.6 });   // 2026-12-11：SE（前は無音）
        this.gimmickDrain(l.a, S.breathMp, null, '二人の吐息', { soft: true });
      }
    }
    st.active = now;
    for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0) syncToughHp(this, u);   // 硬さ（守り・かばいあいなど）は、HP で
    // 支えあい：倒れた相方を起こす
    for (const u of [...this.exp.units]) {
      const rv = u.synRevive;
      if (!rv || !this.synergyOk(u) || turn < rv.turn) continue;
      u.synRevive = null;
      if (busy) continue;
      const spot = this.exp.freeNear(u.tx, u.ty);
      if (spot.x === u.tx && spot.y === u.ty) continue;
      this.exp.noTwin = true;
      let r = null;
      try {
        r = this.exp.spawnEnemy(rv.speciesId, spot.x, spot.y, rv.level);
      } finally {
        this.exp.noTwin = false;
      }
      if (!r) continue;
      r.enter = { how: 'wake' };   // 手を引かれて、起き上がる
      r.hp = Math.max(1, Math.round(r.maxHp * S.reviveHp));
      r.lured = true;
      r.synRevived = true;
      const p = this.body(r);
      this.fx({ type: 'burst', x: p.x, y: p.y - 30, shapes: ['heart', 'star'], colors: [SYNERGY_KINDS.revive.color, '#ffffff'], count: 16, speed: [60, 180], size: [5, 9], life: 0.8, glow: true });
      this.emit('se', { id: 'sparkleFall', tx: r.tx, ty: r.ty, gain: 0.7 });   // 2026-12-11：SE（前は無音）
      this.speak(u, pickLine(['ほら、起きて。……まだ、いっしょに遊ぶんでしょ？', '寝てる場合じゃないよ？ ほら、この人まだ残ってる', 'おはよ♡ ……ふたりで、続きしよっか', 'ひとりだけ先に休むなんて、ずるいよ', '起きた？ じゃあ、もう一回ふたりがかりで、ね']));
      this.emit('log', 'note', { text: `${u.name}が、${r.name}を起こした（支えあい）` });
    }
  },

  /** 敵が倒れた（gimmickOnKill から）：仇討ち・支えあい */
  synergyOnKill(enemy) {
    const S = this.B.synergy;
    if (isCopy(enemy) || enemy.synRevived) return;   // 分身を倒しても、仇討ち・支えあいは起きない（起こされるのは、本物の子なので）
    const st = this.exp.synergy ?? (this.exp.synergy = { active: new Set(), revived: new Set() });
    for (const p of this.exp.units) {
      if (!this.synergyOk(p) || p === enemy || p.speciesId === enemy.speciesId || chebyshev(p.tx, p.ty, enemy.tx, enemy.ty) > S.range) continue;
      const combo = uniqueComboOf(enemy.speciesId, p.speciesId);
      const kinds = combo ? SYNERGY_OF[combo.id] ?? [] : [];
      if (kinds.includes('avenge') && !p.synAvenge) {
        p.synAvenge = true;
        p.lured = true;
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * S.avengeHeal));
        this.later(0.5, () => this.speak(p, pickLine([`${enemy.name}を……！ ぜったい、許さない`, `よくも${enemy.name}を……そのぶん、ぜんぶ返してもらうから`, `${enemy.name}のかわりに、わたしが搾りとってあげる`, `……もう、手加減しないよ。${enemy.name}のぶんまで`])));
        this.emit('log', 'note', { text: `${p.name}の仇討ち！（回復して、技がずっと強くなった）` });
      }
      if (kinds.includes('revive') && !st.revived.has(combo.id) && !p.synRevive) {
        st.revived.add(combo.id);
        p.synRevive = { turn: this.exp.turnCount + S.reviveTurns, speciesId: enemy.speciesId, level: enemy.level };
        this.later(0.5, () => this.speak(p, pickLine([`${enemy.name}……すぐ、起こしてあげるからね`, `だいじょうぶ、${enemy.name}。少し待っててね`, `${enemy.name}が起きるまで、わたしが相手してあげる`, `ちょっとだけ待ってて……${enemy.name}、また遊べるから`])));
        this.emit('log', 'note', { text: `${p.name}がそばにいる……${S.reviveTurns} ターンで、${enemy.name}が起こされる（支えあい）` });
      }
    }
  },

  // ---------- 階の始め ----------
  /** 組み合わせの相方が、一緒に出てくる（階の敵が出そろったあと） */
  /**
   * 階の始め（2026-11-28 作り直し）：女の子の組（data/girlCombos.js）の子が湧いていれば、相方を連れてくる。
   *   2026-12-10 改革：そのステージでそろう組だけ（data/comboHome.js。よそのステージの子は、ゲストでなければ連れてこない）
   *   2 人組は組の invite（0.35）、3 人組は残りの二人をまとめて invite（0.2）の確率。1 つの階で girlCombo.invite.maxPerFloor 組まで
   */
  synergyInvite() {
    if (this.exp.arena) return 0;
    this.exp.synergy = { active: new Set(), revived: new Set() };
    const G = this.B.girlCombo?.invite ?? { maxPerFloor: 1 };
    const enemies = shuffle(this.exp.units.filter((u) => this.synergyOk(u)), Math.random);
    const strongCap = this.exp.strongCfg?.().maxPerFloor ?? 1;
    // 淫魔城：その地図の顔ぶれの子だけ（battle/castleCall.js）。「◯◯だけ」の特別な階も、その子たちだけ
    const cast = this.exp.castWeights;
    const ok = (m) => ENEMIES_BY_ID[m] && !ENEMIES_BY_ID[m].npcOnly && !ENEMIES_BY_ID[m].pair && !ENEMIES_BY_ID[m].twin && !ENEMIES_BY_ID[m].boss && (!cast || (cast[m] ?? 0) > 0);
    let groups = 0;
    let n = 0;
    // 姉妹（ささやきの双子など）：片方が湧いていれば、もう片方も、ほとんど必ず一緒に（組の数には入らない）
    for (const [a, b] of SISTERS) {
      const units = () => this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0);
      for (const [have, want] of [[a, b], [b, a]]) {
        const e = units().find((u) => u.speciesId === have && u.decoyOf == null);
        if (!e || units().some((u) => u.speciesId === want) || !ENEMIES_BY_ID[want] || Math.random() >= (G.sisterChance ?? 0.9)) continue;
        const spot = this.exp.freeNear(e.tx, e.ty);
        if (spot.x === e.tx && spot.y === e.ty) continue;
        this.exp.noTwin = true;
        let c = null;
        try {
          c = this.exp.spawnEnemy(want, spot.x, spot.y);
        } finally {
          this.exp.noTwin = false;
        }
        if (!c) continue;
        c.lured = e.lured;
        c.companionOf = e.id;
        c.sisterOf = e.id;
        n += 1;
      }
    }
    const tried = new Set();
    for (const e of enemies) {
      if (groups >= G.maxPerFloor) break;
      // 2026-12-05：そのステージのゲストとの組（data/stageGuests.js）を先に試す
      const stageId = this.save.currentRun?.stageId;
      for (const E of [...combosWith(e.speciesId)].sort((x, y) => (y.guest === stageId) - (x.guest === stageId))) {
        if (groups >= G.maxPerFloor || tried.has(E.id) || (!this.save.sandboxBackup && !comboFormsIn(E, stageId))) continue;
        tried.add(E.id);
        const here = new Set(this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0).map((u) => u.speciesId));
        const need = E.members.filter((m) => m !== e.speciesId && !here.has(m));
        const add = (this.comboBond?.(E.id) ?? 0) >= 2 ? this.B.girlCombo?.bond?.inviteAdd ?? 0 : 0;   // 組の絆 2 段：連れてきやすい
        const base = E.invite ?? (E.members.length >= 3 ? G.trioChance ?? 0.2 : G.pairChance ?? 0.35);   // 2026-11-30：上げた（相方がいないことが多かった）
        if (!need.length || !need.every(ok) || Math.random() >= base + add) continue;
        const strongNow = this.exp.units.filter((u) => u.kind === 'enemy' && u.decoyOf == null && ENEMIES_BY_ID[u.speciesId]?.strong).length;
        if (need.filter((m) => ENEMIES_BY_ID[m].strong).length + strongNow > strongCap) continue;
        let made = 0;
        for (const sp of need) {
          const spot = this.exp.freeNear(e.tx, e.ty);
          if (spot.x === e.tx && spot.y === e.ty) break;
          this.exp.noTwin = true;
          let c = null;
          try {
            c = this.exp.spawnEnemy(sp, spot.x, spot.y);
          } finally {
            this.exp.noTwin = false;
          }
          if (!c) continue;
          c.lured = e.lured;
          c.companionOf = e.id;
          c.comboInvited = E.id;
          made += 1;
          n += 1;
        }
        if (made) {
          groups += 1;
          this.emit('log', 'girlNote', { text: `${e.name}が、組の相方を連れてきた……「${E.name}」に気をつけて` });
        }
      }
    }
    return n;
  }
};
