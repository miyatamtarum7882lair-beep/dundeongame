// File: src/battle/combatShoreBloom.js
// Combat のメソッド群：水の都の「岸の子」と、花の近道（2026-12-30・12-31 作り直し。docs/new-girls-3/water-city.md 2 章。数値は B.stages.lagoon.bloom）
//   ・主人公が、その子の島の水ぎわまで来ると、花びらの道を、向こう岸まで渡す（dungeon/petalPath.js）。蜜室ではない。その子は、持ち場で手まねきするだけ
//   ・道を歩いて、水のまん中まで来ると、かならず蜜室の予告（つぼみ）を出し、次の番に、足もとを中心に咲く。くじは引かない
//       前は、岸に立つだけで水路のまん中に咲いていたので、主人公はいつも花のはしにいた（利用者：「領域を端っこの方で発動させてるのが仕様としておかしい」）
//       咲く前に道を引き返せば、咲かない。その子を叩けば止まる：道は残るので、again ターンのあいだは、そのまま渡れる
//   ・花から出て fold ターンで、花は閉じて、道だけに戻る。追わない。水を渡っては来ない（自分の島と、咲いた花の上だけ）
//   ・道は、主人公が近く（stay マス）にいるか、道の上にいるあいだ、ずっとある。向こう岸へ渡る・遠くへ行くと、wait ターンで沈む
//   ・その子を倒すと、道も、咲いていた花も、橋として残る
import { chebyshev } from '../dungeon/gridMath.js';
import { DECO, TILE } from '../dungeon/tiles.js';
import { flatRows } from '../dungeon/landRows.js';
import { surveyDomain } from '../dungeon/domainGround.js';
import { closePetalPath, openPetalPath, petalPathAt, sweepPaths } from '../dungeon/petalPath.js';
import { SHORE_WORDS, SHORE_BY } from '../data/lagoonCast.js';
import { nowSec, pickLine } from '../core/util.js';
import { seenAt } from './indirectFx.js';

const inside = (z, u) => Boolean(u) && chebyshev(z.cx, z.cy, u.tx, u.ty) <= z.r;
/** 島の番号（橋・花・水の上は 0） */
const isleAt = (map, x, y) => map.district?.isleOf?.[y * map.w + x] ?? 0;

