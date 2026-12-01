// File: src/battle/combatLimit.js
// 2026-12-01：我慢の二重底「限界」（docs/limit.md・数値は balance.limit）。Combat に mixin で取り込む。
//   我慢が 0（拘束の外では 1）になると、すぐには果てずに「限界」に入る。我慢のゲージは「絶頂ゲージ」に変わり、満タンから始まる。
//     ・BGM が限界の曲に変わり、画面が少し寄る（main.js：combat.limitOn() を見る）
//     ・どんな技でも、経験値が濃くなり、こぼれる（収穫の時間）。リアルタイムの遠距離攻撃も、限界のあいだだけこぼれる
//     ・女の子はとどめを刺せない：拘束の外では、絶頂ゲージは最大の floorRate より下がらない。技 1 回で削られるのは最大の skillCap まで
//     ・拘束の中では、焦らしながら、ゆっくり削る（1 秒に最大の bindRatePerSec まで）。0 になると、いつもの焦らし → 絶頂へ
//     ・女の子は、なかなか果てさせてくれない（すぐ果てると、収穫の時間が短くなるから）
//   おねだり（beg*）：限界のあいだ、目の前の子に「果てさせ方」をおねだりできる（拘束で・その子の技で・見とれて）。
//     受けると、その子が承知して、そのやり方で果てさせてくれる（早く終わるが、濃く・その部位に弱くなる。受け入れると損）
//   絶頂が始まると、限界は終わる（絶頂のあと、我慢は満タンに戻る：climaxController.restoreMp）
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';
import { evRunning, eventHostOf } from './girls/girlEvent.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const L = (c) => c.B.limit;
const ENTER_LINES = [
  'もう、限界でしょ？ ……でも、まだイかせてあげない♡',
  'ふふ、我慢、なくなっちゃったね♡ ……ここからが、いちばん美味しいの',
  'いま果てたら、もったいないよ？ ……もっと、こぼしてから♡',
  '限界の顔……♡ そのまま、ずっと、ぎりぎりでいてね'
];
const HOLD_LINES = [
  'まだだめ♡ ……もうちょっと、こぼしてから',
  'イきたい？ ……ふふ、知ってる。でも、まだ♡',
  'ぎりぎりのところ、ずっと続けてあげる♡',
  'ほら、またこぼれた……♡ もったいないね'
];
const BEG_LINES = [
  'いま……おねだりしたよね？♡ ……いいよ、{way}で、ね',
  'そんなにイきたいんだ♡ ……しかたないなあ。{way}で、してあげる',
  'ちゃんと言えたね♡ ……じゃあ、{way}で、果てさせてあげる',
  'おねだり、かわいい♡ ……{way}がいいんだ？'
];

