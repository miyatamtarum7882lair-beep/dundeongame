// File: src/ui/offerQueue.js
// 選択画面の順番待ち（2026-11-27 に main.js から切り出した）：スキル → レリック → レアスキル。
//   ひとつずつ出し、閉じたら次へ。次の階を選ぶ画面などが開いている間は待つ（block / unblock）。選ぶまで時間は止まる
//   選ぶ途中で閉じても、currentRun の runSkillOffer・relicOffer・rareOffer に残るので、showNext でもう一度出せる
import { manaCostMul } from '../battle/heroBonus.js';
import { openRunSkillView } from './runSkillView.js';
import { openRelicOfferView } from './relicOfferView.js';
import { rareEquipped } from '../battle/rareSkill.js';
import { uiScaleOf } from './uiKit.js';

/**
 * @param {object} o
 * @param {object} o.B
 * @param {object} o.save
 * @param {object} o.combat  runSkillOffer・relicOffer・rareOffer を出す。chooseRunSkill・chooseRelic・chooseRare で決める
 * @param {object} o.clock   pause / resume
 * @param {object} o.audio   playSE
 * @param {(sec: number, fn: () => void) => void} o.later
 * @param {(save: object) => void} o.scheduleSave
 * @param {(id: string) => Array<object>} [o.relicCompare] レリックを足したときの、ステータスの変化（ui/statBars.js の statDiffs）
 */
export function createOfferQueue({ B, save, combat, clock, audio, later, scheduleSave, relicCompare = null }) {
  let view = null;              // いま開いている選択画面
  const blockers = new Set();   // 待たせている理由（'nextFloor' など）

  const isOpen = () => Boolean(view) || blockers.size > 0;
  const run = () => save.currentRun;
  const look = () => ({ scale: uiScaleOf(save), playSE: (id) => audio.playSE(id) });

  /** 選び終わった：時間を戻し、次の画面へ */
  function done(pauseKey) {
    view = null;
    clock.resume(pauseKey);
    scheduleSave(save);
    later(0.3, () => showNext());
  }

  function showRunSkill() {
    const offer = run().runSkillOffer;
    clock.pause('runSkill');
    audio.playSE('skillBuff');   // バフがかかったような音
    view = openRunSkillView({
      B, ...look(), options: offer, kills: run().kills ?? 0, have: run().runSkills ?? {}, manaMul: manaCostMul(save, B), maxMana: run().hero.maxMana, title: run().runSkillOfferTitle ?? null,
      onChoose: (id) => {
        run().runSkillOfferTitle = null;
        combat.chooseRunSkill(id);
        if (id) audio.playSE('buffGain');
        done('runSkill');
      }
    });
  }

  // 宝箱を開けた：レリックを 1 つ選ぶ
  function showRelic() {
    clock.pause('relic');
    audio.playSE('skillBuff');
    view = openRelicOfferView({
      B, ...look(), options: run().relicOffer, run: run(), compare: relicCompare, title: run().relicOfferTitle ?? null,
      onChoose: (id) => {
        combat.chooseRelic(id);
        done('relic');
      }
    });
  }

  // 金の宝箱：レアスキルを 1 つ選ぶ
  function showRare() {
    clock.pause('relic');
    audio.playSE('skillBuff');
    view = openRelicOfferView({
      B, ...look(), options: run().rareOffer, run: run(), kind: 'rare', current: rareEquipped(save.persistent),
      onChoose: (id) => {
        combat.chooseRare(id);
        done('relic');
      }
    });
  }

  /** 待っている選択画面があれば、ひとつ出す */
  function showNext() {
    if (isOpen()) return;
    const r = run();
    if (r.runSkillOffer?.length) showRunSkill();
    else if (r.relicOffer?.length) showRelic();
    else if (r.rareOffer?.length) showRare();
  }

  combat.on('runSkillOffer', () => later(0.9, () => showNext()));
  combat.on('relicOffer', () => later(0.5, () => showNext()));
  combat.on('rareOffer', () => later(0.6, () => showNext()));

  return {
    showNext,
    isOpen,
    /** ほかの画面（次の階など）が開いている間は、出さない */
    block(reason) { blockers.add(reason); },
    /** 待たせていた理由が無くなった：少ししてから、次を出す */
    unblock(reason, delaySec = 0.6) {
      blockers.delete(reason);
      later(delaySec, () => showNext());
    }
  };
}