export const shoreBloomMethods = {
  bloomCfg() { return this.B.stages?.[this.exp?.map?.stageId]?.bloom ?? null; },

  /** 階の始めに、岸の子にする（explore/floorStart.js の populateFloor から） */
  shoreSetup(e, post) {
    if (!this.bloomCfg()) return;
    e.shore = { ...post, said: {} };
    e.domainLearned = true;   // 魔性でなくても、この蜜室だけは開ける
  },

  /** ひとこと：場面ごとに、その子は 1 回だけ。見えているときだけ */
  shoreSay(e, key) {
    if (!e?.shore || e.shore.said[key] || e.hp <= 0 || !this.exp.map.isVisible(e.tx, e.ty)) return;
    e.shore.said[key] = true;
    this.speak(e, pickLine(SHORE_BY[e.speciesId]?.[key] ?? SHORE_WORDS[key]));
  },

  // ---------------- 花びらの道 ----------------
  /** その子が渡した道（沈んだものは数えない） */
  shorePathOf(e) { return this.exp.map.petalPaths?.find((P) => P.live && P.owner === e.id) ?? null; },
  /** 主人公の番の始めに 1 回（combatDomainMulti.domainPlanStart から）：近くに来た人の前に渡す・いなくなったら沈める */
  shorePaths() {
    const C = this.bloomCfg();
    if (!C) return;
    const { map, hero, units } = this.exp, turn = this.exp.turnCount ?? 0, here = isleAt(map, hero.tx, hero.ty);
    sweepPaths(map, nowSec());
    for (const P of map.petalPaths ?? []) {
      if (!P.live || P.kept) continue;
      const e = units.find((u) => u.id === P.owner && u.hp > 0), on = P.on.has(hero.ty * map.w + hero.tx);
      if (!e?.shore) { P.kept = true; continue; }   // 倒した・持ち場を離れた：橋として残る
      if (on && !P.rode) { P.rode = true; this.shoreSay(e, 'ride'); }
      if (on || (here === P.isle && chebyshev(P.cx, P.cy, hero.tx, hero.ty) <= C.stay) || this.domainOf(e)) { P.outAt = null; continue; }
      P.outAt ??= turn;
      if (turn - P.outAt >= C.wait && !this.bound && !this.solo) this.shoreSink(P, e);
    }
    const next = units.filter((e) => e.shore && e.shore.isle === here && chebyshev(e.shore.cx, e.shore.cy, hero.tx, hero.ty) <= C.near && !this.shorePathOf(e) && this.shoreReady(e, Infinity))
      .sort((a, b) => chebyshev(a.shore.cx, a.shore.cy, hero.tx, hero.ty) - chebyshev(b.shore.cx, b.shore.cy, hero.tx, hero.ty))[0];
    if (next) this.shoreLay(next);
  },
  /** 歩くと、花が咲くかもしれない道か（クリックで歩くとき。clickWalk.walkHazardAt）：橋として残った道なら、ふつうの床 */
  shorePathBold(x, y) { const P = petalPathAt(this.exp.map, x, y); return Boolean(P && !P.kept); },
  /** 道を渡す：その子の岸から、小さな花が順に開いていく */
  shoreLay(e) {
    const { map } = this.exp, S = e.shore, P = openPetalPath(map, S, { owner: e.id, species: e.speciesId, at: nowSec() });
    if (!P) return null;
    e.noticed = true;               // 気づいて、渡した（気づいていない子は、技を予告しない：enemy/intents.js）
    map.district.beckoned = true;   // 手まねきのひとことは、道を渡す子が言う
    this.shoreSay(e, 'path');
    if (seenAt(this, S.cx, S.cy)) {
      const T = this.B.tile.size, th = this.theme(e);
      P.flowers.forEach((f, j) => { const p = this.spot(f.cx, f.cy); this.fx({ type: 'ring', delay: 0.16 * j, x: p.x, y: p.y, r: T * 0.5, r1: T * 1.9, squash: 0.5, color: th.main, width: 4, alpha: 0.6, life: 0.7 }); });
      this.emit('se', { id: 'petalLay', tx: S.cx, ty: S.cy, params: { n: Math.min(6, P.flowers.length) } });   // 花が、岸から順に開く（2026-12-31。前は、花の技と同じ音）
    }
    this.emit('log', 'girlNote', { text: `${e.name}が、水の上に花びらの道を渡した` });
    this.exp.refresh?.();
    return P;
  },
  /** 道を沈める。上にいた子や物は、近くの床へ */
  shoreSink(P, e) {
    const { map, hero } = this.exp, S = e.shore, shut = closePetalPath(map, P);
    P.end = nowSec();
    if (seenAt(this, S.cx, S.cy)) this.emit('se', { id: 'petalSink', tx: S.cx, ty: S.cy });   // 前は、音が無かった（2026-12-31）
    this.domainSettle({ live: false, home: { x: S.x, y: S.y } }, shut);
    this.shoreSay(e, P.rode && isleAt(map, hero.tx, hero.ty) !== S.isle ? 'over' : P.rode ? 'back' : 'bridge');
    this.exp.refresh?.();
  },

  // ---------------- つぼみ ----------------
  /** つぼみを出す子（combatDomainMulti.domainPlanStart の、くじより先に）。主人公が、花びらの道の上の、水のまん中にいるときだけ。出すなら { id, kind, plan } */
  shorePlanStart() {
    const C = this.bloomCfg();
    if (!C) return null;
    const { map, hero, units } = this.exp, turn = this.exp.turnCount ?? 0, P = petalPathAt(map, hero.tx, hero.ty);
    const near = P && chebyshev(P.cx, P.cy, hero.tx, hero.ty) <= C.mid ? units.filter((e) => e.id === P.owner && e.shore && this.shoreReady(e, turn)) : [];
    for (const e of near) {
      // ほかの子の花が、まだ開いている：主人公はもう降りているので、いま閉じる（次のつぼみを待たせない）
      const old = this.liveDomains();
      if (old.some((z) => !z.shore || inside(z, hero) || z.owner === e.id)) return null;
      const plan = this.shoreSurvey(e);
      if (!plan) continue;
      for (const z of old) this.shoreFold(z);
      map.domainRest = Math.min(map.domainRest ?? -Infinity, turn);
      return { id: e.id, kind: 'domain', plan, shore: true, mid: C.mid };
    }
    return null;
  },
  /** 花の咲くマス：間取りの、いちばん奥の部屋まで開いた子は、ひとまわり大きく咲く（石段にかかるなら、もとの大きさ） */
  shoreSurvey(e) {
    const { map } = this.exp, { cx, cy } = e.shore;
    for (const C of this.domainSizes(e.speciesId)) {
      if (C.r > this.B.girlDomain.r && !flatRows(map, cy - C.r, cy + C.r)) continue;
      const s = surveyDomain(map, cx, cy, C.r, { x: e.tx, y: e.ty });
      if (s && s.floor >= C.minFloor) return s;
    }
    return null;
  },
  /** その子が、いま、つぼみを出せるか（turn = Infinity なら、休みを数えない：道を渡すとき）。気づいているかは見ない */
  shoreReady(e, turn = this.exp.turnCount ?? 0) {
    return e.hp > 0 && this.domainKnown(e) && (e.domainCd ?? -Infinity) <= turn && chebyshev(e.tx, e.ty, e.shore.cx, e.shore.cy) <= this.B.girlDomain.r
      && !(e.stunTurns > 0) && !(e.sealTurns > 0) && !e.npcHold && !e.bonding && !e.pendingSkill && !e.charging && !this.kitBusy(e) && !this.huntQuiet(e);
  },

  /** 岸の子が入ってはいけないマス（dungeon/explore/enemyMoves.js の leashBlocked から）：よその島・橋・咲いていない水の上 */
  shoreLeash(u, x, y) {
    if (!u?.shore) return false;
    const { map } = this.exp;
    if (isleAt(map, x, y) === u.shore.isle) return false;
    const z = this.domainOf(u);
    return !(z && !z.ending && chebyshev(z.cx, z.cy, x, y) <= z.r && isleAt(map, x, y) === 0 && map.tileAt(x, y) !== TILE.WALL);
  },

  /**
   * 持ち場で手まねきして待つ番か（頭の上の札 enemy/intents.js と、行動 shoreAct の両方が、これを見る）
   *   となりにいる・叩かれた：同じ島なら、ふつうに寄ってくる。水ぎわに来ただけでは、寄ってこない（道の口で、手まねきする）
   */
  shoreHolds(e) {
    const S = e.shore;
    if (!S || this.bound || this.solo || this.domainOf(e) || this.domainNext?.id === e.id) return false;   // つぼみを出す番：手まねきの札より、そちらを
    const { map, hero } = this.exp, at = isleAt(map, e.tx, e.ty);
    if (at !== S.isle && at !== 0) return false;
    const home = isleAt(map, hero.tx, hero.ty) === S.isle, close = chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1;
    return !(close || (home && e.hp < e.maxHp));
  },
  /** 蜜室の持ち主が、外にいる主人公を待って、まん中へもどる・見送るだけの番か（girlDomainAct → domainAwait・shoreWait と同じ条件） */
  domainWaits(e) {
    const { map, hero } = this.exp, z = map.domains ? this.domainOf(e) : null;
    if (!z || z.ending || inside(z, hero) || chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) return false;
    return chebyshev(z.cx, z.cy, e.tx, e.ty) > 1 || Boolean(z.shore && isleAt(map, hero.tx, hero.ty) !== e.shore?.isle);
  },
  /** 岸の子の番（enemyTurn.js の表から。蜜室の持ち主の番のあと）。true：この番は、これでおしまい */
  shoreAct(e) {
    const S = e.shore;
    if (!S || this.bound || this.solo || e.intent?.duet) return false;   // 重ね看板の予告を出した：持ち場へもどらず、そちらを
    const { map, hero } = this.exp;
    if (this.domainOf(e)) return false;
    const at = isleAt(map, e.tx, e.ty);
    if (at !== S.isle && at !== 0) { e.shore = null; return false; }   // 押されたり、引き寄せられたりして、よその島に出た：ふつうの子になる
    if (!this.shoreHolds(e)) return false;
    // まだ島の奥・水の向こう・橋の上：持ち場へもどって、手まねきする。迎えには出ない。溜め・構えの途中なら、やめる（前は、札が出たまま固まっていた）
    e.charging = null; e.pendingSkill = null; e.windupMark = null;
    if (e.tx !== S.x || e.ty !== S.y) { this.exp.stepTowardTile?.(e, S.x, S.y); return true; }
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    if (map.isVisible(e.tx, e.ty) && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 9 && !map.district.beckoned) {   // 階に 1 回
      map.district.beckoned = true;
      this.shoreSay(e, 'beckon');
    }
    return true;
  },

  /** 主人公が、咲いた花の上にいる（combatGirlDomain.syncGirlDomains から。主人公が動くたび） */
  shoreRide(z) {
    const { hero, map } = this.exp;
    if (z.rode || !inside(z, hero) || isleAt(map, hero.tx, hero.ty) !== 0) return;
    z.rode = true;
  },
  /** ターンの終わりに 1 回（combatGirlDomain.girlDomainTurn から）：主人公が、花の外にいるターンを数える。fold ターンで、花は閉じて、道だけに戻る。閉じたら true */
  shoreTurn(z) {
    const { hero } = this.exp, turn = this.exp.turnCount ?? 0;
    if (inside(z, hero)) { z.outAt = null; return false; }
    z.outAt ??= turn;
    if (turn - z.outAt < (this.bloomCfg()?.fold ?? 2) || this.bound || this.solo) return false;
    this.shoreFold(z);
    return true;
  },
  /** 主人公が花の外にいるあいだの、岸の子の番：こちらの岸にいれば、花の奥から手まねき（combatGirlDomain.domainAwait）。渡ったあとは、見送る */
  shoreWait(e, z, dist) {
    if (dist <= 1) return false;
    if (isleAt(this.exp.map, this.exp.hero.tx, this.exp.hero.ty) === e.shore?.isle) return this.domainAwait(e, z, dist);
    this.exp.faceHero?.(e);
    return true;
  },

  /** 花を閉じる：岸の子は、自分の岸へもどる。道は残る。引き返した人に、ひとこと（渡った人には、道が沈むとき） */
  shoreFold(z) {
    const { map, hero } = this.exp, e = this.exp.units.find((u) => u.id === z.owner && u.hp > 0), home = e?.shore?.isle, now = isleAt(map, hero.tx, hero.ty);
    z.ending = true;
    z.why = 'fold';
    this.girlDomainClose(z);
    if (e?.shore && z.rode && now === home) this.shoreSay(e, 'back');
  },

  /** 閉じたあと（girlDomainClose から）：岸の子を、自分の島へ。仲間は、主人公のいる岸へ */
  shoreSettle(z) {
    if (!z.shore) return;
    const { map, hero, units } = this.exp;
    const glide = (u, t) => {
      const x0 = u.tx, y0 = u.ty;
      u.moveTo(t.x, t.y);
      u.fromX = t.x; u.fromY = t.y;
      u.glide = { fx: x0, fy: y0, at: nowSec(), dur: 0.7, ease: 'out' };
    };
    const free = (u) => (x, y) => !units.some((o) => o !== u && o.tx === x && o.ty === y) && !(u !== hero && hero.tx === x && hero.ty === y);
    const e = units.find((u) => u.id === z.owner && u.hp > 0);
    if (e?.shore && isleAt(map, e.tx, e.ty) !== e.shore.isle) {
      const t = this.domainNearFloor(e.shore.x, e.shore.y, (x, y) => isleAt(map, x, y) === e.shore.isle && free(e)(x, y));
      if (t) glide(e, t);
    }
    const here = isleAt(map, hero.tx, hero.ty);
    for (const u of units) {
      if (u.kind !== 'ally' && u.kind !== 'buddy') continue;
      if (chebyshev(z.cx, z.cy, u.tx, u.ty) > z.r + 3 || isleAt(map, u.tx, u.ty) === here) continue;
      const t = this.domainNearFloor(hero.tx, hero.ty, free(u));
      if (t) glide(u, t);
    }
  },

  /** つぼみを叩いた（combatDomainMulti.resolveDomainIntent から） */
  shoreBudBroken(e) { if (e.shore) { e.domainCd = (this.exp.turnCount ?? 0) + (this.bloomCfg()?.again ?? 6); this.shoreSay(e, 'bud'); } },

  /** 橋になって残った花か（床の絵・地図の色） */
  petalBridgeAt(x, y) { return this.exp?.map?.decoAt(x, y) === DECO.PETALBR; }
};
