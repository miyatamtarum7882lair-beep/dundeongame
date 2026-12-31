// File: src/battle/combatDomainSense.js
// Combat のメソッド群：蜜室の効き目を、はっきり効かせて、はっきり見せる（2026-12-31。docs/girl-domains.md「効き目が分かるように」。数値は B.girlDomain）
//   利用者：「視覚的にはすごいのに、性能が分かりづらい。ただし、変なルールは付けない」
//   ・どの蜜室でも、決まりは 1 つだけ：中にいるあいだ、吸われる経験値が ×2（だれに吸われても同じ。掛けるのは climax/exp.js の drainHeroExp の 1 か所。我慢の減りは変わらない）
//       賽の目の子は、出た目が倍率になる。重ねた蜜室・間取りの奥・集まった子の分は、そこに足す
//   ・子ごとの効き目（DOMAIN_TRAITS）は、働くたびに domainFire で知らせる：画面の札（ui/domain/plate.js）の、その行が光り、その場所にも、見て分かる動きが出る
//   ・倍率で余分に吸われた分を数える（z.took）。札が数え上げ、消えるときに、いくら余分に吸われたかを出す
import { chebyshev } from '../dungeon/gridMath.js';
import { DOMAIN_TRAITS } from '../data/girlDomains.js';
import { TALENTS } from '../data/girlTalents.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { nowSec } from '../core/util.js';
import { ripples, seenAt } from './indirectFx.js';

const inside = (z, u) => Boolean(u) && chebyshev(z.cx, z.cy, u.tx, u.ty) <= z.r;
const guestOf = (z) => (z.guest && z.guest.end == null ? z.guest : null);
const FLOW_GAP = 0.9;   // 床の輪を出す間（秒）。拘束の吸い上げは続けざまなので、間をあける
/** 倍率・数の見せ方：×2・×2.5・12,340 */
export const mulText = (n) => `×${Math.round(n * 100) / 100}`;
export const expText = (n) => Math.round(n).toLocaleString('en-US');

