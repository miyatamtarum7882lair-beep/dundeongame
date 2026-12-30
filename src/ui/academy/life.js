// File: src/ui/academy/life.js
// 学園の、立っている小さな物と、動く物（2026-12-31）
//   前は、フラスコ・鍋・読書灯が、机の天板に「真上から見た絵」で描いてあるだけで、立っていなかった。部屋の中で動く物も、ほとんど無かった
//   立つ物（1 行ごと。GPU の面）：窓のカーテン・体育館の舞台の赤い幕・保健室の仕切りの布（すそが、5 秒前後でゆっくりゆれる）、
//     理科室のフラスコと試験管と蛇口、調理場の鍋、図書館の緑の笠の灯り、生徒会長の机のランプと赤い椅子（絵だけ。通れる所は変わらない）、柱時計
//   宙の物（2D）：フラスコの泡・鍋と紅茶の湯気・蛇口のしずくと、流しに広がる輪／池：浮いた花びら・鯉の輪
//   灯り：academyLamps（ui/lampSources.js から）。机の灯りのほか、夕焼けの校庭の照明塔・浜の杭の提灯・教室棟の中庭に落ちる空の明るさ。どこに何があるかは、机の天板の絵（./caps.js）と同じ種で決める
import { canMake } from '../../core/util.js';
import { art } from '../dungeonRealism.js';
import { hash } from '../cellHash.js';
import { glQuad, glSceneActive } from '../glScene.js';
import { domainCovers } from '../domain/cover.js';
import { decoHeart } from '../drawKit.js';
import { persp } from '../perspective.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { floorKind, frontWall, outWindow, wallSpec, zoneAt } from './rooms.js';

const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

// ---------------- 表 ----------------
/** 窓の布：cols 明るい所・ひだの影、rail 棒、share 窓のうちの割合、amp すそのゆれ（ドット）・per 1 回の秒 */
const CLOTH = {
  school: { cols: ['#fdf9f0', '#d9ccb8'], rail: '#b8a68a', share: 0.7, amp: 4.2, per: 5 },
  clinic: { cols: ['#eefaf6', '#b9d9d2'], rail: '#aab4bc', share: 0.8, amp: 3.4, per: 5.5 },
  dorm: { cols: ['#ffdbe6', '#e79ab6'], rail: '#b98a64', share: 1, amp: 3.4, per: 5 },
  library: { cols: ['#8a3a48', '#5a2030'], rail: '#c39a4e', share: 0.7, amp: 1.8, per: 6 },
  council: { cols: ['#a8284c', '#6a1430'], rail: '#d8b04a', share: 1, amp: 1.8, per: 6.4 },
  dining: { cols: ['#fff2da', '#e6b98a'], rail: '#8f5a30', share: 0.7, amp: 2.6, per: 5.4 }
};
/** 高さのある物の寸法（ドット）：w 幅・h 高さ・at マスの中の場所（足もと） */
const SIZE = { flask: [15, 26], tubes: [30, 21], tap: [12, 17], pot: [40, 24], read: [26, 25], pres: [22, 34], ward: [44, 86], chair: [58, 104], gclock: [44, 128] };
const TOP = { [DECO.TDESK]: 0.46, [DECO.PRESDESK]: 0.52 };   // 机の天板の高さ（マスに対する割合。academy3d.js の ACADEMY_FURN と同じ）
const LIQUID = ['#ff7fb0', '#b792ff', '#ff9fc8', '#7fd6f0'];
const LAMP = { read: { h: 14, r: 1.9, col: '255,226,150', i: 0.62, glow: 0.09 }, pres: { h: 22, r: 2.5, col: '255,206,150', i: 0.8, glow: 0.12 }, flask: { h: 8, r: 0.8, col: '255,150,200', i: 0.16, glow: 0.02 },
  sky: { h: 0, r: 2.8, col: '255,224,190', i: 0.5, glow: 0.03 },   // 中庭に落ちる、空の明るさ
  tube: { h: 0, r: 2.3, col: '255,244,226', i: 0.3, glow: 0.012 },   // 天井の灯り（廊下のまん中・保健室と理科室の部屋）
  floodlight: { h: 208, r: 3.4, col: '255,244,220', i: 0.5, glow: 0.035, eve: true }, pier: { h: 50, r: 1.9, col: '255,200,140', i: 0.52, glow: 0.07, eve: true } };   // 柱の灯り（eve：日が傾いてから。明るいうちは、ともさない）
const MAX_LAMPS = 12;   // 主人公に近い順に、ここまで（きわの灯りは、なめらかに弱める）

