// File: src/ui/relief/wallTrim.js
// 建物・部屋の壁の出っぱり（2026-12-27）：軒・ひさし・屋上の立ち上がり・天井の回りぶち・柱・土台石。GPU の面でためる
//   前は、壁が平らな板 1 枚だった（絵の中に柱や窓が描いてあっても、横から見ると段がない）。
//   壁の箱（ui/district3d.js の drawBoxGL）のあとに、地形ごとの部品を重ねる。壁が開いている辺だけ・カメラから見える面だけを描く
//   地形の部品を足すとき：TRIMS に 1 行（roof・belt・post・foot。無い部品は書かない）
import { art } from '../dungeonRealism.js';
import { glQuad } from '../glScene.js';
import { rgba01 } from '../pitGL.js';
import { box, fade } from './paintKit.js';
import { mix } from './styles.js';

/*
 * roof … 壁の上のはし。eave：瓦の軒（out：出・drop：下がり・f：軒先の厚み）／parapet：屋上の立ち上がり（up・b：厚み）／cornice：天井の回りぶち（h・d）
 * belt … 階のさかい目。eave と同じ形（小さなひさし）か、帯（h・d。up：さかい目から、帯の上のはしまで）
 * post … 柱（every マスごとと、壁の角。w：幅・d：出）／foot … 土台（h・d）
 */
