// File: src/ui/labelPlace.js
// 名札を、重ならない高さに置く（2026-12-09。拠点の名札：mainOverlays.js の drawBaseLabels）。
//   置き物の真上から少しずつ上下（と左右）にずらして、ほかの名札・左上の表示（avoid）と重ならない、いちばん近い位置にする。
//   どこにも置けなければ、元の位置のまま（重なっても消さない）

// 拠点で、名札を置かない場所（論理座標 1280×720）：左上の HP・我慢、レベルの宝石、上の「☰」ボタン、右の「拠点の用事」の帯
export const BASE_LABEL_AVOID = [
  { x: 0, y: 0, w: 395, h: 128 },
  { x: 0, y: 330, w: 210, h: 104 },    // レベルの宝石・EXP の札（2026-12-15：拠点では、濃さの管・堕ち度・攻撃力を出さない。そのぶん名札が置ける）
  { x: 395, y: 0, w: 95, h: 60 },
  { x: 1280 - 266, y: 96, w: 266, h: 520 },   // 右の「拠点の用事」の帯（ui/baseDock.js）
  // 画面の外（左右の端で、名札が切れないように）
  { x: -1000, y: -1000, w: 1004, h: 3000 },
  { x: 1276, y: -1000, w: 1000, h: 3000 }
];

/**
 * 右上のミニマップと、その上の場所の名前の行の囲み（2026-12-19）。
 *   夢の門が 7 つになって、いちばん右の門の名札が、ミニマップの下にもぐっていた
 * @param {number} mapW マップの幅（マス）
 * @param {number} mapH マップの高さ（マス）
 * @param {number} scale ミニマップの 1 マスの大きさ
 * @param {number} top ミニマップの上端
 * @param {number} [W] 画面の幅（論理座標）
 * @returns {{ x:number, y:number, w:number, h:number }[]} ミニマップ（下敷きごと）・場所の名前の行
 */
export function minimapAvoid(mapW, mapH, scale, top, W = 1280) {
  const w = mapW * scale + 16 + 4;
  return [
    { x: W - w, y: top - 4, w, h: mapH * scale + 8 },
    { x: W - 256, y: 0, w: 256, h: top - 4 }
  ];
}

// ずらす候補：近い順（横は縦より目立たないので、半分の重さで数える）
const DYS = [0, -16, 16, -32, 32, -48, 48, 64, -64, 80, 96];
const DXS = [0, 20, -20, 40, -40, 60, -60, 80, -80, 120, -120];
const OFFSETS = DYS.flatMap((dy) => DXS.map((dx) => ({ dx, dy })))
  .sort((a, b) => (Math.abs(a.dy) + Math.abs(a.dx) / 2) - (Math.abs(b.dy) + Math.abs(b.dx) / 2));

// 上の候補のどこにも置けないときだけ使う、細かい候補（2026-12-19。8 ピクセルきざみ・横は広め）。
//   右上のすきま（場所の名前の行の下・ミニマップの左・「拠点の用事」の上）のような、せまい所に置くため
const FINE = [];
for (let dy = -72; dy <= 72; dy += 8) for (let dx = -160; dx <= 160; dx += 20) FINE.push({ dx, dy });
FINE.sort((a, b) => (Math.abs(a.dy) + Math.abs(a.dx) / 2) - (Math.abs(b.dy) + Math.abs(b.dx) / 2));

const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * @param {{ x:number, y:number, w:number, h:number, priority?:number }[]} items  x, y：名札の中心（1 行目）。w, h：囲み（ヒントの行も含める）
 * @param {{ x:number, y:number, w:number, h:number }[]} avoid
 * @returns {{ dx:number, dy:number }[]} それぞれのずらし幅（items と同じ順）
 */
export function placeBoxes(items, avoid = []) {
  const placed = [...avoid];
  const out = items.map(() => ({ dx: 0, dy: 0 }));
  // 大事なもの（向いている置き物・扉）から先に場所を取る
  const order = items.map((_, i) => i).sort((a, b) => (items[b].priority ?? 0) - (items[a].priority ?? 0) || a - b);
  for (const i of order) {
    const it = items[i];
    const boxAt = ({ dx, dy }) => ({ x: it.x + dx - it.w / 2, y: it.y + dy - 9, w: it.w, h: it.h });
    const free = (d) => !placed.some((r) => hit(boxAt(d), r));
    const o = OFFSETS.find(free) ?? FINE.find(free) ?? { dx: 0, dy: 0 };
    out[i] = o;
    placed.push(boxAt(o));
  }
  return out;
}

/** 名札（mainOverlays の labels）を、g で幅を測ってから置く。labels の y を書き換える */
export function placeLabels(g, labels, fontFamily, avoid = BASE_LABEL_AVOID) {
  const items = labels.map((L) => {
    g.font = `bold ${L.isFacing ? 15 : 13}px ${fontFamily}`;
    let w = g.measureText(L.name).width;
    if (L.hint) {
      g.font = `12px ${fontFamily}`;
      w = Math.max(w, g.measureText(L.hint).width);
    }
    return { x: L.x, y: L.y, w: w + 18, h: L.hint ? 36 : 19, priority: L.isFacing ? 2 : L.door ? 1 : 0 };
  });
  const offs = placeBoxes(items, avoid);
  labels.forEach((L, i) => { L.x += offs[i].dx; L.y += offs[i].dy; });
}
