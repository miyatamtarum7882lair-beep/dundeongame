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

/**
 * 穴を埋めるか：size 画素の数・dark まわりの黒い輪郭の割合・pink まわりのピンク・紫の面の割合。腕と体・脚のすき間は、輪郭に囲まれているので埋めない
 * k：64×96 の絵の 1 画素が、この絵では何画素ぶんか（面積の比）。大きい絵では、同じ傷でも画素の数が増える（2026-12-24）
 *   大きい絵（k > 1）では、lined（すぐ外側に黒い輪郭がある割合）も見る：腕と体の間・しっぽの輪の中は、ぐるりと輪郭で囲まれている。服の抜けは、どこかで服の色とじかに接している
 */
export const isDamage = ({ size, dark, pink, lined = 1 }, k = 1, loose = false) => {
  if (k <= 1) return size <= SPECK ? dark < 0.7 : size <= HOLE_MAX && dark <= 0.3 && pink >= 0.66;
  if (size <= SPECK) return dark < 0.7;
  if (size > HOLE_MAX * k * 3) return false;
  if (loose) return pink >= 0.3;   // 紫の帽子・手袋・リボンの人（spriteStyle.js の CLOTH_LOOSE）：抜けも黒い輪郭で囲まれている
  // 小さい抜け（目・帽子の飾りなど）は、少しあまく見る：細いすき間を埋めても目立たないが、目が透けると目立つ
  return (dark <= 0.3 && pink >= 0.66) || (pink >= 0.6 && lined < 0.9) || (pink >= 0.45 && lined < 0.75) || (pink >= 0.3 && lined < 0.55) || (size <= 5 * k && pink >= 0.32 && lined < 0.7);
};

/** 体の中の穴（外とつながっていない透明）を探す → [{ cells: [番号…], size, dark, pink, lined }]。reach：lined を見るとき、穴のふちから何画素まで輪郭を探すか */
export function findHoles({ data, w, h }, reach = 1) {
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
    const inside = new Set(cells);
    let sides = 0, lined = 0;
    for (const n of cells) {
      const x = n % w;
      for (const [ok, d] of [[x > 0, -1], [x < w - 1, 1], [n >= w, -w], [n + w < w * h, w]]) {
        if (!ok || inside.has(n + d)) continue;
        sides += 1;
        for (let r = 1; r <= reach; r++) { const m = n + d * r; if (m >= 0 && m < w * h && !clear(m) && isDark(data, m * 4)) { lined += 1; break; } }
      }
    }
    holes.push({ cells, size: cells.length, dark: dark / rim.size, pink: pink / rim.size, lined: sides ? lined / sides : 1 });
  }
  return holes;
}

