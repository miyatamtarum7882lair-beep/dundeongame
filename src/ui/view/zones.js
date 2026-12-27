// File: src/ui/view/zones.js
// 床の区域と、居場所の印：匂いの床・セーフティルーム・イベントの床・追いかける子の矢印・助けを呼ぶ冒険者
import { zoneTiles } from '../../battle/girls/girlEvent.js';
import { viewZoom } from '../viewZoom.js';

/** 追いかけっこの子（お尻シーフ「お尻を追いかけて」）・イベント中の子（eventMark）：見えていなくても居場所に印。画面の外なら、ふちに矢印 */
function chaseUnits(exp) {
  return (exp.units ?? []).filter((u) => u.kind === 'enemy' && u.hp > 0 && (u.hthEvent?.phase === 'flee' || u.hthEvent?.phase === 'wait' || u.eventMark));
}

/** イベントの床（u.eventZone = { tiles, color }）：脈打つ光のマスと、ふちのハート */
/** その子についてまわる床（ももちゃんの甘い匂い。u.auraZone = { r, color }）：やわらかく光るマス */
export function drawAuraZones(g, exp, T, time) {
  for (const u of exp.units ?? []) {
    const z = u.auraZone;
    if (!z || u.hp <= 0 || !exp.map.isVisible(u.tx, u.ty)) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * 1.8 + u.id);
    g.save();
    for (let y = u.ty - z.r; y <= u.ty + z.r; y++) for (let x = u.tx - z.r; x <= u.tx + z.r; x++) {
      if (!exp.map.isWalkable(x, y) || !exp.map.explored?.[y * exp.map.w + x]) continue;
      const edge = Math.max(Math.abs(x - u.tx), Math.abs(y - u.ty)) === z.r;
      g.globalAlpha = (edge ? 0.16 : 0.24) * (0.7 + 0.3 * beat);
      g.fillStyle = z.color;
      g.fillRect(x * T + 1, y * T + 1, T - 2, T - 2);
    }
    g.restore();
  }
}

