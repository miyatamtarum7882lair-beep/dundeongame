// File: src/battle/combatLewdAllyTech.js
// Combat のメソッド群：エロ味方の「その子の技」（2026-12-11 強化（2）。data/lewdAllies.js の LEWD_TECHS・数値は balance.lewdAllies.tech）
//   every ターンごとに、その子の技を 1 つ（ウェブの 4 本目の枝 TECH_BRANCH で強くなる。techCut で間が縮む）。どれも主人公の損にしかならない
//   メイド：ご報告（階の子を呼ぶ・我慢の残りを大声で）・代弁のお願い（主人公の本音を、女の子に伝える）・お茶会（選択肢：座ると、女の子が招かれる）
//   ギャル：自撮り（とろけた顔を撮って、女の子に見せる。写真は拠点まで残る）・ハート目の魔法（見とれ癖）・ゲームしよ（選択肢：ズルで、ぜったい負ける）
//   チャイナ：足払い（転ばせて、見下ろさせる）・気の吸い出し（主人公の気を、女の子へ流す）・稽古（選択肢：押さえこみの型を、女の子に教える）
//   3 人共通：こっそり出しちゃお（我慢が減ると誘う選択肢。受けると、その子の手で果てる……でも匂いで階じゅうの子が寄ってくる）・しぐさ（歩いているときの小さな誘惑）
//   主人公は話さない：気持ちは、頭の上のト書き（〜Hero の台詞）と、女の子たちの言葉で出す
import { chebyshev } from '../dungeon/gridMath.js';
import { LEWD_ALLIES, LEWD_TECHS, LEWD_RELEASE, LEWD_GESTURES, LEWD_WEBS, TECH_BRANCH, lewdAllyState } from '../data/lewdAllies.js';
import { enemyLevelUp } from './enemyStats.js';
import { unitsLevelDrainMul } from './drainLevel.js';
import { pickSafe } from '../core/util.js';

