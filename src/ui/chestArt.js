// File: src/ui/chestArt.js
// 学園の子の、胸の演出の絵（2026-12-20。依頼文は docs/fx/chest-prompts.md）。
//   public/assets/fx/chest_<名前>_base.png（768×512：鎖骨と服。胸は無い）・_breast.png（512×512：左の胸 1 つ。右は、裏返して使う）・
//   _breast_press.png（同じ位置の、つぶれた形）・_gloss.png（つやだけ。無くてもよい）。
//   名前：press（化学部長）・pafu（メイド喫茶）・cleavage（魔女）・bosom（狐巫女）・scale（生徒会長）。
//   2026-12-20（2）：形ちがい _breast_lift（持ち上げた）・_breast_squeeze（寄せた）、手 _hand・_hand_grip も読む（無ければ、使わない）。小物 _charm は、胸が管をはさむ形にしてから、使っていない（読まない）。
//   2026-12-20（3）：管をはさんだ形 _pair（1024×768：左右の胸を、押しあわせた形のまま 1 枚に。谷間の線は x = 512・丸みのまん中は (297, 430) と (727, 430)・半径 215）と、
//     形ちがい _pair_lift（こすり上げた）・_pair_press（こすり下ろした）・_pair_alt（左が上・右が下。逆は、裏返す）。胸が管をはさむ 4 人（press・pafu・cleavage・scale）にある。drawChestPair
//   2026-12-23：腕組み _arm（768×256。scale のみ。胸の下で組んで支える。描くのは bustScaleFx）も読む。
//   _breast が読みこめるまで・無いときは null（呼ぶ側は、コードの絵で描く）。
//   胸の絵は、512 の中に、半径 215 の丸みで入っている（まん中 256, 256）。描くときは、その丸みを R に合わせる。
import { fxImg, drawFxMorph } from './fxImages.js';
import { gpuCache } from './gpuReset.js';

const SIZE = 512;
const BALL = 215;   // 絵の中の、胸の丸みの半径
let off = false;

/** 確かめ用：絵を使わず、コードの絵に戻す */
export function chestArtOff(v = true) {
  off = Boolean(v);
}

/** 手の表示（2026-12-23：ユーザーの指示で一時的にオフ。素材と配置コードは残してあるので、戻すときは true にするだけ） */
export const HANDS_ON = false;

const PARTS = { breast: 'breast', base: 'base', press: 'breast_press', lift: 'breast_lift', squeeze: 'breast_squeeze', gloss: 'gloss', hand: 'hand', grip: 'hand_grip', handSide: 'hand_side', handTop: 'hand_top', arm: 'arm', pair: 'pair', pairLift: 'pair_lift', pairPress: 'pair_press', pairAlt: 'pair_alt', pairDeep: 'pair_deep', pairDeepgrip: 'pair_deepgrip', pairWrap: 'pair_wrap', pairMound: 'pair_mound', pairSoft: 'pair_soft', pairFirm: 'pair_firm', pairCloth: 'pair_cloth', pairSkin: 'pair_skin', pairOpen: 'pair_open', pairLean: 'pair_lean', mesh: 'mesh' };   // pair_〜（パターン集。docs/fx/chest-prompts.md 11）：無い子は null のまま（読み込み失敗は無視される）。mesh（_mesh）は帯変形専用の基準絵（同 13 章）：あれば帯変形の基準に最優先で使う
const PAIR = { w: 1024, h: 768, cx: 512, cy: 430 };   // はさんだ形の絵：谷間の線と、丸みのまん中の高さ
const PAIR_PIVOT_Y = 215;   // 伸び縮みの基点（丸みの上のふち）。ここより上を土台との受け渡し帯として、ほぼ動かさない
/** はさんだ形の絵で、たがいちがいの形（_pair_alt）が、片方を上げ下げしている量（丸みの半径の何倍か） */
export const PAIR_ALT = 40 / BALL;

/** @returns {{ breast: object, base: object | null, press: object | null, lift: object | null, squeeze: object | null, gloss: object | null, hand: object | null, grip: object | null, handSide: object | null, handTop: object | null, arm: object | null } | null} */
export function chestArt(name) {
  const art = { _name: name };
  for (const k in PARTS) {
    art[k] = fxImg(`chest_${name}_${PARTS[k]}`);   // ぜんぶ、いっしょに読みはじめる
    if (art[k] && art[k].seamOff === undefined) art[k].seamOff = PAIR_SEAM[`chest_${name}_${PARTS[k]}`] ?? 0;
  }
  return art.breast && !off ? art : null;
}

const c01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ─────────────────────────────────────────────────────────────────────────────
// 2026-12-25：一枚絵の連続変形。設計は DESIGN（変位場）。基準絵 1 枚だけを変位場（chestMeshField）で変形して描く。
//   形の絵（lift／press／alt／deep）は使わない。変位はすべて駆動量（符号付き wave・deep・alt）の連続関数で、
//   しきい値・分岐を持たない＝形の差し替えによるカクつきが構造ごと消える。
// 2026-12-26：描き方を「縦の帯（矩形の切り出し）」から「三角形の網目」へ変更。帯方式は帯ごとの段差で輪郭が階段状になり、
//   実機で「途切れ途切れ」に見えた（ユーザーの指摘）。網目は頂点を隣と共有するので、輪郭も陰影も連続する。
//   あわせて光の下敷き（シルエット）も同じ網目で変形させる：静止した下敷きの上で胸だけが動くと、後ろに絵が残って見えた。
let meshOn = true;
/** 帯変形を使うか（撮影での A/B 比較用。window.__game.chestMesh から切り替える） */
export function chestMeshOn() { return meshOn; }
export function setChestMesh(v = true) { meshOn = Boolean(v); }

