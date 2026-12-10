// File: src/battle/combatLewdAlly.js
// Combat のメソッド群：エロ味方（2026-12-10。data/lewdAllies.js・数値は balance.lewdAllies・docs/lewd-allies.md）
//   冒険者のしくみ（kind 'adventurer'・adv.lewdAlly = 子の ID）で、主人公のそばについて歩く。女の子には狙われない（あちら側だから）。
//   戦いでは助けない。連れていくと損しかない：
//     ・そばで誘惑する（胸を当てる・ささやく・敵の子と組む・捕まったら後ろから押さえる）。我慢は削るが、自分では果てさせない（生殺し）
//     ・その子の誘い（選択肢）：メイドのお世話・ギャルの胸・チャイナのマッサージ。受けると我慢が少し戻るかわりに、印が重なる
//       （甘やかされ・敏感・ほぐれ：吸われる量が増える。ほぐれは振りほどきにくく）。メイドは「帰りましょう」で、冒険をあきらめさせる
//     ・ギャルの感度の魔法：勝手に敏感にする（耳が弱い・耳なめの魔法）
//     ・敵の女の子とのこすり合わせ（特別な演出）：その子が大きく強くなる。ステージごとの相性のいい子とは、組み合わせ技も
//   誘惑するたびに、その子のウェブに点が入り、冒険をまたいで育つ（育つほど、拠点が浸食される。data/lewdAllies.js の INVASION）
import { chebyshev } from '../dungeon/gridMath.js';
import {
  LEWD_ALLIES, LEWD_ALLY_IDS, ALLY_AFFINITY, availableLewdAllies, lewdAllyState, lewdWebAdd, lewdWebFx, invasionOf
} from '../data/lewdAllies.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { enemyLevelUp } from './enemyStats.js';
import { weakMul } from './weakness.js';

const LB = (c) => c.B.lewdAllies ?? {};
const pick = (a) => a?.[Math.floor(Math.random() * a.length)];
const SIGN_ASK = { maidAlly: 'allyCareAsk', gyaruAlly: 'allyBustAsk', chinaAlly: 'allyMassageAsk' };
const SIGN_CFG = { maidAlly: 'maid', gyaruAlly: 'gyaru', chinaAlly: 'china' };
const STACK_OF = { maidAlly: 'doting', gyaruAlly: 'sense', chinaAlly: 'relax' };
/** 行い → ウェブの枝 */
const BRANCH_OF = {
  maidAlly: { press: 'care', whisper: 'doting', collude: 'doting', sign: 'care', home: 'doting', rub: 'rub' },
  gyaruAlly: { press: 'bust', whisper: 'sense', collude: 'bust', sign: 'bust', magic: 'sense', rub: 'rub' },
  chinaAlly: { press: 'massage', whisper: 'tease', collude: 'tease', sign: 'massage', taunt: 'tease', rub: 'rub' }
};
// こすり合わせの見せ方（部位ごと）
const RUB_LOOK = {
  mouth: { verb: 'キス', texts: ['ちゅっ♡', 'ちゅぅ…♡', 'れろ…♡'], shapes: ['lips', 'heart'] },
  bust: { verb: '胸の押し付け合い', texts: ['むにゅ♡', 'ぎゅむっ♡', 'ぽよん♡'], shapes: ['heart', 'bubble'] },
  hip: { verb: 'お尻のこすり合わせ', texts: ['すりすり♡', 'むちっ♡', 'ぐりぐり♡'], shapes: ['heart', 'petal'] },
  foot: { verb: '脚の絡め合い', texts: ['すりっ♡', 'きゅっ♡', 'すりすり…♡'], shapes: ['heart', 'ribbon'] },
  hand: { verb: 'ほぐしっこ', texts: ['もみもみ♡', 'ぎゅっ♡', 'なでなで♡'], shapes: ['heart', 'star'] }
};
const bindSkillOf = (u) => (ENEMIES_BY_ID[u?.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]) ?? null;

