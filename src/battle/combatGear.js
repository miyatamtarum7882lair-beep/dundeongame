// File: src/battle/combatGear.js
// Combat のメソッド群：付けられ物（デメリット装備。2026-12-01。docs/stage4/design.md 3-1・data/forcedGear.js）。数値は balance.forcedGear
//   付けるとき：その子の「付ける技」が当たった（拘束したとき・技の終わり。skillChance の確率）／その子で果てたあと（かならず）
//   外れるとき：付けた子を倒す（その子が付けたものは全部）／付けた子がいない階を floorsToLoosen 階抜ける／拠点に戻る（レリックと一緒に消える）
//   同じ物は perGearMax まで（重なると、効き目も重なる）。全部で totalMax まで
//   首輪とリード：付けた子は付いてくる（高台の子も降りる）。運ばれて leashSlip マスより離れるか、その子が来られない所なら、外れる
//   持っている物：currentRun.relics の { id, forced: true, by（付けた子の ID）, sp（種族）, floor（付けた階）}
import { FORCED_GEAR, GEAR_BY_GIRL } from '../data/forcedGear.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { pick as pickOne } from '../core/util.js';

const C = (c) => c.B.forcedGear ?? {};

export const gearMethods = {
  /** 付けられている物の一覧 */
  gearList() {
    return (this.save.currentRun.relics ?? []).filter((r) => r.forced);
  },

  /** その付けられ物を、いくつ付けられているか */
  gearCount(id) {
    return this.gearList().filter((r) => r.id === id).length;
  },

  /** 付けられ物を付ける。付けたら true */
  gearPut(e, id, { quiet = false } = {}) {
    const G = C(this);
    const def = FORCED_GEAR[id];
    if (!def || !e || this.defeated) return false;
    if (this.gearCount(id) >= (G.perGearMax ?? 2) || this.gearList().length >= (G.totalMax ?? 5)) return false;
    const run = this.save.currentRun;
    run.relics ??= [];
    run.relics.push({ id, forced: true, by: e.id, sp: e.speciesId, floor: run.floor ?? 1 });
    if (def.eff?.leash) this.leashFollow(e);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    const n = this.gearCount(id);
    this.fx({ type: 'flow', from: this.head(e), to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart', 'star'], colors: [th.main, '#ffd36b'], count: 12, size: [3, 7], life: 0.5, glow: true });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 112, text: `${def.icon} ${def.name}を付けられた${n > 1 ? `（${n} つ目）` : ''}`, color: '#ff4fa3', size: 19, life: 2.0, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 86, text: def.cost, color: '#ffd6ec', size: 14, life: 2.2 });
    this.fx({ type: 'ring', delay: 0.35, x: hb.x, y: hb.y - 24, r: 40, color: '#ff4fa3', width: 4, alpha: 0.9, life: 0.5 });
    this.emit('se', { id: 'gearClasp', gain: 0.8 });
    if (!quiet) {
      const line = GEAR_BY_GIRL[e.speciesId]?.line;
      if (line) this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, line); });
    }
    this.emit('log', 'girlNote', { text: `${e.name}に「${def.name}」を付けられた（${def.cost}）。${e.name}を倒すか、${e.name}のいない階を ${G.floorsToLoosen ?? 2} 階抜けると外れる` });
    this.emit('persist');
    return true;
  },

  /** その子の付けられ物を外す（倒した・ゆるんだ）。外した数 */
  gearRemoveBy(pred, why) {
    const run = this.save.currentRun;
    const before = run.relics ?? [];
    const out = before.filter((r) => r.forced && pred(r));
    if (!out.length) return 0;
    run.relics = before.filter((r) => !out.includes(r));
    const hero = this.exp?.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: `${out.map((r) => FORCED_GEAR[r.id]?.name).join('・')}が外れた（${why}）`, color: '#9fe3ff', size: 17, life: 1.8 });
      this.emit('se', { id: 'gearOff', gain: 0.6 });
    }
    this.emit('log', 'girlNote', { text: `${out.map((r) => FORCED_GEAR[r.id]?.name).join('・')}が外れた（${why}）` });
    this.emit('persist');
    return out.length;
  },

  /** その子の付ける技が当たった（startBound・onStageEnd から） */
  gearOnSkill(e, skillId) {
    const g = GEAR_BY_GIRL[e?.speciesId];
    if (!g?.skills?.includes(skillId) || Math.random() >= (C(this).skillChance ?? 0.35)) return false;
    return this.gearPut(e, g.gear);
  },

  /** 果てた瞬間（climaxStart）：果てさせた子を覚えておく。果て終わったら（climaxEnd）付ける */
  gearClimaxStart() {
    const u = this.climaxBinders?.()[0]?.unit ?? this.climaxBy ?? this.solo?.units?.[0] ?? null;
    this.gearClimaxBy = u && GEAR_BY_GIRL[u.speciesId]?.climax ? u : null;
  },
  gearClimaxEnd() {
    const u = this.gearClimaxBy;
    this.gearClimaxBy = null;
    if (!u || u.hp <= 0 || !this.exp.units.includes(u)) return false;
    return this.gearPut(u, GEAR_BY_GIRL[u.speciesId].gear);
  },

  /** 付けた子が倒れた（killEnemy から） */
  gearOnKill(enemy) {
    this.gearRemoveBy((r) => r.by === enemy.id, `${enemy.name}を倒した`);
  },

  /** 階のはじめ（resetFloor から）：付けた子のいない階を、何階か抜けたら、ゆるむ */
  gearOnFloor() {
    const run = this.save.currentRun;
    const need = C(this).floorsToLoosen ?? 2;
    this.gearRemoveBy((r) => (run.floor ?? 1) - (r.floor ?? 1) >= need, 'ゆるんだ');
  },

  /**
   * リードを持った子は、付いてくる（付けたとき・リードが張ったとき）。高台の子も、降りてくる
   *   なぜ（2026-12-31）：高台から降りない子が付けると、寄っても来ず、出口の手前でリードだけが張りつづけて、どこへも行けなくなっていた
   */
  leashFollow(e) {
    e.perch = false;
    e.sniper = false;
    e.noticed = true;
    e.lured = true;
  },

  /** リードが、手から離れるか：主人公が運ばれるなどして、遠く離れた・その子がこちらへ来られない（歩ける道が無い） */
  leashSlips(owner, dist) {
    const { exp } = this;
    return dist > (C(this).leashSlip ?? 10) || exp.heroDist?.[owner.ty * exp.map.w + owner.tx] < 0;
  },

  // ---------------- 付けられ物の効き目（レリックの効き目にない物） ----------------
  /** 付けられ物の効き目の合計（stumble：足がもつれる確率／leash：付けた子との最大の距離（いちばん短いもの）／bell） */
  gearEff() {
    const out = { stumble: 0, leash: null, leashBy: null, bell: false };
    for (const r of this.gearList()) {
      const e = FORCED_GEAR[r.id]?.eff ?? {};
      if (e.stumble) out.stumble = 1 - (1 - out.stumble) * (1 - e.stumble);
      if (e.leash && (out.leash == null || e.leash < out.leash)) { out.leash = e.leash; out.leashBy = r.by; }
      if (e.bell) out.bell = true;
    }
    return out;
  },

  /**
   * 歩こうとした（exploration.doMove から）：'wait'（足がもつれる・リードに引かれて止まる。ターンは進む）・null
   */
  gearMoveCheck(dx, dy) {
    const g = this.gearEff();
    const hero = this.exp.hero;
    if (g.leash != null) {
      const owner = this.exp.units.find((u) => u.id === g.leashBy && u.hp > 0);
      if (owner) {
        const now = chebyshev(owner.tx, owner.ty, hero.tx, hero.ty);
        const next = chebyshev(owner.tx, owner.ty, hero.tx + dx, hero.ty + dy);
        if (this.leashSlips(owner, now)) this.gearRemoveBy((r) => r.by === owner.id && FORCED_GEAR[r.id]?.eff?.leash, 'リードが、手から離れた');
        else if (next > g.leash && next > now) {
          this.leashFollow(owner);   // 引かれて、寄ってくる
          if (this.exp.travel) this.exp.stopTravel();   // クリックで歩いている途中なら、ここで止まる（わけは、下の札）
          const hb = this.body(hero);
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: 'リードが、ぴんと張る……（これ以上、離れられない）', color: '#ffb020', size: 15, life: 1.1 });
          this.fx({ type: 'flow', from: this.body(owner), to: hb, shapes: ['heartLine'], colors: ['#ffb020', '#ffffff'], count: 8, size: [3, 5], life: 0.4 });
          this.emit('se', { id: 'leashTug', gain: 0.5 });
          if (Math.random() < 0.4) this.speak(owner, pickOne(['だーめ、遠くに行っちゃ', 'リード、ついてるでしょ？', 'こっちだよ～']));
          return 'wait';   // リードに引かれて、その場で止まる（ターンは進む。進まないと、同じ向きに歩き続けて止まってしまう）
        }
      }
    }
    if (g.stumble > 0 && !this.bound && Math.random() < g.stumble) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: 'ガーターで、足がもつれた……', color: '#ff9fd0', size: 15, life: 1.0, rise: 8 });
      this.emit('se', { id: 'garterTrip', gain: 0.9 });
      this.emit('anim', { unit: hero, tag: 'down', sec: 0.5 });   // もつれて、ひざをつく（2026-12-26）
      return 'wait';
    }
    return null;
  },

  /** 金の足輪：歩くたびに鈴が鳴る（combatTactics.bellOn が見る） */
  gearBell() {
    return this.gearEff().bell;
  }
};

