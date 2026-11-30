// File: src/battle/combatShots.js
// リアルタイムの遠距離攻撃（2026-11-29。data/girlShots.js）。投げキッスのバニーと同じ流れ：予告 → 飛ぶ → 当たり／外れ。
//   当たった向き（主人公の向きに対して、投げた子がどこにいるか。shotDir）：
//     正面：画面に残るキスマークが大きい／背後：経験値のまき散らしが多い／左右：「耳に弱い」・音がその耳に残る（残響）
//   1 ターンに、リアルタイムの遠距離攻撃を 5 回（balance.shots.collectEvery）受けるたびに、すべての子が、こぼれた雫へ 1 歩寄って拾う
//   スキルウェブで強くなる（battle/skillTree.js の webShot）
//   挟み撃ち（2026-11-29。balance.shots.cross）：反対側の 2 人の弾が、そろって当たる（左右：両耳キス・前後：キスマークとまき散らし）。反対側の子は、合わせて構える
//   2026-11-29 直し：正面・横から当たっても、hitSpillChance でこぼれる／撃つ子が何人もいると、構えの間を空ける（shots.multi）／
//     遠距離攻撃から耳拘束には移らない／当たった向きごとの演出（shotDirShow。正面・背後・左右で、画面の見え方が変わる。札の表示は、やめた）
import { SHOTS } from '../data/girlShots.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { evStepTo } from './girls/girlEvent.js';
import { webShot } from './skillTree.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const OPP = { left: 'right', right: 'left', front: 'back', back: 'front' };

