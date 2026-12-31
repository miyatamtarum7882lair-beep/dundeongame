// File: src/dungeon/mansionRooms.js
// ステージ 4「夢見の屋敷」の部屋づくり（2026-12-01。data/mansionRooms.js）。generate.js から、部屋と通路を掘ったあとに呼ぶ
//   部屋ごとに種類を決め（棟の重み）、種類ごとの置き物を置く。どれも、ほかの床がつながらなくなるなら、その置き物はやめる（tryRoom）
//   kindMap：マスごとの部屋の番号（MANSION_ROOMS の index + 1。0 は廊下）。床の色と、部屋のしくみに使う
import { mouthBehind, tryRoom } from './dungeonTerrains.js';
import { MANSION_WINGS, MANSION_ROOM_BY_ID, MANSION_MIX } from '../data/mansionRooms.js';
import { centerOf } from './gridMath.js';
import { FURNISH } from './mansionFurnish.js';
import { TILE, DECO } from './tiles.js';

function pickWeighted(table, rnd) {
  const list = Object.entries(table);
  let r = rnd() * list.reduce((s, [, w]) => s + w, 0);
  for (const [id, w] of list) { r -= w; if (r <= 0) return id; }
  return list[0][0];
}

/**
 * 部屋に種類を付けて、置き物を置く
 * @returns {{ wing, kindMap: Uint8Array, rooms: {x,y,w,h,kind}[], torii: {x,y}[], fountain: {x,y}|null }}
 */
