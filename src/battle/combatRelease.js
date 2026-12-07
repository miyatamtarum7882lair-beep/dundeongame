// File: src/battle/combatRelease.js
// Combat のメソッド群：暴発のつくり直し（2026-11-22）。台詞は data/burstRelease.js、数値は balance.js の burst.habit・burst.release
//   ・負けぐせ（永続。その子ごと）：その子に暴発させられるたびに +1（max まで）。増えるほど、その子の前では
//       暴発しやすく（必要な濃さが下がり、確率が上がる）・その子の技で吸われやすい。次に会うと「また握手しよ？」
//   ・暴発させる子（B.girls.<子>.burstAim）：その子の軽い技（握手・ぺろっ・指一本）で、低い濃さから暴発させる。
//       経験値が濃いと、その技を狙ってくる（合図の台詞と「暴発させる気だ……！」）
//   ・出しきりの誘い（専用イベント）：暴発のあと、使い残した濃さが残っているあいだに、暴発させた子（いなければ近くの子）が寄ってきて誘う。
//       断らない・黙っていると、その子のシーン（kind: 'release'）。3 回焦らし直して残りに上乗せし、最後のドレインは特大
import { SKILL_DEFS } from '../data/skills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { BURST_AIM, RELEASE_LINES } from '../data/burstRelease.js';

const pickOf = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);

