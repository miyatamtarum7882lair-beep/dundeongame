// File: src/app/wire/skillFx.js
// 配線：技の名前・当たり・姿・フラッシュバック（2026-12-27。src/main.js から切り出し）
import { hearMaid } from '../../ui/profileMood.js';
import { markDebuffFire } from '../../ui/debuffPanel.js';
import { bindSideOf } from '../../dungeon/gridMath.js';
import { getCharmPointsForAttr } from '../../data/charmPoint.js';
import { B } from '../../data/balance.js';
import { buildCharmCanvas } from '../../ui/charmCanvas.js';
import { FLIRT_TAG, flirtTag, isCutePose } from '../../ui/flirtPose.js';
import { recoilWait } from '../../ui/recoil.js';
import { viewZoom } from '../../ui/viewZoom.js';
import { getSpriteSheet } from '../../ui/spriteSheet.js';
import { installGameAudio } from '../../ui/gameAudio.js';
import { flashbackSeFor } from '../../data/flashbackData.js';
import { app } from '../state.js';
import { tipHoldsChoice } from '../firstTips.js';
import { combat, loadEnemyPortrait, clock, later, audio, exploration, timeMode, save, charmCfg, battleFx, dungeonView, spatialAudioOptions, floatLog } from '../core.js';
import { skillHud, inputGate, flashbackFx, charmStrike, anchoredCallouts, girlGrowth, soloView, enemyChoiceView, charmTouch } from '../battleViews.js';
import { statSqueeze, heroWebHud, drainAudio } from '../gaugeViews.js';
import { hud } from '../mapViews.js';
import { bindQuietDrops } from './drains.js';

combat.on('maidReaction', (info) => {
  if (info.unit && exploration.units.includes(info.unit)) hearMaid(dungeonView.viewFor(info.unit), info);
});
combat.on('skillName', (info) => {
  skillHud.show(info);
  // 最上位技：帯に、その子の一枚絵を出す
  if (info.ultimate && info.raceId) void loadEnemyPortrait(info.raceId).then((img) => skillHud.setPortrait(info.raceId, img)).catch(() => {});
  if (info.ultimate && info.raceId2) void loadEnemyPortrait(info.raceId2).then((img) => skillHud.setPortrait(info.raceId2, img)).catch(() => {});   // 組み合わせ技：二人目
});
combat.on('skillFlash', (info) => skillHud.flash(info));
combat.on('skillLine', (info) => skillHud.say(info));   // 技の最中の台詞：画面の下に字幕（2026-12-05）
// 永続デバフが効いた瞬間（吸われた瞬間など）：欄のアイコンが光る
combat.on('debuffFire', ({ id }) => markDebuffFire(id, clock.time));
// 特別な階に入った：名前と説明を、帯で
combat.on('floorTheme', ({ name, desc, color }) => {   // ログは combat の log（floorTheme）が出す
  skillHud.show({ key: 'floorTheme', title: `特別な階：${name}`, sub: desc, color, holdSec: 4.2 });
  later(0.5, () => audio.playSE('floorTheme'));   // 2026-12-11（階に着いた音のあとに）
});
exploration.on('heroTurnDone', () => {
  if (!combat.bound && timeMode.mode === 'TURN') {
    inputGate.onAction(Math.max(0, exploration.busySec ?? 0));
    if (combat.flashback.erectTurnsLeft() > 0) combat.flashback.onHeroTurn();
  }
});

async function attachFlashbackArt(id, speciesId, attr, skillId, tx, ty) {
  try {
    const hero = exploration.hero;
    const side = bindSideOf(tx - hero.tx, ty - hero.ty, hero.dir);
    const img = await loadEnemyPortrait(speciesId, attr);   // その部位の別の画像があれば、それ
    if (!img) return;
    const point = getCharmPointsForAttr(save.persistent, speciesId, attr, B.charm)[0];
    const canvas = buildCharmCanvas(img, point, {
      ...charmCfg,
      outputPx: B.flashbackFx.art.outputPx
    }, side);
    flashbackFx.setArt(id, canvas);
  } catch (error) {
    console.error('フラッシュバックの絵を読み込めませんでした', error);
  }
}

