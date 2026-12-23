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

const PARTS = { breast: 'breast', base: 'base', press: 'breast_press', lift: 'breast_lift', squeeze: 'breast_squeeze', gloss: 'gloss', hand: 'hand', grip: 'hand_grip', handSide: 'hand_side', handTop: 'hand_top', arm: 'arm', pair: 'pair', pairLift: 'pair_lift', pairPress: 'pair_press', pairAlt: 'pair_alt', pairDeep: 'pair_deep', pairDeepgrip: 'pair_deepgrip', pairWrap: 'pair_wrap', pairMound: 'pair_mound', pairSoft: 'pair_soft', pairFirm: 'pair_firm', pairCloth: 'pair_cloth', pairSkin: 'pair_skin', pairOpen: 'pair_open', pairLean: 'pair_lean' };   // pair_〜（パターン集。docs/fx/chest-prompts.md 11）：無い子は null のまま（読み込み失敗は無視される）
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

/**
 * 左右の胸を、はさんだ形のまま 1 枚で描く（art.pair があるとき）。(cx, y)：谷間の線と、丸みのまん中の高さ。R：丸みの半径。
 *   lift：こすり上げた形・press：こすり下ろした形（0〜1）／alt：たがいちがい（-1〜1。＋：左が上・右が下。−：その逆＝裏返し）。いちばん強いもの 1 つへ替わる
 */
const pairFormMemo = new WeakMap();   // 形の奪い合いの、前の勝者（子ごと）。僅差の行ったり来たりで、絵がパッと切り替わるのを防ぐ
/** 谷間の線の、絵のまん中（x=512）からのずれ（px。2026-12-23 実測。ずれた絵は、描くときに逆へ寄せて、管と谷間を合わせる。メイドの lean は +65 で、管から谷間が外れて見えた） */
const PAIR_SEAM = { chest_pafu_pair_lean: 65, chest_scale_pair: -22, chest_scale_pair_alt: -22, chest_scale_pair_lift: -21, chest_scale_pair_press: -23, chest_scale_pair_cloth: 19, chest_scale_pair_deep: 23 };
export function drawChestPair(g, art, cx, y, R, { lift = 0, press = 0, alt = 0, deep = 0, sx = 1, sy = 1, glow = null, glowBlur = 10, rot = 0 } = {}) {
  const k = R / BALL;
  // 2026-12-23：パターン集の割り当て。体つきの形（deepgrip・wrap・mound・soft・firm・cloth・skin）があれば、それが基準の形。lean は たがいちがい（alt）、open は こすり下ろし（press）の代わり
  //   子ごとに固定の指定があれば、それを最優先にする（cleavage は skin：deepgrip・mound もあるが、ユーザーが skin を選んだ。2026-12-23）
  const PAIR_BASE_FIXED = { cleavage: 'pairSkin' };
  const fixedBase = PAIR_BASE_FIXED[art._name] ? art[PAIR_BASE_FIXED[art._name]] : null;
  const pairBase = fixedBase || art.pairDeepgrip || art.pairWrap || art.pairMound || art.pairSoft || art.pairFirm || art.pairCloth || art.pairSkin || art.pair;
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
    // 2026-12-23：傾きは、谷間の高さを基点に（管との接点が滑らない）、前の値から、なめらかに追う（左右差は、ばね同士の差で細かく震えるため）
    const prev = art._rotSm || 0;
    const r = prev + (rot - prev) * 0.35;
    art._rotSm = r;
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
