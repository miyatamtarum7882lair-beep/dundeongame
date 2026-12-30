// File: src/ui/domainPlanCard.js
// 図鑑の「蜜室」のカード（2026-12-31。docs/girl-domains.md「間取り」）：蜜室のスキルウェブを、部屋の見取り図で見せる
//   その子の蜜室の床（ui/domain/floors.js）を下じきに、3×3 の部屋。ふえた部屋は明るく、名前と効き目。次にふえる部屋は、下から明るくなっていく（あと何回分か）。まだの部屋は暗い
//   ふえた部屋どうしは戸口でつながり、まだの部屋との間は壁。見れば分かるので、文は部屋の中の 2 行だけ。決まりは「？」に
import { card, el } from './uiKit.js';
import { DOMAIN_TRAITS, girlDomainOf } from '../data/girlDomains.js';
import { themeOf } from '../data/enemyThemes.js';
import { planView } from '../battle/domainPlan.js';
import { lookOfZone } from './domain/looks.js';
import { floorSheet } from './domain/floors.js';
import { heart } from './domain/kit.js';

const W = 372, H = 270, GOLD = '#ffd36b';
const HELP = '蜜室の中で負けるほど、部屋がふえる。次に開いたときから効く。\n\n下の段：捕まる・自分から入る\n左右：経験値をこぼす\n上の段：果てる\n\n8 部屋そろうと、効き目がもう 1 つ。';

/** 蜜室のカード。knows：いま、蜜室を開ける子か（水の都の 15 人・魔性の子） */
export function buildPlanCard({ p, B, id, born = false, knows = true }) {
  const D = girlDomainOf(id), V = planView(p, id, B);
  const box = card(`蜜室「${D.name}」　${V.open} / ${V.total}`, { compact: true, help: HELP });
  const cv = el('canvas', '', { width: '100%', height: 'auto', aspectRatio: `${W} / ${H}`, display: 'block', borderRadius: '10px' }), k = 2;
  cv.width = W * k; cv.height = H * k;
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', V.rooms.map((r) => `${r.name}：${r.open ? r.effect : 'まだ'}`).join('、'));
  const g = cv.getContext('2d');
  g.scale(k, k);
  drawPlan(g, id, D, V, B.ui.fontFamily);
  box.append(cv);
  const list = el('div', '', { display: 'flex', flexWrap: 'wrap', gap: '2px 12px', fontSize: '12px', color: '#e6d8ea', marginTop: '6px' });
  if (!knows && !born) list.append(el('span', '魔性になると使う', { color: '#cbbbd0' }));
  for (const t of D.traits) list.append(el('span', `♥ ${DOMAIN_TRAITS[t].label}`));
  if (V.full) list.append(el('span', `♥ ${DOMAIN_TRAITS[V.extra].label}`, { color: GOLD }));
  box.append(list);
  return box;
}

function drawPlan(g, id, D, V, font) {
  const th = themeOf(id), P = lookOfZone({ look: D.look, tone: D.tone, color: th.main, glow: th.glow }), cw = W / 3, ch = H / 3, T = 7;
  const at = (x, y) => (x === 1 && y === 1 ? { open: true, center: true } : V.rooms.find((r) => r.x === x && r.y === y));
  g.imageSmoothingQuality = 'high';
  g.drawImage(floorSheet(P, 9, [], []), 0, 0, W, H);
  const text = (s, x, y, size, col, bold = true) => {
    g.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 4; g.strokeStyle = 'rgba(16,5,22,0.92)';
    g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y);
  };
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
    const r = at(x, y), x0 = x * cw, y0 = y * ch;
    if (r.open) { g.fillStyle = 'rgba(14,4,20,0.26)'; g.fillRect(x0, y0, cw, ch); continue; }   // 字が読めるだけ、うすく沈める
    const lit = ch * (r.next ? 0.12 + 0.88 * r.k : 0) * (r.next && r.k <= 0 ? 0 : 1);   // 次にふえる部屋：たまった分だけ、下から明るい
    g.fillStyle = 'rgba(14,5,20,0.88)'; g.fillRect(x0, y0, cw, ch - lit);
    if (lit > 0) { g.fillStyle = 'rgba(14,5,20,0.56)'; g.fillRect(x0, y0 + ch - lit, cw, lit); }
  }
  // 壁：外まわりと、部屋の間。ふえた部屋どうしの間には、戸口をあける
  const wall = (x0, y0, x1, y1, gap) => {
    const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len, d = gap ? 17 : 0, m = len / 2;
    for (const [a, b] of d ? [[0, m - d], [m + d, len]] : [[0, len]]) for (const [w, col] of [[T, 'rgba(12,4,18,0.95)'], [T - 3, V.full ? GOLD : P.trim]]) {
      g.beginPath(); g.moveTo(x0 + ux * a, y0 + uy * a); g.lineTo(x0 + ux * b, y0 + uy * b);
      g.lineCap = 'butt'; g.lineWidth = w; g.strokeStyle = col; g.globalAlpha = w === T ? 1 : 0.85; g.stroke(); g.globalAlpha = 1;
    }
  };
  for (let y = 0; y < 3; y++) for (const x of [1, 2]) wall(x * cw, y * ch, x * cw, (y + 1) * ch, at(x - 1, y).open && at(x, y).open);
  for (const y of [1, 2]) for (let x = 0; x < 3; x++) wall(x * cw, y * ch, (x + 1) * cw, y * ch, at(x, y - 1).open && at(x, y).open);
  const e = T / 2;
  wall(e, 0, e, H, false); wall(W - e, 0, W - e, H, false); wall(0, e, W, e, false);
  wall(0, H - e, W, H - e, V.rows.door.n > 0);   // 玄関
  for (const r of V.rooms) {
    const x = (r.x + 0.5) * cw, y = (r.y + 0.5) * ch;
    if (r.open) { text(r.name, x, y - 9, 13, '#ffffff'); text(r.effect, x, y + 11, 11, '#ffe0ee'); }
    else if (r.next) { text(r.name, x, y - 9, 13, '#cdb8d6'); text(`あと ${r.left} 回`, x, y + 11, 11, '#cdb8d6'); }
    else text(r.name, x, y, 12, '#75647f', false);
  }
  const s = 25, y = H / 2 + 4;
  heart(g, W / 2, y, s, V.full ? GOLD : th.main, '#ffffff', 2.5);
}
