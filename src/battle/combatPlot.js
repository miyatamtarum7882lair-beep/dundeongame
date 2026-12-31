// File: src/battle/combatPlot.js
// Combat のメソッド群：組み合わせの企み（2026-12-07。data/comboSchemes.js・docs/girls/combo-schemes.md）
//   A 合流：主人公を見つけた子が、相方を呼ぶ（叩けば途切れる）／組の子がそろうと、ひそひそ相談して企みを立てる（頭上に「企み・◯◯（あと N）」）
//   B 窮地：行き止まりへ追い込む（逃げ場が無くなると、組み合わせ技が強く）・転ばせて座る（倒れて動けないうちに、座りに来る）・3 人のハートの檻（誰か 1 人を倒すまで出られない）
//   C 見せつけ：片方が仲間・冒険者を捕まえ、もう片方が主人公を押さえて見せつける（主人公の経験値が、仲間を責める子へ流れる）・
//     催眠の鐘（仲間が数番、敵に回る）・組の二人で同じ冒険者を吸うと速い
//   数値は balance.js の girlCombo.scheme
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { STAGES_BY_ID } from '../data/stages.js';
import { combosWith, COMBO_BY_ID2 } from '../data/girlCombos.js';
import { comboFormsIn } from '../data/comboHome.js';
import { SCHEME_OF, SCHEMES, STAGE_SCHEME, TRIP_BY_ATTR, CALL_LINES, ARRIVE_LINES, CALL_BROKEN, PLAN_BROKEN, BELL_LINES } from '../data/comboSchemes.js';
import { pick } from '../core/util.js';
import { alive, isCopy } from './unitQuery.js';

const bindSkillOf = (u, attr = null) => {
  const list = (ENEMIES_BY_ID[u?.speciesId]?.bindSkills ?? []).filter((id) => SKILL_DEFS[id]);
  return (attr && list.find((id) => SKILL_DEFS[id].attr === attr)) ?? list[0] ?? null;
};
const bindAttrOf = (u) => SKILL_DEFS[bindSkillOf(u)]?.attr ?? null;

