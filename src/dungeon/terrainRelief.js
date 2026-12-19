// File: src/dungeon/terrainRelief.js
// 狩り場の起伏（2026-12-02）：屋敷のほかの階にも、高さのある地形を足す（dungeon/levels.js・ui/levels3d.js で立体に）。
//   高台（dais）：部屋の中の、一段高い台。上る段（DECO.STEPS）は台の奥（女の子の後ろ）。台の手前のふちに、上から撃つ子（狙撃台。exploration.setupRelief）
//   2026-12-03：大きな立体構造（高台・段々の広間・すり鉢の闘技場・階段ピラミッド・中二階・渡り廊下）。小さな窪地は、やめた
//   2026-12-03（2 回目）：高低差をかなり大きく（1 階ぶん＝ 4 段）。大階段（踊り場と回廊）・梯子のロフトを足した。
//     段の向きと高さは、作るときに stairMeta に（dungeon/levels.js）。長い階段は 1 マス 1 段。梯子は高い台の壁に立てかける
//   挟み撃ちの通路（ambush）：両側が壁の、まっすぐで長い通路。まん中まで来ると、両端から女の子が現れる（exploration.checkAmbush）
//   部屋のふちから 1 マス内側に置くので、部屋の通り抜けはふさがない。階段・始まりのマスには置かない
import { TILE, DECO } from './generate.js';

let OK_DECO = null;   // generate.js と互いに読み込むので、使うときに作る
/** 奈落の裂け目の底（地形 → 見た目。ui/stage1Craft.js）。2026-12-10 */
const CHASM_FILL = { stone: 'abyss', prison: 'oubliette', bath: 'spring', library: 'books', dungeon: 'abyss' };
let LM_DECO = null;   // 2026-12-04：名所だけは、街区・書庫の床の模様（酒場の床・クラブの通路・軒下・路地・散らばった本 など）の上にも建てる

/**
 * @returns {{ height: Int8Array|null, daises: Array, hollows: Array, ambushes: Array, stairMeta: Map, used: Uint8Array }}
 *   onlyStructures：大きな立体構造だけ（屋敷：部屋の置き物より先に。used は置き物を避ける印）
 *   stairMeta：段・梯子の向きと高さ（ほかの呼び出しと、まとめて持つときに渡す）
 */
