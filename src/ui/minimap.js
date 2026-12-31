// File: src/ui/minimap.js
// ミニマップ（高解像度層）。見たことのある場所だけを描く。
// 敵は、見えている敵と、勇者のスキルウェブ「索敵」の範囲の敵だけ（balance.explore.searchRadius）。
import { drawRiteMinimap } from './npcRiteMarks.js';
import { onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { mapReadable } from '../battle/items.js';
import { FLOOR_TRAPS } from '../data/floorTraps.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { DOM, domainAt, domainKind } from '../dungeon/domainGround.js';
import { stepRow } from './landProfile.js';

/** 水のマス（どのマップでも、水の色で。2026-12-31：前は水の都だけで、川・湖・湯船が、壁と同じ色だった）・渡れる所（水の都の橋・睡蓮の葉・花の道）の色 [見えている, 見た] */
const WATER = new Set([DECO.LAKE, DECO.FLOATLAMP, DECO.BOAT, DECO.WATER, DECO.ONSEN, DECO.POOLW]);
const ROAD = { [DECO.BRIDGE]: ['#ffffff', '#cfc8e6'], [DECO.LILYPAD]: ['#8fd6b4', '#6a9c88'], [DECO.PETALBR]: ['#ff9cc8', '#c878a0'] };

// マスの層（2026-12-04：軽くする）：見たマスの絵は、裏の絵に描いておく。描き直すのは、主人公が動いた・ターンが進んだ・階が変わった・2 秒たったとき
//   （前は毎フレーム、マスの数だけ四角を描いていた）
const layer = { c: null, key: '', at: 0 };
onGpuReset(() => { layer.c = null; layer.key = ''; });
function tileLayer(exp, s) {
  const map = exp.map;
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  const key = `${map.w}x${map.h}:${s}:${map.dreamMap ? 1 : 0}:${exp.hero?.tx},${exp.hero?.ty}:${exp.turnCount ?? 0}:${map.domains?.reduce((n, z) => n + (z.live ? 10 + z.r : 0), 0) ?? 0}`;
  if (layer.c && layer.map === map && layer.key === key && now - layer.at < 2000) return layer.c;
  if (!layer.c) layer.c = document.createElement('canvas');
  const c = layer.c;
  if (c.width !== map.w * s || c.height !== map.h * s) { c.width = map.w * s; c.height = map.h * s; }
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  for (let y = 0; y < map.h; y++) {
    const steps = stepRow(map, y);   // 水の都の石段の行：段・滝が分かるように、明るい横しま（2026-12-30）
    for (let x = 0; x < map.w; x++) {
      const i = y * map.w + x;
      if (!map.explored[i]) continue;
      const t = map.tiles[i];
      const seen = map.visible[i] === 1;
      if (t === TILE.WALL && WATER.has(map.deco[i])) {   // 水路・川・湖・湯船：島や部屋の形が分かるように、水の色で（2026-12-30）
        g.fillStyle = steps ? (seen ? '#7d94dc' : '#5c6ca8') : seen ? '#3f4f9c' : '#303b78';
      } else if (t === TILE.WALL) {
        if (!map.edge[i]) continue;
        g.fillStyle = seen ? '#6a5a98' : '#4a4170';
      } else if (t === TILE.STAIRS) {
        g.fillStyle = '#ffd36b';
      } else {
        const hh = map.height?.[i] ?? 0;
        if (steps || map.deco[i] === DECO.STEPS || map.deco[i] === DECO.LADDER) g.fillStyle = seen ? '#f0e6ff' : '#c4b8e4';   // 段・梯子：明るく（2026-12-18）
        else if (ROAD[map.deco[i]] && map.district?.lagoon) g.fillStyle = ROAD[map.deco[i]][seen ? 0 : 1];   // 橋・花の道：渡れる所
        else if (hh < 0 && map.under) g.fillStyle = seen ? '#7d86c4' : '#5c6496';   // 地下：青く暗く
        else if (hh >= 3) g.fillStyle = seen ? '#ddd4ff' : '#aaa0d0';   // 塔・高台の上：明るく
        else g.fillStyle = seen ? '#b9b0e0' : '#8f86b8';
      }
      g.fillRect(x * s, y * s, s, s);
      if (steps && s > 2) { g.fillStyle = 'rgba(52,40,96,0.55)'; g.fillRect(x * s, y * s + Math.floor(s / 2), s, 1); g.fillRect(x * s, (y + 1) * s - 1, s, 1); }
      const zone = map.domains ? domainAt(map, x, y) : null;   // 女の子の蜜室（2026-12-30）：その子の色に
      if (zone && domainKind(zone, x, y) !== DOM.NONE) { g.save(); g.globalAlpha = t === TILE.WALL ? 0.5 : 0.75; g.fillStyle = zone.color; g.fillRect(x * s, y * s, s, s); g.restore(); }
      if (map.columns?.has(i) || map.posts?.has(i)) { g.fillStyle = seen ? '#6a5a98' : '#4a4170'; const p = Math.max(1, Math.round(s * 0.2)); g.fillRect(x * s + p, y * s + p, s - p * 2, s - p * 2); }   // 柱：床の中の、小さな四角（2026-12-28）
    }
  }
  // 空中回廊・吊り橋（2026-12-18）：橋のマスを木の色で、ふちに綱の線
  for (const sb of map.skyBridges ?? []) {
    const { by, x0, x1 } = sb.sky;
    let any = false;
    for (let x = x0; x <= x1; x++) if (map.explored[by * map.w + x]) any = true;
    if (!any) continue;
    g.fillStyle = '#d9a86a';
    g.fillRect(x0 * s, by * s, (x1 - x0 + 1) * s, s);
    g.fillStyle = '#7a4a2a';
    g.fillRect(x0 * s, by * s, (x1 - x0 + 1) * s, 1);
    g.fillRect(x0 * s, (by + 1) * s - 1, (x1 - x0 + 1) * s, 1);
  }
  Object.assign(layer, { map, key, at: now });
  return c;
}

/** 地下の入口のマス（地下室は、地上の床と接する段。大きな地下は entrances） */
export function underEntrances(map) {
  const U = map.under;
  if (!U) return [];
  if (U._ent) return U._ent;
  let out = U.entrances ?? null;
  if (!out) {
    const inU = new Set((U.tiles ?? []).map((p) => p.y * map.w + p.x));
    out = [];
    for (const p of U.steps ?? []) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = p.x + dx, y = p.y + dy;
        if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
        const k = y * map.w + x;
        if (inU.has(k) || map.tiles[k] === TILE.WALL || (map.height?.[k] ?? 0) !== 0) continue;
        if (!out.some((q) => q.x === p.x && q.y === p.y)) out.push({ x: p.x, y: p.y });
      }
    }
  }
  U._ent = out;
  return out;
}

