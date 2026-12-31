// File: src/battle/combatGirlDomain.js
// Combat のメソッド群：女の子の蜜室（2026-12-30。docs/girl-domains.md。表は data/girlDomains.js・数値は B.girlDomain・地形は dungeon/domainGround.js）
//   ・覚える：「魔性」になった子（スキルウェブの中央が開いた。skillTree.treeComplete）だけ。それまでは、蜜室は開けない
//   ・開く：1 ターン前に、行動予告で「どこに開くか」を見せる。叩けば止まる。9×9 マスのマップそのものが、その子の場所に変わる
//   ・強くなる：主人公とその子が中にいるあいだ、吸われる経験値が ×2（だれに吸われても。combatDomainSense.js）。その子のウェブの効果も、さらに強くなる（skillTree.setWebField）。
//       離れて使う技は、蜜室のどこへでも届く。直接は攻めない技の間隔は、半分。ほかに、子ごとの効き目（DOMAIN_TRAITS）
//   ・閉じる：その子が倒れる・主人公の技で外へ押し出される。その子は、自分からは外へ出ない（誘い出しても、消せない）
//       主人公が外へ逃げると、奥で手まねきする。外からの攻撃は、効きにくい（veil）。何ターンか待つと、たたんで追ってきて、追いつけば、すぐまた予告する
//   ・だれが開くか・ほかの子の蜜室に重ねる・奪い合う：combatDomainMulti.js
//   ・賽の目（dice）：開いたときに 1 回だけ振る。出た目が、その蜜室が消えるまでの、吸われる経験値の倍率（×2 のかわり）
//   ・育つ：中で負けた分だけ、間取りの部屋がふえて、次に開いたときから強い（z.spec・z.up。combatDomainPlan.js・domainPlan.js）
//   ・こぼれるほど、広がる（swell）：5×5 で開き、経験値がこぼれると 1 マス広がり、その子を叩くと 1 マス縮む（どちらも 1 ターンに 1 回）
//   中にいるだけでは、我慢も経験値も減らない（docs/skill-kinds.md）
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { flatRows } from '../dungeon/landRows.js';
import { DECO, TILE } from '../dungeon/tiles.js';
import { planDomain, surveyDomain, openDomainGround, closeDomainGround, keepDomainGround, resizeDomainGround, domainAt, domainKind, DOM } from '../dungeon/domainGround.js';
import { girlDomainOf, isDomainSkill } from '../data/girlDomains.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { LAGOON_IDS } from '../data/lagoonGirls.js';
import { setWebField, clearWebField, treeComplete } from './skillTree.js';
import { isCopy } from './unitQuery.js';
import { nowSec, pickLine } from '../core/util.js';
import { domainCloseFx, domainDiceFx, domainOpenFx, domainSwellFx } from './domainStageFx.js';
import { rise, ripples, seenAt, thread } from './indirectFx.js';
import { expText, mulText } from './combatDomainSense.js';

/** はじめから魔性で、蜜室を開ける子（2026-12-30。花ひらく水の都の 15 人） */
const BORN_DOMAIN = new Set(LAGOON_IDS);

const LEAVE_LINES = ['もう、帰っちゃうの？ ……じゃあ、こっちから行くね', '出口まで、お見送りしてあげる', 'お部屋の外でも、逃がさないよ？', '待ってるの、飽きちゃった♡'];
const AWAIT_LINES = ['ほら、中においで？ ……外からじゃ、触れてあげられないよ', '出ていっちゃうの？ ……まだ、途中なのに', '扉は、開けたままにしてあるから♡', 'そこで見てるだけで、いいの？'];
const cfg = (c) => c.B.girlDomain;
const alive = (c, id) => c.exp.units.find((u) => u.id === id && u.kind === 'enemy' && u.hp > 0) ?? null;
const inside = (z, u) => Boolean(u) && chebyshev(z.cx, z.cy, u.tx, u.ty) <= z.r;
/** 蜜室を重ねている、もう 1 人（combatDomainMulti.js）。抜けたあとは null */
const guestOf = (z) => (z.guest && z.guest.end == null ? z.guest : null);
/** 置き物の並べ方：子ごとに決まった 1 つ */
const layoutOf = (id) => [...id].reduce((n, c) => n + c.charCodeAt(0), 0);

