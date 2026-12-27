// File: src/ui/tubeBust.js
// 胸で、濃さの管を挟んで、こする置き方（2026-12-20）。胸の演出 4 つ（乳圧 bustPressFx・ぱふぱふ pafuFx・谷間 cleavageFx・天秤 bustScaleFx）が、同じ置き方を使う。
//   2026-12-20（8）：オーブには、乗せない。胸は、管の下のほうを包んで、上下にこする（こすられて、経験値が濃くなる）。
//   挟む（参考motion：はさまれた物は、左右の胸に包まれて、谷間の上から、先だけが出る）：
//     左右の胸は、管の手前で合わさる（谷間の線）。はさんだ所の管は、胸に隠れて見えない。はさんでいない上のほうは、太さも、中の濃さも、そのまま見える。
//     管ぜんたいを細く見せることは、しない（前は、すきまから細い管だけが見えていた）。胸もとの土台は、管の奥（管の所は、描かない）。
//   2026-12-20（9）：胸が、とぎれとぎれに見えたのを直す。前は、胸の絵の上のふち（薄く消してある所）から、うしろの管が透けて、胸が、管の所で切れて見えた。
//     いまは、胸もと（土台 ＋ 左右の胸）を、ひと続きの絵として描く。管が見えるのは、谷間の上のふち（V 字の線）より上だけ。そこから下は、肌と胸が、管を隠す。
//   2026-12-20（11）：はさんだ形の絵（_pair。左右の胸を、押しあわせたまま 1 枚に描いたもの）が届いた。合わさっているあいだは、それを 1 枚で貼る（谷間が、切り口でなく、押しあった谷間になる）。
//     左右の高さのずれ（ぱふぱふ・天秤）は、たがいちがいの形 _pair_alt へ替える。合わさる前・絵が無いときは、片方ずつの絵 2 枚。
//   まだ挟んでいないとき（pinch が小さい。のぞくだけ・近づく途中）：左右の胸は、管の両わきに離れていて、管が、あいだに見える。
//   絵は、届いた絵（ui/chestArt.js）。読みこめるまで・無いときは、色だけ合わせた、まるい仮の絵。
import { rgba, tubeCutout } from './academyParts.js';
import { chestArt, drawChestBase, drawChestBreast, drawChestHand, drawChestPair, PAIR_ALT, chestMeshOn, chestMeshField, CHEST_VALLEY, PAIR_CY } from './chestArt.js';
import { clamp01 } from '../core/util.js';

const BALL = 215;   // 届いた絵（512×512）の中の、丸みの半径
const HALF = 256;
const CLOSE = 0.22; // pinch が、ここまで来ると、左右の胸が、管の手前で合わさる
const pair = (v, d) => (Array.isArray(v) ? v : [v ?? d, v ?? d]);
const R_OF = 0.31;        // 胸の丸みの半径（2 つのオーブに、またがる幅の何倍か）
/** はさんでいるあいだ、谷間の上に見えている管の割合（2026-12-20（10）：管の上 1 割だけが、谷間から出る） */
export const PINCH_SHOW = 0.1;
/** 包みこみの深さ（子ごと。2026-12-23 再読：大きい子ほど、根もとまで沈んで、胸が上からかぶさる）。chest-prompts.md 11 の _pair_wrap と対 */
export const PINCH_SHOW_BY_NAME = { press: 0.06, cleavage: 0.08, bosom: 0.08 };
/**
 * はさんでいるあいだの、管の高さ（src/app が、管を、この高さまで縮める）。w：2 つのオーブに、またがる幅
 *   胸の下のふちが、管の根もと（＋2）・谷間の上のふちが、胸のまん中から 0.5R 上 → 見えているのは、高さ − 1.5R ＋ 2。これが、高さの show 倍になる高さ
 */
