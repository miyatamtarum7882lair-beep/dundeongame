// File: src/dungeon/floorMap.js
// 1つの階の地図。壁・床・階段と、見たことのある場所、いま見えている場所を持つ。
import { computeFov } from './fov.js';
import { TILE, DECO } from './tiles.js';
import { stairAt, underAt } from './levels.js';
import { lightDomain } from './domainGround.js';
import { hearthSpots } from './hearths.js';
import { COLUMN_STYLES } from '../data/columns.js';

const SEE_THROUGH = new Set([DECO.VOID, DECO.WATER, DECO.HEDGE, DECO.TABLE, DECO.BARS, DECO.RAIL, DECO.FOUNTAIN, DECO.STALL, DECO.COUNTER, DECO.SOFA, DECO.TTABLE, DECO.CTABLE, DECO.PEW, DECO.PIANO, DECO.CAULDRON, DECO.SHRINE, DECO.LANTERN, DECO.SAKURA, DECO.DESK, DECO.ALTAR, DECO.GLAMP, DECO.CANDELA, DECO.HARP, DECO.TUB, DECO.HCAGE, DECO.ONSEN, DECO.ROCK, DECO.LAKE, DECO.PARASOL, DECO.ZATAKU, DECO.KUSURI,
  DECO.SDESK, DECO.TDESK, DECO.SICKBED, DECO.POOLW, DECO.VAULT, DECO.GPIANO, DECO.KCOUNTER, DECO.FLOWERBED, DECO.BENCH, DECO.PRESDESK, DECO.CAFETBL, DECO.TORIIP, DECO.DOMPROP,
  DECO.FLOATLAMP, DECO.BOAT, DECO.DAYBED, DECO.VANITY, DECO.WFOUNT, DECO.PLANTER,
  DECO.GACHA, DECO.SHOPSHELF, DECO.ACUNIT, DECO.VENTPIPE, DECO.ROOFGAP, DECO.TSUKUBAI /* 2026-12-31 新しいマップの低い置き物・ビルの谷間 */]);   // 水の都の低い置き物（2026-12-30）   // サキュバス学園の低い置き物（2026-12-19）   // 屋敷の低い置き物（2026-12-01）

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
    this.camp = gen.camp ?? null;   // 2026-12-06：拠点の飾り・置き物・魔法陣（ui/camp3d.js・ui/isle/）。面影の間も魔法陣だけ持つ
    this.look = gen.look ?? null;   // 'isle'：拠点の星空の浮島（ui/view/isleView.js）
    this.scenery = (gen.relief?.structures ?? []).filter((o) => o.scenery).map((o) => ({ kind: o.kind, x: o.x, y: o.y, w: o.w, h: o.h, ...o.scenery }));   // 2026-12-10：名所でない景色の飾り（奈落の裂け目。ui/stage1Craft.js）
    this.landmarks = (gen.relief?.structures ?? []).filter((o) => o.landmark).map((o) => ({ x: o.x, y: o.y, w: o.w, h: o.h, ...o.landmark, kind: o.kind }));   // 2026-12-04：ステージの名所（飾りは ui/landmarks3d.js）
    // 入れない置き物のマス（2026-12-31。塔の上の篝火）：柱と同じで、歩けず弾も通らないが、向こうは見える
    const posts = this.landmarks.filter((o) => o.kind === 'tower').map((o) => o.cy * this.w + o.cx);
    this.throne = gen.throne ?? null;   // ボスの玉座（2026-12-31。幅 3 マスの、まん中のマス。決めるのは explore/bossGate.js・絵は ui/throne3d.js）
    if (this.throne) for (const dx of [-1, 0, 1]) posts.push(this.throne.y * this.w + this.throne.x + dx);
    this.posts = posts.length ? new Set(posts) : null;
    // 骨組みの台（2026-12-28。櫓・見張り台。dungeon/relief/structures.js の yagura）：マス → 台。箱ではなく、柱と床板で描く（ui/relief/frameDeck.js）
    const frames = (gen.relief?.structures ?? []).filter((o) => o.frame);
    this.frames = frames.length ? new Map(frames.flatMap((o) => { const f = { ...o.frame, top: o.top }, out = []; for (let y = f.y; y < f.y + f.h; y++) for (let x = f.x; x < f.x + f.w; x++) out.push([y * this.w + x, f]); return out; })) : null;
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
    // 柱（2026-12-28。dungeon/columns.js）：tiles は床のまま。歩けない・弾が通らないのは tileAt が答える。向こうは見える
    this.columns = gen.columns?.list?.length ? new Map(gen.columns.list.map((c) => [c.y * this.w + c.x, c])) : null;
    this.columnLinks = gen.columns?.links ?? [];   // 柱から柱へ渡すもの（アーチ・梁・綱）
    this.arches = gen.columns?.arches ?? [];   // 通路の、壁から壁へのアーチ
    // 暖炉（2026-12-31。dungeon/hearths.js）：大食堂と酒場の、北の壁。壁の飾りだけ（歩ける所は変わらない）
    this.hearths = hearthSpots(this, gen.terrain === 'tavern' && gen.dcfg?.layout === 'district' ? gen.rooms : [...(gen.mansion?.rooms ?? []).filter((r) => r.kind === 'dining'), ...(gen.brothel?.castle?.rooms ?? []).filter((r) => r.kind === 'banquet' && r.w >= 7)]);   // 淫魔城の宴の間も
    this.own = gen.own ?? null;   // 形を自分で決める地形の、天井の割れ目・水の口・風車の場所（2026-12-31。dungeon/terrains/。見た目に使う）
    this.domains = null;   // 開いている、女の子の蜜室（2026-12-30。dungeon/domainGround.js）
    this.explored = new Uint8Array(this.w * this.h);
    this.visible = new Uint8Array(this.w * this.h);

    // 床に接している壁だけを描く（奥の壁は描かない）
    this.edge = new Uint8Array(this.w * this.h);
    this.computeEdges();
  }

  /** 床に接している壁の印（夢魔の寝室で、通路が移り変わったら描き直す） */
  computeEdges() {
    this.edge.fill(0);
    const wet = this.own?.inlets ? (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && this.deco[y * this.w + x] === DECO.WATER : () => false;   // 地下水路（2026-12-31）：水だけに面した壁（水の落ちる口の壁）も
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.tiles[y * this.w + x] !== TILE.WALL) continue;
        if (this.deco[y * this.w + x] === DECO.WATER || this.deco[y * this.w + x] === DECO.FOUNTAIN) { this.edge[y * this.w + x] = 1; continue; }   // 水・噴水は、いつも描く
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (this.openAt(x + dx, y + dy) || wet(x + dx, y + dy)) {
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

  /** マスの種類。柱のマスは、壁と同じ（歩けない）。絵で床かどうかを見るときは、tiles か openAt */
  tileAt(x, y) {
    if (!this.inBounds(x, y)) return TILE.WALL;
    const i = y * this.w + x;
    return this.columns?.has(i) || this.posts?.has(i) ? TILE.WALL : this.tiles[i];
  }

  columnAt(x, y) {
    return (this.inBounds(x, y) && this.columns?.get(y * this.w + x)) || null;
  }

  /** 床か、床の上に立つ置き物（壁の見た目では、床あつかい） */
  openAt(x, y) {
    if (!this.inBounds(x, y)) return false;
    const i = y * this.w + x;
    return this.tiles[i] !== TILE.WALL || this.deco[i] === DECO.DOMPROP || Boolean(this.openDeco?.has(this.deco[i]));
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
    return (this.tileAt(x, y) === TILE.WALL && !SEE_THROUGH.has(d) && !this.columnAt(x, y) && !this.posts?.has(y * this.w + x)) || d === DECO.ROOMDOOR;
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

  /** 地下への階段の口ごしに見えているだけの所か（peekStairs） */
  peekAt(x, y) { return Boolean(this.peek?.has(y * this.w + x)); }

  /** そのマスの子が、主人公を見て気づけるか：見えていて、気づく広さの中か、同じ明るい部屋（主人公に見える広さは、これより 1〜2 マス広い。2026-12-28） */
  canNotice(x, y) {
    if (!this.isVisible(x, y) || this.peekAt(x, y)) return false;
    const n = this.noticeAt, r = n?.room;
    if (!n || (x - n.x) ** 2 + (y - n.y) ** 2 <= this.noticeR ** 2 + 1) return true;
    return Boolean(r) && x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h;
  }

  roomAt(x, y) {
    return this.rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) ?? null;
  }

  /** 四角（x0..x1, y0..y1）の中に、見たことのあるマスが 1 つでもあれば、全部を見たことにする（淫魔城の大階段。2026-12-31） */
  exploreWhole(x0, y0, x1, y1) {
    let any = false, all = true;
    for (let y = Math.max(0, y0); y <= Math.min(this.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(this.w - 1, x1); x++) if (this.explored[y * this.w + x]) any = true; else all = false;
    if (!any || all) return;
    for (let y = Math.max(0, y0); y <= Math.min(this.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(this.w - 1, x1); x++) this.explored[y * this.w + x] = 1;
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
    // 高さ（2026-12-01）：回廊の上・高台からは遠くまで見渡せる（+highSee）。湯船の中（高さ −1）は、湯気で lowSee マスまで（2026-12-29：地下への階段・すり鉢の途中でも 2 マスになっていて、下りる途中で急に真っ暗になった）
    const hh = this.heightAt(hx, hy);
    const HS = B.mansionHeight ?? {};
    const baseR = this.duskR ?? D.fovRadius;
    const heightR = (r) => (hh > 0 || this.decoAt(hx, hy) === DECO.BALCONY ? r + (HS.highSee ?? 3) : hh === -1 && !underAt(this, hx, hy) ? Math.min(HS.lowSee ?? 2, r) : r);
    const radius = (r, darkR) => this.blindR ?? (dark ? darkR : inSteam ? Math.min(steamR, this.duskR ?? D.fovRadius) : rainR != null ? Math.min(rainR, D.fovRadius) : heightR(r));
    const darkR = B.floorThemes.themes.darkness.fovRadius, NL = B.dungeon.noticeLess ?? { near: 0, far: 0, from: 99 };
    const shore = this.terrain === 'aqueduct' && this.byWater(hx, hy) ? B.stages?.dungeon?.terrains?.aqueduct?.canal?.see ?? 0 : 0;   // 地下水路（2026-12-31）：水ぎわと橋の上は、見通しがいい
    this.fovR = radius(baseR + shore, darkR);   // いまの視界の半径（テスト・表示用）
    // 女の子が、見て気づく広さ（2026-12-28）：見える広さを 1〜2 マス広げたとき、気づかれる距離まで延びないように、その分を引く（canNotice）
    this.noticeR = radius(D.noticeRadius ?? baseR - (baseR >= NL.from ? NL.far : NL.near), darkR - NL.near);
    this.noticeAt = { x: hx, y: hy, room: null };
    computeFov(this, hx, hy, this.fovR, this.visible);
    if (this.terrain === 'fungus' && !dark && this.blindR == null) this.seeGlow(hx, hy, B.stages?.dungeon?.terrains?.fungus?.cave?.glow);
    this.peekStairs(hx, hy);
    if (D.roomLit && !dark && this.blindR == null) {
      const room = this.roomAt(hx, hy);
      this.noticeAt.room = room;
      if (room) {
        for (let y = room.y - 1; y <= room.y + room.h; y++) {
          for (let x = room.x - 1; x <= room.x + room.w; x++) {
            if (this.inBounds(x, y)) this.visible[y * this.w + x] = 1;
          }
        }
      }
    }
    if (this.height && this.blindR == null && !dark && steamR == null) this.seeDecks(hx, hy);
    if (this.domains && this.blindR == null) lightDomain(this, hx, hy);   // 女の子の蜜室の中（2026-12-30）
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

  /** 水ぎわ（となりに水がある）か、橋の上か */
  byWater(x, y) {
    if (this.decoAt(x, y) === DECO.BRIDGE) return true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.decoAt(x + dx, y + dy) === DECO.WATER) return true;
    return false;
  }

  /** 光るきのこの洞（2026-12-31）：灯りのまわりは、視界の外でも、見通せる所なら見える（暗い洞の奥に、明るい所が浮かぶ）。G：{ see 見える遠さ, r 灯りの広さ } */
  seeGlow(hx, hy, G) {
    const lamps = [...(this.columns?.values() ?? [])].filter((c) => COLUMN_STYLES[c.style]?.glow && Math.max(Math.abs(c.x - hx), Math.abs(c.y - hy)) <= (G?.see ?? 0) + (G?.r ?? 0));
    if (!lamps.length) return;
    const far = this.farSeen ??= new Uint8Array(this.w * this.h);
    computeFov(this, hx, hy, G.see, far);
    const R = Math.ceil(G.r);
    for (const c of lamps) for (let y = c.y - R; y <= c.y + R; y++) for (let x = c.x - R; x <= c.x + R; x++) if (this.inBounds(x, y) && far[y * this.w + x] && Math.hypot(x - c.x, y - c.y) <= G.r + 0.4) this.visible[y * this.w + x] = 1;
  }

  /** 高い床の上の面（2026-12-31）：見えているマスの、同じ高さのとなりも見える。下から見上げた台の、角や奥の 1 マスだけが、見ていない黒い四角に抜けていた */
  seeDecks(hx, hy) {
    const add = [], R = this.fovR + 1;
    for (let y = Math.max(1, hy - R); y <= Math.min(this.h - 2, hy + R); y++) for (let x = Math.max(1, hx - R); x <= Math.min(this.w - 2, hx + R); x++) {
      const i = y * this.w + x;
      if (!this.visible[i] || this.height[i] <= 0 || this.tiles[i] === TILE.WALL) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const k = i + dy * this.w + dx;
        if (!this.visible[k] && this.height[k] === this.height[i] && this.tiles[k] !== TILE.WALL) add.push(k);
      }
    }
    for (const k of add) this.visible[k] = 1;
  }

  /**
   * 地下への階段の途中（2026-12-29）：下の部屋・上の部屋の、階段の口から見える所も見える（前は、せまい階段のまっすぐ先しか見えず、下りるあいだ真っ暗だった）
   *   ここで見えた子は、まだこちらに気づかない（canNotice。peek）
   */
  peekStairs(hx, hy) {
    this.peek = null;
    const st = underAt(this, hx, hy) ? stairAt(this, hx, hy) : null;
    if (!st || this.blindR != null) return;
    const seen = new Uint8Array(this.visible.length), step = (x, y) => underAt(this, x, y) && stairAt(this, x, y);
    this.peek = new Set();
    for (const k of [1, -1]) {
      let x = hx, y = hy;
      for (let n = 0; n < 12 && step(x, y); n++) { x += st.dx * k; y += st.dy * k; }
      if (!this.isWalkable(x, y)) continue;
      computeFov(this, x, y, this.fovR, seen);
      for (let i = 0; i < seen.length; i++) if (seen[i] && !this.visible[i]) { this.visible[i] = 1; this.peek.add(i); }
    }
  }

  /** 草むらの中か */
  inTallGrass(x, y) {
    return this.decoAt(x, y) === DECO.GRASS;
  }
}