/** 変形の調整値（AMP＝滑りの振幅（R の割合）／SIGMA＝接触重み W の広がり（u 単位）／TAU＝摩擦の位相遅れ（秒。中心から端で最大））。
 *   N は場の連続性の物差し（テスト用。描画の網目は COLS×ROWS）。2026-12-26：全体の上下動が目立ち「上下に動いているだけ」に
 *   見えたため（ユーザーの実機指摘）、AMP を下げ、代わりに締め（grip は tubeBust 側）・つぶれ（VOL）・遅れ（TAU）を強めた */
export const CHEST_MESH = { N: 72, BANDS: 3, COLS: 24, ROWS: 16, AMP: 0.075, SIGMA: 0.42, TAU: 0.10, VEL_NORM: 4.5, STRETCH: 0.11, VOL: 0.09, DEEP_SY: 0.035 };

export const PAIR_CY = PAIR.cy;

// 2026-12-26（続き11）：基準絵ごとの谷間の実測（PAIR 座標。素材の絵から実測した）
//   vb：谷間の底の y／slope：谷間の壁の開き（横 ÷ 縦）。管の窓（tubeBust の tubeTopPath）の下のふちを、
//   幾何の決め打ちではなく絵の谷間そのものに合わせるために使う（管が谷間に沈んで見えるように）
//   scale は 2026-12-29 の作り直しで肌の谷間ができた（実測の底は 684）が、利用者の指示で
//   「管は先端だけ見えればよい」とし、窓の底は谷間の実底でなく先端ののぞく位置（473）に置く。
//   絵の持ち上げ（lift）は上限 0.35R で頭打ちのため、この値でも絵の位置は変わらない
export const CHEST_VALLEY = {
  cleavage: { vb: 445, slope: 0.66 },
  pafu: { vb: 472, slope: 1.3 },
  press: { vb: 474, slope: 0.45 },
  scale: { vb: 473, slope: 0.5 }
};

/**
 * 変位場の評価（純粋関数。テストから直接呼べる）。u ∈ [−1, 1]（0 が谷間）、v ∈ [0, 1]（0 が基点＝上のふち、1 が下端）。
 *   drive: { waveAt(side01, delaySec) | null, wave: [左, 右], deep, alt, shut, R, sigma }
 *   返り値: { dy, dx（px）, sy（帯の縦の伸び縮み）, wF（帯の横の広がり。体積保存で sy の縦分と連動）, sD, W }
 *   体積保存: 押しつけ（s>0）で縦が縮む分だけ横が広がり、持ち上げ（s<0）で縦が伸びる分だけ横が狭まる（wF ≒ 1／(volH・stretch)）。
 *   摩擦遅れ: 中心（u=0）が先に動き、外側ほど τ·|u| 秒遅れた波で引っ張られる。
 */
