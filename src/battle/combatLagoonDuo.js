// File: src/battle/combatLagoonDuo.js
// Combat のメソッド群：水の都の組み合わせ「重ね看板」（2026-12-30。data/lagoonCombos.js・docs/new-girls-3/combos.md）
//   ほかのステージの組み合わせ技（combatCombo.js）は、カットインと連撃の長い見せ場になる。水の都は、テンポを落とさない決まりなので、ここだけ別の形にする：
//     頭の上に「重ね看板」の札 → 主人公が 1 回動く → 二人（3 人組は三人）の床の光が、同じターンに重なって出る → 主人公が 1 回動く → いっしょに弾ける
//   よけ方は、いつも同じ 2 つ：①となりの、光っていないマスへ 1 歩（duetExit が、かならず 1 つ残す。弾けるまで、ほかの子も入らない） ②だれか 1 人を叩く（みんなの光が消えて、1 ターンの隙）
//   二人とも（3 人組なら 2 人以上）の光に当たると、組の効果（fx・果てる組なら専用イベント）。片方だけなら、ふつうの看板 1 回ぶん
//   重なったときに変わること（リボンが 2 本 など）は、battle/girls/lagoon/duets.js。数値は balance.stages.lagoon.duet（どれも仮）
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { STAGE5_DIALOGUE } from '../data/dialogue/stage5.js';
import { combosWith, COMBO_BY_ID2 } from '../data/girlCombos.js';
import { comboFormsIn } from '../data/comboHome.js';
import { DUET_BROKEN } from '../data/lagoonCombos.js';
import { canStep, chebyshev } from '../dungeon/gridMath.js';
import { climbOk } from '../dungeon/levels.js';
import { pick, pickLine } from '../core/util.js';
import { alive } from './unitQuery.js';
import { membersOf } from './pairBond.js';
import { evOutsider } from './girls/girlEvent.js';
import { strikeStyleOf } from '../data/strikeStyles.js';
import { duetPartOf, boarded } from './girls/lagoon/duets.js';
import { isleAt } from './girls/lagoon/common.js';

const key = (t) => `${t.x},${t.y}`;
/** その子の、床が光る看板の技（無ければ null） */
export const duetSigOf = (speciesId) => (ENEMIES_BY_ID[speciesId]?.skills ?? []).find((id) => SKILL_DEFS[id]?.setup?.kind === 'strike') ?? null;

