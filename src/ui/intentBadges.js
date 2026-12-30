// File: src/ui/intentBadges.js
// 行動予告：敵の頭上に、次の行動をハートの札で出す（combat.planIntents が決めた e.intent）。
// 「わかっていて、わざと乗る」「離れて避ける」を選べるようにするための表示。
import { isSpillSkill, isSpillBind } from '../data/spillSkills.js';
import { skillKindOf } from '../data/skillKinds.js';
import { DOM } from '../dungeon/domainGround.js';

const DOMAIN_KINDS = new Set(['domain', 'domainJoin', 'domainClash']);   // 女の子の蜜室の予告（battle/combatDomainMulti.js）

// 予告の札を、技の種類の名前と色にする種類（2026-12-01。data/skillKinds.js）
//   直接は攻めない技（分身・蜜室など。2026-12-29）も：受けても減らないことが、構えたときに分かる
const KIND_BADGE = new Set(['barrier', 'seal', 'strike', 'field', 'declare', 'move', 'drain', 'clone', 'swap', 'domain', 'place', 'call', 'stance', 'bless']);

export const INTENT_STYLE = {
  showOff: { label: '見せつけ', color: '#ff7ac8', heart: true },
  mockRub: { label: 'なめた擦り付け', color: '#ff9fd0', heart: true },
  mockRubPartner: { label: 'こすり合わせ', color: '#ff9fd0', heart: true },   // させられる側
  finisher: { label: '必殺技', color: '#ffd36b', heart: true },
  combo: { label: '組み合わせ技', color: '#ff4fa3', heart: true },
  comboPartner: { label: '連携待ち', color: '#ff9fd0', heart: true },
  unite: { label: '連携攻撃', color: '#ff4fa3', heart: true },
  backTease: { label: '後ろを向いて♡', color: '#ff7ac8', heart: true },
  tempt: { label: '誘惑', color: '#ff2d86', heart: true },
  bind: { label: '拘束', color: '#c24dff', heart: true },
  ultimate: { label: '最上位技', color: '#ffd36b', heart: true },
  special: { label: '技', color: '#ff9fd0', heart: false },
  ranged: { label: '遠くから', color: '#ffb3e0', heart: false },
  attack: { label: '攻撃', color: '#ffffff', heart: false },
  idle: { label: '様子見', color: '#b9a8c4', heart: false },
  move: { label: '接近', color: '#b9a8c4', heart: false },
  npcHunt: { label: '冒険者を狙う', color: '#9fe3ff', heart: false },
  npcDrain: { label: '冒険者を吸う', color: '#ff9fd0', heart: true },
  // 新しい予告（battle/combatIntents.js）
  pincer: { label: '挟み撃ち', color: '#ff4fa3', heart: true },
  cover: { label: 'かばう', color: '#9fe3ff', heart: false },
  chargeUp: { label: '溜め', color: '#ffb020', heart: true },
  callAllies: { label: '仲間を呼ぶ', color: '#ffd36b', heart: false },
  primp: { label: '身じたく', color: '#ff9fd0', heart: false },
  flee: { label: '逃げようとしている', color: '#c9b8ff', heart: false },
  domain: { label: '蜜室', color: '#ffb3e0', heart: true },   // 女の子の蜜室（2026-12-30。battle/combatDomainMulti.js）。色は、その子の色（intent.color）
  domainJoin: { label: '蜜室を重ねる', color: '#ffb3e0', heart: true },
  domainClash: { label: '蜜室の奪い合い', color: '#ffe08a', heart: true },
  spillPick: { label: 'こぼれを拾う', color: '#ff7ab8', heart: false },
  carry: { label: '抱えて運ぶ', color: '#ff9fd0', heart: true },
  slimeCurse: { label: 'ドレインスライムの呪文', color: '#b48cff', heart: true },
  doll: { label: '身代わり人形', color: '#b46bff', heart: true },   // 2026-12-02（combatMagic.js）
  shrinkOrb: { label: 'ちいさくなあれ', color: '#ffb36b', heart: false },
  ritual: { label: '堕落の儀式', color: '#ff2d6a', heart: true },   // 2026-12-01（combatDrainSlime.js）   // 2026-11-30（combatTactics.js）
  kick: { label: '雫を蹴り飛ばす', color: '#ff7ab8', heart: false },
  push: { label: '突き落とす', color: '#e8a0ff', heart: false },
  dive: { label: '飛び降りる', color: '#ff7ab8', heart: true },   // 2026-12-03（combatLossEvents.js）   // 2026-12-01（combatMansion.js）   // 2026-11-30（combatSpite.js）
  bell: { label: '鈴をつける', color: '#ffd36b', heart: false }   // 2026-11-30：雫を拾いに行く（combatSpill.spillSeekPlan）
};

