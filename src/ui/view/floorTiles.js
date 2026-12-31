// File: src/ui/view/floorTiles.js
// DungeonView のメソッド：床 1 マスずつの絵（石・草原・町・館・城）と、その絵を覚えておくしくみ（mansionFloorTile・tileSlot）
import { musicFloorAnim } from '../music3d.js';
import { greenhouseFloorAnim } from '../greenhouse3d.js';
import { gardenFloorAnim, gardenTopAt } from '../garden3d.js';
import { bathFloorAnim } from '../bath3d.js';
import { ballroomFloorAnim } from '../ballroom3d.js';
import { drawCastleFloor, drawStairsUp } from '../castleView.js';
import { tileHash } from '../mapRealism.js';
import { MANSION_ROOMS } from '../../data/mansionRooms.js';
import { chasmAt } from '../stage1Craft.js';
import { glInvalidate } from '../glScene.js';
import { drawMansionFloor } from '../mansionView.js';
import { stairAt, hasLevels } from '../../dungeon/levels.js';
import { shadeUnder, levelShade } from './groundKit.js';
import { hashRoom } from '../cellHash.js';
import { drawRoofTile } from '../street3d.js';
import { steamPuff } from './castleAir.js';
import { spanAt, drawSpanDeck } from '../span3d.js';
import { drawCryptFloorDecor } from '../crypt3d.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { drawWallFoot, WALL_FOOT, drawStoneFloor, drawFloorOcclusion, drawStairsDown } from '../stone/floor.js';
import { stoneLookOf } from '../terrains/stoneLook.js';
import { drawBalconyDrop, drawBalconyTile, drawStepsTile } from '../stone/props.js';

// 屋敷の床の絵を覚えておく（2026-12-04。mansionFloorTile）：1 ページのマスの数（一辺）・ページの数まで・動く床（毎フレーム描く）の部屋と置き物
const FLOOR_PAGE = 8;
// 繁華街の、動く床（毎フレーム描く。ほかは覚えておく）
export const CITY_ANIM = new Set([DECO.DANCE, DECO.CSTAGE]);   // 水たまりと粘液は、動く所だけを別に（2026-12-31）
const FLOOR_PAGES = 64;
// 床の絵は覚えておいて、動くところだけ毎フレーム描く部屋（2026-12-04。時計塔は、振り子のマスだけ動く＝ANIM_DECOS）
export const FLOOR_ANIM = { music: musicFloorAnim, greenhouse: greenhouseFloorAnim, ballroom: ballroomFloorAnim, garden: gardenFloorAnim, bath: bathFloorAnim };
// マスまるごと、毎フレーム描く置き物。2026-12-27：SPLIT_DECOS の部屋では、動かない所と動く所が分かれているので、覚えておける
//   （前は、花壇・大浴場・魔法陣のマスで、土や大理石まで毎コマ描き直していて、屋敷のコマがいちばん重かった）
const ANIM_DECOS = new Set([DECO.STEAM, DECO.RUNE, DECO.PENDULUM, DECO.GLASS, DECO.TORII, DECO.DRESS, DECO.FLOWER]);
const SPLIT_DECOS = { lab: [DECO.RUNE], garden: [DECO.FLOWER], greenhouse: [DECO.FLOWER], shrine: [DECO.FLOWER, DECO.TORII], bath: [DECO.STEAM] };
const movesWhole = (rid, dk) => ANIM_DECOS.has(dk) && !SPLIT_DECOS[rid]?.includes(dk);

// 草原（ステージ2）の色
const MEADOW = {
  grassA: '#4f8f3e',
  grassB: '#4a883a',
  tuft: '#6fb04f',
  tuftDark: '#3c7230',
  path: '#9a7a4e',
  pathDark: '#86683f',
  pebble: '#b89a6c',
  tall: '#3f7d34',
  tallBlade: '#5fa646',
  tallTip: '#8fd06a',
  forest: '#1d3d1e',
  forestDark: '#163018',
  canopy: ['#2e6b2c', '#3a8036', '#4d9a43'],
  trunk: '#5a3b24',
  trunkDark: '#43291a',
  flowers: ['#ff9dcc', '#ffffff', '#fff07a', '#ffb0e0', '#ff6fa8'],
  water: '#3d7fb8', waterDeep: '#2f6aa0', waterShine: '#9fd6ff', bank: '#3a6b2e',
  bridge: '#a87a4a', bridgeDark: '#7a5432', bridgeRail: '#5a3b24',
  dim: 'rgba(0, 8, 0, 0.5)'
};
// 繁華街（ステージ3）の色：夜の路面と、桃色・紫のネオン
const CITY = {
  roadA: '#2b2238',
  roadB: '#271f33',
  roadLine: '#4a3a5e',
  roofA: '#17111f',
  roofB: '#1b1424',
  roofEdge: '#2a2036',
  face: '#251a32',
  faceLine: '#1a1224',
  neon: ['#ff5fd2', '#b46bff', '#ff8fe0', '#7f9cff', '#ffd36b'],
  dim: 'rgba(6, 0, 14, 0.55)'
};

