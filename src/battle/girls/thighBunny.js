// File: src/battle/girls/thighBunny.js
// むちももバニー（docs/stage2/design.md 3-9）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   やさしく刻む：吸う量は少なめ（×0.85）。太ももの技が当たるたびに刻み +1（むちもも挟みは +2）。
//     5 個で永続デバフ「足に弱い」+1%（1 階で 3 回まで）。彼女で果てると、さらに「足に弱い」+3%
//   刻みが 4 個から「刻みの太ももしぼり」（刻みの数だけ大きな拍。「足に弱い」+2%）
//   離さない（2026-11-22）：隣にいる主人公が離れようとすると、太ももでつかまえる（その場で 1 ターン・刻み +1・少し吸う）。
//     刻みがたまるほど、つかまりやすい。続けてつかまえるほど、抜けやすくなる（ずっとは閉じこめない）
//   数値は balance.js の girls.thighBunny（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の TB_DIALOGUE
import { TB_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { weakMul } from '../weakness.js';
import { addMeter, nearestOf, sayLater, pick } from './common.js';

const ID = 'thighBunny';
const K_MARK = 'thighBunny.mark';
const SYS = TB_DIALOGUE.sys;
const CARVE = ['tbCarve', 'tbUltForget'];

const cfg = (c) => webCfg(c.p, 'thighBunny', c.B) ?? c.B.girls.thighBunny;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `tb.${id}`, c.B);
export const marksOf = (c) => c.meter(K_MARK);
export const need = (c) => (flag(c, 'fast') ? 4 : cfg(c).carve.need);

/** 刻みをためる。need 個で「足に弱い」+1%（1 階で perFloor 回まで） */
export function addMark(c, n, e = null) {
  const C = cfg(c).carve;
  if (n > 0 && flag(c, 'kind') && c.hs.hp <= c.hs.maxHp * 0.5) n += 1;   // やさしさ（ウェブ）
  const after = addMeter(c, K_MARK, n, { max: need(c), label: '刻み', color: '#cc6688', popupAt: 1 });
  if (after < need(c)) return after;
  const run = c.save.currentRun;
  const key = c.floorKey();
  if (run.tbFloor !== key) { run.tbFloor = key; run.tbN = 0; }
  const cap = C.perFloor + (flag(c, 'more') ? 2 : 0);
  c.setMeter(K_MARK, 0);
  if (run.tbN >= cap) return 0;
  run.tbN += 1;
  c.gainWeakness('foot', 1, { delay: 0.8 });
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  if (who) {
    c.charmGlimpse(who, 'foot', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.0, sec: 1.6 });
    sayLater(c, who, 1.0, pick(SYS.carve));
  }
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', delay: 0.6, x: hb.x, y: c.head(c.exp.hero).y - 80, text: '── 刻まれた ──', color: '#cc6688', size: 20, life: 1.6 });
  return 0;
}

const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

/** 離さない：つかまえる確率（刻みの分だけ上がる。続けてつかまえるほど下がる） */
export function holdChance(c, e) {
  if (e.tbSure?.uses > 0) return 1;   // 主人公の力を太ももに溜めた：必ずつかまえる（combatAftermath）
  const H = cfg(c).hold;
  const turn = c.exp.turnCount ?? 0;
  const streak = e.tbHoldTurn === turn - 1 ? (e.tbHoldStreak ?? 0) : 0;
  return Math.min(H.max, H.chance + H.perMark * marksOf(c)) * Math.pow(H.streakMul, streak);
}

