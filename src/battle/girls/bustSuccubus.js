// File: src/battle/girls/bustSuccubus.js
// おっぱいサキュバス（docs/girls/bustSuccubus.md。ユニーク）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   おっぱい中毒（主人公につく。その冒険のあいだ。0〜100）：胸の技・見せつけ・誘いで上がる。叩く・離れていると下がる
//     30：叩くと、ときどき胸に触れてしまう　80：わからせぱふぱふ　100：叩くと、必ず胸に触れてしまう（おっぱい負け）
//   永続デバフ：彼女で果てると「胸に弱い」+3%（ふつうの +7% に加えて）。胸の技を 5 回受けるごとに +1%（1 階につき 3 回まで）
//     ウェブ「おっぱいの刻印」：専用の永続デバフ「おっぱいに逆らえない」（だれの胸の攻めでも吸われる・胸の子を叩くと胸に触れる）
//   おっぱい中毒は、だれの胸の攻めにも効く（100 で +50%。combatWeakness.bustAddictMul）
//   数値は balance.js の girls.bustSuccubus（data/stage1Girls.js）、台詞は data/dialogue/bustSuccubus.js の sys
import { SUCC_DIALOGUE } from '../../data/dialogue/bustSuccubus.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { weakMul } from '../weakness.js';
import { addMeter, crossed, nearestOf, sayLater, pick } from './common.js';

const ID = 'bustSuccubus';
const K_ADDICT = 'bustSuccubus.addict';
const SYS = SUCC_DIALOGUE.sys;
const WAKARASE = ['succWakarase'];

