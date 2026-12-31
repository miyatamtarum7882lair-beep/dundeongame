// File: src/battle/combatDomainMulti.js
// Combat のメソッド群：蜜室を開ける子が、何人もいるとき（2026-12-30。docs/girl-domains.md。数値は B.girlDomain）
//   ・開く子は、1 ターンに 1 人だけ。いちばん強い子が、行動予告「蜜室「◯◯」」を出す（変わるマスが、床に見える）。次の番に、そのマスで開く
//   ・開いている蜜室は、階に 1 つだけ。だれの蜜室でも、消えたあとは、しばらくだれも開かない（B.girlDomain.rest）
//   ・ほかの魔性の子が、その中にいるとき（1 つの蜜室で 1 回だけ）：
//       仲よし（組になる子・姉妹）なら「蜜室を重ねる」：半分がその子の場所になり、二人とも強くなる。重ねた子が抜けると、その子の分だけ消える
//       ちがえば「蜜室の奪い合い」：強いほうの蜜室が残り、負けた子は、しばらく動けない
//   ・どの予告も、その番のうちに叩けば止まる
import { chebyshev } from '../dungeon/gridMath.js';
import { closeDomainGround, deepenDomain, domainKinds, DOM } from '../dungeon/domainGround.js';
import { DECO, TILE } from '../dungeon/tiles.js';
import { domainSkillOf, girlDomainOf } from '../data/girlDomains.js';
import { combosWith } from '../data/girlCombos.js';
import { SISTERS, WEB_LINKS } from '../data/lineages.js';
import { lapsDone, setWebField } from './skillTree.js';
import { nowSec, pickLine } from '../core/util.js';
import { domainClashFx, domainJoinFx, domainPartFx } from './domainStageFx.js';
import { mulText } from './combatDomainSense.js';

export const DOMAIN_INTENTS = new Set(['domain', 'domainJoin', 'domainClash']);
const JOIN_LINES = ['ねえ、わたしの部屋も、つなげていい？', 'ふたりぶんなら、もっと広いよ♡', 'じゃあ、半分こね。……あなたは、ふたりのもの', 'お邪魔しまーす♡ ……お部屋ごと'];
const CLASH_LINES = ['そこ、わたしの場所にするから', 'その子は、わたしのお客さんよ', 'せまい部屋。……塗りかえてあげる', 'どっちの部屋がいいか、決めてもらおっか'];
const LOST_LINES = ['うそ……わたしの部屋が……', 'っ……塗り、つぶされた……', 'ちょっと……待って、目が回る……'];

const cfg = (c) => c.B.girlDomain;
const inside = (z, u) => Boolean(u) && chebyshev(z.cx, z.cy, u.tx, u.ty) <= z.r;

/** 仲よしか：組になる子・姉妹・つながりのある子（蜜室を重ねる）。ちがえば、奪い合う */
export function domainFriends(a, b) {
  const pair = (x, y) => (x === a && y === b) || (x === b && y === a);
  return a === b || SISTERS.some(([x, y]) => pair(x, y)) || WEB_LINKS.some((l) => l.kind === 'pair' && pair(l.a, l.b)) || combosWith(a).some((c) => c.members.includes(b));
}

