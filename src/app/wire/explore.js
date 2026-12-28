// File: src/app/wire/explore.js
// 配線：探索の出来事。階・気配・足音・拾いもの・回り道・店（2026-12-27。src/main.js から切り出し）
import { startFxPreload } from '../../ui/fxImages.js';
import { playIris } from '../../ui/screenIris.js';
import { scheduleSave } from '../../core/storage.js';
import { stairsVerb, FINAL_STAGE_ID, stageRoster } from '../../data/stages.js';
import { B } from '../../data/balance.js';
import { openPickupView } from '../../ui/pickupView.js';
import { pickupInfo } from '../../battle/pickups.js';
import { openDetourView } from '../../ui/detourView.js';
import { DETOURS_BY_ID } from '../../data/detours.js';
import { openCasino } from '../../ui/casinoView.js';
import { uiScaleOf } from '../../ui/uiKit.js';
import { openShop } from '../../ui/shopView.js';
import { merchantPlea } from '../../ui/merchantPlea.js';
import { app } from '../state.js';
import {
  dungeonView, livingSprites, stageGirlIds, exploration, kissMarks, bodyMarks, floatLog, audio, bgm, save, combat, battleFx, later,
  spatialAudioOptions, clock, loadEnemyPortrait
} from '../core.js';
import { skillHud } from '../battleViews.js';
import { kickFx, tentacleFx, tipScratchFx, ringStrokeFx, academyFx, slimeSleeveFx, offerDrainFx } from '../gaugeViews.js';
import { pickupCompare, offers } from '../camp.js';
import { endRecollection } from '../recollection.js';

/** いまのステージに出る子の絵を、先に読む（この階にいる子から） */
function readyStageSprites() {
  void dungeonView.preload([...new Set([...livingSprites(), ...stageGirlIds()])]);
}

let shopView = null;

