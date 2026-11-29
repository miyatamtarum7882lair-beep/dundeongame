// File: src/battle/girls/stage3/meltBunny.js
// とろけバニー（2026-11-29 に作り直し。docs/stage3/design.md 5-6）：お尻の熱でとろけさせて、こぼれ拘束。
//   とろけ（meltBunny.melt。0〜max、主人公につく）：お尻の技で溜まる（すりっ +hit・お尻の熱 +heat・とろけ腰／とろけ座り／とろとろ座り +sway・誘いを受けた +ask）。
//     ターンの終わりに decay 抜ける。負けの証「とろけ癖」で、溜まる量 ×1.5
//   こぼれ拘束「お尻でとろとろ」（mltBind。data/spillSkills.js の SPILL_BINDS）：とろけが bindAt 以上で、選びやすい（×3）
//     とろけが bindAt 以上なら、こぼれる量 +1（＋spillAdd）・fastAt 以上なら、こぼれる間隔が短い・とろけ 100 なら長く続く（＋bindSecAdd）
//     拘束しているあいだ、まわり（seekRange ＋ callRange マス）の子が呼ばれて、雫を拾いに来る。拾った子は「とろけの宴」で強くなる（吸う量 ×(1 + feastPer)。feastMax まで）
//   負けの証：とろけ 60 以上のまま、彼女で果てると「とろけ癖」
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { addMeter, pick } from '../common.js';

const ID = 'meltBunny';
const K = 'meltBunny.melt';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).melt;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）

export const meltOf = (c) => c.meter(K);

export function addMelt(c, n) {
  const mul = n > 0 ? c.markMul?.('melt') ?? 1 : 1;
  return addMeter(c, K, n * mul, { max: cfg(c).max, label: 'とろけ', color: '#ffb36b', popupAt: 5 });
}

/** 彼女がこぼれ拘束をしているか */
const meltBinding = (c, e) => Boolean(c.bound?.spill && c.bound.spill.by === e?.id);

export const meltBunnyKit = {
  id: ID,

  skillHit(e, pl) {
    const C = cfg(this);
    const add = { mltRub: C.hit, mltHeat: C.heat, mltSway: C.sway, mltBig: C.sway, mltUlt: C.sway, mltAsk: C.ask }[pl.skillId];
    if (add) {
      addMelt(this, add);
      if (Math.random() < 0.35) this.speak(e, pick(SYS.melt));
    }
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addMelt(this, cfg(this).ask);
  },

  /** ターンの終わり：とろけが少し抜ける（彼女に拘束されているあいだは抜けない） */
  turnEnd() {
    if (meltOf(this) > 0 && !this.bound?.spill) addMelt(this, -cfg(this).decay);
  },

  /** こぼれ拘束が始まった：まわりの子を呼ぶ */
  bindStart(e, skillId) {
    if (!this.bound?.spill || this.bound.spill.by !== e.id) return;
    const C = cfg(this);
    const range = (this.B.girls?.soleImp?.spill?.spillBind?.seekRange ?? 10) + (C.callRange ?? 0);
    let n = 0;
    for (const u of this.exp.units) {
      if (u === e || u.kind !== 'enemy' || u.hp <= 0 || Math.max(Math.abs(u.tx - e.tx), Math.abs(u.ty - e.ty)) > range) continue;
      u.lured = true;
      n += 1;
    }
    this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, n ? 'みんな～……こぼれてるよ。拾って、強くなっちゃお' : '……とろとろ。いっぱい、こぼれてる'); });
    if (n) this.emit('log', 'girlNote', { text: `${e.name}が、まわりの ${n} 人を呼んだ……こぼれた雫を拾った子は、強くなる（とろけの宴）` });
  },

  /** こぼれ拘束の強さ（combatSpill.spillBindSecond から）：とろけが深いほど、多く・速く・長く */
  spillBindMod(e) {
    const C = cfg(this);
    const m = meltOf(this);
    return {
      nAdd: (m >= C.bindAt ? 1 : 0) + (C.spillAdd ?? 0),
      everySec: m >= C.fastAt ? 1 : null,
      secAdd: (m >= C.max ? 6 : 0) + (C.bindSecAdd ?? 0),
      callRange: C.callRange ?? 0
    };
  },

  /** こぼれ拘束のあいだ、ほかの子が雫を拾った：とろけの宴で強くなる */
  spillFeast(e, u) {
    if (!u || u === e || !meltBinding(this, e)) return;
    const C = cfg(this);
    const before = u.girlBoost ?? 1;
    u.girlBoost = Math.min(C.feastMax, before * (1 + C.feastPer));
    if (u.girlBoost > before) {
      const ub = this.body(u);
      this.fx({ type: 'callout', x: ub.x, y: this.head(u).y - 60, text: `とろけの宴♡ ×${u.girlBoost.toFixed(2)}`, color: '#ffb36b', size: 15, life: 1.1, rise: 12 });
    }
  },

  /** とろけたまま、彼女で果てた：負けの証「とろけ癖」 */
  climaxStart() {
    const by = this.climaxBinders?.().some((b) => b.unit?.speciesId === ID);
    if (by && meltOf(this) >= 60) this.gainMark('meltBunny', 1, { delay: 1.4 });
  },

  weights(e, actions, dist) {
    const C = cfg(this);
    const m = meltOf(this);
    for (const a of actions) {
      if (a.skillId === 'mltBig') a.weight = m >= C.fastAt && dist <= 1 ? a.weight * 4 : 0;
      if (a.category === 'bind') a.weight *= m >= C.bindAt ? 3 : 1;   // とろけたら、こぼれ拘束
      if (a.skillId === 'mltHeat') a.weight *= m < C.bindAt ? 1.6 : 0.8;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};

/** 画面の揺れ（main.js から）：2026-11-29 の作り直しで、酔いの揺れは無くした */
export function meltSway() {
  return { x: 0, y: 0 };
}
