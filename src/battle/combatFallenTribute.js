// File: src/battle/combatFallenTribute.js
// 堕ちた仲間の献上（2026-12-05）：主人公から吸う → サキュバスに献上する → 見返りに、さらなる力をもらう
//   吸った量は e.tribute に貯まる（combatBind.gainDrainExperience → companionFallenFed）
//   拘束が終わる・tributeLv レベルぶん吸うと、その階のサキュバス（主）のもとへ歩いて献上する（叩いて倒せば、献上されずに散る）
//   献上：主が強くなる（吸う量・HP・ウェブ）。堕ちた子のウェブ（data/fallenWebs.js）に点が入り、段が開くと、その場で新しい力
//   ウェブは冒険をまたいで残る（persistent.companions[id].fallenWeb）。数値は balance.companions.fallen
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { COMPANIONS } from '../data/companions.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { MISTRESS_LINES } from '../data/dialogue/fallenCompanions.js';
import { FALLEN_WEBS, fallenWebState, fallenWebOpen, fallenWebHas, fallenWebAdd } from '../data/fallenWebs.js';
import { expNeeded } from './damage.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { pickSafe, fmt } from '../core/util.js';

const FB = (c) => c.B.companions?.fallen ?? {};

export const fallenTributeMethods = {
  /** 堕ちた子の、仲間としての記録（persistent） */
  fallenPc(e) {
    return e?.fallenCompanion ? this.p.companions?.[e.fallenCompanion] ?? null : null;
  },
  /** その子のウェブで、その効果が開いているか */
  fallenHas(e, key) {
    const pc = this.fallenPc(e);
    return Boolean(pc && fallenWebHas(pc, e.speciesId, key, this.B));
  },

  /** 出てきたとき：開いているノードの力を、ぜんぶ身につける */
  fallenWebApply(e) {
    const pc = this.fallenPc(e);
    if (!pc) return;
    fallenWebState(pc);
    for (const x of fallenWebOpen(pc, e.speciesId, this.B)) this.fallenNodeApply(e, x.node);
  },
  /** ノード 1 つの力（その場で効くもの） */
  fallenNodeApply(e, node) {
    const F = FB(this);
    const fx = node?.fx ?? {};
    if (fx.ability && !(e.absorbed ?? []).includes(fx.ability)) e.absorbed = [...(e.absorbed ?? []), fx.ability];
    if (fx.boost) e.girlBoost = (e.girlBoost ?? 1) * (fx.boostMul ?? F.powerBoost ?? 1.15);
    if (fx.core) {
      const m = F.coreMul ?? 1.3;
      e.girlBoost = (e.girlBoost ?? 1) * m;
      e.maxHp = Math.round(e.maxHp * m);
      e.hp = Math.min(e.maxHp, Math.round(e.hp * m));
    }
  },

  /** 主人公から吸った（gainDrainExperience から）：献上ぶんに貯める */
  companionFallenFed(e, amount) {
    if (!e?.fallenCompanion || !(amount > 0)) return;
    e.tribute = (e.tribute ?? 0) + amount;
    if (this.bound?.binders?.some((b) => b.unit === e)) e.tributeBind = true;
  },

  /** 献上しに行く時か（拘束が終わった・たくさん吸った） */
  fallenTributeReady(e) {
    if (!(e.tribute > 0)) return false;
    if (this.bound?.binders?.some((b) => b.unit === e)) return false;
    if (e.tributeBind) return true;
    const hs = this.hs;
    return e.tribute >= expNeeded(hs.level ?? 1, this.B) * (FB(this).tributeLv ?? 0.25);
  },

  /** その仲間の「ご主人さま」の候補（相性のいい子。どのステージにも 1 人以上。balance.companions.fallen.mistressOf） */
  fallenMistressList(id) {
    const v = FB(this).mistressOf?.[id];
    return (Array.isArray(v) ? v : v ? [v] : ['secretarySucc']).filter((sp) => ENEMIES_BY_ID[sp]);
  },
  /** 呼ぶご主人さま：その階の子と同じステージの候補（いなければ、候補のどれか） */
  fallenMistressSpecies(id) {
    const list = this.fallenMistressList(id);
    const count = {};
    for (const u of this.exp?.units ?? []) {
      const st = u.kind === 'enemy' && !u.fallenCompanion ? ENEMIES_BY_ID[u.speciesId]?.stage : null;
      if (st != null && st < 99) count[st] = (count[st] ?? 0) + 1;
    }
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
    const here = list.filter((sp) => String(ENEMIES_BY_ID[sp].stage) === top);
    return pickSafe(here.length ? here : list);
  },
  /** 献上を受ける子：呼ばれた主 → その階にいる、候補の子（いちばん近い子） */
  fallenMistress(e) {
    const ex = this.exp;
    const ok = (u) => u.kind === 'enemy' && u.hp > 0 && u !== e && !u.fallenCompanion && !u.decoyOf;
    const own = ex.units.find((u) => ok(u) && u.fallenMistressOf === e.fallenCompanion);
    if (own) return own;
    const list = this.fallenMistressList(e.fallenCompanion);
    const m = ex.units.filter((u) => ok(u) && list.includes(u.speciesId))
      .sort((a, b) => chebyshev(a.tx, a.ty, e.tx, e.ty) - chebyshev(b.tx, b.ty, e.tx, e.ty))[0] ?? null;
    if (m) m.fallenMistressOf = e.fallenCompanion;
    return m;
  },

  /** 主のサキュバスを呼ぶ（その子から mistressDist マス先。1 つの階で summonMax 回まで） */
  fallenSummonMistress(e, { quiet = false } = {}) {
    const F = FB(this);
    const ex = this.exp;
    const pc = this.fallenPc(e);
    if (!pc) return null;
    const key = this.floorKey?.() ?? ex.turnCount;
    if (e.summonKey !== key) { e.summonKey = key; e.summons = 0; }
    if ((e.summons ?? 0) >= (F.summonMax ?? 2)) return null;
    pc.mistress = this.fallenMistressSpecies(e.fallenCompanion);
    const [lo, hi] = F.mistressDist ?? [6, 14];
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), e.tx, e.ty);
    const cands = [];
    for (let y = 1; y < ex.map.h - 1; y++) for (let x = 1; x < ex.map.w - 1; x++) {
      const d = dist[y * ex.map.w + x];
      if (d >= lo && d <= hi && ex.walk(x, y) && !ex.unitAt(x, y) && chebyshev(x, y, ex.hero.tx, ex.hero.ty) > 3) cands.push({ x, y });
    }
    const spot = pickSafe(cands) ?? ex.freeNear(e.tx, e.ty);
    const m = spot ? ex.spawnEnemy(pc.mistress, spot.x, spot.y, e.level ?? null) : null;
    if (!m) return null;
    e.summons = (e.summons ?? 0) + 1;
    m.fallenMistressOf = e.fallenCompanion;
    m.enter = { how: 'magic', say: `「ご主人さま」${m.name}♡` };
    if (!quiet && ex.map.isVisible(m.tx, m.ty)) {
      const mb = this.body(m);
      this.fx({ type: 'swirl', x: mb.x, y: mb.y - 30, shapes: ['heart'], colors: ['#ff4fa3', '#2a0d24', '#ffd6ec'], count: 18, r0: 80, r1: 6, turns: 1.4, life: 1.1, size: [4, 9] });
      this.later(0.6, () => { if (ex.units.includes(m)) this.speak(m, pickSafe(MISTRESS_LINES.summon)); });
    }
    const C = COMPANIONS[e.fallenCompanion];
    if (!quiet) this.emit('log', 'girlNote', { text: `堕ちた${C.name}の「ご主人さま」、${m.name}が、この階に来ている……（${C.name}は、吸った経験値を、この子に献上しに行く）` });
    return m;
  },

  /** 予告の札：献上しに行くところ */
  companionFallenIntent(e) {
    if (e?.riteHold) return this.riteIntent?.(e) ?? null;
    if (!e?.carrying || !e.fallenCompanion) return null;
    const m = e.carryTo && this.exp.units.includes(e.carryTo) ? e.carryTo : null;
    return { kind: 'move', label: m ? `${m.name}に献上しに行く` : '献上しに行く', sub: `吸った経験値（${fmt(e.tribute ?? 0)}）を捧げに行く。叩いて倒せば、献上されずに散る` };
  },

  /**
   * その子の番（exploration.actEnemy から）：奪った力・献上しに行く。この番を使ったら true
   */
  companionFallenAct(e, boundPhase = false) {
    if (e?.riteHold) return true;   // 献上の儀式の最中（2026-12-05。combatCompanionEvents.js）：勇者さまが来るまで、捧げ続けている
    if (!e?.fallenCompanion || e.hp <= 0) return false;
    if (this.bound?.binders?.some((b) => b.unit === e)) return false;
    this.fallenPowerTurn(e, boundPhase);
    if (!this.fallenTributeReady(e)) return false;
    const ex = this.exp;
    if (this.fallenHas(e, 'core')) { this.fallenOffer(e, e); return true; }   // 完全な堕落：運ばない
    let m = this.fallenMistress(e);
    if (!m) m = this.fallenSummonMistress(e);
    if (!m) return false;   // 呼べない：吸った分を抱えたまま、また責めに来る
    const C = COMPANIONS[e.fallenCompanion];
    if (!e.carrying || e.carryTo !== m) {
      e.carrying = true;
      e.carryTo = m;
      if (ex.map.isVisible(e.tx, e.ty)) {
        const eb = this.body(e);
        this.speak(e, pickSafe(ENEMY_DIALOGUE[e.speciesId]?.sys?.carry));
        this.emit('se', { id: 'companionPeril', gain: 0.85, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
        this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 70, text: '献上しに行く♡', color: '#ff7ab8', size: 20, life: 1.8, wobble: 0.05 });
        this.fx({ type: 'burst', x: eb.x, y: eb.y - 30, shapes: ['heart'], colors: ['#ff4fa3', '#ffd6ec', C.ring], count: 10, speed: [30, 90], size: [3, 7], life: 0.9, gravity: -60 });
      }
      this.emit('log', 'girlNote', { text: `堕ちた${C.name}が、勇者さまから吸った経験値（${fmt(e.tribute)}）を抱えて、${m.name}のもとへ向かう……（献上されると、ふたりとも強くなる。叩いて倒せば止められる）` });
    }
    const steps = this.fallenHas(e, 'quickCarry') ? 2 : 1;
    for (let i = 0; i < steps && chebyshev(e.tx, e.ty, m.tx, m.ty) > 1; i++) if (!ex.stepTowardUnit(e, m)) break;
    if (chebyshev(e.tx, e.ty, m.tx, m.ty) <= 1) this.fallenOffer(e, m);
    return true;
  },

  /** 献上：主が強くなり、堕ちた子のウェブが伸びる（m === e なら、自分の中へ） */
  fallenOffer(e, m) {
    const F = FB(this);
    const ex = this.exp;
    const pc = this.fallenPc(e);
    if (!pc) return;
    const id = e.fallenCompanion;
    const C = COMPANIONS[id];
    const D = ENEMY_DIALOGUE[e.speciesId]?.sys ?? {};
    const self = m === e;
    const dbl = this.fallenHas(e, 'doubleTribute') ? 2 : 1;
    const amount = e.tribute ?? 0;
    e.tribute = 0;
    e.tributeBind = false;
    e.carrying = false;
    e.carryTo = null;
    e.offers = (e.offers ?? 0) + 1;
    const w = fallenWebState(pc);
    w.offers += 1;
    const notes = [];
    if (self) {
      e.girlBoost = (e.girlBoost ?? 1) * (1 + (F.selfBoost ?? 0.1) * dbl);
      notes.push(`吸う量 ×${e.girlBoost.toFixed(2)}`);
    } else {
      m.girlBoost = (m.girlBoost ?? 1) * (1 + (F.offerBoost ?? 0.1) * dbl);
      m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * (F.offerHeal ?? 0.5)));
      const mw = Object.fromEntries(Object.entries(F.mistressWeb ?? {}).map(([k, v]) => [k, v * dbl]));
      this.treeGain?.(m, mw, m);
      if (this.fallenHas(e, 'callMistress')) { m.lured = true; m.girlBoost *= F.callBoost ?? 1.2; }
      pc.mistress = m.speciesId;   // いまのご主人さま（形見の画面に出る）
      const pair = this.fallenPairOffer(e, m, dbl);   // 組み合わせの力（相性のいいご主人さま）
      notes.push(`${m.name}の吸う量 ×${m.girlBoost.toFixed(2)}`);
      if (pair) notes.push(pair);
    }
    if (this.fallenHas(e, 'kiss')) {
      e.hp = e.maxHp;
      e.girlBoost = (e.girlBoost ?? 1) * (F.kissBoost ?? 1.15);
      notes.push(`ごほうびの口づけ（${C.name}の吸う量 ×${e.girlBoost.toFixed(2)}）`);
    }
    // ウェブ：献上の枝と、遅れているほうの枝
    const n = (F.webPts ?? 2) * dbl;
    const other = (w.pts.power ?? 0) <= (w.pts.memory ?? 0) ? 'power' : 'memory';
    const opened = fallenWebAdd(pc, e.speciesId, { tribute: n, [other]: n }, this.B);
    for (const x of opened) this.fallenNodeApply(e, x.node);
    this.emit('persist');
    // 演出
    const seen = ex.map.isVisible(e.tx, e.ty) || (!self && ex.map.isVisible(m.tx, m.ty));
    if (seen) {
      const eb = this.body(e);
      const mb = this.body(m);
      this.speak(e, pickSafe(self ? D.selfOffer : D.offer));
      if (!self) {
        this.fx({ type: 'beam', from: { x: eb.x, y: eb.y - 40 }, to: { x: mb.x, y: mb.y - 40 }, color: '#ff4fa3', width: 14, life: 1.1 });
        for (let i = 0; i < 6; i++) {
          const t = (i + 1) / 7;
          this.fx({ type: 'burst', delay: 0.1 * i, x: eb.x + (mb.x - eb.x) * t, y: eb.y - 40 + (mb.y - eb.y) * t, shapes: ['heart'], colors: ['#ff4fa3', '#ffd6ec'], count: 3, speed: [10, 40], size: [4, 7], life: 0.7, gravity: -30 });
        }
        this.fx({ type: 'swirl', delay: 0.6, x: mb.x, y: mb.y - 30, shapes: ['heart'], colors: ['#ff4fa3', '#2a0d24', '#ffd6ec'], count: 18, r0: 70, r1: 6, turns: 1.3, life: 1.0, size: [4, 9] });
        this.fx({ type: 'callout', delay: 0.7, x: mb.x, y: this.head(m).y - 70, text: `献上♡ ${fmt(amount)}`, color: '#ff4fa3', size: 22, life: 2.0, wobble: 0.05 });
        this.later(1.3, () => { if (ex.units.includes(m)) this.speak(m, pickSafe(MISTRESS_LINES.praise)); });
        if (this.fallenHas(e, 'callMistress')) this.later(3.0, () => { if (ex.units.includes(m)) this.speak(m, pickSafe(MISTRESS_LINES.toHero)); });
      } else {
        this.fx({ type: 'swirl', x: eb.x, y: eb.y - 30, shapes: ['heart'], colors: ['#ff4fa3', '#2a0d24', C.ring], count: 20, r0: 80, r1: 6, turns: 1.5, life: 1.1, size: [4, 9] });
        this.fx({ type: 'callout', delay: 0.4, x: eb.x, y: this.head(e).y - 70, text: `自分の中へ♡ ${fmt(amount)}`, color: '#ff4fa3', size: 22, life: 2.0, wobble: 0.05 });
      }
      if (this.fallenHas(e, 'kiss')) this.later(2.2, () => { if (ex.units.includes(e)) this.speak(e, pickSafe(D.reward)); });
      opened.forEach((x, i) => {
        this.fx({ type: 'callout', delay: 1.4 + i * 0.6, x: eb.x, y: this.head(e).y - 100 - i * 26, text: `${x.branch === 'core' ? '★' : '♡'} ${x.node.name}`, color: x.branch === 'core' ? '#ffd36b' : C.ring, size: 18, life: 2.2, rise: 12 });
      });
      this.emit('se', { id: 'heartPop', tx: m.tx, ty: m.ty, gain: 0.8 });
      this.emit('se', { id: 'holyChime', delay: 0.6, tx: m.tx, ty: m.ty, gain: 0.5 });
    }
    const where = seen ? '' : '（どこかで、甘い声がした）';
    this.emit('log', 'girlNote', { text: `${where}堕ちた${C.name}が、勇者さまから吸った経験値 ${fmt(amount)} を、${self ? '自分の中へ取りこんだ' : `${m.name}に献上した`}……（${notes.join('・')}）` });
    for (const x of opened) this.emit('log', 'girlNote', { text: `堕ちた${C.name}は、見返りに力をもらった：${x.branch === 'core' ? '★' : ''}「${x.node.name}」${x.node.desc}` });
  },

  /**
   * 組み合わせの献上（2026-12-05）：その仲間と相性のいいご主人さま（mistressOf の候補）にだけ起きること。説明の文を返す
   *   僧侶ちゃん：反転した加護を分け与える（まわりの子を癒やす力・全快）
   *   魔法使いちゃん：術式を覚えさせる（魔法を唱えやすく・強く。はじめの 1 回）
   *   武闘家ちゃん：稽古をつけて、進級させる（献上のたびに、もっと上へ。見習いサキュバスは「一人前」に）
   */
  fallenPairOffer(e, m, dbl = 1) {
    const F = FB(this);
    const id = e.fallenCompanion;
    if (!this.fallenMistressList(id).includes(m.speciesId)) return null;
    const ex = this.exp;
    const vis = ex.map.isVisible(m.tx, m.ty);
    const mb = this.body(m);
    m.girlBoost = (m.girlBoost ?? 1) * (1 + (F.pairBoost ?? 0.1) * dbl);
    let text = null;
    let say = null;
    if (id === 'priest') {
      if (!(m.absorbed ?? []).includes('blessing')) m.absorbed = [...(m.absorbed ?? []), 'blessing'];
      m.hp = m.maxHp;
      text = `反転した加護を分け与えた：${m.name}も、まわりの子を癒やす`;
      say = 'ご主人さまにも……わたしの加護を♡ ずっと、倒れないでくださいね';
      if (vis) this.fx({ type: 'burst', delay: 0.9, x: mb.x, y: mb.y - 40, shapes: ['fluff', 'heart'], colors: ['#ffffff', '#ffd36b', '#ff4fa3'], count: 16, speed: [30, 110], size: [4, 8], life: 1.0, gravity: -50 });
    } else if (id === 'mage') {
      if (!m.mageLearned) {
        m.mageLearned = true;
        const W = this.B.companions?.witch ?? {};
        m.girlBoost *= W.learnBoost ?? 1.4;
        m.toughMul = (m.toughMul ?? 1) / (W.learnTough ?? 1.3);
        text = `術式を、ぜんぶ教えた：${m.name}は、どの魔法も唱えやすく、強くなった`;
        say = 'わたしの術式……ぜんぶ、あげる。あの人を、もっと溶かして♡';
      } else text = `術式を磨いた：${m.name}の魔法が、もっと強く`;
      if (vis) this.fx({ type: 'glyph', delay: 0.8, x: mb.x, y: mb.y + 30, style: 'star', color: '#9b7bff', sub: '#ff4fa3', r: 100, life: 1.8, spin: 1.4 });
    } else if (id === 'monk') {
      m.trnPromoted = (m.trnPromoted ?? 0) + 1;
      m.girlBoost *= 1 + (F.pairBoost ?? 0.1) * dbl;
      if (m.speciesId === 'traineeSuccubus') m.name = m.trnPromoted >= 2 ? 'もっと上のサキュバス' : '一人前のサキュバス';
      text = m.trnPromoted >= 2 ? `稽古をつけた：${m.name}は、もっと上へ` : `稽古をつけた：${m.name}は、ひと回り強くなった`;
      say = 'よーし、稽古の成果だね！ ご主人さま、一人前だよ♡';
      if (vis) this.fx({ type: 'burst', delay: 0.8, x: mb.x, y: mb.y - 40, shapes: ['star', 'heart'], colors: ['#ff5577', '#ffd36b', '#ffffff'], count: 16, speed: [40, 140], size: [3, 7], life: 0.9, gravity: -40 });
    }
    if (vis && text) {
      this.fx({ type: 'callout', delay: 1.0, x: mb.x, y: this.head(m).y - 100, text: text.split('：')[0], color: COMPANIONS[id].ring, size: 18, life: 2.0, rise: 10 });
      if (say) this.later(2.6, () => { if (ex.units.includes(e)) this.speak(e, say); });
    }
    return text;
  },

  /** 倒された（companionFallenKilled から）：抱えていた献上ぶんは、散る */
  fallenTributeLost(e) {
    if (!(e?.tribute > 0)) return;
    const C = COMPANIONS[e.fallenCompanion];
    this.emit('log', 'girlNote', { text: `堕ちた${C.name}が抱えていた経験値（${fmt(e.tribute)}）は、献上されずに散った` });
    e.tribute = 0;
  },

  /** 奪った力の枝：祈り・呪い・飛びつき（その子の番ごと） */
  fallenPowerTurn(e, boundPhase) {
    const F = FB(this);
    const ex = this.exp;
    const hero = ex.hero;
    if (!hero) return;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    const vis = ex.map.isVisible(e.tx, e.ty);
    const D = ENEMY_DIALOGUE[e.speciesId]?.sys ?? {};
    if (this.fallenHas(e, 'prayer') && this.bound && d <= (F.prayerRange ?? 4) && vis) {
      const cut = this.fallenMpCut(F.prayerMp ?? 0.02, e);
      if (cut > 0 && Math.random() < 0.5) this.speak(e, pickSafe(D.prayer));
    }
    if (this.fallenHas(e, 'curse') && !this.bound && vis && d <= (F.curseRange ?? 5) && d >= 2) {
      e.curseT = (e.curseT ?? 0) + 1;
      if (e.curseT >= (F.curseEvery ?? 4)) {
        e.curseT = 0;
        const eb = this.body(e);
        const hb = this.body(hero);
        this.fx({ type: 'beam', from: { x: eb.x, y: eb.y - 50 }, to: { x: hb.x, y: hb.y - 40 }, color: '#ff7ab8', width: 8, life: 0.7 });
        this.fallenMpCut(F.curseMp ?? 0.03, e);
        this.speak(e, pickSafe(D.curse));
      }
    }
    if (this.fallenHas(e, 'dash') && !boundPhase && !this.bound && !e.carrying && d >= 3 && d <= (F.dashRange ?? 4)) {
      let moved = false;
      for (let i = 0; i < (F.dashSteps ?? 2) && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 2; i++) if (ex.stepTowardUnit(e, hero)) { moved = true; e.fromX = e.tx; e.fromY = e.ty; }
      if (moved && vis) {
        const eb = this.body(e);
        this.fx({ type: 'burst', x: eb.x, y: eb.y - 20, shapes: ['heart', 'star'], colors: ['#ff4fa3', '#ffd6ec'], count: 8, speed: [40, 120], size: [3, 6], life: 0.6, gravity: 40 });
        this.speak(e, pickSafe(D.dash));
      }
    }
  },

  /** 我慢を最大の rate だけ削る（削れた量） */
  fallenMpCut(rate, e) {
    const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * rate * this.defMul({ soft: true, e })));
    if (!(cut > 0)) return 0;
    this.hs.mp -= cut;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' });
    if (e) this.emit('se', { id: 'heartPop', tx: hero.tx, ty: hero.ty, gain: 0.4 });
    return cut;
  }
};

export { FALLEN_WEBS };
