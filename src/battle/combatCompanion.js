// File: src/battle/combatCompanion.js
// 同行する仲間（2026-12-03。data/companions.js・数値は balance.companions）：僧侶ちゃん・魔法使いちゃん
//   ふたりは冒険者（combatAdventurer.js）と同じしくみで、女の子に捕まって吸われる（吸っている子を叩くと放す）。
//   ちがうところ：
//     ・攻撃はしない。主人公のそばについて歩き、一定ターンごとに、僧侶ちゃんは守りの加護・魔法使いちゃんは力の魔法
//     ・吸い尽くされると、さらわれる（吸っていた子ごと、夢の奥へ消える）
//     ・次の階で救出：さらった子に、どこかで吸われている（SOS）。放させれば、また仲間に。吸い尽くされる・階を降りると、もう戻らない
//     ・助けられないまま拠点へ戻ると、その子は、もういない（persistent.companions[id].lost）
//   状態：save.currentRun.companions[id] = { status: 'ACTIVE' | 'ABDUCTED' | 'RESCUE' | 'LOST', buffT, by, level, ... }
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { COMPANIONS, COMPANION_IDS } from '../data/companions.js';
import { BUFFS } from './buffs.js';

const CB = (c) => c.B.companions ?? {};
const pick = (a) => a?.[Math.floor(Math.random() * a.length)];