export const domainSenseMethods = {
  /** 主人公のいる蜜室が、いま効いているか（持ち主も中にいる）。効いていれば、その蜜室 */
  domainLive() {
    const z = this.exp?.map?.domains ? this.heroGirlDomain() : null;
    return z && this.exp.units.some((u) => u.id === z.owner && u.hp > 0 && inside(z, u)) ? z : null;
  },
  /** 中にいる、ほかの子の数（持ち主と、重ねている子は数えない） */
  domainCrowd(z) {
    const g = guestOf(z)?.id;
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.id !== z.owner && u.id !== g && !u.dormant && !u.caged && inside(z, u)).length;
  },
  /** その蜜室の、吸われる経験値の倍率（札に出る数） */
  domainMul(z) {
    const C = this.B.girlDomain, g = guestOf(z), W = z.traits.includes('crowd') ? this.domainNum(z, 'crowd') : null;
    const n = (z.dice?.mul ?? C.power) + Math.max(z.spec?.power ?? 0, g?.spec?.power ?? 0) + (g ? C.guest.add : 0) + (W ? W.add * Math.min(W.max, this.domainCrowd(z)) : 0);
    return Math.round(n * 100) / 100;
  },
  /** いま、吸われる経験値に掛かる倍率（蜜室の外・効いていないあいだは 1） */
  domainExpMul() {
    const z = this.domainLive();
    return z ? this.domainMul(z) : 1;
  },

  /** 倍率で、余分に吸われた分を数える（drainHeroExp から）。床の光が、主人公の足もとへ集まる */
  domainTook(lost, mul) {
    const z = this.heroGirlDomain(), n = Math.round(lost * (1 - 1 / mul));
    if (!z || n <= 0) return;
    z.took = (z.took ?? 0) + n;
    this.emit('domainTook', { zone: z, n, total: z.took, mul });
    const now = nowSec();
    if (now - (z.flowAt ?? -Infinity) < FLOW_GAP) return;
    z.flowAt = now;
    const { hero } = this.exp, f = this.spot(hero.tx, hero.ty), T = this.B.tile.size;
    for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: 0.1 * i, x: f.x, y: f.y, r: T * (2.7 - 0.5 * i), r1: T * 0.35, shrink: true, squash: 0.5, color: i === 1 ? '#ffffff' : z.color, width: 5 - i, alpha: 0.7, life: 0.55 });
  },

  /** 子ごとの効き目が働いた：札の、その行が光る。text：その場所に出す、短い言葉（at：{ x, y } 体の位置） */
  domainFire(z, trait, { text = null, at = null, size = 17 } = {}) {
    if (!z) return;
    this.emit('domainFire', { zone: z, trait });
    const se = TALENTS[trait]?.se;   // 素質と同じ効き目は、同じ音（2026-12-31）。ほかの効き目（広がる・沈む・物陰から）は、それぞれの音が、もう鳴っている
    if (se) this.emit('se', { id: se, tx: z.cx, ty: z.cy, gain: ['mend', 'heat', 'gather', 'swift'].includes(trait) ? 0.5 : 0.8, delay: trait === 'hold' ? 0.3 : 0 });
    if (text && at) this.fx({ type: 'callout', x: at.x, y: at.y, text, color: z.color, size, life: 1.3, rise: 8 });
  },

  /** 蜜室の中で捕まった（startBound から）：ほどきにくい子なら、まわりの物が巻きついてくる */
  domainCaught() {
    const z = this.domainLive(), n = z ? this.domainHold(this.bound?.binders ?? []) : 1;
    if (n <= 1) return;
    const hero = this.exp.hero, f = this.upAt(hero, 26);
    for (let i = 0; i < 4; i++) this.fx({ type: 'ring', delay: 0.18 + 0.12 * i, x: f.x, y: f.y - 14 * i, r: 118 - 12 * i, r1: 40, shrink: true, squash: 0.42, color: i % 2 ? '#ffffff' : z.color, width: 6, alpha: 0.85, life: 0.6 });
    this.domainFire(z, 'hold', { text: `ほどきにくい！ ${mulText(n)}`, at: { x: this.body(hero).x, y: this.head(hero).y - 60 }, size: 20 });
  },

  /** よけたはずの技が、曲がって届いた（useSkill.skillResisted から）：「技を、よけられない」 */
  domainNoDodge(e) {
    const z = this.domainOn(e);
    if (!z) return;
    const hero = this.exp.hero, f = this.spot(hero.tx, hero.ty);
    ripples(this, f, z.color, { n: 2, r: 62, step: -22, gap: 0.08, life: 0.5, width: 5 });
    this.domainFire(z, 'sure', { text: 'よけられない！', at: { x: this.body(hero).x, y: this.head(hero).y - 56 }, size: 20 });
  },

  /** 飛んでくる弾も、着くまで曲がる（combatShots.shotsUpdate から）。その子の「よけられない」蜜室の中なら、その蜜室 */
  shotNoDodge(s) {
    const e = this.exp.units.find((u) => u.id === s.owner && u.hp > 0), z = e && this.domainHas(e, 'sure') ? this.domainOn(e) : null;
    if (z && !s.sureSaid) { s.sureSaid = true; this.domainFire(z, 'sure'); }
    return z;
  },

  /** 主人公の攻撃が、蜜室に守られた（combatIntents → domainHurt から） */
  domainShielded(e, z) {
    const b = this.body(e);
    this.fx({ type: 'ring', x: b.x, y: b.y - 6, r: 40, r1: 62, color: z.color, width: 7, alpha: 0.8, life: 0.45 });
    this.fx({ type: 'ring', delay: 0.05, x: b.x, y: b.y - 6, r: 30, r1: 50, color: '#ffffff', width: 3, alpha: 0.7, life: 0.4 });
    this.domainFire(z, 'guard', { text: `守られている ${mulText(this.domainGuard(e))}`, at: { x: b.x, y: this.head(e).y - 40 } });
  },

  /** 札に出すもの（ui/domain/plate.js）。主人公が、蜜室の中にいなければ null */
  domainReadout() {
    const z = this.exp?.map?.domains ? this.heroGirlDomain() : null;
    if (!z) return null;
    const live = this.domainLive() === z, g = guestOf(z);
    return {
      z, name: g ? `${z.name}＋${g.name}` : z.name, by: ENEMIES_BY_ID[z.species]?.name ?? '', color: z.color, glow: z.glow ?? '#ffd6ec', sub: g?.color ?? null,
      mul: live ? this.domainMul(z) : 1, dice: z.dice ? z.dice.k + 1 : 0, took: z.took ?? 0,
      rows: z.traits.filter((t) => t !== 'dice').map((t) => ({ trait: t, label: DOMAIN_TRAITS[t].row, value: DOMAIN_TRAITS[t].val?.(this.domainNum(z, t), z) ?? '' }))
    };
  },

  /** 消えるときの、まとめ（この蜜室で、余分に吸われた経験値） */
  domainTally(z) {
    if (!(z.took > 0) || !seenAt(this, z.cx, z.cy)) return;
    const m = this.spot(z.cx, z.cy, 80);
    this.fx({ type: 'callout', delay: 0.55, x: m.x, y: m.y + 30, text: `蜜室のぶん、余分に吸われた：${expText(z.took)}`, color: '#ffe6f2', size: 17, life: 2.4 });
  }
};