export const pinchTubeH = (w, show = PINCH_SHOW) => (1.5 * R_OF * w - 2) / (1 - show);
/** 絶頂のあいだの、はさむ力の上乗せ（2026-12-23。academyFx が 0〜1 をなめらかに出し入れする。pinch に +0.12 × v） */
export const climaxPinch = { v: 0 };

/**
 * 置き場所：cx（管のまん中）・w（2 つのオーブに、またがる幅）・top（オーブの上のふち）・R（胸の丸み）・tw（管の太さ）
 *   foot：管の根もと／rest：こすっていないときの、胸のまん中の高さ（胸の下のふちが、管の根もと。オーブには、かからない）
 */
export function tubeBustGeo({ tube = null, level, web }) {
  const w = (web.x + web.r) - (level.x - level.r);
  const top = Math.min(level.y - level.r, web.y - web.r);
  const R = w * R_OF;
  const foot = tube ? Math.min(top - 6, tube.y + tube.h) : top - 18;
  return {
    cx: tube ? tube.x + tube.w / 2 : (level.x + web.x) / 2,
    w,
    top,
    R,
    foot,
    rest: foot + 2 - R,
    tw: tube?.w ?? 30
  };
}

/**
 * 管のうち、谷間より上（見えている所）だけを、描かない所にする。下のふちは、谷間の V 字（左右のふちの高さ yL・yR から、まん中 yC へ下がる）
 */
export function tubeTopPath(g, tube, yL, yR, yC) {
  // 2026-12-20（12。参考用です）：管の先の丸みも、谷間に沈む。前は、谷間のふちが、どれだけ上がっても、先の丸みだけは、いつも出ていた。
  //   いまは、見えるのは「管の輪郭の中」で「谷間の V 字より上」の所だけ。こすり上げた拍（胸が上）で、先が沈み、下ろした拍で、先がのぞく
  const r = tube.w / 2 + 1;
  const cx = tube.x + tube.w / 2;
  const top = tube.y - 10;
  const N = 14;
  const up = [];
  const down = [];
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1;                                   // -1（左のふち）〜 1（右のふち）
    const yt = top + r - Math.sqrt(Math.max(0, 1 - u * u)) * r;   // 管の上の輪郭
    const e = u < 0 ? yL : yR;
    const yb = yC + (e - yC) * u * u;                             // 谷間の V 字
    if (yb > yt) { up.push([cx + u * r, yt]); down.push([cx + u * r, yb]); }
  }
  if (up.length < 2) return;                                      // ぜんぶ、谷間の中
  g.moveTo(up[0][0], up[0][1]);
  for (const p of up) g.lineTo(p[0], p[1]);
  for (let i = down.length - 1; i >= 0; i--) g.lineTo(down[i][0], down[i][1]);
  g.closePath();
}

/** 最後に描いた胸の場所（谷間に残る雫 CleavageDrips が、ここに付く）。stamp：描いた順の番号 */
export const lastBust = { cx: 0, notch: 0, R: 0, stamp: 0, shut: 0 };

