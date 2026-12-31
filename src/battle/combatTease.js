// File: src/battle/combatTease.js
// 参考資料から（2026-12-05。data/teaseIdeas.js・docs/final-girls/tease-ideas.md）
//   2 擬音の語尾・5 すきの連呼・6 果てさせた技が強くなる・7 二度と倒せなくなる約束・10 思い出の上書き
//   12 踏ん張りを崩す・13 我慢を見抜く・15 煽られて強くなる真面目な子・18 寸止め中の無茶なおねだり
import { ONOMATO_STYLES, onomatoStyleOf, SUKI, LEARNED, PLEDGE, OVERWRITE, GUARD, EARNEST, DEAL, KEPT, SELL, PLEA, FORGET } from '../data/teaseIdeas.js';
import { evoState } from './skillEvolution.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { STAGES_BY_ID } from '../data/stages.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { isBehindHero } from './combatLure.js';
import { expNeeded } from './damage.js';
import { pick } from '../core/util.js';

const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

export const teaseMethods = {
  /** 主人公の我慢を削る（減らせるぶんだけ）。削れた量 */
  teaseCut(rate, { delay = 0.15 } = {}) {
    const hs = this.hs;
    const want = Math.round(hs.maxMp * rate * this.defMul({ soft: true }));
    const cut = Math.min(this.mpRoom(), this.afterglowCut?.(want) ?? want);
    if (cut <= 0) return 0;
    hs.mp -= cut;
    const hero = this.exp.hero;
    this.fx({ type: 'damage', delay, x: this.body(hero).x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' });
    return cut;
  },
  teaseDensity(n) {
    const g = this.addDensity?.(n) ?? 0;
    this.densityPopup?.(g, 1);
    return g;
  },
  teaseGirlsNear(range, { visible = true } = {}) {
    const hero = this.exp.hero;
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.npcOnly
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= range && (!visible || this.exp.map.isVisible(u.tx, u.ty)));
  },
  teaseFree() {
    return !this.bound && !this.solo && !this.choice && !this.encore && !this.defeated && !this.climax.isClimax();
  },

  // ---------- 2. 擬音の語尾（絶頂の溜めが明けた瞬間。combatClimax の climaxRelease から） ----------
  teaseOnomato() {
    const lead = this.climaxBinders?.()[0]?.unit ?? this.solo?.units?.[0];
    if (!lead || !this.exp.units.includes(lead)) return null;
    const S = ONOMATO_STYLES[onomatoStyleOf(lead.speciesId)];
    const line = pick(S.lines);
    const hero = this.exp.hero;
    this.fx({ type: 'callout', delay: 0.35, x: this.body(hero).x, y: this.head(hero).y - 96, text: line, color: S.color, size: 26, wobble: 0.08, life: 1.8 });
    if (!this.solo) this.later?.(0.4, () => this.skillSay(lead, line, 2.2));
    return line;
  },

  // ---------- 5. すきの連呼 ----------
  sukiState() {
    const run = this.save.currentRun;
    run.suki ??= { n: 0, idle: 0, charge: null };
    return run.suki;
  },
  /** すきの子の技が当たり終わった（combatEnemy.onStageEndBody から） */
  sukiHit(e) {
    if (!SUKI.girls.includes(e?.speciesId) || this.defeated) return;
    const s = this.sukiState();
    s.idle = 0;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    // 溜めていた子の、大きな一撃
    if (s.charge === e.id) {
      s.charge = null;
      s.n = 0;
      this.skillSay(e, pick(SUKI.burst), 3);
      this.teaseCut(SUKI.burstMp);
      this.teaseDensity(SUKI.burstDensity);
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['heart', 'heartLine'], colors: [this.theme(e).main, '#ffd6ec', '#ffffff'], count: 36, speed: [80, 260], size: [5, 11], life: 1.1, glow: true });
      this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: this.head(hero).y - 110, text: '……きっ♡♡♡', color: this.theme(e).main, size: 40, wobble: 0.1, life: 2 });
      this.emit('se', { id: 'heartBurst', gain: 0.8 });
      this.emit('log', 'girlNote', { text: `${e.name}の「す〜……きっ♡」。すきが、ぜんぶ弾けた` });
      return;
    }
    s.n = Math.min(SUKI.maxStack, s.n + 1);
    this.fx({ type: 'callout', delay: 0.2, x: hb.x + 30, y: this.head(hero).y - 60, text: `${pick(SUKI.hit)}（すき ${s.n}）`, color: this.theme(e).main, size: 18, life: 1.4 });
    this.emit('se', { id: 'heartPop', gain: 0.5 });
    if (s.n >= SUKI.maxStack && !s.charge) {
      // 予告：次の番に、大きいのが来る
      s.charge = e.id;
      this.later?.(0.6, () => {
        if (!this.exp.units.includes(e)) return;
        const b = this.body(e);
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 50, text: `${pick(SUKI.charge)}（次の番、大きいのが来る）`, color: this.theme(e).main, size: 20, life: 2.4 });
        this.skillSay(e, pick(SUKI.charge), 2);
      });
      this.emit('log', 'girlNote', { text: `すきが重なりすぎた……${e.name}が、息を吸いこんでいる（次の技が大きい）` });
    }
  },
  /** すきの子の技の吸う量（girlDrainMul から） */
  sukiDrainMul(e) {
    if (!SUKI.girls.includes(e?.speciesId)) return 1;
    return 1 + SUKI.per * (this.save.currentRun?.suki?.n ?? 0);
  },
  sukiTurn() {
    const s = this.save.currentRun?.suki;
    if (!s || s.n <= 0) return;
    if (s.charge && !this.exp.units.some((u) => u.id === s.charge && u.hp > 0)) s.charge = null;
    s.idle += 1;
    if (s.idle >= SUKI.decayTurns) { s.idle = 0; s.n -= 1; }
  },

  // ---------- 6. 果てさせた技が、強くなる（onFinish から） ----------
  learnedFromClimax() {
    const lead = this.solo?.units?.[0];
    const skillId = this.solo?.skillId;
    if (!lead?.speciesId || !skillId) return false;
    const st = evoState(this.p, lead.speciesId, skillId);
    st.byClimax = Math.min(LEARNED.maxStack, (st.byClimax ?? 0) + 1);
    const was = st.evolved;
    if (!st.evolved) {
      st.evolved = true;
      this.handleEvents([{ kind: 'skillEvolved', raceId: lead.speciesId, skillId, cause: 'climaxBy' }], lead, skillId);
    }
    this.later?.(1.2, () => { if (this.exp.units.includes(lead)) this.skillSay(lead, pick(LEARNED.lines), 3); });
    this.emit('log', 'girlNote', { text: `${lead.name}の「${this.skillLabel(skillId, lead)}」を、体が覚えた（${was ? `${st.byClimax} 回目。もっと効く` : '技が強くなった'}）` });
    return true;
  },
  learnedDrainMul(e, skillId) {
    const n = this.p.skillEvolution?.[e?.speciesId]?.[skillId]?.byClimax ?? 0;
    return n > 1 ? 1 + LEARNED.per * (n - 1) : 1;
  },

  // ---------- 7. 二度と倒せなくなる約束 ----------
  pledgeCount(speciesId) {
    return this.p.pledges?.[speciesId] ?? 0;
  },
  /** その子の種類への攻撃の倍率（combatHero.heroAttack から） */
  pledgeAttackMul(enemy) {
    const n = this.pledgeCount(enemy?.speciesId);
    if (!n) return 1;
    if (Math.random() < 0.3) {
      const b = this.body(enemy);
      this.fx({ type: 'callout', se: ['faintNo', 0.8], x: b.x, y: this.head(enemy).y - 40, text: '手が、止まる……', color: '#ff9fd0', size: 18, life: 1.2 });
      this.later?.(0.3, () => { if (this.exp.units.includes(enemy)) this.skillSay(enemy, pick(PLEDGE.later), 2); });
    }
    return Math.max(PLEDGE.floor, 1 - PLEDGE.per * n);
  },
  pledgeTurn() {
    const run = this.save.currentRun;
    if (run.pledgeFloor === this.floorKey() || !this.teaseFree() || this.hs.mp > this.hs.maxMp * PLEDGE.mpAt) return false;
    if (!(Math.random() < PLEDGE.chance) || !this.stage.canStart('choice')) return false;
    const host = this.teaseGirlsNear(PLEDGE.range).sort((a, b) => this.pledgeCount(a.speciesId) - this.pledgeCount(b.speciesId))[0];
    if (!host) return false;
    host.choiceCooldown = 0;
    host.setDir?.(this.exp.hero.tx - host.tx, this.exp.hero.ty - host.ty);
    this.pledgePending = { intro: pick(PLEDGE.intro) };
    if (!this.offerChoice(host, 'pledgeAsk', (res) => this.pledgeAnswer(host, res))) { this.pledgePending = null; return false; }
    run.pledgeFloor = this.floorKey();
    this.emit('log', 'girlNote', { text: `${host.name}が、果てる前に、確かめてくる……` });
    return true;
  },
  pledgeAnswer(host, { answer }) {
    this.pledgePending = null;
    if (!this.exp.units.includes(host)) return;
    if (answer === 'resist') {
      this.skillSay(host, PLEDGE.resistLine, 2.6);
      this.teaseCut(PLEDGE.resistMp);
      return;
    }
    this.p.pledges ??= {};
    this.p.pledges[host.speciesId] = (this.p.pledges[host.speciesId] ?? 0) + 1;
    this.skillSay(host, answer === 'timeout' ? PLEDGE.timeoutLine : PLEDGE.acceptLine, 3);
    const amount = Math.round(expNeeded(this.hs.level ?? 1, this.B) * PLEDGE.expPct);
    const res = this.drainHeroExp(0, { exact: amount, quiet: true });
    if (res?.lost > 0) this.gainDrainExperience(host, res.lost);
    const hb = this.body(this.exp.hero);
    const mul = Math.max(PLEDGE.floor, 1 - PLEDGE.per * this.p.pledges[host.speciesId]);
    this.emit('se', { id: 'girlMock', gain: 0.85, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 120, text: `約束：${ENEMIES_BY_ID[host.speciesId]?.name ?? host.name}への攻撃 ×${mul.toFixed(2)}（ずっと）`, color: '#ff4fa3', size: 20, life: 2.6 });
    this.emit('log', 'girlNote', { text: `${host.name}と約束してしまった。もう、あの子たちを、まともに叩けない（攻撃 ×${mul.toFixed(2)}）` });
    this.emit('persist');
  },

  // ---------- 10. 思い出の上書き ----------
  overwritePlace(x = this.exp.hero.tx, y = this.exp.hero.ty) {
    const stageId = this.save.currentRun?.stageId ?? 'dungeon';
    const room = this.castleKindAt?.(x, y) ?? this.mansionRoomAt?.(x, y) ?? null;
    if (room?.id) return { key: `${stageId}:${room.id}`, label: room.label ?? room.name ?? room.id };
    return { key: stageId, label: STAGES_BY_ID[stageId]?.short ?? STAGES_BY_ID[stageId]?.name ?? stageId };
  },
  /** 果てた（climaxStart から）：その場所を、果てさせた子が上書きする */
  overwriteMark() {
    const lead = this.climaxBinders?.()[0]?.unit ?? this.solo?.units?.[0];
    if (!lead?.speciesId || !this.save.currentRun) return null;
    const place = this.overwritePlace();
    this.p.overwrites ??= {};
    const had = this.p.overwrites[place.key];
    this.p.overwrites[place.key] = { id: lead.speciesId, name: lead.name, color: this.theme(lead).main, label: place.label, n: (had?.id === lead.speciesId ? had.n : 0) + 1, at: Date.now() };
    const keys = Object.keys(this.p.overwrites);
    if (keys.length > OVERWRITE.max) {
      const old = keys.sort((a, b) => (this.p.overwrites[a].at ?? 0) - (this.p.overwrites[b].at ?? 0))[0];
      delete this.p.overwrites[old];
    }
    this.run_owSeen().add(place.key);   // 果てたその場では、よみがえらない
    this.later?.(2.2, () => { if (this.exp.units.includes(lead)) this.skillSay(lead, pick(OVERWRITE.mark), 3); });
    this.emit('log', 'girlNote', { text: `「${place.label}」の思い出が、${lead.name}との思い出に上書きされた` });
    return place;
  },
  run_owSeen() {
    if (this._owFloor !== this.floorKey() || !this._owSeen) { this._owFloor = this.floorKey(); this._owSeen = new Set(); }
    return this._owSeen;
  },
  /** 毎ターン：上書きされた場所に入ったら、その子の声がよみがえる（1 つの階で 1 回ずつ） */
  overwriteTurn() {
    const ow = this.p.overwrites;
    if (!ow || this.defeated || this.climax.isClimax()) return false;
    const place = this.overwritePlace();
    const seen = this.run_owSeen();
    const o = ow[place.key];
    if (!o || seen.has(place.key)) return false;
    seen.add(place.key);
    this.emit('skillLine', { name: o.name, line: fill(pick(OVERWRITE.fire), { place: o.label }), color: o.color, holdSec: 2.6 });
    this.teaseCut(OVERWRITE.mpRate * Math.min(3, o.n));
    this.teaseDensity(OVERWRITE.density * Math.min(3, o.n));
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 36, shapes: ['heart', 'heartLine'], colors: [o.color, '#ffd6ec'], count: 10, speed: [20, 70], size: [3, 6], life: 0.8, gravity: -30 });
    this.emit('log', 'girlNote', { text: `「${o.label}」……${o.name}との思い出が、よみがえる` });
    return true;
  },

  // ---------- 12・13. 身構えた（combatHero.heroGuard から） ----------
  guardTease() {
    if (this.bound || this.defeated) return;
    const hero = this.exp.hero;
    const near = this.teaseGirlsNear(GUARD.seeRange);
    if (!near.length) return;
    // 12：真後ろの胸の子が、踏ん張りをほどく
    const back = near.find((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1 && isBehindHero(hero, u) && charmAttrsOf(u.speciesId).includes('bust'));
    if (back) {
      this.guarding = false;
      this.skillSay(back, pick(GUARD.broken), 2.6);
      this.teaseCut(GUARD.breakMp);
      this.teaseDensity(GUARD.breakDensity);
      const hb = this.body(hero);
      this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: this.head(hero).y - 70, text: '踏ん張りが、ほどけた……', color: this.theme(back).main, size: 20, life: 1.8 });
      this.emit('se', { id: 'pafuBounce', gain: 0.6 });
      this.emit('log', 'girlNote', { text: `身構えたのに、${back.name}に後ろから押しつけられて、力が抜けた` });
      return;
    }
    // 13：見抜かれる
    const e = pick(near);
    this.skillSay(e, pick(GUARD.seen), 2.4);
    this.teaseDensity(GUARD.density);
    this.emit('log', 'girlNote', { text: `こらえているのを、${e.name}に見抜かれた（濃くなった）` });
  },

  // ---------- 15. 煽られて強くなる、真面目な子 ----------
  earnestTurn() {
    if (this.defeated) return;
    const hero = this.exp.hero;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.hp <= 0 || !EARNEST.girls.includes(e.speciesId)) continue;
      const others = this.exp.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, e.tx, e.ty) <= EARNEST.range);
      if (!others.length) { e.earnestHeat = Math.max(0, (e.earnestHeat ?? 0) - 1); continue; }
      e.earnestHeat = Math.min(EARNEST.max, (e.earnestHeat ?? 0) + 1);
      const seen = this.exp.map.isVisible(e.tx, e.ty);
      if (seen && Math.random() < EARNEST.talkChance) {
        const t = pick(others);
        this.speak(t, fill(pick(EARNEST.tease), { name: e.name }));
        this.later?.(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, pick(EARNEST.protest[e.speciesId] ?? EARNEST.protest.prefect)); });
      }
      if (seen) {
        const b = this.body(e);
        this.fx({ type: 'ring', x: b.x, y: b.y - 10, r: 30 + 12 * e.earnestHeat, color: this.theme(e).main, width: 3, alpha: 0.5, life: 0.8 });
      }
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= EARNEST.auraRange && seen) this.teaseDensity(EARNEST.density * e.earnestHeat);
    }
  },
  earnestDrainMul(e) {
    return 1 + EARNEST.per * (e?.earnestHeat ?? 0);
  },

  // ---------- 18. 寸止め中の、無茶なおねだり ----------
  dealTurn() {
    const run = this.save.currentRun;
    if (run.dealFloor === this.floorKey() || !this.teaseFree() || this.hs.mp > this.hs.maxMp * DEAL.mpAt) return false;
    if (!(Math.random() < DEAL.chance) || !this.stage.canStart('choice')) return false;
    const host = this.teaseGirlsNear(DEAL.range)[0];
    if (!host) return false;
    host.choiceCooldown = 0;
    const gold = Math.floor((run.gold ?? 0) * DEAL.goldPct);
    this.dealPending = { intro: pick(DEAL.intro), gold };
    if (!this.offerChoice(host, 'dealAsk', (res) => this.dealAnswer(host, res))) { this.dealPending = null; return false; }
    run.dealFloor = this.floorKey();
    this.emit('log', 'girlNote', { text: `${host.name}が、取引を持ちかけてきた……` });
    return true;
  },
  dealAnswer(host, { answer }) {
    const P = this.dealPending ?? { gold: 0 };
    this.dealPending = null;
    if (!this.exp.units.includes(host)) return;
    const run = this.save.currentRun;
    if (answer === 'resist') {
      this.skillSay(host, DEAL.resistLine, 2.6);
      this.teaseCut(DEAL.resistMp);
      return;
    }
    this.skillSay(host, answer === 'timeout' ? DEAL.timeoutLine : DEAL.acceptLine, 2.6);
    const hb = this.body(this.exp.hero);
    if (P.gold > 0) {
      run.gold = Math.max(0, (run.gold ?? 0) - P.gold);
      this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 40, text: `-${P.gold} G`, style: 'mp' });
      this.emit('se', { id: 'coinTribute', gain: 0.7 });
    } else {
      const res = this.drainHeroExp(0, { exact: Math.round(expNeeded(this.hs.level ?? 1, this.B) * DEAL.expPct), quiet: true });
      if (res?.lost > 0) this.gainDrainExperience(host, res.lost);
    }
    host.girlBoost = (host.girlBoost ?? 1) * DEAL.boost;
    // 返ってくるのは、少しだけ
    const back = Math.round(this.hs.maxMp * DEAL.mpBack);
    this.hs.mp = Math.min(this.hs.maxMp, this.hs.mp + back);
    this.later?.(1.4, () => { if (this.exp.units.includes(host)) this.skillSay(host, pick(DEAL.after), 3); });
    this.emit('log', 'girlNote', { text: `${host.name}に${P.gold > 0 ? `${P.gold} G` : '経験値'}を渡した。……返ってきたのは、ほんの少しの我慢だけ` });
  },

  // ================= 2026-12-05：参考資.txt から（その 2） =================

  // ---------- 勝っていたのに、負けにいく ----------
  keptTurn() {
    const run = this.save.currentRun;
    if (run.keptFloor === this.floorKey() || !this.teaseFree() || !this.stage.canStart('choice')) return false;
    const host = this.teaseGirlsNear(1).find((u) => !ENEMIES_BY_ID[u.speciesId]?.boss && u.hp < u.maxHp * KEPT.hpAt && (this.hitsToKill?.(u) ?? 9) <= 1);
    if (!host || !(Math.random() < KEPT.chance)) return false;
    host.choiceCooldown = 0;
    host.setDir?.(this.exp.hero.tx - host.tx, this.exp.hero.ty - host.ty);
    this.keptPending = { intro: pick(KEPT.intro) };
    if (!this.offerChoice(host, 'keptAsk', (res) => this.keptAnswer(host, res))) { this.keptPending = null; return false; }
    run.keptFloor = this.floorKey();
    this.emit('log', 'girlNote', { text: `あと一撃で倒せる${host.name}が、甘えて引き止めてくる……` });
    return true;
  },
  keptAnswer(host, { answer }) {
    this.keptPending = null;
    if (!this.exp.units.includes(host)) return;
    if (answer === 'resist') { this.skillSay(host, KEPT.resistLine, 2.4); return; }
    const run = this.save.currentRun;
    run.keptBy = { id: host.speciesId, name: host.name };
    this.p.stats.keptCount = (this.p.stats.keptCount ?? 0) + 1;
    host.hp = host.maxHp;   // 元気になる
    this.skillSay(host, answer === 'timeout' ? KEPT.timeoutLine : KEPT.acceptLine, 3);
    const hb = this.body(this.exp.hero);
    this.emit('se', { id: 'girlMock', gain: 0.9, params: { k: 0.8 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 120, text: `自分から、負けにいった……（${host.name}に飼われる）`, color: this.theme(host).main, size: 20, life: 2.6 });
    this.emit('log', 'girlNote', { text: `本当は勝っていたのに、自分から${host.name}に負けにいった。この冒険のあいだ、あの子たちに飼われる（吸われる量 ×${KEPT.keptMul}）` });
    this.later?.(0.6, () => {
      if (!this.exp.units.includes(host)) return;
      this.startSoloScene([host], { skillId: null, skillName: '自分から、負けにいく', kind: 'skill' });
    });
  },
  keptDrainMul(e) {
    return this.save.currentRun?.keptBy?.id === e?.speciesId ? KEPT.keptMul : 1;
  },

  // ---------- 仲間の居場所を売る ----------
  sellTurn() {
    const run = this.save.currentRun;
    if (run.sellFloor === this.floorKey() || !this.teaseFree() || this.hs.mp > this.hs.maxMp * SELL.mpAt) return false;
    if (!(Math.random() < SELL.chance) || !this.stage.canStart('choice')) return false;
    const host = this.teaseGirlsNear(SELL.range)[0];
    if (!host) return false;
    host.choiceCooldown = 0;
    this.sellPending = { intro: pick(SELL.intro) };
    if (!this.offerChoice(host, 'sellAsk', (res) => this.sellAnswer(host, res))) { this.sellPending = null; return false; }
    run.sellFloor = this.floorKey();
    this.emit('log', 'girlNote', { text: `${host.name}が、話せば楽にしてあげる、と迫ってくる……` });
    return true;
  },
  sellAnswer(host, { answer }) {
    this.sellPending = null;
    if (!this.exp.units.includes(host)) return;
    if (answer === 'resist') { this.skillSay(host, SELL.resistLine, 2.6); this.teaseCut(SELL.resistMp); return; }
    const run = this.save.currentRun;
    run.soldStairs = true;
    this.skillSay(host, answer === 'timeout' ? SELL.timeoutLine : SELL.acceptLine, 3);
    for (const a of this.companionsAwake?.() ?? []) this.companionKegareAdd?.(a.adv.companion, SELL.kegare, '勇者さまが、居場所を話してしまった');
    this.emit('log', 'girlNote', { text: `${host.name}に、話してしまった。……次の階では、女の子たちが階段で待ちかまえている` });
    this.later?.(0.6, () => {
      if (!this.exp.units.includes(host)) return;
      this.startSoloScene([host], { skillId: null, skillName: '話したごほうび', kind: 'skill' });
    });
  },

  /** 階の始め（exploration.startFloor から）：話してしまった階段で待ちかまえる・飼い主のあいさつ */
  teaseFloorStart() {
    const run = this.save.currentRun;
    if (!run) return;
    const ex = this.exp;
    const st = ex.map?.stairs;
    if (run.soldStairs && st) {
      run.soldStairs = false;
      const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.shore && !ENEMIES_BY_ID[u.speciesId]?.boss)
        .sort((a, b) => chebyshev(a.tx, a.ty, st.x, st.y) - chebyshev(b.tx, b.ty, st.x, st.y)).slice(0, SELL.ambush);
      for (const u of girls) {
        const p = ex.freeNear(st.x, st.y);
        if (p) u.moveTo(p.x, p.y);
        u.ambushPounce = true;
        u.stairsGuard = true;
      }
      if (girls.length) this.emit('log', 'girlNote', { text: `話してしまった……${girls.length} 人が、${ex.bossGate ? '階段の出る所' : '階段'}のまわりで待ちかまえている` });
    }
    const kb = run.keptBy;
    const owner = kb && ex.units.find((u) => u.kind === 'enemy' && u.speciesId === kb.id && u.hp > 0);
    if (owner) this.later?.(0.8, () => { if (ex.units.includes(owner)) this.skillSay(owner, pick(KEPT.kept), 2.6); });
  },

  // ---------- 剣を握る手が止まる（combatHero.heroAttack から）。止まったら true ----------
  pleaStop(enemy) {
    if (!enemy || enemy.kind !== 'enemy' || this.bound || ENEMIES_BY_ID[enemy.speciesId]?.boss) return false;
    if (enemy.hp > enemy.maxHp * PLEA.hpAt) return false;   // 倒されそうになってから、甘える（「わたしを倒したら……」）
    const turn = this.exp.turnCount ?? 0;
    if ((enemy.pleaUntil ?? -1) > turn) return false;
    let ch = PLEA.chance * (PLEA.sweet.includes(enemy.speciesId) ? PLEA.sweetMul : 1);
    if (this.hs.mp <= this.hs.maxMp * PLEA.lowMpAt) ch += PLEA.lowMpAdd;
    if (!(Math.random() < ch)) return false;
    enemy.pleaUntil = turn + PLEA.cdTurns;
    this.skillSay(enemy, pick(PLEA.lines), 2.2);
    this.teaseCut(PLEA.mp, { delay: 0.3 });
    this.emit('log', 'girlNote', { text: `${enemy.name}に甘えられて、剣を握る手が止まった` });
    return true;
  },

  // ---------- 目的を忘れさせる（combatEnemy.onStageEndBody から） ----------
  forgetHit(e) {
    if (this.exp.map?.dreamMap || !FORGET.girls.includes(e?.speciesId) || this.defeated || this.exp.arena || !(Math.random() < FORGET.chance)) return false;
    const ex = this.exp;
    const m = ex.map;
    const hero = ex.hero;
    let n = 0;
    for (let i = 0; i < m.explored.length; i++) {
      if (!m.explored[i]) continue;
      const x = i % m.w;
      const y = (i - x) / m.w;
      if (chebyshev(x, y, hero.tx, hero.ty) <= FORGET.keepRange || Math.random() >= FORGET.forget) continue;
      m.explored[i] = 0;
      n += 1;
    }
    const st = m.stairs;
    let stairs = false;
    if (st && ex.night?.exit !== 'lamp' && chebyshev(st.x, st.y, hero.tx, hero.ty) > FORGET.keepRange) {
      m.explored[st.y * m.w + st.x] = 0;
      stairs = Boolean(ex.stairsRevealed);
      ex.stairsRevealed = false;
      ex.stairsForgetUntil = (ex.floorTurns?.() ?? 0) + FORGET.forgetTurns;
    }
    this.skillSay(e, pick(FORGET.lines), 2.8);
    const hb = this.body(hero);
    this.fx({ type: 'swirl', x: hb.x, y: this.head(hero).y - 10, shapes: ['heart', 'bubble'], colors: [this.theme(e).main, '#ffd6ec'], count: 14, r0: 60, r1: 6, turns: 1.2, life: 1.2, size: [3, 6] });
    this.fx({ type: 'callout', se: ['thoughtDrift', 1.1], delay: 0.2, x: hb.x, y: this.head(hero).y - 80, text: `頭が、とろける……（マップの記憶が溶けた${stairs ? '・階段の場所も' : ''}）`, color: this.theme(e).main, size: 18, life: 2.2 });
    this.emit('log', 'girlNote', { text: `${e.name}の香りで、頭がとろけた。マップの記憶が、${n} マスぶん溶けた${stairs ? '（階段の場所も、忘れた）' : ''}` });
    return true;
  },

  /** 階段で待ちかまえていた子に、見つかった（1 つの階で 1 回） */
  stairsGuardTurn() {
    const g = this.exp.units.find((u) => u.stairsGuard && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, this.exp.hero.tx, this.exp.hero.ty) <= 4);
    if (!g) return false;
    for (const u of this.exp.units) u.stairsGuard = false;
    g.noticed = true;
    this.skillSay(g, pick(SELL.ambushLine), 2.6);
    return true;
  },

  /** 毎ターンの終わり（combat.endTurn から） */
  teaseTurn() {
    this.sukiTurn();
    this.earnestTurn();
    this.overwriteTurn();
    this.stairsGuardTurn();
    if (!this.keptTurn() && !this.pledgeTurn() && !this.sellTurn()) this.dealTurn();   // 選択肢は、1 ターンに 1 つ
  }
};
