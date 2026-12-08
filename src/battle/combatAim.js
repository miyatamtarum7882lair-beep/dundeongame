// File: src/battle/combatAim.js
// Combat のメソッド群：攻撃準備（2026-12-08。ui/aimMode.js）。向き (dx, dy) ごとに「どこに当たるか・誰に当たるか」を返す
//   aimPreview(null, dx, dy)：ふつうの攻撃。aimPreview(スキルの id, dx, dy)：スキル（武器技・動き・汎用）
//   返り値 { tiles：[{ tx, ty }]（当たる・効くマス）, targets：[敵], move：{ tx, ty }（行き先。動くスキル）, self：自分にかかる, all：見えている子すべて, why：使えない理由 }
import { weaponRange } from './heroBonus.js';
import { canStep } from '../dungeon/gridMath.js';

const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const DIRS8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const front3 = (dx, dy) => (dx && dy ? [[dx, dy], [dx, 0], [0, dy]] : dx ? [[dx, dy], [dx, -1], [dx, 1]] : [[dx, dy], [-1, dy], [1, dy]]);
const rotate = (dx, dy, k) => {
  const i = DIRS8.findIndex(([x, y]) => x === dx && y === dy);
  return i < 0 ? [dx, dy] : DIRS8[(i + k + 8) % 8];
};
const T = (x, y) => ({ tx: x, ty: y });

export const aimMethods = {
  /** 向きを一時的に (dx, dy) にして、fn を呼ぶ（主人公の向きは戻す） */
  withFacing(dx, dy, fn) {
    const hero = this.exp.hero;
    const d0 = hero.dir;
    hero.dir = { dx, dy };
    try { return fn(); } finally { hero.dir = d0; }
  },

  /** 攻撃準備の見せ方 */
  aimPreview(id, dx, dy) {
    if (!dx && !dy) return { tiles: [], targets: [], move: null, self: false, all: false, why: null };
    return this.withFacing(dx, dy, () => this.aimPreviewNow(id, dx, dy));
  },

  aimPreviewNow(id, dx, dy) {
    const ex = this.exp;
    const hero = ex.hero;
    const out = { tiles: [], targets: [], move: null, self: false, all: false, why: null };
    const add = (list) => { for (const t of list) out.tiles.push(T(t.x ?? t.tx, t.y ?? t.ty)); };
    const line = (x, y, n) => {   // 直線（最初の子で止まる）
      const res = [];
      for (const t of this.lineTiles(x, y, n)) {
        res.push(t);
        if (ex.unitAt(t.tx, t.ty)) break;
      }
      return res;
    };
    const A = id ? this.skillA(id) : null;
    if (!id) {
      const w = this.heroWeaponId();
      if (w === 'bow' || w === 'staff') add(line(dx, dy, weaponRange(this.save, this.B)));
      else add(this.attackTiles(dx, dy));
    } else {
      switch (id) {
        case 'lunge': {
          const path = this.dashCells(dx, dy, A.steps);
          const end = path[path.length - 1] ?? { x: hero.tx, y: hero.ty };
          add(path);
          add(front3(dx, dy).map(([x, y]) => ({ x: end.x + x, y: end.y + y })));
          if (path.length) out.move = T(end.x, end.y);
          break;
        }
        case 'whirl': add(AROUND.map(([x, y]) => ({ x: hero.tx + x, y: hero.ty + y }))); break;
        case 'seiken':
        case 'hakkei': add([{ x: hero.tx + dx, y: hero.ty + dy }]); break;
        case 'thrust': add(this.lineTiles(dx, dy, A.len)); break;
        case 'sweep': add(this.sweepTiles()); break;
        case 'pierceShot': add(this.lineTiles(dx, dy, A.range)); break;
        case 'spreadShot':
          for (let k = -A.side; k <= A.side; k++) { const [x, y] = rotate(dx, dy, k); add(line(x, y, weaponRange(this.save, this.B))); }
          break;
        case 'flamePillar': {
          const c = this.nearestEnemy(A.range);
          if (c) add(this.pillarTiles(c.tx, c.ty, A.wide ?? 0));
          break;
        }
        case 'purgeLight': case 'thunder': out.all = true; add(this.visibleEnemies()); out.self = id === 'purgeLight'; break;
        case 'flash': {
          for (let y = -A.range; y <= A.range; y++) for (let x = -A.range; x <= A.range; x++) if ((x || y) && ex.map.isVisible(hero.tx + x, hero.ty + y)) add([{ x: hero.tx + x, y: hero.ty + y }]);
          break;
        }
        case 'seal': { const u = this.sealTarget(); if (u) add([u]); break; }
        case 'swap': { const u = this.swapTarget(); if (u) { add([u]); out.move = T(u.tx, u.ty); } break; }
        case 'vault': { const c = this.vaultCell(); if (c) { add([c]); out.move = T(c.x, c.y); } break; }
        case 'backstep': { const p = this.dashCells(-dx, -dy, A.dist); add(p); if (p.length) out.move = T(p[p.length - 1].x, p[p.length - 1].y); break; }
        case 'sprint': { const p = this.dashCells(dx, dy, A.dist); add(p); if (p.length) out.move = T(p[p.length - 1].x, p[p.length - 1].y); break; }
        case 'pressSelf': { const u = this.pressSelfTarget?.(); if (u) add([u]); break; }
        default: out.self = true;   // 我慢の回復・結界・気配消しなど：自分にかかる
      }
    }
    // 見えている敵だけを、当たる子に
    const seen = new Set();
    for (const t of out.tiles) {
      const u = ex.unitAt(t.tx, t.ty);
      if (u?.kind === 'enemy' && u.hp > 0 && ex.map.isVisible(t.tx, t.ty) && !seen.has(u)) { seen.add(u); out.targets.push(u); }
    }
    // 壁の中は塗らない
    out.tiles = out.tiles.filter((t) => ex.map.isWalkable(t.tx, t.ty) || ex.unitAt(t.tx, t.ty));
    out.why = id ? this.skillBlocked(id) : out.targets.length ? this.attackBlocked() : '向いている方向に、届く敵がいない';
    return out;
  },

  /** 攻撃準備：主人公が動けるか（拘束・シーン・敗北のあいだは入れない） */
  aimAllowed() {
    return Boolean(this.exp && !this.exp.base && !this.bound && !this.defeated && !this.solo && !this.choice);
  },

  /** 押して届くか（壁を越えない一歩） */
  aimCanStep(dx, dy) {
    const hero = this.exp.hero;
    return canStep(this.exp.walk, hero.tx, hero.ty, dx, dy);
  }
};
