// File: src/battle/girls/stage3/clingBunny.js
// くっつきバニー（docs/stage3/design.md 5-14）のしくみ。腕を谷間に挟んで、離れない（負けの証は付けない）
//   くっつく：腕を谷間に（clArm）は必ず、ぎゅっ（clHug）・誘い は 3 割。run.cling = { owner, since }
//     くっついているあいだ：いつも主人公の隣について来る・主人公の攻撃が弱い（-attackCut）・毎ターン、絡めた指から我慢が削れる（perTurnMp）
//   振りほどく：くっついている彼女を叩くと、我慢を shakeMp 払って、振りほどける（腕が抜ける）
//   得意技「ずっといっしょ」は、くっついて bigAfter ターンから
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick } from '../common.js';
import { treeFlag } from '../../skillTree.js';

const ID = 'clingBunny';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).cling;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）

export function clingOwner(c) {
  const cl = c.save.currentRun.cling;
  if (!cl) return null;
  const e = c.exp.units.find((u) => u.id === cl.owner && u.hp > 0);
  if (!e) c.save.currentRun.cling = null;
  return e ?? null;
}

function clingOn(c, e) {
  if (clingOwner(c)) return;
  c.save.currentRun.cling = { owner: e.id, since: c.exp.turnCount ?? 0 };
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', se: ['softSink', 1], x: hb.x, y: c.head(c.exp.hero).y - 80, text: '腕に、くっつかれた（攻撃が弱い・叩くと振りほどける）', color: '#e0a030', size: 18, life: 2.0 });
  c.speak(e, pick(SYS.cling));
  c.emit('log', 'girlNote', { text: 'くっつきバニーに、腕を谷間に挟まれた（いつも隣について来る。攻撃が弱く、毎ターン少しずつ削られる。叩くと、我慢を払って振りほどける）' });
}

export const clingBunnyKit = {
  id: ID,

  skillHit(e, pl) {
    if (pl.skillId === 'clArm' || ((pl.skillId === 'clHug' || pl.skillId === 'clAsk') && Math.random() < 0.3)) clingOn(this, e);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') clingOn(this, e);
  },

  /** くっついているあいだ、主人公の攻撃は弱い（どの子へも） */
  defendOther() {
    return clingOwner(this) ? { mul: 1 - cfg(this).attackCut } : null;
  },

  /** くっついている彼女を叩いた：我慢を払って、振りほどく */
  damaged(e) {
    const cl = this.save.currentRun.cling;
    if (!cl || cl.owner !== e.id) return;
    const hs = this.hs;
    const lose = Math.min(this.mpRoom(), Math.round(hs.maxMp * cfg(this).shakeMp * (treeFlag(this.p, ID, 'cl.r1', this.B) ? 1.5 : 1) * this.defMul({ e })));
    hs.mp -= lose;
    this.save.currentRun.cling = null;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: `振りほどいた（我慢 -${lose}）`, color: '#9fe3ff', size: 18, life: 1.6 });
    this.speak(e, pick(SYS.shake));
  },

  /** ターンの終わり：隣について来る・指から削れる */
  turnEnd() {
    const e = clingOwner(this);
    const hero = this.exp.hero;
    if (!e || !hero || this.bound) return;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
      const spot = this.defeatJoinSpot?.(e);
      if (spot) this.walkUnitTo(e, spot.x, spot.y, { stepSec: 0.12, maxSec: 0.6 });   // 指を絡めたまま、ついて来る（2026-12-08：前は、パッと隣へ）
    }
    this.gimmickDrain(e, cfg(this).perTurnMp, 'hand', '絡めた指');
  },

  weights(e, actions, dist) {
    const cl = this.save.currentRun.cling;
    const mine = cl?.owner === e.id;
    const long = mine && (this.exp.turnCount ?? 0) - cl.since >= cfg(this).bigAfter;
    for (const a of actions) {
      if (a.skillId === 'clBig') a.weight = long && dist <= 1 ? a.weight * 5 : 0;
      if (a.skillId === 'clArm') a.weight *= mine ? 0 : 2.5;
      if (a.skillId === 'clFingers') a.weight *= mine ? 3 : 0.3;
    }
  },

  killed(e) {
    if (this.save.currentRun.cling?.owner === e.id) this.save.currentRun.cling = null;
    this.speak(e, SYS.killed);
  }
};