export const companionMethods = {
  /** この冒険の仲間の状態 */
  companionState() {
    return this.save.currentRun.companions ?? null;
  },

  /** 階にいる、その仲間（冒険者のユニット） */
  companionUnit(id) {
    return this.exp?.units?.find((u) => u.kind === 'adventurer' && u.adv?.companion === id) ?? null;
  },

  companionLine(id, key) {
    return pick(COMPANIONS[id]?.lines?.[key]) ?? null;
  },

  /** 仲間がしゃべる（見えていれば吹き出し・いつもログ） */
  companionSay(a, key) {
    const id = a?.adv?.companion;
    const line = id && this.companionLine(id, key);
    if (!line) return;
    this.speak(a, line, { bubble: this.exp.map.isVisible(a.tx, a.ty) });
  },

  // ================= 冒険の始まり・階の始まり =================
  /** 冒険に入る（main.enterStage）：同行させる子を決める */
  companionsStartRun() {
    const p = this.p;
    const run = this.save.currentRun;
    run.companions = {};
    for (const id of COMPANION_IDS) {
      const s = p.companions?.[id];
      if (s?.join && !s.lost) run.companions[id] = { status: 'ACTIVE', buffT: 0 };
    }
    run.companionsRan = true;
    return Object.keys(run.companions);
  },

  /** 階の始まり（exploration.startFloor）：そばに出る・さらわれた子の救出・助けられなかった子 */
  companionFloorStart() {
    const cs = this.companionState();
    const ex = this.exp;
    if (!cs || ex.arena || ex.base) return;
    const hero = ex.hero;
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      if (!s) continue;
      if (s.status === 'RESCUE') {   // 救出できないまま、階を降りた
        s.status = 'LOST';
        this.companionLostNote(id, '助けられないまま、階を降りてしまった……');
        continue;
      }
      if (s.status === 'ABDUCTED') { this.companionRescueStart(id, s); continue; }
      if (s.status !== 'ACTIVE') continue;
      const spot = ex.freeNear(hero.tx, hero.ty);
      if (!spot) continue;
      const a = this.companionSpawn(id, spot.x, spot.y);
      if (a && Math.random() < 0.5) this.later(0.8, () => { if (ex.units.includes(a)) this.companionSay(a, 'floor'); });
    }
  },

  /** 仲間を、その階に出す（冒険者のしくみで） */
  companionSpawn(id, x, y) {
    const C = COMPANIONS[id];
    const B = CB(this);
    const def = { id, name: C.name, sex: 'girl', rank: 'companion', vigor: 1, companion: true };
    const a = this.exp.spawnAdventurer(def, x, y);
    if (!a) return null;
    a.spriteId = C.spriteId;
    a.color = C.color;
    a.adv.companion = id;
    a.adv.met = true;
    a.adv.level0 = 1;
    a.adv.drainSec = B.drainSec ?? 35;
    a.setDir?.(0, 1);
    return a;
  },

  // ================= 番ごと（exploration.adventurersAct） =================
  companionTurn(a, skip = null) {
    const ex = this.exp;
    const hero = ex.hero;
    const st = a.adv;
    const id = st.companion;
    const s = this.companionState()?.[id];
    const B = CB(this);
    if (!s) return;
    const turn = ex.turnCount ?? 0;
    if (st.binders.length) { st.wasBound = true; return; }   // 捕まっている：もがくだけ（吸っている子を叩くと放す）
    if (st.rescue || s.status === 'RESCUE') { st.wasBound = false; this.companionRescued(a); }   // 救出の階：さらった子が放した
    else if (st.wasBound) { st.wasBound = false; this.companionSay(a, 'freed'); }
    if (st.stun > 0) { st.stun -= 1; return; }
    // 加護・魔法（一定ターンごと。主人公のそば）
    const P = B[id] ?? {};
    s.buffT = (s.buffT ?? 0) + 1;
    if (s.buffT >= (P.every ?? 8) && chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= (P.range ?? 3) && !this.defeated) {
      s.buffT = 0;
      this.companionCast(a);
      return;
    }
    // 女の子が近づいてきた
    const near = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, a.tx, a.ty) <= 3 && ex.map.isVisible(u.tx, u.ty));
    if (near.length && turn - (s.warnTurn ?? -99) >= (B.warnEvery ?? 10)) { s.warnTurn = turn; this.companionSay(a, 'warn'); }
    if (a === skip) return;   // 主人公と入れ替わった
    // ついて歩く（となりにいれば、その場。女の子がとなりなら、主人公の反対側へ）
    const d = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    if (d > 1) { ex.stepTowardUnit(a, hero); return; }
    const adj = near.filter((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) === 1);
    if (adj.length && Math.random() < (B.dodgeStep ?? 0.5)) {
      const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
      const far = (x, y) => Math.min(...adj.map((u) => chebyshev(u.tx, u.ty, x, y)));
      const c = D8.map(([dx, dy]) => ({ x: a.tx + dx, y: a.ty + dy })).filter((p) => ex.walk(p.x, p.y) && !ex.unitAt(p.x, p.y) && chebyshev(p.x, p.y, hero.tx, hero.ty) === 1 && far(p.x, p.y) > far(a.tx, a.ty))[0];
      if (c) { a.moveTo(c.x, c.y); ex.emit('unitStep', a); }
    }
  },

  /** 加護・魔法：主人公にバフ（攻撃には加わらない） */
  companionCast(a) {
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const P = CB(this)[id] ?? {};
    const hero = this.exp.hero;
    this.buffs.add(C.buff, P.buffTurns ?? 6);
    const d = this.nextDelay?.() ?? 0;
    const hb = this.body(hero);
    const ab = this.body(a);
    this.emit('anim', { unit: a, tag: 'cast', delay: d });
    this.fx({ type: 'flow', delay: d + 0.1, from: { x: ab.x, y: ab.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['star', 'heart'], colors: [C.ring, '#ffffff', C.color], count: 14, size: [4, 8], life: 0.5, arc: 30, glow: true });
    this.fx({ type: 'ring', delay: d + 0.45, x: hb.x, y: hb.y - 10, r: 56, squash: 0.55, color: C.ring, width: 4, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'damage', delay: d + 0.55, x: hb.x, y: this.head(hero).y - 26, text: BUFFS[C.buff]?.label ?? C.role, style: 'heal' });
    this.emit('se', { id: 'priestCast', tx: a.tx, ty: a.ty, delay: d + 0.2, ally: true });
    this.emit('se', { id: 'buffGain', delay: d + 0.6 });
    this.companionSay(a, 'buff');
    this.emit('log', 'girlNote', { text: `${C.name}：${C.role}（${P.buffTurns ?? 6} ターン）` });
    this.emit('persist');
  },

  /** リアルタイム（adventurerUpdate のおわり）：主人公が捕まった・限界・果てた を見て、声をあげる */
  companionTick() {
    const cs = this.companionState();
    if (!cs) return;
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      const a = s?.status === 'ACTIVE' ? this.companionUnit(id) : null;
      if (!a || a.adv.binders.length || !this.exp.map.isVisible(a.tx, a.ty)) continue;
      if (this.bound && s.seenBound !== this.bound) { s.seenBound = this.bound; this.emit('anim', { unit: a, tag: 'panic' }); if (Math.random() < 0.8) this.later(0.6 + Math.random() * 0.6, () => this.companionSay(a, 'heroBound')); }   // あわてる（動揺の絵）
      const lim = Boolean(this.limitOn?.());
      if (lim && !s.seenLimit) { s.seenLimit = true; this.later(0.4, () => this.companionSay(a, 'heroLimit')); }
      if (!lim) s.seenLimit = false;
      const cl = Boolean(this.climax?.isClimax?.());
      if (cl && !s.seenClimax) { s.seenClimax = true; this.later(1.0 + Math.random(), () => this.companionSay(a, 'heroClimax')); }
      if (!cl) s.seenClimax = false;
    }
  },

  // ================= さらわれる・救出 =================
  /** 吸い尽くされた（adventurerEmptied から）：吸っていた子に、さらわれる。救出の最中なら、もう戻らない */
  companionAbducted(a, e) {
    const ex = this.exp;
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const cs = this.companionState() ?? {};
    const s = cs[id] ?? (cs[id] = {});
    const final = s.status === 'RESCUE';
    const th = this.theme(e);
    const ab = this.body(a);
    const hero = ex.hero;
    const hb = this.body(hero);
    for (const b of a.adv.binders) {
      if (b.npcHold === a) b.npcHold = null;
      if (ex.units.includes(b) && b !== e) this.emit('anim', { unit: b, tag: 'stop' });
    }
    a.adv.binders = [];
    this.companionSay(a, 'abducted');
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: final ? `${C.name}が……夢の奥へ、連れ去られた` : `${C.name}が、さらわれた――！`, color: '#ff2d6a', size: 28, life: 2.6, wobble: 0.06 });
    if (!final) this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 116, text: `${e.name}に連れていかれた……次の階で、取り戻せるかもしれない`, color: '#ffd6ec', size: 16, life: 2.8 });
    this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 30 }, to: { x: this.body(e).x, y: this.body(e).y - 30 }, shapes: ['heart', 'star'], colors: [C.ring, th.main, '#ffffff'], count: 20, size: [4, 8], life: 0.6, arc: 40, glow: true });
    this.fx({ type: 'poof', delay: 0.8, x: ab.x, y: ab.y });
    this.fx({ type: 'wash', color: '#ff2d6a', alpha: 0.2, mode: 'edge', life: 1.6, inSec: 0.1 });
    this.emit('se', { id: 'warning', gain: 1 });
    this.emit('se', { id: 'deepDrainKiss', delay: 0.3, tx: e.tx, ty: e.ty, gain: 0.8 });
    if (ex.units.includes(e)) this.later(0.5, () => this.speak(e, pick(final
      ? ['この子は、もうわたしのもの♡ ……さよなら、勇者さま', 'ごちそうさま♡ ……この子、夢の奥で、ずっと可愛がってあげる']
      : ['この子、もらっていくね♡ ……返してほしかったら、追いかけてきて？', 'ふふ、いい子……おうちに連れて帰っちゃお♡', '取り返しに来てね？ ……来られたら、だけど♡'])));
    // 心が揺れる：我慢が削られる
    const shock = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (CB(this).shockMp ?? 0.1)));
    if (shock > 0) {
      this.hs.mp -= shock;
      this.fx({ type: 'damage', delay: 0.6, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${shock}`, style: 'mp' });
    }
    if (final) {
      s.status = 'LOST';
      this.emit('log', 'girlNote', { text: `${C.name}は、${e.name}に夢の奥へ連れ去られた……もう、戻らない（拠点に戻っても、いない）` });
    } else {
      Object.assign(s, { status: 'ABDUCTED', by: e.speciesId, level: e.level, byName: e.name, floor: this.save.currentRun.floor ?? 0 });
      this.emit('log', 'girlNote', { text: `${C.name}が、${e.name}にさらわれた（次の階で救出：さらった子を叩けば、取り戻せる。助けられないまま拠点へ戻ると、${C.name}は、もういない）` });
    }
    // 連れ去る：さらった子も、いっしょに消える（次の階で待っている）
    this.later(0.9, () => {
      if (ex.units.includes(a)) ex.removeUnit(a);
      if (ex.units.includes(e) && e.npcHold === a) e.npcHold = null;
      if (ex.units.includes(e) && !this.bound?.binders?.some((b) => b.unit === e)) { this.fx({ type: 'poof', x: this.body(e).x, y: this.body(e).y }); ex.removeUnit(e); }
      ex.refresh?.();
    });
    // もうひとりの仲間
    const other = COMPANION_IDS.map((x) => (x !== id && cs[x]?.status === 'ACTIVE' ? this.companionUnit(x) : null)).find(Boolean);
    if (other) this.later(1.4, () => this.companionSay(other, 'partnerLost'));
    this.emit('persist');
    return true;
  },

  /** 救出の始まり（さらわれた次の階）：さらった子が、どこかで吸っている（SOS） */
  companionRescueStart(id, s) {
    const ex = this.exp;
    const map = ex.map;
    const hero = ex.hero;
    const C = COMPANIONS[id];
    const B = CB(this);
    const dist = bfsDistances(map.w, map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
    const cands = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      const d = dist[y * map.w + x];
      if (d < (B.rescueMinDist ?? 10) || d > (B.rescueMaxDist ?? 24) || ex.unitAt(x, y) || !ex.walk(x, y)) continue;
      const side = ex.freeNear(x, y);
      if (side && chebyshev(side.x, side.y, x, y) === 1) cands.push({ x, y, side });
    }
    const spot = pick(cands);
    const e = spot ? ex.spawnEnemy(s.by, spot.x, spot.y, s.level) : null;
    const a = e ? this.companionSpawn(id, spot.side.x, spot.side.y) : null;
    if (!e || !a) {   // 置き場所が無かった：救出の機会も無く、戻らない
      if (e) ex.removeUnit(e);
      s.status = 'LOST';
      this.companionLostNote(id, '夢の奥へ連れ去られて、見つからなかった……');
      return false;
    }
    s.status = 'RESCUE';
    a.adv.drainSec = B.rescueDrainSec ?? 80;
    this.adventurerBind(e, a, { force: true });
    a.adv.drainSec = B.rescueDrainSec ?? 80;
    a.adv.rescue = true;
    e.lured = true;
    const hb = this.body(hero);
    this.later(0.6, () => {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: `${C.name}の声がする……この階のどこかで、吸われている！`, color: '#ff2d6a', size: 24, life: 3.0, wobble: 0.05 });
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 116, text: `${s.byName ?? 'さらった子'}を叩けば、取り戻せる（吸い尽くされる・階を降りると、もう戻らない）`, color: '#ffd6ec', size: 16, life: 3.2 });
      this.emit('se', { id: 'mimicCall', tx: a.tx, ty: a.ty, gain: 0.9 });
      this.emit('log', 'girlNote', { text: `救出：${C.name}は、この階のどこかで${s.byName ?? 'さらった子'}に吸われている（SOS の印の方角）。放させれば、取り戻せる。吸い尽くされるか、階を降りると、もう戻らない` });
      const line = this.companionLine(id, 'rescueCall');
      if (line) this.emit('log', 'girlNote', { text: `遠くから、${C.name}の声……「${line}」` });
    });
    return true;
  },

  /** 救出した */
  companionRescued(a) {
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const s = this.companionState()?.[id];
    if (s) { s.status = 'ACTIVE'; s.buffT = 0; }
    a.adv.rescue = false;
    a.adv.vigor = Math.max(a.adv.vigor, 0.3);
    a.adv.elapsed = 0;
    a.adv.drainSec = CB(this).drainSec ?? 35;
    const ab = this.body(a);
    this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 80, text: `${C.name}を、取り戻した！`, color: C.ring, size: 26, life: 2.4, wobble: 0.05 });
    this.fx({ type: 'burst', x: ab.x, y: ab.y - 20, shapes: ['star', 'heart'], colors: [C.ring, '#ffffff', C.color], count: 26, speed: [80, 200], size: [4, 9], life: 1.0, gravity: -60, glow: true });
    this.emit('se', { id: 'holyChime', gain: 0.9 });
    this.companionSay(a, 'rescued');
    this.emit('log', 'girlNote', { text: `${C.name}を、取り戻した（また、いっしょに来てくれる）` });
    this.emit('persist');
  },

  /** 戻らなかった（知らせ） */
  companionLostNote(id, why) {
    const C = COMPANIONS[id];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.later(0.6, () => {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 140, text: `${C.name}は……もう、戻らない`, color: '#c9a6ff', size: 24, life: 3.0 });
      this.emit('se', { id: 'fallSting', gain: 0.7 });
    });
    this.emit('log', 'girlNote', { text: `${C.name}：${why}（拠点に戻っても、もういない）` });
  },

  // ================= 拠点へ戻った（main.showBaseCamp） =================
  /** 冒険の結果をまとめる：戻らなかった子は、いなくなる。僧侶ちゃんのお祈りの力が戻る。{ lost: [id], went: [id] } */
  companionsSettle() {
    const run = this.save.currentRun;
    const p = this.p;
    p.companions ??= {};
    const out = { lost: [], went: [] };
    if (!run.companionsRan) return out;
    for (const id of COMPANION_IDS) {
      const s = run.companions?.[id];
      p.companions[id] ??= { join: false, lost: false };
      if (!s) continue;
      out.went.push(id);
      if (s.status !== 'ACTIVE') { p.companions[id].lost = true; p.companions[id].join = false; out.lost.push(id); }
    }
    if (p.companions.priest) p.companions.priest.purifyReady = true;   // 冒険から戻ると、お祈りの力が戻る
    run.companions = null;
    run.companionsRan = false;
    return out;
  }
};