export const releaseMethods = {
  /** その子の負けぐせ（永続） */
  burstHabitOf(speciesId) {
    return Math.max(0, this.p?.burstHabit?.[speciesId] ?? 0);
  },

  /** 暴発させられた：その子の負けぐせ +1（お試し・闘技場では数えない） */
  addBurstHabit(u) {
    const H = this.B.burst.habit;
    if (!u || this.save.sandboxBackup || this.exp?.arena) return 0;
    this.p.burstHabit ??= {};
    const n = Math.min(H.max, this.burstHabitOf(u.speciesId) + 1);
    this.p.burstHabit[u.speciesId] = n;
    const hb = this.body(this.exp.hero);
    this.emit('se', { id: 'girlMock', gain: 0.95, params: { k: 0.9 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 1.1, x: hb.x, y: this.head(this.exp.hero).y - 130, text: `負けぐせ ${'♥'.repeat(n)}${'♡'.repeat(Math.max(0, H.max - n))}`, color: '#ff4fa3', size: 22, life: 2.2, wobble: 0.06 });
    this.emit('log', 'girlNote', { text: `${u.name}への負けぐせが、ついてしまった（${n}/${H.max}）……${u.name}の前では、出ちゃいやすい` });
    return n;
  },

  /** 負けぐせのぶん、その子の技で吸われやすい（girlDrainMul から） */
  burstHabitDrainMul(e) {
    if (!e || e.kind !== 'enemy') return 1;
    return 1 + this.B.burst.habit.drainPer * this.burstHabitOf(e.speciesId);
  },

  /**
   * この技で暴発するときの、必要な濃さ（倍率）と確率。暴発させる子の技なら低い濃さから、負けぐせが多いほど起きやすい
   * @returns {{ minMul: number, chance: number, aim: boolean }|null} 暴発の起きない技なら null
   */
  burstOddsOf(hitter, skillId) {
    const P = this.B.burst;
    const H = P.habit;
    const aim = this.B.girls?.[hitter?.speciesId]?.burstAim;
    const aimed = Boolean(aim?.skills?.includes(skillId));
    if (!aimed && SKILL_DEFS[skillId]?.category !== 'attack') return null;
    const n = this.burstHabitOf(hitter?.speciesId);
    const base = aimed ? aim.minMul : P.minMul;
    return {
      minMul: Math.max(H.floorMul, base / (1 + H.minPer * n)),
      chance: Math.min(H.chanceMax, (aimed ? aim.chance : P.chance) + H.chancePer * n),
      aim: aimed
    };
  },

  /** 暴発させる子は、経験値が濃いと、その技を狙ってくる（enemyActions の重み）。はじめに一度、合図 */
  burstAimWeights(e, actions, dist) {
    const aim = this.B.girls?.[e.speciesId]?.burstAim;
    if (!aim || dist > 1 || this.bound) return;
    const odds = this.burstOddsOf(e, aim.skills[0]);
    if (!odds || this.densityExpMul() < odds.minMul) return;
    for (const a of actions) if (aim.skills.includes(a.skillId)) a.weight *= aim.weightMul;
    if (e.burstHinted === this.floorKey()) return;
    e.burstHinted = this.floorKey();
    const L = BURST_AIM[e.speciesId];
    if (L?.hint) this.speak(e, L.hint);
    const h = this.head(e);
    this.fx({ type: 'callout', delay: 0.5, x: h.x, y: h.y - 46, text: '暴発させる気だ……！', color: '#ff6fb5', size: 18, life: 1.8, wobble: 0.1 });
    this.emit('log', 'girlNote', { text: `${e.name}が、軽く触れて暴発させようとしている……（経験値が濃いと、${e.name}の${this.skillLabel(aim.skills[0], e)}で出ちゃう）` });
  },

  /** 暴発した（tryBurst から）：負けぐせ、その子の一言、出しきりの誘いの予約 */
  afterBurst(hitter) {
    this.addBurstHabit(hitter);
    const L = BURST_AIM[hitter.speciesId];
    if (L?.mock) this.later(1.6, () => { if (this.exp.units.includes(hitter)) this.speak(hitter, L.mock); });
    const R = this.B.burst.release;
    this.save.currentRun.releaseInvite = { host: hitter.id, left: R.inviteTurns };
  },

  /** 負けぐせのある子に見つかった：「また握手しよ？」（その階で一度。burstMock の代わりに、その子の誘い） */
  burstHabitGreet(e) {
    const L = BURST_AIM[e.speciesId];
    if (!L?.again || !this.burstHabitOf(e.speciesId) || e.habitGreeted) return;
    e.habitGreeted = true;
    this.speak(e, pickOf(L.again));
  },

  /** 主人公のターンの終わり：出しきりの誘い（暴発のあと、余韻が明けて、濃さが残っていれば） */
  releaseTurn() {
    const run = this.save.currentRun;
    const inv = run.releaseInvite;
    for (const u of this.exp.units) {
      if (u.kind === 'enemy' && u.hp > 0 && this.exp.map.isVisible?.(u.tx, u.ty) && chebyshev(u.tx, u.ty, this.exp.hero.tx, this.exp.hero.ty) <= 4) this.burstHabitGreet(u);
    }
    if (!inv) return;
    const R = this.B.burst.release;
    if (this.expDensity() < R.minDensity) { run.releaseInvite = null; return; }
    if (this.bound || this.solo || this.choice || this.encore || this.defeated || this.climax.isClimax() || (run.afterglowTurns ?? 0) > 0) return;
    inv.left -= 1;
    if (inv.left < 0) { run.releaseInvite = null; return; }
    const host = this.releaseHost(inv);
    if (!host) return;
    run.releaseInvite = null;   // 誘いは一度だけ
    if (!this.releaseOffer(host)) run.releaseInvite = { ...inv };   // 選択肢が出せなかった（ほかの演出の最中）：次のターンに、もう一度
  },

  /** 誘う子：暴発させた子（いれば）。いなければ、近くの、誘いの台詞のある子 */
  releaseHost(inv) {
    const R = this.B.burst.release;
    const hero = this.exp.hero;
    const ok = (u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && RELEASE_LINES[u.speciesId] && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= R.hostDist;
    const first = this.exp.units.find((u) => u.id === inv.host && ok(u));
    if (first) return first;
    return this.exp.units.filter(ok).sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0] ?? null;
  },

  /** 寄ってきて、誘う（選択肢）。出せたら true */
  releaseOffer(host) {
    const hero = this.exp.hero;
    if (!this.stage.canStart('choice')) return false;   // ほかの演出の最中は、次のターンに
    if (chebyshev(host.tx, host.ty, hero.tx, hero.ty) > 1) {
      const spot = this.defeatJoinSpot?.(host);
      if (spot) {
        const from = this.body(host);
        host.moveTo(spot.x, spot.y);
        const to = this.body(host);
        this.fx({ type: 'flow', from: { x: from.x, y: from.y - 20 }, to: { x: to.x, y: to.y - 20 }, shapes: ['heart', 'dot'], colors: [this.theme(host).main, '#ffd6ec'], count: 14, size: [4, 8], life: 0.45, glow: true });
      }
    }
    host.setDir?.(hero.tx - host.tx, hero.ty - host.ty);
    host.choiceCooldown = 0;
    this.emit('log', 'girlNote', { text: `${host.name}が、使い残した経験値に気づいて、寄ってきた……「出しきりの誘い」` });
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '出しきりの誘い', color: '#ff4fa3', size: 30, wobble: 0.08, life: 2.0 });
    this.emit('se', { id: 'temptPrelude', tx: host.tx, ty: host.ty });
    return this.offerChoice(host, 'releaseAsk', (res) => this.releaseAnswer(host, res));
  },

  /** 誘いの答え：断れば終わり（濃さは残ったまま）。断らなければ、出しきりのシーンへ */
  releaseAnswer(host, { answer }) {
    if (!this.exp.units.includes(host)) return;
    const L = RELEASE_LINES[host.speciesId];
    if (answer === 'resist') {
      if (L?.resistLine) this.speak(host, L.resistLine);
      this.emit('log', 'girlNote', { text: `出しきりの誘いを、こらえた（濃さは、残ったまま）` });
      return;
    }
    if (L) this.speak(host, answer === 'timeout' ? L.timeoutLine : L.acceptLine);
    this.later(0.6, () => {
      if (!this.exp.units.includes(host)) return;
      if (!this.startSoloScene([host], { skillId: null, skillName: '出しきりの誘い', kind: 'release' })) this.emit('log', 'girlNote', { text: '……誘いは、立ち消えになった' });
    });
  }
};