// ---------------- 何がどこにあるか（地図ごとに 1 回） ----------------
const lists = new WeakMap();
function itemsOf(map) {
  let L = lists.get(map);
  if (L) return L;
  L = { rows: new Map(), lamps: [], air: [] };
  lists.set(map, L);
  const T0 = map.terrain, put = (o) => { if (!L.rows.has(o.y)) L.rows.set(o.y, []); L.rows.get(o.y).push(o); return o; };
  const dAt = (x, y) => (x >= 0 && y >= 0 && x < map.w && y < map.h ? map.deco[y * map.w + x] : -1);
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    const i = y * map.w + x, d = map.deco[i];
    if (T0 === 'classWing' && x % 3 === 0 && y && y < map.h - 1 && [-1, 0, 1].every((k) => floorKind(map, x, y + k) === DECO.GRAVEL)) L.lamps.push({ t: 'sky', x, y, i, fx: 0.5, fy: 0.5, top: 0, u: 0 });
    if (map.tiles[i] !== TILE.WALL) continue;
    const q = hash(x, y, 1070), at = (t, fx, fy, top = 0) => put({ t, x, y, i, fx, fy, top, v: Math.floor(hash(x, y, 1701) * 4), u: hash(y, x, 1702) });
    if (!d && y + 1 < map.h && map.tiles[i + map.w] !== TILE.WALL) {
      const W = outWindow(map, T0, x, y), C = W && CLOTH[W.kind];
      if (C && hash(x, y, 1703) < C.share) put({ t: 'drape', x, y, i, W, C, v: Math.floor(hash(x, y, 1704) * 3), u: hash(y, x, 1702) });
      if (T0 === 'gymField' && floorKind(map, x, y + 1) === DECO.EBUTAI && wallSpec(map, T0, x, y)) put({ t: 'stage', x, y, i });
    } else if (d === DECO.TDESK) {
      const z = zoneAt(map, x, y);
      if (T0 === 'clinicLab' && z === 'lab') {
        if (q < 0.45) { const o = at('flask', 0.4, 0.62, TOP[d]); L.air.push(o); if (o.u < 0.5) L.lamps.push(o); }
        else if (q < 0.7) L.air.push(at('tap', 0.5, 0.26, TOP[d]));
        else at('tubes', 0.5, 0.54, TOP[d]);
      } else if (T0 === 'canteen' && z === 'kitchen') { if (q >= 0.4 && q < 0.7) L.air.push(at('pot', 0.5, 0.62, TOP[d])); }
      else if (T0 === 'bookMusic') { if (q >= 0.55 && q < 0.8) L.lamps.push(at('read', 0.5, 0.5, TOP[d])); }
      else if (T0 === 'councilRoom' && z !== 'staff' && q < 0.6) L.air.push({ t: 'tea', x, y, i, fx: 0.36, fy: 0.5, top: TOP[d], u: hash(y, x, 1702) });
    } else if (d === DECO.PRESDESK && (dAt(x - 1, y) !== d || dAt(x + 1, y) !== d)) L.lamps.push(at('pres', dAt(x - 1, y) !== d ? 0.34 : 0.66, 0.5, TOP[d]));
    else if (d === DECO.PRESDESK && dAt(x - 2, y) === d && dAt(x + 2, y) === d) put({ t: 'chair', x, y: y - 1, i, fx: 0.5, fy: 0.95, top: 0, v: 0, u: 0 });   // 1 つ奥の行に：机が、足もとを隠す
    else if (d === DECO.SICKBED && hash(x, y, 1705) < 0.62) at('ward', 0.5, 0.03);
  }
  for (const c of map.columns?.values() ?? []) if (LAMP[c.style]) {   // 校庭の照明塔（芝のほうを照らす）・浜のもやい杭
    const to = c.style === 'floodlight' ? [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([a, b]) => { const d = dAt(c.x + a * 3, c.y + b * 3); return d === DECO.MOSS || d === DECO.GROUND; }) : null;
    L.lamps.push({ t: c.style, x: c.x, y: c.y, i: c.y * map.w + c.x, fx: 0.5, fy: 0.5, top: 0, gx: (to?.[0] ?? 0) * 1.5, gy: (to?.[1] ?? 0) * 1.5, u: hash(c.y, c.x, 1702) });
  }
  if (T0 === 'classWing' || T0 === 'clinicLab') {
    const tube = (x, y) => L.lamps.push({ t: 'tube', x, y, i: y * map.w + x, fx: 0.5, fy: 0.5, top: 0, u: 0 }), hall = (x, y) => floorKind(map, x, y) === DECO.HALLWAY;
    for (let y = 2; y < map.h - 2; y++) for (let x = 2; x < map.w - 2; x++) {   // 幅 3 マスの廊下の、まん中の列にだけ
      if (!hall(x, y)) continue;
      if (x % 5 === 2 && hall(x, y - 1) && hall(x, y + 1) && !hall(x, y - 2) && !hall(x, y + 2)) tube(x, y);
      else if (y % 4 === 2 && hall(x - 1, y) && hall(x + 1, y) && !hall(x - 2, y) && !hall(x + 2, y)) tube(x, y);
    }
    if (T0 === 'clinicLab') for (const z of map.district?.zones ?? []) for (let y = z.y + 2; y < z.y + z.h - 1; y += 4) for (let x = z.x + 2; x < z.x + z.w - 1; x += 5) if (floorKind(map, x, y) >= 0) tube(x, y);
  }
  const S = T0 === 'councilRoom' ? map.bossSpot : null;
  if (S) {   // 生徒会室の柱時計（時計の音の、もと）：北の壁の、会長の席に近い、無地の所
    let b = null;
    for (let y = S.y - 7; y <= S.y - 5; y++) for (let x = S.x - 10; x <= S.x + 10; x++) {
      const i = y * map.w + x, far = Math.abs(x - S.x);
      if (y < 1 || x < 1 || x >= map.w - 1 || far < 2 || map.tiles[i] !== TILE.WALL || map.deco[i] || map.tiles[i + map.w] === TILE.WALL || wallSpec(map, T0, x, y)?.item !== '' || (b && far >= b.far)) continue;
      b = { t: 'gclock', x, y, i, fx: 0.5, fy: 1.05, top: 0, v: 0, u: 0, far };
    }
    if (b) put(b);
  }
  return L;
}