const COLORS = {
  floorA: '#2a2540',
  floorB: '#241f38',
  wallTop: '#6a5a98',
  wallFace: '#3b3158',
  wallLine: '#2c2442',
  wallFlat: '#4a3f6e',
  wallFlatInner: '#54487a',
  dim: 'rgba(0, 0, 0, 0.55)'
};
const STAIR_SHADES = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];

/** 床 1 マスずつの絵と、覚えておくしくみ */
export const floorTileMethods = {
  /** 淫魔城の床（2026-12-05：大娼館からリワーク）：紫がかった石畳。ところどころ、金の菱形の象嵌 */
  drawBrothelFloor(g, x, y, stairs) {
    const T = this.B.tile.size;
    if (this._castle && this._castleMap) { drawCastleFloor(g, T, this._castle, this._castleMap, x, y, stairs); return; }   // 淫魔城の部屋（2026-12-05。ui/castleView.js）
    const px = x * T;
    const py = y * T;
    const h0 = tileHash(x, y, 2201);
    g.fillStyle = h0 < 0.33 ? '#2e1c36' : h0 < 0.66 ? '#2a1932' : '#33203c';
    g.fillRect(px, py, T, T);
    // 石畳の目地（1 マスを 2 枚に。段ごとにずらす）
    g.fillStyle = 'rgba(0, 0, 0, 0.35)';
    g.fillRect(px, py, T, 1);
    g.fillRect(px + (y % 2 ? T / 2 : 0), py, 1, T);
    g.fillStyle = 'rgba(220, 170, 255, 0.05)';
    g.fillRect(px, py + 1, T, 1);
    // 金の菱形の象嵌（ところどころ）
    if ((x + y) % 4 === 0) {
      g.fillStyle = 'rgba(255, 143, 192, 0.18)';
      const cx = px + T / 2;
      const cy = py + T / 2;
      g.beginPath();
      g.moveTo(cx, cy - 10);
      g.lineTo(cx + 10, cy);
      g.lineTo(cx, cy + 10);
      g.lineTo(cx - 10, cy);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(255, 143, 192, 0.08)';
    g.fillRect(px, py, T, 2);
    if (stairs) drawStairsUp(g, T, px, py);   // 淫魔城は上へ（2026-12-05）
  },

  /**
   * 屋敷の床 1 マス（2026-12-04：軽くする）。動かない床（湯・光・魔法陣などの無い部屋）は、真上から描いた絵を「ページ」（8 × 8 マスの絵）に覚えておいて、貼る。
   *   前は毎フレーム、マスごとに何十〜何百もの四角を描き直していた（肖像画の回廊・書庫・音楽室などで重かった）。
   *   ・ページを小さく分けるのは、描き足したページだけを、ブラウザが写し直せばよいように（大きな 1 枚だと、毎回まるごと写す）
   *   ・動く床の部屋は、これまでどおり毎フレーム描く。マスの中身（床・置き物）が変わったら描き直す。階が変わったら忘れる
   */
  mansionFloorTile(gf, map, exp, x, y, t, dk, time) {
    const key = y * map.w + x;
    const rid = this.mansionRidAt(exp, key);
    if (movesWhole(rid, dk)) { this.paintMansionFloorTile(gf, map, exp, x, y, t, dk, time); return; }   // 2026-12-04：壁の下の床も、覚えておく
    const T = this.B.tile.size;
    // time < 0：動くところは描かない（下の FLOOR_ANIM で、毎フレーム）
    const e = this.tileSlot(map, key, t * 1000 + dk, x, y, (cg) => this.paintMansionFloorTile(cg, map, exp, x, y, t, dk, -1));
    if (!e) { this.paintMansionFloorTile(gf, map, exp, x, y, t, dk, time); return; }
    this.pasteTile(gf, e, x, y);
    if (!(map.height?.[key] < 0)) FLOOR_ANIM[rid]?.(gf, exp, map, x, y, T, time);   // 低い所（湯船の中の通り道）は、穴の底の絵が上にかぶさる
  },

  mansionRidAt(exp, key) {
    const k = exp.mansion?.kindMap?.[key] ?? 0;
    return k ? MANSION_ROOMS[k - 1]?.id : exp.mansion?.theme ?? null;
  },

  /** 屋敷の、高い所・低い所の床の絵を覚えておけるか（置き物の光など、マスまるごと動くなら false。魔法陣は、床の層だけが分けて描ける） */
  mansionStatic(map, exp, key) {
    const dk = map.deco[key];
    return dk !== DECO.RUNE && !movesWhole(this.mansionRidAt(exp, key), dk);
  },

  /** 高い所・低い所の床の絵を、覚えておけるか（館のほか。2026-12-25）：水・湯気・裂け目の底・踊り場の光など、動くものは false */
  capStill(map, kind, k) {
    const d = map.deco[k];
    if (d === DECO.WATER || d === DECO.STEAM || map.tiles[k] === TILE.STAIRS) return false;
    return kind === 'city' ? !CITY_ANIM.has(d) : !chasmAt(map, k % map.w, Math.floor(k / map.w));
  },

  /**
   * マスの絵を覚えておく場所（ページの 1 枠。{ img, sx, sy }）。key：枠の名前・sig：中身の印（変わったら描き直す）・
   *   paint(cg)：マス x, y の絵を、ワールドの座標で描く。枠が足りなければ null（そのときは、毎フレーム描く）
   */
  tileSlot(map, key, sig, x, y, paint, gpu = false) {
    const T = this.B.tile.size;
    let A = this.mfCache;
    if (!A || A.map !== map || A.T !== T) A = this.mfCache = { map, T, pages: [], slots: new Map(), n: 0, up: { pages: [], n: 0 } };
    let e = A.slots.get(key);
    if (!e) {
      // gpu（2026-12-31）：高い所の床のように、GPU へ送る絵は、別の小さいページ（4 × 4 マス）にまとめる。前は、送らない床の絵とまざって散らばり、
      //   段々の丘（風車の丘）で、大きいページが 8 枚も要って GPU の置き場からあふれ、毎コマ 100 枚あまりを送り直していた
      const S = gpu ? A.up : A, N = gpu ? 4 : FLOOR_PAGE;
      if (S.n >= FLOOR_PAGE * FLOOR_PAGE * FLOOR_PAGES) return null;
      const p = Math.floor(S.n / (N * N));
      const q = S.n % (N * N);
      S.n += 1;
      if (!S.pages[p]) {
        const c = document.createElement('canvas');
        c.width = N * T;
        c.height = N * T;
        S.pages[p] = { c, g: c.getContext('2d', { alpha: false }) };
      }
      e = { pg: S.pages[p], img: S.pages[p].c, sx: (q % N) * T, sy: Math.floor(q / N) * T, sig: null, ver: 0 };
      A.slots.set(key, e);
    }
    if (e.sig !== sig) {
      const cg = e.pg.g;
      cg.setTransform(1, 0, 0, 1, 0, 0);
      cg.fillStyle = '#000';
      cg.fillRect(e.sx, e.sy, T, T);
      cg.save();
      cg.beginPath();
      cg.rect(e.sx, e.sy, T, T);
      cg.clip();
      cg.imageSmoothingEnabled = false;
      cg.setTransform(1, 0, 0, 1, e.sx - x * T, e.sy - y * T);
      paint(cg);
      cg.restore();
      e.sig = sig;
      e.ver += 1;   // 中身が変わった印（view/floorRing.js）
      glInvalidate(e.img);   // GPU に送った絵も、送り直す（ui/glScene.js）
    }
    return e;
  },

  /** 屋敷の床 1 マスの絵（真上から）：部屋の床・段・段差の影 */
  paintMansionFloorTile(g, map, exp, x, y, t, dk, time) {
    const T = this.B.tile.size;
    if (t === TILE.WALL && dk === DECO.TABLE) { drawMansionFloor(this, g, map, exp, x, y, false, time, false); return; }   // お茶の席の下の床（席は、立体で）
    if (t === TILE.WALL && !dk) { drawWallFoot(g, map, x, y, T, gardenTopAt(exp, map, x, y, 999) === 999 ? WALL_FOOT.mansion : WALL_FOOT.hedge); return; }   // 2026-12-31：溶けた壁の下は、壁の切り口（前は、部屋の床が続いて見えて、歩けそうだった）
    drawMansionFloor(this, g, map, exp, x, y, false, time, false);   // 立つ置き物は、あとで立てた絵で。出口の口と段も、遠近で立体に（stairwellRow。2026-12-15）
    if (dk === DECO.STEPS && t !== TILE.STAIRS && !stairAt(map, x, y)) this.drawSteps(g, x, y);
    shadeUnder(g, map, x, y, T);   // 高い所・段の下（上は、立体で）
    levelShade(g, map, x, y, T);   // となりの高い所の足もとの影（2026-12-03）
  },

  dim(g, x, y, meadow = false) {
    if (this._softDim) return;   // 2026-12-24：あとでまとめて、なめらかに（ui/atmosphere.js の drawFloorAtmos）
    const T = this.B.tile.size;
    g.fillStyle = meadow === 'city' ? CITY.dim : meadow ? MEADOW.dim : COLORS.dim;
    g.fillRect(x * T, y * T, T, T);
  },

  // ---- 繁華街 ----
  // 建物：道に面した壁は、窓の灯りとネオン管。奥は屋上
  drawCityWall(g, x, y, face, time) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    if (face) {
      g.fillStyle = CITY.face;
      g.fillRect(px, py, T, T);
      g.fillStyle = CITY.faceLine;
      g.fillRect(px, py + T - 6, T, 6);
      // 窓（ついたり消えたり）
      for (let i = 0; i < 2; i++) {
        const on = hashRoom(x, y, 20 + i) < 0.6;
        g.fillStyle = on ? (hashRoom(x, y, 30 + i) < 0.5 ? '#ffb0e6' : '#c9a6ff') : '#140d1c';
        g.fillRect(px + 8 + i * (T / 2), py + 14, T / 2 - 16, 16);
      }
      // ネオン管（ゆらめく）
      if (hashRoom(x, y, 40) < 0.45) {
        const c = CITY.neon[Math.floor(hashRoom(x, y, 41) * CITY.neon.length)];
        g.globalAlpha = 0.75 + 0.25 * Math.sin(time * (2 + hashRoom(x, y, 42) * 3) + x * 1.3);
        g.fillStyle = c;
        g.fillRect(px + 4, py + 4, T - 8, 3);
        g.fillRect(px + 4, py + 36, T - 8, 3);
        g.globalAlpha = 1;
      }
    } else this.drawRooftop(g, x, y, false, time);
  },

  // 屋上（見ていない所・地図の外も、街の屋根で埋める。黒くしない）
  drawRooftop(g, x, y, unseen, time = 0, bare = false) {
    const T = this.B.tile.size;
    if (this._cityMap) { drawRoofTile(g, T, x, y, unseen, time, this._cityMap, bare); return; }   // 2026-12-08：作りこんだ屋上（ui/street3d.js）
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 2 ? CITY.roofA : CITY.roofB;
    g.fillRect(px, py, T, T);
    g.fillStyle = CITY.roofEdge;
    g.fillRect(px, py, T, 2);
    g.fillRect(px, py, 2, T);
    const r = hashRoom(x, y, 50);
    if (r < 0.12) {
      // 屋上の看板の灯り
      const c = CITY.neon[Math.floor(hashRoom(x, y, 51) * CITY.neon.length)];
      g.globalAlpha = (unseen ? 0.35 : 0.7) * (0.7 + 0.3 * Math.sin(time * 2 + y));
      g.fillStyle = c;
      g.fillRect(px + 10, py + 22, T - 20, 6);
      g.globalAlpha = 1;
    } else if (r < 0.3) {
      g.fillStyle = '#2d2340';
      g.fillRect(px + 14, py + 14, 18, 14);
    }
    if (unseen) {
      g.fillStyle = 'rgba(4, 0, 10, 0.45)';
      g.fillRect(px, py, T, T);
    }
  },

  // ---- 草原 ----
  // 地面：芝・土の小道・草むら・花畑
  drawMeadowFloor(g, x, y, deco, stairs) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    if (deco === DECO.BRIDGE) {
      this.drawMeadowBridge(g, x, y);
    } else if (deco === DECO.PATH) {
      g.fillStyle = (x + y) % 2 === 0 ? MEADOW.path : MEADOW.pathDark;
      g.fillRect(px, py, T, T);
      g.fillStyle = MEADOW.pebble;
      for (let i = 0; i < 3; i++) g.fillRect(px + Math.floor(hashRoom(x, y, i) * (T - 6)), py + Math.floor(hashRoom(x, y, i + 9) * (T - 6)), 4, 3);
    } else {
      g.fillStyle = (x + y) % 2 === 0 ? MEADOW.grassA : MEADOW.grassB;
      g.fillRect(px, py, T, T);
      // 芝のふさ
      for (let i = 0; i < 4; i++) {
        const tx = px + 4 + Math.floor(hashRoom(x, y, i) * (T - 12));
        const ty = py + 6 + Math.floor(hashRoom(x, y, i + 5) * (T - 14));
        g.fillStyle = i % 2 ? MEADOW.tuft : MEADOW.tuftDark;
        g.fillRect(tx, ty, 2, 5);
        g.fillRect(tx + 3, ty + 1, 2, 4);
      }
      if (deco === DECO.GRASS) {
        // 草むら：背の高い草（奥の分。手前の葉先は、キャラの後に drawTallGrassFront で）
        g.fillStyle = MEADOW.tall;
        g.fillRect(px, py, T, T);
        for (let i = 0; i < 9; i++) {
          const bx = px + 2 + Math.floor((i / 9) * (T - 4) + hashRoom(x, y, i) * 5);
          g.fillStyle = i % 3 ? MEADOW.tallBlade : MEADOW.tallTip;
          g.fillRect(bx, py + 6 + Math.floor(hashRoom(x, y, i + 20) * 10), 3, T * 0.5);
        }
      } else if (deco === DECO.FLOWER) {
        for (let i = 0; i < 7; i++) {
          const fx = px + 4 + Math.floor(hashRoom(x, y, i + 30) * (T - 10));
          const fy = py + 4 + Math.floor(hashRoom(x, y, i + 40) * (T - 10));
          g.fillStyle = MEADOW.tuftDark;
          g.fillRect(fx + 2, fy + 4, 1, 4);
          g.fillStyle = MEADOW.flowers[Math.floor(hashRoom(x, y, i + 50) * MEADOW.flowers.length)];
          g.fillRect(fx, fy, 2, 2);
          g.fillRect(fx + 3, fy, 2, 2);
          g.fillRect(fx + 1, fy - 2, 3, 2);
          g.fillRect(fx + 1, fy + 2, 3, 2);
          g.fillStyle = '#ffe36b';
          g.fillRect(fx + 2, fy + 1, 1, 1);
        }
      }
    }
    if (!stairs) return;
    // 出口：木の板の下り階段（草原でも同じ形）
    for (let i = 0; i < STAIR_SHADES.length; i++) {
      g.fillStyle = STAIR_SHADES[i];
      g.fillRect(px + 8 + i * 3, py + 8 + i * 13, T - 16 - i * 6, 9);
    }
  },

  // お花畑の生け垣：低い、丸く刈った茂みに、ピンクと白の花（向こうが見える高さ）
  drawMeadowHedge(g, x, y, time) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = (x + y) % 2 === 0 ? MEADOW.grassA : MEADOW.grassB;
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0, 0, 0, 0.18)';
    g.fillRect(px + 2, py + T * 0.72, T - 4, T * 0.2);
    const blobs = [[0.28, 0.5, 0.3], [0.72, 0.5, 0.3], [0.5, 0.42, 0.34]];
    blobs.forEach(([bx, by, r], i) => {
      g.fillStyle = MEADOW.canopy[i];
      g.beginPath();
      g.arc(px + T * bx, py + T * by, T * r, 0, Math.PI * 2);
      g.fill();
    });
    const sway = Math.sin(time * 1.4 + x * 0.9 + y * 0.6) * 1.2;
    for (let i = 0; i < 6; i++) {
      const fx = px + 6 + Math.floor(hashRoom(x, y, 70 + i) * (T - 14)) + sway;
      const fy = py + 6 + Math.floor(hashRoom(x, y, 80 + i) * (T * 0.5));
      g.fillStyle = MEADOW.flowers[Math.floor(hashRoom(x, y, 90 + i) * MEADOW.flowers.length)];
      g.beginPath();
      g.arc(fx, fy, 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffe36b';
      g.fillRect(fx - 0.5, fy - 0.5, 1.5, 1.5);
    }
  },

  // 上がる階段：手前ほど暗い段
  drawSteps(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    for (let i = 0; i < 5; i++) {
      g.fillStyle = `rgb(${230 - i * 18}, ${195 - i * 18}, ${210 - i * 18})`;
      g.fillRect(px + 2, py + i * (T / 5), T - 4, T / 5 - 1);
    }
    g.fillStyle = '#ffd36b';
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.fillText('▲', px + T / 2, py + T / 2 + 5);
  },

  // 湯気：床の上を、白い湯気がゆっくり流れる
  drawSteam(g, x, y, time) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    // 2026-12-24：湯気の玉を 1 枚の絵にして、マスをまたいで大きく（前は、マスの四角で切れて、床に格子の模様が出ていた）
    const im = steamPuff();
    g.save();
    g.imageSmoothingEnabled = true;
    for (let i = 0; i < 2; i++) {
      if (tileHash(x, y, 1201 + i) < 0.4) continue;
      const sx = px + T * (0.3 + 0.4 * i) + Math.sin(time * 0.4 + x * 1.3 + i * 2) * T * 0.3;
      const sy = py + T * 0.5 + Math.cos(time * 0.3 + y * 1.1 + i) * T * 0.2;
      const r = T * (0.8 + 0.5 * tileHash(y, x, 1203 + i));
      g.globalAlpha = 0.5 + 0.25 * Math.sin(time * 0.5 + x * 2.1 + y * 1.7 + i);
      g.drawImage(im, sx - r, sy - r * 0.62, r * 2, r * 1.24);
    }
    g.restore();
  },

  // 散らばった本
  drawBooks(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    const cols = ['#8a3b5a', '#3b5a8a', '#6a8a3b', '#a8744a'];
    for (let i = 0; i < 2; i++) {
      const bx = px + 6 + Math.floor(hashRoom(x, y, 110 + i) * (T - 20));
      const by = py + 8 + Math.floor(hashRoom(x, y, 120 + i) * (T - 18));
      g.fillStyle = cols[Math.floor(hashRoom(x, y, 130 + i) * cols.length)];
      g.fillRect(bx, by, 12, 8);
      g.fillStyle = '#f3e6cf';
      g.fillRect(bx + 1, by + 1, 10, 2);
    }
  },

  // 姫のお茶会の席：白いレースのクロスの丸テーブルに、ティーポットとカップ
  //   top（2026-12-02。遠近）：台の上面として描く（下の芝は描かず、白いクロスを敷く）
  drawTeaTable(g, x, y, time, top = false) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    const cx = px + T / 2;
    const cy = py + T * 0.55;
    g.fillStyle = top ? '#f4ecf0' : (x + y) % 2 === 0 ? MEADOW.grassA : MEADOW.grassB;
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0, 0, 0, 0.2)';
    g.beginPath(); g.ellipse(cx, py + T * 0.88, T * 0.42, T * 0.1, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8c9d8';
    g.fillRect(cx - 3, cy, 6, T * 0.32);
    g.fillStyle = '#fff4fa';
    g.beginPath(); g.ellipse(cx, cy, T * 0.46, T * 0.24, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffb3d9';
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(cx, cy + 2, T * 0.46, T * 0.24, 0, 0, Math.PI); g.stroke();
    // ティーポット
    g.fillStyle = '#ff9dcc';
    g.beginPath(); g.arc(cx - 4, cy - 8, 7, 0, Math.PI * 2); g.fill();
    g.fillRect(cx + 2, cy - 11, 7, 3);
    g.fillStyle = '#ffd36b';
    g.fillRect(cx - 5, cy - 17, 3, 3);
    // カップ
    for (const [ox, oy] of [[-T * 0.28, 2], [T * 0.28, 0], [T * 0.08, 6]]) {
      g.fillStyle = '#ffffff';
      g.fillRect(cx + ox - 4, cy + oy - 4, 8, 6);
      g.fillStyle = '#ff6fa8';
      g.fillRect(cx + ox - 4, cy + oy - 4, 8, 2);
    }
    // 湯気
    g.globalAlpha = 0.35 + 0.2 * Math.sin(time * 2 + x);
    g.fillStyle = '#ffffff';
    g.fillRect(cx - 4 + Math.sin(time * 1.5) * 2, cy - 26, 2, 6);
    g.globalAlpha = 1;
  },

  // 橋：木の板
  drawMeadowBridge(g, x, y) {
    const T = this.B.tile.size;
    const px = x * T;
    const py = y * T;
    g.fillStyle = MEADOW.water;
    g.fillRect(px, py, T, T);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? MEADOW.bridge : MEADOW.bridgeDark;
      g.fillRect(px + 2, py + i * (T / 4), T - 4, T / 4 - 2);
    }
    g.fillStyle = MEADOW.bridgeRail;
    g.fillRect(px, py, 3, T);
    g.fillRect(px + T - 3, py, 3, T);
  },

  /** 立体（ステージ 1）の床 1 マス：鉄格子・手すりの下にも床を描く（向こうが見える） */
  /** 覚えた床の絵の印：マスとまわり 8 マスの中身（壁が崩れた などで、影が変わったら描き直す） */
  floorSig(map, x, y) {
    let h = map.tiles[y * map.w + x] * 1000 + map.deco[y * map.w + x];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const xx = x + dx, yy = y + dy;
      const v = xx < 0 || yy < 0 || xx >= map.w || yy >= map.h ? 7 : map.tiles[yy * map.w + xx] * 100 + map.deco[yy * map.w + xx];
      h = (h * 31 + v) | 0;
    }
    return h;
  },

  floor3d(g, map, x, y, time, persp3d = false, withDim = true) {
    const T = this.B.tile.size;
    const i = y * map.w + x;
    const t = map.tiles[i];
    const dk = map.deco[i];
    if (t === TILE.WALL && dk !== DECO.BARS && dk !== DECO.RAIL && !(dk === DECO.HEDGE && this._crypt)) { if (persp3d) drawWallFoot(g, map, x, y, T, WALL_FOOT[stoneLookOf(map)?.foot]); return; }   // 根と蔦の格子のまわりは床（2026-12-10）
    const sp0 = this._crypt && map.height ? spanAt(map, x, y) : null;
    if (t === TILE.STAIRS && persp3d) (stoneLookOf(map)?.floor ?? ((gg, m, xx, yy, tt) => drawStoneFloor(gg, xx, yy, tt)))(g, map, x, y, T);   // 遠近では、口と段を立体で（drawStairwellPersp。2026-12-15）
    else if (t === TILE.STAIRS) drawStairsDown(g, x, y, T, time);
    else if (sp0 && sp0.own === 0) drawSpanDeck(g, this.spanStyle(map), sp0, x, y, T);   // 裂け目を渡る橋の床（2026-12-10）
    else if (dk === DECO.BALCONY) drawBalconyTile(g, map, x, y, T);
    else if (dk === DECO.STEPS) drawStepsTile(g, x, y, T);
    else if (dk === DECO.BRIDGE) drawSpanDeck(g, this.spanStyle(map), { dir: [-1, 1].some((k) => map.decoAt?.(x + k, y) === DECO.WATER) ? 'ns' : 'ew' }, x, y, T);   // 地下水路の石橋（2026-12-31）
    else { const look = stoneLookOf(map); if (look) look.floor(g, map, x, y, T); else drawStoneFloor(g, x, y, T); if (this._crypt && persp3d && !look?.bare) drawCryptFloorDecor(g, map, x, y, T); }
    if (dk === DECO.STEAM) this.drawSteam(g, x, y, time);
    else if (dk === DECO.BOOKS) this.drawBooks(g, x, y);
    drawFloorOcclusion(g, map, x, y, T);
    if (!persp3d || !hasLevels(map)) drawBalconyDrop(g, map, x, y, T);   // 回廊の縁の段と影（遠近では、立体の段で）
    if (withDim && !map.visible[i]) this.dim(g, x, y, false);
  }
};
