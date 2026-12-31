// File: src/ui/hairSwing.js
// 動きに反応する髪（2026-12-31。利用者の 3 本めの参考の動画「髪を揺らす」から）。
//   歩いて止まった・向きを変えた・攻撃が当たったときに、髪が遅れて流れて、2〜3 回揺れて止まる。新しい絵は要らない（ui/spriteLife.js の、髪だけを動かすしくみに渡す）。
//   ・2 段の振り子：髪のまんなか（root）が先に動き、毛先（tip）が、それを追いかける。どちらも減っていく揺れ（減衰振動）
//   ・足し算で重ねられる式なので、揺れているあいだに次の動きが来ても、つながる。乱数は使わない（同じ時刻に何度聞いても、同じ形）
//   この上のファイルを知らない。画素の並びも触らない（行ごとのずれだけを返す）
import { B } from '../data/balance.js';

const STEP = 1 / 240;
let made = null;   // 揺れ方の表（数値が同じあいだは、使い回す）

/**
 * 揺れ方の表。返す：{ from, push }（どちらも [まんなか, 毛先] の並び。1 秒に S.fps 個）
 *   from：毛先が 1 だけ流れた所から、放したとき（歩いて止まる・向きを変える：絵も同時に替わるので、流れた形から始めてよい）
 *   push：まっすぐな所から、急に押されたとき（当たった：絵が替わらないこともあるので、0 から動き出す。毛先のいちばん大きい所が 1）
 */
export function swingTable(S = B.render.spriteLife.hairSwing) {
  if (made?.S === S) return made;
  const run = (a, b, va, vb) => {
    const wa = S.root.hz * Math.PI * 2, wb = S.tip.hz * Math.PI * 2, every = Math.round(1 / STEP / S.fps), out = [];
    for (let i = 0; i <= S.sec / STEP; i++) {
      if (i % every === 0) out.push([a, b]);
      va += (-wa * wa * a - 2 * S.root.damp * wa * va) * STEP; a += va * STEP;
      vb += (-wb * wb * (b - S.tip.follow * a) - 2 * S.tip.damp * wb * vb) * STEP; b += vb * STEP;
    }
    return out;
  };
  const push = run(0, 0, S.root.start * 10, 10), top = Math.max(...push.map(([, b]) => Math.abs(b)));
  return (made = { S, from: run(S.root.start, 1, 0, 0), push: push.map(([a, b]) => [a / top, b / top]) });
}

/** 1 体の、髪の揺れ。時刻は、その子の時計（秒）。向きは、画面の右が ＋ */
export class HairSwing {
  constructor() { this.list = []; }

  /** 髪が流れる。px：毛先のずれ（シートの画素。長い髪で）・push：まっすぐな所から動き出す（swingTable） */
  kick(time, px, push = false) {
    const S = B.render.spriteLife.hairSwing;
    if (!S || !px) return;
    this.list = [...this.list.filter((k) => time - k.at < S.sec), { at: time, px, push }].slice(-3);
  }

  /** いまのずれ { a まんなか, b 毛先 }（画素。0.5 きざみ）。揺れていなければ null */
  at(time) {
    const S = B.render.spriteLife.hairSwing;
    let a = 0, b = 0, live = false;
    for (const k of this.list) {
      const row = (k.push ? swingTable(S).push : swingTable(S).from)[Math.floor((time - k.at) * S.fps + 1e-6)];
      if (!row) continue;
      live = true; a += row[0] * k.px; b += row[1] * k.px;
    }
    if (!live) return null;
    const cut = (v) => Math.round(Math.max(-S.max, Math.min(S.max, v)) * 2) / 2;
    return { a: cut(a), b: cut(b) };
  }

  /** 風の揺れの大きさ（0〜1）。揺れているあいだは 0。止まってから、だんだん戻る */
  calm(time) {
    const S = B.render.spriteLife.hairSwing, last = this.list[this.list.length - 1];
    if (!last) return 1;
    const t = Math.max(0, Math.min(1, (time - last.at - S.sec) / S.calmSec));
    return t * t * (3 - 2 * t);
  }
}

/** 行ごとのずれ（画素。整数）。根元 0・まんなか a・毛先 b を通る、なめらかな曲線。短い髪は、小さく。となりの行とは、1 画素までしかずれない */
export function swingRows(h, top, bottom, a, b) {
  const out = new Int8Array(h), len = Math.max(1, bottom - top), k = 0.4 + 0.6 * Math.min(1, len / 60);
  let was = 0;
  for (let y = Math.max(0, top); y <= bottom && y < h; y++) {
    const u = (y - top) / len, v = Math.round(u * (4 * a - b + u * (2 * b - 4 * a)) * k);
    out[y] = was = Math.max(was - 1, Math.min(was + 1, v));
  }
  return out;
}