exploration.on('floorStart', ({ floor, total, revisit }) => {
  readyStageSprites();
  if (!app.titleActive) startFxPreload();   // 演出の絵も、ここから少しずつ（ui/fxImages.js）
  kissMarks.clearNow();
  kickFx.clear();
  tentacleFx.clear();
  tipScratchFx.clear();
  ringStrokeFx.clear();
  academyFx.clear();   // 学園の子の演出（2026-12-18）
  slimeSleeveFx.clear();
  offerDrainFx.clear();
  bodyMarks.clearNow();
  floatLog.push({ text: `${floor}階（全${total}階）${revisit ? '・もどってきた' : ''}`, color: 'white', mark: '◇' });
  if (!exploration.base) audio.playSE('floorArrive');   // 2026-12-11：階に着いた音（前は無音）
  // 2026-12-21：画面の切り替わり。暗い桃色の幕が、まん中から丸くひらく（階の名前は、もとからある題字が出すので、幕には書かない）
  if (!exploration.base && !app.titleActive) { audio.playSE('irisOpen'); playIris(); }
  const M = exploration.map;
  bgm.setFloor({ map: M?.mansionLook ?? M?.castleLook ?? M?.terrain ?? null, boss: Boolean(M?.boss || M?.bossMusic) });   // マップの曲（2026-12-28）。ボスの階は、ボスの曲
  if (exploration.merchant) floatLog.pushKind('merchantHere', {});
  scheduleSave(save);
});
exploration.on('stairs', ({ isExit, grand }) => {
  audio.playSE('stairsFound');   // 2026-12-11
  floatLog.push({
    text: isExit ? '出口がある。Eで外へ出る' : grand ? '大階段がある。Eで上の階へ' : `階段がある。Eで${stairsVerb(save.currentRun?.stageId) === '上る' ? '上る' : '降りる'}`,
    color: 'cyan', mark: '◇', key: 'stairs'
  });
});
exploration.on('encounter', (unit) => {
  floatLog.pushKind('enemySpotted', { name: unit.name, level: unit.fakeLevel ?? unit.level });   // fakeLevel：弱そうな子のうそ（2026-12-08）
  combat.encounterTaunt(unit);
  combat.treeEncounter(unit);   // 魔性の子：登場の演出
});
exploration.on('stunned', () => floatLog.pushKind('stunned'));
// 長居の警告：画面の縁が桃色に脈打ち、甘い気配を知らせる（主人公は喋らない。地の文で）
exploration.on('floorWarn', () => {
  const hero = exploration.hero;
  const hb = combat.body(hero);
  combat.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.28, mode: 'edge', life: 2.4, inSec: 0.3 });
  combat.fx({ type: 'callout', x: hb.x, y: combat.head(hero).y - 110, text: 'これ以上ここにいると……危ない', color: '#ff9fd0', size: 30, life: 2.6, wobble: 0.05 });
});
/** 出てくる途中の子が、出終わるまでの秒（見えない所なら 0） */
const arrivesIn = (u) => (exploration.map?.isVisible(u.tx, u.ty) ? 1.4 : 0);
exploration.on('bigPursuer', ({ enemy }) => {
  const b = combat.body(enemy);
  const at = arrivesIn(enemy);   // 階段を下りきるまで（2026-12-28）
  combat.fx({ type: 'burst', delay: at, x: b.x, y: b.y - 30, shapes: ['heart', 'star'], colors: ['#ff4fa3', '#ffd36b', '#ffffff'], count: 24, speed: [80, 220], size: [5, 10], life: 1.0, glow: true });
  later(at, () => audio.playSE('formationOn'));
});
exploration.on('pursuerArrived', ({ enemy }) => {
  const b = combat.body(enemy);
  combat.fx({ type: 'swirl', delay: arrivesIn(enemy), x: b.x, y: b.y - 20, shapes: ['heart', 'heartLine'], colors: ['#ff4fa3', '#ff9fd0'], count: 18, r0: 70, r1: 6, turns: 1.2, life: 0.9, size: [4, 8], glow: true });
  audio.playSE('temptPrelude', { gain: 0.7 });
});
exploration.on('hallOmen', () => {
  floatLog.pushKind('hallOmen', {});
  audio.playSE('temptPrelude', { gain: 0.6 });
});
// 大広間の待ち伏せ：甘い香り → 縁から敵が次々と姿を現す
// 草原の草むらの待ち伏せ：がさっ、と飛び出してくる
exploration.on('grassAmbush', ({ enemies }) => {
  floatLog.push({ text: `草むらから ${enemies.length} 人が飛び出してきた！`, color: 'pink', mark: '！', importance: 'major' });
  audio.playSE('formationOn');
  // 葉・札（がさっ♡）・草の音は、出かたの表（data/entrances.js の grass）。見えない草むらの子は、音だけ（2026-12-28）
  enemies.forEach((e, i) => { if (!exploration.map.isVisible(e.tx, e.ty)) later(0.1 + i * 0.15, () => audio.playSE('rustleOut', { ...spatialAudioOptions(e.tx, e.ty), gain: 0.8 })); });
});
exploration.on('ambush', ({ enemies, mpGain }) => {
  floatLog.pushKind('ambush', { count: enemies.length, mp: mpGain });
  audio.playSE('formationOn');
  const hb = combat.body(exploration.hero);
  battleFx.handle({ type: 'wash', color: '#ff4fa3', alpha: 0.3, mode: 'full', life: 1.4, inSec: 0.3 });
  battleFx.handle({ type: 'cloud', from: hb, to: hb, colors: ['#ff9fd0', '#ffd6ec', '#ff4fa3'], count: 18, r: [20, 70], life: 1.6, spread: 80, lift: 20 });
  battleFx.handle({ type: 'damage', x: hb.x, y: combat.head(exploration.hero).y, text: `我慢 +${mpGain}`, style: 'heal' });
  // 女の子は、霧の中から（出かたの表 data/entrances.js の mist。2026-12-28）
  enemies.forEach((e, i) => later(1.0 + i * 0.18, () => audio.playSE('heelStep', { ...spatialAudioOptions(e.tx, e.ty), gain: 1.1, params: { alt: i % 2 === 1 } })));
  later(1.3, () => {
    const first = enemies[0];
    if (first) combat.speak(first, 'いらっしゃい♡ 甘い香り、気に入った？');
  });
});
//   2026-12-28：来るほうから、返事と足音（前は、どこからでもない足音が 2 つ）。呼んだ子（caller）がいれば、その子の声から
exploration.on('lured', ({ count, crowd = [], caller = null }) => {
  floatLog.pushKind('luredByVoice', { count });
  if (caller) combat.callOutFx(caller, crowd);
  else crowd.slice(0, 3).forEach((u, i) => combat.callReplyFx(u, 0.15 + 0.3 * i));
});
// 援軍が、見えない所から入ってきた：そのほうから、小さな足音（2026-12-28。前は、音が無かった）
exploration.on('reinforce', ({ crowd = [] } = {}) => {
  crowd.slice(0, 2).forEach((u, i) => later(0.2 + 0.4 * i, () => audio.playSE('gatherSteps', { ...spatialAudioOptions(u.tx, u.ty), gain: 0.55 })));
});

