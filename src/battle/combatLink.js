// File: src/battle/combatLink.js
// Combat のメソッド群：連携（docs/skill-web.md 5 章）。数値は balance.js の link
//   ・連携に加われるのは、ウェブで連携の接点が開いた子だけ（その子のウェブで開いたノードが link.openNeed 以上）
//   ・系統の連携：主人公のまわり 8 マスに、同じ系統の子（加われる子）が 2 人以上いると発動。人数が多いほど吸う量が増える。
//     系統の人数がそろう（3 人の三角・4 人の菱形・6 人の環）と「陣形」になり、さらに吸う
//     同じ子が 2 人いても、それぞれ 1 人と数える
//   ・異なる系統の二人（data/lineages.js の WEB_LINKS の pair）の前後挟み撃ちは、行動予告の挟み撃ち（combatIntents.js）にまとめた（2026-12-01）
//   敵を強くするのは攻めだけ（守りは変えない）。ターンの終わりに数え直す（linkTurn）
import { chebyshev } from '../dungeon/gridMath.js';
import { LINEAGES, lineageOf, formationSize } from '../data/lineages.js';
import { linkReadyOf } from './skillTree.js';
import { bondsOf } from './webWorldLayout.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { pickLine } from '../core/util.js';

const keyOf = (s) => s.groups.map((g) => `${g.lineage}:${g.units.length}`).join(',');

