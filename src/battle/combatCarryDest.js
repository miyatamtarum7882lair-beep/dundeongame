// File: src/battle/combatCarryDest.js
// Combat のメソッド群：運ばれる先（2026-12-01。数値は balance.carryDest）
//   運べる子（抱えて運ぶ子・泉の運び手）は、その階にある「運ぶ先」へ主人公を運ぶ。子ごとに好きな行き先がある（prefer）
//     fountain：捧げの泉（combatFountain.js。泉の中で絞られる）
//     cauldron：魔女の研究室の大釜（夢見の屋敷）。湯気で体を変えられ、経験値を大釜に溶かされる。
//               大釜に溜まった経験値が summonDrops つぶんを超えると、研究室の真ん中の魔法陣から、強い子が召喚される
//   2026-12-02：運ぶ演出を大きく（抱え上げ・行き先の印と道すじ・運ばれながらしたたる雫・着いた瞬間）。
//     限界のあいだに運ばれると、着いた先の場面のあと、そのまま果てさせられる（果てた経験値は、泉・大釜に捧げられる）
//   2026-12-03：altar：部位の祭壇（combatPartAltar.js）。その部位の子は、自分の部位の祭壇へ運ぶ（運び手でなくても）
//   2026-12-04：「あそこには行きたくない」場所に。着いた先は儀式（鐘・紋・題）。はじめて運ばれた先では、永続の刻印（泉の捧げ癖・大釜の味を覚えた体・祭壇の寝床癖）が刻まれ、そこへ運ばれやすく、着いた先がもっとひどくなる。
//     同じ冒険で 2 回目からは、捧げる量が増えていく（carryDest.again）
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { DECO } from '../dungeon/generate.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { hasCharmAttr } from '../data/charmAttrs.js';
import { WEAKNESSES } from '../data/weaknesses.js';
import { weakPct } from './weakness.js';
import { DRAIN_SCENE } from '../data/drainScenes.js';
import { pick } from '../core/util.js';

const D = (c) => c.B.carryDest ?? {};
const DIRS8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
/** 運ばれた先の刻印（data/weaknesses.js） */
const MARK = { fountain: 'fountainMark', cauldron: 'cauldronMark', altar: 'altarMark' };
const LOOK = {
  fountain: { color: '#ff7ab8', label: '捧げの泉', lines: ['泉まで、連れてってあげる♡', 'あそこで、ぜーんぶ絞ってあげる♡ ……暴れないで？', '泉に、ご奉仕しよっか♡', '泉が、あなたを待ってるよ♡ ……行こ？', 'はい、だっこ♡ ……みんなのところまで、運んであげる', 'もう離さないよ。……泉まで、まっすぐね'] },
  cauldron: { label: '魔女の大釜', color: '#9b6bff', ready: '「お薬の時間よ♡」抱え上げる構え', sub: '次の番、魔女の大釜まで運ばれ、湯気で体を変えられる（くじを続けて引かされ、小さくされて、こぼれる）',
    lines: ['大釜の湯気、たっぷり浴びましょうね♡', 'お薬の時間よ……いい子にしてて', 'どんな体になるか、楽しみ♡', 'いい材料、見つけたわ♡ ……大釜まで運んであげる', '大人しくしてたら、やさしく煮てあげるわね', '今日のお薬の材料は……あなた♡'] }
};