/**
 * 2026-12-10：マス → 画面。遠近なら、実際のマップのマスの角（dungeonView.tileCorner）から写す（前は、キャラの足もとから平らに T ずつ
 *   ずらしていて、奥・手前・高い床で、予告のマスが実際のマスとずれていた）。無ければ（平らな絵）、足もとから平らに。
 *   返す：x, y（マスの真ん中）・s（遠近の大きさ。平らなら 1）・quad(m)：内側へ m だけ縮めた四隅
 */
function tileAt(view, o, u, t, T) {
  if (view.tileCorner) {
    const L = view.tileLift?.(t.x, t.y) ?? 0;
    const c = (dx, dy) => view.tileCorner(t.x + dx, t.y + dy, L);
    const mid = c(0.5, 0.5);
    const a = c(0, 0.5);
    const b = c(1, 0.5);
    const sc = Math.hypot(b.x - a.x, b.y - a.y) / T;
    return { x: mid.x, y: mid.y, s: sc, quad: (m = 0) => { const k = m / T; return [c(k, k), c(1 - k, k), c(1 - k, 1 - k), c(k, 1 - k)]; } };
  }
  const x = o.x + (t.x - u.tx) * T;
  const y = o.y + (t.y - u.ty) * T - T * 0.5;
  return { x, y, s: 1, quad: (m = 0) => [{ x: x - T / 2 + m, y: y - T / 2 + m }, { x: x + T / 2 - m, y: y - T / 2 + m }, { x: x + T / 2 - m, y: y + T / 2 - m }, { x: x - T / 2 + m, y: y + T / 2 - m }] };
}
/** マスの範囲（x0..x1, y0..y1 のマス。両端を含む）の外枠の四隅 */
function rangeQuad(view, o, u, x0, y0, x1, y1, T) {
  if (view.tileCorner) {
    const L = view.tileLift?.(u.tx, u.ty) ?? 0;
    return [view.tileCorner(x0, y0, L), view.tileCorner(x1 + 1, y0, L), view.tileCorner(x1 + 1, y1 + 1, L), view.tileCorner(x0, y1 + 1, L)];
  }
  const ax = o.x + (x0 - u.tx) * T - T / 2;
  const ay = o.y + (y0 - u.ty) * T - T;
  const bx = o.x + (x1 - u.tx) * T + T / 2;
  const by = o.y + (y1 - u.ty) * T;
  return [{ x: ax, y: ay }, { x: bx, y: ay }, { x: bx, y: by }, { x: ax, y: by }];
}
function quadPath(g, pts) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
}

/**
 * 蜜室の予告（2026-12-30。battle/combatDomainMulti.js の domainIntent）：変わるマスを、その子の色で淡く染めて、まわりを線で囲む。
 *   まん中から外へ、明るい波がゆっくり広がる（ここから、床が変わっていく）。壁のまま残るマスは、染めない
 */