export function addRelief({ w, h, tiles, deco, rooms, start, stairs, rnd, ri, R, stageId = 'dungeon', terrain = null, baseHeight = null, onlyBasement = false, forceBasement = false, onlyStructures = false, stairMeta = null }) {
  OK_DECO ??= new Set([DECO.NONE, DECO.GRASS, DECO.FLOWER, DECO.PATH, DECO.ROAD, DECO.PAVE, DECO.LANE, DECO.PLANK]);   // 街区の石畳・路地・板張りも
  const booksOk = stageId === 'dungeon';   // 2026-12-10：崩れた書庫の散らばった本の上にも（書架のロフト・中二階が入るように）
  LM_DECO ??= new Set([DECO.TAVERN, DECO.CLUB, DECO.DANCE, DECO.EAVES, DECO.PUDDLE, DECO.BOOKS, DECO.CARPET, DECO.SLIME]);
  let lmMode = false;
  const meta = stairMeta ?? new Map();
  const out = { height: null, daises: [], hollows: [], ambushes: [], hills: [], halls: [], tallMask: null, basement: null, structures: [], stairMeta: meta, used: null };
  if (!R) return out;
  const height = baseHeight ? Int8Array.from(baseHeight) : new Int8Array(w * h);   // 屋敷：もとの高さに重ねる
  const used = new Uint8Array(w * h);
  out.used = used;
  const at = (x, y) => y * w + x;
  const isStart = (x, y) => (start && start.x === x && start.y === y) || (stairs && stairs.x === x && stairs.y === y);
  const plain = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.FLOOR && (OK_DECO.has(deco[at(x, y)]) || (lmMode && LM_DECO.has(deco[at(x, y)])) || (booksOk && deco[at(x, y)] === DECO.BOOKS)) && !used[at(x, y)] && !isStart(x, y) && !height[at(x, y)];
  // 四角（x0, y0, rw, rh）とまわり 1 マスが、ぜんぶふつうの床
  const fits = (x0, y0, rw, rh) => {
    for (let y = y0 - 1; y <= y0 + rh; y++) for (let x = x0 - 1; x <= x0 + rw; x++) if (!plain(x, y)) return false;
    return true;
  };
  const mark = (x0, y0, rw, rh) => { for (let y = y0 - 1; y <= y0 + rh; y++) for (let x = x0 - 1; x <= x0 + rw; x++) used[at(x, y)] = 1; };
  // 地下室（2026-12-02 に作り直し）：部屋のふちから、岩の中へ 1 マス幅の下り階段（1 マスで 2 段ずつ・stairLen マス）を掘り、
  //   その先に、6 段低い地下室を掘る。地下室の奥の壁ぞいに牢（2 マスずつ・鉄格子）。捧げの泉は、地下室のまん中（exploration.placeFountain）
  const BM = R.basement ?? {};
  STRICT_ROCK = stageId === 'mansion' || stageId === 'brothel';   // 淫魔城も（檻・燭台・胸像・衣装棚の壁は掘らない）
  // 2026-12-18：マップ（地形）ごとの地下（R.underground）：大中小（地下水路・地下貯水槽・地下室 など）から選ぶ。地下の無い階も。決めていない地形は、これまでどおり
  const UG = terrain ? (stageId === 'mansion' || stageId === 'brothel' ? R.underground?.[stageId]?.[terrain] : R.underground?.[terrain]) : null;   // 2026-12-18：淫魔城も（マップの名前で）   // 屋敷（2026-12-18）：部屋の種類の階ごと（名前がステージ 1 と重なるので、別の表）
  if (!onlyStructures && UG) out.basement = carveUnderground({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM, meta, UG, force: forceBasement && (BM[stageId] ?? 0) > 0 });
  else if (!onlyStructures && ((forceBasement && (BM[stageId] ?? 0) > 0) || rnd() < (BM[stageId] ?? 0))) out.basement = carveCellar({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM, meta, small: (BM[stageId] ?? 0) >= 1 });   // 必ず出る階（淫魔城の地下牢）は、小さい地下室でも（2026-12-05）
  if (onlyBasement) { if (out.basement || baseHeight) out.height = height; return out; }   // 屋敷：地下室だけ（高さは、屋敷の高さに重ねる）
  const order = [...rooms].filter((r) => r.w >= 6 && r.h >= 5).sort(() => rnd() - 0.5);
  const place = (r, minW, maxW, minH, maxH) => {
    for (let k = 0; k < 10; k++) {
      const rw = ri(minW, Math.min(maxW, r.w - 2));
      const rh = ri(minH, Math.min(maxH, r.h - 2));
      if (rw < minW || rh < minH) return null;
      const x0 = r.x + 1 + ri(0, Math.max(0, r.w - rw - 2));
      const y0 = r.y + 1 + ri(0, Math.max(0, r.h - rh - 2));
      if (fits(x0, y0, rw, rh)) return { x: x0, y: y0, w: rw, h: rh };
    }
    return null;
  };
  // 2026-12-03：大きな立体構造。部屋の大きい順に、種類が続かないように選ぶ（高さは 1 階ぶん＝ 4 段まで。段々の広間・階段ピラミッドは 6 段）
  //   dais 高台（2 段）／terrace 段々の広間（奥へ 2→4→6 段）／arena すり鉢の闘技場（外周 -2・中 -4）／ziggurat 階段ピラミッド（2→4→6 段）／
  //   mezzanine 中二階（奥の帯 4 段。まっすぐな 4 段の階段と、梯子）／bridge 渡り廊下（両端の塔 4 段を高い通路でつなぐ。階段と梯子）／
  //   imperial 大階段（中央の階段 → 踊り場 2 段 → 左右に分かれる階段 → 回廊 4 段）／loft 梯子のロフト（5 段。梯子でしか上れない）
  //   どれも部屋のふちから 1 マス内側（まわりは高さ 0 のまま）なので、部屋の通り抜けはふさがない。高い所の手前のふちは、狙撃の位置（perch）
  const ST = R.structures ?? {};
  const W00 = ST.weights?.[stageId] ?? { dais: 1, terrace: 1, arena: 1, ziggurat: 1, mezzanine: 1, bridge: 1, imperial: 1, loft: 1 };
  // 2026-12-10：マップ（地形）ごとの出やすさの倍率（その地形らしい構造が出やすい。牢獄＝看守の渡り廊下・書庫＝中二階 など）
  const TM = (terrain && (stageId === 'mansion' || stageId === 'brothel' ? ST.terrainMul?.[stageId]?.[terrain] : ST.terrainMul?.[terrain])) || null;
  const W0 = TM ? Object.fromEntries([...new Set([...Object.keys(W00), ...Object.keys(TM)])].map((k) => [k, (W00[k] ?? 0) * (TM[k] ?? 1) + (W00[k] == null ? TM[k] : 0)])) : W00;
  const nWant = rnd() < (ST.chance?.[stageId] ?? 0.9) ? ri(ST.min?.[stageId] ?? 1, ST.max?.[stageId] ?? 3) : 0;
  const setH = (x, y, v) => { height[at(x, y)] = v; };
  // 重みつきで 1 つ選ぶ（[[値, 重み], ...]）
  const pickW = (list) => { let t = rnd() * list.reduce((a, [, w2]) => a + w2, 0); for (const [v, w2] of list) { t -= w2; if (t <= 0) return v; } return list[list.length - 1][0]; };
  // 段 1 マス（top・bot：上と下の高さ。dx, dy：下りる向き）
  const stairTile = (x, y, top, bot, dx, dy) => {
    deco[at(x, y)] = DECO.STEPS;
    height[at(x, y)] = top;
    meta.set(at(x, y), { top, bot, dx, dy });
  };
  // 続く階段：(x, y) から (ux, uy) の向きへ n マス上る。from の高さから to の高さへ（1 マスで (to - from) / n 段）
  const flight = (x, y, ux, uy, from, to, n) => {
    const tiles2 = [];
    for (let i = 0; i < n; i++) {
      const bot = Math.round(from + ((to - from) * i) / n);
      const top = Math.round(from + ((to - from) * (i + 1)) / n);
      const px = x + ux * i;
      const py = y + uy * i;
      stairTile(px, py, top, bot, -ux, -uy);
      tiles2.push({ x: px, y: py });
    }
    return tiles2;
  };
  // 梯子：(x, y) の床（高さ bot）から、(ux, uy) の向きの台（高さ top）へ
  const ladder = (x, y, ux, uy, bot, top) => {
    deco[at(x, y)] = DECO.LADDER;
    height[at(x, y)] = bot;
    meta.set(at(x, y), { top, bot, dx: -ux, dy: -uy, ladder: true });
    return { x, y };
  };
  const rect = (x0, y0, rw, rh, v) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) setH(x, y, v); };
  const frontPerch = (q, y, skip = []) => {
    const p = [];
    for (let x = q.x; x < q.x + q.w; x++) if (!skip.some((s) => s.x === x && s.y === y) && deco[at(x, y)] !== DECO.STEPS) p.push({ x, y });
    return p;
  };
  const BUILD = {
    dais(r) {
      // 高台：奥（北）のふちから上る（女の子の後ろ）。2026-12-09：高さ 1〜3 段・形（四角／手前の角を欠いた L 字／奥へ細くなる凸）をばらばらに
      const q = place(r, 4, R.daisMaxW ?? 7, 4, (R.daisMaxH ?? 4) + 1);
      if (!q) return null;
      const top = pickW([[1, 1], [2, 3], [3, 2]]);
      rect(q.x, q.y, q.w, q.h, top);
      const shape = q.w >= 5 && q.h >= 4 ? pickW([['rect', 3], ['notch', 2], ['bump', 2]]) : 'rect';
      let cut = [];
      if (shape === 'notch') {   // 手前の左右どちらかの角（2×2）を、床に戻す
        const cx = rnd() < 0.5 ? q.x : q.x + q.w - 2;
        cut = [[cx, q.y + q.h - 2], [cx + 1, q.y + q.h - 2], [cx, q.y + q.h - 1], [cx + 1, q.y + q.h - 1]];
      } else if (shape === 'bump') {   // 手前の両角（1×1）を落として、まるみのある台に
        cut = [[q.x, q.y + q.h - 1], [q.x + q.w - 1, q.y + q.h - 1]];
      }
      for (const [x, y] of cut) setH(x, y, 0);
      const sx = q.x + 1 + ri(0, Math.max(0, q.w - 3));
      const n = Math.min(top, q.h - 2);
      const steps = flight(sx, q.y, 0, 1, 0, top, n);   // 北のふち → 南へ上る
      if (q.w >= 6 && shape === 'rect' && top <= q.h - 1) steps.push(...flight(rnd() < 0.5 ? q.x : q.x + q.w - 1, q.y + q.h - 1, 0, -1, 0, top, top));   // 広ければ、横からも
      const frontY = q.y + q.h - 1;
      const perch = [];
      for (let x = q.x; x < q.x + q.w; x++) {
        const y = height[at(x, frontY)] === top ? frontY : frontY - 1;
        if (height[at(x, y)] === top && deco[at(x, y)] !== DECO.STEPS) perch.push({ x, y });
      }
      return { ...q, steps, perch, top, shape };
    },
    terrace(r) {
      // 段々の広間：2〜3 段の帯。2026-12-09：上っていく向き（奥へ／東へ／西へ）・帯ごとの高さ（1〜2 段ずつ）・段の場所を、ばらばらに
      const q = place(r, 5, 10, 4, 8);
      if (!q) return null;
      const dir = q.w >= 7 ? pickW([['north', 2], ['east', 1], ['west', 1]]) : 'north';
      const span = dir === 'north' ? q.h : q.w;
      const L = span >= 6 ? ri(2, 3) : 2;
      const band = Math.floor(span / L);
      const hs = [0];
      for (let k = 1; k <= L; k++) hs.push(hs[k - 1] + (rnd() < 0.7 ? 2 : 1));
      const steps = [];
      let topBand = null;
      for (let k = 1; k <= L; k++) {
        // 帯 k（1 がいちばん低い）：手前・西・東から k 番目
        const a = k === L ? 0 : span - k * band;   // 帯のはじまり（奥・東・西からの距離に直す）
        const b = span - (k - 1) * band - 1;
        if (dir === 'north') rect(q.x, q.y + a, q.w, b - a + 1, hs[k]);
        else if (dir === 'east') rect(q.x + (q.w - 1 - b), q.y, b - a + 1, q.h, hs[k]);
        else rect(q.x + a, q.y, b - a + 1, q.h, hs[k]);
        const n = Math.min(hs[k] - hs[k - 1], b - a);
        if (dir === 'north') {
          const sx = (k % 2) ^ (rnd() < 0.5 ? 1 : 0) ? q.x + 1 : q.x + q.w - 2;
          steps.push(...flight(sx, q.y + b, 0, -1, hs[k - 1], hs[k], n));
          topBand = { y: q.y + a };
        } else {
          const sy = k % 2 ? q.y + 1 : q.y + q.h - 2;
          if (dir === 'east') steps.push(...flight(q.x + (q.w - 1 - b), sy, 1, 0, hs[k - 1], hs[k], n));
          else steps.push(...flight(q.x + b, sy, -1, 0, hs[k - 1], hs[k], n));
        }
      }
      // 狙撃の位置：いちばん高い帯の、手前のふち
      const topH = hs[L];
      const perch = [];
      for (let y = q.y + q.h - 1; y >= q.y && !perch.length; y--) for (let x = q.x; x < q.x + q.w; x++) if (height[at(x, y)] === topH && deco[at(x, y)] !== DECO.STEPS) perch.push({ x, y });
      return { ...q, steps, perch, levels: L, top: topH, dir };
    },
    arena(r) {
      // すり鉢：外周 -2・中 -4。角の段（1 マスで 2 段）で下りる
      const q = place(r, 6, 10, 5, 8);
      if (!q) return null;
      for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) {
        const inner = x > q.x && y > q.y && x < q.x + q.w - 1 && y < q.y + q.h - 1;
        setH(x, y, inner ? -4 : -2);
      }
      const steps = [];
      // 外の段：南西の角（南から下りる）・北東の角（北から）。中の段：南の辺の中ほど・北の辺の中ほど（外周から下りる）
      stairTile(q.x, q.y + q.h - 1, 0, -2, 0, -1); steps.push({ x: q.x, y: q.y + q.h - 1 });
      stairTile(q.x + q.w - 1, q.y, 0, -2, 0, 1); steps.push({ x: q.x + q.w - 1, y: q.y });
      const mx = q.x + Math.floor(q.w / 2);
      stairTile(mx, q.y + q.h - 2, -2, -4, 0, -1); steps.push({ x: mx, y: q.y + q.h - 2 });
      stairTile(mx - 1, q.y + 1, -2, -4, 0, 1); steps.push({ x: mx - 1, y: q.y + 1 });
      return { ...q, steps, perch: [], sunken: true, top: 0 };
    },
    ziggurat(r) {
      // 階段ピラミッド：2〜3 つの輪。2026-12-09：輪ごとの高さ（1〜2 段ずつ）・段の辺（南・東・西）・奥へ寄せた輪（後ろが崖）をばらばらに
      const q = place(r, 5, 10, 5, 9);
      if (!q) return null;
      const maxL = Math.min(3, Math.floor((Math.min(q.w, q.h) + 1) / 2));
      const L = maxL >= 3 && rnd() < 0.35 ? 2 : maxL;
      const back = rnd() < 0.4;   // 内の輪を奥のふちにそろえる（後ろは切り立つ）
      const rings = [{ x: q.x, y: q.y, w: q.w, h: q.h }];
      for (let k = 1; k < L; k++) {
        const p = rings[k - 1];
        const ring = { x: p.x + 1, y: back ? p.y : p.y + 1, w: p.w - 2, h: p.h - (back ? 1 : 2) };
        if (ring.w < 2 || ring.h < 2) break;
        rings.push(ring);
      }
      const hs = [0];
      for (let k = 0; k < rings.length; k++) hs.push(hs[k] + (k === 0 || rnd() < 0.65 ? 2 : 1));
      rings.forEach((g, k) => rect(g.x, g.y, g.w, g.h, hs[k + 1]));
      const steps = [];
      rings.forEach((g, k) => {
        // 段の候補：輪の南・東・西の辺（角は除く）。下の輪の床に下りられて、ほかの段と重ならない所
        const cand = [];
        for (let x = g.x + 1; x < g.x + g.w - 1; x++) cand.push([x, g.y + g.h - 1, 0, 1]);
        for (let y = g.y + 1; y < g.y + g.h - 1; y++) { cand.push([g.x + g.w - 1, y, 1, 0]); cand.push([g.x, y, -1, 0]); }
        const ok = cand.filter(([x, y, dx, dy]) => height[at(x + dx, y + dy)] === hs[k] && deco[at(x + dx, y + dy)] !== DECO.STEPS && deco[at(x, y)] !== DECO.STEPS
          && !steps.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) <= 1));
        const south = ok.filter((c) => c[3] === 1);
        const pool = south.length && rnd() < 0.55 ? south : ok;
        const c = pool[Math.floor(rnd() * pool.length)];
        if (!c) return;
        stairTile(c[0], c[1], hs[k + 1], hs[k], c[2], c[3]);
        steps.push({ x: c[0], y: c[1] });
      });
      const g = rings[rings.length - 1];
      const perch = [];
      for (let x = g.x; x < g.x + g.w; x++) {
        const y = g.y + g.h - 1;
        if (!steps.some((p) => p.x === x && p.y === y)) perch.push({ x, y });
      }
      return { ...q, steps, perch, levels: rings.length, top: hs[rings.length], rings: rings.length, back };
    },
    mezzanine(r) {
      // 中二階：奥の帯（2 行）が 4 段。帯の前に、まっすぐな 4 マスの階段。もう一方の端に、梯子
      const q = place(r, 6, 11, 7, 8);
      if (!q) return null;
      rect(q.x, q.y, q.w, 2, 4);
      const left = rnd() < 0.5;
      const fx = left ? q.x + 1 : q.x + q.w - 2;
      const steps = flight(fx, q.y + 5, 0, -1, 0, 4, 4);
      const lx = left ? q.x + q.w - 2 : q.x + 1;
      const lad = ladder(lx, q.y + 2, 0, -1, 0, 4);
      return { ...q, steps: [...steps, lad], ladders: [lad], perch: frontPerch({ x: q.x, w: q.w }, q.y + 1, [{ x: fx, y: q.y + 1 }, { x: lx, y: q.y + 1 }]), top: 4 };
    },
    bridge(r) {
      // 渡り廊下：両端の塔（2 列・4 段）を、高い通路（まん中の行）でつなぐ。西の塔は階段、東の塔は梯子
      const q = place(r, 8, 12, 5, 6);
      if (!q) return null;
      const my = q.y + Math.floor(q.h / 2);
      rect(q.x, q.y, 2, q.h, 4);
      rect(q.x + q.w - 2, q.y, 2, q.h, 4);
      for (let x = q.x + 2; x < q.x + q.w - 2; x++) setH(x, my, 4);
      const steps = flight(q.x, q.y + q.h - 1, 0, -1, 0, 4, 4);
      const lad = ladder(q.x + q.w - 1, q.y + q.h, 0, -1, 0, 4);   // 東の塔の南（まわりの床）に立てかける
      const perch = [];
      for (let x = q.x + 2; x < q.x + q.w - 2; x++) perch.push({ x, y: my });
      return { ...q, steps: [...steps, lad], ladders: [lad], perch, top: 4 };
    },
    skyBridge(r) {
      // 空中回廊（2026-12-18。石の回廊）：部屋の東西の端に、高さ 6 の塔（3×3）。塔の上どうしを、1 マス幅の高い橋（高さ 6）で結ぶ
      //   （両がわが低いので、ui/span3d.js でアーチの橋に）。塔へは、塔の南の 3 マスの階段（1 マスで 2 段）。橋の上は、狙撃の位置
      //   2026-12-18：狭い部屋（崩れた書庫の 6〜9 マスの部屋）では、塔を 2×3 に（橋は 3 マス以上）
      const q = place(r, terrain === 'library' ? 7 : 10, 15, 6, 7);
      if (!q) return null;
      const top = 6;
      const tw = q.w >= 11 ? 3 : 2;
      if (q.w - tw * 2 < 3) return null;
      rect(q.x, q.y, tw, 3, top);
      rect(q.x + q.w - tw, q.y, tw, 3, top);
      const by = q.y + 1;
      for (let x = q.x + tw; x < q.x + q.w - tw; x++) setH(x, by, top);
      const steps = [...flight(q.x + 1, q.y + 5, 0, -1, 0, top, 3), ...flight(q.x + q.w - 2, q.y + 5, 0, -1, 0, top, 3)];
      const perch = [];
      for (let x = q.x + tw; x < q.x + q.w - tw; x++) perch.push({ x, y: by });
      return { ...q, steps, perch, top, sky: { by, x0: q.x + tw, x1: q.x + q.w - tw - 1 } };
    },
    chasm(r) {
      // 奈落の裂け目（2026-12-10）：部屋のまん中を深い裂け目（-4 段）に。東西を、1 マス幅の橋（高さ 0）が渡る（ui/span3d.js で、アーチの橋に）。
      //   落ちたら、裂け目の底の南西・北東の角の段（1 マスで 2 段 × 2）から上がる。底の見た目は地形ごと（fill：奈落・湯・崩れた本・牢の底）
      const q = place(r, 6, 11, 5, 7);
      if (!q) return null;
      const by = q.y + Math.floor(q.h / 2);
      rect(q.x, q.y, q.w, q.h, -4);
      for (let x = q.x; x < q.x + q.w; x++) setH(x, by, 0);
      const steps = [];
      stairTile(q.x, q.y + q.h - 1, 0, -2, 0, -1); steps.push({ x: q.x, y: q.y + q.h - 1 });
      stairTile(q.x, q.y + q.h - 2, -2, -4, 0, -1); steps.push({ x: q.x, y: q.y + q.h - 2 });
      stairTile(q.x + q.w - 1, q.y, 0, -2, 0, 1); steps.push({ x: q.x + q.w - 1, y: q.y });
      stairTile(q.x + q.w - 1, q.y + 1, -2, -4, 0, 1); steps.push({ x: q.x + q.w - 1, y: q.y + 1 });
      const fill = CHASM_FILL[terrain] ?? CHASM_FILL[stageId] ?? 'abyss';
      return { ...q, steps, perch: [], sunken: true, top: 0, scenery: { kind: 'chasm', fill, by, bx: q.x, bw: q.w } };   // 名所（その階に 1 つ）とは別の、景色の飾り
    },
    imperial(r) {
      // 大階段：南の中央の階段（2 マス・3 列）→ 踊り場（2 段）→ 左右に分かれる階段（2 マス）→ 回廊（4 段。まん中は張り出し）
      const q = place(r, 9, 13, 8, 8);
      if (!q) return null;
      const y0 = q.y;
      rect(q.x, y0, q.w, 4, 4);                 // 回廊（2 行）と張り出し（2 行）
      rect(q.x, y0 + 4, q.w, 2, 2);             // 踊り場
      const steps = [];
      steps.push(...flight(q.x, y0 + 3, 0, -1, 2, 4, 2), ...flight(q.x + 1, y0 + 3, 0, -1, 2, 4, 2));                    // 左の階段
      steps.push(...flight(q.x + q.w - 1, y0 + 3, 0, -1, 2, 4, 2), ...flight(q.x + q.w - 2, y0 + 3, 0, -1, 2, 4, 2));    // 右の階段
      const cw = q.w >= 12 ? 5 : 3;
      const cx0 = q.x + Math.floor((q.w - cw) / 2);
      for (let x = cx0; x < cx0 + cw; x++) steps.push(...flight(x, y0 + 7, 0, -1, 0, 2, 2));   // 中央の階段
      const perch = [];
      for (let x = q.x + 2; x < q.x + q.w - 2; x++) perch.push({ x, y: y0 + 3 });   // 張り出しの手前のふち
      return { ...q, steps, perch, landing: { y: y0 + 4, h: 2 }, top: 4 };
    },
    loft(r) {
      // 梯子のロフト：5 段の高い台。南の壁に立てかけた梯子でしか上れない（飛び降りるのは、どこからでも）
      const q = place(r, 3, 5, 2, 3);
      if (!q) return null;
      rect(q.x, q.y, q.w, q.h, 5);
      const lx = q.x + Math.floor(q.w / 2);
      const lad = ladder(lx, q.y + q.h, 0, -1, 0, 5);
      return { ...q, steps: [lad], ladders: [lad], perch: frontPerch(q, q.y + q.h - 1), top: 5 };
    },
    // ---- 2026-12-04：ステージごとの名所（その階に 1 つ。ほかのステージには出ない。上の飾りは ui/landmarks3d.js） ----
    tower(r) {
      // ダンジョン「螺旋の見張り塔」：3×3 の塔（6 段）。南の辺を東へ上る階段（3 段）→ 南東の踊り場（3 段）→ 東の辺を北へ上る階段（6 段）→ 塔の上。上に、桃色の炎の篝火
      const q = place(r, 4, 4, 4, 4);
      if (!q) return null;
      rect(q.x, q.y, 3, 3, 6);
      const steps = flight(q.x, q.y + 3, 1, 0, 0, 3, 3);
      setH(q.x + 3, q.y + 3, 3);   // 踊り場
      steps.push(...flight(q.x + 3, q.y + 2, 0, -1, 3, 6, 3));
      return { ...q, steps, perch: [{ x: q.x, y: q.y + 2 }, { x: q.x + 1, y: q.y + 2 }, { x: q.x + 2, y: q.y + 2 }], top: 6, landmark: { cx: q.x + 1, cy: q.y + 1 } };
    },
    cliff(r) {
      // 草原「花の崖と滝」：奥の 3 行が 6 段の崖。崖の面にそって、西から東へ上る坂道（1 マス 1 段）。東の崖下に、滝つぼ（-2 段。南の段から上がる）
      const q = place(r, 7, 10, 5, 6);
      if (!q) return null;
      const pr = q.h - 3;   // 崖の行の数（2〜3）
      rect(q.x, q.y, q.w, pr, 6);
      const steps = flight(q.x, q.y + pr, 1, 0, 0, 6, 6);
      const px = q.x + 6;
      const pw = Math.min(3, q.w - 6);
      rect(px, q.y + pr, pw, 2, -2);
      for (let x = px; x < px + pw; x++) { stairTile(x, q.y + pr + 2, 0, -2, 0, -1); steps.push({ x, y: q.y + pr + 2 }); }   // 滝つぼから上がる段
      const perch = [];
      for (let x = q.x; x < q.x + q.w; x++) perch.push({ x, y: q.y + pr - 1 });
      return { ...q, steps, perch, top: 6, landmark: { pond: { x: px, y: q.y + pr, w: pw, h: 2 } } };
    },
    neonDeck(r) {
      // 繁華街「ネオンの櫓」：奥の 2 行が 4 段の見晴らし台。西の端から、北へ 2 段 → 踊り場 → 東へ 2 段の、折れた階段。
      //   東の奥の 2 マスは、さらに高い看板の台（6 段。台の上から 1 マスの段で）。台の上に、大きなハートのネオン看板
      const q = place(r, 6, 9, 5, 5);
      if (!q) return null;
      rect(q.x, q.y, q.w, 2, 4);
      const steps = flight(q.x, q.y + 4, 0, -1, 0, 2, 2);
      setH(q.x, q.y + 2, 2);   // 踊り場
      steps.push(...flight(q.x + 1, q.y + 2, 1, 0, 2, 4, 2));
      const sx = q.x + q.w - 2;
      rect(sx, q.y, 2, 1, 6);
      stairTile(sx, q.y + 1, 6, 4, 0, 1);   // 台の上から、看板の台へ上る段
      const perch = [];
      for (let x = q.x + 3; x < q.x + q.w; x++) if (x !== sx) perch.push({ x, y: q.y + 1 });
      steps.push({ x: sx, y: q.y + 1 });
      return { ...q, steps, perch, top: 6, landmark: { sx, sy: q.y } };
    },
    showStage(r) {
      // 大娼館「見世舞台」：奥の 2 行が 4 段の舞台。まん中から手前へ、2 マス幅の花道（4 段）。花道の先は 2 マスの階段で客席へ。
      //   舞台の奥に緞帳、花道の先にポール（その上で踊る子が、いちばん目立つ）
      const q = place(r, 6, 9, 6, 7);
      if (!q) return null;
      rect(q.x, q.y, q.w, 2, 4);
      const mx = q.x + Math.floor(q.w / 2) - 1;
      rect(mx, q.y + 2, 2, q.h - 4, 4);
      const steps = [...flight(mx, q.y + q.h - 1, 0, -1, 0, 4, 2), ...flight(mx + 1, q.y + q.h - 1, 0, -1, 0, 4, 2)];
      const tipY = q.y + q.h - 3;
      const perch = [{ x: mx, y: tipY }, { x: mx + 1, y: tipY }];
      for (let x = q.x; x < q.x + q.w; x++) if (x < mx || x > mx + 1) perch.push({ x, y: q.y + 1 });
      return { ...q, steps, perch, top: 4, landmark: { mx, tipY } };
    },
    canopy(r) {
      // 屋敷「天蓋の寝台の高座」：天蓋つきの大きな寝台の台。2026-12-09：毎階同じ形に見えないように、ばらばらに
      //   tiered：2 段（または 1 段）の台の上に、もう 1〜2 段／single：台が 1 つだけ（3 段）。幅 5〜7・上る段は、まん中か少し横
      const q = place(r, 5, 7, 5, 5);
      if (!q) return null;
      const kind = pickW([['tiered', 3], ['single', 2]]);
      const low = kind === 'single' ? 0 : pickW([[2, 3], [1, 1]]);
      const top = kind === 'single' ? 3 : low + pickW([[2, 3], [1, 2]]);
      if (low) rect(q.x, q.y, q.w, q.h, low);
      rect(q.x + 1, q.y, q.w - 2, q.h - 2, top);
      const mx = q.x + Math.floor(q.w / 2) + (q.w >= 6 ? ri(-1, 1) : 0);
      const steps = low
        ? [...flight(mx, q.y + q.h - 1, 0, -1, 0, low, 1), ...flight(mx, q.y + q.h - 2, 0, -1, low, top, 1)]
        : flight(mx, q.y + q.h - 1, 0, -1, 0, top, 2);
      const perch = frontPerch({ x: q.x + 1, w: q.w - 2 }, q.y + q.h - 3, steps);
      return { ...q, steps, perch, top, landmark: { bx: q.x + 1, by: q.y, bw: q.w - 2, bh: q.h - 2, h: top, kind } };
    }
  };
  // 2026-12-04：ステージの名所を、まず 1 つ（大きい部屋から）
  const LM = ST.landmark?.[stageId];
  const rooms2 = [...order].sort((a, b) => b.w * b.h - a.w * a.h + (rnd() - 0.5) * 6);
  const lmChance = typeof ST.landmarkChance === 'object' ? ST.landmarkChance?.[stageId] ?? 1 : ST.landmarkChance ?? 1;
  if (LM && BUILD[LM] && rnd() < lmChance) {
    // 部屋に入らなければ、マップの広い所（繁華街の広場・草原の野原）を、ばらばらに探す
    const scan = [];
    const pos = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pos.push([x, y]);
    pos.sort(() => rnd() - 0.5);
    for (const [sw, sh] of [[12, 10], [10, 9], [9, 8], [8, 7], [6, 6]]) for (const [x, y] of pos) if (x + sw <= w && y + sh <= h) scan.push({ x, y, w: sw, h: sh });
    lmMode = true;
    for (const r of [...rooms2, ...scan]) {
      if (r.structure) continue;
      const got = BUILD[LM](r);
      if (!got) continue;
      mark(got.x, got.y, got.w, got.h);
      for (const l of got.ladders ?? []) used[at(l.x, l.y)] = 1;
      const o = { kind: LM, ...got, room: r };
      r.structure = LM;
      out.structures.push(o);
      if (got.perch?.length) out.daises.push(o);
      break;
    }
  }
  lmMode = false;
  // 2026-12-18 ステージ 2：木の上の吊り橋（空中回廊）。2 つの空き地のふちに岩の塔（高さ 6）を立て、そのあいだの森（木のマス）の上を、
  //   1 マス幅の高い吊り橋で結ぶ（ui/span3d.js の rope）。橋の下は木なので、地面の通り道はふさがない（塔と段で、空き地がとぎれないかも確かめる）
  const canopyP = (terrain && ST.canopyBridge?.[terrain]) || 0;
  if ((stageId === 'meadow' || stageId === 'district') && canopyP > 0 && rnd() < canopyP) {   // 2026-12-18 ステージ 3：建物の屋根の上の渡り橋（屋上の塔から塔へ）
    const got = canopyBridge({ w, h, tiles, deco, height, used, start, stairs, rnd, plain, flight, setH });
    if (got) {
      for (const p of got.foot) used[at(p.x, p.y)] = 1;
      const o = { kind: 'skyBridge', ...got, room: null, canopy: true };
      out.structures.push(o);
      out.daises.push(o);
    }
  }
  const nLm = out.structures.length;
  const usedKinds = new Map();
  for (const r of rooms2) {
    if (out.structures.length >= nWant + nLm) break;
    if (r.structure) continue;
    // その部屋に、重みで種類を選ぶ（使った種類は選ばれにくく）。置けなければ、ほかの種類も試す
    const capOf = (k) => ST.maxPerKind?.[k] ?? ST.maxPerKind?.default ?? Infinity;   // 2026-12-09：同じ種類は、1 つの階にここまで
    const kinds = Object.entries(W0).filter(([k, v]) => v > 0 && (usedKinds.get(k) ?? 0) < capOf(k)).map(([k, v]) => [k, v * Math.pow(0.25, usedKinds.get(k) ?? 0) * rnd()]).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    for (const kind of kinds) {
      const got = BUILD[kind]?.(r);
      if (!got) continue;
      mark(got.x, got.y, got.w, got.h);
      for (const l of got.ladders ?? []) used[at(l.x, l.y)] = 1;
      usedKinds.set(kind, (usedKinds.get(kind) ?? 0) + 1);
      const o = { kind, ...got, room: r };
      r.structure = kind;
      out.structures.push(o);
      if (got.perch?.length) out.daises.push(o);   // 狙撃の位置（exploration.setupRelief）
      if (kind === 'ziggurat') out.hills.push(o);
      break;
    }
  }
  if (out.structures.length || out.basement) out.height = height;
  if (onlyStructures) return out;
  // 天井の高い広間（2026-12-02）：大きな部屋のまわりの壁を高く（見た目だけ。ui の壁の高さ ×wallMul）。まん中にシャンデリア
  const tallP = R.tall?.[stageId] ?? 0;
  if (tallP > 0 && rnd() < tallP) {
    const big = rooms.filter((r) => r.w >= (R.tall?.minW ?? 7) && r.h >= (R.tall?.minH ?? 6)).sort((a, b) => b.w * b.h - a.w * a.h);
    const picks = big.slice(0, ri(1, Math.min(2, big.length)));
    if (picks.length) {
      const mask = new Uint8Array(w * h);
      for (const r of picks) {
        for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) {
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          if (tiles[at(x, y)] === TILE.WALL) mask[at(x, y)] = 1;
        }
        out.halls.push({ x: r.x, y: r.y, w: r.w, h: r.h, cx: r.x + Math.floor(r.w / 2), cy: r.y + Math.floor(r.h / 2) });
      }
      out.tallMask = mask;
    }
  }
  // 挟み撃ちの通路：部屋の外の、両脇が壁のまっすぐな床（minLen マス以上）
  const inRoom = (x, y) => rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const wall = (x, y) => x < 0 || y < 0 || x >= w || y >= h || tiles[at(x, y)] === TILE.WALL;
  // 幅 2 の通路も（両脇 2 マス以内に壁）
  const side = (x, y, dx, dy) => wall(x + dx, y + dy) || wall(x + 2 * dx, y + 2 * dy);
  const corridor = (x, y, horiz) => tiles[at(x, y)] === TILE.FLOOR && !inRoom(x, y) && !isStart(x, y) && (horiz ? side(x, y, 0, -1) && side(x, y, 0, 1) : side(x, y, -1, 0) && side(x, y, 1, 0));
  const runs = [];
  const minLen = R.ambushMinLen ?? 7;
  for (const horiz of [true, false]) {
    const A = horiz ? h : w;
    const L = horiz ? w : h;
    for (let a = 1; a < A - 1; a++) {
      let run = [];
      for (let b = 0; b <= L; b++) {
        const x = horiz ? b : a;
        const y = horiz ? a : b;
        if (b < L && corridor(x, y, horiz)) { run.push({ x, y }); continue; }
        if (run.length >= minLen) runs.push({ tiles: run, horiz });
        run = [];
      }
    }
  }
  runs.sort((p, q) => q.tiles.length - p.tiles.length);
  const nAmb = rnd() < (R.ambushChance ?? 0.6) ? ri(1, R.ambushMax ?? 2) : 0;
  for (const run of runs) {
    if (out.ambushes.length >= nAmb) break;
    if (out.ambushes.some((o) => o.tiles.some((t) => run.tiles.some((u) => Math.abs(t.x - u.x) + Math.abs(t.y - u.y) <= 3)))) continue;
    const n = run.tiles.length;
    out.ambushes.push({ tiles: run.tiles, horiz: run.horiz, a: run.tiles[0], b: run.tiles[n - 1], mid: run.tiles.slice(Math.floor(n / 3), Math.ceil((2 * n) / 3)) });
  }
  return out;
}

