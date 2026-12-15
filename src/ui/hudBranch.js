// File: src/ui/hudBranch.js
// 経験値の濃さの管へつながる、ガラスの枝管（2026-12-15）。
//   左のレベルの宝石と、右の勇者のウェブから、左右対称の枝が、管の底の継ぎ目（join）で合わさる（Y の字）。
//   枝の形・ガラスの描き方・金具を、両方で同じものにする（ui/densityGauge.js・ui/heroWebHud.js）

/** 枝の道すじ（2 次のベジェ）：口から横へ出て、継ぎ目へ上がる。左右の口が鏡写しなら、枝も鏡写し */
export function branchCurve(from, to) {
  return { a: { x: from.x, y: from.y }, c: { x: to.x, y: from.y }, b: { x: to.x, y: to.y } };
}

/** 枝の上の点（t：0 = 口、1 = 継ぎ目） */
export function branchPoint(P, t) {
  const u = 1 - t;
  return { x: u * u * P.a.x + 2 * u * t * P.c.x + t * t * P.b.x, y: u * u * P.a.y + 2 * u * t * P.c.y + t * t * P.b.y };
}

/** ガラスの枝（glow：濃さがたまった瞬間の光 0〜1） */
export function drawGlassBranch(g, P, glow = 0) {
  const path = () => { g.beginPath(); g.moveTo(P.a.x, P.a.y); g.quadraticCurveTo(P.c.x, P.c.y, P.b.x, P.b.y); };
  g.save();
  g.lineCap = 'round';
  path();
  g.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  g.lineWidth = 12;
  g.stroke();
  if (glow > 0.02) {
    g.shadowColor = '#ff7ab8';
    g.shadowBlur = 12 * glow;
  }
  path();
  g.strokeStyle = `rgba(255, 120, 190, ${0.28 + 0.4 * glow})`;
  g.lineWidth = 7;
  g.stroke();
  g.shadowBlur = 0;
  path();
  g.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  g.lineWidth = 1.5;
  g.stroke();
  g.restore();
}

/** 口の金具（ang：口の向き。外向き） */
export function drawBranchFitting(g, x, y, ang, glow = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(ang + Math.PI / 2);
  g.fillStyle = '#e8b85a';
  g.strokeStyle = '#7a4a10';
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(-9, -3, 18, 8, 3);
  g.fill();
  g.stroke();
  if (glow > 0.02) {
    g.globalAlpha *= glow;
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = 14;
    g.fillStyle = '#fff6fb';
    g.beginPath();
    g.ellipse(0, 1, 6, 3, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