export const carryDestMethods = {
  /** その階の運ぶ先の候補：{ dest, target: {x,y}, at: {x,y}（置き物の場所） } */
  carryDestSpots(dest) {
    const ex = this.exp;
    const map = ex.map;
    if (dest === 'fountain') {
      const f = this.fountain?.();
      return f ? [{ dest, target: this.fountainSide?.() ?? { x: f.x, y: f.y }, at: f }] : [];
    }
    if (dest === 'altar') return this.altarSpots?.() ?? [];
    const want = dest === 'cauldron' ? DECO.CAULDRON : null;
    if (want == null || !ex.mansion) return [];
    const out = [];
    for (let k = 0; k < map.deco.length; k++) {
      if (map.deco[k] !== want) continue;
      const x = k % map.w;
      const y = (k - x) / map.w;
      const t = DIRS8.map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find((p) => ex.walk(p.x, p.y) && !ex.unitAt(p.x, p.y));
      if (t) out.push({ dest, target: t, at: { x, y } });
    }
    return out;
  },

  /**
   * 主人公から target までの、歩いた道のり（運ぶときと同じ数え方）。届かなければ Infinity
   *   2026-12-01：選ぶときは直線距離、運ぶときは道なりだったので、壁を回りこむと歩数が足りず、途中で降ろされて何も起きなかった
   */
  carryWalkDist(target) {
    const ex = this.exp;
    const hero = ex.hero;
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), target.x, target.y);
    const d = dist[hero.ty * ex.map.w + hero.tx];
    return d >= 0 ? d : Infinity;
  },

  /** その子が運ぶ先（好きな行き先があれば、それ。無ければ、その階にある先からくじ）。運べる歩数（steps）で着ける先だけ */
  carryDestFor(e) {
    const C = D(this);
    const hero = this.exp.hero;
    const carrier = this.fountainCarrier?.(e);
    // 祭壇は、自分の部位の祭壇なら、だれでも。運び手は、どの祭壇へも（2026-12-03）
    const all = [...(carrier ? ['fountain', 'cauldron'] : []), 'altar'].flatMap((d) => this.carryDestSpots(d))
      .filter((s) => s.dest !== 'altar' || carrier || hasCharmAttr(e.speciesId, s.attr));
    const near = all.filter((s) => { const d = chebyshev(s.target.x, s.target.y, hero.tx, hero.ty); return d >= 1 && d <= (C.seek ?? Infinity) && this.carryWalkDist(s.target) <= (C.steps ?? Infinity) + 1; });   // 2026-12-01：距離の上限は無し（道のつながった先なら、どこへでも）
    if (!near.length) return null;
    const pref = C.prefer?.[e.speciesId];
    const mine = near.filter((s) => s.dest === pref);
    const own = near.filter((s) => s.dest === 'altar' && hasCharmAttr(e.speciesId, s.attr));   // 自分の部位の祭壇
    const list = mine.length ? mine : own.length && Math.random() < (this.B.partAltar?.ownPrefer ?? 0.7) ? own : near;
    return list.sort((a, b) => chebyshev(a.target.x, a.target.y, hero.tx, hero.ty) - chebyshev(b.target.x, b.target.y, hero.tx, hero.ty))[0];
  },

  /** 予告（tacticIntent から。泉の予告もここから） */
  carryDestIntent(e, dist) {
    if (dist > 1 || !(this.fountainCarrier?.(e) || this.altarCarrier?.(e)) || this.fountain?.()?.squeezing) return null;
    // 2026-12-03：だれかの出し物（ショー・お店などの gev）の最中は、運ばない（出し物の途中で、主人公が連れ去られていた）
    if (this.exp.units.some((u) => u.gev && u.gev.phase !== 'done')) return null;
    const spot = this.carryDestFor(e);
    if (!spot) return null;
    if (spot.dest === 'fountain') return this.fountainCarryIntent?.(e, dist) ?? null;
    if (Math.random() >= this.carryDestChance(spot)) return null;
    const L = this.destLook(spot);
    e.tactic = { kind: 'carry', dest: spot.dest, attr: spot.attr, target: spot.target, at: (this.exp.turnCount ?? 0) + 1 };
    this.carryMarkDest(spot.dest, this.carryDestPoint(spot.dest, spot), { life: 2.4, look: L });   // 行き先の印（2026-12-02）
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 50, text: L.ready, color: L.color, size: 18, life: 1.8, rise: 6 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
    return { kind: 'carry', sub: L.sub };
  },

  /** 運ぶ予告の確率（2026-12-04：祭壇の近くでは運ばれやすい。刻印があると、その先へ運ばれやすい） */
  carryDestChance(spot) {
    let p = D(this).chance ?? 0.3;
    if (spot.dest === 'altar') {
      const A = this.B.partAltar ?? {};
      const NC = A.nearCarry ?? {};
      const hero = this.exp.hero;
      const at = spot.at ?? spot.target;
      const d = chebyshev(at.x, at.y, hero.tx, hero.ty);
      const near = NC.range ? Math.max(0, 1 - (d - 1) / NC.range) : 0;
      const base = A.carryChance ?? 0.3;
      p = Math.max(base, base + ((NC.chance ?? base) - base) * near);
    }
    return Math.min(0.95, p * this.carryChanceMul(spot.dest));
  },

  // ---------------- 運ばれた先の儀式：共通（2026-12-04） ----------------
  /** その先の刻印があるか */
  carryMarked(dest) {
    const id = MARK[dest];
    return Boolean(id && weakPct(this.p, id) > 0);
  },

  /** 刻印で、その先へ運ばれやすくなる倍率 */
  carryChanceMul(dest) {
    return this.carryMarked(dest) ? D(this).markCarry ?? 1.5 : 1;
  },

  /** この冒険で、その先へ運ばれた回数を数える（前の回数を返す） */
  carryVisit(dest) {
    const run = this.save.currentRun;
    const v = (run.carryVisits ??= {});
    const n = v[dest] ?? 0;
    v[dest] = n + 1;
    return n;
  },

  /** 2 回目からの、捧げる量の倍率 */
  carryAgainMul(n) {
    return Math.min(D(this).againMax ?? 3, 1 + (D(this).again ?? 0.35) * Math.max(0, n));
  },

  /**
   * 儀式のはじまり：低い鐘・足もとの大きな紋・左右の光の柱・題。2 回目からは「前より深く」、刻印があれば、うずく
   *   at：その先の画面の点（泉の水面・大釜の口・祭壇の上）
   */
  carryRiteOpen(dest, at, look, n, title) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = look?.color ?? '#ff9fd0';
    this.emit('se', { id: 'riteToll', gain: 1 });
    if (at) {
      this.fx({ type: 'glyph', x: at.x, y: at.y + 40, style: 'heart', color: col, sub: '#ffd36b', r: 150, life: 3.4, spin: 1.4 });
      for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: 0.12 * k, x: at.x, y: at.y + 24, r: 70 + 46 * k, squash: 0.45, color: k % 2 ? '#ffd36b' : col, width: 6 - k, alpha: 0.9, life: 1.3 });
      for (const dx of [-110, 110]) {
        this.fx({ type: 'beam', delay: 0.25, from: { x: at.x + dx, y: at.y + 34 }, to: { x: at.x + dx, y: at.y - 260 }, color: col, width: 14, life: 1.8 });
        this.fx({ type: 'beam', delay: 0.3, from: { x: at.x + dx, y: at.y + 34 }, to: { x: at.x + dx, y: at.y - 260 }, color: '#ffffff', width: 4, life: 1.6 });
      }
      this.fx({ type: 'burst', delay: 0.3, x: at.x, y: at.y - 200, shapes: ['heart', 'heartLine'], colors: [col, '#ffd6ec', '#ffffff'], count: 30, speed: [20, 70], size: [4, 9], life: 2.2, gravity: 70, glow: true });   // ハートの雨
    }
    this.fx({ type: 'wash', color: col, alpha: 0.28, mode: 'edge', life: 2.6, inSec: 0.3 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 196, text: title, color: '#ffd36b', size: 24, life: 2.8, wobble: 0.03 });
    // 2026-12-04：文字が重ならないよう、何回目か・刻印は 1 行にまとめる
    const sub = [n > 0 ? `${n + 1} 回目……前より深く（×${this.carryAgainMul(n).toFixed(2)}）` : '', this.carryMarked(dest) ? `刻印「${WEAKNESSES[MARK[dest]].label}」がうずく` : ''].filter(Boolean).join('・');
    if (sub) this.fx({ type: 'callout', delay: 0.8, x: hb.x, y: hy - 228, text: sub, color: '#ff2d86', size: 17, life: 2.6 });
  },

  /** 刻印：はじめて運ばれた先で、永続の刻印が刻まれる（もう刻まれていれば、何もしない） */
  carryBrand(dest, at = null, delay = 0.8) {
    const id = MARK[dest];
    if (!id || this.carryMarked(dest)) return false;
    this.later(delay, () => {
      if (this.defeated) return;
      const W = WEAKNESSES[id];
      this.emit('se', { id: 'riteBrand', gain: 1 });
      if (at) {
        this.fx({ type: 'glyph', x: at.x, y: at.y + 30, style: 'heart', color: W.color, sub: '#ffd36b', r: 120, life: 1.8, spin: 4 });
        this.fx({ type: 'beam', from: { x: at.x, y: at.y + 20 }, to: { x: at.x, y: at.y - 300 }, color: '#ffd36b', width: 22, life: 1.2 });
      }
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'flow', from: at ?? hb, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart', 'star'], colors: [W.color, '#ffd36b', '#ffffff'], count: 24, size: [4, 9], life: 0.7, arc: 70, glow: true });
      this.gainWeakness?.(id, W.fixedPct, { delay: 0.5 });
      this.emit('log', 'girlNote', { text: `刻印「${W.label}」が刻まれた：${W.desc}` });
    });
    return true;
  },

  /** 行き先の見た目（泉・大釜・部位の祭壇） */
  destLook(spot) {
    if (spot?.dest !== 'altar') return LOOK[spot?.dest] ?? {};
    const L = this.altarLook(spot.attr);
    return { ...L, sub: `次の番、${L.label}まで運ばれ、寝かされて、その部位で責められる（経験値を捧げられ、「${this.attrWeakLabel(spot.attr)}」が刻まれる）` };
  },

  /** 実行（tacticAct から）：その先まで運ぶ。着いたら、その先のしくみ */
  carryDestAct(e, tac) {
    if (tac.dest === 'fountain') return this.fountainCarry(e);
    if (tac.dest === 'altar') {   // 部位の祭壇（2026-12-03。combatPartAltar.js）
      const sp = this.carryDestSpots('altar').filter((s) => s.attr === tac.attr).sort((a, b) => chebyshev(a.target.x, a.target.y, tac.target.x, tac.target.y) - chebyshev(b.target.x, b.target.y, tac.target.x, tac.target.y))[0];
      if (!sp) return this.carryHero?.(e);
      const AL = this.destLook(sp);
      this.speak(e, pick(AL.lines));
      const lim = Boolean(this.limitOn?.());
      return this.carryHeroTo(e, sp.target, { label: `${AL.label}へ`, color: AL.color, dest: 'altar', look: AL, destAt: this.carryDestPoint('altar', sp), limit: lim, arrive: () => this.altarRite(e, sp, { limit: lim }) });
    }
    const spot = this.carryDestSpots(tac.dest).sort((a, b) => chebyshev(a.target.x, a.target.y, tac.target.x, tac.target.y) - chebyshev(b.target.x, b.target.y, tac.target.x, tac.target.y))[0];
    if (!spot) return this.carryHero?.(e);
    const L = LOOK[tac.dest];
    this.speak(e, pick(L.lines));
    const limit = Boolean(this.limitOn?.());
    return this.carryHeroTo(e, spot.target, { label: '魔女の大釜へ', color: L.color, dest: 'cauldron', destAt: this.carryDestPoint('cauldron', spot), limit, arrive: () => this.cauldronBrew(e, spot, { limit }) });
  },

  /** 主人公を抱えて、target まで運ぶ（1 マスずつ。女の子がそばについて歩く）。着いたら arrive */
  carryHeroTo(e, target, { label = '', color = '#ff9fd0', arrive = null, dest = null, destAt = null, limit = false, look = null, scene = dest } = {}) {
    const C = D(this);
    const ex = this.exp;
    const hero = ex.hero;
    const free = (x, y) => ex.walk(x, y) && (!ex.unitAt(x, y) || ex.unitAt(x, y) === hero);
    // 2026-12-11：段差は、段・梯子を通って運ぶ（前は、高い台へまっすぐ上がって、運んだ子だけ下に残っていた）。段差に沿った道が無いときだけ、前の運び方
    const climbDist = ex.map.height && ex.climbDistances ? ex.climbDistances((x, y) => ex.walk(x, y), target.x, target.y) : null;
    const climb = Boolean(climbDist && climbDist[hero.ty * ex.map.w + hero.tx] > 0);
    const dist = climb ? climbDist : bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), target.x, target.y);
    const at = (x, y) => (x < 0 || y < 0 || x >= ex.map.w || y >= ex.map.h ? -1 : dist[y * ex.map.w + x]);
    const path = [];
    let cx = hero.tx;
    let cy = hero.ty;
    for (let i = 0; i < (C.steps ?? Infinity) && at(cx, cy) > 0; i++) {
      let best = null;
      for (const [dx, dy] of DIRS8) {
        const nx = cx + dx;
        const ny = cy + dy;
        const d = at(nx, ny);
        if (d < 0 || !free(nx, ny) || (nx === e.tx && ny === e.ty) || d >= at(cx, cy)) continue;
        if (climb && !climbOk(ex.map, cx, cy, nx, ny)) continue;
        if (!best || d < best.d) best = { x: nx, y: ny, d };
      }
      if (!best) break;
      path.push(best);
      cx = best.x;
      cy = best.y;
    }
    const step = Math.min(C.stepSec ?? 0.28, (C.maxSec ?? 4) / Math.max(1, path.length));
    const hb = this.body(hero);
    const T = this.B.tile.size;
    // 2026-12-02：抱え上げ（足もとのハートの紋様・ふわっと浮くハート・主人公がびくっと）
    this.emit('anim', { unit: hero, tag: 'hit' });
    if (ex.units.includes(e)) this.emit('anim', { unit: e, tag: 'attack' });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 34, style: 'heart', color, sub: '#ffd6ec', r: 64, life: 1.0, spin: 2.5 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'heartLine'], colors: [color, '#ffffff', '#ffd6ec'], count: 20, speed: [40, 120], size: [4, 9], life: 0.9, gravity: -120, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: '抱え上げられた――', color, size: 28, life: 1.3, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: this.head(hero).y - 116, text: `${label}運ばれていく${limit ? '（限界……着いた先で、果てさせられる）' : ''}`, color: limit ? '#ff2d86' : '#ffd6ec', size: 18, life: 1.2 + step * path.length });
    this.emit('se', { id: 'carryLift', gain: 0.9 });
    this.heroCarry?.(step * path.length + 0.6);   // 2026-12-13：運ばれているあいだは、選択肢を出さない
    // 行き先の印と、そこまでの道すじ（足もとに、ハートの点が順に灯る）
    if (dest && destAt) this.carryMarkDest(dest, destAt, { life: 0.6 + step * path.length + 1.2, big: true, look });
    path.forEach((p, i) => {
      if (i % 2 && i !== path.length - 1) return;
      this.fx({ type: 'ring', delay: 0.15 + 0.025 * i, ...this.spot(p.x, p.y), r: 10, squash: 0.45, color, width: 3, alpha: 0.85, life: 0.4 + step * i });
    });
    const done = () => {
      if (this.defeated || this.bound) return;
      // 2026-12-01：途中で、ついて歩けなかった（主人公のいたマスがふさがっていた）なら、主人公のとなりへ寄せる
      //   2026-12-11：主人公が高い所（祭壇の台など）へ上がったのに、運んだ子が下に残っていたら、主人公と同じ高さのとなりへ上がってくる
      if (ex.units.includes(e) && (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1 || !reachOk(ex.map, e.tx, e.ty, hero.tx, hero.ty))) {
        const cand = DIRS8.map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy })).filter((q) => ex.walk(q.x, q.y) && !ex.unitAt(q.x, q.y));
        const near = cand.filter((q) => reachOk(ex.map, q.x, q.y, hero.tx, hero.ty));
        const c = (near.length ? near : cand).sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
        if (c) this.walkUnitTo(e, c.x, c.y, { stepSec: 0.12, maxSec: 0.6 });   // 追いついてくる（2026-12-08：前は、パッと隣へ）
      }
      if (ex.units.includes(e)) e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
      ex.refresh?.();
      this.pruneStaleIntents?.();   // 運んだ子の、こすり合わせの予告（相方は、もう遠く）を消す（2026-12-08）
      const ok = chebyshev(hero.tx, hero.ty, target.x, target.y) <= 1;
      // 着いた（2026-12-02）：行き先の大きな輪・どさっ（文字は、着いた先の場面が出すので、ここでは出さない）
      if (ok && destAt) {
        this.fx({ type: 'ring', x: destAt.x, y: destAt.y + 8, r: 90, squash: 0.5, color, width: 5, alpha: 0.9, life: 0.7 });
        this.fx({ type: 'burst', x: destAt.x, y: destAt.y - 20, shapes: ['heart', 'bubble'], colors: [color, '#ffffff'], count: 18, speed: [60, 160], size: [4, 9], life: 0.8, gravity: 120, glow: true });
      }
      // 着いた（2026-12-05）：運んだ子の一枚絵と台詞。言い終わるまで待ってから、責めが始まる（data/drainScenes.js）
      const cs = ok && ex.units.includes(e) ? this.carrySceneFor?.(scene) : null;
      if (cs && this.drainScene(e, cs, { key: `carry:${scene}` })) {
        const wait = DRAIN_SCENE.carryWait;
        ex.holdBusy(wait + 0.2);
        this.heroCarry?.(wait + 0.6);   // 着いた先の場面の台詞のあいだも
        this.later(wait, () => { if (!this.defeated && !this.bound) arrive?.(); });
      } else if (ok) arrive?.();
    };
    if (!path.length) { done(); return 0; }
    ex.holdBusy(step * path.length + 0.2);
    path.forEach((p, i) => {
      this.later(step * i, () => {
        if (this.defeated || this.bound) return;
        const fx0 = hero.tx;
        const fy0 = hero.ty;
        const to1 = this.makeWay(p.x, p.y) ? p : { x: fx0, y: fy0 };   // 運ばれているあいだに、だれかが入ってきた：よけてもらう（よけられなければ、この 1 歩は待つ）
        hero.fromX = to1.x;   // 見た目は glide で（終わったら、いまのマスに留まる）
        hero.fromY = to1.y;
        hero.moveTo(to1.x, to1.y);
        hero.glide = { fx: fx0, fy: fy0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: step };
        if (ex.walk(fx0, fy0) && !ex.unitAt(fx0, fy0)) {
          const ex0 = e.tx;
          const ey0 = e.ty;
          e.fromX = fx0;
          e.fromY = fy0;
          e.moveTo(fx0, fy0);
          e.glide = { fx: ex0, fy: ey0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: step };
        }
        e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        this.emit('se', { id: 'heelStep', tx: e.tx, ty: e.ty, gain: 0.8 });
        // 運ばれながら：揺れるたびにハートがこぼれ、雫が行き先へしたたっていく（捧げられる前ぶれ）
        const ph = this.spot(p.x, p.y);
        this.fx({ type: 'burst', x: ph.x, y: ph.y - 34, shapes: ['heart'], colors: [color, '#ffffff'], count: 3, speed: [20, 60], size: [3, 6], life: 0.6, gravity: -60 });
        if (destAt && i % 2 === 0) this.fx({ type: 'flow', from: { x: ph.x, y: ph.y - 20 }, to: destAt, shapes: ['dot', 'drop'], colors: ['#9fe3ff', color, '#ffffff'], count: 3, size: [3, 5], life: 0.5, arc: 40, glow: true });
        if (i > 0 && i % 4 === 0 && ex.units.includes(e)) this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: pick(['えっほ♡', 'よいしょ♡', 'もうすぐよ♡', 'あばれないの♡']), color, size: 13, life: 0.7, rise: 8 });
        if (i === path.length - 1) this.later(0.15, done);
      });
    });
    return path.length;
  },

  // ---------------- 魔女の大釜 ----------------
  /**
   * 大釜に浸けられる（2026-12-01 に作り直し。前は床の魔法陣のくじを流用していた）
   *   ①ぽちゃん：大釜に浸けられ、泡が立ちのぼりつづける
   *   ②材料：魔女がかき混ぜながら、材料をひとつずつ入れる（rolls 回。同じ材料は続けない）。材料の色の湯気が主人公にかかり、体が変わる
   *   ③できあがり：湯気がはじけ、とろけて、こぼれる。場面のあいだ、主人公は動けない
   */
  cauldronBrew(e, spot, { limit = false } = {}) {
    const C = D(this).cauldron ?? {};
    const run = this.save.currentRun;
    const ex = this.exp;
    const hero = ex.hero;
    const T = this.B.tile.size;
    const cp = this.spot(spot.at.x, spot.at.y);
    const turn = ex.turnCount ?? 0;
    // 2026-12-04：2 回目から深く・刻印で材料がひとつ多く、小さくされる時間が倍
    const visit = this.carryVisit('cauldron');
    const esc = this.carryAgainMul(visit);
    const marked = this.carryMarked('cauldron');
    const rolls = (C.rolls ?? 3) + (marked ? 1 : 0);
    const shrinkT = (C.shrinkTurns ?? 6) * (marked ? 2 : 1);
    const gap = C.gapSec ?? 1.1;
    const total = 1.0 + gap * rolls + 1.2;
    const alive = () => !this.defeated && ex.units.includes(e);
    const say = (list) => { if (alive()) this.speak(e, pick(list)); };
    const hb = () => this.body(hero);
    const hy = () => this.head(hero).y;
    run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turn + shrinkT);
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    ex.holdBusy(total);   // 場面のあいだは、動けない（みんなを、いまのマスに留めて）
    this.carryRiteOpen('cauldron', this.carryDestPoint('cauldron', spot), LOOK.cauldron, visit, '― 大釜の調合 ―　煮込まれて、溶かされる');
    for (let k = 0; k * gap < total; k++) this.emit('se', { id: 'cauldronBoil', delay: 0.4 + gap * k, gain: 0.6 + 0.1 * Math.min(4, k) });
    // ①ぽちゃん
    this.fx({ type: 'ring', x: cp.x, y: cp.y - 10, r: 70, squash: 0.45, color: '#c9a6ff', width: 5, alpha: 0.9, life: 0.6 });
    this.fx({ type: 'burst', x: cp.x, y: cp.y - 20, shapes: ['bubble', 'dot'], colors: ['#9b6bff', '#c9a6ff', '#ffffff'], count: 26, speed: [80, 200], size: [4, 9], life: 0.8, gravity: 240 });
    this.fx({ type: 'callout', x: hb().x, y: hy() - 150, text: 'ぽちゃん……魔女の大釜に、浸けられた', color: '#c9a6ff', size: 28, life: 2.2, wobble: 0.04 });
    this.fx({ type: 'callout', delay: 0.45, x: hb().x, y: hy() - 116, text: `材料を ${rolls} つ入れられて、体を変えられる（小さくされて ${shrinkT} ターン）`, color: '#e8d8ff', size: 16, life: 2.6 });
    this.emit('se', { id: 'slimePlant', gain: 0.9 });
    this.emit('se', { id: 'shrinkDown', delay: 0.4, gain: 0.9 });
    this.later(0.3, () => say(['はい、肩までつかって♡', 'あったかいでしょう？ ……お薬のお風呂よ', 'じっとしてて。……煮えるまで♡', 'ぽかぽかしてきた？ ……お薬が効いてきたのよ', 'ほら、力を抜いて。……そのほうが、よく溶けるわ']));
    // 泡が、ずっと立ちのぼる（ぐつぐつ）
    for (let k = 0; k * 0.3 < total; k++) {
      this.later(0.2 + 0.3 * k, () => {
        if (this.defeated) return;
        this.fx({ type: 'burst', x: cp.x + (Math.random() - 0.5) * 30, y: cp.y - 24, shapes: ['bubble', 'heart'], colors: ['#9b6bff', '#c9a6ff', '#ff9fd0'], count: 4, speed: [20, 60], size: [3, 7], life: 1.1, gravity: -90 });
      });
    }
    // ②材料
    const ING = [
      { name: 'ちいさくなる茸', color: '#ffb36b', text: 'ちぢんでいく……', fn: () => { run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turn + shrinkT + 2); } },
      { name: '惚れ薬', color: '#ff4fa3', text: 'くらっ……彼女から、目が離せない', fn: () => this.handleEvents(this.conditions.addStatus('charmed', 1), e, null) },
      { name: '弱点の見える露', color: '#ff3fa0', text: '弱いところが、透けて見える……', fn: () => this.handleEvents(this.conditions.addStatus('weakExposed', 4), e, null) },
      { name: '我慢ほどきの粉', color: '#c9a6ff', text: '我慢が、ほどけていく……', fn: () => this.handleEvents(this.conditions.addStatus('manaLeak', 4), e, null) },
      { name: 'とろける花蜜', color: '#ffd36b', text: '経験値が、とろとろに濃くなる……', fn: () => this.addDensity?.(C.density ?? 80, { full: true }) }
    ].sort(() => Math.random() - 0.5);
    for (let i = 0; i < rolls; i++) {
      const g = ING[i % ING.length];
      this.later(1.0 + gap * i, () => {
        if (this.defeated) return;
        // かき混ぜる
        this.fx({ type: 'swirl', x: cp.x, y: cp.y - 16, shapes: ['bubble', 'star'], colors: [g.color, '#ffffff', '#9b6bff'], count: 18, r0: 60, r1: 14, turns: 1.2, life: 0.8, size: [3, 7], glow: true });
        this.fx({ type: 'callout', x: cp.x, y: cp.y - 70, text: `「${g.name}」をひとつまみ`, color: g.color, size: 17, life: 1.3, rise: 10 });
        this.emit('se', { id: 'slimeCrawl', gain: 0.6 });
        // 湯気が、主人公へ
        this.later(0.35, () => {
          if (this.defeated) return;
          const h = hb();
          this.fx({ type: 'flow', from: { x: cp.x, y: cp.y - 30 }, to: { x: h.x, y: h.y - 30 }, shapes: ['bubble', 'heart'], colors: [g.color, '#ffffff'], count: 14, size: [4, 9], life: 0.5, arc: 50, glow: true });
          this.fx({ type: 'burst', delay: 0.4, x: h.x, y: h.y - 30, shapes: ['heart', 'bubble'], colors: [g.color, '#ffd6ec', '#ffffff'], count: 16, speed: [40, 120], size: [3, 8], life: 0.8, gravity: -50 });
          this.fx({ type: 'callout', delay: 0.4, x: h.x, y: hy() - 96 - 22 * (i % 2), text: g.text, color: g.color, size: 19, life: 1.4, wobble: 0.05 });
          this.emit('se', { id: 'shrinkDown', delay: 0.4, gain: 0.6 });
          this.later(0.4, () => { if (!this.defeated) g.fn(); });
          // 2026-12-02：材料といっしょに、経験値が大釜へ溶かされる（捧げもの）
          this.later(0.6, () => { if (!this.defeated) this.cauldronPour(e, spot, (C.pourDrops ?? 2) * esc); });
        });
        if (i === 0) this.later(0.5, () => say(['まずは、これ♡', 'ひとつめ……どこが変わるかしら♡', 'さあ、どれにしようかしら……これね♡']));
        else if (i === rolls - 1) this.later(0.5, () => say(['仕上げに、これ♡', '最後のひとつまみ……♡', 'これで、おしまい。……きっと、いい体になるわ']));
      });
    }
    // ③できあがり
    this.later(1.0 + gap * rolls + 0.3, () => {
      if (this.defeated) return;
      const h = hb();
      this.fx({ type: 'burst', x: cp.x, y: cp.y - 30, shapes: ['bubble', 'heart', 'star'], colors: ['#9b6bff', '#ff9fd0', '#ffffff'], count: 40, speed: [100, 260], size: [4, 11], life: 1.1, gravity: -60, glow: true });
      this.fx({ type: 'wash', color: '#9b6bff', alpha: 0.22, mode: 'edge', life: 1.6, inSec: 0.15 });
      this.fx({ type: 'callout', x: h.x, y: hy() - 150, text: 'ぐつぐつ……できあがり♡', color: '#ff9fd0', size: 30, life: 2.0, wobble: 0.05 });
      this.emit('se', { id: 'heartBurst', gain: 0.9 });
      this.cauldronBrand?.(spot, cp);
      this.cauldronPour(e, spot, (C.finalDrops ?? 4) * esc, { final: true });   // 2026-12-02：とろけた経験値は、ぜんぶ大釜へ（床にはこぼさない）
      this.later(0.5, () => say(['あら、ずいぶん素直な体になったわね♡', 'よく煮えました♡ ……大釜が、あなたの味でいっぱい', 'ちいさくて、とろとろ。……かわいい♡', '溶けた経験値、大釜の中でいい色になってるわ♡', 'こんなに縮んじゃって。……もう、わたしの手のひらサイズね']));
      if (limit) this.later(1.3, () => this.carryLimitClimax(e, 'cauldron', spot));   // 限界：そのまま、大釜のそばで果てさせられる
    });
    this.emit('log', 'girlNote', { text: `${visit ? `${visit + 1} 回目。` : ''}${e.name}に、魔女の大釜まで運ばれて、浸けられた（小さくされ、材料を ${rolls} つ入れられて体を変えられ、経験値を大釜に溶かされた）` });
  },

  /** 大釜の刻印（できあがりのとき） */
  cauldronBrand(spot, cp) {
    return this.carryBrand('cauldron', cp, 0.9);
  },

  // ---------------- 行き先の印・捧げもの（2026-12-02） ----------------
  /** 行き先の、画面の上の点（泉の水面・大釜の口） */
  carryDestPoint(dest, spot) {
    if (dest === 'fountain') return this.fountainPoint?.() ?? null;
    if (dest === 'altar') {   // 祭壇の台の上（2026-12-03）
      const T = this.B.tile.size;
      const at = spot?.at ?? spot;
      return at ? this.spot(at.x, at.y, 4) : null;
    }
    const T = this.B.tile.size;
    const at = spot?.at ?? spot;
    return at ? this.spot(at.x, at.y, 10) : null;
  },

  /** 行き先の印：光の柱・輪・「▼ 捧げの泉」。big：運んでいるあいだ（大きく、長く） */
  carryMarkDest(dest, at, { life = 2.0, big = false, look = null } = {}) {
    if (!at) return;
    const L = look ?? LOOK[dest] ?? {};
    const col = L.color ?? '#ff9fd0';
    this.fx({ type: 'tileMark', x: at.x, y: at.y + 40, color: col, life, alpha: 0.85 });
    this.fx({ type: 'beam', from: { x: at.x, y: at.y + 14 }, to: { x: at.x, y: at.y - (big ? 220 : 150) }, color: col, width: big ? 16 : 10, life: Math.min(life, 1.6) });
    for (let k = 0; k < (big ? 3 : 2); k++) this.fx({ type: 'ring', delay: 0.2 * k, x: at.x, y: at.y + 10, r: 40 + 24 * k, squash: 0.5, color: k % 2 ? '#ffffff' : col, width: 3, alpha: 0.85, life: Math.min(life, 1.4) });
    this.fx({ type: 'callout', x: at.x, y: at.y - (big ? 120 : 80), text: `▼ ${L.label ?? ''}`, color: col, size: big ? 20 : 16, life, rise: 0 });
  },

  // ---------------- 大釜の中身（その階のあいだ。大釜ごと） ----------------
  /** その大釜の中身 { x, y, exp, need }（階が変わると、空に） */
  cauldronPot(spot) {
    const run = this.save.currentRun;
    const floor = run.floor ?? 0;
    if (!run.cauldronPots || run.cauldronPots.floor !== floor) run.cauldronPots = { floor, pots: {} };
    const at = spot.at ?? spot;
    const key = `${at.x},${at.y}`;
    const C = D(this).cauldron ?? {};
    const need = Math.max(1, Math.round(this.expForLevels(this.spillLevels()) * (C.summonDrops ?? 16) * (this.carryMarked('cauldron') ? 0.7 : 1)));   // 2026-12-04：刻印で、満ちるのが早い
    const pot = (run.cauldronPots.pots[key] ??= { x: at.x, y: at.y, exp: 0, need });
    pot.need = need;
    return pot;
  },

  /** 経験値を drops つぶん、主人公から大釜へ溶かす（雫が大釜へ飛びこむ・大釜の中身が増える） */
  cauldronPour(e, spot, drops, { final = false } = {}) {
    const hero = this.exp.hero;
    const amount = this.expForLevels(Math.max(1, Math.round(this.spillLevels() * drops)));
    const res = this.drainHeroExp(0, { exact: amount, quiet: true });
    const lost = res?.lost ?? 0;
    if (lost <= 0) return 0;
    this.cauldronAdd(spot, lost, { from: this.body(hero), final, by: e });
    return lost;
  },

  /** 大釜の中身を増やす（演出つき）。溜まりきったら、召喚 */
  cauldronAdd(spot, lost, { from = null, final = false, by = null } = {}) {
    const pot = this.cauldronPot(spot);
    pot.exp += lost;
    const cp = this.carryDestPoint('cauldron', spot);
    const hero = this.exp.hero;
    if (from) this.fx({ type: 'flow', from: { x: from.x, y: from.y - 30 }, to: cp, shapes: ['dot', 'drop', 'heart'], colors: ['#9fe3ff', '#c9a6ff', '#ffffff'], count: final ? 22 : 12, size: [4, 8], life: 0.45, arc: 60, glow: true });
    this.fx({ type: 'burst', delay: 0.4, x: cp.x, y: cp.y - 10, shapes: ['bubble', 'heart'], colors: ['#9b6bff', '#c9a6ff', '#ffffff'], count: final ? 20 : 10, speed: [30, 100], size: [3, 8], life: 0.8, gravity: -80, glow: true });
    const pct = Math.min(100, Math.round((pot.exp / pot.need) * 100));
    this.fx({ type: 'callout', delay: 0.45, x: cp.x, y: cp.y - 70, text: `経験値 ${lost} が、大釜に溶けた……（大釜 ${pct}%）`, color: '#c9a6ff', size: final ? 18 : 15, life: 1.4, rise: 8 });
    if (final) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 116, text: 'とろけた経験値が、ぜんぶ大釜へ……捧げられた', color: '#e8d8ff', size: 18, life: 2.0 });
    }
    this.emit('se', { id: 'spillGulp', delay: 0.4, gain: 0.8, params: { size: final ? 3 : 2, web: false } });
    if (pot.exp >= pot.need) this.later(final ? 1.0 : 0.6, () => this.cauldronSummon(spot, by));
    this.emit('persist');
    this.exp.refresh?.();
  },

  /**
   * 召喚：大釜に溜まった経験値が満ちると、研究室の真ん中の魔法陣から、強い子が現れる（大釜は空に）。
   *   balance.carryDest.cauldron.summon：species（候補）・levelAdd・boost・traits（エリートの能力の数）
   */
  cauldronSummon(spot, by = null) {
    const pot = this.cauldronPot(spot);
    if (pot.exp < pot.need || this.defeated) return null;
    const S = (D(this).cauldron ?? {}).summon ?? {};
    const ex = this.exp;
    const map = ex.map;
    // 大釜にいちばん近い魔法陣の、真ん中（まわりの魔法陣がいちばん多いマス）
    const at = spot.at ?? spot;
    let best = null;
    for (let k = 0; k < map.deco.length; k++) {
      if (map.deco[k] !== DECO.RUNE) continue;
      const x = k % map.w;
      const y = (k - x) / map.w;
      let n = 0;
      for (const [dx, dy] of DIRS8) if (map.deco[(y + dy) * map.w + x + dx] === DECO.RUNE) n += 1;
      const score = n * 100 - chebyshev(x, y, at.x, at.y);
      if (!best || score > best.score) best = { x, y, score };
    }
    const c = best ?? { x: at.x, y: at.y };
    const cell = ex.walk(c.x, c.y) && !ex.unitAt(c.x, c.y) ? c : ex.freeNear?.(c.x, c.y);
    if (!cell) return null;
    const list = (S.species ?? ['glassSaint']).filter((id) => ENEMIES_BY_ID[id]);
    const id = list[Math.floor(Math.random() * list.length)] ?? 'glassSaint';
    pot.exp -= pot.need;
    pot.summons = (pot.summons ?? 0) + 1;
    // 2026-12-12：召喚の子 7 人（ボス級。combatSummon.js）を呼ぶ。出せないとき（階に 1 人・冒険で上限）は、いつもの強い子（species）
    let u = this.summonCanSpawn?.() ? this.summonSpawn(cell.x, cell.y, { via: 'cauldron', fx: false }) : null;
    if (!u) {
      u = ex.spawnEnemy(id, cell.x, cell.y);
      if (!u) return null;
      u.level += S.levelAdd ?? 8;
      u.girlBoost = (u.girlBoost ?? 1) * (S.boost ?? 1.3);
      u.lured = true;
      u.summoned = true;
      for (let i = 0; i < (S.traits ?? 2); i++) this.makeElite?.(u, null);
    }
    // 演出：大釜から魔法陣へ光が流れ、魔法陣が開いて、光の柱の中から現れる
    const T = this.B.tile.size;
    const cp = this.carryDestPoint('cauldron', spot);
    const rp = this.spot(cell.x, cell.y);
    const th = this.theme(u);
    this.fx({ type: 'flow', from: cp, to: { x: rp.x, y: rp.y - 10 }, shapes: ['bubble', 'star', 'heart'], colors: ['#9b6bff', '#c9a6ff', '#ffffff'], count: 30, size: [5, 10], life: 0.8, arc: 80, glow: true });
    this.fx({ type: 'glyph', delay: 0.5, x: rp.x, y: rp.y + 30, style: 'heart', color: '#9b6bff', sub: '#ffd36b', r: 130, life: 2.4, spin: 3 });
    for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: 0.6 + 0.15 * k, x: rp.x, y: rp.y + 20, r: 70 + 50 * k, squash: 0.5, color: k % 2 ? '#ffd36b' : '#9b6bff', width: 6 - k, alpha: 0.9, life: 1.0 });
    this.fx({ type: 'beam', delay: 0.9, from: { x: rp.x, y: rp.y + 20 }, to: { x: rp.x, y: rp.y - 320 }, color: '#c9a6ff', width: 40, life: 1.4 });
    this.fx({ type: 'beam', delay: 1.0, from: { x: rp.x, y: rp.y + 20 }, to: { x: rp.x, y: rp.y - 320 }, color: '#ffffff', width: 14, life: 1.2 });
    this.fx({ type: 'burst', delay: 1.1, x: rp.x, y: rp.y - 30, shapes: ['star', 'heart', 'bubble'], colors: ['#9b6bff', '#ffd36b', th.main, '#ffffff'], count: 50, speed: [100, 300], size: [5, 12], life: 1.3, gravity: 60, glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: rp.x, y: rp.y - 150, text: '大釜が、満ちた……魔法陣が、ひらく', color: '#c9a6ff', size: 22, life: 2.0 });
    this.fx({ type: 'callout', delay: 1.1, x: rp.x, y: rp.y - 116, text: `${u.name}が、召喚された――！`, color: th.main, size: 30, life: 2.6, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 1.6, x: rp.x, y: rp.y - 84, text: `あなたの経験値でできた子（Lv ${u.level}・とても強い）`, color: '#ffd36b', size: 16, life: 2.6 });
    this.emit('se', { id: 'ultimateCharge', tx: cell.x, ty: cell.y, gain: 1 });
    this.emit('se', { id: 'heartBurst', delay: 1.0, tx: cell.x, ty: cell.y, gain: 1 });
    this.emit('anim', { unit: u, tag: 'skill_signature' });
    this.later(1.6, () => { if (ex.units.includes(u)) this.speak(u, pick(['……あなたの味がする♡ ふふ、わたし、あなたからできてるのね', 'ありがとう、ごちそうさま♡ ……じゃあ、もっと、ちょうだい？', 'はじめまして、ご主人さま♡ ……わたしを作ったぶん、返してもらうね', 'あなたの経験値、ぜんぶわたしになったの。……返してほしい？ だーめ♡'])); });
    if (by && ex.units.includes(by)) this.later(2.2, () => { if (ex.units.includes(by)) this.speak(by, pick(['できたわ♡ あなたの経験値の、いちばん強いところ', 'ほら、あの子……あなたが作ったのよ♡', 'あなたが溶かした経験値、ぜんぶあの子になったのよ♡ ……強そうでしょ？'])); });
    this.emit('log', 'girlNote', { text: `大釜に溶かされた経験値が満ちて、魔法陣から${u.name}（Lv ${u.level}）が召喚された（とても強い。大釜は空に）` });
    this.emit('persist');
    ex.refresh?.();
    return u;
  },

  // ---------------- 限界：運ばれた先で、果てさせられる（2026-12-02） ----------------
  /**
   * 限界のあいだに運ばれた：着いた先の場面のあと、運んだ子が、そのまま果てさせる（その子のシーン）。
   *   果てて吸われた経験値は、その子ではなく、泉・大釜に捧げられる（carryOfferPulse）
   */
  carryLimitClimax(e, dest, spot = null) {
    if (this.defeated || this.bound || this.solo || !this.limitOn?.() || !this.exp.units.includes(e)) return false;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const L = dest === 'altar' ? this.destLook({ ...spot, dest }) : LOOK[dest] ?? {};
    const at = this.carryDestPoint(dest, spot);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: dest === 'fountain' ? '泉に捧げながら……果てさせられる' : dest === 'altar' ? `${L.label}の上で……果てさせられる` : '大釜のそばで……果てさせられる', color: '#ff2d86', size: 26, life: 2.2, wobble: 0.06 });
    if (at) this.fx({ type: 'beam', from: { x: hb.x, y: hb.y - 30 }, to: at, color: L.color ?? '#ff9fd0', width: 8, life: 1.4 });
    this.speak(e, pick(dest === 'fountain'
      ? ['もう限界でしょ？ ……泉に、ぜんぶ出しちゃお♡', 'ここで果てたら、泉がよろこぶよ♡ ……ほら', 'みんなのために、出して？ ……泉の中に♡']
      : dest === 'altar' ? ['祭壇の上で、果てるの♡ ……いちばんの捧げものよ', 'ほら、限界でしょ？ ……祭壇に、ぜんぶ出して♡', 'ここで出したら、もう戻れないよ？ ……出して♡']
        : ['仕上げは、あなた自身♡ ……大釜に、ぜんぶ', 'ほら、限界。……大釜に、果ててちょうだい♡', 'いい材料になるわ♡ ……出しなさい']));
    let ok = false;
    this.begging = true;   // 限界の決まりの外（運ばれた先で、その子が果てさせる）
    try {
      ok = this.startSoloScene([e], { kind: 'skill', skillName: dest === 'fountain' ? '泉への捧げ' : dest === 'altar' ? `${L.label}への捧げ` : '大釜への捧げ', caption: `${L.label ?? ''}に、捧げられる` });
    } finally { this.begging = false; }
    if (ok && this.solo) this.solo.offer = { dest, spot, at };
    this.emit('log', 'girlNote', { text: `限界のまま${L.label ?? ''}まで運ばれて、${e.name}に果てさせられた（果てて吸われた経験値は、${L.label ?? ''}に捧げられる）` });
    return ok;
  },

  /** 果てているあいだ（soloClimaxSecond から）：吸われた経験値を、泉・大釜に捧げる */
  carryOfferPulse(offer, res) {
    if (!offer || !(res?.lost > 0)) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (offer.dest === 'cauldron' && offer.spot) {
      this.cauldronAdd(offer.spot, res.lost, { from: hb });
      return;
    }
    if (offer.dest === 'altar' && offer.spot) {   // 部位の祭壇（2026-12-03）
      this.altarAdd?.(offer.spot, res.lost, { from: hb });
      return;
    }
    const f = this.fountain?.();
    if (!f || !offer.at) return;
    f.offered = (f.offered ?? 0) + 1;
    const pts = {};
    for (const [k, v] of Object.entries(this.B.fountain?.offerPts ?? { charm: 1, cruel: 1, tease: 1 })) pts[k] = v;
    const seen = new Set();
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf || seen.has(u.speciesId)) continue;
      seen.add(u.speciesId);
      this.treeGain?.(u, pts, u);
    }
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: offer.at, shapes: ['dot', 'drop', 'heart'], colors: ['#9fe3ff', '#ff7ab8', '#ffffff'], count: 14, size: [4, 8], life: 0.45, arc: 60, glow: true });
    this.fx({ type: 'ring', delay: 0.4, x: offer.at.x, y: offer.at.y + 6, r: 50, squash: 0.5, color: '#ff9fd0', width: 3, alpha: 0.8, life: 0.6 });
    this.fx({ type: 'callout', delay: 0.4, x: offer.at.x, y: offer.at.y - 60, text: `経験値 ${res.lost} が、泉に捧げられた（捧げもの ${f.offered}）`, color: '#ff9fd0', size: 14, life: 1.0, rise: 8 });
  }
};
