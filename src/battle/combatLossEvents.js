// File: src/battle/combatLossEvents.js
// Combat のメソッド群：負けのきっかけになる戦闘イベント（2026-12-03。数値は balance.lossEvents）
//   dive  高台から飛び降りる：主人公より高い所にいる子（狙撃台の子・高台・回廊・すり鉢のふち）が、予告のあと、真上から降ってきて、のしかかる。
//         印のマスから離れれば外れる。当たると我慢を削られ、動けず、こぼれ、次の番に拘束。外れても、その子は降りてくる
//   ring  ハーレムの輪：まわり 8 マスが女の子（と壁）でふさがれる。閉じかけたら、近くの子が隙間を埋めに来る（予告の印）。
//         閉じたら数ターンの予告のあと「囲まれ絶頂」：限界の外なら、我慢を溶かされて限界へ。限界なら、輪の子たちに果てさせられる
//   sos   偽の SOS：遠くで、冒険者が助けを呼ぶ（本物の SOS と同じ印）。近づくと、隠れていた子たちが飛び出す罠。
//         見分け方：本物は、見えるところに来れば捕まっている冒険者が見える。偽物は、印だけで誰もいない
import { chebyshev, bfsDistances, AROUND8 } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { brainOf } from '../data/girlBrains.js';
import { ADVENTURERS } from '../data/adventurers.js';
import { COMPANIONS } from '../data/companions.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { pick, shuffle } from '../core/util.js';

const LE = (c) => c.B.lossEvents ?? {};
const girlOk = (u) => u?.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant && !u.seated && !u.caged && !u.shore;   // shore：水の都の岸の子（持ち場を離れない）

const DIVE_HIT = {
  bust: { text: 'むにゅうっ……真上から、おっぱいで押しつぶされた', se: 'pafuDrain' },
  hip: { text: 'どすんっ……お尻で、のしかかられた', se: 'hipBounce' },
  foot: { text: 'ふみっ……降ってきた足に、踏みしかれた', se: 'soleStep' },
  mouth: { text: 'ちゅうっ……降ってきて、そのまま唇を奪われた', se: 'deepDrainKiss' },
  hand: { text: 'ぎゅうっ……降ってきて、抱きすくめられた', se: 'pamperPat' }
};
const DIVE_READY = ['「上から、いくよ♡」', '「受け止めてね？」', '「そこ、動かないで♡」', '「見下ろすの、飽きちゃった♡」', '「今、そっちに行くね♡」', '「上、見てなかったでしょ？」'];
const DIVE_LINES = ['ふふ、上から見てたよ♡ ……ずっと', 'つかまえた♡ ……下でぼーっとしてるから、こうなるの', '見上げてる顔、かわいかったよ？', 'ほら、どいてあげない♡ このまま、ぎゅうって', '逃げ道、ちゃんとあったのにね？'];
const RING_LINES = {
  close: ['あと少しで、輪になるね♡', 'みんな、すきまを埋めて♡', 'ほら、逃げ道……なくなっちゃう', 'あとひとり来たら、おしまいだね', '今なら、まだ抜けられるかもよ？'],
  closed: ['はい、輪の完成♡ ……もう、どこにも行けないよ', 'まんなかの子は、みんなのもの♡', 'ぐるっと、囲んじゃった♡', 'どっちを向いても、女の子だね？', '誰かひとり倒さないと、ずっとこのままだよ？'],
  finale: ['せーの♡', 'みんなで、いっしょに……♡', 'ほら、輪の中で、とけちゃえ♡', 'みんなに見られながら、だよ？', 'いっせいに、ぎゅーっ♡']
};
const SOS_LINES = ['……たすけて……！', 'だれか……お願い……！', '吸われて……もう……', 'そこの君……頼む……！', '……誰か、いるの……？ 返事して……', 'レベルが……止まらない……っ'];
const SOS_SPRING = ['うそでした♡ ……やさしいんだね、来てくれるなんて', 'ひっかかった♡ 冒険者なんて、いないよ？', '助けに来たの？ ……じゃあ、代わりに吸われてね♡', '演技、上手だったでしょ？', '人助けなんて、するから……ふふ、もう遅いよ', '囲まれちゃったね。いい人ほど、捕まえやすいの'];

