// 永続デバフの欄：「◯◯に弱い」（data/weaknesses.js・battle/weakness.js）。上限は無く、弱さ（%）で並ぶ
import { listWeaknesses, globalWeakMul, weakTotal } from '../battle/weakness.js';
import { listMarks } from '../battle/defeatMarks.js';
import { COMBO_BY_ID2 } from '../data/girlCombos.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる

const DEEPEN_SEC = 2.4;
const deepened = new Map();   // デバフID → 深まった時刻（clock.time）

// 永続デバフが深まったことを、欄の演出で知らせる
export function markDebuffDeepen(id, time) {
  deepened.set(id, time);
  panelVer += 1;
}

// その瞬間に効いた（吸われた瞬間など）：一瞬強く光る。続けて効いているあいだは、光りっぱなし
const FIRE_SEC = 0.9;
const fired = new Map();   // デバフID → 効いた時刻（clock.time）
export function markDebuffFire(id, time) {
  const last = fired.get(id);
  if (last != null && time - last < 0.35) return;   // 毎フレーム来ても、光り直すのは少し間をあけて
  fired.set(id, time);
  panelVer += 1;
}
let panelVer = 0;   // 演出の印が変わった回数（覚えた欄の絵を、すぐ描き直す）

function parseHex(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, t) {
  const from = parseHex(a);
  const to = parseHex(b);
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * t)).join(', ')})`;
}

// 永続デバフの詳細（カーソルを合わせたときに出す）。何が増えるか・どう付くか
export function debuffDesc(persistent, B, w) {
  const W = B.weakness;
  if (w.special) return [`【専用】${w.desc} +${round1(w.pct)}%`, `${w.from}で刻まれた`, '一度だけ刻まれる（もう溜まらない）。すべてのドレインには数えない'];
  return [
    `${w.desc} +${round1(w.pct)}%`,
    `${W.step}% ごとに、すべてのドレインも +${W.globalPer}%`,
    '果てる・負けるたびに深まる。拠点で、雪辱ポイントを使って消せる'
  ];
}

const round1 = (v) => Math.round(v * 10) / 10;

/** 欄に並べるもの。stage：弱さを step ごとの段に直したもの（ハートの数）。上限は無い */
export function collectDebuffs(persistent, B) {
  const W = B.weakness;
  // 2026-11-24：ハート 1 つ = step%。端数はハートが下から満ちる（+1% なら 7 分の 1）。5 つを超えたら、周回（×2・×3）
  const hearts = (pct) => {
    const units = pct / W.step;
    const full = Math.floor(units + 1e-9);
    const part = units - full;
    const lap = Math.floor(full / 5);
    const inLap = full - lap * 5;
    if (inLap === 0 && part < 1e-6 && lap > 0) return { stage: 5, partial: 0, lap };
    return { stage: inLap, partial: part, lap: lap > 0 ? lap + 1 : 0 };
  };
  const list = listWeaknesses(persistent).filter((w) => !w.special).map((w) => {
    const h = hearts(w.pct);
    return {
      id: `weak:${w.id}`, weakId: w.id, label: `${w.label} +${round1(w.pct)}%`, glyph: w.icon, pct: w.pct, stage: h.stage, partial: h.partial, lap: h.lap, max: 5, final: false,
      strength: Math.min(1, w.pct / (W.step * 10)), color: w.color, desc: debuffDesc(persistent, B, w)
    };
  });
  // すべてのドレインの倍率（弱さの合計で決まる）
  const total = weakTotal(persistent);
  if (total > 0) {
    const mul = globalWeakMul(persistent, B);
    list.push({
      id: 'weakAll', glyph: '全', label: `すべてのドレイン +${round1((mul - 1) * 100)}%`, stage: Math.min(5, Math.max(1, Math.round(total / W.step))), max: 5, final: false,
      strength: Math.min(1, (mul - 1) * 2), desc: [`永続デバフの合計 ${round1(total)}%`, `${W.step}% ごとに +${W.globalPer}%`]
    });
  }
  const sorted = list.sort((a, b) => (b.strength - a.strength));
  const max = B.debuffPanel.maxRows;
  const out = Number.isFinite(max) ? sorted.slice(0, max) : sorted;
  // イベントの専用デバフ：いちばん前に、特別な枠で
  const specials = listWeaknesses(persistent).filter((w) => w.special).map((w) => ({
    id: `weak:${w.id}`, weakId: w.id, label: `【専用】${w.label} +${round1(w.pct)}%`, glyph: w.icon, pct: w.pct, special: true, color: w.color, strength: 1, desc: debuffDesc(persistent, B, w)
  }));
  // 負けの証（2026-11-27）：専用デバフと同じ、特別な枠で
  const marks = listMarks(persistent).map((m) => ({
    id: `mark:${m.id}`, markId: m.id, label: `証・${m.def.debuff.name}${m.stacks > 1 ? ` ×${m.stacks}` : ''}`, glyph: m.def.icon, special: true, color: m.def.color, strength: 1,
    desc: [m.def.text, m.def.debuff.desc, '織り直しの祭壇で、雪辱ポイントを払えば消せる']
  }));
  // その組の癖（2026-11-28。battle/combatGirlCombo.js）：組の専用イベントで果てるたびに 1 段（5 段まで）。段ごとに、その組の技が強くなる
  const G = B.girlCombo ?? {};
  const combos = Object.entries(persistent.debuffs?.comboMarks ?? {}).filter(([id, n]) => n > 0 && COMBO_BY_ID2[id]).map(([id, n]) => {
    const E = COMBO_BY_ID2[id];
    const names = E.members.map((m) => ENEMIES_BY_ID[m]?.name ?? m).join('・');
    return {
      id: `combo:${id}`, comboId: id, label: `組の癖・${E.mark}`, glyph: E.members.length >= 3 ? '③' : '組', stage: Math.min(5, n), partial: 0, lap: 0, max: G.markMax ?? 5, final: n >= (G.markMax ?? 5),
      color: '#ff4fa3', strength: Math.min(1, n / 5),
      desc: [`「${E.name}」（${names}）の組み合わせ技 +${Math.round((G.markPer ?? 0.2) * n * 100)}%`, `専用イベント「${E.event?.title ?? E.name}」で果てるたびに深まる（${n} / ${G.markMax ?? 5} 段）`, '敵のデータを消すと、いっしょに消える']
    };
  });
  return [...marks, ...specials, ...combos, ...out];
}

function roundedRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function drawHeart(g, x, y, size, color) {
  g.save();
  g.translate(x, y);
  g.scale(size / 18, size / 18);
  g.beginPath();
  g.moveTo(0, 7);
  g.bezierCurveTo(-2, 5, -9, 0, -9, -4);
  g.bezierCurveTo(-9, -10, -2, -11, 0, -5);
  g.bezierCurveTo(2, -11, 9, -10, 9, -4);
  g.bezierCurveTo(9, 0, 2, 5, 0, 7);
  g.closePath();
  g.shadowColor = 'rgba(255, 40, 175, 0.65)';
  g.shadowBlur = 4;
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255, 235, 248, 0.68)';
  g.lineWidth = 0.8;
  g.stroke();
  g.restore();
}

function drawHeartOutline(g, x, y, size, color) {
  g.save();
  g.translate(x, y);
  g.scale(size / 18, size / 18);
  g.beginPath();
  g.moveTo(0, 7);
  g.bezierCurveTo(-2, 5, -9, 0, -9, -4);
  g.bezierCurveTo(-9, -10, -2, -11, 0, -5);
  g.bezierCurveTo(2, -11, 9, -10, 9, -4);
  g.bezierCurveTo(9, 0, 2, 5, 0, 7);
  g.closePath();
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

// 軽いものは枠だけが透けて見え、重くなるほどピンクが濃くなり、縁から色がにじみ出す
// 永続デバフ1つ：小さな四角いアイコン。重いほど濃い紅のゼリー。名前の1文字目と、段階のハート（下に小さく）
function drawDebuffIcon(g, item, x, y, size, index, font, time, animate, active = false) {
  const w = size;
  const h = size;
  const s = item.strength;
  const t = animate ? time : 0;
  const fireAt = fired.get(item.id);
  const fireK = fireAt != null && time - fireAt >= 0 && time - fireAt <= FIRE_SEC ? 1 - (time - fireAt) / FIRE_SEC : 0;
  if (fireAt != null && time - fireAt > FIRE_SEC) fired.delete(item.id);
  const ease = s * s * (3 - 2 * s);
  const since = deepened.has(item.id) ? time - deepened.get(item.id) : Infinity;
  if (since > DEEPEN_SEC) deepened.delete(item.id);
  const hit = since >= 0 && since <= DEEPEN_SEC ? since / DEEPEN_SEC : null;

  g.save();
  if (hit !== null) {
    // 深まった瞬間：ふくらみ、光の輪が外へ広がる
    const pop = 1 + 0.3 * Math.max(0, 1 - since / 0.35) * Math.sin(Math.min(1, since / 0.35) * Math.PI);
    g.translate(x + w / 2, y + h / 2);
    g.scale(pop, pop);
    g.translate(-(x + w / 2), -(y + h / 2));
    g.save();
    g.globalAlpha = 0.8 * (1 - hit);
    g.strokeStyle = '#ff2d86';
    g.shadowColor = '#ff2d86';
    g.shadowBlur = 14;
    g.lineWidth = 2.5;
    const grow = 3 + 16 * (1 - Math.pow(1 - hit, 2));
    roundedRect(g, x - grow, y - grow, w + grow * 2, h + grow * 2, 8);
    g.stroke();
    g.restore();
  }
  // 最終段階（V）：金色がかった光の縁と、立ちのぼる小さなハート
  if (item.final) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + index);
    g.save();
    g.shadowColor = `rgba(255, 200, 120, ${(0.5 + 0.4 * pulse).toFixed(2)})`;
    g.shadowBlur = 8 + 8 * pulse;
    roundedRect(g, x - 1.5, y - 1.5, w + 3, h + 3, 7);
    g.lineWidth = 1.6;
    g.strokeStyle = `rgba(255, 214, 150, ${(0.7 + 0.3 * pulse).toFixed(2)})`;
    g.stroke();
    g.restore();
    const ph = (t * 0.6 + index * 0.13) % 1;
    g.save();
    g.globalAlpha = 0.7 * (1 - ph);
    drawHeart(g, x + w * 0.75, y - ph * 10, 5 + 2 * (1 - ph), '#ffb3d9');
    g.restore();
  }
  // 発動中：ピンクの光がゆっくり脈打つ（ずっと）。効いた瞬間：白く強く光り、輪が広がる
  if (active || fireK > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 6 + index);
    const k = Math.max(active ? 0.55 + 0.45 * pulse : 0, fireK);
    g.save();
    g.shadowColor = fireK > 0.5 ? '#ffffff' : '#ff4fb0';
    g.shadowBlur = 10 + 16 * k;
    g.globalAlpha = 0.5 + 0.5 * k;
    g.fillStyle = 'rgba(255, 79, 176, 0.35)';
    roundedRect(g, x - 3, y - 3, w + 6, h + 6, 8);
    g.fill();
    g.lineWidth = 2 + 1.5 * k;
    g.strokeStyle = fireK > 0 ? mixHex('#ff4fb0', '#ffffff', fireK) : '#ff7ac8';
    roundedRect(g, x - 2, y - 2, w + 4, h + 4, 8);
    g.stroke();
    g.restore();
    if (fireK > 0) {
      g.save();
      g.globalAlpha = 0.9 * fireK;
      g.strokeStyle = '#ffe3f2';
      g.shadowColor = '#ff2d86';
      g.shadowBlur = 12;
      g.lineWidth = 2;
      const grow = 2 + 14 * (1 - fireK);
      roundedRect(g, x - grow, y - grow, w + grow * 2, h + grow * 2, 9);
      g.stroke();
      g.restore();
    }
  }
  // 本体
  const top = item.final ? '#c2006b' : mixHex('#ff9cd0', '#e0007a', ease);
  const bottom = item.final ? '#3d0024' : mixHex('#ff7ab8', '#7a0040', ease);
  g.shadowColor = `rgba(255, 0, 140, ${(0.15 + 0.55 * ease).toFixed(2)})`;
  g.shadowBlur = 2 + 8 * ease;
  g.fillStyle = 'rgba(20, 8, 22, 0.8)';
  roundedRect(g, x, y, w, h, 6);
  g.fill();
  const gradient = g.createLinearGradient(x, y, x, y + h);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  g.globalAlpha = 0.25 + 0.7 * ease;
  g.fillStyle = gradient;
  roundedRect(g, x, y, w, h, 6);
  g.fill();
  g.shadowBlur = 0;
  // 重いものは、液面がゆっくり波打つ
  if (s > 0.35) {
    g.save();
    roundedRect(g, x, y, w, h, 6);
    g.clip();
    g.globalAlpha = 0.25 + 0.45 * ease;
    g.fillStyle = mixHex('#ff4fa3', '#b0005a', ease);
    g.beginPath();
    const level = y + h * (0.6 - 0.35 * ease);
    g.moveTo(x, y + h);
    for (let px = 0; px <= w; px += 4) g.lineTo(x + px, level + Math.sin(px * 0.2 + t * 2.2 + index) * (1 + 1.5 * ease));
    g.lineTo(x + w, y + h);
    g.closePath();
    g.fill();
    g.restore();
  }
  // 枠
  g.globalAlpha = 0.45 + 0.55 * ease;
  g.lineWidth = 1 + 1.2 * ease;
  g.strokeStyle = item.final ? '#ffd696' : mixHex('#ffc2e0', '#ff2d8f', ease);
  roundedRect(g, x, y, w, h, 6);
  g.stroke();
  // 効いた瞬間の照り
  if (fireK > 0) {
    g.globalAlpha = 0.45 * fireK;
    g.fillStyle = '#ffe3f2';
    roundedRect(g, x, y, w, h, 6);
    g.fill();
  }
  // 深まった瞬間の白い照り
  if (hit !== null && since < 0.6) {
    g.globalAlpha = 0.55 * (1 - since / 0.6);
    g.fillStyle = '#ffe3f2';
    roundedRect(g, x, y, w, h, 6);
    g.fill();
  }
  // 名前の1文字目
  g.globalAlpha = 1;
  g.font = `bold ${Math.round(size * 0.46)}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 2.5;
  g.strokeStyle = 'rgba(40, 6, 28, 0.85)';
  const glyph = item.glyph ?? String(item.label ?? '').replace(/^♥/, '').slice(0, 1);
  g.strokeText(glyph, x + w / 2, y + h * 0.42);
  g.fillStyle = item.final ? '#ffe6c4' : '#fff0fa';
  g.fillText(glyph, x + w / 2, y + h * 0.42);
  // 段階：下に小さなハートを並べる（まだの段階は薄い輪郭）
  const max = Math.max(1, item.max ?? 5);
  const stage = Math.min(max, item.stage ?? Math.ceil(s * max));
  const hs = Math.max(3, size * 0.16);
  const step = Math.min(hs * 1.05, (w - 6) / max);
  const hx0 = x + w / 2 - ((max - 1) * step) / 2;
  const hy = y + h - hs * 0.9 - 1;
  for (let i = 0; i < max; i += 1) {
    if (i >= stage) {
      drawHeartOutline(g, hx0 + i * step, hy, hs * 0.9, 'rgba(255, 214, 236, 0.5)');
      // 端数：次のハートが、下から少し満ちる
      if (i === stage && item.partial > 0.01) {
        g.save();
        const hh = hs * 0.9;
        g.beginPath();
        g.rect(hx0 + i * step - hh, hy + hh * 0.45 - hh * 1.0 * item.partial, hh * 2, hh * 1.0 * item.partial + 1);
        g.clip();
        drawHeart(g, hx0 + i * step, hy, hs, mixHex('#ffd6ec', '#ff6fb5', (i + 1) / max));
        g.restore();
      }
      continue;
    }
    const col = item.final ? (i === max - 1 ? '#ffffff' : '#ff6fb5') : mixHex('#ffd6ec', '#ff6fb5', (i + 1) / max);
    drawHeart(g, hx0 + i * step, hy, hs, col);
  }
  // 周回（ハート 5 つを超えた）：右上に ×2・×3
  if (item.lap > 1) {
    g.font = `bold ${Math.round(size * 0.26)}px ${font}`;
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(40, 6, 28, 0.9)';
    g.strokeText(`×${item.lap}`, x + w - 2, y + 2);
    g.fillStyle = '#ffd36b';
    g.fillText(`×${item.lap}`, x + w - 2, y + 2);
  }
  g.restore();
}

