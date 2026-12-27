// File: src/battle/combatTrapHarvest.js
// Combat のメソッド群（2026-12-01。数値は balance.trapHarvest）：罠の作り直し・口づけの像・おっぱいダイブ
//   罠は「かかった → そのまま収穫される」流れにする（前は、一時状態が付くだけで、負けのきっかけになりにくかった）
//     ハートの檻：cageSec 秒（リアルタイム）閉じこめられる。動けない。檻のまわりからハートの弾が飛んでくる（我慢が尽きると、その子のシーン）
//     蜜壺の穴：はまって動けない。はまっているあいだ、毎ターンこぼれ、いちばん近い子たちが拾いに来る
//     引き寄せの鎖：いちばん近い子と鎖でつながる。毎ターン 1 マス、その子へ引き寄せられ、となりまで来ると、そのまま拘束
//     宴の呼び鈴：階じゅうに知られ、女の子が summon 人、すぐそばに呼ばれる
//     魅了の罠：くらっとして、いちばん近い子が背中に回りこむ
//     見せつけの鏡：弱いところを映され、その部位に「弱い」が刻まれる（いつまでも残る）
//     ぬるぬるの道：いちばん近い子へ向かって、まっすぐ床がぬるぬるに（踏むと、その子の胸へ滑りこむ）
//   どの罠も、かかった瞬間は大きく見せる（床に大きな印・二重の輪・名札・音）。画面は揺らさない・点滅させない
//   口づけの像：部屋に立つ像。まっすぐ（縦・横・斜め）range マス以内に入ると、構えてから投げキッスを撃つ（リアルタイム）。
//     まわり buffRange マスの女の子は、技が強くなる。叩くと（hp 回で壊れる）、近くの子が気づく
//   おっぱいダイブ：ぬるぬる床で滑った先に女の子がいると、胸に飛びこんで、そのまま胸で拘束される
import { chebyshev } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';
import { ATTRS } from '../data/enemies.js';
import { pick, nowSec } from '../core/util.js';

/** ここで効き目を決める罠（combatFloorTraps は、ここに無い罠だけ、いつもの効き目） */
export const HARVEST_TRAP_IDS = new Set(['heartCage', 'pitfall', 'heartShackle', 'alarmBell', 'charmTrap', 'mirrorHall', 'slickFloor', 'warp', 'summonCircle']);

const H = (c) => c.B.trapHarvest ?? {};
const liveGirls = (c) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant);
const nearestGirl = (c, x, y, max = Infinity) => liveGirls(c)
  .filter((u) => chebyshev(u.tx, u.ty, x, y) <= max)
  .sort((a, b) => chebyshev(a.tx, a.ty, x, y) - chebyshev(b.tx, b.ty, x, y))[0] ?? null;