//   theme（2026-12-01）：階段で選んだ部屋の種類。始まりの部屋（客室）のほかは、どの部屋もその種類（その部屋をまるごと広げた階）
//   reserved（2026-12-03）：大きな立体構造（大階段・中二階など。terrainRelief.js）のマス。置き物は置かない
export function buildMansion({ w, h, tiles, deco, rooms, start, rnd, wing, last = false, theme = null, reserved = null }) {
  const W = MANSION_WINGS[wing] ?? MANSION_WINGS.front;
  const kindMap = new Uint8Array(w * h);
  const out = [];
  const list = rooms.filter((r) => !r.deadEnd);
  // 始まりの部屋は、ふつうの部屋（客室か玄関ホール）にする
  const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const startRoom = list.find((r) => inside(r, start.x, start.y));
  // 顔になる部屋（must）は、始まりの部屋から遠い、いちばん大きな部屋へ
  const others = list.filter((r) => r !== startRoom);
  const big = [...others].sort((a, b) => b.w * b.h - a.w * a.h);
  const mustRoom = big[0] ?? null;
  // 空の下の階（庭園・狐の社）：始まりの場所も、同じ庭の続き。置き物と高低は無し（plain。2026-12-31。前は、庭のまん中に、客室のじゅうたんとベッドがあった）
  const court = Boolean(MANSION_ROOM_BY_ID[theme]?.openAir);
  // 顔の部屋を先に決める（上限を数えるため）
  for (const r of [mustRoom, ...list.filter((q) => q !== mustRoom)].filter(Boolean)) {
    let kind;
    if (r === startRoom) kind = court ? theme : wing === 'front' && !theme ? 'hall' : 'guest';
    else if (theme && MANSION_ROOM_BY_ID[theme]) kind = theme;
    else if (r === mustRoom) kind = W.must;
    else {
      // いろいろな部屋を混ぜる：どの部屋も出る（base）。棟の部屋は wingMul 倍。1 つの階の上限（max）をこえる部屋は出さない
      const n = {};
      for (const q of out) n[q.kind] = (n[q.kind] ?? 0) + 1;
      const table = {};
      for (const [id, b] of Object.entries(MANSION_MIX.base)) if ((n[id] ?? 0) < (MANSION_MIX.max[id] ?? 9)) table[id] = b * (W.rooms[id] ? MANSION_MIX.wingMul * W.rooms[id] : 1);
      kind = Object.keys(table).length ? pickWeighted(table, rnd) : 'guest';
    }
    r.mansionKind = kind;
    out.push({ x: r.x, y: r.y, w: r.w, h: r.h, kind, structure: r.structure ?? null, shape: r.shape ?? 'rect', plain: court && r === startRoom });
  }
  // 部屋の番号を、マスに（大きい部屋から。重なった所は、あとの部屋）
  for (const r of out) {
    const idx = MANSION_ROOM_BY_ID[r.kind].index;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (tiles[y * w + x] !== TILE.WALL) kindMap[y * w + x] = idx;
  }
  // 部屋づくりのあいだに集まるもの
  const S = {
    cream: [],       // 厨房のクリーム（ぬるぬる床。exploration が terrain に入れる）
    torii: [],
    portraits: [],   // 肖像画（壁のマス。口づけの像と同じく、ウインクを撃つ）
    traps: [],       // お仕置き部屋の罠（隠れている）
    fountain: null,
    gclock: null   // 玄関の広間・肖像画の回廊の柱時計（2026-12-31）
  };
  let throne = null;  // 主の間（最後の階）の玉座：ボスの居場所
  for (const r of out) {
    const c = centerOf(r);
    const free = (x, y) => tiles[y * w + x] !== TILE.WALL && !(x === start.x && y === start.y) && !reserved?.[y * w + x];
    if (!r.plain) FURNISH[r.kind]?.({ r, c, free, w, h, tiles, deco, rnd, S, seat: Boolean(last) && r === mustRoom });   // seat：玉座の間
  }
  // 主の間（最後の階）：いちばん大きな部屋の奥（上の辺の真ん中）が、玉座。うしろに通路の口がある階は、1 マス手前（2026-12-31。前は、3 階に 1 階で、玉座が口をふさいで、通路が行き止まりだった）
  if (last && mustRoom) {
    const c = centerOf(mustRoom);
    for (let y = mustRoom.y + (mouthBehind(mustRoom, w, tiles, c.x) ? 2 : 1); y < mustRoom.y + mustRoom.h && !throne; y++) if (tiles[y * w + c.x] !== TILE.WALL) throne = { x: c.x, y };
    mustRoom.throne = true;
  }
  // 鳥居は 2 つで 1 組：社が 1 つだけなら、もう 1 つは、ほかの部屋の真ん中に
  if (S.torii.length === 1) {
    const far = out.filter((r) => r.kind !== 'shrine' || r.plain).sort((a, b) => Math.abs(centerOf(b).x - S.torii[0].x) + Math.abs(centerOf(b).y - S.torii[0].y) - Math.abs(centerOf(a).x - S.torii[0].x) - Math.abs(centerOf(a).y - S.torii[0].y))[0];
    const c = far ? centerOf(far) : null;
    if (c && tiles[c.y * w + c.x] !== TILE.WALL && deco[c.y * w + c.x] === DECO.NONE) { deco[c.y * w + c.x] = DECO.TORII; S.torii.push(c); }
  }
  // 高さ（2026-12-01）：回廊・高台・湯船。height：マスごとの高さ（-1 低い・0 ふつう・1 高い）。perch：回廊の上の、上から撃つ子の場所
  const { height, perch } = addElevation({ w, h, tiles, deco, rooms: out, start });
  // 狐の社の花（2026-12-03）：参道（真ん中の列）と鳥居のまわりを空けて、芝に花。高さ（石段）を決めたあとに置く
  for (const r of out) {
    if (r.kind !== 'shrine') continue;
    const c = centerOf(r);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const k = y * w + x;
      if (tiles[k] === TILE.WALL || deco[k] !== DECO.NONE || x === c.x || (x === start.x && y === start.y)) continue;
      if (S.torii.some((t) => Math.abs(t.x - x) <= 1 && Math.abs(t.y - y) <= 1)) continue;
      if (rnd() < 0.42) deco[k] = DECO.BLOOM;   // 見た目だけの花（踏んでも効かない）
    }
  }
  return { wing, theme, kindMap, rooms: out, torii: S.torii, fountain: S.fountain, height, perch, portraits: S.portraits, traps: S.traps, cream: S.cream, throne };
}

