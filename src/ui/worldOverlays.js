// File: src/ui/worldOverlays.js
// マップの上に描くもの（2026-11-27 に main.js から切り出した）：夜・夢の色、客引きの印、床のトラップ・落ちている物（宝箱など）、
//   特別なマス、予告のマス、主人公の頭の上の札、夕暮れ・暗闇・夢の霧、仕掛けの罠、二人の絆（こすり合わせ）
//   どれもワールド座標で、battleFx のカメラに合わせて描く
import { FLOOR_TRAPS } from '../data/floorTraps.js';
import { HERO_BADGES } from '../data/stage1Rework.js';

export function createWorldOverlays({ B, save, combat, exploration, battleFx, clock, isTitle }) {
  function drawNightTint(g) {
    drawDreamTint(g);
    const n = exploration.night;
    if (!n) return;
    const k = n.fallen ? 1 : Math.min(1, n.turns / Math.max(1, n.at));
    const w = B.render.logicalWidth;
    const h = B.render.logicalHeight;
    g.save();
    g.globalAlpha = 0.08 + 0.17 * k;
    g.fillStyle = '#1a0630';
    g.fillRect(0, 0, w, h);
    if (n.fallen) {
      const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      grad.addColorStop(0, 'rgba(255, 95, 210, 0)');
      grad.addColorStop(1, 'rgba(255, 95, 210, 0.22)');
      g.globalAlpha = 0.8 + 0.2 * Math.sin(clock.time * 1.5);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
  }

  // 夢魔の寝室：夢が深い（経験値が濃い）ほど、画面がとろけて、縁から桃色がにじむ
  function drawDreamTint(g) {
    if (!exploration.dream) return;
    const k = exploration.dreamDepth();
    const w = B.render.logicalWidth;
    const h = B.render.logicalHeight;
    const t = clock.time;
    g.save();
    g.globalAlpha = 0.1 + 0.25 * k;
    g.fillStyle = '#2a0838';
    g.fillRect(0, 0, w, h);
    const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.45 - 0.2 * k), w / 2, h / 2, Math.max(w, h) * 0.7);
    grad.addColorStop(0, 'rgba(255, 140, 230, 0)');
    grad.addColorStop(1, `rgba(255, 140, 230, ${(0.15 + 0.35 * k).toFixed(3)})`);
    g.globalAlpha = 0.85 + 0.15 * Math.sin(t * (1 + k * 2));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // とろけるしずく（深いほど多い）
    const n = Math.round(4 + 14 * k);
    for (let i = 0; i < n; i++) {
      const p = (t * (0.08 + 0.02 * (i % 4)) + i * 0.37) % 1;
      const x = ((i * 157) % w);
      g.globalAlpha = (0.15 + 0.25 * k) * (1 - p);
      g.fillStyle = i % 2 ? '#ff9de0' : '#c99bff';
      g.beginPath();
      g.ellipse(x, p * h * 0.35, 3 + k * 3, 8 + p * 20, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // 見えている床のトラップ（罠見の水晶で見えたもの）：床に光る円と 1 文字（良い効果は水色の縁、悪い効果はピンクの縁）
  function drawFloorTraps(g) {
    const list = (exploration.floorTraps ?? []).filter((t) => t.revealed);
    if (!list.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const k of list) {
      if (!exploration.map.isVisible(k.x, k.y)) continue;
      const def = FLOOR_TRAPS[k.id];
      if (!def) continue;
      const p = battleFx.toScreen(k.x * T + T / 2, k.y * T + T / 2);
      const edge = def.good ? '#9fe3ff' : '#ff4fa3';
      g.globalAlpha = 0.28 + 0.1 * Math.sin(t * 3 + k.x);
      g.fillStyle = def.color;
      g.beginPath();
      g.ellipse(p.x, p.y + 8, T * 0.38, T * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.9;
      g.strokeStyle = edge;
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.stroke();
      g.setLineDash([]);
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.fillStyle = edge;
      g.shadowColor = edge;
      g.shadowBlur = 8;
      g.fillText(def.icon, p.x, p.y + 6);
      g.shadowBlur = 0;
    }
    g.restore();
  }

  // 床に落ちている物：お金（金色の粒）と装備（ふわふわ浮かぶ札）
  const RELIC_COLOR = '#d9a6ff';
  function drawPickups(g) {
    const list = exploration.pickups ?? [];
    if (!list.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    for (const pk of list) {
      if (!exploration.map.isVisible(pk.x, pk.y)) continue;
      const p = battleFx.toScreen(pk.x * T + T / 2, pk.y * T + T - 14);
      const bob = Math.sin(t * 3 + pk.x * 1.7) * 3;
      if (pk.kind === 'gold') {
        g.save();
        g.shadowColor = '#ffd36b';
        g.shadowBlur = 10;
        for (let i = 0; i < 3; i++) {
          g.fillStyle = i === 1 ? '#fff0a8' : '#ffc94a';
          g.beginPath();
          g.ellipse(p.x - 8 + i * 8, p.y - 4 - (i === 1 ? 5 : 0) + bob * 0.3, 6, 4, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        continue;
      }
      const rare = pk.kind === 'weapon';
      const chest = pk.kind === 'chest';
      const arm = pk.kind === 'weaponItem';
      const mine = pk.kind === 'myWeapon';   // 奪われた武器（2026-12-01）
      const treat = pk.kind === 'treat';   // トレーナーのごほうび（2026-12-01）
      const color = treat ? '#ffb020' : mine ? '#ff5fa8' : chest ? (pk.item?.tier === 'gold' ? '#7ff0ff' : RELIC_COLOR) : rare || arm ? '#ffd36b' : '#9fe3ff';
      const glyph = treat ? '♡' : mine ? '剣' : chest ? '宝' : rare ? '砥' : arm ? '武' : '防';
      const y = p.y - 22 + bob;
      g.save();
      g.globalAlpha = 0.35;
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(p.x, p.y, 16, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.shadowColor = color;
      g.shadowBlur = 12 + 6 * Math.sin(t * 4);
      g.fillStyle = 'rgba(30, 14, 36, 0.92)';
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(p.x - 13, y - 13, 26, 26, 7);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = color;
      g.fillText(glyph, p.x, y + 1);
      if (rare && pk.item.plus) {
        g.font = `bold 10px ${B.ui.fontFamily}`;
        g.fillStyle = '#ffffff';
        g.fillText(`+${pk.item.plus}`, p.x + 13, y - 12);
      }
      g.restore();
    }
    g.restore();
  }

  /**
   * 捧げの泉（2026-12-01。battle/combatFountain.js）：桃色の水をたたえた、ハートの縁の石の泉。
   *   水面はゆっくり揺れ、捧げものが増えるほど、水が濃く光り、ハートの泡が多く立ちのぼる。点滅はさせない
   */
  function drawFountain(g) {
    const f = exploration.fountain;
    if (!f || !exploration.map.explored[f.y * exploration.map.w + f.x]) return;
    const T = B.tile.size;
    const t = clock.time;
    const p = battleFx.toScreen(f.x * T + T / 2, f.y * T + T / 2 + 6);
    const vis = exploration.map.isVisible(f.x, f.y);
    const k = Math.min(1, (f.offered ?? 0) / 40);   // 捧げものの多さ（0〜1）
    g.save();
    g.globalAlpha = vis ? 1 : 0.45;
    // 足もとの光（捧げものが多いほど、広く）
    const glow = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, 46 + 20 * k);
    glow.addColorStop(0, `rgba(255, 120, 190, ${0.35 + 0.25 * k})`);
    glow.addColorStop(1, 'rgba(255, 120, 190, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.ellipse(p.x, p.y, 46 + 20 * k, 26 + 10 * k, 0, 0, Math.PI * 2);
    g.fill();
    // 石の縁
    g.fillStyle = '#5a3550';
    g.strokeStyle = '#ffc6e2';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(p.x, p.y, 30, 15, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // 水面：桃色の水が、ゆっくり揺れる
    const water = g.createRadialGradient(p.x - 6, p.y - 3, 2, p.x, p.y, 26);
    water.addColorStop(0, `rgba(255, 220, 238, ${0.9})`);
    water.addColorStop(0.6, `rgba(255, ${Math.round(130 - 40 * k)}, ${Math.round(196 - 20 * k)}, 0.92)`);
    water.addColorStop(1, 'rgba(180, 40, 120, 0.95)');
    g.fillStyle = water;
    g.beginPath();
    g.ellipse(p.x, p.y, 25, 11.5, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.35 + i * 0.5) % 1;
      g.globalAlpha = (vis ? 1 : 0.45) * (1 - u) * 0.8;
      g.beginPath();
      g.ellipse(p.x, p.y, 6 + 18 * u, 3 + 8 * u, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = vis ? 1 : 0.45;
    // 真ん中の、ハートの像（水を注ぐ）
    const by = p.y - 22 + Math.sin(t * 1.6) * 1.5;
    g.fillStyle = '#ffd6ec';
    g.shadowColor = '#ff7ab8';
    g.shadowBlur = 10 + 8 * k;
    g.font = `bold 20px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', p.x, by);
    g.shadowBlur = 0;
    // 立ちのぼるハートの泡（捧げものが多いほど、たくさん）
    const n = 3 + Math.round(5 * k);
    for (let i = 0; i < n; i++) {
      const u = (t * 0.3 + i / n) % 1;
      g.globalAlpha = (vis ? 0.8 : 0.3) * Math.sin(Math.PI * u);
      g.fillStyle = i % 2 ? '#ffffff' : '#ff9fd0';
      g.font = `bold ${9 + (i % 3) * 2}px ${B.ui.fontFamily}`;
      g.fillText('♥', p.x + Math.sin(i * 2.3 + t) * 16, p.y - 8 - 46 * u);
    }
    // 名札（見えているあいだ）
    if (vis) {
      g.globalAlpha = 0.9;
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(60, 0, 40, 0.8)';
      g.strokeText('捧げの泉', p.x, p.y + 24);
      g.fillStyle = '#ffd6ec';
      g.fillText('捧げの泉', p.x, p.y + 24);
    }
    g.restore();
  }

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
      const cracks = (B.trapHarvest?.statue?.hp ?? 3) - u.prop.hp;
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

  function drawSpecialTiles(g) {
    drawFountain(g);
    drawKissStatues(g);
    drawTrapCage(g);
    const tiles = exploration.specialTiles ?? [];
    if (!tiles.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    for (const tile of tiles) {
      if (!exploration.map.explored[tile.y * exploration.map.w + tile.x]) continue;
      const p = battleFx.toScreen(tile.x * T + T / 2, tile.y * T + T - 10);
      if (tile.kind === 'fakeExit') continue;   // 偽の出口は、本物と同じ見た目（dungeonView が描く）
      if (tile.kind === 'wake') {
        // 目覚めのしるし：鈴のような光
        const vis = exploration.map.isVisible(tile.x, tile.y);
        const bob = Math.sin(t * 3 + tile.x) * 4;
        g.save();
        g.globalAlpha = vis ? 1 : 0.4;
        g.shadowColor = '#fff6c8';
        g.shadowBlur = 16 + 6 * Math.sin(t * 4);
        const glow = g.createRadialGradient(p.x, p.y - 26 + bob, 2, p.x, p.y - 26 + bob, 26);
        glow.addColorStop(0, 'rgba(255, 246, 200, 0.85)');
        glow.addColorStop(1, 'rgba(255, 246, 200, 0)');
        g.fillStyle = glow;
        g.beginPath();
        g.arc(p.x, p.y - 26 + bob, 26, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff6c8';
        g.font = `bold 34px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('✧', p.x, p.y - 26 + bob);
        g.restore();
        continue;
      }
      if (tile.kind === 'soulScent') {
        // 魂の残り香：その子の色の、ゆらめく甘い霧とハート（期限が近いほど薄く）
        const vis = exploration.map.isVisible(tile.x, tile.y);
        const left = Math.max(0, Math.min(1, ((tile.untilTurn ?? 0) - exploration.turnCount) / (B.elite.traits.soulScent.turns || 1)));
        const bob = Math.sin(t * 2.5 + tile.x + tile.y) * 3;
        g.save();
        g.globalAlpha = (vis ? 0.75 : 0.3) * (0.35 + 0.65 * left);
        const glow = g.createRadialGradient(p.x, p.y - 10, 2, p.x, p.y - 10, 26);
        glow.addColorStop(0, tile.color ?? '#ff7ac0');
        glow.addColorStop(1, 'rgba(255, 122, 192, 0)');
        g.fillStyle = glow;
        g.beginPath();
        g.ellipse(p.x, p.y - 8, 26, 14, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = tile.color ?? '#ff7ac0';
        g.font = `bold 16px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♡', p.x, p.y - 22 + bob);
        g.restore();
        continue;
      }
      if (tile.kind === 'altar') {
        // 祭壇：白い光の柱と、浮かぶ眼のしるし
        const vis = exploration.map.isVisible(tile.x, tile.y);
        const bob = Math.sin(t * 2 + tile.x) * 3;
        g.save();
        g.globalAlpha = vis ? 1 : 0.4;
        g.fillStyle = 'rgba(60, 40, 70, 0.95)';
        g.strokeStyle = '#fff6c8';
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(p.x - 16, p.y - 18, 32, 18, 4);
        g.fill();
        g.stroke();
        const glow = g.createLinearGradient(p.x, p.y - 80, p.x, p.y - 18);
        glow.addColorStop(0, 'rgba(255, 246, 200, 0)');
        glow.addColorStop(1, `rgba(255, 246, 200, ${0.35 + 0.15 * Math.sin(t * 3)})`);
        g.fillStyle = glow;
        g.fillRect(p.x - 12, p.y - 80, 24, 62);
        g.shadowColor = '#fff6c8';
        g.shadowBlur = 14;
        g.fillStyle = '#fff6c8';
        g.font = `bold 22px ${B.ui.fontFamily}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('◉', p.x, p.y - 40 + bob);
        g.restore();
        continue;
      }
      const pulse = 0.55 + 0.45 * Math.sin(t * 4 + tile.x);
      const color = tile.kind === 'roulette' ? '#ffd36b' : '#ffcf4f';
      g.save();
      g.translate(p.x, p.y);
      g.scale(1, 0.42);
      g.globalAlpha = exploration.map.isVisible(tile.x, tile.y) ? 0.5 + 0.35 * pulse : 0.3;
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.shadowColor = color;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(0, 0, 24, 0, Math.PI * 2);
      g.stroke();
      if (tile.kind === 'roulette') {
        g.rotate(t * 2);
        for (let i = 0; i < 8; i++) {
          g.fillStyle = i % 2 ? '#ff4fa3' : '#ffd36b';
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, 18, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
          g.closePath();
          g.globalAlpha *= 0.9;
          g.fill();
        }
      } else {
        g.setLineDash([6, 4]);
        g.lineDashOffset = -t * 20;
        g.beginPath();
        g.arc(0, 0, 30, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = color;
        g.font = 'bold 22px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♥', 0, 0);
      }
      g.restore();
    }
    g.restore();
  }

  // 予告のマス（2026-11-23。combat.warnTile）：床に光る印と、ひとこと
  function drawWarnTiles(g) {
    if (isTitle() || !exploration.map || exploration.base) return;
    const list = combat.activeWarnTiles?.() ?? [];
    if (!list.length) return;
    const T = B.tile.size;
    const pulse = 0.5 + 0.5 * Math.sin(clock.time * 7);
    g.save();
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const t of list) {
      const s = battleFx.toScreen(t.x * T, t.y * T);
      g.globalAlpha = 0.25 + 0.3 * pulse;
      g.fillStyle = t.color;
      g.beginPath();
      g.roundRect?.(s.x + 3, s.y + 3, T - 6, T - 6, 8);
      g.fill();
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.strokeStyle = t.color;
      g.lineWidth = 3;
      g.stroke();
      if (t.label) {
        g.globalAlpha = 1;
        g.fillStyle = '#ffffff';
        g.fillText(t.label, s.x + T / 2, s.y + T / 2);
      }
    }
    g.restore();
  }

  // 主人公の頭の上の札（2026-11-23。data/stage1Rework.js の HERO_BADGES）：女の子の内部値（唇の印・カモ度・審判まで など）
  function drawHeroBadges(g) {
    if (isTitle() || !exploration.map || exploration.base) return;
    const run = save.currentRun;
    const meters = run.girlMeters ?? {};
    const here = new Set(exploration.units.filter((u) => u.kind === 'enemy' && u.hp > 0).map((u) => u.speciesId));
    const list = HERO_BADGES.filter((b) => here.has(b.species) && (b.show ? b.show(run) : (meters[b.key] ?? 0) > 0));
    // 果てる宣言（メイドさん など）：あと何回か・抗った回数を、いちばん上に
    const d = combat.declare;
    if (d) list.unshift({ label: '宣言', color: d.color ?? '#9fe3ff', count: true, declare: d, max: () => d.max });
    const sealLeft = combat.heroSealed?.() ?? 0;   // お尻の封印
    if (sealLeft) list.unshift({ label: '封印', color: run.heroSeal.color ?? '#7755ff', seal: { left: sealLeft, items: run.heroSeal.items }, max: () => sealLeft });
    if (!list.length) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const top = battleFx.toScreen(combat.body(hero).x, hero.ty * T - T * 0.55);
    g.save();
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    list.slice(0, 4).forEach((b, i) => {
      const v = b.declare ? b.declare.left : b.seal ? b.seal.left : meters[b.key] ?? 0;
      const max = b.max(B);
      const full = b.seal ? true : b.declare ? v <= 1 : b.countdown ? v <= 1 : v >= max;
      const text = b.seal ? `🔒 封印：${b.seal.items ? 'スキル・アイテム' : 'スキル'}（あと ${v}）` : b.declare ? `宣言：あと ${v} 回（抗い ${b.declare.resist}/${b.declare.need}）` : b.count ? `${b.label} ${Math.floor(v)}${b.countdown ? '' : `/${max}`}` : full && b.full ? b.full : `${b.label} ${Math.round(v)}`;
      const w = Math.max(70, g.measureText(text).width + 18);
      const x = top.x - w / 2;
      const y = top.y - 22 * (i + 1);
      const pulse = full ? 0.6 + 0.4 * Math.sin(clock.time * 6) : 1;
      g.globalAlpha = 0.9;
      g.fillStyle = 'rgba(24, 8, 30, 0.82)';
      g.beginPath();
      g.roundRect?.(x, y - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = b.color;
      g.lineWidth = full ? 2.5 : 1.5;
      g.globalAlpha = pulse;
      g.stroke();
      // 満ちぐあい（数えるものは、残りの少なさ）
      const k = b.countdown || b.declare ? 1 - v / max : Math.min(1, v / max);
      g.globalAlpha = 0.35;
      g.fillStyle = b.color;
      g.fillRect(x + 3, y + 5, (w - 6) * k, 2);
      g.globalAlpha = 1;
      g.fillStyle = full ? b.color : '#ffe9f4';
      g.fillText(text, top.x, y);
    });
    g.restore();
  }

  // 夕暮れの野ばら：日が傾くほど、橙から紫に染まり、主人公のまわりだけが明るい
  function drawDusk(g) {
    const map = exploration.map;
    if (isTitle() || map?.duskR == null || map.theme?.id !== 'duskRoses') return;
    const k = map.duskK ?? 0;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, hero.ty * T + T / 2);
    const W = B.render.logicalWidth;
    const H = B.render.logicalHeight;
    g.save();
    // 空の色：橙 → 茜 → 紫
    const tint = k < 0.5 ? `rgba(255, ${Math.round(150 - 80 * k * 2)}, 70, ${0.08 + 0.12 * k * 2})` : `rgba(${Math.round(255 - 140 * (k - 0.5) * 2)}, 70, ${Math.round(70 + 110 * (k - 0.5) * 2)}, ${0.2 + 0.1 * (k - 0.5) * 2})`;
    g.fillStyle = tint;
    g.fillRect(0, 0, W, H);
    if (k > 0.2) {
      const r = map.duskR * T;
      const grad = g.createRadialGradient(c.x, c.y, r * 0.6, c.x, c.y, r * 1.6);
      grad.addColorStop(0, 'rgba(20, 4, 30, 0)');
      grad.addColorStop(1, `rgba(20, 4, 30, ${(0.85 * (k - 0.2)) / 0.8})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
    }
    g.restore();
  }

  // 暗闇の階：主人公のまわりだけ見える
  function drawDarkness(g) {
    if (isTitle() || exploration.map?.theme?.id !== 'darkness') return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, hero.ty * T + T / 2);
    const r = B.floorThemes.themes.darkness.fovRadius * T;
    const grad = g.createRadialGradient(c.x, c.y, r * 0.55, c.x, c.y, r * 1.5);
    grad.addColorStop(0, 'rgba(8, 0, 14, 0)');
    grad.addColorStop(1, 'rgba(8, 0, 14, 0.92)');
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    g.restore();
  }

  // 視界を奪う（夢の霧）：主人公のまわりだけが見え、外側は桃色の霧に沈む（ふわふわ揺れる）
  function drawDreamFog(g) {
    const dazzled = false;   // 目がくらむ（白い霧）は外した。夢の霧だけ
    if (isTitle() || (!combat.conditions.has('dreamFog') && !dazzled)) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const c = battleFx.toScreen(combat.body(hero).x, hero.ty * T + T / 2);
    const t = clock.time;
    const r = T * (B.skillTypes.fog.radius + 0.25 * Math.sin(t * 1.3));
    const grad = g.createRadialGradient(c.x, c.y, r * 0.5, c.x, c.y, r * 1.6);
    grad.addColorStop(0, dazzled ? 'rgba(255, 250, 235, 0)' : 'rgba(255, 170, 220, 0)');
    grad.addColorStop(0.6, dazzled ? 'rgba(255, 245, 220, 0.6)' : 'rgba(255, 140, 205, 0.55)');
    grad.addColorStop(1, dazzled ? 'rgba(255, 236, 200, 0.94)' : 'rgba(120, 40, 110, 0.93)');
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    // 漂うハートの泡
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + t * 0.15;
      const rr = r * (1.25 + 0.25 * Math.sin(t * 0.7 + i));
      g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + i);
      g.fillStyle = i % 2 ? '#ffd6ec' : '#ff9fd0';
      g.beginPath();
      g.arc(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * 0.7, 3 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawTraps(g) {
    const traps = exploration.traps ?? [];
    if (!traps.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    for (const trap of traps) {
      if (!exploration.map.isVisible(trap.x, trap.y)) continue;
      const p = battleFx.toScreen(trap.x * T + T / 2, trap.y * T + T - 10);
      const pulse = 0.55 + 0.45 * Math.sin(t * 4 + trap.x);
      g.save();
      g.translate(p.x, p.y);
      g.scale(1, 0.42);
      g.globalAlpha = 0.35 + 0.35 * pulse;
      g.strokeStyle = trap.color;
      g.lineWidth = 3;
      g.shadowColor = trap.color;
      g.shadowBlur = 10;
      g.beginPath();
      g.arc(0, 0, 22, 0, Math.PI * 2);
      g.stroke();
      g.rotate(t * 1.5);
      g.beginPath();
      g.moveTo(0, 9);
      g.bezierCurveTo(-14, 0, -10, -11, 0, -4);
      g.bezierCurveTo(10, -11, 14, 0, 0, 9);
      g.stroke();
      g.restore();
    }
    g.restore();
  }

  // 敵どうしの絆：二人の間に、ハートのゲージと残り秒数。完遂した二人は、ハートの糸でつながって見える
  /**
   * 耳拘束（2026-11-28。battle/combatEarLock.js）：吸い付いている子に、ひと目で分かる演出。
   *   足もとの脈打つ輪・体を包む光・唇から主人公の耳へ流れるハートの鎖・頭の上の札（どちらの耳か・振りほどきの進み）。
   *   主人公の耳の側には、脈打つハート。我慢が尽きていれば、主人公の頭の上に「耳キスで果てるまで あと N 秒」
   */
  function drawEarLocks(g) {
    const locks = combat.earLocks?.() ?? [];
    if (!locks.length || isTitle()) return;
    const t = clock.time;
    const hero = exploration.hero;
    const hh = combat.head(hero);
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const lock of locks) {
      const e = exploration.units.find((u) => u.id === lock.id);
      if (!e) continue;
      const C = combat.earCfgOf(e) ?? B.earLock;
      const col = combat.theme(e).main;
      const b = battleFx.toScreen(combat.body(e).x, combat.body(e).y);
      const h = battleFx.toScreen(combat.head(e).x, combat.head(e).y);
      const sx = lock.side === 'R' ? 1 : -1;
      const ear = battleFx.toScreen(hh.x + (Math.sign(e.tx - hero.tx) || sx) * 14, hh.y + 18);
      const pulse = 0.5 + 0.5 * Math.sin(t * 6 + lock.id);
      // 足もとの輪と、体を包む光
      g.globalAlpha = 0.55 + 0.35 * pulse;
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(b.x, b.y + 40, 26 + 6 * pulse, 9 + 2 * pulse, 0, 0, Math.PI * 2);
      g.stroke();
      const glow = g.createRadialGradient(b.x, b.y, 6, b.x, b.y, 46);
      glow.addColorStop(0, `${col}55`);
      glow.addColorStop(1, `${col}00`);
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.fillStyle = glow;
      g.fillRect(b.x - 50, b.y - 50, 100, 100);
      // 唇から耳へ流れるハートの鎖
      const from = { x: h.x, y: h.y + 26 };
      const n = 6;
      for (let i = 0; i < n; i++) {
        const u = ((t * 1.2 + i / n) % 1);
        const x = from.x + (ear.x - from.x) * u;
        const y = from.y + (ear.y - from.y) * u - Math.sin(u * Math.PI) * 8;
        g.globalAlpha = 0.85 * Math.sin(u * Math.PI);
        g.fillStyle = i % 2 ? '#ffd6ec' : col;
        g.font = `bold ${10 + Math.round(4 * Math.sin(u * Math.PI))}px sans-serif`;
        g.fillText('♥', x, y);
      }
      // 主人公の耳の側の、脈打つハート
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.fillStyle = col;
      g.font = `bold ${14 + Math.round(4 * pulse)}px sans-serif`;
      g.fillText('♥', ear.x, ear.y);
      // 札：どちらの耳か・振りほどきの進み（彼女の方を向く）。頭の上は名前と台詞で混むので、主人公と反対の横に
      const label = `♡${lock.side === 'R' ? '右耳' : '左耳'}に吸い付き中`;
      const pips = '●'.repeat(lock.shake) + '○'.repeat(Math.max(0, C.shake - lock.shake));
      g.globalAlpha = 0.95;
      g.font = `bold 12px ${B.ui.fontFamily}`;
      const w = Math.max(g.measureText(label).width, 150) + 16;
      const away = Math.sign(e.tx - hero.tx) || sx;
      const SW = B.render.logicalWidth;
      let lx = b.x + away * (w / 2 + 30);
      if (lx - w / 2 < 8 || lx + w / 2 > SW - 8) lx = b.x - away * (w / 2 + 30);   // 画面からはみ出す側なら、反対の横へ
      lx = Math.max(w / 2 + 8, Math.min(SW - w / 2 - 8, lx));
      const ly = b.y - 6;
      g.fillStyle = 'rgba(30, 6, 30, 0.85)';
      g.beginPath();
      g.roundRect(lx - w / 2, ly - 17, w, 34, 8);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = '#ffd6ec';
      g.fillText(label, lx, ly - 8);
      g.fillStyle = '#9fe3ff';
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.fillText(`振りほどく ${pips}（こちらを向く）`, lx, ly + 8);
    }
    // 我慢が尽きている：耳キスで果てるまでの残り（主人公の番に何もしないと減る）
    const left = combat.earClimaxLeft?.();
    if (left != null) {
      const hb = combat.body(hero);
      const p = battleFx.toScreen(hb.x, hb.y + 66);   // 足もとの下（頭の上は、札や台詞で混むので）
      const urgent = left <= 5;
      g.globalAlpha = urgent ? 0.7 + 0.3 * Math.sin(t * 10) : 0.95;
      g.font = `bold ${urgent ? 16 : 14}px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
      const text = `耳キスで果てるまで あと ${Math.ceil(left)} 秒（動けば数え直し）`;
      g.strokeText(text, p.x, p.y);
      g.fillStyle = urgent ? '#ff4fd2' : '#ffb3e6';
      g.fillText(text, p.x, p.y);
    }
    g.restore();
  }

  function drawPairBonds(g) {
    const bonds = combat.bonds;
    const t = clock.time;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const pair of bonds.active) {
      if (!exploration.map.isVisible(pair.a.tx, pair.a.ty) && !exploration.map.isVisible(pair.b.tx, pair.b.ty)) continue;
      const mid = bonds.mid(pair);
      const p = battleFx.toScreen(mid.x, mid.y - 112);
      const k = bonds.progress(pair);
      const ta = combat.theme(pair.a);
      const tb = combat.theme(pair.b);
      const beat = 1 + 0.08 * Math.pow(Math.max(0, Math.sin(t * (4 + 4 * k))), 4);
      const r = 17 * beat;
      // ハートの外枠と、下から満ちていく中身
      const heart = () => {
        g.beginPath();
        g.moveTo(0, r * 0.9);
        g.bezierCurveTo(-r * 0.2, r * 0.7, -r * 1.1, r * 0.1, -r * 1.05, -r * 0.35);
        g.bezierCurveTo(-r * 1.0, -r * 1.0, -r * 0.2, -r * 1.05, 0, -r * 0.45);
        g.bezierCurveTo(r * 0.2, -r * 1.05, r * 1.0, -r * 1.0, r * 1.05, -r * 0.35);
        g.bezierCurveTo(r * 1.1, r * 0.1, r * 0.2, r * 0.7, 0, r * 0.9);
        g.closePath();
      };
      g.save();
      g.translate(p.x, p.y);
      g.fillStyle = 'rgba(30, 6, 30, 0.75)';
      heart();
      g.fill();
      g.save();
      heart();
      g.clip();
      const grad = g.createLinearGradient(-r, 0, r, 0);
      grad.addColorStop(0, ta.main);
      grad.addColorStop(1, tb.main);
      g.fillStyle = grad;
      g.fillRect(-r * 1.2, r * 0.95 - r * 1.95 * k, r * 2.4, r * 1.95 * k);
      g.restore();
      g.lineWidth = 2;
      g.strokeStyle = '#ffe3f2';
      g.shadowColor = ta.main;
      g.shadowBlur = 8 + 8 * k;
      heart();
      g.stroke();
      g.shadowBlur = 0;
      g.font = `bold 13px ${B.ui.fontFamily}`;
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
      const label = `${Math.ceil(bonds.remainingSec(pair))}s`;
      g.fillStyle = '#ffffff';
      g.strokeText(label, 0, r + 12);
      g.fillText(label, 0, r + 12);
      // 段階の印（♡ が満ちるごとに増える）
      const marks = '♥'.repeat(pair.stage) + '♡'.repeat(B.pairBond.stages.length + 1 - pair.stage);
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.fillStyle = ta.glow;
      g.strokeText(marks, 0, -r - 10);
      g.fillText(marks, 0, -r - 10);
      g.restore();
    }
    g.restore();
  }

  return { drawEarLocks, drawNightTint, drawFloorTraps, drawPickups, drawSpecialTiles, drawWarnTiles, drawHeroBadges, drawDusk, drawDarkness, drawDreamFog, drawTraps, drawPairBonds };
}
