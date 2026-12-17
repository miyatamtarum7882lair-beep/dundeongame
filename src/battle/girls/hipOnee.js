// File: src/battle/girls/hipOnee.js
// お尻お姉さん（docs/stage2/design.md 3-6。ユニーク）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   構え（2 ターン。頭の上に印）：構えている彼女を叩くと、ダメージは入らず、お尻カウンター（お尻で押しつぶして吸う）
//   容赦がない：同じ冒険で返されるたびに、カウンターが ×1.3 ずつ強くなる（3 倍まで）。3 回たまると「お仕置き尻圧」
//   返されて果てる：カウンター・お仕置きのすぐあとに果てた（climaxKind.js の girlTag）
//   おしりでふういん♡（2026-11-23）：大きなお尻で覆いかぶさって、主人公のスキルを封印する（combat.sealHero）。
//     ウェブ「封印の道」：長い封印・道具も封印・冷たい笑み（断ると封印）・鍵をかけたお尻（封印のあいだ吸う量 ↑）
//   数値は balance.js の girls.hipOnee（data/stage2Girls.js）、台詞は data/dialogue/stage2.js の HO_DIALOGUE
import { HO_DIALOGUE } from '../../data/dialogue/stage2.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { STAGE2_BIND_WEIGHT } from '../../data/stage2Girls.js';
import { sayLater, pick } from './common.js';

const ID = 'hipOnee';
const SYS = HO_DIALOGUE.sys;
const PUNISH = ['hoPunish', 'hoUltCrush'];

