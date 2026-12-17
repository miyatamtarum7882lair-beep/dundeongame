// File: src/battle/girls/pinkBreathImp.js
// 桃色吐息小悪魔（docs/girls/pinkBreathImp.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   範囲の吐息（床の予告）が弾けたマスに、桃色のもや（地形 mist）が残る（当たっても外れても）。ふーっが当たったマスにも残る
//   もやの上にいる主人公：彼女から吸われる量 ×1.3。3 ターン続けていると見とれる。とろとろ吐息の海は、もやの上にいるときだけ
//   もやは時間で消える。彼女が倒れると消える
//   数値は balance.js の girls.pinkBreathImp（data/stage1Girls.js）、台詞は data/dialogue/pinkBreathImp.js の sys
import { IMP_DIALOGUE } from '../../data/dialogue/pinkBreathImp.js';
import { treeFlag, webCfg } from '../skillTree.js';
import { nearestOf, sayLater, pick } from './common.js';

const ID = 'pinkBreathImp';
const SYS = IMP_DIALOGUE.sys;
const OCEANS = ['impOcean'];

const cfg = (c) => webCfg(c.p, 'pinkBreathImp', c.B) ?? c.B.girls.pinkBreathImp;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `imp.${id}`, c.B);
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

/** 主人公が、もやの上にいるか */
export function heroOnMist(c) {
  const hero = c.exp?.hero;
  return Boolean(hero && c.terrainAt?.(hero.tx, hero.ty, 'mist').length);
}

/**
 * もやのつながり（2026-11-23）：主人公の立っているもやに、つながっているもやのマスの数。
 *   link.at マス以上つながっていると、吸う量 ×(1 + link.per × (数 - at + 1))（最大 link.max）
 */
export function mistLink(c) {
  const hero = c.exp?.hero;
  if (!hero || !heroOnMist(c)) return 0;
  const mist = new Set(c.terrain().filter((t) => t.kind === 'mist').map((t) => `${t.x},${t.y}`));
  const seen = new Set([`${hero.tx},${hero.ty}`]);
  const q = [[hero.tx, hero.ty]];
  while (q.length && seen.size < 30) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (!mist.has(k) || seen.has(k)) continue;
      seen.add(k);
      q.push([x + dx, y + dy]);
    }
  }
  return seen.size;
}
function mistLinkMul(c) {
  const L = cfg(c).mist.link ?? { at: 3, per: 0.05, max: 1.5 };
  const n = mistLink(c);
  return n >= L.at ? Math.min(L.max, 1 + L.per * (n - L.at + 1)) : 1;
}

/** もやを置く（その子の）。歩けるマスだけ。同じマスのもやは置き直す */
export function placeMist(c, e, tiles) {
  const map = c.exp.map;
  const list = c.terrain();
  const turns = flag(c, 'long') ? cfg(c).mist.turnsLong : cfg(c).mist.turns;
  let n = 0;
  for (const t of tiles) {
    if (!map.isWalkable(t.x, t.y)) continue;
    const old = list.findIndex((x) => x.kind === 'mist' && x.x === t.x && x.y === t.y);
    if (old >= 0) list.splice(old, 1);
    list.push({ kind: 'mist', owner: e.id, species: ID, x: t.x, y: t.y, turns, born: c.exp.turnCount, label: '桃色のもや', color: '#ff9ab8', attr: 'mouth', ready: 0 });
    n++;
  }
  return n;
}

const around = (x, y, r = 1) => {
  const out = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) out.push({ x: x + dx, y: y + dy });
  return out;
};

/** もやの上で吸われた：残り香の口づけ（唇に弱い +1%。1 階につき 5 回まで） */
function mistWeak(c) {
  if (!flag(c, 'weak') || !heroOnMist(c)) return;
  const r = c.save.currentRun;
  const key = c.floorKey();
  if (r.impWeakFloor !== key) { r.impWeakFloor = key; r.impWeakN = 0; }
  if (r.impWeakN >= cfg(c).mist.weakPerFloor) return;
  r.impWeakN += 1;
  c.gainWeakness('mouth', cfg(c).mist.weakPct, { quiet: true });
}