export const tbKit = {
  id: ID,

  /** 離れようとした：太ももで、つかまえる */
  heroMoveCheck(dx, dy) {
    if (this.bound || this.solo || this.defeated || this.climax.isClimax()) return null;
    const hero = this.exp.hero;
    const nx = hero.tx + dx;
    const ny = hero.ty + dy;
    const turn = this.exp.turnCount ?? 0;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0 || cheb(e, hero) > 1) continue;
      if (Math.max(Math.abs(nx - e.tx), Math.abs(ny - e.ty)) <= 1) continue;   // 離れない向き
      const p = holdChance(this, e);
      if (e.tbHoldTurn !== turn - 1) e.tbHoldStreak = 0;
      if (Math.random() >= p) {
        if ((e.tbHoldStreak ?? 0) > 0 && Math.random() < 0.6) sayLater(this, e, 0.1, pick(SYS.slip));
        e.tbHoldStreak = 0;
        continue;
      }
      e.tbHoldTurn = turn;
      e.tbHoldStreak = (e.tbHoldStreak ?? 0) + 1;
      const hb = this.body(hero);
      const b = this.body(e);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: 'むちっ……太ももで、つかまえられた（離れられない）', color: '#cc6688', size: 17, wobble: 0.05, life: 1.6 });
      this.fx({ type: 'burst', x: (hb.x + b.x) / 2, y: (hb.y + b.y) / 2 - 10, shapes: ['heart'], colors: ['#cc6688', '#ffd6ec'], count: 10, speed: [40, 120], size: [4, 8], life: 0.7, glow: true });
      this.emit('anim', { unit: hero, tag: 'hit' });
      this.emit('anim', { unit: e, tag: 'attack' });
      this.emit('se', { id: 'footPress', tx: e.tx, ty: e.ty, gain: 0.9 });
      this.charmGlimpse(e, 'foot', 'glimpse', { key: ID, gap: 2, scale: 0.9, sec: 1.1 });
      sayLater(this, e, 0.15, pick(SYS.hold));
      addMark(this, 1, e);
      const sure = e.tbSure?.uses > 0 ? e.tbSure : null;
      if (sure) {
        sure.uses -= 1;
        if (sure.uses <= 0) e.tbSure = null;
        sayLater(this, e, 0.9, 'ほらね、離さないって言ったでしょ？');
      }
      this.gimmickDrain?.(e, cfg(this).hold.mpRate * (sure?.mul ?? 1), 'foot', sure ? '太ももで、つかまえられた（きみの力で）' : '太ももで、つかまえられた');
      this.emit('log', 'girlNote', { text: `むちももバニーの太ももに、つかまえられた（離れようとすると、${Math.round(p * 100)}%）` });
      return 'wait';
    }
    return null;
  },

  drainMul(e, skillId) {
    let m = cfg(this).drainMul;
    if (CARVE.includes(skillId) && flag(this, 'carveUp')) m *= 1.3;
    if (flag(this, 'teach')) m *= 1 + (weakMul(this.p, 'foot') - 1) * 0.5;
    return m;
  },

  bindMul(e, b) {
    return cfg(this).drainMul * (flag(this, 'teach') ? 1 + (weakMul(this.p, 'foot') - 1) * 0.5 : 1);
  },

  /** 刻みの太ももしぼり：刻みの数だけ、大きな拍 */
  strikePlan(e, skillId, plan) {
    if (!CARVE.includes(skillId)) return plan;
    return { ...plan, beats: Math.max(3, marksOf(this) + 2), gapSec: 0.58, pattern: 'steady' };
  },

  skillHit(e, pl) {
    const C = cfg(this).carve;
    const { skillId } = pl;
    if (CARVE.includes(skillId)) {
      this.gainWeakness('foot', flag(this, 'deep') ? 3 : C.carveWeak, { delay: 1.2 });
      this.setMeter(K_MARK, 0);
      return;
    }
    if (skillId === 'tbSqueeze') {
      addMark(this, 2 + (flag(this, 'squeeze') ? 1 : 0), e);
      if (flag(this, 'soft')) this.handleEvents(this.conditions.addStatus('pinned', 1), e, skillId);   // やわらかい太もも（ウェブ）
    }
    else if (skillId === 'tbTouch' || skillId === 'tbShow' || skillId === 'tbSig') addMark(this, 1, e);
    if (skillId === 'tbTouch' && flag(this, 'thick') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  strikeHit(e) {
    addMark(this, 1, e);
  },

  /** 太もも枕：pillowEvery 秒ごとに刻み +1（やさしい手当て：×2） */
  bindSecond(e, b) {
    if (b.skillId !== 'tbPillow') return;
    b.tbSec = (b.tbSec ?? 0) + 1;
    if (b.tbSec % cfg(this).carve.pillowEvery) return;
    addMark(this, flag(this, 'pillow') ? 2 : 1, e);
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addMark(this, 2, e);
  },

  damaged(e) {
    if (flag(this, 'calm') && e.hp > 0) {   // おっとり（ウェブ）：叩いた足に、太ももがふれる
      addMark(this, 1, e);
      if (Math.random() < 0.5) sayLater(this, e, 0.2, pick(['痛くないよ〜', 'はい、太ももでうけとめた〜', 'そんなに叩いたら、足が疲れちゃうよ〜？']));
      return;
    }
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 彼女で果てた：「足に弱い」を深く刻む（ふつうの分に加えて） */
  climaxStart(units) {
    const her = (units ?? []).find((u) => u?.speciesId === ID);
    if (!her) return;
    this.gainWeakness('foot', cfg(this).carve.climaxWeak, { delay: 1.6 });
    sayLater(this, her, 1.8, pick(SYS.carve));
    this.setMeter(K_MARK, flag(this, 'again') ? 2 : 0);
  },

  /** そばにいるね（ウェブのブリッジ）：離れない */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const hero = this.exp.hero;
    if (Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)) <= 1) return false;
    this.exp.stepTowardUnit?.(e, hero);
    return true;
  },

  weights(e, actions, dist) {
    const ready = marksOf(this) >= cfg(this).carve.carveAt;
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (CARVE.includes(a.skillId)) a.weight = ready && dist <= 1 ? a.weight * 8 : 0;
      if (a.skillId === 'tbSqueeze') a.weight *= 1.5;
      if (a.skillId === 'tbUltCenter') a.weight *= 1.6;
    }
  }
};