export function chestMeshField(u, v, d) {
  const M = CHEST_MESH;
  const sigma = d.sigma || M.SIGMA;
  const W = Math.exp(-((u / sigma) ** 2));                       // 接触重み：管のまわり（中央）ほど強く引っ張られる
  const delay = M.TAU * Math.abs(u);                             // 摩擦の位相遅れ（秒）
  const b = (u + 1) / 2;                                         // 左右の波の混ぜぐあい（左端 0 → 右端 1）
  const sAt = (dl) => {
    if (d.waveAt) { const l = d.waveAt(0, dl); const r = d.waveAt(1, dl); return l + (r - l) * b; }
    const w = d.wave || [0, 0]; return w[0] + (w[1] - w[0]) * b;
  };
  const sD = sAt(delay);                                         // 遅れた波（この場所の肌が感じる波）
  const hh = 0.04;
  const vel = (sAt(Math.max(0, delay - hh)) - sAt(delay + hh)) / (2 * hh);   // 波の時間微分（遅れの向きを戻す）
  const vN = Math.max(-1, Math.min(1, vel / M.VEL_NORM));        // 速さの正規化（−1〜1）
  const shut = d.shut ?? 1;
  const deep = d.deep || 0;
  // 2026-12-26（続き12）：影響範囲の囲い E を、丸みの円盤そのもの基準に作り替えた。
  //   旧い囲い（楕円距離・落ち際が緩い）と質量の縦の落ち際（MV）では、胴体が実際には動いていた：
  //   (1) 横ずれ dxVol が囲いの外にあり、(2) 縦の伸び sy の積み上げが胴体の帯まで届き、
  //   (3) bump の裾と緩い落ち際で腰・服の横線が数 px 波打っていた（実機の位相差で胴体の帯の
  //   24〜35% の画素が動いていることを実測。利用者の指摘「胴体がぐにゃぐにゃ動く」が正しかった）。
  //   新しい囲い：近いほうの丸みの中心（|u|=0.42, yU=0.84）からの距離を丸みの半径 0.42 で割った dB で、
  //   dB 0.95 までは全開、1.30 で完全に 0。場の全ての項（滑り・質量・体積・grip・横ずれ）に掛け、
  //   描画側（meshVerts）でも積み上げぶんを同じ囲いで絞るので、丸みの外は構造として動かない
  const yU = 0.42 + 1.08 * v;                                    // v を、絵全体の縦（u と同じ物差し。全体 1.5）へ直した位置
  const dB = Math.hypot(Math.abs(u) - 0.42, yU - 0.84) / 0.42;
  const et = Math.max(0, Math.min(1, (dB - 0.95) / 0.35));
  const E = 1 - et * et * (3 - 2 * et);
  // 胸そのものの揺れ（質量の移動）の受け口。丸みの中心まわりの bump で、駆動側（Jiggle）の dy・sx・sy を受ける。
  //   谷間の滑りだけでは胸全体の「ふるん」が無かった（ユーザーの指摘）。効く範囲は囲い E で丸みの中に閉じる
  const wL = Math.exp(-(((u + 0.42) / 0.46) ** 2) - (((yU - 0.84) / 0.34) ** 2));
  const wR = Math.exp(-(((u - 0.42) / 0.46) ** 2) - (((yU - 0.84) / 0.34) ** 2));
  const wDen = Math.max(1, wL + wR);
  const dyMass = d.dyM ? (d.dyM[0] * wL + d.dyM[1] * wR) / wDen * E : 0;
  const syMass = d.syM ? 1 + ((d.syM[0] - 1) * wL + (d.syM[1] - 1) * wR) / wDen * E : 1;
  const gv = Math.min(1, v / 0.25);                              // 基点（v=0）の受け渡し帯は動かさない：縦・横の係数は v とともに効いてくる
  const wMix = 0.35 + 0.65 * W;                                  // 体積の連動は、接触の強い所ほど強い
  const volH = 1 + (-M.VOL * sD - M.DEEP_SY * deep) * wMix * shut * gv * E;   // 縦の係数：押しつけで縮み、持ち上げで伸びる。沈み（deep）でも少し平たく
  const stretch = 1 + M.STRETCH * vN * W * shut * gv * E;        // 動いている向きへの伸び（Jiggle の stretch と同じ発想）
  const sq = v > 0.75 ? (v - 0.75) / 0.25 : 0;
  const squash = 1 - 0.06 * Math.max(0, sD) * sq * sq * shut * E;   // 下端のつぶれ（底で止まる拍。囲いの内側だけ）
  const sy = volH * stretch * squash * syMass;
  const wF = 1 / (volH * stretch);                               // 横の広がり（面積保存：縦の逆数）
  const R = d.R || 1;
  const altC = Math.max(-1, Math.min(1, d.alt || 0));
  const altT = Math.max(0, Math.min(1, (Math.abs(u) - 0.5) / 0.5));
  const altFade = 1 - altT * altT * (3 - 2 * altT);
  const altShape = Math.max(-1.2, Math.min(1.2, u / 0.6)) * Math.min(1, v / 0.39) * altFade;   // たがいちがい：丸みのまん中（|u|≒0.42）で効きが 7 割の、せん断。2026-12-26：外側（|u|>0.55）では落とす（囲いの落ち際と重なると、丸みの外の斜面で場の勾配が急になりすぎたため。帯変形の実駆動では alt は 0）
  const dy = (M.AMP * R * sD * W * Math.pow(v, 0.7) + altC * R * PAIR_ALT * altShape + deep * R * 0.03 * v) * shut * E + dyMass;
  const halfW = PAIR.cx * (R / BALL);
  const dxVol = u * (wF - 1) * halfW * (0.35 + 0.65 * v) * E * Math.exp(-(((Math.abs(u) - 0.42) / 0.55) ** 2));        // 体積保存ぶんの横ずれ（2026-12-26：囲いの外だったのを内側へ。胴体の横揺れの主因の 1 つだった。あわせて丸みの中心まわりに窓を絞り、端ほど効かせない）
  const dxMass = d.sxM ? ((d.sxM[0] - 1) * (u + 0.42) * wL + (d.sxM[1] - 1) * (u - 0.42) * wR) / wDen * halfW * E : 0;   // 揺れの横のつぶれ（丸みの中心まわり。囲い E の内側だけ）
  // 2026-12-25（夜）：はさむ力（grip）。基準絵は「寄せていない中立の形」なので、そのままでは管が谷間に乗っているだけで、はさまって見えない（ユーザーの指摘）。
  //   内がわを中心へ寄せる。中心（u=0）では 0 から立ち上がる ramp にする：両側から寄せた分は、まん中の肉が圧縮されて受け止める（＝谷間が閉じる）。
  //   立ち上がりの幅 uc は寄せ量に比例させ、帯が裏返らない範囲に収める。外側は 0.55 で 0 へ落とす。押しつけの拍（sD>0）で少し強まる（離す拍でも接触は保つ）
  const gripPx = (d.grip || 0) * (0.85 + 0.15 * sD);
  const uc = Math.max(0.02, 1.6 * gripPx / halfW);
  const ramp = Math.abs(u) / (Math.abs(u) + uc);
  const gt = Math.max(0, Math.min(1, (0.55 - Math.abs(u)) / 0.25));
  const gShape = gt * gt * (3 - 2 * gt);
  const dxGrip = -Math.sign(u) * gripPx * ramp * gShape * E;
  const dx = dxVol + dxGrip + dxMass;                            // 横ずれの合計（描画側は、この値で帯の境目を置く）
  return { dy, dx, sy, wF, sD, W, E };
}

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/**
 * 傾き（rot）の平滑（2026-12-25：DESIGN §4-1。コマ数依存の 0.35 固定をやめ、実時間の exp 型にした。
 *   描画のたびに前の値から寄せるのは同じだが、寄せぐあいが経過時間で決まるので、フレームレートで動きが変わらない）
 */