export const impKit = {
  id: ID,

  drainMul(e, skillId) {
    const M = cfg(this).mist;
    let m = heroOnMist(this) ? (flag(this, 'thick') ? M.drainMulThick : M.drainMul) : 1;
    m *= mistLinkMul(this);   // もやがつながっていると、濃い
    if (OCEANS.includes(skillId) && flag(this, 'oceanUp')) m *= 1.3;
    if (flag(this, 'flock') && this.exp.units.some((u) => u.kind === 'enemy' && u.speciesId === 'kissDevil' && u.hp > 0)) m *= 1.2;   // 小悪魔の群れ
    return m;
  },

  bindMul(e, b) {
    const M = cfg(this).mist;
    let m = heroOnMist(this) ? (flag(this, 'thick') ? M.drainMulThick : M.drainMul) : 1;
    m *= mistLinkMul(this);
    if (b.skillId === 'impKiss' && flag(this, 'kiss')) m *= 1.3;
    return m;
  },

  skillHit(e, pl) {
    const hero = this.exp.hero;
    mistWeak(this);
    if (pl.skillId === 'impPuff') {
      placeMist(this, e, flag(this, 'wide') ? around(hero.tx, hero.ty) : [{ x: hero.tx, y: hero.ty }]);
      if (flag(this, 'gloss') && Math.random() < 0.25) this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, pl.skillId);
    }
  },

  /** 範囲の吐息が弾けた：そのマスに、もやが残る */
  strikePop(e, k) {
    let tiles = k.tiles ?? [];
    if (flag(this, 'rain2') && k.label === '桃色の霧雨') {
      const seen = new Set();
      tiles = tiles.flatMap((t) => around(t.x, t.y)).filter((t) => { const s = `${t.x},${t.y}`; if (seen.has(s)) return false; seen.add(s); return true; });
    }
    placeMist(this, e, tiles);
  },

  strikeHit() {
    mistWeak(this);
  },

  damaged(e) {
    if (Math.random() < 0.3) this.speak(e, pick(SYS.hit));
  },

  killed(e) {
    this.speak(e, SYS.killed);
  },

  turnEnd() {
    const near = nearestOf(this, ID);
    if (!near) return;
    const r = this.save.currentRun;
    if (!heroOnMist(this) || this.bound) { r.impMistTurns = 0; return; }
    r.impMistTurns = (r.impMistTurns ?? 0) + 1;
    const M = cfg(this).mist;
    if (r.impMistTurns === 1 && this.exp.map.isVisible?.(near.unit.tx, near.unit.ty)) sayLater(this, near.unit, 0.3, SYS.mist);
    if (r.impMistTurns >= M.gazeAfter) {   // もやの上に 3 ターン：見とれる
      r.impMistTurns = 0;
      this.handleEvents(this.conditions.addStatus('gazeLocked', 1), near.unit, null);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: '甘い匂いで、頭がとろける……', color: '#ff9ab8', size: 18 });
      // 吹きかけ（チャームポイントのイベント）：唇のアップが桃色の息を吹きかけ、少しのあいだ視界が桃色になる
      const G = this.B.charmGlimpse.imp;
      if (this.charmGlimpse(near.unit, 'mouth', 'glimpse', { key: ID, gap: G.gap, scale: 1.0, sec: 1.5 })) {
        this.fx({ type: 'wash', delay: 0.5, color: '#ff9ab8', alpha: G.washAlpha, mode: 'full', life: G.washSec, inSec: 0.4 });
        this.fx({ type: 'burst', delay: 0.5, x: hb.x, y: this.head(this.exp.hero).y, shapes: ['bubble', 'heart', 'dot'], colors: ['#ff9ab8', '#ffd6ec', '#ffffff'], count: 26, speed: [40, 140], size: [5, 11], life: 1.6, gravity: -20, glow: true });
        this.emit('se', { id: 'breath', delay: 0.4, gain: 0.9 });
        sayLater(this, near.unit, 0.6, 'ふぅ～～……♡ ほら、ぜんぶ桃色～');
      }
    }
    if (flag(this, 'breathe')) {   // もやの呼吸：いるだけで吸われる
      this.gimmickDrain(near.unit, M.breathRate, 'mouth', '桃色のもや');
      mistWeak(this);
    }
  },

  /** 風上取り（ウェブのブリッジ）：隣には寄らず、間合いを保って撃つ */
  act(e) {
    // ほかの子が拘束している：離れたまま（2〜3 マス）援護する
    if (this.bound && !this.bound.binders.some((b) => b.unit === e)) {
      if (cheb(e, this.exp.hero) <= 1) return Boolean(this.exp.fleeStep?.(e, [this.exp.hero]));
      return false;
    }
    if (!flag(this, 'ai') || this.bound) return false;
    const hero = this.exp.hero;
    if (cheb(e, hero) < cfg(this).ai.keepDist) return Boolean(this.exp.fleeStep?.(e, [hero]));
    return false;
  },

  weights(e, actions, dist) {
    const onMist = heroOnMist(this);
    for (const a of actions) {
      if (OCEANS.includes(a.skillId)) a.weight = onMist ? a.weight * 8 : 0;   // もやの上にいるときだけ
      if (['impRain', 'impRing', 'impSig'].includes(a.skillId) && !onMist) a.weight *= 1.5;   // まず、もやを広げたい
      if (flag(this, 'ai') && dist <= 1 && a.category === 'bind') a.weight *= 0.3;
      if (['impUltStorm', 'impUltWorld'].includes(a.skillId)) a.weight *= 1.6;
      if (this.bound && !this.bound.binders.some((b) => b.unit === e)) {   // 援護：範囲の吐息だけ
        if (['impRain', 'impRing', 'impSig', 'impUltStorm'].includes(a.skillId)) a.weight *= this.B.tactics.impSupport.mul;
        else if (a.category === 'bind') a.weight = 0;
      }
    }
  }
};
