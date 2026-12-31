// File: src/app/camp.js
// 拠点（2026-12-27。src/main.js から切り出し）：置き物・仲間・エロ味方との話、ステージに入る・拠点へ戻る
import { createBaseTools } from '../ui/baseTools.js';
import { B } from '../data/balance.js';
import { createBaseActions } from '../ui/baseActions.js';
import { createOfferQueue } from '../ui/offerQueue.js';
import { scheduleSave, freshDreamHero } from '../core/storage.js';
import { dropKeep, keepFloor } from '../core/runKeep.js';
import { createStageFlow } from '../ui/stageFlow.js';
import { playIris } from '../ui/screenIris.js';
import { gearResist, withChange, compareBox, snapshot } from '../ui/heroStatus.js';
import { statBars, statDiffs } from '../ui/statBars.js';
import { WEAPON_ITEMS, makeWeaponItem, ARMORS, makeArmor } from '../data/equipment.js';
import { relicDef, addRelic } from '../battle/relicSystem.js';
import { resistBonus } from '../battle/heroBonus.js';
import { COMPANIONS, COMPANION_IDS } from '../data/companions.js';
import { openLewdAllyTalk } from '../ui/lewdAllyView.js';
import { availableLewdAllies, LEWD_ALLIES, invasionOf } from '../data/lewdAllies.js';
import { openCompanionChat, openCompanionTalk, openStageConfirm } from '../ui/companionView.js';
import { app } from './state.js';
import { ENEMIES } from '../data/enemies.js';
import { save, clock, later, audio, floatLog, exploration, combat, loadEnemyPortrait, openCharmEditor, bgm, timeMode, dungeonView } from './core.js';
import { boundCharm } from './battleViews.js';
import { baseDock } from './docks.js';
import { showTitleScreen, clearRunFx, clearRecapFx, refreshCorruption, clearNormalDebuffs } from './runFlow.js';
import { openMenu, openStatus, openGuide, openDebugArmory } from './menus.js';
import { startFxLab } from './recollection.js';
import { pickLine } from '../core/util.js';

// ---- 拠点マップ（夢の入り口）。主人公を歩かせて、置き物を調べる（dungeon/baseMap.js）----
//   2026-12-19 拠点の改修 3（docs/base-camp.md）：北の夢の門／着く場所の左右に、雪辱（勇者ウェブ・レベルもどし薬）と支度の 1 列・1 歩先に、もう一度の門／東の仲間のテント（持ち場・エロ味方の家具）
//   面影の間：立ち姿（5 人ずつ） → その子だけのキャラ設定。回想の水晶・図鑑の書架

// 拠点の小さな用事：掛け合い・浄化の泉・レベルもどし薬（ui/baseTools.js。2026-12-23 に切り出し）
const { campBanter, wipeDebuffsAtBase, heroLevelInfo, drinkLevelPotion } = createBaseTools({
  B, save, clock, later, audio, floatLog, exploration, combat,
  refreshBaseHero: () => {
    refreshBaseHero();
    refreshBaseNotices();   // 薬は画面を閉じずに使うので、名札の用事もここで消す。
    baseDock?.dirty();
  }
});
// 拠点の用事：置き物・面影・用事の帯・魔法陣（ui/baseActions.js。2026-12-23 切り出し）。画面を開く関数は、下で宣言したものを渡す
export const { openStatueCodex, openBaseOverlay, refreshBaseNotices, openWeaponRack, warpRoom, interact, baseDockAction, baseDockState, rebuildBaseKeepHero } = createBaseActions({
  B, save, clock, later, audio, floatLog, exploration, combat, dock: () => baseDock, loadEnemyPortrait, openCharmEditor, refreshBaseHero, rackCompare,
  heroLevelInfo, drinkLevelPotion, wipeDebuffsAtBase, openMenu, openStatus, showTitleScreen, startStageWithConfirm, openCompanionTalkAt, openLewdAllyTalkAt,
  openGuide, openDebugArmory, startFxLab, preloadGallery: () => { void dungeonView.preload(ENEMIES.map((e) => e.id)); }
});

// 選択画面の順番待ち（技能 → レリック → レアスキル。ui/offerQueue.js）
export const offers = createOfferQueue({ B, save, combat, clock, audio, later, scheduleSave, relicCompare });