const cfg = (c) => webCfg(c.p, 'hipOnee', c.B) ?? c.B.girls.hipOnee;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `ho.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));
const turn = (c) => c.exp.turnCount ?? 0;
/** 返した回数（ふつうは階ごとに 0 に戻る。覚えておきなさい：半分残る） */
export function counters(c) {
  const run = c.save.currentRun;
  const key = c.floorKey?.() ?? null;
  if (run.hoFloor !== key) {
    run.hoFloor = key;
    run.hoCounters = flag(c, 'remember') ? Math.floor((run.hoCounters ?? 0) / 2) : 0;
  }
  return run.hoCounters ?? 0;
}
export const punishAt = (c) => (flag(c, 'early') ? 2 : cfg(c).stance.punishAt);
export const inStance = (c, e) => (e.hoStance ?? -1) >= turn(c);

function tag(c) {
  c.save.currentRun.girlClimaxTag = { kind: 'countered', turn: turn(c), by: ID };
}

/**
 * 構えの印（2026-11-22：分かりやすく）。構えているあいだずっと、足元の紫の輪と、頭の上の札（残りのターン・返された回数）。
 *   主人公が隣にいると、札が赤く脈打って「いま叩くと、返される！」
 */
export function updateStanceMark(c, e) {
  if (!inStance(c, e)) { e.stanceMark = null; return; }
  e.stanceMark = {
    color: '#7755ff', title: '構え', sub: '叩くと、お尻で返される',
    left: Math.max(1, e.hoStance - turn(c) + 1), count: Math.min(punishAt(c), counters(c)), max: punishAt(c),
    warn: cheb(e, c.exp.hero) <= 1
  };
}

/** 構えに入る（turns ターンちょうど。2026-11-23：前は 1 ターン長かった） */
export function enterStance(c, e) {
  e.hoStance = turn(c) + (flag(c, 'long') ? cfg(c).stance.turnsLong : cfg(c).stance.turns) - 1;
  e.hoWarned = false;
  updateStanceMark(c, e);
  const hb = c.body(c.exp.hero);
  const b = c.body(e);
  c.fx({ type: 'callout', delay: 0.3, x: hb.x, y: c.head(c.exp.hero).y - 70, text: `構えた！ ${e.stanceMark.left} ターンのあいだ、叩くとお尻で返される`, color: '#7755ff', size: 18, life: 2.2 });
  c.fx({ type: 'ring', delay: 0.2, x: b.x, y: b.y + 10, r: 70, squash: 0.45, color: '#7755ff', width: 6, alpha: 0.9, life: 0.8 });
  c.emit('se', { id: 'tick', tx: e.tx, ty: e.ty, gain: 0.7 });
  c.emit('log', 'girlNote', { text: `お尻お姉さんが構えた（${e.stanceMark.left} ターン）。構えているあいだに叩くと、ダメージは入らず、お尻で返される。構えが解けるのを待つか、離れて` });
}

/**
 * おしりでふういん♡：主人公のスキル（ウェブで、アイテムも）を封印する。演出は、画面いっぱいのお尻が覆いかぶさって、
 *   まわりがお尻の影に沈み、ハートの輪が主人公へ締まっていく（逃げ場がない）
 */
export function sealByHip(c, e) {
  const S = cfg(c).seal;
  const turns = S.turns + (flag(c, 'sealLong') ? S.turnsUp : 0);
  const items = flag(c, 'sealItems');
  c.sealHero?.({ turns, items, by: e, label: 'お尻の封印', color: '#7755ff' });
  e.hoSealReady = turn(c) + S.cooldown;
  e.hoSealFloor = c.floorKey?.() ?? null;
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const hy = c.head(hero).y;
  // 画面いっぱいのお尻（チャームポイントの絵を、いちばん大きく、長く）
  c.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.75, sec: 2.4 });
  c.fx({ type: 'wash', color: '#2a0f4a', alpha: 0.55, mode: 'full', life: 1.6, inSec: 0.25 });          // お尻の影に沈む
  c.fx({ type: 'wash', color: '#7755ff', alpha: 0.35, mode: 'edge', life: 2.2, inSec: 0.1 });
  c.fx({ type: 'shake', power: 1.6, delay: 0.35 });
  // 逃げ場がない：ハートの輪が、外から主人公へ締まっていく
  c.fx({ type: 'swirl', delay: 0.2, x: hb.x, y: hb.y - 10, shapes: ['heart', 'heartLine'], colors: ['#7755ff', '#ff6fb5', '#ffffff'], count: 36, r0: 260, r1: 26, turns: 1.2, life: 1.2, size: [6, 11], glow: true });
  c.fx({ type: 'ring', delay: 0.9, x: hb.x, y: hb.y + 16, r: 56, squash: 0.45, color: '#7755ff', width: 7, alpha: 0.95, life: 1.2 });
  c.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 120, text: 'おしりでふういん♡', color: '#d9c2ff', size: 34, wobble: 0.1, life: 2.4 });
  c.fx({ type: 'callout', delay: 1.0, x: hb.x, y: hy - 84, text: `${items ? 'スキルも、アイテムも' : 'スキルが'}封印された……（${turns} ターン）`, color: '#ffd6ec', size: 18, life: 2.4 });
  c.emit('se', { id: 'hipStroke', delay: 0.3, gain: 1.1 });
  c.emit('se', { id: 'hipBounce', delay: 0.55, gain: 1.0 });
  c.emit('se', { id: 'debuffDeepen', delay: 0.9, gain: 0.9 });
  sayLater(c, e, 1.2, pick(['ほら、もう何もできない。……お尻の下で、いい子にしていなさい', 'その手、しまっておきましょうね？ ……私が、いいと言うまで', 'ふふ、逃げ場はないわ。前も後ろも、お尻だもの', 'スキルも封じたわ。……あとは、お尻を眺めているだけね', 'しばらく、おとなしくしていなさい。坊やには、それがお似合い']));
  c.emit('log', 'girlNote', { text: `お尻お姉さんの、おしりでふういん♡……${items ? 'スキルとアイテム' : 'スキル'}が ${turns} ターン封印された` });
}

export const hoKit = {
  id: ID,

  drainMul(e, skillId) {
    const S = cfg(this).stance;
    const key = flag(this, 'sealKey') && this.heroSealed?.() ? cfg(this).seal.keyMul : 1;   // 鍵をかけたお尻（ウェブ）
    let m = key;
    if (skillId === 'hoCounter') {
      m *= Math.min(S.maxMul, Math.pow(flag(this, 'grow') ? S.growUp : S.grow, Math.max(0, counters(this) - 1)));
      tag(this);
    }
    if (PUNISH.includes(skillId)) {
      if (flag(this, 'punishUp')) m *= 1.3;
      tag(this);
    }
    return m;
  },

  bindMul(e, b) {
    const key = flag(this, 'sealKey') && this.heroSealed?.() ? cfg(this).seal.keyMul : 1;   // 鍵をかけたお尻（ウェブ）
    return (b.skillId === 'hoSit' && flag(this, 'sit') ? 1.3 : 1) * key;
  },

  /** 構えている彼女を叩いた：受け止めて（ダメージなし）、お尻カウンター */
  defendSelf(e) {
    if (!inStance(this, e) || this.bound || this.climax.isClimax()) return null;
    const run = this.save.currentRun;
    run.hoCounters = counters(this) + 1;
    e.hoStance = -1;   // 構えは解ける
    e.stanceMark = null;
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.15, x: b.x, y: this.head(e).y - 40, text: 'お尻で、受け止められた', color: '#7755ff', size: 18, life: 1.3 });
    this.fx({ type: 'ring', delay: 0.15, x: b.x, y: b.y + 10, r: 60, squash: 0.5, color: '#7755ff', width: 6, alpha: 0.85, life: 0.6 });
    this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.15, sec: 1.4 });
    sayLater(this, e, 0.2, pick(SYS.counter));
    if (flag(this, 'mark')) this.gainWeakness('hip', 1, { delay: 1.2 });
    this.later(cfg(this).stance.counterDelay, () => {
      if (!this.exp.units.includes(e) || e.hp <= 0 || this.bound || this.climax.isClimax() || this.defeated) return;
      if (cheb(e, this.exp.hero) > 1) return;
      this.useSkill(e, 'hoCounter', {});
    });
    this.emit('log', 'girlNote', { text: `お尻お姉さんの構えに、手を出した……お尻カウンター（${counters(this)} 回目。返されるほど強くなる）` });
    return { dodge: true };
  },

  setupCast() {},

  skillHit(e, pl) {
    const { skillId } = pl;
    if (skillId === 'hoSeal') {
      sealByHip(this, e);
    } else if (skillId === 'hoStance') {
      enterStance(this, e);
      sayLater(this, e, 0.2, pick(SYS.stance));
    } else if (skillId === 'hoCounter') {
      this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 0, force: true, scale: 1.25, sec: 1.4 });
      if (flag(this, 'heavy')) this.handleEvents(this.conditions.addStatus('pinned', 1), e, skillId);   // 重いお尻（ウェブ）
    } else if (PUNISH.includes(skillId)) {
      this.save.currentRun.hoCounters = 0;
    }
    if ((skillId === 'hoShow' || skillId === 'hoTease') && flag(this, 'lure')) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
    if (skillId === 'hoBump' && flag(this, 'round') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, skillId);
  },

  /** 冷たい笑み（ウェブ）：誘いを断ると、構えに入る */
  choice(e, skillId, answer) {
    if (answer !== 'resist' || !flag(this, 'cold') || this.heroSealed?.()) return;
    sealByHip(this, e);   // 2026-11-23：断ると、おしりでふういん♡（前は構え）
    sayLater(this, e, 0.2, 'そう。……じゃあ、その手はしまっておきましょう');
  },

  /** 誘い受け・大人の余裕（ウェブ）：構えている彼女を見ていると */
  turnEnd() {
    // 構えの印：残りのターン・隣かどうか。解けたら「いまなら叩ける」
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      const had = Boolean(e.stanceMark);
      updateStanceMark(this, e);
      if (had && !e.stanceMark && this.exp.map.isVisible?.(e.tx, e.ty)) {
        const b = this.body(e);
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: '構えが解けた（いまなら、叩ける）', color: '#ffd36b', size: 17, life: 1.6 });
        this.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.5 });
      }
      if (e.stanceMark?.warn && !e.hoWarned) {
        e.hoWarned = true;
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: 'いま叩くと、お尻で返される！（待つか、離れて）', color: '#ff3d6e', size: 18, wobble: 0.05, life: 1.8 });
      }
    }
    if (this.bound || this.climax.isClimax()) return;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0 || !inStance(this, e)) continue;
      if (!this.exp.map.isVisible?.(e.tx, e.ty)) continue;
      if (flag(this, 'poise') && !this.conditions.has('gazeLocked') && Math.random() < 0.4) {
        this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, null);
        this.charmGlimpse(e, 'hip', 'glimpse', { key: ID, gap: 2, scale: 0.8, sec: 1.0 });
      }
      if (flag(this, 'lure') && this.conditions.has('gazeLocked') && cheb(e, this.exp.hero) <= 1 && Math.random() < 0.5) {
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: 'つい、手が伸びた……', color: '#7755ff', size: 17, life: 1.4 });
        hoKit.defendSelf.call(this, e);
        return;
      }
    }
  },

  damaged(e) {
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
    const run = this.save.currentRun;
    run.hoCounters = flag(this, 'remember') ? Math.floor(counters(this) / 2) : 0;   // 覚えておきなさい（ウェブ）
  },

  /** 待ちの構え（ウェブのブリッジ）：近いと構えて待つ */
  act(e) {
    if (!flag(this, 'ai') || this.bound || inStance(this, e)) return false;
    if (e.planned && e.intent && e.intent.kind !== 'move') return false;   // 2026-11-30：予告を守る（技・様子見などを予告した番は、立ち回りで動かない）
    const d = cheb(e, this.exp.hero);
    if (d <= 2 && (e.hoReady ?? -99) <= turn(this)) {
      e.hoReady = turn(this) + cfg(this).stance.cooldown;
      this.useSkill(e, 'hoStance', {});
      return true;
    }
    // 離れると、お尻を見せつけて誘う
    if (d >= 3 && d <= 4 && (e.hoShowReady ?? -99) <= turn(this)) {
      e.hoShowReady = turn(this) + cfg(this).stance.cooldown;
      this.useSkill(e, 'hoShow', {});
      return true;
    }
    return false;
  },

  weights(e, actions, dist) {
    const ready = counters(this) >= punishAt(this);
    const stance = inStance(this, e);
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= STAGE2_BIND_WEIGHT;   // ステージ 2：拘束を選びやすい
      if (PUNISH.includes(a.skillId)) a.weight = ready && dist <= 1 ? a.weight * 8 : 0;
      if (a.skillId === 'hoCounter') a.weight = 0;   // 返すときだけ（defendSelf）
      if (a.skillId === 'hoStance') a.weight = stance ? 0 : a.weight * (dist <= 2 ? 2 : 0.6);
      if (stance && a.skillId !== 'hoShow' && a.skillId !== 'hoTease') a.weight *= 0.2;   // 構えているあいだは、待つ
      if (['hoUltCrush', 'hoUltCenter'].includes(a.skillId)) a.weight *= 1.6;
      // おしりでふういん♡：封印していないとき・使い直せるときだけ。スキル（道具）を持っているほど狙う
      //   2026-11-23：スキルを持っていないときも使う（前は使わなかったので、ほとんど出なかった）。その階で、まだ使っていなければ、さらに狙う
      if (a.skillId === 'hoSeal') {
        const S = cfg(this).seal;
        const has = (this.skillSlotIds?.().length ?? 0) > 0 || (flag(this, 'sealItems') && Object.values(this.p.consumables ?? {}).some((n) => n > 0));
        const fresh = e.hoSealFloor !== (this.floorKey?.() ?? null);
        a.weight = !this.heroSealed?.() && (e.hoSealReady ?? -99) <= turn(this) ? a.weight * S.weightMul * (has ? 1 : S.noSkillMul) * (fresh ? S.freshMul : 1) : 0;
      }
    }
  }
};
