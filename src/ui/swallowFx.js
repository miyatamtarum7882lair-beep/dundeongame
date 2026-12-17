// File: src/ui/swallowFx.js
// 冒険者を丸呑みにする触手（2026-12-17。battle/combatNpcAbsorb.js の npcAbsorbDone から、fx 'swallow'）。
//   1. 冒険者の頭の上に、その子の色の魔法陣が開き、触手が下りてくる
//   2. 大きく開いた口（tentacle_swallow_open）が、頭から足もとまで覆いかぶさる（冒険者の絵は、口に入った所から隠れる）
//   3. 口が閉じて（_closed）、ごくん。呑んだもののふくらみ（_bulge）が、胴を上って魔法陣へ消える
//   4. 触手が魔法陣へ戻り、魔法陣が閉じる
//   画像が無ければ、何も描かない（そのときは、これまでどおりの「ぽんっ」だけ）。
//   座標：it.x・it.y は足もと（画面）。大きさは、ワールドの単位（battleFx が、遠近の縮みをかけて描く）
import { swallowArt, tintedPortal, featherTop } from './tentacleArt.js';

export const SWALLOW = { life: 2.6, cover: 0.85, gulp: 1.0 };   // 秒：全体・足もとまで覆いきる・ごくん
const OPEN_SRC = { cx: 384, bottom: 952, neckW: 300, cut: 200, feather: 36 };   // 開いた口・閉じたつぼみの画像（768×1024）：真ん中・いちばん下・首の幅・切り出す上の端（継ぎ目の段 183px より下）・ぼかす幅
const BULGE_SRC = { core: 192, plain: 170, mid: 512, half: 230 };  // ふくらみの帯（1024×384）：胴の太さ・ふくらみの無い端・ふくらみの中心と半幅

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t * t;
const smooth = (t) => t * t * (3 - 2 * t);

export function drawSwallow(g, it) {
  const A = swallowArt();
  if (!A) return;
  const T = it.age;
  if (T < 0) return;
  const h = it.h ?? 100;                    // 冒険者の背の高さ（ワールド）
  const s = (h / 110) * 0.1;                // 画像の縮め：開いた口の幅が、冒険者の約 1.8 倍（首から口までで、背の高さほど）
  const portalY = -(h + 34);                // 魔法陣：頭のすぐ上
  const neckW = OPEN_SRC.neckW * s;
  // 先端のいちばん下（口のふち）の高さ：魔法陣 → 足もと → 魔法陣
  const down = easeOut(clamp01((T - 0.22) / (SWALLOW.cover - 0.22)));
  const up = easeIn(clamp01((T - 1.65) / 0.6));
  const tipBottom = portalY + (0 - portalY) * down * (1 - up);
  const tipTop = tipBottom - (OPEN_SRC.bottom - OPEN_SRC.cut - OPEN_SRC.feather) * s;   // 胴の先：ぼかした所の下の端
  const closeK = smooth(clamp01((T - SWALLOW.cover) / (SWALLOW.gulp - SWALLOW.cover)));
  // ごくん：閉じたあと、ふっくら脈打つ
  const gulp = T > SWALLOW.gulp ? Math.exp(-(T - SWALLOW.gulp) * 5) * Math.sin((T - SWALLOW.gulp) * 18) : 0;
  const portalK = Math.min(easeOut(clamp01(T / 0.3)), 1 - smooth(clamp01((T - 2.2) / 0.4)));
  g.save();
  g.translate(it.x, it.y);
  // 魔法陣（奥の半分）
  drawPortal(g, it.color, portalY, neckW, portalK);
  // 触手は、魔法陣より下だけ（魔法陣から出て、魔法陣へ戻る）
  g.save();
  g.beginPath();
  g.rect(-400, portalY, 800, 1200);
  g.clip();
  // 胴：魔法陣から先端の上まで（ふくらみの帯の、ふくらみの無い端を、縦に伸ばして使う）
  const colTop = portalY - 6;
  const L = tipTop + 4 - colTop;
  const bs = neckW / BULGE_SRC.core;
  const bim = A.bulge.im;
  if (L > 0) {
    g.save();
    g.translate(0, tipTop + 4);
    g.rotate(-Math.PI / 2);   // 横の帯を、縦に（右 → 上）
    g.drawImage(bim, 0, 0, BULGE_SRC.plain, bim.height, 0, (-bim.height * bs) / 2, L, bim.height * bs);
    // 呑んだもののふくらみが、胴を上っていく
    const bT = clamp01((T - 1.2) / 0.7);
    if (bT > 0 && bT < 1) {
      const pos = -40 * s + bT * (L + 120 * s);
      const sw = BULGE_SRC.half * 2;
      g.drawImage(bim, BULGE_SRC.mid - BULGE_SRC.half, 0, sw, bim.height, pos - (sw * bs) / 2, (-bim.height * bs) / 2, sw * bs, bim.height * bs);
    }
    g.restore();
  }
  // 先端：開いた口 → 閉じたつぼみ（下の 1 枚は不透明のまま、上に重ねて入れ替える）
  g.save();
  g.translate(0, tipBottom);
  g.scale(1 + 0.05 * gulp, 1 - 0.04 * gulp);
  const draw = (img, alpha) => {
    if (alpha <= 0.01) return;
    g.globalAlpha = alpha;
    const cv = featherTop(img, OPEN_SRC.cut, OPEN_SRC.feather);   // 上のふちをぼかして、胴に重ねる
    if (cv) g.drawImage(cv, -OPEN_SRC.cx * s, -(OPEN_SRC.bottom - OPEN_SRC.cut) * s, img.w * s, cv.height * s);
  };
  draw(A.open, Math.min(1, (1 - closeK) * 2));
  draw(A.closed, Math.min(1, closeK * 2));
  g.restore();
  g.restore();
  // 魔法陣の手前のふち（触手が、穴から出ているように）
  drawPortal(g, it.color, portalY, neckW, portalK, true);
  g.restore();
}

/** 魔法陣：寝かせた楕円。front：手前の半分だけ（触手の上に重ねる） */
function drawPortal(g, color, y, neckW, k, front = false) {
  if (k <= 0.01) return;
  const pim = tintedPortal(color ?? '#ff6fb8');
  const w = neckW * 2.3 * k;
  g.save();
  g.globalAlpha = Math.min(1, k * 1.4);
  if (front) {
    g.beginPath();
    g.rect(-w, y, w * 2, w);
    g.clip();
    g.globalAlpha *= 0.85;
  }
  if (pim) {
    const hh = w * (pim.height / pim.width);
    g.drawImage(pim, -w / 2, y - hh / 2, w, hh);
  } else {
    g.strokeStyle = color ?? '#ff6fb8';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(0, y, w / 2, w / 5, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
