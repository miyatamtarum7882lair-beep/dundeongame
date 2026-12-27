// File: src/app/battleViews.js
// 戦いの画面の部品（2026-12-27。src/main.js から切り出し）：一枚絵・見つめる・拘束・こすり合わせ・単独の場面・我慢とレベルの表示
import { HeartCursor } from '../ui/heartCursor.js';
import { CharmTouchView } from '../ui/charmTouchView.js';
import { getCharmPoints, getCharmPointsForAttr } from '../data/charmPoint.js';
import { B } from '../data/balance.js';
import { CharmBurnView } from '../ui/charmBurnView.js';
import { FlashbackFx } from '../ui/flashbackFx.js';
import { InputGate } from '../core/inputGate.js';
import { SkillHud } from '../ui/skillHud.js';
import { EnemyChoiceView } from '../ui/enemyChoiceView.js';
import { decisionSpeed } from '../core/timeMode.js';
import { BoundCharmView } from '../ui/boundCharmView.js';
import { getSoftness, softHearts, softnessTier } from '../battle/softness.js';
import { PairBondView } from '../ui/pairBondView.js';
import { NpcBindView } from '../ui/npcBindView.js';
import { createOffscreenCues } from '../ui/offscreenCues.js';
import { DrainFx } from '../ui/drainFx.js';
import { bindSideOf } from '../ui/boundCharmMath.js';
import { LevelHud } from '../ui/levelHud.js';
import { CorruptionCrest } from '../ui/corruptionCrest.js';
import { DefeatRecapView } from '../ui/defeatRecapView.js';
import { withSpriteFallback } from '../ui/girlArt.js';
import { Heartbeat } from '../core/heartbeat.js';
import { EncoreShowView } from '../ui/encoreShowView.js';
import { SoloSceneView } from '../ui/soloSceneView.js';
import { scheduleSave } from '../core/storage.js';
import { viewZoom } from '../ui/viewZoom.js';
import { CharmStrikeView } from '../ui/charmStrikeView.js';
import { MINIMAP_TOP } from '../ui/minimap.js';
import { createWebProgressToast } from '../ui/webProgressToast.js';
import { GirlGrowthView } from '../ui/girlGrowthView.js';
import { app } from './state.js';
import { loadEnemyPortrait, save, hasCharmVariant, exploration, layers, combat, battleFx, audio, charmCfg, heroMpRatio, bgm } from './core.js';

// チャームポイントにカーソルを合わせたときだけ、カーソルが大きなハートになる
export const heartCursor = new HeartCursor(document.body);

// ---- 見つめる・チャームポイントに触れる ----
export const charmTouch = new CharmTouchView({
  loadPortrait: (id) => loadEnemyPortrait(id),
  getPoints: (id) => getCharmPoints(save.persistent, id, B.charm).filter((p) => !hasCharmVariant(id, p.attr)),   // 別の画像を持つ部位は、一枚絵の上に的を出さない
  getDrained: (id) => save.persistent.drainedBy?.[id] ?? 0,
  getChain: () => save.currentRun.inviteChain ?? 0,
  B
});
// 見せつけ返し：目に焼き付いたチャームポイントの残像
export const charmBurn = new CharmBurnView({
  loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),
  getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
  turnsLeft: () => save.currentRun.heroStatus?.statuses?.find((s) => s.id === 'charmBurn')?.turns ?? 0,
  fontFamily: B.ui.fontFamily
});
// 画面の端に残る絵（チャームポイントのイベント。docs/girls/charm-events.md）
//   succ：おっぱい負けのあいだ、右下に胸が焼き付く／plump：むちむちギャルが見物しているあいだ、右上から見ている
export const charmDocks = {
  succ: new CharmBurnView({
    loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),
    getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
    turnsLeft: () => ((exploration.combat.meter?.('bustSuccubus.addict') ?? 0) >= (B.girls.bustSuccubus?.addict?.loseAtEarly ?? 85) ? 1 : 0),
    fontFamily: B.ui.fontFamily,
    dock: { x: 1280 - 104, y: 540, r: 62 },
    caption: (b) => `焼き付いた ${b.name}の胸`
  }),
  plump: new CharmBurnView({
    loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),
    getPoints: (id) => getCharmPoints(save.persistent, id, B.charm),
    turnsLeft: () => (exploration.combat.girlAny?.('watching') ? 1 : 0),
    fontFamily: B.ui.fontFamily,
    dock: { x: 1280 - 96, y: 150, r: 52 },
    caption: (b) => `${b.name}が見ている`
  })
};