/**
 * 屋敷の高さ（2026-12-01。docs は design.md の「高さ」）。部屋の種類ごとに、要所だけ
 *   回廊（舞踏室・礼拝堂・肖像画の回廊。9×8 以上）：北の 2 列が 2 階の回廊（DECO.BALCONY）。その下の列が手すり（DECO.RAIL の壁。見える）。
 *     上り下りは、手すりの両端の階段（DECO.STEPS）だけ。回廊の上には、上から撃つだけで降りてこない子が立つ（perch）
 *   高台（狐の社。高さ 7 以上）：奥の半分が高台（高さ 1）。真ん中に石段（DECO.STEPS）。高台から廊下へ出るところも石段
 *   湯船（大浴場。7×7 以上）：湯船の中の十字の通り道が、一段低い（高さ -1）。縁とのつなぎ目の 4 か所が段（DECO.STEPS）
 *   低い所へは、どこからでも飛び降りられる。上るのは、段（STEPS）からだけ（exploration.doMove の heightBlock）。女の子は身軽なので、気にしない
 * @returns {{ height: Int8Array|null, perch: {x,y}[] }}
 */
function addElevation({ w, h, tiles, deco, rooms, start }) {
  const height = new Int8Array(w * h);
  const perch = [];
  let any = false;
  const floor = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  const notStart = (x, y) => !(x === start.x && y === start.y);
  for (const r of rooms) {
    const c = centerOf(r);
    if (r.structure || r.plain) continue;   // 2026-12-03：大きな立体構造のある部屋には、回廊・高台を足さない
    if (r.shape && r.shape !== 'rect') continue;   // 2026-12-03：丸・八角・十字・L 字の部屋にも足さない（四角を前提にした作り）
    if (['ballroom', 'chapel', 'portrait'].includes(r.kind) && r.w >= 9 && r.h >= 8) {
      // 回廊：北の 2 列。その下の列に手すり（両端は階段）
      const railY = r.y + 2;
      // 階段：手すりの列で、上下が床のマス（長椅子などを避ける）。左右の端から 1 つずつ
      const cand = [];
      for (let x = r.x; x < r.x + r.w; x++) if (floor(x, railY) && floor(x, railY - 1) && floor(x, railY + 1)) cand.push(x);
      if (cand.length < 2) continue;
      const steps = [cand[0], cand[cand.length - 1]];
      const ok = tryRoom(w, h, tiles, deco, (set) => {
        for (let x = r.x; x < r.x + r.w; x++) {
          if (!floor(x, railY) || !notStart(x, railY)) continue;
          if (steps.includes(x)) set(x, railY, TILE.FLOOR, DECO.STEPS);
          else set(x, railY, TILE.WALL, DECO.RAIL);
        }
        return true;
      });
      if (!ok) continue;
      any = true;
      for (let y = r.y; y < railY; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!floor(x, y)) continue;
        deco[y * w + x] = DECO.BALCONY;
        height[y * w + x] = 1;
        if (y === r.y && (x - r.x) % 2 === 1) perch.push({ x, y });
      }
      for (const x of steps) if (floor(x, railY)) height[railY * w + x] = 1;
      // 回廊から廊下（部屋の外の床）へ出るところは、入口の段（廊下から上がれる）
      for (let y = r.y; y < railY; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!floor(x, y)) continue;
        const out = [[x - 1, y], [x + 1, y], [x, y - 1]].some(([nx, ny]) => floor(nx, ny) && (nx < r.x || nx >= r.x + r.w || ny < r.y));
        if (out) deco[y * w + x] = DECO.STEPS;
      }
    } else if (r.kind === 'shrine' && r.h >= 7 && r.w >= 5) {
      // 高台：奥の半分。真ん中に石段
      const yb = r.y + Math.floor(r.h / 2);   // ここから下は、ふつうの高さ
      any = true;
      // 2026-12-03：高台の上の置き物（社・石灯籠・桜・生け垣。壁）も、高台の高さ（下に台を描く。浮かない）
      for (let y = r.y; y < yb; y++) for (let x = r.x; x < r.x + r.w; x++) if (floor(x, y) || tiles[y * w + x] === TILE.WALL) height[y * w + x] = 1;
      const sx = c.x;
      if (floor(sx, yb - 1)) deco[(yb - 1) * w + sx] = DECO.STEPS;
      // 高台から廊下（部屋の外の床）へ出るところも、石段
      for (let y = r.y; y < yb; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!floor(x, y) || deco[y * w + x] !== DECO.NONE) continue;
        const outs = [[x - 1, y], [x + 1, y], [x, y - 1]].filter(([nx, ny]) => floor(nx, ny) && (nx < r.x || nx >= r.x + r.w || ny < r.y));
        if (!outs.length) continue;
        deco[y * w + x] = DECO.STEPS;
        // 石段を上がった先の植え込みは、花の床に（2026-12-31。廊下からの石段の半分ほどが、植え込みに突きあたっていた）
        for (const [nx, ny] of outs) { const k = (2 * y - ny) * w + 2 * x - nx; if (deco[k] === DECO.HEDGE) { tiles[k] = TILE.FLOOR; deco[k] = DECO.BLOOM; } }
      }
      openTerrace({ w, tiles, deco, r, yb, sx, floor });
    } else if (r.kind === 'bath' && r.w >= 7 && r.h >= 7) {
      // 湯船の中の十字の通り道：一段低い。縁とのつなぎ目は段
      const inner = (x, y) => x > r.x + 1 && y > r.y + 1 && x < r.x + r.w - 2 && y < r.y + r.h - 2;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        if (!floor(x, y) || !inner(x, y) || (x !== c.x && y !== c.y)) continue;
        height[y * w + x] = -1;
        any = true;
        const joint = !inner(x - 1, y) || !inner(x + 1, y) || !inner(x, y - 1) || !inner(x, y + 1);
        if (joint) deco[y * w + x] = DECO.STEPS;
      }
    }
  }
  return { height: any ? height : null, perch };
}

