// File: src/ui/view/overlayLayout.js
// 頭の上の名札・HP・予告が、重ならないように並べる
/**
 * 敵の頭上の札（名前・HP・予告）が重ならないように、上へずらす量（o.ly）を決める。
 * 手前（画面の下）の子から順に置き、先に置いた札と重なる札は、重ならなくなるまで上へ。
 * 幅は名前の長さからの目安（描く前なので測れない）。ずれた札には、enemyLabels が体まで細い線を引く
 * hero：主人公の足もとの画面座標と背の高さ { x, y, h }。すぐ手前の子の札は、主人公の顔にかかるので、その子の足もとへ下ろす（2026-12-22。render.faceClear）
 */
export function layoutOverlays(overlays, B, hero = null) {
  const placed = [];
  const F = B.render?.faceClear;
  const sorted = [...overlays].sort((a, b) => b.y - a.y);
  for (const o of sorted) {
    const u = o.unit;
    const intent = Boolean(u.intent) && !(u.intent.kind === 'move' && !u.intent.showMove && B.intent?.hideMove) && !u.bonding;
    const nameW = (u.name?.length ?? 4) * 14 + 64;
    const w = Math.max(nameW, intent ? 150 : 0);
    const bottom = o.y - (o.h ?? B.tile.spriteH) + 6;           // HP バーの下（2026-12-06：その子の画面での背の高さ）
    const stance = Boolean(u.stanceMark || (u.windupMark && u.pendingSkill?.skillId === u.windupMark.skillId));
    const height = (intent ? 74 : 36) + (u.elite ? 16 : 0) + (stance ? 50 : 0);   // 名前と HP（＋予告の札・エリートの印・構えの札）
    const box = { x0: o.x - w / 2, x1: o.x + w / 2, y0: bottom - height, y1: bottom };
    let ly = 0;
    if (F?.enabled && hero && o.y > hero.y + 1 && Math.abs(o.x - hero.x) < hero.h * (F.near + (u.labelLow ? F.keep : 0)) && box.y1 > hero.y - hero.h && box.y0 < hero.y - hero.h * F.chin) {
      ly = o.y + F.below - box.y0;   // 足もとの下へ。ほかの札に当たるなら、いつもの所（頭の上）のまま
      if (placed.some((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 + ly < p.y1 && box.y1 + ly > p.y0)) ly = 0;
    }
    u.labelLow = ly > 0;
    for (let guard = 0; guard < 12 && ly <= 0; guard++) {
      const hit = placed.find((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 + ly < p.y1 && box.y1 + ly > p.y0);
      if (!hit) break;
      ly -= (box.y1 + ly) - hit.y0 + 2;                 // 重なった札の上へ
    }
    // 高い所の子の名札が、画面の上のはしで切れたり、上のボタンに重なったりしないように、体の上へ下ろす（2026-12-31）
    const E = B.render?.labelEdge;
    if (E) {
      const bar = box.x0 < E.bar.x1 && box.x1 > E.bar.x0 ? E.bar.y1 : E.top;
      if (o.y > bar && box.y0 + ly < bar) ly = bar - box.y0;
    }
    o.ly = ly;
    o.box = { x0: box.x0, x1: box.x1, y0: box.y0 + ly, y1: box.y1 + ly };   // 文字の並べ直しで、よける相手（battleFx.layoutText。2026-12-04）
    placed.push(o.box);
  }
}
