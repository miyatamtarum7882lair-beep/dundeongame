// File: src/ui/propLabels.js
// 置き物の名札（捧げの泉・口づけの像・部位の祭壇）を、マップの物と体のあとに、まとめて描く（2026-12-31）
//   前は、絵といっしょに描いていて、手前の床・体・壁に隠れたり、画面の下のはしで切れたりしていた
//   絵を描く所が putPropLabel で預けて、src/app/draw/mapMarks.js が、女の子の名札の前に drawPropLabels で描く。名札どうしは、下へずらして積む
let queue = [];

/** 名札を 1 つ預ける。x・y：まん中（画面の点。1280×720）・s：大きさ・w・h：囲み（s を掛ける前）・paint(g)：(0, 0) をまん中に描く */
export const putPropLabel = (label) => { queue.push(label); };

/** いまの変換（奥行きの大きさ・持ち上げ）での点 (x, y) が、画面のどこか */
export function labelSpot(g, x, y) {
  const m = g.getTransform(), k = (g.canvas?.width || 1280) / 1280;
  return { x: (m.a * x + m.c * y + m.e) / k, y: (m.b * x + m.d * y + m.f) / k, s: m.a / k };
}

const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
/** 預かった名札を、画面の中に収めて描く */
export function drawPropLabels(g, W = 1280, H = 720) {
  const list = queue, put = [];
  if (!list.length) return;
  queue = [];
  for (const l of list.sort((a, b) => a.y - b.y)) {
    const w = (l.w * l.s) / 2 + 4, h = (l.h * l.s) / 2 + 2, x = Math.max(w, Math.min(W - w, l.x));
    let y = Math.max(h, Math.min(H - h, l.y));
    const box = () => ({ x0: x - w, x1: x + w, y0: y - h, y1: y + h });
    for (let n = 0; n < 4 && put.some((q) => hit(q, box())) && y + h * 3 < H; n++) y += h * 2;
    put.push(box());
    g.save();
    g.translate(x, y);
    g.scale(l.s, l.s);
    g.globalAlpha = l.a ?? 1;
    l.paint(g);
    g.restore();
  }
}

/** 字だけの名札（ふちどりの桃色の字） */
export function textLabel(text, font) {
  return (g) => {
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(60, 0, 40, 0.8)';
    g.strokeText(text, 0, 0);
    g.fillStyle = '#ffd6ec';
    g.fillText(text, 0, 0);
  };
}