function drawDomainArea(g, view, o, u, it, T, time) {
  const { cx, cy, r, n, kinds } = it.area, on = (x, y) => { const k = x < 0 || y < 0 || x >= n || y >= n ? 0 : kinds[y * n + x]; return k !== DOM.NONE && k !== DOM.WALL; };
  const wave = (time * 2.6) % (r + 3), edges = [];
  g.fillStyle = it.color;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!on(x, y)) continue;
    const p = tileAt(view, o, u, { x: cx - r + x, y: cy - r + y }, T), q = p.quad(0);
    if (q.some((c) => !(Math.abs(c.x) < 6000 && Math.abs(c.y) < 4000))) continue;   // カメラのすぐ前・後ろ
    const d = Math.hypot(x - r, y - r), w = Math.max(0, 1 - Math.abs(d - wave) / 1.1);
    g.globalAlpha = (kinds[y * n + x] === DOM.OPENED ? 0.13 : 0.2) + 0.2 * w;
    quadPath(g, p.quad(1));
    g.fill();
    if (!on(x, y - 1)) edges.push([q[0], q[1]]);
    if (!on(x + 1, y)) edges.push([q[1], q[2]]);
    if (!on(x, y + 1)) edges.push([q[2], q[3]]);
    if (!on(x - 1, y)) edges.push([q[3], q[0]]);
  }
  g.lineCap = 'round';
  for (const [w, a, c] of [[7, 0.28, it.color], [2.5, 0.95, '#fff2fa']]) {
    g.globalAlpha = a;
    g.lineWidth = w;
    g.strokeStyle = c;
    g.beginPath();
    for (const [a1, b1] of edges) { g.moveTo(a1.x, a1.y); g.lineTo(b1.x, b1.y); }
    g.stroke();
  }
  g.lineCap = 'butt';
}