export const lossEventMethods = {
  // ================= 高台から飛び降りる =================
  /** その子が、主人公より何段高いか（回廊は 1。高くなければ 0） */
  diveRise(e) {
    const m = this.exp.map;
    const hero = this.exp.hero;
    let d = (m.heightAt?.(e.tx, e.ty) ?? 0) - (m.heightAt?.(hero.tx, hero.ty) ?? 0);
    if (d < 1 && m.onBalcony?.(e.tx, e.ty) && !m.onBalcony?.(hero.tx, hero.ty)) d = 1;
    return Math.max(0, d);
  },

  /** 予告（tacticIntent から） */
  diveIntent(e, dist) {
    const C = LE(this).dive;
    if (!C || this.bound || this.solo || this.limitEventHost?.()) return null;
    if ((e.tacticCd ?? -1) > (this.exp.turnCount ?? 0) || e.decoyOf != null || e.dormant || e.seated || e.caged || e.npcHold || e.sosHide || e.baitHide || e.bait) return null;
    const rise = this.diveRise(e);
    const reach = (e.perch ? C.perchReach ?? 3 : C.reach ?? 1) + rise;   // 狙撃台の子は、遠くからでも（飛び降りて、駆け寄って、のしかかる）
    if (rise < 1 || dist < 1 || dist > reach || !this.exp.map.isVisible(e.tx, e.ty)) return null;
    const hero = this.exp.hero;
    if (this.exp.units.some((u) => u !== e && u.tactic?.kind === 'dive')) return null;   // 1 つの番に 1 人まで
    let chance = C.chance ?? 0.4;
    if (e.perch) chance *= C.perchMul ?? 1.5;   // 狙撃台の子は、よく飛び降りる
    if (brainOf(e.speciesId).quirks?.includes('pounce')) chance *= 1.3;
    if (this.limitOn?.()) chance *= C.limitMul ?? 1.4;
    if (Math.random() >= Math.min(0.9, chance)) return null;
    const turn = this.exp.turnCount ?? 0;
    e.tactic = { kind: 'dive', hx: hero.tx, hy: hero.ty, rise, at: turn + 1 };
    const th = this.theme(e);
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 50, text: `${pick(DIVE_READY)}飛び降りる構え`, color: th.main, size: 18, life: 1.8, rise: 6 });
    this.warnTiles = [...(this.warnTiles ?? []), { x: hero.tx, y: hero.ty, until: turn + 1, color: th.main, label: '降下' }];
    const hp = this.body(hero);
    this.fx({ type: 'ring', x: hp.x, y: hp.y + 30, r: 56, squash: 0.45, color: th.main, width: 4, alpha: 0.85, life: 1.6 });
    this.emit('se', { id: 'overheadCreak', tx: e.tx, ty: e.ty, gain: 1 });   // 頭の上で、みしっ（2026-12-28）
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.55, delay: 0.2 });
    return { kind: 'dive', sub: `次の番、${rise} 段上から飛び降りて、のしかかってくる（我慢が削られ、動けず、こぼれ、そのまま拘束）。印のマスから離れれば、外れる` };
  },

  /** 実行（tacticAct から）：飛び降りる。主人公が印のマスにいれば、のしかかる */
  diveAct(e, tac) {
    const C = LE(this).dive ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    const turn = ex.turnCount ?? 0;
    e.tacticCd = turn + (C.cdTurns ?? 6);
    const hit = hero.tx === tac.hx && hero.ty === tac.hy && !this.bound;
    // 降りる先：印のマスのとなりで、空いていて、いちばん近いマス
    const land = AROUND8.map(([dx, dy]) => ({ x: tac.hx + dx, y: tac.hy + dy }))
      .filter((p) => ex.walk(p.x, p.y) && (!ex.unitAt(p.x, p.y) || ex.unitAt(p.x, p.y) === e) && reachOk(ex.map, tac.hx, tac.hy, p.x, p.y))   // 2026-12-12：印のマスと同じ高さに降りる
      .sort((a, b) => chebyshev(a.x, a.y, hero.tx, hero.ty) - chebyshev(b.x, b.y, hero.tx, hero.ty) || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
    if (!land) return undefined;
    const th = this.theme(e);
    const T = this.B.tile.size;
    const x0 = e.tx;
    const y0 = e.ty;
    e.fromX = land.x;
    e.fromY = land.y;
    e.moveTo(land.x, land.y);
    this.girlLeap(e, x0, y0, { sec: 0.43 });   // 2026-12-28：弧を描いて、足もとの影へ落ちてくる（前は、床をすべって寄ってきた）
    e.perch = false;   // もう、降りてきた
    e.sniper = false;
    e.lured = true;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: 'attack' });
    ex.holdBusy?.(0.6);
    const mark = { x: tac.hx * T + T / 2, y: tac.hy * T + T - 10 };
    this.fx({ type: 'ring', x: mark.x, y: mark.y, r: 70, squash: 0.45, color: th.main, width: 6, alpha: 0.9, life: 0.45 });
    this.fx({ type: 'ring', delay: 0.35, x: mark.x, y: mark.y, r: 20, squash: 0.45, color: '#ffffff', width: 4, alpha: 0.9, life: 0.5 });
    this.emit('se', { id: 'bindHeavy', delay: 0.3, tx: e.tx, ty: e.ty, gain: 0.9 });
    if (!hit) {
      this.fx({ type: 'callout', delay: 0.35, x: this.body(e).x, y: this.head(e).y - 40, text: 'すとん……外れた。でも、降りてきた', color: th.main, size: 17, life: 1.4, rise: 8 });
      this.later(0.5, () => { if (ex.units.includes(e)) this.speak(e, pick(['あれ、よけられちゃった♡ ……でも、もう下にいるよ？', 'ふふ、逃げ足だけは速いね♡', '外れちゃった。……次は、走って追いかけるね', 'よけても、もう同じ高さだよ？', 'ちゃんと印、見てたんだ。えらいえらい'])); });
      this.emit('log', 'girlNote', { text: `${e.name}が高い所から飛び降りてきた（よけた。もう同じ高さにいる）` });
      ex.refresh?.();
      this.actedThisTurn = true;
      return null;
    }
    const attr = this.attrOf?.(e.speciesId) ?? ENEMIES_BY_ID[e.speciesId]?.attr ?? 'bust';
    const H = DIVE_HIT[attr] ?? DIVE_HIT.bust;
    const hb = this.body(hero);
    this.later(0.35, () => {
      if (this.defeated) return;
      this.emit('anim', { unit: hero, tag: 'hit' });
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine', 'drop'], colors: [th.main, '#ffffff', '#ffd6ec'], count: 26, speed: [80, 220], size: [4, 10], life: 0.9, gravity: 60, glow: true });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: H.text, color: th.main, size: 22, life: 2.0, wobble: 0.05 });
      this.emit('se', { id: H.se, tx: e.tx, ty: e.ty, gain: 1 });
      this.emit('bodyMark', { attr, power: 3, motion: 'press', color: th.main, n: 1 });
      const rate = (C.mpRate ?? 0.12) * (1 + (C.risePer ?? 0.35) * ((tac.rise ?? 1) - 1));
      this.gimmickDrain(e, rate, attr, '高台からの降下');
      this.handleEvents(this.conditions.addStatus('pinned', C.pinTurns ?? 1), e, null);
      this.spillFrom?.(e, C.spill ?? 1, { near: true, noCallout: true, label: 'のしかかられて、こぼれた', log: 'のしかかられた拍子に、経験値がこぼれた' });
      const bind = (ENEMIES_BY_ID[e.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]);
      if (bind && !this.bound && ex.units.includes(e)) this.armBind(e, bind);
    });
    this.later(0.8, () => { if (ex.units.includes(e)) this.speak(e, pick(DIVE_LINES)); });
    this.emit('log', 'girlNote', { text: `${e.name}が、${tac.rise ?? 1} 段上から飛び降りてきて、のしかかられた（次の番、そのまま拘束される）` });
    ex.refresh?.();
    this.actedThisTurn = true;
    return null;
  },

  // ================= ハーレムの輪 =================
  /** まわり 8 マス：girls 女の子・free 空き（歩けて誰もいない）・gaps 空きのマス */
  ringState() {
    const ex = this.exp;
    const hero = ex.hero;
    const out = { girls: [], free: 0, gaps: [], walls: 0 };
    if (!hero) return out;
    for (const [dx, dy] of AROUND8) {
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      const u = ex.unitAt(x, y);
      if (girlOk(u)) out.girls.push(u);
      else if (!u && ex.walk(x, y) && climbOk(ex.map, hero.tx, hero.ty, x, y)) { out.free += 1; out.gaps.push({ x, y }); }   // 段差で上れないマスも、ふさがっている
      else if (!u) out.walls += 1;
    }
    // 輪が閉じる人数：ふつうは minGirls 人。壁・段差が tightWalls 以上の狭い所（通路・袋小路）なら minTight 人
    const R = LE(this).ring ?? {};
    out.need = out.walls >= (R.tightWalls ?? 6) ? R.minTight ?? 2 : R.minGirls ?? 3;
    return out;
  },

  /** 予告づくりの最後（planIntents）：閉じかけた輪の隙間を、近くの子が埋めに来る */
  ringPlan() {
    const R = LE(this).ring;
    const ex = this.exp;
    const hero = ex.hero;
    if (!R || !hero || this.bound || this.solo || this.defeated || this.save.currentRun.ring) return;
    const s = this.ringState();
    if (s.girls.length < (R.callAt ?? 2) || !s.free || s.free > (R.maxGaps ?? 4)) return;
    const turn = ex.turnCount ?? 0;
    const free = ex.units.filter((u) => girlOk(u) && u.planned && !u.tactic && !u.pendingSkill && !u.npcHold && !u.bonding && !u.perch
      && (u.intent?.kind === 'move' || u.intent?.kind === 'attack' || u.intent?.kind === 'idle') && !u.intent?.ambush && !u.intent?.hold && !this.kitBusy(u)
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (R.callRange ?? 6) && (u.aware || u.lured || ex.map.isVisible(u.tx, u.ty)));
    if (free.length + s.girls.length < s.need || free.length < s.free) return;   // 埋めきれないなら、呼ばない（となりに 1 人でも、そろえば呼ぶ）
    const left = [...free];
    for (const g of s.gaps) {
      left.sort((a, b) => chebyshev(a.tx, a.ty, g.x, g.y) - chebyshev(b.tx, b.ty, g.x, g.y));
      const u = left.shift();
      if (!u) break;
      u.herdSlot = { x: g.x, y: g.y, turn, ring: true };
      u.intent = { kind: 'move', label: '輪を閉じる', showMove: true, sub: 'すきまを埋めに来る：輪が閉じると、ハーレムの輪（囲まれ絶頂の予告）' };
      this.warnTiles = [...(this.warnTiles ?? []), { x: g.x, y: g.y, until: turn, color: '#ff4fa3', label: '輪' }];
    }
    if (this.ringCallTurn !== turn - 1 && this.ringCallTurn !== turn) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `輪が、閉じかけている……（すきま ${s.free}）`, color: '#ff4fa3', size: 20, life: 1.8 });
      this.emit('se', { id: 'warning', gain: 0.6 });
      const g = s.girls[0];
      this.later(0.3, () => { if (ex.units.includes(g)) this.speak(g, pick(RING_LINES.close)); });
      this.emit('log', 'girlNote', { text: `女の子たちが、すきまを埋めに来る……輪が閉じると、ハーレムの輪（すきま ${s.free}。光ったマスから抜ければ、閉じない）` });
    }
    this.ringCallTurn = turn;
  },

  /** 番ごと（planIntents のはじめ）：輪が閉じた・ほどけた・数え下げ */
  ringCheck() {
    const R = LE(this).ring;
    const run = this.save.currentRun;
    const ex = this.exp;
    const hero = ex.hero;
    if (!R || !hero || this.defeated) return;
    if (this.bound || this.solo) return;
    const s = this.ringState();
    const closed = s.free === 0 && s.girls.length >= s.need;
    const turn = ex.turnCount ?? 0;
    const hb = this.body(hero);
    if (!closed) {
      if (run.ring) {
        run.ring = null;
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '輪が、ほどけた……', color: '#ffd6ec', size: 18, life: 1.4 });
        this.emit('log', 'girlNote', { text: 'ハーレムの輪が、ほどけた' });
      }
      return;
    }
    if (!run.ring) {
      run.ring = { left: R.turns ?? 2, turn, stage: 0 };
      this.ringFx(s.girls, 1);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: 'ハーレムの輪……閉じた', color: '#ff2d86', size: 28, life: 2.2, wobble: 0.05 });
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 116, text: `あと ${run.ring.left} ターンで「囲まれ絶頂」${this.limitOn?.() ? '（果てさせられる）' : '（我慢を溶かされて、限界へ）'}。1 人でも倒せば、ほどける`, color: '#ffd6ec', size: 16, life: 2.6 });
      this.emit('se', { id: 'surroundSting', gain: 1 });
      this.later(0.4, () => { const g = s.girls[0]; if (ex.units.includes(g)) this.speak(g, pick(RING_LINES.closed)); });
      for (const g of s.girls) g.lured = true;
      this.emit('log', 'girlNote', { text: `ハーレムの輪：${s.girls.length} 人に囲まれて、閉じこめられた。あと ${run.ring.left} ターンで囲まれ絶頂（1 人でも倒すか、どかせば、ほどける）` });
      return;
    }
    if (run.ring.turn === turn) return;
    run.ring.turn = turn;
    run.ring.left -= 1;
    // 輪の中：毎ターン、少しずつ我慢がとける（みんなの手・胸・吐息）
    for (const g of s.girls.slice(0, R.tickGirls ?? 4)) this.gimmickDrain(g, R.tickRate ?? 0.02, this.attrOf?.(g.speciesId) ?? null, 'ハーレムの輪', { noFinish: true, quiet: true });
    this.ringFx(s.girls, 0.6);
    if (run.ring.left > 0) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `囲まれ絶頂まで、あと ${run.ring.left}`, color: '#ff2d86', size: 22, life: 1.4, wobble: 0.04 });
      this.emit('se', { id: 'warning', gain: 0.8 });
      return;
    }
    this.ringFinale(s.girls);
  },

  /** 輪の演出：まわりの子から主人公へ、ハートの輪がすぼまる */
  ringFx(girls, k = 1) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: 0.15 * i, x: hb.x, y: hb.y + 10, r: 120 - 30 * i, squash: 0.5, color: i % 2 ? '#ffffff' : '#ff4fa3', width: 4, alpha: 0.85 * k, life: 0.8 });
    for (const g of girls) {
      const b = this.body(g);
      this.fx({ type: 'flow', from: { x: b.x, y: b.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart'], colors: [this.theme(g).main, '#ffffff'], count: Math.round(5 * k), size: [3, 6], life: 0.5, arc: 20, glow: true });
    }
  },

  /** 囲まれ絶頂：限界の外なら、我慢を溶かされて限界へ。限界なら、輪の子たちに果てさせられる */
  ringFinale(girls) {
    const R = LE(this).ring ?? {};
    const run = this.save.currentRun;
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    const inLimit = Boolean(this.limitOn?.());
    run.ring = { left: R.turns ?? 2, turn: ex.turnCount ?? 0, stage: (run.ring?.stage ?? 0) + 1 };   // まだ閉じていれば、もう一度
    this.ringFx(girls, 1.6);
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.24, mode: 'edge', life: 1.8, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: inLimit ? '囲まれ絶頂――輪の中で、果てさせられる' : '囲まれ絶頂――輪の中で、我慢が溶かされる', color: '#ff2d86', size: 28, life: 2.2, wobble: 0.06 });
    this.emit('se', { id: 'heartBurst', gain: 1 });
    girls.forEach((g, i) => this.later(0.15 * i, () => { if (ex.units.includes(g)) this.speak(g, pick(RING_LINES.finale)); }));
    this.companionRingCatch?.(girls);   // となりの仲間も、輪の子に捕まる（2026-12-03）
    if (inLimit) {
      run.ring = null;
      const lead = girls.filter((g) => ex.units.includes(g));
      this.later(0.8, () => {
        if (this.defeated || this.bound || this.solo || !lead.length) return;
        const prev = this.begging;
        this.begging = true;   // 限界の決まりの外（輪の子たちが果てさせる）
        try { this.startSoloScene(lead.slice(0, 2), { kind: 'skill', skillName: 'ハーレムの輪', caption: '囲まれて……みんなに、果てさせられる' }); } finally { this.begging = prev; }
      });
      this.emit('log', 'girlNote', { text: `ハーレムの輪の中で、${girls.map((g) => g.name).join('・')}に、果てさせられた` });
      return;
    }
    // 限界の外：みんなで我慢を溶かす（尽きたら、限界へ）・まき散らし
    for (const g of girls) this.gimmickDrain(g, R.finaleRate ?? 0.18, this.attrOf?.(g.speciesId) ?? null, 'ハーレムの輪', { noFinish: true, quiet: true });
    // とろかされる：我慢の最大の finaleMelt ぶん（1 回目で深く、まだ閉じていれば 2 回目で限界へ）
    const melt = Math.min(this.mpRoom(), Math.round(this.hs.maxMp * (R.finaleMelt ?? 0.5) * this.defMul()));
    if (melt > 0) {
      this.hs.mp -= melt;
      this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${melt}`, style: 'mp' });
      this.emit('drainPulse', { strength: 0.8 });
    }
    if (!this.limitOn?.() && this.hs.mp <= this.mpFloor() + 1) this.mpSpent?.();
    this.spillFrom?.(girls[0], R.spill ?? 2, { near: true, noCallout: true, label: '輪の中で、こぼれた', log: 'ハーレムの輪の中で、経験値がこぼれた' });
    this.later(0.5, () => this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 116, text: this.limitOn?.() ? '……限界。まだ輪の中――次は、果てさせられる' : `まだ輪の中……あと ${run.ring?.left ?? 0} ターンで、もう一度`, color: '#ffd6ec', size: 17, life: 2.4 }));
    this.emit('log', 'girlNote', { text: `ハーレムの輪の中で、我慢を溶かされた${this.limitOn?.() ? '（限界に落ちた。輪がほどけないと、次は果てさせられる）' : ''}` });
  },

  // ================= 偽の SOS =================
  /** この階の偽の SOS（無ければ null） */
  fakeSos() {
    return this.exp?.fakeSos ?? null;
  },

  /** 番ごと（planIntents のはじめ）：仕掛ける・聞こえる・近づいたら飛び出す・時間切れ */
  fakeSosTurn() {
    const C = LE(this).sos;
    const ex = this.exp;
    const hero = ex.hero;
    if (!C || !hero || this.defeated || ex.base || ex.arena) return;
    const run = this.save.currentRun;
    const turn = ex.turnCount ?? 0;
    const f = ex.fakeSos;
    if (!f) {
      const key = this.floorKey?.() ?? `${run.stageId}:${run.floor}`;
      // 階ごとに 1 回だけ、仕掛けるかを決める（floorChance）。仕掛けるなら、minTurn〜minTurn+spread 番のどこかで
      // 救出の階（仲間がさらわれている）は、仲間の声を真似た偽の SOS が出やすい（2026-12-03）
      const rescue = Object.values(run.companions ?? {}).some((s) => s?.status === 'RESCUE');
      if (run.fakeSosRoll?.key !== key) run.fakeSosRoll = { key, will: Math.random() < (rescue ? C.rescueChance ?? 0.8 : C.floorChance ?? 0.45), at: turn + (rescue ? C.rescueMinTurn ?? 3 : C.minTurn ?? 6) + Math.floor(Math.random() * (rescue ? 8 : C.spread ?? 20)), done: false };
      const R = run.fakeSosRoll;
      if (!R.will || R.done || this.bound || this.solo || turn < R.at) return;
      if (this.fakeSosStart()) R.done = true;
      else R.at = turn + 3;   // 仕掛ける所が無かった：少しあとで、もう一度
      return;
    }
    if (this.bound || this.solo) return;
    const hiders = f.hiders.map((id) => ex.units.find((u) => u.id === id)).filter((u) => u && u.hp > 0);
    const near = chebyshev(hero.tx, hero.ty, f.x, f.y) <= (C.springDist ?? 3) || hiders.some((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2);
    if (near && hiders.length) { this.fakeSosSpring(f, hiders); return; }
    if (turn > f.until || !hiders.length) { this.fakeSosEnd(f, hiders); return; }
    // ときどき、声が聞こえる（その方角から）
    if ((turn - f.born) % (C.callEvery ?? 3) === 0) this.fakeSosCall(f);
  },

  /** 仕掛ける：見えない所に、捕まっている冒険者の印。仕掛けた子と仲間が、まわりに隠れる */
  fakeSosStart() {
    const C = LE(this).sos ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    const map = ex.map;
    const girls = ex.units.filter((u) => girlOk(u) && !u.npcHold && !u.bait && !u.baitHide && !u.tactic && !u.bonding && !u.perch && !ENEMIES_BY_ID[u.speciesId]?.boss && !ENEMIES_BY_ID[u.speciesId]?.unique && !map.isVisible(u.tx, u.ty));
    if (!girls.length) return false;
    const trick = (u) => (brainOf(u.speciesId).role === 'trickster' || this.B.girlTactics?.mimic?.species?.includes(u.speciesId) ? 3 : 1);
    const planter = shuffle([...girls], Math.random).sort((a, b) => trick(b) - trick(a))[0];
    const dist = bfsDistances(map.w, map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
    const cands = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      const d = dist[y * map.w + x];
      if (d < (C.minDist ?? 7) || d > (C.maxDist ?? 16) || map.isVisible(x, y) || ex.unitAt(x, y) || !ex.walk(x, y)) continue;
      let open = 0;
      for (const [dx, dy] of AROUND8) if (ex.walk(x + dx, y + dy) && !ex.unitAt(x + dx, y + dy)) open += 1;
      if (open >= 5) cands.push({ x, y, d });
    }
    if (!cands.length) return false;
    const spot = pick(cands);
    // 隠れる場所：印のまわり 1〜2 マス（見えない所）
    const hideAt = [];
    for (let r = 1; r <= 2; r++) for (const [dx, dy] of AROUND8) {
      const x = spot.x + dx * r;
      const y = spot.y + dy * r;
      if (ex.walk(x, y) && !ex.unitAt(x, y) && !map.isVisible(x, y) && !ex.stepAt?.(x, y) && !hideAt.some((p) => p.x === x && p.y === y)) hideAt.push({ x, y });
    }
    const crew = [planter, ...girls.filter((u) => u !== planter).sort((a, b) => chebyshev(a.tx, a.ty, spot.x, spot.y) - chebyshev(b.tx, b.ty, spot.x, spot.y)).slice(0, C.crew ?? 2)];
    const hiders = [];
    for (const u of crew) {
      const p = hideAt.shift();
      if (!p) break;
      u.moveTo(p.x, p.y);
      u.fromX = p.x;
      u.fromY = p.y;
      u.sosHide = true;
      u.intent = null;
      hiders.push(u.id);
    }
    if (!hiders.length) return false;
    // さらわれた仲間がいれば、その子の声と名前で（本物の SOS と、どちらが本物か分からない。2026-12-03）
    const mimicId = Object.entries(this.save.currentRun.companions ?? {}).find(([, s]) => s?.status === 'RESCUE')?.[0] ?? null;
    const adv = mimicId ? { name: COMPANIONS[mimicId].name, sex: 'girl', companion: mimicId } : ADVENTURERS.length ? pick(ADVENTURERS) : { name: '冒険者', sex: 'man' };
    const turn = ex.turnCount ?? 0;
    ex.fakeSos = { x: spot.x, y: spot.y, name: adv.name ?? '冒険者', sex: adv.sex ?? 'man', companion: adv.companion ?? null, vigor: 0.3 + Math.random() * 0.3, by: planter.id, hiders, born: turn, until: turn + (C.ttl ?? 24) };
    this.fakeSosCall(ex.fakeSos, true);
    ex.applyHiding?.();
    ex.refresh?.();
    return true;
  },

  /** 声：その方角から「たすけて」 */
  fakeSosCall(f, first = false) {
    const voice = (f.companion && pick(COMPANIONS[f.companion]?.lines?.rescueCall)) || pick(SOS_LINES);
    this.emit('se', { id: 'mimicCall', tx: f.x, ty: f.y, gain: first ? 0.9 : 0.6 });
    const hero = this.exp.hero;
    const dx = f.x - hero.tx;
    const dir = Math.abs(dx) > Math.abs(f.y - hero.ty) ? (dx > 0 ? '右' : '左') : f.y < hero.ty ? '奥' : '手前';
    if (first) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x + (dx > 0 ? 160 : -160), y: this.head(hero).y - 40, text: `「${voice}」`, color: '#ffffff', size: 18, life: 2.0, rise: 4 });
      this.emit('log', 'girlNote', { text: `${dir}のほうで、${f.name}が助けを呼んでいる……「${voice}」（SOS の印）` });
    } else this.emit('log', 'girlNote', { text: `${dir}のほうから、また声が……「${voice}」` });
  },

  /** 飛び出す：隠れていた子たちが、いっせいに */
  fakeSosSpring(f, hiders) {
    const C = LE(this).sos ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    ex.fakeSos = null;
    const T = this.B.tile.size;
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: '……誰も、いない？', color: '#ffd6ec', size: 22, life: 1.2 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 120, text: '罠だった――隠れていた子たちが、飛び出してきた', color: '#ff2d86', size: 24, life: 2.2, wobble: 0.05 });
    this.fx({ type: 'ring', delay: 0.5, ...this.spot(f.x, f.y), r: 80, squash: 0.45, color: '#ff4fa3', width: 5, alpha: 0.9, life: 0.7 });
    this.emit('se', { id: 'noticeSting', delay: 0.5, gain: 1 });
    for (const u of hiders) {
      u.sosHide = false;
      u.hiding = false;
      u.lured = true;
      u.noticed = true;
      u.aware = true;
      for (let i = 0; i < (C.lungeSteps ?? 3) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1; i++) ex.stepToward?.(u);
      u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
      this.fx({ type: 'callout', delay: 0.6, x: this.body(u).x, y: this.head(u).y - 30, text: '！♡', color: this.theme(u).main, size: 30, life: 1.0, rise: 14 });
    }
    const planter = hiders.find((u) => u.id === f.by) ?? hiders[0];
    const bind = (ENEMIES_BY_ID[planter.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]);
    if (bind && chebyshev(planter.tx, planter.ty, hero.tx, hero.ty) <= 1) this.armBind(planter, bind);
    this.handleEvents(this.conditions.addStatus('pinned', C.pinTurns ?? 1), planter, null);
    this.later(0.4, () => { if (!this.defeated) this.gimmickDrain(planter, C.mpRate ?? 0.06, null, '偽の SOS', { noFinish: true, soft: true }); });
    this.later(0.9, () => { if (ex.units.includes(planter)) this.speak(planter, f.companion ? pick([`${COMPANIONS[f.companion].name}の声、似てたでしょ♡ ……本物は、まだあっちで吸われてるよ？`, 'ざんねん、こっちは偽物でした♡ 急がないと、あの子……ふふ', `心配した？ ${COMPANIONS[f.companion].name}なら、もっと甘い声で鳴いてるよ`]) : pick(SOS_SPRING)); });
    this.emit('log', 'girlNote', { text: `偽の SOS だった……${hiders.map((u) => u.name).join('・')}が隠れていて、いっせいに飛び出してきた（${planter.name}に、次の番、拘束される）` });
    ex.applyHiding?.();
    ex.refresh?.();
  },

  /** 時間切れ：声がやむ。隠れていた子は、ふつうに戻る */
  fakeSosEnd(f, hiders) {
    const ex = this.exp;
    ex.fakeSos = null;
    for (const u of hiders) { u.sosHide = false; u.hiding = false; }
    this.emit('log', 'girlNote', { text: `${f.name}の声が、やんだ……（行かなかった）` });
    ex.applyHiding?.();
  },

  /** 隠れている子は、その場で待つ（exploration.actEnemy から）。待つなら true */
  fakeSosHold(e) {
    return Boolean(e.sosHide && this.exp.fakeSos);
  }
};
