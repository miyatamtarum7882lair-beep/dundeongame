// File: src/app/draw/panels.js
// 画面の札（2026-12-27。src/main.js の render から切り出し）：右下の状態の印・搾り取られているあいだの能力値・ログの置き場所・開発の数字
import { B } from '../../data/balance.js';
import { attackPower } from '../../battle/heroBonus.js';
import { getMarkScore, MARK_TIER_NAMES, markTier } from '../../battle/learning.js';
import { debuffPanelWidth } from '../../ui/debuffPanel.js';
import { drawHeroStats, HERO_STATS_W } from '../../ui/heroStatsHud.js';
import { buildStatusEntries, drawStatusPanel, drawStatusTooltip } from '../../ui/statusPanel.js';
import { hudScaleOf, withHudScale } from '../../ui/uiKit.js';
import { ffBadgeLift } from '../holdButtons.js';
import { app } from '../state.js';
import { audio, clock, combat, eventState, exploration, floatLog, input, layers, save, timeMode } from '../core.js';
import { baseDock } from '../docks.js';
import { statSqueeze } from '../gaugeViews.js';
import { statusHud } from '../mapViews.js';

const W = B.render.logicalWidth;
const H = B.render.logicalHeight;
const font = B.ui.fontFamily;

/** 右下の状態の印（蓄積デバフの進み・バフ）。永続デバフは、ステータスの「能力・デバフ」へ（2026-12-15） */
export function drawStatusIcons(g) {
  const entries = buildStatusEntries({
    buffs: combat.buffs.entries(),
    afterglowTurns: combat.climax.afterglowLeft,
    erectTurns: combat.flashback.erectTurnsLeft(),
    erectTotalTurns: combat.flashback.erectTotalTurns(),
    smallTurns: combat.shrunk?.() ? (save.currentRun.shrinkUntil ?? -1) - (exploration.turnCount ?? 0) + 1 : 0,   // 小さくされている（2026-12-02）
    smallTotalTurns: 6,
    buffTurns: B.buffs.durationTurns
  }).concat(combat.conditions.entries(), combat.lagoonStatus());   // 水の都の子の、塗りたて・紅の跡も
  statusHud.k = hudScaleOf(save);
  statusHud.ay = H - 16 - ffBadgeLift();   // 早送りのボタンの、すぐ上から積む
  withHudScale(g, statusHud.k, W - 16, statusHud.ay, () => {
    statusHud.hits = drawStatusPanel(g, entries, { width: W, height: statusHud.ay + 16, fontFamily: font, maxWidth: debuffPanelWidth(B), size: B.debuffPanel.iconSize, gap: B.debuffPanel.iconGap });
  });
}

/** 状態の印にカーソルを合わせたら、名前と状態 */
export function drawStatusHover(g) {
  const p = input.pointer;
  if (!p.overCanvas || app.titleActive) return;
  const k = statusHud.k || 1;
  const x = W - 16 + (p.x - (W - 16)) / k;
  const y = statusHud.ay + (p.y - statusHud.ay) / k;
  const hit = statusHud.hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  if (hit) withHudScale(g, k, W - 16, statusHud.ay, () => drawStatusTooltip(g, hit, { fontFamily: font, width: W }));
}