// 床に出す予告：突進の通り道（矢印）・範囲技の届くマス・挟み撃ちのマス・蜜室になるマス
function drawGroundTelegraphs(g, view, B, time) {
  const T = B.tile.size;
  const at = (o, u, t) => tileAt(view, o, u, t, T);
  const beat = 0.5 + 0.5 * Math.sin(time * 5);
  g.save();
  for (const o of view.overlays) {
    const u = o.unit;
    if (u.hp <= 0) continue;
    const tg = u.telegraph;
    if (tg?.kind === 'path') {
      // 突進の通り道：マスを淡く塗り、矢印が流れる
      const n = tg.tiles.length;
      tg.tiles.forEach((t, i) => {
        const p = at(o, u, t);
        g.globalAlpha = 0.22 + 0.12 * beat;
        g.fillStyle = '#ff7a3c';
        quadPath(g, p.quad(3));
        g.fill();
        const prev = i === 0 ? { x: u.tx, y: u.ty } : tg.tiles[i - 1];
        const pp = at(o, u, prev);
        const dx = p.x - pp.x;
        const dy = p.y - pp.y;
        const flow = ((time * 1.6 - i / n) % 1 + 1) % 1;
        g.globalAlpha = 0.5 + 0.5 * flow;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.atan2(dy, dx));
        g.scale(p.s, p.s);
        g.strokeStyle = '#ffd0b0';
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-10, -12);
        g.lineTo(6, 0);
        g.lineTo(-10, 12);
        g.stroke();
        g.restore();
      });
    } else if (tg?.kind === 'reach') {
      // 溜め技の届く範囲：橙の点線の枠と、薄い塗り（外へ出れば届かない）
      for (const t of tg.tiles) {
        const p = at(o, u, t);
        g.globalAlpha = 0.07 + 0.07 * beat;
        g.fillStyle = '#ffb020';
        quadPath(g, p.quad(2));
        g.fill();
      }
      const r = tg.range ?? 1;
      g.globalAlpha = 0.55 + 0.35 * beat;
      g.strokeStyle = '#ffb020';
      g.lineWidth = 3;
      g.setLineDash([10, 6]);
      g.lineDashOffset = -time * 20;
      quadPath(g, rangeQuad(view, o, u, u.tx - r, u.ty - r, u.tx + r, u.ty + r, T));
      g.stroke();
      g.setLineDash([]);
    } else if (tg?.kind === 'area') {
      // 範囲技：届くマスを塗る（縁取り）
      for (const t of tg.tiles) {
        const p = at(o, u, t);
        g.globalAlpha = 0.16 + 0.12 * beat;
        g.fillStyle = '#ff4fa3';
        quadPath(g, p.quad(2));
        g.fill();
        g.globalAlpha = 0.55;
        g.strokeStyle = '#ff9fd0';
        g.lineWidth = 2;
        g.stroke();
      }
    }
    const it = u.intent;
    if (it?.kind === 'domain' && it.area) drawDomainArea(g, view, o, u, it, T, time);
    if (it?.kind === 'pincer' && it.tile) {
      // 挟み撃ち：入ってくるマス（主人公の両側）
      const p = at(o, u, it.tile);
      g.globalAlpha = 0.3 + 0.2 * beat;
      g.fillStyle = '#ff4fa3';
      quadPath(g, p.quad(4));
      g.fill();
      g.globalAlpha = 0.95;
      g.font = `900 ${Math.round(T * 0.42 * Math.min(1.2, p.s))}px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40, 0, 30, 0.9)';
      g.strokeText('挟', p.x, p.y);
      g.fillStyle = '#ffd6ec';
      g.fillText('挟', p.x, p.y);
    }
    if (it?.kind === 'cover') {
      // かばう：かばっている子と仲間を、青い線で結ぶ
      const ally = view.overlays.find((x) => x.unit.id === it.allyId);
      if (ally) {
        g.globalAlpha = 0.7;
        g.strokeStyle = '#9fe3ff';
        g.lineWidth = 3;
        g.setLineDash([6, 5]);
        g.lineDashOffset = -time * 18;
        g.beginPath();
        g.moveTo(o.x, o.y - 10);
        g.lineTo(ally.x, ally.y - 10);
        g.stroke();
        g.setLineDash([]);
      }
    }
  }
  g.restore();
}

/**
 * 構えの札（2026-11-23：前は頭のすぐ上の低い解像度の層で、名前・予告の札と重なって読みにくかった）。
 *   名前と予告の札の上に置く。左に大きな残りのターンの数字、右に名前と説明、下に返された回数のハート
 */
function drawStanceCards(g, view, B, time, scale) {
  for (const o of view.overlays) {
    const u = o.unit;
    const m = u.stanceMark ?? (u.windupMark && u.pendingSkill?.skillId === u.windupMark.skillId ? u.windupMark : null);
    if (!m || u.hp <= 0) continue;
    const beat = 0.5 + 0.5 * Math.sin(time * (m.warn ? 9 : 4) + u.id);
    const cy = o.y - (o.h ?? B.tile.spriteH) - 50 + (o.ly ?? 0) - (u.elite ? 16 : 0) - (u.intent ? 44 : 0) - 30;
    const warnCol = '#ff3d6e';
    const col = m.warn ? warnCol : m.color;
    const line1 = m.title;
    const line2 = m.warn ? 'いま叩くと、返される！' : m.sub;
    g.save();
    g.translate(o.x, cy);
    g.scale(scale, scale);
    g.font = `bold 14px ${B.ui.fontFamily}`;
    const tw = Math.max(g.measureText(line1).width, (g.font = `bold 12px ${B.ui.fontFamily}`, g.measureText(line2).width));
    const hasLeft = m.left != null;
    const w = tw + (hasLeft ? 52 : 24);
    const h = m.max ? 50 : 40;
    g.fillStyle = 'rgba(30, 10, 50, 0.9)';
    g.strokeStyle = col;
    g.lineWidth = 2;
    g.shadowColor = col;
    g.shadowBlur = 6 + 8 * beat;
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, 10);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    let tx = 0;
    if (hasLeft) {
      // 残りのターン：大きな数字の丸
      const cx = -w / 2 + 22;
      g.fillStyle = col;
      g.beginPath();
      g.arc(cx, 0, 15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.font = `bold 18px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(m.left), cx, 1);
      tx = 14;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#e8dcff';
    g.font = `bold 14px ${B.ui.fontFamily}`;
    g.fillText(hasLeft ? `${line1}（あと ${m.left} ターン）` : line1, tx, m.max ? -13 : -8);
    g.fillStyle = m.warn ? '#ff8fae' : '#ffd6ec';
    g.font = `bold 12px ${B.ui.fontFamily}`;
    g.fillText(line2, tx, m.max ? 3 : 9);
    if (m.max) {
      for (let i = 0; i < m.max; i++) {
        g.fillStyle = i < m.count ? '#ff4fa3' : 'rgba(255,255,255,0.3)';
        g.font = `12px ${B.ui.fontFamily}`;
        g.fillText('♥', tx + (i - (m.max - 1) / 2) * 14, 17);
      }
    }
    g.restore();
  }
}

