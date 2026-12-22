// File: src/ui/exploreHud.js
// 探索中の表示（高解像度層）。階数、HP・MP、武器、階の表示、階段の案内。Lv・EXP は levelHud.js
import { stageOf, stairsVerb, stageLabel } from '../data/stages.js';
import { floorThemeLabel } from '../data/floorThemes.js';
import { brothelFloorOf, castleLevelOf, CASTLE_TIERS } from '../data/brothelFloors.js';
import { clamp01 } from '../core/util.js';
import { WEAPON_INFO } from '../data/weapons.js';
import { drawShape } from './fxShapes.js';
import { heroTitle, hasMark, heroRelations } from '../battle/defeatMarks.js';


function text(g, str, x, y) {
  g.strokeText(str, x, y);
  g.fillText(str, x, y);
}

function bar(g, x, y, w, h, ratio, color) {
  g.fillStyle = 'rgba(0, 0, 0, 0.55)';
  g.fillRect(x, y, w, h);
  g.fillStyle = color;
  g.fillRect(x, y, w * clamp01(ratio), h);
}

// 左上の武器のボタン（押すと、向いている方向へ攻撃。Q と同じ）
// 2026-12-15：階の名前を右上へ移したので、左上の HP・我慢・武器は、いちばん上に詰める
export const WEAPON_BUTTON = { x: 232, y: 14, w: 34, h: 34 };