/** 狐の社の高台：石段の先が、社と灯籠でふさがって、奥の床へ行けないときは、灯籠と植え込みを床に戻す（2026-12-31。1,350 階に 1 回あった） */
function openTerrace({ w, tiles, deco, r, yb, sx, floor }) {
  const at = (x, y) => y * w + x;
  const reach = () => {
    const seen = new Set([at(sx, yb - 1)]), q = [[sx, yb - 1]];
    while (q.length) {
      const [x, y] = q.pop();
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (nx >= r.x && nx < r.x + r.w && ny >= r.y && ny < yb && floor(nx, ny) && !seen.has(at(nx, ny))) { seen.add(at(nx, ny)); q.push([nx, ny]); }
    }
    return seen;
  };
  if (!floor(sx, yb - 1)) return;
  const seen = reach();
  let shut = false;
  for (let y = r.y; y < yb; y++) for (let x = r.x; x < r.x + r.w; x++) if (floor(x, y) && !seen.has(at(x, y))) shut = true;
  if (!shut) return;
  for (let y = r.y; y < yb; y++) for (let x = r.x; x < r.x + r.w; x++) if (deco[at(x, y)] === DECO.LANTERN || deco[at(x, y)] === DECO.HEDGE) { tiles[at(x, y)] = TILE.FLOOR; deco[at(x, y)] = DECO.NONE; }
}

/**
 * 床と壁の飾り（2026-12-08。ui/manor3d.js が描く）。地図ができあがったあと（階段・地下室のあと）に呼ぶ
 *   runner：廊下の絨毯（1：廊下のマス。絵は、となりが壁の辺だけ、床の板を少し見せて金の線）
 *   sill：部屋の戸口の真鍮の敷居（廊下側のマス。ビット 1 北・2 南・4 西・8 東 に部屋）
 *   windows：外の壁（北が地図のはしまで壁）の、カーテンの掛かった高窓。moon：窓の手前の床の月明かり（3 → 1）
 *   rugs：玄関ホール・客室の敷物（部屋の内側）
 *   部屋をまるごと広げた階（theme）では、廊下も、その部屋の床と壁なので、廊下の絨毯・窓は付けない（客室・ホールの中だけ）
 */
