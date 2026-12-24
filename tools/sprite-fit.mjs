// File: tools/sprite-fit.mjs
// ドット絵の組み込み（tools/build-sprite.mjs）の、コマの大きさを測る・そろえる計算（2026-12-24）
/** 髪の目印の緑か */
export const isHairKey = (r, g, b) => g >= 100 && g > r * 1.5 + 30 && g > b * 1.5 + 30;

// ---- 64×96 ちょうどの絵の、体の大きさをそろえる（2026-12-24） ----
//   生成した絵は、耳・角まで 64×96 に収めるので、体がほかの子より小さく（15% ほど）、足の下にも余白がある。そのまま並べると、小さく、浮いて見える。
//   また、腕を広げたコマは、横 64 画素に収めるために、体ごと小さく描かれていて（最大 24%）、動かすと縮んだり戻ったりする。
//   ・体の高さ（足の裏〜緑の髪のてっぺん）が、ほかの子と同じになる縮尺で出す。ドットは 2 倍の最近傍で、崩さない
//   ・FIT_FRAMES の動きは、体も頭も小さいコマだけを、同じ動きの大きいコマと同じ高さに広げる（かがむ・踏みこむコマは、頭の大きさが変わらないので、そのまま）
//   髪を緑で描かない絵（主人公・冒険者など）は、これまでどおり、そのまま使う
export const FIT_DOT = 2;            // 1 ドットを、シートの何画素で出すか
const FIT_FRAMES = new Set(['charm', 'bind_down', 'bind_side', 'bind_up', 'attack_up', 'skill_cast', 'skill_signature']);
const UPRIGHT = new Set(['charm', 'bind_down', 'bind_side', 'bind_up']);   // いつも立っている動き：高さだけで決める（後ろ姿で髪が広がると、頭の幅が小さく見えない）
const FIT_MIN = 0.97;         // 体の高さ・頭の幅が、どちらもこれ未満なら「小さく描かれたコマ」
const FIT_MAX = 1.4;

/** コマの中の、絵の高さ・足の下の余白・頭の幅（緑の髪の、てっぺんから絵の 20% まで。緑が無ければ null） */
export function measureFinal({ data, w, h }) {
  let top = -1, bottom = -1, hairTop = -1;
  const green = (x, y) => { const i = (y * w + x) * 4; return data[i + 3] > 0 && isHairKey(data[i], data[i + 1], data[i + 2]); };
  for (let y = 0; y < h; y++) {
    let any = 0, hair = 0;
    for (let x = 0; x < w; x++) { if (data[(y * w + x) * 4 + 3] > 0) any += 1; if (green(x, y)) hair += 1; }
    if (any) { bottom = y; if (top < 0) top = y; }
    if (hairTop < 0 && hair >= 4) hairTop = y;
  }
  if (top < 0) return null;
  const tall = bottom - top + 1;
  let x0 = w, x1 = -1;
  if (hairTop >= 0) for (let y = hairTop; y < Math.min(h, hairTop + Math.round(tall * 0.2)); y++) for (let x = 0; x < w; x++) if (green(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  return { top, bottom, tall, head: x1 >= x0 ? x1 - x0 + 1 : null };
}

/** 動きごとの測った値（描いたコマの順）→ コマごとの、広げる倍率（1 ならそのまま） */
export function fitScales(mid, list) {
  if (!FIT_FRAMES.has(mid)) return list.map(() => 1);
  const ref = list.reduce((a, b) => (b && (!a || b.tall > a.tall) ? b : a), null);
  return list.map((m) => {
    if (!m || !ref || m.tall / ref.tall >= FIT_MIN) return 1;
    if (!UPRIGHT.has(mid) && m.head && ref.head && m.head / ref.head >= FIT_MIN) return 1;
    return Math.min(FIT_MAX, ref.tall / m.tall);
  });
}

/** 最近傍で k 倍にして、足の下の余白（foot 行）を落とす。横の真ん中は、真ん中のまま */
export function enlarge(f, k, foot) {
  const srcH = f.h - foot;
  const w = Math.round(f.w * k), h = Math.round(srcH * k);
  const data = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y + 0.5) / k));
    for (let x = 0; x < w; x++) {
      const s = (sy * f.w + Math.min(f.w - 1, Math.floor((x + 0.5) / k))) * 4;
      f.data.copy(data, (y * w + x) * 4, s, s + 4);
    }
  }
  return { ...f, data, w, h, feetX: (w - 1) / 2 };
}

