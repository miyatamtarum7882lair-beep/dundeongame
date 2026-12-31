// File: src/dungeon/explore/spots.js
// Exploration のメソッド（2026-12-31）：物を置いてよいマスか
//   行商ちゃん・口づけの像・捧げの泉・部位の祭壇・地図の祭壇・拾い物・床の罠・お茶会の席は、どれもここで確かめる。
//   前は、置く所ごとに見る物がちがい、段やはしごをふさいで高い所へ行けない・飛び降りた先で閉じこめられる・
//   閉じた牢の中に置かれる・封じられた宝箱のまん中に店が立つ、ということがあった（マップの点検）。
import { climbOk, hasLevels, inUnder, levelAt, stairAt } from '../levels.js';
import { stepRow } from '../landRows.js';
import { AROUND8 } from '../gridMath.js';
import { DECO, TILE } from '../tiles.js';

const STAIRLIKE = (d) => d === DECO.STEPS || d === DECO.LADDER;
/** まわり 8 マスを、ぐるりと 1 周する順（となりどうしは、縦か横につながる） */
const RING = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

/** まん中から近い順の 25 マス（同じ遠さは、南が先：手前にあるほうが見つけやすい） */
const NEAR = Array.from({ length: 25 }, (_, k) => [(k % 5) - 2, Math.floor(k / 5) - 2]).sort((a, b) => Math.max(...a.map(Math.abs)) - Math.max(...b.map(Math.abs)) || Math.abs(a[0]) + Math.abs(a[1]) - Math.abs(b[0]) - Math.abs(b[1]) || b[1] - a[1]);