/**
 * 地下室を掘る（2026-12-02）。部屋のふちのマス e から、向き f へ：階段 L マス（高さ 0, -2, -4 …）→ 地下室（幅 BW・奥行き BD。高さ -depth）
 *   地下室の奥の 2 列：牢の中（いちばん奥）と、鉄格子・仕切りの列。牢は 2 マスずつ（3 列ごとに仕切りの壁）
 * @returns {object|null} { x, y, w, h（地下室の四角）, cx, cy（泉）, steps, cells, depth, tiles（地下室と階段のマス） }
 */
function carveCellar({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM, meta = null, small = false }) {
  const at = (x, y) => y * w + x;
  const L = BM.stairLen ?? 3;
  const depth = BM.depth ?? 6;
  const per = depth / L;   // 1 マスで下りる段の数
  const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const rock = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && !notRock(deco[at(x, y)]) && !used[at(x, y)];
  const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const cand = [...rooms].filter((r) => r.w >= 3 && r.h >= 3 && (small || !r.hall) && !(start && inRect(r, start.x, start.y))).sort(() => rnd() - 0.5);
  // 入口のマスは、始まりから歩いて行けること（閉じた牢の中などから掘らない）
  const reach = new Uint8Array(w * h);
  if (start) {
    const q = [[start.x, start.y]];
    reach[at(start.x, start.y)] = 1;
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || reach[at(nx, ny)] || tiles[at(nx, ny)] === TILE.WALL) continue;
        reach[at(nx, ny)] = 1;
        q.push([nx, ny]);
      }
    }
  }
  for (const BW of small ? [8, 5, 4] : [8, 5]) {
    const BD = BW === 8 ? 6 : BW === 5 ? 5 : 4;   // 4：狭い地下室（牢 1 列・格子・通り道 2 行）
    const mid = Math.floor(BW / 2);
    for (const r of cand) {
      // 部屋のふちのまん中のマス（必ず出る階は、ふちのほかのマスからも）
      const spots = [];
      for (const [fx, fy] of [...DIRS].sort(() => rnd() - 0.5)) {
        const len = fx ? r.h : r.w;
        const offs = small ? [0, ...Array.from({ length: len - 1 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2))] : [0];
        for (const o of offs) {
          const ex = fx ? (fx > 0 ? r.x + r.w - 1 : r.x) : r.x + Math.floor(r.w / 2) + o;
          const ey = fy ? (fy > 0 ? r.y + r.h - 1 : r.y) : r.y + Math.floor(r.h / 2) + o;
          if (inRect(r, ex, ey)) spots.push([fx, fy, ex, ey]);
        }
      }
      for (const [fx, fy, ex, ey] of spots) {
        const rx = -fy;   // 右の向き
        const ry = fx;
        if (tiles[at(ex, ey)] !== TILE.FLOOR || height[at(ex, ey)] !== 0 || (stairs && stairs.x === ex && stairs.y === ey) || (start && !reach[at(ex, ey)])) continue;   // 2026-12-18：入口は高さ 0 の床だけ（段の上は高さ 0。高い床からだと上がれない）
        const G = (u, v) => ({ x: ex + fx * (L + 1 + v) + rx * (u - mid), y: ey + fy * (L + 1 + v) + ry * (u - mid) });   // 地下室の中（u：横・v：奥へ）
        const P = (k) => ({ x: ex + fx * (k + 1), y: ey + fy * (k + 1) });   // 階段の k マス目
        // 階段の両脇と、地下室＋まわり 1 マスが、ぜんぶ岩
        let ok = true;
        for (let k = 0; k < L && ok; k++) {
          const p = P(k);
          if (!rock(p.x, p.y) || !rock(p.x + rx, p.y + ry) || !rock(p.x - rx, p.y - ry)) ok = false;
        }
        for (let v = -1; v <= BD && ok; v++) for (let u = -1; u <= BW && ok; u++) {
          const q = G(u, v);
          if (v === -1 && u === mid) continue;   // 階段の出口
          if (!rock(q.x, q.y)) ok = false;
        }
        if (!ok) continue;
        // 掘る
        const steps = [];
        for (let k = 0; k < L; k++) {
          const p = P(k);
          tiles[at(p.x, p.y)] = TILE.FLOOR;
          deco[at(p.x, p.y)] = DECO.STEPS;
          height[at(p.x, p.y)] = -Math.round(per * k);
          meta?.set(at(p.x, p.y), { top: -Math.round(per * k), bot: -Math.round(per * (k + 1)), dx: fx, dy: fy });   // 2026-12-03：段の向き（地下室へ下りる）
          steps.push(p);
        }
        const cells = [];
        const cellar = [];
        for (let v = 0; v < BD; v++) for (let u = 0; u < BW; u++) {
          const q = G(u, v);
          const k = at(q.x, q.y);
          const part = u % 3 === 2 || (u % 3 === 0 && u === BW - 1);   // 仕切りの列。端に 1 列だけ余るときも、石の壁（2026-12-19：幅 4 の地下室で、牢にならない床が 1 マス、格子の奥に残って、どこからも行けなかった）
          if (v === BD - 1) {   // 牢の中（いちばん奥）。仕切りの列は壁
            if (part) continue;
            tiles[k] = TILE.FLOOR;
          } else if (v === BD - 2) {   // 鉄格子の列（仕切りの列は、石の壁）
            tiles[k] = TILE.WALL;
            deco[k] = part ? DECO.NONE : DECO.BARS;
            height[k] = -depth;   // 格子・仕切りも、地下の高さに立つ（描くとき）
            continue;
          } else tiles[k] = TILE.FLOOR;
          deco[k] = DECO.NONE;
          height[k] = -depth;
          cellar.push(q);
        }
        for (let u = 0; u + 1 < BW; u += 3) {
          const inside = [G(u, BD - 1), G(u + 1, BD - 1)];
          const bars = [G(u, BD - 2), G(u + 1, BD - 2)];
          const xs = inside.map((q) => q.x);
          const ys = inside.map((q) => q.y);
          cells.push({ x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1, open: false, bars, inside, cellar: true });
        }
        for (let v = -1; v <= BD; v++) for (let u = -1; u <= BW; u++) { const q = G(u, v); used[at(q.x, q.y)] = 1; }
        for (const p of steps) { used[at(p.x, p.y)] = 1; used[at(p.x + rx, p.y + ry)] = 1; used[at(p.x - rx, p.y - ry)] = 1; }
        const c = G(mid, Math.max(1, Math.floor((BD - 2) / 2)));
        const xs = cellar.map((q) => q.x);
        const ys = cellar.map((q) => q.y);
        return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1, cx: c.x, cy: c.y, steps, cells, depth, tiles: [...steps, ...cellar], dir: [fx, fy] };
      }
    }
  }
  return null;
}

