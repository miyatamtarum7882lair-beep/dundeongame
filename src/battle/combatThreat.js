// File: src/battle/combatThreat.js
// 緊迫感（2026-11-29。数値は balance.threat）
//   危険度（threatTarget）：気づいて迫ってくる子（近いほど）・遠距離攻撃を構えている子・我慢の残り から 0〜1。
//     src/app が、なめらかにして、鼓動（core/heartbeat.js）・画面のふち（ui/drainFx.js）・BGM の緊張の層（core/bgm.js）・
//     画面の外の気配（ui/offscreenCues.js）に渡す。拘束・絶頂・選択・技で果てる場面では 0（それぞれの演出があるので、重ねない）
//   見つかった瞬間（noticeCheck。dungeon/exploration.actEnemy から）：その子が初めて主人公に気づくと、頭の上に「♡！」・短い刺しの音。
//     その番は止まる（逃げるか受けるかを決める 1 ターン）。forgetTurns ターン気づかないままなら、また「見つかる」ことがある
import { chebyshev } from '../dungeon/gridMath.js';
import { pickLine } from '../core/util.js';

const NOTICE_LINES = ['……見ーつけた♡', 'あ、いた♡', 'ねえ、どこ行くの？', '逃げても、いいよ？ ……追いかけるの、好きだから', 'そこにいたんだ♡', 'こそこそしてたでしょ？ ぜんぶ見えてたよ', 'あ、目が合った……もう、知らんぷりできないね', 'いいにおいがすると思ったら、やっぱり'];

export const threatMethods = {
  /** 危険度の目標（0〜1） */
  threatTarget() {
    const T = this.B.threat;
    const hero = this.exp?.hero;
    if (!T || !hero || this.defeated || this.bound || this.solo || this.choice || this.sandwich || this.climax?.isClimax?.() || this.climax?.isAfterglow?.()) return 0;   // 余韻：落ち着きを取り戻す（2026-11-30）
    let t = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.hiding || u.dormant || u.seated || u.caged || u.decoyOf != null) continue;
      const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
      if (u.shotAim != null && d <= T.range) t += T.aimW;   // 遠くから狙っている
      if (!u.noticed || d > T.range) continue;
      t += T.awareW * (1 - (Math.max(1, d) - 1) / T.range);   // 気づいて迫ってくる（近いほど）
    }
    if (this.surrounded?.()) t += T.surroundW ?? 0.3;   // 包囲（2026-11-30）
    if (this.escCharging?.()) t += T.chargeW ?? 0.35;   // 溜め（2026-11-30）
    if (this.limitOn?.()) t += T.limitW ?? 0.4;   // 限界（2026-12-01）
    const hs = this.hs;
    const r = hs?.maxMp > 0 ? hs.mp / hs.maxMp : 1;
    if (r < T.mpFrom) t += T.mpW * (T.mpFrom - r) / T.mpFrom;
    return Math.max(0, Math.min(1, t));
  },

  /**
   * 敵の番（actEnemy）で、主人公に気づいているか（aware）を受け取る。
   * @returns {boolean} true：いま気づいた瞬間で、この番は止まる
   */
  noticeCheck(e, { aware, seen, dist, kamo = false } = {}) {
    const N = this.B.threat?.notice;
    if (!N || !e || e.kind !== 'enemy') return false;
    if (!aware) {
      if (e.noticed) {
        e.unaware = (e.unaware ?? 0) + 1;
        if (e.unaware >= N.forgetTurns) e.noticed = false;
      }
      return false;
    }
    e.unaware = 0;
    if (e.noticed) return false;
    e.noticed = true;
    // 見えていない・すぐそば・いいカモ（自分の知らせがある）・声に釣られた・隠れている子は、知らせも止まりもしない
    if (!seen || kamo || e.lured || e.hiding || dist <= N.minDist || this.bound || this.solo) return false;
    const b = this.body(e);
    const hy = this.head(e).y;
    const th = this.theme(e);
    this.fx({ type: 'callout', x: b.x, y: hy - 34, text: '♡！', color: th.main, size: 30, life: 1.1, rise: 16, wobble: 0.14 });
    this.fx({ type: 'ring', x: b.x, y: hy - 4, r: 30, color: th.main, width: 4, alpha: 0.9, life: 0.5 });
    this.fx({ type: 'burst', x: b.x, y: hy - 20, shapes: ['heart'], colors: [th.main, '#ffffff'], count: 8, speed: [40, 110], size: [4, 8], life: 0.6, gravity: -40, glow: true });
    // 刺しの音：1 ターンに 1 回（何人も気づいても、重ならない）
    const turn = this.exp.turnCount ?? 0;
    if (this.noticeSeTurn !== turn) {
      this.noticeSeTurn = turn;
      this.emit('se', { id: 'noticeSting', tx: e.tx, ty: e.ty, gain: 0.9 });
    }
    e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    if (Math.random() < N.lineChance) this.later(0.25, () => { if (this.exp.units.includes(e)) this.speak(e, pickLine(NOTICE_LINES)); });
    this.emit('noticed', { unit: e });
    return Boolean(N.pause);
  }
};