function drawWeaponIcon(g, hero, font) {
  const stolen = hero.stolenBy != null || Boolean(hero.weaponLost) || Boolean(hero.weaponDropped);   // 奪われている・盗まれた：素手
  const id = WEAPON_INFO[hero.weapon] ? hero.weapon : 'sword';
  const info = stolen ? { glyph: '素', color: '#ffcf6b' } : WEAPON_INFO[id];
  const plus = stolen ? 0 : hero.weaponPlus ?? 0;
  const x = WEAPON_BUTTON.x;
  const y = WEAPON_BUTTON.y;
  g.save();
  g.fillStyle = 'rgba(24, 18, 28, 0.88)';
  g.strokeStyle = plus > 0 ? '#ffd36b' : 'rgba(255, 224, 166, 0.9)';
  g.lineWidth = plus > 0 ? 2.5 : 2;
  g.beginPath();
  g.roundRect(x, y, 34, 34, 8);
  g.fill();
  g.stroke();
  g.font = `bold 20px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = info.color;
  g.fillText(info.glyph, x + 17, y + 18);
  if (plus > 0) {
    g.font = `bold 10px ${font}`;
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.strokeText(`+${plus}`, x + 33, y + 34);
    g.fillStyle = '#ffe066';
    g.fillText(`+${plus}`, x + 33, y + 34);
  }
  g.restore();
}

// 高解像度層（gHires）に描く
export function drawExploreHud(g, exp, B, { shiftY = 0 } = {}) {   // shiftY：左上の枠が多いとき、堕ち度ごと下へ（2026-12-02）
  const run = exp.save.currentRun;
  const hero = run.hero;
  const total = exp.dcfg?.floorsPerDungeon ?? B.dungeon.floorsPerDungeon;
  const stage = stageOf(run.stageId);
  const lw = B.render.logicalWidth;
  const lh = B.render.logicalHeight;

  g.save();
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  g.textBaseline = 'top';
  g.textAlign = 'left';

  g.font = `bold 18px ${B.ui.fontFamily}`;
  // 拠点マップ：見出しと、雪辱ポイント（2026-12-15：冒険の回数は出さない）
  if (exp.base) {
    const p = exp.save.persistent;
    g.fillStyle = '#ffd6ec';
    g.textAlign = 'right';   // 2026-12-15：場所の名前は右上（地図の上）
    text(g, exp.baseRoom === 'gallery' ? '面影の間（キャラ設定・回想・図鑑）' : '夢の入り口（野営地）', lw - 16, 12);
    g.textAlign = 'left';
    bar(g, 16, 16, 200, 10, hero.hp / hero.maxHp, '#ff6b8a');
    bar(g, 16, 32, 200, 10, hero.mp / hero.maxMp, '#6bb8ff');
    g.font = `12px ${B.ui.fontFamily}`;
    g.fillStyle = '#ffffff';
    text(g, 'HP ' + hero.hp + '/' + hero.maxHp, 22, 14);
    text(g, '我慢 ' + hero.mp + '/' + hero.maxMp, 22, 30);
    g.font = `bold 14px ${B.ui.fontFamily}`;
    g.fillStyle = '#9fe3ff';
    text(g, `雪辱ポイント ${p.rp ?? 0}`, 16, 52);
    drawWeaponIcon(g, hero, B.ui.fontFamily);
    g.restore();
    return;
  }
  // 特別な階なら、その階の名前（色つき）
  const theme = floorThemeLabel(run.floorTheme);
  // 大娼館：その階の名前（お出迎えのロビー・鏡の大広間 など。data/brothelFloors.js）
  const brothel = run.brothelFloorName ? brothelFloorOf(run, run.floor) : null;
  g.fillStyle = brothel ? brothel.color : theme ? theme.color : '#ffffff';
  const cl = brothel ? castleLevelOf(run, run.floor) : null;
  const title = brothel ? `${stage.short}・第${cl.tier.no}階層${cl.level === 'lower' ? '（下の階）' : cl.level === 'upper' ? '（上の階）' : ''}　${brothel.name}`
    : theme ? `${theme.name}　${run.floor}F / ${total}F` : `${stageLabel(stage)} ${stage.short}　${run.floor}F / ${total}F`;
  g.save();   // 2026-12-15：階の名前は右上（地図の上）。左上は、HP・我慢を上に詰める
  g.textAlign = 'right';
  text(g, title, lw - 16, 12);
  g.restore();
  if (cl) drawCastleTower(g, B, cl, lw, lh);   // 塔の断面図（2026-12-05）
  // 負けの証の肩書き・関係（2026-11-27）：上のメニューボタンの右隣（階の名前の横・バーの下は、ほかの表示と重なる）
  const heroTi = heroTitle(exp.save.persistent);
  const rel = heroRelations(exp.save.persistent);
  if (heroTi || rel.length) {
    g.save();
    g.font = `bold 13px ${B.ui.fontFamily}`;
    let x = 480;
    if (heroTi) {
      g.fillStyle = '#9fd0ff';
      text(g, `〔${heroTi}〕`, x, 20);
      x += g.measureText(`〔${heroTi}〕`).width + 4;
    }
    // 関係（「彼女：両想いのバニー」）：ハートと、相手の名前
    for (const r of rel) {
      g.fillStyle = '#ff6fb8';
      text(g, `♥ ${r}`, x, 20);
      x += g.measureText(`♥ ${r}`).width + 4;
    }
    g.restore();
  }
  // ドレインスライム（2026-12-01）：お腹のスライムが、あと何ターンで大噴出するか
  const sl = exp.save?.currentRun?.drainSlime ?? exp.combat?.save?.currentRun?.drainSlime;
  if (sl && !sl.burst) {
    g.save();
    g.textAlign = 'right';
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.fillStyle = sl.left <= 10 ? '#ff4fa3' : '#c9a6ff';
    text(g, `🫧 お腹のドレインスライム：大噴出まで あと ${sl.left} ターン`, lw - 16, 240);
    g.font = `12px ${B.ui.fontFamily}`;
    g.fillStyle = '#e8d8f5';
    text(g, `ためこまれた EXP ${sl.exp}・能力 ${sl.stats.length}（${sl.name}を倒すと、ぜんぶ戻る）`, lw - 16, 260);
    g.restore();
  }
  // 呼び名（2026-12-01。魔性の力：battle/combatWebCore.js）
  const nick = exp.save?.currentRun?.nickname;
  if (nick && nick.floor === exp.save.currentRun.floor) {
    g.save();
    g.textAlign = 'right';
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.fillStyle = '#ff8fc8';
    text(g, `呼び名：「${nick.name}」（${nick.by}に付けられた）`, lw - 16, 284);
    g.restore();
  }
  // 繁華街：夜まで（夜になるまで、出口は開かない）
  const left = exp.nightLeft?.();
  if (left != null) {
    // 右上（地図の下）に
    g.save();
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.textAlign = 'right';
    g.fillStyle = left ? '#c9a6ff' : '#ff8fe0';
    // 出口の条件（夜を待つ・鍵を持つ子・遠くの灯り）
    const ex = exp.night?.exit ?? 'night';
    const open = Boolean(exp.district?.open);
    const head = ex === 'night' ? (left ? `☾ 夜まで あと ${left} ターン` : '☾ 夜：出口が開いた')
      : ex === 'key' ? (open ? '🔑 鍵で、出口が開いた' : '🔑 出口の鍵：鍵を持つ子を倒す')
        : '✦ 出口は灯っている（遠く）';
    text(g, head, lw - 16, 186);
    g.font = `12px ${B.ui.fontFamily}`;
    g.fillStyle = '#e8d8f5';
    const sub = ex === 'night' ? (left ? '出口は、夜になると現れる' : '街の子たちは、夜のほうが元気')
      : left ? `夜まで あと ${left} ターン（夜は、街の子が元気）` : '夜：街の子たちは、夜のほうが元気';
    text(g, sub, lw - 16, 206);
    g.restore();
  }

  bar(g, 16, 16, 200, 10, hero.hp / hero.maxHp, '#ff6b8a');
  const limit = Boolean(exp.combat?.limitOn?.());   // 限界（2026-12-01）：我慢のゲージは「絶頂ゲージ」（脈打つ濃い桃色。0 で果てる）
  bar(g, 16, 32, 200, 10, hero.mp / hero.maxMp, limit ? '#ff2d86' : '#6bb8ff');
  if (limit) {
    const pulse = 0.25 + 0.25 * Math.sin((performance?.now?.() ?? 0) / 180);
    g.save();
    g.strokeStyle = `rgba(255, 60, 160, ${(0.55 + pulse).toFixed(3)})`;
    g.lineWidth = 2;
    g.strokeRect(15, 31, 202, 12);
    // とどめの線（2026-12-22）：ここから下は、連携・最上位技・宣言を受けると、拘束の外でも果てる
    const at = B.limit?.finish?.enabled ? B.limit.finish.at : 0;
    if (at > 0) {
      // 数字に重ならないよう、線はバーの上と下のふちだけ。♥は、バーとスキルの枠のあいだ（10px）に収める
      const x = Math.round(16 + 200 * at);
      const low = hero.mp <= hero.maxMp * at;
      g.fillStyle = '#ffffff';
      g.fillRect(x - 1, 28, 2, 4);
      g.fillRect(x - 1, 42, 2, 3);
      g.save();
      g.translate(x, 49);
      drawShape(g, 'heart', low ? 9 : 7, low ? `rgba(255, 225, 240, ${(0.5 + pulse).toFixed(3)})` : '#ff8fc8');   // 切ったあとは、白く脈打つ
      g.restore();
    }
    g.restore();
  }
  // 負けの証「媚薬漬け」：我慢のバーが、桃色ににじむ（ゆっくり脈打つ）
  if (hasMark(exp.save.persistent, 'witchSuccubus')) {
    const pulse = 0.35 + 0.15 * Math.sin((performance?.now?.() ?? 0) / 600);
    g.save();
    g.fillStyle = `rgba(255, 90, 180, ${pulse.toFixed(3)})`;
    g.fillRect(16, 32, 200 * Math.max(0, Math.min(1, hero.mp / hero.maxMp)), 10);
    g.restore();
  }
  g.font = `12px ${B.ui.fontFamily}`;
  g.fillStyle = '#ffffff';
  text(g, 'HP ' + hero.hp + '/' + hero.maxHp, 22, 14);
  text(g, (limit ? '絶頂ゲージ ' : '我慢 ') + hero.mp + '/' + hero.maxMp, 22, 30);

  g.fillStyle = '#ffd36b';
  drawWeaponIcon(g, hero, B.ui.fontFamily);
  // 連続絶頂の残り：解放されてから chainTurns ターンのあいだ「♡ 連続絶頂まで あと N ターン」
  const sinceClimax = (exp.turnCount ?? 0) - (run.lastClimaxEndTurn ?? -Infinity);
  if (sinceClimax >= 0 && sinceClimax <= B.climax.chainTurns && !exp.base) {
    const left = B.climax.chainTurns - sinceClimax;
    g.save();
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const t = `♡ 連続絶頂 ×${(run.climaxChain ?? 1) + 1} まで、あと ${left} ターン`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    g.strokeText(t, 16, 150 + shiftY);   // 左上の枠の下（2026-12-17：堕ち度は左下の管の左へ移した）
    g.fillStyle = left <= 3 ? '#ff4fa3' : '#ffb3d9';
    g.fillText(t, 16, 150 + shiftY);
    g.restore();
  }
  // こぼれ連鎖の残り（2026-11-29）：「💧 こぼれ連鎖 ×N　×N+1 まで、あと M ターン」（こぼれるたびに、猶予が戻る）
  {
    const K = B.girls?.soleImp?.spill?.spillSkill;
    const ch = run.spillChain;
    const since = ch ? (exp.turnCount ?? 0) - ch.turn : Infinity;
    if (K && ch && since <= K.chainTurns && !exp.base) {
      const left = K.chainTurns - since;
      const y = (sinceClimax >= 0 && sinceClimax <= B.climax.chainTurns ? 210 : 192) + shiftY;
      const t = ch.n >= K.maxChain ? `♡ こぼれ連鎖 ×${ch.n}（いちばん上）……あと ${left} ターン` : `♡ こぼれ連鎖 ×${ch.n}　×${ch.n + 1} まで、あと ${left} ターン`;
      g.save();
      g.font = `bold 13px ${B.ui.fontFamily}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
      g.strokeText(t, 16, y);
      g.fillStyle = left <= 2 ? '#ff4fa3' : '#ff9fd0';
      g.fillText(t, 16, y);
      g.restore();
    }
  }
  // レベルの表示は ui/levelHud.js（経験値を吸われたときの演出つき）

  // 階の表示。ふわっと出て、ゆっくり消える（点滅しない）
  if (exp.bannerSec > 0) {
    const total2 = B.explore.bannerSec;
    const alpha = clamp01(Math.min(exp.bannerSec / 0.8, (total2 - exp.bannerSec) / 0.3));
    g.globalAlpha = alpha;
    g.font = `bold 48px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.fillStyle = '#ffffff';
    text(g, run.floor === 1 ? `${stage.name}　${run.floor}F` : `${run.floor}F`, lw / 2, lh * 0.28);
    g.globalAlpha = 1;
  }

  if (exp.onStairs) {
    const isExit = run.floor >= total;
    g.font = `bold 20px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd36b';
    text(g, isExit ? `E：出口から出る（${stage.short}クリア）` : `E：階段を${stairsVerb(run.stageId)}`, lw / 2, lh * 0.82);
  }
  g.restore();
}