const cfg = (c) => webCfg(c.p, 'bustSuccubus', c.B) ?? c.B.girls.bustSuccubus;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `succ.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
export const addictOf = (c) => c.meter(K_ADDICT);
export const loseAt = (c) => (flag(c, 'early') ? cfg(c).addict.loseAtEarly : cfg(c).addict.loseAt);

export function addAddict(c, n, e = null) {
  const A = cfg(c).addict;
  if (n > 0 && flag(c, 'fast')) n *= A.fastMul;
  if (n < 0 && flag(c, 'sticky')) n *= 0.5;
  const before = addictOf(c);
  const after = addMeter(c, K_ADDICT, n, { max: A.max, label: 'おっぱい中毒', color: '#ff3355', popupAt: 8 });
  // 育つ焼き付き（チャームポイントのイベント）：中毒の段を越えるたびに、胸のアップが大きく。おっぱい負けで、画面の右下に焼き付く
  const steps = [A.touchAt, A.askAt, A.wakaraseAt, loseAt(c)];
  const st = crossed(before, after, steps);
  const shower = e ?? nearestOf(c, ID, { visible: true })?.unit;
  if (st != null && shower) {
    const i = steps.indexOf(st);
    c.charmGlimpse(shower, 'bust', 'glimpse', { key: ID, gap: c.B.charmGlimpse.succ.gap, scale: 0.8 + 0.15 * i, sec: 1.2 + 0.35 * i });
    if (st === loseAt(c)) c.later(1.4 + 0.35 * i, () => c.emit('charmDock', { slot: 'succ', unit: shower, attr: 'bust' }));
  }
  const t = crossed(before, after, [A.wakaraseAt, loseAt(c)]);
  if (t == null) return after;
  const who = e ?? nearestOf(c, ID, { visible: true })?.unit;
  if (t === loseAt(c)) {
    if (who) sayLater(c, who, 0.3, pick(SYS.lose));
    c.emit('log', 'girlNote', { text: 'おっぱい負け……おっぱいサキュバスを叩こうとすると、必ず胸に触れてしまう（離れれば、中毒は下がる）' });
  } else c.emit('log', 'girlNote', { text: 'おっぱい中毒 80……「わからせぱふぱふ」が来る（叩くか、離れて）' });
  c.emit('se', { id: 'warning', gain: 0.7 });
  return after;
}

/** 胸の技を受けた数：5 回ごとに「胸に弱い」+1%（1 階につき 3 回まで） */
function countBustHit(c) {
  const C = cfg(c);
  const r = c.save.currentRun;
  const key = c.floorKey();
  if (r.succWeakFloor !== key) { r.succWeakFloor = key; r.succWeakN = 0; }
  r.succHits = (r.succHits ?? 0) + 1;
  const every = C.hitWeakEvery;
  if (r.succHits % every || r.succWeakN >= C.hitWeakPerFloor) return;
  r.succWeakN += 1;
  c.gainWeakness('bust', 1, { delay: 0.8 });
}

/** おっぱいの刻印（ウェブ）：専用の永続デバフ「おっぱいに逆らえない」 */
function brand(c, e, delay) {
  if (!flag(c, 'brand')) return;
  c.gainWeakness('bustSlave', cfg(c).brandPct, { delay });
  sayLater(c, e, delay + 0.3, pick(SYS.brand));
}

export const succKit = {
  id: ID,

  drainMul(e, skillId) {
    let m = 1;
    if (WAKARASE.includes(skillId) && flag(this, 'wakaraseUp')) m *= 1.3;
    if (flag(this, 'teach')) m *= 1 + (weakMul(this.p, 'bust') - 1) * 0.5;   // おっぱい教育
    return m;
  },

  bindMul(e, b) {
    let m = b.skillId === 'succSqueeze' && flag(this, 'squeeze') ? 1.3 : 1;
    if (flag(this, 'teach')) m *= 1 + (weakMul(this.p, 'bust') - 1) * 0.5;
    return m;
  },

  skillHit(e, pl) {
    const A = cfg(this).addict;
    const { skillId } = pl;
    countBustHit(this);
    if (WAKARASE.includes(skillId)) {
      this.gainWeakness('bust', cfg(this).wakaraseWeak, { delay: 1.2 });
      brand(this, e, 1.6);
      sayLater(this, e, 1.4, pick(SYS.weak));
      return;
    }
    addAddict(this, A.hit, e);
    if (skillId === 'succPafu' && flag(this, 'cleavage') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  /** 見せつけ（おっぱい自慢）を使った：下乳ちら見せで 1 ターン長く */
  setupCast(e, skillId, ok) {
    if (!ok) return;
    if (skillId === 'succShow') {
      if (flag(this, 'longShow') && e.presenting) e.presenting.until += 1;
      addAddict(this, cfg(this).addict.present, e);
    } else if (skillId === 'succPull' && flag(this, 'pull3')) this.pullHeroToward(e, 1);
  },

  strikeHit(e) {
    addAddict(this, cfg(this).addict.sig, e);
    countBustHit(this);
  },

  choice(e, skillId, answer) {
    if (answer !== 'accept') return;
    addAddict(this, cfg(this).addict.accept, e);
    this.gainWeakness('bust', cfg(this).acceptWeak, { delay: 1.0 });
  },

  /** 叩いたときに、胸に触れてしまう（中毒 30 からときどき、おっぱい負けでは必ず） */
  forceTouch(e) {
    const A = cfg(this).addict;
    const a = addictOf(this);
    const hit = a >= loseAt(this) || (a >= A.touchAt && Math.random() < A.touchChance);
    if (!hit) return null;
    if (Math.random() < 0.5) sayLater(this, e, 0.3, pick(SYS.touch));
    return 'bust';
  },

  damaged(e) {
    addAddict(this, -cfg(this).addict.hitDown, e);
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  /** 彼女で果てた：「胸に弱い」を深く刻む（ふつうの分に加えて） */
  climaxStart(units) {
    const her = (units ?? []).find((u) => u?.speciesId === ID);
    if (!her) return;
    this.gainWeakness('bust', cfg(this).climaxWeak, { delay: 1.6 });
    sayLater(this, her, 1.8, pick(SYS.weak));
    brand(this, her, 2.0);
  },

  turnEnd() {
    const A = cfg(this).addict;
    const near = nearestOf(this, ID);
    const r = this.save.currentRun;
    if (near && r.succSeenFloor !== this.floorKey() && this.exp.map.isVisible?.(near.unit.tx, near.unit.ty)) {
      r.succSeenFloor = this.floorKey();
      if (weakMul(this.p, 'bust') * weakMul(this.p, 'bustSlave') >= 1.14) sayLater(this, near.unit, 0.6, pick(SUCC_DIALOGUE.lines.weakSeen));
    }
    if (!near) { if (addictOf(this) > 0) addAddict(this, -A.awayDown); return; }
    if (this.bound) return;
    const u = near.unit;
    if (u.presenting && u.presenting.until >= this.exp.turnCount && this.exp.map.isVisible?.(u.tx, u.ty)) addAddict(this, A.present, u);   // 見せつけを見た
    else if (near.dist >= A.awayDist) addAddict(this, -A.awayDown);
  },

  /** 上から目線（ウェブのブリッジ）：主人公の正面に回る */
  act(e) {
    if (!flag(this, 'ai') || this.bound) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const hero = this.exp.hero;
    const d = hero.dir ?? { dx: 0, dy: 1 };
    const fx = hero.tx + (d.dx || 0);
    const fy = hero.ty + (d.dy || 0);
    if (e.tx === fx && e.ty === fy) return false;
    if (cheb(e, hero) <= 2 && this.exp.map.isWalkable(fx, fy) && !this.exp.unitAt?.(fx, fy) && Math.max(Math.abs(e.tx - fx), Math.abs(e.ty - fy)) <= 1) {
      e.moveTo?.(fx, fy);
      return true;
    }
    return false;
  },

  weights(e, actions, dist) {
    const a80 = addictOf(this) >= cfg(this).addict.wakaraseAt;
    for (const a of actions) {
      if (WAKARASE.includes(a.skillId)) a.weight = a80 && dist <= 1 ? a.weight * 8 : 0;   // 中毒 80 から
      if (a.skillId === 'succAsk' && addictOf(this) < cfg(this).addict.askAt) a.weight *= 0.4;
      if (a.skillId === 'succShow' && !a80) a.weight *= 1.4;
      if (['succUltFlood', 'succUltQueen'].includes(a.skillId)) a.weight *= 1.6;
    }
  }
};
