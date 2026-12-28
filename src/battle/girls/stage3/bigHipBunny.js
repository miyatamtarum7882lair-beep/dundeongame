// File: src/battle/girls/stage3/bigHipBunny.js
// 大きなお尻のバニー（docs/stage3/design.md 5-7）のしくみ。大きなお尻で、押して、座る
//   お尻で押す（bhPush）：主人公を 1 マス押し出す（ウェブ「押し出し」で 2 マス）。押された先が壁なら、そのまま座られて拘束
//   拘束（壁際のお尻座り）は、主人公が壁際のときだけ
//   夢中（bigHipBunny.craze。0〜100、主人公につく）：揺れるお尻にカーソルを合わせているあいだ（リアルタイム）・お尻の技で溜まる。
//     負けの証「お尻の記憶」で ×1.5。100 で、次のお尻の技が避けられない大きな一撃（フラッシュバック・吸う量 ×2）。撃ったら 0 に
//   負けの証：座られて（拘束で）果てると「お尻の記憶」（ミニマップに、彼女の印が見えたまま）
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { treeFlag } from '../../skillTree.js';
import { addMeter, pick } from '../common.js';

const ID = 'bigHipBunny';
const K = 'bigHipBunny.craze';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).craze;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）
const HIP = ['bhPush', 'bhDrop', 'bhBig', 'bhWiggle', 'bhUlt', 'bhCenter'];

export const crazeOf = (c) => c.meter(K);

export function addCraze(c, n) {
  return addMeter(c, K, n * (c.markMul?.('hipCraze') ?? 1), { max: cfg(c).max, label: '夢中', color: '#ff8fc0', popupAt: 5 });
}

/** 主人公の後ろ（押し出す向き）が、壁か */
function wallBehind(c, e) {
  const hero = c.exp.hero;
  const dx = Math.sign(hero.tx - e.tx);
  const dy = Math.sign(hero.ty - e.ty);
  return (dx || dy) && !c.exp.map.isWalkable(hero.tx + dx, hero.ty + dy);
}

export const bigHipBunnyKit = {
  id: ID,

  skillHit(e, pl) {
    const { skillId } = pl;
    if (HIP.includes(skillId)) addCraze(this, skillId === 'bhWiggle' ? 15 : cfg(this).hit);
    if (skillId === 'bhPush' && !this.bound) {
      if (wallBehind(this, e)) {
        this.speak(e, pick(SYS.wall));
        this.startBound(e, 'bhBind', true, { answer: 'charge', drainMul: 1.2 });   // 壁とお尻にはさまれて、座られる
      } else {
        this.knockHero(e, treeFlag(this.p, ID, 'bh.r1', this.B) ? 2 : 1);
        if (Math.random() < 0.4) this.speak(e, pick(SYS.push));
      }
    }
    if (skillId === 'bhShake') addCraze(this, 20);
    if (skillId === 'bhAsk') addCraze(this, 25);   // 「さわって、いいよ？」が当たった
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addCraze(this, 50);
  },

  /** リアルタイム：揺れるお尻にカーソルを合わせていると、夢中が溜まる（app/loop.js の combat.pointerTile） */
  realtime(dt) {
    const p = this.pointerTile;
    if (!p || this.bound || this.solo || this.defeated || this.climax.isClimax()) return;
    const e = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && u.tx === p.tx && u.ty === p.ty);
    if (!e || !this.exp.map.isVisible(e.tx, e.ty)) return;
    this.bhGazeCarry = (this.bhGazeCarry ?? 0) + cfg(this).perSec * dt;
    if (this.bhGazeCarry >= 1) {
      const n = Math.floor(this.bhGazeCarry);
      this.bhGazeCarry -= n;
      const before = crazeOf(this);
      addCraze(this, n);
      if (Math.floor(before / 20) !== Math.floor(crazeOf(this) / 20)) {
        const b = this.body(e);
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 30, text: 'ゆら……ゆら……♡', color: '#ff8fc0', size: 15, life: 1.0, rise: 10 });
      }
    }
  },

  /** 夢中 100：次のお尻の技は、避けられない大きな一撃（吸う量 ×2・フラッシュバック）。撃ったら 0 に */
  drainMul(e, skillId) {
    if (!HIP.includes(skillId) || crazeOf(this) < cfg(this).max) return 1;
    this.setMeter(K, 0);
    this.requestFlashback?.('strong', e, 'hip', `bhCraze:${this.exp.turnCount ?? 0}`);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', se: ['faintNo', 0.9], x: hb.x, y: this.head(this.exp.hero).y - 120, text: '夢中のお尻が、避けられない……', color: '#ff8fc0', size: 24, wobble: 0.08, life: 1.8 });
    return 2;
  },

  /** 夢中 100 の一撃は、避けられない */
  skillGate(e, skillId, flags) {
    if (HIP.includes(skillId) && crazeOf(this) >= cfg(this).max) flags.noEvade = true;
    return undefined;
  },

  /** 座られて果てた：負けの証「お尻の記憶」 */
  climaxStart() {
    if (this.bound?.binders?.some((b) => b.unit?.speciesId === ID)) this.gainMark('bigHipBunny', 1, { delay: 1.4 });
  },

  weights(e, actions, dist) {
    const wall = this.heroAtWall?.();
    const full = crazeOf(this) >= cfg(this).max;
    for (const a of actions) {
      if (a.category === 'bind') a.weight = wall || treeFlag(this.p, ID, 'bh.r2', this.B) ? a.weight * 2 : a.skillId === 'bhSpillBind' ? a.weight : 0;   // 壁際でだけ座る（お尻で押し出す、こぼれ拘束は、どこでも）
      if (a.skillId === 'bhPush') a.weight *= dist <= 1 ? 2 : 0.5;
      if (a.skillId === 'bhBig') a.weight = full && dist <= 1 ? a.weight * 6 : 0.2 * a.weight;
      if (a.skillId === 'bhShake') a.weight *= dist >= 2 ? 1.8 : 0.6;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