// 吸った数字（drain：吸った子）：その子のチャームポイントの絵が出ていれば、ドット絵（主人公の頭の上）ではなく、絵の上に（2026-11-23）
//   絵は数字より少し遅れて出ることがあるので、数字が出る瞬間に場所を決める
combat.on('fx', (e) => {
  if (bindQuietDrops(e)) return;   // 拘束中・絶頂中の小さな数字（2026-12-08）
  if (e.type === 'damage' && e.drain != null) {
    later(e.delay ?? 0, () => {
      const p = charmAnchorWorld(e.drain, String(e.text ?? '').startsWith('EXP'));
      battleFx.handle(p ? { ...e, delay: 0, x: p.x, y: p.y } : { ...e, delay: 0 });
    });
    return;
  }
  // 技で付いたデバフ（hold）：その子のチャームポイントの絵が出ていれば、絵の上に。読めるように、絵を少し長く残す（2026-11-27）
  if (e.type === 'callout' && e.drain != null) {
    const u = exploration.units.find((x) => x.id === e.drain);
    if (u && e.hold) charmStrike.holdFor(u.speciesId, (e.delay ?? 0) + 1.3);
    later(e.delay ?? 0, () => {
      const p = charmAnchorWorld(e.drain, false, false);
      // 続けて出た知らせ（デバフ・まき散らし）は、重ならないように上へ積む（1.2 秒のあいだ）
      const now = performance.now();
      while (anchoredCallouts.length && now - anchoredCallouts[0] > 1200) anchoredCallouts.shift();
      const up = p ? anchoredCallouts.length * 30 : 0;
      if (p) anchoredCallouts.push(now);
      battleFx.handle(p ? { ...e, delay: 0, x: p.x, y: p.y - 70 - up } : { ...e, delay: 0 });
    });
    return;
  }
  // チャームポイントで直接責められているあいだの揺れ・閃光は、小さく（2026-11-28）
  if (charmStrike.active && (e.type === 'shake' || e.type === 'flash')) {
    battleFx.handle(e.type === 'shake' ? { ...e, power: (e.power ?? 1) * 0.3 } : { ...e, alpha: (e.alpha ?? 0.3) * 0.4 });
    return;
  }
  battleFx.handle(e);
});

export function charmAnchorWorld(unitOrId, lower = false, jitter = true) {
  const u = typeof unitOrId === 'object' ? unitOrId : exploration.units.find((x) => x.id === unitOrId);
  if (!u) return null;
  const a = charmStrike.anchorFor(u.speciesId) ?? flashbackFx.anchorFor(u.speciesId);
  if (!a) return null;
  const w = viewZoom.invert(a);   // 限界の寄り（2026-12-01）
  return { x: w.x + exploration.camera.x + (jitter ? (Math.random() - 0.5) * 70 : 0), y: w.y + exploration.camera.y + (lower ? 34 : 0) };
}
// 2026-12-13：選択肢の画面は、ほかの演出（搾り取り・スキルウェブの小窓・成長の札・一枚絵の場面・技の帯）が終わってから出す（重ねない）
//   待つのは、長くても CHOICE_WAIT_MAX 秒。出ているあいだは、それらの演出を止めておく（画面の裏で流れて、見逃さないように）
const CHOICE_WAIT_MAX = 4;