// 見せつけ返しの構え（battle/combatCounter.js）：正面から叩こうとすると、手が止まる。背後から・離れてなら来ない
function drawCounterMarks(g, view, B, time, scale) {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const o of view.overlays) if (o.unit.timed && o.unit.hp > 0) drawTimedMark(g, o, o.unit, B, time, scale);
  for (const o of view.overlays) if (o.unit.loan && o.unit.hp > 0) drawLoanMark(g, o, o.unit, B, scale);
  for (const o of view.overlays) {
    const u = o.unit;
    if (!u.counterReady || u.hp <= 0 || u.bonding) continue;
    const cx = o.x;
    const cy = o.y - (o.h ?? B.tile.spriteH) - 50 + (o.ly ?? 0) - (u.elite ? 16 : 0) - (u.intent ? 44 : 0);   // 構えた子は予告を出さないので、ふだんは予告の札の位置
    const beat = 0.5 + 0.5 * Math.sin(time * 5 + u.id);
    g.save();
    g.translate(cx, cy);
    g.scale(scale, scale);
    g.font = `bold 12px ${B.ui.fontFamily}`;
    const text = '見せつけ返し';
    const w = g.measureText(text).width + 34;
    g.fillStyle = 'rgba(60, 0, 36, 0.85)';
    g.strokeStyle = '#ff4fa3';
    g.lineWidth = 1.6;
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = 6 + 8 * beat;
    g.beginPath();
    g.roundRect(-w / 2, -10, w, 20, 10);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    // 目のしるし（まつげ＋ハートの瞳）
    const ex = -w / 2 + 14;
    g.strokeStyle = '#ffd6ec';
    g.lineWidth = 1.4;
    g.beginPath();
    g.ellipse(ex, 0, 8, 4.5, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ff4fa3';
    heartPath(g, ex, -0.5, 2.6 + 0.6 * beat);
    g.fill();
    g.fillStyle = '#ffd6ec';
    g.fillText(text, 8, 1);
    g.restore();
  }
  g.restore();
}