const KAWARA = { kind: 'eave', out: 11, drop: 6, f: 6, tile: '#454b5c', hi: '#6d7488', edge: '#20232d', wood: '#2a1a12' };
const PENT = { ...KAWARA, out: 9, drop: 8, f: 5 };
const MACHIYA = { roof: KAWARA, belt: PENT, post: { every: 2, w: 5, d: 3, c: '#4a2e20' }, foot: { h: 7, d: 3, c: '#6d6872' } };
const RED = { ...KAWARA, tile: '#3f4454', hi: '#697086', edge: '#b8323a', wood: '#8e2028', gold: '#e0b850' };
const schoolRoom = (rail, wall, foot) => ({ roof: { kind: 'cornice', h: 6, d: 3, c: rail }, post: { every: 0, w: 6, d: 2, c: wall }, foot: { h: 7, d: 2, c: foot } });
const TRIMS = {
  // 東洋の町
  onsen: MACHIYA, sakura: MACHIYA, apothecary: MACHIYA,
  lakeside: { ...MACHIYA, post: { every: 2, w: 5, d: 3, c: '#3a2618' } },
  pavilion: { roof: RED, belt: { ...RED, out: 9, drop: 8, f: 5 }, post: { every: 2, w: 7, d: 4, c: '#b8323a' }, foot: { h: 10, d: 4, c: '#8d8478' } },
  inn: { roof: { kind: 'cornice', h: 6, d: 3, c: '#6a4630' }, post: { every: 3, w: 6, d: 3, c: '#5a3a24' }, foot: { h: 9, d: 2, c: '#3c2416' } },
  // サキュバス学園
  classWing: schoolRoom('#8a6a48', '#c2b498', '#5a3e28'),
  clinicLab: schoolRoom('#c4ccd4', '#cdd4db', '#8f98a2'),
  canteen: schoolRoom('#a06a38', '#cdbb94', '#7a4722'),
  bookMusic: schoolRoom('#6e4c34', '#4e3628', '#2a1a12'),
  councilRoom: { roof: { kind: 'cornice', h: 7, d: 4, c: '#d8b04a' }, post: { every: 4, w: 8, d: 4, c: '#4a2c20', cap: '#d8b04a' }, foot: { h: 9, d: 3, c: '#2c1810' } },
  gymField: { roof: { kind: 'parapet', up: 7, b: 6, c: '#c2b9a8' }, belt: { kind: 'band', h: 6, d: 4, c: '#e0d8c8' }, post: { every: 4, w: 11, d: 4, c: '#bfb6a5' }, foot: { h: 9, d: 3, c: '#8a8274' } },
  poolBeach: { roof: { kind: 'parapet', up: 7, b: 6, c: '#dfe5ea' }, belt: { kind: 'band', h: 5, d: 4, c: '#f4f7fa' }, post: { every: 4, w: 10, d: 3, c: '#dbe2e8' }, foot: { h: 8, d: 3, c: '#9aa6b0' } },
  dormShrine: { roof: { ...KAWARA, wood: '#4a2a22' }, belt: { kind: 'band', h: 6, d: 4, c: '#e6dac6' }, post: { every: 4, w: 7, d: 3, c: '#834c3c' }, foot: { h: 9, d: 3, c: '#7d7470' } },
  // 学園の外のマップの、部屋の中（寮の部屋と廊下・体育館と部室・更衣室。2026-12-31）
  'dormShrine:room': schoolRoom('#b98a64', '#dcc9b0', '#63412e'),
  'gymField:room': schoolRoom('#8a5a32', '#aab0bc', '#6e4526'),
  'poolBeach:room': schoolRoom('#9fb2bd', '#d7e4ea', '#7f9cab'),
  // 花ひらく水の都（2026-12-30）：白い軒と、細い柱。温室は、白い鉄の骨
  canalRow: { roof: { kind: 'cornice', h: 6, d: 4, c: '#cfc4dc' }, post: { every: 0, w: 6, d: 3, c: '#c3b8d4' }, foot: { h: 8, d: 3, c: '#8d83a6' } },
  glassHouse: { roof: { kind: 'cornice', h: 5, d: 4, c: '#c9cee2' }, post: { every: 2, w: 4, d: 3, c: '#c0c6dc' }, foot: { h: 9, d: 3, c: '#9ba2bc' } },
  moonPalace: { roof: { kind: 'parapet', up: 8, b: 6, c: '#d3cbe2' }, belt: { kind: 'band', h: 5, d: 4, c: '#c9a552' }, post: { every: 3, w: 9, d: 4, c: '#c6bedb', cap: '#d9b45a' }, foot: { h: 11, d: 4, c: '#9088ac' } },
  // 淫魔の繁華街
  plaza: { roof: { kind: 'parapet', up: 8, b: 6, c: '#55497a' }, belt: { kind: 'band', h: 6, d: 5, c: '#7d72a6' }, post: { every: 0, w: 7, d: 3, c: '#4c4366' }, foot: { h: 9, d: 3, c: '#4a4362' } },
  rain: { roof: { kind: 'parapet', up: 8, b: 6, c: '#3c3654' }, belt: { kind: 'band', h: 4, d: 3, c: '#48426a' }, post: { every: 5, w: 6, d: 4, c: '#332f48' }, foot: { h: 8, d: 3, c: '#3a3650' } },
  slum: { roof: { kind: 'parapet', up: 6, b: 5, c: '#4a4038' }, belt: { kind: 'band', h: 5, d: 4, c: '#51463c' }, foot: { h: 7, d: 3, c: '#3c342e' } },
  arcade: { roof: { kind: 'parapet', up: 9, b: 7, c: '#8f86a8' }, foot: { h: 7, d: 3, c: '#5a5068' } },   // 2026-12-31：屋根の骨を受ける、鉄の縁
  // 東洋の町の、竹林と参道（2026-12-31）：林と庵の足もとの、低いふち石だけ（上は、葉と茅の屋根）
  bamboo: { foot: { h: 6, d: 4, c: '#4c5244' } },
  festival: { foot: { h: 6, d: 4, c: '#56504e' } },
  shack: { roof: { kind: 'cornice', h: 3, d: 7, c: '#74747f' }, post: { every: 0, w: 5, d: 2, c: '#6e553e' }, foot: { h: 5, d: 2, c: '#4a3828' } },   // 貧民街の小屋（トタンの軒）
  club: { roof: { kind: 'cornice', h: 6, d: 4, c: '#3a2452' }, post: { every: 4, w: 7, d: 4, c: '#2a1a3e' }, foot: { h: 7, d: 3, c: '#241634' } },
  tavern: { roof: { kind: 'cornice', h: 7, d: 4, c: '#6e4526' }, post: { every: 3, w: 7, d: 4, c: '#5a3820' }, foot: { h: 8, d: 3, c: '#3a2212' } },
  casino: { roof: { kind: 'cornice', h: 7, d: 4, c: '#d8a93a' }, post: { every: 3, w: 8, d: 4, c: '#5e1428', cap: '#ffd36b' }, foot: { h: 9, d: 3, c: '#3a0c18' } }
};
export const wallTrimOf = (terrain) => TRIMS[terrain] ?? null;

/** 狐の社の土塀：瓦の軒と、石の土台 */
export const COURT_TRIM = { roof: KAWARA, foot: { h: 12, d: 4, c: '#77716a' } };
const byStyle = new WeakMap();
/**
 * 高い所の作り（styles.js の reliefStyleOf）から、壁の出っぱりを決める（ステージ 1・4・5）。色は、ふち石に合わせる
 *   how：WALL_TRIM の 1 つ（every：柱を何マスごとに立てるか。0 は壁の角だけ／quoin：石積みの柱／to・k：ふち石の色を、どの色へどれだけ寄せるか）
 */
