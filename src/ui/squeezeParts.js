// File: src/ui/squeezeParts.js
// 搾り取りの演出（ui/statSqueezeFx.js）で、取り出したゲージを挟む・吸う・握る部位の絵（2026-12-13）。
//   画像（public/assets/fx/squeeze_<部位>.png。docs/fx/drain-ui-prompts-A.md）があれば、それを使う。
//   無ければ、コードで描く：前の丸だけの絵を、ゲームのほかの絵（アニメ調・ピンクとハート）に合わせて描き込んだもの。
//     胸：ピンクのレースのブラ（ふちのフリル・まん中のリボン）／お尻：ローズのショーツ（ウエストのゴム・すその レース）
//     足裏：白いニーソックスの足の形（かかと・土踏まず・指のふくらみ）／くちびる：上くちびるの山・グロスの照り
//     手：手のひら（奥）と、ゲージに巻きつく指（手前。ピンクのネイル）
//   どれも、押しこむ（press）と押しつぶされた形になり、内側（ゲージに触れる面）に、赤みの陰が寄る
//   2026-12-13：胸・お尻は、左右がぴったり寄ってゲージを挟みこむ（ゲージは上と下だけ見える）。押すと、合わせ目で押しつぶし合う
//               足・お尻には「踏みつけ」もある（drawStomp）：上から降りてきて、ゲージの先を踏みつぶす

import { fxImg, fxPreload, drawFxBox, drawFxMorph } from './fxImages.js';
import { clamp01 } from '../core/util.js';

const SKIN_HI = '#fff3ec';
const SKIN = '#ffdccd';
const SKIN_MID = '#f8c3b4';
const SKIN_D = '#e9998f';
const LACE = '#ffe3f0';

// ---------------- 画像（あれば。ui/fxImages.js） ----------------
const img = (n) => fxImg(`squeeze_${n}`);
for (const n of ['foot_l_press', 'foot_l_spread', 'foot_stomp_press', 'mouth_open', 'mouth_suck', 'bust_l_press', 'hip_l_press', 'hand_front_grip', 'hand_front_open']) fxPreload(`squeeze_${n}`);   // 形ちがい（2026-12-20（2））：先に読みこむ

// ---------------- 胸・お尻（左右から挟む） ----------------
/**
 * @param {{ cx:number, cy:number, H:number, gw:number, press:number, k:number, color:string }} o
 *   cx・cy：ゲージの中心・H：ゲージの高さ・gw：ゲージの太さ・press：押しこみ 0〜1・k：出てくる 0〜1
 */
