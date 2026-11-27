// File: src/ui/minimap.js
// ミニマップ（高解像度層）。見たことのある場所だけを描く。
// 敵は、見えている敵と、勇者のスキルウェブ「索敵」の範囲の敵だけ（balance.explore.searchRadius）。
import { TILE } from '../dungeon/generate.js';

// 高解像度層（gHires）に描く
export function drawMinimap(g, exp, B) {
  const map = exp.map;
  const s = B.explore.minimapScale;
  const w = map.w * s;
  const h = map.h * s;
  const x0 = B.render.logicalWidth - w - 16;
  const y0 = 16;

  g.save();
  g.fillStyle = 'rgba(10, 6, 20, 0.45)';
  g.fillRect(x0 - 4, y0 - 4, w + 8, h + 8);

  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const i = y * map.w + x;
      if (!map.explored[i]) continue;
      const t = map.tiles[i];
      const seen = map.visible[i] === 1;
      if (t === TILE.WALL) {
        if (!map.edge[i]) continue;
        g.fillStyle = seen ? '#6a5a98' : '#4a4170';
      } else if (t === TILE.STAIRS) {
        g.fillStyle = '#ffd36b';
      } else {
        g.fillStyle = seen ? '#b9b0e0' : '#8f86b8';
      }
      g.fillRect(x0 + x * s, y0 + y * s, s, s);
    }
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
    const remembered = u.speciesId === 'bigHipBunny' && Boolean(exp.save?.persistent?.defeatMarks?.bigHipBunny);   // 負けの証「お尻の記憶」：いつも映る
    if (!chase && !remembered && !map.isVisible(u.tx, u.ty) && !(hero && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= sense)) continue;
    const cx = x0 + u.tx * s + s / 2;
    const cy = y0 + u.ty * s + s / 2;
    const seen = map.isVisible(u.tx, u.ty);
    const beat = 0.5 + 0.5 * Math.sin(t * 4 + u.id);
    g.save();
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = seen ? 6 : 4 + 6 * beat;
    g.globalAlpha = seen ? 1 : 0.55 + 0.4 * beat;
    g.fillStyle = seen ? '#ff4fa3' : '#ff9fd0';
    g.font = `bold ${seen ? s + 7 : s + 5}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♥', cx, cy);
    if (chase) {
      // 追いかけっこの子：橙の大きな輪（見えていなくても、はっきり）
      g.shadowColor = mark;
      g.shadowBlur = 8 + 6 * beat;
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
    if (u.elite) {
      // エリート個体：金の輪と★（見えていなくても、はっきり）
      g.shadowColor = '#ffd36b';
      g.shadowBlur = 6 + 4 * beat;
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
      // 冒険者：見えていなくても、どこにいるか分かる。捕まっている子は、桃色に点滅
      const cx = x0 + u.tx * s + s / 2;
      const cy = y0 + u.ty * s + s / 2;
      const caught = (u.adv?.binders?.length ?? 0) > 0;
      const beat = 0.5 + 0.5 * Math.sin(t * (caught ? 8 : 3) + u.id);
      g.save();
      g.shadowColor = caught ? '#ff4fa3' : '#9fe3ff';
      g.shadowBlur = 4 + 4 * beat;
      g.fillStyle = caught ? (beat > 0.5 ? '#ff4fa3' : '#9fe3ff') : '#9fe3ff';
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
  g.restore();
}