export function trimOfStyle(st, how) {
  let t = byStyle.get(st);
  if (t !== undefined) return t;
  const top = st.cope?.top;
  const deep = (k) => mix(top, st.trimTo ?? how.to, Math.min(1, how.k + k));   // trimTo：石の色に合わせた、かげの色（地下水路。2026-12-31）
  t = top ? {
    roof: { kind: 'cornice', h: 8, d: 5, c: deep(0) },
    post: { every: how.every, w: how.w, d: how.d, c: deep(how.quoin ? 0.06 : 0.12), quoin: how.quoin, cap: st.cope.line && !how.quoin ? mix(st.cope.line, how.to, 0.3) : undefined },
    belt: how.belt ? { kind: 'band', ...how.belt, c: deep(0.14) } : undefined,
    foot: { h: 11, d: how.d + 1, c: deep(0.16) }
  } : null;
  byStyle.set(st, t);
  return t;
}
/** ステージ 1・4・5 の壁の出っぱりの形 */
export const WALL_TRIM = {
  dungeon: { every: 4, w: 16, d: 6, quoin: true, to: '#1c1230', k: 0.52 },   // 石の地下迷宮：石積みの控え柱
  mansion: { every: 0, w: 7, d: 4, to: '#1a0c22', k: 0.36 },   // 屋敷：壁の絵に柱が描いてあるので、角だけ
  brothel: { every: 0, w: 9, d: 4, to: '#2c0a24', k: 0.6, belt: { h: 16, d: 4, up: 17 } }   // 淫魔城：壁の色に寄せた、暗い柱。階のさかい目の帯は、壁の絵の黒い帯の上に重ねる
};