export const domainMultiMethods = {
  /** 蜜室の強さ：レベル・残りの HP・ウェブの周・ボス級か。開く子を選ぶときと、奪い合いで使う */
  domainStrength(e) {
    const C = cfg(this).clash;
    return Math.max(1, e.level ?? 1) * (C.hpFloor + (1 - C.hpFloor) * (e.hp / Math.max(1, e.maxHp))) * (1 + C.lapMul * Math.max(0, lapsDone(this.p, e.speciesId, this.B) - 1)) * (e.elite || e.boss ? C.eliteMul : 1);
  },

  /** この番に、蜜室の予告を出せる子か（ほかのことの最中・襲ってこない役目の子（お腹を空かせた・看病・逃げている など）なら、出さない） */
  domainFree(e) {
    const h = this.exp.hero, aware = e.noticed || e.lured || chebyshev(e.tx, e.ty, h.tx, h.ty) <= (this.B.threat?.notice?.minDist ?? 0);   // まだ気づいていない子は、技を予告しない（planIntents と同じ）
    return aware && !this.kitBusy(e) && !this.huntQuiet(e) && this.domainKnown(e) && (e.domainCd ?? -Infinity) <= (this.exp.turnCount ?? 0) && this.exp.map.isVisible(e.tx, e.ty)
      && !(e.stunTurns > 0) && !(e.sealTurns > 0) && !e.dormant && !e.seated && !e.caged && !e.bonding && !e.npcHold && !e.pendingSkill && !e.charging && !e.tactic && !e.spillFinale && !e.perch && !e.hiding && !e.schemeCall && !this.exp.scheme?.ids?.includes(e.id);
  },

  /** 主人公の番の始め（enemy/intents.planIntents から）：この番に、蜜室の予告を出す子を、1 人だけ決める */
  domainPlanStart() {
    this.domainNext = null;
    if (this.exp.hero && !this.defeated) this.shorePaths?.();   // 水の都の、花びらの道（combatShoreBloom.js）
    const { map, hero, units } = this.exp, C = cfg(this), turn = this.exp.turnCount ?? 0;
    if (this.bound || this.defeated || this.solo || !hero) return;
    const byPower = (a, b) => this.domainStrength(b) - this.domainStrength(a);
    const z = this.heroGirlDomain();
    if (!z) {
      const bloom = this.shorePlanStart?.();   // 水の都の岸の子：花びらの道を、水のまん中まで来れば、かならず（combatShoreBloom.js）
      if (bloom) { this.domainNext = bloom; return; }
      if (this.liveDomains().length || (map.domainRest ?? -Infinity) > turn) return;
      const list = units.filter((e) => !e.shore && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= C.openRange && this.domainFree(e) && this.domainPlan(e)).sort(byPower);
      const again = list.find((e) => e.domainAgain), e = again ?? list[0];   // 逃げられて、たたんだ子：追いつけば、かならず
      if (e && (again || Math.random() < C.chance)) this.domainNext = { id: e.id, kind: 'domain', plan: this.domainPlan(e) };
      return;
    }
    if (z.met || turn - z.born < C.guest.wait) return;
    const list = units.filter((e) => e.id !== z.owner && e.speciesId !== z.species && inside(z, e) && this.domainFree(e)).sort((a, b) => Number(domainFriends(b.speciesId, z.species)) - Number(domainFriends(a.speciesId, z.species)) || byPower(a, b));
    if (list.length && Math.random() < C.guest.chance) this.domainNext = { id: list[0].id, kind: domainFriends(list[0].speciesId, z.species) ? 'domainJoin' : 'domainClash', zone: z };
  },

  /** その子の、蜜室の予告（出さない番なら null） */
  domainIntent(e) {
    const N = this.domainNext;
    if (N?.id !== e.id) return null;
    const D = girlDomainOf(e.speciesId), color = this.theme(e).main;
    if (N.kind === 'domain') {
      const p = N.plan;
      return { kind: 'domain', label: `蜜室「${D.name}」`, sub: `${D.traits.includes('dice') ? '吸われる経験値は、賽の目で' : `吸われる経験値 ${mulText(cfg(this).power + (this.domainSpec(e.speciesId).power ?? 0))}`}。叩くと止まる`, color, area: { cx: p.cx, cy: p.cy, r: p.r, n: p.n, kinds: p.kinds, map: this.exp.map, mid: N.mid ?? null } };
    }
    const host = this.exp.units.find((u) => u.id === N.zone.owner)?.name ?? 'その子';
    return N.kind === 'domainJoin'
      ? { kind: 'domainJoin', label: '蜜室を重ねる', sub: `${host}と、いっしょに。叩くと止まる`, color, zone: N.zone }
      : { kind: 'domainClash', label: '蜜室の奪い合い', sub: `${host}と。負けた子は ${cfg(this).clash.stun} ターン動けない`, color, zone: N.zone };
  },

  /** 予告した子の番（enemyTurn.js の表の、いちばん上）：ほかの動きに、予告を取られないように。動いたら true */
  domainIntentAct(e) {
    const it = e.intent;
    if (!DOMAIN_INTENTS.has(it?.kind) || it.casting) return false;
    if (this.encore || this.defeated) { e.intent = null; return false; }
    if (e.stunTurns > 0) e.intentBroken = true;   // ひるんだ：続けられない
    const { hero } = this.exp;
    if (this.resolveDomainIntent(e, it, chebyshev(e.tx, e.ty, hero.tx, hero.ty)) === 'move') this.exp.stepToward?.(e);
    return !(e.stunTurns > 0);   // ひるみは、このあと数える
  },
  /** 予告どおりに動く。蜜室の予告でなければ undefined・となりへ寄るだけなら 'move' */
  resolveDomainIntent(e, intent, dist) {
    if (!DOMAIN_INTENTS.has(intent?.kind)) return undefined;
    const C = cfg(this), turn = this.exp.turnCount ?? 0;
    e.intent = null;   // 札は、動きだしたら消す（「蜜室を開く」の床の印だけは、開くまで残す）
    if (e.intentBroken) {   // その番に叩かれた：ほどける
      e.domainCd = turn + C.broken;
      this.exp.map.domainRest = Math.max(this.exp.map.domainRest ?? -Infinity, turn + C.retry);
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 34, text: '蜜室が、ほどけた！', color: '#9fe3ff', size: 22 });
      this.emit('se', { id: 'senseBreak', tx: e.tx, ty: e.ty, gain: 0.8 });
      this.emit('log', 'intentInterrupted', { name: e.name, what: '蜜室' });
      this.shoreBudBroken?.(e);
      this.actedThisTurn = true;
      return null;
    }
    if (this.bound || this.solo) return null;
    if (intent.kind === 'domain') {
      const { hero } = this.exp, A = intent.area;
      if (!this.canOpenDomain(e) || A.map !== this.exp.map || chebyshev(A.cx, A.cy, e.tx, e.ty) > A.r) return this.closeOrIdle(e, dist);
      if (chebyshev(A.cx, A.cy, hero.tx, hero.ty) > (A.mid ?? A.r)) {   // 主人公が、もう中にいない（岸の子の花は、まん中にいない）：開かない（だれも入らない蜜室は、開かない）。休みも置かない
        this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 34, text: 'あれ、来ないの？', color: this.theme(e).main, size: 18, life: 1.3 });
        return e.shore ? null : this.closeOrIdle(e, dist);
      }
      e.domainPromise = intent.area;
      e.intent = { ...intent, casting: true };
      this.useSkill(e, domainSkillOf(e.speciesId), {});
      return null;
    }
    const z = intent.zone, host = this.exp.units.find((u) => u.id === z.owner && u.hp > 0);
    if (!z.live || z.ending || z.met || !host || !inside(z, e) || !inside(z, host)) return this.closeOrIdle(e, dist);
    z.met = true;
    e.ambushSprung = true;
    this.actedThisTurn = true;
    if (intent.kind === 'domainJoin') this.domainJoin(e, z, host); else this.domainClash(e, z, host);
    return null;
  },

  // ---------------- 重ねる ----------------
  /** 仲よしの蜜室に、自分の蜜室を重ねる：その子の側の半分が、その子の場所になる。効き目は、二人ぶん */
  domainJoin(e, z, host) {
    const D = girlDomainOf(e.speciesId), th = this.theme(e), spec = this.domainSpec(e.speciesId);
    let ux = e.tx - host.tx, uy = e.ty - host.ty;
    if (!ux && !uy) ux = 1;
    const len = Math.hypot(ux, uy);
    z.guest = { id: e.id, species: e.speciesId, name: D.name, look: D.look, tone: D.tone, traits: spec.traits, spec, color: th.main, glow: th.glow, accent: th.accent, sub: th.sub, at: nowSec() + 0.35, end: null, dir: { x: ux / len, y: uy / len }, from: { x: e.tx, y: e.ty } };
    z.ownTraits = z.traits;
    z.ownUp = z.up;
    z.traits = [...new Set([...z.traits, ...spec.traits.filter((t) => t !== 'swell')])];   // 広がるのは、自分で開いたときだけ
    z.up = { ...z.up };
    for (const [t, lv] of Object.entries(spec.up)) z.up[t] = Math.max(z.up[t] ?? 0, lv);   // 効き目の強さは、よく育っているほう
    if (spec.traits.includes('mire') && !z.ownTraits.includes('mire')) this.domainSoften(z);
    const rolled = spec.traits.includes('dice') && !z.dice;
    if (rolled) this.domainRoll(z, { x: z.cx + Math.round(2 * z.guest.dir.x), y: z.cy + Math.round(2 * z.guest.dir.y) });
    this.domainPatch(e, z);
    this.speak(e, pickLine(JOIN_LINES));
    domainJoinFx(this, e, host, z);
    if (rolled) this.domainDiceSay(e, z, 1.6);
    this.emit('log', 'girlNote', { text: `${e.name}が、${host.name}の蜜室に「${D.name}」を重ねた（吸われる経験値 ×${this.domainMul(z)}）` });
    this.exp.refresh?.();
    this.emit('persist');
  },
  /** 重ねた子の側の床を、濃い床にする（足を取られる子が、重ねたとき） */
  domainSoften(z) {
    const { map } = this.exp, d = z.guest.dir, cells = [];
    for (let y = z.cy - z.r; y <= z.cy + z.r; y++) for (let x = z.cx - z.r; x <= z.cx + z.r; x++) if (map.inBounds(x, y) && map.deco[y * map.w + x] === DECO.DOMAIN && (x - z.cx) * d.x + (y - z.cy) * d.y > 0.1) cells.push({ x, y });
    z.guest.deep = cells.length ? deepenDomain(map, z, cells, this.domainNum(z, 'mire').share) : [];
    z.rev += 1;
  },
  /** 重ねていた子が、抜けた：その子の分だけ消えて、もとの蜜室に戻る */
  domainPart(z, why) {
    const g = z.guest, u = this.exp.units.find((x) => x.id === g.id);
    g.end = nowSec();
    z.traits = z.ownTraits ?? z.traits;
    z.up = z.ownUp ?? z.up;
    if (!z.traits.includes('dice')) z.dice = null;
    if (g.deep?.length) { const { deco } = this.exp.map; for (const i of g.deep) if (deco[i] === DECO.DOMDEEP) deco[i] = DECO.DOMAIN; z.rev += 1; }
    setWebField(this.p, g.species, null);
    this.domainUnpatch(g.id);
    if (u) u.domainCd = (this.exp.turnCount ?? 0) + Math.round(cfg(this).cooldown * (g.spec?.soon ?? 1));
    domainPartFx(this, z, g);
    this.emit('log', 'girlNote', { text: `重なっていた蜜室「${g.name}」が消えた${why === 'left' ? `（${u?.name ?? 'その子'}を、外へ押し出した）` : ''}` });
  },

  // ---------------- 奪い合い ----------------
  /** 蜜室の奪い合い：強いほうが残る。負けた子は動けない（主人公が、息をつける） */
  domainClash(e, z, host) {
    const C = cfg(this).clash, luck = () => 1 + C.luck * (Math.random() * 2 - 1);
    const a = this.domainStrength(host) * C.homeMul * luck(), b = this.domainStrength(e) * luck();
    const took = b > a ? this.domainTake(e, z, C.sec) : null, win = took ? e : host, lose = took ? host : e, turn = this.exp.turnCount ?? 0;
    lose.stunTurns = Math.max(lose.stunTurns ?? 0, C.stun);
    lose.domainCd = turn + cfg(this).cooldown;
    lose.intent = null;
    lose.pendingSkill = null;
    this.speak(e, pickLine(CLASH_LINES));
    this.later(C.sec + 0.5, () => { if (this.exp.units.includes(lose)) this.speak(lose, pickLine(LOST_LINES)); });
    domainClashFx(this, { from: e, host, win, lose, zone: took ?? z, sec: C.sec, share: b / (a + b), took: Boolean(took) });
    this.emit('log', 'girlNote', { text: `${host.name}と${e.name}が、蜜室を奪い合った。${win.name}の「${girlDomainOf(win.speciesId).name}」が残り、${lose.name}は動けない` });
    this.exp.refresh?.();
    if (took) this.emit('girlDomain', { on: true, unit: e, zone: took });
    this.emit('persist');
  },
  /** 同じ場所を、自分の蜜室に塗りかえる：いったん、もとの地図に戻してから、開きなおす（まん中も、変えるマスも、同じ） */
  domainTake(e, z, delay = 0) {
    const { map } = this.exp, was = new Map(z.undo.map((u) => [u.i, u.tile]));
    this.domainUnpatch(z.owner);
    setWebField(this.p, z.species, null);
    closeDomainGround(map, z);
    z.end = nowSec();
    const P = domainKinds(z), kinds = P.kinds.map((k, n) => {
      const i = (z.cy - z.r + Math.floor(n / P.n)) * map.w + z.cx - z.r + (n % P.n);
      if ((k === DOM.FLOOR || k === DOM.OPENED || k === DOM.PROP) && map.tiles[i] === TILE.STAIRS) return DOM.NONE;   // あとから現れた階段（ボスの出口）は、そのまま
      return k === DOM.PROP ? (was.get(i) === TILE.WALL ? DOM.OPENED : DOM.FLOOR) : k;
    });
    const n = this.domainBirth(e, { ...P, kinds }, { over: z, delay });
    n.met = true;
    this.domainDiceSay(e, n, delay + 1.75);
    this.domainSettle(n, z.undo.map((u) => ({ x: u.i % map.w, y: Math.floor(u.i / map.w) })).filter((t) => !map.isWalkable(t.x, t.y)));
    return n;
  }
};