export function mansionFloorDecor({ w, h, tiles, deco, height, mansion }) {
  const at = (x, y) => y * w + x;
  const K = mansion.kindMap;
  const theme = mansion.theme && MANSION_ROOM_BY_ID[mansion.theme] ? mansion.theme : null;
  const PLAIN = new Set(['hall', 'guest'].map((id) => MANSION_ROOM_BY_ID[id].index));
  const floor = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[at(x, y)] !== TILE.WALL;
  const flat = (x, y) => floor(x, y) && !(height?.[at(x, y)]) && (deco[at(x, y)] === DECO.NONE || deco[at(x, y)] === DECO.BOOKS);
  const runner = new Uint8Array(w * h);
  const sill = new Uint8Array(w * h);
  if (!theme) {
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (K[at(x, y)] || !flat(x, y)) continue;
      runner[at(x, y)] = 1;
    }
  }
  // 戸口：廊下のマスのとなりが部屋（どの部屋でも）
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (K[at(x, y)] || !floor(x, y)) continue;
    let b = 0;
    if (floor(x, y - 1) && K[at(x, y - 1)]) b |= 1;
    if (floor(x, y + 1) && K[at(x, y + 1)]) b |= 2;
    if (floor(x - 1, y) && K[at(x - 1, y)]) b |= 4;
    if (floor(x + 1, y) && K[at(x + 1, y)]) b |= 8;
    sill[at(x, y)] = b;
  }
  // 外の高窓と月明かり：手前の床が、ふつうの廊下（theme の無い階）か、玄関ホール・客室
  const windows = new Set();
  const moon = new Uint8Array(w * h);
  const plainFloor = (x, y) => floor(x, y) && (K[at(x, y)] ? PLAIN.has(K[at(x, y)]) : !theme);
  for (let y = 1; y < h - 1; y++) for (let x = 2; x < w - 2; x++) {
    if (tiles[at(x, y)] !== TILE.WALL || deco[at(x, y)] || !plainFloor(x, y + 1)) continue;
    let outer = true;
    for (let yy = y - 1; yy >= 0 && outer; yy--) if (tiles[at(x, yy)] !== TILE.WALL) outer = false;
    if (!outer || x % 3 !== 1) continue;
    if (tiles[at(x - 1, y)] !== TILE.WALL || tiles[at(x + 1, y)] !== TILE.WALL) continue;   // 角・戸口の横は、よける
    windows.add(at(x, y));
    for (let k = 1; k <= 3; k++) { const yy = y + k; if (yy < h && floor(x, yy)) moon[at(x, yy)] = Math.max(moon[at(x, yy)], 4 - k); else break; }
  }
  // 敷物：玄関ホール・客室の内側（ふちから 2 マス）。小さすぎる部屋・形の変わった部屋には敷かない
  const rugs = [];
  for (const r of mansion.rooms) {
    if (r.kind !== 'hall' && r.kind !== 'guest') continue;
    if (r.structure || (r.shape && r.shape !== 'rect')) continue;
    const x0 = r.x + 2; const x1 = r.x + r.w - 3; const y0 = r.y + 2; const y1 = r.y + r.h - 3;
    if (x1 - x0 < 2 || y1 - y0 < 1) continue;
    let ok = 0; let all = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { all++; if (floor(x, y) && !height?.[at(x, y)]) ok++; }
    if (ok < all * 0.8) continue;
    rugs.push({ x0, y0, x1, y1, pal: r.kind === 'hall' ? 0 : ((r.x * 7 + r.y * 3) % 2) + 1 });
  }
  return { runner, sill, windows, moon, rugs };
}
