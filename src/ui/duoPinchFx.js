// File: src/ui/duoPinchFx.js
// ふたりはさみ（2026-12-20。サキュバス学園の組。docs/academy/combos.md）：組の子のチャームポイントが、経験値の濃さの管を、左右からはさんで、こする。
//   combat の 'duoPinch'（battle/combatGirlCombo.js の duoPinchStart・duoPinchTurn・duoPinchEnd）：
//     on   { name, left, right, tip, turns, mode }   left・right・tip：{ id（子）, part（'bust'・'hip'・'foot'・'hand'。tip は 'mouth'・'foot'・'hip'）, color }
//     rub  { n, left（あと何ターン）, gain, last }
//     off  { why }
//   置き方（2026-12-20 に作り直し。参考（胸）の、横から身を寄せて、2 つの胸を重ねてのせる形）：
//     胸・お尻どうし（pair）：ふたりが、左右から、横向きに身を寄せる。ひとりにつき、奥の丸み（上）と手前の丸み（下）の 2 つが見える（胸と胸なら、胸が 4 つ）。
//     胸・お尻 ＋ 手・足（wrap）：胸・お尻の子が、左右の丸みで、管の下のほうをはさみ、上に出てきた管の先を、もうひとりが、手でしごく（足なら、足の裏でこねる）。
//     太もも・手どうし・足どうし：左がわ ＝ 1 人目・右がわ ＝ 2 人目（太ももは、いちど横向きにして、ちがったので、立てたまま）。
//     管の先には、口の子（くわえる）か、足・お尻の子（乗せる）。
//     足（2026-12-20 の直し）：足の裏は、こちらへ見せない。横から見た足（つま先が上・足の裏が、管に向く）を、管に押しあてて、上下にこする。
//       横から見た足の絵（pinch_<子>_side.png・_side_press.png）があれば、それ。無ければ、コードの絵（その子の肌・タイツの色）。
//       正面から見た足の裏の絵（pinch_<子>.png の足の 3 人）は、使わなくなった。
//     はさんでいるあいだ、管は小さくなって（main.js の tubePinchK。胸の演出と同じ）、先だけが、上にのぞく。
//   動き：かわりばんこ（alt。左が上がるとき、右が下がる）・そろえて（sync。右が、少し遅れてついてくる）。こするたびに、ハートが、管をのぼる。
//   絵：その子の絵（public/assets/fx/pinch_<子>.png・pinch_<子>_press.png。管の先は tip_<子>.png・tip_<子>_suck.png。docs/fx/duo-pinch-prompts.md）があれば、それ。
//       横向きの 2 つの丸みを 1 枚に描いた絵（pinch_<子>_side.png・_side_press.png）があれば、pair では、それ。無ければ、丸み 1 つの絵を、奥と手前に 2 回描く。
//       無ければ、耐性ぴゅっぴゅの部位の絵（ui/squeezeParts.js。画像 squeeze_* か、コードの絵）。
//   むにむにし合う（2026-12-20。参考用です の、ふたりで左右から寄せる形）：胸・お尻どうしは、内がわの丸みどうしが、管の手前で、じかに押しあう。
//     押すがわが、合わせ目を、相手のほうへ押しこみ、押されるがわは、横につぶれて、上下にふくらむ（かわりばんこなら、合わせ目が、左右に行き来する）。押すがわを、手前に描く。
//     絵：正面の胸もと（うしろ姿のお尻）を、内へ寄せた絵 pinch_<子>_muni.png・_muni_press.png があれば、それ（丸みが、横に 2 つ。ふたりで、横に 4 つ並ぶ）。無ければ _side、それも無ければ、丸み 1 つの絵を 2 回。
//   画面は揺らさない・点滅させない・主人公は覆わない。
import { fxImg, drawFxAt, drawFxMorph } from './fxImages.js';
import { drawPinchSide, drawLips, drawStomp } from './squeezeParts.js';
import { tubeTopPath } from './tubeBust.js';
import { Bits, PINK, pill, strokeWave, clamp01, rgba } from './academyParts.js';

