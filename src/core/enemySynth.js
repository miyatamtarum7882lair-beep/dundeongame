// File: src/core/enemySynth.js
// 敵の固有技と、状態異常・選択肢の合成音。audio.js の SYNTH に合流する。
// 本番の音は public/assets/se/<SE ID>.ogg などを置くと、そちらが優先される。
import { TACTICS_SYNTH } from './synth/tactics.js';
import { WEB_SYNTH } from './synth/webs.js';
import { SIGNATURE_SYNTH } from './synth/signature.js';
import { COMMON_SYNTH } from './synth/common.js';
import { EXTRA18_SYNTH } from './synth/extra18.js';
import { MONEY_SYNTH } from './synth/money.js';
import { FIRST9_SYNTH, SECOND9_SYNTH } from './synth/first18.js';
import { EAST_SYNTH } from './synth/east.js';
import { SUMMONED_SYNTH } from './synth/summoned.js';
import { ACADEMY_SYNTH } from './synth/academy.js';
import { INDIRECT_SYNTH } from './synth/indirect.js';
import { DOMAIN_SYNTH } from './synth/domain.js';

// ---- 吸われる音の部品（2026-11-22。できるだけ生々しく）----

export const ENEMY_SYNTH = {
  ...TACTICS_SYNTH,   // 運ぶ・鈴・声真似などの手と、足りなかった音
  ...WEB_SYNTH,   // スキルウェブと、イベント
  ...SIGNATURE_SYNTH,   // 看板の攻めと、大量に吸われる・重い衝撃
  ...COMMON_SYNTH,   // どの子も使う音と、敵どうしの絆
  ...EXTRA18_SYNTH,   // 追加の 18 体
  ...MONEY_SYNTH,   // お金・装備・アイテム・商人
  ...FIRST9_SYNTH,   // はじめの 18 体（前半）
  ...SECOND9_SYNTH,   // はじめの 18 体（後半）
  ...EAST_SYNTH,   // 東洋の町の子
  ...SUMMONED_SYNTH,   // 小悪魔キトゥン・黒髪リボンちゃん・ピンク髪きつねちゃん
  ...ACADEMY_SYNTH,   // サキュバス学園の子（2・3 回目の 12 人）
  ...INDIRECT_SYNTH,   // 直接は攻めない技（分身・蜜室・結界・仕掛け など）
  ...DOMAIN_SYNTH,   // 女の子の蜜室（9×9）：床が変わる・もとに戻る。手ざわりは、子ごとの材質
};