export function drawPinchPair(g, part, o) {
  const { cx, cy, H, gw, press, k } = o;
  // 2026-12-13：ゲージ全体を挟みこめる大きさに（前は高さの 6 割ほどで、ゲージに対して小さかった）。上の口だけ、少しのぞく（噴き出すところ）
  const Hp = H * (o.fit ?? 0.96);
  const R = Hp / 2;
  const open = (1 - k) * H * 0.55;
  const inner = gw * 0.12 - press * gw * 0.38 + open;   // まん中から、内側の端まで（押すと重なりあう）
  const y = cy + H * 0.03;
  for (const side of [-1, 1]) {
    if (o.only && o.only !== side) continue;   // 片がわだけ（drawPinchSide）
    const im = img(`${part}_${side < 0 ? 'l' : 'r'}`);
    g.save();
    // 2026-12-20（参考motion を測った動き）：挟んだまま、下から上へ、しごき上げる。上で止まって（ここで噴き出す）、下へ戻る。
    //   右は、左より少し遅れて、少し大きく（o.pressR：遅れた拍。無ければ、左と同じ）。幅は、部位の高さの 2 割ほど
    const p = side < 0 ? press : (o.pressR ?? press);
    const dy = (H * 0.07 - H * (side < 0 ? 0.19 : 0.22) * p) * k;
    g.translate(cx + side * inner, y + dy);   // 内側の端が、ここ
    g.scale(1 - 0.13 * p, 1 + 0.07 * p);
    if (im) {
      // 形ちがい（2026-12-20（4）。左の絵だけ。右は、裏返す）：押しこむ拍で、ぎゅっと寄せた形へ
      drawFxMorph(g, im, img(`${part}_l_press`), p, (m) => {
        if (m === im) { drawFxBox(g, m, 0, 0, Hp, side < 0 ? 1 : 0, 0.5); return; }
        g.save();
        g.scale(-side, 1);
        drawFxBox(g, m, 0, 0, Hp, 1, 0.5);
        g.restore();
      });
    } else {
      g.translate(side * R * 0.96, 0);
      if (part === 'bust') drawBust(g, R, side, press);
      else drawHip(g, R, side, press);
    }
    g.restore();
  }
  // 合わせ目：押しつぶし合う所の陰と、赤み
  if (k > 0.5 && !o.only) {
    const a = clamp01((k - 0.5) * 2);
    g.save();
    g.globalAlpha *= a;
    const lg = g.createLinearGradient(0, y - Hp * 0.42, 0, y + Hp * 0.42);
    lg.addColorStop(0, 'rgba(170,40,90,0)');
    lg.addColorStop(0.5, `rgba(170,40,90,${0.35 + 0.35 * press})`);
    lg.addColorStop(1, 'rgba(170,40,90,0)');
    g.fillStyle = lg;
    g.fillRect(cx - 1.5 - press, y - Hp * 0.42, 3 + 2 * press, Hp * 0.84);
    const bg = g.createRadialGradient(cx, y, 2, cx, y, Hp * 0.35);
    bg.addColorStop(0, `rgba(255,120,170,${0.18 + 0.22 * press})`);
    bg.addColorStop(1, 'rgba(255,120,170,0)');
    g.fillStyle = bg;
    g.fillRect(cx - Hp * 0.35, y - Hp * 0.35, Hp * 0.7, Hp * 0.7);
    g.restore();
  }
  if (part === 'bust' && !img('bust_l') && !o.only) drawRibbon(g, cx, y - R * 0.62, R * 0.22, o.color);
}

/**
 * 踏みつけ（足・お尻）：上から降りてきて、ゲージの先を踏みつぶす。o.top：つぶれたあとのゲージの上端
 *   足：足の裏（かかとが下）を、ゲージの先へ。お尻：左右をくっつけた丸いお尻で、上から座りこむ
 */