// 時限の印：届く範囲の輪（足元）と、頭上の「あと N ターン」
function drawTimedMark(g, o, u, B, time, scale) {
  const T = B.tile.size;
  const t = u.timed;
  const urgent = (t.left ?? 1) <= 1;
  const beat = 0.5 + 0.5 * Math.sin(time * (urgent ? 7 : 3) + u.id);
  g.save();
  // 足元の輪：この範囲にいると、発動したときに当たる
  g.translate(o.x, o.y - 6);
  g.scale(1, 0.5);
  g.setLineDash([10, 8]);
  g.lineDashOffset = -time * 20;
  g.strokeStyle = urgent ? `rgba(255, 60, 140, ${(0.6 + 0.35 * beat).toFixed(3)})` : `rgba(255, 150, 210, ${(0.35 + 0.25 * beat).toFixed(3)})`;
  g.lineWidth = urgent ? 4 : 3;
  g.beginPath();
  g.arc(0, 0, (t.radius + 0.5) * T, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  // 頭上の札
  const cx = o.x;
  const cy = o.y - (o.h ?? B.tile.spriteH) - 50 + (o.ly ?? 0) - (u.elite ? 16 : 0) - (u.intent ? 44 : 0) - (u.counterReady ? 26 : 0);
  g.save();
  g.translate(cx, cy);
  g.scale(scale, scale);
  g.font = `bold 12px ${B.ui.fontFamily}`;
  const text = `◷ 時限 あと${t.left ?? '?'}ターン`;
  const w = g.measureText(text).width + 18;
  g.fillStyle = 'rgba(50, 0, 30, 0.85)';
  g.strokeStyle = urgent ? '#ff3c8c' : '#ff9fd0';
  g.lineWidth = 1.6;
  g.beginPath();
  g.roundRect(-w / 2, -10, w, 20, 10);
  g.fill();
  g.stroke();
  g.fillStyle = urgent ? '#ffd6ec' : '#ffe9f4';
  g.fillText(text, 0, 1);
  g.restore();
}

// 貸し付け：頭上に「貸し MP N あと N ターン」
function drawLoanMark(g, o, u, B, scale) {
  const cy = o.y - (o.h ?? B.tile.spriteH) - 50 + (o.ly ?? 0) - (u.elite ? 16 : 0) - (u.intent ? 44 : 0) - (u.counterReady ? 26 : 0) - (u.timed ? 26 : 0);
  g.save();
  g.translate(o.x, cy);
  g.scale(scale, scale);
  g.font = `bold 12px ${B.ui.fontFamily}`;
  const text = `¥ 貸し我慢 ${u.loan.amount}　あと${u.loan.left ?? '?'}ターン`;
  const w = g.measureText(text).width + 18;
  g.fillStyle = 'rgba(40, 20, 0, 0.85)';
  g.strokeStyle = (u.loan.left ?? 1) <= 1 ? '#ffb020' : '#ffd36b';
  g.lineWidth = 1.6;
  g.beginPath();
  g.roundRect(-w / 2, -10, w, 20, 10);
  g.fill();
  g.stroke();
  g.fillStyle = '#fff0c8';
  g.fillText(text, 0, 1);
  g.restore();
}

// 誘いの印：敵の目の前のマス。自分から乗ると、強く食らう
function drawLureMark(g, view, o, u, it, B, time, scale) {
  const T = B.tile.size;
  const tp = tileAt(view, o, u, it.mark, T);   // 2026-12-10：実際のマップのマスに合わせる（遠近で写したマスの四隅）
  const x = tp.x;
  const y = tp.y;
  const ks = Math.min(1.2, tp.s);
  const fin = it.kind === 'finisher';
  const combo = it.kind === 'combo';
  const color = fin ? '#ffd36b' : combo ? '#ff4fa3' : '#ff7ac8';
  const p = 0.5 + 0.5 * Math.sin(time * 5);
  g.save();
  // 床のマス（そのマスの形のまま塗って、点線でふち取る）
  g.globalAlpha = 0.3 + 0.22 * p;
  g.fillStyle = color;
  quadPath(g, tp.quad(4));
  g.fill();
  g.globalAlpha = 0.9;
  g.strokeStyle = it.volunteered ? '#ffffff' : color;
  g.lineWidth = 2.5;
  g.setLineDash([6, 4]);
  g.lineDashOffset = -time * 20;
  quadPath(g, tp.quad(2));
  g.stroke();
  g.setLineDash([]);
  // 浮かぶハート（必殺技は星つき）
  const s = 9 * (1 + 0.12 * p);
  g.globalAlpha = 1;
  g.shadowColor = color;
  g.shadowBlur = 12;
  g.fillStyle = color;
  heartPath(g, x, y - (14 + 4 * p) * ks, s * ks);
  g.fill();
  g.shadowBlur = 0;
  // ひとこと
  g.font = `bold ${Math.round(11 * scale)}px ${B.ui.fontFamily}`;
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  const t = it.volunteered ? '自分から……♡' : fin ? '乗ると：自分から食らう' : combo ? '乗ると：二人の間に飛び込む' : '乗ると：お尻に飛び込む';
  const ty = y + T * 0.5 * ks + 10;   // マスのすぐ下
  g.strokeText(t, x, ty);
  g.fillStyle = it.volunteered ? '#ffffff' : color;
  g.fillText(t, x, ty);
  g.restore();
}

function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x, y - s * 0.2, x - s, y - s * 0.2, x - s, y + s * 0.25);
  g.bezierCurveTo(x - s, y + s * 0.7, x, y + s * 0.95, x, y + s * 1.15);
  g.bezierCurveTo(x, y + s * 0.95, x + s, y + s * 0.7, x + s, y + s * 0.25);
  g.bezierCurveTo(x + s, y - s * 0.2, x, y - s * 0.2, x, y + s * 0.35);
  g.closePath();
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {{overlays: {unit, x, y}[]}} view DungeonView（overlays は各敵の足元の画面座標）
 * @param {object} B
 * @param {number} time
 * @param {(u) => string} [nameOf] 技名（予告に添える）
 * @param {number} [scale]
 */