/** 傷の穴を、まわりの色で、外側から埋める（ピンク・紫の面の穴は、その色だけで。飾りの金色などをにじませない。輪郭の黒は、ほかに色があれば使わない）。data を書きかえて、埋めた画素の数を返す */
export function fillHoles(f, k = 1, holes = findHoles(f), loose = false) {   // holes：先に見つけてある穴（ふちの混ざりを抜いた絵で見分けて、もとの絵の色で埋めるとき）
  const { data, w, h } = f;
  let filled = 0;
  for (const hole of holes) {
    if (!isDamage(hole, k, loose)) continue;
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

// ---- 大きい元絵（1 コマ 216×324 など）の背景を抜く（2026-12-24） ----
//   元絵の大きさのまま、傷とマゼンタの混ざりを直してから縮める。縮めたあとより、混ざった割合が正しく分かる
const KEY_NEAR = 90;          // 背景の色との距離が、これ未満なら背景の候補
const KEY_CORE = 30;          // これ未満なら、背景そのもの
const KEY_REACH = 2;          // 背景そのものから、この画素数までは、にじんだふちとして抜く
const RIM = 2;                // 背景の色が混ざるふちの幅
const keyDist = (d, i) => Math.hypot(d[i] - 255, d[i + 1], d[i + 2] - 255);

/**
 * マゼンタの背景を透明にする。絵の外とつながった所は、近い色もぜんぶ抜く。
 *   体の中に囲まれた所は、背景そのものの色と、そのふちだけを抜く（しっぽの先のハート・ステンドグラスのヴェールなど、背景に近いピンク・紫の面が、服ごと抜けていた）
 *   lace：透けたレースの羽などの子。囲まれた所も、近い色までぜんぶ抜く
 */
export function keyBackground({ data, w, h }, { lace = false } = {}) {
  const n = w * h;
  const near = new Uint8Array(n);   // 1 候補・2 外とつながった候補
  for (let p = 0; p < n; p++) if (keyDist(data, p * 4) < KEY_NEAR) near[p] = 1;
  const flood = (stack) => {
    while (stack.length) {
      const p = stack.pop(), x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && near[q] === 1) { near[q] = 2; stack.push(q); }
    }
  };
  const start = [];
  for (let p = 0; p < n; p++) if (near[p] === 1 && (p % w === 0 || p % w === w - 1 || p < w || p >= n - w)) { near[p] = 2; start.push(p); }
  flood(start);
  let kept = 0;
  let front = [];
  const cut = new Uint8Array(n);
  for (let p = 0; p < n; p++) if (near[p] === 1 && keyDist(data, p * 4) < KEY_CORE) { cut[p] = 1; front.push(p); }
  for (let r = 0; r < KEY_REACH; r++) {
    const next = [];
    for (const p of front) { const x = p % w; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && near[q] === 1 && !cut[q]) { cut[q] = 1; next.push(q); } }
    front = next;
  }
  for (let p = 0; p < n; p++) { if (near[p] === 2 || cut[p] || (lace && near[p])) data[p * 4 + 3] = 0; else if (near[p] === 1) kept += 1; }
  return kept;
}

/**
 * ふち（透明から RIM 画素まで）に混ざったマゼンタを抜いて、混ざる前の色に戻す：混ざった割合 t ＝ 内側より紫みが強いぶん。元の色 ＝（いまの色 − t × マゼンタ）÷（1 − t）
 *   内側が無い細い物（ひも・しっぽ）は、近くの画素のうち、紫みの弱いほうを元の色とみなす（ピンクのひもは、ピンクのまま）。data を書きかえて、直した画素の数を返す
 */
export function unmixRim({ data, w, h }) {
  const n = w * h;
  const depth = new Uint8Array(n).fill(9);   // 透明からの近さ（斜めも 1）
  let front = [];
  for (let p = 0; p < n; p++) if (data[p * 4 + 3] === 0) { depth[p] = 0; front.push(p); }
  const around = (p, r, fn) => { const x = p % w, y = (p - x) / w; for (let Y = Math.max(0, y - r); Y <= Math.min(h - 1, y + r); Y++) for (let X = Math.max(0, x - r); X <= Math.min(w - 1, x + r); X++) fn(Y * w + X); };
  // 細いすき間（脚の間など）は、背景の色が薄まって、透明な画素が 1 つも無いことがある：透明な所から続く「濃いマゼンタの細い筋」も、ふちとして扱う
  const lineOf = (p) => { const i = p * 4, m = Math.min(data[i], data[i + 2]); return data[i + 3] > 0 && m > 95 && data[i + 1] < m * 0.2 && Math.abs(data[i] - data[i + 2]) < 50; };
  const plain = (p) => data[p * 4 + 3] > 0 && spillOf(data, p * 4) < 45;
  const slit = (p) => { const x = p % w; let a = false, b = false; for (let k = 1; k <= 4; k++) { if (x - k >= 0 && plain(p - k)) a = true; if (x + k < w && plain(p + k)) b = true; } if (a && b) return true; a = b = false; for (let k = 1; k <= 4; k++) { if (p - k * w >= 0 && plain(p - k * w)) a = true; if (p + k * w < n && plain(p + k * w)) b = true; } return a && b; };
  const line = [];
  const stack = front.slice();
  while (stack.length) around(stack.pop(), 1, (q) => { if (depth[q] === 9 && lineOf(q) && slit(q)) { depth[q] = 1; line.push(q); stack.push(q); } });
  front = front.concat(line);
  for (let r = 1; r <= RIM; r++) {
    const next = [];
    for (const p of front) around(p, 1, (q) => { if (depth[q] === 9) { depth[q] = r; next.push(q); } });
    front = next;
  }
  const fix = [];
  const share = new Float32Array(n);   // 混ざった割合
  for (let p = 0; p < n; p++) {
    if (depth[p] < 1 || depth[p] > RIM) continue;
    const s = spillOf(data, p * 4);
    if (s < 12) continue;
    let inner = -1;
    const thin = [];
    around(p, RIM + 1, (q) => { if (depth[q] === 9) inner = Math.max(inner, spillOf(data, q * 4), 0); });
    if (inner < 0 && depth[p] > 1) continue;   // 細い物のしん：外側だけ直す（黒い輪郭にはさまれた紫のしっぽを、茶色にしない）
    if (inner < 0) { around(p, 2, (q) => { if (depth[q] > 0) thin.push(spillOf(data, q * 4)); }); thin.sort((a, b) => a - b); inner = Math.max(0, thin[thin.length >> 2]); }
    if (s - inner < 12) continue;
    share[p] = Math.min(0.9, (s - inner) / (255 - inner));
  }
  // 混ざりは、外側ほど強い：すぐ外側の画素が混ざっていなければ、その内側の紫は、もともとの色（黒い輪郭にはさまれた、細い紫のしっぽ・ひも）
  for (let p = 0; p < n; p++) {
    if (!share[p]) continue;
    let t = share[p];
    if (depth[p] > 1) { let outer = 0; around(p, 1, (q) => { if (depth[q] < depth[p]) outer = Math.max(outer, share[q]); }); t = Math.min(t, outer); }
    if (t > 0) fix.push([p * 4, t]);
  }
  for (const [i, t] of fix) for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c] - (c === 1 ? 0 : 255 * t)) / (1 - t))));
  return fix.length;
}

