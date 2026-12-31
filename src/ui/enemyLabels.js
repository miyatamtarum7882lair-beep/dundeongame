// File: src/ui/enemyLabels.js
// 敵の頭上の表示（高解像度層）。名前、レベル、HPバー、カモ度の段階（◇ 見慣れ／◆ いいカモ）。
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { markTier, getMarkScore } from '../battle/learning.js';
import { enemyExpNeeded } from '../battle/enemyStats.js';
import { clamp01, nowSec } from '../core/util.js';
import { themeOf } from '../data/enemyThemes.js';
import { drawShape } from './fxShapes.js';
import { DIR_ICON } from '../data/girlDirs.js';
import { TALENTS, TALENT_ROMAN } from '../data/girlTalents.js';
import { webTalents } from '../battle/skillTree.js';
import { isCopy } from '../battle/unitQuery.js';

// 勢いづいた度合い（0〜max）。進化した技と、この冒険で上がったレベルから数える
export function enemyPower(persistent, speciesId, B) {
  const P = B.enemyPower;
  const def = ENEMIES_BY_ID[speciesId];
  let n = 0;
  for (const st of Object.values(persistent.skillEvolution?.[speciesId] ?? {})) if (st?.evolved) n += P.evolvedSkill;
  n += Math.floor((persistent.enemyLevels?.[speciesId] ?? 0) / P.levelsPerHeart);
  return Math.min(P.max, n);
}

// 足元のハートの光の輪（勢いづいた敵だけ）
function drawPowerAura(g, x, y, power, color, time) {
  const k = power / 5;
  const pulse = 0.75 + 0.25 * Math.sin(time * 3 + x * 0.01);
  g.save();
  g.translate(x, y - 4);
  g.scale(1, 0.38);
  const r = 26 + 10 * k;
  const grad = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.2);
  grad.addColorStop(0, `${color}00`);
  grad.addColorStop(0.7, `${color}${Math.round((0.25 + 0.35 * k) * pulse * 255).toString(16).padStart(2, '0')}`);
  grad.addColorStop(1, `${color}00`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, r * 1.2, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.6 + 0.3 * pulse;
  for (let i = 0; i < power + 1; i++) {
    const a = time * 0.9 + (i / (power + 1)) * Math.PI * 2;
    g.save();
    g.translate(Math.cos(a) * r, Math.sin(a) * r);
    g.scale(1, 1 / 0.38);
    drawShape(g, 'heart', 4.5, color);
    g.restore();
  }
  g.restore();
}

const TIER_STYLE = {
  stranger: { icon: '', color: '#ffffff', outline: 'rgba(0, 0, 0, 0.85)' },
  familiar: { icon: '◇ ', color: '#fff2c8', outline: 'rgba(0, 0, 0, 0.85)' },
  knowing: { icon: '◆ ', color: '#ffd36b', outline: 'rgba(120, 80, 0, 0.95)' }
};

/** HP の棒の左右：あと何発・体の大きさ・さわった分 */
function drawBarNotes({ g, B, hitsOf, touchOf, bodyOf, u, bw, bx, by }) {
  // あと何発で倒れるか（いまの武器の平均のダメージで）
  const hits = hitsOf ? hitsOf(u) : null;
  if (hits > 0) {
    g.save();
    g.font = `bold 11px ${B.ui.fontFamily}`;
    g.textBaseline = 'middle';
    const t = `あと${hits}発`;
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.strokeText(t, bx + bw + 4, by + 3);
    g.fillStyle = hits <= 1 ? '#ffe066' : '#ffffff';
    g.fillText(t, bx + bw + 4, by + 3);
    g.restore();
  }
  // 胸・お尻の大きさ（2026-12-01。combatBigBody.js）：HP バーの左に「胸3 尻2」。はち切れそう・はち切れたあとは色を変える
  const body = bodyOf ? bodyOf(u) : null;
  if (body?.text) {
    g.save();
    g.font = `bold 11px ${B.ui.fontFamily}`;
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    const t = body.state ? `${body.text}（${body.state}）` : body.text;
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.strokeText(t, bx - 4, by + 3);
    g.fillStyle = body.state ? '#ff4fa3' : body.max ? '#ffd36b' : '#ffb3d9';
    g.fillText(t, bx - 4, by + 3);
    g.restore();
  }
  const touch = touchOf ? touchOf(u) : null;
  if (touch != null) {
    g.save();
    g.font = `bold 11px ${B.ui.fontFamily}`;
    g.textBaseline = 'middle';
    const t = `さわり${Math.round(touch * 100)}%`;
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.strokeText(t, bx + bw + 4, by + 15);
    g.fillStyle = touch >= 0.08 ? '#ff4f9a' : '#ffb3d9';
    g.fillText(t, bx + bw + 4, by + 15);
    g.restore();
  }
}