/** セーフティルーム（2026-12-12。dungeon/safeRoom.js）：やわらかい金色の床と、脈打つ結界の線・ふちに浮かぶハート */
export function drawSafeRoom(g, exp, T, time) {
  const r = exp.safeRoom;
  const m = exp.map;
  if (!r || !m) return;
  let seen = false;
  for (let y = r.y; y < r.y + r.h && !seen; y++) for (let x = r.x; x < r.x + r.w; x++) if (m.explored?.[y * m.w + x]) { seen = true; break; }
  if (!seen) return;
  const beat = 0.5 + 0.5 * Math.sin(time * 2.2);
  const x0 = r.x * T;
  const y0 = r.y * T;
  const W = r.w * T;
  const H = r.h * T;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(x0 + W / 2, y0 + H / 2, T * 0.5, x0 + W / 2, y0 + H / 2, W * 0.75);
  gr.addColorStop(0, '#fff2c844');
  gr.addColorStop(0.7, '#ffd6e622');
  gr.addColorStop(1, '#ffd6e600');
  g.globalAlpha = 0.7 + 0.3 * beat;
  g.fillStyle = gr;
  g.fillRect(x0, y0, W, H);
  // 結界の線（二重。外は桃色・内は金色）
  g.globalAlpha = 0.55 + 0.35 * beat;
  g.strokeStyle = '#ff9ec8';
  g.lineWidth = 3;
  g.setLineDash([10, 6]);
  g.lineDashOffset = -time * 18;
  g.strokeRect(x0 + 2, y0 + 2, W - 4, H - 4);
  g.setLineDash([]);
  g.strokeStyle = '#fff2c8';
  g.lineWidth = 1.5;
  g.strokeRect(x0 + 7, y0 + 7, W - 14, H - 14);
  // ふちを回るハート
  g.fillStyle = '#ffc4de';
  const per = 2 * (W + H);
  for (let i = 0; i < 6; i++) {
    let d = ((time * 22 + (i * per) / 6) % per);
    let hx;
    let hy;
    if (d < W) { hx = x0 + d; hy = y0; } else if ((d -= W) < H) { hx = x0 + W; hy = y0 + d; } else if ((d -= H) < W) { hx = x0 + W - d; hy = y0 + H; } else { d -= W; hx = x0; hy = y0 + H - d; }
    g.globalAlpha = 0.5 + 0.4 * Math.sin(time * 3 + i);
    const s = 4;
    g.beginPath();
    g.moveTo(hx, hy + s);
    g.bezierCurveTo(hx - s * 1.6, hy - s * 0.2, hx - s * 0.6, hy - s * 1.6, hx, hy - s * 0.4);
    g.bezierCurveTo(hx + s * 0.6, hy - s * 1.6, hx + s * 1.6, hy - s * 0.2, hx, hy + s);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.85;
  g.fillStyle = '#fff2c8';
  g.font = 'bold 13px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.fillText('セーフティルーム', x0 + W / 2, y0 - 2);
  g.restore();
}

export function drawEventZones(g, exp, T, time) {
  for (const u of exp.units ?? []) {
    const z = u.eventZone;
    if (!z || u.hp <= 0) continue;
    // いまの場所のまわり（その子が動けば、床もついてくる）。r の無い古い床は、そのマス
    const tiles = z.r != null ? zoneTiles(u, (x, y) => exp.map.isWalkable(x, y)) : z.tiles ?? [];
    if (!tiles.length) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * 3 + u.id);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const t of tiles) {
      if (!exp.map.explored?.[t.y * exp.map.w + t.x]) continue;
      const x = t.x * T;
      const y = t.y * T;
      const gr = g.createRadialGradient(x + T / 2, y + T / 2, 2, x + T / 2, y + T / 2, T * 0.75);
      gr.addColorStop(0, `${z.color}88`);
      gr.addColorStop(1, `${z.color}00`);
      g.globalAlpha = 0.45 + 0.35 * beat;
      g.fillStyle = gr;
      g.fillRect(x, y, T, T);
      g.globalAlpha = 0.5 + 0.3 * beat;
      g.strokeStyle = z.color;
      g.lineWidth = 2;
      g.strokeRect(x + 3, y + 3, T - 6, T - 6);
    }
    g.globalAlpha = 0.8;
    g.fillStyle = z.color;
    g.font = 'bold 16px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const n = tiles.length;
    for (let i = 0; i < n; i += 3) {
      const t = tiles[(i + Math.floor(time * 2)) % n];
      g.fillText('♥', t.x * T + T / 2, t.y * T + T / 2 - 4 * beat);
    }
    g.restore();
  }
  // 組み合わせ技の余韻の床（2026-12-04。combatComboScene.js）：泡・粘液・踏み跡・膝枕。ゆっくり脈打つ（点滅させない）
  for (const af of exp.comboAfters ?? []) {
    if (!af.tiles?.length) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * 1.6);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const t of af.tiles) {
      if (!exp.map.explored?.[t.y * exp.map.w + t.x]) continue;
      const x = t.x * T;
      const y = t.y * T;
      const gr = g.createRadialGradient(x + T / 2, y + T / 2, 2, x + T / 2, y + T / 2, T * 0.8);
      gr.addColorStop(0, `${af.color}77`);
      gr.addColorStop(1, `${af.color}00`);
      g.globalAlpha = 0.5 + 0.25 * beat;
      g.fillStyle = gr;
      g.fillRect(x, y, T, T);
    }
    g.globalAlpha = 0.7;
    g.fillStyle = af.color;
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < af.tiles.length; i += 2) {
      const t = af.tiles[i];
      g.fillText('♥', t.x * T + T / 2 + 10 * Math.sin(time + i), t.y * T + T / 2 - 3 * beat);
    }
    g.restore();
  }
}

export function drawChaseMarkers(g, exp, camX, camY, lw, lh, T, time) {
  const list = chaseUnits(exp);
  if (!list.length) return;
  for (const u of list) {
    const color = u.eventMark?.color ?? '#ff9933';
    const sp = viewZoom.apply({ x: u.tx * T + T / 2 - camX, y: u.ty * T + T / 2 - camY });   // 寄り・傾き（2026-12-02）
    const sx = sp.x;
    const sy = sp.y;
    const beat = 0.5 + 0.5 * Math.sin(time * 5);
    const m = 30;
    const inside = sx >= m && sy >= m && sx <= lw - m && sy <= lh - m;
    g.save();
    g.shadowColor = color;
    g.shadowBlur = 10 + 8 * beat;
    if (inside) {
      if (!exp.map.isVisible(u.tx, u.ty)) {
        // 見えていない所：脈打つ輪とハート
        g.globalAlpha = 0.6 + 0.35 * beat;
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(sx, sy, 16 + 6 * beat, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = color;
        g.font = 'bold 22px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♥', sx, sy);
      }
      // 札（2026-11-30）：大事な知らせなので、揺らさず・光らせず、暗い札に白い文字で（頭と名札より上）
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      const label = u.eventMark?.text ?? (u.hthEvent?.phase === 'wait' ? 'ここで待ってる♡' : 'お尻シーフ');
      g.font = 'bold 15px sans-serif';
      const tw = g.measureText(label).width;
      const bw = tw + 18;
      const bh = 24;
      const by = sy - T * 2.0 - bh / 2;   // 名札より上
      g.beginPath();
      if (g.roundRect) g.roundRect(sx - bw / 2, by, bw, bh, 8);
      else g.rect(sx - bw / 2, by, bw, bh);
      g.fillStyle = 'rgba(20, 8, 26, 0.9)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = color;
      g.stroke();
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, sx, by + bh / 2 + 1);
    } else {
      // 画面の外：ふちに矢印
      const cx = lw / 2;
      const cy = lh / 2;
      const ang = Math.atan2(sy - cy, sx - cx);
      const k = Math.min((lw / 2 - m) / Math.max(1e-6, Math.abs(Math.cos(ang))), (lh / 2 - m) / Math.max(1e-6, Math.abs(Math.sin(ang))));
      const ax = cx + Math.cos(ang) * k;
      const ay = cy + Math.sin(ang) * k;
      g.translate(ax, ay);
      g.rotate(ang);
      g.globalAlpha = 0.75 + 0.25 * beat;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(16, 0);
      g.lineTo(-8, -11);
      g.lineTo(-3, 0);
      g.lineTo(-8, 11);
      g.closePath();
      g.fill();
      g.rotate(-ang);
      g.font = 'bold 13px sans-serif';
      g.textAlign = 'center';
      g.fillText(u.eventMark?.name ?? 'お尻シーフ', -Math.cos(ang) * 30, -Math.sin(ang) * 22);
    }
    g.restore();
  }
}

