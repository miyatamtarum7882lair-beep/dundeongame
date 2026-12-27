// File: src/ui/overlays/captives.js
// つかまる所・つかまった冒険者：ハートの檻・口づけの像・拘束・大釜・吸われる流れ
import { viewZoom } from '../viewZoom.js';

/** つかまる所・つかまった冒険者：ハートの檻・口づけの像・拘束・大釜・吸われる流れ */
export function createCaptiveOverlays({ battleFx, B, save, combat, exploration, clock, liftXY, depthAt }) {
  /** ハートの檻（2026-12-01。combatTrapHarvest.js）：主人公のまわりに、ハートの格子。残りの秒を、輪と数字で */
  function drawTrapCage(g) {
    const cage = save.currentRun?.trapCage;
    const hero = exploration.hero;
    if (!cage || !(cage.left > 0) || !hero) return;
    const T = B.tile.size;
    const t = clock.time;
    const hb = combat.body(hero);
    const p = battleFx.toScreen(hb.x, hb.y);
    const k = Math.max(0, Math.min(1, cage.left / (cage.total || 10)));
    g.save();
    const R = T * 0.95;
    // 足もとの輪と、まわりの淡い桃色
    const glow = g.createRadialGradient(p.x, p.y, R * 0.3, p.x, p.y, R * 1.6);
    glow.addColorStop(0, 'rgba(255, 79, 163, 0.18)');
    glow.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = glow;
    g.fillRect(p.x - R * 1.6, p.y - R * 1.6, R * 3.2, R * 3.2);
    // 格子：縦の棒（後ろ側は薄く）と、上下の輪
    g.lineWidth = 4;
    const bars = 12;
    for (let i = 0; i < bars; i++) {
      const a = (i / bars) * Math.PI * 2 + t * 0.15;
      const x = p.x + Math.cos(a) * R;
      const yb = p.y + Math.sin(a) * R * 0.35 + 8;
      const front = Math.sin(a) > 0;
      g.globalAlpha = front ? 0.95 : 0.45;
      g.strokeStyle = front ? '#ff4fa3' : '#ff9fd0';
      g.beginPath();
      g.moveTo(x, yb);
      g.lineTo(x, yb - T * 1.5);
      g.stroke();
    }
    g.globalAlpha = 0.9;
    g.strokeStyle = '#ffd6ec';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(p.x, p.y + 8, R, R * 0.35, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(p.x, p.y + 8 - T * 1.5, R, R * 0.35, 0, 0, Math.PI * 2);
    g.stroke();
    // てっぺんのハートと、残りの秒（減っていく輪）
    const ty = p.y + 8 - T * 1.5 - 34;
    g.globalAlpha = 1;
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(60, 0, 40, 0.6)';
    g.beginPath();
    g.arc(p.x, ty, 22, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#ff4fa3';
    g.beginPath();
    g.arc(p.x, ty, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = `bold 20px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(Math.ceil(cage.left)), p.x, ty + 1);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(60, 0, 40, 0.8)';
    g.strokeText('ハートの檻', p.x, ty - 34);
    g.fillStyle = '#ffd6ec';
    g.fillText('ハートの檻', p.x, ty - 34);
    g.restore();
  }

  /** 口づけの像（2026-12-01）：薄桃色の石の台座に、唇とハートの像。構えているあいだは、唇が赤く光る */
  function drawKissStatues(g) {
    if (viewZoom.persp?.on) return;   // 遠近：立体の像（ui/statue3d.js。dungeonView.unitsPersp）
    const t = clock.time;
    for (const u of exploration.units) {
      if (u.kind !== 'prop' || !u.prop?.kissStatue) continue;
      if (!exploration.map.explored[u.ty * exploration.map.w + u.tx]) continue;
      const b = combat.body(u);
      const p = battleFx.toScreen(b.x, b.y + 22);
      const vis = exploration.map.isVisible(u.tx, u.ty);
      const aiming = u.prop.aim != null;
      g.save();
      g.globalAlpha = vis ? 1 : 0.45;
      // 影と台座
      g.fillStyle = 'rgba(40, 0, 30, 0.35)';
      g.beginPath();
      g.ellipse(p.x, p.y, 22, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e9d4de';
      g.strokeStyle = '#b8879f';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(p.x - 16, p.y - 16, 32, 14, 3);
      g.fill();
      g.stroke();
      // 柱
      g.fillStyle = '#f4e6ee';
      g.beginPath();
      g.roundRect(p.x - 8, p.y - 46, 16, 32, 4);
      g.fill();
      g.stroke();
      // 上の、ハートを抱いた唇
      const hy = p.y - 62 + Math.sin(t * 1.4 + u.tx) * 1.5;
      g.shadowColor = aiming ? '#ff4f7a' : '#ffc6dc';
      g.shadowBlur = aiming ? 22 : 8;
      g.fillStyle = '#f7e3ec';
      g.font = `bold 30px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♥', p.x, hy);
      g.fillStyle = aiming ? '#ff2d6a' : '#d97796';
      g.font = `bold 17px ${B.ui.fontFamily}`;
      g.fillText('💋', p.x, hy + 1);
      g.shadowBlur = 0;
      // ひび
      const cracks = (B.trapHarvest?.statue?.hp ?? 5) - u.prop.hp;
      if (cracks > 0) {
        g.strokeStyle = 'rgba(90, 40, 60, 0.8)';
        g.lineWidth = 1.2;
        for (let i = 0; i < cracks; i++) {
          g.beginPath();
          g.moveTo(p.x - 4 + 4 * i, p.y - 44);
          g.lineTo(p.x + 2 - 3 * i, p.y - 34);
          g.lineTo(p.x - 2 + 5 * i, p.y - 22);
          g.stroke();
        }
      }
      if (vis) {
        g.globalAlpha = 0.9;
        g.font = `bold 11px ${B.ui.fontFamily}`;
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(60, 0, 40, 0.8)';
        g.strokeText('口づけの像', p.x, p.y + 12);
        g.fillStyle = '#ffd6ec';
        g.fillText('口づけの像', p.x, p.y + 12);
      }
      g.restore();
    }
  }

  /**
   * 冒険者が吸われている（2026-12-01）：足もとの桃色の光と、回るハートの輪（吸われるほど広く・速く）。冒険者から吸っている子へ、光の粒の流れ。
   *   半分を超えると、冒険者から淡い生気が立ちのぼって、その子へ吸いこまれていく。見えているときだけ。点滅はさせない
   */
  function drawNpcBinds(g) {
    const T = B.tile.size;
    const t = clock.time;
    for (const a of exploration.units) {
      const st = a.adv;
      if (a.kind !== 'adventurer' || !st || st.down > 0 || !st.binders?.length || !exploration.map.isVisible(a.tx, a.ty)) continue;
      const prog = Math.max(0, Math.min(1, 1 - (st.vigor ?? 1)));
      const rp = a.renderTile ? a.renderTile(1) : { x: a.tx, y: a.ty };
      const p = battleFx.toScreen(...liftXY(rp.x, rp.y, rp.x * T + T / 2, rp.y * T + T - 8));
      g.save();
      depthAt(g, g.getTransform(), p, rp.x * T + T / 2, rp.y * T + T - 8);
      // 足もとの光
      const R = 34 + 30 * prog;
      const glow = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, R);
      glow.addColorStop(0, `rgba(255, 110, 180, ${0.35 + 0.3 * prog})`);
      glow.addColorStop(1, 'rgba(255, 110, 180, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.ellipse(p.x, p.y, R, R * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      // 回るハートの輪
      const n = 8;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const ang = t * (0.6 + 1.6 * prog) + (i / n) * Math.PI * 2;
        const hx = p.x + Math.cos(ang) * (R * 0.8);
        const hy = p.y + Math.sin(ang) * (R * 0.36);
        g.globalAlpha = 0.55 + 0.35 * prog;
        g.fillStyle = i % 2 ? '#ffffff' : '#ff8fc8';
        g.font = `bold ${10 + Math.round(4 * prog)}px ${B.ui.fontFamily}`;
        g.fillText('♥', hx, hy);
      }
      g.globalAlpha = 1;
      // 冒険者 → 吸っている子：光の粒の流れ
      const ac = battleFx.toScreen(...liftXY(rp.x, rp.y, rp.x * T + T / 2, rp.y * T - 18));
      // ハートの鎖（2026-12-02）：冒険者の胸と腰に巻きつく。吸われるほど締まり、速く回る
      for (const [dy, ph] of [[-6, 0], [18, 1.7]]) {
        const rx = 30 - 9 * prog;
        const ry = 9 - 2 * prog;
        const m = 14;
        for (let i = 0; i < m; i++) {
          const ang = t * (0.8 + 1.8 * prog) * (ph ? -1 : 1) + (i / m) * Math.PI * 2 + ph;
          const front = Math.sin(ang) > 0;
          g.globalAlpha = (front ? 0.95 : 0.4) * (0.7 + 0.3 * prog);
          g.fillStyle = i % 2 ? '#ffffff' : '#ff4fa3';
          g.font = `bold ${i % 2 ? 7 : 10 + Math.round(3 * prog)}px ${B.ui.fontFamily}`;
          g.fillText(i % 2 ? '●' : '♥', ac.x + Math.cos(ang) * rx, ac.y + dy + Math.sin(ang) * ry);
        }
      }
      g.globalAlpha = 1;
      for (const b of st.binders) {
        if (!exploration.units.includes(b)) continue;
        const brp = b.renderTile ? b.renderTile(1) : { x: b.tx, y: b.ty };
        const bc = battleFx.toScreen(...liftXY(brp.x, brp.y, brp.x * T + T / 2, brp.y * T - 22));
        const mx = (ac.x + bc.x) / 2;
        const my = Math.min(ac.y, bc.y) - 30 - 20 * prog;
        g.strokeStyle = `rgba(255, 170, 215, ${0.18 + 0.25 * prog})`;
        g.lineWidth = 2 + 3 * prog;
        g.beginPath();
        g.moveTo(ac.x, ac.y);
        g.quadraticCurveTo(mx, my, bc.x, bc.y);
        g.stroke();
        const m = 5 + Math.round(10 * prog);
        for (let j = 0; j < m; j++) {
          const u = (t * (0.5 + 0.9 * prog) + j / m) % 1;
          const qx = (1 - u) * (1 - u) * ac.x + 2 * (1 - u) * u * mx + u * u * bc.x;
          const qy = (1 - u) * (1 - u) * ac.y + 2 * (1 - u) * u * my + u * u * bc.y;
          g.globalAlpha = 0.85 * Math.sin(Math.PI * u);
          g.fillStyle = j % 3 === 0 ? '#9fe3ff' : j % 3 === 1 ? '#ffffff' : '#ff9fd0';   // 水色：冒険者の精
          g.beginPath();
          g.arc(qx, qy, 1.8 + 1.6 * prog, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      // 半分を超えると、淡い生気が立ちのぼる
      if (prog > 0.5) {
        const k = (prog - 0.5) * 2;
        for (let i = 0; i < 3; i++) {
          const u = (t * 0.35 + i / 3) % 1;
          const sx = ac.x + Math.sin(t * 0.9 + i * 2) * 8;
          const sy = ac.y - 8 - 36 * u;
          const sg = g.createRadialGradient(sx, sy, 1, sx, sy, 12);
          sg.addColorStop(0, `rgba(190, 235, 255, ${0.45 * k * Math.sin(Math.PI * u)})`);
          sg.addColorStop(1, 'rgba(190, 235, 255, 0)');
          g.fillStyle = sg;
          g.beginPath();
          g.arc(sx, sy, 12, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }
  }

  /**
   * 大釜の中身（2026-12-02。battle/combatCarryDest.js の cauldronPot）：溶かされた経験値が溜まっている大釜の上に、
   *   紫の水位のゲージと、立ちのぼる泡（満ちるほど多く）。満ちると、魔法陣から召喚される。点滅はさせない
   */
  function drawCauldronPots(g) {
    const run = save.currentRun;
    const cp = run?.cauldronPots;
    if (!cp || cp.floor !== run.floor) return;
    const T = B.tile.size;
    const t = clock.time;
    for (const pot of Object.values(cp.pots ?? {})) {
      if (!(pot.exp > 0) || !exploration.map.explored[pot.y * exploration.map.w + pot.x]) continue;
      const k = Math.max(0, Math.min(1, pot.exp / Math.max(1, pot.need)));
      const c = battleFx.toScreen(...liftXY(pot.x, pot.y, pot.x * T + T / 2, pot.y * T + T / 2 - 10));
      g.save();
      depthAt(g, g.getTransform(), c, pot.x * T + T / 2, pot.y * T + T / 2 - 10);
      g.globalAlpha = exploration.map.isVisible(pot.x, pot.y) ? 1 : 0.5;
      // 立ちのぼる泡
      const n = 3 + Math.round(7 * k);
      for (let i = 0; i < n; i++) {
        const u = (t * (0.4 + 0.3 * k) + i / n) % 1;
        const bx = c.x + Math.sin(i * 2.3 + t * 1.3) * 12;
        const by = c.y - 56 - 46 * u;
        g.fillStyle = i % 3 === 0 ? 'rgba(255, 159, 208, 0.75)' : 'rgba(201, 166, 255, 0.75)';
        g.beginPath();
        g.arc(bx, by, (2 + 2 * k) * Math.sin(Math.PI * u) + 0.5, 0, Math.PI * 2);
        g.fill();
      }
      // 水位のゲージ（大釜の上）
      const w = 46;
      const x = c.x - w / 2;
      const y = c.y - 104;
      g.fillStyle = 'rgba(20, 8, 30, 0.75)';
      g.beginPath();
      g.roundRect(x - 2, y - 2, w + 4, 9, 4);
      g.fill();
      const grad = g.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#9b6bff');
      grad.addColorStop(1, k >= 0.8 ? '#ff4fa3' : '#c9a6ff');
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(x, y, Math.max(4, w * k), 5, 3);
      g.fill();
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(20, 0, 16, 0.85)';
      const label = `大釜 ${Math.round(k * 100)}%`;
      g.strokeText(label, c.x, y - 3);
      g.fillStyle = '#e8d8ff';
      g.fillText(label, c.x, y - 3);
      g.restore();
    }
  }

  /**
   * 吸収（2026-12-02。battle/combatNpcAbsorb.js）：倒れた冒険者から、吸収している子へ、うずを巻いて吸い込まれていく光。
   *   その子の足もとに赤い渦・冒険者から吸い込まれていく光（ゲージは ui/npcBindView.js）
   */
  function drawNpcAbsorbs(g) {
    const T = B.tile.size;
    const t = clock.time;
    for (const a of exploration.units) {
      const ab = a.adv?.absorb;
      if (a.kind !== 'adventurer' || !ab || !exploration.map.isVisible(a.tx, a.ty)) continue;
      const e = ab.by;
      if (!e || !exploration.units.includes(e)) continue;
      const k = Math.max(0, Math.min(1, (ab.sec ?? 0) / Math.max(0.01, ab.total ?? 1)));   // 2026-12-13：秒で進む
      const rp = a.renderTile ? a.renderTile(1) : { x: a.tx, y: a.ty };
      const erp = e.renderTile ? e.renderTile(1) : { x: e.tx, y: e.ty };
      const af = battleFx.toScreen(...liftXY(rp.x, rp.y, rp.x * T + T / 2, rp.y * T + T - 10));
      const ac = battleFx.toScreen(...liftXY(rp.x, rp.y, rp.x * T + T / 2, rp.y * T - 6));
      const ef = battleFx.toScreen(...liftXY(erp.x, erp.y, erp.x * T + T / 2, erp.y * T + T - 8));
      const ec = battleFx.toScreen(...liftXY(erp.x, erp.y, erp.x * T + T / 2, erp.y * T - 26));
      g.save();
      // その子の足もとの渦（吸収が進むほど大きく、赤く）
      const R = 38 + 36 * k;
      const vg = g.createRadialGradient(ef.x, ef.y, 2, ef.x, ef.y, R);
      vg.addColorStop(0, `rgba(255, 45, 106, ${0.45 + 0.35 * k})`);
      vg.addColorStop(1, 'rgba(255, 45, 106, 0)');
      g.fillStyle = vg;
      g.beginPath();
      g.ellipse(ef.x, ef.y, R, R * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = `rgba(255, 211, 107, ${0.5 + 0.4 * k})`;
      g.lineWidth = 2;
      for (let arm = 0; arm < 3; arm++) {
        g.beginPath();
        for (let s = 0; s <= 24; s++) {
          const u = s / 24;
          const ang = -t * (1.5 + 2 * k) + arm * (Math.PI * 2 / 3) + u * Math.PI * 2.2;
          const r = R * (1 - u) * 0.95;
          const x = ef.x + Math.cos(ang) * r;
          const y = ef.y + Math.sin(ang) * r * 0.42;
          s ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      // 冒険者の体からほどけて、その子へ吸い込まれていく光（うずを巻いて）
      const n = 10 + Math.round(20 * k);
      for (let j = 0; j < n; j++) {
        const u = (t * (0.45 + 0.6 * k) + j / n) % 1;
        const sw = Math.sin(u * Math.PI * 3 + j) * 22 * (1 - u);
        const x = ac.x + (ec.x - ac.x) * u + sw;
        const y = ac.y + (ec.y - ac.y) * u - Math.sin(Math.PI * u) * (30 + 20 * k);
        g.globalAlpha = 0.9 * Math.sin(Math.PI * u);
        g.fillStyle = j % 3 === 0 ? '#9fe3ff' : j % 3 === 1 ? '#ffffff' : '#ff4fa3';
        g.beginPath();
        g.arc(x, y, 2 + 2 * k, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      // 冒険者の足もとの、消えかけの輪
      g.strokeStyle = `rgba(159, 227, 255, ${0.6 * (1 - k) + 0.15})`;
      g.lineWidth = 2;
      g.setLineDash([4, 4]);
      g.beginPath();
      g.ellipse(af.x, af.y, 30 * (1 - 0.5 * k), 11 * (1 - 0.5 * k), 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      // 進みのゲージ・残りの秒・叩く回数は、頭上の表示（ui/npcBindView.js）へ（2026-12-13。ここで重ねて出さない）
      g.restore();
    }
  }

  return { drawCauldronPots, drawNpcBinds, drawNpcAbsorbs, drawKissStatues, drawTrapCage };
}
