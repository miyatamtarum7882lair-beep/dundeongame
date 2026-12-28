// File: src/battle/combatKamo.js
// Combat のメソッド群：カモ度がいちばん上（いいカモ）の子は、主人公を見つけると積極的にすり寄って搾り取りにくる。
//   ・気づく：見えていなくても、kamo.senseRange 歩まで主人公の居場所が分かる
//   ・すり寄る：離れていると、1 ターンに 2 歩近づく（すりすり……♡）
//   ・搾り取る：拘束を選びやすく、吸う量も上がる
import { markTier, getMarkScore } from './learning.js';
import { pick } from '../core/util.js';

const NOTICE_LINES = [
  'あ、カモさんみーっけ♡ ……搾り取りに行くね',
  'いたいた♡ いつものカモさん……今日もいっぱい出してね',
  'ふふ、また来てくれたんだ♡ すぐ行くから、待ってて',
  'その匂い、カモさんでしょ♡ ……逃がさないよ？',
  'また負けに来てくれたの？ ……ほんと、いいカモさん♡',
  'カモさん発見♡ ……前のときも、すぐ出しちゃったよね',
  '今日こそ勝てるって顔してる。……ふふ、知ってるよ、その顔'
];
const RUSH_TAGS = ['すりすり……♡', 'とことこ♡', 'すり寄り♡', 'まってー♡'];

export const kamoMethods = {
  // カモ度が「いいカモ」か
  isKamo(e) {
    return e?.kind === 'enemy' && markTier(getMarkScore(this.p, e.speciesId), this.B) === 'knowing';
  },

  // 見えていなくても、居場所が分かる（すり寄ってくる）
  kamoAware(e, pathDist) {
    return this.isKamo(e) && pathDist >= 0 && pathDist <= this.B.kamo.senseRange;
  },

  // その階で最初に気づいたとき：一言
  kamoNotice(e, visible) {
    if (e.kamoNoticed === this.floorKey()) return;
    e.kamoNoticed = this.floorKey();
    if (!visible) return;
    const h = this.head(e);
    this.fx({ type: 'callout', se: ['girlMock', 0.8, { k: 0.3 }], x: h.x, y: h.y - 44, text: 'いいカモ♡', color: '#ffd36b', size: 18, life: 1.6, rise: 10 });
    this.speak(e, pick(NOTICE_LINES));
    this.emit('log', 'kamoNotice', { name: e.name });
  },

  // すり寄る：もう 1 歩（呼び出し側で歩かせる）。そのときの小さな演出
  kamoRushFx(e) {
    const h = this.head(e);
    const th = this.theme(e);
    this.fx({ type: 'callout', x: h.x, y: h.y - 30, text: pick(RUSH_TAGS), color: th.main, size: 14, life: 0.9, rise: 8 });
    this.fx({ type: 'burst', x: this.body(e).x, y: this.body(e).y + 20, shape: 'heart', colors: [th.main, th.glow], count: 4, speed: [20, 60], size: [3, 6], life: 0.7, gravity: -30 });
  },

  // 行動の重み：拘束（搾り取り）を選びやすい
  kamoWeights(e, actions) {
    if (!this.isKamo(e)) return;
    for (const a of actions) if (a.category === 'bind') a.weight *= this.B.kamo.bindMul;
  }
};
