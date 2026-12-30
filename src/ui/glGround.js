// File: src/ui/glGround.js
// 遠近の床を、GPU（WebGL2）で貼る（2026-12-04。描画を WebGL へ移す 1 歩目。docs/webgl-plan.md）
//   perspective.projectGround と同じ絵になる：真上から描いた床の絵（src）を、画面の 1 ピクセルごとに、カメラの逆算（persp.fromScreen と同じ式）で引いてくる。
//   前は画面の 1 行ずつ drawImage していた（1 回に 500 回ほど）。いまは、絵を GPU へ送って 1 回描き、2D の画面へ 1 回で貼る。
//   絵を描くのは、いままでどおり Canvas 2D（部屋の絵のコードは変えない）。GPU は「遠近で貼る」だけ。
//   使えないとき（WebGL2 が無い・文脈が失われた・balance.render.persp.webgl が false）は、false を返す（呼び出し側が 2D で描く）
const VS = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexSize;     // 絵の大きさ（ピクセル）
uniform vec2 uOrigin;      // 絵の左上（寄っていない画面の座標）
uniform float uK;          // 絵の 1 ピクセルの細かさ
uniform float uScale;      // 論理ピクセル → この絵の実ピクセル
uniform float uLH;         // 論理の高さ
uniform float uTop;        // 床を描く、いちばん上の行（遠くの端）
uniform vec4 uCam;         // SX, SY, F, H + th
uniform vec4 uCam2;        // a, b, tx, ty
uniform float uD;
uniform sampler2D uRows;   // 段々の地面（2026-12-30）：画面の 1 行ごとの [奥行き, 絵の y]。上の行から
uniform float uLand;       // 1：段々の地面
out vec4 outColor;
void main() {
  float sx = gl_FragCoord.x / uScale;
  float sy = uLH - gl_FragCoord.y / uScale;
  if (sy < uTop) discard;
  float u = (sx - uCam.x) / uCam.z;
  if (uLand > 0.5) {   // 高さは行だけで決まるので、同じ画面の行は、どこも同じ奥行き
    vec2 r = texelFetch(uRows, ivec2(0, int(floor(sy * uScale))), 0).xy;
    if (r.x <= 0.0) discard;
    vec2 lc = (vec2(uCam2.z + u * r.x, r.y) - uOrigin) * uK / uTexSize;
    if (lc.x < 0.0 || lc.y < 0.0 || lc.x > 1.0 || lc.y > 1.0) discard;
    outColor = texture(uTex, lc);
    return;
  }
  float w = -(sy - uCam.y) / uCam.z;
  float a = uCam2.x;
  float b = uCam2.y;
  float dy = -a - w * b;
  float dz = -b + w * a;
  if (dz >= -1e-6) discard;
  float t = -uCam.w / dz;
  if (t <= 0.0) discard;
  vec2 world = vec2(uCam2.z + u * t, uCam2.w + uD + dy * t);
  vec2 tc = (world - uOrigin) * uK / uTexSize;
  if (tc.x < 0.0 || tc.y < 0.0 || tc.x > 1.0 || tc.y > 1.0) discard;
  outColor = texture(uTex, tc);
}`;

import { gpuResetNow } from './gpuReset.js';
import { makeGlCanvas, pasteGl } from './glCanvas.js';

const S = { gl: null, cv: null, prog: null, tex: null, loc: null, failed: false, lost: false, texW: 0, texH: 0, still: null, aniso: undefined, rows: null, rowsN: 0, rowsBuf: null };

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
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const loc = {};
    for (const n of ['uTex', 'uTexSize', 'uOrigin', 'uK', 'uScale', 'uLH', 'uTop', 'uCam', 'uCam2', 'uD', 'uRows', 'uLand']) loc[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(loc.uTex, 0);
    gl.uniform1i(loc.uRows, 1);
    cv.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); S.lost = true; S.gl = null; });
    cv.addEventListener('webglcontextrestored', () => { S.lost = false; S.cv = null; S.texW = S.texH = 0; S.still = null; S.rows = null; S.rowsN = 0; gpuResetNow('webgl ground'); });
    Object.assign(S, { gl, cv, prog, tex, loc });
    return true;
  } catch (err) {
    console.warn('glGround: WebGL2 が使えないので、2D で描く', err);
    S.failed = true;
    return false;
  }
}

/** 段々の地面の表（画面の 1 行ごとの [奥行き, 絵の y]）を、GPU へ送る */
function sendRows(gl, persp, H, scale) {
  if (!S.rows) {
    S.rows = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, S.rows);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    S.rowsN = 0;
  }
  if (!S.rowsBuf || S.rowsBuf.length < H * 2) S.rowsBuf = new Float32Array(Math.ceil(H * 1.15) * 2);
  persp.landRows(H, scale, S.rowsBuf);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, S.rows);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const n = S.rowsBuf.length / 2;
  if (S.rowsN === n) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, n, gl.RG, gl.FLOAT, S.rowsBuf);
  else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 1, n, 0, gl.RG, gl.FLOAT, S.rowsBuf); S.rowsN = n; }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.activeTexture(gl.TEXTURE0);
}

/** 変わらない絵は、縮めた絵を作って、遠くをなめらかに。毎コマ変わる絵は、これまでどおり */
function stillFilter(gl, still) {
  if (still === null && S.still === null) return;
  if (S.aniso === undefined) S.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (still !== null) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, still !== null ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (S.aniso) gl.texParameterf(gl.TEXTURE_2D, S.aniso.TEXTURE_MAX_ANISOTROPY_EXT, still !== null ? 4 : 1);
  S.still = still;
}

/**
 * 床の絵 src を、遠近で g に貼る（persp：カメラ。perspective.js の persp）。貼れたら true
 *   g のいまの変形（寄り・高解像度）のまま、画面の (0, 0)〜(lw, lh) に 1 回で描く
 *   still（2026-12-28）：変わらない絵の番号。前のコマと同じ番号なら、GPU にある絵をそのまま使う（送り直さない）。遠くがちらつかないように、縮めた絵（ミップマップ）も作る
 */
export function glProjectGround(persp, g, src, ox, oy, k, lw, lh, still = null) {
  if (!init()) return false;
  const { gl, cv, loc } = S;
  const m = g.getTransform();
  const scale = Math.max(0.5, Math.min(2.5, Math.hypot(m.a, m.b)));   // 実ピクセル（高解像度・寄り）に合わせる
  const W = Math.max(1, Math.round(lw * scale));
  const H = Math.max(1, Math.round(lh * scale));
  // 2026-12-14：寄り・引きのあいだ、大きさが毎コマ変わる。そのたびに作り直すと 1 回 50〜110ms 止まっていたので、
  //   広げるときだけ（少し余裕をもって）作り直し、描くのは左下の W × H だけ（GL の原点は左下。貼るときは、その部分を切り出す）
  if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, Math.ceil(W * 1.15)); cv.height = Math.max(cv.height, Math.ceil(H * 1.15)); }
  gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, W, H);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindTexture(gl.TEXTURE_2D, S.tex);
  if (still === null || S.still !== still) try {
    // 同じ大きさなら、中身だけ送る（毎コマ、テクスチャを作り直さない）
    if (S.texW === src.width && S.texH === src.height) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); S.texW = src.width; S.texH = src.height; }
    stillFilter(gl, still);
  } catch {
    S.still = null;
    return false;
  }
  const top = persp.ground(persp.tx, persp.ty - persp.far * persp.T).y;
  gl.uniform2f(loc.uTexSize, src.width, src.height);
  gl.uniform2f(loc.uOrigin, ox, oy);
  gl.uniform1f(loc.uK, k);
  gl.uniform1f(loc.uScale, scale);
  gl.uniform1f(loc.uLH, lh);
  gl.uniform1f(loc.uTop, Math.max(0, Math.floor(top)));
  gl.uniform4f(loc.uCam, persp.SX, persp.SY, persp.F, persp.H + (persp.th ?? 0));
  gl.uniform4f(loc.uCam2, persp.a, persp.b, persp.tx, persp.ty);
  gl.uniform1f(loc.uD, persp.D);
  gl.uniform1f(loc.uLand, persp.land ? 1 : 0);
  if (persp.land) sendRows(gl, persp, H, scale);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  pasteGl(g, cv, 0, cv.height - H, W, H, 0, 0, lw, lh);
  return true;
}
