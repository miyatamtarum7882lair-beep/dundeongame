// File: src/ui/overlays/place.js
// 床に置かれた物の、場所と大きさ：床の高さ・奥行きの大きさ・中にいる子の描き直し
import { viewZoom } from '../viewZoom.js';

/** 床に置かれた物の、場所と大きさ：床の高さ・奥行きの大きさ・中にいる子の描き直し */
export function createPlace({ battleFx, B, combat, exploration, unitView }) {
  // マス (tx, ty) の床の高さ（高い床・段・地下）のぶん、ワールドの点 (wx, wy) を持ち上げる（2026-12-03：台の上の拾い物・罠・冒険者の札が、下の床に出ていた）
  const liftXY = (tx, ty, wx, wy) => {
    const map = exploration.map;
    const h = map && combat.liftOf && Number.isFinite(tx) ? combat.liftOf({ tx: Math.round(tx), ty: Math.round(ty) }) : 0;
    const p = h ? combat.viewPoint?.(wx, wy, h) : null;
    return p ? [p.x, p.y] : [wx, wy];
  };
  /**
   * 遠近（2026-12-02）：床に置かれた物（泉・宝・罠・大釜・特別なマス）を、奥行きの大きさで描く。
   *   主人公の足もとでの大きさを 1 として、手前ほど大きく・奥ほど小さく（前は、どこでも同じ大きさで、手前に来ると小さく見えた）
   */
  const depthS = (wx, wy) => {
    const P = viewZoom.persp;
    if (!P?.on) return 1;
    const r = battleFx.toScreenRaw(wx, wy);
    const T = B.tile.size, h = combat.liftOf?.({ tx: Math.floor(wx / T), ty: Math.floor(wy / T) }) ?? 0;   // その物の床の高さで（2026-12-29）
    const s = P.ground(r.x, r.y, h).s / (P.F / P.L);   // P.F / P.L：主人公の足もとの大きさ（カメラは、いつも同じ近さ）
    return Math.max(0.35, Math.min(2.4, s));
  };
  /** m0（ループの前の変換）に戻してから、点 p のまわりを奥行きの大きさに */
  const depthAt = (g, m0, p, wx, wy) => {
    g.setTransform(m0);
    const k = depthS(wx, wy);
    if (k === 1) return;
    g.translate(p.x, p.y);
    g.scale(k, k);
    g.translate(-p.x, -p.y);
  };
  /** その子の絵の、画面での大きさ（ワールドの 1 が、画面で何ピクセルか）。立っている床の高さで測る
   *    （2026-12-31：足もとの点は「画面でそこに重なる、高さ 0 の床」なので、そこで測ると、祭壇や地下の泉に乗った主人公の大きさが変わった） */
  const unitScale = (u) => {
    const P = viewZoom.persp, T = B.tile.size;
    if (!P?.on) return viewZoom.k;
    const r = battleFx.toScreenRaw(u.tx * T + T / 2, (u.ty + 1) * T);
    return Math.min(3, P.ground(r.x, r.y, combat.liftOf?.(u) ?? 0).s * viewZoom.k);
  };
  /**
   * キャラの絵を、この面に、もう一度描く（2026-12-20）。泉・祭壇は、キャラの上の層に描くので、中にいる子・乗っている子は、置き物を描いたあとに、描き直す
   *   （前は、置き物ごと透かしていて、「中にいる・乗っている」ように見えなかった）。変換は、ループの前のもの（画面の座標）で呼ぶ。
   *   o：ox・oy（画面のずれ px）・lie（寝かせる：頭が右）・clipBelow（足もとから、背の何割を描かないか：水に沈んだ足）・alpha
   *   返り値 { x, y（描いた足もと）, sc, H（背の高さ px） }。絵が無ければ null
   */
  const redrawUnit = (g, u, o = {}) => {
    const v = unitView?.(u);
    const fw = combat.feetAt?.(u);
    if (!v || !fw || typeof v.draw !== 'function') return null;
    const p = battleFx.toScreen(fw.x, fw.y);
    const sc = unitScale(u);
    const H = B.tile.spriteH * sc;
    const x = p.x + (o.ox ?? 0);
    const y = p.y + (o.oy ?? 0);
    const x0 = v.x;
    const y0 = v.y;
    const ns = v.noShadow;
    g.save();
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    if (o.clipBelow) { g.beginPath(); g.rect(x - 600, y - 1200, 1200, 1200 - o.clipBelow * H); g.clip(); }
    g.imageSmoothingEnabled = false;
    if (o.lie) { g.translate(x - H * 0.5, y); g.rotate(Math.PI / 2); } else g.translate(x, y);
    g.scale(sc, sc);
    v.x = 0; v.y = 0; v.noShadow = true;
    try { v.draw(g); } finally { v.x = x0; v.y = y0; v.noShadow = ns; }
    g.restore();
    return { x, y, sc, H };
  };
  /** (cx, cy) のまわり（横 ±rx・縦 y0〜y1 マス）にいる、見えている子を、奥から順に */
  const unitsAround = (cx, cy, rx, y0, y1) => (exploration.units ?? [])
    .filter((u) => u && (u.kind !== 'enemy' || u.hp > 0) && u.kind !== 'prop' && !u.cloaked && Math.abs(u.tx - cx) <= rx && u.ty - cy >= y0 && u.ty - cy <= y1 && exploration.map.isVisible(u.tx, u.ty))
    .sort((a, b) => a.ty - b.ty);

  return { liftXY, depthAt, depthS, unitsAround, redrawUnit, unitScale };
}
