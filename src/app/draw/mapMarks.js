// File: src/app/draw/mapMarks.js
// マップの上に重ねるもの（2026-12-27。src/main.js の render から切り出し）：体のうしろの演出・名札・予告・こすり合わせ・体の上の演出
//   攻撃準備（aim）のあいだは、aim.dimPass でまとめて薄くする（2026-12-08）
import { B } from '../../data/balance.js';
import { ATTRS } from '../../data/enemies.js';
import { RUN_SKILLS_BY_ID } from '../../data/runSkills.js';
import { cutTo } from '../../ui/spriteClear.js';
import { drawGimmicks } from '../../ui/gimmickView.js';
import { drawSignature } from '../../ui/signatureView.js';
import { drawEnemyLabels } from '../../ui/enemyLabels.js';
import { drawAdventurerLabels } from '../../ui/adventurerLabels.js';
import { drawPropLabels } from '../../ui/propLabels.js';
import { drawIntentBadges } from '../../ui/intentBadges.js';
import { drawRiteHover } from '../../ui/npcRiteMarks.js';
import { hudScaleOf } from '../../ui/uiKit.js';
import { app } from '../state.js';
import { battleFx, bodyMarks, clock, combat, dungeonView, exploration, heartFx, input, kissMarks, save, sensual } from '../core.js';
import { charmBurn, charmDocks, charmStrike, charmTouch, crest, flashbackFx, npcView, pairView, skillHud, soloView } from '../battleViews.js';
import { aim, drawBaseLabels, drawHallMist, drawNpcLabels, drawRubGazeVeil, drawSurroundVignette, effects, hud, spriteClear, world } from '../mapViews.js';
import { bindQuietHidesLabel, heroHeadScreen } from '../scene.js';

const CLEAR = B.render.charMask;

/** 冒険者が吸われている表示を出す相手 */
export function shownNpcBinds() {
  if (app.titleActive) return [];
  return combat.adventurers().filter((a) => ((a.adv.binders.length && !(a.adv.down > 0)) || a.adv.absorb?.total > 0) && exploration.map.isVisible(a.tx, a.ty));   // 吸収のあいだも出す（2026-12-13）
}
/** 捕まっている冒険者の頭の上（冒険者の向きには左右されない） */
const npcAnchor = (a) => battleFx.toScreen(combat.body(a).x, combat.head(a).y - 118);   // 隣の子の名前・予告より上

/** 見えているこすり合わせの組すべて（それぞれ、その二人の頭上に出す。拘束中も出す） */
export function shownPairs() {
  if (app.titleActive) return [];
  return combat.bonds.active.filter((pr) => exploration.map.isVisible(pr.a.tx, pr.a.ty) || exploration.map.isVisible(pr.b.tx, pr.b.ty));
}
/** 二人の頭の上の真ん中（画面の論理座標） */
function pairAnchor({ a, b }) {
  return battleFx.toScreen((combat.body(a).x + combat.body(b).x) / 2, Math.min(combat.head(a).y, combat.head(b).y) - 72);
}
const drawPairs = (g, layer) => pairView.draw(g, pairAnchor, (u) => combat.theme(u), (pr) => combat.bonds.progress(pr), (pr) => combat.bonds.remainingSec(pr),
  (pr) => B.pairBond.stages.map((sec) => sec / combat.bonds.durOf(pr)), layer);   // さいごの前：段階の印（見とれて長くなった分、位置もずれる）

/**
 * 体のうしろに見えるもの（2026-12-27）：gHires がまだ空のうちに、じかに描いて、キャラの形に抜く（spriteClear.first）。名札・予告・数字は、このあと、上に描く
 *   床の魔法陣（ぜんぶ抜く）→ 足もとの光・霧・ハート・火花・フラッシュバックの輪（fx）→ 画面の色付け（tint。少しだけ抜く）
 */