function smoothRot(art, rot) {
  const t = nowMs();
  const dt = Math.min(0.05, Math.max(0, (t - (art._rotSmT ?? t)) / 1000));
  art._rotSmT = t;
  const prev = art._rotSm || 0;
  const r = prev + (rot - prev) * (1 - Math.exp(-dt * 14));
  art._rotSm = r;
  return r;
}

const meshSrcs = gpuCache(new Map());

/** 変形用の描画元（基準絵を 1024 幅までに縮めたキャンバス。表示は最大でも 800px ほどなので十分で、三角形ごとの描画が軽くなる） */
function meshSrc(base) {
  let e = meshSrcs.get(base.im);
  if (e) return e;
  if (typeof document === 'undefined') return null;
  const iw = base.w || PAIR.w;
  const ih = base.h || PAIR.h;
  const w = Math.min(1024, iw);
  const h = Math.round(ih * (w / iw));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(base.im, 0, 0, w, h);
  e = { cv, w, h, sils: {} };
  meshSrcs.set(base.im, e);
  return e;
}

/** glow 用：描画元を単色化したシルエット（色ごとに 1 回だけ作る） */
function meshSilhouette(base, color) {
  const e = meshSrc(base);
  if (!e) return null;
  if (e.sils[color]) return e.sils[color];
  const cv = document.createElement('canvas');
  cv.width = e.w; cv.height = e.h;
  const c = cv.getContext('2d');
  c.drawImage(e.cv, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, cv.width, cv.height);
  e.sils[color] = cv;
  return cv;
}

/**
 * 変形の網目の頂点（cols×rows）。頂点ごとに場（chestMeshField）の dx・dy を受け、縦の伸び（sy）は列ごとに積み上げる
 *   （帯方式の tops と同じ考え方。ただし頂点は隣の三角形と共有するので、境目で段にならない）。
 *   pad：中心から外へ広げる量（下敷きシルエットの、はみ出し分）。
 */
/**
 * 描画側の門（2026-12-26・続き12）：頂点の変位のうち、積み上げ（S）と横ずれ（dx）に掛ける最終の絞り。
 *   場の囲い E（0.95→1.30）だけでは、丸みの下端直下の帯（アンダーバスト〜腰）に積み上げの残りが
 *   数 px 届いて服が波打った（実測で確認）。門は丸みの半径の 0.80 から落とし始め、1.05 で完全に 0 にする：
 *   丸みの外周から少し外側でもう止まる。grip や体積の横ずれは dB の小さい所（谷間・丸みの中心）に
 *   効くので、門で絞っても挟む動きは落ちない。テストから直接呼べるよう export する
 */
export function meshGate(u, v) {
  const yU = 0.42 + 1.08 * v;
  const dB = Math.hypot(Math.abs(u) - 0.42, yU - 0.84) / 0.42;
  const t = Math.max(0, Math.min(1, (dB - 0.80) / 0.25));
  return 1 - t * t * (3 - 2 * t);
}

