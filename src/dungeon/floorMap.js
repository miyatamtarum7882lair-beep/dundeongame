// File: src/dungeon/floorMap.js
// 1つの階の地図。壁・床・階段と、見たことのある場所、いま見えている場所を持つ。
import { TILE, DECO } from './generate.js';
import { computeFov } from './fov.js';

const SEE_THROUGH = new Set([DECO.VOID, DECO.WATER, DECO.HEDGE, DECO.TABLE, DECO.BARS, DECO.RAIL, DECO.FOUNTAIN, DECO.STALL, DECO.COUNTER, DECO.SOFA, DECO.TTABLE, DECO.CTABLE, DECO.PEW, DECO.PIANO, DECO.CAULDRON, DECO.SHRINE, DECO.LANTERN, DECO.SAKURA, DECO.DESK, DECO.ALTAR, DECO.GLAMP, DECO.CANDELA, DECO.HARP, DECO.TUB, DECO.HCAGE, DECO.ONSEN, DECO.ROCK, DECO.LAKE, DECO.PARASOL, DECO.ZATAKU, DECO.KUSURI,
  DECO.SDESK, DECO.TDESK, DECO.SICKBED, DECO.POOLW, DECO.VAULT, DECO.GPIANO, DECO.KCOUNTER, DECO.FLOWERBED, DECO.BENCH, DECO.PRESDESK, DECO.CAFETBL, DECO.TORIIP]);   // サキュバス学園の低い置き物（2026-12-19）   // 屋敷の低い置き物（2026-12-01）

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
    this.deco = gen.deco ?? new Uint8Array(this.w * this.h);
    this.tallMask = gen.tallMask ?? gen.relief?.tallMask ?? null;   // 天井の高い広間のまわりの壁（2026-12-02。見た目だけ）
    this.halls = gen.relief?.halls ?? [];
    this.under = gen.relief?.basement ?? null;   // 2026-12-18：地下（地下室・地下貯水槽・地下水路。dungeon/terrainRelief.js）：水・通路・入口の場所（見た目に使う）
    this.mansionLook = gen.dcfg?.layout === 'mansion' ? gen.terrain ?? (gen.mansion?.throne ? 'throne' : 'hall') : null;   // 2026-12-18：屋敷の見た目の種類（部屋の種類の階・1 階の玄関 hall・主の間 throne。ui/dungeonRealism.js）
    this.castleLook = gen.dcfg?.layout === 'brothel' ? gen.castleVariant ?? null : null;   // 2026-12-18：淫魔城のマップ（data/brothelFloors.js の id。ui/dungeonRealism.js）
    this.mansionWindows = gen.mansion?.decor?.windows ?? null;   // 屋敷の高窓（鏡は掛けない）
    this.skyBridges = (gen.relief?.structures ?? []).filter((o) => o.sky).map((o) => ({ kind: o.kind, sky: o.sky, canopy: Boolean(o.canopy) }));   // 2026-12-18：空中回廊・吊り橋（ミニマップに描く）
    this.camp = gen.camp ?? null;   // 2026-12-06：拠点の野営地のテント・焚き火・魔法陣（ui/camp3d.js）。面影の間も魔法陣だけ持つ
    this.look = gen.look ?? null;   // 'camp'：野営地（草原と同じ描き方）
    this.scenery = (gen.relief?.structures ?? []).filter((o) => o.scenery).map((o) => ({ kind: o.kind, x: o.x, y: o.y, w: o.w, h: o.h, ...o.scenery }));   // 2026-12-10：名所でない景色の飾り（奈落の裂け目。ui/stage1Craft.js）
    this.landmarks = (gen.relief?.structures ?? []).filter((o) => o.landmark).map((o) => ({ kind: o.kind, x: o.x, y: o.y, w: o.w, h: o.h, ...o.landmark }));   // 2026-12-04：ステージの名所（飾りは ui/landmarks3d.js）
    this.stairMeta = gen.stairMeta ?? gen.relief?.stairMeta ?? null;   // 2026-12-03：作るときに決めた段・梯子の向きと高さ（dungeon/levels.js）
    this.height = gen.height ?? null;   // 高さ（2026-12-01。屋敷の回廊・高台・湯船）：-1 低い・0 ふつう・1 高い   // 地面の飾り（草原の小道・草むら・花畑）
    this.terrain = gen.terrain ?? null;      // ステージ 2 の地形（meadow・forest・riverside・boss）
    this.deadEnds = gen.deadEnds ?? [];      // 行き止まりの奥のマス
    this.bridges = gen.bridges ?? [];
    this.bossSpot = gen.bossSpot ?? null;    // ボスの庭園：おひめさまの玉座
    this.boss = Boolean(gen.boss);
    this.bossMusic = Boolean(gen.bossMusic);   // 2026-12-15：ボスの曲だけ鳴らす階（東洋の町の楼閣の庭）
    this.district = gen.district ?? null;   // 繁華街の街区のしくみの場所（噴水・スポットライト・席・賭けのイベント）
    this.castleHalls = gen.castleHalls ?? null;   // 淫魔城の大階段（2026-12-05。generate.js の castleStairHallPlan）
    this.openDeco = gen.openDeco ?? null;   // 淫魔城の置き物・吹き抜け：壁だが、となりの壁からは床に見える（2026-12-05）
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
            if (this.openAt(x + dx, y + dy)) {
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

  /** 床か、床の上に立つ置き物（壁の見た目では、床あつかい） */
  openAt(x, y) {
    if (!this.inBounds(x, y)) return false;
    const i = y * this.w + x;
    return this.tiles[i] !== TILE.WALL || Boolean(this.openDeco?.has(this.deco[i]));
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
  /** そのマスの高さ（-1 低い・0 ふつう・1 高い。高さの無い階は 0） */
  heightAt(x, y) {
    return this.height && this.inBounds(x, y) ? this.height[y * this.w + x] : 0;
  }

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
    const steamR = this.terrain === 'bath' && D.layout !== 'mansion' ? (B.stages?.dungeon?.terrains?.bath?.bath?.steamR ?? 2) : null;   // 霧の浴場はステージ 1 だけ（屋敷の大浴場は、湯船の中だけ見えにくい）
    const inSteam = steamR != null && this.decoAt(hx, hy) === DECO.STEAM;
    // 雨の裏通り（ステージ 3）：雨で rainR マスまで。軒下に立っていると、ふつうに遠くまで見える
    const rainR = this.terrain === 'rain' && this.decoAt(hx, hy) !== DECO.EAVES ? (B.stages?.district?.terrains?.rain?.rain?.rainR ?? 3) : null;
    // 高さ（2026-12-01）：回廊の上・高台からは遠くまで見渡せる（+highSee）。湯船の中（低い）は、湯気で lowSee マスまで
    const hh = this.heightAt(hx, hy);
    const HS = B.mansionHeight ?? {};
    const baseR = this.duskR ?? D.fovRadius;
    const heightR = hh > 0 || this.decoAt(hx, hy) === DECO.BALCONY ? baseR + (HS.highSee ?? 3) : hh < 0 && hh > -3 ? Math.min(HS.lowSee ?? 2, baseR) : baseR;   // 地下室（深い所）は、灯りのある部屋
    this.fovR = this.blindR ?? (dark ? B.floorThemes.themes.darkness.fovRadius : inSteam ? Math.min(steamR, this.duskR ?? D.fovRadius) : rainR != null ? Math.min(rainR, D.fovRadius) : heightR);   // いまの視界の半径（テスト・表示用）
    computeFov(this, hx, hy, this.fovR, this.visible);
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