// 離れた所から、見た目の動きなしに置き直された子（ui/view/vertMotion.js の slipTick。2026-12-28）
dungeonView.onFar = (u, x0, y0) => { if (!app.titleActive && !exploration.base) combat.girlArrive(u, x0, y0); };

// 梯子・飛び降り（ui/view/vertMotion.js。2026-12-28）：横木を握る音・風を切る音・着地の音とほこり
dungeonView.onSlip = (u, x0, y0, sec) => { if (!app.titleActive && !exploration.base) combat.slipFx(u, x0, y0, sec); };   // 短くすべって移った子の、足もと（2026-12-29）
dungeonView.onVert = (u, what, m) => {
  if (app.titleActive) return;
  const hero = u === exploration.hero;
  if (!hero && !exploration.map.isVisible(u.tx, u.ty)) return;
  const at = hero ? {} : spatialAudioOptions(u.tx, u.ty);
  const k = Math.min(1, Math.max(0, (m.top - m.bot - 1) / 5));   // 高さ（2 段 〜 6 段）
  const g = hero ? 1 : 0.6;
  if (what === 'rung') audio.playSE(dungeonView.ladderKind() === 'wood' ? 'rungWood' : 'rungMetal', { ...at, gain: 0.8 * g });
  else if (what === 'drop') audio.playSE('dropWhoosh', { ...at, gain: g, params: { k } });
  else if (what === 'land') {
    audio.playSE(hero ? 'landHeavy' : 'landLight', { ...at, gain: g, params: { k } });
    const p = combat.spot(u.tx, u.ty);
    combat.fx({ type: 'ring', x: p.x, y: p.y, r: 52 + 34 * k, squash: 0.45, color: '#f3e4ec', width: 4, alpha: 0.6, life: 0.4 });
    combat.fx({ type: 'burst', x: p.x, y: p.y, shapes: ['dot'], colors: ['#d9c6d2', '#f3e4ec'], count: 8 + Math.round(10 * k), speed: [40, 110 + 60 * k], size: [2, 5], life: 0.5, gravity: 80 });
  }
};