// 拠点へ戻る・ステージに入る（ui/stageFlow.js。2026-12-23 切り出し）
export const { showBaseCamp, enterStage, resumeStage } = createStageFlow({
  B, save, clock, audio, bgm, floatLog, exploration, combat, timeMode, boundCharm, offers, dock: () => baseDock, isTitleActive: () => app.titleActive,
  leaveTitle: () => { app.closeTitle(); app.titleActive = false; }, takeRunEndTitle: () => { const t = app.runEndTitle; app.runEndTitle = null; return t; }, clearRunFx, clearRecapFx, playIris,
  refreshBaseHero, refreshCorruption, clearNormalDebuffs, applyDebugLoadout, companionsWelcome, lewdAllyWelcome, campBanter, heroLevelInfo
});

// 冒険の続き（2026-12-28。core/runKeep.js）：階を始めるたびに控える。負けた・クリアしたら、もう続けられない
exploration.on('floorKeep', ({ floor }) => { keepFloor(save, exploration, floor); });
exploration.on('defeatStart', () => { if (!exploration.arena) dropKeep(); });
exploration.on('stageClear', dropKeep);

/** 拠点にいる間の勇者：次に入るときのレベル・最大HP/MP（拠点の強化・選んだ武器）。HP・MP は満タン */
// 装備を変えたら、ステータスがどう変わるか（床の装備・武器の棚）
export function statusEnv() {
  return { resistBaseOf: (a) => combat.eco.resistanceOf(a) - gearResist(save, a) };
}
export function pickupCompare(pk) {
  let after = null;
  if (pk.kind === 'weapon') after = withChange(save, (s) => { s.currentRun.hero.weaponPlus = (s.currentRun.hero.weaponPlus ?? 0) + (pk.item.plus ?? 1); });
  else if (pk.kind === 'weaponItem') after = withChange(save, (s) => { s.currentRun.hero.weapon = pk.item.type; s.currentRun.hero.weaponItem = structuredClone(pk.item); });
  else if (pk.kind === 'gear') after = withChange(save, (s) => { s.persistent.equipment.armor = structuredClone(pk.item); });
  if (!after) return null;
  const env = statusEnv();
  return compareBox(snapshot(save, B, env), snapshot(after, B, env));
}
/** レリックを足したときの、ステータスの変化（宝箱の画面のカードの棒グラフ） */
function relicCompare(id) {
  const env = statusEnv(), after = withChange(save, (s) => { addRelic(s.currentRun, id, B, { force: true }); });
  const more = resistBonus(after, B) - resistBonus(save, B);
  return statDiffs(snapshot(save, B, env), snapshot(after, B, { resistBaseOf: (a) => env.resistBaseOf(a) + more }));
}
/** item：棚に置いてある、拾った武器（ボス戦の前のセーフティルーム。app/wire/haven.js） */
export function rackCompare(id, item = null) {
  const env = statusEnv();
  const after = withChange(save, (s) => { s.persistent.selectedWeapon = id; s.currentRun.hero.weapon = id; s.currentRun.hero.weaponItem = item; });
  const a = snapshot(save, B, env), b = snapshot(after, B, env), rows = statDiffs(a, b, { all: true });
  return statBars(rows.filter((r) => r.id === 'attack' || r.from !== r.to), { size: 13, compact: true });
}

// デバッグの装備棚（ui/debugLoadoutView.js）で選んだ装備を着ける。ステージに入るとき・拠点で
function applyDebugLoadout() {
  const lo = save.persistent.debugSettings?.loadout;
  const run = save.currentRun;
  const hero = run.hero;
  if (lo?.weapon && WEAPON_ITEMS[lo.weapon]) {
    const it = makeWeaponItem(lo.weapon);
    hero.weapon = it.type;
    hero.weaponItem = it;
  }
  save.persistent.equipment ??= {};
  if (lo?.armor && ARMORS[lo.armor]) save.persistent.equipment.armor = makeArmor(lo.armor);
  const ids = (lo?.relics ?? []).filter((id) => relicDef(id, B));
  if (ids.length) {
    run.relics = [];
    for (const id of ids) addRelic(run, id, B, { force: true });
  }
  combat.eco.syncArmorMp();   // 防具で増える最大MP
}

export function refreshBaseHero() {
  if (combat.bound || combat.solo) return;
  freshDreamHero(save);
  combat.eco.applyBaseStats();
  // 拠点では、装備はデバッグの装備棚で選んだ物だけ
  save.persistent.equipment ??= {};
  save.persistent.equipment.armor = null;
  save.currentRun.relics = [];
  applyDebugLoadout();
  const hs = save.currentRun.hero;
  hs.mp = hs.maxMp;
}