export const flashbackFx = new FlashbackFx({
  cfg: B.flashbackFx,
  render: B.render,
  getTargets: () => (layers.pixel ? [layers.pixel] : [])
});
export const inputGate = new InputGate({
  lockSec: B.flashbackFx.inputLockSec,
  isActive: () => combat.flashback.isErect()
});
export const skillHud = new SkillHud({
  cfg: B.stage,
  render: B.render,
  fontFamily: B.ui.fontFamily,
  getSettings: () => save.settings,
  toScreen: (x, y) => battleFx.toScreen(x, y)
});

export const enemyChoiceView = new EnemyChoiceView({
  cfg: B.temptation,
  fontFamily: B.ui.fontFamily,
  loadPortrait: loadEnemyPortrait,
  onChoose: (answer) => combat.resolveChoice(answer),
  onWarning: () => audio.playSE('choiceWarning'),
  onBeat: (strength) => audio.playSE('lowMpHeartbeat', { gain: 0.45 + 0.4 * strength }),
  // 迷っているあいだの、ささやき（2026-12-11）：深まる誘い・手が寄った・すがる・手を止めた
  onWhisper: (kind) => audio.playSE({ push: 'sweetWhisper', last: 'closeBreath', hover: 'kissAir', plea: 'sweetWhisper', slip: 'insultGiggle' }[kind] ?? 'sweetWhisper', { gain: kind === 'slip' ? 0.5 : 0.7 }),
  isReduced: () => save.settings.flashback === 'reduced',
  timerSpeed: () => decisionSpeed(save.settings, B)   // 設定「選択肢の制限時間」（2026-12-09）
});

export const boundCharm = new BoundCharmView({
  cfg: charmCfg,
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm),
  loadPortrait: loadEnemyPortrait,
  getHero: () => exploration.hero
});
boundCharm.canTouch = (u) => (combat.bound?.defeatShow ? null : combat.boundTouchReachable(u));
boundCharm.getSoft = (u, attr) => {
  const v = getSoftness(u.speciesId, attr, B, save.persistent);
  return { hearts: softHearts(v, B), melting: softnessTier(v, B) === 'melting' };
};

// 敵どうしのこすり合わせのカットイン
export const pairView = new PairBondView({
  loadPortrait: loadEnemyPortrait,
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)[0],
  getCharmCfg: () => charmCfg,
  fontFamily: B.ui.fontFamily,
  pulseSec: B.pairBond.pulseSec,
  stages: B.pairBond.stages,
  durationSec: B.pairBond.durationSec,
  cfg: B.pairBond.view
});
// 冒険者が吸われている様子（吸っている子のチャームポイントの一枚絵）。カーソルを合わせ続けると、見入ってしまう
export const npcView = new NpcBindView({
  loadPortrait: loadEnemyPortrait,
  getPoints: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm),   // 拘束と同じチャームポイント
  getCharmCfg: () => charmCfg,
  fontFamily: B.ui.fontFamily,
  cfg: { breakHits: B.npcAbsorb?.breakHits ?? 3 }
});

export const offscreenCues = createOffscreenCues({ B, combat, exploration, toScreen: (x, y) => battleFx.toScreen(x, y) });   // 画面の外の気配
export const drainFx = new DrainFx({
  cfg: B.drainFx,
  render: B.render,
  getSettings: () => save.settings,
  getState: () => {
    const hero = exploration.hero;
    const climax = combat.climax;
    return {
      mpRatio: heroMpRatio(),
      threat: app.threatLevel,
      // The particle origin follows the center used by the bound charm portraits.
      hero: { x: charmCfg.anchorX, y: charmCfg.anchorY },
      climax: climax.isClimax()
        ? { progress: climax.duration > 0 ? Math.min(1, climax.elapsed / climax.duration) : 0 }
        : null,
      binders: (combat.bound?.binders ?? []).map((binder) => {
        const side = bindSideOf(
          binder.unit.tx - hero.tx,
          binder.unit.ty - hero.ty,
          hero.dir
        );
        return {
          front: { dx: 0, dy: -1 },
          back: { dx: 0, dy: 1 },
          left: { dx: -1, dy: 0 },
          right: { dx: 1, dy: 0 }
        }[side];
      })
    };
  }
});
export const levelHud = new LevelHud({ B, getSettings: () => save.settings });
// 堕ち度のハートの刻印。段階が上がると BGM も甘くなる
export const crest = new CorruptionCrest({ B, getPersistent: () => save.persistent, getSettings: () => save.settings });
bgm.setMood(crest.state.mood);