// ---------------- 絵 ----------------
/** 布 1 枚（w×96）：縦のひだ・上の輪・すその縫い目 */
const clothArt = (id, cols, w, trim = null) => art(`acaCloth:${id}:${w}`, w, 96, (g) => {
  box(g, cols[0], 0, 0, w, 96);
  const n = Math.max(2, Math.round(w / 5)), s = w / n;
  for (let k = 0; k < n; k++) {
    const gr = g.createLinearGradient(k * s, 0, k * s + s, 0);
    gr.addColorStop(0, cols[1]); gr.addColorStop(0.42, 'rgba(255,255,255,0.16)'); gr.addColorStop(0.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, cols[1]);
    g.fillStyle = gr; g.fillRect(k * s, 0, s, 96);
  }
  box(g, 'rgba(0,0,0,0.20)', 0, 0, w, 3);
  if (trim) { box(g, trim, 0, 88, w, 3); box(g, 'rgba(255,240,200,0.6)', 0, 88, w, 1); } else box(g, 'rgba(255,255,255,0.5)', 0, 91, w, 1.4);
});
/** 舞台の上の、垂れ布（金のふさ） */
const valance = () => art('acaValance', 64, 34, (g) => {
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(64, 24); g.quadraticCurveTo(48, 37, 32, 24); g.quadraticCurveTo(16, 37, 0, 24); g.fill();
  const gr = g.createLinearGradient(0, 0, 0, 30); gr.addColorStop(0, '#8c1634'); gr.addColorStop(0.5, '#c43058'); gr.addColorStop(1, '#8c1634');
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(64, 20); g.quadraticCurveTo(48, 33, 32, 20); g.quadraticCurveTo(16, 33, 0, 20); g.fill();
  g.strokeStyle = '#ffd98a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 20); g.quadraticCurveTo(16, 33, 32, 20); g.quadraticCurveTo(48, 33, 64, 20); g.stroke();
  box(g, '#e8bc5a', 0, 0, 64, 2.4);
  for (const x of [16, 48]) decoHeart(g, x, 12, 4, '#ffd98a');
});
const PAINT = {
  flask(g, w, h, v) {   // 三角フラスコ
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(w / 2 + 1, h - 1.6, w * 0.46, 1.8, 0, 0, Math.PI * 2); g.fill();
    const body = (y, k) => { g.beginPath(); g.moveTo(w / 2 - 2 - k * 0, y); g.lineTo(w / 2 + 2, y); g.lineTo(w - 1, h - 3); g.quadraticCurveTo(w - 1, h - 1, w - 3, h - 1); g.lineTo(3, h - 1); g.quadraticCurveTo(1, h - 1, 1, h - 3); g.closePath(); };
    g.fillStyle = 'rgba(224,244,255,0.46)'; body(7, 0); g.fill(); box(g, 'rgba(224,244,255,0.6)', w / 2 - 2, 1, 4, 8);
    g.save(); body(7, 0); g.clip(); box(g, LIQUID[v], 0, h * 0.56, w, h); box(g, 'rgba(255,255,255,0.5)', 0, h * 0.56, w, 1.4); box(g, 'rgba(255,255,255,0.28)', 3, h * 0.62, 2, h * 0.28); g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1; body(7, 0); g.stroke(); box(g, '#ffffff', w / 2 - 3, 0, 6, 1.6);
  },
  tubes(g, w, h, v) {   // 試験管立て
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(w / 2 + 1, h - 1.4, w * 0.48, 1.7, 0, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 4; k++) { const x = 4 + k * 6.4; box(g, 'rgba(226,244,255,0.55)', x, 1, 3.6, h - 5); box(g, LIQUID[(k + v) % 4], x, 7 + ((k * 5 + v * 3) % 5), 3.6, h - 12 - ((k * 5 + v * 3) % 5)); box(g, 'rgba(255,255,255,0.75)', x, 1, 1, h - 6); }
    box(g, '#9a7348', 0, 8, w, 2.6); box(g, '#c39a66', 0, 8, w, 0.9); box(g, '#9a7348', 0, h - 4, w, 3); box(g, '#7a5836', 0, 8, 2, h - 6); box(g, '#7a5836', w - 2, 8, 2, h - 6);
  },
  tap(g, w, h) {   // 蛇口（先は、手前へ曲がる）
    g.strokeStyle = '#7c8694'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.quadraticCurveTo(w / 2, 2, w / 2 + 2.6, 2.4); g.stroke();
    g.strokeStyle = '#e8eef4'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(w / 2 - 0.8, h); g.lineTo(w / 2 - 0.8, 6); g.stroke();
    box(g, '#c8d0da', w / 2 - 5, h - 6, 10, 2.4); box(g, '#ff8fb8', w / 2 - 6, h - 7, 3, 4); box(g, '#8fb8ff', w / 2 + 3, h - 7, 3, 4);
  },
  pot(g, w, h) {   // 両手鍋。ふたは、少しずれている
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(w / 2, h - 2, w * 0.44, 2.4, 0, 0, Math.PI * 2); g.fill();
    const gr = g.createLinearGradient(4, 0, w - 4, 0); gr.addColorStop(0, '#7c8290'); gr.addColorStop(0.3, '#e6eaf0'); gr.addColorStop(0.62, '#aab0bc'); gr.addColorStop(1, '#6a707e');
    g.fillStyle = gr; g.beginPath(); g.moveTo(5, 9); g.lineTo(w - 5, 9); g.lineTo(w - 6, h - 4); g.quadraticCurveTo(w / 2, h, 6, h - 4); g.fill();
    box(g, '#555b68', 0, 11, 6, 3); box(g, '#555b68', w - 6, 11, 6, 3);
    g.save(); g.translate(w / 2 + 2, 8); g.rotate(-0.07); g.fillStyle = '#c4cad4'; g.beginPath(); g.ellipse(0, 0, w * 0.4, 4.2, 0, Math.PI, 0); g.fill(); box(g, '#8a909c', -w * 0.4, 0, w * 0.8, 1.6); box(g, '#ff8fb8', -3, -6.6, 6, 3); g.restore();
  },
  read(g, w, h) {   // 緑の笠の読書灯
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(w / 2, h - 2, 8, 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c79a3c'; g.beginPath(); g.ellipse(w / 2, h - 3, 6.6, 2.2, 0, 0, Math.PI * 2); g.fill(); box(g, '#e4bf62', w / 2 - 1, 8, 2, h - 11);
    const gr = g.createLinearGradient(0, 1, 0, 11); gr.addColorStop(0, '#5fc08a'); gr.addColorStop(0.5, '#2f8a5a'); gr.addColorStop(1, '#1d5a3a');
    g.fillStyle = gr; g.beginPath(); g.moveTo(5, 1); g.lineTo(w - 5, 1); g.quadraticCurveTo(w - 1, 3, w - 1, 10); g.lineTo(1, 10); g.quadraticCurveTo(1, 3, 5, 1); g.fill();
    box(g, '#fff6c8', 2, 10, w - 4, 2.4); box(g, 'rgba(255,255,255,0.5)', 5, 3, w - 12, 1.2);
  },
  pres(g, w, h) {   // 会長の机のランプ：金の脚と、桃色の布の笠
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(w / 2, h - 2, 8, 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d8b04a'; g.beginPath(); g.ellipse(w / 2, h - 3, 6.4, 2.4, 0, 0, Math.PI * 2); g.fill(); box(g, '#f0d27c', w / 2 - 1.2, 15, 2.4, h - 18); g.fillStyle = '#d8b04a'; g.beginPath(); g.arc(w / 2, h - 10, 3, 0, Math.PI * 2); g.fill();
    const gr = g.createLinearGradient(0, 0, 0, 17); gr.addColorStop(0, '#f58fb4'); gr.addColorStop(0.6, '#ffc2d2'); gr.addColorStop(1, '#fff0d8');
    g.fillStyle = gr; g.beginPath(); g.moveTo(w * 0.28, 1); g.lineTo(w * 0.72, 1); g.lineTo(w - 1, 16); g.lineTo(1, 16); g.fill(); box(g, '#d8b04a', 1, 15.4, w - 2, 1.8); box(g, '#d8b04a', w * 0.28, 0.4, w * 0.44, 1.4); decoHeart(g, w / 2, 9, 2.8, '#e8527e');
  }
};
PAINT.chair = (g, w, h) => {   // 会長の椅子（ボスの玉座のかわり）：金の枠・赤いびろうど・ハートの飾り。背もたれだけが、机の向こうに見える
  const cx = w / 2, back = (m, top) => { g.beginPath(); g.moveTo(m, h); g.lineTo(m, top + 24); g.quadraticCurveTo(m + 1, top + 9, cx - 10, top + 7); g.quadraticCurveTo(cx - 4, top - 2, cx, top - 2); g.quadraticCurveTo(cx + 4, top - 2, cx + 10, top + 7); g.quadraticCurveTo(w - m - 1, top + 9, w - m, top + 24); g.lineTo(w - m, h); g.closePath(); };
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(2.5, 2); back(3, 8); g.fill(); g.restore();
  const gold = g.createLinearGradient(0, 0, w, 0); gold.addColorStop(0, '#a87a2c'); gold.addColorStop(0.3, '#ffe39a'); gold.addColorStop(0.65, '#d8a83e'); gold.addColorStop(1, '#8a6020'); g.fillStyle = gold; back(3, 8); g.fill();
  const red = g.createLinearGradient(0, 14, 0, h); red.addColorStop(0, '#d23a64'); red.addColorStop(0.6, '#9c1c40'); red.addColorStop(1, '#5a0e24'); g.fillStyle = red; back(9, 15); g.fill();
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const x = cx + (c - 1) * 12 + (r % 2 ? 6 : 0), y = 36 + r * 14; if (x > w - 14) continue; g.fillStyle = 'rgba(40,4,16,0.5)'; g.beginPath(); g.arc(x, y + 0.8, 2, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffdf9a'; g.beginPath(); g.arc(x, y, 1.4, 0, Math.PI * 2); g.fill(); }
  decoHeart(g, cx, 10, 7.4, '#ffe7ae'); decoHeart(g, cx, 10, 5, '#ff5f95');
  for (const x of [6, w - 6]) { g.fillStyle = '#ffe39a'; g.beginPath(); g.arc(x, 27, 4.2, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x - 1.2, 25.8, 1.3, 0, Math.PI * 2); g.fill(); }
};
PAINT.gclock = (g, w, h) => {   // 柱時計：くるみの木の箱・金の文字盤。振り子は、別に（下の academyRow）
  const cx = w / 2, wood = (x, y, ww, hh) => { const gr = g.createLinearGradient(x, 0, x + ww, 0); gr.addColorStop(0, '#3a1f12'); gr.addColorStop(0.28, '#8a5530'); gr.addColorStop(0.7, '#6a3c20'); gr.addColorStop(1, '#321a0e'); g.fillStyle = gr; g.fillRect(x, y, ww, hh); };
  g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(4, 10, w - 3, h - 10);
  wood(3, 12, w - 6, 38); wood(7, 50, w - 14, 50); wood(3, 100, w - 6, h - 100);
  g.fillStyle = '#7a4826'; g.beginPath(); g.moveTo(1, 13); g.quadraticCurveTo(cx - 8, 11, cx, 0); g.quadraticCurveTo(cx + 8, 11, w - 1, 13); g.closePath(); g.fill(); decoHeart(g, cx, 8, 4.2, '#ffd98a');
  for (const y of [13, 49, 99, h - 5]) { box(g, '#d8b04a', 2, y, w - 4, 1.6); box(g, 'rgba(0,0,0,0.35)', 2, y + 1.6, w - 4, 1.4); }
  g.fillStyle = '#d8b04a'; g.beginPath(); g.arc(cx, 31, 14.4, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fdf3dc'; g.beginPath(); g.arc(cx, 31, 12.4, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; box(g, '#6a3a20', cx + Math.cos(a) * 10 - 0.7, 31 + Math.sin(a) * 10 - 0.7, k % 3 ? 1.2 : 1.9, k % 3 ? 1.2 : 1.9); }
  g.strokeStyle = '#2c1830'; g.lineCap = 'round'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx, 31); g.lineTo(cx + 5, 28); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx, 31); g.lineTo(cx - 2, 21.6); g.stroke();
  box(g, '#d8b04a', 11, 54, w - 22, 43); const gl = g.createLinearGradient(0, 55, 0, 96); gl.addColorStop(0, '#1c1018'); gl.addColorStop(1, '#2e1a20'); g.fillStyle = gl; g.fillRect(12.4, 55.4, w - 24.8, 40.2);
};
const pendulum = () => art('acaPendulum', 16, 40, (g) => { box(g, '#c99b3a', 7.2, 0, 1.6, 30); const gr = g.createRadialGradient(6, 30, 1, 8, 32, 7); gr.addColorStop(0, '#fff2c0'); gr.addColorStop(0.5, '#e2b548'); gr.addColorStop(1, '#8a6020'); g.fillStyle = gr; g.beginPath(); g.arc(8, 32, 6.4, 0, Math.PI * 2); g.fill(); });
const itemArt = (t, v) => { const [w, h] = SIZE[t]; return art(`acaItem:${t}:${t === 'flask' || t === 'tubes' ? v : 0}`, w, h, (g) => PAINT[t](g, w, h, v)); };
const wave = (time, per, ph) => Math.sin((time / per) * Math.PI * 2 + ph) * 0.72 + Math.sin((time / per) * Math.PI * 1.26 + ph * 1.7) * 0.28;

/**
 * 1 行ぶんの立つ物（壁のあと・キャラの前。view/stageRows.js）。AL：濃さと、主人公のまわりで溶ける穴
 */
export function academyRow(map, y, { T, P, camX, camY, time, xa, xb, AL, hero }) {
  const row = itemsOf(map).rows.get(y);
  if (!row || !glSceneActive()) return;
  for (const o of row) {
    if (o.x < xa - 1 || o.x > xb + 1 || !map.explored[o.i] || domainCovers(map, o.x, o.y)) continue;
    const a = AL.wallA(o.i) * (o.t === 'drape' || o.t === 'stage' ? 1 - frontWall(y, hero) : 1), k = map.visible[o.i] ? 1 : 0.5;
    if (a <= 0.02) continue;
    const tint = [k, k, k, a], X = (wx) => wx - camX;
    if (o.t === 'drape') {
      AL.fxWall(o.i, y);
      const { W, C } = o, cx = X((o.x + 0.5) * T), wy = (y + 1) * T + 2 - camY, top = W.h1 + 7, low = W.h0 - 9, mid = (top + low) / 2, id = W.kind;
      if (P.ground(cx, wy, 0).z <= 60) continue;
      const hang = (x0, w, s) => {   // s：右の布は、左右を返す
        const im = clothArt(id, C.cols, w, id === 'council' ? '#d8b04a' : null), sw = C.amp * wave(time, C.per, o.u * 6.3 + s * 0.8) * (0.7 + 0.5 * o.u), q = (dx, h, e) => P.ground(x0 + dx + e, wy, h);
        glQuad(im, q(0, top, 0), q(w, top, 0), q(w, mid, sw * 0.3), q(0, mid, sw * 0.3), 0, 0, w, 48, tint);
        glQuad(im, q(0, mid, sw * 0.3), q(w, mid, sw * 0.3), q(w + 1, low, sw), q(-1, low, sw), 0, 48, w, 96, tint);
      };
      const wide = o.v === 0 ? [22, 10] : o.v === 1 ? [11, 11] : [10, 20];
      hang(cx - W.hw - 6, wide[0], 0); hang(cx + W.hw + 6 - wide[1], wide[1], 1);
      const c = parseInt(C.rail.slice(1), 16);
      glQuad(null, ...P.front(cx - W.hw - 10, cx + W.hw + 10, wy + 1, top + 3, top - 1), 0, 0, 0, 0, [((c >> 16) & 255) / 255 * k, ((c >> 8) & 255) / 255 * k, (c & 255) / 255 * k, a]);
      continue;
    }
    if (o.t === 'stage') {   // 舞台のうしろの赤い幕：となりのマスと、すそがつながる
      AL.fxWall(o.i, y);
      const x0 = X(o.x * T), wy = (y + 1) * T + 2 - camY, im = clothArt('stage', ['#c02c52', '#7c1230'], T, '#e8bc5a'), sw = (x) => 4.6 * wave(time, 6, x * 0.55), q = (dx, h, e) => P.ground(x0 + dx + e, wy, h);
      if (q(0, 0, 0).z <= 60) continue;
      const l = sw(o.x), r = sw(o.x + 1);
      glQuad(im, q(0, 168, 0), q(T, 168, 0), q(T, 86, r * 0.3), q(0, 86, l * 0.3), 0, 0, T, 48, tint);
      glQuad(im, q(0, 86, l * 0.3), q(T, 86, r * 0.3), q(T, 5, r), q(0, 5, l), 0, 48, T, 96, tint);
      glQuad(valance(), ...P.front(x0, x0 + T, wy + 1.5, 176, 142), 0, 0, 64, 34, tint);
      continue;
    }
    const [w, h] = SIZE[o.t], cx = X((o.x + o.fx + (o.t === 'chair' && map.stairs ? 1.55 : 0)) * T), wy = (o.y + o.fy) * T - camY, base = o.top * T;
    if (P.ground(cx, wy, 0).z <= 60) continue;
    if (o.t === 'ward') {   // 保健室の衝立：寝台の頭がわ。白い枠に、布が 1 枚。すそだけ、ゆっくりゆれる
      AL.fxWall(o.i, y);
      const im = clothArt('ward', o.v % 2 ? ['#fdeaf1', '#e9b8cc'] : ['#eafaf5', '#a9d3ca'], w), sw = 2.6 * wave(time, 5.2, o.u * 6.3), q = (dx, hh, e) => P.ground(cx + dx + e, wy, hh), bar = (x0, x1, h1, h0) => glQuad(null, ...P.front(cx + x0, cx + x1, wy + 0.6, h1, h0), 0, 0, 0, 0, [0.86 * k, 0.89 * k, 0.93 * k, a]);
      glQuad(im, q(-w / 2, h - 3, 0), q(w / 2, h - 3, 0), q(w / 2, 48, sw * 0.3), q(-w / 2, 48, sw * 0.3), 0, 0, w, 48, tint);
      glQuad(im, q(-w / 2, 48, sw * 0.3), q(w / 2, 48, sw * 0.3), q(w / 2 + 0.5, 16, sw), q(-w / 2 - 0.5, 16, sw), 0, 48, w, 96, tint);
      bar(-w / 2 - 3, w / 2 + 3, h, h - 3.4); bar(-w / 2 - 3, -w / 2, h, 0); bar(w / 2, w / 2 + 3, h, 0); bar(-w / 2 - 3, w / 2 + 3, 11, 8);
      continue;
    }
    if (o.t === 'chair' || o.t === 'gclock') AL.fxWall(o.i, y); else AL.fxLow(y);
    glQuad(itemArt(o.t, o.v), ...P.front(cx - w / 2, cx + w / 2, wy, base + h, base), 0, 0, w, h, tint);
    if (o.t === 'gclock') { const e = 5.4 * Math.sin(time * Math.PI / 2), q = (dx, hh, s) => P.ground(cx + dx + s, wy + 0.8, hh); glQuad(pendulum(), q(-8, 72, 0), q(8, 72, 0), q(8, 33, e), q(-8, 33, e), 0, 0, 16, 40, tint); }   // 片道 2 秒（早いゆれは、使わない）
  }
}

// ---------------- 宙の物 ----------------
const puff = () => art('acaPuff', 48, 48, (g) => { for (const [x, y, r, a] of [[24, 26, 20, 0.5], [17, 22, 12, 0.36], [31, 21, 11, 0.36]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,250,244,${a})`); gr.addColorStop(1, 'rgba(255,250,244,0)'); g.fillStyle = gr; g.fillRect(0, 0, 48, 48); } });
/** 泡・湯気・しずく（ui/life/life.js の、宙の段から） */
export function academyAir(g, F) {
  const L = canMake() ? itemsOf(F.map).air : [];
  if (!L.length || F.under) return;
  const { map, T, camX, camYt, time, xa, xb, ya, yb, hr } = F;
  g.save();
  for (const o of L) {
    if (o.x < xa || o.x > xb || o.y < ya || o.y > yb || !map.explored[o.i] || domainCovers(map, o.x, o.y)) continue;
    const wx = (o.x + o.fx) * T - camX, wy = (o.y + o.fy) * T - camYt, base = o.top * T, near = Math.min(1, Math.max(0.15, (Math.hypot(o.x + o.fx - hr.x - 0.5, o.y - hr.y - 0.4) - 0.4) / 1.1));
    const A = F.farFade(o.y) * (map.visible[o.i] ? 1 : 0.5);
    if (o.t === 'pot' || o.t === 'tea') {
      const S = o.t === 'pot' ? { n: 4, per: 3.4, H: 78, r0: 9, r1: 25, a: 0.85, h: 18 } : { n: 2, per: 3.4, H: 28, r0: 3, r1: 9, a: 0.6, h: 4 };
      for (let k = 0; k < S.n; k++) {
        const u = (time / S.per + o.u * 5 + k / S.n) % 1, q = persp.ground(wx + Math.sin(time * 0.9 + o.u * 9 + u * 3) * 7 * u * (S.H / 70), wy, base + S.h + u * S.H), R = (S.r0 + (S.r1 - S.r0) * u) * q.s;
        if (q.z <= 60) break;
        g.globalAlpha = S.a * A * near * Math.sin(Math.min(1, u * 1.15) * Math.PI);
        if (g.globalAlpha > 0.01) g.drawImage(puff(), q.x - R, q.y - R, R * 2, R * 2);
      }
    } else if (o.t === 'flask') {   // 口から、小さな泡が 1 つずつ
      const per = 2.4 + 1.6 * o.u, u = (time / per + o.u * 7) % 1, q = persp.ground(wx + 3 * Math.sin(u * 7 + o.u * 9), wy, base + 27 + u * 26);
      if (q.z <= 60) continue;
      g.globalAlpha = 0.8 * A * near * Math.min(1, u * 5, (1 - u) * 3);
      if (g.globalAlpha < 0.02) continue;
      const r = (1.4 + 1.6 * u) * q.s;
      g.strokeStyle = LIQUID[o.v]; g.lineWidth = 1.1; g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(q.x - r * 0.5, q.y - r * 0.5, 1.1, 1.1);
    } else if (o.t === 'tap') {   // 4〜7 秒に 1 滴。流しの水に、輪が広がる
      const per = 4 + 3 * o.u, t = (time + o.u * 31) % per, y1 = wy + T * 0.27;
      if (t < 0.7) { const s = Math.min(1, t / 0.7), q = persp.ground(wx + 3, wy + 6, base + 14); if (q.z > 60) { g.globalAlpha = A; g.fillStyle = '#d6f0ff'; g.beginPath(); g.ellipse(q.x, q.y + 1.5 * s * q.s, 1 * q.s, (0.7 + 1.1 * s) * q.s, 0, 0, Math.PI * 2); g.fill(); } }
      else if (t < 0.86) { const f = (t - 0.7) / 0.16, q = persp.ground(wx + 3, wy + 6 + (y1 - wy - 6) * f, base + 14 * (1 - f * f)); if (q.z > 60) { g.globalAlpha = A; g.fillStyle = '#e6f6ff'; g.fillRect(q.x - 0.8, q.y - 3 * q.s, 1.6, 4 * q.s); } }
      else if (t < 1.9) { const f = (t - 0.86) / 1.04, q = persp.ground(wx + 1, y1, base + 0.5); if (q.z > 60) { g.globalAlpha = 0.85 * A * (1 - f); g.strokeStyle = '#e6f6ff'; g.lineWidth = 1; for (const e of [1, 0.55]) { g.beginPath(); g.ellipse(q.x, q.y, 11 * f * e * q.s, 5 * f * e * q.s, 0, 0, Math.PI * 2); g.stroke(); } } }
    }
  }
  g.restore();
}

// ---------------- 灯り ----------------
/** 机の灯り（ui/lampSources.js の lampLights から）。at(wx, wy, h)：画面の点 */
export function academyLamps(map, { xa, xb, ya, yb, T, at, k, hero, time, fadeY, A, cover }, out) {
  const L = itemsOf(map).lamps;
  if (!L.length) return;
  const hx = hero?.x ?? (xa + xb) / 2, hy = hero?.y ?? (ya + yb) / 2;
  const near = L.filter((o) => { const S = LAMP[o.t], m = Math.max(1, S.r - 1); return !(S.eve && A.time === 'golden') && o.x >= xa - m && o.x <= xb + m && o.y >= ya - m && o.y <= yb + 1 && map.explored[o.i] && !domainCovers(map, o.x, o.y); });
  const dist = (o) => Math.hypot(o.x - hx, o.y - hy);
  let edge = Infinity;   // 上限からはずれた、いちばん近い灯りまで
  if (near.length > MAX_LAMPS) { near.sort((a, b) => dist(a) - dist(b)); edge = dist(near[MAX_LAMPS]); near.length = MAX_LAMPS; }
  for (const o of near) {
    const S = LAMP[o.t], wx = (o.x + o.fx) * T, wy = (o.y + o.fy) * T, h = o.top * T, f = at(wx + (o.gx ?? 0) * T, wy + (o.gy ?? 0) * T, h), w = at(wx, wy, h + S.h), show = (z) => (cover ? 1 - cover(wx, wy, z, false) : 1);
    const v = Math.min(1, (edge - dist(o)) / 1.5) * (map.visible[o.i] ? 1 : 0.6) * fadeY(o.y) * (1 + 0.03 * Math.sin(time * 1.3 + o.u * 9)), a = v * show(h), b = S.h ? v * show(h + S.h) : 0;
    if (a > 0.02) out.push({ x: f.x, y: f.y, r: T * S.r * f.s * k, ry: T * S.r * 0.6 * f.s * k, i: S.i * a, col: S.col, glow: S.glow * a });
    if (b > 0.02) out.push({ x: w.x, y: w.y, r: T * Math.min(1.1, S.r * 0.42) * w.s * k, i: S.i * 0.9 * b, col: S.col, glow: S.glow * 1.3 * b });
  }
}

// ---------------- 池 ----------------
/** 池の、浮いた花びらと鯉の輪（./water.js の、動く所のあと。cells：[x, y, …]） */
export function pondLife(g, map, cells, T, time) {
  if (!cells.length) return;
  g.save();
  g.beginPath();
  for (let k = 0; k < cells.length; k += 2) g.rect(cells[k] * T + 6, cells[k + 1] * T + 10, T - 12, T - 14);
  for (let k = 0; k < cells.length; k += 2) if (map.decoAt?.(cells[k] + 1, cells[k + 1]) === DECO.LAKE) g.rect(cells[k] * T + T - 12, cells[k + 1] * T + 10, 24, T - 14);
  g.clip();
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1], u = hash(x, y, 1721);
    if (u < 0.34) {   // 鯉の輪：6〜9 秒に 1 回、ちがう所に
      const per = 6 + 3 * hash(y, x, 1722), n = Math.floor(time / per + u * 9), t = (time / per + u * 9 - n) * per;
      if (t < 2.4) { const cx = (x + 0.25 + 0.5 * hash(n, x, 1723)) * T, cy = (y + 0.3 + 0.4 * hash(n, y, 1724)) * T, f = t / 2.4; g.strokeStyle = `rgba(255,244,246,${(0.5 * (1 - f)).toFixed(3)})`; g.lineWidth = 1.6; for (const e of [1, 0.6]) { g.beginPath(); g.ellipse(cx, cy, (4 + 24 * f) * e, (3 + 17 * f) * e, 0, 0, Math.PI * 2); g.stroke(); } }
    }
    for (let q = 0; q < 2; q++) {   // 花びら：ゆっくり流れて、ゆれる
      const s = hash(x * 3 + q, y, 1725);
      if (s > 0.3) continue;
      const cx = x * T + ((s * 200 + time * 2.2 * (0.6 + s)) % T), cy = y * T + 14 + hash(y, x + q, 1726) * (T - 26) + 2 * Math.sin(time * 0.7 + s * 20);
      g.save(); g.translate(cx, cy); g.rotate(s * 9 + 0.4 * Math.sin(time * 0.5 + s * 9)); g.fillStyle = s < 0.16 ? '#ffc6da' : '#ffe0ea'; g.beginPath(); g.ellipse(0, 0, 4.4, 2.8, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(224,110,150,0.6)'; g.fillRect(-0.6, -0.6, 2.6, 1.1); g.restore();
    }
  }
  g.restore();
}
