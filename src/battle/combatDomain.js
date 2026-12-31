// File: src/battle/combatDomain.js
// Combat のメソッド群：床の一帯（玉座・竜の巣・傘・ベッド・残り香）とワープ（2026-12-01。docs/stage4/design.md 3-3）
//   2026-12-30：「蜜室」と呼ぶのは、9×9 のマップそのものが変わる、魔性の子の技だけになった（combatGirlDomain.js。docs/girl-domains.md）。ここのは、置いた物のまわりの、小さな一帯
//   一帯：中心と半径。中にいるあいだだけ、決まりが変わる。地形（exp.terrain）の「かたまり」と同じ形で持つ。ふつうのかたまり（香り）と違って、漂わない（fixed）。持ち主が倒れると消える。
//     決まりは、持ち主の子のしくみ（kit の domainTurn・domainHit）と、ここの共通の決まり（throne：前を歩くと 2 ターン）
//     2026-12-29：置くところを見せる（domainOpenFx）：まん中から外へ、床が 1 マスずつ変わり（ui/domainView.js）、四すみに光の柱が立つ。中にいるだけでは、我慢も経験値も減らない
//   ワープ：主人公を別のマスへ飛ばす。強いワープは 1 ターン前に、着く先のマスに印（予告）。warpArm で予告 → 予告した子の番に warpAct で飛ぶ
//     （2026-12-01：前は次の番の始め（warpTurn）に、誰も動かないまま飛ばされていた。いまは、その子が呼び寄せる行動として飛ばす）
import { chebyshev } from '../dungeon/gridMath.js';
import { nowSec, pickLine } from '../core/util.js';
import { domainLookOf, DOMAIN_OPEN } from '../data/domainLooks.js';
import { pillar, ripples, rise, seenAt } from './indirectFx.js';

// 印のマスへ飛ばしたときの、ひとこと（どの子が言ってもよい形）
const WARP_LINES = ['こっちよ♡', 'はい、いらっしゃい♡', 'おいで……♡', 'ふふ、飛んできちゃったね', 'はい、印のマスまで、ひとっ飛び♡', '手招きしただけで、来ちゃうんだ？'];

/** 濃い床で、足が遅くなったときの言葉（蜜室の見た目ごと） */
const SLOW_WORD = { stage: '踊りに見とれて、足が止まる……', chapel: '膝が、床につく……', throne: '見下ろされて、足が止まる……', classroom: '起立、礼……足が止まる', office: '書類に、足をとられる……', club: '人の波に、足が止まる……', shrine: 'お札に、足をとられる……', library: '静けさに、足が止まる……', washitsu: '正座で、足がしびれる……', lace: '薄布で、足がすべる……', witch: '一歩が、遠い……', beach: '砂に、足が沈む……' };

/** この数より長いターンは「ずっと」（玉座・竜の巣・聖堂）。残りの数は、見せない */
export const LASTING = 90;