export const lagoonDuoMethods = {
  /** このステージの、重ね看板の数値（水の都だけ）。無ければ null：いつもの組み合わせ技 */
  duetCfg() { return this.B.stages?.[this.exp?.map?.stageId]?.duet ?? null; },
  /** いま、重ね看板が光っているか */
  duetLit() { const d = this.exp?.duet; return Boolean(d && this.strikes().some((k) => k.duet === d.gid)); },

  // ---------------- 予告 ----------------
  /**
   * 組める子か：気づいていて、手があいている。岸の子は、主人公がその子の島にいるときだけ（水の向こうでは、持ち場で手まねきしている）
   *   E の子どうしの、いちゃいちゃの最中なら、組める（主人公に気づいて、そのまま息を合わせる）
   *   plan：予告を決めるとき。次の番に「ひと休み」する子（月傘のサキュバス）は、選ばない。光らせる番には、見ない（その次の番の話なので）
   */
  duetFree(u, E = null, plan = false) {
    const { map, hero, turnCount } = this.exp;
    if (!alive(this, u) || !(u.noticed || u.lured) || u.decoyOf != null || !map.isVisible(u.tx, u.ty) || (u.uniteReadyTurn ?? 0) > turnCount) return false;
    if (u.bonding && !(E && membersOf(u.bonding).every((m) => E.members.includes(m.speciesId)))) return false;
    if (u.stunTurns > 0 || u.sealTurns > 0 || u.allyRub || u.dormant || u.seated || u.caged || u.perch || u.hiding || u.npcHold || u.pendingSkill || u.charging || u.tactic || u.schemeCall || u.spillFinale || u.dressing?.length) return false;
    const st = this.girlStateIntent?.(u);
    if ((st && (plan || !st.rest)) || evOutsider(this, u) || this.earLockActs?.(u) || this.companionFallenIntent?.(u)) return false;   // イベント・持ち逃げなどの最中・動けない子
    if (u.shore && isleAt(map, hero.tx, hero.ty) !== u.shore.isle && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) return false;
    const z = this.domainOf?.(u);
    return !z || Boolean(this.heroGirlDomain?.() === z);   // 蜜室を開いて、主人公を待っているあいだは、組まない
  },

  /** その子と、いま重ねられる組：{ E, units }（3 人組が先）。busy：ほかの連携に入っている子 */
  duetFind(e, busy = null) {
    const C = this.duetCfg(), { hero, units: all } = this.exp, stage = this.save.currentRun?.stageId;
    const near = (u, E) => !busy?.(u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= C.range && this.duetFree(u, E, true);
    for (const E of combosWith(e.speciesId).filter((x) => x.duet && comboFormsIn(x, stage)).sort((a, b) => b.members.length - a.members.length)) {
      if (!near(e, E)) continue;
      const units = E.members.map((m) => (m === e.speciesId ? e : all.find((u) => u.speciesId === m && near(u, E))));
      if (!units.every(Boolean)) continue;
      const late = units.filter((u) => !this.duetReady(u, E, units));   // まだ届かない子：1 人までなら、次の番に寄れば届く
      if (late.length <= 1 && !late.some((u) => duetPartOf(E.duet, u.speciesId)?.must)) return { E, units };
    }
    return null;
  },

  /** 予告（enemy/intents.planIntents の始めに、1 ターンに 1 回だけ、くじを引く）：近くにそろっている組を 1 つ選んで、札を出す。plan：連携に入っている子 */
  duetPlan(plan) {
    const C = this.duetCfg(), ex = this.exp;
    if (!C || this.duetLit() || (ex.duetRest ?? -Infinity) > ex.turnCount || this.bound || this.solo || this.defeated || this.climax.blocksBinding() || this.buffs?.has?.('stealth')) return;
    const busy = (u) => plan.leaders.has(u.id) || plan.partners.has(u.id), found = new Map();
    for (const e of ex.units) { const f = e.kind === 'enemy' && this.duetFind(e, busy); if (f) found.set(f.E.id, f); }
    if (!found.size) return;
    const list = [...found.values()], trios = list.filter((f) => f.units.length > 2), { E, units } = pick(trios.length ? trios : list);
    const bond = this.comboBond(E.id) >= 3 ? this.B.girlCombo.bond.intentMul : 1;   // 組の絆 3 段：構えやすい
    if (Math.random() >= C.chance * bond) return;
    for (const u of units) if (u.bonding) this.bonds.stop(u.bonding, 'duet');
    const [lead, ...mates] = units;
    lead.intent = { kind: 'combo', duet: true, comboId: E.id, partnerId: mates[0].id, thirdId: mates[1]?.id ?? null, comboName: E.name, unique: true, label: '重ね看板', sub: E.name };
    plan.leaders.add(lead.id);
    for (const u of mates) { u.intent = { kind: 'comboPartner', partnerId: lead.id, comboName: E.name, duet: true, label: '重ね看板' }; plan.partners.add(u.id); }
    for (const u of units) u.planned = true;
  },
  /** 近くで、重ねられる二人か（いちゃいちゃは始めない。pairBond.js の tryStart から） */
  duetPair(a, b) { return Boolean(this.duetCfg() && this.duetFind(a)?.units.includes(b)); },

  // ---------------- 光らせる ----------------
  /** 重ねられる場面か（その子の看板が、主人公に届くか） */
  duetReady(u, E, units) {
    if (!this.duetFree(u, E)) return false;
    const sig = duetSigOf(u.speciesId), part = duetPartOf(E.duet, u.speciesId), dist = this.exp.enemyDist?.(u) ?? 1, reach = sig ? this.skillRangeOf(u, sig) : 0;
    if (!sig || this.strikes().some((k) => k.owner === u.id)) return false;
    if (part?.ready) return Boolean(part.ready.call(this, u, units, E.duet));
    return dist <= reach && (SKILL_DEFS[sig].setup.pattern !== 'kit' || this.girlHook('strikeReady', u) !== false);
  },

  /**
   * 予告どおりに、重ねる（combatCombo.resolveComboIntent から）。まだ届かない子は、駆けよってから（2 歩まで）。2 人そろわなければ、この番は見送る
   * @returns {null} その子の番は、これでおしまい
   */
  resolveDuet(e, intent) {
    const E = COMBO_BY_ID2[intent.comboId], ex = this.exp, C = this.duetCfg();
    const units = [e.id, intent.partnerId, intent.thirdId].map((id) => (id == null ? null : ex.units.find((u) => u.id === id))).filter((u) => alive(this, u));
    units.sort((a, b) => E.members.indexOf(a.speciesId) - E.members.indexOf(b.speciesId));
    if (units.length < 2 || this.bound || this.solo) return null;
    for (const u of units) for (let k = 0; k < C.steps && this.duetFree(u, E) && !this.duetReady(u, E, units) && chebyshev(u.tx, u.ty, ex.hero.tx, ex.hero.ty) > 1; k++) if (!ex.stepToward?.(u)) break;
    const ready = units.filter((u) => this.duetReady(u, E, units));
    if (ready.length < 2 || !this.duetCast(E, ready)) for (const u of units) u.setDir?.(ex.hero.tx - u.tx, ex.hero.ty - u.ty);
    this.actedThisTurn = true;
    return null;
  },

  /** 光るマス（signature/strikes.js の strikeGroups から）。いつもの看板のままなら null */
  duetTiles(u) {
    const d = this.duetCasting, part = d && duetPartOf(d.E.duet, u.speciesId);
    return part?.tiles ? part.tiles.call(this, u, d.units, d.E.duet) : null;
  },

  /** その子の光るマス（高低差で届かないマスは除く。signature/strikes.js の placeStrike と同じ） */
  duetLight(u) {
    const s = this.sigResolve(u, SKILL_DEFS[duetSigOf(u.speciesId)].setup), style = strikeStyleOf(u.speciesId, s.attr ?? ENEMIES_BY_ID[u.speciesId]?.attr);
    return this.strikeGroups(u, s).flatMap((g) => this.strikeTerrain(u, g.tiles, style, null, false).tiles);
  },

  /**
   * 1 歩でよけられるマスを、かならず 1 つ残す。lit：これから光るマス
   * @returns {{ exit, hole }|null} exit：よけるマス（弾けるまで、ほかの子は入らない）・hole：空けるために、光を消すマス（もう空いていれば null）。残せなければ null（出さない）
   */
  duetExit(lit, units) {
    const { map, hero } = this.exp, walk = (x, y) => this.exp.walk(x, y);
    const mine = new Set(lit.map(key)), others = new Set(this.strikes().filter((k) => !k.fake && !k.mark).flatMap((k) => k.tiles.map(key)));
    const near = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = hero.tx + dx, y = hero.ty + dy;
      if ((dx || dy) && this.sigFree(x, y) && canStep(walk, hero.tx, hero.ty, dx, dy) && climbOk(map, hero.tx, hero.ty, x, y) && !others.has(`${x},${y}`)) near.push({ x, y });
    }
    const far = (t) => units.reduce((n, u) => n + chebyshev(t.x, t.y, u.tx, u.ty), 0);
    near.sort((a, b) => far(b) - far(a));
    const open = near.find((t) => !mine.has(key(t)));
    return open ? { exit: open, hole: null } : near.length ? { exit: near[0], hole: near[0] } : null;
  },
  /** よけるためのマスか（ほかの子は、ここへ入ってふさがない。dungeon/explore/enemyMoves.js の leashBlocked から） */
  duetKeep(x, y) { const t = this.exp?.duet?.exit; return Boolean(t && t.x === x && t.y === y && this.duetLit()); },

  /** 二人（三人）の看板を、同じターンに光らせる。光らせたら true */
  duetCast(E, units) {
    const ex = this.exp, C = this.duetCfg(), gid = `duet:${E.id}:${ex.turnCount}`, sig = (u) => duetSigOf(u.speciesId);
    let way = null;
    this.duetCasting = { E, units };
    try {
      for (const u of units) duetPartOf(E.duet, u.speciesId)?.before?.call(this, u);
      const lit = units.map((u) => this.duetLight(u));
      way = lit.every((t) => t.length) ? this.duetExit(lit.flat(), units) : null;
      if (!way) { for (const u of units) u.dressing = null; return false; }
      const old = new Set(this.strikes()), last = (u) => Number(Boolean(duetPartOf(E.duet, u.speciesId)?.last));   // last：あとから弾ける子（光らせた順に弾ける）
      for (const u of [...units].sort((a, b) => last(a) - last(b))) {
        this.castSetup(u, sig(u));
        u.actedPhase = this.phaseSerial;
        u.uniteReadyTurn = ex.turnCount + C.rest;
        u.intent = null;
      }
      const mine = this.strikes().filter((k) => !old.has(k)), mul = this.comboExtraMul({ entry: E }) / (this.B.girlCombo?.power ?? 1);   // 組の癖・組の絆・「組み合わせ技に弱い」のぶん
      for (const k of mine) {
        Object.assign(k, { duet: gid, duetName: E.name, twist: E.duet.twist, mpRate: k.mpRate * mul });
        if (way.hole) k.tiles = k.tiles.filter((t) => key(t) !== key(way.hole));
      }
      if (way.hole && mine[0]) mine[0].holes = [way.hole];
    } finally { this.duetCasting = null; }
    ex.duet = { gid, id: E.id, owners: units.map((u) => u.id), exit: way.exit, at: null, hits: [], gauge: null };
    ex.duetRest = ex.turnCount + C.rest;
    this.duetShow(E, units);
    return true;
  },

  /** 始まり：組の名前とよけ方を、上の札 1 枚にまとめて出す（頭の上は、二人のせりふ）。長いカットインは無し */
  duetShow(E, units) {
    const [a] = units, names = units.map((u) => u.name);
    this.emit('skillName', { key: `duet:${E.id}`, title: E.name, sub: E.duet.hint, attr: E.attr, color: this.theme(a).main, holdSec: 2.2 });
    this.emit('se', { id: 'girlClaim', tx: a.tx, ty: a.ty, gain: 0.7, params: { k: 0.7 } });
    units.forEach((u, i) => {
      const to = units[(i + 1) % units.length], th = this.theme(u);
      this.fx({ type: 'flow', delay: 0.08 * i, from: this.head(u), to: this.head(to), shapes: E.shapes, colors: [th.main, '#ffffff'], count: 10, life: 0.45, spanSec: 0.2, arc: 36, size: [4, 8], glow: true });
      this.later(0.2 + 0.6 * i, () => { if (alive(this, u)) this.speak(u, E.intro[E.members.indexOf(u.speciesId)] ?? E.intro[0]); });
    });
    this.emit('log', 'girlNote', { text: `${names.join('と')}の、重ね看板「${E.name}」：${E.duet.hint}` });
    if (this.exp.travel) this.exp.stopTravel?.('予告');
  },

  // ---------------- 弾ける ----------------
  /** 当たりを決めるマス：二人の光が弾ける前に、主人公がいたマス（先の子に引き寄せられて、あとの子が外れないように） */
  duetAt(k) {
    const { hero, duet: d, turnCount: turn } = this.exp;
    if (!k.duet || d?.gid !== k.duet) return { x: hero.tx, y: hero.ty };
    d.gauge ??= this.hs.mp;
    if (d.at?.turn !== turn) d.at = { x: hero.tx, y: hero.ty, turn };
    return d.at;
  },
  /** 当たった：だれの光に当たったか（signature/strikes.js の fireStrike から） */
  duetHit(k) {
    const d = this.exp.duet;
    if (d?.gid === k.duet && !d.hits.includes(k.owner)) d.hits.push(k.owner);
  },

  /** このターンの光が、ぜんぶ弾けたあと（signature/base.js の sigTurn から）：二人とも当たったか */
  duetSettle(fired, busy) {
    const ex = this.exp, d = ex.duet;
    if (!d || !fired.some((k) => k.duet === d.gid) || this.strikes().some((k) => k.duet === d.gid && !fired.includes(k))) return;
    ex.duet = null;
    const E = COMBO_BY_ID2[d.id], units = d.owners.map((id) => this.ownerOf(id)).filter(Boolean), can = fired.filter((k) => k.duet === d.gid && !k.mark).length;
    if (!E || busy || this.bound || this.solo || this.defeated || !units.length) return;
    if (can ? d.hits.length >= Math.min(2, can) : boarded(this)) { this.duetFinish(E, units, d); return; }
    if (d.hits.length) { if (this.mpSpent()) this.gimmickFinish(this.ownerOf(d.hits[0]), E.name); return; }
    if (!can) return;   // 合図だけの組：詰めよってきただけ
    const h = ex.hero;
    this.fx({ type: 'callout', x: this.body(h).x, y: this.head(h).y - 60, text: 'よけた！', color: '#9fe3ff', size: 20 });
    this.emit('log', 'sigStrikeDodged', { label: E.name });
  },

  /** 決まった：組の効果・組の絆。果てる組で、我慢が尽きていれば、専用イベント（combatGirlCombo.comboAfterFinish） */
  duetFinish(E, units, d) {
    const combo = { kind: 'unique', def: E, entry: E, a: units[0], b: units[1] ?? units[0], c: units[2] ?? null, mul: 1, gaugeFrom: d.gauge, duet: true };
    const h = this.exp.hero, hb = this.body(h), hy = this.head(h).y;
    units.forEach((u, i) => {
      const th = this.theme(u);
      this.fx({ type: 'ring', delay: 0.1 * i, x: hb.x, y: hb.y - 6, r: 150 - 28 * i, squash: 0.6, color: th.main, width: 7, alpha: 0.9, life: 0.8 });
      this.fx({ type: 'flow', delay: 0.12 * i, from: this.head(u), to: { x: hb.x, y: hb.y - 24 }, shapes: E.shapes, colors: [th.main, th.glow, '#ffffff'], count: 14, life: 0.5, spanSec: 0.25, arc: 34, size: [5, 10], glow: true });
    });
    this.fx({ type: 'wash', color: this.theme(units[0]).main, alpha: 0.22, mode: 'edge', life: 1.0, inSec: 0.05 });
    this.fx({ type: 'hearts', x: hb.x, y: hy, count: 18, size: 1.2 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 118, text: `「${E.name}」♡`, color: this.theme(units[0]).main, size: 26, life: 1.8, wobble: 0.08 });
    this.emit('se', { id: 'uniteStrike', gain: 0.9 });
    this.emit('drainPulse', { strength: 1 });
    this.emit('log', 'girlNote', { text: `重ね看板「${E.name}」：${units.map((u) => u.name).join('と')}に、つかまった` });
    if (E.duet.density > 0) this.addDensity(E.duet.density, { noMpCut: true });
    this.comboFx(combo, 'finish');
    this.comboBondGain(E, 'finish', units);
    this.later(0.35, () => { if (alive(this, units[0])) this.speak(units[0], E.finish); });
    this.later(0.3, () => {   // 引き入れ・飛びつきの拘束（0.35 秒〜）より先に、果てるかを決める
      if (this.bound || this.solo || this.defeated || !units.every((u) => alive(this, u))) return;
      const after = () => this.comboAfterFinish(combo);
      if (!this.comboKeepsMp(combo) && this.limitFinishReady?.(d.gauge)) {
        if (this.limitFinish(after)) this.emit('log', 'girlNote', { text: `限界のとどめ：重ね看板「${E.name}」で、果てさせられた` });
      } else after();
    });
  },

  // ---------------- 叩かれた ----------------
  /** だれか 1 人が、叩かれた・倒れた・ひるんだ・去った（onEnemyDamaged・sigOnKill・breakSig・lagoonGone から）：みんなの光が消えて、1 ターンの隙。消えたら true */
  duetBreak(e) {
    const ex = this.exp, d = ex?.duet;
    if (!d || !d.owners.includes(e?.id) || !this.duetLit()) return false;
    ex.strikes = this.strikes().filter((k) => k.duet !== d.gid);
    ex.duet = null;
    for (const id of d.owners) {
      const u = this.ownerOf(id);
      if (!u) continue;
      u.stunTurns = Math.max(u.stunTurns ?? 0, 1);
      u.dressing = null;
      this.fx({ type: 'callout', x: this.body(u).x, y: this.head(u).y - 40, text: u === e ? '息が、乱れた！' : 'あれっ……？', color: '#9fe3ff', size: u === e ? 21 : 17, life: 1.5 });
    }
    this.emit('se', { id: 'senseBreak', tx: e.tx, ty: e.ty, gain: 0.8 });
    this.emit('log', 'girlNote', { text: `重ね看板「${COMBO_BY_ID2[d.id]?.name ?? ''}」が、くずれた` });
    const u = this.ownerOf(e.id) ?? d.owners.map((id) => this.ownerOf(id)).find(Boolean), lines = u && (STAGE5_DIALOGUE[u.speciesId]?.sys?.broken ?? DUET_BROKEN[u.speciesId]);
    if (lines) this.speak(u, pickLine(lines));
    return true;
  }
};
