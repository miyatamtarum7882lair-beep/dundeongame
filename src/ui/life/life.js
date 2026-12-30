// File: src/ui/life/life.js
// マップの「生きている感じ」（2026-12-31。表は data/mapLife.js）を描く入り口：床の段（輪・足あと・湯口）・宙の段（しずく・湯気）
//   どのステージも同じしくみ。マップごとの違いは、表の数だけ。光（映りこみ・雲のかげり）と布のゆれは、ui/life/where.js の数を、描く側が使う
import { canMake } from '../../core/util.js';
import { drawDripFalls, drawDripRings } from './drips.js';
import { drawLifeSteam } from './steam.js';
import { drawSteps, trackSteps } from './steps.js';
import { drawSpouts } from './spout.js';
import { drawBall, drawBallSpots } from './ball.js';
import { lifeOf } from './where.js';
import { isAcademy } from '../academy3d.js';
import { academyAir } from '../academy/life.js';

/** 床の段：しずくの輪・ぬれたあと・ぬれた足あと（壁とキャラの下） */
export function drawLifeFloor(F) {
  if (!canMake() || F.isle) return;
  const L = lifeOf(F.map, F.under);
  if (L.spout) drawSpouts(F.g, F, L.spout);
  if (L.ball) drawBallSpots(F.g, F, L.ball);
  if (L.steps) { trackSteps(F, L.steps); drawSteps(F.g, F); }
  if (L.drip?.length) drawDripRings(F.g, F, L.drip);
}
/** 宙の段：落ちるしずく・湯気 */
export function drawLifeAir(F) {
  if (!canMake() || F.isle) return;
  const L = lifeOf(F.map, F.under);
  if (L.steam) drawLifeSteam(F.g, F, L.steam);
  if (L.ball) drawBall(F.g, F, L.ball);
  if (isAcademy(F.map.terrain)) academyAir(F.g, F);   // 学園：フラスコの泡・鍋の湯気・蛇口のしずく
  if (L.drip?.length) drawDripFalls(F.g, F, L.drip);
}
