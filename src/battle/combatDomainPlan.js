// File: src/battle/combatDomainPlan.js
// Combat のメソッド群：蜜室の間取り（2026-12-31。docs/girl-domains.md。表は data/domainPlans.js・計算は domainPlan.js・数値は B.girlDomain.plan）
//   点が入るのは、その子の蜜室の中で負けたときだけ：捕まる・自分から入る（戸口）、こぼす（床）、果てる（奥）。重ねた子がいれば、二人とも
//   部屋がふえた知らせは、記録にはすぐ、頭の上の文字は、手が空いてから（捕まっているあいだ・絶頂のあいだは、ためておく）
import { chebyshev } from '../dungeon/gridMath.js';
import { DOMAIN_TRAITS, girlDomainOf } from '../data/girlDomains.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { addPlanPoints, domainSpecOf, traitNums } from './domainPlan.js';

/** 何をしたか → どの段に点が入るか */
const ROW_OF = { enter: 'door', caught: 'door', spill: 'floor', climax: 'inner', deep: 'inner' };
const guestOf = (z) => (z.guest && z.guest.end == null ? z.guest : null);

export const domainPlanMethods = {
  /** その子の蜜室の、いまの中身（domainPlan.domainSpecOf） */
  domainSpec(speciesId) { return domainSpecOf(this.p, speciesId, this.B); },
  /** 開いている蜜室の、効き目の数値（間取りで、よくなっていれば、その分） */
  domainNum(z, trait) { return traitNums(this.B, trait, z?.up?.[trait] ?? 0); },

  /** 蜜室の中で負けた（kind：enter・caught・spill・climax・deep）。回想・模擬戦では、ふえない */
  planGain(kind, z = this.heroGirlDomain()) {
    if (!z || this.save.sandboxBackup || this.exp?.arena) return;
    const row = ROW_OF[kind], n = this.B.girlDomain.plan.gain[kind] ?? 0;
    for (const [id, unitId] of new Map([[z.species, z.owner], ...(guestOf(z) ? [[z.guest.species, z.guest.id]] : [])])) {
      const rooms = addPlanPoints(this.p, id, row, n, this.B);
      if (!rooms.length) continue;
      const name = ENEMIES_BY_ID[id]?.name ?? 'その子', D = girlDomainOf(id);
      for (const r of rooms) {
        this.emit('log', 'girlNote', { text: r.full ? `${name}の蜜室「${D.name}」の間取りが、そろった。もう 1 つの効き目：${DOMAIN_TRAITS[r.trait].label}` : `${name}の蜜室に「${r.name}」がふえた（${r.effect}）` });
        (this.planNews ??= []).push({ id, unitId, text: r.full ? `蜜室「${D.name}」の間取りが、そろった` : `蜜室に「${r.name}」がふえた`, full: Boolean(r.full) });
      }
      this.growthNote?.(id, rooms.filter((r) => r.name).map((r) => ({ speciesId: id, node: { name: r.name } })));   // 「強くなった」カードにも、部屋の名前を（combatGrowth.js）
      this.emit('persist');
    }
  },
  /** こぼれた：1 ターンに 1 回だけ数える */
  planSpilled(z) {
    const turn = this.exp.turnCount ?? 0;
    if (z.spiltAt === turn) return;
    z.spiltAt = turn;
    this.planGain('spill', z);
  },
  /** 外から、自分で歩いて入った（花の道に乗った）：1 つの蜜室で 1 回だけ。開いたときに中にいたのは、数えない */
  planEnter(z) {
    if (z.entered || z.ending) return;
    const { hero } = this.exp, now = chebyshev(z.cx, z.cy, hero.tx, hero.ty) <= z.r;
    if (!now) { z.sawOut = true; return; }
    if (!z.sawOut && !z.rode) return;
    z.entered = true;
    this.planGain('enter', z);
  },

  /** ためておいた知らせを、頭の上に出す（syncGirlDomains から。だれかが動くたび） */
  planFlush() {
    if (!this.planNews?.length || this.bound || this.solo || this.sandwich || this.climax?.isClimax?.()) return;
    const { hero, units, map } = this.exp, list = this.planNews;
    this.planNews = [];
    list.slice(-3).forEach((n, i) => {
      const e = units.find((u) => u.id === n.unitId && u.hp > 0 && map.isVisible(u.tx, u.ty)) ?? hero;
      this.fx({ type: 'callout', delay: 0.3 + 0.9 * i, x: this.body(e).x, y: this.head(e).y - 76, text: n.text, color: '#ffd36b', size: n.full ? 22 : 19, life: 2.2, rise: 14 });
    });
    this.emit('se', { id: list.some((n) => n.full) ? 'webBridge' : 'webNode', delay: 0.3 });
  }
};
