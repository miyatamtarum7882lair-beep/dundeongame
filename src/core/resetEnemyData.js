// File: src/core/resetEnemyData.js
// デバッグ：敵情報の初期化。敵の成長と、敵が覚えていること（主人公について）を消す。
//   いつも消す  種族レベル・育った能力・技の進化・覚えた上位技・カモ度・最後に負けた技・敵ごとの記憶・
//               吸った経験値の累計・絆・貢いだ額・雪辱の敵・夢で強くなった分
//   選んで消す  withHero：主人公側に残った、敵ごとの負け癖・蓄積デバフ・着けている贈り物
//               withCodex：図鑑の記録（出会った・倒した・負けた回数、見た技）
//   消さない    チャームポイントの設定・主人公のレベル・お金・アイテム・拠点の強化など
import { saveSchema } from '../data/saveSchema.js';
import { SLOTS } from '../data/shopCatalog.js';

/** @returns {string[]} 消した項目の名前 */
export function resetEnemyData(persistent, { withHero = false, withCodex = false } = {}) {
  const p = persistent;
  const done = [];
  p.raceAbilities = structuredClone(saveSchema.persistent.raceAbilities);
  p.enemyLevels = {};
  p.learnedSkills = {};
  p.skillEvolution = {};
  p.learning = { markScore: {}, lastDefeatSkill: {} };
  p.enemyMemory = {};
  p.drainedBy = {};
  p.enemyPerks = {};
  p.edgeMastery = {};
  p.pairBonds = {};
  p.tributes = {};
  p.revengeEnemies = [];
  delete p.dreamEnemyLevels;
  done.push('永続能力', '種族レベル・育った能力', '技の進化・上位技', 'カモ度・最後に負けた技', '敵ごとの記憶', '吸った経験値の累計', '焦らしの腕前', '絆', '貢いだ額', '雪辱の敵');
  if (withHero) {
    p.debuffs ??= {};
    p.debuffs.loseHabit = { byRace: {} };
    p.conditioning = {};
    for (const s of SLOTS) {
      if (p.equipment?.slots?.[s]?.kind === 'gift') p.equipment.slots[s] = null;
    }
    if (p.equipment?.bag) p.equipment.bag = p.equipment.bag.filter((it) => it.kind !== 'gift');
    done.push('敵ごとの負け癖', '蓄積デバフ', '贈り物（呪いの装備）');
  }
  if (withCodex) {
    p.codex = { entries: {} };
    done.push('図鑑の記録');
  }
  return done;
}
