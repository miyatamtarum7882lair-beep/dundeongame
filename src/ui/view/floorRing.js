// File: src/ui/view/floorRing.js
// 見えている床を、まとめて 1 枚に覚えておく（2026-12-27）。
//   前は、覚えたマスの絵（tileSlot）を、毎コマ 1 マスずつ 300〜600 回貼っていた。立ち止まっているあいだも、歩いているあいだも、ほとんどのマスは前のコマと同じ。
//   マス (x, y) は、いつも同じ所（x を横のマス数で割った余り、y も同じ）に置く。歩くと、新しく見えた列だけを、はみ出した列の所へ上書きする（中身をずらさなくてよい）。
//   使い方：begin で、前のコマの床をまとめて写す → マスごとに put。前と同じ絵なら true（もう写っている）。ちがえば覚え直して false（呼んだ側が、このコマの分を貼る）
import { onGpuReset } from '../gpuReset.js';

export const floorRingDebug = { on: true };   // 確かめ用：false で、1 マスずつ貼る形

const mod = (a, n) => ((a % n) + n) % n;
const cellId = (x, y) => (y + 512) * 4096 + x + 512;   // 地図の外のマス（草原のまわりの森）も数えられるように
const DRAWN = {};   // tileSlot の枠を持たず、じかに描いたマスの印（draw）
const STEP = 4;   // 広げるときのきざみ（マス）。引いていくあいだ、毎コマ作り直さないように

export class FloorRing {
  constructor() {
    this.map = null;
    this.gf = null;   // このコマで床を描いている先（ほかの絵に描くときは、使わない）
    onGpuReset(() => { this.map = null; });
  }

  reset(map, T, w, h) {
    const W = Math.ceil(w / STEP) * STEP, H = Math.ceil(h / STEP) * STEP;
    if (!this.c) { this.c = document.createElement('canvas'); this.g = this.c.getContext('2d'); }
    this.c.width = W * T; this.c.height = H * T;   // 中身も消える
    this.g.imageSmoothingEnabled = false;
    Object.assign(this, { map, T, W, H, frame: 1, cell: new Int32Array(W * H).fill(-1), seen: new Int32Array(W * H), ver: new Int32Array(W * H), ent: new Array(W * H).fill(null) });
  }

  /** 前のコマの床を写す（マス xa〜xb・ya〜yb） */
  begin(gf, map, T, xa, xb, ya, yb) {
    this.gf = null;
    if (!floorRingDebug.on || typeof document === 'undefined' || xb < xa || yb < ya) return;
    const w = xb - xa + 1, h = yb - ya + 1;
    if (this.map !== map || this.T !== T || w > this.W || h > this.H) this.reset(map, T, Math.max(w, this.T === T ? this.W ?? 0 : 0), Math.max(h, this.T === T ? this.H ?? 0 : 0));
    const { W, H, frame } = this;
    let n = 0;
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const k = mod(y, H) * W + mod(x, W);
      if (!this.ent[k]) continue;
      if (this.cell[k] === cellId(x, y) && this.seen[k] === frame) n++;
      else { this.ent[k] = null; this.g.clearRect((k % W) * T, Math.floor(k / W) * T, T, T); }   // 画面の外へ出たマス・動く絵に変わったマス
    }
    this.frame += 1;
    this.gf = gf;
    if (!n) return;
    for (let y = ya; y <= yb;) {   // 端で切れる所で分けて、1〜4 回で
      const ry = mod(y, H), nh = Math.min(yb - y + 1, H - ry);
      for (let x = xa; x <= xb;) {
        const rx = mod(x, W), nw = Math.min(xb - x + 1, W - rx);
        gf.drawImage(this.c, rx * T, ry * T, nw * T, nh * T, x * T, y * T, nw * T, nh * T);
        x += nw;
      }
      y += nh;
    }
  }

  /** マス (x, y) の絵は e（tileSlot の枠）。もう写っていれば true */
  put(e, x, y) {
    const { W, T } = this;
    const k = mod(y, this.H) * W + mod(x, W);
    this.seen[k] = this.frame;
    if (this.ent[k] === e && this.ver[k] === e.ver) return true;
    const px = (k % W) * T, py = Math.floor(k / W) * T;
    if (this.ent[k]) this.g.clearRect(px, py, T, T);   // 透けた所のある絵に替わったとき、前の絵が下に残らないように
    this.ent[k] = e; this.ver[k] = e.ver; this.cell[k] = cellId(x, y);
    this.g.drawImage(e.img, e.sx, e.sy, T, T, px, py, T, T);
    return false;
  }

  /** 覚えた絵を持たないマス。sig（0 以上の整数）：中身の印。前と同じなら true。ちがえば、paint(描く先) で描いて覚え、false */
  draw(x, y, sig, paint) {
    const { W, T, g } = this;
    const kx = mod(x, W), ky = mod(y, this.H), k = ky * W + kx;
    this.seen[k] = this.frame;
    if (this.ent[k] === DRAWN && this.ver[k] === sig) return true;
    this.ent[k] = DRAWN; this.ver[k] = sig; this.cell[k] = cellId(x, y);
    g.save();
    g.beginPath(); g.rect(kx * T, ky * T, T, T); g.clip();   // 木の影などが、となりのマスの覚えた絵にはみ出さないように
    g.clearRect(kx * T, ky * T, T, T);
    g.translate((kx - x) * T, (ky - y) * T);
    paint(g);
    g.restore();
    return false;
  }
}