/**
 * 木の上の吊り橋（2026-12-18。ステージ 2）：同じ行の、木のマスの続き（3〜12 マス）の両はしに空き地があれば、
 *   その空き地のふちに岩の塔（tw × 3・高さ 6）を立て、木の上を 1 マス幅の橋（高さ 6）で結ぶ。塔へは、塔の南の 3 マスの階段。
 *   塔と階段で、地面の通り道がとぎれないこと（始まりから歩ける高さ 0 の床が、ほかに減らない）を確かめる
 */
function canopyBridge({ w, h, tiles, deco, height, used, start, stairs, rnd, plain, flight, setH }) {
  const at = (x, y) => y * w + x;
  const top = 6;
  const tree = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && deco[at(x, y)] === 0 && !used[at(x, y)];
  // 地面（高さ 0 の床）の、始まりから歩けるマス。block：ふさぐマス
  const groundReach = (block) => {
    const seen = new Uint8Array(w * h);
    if (!start) return seen;
    const q = [at(start.x, start.y)];
    seen[q[0]] = 1;
    while (q.length) {
      const k = q.pop();
      const x = k % w, y = (k - x) / w;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = at(nx, ny);
        if (seen[j] || block?.has(j) || tiles[j] === TILE.WALL || height[j] !== 0) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    return seen;
  };
  const base = groundReach(null);
  const cand = [];
  for (let by = 2; by < h - 6; by++) {
    let a = -1;
    for (let x = 1; x < w; x++) {
      if (x < w - 1 && tree(x, by)) { if (a < 0) a = x; continue; }
      if (a >= 0) { const b = x - 1; if (b - a + 1 >= 3 && b - a + 1 <= 12) cand.push([a, b, by]); }
      a = -1;
    }
  }
  shuffle(cand, rnd);
  for (const [a, b, by] of cand.slice(0, 400)) {
    for (const tw of [3, 2]) {
      const foot = [];
      const towers = [];
      for (let dy = -1; dy <= 1; dy++) for (let k = 1; k <= tw; k++) towers.push({ x: a - k, y: by + dy }, { x: b + k, y: by + dy });
      const stA = [0, 1, 2].map((k) => ({ x: a - 2, y: by + 2 + k })), stB = [0, 1, 2].map((k) => ({ x: b + 2, y: by + 2 + k }));
      foot.push(...towers, ...stA, ...stB);
      if (!foot.every((p) => plain(p.x, p.y))) continue;
      const doorA = { x: a - 2, y: by + 5 }, doorB = { x: b + 2, y: by + 5 };   // 階段の下の床
      if (![doorA, doorB].every((p) => p.y < h - 1 && tiles[at(p.x, p.y)] === TILE.FLOOR && height[at(p.x, p.y)] === 0 && !used[at(p.x, p.y)] && base[at(p.x, p.y)])) continue;
      if (stairs && foot.some((p) => p.x === stairs.x && p.y === stairs.y)) continue;
      const block = new Set(foot.map((p) => at(p.x, p.y)));
      const after = groundReach(block);
      let ok = true;
      for (let k = 0; k < w * h && ok; k++) if (base[k] && !block.has(k) && !after[k]) ok = false;
      if (!ok) continue;
      // 建てる
      for (const p of towers) setH(p.x, p.y, top);
      const perch = [];
      for (let x = a; x <= b; x++) { const k = at(x, by); tiles[k] = TILE.FLOOR; deco[k] = 0; height[k] = top; perch.push({ x, y: by }); }
      const steps = [...flight(a - 2, by + 4, 0, -1, 0, top, 3), ...flight(b + 2, by + 4, 0, -1, 0, top, 3)];
      const x0 = a - tw, x1 = b + tw;
      return { x: x0, y: by - 1, w: x1 - x0 + 1, h: 6, steps, perch, top, sky: { by, x0: a, x1: b }, foot: [...foot, ...perch, doorA, doorB] };
    }
  }
  return null;
}

// ---------------- 2026-12-18：マップごとの地下（大中小） ----------------
/** 掘ってはいけない「壁」（2026-12-18 ステージ 2：草原の川・生け垣・川の橋。木の壁は掘れる） */
const NOT_ROCK = new Set([10, 11, 12]);   // DECO.WATER・BRIDGE・HEDGE（generate.js と互いに読みこむので、数で）
// 2026-12-18 ステージ 3：街の置き物（屋台・噴水・ソファ・カウンター・テーブル・樽・がれき・小屋の壁・格子）の下も掘らない。使うときに作る
let KEEP_DECO = null;
let STRICT_ROCK = false;   // 屋敷（2026-12-18）：飾りのある壁（棚・肖像画・大釜 など）は、どれも掘らない
const notRock = (d) => {
  if (STRICT_ROCK && d) return true;
  KEEP_DECO ??= new Set([DECO.STALL, DECO.FOUNTAIN, DECO.SOFA, DECO.COUNTER, DECO.TTABLE, DECO.CTABLE, DECO.BARREL, DECO.RUBBLE, DECO.JUNK, DECO.SHACK_WALL, DECO.BARS].filter((v) => v != null));
  return NOT_ROCK.has(d) || KEEP_DECO.has(d);
};
/** 始まりから歩いて行けるマス */
function reachFrom(w, h, tiles, start) {
  const reach = new Uint8Array(w * h);
  if (!start) return reach.fill(1);
  const q = [[start.x, start.y]];
  reach[start.y * w + start.x] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || reach[ny * w + nx] || tiles[ny * w + nx] === TILE.WALL) continue;
      reach[ny * w + nx] = 1;
      q.push([nx, ny]);
    }
  }
  return reach;
}
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** 四角い範囲（マスの点の列）→ { x, y, w, h } */
function boxOf(pts) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}

