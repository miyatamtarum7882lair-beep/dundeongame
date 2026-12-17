// File: src/battle/combatSiteClimax.js
// Combat のメソッド群：泉・祭壇の中で果てた（2026-12-09。数値は balance.siteClimax）
//   捧げの泉の中（泉のマスと、そのまわり 1 マスの水盤）か、部位の祭壇の上（1 マス）で果てさせられると、
//   果てた瞬間に儀式が始まり（題・紋・まわりの子が集まって見る）、果てて出したものは、ぜんぶその場所に捧げられる。
//     泉：この階の女の子みんなのウェブが進み、みんな強くなる。ずぶ濡れ（我慢がゆるむ）。はじめてなら刻印「泉の捧げ癖」
//     祭壇：その部位の子みんなのウェブが進み、強くなる（祭壇の加護）。「◯◯に弱い」が刻まれる。祭壇の虜。はじめてなら刻印
//   運ばれた先で果てた（限界のまま運ばれた：solo.offer）ときは、そちらの儀式があるので、ここでは何もしない
import { chebyshev } from '../dungeon/gridMath.js';
import { hasCharmAttr } from '../data/charmAttrs.js';

const SC = (c) => c.B.siteClimax ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const LINES = {
  fountain: {
    open: ['あ……泉の中で、イっちゃうんだ♡', 'ここで果てたら、ぜんぶ泉のものだよ？', 'ほら、みんな見に来たよ♡ 泉の中で、出しちゃうとこ', '水の中だと、こぼれたのも、ぜんぶ溶けちゃうね♡', '泉が、あなたの出すのを待ってるよ？'],
    done: ['泉、すっごく喜んでる♡ ……あなたの全部で', 'ごちそうさま♡ みんなで、強くなっちゃった', 'また泉で果ててね？ ……今度は、もっと深く♡', 'あなたの経験値、泉の水にとけて……みんなで飲んじゃった♡', 'ほら、水面がピンク色。……あなたの色だよ']
  },
  altar: {
    open: ['祭壇の上で果てるの？ ……いちばんの捧げものね♡', 'みんな、見て♡ 祭壇の上で、イっちゃうよ', 'ここで出したら、もう戻れないよ？', 'ほら、寝かされた場所、いちばん弱いところの祭壇だよ？', '捧げものが、自分から震えてる♡'],
    done: ['祭壇が、あなたの味でいっぱい♡', 'ふふ、わたしたち、また強くなっちゃった♡', 'この部位に、また負けちゃったね♡', '捧げもの、たしかに受けとりました♡', '祭壇に、あなたの負けた跡が残っちゃった♡']
  }
};

