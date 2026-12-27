// File: src/battle/combatEnemy.js
// Combat のメソッド群：敵の行動の抽選と技の進行（段階・合図・効果・罠）。combat.js から Combat.prototype へ取り込む。
import { enemyDecideMethods } from './enemy/decide.js';
import { enemyIntentMethods } from './enemy/intents.js';
import { enemyCueMethods } from './enemy/cues.js';
import { enemyStageHitMethods } from './enemy/stageHits.js';
import { enemySkillMethods } from './enemy/useSkill.js';
import { enemyPushMethods } from './enemy/push.js';

export const enemyMethods = {
  ...enemyDecideMethods,   // 敵が、番に何をするか決める（追う・待つ・技をためる・離れる）
  ...enemyIntentMethods,   // 敵の予告：階の全員の予告を組む、技を選ぶ、とどめを狙う、技をためはじめる
  ...enemyCueMethods,   // 敵の技の合図と声：合図の順番、技の名前の札、出会い・勝ちほこりのセリフ
  ...enemyStageHitMethods,   // 敵の技の段取り：始まり・一撃ごと・終わり、効き目、避ける・止める
  ...enemySkillMethods,   // 敵の技を使う：段取りを作る、直接の攻撃の形・強さ・回数
  ...enemyPushMethods,   // 敵の技が、体を動かす・床に置く：押し出し・引き寄せ・罠・こぼれた経験値
};
