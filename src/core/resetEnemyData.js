// File: src/core/resetEnemyData.js
// デバッグ：敵情報の初期化。敵の成長と、敵が覚えていること（主人公について）を消す。
//   いつも消す  種族レベル・育った能力・技の進化・覚えた上位技・カモ度・最後に負けた技・敵ごとの記憶・
//               吸った経験値の累計・絆・貢いだ額・雪辱の敵・夢で強くなった分
//   選んで消す  withHero：主人公側に残った、敵ごとの負け癖・蓄積デバフ
//               withCodex：図鑑の記録（出会った・倒した・負けた回数、見た技）
//               everything：上のすべてに加えて、目覚めた力・目覚めの進み具合・イベント・出会った回数（出現の均し）・
//                           自分から食らいに行った回数・技で果てた記録・知っている最上位技・盗まれた物・組み合わせ技の図鑑・
//                           連携行動の永続デバフ・敵の作戦の重み（＝チャームポイントの位置以外の、敵の情報すべて）
//   消さない    チャームポイントの設定（位置）・一枚絵の見せ方（characterProfiles）・主人公のレベル・お金・アイテム・拠点の強化など
import { saveSchema } from '../data/saveSchema.js';
import { SLOTS } from '../data/shopCatalog.js';

/** @returns {string[]} 消した項目の名前 */
export function resetEnemyData(persistent, { withHero = false, withCodex = false, everything = false } = {}) {
  if (everything) { withHero = true; withCodex = true; }
  const p = persistent;
  const done = [];
  p.enemyLevels = {};
  p.skillEvolution = {};
  p.learning = { markScore: {}, lastDefeatSkill: {} };
  p.enemyMemory = {};
  p.drainedBy = {};
  p.edgeMastery = {};
  p.pairBonds = {};
  p.tributes = {};
  p.revengeEnemies = [];
  delete p.dreamEnemyLevels;
  done.push('永続能力', '種族レベル・育った能力', '技の進化・上位技', 'カモ度・最後に負けた技', '敵ごとの記憶', '吸った経験値の累計', '焦らしの腕前', '絆', '貢いだ額', '雪辱の敵');
  if (withHero) {
    p.debuffs ??= {};
    p.weak = {};
    p.conditioning = {};
    done.push('永続デバフ（◯◯に弱い）', '蓄積デバフ');
  }
  if (withCodex) {
    p.codex = { entries: {} };
    done.push('図鑑の記録');
  }
  if (everything) {
    p.awakened = {};
    p.skillTrees = {};   // スキルツリー（チャームポイント・見た目は残す）
    p.feats = {};
    p.events = {};
    p.spawnSeen = {};
    p.lured = {};
    p.soloClimax = {};
    p.ultimateKnown = {};
    p.comboCodex = {};
    p.debuffs.duoMarks = {};
    p.debuffs.comboMarks = {};   // 女の子の組の癖（battle/combatGirlCombo.js）
    p.comboBonds = {};           // 組の絆
    p.tacticWeights = structuredClone(saveSchema.persistent.tacticWeights);
    done.push('目覚めた力', '目覚めの進み具合', 'イベント', '出会った回数', '自分から食らいに行った回数', '技で果てた記録', '知っている最上位技', '盗まれた物', '組み合わせ技の図鑑', '連携行動の永続デバフ', '敵の作戦');
  }
  return done;
}