export const spotMethods = {
  /** 部屋の中の、置ける所：まん中。だめなら、まん中から近い順に 2 マスまで（硝子の温室は、どの部屋もまん中が石段の行で、行商ちゃんと泉が一度も出なかった。2026-12-31） */
  roomSpot(r, ok) {
    const cx = r.x + Math.floor(r.w / 2), cy = r.y + Math.floor(r.h / 2);
    for (const [dx, dy] of NEAR) { const x = cx + dx, y = cy + dy; if (x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && ok(x, y)) return { x, y }; }
    return null;
  },

  /** その階の、物を置かない所（地図ができた直後に 1 度）。prop：置き物（店・像・泉・祭壇）を置かない／drop：拾い物・罠を置かない */
  planKeepOut(gen) {
    const { w, h } = gen;
    if (gen.district?.gambles?.length) this.settleGambles(gen);
    const prop = new Set();
    const drop = new Set();
    const add = (set, x, y, r = 0) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (xx >= 0 && yy >= 0 && xx < w && yy < h) set.add(yy * w + xx); };
    for (const c of gen.cells ?? []) if (!c.open) for (const p of c.inside) { add(prop, p.x, p.y); add(drop, p.x, p.y); }   // 閉じた牢の中：見えても、手が届かない
    for (const g of gen.district?.gambles ?? []) for (const p of g.seat ? [g, g.seat] : [g]) { add(prop, p.x, p.y, 1); add(drop, p.x, p.y, 1); }   // 賭けの場（封じられた宝箱・まき餌・見せ物・うたた寝）
    const bm = gen.relief?.basement;
    for (const f of [gen.mansion?.fountain, bm && { x: bm.cx, y: bm.cy }]) if (f) { add(prop, f.x, f.y, 2); add(drop, f.x, f.y); }   // 先に決まっている泉
    if (gen.stairs) { add(prop, gen.stairs.x, gen.stairs.y, 1); for (let k = 2; k <= 5; k++) for (let d = -1; d <= 1; d++) add(prop, gen.stairs.x + d, gen.stairs.y + k); }   // 出口の前は空けておく。手前（南）は 5 マスまで：背の高い祭壇や泉が、出口を隠していた（2026-12-31）
    const seat = gen.bossSpot;   // ボスの席：まわり 2 マスと、前の 7 マス（城では、玉座への絨毯のまん中に祭壇や泉が立って、ボスが隠れていた）
    if (seat) { add(prop, seat.x, seat.y, 2); add(drop, seat.x, seat.y, 1); for (let k = 3; k <= 7; k++) for (let d = -2; d <= 2; d++) add(prop, seat.x + d, seat.y + k); }
    for (const q of gen.brothel?.castle?.marks ?? []) { add(prop, q.x, q.y); if (q.id !== 'carpet' && q.id !== 'coins') add(drop, q.x, q.y); }   // 淫魔城の、床に描いた家具（寝台・机・搾りの台）
    this.keepOut = { prop, drop };
  },

  /**
   * 賭けの場（まき餌・見せ物・封じられた宝箱・うたた寝）を、平らな所へ。場所は、高低差を作る前に決まるので、あとから段の上・台のきわになることがある。
   *   近いほうから見て、いちばんはじめに合う床へずらす。合う所が無ければ、その賭けは無し
   */
  settleGambles(gen) {
    const m = this.map;
    const flat = (x, y, lv) => m.tileAt(x, y) === TILE.FLOOR && m.isWalkable(x, y) && !STAIRLIKE(m.decoAt(x, y)) && levelAt(m, x, y) === lv;
    const list = gen.district.gambles;
    /** その床に、その賭けが置けるか。置けるなら、見せ物の席も返す */
    const fits = (g, x, y) => {
      const lv = levelAt(m, x, y);
      if (!flat(x, y, lv) || (g.kind !== 'show' && this.unevenAt(x, y))) return null;
      if (g.kind === 'seal') return AROUND8.every(([dx, dy]) => flat(x + dx, y + dy, lv)) && [[-2, 0], [2, 0], [0, -2], [0, 2]].some(([dx, dy]) => flat(x + dx, y + dy, lv)) ? {} : null;
      if (g.kind !== 'show') return {};
      const old = g.seat && { dx: Math.sign(g.seat.x - g.x), dy: Math.sign(g.seat.y - g.y) };
      const way = [...(old ? [[old.dx, old.dy]] : []), [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]].find(([dx, dy]) => flat(x + dx, y + dy, lv) && flat(x + dx * 2, y + dy * 2, lv));
      return way ? { seat: { x: x + way[0] * 2, y: y + way[1] * 2 } } : null;
    };
    const cheb = (a, x, y) => Math.max(Math.abs(a.x - x), Math.abs(a.y - y));
    gen.district.gambles = list.filter((g) => {
      const seen = new Set([g.y * m.w + g.x]);
      const q = [[g.x, g.y]];
      for (let k = 0; k < q.length && k < 400; k++) {
        const [x, y] = q[k];
        const got = (k === 0 || (cheb(gen.start, x, y) >= 6 && !(gen.stairs && cheb(gen.stairs, x, y) < 3) && list.every((o) => o === g || cheb(o, x, y) >= 5))) && fits(g, x, y);
        if (got) { Object.assign(g, { x, y }, got); return true; }
        for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
          const i = (y + dy) * m.w + x + dx;
          if (seen.has(i) || !m.isWalkable(x + dx, y + dy) || !climbOk(m, x, y, x + dx, y + dy) || !climbOk(m, x + dx, y + dy, x, y)) continue;
          seen.add(i);
          q.push([x + dx, y + dy]);
        }
      }
      return false;
    });
  },

  /** 段・はしごのマスか、まわり 8 マスの歩ける所に、段・はしごか、高さのちがう床があるか（ここに物を置くと、上り口がふさがって見える） */
  unevenAt(x, y) {
    const m = this.map;
    if (STAIRLIKE(m.decoAt(x, y))) return true;
    if (!hasLevels(m)) return false;
    const lv = levelAt(m, x, y);
    return AROUND8.some(([dx, dy]) => m.isWalkable(x + dx, y + dy) && (STAIRLIKE(m.decoAt(x + dx, y + dy)) || levelAt(m, x + dx, y + dy) !== lv));
  },

  /** 段・はしごの途中か（だれかを立たせる所をえらぶとき、ここを外す） */
  stepAt(x, y) {
    return STAIRLIKE(this.map.decoAt(x, y)) || Boolean(stairAt(this.map, x, y));
  },

  /** 段・はしごの途中に決まっていた子と人を、いちばん近い、平らな床へ（2026-12-31：1 本しかないはしごのまん中に人が立って、上り口をふさいでいた） */
  offTheSteps() {
    const m = this.map, on = (x, y) => this.stepAt(x, y);
    for (const u of this.units) {
      if (u === this.hero || u.kind === 'prop' || u.kind === 'ally' || u.boss || u.caged || !on(u.tx, u.ty)) continue;
      const free = (x, y) => m.isWalkable(x, y) && m.tileAt(x, y) === TILE.FLOOR && !on(x, y) && !this.unitAt(x, y) && Boolean(inUnder(m, x, y)) === Boolean(inUnder(m, u.tx, u.ty));
      let best = null;
      for (let r = 1; r <= 5 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !free(u.tx + dx, u.ty + dy)) continue;
        const d = dx * dx + dy * dy;
        if (!best || d < best.d) best = { x: u.tx + dx, y: u.ty + dy, d };
      }
      if (best) { u.tx = u.fromX = best.x; u.ty = u.fromY = best.y; }
    }
  },

  /** もう何かがあるマスか（泉・祭壇・特別な階の印・拾い物・仕掛けの罠） */
  spotTaken(x, y) {
    const at = (o) => o && o.x === x && o.y === y;
    return at(this.fountain) || (this.partAltars ?? []).some(at) || (this.specialTiles ?? []).some(at) || (this.pickups ?? []).some(at) || (this.traps ?? []).some(at);
  },

  /** 置き物を置いてよいマスか。道をふさがないか（sealsFloor）は、重いので、選んだあとに別に見る */
  propSpot(x, y) {
    const m = this.map;
    return m.tileAt(x, y) === TILE.FLOOR && m.isWalkable(x, y) && !this.unitAt(x, y) && !this.keepOut?.prop.has(y * m.w + x) && !this.spotTaken(x, y) && !this.unevenAt(x, y) && !this.narrowAt(x, y) && !stepRow(m, y);
  },

  /** 幅 1 マスの道・橋の上か（両わきが歩けない）。2026-12-31：城の吹き抜けをわたる 1 マスの橋のまん中に、像や祭壇が立っていた */
  narrowAt(x, y) {
    const m = this.map, shut = (dx, dy) => !m.isWalkable(x + dx, y + dy);
    return (shut(-1, 0) && shut(1, 0)) || (shut(0, -1) && shut(0, 1));
  },

  /** 拾い物・罠を置いてよいマスか（段・はしごの上・閉じた牢の中・賭けの場・泉の上には置かない） */
  dropSpot(x, y) {
    const m = this.map;
    return m.tileAt(x, y) === TILE.FLOOR && !this.unitAt(x, y) && !this.keepOut?.drop.has(y * m.w + x) && !STAIRLIKE(m.decoAt(x, y)) && !stepRow(m, y);   // stepRow：水の都の、区をまたぐ石段
  },

  /** 階が始まったあとに足す罠を、置いてよいマスか（猟の罠・お仕置き部屋の罠・仕掛け直し）：拾い物・置き物・ほかの罠とも重ねない */
  trapSpot(x, y) {
    return this.dropSpot(x, y) && !this.spotTaken(x, y) && !this.fixtureAt(x, y) && !(this.floorTraps ?? []).some((t) => t.x === x && t.y === y);
  },

  /**
   * そのマスをふさぐと、歩ける床のどこかが、閉じこめられるか（2026-12-19。2026-12-31：床の高さも見る）。
   *   行ける・戻れるの両方がそろう所だけを「つながっている」と数える。高い台へ上がる 1 本の段をふさいだり、
   *   飛び降りた先の行き止まりをふさいだりしない（上りだけ・下りだけの確かめでは、どちらかが漏れる）。
   *   いまある置き物（行商ちゃん・像・泉）も、ふさぎとして数える
   */
  sealsFloor(x, y) {
    const m = this.map;
    const W = m.w;
    const H = m.h;
    const block = new Set([y * W + x]);
    for (const u of this.units) if (u.kind === 'prop' || u.kind === 'npc') block.add(u.ty * W + u.tx);
    if (this.fountain) block.add(this.fountain.y * W + this.fountain.x);
    const open = (ax, ay) => m.isWalkable(ax, ay) && !block.has(ay * W + ax);
    // ふさぐマスのまわりの床から広げて、まわりの床ぜんぶに届けば、閉じこめていない
    const around = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([ax, ay]) => open(ax, ay));
    if (around.length <= 1) return false;
    if (!this.unevenAt(x, y) && ringArcs(open, x, y) <= 1) return false;   // まわりを、ぐるりと歩ける：ふさいでも、よけて通れる
    const seen = new Uint8Array(W * H);
    const q = [around[0][1] * W + around[0][0]];
    seen[q[0]] = 1;
    while (q.length) {
      const i = q.pop();
      const cx = i % W;
      const cy = (i - cx) / W;
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (seen[j] || !open(nx, ny) || !climbOk(m, cx, cy, nx, ny) || !climbOk(m, nx, ny, cx, cy)) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    return around.some(([ax, ay]) => !seen[ay * W + ax]);
  }
};

/** まわり 8 マスの歩ける所が、いくつの続きに分かれているか（となり 4 マスをふくむ続きだけ） */
function ringArcs(open, x, y) {
  const on = RING.map(([dx, dy]) => open(x + dx, y + dy));
  if (on.every(Boolean)) return 1;
  let arcs = 0;
  for (let k = 0; k < 8; k++) {
    if (!on[k] || on[(k + 7) % 8]) continue;   // 続きの始まりだけ
    let side = false;
    for (let j = k; on[j % 8]; j++) if (j % 2 === 0) side = true;   // RING の偶数番が、となり 4 マス
    if (side) arcs += 1;
  }
  return arcs;
}