export const limitMethods = {
  /** 限界のあいだか（絶頂の最中は、もう限界ではない） */
  limitOn() {
    return Boolean(L(this)?.enabled && this.save.currentRun.limit) && !this.climax?.isClimax?.() && !this.limitBypass && !this.limitEventHost();
  },

  /** 女の子のイベント（主人公が受けたもの）の最中か：そのあいだは、どの経路で削られても、今までどおり（光線・仕掛けで削るイベントも） */
  limitEventHost() {
    const h = eventHostOf(this);
    return Boolean(h && (evRunning(h) || h.gev?.phase === 'beg' || h.hthHaming || h.hthEvent?.phase === 'hame' || h.hthEvent?.phase === 'hameEnd'));
  },

  /**
   * 限界の決まりを外す相手か：主人公が自分から受けたもの（女の子のイベントの最中・ハメハメ・おねだり）。
   *   そのあいだは、今までどおり果てられる（女の子の「とどめ」ではないので）
   */
  limitBypassFor(e) {
    return Boolean(this.begging || (e && (e.hthHaming || evRunning(e) || e.gev?.phase === 'beg')));
  },

  /** 限界のあいだの「尽きた」：拘束の外で、絶頂ゲージが底まで削られた（耳キスで果てる など、何もしないでいると果てるしくみ） */
  limitAtFloor() {
    return this.limitOn() && !this.bound && this.hs.mp <= this.limitFloor();
  },

  /** 限界に入る（我慢が尽きた。mpSpent・checkClimaxStart から） */
  enterLimit() {
    const C = L(this);
    const run = this.save.currentRun;
    if (!C?.enabled || run.limit || this.defeated || this.climax?.isClimax?.() || this.solo) return false;
    const hs = this.hs;
    run.limit = { since: this.exp?.turnCount ?? 0, budget: 0, spillT: C.bindSpillSec, holdT: C.holdLineSec, begs: 0, begged: false };
    hs.mp = hs.maxMp;   // 我慢のゲージが、絶頂ゲージになる（満タンから）
    const hero = this.exp?.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.08 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: '限界……我慢が、尽きた', color: '#ff2d86', size: 30, life: 2.4, wobble: 0.08 });
      this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 96, text: '我慢 → 絶頂ゲージ（0 になると、果てる）', color: '#ffd6ec', size: 17, life: 2.6 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 160, color: '#ff2d86', width: 8, alpha: 0.9, life: 0.9 });
      this.fx({ type: 'shake', power: 1.4 });
    }
    this.emit('se', { id: 'limitEnter', gain: 1 });
    this.emit('limitChange', { on: true });
    this.emit('log', 'girlNote', { text: '限界：我慢が尽きた。我慢のゲージは「絶頂ゲージ」になった。女の子はとどめを刺せず、どんな技でも経験値がこぼれる。拘束されると、焦らされながら絶頂ゲージを削られ、0 で果てる。目の前の子に「おねだり」もできる' });
    const g = this.limitSpeaker();
    if (g) this.later(0.7, () => { if (this.exp.units.includes(g)) this.speak(g, pick(ENTER_LINES)); });
    this.emit('persist');
    return true;
  },

  /** 限界が終わる（絶頂が始まった） */
  exitLimit() {
    const run = this.save.currentRun;
    if (!run.limit) return;
    run.limit = null;
    this.emit('limitChange', { on: false });
  },

  /** 近くで見えている子（一言を言う子） */
  limitSpeaker() {
    const hero = this.exp?.hero;
    if (!hero) return null;
    const b = this.bound?.binders?.[0]?.unit;
    if (b) return b;
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 6)
      .sort((a, c) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(c.tx, c.ty, hero.tx, hero.ty))[0] ?? null;
  },

  /** 拘束の外の、絶頂ゲージの底（女の子はとどめを刺せない） */
  limitFloor() {
    return Math.max(1, Math.ceil(this.hs.maxMp * (L(this).floorRate ?? 0.3)));
  },

  /**
   * 技の最中の底（mpFloor から）：その技が始まったときの絶頂ゲージから、最大の skillCap まで。
   *   技に付いてくる効果（攻撃の向き・永続デバフ など）も mpRoom を通るので、技 1 回で skillCap を超えない
   */
  limitSkillFloor() {
    const base = this.limitFloor();
    const pl = this.limitPl;
    if (!pl) return base;
    pl.limitStart ??= this.hs.mp;
    return Math.max(base, pl.limitStart - Math.round(this.hs.maxMp * (L(this).skillCap ?? 0.05)));
  },

  /** 拘束の中で削ってよい量（1 秒あたりの持ち分。焦らしながら、ゆっくり） */
  limitCap(n) {
    if (!(n > 0) || !this.limitOn() || !this.bound || this.bound.giveUp) return n;   // あきらめて身を任せた：自分から受けたので、いつもどおり
    const run = this.save.currentRun.limit;
    const take = Math.max(0, Math.min(n, Math.floor(run.budget)));
    run.budget -= take;
    return take;
  },

  /** 女の子の技 1 回で削られる量（拘束の外。stageHitBody から） */
  limitSkillLoss(pl, mpLoss) {
    if (!(mpLoss > 0) || !this.limitOn() || this.bound) return mpLoss;
    const cap = Math.round(this.hs.maxMp * (L(this).skillCap ?? 0.05)) - (pl.limitMp ?? 0);
    const n = Math.max(0, Math.min(mpLoss, cap));
    pl.limitMp = (pl.limitMp ?? 0) + n;
    return n;
  },

  /** 技が終わった（onStageEnd から）：どんな技でも、濃くなり、こぼれる */
  limitAfterSkill(pl) {
    const C = L(this);
    const e = pl?.e;
    if (!this.limitOn() || !e || e.kind !== 'enemy' || pl.blocked || this.defeated) return;
    this.addDensity?.(C.density);
    this.spillFrom?.(e, C.spill, { label: '限界……こぼれた', log: `限界：${e.name}の技で、経験値がこぼれた` });
    this.limitHoldLine(e);
  },

  /** 毎フレーム（girlRealtime から）：拘束の中の持ち分・こぼれ・焦らしの一言 */
  limitUpdate(dt) {
    if (!this.limitOn() || !(dt > 0) || this.defeated) return;
    const C = L(this);
    const run = this.save.currentRun.limit;
    if (!this.bound) { run.budget = 0; return; }
    if (run.begged && run.beggedBind && run.beggedBind !== this.bound) { run.begged = false; run.beggedBind = null; }   // おねだりした拘束が終わった（2026-12-01）
    const hs = this.hs;
    const rate = C.bindRatePerSec * (run.begged ? C.beg.rateMul : 1);
    run.budget = Math.min(hs.maxMp * C.bindBudgetMax, run.budget + hs.maxMp * rate * dt);
    // 止まらないように（2026-12-01）：もがけないので、絶頂ゲージが stallSec 秒減らなければ、女の子が自分から削り始める（果ても抜けもしないまま、止まらない）
    if (hs.mp < (run.lastGauge ?? Infinity)) run.stallT = 0;
    else run.stallT = (run.stallT ?? 0) + dt;
    if (run.stallT >= C.stallSec && hs.mp > 0) {
      run.stallCarry = (run.stallCarry ?? 0) + hs.maxMp * C.stallDrainPerSec * dt;
      const k = Math.min(hs.mp, Math.floor(run.stallCarry));
      if (k > 0) { run.stallCarry -= k; hs.mp -= k; }
    }
    run.lastGauge = hs.mp;
    // おねだりした：その子が、自分から果てさせてくれる（1 秒に最大の beg.drainPerSec ずつ。最後は、いつもの焦らし → 絶頂）
    if (run.begged && hs.mp > 0) {
      run.begCarry = (run.begCarry ?? 0) + hs.maxMp * C.beg.drainPerSec * dt;
      const n = Math.min(hs.mp, Math.floor(run.begCarry));
      if (n > 0) { run.begCarry -= n; hs.mp -= n; }
    }
    // 拘束のあいだも、どんどんこぼれる（どの技でも）
    run.spillT = (run.spillT ?? C.bindSpillSec) - dt;
    if (run.spillT <= 0) {
      run.spillT = C.bindSpillSec;
      const e = this.bound.binders[0]?.unit;
      this.addDensity?.(C.bindDensity);
      this.spillFrom?.(e ?? null, 1, { near: true, quiet: false, label: '限界……こぼれる', log: '限界：拘束されたまま、経験値がこぼれた' });
    }
    run.holdT = (run.holdT ?? C.holdLineSec) - dt;
    if (run.holdT <= 0 && !run.begged) {
      run.holdT = C.holdLineSec;
      const e = this.bound.binders[0]?.unit;
      if (e) this.speak(e, pick(HOLD_LINES));
    }
  },

  /** なかなか果てさせてくれない：ときどき一言 */
  limitHoldLine(e) {
    const run = this.save.currentRun.limit;
    if (!run || run.begged || Math.random() >= (L(this).holdLineChance ?? 0.25)) return;
    this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(HOLD_LINES)); });
  },

  /** 歩いた：足がもつれて、もう 1 ターン（exploration.finishHeroTurn から） */
  limitSlowFx() {
    const hero = this.exp?.hero;
    if (!hero) return;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '足が、もつれる……（もう 1 ターン）', color: '#ff8fc8', size: 16, life: 1.0, rise: 8 });
    this.emit('anim', { unit: hero, tag: 'hit' });
    const run = this.save.currentRun.limit;
    if (run && !run.slowNoted) {
      run.slowNoted = true;
      this.emit('log', 'girlNote', { text: '限界：足がもつれて、1 マス歩くのに 2 ターンかかる' });
    }
  },

  /** もがこうとした：力が入らない（限界）。知らせは、ときどき */
  limitNoStruggleFx() {
    const run = this.save.currentRun.limit;
    const now = (globalThis.performance?.now?.() ?? Date.now()) / 1000;
    if (run && now - (run.noStruggleAt ?? -9) < 1.6) return;
    if (run) run.noStruggleAt = now;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: 'もがけない……力が、入らない', color: '#ff9fd0', size: 16, life: 0.9, rise: 8 });
    if (run && !run.noStruggleNoted) {
      run.noStruggleNoted = true;
      this.emit('log', 'girlNote', { text: '限界：拘束されると、もがけない。果てるまで、吸われてこぼし続ける（早く終わらせるには、おねだり）' });
      const e = this.bound?.binders?.[0]?.unit;
      if (e) this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, 'もがいても、むだだよ♡ ……もう、力、入らないでしょ？'); });
    }
  },

  // ---------------- おねだり ----------------
  /** おねだりできる相手（限界のあいだ・拘束されていない・目の前の子。向いている子が先） */
  begTarget() {
    if (!this.limitOn() || this.solo || this.defeated || this.choice || this.encore || this.climax.isAfterglow?.()) return null;
    const hero = this.exp?.hero;
    if (!hero) return null;
    // 拘束されているとき：拘束している子に（まだおねだりしていなければ）
    if (this.bound) return this.save.currentRun.limit?.begged || this.bound.giveUp || this.bound.spill ? null : this.bound.binders[0]?.unit ?? null;
    const near = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant && !u.bonding && !u.seated
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1 && this.exp.map.isVisible(u.tx, u.ty));
    if (!near.length) return null;
    const front = near.find((u) => u.tx === hero.tx + hero.dir.dx && u.ty === hero.ty + hero.dir.dy);
    return front ?? near[0];
  },

  /** 締めの組み合わせ技が、おねだりしたものか（combatCombo の締めから。1 度だけ） */
  limitBegCombo(combo) {
    const run = this.save.currentRun.limit;
    const bc = run?.begCombo;
    if (!bc) return false;
    const ids = [combo?.a?.id, combo?.b?.id];
    if (!ids.includes(bc.a) || !ids.includes(bc.b)) return false;
    run.begCombo = null;
    return true;
  },

  /** その子への、おねだりの選び方（拘束で・その子の大技で・見とれて） */
  begOptions(e) {
    if (!e) return [];
    // 拘束されているとき：このまま、早く果てさせてもらう
    if (this.bound) {
      const b = this.bound.binders.find((x) => x.unit === e) ?? this.bound.binders[0];
      return [{ kind: 'hurry', skillId: b?.skillId ?? null, way: 'このまま、果てさせて', desc: '拘束したまま、その子が自分から絶頂ゲージを削って、早く果てさせてくれる', attr: b?.attr ?? this.attrOf(e.speciesId) }];
    }
    const def = ENEMIES_BY_ID[e.speciesId];
    const out = [];
    const attrName = (a) => ATTRS[a]?.label ?? '';
    for (const id of (def?.bindSkills ?? []).filter((s) => SKILL_DEFS[s]).slice(0, 2)) {
      const a = SKILL_DEFS[id].attr ?? this.attrOf(e.speciesId);
      out.push({ kind: 'bind', skillId: id, way: this.skillLabel(id, e), desc: `${attrName(a)}で捕まえられて、焦らされながら果てる（拘束）`, attr: a });
    }
    const ult = ULTIMATE_BY_RACE[e.speciesId];
    const big = ult?.id && SKILL_DEFS[ult.id] ? ult.id : (def?.skills ?? []).find((s) => /Big$/.test(s) && SKILL_DEFS[s]);
    if (big) {
      const a = SKILL_DEFS[big].attr ?? this.attrOf(e.speciesId);
      out.push({ kind: 'skill', skillId: big, way: this.skillLabel(big, e), desc: `その子の大技で、${attrName(a)}を責められて果てる`, attr: a });
    }
    // 二人で：組み合わせ技の相方がそばにいれば、その組の技で（果てる組の専用イベントは、ここから起きる）
    const hero = this.exp.hero;
    const pr = this.B.unite?.partnerRange ?? 2;
    for (const m of this.exp.units) {
      if (m === e || m.kind !== 'enemy' || m.hp <= 0 || chebyshev(m.tx, m.ty, hero.tx, hero.ty) > pr || !this.exp.map.isVisible(m.tx, m.ty)) continue;
      const combo = this.comboOf?.(e, m);
      if (!combo) continue;
      const E = this.comboEntry?.(combo);
      out.push({ kind: 'combo', mateId: m.id, skillId: null, way: `${m.name}と二人で（${E?.event?.title ?? combo.def?.name ?? '組み合わせ技'}）`, desc: '二人がかりの組み合わせ技で、果てさせてもらう', attr: this.attrOf(e.speciesId) });
      break;
    }
    const a = this.attrOf(e.speciesId);
    out.push({ kind: 'gaze', skillId: null, way: `${attrName(a)}を見せつけられて`, desc: '触れられずに、見とれたまま果てる', attr: a });
    return out;
  },

  /**
   * おねだりする（main.js の画面から）。受け入れると損：早く果てるが、濃く・その部位に弱くなる
   * @returns {boolean} 始まった
   */
  beg(e, opt) {
    const C = L(this).beg;
    if (!opt || e !== this.begTarget()) return false;
    const run = this.save.currentRun.limit;
    run.begs = (run.begs ?? 0) + 1;
    this.p.begCount = (this.p.begCount ?? 0) + 1;
    const hero = this.exp.hero;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    hero.setDir?.(e.tx - hero.tx, e.ty - hero.ty);
    const hb = this.body(hero);
    const th = this.theme(e);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `おねだり……「${opt.way}」`, color: '#ff2d86', size: 24, life: 2.0, wobble: 0.08 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: this.body(e).x, y: this.head(e).y + 10 }, shapes: ['heart', 'heartLine'], colors: ['#ff2d86', th.main, '#ffffff'], count: 18, size: [4, 8], life: 0.7, glow: true });
    this.emit('se', { id: 'begPlead', gain: 0.9 });
    this.speak(e, pick(BEG_LINES).replace('{way}', opt.way));
    // 受け入れると損：濃くなり、その部位に弱くなる
    this.addDensity?.(C.density);
    const wid = ATTR_WEAKNESS[opt.attr];
    if (wid) this.gainWeakness(wid, C.weakPct, { delay: 0.9 });
    this.emit('log', 'girlNote', { text: `おねだり：${e.name}に「${opt.way}」をおねだりした（${e.name}が承知した。早く果てるが、濃く・${ATTRS[opt.attr]?.label ?? ''}に弱くなる）` });
    this.actedThisTurn = true;
    let ok = false;
    if (opt.kind === 'hurry') {
      run.begged = true;   // 拘束したまま、その子が自分から削っていく（limitUpdate）
      ok = Boolean(this.bound);
    } else if (opt.kind === 'bind') {
      run.begged = true;
      this.startBound(e, opt.skillId);
      ok = Boolean(this.bound);
    } else if (opt.kind === 'combo') {
      const m = this.exp.units.find((u) => u.id === opt.mateId && u.hp > 0);
      if (m) {
        run.begCombo = { a: e.id, b: m.id };
        this.stage?.begin?.('unite', { sec: this.B.combo?.stageSec ?? 2 });
        this.comboAttack(e, m);
        ok = true;
      }
    } else {
      this.begging = true;
      try {
        ok = this.startSoloScene([e], opt.kind === 'gaze' ? { kind: 'gaze' } : { skillId: opt.skillId, kind: 'skill' });
      } finally { this.begging = false; }
    }
    if (!ok) run.begged = false;
    run.beggedBind = run.begged ? this.bound : null;
    this.emit('persist');
    return ok;
  }
};
