// File: src/ui/hud/heroBars.js
// 左上の HP・我慢のバー（2026-12-27。ui/exploreHud.js から切り出して、太く・字を大きくした。前は高さ 10px・字 12px）
//   減ったときの演出は ui/hudBarFx.js（同じ置き場所 HERO_BARS を使う）
import { clamp01, nowSec } from '../../core/util.js';
import { drawShape } from '../fxShapes.js';
import { hasMark } from '../../battle/defeatMarks.js';

export const HERO_BARS = { hp: { x: 16, y: 10, w: 206, h: 17 }, mp: { x: 16, y: 31, w: 206, h: 17 } };
const LIMIT_PINK = '#ff2d86';

function drawBar(g, r, ratio, color, label, value, font) {
  g.save();
  g.fillStyle = 'rgba(12, 6, 18, 0.78)';
  g.beginPath();
  g.roundRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 5);
  g.fill();
  g.fillStyle = color;
  g.fillRect(r.x, r.y, r.w * clamp01(ratio), r.h);
  g.fillStyle = 'rgba(255, 255, 255, 0.2)';   // 上半分の、うすい明るさ（丸み）
  g.fillRect(r.x, r.y, r.w * clamp01(ratio), Math.round(r.h * 0.4));
  g.font = `bold 14px ${font}`;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3.5;
  g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  g.fillStyle = '#ffffff';
  const y = r.y + r.h / 2 + 1;
  for (const [align, text, x] of [['left', label, r.x + 6], ['right', value, r.x + r.w - 6]]) {
    g.textAlign = align;
    g.strokeText(text, x, y);
    g.fillText(text, x, y);
  }
  g.restore();
}

/** 限界（2026-12-01）：我慢のバーが「絶頂ゲージ」に。ふちが脈打ち、とどめの線（ここから下は、連携・最上位技・宣言を受けると、拘束の外でも果てる）が出る */
function drawLimitMarks(g, r, ratio, finishAt) {
  const pulse = 0.25 + 0.25 * Math.sin(nowSec() * 5.5);
  g.save();
  g.strokeStyle = `rgba(255, 60, 160, ${(0.55 + pulse).toFixed(3)})`;
  g.lineWidth = 2;
  g.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
  if (finishAt > 0) {   // 数字に重ならないよう、線はバーの上と下のふちだけ
    const x = Math.round(r.x + r.w * finishAt);
    const low = ratio <= finishAt;
    g.fillStyle = '#ffffff';
    g.fillRect(x - 1, r.y - 3, 2, 4);
    g.fillRect(x - 1, r.y + r.h - 1, 2, 4);
    g.translate(x, r.y + r.h + 4);
    drawShape(g, 'heart', low ? 9 : 7, low ? `rgba(255, 225, 240, ${(0.5 + pulse).toFixed(3)})` : '#ff8fc8');   // 切ったあとは、白く脈打つ
  }
  g.restore();
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {object} hero currentRun.hero
 * @param {{ B: object, persistent?: object, limit?: boolean }} o limit：限界のあいだか
 */
export function drawHeroBars(g, hero, { B, persistent = null, limit = false }) {
  const font = B.ui.fontFamily;
  const { hp, mp } = HERO_BARS;
  const ratio = hero.mp / hero.maxMp;
  drawBar(g, hp, hero.hp / hero.maxHp, '#ff6b8a', 'HP', `${hero.hp}/${hero.maxHp}`, font);
  drawBar(g, mp, ratio, limit ? LIMIT_PINK : '#5aa9f2', limit ? '絶頂ゲージ' : '我慢', `${hero.mp}/${hero.maxMp}`, font);
  if (limit) drawLimitMarks(g, mp, ratio, B.limit?.finish?.enabled ? B.limit.finish.at : 0);
  if (persistent && hasMark(persistent, 'witchSuccubus')) {   // 負けの証「媚薬漬け」：我慢のバーが、桃色ににじむ（ゆっくり脈打つ）
    g.save();
    g.fillStyle = `rgba(255, 90, 180, ${(0.35 + 0.15 * Math.sin(nowSec() * 1.7)).toFixed(3)})`;
    g.fillRect(mp.x, mp.y, mp.w * clamp01(ratio), mp.h);
    g.restore();
  }
}
