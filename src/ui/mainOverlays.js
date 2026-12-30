// File: src/ui/mainOverlays.js
// main.js から切り出した、画面の重ね描き（2026-12-04）：焦らしの凝縮ゲージ・広間の霧・NPC の名札・包囲の暗がり・なめた擦り付けの見つめ・拠点の名札
//   render（app/render.js）から呼ぶ。app/render.js の変数には触らず、渡されたものだけを使う
import { viewZoom } from './viewZoom.js';
import { COMPANIONS } from '../data/companions.js';
import { LEWD_ALLIES } from '../data/lewdAllies.js';
import { hasCharmSetup } from './girlCodexView.js';
import { STAGES_BY_ID, stageUnlocked, finalGate } from '../data/stages.js';
import { FINAL_GATE_K } from './baseFixtures3d.js';
import { keyName } from '../data/keys.js';
import { BASE_PROPS, EXTRA_PROPS } from '../dungeon/baseMap.js';
import { placeLabels, BASE_LABEL_AVOID, minimapAvoid } from './labelPlace.js';
import { MINIMAP_TOP } from './minimap.js';
/**
 * @param {object} o
 * @param {() => boolean} o.isTitle タイトル画面を出している
 */
export function createMainOverlays({ B, combat, exploration, clock, save, battleFx, isTitle }) {
  function drawSurroundVignette(g, k) {
    const W = B.render.logicalWidth;
    const H = B.render.logicalHeight;
    const t = clock.time;
    const r0 = H * (0.42 - 0.1 * k);
    const grad = g.createRadialGradient(W / 2, H / 2, r0, W / 2, H / 2, H * 0.8);
    grad.addColorStop(0, 'rgba(30, 0, 22, 0)');
    grad.addColorStop(0.55, `rgba(60, 0, 40, ${(0.45 * k).toFixed(3)})`);
    grad.addColorStop(1, `rgba(20, 0, 16, ${(0.85 * k * (0.92 + 0.08 * Math.sin(t * 3))).toFixed(3)})`);
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  // 焦らし：経験値の凝縮ゲージ（拘束中の画面下）
  let edgeGauge = null;
  combat.on('edgeState', (st) => { edgeGauge = { ...st, at: clock.time }; });

  function drawEdgeGauge(g) {
    if (!edgeGauge || !combat.bound) return;
    const age = clock.time - edgeGauge.at;
    if (age > (edgeGauge.phase === 'cue' ? 1.6 : 0.5)) return;
    const { logicalWidth: W, logicalHeight: H } = B.render;
    const w = 340;
    const h = 30;
    const x = W / 2 - w / 2;
    const y = H - 146;
    const k = Math.min(1, edgeGauge.condense / B.scent.condenseMax);
    const cue = edgeGauge.phase === 'cue';
    g.save();
    g.globalAlpha = cue ? Math.max(0, 1 - age / 1.6) : 1;
    g.fillStyle = 'rgba(24, 6, 22, 0.85)';
    g.strokeStyle = cue ? '#ff2d86' : '#ffd36b';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(x, y, w, h, 15);
    g.fill();
    g.stroke();
    const grad = g.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#ffd36b');
    grad.addColorStop(1, '#ff2d86');
    g.fillStyle = grad;
    g.globalAlpha *= 0.55 + 0.15 * Math.sin(clock.time * 6);
    g.beginPath();
    g.roundRect(x + 3, y + 3, (w - 6) * k, h - 6, 12);
    g.fill();
    g.globalAlpha = cue ? Math.max(0, 1 - age / 1.6) : 1;
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    const text = cue ? `せーの♡　凝縮 ×${(1 + edgeGauge.condense).toFixed(1)} を一気に` : `焦らし中♡${edgeGauge.round > 1 ? ` ${edgeGauge.round} 回め` : ''}${edgeGauge.taste ? `（${edgeGauge.taste}）` : ''}　経験値凝縮 ×${(1 + edgeGauge.condense).toFixed(1)}`;
    g.strokeText(text, W / 2, y + h / 2 + 1);
    g.fillStyle = '#fff3fa';
    g.fillText(text, W / 2, y + h / 2 + 1);
    g.restore();
  }

  // 拠点の名札：置き物の名前（いつも）・立ち姿の名前（近くにいるときだけ）・操作の案内
  function drawBaseLabels(g) {
    if (!exploration.base || isTitle()) return;
    const hero = exploration.hero;
    const facing = exploration.baseFacing();
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    // 2026-12-09：名札どうし・左上の表示（レベル・HP・堕ち度）と重ならないよう、いったん集めてから置く場所を決める
    const labels = [];
    for (const u of exploration.units) {
      if (u.kind !== 'prop' && u.kind !== 'statue' && u.kind !== 'buddy') continue;
      if (u.kind === 'statue' && u !== facing) continue;   // 立ち姿の名前は、向いている子だけ
      // 足もとから、画面で何ピクセル上か（遠近では、奥ほど小さく。2026-12-02）
      const above = u.kind === 'statue' || u.kind === 'buddy' ? 104 : u.prop?.kind === 'door' ? (u.prop.final ? 158 * FINAL_GATE_K : u.prop.camp ? 136 : 134) : 110;   // 2026-12-06：仲間・立ち姿は、頭のすぐ上（手前の子で、名札が浮きすぎていた）
      const fw = combat.spot(u.tx, u.ty);   // 足もと（高い床・段の上なら、その上。2026-12-03）
      const fp = battleFx.toScreen(fw.x, fw.y);
      const pt = { x: fp.x, y: fp.y - above * viewZoom.scaleAt(battleFx.toScreenRaw(fw.x, fw.y)) * viewZoom.k };
      const isFacing = u === facing;
      let name = u.name;
      let color = '#ffe3f2';
      let why = '';   // 閉じた門：開く条件
      if (u.kind === 'buddy') {   // 仲間（2026-12-03）：同行するかどうか
        const LA = LEWD_ALLIES[u.speciesId];   // エロ味方（2026-12-10）
        const C = COMPANIONS[u.speciesId] ?? LA ?? null;
        const joins = LA ? save.persistent.lewdAllies?.[u.speciesId]?.join : save.persistent.companions?.[u.speciesId]?.join;
        name = `${u.name}${joins ? (LA ? '（ついてくる）' : '（同行する）') : ''}`;
        color = C?.color ?? color;
      } else if (u.prop?.kind === 'door') {
        const s = STAGES_BY_ID[u.prop.stageId];
        const open = s && stageUnlocked(save.persistent, s.id) && !s.planned;
        name = u.prop.retry ? `↻ もう一度　${s?.name ?? ''}` : s?.name ?? '';
        if (!open && s?.final) why = finalGate(save.persistent).why;
        color = open ? s.color : '#c9bcd8';   // 閉じた門：うすい灰紫（2026-12-28：明るい雲の上でも読めるように、少し明るく）
      } else if (u.prop?.kind === 'allyNook') {   // エロ味方の家具（2026-12-11）
        color = LEWD_ALLIES[u.prop.id]?.color ?? color;
      } else if (u.prop?.kind === 'memento') {
        color = '#c9a6ff';
      } else if (u.prop?.kind === 'levelPotion' && ((save.persistent.heroPowerDrained ?? 0) > 0 || Number.isFinite(save.persistent.heroReturnLevel))) {
        name = (save.persistent.heroPowerDrained ?? 0) > 0 ? `${u.name}（吸われた力 ${save.persistent.heroPowerDrained} 段）` : `${u.name}（吸われたまま Lv${save.persistent.heroReturnLevel}）`;
        color = '#ffe066';
      }
      // 2026-12-09：マウスだけでも分かるように「クリック」を先に（E キーでも調べられる）
      const act = (t) => `クリック${keyName('interact') && `／${keyName('interact')}`}：${t}`;
      const hint = !isFacing ? null
        : why ? why
        : u.kind === 'buddy' ? act(LEWD_ALLIES[u.speciesId] ? '話す（連れていく・一枚絵・ウェブ・浸食）' : u.speciesId === 'priest' ? '話す（デバフを清める・レベルを戻す・同行・見た目）' : u.speciesId === 'mage' ? '話す（この夢の Q&A・同行・見た目）' : '話す（稽古で鍛える・同行・見た目）')
        : u.kind === 'statue' ? act(hasCharmSetup(save.persistent, u.speciesId) && !LEWD_ALLIES[u.speciesId] ? '敵図鑑（負けた階・スキルツリー）' : 'キャラ設定（一枚絵・チャームポイント・見た目）')
        : act(BASE_PROPS[u.prop?.kind]?.hint ?? EXTRA_PROPS[u.prop?.kind]?.hint ?? (u.prop?.kind === 'door' ? (u.prop.retry ? 'さっきの夢へ、もう一度' : u.prop.camp ? '門をくぐる' : '扉を開ける') : '調べる'));
      labels.push({ name, color, isFacing, hint, notice: u.baseNotice ?? null, x: pt.x, y: pt.y, door: u.prop?.kind === 'door' });
    }
    // 2026-12-19：右上のミニマップも避ける（いちばん右の門の名札が、下にもぐっていた）
    placeLabels(g, labels, B.ui.fontFamily, [...BASE_LABEL_AVOID, ...minimapAvoid(exploration.map.w, exploration.map.h, B.explore.minimapScale, MINIMAP_TOP, B.render.logicalWidth)]);
    for (const L of labels) {
      g.font = `bold ${L.isFacing ? 15 : 13}px ${B.ui.fontFamily}`;
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(20, 8, 24, 0.9)';
      g.fillStyle = L.isFacing ? '#ffffff' : L.color;
      g.strokeText(L.name, L.x, L.y);
      g.fillText(L.name, L.x, L.y);
      if (L.notice) {   // 拠点の改修（2026-12-11。battle/baseTodo.js）：いまできることの印（桃色の小さな札。点滅させない）
        g.font = `bold 11px ${B.ui.fontFamily}`;
        const tx = `♥ ${L.notice}`;
        const w = g.measureText(tx).width + 14;
        const ny = L.y - 19;
        g.fillStyle = 'rgba(255, 79, 163, 0.92)';
        g.beginPath();
        g.roundRect(L.x - w / 2, ny - 9, w, 18, 9);
        g.fill();
        g.fillStyle = '#ffffff';
        g.fillText(tx, L.x, ny + 1);
        g.font = `bold ${L.isFacing ? 15 : 13}px ${B.ui.fontFamily}`;
      }
      if (L.hint) {
        g.font = `12px ${B.ui.fontFamily}`;
        g.fillStyle = '#ffd36b';
        g.strokeText(L.hint, L.x, L.y + 17);
        g.fillText(L.hint, L.x, L.y + 17);
      }
    }
    // 魔法陣（2026-12-06）：行き先の名前。となりにいると、案内も
    for (const c of exploration.map?.camp?.circles ?? []) {
      const fw = combat.spot(c.x, c.y);
      const fp = battleFx.toScreen(fw.x, fw.y);
      const pt = { x: fp.x, y: fp.y - 52 * viewZoom.scaleAt(battleFx.toScreenRaw(fw.x, fw.y)) * viewZoom.k };
      const near = hero && Math.max(Math.abs(hero.tx - c.x), Math.abs(hero.ty - c.y)) <= 1;
      const name = c.to === 'gallery' ? '魔法陣：面影の間（キャラ設定・回想・図鑑）へ' : '魔法陣：星空の浮島へ';
      g.font = `bold ${near ? 15 : 13}px ${B.ui.fontFamily}`;
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(20, 8, 24, 0.9)';
      g.fillStyle = near ? '#ffffff' : '#ff9fd0';
      g.strokeText(name, pt.x, pt.y);
      g.fillText(name, pt.x, pt.y);
      if (near) {
        g.font = `12px ${B.ui.fontFamily}`;
        g.fillStyle = '#ffd36b';
        g.strokeText('乗ると、移る', pt.x, pt.y + 17);
        g.fillText('乗ると、移る', pt.x, pt.y + 17);
      }
    }
    g.restore();
  }

  // 見とれている：画面の縁が桃色に霞み、ほかが少し暗くなる
  function drawRubGazeVeil(g, k) {
    const { logicalWidth: W, logicalHeight: H } = B.render;
    const a = 0.15 + 0.3 * k;
    g.save();
    const grad = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    grad.addColorStop(0, 'rgba(255, 79, 163, 0)');
    grad.addColorStop(1, `rgba(255, 79, 163, ${a.toFixed(3)})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  // 行商ちゃんの名札（ぶつかると店が開く）
  function drawNpcLabels(g) {
    const m = exploration.merchant;
    if (!m || !exploration.units.includes(m) || !exploration.map.isVisible(m.tx, m.ty)) return;
    const p = battleFx.toScreen(combat.body(m).x, combat.head(m).y - 18);
    g.save();
    g.font = `bold 14px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 10, 20, 0.9)';
    g.fillStyle = '#ffd36b';
    const bob = Math.sin(clock.time * 3) * 2;
    g.strokeText('♡ 行商ちゃんの店', p.x, p.y + bob);
    g.fillText('♡ 行商ちゃんの店', p.x, p.y + bob);
    g.restore();
  }

  // まだ入っていない大広間から、桃色の霧が漏れて見える
  function drawHallMist(g) {
    const halls = exploration.halls ?? [];
    if (!halls.length) return;
    const T = B.tile.size;
    const t = clock.time;
    g.save();
    for (const hall of halls) {
      if (hall.sprung) continue;
      let seen = false;
      for (let y = hall.y; y < hall.y + hall.h && !seen; y += 2) {
        for (let x = hall.x; x < hall.x + hall.w; x += 2) {
          if (exploration.map.isVisible(x, y)) {
            seen = true;
            break;
          }
        }
      }
      if (!seen) continue;
      for (let i = 0; i < 9; i++) {
        const fx = hall.x + hall.w * (0.15 + 0.7 * ((i * 0.37 + Math.sin(t * 0.13 + i) * 0.08 + 1) % 1));
        const fy = hall.y + hall.h * (0.2 + 0.6 * ((i * 0.61 + Math.cos(t * 0.11 + i * 1.7) * 0.08 + 1) % 1));
        const p = battleFx.toScreen(fx * T, fy * T);
        const r = T * (1.6 + 0.6 * Math.sin(t * 0.7 + i));
        const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        grad.addColorStop(0, `rgba(255, 140, 200, ${(0.16 + 0.06 * Math.sin(t * 1.3 + i)).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 140, 200, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  return { drawEdgeGauge, drawHallMist, drawNpcLabels, drawSurroundVignette, drawRubGazeVeil, drawBaseLabels };
}
