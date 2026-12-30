// File: src/app/wire/haven.js
// 配線：ボス戦の前のセーフティルーム（2026-12-30。docs/safe-room.md）：着いた・置き物の用事・門の向こうの声・門を出る
//   しくみは dungeon/explore/haven.js（流れ）と battle/combatHaven.js（仲間・薬・持ちかえ）。ここは、音・光・画面だけ
import { refillItems, refillTargets } from '../../battle/refill.js';
import { pickLine } from '../../core/util.js';
import { scheduleSave } from '../../core/storage.js';
import { B } from '../../data/balance.js';
import { havenOf } from '../../data/havens.js';
import { ITEMS } from '../../data/shopCatalog.js';
import { openWeaponRackView } from '../../ui/weaponRackView.js';
import { playIris } from '../../ui/screenIris.js';
import { rackCompare } from '../camp.js';
import { app } from '../state.js';
import { audio, bgm, clock, combat, exploration, floatLog, later, save, spatialAudioOptions } from '../core.js';
import { clearFloorViews } from './explore.js';

/** 主人公のまわりの、やわらかい光（休めた・力が戻った） */
function softLight(color, size = 24) {
  const hero = exploration.hero;
  const hb = combat.body(hero);
  combat.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 120, color, width: 6, alpha: 0.9, life: 1.0 });
  combat.fx({ type: 'burst', x: hb.x, y: combat.head(hero).y, shapes: ['star', 'dot'], colors: ['#ffffff', color, '#ffe6a8'], count: size, speed: [40, 140], size: [3, 7], life: 1.2, gravity: -50, glow: true });
}

exploration.on('havenStart', ({ hp, mp, limit, boss }) => {
  clearFloorViews();   // 前の階の演出を、持ちこまない（階の始めと同じ）
  bgm.setStage(null);   // 拠点と同じ、しずかな曲。門を出るときに、ステージの曲へもどす
  if (app.titleActive) return;
  audio.playSE('floorArrive');
  audio.playSE('irisOpen');
  playIris();
  later(0.7, () => {
    if (!exploration.haven) return;
    const hero = exploration.hero;
    const hb = combat.body(hero);
    const hy = combat.head(hero).y;
    softLight('#ffe6a8');
    if (hp > 0) combat.fx({ type: 'damage', delay: 0.2, x: hb.x - 30, y: hy - 30, text: `HP +${hp}`, style: 'heal' });
    if (mp > 0) combat.fx({ type: 'damage', delay: 0.4, x: hb.x + 30, y: hy - 30, text: `我慢 +${mp}`, style: 'heal' });
    audio.playSE('holyChime', { gain: 0.6 });
  });
  const back = [hp > 0 ? 'HP' : '', mp > 0 || limit ? '我慢' : ''].filter(Boolean).join('と');
  floatLog.push({ text: `セーフティルーム：女の子は入ってこない${back ? `。${back}が、いっぱいまで戻った` : ''}`, color: 'gold', mark: '✦', importance: 'major' });
  floatLog.push({ text: `北の門の先に、${boss}がいる`, color: 'pink', mark: '♛' });
  scheduleSave(save);
});

exploration.on('havenLeave', ({ stageId }) => bgm.setStage(stageId));   // 門を出る：ステージの曲へ（ボスの曲は、階の始めの知らせで）

// 門の向こうから、ボスの声（近づいたとき、1 回だけ）
exploration.on('havenVoice', ({ x, y, boss, stageId }) => {
  const line = pickLine(havenOf(stageId)?.voice ?? []);
  if (!line) return;
  const p = combat.spot(x, y);
  combat.fx({ type: 'bubble', maxW: 700, x: p.x, y: p.y - 120, text: line, color: exploration.map.camp?.fixtures?.[0]?.color ?? '#ff9fd0' });
  floatLog.pushKind('enemySpeak', { name: boss, line });
  audio.playSE('sweetWhisper', { ...spatialAudioOptions(x, y), gain: 0.7 });
});

/** 武器の棚：この冒険で持つ武器を替える */
function openRack() {
  clock.pause('havenRack');
  audio.playSE('heartPop');
  openWeaponRackView({
    B, save, inRun: () => combat.havenRack(), onPick: (id) => combat.havenTakeWeapon(id), compareFor: (id, item) => rackCompare(id, item),
    onChange: () => scheduleSave(save),
    onClose: () => { audio.playSE('uiClose'); clock.resume('havenRack'); scheduleSave(save); }
  });
}

/** レベルもどし薬 */
function drinkPotion() {
  const r = combat.havenDrinkPotion();
  if (!r) {
    audio.playSE('tick');
    floatLog.push({ text: 'レベルもどし薬：吸われたレベルは無い', color: 'white', mark: '◇' });
    return;
  }
  softLight('#ffd36b', 28);
  const hero = exploration.hero;
  combat.fx({ type: 'callout', x: combat.body(hero).x, y: combat.head(hero).y - 80, text: `Lv${r.before.toLocaleString()} → Lv${r.after.toLocaleString()}`, color: '#ffe066', size: 34, life: 1.8, wobble: 0.06 });
  audio.playSE('learn');
  floatLog.push({ text: `吸われたレベルが戻った（Lv${r.before.toLocaleString()} → Lv${r.after.toLocaleString()}）`, color: 'gold', mark: '▲', importance: 'major' });
  scheduleSave(save);
}

/** 補充の箱：道具を、決めた数まで（無料） */
function refill() {
  const got = refillItems(save.persistent, B);
  audio.playSE(got.length ? 'learn' : 'tick');
  if (got.length) {
    floatLog.push({ text: `補充の箱：${got.map((x) => `${x.name} ${x.before} → ${x.after}`).join('・')}`, color: 'gold', mark: '▲', importance: 'major' });
    scheduleSave(save);
  } else {
    const max = Object.entries(refillTargets(save.persistent, B)).map(([id, n]) => `${ITEMS[id]?.name ?? id} ${n}`).join('・');
    floatLog.push({ text: `補充の箱：もう足りている（${max} まで）`, color: 'white', mark: '◇' });
  }
}

const USE = { weaponRack: openRack, levelPotion: drinkPotion, supplyBox: refill };
exploration.on('havenUse', (u) => {
  if (clock.paused || !exploration.haven) return;
  USE[u.prop?.kind]?.();
});