const choiceQuiet = () => !statSqueeze.active() && !heroWebHud.lossBusy() && !girlGrowth.busy() && !soloView.active() && !combat.sceneSaying?.() && !skillHud.banner?.ultimate;
export function choiceWaitFrame(dt) {
  if (!app.choiceWait || (combat.choice && tipHoldsChoice())) return;   // はじめての誘い：案内を読むまで待つ
  app.choiceWait.t += dt;
  if (!combat.choice) { app.choiceWait = null; return; }
  if (!choiceQuiet() && app.choiceWait.t < CHOICE_WAIT_MAX) return;
  const { info } = app.choiceWait;
  app.choiceWait = null;
  audio.playSE('choiceAppear');
  enemyChoiceView.show(info);
}
combat.on('enemyChoiceStart', (info) => {
  app.choiceWait = { info, t: 0 };
  choiceWaitFrame(0);
});
combat.on('enemyChoiceEnd', () => { app.choiceWait = null; enemyChoiceView.clear(); });
// ヒットストップ（2026-12-13。core/timer.js）：主人公の攻撃が当たった瞬間に、時間を一瞬止める
combat.on('hitSquash', ({ unit, delay = 0, power }) => later(delay, () => { if (exploration.units.includes(unit) || dungeonView.isFallen(unit)) dungeonView.viewFor(unit).hitSquash(power); }));   // 当たった子の体が弾む（2026-12-23）
combat.on('hop', ({ unit, height, sec }) => dungeonView.viewFor(unit).hop(height, sec));   // 跳ぶ・飛び退くスキル（2026-12-26。data/runSkills.js の SKILL_POSE）
combat.on('enemyFell', ({ unit, hitAt, was }) => dungeonView.addFallen(unit, hitAt, was));   // 倒した子は、当たるまで残って、弾けて消える（2026-12-22）
combat.on('hitStop', ({ delay = 0, sec }) => later(delay, () => clock.hitStop(sec)));
combat.on('heroSealHud', (ev) => hud.sealEvent(ev));   // 封印：スキルの枠に錠が落ちる・解ける（2026-12-21。ui/hudSlots.js）
// 絵が無いモーションは、近い絵で代わりに見せる（冒険者の女の子は、捕まった姿・倒れた姿を、命乞いの姿で。主人公の捕まった姿は、絵が届くまで、身をすくめた姿（hit）で：2026-12-23）
const ANIM_FALLBACK = { bound: ['beg', 'hit'], beg: ['charm', 'skill_signature'], down: ['beg', 'hit'], trance: ['idle'], skinship: ['cast'], gesture_lewd: ['trance'],
  // 2026-12-08：新しく足したコマ（上向きの攻撃・技の予告・技の種類ごと）。絵が届くまでは、近いコマで
  attack_up: ['attack_down'], skill_tell: ['skill_signature', 'charm'], skill_signature: ['charm'],   // 2026-12-19：看板のコマが無い絵は、チャームのコマで
  skill_breath: ['skill_signature', 'charm'], skill_stomp: ['attack_down', 'skill_signature'], skill_hip: ['skill_signature', 'attack_down'],
  skill_kiss: ['charm', 'skill_signature'], skill_cast: ['skill_signature', 'charm'], skill_clone: ['skill_signature', 'charm'],
  skill_carry: ['skill_signature', 'attack_down'],
  skill_sexyPose: ['skill_signature', 'charm'], skill_blowKiss: ['charm'], skill_pinkBreath: ['skill_signature'] };