/** 寄せる手の、指が沈んだ所（2026-12-20（12）。参考用です：外から寄せる手の指は、胸に沈み、指のまわりが、盛り上がる）。grip が大きいほど、深い */
function fingerSink(g, bx, by, R, side, grip) {
  if (!(grip > 0.03)) return;
  const x = bx + side * R * 0.5;
  const y = by + R * 0.3;
  g.save();
  g.translate(x, y);
  g.rotate(side * 0.5);
  g.scale(R * 0.34, R * 0.26);
  const sh = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  sh.addColorStop(0, `rgba(110, 24, 60, ${0.34 * grip})`);
  sh.addColorStop(1, 'rgba(110, 24, 60, 0)');
  g.fillStyle = sh;
  g.beginPath();
  g.arc(0, 0, 1, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // 押されて盛り上がった所のつや（指の内がわ＋指と指のあいだ。2026-12-23 再読：参考は、指のあいだから肉が逃げて盛り上がる。絵の _hand_grip 側にも同じ盛り上がりを頼む：chest-prompts.md 12）
  for (const [mx, my, ma, ms] of [[0.16, 0.02, 0.3, 1], [0.34, -0.06, 0.22, 0.8]]) {
    g.save();
    g.globalAlpha *= ma * grip;
    g.translate(bx + side * R * mx, by + R * my);
    g.rotate(side * 0.6);
    g.scale(R * 0.1 * ms, R * 0.3 * ms);
    const hl = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    hl.addColorStop(0, 'rgba(255, 255, 255, 1)');
    hl.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = hl;
    g.beginPath();
    g.arc(0, 0, 1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
const HAND_IN = 0.07;   // にぎるほど、手が、内へ押しこむ（丸みの半径の何倍か）
const PRESS_IN = 0.14;  // 外側プレス（press）の押しこみ（HAND_IN より大きい。締めつけの位相で 0.5〜1 倍）
const ROCK_ALT = 1.6;   // 交互ロッキング（rock）で、たがいちがいの形（_pair_alt）へ渡す左右差の倍率

/**
 * 谷間に残る雫（2026-12-20（12）。参考用です：出したあと、谷間に筋が残って、たれる）。胸で管をはさんでいるあいだに絶頂すると、谷間の上のふちから、
 *   白い桃色の筋が、いくつか、胸の丸みにそって、ゆっくりたれて、数秒で消える。場所は lastBust（胸といっしょに動く）
 */
export class CleavageDrips {
  constructor() { this.list = []; }
  clear() { this.list.length = 0; }
  get length() { return this.list.length; }
  splash(n = 5, big = false) {
    // big（絶頂の拍。2026-12-23 再読）：参考は「かかる → 筋になって、丸みに沿って下端まで流れ落ちる」。筋を長く・太くする
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? 1 : -1;
      this.list.push({ age: -i * 0.12, life: 5 + Math.random() * 2.5 + (big ? 1.5 : 0), dir, off: (0.04 + Math.random() * 0.22) * dir, len: big ? 0.55 + Math.random() * 0.6 : 0.28 + Math.random() * 0.5, lean: 0.15 + Math.random() * 0.55, w: 1.6 + Math.random() * 1.6 + (big ? 1.2 : 0) });
    }
    if (this.list.length > 14) this.list.splice(0, this.list.length - 14);
  }
  update(dt) {
    if (!(dt > 0)) return;
    for (const d of this.list) d.age += dt;
    this.list = this.list.filter((d) => d.age < d.life);
  }
  draw(g, at = lastBust) {
    if (!this.list.length || !(at.R > 0)) return;
    const { cx, notch, R } = at;
    g.save();
    g.lineCap = 'round';
    g.shadowColor = 'rgba(255, 120, 180, 0.7)';
    g.shadowBlur = 4;
    for (const d of this.list) {
      if (d.age <= 0) continue;
      const run = Math.min(1, d.age / 1.6);
      const grow = run * (2 - run);                               // はじめは速く、だんだん止まる
      const a = Math.min(1, (d.life - d.age) / 1.5) * 0.85;
      const x0 = cx + d.off * R;
      const y0 = notch + R * 0.04;
      const L = d.len * R * grow;
      const x1 = x0 + d.dir * d.lean * L;
      const y1 = y0 + L;
      g.globalAlpha = a;
      // 筋は、上が薄く、先が濃い（たれた跡は、薄く残る）
      const lg = g.createLinearGradient(0, y0, 0, y1 + 0.01);
      lg.addColorStop(0, 'rgba(255, 228, 240, 0.3)');
      lg.addColorStop(1, 'rgba(255, 246, 251, 0.95)');
      g.strokeStyle = lg;
      g.lineWidth = d.w;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x0 + d.dir * d.lean * L * 0.2, y0 + L * 0.6, x1, y1);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(x1, y1, d.w * 0.95, d.w * 1.3, 0, 0, Math.PI * 2);   // 筋の先の、まるい雫
      g.fill();
    }
    // 谷間の上のふちの、小さな溜まり
    const k = Math.min(1, this.list.length / 4) * Math.min(1, Math.max(...this.list.map((d) => (d.life - d.age) / 1.5)));
    if (k > 0.01) {
      g.globalAlpha = 0.8 * k;
      g.fillStyle = 'rgba(255, 244, 250, 0.95)';
      g.beginPath();
      g.ellipse(cx, notch + R * 0.03, R * 0.16, R * 0.045, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}

function tubeTopCutout(g, tube, yL, yR, yC) {
  g.beginPath();
  g.rect(-4000, -4000, 8000, 8000);
  tubeTopPath(g, tube, yL, yR, yC);
  g.clip('evenodd');
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {string} name  絵の名前（press・pafu・cleavage・scale）
 * @param {{ tube?: object, join?: object }} A
 * @param {object} o
 *   G：tubeBustGeo の答え／y：左右の胸のまん中の高さ／alpha／color：彼女の色（ふちの光）／glowBlur
 *   dy・pinch・press・lift・squeeze・sx・sy・glossDy：数、または [左, 右]
 *     pinch 0〜1：挟みぐあい（CLOSE から上で、管の手前で合わさる。大きいほど、谷間の線が濃い）
 *     press：底がつぶれた形／lift：持ち上げた形／squeeze：寄せた形
 *   deep：下で止まっているあいだの、沈みぐあい 0〜1（数、または [左, 右]。はさんだ形の絵 _pair_deep へ替わる。ChestSway.follow の deep）
 *   wave：符号付きの波 [左, 右]（ChestSway.follow の wave）／waveAt(side01, delaySec)：遅れた波を返す関数（ChestSway.waveLag）。
 *     2026-12-25：帯変形（新経路）は、この 2 つと deep から変位場を作る（press・lift への分解はしない）
 *   hands：null、または { grip: 数 | [左, 右], alpha }（外・下から添える手）
 *   pattern：手の位置と連動の型（2026-12-23。参考資料の分類から）'lift'（下から持ち上げ。既定）／'press'（外側プレス）／'rock'（交互ロッキング）／'drape'（上から押さえ）。
 *     どの型でも、手は胸の dy（遅れ）に追随して一体で動く（手だけ滑らない）。絵が無い型は、通常の手（art.hand）で、配置と動きだけ型に合わせる
 *   base：胸もとの土台を描くか（既定 true）／skin：仮の絵の色 { light, mid, shade, deep }
 */
export function drawTubeBust(g, name, { tube = null, join = null }, o) {
  const { G, y, alpha = 1, color = '#ff8fc0', glowBlur = 10, hands = null, base = true, skin = null, pattern = 'lift' } = o;
  if (!(alpha > 0.01)) return;
  const dy = pair(o.dy, 0), press = pair(o.press, 0), lift = pair(o.lift, 0), squeeze = pair(o.squeeze, 0);
  const pinch = pair(o.pinch, 0).map((v) => Math.min(1, v + climaxPinch.v * 0.12));   // 2026-12-23：絶頂のあいだ、はさむ力が一段強まる
  const sx = pair(o.sx, 1), sy = pair(o.sy, 1), glossDy = pair(o.glossDy, 0);
  const { cx, R, tw } = G;
  const art = chestArt(name);
  // 内がわのふちが、丸みのまん中から、どれだけ内にあるか（届いた絵は、まん中の線で切ってある）
  const inner = art ? ((art.breast.box.x1 - HALF) / BALL) * R : R * 0.96;
  const close = (i) => clamp01(clamp01(pinch[i]) / CLOSE);                 // 閉じぐあい（1：管の手前で、合わさる）
  const slit = (i) => (tw / 2 + 3) * (1 - close(i));                       // 見えている管の、半分の幅（まん中から、胸の内がわのふちまで）
  // 合わさったら、左右の胸を、まん中へ、もう少し寄せて重ねる（届いた絵の内がわのふちは、丸い。寄せないと、ふちのすきまから、細い管が見える）。重なった所は、まん中の線で切る
  const bxOf = (i) => cx + (i ? 1 : -1) * (slit(i) + inner - R * 0.2 * close(i));
  const shut = Math.min(close(0), close(1));
  const open = Math.min(slit(0), slit(1));
  // 2026-12-25：帯変形（新経路）の駆動。基準絵がある子は、はさみぐあい（shut）によらず常時 1 枚絵で、振幅を shut で連続に絞る（whole の真偽切り替えを廃止）
  const hasPair = Boolean(art?.pair || art?.pairDeepgrip || art?.pairWrap || art?.pairMound || art?.pairSoft || art?.pairFirm || art?.pairCloth || art?.pairSkin);
  const useMesh = Boolean(art) && hasPair && chestMeshOn();
  const altV = ((dy[1] - dy[0]) * (pattern === 'rock' ? ROCK_ALT : 1)) / (2 * PAIR_ALT * R);
  let meshDrive = null;
  let meshDyC = 0;
  const meanDy = (dy[0] + dy[1]) / 2;
  const meanSx = (sx[0] + sx[1]) / 2;
  const meanSy = (sy[0] + sy[1]) / 2;
  if (useMesh) {
    const deepP = pair(o.deep, 0);
    const waveP = pair(o.wave, 0);
    const waveM = (waveP[0] + waveP[1]) / 2;
    meshDrive = {
      // 2026-12-25（夜3）：帯変形の動きは、基本的に左右対称にする（ユーザーの指示）。駆動側の左右差（位相の遅れ・たがいちがい・揺れの差）は、ここで平均して対称化する（旧経路の動きは従来どおり）
      waveAt: o.waveAt ? (i, dl) => (o.waveAt(0, dl) + o.waveAt(1, dl)) / 2 : null,
      wave: [waveM, waveM], deep: (deepP[0] + deepP[1]) / 2, alt: 0, shut, R,
      sigma: (tw / 2 + R * 0.25) / (512 * (R / BALL)),   // 接触重み W の広がり：管の幅＋少し外側まで（DESIGN §2.2）
      grip: shut * (tw / 2 + R * 0.05) * 1.3,   // 2026-12-25（夜）：はさむ力。内がわを管の半幅＋少しだけ中心へ寄せ、谷間が管に密着するようにする。2026-12-26：滑り（AMP）を弱めた分、締めを 1.3 倍に強めた（動きの主役を上下動から締め・つぶれへ）
      dyM: [meanDy, meanDy], sxM: [meanSx, meanSx], syM: [meanSy, meanSy]   // 2026-12-25（夜2）：胸そのものの揺れ（Jiggle の dy・sx・sy）。場の側で丸みの中心まわりの bump として受ける（胴体は動かない）
    };
    meshDyC = chestMeshField(0, 0.39, meshDrive).dy;   // 中心（u=0）の変位。谷間の V 字は、これに追随する
  }
  // 管が見えるのは、谷間の上のふちより上だけ（合わさるまでは、管ぜんぶが手前）。胸もとの土台と、左右の胸を、同じ切り抜きで、ひと続きに描く
  const foot = tube ? tube.y + tube.h + 14 : 0;
  // 帯変形のとき、pair は全体の上下（mean(dy)）で動かさず場の dy だけで動く（胴体まで揺らさないため）。V 字も同じだけ引いて、pair との位置を保つ。ふちの高さも対称（平均）で取る
  const edge = (i) => foot + (y + (useMesh ? meanDy : dy[i]) - R * 0.5 - foot) * shut + meshDyC - (useMesh ? meanDy : 0);          // 谷間の上のふち（左・右）
  const notch = Math.max(edge(0), edge(1)) + R * 0.26 * shut;               // V 字の底
  // 2026-12-26（続き11）：帯変形のとき、管の窓の下のふちは、基準絵の谷間の実測（CHEST_VALLEY）に合わせる。
  //   幾何の決め打ち（ふち＝y−R/2、底＝+0.26R）だと、絵の谷間より高い所で窓が切れて、管が谷間の手前に
  //   黒い島のように浮いて見えた（利用者の実機指摘「管周りがおかしい」）。中心は谷間の底の少し上、
  //   管の両端は谷間の壁が管のふちと交わる高さに置き、胸の絵が管の下のほうを手前から覆うようにする
  let winL = edge(0), winR = edge(1), winC = notch;
  let pairY = y;
  if (useMesh) {
    const val = CHEST_VALLEY[name];
    if (val) {
      const k = R / BALL;
      // 絵の谷間の底が、昔の絵の谷間の底（中心 −0.24R）の高さに来るよう、絵を持ち上げる。
      //   新しい基準絵は谷間が深く、そのまま置くと管の見える部分が開いた谷間の平らな所に乗り、
      //   肉に挟まれず浮いて見えるため。持ち上げ量は 0.35R で頭打ち（天秤は合わせ目が長いので）
      const lift = Math.min((val.vb - (PAIR_CY - 0.24 * BALL)) * k, R * 0.35);
      pairY = y - lift;
      const yC1 = pairY + (val.vb - PAIR_CY) * k + meshDyC - 3 * k;
      const yL1 = yC1 - (tw / 2 + 1) / val.slope;
      winL = foot + (yL1 - foot) * shut;
      winR = winL;
      winC = foot + (yC1 - foot) * shut;
    }
  }
  // 手を描く（axOf：その側の、手と胸の基準 x）。型（pattern）で、使う絵・置き場所・押しこみ方が替わる。縦は、どの型でも胸の dy に追随（rock だけ、相手側の逆位相を混ぜる）
  const drawHands = (axOf) => {
    const grip = pair(hands.grip, 0);
    const meanGrip = (clamp01(grip[0]) + clamp01(grip[1])) / 2;
    g.globalAlpha *= hands.alpha ?? 1;
    for (const i of [0, 1]) {
      const gr = clamp01(grip[i]);
      let pic = null, dx, dyH;
      if (pattern === 'press') {          // 外側プレス：外側・中段から、締めつけの位相に合わせて、強く内へ
        if (art.handSide) pic = { hand: art.handSide };
        dx = -R * 0.35 + R * PRESS_IN * (0.5 + 0.5 * gr);
        dyH = -R * 0.05;
      } else if (pattern === 'rock') {    // 交互ロッキング：外側グリップ。縦は相手側と逆位相（下の follow）
        if (art.handSide) pic = { hand: art.handSide };
        dx = -R * 0.3 + R * HAND_IN * gr;
        dyH = R * 0.15;
      } else if (pattern === 'drape') {   // 上から押さえ：上のふち。押しこみは小さく、grip の平均へ持続的に寄せる
        if (art.handTop) pic = { hand: art.handTop };
        dx = -R * 0.1 + R * HAND_IN * meanGrip;
        dyH = -R * 0.55;
      } else {                            // lift（現行）：下から持ち上げ。にぎるほど手が上がる
        dx = R * HAND_IN * gr;
        dyH = R * 0.35 - R * 0.22 * gr;
      }
      const follow = pattern === 'rock' ? dy[i] * 0.4 - dy[1 - i] * 0.6 : dy[i];   // rock：自分の dy ×0.4 ＋ 相手の dy ×(−0.6)
      if (pic ? pic.hand : art.hand) fingerSink(g, axOf(i), y + dy[i], R, i ? 1 : -1, gr);
      drawChestHand(g, art, axOf(i), y + follow, R, i ? 1 : -1, { grip: grip[i], dx, dy: dyH, ...(pic ? { pic } : {}) });
    }
  };
  g.save();
  g.globalAlpha *= alpha;
  if (tube) {
    if (shut > 0.02) tubeTopCutout(g, tube, winL, winR, winC);
    else tubeCutout(g, tube, join, Math.min(0, open - tw / 2));
  }
  const whole = hasPair && shut > 0.6;   // はさんだ形の絵 1 枚で描く（旧経路のみ。帯変形が有効なときは useMesh が先に取る）
  const mean = (v) => (v[0] + v[1]) / 2;
  const pairSx = mean(sx) * (1 - 0.03 * clamp01(mean(squeeze)));
  const pairSy = mean(sy) * (1 + 0.02 * clamp01(mean(squeeze)));
  if (art && base && !useMesh) {
    // 2026-12-23：土台（胴体・肩・服）は、動かさない（ユーザーの指摘）。動くのは胸（pair）だけ。pair の伸び縮みの基点は上のふち（y−R）で、
    //   土台との受け渡し帯は、その上にあるため、土台を止めても、つなぎ目は滑らない
    // 2026-12-25（夜3）：帯変形のときは土台を描かない。_mesh 素材は胴体まで含んだ 1 枚絵なので、後ろに旧い土台の絵（谷間つき）が残って二重に見えた（ユーザーの指摘）
    drawChestBase(g, art, cx, y + R * 0.55, R * 4.5 + Math.min(tw, 40));
  }
  if (useMesh) {
    // 2026-12-25：帯変形。符号付き wave と deep をそのまま渡し、形の選択はしない（drawChestPair の新経路）
    // 2026-12-25（夜）：全体の上下・拡縮・傾きは場（chestMeshField）の囲いの内側だけで付ける。ここで絵全体を動かすと、_mesh 素材に含まれる胴体まで動いてしまう（ユーザーの指摘）
    drawChestPair(g, art, cx, pairY, R, {
      meshDrive,
      rot: 0,
      sx: 1, sy: 1, glow: rgba(color, 0.65), glowBlur
    });
    if (hands) drawHands((i) => cx + (i ? 1 : -1) * R);
  } else if (whole) {
    drawChestPair(g, art, cx, y + mean(dy), R, {
      lift: mean(lift), press: mean(press), deep: mean(pair(o.deep, 0)), alt: altV,
      rot: Math.max(-1, Math.min(1, altV)) * 0.02,   // 2026-12-23：左右差で、上体ごと、わずかに傾く（基点は谷間の高さ。なめらかにするのは drawChestPair 側）
      sx: pairSx, sy: pairSy, glow: rgba(color, 0.65), glowBlur
    });
    if (hands) drawHands((i) => cx + (i ? 1 : -1) * R);
  } else if (art) {
    for (const i of [0, 1]) {
      g.save();
      if (shut > 0.6) { g.beginPath(); g.rect(i ? cx : cx - 4000, -4000, 4000, 8000); g.clip(); }   // 合わさった所は、まん中の線まで（切り抜きは、重ねて効く）
      drawChestBreast(g, art, bxOf(i), y + dy[i], R, i ? 1 : -1, { soft: true, press: press[i], lift: lift[i], squeeze: squeeze[i], sx: sx[i], sy: sy[i], glow: rgba(color, 0.65), glowBlur, glossDy: glossDy[i] });
      g.restore();
    }
    if (hands) drawHands(bxOf);
  } else {
    const C = skin ?? { light: '#ffe9e2', mid: '#ffd0c4', shade: '#f0a59c', deep: '#d9807f' };
    for (const i of [0, 1]) {
      const s = i ? 1 : -1;
      const bx = bxOf(i);
      const by = y + dy[i];
      const gr = g.createRadialGradient(bx - R * 0.3, by - R * 0.4, R * 0.06, bx, by, R * 1.04);
      gr.addColorStop(0, C.light);
      gr.addColorStop(0.45, C.mid);
      gr.addColorStop(0.85, C.shade);
      gr.addColorStop(1, C.deep);
      g.fillStyle = gr;
      g.shadowColor = rgba(color, 0.65);
      g.shadowBlur = glowBlur;
      g.beginPath();
      g.ellipse(bx, by, R * sx[i] * (1 + 0.05 * press[i]), R * sy[i] * (1 - 0.06 * press[i]), 0, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(255, 255, 255, 0.55)';
      g.beginPath();
      g.ellipse(bx - s * R * 0.1 - R * 0.22, by - R * 0.55, R * 0.22, R * 0.1, -0.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
  if (tube && alpha > 0.5) { lastBust.cx = cx; lastBust.notch = winC; lastBust.R = R; lastBust.shut = shut; lastBust.stamp += 1; }
  if (!tube) return;
  // 合わさった所：谷間の線（まん中）と、その両わきの、やわらかい影。挟みぐあいが強いほど、濃い
  // 管が、谷間へ入っていく所（参考motion：はさまれた物の根もとは、左右の胸のふくらみの影に沈み、ふくらみの肩に、つやが乗る）
  if (shut > 0.5) {
    const k = alpha * clamp01((shut - 0.5) * 2);
    const deep = R * 0.5;
    g.save();
    g.beginPath();
    tubeTopPath(g, tube, winL, winR, winC);
    g.clip();
    const sh = g.createLinearGradient(0, winC - deep, 0, winC);
    sh.addColorStop(0, 'rgba(70, 12, 44, 0)');
    sh.addColorStop(0.6, `rgba(70, 12, 44, ${0.22 * k})`);
    sh.addColorStop(1, `rgba(70, 12, 44, ${0.62 * k})`);
    g.fillStyle = sh;
    g.fillRect(cx - tw, winC - deep, tw * 2, deep + 2);
    g.restore();
    // ふくらみの肩の、つや（管の両わき。管に押されて、盛り上がった所）
    for (const i of [0, 1]) {
      const s = i ? 1 : -1;
      const hx = cx + s * (tw / 2 + R * 0.2);
      const hy = (i ? winR : winL) + R * 0.12;
      g.save();
      g.globalAlpha *= k * 0.34;
      g.translate(hx, hy);
      g.rotate(s * 0.5);
      g.scale(R * 0.26, R * 0.11);
      const hl = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      hl.addColorStop(0, 'rgba(255, 255, 255, 1)');
      hl.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = hl;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  if (shut > 0.02) {
    const p = clamp01((pinch[0] + pinch[1]) / 2);
    const k = shut * (0.7 + 0.3 * p);
    const yc = pairY + (dy[0] + dy[1]) / 2;
    const y0 = Math.max(tube.y + 4, winC - 3);
    const y1 = yc + R * 0.82;
    if (y1 > y0) {
      g.save();
      g.globalAlpha *= alpha * k;
      // 谷間の線の両わきの、やわらかい影（上下は、薄く消える）
      g.save();
      g.translate(cx, (y0 + y1) / 2);
      g.scale(Math.max(5, Math.min(tw, 44) * 0.2), (y1 - y0) / 2);
      const sh = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      sh.addColorStop(0, 'rgba(70, 12, 44, 0.42)');
      sh.addColorStop(1, 'rgba(70, 12, 44, 0)');
      g.fillStyle = sh;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
      const ln = g.createLinearGradient(0, y0, 0, y1);
      ln.addColorStop(0, 'rgba(70, 12, 44, 0)');
      ln.addColorStop(0.2, 'rgba(70, 12, 44, 0.8)');
      ln.addColorStop(0.85, 'rgba(70, 12, 44, 0.8)');
      ln.addColorStop(1, 'rgba(70, 12, 44, 0)');
      g.strokeStyle = ln;
      g.lineWidth = 1.6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx, y0);
      g.lineTo(cx, y1);
      g.stroke();
      g.restore();
    }
  }
}