export function drawIntentBadges(g, view, B, time, nameOf = null, scale = 1) {
  drawGroundTelegraphs(g, view, B, time);
  drawCounterMarks(g, view, B, time, scale);
  drawStanceCards(g, view, B, time, scale);   // 構えの札（お尻お姉さん・強い技の予告）
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const o of view.overlays) {
    const u = o.unit;
    const it = u.intent;
    if (!it || it.casting || u.hp <= 0 || u.bonding) continue;
    if (it.kind === 'move' && !it.showMove && B.intent.hideMove) continue;   // 2026-12-10：ただ近づくだけは出さない。回り込む・待ち伏せなど、接近と違う動き（showMove）は出す
    let st = INTENT_STYLE[it.kind];
    if (!st) continue;
    if (it.color) st = { ...st, color: it.color };
    const sk = !it.label && it.skillId && (it.kind === 'special' || it.kind === 'ranged') ? skillKindOf(it.skillId) : null;
    if (sk && KIND_BADGE.has(sk.id)) st = { ...st, label: sk.label, color: sk.color, heart: sk.id === 'barrier' || sk.id === 'seal' || st.heart };   // 技の種類（2026-12-01）
    const big = it.kind === 'bind' || it.kind === 'tempt' || it.kind === 'showOff' || it.kind === 'ultimate' || it.kind === 'mockRub' || it.kind === 'mockRubPartner' || it.kind === 'finisher' || it.kind === 'backTease' || it.kind === 'combo' || it.kind === 'comboPartner' || it.kind === 'unite' || it.kind === 'pincer' || it.kind === 'chargeUp' || DOMAIN_KINDS.has(it.kind);
    const pulse = big ? 1 + 0.06 * Math.sin(time * 6 + (o.x % 7)) : 1;
    const k = scale * pulse;
    let sub = nameOf && (it.kind === 'tempt' || it.kind === 'finisher' || it.kind === 'backTease' || it.kind === 'ultimate' || it.kind === 'special' || it.kind === 'ranged' || it.kind === 'bind') ? nameOf(u) : '';
    // 経験値の気配を感じ取っている子（焦らす・集まる）
    if (it.kind === 'backTease') sub = it.volunteered ? '♡ 背中を向けた……後ろから来る' : `背中を向けると強く：${sub}`;
    if (it.kind === 'combo') sub = it.volunteered ? '♡ 二人の間に入った……' : `${it.unique ? '固有・' : ''}${it.comboName}（印に乗ると強く）`;
    if (it.kind === 'comboPartner' || it.kind === 'unite') sub = it.comboName ?? '';
    if ((it.kind === 'mockRub' || it.kind === 'mockRubPartner') && it.partnerName) sub = `${it.partnerName}と、目の前で`;
    if (u.sensing) sub = u.sensing === 'pack' ? '♡ 目配せして集まっている' : (sub ? '♡ 焦らしながら ' + sub : '♡ 感じ取って、焦らしている');
    // 受けても果てない技：（焦らし）。果てる技は、そのまま（拘束の予告は変えない）
    if (it.feint) sub = '……？';   // 偽りの予告：様子見のはずが、何か企んでいる（見破る手がかり）
    if (it.sub) sub = it.sub;   // 予告ごとの説明（こぼれ連鎖の大技 など）
    if (it.kind === 'chargeUp') sub = `「${nameOf ? nameOf(u) : ''}」${it.step ? `溜め ${it.step}/${it.of}` : '溜めはじめ'}（叩いて崩す。離れても、詰め寄ってくる）`;
    if (it.kind === 'callAllies' || it.kind === 'primp') sub = 'この番に叩けば、止められる';
    if (it.kind === 'cover') sub = `${it.allyName ?? '仲間'}を、かばう`;
    if (it.kind === 'pincer') sub = '両側から挟まれる';
    if (it.kind === 'flee') sub = '逃げきられると、回復される';
    if ((it.kind === 'carry' || it.kind === 'bell' || it.kind === 'slimeCurse' || it.kind === 'push' || it.kind === 'dive' || it.kind === 'doll' || it.kind === 'shrinkOrb' || it.kind === 'ritual') && it.sub) sub = it.sub;
    if (u.telegraph?.sure) sub = sub ? `${sub}（溜めて当てる：逃げても外れない）` : '溜めて当てる：逃げても外れない';   // 2026-11-30：大技
    else if (u.telegraph?.kind === 'path') sub = sub ? `${sub}（矢印から外れれば空振り）` : '矢印から外れれば空振り';
    else if (u.telegraph?.kind === 'area') sub = sub ? `${sub}（塗られたマスの外へ）` : '塗られたマスの外へ出れば外れる';
    if (it.tasteEdge) sub = `♡ 好み：まだ薄い（濃くなるまで焦らす）${sub ? `　${sub}` : ''}`;
    let base = it.label ?? (it.edge ? `${st.label}（焦らし）` : it.toLimit ? `${st.label}（限界へ）` : st.label);   // 限界へ（2026-12-01）：尽きても果てず、限界に入る
    if (it.finish) base = `${it.label ?? st.label}（受けると、果てる）`;   // 限界のとどめ（2026-12-22）：連携・最上位技
    if (!it.label && it.kind === 'bind' && it.skillId && isSpillBind(it.skillId)) base = 'こぼれ拘束';   // 2026-11-29：こぼれ拘束は、名前で
    else if (!it.label && it.skillId && (it.spill || isSpillSkill(it.skillId))) base = `${base}（こぼれ）`;   // こぼれ技（2026-11-29）：経験値・能力がこぼれる
    const text = it.pending ? `${base}（構え）` : base;
    if (it.mark) drawLureMark(g, view, o, u, it, B, time, scale);
    const cx = o.x;
    const cy = o.y - (o.h ?? B.tile.spriteH) - 50 + (o.ly ?? 0) - (u.elite ? 16 : 0);   // 名前の札と一緒に、重ならないようにずらす
    g.save();
    g.translate(cx, cy);
    g.scale(k, k);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    const tw = g.measureText(text).width;
    const w = tw + (st.heart ? 30 : 16);
    const h = 22;
    // 札
    g.fillStyle = 'rgba(20, 6, 22, 0.82)';
    g.strokeStyle = st.color;
    g.lineWidth = big ? 2 : 1.2;
    if (big) { g.shadowColor = st.color; g.shadowBlur = 10; }
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, 11);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    // ハート
    let tx = 0;
    if (st.heart) {
      g.fillStyle = st.color;
      heartPath(g, -w / 2 + 13, -6, 5.5);
      g.fill();
      tx = 7;
    }
    g.fillStyle = st.color;
    g.fillText(text, tx, 1);
    // 技名（小さく）
    if (sub) {
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.strokeText(sub, 0, -h / 2 - 9);
      g.fillStyle = '#ffe3f2';
      g.fillText(sub, 0, -h / 2 - 9);
    }
    g.restore();
  }
  g.restore();
}
