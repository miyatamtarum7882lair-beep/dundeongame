// File: src/ui/view/levelRows.js
// DungeonView のメソッド：高い床・段・地下（掘り下げた所）の、手前の面・横の面・天板
import { gardenVoidH } from '../garden3d.js';
import { seenDist } from '../voidScenery.js';
import { stairAt, hasLevels, levelH, levelAt, standTop, inUnder } from '../../dungeon/levels.js';
import { MANSION_SPAN } from '../dungeonRealism.js';
import { stage1SpanStyle, chasmAt, drawChasmFloor, chasmGlowGL } from '../stage1Craft.js';
import { CASTLE_MAPS } from '../../data/castleMaps.js';
import { FLOOR_ANIM } from './floorTiles.js';
import { paintTile, drawBox, drawBoxGL } from '../district3d.js';
import { drawSpanDeck, spanAt, drawSpanPersp, spanAbove, drawRiverBridgePersp } from '../span3d.js';
import { drawMansionFloor } from '../mansionView.js';
import { drawMeadowGround } from '../meadow3d.js';
import { drawDistrictFloor } from '../districtView.js';
import { drawStreetTile } from '../street3d.js';
import { levelShade, hasBalconyNear } from './groundKit.js';
import { persp } from '../perspective.js';
import { glSceneActive, glUnder, glFx, glInBox, glQuad, glClipBelow, glSnap } from '../glScene.js';
import { levelCellBox } from '../cellBox.js';
import { hangLampGL, drawBarsGL, drawCellarBarrelsGL } from '../cellarProps.js';
import { tint01, drawPitGL } from '../pitGL.js';
import { drawPitPersp, drawLadderPersp, drawStairPersp, shadeBoxPersp } from '../levels3d.js';
import { castleHallCell } from './castleVoid.js';
import { rimRows, lowRows } from './pitRim.js';
import { topKind, meltAt } from '../wallMelt.js';
import { bathRoomAt } from '../bath3d.js';
import { caveWallArt, earthFaceArt } from '../meadowCave.js';
import { tileHash } from '../mapRealism.js';
import { faceOf } from '../relief/raised.js';
import { shrineRoomAt } from '../shrine3d.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { drawPuddleCap, WATER_DROP, waterCapArt } from '../realism/puddles.js';
import { underLampSpots } from '../realism/mirrors.js';
import { paintDeck } from '../relief/trimArt.js';
import { drawStoneFloor, wallFootTile } from '../stone/floor.js';
import { stoneLookOf } from '../terrains/stoneLook.js';
import { drawBalconyTile } from '../stone/props.js';
import { drawWallGL } from '../stone/gpu.js';
/** 地下の柱のすぐ裏（2026-12-31）：柱の陰で、まだ見ていない 1 マス。奥の壁が、そこだけ黒く抜けて見えた。となりの床を見ていれば、つづきとして描く */
const behindPost = (map, i) => map.height?.[i] < 0 && map.tiles[i] !== TILE.WALL && map.explored[i + map.w] && map.tiles[i + map.w] === TILE.WALL && map.height[i + map.w] < 0 && map.deco[i + map.w] !== DECO.WATER && [i - 1, i + 1].some((k) => map.height[k] < 0 && map.explored[k]);
/** 屋上のネオン（2026-12-31）：まわりに建物が無く、まだ見ていない台が、夜空の前に黒い箱で立って見えた。ひと続きの台のどこかを見てから描く */
const topSeenNear = (map, x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i, b = y + j, k = b * map.w + a; if (a >= 0 && b >= 0 && a < map.w && b < map.h && map.explored[k] && map.height[k] > 0) return true; } return false; };
const UNSEEN_FAR = 4;   // まだ見ていない高い床を、見た所から何マスまで描くか（部屋のあいだの上面と同じ）

/**
 * 地面の切り口を描くマス（2026-12-18。cellarCapRow）：地上（高さ 0 以上）のマスのうち、北の 8 行・左右 2 列のどこかに地下があるもの。地図ごとに 1 度だけ作る
 */
function cellarCapMask(map) {
  if (map._capMask && map._capMaskH === map.height) return map._capMask;
  const { w, h } = map;
  const under = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = Math.floor(i / w);
    if (map.height[i] < 0 || (stairAt(map, x, y)?.bot ?? 0) < 0) under[i] = 1;
  }
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (under[i]) continue;
    let near = false;
    for (let dy = 1; dy <= 8 && !near; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y - dy;
      if (nx >= 0 && ny >= 0 && nx < w && under[ny * w + nx]) { near = true; break; }
    }
    if (near) mask[i] = 1;
  }
  map._capMask = mask;
  map._capMaskH = map.height;
  return mask;
}

const RELIEF_PAL = {
  dungeon: { face: '#4a3c5e', side: '#382c4a', edge: '#b8a2d8', stair: { tread: '#9a8ab4', riser: '#5c4c76', side: '#43365a' }, pitWall: '#3e3252', pitNorth: '#54466c' },
  balcony: { face: '#9a5c7e', side: '#7a4766', edge: '#f9dbe8' },
  shrine: { face: '#8a8478', side: '#6b665f', edge: '#7fb85a', stair: { tread: '#bdb7ab', riser: '#857f77', side: '#6b665f' } },   // 狐の社（中庭）の石垣と石段
  mansion: { face: '#5a2a48', side: '#45203a', edge: '#c9a24a', pitWall: '#8a5a78', pitNorth: '#b0789a' },
  bath: { face: '#cfc4d2', side: '#a898ac', edge: '#d9b45a', pitWall: '#b4a2b8', pitNorth: '#e6dce8', stair: { tread: '#e6dde8', riser: '#b8a8bc', side: '#9a8a9e' } },   // 大浴場（2026-12-03）：大理石の湯船の中の通り道
  meadow: { face: '#6b4a2c', side: '#4e3520', edge: '#7ec850', stair: { tread: '#c8b894', riser: '#7a6a50', side: '#5a4a36' }, pitWall: '#5a4028', pitNorth: '#6b4a2c' },
  city: { face: '#5c5670', side: '#46405a', edge: '#d0c8ea', stair: { tread: '#aaa4be', riser: '#6c6684', side: '#504a64' }, pitWall: '#3e3a52', pitNorth: '#5c5670' },
  brothel: { face: '#5a1830', side: '#3e1022', edge: '#ffd36b', stair: { tread: '#c0305a', riser: '#7a1838', side: '#4a1024' }, pitWall: '#4a1024', pitNorth: '#6a1c3a' }
};

/** 橋の形（東洋の町・学園。ほかの街は鉄骨） */
const CITY_SPAN = { fountainCourt: 'marble', onsen: 'lacquer', inn: 'wood', apothecary: 'wood', sakura: 'lacquer', lakeside: 'wood', dormShrine: 'lacquer', bookMusic: 'wood', canteen: 'wood', gymField: 'marble', poolBeach: 'marble' };