export const linkMethods = {
  /** その子は連携に加われるか（ウェブで連携の接点が開いている） */
  linkReady(speciesId) {
    return linkReadyOf(this.p, speciesId, this.B);
  },

  /** 陣形になる人数（系統の人数。まわり 8 マスに入る数まで） */
  linkFormSize(lineage) {
    return LINEAGES[lineage] ? formationSize(lineage) : 99;
  },

  /** いまの連携を数える：{ groups:[{ lineage, units, form, mul }] } */
  linkScan() {
    const hero = this.exp.hero;
    const L = this.B.link;
    const out = { groups: [] };
    if (!hero || this.exp.arena) return out;
    const near = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.cloaked
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) === 1 && this.linkReady(u.speciesId));
    const byLin = new Map();
    for (const u of near) {
      const lin = lineageOf(u.speciesId);
      if (!lin) continue;
      if (!byLin.has(lin)) byLin.set(lin, []);
      byLin.get(lin).push(u);
    }
    for (const [lineage, units] of byLin) {
      if (units.length < 2) continue;
      const form = units.length >= this.linkFormSize(lineage);
      const mul = form ? L.formMul : 1 + L.perMember * (units.length - 1);
      out.groups.push({ lineage, units, form, mul });
    }
    return out;
  },

  /** いまの連携（敵が動いたあとでも合うよう、毎回数える。まわり 8 マスだけなので軽い） */
  linkNow() {
    return this.linkScan();
  },

  /** その子の吸う量の倍率（系統の連携・結び） */
  linkDrainMul(u) {
    if (!u || u.kind !== 'enemy') return 1;
    const s = this.linkNow();
    let m = 1;
    for (const g of s.groups) if (g.units.includes(u)) m *= g.mul;
    return m * this.bondDrainMul(u);
  },

  /**
   * 結び（2026-12-11。全体図で隣り合う 2 人。battle/webWorldLayout.js）：
   *   結びが開いていて（2 人とも連携に加われる）、相方も主人公から range マス以内にいると、吸う量が増える
   *   @returns {Array<{ partner, bond, mul }>} いま効いている結び
   */
  bondsActive(u) {
    const K = this.B.link?.bond;
    const hero = this.exp.hero;
    if (!K || !hero || !u || u.kind !== 'enemy' || u.decoyOf != null || u.cloaked || this.exp.arena) return [];
    if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > K.range || !this.linkReady(u.speciesId)) return [];
    const out = [];
    for (const { partner, bond } of bondsOf(u.speciesId)) {
      if (!this.linkReady(partner)) continue;
      const mate = this.exp.units.find((o) => o !== u && o.kind === 'enemy' && o.hp > 0 && o.speciesId === partner && o.decoyOf == null && !o.cloaked && chebyshev(o.tx, o.ty, hero.tx, hero.ty) <= K.range);
      if (!mate) continue;
      const same = ENEMIES_BY_ID[u.speciesId]?.attr && ENEMIES_BY_ID[u.speciesId]?.attr === ENEMIES_BY_ID[partner]?.attr;
      const binding = this.bound?.binders?.some((b) => b.unit === u) && this.bound.binders.some((b) => b.unit === mate);
      out.push({ partner: mate, bond, mul: (same ? K.sameAttrMul : K.mul) * (binding ? K.bothBindMul : 1) });
    }
    return out;
  },

  bondDrainMul(u) {
    let m = 1;
    for (const b of this.bondsActive(u)) m *= b.mul;
    return m;
  },

  /** 結びが新しく効きはじめたら見せる（ターンの終わり） */
  bondTurn() {
    const seen = (this.bondSeen ??= new Set());
    const now = new Set();
    const hero = this.exp.hero;
    if (!hero) return;
    let k = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy') continue;
      for (const b of this.bondsActive(u)) {
        const key = [u.id, b.partner.id].sort().join('|');
        if (now.has(key)) continue;
        now.add(key);
        if (seen.has(key)) continue;
        const color = this.theme(u)?.main ?? '#ff4fa3';
        this.fx({ type: 'callout', delay: 0.3 + 0.4 * k, x: this.body(hero).x, y: this.head(hero).y - 150 - 24 * k, text: `結び${b.bond.name.startsWith('「') ? b.bond.name : `「${b.bond.name}」`}♡`, color, size: 20, life: 2.0, rise: 12 });
        this.linkGlow([u, b.partner], color, false);
        this.emit('log', 'girlNote', { text: `${u.name}と${b.partner.name}の結び「${b.bond.name.replace(/[「」]/g, '')}」：2 人の吸う量 +${Math.round((b.mul - 1) * 100)}%` });
        if (!k) this.emit('se', { id: 'skillEvolve', gain: 0.6 });
        k++;
      }
    }
    this.bondSeen = now;
  },

  /** ターンの終わり：数え直す。新しく組んだ・陣形になったら見せる */
  linkTurn() {
    this.bondTurn();
    const before = this.linkCache ?? { groups: [] };
    const s = this.linkScan();
    this.linkCache = s;
    if (keyOf(s) === keyOf(before)) return s;
    const hero = this.exp.hero;
    const hb = hero ? this.body(hero) : null;
    const hy = hero ? this.head(hero).y : 0;
    let k = 0;
    for (const g of s.groups) {
      const old = before.groups.find((x) => x.lineage === g.lineage);
      if (old && old.units.length >= g.units.length) continue;
      const L = LINEAGES[g.lineage];
      const text = g.form ? `${L.name}の陣形♡（${g.units.length} 人）` : `${L.name}の連携♡（${g.units.length} 人）`;
      this.emit('log', g.form ? 'linkForm' : 'linkStart', { name: L.name, n: g.units.length, pct: Math.round((g.mul - 1) * 100) });
      if (hb) this.fx({ type: 'callout', delay: 0.2 + 0.4 * k, x: hb.x, y: hy - 110 - 26 * k, text, color: L.color, size: g.form ? 26 : 22, life: 2.0, rise: 12, wobble: 0.06 });
      this.linkGlow(g.units, L.color, g.form);
      this.emit('se', { id: g.form ? 'awakenUnlock' : 'skillEvolve', gain: 0.7 });
      if (g.units[0]) this.later(0.6, () => { if (this.exp.units.includes(g.units[0])) { const ls = g.form ? ['みんなで、かこんじゃった♡', 'ほら、輪の中。……どっちを向いても、わたしたち', 'みんなで並んだら、逃げ道なんてないね♡'] : ['ねえ、いっしょにしよ？♡', 'みんなでやると、もっと吸えるの♡', 'ひとりより、みんなのほうが気持ちいいでしょ？']; this.speak(g.units[0], pickLine(ls)); } });
      k++;
    }
    return s;
  },

  /** 連携した子たちを光らせて、主人公と結ぶ */
  linkGlow(units, color, strong) {
    const hero = this.exp.hero;
    if (!hero) return;
    const hb = this.body(hero);
    for (const u of units) {
      const b = this.body(u);
      this.fx({ type: 'ring', x: b.x, y: b.y + 24, r: strong ? 62 : 50, squash: 0.45, color, width: 5, alpha: 0.85, life: 0.9 });
      this.fx({ type: 'flow', from: { x: b.x, y: b.y - 10 }, to: { x: hb.x, y: hb.y - 10 }, shapes: ['heart', 'heartLine'], colors: [color, '#ff4fa3', '#ffd6ec'], count: strong ? 8 : 5, size: [4, 8], life: 0.6, glow: true });
    }
  }
};
