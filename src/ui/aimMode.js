// File: src/ui/aimMode.js
// 攻撃準備（2026-12-08）：左クリックの長押し、またはスキルを押したときに入る。
//   ・時間を止め（clock の 'aim'）、演出・吹き出し・投げキッス・キスマーク・名札などは薄く重ねる（dimPass）
//   ・マウスの向き（8 方向）に、当たるマス・当たる子・行き先を、はっきり塗る。ふつうの攻撃なら、ほかの向きで届くマスも薄く
//   ・見えている子みんなの足もとに輪と、重ならない名札（だれがどこにいるか。高台の上・下で触れ合えない子は ▲▼）
//   ・段差（2026-12-13）：主人公より高い床・低い床・階段を塗り分ける。上の帯（説明）は出さない
//   ・長押しで入った：離すと、その向きへ攻撃（主人公の上で離すと、取り消し）
//   ・スキルで入った：クリック（またはフリック・同じキー）で発動。右クリック・Esc で取り消し
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { padCell } from '../core/input.js';
import { hasLevels, stairAt, standTop, standLow, reachOk } from '../dungeon/levels.js';

const DIRS8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];   // 右から時計回り（画面の角度の順）

/** 画面の向き (vx, vy) → 8 方向 */
export function dir8(vx, vy) {
  if (!vx && !vy) return null;
  const a = Math.atan2(vy, vx);
  const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  const [dx, dy] = DIRS8[i];
  return { dx, dy };
}