/**
 * 淫魔城の塔の断面図（2026-12-05 作り直し）：画面の右はし。下から第 1〜6 階層。2 枚の階層は、下の階・上の階に分ける。
 *   いまいる所が光る。いちばん上で、城の主のハートが脈打つ
 */
function drawCastleTower(g, B, cl, lw, lh) {
  const W = 30;
  const x = lw - W - 10;
  const rowH = 30;
  const n = CASTLE_TIERS.length;
  const y0 = Math.round(lh * 0.5 - (n * rowH) / 2) + 30;
  const t = (globalThis.performance?.now?.() ?? 0) / 1000;
  g.save();
  g.globalAlpha = 0.85;
  g.fillStyle = 'rgba(20,6,18,0.7)';
  g.fillRect(x - 4, y0 - 30, W + 8, n * rowH + 36);
  for (let i = 0; i < n; i++) {
    const T = CASTLE_TIERS[i];
    const yy = y0 + (n - 1 - i) * rowH;   // 下が第 1 階層
    const here = T.no === cl.tier.no;
    const two = T.no >= 2 && T.no <= 5;
    const parts = two ? ['upper', 'lower'] : ['single'];
    parts.forEach((p, k) => {
      const ph = (rowH - 4) / parts.length;
      const py = yy + k * ph;
      const on = here && cl.level === p;
      g.fillStyle = on ? T.color : here ? 'rgba(255,143,192,0.35)' : T.no < cl.tier.no ? 'rgba(120,80,110,0.55)' : 'rgba(70,40,70,0.55)';
      g.fillRect(x, py, W, ph - 1);
      if (on) { g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, py + 0.5, W - 1, ph - 2); }
    });
    g.font = `bold 11px ${B.ui.fontFamily}`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    if (here) { g.fillStyle = '#ffffff'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.strokeText(T.name, x - 6, yy + rowH / 2 - 2); g.fillText(T.name, x - 6, yy + rowH / 2 - 2); }
  }
  // 城の主のハート
  const k = 1 + 0.15 * Math.sin(t * 3.2);
  const hx = x + W / 2;
  const hy = y0 - 16;
  g.fillStyle = '#ff5fb0';
  g.beginPath();
  g.moveTo(hx, hy + 6 * k);
  g.bezierCurveTo(hx - 10 * k, hy - 2 * k, hx - 6 * k, hy - 9 * k, hx, hy - 4 * k);
  g.bezierCurveTo(hx + 6 * k, hy - 9 * k, hx + 10 * k, hy - 2 * k, hx, hy + 6 * k);
  g.fill();
  g.restore();
}
