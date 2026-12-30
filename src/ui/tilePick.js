// File: src/ui/tilePick.js
// 画面の点 → マス（2026-12-25 に screenEffects.js から分けて、作り直した）。決まりは docs/click-walk.md
//   1. 人の体の上：その人のマス。ドット絵の形そのもので見る（前は四角い枠で、髪・羽・足のあいだの床を押しても、その子になっていた。
//      枠からはみ出た髪や羽を押すと、裏の床になっていた）。重なっていれば、手前に見えている子
//   2. 壁（溶けていない壁）の上：その壁のマス（歩くのは、その壁の手前まで）。前は、壁の裏に隠れた床を選んでいて、壁ぎわを押すと、裏の部屋へ回りこんで歩いた
//   3. ほか：床のマス（高い床・段は、その高さで。dungeonView.pickTilePersp）
import { propTileAt } from './propBoxes.js';

const HALO = 1;        // 体のふちから、これだけ外（論理のピクセル）までは、体とみる
const SOLID = 40;      // これより薄い点（光・影）は、体とみない（0〜255）
const GAP = [5, 10];   // 足のあいだかどうかを見る、左右のはば（ドット絵の画素）

export function createTilePick({ B, exploration, combat, battleFx, viewZoom, getDrawn, scaleOf = () => 1 }) {
  let probe = null;    // 1 点の濃さを見る、小さな絵
  let memo = null;     // 同じコマの、同じ点の答え（1 コマに何度も聞かれる）

  /** キャラ d の絵が、寄る前の画面の点 (x, y) にかかっているか */
  function bodyAtPoint(d, x, y) {
    const n = HALO * 2 + 1;
    if (!probe) {
      const c = document.createElement('canvas');
      c.width = n; c.height = n;
      probe = c.getContext('2d', { willReadFrequently: true });
    }
    const p = probe;
    const { v, q } = d;
    const k = q.s * scaleOf(d.unit);
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.globalAlpha = 1;
    p.globalCompositeOperation = 'source-over';
    p.clearRect(0, 0, n, n);
    p.imageSmoothingEnabled = false;
    p.save();
    p.translate(q.x - x + n / 2, q.y - y + n / 2);
    p.scale(k, k);
    const keep = [v.x, v.y, v.noShadow];
    v.x = 0; v.y = 0; v.noShadow = true;
    try { v.draw(p); } finally { [v.x, v.y, v.noShadow] = keep; }
    p.restore();
    const px = p.getImageData(0, 0, n, n).data;
    for (let i = 3; i < px.length; i += 4) if (px[i] > SOLID) return true;
    return false;
  }

  /** 選べる子か：女の子・行商ちゃん・冒険者・仲間・拠点の立ち姿・主人公（置き物・像は、そのマスを指せば選べる） */
  const pickable = (u) => exploration.unitShown(u) && exploration.map.isVisible(u.tx, u.ty)
    && (u.kind === 'enemy' || u.kind === 'npc' || u.kind === 'adventurer' || u === exploration.hero || u.kind === 'buddy' || (u.kind === 'statue' && !inFront(u)));
  /** 面影の間で、主人公より手前の行にいて、薄く描いている立ち姿（view/unitRows.js の STATUE_CLEAR と同じ広さ）：うしろの通路を押せるように */
  const inFront = (u) => { const h = exploration.hero, dy = u.ty - h.ty; return dy > 0 && dy <= 3 && Math.abs(u.tx - h.tx) <= 2; };

  /** 画面の点に見えている人（手前から）。self：主人公も見る */
  function unitAtPoint(x, y, { self = true } = {}) {
    const z = viewZoom.k === 1 ? { x, y } : { x: (x - viewZoom.cx) / viewZoom.k + viewZoom.cx, y: (y - viewZoom.cy) / viewZoom.k + viewZoom.cy };
    const list = getDrawn() ?? [];
    const { spriteW, spriteH } = B.tile;
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      const u = d.unit;
      if ((u === exploration.hero && !self) || !pickable(u)) continue;
      const s = d.q.s * scaleOf(u);
      if (Math.abs(z.x - d.q.x) > spriteW * 0.75 * s || z.y < d.q.y - spriteH * 1.15 * s || z.y > d.q.y + 8 * s) continue;
      if (bodyAtPoint(d, z.x, z.y)) return u;
    }
    return null;
  }

  /** カーソルの下のマス { tx, ty, unit?, wall? }。self：主人公の体も見る（攻撃準備の向きは、床だけで決めるので false） */
  function tileAtPointer(x, y, { self = true } = {}) {
    const list = getDrawn();
    if (memo && memo.x === x && memo.y === y && memo.self === self && memo.list === list && memo.turn === exploration.turnCount) return memo.out;
    const out = pick(x, y, self);
    memo = { x, y, self, list, turn: exploration.turnCount, out };
    return out;
  }

  function pick(x, y, self) {
    const hero = exploration.hero;
    const map = exploration.map;
    const ground = groundTileAt(x, y);
    // 床そのものが、その子のマス（足もと）なら、体に当たらなくても、その子
    const u = unitAtPoint(x, y, { self });
    if (u && u !== hero) return { tx: u.tx, ty: u.ty, unit: u };
    // 拠点とセーフティルーム：置き物の絵・名札のどこでも、その置き物（2026-12-31）
    if (exploration.base || exploration.haven) {
      const p = propTileAt(x, y);
      if (p && !(u === hero && ground.tx === hero.tx && ground.ty === hero.ty)) return p;
    }
    if (u === hero && !exploration.base) {
      // 2026-12-11：主人公の体は、すぐ奥（1〜2 マス北）の床に重なって見える。そこを指したら、主人公ではなく、その床へ歩く
      const open = !ground.wall && map.isWalkable(ground.tx, ground.ty) && !exploration.unitAt(ground.tx, ground.ty);
      if (!open || (ground.tx === hero.tx && ground.ty === hero.ty)) return { tx: hero.tx, ty: hero.ty, unit: hero };
    }
    if (!u && self && hero && !exploration.base && (ground.wall || !map.isWalkable(ground.tx, ground.ty)) && betweenLegs(x, y)) return { tx: hero.tx, ty: hero.ty, unit: hero };
    return ground;
  }

  /** 主人公の足のあいだか（左右どちらにも、体がある）。2026-12-27：奥が壁のとき、足のあいだを押すと、壁を押したことになっていた */
  function betweenLegs(x, y) {
    const d = (getDrawn() ?? []).find((q) => q.unit === exploration.hero);
    if (!d || !pickable(d.unit)) return false;
    const z = viewZoom.k === 1 ? { x, y } : { x: (x - viewZoom.cx) / viewZoom.k + viewZoom.cx, y: (y - viewZoom.cy) / viewZoom.k + viewZoom.cy };
    const s = d.q.s * scaleOf(d.unit);
    if (Math.abs(z.x - d.q.x) > GAP[1] * s || z.y > d.q.y || z.y < d.q.y - B.tile.spriteH * 0.6 * s) return false;
    const side = (sgn) => GAP.some((w) => bodyAtPoint(d, z.x + sgn * w * s, z.y));
    return side(-1) && side(1);
  }

  /** カーソルの下の床（壁に隠れていれば、その壁）のマス。人は見ない */
  function groundTileAt(x, y) {
    const T = B.tile.size;
    let t = null;
    if (viewZoom.persp.on && viewZoom.pickTile) t = viewZoom.pickTile(x, y);   // 2026-12-03：高い床・段の上も、その高さで選ぶ（dungeonView.pickTile）
    if (!t) {
      const o = battleFx.toScreenRaw(0, 0);   // 限界の寄り（2026-12-01）：寄った画面 → 寄っていない画面へ戻してから
      const q = viewZoom.invert({ x, y });
      const sh = viewZoom.persp.on ? viewZoom.persp.tileShift ?? 0 : 0;   // マスの絵は半マス南（2026-12-03）
      t = { tx: Math.floor((q.x - o.x) / T), ty: Math.floor((q.y - o.y - sh) / T) };
    }
    const w = viewZoom.persp.on ? viewZoom.pickWall?.(x, y, t) : null;
    // 壁に隠れている床：まっすぐ行けるなら（同じ部屋の、手前の屋根の下）その床。回りこまないと行けないなら（裏の部屋）、壁
    if (!w || exploration.straightWay(t.tx, t.ty)) return t;
    const hero = exploration.hero;
    if (w.y <= hero.ty) return { tx: w.x, ty: w.y, wall: true };
    // 主人公より手前（南）の壁は、カメラの前に大きく映っているだけ：押した向きの、まっすぐ行ける所まで（手前の壁へ戻らない）
    const n = Math.max(Math.abs(t.tx - hero.tx), Math.abs(t.ty - hero.ty));
    for (let k = n - 1; k > 0; k--) {
      const x = Math.round(hero.tx + ((t.tx - hero.tx) * k) / n);
      const y = Math.round(hero.ty + ((t.ty - hero.ty) * k) / n);
      if (exploration.straightWay(x, y)) return { tx: x, ty: y };
    }
    return { tx: hero.tx, ty: hero.ty, wall: true };
  }

  return { tileAtPointer, unitAtPoint, groundTileAt };
}
