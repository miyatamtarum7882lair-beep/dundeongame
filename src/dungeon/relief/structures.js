// File: src/dungeon/relief/structures.js
// 高低差（dungeon/terrainRelief.js）：大きな立体構造を、部屋に建てる
import { shuffle } from '../../core/util.js';
import { DECO } from '../tiles.js';
import { canopyBridge } from './skyBridge.js';

/** 奈落の裂け目の底（地形 → 見た目。ui/stage1Craft.js）。2026-12-10 */
export const CHASM_FILL = { stone: 'abyss', prison: 'oubliette', bath: 'spring', library: 'books', dungeon: 'abyss' };

/** 立体構造の種類ごとの建て方（高台・段々の広間・闘技場・階段ピラミッド・中二階・渡り廊下・大階段・ロフト など） */
export function structureKinds(F) {
  const { place, R, pickW, rect, rnd, setH, ri, flight, height, at, deco, stairTile, ladder, frontPerch, terrain, stageId } = F;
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
      const n = Math.min(top, q.h - 2), cols = [];
      for (let x = q.x + 1; x <= q.x + q.w - 2; x++) if (height[at(x, q.y + n)] === top) cols.push(x);   // 上り切った先が、欠いた角（崖）になる列は避ける（2026-12-31）
      const sx = cols.length ? cols[ri(0, cols.length - 1)] : q.x + 1 + ri(0, Math.max(0, q.w - 3));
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
        let c = pool[Math.floor(rnd() * pool.length)];
        if (!c) c = [[g.x, g.y + g.h - 1, 0, 1], [g.x + g.w - 1, g.y + g.h - 1, 0, 1], [g.x + g.w - 1, g.y, 1, 0], [g.x, g.y, -1, 0]].find(([x, y, dx, dy]) => height[at(x + dx, y + dy)] === hs[k] && deco[at(x + dx, y + dy)] !== DECO.STEPS && deco[at(x, y)] !== DECO.STEPS);   // 2×2 の頂上には、角しか無い（2026-12-28：上れない頂上があった）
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
    yagura(r) {
      // 櫓・見張り台・足場（2026-12-28）：柱と筋かいで組んだ、向こうが透けて見える台（2×2 か 3×2。高さ 5 段）。梯子で上る（南か、東か、西から）
      //   箱ではないので、台の下に荷物と影が見える（描くのは ui/relief/frameDeck.js。作りの表は data/reliefDress.js の FRAME_STYLES）
      const side = pickW([['s', 3], ['w', 1.4], ['e', 1.4]]);
      const dw = rnd() < 0.3 ? 3 : 2, dh = 2;
      const fw = side === 's' ? dw : dw + 1, fh = side === 's' ? dh + 1 : dh;
      const q = place(r, fw, fw, fh, fh);
      if (!q) return null;
      const top = 5, dx = side === 'w' ? q.x + 1 : q.x;
      rect(dx, q.y, dw, dh, top);
      const lad = side === 's' ? ladder(dx + ri(0, dw - 1), q.y + dh, 0, -1, 0, top) : side === 'w' ? ladder(q.x, q.y + ri(0, 1), 1, 0, 0, top) : ladder(q.x + dw, q.y + ri(0, 1), -1, 0, 0, top);
      return { ...q, steps: [lad], ladders: [lad], perch: frontPerch({ x: dx, w: dw }, q.y + dh - 1), top, frame: { x: dx, y: q.y, w: dw, h: dh } };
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
      return { ...q, steps, perch, top, landmark: { bx: q.x + 1, by: q.y, bw: q.w - 2, bh: q.h - 2, h: top, form: kind } };   // form：kind にすると、名所の名前（canopy）を上書きする（2026-12-31：寝台が一度も描かれていなかった）
    }
  };
  Object.assign(F, { BUILD });
}

/** ステージの名所を 1 つ */
export function placeLandmark(F) {
  const { ST, stageId, order, rnd, BUILD, h, w, mode, mark, used, at, out } = F;
  // 2026-12-04：ステージの名所を、まず 1 つ（大きい部屋から）
  const LM = ST.landmark?.[stageId];
  const rooms2 = [...order].sort((a, b) => b.w * b.h - a.w * a.h + (rnd() - 0.5) * 6);
  const lmChance = typeof ST.landmarkChance === 'object' ? ST.landmarkChance?.[stageId] ?? 1 : ST.landmarkChance ?? 1;
  if (LM && BUILD[LM] && rnd() < lmChance) {
    // 部屋に入らなければ、マップの広い所（繁華街の広場・草原の野原）を、ばらばらに探す
    const scan = [];
    const pos = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) pos.push([x, y]);
    shuffle(pos, rnd);
    for (const [sw, sh] of [[12, 10], [10, 9], [9, 8], [8, 7], [6, 6]]) for (const [x, y] of pos) if (x + sw <= w && y + sh <= h) scan.push({ x, y, w: sw, h: sh });
    mode.landmark = true;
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
  mode.landmark = false;
  Object.assign(F, { rooms2 });
}

/** 木や屋根の上の、高い渡り橋 */
export function placeSkyBridge(F) {
  const { terrain, ST, stageId, rnd, w, h, tiles, deco, height, used, start, stairs, plain, flight, setH, at, out } = F;
  // 2026-12-18 ステージ 2：木の上の吊り橋（空中回廊）。2 つの空き地のふちに岩の塔（高さ 6）を立て、そのあいだの森（木のマス）の上を、
  //   1 マス幅の高い吊り橋で結ぶ（ui/span3d.js の rope）。橋の下は木なので、地面の通り道はふさがない（塔と段で、空き地がとぎれないかも確かめる）
  const canopyP = (terrain && ST.canopyBridge?.[terrain]) || 0;
  if (['meadow', 'district', 'east', 'academy'].includes(stageId) && canopyP > 0 && rnd() < canopyP) {   // 2026-12-18 ステージ 3：建物の屋根の上の渡り橋（屋上の塔から塔へ）
    const got = canopyBridge({ w, h, tiles, deco, height, used, start, stairs, rnd, plain, flight, setH });
    if (got) {
      for (const p of got.foot) used[at(p.x, p.y)] = 1;
      const o = { kind: 'skyBridge', ...got, room: null, canopy: true };
      out.structures.push(o);
      out.daises.push(o);
    }
  }
}

/** 部屋ごとに、種類を選んで建てる */
export function placeStructures(F) {
  const { out, rooms2, nWant, ST, W0, rnd, ri, BUILD, mark, used, at, height, onlyStructures, w, h, terrain } = F;
  const nLm = out.structures.length;
  const usedKinds = new Map();
  // 部屋に数えていない広い所（クラブのフロア・スラムの空き地。2026-12-28）：ばらばらの窓を、部屋の代わりに試す
  const windows = [];
  if (F.openGround) for (const [sw, sh, n] of [[12, 10, 40], [9, 8, 60], [7, 7, 60], [6, 6, 80]]) for (let k = 0; k < n; k++) windows.push({ x: ri(1, w - sw - 2), y: ri(1, h - sh - 2), w: sw, h: sh });
  for (const r of [...rooms2, ...windows]) {
    if (out.structures.length >= nWant + nLm) break;
    if (r.structure) continue;
    // その部屋に、重みで種類を選ぶ（使った種類は選ばれにくく）。置けなければ、ほかの種類も試す
    const capOf = (k) => ST.maxPerKindBy?.[terrain]?.[k] ?? ST.maxPerKind?.[k] ?? ST.maxPerKind?.default ?? Infinity;   // 2026-12-09：同じ種類は、1 つの階にここまで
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
}