export const shotMethods = {
  /** リアルタイム（girlRealtime から） */
  shotsUpdate(dt) {
    this.shotClock = (this.shotClock ?? 0) + dt;   // 挟み撃ちの「そろって」を見る時計
    const hero = this.exp.hero;
    const shots = (this.exp.shots ??= []);
    // 飛んでいる弾
    for (const s of [...shots]) {
      s.t += dt;
      const u = Math.min(1, s.t / s.dur);
      const D = SHOTS[s.sp];
      // 追いかける（homing）：途中で、主人公のいまのマスへ曲がる（1 マスまで）
      if (s.style === 'homing' && !s.homed && u >= 0.5 && hero && s.grow >= 0.5 && Math.max(Math.abs(hero.tx - s.tx), Math.abs(hero.ty - s.ty)) === 1) {
        s.homed = true;
        s.tx = hero.tx;
        s.ty = hero.ty;
        if (this.exp.map.isVisible(hero.tx, hero.ty)) { const hb0 = this.body(hero); this.fx({ type: 'callout', x: hb0.x, y: this.head(hero).y - 50, text: '曲がった……♡', color: D?.look?.color ?? '#ff9fd0', size: 14, life: 0.8 }); }
      }
      if (D?.se?.fly && !s.sfx && u >= 0.5) { s.sfx = true; this.emit('se', { id: D.se.fly, tx: s.fx + (s.tx - s.fx) * u, ty: s.fy + (s.ty - s.fy) * u, gain: 0.5 }); }
      if (s.t < s.dur) continue;
      shots.splice(shots.indexOf(s), 1);
      const owner = this.exp.units.find((x) => x.id === s.owner && x.hp > 0) ?? null;
      const near = hero && chebyshev(hero.tx, hero.ty, s.tx, s.ty) <= (s.area ?? D?.area ?? 0);
      const calm = this.climax.isAfterglow?.();   // 余韻（2026-11-30）：遠距離攻撃も効かない。ふわっと消える
      if (near && !calm && !this.bound && !this.defeated && !this.solo) this.shotHit(owner, s.sp, s);
      else this.shotMiss(s, { calm: near && calm });
    }
    if (!hero || this.bound || this.solo || this.defeated || this.choice || this.sandwich || this.climax.isClimax() || this.climax.isAfterglow?.()) return;
    // 撃てる子を集める（何人いるかで、間隔を空ける）
    const active = [];
    for (const e of this.exp.units) {
      const D = e.kind === 'enemy' && e.hp > 0 ? SHOTS[e.speciesId] : null;
      if (!D || e.bonding || e.dormant || e.seated || e.caged) continue;
      if (!this.exp.map.isVisible(e.tx, e.ty) || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > D.range) { e.shotTimer = 0; e.shotAim = null; continue; }
      active.push([e, D]);
    }
    // 2026-11-29：撃つ子が何人もいると、ひとりひとりの間隔が少し長くなり、だれかが構えてから gapSec は、ほかの子は構えない（挟み撃ちの構えは別）
    const M = this.B.shots?.multi ?? {};
    const crowd = Math.max(0, active.length - 1);
    const floorMul = this.floorCfg?.()?.shotEveryMul ?? 1;
    const crowdMul = Math.min(M.everyMax ?? 1, 1 + (M.everyPer ?? 0) * crowd);
    const gap = crowd ? (M.gapSec ?? 0) * floorMul : 0;
    for (const [e, D] of active) {
      const W = webShot(this.p, e.speciesId, this.B);
      if (e.shotAim != null) {
        e.shotAim -= dt;
        if (e.shotAim > 0) continue;
        e.shotAim = null;
        this.shotLaunch(e, D, W);
        continue;
      }
      e.shotTimer = (e.shotTimer ?? Math.random() * D.everySec) + dt;
      if (e.shotTimer < D.everySec * W.every * floorMul * crowdMul) continue;   // 特別な階「投げキッスの雨」は、短い間隔
      if (gap && this.shotClock - (this.shotLastAimAt ?? -1e9) < gap) continue;   // ほかの子が構えたばかり：待つ（時計は、そのまま）
      this.shotLastAimAt = this.shotClock;
      e.shotTimer = 0;
      e.shotAim = D.aimSec;
      e.shotTarget = { x: hero.tx, y: hero.ty };
      // 予告：きらっと光る（ビームは、狙いの線）
      const b = this.body(e);
      const col = D.look.color;
      this.fx({ type: 'ring', x: b.x, y: this.head(e).y + 8, r: 16 * (D.look.size ?? 1), color: col, width: 3, alpha: 0.9, life: D.aimSec });
      this.fx({ type: 'burst', x: b.x, y: this.head(e).y + 8, shapes: ['heart'], colors: [col, '#ffffff'], count: 6, speed: [20, 50], size: [4, 7], life: D.aimSec, glow: true });
      if (D.kind === 'beam') {
        const T = this.B.tile.size;
        this.fx({ type: 'telegraph', from: { x: b.x, y: this.head(e).y + 10 }, to: { x: hero.tx * T + T / 2, y: hero.ty * T + T / 2 }, color: col, width: 4, alpha: 0.7, life: D.aimSec });
        if (D.se.aim) this.emit('se', { id: D.se.aim, tx: e.tx, ty: e.ty, gain: 0.7 });
      }
      this.shotCrossSync(e, D);   // 反対側の子が、合わせて構える（挟み撃ち）
    }
  },

  /** 挟み撃ちの構え（2026-11-29）：構えた子の反対側にいる、撃てる子が、syncChance で合わせて構える（同じころに当たるように）。予告を出す */
  shotCrossSync(e, D) {
    const C = this.B.shots?.cross;
    const hero = this.exp.hero;
    const de = this.shotDir(e);
    if (!C || !de || e.crossSynced || Math.random() >= C.syncChance) return null;
    const o = this.exp.units.find((u) => {
      const Do = u !== e && u.kind === 'enemy' && u.hp > 0 ? SHOTS[u.speciesId] : null;
      return Do && u.shotAim == null && !u.bonding && !u.dormant && !u.seated && !u.caged && this.exp.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= Do.range && this.shotDir(u) === OPP[de];
    });
    if (!o) return null;
    const Do = SHOTS[o.speciesId];
    const arrive = D.aimSec + Math.max(1, Math.hypot(hero.tx - e.tx, hero.ty - e.ty)) / D.speedTiles;
    o.shotAim = Math.max(0.15, arrive - Math.max(1, Math.hypot(hero.tx - o.tx, hero.ty - o.ty)) / Do.speedTiles);
    o.shotTimer = 0;
    o.shotTarget = { x: hero.tx, y: hero.ty };
    o.crossSynced = true;
    this.later(o.shotAim + 0.1, () => { o.crossSynced = false; });
    const hb = this.body(hero);
    const T = this.B.tile.size;
    const ob = this.body(o);
    const side = de === 'left' || de === 'right';
    this.fx({ type: 'ring', x: ob.x, y: this.head(o).y + 8, r: 16 * (Do.look.size ?? 1), color: Do.look.color, width: 3, alpha: 0.9, life: o.shotAim });
    for (const u of [e, o]) { const ub = this.body(u); this.fx({ type: 'telegraph', from: { x: ub.x, y: this.head(u).y + 10 }, to: { x: hero.tx * T + T / 2, y: hero.ty * T + T / 2 }, color: '#ff4fa3', width: 3, alpha: 0.6, life: Math.min(1.2, o.shotAim + 0.2) }); }
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: side ? '挟み撃ち……左右から、狙われている' : '挟み撃ち……前と後ろから、狙われている', color: '#ff4fa3', size: 19, life: 1.4, wobble: 0.08 });
    this.emit('se', { id: 'warning', gain: 0.5 });
    if (Math.random() < 0.5) this.speak(o, side ? 'こっちからも♡ ……逃げ場、ないよ？' : 'うしろも、がら空き♡');
    return o;
  },

  /**
   * 挟み撃ち（2026-11-29。shotDirFx から）：反対側の別の子の弾が、windowSec 秒のうちに当たっていたら、挟み撃ち。
   * @returns {string|null} 'ears'（左右：両耳キス）・'frontBack'（前後）・null
   */
  shotCross(e, dir, kind) {
    const C = this.B.shots?.cross;
    if (!C || !e || !dir) return null;
    const now = this.shotClock ?? 0;
    const last = this.shotLastHit;
    this.shotLastHit = { dir, at: now, id: e.id };
    if (!last || last.id === e.id || now - last.at > C.windowSec || OPP[last.dir] !== dir) return null;
    this.shotLastHit = null;   // 1 組で 1 回
    const other = this.exp.units.find((u) => u.id === last.id && u.hp > 0) ?? null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const S = this.B.shots ?? {};
    const ears = dir === 'left' || dir === 'right';
    this.save.currentRun.crossHits = (this.save.currentRun.crossHits ?? 0) + 1;
    // 我慢を、多く吸う（2 人ぶん。果てない）
    for (const u of [e, other]) {
      const D = u ? SHOTS[u.speciesId] : null;
      if (u && D) this.gimmickDrain(u, D.mpRate * (C.drainMul - 1), D.attr, '挟み撃ち', { noFinish: true });
    }
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.28, mode: 'edge', life: 1.4, inSec: 0.05 });
    this.fx({ type: 'shake', power: 1.2 });
    if (ears) {
      // 両耳キス：耳に、とても弱くなる・左右の耳に、かわるがわる音が残る
      this.gainWeakness('ear', (S.sideEarPct ?? 2) * C.earMul, { delay: 0.5 });
      for (let i = 0; i < 8; i++) this.emit('se', { id: 'lipSmack', ear: i % 2 ? 'R' : 'L', delay: 0.3 + 0.24 * i, gain: 0.7 / (1 + i * 0.35) });   // 左右の耳に、かわるがわる（その耳だけ）
      this.emit('se', { id: 'kissLayer', ear: 'L', delay: 0.1, gain: 0.9, params: { double: true } });
      this.emit('se', { id: 'kissLayer', ear: 'R', delay: 0.16, gain: 0.9, params: { double: true } });
      this.fx({ type: 'callout', x: hb.x - 80, y: hy - 30, text: '♡', color: '#ff4fa3', size: 34, life: 1.4, rise: 14 });
      this.fx({ type: 'callout', x: hb.x + 80, y: hy - 30, text: '♡', color: '#ff4fa3', size: 34, life: 1.4, rise: 14 });
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 160, text: '両耳キス♡ ……左右から、挟まれた', color: '#ff4fa3', size: 28, life: 2.2, wobble: 0.12 });   // 耳拘束には移らない（2026-11-29）
      if (other) this.later(0.5, () => { if (this.exp.units.includes(other)) this.speak(other, 'こっちの耳にも、ちゅっ♡'); });
      this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, 'こっちからも、ちゅっ♡ ……どっちの耳が、気持ちいい？'); });
      this.emit('log', 'girlNote', { text: `挟み撃ち：${other?.name ?? 'だれか'}と${e.name}に、左右からそろって当てられた（両耳キス。耳にとても弱くなる・我慢を多く吸われた）` });
    } else {
      // 前後から：顔いっぱいのキスマークと、背中からのまき散らし
      this.emit('screenKissMark', { n: 2, scale: C.markScale });
      this.spillFrom?.(e, C.spill, { label: '前と後ろから……挟まれて、こぼれた', log: `挟み撃ち：前と後ろから、そろって当てられて、経験値がこぼれた` });
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 160, text: '前と後ろから……挟み撃ち♡', color: '#ff4fa3', size: 28, life: 2.2, wobble: 0.12 });
      this.later(0.7, () => { if (this.exp.units.includes(e)) this.speak(e, '前も、うしろも……ぜんぶ、わたしたちの♡'); });
      this.emit('log', 'girlNote', { text: `挟み撃ち：${other?.name ?? 'だれか'}と${e.name}に、前と後ろからそろって当てられた（大きなキスマーク・経験値がこぼれた）` });
    }
    void kind;
    return ears ? 'ears' : 'frontBack';
  },

  /** 撃つ（予告のあと。ビームは予告した場所へ、ほかは、いまの主人公のマスへ） */
  shotLaunch(e, D, W) {
    const hero = this.exp.hero;
    const to = D.kind === 'beam' && e.shotTarget ? e.shotTarget : { x: hero.tx, y: hero.ty };
    const g = W?.grow ?? 0;
    const style = D.grow;
    // 育ち方：大きさ・当たる範囲
    const size = style === 'size' ? 1 + 0.5 * g : 1;
    const area = (D.area ?? 0) + (style === 'size' && g >= 1.2 ? 1 : 0) + (style === 'area' ? 1 + (g >= 1 ? 1 : 0) : 0) * (g >= 0.3 ? 1 : 0);
    const shot = (tx, ty) => {
      const dist = Math.max(1, Math.hypot(tx - e.tx, ty - e.ty));
      (this.exp.shots ??= []).push({ owner: e.id, sp: e.speciesId, fx: e.tx, fy: e.ty, tx, ty, t: 0, dur: dist / D.speedTiles, power: W?.power ?? 1, grow: g, style, size, area });
    };
    shot(to.x, to.y);
    // 数が増える（volley）：2 つ目からは、主人公のまわりのマスへ
    if (style === 'volley') {
      const n = Math.min(3, 1 + Math.floor(g / 0.6));
      const around = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.exp.map.isWalkable(to.x + dx, to.y + dy)) around.push({ x: to.x + dx, y: to.y + dy });
      around.sort(() => Math.random() - 0.5);
      for (let i = 1; i < n && around[i - 1]; i++) shot(around[i - 1].x, around[i - 1].y);
    }
    // 2 連射（double）：もう一度、すぐに構える（よけた先を狙い直す）
    if (style === 'double' && g >= 0.6 && !e.shotSecond) {
      e.shotSecond = true;
      e.shotAim = 0.6;
      this.later(0.05, () => { e.shotTarget = { x: hero.tx, y: hero.ty }; });
      const b = this.body(e);
      const T = this.B.tile.size;
      this.later(0.3, () => { if (this.exp.units.includes(e)) this.fx({ type: 'telegraph', from: { x: b.x, y: this.head(e).y + 10 }, to: { x: hero.tx * T + T / 2, y: hero.ty * T + T / 2 }, color: D.look.color, width: 4, alpha: 0.7, life: 0.4 }); });
    } else e.shotSecond = false;
    this.emit('anim', { unit: e, tag: 'attack_down' });
    this.emit('se', { id: D.se.throw, tx: e.tx, ty: e.ty, gain: 0.85 });
    if (Math.random() < 0.35 && D.lines?.throw) this.speak(e, pick(D.lines.throw));
  },

  /**
   * 遠距離攻撃を持つ子の移動を、控えめに（2026-11-29。balance.shots.move）：
   *   射程の内側（となりより遠い）：inRangeHold の確率で、その場にとどまって撃つ／射程の外：outRangeHold の確率で、その番は歩かない
   *   拘束に加わりに来る動き（拘束中の番）には効かない。true：この番は歩かない（主人公のほうを向く）
   */
  shooterRest(e, dist) {
    const D = SHOTS[e?.speciesId];
    const M = this.B.shots?.move;
    if (!D || !M || dist <= 1 || this.bound) return false;
    const hold = dist <= D.range ? M.inRangeHold : M.outRangeHold;
    if (Math.random() >= hold) return false;
    e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    return true;
  },

  /** 外れた：ふわっと消える */
  //   calm：余韻のあいだに届いた（2026-11-30）：主人公の手前で、ほどけて消える
  shotMiss(s, { calm = false } = {}) {
    const D = SHOTS[s.sp];
    const T = this.B.tile.size;
    if (!this.exp.map.isVisible(s.tx, s.ty)) return;
    if (calm) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['dot', 'heart'], colors: ['#cfe6ff', '#ffffff'], count: 8, speed: [10, 40], size: [2, 5], life: 0.9, gravity: -20 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 30, r: 40, color: '#cfe6ff', width: 2, alpha: 0.6, life: 0.6 });
      return;
    }
    this.fx({ type: 'burst', x: s.tx * T + T / 2, y: s.ty * T + T / 2, shapes: ['heart', 'dot'], colors: [D?.look?.color ?? '#ff7ab8', '#ffffff'], count: 8, speed: [20, 60], size: [3, 6], life: 0.5 });
  },

  /** 当たった：我慢（果てない）・演出・向きの効果・5 回で回収 */
  shotHit(e, sp, s) {
    const D = SHOTS[sp];
    if (!D) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = D.look.color;
    const S = this.B.shots ?? {};
    if (e) this.gimmickDrain(e, D.mpRate * (s?.power ?? 1), D.attr, D.label, { noFinish: true });
    const big = (D.look.size ?? 1) * (s?.size ?? 1);
    if (e) this.fx({ type: 'beam', from: { x: this.body(e).x, y: this.head(e).y + 8 }, to: { x: hb.x, y: hy + 6 }, color: col, width: D.kind === 'beam' ? 12 : 5, life: D.kind === 'beam' ? 0.5 : 0.3 });
    this.fx({ type: 'burst', x: hb.x, y: hy + 4, shapes: D.kind === 'kiss' ? ['lips', 'heart'] : D.kind === 'breath' ? ['bubble', 'dot', 'heart'] : ['heart', 'heartLine', 'star'], colors: [col, '#ffffff', D.look.trail], count: Math.round(16 * big), speed: [50, 150 * big], size: [5, 10 * big], life: 0.8, gravity: -40, glow: true });
    this.fx({ type: 'ring', x: hb.x, y: hy + 4, r: 34 * big, color: col, width: 4, alpha: 0.9, life: 0.6 });
    if (D.kind === 'breath') this.fx({ type: 'wash', color: col, alpha: 0.18, mode: 'full', life: 1.0, inSec: 0.1 });
    if (D.kind === 'breath') this.fx({ type: 'breathFog', k: 0.9 });   // 吐息の曇り（2026-11-30）
    if (D.kind === 'beam') this.fx({ type: 'flash', color: col, alpha: 0.25 });
    if (big >= 2) this.fx({ type: 'shake', power: 1.2 });
    const ear = this.shotEarOf(e);   // 左右から：その耳からだけ（2026-11-29）
    const at = ear ? { ear } : e ? { tx: e.tx, ty: e.ty } : {};
    this.emit('se', { ...at, id: pick(D.se.hit), gain: 0.85 + 0.15 * big });
    if (e && Math.random() < 0.3 && D.lines?.hit) this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(D.lines.hit)); });
    const dir = this.shotDirFx(e, D.kind, { seId: D.se.hit[0], color: col, scale: s?.size ?? 1, echo: s?.style === 'echo' ? 1 + (s.grow ?? 0) : 1 });
    // 2026-11-29：正面・横から当たっても、ときどき、こぼれる（背後は、shotDirFx で必ず多く）
    if (e && dir && dir !== 'back' && !this.defeated && Math.random() < (S.hitSpillChance ?? 0)) {
      this.spillFrom?.(e, S.hitSpill ?? 1, { noCallout: true, log: `${D.label}が当たって、経験値がこぼれた` });
    }
    this.shotCount();
  },

  /**
   * 当たった向きごとの演出（2026-11-29。札の表示のかわり）。文字は出さず、画面の見え方で、どこから当たったかを伝える
   *   正面：画面全体に桃色の光と集中線、顔いっぱいのハートと唇の輪（キスマークは shotDirFx）
   *   背後：画面の下から紫の気配・背中側から噴き出す粒・ぞくっと震える輪・揺れ・主人公がびくっ
   *   左右：その側の画面のふちだけ桃色に染まる・その耳の位置に唇の粒と、耳に残る音に合わせて広がる輪・その側にキスマーク
   */
  shotDirShow(e, dir, { color = '#ff4f7a', scale = 1, echo = 1, times = 3 } = {}) {
    const hero = this.exp.hero;
    if (!hero || !dir) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const k = Math.min(1.6, scale);
    if (dir === 'front') {
      this.fx({ type: 'flash', color, alpha: 0.22 + 0.08 * k, life: 0.3 });
      this.fx({ type: 'speedLines', color: '#ffd6ec', count: 40, alpha: 0.5, life: 0.4 });
      this.fx({ type: 'wash', color, alpha: 0.14 + 0.05 * k, mode: 'full', life: 0.7, inSec: 0.03 });
      this.fx({ type: 'ring', x: hb.x, y: hy + 2, r: 90 * k, color, width: 7, alpha: 0.9, life: 0.45 });
      this.fx({ type: 'ring', delay: 0.08, x: hb.x, y: hy + 2, r: 150 * k, color: '#ffffff', width: 3, alpha: 0.6, life: 0.5 });
      this.fx({ type: 'burst', x: hb.x, y: hy + 2, shapes: ['lips', 'heart'], colors: [color, '#ffffff', '#ffd6ec'], count: Math.round(22 * k), speed: [120, 260], size: [7, 14], life: 0.7, gravity: 0, glow: true });
      this.fx({ type: 'shake', power: 0.7 });
    } else if (dir === 'back') {
      const d = hero.dir ?? { dx: 0, dy: 1 };
      const bx = hb.x - (d.dx || 0) * 34;
      const by = hb.y - 20 - (d.dy || 0) * 24;
      this.fx({ type: 'wash', color: '#8a3dff', alpha: 0.3, mode: 'bottom', life: 1.0, inSec: 0.04 });
      this.fx({ type: 'wash', color, alpha: 0.12, mode: 'edge', life: 0.8, inSec: 0.05 });
      this.fx({ type: 'burst', x: bx, y: by, shapes: ['heart', 'dot', 'bubble'], colors: [color, '#c070ff', '#ffffff'], count: Math.round(20 * k), speed: [90, 220], size: [4, 10], life: 0.75, gravity: 260, glow: true });
      for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: 0.06 * i, x: hb.x, y: hb.y - 18, r: 40 + 22 * i, squash: 0.7, color: i % 2 ? '#c070ff' : color, width: 3, alpha: 0.8 - 0.2 * i, life: 0.35 });   // ぞくっ
      this.fx({ type: 'shake', power: 1.1 });
      this.emit('anim', { unit: hero, tag: 'hit' });
    } else {
      const ear = this.shotEarOf(e) ?? (dir === 'right' ? 'R' : 'L');
      const sx = ear === 'R' ? 1 : -1;
      const ex = hb.x + sx * 22;
      const ey = hy + 6;
      this.fx({ type: 'wash', color, alpha: 0.34, mode: ear === 'R' ? 'right' : 'left', life: 1.1, inSec: 0.03 });
      this.fx({ type: 'burst', x: ex, y: ey, shapes: ['lips', 'heart'], colors: [color, '#ffd6ec', '#ffffff'], count: Math.round(14 * k), speed: [40, 140], size: [5, 10], life: 0.7, gravity: -20, glow: true });
      for (let i = 0; i < times; i++) this.fx({ type: 'ring', delay: 0.35 + 0.38 * i, x: ex, y: ey, r: 26 + 10 * i * Math.min(1.5, echo), color, width: 3, alpha: 0.8 / (1 + 0.5 * i), life: 0.45 });   // 耳に残る音に合わせて
      this.emit('earKissMark', { side: ear });   // その側の画面に、キスマーク
      this.fx({ type: 'shake', power: 0.5 });
    }
  },

    /** 左右から当たった：音を鳴らす耳（'L'・'R'。画面に見えている側。真上・真下なら、主人公の向きの左右）。前後なら null */
  shotEarOf(e) {
    const dir = this.shotDir(e);
    if (dir !== 'left' && dir !== 'right') return null;
    const hero = this.exp.hero;
    const sx = e && e.tx !== hero.tx ? Math.sign(e.tx - hero.tx) : dir === 'right' ? 1 : -1;
    return sx > 0 ? 'R' : 'L';
  },

  /**
   * 当たった向き：主人公の向きに対して、投げた子がどこにいるか（front・back・left・right）。e が無ければ null
   */
  shotDir(e) {
    const hero = this.exp.hero;
    if (!e || !hero) return null;
    const vx = e.tx - hero.tx;
    const vy = e.ty - hero.ty;
    const len = Math.hypot(vx, vy) || 1;
    const d = hero.dir ?? { dx: 0, dy: 1 };
    const dl = Math.hypot(d.dx, d.dy) || 1;
    const dot = (vx * d.dx + vy * d.dy) / (len * dl);
    if (dot > 0.5) return 'front';
    if (dot < -0.5) return 'back';
    return d.dx * vy - d.dy * vx > 0 ? 'right' : 'left';
  },

  /** 向きの効果（リアルタイムの遠距離攻撃・投げキッスのバニー） */
  shotDirFx(e, kind, { seId = 'kissLayer', color = '#ff4f7a', scale = 1, echo = 1 } = {}) {
    const S = this.B.shots ?? {};
    const dir = this.shotDir(e);
    if (!dir) return dir;
    let times = 0;
    if (dir === 'front') {
      // 正面：画面に、大きなキスマーク
      this.emit('screenKissMark', { n: scale >= 1.5 ? 2 : 1, scale: (S.frontMarkScale ?? 1.8) * scale });   // 育って大きい唇は、さらに大きく・多く
    } else if (dir === 'back') {
      // 背後：まき散らしが多い
      this.spillFrom?.(e, S.backSpill ?? 2, { noCallout: true, log: `背後から${kind === 'beam' ? '撃たれて' : '当たって'}、経験値がこぼれた` });
    } else {
      // 左右：耳に弱い・音がその耳に残る（残響）
      this.gainWeakness('ear', (S.sideEarPct ?? 2) * echo, { delay: 0.6 });
      const ear = this.shotEarOf(e);   // 見えている側の耳から・その耳だけ（2026-11-29）
      times = 3 + Math.round(2 * (echo - 1));   // 耳に残る（echo：悪魔の投げキッスは、もっと長く）
      for (let i = 0; i < times; i++) this.emit('se', { id: seId === 'kissLayer' ? 'lipSmack' : seId, ear, delay: 0.35 + 0.38 * i, gain: 0.55 / (1 + i * 0.7) });
    }
    this.shotDirShow(e, dir, { color, scale, echo, times });   // 向きごとの演出（2026-11-29）
    this.shotCross(e, dir, kind);   // 挟み撃ち（2026-11-29）
    return dir;
  },

    /** 1 ターンに受けた数を数える。collectEvery 回ごとに、みんなが雫へ 1 歩 */
  //   戻り値：次に、みんなが動くまで、あと何回（0：いま動いた）。quiet：知らせ（callout）を出さない（札に書く）
  shotCount({ quiet = false } = {}) {
    const S = this.B.shots ?? {};
    const every = S.collectEvery ?? 5;
    const turn = this.exp.turnCount ?? 0;
    if (this.shotTurn !== turn) { this.shotTurn = turn; this.shotTurnHits = 0; }
    this.shotTurnHits = (this.shotTurnHits ?? 0) + 1;
    if (this.shotTurnHits % every === 0) { this.shotCollectStep({ quiet }); return 0; }
    return every - (this.shotTurnHits % every);
  },

  /** すべての子が、こぼれた雫へ 1 歩寄って拾う */
  shotCollectStep({ quiet = false } = {}) {
    const S = this.B.shots ?? {};
    const list = this.spills?.() ?? [];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: 'collectStir', gain: 0.8 });   // みんなが、こぼれへ寄っていく（2026-11-29）
    if (!quiet) this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: `遠くから ${S.collectEvery ?? 5} 回……みんなが、こぼれを拾いに動く`, color: '#ffd6ec', size: 18, life: 1.8, wobble: 0.06 });
    if (!list.length) return 0;
    let n = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || u.bonding || u.dormant || u.seated || u.caged) continue;
      if (this.bound?.binders.some((b) => b.unit === u)) continue;
      const t = this.spills().filter((s) => chebyshev(s.x, s.y, u.tx, u.ty) <= (S.collectRange ?? 12))
        .sort((a, b) => chebyshev(a.x, a.y, u.tx, u.ty) - chebyshev(b.x, b.y, u.tx, u.ty))[0];
      if (t && evStepTo(this, u, t)) n += 1;
    }
    this.spillPickTurn?.();
    if (n) this.emit('log', 'girlNote', { text: `リアルタイムの攻撃を 1 ターンに ${S.collectEvery ?? 5} 回受けた……${n} 人が、こぼれた雫へ 1 歩寄った` });
    return n;
  }
};