let statsVis = 0;   // 攻撃力・耐性の欄の見え方（0〜1）
export const squeezedVis = () => statsVis;
/** 攻撃力・部位の耐性（2026-12-12）。2026-12-15：ふだんはステータスへ移した。搾り取られているあいだだけ、画面の右（地図・右上の知らせの下）へ取り出して見せる */
export function drawSqueezedStats(g, frozen) {
  statSqueeze.update(frozen ? 0 : clock.realDtSec);
  statsVis = Math.max(0, Math.min(1, statsVis + (statSqueeze.active() ? 4 : -1.5) * clock.realDtSec));
  if (app.titleActive || exploration.base || !save.currentRun?.hero || statsVis <= 0.01) return;
  const k = hudScaleOf(save);
  const RX = W - 16;   // 拡大の中心（右上のかど）
  const RY = 300;
  const held = statSqueeze.heldAtkFactor();
  const mul = combat.eco.attackMul() * held;
  g.save();
  g.globalAlpha = statsVis;
  const slots = withHudScale(g, k, RX, RY, () => drawHeroStats(g, {
    x: RX - HERO_STATS_W, y: RY, atk: attackPower(save, B) * mul, atkMul: Math.min(1, mul), time: clock.time,
    resistOf: (a) => statSqueeze.heldValue(`resist.${a}`) ?? combat.eco.resistanceOf(a), font, out: statSqueeze.outKeys()
  }));
  g.restore();
  const tx = (x) => RX + (x - RX) * k;
  const ty = (y) => RY + (y - RY) * k;
  statSqueeze.draw(g, {
    atk: { x: tx(slots.atk.x), y: ty(slots.atk.y), w: slots.atk.w * k, h: slots.atk.h * k },
    resist: Object.fromEntries(Object.entries(slots.resist).map(([a, s]) => [a, { cx: tx(s.cx), top: ty(s.top), w: s.w * k, h: s.h * k }]))
  });
}

/** 状態の印の列の、左の端（画面の座標。印が無ければ、画面の右の端） */
const statusLeft = () => statusHud.hits.reduce((x, h) => Math.min(x, W - 16 + (h.x - (W - 16)) * (statusHud.k || 1)), W);

/** ログの置き場所（2026-12-15：左下の、レベル・濃さ・ウェブの右から。2026-12-24：「拠点の用事」の帯の下に、2026-12-31：右下の状態の印に、文字がかからないように） */
export function logRect() {
  const x = Math.max(0, Math.round(app.hudClusterRight));
  if (exploration.base) return { x, y: 0, w: (baseDock.leftEdge() ?? W) - x - 8, h: H };
  return { x, y: 0, w: Math.min(W - 120, statusLeft()) - x, h: H };
}

/** 開発の数字（F3） */
export function debugLines() {
  const kittenScore = getMarkScore(save.persistent, 'kissDevil');
  const decisionText = timeMode.mode === 'DECISION' ? ` 残り ${(timeMode.decisionRatio * 100).toFixed(0)}%` : '';
  const boundText = timeMode.mode === 'BOUND'
    ? ` ターン ${timeMode.bound.ticks}（次まで ${(timeMode.boundTickProgress * 100).toFixed(0)}%）`
    : '';
  return [
    `時間 ${clock.time.toFixed(1)}s  ポーズ ${clock.paused ? [...clock.reasons].join(',') : 'なし'}`,
    `モード ${timeMode.mode}${decisionText}${boundText}`,
    `イベント ${eventState.state}（所有者 ${eventState.ownerId ?? '-'}）  我慢下限 ${eventState.mpFloor()}  終了待ち絶頂 ${eventState.pendingClimax}`,
    `音 ${audio.state}  同時発音 ${audio.voices.length}  SEファイル ${audio.buffers.size}件  作り置き ${audio.bake.stats().sounds}  途切れ ${audio.ctx?.playbackStats?.underrunEvents ?? '-'}回`,
    `ログ 表示 ${floatLog.lines.length}  待ち ${floatLog.queue.length}`,
    `仮の子（口） カモ度 ${kittenScore}（${MARK_TIER_NAMES[markTier(kittenScore, B)]}）`,
    `探索 ${save.currentRun.floor}F 位置(${exploration.hero.tx},${exploration.hero.ty}) ターン ${exploration.turnCount} 敵 ${exploration.units.filter((u) => u.kind === 'enemy').length} シード ${save.currentRun.seed}`,
    `拡大 ${layers.scale.toFixed(2)}倍  hires ${layers.hires.width}x${layers.hires.height}`,
    '',
    '1:ログ一式  2:SE順送り  3:BOUND切替  4:DECISION  5:イベントロック',
    '6:絶頂  7:同じ行を連続  8:セーブ  9:敗北を記録  0:近くの敵の技を順に確認  L:履歴  ESC:ポーズ'
  ];
}
