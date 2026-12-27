// File: src/ui/aimMode.js
// 攻撃準備（2026-12-08）：左クリックの長押し、またはスキルを押したときに入る。
//   ・時間を止め（clock の 'aim'）、演出・吹き出し・投げキッス・キスマーク・名札などは薄く重ねる（dimPass）
//   ・マウスの向き（8 方向）に、当たるマス・当たる子・行き先を、はっきり塗る。ふつうの攻撃なら、ほかの向きで届くマスも薄く
//   ・見えている子みんなの足もとに輪と、重ならない名札（だれがどこにいるか。高台の上・下で触れ合えない子は ▲▼）
//   ・段差（2026-12-13）：主人公より高い床・低い床・階段を塗り分ける。上の帯（説明）は出さない
//   ・長押しで入った：離すと、その向きへ攻撃（主人公の上で離すと、取り消し）
//   ・スキルで入った：クリック（またはフリック・同じキー）で発動。右クリック・Esc で取り消し
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { createAimMarks } from './aim/marks.js';
import { createAimDrag } from './aim/drag.js';
import { dir8, DIRS8 } from './aim/dir8.js';
import { nowSec } from '../core/util.js';

export function createAimMode({ B, exploration, combat, battleFx, viewZoom, effects, clock, input }) {
  const { drawLevels, ring, arrow, levelNote } = createAimMarks({ B, exploration, effects });   // ねらいの印：輪・矢印・高さの札・チップの説明
  const st = { active: false, skillId: null, fromHold: false, dir: null, msg: null, msgUntil: 0 };
  let cv = null;
  let g2 = null;
  const A = () => B.aim ?? {};
  const { drawDrag, drawHold, dragDir } = createAimDrag({ B, input, exploration, combat, battleFx, viewZoom, effects, A, st, ring, arrow, heroScreen });   // 長押しと、引っぱってねらう板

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
    const t = clock.realTime ?? nowSec();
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

  /** 攻撃準備の名札の 2 行目（2026-12-13：ふだんの画面から移した）：予想ダメージ（ふつうの攻撃）・あと何発（2026-12-15：さわり率は出さない） */
  function chipInfo(u) {
    const parts = [];
    const pv = st.skillId ? null : combat.damagePreview?.(u);
    if (pv) parts.push(`⚔ ${pv.min}〜${pv.max}${pv.kill ? ' 撃破' : ''}`);
    const hits = combat.hitsToKill?.(u);
    if (hits > 0 && !pv?.kill) parts.push(`あと${hits}発`);
    return parts.join('・');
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