/**
 * 捕まっている・吸収されている冒険者（2026-12-02）：画面の外なら、ふちに桃色の矢印と「名前 吸われ具合」。
 *   画面の中でも見えていない所なら、脈打つ輪。見えていれば何も出さない（頭上の表示がある）
 */
export function drawNpcSos(g, exp, camX, camY, lw, lh, T, time, proj = null) {
  // 偽の SOS（2026-12-03。combatLossEvents.js）：本物と同じ印。見えるところに来ても、印だけが残る（捕まっている冒険者は、いない）
  const fake = exp.fakeSos ? [{ kind: 'adventurer', fake: true, tx: exp.fakeSos.x, ty: exp.fakeSos.y, name: exp.fakeSos.name, adv: { binders: [1], vigor: exp.fakeSos.vigor } }] : [];
  for (const u of [...(exp.units ?? []), ...fake]) {
    const st = u.adv;
    if (u.kind !== 'adventurer' || !st || !(st.binders?.length || st.absorb)) continue;
    const absorb = Boolean(st.absorb);
    const color = absorb ? '#ff2d6a' : '#ff4fa3';
    const pj = proj?.(u);
    const sp = pj ?? viewZoom.apply({ x: u.tx * T + T / 2 - camX, y: u.ty * T + T / 2 - camY });
    const m = 30;
    const inside = (pj ? pj.within : true) && sp.x >= m && sp.y >= m && sp.x <= lw - m && sp.y <= lh - m;
    if (inside && exp.map.isVisible(u.tx, u.ty) && !u.fake) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * (absorb ? 8 : 5));
    const text = absorb ? `${u.name} 吸収 あと${st.absorb.left}` : `${u.name} ${Math.round((1 - (st.vigor ?? 1)) * 100)}%`;
    g.save();
    g.shadowColor = color;
    g.shadowBlur = 8 + 8 * beat;
    if (inside) {
      g.globalAlpha = 0.6 + 0.35 * beat;
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(sp.x, sp.y, 14 + 6 * beat, 0, Math.PI * 2);
      g.stroke();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.font = 'bold 12px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 14, 0.9)';
      g.strokeText(`SOS ${text}`, sp.x, sp.y - 26);
      g.fillStyle = '#ffe3f2';
      g.fillText(`SOS ${text}`, sp.x, sp.y - 26);
    } else {
      const cx = lw / 2;
      const cy = lh / 2;
      const ang = pj && !pj.within ? Math.atan2(pj.dy, pj.dx) : Math.atan2(sp.y - cy, sp.x - cx);   // 遠近で範囲の外：マスの向きで
      const k = Math.min((lw / 2 - m) / Math.max(1e-6, Math.abs(Math.cos(ang))), (lh / 2 - m) / Math.max(1e-6, Math.abs(Math.sin(ang))));
      const ax = cx + Math.cos(ang) * k;
      const ay = Math.max(150, cy + Math.sin(ang) * k);   // 上のふちは HUD と重ならないように
      g.translate(ax, ay);
      g.rotate(ang);
      g.globalAlpha = 0.75 + 0.25 * beat;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(16, 0);
      g.lineTo(-8, -11);
      g.lineTo(-3, 0);
      g.lineTo(-8, 11);
      g.closePath();
      g.fill();
      g.rotate(-ang);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.font = 'bold 12px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 0, 14, 0.9)';
      const lx = -Math.cos(ang) * 46;
      const ly = -Math.sin(ang) * 24;
      g.strokeText(`SOS ${text}`, lx, ly);
      g.fillStyle = '#ffe3f2';
      g.fillText(`SOS ${text}`, lx, ly);
    }
    g.restore();
  }
}
