// File: src/battle/girls/stage3/pleadBunny.js
// おねだりバニー（docs/stage3/design.md 5-8）のしくみ。お願いが、少しずつ大きくなる（負けの証は付けない）
//   お願いの段（pleadBunny.plead。0〜5、その冒険のあいだ）：誘い「おねがい、きいて？」を受けるたびに +1。黙っていても、受けたことになる
//     受けた段ごとに、お願いの中身が大きくなる：1 手をつなぐ（脱力）→ 2 指を舐めさせる（我慢が削れる）→ 3 ぎゅっとする（拘束）→
//       4 キス（経験値を直接）→ 5 ぜんぶ（得意技「さいごのおねだり」が使える）
//   断る：泣いて「行かないで」。主人公の後ろに結界を張って、戻り道をふさぐ。まわり 6 マスの子が怒って、5 ターン強くなる
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { addMeter, sayLater, pick } from '../common.js';
import { enemyLevelDrainMul as lvMul } from '../../drainLevel.js';

const ID = 'pleadBunny';
const K = 'pleadBunny.plead';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).plead;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）

export const pleadOf = (c) => c.meter(K);

const WISH = ['手を、つないでもいいですか……？', '指、舐めさせてください……', 'ぎゅって、してほしいです……', 'キス、してもいいですか……？', 'ぜんぶ……ください……'];

/** お願いを受けた：段に応じた中身 */
function granted(c, e) {
  const lv = addMeter(c, K, 1, { max: cfg(c).max, label: 'お願い', color: '#c8a8ff', popupAt: 1 });
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 96, text: `お願い ${lv}：${WISH[lv - 1]}`, color: '#c8a8ff', size: 18, life: 2.0 });
  if (lv === 1) c.handleEvents(c.conditions.addStatus('handLed', 2), e, 'pldAsk');
  else if (lv === 2) c.gimmickDrain(e, 0.06, 'mouth', '指ちゅぱ');
  else if (lv === 3 && !c.bound) c.startBound(e, 'pldBind', true, { answer: 'accept', drainMul: 1.1 });
  else if (lv >= 4 && !c.bound) {
    c.drainAttr = 'mouth';
    const res = c.drainHeroExp(0.03 * lvMul(e.level, c.B));
    c.drainAttr = null;
    if (res.units > 0) c.gainDrainExperience(e, res.units);
    if (res.lost > 0) c.fx({ type: 'damage', delay: 0.2, x: hb.x, y: c.head(hero).y - 26, text: `EXP -${res.lost}`, style: 'exp', drain: e.id });
  }
  c.emit('log', 'girlNote', { text: `おねだりバニーのお願いを聞いた（${lv} つ目：${WISH[lv - 1]}）……次のお願いは、もっと大きい` });
}

/** 断った：泣いて「行かないで」。後ろに結界、まわりの子が怒る */
function refused(c, e) {
  sayLater(c, e, 0.3, pick(SYS.stay));
  c.placeBarrier(e, { shape: 'behind', turns: cfg(c).barrierTurns, hp: 1, label: '行かないで' });
  const turn = c.exp.turnCount ?? 0;
  let n = 0;
  for (const u of c.exp.units) {
    if (u.kind !== 'enemy' || u === e || u.hp <= 0 || chebyshev(u.tx, u.ty, e.tx, e.ty) > 6) continue;
    u.cheerUntil = turn + 5;   // 怒って、強くなる（踊り子の声援の舞と同じ倍率）
    n += 1;
    const b = c.body(u);
    c.fx({ type: 'callout', x: b.x, y: c.head(u).y - 30, text: 'ちょっと！ 泣かせたでしょ！', color: '#ff6f91', size: 14, life: 1.4, rise: 10 });
  }
  c.emit('log', 'girlNote', { text: `おねだりバニーのお願いを断った……泣かせてしまい、まわりの子 ${n} 人が怒っている（5 ターン、強い）` });
}

export const pleadBunnyKit = {
  id: ID,

  choice(e, skillId, answer) {
    if (skillId !== 'pldAsk') return;
    if (answer === 'resist') refused(this, e);
    else granted(this, e);   // 受けた・黙っていた
  },

  skillHit(e, pl) {
    if (pl.skillId === 'pldStay' && !this.bound) this.placeBarrier(e, { shape: 'behind', turns: cfg(this).barrierTurns, hp: 1, label: '行かないで' });
  },

  weights(e, actions, dist) {
    const lv = pleadOf(this);
    for (const a of actions) {
      if (a.skillId === 'pldBig') a.weight = lv >= cfg(this).max && dist <= 1 ? a.weight * 6 : 0;
      if (a.skillId === 'pldAsk') a.weight *= lv < cfg(this).max ? 2.5 : 0.3;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