/**
 * イベントの専用デバフ（2026-11-24）：金の二重の縁・その子の色の宝石のような面・紋章（1 文字）と「専用」の帯。ゆっくり光が回る
 */
function drawSpecialIcon(g, item, x, y, size, index, font, time, animate) {
  const w = size;
  const h = size;
  const t = animate ? time : 0;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + index);
  g.save();
  g.shadowColor = item.color;
  g.shadowBlur = 10 + 8 * pulse;
  const grad = g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, mixHex(item.color, '#ffffff', 0.25));
  grad.addColorStop(1, mixHex(item.color, '#1a0010', 0.55));
  g.fillStyle = grad;
  roundedRect(g, x, y, w, h, 7);
  g.fill();
  g.shadowBlur = 0;
  // 金の二重の縁
  g.lineWidth = 2.4;
  g.strokeStyle = '#ffd36b';
  roundedRect(g, x - 1, y - 1, w + 2, h + 2, 8);
  g.stroke();
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255, 240, 200, 0.8)';
  roundedRect(g, x + 2.5, y + 2.5, w - 5, h - 5, 5);
  g.stroke();
  // 回る光
  g.save();
  roundedRect(g, x, y, w, h, 7);
  g.clip();
  g.globalAlpha = 0.35;
  g.translate(x + w / 2, y + h / 2);
  g.rotate(t * 0.8 + index);
  const shine = g.createLinearGradient(-w, 0, w, 0);
  shine.addColorStop(0.4, 'rgba(255,255,255,0)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0.9)');
  shine.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.fillStyle = shine;
  g.fillRect(-w, -h, w * 2, h * 2);
  g.restore();
  // 紋章（1 文字）
  g.font = `bold ${Math.round(size * 0.48)}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(40, 6, 28, 0.9)';
  g.strokeText(item.glyph, x + w / 2, y + h * 0.4);
  g.fillStyle = '#fff6dc';
  g.fillText(item.glyph, x + w / 2, y + h * 0.4);
  // 「専用」の帯
  g.fillStyle = 'rgba(40, 8, 20, 0.85)';
  g.fillRect(x + 3, y + h - size * 0.3, w - 6, size * 0.24);
  g.font = `bold ${Math.round(size * 0.2)}px ${font}`;
  g.fillStyle = '#ffd36b';
  g.fillText('専用', x + w / 2, y + h - size * 0.18);
  g.restore();
}

/**
 * 永続デバフの欄（右上）。アイコンで並べる。数に上限なし（多ければ下へ行を足す）
 * @returns {{x:number,y:number,w:number,h:number,item:object}[]} カーソルの当たり判定
 */
export function drawDebuffPanel(g, persistent, B, { top = 24, time = 0, animate = true, active = null } = {}) {
  const hits = [];
  const items = collectDebuffs(persistent, B);
  if (items.length === 0) return hits;
  const cfg = B.debuffPanel;
  const size = cfg.iconSize;
  const gap = cfg.iconGap;
  const right = B.render.logicalWidth - 16;
  const font = B.ui.fontFamily;
  items.forEach((item, index) => {
    const col = index % cfg.perRow;
    const row = Math.floor(index / cfg.perRow);
    const x = right - size - col * (size + gap);
    const y = top + row * (size + gap);
    hits.push({ x, y, w: size, h: size, item });
    if (item.special) drawSpecialIcon(g, item, x, y, size, index, font, time, animate);
    else drawDebuffIcon(g, item, x, y, size, index, font, time, animate, Boolean(active?.has(item.id)));
  });
  return hits;
}

/** アイコンの欄の幅（右下の状態アイコンも、この幅に収める） */
export function debuffPanelWidth(B) {
  const c = B.debuffPanel;
  return c.perRow * c.iconSize + (c.perRow - 1) * c.iconGap;
}

/**
 * 永続デバフの欄を、覚えた絵で（2026-12-04：軽くする）。
 *   前は、毎フレーム、アイコンを 1 つずつ描き直していた（JS の時間の 4% ほど）。いまは欄をまるごと別の絵に描いておき、
 *   中身（デバフ・発動中・深まった／効いた印・位置・大きさ）が変わったときはすぐ、動き（脈打つ光など）のぶんは 1 秒に PANEL_FPS 回だけ描き直す。
 *   毎フレームは、その絵を 1 回貼るだけ。返す当たり判定は drawDebuffPanel と同じ
 */
const PANEL_FPS = 15;
const PANEL_MARGIN = 32;   // アイコンの光が、欄の外へはみ出すぶん
const panelCache = { cv: null, sig: '', q: -1, hits: [] };
onGpuReset(() => { panelCache.sig = ''; panelCache.q = -1; });
export function drawDebuffPanelCached(g, persistent, B, opts = {}) {
  const { top = 24, time = 0, animate = true, active = null } = opts;
  if (typeof document === 'undefined' || typeof g.getTransform !== 'function') return drawDebuffPanel(g, persistent, B, opts);
  const items = collectDebuffs(persistent, B);
  if (items.length === 0) return [];
  const cfg = B.debuffPanel;
  const rows = Math.ceil(items.length / cfg.perRow);
  const right = B.render.logicalWidth - 16;
  const x0 = right - debuffPanelWidth(B) - PANEL_MARGIN;
  const y0 = top - PANEL_MARGIN;
  const x1 = right + PANEL_MARGIN;
  const y1 = top + rows * (cfg.iconSize + cfg.iconGap) + PANEL_MARGIN;
  const m = g.getTransform();
  if (m.b || m.c) return drawDebuffPanel(g, persistent, B, opts);   // 回っている・傾いている（ふつうは無い）
  const dx = Math.floor(m.a * x0 + m.e);
  const dy = Math.floor(m.d * y0 + m.f);
  const W = Math.ceil(m.a * (x1 - x0)) + 2;
  const H = Math.ceil(m.d * (y1 - y0)) + 2;
  const sig = [JSON.stringify(items), active ? [...active].sort().join(',') : '', panelVer, animate, top, m.a, m.d, m.e, m.f].join('|');
  const q = animate ? Math.floor(time * PANEL_FPS) : 0;
  const C = panelCache;
  if (!C.cv) C.cv = document.createElement('canvas');
  if (C.cv.width !== W || C.cv.height !== H || sig !== C.sig || q !== C.q) {
    if (C.cv.width !== W || C.cv.height !== H) { C.cv.width = W; C.cv.height = H; }
    const og = C.cv.getContext('2d');
    og.setTransform(1, 0, 0, 1, 0, 0);
    og.clearRect(0, 0, W, H);
    og.setTransform(m.a, 0, 0, m.d, m.e - dx, m.f - dy);
    og.imageSmoothingEnabled = g.imageSmoothingEnabled;
    C.hits = drawDebuffPanel(og, persistent, B, opts);
    C.sig = sig;
    C.q = q;
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(C.cv, dx, dy);
  g.restore();
  return C.hits;
}
