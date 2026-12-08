// File: src/battle/combatMilk.js
// Combat のメソッド群：ママのミルク（2026-12-08。data/milkBait.js・docs/girls/milk-bait.md）
//   我慢が尽きかけたとき、そばの「お姉さん・ママ」の子が「ミルク、のむ？」（選択肢 milkAsk）。
//   のむ：我慢が大きく戻る。かわりに「ママのにおい」が 1 つ重なる（状態の欄。名札には出さない）。自分から選んだので、堕ち度が上がる
//   においがあるあいだ：ママ（ミルクをくれる子）のそばを離れていると、我慢が少しずつ削れる（恋しさ。吸われはしない）。ほかの子がからかう
//   においが満ちる：ママたちが迎えに来る。隣に来られると、育てたぶんを収穫される（拘束・吸われる量が多い）。においは消える
//   においは、階を移るたびに 1 つ薄れる
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { MILK, MILK_GIVERS, pick } from '../data/milkBait.js';

const alive = (c, u) => u && u.kind === 'enemy' && u.hp > 0 && c.exp.units.includes(u);
const bindSkillOf = (u) => (ENEMIES_BY_ID[u?.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]) ?? null;
// 役目のある子は、ミルクをくれない
const BUSY_KEYS = ['caged', 'seated', 'dormant', 'perch', 'npcOnly', 'decoyOf', 'prop', 'sosHide', 'baitHide', 'bait', 'hungry', 'huntFleeing', 'npcHold', 'bonding', 'greeter', 'stairsGuard', 'rescueGuard'];