export const domainMethods = {
  // ---------------- 床の一帯 ----------------
  /**
   * 一帯を置く。kind：種類（throne・seat・nest・sole・umbrella・bed・chapel・scent）
   *   quiet：開くところを見せない（歩くたびに残していく、香りの跡）
   * @returns {object|null} 置いた一帯
   */
  domainPlace(e, kind, { r = 2, turns = 6, label = '床の一帯', color = null, at = null, attr = null, quiet = false } = {}) {
    if (!e || !this.exp) return null;
    const c = at ?? { x: this.exp.hero.tx, y: this.exp.hero.ty };
    const list = this.terrain();
    // 同じ子の同じ一帯は、1 つだけ（開き直す）
    for (let i = list.length - 1; i >= 0; i--) if (list[i].kind === 'domain' && !list[i].real && list[i].owner === e.id && list[i].domain === kind) list.splice(i, 1);
    const th = this.theme(e);
    const d = { kind: 'domain', domain: kind, cloud: true, fixed: true, cx: c.x, cy: c.y, r, turns, born: this.exp.turnCount, owner: e.id, species: e.speciesId, label, color: color ?? th.main, sub: th.glow, attr, mpRate: 0, openAt: nowSec() + (this.leadSec ?? 0) };   // openAt：床が変わりはじめる時（ui/domainView.js）
    list.push(d);
    if (!quiet) this.domainOpenFx(d);
    this.emit('log', 'girlNote', { text: turns >= LASTING ? `${e.name}の「${label}」が開いた（まわり ${r} マス）` : `${e.name}の「${label}」が開いた（${turns} ターン。まわり ${r} マス）` });
    this.exp.refresh?.();
    return d;
  },

  /**
   * 領域が開くところ（2026-12-29）：まん中の紋 → 床を外へ走る輪（ui/domainView.js の床と、同じ速さ）→ ふちまで着いたら、四すみに光の柱・あちこちから花びら
   *   画面の外で開いたとき（玉座・巣を、はじめから敷く子）は、見せない
   */
  domainOpenFx(d) {
    if (!seenAt(this, d.cx, d.cy)) return;
    const T = this.B.tile.size, col = d.color, map = this.exp.map;
    const f = this.spot(d.cx, d.cy), m = this.spot(d.cx, d.cy, 96);
    const done = DOMAIN_OPEN.perTile * (d.r + 0.5);   // ふちまで広がる秒
    this.fx({ type: 'glyph', x: f.x, y: f.y, r: T * (0.6 + 0.55 * d.r), color: col, sub: '#ffffff', style: 'heart', spin: 0.8, life: done + 1.2 });
    ripples(this, f, col, { n: d.r + 2, r: T * 0.55, step: T, gap: DOMAIN_OPEN.perTile, life: 0.6, width: 6 });
    const open = (x, y) => map.isWalkable(x, y) && seenAt(this, x, y);
    for (const [i, [sx, sy]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) {
      // すみが壁の中なら、まん中へ寄せた、歩けるマスに立てる
      for (let k = d.r; k >= 1; k--) if (open(d.cx + sx * k, d.cy + sy * k)) { pillar(this, d.cx + sx * k, d.cy + sy * k, col, done + 0.06 * i, 1.0, { up: 170, width: 52 }); break; }
    }
    const cells = [];
    for (let y = d.cy - d.r; y <= d.cy + d.r; y++) for (let x = d.cx - d.r; x <= d.cx + d.r; x++) if (open(x, y)) cells.push({ x, y });
    const step = Math.max(1, Math.ceil(cells.length / 8));
    cells.forEach((t, i) => { if (i % step === 0) rise(this, t.x, t.y, col, { delay: DOMAIN_OPEN.perTile * chebyshev(t.x, t.y, d.cx, d.cy) + 0.1 }); });
    const note = domainLookOf(d.domain).note;
    this.fx({ type: 'callout', delay: 0.2, x: m.x, y: m.y - 10, text: note ? `${d.label}：${note}` : d.label, color: '#ffe6f2', size: 18, life: 2.2 });
    this.fx({ type: 'wash', color: col, alpha: 0.16, mode: 'edge', life: done + 0.9, inSec: 0.2 });
    this.emit('se', { id: 'domainBloom', tx: d.cx, ty: d.cy, gain: 1, params: { big: d.r >= 3 ? 1 : 0 } });
  },

  /** 領域が閉じる（時間切れ・持ち主が倒れた）：輪が、まん中へすぼまって、床の模様が花びらになって散る */
  domainCloseFx(d) {
    if (!seenAt(this, d.cx, d.cy)) return;
    const T = this.B.tile.size, f = this.spot(d.cx, d.cy);
    this.fx({ type: 'ring', x: f.x, y: f.y, r: T * (d.r + 0.6), r1: T * 0.3, shrink: true, squash: 0.45, color: d.color, width: 4, alpha: 0.6, life: 0.7 });
    for (const [dx, dy] of [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]]) if (this.exp.map.isWalkable(d.cx + dx, d.cy + dy)) rise(this, d.cx + dx, d.cy + dy, d.color, { count: 4, life: 0.9 });
  },

  /** そのマスにかかっている領域（持ち主が生きているもの） */
  domainsAt(x, y, kind = null) {
    return this.terrain().filter((t) => t.kind === 'domain' && (!kind || t.domain === kind) && chebyshev(t.cx, t.cy, x, y) <= t.r && this.ownerOf?.(t.owner));
  },

  /** 主人公が、その種類の領域の中にいるか（いれば、その領域） */
  heroDomain(kind) {
    const hero = this.exp?.hero;
    return hero ? this.domainsAt(hero.tx, hero.ty, kind)[0] ?? null : null;
  },

  /** 毎ターン（combatSignature.sigTurn から。漂わない）：持ち主のしくみ（kit の domainTurn）に、主人公が中にいるかを渡す */
  domainTurn(t, busy) {
    const owner = this.ownerOf?.(t.owner);
    if (!owner) { t.turns = 0; return; }
    const hero = this.exp.hero;
    const inside = chebyshev(t.cx, t.cy, hero.tx, hero.ty) <= t.r;
    this.girlHook?.('domainTurn', owner, t, inside && !busy);
    if (t.real) this.girlDomainTurn(owner, inside && !busy);   // その子の蜜室の、効き目（2026-12-30。combatGirlDomain.js）
  },

  /** 女の子の蜜室の濃い床（2026-12-30）・爪の大悪魔の玉座の前（2026-12-05）：そのマスへ歩くと、2 ターンかかる（exploration.doMove から） */
  domainSlow(x, y) {
    return Boolean(this.deepAt(x, y)) || this.domainsAt(x, y, 'throne').some((d) => !d.real);
  },

  /** 歩きが遅くなった：見せる */
  domainSlowFx() {
    const hero = this.exp?.hero;
    if (!hero) return;
    const hb = this.body(hero);
    const z = this.deepAt(hero.tx, hero.ty);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `${z ? SLOW_WORD[z.look] ?? '足が、沈む……' : '見下ろされて、足が止まる……'}（もう 1 ターン）`, color: z?.color ?? '#e0b060', size: 15, life: 1.0, rise: 8 });
    this.emit('se', { id: 'domainSway' });
    if (z) this.domainFire(z, 'mire');
  },

  /** 技が当たった（onStageEnd から）：主人公のいる領域の持ち主のしくみ（kit の domainHit） */
  domainOnHit(e, pl) {
    const hero = this.exp?.hero;
    if (!hero) return;
    for (const d of this.domainsAt(hero.tx, hero.ty)) {
      const owner = this.ownerOf?.(d.owner);
      if (owner) this.girlHook?.('domainHit', owner, d, e, pl);
    }
  },

  /** 持ち主が倒れた（killEnemy から）：その子の領域は消える */
  domainOnKill(enemy) {
    this.girlDomainOnKill(enemy);
    const gone = this.terrain().filter((t) => t.kind === 'domain' && !t.real && t.owner === enemy.id);
    if (!gone.length) return;
    this.exp.terrain = this.terrain().filter((t) => !gone.includes(t));
    for (const d of gone) this.domainCloseFx(d);
    this.emit('log', 'girlNote', { text: `${enemy.name}の「${gone[0].label}」が消えた` });
  },

  // ---------------- ワープ ----------------
  /** ワープの予告：delay ターン後に、主人公を to（の近く）へ飛ばす。着く先に印 */
  warpArm(e, to, { label = 'ワープ', delay = 1, color = null } = {}) {
    if (!e || !to) return false;
    const run = this.save.currentRun;
    run.warp = { by: e.id, x: to.x, y: to.y, at: (this.exp.turnCount ?? 0) + delay, label };
    const c = color ?? this.theme(e).main;
    const p = this.body({ tx: to.x, ty: to.y });
    this.fx({ type: 'tileMark', x: p.x, y: p.y + 42, color: c, life: 2.4, alpha: 0.85 });
    this.fx({ type: 'ring', x: p.x, y: p.y + 20, r: 30, squash: 0.5, color: c, width: 4, alpha: 0.9, life: 1.6 });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 92, text: `${label}の予告……（${delay} ターン後に、印のマスへ）`, color: c, size: 16, life: 2.0 });
    this.emit('se', { id: 'warning', gain: 0.5 });
    return true;
  },

  /**
   * ワープの見た目（2026-12-04）：一瞬で移るのではなく、元のマスで桃色の光の柱に溶けて消え、着いたマスの光の柱から現れる。
   *   u はもう着いたマスにいる（しくみは、すぐ）。見た目だけ dur 秒かけて（unit.warpFx。dungeon/unit.js・ui/dungeonView.js）。主人公なら、そのあいだ入力を止める
   *   fx, fy：元のマス・from：元の体の位置（this.body。動かす前に取る）
   */
  warpVisual(u, fx, fy, from, { color = '#ff9fd0', dur = null } = {}) {
    const hero = u === this.exp?.hero;
    const D = dur ?? (hero ? this.B.warp?.heroFxSec : null) ?? this.B.warp?.fxSec ?? 0.9;   // 2026-12-13：主人公は、ゆっくり（どこへ飛ばされたか、目で追えるように）
    const OUT = 0.38;   // dungeon/unit.js の WARP_OUT・WARP_IN と同じ
    const IN = 0.62;
    const dest = this.spot(u.tx, u.ty, 24);
    const foot0 = this.spot(fx, fy), foot1 = this.spot(u.tx, u.ty);   // 床の輪は、足もとに（2026-12-28。前は、腰の高さに浮いていた）
    u.warpFx = { fx, fy, at: nowSec(), dur: D, color };
    if (hero) this.exp.turnLockSec = Math.max(this.exp.turnLockSec ?? 0, D * 0.85);
    // 着く先を、はじめから見せる：床の輪・元のマスからの線・「飛ばされる……！」
    if (hero) {
      this.fx({ type: 'ring', x: foot1.x, y: foot1.y, r: 54, squash: 0.45, color, width: 4, alpha: 0.85, life: D * IN });
      this.fx({ type: 'telegraph', from: { x: from.x, y: from.y + 10 }, to: { x: dest.x, y: dest.y + 10 }, color, width: 4, alpha: 0.75, life: D * IN });
      this.fx({ type: 'callout', se: ['heroWarp', 0.8], x: from.x, y: from.y - 120, text: '飛ばされる……！', color, size: 20, life: D * OUT + 0.3, wobble: 0.05 });
    }
    // 消える：足もとの輪・昇っていくハート
    this.fx({ type: 'ring', x: foot0.x, y: foot0.y, r: 60, squash: 0.45, color, width: 5, alpha: 0.9, life: D * OUT });
    this.fx({ type: 'burst', x: from.x, y: from.y - 10, shapes: ['heart', 'star', 'heartLine'], colors: [color, '#ffffff', '#ffd6ec'], count: 18, speed: [30, 110], size: [4, 8], life: D * 0.6, gravity: -90, glow: true });
    // 飛ぶ：光の玉が出ていくところで、ハートの尾
    this.later(D * OUT, () => this.fx({ type: 'flow', from: { x: from.x, y: from.y - 60 }, to: { x: dest.x, y: dest.y - 60 }, shapes: ['heart', 'heartLine', 'dot'], colors: [color, '#ffffff', '#ffd6ec'], count: 18, size: [4, 8], life: D * (IN - OUT), spanSec: D * (IN - OUT) * 0.8, arc: 40, glow: true }));
    // 現れる：着いたマスに、光の輪とハート（光の玉が着いたころ）
    this.later(D * IN, () => {
      const to = dest;   // 2026-12-13：カメラは、飛んでいく光の玉についていく（前は、着いた先へパッと移っていた）
      this.fx({ type: 'flow', from, to, shapes: ['heart', 'heartLine'], colors: [color, '#ffffff'], count: 10, size: [4, 7], life: 0.3, glow: true });
      this.fx({ type: 'ring', x: foot1.x, y: foot1.y, r: 70, squash: 0.45, color, width: 6, alpha: 0.95, life: 0.7 });
      this.fx({ type: 'burst', x: to.x, y: to.y - 20, shapes: ['heart', 'star'], colors: [color, '#ffffff'], count: 16, speed: [50, 140], size: [4, 7], life: 0.6, glow: true });
    });
    return D;
  },

  /** 主人公を to（の近く）へ飛ばす（しくみは、すぐ。見た目は warpVisual で）。飛べたら true */
  warpHero(to, { label = 'ワープ', color = '#ff9fd0', by = null } = {}) {
    const hero = this.exp?.hero;
    if (!hero || !to || this.bound || this.solo || this.defeated) return false;
    const free = (x, y) => this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && !this.barrierAt?.(x, y) && this.exp.walkableFromHero(x, y);
    const spot = free(to.x, to.y) ? to : this.freeTilesAround?.(to.x, to.y, 1, 2, true)?.find((t) => free(t.x, t.y));
    if (!spot) return false;
    const from = this.body(hero);
    const fx0 = hero.tx;
    const fy0 = hero.ty;
    hero.moveTo(spot.x, spot.y);
    hero.fromX = spot.x;
    hero.fromY = spot.y;
    if (by) hero.setDir(Math.sign(by.tx - hero.tx), Math.sign(by.ty - hero.ty));
    this.exp.refresh?.();
    const D = this.warpVisual(hero, fx0, fy0, from, { color });
    this.later(D * 0.62, () => this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 70, text: `${label}で、飛ばされた`, color, size: 17, life: 1.4 }));
    this.emit('se', { id: 'heroWarp', gain: 0.7 });
    this.emit('log', 'girlNote', { text: `${label}で、飛ばされた` });
    this.exp.checkPickup?.(hero.tx, hero.ty);
    return true;
  },

  /**
   * 予告した子の番（exploration.actEnemy の始め）：時間なら、その子の行動として飛ばす。飛ばしたら true（その番は、それで終わり）
   *   その子が手招きして、主人公が印のマスへ引き寄せられる
   */
  warpAct(e) {
    const run = this.save.currentRun;
    const w = run.warp;
    if (!w || w.by !== e?.id || (this.exp.turnCount ?? 0) < w.at || this.bound || this.solo || this.defeated) return false;
    run.warp = null;
    const W = this.B.warp ?? {};
    const hero = this.exp.hero;
    const c = this.theme(e).main;
    const b = this.body(e);
    // 2026-12-02：予告のあいだに離れていたら、届かない（遠くからいきなり飛ばすのは理不尽）
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > (W.keepRange ?? 4)) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', se: ['clonePuff', 0.9], x: hb.x, y: this.head(hero).y - 70, text: `${w.label}の印が、消えた（離れていたので、届かなかった）`, color: '#e8d8ff', size: 15, life: 1.4 });
      return false;
    }
    // 飛ばされるのは、主人公から maxDist マスまで（遠い印は、その方向へ）
    let to = { x: w.x, y: w.y };
    const maxD = W.maxDist ?? 5;
    if (chebyshev(to.x, to.y, hero.tx, hero.ty) > maxD) {
      const near = (this.freeTilesAround?.(hero.tx, hero.ty, 1, maxD, true) ?? []).filter((t) => chebyshev(t.x, t.y, hero.tx, hero.ty) <= maxD);
      near.sort((p, q) => chebyshev(p.x, p.y, to.x, to.y) - chebyshev(q.x, q.y, to.x, to.y));
      if (!near.length) return false;
      to = near[0];
    }
    this.fx({ type: 'glyph', x: b.x, y: b.y + 36, style: 'heart', color: c, sub: '#ffffff', r: 54, life: 1.0, spin: 2 });
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 46, text: `「${w.label}♡」`, color: c, size: 18, life: 1.4, rise: 6 });
    e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: 'attack' });
    const ok = this.warpHero(to, { label: w.label, color: c, by: e });
    if (ok) this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, pickLine(WARP_LINES)); });
    return ok;
  },

  /** 毎ターン（planIntents から）：予告した子がいない・動けないまま時間が過ぎたワープは、消える */
  warpTurn() {
    const run = this.save.currentRun;
    const w = run.warp;
    if (!w) return;
    const e = this.ownerOf?.(w.by);
    if (!e || (this.exp.turnCount ?? 0) > w.at + 1) {
      run.warp = null;
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: `${w.label}の印が、消えた`, color: '#e8d8ff', size: 15, life: 1.2 });
    }
  }
};
