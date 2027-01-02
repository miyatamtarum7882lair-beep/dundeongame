// File: src/app/core.js
// ゲームの土台（2026-12-27。src/main.js から切り出し）：セーブ・時計・音・探索・戦闘・マップの描画・画面の層・入力。ほかの src/app のファイルは、ここから取り込む
//   ここは、ほかの src/app のファイル（state.js のほか）を取り込まない。取り込むと、作る順がくずれる
import { installRichTheme } from '../ui/richTheme.js';
import { loadSave } from '../core/storage.js';
import { setProfileSizeProvider } from '../ui/profileSheet.js';
import { setLookProvider, setSheetPins } from '../ui/spriteSheet.js';
import { getGirlLook } from '../data/girlLooks.js';
import { GameClock } from '../core/timer.js';
import { AudioEngine } from '../core/audio.js';
import { B } from '../data/balance.js';
import { BgmPlayer } from '../core/bgm.js';
import { AmbiencePlayer } from '../core/ambience.js';
import { EventState } from '../core/eventState.js';
import { TimeMode } from '../core/timeMode.js';
import { FloatLog } from '../ui/floatLog.js';
import { DebugHud } from '../ui/debugHud.js';
import { Exploration } from '../dungeon/exploration.js';
import { DungeonView } from '../ui/dungeonView.js';
import { setCompanionKegareOf } from '../ui/companionView.js';
import { stageRoster } from '../data/stages.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { castlePlanIds } from '../battle/castleCall.js';
import { initPortraitLoader } from '../ui/portraitLoader.js';
import { HeartFx, loadHeartOverrides } from '../ui/heartFx.js';
import { KissMarkLayer, loadKissmarkOverrides } from '../ui/kissmark.js';
import { BodyMarkLayer, loadBodyMarkOverrides } from '../ui/bodyMarks.js';
import { SensualFx } from '../ui/sensualFx.js';
import { BattleFx } from '../ui/battleFx.js';
import { createLayers, fitLayers, clientToLogical } from '../core/renderScale.js';
import { watchGpuCanvas } from '../ui/gpuReset.js';
import { installTextStamp } from '../ui/textStamp.js';
import { viewZoom } from '../ui/viewZoom.js';
import { Input } from '../core/input.js';
import { setKeyNames } from '../data/keys.js';
import { createCharmArt } from '../ui/charmArt.js';
import { spatialFor } from '../core/spatialPan.js';
import { loadHeartBurstImages } from '../ui/fx/fire.js';

installRichTheme();   // 2026-12-15：画面（DOM）の共通の見た目（ボタンの光・パネルの登場・スクロールバー）

// ---- セーブ・時計・音 ----
export const save = loadSave();
// 子ごとの見た目（髪型・髪の色）：ドット絵は、セーブに選んである見た目で描く
setLookProvider((id) => getGirlLook(save.persistent, id));
setProfileSizeProvider(() => save.settings.bustSize);
export const clock = new GameClock();
export const audio = new AudioEngine(B);

audio.setVolume(save.settings.volume);
audio.setSpatialEnabled(save.settings.spatialAudio);
export const bgm = new BgmPlayer({ audio, B });
bgm.play('explore');
export const ambience = new AmbiencePlayer({ audio, B });   // マップごとの環境音（2026-12-28。録音だけ）