export const milkMethods = {
  milkCfg() {
    return this.B.milkGift ?? {};
  },

  /** ミルクをくれる子か */
  milkGiver(u) {
    if (!u || u.kind !== 'enemy' || u.hp <= 0 || !MILK_GIVERS.includes(u.speciesId) || u.elite) return false;
    const def = ENEMIES_BY_ID[u.speciesId];
    if (!def || def.boss) return false;
    return !BUSY_KEYS.some((k) => u[k] != null && u[k] !== false);
  },

  /** ママのにおい（この冒険のあいだ。階を移ると薄れる） */
  milkScent() {
    return this.save.currentRun?.milkScent ?? 0;
  },

  milkSetScent(n) {
    const run = this.save.currentRun;
    if (!run) return;
    const max = this.milkCfg().maxScent ?? 4;
    run.milkScent = Math.max(0, Math.min(max, Math.round(n)));
    this.milkScentSync();
  },

  /** 状態の欄の「ママのにおい ×n」（本体は run.milkScent） */
  milkScentSync() {
    const n = this.milkScent();
    const cur = this.buffs.items.find((b) => b.id === 'mamaScent');
    if (n > 0) {
      if (cur) cur.label = MILK.scentLabel(n);
      else this.buffs.items.push({ id: 'mamaScent', turnsLeft: 999, keep: true, label: MILK.scentLabel(n) });
    } else if (cur) this.buffs.items = this.buffs.items.filter((b) => b.id !== 'mamaScent');
    if (this.save.currentRun) this.save.currentRun.buffs = this.buffs.serialize();
  },

  /** 階の始め（combatHunt.huntFloorStart から）：においが 1 つ薄れる */
  milkFloorStart() {
    const run = this.save.currentRun;
    if (!run) return;
    run.milkFloor = { offers: 0 };
    const n = this.milkScent();
    if (n > 0) this.milkSetScent(n - (this.milkCfg().decayPerFloor ?? 1));
    else this.milkScentSync();
  },

  milkFull() {
    return this.milkScent() >= (this.milkCfg().maxScent ?? 4);
  },

  // ================= 主人公のターンの終わり（combatHunt.huntTurn から） =================
  milkTurn() {
    const M = this.milkCfg();
    const ex = this.exp;
    if (!M.enabled || !ex || ex.arena || this.defeated) return;
    const hero = ex.hero;
    const givers = ex.units.filter((u) => this.milkGiver(u));
    const n = this.milkScent();
    // においが満ちた：ママが迎えに来る。隣に来られたら、収穫
    if (this.milkFull() && givers.length) {
      for (const g of givers) { g.lured = true; g.noticed = true; }
      const adj = givers.find((g) => chebyshev(g.tx, g.ty, hero.tx, hero.ty) <= 1 && ex.map.isVisible(g.tx, g.ty));
      if (adj && !this.huntBusy() && !this.yielding && !ex.nurse) { this.milkHarvest(adj); return; }
      const seen = givers.find((g) => ex.map.isVisible(g.tx, g.ty));
      if (seen && !(seen.milkCallT > (ex.turnCount ?? 0))) {
        seen.milkCallT = (ex.turnCount ?? 0) + 6;
        this.speak(seen, pick(MILK.call));
      }
    }
    if (this.huntBusy()) return;
    // においがあって、ママのそばにいない：恋しさで、我慢が少しずつ削れる
    if (n > 0) {
      const near = givers.some((g) => chebyshev(g.tx, g.ty, hero.tx, hero.ty) <= (M.missRange ?? 6));
      if (!near) {
        const hs = this.hs;
        const cut = Math.min(Math.max(0, hs.mp - 1), Math.round(hs.maxMp * (M.missMp ?? 0.006) * n));
        if (cut > 0) {
          hs.mp -= cut;
          ex.milkMissT = (ex.milkMissT ?? 0) + 1;
          if (ex.milkMissT % 6 === 1) {
            const hb = this.body(hero);
            this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 64, text: `${MILK.missing}（我慢 −${cut}）`, color: '#ffd0e8', size: 14, life: 1.4 });
          }
        }
      }
      // ほかの子のからかい
      if (Math.random() < (M.teaseChance ?? 0.06)) {
        const t = ex.units.find((u) => u.kind === 'enemy' && u.hp > 0 && !this.milkGiver(u) && !u.hiding && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2 && ex.map.isVisible(u.tx, u.ty));
        if (t) this.speak(t, pick(MILK.tease));
      }
    }
    this.milkOfferTurn(givers);
  },

  /** 我慢が尽きかけていて、ママがそばにいる：ミルクを差し出す */
  milkOfferTurn(givers) {
    const M = this.milkCfg();
    const ex = this.exp;
    const hs = this.hs;
    const run = this.save.currentRun;
    if (this.milkFull() || this.yielding || ex.nurse || !this.stage.canStart('choice')) return false;
    if (hs.mp > hs.maxMp * (M.mpAt ?? 0.4)) return false;
    if ((run?.milkFloor?.offers ?? 0) >= (M.perFloor ?? 2)) return false;
    const hero = ex.hero;
    const turn = ex.turnCount ?? 0;
    const g = givers.filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (M.range ?? 2) && ex.map.isVisible(u.tx, u.ty) && !((u.milkNextT ?? -1) > turn))
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
    if (!g || !(Math.random() < (M.chance ?? 0.6))) return false;
    return this.milkOffer(g);
  },

  milkOffer(g) {
    const M = this.milkCfg();
    const ex = this.exp;
    const turn = ex.turnCount ?? 0;
    g.milkNextT = turn + (M.cooldown ?? 8);
    g.choiceCooldown = 0;
    g.setDir?.(ex.hero.tx - g.tx, ex.hero.ty - g.ty);
    this.milkPending = { intro: pick(this.milkScent() > 0 ? MILK.again : MILK.intro) };
    if (!this.offerChoice(g, 'milkAsk', (res) => this.milkAnswer(g, res))) { this.milkPending = null; return false; }
    const run = this.save.currentRun;
    if (run) { run.milkFloor ??= { offers: 0 }; run.milkFloor.offers += 1; }
    this.emit('log', 'girlNote', { text: MILK.log(g.name) });
    this.huntNote?.('ミルク:差し出す');
    return true;
  },

  milkAnswer(g, { answer }) {
    const M = this.milkCfg();
    this.milkPending = null;
    this.huntNote?.(`ミルク:${answer}`);
    if (!alive(this, g)) return;
    if (answer === 'resist') {
      this.skillSay(g, MILK.resistLine, 2.4);
      return;
    }
    // のんだ（答えないのは、のまされた。堕ち度は上がらない）
    this.skillSay(g, answer === 'timeout' ? MILK.timeoutLine : MILK.acceptLine, 2.4);
    if (answer === 'accept') this.fallSting(M.fall ?? 0.5, 'giveUp');
    const hs = this.hs;
    const mp = Math.max(0, Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * (M.heal ?? 0.35))));
    hs.mp += mp;
    const n = this.milkScent() + 1;
    this.milkSetScent(n);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(g);
    this.fx({ type: 'flow', delay: 0.3, from: this.head(g), to: { x: hb.x, y: this.head(hero).y + 6 }, shapes: ['drop', 'heart', 'drop'], colors: ['#fffaf2', '#ffe4f0', th.main], count: 14, size: [4, 7], life: 0.8, spanSec: 0.7, arc: 24, glow: true });
    this.fx({ type: 'damage', delay: 0.8, x: hb.x, y: this.head(hero).y - 30, text: `我慢 +${mp}`, style: 'heal' });
    this.fx({ type: 'callout', delay: 1.0, x: hb.x, y: this.head(hero).y - 96, text: MILK.drink, color: '#fff0f7', size: 16, life: 1.8 });
    this.emit('se', { id: 'nurseCoo', tx: g.tx, ty: g.ty, delay: 0.2 });
    this.emit('log', 'girlNote', { text: MILK.drinkLog(g.name, mp, n) });
    if (this.milkFull()) this.later?.(2.0, () => { if (alive(this, g)) this.speak(g, pick(MILK.call)); });
  },

  /** においが満ちて、ママの隣に来た：育てたぶんを収穫される */
  milkHarvest(g) {
    const M = this.milkCfg();
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    this.huntNote?.('ミルク:収穫');
    this.milkSetScent(0);
    g.setDir?.(hero.tx - g.tx, hero.ty - g.ty);
    this.skillSay(g, pick(MILK.harvest), 3);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 130, text: MILK.harvestCallout, color: this.theme(g).main, size: 22, life: 2.4, wobble: 0.04 });
    this.emit('se', { id: 'girlClaim', tx: g.tx, ty: g.ty, params: { k: 0.8 } });
    this.emit('log', 'girlNote', { text: MILK.harvestLog(g.name, M.harvestDrainMul ?? 1.5) });
    const bind = bindSkillOf(g);
    this.escapeInvulnTurns = 0;
    g.bindImmune = false;
    if (bind) this.startBound(g, bind, true, { answer: 'accept', drainMul: M.harvestDrainMul ?? 1.5 });
    else this.startSoloScene([g], { skillId: null, skillName: 'ミルクの収穫', kind: 'skill' });
  }
};