export function drawBehindBodies(gHires) {
  aim.dimPass(gHires, (g) => spriteClear.first(g, !app.titleActive, (f, cut) => {
    battleFx.drawWorld(f, 'under');
    cut(CLEAR.floor);
    effects.drawDrainAuras(f);
    effects.drawHeroDensityAura(f);
    drawHallMist(f);
    battleFx.drawWorld(f, 'over');
    heartFx.draw(f);
    flashbackFx.drawOverlay(f);
    cut(cutTo(CLEAR.fx, CLEAR.tint));
    battleFx.drawTint(f);
    cut(CLEAR.tint);
  }));
  spriteClear.redraw(gHires, flashbackFx.strength() * CLEAR.keep);   // フラッシュバック：ぼけるのは景色だけ。キャラは、くっきり（2026-12-23）
  crest.drawVignette(gHires);
}

/** 床の仕掛け・拾いもの・夜の色 */
export function drawFloorMarks(gHires) {
  if (exploration.traps?.length) spriteClear.under(gHires, (f) => world.drawTraps(f));
  aim.dimPass(gHires, (g) => {
    drawGimmicks(g, exploration, combat, battleFx, B, clock.time, dungeonView.overlays);    // 結界・場・罠・投げキッス・分身の目印
    drawSignature(g, exploration, combat, battleFx, B, clock.time, dungeonView.overlays);   // 看板の攻め（新しい予告・地形・絶頂の宣言・暗闇）
  });
  world.drawNightTint(gHires);
  world.drawSpecialTiles(gHires);
  world.drawPickups(gHires);
  if (exploration.floorTraps?.some((t) => t.revealed)) spriteClear.under(gHires, (f) => world.drawFloorTraps(f));   // 見えている床のトラップ（罠見の水晶）。床の印なので、足の下に（2026-12-31）
}

/** 置き物・女の子・冒険者の名札 */
export function drawUnitLabels(gHires) {
  aim.dimPass(gHires, (g) => drawPropLabels(g));   // 泉・像・祭壇（2026-12-31：絵のあとに。隠れたり、画面の下で切れたりしない）
  aim.dimPass(gHires, (g) => drawEnemyLabels(g, dungeonView, save.persistent, B, clock.time, null, null, (u) => combat.dirTagOf?.(u), null, (u) => combat.comboTagLive?.(u) ?? null, bindQuietHidesLabel));
  aim.dimPass(gHires, (g) => drawAdventurerLabels(g, dungeonView, B, clock.time));
}

function drawIntents(g) {
  if (combat.bound || combat.defeated || combat.intentsHidden?.()) return;
  const view = combat.darkTurns > 0 ? { ...dungeonView, overlays: dungeonView.overlays.filter((o) => !combat.intentHiddenFor?.(o.unit)) } : dungeonView;
  drawIntentBadges(g, view, B, clock.time, (u) => (u.intent?.skillId ? combat.skillLabel(u.intent.skillId, u) : ''), hudScaleOf(save));
}

/** 予告の札・こすり合わせ・耳拘束・拠点の名札・霧 */
export function drawMapMarks(gHires) {
  aim.dimPass(gHires, (g) => {
    drawIntents(g);
    world.drawPairBonds(g);
    world.drawEarLocks(g);   // 耳拘束：吸い付いている子の演出
    spriteClear.pass(g, Boolean(pairView.fades?.size), (f) => drawPairs(f, 'back'), CLEAR.vision);   // 2026-12-23：うしろの子・主人公が、丸い絵の下に隠れない
    if (app.rubGaze) drawRubGazeVeil(g, app.rubGaze.k);
    drawNpcLabels(g);
    drawBaseLabels(g);   // 拠点の置き物・立ち姿の名札
    world.drawDarkness(g);
    world.drawDusk(g);   // 夕暮れの野ばら
    world.drawWarnTiles(g);    // 予告のマス（シーフちゃんの背中 など）
    world.drawHeroBadges(g);   // 主人公の頭の上の札（女の子の内部値）
    const head = heroHeadScreen();
    if (head) sensual.drawWorld(g, head);   // 汗・ハートの瞳・吐息（2026-12-15）
    world.drawDrainGlow(g);   // 吸った子の合図（2026-12-20）
    world.drawGearOwners(g);   // 付けられ物を付けた子の印・リードの紐（2026-12-02）
    world.drawDreamFog(g);   // 夢の霧（視界を奪う技）
  });
}