export const eventState = new EventState(B);
export const timeMode = new TimeMode(B, () => save.settings);
export const floatLog = new FloatLog(B, { onSE: (id) => id && audio.playSE(id) });
export const debugHud = new DebugHud();
export const exploration = new Exploration(B, save);
export const dungeonView = new DungeonView(B);
dungeonView.bindPoseOk = (u) => combat.bindPoseOk(u);   // 拘束を解いた子が、拘束の姿のまま残らないように（2026-12-12）
dungeonView.kegareOf = (id) => save.persistent.companions?.[id]?.kegare ?? 0;   // 仲間の穢れ（名札。2026-12-03）
dungeonView.watchingOf = (u) => Boolean(combat.companionWatchingHero?.(u));   // 見られている目（2026-12-04）
setCompanionKegareOf((id) => save.persistent.companions?.[id]?.kegare ?? 0);   // 話しかけた画面の立ち絵も、穢れで乱れる
// ドット絵（2026-12-27）：いつも出る 5 人は、はじめに読む。敵の子は、ステージに入るとき（readyStageSprites）・はじめて出たとき（dungeonView.viewFor）に読む
//   前は、ここで全員分（257 枚・1.8GB）を読んで、そのまま持っていた
const CAST_IDS = ['hero', 'gyousyoumaid', 'priest', 'mage', 'monk'];
dungeonView.preload(CAST_IDS);
export const stageGirlIds = () => {
  const run = save.currentRun;
  if (exploration.base || !run.stageId) return [];
  const own = [...stageRoster(run.stageId, save.persistent)];
  if (run.stageId !== 'brothel' || !run.castleCast) return own;
  return [...new Set([...own.filter((id) => ENEMIES_BY_ID[id]?.boss), ...castlePlanIds(run.castleCast)])];   // 淫魔城：城の主と、この冒険で城に来ている子（battle/castleCall.js）
};
export const livingSprites = () => exploration.units.filter((u) => u.kind !== 'statue').map((u) => u.spriteId).filter(Boolean);   // 像は、立ち姿の絵だけ（ui/spriteActor.js の still）
setSheetPins(() => [...CAST_IDS, ...stageGirlIds(), ...livingSprites()]);

// ---- 演出 ----
initPortraitLoader(B);
export const heartFx = new HeartFx(B, () => save.settings);
export const kissMarks = new KissMarkLayer(B, () => save.settings);
export const bodyMarks = new BodyMarkLayer(B, () => save.settings);   // 体の痕（2026-12-02。ui/bodyMarks.js）
kissMarks.setArea('screen', { x: 0, y: 0, w: B.render.logicalWidth, h: B.render.logicalHeight });
// 2026-12-15：吐息のもや・汗・キスマークのつや・ハートの瞳（ui/sensualFx.js。public/assets/fx の画像）
export const sensual = new SensualFx();
kissMarks.onStamp = (m) => sensual.sparkle(m.x, m.y, Math.min(1.6, m.scaleX));
loadHeartOverrides();
loadKissmarkOverrides();
loadBodyMarkOverrides();   // 部位の痕の画像（あれば。2026-12-12）
loadHeartBurstImages();   // 弾けるハートの画像（あれば。2026-12-12）
export const battleFx = new BattleFx(B, {
  hearts: heartFx,
  kissMarks,
  getCam: () => exploration.camera,
  getSettings: () => save.settings
});

export const layers = createLayers(document.getElementById('game'), B);
// 2026-12-18：GPU が落ちて戻ったら、覚えた絵をぜんぶ描き直す（前は、マップだけ真っ黒のままになった。ui/gpuReset.js）
watchGpuCanvas(layers.pixel, '2d pixel');
watchGpuCanvas(layers.hires, '2d hires');
// 2026-12-19：動く字（弾む数字・揺れる呼びかけ・カメラが動くあいだのマップの字）は、絵にして貼る（そのまま描くと、字 1 つで毎コマ 1ms 以上かかっていた。ui/textStamp.js）
installTextStamp(layers.gPixel);
installTextStamp(layers.gHires);
viewZoom.ky = B.render.tilt ?? 1;   // 半 3D の傾き（2026-12-02）
viewZoom.py = B.render.logicalHeight / 2;

/** 描く絵の大きさを、画面と設定に合わせる（はじめ・窓の大きさ・設定が変わったとき） */
export const fitScreen = () => fitLayers(layers, B, save.settings.integerScaleOnly, save.settings.mapFine !== false);
fitScreen();