/** 地下・くぼみの床に立つ、すき間のある置き物（樽・鉄格子）：下の床と、うしろの壁も描く（2026-12-31：前は、黒い四角の中に浮いていた） */
const lowProp = (map, i) => map.height?.[i] < 0 && map.tiles[i] === TILE.WALL && (map.deco[i] === DECO.BARREL || map.deco[i] === DECO.BARS);
/** その置き物の足もとの床の絵：となりの、低い床のマスから借りる */
function lowFloorBy(map, x, y) {
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const nx = x + dx, ny = y + dy, k = ny * map.w + nx;
    if (nx >= 0 && ny >= 0 && nx < map.w && ny < map.h && map.tiles[k] !== TILE.WALL && map.height[k] < 0 && !stairAt(map, nx, ny)) return [nx, ny];
  }
  return [x, y];
}

/** 高い床・段・地下の、面と天板 */
export const levelRowMethods = {
  /**
   * 遠近：その行の床の高低（2026-12-02。dungeon/levels.js）。カメラの列から遠いマスから
   *   高い床（回廊・高台・手すりの台）：一段上がった箱。低い側に段の面
   *   階段：段ごとの踏み面と蹴上げ（ui/levels3d.js）
   *   低い床（湯船の通り道）：沈んだ床と内側の壁
   */
  /** 景色の上面の高さ（壁の天板と同じ） */
  voidWH(map, PC, WH, mansion, brothel, exp) {
    if (mansion && gardenVoidH(exp) != null) return gardenVoidH(exp);   // 庭園の階：通路の生け垣とつづきの植え込み（2026-12-28）
    if (map.dcfg?.layout === 'district') return (PC.cityWallH ?? 128) * 0.85;   // 繁華街の屋内（天井の高さ。ui/district3d.js）
    return mansion ? PC.mansionWallH ?? 184 : brothel ? PC.brothelWallH ?? 184 : WH;
  },

  /** 橋の形（2026-12-10。ui/span3d.js）：ステージ・マップごと */
  spanStyle(map, kind = null) {
    const k = kind ?? (map.stageId === 'meadow' ? 'meadow' : map.dcfg?.layout === 'district' ? 'city' : map.dcfg?.layout === 'mansion' ? 'mansion' : map.dcfg?.layout === 'brothel' ? 'brothel' : 'dungeon');
    if (k === 'meadow') return 'rope';
    if (k === 'city') return CITY_SPAN[map.terrain] ?? 'steel';   // 東洋の町は朱塗り・木、学園は大理石・木（2026-12-28）
    if (k === 'mansion') return MANSION_SPAN[map.mansionLook] ?? 'marble';   // 2026-12-18：書庫は木・時計塔は鉄・社は朱塗り
    if (k === 'brothel') return 'rose';
    return stage1SpanStyle(map);
  },

  /** まだ見ていない高い床のうち、見た所の近く（2026-12-28）：暗い上面だけ描く。前は描かず、台の上に四角い穴が空いて、下の地面が見えていた */
  unseenTop(map, x, y) {
    const i = y * map.w + x;
    return map.height?.[i] > 0 && map.tiles[i] !== TILE.WALL && map.deco[i] !== DECO.VOID && !map.frames?.has(i) && !stairAt(map, x, y) && !spanAt(map, x, y) && (this.cellarK ?? 0) < 0.02 && seenDist(map, x, y) <= UNSEEN_FAR && (map.terrain !== 'rooftop' || topSeenNear(map, x, y));
  },

  /** まだ見ていない段のうち、ひと続きのどこかを見た段（2026-12-31）：残りも暗く描く。前は、木や台のかげで一部だけ見えると、1 段だけが宙に立っていた */
  stairSeen(map, x, y) {
    const st = stairAt(map, x, y);
    if (!st || st.bot < 0 || (this.cellarK ?? 0) >= 0.02) return false;
    const q = [[x, y]], done = new Set([y * map.w + x]);
    for (let k = 0; k < q.length && k < 12; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = q[k][0] + dx, ny = q[k][1] + dy, i = ny * map.w + nx;
      if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || done.has(i) || !stairAt(map, nx, ny)) continue;
      if (map.explored[i]) return true;
      done.add(i);
      q.push([nx, ny]);
    }
    return false;
  },
  /** 地下の、まだ見ていない床（見た床のとなり 3 マスまで）：暗い土の面（2026-12-31：前は、黒い四角の抜けになっていた） */
  darkUnder(map, y, xs, camX, camY, RH, kind) {
    const T = this.B.tile.size, dark = kind === 'meadow' ? '58,44,30' : kind === 'city' ? '40,30,52' : '44,32,58';
    glFx(-1000, 0, this._farFog?.(y) ?? 0);
    for (const x of xs) {
      const d = seenDist(map, x, y);
      if (d > 3) continue;
      const b = map.height[y * map.w + x] * RH, x0 = x * T - camX, y0 = y * T - camY, P = [[x0, y0], [x0 + T, y0], [x0 + T, y0 + T], [x0, y0 + T]].map(([a, c]) => persp.ground(a, c, b));
      if (P.some((p) => p.z <= 1)) continue;
      glQuad(null, ...P, 0, 0, 0, 0, tint01(`rgba(${dark},1)`, 0.62 * (1 - (d - 1) / 3) * (this._farCut?.(y) ?? 1)));
    }
    glFx();
  },

  levelsRowPersp(g, map, exp, y, xa, xb, camX, camY, time, kind = 'dungeon', cityT = null) {
    if (!hasLevels(map) || y < 0 || y >= map.h) return;
    const mansion = kind === 'mansion';
    const PAL = (kind === 'brothel' && CASTLE_MAPS[this._castle?.theme]?.pal) || (RELIEF_PAL[kind] ?? RELIEF_PAL.dungeon);   // 淫魔城の 2〜6 階：マップごとの段の色（2026-12-05）
    const T = this.B.tile.size;
    const RH = levelH(map, this.B.render.persp);
    const inside = (x, yy) => x >= 0 && yy >= 0 && x < map.w && yy < map.h;
    const solid = (x, yy) => !inside(x, yy) || (map.tiles[yy * map.w + x] === TILE.WALL && map.deco[yy * map.w + x] !== DECO.RAIL);
    // 真上から描いた床の絵（sx, sy のマスの床を、x, y のマスの絵として）
    // 2026-12-04（軽量化）：屋敷の動かない床は、絵を覚えておく（前は、段の上のマスごとに、毎フレーム描き直していた）
    const capOf = (x, sx = x, sy = y) => {
      const k = sy * map.w + sx;
      if (mansion && this.mansionStatic(map, exp, k)) {
        // 動くところ（温室の蔓・音楽室のハートなど）は、止めた形で、覚えた絵に入れる（2026-12-27。前は、動く床を持つ部屋の高い所のマスを、
        //   動かないマスまで、毎コマ描き直して GPU へ送り直していた：舞踏室の段差で、1 コマ 10ms ほど。床を巡るスポットは、明かりの地図にも入っている）
        const rid = this.mansionRidAt(exp, k), an = rid === 'ballroom' ? null : FLOOR_ANIM[rid];
        //   大浴場の、湯の中の通り道だけは、湯の光と花びらを 1 秒に 4 回描き直す（ゆっくりなので、毎コマと見分けがつかない）
        const beat = rid === 'bath' && map.height?.[k] < 0 ? Math.floor(time * 4) : 0;
        const e = this.tileSlot(map, `c${y * map.w + x}:${k}`, `${map.tiles[k]},${map.deco[k]},${beat}`, x, y, (gs) => { paintCap(gs, FLOOR_ANIM[rid] ? -1 : 0); an?.(gs, exp, map, sx, sy, T, beat / 4); }, true);
        if (e) return e;
      }
      const glow = under && kind === 'dungeon' && chasmAt(map, sx, sy);   // 奈落の裂け目の底：動く光は、GPU で別に重ねる（chasmGlowGL）。絵は覚えておける
      if (!mansion && this.keepCaps && (glow || this.capStill(map, kind, k))) {   // 2026-12-25：城・迷宮・草原・街の、動かない高台と地下の床も（前は、見えている段のマスを 1 コマに 30 枚ほど描き直して、GPU へ送り直していた）
        const seen = kind === 'meadow' ? `:${map.explored[k]}${map.visible[k]}` : '';   // 草原は、見えていない所の暗さまで、床の絵に入っている
        const e = this.tileSlot(map, `c${y * map.w + x}:${k}`, this.floorSig(map, sx, sy) + seen, x, y, (gs) => paintCap(gs, glow ? null : 0), true);
        if (e) return e;
      }
      return paintTile(T, x, y, (gs) => paintCap(gs, time), 'raised');
      function paintCap(gs, time) {
        gs.translate((x - sx) * T, (y - sy) * T);
        if ((mansion || kind === 'brothel') && inUnder(map, sx, sy)) { if (map.deco[k] === DECO.BRIDGE) drawSpanDeck(gs, self._real?.bridge === 'wood' ? 'wood' : 'stone', { dir: map.deco[k - 1] === DECO.WATER || map.deco[k + 1] === DECO.WATER ? 'ns' : 'ew' }, sx, sy, T); else drawStoneFloor(gs, sx, sy, T); }   // 2026-12-18：屋敷の地下は石の床・地下の橋
        else if (mansion) drawMansionFloor(self, gs, map, exp, sx, sy, false, time, false);
        else if (map.deco[k] === DECO.BALCONY) drawBalconyTile(gs, map, sx, sy, T);
        else if (kind === 'meadow') drawMeadowGround(gs, map, sx, sy, T, time, map.height?.[k] > 0);   // 台の上は、箱の色で暗くする（2026-12-31：二重に暗くなり、見えていない台の麦畑が真っ黒だった）
        else if (kind === 'city') {   // 2026-12-28：床板の決まりがあれば板・タイル。無ければ、その街区の地面の絵（東洋の町・学園は、暗い色の床になっていた）
          const dk = map.height?.[k] > 0 ? self.reliefAt(map, exp, sx, sy, kind, RH).deck : null;
          if (dk) paintDeck(gs, dk, sx, sy, T);
          else if (!(map.height?.[k] > 0) || !drawStreetTile(gs, map, T, sx, sy, map.deco[k], cityT, map.district)) drawDistrictFloor(gs, T, sx, sy, map.deco[k], cityT, map.tiles[k] === TILE.STAIRS, time, map);
        }
        else if (kind === 'brothel') self.drawBrothelFloor(gs, sx, sy, false);
        else if (map.deco[k] === DECO.BRIDGE && map.height?.[k] < 0) drawSpanDeck(gs, 'stone', { dir: map.deco[k - 1] === DECO.WATER || map.deco[k + 1] === DECO.WATER ? 'ns' : 'ew' }, sx, sy, T);   // 地下水路の石橋（2026-12-18）
        else if (kind === 'dungeon' && map.height?.[k] > 0 && self.reliefAt(map, exp, sx, sy, kind, RH).deck) paintDeck(gs, self.reliefAt(map, exp, sx, sy, kind, RH).deck, sx, sy, T);   // 書庫の板・浴場のタイル（2026-12-27）
        else { const cf = chasmAt(map, sx, sy); const look = cf ? null : stoneLookOf(map); if (cf) drawChasmFloor(gs, map, sx, sy, T, time, cf); else if (look) look.floor(gs, map, sx, sy, T); else drawStoneFloor(gs, sx, sy, T); }   // 奈落の裂け目の底（2026-12-10）
        if (self._real && map.height?.[k] < 0) drawPuddleCap(gs, map, self._real, T, sx, sy);   // 地下の通路の水たまりのぬれ（2026-12-18）
        if (map.height || hasLevels(map)) levelShade(gs, map, sx, sy, T);   // となりの、もっと高い所の足もとの影（2026-12-03）
      }
    };
    const self = this;
    const xs = [], unseen = [];
    for (let x = xa; x <= xb; x++) {
      const i = y * map.w + x;
      if (!inside(x, y)) continue;
      if (!map.explored[i]) {
        if (glSceneActive() && (this.unseenTop(map, x, y) || this.stairSeen(map, x, y))) xs.push(x);
        else if (behindPost(map, i)) xs.push(x);
        else if (glUnder() && map.height?.[i] < 0) unseen.push(x);
        continue;
      }
      if (map.tiles[i] === TILE.WALL && map.deco[i] !== DECO.RAIL && !(map.height?.[i] > 0) && !(map.deco[i] === DECO.WATER && map.height?.[i] < 0) && !(kind === 'meadow' && map.height?.[i] < 0 && map.deco[i] === DECO.NONE) && !lowProp(map, i)) continue;   // 2026-12-18：草原の地下の、土と岩の柱・太い根も   // 2026-12-03：高台の上の置き物（壁）の下にも台。2026-12-18：地下の水路・水槽も
      if (levelAt(map, x, y) !== 0 || stairAt(map, x, y) || spanAt(map, x, y)) xs.push(x);
    }
    if (unseen.length) this.darkUnder(map, y, unseen, camX, camY, RH, kind);
    const rise = Math.max(0, 1 - (this.cellarK ?? 0));   // 地下にいるあいだ：地上の台・段・橋は、壁といっしょに消す（2026-12-31：黒い空に、台だけが浮いていた）
    const camCol = (persp.tx + camX) / T - 0.5;
    xs.sort((a, b) => Math.abs(b - camCol) - Math.abs(a - camCol));
    // 2026-12-02：地下室にいる：主人公より手前（南）の行の段・穴は、土の中なので薄く（主人公を隠さない）
    const ghostRow = (this.cellarK ?? 0) > 0.5 && this.heroPos && y > Math.round(this.heroPos.y);
    const heroLv = exp.hero ? levelAt(map, exp.hero.tx, exp.hero.ty) : 0;
    // 2026-12-03：主人公より手前（南）の、主人公より高い台・段は、主人公を隠さないよう透ける（1 階ぶんの高さになったので）
    const hp = this.heroPos;
    const heroTop = exp.hero ? standTop(map, exp.hero.tx, exp.hero.ty) : 0;
    const fadeFront = (x, top) => hp && y > hp.y + 0.2 && y <= hp.y + 1 + Math.max(1, (top - heroTop) / 2) && Math.abs(x - hp.x) <= 1.6 + (top - heroTop) / 3 && top > heroTop;
    // 2026-12-04：高い所の箱は、GPU が使えれば GPU にためる（ui/glScene.js）。段・穴・梯子は 2D（g が包まれていれば、ためた面を先に貼ってから）
    const onGpu = glSceneActive(), under = glUnder();
    for (const x of xs) {
      const i = y * map.w + x;
      const pillar = kind === 'meadow' && map.tiles[i] === TILE.WALL && map.deco[i] === DECO.NONE && map.height?.[i] < 0;   // 草原の地下の柱（上は地面の高さ）
      const top0 = pillar ? 0 : stairAt(map, x, y)?.top ?? levelAt(map, x, y);
      const ghost = ghostRow && top0 > heroLv;
      const up = top0 > 0 ? rise : 1;
      if (up <= 0.02) continue;
      // 2026-12-24：主人公より手前の高い台・段も、不透明のまま。GPU の箱は、主人公の体のまわりだけ溶ける（ui/wallMelt.js）。2D の段は、姿の所をくり抜く
      const st = stairAt(map, x, y);
      if (onGpu && (!ghost || under) && !spanAt(map, x, y) && !st && levelAt(map, x, y) > 0) {
        // まだ見ていない台（外）：遠いほど、もやにまぎれる（2026-12-31：もやの中に、黒い箱が立って見えた）
        const veil = map.explored[i] || !this._atmos?.outdoor ? 0 : Math.min(0.72, 0.26 * seenDist(map, x, y));
        const grass = veil > 0 && kind === 'meadow' ? this._mist : null;   // 草原：地面と同じ、もやの中の草の色へ（2026-12-31：夕焼けの階で、台が桃色の板に見えた）
        glFx(y, topKind(levelAt(map, x, y)), Math.max(grass ? 0 : veil, this._farFog?.(y) ?? 0));
        const done = this.raisedBoxGL(map, exp, x, y, camX, camY, kind, RH, capOf, (ghost ? 0.22 : 1) * up * (this._farCut?.(y) ?? 1), grass && { rgb: grass, k: Math.min(0.78, 0.08 + 0.18 * seenDist(map, x, y)) });
        glFx();
        if (done || !map.explored[i]) continue;
      }
      if (st && onGpu && (under || (!ghost && st.bot >= 0)) && !spanAt(map, x, y)) {   // 2026-12-27：段・梯子も GPU で（前は 2D。1 マスごとに、ためた面を貼っていた）
        const al = (ghost ? (st.ladder ? 0.22 : 0.12) : 1) * up * (this._farCut?.(y) ?? 1);
        const noClip = castleHallCell(map, x, y) || (this.cellarK ?? 0) > 0.5;   // 淫魔城の大階段：カメラが段の中まで下りるので、穴の口で切らない
        glFx(y, topKind(st.top), this._farFog?.(y) ?? 0);
        if (st.bot < 0) this.stairPit(g, map, exp, x, y, x * T - camX, y * T - camY, kind, castleHallCell(map, x, y) ? RELIEF_PAL.brothel : PAL, RH, st, inside, noClip, al);
        this.stairCellGL(map, exp, x, y, camX, camY, kind, RH, st, al, noClip);
        glFx();
        continue;
      }
      const al = (ghost ? (stairAt(map, x, y) ? 0.12 : 0.22) : !onGpu && fadeFront(x, top0) ? 0.32 : 1) * up * (this._farFade?.(y) ?? 1);   // 2026-12-18：手前の段は、もっと薄く（前は、白っぽい段の塊が画面の下をふさいでいた）   // 主人公より高いものだけ。遠くの端は薄く（2026-12-06）
      const cut = ghost || fadeFront(x, top0);   // 2026-12-18：透かす段・台は、主人公の姿の所をくり抜く（薄くても、足や体に段の面が重なっていた）
      if (under && !spanAt(map, x, y) && !stairAt(map, x, y) && levelAt(map, x, y) < 0) {   // 2026-12-25：地下の床・壁・水・土の柱も、GPU の面で（前は 2D。地下の 1 コマの半分が、ここだった）
        if (pillar) this.footGL(map, x, y, x * T - camX, y * T - camY, map.height[i] * RH, !map.visible[i], (ghost ? 0.6 : 1) * (this._farCut?.(y) ?? 1), 'earth');
        if (cut) glFx(y, 1, this._farFog?.(y) ?? 0); else glFx(-1000, 0, this._farFog?.(y) ?? 0);   // くり抜くのは、透かす行だけ
        this.levelCell2D(g, map, exp, x, y, i, camX, camY, kind, mansion, PAL, RH, solid, inside, capOf, (ghost ? 0.22 : 1) * (this._farCut?.(y) ?? 1), time);
        glFx();
        continue;
      }
      if (spanAt(map, x, y)) {   // 立体の橋（2026-12-10。ui/span3d.js）：箱ではなく、アーチの橋と手すり
        drawSpanPersp(g, persp, map, x, y, T, { x: camX, y: camY }, RH, { style: this.spanStyle(map, kind), dim: !map.visible[i], fill: chasmAt(map, x, y - 1) ?? chasmAt(map, x, y + 1), time, alpha: al });
        continue;
      }
      const cell2D = (k) => {
        g.save();
        g.globalAlpha = al * k;
        this.levelCell2D(g, map, exp, x, y, i, camX, camY, kind, mansion, PAL, RH, solid, inside, capOf);
        g.restore();
      };
      // 2026-12-19：段・穴の 1 マスは、そのマスのまわり 1 マス・上下 1 段ぶんに収まる。ためた壁が、そこにかかっていなければ、貼らずに描く（ui/glScene.js の glInBox）
      const box = levelCellBox(persp, map, x, y, T, camX, camY, RH);
      glInBox(box, () => {
        if (cut) this.heroWindowDraw(g, cell2D);
        else cell2D(1);
      });
    }
  },

  /** 街の地下の吊り灯（2026-12-18）：通路の北の壁に、腕金と小さなランタン（光は underLampLights） */
  underLampsRow(g, map, y, camX, camYt, time) {
    const T = this.B.tile.size;
    const RHl = levelH(map, this.B.render.persp);
    const lv = -(map.under?.depth ?? 6) * RHl;
    const col = this._real.lamp;
    for (const q of underLampSpots(map, this._real)) {
      if (q.y !== y || !map.explored[q.y * map.w + q.x]) continue;
      const a = persp.ground((q.x + 0.5) * T - camX, q.y * T + 1 - camYt, lv + 84);
      const b = persp.ground((q.x + 0.5) * T - camX, q.y * T + 6 - camYt, lv + 84);
      const c = persp.ground((q.x + 0.5) * T - camX, q.y * T + 6 - camYt, lv + 66);
      if (a.z != null && a.z <= 1) continue;
      const s = c.s;
      const flick = 0.85 + 0.15 * Math.sin(time * 7 + q.x * 13);
      if (glUnder()) {
        glFx(y - 1, 0, this._farFog?.(y - 1) ?? 0);   // 北の壁に掛かっている：その壁といっしょに溶ける（2026-12-31。壁だけ溶けて、灯りが宙に残っていた）
        hangLampGL(a, b, c, flick, col, this._farFade?.(y) ?? 1);
        glFx();
        continue;
      }
      g.save();
      g.globalAlpha *= (this._farFade?.(y) ?? 1) * meltAt(c.x, c.y, y - 1, 0);
      g.strokeStyle = '#2a1e18';
      g.lineWidth = Math.max(1, 2 * s);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y - 6 * s); g.stroke();
      const gl = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, 18 * s);
      gl.addColorStop(0, `rgba(${col},${(0.55 * flick).toFixed(3)})`);
      gl.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gl;
      g.fillRect(c.x - 18 * s, c.y - 18 * s, 36 * s, 36 * s);
      g.fillStyle = '#3a2a20';
      g.fillRect(c.x - 4 * s, c.y - 7 * s, 8 * s, 2 * s);
      g.fillStyle = `rgba(${col},${(0.9 * flick).toFixed(3)})`;
      g.beginPath(); g.ellipse(c.x, c.y, 3.2 * s, 4.6 * s, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a2a20';
      g.fillRect(c.x - 4 * s, c.y + 4 * s, 8 * s, 2 * s);
      g.restore();
    }
  },

  /**
   * 地面の切り口（2026-12-18）：地下にいるとき、地下より手前（南）の地上のマスに、高さ 0 の暗い土の面（ふた）を描く。
   *   床の絵は 1 枚で先に描くので、前は、手前の地面に隠れるはずの地下の床・壁が透けて、階段の壁のわきにすき間が見えていた。
   *   行の順（奥から手前）に描くので、奥の地下は、手前の地面の陰に正しく隠れる。地下のふちには、切り口の線。主人公より手前の行は描かない（切りとった断面）
   */
  cellarCapRow(g, map, y, xa, xb, camX, camYt, meadow) {
    if (y < 0 || y >= map.h) return;
    if (this.heroPos && y > Math.round(this.heroPos.y)) return;   // 主人公より手前（カメラとのあいだ）の地面は、切りとって描かない（地下の中が見えるように。カメラのすぐ下の面は、画面いっぱいに広がっていた）
    const mask = cellarCapMask(map);
    const T = this.B.tile.size;
    let any = false;
    for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) if (mask[y * map.w + x]) { any = true; break; }
    if (!any) return;
    const k = Math.min(1, ((this.cellarK ?? 0) - 0.5) * 4);
    const city = map.dcfg?.layout === 'district';
    const fill = meadow ? '#15110b' : city ? '#110c18' : '#120c1a';
    const lip = meadow ? 'rgba(120, 160, 84, 0.45)' : city ? 'rgba(255, 120, 200, 0.35)' : 'rgba(150, 128, 190, 0.4)';   // 街：歩道のふちに、ネオンの照り返し
    const low = (x, yy) => x >= 0 && yy >= 0 && x < map.w && yy < map.h && !mask[yy * map.w + x] && (map.height[yy * map.w + x] < 0 || (stairAt(map, x, yy)?.bot ?? 0) < 0);
    if (glUnder()) {   // 2026-12-25：GPU の面で（前は、1 行ごとに 2D で描くので、そのたびに、ためた面を貼っていた）
      const al = k * 0.88 * (this._farFade?.(y) ?? 1);
      const cells = [];
      for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) if (mask[y * map.w + x]) cells.push(x);
      const at = (x) => { const x0 = x * T - camX, y0 = y * T - camYt; return [persp.ground(x0, y0, 0), persp.ground(x0 + T, y0, 0), persp.ground(x0 + T, y0 + T, 0), persp.ground(x0, y0 + T, 0)]; };
      const F = tint01(fill, al), L = tint01(lip, al);
      for (const x of cells) glQuad(null, ...at(x), 0, 0, 0, 0, F);
      const line = (p, q, dx, dy) => glQuad(null, { x: p.x - dx, y: p.y - dy }, { x: (dx ? p : q).x + dx, y: (dx ? p : q).y - dy }, { x: q.x + dx, y: q.y + dy }, { x: (dx ? q : p).x - dx, y: (dx ? q : p).y + dy }, 0, 0, 0, 0, L);   // 太さ 1.5 の線（横は上下に、縦は左右に広げる）
      for (const x of cells) {
        const [A, B, C, D] = at(x);
        if (low(x, y - 1)) line(A, B, 0, 0.75);
        if (low(x - 1, y)) line(A, D, 0.75, 0);
        if (low(x + 1, y)) line(B, C, 0.75, 0);
      }
      return;
    }
    const draw = (a) => {
      g.save();
      g.globalAlpha *= a * k * 0.88 * (this._farFade?.(y) ?? 1);   // 少しだけ透かす：奥の地下が、土ごしにうっすら分かる（下りる先の見当がつく）
      g.fillStyle = fill;
      g.strokeStyle = fill;
      g.lineWidth = 1;
      for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
        if (!mask[y * map.w + x]) continue;
        const x0 = x * T - camX;
        const y0 = y * T - camYt;
        const A = persp.ground(x0, y0, 0), B = persp.ground(x0 + T, y0, 0), C = persp.ground(x0 + T, y0 + T, 0), D = persp.ground(x0, y0 + T, 0);
        g.beginPath();
        g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y); g.closePath();
        g.fill();
        g.stroke();   // 継ぎ目のすき間を埋める
      }
      g.strokeStyle = lip;
      g.lineWidth = 1.5;
      g.beginPath();
      for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
        if (!mask[y * map.w + x]) continue;
        const x0 = x * T - camX;
        const y0 = y * T - camYt;
        const A = persp.ground(x0, y0, 0), B = persp.ground(x0 + T, y0, 0), C = persp.ground(x0 + T, y0 + T, 0), D = persp.ground(x0, y0 + T, 0);
        if (low(x, y - 1)) { g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); }
        if (low(x - 1, y)) { g.moveTo(A.x, A.y); g.lineTo(D.x, D.y); }
        if (low(x + 1, y)) { g.moveTo(B.x, B.y); g.lineTo(C.x, C.y); }
      }
      g.stroke();
      g.restore();
    };
    draw(1);
  },

  /**
   * 主人公の姿の窓（2026-12-18）：主人公より手前（カメラ側）に描く段・台・壁から、主人公の姿の所をくり抜く（clip。g.save の中で呼ぶ）。
   *   地下室・階段で、カメラが土の中にあるとき、手前の段・壁の面が主人公に重なって見えなくなっていた。ステージ 2 以降の地下・高低差でも使う
   */
  heroWindowDraw(g, draw) {
    const b = this._heroBox;
    if (!b) { draw(1); return; }
    const w = this.B.tile.spriteW * b.s * 0.4;   // 姿をちょうど包む楕円（足もとから頭の上まで）
    const h = this.B.tile.spriteH * b.s * 1.04;
    const cx = b.x;
    const cy = b.y - h * 0.47;
    // ふちをぼかす：姿の楕円の外がわに、だんだん薄くなる輪（くっきりした穴にすると、暗い楕円が目立った）。姿の楕円の中は描かない
    const S = [1.4, 1.2, 1];
    const K = [1, 0.55, 0.25];
    const ell = (sc) => { g.moveTo(cx + w * sc, cy); g.ellipse(cx, cy, w * sc, h * 0.56 * sc, 0, 0, Math.PI * 2); g.closePath(); };
    for (let r = 0; r < S.length; r++) {
      g.save();
      g.beginPath();
      if (r === 0) { g.rect(-4000, -4000, 12000, 12000); ell(S[0]); } else { ell(S[r - 1]); ell(S[r]); }
      g.clip('evenodd');
      draw(K[r]);
      g.restore();
    }
  },

  /** 穴の内側の壁の絵：草原は土と根、屋敷と城は、その部屋の面（2026-12-31：前は、大浴場のタイルの下も、書庫の下も、同じ桃色のれんがだった）。無ければ null（石積み） */
  pitArt(map, exp, x, y, kind, RH, D) {
    const v = Math.floor(tileHash(x, y, 7301) * 3);
    if (kind === 'meadow') return caveWallArt(map.terrain, this.B.tile.size, D, v);
    if (kind === 'dungeon') return stoneLookOf(map)?.face(x, y, this.B.tile.size, 3) ?? null;   // 地下水路の切り石・きのこの洞の岩肌（2026-12-31）
    if (kind !== 'mansion' && kind !== 'brothel') return null;
    const st = this.reliefAt(map, exp, x, y, kind, RH);
    return st?.face ? faceOf(st, this.B.tile.size, D, v, false) : null;
  },

  /** 下る段（窪地・地下室への階段）の、穴の内側の壁。glA：GPU にためるときの濃さ */
  stairPit(g, map, exp, x, y, x0, y0, kind, PAL, RH, st, inside, noClip, glA = null) {
    const P2 = kind === 'mansion' && bathRoomAt(exp, x, y) ? RELIEF_PAL.bath : PAL;
    const T = this.B.tile.size, D = -st.bot * RH;
    const wall = (dx, dy) => {
      const nx = x + dx, ny = y + dy;
      return !stairAt(map, nx, ny) && (!inside(nx, ny) || map.tiles[ny * map.w + nx] === TILE.WALL || levelAt(map, nx, ny) > st.bot);
    };
    const art = this.pitArt(map, exp, x, y, kind, RH, D);
    this.pit(g, persp, x0, y0, T, D, { walls: { n: wall(0, -1) && !spanAbove(map, x, y), w: wall(-1, 0), e: wall(1, 0) }, dim: !map.visible[y * map.w + x], wallCol: P2.pitWall, northCol: P2.pitNorth, lipCol: P2.edge, noClip, rim: noClip ? 0 : rimRows(map, x, y) * T, masonry: !art, wallArt: art }, glA);
  },

  /** 穴 1 マス（levels3d の drawPitPersp と同じ引数）。glA：GPU にためるときの濃さ（null なら 2D） */
  pit(g, P, x0, y0, T, D, opts, glA = null) {
    if (glA == null) { drawPitPersp(g, P, x0, y0, T, D, opts); return; }
    if (drawPitGL(P, x0, y0, T, D, opts, glA)) return;
    g.save();   // 床の絵が、アトラスに入りきらない：2D で
    g.globalAlpha = glA;
    drawPitPersp(g, P, x0, y0, T, D, opts.water ? { ...opts, cap: waterCapArt(opts.water.look, T, opts.water.x, opts.water.y, opts.water.time) } : opts);
    g.restore();
  },

  /** 段・高い所・穴の 1 マス（2D）。glA：GPU にためるときの濃さ（低い床・水・草原の地下の柱だけ。null なら 2D） */
  levelCell2D(g, map, exp, x, y, i, camX, camY, kind, mansion, PAL, RH, solid, inside, capOf, glA = null, time = 0) {
    const T = this.B.tile.size;
    const hall = castleHallCell(map, x, y);   // 淫魔城の大階段（2026-12-05）：どの階でも赤い絨毯の段。カメラが段の中まで下りるので、穴の口で切らない
    if (hall) PAL = RELIEF_PAL.brothel;
    {
      const x0 = x * T - camX;
      const y0 = y * T - camY;
      const dim = !map.visible[i];
      if (kind === 'meadow' && map.tiles[i] === TILE.WALL && map.deco[i] === DECO.NONE && map.height?.[i] < 0) { this.cavePillar2D(g, map, x, y, i, x0, y0, T, RH, PAL, inside, capOf, dim, glA); return; }
      const st = stairAt(map, x, y);
      if (st && st.bot < 0) this.stairPit(g, map, exp, x, y, x0, y0, kind, PAL, RH, st, inside, hall || (this.cellarK ?? 0) > 0.5);   // 下る段（窪地・地下室への階段）：穴の内側の壁を先に
      if (st?.ladder) {   // 梯子（2026-12-03）：高い台の壁に立てかける。床は、ふつうの床の絵（裏の絵）
        drawLadderPersp(g, persp, x0, y0, T, RH, st, { dim, ...(mansion ? { rail: '#7a3a2a', rung: '#d8a060' } : kind === 'meadow' ? { rail: '#6a4a2a', rung: '#a8804a' } : {}) });
        return;
      }
      if (st) {
        const pink = hasBalconyNear(map, x, y);   // 大広間・屋敷の回廊は、桃色の大理石
        drawStairPersp(g, persp, x0, y0, T, RH, st, { dim, open: { w: !solid(x - 1, y), e: !solid(x + 1, y), s: !solid(x, y + 1) }, noClip: hall || (this.cellarK ?? 0) > 0.5, rim: st.bot < 0 ? rimRows(map, x, y) * T : 0, ...(mansion && shrineRoomAt(exp, x, y) ? RELIEF_PAL.shrine.stair : mansion && bathRoomAt(exp, x, y) ? RELIEF_PAL.bath.stair : pink || mansion ? {} : PAL.stair) });   // 狐の社：石段（2026-12-03）
        return;
      }
      const lv = levelAt(map, x, y);
      if (lv > 0) {
        const low = (dx, dy) => !solid(x + dx, y + dy) && standTop(map, x + dx, y + dy) < lv;   // 2026-12-03：となりの段より高ければ、段の上の高さまで面を見せる
        // 手すりの台：となりの回廊の床の絵を借りる
        let src = [x, y];
        if (map.deco[i] === DECO.RAIL || map.tiles[i] === TILE.WALL) {
          for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
            const k = (y + dy) * map.w + x + dx;
            if (inside(x + dx, y + dy) && map.tiles[k] !== TILE.WALL && levelAt(map, x + dx, y + dy) > 0) { src = [x + dx, y + dy]; break; }
          }
        }
        const cap = capOf(x, src[0], src[1]);
        const H = lv * RH;
        const P2 = map.deco[i] === DECO.BALCONY || map.deco[i] === DECO.RAIL ? RELIEF_PAL.balcony : mansion && shrineRoomAt(exp, x, y) ? RELIEF_PAL.shrine : PAL;   // 狐の社の高台：石垣（2026-12-03）
        // 2026-12-03：横・手前の面は、となりの床の高さまで（重なった段で、下の段の上面を塗りつぶさない）
        const nbH = (dx, dy) => (solid(x + dx, y + dy) ? 0 : Math.max(0, standTop(map, x + dx, y + dy)) * RH);
        const baseW = nbH(-1, 0);
        const baseE = nbH(1, 0);
        const baseS = nbH(0, 1);
        const face = this.reliefFace2D(map, exp, x, y, kind, RH, H, baseS), sideImg = this.reliefFace2D(map, exp, x, y, kind, RH, H, Math.min(baseW, baseE));   // 材料の絵（ui/relief/。2026-12-27）
        drawBox(g, persp, x0, y0, T, H, { cap, faceColor: P2.face, sideColor: P2.side, showW: low(-1, 0), showE: low(1, 0), showS: low(0, 1), baseW, baseE, baseS, face, sideImg });
        if (low(0, 1)) { const a = persp.ground(x0, y0 + T, H); const b = persp.ground(x0 + T, y0 + T, H); g.fillStyle = P2.edge; g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, (kind === 'meadow' ? 4 : 2) * a.s)); }
        if (dim) shadeBoxPersp(g, persp, x0, y0, x0 + T, y0 + T, Math.min(baseW, baseE, baseS), H, 'rgba(0,0,0,0.5)');   // 2026-12-03：箱の輪郭で（前は画面の四角で、まわりの床まで暗くなっていた）
        return;
      }
      // 低い床
      const higher = (dx, dy) => {
        const nx = x + dx;
        const ny = y + dy;
        if (!inside(nx, ny)) return true;
        const s2 = stairAt(map, nx, ny);
        const k2 = ny * map.w + nx;
        if (map.tiles[k2] === TILE.WALL && map.deco[k2] === DECO.WATER && map.height?.[k2] < 0) return false;   // 地下の水路・水槽（2026-12-18）：水面は通路より低い
        return s2 ? s2.bot > lv : levelAt(map, nx, ny) > lv || map.tiles[ny * map.w + nx] === TILE.WALL;
      };
      const lowThing = (dx, dy) => { const k2 = (y + dy) * map.w + x + dx; return inside(x + dx, y + dy) && map.tiles[k2] === TILE.WALL && map.height[k2] < 0; };   // 低い床に立つ棚・樽・柱：岩の面は、その向こう
      if (map.tiles[i] === TILE.WALL && map.deco[i] === DECO.WATER) { this.canalCell2D(g, map, x, y, i, lv, x0, y0, T, RH, PAL, higher, inside, kind, glA, exp); return; }
      const art = this.pitArt(map, exp, x, y, kind, RH, -lv * RH);
      const cf = glA != null && kind === 'dungeon' ? chasmAt(map, x, y) : null;
      this.pit(g, persp, x0, y0, T, -lv * RH, { cap: lowProp(map, i) ? capOf(x, ...lowFloorBy(map, x, y)) : capOf(x), over: cf ? (h, a) => chasmGlowGL(persp, x0, y0, T, h, { x, y, time, fill: cf }, a) : null, walls: { n: higher(0, -1) && !lowThing(0, -1) && !spanAbove(map, x, y), w: higher(-1, 0) && !lowThing(-1, 0), e: higher(1, 0) && !lowThing(1, 0) }, dim, wallCol: PAL.pitWall, northCol: PAL.pitNorth, lipCol: PAL.edge, noClip: hall || (this.cellarK ?? 0) > 0.5, rim: lowRows(map, x, y) * T, wallsAlpha: (this.cellarK ?? 0) > 0.5 && this.heroPos && y > Math.round(this.heroPos.y) ? 0.18 : 1, masonry: !art, wallArt: art }, glA);   // 2026-12-15：石積みの目地   // 2026-12-03：南も同じ低さ（縦に続く溝）なら、そのマスの手前では切らない（前は、細い溝の底が見えず真っ黒）。切る所は pitRim.js
      if (map.deco[i] === DECO.BRIDGE && lv < 0) this.underBridgesRow(g, map, y, x, x, { x: camX, y: camY }, 'back');   // 地下水路の石橋（2026-12-18）：アーチと奥の手すり
    }
  },

  /**
   * 地下の壁・本棚・鉄格子・樽の 1 マスを、GPU で（2026-12-25）。ためられたら true（false なら、呼んだ所が 2D で描く）
   *   wb：地下の床の高さ（0 なら地上。地上の鉄格子も、ここで）。地上から見るとき（cellarK < 0.5）は、手前の床のふちより下を描かない
   *   前は、主人公より手前の壁を、姿の所をくり抜くために、2D で 3 回重ねて描いていた（heroWindowDraw）。GPU なら、点ごとに溶ける
   */
  underWallGL(map, x, y, cam, wb, { alpha = 1, dim = false, time = 0, WH = 110, h = null, shelf = map.deco[y * map.w + x] === DECO.SHELF } = {}) {
    if (!glUnder()) return false;
    const T = this.B.tile.size;
    const i = y * map.w + x;
    const dk = map.deco[i];
    const x0 = x * T - cam.x, y0 = y * T - cam.y;
    const P = wb ? { ...persp, ground: (wx, wy, hh = 0) => persp.ground(wx, wy, hh + wb) } : persp;
    const thing = dk === DECO.BARS || dk === DECO.BARREL, look = stoneLookOf(map);
    if (wb && !thing) this.footGL(map, x, y, x0, y0, wb, dim, alpha, stoneLookOf(map)?.foot ?? 'dungeon');
    glFx(y, thing ? 1 : this._alphas?.kindOf(i) ?? 0, this._farFog?.(y) ?? 0);
    if (wb && (this.cellarK ?? 0) < 0.5) glClipBelow(persp.ground(x0, y0 + T * (1 + lowRows(map, x, y)), 0).y);   // 床と同じ所で切る（pitRim.js）
    const ok = dk === DECO.BARS ? drawBarsGL(map, x, y, T, P, cam, { dim, alpha, h })
      : dk === DECO.BARREL ? drawCellarBarrelsGL(P, x0, y0, T, x * 31 + y * 17, { dim, alpha })
      : drawWallGL(map, x, y, T, P, cam, { time, dim, shelf, alpha, WH: wb ? Math.min(WH, -wb) : WH, ...(wb && look && !shelf ? { faceImg: look.face(x, y, T, 3), capImg: look.cap(x, y, T), whole: true, rim: look.rim, torch: !look.bare } : {}) });
    glClipBelow();
    glFx();
    return ok;
  },

  /** 地下の壁・柱の足もと（2026-12-31）：地下にいるときだけ。壁が溶けても、床に黒い穴が空いて見えないように（stone/floor.js の wallFootTile） */
  footGL(map, x, y, x0, y0, base, dim, alpha, kind) {
    if (!((this.cellarK ?? 0) > 0.5)) return;
    const T = this.B.tile.size, open = (dx, dy) => { const nx = x + dx, ny = y + dy, k = ny * map.w + nx; return nx >= 0 && ny >= 0 && nx < map.w && ny < map.h && map.tiles[k] !== TILE.WALL && map.height[k] < 0; };
    const m = (open(0, -1) ? 1 : 0) | (open(0, 1) ? 2 : 0) | (open(-1, 0) ? 4 : 0) | (open(1, 0) ? 8 : 0), k = dim ? 0.5 : 1;
    if (!m) return;
    const P = [[x0, y0], [x0 + T, y0], [x0 + T, y0 + T], [x0, y0 + T]].map(([a, b]) => persp.ground(a, b, base));
    if (P.some((p) => p.z != null && p.z <= 1)) return;
    glFx(-1000, 0, this._farFog?.(y) ?? 0);
    glQuad(wallFootTile(T, m, kind), ...P, 0, 0, T, T, [k, k, k, alpha]);
    glFx();
  },

  /** 草原の地下の柱（2026-12-18）：ほら穴の中の、土と岩の柱・根のトンネルの太い根の柱。地下の床から地面の高さまで（上は草） */
  cavePillar2D(g, map, x, y, i, x0, y0, T, RH, PAL, inside, capOf, dim, glA = null) {
    const base = map.height[i] * RH;
    const P2 = Object.create(persp);
    P2.ground = (wx, wy, hh = 0) => persp.ground(wx, wy, hh + base);
    const open = (dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return false; const k = ny * map.w + nx; return (map.tiles[k] !== TILE.WALL || map.deco[k] === DECO.WATER) && map.height[k] < 0; };
    const ef = earthFaceArt(map.terrain, T, RH, -map.height[i], Math.floor(tileHash(x, y, 7302) * 3));
    const c0 = capOf(x);
    const opts = { cap: c0, faceColor: PAL.face, sideColor: PAL.side, showW: open(-1, 0), showE: open(1, 0), showS: open(0, 1), ...(ef ? { face: ef, sideImg: ef, stories: 1, lit: true } : {}) };
    if (glA != null) {
      const cap = c0?.img ? c0 : glSnap(c0);   // 覚えた絵のページ（tileSlot）はそのまま。使い回しのキャンバスは、いまの中身を写す
      if (cap && drawBoxGL(P2, x0, y0, T, -base, { ...opts, cap }, { alpha: glA, tint: dim ? [0.5, 0.5, 0.5] : null })) return;
      g.save();
      g.globalAlpha = glA;
      this.cavePillar2D(g, map, x, y, i, x0, y0, T, RH, PAL, inside, capOf, dim);
      g.restore();
      return;
    }
    drawBox(g, P2, x0, y0, T, -base, opts);
    if (dim) shadeBoxPersp(g, P2, x0, y0, x0 + T, y0 + T, 0, -base, 'rgba(0,0,0,0.5)');
  },

  /**
   * 地下の水路・水槽の 1 マス（2026-12-18）：通路の高さまでの穴（まわりの岩の面）→ その底から、さらに WATER_DROP 低い水面（水路のふちの石の面）
   */
  canalCell2D(g, map, x, y, i, lv, x0, y0, T, RH, PAL, higher, inside, kind = 'dungeon', glA = null, exp = null) {
    const dim = !map.visible[i];
    const D0 = -lv * RH;
    const rockAt = (dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return true; const k = ny * map.w + nx; return map.tiles[k] === TILE.WALL && map.deco[k] !== DECO.WATER; };
    const waterAt = (dx, dy) => { const nx = x + dx, ny = y + dy; if (!inside(nx, ny)) return false; const k = ny * map.w + nx; return map.tiles[k] === TILE.WALL && map.deco[k] === DECO.WATER; };
    const cellar = (this.cellarK ?? 0) > 0.5, art = this.pitArt(map, exp, x, y, kind, RH, D0);
    this.pit(g, persp, x0, y0, T, D0, { walls: { n: rockAt(0, -1) && !(map.height[(y - 1) * map.w + x] < 0), w: rockAt(-1, 0), e: rockAt(1, 0) }, dim, wallCol: PAL.pitWall, northCol: PAL.pitNorth, lipCol: PAL.edge, noClip: cellar, rim: lowRows(map, x, y) * T, wallsAlpha: cellar && this.heroPos && y > Math.round(this.heroPos.y) ? 0.18 : 1, masonry: !art, wallArt: art }, glA);   // 2026-12-18：草原の地下の水は、土と岩の壁
    const P2 = Object.create(persp);
    P2.ground = (wx, wy, hh = 0) => persp.ground(wx, wy, hh - D0);
    const time = performance.now() / 1000;
    const water = glA != null && this._real ? { look: this._real, x, y, time } : null;   // GPU：水の絵を毎コマ送らない（ui/pitGL.js の waterGL）
    const cap = !water && this._real ? waterCapArt(this._real, T, x, y, time) : null;
    this.pit(g, P2, x0, y0, T, WATER_DROP, { cap, water, walls: { n: !waterAt(0, -1), w: !waterAt(-1, 0), e: !waterAt(1, 0) }, dim, wallCol: this._real?.canalWall ?? '#4a3c64', northCol: this._real?.canalNorth ?? '#5a4a78', lipCol: 'rgba(230,214,255,0.55)', noClip: waterAt(0, 1), masonry: false }, glA);
    void higher;
  },

  /** 地下水路の石橋（2026-12-18）：part 'back'（アーチ・奥の手すり。床のあと）／'front'（手前の手すり。キャラのあと）。橋の床の高さで */
  underBridgesRow(g, map, y, xa, xb, cam, part) {
    if (y < 0 || y >= map.h) return;
    const T = this.B.tile.size;
    const RH = levelH(map, this.B.render.persp);
    for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
      const i = y * map.w + x;
      if (map.deco[i] !== DECO.BRIDGE || !(map.height?.[i] < 0) || !map.explored[i]) continue;
      if (part === 'front' && (this.cellarK ?? 0) < 0.5) continue;
      const base = map.height[i] * RH;
      const P2 = Object.create(persp);
      P2.ground = (wx, wy, hh = 0) => persp.ground(wx, wy, hh + base);
      drawRiverBridgePersp(g, P2, map, x, y, T, cam, { part, dim: !map.visible[i], style: this._real?.bridge ?? 'stone', alpha: this._farFade?.(y) ?? 1 });   // 橋の形はマップごと（石橋・鉄の格子橋・朱塗りの橋）
    }
  }
};
