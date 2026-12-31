// File: src/ui/glScene.js
// 壁などの面を、GPU（WebGL2）でまとめて描く（2026-12-04。描画を WebGL へ移す 3 歩目。docs/webgl-plan.md）
//   面ごとに 2D へ貼ると遅い（貼るたびに GPU が止まる）。なので、描く面を「ためて」おき、2D の絵（キャラ・演出）を描く直前にだけ、
//   ためた面を GPU で 1 回描いて、2D の画面へ 1 回で貼る（flush）。1 フレームに貼るのは、キャラのいる行の数くらい。
//   面の絵（cached の絵）は、大きな 1 枚の絵（アトラス）に 1 度だけ送り、あとは場所だけ使う。
//   点は、画面の座標（論理ピクセル）と奥行き w（persp.ground の z。遠近で正しく絵を貼るため。画面に平らな四角は 1）で渡す。
//   色：c = [r, g, b, a]（0〜1。絵の色に掛ける。a は透明度）。影（乗算）は、絵に影の色を掛けて表す。
//   使えないとき（WebGL2 が無い・文脈が失われた）は begin が false を返す（呼び出し側が 2D で描く）
//   穴ともや（2026-12-24。ui/wallMelt.js）：
//     穴　＝ キャラの手前の壁は、マスごとに薄くせず、不透明のまま描いて、キャラのまわりの楕円の中だけを、点ごとに溶かす（glHoles）
//     もや ＝ 床の終わりに近い面は、透明にせず、もやの色へ溶かす（glFx の fog。色は glHoles の 2 つめ）
//     面の行と種類は、glFx(行, 種類, もや) で決めてから積む（行が -1000 なら、穴を受けない）
//   切る高さ（2026-12-25。地下）：glClipBelow(画面の y) のあとに積む面は、その高さより下（手前の床に隠れる所）を描かない
export const HOLES = 16;       // 穴の数の上限（シェーダーの配列の大きさ）
export const HOLE_IN = 0.5;   // 楕円の、まん中からこの割合までは、すっかり溶ける。そこから縁へ、なめらかに戻る
const VS = `#version 300 es
in vec3 aPos;      // 画面の x, y（論理ピクセル）と w
in vec2 aUv;       // 絵の中の座標（ピクセル。くり返すときは、絵の大きさを超える）
in vec4 aRect;     // アトラスの中の、絵の場所（x, y, w, h）
in vec4 aCol;
in vec4 aFx;       // 行（-1000 なら、穴を受けない）・種類（0 壁、0.25 薄い壁、1 置き物、1＋高さ 高い床・段。ui/wallMelt.js の topKind）・もや（0〜1）・切る高さ（論理の y。これより下は描かない）
uniform vec2 uView;   // 論理の幅・高さ
out vec2 vUv;
flat out vec4 vRect;
out vec4 vCol;
flat out vec4 vFx;
void main() {
  float w = max(aPos.z, 0.0001);
  vec2 ndc = vec2(aPos.x / uView.x * 2.0 - 1.0, 1.0 - aPos.y / uView.y * 2.0);
  gl_Position = vec4(ndc * w, 0.0, w);
  vUv = aUv;
  vRect = aRect;
  vCol = aCol;
  vFx = aFx;
}`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
in vec2 vUv;
flat in vec4 vRect;
in vec4 vCol;
flat in vec4 vFx;
uniform vec3 uPx;               // 画面の 1 点 → 論理の座標（横・縦の倍率、論理の高さ）
uniform vec4 uHoleA[${HOLES}];  // 穴：中心 x, y、1/横の半径, 1/縦の半径
uniform vec4 uHoleB[${HOLES}];  // 穴：効きはじめる行、行の数、強さ、種類（0 壁だけ、1 置き物だけ、2＋足もとの高さ/64 どれでも、3 薄い壁だけ）
uniform int uHoles;
uniform vec3 uFog;              // もやの色（地面の近く）
uniform vec3 uFogTop;           // もやの色（空のまん中）
uniform vec3 uFogUp;            // もやの色（画面の上の端。空の、いちばん高い所）
uniform vec2 uFogY;             // 画面の高さ：地平（uFog）・空のまん中（uFogTop）。そこから画面の上の端（uFogUp）へ
uniform float uAdd;             // 足し算の面（もやでは、色を足さずに消える）
out vec4 outColor;
void main() {
  vec2 l = mod(vUv, vRect.zw);
  ivec2 p = ivec2(floor(vRect.xy + clamp(l, vec2(0.0), vRect.zw - 0.001)));
  vec4 t = texelFetch(uAtlas, p, 0);
  vec4 c = t * vec4(vCol.rgb * vCol.a, vCol.a);
  vec2 q = vec2(gl_FragCoord.x * uPx.x, uPx.z - gl_FragCoord.y * uPx.y);
  if (q.y > vFx.w) discard;
  if (vFx.z > 0.0) {   // 空のぬり（ui/atmosphere.js の drawSky）と同じ 3 色の並び。もやになりきった壁は、うしろの空と見分けがつかない
    vec3 f = q.y > uFogY.y ? mix(uFogTop, uFog, smoothstep(uFogY.y, uFogY.x, q.y)) : mix(uFogUp, uFogTop, clamp(q.y / max(uFogY.y, 1.0), 0.0, 1.0));
    c.rgb = mix(c.rgb, f * c.a * (1.0 - uAdd), vFx.z);
  }
  if (vFx.x > -999.0) {
    float k = 1.0;
    for (int i = 0; i < uHoles; i++) {
      vec4 b = uHoleB[i];
      if (b.w < 1.5 ? abs(b.w - vFx.y) > 0.5 : b.w > 2.5 && (vFx.y < 0.1 || vFx.y > 0.5)) continue;
      float r = clamp(vFx.x - b.x, 0.0, 1.0) * clamp(b.x + b.y + 1.0 - vFx.x, 0.0, 1.0);
      if (b.w > 1.5 && b.w < 2.5 && vFx.y > 1.002) r *= clamp((vFx.y - b.w + 1.0) * 64.0 - 0.5, 0.0, 1.0);
      if (r <= 0.0) continue;
      k *= 1.0 - b.z * r * (1.0 - smoothstep(${HOLE_IN}, 1.0, length((q - uHoleA[i].xy) * uHoleA[i].zw)));
    }
    c *= k;
  }
  outColor = c;
}`;

import { gpuResetNow, onGpuReset } from './gpuReset.js';
import { makeGlCanvas, pasteGl } from './glCanvas.js';

let AW = 4096;   // アトラスの幅（2026-12-04：繁華街の建物の絵を覚えるので、広げた。GPU が 4096 に足りなければ 2048）
const AH = 2048;
const DYN = 512;   // アトラスの下の 512 行：毎フレーム描き直す絵（使い回しのキャンバス）を、そのつど写す所
export const FLOATS = 17;   // 1 点：x, y, w, u, v, rx, ry, rw, rh, r, g, b, a, 行, 種類, もや, 切る高さ
const NO_CLIP = 1e6;
const MAX_VERTS = 6 * 8192;

const S = {
  gl: null, cv: null, prog: null, tex: null, vbo: null, loc: null, failed: false, lost: false,
  data: new Float32Array(MAX_VERTS * FLOATS), n: 0,   // ためている点
  serial: 1,        // 貼るたびに 1 つ進む番号（絵の場所の 5 つめに書く：その絵を使う面が、まだ残っているか）
  batches: [],      // { mode, start, count }
  rects: new Map(), // 絵 → アトラスの場所
  shelves: [], top: 1,   // アトラスの棚 { x つぎの場所, y, h 棚の高さ } の並びと、まだ使っていない所の上のはし
  dyn: { x: 1, y: AH - DYN + 1, h: 0 },
  white: null,
  active: false, g: null, lw: 0, lh: 0, W: 0, H: 0, flushes: 0,
  m0: null, alpha0: 1, op0: 'source-over', smooth0: true,   // 描きはじめたときの 2D の変形・濃さ・重ね方・なめらかさ（あとから貼るときに、これに戻して貼る）
  occ: new Uint32Array(24), gx: 0, gy: 0,   // ためた面が、画面のどのあたりにあるか（GW × GH のマス。1 行が 32 ビット。glInBox）
  box: null,                                // いま 2D で描いている物の四角（glInBox のあいだ）
  row: -1000, kind: 0, fog: 0,              // これから積む面の、行・種類・もや（glFx）
  clip: NO_CLIP                             // これから積む面の、切る高さ（glClipBelow）
};
const GW = 32, GH = 24;

/** ためた面の四角に、印をつける（画面の外は切る。数でない点は、描かれないので数えない） */
function markQuad(p0, p1, p2, p3) {
  let x0 = p0.x, x1 = x0, y0 = p0.y, y1 = y0, v;
  v = p1.x; if (v < x0) x0 = v; else if (v > x1) x1 = v;
  v = p2.x; if (v < x0) x0 = v; else if (v > x1) x1 = v;
  v = p3.x; if (v < x0) x0 = v; else if (v > x1) x1 = v;
  v = p1.y; if (v < y0) y0 = v; else if (v > y1) y1 = v;
  v = p2.y; if (v < y0) y0 = v; else if (v > y1) y1 = v;
  v = p3.y; if (v < y0) y0 = v; else if (v > y1) y1 = v;
  let c0 = Math.floor(x0 * S.gx), c1 = Math.floor(x1 * S.gx), r0 = Math.floor(y0 * S.gy), r1 = Math.floor(y1 * S.gy);
  if (!(c1 >= 0 && c0 < GW && r1 >= 0 && r0 < GH)) return;
  if (c0 < 0) c0 = 0;
  if (c1 > GW - 1) c1 = GW - 1;
  if (r0 < 0) r0 = 0;
  if (r1 > GH - 1) r1 = GH - 1;
  const m = c1 - c0 >= 31 ? -1 : ((1 << (c1 - c0 + 1)) - 1) << c0;
  const o = S.occ;
  for (let r = r0; r <= r1; r++) o[r] |= m;
}

/** その四角（[x0, y0, x1, y1]。描きはじめの画面の座標）に、ためた面がかかっているか。数でない・裏返しの四角は、かかっている扱い（貼る） */
function boxHit(b) {
  let c0 = Math.floor(b[0] * S.gx), r0 = Math.floor(b[1] * S.gy), c1 = Math.floor(b[2] * S.gx), r1 = Math.floor(b[3] * S.gy);
  if (!(c0 <= c1 && r0 <= r1)) return true;
  if (c1 < 0 || c0 >= GW || r1 < 0 || r0 >= GH) return false;
  if (c0 < 0) c0 = 0;
  if (c1 > GW - 1) c1 = GW - 1;
  if (r0 < 0) r0 = 0;
  if (r1 > GH - 1) r1 = GH - 1;
  const m = c1 - c0 >= 31 ? -1 : ((1 << (c1 - c0 + 1)) - 1) << c0;
  const o = S.occ;
  for (let r = r0; r <= r1; r++) if (o[r] & m) return true;
  return false;
}

/** 2D で描く前に、貼るか：ためた面があって、いま描いている物の四角（あれば）に、かかっている */
function mustFlush() {
  if (S.box === null || glSceneDebug.noBox) return true;
  if (boxHit(S.box)) return true;
  glSceneDebug.boxSkips += 1;
  return false;
}

function init() {
  if (S.gl || S.failed || S.lost) return Boolean(S.gl);
  try {
    const made = makeGlCanvas();
    if (!made) { S.failed = true; return false; }
    const { cv, gl } = made;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, S.data.byteLength, gl.DYNAMIC_DRAW);
    const attr = (name, size, off) => {
      const l = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, FLOATS * 4, off * 4);
    };
    attr('aPos', 3, 0);
    attr('aUv', 2, 3);
    attr('aRect', 4, 5);
    attr('aCol', 4, 9);
    attr('aFx', 4, 13);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < AW) AW = 2048;
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, AW, AH);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const loc = {};
    for (const n of ['uView', 'uAtlas', 'uPx', 'uHoles', 'uFog', 'uFogTop', 'uFogUp', 'uFogY', 'uAdd']) loc[n] = gl.getUniformLocation(prog, n);
    loc.uHoleA = gl.getUniformLocation(prog, 'uHoleA[0]');
    loc.uHoleB = gl.getUniformLocation(prog, 'uHoleB[0]');
    gl.uniform1i(loc.uAtlas, 0);
    gl.enable(gl.BLEND);
    cv.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); S.lost = true; S.gl = null; S.active = false; });
    cv.addEventListener('webglcontextrestored', () => { S.lost = false; gpuResetNow('webgl scene'); });
    Object.assign(S, { gl, cv, prog, tex, vbo, loc });
    resetAtlas();
    return true;
  } catch (err) {
    console.warn('glScene: WebGL2 が使えないので、2D で描く', err);
    S.failed = true;
    return false;
  }
}

// 2026-12-18：GPU が戻った：覚えた絵は作り直されるので、アトラスも空に（古い絵の場所を使わない）
onGpuReset(() => { if (S.gl) resetAtlas(); });

function resetAtlas() {
  S.rects.clear();
  S.shelves = []; S.top = 1;
  // 白い 4×4（塗りつぶし用）
  const c = document.createElement('canvas');
  c.width = 4; c.height = 4;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 4, 4);
  S.white = rectOf(c);
}

/** 絵の中身が変わった（覚えた絵のページに、新しいマスを描き足した など）：次に使うとき、同じ場所へ送り直す */
const dirty = new WeakSet();
export function glInvalidate(img) {
  if (img) dirty.add(img);
}

/** 絵のアトラスの場所（はじめて使うときに送る）。入りきらないときは null */
function rectOf(img) {
  let r = S.rects.get(img);
  if (r && dirty.has(img)) {
    dirty.delete(img);
    // 2026-12-19：この絵を使う面が、まだ貼られずに残っているなら、先に貼る（同じ場所へ送り直すと、残っている面まで、新しい絵に変わってしまう）。
    //   前は、2D に触れるたびに貼っていたので、残っていることが、ほとんど無かった
    if (S.active && S.n && r[4] === S.serial) { glSceneDebug.stale += 1; flushNow(); }
    const { gl } = S;
    gl.bindTexture(gl.TEXTURE_2D, S.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, r[0], r[1], gl.RGBA, gl.UNSIGNED_BYTE, img);
  }
  if (r) return r;
  dirty.delete(img);
  const w = img.width, h = img.height;
  if (w + 2 > AW || h + 10 > AH - DYN || !w || !h) return null;
  // 棚は、絵の高さごとに分ける（2026-12-31：前は棚が 1 つで、背の高い絵が 1 枚まじるだけで、その段がぜんぶ高くなった。
  //   薬屋の通りで入りきらずに、毎コマ 540 枚を送り直していた）。ちょうどよい棚 → 新しい棚 → どれでも入る棚、の順
  const fit = (max) => { let b = null; for (const q of S.shelves) if (q.h >= h && q.h <= max && q.x + w + 1 <= AW && (!b || q.h < b.h)) b = q; return b; };
  let sh = fit(h * 1.35 + 8);
  if (!sh && S.top + h + 1 <= AH - DYN) { S.shelves.push(sh = { x: 1, y: S.top, h }); S.top += h + 2; }
  sh ??= fit(AH);
  if (!sh) {
    // いっぱい：ためたものを描いてから、アトラスを空にする
    if (S.active && S.n) flushNow();
    resetAtlas();
    return rectOf(img);
  }
  const { gl } = S;
  gl.bindTexture(gl.TEXTURE_2D, S.tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, sh.x, sh.y, gl.RGBA, gl.UNSIGNED_BYTE, img);
  r = [sh.x, sh.y, w, h];
  sh.x += w + 2;
  S.rects.set(img, r);
  return r;
}

// add：ためた面の上では足し算。何も無い所（床）では、ふつうの重ね（燭台の光など）／light：床の上でも足し算（濃さを書かない。2D の 'lighter' と同じ。光の柱）
const MODES = { normal: 0, add: 1, light: 2 };
function pushVert(p, u, v, r, c) {
  const d = S.data;
  let o = S.n * FLOATS;
  d[o++] = p.x; d[o++] = p.y; d[o++] = p.w ?? Math.max(1, p.z ?? 1);
  d[o++] = u; d[o++] = v;
  d[o++] = r[0]; d[o++] = r[1]; d[o++] = r[2]; d[o++] = r[3];
  d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o++] = c[3];
  d[o++] = S.row; d[o++] = S.kind; d[o++] = S.fog; d[o++] = S.clip;
  S.n += 1;
}

/**
 * これから積む面の、行・種類・もやを決める（2026-12-24。ui/wallMelt.js の穴と、床の終わりのもや）。
 *   row：マップの行（-1000 なら、穴を受けない）、kind：0 壁・木・建物、0.25 薄い壁（裏に床がある）、1 台や置き物、fog：0〜1（1 で、もやの色になりきる）。引数なしで、もとに戻す
 */
export function glFx(row = -1000, kind = 0, fog = 0) {
  S.row = row; S.kind = kind; S.fog = fog;
}

/** これから積む面を、画面の高さ y（論理の座標）より下では描かない（2026-12-25。地面の穴：手前のふちより下は、床に隠れる）。引数なしで、もとに戻す */
export function glClipBelow(y = NO_CLIP) {
  S.clip = y;
}

const holeA = new Float32Array(HOLES * 4), holeB = new Float32Array(HOLES * 4);
/** このコマの穴（{ x, y, rx, ry, y0, rows, k, kind }。画面の論理の座標）と、もやの色を送る。glSceneBegin のあとに、1 コマ 1 回
 *   fog：{ rgb（地平）, top（空のまん中）, up（画面の上の端）：[r, g, b] 0〜1, y0・y1：地平と、空のまん中の、画面の高さ } */
export function glHoles(holes, { rgb = [0, 0, 0], top = rgb, up = top, y0 = 1, y1 = 0 } = {}) {
  if (!S.active) return false;
  const n = Math.min(HOLES, holes.length);
  for (let i = 0; i < n; i++) {
    const h = holes[i];
    holeA.set([h.x, h.y, 1 / h.rx, 1 / h.ry], i * 4);
    holeB.set([h.y0, h.rows, h.k, h.kind === 2 ? 2 + Math.max(-30, Math.min(30, h.lv ?? 0)) / 64 : h.kind], i * 4);
  }
  const { gl, loc } = S;
  gl.useProgram(S.prog);
  gl.uniform1i(loc.uHoles, n);
  if (n) { gl.uniform4fv(loc.uHoleA, holeA); gl.uniform4fv(loc.uHoleB, holeB); }
  gl.uniform3f(loc.uFog, rgb[0], rgb[1], rgb[2]);
  gl.uniform3f(loc.uFogTop, top[0], top[1], top[2]);
  gl.uniform3f(loc.uFogUp, up[0], up[1], up[2]);
  gl.uniform2f(loc.uFogY, y0, Math.min(y1, y0 - 1));
  return true;
}

/**
 * 毎フレーム描き直す絵（使い回しのキャンバス。district3d.paintTile など）を、いまの中身のまま写す。
 *   返す物は、glQuad・drawBoxGL に絵として渡せる（{ glRect, width, height }）。写せないときは null
 */
export function glSnap(img) {
  if (!S.active || !img) return null;
  const w = img.width, h = img.height;
  if (!w || !h || w + 2 > AW || h + 2 > DYN) return null;
  const d = S.dyn;
  if (d.x + w + 1 > AW) { d.x = 1; d.y += d.h + 2; d.h = 0; }
  if (d.y + h + 1 > AH) {
    if (S.n) flushNow();   // ためた面が、写した絵を使い終わってから、また頭から
    S.dyn = { x: 1, y: AH - DYN + 1, h: 0 };
    return glSnap(img);
  }
  const { gl } = S;
  gl.bindTexture(gl.TEXTURE_2D, S.tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, d.x, d.y, gl.RGBA, gl.UNSIGNED_BYTE, img);
  const r = { glRect: [d.x, d.y, w, h], width: w, height: h };
  d.x += w + 2;
  d.h = Math.max(d.h, h);
  return r;
}

/** 帳・蔦の格子・光の柱も、GPU へためてよいか（2026-12-25。確かめ用に、2D へ戻せる） */
export const glPlates = () => S.active && glSceneDebug.plates;
/** 地下の壁・床・水も、GPU へためてよいか（2026-12-25。ui/pitGL.js） */
export const glUnder = () => S.active && glSceneDebug.under;
/** GPU が使えるか（床を描くときは、そのコマのためこみが、まだ始まっていない＝ glSceneActive は、いつも false。2026-12-31） */
export const glSceneReady = () => Boolean(S.gl) && !S.lost;
/** いま GPU でためているか */
export function glSceneActive() {
  return S.active;
}

/** 1 フレームの始め。g：描く先の 2D、lw・lh：論理の大きさ。使えれば true */
export function glSceneBegin(g, lw, lh) {
  S.active = false;
  if (!init()) return false;
  const m = g.getTransform();
  const scale = Math.max(0.5, Math.min(2.5, Math.hypot(m.a, m.b)));
  const W = Math.max(1, Math.round(lw * scale));
  const H = Math.max(1, Math.round(lh * scale));
  const { gl, cv } = S;
  // 2026-12-14：寄り・引きのあいだ、大きさが毎コマ変わる。そのたびに作り直すと 1 回 50ms ほど止まっていたので、
  //   広げるときだけ（少し余裕をもって）作り直し、描くのは左下の W × H だけ（貼るときは、その部分を切り出す。ui/glGround.js と同じ）
  if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, Math.ceil(W * 1.15)); cv.height = Math.max(cv.height, Math.ceil(H * 1.15)); }
  gl.viewport(0, 0, W, H);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, W, H);
  gl.useProgram(S.prog);
  gl.uniform2f(S.loc.uView, lw, lh);
  gl.uniform3f(S.loc.uPx, lw / W, lh / H, lh);
  gl.uniform1i(S.loc.uHoles, 0);   // 穴は、呼ぶ側が毎コマ送る（glHoles）。送らない画面（拠点など）には、開かない
  glFx();
  glClipBelow();
  Object.assign(S, { active: true, g, lw, lh, W, H, n: 0, batches: [], flushes: 0, dyn: { x: 1, y: AH - DYN + 1, h: 0 }, m0: m, alpha0: g.globalAlpha, op0: g.globalCompositeOperation, smooth0: g.imageSmoothingEnabled, gx: GW / lw, gy: GH / lh, box: null });
  S.occ.fill(0);
  chk.inv = null;
  return true;
}

/**
 * 四角（p0 左上・p1 右上・p2 右下・p3 左下。{ x, y, z }）に、絵 img の (u0, v0)〜(u1, v1)（ピクセル。絵より大きければ、くり返す）を貼る。
 *   cols：色（1 つ、または角ごとの 4 つ）。img が null なら、色で塗る
 */
export function glQuad(img, p0, p1, p2, p3, u0, v0, u1, v1, cols, mode = 'normal') {
  if (!S.active) return false;
  const r = img ? img.glRect ?? rectOf(img) : S.white;
  if (!r) return false;
  if (S.n + 6 > MAX_VERTS) flushNow();
  r[4] = S.serial;   // この絵を使う面が、いまの回に残っている（rectOf の送り直し）
  const m = MODES[mode] ?? 0;
  const last = S.batches[S.batches.length - 1];
  if (!last || last.mode !== m) S.batches.push({ mode: m, start: S.n, count: 0 });
  const many = Array.isArray(cols[0]);
  const c0 = many ? cols[0] : cols, c1 = many ? cols[1] : cols, c2 = many ? cols[2] : cols, c3 = many ? cols[3] : cols;
  if (!img) { u0 = 1; v0 = 1; u1 = 2; v1 = 2; }
  pushVert(p0, u0, v0, r, c0); pushVert(p1, u1, v0, r, c1); pushVert(p2, u1, v1, r, c2);
  pushVert(p0, u0, v0, r, c0); pushVert(p2, u1, v1, r, c2); pushVert(p3, u0, v1, r, c3);
  S.batches[S.batches.length - 1].count += 6;
  markQuad(p0, p1, p2, p3);
  return true;
}

/** ためた面を GPU で描いて、2D の画面へ 1 回で貼る（2D で何か描く直前に呼ぶ。ためていなければ何もしない） */
export function glSceneFlush(g) {
  if (!S.active || !S.n) return;
  flush(g ?? S.g);
}

function flush(g) {
  const { gl } = S;
  if (!gl) { S.n = 0; S.batches = []; return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, S.vbo);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.data, 0, S.n * FLOATS);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindTexture(gl.TEXTURE_2D, S.tex);
  for (const b of S.batches) {
    if (b.mode === 2) gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    else if (b.mode === 1) gl.blendFunc(gl.ONE, gl.ONE);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(S.loc.uAdd, b.mode ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, b.start, b.count);
  }
  // 2026-12-25：重ねるのは、面のある所だけ（occ の、印のついたマスを包む四角。1 行だけためた回は、画面の一部で済む）
  let cols = 0, r0 = GH, r1 = -1;
  for (let r = 0; r < GH; r++) if (S.occ[r]) { cols |= S.occ[r]; if (r < r0) r0 = r; r1 = r; }
  if (glSceneDebug.fullPaste) { cols = -1; r0 = 0; r1 = GH - 1; }
  S.n = 0;
  S.batches = [];
  S.flushes += 1;
  S.serial += 1;
  S.occ.fill(0);
  glSceneDebug.flushCount += 1;
  if (r1 < 0) return;   // どの面も、画面の外
  const x0 = Math.floor((ctz(cols) * S.W) / GW), x1 = Math.ceil(((GW - Math.clz32(cols)) * S.W) / GW);
  const y0 = Math.floor((r0 * S.H) / GH), y1 = Math.ceil(((r1 + 1) * S.H) / GH);
  const kx = S.lw / S.W, ky = S.lh / S.H;
  pasteGl(g, S.cv, x0, S.cv.height - S.H + y0, x1 - x0, y1 - y0, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky);
}
/** いちばん下の、立っているビットの位置 */
const ctz = (v) => 31 - Math.clz32(v & -v);

/** ためた面を、いま貼る（絵の置き場所を空ける・送り直す前）。2D の変形や濃さが、どうなっていても、描きはじめのものに戻して貼る */
function flushNow() {
  if (glSceneDebug.eager) flush(S.g);
  else flushClean(S.g);
}

/** 1 フレームの終わり：残りを貼って、ためるのをやめる。貼った回数を返す */
export function glSceneEnd(g) {
  if (!S.active) return 0;
  glSceneFlush(g);
  S.active = false;
  return S.flushes;
}

/**
 * 2D の画面を包む（2026-12-04）：包んだ g で「描く」とき、ためた面があれば、先に貼る。
 *   2D で描く置き物・演出が多い所（屋敷の部屋）で、どこで貼るかを、いちいち書かずに済む。描く順番は、そのまま守られる。
 *   2026-12-19：貼るのは、ほんとうに描くとき（DRAWS）だけ。前は、触れただけ（save・restore・色や濃さを決める）でも貼っていて、
 *     何も描かない行（名所の無いマップの lmRow の save / restore）や、GPU にためた置き物のあとの restore のたびに、
 *     画面いっぱいの貼りつけが 1 回ずつ増えていた（学園の教室棟で、1 コマに 8〜13 回 → 2〜5 回）。
 *     あとから貼るので、変形・濃さ・重ね方は、描きはじめたとき（glSceneBegin）のものに戻して貼る（flushClean）
 */
const DRAWS = new Set(['drawImage', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'putImageData', 'getImageData', 'clip', 'canvas', 'drawFocusIfNeeded', 'reset']);
export const glSceneDebug = {
  stale: 0,      // 確かめ用：絵を送り直す前に、残っていた面を貼った回数
  eager: false,   // 確かめ用：true で、前のように、触れただけで貼る
  noBox: false,   // 確かめ用：true で、描く物の四角（glInBox・glRaw2D の box）を見ずに、いつも貼る
  plates: true,   // 確かめ用：false で、帳・蔦の格子・光の柱を、2D で描く（2026-12-25 より前の描き方）
  under: true,    // 確かめ用：false で、地下の壁・床・水を、2D で描く（2026-12-25 より前の描き方）
  fullPaste: false,   // 確かめ用：true で、面のある所だけでなく、画面いっぱいに貼る（2026-12-25 より前の貼り方）
  boxSkips: 0,    // 確かめ用：四角にかかっていなかったので、貼らずに済ませた回数
  flushCount: 0,  // 確かめ用：貼った回数（はじめからの合計）
  checkBox: false,   // 確かめ用：true で、四角（glInBox）の中で描いた物が、ほんとうに四角に収まっているかを調べる（遅い。tools/smoke-browser.mjs が使う）
  boxOut: new Map(),   // 確かめ用：四角の外へ描いた所（呼び出し元 → { n, px：いちばん外へ出た量 }）
  pending: (g) => (S.active && S.n && (!g || g === S.g) ? S.n : 0)   // 確かめ用：ためたままの点の数（包んでいない g で描くと、順番が入れかわる）
};

function flushClean(g) {
  g.save();
  g.setTransform(S.m0);
  g.globalAlpha = S.alpha0;
  g.globalCompositeOperation = S.op0;
  g.shadowColor = 'rgba(0, 0, 0, 0)';
  // 2026-12-19：色のフィルター（見えていない置き物を暗くする g.filter = 'brightness(0.55)' など）と、なめらかさも、描きはじめのものに。
  //   戻さないと、暗い置き物を描く直前に貼った壁まで、暗くなった（屋敷で、見えていない置き物のまわりの壁が、暗くちらついた）
  if (g.filter !== 'none') g.filter = 'none';
  if (g.imageSmoothingEnabled !== S.smooth0) g.imageSmoothingEnabled = S.smooth0;
  flush(g);
  g.restore();
}

// ---- 確かめ用：四角（glInBox）の中で描いた物の外形を追う（glSceneDebug.checkBox。遅いので、ふだんは動かさない） ----
//   道（moveTo・lineTo・arc …）の点と、四角・絵・字を、そのときの変形で画面へ写し、描きはじめの座標に直して、四角とくらべる。
//   四角より 2 px より外へ出ていたら、呼び出し元ごとに、boxOut に書く。影のにじみ（shadowBlur）と Path2D は追わない
const PATHS = new Set(['beginPath', 'moveTo', 'lineTo', 'rect', 'roundRect', 'arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo']);
const chk = { inv: null, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
function chkPoint(t, x, y) {
  const m = t.getTransform();
  const dx = m.a * x + m.c * y + m.e, dy = m.b * x + m.d * y + m.f;
  const i = chk.inv ?? (chk.inv = S.m0.inverse());
  const lx = i.a * dx + i.c * dy + i.e, ly = i.b * dx + i.d * dy + i.f;
  if (lx < chk.x0) chk.x0 = lx;
  if (lx > chk.x1) chk.x1 = lx;
  if (ly < chk.y0) chk.y0 = ly;
  if (ly > chk.y1) chk.y1 = ly;
}
function chkReset() { chk.x0 = Infinity; chk.y0 = Infinity; chk.x1 = -Infinity; chk.y1 = -Infinity; }
function chkRect(t, x, y, w, h) { chkPoint(t, x, y); chkPoint(t, x + w, y); chkPoint(t, x, y + h); chkPoint(t, x + w, y + h); }
function chkJudge(pad = 0) {
  const b = S.box;
  if (!b || chk.x0 > chk.x1) return;
  // 画面の外は、どうせ見えない
  const x0 = Math.max(0, chk.x0 - pad), y0 = Math.max(0, chk.y0 - pad), x1 = Math.min(S.lw, chk.x1 + pad), y1 = Math.min(S.lh, chk.y1 + pad);
  if (x0 >= x1 || y0 >= y1) return;
  const out = Math.max(b[0] - x0, b[1] - y0, x1 - b[2], y1 - b[3]);
  if (!(out > 2)) return;
  const where = (new Error().stack ?? '').split('\n').slice(1).map((l) => (l.match(/at (\S+) .*?([\w.]+\.js)[^:]*:(\d+)/) ?? []).slice(1)).filter((x) => x.length && !/glScene\.js/.test(x[1])).slice(0, 3).map((x) => `${x[0]} ${x[1]}:${x[2]}`).join(' < ');
  const r = glSceneDebug.boxOut.get(where) ?? { n: 0, px: 0 };
  r.n += 1;
  r.px = Math.max(r.px, Math.round(out));
  glSceneDebug.boxOut.set(where, r);
}
function chkCall(t, k, a) {
  if (k === 'beginPath') chkReset();
  else if (k === 'moveTo' || k === 'lineTo') chkPoint(t, a[0], a[1]);
  else if (k === 'rect' || k === 'roundRect') chkRect(t, a[0], a[1], a[2], a[3]);
  else if (k === 'arc') chkRect(t, a[0] - a[2], a[1] - a[2], a[2] * 2, a[2] * 2);
  else if (k === 'ellipse') { const r = Math.max(a[2], a[3]); chkRect(t, a[0] - (a[4] ? r : a[2]), a[1] - (a[4] ? r : a[3]), (a[4] ? r : a[2]) * 2, (a[4] ? r : a[3]) * 2); }
  else if (k === 'quadraticCurveTo') { chkPoint(t, a[0], a[1]); chkPoint(t, a[2], a[3]); }
  else if (k === 'bezierCurveTo') { chkPoint(t, a[0], a[1]); chkPoint(t, a[2], a[3]); chkPoint(t, a[4], a[5]); }
  else if (k === 'arcTo') { chkPoint(t, a[0], a[1]); chkPoint(t, a[2], a[3]); }
  else if (k === 'fill' || k === 'stroke') { if (!a.length || typeof a[0] === 'string') chkJudge(k === 'stroke' ? t.lineWidth * Math.hypot(t.getTransform().a, t.getTransform().b) / Math.hypot(S.m0.a, S.m0.b) / 2 : 0); }
  else {
    const keep = { ...chk };
    chkReset();
    if (k === 'fillRect' || k === 'strokeRect') chkRect(t, a[0], a[1], a[2], a[3]);
    else if (k === 'drawImage') { if (a.length >= 9) chkRect(t, a[5], a[6], a[7], a[8]); else chkRect(t, a[1], a[2], a[3] ?? a[0].width, a[4] ?? a[0].height); }
    else if (k === 'fillText' || k === 'strokeText') chkPoint(t, a[1], a[2]);
    chkJudge();
    Object.assign(chk, keep);
  }
}

const lazyOf = new WeakMap();
const rawOf = new WeakMap();   // 包み → もとの画面

/**
 * 包みを外す（2026-12-19）：ためた面があれば、いま貼ってから、もとの 2D の画面を返す。
 *   線や塗りを何十回も重ねる絵（こぼれた雫・拠点の置き物）は、包み越しだと、1 回ごとに包みの手間がかかる（拠点で 1 コマ 0.8ms ほど）。
 *   そういう絵を描きはじめる所で呼び、返ってきた画面へ、じかに描く。描く順番は、包み越しと同じ。
 *   ただし、返ってきた画面で描いているあいだに、GPU へためる絵（glQuad）を混ぜないこと（混ぜると、その面が、あとから上に貼られる）
 *   box（[x0, y0, x1, y1]）：これから描く物が収まる四角。ためた面が、そこにかかっていなければ、貼らない（glInBox と同じ決まり）
 */
export function glRaw2D(g, box = null) {
  const t = rawOf.get(g) ?? g;
  if (S.active && S.n && t === S.g) {
    const prev = S.box;
    S.box = box;
    if (glSceneDebug.eager || mustFlush()) flushClean(t);
    S.box = prev;
  }
  return t;
}

/**
 * これから fn の中で 2D に描く物は、box（[x0, y0, x1, y1]。描きはじめの画面の座標。persp.ground の返す座標）の中に収まる、と知らせる（2026-12-19）。
 *   ためた面が、その四角にかかっていなければ、貼らずに描く（重ならないので、あとから貼っても同じ絵になる）。
 *   四角は、影・光のにじみもふくめて、大きめに。四角の外へ描くと、そこにあった面が、あとから上に貼られる。
 *   fn の中で GPU へためた面（glQuad）は、ふつうに数える（そのあと描く 2D が重なれば、貼る）
 */
export function glInBox(box, fn) {
  const prev = S.box;
  S.box = box;
  try { return fn(); } finally { S.box = prev; }
}

export function glLazy2D(g) {
  let p = lazyOf.get(g);
  if (p) return p;
  const bound = new Map();
  p = new Proxy(g, {
    get(t, k) {
      if (S.active && S.n) {
        if (glSceneDebug.eager) flush(t);
        else if (DRAWS.has(k) && mustFlush()) flushClean(t);
      }
      const v = t[k];
      if (typeof v !== 'function') return v;
      if (glSceneDebug.checkBox && S.active && S.box !== null && (DRAWS.has(k) || PATHS.has(k))) return (...a) => { chkCall(t, k, a); return v.apply(t, a); };
      let b = bound.get(k);
      if (!b) { b = v.bind(t); bound.set(k, b); }
      return b;
    },
    set(t, k, v) {
      if (glSceneDebug.eager && S.active && S.n) flush(t);
      t[k] = v;
      return true;
    }
  });
  lazyOf.set(g, p);
  rawOf.set(p, g);
  return p;
}
