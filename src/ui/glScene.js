// File: src/ui/glScene.js
// 壁などの面を、GPU（WebGL2）でまとめて描く（2026-12-04。描画を WebGL へ移す 3 歩目。docs/webgl-plan.md）
//   面ごとに 2D へ貼ると遅い（貼るたびに GPU が止まる）。なので、描く面を「ためて」おき、2D の絵（キャラ・演出）を描く直前にだけ、
//   ためた面を GPU で 1 回描いて、2D の画面へ 1 回で貼る（flush）。1 フレームに貼るのは、キャラのいる行の数くらい。
//   面の絵（cached の絵）は、大きな 1 枚の絵（アトラス）に 1 度だけ送り、あとは場所だけ使う。
//   点は、画面の座標（論理ピクセル）と奥行き w（persp.ground の z。遠近で正しく絵を貼るため。画面に平らな四角は 1）で渡す。
//   色：c = [r, g, b, a]（0〜1。絵の色に掛ける。a は透明度）。影（乗算）は、絵に影の色を掛けて表す。
//   使えないとき（WebGL2 が無い・文脈が失われた）は begin が false を返す（呼び出し側が 2D で描く）
const VS = `#version 300 es
in vec3 aPos;      // 画面の x, y（論理ピクセル）と w
in vec2 aUv;       // 絵の中の座標（ピクセル。くり返すときは、絵の大きさを超える）
in vec4 aRect;     // アトラスの中の、絵の場所（x, y, w, h）
in vec4 aCol;
uniform vec2 uView;   // 論理の幅・高さ
out vec2 vUv;
flat out vec4 vRect;
out vec4 vCol;
void main() {
  float w = max(aPos.z, 0.0001);
  vec2 ndc = vec2(aPos.x / uView.x * 2.0 - 1.0, 1.0 - aPos.y / uView.y * 2.0);
  gl_Position = vec4(ndc * w, 0.0, w);
  vUv = aUv;
  vRect = aRect;
  vCol = aCol;
}`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
in vec2 vUv;
flat in vec4 vRect;
in vec4 vCol;
out vec4 outColor;
void main() {
  vec2 l = mod(vUv, vRect.zw);
  ivec2 p = ivec2(floor(vRect.xy + clamp(l, vec2(0.0), vRect.zw - 0.001)));
  vec4 t = texelFetch(uAtlas, p, 0);
  outColor = t * vec4(vCol.rgb * vCol.a, vCol.a);
}`;

import { gpuResetNow, onGpuReset } from './gpuReset.js';

let AW = 4096;   // アトラスの幅（2026-12-04：繁華街の建物の絵を覚えるので、広げた。GPU が 4096 に足りなければ 2048）
const AH = 2048;
const DYN = 512;   // アトラスの下の 512 行：毎フレーム描き直す絵（使い回しのキャンバス）を、そのつど写す所
const FLOATS = 13;   // 1 点：x, y, w, u, v, rx, ry, rw, rh, r, g, b, a
const MAX_VERTS = 6 * 8192;

const S = {
  gl: null, cv: null, prog: null, tex: null, vbo: null, loc: null, failed: false, lost: false,
  data: new Float32Array(MAX_VERTS * FLOATS), n: 0,   // ためている点
  serial: 1,        // 貼るたびに 1 つ進む番号（絵の場所の 5 つめに書く：その絵を使う面が、まだ残っているか）
  batches: [],      // { mode, start, count }
  rects: new Map(), // 絵 → アトラスの場所
  shelf: { x: 1, y: 1, h: 0 },
  dyn: { x: 1, y: AH - DYN + 1, h: 0 },
  white: null,
  active: false, g: null, lw: 0, lh: 0, W: 0, H: 0, flushes: 0,
  m0: null, alpha0: 1, op0: 'source-over'   // 描きはじめたときの 2D の変形・濃さ・重ね方（あとから貼るときに、これに戻して貼る）
};

function init() {
  if (S.gl || S.failed || S.lost) return Boolean(S.gl);
  if (typeof document === 'undefined') { S.failed = true; return false; }
  try {
    const cv = document.createElement('canvas');
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true });
    if (!gl) { S.failed = true; return false; }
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
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < AW) AW = 2048;
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, AW, AH);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const loc = { uView: gl.getUniformLocation(prog, 'uView'), uAtlas: gl.getUniformLocation(prog, 'uAtlas') };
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
  S.shelf = { x: 1, y: 1, h: 0 };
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
  if (w + 2 > AW || h + 2 > AH - DYN || !w || !h) return null;
  const sh = S.shelf;
  if (sh.x + w + 1 > AW) { sh.x = 1; sh.y += sh.h + 2; sh.h = 0; }
  if (sh.y + h + 1 > AH - DYN) {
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
  sh.h = Math.max(sh.h, h);
  S.rects.set(img, r);
  return r;
}

const MODES = { normal: 0, add: 1 };
function pushVert(p, u, v, r, c) {
  const d = S.data;
  let o = S.n * FLOATS;
  d[o++] = p.x; d[o++] = p.y; d[o++] = p.w ?? Math.max(1, p.z ?? 1);
  d[o++] = u; d[o++] = v;
  d[o++] = r[0]; d[o++] = r[1]; d[o++] = r[2]; d[o++] = r[3];
  d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o++] = c[3];
  S.n += 1;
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
  Object.assign(S, { active: true, g, lw, lh, W, H, n: 0, batches: [], flushes: 0, dyn: { x: 1, y: AH - DYN + 1, h: 0 }, m0: m, alpha0: g.globalAlpha, op0: g.globalCompositeOperation });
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
    if (b.mode === 1) gl.blendFunc(gl.ONE, gl.ONE);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, b.start, b.count);
  }
  S.n = 0;
  S.batches = [];
  S.flushes += 1;
  S.serial += 1;
  g.drawImage(S.cv, 0, S.cv.height - S.H, S.W, S.H, 0, 0, S.lw, S.lh);
}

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
  pending: (g) => (S.active && S.n && (!g || g === S.g) ? S.n : 0)   // 確かめ用：ためたままの点の数（包んでいない g で描くと、順番が入れかわる）
};

function flushClean(g) {
  g.save();
  g.setTransform(S.m0);
  g.globalAlpha = S.alpha0;
  g.globalCompositeOperation = S.op0;
  g.shadowColor = 'rgba(0, 0, 0, 0)';
  flush(g);
  g.restore();
}

const lazyOf = new WeakMap();
const rawOf = new WeakMap();   // 包み → もとの画面

/**
 * 包みを外す（2026-12-19）：ためた面があれば、いま貼ってから、もとの 2D の画面を返す。
 *   線や塗りを何十回も重ねる絵（こぼれた雫・拠点の置き物）は、包み越しだと、1 回ごとに包みの手間がかかる（拠点で 1 コマ 0.8ms ほど）。
 *   そういう絵を描きはじめる所で呼び、返ってきた画面へ、じかに描く。描く順番は、包み越しと同じ。
 *   ただし、返ってきた画面で描いているあいだに、GPU へためる絵（glQuad）を混ぜないこと（混ぜると、その面が、あとから上に貼られる）
 */
export function glRaw2D(g) {
  const t = rawOf.get(g) ?? g;
  if (S.active && S.n && t === S.g) flushClean(t);
  return t;
}

export function glLazy2D(g) {
  let p = lazyOf.get(g);
  if (p) return p;
  const bound = new Map();
  p = new Proxy(g, {
    get(t, k) {
      if (S.active && S.n) {
        if (glSceneDebug.eager) flush(t);
        else if (DRAWS.has(k)) flushClean(t);
      }
      const v = t[k];
      if (typeof v !== 'function') return v;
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