export const lewdAllyMethods = {
  // ================= 状態 =================
  /** この冒険に、ついてきている子 { id: 状態 } */
  lewdRuns() {
    const r = this.save.currentRun?.lewdAllies ?? {};
    return Object.fromEntries(Object.entries(r).filter(([, s]) => s?.status === 'ACTIVE'));
  },
  lewdRun(id) {
    const s = this.save.currentRun?.lewdAllies?.[id];
    return s?.status === 'ACTIVE' ? s : null;
  },
  /** 階にいる、エロ味方 */
  lewdAllyUnits() {
    return this.exp?.units?.filter((u) => u.kind === 'adventurer' && u.adv?.lewdAlly) ?? [];
  },
  lewdAllyUnit(id) {
    return this.lewdAllyUnits().find((u) => u.adv.lewdAlly === id) ?? null;
  },
  lewdFx(id) {
    return lewdWebFx(this.p, id, this.B);
  },
  /** 冒険の中の印（甘やかされ・敏感・ほぐれ） */
  lewdStacks() {
    const run = this.save.currentRun;
    run.lewdStacks ??= { doting: 0, sense: 0, relax: 0 };
    return run.lewdStacks;
  },
  lewdSay(a, key) {
    const id = a?.adv?.lewdAlly;
    const line = pick(LEWD_ALLIES[id]?.lines?.[key]);
    if (line && a) this.speak(a, line, { bubble: this.exp.map.isVisible(a.tx, a.ty) });
    return line;
  },

  /** 印のぶん、吸われる量が増える（combatWeakness.weakDrainMul から） */
  lewdDrainMul() {
    const st = this.save.currentRun?.lewdStacks;
    if (!st) return 1;
    const S = LB(this).sign ?? {};
    let m = 1;
    for (const id of LEWD_ALLY_IDS) {
      const n = st[STACK_OF[id]] ?? 0;
      if (n <= 0) continue;
      const per = (S[SIGN_CFG[id]]?.drain ?? 0.04) + (this.lewdFx(id).stackDrain ?? 0);
      m *= 1 + n * per;
    }
    return m;
  },
  /** ほぐれのぶん、振りほどくのに要る回数が増える（combatBind.getRequiredClicks から） */
  lewdEscapeAdd() {
    const n = this.save.currentRun?.lewdStacks?.relax ?? 0;
    if (n <= 0) return 0;
    const per = (LB(this).sign?.china?.escape ?? 1) + (this.lewdFx('chinaAlly').escapePer ?? 0);
    return Math.round(n * per);
  },
  /** 印を足す（上限まで） */
  lewdStackAdd(id, n = 1) {
    const st = this.lewdStacks();
    const key = STACK_OF[id];
    const max = (LB(this).sign?.max ?? 5) + (this.lewdFx(id).stackMax ?? 0);
    const before = st[key] ?? 0;
    st[key] = Math.min(max, before + n);
    return st[key] - before;
  },

  // ================= 冒険の始まり・階の始まり・終わり =================
  /** 冒険に入る（main.enterStage）：連れていく子が、ついてくる。戻り値：ついてきた子の ID */
  lewdAllyStartRun() {
    const run = this.save.currentRun;
    run.lewdAllies = {};
    run.lewdStacks = { doting: 0, sense: 0, relax: 0 };
    run.lewdInvasionDone = false;
    const p = this.p;
    const went = [];
    for (const id of availableLewdAllies(p)) {
      const s = lewdAllyState(p, id);
      if (!s.met || !s.join) continue;
      run.lewdAllies[id] = { status: 'ACTIVE', t: 0, signT: 0, magicT: 0 };
      s.runs += 1;
      const start = this.lewdFx(id).startStack ?? 0;
      if (start > 0) this.lewdStackAdd(id, start);
      went.push(id);
    }
    return went;
  },

  /** 冒険の始まりに、拠点の浸食がかかる（連れていかなくても。1 回だけ） */
  lewdInvasionStart() {
    const run = this.save.currentRun;
    if (run.lewdInvasionDone) return null;
    run.lewdInvasionDone = true;
    const inv = invasionOf(this.p, this.B);
    if (!inv.lv) return null;
    const f = inv.fx ?? {};
    const hs = this.hs;
    if (f.startMpPct) hs.mp = Math.max(1, Math.round(hs.mp - hs.maxMp * f.startMpPct));
    if (f.startDensity) this.addDensity?.(f.startDensity);
    if (f.startTempt) this.handleEvents?.(this.conditions.addStatus('tempted', f.startTempt), null, null);
    this.emit('log', 'girlNote', { text: `拠点の浸食「${inv.name}」：${inv.desc}` });
    return inv;
  },

  /** 階の始まり（exploration.startFloor）：ついてきた子が、主人公のとなりに出る・相性のいい子を呼ぶ・メイドの「帰りましょう」 */
  lewdAllyFloorStart() {
    const ex = this.exp;
    if (ex.base || ex.arena || !ex.hero) return [];
    this.lewdInvasionStart();
    const inv = invasionOf(this.p, this.B);
    if (inv.fx?.girlBoost) for (const u of ex.units) if (u.kind === 'enemy') u.girlBoost = (u.girlBoost ?? 1) * inv.fx.girlBoost;
    const out = [];
    for (const id of Object.keys(this.lewdRuns())) {
      const spot = ex.freeNear(ex.hero.tx, ex.hero.ty);
      if (!spot || (spot.x === ex.hero.tx && spot.y === ex.hero.ty)) continue;
      const a = this.lewdAllySpawn(id, spot.x, spot.y);
      if (!a) continue;
      out.push(a);
      const s = this.lewdRun(id);
      s.rub = null; s.rubTarget = null; s.boundSeen = null;
      if (Math.random() < 0.6) this.later(0.9 + out.length * 0.7, () => { if (ex.units.includes(a)) this.lewdSay(a, 'floor'); });
      this.lewdCallAffinity(a);
    }
    const maid = out.find((a) => a.adv.lewdAlly === 'maidAlly');
    if (maid && (ex.floor ?? 1) >= 2) this.later(2.4, () => { if (ex.units.includes(maid)) this.lewdHomeAsk(maid); });
    return out;
  },

  lewdAllySpawn(id, x, y) {
    const C = LEWD_ALLIES[id];
    const def = { id, name: C.name, sex: 'girl', rank: 'companion', vigor: 1, lewdAlly: true };
    const a = this.exp.spawnAdventurer(def, x, y);
    if (!a) return null;
    a.spriteId = C.spriteId;
    a.color = C.color;
    a.adv.lewdAlly = id;
    a.adv.met = true;
    a.setDir?.(0, 1);
    return a;
  },

  /** 冒険の終わり（拠点に戻る）。戻り値：ついてきていた子の ID */
  lewdAllySettle() {
    const run = this.save.currentRun;
    const went = Object.keys(run?.lewdAllies ?? {});
    if (run) { run.lewdAllies = {}; run.lewdStacks = { doting: 0, sense: 0, relax: 0 }; }
    // 拠点の浸食：残っている仲間が、少しずつ染まる
    const inv = invasionOf(this.p, this.B);
    const k = inv.fx?.kegare ?? 0;
    if (k > 0) for (const [cid, c] of Object.entries(this.p.companions ?? {})) if (c && !c.lost && cid) c.kegare = Math.min(100, (c.kegare ?? 0) + k);
    return went;
  },

  /** 相性のいい子が、この階にいなければ、ときどき呼んでくる */
  lewdCallAffinity(a) {
    const ex = this.exp;
    const aff = ALLY_AFFINITY[a.adv.lewdAlly]?.[this.save.currentRun?.stageId];
    if (!aff || !ENEMIES_BY_ID[aff.girl]) return null;
    if (ex.units.some((u) => u.kind === 'enemy' && u.speciesId === aff.girl)) return null;
    if (Math.random() >= (LB(this).affinity?.callChance ?? 0.35)) return null;
    const hero = ex.hero;
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(Math.random() * ex.map.w);
      const y = Math.floor(Math.random() * ex.map.h);
      const d = chebyshev(x, y, hero.tx, hero.ty);
      if (d < 6 || d > 14 || !ex.map.isWalkable(x, y) || ex.unitAt(x, y)) continue;
      const e = ex.spawnEnemy(aff.girl, x, y);
      if (!e) continue;
      this.later(1.6, () => { if (ex.units.includes(a)) this.speak(a, `${e.name}ちゃ〜ん、こっちこっち♡`, { bubble: true }); });
      this.emit('log', 'girlNote', { text: `${a.name}が、なかよしの${e.name}を呼んだ（この階のどこかにいる。そろうと、組み合わせ技「${aff.name}」）` });
      return e;
    }
    return null;
  },

  // ================= 番ごと（exploration.adventurersAct） =================
  lewdAllyTurn(a, skip = null) {
    const ex = this.exp;
    const hero = ex.hero;
    const id = a.adv.lewdAlly;
    const s = this.lewdRun(id);
    if (!s || !hero) return;
    const L = LB(this);
    const fx = this.lewdFx(id);
    const turn = ex.turnCount ?? 0;
    s.t = (s.t ?? 0) + 1;
    s.signT = (s.signT ?? 0) + 1;
    s.magicT = (s.magicT ?? 0) + 1;
    if (s.rubCd > 0) s.rubCd -= 1;
    if (s.comboCd > 0) s.comboCd -= 1;
    // こすり合わせの最中：その場で
    if (s.rub) { this.lewdRubTick(a, s, fx); return; }
    if (!this.lewdCanTease()) { this.lewdFollow(a, skip); return; }
    const d = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.hiding && !u.allyRub && ex.map.isVisible(u.tx, u.ty))
      .sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty));
    // 相性のいい子と、組み合わせ技
    if (this.lewdComboTry(a, s, fx, girls)) return;
    // ギャルちゃん：感度の魔法（勝手にかかる）
    if (id === 'gyaruAlly' && s.magicT >= Math.max(2, (L.sign?.gyaru?.magicEvery ?? 7) - (fx.signCut ?? 0)) && d <= 3) {
      s.magicT = 0;
      this.lewdMagic(a, fx);
      if (d <= 1) return;
    }
    const every = Math.max(1, (L.every ?? 4) - (fx.everyCut ?? 0));
    if (s.t >= every) {
      let act = null;
      // その子の誘い（選択肢）：となりにいるとき
      if (d <= 1 && s.signT >= Math.max(3, (L.sign?.every ?? 9) - (fx.signCut ?? 0)) && this.lewdSignAsk(a)) { s.signT = 0; act = 'sign'; }
      // 敵の女の子とこすり合わせに行く
      if (!act && !(s.rubCd > 0) && !s.rubTarget) {
        const R = L.rub ?? {};
        const aff = ALLY_AFFINITY[id]?.[this.save.currentRun?.stageId];
        const range = (R.range ?? 6) + (fx.rubRange ?? 0);
        const cand = girls.filter((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) <= range && this.lewdRubOk(u));
        const target = cand.find((u) => u.speciesId === aff?.girl) ?? cand[0];
        if (target && Math.random() < Math.min(0.95, (R.chance ?? 0.35) * (fx.rubChance ?? 1) * (target.speciesId === aff?.girl ? 2 : 1))) {
          s.rubTarget = target.id;
          act = 'rubGo';
          this.lewdSay(a, 'rubStart');
        }
      }
      if (!act && girls.length && Math.random() < (L.collude?.chance ?? 0.4)) act = this.lewdCollude(a, girls, fx) ? 'collude' : null;
      if (!act && d <= 1) act = this.lewdPress(a, girls, fx) ? 'press' : null;
      if (!act && d <= (L.whisper?.range ?? 2)) act = this.lewdWhisper(a, girls, fx) ? 'whisper' : null;
      if (act) {
        s.t = 0;
        if (act !== 'rubGo') this.lewdWebPoint(a, { [BRANCH_OF[id][act]]: 1 });
        if (act !== 'rubGo' && (d <= 1 || a === skip)) return;
      }
    }
    // こすり合わせの相手のところへ
    if (s.rubTarget != null) {
      const g = ex.units.find((u) => u.id === s.rubTarget);
      if (!g || g.hp <= 0 || !this.lewdRubOk(g)) s.rubTarget = null;
      else if (chebyshev(a.tx, a.ty, g.tx, g.ty) <= 1) { this.lewdRubStart(a, s, g, fx); return; }
      else { ex.stepTowardUnit(a, g); return; }
    }
    this.lewdFollow(a, skip, turn, s);
  },

  /** 主人公について歩く */
  lewdFollow(a, skip, turn = this.exp.turnCount ?? 0, s = this.lewdRun(a.adv.lewdAlly)) {
    const hero = this.exp.hero;
    if (a === skip) return;
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) { this.exp.stepTowardUnit(a, hero); return; }
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    if (s && Math.random() < 0.12 && turn - (s.idleTurn ?? -99) >= 8) { s.idleTurn = turn; this.lewdSay(a, 'idle'); }
  },

  /** 誘惑できるときか（主人公が捕まっている・果てている・シーンの最中・負けた・選択肢の最中は、しない） */
  lewdCanTease() {
    return !this.defeated && !this.bound && !this.solo && !this.encore && !this.choice && !this.climax?.isClimax?.() && !this.exp.defeatSeq;
  },

  /**
   * 我慢を削る（吸わない。消えるだけ）。自分では果てさせない：minMpPct までしか削らない（生殺し）
   *   戻り値 { mp, edge }：edge は、ぎりぎりで止めた
   */
  lewdErode(amount, { delay = 0.4 } = {}) {
    const hs = this.hs;
    const floor = Math.max(1, Math.round(hs.maxMp * (LB(this).minMpPct ?? 0.02)));
    const want = Math.max(0, Math.round(amount));
    const room = Math.max(0, hs.mp - floor);
    const mp = Math.min(want, room);
    const hero = this.exp.hero;
    if (mp > 0) {
      hs.mp -= mp;
      const hb = this.body(hero);
      this.fx({ type: 'damage', delay, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${mp}`, style: 'mp' });
      this.emit('drainPulse', { strength: 0.35 });
    }
    return { mp, edge: want > room };
  },

  /** 我慢を戻す（誘いを受けたときの、えさ） */
  lewdHeal(pct) {
    const hs = this.hs;
    const add = Math.max(0, Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * pct)));
    if (add <= 0) return 0;
    hs.mp += add;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 30, text: `我慢 +${add}`, style: 'heal' });
    return add;
  },

  /** 胸を当てる（わざとらしく） */
  lewdPress(a, girls, fx) {
    const L = LB(this);
    const C = LEWD_ALLIES[a.adv.lewdAlly];
    const s = this.lewdRun(a.adv.lewdAlly);
    const hero = this.exp.hero;
    const pout = s?.pout > 0 ? 1.5 : 1;
    if (s?.pout > 0) s.pout -= 1;
    const mul = (fx.pressMul ?? 1) * (fx.allMul ?? 1) * pout;
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'skinship' });
    const ab = this.body(a);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'burst', x: (ab.x + hb.x) / 2, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: [C.ring, C.glow, '#ffffff'], count: 14, speed: [30, 90], size: [4, 8], life: 0.9, gravity: -30, glow: true });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 96, text: pout > 1 ? '（すねたぶん、もっと強く……むにゅうっ）' : '（むにゅ……っ♡ 腕に、やわらかいのが……）', color: C.color, size: 17, life: 1.5, rise: 8 });
    this.emit('se', { id: 'muchiPress', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('charmGlimpse', { speciesId: a.adv.lewdAlly, attr: 'bust', kind: 'glimpse', tx: a.tx, ty: a.ty });
    const r = this.lewdErode(this.hs.maxMp * (L.press?.mpPct ?? 0.05) * mul);
    if (L.press?.density) this.addDensity?.(L.press.density);
    this.later(0.35, () => { if (this.exp.units.includes(a)) this.lewdSay(a, r.edge ? 'pressEdge' : 'press'); });
    this.emit('log', 'girlNote', { text: `${C.name}が、わざとらしく胸を当ててきた（我慢 -${r.mp}${r.edge ? '・ぎりぎりで止められた' : ''}）` });
    return true;
  },

  /** 耳元でささやく（ギャルちゃんは耳なめの魔法・チャイナは耳なめ） */
  lewdWhisper(a, girls, fx) {
    const L = LB(this);
    const W = L.whisper ?? {};
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const lick = id === 'gyaruAlly' && fx.earLick;
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.fx({ type: 'flow', from: this.head(a), to: { x: hb.x, y: hy - 4 }, shapes: lick ? ['lips', 'heartLine'] : ['heartLine', 'dot'], colors: [C.ring, C.glow], count: 10, life: 0.6, spanSec: 0.4, arc: 20, size: [3, 6], glow: true });
    this.emit('se', { id: lick ? 'kissLayer' : 'whisperPosho', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
    this.emit('charmGlimpse', { speciesId: id, attr: 'mouth', kind: 'glimpse', tx: a.tx, ty: a.ty });
    const lickMul = lick ? 1.5 * weakMul(this.p, 'ear') : 1;
    const r = this.lewdErode(this.hs.maxMp * (W.mpPct ?? 0.03) * (fx.whisperMul ?? 1) * (fx.allMul ?? 1) * lickMul);
    const turns = (W.temptTurns ?? 1) + (fx.temptAdd ?? 0);
    if (turns > 0) this.handleEvents?.(this.conditions.addStatus('tempted', turns), null, null);
    const voice = Math.random() < 0.35;
    this.later(0.2, () => { if (this.exp.units.includes(a)) this.lewdSay(a, lick ? 'earLick' : voice ? 'voice' : 'whisper'); });
    if (voice) this.addDensity?.((L.press?.density ?? 6));
    this.emit('log', 'girlNote', { text: `${C.name}が、${lick ? '魔法で耳をなめてくる' : '耳元でささやいてくる'}（我慢 -${r.mp}・ぼうっとする ${turns} ターン）` });
    return true;
  },

  /** 女の子と組む：羽交い締め・呼び寄せ・弱点を教える */
  lewdCollude(a, girls, fx) {
    const ex = this.exp;
    const hero = ex.hero;
    const L = LB(this);
    const C0 = L.collude ?? {};
    const C = LEWD_ALLIES[a.adv.lewdAlly];
    const near = girls[0];
    const dHero = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    const nearD = near ? chebyshev(near.tx, near.ty, hero.tx, hero.ty) : 99;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    // 羽交い締め（チャイナのウェブ）：女の子がすぐそば・自分は主人公のとなり
    if (fx.hold && near && nearD <= 2 && dHero <= 1) {
      this.emit('anim', { unit: a, tag: 'skinship' });
      this.handleEvents?.(this.conditions.addStatus('pinned', C0.holdTurns ?? 1), near, null);
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 48, squash: 0.55, color: C.ring, width: 5, alpha: 0.9, life: 0.7 });
      this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 100, text: '（腕をからめ取られて……動けない……）', color: C.color, size: 18, life: 1.6, rise: 8 });
      this.emit('se', { id: 'squeezeHug', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
      this.later(0.3, () => { if (ex.units.includes(a)) this.lewdSay(a, 'hold'); });
      this.emit('log', 'girlNote', { text: `${C.name}に、腕をからめ取られた（${C0.holdTurns ?? 1} ターン動けない。${near.name}が来る）` });
      return true;
    }
    if (!near) return false;
    // 弱点を教える：いちばん近い子が、強くなる
    near.girlBoost = (near.girlBoost ?? 1) * (C0.boostMul ?? 1.1);
    this.showOffPriority = true;
    const nb = this.body(near);
    this.fx({ type: 'flow', from: this.head(a), to: { x: nb.x, y: nb.y - 30 }, shapes: ['heart', 'heartLine'], colors: [C.ring, '#ffffff'], count: 12, life: 0.6, arc: 36, size: [4, 8], glow: true });
    this.emit('se', { id: 'insultGiggle', tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    this.lewdSay(a, 'collude');
    this.emit('log', 'girlNote', { text: `${C.name}が、${near.name}に勇者の弱いところを教えた（${near.name}の吸う量 ×${(C0.boostMul ?? 1.1).toFixed(2)}）` });
    return true;
  },

  // ================= その子の誘い（選択肢） =================
  /** 誘いを出す（となりにいるとき）。戻り値：出せたか */
  lewdSignAsk(a) {
    const id = a.adv.lewdAlly;
    const skillId = SIGN_ASK[id];
    const lines = LEWD_ALLIES[id].lines;
    const key = { maidAlly: 'care', gyaruAlly: 'bust', chinaAlly: 'mass' }[id];
    a.choiceCooldown = 0;
    this.lewdAskPending = { skillId, allyId: id, intro: pick(lines[`${key}Intro`]), acceptLine: pick(lines[`${key}Accept`]), resistLine: pick(lines[`${key}Resist`]), timeoutLine: pick(lines[`${key}Timeout`]) };
    if (!this.offerChoice(a, skillId, (res) => this.lewdSignAnswer(a, res))) { this.lewdAskPending = null; return false; }
    return true;
  },

  /** 選択肢の説明（combatChoice.choiceNotes から） */
  lewdChoiceNotes(a, skillId) {
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const S = LB(this).sign ?? {};
    const st = this.lewdStacks();
    const n = st[STACK_OF[id]] ?? 0;
    if (skillId === 'allyHomeAsk') return { skill: `${C.name}の「もう、帰りましょう」`, resist: 'まだ帰らない（すねる）', accept: 'この冒険をやめて、拠点へ帰る（手に入れた物はそのまま）。自分からあきらめた：堕ち度が上がる', deliberate: null, timeout: '答えないと、まだ冒険を続ける' };
    const extra = { maidAlly: '甘い濃さが上がる', gyaruAlly: 'ぼうっとする・甘い濃さが上がる', chinaAlly: '少しのあいだ動けない' }[id];
    return {
      skill: `${C.name}の${C.sign.label}`,
      resist: id === 'chinaAlly' ? '断る（からかわれて、我慢が少し削れる）' : '断る（すねて、次の誘惑が強くなる）',
      accept: `我慢が ${Math.round((S.heal ?? 0.05) * 100)}% 戻る。かわりに「${C.sign.stackLabel}」が重なる（いま ${n}：この冒険のあいだ、吸われる量が増える${id === 'chinaAlly' ? '・振りほどきにくい' : ''}）・${extra}。自分から甘えた：堕ち度が上がる`,
      deliberate: null,
      timeout: '答えないと、されるがまま（堕ち度は上がらない）'
    };
  },

  /** 誘いの答え。受けた（黙っていた）：我慢が少し戻るかわりに、印が重なる。断った：すねる・からかう */
  lewdSignAnswer(a, { answer }) {
    this.lewdAskPending = null;
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const L = LB(this);
    const S = L.sign ?? {};
    const fx = this.lewdFx(id);
    const s = this.lewdRun(id);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const lines = C.lines;
    const key = { maidAlly: 'care', gyaruAlly: 'bust', chinaAlly: 'mass' }[id];
    if (answer === 'resist') {
      this.speak(a, pick(lines[`${key}Resist`]), { bubble: true });
      if (s) s.pout = 2;
      if (id === 'chinaAlly') this.lewdTaunt(a);
      return;
    }
    this.speak(a, pick(lines[answer === 'timeout' ? `${key}Timeout` : `${key}Accept`]) ?? pick(lines[`${key}Accept`]), { bubble: true });
    const heal = this.lewdHeal(S.heal ?? 0.05);
    const added = this.lewdStackAdd(id, 1 + (fx.stackAdd ?? 0));
    const st = this.lewdStacks();
    const stack = st[STACK_OF[id]];
    this.emit('anim', { unit: a, tag: id === 'gyaruAlly' ? 'skinship' : 'cast' });
    this.fx({ type: 'swirl', x: hb.x, y: hy + 10, shapes: ['heart', 'dot'], colors: [C.ring, C.glow, '#ffffff'], count: 18, r0: 90, r1: 8, turns: 1.1, life: 1.0, size: [3, 7], glow: true });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 120, text: `${C.sign.stackLabel} ${stack}（吸われる量が増える${id === 'chinaAlly' ? '・振りほどきにくい' : ''}）`, color: C.ring, size: 17, life: 2.0, rise: 8 });
    this.emit('se', { id: id === 'chinaAlly' ? 'squeezeHug' : 'muchiPress', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    let extra = '';
    if (id === 'maidAlly') {
      this.addDensity?.((S.maid?.density ?? 10) * (fx.careDensity ?? 1));
      if (fx.buffDelay) for (const c of Object.values(this.save.currentRun?.companions ?? {})) if (c?.status === 'ACTIVE') c.buffT = (c.buffT ?? 0) - fx.buffDelay;
      if (fx.signPin) this.handleEvents?.(this.conditions.addStatus('pinned', fx.signPin), null, null);
      extra = fx.buffDelay ? '・仲間の加護が遅れる' : '';
    } else if (id === 'gyaruAlly') {
      this.addDensity?.(S.gyaru?.bustDensity ?? 12);
      this.handleEvents?.(this.conditions.addStatus('tempted', S.gyaru?.temptTurns ?? 1), null, null);
      if (fx.bustWeak) this.gainWeakness?.('bust', fx.bustWeak);
      this.emit('charmGlimpse', { speciesId: id, attr: 'bust', kind: 'glimpse', tx: a.tx, ty: a.ty });
    } else {
      this.handleEvents?.(this.conditions.addStatus('pinned', (S.china?.pinTurns ?? 1) + (fx.signPin ?? 0)), null, null);
    }
    if (answer === 'accept') this.fallSting?.(0.5);
    this.lewdWebPoint(a, { [BRANCH_OF[id].sign]: 1 + (answer === 'accept' ? 1 : 0) });
    this.emit('log', 'girlNote', { text: `${C.name}の${C.sign.label}を${answer === 'accept' ? '受けた' : '断れなかった'}（我慢 +${heal}・${C.sign.stackLabel} +${added}${extra}）` });
  },

  /** メイドちゃん：「帰りましょう」（受けると、冒険をやめて拠点へ） */
  lewdHomeAsk(a) {
    const fx = this.lewdFx('maidAlly');
    const H = LB(this).home ?? {};
    if (!fx.homeAsk || !this.lewdCanTease()) return false;
    if ((this.lewdStacks().doting ?? 0) < (H.need ?? 2) || Math.random() >= (H.chance ?? 0.5)) return false;
    const lines = LEWD_ALLIES.maidAlly.lines;
    a.choiceCooldown = 0;
    this.lewdAskPending = { skillId: 'allyHomeAsk', allyId: 'maidAlly', intro: pick(lines.homeIntro), acceptLine: pick(lines.homeAccept), resistLine: pick(lines.homeResist), timeoutLine: pick(lines.homeResist) };
    if (!this.offerChoice(a, 'allyHomeAsk', (res) => this.lewdHomeAnswer(a, res))) { this.lewdAskPending = null; return false; }
    return true;
  },
  lewdHomeAnswer(a, { answer }) {
    this.lewdAskPending = null;
    const lines = LEWD_ALLIES.maidAlly.lines;
    if (answer !== 'accept') { this.speak(a, pick(lines.homeResist), { bubble: true }); return; }
    this.speak(a, pick(lines.homeAccept), { bubble: true });
    this.fallSting?.(0.8);
    this.lewdWebPoint(a, { doting: 2 });
    this.emit('log', 'girlNote', { text: `${LEWD_ALLIES.maidAlly.name}に手を引かれて、冒険をやめて帰った` });
    this.later(1.6, () => { if (!this.exp.base) this.exp.retreatToBase?.(); });
  },

  /** ギャルちゃん：感度の魔法（勝手にかかる。敏感 +1・耳が弱い） */
  lewdMagic(a, fx) {
    const C = LEWD_ALLIES.gyaruAlly;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const added = this.lewdStackAdd('gyaruAlly', 1);
    this.emit('anim', { unit: a, tag: 'cast' });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 30, style: 'heart', color: C.ring, sub: C.color, r: 46, life: 1.2, spin: 1 });
    this.fx({ type: 'flow', from: this.head(a), to: { x: hb.x, y: hy }, shapes: ['heart', 'star'], colors: [C.ring, C.color, '#ffffff'], count: 14, life: 0.7, spanSec: 0.5, arc: 40, size: [4, 8], glow: true });
    this.emit('se', { id: 'temptPrelude', tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    this.lewdSay(a, 'magic');
    if (fx.earWeak) this.gainWeakness?.('ear', fx.earWeak);
    const n = this.lewdStacks().sense;
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 118, text: `感度の魔法……敏感 ${n}${fx.earWeak ? '・耳が弱くなる' : ''}`, color: C.ring, size: 17, life: 1.8, rise: 8 });
    this.lewdWebPoint(a, { sense: 1 });
    this.emit('log', 'girlNote', { text: `${C.name}が、感度の魔法をかけてきた（敏感 +${added}：吸われる量が増える${fx.earWeak ? `・耳が弱い +${fx.earWeak}%` : ''}）` });
  },

  /** 黒チャイナ：断った・抵抗したのを、雑にからかう */
  lewdTaunt(a) {
    const fx = this.lewdFx('chinaAlly');
    const r = this.lewdErode(this.hs.maxMp * 0.02 * (fx.tauntMul ?? 1) * (fx.allMul ?? 1), { delay: 0.6 });
    this.later(0.9, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'taunt'); });
    this.lewdWebPoint(a, { tease: 1 });
    this.emit('log', 'girlNote', { text: `${LEWD_ALLIES.chinaAlly.name}に、雑にからかわれた（我慢 -${r.mp}）` });
  },

  /** 敵の子の誘いに答えた（combatChoice.resolveChoice から）：ギャルは「受けちゃえ」、チャイナは断ったのをからかう */
  lewdOnEnemyChoice(enemy, answer) {
    if (enemy?.adv?.lewdAlly) return;
    const g = this.lewdRun('gyaruAlly') && this.lewdAllyUnit('gyaruAlly');
    if (g && answer !== 'resist' && this.lewdFx('gyaruAlly').urge) {
      const n = this.lewdStackAdd('gyaruAlly', 1);
      this.later(0.6, () => { if (this.exp.units.includes(g)) this.lewdSay(g, 'urge'); });
      if (n) this.emit('log', 'girlNote', { text: `${LEWD_ALLIES.gyaruAlly.name}に「受けちゃえ」と押された（敏感 +1）` });
    }
    const c = this.lewdRun('chinaAlly') && this.lewdAllyUnit('chinaAlly');
    if (c && answer === 'resist' && Math.random() < 0.5) this.lewdTaunt(c);
  },

  // ================= 敵の女の子とのこすり合わせ（特別） =================
  lewdRubOk(u) {
    if (!u || u.kind !== 'enemy' || u.hp <= 0 || u.bonding || u.allyRub || u.npcHold || u.pendingSkill || u.dormant) return false;
    if (this.bound?.binders?.some((b) => b.unit === u)) return false;
    return true;
  },
  lewdRubLook(a, g) {
    const attr = ENEMIES_BY_ID[g.speciesId]?.attr ?? 'bust';
    const mine = LEWD_ALLIES[a.adv.lewdAlly].charmAttrs;
    const at = mine.includes(attr) ? attr : mine[0];
    return { attr: at, ...(RUB_LOOK[at] ?? RUB_LOOK.bust) };
  },

  lewdRubStart(a, s, g, fx) {
    const R = LB(this).rub ?? {};
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const aff = ALLY_AFFINITY[id]?.[this.save.currentRun?.stageId];
    const look = this.lewdRubLook(a, g);
    s.rubTarget = null;
    s.rub = { girlId: g.id, t: 0, need: Math.max(2, (R.turns ?? 4) - (fx.rubSpeed ?? 0)), affinity: g.speciesId === aff?.girl, look };
    g.allyRub = { allyId: id, unitId: a.id };
    a.adv.rubbing = true;
    g.intent = null;
    g.telegraph = null;
    a.setDir?.(g.tx - a.tx, g.ty - a.ty);
    g.setDir?.(a.tx - g.tx, a.ty - g.ty);
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('anim', { unit: g, tag: 'skill_sexyPose' });
    const ab = this.body(a);
    const gb = this.body(g);
    const mid = { x: (ab.x + gb.x) / 2, y: (ab.y + gb.y) / 2 };
    const th = this.theme(g);
    // 特別な演出：味方と敵の、こすり合わせ（札・金とピンクの二重の印・画面のふち）
    this.emit('skillName', { key: 'allyRub', title: `味方と敵の、${look.verb}`, sub: `${C.name} × ${g.name}${s.rub.affinity ? '（なかよし）' : ''}`, attr: look.attr, color: C.ring, holdSec: 1.6 });
    this.fx({ type: 'glyph', x: mid.x, y: mid.y + 46, style: 'heart', color: C.ring, sub: th.main, r: 70, life: 2.0, spin: 1 });
    this.fx({ type: 'glyph', delay: 0.2, x: mid.x, y: mid.y + 46, style: 'heart', color: '#ffd36b', sub: C.glow, r: 42, life: 1.8, spin: -1 });
    this.fx({ type: 'swirl', x: mid.x, y: mid.y - 30, shapes: look.shapes, colors: [C.ring, th.main, '#ffd36b'], count: 30, r0: 140, r1: 10, turns: 1.4, life: 1.2, size: [6, 11], glow: true });
    this.fx({ type: 'wash', color: C.ring, alpha: 0.18, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.5, x: mid.x, y: mid.y - 140, text: `（味方のはずの${C.name}が、${g.name}を強くしていく……）`, color: '#ffd6ec', size: 16, life: 2.4 });
    this.emit('se', { id: 'pairStart', tx: g.tx, ty: g.ty });
    this.later(0.9, () => { if (this.exp.units.includes(g)) this.speak(g, 'いいよ……♡ 勇者くんに、見せつけちゃお', { bubble: true }); });
    this.lewdWebPoint(a, { rub: 1 });
    this.emit('log', 'girlNote', { text: `${C.name}と${g.name}が、${look.verb}を始めた（${s.rub.need} ターンで、${g.name}が大きく強くなる。${g.name}を攻撃すれば、やめさせられる）` });
  },

  lewdRubTick(a, s, fx) {
    const ex = this.exp;
    const R = LB(this).rub ?? {};
    const g = ex.units.find((u) => u.id === s.rub.girlId);
    if (!g || g.hp <= 0 || chebyshev(a.tx, a.ty, g.tx, g.ty) > 1) { this.lewdRubStop(g, 'gone', a); return; }
    if (this.bound) return;   // 捕まっているあいだは、止まって待つ
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    s.rub.t += 1;
    const mul = (fx.rubBoost ?? 1) * (fx.allMul ?? 1) * (s.rub.affinity ? LB(this).affinity?.rubMul ?? 1.5 : 1);
    enemyLevelUp(g, Math.max(1, Math.round((R.levelPer ?? 3) * mul)), this.B);
    g.girlBoost = (g.girlBoost ?? 1) * (1 + (R.boostPer ?? 0.06) * mul);
    g.hp = Math.min(g.maxHp ?? g.hp, g.hp + Math.round((g.maxHp ?? 0) * 0.15));
    const ab = this.body(a);
    const gb = this.body(g);
    const mid = { x: (ab.x + gb.x) / 2, y: (ab.y + gb.y) / 2 };
    const th = this.theme(g);
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.fx({ type: 'burst', x: mid.x, y: mid.y - 40, shapes: s.rub.look.shapes, colors: [C.ring, th.main, '#ffd36b'], count: 16, speed: [40, 120], size: [5, 9], life: 0.9, gravity: -40, glow: true });
    this.fx({ type: 'ring', x: mid.x, y: mid.y - 20, r: 70, color: C.ring, width: 4, alpha: 0.8, life: 0.6 });
    this.fx({ type: 'callout', x: mid.x, y: mid.y - 96, text: pick(s.rub.look.texts), color: th.main, size: 22, life: 1.0, rise: 14 });
    this.fx({ type: 'callout', delay: 0.3, x: gb.x, y: this.head(g).y - 30, text: `Lv${g.level}`, color: '#ffd36b', size: 15, life: 1.0, rise: 10 });
    this.emit('se', { id: 'pairRub', tx: g.tx, ty: g.ty, gain: 0.8 });
    // 見せつけ：見えていると、我慢が削れる（自分では果てさせない）
    if (ex.map.isVisible(g.tx, g.ty)) {
      this.lewdErode(this.hs.maxMp * (R.watchMpPct ?? 0.02) * (fx.rubWatch ?? 1), { delay: 0.3 });
      this.addDensity?.(R.density ?? 5);
    }
    if (s.rub.t >= s.rub.need) this.lewdRubDone(a, s, g, fx, mul);
  },

  lewdRubDone(a, s, g, fx, mul) {
    const R = LB(this).rub ?? {};
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const look = s.rub.look;
    const affinity = s.rub.affinity;
    enemyLevelUp(g, Math.round((R.doneLevels ?? 10) * mul), this.B);
    g.girlBoost = (g.girlBoost ?? 1) * (1 + ((R.doneBoost ?? 1.3) - 1) * mul);
    g.hp = g.maxHp ?? g.hp;
    g.allyBlessed = id;
    g.allyRub = null;
    a.adv.rubbing = false;
    s.rub = null;
    s.rubCd = R.cooldownTurns ?? 6;
    if (affinity) s.comboReady = true;
    const gb = this.body(g);
    const th = this.theme(g);
    this.emit('skillName', { key: 'allyRubDone', title: `${look.verb}の完遂`, sub: `${g.name}が、${C.name}の力をもらった（Lv${g.level}）`, attr: look.attr, color: '#ffd36b', holdSec: 1.6 });
    this.fx({ type: 'burst', x: gb.x, y: this.head(g).y, shapes: ['heart', 'star'], colors: [th.main, C.ring, '#ffd36b', '#ffffff'], count: 30, speed: [80, 220], size: [5, 10], life: 1.1, glow: true });
    this.fx({ type: 'ring', x: gb.x, y: gb.y - 10, r: 110, color: '#ffd36b', width: 6, alpha: 0.9, life: 0.8 });
    this.emit('se', { id: 'pairComplete', tx: g.tx, ty: g.ty });
    this.later(0.5, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'rubDone'); });
    this.lewdWebPoint(a, { rub: 1 });
    this.emit('log', 'girlNote', { text: `${C.name}と${g.name}の${look.verb}が、終わってしまった（${g.name}：Lv${g.level}・吸う力 ×${(g.girlBoost ?? 1).toFixed(2)}${affinity ? '。なかよしの二人：次は組み合わせ技が来る' : ''}）` });
  },

  /** こすり合わせをやめる（主人公の攻撃：pairBond.interrupt から・相手がいなくなった） */
  lewdRubStop(g, reason = 'interrupted', a = null) {
    const ally = a ?? (g?.allyRub ? this.exp.units.find((u) => u.id === g.allyRub.unitId) : null);
    if (g) g.allyRub = null;
    if (ally?.adv) ally.adv.rubbing = false;
    const s = ally ? this.lewdRun(ally.adv?.lewdAlly) : null;
    if (s) { s.rub = null; s.rubCd = LB(this).rub?.cooldownTurns ?? 6; }
    if (reason === 'interrupted' && g && ally) {
      const gb = this.body(g);
      this.fx({ type: 'callout', x: gb.x, y: this.head(g).y - 50, text: 'こすり合わせを、やめさせた', color: '#d9c8e0', size: 17, life: 1.2, rise: 10 });
      this.later(0.4, () => { if (this.exp.units.includes(ally)) this.speak(ally, 'え〜、じゃましないでよ……', { bubble: true }); });
    }
  },

  // ================= 相性のいい子との、組み合わせ技 =================
  lewdComboTry(a, s, fx, girls) {
    const ex = this.exp;
    const hero = ex.hero;
    const K = LB(this).combo ?? {};
    const id = a.adv.lewdAlly;
    const aff = ALLY_AFFINITY[id]?.[this.save.currentRun?.stageId];
    if (!aff || s.comboCd > 0 || this.bound || this.choice) return false;
    const g = girls.find((u) => u.speciesId === aff.girl && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
    if (!g || chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 3) return false;
    if (!s.comboReady && Math.random() >= (K.chance ?? 0.6)) return false;
    if (!this.stage?.canStart?.('unite')) return false;
    const skill = bindSkillOf(g);
    if (!skill) return false;
    s.comboCd = K.cooldownTurns ?? 10;
    s.comboReady = false;
    const C = LEWD_ALLIES[id];
    // 味方が、主人公の後ろへすべりこむ
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) {
      const cells = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if ((dx || dy) && ex.map.isWalkable(x, y) && !ex.unitAt(x, y)) cells.push({ x, y, d: chebyshev(x, y, g.tx, g.ty) });
      }
      cells.sort((p, q) => q.d - p.d);
      if (cells[0]) this.walkUnitTo?.(a, cells[0].x, cells[0].y, { stepSec: 0.16, maxSec: 0.6 });
    }
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    const hb = this.body(hero);
    this.emit('skillName', { key: 'allyCombo', title: `組み合わせ技「${aff.name}」`, sub: `${C.name} × ${g.name}`, attr: ENEMIES_BY_ID[g.speciesId]?.attr ?? 'bust', color: C.ring, holdSec: 1.8 });
    this.fx({ type: 'wash', color: C.ring, alpha: 0.22, mode: 'edge', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heartLine', 'star'], colors: [C.ring, this.theme(g).main, '#ffd36b'], count: 30, r0: 150, r1: 12, turns: 1.4, life: 1.2, size: [6, 11], glow: true });
    this.speak(g, aff.line, { bubble: true });
    this.later(0.8, () => { if (ex.units.includes(a)) this.lewdSay(a, 'comboCall'); });
    this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.7 } });
    this.escapeInvulnTurns = 0;
    g.bindImmune = false;
    this.startBound(g, skill, true, { answer: 'unite', drainMul: (K.drainMul ?? 1.5) * (fx.comboMul ?? 1) * (fx.allMul ?? 1) });
    if (this.bound) this.bound.allyCombo = { allyId: id, name: aff.name };
    this.lewdWebPoint(a, { rub: 1 });
    this.emit('log', 'girlNote', { text: `${C.name}と${g.name}の組み合わせ技「${aff.name}」（味方が後ろから押さえて、${g.name}が捕まえる）` });
    return true;
  },

  // ================= ウェブ =================
  /** 誘惑したぶん、ウェブに点。新しい段が開いたら知らせる */
  lewdWebPoint(a, points) {
    const p = this.p;
    const id = a?.adv?.lewdAlly;
    if (!id) return [];
    const C = LEWD_ALLIES[id];
    lewdAllyState(p, id).teases += 1;
    const before = invasionOf(p, this.B).lv;
    const opened = lewdWebAdd(p, id, points, this.B);
    if (!opened.length) return opened;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    for (const [i, x] of opened.entries()) {
      this.fx({ type: 'callout', delay: 1.0 + i * 0.8, x: hb.x, y: this.head(hero).y - 140, text: `♥ ${C.name}のウェブ：「${x.node.name}」 ♥`, color: C.ring, size: 20, life: 2.2, wobble: 0.04 });
      this.emit('log', 'girlNote', { text: `${C.name}のウェブが育った：「${x.node.name}」（${x.node.desc}）` });
    }
    const inv = invasionOf(p, this.B);
    if (inv.lv > before) this.emit('log', 'girlNote', { text: `拠点の浸食が進んだ：「${inv.name}」（${inv.desc}）` });
    if (this.exp.units.includes(a)) this.later(1.4, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'webGrow'); });
    this.emit('persist');
    return opened;
  },

  // ================= リアルタイム（adventurerUpdate のおわり） =================
  /** 主人公が捕まった：後ろから押さえる（1 回の拘束に 1 度・子ごと）。果てた：見ていて、からかう */
  lewdAllyTick() {
    const runs = this.lewdRuns();
    const ids = Object.keys(runs);
    if (!ids.length) return;
    const bound = this.bound;
    const cl = Boolean(this.climax?.isClimax?.());
    for (const id of ids) {
      const s = runs[id];
      const a = this.lewdAllyUnit(id);
      if (!a) continue;
      if (bound && s.boundSeen !== bound && !bound.defeatShow && !cl && !this.defeated) {
        s.boundSeen = bound;
        this.later(0.8 + ids.indexOf(id) * 0.6, () => { if (this.bound === bound && this.exp.units.includes(a)) this.lewdBoundJoin(a, bound); });
      }
      if (!bound) s.boundSeen = null;
      if (cl && !s.seenClimax) {
        s.seenClimax = true;
        this.later(1.2 + Math.random() * 0.6, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'heroClimax'); });
        const n = LB(this).climaxPts ?? 1;
        this.lewdWebPoint(a, Object.fromEntries(Object.values(BRANCH_OF[id]).map((b) => [b, n])));
      }
      if (!cl) s.seenClimax = false;
    }
  },

  /** 捕まった主人公を、後ろから押さえる（チャイナは、ついでにツボを押す） */
  lewdBoundJoin(a, bound) {
    const L = LB(this);
    const J = L.boundJoin ?? {};
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const fx = this.lewdFx(id);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    bound.escapeProgress = Math.floor((bound.escapeProgress ?? 0) * (fx.boundMore ? J.escapeKeepMore ?? 0.3 : J.escapeKeep ?? 0.6));
    bound.surrenderRate = Math.min(1, (bound.surrenderRate ?? 0) + (J.surrender ?? 0.06) * (fx.allMul ?? 1));
    for (const b of bound.binders ?? []) b.surgeSec = Math.max(b.surgeSec ?? 0, J.surgeSec ?? 2);
    if (id === 'chinaAlly') this.lewdStackAdd(id, 1);   // ついでに、ほぐす
    this.refreshBoundRequirement?.();
    const r = this.lewdErode(this.hs.maxMp * (J.mpPct ?? 0.04) * (fx.allMul ?? 1), { delay: 0.3 });
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.fx({ type: 'swirl', x: hb.x, y: hy - 4, shapes: ['heart', 'dot'], colors: [C.ring, '#ffffff'], count: 16, r0: 80, r1: 6, turns: 1.0, life: 0.8, size: [3, 7], glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 110, text: id === 'chinaAlly' ? '（うしろから、ツボを押されて……力が、抜ける……）' : '（うしろからも……ふたりがかりで、押さえられて……）', color: C.color, size: 18, life: 1.8, rise: 8 });
    this.emit('se', { id: 'squeezeHug', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
    this.lewdSay(a, 'boundJoin');
    this.emit('log', 'girlNote', { text: `${C.name}が、後ろから押さえてくる（もがいた分が抜けた・我慢 -${r.mp}${id === 'chinaAlly' ? '・ほぐれ +1' : ''}）` });
    this.lewdWebPoint(a, { [BRANCH_OF[id].collude]: 1 });
  }
};

