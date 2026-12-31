// File: src/ui/screen/tiles.js
// 床のマスの印：攻撃のマス・番の札・カーソルのマス・歩く道・相手の印
import { createTilePick } from '../tilePick.js';
import { viewZoom } from '../viewZoom.js';
import { stairsVerb } from '../../data/stages.js';

const PINK_HOVER = '#ff4fa3';

/** 床のマスの印：攻撃のマス・番の札・カーソルのマス・歩く道・相手の印 */
export function createTileMarks({ B, save, combat, exploration, battleFx, clock, input, isTitle, canExplore, getDrawn, scaleOf }) {
  const { tileAtPointer } = createTilePick({ B, exploration, combat, battleFx, viewZoom, getDrawn, scaleOf });   // 画面の点 → マス（ui/tilePick.js）

  // 自分のターン（接敵中）：いま攻撃できるマスを緑で示す（剣は正面と斜め前の 3 マス、拳は正面）
  function drawAttackTiles(g) {
    if (isTitle() || !canExplore() || exploration.phaseBusy() || combat.bound || combat.defeated) return;
    if (!exploration.engaged()) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const tiles = combat.attackTiles(hero.dir.dx, hero.dir.dy);
    const pulse = 0.5 + 0.5 * Math.sin(clock.time * 5);
    const g0 = g;
    g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面のマス：寄り・傾き・遠近（2026-12-02）
    const lifted = [];
    for (const t of tiles) {
      if (!exploration.map.isWalkable(t.tx, t.ty) && !exploration.unitAt(t.tx, t.ty)) continue;
      const u = exploration.unitAt(t.tx, t.ty);
      const foe = u?.kind === 'enemy';
      const s = battleFx.toScreenRaw(t.tx * T, t.ty * T);
      const lift = viewZoom.persp.on ? combat.liftOf({ tx: t.tx, ty: t.ty }) : 0;   // 高い床・段・地下のマス：その高さに（2026-12-03）
      if (lift) lifted.push({ s, foe, lift });
      if (lift) continue;
      g.globalAlpha = foe ? 0.32 + 0.18 * pulse : 0.16;
      g.fillStyle = foe ? '#4dff88' : '#7dffaa';
      g.beginPath();
      g.roundRect(s.x + 4, s.y + 4, T - 8, T - 8, 8);
      g.fill();
      g.globalAlpha = foe ? 0.9 : 0.45;
      g.lineWidth = foe ? 2.5 : 1.5;
      g.strokeStyle = '#3dff7a';
      g.stroke();
    }
    viewZoom.groundEnd(g0, g);
    g = g0;
    if (lifted.length) viewZoom.drawUnder(g0, (g) => {   // 2026-12-23：高い床のマスも、キャラの足の下に
    for (const { s, foe, lift } of lifted) {
      g.save();
      viewZoom.liftedRectPath(g, s.x + 4, s.y + 4, T - 8, T - 8, lift);
      g.globalAlpha = foe ? 0.32 + 0.18 * pulse : 0.16;
      g.fillStyle = foe ? '#4dff88' : '#7dffaa';
      g.fill();
      g.globalAlpha = foe ? 0.9 : 0.45;
      g.lineWidth = foe ? 2.5 : 1.5;
      g.strokeStyle = '#3dff7a';
      g.stroke();
      g.restore();
    }
    });
    // 予想ダメージ・さわり率は、攻撃準備の名札へ移した（2026-12-13。ui/aimMode.js）
  }

  /**
   * マスを塗る（攻撃準備：ui/aimMode.js。2026-12-08）。tiles：[{ tx, ty, a?, w?, color? }]（a：塗りの濃さ・w：縁の太さ）
   *   地面の傾き・遠近・高い床（drawAttackTiles と同じ）
   */
  function drawTiles(g, tiles, { color = '#3dff7a', fillA = 0.2, lineA = 0.8, width = 2, inset = 4 } = {}) {
    if (!tiles.length) return;
    const T = B.tile.size;
    const g0 = g;
    g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);
    const lifted = [];
    const paint = (gg, path, t) => {
      path();
      gg.globalAlpha = t.a ?? fillA;
      gg.fillStyle = t.color ?? color;
      gg.fill();
      gg.globalAlpha = t.la ?? lineA;
      gg.lineWidth = t.w ?? width;
      gg.strokeStyle = t.color ?? color;
      gg.stroke();
    };
    for (const t of tiles) {
      const s = battleFx.toScreenRaw(t.tx * T, t.ty * T);
      const lift = viewZoom.persp.on ? combat.liftOf({ tx: t.tx, ty: t.ty }) : 0;
      if (lift) { lifted.push({ s, lift, t }); continue; }
      paint(g, () => { g.beginPath(); g.roundRect(s.x + inset, s.y + inset, T - inset * 2, T - inset * 2, 8); }, t);
    }
    g.globalAlpha = 1;
    viewZoom.groundEnd(g0, g);
    g = g0;
    for (const { s, lift, t } of lifted) {
      g.save();
      paint(g, () => viewZoom.liftedRectPath(g, s.x + inset, s.y + inset, T - inset * 2, T - inset * 2, lift), t);
      g.restore();
    }
  }

  // 「自分のターン」「連撃！」の表示
  let turnY = 0;   // 出ているあいだは、同じ高さのまま（0：出ていない）
  /** under：上に出ている帯・札の、下の端（無ければ 0）。重なるときは、その下に出す（2026-12-31。特別な階の題と重なって、どちらも読めなかった） */
  function drawTurnBanner(g, under = 0) {
    const sec = exploration.turnBannerSec ?? 0;
    if (sec <= 0 || isTitle()) { turnY = 0; return; }
    turnY ||= under > 124 ? under + 30 : 150;
    const total = B.turn.bannerSec;
    const t = 1 - sec / total;
    const a = Math.min(1, t / 0.15, sec / 0.25);
    const { logicalWidth: lw } = B.render;
    const y = turnY;
    const combo = (exploration.turnLabel ?? '').startsWith('連撃');
    g.save();
    g.globalAlpha = a;
    const grad = g.createLinearGradient(0, y - 26, 0, y + 26);
    grad.addColorStop(0, combo ? 'rgba(90, 60, 0, 0)' : 'rgba(0, 60, 30, 0)');
    grad.addColorStop(0.5, combo ? 'rgba(90, 60, 0, 0.75)' : 'rgba(0, 60, 30, 0.75)');
    grad.addColorStop(1, combo ? 'rgba(90, 60, 0, 0)' : 'rgba(0, 60, 30, 0)');
    g.fillStyle = grad;
    g.fillRect(0, y - 26, lw, 52);
    g.font = `900 ${30 + 6 * Math.max(0, 1 - t * 4)}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(0, 20, 10, 0.9)';
    const text = exploration.turnLabel ?? '自分のターン';
    g.strokeText(text, lw / 2, y);
    g.fillStyle = combo ? '#ffe066' : '#7dffaa';
    g.fillText(text, lw / 2, y);
    g.restore();
  }

  // マウスの下のマスを、ハートの枠で示す（敵なら攻撃、行商ちゃんなら話す、遠くなら歩く）
  function drawPointerTile(g) {
    if (isTitle() || !canExplore()) return;
    if (exploration.phaseBusy() || exploration.turnLockSec > 0) { drawHeldClick(g); return; }
    const p = input.pointer;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    if (p.x <= 0 || p.y <= 0 || p.x >= lw || p.y >= lh) return;
    let tile = tileAtPointer(p.x, p.y);
    const map = exploration.map;
    if (!map.inBounds(tile.tx, tile.ty)) return;
    // 2026-12-25：押したときと同じ決まり（dungeon/clickWalk.js の planWalk）で、行き先と道を見せる。壁・暗がり・段差の上なら、実際に着くマスに枠を出す
    const hero = exploration.hero;
    const pv = exploration.walkPreview(tile.tx, tile.ty, tile);
    const unit = pv.unit;
    const self = pv.kind === 'self';
    const seen = map.explored[tile.ty * map.w + tile.tx] && map.isWalkable(tile.tx, tile.ty);
    if (pv.kind === 'none' && (!seen || tile.wall)) return;
    const d = Math.max(Math.abs(tile.tx - hero.tx), Math.abs(tile.ty - hero.ty));
    if (pv.kind === 'walk') {
      if (!pv.plan.exact) tile = { tx: pv.plan.tx, ty: pv.plan.ty };
      drawWalkPath(g, unit ? pv.plan.path : pv.plan.path.slice(0, -1));
    }
    let label = '';
    let color = '#ffd6ec';
    if (self) label = exploration.onStairs && exploration.exitWord ? exploration.exitWord : exploration.onStairs ? `階段を${stairsVerb(save.currentRun?.stageId)}` : '足踏み';
    else if (unit?.kind === 'enemy') {
      label = combat.gaze.locked && combat.gaze.target === unit ? '目が離せない……' : d === 1 ? `${unit.name}（なぞって攻撃）` : `${unit.name}に近づく`;   // 2026-12-06：だれを選んでいるか、名前で
      color = PINK_HOVER;
      drawGazeRing(g, unit);
      drawTargetMark(g, unit);
    }
    else if (unit?.kind === 'npc') { label = d === 1 ? '話す' : '話しに行く'; color = '#ffd36b'; }
    else if (unit?.prop?.haven) { label = unit.name; color = '#ffd36b'; }   // セーフティルームの置き物（2026-12-30）
    else if (pv.kind === 'none') { label = '行けない'; color = '#b9a7c8'; }
    else if (exploration.travel && exploration.travel.tx === tile.tx && exploration.travel.ty === tile.ty) label = '移動中';
    else if (!exploration.base && pv.kind === 'walk' && pv.plan.path.length - d >= B.explore.walk.detour) label = `遠回り（${pv.plan.path.length} 歩）`;
    const T = B.tile.size;
    const s = battleFx.toScreenRaw(tile.tx * T, tile.ty * T);
    const pulse = 0.55 + 0.25 * Math.sin(clock.time * 6);
    const g0 = g;
    // 2026-12-03：高い床・段・地下のマスは、その高さに（床の重ね描きは高さ 0 なので、台の上を指しても、枠が下の床に出ていた）
    const lift = viewZoom.persp.on ? combat.liftOf({ tx: tile.tx, ty: tile.ty }) : 0;
    g = lift ? g0 : viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面のマス：寄り・傾き・遠近（2026-12-02）
    if (lift) g.save();
    g.lineWidth = 2.5;
    g.strokeStyle = color;
    g.globalAlpha = pulse;
    g.shadowColor = color;
    g.shadowBlur = 10;
    const edge = (gc) => {
      if (lift) viewZoom.liftedRectPath(gc, s.x + 3, s.y + 3, T - 6, T - 6, lift);
      else { gc.beginPath(); gc.roundRect(s.x + 3, s.y + 3, T - 6, T - 6, 10); }
      gc.stroke();
    };
    if (lift) viewZoom.drawUnder(g, (gc) => { gc.save(); Object.assign(gc, { lineWidth: 2.5, strokeStyle: color, globalAlpha: pulse, shadowColor: color, shadowBlur: 10 }); edge(gc); gc.restore(); });   // 2026-12-23：キャラの足の下に
    else edge(g);
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    if (label) {
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
      const lb = `♡ ${label}`;
      const put = (gc, px, py) => {   // 文字はまっすぐ
        gc.font = `bold 12px ${B.ui.fontFamily}`; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.lineJoin = 'round'; gc.lineWidth = 4;
        gc.strokeStyle = 'rgba(40, 0, 25, 0.9)';
        gc.strokeText(lb, px, py);
        gc.fillStyle = color;
        gc.fillText(lb, px, py);
      };
      if (lift) { const q = viewZoom.liftedAt(s.x + T / 2, s.y + T - 10, lift); put(g, q.x, q.y); }
      else viewZoom.textAt(g, s.x + T / 2, s.y + T - 10, put);
    }
    if (lift) g.restore();
    else viewZoom.groundEnd(g0, g);
  }

  /** 歩く道の下見（2026-12-25）：通るマスのまん中に、小さな点。床のものなので、キャラの足の下に。手前の壁に隠れるマスには出さない */
  function drawWalkPath(g, path) {
    if (!path.length || !viewZoom.persp.on) return;
    const T = B.tile.size;
    viewZoom.drawUnder(g, (f) => {
      f.save();
      f.fillStyle = '#ffd6ec';
      for (const t of path) {
        if (viewZoom.hiddenAt?.(t.x, t.y)) continue;
        if (exploration.baseRoom === 'gallery' && exploration.base && [1, 2].some((n) => exploration.unitAt(t.x, t.y + n)?.kind === 'statue')) continue;   // 立ち姿のうしろの通路：体や顔の上に、点が浮いていた（2026-12-31）
        const s = battleFx.toScreenRaw(t.x * T, t.y * T);
        const q = viewZoom.liftedAt(s.x + T / 2, s.y + T / 2, combat.liftOf({ tx: t.x, ty: t.y }));
        const k = viewZoom.scaleAt({ x: s.x + T / 2, y: s.y + T / 2 }) * viewZoom.k;
        f.globalAlpha = 0.6;
        f.beginPath();
        f.ellipse(q.x, q.y, 5 * k, 3 * k, 0, 0, Math.PI * 2);
        f.fill();
      }
      f.restore();
    });
  }

  /** 相手の番・演出のあいだに押したマス（2026-12-25）：自分の番まで取っておいている、と分かるように、枠を出す */
  function drawHeldClick(g) {
    const hp = exploration.heldPointer;
    const now = globalThis.performance?.now?.() ?? Date.now();
    if (hp?.ev.action !== 'clickTile' || now - hp.at > (B.explore.pointerHoldSec ?? 1.2) * 1000 || !exploration.map.inBounds(hp.ev.tx, hp.ev.ty)) return;
    drawTiles(g, [{ tx: hp.ev.tx, ty: hp.ev.ty }], { color: '#ffd6ec', fillA: 0.08, lineA: 0.6, width: 2, inset: 5 });
  }

  /**
   * 選んでいる子の印（2026-12-06）：足もとの楕円・頭の上の下向きの矢じりと名前。手前に人や置き物がいても、だれを選んでいるか分かるように
   *   絵の上に描く（足もとの楕円も、ほかの子の絵の上に出る）
   */
  function drawTargetMark(g, unit) {
    const th = combat.theme(unit);
    const fw = combat.feetAt(unit);
    const f = battleFx.toScreen(fw.x, fw.y);
    const sc = viewZoom.scaleAt(battleFx.toScreenRaw(fw.x, fw.y)) * viewZoom.k;
    const h = battleFx.toScreen(combat.body(unit).x, combat.head(unit).y - 46);
    const beat = 0.5 + 0.5 * Math.sin(clock.time * 6);
    const T = B.tile.size;
    g.save();
    // 足もとの楕円
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30, 0, 20, 0.6)';
    g.beginPath(); g.ellipse(f.x, f.y - 2 * sc, T * 0.42 * sc + 2, T * 0.15 * sc + 2, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = th.main;
    g.shadowColor = th.main;
    g.shadowBlur = 8 + 6 * beat;
    g.setLineDash([8, 5]);
    g.lineDashOffset = -clock.time * 20;
    g.beginPath(); g.ellipse(f.x, f.y - 2 * sc, T * 0.42 * sc, T * 0.15 * sc, 0, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    // 頭の上の矢じり（上下にゆれる）
    const ay = h.y - 4 * beat;
    g.fillStyle = th.main;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(h.x - 9, ay - 10); g.lineTo(h.x + 9, ay - 10); g.lineTo(h.x, ay + 2); g.closePath();
    g.stroke(); g.fill();
    // 名前
    g.shadowBlur = 0;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.strokeText(unit.name, h.x, ay - 13);
    g.fillStyle = '#ffe3f2';
    g.fillText(unit.name, h.x, ay - 13);
    g.restore();
  }

  // 見つめている敵の頭上に、溜まっていく輪（満ちると「目が離せない」）
  function drawGazeRing(g, unit) {
    const gz = combat.gaze;
    if (gz.target !== unit || gz.sec <= 0) return;
    const th = combat.theme(unit);
    const h = battleFx.toScreen(combat.body(unit).x, combat.head(unit).y - 30);
    const k = Math.min(1, gz.sec / B.gaze.startSec);
    const beat = 0.5 + 0.5 * Math.sin(clock.time * (6 + 6 * gz.intensity()));
    g.save();
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    g.beginPath();
    g.arc(h.x, h.y, 11, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = th.main;
    g.shadowColor = th.main;
    g.shadowBlur = 8 + 8 * beat;
    g.beginPath();
    g.arc(h.x, h.y, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    g.stroke();
    g.font = `bold ${gz.locked ? 14 + 3 * beat : 12}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = gz.locked ? th.main : '#ffd6ec';
    g.fillText('♥', h.x, h.y + 1);
    g.restore();
  }

  return { tileAtPointer, drawAttackTiles, drawTiles, drawTurnBanner, drawPointerTile };
}
