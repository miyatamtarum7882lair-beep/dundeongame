// File: src/battle/combatPortraitKiss.js
// Combat のメソッド群：肖像画のキス（2026-12-14。数値は balance.portraitKiss）
//   屋敷の肖像画の投げキッス（combatTrapHarvest の statueKiss の弾）を、わざと受け続けると（自分から当たった判定：combatShots.shotSelfHit）、
//   need 回目（windowTurns ターン以内）で、絵の正面へ吸い寄せられ、絵に直接キスされる。
//     キスのあいだ（kissSec 秒・リアルタイム）：我慢が削れる。絵の正面から 1 歩でも離れれば、振りほどける（負けたくない）
//     離れずにいると（負けたい）「夢中」になり、うしろから本人（その絵の子）が来て、そのまま果てさせられる（限界の決まりの外）
//   主人公は話さない。絵の子・本人が、主人公の気持ちを代わりに言う
//   拘束・シーン・選択肢・絶頂・余韻のあいだは始めない。始まっていたら、ほどく（maxSec で、必ず終わる）
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

const PK = (c) => c.B.portraitKiss ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const COL = '#ff4f7a';
const LURE_LINES = ['……こっちに、おいで♡', 'ほら、もっと近くで……唇、ほしいんでしょ？', 'よけないんだ……♡ じゃあ、直接してあげる', '何回も受けてくれたね。……ご褒美、あげる', '絵のキスが、そんなに欲しかったの？', 'もう一歩。……ほら、額縁の前まで'];
const KISS_LINES = ['ちゅ……♡ 絵の中からでも、とけちゃうでしょ', '一歩さがれば、終わるのにね？ ……さがらないんだ', '絵に唇を奪われてる顔、本物の子にも見せてあげたいな', 'ん……っ。額縁ごしでも、ちゃんと吸えるんだよ？', 'ん……離れられないね♡ 目、とろんってしてる', 'ちゅぅ……♡ ずっと、こうしてたいって顔'];
const LEAVE_LINES = ['……あ、離れちゃった。また、おいでね♡', 'ふふ、がんばったね♡ ……つぎは、離してあげない', 'ちぇ、振りほどかれちゃった。……唇、まだ寂しそう', '離れる前、ちょっと迷ったよね？ 見てたよ', 'いいよ、待ってる。絵は、どこにも行かないから'];
const BEHIND_LINES = ['絵に夢中だね♡ ……うしろ、がら空きだよ', '絵の中のわたし、そんなによかった？ ……妬けちゃう', '離れなかったんだ。じゃあ、つづきは本物で', 'わたしの絵に見とれてたの？ ……本物は、こっち♡', 'ふふ、絵のキスで、とろとろ♡ ……仕上げは、わたしがしてあげる'];

