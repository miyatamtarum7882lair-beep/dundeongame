// File: src/battle/combatEscalation.js
// 2026-11-30：子ごとの技のテコ入れ（第 3 段。docs/girl-web-escalation.md・表は data/girlEscalation.js・数値は balance.escalation）。Combat に mixin で取り込む。
//   段：その子のスキルウェブの進み（escTier）。段 2 で副次効果、段 3 で「育った技」（溜め＋新しいしくみ）、段 4 で大技が必殺化
//   溜め（escalateCharge）：大技と育った技は、当たる前に 1〜3 秒溜める（演出の頭に溜めの時間を足す）。予告と溜めは見せるが、動いても外れない
//   我慢だけの技の作り替え（rework）：当たると、経験値・能力・封印・地形・約束 などに変わる（我慢の量は減らす）
import { GIRL_ESCALATION } from '../data/girlEscalation.js';
import { B as BAL } from '../data/balance.js';
import { isIndirect } from '../data/indirectSkills.js';
import { webOpenCount, lapsDone, WEB_NODE_TOTAL } from './skillTree.js';
import { heroNodeDef } from './heroWeb.js';
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { pick, nowSec } from '../core/util.js';
import { ownedHeroNodes } from './spill/common.js';

const C = (c) => c.B.escalation;

// 我慢だけの技の作り替え：我慢の量を減らし、'exp' は経験値も吸う技に（設定は凍結されているので、作り替えた数値の写しを持つ）
const REWORKED = (() => {
  const R = BAL.escalation;
  const out = {};
  for (const g of Object.values(GIRL_ESCALATION)) {
    for (const [id, r] of Object.entries(g.rework ?? {})) {
      const n = BAL.skills[id];
      if (!n || out[id] || isIndirect(id)) continue;   // 直接は攻めない技は、数値が無い（2026-12-29。combatIndirect.js）
      out[id] = { ...n, mpRate: (n.mpRate ?? 0) * (r.kind === 'exp' ? R.reworkExpMpMul : R.reworkMpMul), ...(r.kind === 'exp' && !n.expRate ? { expRate: R.reworkExpRate } : {}) };
    }
  }
  return out;
})();
/** 技の数値（作り替えた技は、その写し） */
export const escSkillNums = (B, id) => REWORKED[id] ?? B.skills[id];

const PROMISE_LINES = {
  ask: ['ねえ……次のターン、動かないで？ 約束ね♡', 'じっとしてて。……約束、守れるよね？', 'ここにいて。動いたら……わかってるよね♡', 'ねえ、一歩も動かないで。……守れたら、いいことしてあげる', '次のターンだけ、じっとしてて？ ……できるよね♡'],
  broke: ['……動いたね？ 約束、やぶったね♡', 'うそつき♡ ……おしおき、ね', 'やっぱり守れなかった♡ ……知ってたよ', 'あーあ、動いちゃった。……我慢、ごっそりもらうね', '約束も守れないんだ？ ……かわいいけど、許さない♡'],
  kept: ['いい子♡ ……ちゃんと待ってたね。ごほうび、あげる', '守ってくれたんだ♡ ……じゃあ、思いっきり', 'えらいね♡ その分、深く、ね', 'ほんとに動かなかった♡ ……素直なとこ、大好き', 'ちゃんと待てたね。……ごほうびは、わたしの本気♡']
};
const RESERVE_LINES = ['時間になったら、吸いに行くね♡ ……覚えておいて', '予約、ね♡ どこにいても、迎えに行くから', 'あと少ししたら、あなたのところへ行くね♡', 'あと何ターンかな？ ……数えて待っててね', 'わたしを叩いたら、取り消し。……できる？♡'];
const RESERVE_COME = ['お待たせ♡ ……予約の時間だよ', '迎えに来たよ♡ 逃げても、むだだったね', 'ちゃんと来たよ♡ ……約束どおり', 'はい、時間♡ ……待ちきれなかったでしょ？', '数えてたよね？ ……ぴったり、迎えに来たよ'];