export const input = new Input(window);
/** キーの割り当てを、入力と、画面に出すキーの名前へ渡す（はじめと、設定で変えたとき） */
export function applyKeys() {
  input.setBindings(save.settings.keyBindings);
  setKeyNames(save.settings.keyBindings);
}
applyKeys();
input.setPointerMapper((x, y) => clientToLogical(layers.hires, B, x, y));
input.attach();

eventState.on('watchdog', (owner) => {
  floatLog.push({ text: `イベントのロックを強制解除しました（${owner}）`, color: 'red', mark: '■', importance: 'major' });
});

export const combat = exploration.combat;

combat.viewTilt = () => viewZoom.heightK();   // 足もとからの高さ → ワールドの北への量（傾き・遠近。2026-12-02）
// 2026-12-03：遠近のとき、床の点 (wx, wy) から高さ h の点が、画面で重なる床の点（ワールド）。
//   前は、高さを主人公の足もとの縮みで北へずらすだけで、台の上（高さ 120）や主人公から離れた所では、演出が体からずれていた
//   h：床・像の高さ（立体）。up：キャラの体の高さ（キャラは立て札のように、奥行きの大きさで描くので、画面で up × 大きさ だけ上）
combat.viewPoint = (wx, wy, h, up = 0) => {
  const P = viewZoom.persp;
  if (!P.on) return null;
  if (!h && !up) return { x: wx, y: wy };
  const raw = battleFx.toScreenRaw(wx, wy);
  const q = P.ground(raw.x, raw.y, h);
  if (q.z <= 1) return null;
  // 2026-12-06：遠くの子の頭の上が、地平線より上になると床の点が無く、傾きの式に落ちて、文字が体から大きくずれていた。地平線の少し下で止める
  const horizon = P.SY - (P.F * P.b) / Math.max(1e-6, P.a);
  const g = P.fromScreen(q.x, Math.max(horizon + 3, q.y - up * q.s));
  return g ? { x: wx + g.x - raw.x, y: wy + g.y - raw.y } : null;
};
// 主人公の体の位置（文字・吹き出しが重なったら薄くする。2026-12-02）
battleFx.getHero = () => {
  const h = exploration.hero;
  if (!h || exploration.base) return null;
  return { x: combat.body(h).x, top: combat.head(h).y - 10, feet: combat.feetY(h) };   // 高い床の上でも（2026-12-03）
};

timeMode.tickSecProvider = () => combat.climax.boundTickSec();

export const { charmCfg, loadEnemyPortrait, hasCharmVariant, openCharmEditor } = createCharmArt({ B, save });

export const later = (sec, fn) => (sec > 0 ? clock.after(sec, fn) : fn());

export const heroMpRatio = () => (combat.hs.maxMp > 0 ? combat.hs.mp / combat.hs.maxMp : 1);

/** その場所の音の向き（左右・後ろ・距離。core/spatialPan.js） */
export function spatialAudioOptions(tx, ty) {
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) {
    return { pan: 0, vertical: 0, behind: false };
  }
  const hero = exploration.hero;
  const dx = tx - hero.tx;
  const dy = ty - hero.ty;
  // 耳に吸い付いている子の音は、その耳から（キスの音と同じ側。2026-11-29：双子が両耳にいると、技の音だけ真ん中や反対から聞こえた）
  const ear = combat.earPanAt?.(tx, ty);
  if (ear != null) return { pan: ear, vertical: 0, behind: false, dist: 1, near: 1 };   // 耳に吸い付いている：耳元（2026-12-02）
  // 両耳をふさがれている（耳拘束）：方向つきの音から、左右と前後の向きが消える（どちらから来るか分からない。こもらせはしない）
  if (combat.bothEarsLocked?.()) return { pan: 0, vertical: 0, behind: false };
  return spatialFor(dx, dy, hero.dir, B.spatial);   // 2026-12-02：距離と耳元（横の隣は、耳のすぐそばで）
}