/** 経験値の棒と、上位技を覚えるまでの棒 */
function drawExpBar({ g, B, u, bw, bx, by }) {
  const xpProgress = clamp01(u.exp / enemyExpNeeded(u.level, B));
  g.fillStyle = 'rgba(0, 0, 0, 0.85)';
  g.fillRect(bx, by + 7, bw, u.advancedSkill && !u.advancedSkillUnlocked ? 8 : 4);
  g.fillStyle = '#ffd36b';
  g.fillRect(bx, by + 7, bw * xpProgress, 4);
  if (u.advancedSkill && !u.advancedSkillUnlocked) {
    g.fillStyle = 'rgba(0, 0, 0, 0.85)';
    g.fillRect(bx, by + 12, bw, 2);
    g.fillStyle = '#7ee7d6';
    g.fillRect(bx, by + 12, bw * clamp01(u.drainExp / B.enemy.specialUnlockDrain), 2);
  }
}

/** 名前の上：エリート・女の子の組・素質（カーソルを合わせた子だけ）・勢いのハート */
function drawTopTags({ o, g, view, persistent, B, time, comboOf, u, power, theme, baseY }) {

  // エリート個体：名前の上に、金の印。能力は、カーソルを合わせた子だけ（2026-12-06：いつも出すと、札が長くて重なっていた）
  if (u.elite) {
    const tag = view.hoverUnit === u ? `★ エリート・${(u.elite.traits ?? [u.elite.trait]).map((id) => B.elite?.traits?.[id]?.name ?? '').join('・')}` : '★ エリート';
    g.font = `bold 12px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.strokeStyle = 'rgba(70, 30, 0, 0.95)';
    g.strokeText(tag, o.x, baseY - 17);
    g.fillStyle = `rgba(255, 211, 107, ${(0.85 + 0.15 * Math.sin(time * 4)).toFixed(3)})`;
    g.fillText(tag, o.x, baseY - 17);
    g.textAlign = 'left';
  }
  // 女の子の組（2026-11-28。combatGirlCombo.comboTags）：その階に組の相方がいる子は、名前の上に「♥組」
  const comboTag = comboOf ? comboOf(u) : u.comboTag;
  if (comboTag) {
    g.font = `bold 11px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.strokeStyle = 'rgba(40, 0, 24, 0.95)';
    const ty = baseY - 17 - (u.elite ? 15 : 0);
    g.strokeText(comboTag.text, o.x, ty);
    g.fillStyle = comboTag.trio ? '#ffd36b' : comboTag.color ?? '#ff8fc8';
    g.fillText(comboTag.text, o.x, ty);
    g.textAlign = 'left';
  }
  // 素質（2026-12-31。data/girlTalents.js）：カーソルを合わせた子だけ。1 行に 3 つまで
  const talents = view.hoverUnit === u && !isCopy(u) ? Object.entries(webTalents(persistent, u.speciesId, B).lv).map(([id, lv]) => `${TALENTS[id].name}${lv > 1 ? ` ${TALENT_ROMAN[lv]}` : ''}`) : [];
  const lines = Array.from({ length: Math.ceil(talents.length / 3) }, (_, i) => talents.slice(3 * i, 3 * i + 3).join('・')).reverse();
  if (lines.length) {
    g.font = `bold 11px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.strokeStyle = 'rgba(40, 0, 24, 0.95)';
    g.fillStyle = '#ffe6f2';
    lines.forEach((t, i) => { const ty = baseY - 17 - (u.elite ? 15 : 0) - (comboTag ? 15 : 0) - 14 * i; g.strokeText(t, o.x, ty); g.fillText(t, o.x, ty); });
    g.textAlign = 'left';
  }
  // 勢いづいた敵：名前の上に、強くなった分だけハートが並ぶ
  for (let i = 0; i < power; i++) {
    const beat = 1 + 0.15 * Math.max(0, Math.sin(time * 5 + i * 0.7));
    g.save();
    g.translate(o.x - ((power - 1) * 11) / 2 + i * 11, baseY - 22 - (u.elite ? 16 : 0) - (comboTag ? 15 : 0) - 14 * lines.length);   // 2026-11-29：札（エリート・♥組）の、さらに上
    g.scale(beat, beat);
    g.shadowColor = theme.main;
    g.shadowBlur = 6;
    drawShape(g, 'heart', 6, theme.main);
    g.restore();
  }
}

/** 1 人ぶんの名札：HP と経験値の棒・名前とレベル・上に並ぶ札 */
function drawLabel({ o, g, view, persistent, B, time, hitsOf, touchOf, dirOf, bodyOf, comboOf, skipOf }) {
  const u = o.unit;
  if (skipOf?.(u)) return;
  if (u.appearFx && nowSec() - u.appearFx.at < u.appearFx.dur * 0.7) return;   // 出てくる途中（2026-12-28）：体より先に、名札だけが浮かない
  const def = ENEMIES_BY_ID[u.speciesId];
  const attr = ATTRS[def.attr];
  const style = TIER_STYLE[markTier(getMarkScore(persistent, u.speciesId), B)];
  const ly = o.ly ?? 0;                     // ほかの子の札と重ならないよう、上へずらした分（dungeonView.layoutOverlays）
  const top = o.y - (o.h ?? B.tile.spriteH) - 6 + ly;
  if (ly < -4) {
    // ずれた札から、その子の頭まで細い線
    g.save();
    g.strokeStyle = 'rgba(255, 214, 236, 0.45)';
    g.lineWidth = 1;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(o.x, top + 8);
    g.lineTo(o.x, o.y - (o.h ?? B.tile.spriteH) + 4);
    g.stroke();
    g.restore();
  }
  const power = enemyPower(persistent, u.speciesId, B);
  const theme = themeOf(u.speciesId);
  if (power > 0) drawPowerAura(g, o.x, o.y, power, theme.main, time);

  // HPバー
  const bw = 58;
  const bx = Math.round(o.x - bw / 2);
  const by = Math.round(top - 6);
  g.fillStyle = 'rgba(0, 0, 0, 0.65)';
  g.fillRect(bx - 1, by - 1, bw + 2, 7);
  g.fillStyle = '#ff6b8a';
  g.fillRect(bx, by, bw * clamp01(u.hp / u.maxHp), 5);
  drawBarNotes({ g, B, hitsOf, touchOf, bodyOf, u, bw, bx, by });
  drawExpBar({ g, B, u, bw, bx, by });

  // 名前とレベル
  const nameText = `${style.icon}${u.perfect ? '✦完全体・' : ''}${u.companionPowers?.length ? '奪・' : ''}${u.girlLover ? '✿' : ''}${u.name}`;   // 仲間から力を奪った子（2026-12-03）   // 冒険者を吸収しきった子（2026-12-02）
  const lvText = ` Lv${u.fakeLevel ?? u.level}`;   // fakeLevel：弱そうな子の、うその名札（2026-12-08。combatBait.js）
  // 種族レベルは、頭上には出さない（敵を調べる画面で見られる）
  g.font = `bold 14px ${B.ui.fontFamily}`;
  const nameW = g.measureText(nameText).width;
  g.font = `12px ${B.ui.fontFamily}`;
  const lvW = g.measureText(lvText).width;
  // 得意な向き（2026-11-29）：レベルの右に、小さな札「前・横・後」。いまその向きにいると、桃色に光る
  const dtag = dirOf ? dirOf(u) : null;
  const tagW = dtag ? 20 : 0;
  const dot = 12;
  const startX = Math.round(o.x - (dot + nameW + lvW + tagW) / 2);
  const baseY = by - 5;

  g.fillStyle = attr.color;
  g.beginPath();
  g.arc(startX + 4, baseY - 5, 4, 0, Math.PI * 2);
  g.fill();
  // 2026-12-11：主人公と高さの違う床にいる子：名前の左に「▼下」「▲上」（dungeonView の lvDiff。足もとにも同じ色の枠）
  if (o.lvDiff) {
    const low = o.lvDiff < 0;
    const t = `${low ? '▼' : '▲'}${low ? '下' : '上'}${Math.abs(o.lvDiff) >= 2 ? Math.abs(o.lvDiff) : ''}`;
    g.save();
    g.font = `bold 11px ${B.ui.fontFamily}`;
    const w = g.measureText(t).width + 8;
    const x0 = startX - w - 4;
    g.fillStyle = low ? 'rgba(10,40,60,0.88)' : 'rgba(60,40,0,0.88)';
    g.strokeStyle = low ? '#7fd8ff' : '#ffd36b';
    g.lineWidth = 1;
    g.beginPath();
    if (g.roundRect) g.roundRect(x0, baseY - 12, w, 14, 4); else g.rect(x0, baseY - 12, w, 14);
    g.fill();
    g.stroke();
    g.fillStyle = low ? '#bdeeff' : '#ffe9a0';
    g.textBaseline = 'alphabetic';
    g.fillText(t, x0 + 4, baseY - 1);
    g.restore();
  }

  g.font = `bold 14px ${B.ui.fontFamily}`;
  g.strokeStyle = style.outline;
  g.strokeText(nameText, startX + dot, baseY);
  g.fillStyle = style.color;
  g.fillText(nameText, startX + dot, baseY);

  g.font = `12px ${B.ui.fontFamily}`;
  g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  g.strokeText(lvText, startX + dot + nameW, baseY);
  g.fillStyle = '#ffd36b';
  g.fillText(lvText, startX + dot + nameW, baseY);
  if (dtag) {
    const tx = startX + dot + nameW + lvW + 4;
    const beat = dtag.now ? 0.75 + 0.25 * Math.sin(time * 6) : 0;
    g.save();
    g.fillStyle = dtag.now ? `rgba(255,79,163,${beat.toFixed(3)})` : 'rgba(40,10,30,0.8)';
    g.strokeStyle = dtag.now ? '#ffffff' : 'rgba(255,159,208,0.8)';
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect?.(tx, baseY - 12, 15, 14, 4);
    if (!g.roundRect) g.rect(tx, baseY - 12, 15, 14);
    g.fill();
    g.stroke();
    g.font = `bold 10px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.fillStyle = dtag.now ? '#ffffff' : '#ffb3d9';
    g.fillText(DIR_ICON[dtag.dir] ?? '', tx + 7.5, baseY - 1);
    g.restore();
    g.textAlign = 'left';
  }
  drawTopTags({ o, g, view, persistent, B, time, comboOf, u, power, theme, baseY });
}

// view.overlays は DungeonView.draw が作る（各敵の足元の画面座標）
// hitsOf(u)：その子を倒すまでの、いまの武器での目安の回数（頭上に「あと◯発」）
// touchOf(u)：拳のとき、その子のチャームポイントに触れてしまう確率（頭上に「さわり◯%」）
export function drawEnemyLabels(g, view, persistent, B, time = 0, hitsOf = null, touchOf = null, dirOf = null, bodyOf = null, comboOf = null, skipOf = null) {   // skipOf：名札を出さない子（拘束中・絶頂中。2026-12-08）   // comboOf：「♥組」の札（相方が、いまもいるときだけ。2026-12-01）   // bodyOf：胸・お尻の大きさ（combat.bodyTagOf。2026-12-01）   // dirOf：得意な向き（combat.dirTagOf）
  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.lineWidth = 3;

  for (const o of view.overlays) drawLabel({ o, g, view, persistent, B, time, hitsOf, touchOf, dirOf, bodyOf, comboOf, skipOf });
  g.restore();
}