const PERIOD = 0.8;      // 1 往復（秒）。2026-12-20（12）：参考用です の動画 8 本を測ると、0.53〜1.13 秒（まん中は 0.8 秒）。ふたりの組は 0.73〜0.80 秒
const DEEP_FROM = 0.84;  // 押しこみが、ここから上は、沈みきった形へ（STROKE_SHAPES.press の land。下ろしきった瞬間の深さ）
const SYNC_LAG = 0.04;   // そろえての組の、右の遅れ（往復）。2026-12-20（13）：0.14 → 0.04（測ると、そろって動く組は、ずれが、ほぼ 0）
const FIT = 0.8;         // 部位の高さ（管の高さの何倍か）
const HAND_GW = 0.135;   // 手を置くときの、棒の太さ（管の高さの何倍か）
const LIP_H = 0.95;      // くちびるの絵の高さ（管の太さの何倍か。くちびるは、数 cm）
const TIP_LIP = 0.56;    // その子の口の絵（tip_<子>。512×384）の中で、くちびるが占める高さ（絵の高さの何倍か。まわりは、うすい肌のぼかし）
const SOFT = new Set(['bust', 'hip']);   // 管のまん中まで、包みこむ部位（足・手は、管のふちに当たる）
const THIGH = new Set(['thighSensei', 'thighClampAdventurer']);   // 部位は足でも、その子の絵は太もも：包みこむ
const soft = (slot) => SOFT.has(slot.part) || THIGH.has(slot.id);
/**
 * 絵の名前（2026-12-20）：その子の絵 pinch_<子><v> があれば、それ。無ければ、凡用の絵 pinch_any_<部位><v>（docs/fx/generic-pinch-prompts.md）。どちらも無ければ null。
 *   v：'' ＝ 丸み 1 つ・手／'_side' ＝ 横向きの 2 つの丸み・横から見た足。押しつけた形は、返った名前に '_press' を足す（同じ組の 2 枚を使う）
 */
const artName = (slot, v = '') => {
  const own = `pinch_${slot.id}${v}`;
  if (fxImg(own)) return own;
  const any = `pinch_any_${THIGH.has(slot.id) ? 'thigh' : slot.part}${v}`;
  return fxImg(any) ? any : null;
};
// その子の絵（pinch_<子>）の高さ（管の高さの何倍か）。下の端は、管の根もとの少し下
const ART_FIT = { bust: 0.95, hip: 1.05, foot: 0.8, hand: 0.95 };
const ART_FOOT = 1.06;
// 届いた絵の置き方（2026-12-20）：もとの絵と _press は、同じ画面（768×1024）に描いてあるので、もとの絵の外枠で決めた倍率と点を、2 枚ともに使う
//   （外枠は、にぎった手・押しつけた胸で変わる。1 枚ずつ外枠に合わせると、替わるたびに、大きさと場所が飛ぶ）。
//   手：甲から見た手。指が右へ回りこむ。管は、指の内がわ（絵の横 0.8・縦 0.33 の所）を通す。左右の手は、上下にずらして、重ねてにぎる
const HAND_AT = { x: 0.8, y: 0.33 };
const HAND_STACK = 0.2;    // 左の手は下・右の手は上へ（管の高さの何倍か）
const FOOT_L = 1.0;        // 横から見た足の長さ（管の高さの何倍か。はさんでいるあいだ、管は小さい）
const FOOT_WORK_L = 0.8;   // 出てきた先をこする足の長さ
// コードの足の色（肌・タイツ）：a 明るい所・b 陰・line 輪郭
const FOOT_LOOK = {
  liftGal: { a: '#f3c198', b: '#c98d62', line: '#9c5f3c' },          // 小麦色の素足
  toeGymnast: { a: '#f7f5f8', b: '#c9c5d2', line: '#9a94a8' },       // 白いタイツ
  stockingHonor: { a: '#5a4e58', b: '#241c26', line: '#120c14' }     // 黒いタイツ
};
const FOOT_SKIN = { a: '#ffe4da', b: '#eeb2aa', line: '#c9788a' };

