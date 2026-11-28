// File: src/battle/girls/stage3/kissBunny.js
// 投げキッスのバニー（docs/stage3/design.md 5-2）のしくみ。
//   リアルタイムの投げキッス：見えていれば、ターンに関係なく throw.everySec 秒ごとに、唇（ハート）を投げる。
//     投げる 0.4 秒前に、唇がきらっと光る（予告）。ハートは目に見える速さ（speedTiles マス/秒）で、投げた瞬間の主人公のマスへ飛ぶ。
//     着いたときに主人公がそのマスにいれば当たり（我慢が削れ、唇の跡 +1）。外れたキスは床に 3 ターン残り、踏むと跡 +1
//   唇の跡（kissBunny.lips。0〜5）：多いほど、彼女の口の技が深い。5 で得意技「舌を絡める深いキス」
//   負けの証：唇の跡が満ちたまま、彼女で果てると「唇の跡」（画面のふちの唇。data/defeatMarks.js）
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg, treeFlag } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { addMeter, pick } from '../common.js';

const ID = 'kissBunny';
const K_LIPS = 'kissBunny.lips';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B);   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）
const AIM_SEC = 0.4;

export const lipsOf = (c) => c.meter(K_LIPS);

function addLips(c, n) {
  return addMeter(c, K_LIPS, n, { max: cfg(c).marksMax, label: '唇の跡', color: '#ff4f7a', popupAt: 1 });
}

/**
 * リアルタイムの投げキッスの強さの段（0〜3。スキルウェブ：ぷるぷる唇 kb.markFx・キスマークのしるし kb.markFx2・唇の極み kb.markFx3）。
 *   段が上がるほど、当たったときのハートが大きく多く、画面にキスマークが残る（1 段 1 つ・2 段 2 つ・3 段 3 つ）
 */
export function throwFxTier(c) {
  return ['kb.markFx', 'kb.markFx2', 'kb.markFx3'].filter((id) => treeFlag(c.p, ID, id, c.B)).length;
}

/** 唇が主人公に当たった（飛んできたキス・床に残ったキスを踏んだ）。2026-11-28：投げキッスでは果てない（我慢が尽きても、それ以上は削れない） */
function kissLanded(c, e, { floor = false } = {}) {
  const C = cfg(c).throw;
  const n = addLips(c, 1);
  if (e && c.exp.units.includes(e) && !floor) c.gimmickDrain(e, C.mpRate * (1 + 0.1 * n), 'mouth', '投げキッス', { noFinish: true });
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const tier = throwFxTier(c);
  c.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: ['#ff4f7a', '#ffd6ec', ...(tier >= 2 ? ['#ffffff'] : [])], count: 10 + 8 * tier, speed: [40, 120 + 30 * tier], size: [5, 9 + 3 * tier], life: 0.6 + 0.15 * tier, glow: true });
  if (tier >= 1) c.fx({ type: 'ring', x: hb.x, y: c.head(hero).y + 4, r: 26 + 10 * tier, color: '#ff4f7a', width: 3, alpha: 0.8, life: 0.6 });
  if (tier >= 2) c.fx({ type: 'wash', color: '#ff4f7a', alpha: 0.1 + 0.05 * tier, mode: 'edge', life: 0.7, inSec: 0.05 });
  c.fx({ type: 'callout', x: hb.x + 30, y: c.head(hero).y - 30, text: floor ? 'ちゅっ……（床のキスを踏んだ）' : 'ちゅっ♡', color: '#ff4f7a', size: 18 + 3 * tier, life: 1.0, rise: 12 });
  if (tier >= 1) c.emit('screenKissMark', { n: tier });   // 画面にキスマーク（段の数だけ）
  c.emit('se', tier >= 1 ? { id: 'kissLayer', params: { double: tier >= 2 } } : { id: 'kissAir', gain: 0.8 });
}