function meshVerts(base, srcW, srcH, R, drive, cols, rows, pad) {
  const k = R / BALL;
  const iw = base.w || PAIR.w;
  const ih = base.h || PAIR.h;
  const pivotImg = PAIR_PIVOT_Y * (ih / PAIR.h);
  const comp = -(base.seamOff || 0) * k;
  const destW = PAIR.w * k;
  const destH = PAIR.h * k;
  const rowH = destH / rows;
  const cx0 = 0;
  const cy0 = (PAIR.cy - PAIR_PIVOT_Y) * k;
  const verts = [];
  for (let j = 0; j <= rows; j++) {
    const imgY = (j / rows) * ih;
    const fv = Math.max(0, Math.min(1, (imgY - pivotImg) / (ih - pivotImg)));
    const row = [];
    for (let i = 0; i <= cols; i++) {
      const u = (i / cols) * 2 - 1;
      const f = chestMeshField(u, fv, drive);
      const gate = meshGate(u, fv);
      row.push({ sx: (i / cols) * srcW, syPx: (j / rows) * srcH, x: -PAIR.cx * k + comp + (i / cols) * destW + f.dx * gate, dy: f.dy, sy: f.sy, gate });
    }
    verts.push(row);
  }
  for (let i = 0; i <= cols; i++) {
    let yAcc = -PAIR_PIVOT_Y * k;
    let baseY = -PAIR_PIVOT_Y * k;
    for (let j = 0; j <= rows; j++) {
      const vt = verts[j][i];
      // 縦の伸びの積み上げ（S）は、門（gate）で絞ってから足す。積み上げをそのまま下まで引くと、
      //   胸の伸び縮みの合計ぶん胴体全体が上下に汲み上げられて「胴体がぐにゃぐにゃ動く」見え方に
      //   なった（実測で確認）。門の外（gate=0）では S が落ち、頂点は元の位置に exactly 戻る
      const S = yAcc - baseY;
      vt.y = baseY + S * vt.gate + vt.dy;
      if (pad) {
        const px = vt.x - cx0, py = vt.y - cy0;
        const len = Math.hypot(px, py) || 1;
        vt.x += (px / len) * pad;
        vt.y += (py / len) * pad;
      }
      if (j < rows) { yAcc += rowH * (vt.sy + verts[j + 1][i].sy) / 2; baseY += rowH; }
    }
  }
  return verts;
}

/** 三角形 1 枚を、元の絵の対応する三角形から affine で写して描く（dest は境目のすき間防止に少しだけ広げる） */
function meshTri(g, img, a, b, c, grow) {
  const denom = (b.sx - a.sx) * (c.syPx - a.syPx) - (c.sx - a.sx) * (b.syPx - a.syPx);
  if (!denom) return;
  let ax = a.x, ay = a.y, bx = b.x, by = b.y, cx = c.x, cy = c.y;
  if (grow) {
    const gx = (ax + bx + cx) / 3, gy = (ay + by + cy) / 3;
    const push = (x, y) => { const dx = x - gx, dy = y - gy; const l = Math.hypot(dx, dy) || 1; return [x + (dx / l) * grow, y + (dy / l) * grow]; };
    [ax, ay] = push(ax, ay); [bx, by] = push(bx, by); [cx, cy] = push(cx, cy);
  }
  const A = ((bx - ax) * (c.syPx - a.syPx) - (cx - ax) * (b.syPx - a.syPx)) / denom;
  const B = ((by - ay) * (c.syPx - a.syPx) - (cy - ay) * (b.syPx - a.syPx)) / denom;
  const C = ((cx - ax) * (b.sx - a.sx) - (bx - ax) * (c.sx - a.sx)) / denom;
  const D = ((cy - ay) * (b.sx - a.sx) - (by - ay) * (c.sx - a.sx)) / denom;
  const E = ax - A * a.sx - C * a.syPx;
  const F = ay - B * a.sx - D * a.syPx;
  g.save();
  g.beginPath();
  g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy);
  g.closePath();
  g.clip();
  g.transform(A, B, C, D, E, F);
  g.drawImage(img, 0, 0);
  g.restore();
}

function meshPass(g, img, verts, cols, rows, grow) {
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = verts[j][i], b = verts[j][i + 1], c = verts[j + 1][i], d = verts[j + 1][i + 1];
      meshTri(g, img, a, b, c, grow);
      meshTri(g, img, b, d, c, grow);
    }
  }
}

/**
 * 基準絵 1 枚を網目変形で描く（drawChestPair の新経路）。呼び出し側で translate（基点）・scale まで済ませた座標で描く。
 *   2026-12-26：帯（矩形）方式は輪郭が階段状になるため、三角形の網目に替えた（ユーザーの実機指摘「途切れ途切れ」）。
 *   光の下敷き（シルエット）も同じ場で変形させて一緒に動かす：止まった下敷きの上で胸が動くと、後ろに絵が残って見えた。
 */
function drawChestPairMesh(g, base, R, { glow = null, glowBlur = 10, drive }) {
  const src = meshSrc(base);
  if (!src) return;
  const M = CHEST_MESH;
  if (glow) {
    const sil = meshSilhouette(base, glow);
    if (sil) {
      for (const [padMul, al] of [[0.55, 0.30], [1, 0.25]]) {
        const verts = meshVerts(base, src.w, src.h, R, drive, 12, 8, glowBlur * padMul);
        g.save();
        g.globalAlpha *= al;
        meshPass(g, sil, verts, 12, 8, 0.8);
        g.restore();
      }
    }
  }
  const verts = meshVerts(base, src.w, src.h, R, drive, M.COLS, M.ROWS, 0);
  meshPass(g, src.cv, verts, M.COLS, M.ROWS, 0.7);
}

/**
 * 左右の胸を、はさんだ形のまま 1 枚で描く（art.pair があるとき）。(cx, y)：谷間の線と、丸みのまん中の高さ。R：丸みの半径。
 *   lift：こすり上げた形・press：こすり下ろした形（0〜1）／alt：たがいちがい（-1〜1。＋：左が上・右が下。−：その逆＝裏返し）。いちばん強いもの 1 つへ替わる
 */