/**
 * 地下の種類（マップごとに、どの大きさにどれを使うかは B.relief.underground）。
 *   shape 'cellar'：地下室（carveCellar）／'chamber'：部屋（入口 1 つ。grid の図のとおり）／'tunnel'：長いトンネル（入口 2 つ。row(u, v) で中身）
 *   grid の記号（v＝行：入口の階段から奥へ・u＝列）：. 床／F 捧げの泉の床／# 岩の柱／~ 水（通れない・見通しは通す）／S 本棚／| 鉄格子／c 牢の中の床／B 樽
 *   入口の階段は、1 行目のまん中の列（u = 幅の半分）に下りる
 */
// 水（~）は、かならず四角に（水面の映りこみは、水の四角ぜんたいに描く）
const UG_KINDS = {
  cellar: { shape: 'cellar' },
  // 石の回廊（中）：地下貯水槽。柱が 4 本と、まん中の水槽
  cistern: { shape: 'chamber', grids: [
    ['.........', '.#..F..#.', '...~~~...', '...~~~...', '...~~~...', '.#.....#.', '.........'],
    ['.......', '.#.F.#.', '..~~~..', '..~~~..', '.#...#.', '.......']
  ], note: 'この階には地下貯水槽がある……細い階段の下から、水のしたたる音と、捧げの泉の水音が聞こえる' },
  // 牢獄の区画（中）：地下の独房。まん中の通路の両がわに、鉄格子の牢（2 マスずつ）
  cellblock: { shape: 'chamber', grids: [
    ['##...##', 'c|...|c', 'c|...|c', '##.F.##', 'c|...|c', 'c|...|c', '##...##'],
    ['##...##', 'c|...|c', 'c|.F.|c', '##...##']
  ], note: 'この階には地下の独房がある……細い階段の下から、鎖の音と、捧げの泉の水音が聞こえる' },
  // 霧の浴場（小・中）：地下の湯だまり・源泉の洞窟。岩の角と、湯の溜まり
  grotto: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '..~~~..', '#.~~~.#', '#.....#'],
    ['#...#', '..F..', '.~~~.', '.~~~.', '.....']
  ], note: 'この階には地下の湯だまりがある……細い階段の下から、湯のしたたる音と、甘い湯気が上ってくる' },
  spring: { shape: 'chamber', grids: [
    ['#.......#', '....F....', '.#~~~~~..', '..~~~~~#.', '..~~~~~..', '.......#.', '##.....##'],
    ['#.....#', '...F...', '.~~~~~.', '.~~~~~#', '......#']
  ], note: 'この階には源泉の洞窟がある……細い階段の下から、湯の湧く音と、甘い湯気が上ってくる' },
  // 崩れた書庫（小・中）：地下書庫・封印書庫。本棚に囲まれた部屋
  archive: { shape: 'chamber', grids: [
    ['S.....S', 'S..F..S', 'S.....S', 'SSSSSSS'],
    ['S...S', 'S.F.S', 'S...S', 'SSSSS']
  ], note: 'この階には地下書庫がある……細い階段の下から、古い紙の匂いと、捧げの泉の水音' },
  sealed: { shape: 'chamber', grids: [
    ['.........', '.SSS.SSS.', '.........', '....F....', '.........', '.SSS.SSS.', '.........'],
    ['.......', '.SS.SS.', '...F...', '.SS.SS.', '.......']
  ], note: 'この階には封印書庫がある……細い階段の下で、本が囁いている' },
  // 大（入口 2 つ）：v 0〜BD-1 の行。cross：橋・通り抜けの列（u = 3, 8, 13 …）
  waterway: { shape: 'tunnel', BD: 4, flow: true, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には地下水路がある……どこかの細い階段の下から、流れる水の音が聞こえる（入口は 2 つ）' },
  sewer: { shape: 'tunnel', BD: 3, flow: true, every: 4, row: (v, cross) => (v === 1 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には地下の排水路がある……どこかの格子の下から、よどんだ水の流れる音が聞こえる（入口は 2 つ）' },
  hotRiver: { shape: 'tunnel', BD: 4, flow: true, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には地下の湯の川がある……どこかの細い階段の下から、湯の流れる音が聞こえる（入口は 2 つ）' },
  stacks: { shape: 'tunnel', BD: 4, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'floor' : 'shelf') : 'floor'),
    note: 'この階には地下の書架の回廊がある……どこかの細い階段の下に、本の並ぶ長い回廊（入口は 2 つ）' },
  // ---- ステージ 2（甘い香りの草原。2026-12-18）：木の根の下の、土と岩のほら穴。壁は土の壁（ui/meadowCave.js） ----
  // 草原（小・中・大）：土のほら穴／洞窟の泉／地下の小川（木の橋）
  burrow: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '.......', '#..#..#'],
    ['#...#', '..F..', '.....', '#...#']
  ], note: 'この階には土のほら穴がある……草むらの下の細い段から、甘い土の匂いと、捧げの泉の水音' },
  caveSpring: { shape: 'chamber', grids: [
    ['#.......#', '....F....', '..~~~~...', '..~~~~.#.', '..~~~~...', '##.....##'],
    ['#.....#', '...F...', '.~~~~..', '.~~~~..', '#.....#']
  ], note: 'この階には洞窟の泉がある……草むらの下の細い段から、湧き水のしたたる音が聞こえる' },
  creek: { shape: 'tunnel', BD: 4, flow: true, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には地下の小川がある……どこかの草むらの下から、さらさら流れる水の音（入口は 2 つ）' },
  // 森（小・中・大）：根のうろ／根の洞窟と湧き水／根のトンネル（太い根の柱の列で、2 本の道に分かれる）
  rootHollow: { shape: 'chamber', grids: [
    ['#.....#', '.#.F.#.', '.......', '#.#.#.#', '.......'],
    ['#...#', '..F..', '.#.#.', '.....']
  ], note: 'この階には根のうろがある……大きな木の根もとの段から、湿った土と、捧げの泉の水音' },
  rootCave: { shape: 'chamber', grids: [
    ['##.....##', '#...F...#', '..#...#..', '..~~~~...', '.#~~~~.#.', '.........', '#.#...#.#'],
    ['#.....#', '...F...', '.#~~~#.', '..~~~..', '#.....#']
  ], note: 'この階には根の洞窟がある……大きな木の根もとの段から、根を伝う湧き水の音が聞こえる' },
  rootTunnel: { shape: 'tunnel', BD: 4, every: 4, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'floor' : 'root') : 'floor'),
    note: 'この階には根のトンネルがある……どこかの木の根もとの段の下で、太い根が道を分けている（入口は 2 つ）' },
  // 川辺（小・中・大）：川辺のほら穴／湧き水の洞窟／地下の川（幅の広い流れと、木の橋）
  riverCave: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '..~~~..', '#.....#'],
    ['#...#', '..F..', '.~~~.', '.....']
  ], note: 'この階には川辺のほら穴がある……土手の下の細い段から、水のしたたる音が聞こえる' },
  springCave: { shape: 'chamber', grids: [
    ['#.......#', '....F....', '.~~~~~~~.', '.~~~~~~~.', '.........', '#.#...#.#'],
    ['#.....#', '...F...', '.~~~~~.', '.~~~~~.', '.......']
  ], note: 'この階には湧き水の洞窟がある……土手の下の細い段から、こんこんと湧く水の音' },
  undercurrent: { shape: 'tunnel', BD: 5, flow: true, row: (v, cross) => (v >= 1 && v <= 3 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には地下の川がある……どこかの土手の下から、ごうごうと流れる水の音（入口は 2 つ）' },
  // お花畑（小だけ）：球根の地下室（乾いた土の部屋。水は無い）
  bulbCellar: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '.#...#.', '#.....#'],
    ['#...#', '..F..', '#...#']
  ], note: 'この階には球根の地下室がある……花の下の細い段から、甘い球根の匂いと、捧げの泉の水音' }
};
// ---- ステージ 3（淫魔の繁華街。2026-12-18）：街の下の、石とれんがの地下。壁は切り石（ui/dungeonView.js の街の地下） ----
// 噴水の広場（小・中・大）：噴水の水槽室／地下のポンプ室（柱と水槽）／地下の水道（入口 2 つ。石橋）
Object.assign(UG_KINDS, {
  fountainVault: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '..~~~..', '#.....#'],
    ['#...#', '..F..', '.~~~.', '.....']
  ], note: 'この階には噴水の水槽室がある……広場のすみの細い階段の下から、噴水の水音が聞こえる' },
  pumpHall: { shape: 'chamber', grids: [
    ['.........', '.#..F..#.', '..~~~~~..', '..~~~~~..', '.#.....#.', '.........'],
    ['.......', '.#.F.#.', '..~~~..', '.#...#.', '.......']
  ], note: 'この階には地下のポンプ室がある……細い階段の下から、水を汲む音と、捧げの泉の水音' },
  aqueduct: { shape: 'tunnel', BD: 4, flow: true, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には地下の水道がある……どこかの細い階段の下から、流れる水の音が聞こえる（入口は 2 つ）' },
  // 地下のクラブ（小・中・大）：VIP の隠し部屋（柱）／檻の舞台（通路の両がわに檻）／地下の抜け道（柱の列で 2 本の道に）
  vipRoom: { shape: 'chamber', grids: [
    ['#.......#', '....F....', '.#.....#.', '.........', '##.#.#.##'],
    ['#.....#', '...F...', '.#...#.', '.......']
  ], note: 'この階には VIP の隠し部屋がある……細い階段の下から、甘い香水と、低い音楽が漏れてくる' },
  cageStage: { shape: 'chamber', grids: [
    ['##...##', 'c|...|c', 'c|.F.|c', '##...##', 'c|...|c', '##...##'],
    ['##...##', 'c|.F.|c', '##...##']
  ], note: 'この階には檻の舞台がある……細い階段の下から、鎖の音と、くすくす笑う声' },
  backTunnel: { shape: 'tunnel', BD: 3, every: 3, row: (v, cross) => (v === 1 ? (cross ? 'floor' : 'root') : 'floor'),
    note: 'この階には地下の抜け道がある……どこかの細い階段の下で、柱の列が道を分けている（入口は 2 つ）' },
  // 雨の裏通り（小・中・大）：雨水ます／雨水の貯留槽（柱と、広い水）／雨水の地下水路（鉄の格子橋）
  drainPit: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '..~~~..', '#.....#'],
    ['#...#', '..F..', '.~~~.', '.....']
  ], note: 'この階には雨水ますがある……路地の格子の下から、雨水のしたたる音が聞こえる' },
  stormTank: { shape: 'chamber', grids: [
    ['.#.....#.', '....F....', '.~~~~~~~.', '.~~~~~~~.', '.#.....#.', '.........'],
    ['.#...#.', '...F...', '.~~~~~.', '.~~~~~.', '.......'],
    ['#...#', '..F..', '.~~~.', '.~~~.', '.....']   // 細い街区にも入る
  ], note: 'この階には雨水の貯留槽がある……細い階段の下から、たまった雨水の、ぴちょん、という音' },
  stormDrain: { shape: 'tunnel', BD: 4, flow: true, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には雨水の地下水路がある……どこかの格子の下から、ごうごうと流れる雨水の音（入口は 2 つ）' },
  // 酒場（小・中）：酒蔵（壁ぞいに樽）／樽の貯蔵庫（樽の島）。大は無し
  wineCellar: { shape: 'chamber', grids: [
    ['B.....B', 'B..F..B', 'B.....B', 'BBB.BBB'],
    ['B...B', 'B.F.B', 'B...B']
  ], note: 'この階には酒蔵がある……細い階段の下から、甘いお酒の匂いと、捧げの泉の水音' },
  aleVault: { shape: 'chamber', grids: [
    ['.........', '.BB.F.BB.', '.........', '.BB...BB.', '.........'],
    ['.......', '.B.F.B.', '.......', '.B...B.']
  ], note: 'この階には樽の貯蔵庫がある……細い階段の下に、樽がずらりと並んでいる' },
  // スラム街（小・中）：隠れ家／下水のたまり（いまは使っていない：スラムには掘れる岩が無い。B.relief.underground.slum）
  hideout: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '.#...#.'],
    ['#...#', '..F..', '.....']
  ], note: 'この階には隠れ家がある……小屋のすき間の細い段から、ひそひそ声と、捧げの泉の水音' },
  sewerPool: { shape: 'chamber', grids: [
    ['#.......#', '....F....', '.~~~~~...', '.~~~~~.#.', '.........'],
    ['#.....#', '...F...', '.~~~~..', '.......']
  ], note: 'この階には下水のたまりがある……路地の格子の下から、よどんだ水の音が聞こえる' }
});
// ---- ステージ 4（夢見の屋敷。2026-12-18）：お屋敷の地下。部屋の種類の階ごと（B.relief.underground.mansion） ----
Object.assign(UG_KINDS, {
  // 大浴場（小・中・大）：湯沸かしの釜場（湯桶）／源泉の湯殿／地下の湯の樋（朱塗りの橋）
  boilerRoom: { shape: 'chamber', grids: [
    ['B.....B', '...F...', '..~~~..', 'B.....B'],
    ['B...B', '..F..', '.~~~.', '.....']
  ], note: 'この階には湯沸かしの釜場がある……細い階段の下から、湯の沸く音と、甘い湯気が上ってくる' },
  sourceSpring: { shape: 'chamber', grids: [
    ['#.......#', '....F....', '.~~~~~~..', '.~~~~~~#.', '.........', '##.....##'],
    ['#.....#', '...F...', '.~~~~~.', '.~~~~~.', '#.....#']
  ], note: 'この階には源泉の湯殿がある……細い階段の下から、湯の湧く音と、甘い湯気' },
  hotConduit: { shape: 'tunnel', BD: 4, flow: true, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には地下の湯の樋がある……どこかの細い階段の下から、湯の流れる音（入口は 2 つ）' },
  // 狐の社（小・中・大）：狐の巣穴／地下の祠（柱の列）／稲荷の地下参道（柱の列で 2 本の道）
  foxDen: { shape: 'chamber', grids: [
    ['#.....#', '.#.F.#.', '.......', '#.#.#.#'],
    ['#...#', '..F..', '#...#']
  ], note: 'この階には狐の巣穴がある……石段の下から、くすくす笑う声と、捧げの泉の水音' },
  underShrine: { shape: 'chamber', grids: [
    ['.........', '.#..F..#.', '.........', '.#.....#.', '.........', '.#.....#.'],
    ['.......', '.#.F.#.', '.......', '.#...#.']
  ], note: 'この階には地下の祠がある……石段の下で、狐火がゆれている' },
  foxPassage: { shape: 'tunnel', BD: 3, every: 3, row: (v, cross) => (v === 1 ? (cross ? 'floor' : 'root') : 'floor'),
    note: 'この階には稲荷の地下参道がある……どこかの石段の下で、朱い柱の列が奥へ続いている（入口は 2 つ）' },
  // 魔女の研究室（小・中）：薬の貯蔵庫（樽）／地下の錬金室（薬の水槽）。大は無し
  potionStore: { shape: 'chamber', grids: [
    ['B.....B', 'B..F..B', 'B.....B', 'BB...BB'],
    ['B...B', 'B.F.B', 'B...B']
  ], note: 'この階には薬の貯蔵庫がある……細い階段の下から、甘い薬の匂い' },
  alchemyVault: { shape: 'chamber', grids: [
    ['.........', '.#..F..#.', '...~~~...', '...~~~...', '.#.....#.', '.........'],
    ['.......', '.#.F.#.', '..~~~..', '.......']
  ], note: 'この階には地下の錬金室がある……細い階段の下で、薬の水槽がぼうっと光っている' },
  // 庭園（小・中・大）：庭のグロット（洞窟の泉）／地下の貯水槽／地下の用水路（石橋）
  grottoFolly: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '..~~~..', '#.....#'],
    ['#...#', '..F..', '.~~~.', '.....']
  ], note: 'この階には庭のグロットがある……生け垣の陰の段から、湧き水のしたたる音' },
  gardenCistern: { shape: 'chamber', grids: [
    ['.........', '.#..F..#.', '...~~~...', '...~~~...', '.#.....#.', '.........'],
    ['.......', '.#.F.#.', '..~~~..', '.#...#.', '.......']
  ], note: 'この階には庭の地下の貯水槽がある……細い階段の下から、水のしたたる音' },
  gardenCanal: { shape: 'tunnel', BD: 4, flow: true, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には地下の用水路がある……どこかの細い階段の下から、流れる水の音（入口は 2 つ）' },
  // 礼拝堂（小・中・大）：納骨堂（石の棺）／地下墓所／カタコンベ（柱の列）
  crypt: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '.#.#.#.', '.......', '#.#.#.#'],
    ['#...#', '..F..', '.#.#.', '.....']
  ], note: 'この階には納骨堂がある……祭壇の陰の段から、冷たい空気と、捧げの泉の水音' },
  ossuary: { shape: 'chamber', grids: [
    ['.........', '.#.#F#.#.', '.........', '.#.#.#.#.', '.........'],
    ['.......', '.#.F.#.', '.......', '.#.#.#.']
  ], note: 'この階には地下墓所がある……細い階段の下で、ろうそくが一本だけ燃えている' },
  catacomb: { shape: 'tunnel', BD: 3, every: 3, row: (v, cross) => (v === 1 ? (cross ? 'floor' : 'root') : 'floor'),
    note: 'この階にはカタコンベがある……どこかの細い階段の下に、柱の並ぶ長い墓所（入口は 2 つ）' },
  // 厨房（小・中・大）：食料庫（樽）／酒蔵は wineCellar／井戸の地下水路
  pantry: { shape: 'chamber', grids: [
    ['B.....B', '...F...', '.B...B.', 'B.....B'],
    ['B...B', '..F..', 'B...B']
  ], note: 'この階には食料庫がある……細い階段の下から、甘いお菓子とお酒の匂い' },
  wellStream: { shape: 'tunnel', BD: 3, flow: true, every: 4, row: (v, cross) => (v === 1 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には井戸の地下水路がある……どこかの細い階段の下から、冷たい水の流れる音（入口は 2 つ）' },
  // 洗濯場（小・中・大）：地下の洗い場／浸け置きの水槽／排水路（鉄の格子橋）
  washPit: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '..~~~..', '#.....#'],
    ['#...#', '..F..', '.~~~.', '.....']
  ], note: 'この階には地下の洗い場がある……細い階段の下から、石けんの匂いと水の音' },
  soakTank: { shape: 'chamber', grids: [
    ['.#.....#.', '....F....', '.~~~~~~~.', '.~~~~~~~.', '.........'],
    ['#...#', '..F..', '.~~~.', '.~~~.', '.....']
  ], note: 'この階には浸け置きの水槽がある……細い階段の下で、シーツが泡の中に沈んでいる' },
  laundryDrain: { shape: 'tunnel', BD: 3, flow: true, every: 4, row: (v, cross) => (v === 1 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には洗濯場の排水路がある……どこかの格子の下から、泡まじりの水の音（入口は 2 つ）' },
  // 肖像画の回廊（大だけ）：隠し通路（柱の列）
  secretPassage: { shape: 'tunnel', BD: 3, every: 3, row: (v, cross) => (v === 1 ? (cross ? 'floor' : 'root') : 'floor'),
    note: 'この階には隠し通路がある……どこかの額縁の裏の段から、長い通路が続いている（入口は 2 つ）' },
  // 時計塔（小だけ）：歯車の地下（柱）
  gearPit: { shape: 'chamber', grids: [
    ['#.....#', '.#.F.#.', '.......', '#.#.#.#'],
    ['#...#', '..F..', '.#.#.']
  ], note: 'この階には歯車の地下がある……細い階段の下から、かちこち、と大きな歯車の音' }
});
// ---- ステージ 5（淫魔城。2026-12-18）：地面の上にあるマップ（城門前・使用人の区画）だけ。上の階層には地下が無い ----
Object.assign(UG_KINDS, {
  // 城門前（小・中・大）：堀の水門室／城外の地下牢（通路の両がわに牢）／城の下の地下水路（堀から城の下へ。入口 2 つ）
  moatGate: { shape: 'chamber', grids: [
    ['#.....#', '...F...', '..~~~..', '..~~~..', '#.....#'],
    ['#....#', '..F...', '.~~~..', '......']
  ], note: 'この階には堀の水門室がある……生け垣の陰の段から、堀の水の音が聞こえる' },
  outerCells: { shape: 'chamber', grids: [
    ['##...##', 'c|...|c', 'c|.F.|c', '##...##', 'c|...|c', '##...##'],
    ['##...##', 'c|.F.|c', '##...##']
  ], note: 'この階には城外の地下牢がある……生け垣の陰の段から、鎖の音と、甘い笑い声' },
  moatTunnel: { shape: 'tunnel', BD: 4, flow: true, row: (v, cross) => (v === 1 || v === 2 ? (cross ? 'bridge' : 'water') : 'floor'),
    note: 'この階には城の下の地下水路がある……どこかの段の下から、堀へ流れる水の音（入口は 2 つ）' },
  // 使用人の区画（小・中）：使用人の食料庫（樽）／城の地下の洗い場（水槽と柱）。大は城の下水道（sewer）
  servantsStore: { shape: 'chamber', grids: [
    ['B.....B', '...F...', '.B...B.', 'B.....B'],
    ['B...B', '..F..', 'B...B']
  ], note: 'この階には使用人の食料庫がある……細い階段の下から、甘いお菓子とお酒の匂い' },
  castleWash: { shape: 'chamber', grids: [
    ['.#.....#.', '....F....', '..~~~~~..', '..~~~~~..', '.........'],   // 水槽のまわりは空ける（柱は手前だけ。奥の床へ回れる）
    ['#....#', '..F...', '.~~~..', '.~~~..', '......']
  ], note: 'この階には城の地下の洗い場がある……細い階段の下から、泡まじりの水の音' }
});
export const UNDERGROUND_KINDS = Object.keys(UG_KINDS);