// ---- 背景（マゼンタ）を抜いたときの傷を直す（2026-12-24） ----
//   生成した絵は、ピンク・紫の明るい所が背景といっしょに抜かれて、体に小さな穴があいていることがある（1 コマに数十個。床が透けて見える）。輪郭にもマゼンタが混ざる
const SPECK = 4;              // これ以下の画素の穴は、輪郭に囲まれたもの以外、傷とみなす
const HOLE_MAX = 120;
const spillOf = (d, i) => Math.min(d[i], d[i + 2]) - d[i + 1];   // マゼンタ・紫・ピンクの強さ
const isDark = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]) < 95;

/** 穴を埋めるか：size 画素の数・dark まわりの黒い輪郭の割合・pink まわりのピンク・紫の面の割合。腕と体・脚のすき間は、輪郭に囲まれているので埋めない */
export const isDamage = ({ size, dark, pink }) => (size <= SPECK ? dark < 0.7 : size <= HOLE_MAX && dark <= 0.3 && pink >= 0.66);

/** 体の中の穴（外とつながっていない透明）を探す → [{ cells: [番号…], size, dark, pink }] */
export function findHoles({ data, w, h }) {
  const seen = new Uint8Array(w * h);
  const clear = (n) => data[n * 4 + 3] === 0;
  const holes = [];
  for (let n0 = 0; n0 < w * h; n0++) {
    if (seen[n0] || !clear(n0)) continue;
    const stack = [n0], cells = [], rim = new Set();
    let open = false;
    seen[n0] = 1;
    while (stack.length) {
      const n = stack.pop();
      const x = n % w, y = (n - x) / w;
      cells.push(n);
      for (const [X, Y] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (X < 0 || Y < 0 || X >= w || Y >= h) { open = true; continue; }
        const m = Y * w + X;
        if (!clear(m)) rim.add(m);
        else if (!seen[m]) { seen[m] = 1; stack.push(m); }
      }
    }
    if (open) continue;
    let dark = 0, pink = 0;
    for (const m of rim) { if (isDark(data, m * 4)) dark += 1; else if (spillOf(data, m * 4) > 25) pink += 1; }
    holes.push({ cells, size: cells.length, dark: dark / rim.size, pink: pink / rim.size });
  }
  return holes;
}

/** 傷の穴を、まわりの色で、外側から埋める（ピンク・紫の面の穴は、その色だけで。飾りの金色などをにじませない。輪郭の黒は、ほかに色があれば使わない）。data を書きかえて、埋めた画素の数を返す */
export function fillHoles(f) {
  const { data, w, h } = f;
  let filled = 0;
  for (const hole of findHoles(f)) {
    if (!isDamage(hole)) continue;
    let rest = hole.cells;
    let pinkOnly = hole.pink >= 0.5;
    while (rest.length) {
      const put = [], next = [];
      for (const n of rest) {
        const x = n % w, y = (n - x) / w;
        const near = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const X = x + dx, Y = y + dy;
          if ((dx || dy) && X >= 0 && Y >= 0 && X < w && Y < h && data[(Y * w + X) * 4 + 3] > 0) near.push((Y * w + X) * 4);
        }
        if (!near.some((i) => i === n * 4 - 4 || i === n * 4 + 4 || i === (n - w) * 4 || i === (n + w) * 4)) { next.push(n); continue; }
        const lit = near.filter((i) => !isDark(data, i) && (!pinkOnly || spillOf(data, i) > 25));
        if (pinkOnly && !lit.length) { next.push(n); continue; }
        const use = lit.length ? lit : near;
        const mean = [0, 1, 2].map((c) => use.reduce((s, i) => s + data[i + c], 0) / use.length);
        put.push([n, mean.map(Math.round)]);
      }
      for (const [n, c] of put) { data[n * 4] = c[0]; data[n * 4 + 1] = c[1]; data[n * 4 + 2] = c[2]; data[n * 4 + 3] = 255; }
      filled += put.length;
      if (!put.length && !pinkOnly) break;
      if (!put.length) pinkOnly = false;   // もう、その色のとなりが無い：ほかの色でも埋める
      rest = next;
    }
  }
  return filled;
}

/** 輪郭（透明のとなり）に混ざったマゼンタを抜く：内側の画素より紫みが強いぶんだけ、赤と青を下げる。data を書きかえて、直した画素の数を返す */
export function despillEdge({ data, w, h }) {
  const open = (x, y) => x < 0 || y < 0 || x >= w || y >= h || data[(y * w + x) * 4 + 3] === 0;
  const edge = (x, y) => open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1);
  const fix = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (open(x, y) || !edge(x, y)) continue;
    let inner = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!open(x + dx, y + dy) && !edge(x + dx, y + dy)) inner = Math.max(inner, spillOf(data, ((y + dy) * w + x + dx) * 4));
    const over = spillOf(data, (y * w + x) * 4) - inner;
    if (over > 20) fix.push([(y * w + x) * 4, over]);
  }
  for (const [i, over] of fix) { data[i] -= over; data[i + 2] -= over; }
  return fix.length;
}