export function createAimMode({ B, exploration, combat, battleFx, viewZoom, effects, clock, input }) {
  const st = { active: false, skillId: null, fromHold: false, dir: null, msg: null, msgUntil: 0 };
  let cv = null;
  let g2 = null;
  const A = () => B.aim ?? {};

  function heroScreen() {
    const hero = exploration.hero;
    const fw = combat.feetAt(hero);
    return battleFx.toScreen(fw.x, fw.y);
  }

  /** マウスの位置 → 向き（主人公のマスの上なら null） */
  function dirAtPointer() {
    const p = input.pointer;
    const hero = exploration.hero;
    const t = effects.tileAtPointer(p.x, p.y, { self: false });   // 主人公の頭の上を指したら、北（体を見ると「自分のマス」になって向きが無くなる）
    if (t && (t.tx !== hero.tx || t.ty !== hero.ty)) return dir8(t.tx - hero.tx, t.ty - hero.ty);
    // マスが取れないとき・主人公のマスの上：画面の向き（近すぎれば、なし）
    const h = heroScreen();
    const vx = p.x - h.x;
    const vy = p.y - (h.y - B.tile.size * 0.4);
    if (Math.hypot(vx, vy) < B.tile.size * 0.45) return null;
    return t && t.tx === hero.tx && t.ty === hero.ty ? null : dir8(vx, vy);
  }

  function enter(skillId = null, fromHold = false) {
    st.active = true;
    st.skillId = skillId;
    st.fromHold = fromHold;
    const d = exploration.hero?.dir;
    st.dir = skillId ? (d && (d.dx || d.dy) ? { dx: Math.sign(d.dx), dy: Math.sign(d.dy) } : null) : null;
    st.msg = null;
    st.lastP = null;
    clock.pause('aim');
  }

  function exit() {
    if (!st.active) return;
    st.active = false;
    st.skillId = null;
    clock.resume('aim');
  }

  /** 毎フレーム：向きを、マウスに合わせる（動かしていなければ、前の向き） */
  function update() {
    if (!st.active) return;
    if (!combat.aimAllowed?.()) { exit(); return; }
    const p = input.pointer;
    // マウスを動かしたときだけ、向きをマウスに合わせる（方向キーで選んだ向きを、上書きしない）
    const moved = !st.lastP || Math.hypot(p.x - st.lastP.x, p.y - st.lastP.y) > 2;
    st.lastP = { x: p.x, y: p.y };
    if (p.overCanvas !== false && (moved || st.fromHold)) {
      const d = dirAtPointer();
      if (d || st.fromHold) st.dir = d;
    }
  }

  function preview() {
    if (!st.active || !st.dir) return null;
    return combat.aimPreview(st.skillId, st.dir.dx, st.dir.dy);
  }

  function note(text) {
    st.msg = text;
    st.msgUntil = (globalThis.performance?.now?.() ?? Date.now()) + 1800;
  }

  // ---- 薄く重ねる（攻撃準備のあいだだけ。演出を別の板に描いてから、薄く貼る） ----
  function layerFor(g) {
    const w = g.canvas.width;
    const h = g.canvas.height;
    if (!cv) {
      cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
      g2 = cv.getContext('2d');
    }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    g2.setTransform(1, 0, 0, 1, 0, 0);
    g2.globalAlpha = 1;
    g2.globalCompositeOperation = 'source-over';
    g2.clearRect(0, 0, w, h);
    g2.setTransform(g.getTransform());
    g2.imageSmoothingEnabled = g.imageSmoothingEnabled;
    return g2;
  }

  /** draw(g) を、攻撃準備のあいだは薄く（alpha）。ふだんは、そのまま */
  function dimPass(g, draw, alpha = A().dimAlpha ?? 0.15) {
    if (!st.active) { draw(g); return; }
    if (alpha <= 0) return;
    const f = layerFor(g);
    draw(f);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = alpha;
    g.globalCompositeOperation = 'source-over';
    g.drawImage(cv, 0, 0);
    g.restore();
  }

  // ---- 描く ----
  function draw(g) {
    if (!st.active) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const s = st.skillId ? RUN_SKILLS_BY_ID[st.skillId] : null;
    const col = s?.color ?? '#3dff7a';
    const t = clock.realTime ?? (globalThis.performance?.now?.() ?? 0) / 1000;
    // 床を少し暗く（女の子の絵は、上の層の印で見える）
    g.save();
    g.fillStyle = 'rgba(8, 0, 18, 0.18)';
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    g.restore();
    drawLevels(g);
    // ふつうの攻撃：ほかの向きで届くマスを、薄く
    if (!st.skillId) {
      const all = [];
      const seen = new Set();
      for (const [dx, dy] of DIRS8) {
        for (const tt of combat.aimPreview(null, dx, dy).tiles) {
          const k = tt.ty * 10000 + tt.tx;
          if (seen.has(k)) continue;
          seen.add(k);
          all.push(tt);
        }
      }
      effects.drawTiles(g, all, { color: '#9fffc4', fillA: 0.08, lineA: 0.35, width: 1.2 });
    }
    const pv = preview();
    if (pv) {
      effects.drawTiles(g, pv.tiles, { color: pv.why ? '#c9c3d9' : col, fillA: 0.3, lineA: 0.95, width: 2.5 });
      if (pv.move) effects.drawTiles(g, [pv.move], { color: '#7fd0ff', fillA: 0.35, lineA: 1, width: 3, inset: 8 });
    }
    // 主人公の足もと
    const hs = heroScreen();
    const sc0 = viewZoom.scaleAt?.(battleFx.toScreenRaw(combat.feetAt(hero).x, combat.feetAt(hero).y)) * (viewZoom.k ?? 1) || 1;
    ring(g, hs.x, hs.y, sc0, '#ffffff', 3);
    // 向きの矢印
    if (st.dir) arrow(g, hs, sc0, st.dir, pv?.why ? '#c9c3d9' : col);
    // 見えている子みんな：足もとの輪と、名札（重ならないように、上へずらす）
    const targets = new Set(pv?.targets ?? []);
    const chips = [];
    for (const u of exploration.units) {
      if (u === hero || !exploration.map.isVisible(u.tx, u.ty) || u.hiding || u.cloaked) continue;
      if (!['enemy', 'ally', 'adventurer', 'npc'].includes(u.kind) || (u.kind === 'enemy' && !(u.hp > 0))) continue;
      const fw = combat.feetAt(u);
      const f = battleFx.toScreen(fw.x, fw.y);
      const sc = viewZoom.scaleAt?.(battleFx.toScreenRaw(fw.x, fw.y)) * (viewZoom.k ?? 1) || 1;
      const hit = targets.has(u);
      const c = u.kind === 'enemy' ? (hit ? '#ff2d6f' : '#ff9bd0') : u.kind === 'ally' ? '#7dffb0' : u.kind === 'adventurer' ? '#ffe066' : '#bfe6ff';
      ring(g, f.x, f.y, sc, c, hit ? 4 : 2.5, hit ? 0.5 + 0.3 * Math.sin(t * 6) : 0);
      const name = u.kind === 'enemy' ? `${u.name ?? ''} Lv${u.fakeLevel ?? u.level ?? ''}` : (u.name ?? '');
      const lvl = levelNote(u);
      const info = [u.kind === 'enemy' ? chipInfo(u) : '', lvl].filter(Boolean).join('　');
      chips.push({ u, x: f.x, y: f.y - B.tile.spriteH * 0.92 * sc, name, info, c, hit, hp: u.kind === 'enemy' && u.maxHp ? u.hp / u.maxHp : null });
    }
    chips.sort((a, b) => b.y - a.y);
    g.save();
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const placed = [];
    for (const ch of chips) {
      g.font = `bold 13px ${B.ui.fontFamily}`;
      const nw = g.measureText(ch.name).width;
      g.font = `bold 11px ${B.ui.fontFamily}`;
      const iw = ch.info ? g.measureText(ch.info).width : 0;
      g.font = `bold 13px ${B.ui.fontFamily}`;
      const w = Math.max(nw, iw) + 16;
      const h = (ch.hp != null ? 24 : 18) + (ch.info ? 14 : 0);
      let y = ch.y;
      for (let k = 0; k < 12; k++) {
        const hitBox = placed.find((p) => Math.abs(p.x - ch.x) < (p.w + w) / 2 && Math.abs(p.y - y) < (p.h + h) / 2);
        if (!hitBox) break;
        y = hitBox.y - (hitBox.h + h) / 2 - 2;
      }
      placed.push({ x: ch.x, y, w, h });
      if (Math.abs(y - ch.y) > 4) {   // ずらした：足もとへの細い線
        g.strokeStyle = ch.c;
        g.globalAlpha = 0.7;
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(ch.x, y + h / 2); g.lineTo(ch.x, ch.y + 6); g.stroke();
      }
      g.globalAlpha = 0.92;
      g.fillStyle = ch.hit ? 'rgba(90, 0, 30, 0.92)' : 'rgba(20, 10, 30, 0.85)';
      g.beginPath(); g.roundRect(ch.x - w / 2, y - h / 2, w, h, 6); g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = ch.c;
      g.lineWidth = ch.hit ? 2.5 : 1.5;
      g.stroke();
      g.fillStyle = '#ffffff';
      const top = y - h / 2;
      g.fillText(ch.name, ch.x, top + 10);
      if (ch.hp != null) {
        g.fillStyle = 'rgba(255, 255, 255, 0.2)';
        g.fillRect(ch.x - w / 2 + 6, top + 18, w - 12, 3);
        g.fillStyle = ch.c;
        g.fillRect(ch.x - w / 2 + 6, top + 18, (w - 12) * Math.max(0, Math.min(1, ch.hp)), 3);
      }
      if (ch.info) {   // あと◯発・さわり◯%（ふだんの名札からは外した。2026-12-08）
        g.font = `bold 11px ${B.ui.fontFamily}`;
        g.fillStyle = ch.hit ? '#ffe066' : '#ffd6ec';
        g.fillText(ch.info, ch.x, top + h - 9);
      }
    }
    g.restore();
    // 2026-12-13：上の帯（何をしているか・操作の説明）は出さない。取り消し・届かない などの知らせだけ、主人公の足もとに小さく
    const now = globalThis.performance?.now?.() ?? Date.now();
    if (st.msg && now < st.msgUntil) {
      g.save();
      g.font = `bold 13px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = g.measureText(st.msg).width + 16;
      const y = hs.y + 30 * sc0;
      g.fillStyle = 'rgba(20, 6, 26, 0.85)';
      g.beginPath(); g.roundRect(hs.x - w / 2, y - 11, w, 22, 8); g.fill();
      g.fillStyle = '#ffb3c8';
      g.fillText(st.msg, hs.x, y);
      g.restore();
    }
  }

  // ---- 段差（2026-12-13）：攻撃準備のあいだ、主人公から見た高さを床に塗る ----
  //   高い床：あたたかい色（段の数だけ濃く）・低い床：青・階段と梯子：白い枠。主人公と同じ高さは塗らない
  const LV = { up: '#ffc46b', down: '#6f9dff', stair: '#ffffff' };
  function heroLevels() {
    const h = exploration.hero;
    const m = exploration.map;
    return { lo: standLow(m, h.tx, h.ty), hi: standTop(m, h.tx, h.ty) };
  }
  function drawLevels(g) {
    const m = exploration.map;
    if (!hasLevels(m)) return;
    const h = exploration.hero;
    const me = heroLevels();
    const R = 11;
    const tiles = [];
    for (let y = h.ty - R; y <= h.ty + R; y++) {
      for (let x = h.tx - R; x <= h.tx + R; x++) {
        if (x < 0 || y < 0 || x >= m.w || y >= m.h || !m.isWalkable(x, y) || !m.isVisible(x, y)) continue;
        const st = stairAt(m, x, y);
        if (st) { tiles.push({ tx: x, ty: y, color: LV.stair, a: 0.1, la: 0.85, w: 2 }); continue; }
        const lo = standLow(m, x, y);
        const hi = standTop(m, x, y);
        if (lo > me.hi) tiles.push({ tx: x, ty: y, color: LV.up, a: Math.min(0.32, 0.14 * (lo - me.hi) + 0.1), la: 0.55, w: 1.5 });
        else if (hi < me.lo) tiles.push({ tx: x, ty: y, color: LV.down, a: Math.min(0.32, 0.14 * (me.lo - hi) + 0.1), la: 0.5, w: 1.5 });
      }
    }
    effects.drawTiles(g, tiles, { inset: 2 });
  }
  /** 名札に添える高さ：主人公と触れ合えない（高台の上・下）なら ▲ 上の段／▼ 下の段 */
  function levelNote(u) {
    const m = exploration.map;
    const h = exploration.hero;
    if (!hasLevels(m) || reachOk(m, h.tx, h.ty, u.tx, u.ty)) return '';
    return standLow(m, u.tx, u.ty) > standTop(m, h.tx, h.ty) ? '▲ 上の段' : '▼ 下の段';
  }

  /** 主人公の足もとから、向きの矢印 */
  function arrow(g, hs, sc0, dir, color) {
    const T = B.tile.size;
    const len = T * 0.9 * sc0;
    const n = Math.hypot(dir.dx, dir.dy * 0.6);
    const ux = dir.dx / n;
    const uy = (dir.dy * 0.6) / n;
    const x0 = hs.x + ux * T * 0.3 * sc0;
    const y0 = hs.y - 8 + uy * T * 0.3 * sc0;
    const x1 = x0 + ux * len;
    const y1 = y0 + uy * len;
    g.save();
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.globalAlpha = 0.9;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const ang = Math.atan2(y1 - y0, x1 - x0);
    g.beginPath();
    g.moveTo(x1 + Math.cos(ang) * 10, y1 + Math.sin(ang) * 10);
    g.lineTo(x1 + Math.cos(ang + 2.4) * 12, y1 + Math.sin(ang + 2.4) * 12);
    g.lineTo(x1 + Math.cos(ang - 2.4) * 12, y1 + Math.sin(ang - 2.4) * 12);
    g.closePath();
    g.fill();
    g.restore();
  }

  /** 攻撃準備の名札の 2 行目（2026-12-13：ふだんの画面から移した）：予想ダメージ（ふつうの攻撃）・あと何発（2026-12-15：さわり率は出さない） */
  function chipInfo(u) {
    const parts = [];
    const pv = st.skillId ? null : combat.damagePreview?.(u);
    if (pv) parts.push(`⚔ ${pv.min}〜${pv.max}${pv.kill ? ' 撃破' : ''}`);
    const hits = combat.hitsToKill?.(u);
    if (hits > 0 && !pv?.kill) parts.push(`あと${hits}発`);
    return parts.join('・');
  }

  /** 長押しの最中（2026-12-09）：押した所に、満ちていく輪。満ちたら時間が止まる。なぞれば消える（フリック・移動へ） */
  function drawHold(g, { x, y, k, color = '#3dff7a' }) {
    const R = A().holdCueR ?? 18;
    const a0 = -Math.PI / 2;
    g.save();
    g.globalAlpha = 0.35 + 0.5 * k;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(10, 0, 20, 0.7)';
    g.lineWidth = 6;
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = color;
    g.lineWidth = 3.5;
    g.beginPath(); g.arc(x, y, R, a0, a0 + Math.PI * 2 * k); g.stroke();
    g.fillStyle = color;
    g.globalAlpha = 0.25 + 0.6 * k;
    g.beginPath(); g.arc(x, y, 2.5 + 3 * k, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  /** なぞっている最中（攻撃準備の外）：離すと、どこへ攻撃するか。当たるマス・矢印・当たる子の輪（2026-12-08） */
  function dragDir() {
    const pr = input.press;
    if (st.active || !pr || pr.aim || !input.gestures) return null;
    const p = input.pointer;
    const vx = p.x - pr.x;
    const vy = p.y - pr.y;
    const S = A().padPx ?? 0;
    if (S > 0) { const c = padCell(vx, vy, S); return c.dx || c.dy ? dir8(c.dx, c.dy) : null; }   // 3×3 のます目（2026-12-21）
    if (Math.hypot(vx, vy) < (A().flickPx ?? 26)) return null;
    return dir8(vx, vy);
  }

  /**
   * 押した所の 3×3 のます目（2026-12-21）：なぞったますの向きへ攻撃。まん中へ戻して離すと、やめる。
   *   押してすぐ（padShowMs）か、少し動かしたら出る。長押しの攻撃準備に入ったら、消える
   */
  function padInfo() {
    const pr = input.press;
    const S = A().padPx ?? 0;
    if (!(S > 0) || st.active || !pr || pr.aim || !input.gestures) return null;
    const p = input.pointer;
    const c = padCell(p.x - pr.x, p.y - pr.y, S);
    const left = (pr.maxD ?? 0) >= S / 2;   // いちど、まん中から出た
    const age = (performance.now() - pr.t) / 1000;
    if (!left && age < (A().padShowMs ?? 90) / 1000) return null;
    return { pr, S, c, left, age };
  }
  function drawPad(g, pv) {
    const I = padInfo();
    if (!I) return;
    const { pr, S, c, left, age } = I;
    const GLYPH = ['↖', '↑', '↗', '←', '', '→', '↙', '↓', '↘'];
    const ok = pv && !pv.why;
    const pop = Math.min(1, age / 0.1);
    g.save();
    g.translate(pr.x, pr.y);
    g.scale(0.85 + 0.15 * pop, 0.85 + 0.15 * pop);
    g.globalAlpha = 0.25 + 0.75 * pop;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const on = c.dx === i && c.dy === j;
      const mid = i === 0 && j === 0;
      const x = i * S - S / 2 + 2;
      const y = j * S - S / 2 + 2;
      g.beginPath(); g.roundRect(x, y, S - 4, S - 4, 7);
      g.fillStyle = mid ? (on && left ? 'rgba(255, 90, 120, 0.5)' : 'rgba(30, 16, 40, 0.5)') : on ? (ok ? 'rgba(61, 255, 122, 0.42)' : 'rgba(201, 195, 217, 0.4)') : 'rgba(30, 16, 40, 0.42)';
      g.fill();
      g.lineWidth = on ? 3 : 1.2;
      g.strokeStyle = mid ? (on && left ? '#ff5a78' : 'rgba(255, 255, 255, 0.45)') : on ? (ok ? '#3dff7a' : '#c9c3d9') : 'rgba(255, 255, 255, 0.4)';
      g.stroke();
      g.fillStyle = on ? '#ffffff' : 'rgba(255, 255, 255, 0.7)';
      if (mid) {
        g.font = `bold ${left ? 11 : 10}px ${B.ui.fontFamily}`;
        g.fillText(left ? '✕ やめる' : '・', 0, 0);
      } else {
        g.font = `bold ${on ? 20 : 15}px ${B.ui.fontFamily}`;
        g.fillText(GLYPH[(j + 1) * 3 + (i + 1)], i * S, j * S);
      }
    }
    g.restore();
  }

  function drawDrag(g) {
    const d = dragDir();
    if (!d) { drawPad(g, null); return; }
    drawPad(g, combat.aimPreview(null, d.dx, d.dy));
    const pr = input.press;
    const p = input.pointer;
    const pv = combat.aimPreview(null, d.dx, d.dy);
    const col = pv.why ? '#c9c3d9' : '#3dff7a';
    effects.drawTiles(g, pv.tiles, { color: col, fillA: 0.32, lineA: 1, width: 3 });
    const hero = exploration.hero;
    const hs = heroScreen();
    const sc0 = viewZoom.scaleAt?.(battleFx.toScreenRaw(combat.feetAt(hero).x, combat.feetAt(hero).y)) * (viewZoom.k ?? 1) || 1;
    arrow(g, hs, sc0, d, col);
    for (const u of pv.targets) {
      const fw = combat.feetAt(u);
      const f = battleFx.toScreen(fw.x, fw.y);
      const sc = viewZoom.scaleAt?.(battleFx.toScreenRaw(fw.x, fw.y)) * (viewZoom.k ?? 1) || 1;
      ring(g, f.x, f.y, sc, '#ff2d6f', 4, 0.6);
    }
    // なぞった線と、指先の札
    g.save();
    g.strokeStyle = col;
    g.globalAlpha = 0.6;
    g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(pr.x, pr.y); g.lineTo(p.x, p.y); g.stroke();
    g.setLineDash([]);
    const text = pv.why ? `✕ ${pv.why}` : pv.targets.length ? `⚔ 離すと攻撃（${pv.targets.length} 人）` : '⚔ 離すと空振り';
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const w = g.measureText(text).width + 16;
    g.globalAlpha = 0.92;
    g.fillStyle = 'rgba(20, 10, 30, 0.88)';
    g.beginPath(); g.roundRect(p.x - w / 2, p.y - 36, w, 20, 6); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = col;
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.fillText(text, p.x, p.y - 26);
    g.restore();
  }

  function ring(g, x, y, sc, color, width, glow = 0) {
    const T = B.tile.size;
    g.save();
    g.strokeStyle = color;
    g.lineWidth = width;
    g.globalAlpha = 0.95;
    g.beginPath();
    g.ellipse(x, y - 2, T * 0.42 * sc, T * 0.17 * sc, 0, 0, Math.PI * 2);
    g.stroke();
    if (glow > 0) {
      g.globalAlpha = glow * 0.5;
      g.fillStyle = color;
      g.fill();
    }
    g.restore();
  }

  return {
    active: () => st.active,
    skillId: () => st.skillId,
    fromHold: () => st.fromHold,
    dir: () => st.dir,
    setDir: (d) => { st.dir = d; },
    enter, exit, update, preview, note, dimPass, draw, drawDrag, drawHold, dragDir, dirAtPointer
  };
}