/**
 * 地下を掘る：UG = { none, small, medium, large（出る割合）, kinds: { small, medium, large }（UG_KINDS の名前） }。
 *   大きいのが入らなければ、ひとつ小さいものを試す。force：必ず出る階（パンストのお姉さんの牢）は、牢のある地下室
 */
function carveUnderground(args) {
  const { rnd, UG, force } = args;
  // 2026-12-18：forceCellar（屋敷）：パンストのお姉さんの階でも、この割合でだけ牢の地下室。ほかは、その階らしい地下（引けなければ牢の地下室）
  const forced = () => { const got = carveCellar({ ...args, small: true }); return got && { kind: 'cellar', size: 'small', shape: 'cellar', ...got }; };
  if (force && rnd() < (UG.forceCellar ?? 1)) return forced();
  let size = 'small';
  const list = ['none', 'small', 'medium', 'large'].map((k) => [k, UG[k] ?? 0]);
  let t = rnd() * list.reduce((a, [, v]) => a + v, 0);
  for (const [k, v] of list) { t -= v; if (t <= 0) { size = k; break; } }
  if (size === 'none') return force ? forced() : null;
  const order = size === 'large' ? ['large', 'medium', 'small'] : size === 'medium' ? ['medium', 'small'] : ['small'];
  for (const sz of order) {
    const kind = UG.kinds?.[sz];
    const K = UG_KINDS[kind];
    if (!K) continue;
    const got = K.shape === 'tunnel' ? carveTunnel(args, K) : K.shape === 'chamber' ? carveChamber(args, K) : carveCellar({ ...args, small: false });
    if (got) return { kind, size: sz, shape: K.shape, flow: Boolean(K.flow), ...got };
  }
  return force ? forced() : null;
}