/** 地下の入口の印：下向きの三角（見たことのある入口だけ） */
function drawUnderMarks(g, map, x0, y0, s) {
  for (const p of underEntrances(map)) {
    if (!map.explored[p.y * map.w + p.x]) continue;
    const cx = x0 + p.x * s + s / 2;
    const cy = y0 + p.y * s + s / 2;
    const r = s + 3;
    g.save();
    g.fillStyle = 'rgba(20, 10, 40, 0.75)';
    g.beginPath();
    g.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8fe0ff';
    g.beginPath();
    g.moveTo(cx - r * 0.75, cy - r * 0.45);
    g.lineTo(cx + r * 0.75, cy - r * 0.45);
    g.lineTo(cx, cy + r * 0.6);
    g.closePath();
    g.fill();
    g.restore();
  }
}

// 高解像度層（gHires）に描く
/** 地図の上端（2026-12-15：上に、階の名前の行をあける） */
export const MINIMAP_TOP = 40;

export function drawMinimap(g, exp, B) {
  if (!mapReadable(exp)) return;
  const map = exp.map;
  const s = B.explore.minimapScale;
  const w = map.w * s;
  const h = map.h * s;
  const x0 = B.render.logicalWidth - w - 16;
  const y0 = MINIMAP_TOP;

  g.save();
  g.fillStyle = 'rgba(10, 6, 20, 0.45)';
  g.fillRect(x0 - 4, y0 - 4, w + 8, h + 8);
  g.drawImage(tileLayer(exp, s), x0, y0);

  // 地形とは別に描く。踏んだ罠はすぐ消え、仕掛け直された罠もその場で分かる。
  if (map.dreamMap) {
    const mark = (trap, good) => {
      const x = x0 + (trap.x + 0.5) * s, y = y0 + (trap.y + 0.5) * s;
      g.fillStyle = good ? '#9fe3ff' : '#ff4fa3';
      g.strokeStyle = '#281529';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y);
      g.closePath(); g.fill(); g.stroke();
    };
    for (const t of exp.floorTraps ?? []) mark(t, FLOOR_TRAPS[t.id]?.good);
    for (const t of exp.traps ?? []) mark(t, false);
  }

  // 長くいると、次の階段の場所が分かる（光る輪）
  if (exp.stairsRevealed) {
    const tt = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    for (let i = 0; i < map.tiles.length; i++) {
      if (map.tiles[i] !== TILE.STAIRS) continue;
      const cx = x0 + (i % map.w) * s + s / 2;
      const cy = y0 + Math.floor(i / map.w) * s + s / 2;
      const beat = 0.5 + 0.5 * Math.sin(tt * 4);
      g.save();
      g.strokeStyle = '#ffd36b';
      g.shadowColor = '#ffd36b';
      g.shadowBlur = 6 + 6 * beat;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, s + 3 + 3 * beat, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffd36b';
      g.fillRect(cx - s / 2 - 1, cy - s / 2 - 1, s + 2, s + 2);
      g.restore();
    }
  }

  // 敵：見えている敵と、勇者のスキルウェブ「索敵」の範囲の敵だけ映る（範囲の外は、映らない）。見えていない敵は、脈打つハートの光で
  const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const sense = B.explore.searchRadius?.[Math.min(3, exp.save?.persistent?.baseUpgrades?.searchSense ?? 0)] ?? Infinity;
  const hero = exp.hero;
  for (const u of exp.units) {
    if (u.kind !== 'enemy' || u.hiding || u.cloaked) continue;   // 隠れんぼのエリート・透明化しているシーフちゃんは映らない
    const chase = u.hthEvent?.phase === 'flee' || u.hthEvent?.phase === 'wait' || Boolean(u.eventMark);   // お尻シーフ「お尻を追いかけて」・イベント中の子：いつでも映る
    const mark = u.eventMark?.color ?? '#ff9933';
    const gate = Boolean(exp.bossMarkShown?.(u));   // 2026-12-28：出口を守っているボス：いつでも映る（倒さないと、階段が出ない）
    const remembered = u.speciesId === 'bigHipBunny' && Boolean(exp.save?.persistent?.defeatMarks?.bigHipBunny);   // 負けの証「お尻の記憶」：いつも映る
    if (!chase && !gate && !remembered && !map.isVisible(u.tx, u.ty) && !(hero && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= sense)) continue;
    const cx = x0 + u.tx * s + s / 2;
    const cy = y0 + u.ty * s + s / 2;
    const seen = map.isVisible(u.tx, u.ty);
    const beat = 0.5 + 0.5 * Math.sin(t * 4 + u.id);
    g.save();
    // 光（2026-12-08）：文字に shadowBlur をかけると、敵の数だけぼかしが走って重い。下に薄い丸を敷く
    g.globalAlpha = (seen ? 0.3 : 0.18 + 0.15 * beat);
    g.fillStyle = '#ff4fa3';
    g.beginPath();
    g.arc(cx, cy, s + 4, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = seen ? 1 : 0.55 + 0.4 * beat;
    g.fillStyle = seen ? '#ff4fa3' : '#ff9fd0';
    g.font = `bold ${seen ? s + 7 : s + 5}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', cx, cy);
    if (chase) {
      // 追いかけっこの子：橙の大きな輪（見えていなくても、はっきり）
      g.globalAlpha = 1;
      g.strokeStyle = mark;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, s + 5 + 2.5 * beat, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = mark;
      g.font = `bold ${s + 7}px sans-serif`;
      g.fillText('♥', cx, cy);
    }
    if (gate) {
      // 出口を守っているボス：大きな輪と冠
      g.globalAlpha = 1;
      g.strokeStyle = '#ff8fe0';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, s + 5 + 2 * beat, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffd36b';
      g.font = `bold ${s + 9}px sans-serif`;
      g.fillText('♛', cx, cy - s - 9);
    } else if (u.elite) {
      // エリート個体：金の輪と★（見えていなくても、はっきり）
      g.globalAlpha = 1;
      g.strokeStyle = '#ffd36b';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(cx, cy, s + 4 + 1.5 * beat, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffd36b';
      g.font = `bold ${s + 5}px sans-serif`;
      g.fillText('★', cx, cy - s - 6);
    }
    g.restore();
  }
  for (const u of exp.units) {
    if (u.kind === 'enemy') continue;
    if (u.kind === 'npc' && !map.explored[u.ty * map.w + u.tx]) continue;
    if (u.kind === 'adventurer') {
      // 冒険者：見えていなくても、どこにいるか分かる。捕まっている子は、桃色で、まわりに輪（ゆっくり広がる。2026-12-31：前は、桃色と水色に点滅していた）
      const cx = x0 + u.tx * s + s / 2;
      const cy = y0 + u.ty * s + s / 2;
      const caught = (u.adv?.binders?.length ?? 0) > 0;
      const beat = 0.5 + 0.5 * Math.sin(t * 2 + u.id);
      g.save();
      if (caught) { g.strokeStyle = 'rgba(255, 79, 163, 0.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, s + 4 + 3 * beat, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = caught ? '#ff4fa3' : '#9fe3ff';
      g.beginPath();
      g.moveTo(cx, cy - s - 2);
      g.lineTo(cx + s + 2, cy);
      g.lineTo(cx, cy + s + 2);
      g.lineTo(cx - s - 2, cy);
      g.closePath();
      g.fill();
      g.restore();
      continue;
    }
    g.fillStyle = u.kind === 'hero' ? '#4da3ff' : u.kind === 'ally' ? '#ffffff' : u.kind === 'npc' ? '#ffd36b' : u.kind === 'adventurer' ? '#9fe3ff' : '#ff7bb5';
    const size = u.kind === 'hero' ? s + 2 : s + 1;
    g.fillRect(x0 + u.tx * s - (size - s) / 2, y0 + u.ty * s - (size - s) / 2, size, size);
  }
  drawUnderMarks(g, map, x0, y0, s);   // 地下の入口（2026-12-18）
  drawRiteMinimap(g, exp, x0, y0, s, t);   // 捧げの儀式の行き先（2026-12-04）
  g.restore();
}