/** 拠点に戻った：負けていれば心配と慰め。戻らなかった子がいれば、知らせる */
function companionsWelcome(settle) {
  const lost = settle?.lost ?? [];
  const here = exploration.units.filter((u) => u.kind === 'buddy');
  for (const id of lost) floatLog.push({ text: `${COMPANIONS[id].name}は……戻ってこなかった。夢の奥に、連れ去られたまま`, color: '#c9a6ff', mark: '◇', importance: 'major' });
  if (lost.length) later(0.3, () => audio.playSE('promiseShatter', { params: { k: 0.6 } }));   // 2026-12-11
  const ch = settle?.chat;   // 仲間どうしの会話（2026-12-05）
  if (ch) later(0.8, () => audio.playSE('whisperPosho', { gain: 0.5 }));   // 2026-12-11：ひそひそ話の気配
  if (ch) floatLog.push({ text: `${COMPANIONS[ch.speaker].name}と${COMPANIONS[ch.listener].name}が、ひそひそ話している……（どちらかに話しかけると、立ち聞きしてしまう）`, color: '#c9a6ff', mark: '♡', importance: 'major' });
  let t = 1.2;
  if (lost.length) {
    for (const u of here) { const line = combat.companionLine?.(u.speciesId, 'partnerLost'); if (line) { later(t, () => combat.speak(u, line)); t += 2.2; } }
  }
  if (app.pendingConsole) {
    for (const u of here) { const line = combat.companionLine?.(u.speciesId, 'console'); if (line) { later(t, () => combat.speak(u, line)); t += 2.4; } }
  }
  app.pendingConsole = false;
  return t;
}
/** 話しかけた */
/** エロ味方（2026-12-10。ui/lewdAllyView.js）：話しかけた。一枚絵の設定から戻ると、また話す画面 */
const lewdAfterRun = new Set();
function openLewdAllyTalkAt(id) {
  audio.playSE('heartPop');
  const afterRun = lewdAfterRun.has(id);
  lewdAfterRun.delete(id);
  openBaseOverlay('lewdAlly', (done) => openLewdAllyTalk({
    id, B, save, afterRun, playSE: (x) => audio.playSE(x),
    onPortrait: () => setTimeout(() => openBaseOverlay('charm', (d2) => openCharmEditor(id, () => { d2(); openLewdAllyTalkAt(id); })), 0),
    onChange: () => scheduleSave(save),
    onClose: done
  }));
}
/** 拠点に戻った：エロ味方が現れた（はじめて）・ついてきていた・浸食が進んだ */
function lewdAllyWelcome(went, settle, invBefore, t0 = 0) {
  let t = Math.max(t0, 1.4 + (settle?.lost?.length ? 2.2 : 0));
  for (const id of availableLewdAllies(save.persistent, B)) {
    const C = LEWD_ALLIES[id];
    const u = exploration.units.find((x) => x.kind === 'buddy' && x.speciesId === id);
    if (!save.persistent.lewdAllies?.[id]?.met) {
      // 2026-12-12：恋人ねこちゃんは、仲間の代わりではなく、魔性の子たちの気配に誘われて来る
      const where = C.base ? `いなくなった${COMPANIONS[C.base]?.name ?? '仲間'}の東屋の前に……` : '魔性に堕ちた子たちの甘い気配に誘われて……勇者の東屋の前に、';
      floatLog.push({ text: `${where}${C.name}が立っている（話しかけられる）`, color: C.color, mark: '♥', importance: 'major' });
      later(Math.max(0.1, t - 0.4), () => audio.playSE('temptPrelude'));   // 2026-12-11
      if (u) { const line = C.lines.appear[0]; later(t, () => combat.speak(u, line)); t += 2.2; }
      continue;
    }
    if (went?.includes(id)) {
      lewdAfterRun.add(id);
      if (u) { const L = C.lines.afterRun; later(t, () => combat.speak(u, pickLine(L))); t += 2.0; }
    }
  }
  // 恋人ねこちゃん（2026-12-12）：残っている仲間の心が、少しずつ染まる
  const lk = combat.lastLoverInfluence ?? 0;
  combat.lastLoverInfluence = 0;
  if (lk > 0 && Object.values(save.persistent.companions ?? {}).some((c) => c && !c.lost)) floatLog.push({ text: `${LEWD_ALLIES.loverAlly.name}の「ダーリンは、わたしの」……仲間たちの心が、甘く揺れる（穢れ +${lk}）`, color: LEWD_ALLIES.loverAlly.ring, mark: '♥' });
  const inv = invasionOf(save.persistent, B);
  if (inv.lv > (invBefore ?? 0)) { floatLog.push({ text: `拠点の浸食が進んだ：「${inv.name}」`, color: '#ff7ab8', mark: '❀', importance: 'major' }); later(1.2, () => audio.playSE('debuffDeepen', { gain: 0.8 })); }   // 2026-12-11
  return t;
}
function openCompanionTalkAt(id) {
  if (LEWD_ALLIES[id]) { openLewdAllyTalkAt(id); return; }
  audio.playSE('heartPop');
  const p = save.persistent;
  // 仲間どうしの会話（2026-12-05）：ひそひそ話していたら、まず立ち聞きしてしまう
  const ch = p.companionChat;
  if (ch && [ch.speaker, ch.listener].includes(id) && !p.companions?.[ch.speaker]?.lost && !p.companions?.[ch.listener]?.lost) {
    p.companionChat = null;
    openBaseOverlay('companionChat', (done) => openCompanionChat({
      B, save, speaker: ch.speaker, listener: ch.listener, playSE: (x) => audio.playSE(x),
      onClose: (r) => {
        if (r) floatLog.push({ text: `${COMPANIONS[ch.listener].name}の穢れが、うつった（${Math.round(r.before)} → ${Math.round(r.after)}）`, color: '#ff9fd0', mark: '♡', importance: 'major' });
        scheduleSave(save);
        done();
      }
    }));
    return;
  }
  const levelInfo = () => heroLevelInfo();
  openBaseOverlay(`companion:${id}`, (done) => openCompanionTalk({
    B, save, id, playSE: (x) => audio.playSE(x),
    purify: id === 'priest' ? (wid) => {
      if (!(p.weak?.[wid] > 0)) return null;
      delete p.weak[wid];
      combat.debuffEpoch = (combat.debuffEpoch ?? 0) + 1;   // 重なる堕落を数え直す
      const hero = exploration.hero;
      const hb = combat.body(hero);
      combat.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 120, color: '#ffe9a8', width: 7, alpha: 0.95, life: 0.9 });
      floatLog.push({ text: `僧侶ちゃんに、弱さを清めてもらった`, color: 'gold', mark: '✧', importance: 'major' });
      return { ok: true };
    } : null,
    cleanse: id === 'priest' ? (cid) => {   // 仲間の穢れを清める（2026-12-03）
      const st = p.companions?.[cid];
      if (!st || !(st.kegare > 0)) return null;
      const before = st.kegare;
      st.kegare = Math.max(0, before - (B.companions?.kegare?.cleanse ?? 40));
      floatLog.push({ text: `僧侶ちゃんが、${cid === 'priest' ? '自分' : COMPANIONS[cid].name}の穢れを清めた（${Math.round(before)} → ${Math.round(st.kegare)}）`, color: 'gold', mark: '✧', importance: 'major' });
      return { before, after: st.kegare };
    } : null,
    confess: id === 'priest' ? () => { combat.debuffEpoch = (combat.debuffEpoch ?? 0) + 1; } : null,   // 告解（2026-12-05）：弱さが変わった
    levelInfo: id === 'priest' ? levelInfo : null,
    levelBack: id === 'priest' ? () => { const info = levelInfo(); drinkLevelPotion(); return info; } : null,
      onChange: () => scheduleSave(save),
    onClose: done
  }));
}
/** ステージに入る：仲間がいれば、連れていくかを確かめる */
function startStageWithConfirm(s) {
  const p = save.persistent;
  const any = COMPANION_IDS.some((id) => !p.companions?.[id]?.lost);
  if (!any) { enterStage(s.id); return; }
  clock.pause('stageConfirm');
  openStageConfirm({
    B, save, stage: s, playSE: (x) => audio.playSE(x),
    onChange: () => scheduleSave(save),
    onGo: () => { clock.resume('stageConfirm'); enterStage(s.id); },
    onCancel: () => clock.resume('stageConfirm')
  });
}

// 拠点に入るたび（浮島・面影の間・作り直し）：名札の印と、置き物の絵の値（2026-12-11）
exploration.on('baseStart', () => refreshBaseNotices());
exploration.on('baseWarp', warpRoom);       // 魔法陣（浮島 ↔ 面影の間）
exploration.on('baseInteract', interact);   // 調べた相手の用事（ui/baseActions.js）