export const siteClimaxMethods = {
  /** 主人公がいま、泉・祭壇の中にいるか（{ kind: 'fountain'|'altar', spot, at, look }。いなければ null） */
  climaxSiteHere() {
    const hero = this.exp?.hero;
    if (!hero) return null;
    const f = this.fountain?.();
    if (f && chebyshev(hero.tx, hero.ty, f.x, f.y) <= (SC(this).fountainR ?? 1)) {
      return { kind: 'fountain', spot: { x: f.x, y: f.y }, at: this.fountainPoint?.() ?? this.spot(f.x, f.y), look: { color: '#ff7ab8', label: '捧げの泉' } };
    }
    const a = (this.partAltars?.() ?? []).find((p) => p.x === hero.tx && p.y === hero.ty);
    if (a) {
      const spot = { dest: 'altar', attr: a.attr, target: { x: a.x, y: a.y }, at: { x: a.x, y: a.y }, altar: a };
      const L = this.altarLook(a.attr);
      return { kind: 'altar', spot, at: this.carryDestPoint?.('altar', spot) ?? this.spot(a.x, a.y), look: L };
    }
    return null;
  },

  /** 果てた瞬間（onClimaxEvent の climaxStart）：泉・祭壇の中なら、儀式を始める */
  siteClimaxStart() {
    this.siteClimax = null;
    if (this.defeated || this.solo?.offer) return false;
    const site = this.climaxSiteHere();
    if (!site) return false;
    const rs = this.runStats();
    this.siteClimax = { ...site, exp0: rs.expLost ?? 0 };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const L = site.look;
    const fountain = site.kind === 'fountain';
    const visit = this.save.currentRun.carryVisits?.[fountain ? 'fountain' : 'altar'] ?? 0;   // 数えない（運ばれた回数とは別）
    this.carryRiteOpen?.(fountain ? 'fountain' : 'altar', site.at, L, visit, fountain ? '― 泉の中で、果ててしまう ―　出したものは、ぜんぶ泉へ' : `― ${L.label}の上で、果ててしまう ―　出したものは、ぜんぶ祭壇へ`);
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 150, text: fountain ? '泉の中で……っ' : `${L.label}の上で……っ`, color: L.color, size: 34, life: 2.2, wobble: 0.06 });
    if (fountain) {
      this.fx({ type: 'beam', from: { x: site.at.x, y: site.at.y + 10 }, to: { x: site.at.x, y: site.at.y - 280 }, color: '#ffd6ec', width: 28, life: 1.4 });
      this.fx({ type: 'burst', x: site.at.x, y: site.at.y - 20, shapes: ['drop', 'bubble', 'heart'], colors: ['#ffffff', '#ffd6ec', '#ff7ab8'], count: 44, speed: [120, 300], size: [5, 12], life: 1.3, gravity: 420, glow: true });
      this.emit('se', { id: 'fountainPlunge', gain: 1.1 });
    } else {
      this.fx({ type: 'glyph', x: site.at.x, y: site.at.y + 34, style: 'heart', color: L.color, sub: '#ffd6ec', r: 110, life: 3.0, spin: 1.6 });
      this.emit('se', { id: 'altarLay', gain: 1 });
    }
    // まわりの子が、集まって見る
    const girls = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.dormant);
    for (const u of girls) u.lured = true;
    const near = girls.filter((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 8 && (fountain || hasCharmAttr(u.speciesId, site.spot.attr)));
    const who = near[0] ?? girls[0];
    if (who) this.later(0.6, () => { if (this.exp.units.includes(who)) this.speak(who, pick(LINES[site.kind].open)); });
    this.emit('log', 'girlNote', { text: fountain ? '捧げの泉の中で、果てさせられる……出したものは、ぜんぶ泉に捧げられる' : `${L.label}の上で、果てさせられる……出したものは、ぜんぶ祭壇に捧げられる` });
    return true;
  },

  /** 果て終わった（onClimaxEvent の climaxEnd）：出した分を、その場所に捧げる */
  siteClimaxEnd(site = undefined) {
    const s = site ?? this.siteClimax;   // 呼ぶ側が果てた時の記録を渡す（遅らせている間に次に果てても、混ざらない）
    if (!site) this.siteClimax = null;
    if (!s || this.defeated) return false;
    const C = SC(this);
    const lost = Math.max(0, (this.runStats().expLost ?? 0) - s.exp0);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const at = s.at;
    const L = s.look;
    const fountain = s.kind === 'fountain';
    const mul = C.treeMul ?? 2;
    // ウェブ：泉は、この階の女の子みんな。祭壇は、その部位の子みんな
    const seen = new Set();
    const fed = [];
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf || seen.has(u.speciesId)) continue;
      if (!fountain && !hasCharmAttr(u.speciesId, s.spot.attr)) continue;
      seen.add(u.speciesId);
      const base = fountain ? this.B.fountain?.offerPts ?? { charm: 1, cruel: 1, tease: 1 } : this.B.partAltar?.offerPts ?? { charm: 1, cruel: 1, tease: 1 };
      const pts = {};
      for (const [k, v] of Object.entries(base)) pts[k] = v * mul;
      this.treeGain?.(u, pts, u);
      fed.push(u);
    }
    if (fountain) {
      const f = this.fountain?.();
      if (f) f.offered = (f.offered ?? 0) + 1;
      for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0) u.girlBoost = (u.girlBoost ?? 1) * (C.fountainBoost ?? 1.08);
      this.handleEvents?.(this.conditions.addStatus('manaLeak', C.soakTurns ?? 3), fed[0] ?? null, null);
      this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: at, shapes: ['dot', 'drop', 'heart'], colors: ['#9fe3ff', '#ff7ab8', '#ffffff'], count: 26, size: [4, 9], life: 0.6, arc: 60, glow: true });
      this.fx({ type: 'swirl', delay: 0.4, x: at.x, y: at.y - 30, shapes: ['heart', 'bubble'], colors: ['#ff7ab8', '#ffd6ec', '#ffffff'], count: 34, r0: 40, r1: 240, turns: 1.4, life: 1.6, size: [5, 11], glow: true });
      this.fx({ type: 'callout', delay: 0.4, x: at.x, y: at.y - 120, text: `泉が、あなたの全部を飲んだ……（経験値 ${lost.toLocaleString()}・この階の子みんなが強くなった）`, color: '#ffd6ec', size: 22, life: 2.8, wobble: 0.04 });
      this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 80, text: `ずぶ濡れ……我慢がゆるむ（${C.soakTurns ?? 3} ターン）`, color: '#9fdcff', size: 17, life: 2.2 });
      this.emit('se', { id: 'fountainOffer', delay: 0.3, gain: 1.2 });
      this.carryBrand?.('fountain', at, 1.2);
    } else {
      if (lost > 0) this.altarAdd?.(s.spot, lost, { from: hb, final: true });
      const weak = C.altarWeakPct ?? 4;
      this.gainWeakness?.(s.spot.attr, weak, { delay: 0.8 });
      this.altarBless?.(s.spot, fed[0] ?? null);
      this.altarThrall?.(s.spot);
      this.fx({ type: 'beam', delay: 0.3, from: { x: at.x, y: at.y + 14 }, to: { x: at.x, y: at.y - 260 }, color: L.color, width: 24, life: 1.4 });
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 150, text: `♥ ${L.label}が、満ちていく…… ♥（「${this.attrWeakLabel?.(s.spot.attr) ?? ''}」+${weak}%）`, color: L.color, size: 26, life: 2.6, wobble: 0.05 });
      this.emit('se', { id: 'heartBurst', delay: 0.3, gain: 0.9 });
      this.carryBrand?.('altar', at, 1.4);
    }
    const who = fed.find((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 8) ?? fed[0];
    if (who) this.later(1.0, () => { if (this.exp.units.includes(who)) this.speak(who, pick(LINES[s.kind].done)); });
    this.emit('log', 'girlNote', { text: fountain
      ? `捧げの泉の中で果てた：出した経験値 ${lost.toLocaleString()} は、ぜんぶ泉へ（この階の子みんなのウェブが進み、強くなった）`
      : `${L.label}の上で果てた：出した経験値 ${lost.toLocaleString()} は、ぜんぶ祭壇へ（その部位の子みんなのウェブが進み、強くなった）` });
    this.emit('persist');
    return true;
  }
};
