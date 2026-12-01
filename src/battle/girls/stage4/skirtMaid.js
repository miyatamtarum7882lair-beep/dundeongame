// File: src/battle/girls/stage4/skirtMaid.js
// たくし上げのメイド（docs/stage4/design.md 4-4）のしくみ。太ももの檻
//   たくし上げの高さ（girlMeters 'skirtMaid.peek'。0〜60cm）：ちら見せ（smPeek）・誘いを受けると上がる。高いほど、ちら見せで見とれ、
//     見とれているあいだは、太ももの檻（smThigh）に来やすい
//   太ももの檻（smThigh。こぼれ拘束）：挟まれているあいだにこぼれた雫は、太ももの間に落ちて、拾えない（lockedBy）。
//     彼女を倒すと、ふつうの雫に戻る（拾える）
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';

const ID = 'skirtMaid';
const SYS = STAGE4_DIALOGUE[ID].sys;
const PEEK = `${ID}.peek`;
const cfg = (c) => webCfg(c.p, ID, c.B)?.skirt ?? {};   // スキルウェブの cfg を重ねた数値
const peekUp = (c, n) => addMeter(c, PEEK, n, { max: 60, label: 'たくし上げ（cm）', color: '#a060d0', popupAt: 5 });

/** 太ももの間に落ちた雫にする（主人公のまわり 1 マスの、まだ印の無い雫） */
function lockNearSpills(c, e) {
  const hero = c.exp.hero;
  let n = 0;
  for (const s of c.spills?.() ?? []) {
    if (s.lockedBy != null || chebyshev(s.x, s.y, hero.tx, hero.ty) > 1) continue;
    s.lockedBy = e.id;
    n += 1;
  }
  return n;
}

export const skirtMaidKit = {
  id: ID,

  skillHit(e, pl) {
    if (pl.skillId === 'smPeek' || pl.skillId === 'smBig') {
      const h = peekUp(this, cfg(this).peekStep ?? 15);
      if (h >= (cfg(this).gazeAt ?? 30)) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, pl.skillId);
      const eb = this.body(e);
      this.emit('se', { id: 'skirtLift', tx: e.tx, ty: e.ty, gain: 0.6 + h / 120 });
      this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 52, text: `たくし上げ ${Math.round(h)}cm`, color: '#c9a0ff', size: 15, life: 1.3, rise: 8 });
    }
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') peekUp(this, 20);
  },

  /** 挟まれているあいだ：こぼれた雫は、太ももの間へ */
  bindSecond(e, b) {
    if (b?.skillId !== 'smThigh') return;
    if (lockNearSpills(this, e) > 0 && !b.smNoted) {
      b.smNoted = true;
      this.emit('se', { id: 'thighSquish', tx: e.tx, ty: e.ty, gain: 0.8 });
      this.speak(e, pick(SYS.locked));
      this.emit('log', 'girlNote', { text: `太ももの間に落ちた雫は、拾えない（${e.name}を倒すと、拾えるようになる）` });
    }
  },

  bindEnd(e, b) {
    if (b?.skillId === 'smThigh') lockNearSpills(this, e);
  },

  /** 倒れた：太ももの間の雫が、ふつうの雫に戻る */
  killed(e) {
    let n = 0;
    for (const s of this.spills?.() ?? []) if (s.lockedBy === e.id) { s.lockedBy = null; n += 1; }
    if (n) this.emit('log', 'girlNote', { text: `太ももの間の雫 ${n} つが、拾えるようになった` });
  },

  weights(e, actions) {
    const peek = this.meter(PEEK);
    const gazing = this.conditions.has('gazeLocked');
    for (const a of actions) {
      if (a.skillId === 'smThigh') a.weight *= gazing ? 3 : 1 + peek / 60;
      if (a.skillId === 'smBig') a.weight = peek >= 60 ? a.weight * 4 : a.weight * 0.3;
    }
  }
};