/**
 * 黒い輪郭のさらに外に付いた、明るい桃色の画素を消す（減色のときに、輪郭と背景の間の色が、服の桃色に化けたもの。足うら悪魔など）。外側から、なくなるまで（3 回まで）
 *   すぐ内側に同じ色の面があれば、絵の一部なので残す。消した画素の数を返す
 */
export function dropHalo({ data, w, h }) {
  let total = 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : (y * w + x) * 4);
  for (let pass = 0; pass < 3; pass++) {
    const drop = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = at(x, y);
      if (data[i + 3] === 0 || spillOf(data, i) <= 45 || data[i + 1] < 55) continue;
      let out = false, dark = false, kin = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const j = at(x + dx, y + dy);
        if (j < 0 || j === i) continue;
        const next = Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
        if (data[j + 3] === 0) { if (next && (!dx || !dy)) out = true; continue; }   // 斜めだけなら、輪郭の内側（リボンの角など）
        if (next && isDark(data, j)) dark = true;
        if (Math.abs(data[j] - data[i]) + Math.abs(data[j + 1] - data[i + 1]) + Math.abs(data[j + 2] - data[i + 2]) < 90) kin += 1;
      }
      if (out && dark && kin <= 6) drop.push(i);
    }
    for (const i of drop) data[i + 3] = 0;
    total += drop.length;
    if (!drop.length) break;
  }
  return total;
}

/**
 * 黒い輪郭のそとに付いた、暗い赤の細い線・点を消す（2026-12-29）。絵が 36 色に減らされて届くと、輪郭と背景の混ざった画素が、マゼンタでなく、暗い赤（141,24,57 など）に化ける。
 *   色では服の赤と見分けられないので、形で見る：背景に触れていて、内側が黒い輪郭だけの、細いかたまり。服・羽・しっぽの赤は、内側に服の色が続くので残る。消した画素の数を返す
 */