const pairFormMemo = new WeakMap();   // 形の奪い合いの、前の勝者（子ごと）。僅差の行ったり来たりで、絵がパッと切り替わるのを防ぐ
/** 谷間の線の、絵のまん中（x=512）からのずれ（px。2026-12-23 実測。ずれた絵は、描くときに逆へ寄せて、管と谷間を合わせる。メイドの lean は +65 で、管から谷間が外れて見えた） */
const PAIR_SEAM = { chest_pafu_pair_lean: 65, chest_scale_pair: -22, chest_scale_pair_alt: -22, chest_scale_pair_lift: -21, chest_scale_pair_press: -23, chest_scale_pair_cloth: 19, chest_scale_pair_deep: 23 };
export function drawChestPair(g, art, cx, y, R, { lift = 0, press = 0, alt = 0, deep = 0, sx = 1, sy = 1, glow = null, glowBlur = 10, rot = 0, meshDrive = null } = {}) {
  const k = R / BALL;
  // 2026-12-23：パターン集の割り当て。体つきの形（deepgrip・wrap・mound・soft・firm・cloth・skin）があれば、それが基準の形。lean は たがいちがい（alt）、open は こすり下ろし（press）の代わり
  //   子ごとに固定の指定があれば、それを最優先にする（cleavage は skin：deepgrip・mound もあるが、ユーザーが skin を選んだ。2026-12-23）
  const PAIR_BASE_FIXED = { cleavage: 'pairSkin' };
  const fixedBase = PAIR_BASE_FIXED[art._name] ? art[PAIR_BASE_FIXED[art._name]] : null;
  const pairBase = fixedBase || art.pairDeepgrip || art.pairWrap || art.pairMound || art.pairSoft || art.pairFirm || art.pairCloth || art.pairSkin || art.pair;
  // 2026-12-25：帯変形専用の基準絵（_mesh）があれば、それを最優先にする（位置は実測で規格にそろえてあるので、谷間のずれ補正は 0 のまま）
  const meshBase = (art.mesh && art.mesh.im) ? art.mesh : pairBase;
  // 2026-12-25：帯変形（新経路）。基準絵は一度だけ決めて替えない。形の絵は描画に使わず、動きは全部、変位場（chestMeshField）で付ける
  if (meshOn && meshDrive && meshBase && meshBase.im) {
    g.save();
    g.translate(cx, y - R);
    if (rot) {
      const r = smoothRot(art, rot);
      g.translate(0, R * 0.5);
      g.rotate(r);
      g.translate(0, -R * 0.5);
    }
    g.scale(sx, sy);
    drawChestPairMesh(g, meshBase, R, { glow, glowBlur, drive: meshDrive });
    g.restore();
    return;
  }
  const pairPressE = art.pairOpen || art.pairPress;
  const pairAltE = art.pairLean || art.pairAlt;
  let form = null;
  let p = 0;
  for (const [im, v] of [[pairPressE, press], [art.pairLift, lift], [pairAltE, Math.abs(alt)]]) {
    if (im && v > p) { form = im; p = c01(v); }
  }
  // 2026-12-23：僅差（0.12 以内）なら、前の形を保つ。press と alt が競る所で、形がコマごとに切り替わってカクつくのを止める
  const memo = pairFormMemo.get(art);
  if (memo && form && memo !== form) {
    const mv = memo === pairPressE ? press : memo === art.pairLift ? lift : Math.abs(alt);
    if (mv > 0.01 && p - c01(mv) < 0.12) { form = memo; p = c01(mv); }
  }
  if (form) pairFormMemo.set(art, form);
  // 2026-12-20（14）：沈みきった形 _pair_deep（下で止まっているあいだ、こすり下ろした形から、じわっと替わる）。絵が無ければ、こすり下ろした形のまま、少し平たく
  let base = pairBase;
  const d = c01(deep);
  if (d > 0.01 && form === pairPressE && art.pairDeep) { base = pairPressE; form = art.pairDeep; p = d * c01(press * 2); }
  else if (d > 0.01) { sx *= 1 + 0.03 * d; sy *= 1 - 0.035 * d; }
  g.save();
  // 基点は、丸みのまん中ではなく上のふち（画像 y=215／画面では y-R）。変形しても受け渡し帯が滑らず、伸び縮みは下へ逃げる
  g.translate(cx, y - R);
  if (rot) {
    // 傾きは、谷間の高さを基点に（管との接点が滑らない）。平滑は実時間の exp 型（smoothRot。2026-12-25）
    const r = smoothRot(art, rot);
    g.translate(0, R * 0.5);
    g.rotate(r);
    g.translate(0, -R * 0.5);
  }
  g.scale(sx, sy);
  if (glow) {
    g.shadowColor = glow;
    g.shadowBlur = glowBlur;
  }
  drawFxMorph(g, base, form, p, (m) => {
    const flip = m === pairAltE && alt < 0;
    const comp = (m.seamOff || 0) * k * (flip ? 1 : -1);   // 谷間の線が、管のまん中に来るように寄せる（裏返した形は、ずれも逆になる）
    if (comp) g.translate(comp, 0);
    if (flip) g.scale(-1, 1);
    g.drawImage(m.im, -PAIR.cx * k, -PAIR_PIVOT_Y * k, PAIR.w * k, PAIR.h * k);
    if (flip) g.scale(-1, 1);
    if (comp) g.translate(-comp, 0);
    g.shadowBlur = 0;
  });
  g.restore();
}