let lastEnemyStep = -Infinity;
exploration.on('unitStep', (unit) => {
  if (unit.kind === 'hero') {
    app.stepAlt = !app.stepAlt;
    audio.playSE(combat.castleStepSe?.() ?? 'footstep', { params: { alt: app.stepAlt } });   // 淫魔城：床ごとの足音（2026-12-05）
    return;
  }
  if (unit.kind !== 'enemy') return;
  if (!exploration.map.isVisible(unit.tx, unit.ty)) {
    // 見えていないが、気づいて迫ってくる子：その方向から、小さな足音（近いほど大きい。2026-11-29）
    const C = B.threat?.cue;
    const h0 = exploration.hero;
    const d0 = Math.max(Math.abs(unit.tx - h0.tx), Math.abs(unit.ty - h0.ty));
    if (!C || !unit.noticed || unit.hiding || d0 > C.stepRange || combat.bound || clock.time - lastEnemyStep < B.footsteps.enemyIntervalSec) return;
    lastEnemyStep = clock.time;
    const heelHit = combat.heelStepHeard?.(unit);   // ヒールの音の印：聞こえるだけで、我慢が削れる（2026-12-08）
    audio.playSE('heelStep', { ...spatialAudioOptions(unit.tx, unit.ty), gain: (heelHit ? 1.4 : 1) * C.stepGain * (0.35 + 0.65 * (1 - d0 / (C.stepRange + 1))), params: { alt: unit.tx % 2 === 0 } });
    return;
  }
  if (clock.time - lastEnemyStep < B.footsteps.enemyIntervalSec) return;
  const hero = exploration.hero;
  if (Math.max(Math.abs(unit.tx - hero.tx), Math.abs(unit.ty - hero.ty)) > B.footsteps.enemyRange) return;
  lastEnemyStep = clock.time;
  const heelHit = combat.heelStepHeard?.(unit);   // ヒールの音の印（2026-12-08。combatHeroFinisher.js）
  audio.playSE('heelStep', { ...spatialAudioOptions(unit.tx, unit.ty), ...(heelHit ? { gain: 1.4 } : {}), params: { alt: unit.tx % 2 === 0 } });
});
exploration.on('fallDecay', (info) => floatLog.pushKind('fallDecay', info));
exploration.on('magicFail', (why) => {
  floatLog.push({ text: why, color: 'white', mark: '✦', key: 'magicFail' });
});
// 床に落ちている物
exploration.on('pickupGold', () => audio.playSE('coinTribute'));
let pickupView = null;
exploration.on('pickupEquip', (pk) => {
  if (pickupView) return;
  clock.pause('pickup');
  audio.playSE('heartPop');   // 2026-12-11：前は skillEvolve（敵が強くなった音）だった
  pickupView = openPickupView({
    B, info: pickupInfo(pk, save, B), rare: pk.kind === 'weapon' || pk.kind === 'weaponItem', compare: pickupCompare(pk),
    onChoose: (choice) => {
      pickupView = null;
      clock.resume('pickup');
      const res = exploration.resolvePickup(pk, choice);
      // 呪われていたときは、ログ（relicCursed）と演出が出る
      if (res.message && !res.cursed) floatLog.push({ text: res.message, color: 'gold', mark: '◆', importance: 'major' });
      if (res.ok && !res.cursed) audio.playSE('uiGain');
      else if (!res.cursed) audio.playSE('uiClose');   // 置いていく
      scheduleSave(save);
    }
  });
});
// 寄り道：階段を降りるとき、部屋を 1 つ選ぶ（選ぶまで時間は止まる）
let detourOpen = false;
exploration.on('detour', ({ options, floor, terrains, exits }) => {
  if (detourOpen) return;
  detourOpen = true;
  offers.block('detour');
  clock.pause('detour');
  audio.playSE('heartPop');
  openDetourView({
    B, options, floor, terrains, exits, stageId: save.currentRun.stageId, scale: uiScaleOf(save), playSE: (id) => audio.playSE(id),
    onChoose: (id, terrain) => {
      detourOpen = false;
      offers.unblock('detour');
      clock.resume('detour');
      exploration.resolveDetour(id, terrain);
      const d = DETOURS_BY_ID[id];
      if (d) floatLog.push({ text: `寄り道：${d.name}${id === 'spring' ? '（HP・我慢が回復した）' : ''}`, importance: 'major', color: d.color, mark: d.icon });
      audio.playSE(id === 'temptation' ? 'debuffDeepen' : 'buffGain');
      scheduleSave(save);
    }
  });
});

