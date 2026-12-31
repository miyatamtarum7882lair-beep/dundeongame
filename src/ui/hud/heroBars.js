// File: src/ui/hud/heroBars.js
// 左上には魔力だけを残す。我慢は左下の管の縁に描く。
//   ゲージの絵は hud/manaBar.js、減ったとき・戻ったときの跡は ui/hudBarFx.js（同じ置き場所 HERO_BARS を使う）
import { nowSec } from '../../core/util.js';
import { drawManaBar } from './manaBar.js';

export const HERO_BARS = { mana: { x: 48, y: 29, w: 174, h: 16 } };   // 魔力が満ちる所（2026-12-31：38px → 16px。文字は、その上）
export const HERO_BARS_BOTTOM = 48;
const CRYSTAL = { x: 32, y: 28.5, rx: 12.5, ry: 19 }, TEXT_Y = 17;

/** fx：減った跡（hudBarFx.s.mana）・cost：合わせているスキルの消費・still：魔力が戻らないあいだ */
export function drawHeroBars(g, hero, { B, fx = null, cost = 0, still = false }) {
  drawManaBar(g, HERO_BARS.mana, { value: hero.mana, max: hero.maxMana, time: nowSec(), font: B.ui.fontFamily, fx, cost, still, crystal: CRYSTAL, textY: TEXT_Y });
}