export const escalationMethods = {
  /** その子の段（1〜4）：開いたノードの割合と、回り終えた周 */
  escTier(e) {
    const G = C(this);
    if (!G || e?.kind !== 'enemy' || !GIRL_ESCALATION[e.speciesId]) return 1;
    const laps = lapsDone(this.p, e.speciesId, this.B);
    if (laps >= G.tier4Laps) return 4;
    const open = webOpenCount(this.p, e.speciesId, this.B) / WEB_NODE_TOTAL;
    if (laps >= 1 || open >= G.tier3Open) return 3;
    if (open >= G.tier2Open) return 2;
    return 1;
  },

  /** 大技か（溜めがつく）：奥義・〜Big・溜めのある技 */
  escIsBig(skillId, def) {
    return Boolean(def?.ultimate || /Big$/.test(skillId) || this.B.skills[skillId]?.windup);
  },

  /**
   * 溜め（useSkill から。1 度だけ決めて ctx.charge に入れる）。溜めない技は null
   *   { sec, power, t3（育った技）, hissatsu（必殺化）, name, tier }
   */
  escalateCharge(e, skillId, def, ctx) {
    if (ctx && 'charge' in ctx) return ctx.charge;
    const G = C(this);
    if (!G || !def || def.category !== 'special' || def.setup || this.bound || e?.kind !== 'enemy') return null;
    const tier = this.escTier(e);
    const T = GIRL_ESCALATION[e.speciesId];
    const big = this.escIsBig(skillId, def);
    if (big && tier >= 4 && T?.t4) return { sec: G.charge.hissatsuSec, power: G.charge.hissatsuMul, hissatsu: true, t3: false, name: T.t4.name, tier, big: true };
    if (big) return { sec: G.charge.bigSec, power: G.charge.bigMul, hissatsu: false, t3: tier >= 3 && Boolean(T?.t3), tier, big: true };
    if (tier >= 3 && T?.t3 && Math.random() < G.t3Chance) return { sec: G.charge.t3Sec, power: G.charge.t3Mul, hissatsu: false, t3: true, tier };
    return null;
  },

  /** 溜めの演出（onStageStart から）：その子に光が集まり、溜めの音が上がっていく。危険度も上がる */
  escChargeFx(e, charge) {
    const sec = charge.sec;
    const th = this.theme(e);
    const b = this.body(e);
    this.chargeHot = { until: nowSec() + sec };
    const text = charge.hissatsu ? `必殺「${charge.name}」の溜め……♡` : charge.t3 ? '育った技の溜め……♡' : '溜めている……♡';
    if (!charge.hissatsu) this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 46, text, color: th.main, size: 19, life: sec + 0.3, wobble: 0.05 });   // 必殺はカットインが名前を出す（重ねない）
    const n = Math.max(2, Math.round(sec / 0.35));
    for (let i = 0; i < n; i++) {
      const k = i / n;
      this.fx({ type: 'swirl', delay: i * 0.35, x: b.x, y: b.y - 20, shapes: ['heart', 'dot', 'heartLine'], colors: [th.main, th.glow, '#ffffff'], count: 8 + Math.round(10 * k), r0: 110 - 30 * k, r1: 6, turns: 1, life: 0.5, size: [3, 6 + 3 * k], glow: true });
      this.fx({ type: 'ring', delay: i * 0.35, x: b.x, y: b.y + 24, r: 30 + 40 * k, squash: 0.45, color: th.main, width: 2 + 3 * k, alpha: 0.4 + 0.4 * k, life: 0.4 });
    }
    this.fx({ type: 'wash', color: th.main, alpha: charge.hissatsu ? 0.22 : 0.12, mode: 'edge', life: sec, inSec: sec * 0.8 });
    if (charge.hissatsu) this.fx({ type: 'wash', delay: sec - 0.1, color: th.main, alpha: 0.35, mode: 'full', life: 0.7, inSec: 0.05 });
    this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: charge.hissatsu ? 1.1 : 0.8, params: { sec, big: charge.hissatsu ? 1 : 0 } });
    if (charge.hissatsu) this.emit('se', { id: 'flashback', delay: sec - 0.05, gain: 0.9 });
  },

  /** 溜めのあいだか（危険度：combatThreat） */
  escCharging() {
    return Boolean(this.chargeHot && nowSec() < this.chargeHot.until);
  },

  /** 技の威力の倍率（useSkill から）：溜め・約束を守った・指名の印・ひとりじめ */
  escalateMul(e, ctx) {
    let m = (ctx?.charge?.power ?? 1) * (this.areaPowerMul?.(e) ?? 1);   // 特別な区画の上の子（combatAreas.js）
    const G = C(this);
    if (!G) return m;
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    if (e.promiseBoost) { m *= G.promise.keptMul; e.promiseBoost = false; }
    if (run.escMark && run.escMark.until >= turn) m *= G.mark.mul;
    if ((e.hoardUntil ?? -1) >= turn) m *= G.shoo.mul;
    return m;
  },

  /**
   * 技が終わった（onStageEnd から）：作り替えた技の効果・段 2 の副次効果・段 3 の育った技・段 4 の必殺
   */
  escalateAfterSkill(pl) {
    const G = C(this);
    const e = pl?.e;
    if (!G || !e || pl.blocked || this.defeated || e.kind !== 'enemy') return;
    const T = GIRL_ESCALATION[e.speciesId];
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    // 指名の印：当てた子が強くなり、印はその子のものに
    if (run.escMark && run.escMark.until >= turn && pl.def?.category !== 'attack') {
      if (run.escMark.holder !== e.id) {
        run.escMark.holder = e.id;
        e.bondPower = Math.min(G.buffCap, (e.bondPower ?? 1) * G.mark.grow);
        const b = this.body(e);
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: '指名、いただき♡', color: this.theme(e).main, size: 16, life: 1.2 });
      }
    }
    // くっついて感覚共有（くっつきバニー）：ほかの子の技が当たると、経験値も
    if (pl.def?.category !== 'attack') {
      const cl = this.exp.units.find((u) => u !== e && u.kind === 'enemy' && (u.shareUntil ?? -1) >= turn && chebyshev(u.tx, u.ty, this.exp.hero.tx, this.exp.hero.ty) <= 2);
      if (cl) this.escExp(cl, G.share.levels, 'くっついて、伝わる……');
    }
    if (!T) return;
    const r = T.rework?.[pl.skillId];
    if (r && r.kind !== 'exp') this.escApply(e, [r], null);
    const ch = pl.ctx?.charge;
    if (ch?.hissatsu) this.escApply(e, T.t4.fx, `必殺「${T.t4.name}」`, { big: true });
    else if (ch?.t3 && T.t3) this.escApply(e, T.t3.fx, T.t3.label);
    else if (pl.def?.category === 'special' && T.t2 && this.escTier(e) >= 2 && Math.random() < G.t2Chance) this.escApply(e, T.t2.fx, T.t2.label);
  },

  /** 看板の技（仕掛け。castSetup から）にも、段 2 の副次効果 */
  escalateAfterSetup(e) {
    const G = C(this);
    const T = GIRL_ESCALATION[e?.speciesId];
    if (!G || !T?.t2 || this.defeated || this.escTier(e) < 2 || Math.random() >= G.t2Chance) return;
    this.escApply(e, T.t2.fx, T.t2.label);
  },

  /** 効果をまとめて当てる。label があれば、その子の頭上に知らせる */
  escApply(e, list, label, { big = false } = {}) {
    if (!list?.length || !this.exp.units.includes(e)) return;
    if (label) {
      const b = this.body(e);
      this.fx({ type: 'callout', delay: 0.15, x: b.x, y: this.head(e).y - 60, text: `${label}♡`, color: this.theme(e).accent ?? this.theme(e).main, size: big ? 24 : 18, life: 1.6, wobble: big ? 0.1 : 0.04 });
      this.emit('log', 'girlNote', { text: `${e.name}：${label}` });
    }
    for (const fx of list) {
      try { this.escOne(e, fx, label); } catch (err) { console.warn('escalation', fx?.kind, err); }
      if (this.defeated) return;
    }
  },

  escOne(e, fx, label) {
    const G = C(this);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    const turn = this.exp.turnCount ?? 0;
    const run = this.save.currentRun;
    switch (fx.kind) {
      case 'weak': this.gainWeakness(fx.id, fx.pct ?? 1); break;
      case 'spill': if (this.spillOtherOk?.('skillFx') === false) break; this.spillFrom(e, fx.n ?? 1, { piece: Boolean(fx.piece), label: `${label ?? e.name}……こぼれた`, noCallout: true }); break;
      case 'seal': {
        this.sealHero({ turns: fx.turns ?? 2, by: e, label: `${e.name}の封印`, color: th.main });   // 演出と音は sealHero（combatSkillKind.sealFx）
        break;
      }
      case 'node': {
        const ids = ownedHeroNodes(this.p).filter((id) => !(this.p.escNodeLocks ?? []).some((x) => x.id === id));
        if (!ids.length) { this.escExp(e, G.nodeFallbackLevels, null); break; }
        const id = pick(ids);
        const prev = this.closeHeroNode(id, { mode: 'rewrite', by: e });
        if (!prev) break;
        (this.p.escNodeLocks ??= []).push({ id, prev, by: e.name });
        const name = heroNodeDef(id)?.name ?? id;
        this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 80, text: `ノード「${name}」が、${e.name}の色に……`, color: th.main, size: 19, life: 2.0, wobble: 0.06 });
        this.fx({ type: 'wash', color: th.main, alpha: 0.2, mode: 'edge', life: 1.0, inSec: 0.05 });
        this.emit('se', { id: 'debuffDeepen', gain: 0.8 });
        this.emit('log', 'girlNote', { text: `${e.name}に、勇者のウェブのノード「${name}」を書き換えられた（この階のあいだ閉じる。階を移ると戻る）` });
        this.emit('persist');
        break;
      }
      case 'stat': {
        const attr = fx.stat === 'guard' || fx.stat === 'resist' ? this.attrOf(e.speciesId) ?? 'mouth' : null;
        const amt = this.harvestAmount?.(fx.stat, attr, G.stat) ?? 0;
        if (amt > 0) this.harvestTake(e, fx.stat, attr, amt);
        else if (!fx.calm) this.escExp(e, 1, null);   // calm（2026-12-29）：直接は攻めない技からは、代わりに経験値を吸わない
        break;
      }
      case 'status': this.handleEvents(this.conditions.addStatus(fx.id, fx.turns ?? 1), e, null); break;
      case 'call': this.escCall(e, fx.n ?? 3, fx.steps ?? 3); break;
      case 'terrain': this.placeTerrain(e, { terrain: fx.terrain, label: fx.label }); break;
      case 'exp': this.escExp(e, fx.levels ?? 1, null); break;
      case 'buff': {
        let n = 0;
        for (const u of this.exp.units) {
          if (u.kind !== 'enemy' || u.hp <= 0 || chebyshev(u.tx, u.ty, e.tx, e.ty) > (fx.range ?? 3)) continue;
          u.bondPower = Math.min(G.buffCap, (u.bondPower ?? 1) * (fx.mul ?? 1.15));
          const b = this.body(u);
          this.fx({ type: 'burst', delay: 0.05 * n, x: b.x, y: b.y - 20, shapes: ['heart', 'star'], colors: [this.theme(u).main, '#ffd36b'], count: 8, speed: [40, 100], size: [3, 6], life: 0.6, gravity: -40 });
          n += 1;
        }
        if (n) this.emit('se', { id: 'buffGain', tx: e.tx, ty: e.ty, gain: 0.6 });
        break;
      }
      case 'pamper': {
        const hs = this.hs;
        const add = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * (fx.heal ?? 0.05)));
        if (add > 0) { hs.mp += add; this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 20, text: `我慢 +${add}`, style: 'heal' }); }
        const amt = Math.min(fx.maxMp ?? 1, this.harvestHave?.('mpMax', null) ?? 0);
        if (amt > 0) this.harvestTake(e, 'mpMax', null, amt);
        else { const cut = Math.max(1, Math.round(hs.maxMp * G.pamperCut)); hs.maxMp = Math.max(1, hs.maxMp - cut); hs.mp = Math.min(hs.mp, hs.maxMp); this.lossPopup?.('maxMp', cut, { delay: 0.4 }); }
        this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['ほら、楽になったでしょ？ ……そのぶん、こらえる力は、もらっておくね♡', 'よしよし、我慢が戻ったね。……でも、器はちょっと小さくなったよ？', '甘やかされるの、好きでしょ？ ……代わりに、こらえる力、ちょうだい'])); });
        break;
      }
      case 'copy': {
        const id = run.lastHeroSkill;
        const s = id ? RUN_SKILLS_BY_ID[id] : null;
        if (!s || !this.hasSkill(id)) { this.escOne(e, { kind: 'seal', turns: 2 }, label); break; }
        run.skillCd ??= {};
        run.skillCd[id] = Math.max(run.skillCd[id] ?? 0, G.copy.turns);
        const b = this.body(e);
        this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 84, text: `「${s.name}」を写し取った♡`, color: th.main, size: 20, life: 1.8 });
        this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: b.x, y: b.y - 20 }, shapes: ['star', 'heart'], colors: [s.color ?? '#ffe066', th.main], count: 14, size: [4, 8], life: 0.6, glow: true });
        this.fx({ type: 'flow', delay: 0.7, from: { x: b.x, y: b.y - 20 }, to: { x: hb.x, y: hb.y - 20 }, shapes: ['heart', 'star'], colors: [th.main, '#ffffff'], count: 16, size: [4, 9], life: 0.5, glow: true });
        this.emit('log', 'girlNote', { text: `${e.name}に、スキル「${s.name}」を写し取られ、使い返された（${G.copy.turns} ターン使えない）` });
        this.later(0.8, () => { this.escExp(e, G.copy.levels, null); if (this.exp.units.includes(e)) this.speak(e, `あなたの「${s.name}」、わたしの色にしちゃった♡ ……どう？ 自分の技で、されるの`); });
        break;
      }
      case 'reserve': {
        e.reserveAt = turn + (fx.turns ?? 3);
        const b = this.body(e);
        this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 84, text: `予約♡ あと ${fx.turns ?? 3} ターン`, color: th.main, size: 20, life: 1.8 });
        this.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 0.6 });
        this.emit('log', 'girlNote', { text: `${e.name}の予約：${fx.turns ?? 3} ターン後、どこにいても吸いに来る（${e.name}を叩けば取り消せる）` });
        this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(RESERVE_LINES)); });
        break;
      }
      case 'promise': {
        if (this.bound) break;
        run.escPromise = { by: e.id, turn, x: hero.tx, y: hero.ty };
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 90, text: '約束：次のターン、動かないで', color: th.main, size: 20, life: 2.2, wobble: 0.05 });
        this.emit('se', { id: 'heartPop', gain: 0.7 });
        this.emit('log', 'girlNote', { text: `${e.name}と約束させられた：次のターン、動かない（動けば大きく削られる。守れば、${e.name}の次の技が強くなる）` });
        this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(PROMISE_LINES.ask)); });
        break;
      }
      case 'sigil': {
        run.escSigils = (run.escSigils ?? 0) + 1;
        const need = fx.need ?? 3;
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 80, text: `聖印 ${Math.min(need, run.escSigils)}/${need}`, color: '#ffd36b', size: 20, life: 1.6 });
        this.emit('se', { id: 'holyChime', gain: 0.6 });
        if (run.escSigils >= need) {
          run.escSigils = 0;
          this.handleEvents(this.conditions.addStatus('charmed', 1), e, null);
          this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 110, text: '跪かされた……', color: '#ffd36b', size: 24, life: 1.8, wobble: 0.08 });
          this.later(0.7, () => this.escExp(e, G.sigilLevels, null));
          this.emit('log', 'girlNote', { text: `聖印が ${need} つそろい、${e.name}の前に跪かされた（1 ターン動けない）` });
        }
        break;
      }
      case 'mark': {
        run.escMark = { until: turn + G.mark.turns, holder: e.id };
        this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 80, text: `指名の印（${G.mark.turns} ターン）`, color: th.main, size: 20, life: 1.6 });
        this.emit('log', 'girlNote', { text: `${e.name}に「指名の印」をつけられた（${G.mark.turns} ターン。印のある主人公に技を当てた子は強くなり、印はその子へ渡る）` });
        break;
      }
      case 'jar': {
        e.jar = (e.jar ?? 0) + 1;
        const need = fx.need ?? 3;
        const b = this.body(e);
        this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 84, text: `吸い溜め ${Math.min(need, e.jar)}/${need}`, color: th.main, size: 18, life: 1.4 });
        if (e.jar >= need) {
          e.jar = 0;
          this.fx({ type: 'flow', delay: 0.4, from: { x: b.x, y: b.y - 30 }, to: { x: hb.x, y: hb.y - 20 }, shapes: ['heart', 'dot', 'bubble'], colors: [th.main, '#ffffff', '#ffd6ec'], count: 30, size: [4, 10], life: 0.6, glow: true });
          this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 110, text: '溜めたぶん、一気に……♡', color: th.main, size: 24, life: 1.8, wobble: 0.1 });
          this.later(0.6, () => { this.escExp(e, G.jarLevels, null); this.spillFrom(e, 2, { label: '吸い溜めを浴びて、こぼれた', noCallout: true }); });
        }
        break;
      }
      case 'shoo': {
        let n = 0;
        for (const u of this.exp.units) {
          if (u === e || u.kind !== 'enemy' || u.hp <= 0 || chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 2) continue;
          if (this.bound?.binders.some((b) => b.unit === u)) continue;
          for (let k = 0; k < 2; k++) this.escStepAway(u, hero);
          n += 1;
        }
        e.hoardUntil = turn + G.shoo.turns;
        const b = this.body(e);
        this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 84, text: n ? 'この子は、わたしだけの♡ ……あっち行って' : 'ひとりじめ♡', color: th.main, size: 18, life: 1.8 });
        this.emit('log', 'girlNote', { text: `${e.name}が、ほかの子を追い払って、ひとりじめにした（${G.shoo.turns} ターン、${e.name}の技が強い）` });
        break;
      }
      case 'share': {
        e.shareUntil = turn + (fx.turns ?? 4);
        const b = this.body(e);
        this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 84, text: `くっついて、感覚共有（${fx.turns ?? 4} ターン）`, color: th.main, size: 18, life: 1.8 });
        this.emit('log', 'girlNote', { text: `${e.name}にくっつかれて、感覚がつながった（そばにいるあいだ、ほかの子の技が当たるたび、経験値も吸われる）` });
        break;
      }
      default: break;
    }
  },

  /** 経験値を levels 段ぶん吸う（その子が育つ） */
  escExp(e, levels, text) {
    if (!(levels > 0) || this.defeated) return 0;
    const res = this.drainHeroExp(0, { exact: this.expForLevels(levels), quiet: true });
    if (!(res?.lost > 0)) return 0;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.gainDrainExperience(e, res.units ?? 0, { shown: res.lost });
    if (this.exp.units.includes(e)) {
      const b = this.body(e);
      this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: b.x, y: b.y - 20 }, shapes: ['heart', 'dot'], colors: ['#ff7ab8', '#ffffff', this.theme(e).main], count: 10 + 3 * levels, size: [3, 7], life: 0.6, glow: true });
    }
    this.fx({ type: 'damage', delay: 0.15, x: hb.x + (Math.random() - 0.5) * 40, y: this.head(hero).y - 30, text: `EXP -${res.lost.toLocaleString()}`, style: 'exp', big: levels >= 3, drain: e.id });
    if (text) this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text, color: this.theme(e).main, size: 16, life: 1.2 });
    this.emit('se', { id: 'expLeak', gain: 0.6 + 0.08 * Math.min(5, levels) });
    this.exp.refresh?.();
    return res.lost;
  },

  /** 呼び寄せ：まわりの子（近い順に n 人）が、主人公のほうへ steps 歩ずつ寄ってくる（その子たちが歩く。主人公は動かない） */
  escCall(e, n, steps) {
    const G = C(this);
    const hero = this.exp.hero;
    const list = this.exp.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.npcHold
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1 && chebyshev(u.tx, u.ty, e.tx, e.ty) <= G.call.range
      && !this.bound?.binders.some((b) => b.unit === u))
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty)).slice(0, n);
    const th = this.theme(e);
    const b = this.body(e);
    this.fx({ type: 'ring', x: b.x, y: b.y + 20, r: 120, squash: 0.5, color: th.main, width: 4, alpha: 0.6, life: 0.7 });
    this.emit('se', { id: 'surroundSting', gain: 0.45 });
    this.callOutFx(e, list);   // 声の輪と、呼ばれた子の返事（2026-12-28）
    if (!list.length) return 0;
    this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['みんな、こっち♡ ……この子、つかまえたよ', 'ねえ、ここにいるよー♡ ……早く来て', 'いいの見つけた♡ ……みんなで分けよ？'])); });
    for (const u of list) {
      u.aware = true;
      const ub = this.body(u);
      this.fx({ type: 'telegraph', from: { x: ub.x, y: ub.y - 20 }, to: { x: this.body(hero).x, y: this.body(hero).y - 20 }, color: this.theme(u).main, width: 3, alpha: 0.5, life: 0.6 });
      for (let k = 0; k < steps; k++) {
        this.later(0.2 + k * G.call.stepSec, () => {
          if (!this.exp.units.includes(u) || chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1 || this.defeated) return;
          const fx0 = u.tx;
          const fy0 = u.ty;
          if (this.exp.stepTowardUnit?.(u, hero)) {   // ターンの外の 1 歩。2026-12-28：歩いて見せる（前は、マスからマスへ、ぱっと移っていた）
            u.fromX = u.tx; u.fromY = u.ty;
            u.glide = { path: [{ x: fx0, y: fy0 }, { x: u.tx, y: u.ty }], fx: fx0, fy: fy0, at: nowSec(), dur: G.call.stepSec };
            this.exp.emit?.('unitStep', u);
          }
          this.exp.refresh?.();
        });
      }
    }
    this.emit('log', 'girlNote', { text: `${e.name}の呼び寄せ：${list.map((u) => u.name).join('・')}が、寄ってくる` });
    return list.length;
  },

  /** 主人公から遠ざかる 1 歩（追い払われた） */
  escStepAway(u, hero) {
    let best = null;
    let bestD = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = u.tx + dx;
      const y = u.ty + dy;
      if ((!dx && !dy) || !this.exp.walk(x, y) || this.exp.unitAt(x, y)) continue;
      if (!climbOk(this.exp.map, u.tx, u.ty, x, y)) continue;   // 2026-12-12：段差をよじ登らない
      const d = chebyshev(x, y, hero.tx, hero.ty);
      if (d > bestD) { best = { x, y }; bestD = d; }
    }
    if (!best) return false;
    u.moveTo(best.x, best.y);
    u.fromX = u.tx;
    u.fromY = u.ty;
    return true;
  },

  /** ターンごと（planIntents から）：約束の答え合わせ・予約の時が来た・印の期限 */
  escalateTurn() {
    const G = C(this);
    if (!G || this.defeated) return;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const turn = this.exp.turnCount ?? 0;
    const P = run.escPromise;
    if (P && turn > P.turn) {
      run.escPromise = null;
      const e = this.exp.units.find((u) => u.id === P.by && u.hp > 0);
      if (e && !this.bound) {
        const hb = this.body(hero);
        if (hero.tx !== P.x || hero.ty !== P.y) {
          this.emit('se', { id: 'girlMock', gain: 0.75, params: { k: 0.4 } });   // 2026-12-07：音の足りなかった場面
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: '約束を、やぶった……', color: '#ff4fa3', size: 22, life: 1.8, wobble: 0.08 });
          const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(this.hs.maxMp * G.promise.brokeMpRate * this.defMul({ soft: true }))));
          if (mp > 0) { this.hs.mp -= mp; this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 20, text: `我慢 -${mp}`, style: 'mp', big: true }); }
          this.later(0.3, () => this.escExp(e, G.promise.brokeLevels, null));
          this.speak(e, pick(PROMISE_LINES.broke));
          this.emit('log', 'girlNote', { text: `${e.name}との約束をやぶった（我慢と経験値を、大きく削られた）` });
        } else {
          e.promiseBoost = true;
          this.speak(e, pick(PROMISE_LINES.kept));
          this.emit('log', 'girlNote', { text: `${e.name}との約束を守った（${e.name}の次の技が強くなる）` });
        }
      }
    }
    if (run.escMark && run.escMark.until < turn) run.escMark = null;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.reserveAt == null) continue;
      if (e.hp <= 0) { e.reserveAt = null; continue; }
      const left = e.reserveAt - turn;
      if (left > 0) {
        if (this.exp.map.isVisible(e.tx, e.ty)) this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 50, text: `予約まで あと ${left}`, color: this.theme(e).main, size: 15, life: 1.0, rise: 8 });
        continue;
      }
      e.reserveAt = null;
      if (this.bound) continue;
      this.escReserveFire(e);
    }
  },

  /** 予約の時が来た：どこにいても、主人公の隣へ来て、吸う */
  escReserveFire(e) {
    const G = C(this);
    const hero = this.exp.hero;
    const W = 0.7;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(e) === false) {   // 2026-12-12：隣でも、高台の上と下なら寄り直す
      const p = this.exp.freeNear?.(hero.tx, hero.ty);
      if (p && chebyshev(p.x, p.y, hero.tx, hero.ty) <= 1 && reachOk(this.exp.map, p.x, p.y, hero.tx, hero.ty)) {
        const from = this.body(e), x0 = e.tx, y0 = e.ty;
        e.moveTo(p.x, p.y);
        e.fromX = e.tx;
        e.fromY = e.ty;
        e.aware = true;
        this.emit('se', { id: 'clonePuff', tx: e.tx, ty: e.ty, gain: 0.8, delay: this.warpVisual(e, x0, y0, from, { color: this.theme(e).main, dur: W }) * 0.62 });   // 約束の光で、そこへ（2026-12-28。前は、煙だけで、ぱっと隣に立っていた）
      }
    }
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    const at = this.spot(e.tx, e.ty, 144);
    const th = this.theme(e);
    this.fx({ type: 'callout', x: at.x, y: at.y, text: '予約の時間♡', color: th.main, size: 24, life: 1.6, wobble: 0.1 });
    this.fx({ type: 'wash', color: th.main, alpha: 0.25, mode: 'edge', life: 1.0, inSec: 0.05 });
    this.emit('se', { id: 'chargeRise', gain: 0.9, params: { sec: 0.8, big: 0 } });
    this.speak(e, pick(RESERVE_COME));
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(this.hs.maxMp * G.reserve.mpRate * this.defMul({ e }))));
    if (mp > 0) { this.hs.mp -= mp; this.fx({ type: 'damage', delay: 0.5, x: this.body(hero).x, y: this.head(hero).y - 20, text: `我慢 -${mp}`, style: 'mp', big: true, drain: e.id }); }
    this.later(0.6, () => this.escExp(e, G.reserve.levels, null));
    this.exp.refresh?.();
  },

  /** 主人公の攻撃が当たった（onEnemyDamaged から）：予約を取り消す */
  escDamaged(e) {
    if (e?.reserveAt == null) return;
    e.reserveAt = null;
    const b = this.body(e);
    this.fx({ type: 'callout', se: ['shakeOff', 1], x: b.x, y: this.head(e).y - 50, text: '予約、取り消し……', color: '#9fe3ff', size: 16, life: 1.2 });
  },

  /** 階を移る（combatFloor から）：書き換えられたノードが戻る。約束・指名・聖印は消える */
  escalateFloorStart() {
    const p = this.p;
    const names = [];
    for (const x of p.escNodeLocks ?? []) { this.restoreSpilledNode(x.prev); names.push(heroNodeDef(x.id)?.name ?? x.id); }
    p.escNodeLocks = [];
    const run = this.save.currentRun;
    run.escPromise = null;
    run.escMark = null;
    run.escSigils = 0;
    if (names.length) this.emit('log', 'girlNote', { text: `書き換えられたノードが、元に戻った（${names.join('・')}）` });
  }
};