export const plotMethods = {
  schemeCfg() {
    return this.B.girlCombo?.scheme ?? null;
  },

  /** 水の都の「重ね看板」（床の光が重なる。combatLagoonDuo.js）の組は、企み（待ちぶせ・檻）をしない。ふつうの演出も持つ組は、水の都でだけ */
  schemeDuet(E) { return Boolean(E.duet && (!E.show || this.duetCfg?.())); },

  /** 企みが動いていない・止まっている場面（拘束・シーン・敗北・闘技場） */
  schemeBusy() {
    return Boolean(this.bound || this.solo || this.defeated || this.climax?.isClimax?.() || this.exp?.arena);
  },

  schemeUnits(s) {
    return s.ids.map((id) => this.exp.units.find((u) => u.id === id)).filter((u) => alive(this, u));
  },

  // ================= 敵の番（exploration.actEnemy から） =================
  /** 企みの子の番。動いたら true（いつもの行動はしない） */
  schemeAct(e) {
    const S = this.schemeCfg();
    if (!S || e.kind !== 'enemy' || this.schemeBusy() || e.dormant || e.seated || e.caged || isCopy(e)) return false;
    if (e.stunTurns > 0) return false;   // ひるんでいる：相方を呼びはじめない・企みも進まない（2026-12-31。このしくみは、ひるみより先に聞かれる）
    if (e.schemeCall) return this.schemeCallTick(e);
    const s = this.exp.scheme;
    if (s && s.ids.includes(e.id)) return this.schemeMemberAct(e, s);
    return this.schemeTryCall(e);
  },

  /** 企みの子の札（2026-12-31）：前は、攻める札を出したまま、相方を呼んだり、相談したりしていた */
  schemeIntent(e) {
    const S = this.schemeCfg();
    if (!S || this.schemeBusy() || e.pendingSkill || e.charging || e.stunTurns > 0) return null;
    if (e.schemeCall) return { kind: 'idle', label: '相方を呼んでいる', sub: '叩くと、途切れる', hold: true };
    const s = this.exp.scheme;
    if (!s?.ids.includes(e.id)) return null;
    if (s.phase === 'plan') return { kind: 'idle', label: '相談している', sub: `${S.breakHits} 回叩くと、やめる`, hold: true };
    if (s.kind === 'bell') return null;   // 鐘を鳴らしたら、いつもどおり
    return { kind: s.kind === 'cage' ? 'idle' : 'move', label: s.label, sub: '', hold: true };
  },

  /** 予告（いつもの行動の予告）をやめる：企みの子は、企みのとおりに動く */
  schemeClearIntent(u) {
    u.intent = null;
    u.planned = false;
  },

  // ---------------- A 呼び寄せ ----------------
  /** 主人公を見つけた子が、遠くの相方（この階にいない相方）を呼びはじめる */
  schemeTryCall(e) {
    const S = this.schemeCfg();
    const ex = this.exp;
    const hero = ex.hero;
    if (e.callDone || ex.scheme || !ex.map.isVisible(e.tx, e.ty)) return false;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    if (d < 2 || d > S.heroRange) return false;
    if ((ex.schemeReady ?? 0) > ex.turnCount) return false;
    e.callDone = true;   // 呼ぶか決めるのは、1 人 1 回
    if (Math.random() >= S.callChance) return false;
    let best = null;
    for (const E of combosWith(e.speciesId)) {
      if (this.schemeDuet(E) || E.members.length !== 2 || ex.schemeUsed?.[E.id]) continue;
      const mate = E.members.find((m) => m !== e.speciesId);
      const u = ex.units.find((o) => o.speciesId === mate && alive(this, o) && !o.dormant);
      if (u && chebyshev(u.tx, u.ty, e.tx, e.ty) <= S.callFar) return false;   // 相方はもうそばにいる：呼ばない（相談のほうで）
      if (u) { best = { E, mate, id: u.id }; break; }
      // 2026-12-10 組み合わせの改革：この階にいない相方を駆けつけさせるのは、このステージでそろう組だけ（data/comboHome.js）
      const here = comboFormsIn(E, this.save.currentRun?.stageId) && !ENEMIES_BY_ID[mate]?.boss && (!ex.castWeights || ex.castWeights[mate] > 0);   // 顔ぶれの決まった階（淫魔城など）では、その子たちだけ
      if (here && (ex.schemeSpawned ?? 0) < S.spawnMax && !best) best = { E, mate, id: null };
    }
    if (!best) return false;
    if (best.id == null && Math.random() >= S.callSpawnChance) return false;
    e.schemeCall = { left: S.callTurns, E: best.E, mate: best.mate, mateId: best.id, hp0: e.hp };
    this.schemeClearIntent(e);
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    const th = this.theme(e);
    const eb = this.body(e);
    this.speak(e, pick(CALL_LINES));
    const far = best.id != null ? ex.units.find((u) => u.id === best.id) : null;
    this.callOutFx(e, far ? [far] : [], { word: '' });   // 声の輪。もうこの階にいる相方なら、その子のいるほうから返事（2026-12-28）
    this.fx({ type: 'callout', delay: 0.2, x: eb.x, y: this.head(e).y - 60, text: `相方を呼んでいる……（あと ${S.callTurns} 番。叩けば途切れる）`, color: th.main, size: 16, life: 1.8 });
    this.emit('log', 'girlNote', { text: `${e.name}が、${ENEMIES_BY_ID[best.mate]?.name ?? '相方'}を呼んでいる……（${S.callTurns} 番のうちに叩けば、途切れる）` });
    return true;
  },

  /** 呼んでいる番：叩かれたら途切れる。呼び終えたら、相方が駆けつけて、そのまま相談に入る */
  schemeCallTick(e) {
    const c = e.schemeCall;
    const ex = this.exp;
    if (e.hp < c.hp0) {
      e.schemeCall = null;
      this.speak(e, pick(CALL_BROKEN));
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 60, text: '呼び声が、途切れた', color: '#e8d8ff', size: 16, life: 1.4 });
      return false;
    }
    c.left -= 1;
    const th = this.theme(e);
    const eb = this.body(e);
    if (c.left > 0) {
      const far = c.mateId != null ? ex.units.find((u) => u.id === c.mateId) : null;
      this.callOutFx(e, far ? [far] : [], { word: '' });
      this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 60, text: `呼んでいる……（あと ${c.left} 番）`, color: th.main, size: 15, life: 1.2 });
      return true;
    }
    e.schemeCall = null;
    let mate = c.mateId != null ? ex.units.find((u) => u.id === c.mateId && alive(this, u)) : null;
    const spot = ex.freeNear(e.tx, e.ty);
    if (!spot) return false;
    let come = 0;   // 走ってくる秒：着いてから、札・声・相談
    if (mate) {
      come = this.walkUnitTo(mate, spot.x, spot.y, { stepSec: 0.13, maxSec: 1.4 });   // 駆けつける（2026-12-08：前は、隣へパッと現れた）
      if (come) this.emit('se', { id: 'gatherSteps', tx: spot.x, ty: spot.y, gain: 0.9 });
    } else {
      const r = this.girlRunIn(c.mate, spot.x, spot.y, e.level);   // 2026-12-28：見えない所から、走ってくる（前は、隣に魔法陣で現れた）
      mate = r?.u;
      if (!mate) return false;
      come = r.sec;
      ex.schemeSpawned = (ex.schemeSpawned ?? 0) + 1;
    }
    mate.noticed = true;
    mate.callDone = true;
    mate.setDir?.(ex.hero.tx - mate.tx, ex.hero.ty - mate.ty);
    const here = { tx: mate.tx, ty: mate.ty };   // 走ってくる途中なので、着く所のマスで
    const mb = this.body(here);
    const mt = this.theme(mate);
    this.fx({ type: 'ring', delay: come, x: mb.x, y: mb.y + 30, r: 66, squash: 0.45, color: mt.main, width: 4, alpha: 0.8, life: 0.5 });
    this.fx({ type: 'flow', delay: come, from: this.head(e), to: this.head(here), shapes: ['heart', 'heartLine'], colors: [th.main, mt.main], count: 14, life: 0.5, arc: 30, size: [4, 8], glow: true });
    this.fx({ type: 'callout', delay: come + 0.1, x: mb.x, y: this.head(here).y - 70, text: `${mate.name}が、駆けつけた`, color: mt.main, size: 20, life: 1.8, wobble: 0.05 });
    this.emit('se', { id: 'heartPop', tx: mate.tx, ty: mate.ty, delay: come });
    this.later(come + 0.35, () => { if (ex.units.includes(mate)) this.speak(mate, pick(ARRIVE_LINES)); });
    this.emit('log', 'girlNote', { text: `${e.name}に呼ばれて、${mate.name}が駆けつけた` });
    this.later(come + 1.7, () => { if (!ex.scheme && alive(this, e) && alive(this, mate)) this.schemeStart(c.E, [e, mate]); });   // 駆けつけた札が消えてから
    return true;
  },

  // ---------------- A 相談（企みを立てる） ----------------
  /** 主人公のターンの終わり（comboTurn から）：企みを立てる・数える・動かす */
  schemeTurn() {
    const S = this.schemeCfg();
    const ex = this.exp;
    if (!S || !ex?.hero) return;
    const s = ex.scheme;
    if (s?.trip && !this.schemeBusy()) this.schemeTripTick(s);
    if (this.schemeBusy()) return;
    if (!s) { this.schemeTryPlan(); return; }
    const units = this.schemeUnits(s);
    if (units.length < s.ids.length && s.kind !== 'show') { this.schemeEnd(s, units.length ? 'lost' : 'gone'); return; }
    if (s.phase === 'plan') {
      for (const u of units) {
        if (u.hp < (s.hp[u.id] ?? u.hp)) s.hits += 1;
        s.hp[u.id] = u.hp;
      }
      if (s.hits >= S.breakHits) { this.schemeEnd(s, 'broken'); return; }
      s.left -= 1;
      if (s.left <= 0) this.schemeRun(s);
      return;
    }
    s.runLeft -= 1;
    if (s.kind === 'cage') {
      if (!this.barriers().some((b) => b.schemeCage)) { this.schemeEnd(s, 'done'); return; }
    } else if (s.kind === 'deadEnd') {
      const adj = units.filter((u) => chebyshev(u.tx, u.ty, ex.hero.tx, ex.hero.ty) <= 1);
      if (this.schemeCornered() || adj.length >= 2) {   // 壁ぎわに追いこんだ・二人に挟まれた
        const lead = units.find((u) => chebyshev(u.tx, u.ty, ex.hero.tx, ex.hero.ty) <= 1);
        if (lead) { this.schemeFire(s, lead, { boost: S.deadEnd.boost, tag: `♥ ${s.label} ♥`, word: this.schemeText(s, 'cornered') }); return; }
      }
    }
    if (s.runLeft <= 0 && !s.trip) {
      // 追い込みきれなかった：組の子が隣にいれば、そのまま組み合わせ技で（強くはならない）
      const near = s.kind === 'deadEnd' ? units.find((u) => chebyshev(u.tx, u.ty, ex.hero.tx, ex.hero.ty) <= 1) : null;
      if (near) this.schemeFire(s, near, {});
      else this.schemeEnd(s, 'fizzle');
    }
  },

  /** 組の子がそろっていれば、企みを立てる */
  schemeTryPlan() {
    const S = this.schemeCfg();
    const ex = this.exp;
    const hero = ex.hero;
    if ((ex.schemeReady ?? 0) > ex.turnCount || Math.random() >= S.planChance) return;
    const ok = (u) => alive(this, u) && !u.dormant && !u.seated && !u.caged && !u.npcHold && !u.bonding && !u.schemeCall && !isCopy(u) && !u.bait && !u.baitHide && !u.shore && !this.kitBusy(u);
    const seen = ex.units.filter((u) => ok(u) && ex.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= S.heroRange);
    const cands = [];
    for (const u of seen) {
      for (const E of combosWith(u.speciesId)) {
        if (this.schemeDuet(E) || ex.schemeUsed?.[E.id] || E.members[0] !== u.speciesId) continue;
        const units = E.members.map((m) => (m === u.speciesId ? u : ex.units.find((o) => o.speciesId === m && ok(o) && chebyshev(o.tx, o.ty, u.tx, u.ty) <= S.planRange)));
        if (units.every(Boolean)) cands.push({ E, units });
      }
    }
    if (!cands.length) return;
    cands.sort((a, b) => b.units.length - a.units.length);   // 3 人組を先に
    this.schemeStart(cands[0].E, cands[0].units);
  },

  /** その組の企み（見せ方のキー。SCHEMES[key].base が動き方）
   *  組ごとに決まったもの ＞ 3 人組の檻 ＞ 足の子の組は転ばせる ＞ 冒険者がいれば見せつけ（胸と口の組は「目の前で」）＞ ステージの見せ方（屋敷：お部屋・城：踊り場）＞ 追い込み ＞ 組み合わせ技 */
  schemeKindFor(E, units) {
    const S = this.schemeCfg();
    const base = (k) => SCHEMES[k]?.base ?? k;
    const fixed = SCHEME_OF[E.id];
    const fb = base(fixed);
    if (fb === 'bell') { if (this.schemeCompanion()) return fixed; }
    else if (fb === 'show') { if (this.schemeShowTarget(units)) return fixed; }
    else if (fb === 'cage') { if (units.length >= 3 || fixed !== 'cage') return fixed; }   // お部屋は二人でも
    else if (fb === 'trip' || fb === 'deadEnd') return fixed;
    if (units.length >= 3) return 'cage';
    const attrs = units.map(bindAttrOf);
    const other = attrs.find((a) => a !== 'foot');
    if (attrs.includes('foot') && other && (other === 'hip' || Math.random() < (S.tripChance ?? 0.6))) return TRIP_BY_ATTR[other] ?? 'trip';
    const target = this.schemeShowTarget(units);
    if (target && attrs.includes('bust') && attrs.includes('mouth') && Math.random() < S.showChance) return 'showOff';
    if (target && Math.random() < S.showChance) return 'show';
    const st = STAGE_SCHEME[STAGES_BY_ID[this.save.currentRun?.stageId]?.no ?? ENEMIES_BY_ID[E.members[0]]?.stage];
    if (st && Math.random() < (S.stageChance ?? 0.6)) return st;
    if (['herd', 'pincer', 'crowd'].includes(E.ai) && Math.random() < S.herdChance) return 'deadEnd';
    return 'strike';
  },

  /** 企みの札と台詞（見せ方のキーの台詞 ＞ 動き方の台詞） */
  schemeText(s, key) {
    return SCHEMES[s.text]?.[key] ?? SCHEMES[s.kind]?.[key] ?? null;
  },

  /** 企みを立てる：ひそひそ相談・頭上の札・予告 */
  schemeStart(E, units) {
    const S = this.schemeCfg();
    const ex = this.exp;
    if (ex.scheme || this.schemeBusy()) return;
    const text = this.schemeKindFor(E, units);
    const kind = SCHEMES[text]?.base ?? text;
    const D = SCHEMES[text];
    // 足と尻（転ばせる）は、足の子が先導・尻の子が座る。並びを入れかえる
    if (kind === 'trip') units = [...units].sort((a, b) => (bindAttrOf(a) === 'foot' ? -1 : 0) - (bindAttrOf(b) === 'foot' ? -1 : 0));
    // 見せつけは、冒険者を吸える子が先導（むちむちギャルは冒険者を吸わない：押さえる側）
    if (kind === 'show') units = [...units].sort((a, b) => (this.girlNoNpc?.(a) ? 1 : 0) - (this.girlNoNpc?.(b) ? 1 : 0));
    const s = { id: E.id, name: E.name, kind, text, label: D.label ?? E.name, ids: units.map((u) => u.id), hp: {}, hits: 0, phase: 'plan', left: S.planTurns, runLeft: 0 };
    for (const u of units) { s.hp[u.id] = u.hp; this.schemeClearIntent(u); }
    if (kind === 'show') s.targetId = this.schemeShowTarget(units)?.id ?? null;
    ex.scheme = s;
    (ex.schemeUsed ??= {})[E.id] = true;
    const th = this.theme(units[0]);
    units.forEach((u, i) => {
      this.later(0.3 + 0.75 * i, () => { if (alive(this, u)) this.speak(u, D.plan[i] ?? D.plan.at(-1)); });
      const ub = this.body(u);
      this.fx({ type: 'burst', delay: 0.2 + 0.3 * i, x: ub.x, y: this.head(u).y, shapes: ['heartLine', 'dot'], colors: [this.theme(u).main, '#ffffff'], count: 8, speed: [20, 50], size: [3, 6], life: 0.9 });
    });
    const lb = this.body(units[0]);
    this.fx({ type: 'callout', delay: 0.4, x: lb.x, y: this.head(units[0]).y - 95, text: `ひそひそ……企み「${s.label}」（あと ${s.left} ターン。${S.breakHits} 回叩けば崩れる）`, color: th.main, size: 18, life: 2.6, wobble: 0.04 });
    this.emit('se', { id: 'sweetWhisper', tx: units[0].tx, ty: units[0].ty, gain: 0.6 });
    this.emit('log', 'girlNote', { text: `${units.map((u) => u.name).join('と')}が、ひそひそ相談している……企み「${s.label}」（${s.left} ターン後。そのあいだに組の子を ${S.breakHits} 回叩けば崩れる）` });
    this.comboTags?.();
  },

  /** 企みが動きだす */
  schemeRun(s) {
    const S = this.schemeCfg();
    const ex = this.exp;
    const units = this.schemeUnits(s);
    s.phase = 'run';
    s.runLeft = S.runTurns;
    const hero = ex.hero;
    const hb = this.body(hero);
    const th = this.theme(units[0]);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: `企み「${s.label}」が、動きだした`, color: th.main, size: 24, life: 2.0, wobble: 0.06 });
    this.emit('se', { id: 'warning', gain: 0.7 });
    if (s.kind === 'cage') return this.schemeCage(s, units);
    if (s.kind === 'bell') return this.schemeBell(s, units);
    const go = this.schemeText(s, 'go');
    if (go && s.kind !== 'trip') this.later(0.3, () => { if (alive(this, units[0])) this.speak(units[0], go); });
    return undefined;
  },

  /** 企みが終わる（why：done 決まった／broken 崩された／fizzle あきらめた／lost 組の子が倒れた／gone） */
  schemeEnd(s, why) {
    const S = this.schemeCfg();
    const ex = this.exp;
    if (ex.scheme !== s) return;
    ex.scheme = null;
    this.emit('plotEnd', { kind: s.kind, why, phase: s.phase });
    ex.schemeReady = ex.turnCount + (S?.cooldownTurns ?? 10);
    const units = this.schemeUnits(s);
    if (s.trip) this.schemeStandUp(s, false);
    if (why === 'broken' && units[0]) {
      this.speak(units[0], pick(PLAN_BROKEN));
      const ub = this.body(units[0]);
      this.fx({ type: 'callout', x: ub.x, y: this.head(units[0]).y - 70, text: `企み「${s.label}」を、崩した`, color: '#e8d8ff', size: 18, life: 1.8 });
      this.emit('se', { id: 'senseBreak', gain: 0.8 });   // 2026-12-11：SE（前は無音）
      this.emit('log', 'girlNote', { text: `企み「${s.label}」を崩した` });
    } else if (why === 'fizzle' && units[0] && ex.map.isVisible(units[0].tx, units[0].ty)) {
      this.fx({ type: 'callout', x: this.body(units[0]).x, y: this.head(units[0]).y - 60, text: `企み「${s.label}」は、うまくいかなかった`, color: '#e8d8ff', size: 15, life: 1.4 });
    }
    this.comboTags?.();
  },

  /** 頭上の札：企みの子は「企み・◯◯（あと N）」（comboTags のあと） */
  schemeTags() {
    const s = this.exp?.scheme;
    if (!s) return;
    for (const u of this.schemeUnits(s)) {
      const text = s.phase === 'plan' ? `企み・${s.label}（あと ${s.left}）` : s.trip ? `企み・${s.label}（起き上がるまで ${s.trip.left}）` : `企み・${s.label}`;
      u.comboTag = { text, color: this.theme(u).main, trio: s.ids.length >= 3, members: s.ids.map((id) => this.exp.units.find((o) => o.id === id)?.speciesId).filter(Boolean) };
    }
  },

  /** 企みの子の 1 手 */
  schemeMemberAct(e, s) {
    const ex = this.exp;
    const hero = ex.hero;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    const face = () => { e.setDir?.(hero.tx - e.tx, hero.ty - e.ty); return true; };
    this.schemeClearIntent(e);
    if (s.phase === 'plan') {
      // 相談のあいだは、少し離れて様子を見る（隣には来ない：そのあいだに叩ける）
      if (d > 3) return ex.stepToward?.(e) || face();
      return face();
    }
    const role = s.ids.indexOf(e.id);
    switch (s.kind) {
      case 'cage':
        return face();   // 輪の上で、動かずに吸う
      case 'bell':
        return false;    // 鐘を鳴らしたら、いつもどおり
      case 'trip': {
        if (s.trip) {
          if (role === 0) return face();
          // 座りに来る子：倒れているうちに、急いで
          const steps = this.schemeCfg().trip.sitterSteps;
          for (let k = 0; k < steps && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1; k++) ex.stepToward?.(e);
          if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) this.schemeSit(s, e);
          return true;
        }
        if (role === 0) {
          if (d <= 1) { this.schemeTrip(s, e); return true; }
          return ex.stepToward?.(e) || face();
        }
        if (d > 2) return ex.stepToward?.(e) || face();
        return face();
      }
      case 'deadEnd': {
        // 回りこんだあとで確かめる：壁ぎわ・二人に挟まれた → 強い組み合わせ技／最後の番で隣にいれば、ふつうの組み合わせ技
        if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1 && this.schemeDeadEndCheck(s, e)) return true;
        let r = true;
        if (role === 0) {   // 先導の子は、まっすぐ詰め寄る（ほかの子が、開けた側へ回りこむ）
          for (let k = 0; k < (this.schemeCfg().rushSteps ?? 2) && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1; k++) if (!ex.stepToward?.(e)) break;
          face();
        } else r = this.schemeHerd(e, s, role - 1) || face();
        if (ex.scheme === s && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) this.schemeDeadEndCheck(s, e);
        return r;
      }
      case 'show':
        return this.schemeShowAct(e, s, role);
      default: {
        // 組み合わせ技：組の誰かが隣に来たら、ほかの子もすべりこんで、一斉に（企みが動きだしたら、駆け寄る：1 番に rushSteps 歩）
        const steps = this.schemeCfg().rushSteps ?? 2;
        for (let k = 0; k < steps && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1; k++) if (!ex.stepToward?.(e)) break;
        if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) { this.schemeFire(s, e, {}); return true; }
        return face();
      }
    }
  },

  /** 組み合わせ技で決める（企みの締め）。boost：強さ・tag：カットインの札 */
  schemeFire(s, lead, { boost = 1, tag = null, word = null } = {}) {
    const units = this.schemeUnits(s);
    const others = units.filter((u) => u !== lead);
    if (!others.length || !this.stage?.canStart?.('unite')) { this.schemeEnd(s, 'fizzle'); return; }
    for (const u of others) this.comboSqueezeIn?.(u, lead);
    const E = COMBO_BY_ID2[s.id];
    const third = others[1] && E?.members.length >= 3 ? { entry: E, unit: others[1] } : null;
    this.schemeEnd(s, 'done');
    if (word) this.speak(lead, word);
    this.stage.begin('unite', { sec: this.B.combo.stageSec });
    this.comboAttack(lead, others[0], { third, boost, boostTag: tag });
  },

  // ---------------- B 行き止まりへ ----------------
  /** 隣に来た組の子が、決められるか確かめる（決めたら true） */
  schemeDeadEndCheck(s, e) {
    const S = this.schemeCfg();
    const hero = this.exp.hero;
    const adj = this.schemeUnits(s).filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
    if (this.schemeCornered() || adj.length >= 2) {   // 壁ぎわに追いこんだ・二人に挟まれた
      this.schemeFire(s, e, { boost: S.deadEnd.boost, tag: `♥ ${s.label} ♥`, word: this.schemeText(s, 'cornered') });
      return true;
    }
    if (s.runLeft <= 1) { this.schemeFire(s, e, {}); return true; }   // 追い込みきれなかった：隣にいるので、そのまま
    return false;
  },

  /** 主人公のまわりの空いた床（歩けて、誰もいない）が freeMax 以下 */
  schemeCornered() {
    const ex = this.exp;
    const hero = ex.hero;
    let free = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (ex.map.isWalkable(x, y) && !ex.unitAt(x, y)) free += 1;
    }
    return free <= (this.schemeCfg().deadEnd.freeMax ?? 1);
  },

  /** 追い込み：主人公のまわりで、いちばん開けた側（組の子ごとに別の側）へ回って、壁ぎわへ押していく */
  schemeHerd(e, s, role) {
    const ex = this.exp;
    const hero = ex.hero;
    const sides = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (!ex.map.isWalkable(x, y)) continue;
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (ex.map.isWalkable(x + i * 2, y + j * 2)) n += 1;
      sides.push({ x, y, n });
    }
    sides.sort((a, b) => b.n - a.n);
    const t = sides[Math.min(role, sides.length - 1)];
    if (!t) return false;
    if (e.tx === t.x && e.ty === t.y) {
      e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
      // 開けた側をふさいだまま、押しこむ（体を寄せて、主人公を 1 マス下がらせる）
      this.schemePush(e);
      return true;
    }
    const moved = ex.stepTowardTile(e, t.x, t.y);
    if (moved && (e.tx !== t.x || e.ty !== t.y) && (this.schemeCfg().rushSteps ?? 2) > 1) ex.stepTowardTile(e, t.x, t.y);   // 回りこむのも、駆け足で
    return moved;
  },

  /** 体を寄せて押す：主人公を、その子と反対側の空いた床へ 1 マス下がらせる */
  schemePush(e) {
    const ex = this.exp;
    const hero = ex.hero;
    const dx = Math.sign(hero.tx - e.tx);
    const dy = Math.sign(hero.ty - e.ty);
    const x = hero.tx + dx;
    const y = hero.ty + dy;
    if (!ex.map.isWalkable(x, y) || ex.unitAt(x, y) || Math.random() < 0.5) return false;
    hero.tx = x; hero.ty = y; hero.fromX = x; hero.fromY = y;
    const hb = this.body(hero);
    this.fx({ type: 'callout', se: ['shakeOff', 0.8], x: hb.x, y: this.head(hero).y - 60, text: '押されて、下がった……', color: this.theme(e).main, size: 15, life: 1.1 });
    if (Math.random() < 0.4) this.speak(e, pick(['ほら、もっと奥まで……♡', 'はい、一歩さがって？ そっちが、いい場所なの', '押されるまま、下がっちゃうんだ', 'ふふ、逃げ道のほうへは行かせないよ', 'もうちょっと奥へ。……みんな、待ってるから']));
    ex.refresh?.();
    return true;
  },

  // ---------------- B 転ばせて、座る ----------------
  /** 足の子が、足を払う：主人公は倒れて、数番動けない */
  schemeTrip(s, lead) {
    const T = this.schemeCfg().trip;
    const ex = this.exp;
    const hero = ex.hero;
    const sitter = this.schemeUnits(s).find((u) => u !== lead) ?? null;
    s.trip = { left: T.downTurns, sitterId: sitter?.id ?? null };
    s.runLeft = T.downTurns + 1;
    this.emit('anim', { unit: hero, tag: 'down', hold: true });   // 起き上がるまで、倒れたまま
    const hb = this.body(hero);
    const th = this.theme(lead);
    this.speak(lead, this.schemeText(s, 'go'));
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 6, shapes: ['star', 'heart'], colors: [th.main, '#ffffff'], count: 14, speed: [40, 120], size: [4, 8], life: 0.7 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `足を払われて、倒れた……（起き上がるまで ${T.downTurns} ターン）`, color: th.main, size: 22, life: 2.0, wobble: 0.06 });
    if (sitter) this.fx({ type: 'callout', delay: 0.5, x: this.body(sitter).x, y: this.head(sitter).y - 60, text: '座りに来る……', color: this.theme(sitter).main, size: 16, life: 1.6 });
    this.emit('se', { id: 'garterTrip', tx: hero.tx, ty: hero.ty, gain: 0.8 });
    this.emit('log', 'girlNote', { text: `${lead.name}に足を払われて、倒れた。${T.downTurns} ターン動けない${sitter ? `……${sitter.name}が、座りに来る` : ''}` });
  },

  /** 倒れているあいだ（主人公のターンの終わり）：数える。起き上がれば、企みは終わり */
  schemeTripTick(s) {
    s.trip.left -= 1;
    if (s.trip.left > 0) {
      const hero = this.exp.hero;
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: `起き上がるまで、あと ${s.trip.left}`, color: '#ffd36b', size: 15, life: 1.0 });
      return;
    }
    this.schemeStandUp(s, true);
    this.schemeEnd(s, 'fizzle');
  },

  schemeStandUp(s, shown) {
    if (!s.trip) return;
    s.trip = null;
    const hero = this.exp.hero;
    if (!this.bound) this.emit('anim', { unit: hero, tag: 'stop' });
    if (shown) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', se: ['shakeOff', 0.9], x: hb.x, y: this.head(hero).y - 70, text: 'なんとか、起き上がった', color: '#e8d8ff', size: 16, life: 1.4 });
    }
  },

  /** 座りに来た子が、倒れた主人公の上に座る（拘束） */
  schemeSit(s, sitter) {
    const T = this.schemeCfg().trip;
    const skill = bindSkillOf(sitter, 'hip');
    s.trip = null;
    this.schemeEnd(s, 'done');
    if (!skill) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(sitter);
    this.speak(sitter, this.schemeText(s, 'sit'));
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: '動けないまま、上に座られた……', color: th.main, size: 24, life: 2.0, wobble: 0.06 });
    this.escapeInvulnTurns = 0;
    sitter.bindImmune = false;
    this.startBound(sitter, skill, true, { answer: 'unite', drainMul: T.drainMul });
  },

  /** 倒れているあいだは、歩けない（exploration.doMove から。隣の子を叩くことはできる） */
  schemeMoveCheck() {
    const s = this.exp?.scheme;
    if (!s?.trip || s.trip.left <= 0) return null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', se: 'faintNo', x: hb.x, y: this.head(hero).y - 50, text: '倒れていて、起き上がれない……', color: '#ffd36b', size: 14, life: 0.9 });
    return 'wait';
  },

  // ---------------- B 3 人のハートの檻 ----------------
  /** 3 人が主人公を囲んで輪の上に立ち、残りの輪を結界でふさぐ。誰か 1 人が倒れるまで消えない */
  schemeCage(s, units) {
    const C = this.schemeCfg().cage;
    const ex = this.exp;
    const hero = ex.hero;
    const R = C.r;
    const ring = [];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== R) continue;
      ring.push({ x: hero.tx + dx, y: hero.ty + dy, a: Math.atan2(dy, dx) });
    }
    // 3 人の立つ所：輪の上で、だいたい 3 等分の向き
    const free = (c, u) => ex.map.isWalkable(c.x, c.y) && (!ex.unitAt(c.x, c.y) || ex.unitAt(c.x, c.y) === u);
    const taken = new Set();
    units.forEach((u, i) => {
      const want = -Math.PI / 2 + (i * 2 * Math.PI) / units.length;
      const diff = (c) => Math.abs(Math.atan2(Math.sin(c.a - want), Math.cos(c.a - want)));
      const c = ring.filter((r) => free(r, u) && !taken.has(`${r.x},${r.y}`)).sort((p, q) => diff(p) - diff(q))[0];
      if (!c) return;
      taken.add(`${c.x},${c.y}`);
      this.walkUnitTo(u, c.x, c.y, { stepSec: 0.14, maxSec: 0.9 });   // 輪の上へ歩いて立つ（2026-12-08：前は、パッと移っていた）
      u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
    });
    const list = this.barriers();
    const owners = units.map((u) => u.id);
    const th = this.theme(units[0]);
    let n = 0;
    for (const c of ring) {
      if (!ex.map.isWalkable(c.x, c.y) || ex.unitAt(c.x, c.y) || list.some((b) => b.x === c.x && b.y === c.y)) continue;
      list.push({ x: c.x, y: c.y, turns: C.turns, hp: C.hp, maxHp: C.hp, owner: owners[0], owners, untilOwnerDies: true, heartCage: true, comboCage: true, schemeCage: true, color: th.main, sub: '#ffffff', label: 'ハートの檻' });
      n += 1;
    }
    ex.comboCage = { owners, drain: C.drain, x: hero.tx, y: hero.ty, r: R, name: s.label };
    ex.refresh?.();
    const hb = this.body(hero);
    this.speak(units[0], this.schemeText(s, 'go'));
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 90 * R, color: th.main, width: 8, alpha: 0.95, life: 1.2 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 120, text: `${units.length >= 3 ? '三人' : '二人'}に囲まれた……${s.label}（${n} マス）。誰か 1 人を倒すまで、出られない`, color: th.main, size: 20, life: 2.6 });
    this.emit('se', { id: 'barrierRise', tx: hero.tx, ty: hero.ty, gain: 0.8 });
    this.emit('log', 'girlNote', { text: `${units.map((u) => u.name).join('・')}に囲まれた。${s.label}：中にいるあいだ、毎ターン我慢を吸われる。${units.length >= 3 ? '三人' : '二人'}の誰か 1 人を倒すまで消えない` });
    s.runLeft = C.turns;
  },

  // ---------------- C 見せつけ ----------------
  /** 捕まえられる仲間・冒険者（見えていて、まだ捕まっていない。組の子から show.range マス以内） */
  schemeShowTarget(units) {
    const ex = this.exp;
    if (!units.some((u) => !this.girlNoNpc?.(u))) return null;   // 冒険者を吸える子がいない組
    const list = ex.units.filter((a) => a.kind === 'adventurer' && a.adv && !(a.adv.down > 0) && !a.adv.binders?.length && !a.adv.rescue && ex.map.isVisible(a.tx, a.ty));
    let best = null;
    let bd = Infinity;
    for (const a of list) for (const u of units) {
      const d = chebyshev(a.tx, a.ty, u.tx, u.ty);
      if (d <= (this.schemeCfg().show.range ?? 5) && d < bd) { bd = d; best = a; }
    }
    return best;
  },

  /** 見せつけをやめて、ふつうの組み合わせ技に切りかえる（狙う子がいない・捕まえられない） */
  schemeToStrike(e, s) {
    s.kind = 'strike';
    s.text = 'strike';
    s.label = s.name;
    return this.schemeMemberAct(e, s);
  },

  /** 見せつけ：先導の子は仲間・冒険者を捕まえに、もう一人は主人公を押さえに */
  schemeShowAct(e, s, role) {
    const ex = this.exp;
    const hero = ex.hero;
    const S = { caught: this.schemeText(s, 'caught'), hold: this.schemeText(s, 'hold') };
    let T = ex.units.find((u) => u.id === s.targetId);
    if (!s.caught && (!T || T.adv?.down > 0)) {
      // 狙っていた子がいなくなった：ほかの子を狙う。誰もいなければ、ふつうの組み合わせ技に切りかえる
      T = this.schemeShowTarget(this.schemeUnits(s));
      if (!T) return this.schemeToStrike(e, s);
      s.targetId = T.id;
    }
    if (!T || T.adv?.down > 0) { this.schemeEnd(s, 'fizzle'); return false; }
    if (role === 0) {
      if (s.caught) return true;
      if (s.runLeft <= Math.ceil(this.schemeCfg().runTurns / 2)) return this.schemeToStrike(e, s);   // 捕まえられないまま半分過ぎた：主人公のほうへ
      const steps = this.schemeCfg().rushSteps ?? 2;
      for (let k = 0; k < steps && chebyshev(e.tx, e.ty, T.tx, T.ty) > 1; k++) if (!ex.stepTowardTile(e, T.tx, T.ty)) break;
      if (chebyshev(e.tx, e.ty, T.tx, T.ty) > 1) return true;
      if (!this.adventurerBind(e, T, { force: true })) return false;
      s.caught = true;
      s.runLeft = Math.max(s.runLeft, this.schemeCfg().runTurns);   // 捕まえたら、押さえに行く時間を、もう一度
      T.adv.schemeShow = { leadId: e.id };
      this.speak(e, S.caught);
      return true;
    }
    // 押さえる子：捕まえるまでは近くで待ち、捕まえたら主人公を拘束する
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    if (!s.caught) {
      if (d > 2) return ex.stepToward?.(e) || true;
      e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
      return true;
    }
    for (let k = 0; k < (this.schemeCfg().rushSteps ?? 2) && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1; k++) if (!ex.stepToward?.(e)) break;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return true;
    const skill = bindSkillOf(e);
    this.schemeEnd(s, 'done');
    if (!skill) return false;
    this.escapeInvulnTurns = 0;
    e.bindImmune = false;
    this.speak(e, S.hold);
    this.startBound(e, skill, true, { answer: 'unite', drainMul: 1.2 });
    if (this.bound) this.bound.schemeShow = { targetId: T.id, leadId: T.adv?.schemeShow?.leadId ?? null, t: 0 };
    const hb = this.body(hero);
    this.emit('se', { id: 'girlClaim', gain: 0.85, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 140, text: `押さえつけられて、${T.name}が吸われるのを、見せつけられる……`, color: this.theme(e).main, size: 20, life: 2.4 });
    return true;
  },

  /** 見せつけのあいだ（拘束中。毎フレーム。adventurerUpdate から）：主人公の経験値が、仲間を責める子へ流れていく */
  schemeShowTick(dt) {
    const bs = this.bound?.schemeShow;
    if (!bs || this.bound.defeatShow) return;
    const ex = this.exp;
    const T = ex.units.find((u) => u.id === bs.targetId);
    const lead = ex.units.find((u) => u.id === bs.leadId);
    if (!T || !alive(this, lead) || !T.adv?.binders?.includes(lead)) { this.bound.schemeShow = null; return; }
    const C = this.schemeCfg().show;
    bs.t += dt;
    if (bs.t < C.leakSec) return;
    bs.t = 0;
    const res = this.drainHeroExp(C.leakRate, { quiet: true });
    if (!(res.lost > 0)) return;
    this.gainDrainExperience(lead, res.units ?? res.lost);
    const hero = ex.hero;
    const hb = this.body(hero);
    const th = this.theme(lead);
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: this.head(lead), shapes: ['dot', 'heart'], colors: ['#c08bff', th.main], count: 10, life: 0.7, arc: 40, size: [3, 6], glow: true });
    this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 40, text: `EXP -${res.lost}`, style: 'exp' });
    if (Math.random() < 0.35) this.speak(lead, pick([`ほら、${T.name}の顔……見えてる？♡`, 'ほら、あなたの経験値も、いっしょに流れてきてる♡', 'あなたが見てるから、もっと感じちゃうって♡', '助けたいのに、動けないね。……見てるだけで、こぼれてるよ？', `${T.name}とおそろいで、吸われちゃおうね`, '目、そらさないで？ ちゃんと見てて']));
  },

  // ---------------- C 催眠の鐘 ----------------
  /** この階の仲間（捕まっていない・倒れていない） */
  schemeCompanion() {
    return this.exp.units.find((a) => a.kind === 'adventurer' && a.adv?.companion && !(a.adv.down > 0) && !a.adv.binders?.length && !a.adv.rescue && !a.adv.abducting) ?? null;
  },

  /** 鐘を鳴らす：仲間が数番、敵に回る */
  schemeBell(s, units) {
    const C = this.schemeCfg().bell;
    const a = this.schemeCompanion();
    const lead = units[0];
    if (!a) {
      s.kind = 'strike';
      s.text = 'strike';
      s.label = s.name;
      return;
    }
    a.adv.hypno = C.turns;
    const ab = this.body(a);
    const th = this.theme(lead);
    this.speak(lead, this.schemeText(s, 'ring'));
    this.fx({ type: 'ring', x: this.body(lead).x, y: this.head(lead).y, r: 60, color: '#ffe9a8', width: 5, alpha: 0.9, life: 1.2 });
    this.fx({ type: 'ring', delay: 0.3, x: ab.x, y: this.head(a).y, r: 50, color: th.main, width: 4, alpha: 0.9, life: 1.0 });
    this.fx({ type: 'callout', delay: 0.4, x: ab.x, y: this.head(a).y - 70, text: `${a.name}の目から、光が消えた……（${C.turns} 番、敵に回る）`, color: th.main, size: 19, life: 2.4 });
    this.emit('se', { id: 'npcRiteBell', tx: lead.tx, ty: lead.ty, gain: 0.9 });
    this.emit('log', 'girlNote', { text: `催眠の鐘：${a.name}が ${C.turns} 番のあいだ、敵に回った。隣に来ると、我慢を吸ってくる` });
    this.schemeEnd(s, 'done');
  },

  /** 催眠の鐘にかかった仲間の番（companionTurn から）。動いたら true */
  companionHypnoTurn(a) {
    const st = a.adv;
    if (!(st.hypno > 0)) return false;
    const C = this.schemeCfg().bell;
    const ex = this.exp;
    const hero = ex.hero;
    st.hypno -= 1;
    if (st.hypno > 0) {   // 催眠のあいだ：とろんとした姿・頭上に残りの番
      this.emit('anim', { unit: a, tag: 'trance' });
      const ab0 = this.body(a);
      this.fx({ type: 'callout', x: ab0.x, y: this.head(a).y - 40, text: `催眠（あと ${st.hypno}）`, color: '#ffe9a8', size: 14, life: 1.1 });
      this.emit('se', { id: 'npcRiteBell', tx: a.tx, ty: a.ty, gain: 0.35, ally: true });   // 2026-12-11：SE（前は無音）
    }
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) ex.stepTowardTile(a, hero.tx, hero.ty);
    else if (!this.schemeBusy()) {
      a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
      this.speak(a, pick(BELL_LINES));
      this.gimmickDrain(null, C.drain, 'mouth', '催眠の鐘', { soft: true });
    }
    if (st.hypno <= 0) {
      this.companionKegareAdd?.(st.companion, C.kegare, '催眠の鐘で、勇者さまを責めてしまった');
      const ab = this.body(a);
      this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 60, text: `${a.name}が、我に返った`, color: '#e8d8ff', size: 16, life: 1.6 });
      this.emit('se', { id: 'afterglowCalm', tx: a.tx, ty: a.ty, gain: 0.6, ally: true });   // 2026-12-11：SE（前は無音）
    }
    return true;
  },

  // ---------------- C 組の二人で、同じ冒険者を ----------------
  /** 同じ冒険者・仲間を、組の二人が吸っていれば ×mul（adventurerUpdate から） */
  schemeNpcPairMul(a) {
    const st = a.adv;
    const S = this.schemeCfg();
    if (!S || (st.binders?.length ?? 0) < 2) return 1;
    const ids = st.binders.map((u) => u.speciesId);
    const E = ids.flatMap((id) => combosWith(id)).find((c) => c.members.filter((m) => ids.includes(m)).length >= 2);
    if (!E) return 1;
    if (!st.pairShown && this.exp.map.isVisible(a.tx, a.ty)) {
      st.pairShown = true;
      const ab = this.body(a);
      this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 90, text: `組の二人がかり「${E.name}」……吸われる速さ ×${S.npcPair.mul}`, color: '#ff4fa3', size: 17, life: 2.0 });
    }
    return S.npcPair.mul;
  }
};
