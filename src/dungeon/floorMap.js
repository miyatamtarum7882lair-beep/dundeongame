// File: src/dungeon/floorMap.js
// 1つの階の地図。壁・床・階段と、見たことのある場所、いま見えている場所を持つ。
import { TILE, DECO } from './generate.js';
import { computeFov } from './fov.js';

const SEE_THROUGH = new Set([DECO.WATER, DECO.HEDGE, DECO.TABLE, DECO.BARS, DECO.RAIL, DECO.FOUNTAIN, DECO.STALL, DECO.COUNTER, DECO.SOFA, DECO.TTABLE, DECO.CTABLE, DECO.PEW, DECO.PIANO, DECO.HORSE, DECO.CAULDRON, DECO.SHRINE]);   // 屋敷の低い置き物（2026-12-01）

export class FloorMap {
  constructor(gen) {
    this.w = gen.w;
    this.h = gen.h;
    this.tiles = gen.tiles;
    this.rooms = gen.rooms;
    this.start = gen.start;
    this.stairs = gen.stairs;
    this.theme = gen.theme ?? null;   // 特別な階（data/floorThemes.js）
    this.stageId = gen.stageId ?? null;   // ステージ（data/stages.js）
    this.dcfg = gen.dcfg ?? null;         // そのステージの地形・視界の設定（なければ balance.dungeon）
    this.deco = gen.deco ?? new Uint8Array(this.w * this.h);   // 地面の飾り（草原の小道・草むら・花畑）
    this.terrain = gen.terrain ?? null;      // ステージ 2 の地形（meadow・forest・riverside・boss）
    this.deadEnds = gen.deadEnds ?? [];      // 行き止まりの奥のマス
    this.bridges = gen.bridges ?? [];
    this.bossSpot = gen.bossSpot ?? null;    // ボスの庭園：おひめさまの玉座
    this.boss = Boolean(gen.boss);
    this.district = gen.district ?? null;   // 繁華街の街区のしくみの場所（噴水・スポットライト・席・賭けのイベント）
    this.explored = new Uint8Array(this.w * this.h);
    this.visible = new Uint8Array(this.w * this.h);

    // 床に接している壁だけを描く（奥の壁は描かない）
    this.edge = new Uint8Array(this.w * this.h);
    this.computeEdges();
  }

  /** 床に接している壁の印（夢魔の寝室で、通路が移り変わったら描き直す） */
  computeEdges() {
    this.edge.fill(0);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.tiles[y * this.w + x] !== TILE.WALL) continue;
        if (this.deco[y * this.w + x] === DECO.WATER || this.deco[y * this.w + x] === DECO.FOUNTAIN) { this.edge[y * this.w + x] = 1; continue; }   // 水・噴水は、いつも描く
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (this.tileAt(x + dx, y + dy) !== TILE.WALL) {
              near = true;
              break;
            }
          }
        }
        if (near) this.edge[y * this.w + x] = 1;
      }
    }
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  tileAt(x, y) {
    return this.inBounds(x, y) ? this.tiles[y * this.w + x] : TILE.WALL;
  }

  isWalkable(x, y) {
    return this.tileAt(x, y) !== TILE.WALL;
  }

  isOpaque(x, y) {
    // 大娼館の個室の扉：閉じていると、向こうが見えない
    // 川・堀（DECO.WATER）は通れないが、向こうは見える
    //   お花畑の生け垣（DECO.HEDGE）も、低いので向こうが見える
    const d = this.decoAt(x, y);
    //   繁華街の噴水・屋台・カウンター・ソファ・テーブルも、低いので向こうが見える
    return (this.tileAt(x, y) === TILE.WALL && !SEE_THROUGH.has(d)) || d === DECO.ROOMDOOR;
  }

  /** 2 階の回廊の上か（吹き抜けの大広間） */
  onBalcony(x, y) {
    return this.decoAt(x, y) === DECO.BALCONY;
  }

  decoAt(x, y) {
    return this.inBounds(x, y) ? this.deco[y * this.w + x] : DECO.NONE;
  }

  isVisible(x, y) {
    return this.inBounds(x, y) && this.visible[y * this.w + x] === 1;
  }

  roomAt(x, y) {
    return this.rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) ?? null;
  }

  // 主人公が動くたびに呼ぶ
  updateVisibility(hx, hy, B) {
    const D = this.dcfg ?? B.dungeon;
    const dark = this.theme?.id === 'darkness';
    // 目隠し（エリートの目隠しの手）：まわりだけ
    // 夕暮れの野ばら（duskR）：日が傾くほど、狭い
    // 霧の浴場（ステージ 1）：湯気の中にいると steamR マスまで。湯気のマスは、steamR より遠いと見えない（奥の子に気づけない）
    const steamR = this.terrain === 'bath' ? (B.stages?.dungeon?.terrains?.bath?.bath?.steamR ?? 2) : null;
    const inSteam = steamR != null && this.decoAt(hx, hy) === DECO.STEAM;
    // 雨の裏通り（ステージ 3）：雨で rainR マスまで。軒下に立っていると、ふつうに遠くまで見える
    const rainR = this.terrain === 'rain' && this.decoAt(hx, hy) !== DECO.EAVES ? (B.stages?.district?.terrains?.rain?.rain?.rainR ?? 3) : null;
    computeFov(this, hx, hy, this.blindR ?? (dark ? B.floorThemes.themes.darkness.fovRadius : inSteam ? Math.min(steamR, this.duskR ?? D.fovRadius) : rainR != null ? Math.min(rainR, D.fovRadius) : this.duskR ?? D.fovRadius), this.visible);
    if (D.roomLit && !dark && this.blindR == null) {
      const room = this.roomAt(hx, hy);
      if (room) {
        for (let y = room.y - 1; y <= room.y + room.h; y++) {
          for (let x = room.x - 1; x <= room.x + room.w; x++) {
            if (this.inBounds(x, y)) this.visible[y * this.w + x] = 1;
          }
        }
      }
    }
    for (let i = 0; i < this.visible.length; i++) {
      if (this.visible[i]) this.explored[i] = 1;
    }
    // 湯気（霧の浴場）：地面は覚えるが、steamR マスより先の子は見えない（部屋の明かりでも）
    if (steamR != null) {
      for (let k = 0; k < this.visible.length; k++) {
        if (!this.visible[k] || (!inSteam && this.deco[k] !== DECO.STEAM)) continue;   // 湯気の中にいれば、どのマスも
        if (Math.max(Math.abs((k % this.w) - hx), Math.abs(Math.floor(k / this.w) - hy)) > steamR) this.visible[k] = 0;
      }
    }
    // 草むらの奥は見えない（地面は覚えるが、中にいる子は、近くに来ないと見えない）
    const see = B.stages?.[this.stageId]?.tallGrass?.seeRange;
    if (see != null) {
      for (let i = 0; i < this.visible.length; i++) {
        if (!this.visible[i] || this.deco[i] !== DECO.GRASS) continue;
        const x = i % this.w;
        const y = (i - x) / this.w;
        if (Math.max(Math.abs(x - hx), Math.abs(y - hy)) > see) this.visible[i] = 0;
      }
    }
  }

  /** 草むらの中か */
  inTallGrass(x, y) {
    return this.decoAt(x, y) === DECO.GRASS;
  }
}