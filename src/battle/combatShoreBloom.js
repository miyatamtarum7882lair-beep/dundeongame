// File: src/battle/combatShoreBloom.js
// Combat のメソッド群：水の都の「岸の子」と、花の近道（2026-12-30。docs/new-girls-3/water-city.md。数値は B.stages.lagoon.bloom）
//   蜜室のしくみ（combatGirlDomain.js・combatDomainMulti.js）を、そのまま使う。岸の子だけ、ちがう所：
//     ・覚えていなくても開ける。主人公が水ぎわ（花の咲く 9×9 マスの中）まで来ると、くじではなく、かならず予告（つぼみ）を出す：咲くかどうかを、待って試す場面を作らない
//       それまでは、持ち場で手まねきするだけで、迎えに出ない（前は、4 マスまで近づくと咲いて、入らずに離れると、すぐ閉じていた）
//     ・開く所は、水路のまん中（決まっている）。両岸にかかるので、花の床を通って、まっすぐ渡れる
//     ・咲いた花は、主人公がその岸の近く（stay マス）にいるあいだ、ずっと待っている。向こう岸へ渡る・遠くへ行くと、wait ターンで、追わずに閉じる。水を渡っては来ない（自分の島と、咲いている花の上だけ）
//     ・花が咲いているあいだに倒すと、水の上だった床は、橋として残る（domainGround.js の keepDomainGround）
//     ・主人公が、よその島や橋にいるあいだは、持ち場で手まねきするだけ
//   叩けば止まるのは、ほかの蜜室と同じ。止めると、近道も無くなる
import { chebyshev } from '../dungeon/gridMath.js';
import { DECO, TILE } from '../dungeon/tiles.js';
import { flatRows } from '../dungeon/landRows.js';
import { surveyDomain } from '../dungeon/domainGround.js';
import { SHORE_WORDS, SHORE_BY } from '../data/lagoonCast.js';
import { nowSec, pickLine } from '../core/util.js';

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

  /** つぼみを出す子（combatDomainMulti.domainPlanStart の、くじより先に）。出すなら { id, kind, plan } */
  shorePlanStart() {
    const C = this.bloomCfg();
    if (!C) return null;
    const { map, hero, units } = this.exp, turn = this.exp.turnCount ?? 0;
    const r = this.B.girlDomain.r, near = units.filter((e) => e.shore && chebyshev(e.shore.cx, e.shore.cy, hero.tx, hero.ty) <= r && isleAt(map, hero.tx, hero.ty) === e.shore.isle && this.shoreReady(e, turn))
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty));
    for (const e of near) {
      // 前の花が、まだ開いている：主人公はもう降りているので、いま閉じる（次のつぼみを待たせない）
      const old = this.liveDomains();
      if (old.some((z) => !z.shore || inside(z, hero) || z.owner === e.id)) return null;
      const plan = this.shoreSurvey(e);
      if (!plan) continue;
      for (const z of old) this.shoreFold(z);
      map.domainRest = Math.min(map.domainRest ?? -Infinity, turn);
      return { id: e.id, kind: 'domain', plan, shore: true };
    }
    return null;
  },
  /** 花の咲くマス：間取りの、いちばん奥の部屋まで開いた子は、ひとまわり大きく咲く（石段にかかるなら、もとの大きさ）。つぼみを出す近さは、変わらない */
  shoreSurvey(e) {
    const { map } = this.exp, { cx, cy } = e.shore;
    for (const C of this.domainSizes(e.speciesId)) {
      if (C.r > this.B.girlDomain.r && !flatRows(map, cy - C.r, cy + C.r)) continue;
      const s = surveyDomain(map, cx, cy, C.r, { x: e.tx, y: e.ty });
      if (s && s.floor >= C.minFloor) return s;
    }
    return null;
  },
  /** その子が、いま、つぼみを出せるか。気づいているかは見ない（水ぎわまで来れば、かならず咲く） */
  shoreReady(e, turn = this.exp.turnCount ?? 0) {
    return e.hp > 0 && this.domainKnown(e) && (e.domainCd ?? -Infinity) <= turn && chebyshev(e.tx, e.ty, e.shore.cx, e.shore.cy) <= this.B.girlDomain.r
      && !(e.stunTurns > 0) && !(e.sealTurns > 0) && !e.npcHold && !e.bonding && !e.allyRub && !e.pendingSkill && !e.charging && !this.kitBusy(e) && !this.huntQuiet(e);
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
   *   となりにいる・水ぎわまで来た（つぼみを叩いたあとなど）・遠くから叩かれた：同じ島なら、ふつうに寄ってくる
   */
  shoreHolds(e) {
    const S = e.shore;
    if (!S || this.bound || this.solo || this.domainOf(e)) return false;
    const { map, hero } = this.exp, at = isleAt(map, e.tx, e.ty);
    if (at !== S.isle && at !== 0) return false;
    const home = isleAt(map, hero.tx, hero.ty) === S.isle, close = chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1;
    return !(close || (home && (e.hp < e.maxHp || chebyshev(S.cx, S.cy, hero.tx, hero.ty) <= this.B.girlDomain.r)));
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

  /** 主人公が花の道に乗った（combatGirlDomain.syncGirlDomains から。主人公が動くたび） */
  shoreRide(z) {
    const { hero, map, units } = this.exp;
    if (z.rode || !inside(z, hero) || isleAt(map, hero.tx, hero.ty) !== 0) return;
    z.rode = true;
    this.shoreSay(units.find((u) => u.id === z.owner), 'ride');
  },
  /** ターンの終わりに 1 回（combatGirlDomain.girlDomainTurn から）：主人公が、向こう岸へ渡った・遠くへ行ったターンを数える。閉じたら true */
  shoreTurn(z) {
    const { hero, map } = this.exp, turn = this.exp.turnCount ?? 0, e = this.exp.units.find((u) => u.id === z.owner);
    const waits = isleAt(map, hero.tx, hero.ty) === e?.shore?.isle && chebyshev(z.cx, z.cy, hero.tx, hero.ty) <= (this.bloomCfg()?.stay ?? 10);   // まだ、その子の岸の近くにいる
    if (inside(z, hero) || waits) { z.outAt = null; return false; }
    z.outAt ??= turn;
    if (turn - z.outAt < (this.bloomCfg()?.wait ?? 4) || this.bound || this.solo) return false;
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

  /** 花を閉じる：岸の子は、自分の岸へもどる。渡った人・橋へ回った人・引き返した人に、ひとこと */
  shoreFold(z) {
    const { map, hero } = this.exp, e = this.exp.units.find((u) => u.id === z.owner && u.hp > 0), home = e?.shore?.isle, now = isleAt(map, hero.tx, hero.ty);
    z.ending = true;
    z.why = 'fold';
    this.girlDomainClose(z);
    if (!e?.shore) return;
    const key = z.rode ? (now === home ? 'back' : 'over') : now === home ? null : 'bridge';
    if (key) this.shoreSay(e, key);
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