// 最後のステージを抜けた：目を覚ます
exploration.on('awaken', ({ count }) => {
  skillHud.show({ key: 'awaken', title: '勇者は、目を覚ました', sub: `夢魔の夢から抜け出した（${count} 回目）。……けれど、夜が来れば、また夢の入り口へ`, color: '#fff6c8', holdSec: 6 });
  floatLog.push({ text: '朝の光……勇者は、夢魔の夢から目を覚ました！', color: 'gold', mark: '☀', importance: 'major' });
  audio.playSE('uiUnlock');   // 2026-12-11
});
// 繁華街：夜（出口の条件で、知らせが違う）・鍵で出口が開いた
exploration.on('nightFall', ({ levelAdd, exit }) => {
  const sub = exit === 'night' ? `ネオンが灯り、街の出口が開いた。街の子たちが元気になる（Lv +${levelAdd}）`
    : exit === 'key' ? `街の子たちが元気になる（Lv +${levelAdd}）。鍵を持つ子が、自分から来る` : `街の子たちが元気になる（Lv +${levelAdd}）。援軍も早く来る`;
  skillHud.show({ key: 'nightFall', title: '夜になった', sub, color: '#b46bff', holdSec: 3.6 });
  floatLog.push({ text: exit === 'night' ? '夜になった……出口が開いた（地図に印）。街の子たちは、夜のほうが元気' : '夜になった……街の子たちは、夜のほうが元気', color: 'pink', mark: '☾', importance: 'major' });
  audio.playSE('ultimateCharge');
});
exploration.on('districtExit', ({ by }) => {
  skillHud.show({ key: 'districtExit', title: '出口の鍵', sub: by ? `${by}の持っていた鍵で、街の出口が開いた（地図に印）` : '街の出口が開いた（地図に印）', color: '#ffd36b', holdSec: 3.2 });
  floatLog.push({ text: by ? `${by}から、出口の鍵を手に入れた……出口が開いた` : '出口が開いた', color: 'gold', mark: '🔑', importance: 'major' });
  audio.playSE('buffGain');
});
// ボスのそばまで来た：1 つの階で 1 回
exploration.on('bossMet', ({ unit }) => {
  skillHud.show({ key: 'bossMet', title: unit.name, sub: '出口を守っている', color: '#ff8fe0', holdSec: 3.0 });
  audio.playSE('ultimateCharge');
  bgm.setBoss(true);   // マップの曲だった階（カジノ）も、ここからボスの曲（2026-12-28）
});
// ボスを倒した：決まった場所に、出口の階段が現れた（2026-12-28。dungeon/explore/bossGate.js）
exploration.on('bossGateOpen', ({ x, y, name, where }) => {
  bgm.setBoss(false);   // 倒したあとは、マップの曲にもどる（2026-12-28）
  const p = combat.body({ tx: x, ty: y });
  combat.fx({ type: 'ring', delay: 0.5, x: p.x, y: p.y + 20, r: 90, squash: 0.45, color: '#ffd36b', width: 6, alpha: 0.9, life: 1.0 });
  combat.fx({ type: 'swirl', delay: 0.5, x: p.x, y: p.y, shapes: ['heart', 'star'], colors: ['#ff8fe0', '#ffd36b', '#ffffff'], count: 26, r0: 90, r1: 8, turns: 1.4, life: 1.1, size: [4, 9], glow: true });
  combat.fx({ type: 'burst', delay: 1.3, x: p.x, y: p.y, shapes: ['heart', 'star'], colors: ['#ff8fe0', '#ffd36b', '#ffffff'], count: 26, speed: [80, 220], size: [4, 9], life: 1.0, glow: true });
  later(1.0, () => {
    if (!exploration.bossGate?.open) return;   // もう、次の階（拠点）にいる
    audio.playSE('holyChime');
    skillHud.show({ key: 'bossGate', title: '階段が現れた', sub: `${where}（地図に印）`, color: '#ffd36b', holdSec: 3.4 });
    floatLog.push({ text: `${name}がいなくなった……${where}に、出口の階段が現れた`, color: 'gold', mark: '✦', importance: 'major' });
  });
});
// 冒険が終わった：余ったお金を雪辱ポイントに
exploration.on('goldCashOut', ({ gold, rp }) => {
  if (gold > 0) audio.playSE('coinTribute');   // 2026-12-11
  floatLog.push({ text: `余ったお金 ${gold}G を、雪辱ポイント ${rp} に換えた`, color: 'cyan', mark: '▲', importance: 'major' });
});
exploration.on('relicCashOut', ({ count, rp, rare }) => {
  later(0.25, () => audio.playSE('coinTribute'));   // 2026-12-11（お金の音と重ならないよう、少し遅らせる）
  floatLog.push({ text: rare ? `レアスキル「${rare}」を、雪辱ポイント ${rp} に換えた` : `持っていたレリック ${count} つを、雪辱ポイント ${rp} に換えた`, color: 'cyan', mark: '✦', importance: 'major' });
});
// 敗北：夢魔の夢に囚われる
exploration.on('dreamCaptured', ({ stageId } = {}) => {
  const text = stageId === FINAL_STAGE_ID   // いちばん奥のステージ（2026-12-01：大娼館。エクストラステージは数えない）
    ? '夢のいちばん深いところで、勇者は囚われた……「ずっと、ここにいていいんだよ♡」もう、目を覚ましたいとも思えない。――それでも、夢の入り口で、また目を開ける'
    : '勇者は夢魔の夢に囚われた……この夢の中で、一生を過ごすことになる。――そして、また夢の入り口で目を覚ます';
  floatLog.push({ text, color: 'pink', mark: '♥', importance: 'major' });
});
// 左上のアイテムの枠から使った
exploration.on('itemUsed', (res) => {
  if (res?.message) floatLog.push({ text: res.message, color: res.ok ? 'cyan' : 'white', mark: '◇', key: 'itemUsed' });
  scheduleSave(save);
});