export function drawStomp(g, part, o) {
  const { cx, top, H, press, k } = o;
  const lift = (1 - k) * H * 0.8;                 // 降りてくる
  const contact = top + H * 0.03 - lift;           // 触れている所（部位の下の端）
  g.save();
  // 触れている所の影
  if (k > 0.6) {
    g.fillStyle = `rgba(60,10,40,${0.25 + 0.25 * press})`;
    g.beginPath();
    g.ellipse(cx, top + 2, H * (part === 'hip' ? 0.3 : 0.16) * (1 + 0.2 * press), 4 + 2 * press, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.translate(cx, contact);
  g.scale(1 + 0.07 * press, 1 - 0.1 * press);    // 押しつけると、横に広がる
  if (part === 'hip') {
    const Hp = H * 0.9;   // 2026-12-13：0.6 → 0.9（ゲージ全体を押しつぶせる大きさ）
    for (const side of [-1, 1]) {
      const im = img(`hip_${side < 0 ? 'l' : 'r'}`);
      g.save();
      g.translate(side * 0.5, 0);
      if (im) drawFxBox(g, im, 0, 0, Hp, side < 0 ? 1 : 0, 1);
      else {
        const R = Hp / 2;
        g.translate(side * R * 0.96, -R);
        drawHip(g, R, side, press);
      }
      g.restore();
    }
  } else {
    const im = img('foot_stomp') ?? img('foot_r');   // 2026-12-18：踏みつけ専用の足の裏（かかとが下）があれば。挟む足（foot_l・r）は横向きになったので
    // 2026-12-20（参考motion）：踏んだまま止まるあいだ、横へ、ぐりぐり、すりつける（かかとを軸に、つま先がゆれる）
    const grind = press * press * Math.sin((o.t ?? 0) * 13);
    g.translate(grind * H * 0.025, 0);
    g.rotate(-0.08 + 0.05 * press + grind * 0.06);
    if (im) drawFxMorph(g, im, img('foot_stomp') ? img('foot_stomp_press') : null, press, (m) => drawFxBox(g, m, 0, 0, H * 0.8, 0.5, 1));   // 踏みこむと、指のつけ根が、つぶれて広がった形へ
    else {
      const Hs = H * 0.8 / 0.86;
      g.translate(-Hs * 0.15, -Hs * 0.43);
      drawSole(g, Hs, press);
    }
  }
  g.restore();
}

/** 胸 1 つ（side：-1 左・1 右。内側 = -side の向き） */
function drawBust(g, R, side, press) {
  const shape = () => {
    g.beginPath();
    g.ellipse(0, R * 0.04, R * 0.96, R, 0, 0, Math.PI * 2);
  };
  // 肌
  const gr = g.createRadialGradient(side * R * 0.2, -R * 0.35, R * 0.1, 0, 0, R * 1.05);
  gr.addColorStop(0, SKIN_HI);
  gr.addColorStop(0.55, SKIN);
  gr.addColorStop(1, SKIN_MID);
  shape();
  g.fillStyle = gr;
  g.fill();
  g.save();
  shape();
  g.clip();
  // 内側（ゲージに触れる面）の赤みの陰：押しこむほど濃い
  const ig = g.createLinearGradient(-side * R, 0, -side * R * 0.35, 0);
  ig.addColorStop(0, `rgba(226,110,130,${0.45 + 0.3 * press})`);
  ig.addColorStop(1, 'rgba(226,110,130,0)');
  g.fillStyle = ig;
  g.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
  // ブラのカップ：下 6 割。上のふちは、外側が高く内側へ下がる曲線
  const topOut = -R * 0.2;
  const topIn = R * 0.05;
  const cup = () => {
    g.beginPath();
    g.moveTo(side * R * 1.05, topOut);
    g.bezierCurveTo(side * R * 0.4, topOut - R * 0.18, -side * R * 0.4, topIn - R * 0.12, -side * R * 1.05, topIn);
    g.lineTo(-side * R * 1.05, R * 1.2);
    g.lineTo(side * R * 1.05, R * 1.2);
    g.closePath();
  };
  const cg = g.createLinearGradient(0, topOut, 0, R);
  cg.addColorStop(0, '#ff9cc6');
  cg.addColorStop(0.5, '#ff7ab3');
  cg.addColorStop(1, '#e8548f');
  cup();
  g.fillStyle = cg;
  g.fill();
  // カップの縫い目と、小さな水玉
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(side * R * 0.15, topOut + R * 0.05);
  g.quadraticCurveTo(side * R * 0.05, R * 0.5, side * R * 0.3, R * 1.0);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < 9; i++) {
    const px = (i % 3 - 1) * R * 0.45 + side * R * 0.1;
    const py = R * (0.25 + 0.27 * Math.floor(i / 3));
    g.beginPath();
    g.arc(px, py, R * 0.04, 0, Math.PI * 2);
    g.fill();
  }
  // ふちのレース（小さな半円を並べる）
  g.fillStyle = LACE;
  for (let u = 0; u <= 1.0001; u += 1 / 9) {
    const p = bez(side * R * 1.05, topOut, side * R * 0.4, topOut - R * 0.18, -side * R * 0.4, topIn - R * 0.12, -side * R * 1.05, topIn, u);
    g.beginPath();
    g.arc(p.x, p.y - R * 0.01, R * 0.07, Math.PI, 0);
    g.fill();
  }
  g.restore();
  // 肩ひも（外側から上へ）
  g.strokeStyle = '#ff7ab3';
  g.lineWidth = Math.max(2, R * 0.07);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(side * R * 0.62, topOut - R * 0.05);
  g.quadraticCurveTo(side * R * 0.55, -R * 0.75, side * R * 0.4, -R * 1.25);
  g.stroke();
  // 輪郭と照り
  shape();
  g.strokeStyle = 'rgba(190,80,105,0.55)';
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.beginPath();
  g.ellipse(side * R * 0.28, -R * 0.5, R * 0.2, R * 0.1, side * 0.5, 0, Math.PI * 2);
  g.fill();
}

/** お尻の半分 1 つ */
function drawHip(g, R, side, press) {
  const shape = () => {
    g.beginPath();
    g.ellipse(0, 0, R * 0.98, R, 0, 0, Math.PI * 2);
  };
  const gr = g.createRadialGradient(side * R * 0.25, -R * 0.2, R * 0.1, 0, 0, R * 1.05);
  gr.addColorStop(0, SKIN_HI);
  gr.addColorStop(0.6, SKIN);
  gr.addColorStop(1, '#eeb0b8');
  shape();
  g.fillStyle = gr;
  g.fill();
  g.save();
  shape();
  g.clip();
  const ig = g.createLinearGradient(-side * R, 0, -side * R * 0.3, 0);
  ig.addColorStop(0, `rgba(200,80,130,${0.4 + 0.3 * press})`);
  ig.addColorStop(1, 'rgba(200,80,130,0)');
  g.fillStyle = ig;
  g.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
  // ショーツ：上 55%。すそは、内側へ下がる斜めの曲線
  const legOut = R * 0.05;
  const legIn = R * 0.45;
  const sg = g.createLinearGradient(0, -R, 0, legIn);
  sg.addColorStop(0, '#e0457f');
  sg.addColorStop(1, '#c8306c');
  // 外側（side）のすそは高く、内側は低い。右回りに 1 周する（ねじれないように）
  const yR = side > 0 ? legOut : legIn;
  const yL = side > 0 ? legIn : legOut;
  g.beginPath();
  g.moveTo(-R * 1.1, -R * 1.1);
  g.lineTo(R * 1.1, -R * 1.1);
  g.lineTo(R * 1.1, yR);
  g.quadraticCurveTo(0, legOut + R * 0.08, -R * 1.1, yL);
  g.closePath();
  g.fillStyle = sg;
  g.fill();
  // ウエストのゴム
  g.fillStyle = '#ff8fbf';
  g.fillRect(-R * 1.1, -R * 0.98, R * 2.2, R * 0.12);
  // すそのレース
  g.fillStyle = LACE;
  for (let u = 0; u <= 1.0001; u += 1 / 8) {
    const x0 = side * R * 1.1;
    const x2 = -side * R * 1.1;
    const p = { x: (1 - u) ** 2 * x0 + 2 * (1 - u) * u * 0 + u * u * x2, y: (1 - u) ** 2 * legOut + 2 * (1 - u) * u * (legOut + R * 0.08) + u * u * legIn };
    g.beginPath();
    g.arc(p.x, p.y + R * 0.02, R * 0.06, 0, Math.PI);
    g.fill();
  }
  // 布の照り
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath();
  g.ellipse(side * R * 0.3, -R * 0.45, R * 0.35, R * 0.12, side * 0.3, 0, Math.PI * 2);
  g.fill();
  g.restore();
  shape();
  g.strokeStyle = 'rgba(160,60,110,0.5)';
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath();
  g.ellipse(side * R * 0.32, R * 0.62, R * 0.18, R * 0.08, -side * 0.4, 0, Math.PI * 2);
  g.fill();
}

/** まん中のリボン（胸のあいだ） */
function drawRibbon(g, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.fillStyle = color ?? '#ff4f9a';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(side * s * 1.2, -s * 0.9, side * s * 1.3, 0);
    g.quadraticCurveTo(side * s * 1.2, s * 0.9, 0, 0);
    g.fill();
  }
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(0, 0, s * 0.3, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

// ---------------- 足裏（左右から踏んで挟む） ----------------
export function drawFeet(g, o) {
  const { cx, cy, H, gw, press, k } = o;
  const open = (1 - k) * 60;
  for (const side of [-1, 1]) {
    if (o.only && o.only !== side) continue;   // 片がわだけ（drawPinchSide）
    const x = cx + side * (gw / 2 + 1 - 8 * press + open);
    const im = img(`foot_${side < 0 ? 'l' : 'r'}`);
    g.save();
    // 2026-12-20（参考motion）：両足が、同じ向きに、すり上げる（左が主役で大きく、右は 6 割）。握るとき、つま先が内へ丸まる
    g.translate(x, cy + H * 0.05 * k - H * 0.11 * press * (side < 0 ? 1 : 0.6) * k);
    g.rotate(side * 0.07 * press * k);
    if (im) {
      g.scale(1 - 0.08 * press, 1);
      // 形ちがい（2026-12-20（2）。左足の絵だけ。右は、裏返して使う）：近づくあいだは、指をひらいた形 → 握る拍で、指を丸めた形
      const sp = img('foot_l_spread'), pr = img('foot_l_press');
      const put = (m) => {
        if (m === im) { drawFxBox(g, m, 0, 0, H * 0.92, side < 0 ? 1 : 0, 0.5); return; }
        g.save();
        g.scale(-side, 1);   // 左足の絵：内がわ（ゲージに触れる側）が右。右足では、裏返す
        drawFxBox(g, m, 0, 0, H * 0.92, 1, 0.5);
        g.restore();
      };
      if (k < 0.98 && sp) drawFxMorph(g, sp, im, k, put);
      else drawFxMorph(g, im, pr, press, put);
      g.restore();
      continue;
    }
    g.scale(side, 1);   // 右へ向けて描く（左の足は、鏡写し）
    drawSole(g, H, press);
    g.restore();
  }
}

/** 足の裏 1 つ：x = 0 が内側（ゲージに触れる）。つま先が上 */
function drawSole(g, H, press) {
  const L = H * 0.86;
  const top = -L / 2;
  const W = H * 0.3;
  const path = () => {
    g.beginPath();
    g.moveTo(W * 0.45, L / 2);                                                   // かかと
    g.bezierCurveTo(W * 0.05, L / 2, W * 0.02, L * 0.3, W * 0.12, L * 0.12);    // かかと → 土踏まず（内側がへこむ）
    g.bezierCurveTo(W * 0.2, -L * 0.02, W * 0.0, -L * 0.18, W * 0.02, -L * 0.3);  // 土踏まず → 母指球
    g.bezierCurveTo(W * 0.04, top + L * 0.05, W * 0.4, top - L * 0.02, W * 0.6, top + L * 0.02);   // 親指のふくらみ
    g.bezierCurveTo(W * 0.95, top + L * 0.05, W * 1.1, top + L * 0.18, W * 1.05, -L * 0.25);      // 小指側
    g.bezierCurveTo(W * 1.0, 0, W * 0.95, L * 0.3, W * 0.85, L * 0.42);
    g.bezierCurveTo(W * 0.78, L / 2, W * 0.6, L / 2, W * 0.45, L / 2);
    g.closePath();
  };
  // ニーソックス（白。陰は うす紫）
  const gr = g.createLinearGradient(0, 0, W * 1.1, 0);
  gr.addColorStop(0, `rgba(222,206,236,1)`);
  gr.addColorStop(0.35, '#f8f4fc');
  gr.addColorStop(1, '#e6dcf0');
  path();
  g.fillStyle = gr;
  g.fill();
  g.save();
  path();
  g.clip();
  // 内側の押しつけの赤み
  g.fillStyle = `rgba(255,143,176,${0.18 + 0.3 * press})`;
  g.beginPath();
  g.ellipse(W * 0.1, -L * 0.05, W * 0.3, L * 0.32, 0, 0, Math.PI * 2);
  g.fill();
  // つま先とかかとの、すこし厚い布
  g.fillStyle = 'rgba(200,184,220,0.45)';
  g.beginPath();
  g.ellipse(W * 0.55, top + L * 0.06, W * 0.62, L * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(W * 0.5, L * 0.45, W * 0.5, L * 0.1, 0, 0, Math.PI * 2);
  g.fill();
  // 指の区切り
  g.strokeStyle = 'rgba(170,150,195,0.55)';
  g.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const tx = W * (0.32 + 0.2 * i);
    g.beginPath();
    g.moveTo(tx, top + L * 0.01);
    g.lineTo(tx - W * 0.04, top + L * 0.09);
    g.stroke();
  }
  g.restore();
  path();
  g.strokeStyle = 'rgba(150,120,180,0.7)';
  g.lineWidth = 1.4;
  g.stroke();
  // 指（つま先の 5 つのふくらみ。親指が内側で大きい）
  for (let i = 0; i < 5; i++) {
    const r = W * (0.2 - i * 0.025);
    const tx = W * (0.2 + i * 0.2);
    const ty = top + L * (0.0 + i * 0.022) - r * 0.4;
    g.beginPath();
    g.ellipse(tx, ty, r, r * 1.15, 0, 0, Math.PI * 2);
    g.fillStyle = i === 0 ? '#f4eefa' : '#efe8f6';
    g.fill();
    g.strokeStyle = 'rgba(150,120,180,0.65)';
    g.lineWidth = 1.2;
    g.stroke();
    g.fillStyle = 'rgba(255,170,200,0.35)';
    g.beginPath();
    g.ellipse(tx - r * 0.1, ty + r * 0.2, r * 0.55, r * 0.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  // 足首のリボン
  g.fillStyle = '#ff7ab3';
  g.beginPath();
  g.ellipse(W * 0.5, L / 2 + 4, W * 0.32, 3, 0, 0, Math.PI * 2);
  g.fill();
}

// ---------------- くちびる（ゲージの先に吸いつく） ----------------
export function drawLips(g, o) {
  const { cx, top, gw, press, k } = o;
  // 2026-12-20（参考motion）：ゲージの先から、深く、くわえこんで（高さの 2 割）、くわえたまま止まり、すっと戻る。沈むとき、少しかしげる
  const deep = press * (o.H ?? 0) * 0.2 * k;
  const y = top - 10 - (1 - k) * 40 + press * 6 + deep;
  const w = Math.max(56, gw * 3) * (1 - 0.15 * press);
  const im = img('mouth');
  if (im) {   // 正面のくちびる：まん中（合わせ目）を、ゲージの先に
    g.save();
    g.translate(cx, y);
    g.rotate(0.09 * Math.sin(press * Math.PI) * k);
    g.scale(1 - 0.12 * press, 1 + 0.1 * press);
    // 形ちがい（2026-12-20（2））：近づくあいだは、少しひらいた口 → くわえる拍で、すぼめた口
    const op = img('mouth_open'), su = img('mouth_suck');
    const put = (m) => drawFxBox(g, m, 0, 0, w * 0.58 * (m === su ? 1.12 : 1), 0.5, 0.5);
    if (k < 0.98 && op) drawFxMorph(g, op, im, k, put);
    else drawFxMorph(g, im, su, press, put);
    g.restore();
    return;
  }
  const hu = w * 0.17 + 1 * press;    // 上くちびるの厚み
  const hl = w * 0.21 + 3 * press;    // 下くちびるの厚み
  const half = w / 2;
  // 上くちびる（山が 2 つ）
  const upper = () => {
    g.beginPath();
    g.moveTo(cx - half, y);
    g.bezierCurveTo(cx - half * 0.7, y - hu * 0.6, cx - half * 0.35, y - hu * 1.15, cx - half * 0.14, y - hu);
    g.quadraticCurveTo(cx, y - hu * 0.55, cx + half * 0.14, y - hu);
    g.bezierCurveTo(cx + half * 0.35, y - hu * 1.15, cx + half * 0.7, y - hu * 0.6, cx + half, y);
    g.quadraticCurveTo(cx, y + 2, cx - half, y);
    g.closePath();
  };
  const lower = () => {
    g.beginPath();
    g.moveTo(cx - half * 0.96, y + 1);
    g.quadraticCurveTo(cx, y + 4, cx + half * 0.96, y + 1);
    g.bezierCurveTo(cx + half * 0.7, y + hl * 1.1, cx - half * 0.7, y + hl * 1.1, cx - half * 0.96, y + 1);
    g.closePath();
  };
  const ug = g.createLinearGradient(0, y - hu, 0, y);
  ug.addColorStop(0, '#f0496a');
  ug.addColorStop(1, '#b8183e');
  upper();
  g.fillStyle = ug;
  g.fill();
  const lg = g.createLinearGradient(0, y, 0, y + hl);
  lg.addColorStop(0, '#c41f48');
  lg.addColorStop(0.5, '#f04a6e');
  lg.addColorStop(1, '#d42c55');
  lower();
  g.fillStyle = lg;
  g.fill();
  // 合わせ目（吸いこむすき間）
  g.fillStyle = '#4a0620';
  g.beginPath();
  g.ellipse(cx, y + 1, gw * 0.5, 2 + 2 * press, 0, 0, Math.PI * 2);
  g.fill();
  // グロスの照り
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath();
  g.ellipse(cx - half * 0.28, y + hl * 0.55, half * 0.18, 2.2, -0.1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.beginPath();
  g.ellipse(cx + half * 0.3, y - hu * 0.6, half * 0.1, 1.4, 0.2, 0, Math.PI * 2);
  g.fill();
  // 縦の細いしわ
  g.strokeStyle = 'rgba(120,10,40,0.25)';
  g.lineWidth = 0.8;
  for (let i = -3; i <= 3; i++) {
    const x = cx + i * half * 0.2;
    g.beginPath();
    g.moveTo(x, y + 3);
    g.lineTo(x + i * 0.5, y + hl * 0.8);
    g.stroke();
  }
}

// ---------------- 手（握って、しごき上げる） ----------------
/** 奥（手のひらと親指）を、ゲージより先に描く */
/** 手の画像（2 枚は同じ大きさで重ねる。棒は画像の x = 256、太さ 60px） */
function handImg(g, im, o) {
  const { y } = handPos(o);
  const s = (o.gw * 1.15) / 60;
  const x = o.cx - (1 - o.k) * 50;
  const grip = 1 - 0.07 * o.press * o.k;   // 2026-12-20（参考motion）：しごき上げる拍で、内へ握りこむ（ゆるめる拍で、ひらく）
  g.drawImage(im.im, x - 256 * s * grip, y - 256 * s, im.w * s * grip, im.h * s);
}

export function drawHandBack(g, o) {
  const hb = img('hand_back');
  if (hb) { handImg(g, hb, o); return; }
  const { x, y } = handPos(o);
  g.save();
  g.translate(x, y);
  g.scale(1.3, 1.3);
  g.translate(-x, -y);
  handBack(g, o, x, y);
  g.restore();
}

function handBack(g, o, x, y) {
  // 手のひら：ゲージの左に
  const gr = g.createLinearGradient(x - 22, 0, x + 6, 0);
  gr.addColorStop(0, SKIN_MID);
  gr.addColorStop(0.6, SKIN);
  gr.addColorStop(1, SKIN_HI);
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x - 30, y + 24);                         // 手首
  g.quadraticCurveTo(x - 24, y + 2, x - 18, y - 16);
  g.quadraticCurveTo(x - 6, y - 24, x + 6, y - 18);
  g.lineTo(x + 6, y + 18);
  g.quadraticCurveTo(x - 8, y + 24, x - 18, y + 30);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(200,110,110,0.5)';
  g.lineWidth = 1.2;
  g.stroke();
  // 袖口のフリル
  g.fillStyle = LACE;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(x - 30 + i * 4, y + 26 + i * 1.5, 3.2, 0, Math.PI * 2);
    g.fill();
  }
}

/** 手前（ゲージに巻きつく指と、親指）を、ゲージのあとに描く */
export function drawHandFront(g, o) {
  const hf = img('hand_front');
  if (hf) {   // 形ちがい（2026-12-20（4））：近づくあいだは、ゆるめた形 → しごき上げる拍で、しめた形
    const op = img('hand_front_open'), gr = img('hand_front_grip');
    if (o.k < 0.98 && op) drawFxMorph(g, op, hf, o.k, (m) => handImg(g, m, o));
    else drawFxMorph(g, hf, gr, o.press, (m) => handImg(g, m, o));
    return;
  }
  const { x, y } = handPos(o);
  g.save();
  g.translate(x, y);
  g.scale(1.3, 1.3);
  g.translate(-x, -y);
  handFront(g, { ...o, gw: o.gw / 1.3 }, x, y);
  g.restore();
}

function handFront(g, o, x, y) {
  const len = o.gw + 12;
  for (let i = 0; i < 4; i++) {
    const fy = y - 14 + i * 8.5;
    const fl = len - Math.abs(i - 1.3) * 2.5;   // 中指がいちばん長い
    const gr = g.createLinearGradient(0, fy - 4, 0, fy + 4);
    gr.addColorStop(0, SKIN_HI);
    gr.addColorStop(0.6, SKIN);
    gr.addColorStop(1, SKIN_MID);
    g.fillStyle = gr;
    g.beginPath();
    g.roundRect(x + 2, fy - 3.8, fl, 7.6, 3.8);
    g.fill();
    g.strokeStyle = 'rgba(200,110,110,0.45)';
    g.lineWidth = 0.8;
    g.stroke();
    // 関節のしわ
    g.strokeStyle = 'rgba(210,130,130,0.5)';
    g.beginPath();
    g.moveTo(x + 2 + fl * 0.55, fy - 2.5);
    g.lineTo(x + 2 + fl * 0.55, fy + 2.5);
    g.stroke();
    // ネイル
    g.fillStyle = '#ff6fa8';
    g.beginPath();
    g.ellipse(x + fl - 1, fy, 2.6, 2.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.beginPath();
    g.arc(x + fl - 1.8, fy - 1, 0.9, 0, Math.PI * 2);
    g.fill();
  }
  // 親指：下から斜めに、ゲージの前へ
  g.fillStyle = SKIN;
  g.save();
  g.translate(x - 2, y + 20);
  g.rotate(-0.5);
  g.beginPath();
  g.roundRect(0, -4.5, o.gw * 0.7 + 8, 9, 4.5);
  g.fill();
  g.strokeStyle = 'rgba(200,110,110,0.45)';
  g.lineWidth = 0.8;
  g.stroke();
  g.fillStyle = '#ff6fa8';
  g.beginPath();
  g.ellipse(o.gw * 0.7 + 5, 0, 2.6, 3, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function handPos({ cx, cy, H, gw, press, k }) {
  return { x: cx - gw / 2 - 4 - (1 - k) * 50, y: cy + H * 0.28 - press * H * 0.5 };
}

// ---------------- 小物 ----------------
function bez(x0, y0, x1, y1, x2, y2, x3, y3, u) {
  const a = (1 - u) ** 3;
  const b = 3 * (1 - u) ** 2 * u;
  const c = 3 * (1 - u) * u * u;
  const d = u ** 3;
  return { x: a * x0 + b * x1 + c * x2 + d * x3, y: a * y0 + b * y1 + c * y2 + d * y3 };
}

/**
 * 片がわだけ（2026-12-20。組み合わせの「ふたりはさみ」ui/duoPinchFx.js）：左（side -1）と右（side 1）で、ちがう部位が、1 本のゲージをはさむ。
 *   part：'bust'・'hip'・'foot'・'hand'。o は、drawPinchPair・drawFeet・drawHandFront と同じ（press は、その側の押しこみ）
 */
export function drawPinchSide(g, part, side, o) {
  const q = { ...o, only: side, pressR: o.press };
  if (part === 'bust' || part === 'hip') drawPinchPair(g, part, q);
  else if (part === 'foot') drawFeet(g, q);
  else if (part === 'hand') {
    if (side < 0) { drawHandFront(g, q); return; }
    g.save();
    g.translate(2 * o.cx, 0);
    g.scale(-1, 1);
    drawHandFront(g, q);
    g.restore();
  }
}

export const SQUEEZE_SKIN = { SKIN, SKIN_D, SKIN_MID, SKIN_HI };