/**
 * 胸を 1 つ描く。(bx, by)：丸みのまん中。R：丸みの半径。side：-1 左（絵のまま）・1 右（裏返し）。
 *   press：つぶれぐあい 0〜1（_breast_press へ、なめらかに替わる）。sx・sy：ゆれの伸び縮み。
 *   glow：ふちの光の色（無ければ光らせない）。glossDy：つやを、少し遅らせる量（px）
 */
export function drawChestBreast(g, art, bx, by, R, side, { press = 0, lift = 0, squeeze = 0, soft = false, softIn = false, sx = 1, sy = 1, glow = null, glowBlur = 10, gloss = 1, glossDy = 0 } = {}) {
  const S = (R / BALL) * SIZE;
  // 形ちがい：つぶれた・持ち上げた・寄せた、のうち、いちばん強いもの 1 つへ替わる
  let form = null;
  let p = 0;
  for (const [im, v] of [[art.press, press], [art.lift, lift], [art.squeeze ?? art.press, squeeze]]) {
    if (im && v > p) { form = im; p = c01(v); }
  }
  const pic = (img) => (soft || softIn ? softTop(img, art.breast, soft, softIn) : img.im);
  g.save();
  g.translate(bx, by);
  g.scale((side > 0 ? -1 : 1) * sx, sy);
  const a0 = g.globalAlpha;
  if (glow) {
    g.shadowColor = glow;
    g.shadowBlur = glowBlur;
  }
  // もとの形 → つぶれた形：まん中あたりでは、両方を濃く重ねる（うしろが透けない）
  drawFxMorph(g, art.breast, form, p, (m) => {
    g.drawImage(pic(m), -S / 2, -S / 2, S, S);
    g.shadowBlur = 0;
  });
  if (art.gloss && gloss > 0.01) {
    g.globalAlpha = a0 * c01(gloss);
    // 2026-12-23：つやも、形といっしょに動く（押し下げで横にのび、持ち上げで縦にのびる。参考の見直しから）
    g.save();
    g.translate(0, glossDy / (sy || 1));
    g.scale(1 + 0.06 * press - 0.04 * lift, 1 - 0.04 * press + 0.06 * lift);
    g.drawImage(art.gloss.im, -S / 2, -S / 2, S, S);
    g.restore();
  }
  g.restore();
}

const softTops = gpuCache(new Map());

/**
 * 胸の絵の、上のふちを、薄く消したもの（soft）。届いた絵は、ふちを一周、線で囲んだ卵の形なので、そのまま土台に重ねると、
 *   別の物を貼ったように見える。上の 3 割を消すと、線が無くなって、胸もとの肌・服へ、なだらかにつながる。
 *   消す範囲は、もとの形（ref）の絵のある範囲で決める（形ちがいと、同じ所で消えるように）
 */
function softTop(img, ref, top = true, inner = false) {
  let per = softTops.get(img.im);
  if (!per) softTops.set(img.im, (per = {}));
  const key = (top ? 't' : '') + (inner ? 'i' : '');
  let cv = per[key];
  if (cv) return cv;
  if (typeof document === 'undefined') return img.im;
  cv = document.createElement('canvas');
  cv.width = img.w;
  cv.height = img.h;
  const c = cv.getContext('2d');
  c.drawImage(img.im, 0, 0);
  c.globalCompositeOperation = 'destination-in';
  if (top) {
    const y0 = ref.box.y0;
    const m = c.createLinearGradient(0, y0, 0, y0 + (ref.box.y1 - y0) * 0.34);
    m.addColorStop(0, 'rgba(0, 0, 0, 0)');
    m.addColorStop(0.35, 'rgba(0, 0, 0, 0.3)');
    m.addColorStop(1, 'rgba(0, 0, 0, 1)');
    c.fillStyle = m;
    c.fillRect(0, 0, img.w, img.h);
  }
  if (inner) {   // 内がわ（画像の右）の、まっすぐな切り口を、薄く消す（左右の胸のあいだに、物をはさむ子。2026-12-20（4））
    const x1 = ref.box.x1;
    const m = c.createLinearGradient(x1 - (x1 - ref.box.x0) * 0.3, 0, x1, 0);
    m.addColorStop(0, 'rgba(0, 0, 0, 1)');
    m.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = m;
    c.fillRect(0, 0, img.w, img.h);
  }
  per[key] = cv;
  return cv;
}

const softHands = gpuCache(new Map());

/** 手の絵の、手首の切り口（画像の左・下のふち）を、薄く消したもの */
function softHand(img) {
  let cv = softHands.get(img.im);
  if (cv) return cv;
  if (typeof document === 'undefined') return img.im;
  cv = document.createElement('canvas');
  cv.width = img.w;
  cv.height = img.h;
  const c = cv.getContext('2d');
  c.drawImage(img.im, 0, 0);
  c.globalCompositeOperation = 'destination-in';
  for (const [x1, y1] of [[img.w * 0.16, 0], [0, -img.h * 0.14]]) {
    const m = x1 ? c.createLinearGradient(0, 0, x1, 0) : c.createLinearGradient(0, img.h, 0, img.h + y1);
    m.addColorStop(0, 'rgba(0, 0, 0, 0)');
    m.addColorStop(1, 'rgba(0, 0, 0, 1)');
    c.fillStyle = m;
    c.fillRect(0, 0, img.w, img.h);
  }
  softHands.set(img.im, cv);
  return cv;
}

