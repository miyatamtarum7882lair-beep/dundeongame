// File: src/app/firstTips.js
// はじめての案内の配線（2026-12-28）：いまの様子を集めて、札を決めて（core/firstTips.js）、出す（ui/firstTipsView.js）
import { FirstTips } from '../core/firstTips.js';
import { TIPS_OFF } from '../core/debugFlag.js';
import { B } from '../data/balance.js';
import { scheduleSave } from '../core/storage.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { FirstTipsView } from '../ui/firstTipsView.js';
import { app } from './state.js';
import { audio, clock, combat, exploration, layers, save, timeMode } from './core.js';
import { recapView } from './battleViews.js';
import { canExplore } from './scene.js';
import { baseDockState } from './camp.js';
import { baseDock } from './docks.js';
import { openGuide } from './menus.js';

const store = () => save.settings.tips;
const tips = new FirstTips({ store });
export const firstTipsView = new FirstTipsView({
  container: layers.container, B, save,
  onClose: () => { tips.close(); clock.resume('tip'); audio.playSE('uiTab'); scheduleSave(save); },
  onMore: (topic) => openGuide(topic)
});
window.addEventListener('resize', () => firstTipsView.fit());   // docks.js が、画面の層を合わせたあと

// ---- できたこと（回数）。設定の「もう一度出す」（seen を新しくする）で、数え直す ----
let count = null, counted = null, last = null;
const blank = () => ({ steps: 0, attacks: 0, skills: 0, climaxes: 0, floorsDown: 0, webOpened: false });
exploration.on('unitStep', (u) => { if (count && u === exploration.hero && !exploration.base) count.steps += 1; });

/** 前のコマと比べて、できたことを数える */
function tally() {
  if (counted !== store().seen) { counted = store().seen; count = blank(); last = null; }
  const run = save.currentRun;
  const now = {
    seed: run.seed, floor: run.floor, attackTurn: run.lastHeroAttackTurn ?? null, cd: Object.values(run.skillCd ?? {}).reduce((a, b) => a + b, 0),
    climax: save.persistent.stats.climaxCount
  };
  if (last && last.seed === now.seed) {
    if (now.attackTurn !== null && now.attackTurn !== last.attackTurn) count.attacks += 1;
    if (now.cd > last.cd) count.skills += 1;
    if (now.floor > last.floor) count.floorsDown += 1;
    if (now.climax > last.climax) count.climaxes += 1;
  }
  last = now;
  if (clock.reasons.has('heroWeb')) count.webOpened = true;
}

/** いちばん近い、見えている女の子までの距離 */
function nearestEnemy() {
  const h = exploration.hero;
  let d = Infinity;
  for (const u of exploration.units) if (u.kind === 'enemy' && u.hp > 0 && exploration.unitShown(u)) d = Math.min(d, chebyshev(u.tx, u.ty, h.tx, h.ty));
  return d;
}

let boundSec = 0, limitSec = 0;
/** 札の when・done が見る、いまの様子 */
function situation(dt) {
  const base = Boolean(exploration.base);
  const halted = [...clock.reasons].some((r) => r !== 'tip');
  const live = !halted && !combat.defeated && !combat.solo && !combat.climax.isClimax();
  boundSec = combat.bound && timeMode.mode === 'BOUND' && live ? boundSec + dt : 0;
  limitSec = !base && combat.limitOn() && live ? limitSec + dt : 0;
  const m = exploration.map, st = m?.stairs;
  return {
    ...count, base, halted,
    busy: halted || (base ? Boolean(baseDock.pop) || !baseDock.open : !canExplore() || Boolean(combat.defeated)),   // 拠点：ステージを選ぶ小窓と、場所が重なる
    runs: save.persistent.runCount, webReady: base && save.persistent.runCount > 0 && tips.wants('web') && baseDockState().todo.web > 0,
    enemyDist: base ? Infinity : nearestEnemy(), stairsSeen: !base && Boolean(st) && m.isVisible(st.x, st.y),
    inDomain: Boolean(exploration.map?.domains && combat.heroGirlDomain()),
    domainSign: !base && exploration.units.some((u) => u.intent?.kind === 'domain' && u.hp > 0),
    boundSec, limitSec, limit: limitSec > 0, choice: Boolean(app.choiceWait)
  };
}

/** 案内を出せる場面か（回想・模擬戦・題名・敗北の回想では出さない） */
const usable = () => !TIPS_OFF && !app.titleActive && !save.sandboxBackup && !exploration.arena && Boolean(exploration.hero) && !recapView.active();

/** 誘いの画面を、案内を読むまで待たせるか（app/wire/skillFx.js の choiceWaitFrame） */
export const tipHoldsChoice = () => usable() && tips.wants('tempt');

/** 毎フレーム（app/render.js） */
export function updateFirstTips() {
  if (!usable() || !tips.on) { if (tips.cur) { tips.cur = null; clock.resume('tip'); } firstTipsView.update(null); return; }
  tally();
  const dt = Math.min(0.1, clock.realDtSec);
  const tip = tips.update(situation(dt), dt);
  if (tip?.stop && tip !== firstTipsView.tip) { clock.pause('tip'); audio.playSE('heartPop'); }
  firstTipsView.update(tip);
}