export const girlDomainMethods = {
  // ---------------- いま開いている蜜室 ----------------
  liveDomains() { return this.exp?.map?.domains?.filter((z) => z.live) ?? []; },
  /** その子の蜜室（開いた子・重ねた子） */
  domainOf(e) { return e ? this.exp?.map?.domains?.find((z) => z.live && (z.owner === e.id || guestOf(z)?.id === e.id)) ?? null : null; },
  /** 効いている蜜室：その子の蜜室で、その子も主人公も中にいる */
  domainOn(e) {
    const z = this.domainOf(e);
    return z && !z.ending && inside(z, e) && inside(z, this.exp.hero) ? z : null;
  },
  /** 主人公のいる蜜室（効いているもの） */
  heroGirlDomain() {
    const hero = this.exp?.hero, z = hero ? domainAt(this.exp.map, hero.tx, hero.ty) : null;
    return z && !z.ending ? z : null;
  },
  domainHas(e, trait) { return Boolean(this.domainOn(e)?.traits.includes(trait)); },

  // ---------------- 覚える・使うか決める ----------------
  /** 魔性になった（combatTree.showTreeEvent から）：その子は、蜜室を覚える */
  domainLearn(speciesId, unit = null) {
    if (BORN_DOMAIN.has(speciesId)) return;   // はじめから開ける子は、「覚えた」と言わない
    const D = girlDomainOf(speciesId), e = unit && this.exp.units.includes(unit) ? unit : null;
    this.emit('log', 'girlNote', { text: `${e?.name ?? ENEMIES_BY_ID[speciesId]?.name ?? 'その子'}は、蜜室「${D.name}」を覚えた` });
    if (e && this.exp.map.isVisible(e.tx, e.ty)) this.fx({ type: 'callout', delay: 2.0, x: this.body(e).x, y: this.head(e).y - 66, text: `蜜室「${D.name}」を覚えた`, color: this.theme(e).main, size: 20, life: 2.4 });
  },

  /** 蜜室を覚えている子か：水の都の 15 人は、はじめから（BORN_DOMAIN）。ほかは、魔性の子（戦いの中で分かれた分身は、開けない。おひめさまは、ふつうの階では分身の姿で出るので、その子は開ける）。domainLearned：演出の確認で、この場だけ */
  domainKnown(e) {
    return Boolean(e?.kind === 'enemy' && e.hp > 0 && !isCopy(e) && !this.exp.base && (e.domainLearned || BORN_DOMAIN.has(e.speciesId) || treeComplete(this.p, e.speciesId)));
  },
  /** いま、開けるか（覚えている・閉じてから間がある・ほかに開いている蜜室が無い） */
  canOpenDomain(e) {
    return this.domainKnown(e) && !this.liveDomains().length && (e.domainCd ?? -Infinity) <= (this.exp.turnCount ?? 0);
  },
  /** 蜜室の技は、くじでは選ばない（予告は combatDomainMulti.domainPlanStart が決める。enemy/decide.js から） */
  domainSkillIds(e, ids) { return ids.filter((id) => !isDomainSkill(id)); },

  /** その子が開くときの大きさ：ふつうは 9×9。広がる子は、5×5 から */
  domainSize(speciesId) {
    const C = cfg(this), W = girlDomainOf(speciesId).traits.includes('swell') ? C.traits.swell : null;
    return W ? { r: W.from, minFloor: W.minFloor, maxR: W.to } : { r: C.r, minFloor: C.minFloor, maxR: 0 };
  },
  /** 大きいほうから試す大きさ：間取りの、いちばん奥の部屋まで開いた子は、ひとまわり大きく。入らなければ、もとの大きさ */
  domainSizes(speciesId) {
    const s = this.domainSize(speciesId), n = 2 * s.r + 1;
    return this.domainSpec(speciesId).wide ? [{ ...s, r: s.r + 1, minFloor: Math.round(s.minFloor * ((n + 2) / n) ** 2) }, s] : [s];
  },
  /** いまの場所で開くと、どうなるか（ターンごとに 1 回だけ調べる） */
  domainPlan(e) {
    const { map, hero } = this.exp, key = `${this.exp.turnCount}:${e.tx},${e.ty}:${hero.tx},${hero.ty}`;
    if (e.domainPlanMemo?.key === key && e.domainPlanMemo.map === map) return e.domainPlanMemo.plan;
    let plan = null;
    for (const C of this.domainSizes(e.speciesId)) if ((plan = planDomain(map, { x: e.tx, y: e.ty }, { x: hero.tx, y: hero.ty }, { r: C.r, minFloor: C.minFloor, deep: Math.max(1, C.r - cfg(this).inset), maxWet: cfg(this).maxWet }))) break;
    e.domainPlanMemo = { key, map, plan };
    return plan;
  },

  /** 予告した場所に開く。予告のあとで地図が変わっていれば、測り直す（まん中は動かさない） */
  domainPromised(e) {
    const p = e.domainPromise;
    e.domainPromise = null;
    if (!p || p.map !== this.exp.map || chebyshev(p.cx, p.cy, e.tx, e.ty) > p.r) return null;
    const s = surveyDomain(this.exp.map, p.cx, p.cy, p.r, { x: e.tx, y: e.ty }), sizes = this.domainSizes(e.speciesId);
    return s && s.floor >= (sizes.find((C) => C.r === p.r) ?? sizes.at(-1)).minFloor * 0.8 ? s : null;
  },

  // ---------------- 開く ----------------
  /** 蜜室を開く（combatIndirect.indirectPeak から）。開けたら、その蜜室 */
  girlDomainOpen(e) {
    if (e.intent?.kind === 'domain') e.intent = null;
    if (!this.canOpenDomain(e)) return null;
    e.domainAgain = false;
    const C = cfg(this), plan = this.domainPromised(e) ?? this.domainPlan(e);
    if (!plan) {
      e.domainCd = (this.exp.turnCount ?? 0) + C.retry;
      if (seenAt(this, e.tx, e.ty)) this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 40, text: 'ここでは、せまい……', color: '#e8d8ff', size: 16, life: 1.4 });
      return null;
    }
    const z = this.domainBirth(e, plan);
    if (z.spec.pull) this.pullHeroToward(e, z.spec.pull);   // 間取りの戸口：床が変わるのと同時に、引き寄せる
    e.ambushSprung = true;   // 待ち伏せの子も、蜜室を開いたら、もう隠れない（前は、自分の蜜室の中で固まっていた。2026-12-31）
    domainOpenFx(this, e, z);
    this.emit('log', 'girlNote', { text: `${e.name}の蜜室「${z.name}」が開いた` });
    this.domainDiceSay(e, z, 1.75);
    this.exp.refresh?.();
    this.emit('girlDomain', { on: true, unit: e, zone: z });
    this.emit('persist');
    return z;
  },

  /** 地図を変えて、蜜室を 1 つ作る。over：奪った、前の蜜室（絵は、その上に広がる）・delay：絵が広がりはじめるまでの秒 */
  domainBirth(e, plan, { over = null, delay = 0 } = {}) {
    const { map, hero } = this.exp, D = girlDomainOf(e.speciesId), th = this.theme(e), spec = this.domainSpec(e.speciesId);
    const z = openDomainGround(map, plan, {
      owner: e.id, species: e.speciesId, name: D.name, look: D.look, tone: D.tone, traits: spec.traits, up: spec.up, spec, color: th.main, glow: th.glow, accent: th.accent, sub: th.sub,
      home: over?.home ?? { x: hero.tx, y: hero.ty }, at: nowSec() + delay, born: this.exp.turnCount ?? 0, outAt: null, over, from: { x: e.tx, y: e.ty }, hero: { x: hero.tx, y: hero.ty },
      busy: this.domainBusy(), deepShare: spec.traits.includes('mire') ? this.domainNum(spec, 'mire').share : 0, layout: layoutOf(e.speciesId), maxR: this.domainSize(e.speciesId).maxR
    });
    z.shore = Boolean(e.shore);   // 水の都の、近道の花（combatShoreBloom.js）
    z.swell = D.traits.includes('swell');
    if (z.traits.includes('dice')) this.domainRoll(z);
    if (over) over.heir = z;
    this.domainPatch(e, z);
    return z;
  },
  /** 置き物を立ててはいけないマスか：だれかがいる・物が落ちている・罠など */
  domainBusy() {
    const { hero } = this.exp;
    const spots = new Set([...this.exp.units, hero, ...(this.exp.pickups ?? []), ...(this.exp.floorTraps ?? []), ...(this.exp.traps ?? []), ...(this.exp.hazards ?? []), ...(this.exp.specialTiles ?? []), ...(this.spills?.() ?? []), ...(this.exp.barriers ?? []),
      ...(this.exp.bossGateShut?.() ? [this.exp.bossGate] : [])]   // ボスを倒すと階段が現れる所には、置き物を立てない
      .map((o) => `${o.tx ?? o.x},${o.ty ?? o.y}`));
    return (x, y) => spots.has(`${x},${y}`);
  },

  // ---------------- 賽の目（開いたときに、1 回だけ） ----------------
  /** 賽を振る：出た目が、その蜜室の、吸う量の倍率になる（消えるまで変わらない）。at：床に目を描く所 */
  domainRoll(z, near = { x: z.cx, y: z.cy }) {
    const { mul, noOne, twice } = this.domainNum(z, 'dice'), low = noOne ? 1 : 0, roll = () => low + Math.floor(Math.random() * (mul.length - low));   // 間取りで育つと：1 が出ない・2 つ振って、大きいほう
    const k = twice ? Math.max(roll(), roll()) : roll();
    z.dice = { k, mul: mul[k], at: this.domainDiceSpot(z, near) };
  },
  /** 出た目を床に残すマス。まん中は、その子が立っていて隠れる。手前すぎると、手前の壁に隠れる。それで、ななめ手前の、空いているマスを選ぶ */
  domainDiceSpot(z, near) {
    const { map, units, hero } = this.exp, busy = (x, y) => [...units, hero].some((u) => u.tx === x && u.ty === y);
    for (const [i, j] of [[1, 1], [-1, 1], [0, 2], [2, 1], [-2, 1], [1, 2], [-1, 2], [0, 1]]) {
      const x = near.x + i, y = near.y + j;
      if (chebyshev(z.cx, z.cy, x, y) <= z.r && map.isWalkable(x, y) && !busy(x, y)) return { x, y };
    }
    return near;
  },
  /** 出た目を知らせる */
  domainDiceSay(e, z, delay) {
    if (!z.dice) return;
    this.emit('log', 'girlNote', { text: `賽の目は ${z.dice.k + 1}：この蜜室では、吸われる経験値 ${mulText(this.domainMul(z))}` });
    domainDiceFx(this, e, z, delay);
  },

  // ---------------- 広がる・縮む（こぼれるほど、広がる子） ----------------
  /** 経験値がこぼれた（spill/drop.js の spillFrom から）：主人公が中にいれば、ターンの終わりに広がる */
  domainFed() {
    const z = this.heroGirlDomain();
    if (!z) return;
    if (z.swell) z.fed = true;
    this.planSpilled(z);
  },
  /** その子が叩かれた（combatIntents から）：縮む（1 ターンに 1 回） */
  domainHurt(e) {
    const z = this.domainOf(e), turn = this.exp.turnCount ?? 0;
    if (z && !z.veilSaid && this.domainVeiled(e)) {   // 外から叩いた：効きにくいことを、1 つの蜜室で 1 回だけ知らせる
      z.veilSaid = true;
      this.fx({ type: 'callout', delay: 0.35, x: this.body(e).x, y: this.head(e).y - 44, text: '外からは、効きにくい', color: z.color, size: 17, life: 1.5 });
    }
    if (z && !this.domainVeiled(e) && this.domainOn(e) && z.traits.includes('guard')) this.domainShielded(e, z);
    if (!z?.swell || z.owner !== e.id || (z.hurtAt != null && turn - z.hurtAt < this.domainNum(z, 'swell').hurtEvery)) return;
    z.hurtAt = turn;
    z.hurt = true;
  },
  /** 1 マス広げる（+1）・縮める（−1）。変わったら true。縮んで、その子がはみ出すと、消える（syncGirlDomains） */
  domainResize(z, d) {
    const W = cfg(this).traits.swell, to = z.r + d, { map } = this.exp;
    if (to < W.from || to > W.to || !flatRows(map, z.cy - to, z.cy + to)) return false;   // 段々の地面では、石段の手前まで
    const shut = resizeDomainGround(map, z, to, { busy: this.domainBusy(), layout: layoutOf(z.species), deepShare: z.spec?.traits.includes('mire') ? this.domainNum(z, 'mire').share : 0 });
    if (!shut) return false;
    z.sizedAt = nowSec();
    z.sizedFrom = z.r - d;
    for (const t of this.terrain()) if (t.real && t.kind === 'domain' && (t.owner === z.owner || t.owner === z.guest?.id)) t.r = z.r;
    if (d < 0) {
      this.domainSettle(z, shut);
      if (!inside(z, alive(this, z.owner))) { z.ending = true; z.why ??= 'slip'; }
    }
    domainSwellFx(this, z, d);
    if (d > 0) this.domainFire(z, 'swell');
    this.emit('log', 'girlNote', { text: d > 0 ? `こぼれた経験値で、蜜室「${z.name}」が広がった（${2 * z.r + 1}×${2 * z.r + 1}）` : `叩かれて、蜜室「${z.name}」が縮んだ（${2 * z.r + 1}×${2 * z.r + 1}）` });
    return true;
  },
  /** その子のしくみ（kit の domainTurn・heroDomain('stage') など）が見る、床の一帯としても置く。描くのは ui/domain/ */
  domainPatch(e, z) {
    const D = girlDomainOf(e.speciesId), th = this.theme(e);
    this.terrain().push({ kind: 'domain', domain: D.kind, real: true, cloud: true, fixed: true, cx: z.cx, cy: z.cy, r: z.r, turns: Infinity, born: z.born, owner: e.id, species: e.speciesId, label: D.name, color: th.main, sub: th.glow, attr: this.attrOf(e.speciesId), mpRate: 0 });
  },
  domainUnpatch(...ids) { this.exp.terrain = this.terrain().filter((t) => !(t.real && ids.includes(t.owner))); },

  // ---------------- 閉じる ----------------
  /** いまの様子に合わせる（主人公が動いた・その子が動いた・倒れたとき。exploration.refresh から）：その子が倒れた・外へ押し出されたら閉じる・中ならウェブを開く */
  syncGirlDomains() {
    const zones = this.liveDomains();
    this.planFlush();
    if (!zones.length) { if (this.domainFieldOn) { clearWebField(this.p); this.domainFieldOn = false; } return; }
    const hurt = this.bound || this.solo ? null : zones.find((z) => z.hurt && !z.ending);
    if (hurt) { hurt.hurt = false; if (this.domainResize(hurt, -1)) { this.exp.refresh?.(); return; } }   // 叩かれて、縮む。見える所も変わるので、合わせ直す（この中から、もう一度ここへ来る）
    for (const z of zones) {
      if (z.shore) this.shoreRide(z);
      this.planEnter(z);
      const owner = alive(this, z.owner), on = Boolean(owner) && !z.ending, g = guestOf(z), mate = g ? alive(this, g.id) : null;
      if (!on) { z.ending = true; z.why ??= 'down'; }
      if (g && (!mate || g.shoved)) this.domainPart(z, mate ? 'left' : 'down');   // 重ねていた子だけが、抜けた
      const use = on && inside(z, owner) && inside(z, this.exp.hero);   // 技で外へ飛び出しているあいだは、効き目だけ切れる（ターンの終わりに、中へもどる。domainReturn）
      setWebField(this.p, z.species, use ? z.spec?.webBoost ?? cfg(this).webBoost : null);
      if (g) setWebField(this.p, g.species, use && guestOf(z) && inside(z, mate) ? g.spec?.webBoost ?? cfg(this).webBoost : null);
      this.domainFieldOn = true;
    }
    if (zones.some((z) => z.ending) && !this.bound && !this.solo && !this.sandwich && !this.climax?.isClimax?.()) for (const z of zones) if (z.ending) this.girlDomainClose(z);
  },

  /** 蜜室を閉じて、もとの地図に戻す。壁に戻るマスにいた子・落ちていた物は、近くの床へ */
  girlDomainClose(z, { quiet = false } = {}) {
    const { map } = this.exp, C = cfg(this), turn = this.exp.turnCount ?? 0, owner = alive(this, z.owner), g = guestOf(z), mate = g ? alive(this, g.id) : null;
    z.kept = Boolean(z.shore && z.why === 'down');   // 花の上で倒した：水の上だった床は、橋として残る
    const shut = z.kept ? keepDomainGround(map, z) : closeDomainGround(map, z), bloom = z.shore ? this.bloomCfg?.() : null;
    z.end = nowSec();
    if (g) g.end = z.end;
    this.domainUnpatch(z.owner, z.guest?.id);
    setWebField(this.p, z.species, null);
    if (z.guest) setWebField(this.p, z.guest.species, null);
    this.domainSettle(z, shut);
    const fold = z.why === 'fold';   // その子が自分でたたんだ：休みは無い
    const soon = (u) => (u === owner ? z.spec : z.guest?.spec)?.soon ?? 1;   // 間取りの戸口：また開けるまでが、短い
    for (const u of [owner, mate]) if (u) { u.domainCd = turn + (fold && !(bloom && u === owner) ? 0 : Math.round((bloom && u === owner ? bloom.again : C.cooldown) * soon(u))); u.domainPlanMemo = null; u.intent = null; }
    this.shoreSettle(z);
    map.domainRest = turn + (fold ? 0 : this.bloomCfg?.()?.rest ?? C.rest);   // だれの蜜室でも、消えたあとは、しばらく、だれも開かない
    this.exp.refresh?.();
    this.emit('girlDomain', { on: false, unit: owner, zone: z });
    if (quiet) return;
    this.emit('log', 'girlNote', { text: `蜜室「${z.name}」が消えた${z.why === 'left' ? `（${owner?.name ?? 'その子'}を、外へ押し出した）` : fold && !z.shore ? `（${owner?.name ?? 'その子'}が、たたんで追ってくる）` : z.why === 'slip' ? `（縮んで、${owner?.name ?? 'その子'}がはみ出した）` : ''}${z.took > 0 ? `。蜜室のぶん、余分に吸われた経験値：${expText(z.took)}` : ''}${z.kept ? '。花は、橋になって残った' : ''}` });
    domainCloseFx(this, z);
    this.domainTally(z);
  },

  /** 階をまたぐ前など：開いている蜜室を、だまって片づける */
  girlDomainDrop() { for (const z of this.liveDomains()) this.girlDomainClose(z, { quiet: true }); this.syncGirlDomains(); },

  /** 持ち主が倒れた（killEnemy から）：その子は、このあとすぐ、いなくなる */
  girlDomainOnKill(enemy) { const z = this.domainOf(enemy); if (z?.owner === enemy.id) { z.ending = true; z.why = 'down'; } },   // 重ねていた子なら、その子の分だけ（syncGirlDomains）

  /** 壁・置き物に戻ったマスに残った子と物を、近くの床へ。主人公が、もといた所とつながらない所に出たときも、戻す */
  domainSettle(z, shut) {
    const ex = this.exp, { map, hero } = ex, w = map.w;
    const shutSet = new Set(shut.map((t) => t.y * w + t.x)), key = (o) => (o.ty ?? o.y) * w + (o.tx ?? o.x);
    const walk = (x, y) => map.isWalkable(x, y);
    const from = shutSet.has(z.home.y * w + z.home.x) ? this.domainNearFloor(z.home.x, z.home.y, () => true) ?? z.home : z.home;
    const home = bfsDistances(w, map.h, walk, from.x, from.y);
    const linked = (x, y) => home[y * w + x] >= 0;
    const put = (u) => {
      const free = (x, y) => linked(x, y) && !ex.units.some((o) => o !== u && o.tx === x && o.ty === y) && !(u !== hero && hero.tx === x && hero.ty === y);
      const mine = z.live && (u.id === z.owner || u.id === guestOf(z)?.id);   // 縮んだとき：その子は、壁に押されて、中へ戻る
      const t = (mine ? this.domainNearFloor(u.tx, u.ty, (x, y) => free(x, y) && chebyshev(z.cx, z.cy, x, y) <= z.r) : null) ?? this.domainNearFloor(u.tx, u.ty, free);
      if (!t) return;
      const x0 = u.tx, y0 = u.ty;
      u.moveTo(t.x, t.y);
      u.fromX = t.x; u.fromY = t.y;
      u.glide = { fx: x0, fy: y0, at: nowSec(), dur: 0.4, ease: 'out' };
    };
    const stairs = map.stairs, exitOk = () => { const d = stairs ? bfsDistances(w, map.h, walk, hero.tx, hero.ty)[stairs.y * w + stairs.x] : -1; return d >= 0; };
    const jailed = this.save.currentRun.cellLock?.floor === this.save.currentRun.floor;   // 牢の中（combatCellar.js）：外とつながっていないのが、あたりまえ
    if (shutSet.has(key(hero)) || (!jailed && !linked(hero.tx, hero.ty) && !exitOk())) { put(hero); ex.turnLockSec = Math.max(ex.turnLockSec ?? 0, 0.45); }
    for (const u of ex.units) if (u !== hero && shutSet.has(key(u))) put(u);
    const move = (list) => { for (const o of list ?? []) if (shutSet.has(key(o))) { const t = this.domainNearFloor(o.x, o.y, linked); if (t) { o.x = t.x; o.y = t.y; } } };
    move(this.spills?.()); move(ex.pickups);
    if (this.summonFloor?.circle) move([this.summonFloor.circle]);   // 召喚の魔法陣（2026-12-31）
    for (const k of ['floorTraps', 'traps', 'hazards', 'gooSwamp', 'barriers', 'specialTiles']) if (Array.isArray(ex[k]) && ex[k].some((o) => shutSet.has(key(o)))) ex[k] = ex[k].filter((o) => !shutSet.has(key(o)));
    // 床に残った物（リボン・粉 など）と、床の光：水や壁に戻ったマスの分だけ消す
    const lost = (o) => !o.cloud && shutSet.has(key(o)) && !map.isWalkable(o.x, o.y);
    if (ex.terrain?.some(lost)) ex.terrain = ex.terrain.filter((t) => !lost(t));
    if (ex.strikes?.some((k) => k.tiles.some(lost))) ex.strikes = ex.strikes.filter((k) => { k.tiles = k.tiles.filter((t) => !lost(t)); return k.tiles.length > 0; });
  },
  domainNearFloor(x, y, ok) {
    const { map } = this.exp;
    for (let r = 0; r <= 9; r++) {
      let best = null, bd = Infinity;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !map.isWalkable(x + dx, y + dy) || !ok(x + dx, y + dy)) continue;
        const d = dx * dx + dy * dy - (map.tileAt(x + dx, y + dy) === TILE.STAIRS ? -50 : 0);
        if (d < bd) { bd = d; best = { x: x + dx, y: y + dy }; }
      }
      if (best) return best;
    }
    return null;
  },

  // ---------------- 中での、その子の番 ----------------
  /** 蜜室の持ち主・重ねた子は、自分からは外へ踏み出さない（dungeon/explore/enemyMoves.js の leashBlocked から）。前は、主人公が外へ出ると追ってきて、外へ誘い出すだけで消せた */
  domainLeash(u, x, y) {
    const z = this.domainOf(u);
    return Boolean(z) && !z.ending && chebyshev(z.cx, z.cy, x, y) > z.r;
  },
  /** 主人公の技で、押された・入れ替わった（combatHero.pushEnemy など）：自分の蜜室の外に出ていれば、消える */
  domainShoved(u) {
    const z = this.domainOf(u);
    if (!z || inside(z, u)) return;
    if (z.owner === u.id) { z.ending = true; z.why ??= 'left'; } else z.guest.shoved = true;
  },
  /** ターンの終わりに、自分の蜜室の外にいる（技で飛びついた・捕まえて離れた）：中へもどる。遠ければ、たたむ */
  domainReturn(e, z) {
    const { units, hero } = this.exp, C = cfg(this);
    const free = (x, y) => inside(z, { tx: x, ty: y }) && !units.some((o) => o !== e && o.tx === x && o.ty === y) && !(hero.tx === x && hero.ty === y);
    const t = chebyshev(z.cx, z.cy, e.tx, e.ty) <= z.r + C.back ? this.domainNearFloor(e.tx, e.ty, free) : null;
    if (!t) { if (z.owner !== e.id) z.guest.shoved = true; else if (z.shore) this.shoreFold(z); else this.domainFold(z); return; }
    const x0 = e.tx, y0 = e.ty;
    e.moveTo(t.x, t.y);
    e.fromX = t.x; e.fromY = t.y;
    e.glide = { fx: x0, fy: y0, at: nowSec(), dur: 0.45, ease: 'out' };
    this.exp.refresh?.();
  },
  /** 主人公が外へ出た：追わずに、奥へ下がって、手まねき。離れて使う技は、撃つ */
  domainAwait(e, z, dist) {
    if (dist <= 1) return false;   // 手のとどく所にいる：ふつうに攻める（外へは出ない）
    const seen = seenAt(this, e.tx, e.ty), { hero, map } = this.exp;
    if (!z.beckoned && seen) { z.beckoned = true; this.speak(e, pickLine(AWAIT_LINES)); }
    const step = chebyshev(z.cx, z.cy, e.tx, e.ty) > 1 && this.exp.stepTowardTile?.(e, z.cx, z.cy);
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    if (!step && map.isVisible(e.tx, e.ty)) this.enemyDecide(e, { dist: this.exp.enemyDist(e), sees: true });
    return true;
  },
  /** その子が、自分で蜜室をたたむ：主人公が外へ出たきり、もどらない。追いつけば、かならずまた予告する（domainPlanStart） */
  domainFold(z) {
    const e = alive(this, z.owner);
    z.ending = true;
    z.why = 'fold';
    this.girlDomainClose(z);
    if (!e) return;
    e.domainAgain = true;
    if (seenAt(this, e.tx, e.ty)) this.speak(e, pickLine(LEAVE_LINES));
  },

  /** 蜜室の持ち主の番（enemyTurn.js の表から）。true：この番は、これでおしまい */
  girlDomainAct(e) {
    const z = this.domainOf(e);
    if (!z || z.ending || this.bound || this.solo) return false;
    const { hero } = this.exp, C = cfg(this), dist = chebyshev(e.tx, e.ty, hero.tx, hero.ty), turn = this.exp.turnCount ?? 0;
    if (!inside(z, hero)) {
      if (z.shore) return this.shoreWait(e, z, dist);   // 水の都の岸の子：追わない（閉じるのは shoreTurn）
      z.outAt ??= turn;
      if (z.owner === e.id && turn - z.outAt >= C.wait) { this.domainFold(z); return false; }   // 待ちくたびれた：たたんで、追ってくる
      return this.domainAwait(e, z, dist);
    }
    z.outAt = null;
    if (dist <= 2 || e.intent?.kind === 'domainJoin' || e.intent?.kind === 'domainClash' || e.intent?.duet) return false;
    if (z.traits.includes('hop') && this.domainHop(e, z)) return true;
    if (z.traits.includes('swift')) {
      const from = { x: e.tx, y: e.ty };
      for (let i = this.domainNum(z, 'swift').steps; i > 0 && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 2; i--) this.exp.stepToward(e);
      if (from.x !== e.tx || from.y !== e.ty) {
        if (seenAt(this, e.tx, e.ty)) thread(this, this.spot(from.x, from.y), this.spot(e.tx, e.ty), z.color, 0, 0.6);
        this.domainFire(z, 'swift');
      }
    }
    return false;
  },

  /** 置き物の陰に入って、主人公のそばの置き物の陰から出てくる */
  domainHop(e, z) {
    const { map, hero } = this.exp, turn = this.exp.turnCount ?? 0, H = this.domainNum(z, 'hop');
    const back = (x, y) => (H.behind && (x - hero.tx) * hero.dir.dx + (y - hero.ty) * hero.dir.dy < 0 ? 1 : 0);   // 間取りで育つと：同じ近さなら、背中のほうから
    if ((z.hopAt ?? -Infinity) + H.every > turn) return false;
    const free = (x, y) => inside(z, { tx: x, ty: y }) && map.isWalkable(x, y) && !this.shoreLeash?.(e, x, y) && !this.exp.unitAt(x, y) && !(hero.tx === x && hero.ty === y);
    let best = null;
    for (const p of z.props) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = p.x + dx, y = p.y + dy;
      if ((!dx && !dy) || !free(x, y)) continue;
      const d = chebyshev(x, y, hero.tx, hero.ty);
      if (d >= 1 && (!best || d < best.d || (d === best.d && back(x, y) > best.b))) best = { x, y, d, p, b: back(x, y) };
    }
    if (!best || best.d >= chebyshev(e.tx, e.ty, hero.tx, hero.ty)) return false;
    z.hopAt = turn;
    const x0 = e.tx, y0 = e.ty, from = this.body(e);
    e.moveTo(best.x, best.y);
    e.fromX = best.x; e.fromY = best.y;
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.warpVisual(e, x0, y0, from, { color: z.color, dur: 0.8 });
    this.fx({ type: 'callout', delay: 0.45, x: this.spot(best.p.x, best.p.y, 60).x, y: this.spot(best.p.x, best.p.y, 110).y, text: 'こっち♡', color: z.color, size: 18, life: 1.2 });
    this.emit('se', { id: 'swapSpin', tx: e.tx, ty: e.ty, gain: 0.7 });
    this.domainFire(z, 'hop');
    this.actedThisTurn = true;
    return true;
  },

  // ---------------- 効き目 ----------------
  /** ターンの終わりに 1 回（combatDomain.domainTurn から。inside：主人公が中にいて、手が空いている） */
  girlDomainTurn(e, on) {
    const z = this.domainOf(e);
    if (!z || z.ending) return;
    if (!inside(z, e)) { if (!this.bound && !this.solo) this.domainReturn(e, z); return; }
    if (z.shore && z.owner === e.id && this.shoreTurn(z)) return;   // 水の都：花を降りて何ターンかで、閉じる
    if (z.fed && z.owner === e.id) { z.fed = false; if (this.domainResize(z, 1)) this.exp.refresh?.(); }   // こぼれた経験値で、広がる。こぼれるのは、たいてい捕まっているあいだなので、手がふさがっていても広がる
    if (!on) return;
    const { hero } = this.exp, T = (trait) => this.domainNum(z, trait), turn = this.exp.turnCount ?? 0, hb = this.body(hero);
    if (z.traits.includes('mend') && e.hp < e.maxHp) {
      const n = Math.min(e.maxHp - e.hp, Math.max(1, Math.round(e.maxHp * T('mend').hpRate)));
      e.hp += n;
      if (seenAt(this, e.tx, e.ty)) { this.fx({ type: 'damage', x: this.body(e).x, y: this.head(e).y, text: `+${n}`, style: 'heal' }); rise(this, e.tx, e.ty, z.color, { count: 6 }); }
      this.domainFire(z, 'mend');
    }
    if (z.owner !== e.id) return;   // 重ねている子：傷がふさがるのは、それぞれ。ほかは、蜜室で 1 回だけ
    if (z.traits.includes('heat')) {
      this.addDensity?.(T('heat').density);
      this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y - 10 }, colors: [z.color, '#ffd6ec'], count: 6, r: [14, 40], life: 1.1, alpha: 0.3 });
      this.domainFire(z, 'heat', { text: `濃さ +${T('heat').density}`, at: { x: hb.x + 46, y: hb.y - 20 }, size: 16 });
    }
    if (z.traits.includes('gather')) {
      const list = (this.spills?.() ?? []).filter((s) => !this.spillLocked?.(s) && chebyshev(z.cx, z.cy, s.x, s.y) <= z.r).slice(0, T('gather').max);
      for (const s of list) this.spillPick(e, s);
      if (list.length) this.domainFire(z, 'gather');
    }
    if (z.traits.includes('crowd')) {   // 人数が変わった：倍率も変わる
      const n = this.domainCrowd(z);
      if (n > (z.crowdWas ?? 0)) this.domainFire(z, 'crowd');
      z.crowdWas = n;
    }
    if (z.traits.includes('crowd') && (turn - z.born) % T('crowd').every === 0) {
      const list = this.exp.units.filter((u) => u !== e && u.id !== guestOf(z)?.id && u.kind === 'enemy' && u.hp > 0 && !u.dormant && !u.caged && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= T('crowd').r && !u.lured).slice(0, 3);
      for (const u of list) { u.lured = true; u.noticed = true; if (seenAt(this, u.tx, u.ty)) thread(this, this.upAt(e, 46), this.upAt(u, 46), z.color, 0, 0.8); }
      if (list.length) this.callOutFx?.(e, list, { word: null, reply: false });
    }
  },

  /** 主人公の攻撃の通りやすさ（combatGirls.girlDefendMod から）：外からは、効きにくい */
  domainGuard(target) {
    if (this.domainVeiled(target)) return this.domainOf(target).spec?.veil ?? cfg(this).veil;
    const z = this.domainOn(target);
    return z?.traits.includes('guard') ? this.domainNum(z, 'guard').mul : 1;
  },
  /** 蜜室の中の子を、主人公が外からねらっているか */
  domainVeiled(u) { const z = this.domainOf(u); return Boolean(z) && !z.ending && inside(z, u) && !inside(z, this.exp.hero); },
  /** 技の射程（enemy/intents.js の skillRangeOf から） */
  domainRange(e, r) {
    const z = this.domainOn(e);
    if (!z) return r;
    return r >= 2 ? Math.max(r, z.r * 2) : z.traits.includes('reach') ? r + this.domainNum(z, 'reach').add : r;
  },
  /** ほどくのに要る力（combatBind.getRequiredClicks から） */
  domainHold(binders) {
    const z = binders.map((b) => this.domainOn(b.unit)).find((d) => d?.traits.includes('hold'));
    return z ? this.domainNum(z, 'hold').mul : 1;
  },
  /** 技が深く決まる（フラッシュバック）確率の上乗せ（enemy/useSkill.js の skillCrit から）：「技を、よけられない」が育つと */
  domainCrit(e) { const z = this.domainOn(e); return z?.traits.includes('sure') ? this.domainNum(z, 'sure').crit : 0; },

  /** 離れて触れる技（reach）：床から伸びる光で、どうして届いたかを見せる */
  domainReachFx(e, skillId) {
    const z = this.domainOn(e), room = Boolean(z?.traits.includes('reach')), hero = this.exp.hero;
    if ((!room && !this.talentLv(e, 'reach')) || (this.B.skills[skillId]?.range ?? 1) > 1 || chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) return;
    const a = this.upAt(e, 0), b = this.upAt(hero, 0), color = room ? z.color : this.theme(e).main;
    this.fx({ type: 'shaft', from: a, to: b, color, width: 18, alpha: 0.85, fade: 'none', life: 0.8 });
    ripples(this, b, color, { n: 3, r: 40, step: 22, gap: 0.1, life: 0.6 });
    if (room) this.domainFire(z, 'reach'); else this.talentPop(e, 'reach');   // 素質でも、同じ見え方（2026-12-31）
  },

  /** そのマスが、濃い床か（歩くと 2 ターン） */
  deepAt(x, y) {
    const map = this.exp?.map;
    if (map?.decoAt(x, y) !== DECO.DOMDEEP) return null;
    const z = domainAt(map, x, y);
    return z && !z.ending ? z : null;
  }
};

/** テスト・見た目の道具から：印の一覧 */
export { DOM, domainKind };