/** 横から見た足（左がわ用）：x = 0 が足の裏（管に触れる面。右を向く）・つま先が上・すねは、左下へ消える。p：押しつけ（指が、管のほうへ丸まる） */
function drawFootSide(g, L, p, look) {
  const W = L * 0.36;                     // 足の厚み（甲まで）
  const t = -L / 2;
  const curl = W * 0.1 * p;
  const path = () => {
    g.beginPath();
    g.moveTo(curl, t + L * 0.05);                                                             // 親指の腹（先）
    g.bezierCurveTo(W * 0.05 + curl, t + L * 0.12, 0, t + L * 0.16, 0, t + L * 0.22);         // 指のつけ根のふくらみ（管に触れる）
    g.bezierCurveTo(0, t + L * 0.32, -W * (0.26 - 0.1 * p), t + L * 0.42, -W * (0.24 - 0.1 * p), t + L * 0.58);   // 土ふまず（管から離れる。押すと、浅くなる）
    g.bezierCurveTo(-W * 0.2, t + L * 0.7, 0, t + L * 0.74, 0, t + L * 0.86);                 // かかと（管に触れる）
    g.bezierCurveTo(0, t + L * 0.97, -W * 0.3, t + L * 1.0, -W * 0.62, t + L * 0.97);          // かかとの下
    g.lineTo(-W * 2.3, t + L * 1.05);                                                          // すね（左へ）
    g.lineTo(-W * 2.3, t + L * 0.6);
    g.bezierCurveTo(-W * 1.5, t + L * 0.6, -W * 1.2, t + L * 0.5, -W * 1.0, t + L * 0.36);     // 足首 → 甲
    g.bezierCurveTo(-W * 0.82, t + L * 0.2, -W * 0.6, t + L * 0.1, -W * 0.42 + curl, t + L * 0.02);   // 甲 → 指の背
    g.bezierCurveTo(-W * 0.3 + curl, t - L * 0.02, -W * 0.05 + curl, t - L * 0.01, curl, t + L * 0.05);   // 指の先
    g.closePath();
  };
  // すねは、左へ向かって消える
  const fade = (c0, c1) => {
    const lg = g.createLinearGradient(-W * 2.3, 0, 0, 0);
    lg.addColorStop(0, rgba(c1, 0));
    lg.addColorStop(0.45, rgba(c1, 1));
    lg.addColorStop(0.8, rgba(c0, 1));
    lg.addColorStop(1, rgba(c0, 1));
    return lg;
  };
  path();
  g.fillStyle = fade(look.a, look.b);
  g.fill();
  // 輪郭（足の裏のがわ・指・かかとだけ。すねの切り口には引かない）
  g.save();
  path();
  g.clip();
  g.strokeStyle = rgba(look.line, 0.75);
  g.lineWidth = Math.max(1, L * 0.022);
  g.beginPath();
  g.rect(-W * 1.15, t - L * 0.1, W * 1.4, L * 1.3);
  g.clip();
  path();
  g.stroke();
  // 足の裏の陰（管に押されて、土ふまずに影）と、甲のつや
  const sh = g.createLinearGradient(-W * 0.5, 0, 0, 0);
  sh.addColorStop(0, rgba(look.b, 0));
  sh.addColorStop(1, rgba(look.b, 0.55));
  g.fillStyle = sh;
  g.fillRect(-W * 0.5, t + L * 0.28, W * 0.5, L * 0.45);
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.beginPath();
  g.ellipse(-W * 0.72, t + L * 0.3, W * 0.1, L * 0.11, 0.35, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // 指の切れ目（つま先の、短い線）
  g.strokeStyle = rgba(look.line, 0.5);
  g.lineWidth = Math.max(0.8, L * 0.012);
  g.beginPath();
  g.moveTo(-W * 0.3 + curl, t + L * 0.03);
  g.quadraticCurveTo(-W * 0.2 + curl, t + L * 0.09, -W * 0.02 + curl, t + L * 0.12);
  g.stroke();
}
// 横向きに身を寄せる・両がわからはさむ のは、胸とお尻（太ももは、立てたまま）
const ROUND = new Set(['bust', 'hip']);
const round = (slot) => !!slot && ROUND.has(slot.part) && !THIGH.has(slot.id);
const hard = (slot) => !!slot && !soft(slot) && (slot.part === 'hand' || slot.part === 'foot');
// 丸みの置き方：fit ＝ 高さ（管の高さの何倍か）・foot ＝ 下の端（管の上から、管の高さの何倍か）・lag ＝ 動きの遅れ（往復）・in ＝ 管のまん中から、外へずらす（管の太さの何倍か）
//   はさんでいるあいだ、管は小さい（main.js の tubePinchK）ので、丸みは、管より大きく置く（下は、管の根もとの少し下・横は、オーブの上へ広がる）
const NEAR = { fit: 0.84, foot: 1.16, lag: 0, in: 0 };                   // 手前の丸み（下）
const FAR = { fit: 0.72, foot: 0.74, lag: 0.12, in: 0.1, dim: 0.8 };     // 奥の丸み（上。少し小さく・少し遅れる・少し暗い）
const SIDE1 = { fit: 1.2, foot: 1.16, lag: 0, in: 0 };                   // 2 つの丸みを 1 枚に描いた絵
const MUNI = { fit: 1.1, foot: 1.16, lag: 0, in: 0 };                    // 正面の胸もと・うしろ姿のお尻を、内へ寄せた絵（丸みが、横に 2 つ）
const MUNI_PEEK = 0.36;    // _muni の絵：管の上から、ここ（管の高さの何倍か）までは、絵を切り欠いて、管の先を見せる
const MUNI_PUSH = 0.5;     // 合わせ目が、押されて動く幅（管の太さの何倍か）
const WRAP = { fit: 0.86, foot: 1.16, lag: 0, in: 0 };                   // 両がわからはさむ（管の上 3 割は、出したまま）
const WORK_Y = 0.14;       // 出てきた管の先をしごく手の、にぎる所（管の上から、管の高さの何倍か）
const WORK_FIT = 0.82;     // その手の大きさ（ART_FIT.hand の何倍か）
const WORD = { bust: '胸', hip: 'お尻', foot: '足', hand: '手', mouth: '口' };

export class DuoPinchFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.bits = new Bits();
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;          // 出てくる 0〜1
    this.t = 0;          // リズム（往復の数）
    this.pulse = 0;      // こすった直後（速く・大きく）
    this.L = null;
    this.R = null;
    this.tip = null;
    this.name = '';
    this.mode = 'alt';
    this.left = 0;
    this.n = 0;
    this.at = null;      // 最後に描いた場所（ハートを出す所）
    this.bits.clear();
  }

  event(ev) {
    if (!ev) return;
    if (ev.clear) { this.clear(); return; }
    switch (ev.phase) {
      case 'on':
        this.on = true;
        this.L = ev.left;
        this.R = ev.right;
        this.tip = ev.tip ?? null;
        this.name = ev.name ?? '';
        this.mode = ev.mode ?? 'alt';
        this.left = ev.turns ?? 0;
        this.n = 0;
        break;
      case 'rub':
        this.left = ev.left ?? this.left;
        this.n = ev.n ?? this.n + 1;
        this.pulse = 1;
        this.hearts(ev.last ? 16 : 9);
        break;
      case 'off':
        this.on = false;
        break;
      default:
        break;
    }
  }

  /** こすり上げたハート：はさんだ所の上から、管の中を、先へのぼる */
  hearts(n) {
    const a = this.at;
    if (!a) return;
    const colors = [this.L?.color ?? PINK.main, this.R?.color ?? PINK.soft, PINK.pale];
    for (let i = 0; i < n; i++) {
      this.bits.add({ x: a.cx + (Math.random() - 0.5) * a.tw * 0.6, y: a.from - Math.random() * 6, vx: (Math.random() - 0.5) * 14, vy: -(50 + Math.random() * 70), g: -20,
        life: 0.7 + Math.random() * 0.5, delay: i * 0.03, size: 3 + Math.random() * 2.5, kind: 'heart', color: colors[i % colors.length] });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.k = clamp01(this.k + (this.on ? 3.5 : -4) * dt);
    // 2026-12-20（14）：回を重ねるほど、速く（測った動画は、どれも、中ほどで、はじめの 6〜7 割の長さまで速くなる）。最後の回で 1.45 倍
    const prog = this.on ? clamp01(this.n / Math.max(1, this.n + this.left)) : 0;
    this.t += (dt / PERIOD) * (1 + 0.45 * prog + 0.5 * this.pulse);
    this.pulse = Math.max(0, this.pulse - dt * 1.2);
    this.bits.update(dt);
    if (!this.on && this.k <= 0 && !this.bits.length) { this.L = null; this.R = null; this.tip = null; }
  }

  active() {
    return this.on || this.k > 0.01 || this.bits.length > 0;
  }

  /** 管をはさんでいる（main.js が、そのあいだ、管を小さくする） */
  pinching() {
    return this.on;
  }

  labelOn() {
    return this.on;
  }

  /** いまの押しこみ（0〜1）。side：-1 左・1 右・0 管の先 */
  press(side) {
    const lag = side > 0 ? (this.mode === 'sync' ? SYNC_LAG : 0.5) : side === 0 ? 0.25 : 0;
    return (strokeWave(this.t - lag, 'press') + 1) / 2;
  }

  /** いまの置き方：'wrap'（丸みの子が両がわ・もうひとりが先）・'duo'（左右にひとりずつ） */
  layout() {
    const { L, R } = this;
    if (L && R && L.id !== R.id) {
      if (round(L) && hard(R)) return { kind: 'wrap', holder: L, worker: R };
      if (round(R) && hard(L)) return { kind: 'wrap', holder: R, worker: L };
    }
    return { kind: 'duo' };
  }

  draw(g, { tube = null, labelLeft = null, labelY = null } = {}) {
    if (tube && this.L && this.R && this.k > 0.01) {
      const cx = tube.x + tube.w / 2;
      const H = tube.h;
      const gw = tube.w;
      const cy = tube.y + H * 0.6;
      const k = this.k;
      const o = { cx, cy, H, gw, k, top: tube.y };
      const lay = this.layout();
      // むにむに：胸・お尻どうしは、合わせ目が、押すがわから、押されるがわへ動く
      const muni = lay.kind === 'duo' && round(this.L) && round(this.R);
      const seamX = muni ? (this.press(-1) - this.press(1)) * gw * MUNI_PUSH * k : 0;
      if (muni) { o.muni = true; o.cx = cx + seamX; o.tube = tube; }
      this.at = { cx, tw: gw, from: tube.y + H * (lay.kind === 'wrap' ? 0.4 : 0.24) };
      g.save();
      g.globalAlpha *= clamp01(k * 1.6);
      let seam = false;
      if (lay.kind === 'wrap') {
        for (const side of [-1, 1]) this.side(g, lay.holder, side, o, WRAP);
        seam = true;
        this.work(g, lay.worker, o);
      } else {
        // 押すがわを、あとに（手前に）描く
        const order = muni && this.press(-1) > this.press(1) ? [[this.R, 1], [this.L, -1]] : [[this.L, -1], [this.R, 1]];
        for (const [slot, side] of order) {
          if (round(slot) && (artName(slot) || artName(slot, '_side') || artName(slot, '_muni'))) {
            if (muni && artName(slot, '_muni')) this.side(g, slot, side, o, MUNI, '_muni');
            else if (artName(slot, '_side')) this.side(g, slot, side, o, SIDE1, '_side');
            else { this.side(g, slot, side, o, FAR); this.side(g, slot, side, o, NEAR); }
          } else this.side(g, slot, side, o);
        }
        seam = soft(this.L) && soft(this.R);
      }
      // 合わせ目：肌が、押しあう所の陰（包みこむ部位どうしのとき）
      if (seam && k > 0.5) {
        const p = (this.press(-1) + this.press(1)) / 2;
        const wrap = lay.kind === 'wrap';
        const y = wrap ? tube.y + H * 0.8 : cy + H * 0.03;
        const hh = H * (wrap ? 0.3 : FIT * 0.4);
        const lg = g.createLinearGradient(0, y - hh, 0, y + hh);
        lg.addColorStop(0, 'rgba(170,40,90,0)');
        lg.addColorStop(0.5, `rgba(170,40,90,${0.3 + 0.3 * p})`);
        lg.addColorStop(1, 'rgba(170,40,90,0)');
        g.fillStyle = lg;
        g.fillRect(cx + seamX - 1.5 - p, y - hh, 3 + 2 * p, hh * 2);
      }
      if (this.tip) this.cap(g, this.tip, { cx, top: tube.y, H, gw, k });
      g.restore();
    }
    this.bits.draw(g);
    this.drawLabel(g, { labelLeft, labelY });
  }

  /** 左右の 1 つ。put：丸みの置き方（NEAR・FAR・SIDE1・WRAP。無ければ、もとの置き方）・suffix：絵の名前の続き（'_side'） */
  side(g, slot, side, { cx, cy, H, gw, k, top, muni = false, tube = null }, put = null, suffix = '') {
    const p = (strokeWave(this.t - (side > 0 ? (this.mode === 'sync' ? SYNC_LAG : 0.5) : 0) - (put?.lag ?? 0), 'press') + 1) / 2;
    if (slot.part === 'foot' && !soft(slot)) { this.foot(g, slot, side, { cx, H, gw, k, top }, { yc: 0.5, L: H * FOOT_L, p }); return; }
    const name = artName(slot, suffix);
    const im = name ? fxImg(name) : null;
    if (!im) {
      // 手の絵（squeeze_hand_*）は、細いゲージに合わせて描いてある：管（約 13cm）より少し大きいくらいの手になるように、細い棒をにぎる大きさで置く
      const w = slot.part === 'hand' ? H * HAND_GW : gw;
      const low = put ? H * 0.16 : 0;
      drawPinchSide(g, slot.part, side, { cx, cy: (slot.part === 'hand' ? cy - H * 0.12 : cy) + low, H, gw: w, press: p, k, color: slot.color, fit: put ? FIT * 0.72 : FIT });
      return;
    }
    // その子の絵：左がわ用（絵の右の端が、管に触れる面）。右がわは、裏返す
    const sf = soft(slot);
    const kind = sf ? 'soft' : 'hand';
    const fit = put?.fit ?? (sf && slot.part === 'foot' ? ART_FIT.hip : ART_FIT[slot.part] ?? 1);
    const Hp = H * fit;
    const b = im.box;
    const s = Hp / (b.y1 - b.y0);
    const open = (1 - k) * H * 0.55;
    let inner; let y; let px; let py;
    if (kind === 'hand') {
      inner = -gw * 0.1 * p + open;
      y = top + H * (0.52 + (side < 0 ? HAND_STACK : -HAND_STACK) * 0.5) + (H * 0.1 - H * 0.24 * p) * k;
      px = im.w * HAND_AT.x; py = im.h * HAND_AT.y;
    } else {
      // こする幅は、丸みの大きさに合わせる（小さく置いた丸みは、小さく動く）
      const amp = Math.min(1, fit / 0.95);
      // むにむに：触れる面は、いつも合わせ目（o.cx）の上。少しだけ重ねて、すきまを作らない
      inner = muni ? gw * ((put?.in ?? 0) - 0.05) + open : gw * (0.12 + (put?.in ?? 0)) - p * gw * 0.38 + open;
      y = top + H * (put?.foot ?? ART_FOOT) - Hp / 2 + (H * 0.07 - H * (side < 0 ? 0.19 : 0.22) * p) * amp * k;
      px = b.x1; py = (b.y0 + b.y1) / 2;
    }
    g.save();
    // 2026-12-20（15）：届いた _muni の絵は、肩・えりまで入った、正面の胸もと。内がわの肩と腕が、管の先を隠すので、
    //   管の輪郭のうち、押しあう所（MUNI_PEEK）より上だけ、絵を描かない（ふたりの肩のあいだから、管の先がのぞく）
    if (muni && tube && suffix === '_muni') {
      const yC = top + H * MUNI_PEEK;
      g.beginPath();
      g.rect(-4000, -4000, 8000, 8000);
      tubeTopPath(g, tube, yC - 5, yC - 5, yC);
      g.clip('evenodd');
    }
    g.translate(cx + side * inner, y);
    g.scale(-side, 1);
    if (kind === 'soft') {
      // むにむに：相手に押されているぶん（giveK）、横につぶれて、上下にふくらむ
      const giveK = muni ? clamp01(this.press(-side) - p) : 0;
      g.scale(1 - (muni ? 0.05 : 0.1) * p - 0.13 * giveK, 1 + (muni ? 0.04 : 0.06) * p + 0.07 * giveK);
    }
    if (put?.dim) g.filter = `brightness(${put.dim})`;
    // 2026-12-20（14）：沈みきった形 <絵>_deep があれば、押しつけて止まっているあいだ、押しつけた形から、じわっと替わる（波の land より上のぶん）
    const deepIm = kind === 'soft' ? fxImg(`${name}_deep`) : null;
    const pressIm = fxImg(`${name}_press`);
    if (deepIm && pressIm && p > DEEP_FROM) drawFxMorph(g, pressIm, deepIm, (p - DEEP_FROM) / (1 - DEEP_FROM), (m) => drawFxAt(g, m, 0, 0, s, px, py));
    else drawFxMorph(g, im, pressIm, deepIm ? p / DEEP_FROM : p, (m) => drawFxAt(g, m, 0, 0, s, px, py));
    g.restore();
  }

  /** 出てきた管の先をしごく（wrap のもうひとり）：手は、にぎって上下・足は、足の裏で、先をこねる */
  work(g, slot, { cx, cy, H, gw, k, top }) {
    const p = (strokeWave(this.t * 1.5 - 0.25) + 1) / 2;   // 胸より、少し速い
    if (slot.part !== 'hand') { this.foot(g, slot, 1, { cx, H, gw, k, top }, { yc: 0.3, L: H * FOOT_WORK_L, p }); return; }
    const name = artName(slot);
    const im = name ? fxImg(name) : null;
    const open = (1 - k) * H * 0.55;
    if (!im) {
      drawPinchSide(g, 'hand', 1, { cx, cy: top + H * WORK_Y, H, gw: H * HAND_GW, press: p, k, color: slot.color, fit: FIT * 0.6 });
      return;
    }
    const b = im.box;
    // 右から、管の上のほうをにぎって、しごき上げる
    g.save();
    const s = (H * ART_FIT.hand * WORK_FIT) / (b.y1 - b.y0);
    g.translate(cx + open - gw * 0.08 * p, top + H * WORK_Y + (H * 0.1 - H * 0.2 * p) * k);
    g.scale(-1, 1);
    drawFxMorph(g, im, fxImg(`${name}_press`), p, (m) => drawFxAt(g, m, 0, 0, s, im.w * HAND_AT.x, im.h * HAND_AT.y));
    g.restore();
  }

  /** 横から見た足：足の裏を、管に向けて押しあて、上下にこする。yc：足のまん中（管の上から、管の高さの何倍か）・L：足の長さ */
  foot(g, slot, side, { cx, H, gw, k, top }, { yc, L, p }) {
    const open = (1 - k) * H * 0.55;
    const amp = L / H;
    g.save();
    g.translate(cx + side * (gw * 0.5 - p * gw * 0.14 + open), top + H * yc + (H * 0.1 - H * (side < 0 ? 0.2 : 0.23) * p) * amp * k);
    g.scale(-side, 1);
    g.rotate(0.05 * p * k);   // 押しつけると、つま先が、少し管のほうへ
    const name = artName(slot, '_side');
    const im = name ? fxImg(name) : null;
    if (im) {
      const b = im.box;
      const s = L / (b.y1 - b.y0);
      drawFxMorph(g, im, fxImg(`${name}_press`), p, (m) => drawFxAt(g, m, 0, 0, s, b.x1, (b.y0 + b.y1) / 2));
    } else drawFootSide(g, L, p, FOOT_LOOK[slot.id] ?? FOOT_SKIN);
    g.restore();
  }

  /** 管の先：口（くわえる）・足・お尻（乗せる） */
  cap(g, slot, { cx, top, H, gw, k }) {
    if (slot.part === 'foot') { this.work(g, slot, { cx, H, gw, k, top }); return; }
    const p = this.press(0);
    const tipName = slot.part !== 'mouth' ? null : fxImg(`tip_${slot.id}`) ? `tip_${slot.id}` : fxImg('tip_any') ? 'tip_any' : null;   // その子の口 → 凡用の口（tip_any）
    const own = tipName ? fxImg(tipName) : null;
    const im = own ?? (slot.part === 'mouth' ? fxImg('squeeze_mouth') : null);   // その子の口の絵が無ければ、耐性ぴゅっぴゅの口
    if (im) {
      g.save();
      g.translate(cx, top - 3 - (1 - k) * 40 + p * (4 + H * 0.1 * k));
      g.rotate(0.08 * Math.sin(p * Math.PI) * k);
      // その子の口の絵は、くちびるの高さで合わせる（外枠は、まわりの肌のぼかしまで入るので、使わない）。耐性ぴゅっぴゅの口は、外枠で
      drawFxMorph(g, im, own ? fxImg(`${tipName}_suck`) : fxImg('squeeze_mouth_suck'), p, (m) => {
        const s = own ? (gw * LIP_H) / (m.h * TIP_LIP) : (gw * LIP_H) / (m.box.y1 - m.box.y0);
        if (own) drawFxAt(g, m, 0, 0, s, m.w / 2, m.h / 2);
        else drawFxAt(g, m, 0, 0, s, (m.box.x0 + m.box.x1) / 2, (m.box.y0 + m.box.y1) / 2);
      });
      g.restore();
      return;
    }
    if (slot.part === 'mouth') drawLips(g, { cx, top, gw: gw * 0.5, press: p, k, H: H * 0.6, color: slot.color });
    else drawStomp(g, 'hip', { cx, top: top + 2, H: H * 0.85, press: p, k, t: this.t * PERIOD, color: slot.color });
  }

  drawLabel(g, { labelLeft = null, labelY = null }) {
    if (!this.on || !this.L || !this.R) return;
    const parts = [...new Set([this.L, this.R, this.tip].filter(Boolean).map((s) => WORD[s.part] ?? ''))].join('と');
    pill(g, { left: labelLeft, y: labelY, text: `${this.name}：${parts}ではさむ（あと ${Math.max(0, this.left)}）`, color: this.L.color ?? PINK.main, font: this.font });
  }
}