/** 下り階段 1 本（L マス）：tiles の点の列を、上（高さ 0）から下へ。dir：下りる向き */
function stairRun(pts, dir, { tiles, deco, height, meta, w }, per) {
  pts.forEach((p, k) => {
    const i = p.y * w + p.x;
    tiles[i] = TILE.FLOOR;
    deco[i] = DECO.STEPS;
    height[i] = -Math.round(per * k);
    meta?.set(i, { top: -Math.round(per * k), bot: -Math.round(per * (k + 1)), dx: dir[0], dy: dir[1] });
  });
}
/** 1 マスを、記号どおりに掘る（高さは地下の床） */
function carveTile(k, sym, { tiles, deco, height }, depth) {
  height[k] = -depth;
  if (sym === '#' || sym === 'root') { tiles[k] = TILE.WALL; deco[k] = DECO.NONE; return; }   // root：根のトンネルの、太い根の柱（2026-12-18）
  if (sym === '~' || sym === 'water') { tiles[k] = TILE.WALL; deco[k] = DECO.WATER; return; }
  if (sym === 'S' || sym === 'shelf') { tiles[k] = TILE.WALL; deco[k] = DECO.SHELF; return; }
  if (sym === '|') { tiles[k] = TILE.WALL; deco[k] = DECO.BARS; return; }
  if (sym === 'B' || sym === 'barrel') { tiles[k] = TILE.WALL; deco[k] = DECO.BARREL; return; }   // 酒蔵の樽（2026-12-18 ステージ 3）
  tiles[k] = TILE.FLOOR;
  deco[k] = sym === 'bridge' ? DECO.BRIDGE : DECO.NONE;
}