/** 瓦の斜面（左から右へ 4 列。上が奥・下が軒先） */
const slopeArt = (st, T) => art(`wt:s:${st.tile}:${st.out}:${T}`, T, 24, (g) => {
  box(g, st.tile, 0, 0, T, 24);
  const w = T / 4;
  for (let c = 0; c < 4; c++) {
    const gr = g.createLinearGradient(c * w, 0, c * w + w, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.2, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, st.hi); gr.addColorStop(0.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = gr; g.fillRect(c * w, 0, w, 24);
  }
  box(g, 'rgba(0,0,0,0.35)', 0, 11, T, 1.5);
  box(g, 'rgba(255,255,255,0.14)', 0, 12.5, T, 1);
  box(g, 'rgba(255,255,255,0.18)', 0, 22, T, 2);
});
/** 軒先：丸い瓦の頭が並ぶ */
const edgeArt = (st, T) => art(`wt:e:${st.edge}:${st.f}:${T}`, T, 12, (g) => {
  box(g, st.edge, 0, 0, T, 12);
  box(g, st.wood, 0, 8, T, 4);
  const w = T / 4;
  for (let c = 0; c < 4; c++) {
    g.fillStyle = st.gold ?? st.hi; g.beginPath(); g.ellipse(c * w + w / 2, 4.5, w * 0.26, 4.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(c * w + w / 2, 5, w * 0.12, 2, 0, 0, Math.PI * 2); g.fill();
  }
});
/** 帯・柱・土台の面（上に光、下に影。色は、掛ける色で） */
const mouldArt = (T) => art(`wt:m:${T}`, T, 16, (g) => {
  box(g, '#ffffff', 0, 0, T, 16);
  fade(g, 0, 3, T, 13, 'rgba(0,0,0,0)', 'rgba(0,0,0,0.42)');
  box(g, 'rgba(0,0,0,0.22)', 0, 9, T, 1.5);
});

/** 石積みの柱（長い石と短い石が、交互に積んである。色は、掛ける色で） */
const quoinArt = () => art('wt:q', 16, 40, (g) => {
  box(g, '#ffffff', 0, 0, 16, 40);
  for (let i = 0; i < 4; i++) {
    const y = i * 10, w = i % 2 ? 13 : 16;
    fade(g, 0, y, 16, 10, 'rgba(255,255,255,0)', 'rgba(0,0,0,0.28)');
    box(g, 'rgba(0,0,0,0.55)', 0, y + 9, 16, 1);
    if (w < 16) { box(g, 'rgba(0,0,0,0.34)', w, y, 16 - w, 9); box(g, 'rgba(0,0,0,0.34)', 0, y, 1.5, 9); }
    box(g, 'rgba(255,255,255,0.5)', 1, y, w - 2, 1);
  }
});

/** 横の壁の足もと：f は床の高さ [北のはし, 南のはし]（無ければ 0）。段のわきなら、坂に沿わせる（rise）。south：南から北へ数える面 */
function footing(f, south = false) {
  if (!f) return { b: 0 };
  const [p, q] = south ? [f[1], f[0]] : f, b = Math.min(p, q);
  return p === q ? { b } : { b, mid: (p + q) / 2, rise: (u) => p + (q - p) * u - b };
}
const shade = (c, k) => [Math.min(1.4, c[0] * k), Math.min(1.4, c[1] * k), Math.min(1.4, c[2] * k)];

/**
 * 壁 1 マスの出っぱり。壁の箱を描いたあとに呼ぶ
 *   H：壁の高さ／stories：階の数／open：{ n, s, w, e } その辺が、壁でないか／cell：{ x, y } マス（柱の並び）
 *   bare：柱を立てない（黒板のマス・そのとなり）
 */
export function wallTrimGL(P, x0, y0, T, H, trim, open, cell, { stories = 1, alpha = 1, tint = [1, 1, 1], bare = false } = {}) {
  if (!trim) return;
  const x1 = x0 + T, y1 = y0 + T;
  const G = (x, y, h) => P.ground(x, y, h);
  const col = (c, k = 1) => [c[0] * tint[0] * k, c[1] * tint[1] * k, c[2] * tint[2] * k, alpha];
  const seeW = open.w && P.tx < x0, seeE = open.e && P.tx > x1;
  // 辺ごとの、壁の面に沿った点（u：0〜1・外へ o・高さ h）。k：その向きの明るさ
  const sides = [];
  if (seeW) sides.push({ at: (u, o, h) => G(x0 - o, y0 + T * u, h), a0: open.n, a1: open.s, k: 0.62, along: cell.y, ...footing(cell.fw), near: () => false });
  if (seeE) sides.push({ at: (u, o, h) => G(x1 + o, y1 - T * u, h), a0: open.s, a1: open.n, k: 0.68, along: cell.y, ...footing(cell.fe, true), near: () => true });
  if (open.s) sides.push({ at: (u, o, h) => G(x0 + T * u, y1 + o, h), a0: open.w, a1: open.e, k: 1, along: cell.x, b: 0, front: true, near: (u) => P.tx < x0 + T * u });   // near：柱の、始まりがわの横の面が見えるか

  /** 出っぱりの 1 面：上（奥・高い）から下（外・低い）へ。角では、外へ出たぶんだけ広げる */
  const strip = (S, img, o0, h0, o1, h1, c0, c1 = c0, ih = img?.height ?? 0) => {
    const e = (o, side) => (side ? o / T : 0);
    glQuad(img, S.at(-e(o0, S.a0), o0, h0), S.at(1 + e(o0, S.a1), o0, h0), S.at(1 + e(o1, S.a1), o1, h1), S.at(-e(o1, S.a0), o1, h1), 0, 0, img ? img.width : 0, ih, [c0, c0, c1, c1]);
  };
  const dark = (S, h0, h1, a) => strip(S, null, 0.2, h0, 0.2, h1, [0.03, 0.01, 0.06, a * alpha], [0.03, 0.01, 0.06, 0]);

  const eave = (S, st, h) => {
    const lo = h - st.drop;
    dark(S, lo, lo - 30, 0.5);
    strip(S, slopeArt(st, T), -3, h + 1, st.out, lo, col([1, 1, 1], S.k * 0.75), col([1, 1, 1], S.k * 1.1));
    strip(S, edgeArt(st, T), st.out, lo, st.out, lo - st.f, col([1, 1, 1], S.k));
  };
  /** 帯（回りぶち・腰の帯・土台）：上の面と、前の面。その下に影 */
  const mould = (S, st, top, foot = false) => {
    const c = rgba01(st.c);
    if (!foot) dark(S, top - st.h, top - st.h - 12, 0.42);
    strip(S, null, 0, top, st.d, top, col(shade(c, 1.3), S.k));
    strip(S, mouldArt(T), st.d, top, st.d, top - st.h, col(c, S.k));
  };

  for (const S of sides) {
    // 柱：並びの所と、壁の角
    if (trim.post && !bare) {
      const { every, w, d, c } = trim.post;
      const base = rgba01(c), top = trim.roof?.kind === 'cornice' ? H - 1 : H;
      const put = (u) => {
        const v = u + w / T;
        const q0 = trim.post.quoin ? quoinArt() : null, uw = q0?.width ?? 0, vh = q0 ? (q0.height * top) / 40 : 0;
        glQuad(q0, S.at(u, d, top), S.at(v, d, top), S.at(v, d, S.b), S.at(u, d, S.b), 0, 0, uw, vh, [col(shade(base, 1.18), S.k), col(shade(base, 0.8), S.k), col(shade(base, 0.45), S.k), col(shade(base, 0.7), S.k)]);
        // 柱の横：カメラの側だけ
        const q = S.near(u) ? u : v, m = S.front ? 0.55 : 1.05;
        glQuad(q0, S.at(q, 0, top), S.at(q, d, top), S.at(q, d, S.b), S.at(q, 0, S.b), 0, 0, uw * 0.4, vh, [col(shade(base, 0.9), m), col(shade(base, 1), m), col(shade(base, 0.55), m), col(shade(base, 0.45), m)]);
        if (trim.post.cap) {
          const g0 = rgba01(trim.post.cap);
          for (const h of [H - 9, S.b + 14]) glQuad(null, S.at(u, d + 0.6, h), S.at(v, d + 0.6, h), S.at(v, d + 0.6, h - 4), S.at(u, d + 0.6, h - 4), 0, 0, 0, 0, [col(g0, S.k), col(shade(g0, 0.8), S.k), col(shade(g0, 0.5), S.k), col(shade(g0, 0.65), S.k)]);
        }
      };
      if (S.a0 || (every && S.along % every === 0)) put(0);
      if (S.a1) put(1 - w / T);
    }
    if (trim.foot) mould(S.rise ? { ...S, at: (u, o, h) => S.at(u, o, h + S.rise(u)) } : S, trim.foot, S.b + trim.foot.h, true);   // S.b：となりの床の高さ（回廊・高台のわきの壁。2026-12-28）
    if (trim.belt) {
      for (let i = 1; i < stories; i++) {
        const at = (H * i) / stories;
        if ((S.mid ?? S.b) > at) continue;   // 階段が、帯より高い所：段の下に隠れる（2026-12-28）
        if (trim.belt.kind === 'eave') eave(S, trim.belt, at + 5);
        else mould(S, trim.belt, at + (trim.belt.up ?? trim.belt.h / 2));
      }
    }
  }
  // 上のはし
  const r = trim.roof;
  if (r?.kind === 'eave') for (const S of sides) eave(S, r, H);
  else if (r?.kind === 'cornice') for (const S of sides) mould(S, r, H);
  else if (r?.kind === 'parapet') {
    const c = rgba01(r.c), t = H + r.up, b = r.b;
    if (open.n) {   // 奥の立ち上がり：内がわの面が見える
      glQuad(null, G(x0, y0 + b, t), G(x1, y0 + b, t), G(x1, y0 + b, H), G(x0, y0 + b, H), 0, 0, 0, 0, col(shade(c, 0.6)));
      glQuad(null, G(x0, y0, t), G(x1, y0, t), G(x1, y0 + b, t), G(x0, y0 + b, t), 0, 0, 0, 0, col(shade(c, 1.15)));
    }
    if (open.w) {
      if (P.tx > x0 + b) glQuad(null, G(x0 + b, y1, t), G(x0 + b, y0, t), G(x0 + b, y0, H), G(x0 + b, y1, H), 0, 0, 0, 0, col(shade(c, 0.5)));
      glQuad(null, G(x0, y0, t), G(x0 + b, y0, t), G(x0 + b, y1, t), G(x0, y1, t), 0, 0, 0, 0, col(shade(c, 1.1)));
    }
    if (open.e) {
      if (P.tx < x1 - b) glQuad(null, G(x1 - b, y0, t), G(x1 - b, y1, t), G(x1 - b, y1, H), G(x1 - b, y0, H), 0, 0, 0, 0, col(shade(c, 0.5)));
      glQuad(null, G(x1 - b, y0, t), G(x1, y0, t), G(x1, y1, t), G(x1 - b, y1, t), 0, 0, 0, 0, col(shade(c, 1.1)));
    }
    if (open.s) glQuad(null, G(x0, y1 - b, t), G(x1, y1 - b, t), G(x1, y1, t), G(x0, y1, t), 0, 0, 0, 0, col(shade(c, 1.2)));
    for (const S of sides) {
      dark(S, H, H - 12, 0.4);
      strip(S, mouldArt(T), 0.3, t, 0.3, H, col(c, S.k));
    }
  }
}
