/**
 * 音源の相対位置から左右・前後の定位を計算する。
 * 左右は方向の正弦で決め、距離による減衰は行わない。
 *
 * @param {number} dx 音源のタイル x − 主人公のタイル x
 * @param {number} dy 音源のタイル y − 主人公のタイル y
 * @param {{dx:number, dy:number}} dir 主人公の向き（斜めも可）
 * @param {{panStrength?:number, behindDot?:number}} spatial
 * @returns {{pan:number, vertical:number, behind:boolean}}
 */
export function spatialFromOffset(dx, dy, dir, { panStrength = 0.9, behindDot = -0.3, panCurve = 1, facingRelative = true } = {}) {
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return { pan: 0, vertical: 0, behind: false };

  const length = Math.hypot(dir.dx, dir.dy) || 1;
  // 2026-12-09：左右は、主人公の向きから（右手側が右耳）。向きを変えると、音の来る側も変わる（敵の攻撃を耳で探せるように）
  //   facingRelative: false で、前の「画面の左右」（2026-11-29）に戻る
  const right = facingRelative ? (dx * -dir.dy + dy * dir.dx) / length : dx;
  const forward = (dx * dir.dx + dy * dir.dy) / length;
  const unit = (value) => Math.max(-1, Math.min(1, value));
  const vertical = unit(forward / dist);

  // 2026-12-06：panCurve（1 未満）で、少し横にずれただけでも、はっきりその側から（前にいる子の音が、ほぼ真ん中に聞こえていた）
  const side = unit(right / dist);
  return {
    pan: Math.sign(side) * Math.pow(Math.abs(side), panCurve) * panStrength,
    vertical,
    behind: vertical <= behindDot
  };
}

/**
 * 2026-12-02：立体定位の位置（core/spatial3d.js の earParams に渡す）。spatialFromOffset に、距離と「耳元」を足す。
 *   耳元（near）：主人公の向きに対して「横」の隣（前後より左右に寄っている）なら 1。その耳のすぐそばで鳴る。
 *     斜めの隣は nearDiag・前後の隣は nearFront・2 マス横は nearTwo
 *   その耳（左右）：主人公の向きから（右手側が右耳。2026-12-09）。facingRelative: false なら画面の左右（dx）
 * @returns {{ pan, vertical, behind, dist, near, side: 'L'|'R'|null }}
 */
export function spatialFor(dx, dy, dir, S = {}) {
  const base = spatialFromOffset(dx, dy, dir, S);
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return { ...base, dist: 0, near: 0, side: null };
  const N = { nearDiag: 0.55, nearFront: 0.3, nearTwo: 0.22, ...(S.ear3d?.nearBy ?? {}) };
  const len = Math.hypot(dir.dx, dir.dy) || 1;
  const fx = dir.dx / len;
  const fy = dir.dy / len;
  const forward = dx * fx + dy * fy;
  const lateral = dx * -fy + dy * fx;   // 右手側が＋（画面の y は下向き）
  const cheb = Math.max(Math.abs(dx), Math.abs(dy));
  const sideSign = S.facingRelative === false && dx !== 0 ? Math.sign(dx) : Math.sign(lateral) || Math.sign(dx) || 1;
  const sideways = Math.abs(lateral) - Math.abs(forward);
  let near = 0;
  if (cheb <= 1) near = sideways > 0.01 ? 1 : Math.abs(sideways) <= 0.01 ? N.nearDiag : N.nearFront;
  else if (cheb === 2 && sideways > 0.01) near = N.nearTwo;
  const pan = near >= N.nearDiag ? sideSign * Math.max(Math.abs(base.pan), near >= 1 ? 1 : 0.8) : base.pan;
  return { ...base, pan, dist, near, side: near >= 1 ? (sideSign > 0 ? 'R' : 'L') : null, behind: near >= 1 ? false : base.behind };
}