export const trapHarvestMethods = {
  // ================= かかった瞬間の演出（大きく） =================
  trapCaughtFx(def, sub = '') {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = def.color ?? '#ff4fa3';
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 40, style: 'heart', color: col, sub: '#ffffff', r: 110, life: 1.6, spin: 2 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y + 20, r: 90, squash: 0.5, color: col, width: 6, alpha: 0.95, life: 0.9 });
    this.fx({ type: 'ring', delay: 0.15, x: hb.x, y: hb.y + 20, r: 180, squash: 0.5, color: '#ffffff', width: 3, alpha: 0.7, life: 1.1 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heartLine', 'star'], colors: [col, '#ffffff', '#ffd6ec'], count: 40, speed: [90, 260], size: [5, 12], life: 1.1, gravity: 120, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: hy - 150, text: `罠！ ${def.icon ?? '♥'} ${def.label}`, color: col, size: 34, life: 2.4, wobble: 0.05 });
    if (sub) this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: hy - 112, text: sub, color: '#fff0f7', size: 19, life: 2.6 });
    this.fx({ type: 'wash', color: col, alpha: 0.26, mode: 'edge', life: 1.2, inSec: 0.05 });
    this.emit('se', { id: 'trapSnap', gain: 1 });
    this.emit('anim', { unit: hero, tag: 'hit' });
  },

  // ================= ハートの檻（リアルタイム） =================
  trapCageStart(def) {
    const C = H(this);
    const hero = this.exp.hero;
    this.save.currentRun.trapCage = { left: C.cageSec ?? 10, total: C.cageSec ?? 10, x: hero.tx, y: hero.ty, timer: 0.6, aim: null };
    for (const u of liveGirls(this)) u.lured = true;
    this.trapCaughtFx(def, `${C.cageSec ?? 10} 秒、閉じこめられた……まわりから、ハートが飛んでくる`);
    this.emit('se', { id: 'cageLock', delay: 0.15, gain: 1 });
    this.emit('log', 'girlNote', { text: `ハートの檻：${C.cageSec ?? 10} 秒（リアルタイム）動けない。檻のまわりからハートの弾が飛んでくる。我慢が尽きると果てる。階じゅうの女の子に、居場所を知られた` });
  },

  trapCaged() {
    const c = this.save.currentRun?.trapCage;
    return Boolean(c && c.left > 0);
  },

  /** 檻のあいだは、歩けない（ターンも進まない）。待つことはできる */
  trapMoveCheck() {
    if (this.trapCaged()) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: `檻から出られない……（あと ${Math.ceil(this.save.currentRun.trapCage.left)} 秒）`, color: '#ff4fa3', size: 16, life: 0.9, rise: 6 });
      this.emit('se', { id: 'cageLock', gain: 0.4 });
      return 'block';
    }
    return null;
  },

  /** リアルタイム（girlRealtime から）：檻の時計・檻の弾・口づけの像 */
  trapRealtime(dt, paused = false) {
    const busy = paused || this.bound || this.solo || this.defeated || this.choice || this.climax?.isClimax?.();
    const cage = this.save.currentRun?.trapCage;
    const hero = this.exp?.hero;
    if (cage && hero && !busy) {
      const C = H(this);
      cage.left -= dt;
      if (cage.left <= 0) {
        this.save.currentRun.trapCage = null;
        const hb = this.body(hero);
        this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heartLine', 'star'], colors: ['#ffffff', '#ff9fd0'], count: 18, speed: [60, 160], size: [4, 8], life: 0.8 });
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: '檻が、ほどけた', color: '#9fe3ff', size: 20, life: 1.4 });
        this.emit('se', { id: 'cageOpen', gain: 0.9 });
      } else if (cage.aim != null) {
        cage.aim -= dt;
        if (cage.aim <= 0) { this.trapCageFire(cage); cage.aim = null; cage.timer = 0; }
      } else {
        cage.timer += dt;
        if (cage.timer >= (C.cageShotEvery ?? 0.9)) {
          // 構え：檻のまわりの 1 点がきらっと光る（そこから飛んでくる）
          const ang = Math.random() * Math.PI * 2;
          const r = C.cageShotDist ?? 3.5;
          cage.from = { x: hero.tx + Math.round(Math.cos(ang) * r), y: hero.ty + Math.round(Math.sin(ang) * r) };
          cage.aim = C.cageAimSec ?? 0.45;
          const T = this.B.tile.size;
          const p = this.spot(cage.from.x, cage.from.y, 20);
          this.fx({ type: 'ring', x: p.x, y: p.y, r: 18, color: '#ff4fa3', width: 3, alpha: 0.9, life: cage.aim });
          this.fx({ type: 'burst', x: p.x, y: p.y, shapes: ['heart'], colors: ['#ff4fa3', '#ffffff'], count: 6, speed: [20, 50], size: [4, 7], life: cage.aim, glow: true });
        }
      }
    } else if (cage && !hero) this.save.currentRun.trapCage = null;
    this.statueRealtime(dt, busy);
  },

  /** 檻の弾：構えた点から、主人公のマスへ。当たった分は、いちばん近い子が吸う。我慢が尽きると、その子のシーン */
  trapCageFire(cage) {
    const hero = this.exp.hero;
    const owner = nearestGirl(this, hero.tx, hero.ty);
    const f = cage.from ?? { x: hero.tx + 3, y: hero.ty };
    const dist = Math.max(1, Math.hypot(hero.tx - f.x, hero.ty - f.y));
    (this.exp.shots ??= []).push({ owner: owner?.id ?? null, sp: 'trapHeart', fx: f.x, fy: f.y, tx: hero.tx, ty: hero.ty, t: 0, dur: dist / (H(this).cageShotSpeed ?? 9), power: 1, grow: 0, style: null, size: 1.2, area: 0, streakK: 0, finish: true, src: f });
    this.emit('se', { id: 'heartPop', tx: f.x, ty: f.y, gain: 0.7 });
  },

  // ================= 1 ターンごと（planIntents から）：蜜壺の穴・引き寄せの鎖 =================
  trapTurn() {
    if (this.defeated || this.solo) return;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const turn = this.exp.turnCount ?? 0;
    const pit = run.trapPit;
    if (pit && pit.until >= turn && !this.bound) {
      const e = nearestGirl(this, hero.tx, hero.ty);
      this.spillFrom?.(e, H(this).pitSpill ?? 1, { near: true, noCallout: true, label: '穴の中で、こぼれた', log: '蜜壺の穴にはまったまま、経験値がこぼれた' });
      liveGirls(this).sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty)).slice(0, 2).forEach((u) => { u.lured = true; });
    } else if (pit) run.trapPit = null;
    const ch = run.trapChain;
    if (!ch) return;
    const e = this.exp.units.find((u) => u.id === ch.by && u.hp > 0);
    if (!e || ch.until < turn || this.bound) { if (!this.bound) run.trapChain = null; return; }
    this.trapChainPull(e);
  },

  /** 鎖で 1 マス引き寄せる。となりまで来たら、そのまま拘束 */
  trapChainPull(e) {
    const hero = this.exp.hero;
    const ex = this.exp;
    const T = this.B.tile.size;
    const hb0 = this.body(hero);
    this.fx({ type: 'beam', from: { x: hb0.x, y: hb0.y - 20 }, to: { x: this.body(e).x, y: this.body(e).y - 20 }, color: '#ffb020', width: 4, life: 0.5 });
    this.emit('se', { id: 'leashTug', gain: 0.9 });
    if (chebyshev(hero.tx, hero.ty, e.tx, e.ty) <= 1) {
      this.save.currentRun.trapChain = null;
      const bind = this.trapBindOf(e);
      this.speak(e, pick(['はい、到着♡ ……鎖の先は、ここでした', 'おかえり♡ 引っぱられるの、いやじゃなかったでしょ？', 'ずるずる来ちゃったね。足、ほとんど踏んばってなかったよ？', 'つかまえた♡ もう、鎖をほどく必要もないね', 'ここまで来たら、あとは捕まるだけ♡']));
      if (bind) this.later(0.3, () => { if (!this.bound && ex.units.includes(e)) this.startBound(e, bind, true); });
      return;
    }
    const sx = Math.sign(e.tx - hero.tx);
    const sy = Math.sign(e.ty - hero.ty);
    const step = [[sx, sy], [sx, 0], [0, sy]].find(([dx, dy]) => (dx || dy) && ex.walk(hero.tx + dx, hero.ty + dy) && !ex.unitAt(hero.tx + dx, hero.ty + dy)
      && climbOk(ex.map, hero.tx, hero.ty, hero.tx + dx, hero.ty + dy));   // 2026-12-12：段差の上へは、引き上げない
    if (!step) return;
    const fx0 = hero.tx;
    const fy0 = hero.ty;
    hero.fromX = fx0;
    hero.fromY = fy0;
    hero.moveTo(fx0 + step[0], fy0 + step[1]);
    hero.glide = { fx: fx0, fy: fy0, at: nowSec(), dur: 0.3 };
    this.fx({ type: 'callout', x: hero.tx * T + T / 2, y: this.head(hero).y - 70, text: `鎖に、引き寄せられる……（${e.name}のほうへ）`, color: '#ffb020', size: 16, life: 1.0, rise: 6 });
    ex.refresh?.();
  },

  /** その子の拘束技（胸の技を優先） */
  trapBindOf(e, prefer = 'bust') {
    const list = ENEMIES_BY_ID[e?.speciesId]?.bindSkills ?? [];
    return list.find((id) => SKILL_DEFS[id]?.attr === prefer) ?? list[0] ?? null;
  },

  // ================= 罠ごとの効き目（combatFloorTraps.triggerFloorTrap から）。true：ここで済んだ =================
  trapHarvestTrigger(t, def) {
    const C = H(this);
    const hero = this.exp.hero;
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    const status = (id, turns) => this.handleEvents(this.conditions.addStatus(id, turns), null, null);
    switch (t.id) {
      case 'heartCage': this.trapCageStart(def); return true;
      case 'pitfall': {
        run.trapPit = { until: turn + (C.pitTurns ?? 3) };
        status('pinned', C.pitTurns ?? 3);
        this.trapCaughtFx(def, `${C.pitTurns ?? 3} ターン抜けない。はまっているあいだ、毎ターンこぼれる`);
        this.spillFrom?.(nearestGirl(this, hero.tx, hero.ty), 1, { near: true, noCallout: true });
        this.lureNearest(2);
        return true;
      }
      case 'heartShackle': {
        const e = nearestGirl(this, hero.tx, hero.ty, C.chainSeek ?? 12);
        if (!e) { status('pinned', 2); this.trapCaughtFx(def, '足枷が、床に食いこんだ'); return true; }
        run.trapChain = { by: e.id, until: turn + (C.chainTurns ?? 5) };
        e.lured = true;
        this.trapCaughtFx({ ...def, label: '引き寄せの鎖' }, `${e.name}と、鎖でつながった……毎ターン引き寄せられ、着いたら拘束`);
        this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['つかまえた♡ ……ほら、こっちにおいで', '鎖、つながっちゃった♡ 一歩ずつ、引き寄せてあげる', 'どこに逃げても、こっちに来るしかないよ？', 'たぐり寄せるの、楽しみ♡ 着いたら、ぎゅってするね', '引っぱったら来ちゃうの？ ふふ、かわいい'])); });
        return true;
      }
      case 'alarmBell': {
        for (const u of liveGirls(this)) u.lured = true;
        let n = 0;
        for (let i = 0; i < (C.alarmSummon ?? 2); i++) {
          const cell = pick(this.freeTilesAround(hero.tx, hero.ty, 2, 3, true) ?? []);
          if (cell && this.trapSpawn(cell.x, cell.y)) n += 1;
        }
        this.trapCaughtFx({ ...def, label: '宴の呼び鈴' }, `階じゅうに知られた……女の子が ${n} 人、すぐそばに呼ばれた`);
        return true;
      }
      case 'charmTrap': {
        status('charmed', 2);
        const e = nearestGirl(this, hero.tx, hero.ty, 12);
        const d = hero.dir ?? { dx: 0, dy: 1 };
        const back = { x: hero.tx - d.dx, y: hero.ty - d.dy };
        const ok = e && this.exp.walk(back.x, back.y) && !this.exp.unitAt(back.x, back.y) && reachOk(this.exp.map, hero.tx, hero.ty, back.x, back.y);   // 2026-12-12：高台の上と下には、置かない
        if (ok) {
          e.moveTo(back.x, back.y);
          e.fromX = back.x;
          e.fromY = back.y;
          e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
          e.lured = true;
          this.exp.refresh?.();
          this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['くらっとしたね♡ ……うしろ、がら空き', 'ふらふら♡ 背中、もらっちゃった', 'はい、うしろ取った♡ 振り向けないでしょ？', '目、回ってるあいだに……ぴったりくっついちゃお', 'だいじょうぶ？ 支えてあげる……うしろから、ね♡'])); });
        }
        this.trapCaughtFx(def, ok ? `くらっとして（2 ターン）……${e.name}に、背中を取られた` : 'くらっとして、2 ターン動けない');
        return true;
      }
      case 'mirrorHall': {
        status('weakExposed', 4);
        const attr = pick(['mouth', 'bust', 'hip', 'foot', 'hand']);
        this.gainWeakness?.(ATTR_WEAKNESS[attr], undefined, { delay: 0.6 });
        this.trapCaughtFx(def, `弱いところを映された……「${ATTRS[attr]?.label ?? attr}に弱い」が刻まれた（ずっと残る）`);
        return true;
      }
      case 'slickFloor': {
        const e = nearestGirl(this, hero.tx, hero.ty, 10);
        const list = this.terrain();
        const put = (x, y) => { if (this.exp.walk(x, y) && !list.some((k) => k.kind === 'slick' && k.x === x && k.y === y)) list.push({ kind: 'slick', owner: null, x, y, turns: C.slickTurns ?? 10, born: turn, label: 'ぬるぬるの道', color: '#9fe3ff', ready: 0 }); };
        put(hero.tx, hero.ty);
        if (e) {
          // 主人公から、その子へ向かって、まっすぐ（一歩踏み出せば、胸まで滑る）
          let x = hero.tx;
          let y = hero.ty;
          for (let i = 0; i < 12 && chebyshev(x, y, e.tx, e.ty) > 1; i++) { x += Math.sign(e.tx - x); y += Math.sign(e.ty - y); put(x, y); }
          e.lured = true;
        } else for (const c of this.freeTilesAround(hero.tx, hero.ty, 1, 2, false).slice(0, 6)) put(c.x, c.y);
        this.exp.refresh?.();
        this.trapCaughtFx(def, e ? `${e.name}のほうへ、まっすぐぬるぬるに……踏み出すと、胸まで滑る` : 'まわりが、ぬるぬるに');
        return true;
      }
      case 'warp': {
        // 女の子がいちばん集まっている所へ
        const spots = (u) => (this.freeTilesAround(u.tx, u.ty, 1, 1, true) ?? []).filter((p) => this.exp.walkableFromHero(p.x, p.y));   // 2026-12-28：閉じた牢の中へは、飛ばさない
        const girls = liveGirls(this).filter((u) => !u.caged && spots(u).length);
        const best = girls.map((g) => ({ g, n: girls.filter((o) => chebyshev(o.tx, o.ty, g.tx, g.ty) <= 3).length })).sort((a, b) => b.n - a.n)[0]?.g;
        const cell = best ? pick(spots(best)) : null;
        if (!cell) return false;
        const from = this.body(hero);
        const fx0 = hero.tx;
        const fy0 = hero.ty;
        hero.moveTo(cell.x, cell.y);
        hero.fromX = cell.x;
        hero.fromY = cell.y;
        for (const g of girls) if (chebyshev(g.tx, g.ty, cell.x, cell.y) <= 4) g.lured = true;
        status('gazeLocked', 1);
        this.exp.refresh?.();
        const D = this.warpVisual?.(hero, fx0, fy0, from, { color: def.color }) ?? 0;   // 2026-12-04：光に溶けて、女の子たちの真ん中に現れる
        this.later(D * 0.62, () => this.trapCaughtFx(def, '女の子たちの、ど真ん中に飛ばされた……'));   // 2026-12-13：現れるころ（combatDomain.warpVisual の IN）
        this.emit('se', { id: 'heroWarp', gain: 0.9 });
        this.later(D * 0.62 + 0.4, () => { if (this.exp.units.includes(best)) this.speak(best, pick(['みんなー♡ ……ごちそうが、飛んできたよ', 'え、自分から来たの？ いらっしゃい♡', 'わぁ、まんなかに落ちてきた♡ 囲んじゃお', 'ちょうど呼ぼうと思ってたの。来てくれて、ありがと♡', 'どっちを向いても、わたしたちだね？'])); });
        return true;
      }
      case 'summonCircle': {
        let n = this.summonByTrap?.() ? 1 : 0;   // 2026-12-12：1 人目は、召喚の子（出せれば）
        for (let i = n; i < (C.summonN ?? 2); i++) {
          const cell = this.exp.hiddenSpawnCell?.(3, 6);
          if (cell && this.trapSpawn(cell.x, cell.y)) n += 1;
        }
        this.trapCaughtFx(def, `女の子が ${n} 人、呼ばれた（居場所を知られている）`);
        return true;
      }
      default: return false;
    }
  },

  // ================= おっぱいダイブ（ぬるぬる床で滑った先に、女の子） =================
  boobDive(e) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    const C = H(this);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `ぬるっ――${e.name}の胸に、飛びこんだ♡`, color: th.main, size: 30, life: 2.2, wobble: 0.06 });
    this.fx({ type: 'burst', x: this.body(e).x, y: this.body(e).y - 30, shapes: ['heart', 'bubble', 'heartLine'], colors: [th.main, '#9fe3ff', '#ffffff'], count: 36, speed: [80, 220], size: [5, 11], life: 1.0, gravity: 80, glow: true });
    this.fx({ type: 'ring', x: this.body(e).x, y: this.body(e).y - 30, r: 80, color: th.main, width: 5, alpha: 0.9, life: 0.8 });
    this.emit('se', { id: 'boobDive', gain: 1 });
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    this.charmStrike?.(e, 'bust', { beats: 2, size: 520, firstBeat: 0.25, power: 2, motion: 'smother', press: 0.3, sound: false });
    this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['あらあら♡ ……自分から飛びこんでくるなんて', 'ぬるぬるのまま、いらっしゃい。もう離さない', 'いい子♡ ……胸の中で、ぜんぶ出していこうね', '止まれなかったの？ それとも、止まらなかったの？', 'すべって来たって言い訳、ちゃんと用意してあげたよ♡', 'むにゅってしたね。……顔、うずめたままでいいよ'])); });
    this.emit('log', 'girlNote', { text: `ぬるぬるの床で滑って、${e.name}の胸に飛びこんでしまった（そのまま胸で拘束される）` });
    const bind = this.trapBindOf(e, 'bust');
    if (bind && !this.bound) this.later(0.9, () => { if (!this.bound && !this.defeated && this.exp.units.includes(e)) this.startBound(e, bind, true, { answer: 'charge', drainMul: C.diveDrainMul ?? 1.3 }); });
    else this.gimmickDrain(e, this.B.signature.terrain.slick.bumpMpRate * 2, 'bust', 'おっぱいダイブ');
  },

  // ================= 口づけの像 =================
  /** その階の像 */
  kissStatues() {
    return [...this.exp.units.filter((u) => u.kind === 'prop' && u.prop?.kissStatue && u.prop.hp > 0), ...(this.exp.mansion?.portraitUnits ?? [])];   // 屋敷の肖像画も（2026-12-01）
  },

  /** 像のまわりの女の子は、技が強い（gimmickPowerMul から）。口づけの痕が多いほど、さらに */
  statuePowerMul(e) {
    const S = H(this).statue ?? {};
    if (!e) return 1;
    return this.kissStatues().some((s) => chebyshev(s.tx, s.ty, e.tx, e.ty) <= (S.buffRange ?? 5)) ? (S.powerMul ?? 1.2) + (S.powerPerMark ?? 0) * this.statueMarks() : 1;
  },

  /** 口づけの痕（2026-12-02）：その階だけの数 */
  statueMarks() {
    const run = this.save?.currentRun;
    const m = run?.statueMark;
    return m && m.floor === run.floor ? m.n : 0;
  },

  /** 口づけの痕を 1 つ増やす：大きな文字・「唇に弱い」（1 つの階で weakFloorMax 回まで） */
  addStatueMark(src = null) {
    const S = H(this).statue ?? {};
    const run = this.save?.currentRun;
    if (!run) return 0;
    if (!run.statueMark || run.statueMark.floor !== run.floor) run.statueMark = { floor: run.floor, n: 0, weak: 0 };
    const M = run.statueMark;
    const max = S.markMax ?? 6;
    const before = M.n;
    M.n = Math.min(max, M.n + 1);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    if (M.n > before) {
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 60, text: M.n >= max ? `口づけの痕で、いっぱい（×${M.n}）` : `口づけの痕 ×${M.n}`, color: '#ff4f7a', size: M.n >= max ? 22 : 17, life: 1.3 });
      this.fx({ type: 'burst', delay: 0.15, x: hb.x, y: hb.y - 36, shapes: ['lips'], colors: ['#ff2d6a', '#ff8fb8'], count: 3 + M.n, speed: [10, 40], size: [6, 10], life: 1.1, gravity: -10, glow: true });
      if (M.n >= max && before < max) this.emit('log', 'girlNote', { text: '体じゅう、口づけの痕だらけ。像の投げキッスが、いちばん重く届く（まわりの子の技も、強い）' });
    }
    if ((S.weakPct ?? 0) > 0 && M.weak < (S.weakFloorMax ?? 4)) {
      M.weak += 1;
      this.gainWeakness?.('mouth', S.weakPct, { delay: 0.5 });
    }
    void src;
    return M.n;
  },

  /** まっすぐ（縦・横・斜め）range マス以内で、あいだに壁が無い */
  statueSees(s, hero) {
    const S = H(this).statue ?? {};
    const dx = hero.tx - s.tx;
    const dy = hero.ty - s.ty;
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    if (d < 1 || d > (S.range ?? 4)) return false;
    // 2026-12-04：肖像画は、絵の向いている正面（南）の扇（左右 45 度）だけ。横や後ろからは撃たれない
    if (s.prop?.portrait) {
      if (dy < 1 || Math.abs(dx) > dy) return false;
      for (let i = 1; i < d; i++) if (!this.exp.map.isWalkable(s.tx + Math.round((dx * i) / d), s.ty + Math.round((dy * i) / d))) return false;
      return this.exp.map.isVisible?.(s.tx, s.ty) ?? true;
    }
    if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return false;
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    for (let i = 1; i < d; i++) if (!this.exp.map.isWalkable(s.tx + sx * i, s.ty + sy * i)) return false;
    return this.exp.map.isVisible?.(s.tx, s.ty) ?? true;
  },

  statueRealtime(dt, busy) {
    const S = H(this).statue ?? {};
    const hero = this.exp?.hero;
    if (!hero) return;
    for (const s of this.kissStatues()) {
      const P = s.prop;
      if (busy || this.portraitKiss || !this.statueSees(s, hero)) { P.aim = null; P.t = Math.min(P.t ?? 0, (S.every ?? 2.4) * 0.6); continue; }
      if (P.aim != null) {
        P.aim -= dt;
        if (P.aim > 0) continue;
        P.aim = null;
        this.statueFire(s);
        continue;
      }
      P.t = (P.t ?? 0) + dt;
      if (P.t < (S.every ?? 2.4)) continue;
      P.t = 0;
      P.aim = S.aimSec ?? 0.6;
      P.target = { x: hero.tx, y: hero.ty };
      const b = this.statueMouth(s);   // 2026-12-03：像の唇・肖像画の口もとから（前は体の真ん中で、台の上では大きくずれていた）
      this.fx({ type: 'ring', x: b.x, y: b.y, r: 20, color: '#ff4f7a', width: 4, alpha: 0.95, life: P.aim });
      this.fx({ type: 'burst', x: b.x, y: b.y, shapes: ['lips', 'heart'], colors: ['#ff4f7a', '#ffffff'], count: 8, speed: [20, 50], size: [4, 8], life: P.aim, glow: true });
      this.fx({ type: 'telegraph', from: b, to: this.spot(hero.tx, hero.ty, 46), color: '#ff4f7a', width: 4, alpha: 0.75, life: P.aim });
      this.fx({ type: 'glyph', ...this.spot(hero.tx, hero.ty), style: 'heart', r: 34, color: '#ff4f7a', sub: '#ffffff', life: P.aim, spin: 1 });   // 落ちる先：よけられるように（2026-12-02）
      this.emit('se', { id: 'kissLayer', tx: s.tx, ty: s.ty, gain: 0.5 });   // ちゅ、と唇を尖らせる音
    }
  },

  /** 像の唇・肖像画の口もとの高さ（ui/statue3d.js・ui/mansion3d.js の絵と同じ）。dy：マスの真ん中から南へ（マス） */
  statueMouthAt(s) {
    return s.prop?.portrait ? { up: 92, dy: 0.5 } : { up: 108, dy: 10 / 64 };
  },

  statueMouth(s) {
    const M = this.statueMouthAt(s);
    return this.spot(s.tx, s.ty, 0, M.dy, M.up);   // 像・絵は立体なので、立体の高さで
  },

  statueFire(s) {
    const S = H(this).statue ?? {};
    const to = s.prop.target ?? { x: this.exp.hero.tx, y: this.exp.hero.ty };
    const owner = nearestGirl(this, s.tx, s.ty, S.ownerRange ?? 10);
    const dist = Math.max(1, Math.hypot(to.x - s.tx, to.y - s.ty));
    const marks = this.statueMarks();
    const hero = this.exp.hero;
    (this.exp.shots ??= []).push({ owner: owner?.id ?? null, sp: 'statueKiss', fx: s.tx, fy: s.ty, tx: to.x, ty: to.y, t: 0, dur: dist / (S.speed ?? 5), power: 1 + (S.markMul ?? 0) * marks, grow: 0, style: null, size: 1.1 + 0.08 * marks, area: 0, streakK: 0, finish: true, src: { x: s.tx, y: s.ty }, h0: this.statueMouthAt(s).up, fdy: this.statueMouthAt(s).dy,
      heroFrom: hero ? { x: hero.tx, y: hero.ty } : null, aimSec: S.aimSec ?? 0.6 });   // 2026-12-14：自分から当たったか（combatShots.shotSelfHit）を見るため   // 唇から飛び出す（ui/dungeonView.js の drawShots）
    this.emit('se', { id: 'statueKiss', tx: s.tx, ty: s.ty, gain: 0.9 });
  },

  /** 像の投げキッスが当たった（combatShots.shotHit から）：痕 +1・近くの子が寄ってくる・痕がいっぱいなら、こぼれる */
  statueKissHit(e, s) {
    const S = H(this).statue ?? {};
    this.portraitKissNote?.(s);   // 2026-12-14：肖像画の投げキッスを、わざと受けた（combatPortraitKiss.js）
    const n = this.addStatueMark(s);
    // 2026-12-06：落ちる先が見えているのに、よけない（続けて当たる）：自分から負けに向かった（堕ち度・仲間の声）
    const run = this.save?.currentRun;
    if (run) {
      run.statueStay = (run.statueStay ?? 0) + 1;
      if (run.statueStay >= (S.stayFrom ?? 2)) {
        this.selfLoss?.((this.B.fall?.selfPts ?? 2) * (S.stayK ?? 0.5), 'statue');
        const hb0 = this.body(this.exp.hero);
        if (run.statueStay === (S.stayFrom ?? 2)) this.fx({ type: 'callout', delay: 0.5, x: hb0.x, y: this.head(this.exp.hero).y - 96, text: '（よけられたのに……また、受けてしまった）', color: '#ff9fd0', size: 15, life: 1.6, rise: 6 });
      }
    }
    this.emit('screenKissMark', { n: n >= (S.markMax ?? 6) ? 2 : 1, scale: 1.6 });   // 2026-12-04：画面に、キスマーク
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'ring', ...this.feetAt(hero), r: 46 + 6 * n, squash: 0.45, color: '#ff4f7a', width: 4, alpha: 0.85, life: 0.8 });
    const near = liveGirls(this).filter((u) => !u.lured).sort((a, c) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(c.tx, c.ty, hero.tx, hero.ty)).slice(0, S.call ?? 1);
    for (const u of near) {
      u.lured = true;
      if (Math.random() < 0.5) this.later(0.5, () => { if (this.exp.units.includes(u)) this.speak(u, pick(['いまの音……♡ 像に、ちゅってされたでしょ', '口づけの痕、増えてる♡ ……見せて', 'あ、像のキスの音♡ ……すぐ行くね', '石の唇にまで負けちゃうの？ ふふ', 'キスマーク、どこについたの？ 探しに行くね♡', 'いいなぁ、像ばっかり。わたしにもちゅってさせて？'])); });
    }
    if (n >= (S.markMax ?? 6) && e && !this.defeated && this.limitOn?.()) this.spillFrom?.(e, S.fullSpill ?? 1, { noCallout: true, log: '口づけの痕だらけで、像の投げキッスに経験値がこぼれた' });
  },

  /** 像を叩いた（exploration.doMove から）：hp 回で壊れる。叩くたび、近くの子が気づき、像は口づけを返す */
  hitKissStatue(s) {
    const S = H(this).statue ?? {};
    s.prop.hp -= 1;
    const b = this.body(s);
    if (s.prop.hp > 0 && (S.retortMpRate ?? 0) > 0) {
      // お返し：叩いたその顔に、唇が吸いつく（2026-12-02）
      const owner = nearestGirl(this, s.tx, s.ty, S.ownerRange ?? 10);
      const hero = this.exp.hero;
      const hb = this.body(hero);
      this.later(0.25, () => {
        if (this.bound || this.solo || this.defeated) return;
        this.fx({ type: 'beam', from: { x: b.x, y: b.y - 40 }, to: { x: hb.x, y: this.head(hero).y + 6 }, color: '#ff4f7a', width: 6, life: 0.35 });
        this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y + 4, shapes: ['lips', 'heart'], colors: ['#ff4f7a', '#ffffff'], count: 16, speed: [40, 120], size: [5, 10], life: 0.8, gravity: -30, glow: true });
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 30, text: '叩いたぶん、唇が返ってきた', color: '#ff4f7a', size: 16, life: 1.2 });
        this.emit('se', { id: 'lipSmack', tx: s.tx, ty: s.ty, gain: 0.95 });
        this.gimmickDrain(owner, (S.retortMpRate ?? 0.05) * (1 + (S.markMul ?? 0) * this.statueMarks()), 'mouth', '口づけの像のお返し', { noFinish: true });
        this.addStatueMark(null);
        if (owner && this.mpSpent?.()) this.gimmickFinish(owner, '口づけの像のお返し');
      });
    }
    this.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['dot', 'star'], colors: ['#f4e6ee', '#ffffff', '#ff9fd0'], count: 12, speed: [50, 140], size: [3, 6], life: 0.6, gravity: 300 });
    this.emit('se', { id: 'statueCrack', tx: s.tx, ty: s.ty, gain: 0.9 });
    liveGirls(this).sort((a, c) => chebyshev(a.tx, a.ty, s.tx, s.ty) - chebyshev(c.tx, c.ty, s.tx, s.ty)).slice(0, S.lure ?? 2).forEach((u) => { u.lured = true; });
    if (s.prop.hp > 0) {
      this.fx({ type: 'callout', x: b.x, y: b.y - 70, text: `口づけの像に、ひびが入った（あと ${s.prop.hp}）……物音で、近くの子が気づいた`, color: '#ff9fd0', size: 15, life: 1.4 });
      return;
    }
    this.exp.units = this.exp.units.filter((u) => u !== s);
    this.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['lips', 'heart', 'dot'], colors: ['#ff4f7a', '#ffffff', '#f4e6ee'], count: 30, speed: [80, 220], size: [4, 9], life: 1.0, gravity: 260 });
    this.fx({ type: 'callout', x: b.x, y: b.y - 70, text: '口づけの像が、崩れた', color: '#9fe3ff', size: 19, life: 1.6 });
    this.emit('log', 'girlNote', { text: '口づけの像を壊した（まわりの女の子の技が、強くなくなった）' });
    const run = this.save?.currentRun;
    if (run?.statueMark && run.statueMark.floor === run.floor && run.statueMark.n > 0) {   // 壊すと、痕が少し薄れる
      run.statueMark.n = Math.max(0, run.statueMark.n - (S.breakClear ?? 2));
      this.fx({ type: 'callout', delay: 0.5, x: b.x, y: b.y - 96, text: `口づけの痕が、少し薄れた（×${run.statueMark.n}）`, color: '#9fe3ff', size: 15, life: 1.4 });
    }
    this.exp.refresh?.();
  }
};
