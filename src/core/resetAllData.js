// File: src/core/resetAllData.js
// デバッグ：すべてのデータの初期化。敵の成長・記憶と、勇者の進み具合（雪辱ポイント・拠点の強化・永続デバフ・堕ち度・
//   図鑑・クリア記録・持ち物・お金・装備・いまの冒険）を、はじめの状態に戻す。
//   残す        設定（音量・キー配置など）・デバッグ設定・チャームポイントの設定（withCharm で一緒に消せる）
//   save は画面じゅうで同じものを持っているので、中身を入れ替える（オブジェクトは作り直さない）
import { createDefaultSave } from '../data/saveSchema.js';

/** @returns {string[]} 消した項目の名前 */
export function resetAllData(save, { withCharm = false } = {}) {
  const fresh = createDefaultSave();
  const keep = {
    settings: save.settings,
    debugSettings: save.persistent?.debugSettings,
    charmPoints: withCharm ? null : save.persistent?.charmPoints
  };
  for (const key of Object.keys(save)) if (!(key in fresh)) delete save[key];
  for (const [key, value] of Object.entries(fresh)) {
    if (key === 'settings') continue;
    save[key] = value;
  }
  if (keep.settings) save.settings = keep.settings;
  if (keep.debugSettings) save.persistent.debugSettings = keep.debugSettings;
  if (keep.charmPoints) save.persistent.charmPoints = keep.charmPoints;
  const done = [
    '敵の成長・記憶（種族レベル・育った能力・技の進化・負け癖など）',
    '勇者の進み具合（雪辱ポイント・拠点の強化・永続デバフ・堕ち度）',
    '図鑑・クリア記録', '持ち物・お金・装備', 'いまの冒険'
  ];
  if (withCharm) done.push('チャームポイントの設定');
  return done;
}
