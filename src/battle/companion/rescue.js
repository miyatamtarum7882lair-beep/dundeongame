// File: src/battle/companion/rescue.js
// 仲間を助けに行く：つかまる手前・見張り・助ける番
import { CB } from './common.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { pickSafe } from '../../core/util.js';
import { RESCUE_LINES, COMPANION_IDS, COMPANIONS } from '../../data/companions.js';

export const companionRescueMethods = {
  // ================= 救出のイベント（2026-12-03：手の込んだものに） =================
  //   ① 儀式：さらった子は、仲間を魔法陣の上で責めている。ritualTurns ターンごとに、仲間は果てさせられる（Lv −1000）。Lv1 で果てると、もう戻らない
  //   ② 見張り：まわりに guards 人。主人公が近づくまで、持ち場を離れない（叩かれると動く）。近づくと、みんなで通せんぼ
  //   ③ 手がかり：clueEvery ターンごとに、仲間の声が、その方角から（遠い・近い・すぐそこ）
  //   ④ 取り戻したあと：仲間は weakTurns ターン、とろけていて、ゆっくりしか歩けず、加護・魔法もかけられない。女の子は、また狙ってくる
  /** 救出の儀式の、見張りを置く（companionRescueStart から） */
  companionRescueStage(id, a, e) {
    const R = CB(this).rescue ?? {};
    const ex = this.exp;
    e.rescueRitual = { left: R.ritualTurns ?? 9, total: R.ritualTurns ?? 9, id };
    e.rescueCaptor = id;
    const guards = [];
    const spots = [];
    for (let r = 2; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = e.tx + dx;
      const y = e.ty + dy;
      if (ex.walk(x, y) && !ex.unitAt(x, y)) spots.push({ x, y });
    }
    spots.sort(() => Math.random() - 0.5);
    for (let i = 0; i < (R.guards ?? 2) && spots.length; i++) {
      const p = spots.shift();
      const sp = ex.randomSpecies?.() ?? e.speciesId;
      const g = sp ? ex.spawnEnemy(sp, p.x, p.y) : null;
      if (!g) continue;
      g.rescueGuard = { x: p.x, y: p.y, captor: e.id };
      g.setDir?.(0, 1);
      guards.push(g);
    }
    return guards;
  },

  /** 見張りは、主人公が近づくまで持ち場にいる（exploration.actEnemy から）。待つなら true */
  rescueGuardHold(e) {
    const G = e.rescueGuard;
    if (!G) return false;
    const R = CB(this).rescue ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    const captor = ex.units.find((u) => u.id === G.captor);
    const woke = e.hp < e.maxHp || !captor || !captor.rescueRitual || chebyshev(hero.tx, hero.ty, e.tx, e.ty) <= (R.guardWake ?? 4) || chebyshev(hero.tx, hero.ty, captor.tx, captor.ty) <= (R.guardWake ?? 4) + 1;
    if (woke) {
      e.rescueGuard = null;
      e.lured = true;
      e.noticed = true;
      if (ex.map.isVisible(e.tx, e.ty)) this.speak(e, pickSafe(RESCUE_LINES.guard));
      return false;
    }
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    return true;
  },

  /** 番ごと（planIntents のはじめ）：儀式のカウント・手がかり・取り戻したあと */
  companionRescueTurn() {
    const R = CB(this).rescue ?? {};
    const cs = this.companionState();
    const ex = this.exp;
    const hero = ex.hero;
    if (!cs || !hero || this.defeated) return;
    const turn = ex.turnCount ?? 0;
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      if (s?.status !== 'RESCUE') continue;
      const a = this.companionUnit(id);
      const e = a?.adv.binders?.find((b) => b.rescueRitual);
      if (!a || !e) continue;
      const C = COMPANIONS[id];
      const rit = e.rescueRitual;
      if (rit.lastTurn === turn) continue;
      rit.lastTurn = turn;
      const d = chebyshev(hero.tx, hero.ty, e.tx, e.ty);
      // 主人公が来た
      if (d <= (R.guardWake ?? 4) + 1 && !rit.met) {
        rit.met = true;
        if (ex.map.isVisible(e.tx, e.ty)) this.speak(e, pickSafe(RESCUE_LINES.arrive));
        this.emit('log', 'girlNote', { text: `${C.name}のところに着いた……儀式の仕上げまで、あと ${rit.left} ターン。${e.name}を叩けば、放す` });
      }
      // 手がかり：声が、その方角から
      if (d > 6 && (turn % (R.clueEvery ?? 3)) === 0) {
        const line = this.companionLine(id, 'rescueCall') ?? '……';
        const dx = e.tx - hero.tx;
        const dy = e.ty - hero.ty;
        const dir = Math.abs(dx) > Math.abs(dy) * 2 ? (dx > 0 ? '右' : '左') : Math.abs(dy) > Math.abs(dx) * 2 ? (dy > 0 ? '手前' : '奥') : `${dy > 0 ? '手前' : '奥'}の${dx > 0 ? '右' : '左'}`;
        const far = d >= 16 ? '遠く' : d >= 10 ? '少し先' : 'すぐ近く';
        this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 0.7, params: { k: 1 - rit.left / rit.total, voice: id, kind: 'moan' } });
        this.emit('log', 'girlNote', { text: `${dir}の${far}から、${C.name}の声……「${line}」（儀式 あと ${rit.left} ターン）` });
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x + Math.sign(dx || 1) * Math.min(300, 40 + Math.abs(dx) * 20), y: this.head(hero).y - 70 + Math.sign(dy) * 30, text: `「${line}」`, color: C.ring, size: 15, life: 2.0, rise: 6 });
      }
      // 儀式
      rit.left -= 1;
      if (rit.left === 2) {
        this.emit('log', 'girlNote', { text: `${C.name}：儀式の仕上げまで、あと 2 ターン……！（${e.name}を叩けば止まる）` });
        if (ex.map.isVisible(e.tx, e.ty)) { const eb = this.body(e); this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 70, text: '儀式の仕上げまで、あと 2', color: '#ff2d6a', size: 18, life: 1.6 }); }
        this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
      }
      if (rit.left <= 0) {
        if (ex.map.isVisible(e.tx, e.ty)) this.speak(e, pickSafe(RESCUE_LINES.ritual));
        this.companionClimax(a, e);
        if (s.status === 'RESCUE' && ex.units.includes(e) && e.rescueRitual) e.rescueRitual.left = e.rescueRitual.total;
      }
    }
    // 取り戻したあと：とろけている
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      if (s?.status === 'ACTIVE' && (s.weakUntil ?? -1) === turn) {
        const a = this.companionUnit(id);
        if (a) { this.companionSay(a, 'floor'); this.emit('log', 'girlNote', { text: `${COMPANIONS[id].name}が、立ち直った（また、加護・魔法をかけられる）` }); }
      }
    }
  },

  /** 救出の階で捕まっているあいだ（adventurerUpdate から。リアルタイム）：吸い尽くされるのは儀式で（時間では進まない）。喘ぎだけ */
  companionRescueBound(a, dt) {
    const e = a.adv.binders.find((b) => b.rescueRitual);
    if (!e) return false;
    const rit = e.rescueRitual;
    const prog = Math.min(1, Math.max(0, 1 - rit.left / Math.max(1, rit.total)));
    a.adv.vigor = 1 - prog;
    this.companionBoundTick(a, prog, dt);
    return true;
  }
};