const TB = (c) => c.B.lewdAllies?.tech ?? {};
const CFG = { maidAlly: 'maid', gyaruAlly: 'gyaru', chinaAlly: 'china', loverAlly: 'lover' };
const HANDS = ['グー', 'チョキ', 'パー'];
/** 台詞の {g}（女の子の名前）・{p}（我慢の残り %）・{n}（写真の枚数）を埋める */
export const fillLine = (s, v = {}) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : m));
const shuffled = (a) => {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const methodOf = (key) => `tech${key[0].toUpperCase()}${key.slice(1)}`;

export const lewdTechMethods = {
  lewdTechCfg(id, key) {
    return TB(this)[CFG[id]]?.[key] ?? {};
  },
  /** その子の台詞（{g} などを埋める）。lines：その子の台詞の表 */
  lewdLine(id, key, vars) {
    const line = pickSafe(LEWD_ALLIES[id]?.lines?.[key]);
    return line ? fillLine(line, vars) : null;
  },
  /** 主人公の胸の内（話さないので、頭の上のト書き） */
  lewdHeroThought(id, key, delay = 0.8) {
    const t = this.lewdLine(id, key);
    if (!t) return;
    const hero = this.exp.hero;
    this.fx({ type: 'callout', delay, x: this.body(hero).x, y: this.head(hero).y - 128, text: t, color: '#e8d8f0', size: 16, life: 2.2, rise: 6 });
  },
  /** 女の子に、ひとこと言わせる */
  lewdGirlSay(g, line, delay = 1.0) {
    if (!g || !line) return;
    this.later(delay, () => { if (this.exp.units.includes(g) && g.hp > 0) this.speak(g, line, { bubble: true }); });
  },
  /** g を主人公へ n 歩寄せる（となりで止まる）。戻り値：寄ったか */
  lewdPull(g, n) {
    const hero = this.exp.hero;
    const d0 = chebyshev(g.tx, g.ty, hero.tx, hero.ty);
    for (let i = 0; i < n && chebyshev(g.tx, g.ty, hero.tx, hero.ty) > 1; i++) this.exp.stepTowardUnit(g, hero);
    g.noticed = true;
    return chebyshev(g.tx, g.ty, hero.tx, hero.ty) < d0;
  },

  // ================= 番ごと =================
  /** 技の間が来たら、その子の技を 1 つ（できるものを、ばらばらの順に試す）。戻り値：仕掛けたか */
  lewdTechTry(a, s, fx, girls, d) {
    const id = a.adv.lewdAlly;
    const every = Math.max(3, (TB(this).every ?? 7) - (fx.techCut ?? 0));
    if ((s.techT ?? 0) < every) return false;
    const askOk = (s.techAskT ?? 99) >= (TB(this).askEvery ?? 16) && (s.signT ?? 0) >= 3;   // 選択肢の技は、間をあける（誘いの直後にも出さない）
    for (const t of shuffled(LEWD_TECHS[id] ?? [])) {
      if (t.ask && !askOk) continue;
      const fn = this[methodOf(t.key)];
      if (typeof fn !== 'function' || !fn.call(this, a, s, fx, girls, d)) continue;
      s.techT = 0;
      if (t.ask) s.techAskT = 0;
      else this.lewdTechAfter(a, fx);
      return true;
    }
    return false;
  },
  /** 技のあと：ウェブ（4 本目の枝）に点・ウェブ techStack で印 */
  lewdTechAfter(a, fx, pts = 1) {
    const id = a.adv.lewdAlly;
    if (fx.techStack) this.lewdStackAdd(id, fx.techStack);
    this.lewdWebPoint(a, { [TECH_BRANCH[id]]: pts });
  },
  /** 選択肢で聞いてくる技（その子の誘いと同じ流れ。ラベルは技ごと） */
  lewdAskOffer(a, skillId, pend, onAnswer) {
    a.choiceCooldown = 0;
    this.lewdAskPending = { skillId, allyId: a.adv.lewdAlly, ...pend };
    if (!this.offerChoice(a, skillId, (res) => { this.lewdAskPending = null; onAnswer(res); })) { this.lewdAskPending = null; return false; }
    return true;
  },
  /** 技の選択肢の説明（lewdChoiceNotes から） */
  lewdTechNotes(a, skillId) {
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const fx = this.lewdFx(id);
    if (skillId === 'allyTeaAsk') {
      const T = this.lewdTechCfg(id, 'tea');
      return {
        skill: `${C.name}の技「お茶会」`,
        resist: '断る（むくれて、我慢が少し削れる）',
        accept: `我慢が ${Math.round((T.heal ?? 0.08) * (fx.teaHeal ?? 1) * 100)}% 戻る。かわりに ${(T.pin ?? 2) + (fx.teaPin ?? 0)} ターン立てず、見えている女の子たちが招かれて寄ってくる（強くなる）・甘やかされ +1。自分から座った：堕ち度が上がる`,
        deliberate: null,
        timeout: '答えないと、座らされる（堕ち度は上がらない）'
      };
    }
    if (skillId === 'allyDareAsk') {
      const T = this.lewdTechCfg(id, 'dare');
      return {
        skill: `${C.name}の技「ゲームしよ」`,
        resist: 'しない（すねて、次に胸を当てるのが強くなる）',
        accept: `勝てば我慢 ${Math.round((T.heal ?? 0.1) * 100)}% と言うが、ギャルはズルをする：ぜったいに負けて罰ゲーム（敏感 +${(T.stack ?? 1) + (fx.darePenalty ?? 0)}・胸に弱くなる・目が離せない）。自分から乗った：堕ち度が上がる`,
        deliberate: null,
        timeout: '答えないと、勝手に始められる（堕ち度は上がらない）'
      };
    }
    if (skillId === 'allySparAsk') {
      const T = this.lewdTechCfg(id, 'spar');
      return {
        skill: `${C.name}の技「稽古」`,
        resist: '断る（からかわれて、我慢が削れる）',
        accept: `我慢が ${Math.round((T.heal ?? 0.08) * 100)}% 戻る。かわりに ${(T.pin ?? 2) + (fx.sparPin ?? 0)} ターン押さえこまれ、ほぐれ +${T.relax ?? 2}・しばらく振りほどきにくい。その型を、近くの女の子 ${(T.teach ?? 1) + (fx.sparTeach ?? 0)} 人に教える（その子に捕まると、振りほどきにくい）。自分から習った：堕ち度が上がる`,
        deliberate: null,
        timeout: '答えないと、稽古を始められる（堕ち度は上がらない）'
      };
    }
    const lover = this.loverTechNotes?.(a, skillId);   // 恋人ねこちゃんのデート（2026-12-12）
    if (lover) return lover;
    if (skillId === 'allyReleaseAsk') {
      const R = TB(this).release ?? {};
      return {
        skill: `${C.name}の誘い「${LEWD_RELEASE.name}」`,
        resist: `断る（がまんする。すねられて、我慢が少し削れる）`,
        accept: `その子の手で果てる：HP が ${this.fallClimaxHpLoss?.() ?? '?'} 減り、出した経験値はその子のもの（ウェブが育つ）。……「こっそり」はうそ：匂いで、階じゅうの女の子が寄ってきて強くなる（×${(R.boost ?? 1.06).toFixed(2)}）。果てたあとは余韻で動けない。自分から頼んだ：堕ち度が上がる`,
        deliberate: null,
        timeout: '答えないと、そのまま出させられる（堕ち度は上がらない）'
      };
    }
    return null;
  },

  // ================= 3 人共通：こっそり出しちゃお =================
  /**
   * 我慢が減ったとき（lewdAllyTurn から、ほかの技より先に）。戻り値：誘ったか
   *   となりにいる・2 マス以内に女の子がいない（「今のうち」）・階に女の子が残っている・階に 1 回（3 人で 1 回）・果ててもHPが残る
   */
  lewdReleaseTry(a, s, d) {
    const R = TB(this).release;
    if (!R || d > 1 || this.choice || !this.lewdCanTease()) return false;
    const hs = this.hs;
    if (hs.mp > hs.maxMp * (R.mpPct ?? 0.22)) return false;
    const ex = this.exp;
    const run = this.save.currentRun;
    const floor = ex.floor ?? 1;
    if (run.lewdReleaseFloor === floor) return false;
    if ((s.signT ?? 0) < 2) return false;   // 誘いの直後には出さない
    const hero = ex.hero;
    const foes = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);
    if (!foes.length || foes.some((u) => !u.allyRub && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2)) return false;
    if (!((this.fallClimaxHpLoss?.() ?? hs.hp) < hs.hp)) return false;   // 果てて倒れるときは誘わない（負けにしない）
    const id = a.adv.lewdAlly;
    const lines = LEWD_ALLIES[id].lines;
    const deep = this.lewdDeep(id) && Math.random() < 0.5;
    const ok = this.lewdAskOffer(a, 'allyReleaseAsk', {
      intro: pickSafe(deep ? lines.releaseIntroDeep : lines.releaseIntro), acceptLine: pickSafe(lines.releaseAccept), resistLine: pickSafe(lines.releaseResist), timeoutLine: pickSafe(lines.releaseTimeout),
      acceptLabel: 'こっそり出してもらう', resistLabel: 'がまんする'
    }, (res) => this.lewdReleaseAnswer(a, res));
    if (!ok) return false;
    run.lewdReleaseFloor = floor;
    s.techAskT = 0;
    const ab = this.body(a);
    this.fx({ type: 'burst', x: ab.x, y: this.head(a).y, shapes: ['heart', 'dot'], colors: [LEWD_ALLIES[id].ring, '#ffffff'], count: 10, speed: [20, 60], size: [3, 6], life: 0.8, glow: true });
    this.emit('se', { id: 'sweetWhisper', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
    return true;
  },
  lewdReleaseAnswer(a, { answer }) {
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const R = TB(this).release ?? {};
    const s = this.lewdRun(id);
    if (answer === 'resist') {
      this.speak(a, pickSafe(C.lines.releaseResist), { bubble: true });
      if (s) s.pout = 2;
      this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
      const r = this.lewdErode(this.hs.maxMp * (R.resistMpPct ?? 0.03), { delay: 0.5 });
      this.emit('log', 'girlNote', { text: `${C.name}の「${LEWD_RELEASE.name}」を断った（がまんした・我慢 -${r.mp}）` });
      return;
    }
    if (!this.exp.units.includes(a) || this.bound || this.solo || this.climax?.isClimax?.() || this.defeated) return;
    if (!((this.fallClimaxHpLoss?.() ?? this.hs.hp) < this.hs.hp)) { this.speak(a, pickSafe(C.lines.releaseResist), { bubble: true }); return; }
    this.speak(a, pickSafe(answer === 'timeout' ? C.lines.releaseTimeout : C.lines.releaseAccept), { bubble: true });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('skillName', { key: 'allyRelease', title: LEWD_RELEASE.name, sub: `${C.name}の手で`, attr: 'hand', color: C.ring, holdSec: 1.4 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 30, style: 'heart', color: C.ring, sub: C.glow, r: 64, life: 2.4, spin: 0.6 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 80, text: 'しー……♡', color: '#ffffff', size: 22, life: 1.6, rise: 6 });
    this.emit('se', { id: 'stroke', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.lewdReleasing = { a, id, pts: 0, accept: answer === 'accept' };
    this.hs.mp = 0;
    const started = this.climax.tryStart({ bound: true, mp: 0, durationMul: R.durationMul ?? 0.7 });
    if (!started) { this.lewdReleasing = null; return; }
    this.later(1.2, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'releaseDuring'); });
    if (answer === 'accept') this.fallSting?.(R.fall ?? 0.8);
    this.allyBanterOnTempt?.(a, 'accept');
    // 「こっそり」はうそ：匂いで、階じゅうの女の子が気づいて寄ってくる
    this.later(2.4, () => this.lewdReleaseBetray(a));
  },
  /** 果てている最中の毎秒（combatClimax.climaxSecond から、拘束も技のシーンもないとき）。戻り値：受け持ったか */
  lewdReleaseSecond({ drainMult = 1 } = {}) {
    const r = this.lewdReleasing;
    if (!r) return false;
    const R = TB(this).release ?? {};
    const S = this.B.solo ?? {};
    // 技で果てたシーン（combatSolo.soloClimaxSecond）と同じ量：階の女の子の平均レベルで伸びる（エロ味方は、階の子と同じくらい強い）・1 秒を何回かに分ける
    const ex = this.exp;
    const ref = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);
    const n = Math.max(1, S.pulsesPerSec ?? 1);
    const rate = (S.expPerSec ?? 1) * drainMult * unitsLevelDrainMul(ref, this.B) * (R.expRate ?? 1) / n;
    let lost = 0;
    for (let i = 0; i < n; i++) lost += this.drainHeroExp(rate)?.lost ?? 0;
    const res = { lost };
    if (res.lost > 0) {
      this.expLedger = Math.max(0, (this.expLedger ?? 0) - res.lost);   // 女の子のものではない（エロ味方が受け止めた）
      const a = r.a;
      if (this.exp.units.includes(a) && this.exp.map.isVisible(a.tx, a.ty)) {
        const C = LEWD_ALLIES[r.id];
        const hb = this.body(this.exp.hero);
        const ab = this.body(a);
        this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: { x: ab.x, y: ab.y - 24 }, shapes: ['heart', 'dot'], colors: [C.ring, '#ffffff', C.glow], count: 10, life: 0.5, spanSec: 0.6, arc: 20, size: [3, 6], glow: true });
      }
      r.pts += 1;
    }
    return true;
  },
  /** 果て終わった（combatClimax の climaxEnd から）：ウェブの全部の枝に点 */
  lewdReleaseEnd() {
    const r = this.lewdReleasing;
    if (!r) return;
    this.lewdReleasing = null;
    const R = TB(this).release ?? {};
    const n = Math.max(1, Math.round((R.pts ?? 2) * (r.accept ? 1.5 : 1)));
    if (this.exp.units.includes(r.a)) {
      const web = LEWD_WEBS[r.id]?.branches ?? [];
      this.lewdWebPoint(r.a, Object.fromEntries(web.map((b) => [b, n])));
    }
  },
  /** 匂いで、ばれる */
  lewdReleaseBetray(a) {
    const R = TB(this).release ?? {};
    const ex = this.exp;
    if (!ex?.hero || this.defeated) return;
    const hero = ex.hero;
    const id = a.adv?.lewdAlly;
    const C = LEWD_ALLIES[id];
    const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.allyRub && !u.bonding && !u.dormant && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (R.alertRange ?? 24));
    for (const g of girls) {
      this.lewdPull(g, R.steps ?? 4);
      g.girlBoost = (g.girlBoost ?? 1) * (R.boost ?? 1.06);
      g.choiceCooldown = 0;
    }
    ex.refresh?.();
    this.addDensity?.(R.density ?? 20);
    const hb = this.body(hero);
    this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y - 10 }, colors: ['#ffd6ec', C?.ring ?? '#ff7ac8', '#ffffff'], count: 14, r: [14, 34], life: 2.4, spread: 40, lift: 50, alpha: 0.35 });
    for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: i * 0.3, x: hb.x, y: hb.y - 10, r: 90 + i * 110, squash: 0.6, color: '#ff7ac8', width: 4 - i, alpha: 0.7 - i * 0.15, life: 1.0 });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 120, text: '……くんくん♡', color: '#ffd6ec', size: 20, life: 1.8, rise: 8 });
    this.emit('se', { id: 'breathScent', gain: 0.7 });
    if (ex.units.includes(a)) this.later(0.8, () => { if (ex.units.includes(a)) this.lewdSay(a, 'releaseBetray'); });
    const near = girls.filter((g) => ex.map.isVisible(g.tx, g.ty));
    if (near[0]) this.lewdGirlSay(near[0], pickSafe(['……この匂い♡ だれか、出したでしょ', 'あ〜、いい匂い……♡ そっちにいるんだ', 'ずるーい、こっそり出したの？ ……残りは、わたしたちのね♡', 'くんくん……♡ ねえ、だれ？ いま、すっきりしたの', 'もう出したばっかり？ ……じゃあ、とろとろのうちに、ね♡']), 1.8);
    this.emit('log', 'girlNote', { text: `「こっそり」はうそだった：匂いで、${girls.length} 人の女の子が気づいて寄ってきた（吸う力 ×${(R.boost ?? 1.06).toFixed(2)}）` });
  },

  // ================= メイド =================
  /** ご報告：ベルを鳴らして、階の女の子たちを呼ぶ（階に 1 回） */
  techReport(a, s, fx) {
    const ex = this.exp;
    const hero = ex.hero;
    const T = this.lewdTechCfg('maidAlly', 'report');
    const floor = ex.floor ?? 1;
    if (s.reportFloor === floor) return false;
    const range = T.range ?? 18;
    const cand = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.allyRub && !u.bonding && !u.decoyOf && !u.dormant)
      .map((u) => ({ u, d: chebyshev(u.tx, u.ty, hero.tx, hero.ty) })).filter((x) => x.d > 1 && x.d <= range)
      .sort((p, q) => p.d - q.d).slice(0, (T.n ?? 3) + (fx.reportAdd ?? 0)).map((x) => x.u);
    if (!cand.length) return false;
    s.reportFloor = floor;
    const C = LEWD_ALLIES.maidAlly;
    const pct = Math.max(1, Math.round((this.hs.mp / Math.max(1, this.hs.maxMp)) * 100));
    const ab = this.body(a);
    const ah = this.head(a);
    this.emit('anim', { unit: a, tag: 'cast' });
    this.emit('skillName', { key: 'maidReport', title: 'ご報告', sub: `${C.name}が、ベルを鳴らした`, attr: 'hand', color: C.ring, holdSec: 1.2 });
    for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: i * 0.25, x: ab.x, y: ab.y - 10, r: 60 + i * 70, squash: 0.6, color: i ? C.glow : C.ring, width: 5 - i, alpha: 0.85 - i * 0.2, life: 0.9 });
    this.fx({ type: 'callout', delay: 0.1, x: ab.x, y: ah.y - 40, text: 'ちりん、ちりん♡', color: '#ffffff', size: 20, life: 1.4, rise: 10 });
    this.emit('se', { id: 'maidBell', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
    this.emit('se', { id: 'maidBell', delay: 0.35, tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    let pulled = 0;
    for (const [i, g] of cand.entries()) {
      if (this.lewdPull(g, (T.steps ?? 2) + (fx.reportStep ?? 0))) pulled += 1;
      if (ex.map.isVisible(g.tx, g.ty)) {
        const gb = this.body(g);
        this.fx({ type: 'flow', delay: 0.3 + i * 0.12, from: ah, to: { x: gb.x, y: gb.y - 30 }, shapes: ['heart', 'ribbon'], colors: [C.ring, '#ffffff'], count: 8, life: 0.7, arc: 40, size: [4, 7], glow: true });
      }
    }
    ex.refresh?.();
    this.lewdSay(a, 'report', { p: pct });
    const r = this.lewdErode(this.hs.maxMp * (T.mpPct ?? 0.02) * (fx.allMul ?? 1), { delay: 0.8 });
    this.lewdHeroThought('maidAlly', 'speakForHero', 1.2);
    this.emit('log', 'girlNote', { text: `${C.name}の「ご報告」：我慢の残り（${pct}％）を、階の女の子たちに知らせた（${cand.length} 人が気づき、${pulled} 人が寄ってきた・我慢 -${r.mp}）` });
    return true;
  },

  /** 代弁のお願い：近くの子に、主人公の本音を伝える（その子が強くなり、すぐ誘ってくる） */
  techSpeakFor(a, s, fx, girls) {
    const hero = this.exp.hero;
    const T = this.lewdTechCfg('maidAlly', 'speakFor');
    const g = girls.find((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 4));
    if (!g) return false;
    const C = LEWD_ALLIES.maidAlly;
    const mul = 1 + ((T.boost ?? 1.08) - 1) * (fx.speakMul ?? 1) * (fx.allMul ?? 1);
    g.girlBoost = (g.girlBoost ?? 1) * mul;
    g.choiceCooldown = 0;
    g.noticed = true;
    const turns = (T.tempt ?? 1) + (fx.speakTempt ?? 0);
    this.handleEvents?.(this.conditions.addStatus('tempted', turns), g, null);
    a.setDir?.(g.tx - a.tx, g.ty - a.ty);
    const gb = this.body(g);
    this.emit('anim', { unit: a, tag: 'charm' });
    this.emit('skillName', { key: 'maidSpeakFor', title: '代弁のお願い', sub: `${C.name} → ${g.name}`, attr: 'mouth', color: C.ring, holdSec: 1.2 });
    this.fx({ type: 'flow', from: this.head(a), to: { x: gb.x, y: this.head(g).y }, shapes: ['ribbon', 'heartLine', 'heart'], colors: [C.ring, '#ffffff', '#ffd6ec'], count: 14, life: 0.8, spanSec: 0.6, arc: 30, size: [4, 8], glow: true });
    this.fx({ type: 'burst', delay: 0.7, x: gb.x, y: this.head(g).y, shapes: ['heart'], colors: [this.theme(g).main, C.ring], count: 14, speed: [40, 110], size: [5, 9], life: 1.0, glow: true });
    this.emit('se', { id: 'sweetWhisper', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('se', { id: 'insultGiggle', delay: 1.0, tx: g.tx, ty: g.ty, gain: 0.6 });
    this.lewdSay(a, 'speakFor', { g: g.name });
    this.lewdGirlSay(g, this.lewdLine('maidAlly', 'speakForReply'), 1.3);
    this.lewdHeroThought('maidAlly', 'speakForHero', 0.9);
    this.emit('log', 'girlNote', { text: `${C.name}が、${g.name}に勇者の本音を伝えた（${g.name}の吸う量 ×${mul.toFixed(2)}・すぐに誘ってくる・ぼうっとする ${turns} ターン）` });
    return true;
  },

  /** お茶会（選択肢）：女の子がそばにいないとき・となりで */
  techTea(a, s, fx, girls, d) {
    const hero = this.exp.hero;
    const T = this.lewdTechCfg('maidAlly', 'tea');
    if (d > 1 || this.choice) return false;
    if (girls.some((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2)) return false;
    if (!girls.some((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 10))) return false;
    const lines = LEWD_ALLIES.maidAlly.lines;
    const deep = this.lewdDeep('maidAlly') && Math.random() < 0.5;
    return this.lewdAskOffer(a, 'allyTeaAsk', {
      intro: pickSafe(deep ? lines.teaIntroDeep : lines.teaIntro), acceptLine: pickSafe(lines.teaAccept), resistLine: pickSafe(lines.teaResist), timeoutLine: pickSafe(lines.teaTimeout),
      acceptLabel: 'お茶会に座る', resistLabel: '断る'
    }, (res) => this.techTeaAnswer(a, res));
  },
  techTeaAnswer(a, { answer }) {
    const id = 'maidAlly';
    const C = LEWD_ALLIES[id];
    const T = this.lewdTechCfg(id, 'tea');
    const fx = this.lewdFx(id);
    const s = this.lewdRun(id);
    const ex = this.exp;
    const hero = ex.hero;
    if (answer === 'resist') {
      this.speak(a, pickSafe(C.lines.teaResist), { bubble: true });
      if (s) s.pout = 2;
      this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
      this.lewdErode(this.hs.maxMp * 0.02, { delay: 0.5 });
      return;
    }
    this.speak(a, pickSafe(answer === 'timeout' ? C.lines.teaTimeout : C.lines.teaAccept), { bubble: true });
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.emit('anim', { unit: a, tag: 'cast' });
    this.emit('skillName', { key: 'maidTea', title: 'お茶会', sub: `${C.name}のおもてなし`, attr: 'hand', color: C.ring, holdSec: 1.4 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 34, style: 'ribbon', color: '#ffffff', sub: C.ring, r: 72, life: 2.6, spin: 0.3 });
    this.fx({ type: 'cloud', delay: 0.3, from: { x: hb.x + 20, y: hb.y - 20 }, colors: ['#ffffff', '#ffe0ee'], count: 8, r: [10, 26], life: 1.8, spread: 14, lift: 30, alpha: 0.4 });
    this.fx({ type: 'burst', delay: 0.4, x: hb.x, y: hy - 30, shapes: ['petal', 'heart'], colors: ['#ffd6ec', C.ring, '#ffffff'], count: 18, speed: [20, 70], size: [4, 8], life: 1.6, gravity: 30 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 80, text: 'お茶会のはじまりです♡', color: '#ffffff', size: 22, life: 2.0, rise: 6 });
    this.emit('se', { id: 'teaPour', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('se', { id: 'teacupClink', delay: 0.8, tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
    const heal = this.lewdHeal((T.heal ?? 0.08) * (fx.teaHeal ?? 1));
    const pin = (T.pin ?? 2) + (fx.teaPin ?? 0);
    this.handleEvents?.(this.conditions.addStatus('pinned', pin), null, null);
    this.addDensity?.(T.density ?? 18);
    const added = this.lewdStackAdd(id, 1);
    // お客さま：見えている女の子が招かれて、寄ってくる（強くなる）
    const guests = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.allyRub && !u.bonding && !u.decoyOf && ex.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 10));
    for (const g of guests) {
      this.lewdPull(g, T.steps ?? 3);
      g.girlBoost = (g.girlBoost ?? 1) * (T.boost ?? 1.05);
    }
    ex.refresh?.();
    if (guests[0]) this.lewdGirlSay(guests[0], this.lewdLine(id, 'teaGirl'), 1.4);
    if (fx.teaRub && guests[0] && s && !s.rub && this.lewdRubOk(guests[0])) s.rubTarget = guests[0].id;   // ウェブ「お客さまは、女の子たち」
    if (answer === 'accept') this.fallSting?.(0.5);
    this.allyBanterOnTempt?.(a, 'accept');
    this.lewdTechAfter(a, fx, answer === 'accept' ? 2 : 1);
    this.emit('log', 'girlNote', { text: `${C.name}のお茶会に${answer === 'accept' ? '座った' : '座らされた'}（我慢 +${heal}・${pin} ターン立てない・甘やかされ +${added}・${guests.length} 人の女の子が招かれた）` });
  },

  /** だーれだ♡（目隠し）：女の子が見えているとき、うしろから目をふさぐ。そのあいだに、近くの子が寄ってくる */
  techBlind(a, s, fx, girls, d) {
    if (d > 1) return false;
    const id = 'maidAlly';
    const T = TB(this).maidBlind ?? {};
    const hero = this.exp.hero;
    const near = girls.filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 6) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1);
    if (!near.length) return false;
    const C = LEWD_ALLIES[id];
    const turns = T.turns ?? 2;
    this.handleEvents?.(this.conditions.addStatus('inattentive', turns), null, null);
    if (T.exposed) this.handleEvents?.(this.conditions.addStatus('weakExposed', T.exposed), null, null);
    const g = near[0];
    this.lewdPull(g, T.steps ?? 2);
    this.exp.refresh?.();
    const hb = this.body(hero);
    const hh = this.head(hero);
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('skillName', { key: 'maidBlind', title: 'だーれだ♡', sub: `${C.name}の目隠し（${g.name}が寄ってくる）`, attr: 'hand', color: C.ring, holdSec: 1.0 });
    this.fx({ type: 'wash', color: '#1a0812', alpha: 0.35, mode: 'edge', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'burst', x: hh.x, y: hh.y, shapes: ['ribbon', 'heart'], colors: ['#ffffff', C.ring], count: 10, speed: [10, 40], size: [4, 7], life: 1.0 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hh.y - 60, text: 'だーれだ♡', color: '#ffffff', size: 22, life: 1.4, rise: 6 });
    this.emit('se', { id: 'sweetWhisper', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('se', { id: 'featherHug', delay: 0.4, tx: a.tx, ty: a.ty, gain: 0.6, ally: true });
    this.lewdSay(a, 'blind', { g: g.name });
    this.lewdHeroThought(id, 'blindHero', 1.0);
    this.emit('log', 'girlNote', { text: `${C.name}に目隠しされた（${turns} ターン、ぼうっとする・吸われやすい。そのあいだに${g.name}が寄ってきた）` });
    return true;
  },

  // ================= ギャル =================
  /** 自撮り：とろけた顔を撮って、近くの子たちに見せる */
  techSelfie(a, s, fx, girls, d) {
    if (d > 2) return false;
    const floor = this.exp.floor ?? 1;
    if (s.selfieFloor !== floor) { s.selfieFloor = floor; s.selfieN = 0; }
    if (s.selfieN >= (this.lewdTechCfg('gyaruAlly', 'selfie').perFloor ?? 2)) return false;   // 1 階に 2 回まで
    s.selfieN += 1;
    const id = 'gyaruAlly';
    const C = LEWD_ALLIES[id];
    const T = this.lewdTechCfg(id, 'selfie');
    const ex = this.exp;
    const hero = ex.hero;
    const st = lewdAllyState(this.p, id);
    st.photos = (st.photos ?? 0) + 1;
    const run = this.save.currentRun;
    run.gyaruPhotosRun = (run.gyaruPhotosRun ?? 0) + 1;
    const viewers = girls.filter((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) <= (T.range ?? 9)).slice(0, (T.n ?? 3) + (fx.selfieAdd ?? 0));
    const mul = 1 + ((T.boost ?? 1.04) - 1) * (fx.selfieMul ?? 1) * (fx.allMul ?? 1);
    for (const g of viewers) g.girlBoost = (g.girlBoost ?? 1) * mul;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ab = this.body(a);
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'charm' });
    this.emit('skillName', { key: 'gyaruSelfie', title: '自撮り', sub: `${C.name}（${st.photos} 枚目）`, attr: 'bust', color: C.ring, holdSec: 1.1 });
    this.fx({ type: 'callout', x: (ab.x + hb.x) / 2, y: hy - 70, text: 'はい、チーズ♡', color: C.color, size: 22, life: 1.0, rise: 6 });
    this.fx({ type: 'wash', delay: 0.55, color: '#ffffff', alpha: 0.55, mode: 'full', life: 0.35, inSec: 0.03 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: hy - 100, text: '♥ パシャッ ♥', color: '#ffffff', size: 26, life: 1.2, wobble: 0.05 });
    this.fx({ type: 'burst', delay: 0.6, x: (ab.x + hb.x) / 2, y: hy - 20, shapes: ['star', 'heart'], colors: ['#ffffff', C.color, C.ring], count: 18, speed: [60, 160], size: [4, 8], life: 0.8, glow: true });
    this.emit('se', { id: 'selfieShutter', delay: 0.55, tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
    viewers.forEach((g, i) => {
      const gb = this.body(g);
      this.fx({ type: 'flow', delay: 1.0 + i * 0.15, from: { x: ab.x, y: this.head(a).y }, to: { x: gb.x, y: this.head(g).y }, shapes: ['heart', 'star'], colors: [C.ring, C.color], count: 8, life: 0.6, arc: 30, size: [4, 7], glow: true });
    });
    this.lewdSay(a, 'selfie', { n: st.photos });
    if (viewers.length) {
      this.later(1.1, () => { if (ex.units.includes(a)) this.lewdSay(a, 'selfieShow'); });
      this.lewdGirlSay(viewers[0], this.lewdLine(id, 'selfieReply'), 2.0);
    }
    const r = this.lewdErode(this.hs.maxMp * (T.mpPct ?? 0.03) * (fx.allMul ?? 1), { delay: 1.2 });
    this.addDensity?.(T.density ?? 10);
    this.lewdHeroThought(id, 'selfieHero', 1.4);
    this.emit('log', 'girlNote', { text: `${C.name}に、とろけた顔を撮られた（${st.photos} 枚目・${viewers.length} 人が見た：吸う量 ×${mul.toFixed(2)}・我慢 -${r.mp}）` });
    return true;
  },

  /** ハート目の魔法：近くの子から、目が離せなくなる（見とれ癖） */
  techHeartEye(a, s, fx, girls, d) {
    if (d > 3) return false;
    const id = 'gyaruAlly';
    const T = this.lewdTechCfg(id, 'heartEye');
    const hero = this.exp.hero;
    const g = girls.find((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 5));
    if (!g) return false;
    const C = LEWD_ALLIES[id];
    const turns = (T.turns ?? 2) + (fx.eyeAdd ?? 0);
    this.handleEvents?.(this.conditions.addStatus('gazeLocked', turns), g, null);
    this.lewdPull(g, (T.steps ?? 2) + (fx.eyeStep ?? 0));
    this.exp.refresh?.();
    this.gainWeakness?.('gaze', T.weak ?? 0.3, { quiet: true, delay: 1.0 });
    const hb = this.body(hero);
    const hh = this.head(hero);
    const gb = this.body(g);
    this.emit('anim', { unit: a, tag: 'cast' });
    this.emit('skillName', { key: 'gyaruHeartEye', title: 'ハート目の魔法', sub: `${C.name} → ${g.name}`, attr: 'mouth', color: C.ring, holdSec: 1.1 });
    this.fx({ type: 'glyph', x: hb.x, y: hh.y - 6, style: 'heart', color: C.ring, sub: C.color, r: 30, life: 1.6, spin: 1.6 });
    this.fx({ type: 'flow', delay: 0.4, from: { x: hh.x, y: hh.y }, to: { x: gb.x, y: this.head(g).y }, shapes: ['heart', 'heartLine'], colors: [C.ring, '#ffd6ec', this.theme(g).main], count: 16, life: 0.8, spanSec: 0.9, arc: 12, size: [4, 8], glow: true });
    this.fx({ type: 'ring', delay: 0.9, x: gb.x, y: gb.y - 20, r: 56, color: C.ring, width: 4, alpha: 0.85, life: 0.7 });
    this.emit('se', { id: 'heartEyeSpell', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.lewdSay(a, 'heartEye', { g: g.name });
    this.lewdGirlSay(g, this.lewdLine(id, 'heartEyeGirl'), 1.4);
    this.lewdHeroThought(id, 'heartEyeHero', 1.0);
    this.emit('log', 'girlNote', { text: `${C.name}のハート目の魔法（${turns} ターン、${g.name}から目が離せない・見とれ癖・${g.name}が寄ってくる）` });
    return true;
  },

  /** 媚薬リップ：頬にキス（媚薬・我慢のゆるみ・唇に弱くなる） */
  techLipGloss(a, s, fx, girls, d) {
    if (d > 1 || !girls.length || this.conditions.has('aphro')) return false;   // 女の子が見えているときだけ（すぐ吸われる）・効いているあいだは重ねない
    const id = 'gyaruAlly';
    const T = TB(this).gyaruLip ?? {};
    const C = LEWD_ALLIES[id];
    const hero = this.exp.hero;
    this.handleEvents?.(this.conditions.addStatus('aphro', T.aphro ?? 2), null, null);
    this.handleEvents?.(this.conditions.addStatus('manaLeak', T.leak ?? 2), null, null);
    this.gainWeakness?.('mouth', T.weak ?? 0.3, { quiet: true, delay: 0.9 });
    this.addDensity?.(6);
    const hb = this.body(hero);
    const hh = this.head(hero);
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'charm' });
    this.emit('skillName', { key: 'gyaruLip', title: '媚薬リップ', sub: C.name, attr: 'mouth', color: C.ring, holdSec: 1.0 });
    this.fx({ type: 'callout', x: hb.x + 24, y: hh.y - 10, text: '💋', color: C.ring, size: 26, life: 1.6, rise: 4 });
    this.fx({ type: 'burst', delay: 0.2, x: hb.x + 20, y: hh.y, shapes: ['heart', 'bubble'], colors: [C.ring, '#ff9ad0', '#ffffff'], count: 14, speed: [20, 70], size: [4, 8], life: 1.0, glow: true });
    this.fx({ type: 'cloud', delay: 0.4, from: { x: hb.x, y: hh.y }, colors: ['#ffb3dd', '#ffd6ec'], count: 6, r: [8, 20], life: 1.4, spread: 12, lift: 20, alpha: 0.35 });
    this.emit('se', { id: 'kissLayer', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.lewdSay(a, 'lip');
    this.lewdHeroThought(id, 'lipHero', 1.0);
    this.emit('log', 'girlNote', { text: `${C.name}に媚薬リップでキスされた（媚薬 ${T.aphro ?? 2} ターン・我慢がゆるむ ${T.leak ?? 2} ターン・唇に弱くなる）` });
    return true;
  },

  /** ゲームしよ（選択肢）：となりで */
  techDare(a, s, fx, girls, d) {
    if (d > 1 || this.choice) return false;
    const lines = LEWD_ALLIES.gyaruAlly.lines;
    const deep = this.lewdDeep('gyaruAlly') && Math.random() < 0.5;
    return this.lewdAskOffer(a, 'allyDareAsk', {
      intro: pickSafe(deep ? lines.dareIntroDeep : lines.dareIntro), acceptLine: pickSafe(lines.dareAccept), resistLine: pickSafe(lines.dareResist), timeoutLine: pickSafe(lines.dareTimeout),
      acceptLabel: 'じゃんけんする', resistLabel: 'しない'
    }, (res) => this.techDareAnswer(a, res));
  },
  techDareAnswer(a, { answer }) {
    const id = 'gyaruAlly';
    const C = LEWD_ALLIES[id];
    const T = this.lewdTechCfg(id, 'dare');
    const G = this.B.lewdAllies?.sign?.gyaru ?? {};
    const fx = this.lewdFx(id);
    const s = this.lewdRun(id);
    if (answer === 'resist') {
      this.speak(a, pickSafe(C.lines.dareResist), { bubble: true });
      if (s) s.pout = G.poutTurns ?? 2;
      this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
      return;
    }
    this.speak(a, pickSafe(answer === 'timeout' ? C.lines.dareTimeout : C.lines.dareAccept), { bubble: true });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ab = this.body(a);
    // じゃんけん：いったん勝たせて（えさ）、手を変えて負かす
    const mine = Math.floor(Math.random() * 3);
    // グー(0) はチョキ(1) に、チョキ(1) はパー(2) に、パー(2) はグー(0) に勝つ：x は (x + 1) % 3 に勝つ
    const lose = (mine + 1) % 3;   // 主人公の手に負ける手（はじめに出す：勝たせる）
    const win = (mine + 2) % 3;    // 主人公の手に勝つ手（あと出しで変える）
    this.emit('skillName', { key: 'gyaruDare', title: 'ゲームしよ', sub: `${C.name}とじゃんけん`, attr: 'bust', color: C.ring, holdSec: 1.1 });
    this.fx({ type: 'callout', delay: 0.2, x: (ab.x + hb.x) / 2, y: hy - 80, text: 'じゃーんけーん……', color: C.color, size: 20, life: 1.0, rise: 4 });
    this.fx({ type: 'callout', delay: 1.0, x: hb.x - 30, y: hy - 50, text: HANDS[mine], color: '#e8d8f0', size: 22, life: 1.6, rise: 2 });
    this.fx({ type: 'callout', delay: 1.0, x: ab.x + 10, y: this.head(a).y - 40, text: HANDS[lose], color: C.ring, size: 22, life: 0.8, rise: 2 });
    this.fx({ type: 'callout', delay: 1.3, x: hb.x, y: hy - 110, text: '（勝った……ように見えた）', color: '#e8d8f0', size: 16, life: 0.9, rise: 4 });
    this.emit('se', { id: 'dareJanken', delay: 0.2, tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    const heal = this.lewdHeal(T.heal ?? 0.1);
    this.fx({ type: 'callout', delay: 1.9, x: ab.x + 10, y: this.head(a).y - 40, text: `→ ${HANDS[win]}♡`, color: C.color, size: 24, life: 1.4, wobble: 0.05 });
    this.emit('se', { id: 'insultGiggle', delay: 1.9, tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
    this.later(2.0, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'dareCheat'); });
    // 罰ゲーム
    const n = this.lewdStackAdd(id, (T.stack ?? 1) + (fx.darePenalty ?? 0));
    this.gainWeakness?.('bust', (T.bustWeak ?? 0.3) * (fx.darePenalty ? 2 : 1), { quiet: true, delay: 2.6 });
    this.handleEvents?.(this.conditions.addStatus('gazeLocked', T.gaze ?? 1), null, null);
    this.addDensity?.(T.density ?? 14);
    this.fx({ type: 'burst', delay: 2.6, x: hb.x, y: hy, shapes: ['heart', 'bubble'], colors: [C.ring, C.color, '#ffffff'], count: 18, speed: [30, 100], size: [5, 9], life: 1.0, glow: true });
    this.emit('se', { id: 'pafuBounce', delay: 2.6, tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.later(3.0, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'darePenalty'); });
    if (answer === 'accept') this.fallSting?.(0.6);
    this.allyBanterOnTempt?.(a, 'accept');
    this.lewdTechAfter(a, fx, answer === 'accept' ? 2 : 1);
    this.emit('log', 'girlNote', { text: `${C.name}とじゃんけん：勝ったはずが、手を変えられて負けた（我慢 +${heal}・罰ゲーム：敏感 +${n}・胸に弱くなる・目が離せない）` });
  },

  // ================= チャイナ =================
  /** 足払い：女の子が近いとき、転ばせる */
  techSweep(a, s, fx, girls, d) {
    if (d > 1) return false;
    const id = 'chinaAlly';
    const T = this.lewdTechCfg(id, 'sweep');
    const hero = this.exp.hero;
    const g = girls.find((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (T.range ?? 3));
    if (!g) return false;
    const C = LEWD_ALLIES[id];
    const pin = (T.pin ?? 1) + (fx.sweepAdd ?? 0);
    this.handleEvents?.(this.conditions.addStatus('pinned', pin), g, null);
    const r = this.lewdErode(this.hs.maxMp * (T.mpPct ?? 0.02) * (fx.allMul ?? 1), { delay: 0.5 });
    const relax = fx.sweepRelax ? this.lewdStackAdd(id, fx.sweepRelax) : 0;
    this.lewdPull(g, 1);
    this.exp.refresh?.();
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'cast' });
    this.emit('skillName', { key: 'chinaSweep', title: '足払い', sub: `${C.name}（${g.name}が見下ろす）`, attr: 'foot', color: C.ring, holdSec: 1.0 });
    this.fx({ type: 'speedLines', x: hb.x, y: hb.y + 10, color: C.ring, count: 24, alpha: 0.3 });
    this.fx({ type: 'burst', delay: 0.2, x: hb.x, y: hb.y + 24, shapes: ['star', 'dot'], colors: ['#ffffff', C.glow, C.ring], count: 14, speed: [60, 150], size: [3, 6], life: 0.6, gravity: 80 });
    this.fx({ type: 'ring', delay: 0.25, x: hb.x, y: hb.y + 26, r: 44, squash: 0.4, color: C.ring, width: 4, alpha: 0.8, life: 0.5 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 60, text: 'すとーん。', color: '#ffffff', size: 24, life: 1.2, rise: 4 });
    this.emit('se', { id: 'sweepTrip', tx: hero.tx, ty: hero.ty, gain: 1.0, ally: true });
    this.lewdSay(a, 'sweep', { g: g.name });
    this.lewdGirlSay(g, this.lewdLine(id, 'sweepGirl'), 1.2);
    this.lewdHeroThought(id, 'sweepHero', 0.9);
    this.emit('log', 'girlNote', { text: `${C.name}に足を払われて、転んだ（${pin} ターン起き上がれない・我慢 -${r.mp}${relax ? `・ほぐれ +${relax}` : ''}。${g.name}に見下ろされている）` });
    return true;
  },

  /** 気の吸い出し：主人公の気を、近くの女の子へ流しこむ */
  techQiDraw(a, s, fx, girls, d) {
    if (d > 1) return false;
    const id = 'chinaAlly';
    const T = this.lewdTechCfg(id, 'qiDraw');
    const g = girls.find((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) <= (T.range ?? 6));
    if (!g) return false;
    const C = LEWD_ALLIES[id];
    const hero = this.exp.hero;
    const r = this.lewdErode(this.hs.maxMp * (T.mpPct ?? 0.05) * (fx.qiMul ?? 1) * (fx.allMul ?? 1), { delay: 0.4 });
    const lv = Math.max(1, Math.round(((T.levels ?? 2) + (fx.qiLv ?? 0)) * (fx.qiMul ?? 1)));
    enemyLevelUp(g, lv, this.B);
    g.girlBoost = (g.girlBoost ?? 1) * (T.boost ?? 1.04);
    g.hp = Math.min(g.maxHp ?? g.hp, g.hp + Math.round((g.maxHp ?? 0) * (T.heal ?? 0.2)));
    if (fx.qiLeak) this.save.currentRun.chinaLeakUntil = (this.exp.turnCount ?? 0) + fx.qiLeak;
    const hb = this.body(hero);
    const ab = this.body(a);
    const gb = this.body(g);
    this.emit('anim', { unit: a, tag: 'cast' });
    this.emit('skillName', { key: 'chinaQiDraw', title: '気の吸い出し', sub: `勇者 → ${C.name} → ${g.name}`, attr: 'hand', color: C.ring, holdSec: 1.2 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 30, style: 'star', color: C.ring, sub: C.glow, r: 46, life: 1.6, spin: -1.4 });
    this.fx({ type: 'flow', delay: 0.2, from: { x: hb.x, y: hb.y - 30 }, to: { x: ab.x, y: ab.y - 30 }, shapes: ['dot', 'heart'], colors: [C.glow, C.ring, '#ffffff'], count: 14, life: 0.6, spanSec: 0.6, arc: 16, size: [3, 6], glow: true });
    this.fx({ type: 'flow', delay: 0.9, from: { x: ab.x, y: ab.y - 30 }, to: { x: gb.x, y: gb.y - 30 }, shapes: ['dot', 'star', 'heart'], colors: ['#ffd36b', C.ring, C.glow], count: 18, life: 0.7, spanSec: 0.7, arc: 40, size: [4, 7], glow: true });
    this.fx({ type: 'burst', delay: 1.5, x: gb.x, y: this.head(g).y, shapes: ['star', 'heart'], colors: ['#ffd36b', this.theme(g).main, C.ring], count: 18, speed: [50, 140], size: [4, 9], life: 1.0, glow: true });
    this.fx({ type: 'callout', delay: 1.6, x: gb.x, y: this.head(g).y - 30, text: this.growWord(g.speciesId), color: '#ffd36b', size: 16, life: 1.2, rise: 10 });
    this.emit('se', { id: 'qiFlow', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
    this.emit('se', { id: 'enemyGrow', delay: 1.5, tx: g.tx, ty: g.ty, gain: 0.6 });
    this.lewdSay(a, 'qiDraw', { g: g.name });
    this.lewdGirlSay(g, this.lewdLine(id, 'qiGirlReply'), 1.9);
    this.lewdHeroThought(id, 'qiHero', 0.7);
    this.emit('log', 'girlNote', { text: `${C.name}に気を吸い出され、${g.name}へ流しこまれた（我慢 -${r.mp}・${g.name}：吸う力 ×${(T.boost ?? 1.04).toFixed(2)}${fx.qiLeak ? `・${fx.qiLeak} ターン、我慢がしみ出す` : ''}）` });
    return true;
  },
  /** 内功：吸い出されたあと、我慢がしみ出す（lewdAllyTurn から） */
  chinaQiLeak() {
    const until = this.save.currentRun?.chinaLeakUntil ?? -1;
    if (until < (this.exp.turnCount ?? 0)) return 0;
    return this.lewdErode(this.hs.maxMp * (this.lewdTechCfg('chinaAlly', 'qiDraw').leakPct ?? 0.01), { delay: 0.2 }).mp;
  },

  /** 脱力のツボ：手首のツボで、腕の力を抜く（攻撃が弱く・骨抜き） */
  techLimpPoint(a, s, fx, girls, d) {
    if (d > 1 || !girls.length) return false;
    const id = 'chinaAlly';
    const T = this.lewdTechCfg(id, 'limpPoint');
    const C = LEWD_ALLIES[id];
    const hero = this.exp.hero;
    this.handleEvents?.(this.conditions.addStatus('handLed', T.turns ?? 3), null, null);
    this.handleEvents?.(this.conditions.addStatus('limp', T.limp ?? 2), null, null);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('skillName', { key: 'chinaLimp', title: '脱力のツボ', sub: C.name, attr: 'hand', color: C.ring, holdSec: 1.0 });
    this.fx({ type: 'ring', x: hb.x + 18, y: hb.y - 6, r: 22, color: C.ring, width: 4, alpha: 0.9, life: 0.5 });
    this.fx({ type: 'burst', delay: 0.15, x: hb.x + 18, y: hb.y - 6, shapes: ['star', 'dot'], colors: [C.glow, '#ffffff'], count: 10, speed: [30, 90], size: [3, 6], life: 0.6 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 60, text: 'ぐりっ♡', color: C.glow, size: 22, life: 1.2, rise: 4 });
    this.fx({ type: 'callout', delay: 0.7, x: hb.x, y: hy - 30, text: 'ふにゃ……', color: '#e8d8f0', size: 16, life: 1.2, rise: -6 });
    this.emit('se', { id: 'chinaGong', tx: a.tx, ty: a.ty, gain: 0.5, ally: true });
    this.lewdSay(a, 'limp');
    this.lewdHeroThought(id, 'limpHero', 1.0);
    this.emit('log', 'girlNote', { text: `${C.name}に脱力のツボを押された（${T.turns ?? 3} ターン腕に力が入らない・骨抜き ${T.limp ?? 2} ターン）` });
    return true;
  },

  /** 稽古（選択肢）：となりで */
  techSpar(a, s, fx, girls, d) {
    if (d > 1 || this.choice) return false;
    const lines = LEWD_ALLIES.chinaAlly.lines;
    const deep = this.lewdDeep('chinaAlly') && Math.random() < 0.5;
    return this.lewdAskOffer(a, 'allySparAsk', {
      intro: pickSafe(deep ? lines.sparIntroDeep : lines.sparIntro), acceptLine: pickSafe(lines.sparAccept), resistLine: pickSafe(lines.sparResist), timeoutLine: pickSafe(lines.sparTimeout),
      acceptLabel: '稽古をつけてもらう', resistLabel: '断る'
    }, (res) => this.techSparAnswer(a, res));
  },
  techSparAnswer(a, { answer }) {
    const id = 'chinaAlly';
    const C = LEWD_ALLIES[id];
    const T = this.lewdTechCfg(id, 'spar');
    const fx = this.lewdFx(id);
    if (answer === 'resist') { this.chinaTaunt(a, { key: 'sparResist' }); return; }
    this.speak(a, pickSafe(answer === 'timeout' ? C.lines.sparTimeout : C.lines.sparAccept), { bubble: true });
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const heal = this.lewdHeal(T.heal ?? 0.08);
    const pin = (T.pin ?? 2) + (fx.sparPin ?? 0);
    this.handleEvents?.(this.conditions.addStatus('pinned', pin), null, null);
    const n = this.lewdStackAdd(id, T.relax ?? 2);
    const run = this.save.currentRun;
    run.chinaPointUntil = Math.max(run.chinaPointUntil ?? -1, (ex.turnCount ?? 0) + (T.pointTurns ?? 6));
    // 型を、近くの女の子に教える（その子に捕まると、振りほどきにくい）
    const pupils = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && ex.map.isVisible(u.tx, u.ty) && u.allyBlessed !== id)
      .sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty)).slice(0, (T.teach ?? 1) + (fx.sparTeach ?? 0));
    for (const g of pupils) { g.allyBlessed = id; g.noticed = true; }
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('skillName', { key: 'chinaSpar', title: '稽古「押さえこみの型」', sub: `${C.name}${pupils.length ? `（${pupils.map((g) => g.name).join('・')}が見て覚える）` : ''}`, attr: 'hand', color: C.ring, holdSec: 1.4 });
    for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: 0.2 + i * 0.3, x: hb.x, y: hb.y - 10, r: 70 - i * 18, squash: 0.55, color: i % 2 ? C.glow : C.ring, width: 5, alpha: 0.9, life: 0.6 });
    this.fx({ type: 'glyph', delay: 0.4, x: hb.x, y: hb.y + 32, style: 'star', color: C.ring, sub: '#ffd36b', r: 58, life: 2.0, spin: 0.8 });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 70, text: 'いち、にの……きまった〜♡', color: C.glow, size: 20, life: 1.6, rise: 6 });
    this.emit('se', { id: 'squeezeHug', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
    this.emit('se', { id: 'chinaGong', delay: 0.9, tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    if (pupils[0]) this.later(1.6, () => { if (ex.units.includes(a)) this.lewdSay(a, 'sparTeach', { g: pupils[0].name }); });
    if (answer === 'accept') this.fallSting?.(0.5);
    this.allyBanterOnTempt?.(a, 'accept');
    this.refreshBoundRequirement?.();
    this.lewdTechAfter(a, fx, answer === 'accept' ? 2 : 1);
    this.emit('log', 'girlNote', { text: `${C.name}に稽古をつけ${answer === 'accept' ? 'てもらった' : 'られた'}（我慢 +${heal}・${pin} ターン押さえこまれる・ほぐれ +${n}・しばらく振りほどきにくい${pupils.length ? `・${pupils.map((g) => g.name).join('・')}が型を覚えた` : ''}）` });
  },

  // ================= しぐさ（歩いているとき。lewdFollow から） =================
  lewdGesture(a, s, turn) {
    const G = TB(this).gesture ?? {};
    if (!s || turn - (s.gestTurn ?? -99) < (G.gapTurns ?? 6) || Math.random() >= (G.chance ?? 0.14)) return false;
    if (!this.lewdCanTease() || !this.exp.map.isVisible(a.tx, a.ty)) return false;
    const id = a.adv.lewdAlly;
    const deep = this.lewdDeep(id);
    const list = (LEWD_GESTURES[id] ?? []).filter((g) => (!g.deepOnly || deep) && g.key !== s.gestLast);
    const g = pickSafe(list);
    if (!g) return false;
    s.gestTurn = turn;
    s.gestLast = g.key;
    const C = LEWD_ALLIES[id];
    const ab = this.body(a);
    const ah = this.head(a);
    this.emit('anim', { unit: a, tag: g.mpPct ? 'skinship' : 'charm' });
    this.fx({ type: 'callout', x: ab.x, y: ah.y - 34, text: g.text, color: C.color ?? '#ffffff', size: 17, life: 1.3, rise: 8 });
    this.fx({ type: 'burst', delay: 0.1, x: ab.x, y: ah.y, shapes: g.shapes, colors: [C.ring, C.glow, '#ffffff'], count: 8, speed: [15, 55], size: [3, 6], life: 0.9, glow: deep });
    this.emit('se', { id: g.se, tx: a.tx, ty: a.ty, gain: 0.5, ally: true });
    this.lewdSay(a, `g_${g.key}`);
    this.addDensity?.(g.density ?? 2);
    if (g.mpPct) this.lewdErode(this.hs.maxMp * g.mpPct, { delay: 0.6 });
    if (g.status) this.handleEvents?.(this.conditions.addStatus(g.status, g.turns ?? 1), null, null);
    if (g.gaze && deep) this.handleEvents?.(this.conditions.addStatus('gazeLocked', 1), null, null);
    return true;
  },

  // ================= 主人公が女の子を倒した（combatHero から） =================
  lewdOnGirlDown(enemy) {
    if (!enemy || enemy.kind !== 'enemy') return;
    const runs = Object.keys(this.lewdRuns?.() ?? {});
    for (const [i, id] of runs.entries()) {
      const a = this.lewdAllyUnit(id);
      if (!a || !this.exp.map.isVisible(a.tx, a.ty)) continue;
      const blessed = enemy.allyBlessed === id;
      if (!blessed && Math.random() >= 0.35) continue;
      this.later(0.9 + i * 0.7, () => { if (this.exp.units.includes(a)) this.lewdSay(a, blessed ? 'girlDownBlessed' : 'girlDown'); });
    }
  },

  // ================= 演出：歩くと、ハートがこぼれる（ウェブが育つほど） =================
  lewdAura(a) {
    const id = a.adv?.lewdAlly;
    const n = this.lewdOpenCount(id);
    if (n < 6 || Math.random() >= Math.min(0.6, 0.15 + n * 0.02) || !this.exp.map.isVisible(a.tx, a.ty)) return;
    const C = LEWD_ALLIES[id];
    const ab = this.body(a);
    this.fx({ type: 'burst', x: ab.x, y: ab.y + 14, shapes: ['heart', n >= 14 ? 'petal' : 'dot'], colors: [C.ring, C.glow], count: 3 + Math.floor(n / 5), speed: [10, 40], size: [3, 6], life: 0.9, gravity: -20, glow: n >= 14 });
  },
  /** 階に出たとき：ウェブが育つほど、派手に */
  lewdEntrance(a) {
    const id = a.adv?.lewdAlly;
    const n = this.lewdOpenCount(id);
    const C = LEWD_ALLIES[id];
    const ab = this.body(a);
    this.fx({ type: 'swirl', x: ab.x, y: ab.y - 20, shapes: ['heart', id === 'gyaruAlly' ? 'star' : id === 'maidAlly' ? 'ribbon' : id === 'loverAlly' ? 'heartLine' : 'petal'], colors: [C.ring, C.glow, '#ffffff'], count: 10 + n, r0: 30, r1: 70 + n * 3, turns: 0.9, life: 1.0, size: [3, 7], glow: true });
    const se = { maidAlly: 'maidBell', gyaruAlly: 'idolSparkle', chinaAlly: 'chinaGong', loverAlly: 'heartPop' }[id];
    if (se) this.emit('se', { id: se, tx: a.tx, ty: a.ty, gain: id === 'chinaAlly' ? 0.3 : 0.45, ally: true });
  }
};