/** 演出・チャームポイント・吹き出し・体の痕・キスマーク */
export function drawFxOnTop(gHires) {
  aim.dimPass(gHires, (g) => {
    effects.drawAttackTiles(g);
    effects.drawPointerTile(g);
    if (!app.titleActive) drawRiteHover(g, combat, combat.pointerTile, input.pointer.overCanvas ? input.pointer : null, B);   // 危ないマス（捧げの場。2026-12-04）
    charmTouch.draw(g, (u) => combat.theme(u), (attr) => ATTRS[attr]?.label ?? '', B.ui.fontFamily);
    charmBurn.draw(g);   // 目に焼き付いたチャームポイント（見せつけ返し）
    for (const v of Object.values(charmDocks)) v.draw(g);   // 画面の端に残る絵
    // 当たった一瞬の印（衝撃・火花・斬撃）だけ、体の上に。床のもの・ハート・煙は、drawBehindBodies
    battleFx.drawWorld(g, 'hit');
    flashbackFx.drawArt(g);   // チャームポイントの一瞬（フラッシュバック）
    charmStrike.draw(g);   // チャームポイントで、直接責められる
    soloView.draw(g);   // 技で果てる「その子のシーン」：一枚絵と台詞（経験値のポップアップは、この上に）
    battleFx.drawWorld(g, 'text');
    skillHud.drawFlash(g);
    spriteClear.pass(g, Boolean(battleFx.screen?.length), (f) => battleFx.drawScreen(f), CLEAR.tint);
    if (app.surroundK > 0.01) drawSurroundVignette(g, app.surroundK);   // 包囲：画面が狭く暗く（2026-11-30。HUD の下）
    bodyMarks.draw(g);   // 体の痕（キスマークの下に）
    kissMarks.draw(g);
    sensual.drawScreen(g);   // キスマークのつや（2026-12-15）
  });
}

/** 攻撃準備：なぞっている向き・長押しの輪・当たるマスと、だれがどこにいるか（HUD の下・演出の上） */
export function drawAiming(gHires) {
  aim.drawDrag(gHires);
  if (app.holdCue) aim.drawHold(gHires, app.holdCue);   // 輪が満ちると、時間が止まる（2026-12-09）
  if (app.inspectCue) aim.drawHold(gHires, app.inspectCue);   // 輪が満ちると、敵を調べる
  aim.draw(gHires);
  drawSkillReach(gHires);
}

/** 左上のスキルに、カーソルを合わせた（2026-12-27）：いま向いているほうへ使うと、当たるマス */
function drawSkillReach(g) {
  const slot = aim.active() || clock.paused || combat.bound ? null : hud.hovered();
  const d = exploration.hero?.dir;
  if (slot?.kind !== 'skill' || !d) return;
  const pv = combat.aimPreview(slot.id, Math.sign(d.dx), Math.sign(d.dy));
  effects.drawTiles(g, pv.tiles, { color: pv.why ? '#c9c3d9' : RUN_SKILLS_BY_ID[slot.id].color ?? '#ffe066', fillA: 0.26, lineA: 0.95, width: 2.5 });
  if (pv.move) effects.drawTiles(g, [pv.move], { color: '#7fd0ff', fillA: 0.35, lineA: 1, width: 3, inset: 8 });
}

/** 見とれて拡大しているこすり合わせ（チャームポイントとゲージ）・吸われている冒険者：いちばん前に */
export function drawGazed(gHires) {
  aim.dimPass(gHires, (g) => drawPairs(g, 'front'));
  if (!skillHud.banner) npcView.draw(gHires, npcAnchor, (u) => combat.theme(u), (a) => combat.adventurerLevel(a));   // 技名の帯の間は出さない
}