exploration.on('floorStart', () => later(1.2, () => offers.showNext()));   // 選んでいる途中で閉じた：階の始めに、もう一度
exploration.on('nothing', () => {
  audio.playSE('tick');
  floatLog.push({ text: 'ここには何もない', color: 'white', mark: '◇', key: 'nothing' });
});

// カジノの台にぶつかると、台の画面が開く（2026-11-28。ui/casinoView.js）
let casinoView = null;
exploration.on('casinoTable', (u) => {
  if (casinoView?.isOpen()) return;
  clock.pause('casino');
  const table = { casinoSlot: 'slot', casinoRoulette: 'roulette', casinoHighLow: 'highLow' }[u.prop?.kind] ?? 'slot';
  casinoView = openCasino({
    save, B, combat, table,
    roster: [...stageRoster(save.currentRun.stageId)],
    playSe: (id) => audio.playSE(id),
    onClose: () => {
      casinoView = null;
      clock.resume('casino');
      scheduleSave(save);
    }
  });
});
// 行商ちゃんにぶつかると、店が開く
exploration.on('merchant', (npc) => {
  if (shopView?.isOpen()) return;
  clock.pause('shop');
  shopView = openShop({
    save, B, eco: combat.eco,
    // 行商ちゃん？（化け狐）：格安の品。買うと、正体を現す
    fake: null,
    loadPortrait: loadEnemyPortrait,
    playSe: (id) => audio.playSE(id),
    onClose: ({ bought, affordable }) => {
      shopView = null;
      clock.resume('shop');
      merchantPlea({ npc, bought, affordable, combat, exploration, later });   // 何も買わずに閉じた：引き止める（2026-12-23）
      scheduleSave(save);
    }
  });
});
// クリックの歩きが止まった・歩きださなかった（dungeon/clickWalk.js）：わけを、短く
const WALK_NOTE = {
  contact: () => 'その先は、女の子のすぐそば。もう一度クリックで進む',
  hazard: (what) => `その先に、${what}。もう一度クリックで進む`,
  blocked: (name) => `${name}が、道をふさいでいる`,
  boxed: () => '囲まれていて、通れない',
  unknown: () => 'そこへ行く道が、まだ見つかっていない',
  aimed: () => '狙われていて、足が止まった……',
  detour: (n) => `${n} 歩の遠回りになる。もう一度クリックで向かう`,
  nowhere: () => 'そこへは、行けない'
};
exploration.on('travelStop', (reason, note) => {
  if (reason === 'enemy') floatLog.push({ text: '甘い気配がして、足が止まった……', color: 'pink', mark: '♡' });
  else if (WALK_NOTE[reason]) floatLog.push({ text: WALK_NOTE[reason](note), color: 'white', mark: '◇' });
});
exploration.on('arenaExit', ({ reason }) => {
  const text = { clear: '模擬戦：全員を倒した！', defeat: '模擬戦：負けてしまった……', exit: '模擬戦を終える' }[reason] ?? '';
  floatLog.push({ text, color: 'pink', mark: '♡' });
  later(reason === 'clear' ? 1.5 : 0.1, () => endRecollection());
});