export const kissBunnyKit = {
  id: ID,

  /** リアルタイム：投げキッス（予告 → 飛ぶ → 当たり／外れて床に残る） */
  realtime(dt) {
    const C = cfg(this).throw;
    const hero = this.exp.hero;
    const kisses = (this.exp.kbKisses ??= []);
    // 飛んでいるキス
    for (const k of [...kisses]) {
      k.t += dt;
      if (k.t < k.dur) continue;
      kisses.splice(kisses.indexOf(k), 1);
      const owner = this.exp.units.find((u) => u.id === k.owner);
      if (hero && hero.tx === k.tx && hero.ty === k.ty && !this.bound && !this.defeated) kissLanded(this, owner);
      else if (this.exp.map.isWalkable(k.tx, k.ty)) {
        (this.exp.kbLips ??= []).push({ x: k.tx, y: k.ty, until: (this.exp.turnCount ?? 0) + 3 });
        if (owner && Math.random() < 0.3) this.speak(owner, pick(SYS.miss));
      }
    }
    if (!hero || this.bound || this.solo || this.defeated || this.choice || this.climax.isClimax() || this.climax.isAfterglow?.()) return;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      if (!this.exp.map.isVisible(e.tx, e.ty) || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > C.range) { e.kbTimer = 0; e.kbAim = null; continue; }
      if (e.kbAim != null) {
        e.kbAim -= dt;
        if (e.kbAim > 0) continue;
        e.kbAim = null;
        const dist = Math.max(1, Math.hypot(hero.tx - e.tx, hero.ty - e.ty));
        kisses.push({ owner: e.id, fx: e.tx, fy: e.ty, tx: hero.tx, ty: hero.ty, t: 0, dur: dist / C.speedTiles });
        this.emit('anim', { unit: e, tag: 'attack_down' });
        if (Math.random() < 0.4) this.speak(e, pick(SYS.throw));
        continue;
      }
      e.kbTimer = (e.kbTimer ?? 0) + dt;
      if (e.kbTimer < C.everySec) continue;
      e.kbTimer = 0;
      e.kbAim = AIM_SEC;   // 予告：唇がきらっと光る
      const b = this.body(e);
      this.fx({ type: 'burst', x: b.x, y: this.head(e).y + 8, shapes: ['heart'], colors: ['#ff4f7a', '#ffffff'], count: 6, speed: [20, 50], size: [4, 7], life: AIM_SEC, glow: true });
      this.fx({ type: 'ring', x: b.x, y: this.head(e).y + 8, r: 14, color: '#ff4f7a', width: 3, alpha: 0.9, life: AIM_SEC });
    }
  },

  /** 主人公が、床に残ったキスを踏んだ */
  heroStep(x, y) {
    const list = this.exp.kbLips ?? [];
    const i = list.findIndex((l) => l.x === x && l.y === y);
    if (i < 0) return;
    list.splice(i, 1);
    kissLanded(this, null, { floor: true });
  },

  /** ターンの終わり：床のキスは 3 ターンで消える */
  turnEnd() {
    const turn = this.exp.turnCount ?? 0;
    if (this.exp.kbLips) this.exp.kbLips = this.exp.kbLips.filter((l) => l.until > turn);
  },

  /** 唇の跡が多いほど、彼女の口の技が深い（1 つごと +10%）。舌なめずりは、さらに跡の数だけ */
  drainMul(e, skillId) {
    const n = lipsOf(this);
    let m = 1 + 0.1 * n;
    if (skillId === 'kbLick') m *= 1 + 0.15 * n;
    return m;
  },

  skillHit(e, pl) {
    if (['kbPeck', 'kbRain', 'kbWink'].includes(pl.skillId)) addLips(this, pl.skillId === 'kbRain' ? 2 : 1);
    if (pl.skillId === 'kbAsk') addLips(this, 2);   // 「目、閉じて？」が当たった
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addLips(this, cfg(this).marksMax);   // 目を閉じた：跡が一気に満ちる
  },

  /** 跡が満ちたまま、彼女で果てた：負けの証 */
  climaxStart() {
    const by = this.climaxBinders?.().some((b) => b.unit?.speciesId === ID);
    if (by && lipsOf(this) >= cfg(this).marksMax) this.gainMark('kissBunny', 1, { delay: 1.4 });
  },

  /** 得意技は、跡が満ちてから */
  weights(e, actions, dist) {
    const full = lipsOf(this) >= cfg(this).marksMax;
    for (const a of actions) {
      if (a.skillId === 'kbBig') a.weight = full && dist <= 1 ? a.weight * 6 : 0;
      if (a.skillId === 'kbLick') a.weight *= lipsOf(this) >= 2 ? 1.8 : 0.4;
      if (a.skillId === 'kbRain') a.weight *= dist >= 2 ? 1.8 : 0.6;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