export function dropStain({ data, w, h }) {
  const n = w * h, seen = new Uint8Array(n);
  const hot = (p) => { const i = p * 4, r = data[i], g = data[i + 1], b = data[i + 2]; return data[i + 3] > 0 && r > 84 && r < 185 && g < 70 && r - g > 58 && b - g > 10 && b < r + 8; };
  const ink = (p) => data[p * 4] + data[p * 4 + 1] + data[p * 4 + 2] < 165;
  let total = 0;
  for (let p0 = 0; p0 < n; p0++) {
    if (seen[p0] || !hot(p0)) continue;
    const list = [p0]; seen[p0] = 1;
    let clear = 0, dark = 0, other = 0;
    for (let k = 0; k < list.length; k++) {
      const x = list[k] % w, y = (list[k] - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
        const q = (y + dy) * w + x + dx;
        if (hot(q)) { if (!seen[q]) { seen[q] = 1; list.push(q); } continue; }
        if (dx && dy) continue;
        if (data[q * 4 + 3] === 0) clear++; else if (ink(q)) dark++; else other++;
      }
    }
    if (!clear || !dark || other > dark * 0.12 || clear < list.length * 0.6) continue;   // 内側に服や肌の色が続く・太いかたまり：絵の一部
    for (const p of list) data[p * 4 + 3] = 0;
    total += list.length;
  }
  // 長い輪郭のとちゅうで、内側の赤とつながっていた所：片側が背景・反対側が黒い輪郭・両どなりに服の色が無い画素だけ
  const drop = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x;
    if (!hot(p)) continue;
    const blank = (q) => data[q * 4 + 3] === 0, plain = (q) => blank(q) || ink(q) || hot(q);
    for (const [d, side] of [[1, w], [-1, w], [w, 1], [-w, 1]]) if (blank(p + d) && !blank(p - d) && ink(p - d) && plain(p + side) && plain(p - side)) { drop.push(p); break; }
  }
  for (const p of drop) data[p * 4 + 3] = 0;
  return total + drop.length;
}

/** 囲まれた穴のうち、服が背景と同じ色で塗られていた所を、その服の色で塗る（data/spriteStyle.js の CLOTH_FILL）。塗った画素の数を返す */
export function fillCloth(f, { color, min = 0, pink = 0.4, brush = 0, below = 0 }) {
  let filled = 0;
  let holes = findHoles(f);
  if (brush) {
    // 服の線がとぎれて、外とつながっている所：太さ brush の筆で外側をなぞり、筆が届かない透明な所も、服とみなす（below：この高さより下だけ。髪のすき間は塗らない）
    const { data, w, h } = f;
    const wall = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 0) for (let Y = Math.max(0, y - brush); Y <= Math.min(h - 1, y + brush); Y++) for (let X = Math.max(0, x - brush); X <= Math.min(w - 1, x + brush); X++) wall[Y * w + X] = 1;
    const reach = new Uint8Array(w * h), stack = [0];
    reach[0] = 1;
    while (stack.length) { const p = stack.pop(), x = p % w; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !wall[q] && !reach[q]) { reach[q] = 1; stack.push(q); } }
    const c = Buffer.from(data);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (reach[y * w + x]) for (let Y = Math.max(0, y - brush); Y <= Math.min(h - 1, y + brush); Y++) for (let X = Math.max(0, x - brush); X <= Math.min(w - 1, x + brush); X++) reach[Y * w + X] ||= 2;
    // 筆が届いた所を「外」にして、残った透明を、もう一度かたまりに分ける
    for (let p = 0; p < w * h; p++) if (reach[p]) { c[p * 4 + 3] = 255; c[p * 4] = c[p * 4 + 1] = c[p * 4 + 2] = 0; }
    holes = holes.concat(findHoles({ data: c, w, h }).filter((q) => Math.min(...q.cells) >= below * h * w).map((q) => ({ ...q, pink: 1 })));
  }
  for (const hole of holes) {
    if (hole.size < min || hole.pink < pink) continue;
    for (const p of hole.cells) { f.data[p * 4] = color[0]; f.data[p * 4 + 1] = color[1]; f.data[p * 4 + 2] = color[2]; f.data[p * 4 + 3] = 255; }
    filled += hole.size;
  }
  return filled;
}

/**
 * 瞳・服が、背景とまったく同じ色で塗られている子の、囲まれた穴を、本来の色に戻す（data/spriteStyle.js の KEY_PAINT。2026-12-26）。塗った画素の数を返す
 *   frames：横に並んだコマの数（高さの割合は、コマごとに測る）。reach：findHoles と同じ
 */
