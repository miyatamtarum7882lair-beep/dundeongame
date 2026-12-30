// File: src/app/recollection.js
// 回想の部屋・技の回想（2026-12-27。src/main.js から切り出し）
import { flushSave } from '../core/storage.js';
import { fxLabBoost, fxLabKind } from '../battle/fxLab.js';
import { rubAttrsOf } from '../battle/pairBond.js';
import { B } from '../data/balance.js';
import { SKILL_DEFS as SKILL_DEFS_DEBUG } from '../data/skills.js';
import { app } from './state.js';
import { save, exploration, bgm, combat, later, floatLog, audio, timeMode } from './core.js';
import { atBase } from './scene.js';
import { boundCharm } from './battleViews.js';
import { fxLabPanel } from './docks.js';
import { showBaseCamp } from './camp.js';
import { refreshCorruption } from './runFlow.js';

// ---- 回想部屋：模擬戦・敗北の回想。始める前の状態を取っておき、終わったら元に戻す（結果は残らない）----
let recollectFromBase = false;   // 拠点（回想の水晶）から始めた回想は、終わったら拠点マップへ戻る
let recollectRoom = 'camp';      // 2026-12-11：回想の水晶は面影の間。終わったら、その部屋（水晶のそば）へ
export function startRecollection(spec) {
  if (save.sandboxBackup) endRecollection();
  recollectFromBase = atBase();
  recollectRoom = exploration.base ? (exploration.baseRoom ?? 'camp') : 'camp';
  flushSave(save);
  Object.defineProperty(save, 'sandboxBackup', { value: JSON.stringify(save), configurable: true, writable: true, enumerable: false });
  save.persistent.debugSettings.priestCompanion = Boolean(spec.priest);
  if (spec.fxLab) fxLabBoost(save);   // 技の回想：こぼれる経験値とノードがあるように（2026-12-18）
  const hs = save.currentRun.hero;
  hs.hp = hs.maxHp;
  hs.mp = hs.maxMp;
  exploration.arena = spec;
  exploration.startFloor(save.currentRun.floor || 1);
  app.closeTitle();
  bgm.play('explore');
  const enemies = exploration.units.filter((u) => u.kind === 'enemy');
  // 二人ずつ、絆を結んだ状態で始める（ユナイト攻撃の確認用）
  if (spec.preBond) {
    for (let i = 0; i + 1 < enemies.length; i += 2) {
      const [a, b] = [enemies[i], enemies[i + 1]];
      const attrs = rubAttrsOf(a.speciesId, b.speciesId);
      for (const [u, partner] of [[a, b], [b, a]]) {
        u.bondPartner = partner;
        u.bondAttrs = attrs;
        u.bondPower = B.pairBond.completePowerMul;
      }
    }
  }
  if (spec.startBond && enemies.length >= 2) combat.bonds.start(enemies[0], enemies[1]);
  // 敗北の回想：その敵が主人公のすぐ隣に現れ、あの技をもう一度使う
  if (spec.replaySkill && enemies[0]) {
    const e = enemies[0];
    const hero = exploration.hero;
    e.moveTo(hero.tx + 1, hero.ty);
    e.fromX = e.tx;
    e.fromY = e.ty;
    hero.setDir(1, 0);
    later(1.0, () => {
      if (!save.sandboxBackup || !exploration.units.includes(e)) return;
      e.choiceCooldown = 0;
      if (SKILL_DEFS_DEBUG[spec.replaySkill]?.category === 'bind') combat.startBound(e, spec.replaySkill);
      else combat.useSkill(e, spec.replaySkill, {});
    });
  }
  // 技の回想（2026-12-18。battle/fxLab.js）：見せる子は主人公のとなりで、ボタンを押すまで動かない
  if (spec.fxLab && enemies[0]) {
    const e = enemies[0];
    const hero = exploration.hero;
    e.moveTo(hero.tx + 1, hero.ty);
    e.fromX = e.tx;
    e.fromY = e.ty;
    e.fxLabHold = true;
    e.fxLabMain = true;
    e.noticed = true;
    e.setDir?.(-1, 0);
    hero.setDir(1, 0);
    fxLabPanel.start(spec.fxLab.kind);
    floatLog.push({ text: '技の回想：右の盤で、技を出して見られる（結果は残らない）', color: 'pink', mark: '✦', importance: 'major' });
    return;
  }
  floatLog.push({ text: spec.replaySkill ? '回想：あの瞬間に戻ってきた……（結果は残らない）' : '模擬戦を始めた（結果は残らない・左上の階段で終了）', color: 'pink', mark: '♡', importance: 'major' });
}

/** 技の回想（2026-12-18）：金的・もみほぐし・おたま肥大魔法・注射。kind の技の最初の子から */
export function startFxLab(kind = 'kick') {
  const K = fxLabKind(kind);
  if (!K.girls.length) return;
  audio.playSE('musicBox');
  startRecollection({ enemies: [{ speciesId: K.girls[0], level: Math.max(1, save.currentRun.hero.level ?? 1) }], fxLab: { kind: K.id } });
}

export function endRecollection() {
  if (!save.sandboxBackup) return;
  fxLabPanel.stop();
  const data = JSON.parse(save.sandboxBackup);
  delete save.sandboxBackup;
  for (const key of Object.keys(save)) if (!(key in data)) delete save[key];
  Object.assign(save, data);
  exploration.arena = null;
  combat.climax.reset();
  combat.defeated = null;
  combat.harvest = null;
  if (timeMode.mode !== 'TURN') timeMode.leave();
  boundCharm.clear();
  audio.setMuffle(0);
  refreshCorruption();
  if (recollectFromBase) {
    recollectFromBase = false;
    flushSave(save);
    showBaseCamp({ room: recollectRoom, near: recollectRoom === 'gallery' ? 'memoryCrystal' : null });
    floatLog.push({ text: recollectRoom === 'gallery' ? '回想を終えた。面影の間に戻った' : '回想を終えた。夢の入り口に戻った', color: 'white', mark: '◇' });
    return;
  }
  if (save.currentRun.haven) exploration.startHaven(save.currentRun.haven);   // ボス戦の前のセーフティルームから始めた回想（2026-12-30）
  else exploration.startFloor(save.currentRun.floor || 1);
  bgm.play('explore');
  flushSave(save);
  floatLog.push({ text: '回想を終えた。元の冒険に戻った', color: 'white', mark: '◇' });
}