export const portraitKissMethods = {
  /** 肖像画の投げキッスが当たった（combatTrapHarvest.statueKissHit から）。わざと受けた回数を数え、満ちたら吸い寄せる */
  portraitKissNote(s) {
    const C = PK(this);
    if (!C.need || !s?.src) return false;
    const p = this.kissStatues?.().find((q) => q.prop?.portrait && q.tx === s.src.x && q.ty === s.src.y);
    if (!p || !s.self) return false;
    const now = this.exp.turnCount ?? 0;
    const P = p.prop;
    P.selfHits = [...(P.selfHits ?? []).filter((t) => now - t <= (C.windowTurns ?? 12)), now];
    this.fallSting?.(C.hitFall ?? 0.15, 'portraitKiss');
    const n = P.selfHits.length;
    if (n < (C.need ?? 3)) {
      if (n === (C.need ?? 3) - 1) {
        const hero = this.exp.hero;
        const hb = this.body(hero);
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 110, text: `${this.portraitName(p)}の絵の唇から、目が離せない……`, color: COL, size: 16, life: 1.8, rise: 6 });
      }
      return false;
    }
    P.selfHits = [];
    return this.portraitKissStart(p);
  },

  /** 絵の子の名前（描かれている子。わからなければ「肖像画」） */
  portraitName(p) {
    return ENEMIES_BY_ID[p?.prop?.girl]?.name ?? '肖像画';
  },

  /** 始められるか（拘束・シーン・選択肢・絶頂・余韻・負け・もう始まっている） */
  portraitKissBlocked() {
    return Boolean(this.portraitKiss || this.bound || this.solo || this.choice || this.defeated || this.sandwich || this.encore
      || this.climax?.isClimax?.() || this.climax?.isAfterglow?.() || !this.exp?.hero);
  },

  /** 絵の正面のマス（肖像画は南を向いている）。正面が通れなければ、そのまわりの空いたマス */
  portraitFront(p) {
    const ex = this.exp;
    const hero = ex.hero;
    const ok = (x, y) => ex.map.isWalkable(x, y) && (!ex.unitAt(x, y) || ex.unitAt(x, y) === hero);
    if (ok(p.tx, p.ty + 1)) return { x: p.tx, y: p.ty + 1 };
    for (const dx of [-1, 1]) if (ok(p.tx + dx, p.ty + 1)) return { x: p.tx + dx, y: p.ty + 1 };
    return null;
  },

  /** 吸い寄せられる：絵の正面へ、すべるように。そこで、絵に直接キスされる */
  portraitKissStart(p) {
    const C = PK(this);
    if (this.portraitKissBlocked()) return false;
    const spot = this.portraitFront(p);
    if (!spot) return false;
    const ex = this.exp;
    const hero = ex.hero;
    const from = this.body(hero);
    const sec = hero.tx === spot.x && hero.ty === spot.y ? 0 : this.walkUnitTo(hero, spot.x, spot.y, { stepSec: 0.22, maxSec: C.pullSec ?? 0.9 });
    hero.setDir?.(0, -1);
    ex.turnLockSec = Math.max(ex.turnLockSec ?? 0, sec + 0.2);   // 吸い寄せられているあいだは、動けない
    this.portraitKiss = { p, spot, phase: 'pull', t: 0, total: 0, wait: sec, tick: 0, n: 0 };
    const mouth = this.statueMouth?.(p) ?? this.body(p);
    this.fx({ type: 'flow', from: { x: from.x, y: from.y - 30 }, to: mouth, shapes: ['lips', 'heart', 'heartLine'], colors: [COL, '#ffd6ec', '#ffffff'], count: 16, size: [4, 8], life: Math.max(0.4, sec), glow: true });
    this.fx({ type: 'callout', x: from.x, y: this.head(hero).y - 120, text: '絵に、吸い寄せられる……', color: COL, size: 20, life: 1.8, wobble: 0.06 });
    this.fx({ type: 'callout', delay: 0.3, x: mouth.x, y: mouth.y - 40, text: pick(LURE_LINES), color: '#ffd6ec', size: 15, life: 2.0, rise: 6 });
    this.fx({ type: 'wash', color: COL, alpha: 0.14, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.emit('se', { id: 'kissLayer', tx: p.tx, ty: p.ty, gain: 0.8 });
    this.fallSting?.(C.fallPull ?? 0.5, 'portraitKiss');
    this.emit('log', 'girlNote', { text: `${this.portraitName(p)}の肖像画の投げキッスを、わざと受け続けて……絵の前へ吸い寄せられた（離れれば振りほどける。離れずにいると、夢中になる）` });
    return true;
  },

  /** 毎フレーム（combatGirls.girlRealtime から） */
  portraitKissRealtime(dt, paused) {
    const k = this.portraitKiss;
    if (!k || !(dt > 0)) return;
    const C = PK(this);
    k.wall = (k.wall ?? 0) + dt;
    if (!paused) k.total += dt;
    // 固まらない見張り：何があっても終わる（止まっていない時間で maxSec・止まっている時間も入れて、その 3 倍）
    if (k.total >= (C.maxSec ?? 12) || k.wall >= 3 * (C.maxSec ?? 12)) { this.portraitKissEnd('timeout'); return; }
    if (!this.kissStatues?.().includes(k.p)) { this.portraitKissEnd('gone'); return; }   // 階が変わった・絵が無くなった
    if (k.phase === 'behind') { k.t += dt; if (k.t >= (C.behindSec ?? 1.1)) this.portraitKissBehindFinish(); return; }
    // ほかの技・拘束・シーン・選択肢が始まった：ほどける
    if (this.bound || this.solo || this.choice || this.defeated || this.climax?.isClimax?.()) { this.portraitKissEnd('held'); return; }
    if (paused) return;
    const hero = this.exp.hero;
    if (k.phase === 'pull') {
      k.wait -= dt;
      if (k.wait > 0) return;
      k.phase = 'kiss';
      k.t = 0;
      k.at = { x: hero.tx, y: hero.ty };
      this.portraitKissTick(true);
      return;
    }
    // キスのあいだ：1 歩でも離れたら、振りほどけた
    if (hero.tx !== k.at.x || hero.ty !== k.at.y) { this.portraitKissEnd('leave'); return; }
    k.t += dt;
    k.tick += dt;
    while (k.tick >= (C.tickSec ?? 0.6) && this.portraitKiss === k && k.phase === 'kiss') { k.tick -= C.tickSec ?? 0.6; this.portraitKissTick(false); }
    if (this.portraitKiss === k && k.phase === 'kiss' && k.t >= (C.kissSec ?? 4.5)) this.portraitKissBehind();
  },

  /** 絵に直接キスされる 1 拍：我慢が削れる・唇とハート・ちゅっ */
  portraitKissTick(first) {
    const C = PK(this);
    const k = this.portraitKiss;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const mouth = this.statueMouth?.(k.p) ?? this.body(k.p);
    k.n += 1;
    const owner = this.portraitGirl(k.p, false);
    this.gimmickDrain(owner, C.mpRate ?? 0.035, 'mouth', '肖像画のキス', { noFinish: true, quiet: !first && k.n % 2 === 0 });
    this.fx({ type: 'beam', from: mouth, to: { x: hb.x, y: hy + 4 }, color: COL, width: 6, life: 0.3 });
    this.fx({ type: 'burst', x: hb.x, y: hy + 4, shapes: ['lips', 'heart'], colors: [COL, '#ffd6ec', '#ffffff'], count: first ? 18 : 8, speed: [20, 80], size: [4, 9], life: 0.7, gravity: -30, glow: true });
    this.fx({ type: 'callout', x: hb.x + (k.n % 2 ? 34 : -34), y: hy - 14, text: pick(['ちゅっ♡', 'ちゅぅ……♡', 'ちゅ、ちゅっ♡']), color: COL, size: 15, life: 0.8, rise: 12 });
    if (k.n % 3 === 0) this.emit('screenKissMark', { n: 1, scale: 1.3 });
    this.emit('se', { id: k.n % 2 ? 'lipSmack' : 'kissLayer', tx: k.p.tx, ty: k.p.ty, gain: 0.75 });
    if (first) {
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 120, text: '絵に、直接キスされる……♡', color: COL, size: 22, life: 2.0, wobble: 0.08 });
      this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: hy - 92, text: '（離れれば、振りほどける）', color: '#ffd6ec', size: 14, life: 2.2 });
    }
    if (k.n === 3) this.fx({ type: 'callout', x: mouth.x, y: mouth.y - 40, text: pick(KISS_LINES), color: '#ffd6ec', size: 15, life: 2.0, rise: 6 });
  },

  /** その絵の子（本人）。その階にいれば、その子（いなければ近くの子）。make：いなければ見えない所から出す */
  portraitGirl(p, make) {
    const ex = this.exp;
    const sp = p?.prop?.girl;
    const free = (u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant && !u.bonding && !u.seated && !u.caged;
    const hero = ex.hero;
    const near = (a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty);
    const same = sp ? ex.units.filter((u) => free(u) && u.speciesId === sp).sort(near)[0] : null;
    if (same || !make) return same ?? ex.units.filter(free).sort(near)[0] ?? null;
    if (!sp) return ex.units.filter(free).sort(near)[0] ?? null;
    const C = PK(this);
    const cell = ex.hiddenSpawnCell?.(C.spawnMin ?? 4, C.spawnMax ?? 9)
      ?? this.portraitBehindCell(C.spawnMin ?? 4, C.spawnMax ?? 9);   // 見えない所が無い：うしろ（南）の空いた床から
    const u = cell ? ex.spawnEnemy(sp, cell.x, cell.y) : null;
    if (u) { u.lured = true; ex.refresh?.(); }
    return u ?? ex.units.filter(free).sort(near)[0] ?? null;
  },

  /** 主人公のうしろ（南）寄りの、空いた床（min〜max マス） */
  portraitBehindCell(min, max) {
    const ex = this.exp;
    const hero = ex.hero;
    let best = null;
    for (let dy = -max; dy <= max; dy++) for (let dx = -max; dx <= max; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (d < min || d > max || !ex.map.isWalkable(x, y) || ex.unitAt(x, y)) continue;
      const score = dy * 2 - d;   // 南ほど・近いほど
      if (!best || score > best.score) best = { x, y, score };
    }
    return best;
  },

  /** 夢中になった：うしろ（絵と反対側）から本人が来る */
  portraitKissBehind() {
    const C = PK(this);
    const k = this.portraitKiss;
    const ex = this.exp;
    const hero = ex.hero;
    const g = this.portraitGirl(k.p, true);
    if (!g) { this.portraitKissEnd('none'); return; }
    const okAt = (x, y) => ex.map.isWalkable(x, y) && (!ex.unitAt(x, y) || ex.unitAt(x, y) === g);
    const back = [[0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0]].map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy })).find((t) => okAt(t.x, t.y));
    if (back && (g.tx !== back.x || g.ty !== back.y)) this.walkUnitTo(g, back.x, back.y, { stepSec: 0.1, maxSec: (C.behindSec ?? 1.1) * 0.8 });
    g.setDir?.(hero.tx - g.tx, hero.ty - g.ty);
    g.lured = true;
    k.phase = 'behind';
    k.t = 0;
    k.girl = g;
    this.exp.turnLockSec = Math.max(this.exp.turnLockSec ?? 0, (C.behindSec ?? 1.1) + 0.3);
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 126, text: '絵に夢中のところを、うしろから……', color: COL, size: 22, life: 2.2, wobble: 0.08 });
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.2, mode: 'edge', life: 1.4, inSec: 0.1 });
    this.later(0.3, () => { if (ex.units.includes(g)) this.speak(g, pick(BEHIND_LINES)); });
    this.emit('se', { id: 'heartPop', gain: 0.9 });
    this.fallSting?.(C.fallBehind ?? 0.7, 'portraitKiss');
    this.emit('log', 'girlNote', { text: `絵のキスに夢中になっているうちに、うしろから${g.name}が来た……` });
  },

  /** うしろから来た本人に、そのまま果てさせられる（限界の決まりの外） */
  portraitKissBehindFinish() {
    const k = this.portraitKiss;
    const g = k?.girl;
    this.portraitKiss = null;
    if (!g || !this.exp.units.includes(g) || this.bound || this.solo || this.defeated || this.choice || this.climax?.isClimax?.()) return false;
    const prev = this.begging;
    this.begging = true;   // 限界の決まりの外（自分から受けた）
    let ok = false;
    try { ok = this.startSoloScene([g], { skillName: '肖像画のキス', kind: 'skill', caption: '絵に夢中のところを、うしろから……' }); } finally { this.begging = prev; }
    if (!ok) this.gimmickDrain(g, (PK(this).mpRate ?? 0.035) * 3, 'mouth', '肖像画のキス', { noFinish: true });
    return ok;
  },

  /** 終わる（leave：振りほどいた・held：ほかのことが始まった・timeout・none） */
  portraitKissEnd(why) {
    const k = this.portraitKiss;
    if (!k) return;
    this.portraitKiss = null;
    if (why !== 'leave') return;
    const C = PK(this);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const mouth = this.statueMouth?.(k.p) ?? this.body(k.p);
    this.gimmickDrain(this.portraitGirl(k.p, false), C.leaveMpRate ?? 0.05, 'mouth', '肖像画のキス', { noFinish: true });   // 離れぎわの、名残り
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '唇を、振りほどいた……', color: '#ffd6ec', size: 18, life: 1.6 });
    this.fx({ type: 'callout', delay: 0.3, x: mouth.x, y: mouth.y - 40, text: pick(LEAVE_LINES), color: COL, size: 14, life: 1.8, rise: 6 });
    this.emit('log', 'girlNote', { text: `${this.portraitName(k.p)}の絵の唇から、振りほどいた` });
  }
};
