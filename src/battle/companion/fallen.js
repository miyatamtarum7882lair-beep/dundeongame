// File: src/battle/companion/fallen.js
// 堕ちた仲間：敵として出る階・番・倒した
import { CB } from './common.js';
import { COMPANION_IDS, FALLEN_OF, COMPANIONS } from '../../data/companions.js';
import { bfsDistances, chebyshev } from '../../dungeon/gridMath.js';
import { fallenWebHas } from '../../data/fallenWebs.js';
import { pickSafe } from '../../core/util.js';
import { ENEMY_DIALOGUE } from '../../data/enemyDialogue.js';

export const companionFallenMethods = {
  // ================= 2026-12-04：堕ちた仲間（さらわれて戻らなかった子が、あとの冒険に出てくる） =================
  /** 階の始まり：堕ちた子が、この階にいるか（1 回の冒険で perRun 回まで） */
  companionFallenFloor() {
    const F = CB(this).fallen ?? {};
    const ex = this.exp;
    const run = this.save.currentRun;
    const floor = run.floor ?? 1;
    const out = [];
    if (floor < (F.minFloor ?? 2) || !ex.hero) return out;
    for (const id of COMPANION_IDS) {
      const pc = this.p.companions?.[id];
      if (!pc?.fallen || !pc.lost) continue;
      run.fallenSeen ??= {};
      if ((run.fallenSeen[id] ?? 0) >= (F.perRun ?? 1) || Math.random() >= (F.floorChance ?? 0.3)) continue;
      const map = ex.map;
      const hero = ex.hero;
      const dist = bfsDistances(map.w, map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
      const near = fallenWebHas(pc, FALLEN_OF[id], 'nearSpawn', this.B);   // 思い出の場所（2026-12-05）：主人公のすぐ近く
      const [lo, hi] = near ? (F.nearDist ?? [3, 6]) : [F.minDist ?? 8, F.maxDist ?? 20];
      const cands = [];
      for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
        const d = dist[y * map.w + x];
        if (d >= lo && d <= hi && ex.walk(x, y) && !ex.unitAt(x, y)) cands.push({ x, y });
      }
      const spot = pickSafe(cands);
      const lv = Math.max(0, ...ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.boss).map((u) => u.level ?? 0));   // その階の子と同じくらいの強さ（いなければ、ふつうの決め方）
      const e = spot ? ex.spawnEnemy(FALLEN_OF[id], spot.x, spot.y, lv > 0 ? Math.round(lv * (F.levelMul ?? 1.15)) : null) : null;
      if (!e) continue;
      run.fallenSeen[id] = (run.fallenSeen[id] ?? 0) + 1;
      e.fallenCompanion = id;
      e.lured = true;   // 勇者の居場所は、知っている
      e.maxHp = Math.round(e.maxHp * (F.hpMul ?? 1.3));
      e.hp = e.maxHp;
      this.fallenWebApply?.(e);   // 献上で育ったウェブ（2026-12-05。combatFallenTribute.js）
      if (!this.fallenMistress?.(e)) this.fallenSummonMistress?.(e, { quiet: true });   // 献上を受ける主のサキュバス
      this.fallenRiteSetup?.(e);   // 献上の儀式を見せつける（2026-12-05。combatCompanionEvents.js）
      out.push(e);
      const C = COMPANIONS[id];
      this.later(0.8, () => {
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 140, text: '……聞き覚えのある声が、する', color: C.ring, size: 22, life: 2.6, wobble: 0.04 });
        this.emit('se', { id: 'mimicCall', tx: e.tx, ty: e.ty, gain: 0.8 });
      });
      this.emit('log', 'girlNote', { text: `この階のどこかに、${C.name}の気配がする……（夢の奥で堕ちた${C.name}が、女の子として出てくる。倒しても、また会いに来る）` });
    }
    return out;
  },

  /** リアルタイム（companionTick から）：見つけた・責めながら昔を思い出す・いまの仲間を誘う */
  companionFallenTick(dt) {
    const F = CB(this).fallen ?? {};
    const ex = this.exp;
    const hero = ex?.hero;
    if (!hero || !(dt > 0)) return;
    for (const e of ex.units) {
      if (!e.fallenCompanion || e.hp <= 0) continue;
      const D = ENEMY_DIALOGUE[e.speciesId]?.sys ?? {};
      const id = e.fallenCompanion;
      const C = COMPANIONS[id];
      const vis = ex.map.isVisible(e.tx, e.ty);
      const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
      if (this.fallenRiteTick?.(e, vis, d)) continue;   // 献上の儀式（2026-12-05）
      if (!e.fallenMet) {
        if (!vis || d > (F.meetRange ?? 7)) continue;
        e.fallenMet = true;
        e.fallenT = F.rememberFirstSec ?? 4;
        const pc = this.p.companions?.[id];
        if (pc) pc.fallenMet = (pc.fallenMet ?? 0) + 1;
        const eb = this.body(e);
        this.speak(e, pickSafe(D.meet));
        this.fx({ type: 'callout', delay: 0.3, x: eb.x, y: this.head(e).y - 90, text: `${C.name}……？`, color: C.ring, size: 24, life: 2.4, wobble: 0.05 });
        this.fx({ type: 'swirl', x: eb.x, y: eb.y - 30, shapes: ['heart'], colors: ['#ff4fa3', C.ring, '#2a0d24'], count: 16, r0: 70, r1: 8, turns: 1.2, life: 1.0, size: [4, 8] });
        this.emit('se', { id: 'warning', gain: 0.7 });
        // いまの仲間：昔の仲間の、変わり果てた姿を見る
        for (const cid of COMPANION_IDS) {
          if (this.companionState()?.[cid]?.status !== 'ACTIVE') continue;
          const a = this.companionUnit(cid);
          if (!a) continue;
          this.companionMemo(cid, 'fallenMet');
          this.later(1.6, () => { if (ex.units.includes(a)) { this.emit('anim', { unit: a, tag: 'panic' }); this.companionSay(a, 'fallenSeen'); } });
        }
        // 主人公の心：見てしまった（我慢が少し揺らぐ）
        const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (F.meetMp ?? 0.05) * (this.fallenHas?.(e, 'meetMul') ? 2 : 1) * this.defMul({ soft: true })));
        if (cut > 0) { this.hs.mp -= cut; const hb = this.body(hero); this.fx({ type: 'damage', delay: 0.8, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' }); }
        this.emit('log', 'girlNote', { text: `${C.name}が、そこにいた……すっかり、淫魔の姿になって。昔のことを覚えたまま、責めてくる（我慢 -${cut}）` });
        continue;
      }
      if (!vis) continue;
      e.fallenT = (e.fallenT ?? 0) - dt;
      if (e.fallenT > 0) continue;
      e.fallenT = (F.rememberSec ?? 9) * (0.7 + 0.6 * Math.random());
      // いまの仲間が近くにいれば、誘う（穢れ）。でなければ、昔を思い出しながら、勇者に
      const mate = COMPANION_IDS.map((cid) => (this.companionState()?.[cid]?.status === 'ACTIVE' ? this.companionUnit(cid) : null))
        .find((a) => a && !a.adv.binders.length && chebyshev(a.tx, a.ty, e.tx, e.ty) <= (F.lureRange ?? 3));
      if (mate && Math.random() < 0.5) {
        this.speak(e, pickSafe(D.toCompanion));
        this.companionKegareAdd(mate.adv.companion, (F.lureKegare ?? 2) * (this.fallenHas?.(e, 'lureMul') ? 2 : 1), `堕ちた${C.name}に、誘われた`);
      } else if (d <= (F.rememberRange ?? 4) || this.bound?.binders?.some((b) => b.unit === e)) {
        this.speak(e, pickSafe(D.remember));
        if (this.fallenHas?.(e, 'callName')) this.fallenMpCut?.(F.callMp ?? 0.02, e);   // 昔の呼び方（2026-12-05）
      }
    }
  },

  /** 堕ちた仲間を倒した（killEnemy から）：消えるが、また会いに来る */
  companionFallenKilled(e) {
    if (!e?.fallenCompanion) return;
    const line = ENEMY_DIALOGUE[e.speciesId]?.sys?.killed;
    if (line) this.speak(e, line);
    const pc = this.p.companions?.[e.fallenCompanion];
    if (pc) pc.fallenBeaten = (pc.fallenBeaten ?? 0) + 1;
    this.fallenTributeLost?.(e);   // 抱えていた献上ぶんは、散る（2026-12-05）
    this.emit('log', 'girlNote', { text: `${e.name}は、消えていった……また、会いに来る` });
  }
};