const SKIP_MISSING = new Set(['gesture_pure', 'gesture_lewd', 'skinship']);   // しぐさ（2026-12-04）：絵も代わりも無ければ、何もしない（仮の跳ねる動きを出さない）
const LOOP_TAGS = new Set(['bound', 'bind_down', 'bind_side', 'bind_up', 'down']);
function playAnim({ unit, tag, alt, hold = false, sec = 0, swing = null, skillId, missed, indirect }) {
  const view = dungeonView.viewFor(unit);
  if (tag === 'stop') {   // 続けていたモーション（拘束の姿など）をやめる
    view.action = null;
    return;
  }
  const tags = getSpriteSheet(unit.spriteId)?.meta.tags;
  const flirt = tag === FLIRT_TAG && !alt ? flirtTag(view, tags) : null;   // 誘うしぐさ：かわいいポーズも混ぜて、順番に（2026-12-28。ui/flirtPose.js）。技を使うとき（alt あり）は、その技の絵
  const shown = flirt ?? (tags && !tags[tag] ? [alt, ...(ANIM_FALLBACK[tag] ?? [])].find((t) => t && tags[t]) ?? tag : tag);
  if (SKIP_MISSING.has(tag) && !tags?.[shown]) return;
  // 拘束の姿は続ける（代わりの絵でも）。倒れた姿を続けるのは、冒険者だけ（主人公の敗北の姿は、今までどおり）
  const loop = LOOP_TAGS.has(tag) && (tag !== 'down' || unit.kind === 'adventurer' || hold) && !sec;   // hold（2026-12-07）：転ばされた主人公は、倒れたまま。sec（2026-12-26）：秒を決めた姿は、1 回だけ（祈り）
  if (flirt && isCutePose(flirt)) view.playEased(flirt, sec || B.render.cutePoseSec);   // 替わる前に、目を細める（2026-12-31）
  else view.play(shown, { once: !loop, swing });
  if (view.acting && view.action) {
    Object.assign(view.action, { skillId, missed, indirect });
    if (skillId === 'boHug' && tag !== 'skill_tell') view.acting.called = view.time;
  }
  if (loop && view.action) view.action.loop = true;
  if (sec && view.action) view.action.duration = sec;   // 見せている秒を決める（行商ちゃんの引き止め。2026-12-23）
  const bounce = /^(skill|charm|bind|beg)/.test(tag) ? 1 : /^(attack|hit|bound)/.test(tag) ? 0.7 : 0.4;   // 胸・お尻がはずむ（2026-11-30）
  if (view.action?.elapsed < 0) view.action.bounce = bounce; else view.bounce?.(bounce);
}
combat.on('anim', ({ delay = 0, ...a }) => later(a.unit.kind === 'hero' ? delay : recoilWait(dungeonView.viewFor(a.unit), clock.time, { tag: a.tag, delay }), () => {   // 叩かれた子の反撃は、のけぞりのあとに（ui/recoil.js）
  if (a.tag === 'hit' && combat.holdTag(a.unit)) {   // 続く姿（拘束・果てている最中）のあいだの被弾：体がびくっと弾む。のけぞる絵は、間をあけて、ときどき（2026-12-26）
    const view = dungeonView.viewFor(a.unit);
    view.hitSquash(B.hitSquash.held);
    if (view.time - (view.flinchAt ?? -Infinity) < B.hitSquash.heldGap) return;
    view.flinchAt = view.time;
  }
  playAnim(a);
}));
// 続けているはずの姿（拘束・倒れ）へ戻す・もう続けないなら、やめる（2026-12-26。battle/combat.js の holdTag）。寄っていく動き・はずみは、はじめの 1 回だけ
dungeonView.holdPose = (unit, view) => {
  const a = view.action;
  if (a && !a.held) return;   // ほかの動きの途中
  const tag = combat.holdTag(unit);
  if (a?.held === tag) return;
  view.action = null;
  if (!tag) return;
  const jig = view.jig;
  playAnim({ unit, tag, hold: true });
  view.jig = jig;
  if (view.action) Object.assign(view.action, { held: tag, elapsed: Math.max(1, view.action.duration) });
};
// 効果音・キスの音・録音の受け口（ui/gameAudio.js）
export const { updateKissBindStreams } = installGameAudio({ B, combat, exploration, audio, clock, later, spatialAudioOptions, charmStrikeActive: () => charmStrike.active, seGate: (id) => drainAudio.gate(id), fxHandle: (e) => battleFx.handle(e) });
combat.on('log', (kind, params) => floatLog.pushKind(kind, params));
// 拘束中、ドレインパルスごとに、その子の絵の上へ「-N EXP」
// 見せつけの誘い：その子の一枚絵が浮かび、見せつけた部位が「触って？」と手招きする
charmTouch.onInviteRefused = (unit) => combat.refuseInvite(unit);

combat.on('flashbackStart', ({ kind, attr, skillId, speciesId, mode, durationSec, tx, ty }) => {
  const position = spatialAudioOptions(tx, ty);
  audio.playSE('flashback');
  const seId = flashbackSeFor(attr);
  if (seId) audio.playSE(seId, position);
  const id = flashbackFx.start({ kind, attr, mode, durationSec, speciesId });
  if (id && speciesId) void attachFlashbackArt(id, speciesId, attr, skillId, tx, ty);
});
// チャームポイントの一瞬（絶頂の瞬間・焦らし・罠）：フラッシュバックの絵だけ（入力は止めない）
combat.on('charmGlimpse', ({ speciesId, attr, kind, tx, ty, scale = null, sec = null }) => {
  const mode = save.settings.flashback ?? 'full';
  if (mode === 'off') return;
  const F = B.flashbackFx;
  const durationSec = (sec ?? F.durationSec[kind] ?? 1.2) * (mode === 'reduced' ? F.reducedScale : 1);
  const id = flashbackFx.start({ kind, attr, mode, durationSec, speciesId });
  if (!id) return;
  if (scale != null && flashbackFx.active) flashbackFx.active.scale = scale;   // 子ごとのイベント：迫ってくる唇など
  if (kind !== 'climax') audio.playSE('flashback');
  void attachFlashbackArt(id, speciesId, attr, null, tx, ty);
});
combat.on('flashbackCancel', () => {
  flashbackFx.cancel();
  inputGate.clear();
});