/**
 * 胸を支える手を描く（胸の絵と、同じ位置合わせ。胸の左下に添える）。胸のあとに呼ぶ。
 *   grip：にぎりぐあい 0〜1（_hand_grip へ替わる）。dx・dy：胸に対して、手をずらす量（px。side が 1 のとき、dx は裏返る）
 *   pic：{ hand, grip }（2026-12-23。手の位置のパターンで使う絵を選ぶ。渡すと art.hand／art.grip の代わりに使う。grip が無ければ、形は替わらない）
 */
export function drawChestHand(g, art, bx, by, R, side, { grip = 0, dx = 0, dy = 0, scale = 1, rot = 0, pic = null } = {}) {
  if (!HANDS_ON) return false;
  const handIm = pic ? pic.hand : art.hand;
  if (!handIm) return false;
  const gripIm = pic ? (pic.grip ?? null) : art.grip;
  const S = (R / BALL) * SIZE * scale;
  const p = gripIm ? c01(grip) : 0;
  g.save();
  g.translate(bx, by);
  g.scale(side > 0 ? -1 : 1, 1);
  if (rot) g.rotate(rot);
  drawFxMorph(g, handIm, gripIm, p, (m) => g.drawImage(softHand(m), -S / 2 + dx, -S / 2 + dy, S, S));
  g.restore();
  return true;
}

const softBases = gpuCache(new Map());

/** 土台の絵の、左右と下のふちを、薄く消したもの（四角い切り口が見えないように。いちど作って覚える） */
function softBase(base) {
  let cv = softBases.get(base.im);
  if (cv) return cv;
  if (typeof document === 'undefined') return base.im;
  const w = base.w;
  const h = base.h;
  cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  c.drawImage(base.im, 0, 0);
  c.globalCompositeOperation = 'destination-in';
  const side = c.createLinearGradient(0, 0, w, 0);
  side.addColorStop(0, 'rgba(0, 0, 0, 0)');
  side.addColorStop(0.14, 'rgba(0, 0, 0, 1)');
  side.addColorStop(0.86, 'rgba(0, 0, 0, 1)');
  side.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = side;
  c.fillRect(0, 0, w, h);
  const down = c.createLinearGradient(0, 0, 0, h);
  down.addColorStop(0, 'rgba(0, 0, 0, 0)');
  down.addColorStop(0.2, 'rgba(0, 0, 0, 1)');
  down.addColorStop(0.8, 'rgba(0, 0, 0, 1)');
  down.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = down;
  c.fillRect(0, 0, w, h);
  softBases.set(base.im, cv);
  return cv;
}

/**
 * 土台（鎖骨と服）を描く。(cx, bottom)：下のふちのまん中。W：幅（高さは 2/3）。左右・上下のふちは、薄く消える
 *   sx・sy・pivot（画面座標 { x, y }）：任意。渡すと、その基点を動かさずに土台も伸び縮みさせる（はさんだ形の絵と連動させるため）
 */
export function drawChestBase(g, art, cx, bottom, W, { sx = 1, sy = 1, pivot = null } = {}) {
  if (!art.base) return false;
  const H = (W * art.base.h) / art.base.w;
  const img = softBase(art.base);
  if (pivot && (sx !== 1 || sy !== 1)) {
    g.save();
    g.translate(pivot.x, pivot.y);
    g.scale(sx, sy);
    g.translate(-pivot.x, -pivot.y);
    g.drawImage(img, cx - W / 2, bottom - H, W, H);
    g.restore();
  } else {
    g.drawImage(img, cx - W / 2, bottom - H, W, H);
  }
  return true;
}

let scratch = null;

/**
 * 小さな別の面に描いてから、貼る（下のふちを薄く消す・まるく切りぬく、など、うしろを透かす仕上げのため）。
 *   paint(c)：別の面に描く（座標は、画面と同じ）。node のテストなど、面を作れない所では false（呼ぶ側は、コードの絵で描く）
 */
export function chestLayer(g, x0, y0, w, h, paint) {
  if (typeof document === 'undefined') return false;
  if (!(w > 0 && h > 0)) return true;
  const m = g.getTransform?.();
  const k = m ? Math.min(3, Math.max(1, Math.hypot(m.a, m.b))) : 1;
  const W = Math.ceil(w * k);
  const H = Math.ceil(h * k);
  scratch ??= document.createElement('canvas');
  if (scratch.width < W) scratch.width = W + 32;
  if (scratch.height < H) scratch.height = H + 32;
  const c = scratch.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, scratch.width, scratch.height);
  c.save();
  c.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  paint(c);
  c.restore();
  g.drawImage(scratch, 0, 0, W, H, x0, y0, w, h);
  return true;
}