// 敗北の回想。表示中はゲームの時計を止める
export const recapView = new DefeatRecapView({ fontFamily: B.ui.fontFamily,
  loadPortrait: withSpriteFallback(loadEnemyPortrait)   // 一枚絵が無い子は、ドット絵で（2026-12-08）
});

export const heartbeat = new Heartbeat({
  cfg: B.drainFx.heartbeat,
  onBeat: ({ k }) => audio.playSE('lowMpHeartbeat', { gain: 0.6 + 0.4 * k })
});

/** その子のチャームポイントの絵（直接責められる・一瞬のアップ）の、マップの座標。lower：2 つ目の数字（少し下に） */
export const anchoredCallouts = [];   // 絵の上に出した知らせの時刻（積む高さ）

// おかわりの誘い：吸い取った経験値を、チャームポイントで見せびらかす
export const encoreShow = new EncoreShowView({
  loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),   // チャームポイントごとの別の画像（2026-12-01：部位が渡っていなかった）
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)[0],
  getCharmCfg: () => charmCfg,
  fontFamily: B.ui.fontFamily
});
// 技で果てる「その子のシーン」
export const soloView = new SoloSceneView({
  B,
  loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),   // チャームポイントごとの別の画像（2026-12-01：部位が渡っていなかった）
  onPeak: () => { if (!combat.soloPeak()) soloView.climaxEnded(); },
  onEnd: () => { combat.soloEnd(); scheduleSave(save); },
  onBeat: (i) => combat.soloFlowBeat(i),   // 流れの型の段：経験値が濃くなる
  playSE: (id, opts) => audio.playSE(id, opts),
  getPoint: (speciesId, attr) => getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)?.[0] ?? null   // その技の部位のチャームポイント
});

// その子のシーン：吸われた経験値は、吸った子の一枚絵の上に（画面の座標 → マップの座標）
export const soloAnchorWorld = (unit) => {
  const a = soloView.anchorFor(unit);
  if (!a) return null;
  const w = viewZoom.invert(a);   // 限界の寄り（2026-12-01）
  return { x: w.x + exploration.camera.x, y: w.y + exploration.camera.y };
};

// チャームポイントで直接責められる（拘束の遅いリズム・必殺技）。フラッシュバックを切っていれば出さない
export const charmStrike = new CharmStrikeView({
  loadPortrait: (id, attr) => loadEnemyPortrait(id, attr),   // チャームポイントごとの別の画像（2026-12-01：部位が渡っていなかった）
  getPoints: (id, attr) => getCharmPointsForAttr(save.persistent, id, attr, B.charm),
  charmCfg,
  // 一枚絵が無い子：吸われる流れは、マップの上のその子の胸のあたりへ（2026-12-15）
  unitAnchor: (unitId) => {
    const u = exploration.units.find((x) => x.id === unitId);
    return u ? battleFx.toScreen(combat.body(u).x, combat.body(u).y - 10) : null;
  }
});

// スキルウェブが進んだ：右上に、その子のウェブを小さく出して、開いたノードを 1 つずつ光らせる（2026-12-09）
// 2026-12-12：右上の地図（ミニマップ）に重ならないよう、地図の左に出す（地図を出していなければ、右上の隅）
const webToastAnchor = () => {
  const r = layers.container.getBoundingClientRect();
  const k = r.width / B.render.logicalWidth;
  const mapW = save.settings.showMinimap && exploration.map ? exploration.map.w * B.explore.minimapScale + 16 + 4 + 12 : 12;
  return { top: r.top + MINIMAP_TOP * k, right: window.innerWidth - r.right + mapW * k };   // 2026-12-15：上の行は、階の名前
};
export const webToast = createWebProgressToast({ save, B, playSE: (id, o) => audio.playSE(id, o), fontFamily: B.ui.fontFamily, anchor: webToastAnchor });

// 2026-12-11：女の子が、どれだけ強くなったか（捧げの泉・祭壇・儀式・拘束。battle/combatGrowth.js）：画面の上の真ん中にカード
export const girlGrowth = new GirlGrowthView({ save, B, font: B.ui.fontFamily, playSE: (id, o) => audio.playSE(id, o) });