/**
 * 部屋の地下（入口 1 つ）：部屋のふちから下り階段 → K.grids の図の部屋（大きい図から。入らなければ次の図）
 *   牢（c の床のかたまり）は、となりの | を格子にして、地下室の牢と同じ形で返す（combatCellar.js の牢番が使える）
 */
function carveChamber({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM, meta, UG }, K) {
  const at = (x, y) => y * w + x;
  const L = BM.stairLen ?? 3;
  const depth = BM.depth ?? 6;
  const per = depth / L;
  const rock = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && !notRock(deco[at(x, y)]) && !used[at(x, y)];
  const reach = reachFrom(w, h, tiles, start);
  const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const cand = shuffle([...rooms].filter((r) => r.w >= 3 && r.h >= 3 && !(start && inRect(r, start.x, start.y))), rnd);
  // 入口：部屋のふちのまん中から。UG.street（ステージ 3 の街。2026-12-18）：部屋が小さい街では、通りのどこからでも（岩に面した床）
  const entries = [];
  for (const r of cand) for (const [fx, fy] of shuffle([[0, -1], [0, 1], [-1, 0], [1, 0]], rnd)) entries.push([fx ? (fx > 0 ? r.x + r.w - 1 : r.x) : r.x + Math.floor(r.w / 2), fy ? (fy > 0 ? r.y + r.h - 1 : r.y) : r.y + Math.floor(r.h / 2), fx, fy]);
  if (UG?.street) {
    const more = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (tiles[at(x, y)] !== TILE.FLOOR || height[at(x, y)] !== 0 || used[at(x, y)]) continue;
      for (const [fx, fy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (rock(x + fx, y + fy)) more.push([x, y, fx, fy]);
    }
    entries.push(...shuffle(more, rnd).slice(0, 500));
  }
  for (const grid of K.grids) {
    const BD = grid.length, BW = grid[0].length;
    const mid = Math.floor(BW / 2);
    {
      for (const [ex, ey, fx, fy] of entries) {
        if (tiles[at(ex, ey)] !== TILE.FLOOR || height[at(ex, ey)] !== 0 || !reach[at(ex, ey)] || (stairs && stairs.x === ex && stairs.y === ey)) continue;
        const rx = -fy, ry = fx;
        const G = (u, v) => ({ x: ex + fx * (L + 1 + v) + rx * (u - mid), y: ey + fy * (L + 1 + v) + ry * (u - mid) });
        const P = (k) => ({ x: ex + fx * (k + 1), y: ey + fy * (k + 1) });
        let ok = true;
        for (let k = 0; k < L && ok; k++) { const p = P(k); if (!rock(p.x, p.y) || !rock(p.x + rx, p.y + ry) || !rock(p.x - rx, p.y - ry)) ok = false; }
        for (let v = -1; v <= BD && ok; v++) for (let u = -1; u <= BW && ok; u++) { if (v === -1 && u === mid) continue; const q = G(u, v); if (!rock(q.x, q.y)) ok = false; }
        if (!ok) continue;
        const steps = Array.from({ length: L }, (_, k) => P(k));
        stairRun(steps, [fx, fy], { tiles, deco, height, meta, w }, per);
        const floor = [], water = [], cellIn = [], barsAt = [];
        let fount = G(mid, 0);
        for (let v = 0; v < BD; v++) for (let u = 0; u < BW; u++) {
          const q = G(u, v);
          const sym = grid[v][u];
          carveTile(at(q.x, q.y), sym, { tiles, deco, height }, depth);
          if (sym === '~') water.push(q);
          else if (sym === '|') barsAt.push(q);
          else if (sym === 'c') cellIn.push(q);
          else if (sym === '.' || sym === 'F') floor.push(q);
          if (sym === 'F') fount = q;
        }
        // 牢：c の床のつながり（上下左右）ごとに 1 つ。格子は、そのとなりの |
        const cells = [];
        const seen = new Set();
        for (const c0 of cellIn) {
          const key = (p) => `${p.x},${p.y}`;
          if (seen.has(key(c0))) continue;
          const inside = [];
          const st = [c0];
          seen.add(key(c0));
          while (st.length) {
            const p = st.pop();
            inside.push(p);
            for (const q of cellIn) if (!seen.has(key(q)) && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) === 1) { seen.add(key(q)); st.push(q); }
          }
          const bars = barsAt.filter((b) => inside.some((p) => Math.abs(b.x - p.x) + Math.abs(b.y - p.y) === 1));
          cells.push({ ...boxOf(inside), open: false, bars, inside, cellar: true });
        }
        for (let v = -1; v <= BD; v++) for (let u = -1; u <= BW; u++) { const q = G(u, v); used[at(q.x, q.y)] = 1; }
        for (const p of steps) { used[at(p.x, p.y)] = 1; used[at(p.x + rx, p.y + ry)] = 1; used[at(p.x - rx, p.y - ry)] = 1; }
        return { ...boxOf([...floor, ...water, ...cellIn]), cx: fount.x, cy: fount.y, steps, cells, depth, tiles: [...steps, ...floor, ...cellIn], dir: [fx, fy], entrances: [{ x: ex, y: ey }],
          water: water.length ? [boxOf(water)] : [], walks: floor, bridges: [], cross: [], note: K.note };
      }
    }
  }
  return null;
}

/**
 * トンネルの地下（大・入口 2 つ）：入口 A の下り階段 → 長いトンネル（長さ 12〜20・幅 K.BD。行の中身は K.row）→ 入口 B の上り階段。
 *   B は、A と同じ側（トンネルの上を戻る）か、反対側（トンネルが岩の下をくぐる）。橋・通り抜けは K.every マスごと。
 *   A・B どちらも、始まりから歩いて行ける床から
 */
function carveTunnel({ w, h, tiles, deco, start, stairs, height, used, rnd, BM, meta }, K) {
  const at = (x, y) => y * w + x;
  const L = BM.stairLen ?? 3;
  const depth = BM.depth ?? 6;
  const per = depth / L;
  const BD = K.BD ?? 4;
  const every = K.every ?? 5;
  const rock = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && !notRock(deco[at(x, y)]) && !used[at(x, y)];
  const reach = reachFrom(w, h, tiles, start);
  const surf = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.FLOOR && height[at(x, y)] === 0 && reach[at(x, y)] && !used[at(x, y)] && !(stairs && stairs.x === x && stairs.y === y) && !(start && start.x === x && start.y === y);
  const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const cand = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!surf(x, y)) continue;
    for (const [fx, fy] of DIRS) if (rock(x + fx, y + fy)) cand.push([x, y, fx, fy]);
  }
  shuffle(cand, rnd);
  const lens = [20, 18, 16, 14, 12];
  for (const [ex, ey, fx, fy] of cand) {
    for (const rs of shuffle([1, -1], rnd)) {
      const rx = -fy * rs, ry = fx * rs;
      const G = (u, v) => ({ x: ex + fx * (L + 1 + v) + rx * (u - 1), y: ey + fy * (L + 1 + v) + ry * (u - 1) });
      for (const Lw of lens) {
        const uB = Lw - 2;
        for (const mode of shuffle(['same', 'far'], rnd)) {
          const SB = mode === 'same' ? { x: ex + rx * (uB - 1), y: ey + ry * (uB - 1) } : G(uB, BD + L);
          if (!surf(SB.x, SB.y)) continue;
          const stA = Array.from({ length: L }, (_, k) => ({ x: ex + fx * (k + 1), y: ey + fy * (k + 1) }));
          const stB = mode === 'same' ? Array.from({ length: L }, (_, k) => ({ x: SB.x + fx * (k + 1), y: SB.y + fy * (k + 1) })) : Array.from({ length: L }, (_, k) => G(uB, BD + L - 1 - k));
          const exitA = G(1, -1), exitB = mode === 'same' ? G(uB, -1) : G(uB, BD);
          const isExit = (q) => (q.x === exitA.x && q.y === exitA.y) || (q.x === exitB.x && q.y === exitB.y);
          let ok = true;
          for (const p of [...stA, ...stB]) {
            if (isExit(p)) continue;
            if (!rock(p.x, p.y) || !rock(p.x + rx, p.y + ry) || !rock(p.x - rx, p.y - ry)) { ok = false; break; }
          }
          for (let v = -1; v <= BD && ok; v++) for (let u = -1; u <= Lw && ok; u++) { const q = G(u, v); if (!isExit(q) && !rock(q.x, q.y)) ok = false; }
          if (!ok) continue;
          // 掘る
          stairRun(stA, [fx, fy], { tiles, deco, height, meta, w }, per);
          stairRun(stB, mode === 'same' ? [fx, fy] : [-fx, -fy], { tiles, deco, height, meta, w }, per);
          const crossU = new Set();
          for (let u = 3; u < Lw - 1; u += every) crossU.add(u);
          const walks = [], bridges = [], cross = [], canal = [];
          for (let u = 0; u < Lw; u++) for (let v = 0; v < BD; v++) {
            const q = G(u, v);
            const sym = K.row(v, crossU.has(u));
            carveTile(at(q.x, q.y), sym, { tiles, deco, height }, depth);
            if (sym === 'water') canal.push({ ...q, u });
            else if (sym === 'bridge') bridges.push(q);
            else if (sym === 'floor') { walks.push(q); if (crossU.has(u) && K.row(v, false) !== 'floor') cross.push(q); }
          }
          for (let v = -1; v <= BD; v++) for (let u = -1; u <= Lw; u++) { const q = G(u, v); used[at(q.x, q.y)] = 1; }
          for (const p of [...stA, ...stB]) { used[at(p.x, p.y)] = 1; used[at(p.x + rx, p.y + ry)] = 1; used[at(p.x - rx, p.y - ry)] = 1; }
          used[at(SB.x, SB.y)] = 1;
          // 水路の区切り（橋と橋のあいだ）ごとの四角
          const water = [];
          let run = [];
          for (let u = 0; u <= Lw; u++) {
            if (u < Lw && canal.some((c) => c.u === u)) { run.push(u); continue; }
            if (run.length) water.push(boxOf(canal.filter((c) => run.includes(c.u))));
            run = [];
          }
          const um = Math.floor(Lw / 2) + (crossU.has(Math.floor(Lw / 2)) ? 1 : 0);
          const c = G(um, BD - 1);
          return { ...boxOf([...walks, ...bridges, ...canal]), cx: c.x, cy: c.y, steps: [...stA, ...stB], cells: [], depth, tiles: [...stA, ...stB, ...walks, ...bridges], dir: [fx, fy],
            entrances: [{ x: ex, y: ey }, { x: SB.x, y: SB.y }], water, bridges, cross, walks, axis: rx ? 'ew' : 'ns', mode, note: K.note };
        }
      }
    }
  }
  return null;
}