export function fillKeyPaint(f, { iris = null, eye = 0.31, max = 40, cloth = null, body = [0.36, 0.74] }, frames = 1, reach = 1) {
  const { data, w, h } = f;
  const fw = w / frames;
  const span = Array.from({ length: frames }, () => [h, -1]);   // コマごとの、絵の上と下
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 0) { const s = span[Math.min(frames - 1, Math.floor(x / fw))]; if (y < s[0]) s[0] = y; if (y > s[1]) s[1] = y; }
  const eyeMax = max * (h / 324) ** 2, tiny = 12 * (h / 324) ** 2, wide = 60 * (h / 324) ** 2;
  // 髪がすぐそばにある、輪郭で囲まれた小さな穴は、瞳ではなく、髪と首・手のすき間
  const nearHair = (hole) => hole.cells.some((p) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const i = (p + dy * w + dx) * 4; if (i >= 0 && i < data.length && data[i + 3] > 0 && isHairKey(data[i], data[i + 1], data[i + 2])) return true; } return false; });
  let filled = 0;
  for (const hole of findHoles(f, reach)) {
    const x = hole.cells[0] % w;
    const [top, bottom] = span[Math.min(frames - 1, Math.floor(x / fw))];
    const y = hole.cells.reduce((s, p) => s + (p - (p % w)) / w, 0) / hole.size;
    const at = (y - top) / Math.max(1, bottom - top);
    const soft = hole.lined < 0.9;   // 黒い輪郭で、ぐるりと囲まれてはいない
    let tone = null;
    if (at < eye) { if (iris && (soft ? hole.size <= eyeMax : hole.size <= tiny && !nearHair(hole))) tone = () => iris; }
    else if (cloth && (soft || (at >= body[0] && at <= body[1]))) {
      const inside = new Set(hole.cells);
      const edge = (p) => [p + 1, p + 2, p + w, p + 2 * w].some((q) => !inside.has(q));
      tone = (p) => (hole.size >= wide && edge(p) ? cloth[1] : cloth[0]);
    }
    if (!tone) continue;
    for (const p of hole.cells) { const c = tone(p); data[p * 4] = c[0]; data[p * 4 + 1] = c[1]; data[p * 4 + 2] = c[2]; data[p * 4 + 3] = 255; }
    filled += hole.size;
  }
  return filled;
}

/**
 * 腰から下だけを、足元の中心で左右反転したコマ（2026-12-26。data/portraitLooks.js の HALF_FLOP）：横で結んだ髪・帽子の先・顔を動かさずに、反対の足を出させる
 *   band：つなぎ目を探す高さ（絵のてっぺん 0〜足の裏 1）。3 つ目に 'seam' と書くと、つなぎ目を曲げる（flopSeam）。上の段と、反転した下の段が、いちばんなめらかにつながる高さと、左右の位置（腰の中心は、足元の中心と少しちがう）を選ぶ
 */
export function flopLegs(f, [from, to, kind]) {
  if (kind === 'seam') return flopSeam(f, from, to);
  const { data, w, h, feetX } = f;
  const REACH = Math.max(2, Math.round(h * 0.05));
  const half = Math.ceil(Math.max(feetX, w - 1 - feetX)) + REACH;
  const W = half * 2 + 1, left = Math.round(half - feetX), right = Math.round(half + feetX);   // 元の絵は x + left、反転は right − x
  const px = (x, y) => (x >= 0 && x < w && data[(y * w + x) * 4 + 3] > 0 ? (y * w + x) * 4 : null);
  let top = 0;
  while (top < h && !Array.from({ length: w }, (_, x) => px(x, top)).some((i) => i !== null)) top++;
  let cut = Math.round(top + (h - top) * from), move = 0, best = Infinity;
  for (let s = -REACH; s <= REACH; s++) for (let y = Math.round(top + (h - top) * from); y <= Math.min(h - 1, Math.round(top + (h - top) * to)); y++) {
    let cost = Math.abs(s) * 0.15;
    for (let X = 0; X < W; X++) {
      const a = px(X - left, y - 1), b = px(right - X + s, y);
      if (a === null && b === null) continue;
      cost += a === null || b === null ? 1 : Math.min(1, (Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2])) / 300);
    }
    if (cost < best) { best = cost; cut = y; move = s; }
  }
  const out = Buffer.alloc(W * h * 4);
  for (let y = 0; y < h; y++) for (let X = 0; X < W; X++) {
    const i = y < cut ? px(X - left, y) : px(right - X + move, y);
    if (i !== null) data.copy(out, (y * W + X) * 4, i, i + 4);
  }
  return { ...f, data: out, w: W, feetX: half };
}

