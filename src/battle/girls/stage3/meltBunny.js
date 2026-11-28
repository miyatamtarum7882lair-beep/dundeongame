// File: src/battle/girls/stage3/meltBunny.js
// とろけバニー（docs/stage3/design.md 5-6）のしくみ。お尻の熱で、とろんと酔わせる
//   酔い（meltBunny.drunk。0〜max、主人公につく）：お尻の技 +hit、熱いお尻 +heat、とろけ腰 +2、誘いを受けた +max。3 ターンごとに 1 抜ける
//     負けの証「ほろ酔い癖」で、溜まる量 ×1.5
//   酔っているあいだ：画面がゆらゆら揺れ（main.js の meltSway）、歩くと、ときどき向きが 1 つずれる（酔い 1 つごと driftPer）
//   酔いが 5 から、得意技「とろけ座り」。壁際なら、お尻で座る（拘束）を選びやすい
//   負けの証：酔ったまま（酔い 3 以上）彼女で果てると「ほろ酔い癖」（画面が、いつもほんのり揺れる）
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { addMeter, pick } from '../common.js';

const ID = 'meltBunny';
const K = 'meltBunny.drunk';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).drunk;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）

export const drunkOf = (c) => c.meter(K);

export function addDrunk(c, n) {
  const mul = n > 0 ? c.markMul?.('drunk') ?? 1 : 1;
  return addMeter(c, K, n * mul, { max: cfg(c).max, label: '酔い', color: '#ffb36b', popupAt: 1 });
}

// 8 方向（時計回り）。ずれるときは、となりの向きへ
const DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

export const meltBunnyKit = {
  id: ID,

  skillHit(e, pl) {
    const C = cfg(this);
    const add = { mltRub: C.hit, mltHeat: C.heat, mltSway: 2, mltBig: 2, mltUlt: 2, mltAsk: 3 }[pl.skillId];
    if (add) {
      addDrunk(this, add);
      if (Math.random() < 0.4) this.speak(e, pick(SYS.drunk));
    }
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addDrunk(this, cfg(this).max);
  },

  /** 3 ターンごとに、酔いが 1 抜ける */
  turnEnd() {
    if (drunkOf(this) > 0 && (this.exp.turnCount ?? 0) % 3 === 0) addDrunk(this, -1);
  },

  /** 歩こうとした：酔いの分だけ、となりの向きへずれる */
  heroMoveCheck(dx, dy) {
    const n = drunkOf(this);
    if (!(n > 0) || this.bound || !(Math.random() < cfg(this).driftPer * n)) return null;
    const i = DIRS.findIndex(([x, y]) => x === Math.sign(dx) && y === Math.sign(dy));
    if (i < 0) return null;
    const [ndx, ndy] = DIRS[(i + (Math.random() < 0.5 ? 1 : 7)) % 8];
    const hero = this.exp.hero;
    if (!this.exp.map.isWalkable(hero.tx + ndx, hero.ty + ndy) || this.exp.unitAt(hero.tx + ndx, hero.ty + ndy)) return null;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 40, text: 'ふらっ……', color: '#ffb36b', size: 16, life: 0.9, rise: 10 });
    return { dx: ndx, dy: ndy };
  },

  /** 酔ったまま、彼女で果てた：負けの証「ほろ酔い癖」 */
  climaxStart() {
    const by = this.climaxBinders?.().some((b) => b.unit?.speciesId === ID);
    if (by && drunkOf(this) >= 3) this.gainMark('meltBunny', 1, { delay: 1.4 });
  },

  weights(e, actions, dist) {
    const n = drunkOf(this);
    const wall = this.heroAtWall?.();
    for (const a of actions) {
      if (a.skillId === 'mltBig') a.weight = n >= 5 && dist <= 1 ? a.weight * 4 : 0;
      if (a.category === 'bind') a.weight *= wall && n >= 3 ? 3 : 1;
      if (a.skillId === 'mltHeat') a.weight *= n < 5 ? 1.6 : 0.8;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};

/** 画面の揺れ（main.js から毎フレーム）：酔いと、負けの証「ほろ酔い癖」。{ x, y }（ドット） */
export function meltSway(c, time) {
  const n = c.meter?.(K) ?? 0;
  const amp = n * 0.9 + (c.markMul?.('drunk') > 1 ? 1.2 : 0);
  if (!(amp > 0)) return { x: 0, y: 0 };
  return { x: Math.sin(time * 1.3) * amp, y: Math.cos(time * 0.9) * amp * 0.5 };
}