/**
 * flopLegs の、つなぎ目が曲がる版（2026-12-29。サキュバス学園の子から）：まっすぐ切ると、前に出した脚の太ももに、横の段ができた
 *   元の絵と、反転した絵の、いちばん似ている点をつないで、左から右へ、段の低い道を探す（スカートのすそ・股・何も無い所を通る）
 */
function flopSeam(f, from, to) {
  const { data, w, h, feetX } = f, REACH = Math.max(2, Math.round(h * 0.03)), STEP = 6;
  const half = Math.ceil(Math.max(feetX, w - 1 - feetX)) + REACH, W = half * 2 + 1, left = Math.round(half - feetX), right = Math.round(half + feetX);
  const px = (x, y) => (x >= 0 && x < w && y >= 0 && y < h && data[(y * w + x) * 4 + 3] > 0 ? (y * w + x) * 4 : null);
  let top = 0;
  while (top < h && !Array.from({ length: w }, (_, x) => px(x, top)).some((i) => i !== null)) top++;
  const y0 = Math.round(top + (h - top) * from), y1 = Math.min(h - 2, Math.round(top + (h - top) * to)), N = y1 - y0 + 1;
  const diff = (a, b) => (a === null && b === null ? 0 : a === null || b === null ? 1 : Math.min(1, (Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2])) / 240));
  let best = null;
  for (let s = -REACH; s <= REACH; s++) {
    const back = new Int16Array(W * N);
    let cost = new Float64Array(N).fill(Math.abs(s) * 0.3);
    for (let X = 0; X < W; X++) {
      const next = new Float64Array(N);
      for (let n = 0; n < N; n++) {
        const y = y0 + n, e = diff(px(X - left, y - 1), px(right - X + s, y - 1)) + diff(px(X - left, y), px(right - X + s, y));
        let c = Infinity, k = n;
        for (let m = Math.max(0, n - STEP); m <= Math.min(N - 1, n + STEP); m++) { const v = cost[m] + Math.abs(m - n) * 0.04; if (v < c) { c = v; k = m; } }
        next[n] = c + e; back[X * N + n] = k;
      }
      cost = next;
    }
    for (let n = 0; n < N; n++) if (!best || cost[n] < best.cost) best = { cost: cost[n], n, s, back };
  }
  const seam = new Int16Array(W);
  for (let X = W - 1, n = best.n; X >= 0; X--) { seam[X] = y0 + n; n = best.back[X * N + n]; }
  const out = Buffer.alloc(W * h * 4);
  for (let y = 0; y < h; y++) for (let X = 0; X < W; X++) {
    const i = y < seam[X] ? px(X - left, y) : px(right - X + best.s, y);
    if (i !== null) data.copy(out, (y * W + X) * 4, i, i + 4);
  }
  dropCrumbs(out, W, h);
  return { ...f, data: out, w: W, feetX: half };
}

/** つなぎ目で切りはなされた、10 画素より小さい点を消す（2026-12-30：腕の先やすその切れはしが、宙に残った） */
function dropCrumbs(data, w, h, max = 10) {
  const seen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !data[i * 4 + 3]) continue;
    const list = [i]; seen[i] = 1;
    for (let k = 0; k < list.length; k++) {
      const x = list[k] % w, y = (list[k] - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, q = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || seen[q] || !data[q * 4 + 3]) continue;
        seen[q] = 1; list.push(q);
      }
    }
    if (list.length < max) for (const q of list) data.fill(0, q * 4, q * 4 + 4);
  }
}
