// File: src/battle/combatSpill.js
// Combat のメソッド群：踏みこぼし（2026-11-23。あしうら小悪魔）。数値は balance.js の girls.soleImp.spill（data/stage2Girls.js）
//   あしうら小悪魔の足の裏でほぐされると、主人公の持っているものがこぼれて、まわりの床に落ちる（とろっとした粘り気のあるかたまり）
//     ・こぼれ経験値（ピンク）：1 つ = 主人公のいまのレベルの unitRate（0.5%）の段数ぶん。こぼれた分は、その場で主人公から抜ける
//     ・こぼれたスキル（金）：その冒険で覚えたスキルが 1 段こぼれる（1 段なら、なくなる）
//     ・こぼれたノード（青）：主人公のスキルウェブのノードが 1 つこぼれる（そのノードは閉じる）
//   拾う：その床を踏むと拾う（主人公も、女の子も。となりのマスからは拾わない）
//     女の子が拾うと、その子が育つ（経験値・その子のスキルウェブ）。スキル・ノードは、拾われたら戻らない
//     主人公が拾うと、こぼした分が戻る
//   シーフ系統の子（シーフちゃん・お尻シーフ）は、何より先に、遠くからでも拾いに来る
//   階を移ると：拾われなかった経験値は消える。拾われなかったスキル・ノードは、主人公のもとへ戻る
//   回想・模擬戦でもこぼれる（終われば、始める前の保存データに戻る。女の子のウェブは、回想では育たない：treeGain）
import { evStepTo, evOutsider } from './girls/girlEvent.js';
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { HERO_WEB } from '../data/heroWeb.js';
import { heroNodeDef, heroNodeOwned } from './heroWeb.js';
import { lineageOf } from '../data/lineages.js';
import { expNeeded } from './damage.js';
import { treeFlag, webCfg } from './skillTree.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { weakPct } from './weakness.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { rareOwned } from './rareSkill.js';
import { treeLap, lapsDone, webSpillSkills, webSpillAdd, webPickMul, webPickReach, webOpenCount, WEB_NODE_TOTAL } from './skillTree.js';
import { heroSpillLocked, heroSpillSkipChance, heroReclaimRange } from './heroUps.js';
import { isSpillSkill, SPILL_BINDS } from '../data/spillSkills.js';
import { socketTake } from './girlSockets.js';

const ID = 'soleImp';
const S = (c) => c.B.girls.soleImp.spill;
const flag = (c, id) => treeFlag(c.p, ID, `sole.${id}`, c.B);
export const SPILL_LOOK = {
  exp: { color: '#ff7ab8', rgb: '255,122,184', label: 'こぼれ経験値' },
  skill: { color: '#ffd36b', rgb: '255,211,107', label: 'こぼれたスキル' },
  node: { color: '#7fd8ff', rgb: '127,216,255', label: 'こぼれたノード' },
  rare: { color: '#7ff0ff', rgb: '127,240,255', label: 'こぼれたレアスキル' }   // 2026-11-29：勇者のウェブのレアスキル（虹色に光る）
};
export const isThief = (u) => lineageOf(u?.speciesId) === 'thief';

/** 主人公のスキルウェブの、持っているノード（中央・まれなスキルは除く） */
export function ownedHeroNodes(p) {
  const out = [];
  for (const zone of ['charm', 'cruel', 'tease']) for (const kind of ['M', 'm', 'X', 'Y']) {
    const list = kind === 'X' || kind === 'Y' ? HERO_WEB.outer?.[zone]?.[kind === 'X' ? 'major' : 'minor'] ?? [] : HERO_WEB[zone]?.[kind === 'M' ? 'major' : 'minor'] ?? [];
    for (let i = 0; i < list.length; i++) {
      const id = `${zone}${kind}${i}`;
      if (heroNodeOwned(p, id) && heroNodeDef(id)?.ups) out.push(id);
    }
  }
  return out;
}

export const spillMethods = {
  spills() {
    this.exp.spills ??= [];
    return this.exp.spills;
  },

  /** 1 つぶんの段数：主人公のいまのレベルの unitRate（最低 1 段） */
  spillLevels() {
    return Math.max(1, Math.round(this.hs.level * S(this).unitRate));
  },

  /** こぼす先のマス：主人公から spread マスの、空いた床（こぼれも人もいない・階段でない） */
  spillTiles(n, near = false) {
    const [r0, r1] = near ? [1, 1] : S(this).spread;
    const hero = this.exp.hero;
    const taken = new Set(this.spills().map((s) => `${s.x},${s.y}`));
    const st = this.exp.map.stairs;
    const out = [];
    for (let r = r0; r <= r1 && out.length < n; r++) {
      const ring = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || taken.has(`${x},${y}`) || (st && st.x === x && st.y === y)) continue;
        ring.push({ x, y });
      }
      ring.sort(() => Math.random() - 0.5);
      for (const p of ring) { if (out.length >= n) break; out.push(p); taken.add(`${p.x},${p.y}`); }
    }
    return out;
  },

  /**
   * 踏みこぼし：n つの経験値（と、piece ならスキルかノードをひとつ）が、主人公からこぼれて床に落ちる
   * @returns {number} こぼれた経験値の数
   */
  //   seq：[何つ目, 全部で]（拍ごとに 1 つずつこぼすとき。知らせは 1 つ目、ログは最後に）
  //   label・log：あしうら小悪魔以外の子がこぼさせたときの言葉（ウィッチサキュバス）。near：すぐ隣のマスだけ
  spillFrom(e, n, { piece = false, web = false, seq = null, label = null, log = null, near = false, quiet = false } = {}) {
    const C = S(this);
    piece ||= web;
    if (n <= 0 || this.defeated) return 0;
    // まき散らしの技を受けた（2026-11-29）：このあと果てると、絶頂のドレインのたびに、まき散らす（quiet＝絶頂のドレインのまき散らし自身は数えない）
    if (!quiet && e?.kind === 'enemy') this.save.currentRun.spillPrime = { turn: this.exp.turnCount ?? 0, by: e.id, skill: this.spillSkillNow ?? null };   // 回想・模擬戦でも、こぼれる（終わると保存データごと元に戻るので、結果は残らない）
    // 勇者のウェブの外周（2026-11-29）：こぼれぬ器（量が半分・能力はこぼれない）・こぼれ止め（1 つぶんごとに、こぼれない確率）
    {
      if (heroSpillLocked(this.save)) { n = Math.max(0, Math.round(n * (this.B.rareSkills.spillMul ?? 0.5))); piece = false; web = false; }
      const skip = heroSpillSkipChance(this.p, this.B);
      if (skip > 0) { let k = 0; for (let i = 0; i < n; i++) if (Math.random() >= skip) k += 1; n = k; }
      if (n <= 0 && !piece) return 0;
    }
    // 小さくされているあいだ（2026-11-28）：たくさんこぼれる（×shrinkSpillMul）。能力もこぼれやすい
    if (this.shrunk?.()) {
      n = Math.round(n * (this.B.girlCombo?.shrinkSpillMul ?? 1));
      if (!piece && Math.random() < (this.B.girlCombo?.shrinkPieceChance ?? 0)) piece = true;
    }
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const split = Math.max(1, C.split ?? 1);
    let made = 0;
    let lost = 0;
    let drops = 0;
    let grown = 0;
    let huge = 0;   // この回で、特大になった雫
    for (let i = 0; i < n; i++) {
      const res = this.drainHeroExp(0, { exact: this.expForLevels(this.spillLevels()), quiet: true });
      if (!(res?.lost > 0)) break;
      this.expLedger = Math.max(0, (this.expLedger ?? 0) - res.lost);   // 吸った子のものではない（拾った子が、あとで得る）
      // 1 つぶんを split 粒に分けて、まき散らす（総量は同じ）。同じマスに落ちた粒は、まとまって大きくなる
      const k = Math.min(split, res.lost);
      for (let j = 0; j < k; j++) {
        const t = this.spillDropTile(near);
        if (!t) break;
        const exp = Math.floor(res.lost / k) + (j < res.lost % k ? 1 : 0);
        const s = this.spillDrop(t, exp, res.units / k, (res.levelsLost ?? 0) / k);
        if (s.count > 1) grown += 1;
        if (s.size >= 4 && s.count === (C.hugeAt ?? 4)) huge += 1;
        drops += 1;
        this.spillFlowFx(hb, t, 'exp', drops * 0.035, s.size);
      }
      lost += res.lost;
      made += 1;
    }
    if (piece) { const t = this.spillTiles(1, near)[0]; if (t) this.spillPiece(e, t); }
    if (!made) return 0;
    // こぼれ連鎖（2026-11-29 直し）：連鎖しているあいだは、何かでこぼれるたびに、猶予（chainTurns）が戻る
    { const ch = this.save.currentRun.spillChain; if (ch && this.spillChainNow() > 0) ch.turn = this.exp.turnCount ?? 0; }
    const se = this.spillSeParams(e, drops, made, lost, huge);
    if (huge) {
      this.fx({ type: 'callout', delay: 0.7, x: hb.x + 40, y: this.head(hero).y - 70, text: huge > 1 ? `特大の雫 ×${huge}……どぷっ♡` : '特大の雫……どぷっ♡', color: '#ff4fa3', size: 22, life: 1.6, wobble: 0.1 });
      this.fx({ type: 'shake', delay: 0.7, power: 0.8 });
    }
    // 2026-11-29：主人公の体から、噴き出すしぶき（多いほど高く・たくさん。3 つぶんから、画面のふちが桃色に）
    {
      const col = SPILL_LOOK.exp.color;
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['dot', 'bubble', 'heart'], colors: [col, '#ffffff', '#ffd6ec'], count: Math.min(60, 12 + 8 * made), speed: [90, 160 + 30 * Math.min(6, made)], size: [3, 9], life: 0.7, gravity: 420, glow: true });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 40 + 10 * Math.min(6, made), squash: 0.6, color: col, width: 4, alpha: 0.7, life: 0.4 });
      if (!quiet && made >= 3) this.fx({ type: 'wash', color: col, alpha: Math.min(0.3, 0.1 + 0.04 * made), mode: 'edge', life: 0.9, inSec: 0.05 });
      if (!quiet && made >= 4) this.fx({ type: 'shake', power: Math.min(2, 0.6 + 0.2 * made) });
    }
    this.spillSerial = (this.spillSerial ?? 0) + 1;   // こぼれた回数（こぼれ技が、この技でこぼしたかを見る）
    if (quiet) {
      // 絶頂のドレインに合わせて：大きな知らせとログは出さない（音と、小さなポップアップだけ）
      this.fx({ type: 'damage', delay: 0.15, x: hb.x + (Math.random() - 0.5) * 80, y: this.head(hero).y - 10 - Math.random() * 30, text: `こぼれ EXP -${lost}`, style: 'exp' });
      this.emit('se', { id: 'spillDrop', gain: 0.7 + 0.2 * se.amt, params: se });
      this.exp.refresh?.();
      return made;
    }
    this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 26, text: `EXP -${lost}`, style: 'exp', big: made >= 3, drain: e?.id });
    const [k, total] = seq ?? [made, made];
    // まき散らした：ドレインパルスと同じく、その子のチャームポイントの絵が出ていれば、絵の上にも（drain・hold）
    const text = label ?? (total > 1 ? `踏みこぼし……（${k}/${total}）` : '踏みこぼし……経験値がこぼれた');
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110 - 6 * (k - 1), text: `${text}　×${drops}${grown ? '♡' : ''}`, color: SPILL_LOOK.exp.color, size: 20 + Math.min(8, 2 * k), wobble: 0.08, life: 1.4, ...(e?.id != null ? { drain: e.id, hold: true } : {}) });
    this.emit('se', { id: 'expLeak', gain: 0.8 + 0.2 * se.amt, params: { k: Math.min(1, 0.3 + 0.15 * k + 0.4 * se.amt) } });
    this.emit('se', { id: 'spillDrop', gain: 0.9 + 0.05 * k + 0.2 * se.amt, params: se });
    if (k === total) this.emit('log', 'girlNote', { text: log ?? `踏みこぼし：${e?.name ?? 'あしうら小悪魔'}にほぐされて、経験値が ${total} つぶん、まわりにまき散らされた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）` });
    this.exp.refresh?.();
    return made;
  },

  /**
   * 粒の落ちる先（2026-11-28）：spread マスの床。mergeChance で、もうある経験値の雫のマス（同じマスに重なって大きくなる）。
   *   床の雫が maxOnMap に達したら、もうある雫へ。near：すぐ隣のマスだけ
   */
  //   2026-11-28 直し：大量にまき散らすと、床の上限（maxOnMap）にすぐ届いて、もう落ちている雫にしか落ちなかった。
  //     まず空いた床へ（近くに無ければ、外側へ広げて探す）。重ねる（小→中→大）のは mergeChance のときと、空いた床が無いときだけ。
  //     上限に届いたら、いちばん古い小さな雫を消して、空いた床に落とす（床が雫で埋まって見えないように）
  spillDropTile(near = false) {
    const C = S(this);
    const hero = this.exp.hero;
    const [r0, r1] = near ? [1, 1] : C.spread;
    const st = this.exp.map.stairs;
    const list = this.spills();
    const inRing = (x, y, a = r0, b = r1) => { const d = Math.max(Math.abs(x - hero.tx), Math.abs(y - hero.ty)); return d >= a && d <= b; };
    const drops = list.filter((s) => s.kind === 'exp' && (s.size ?? 1) < 4 && inRing(s.x, s.y) && !this.exp.unitAt(s.x, s.y));   // 特大（4）になるまで、重なる
    if (drops.length && Math.random() < (C.mergeChance ?? 0)) return drops[Math.floor(Math.random() * drops.length)];
    const taken = new Set(list.map((s) => `${s.x},${s.y}`));
    const freeIn = (a, b) => {
      const free = [];
      for (let dy = -b; dy <= b; dy++) for (let dx = -b; dx <= b; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (d < a || d > b) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || taken.has(`${x},${y}`) || (st && st.x === x && st.y === y)) continue;
        free.push({ x, y });
      }
      return free;
    };
    let free = freeIn(r0, r1);
    if (!free.length && !near) free = freeIn(r1 + 1, r1 + (C.spreadMore ?? 3));   // 近くが雫でいっぱい：外側へ
    if (free.length) {
      if (list.length >= C.maxOnMap) {
        // 床の上限：いちばん古い、小さな経験値の雫を消す（その分の経験値は、床に吸われて消える）
        const old = list.filter((s) => s.kind === 'exp' && (s.size ?? 1) <= 1).sort((p, q) => (p.born ?? 0) - (q.born ?? 0))[0];
        if (old) list.splice(list.indexOf(old), 1);
        else return drops.length ? drops[Math.floor(Math.random() * drops.length)] : null;
      }
      return free[Math.floor(Math.random() * free.length)];
    }
    if (drops.length) return drops[Math.floor(Math.random() * drops.length)];
    const any = list.filter((s) => s.kind === 'exp' && inRing(s.x, s.y));
    return any.length ? any[Math.floor(Math.random() * any.length)] : null;
  },

  /** 粒を床に落とす。そのマスに経験値の雫があれば、まとまって大きくなる（count 1：小・2：中・3：大・hugeAt から：特大。2026-11-29） */
  spillDrop(t, exp, units, levels) {
    const list = this.spills();
    let s = list.find((q) => q.kind === 'exp' && q.x === t.x && q.y === t.y);
    if (s) {
      s.exp += exp;
      s.units = (s.units ?? 0) + units;
      s.levels = (s.levels ?? 0) + levels;
      s.count = (s.count ?? 1) + 1;
      s.born = this.exp.turnCount;
    } else {
      s = { x: t.x, y: t.y, kind: 'exp', exp, units, levels, count: 1, born: this.exp.turnCount, seed: Math.random() * 10 };
      list.push(s);
    }
    s.size = s.count >= (S(this).hugeAt ?? 4) ? 4 : Math.min(3, s.count);
    return s;
  },

  /**
   * まき散らしの音の加減（2026-11-29）：経験値の量と、まき散らさせた子のスキルウェブで変わる（core/enemySynth.js の spillDrop）
   *   amt（0〜1）：こぼれた つぶん の数と、いまのレベルに比べた経験値の量（多いほど、重く・低く・長く。どぷっ）
   *   web（0〜1）：その子のウェブの進み（開いたノード・回り終えた周。甘い鈴が増える）／lap：回り終えた周（鼓動・きらめき・低い和音）
   *   skilled：ウェブの外周に、まき散らしのノードがある（ぬちゅっ、と粘る）／huge：特大の雫ができた
   */
  spillSeParams(e, drops, made, lost, huge = 0) {
    const need = Math.max(1, this.expForLevels?.(1) ?? 1);
    const amt = Math.min(1, 0.12 * made + 0.25 * Math.log10(1 + lost / need) + (huge ? 0.2 : 0));
    const sp = e?.kind === 'enemy' ? e.speciesId : null;
    const lap = sp ? lapsDone(this.p, sp, this.B) : 0;
    const open = sp ? webOpenCount(this.p, sp, this.B) / WEB_NODE_TOTAL : 0;
    const web = Math.min(1, 0.5 * open + 0.5 * Math.min(1, lap / 5));
    const skilled = Boolean(sp && (webSpillAdd(this.p, sp, this.B) > 0 || webSpillSkills(this.p, sp, this.B).size > 0));
    return { n: drops, amt: Math.round(amt * 100) / 100, web: Math.round(web * 100) / 100, lap, skilled, huge: huge > 0 };
  },

  /** まき散らしの技を受けたあとか（climaxPrimeTurns ターンのあいだ。果て終わると消える） */
  spillPrimed() {
    const pr = this.save.currentRun.spillPrime;
    return Boolean(pr && (this.exp?.turnCount ?? 0) - pr.turn <= (S(this).climaxPrimeTurns ?? 8));
  },

  /**
   * 絶頂のドレインのたびに（2026-11-29。combatBindPulse.climaxPulses・combatSolo.soloClimaxSecond）：
   *   まき散らしの技を受けたあとなら、吸われるのに合わせて、経験値が climaxSpill.n つぶんまき散らされる（chance の確率で）
   */
  spillClimaxPulse(u) {
    const C = S(this).climaxSpill;
    if (!C || !this.spillPrimed() || this.defeated || !u) return 0;
    // こぼれ技で果てた（2026-11-29）：必ず、大きくこぼれる（連鎖のぶん、さらに）
    const K = S(this).spillSkill;
    const pr = this.save.currentRun.spillPrime;
    if (K && pr?.skill) {
      const chain = this.spillChainNow();
      const piece = Math.random() < (K.climaxPiece ?? 0) + (K.piecePer ?? 0) * Math.max(0, chain - 1);
      return this.spillFrom(u, (K.climaxN ?? 3) + (K.climaxPerChain ?? 0) * Math.max(0, chain - 1), { quiet: true, piece });
    }
    if (Math.random() >= (C.chance ?? 1)) return 0;
    const piece = Math.random() < (C.pieceChance ?? 0);
    return this.spillFrom(u, C.n ?? 1, { quiet: true, piece });
  },

  /** こぼれ技の連鎖（chainTurns ターンのうちに決まっていなければ 0） */
  spillChainNow() {
    const K = S(this).spillSkill;
    const ch = this.save.currentRun.spillChain;
    if (!K || !ch) return 0;
    return (this.exp?.turnCount ?? 0) - ch.turn <= K.chainTurns ? ch.n : 0;
  },

  /**
   * こぼれ技が当たった（combatEnemy.js の skillHit のあと。2026-11-29）：
   *   この技で、まだこぼれていなければ、ここでこぼす（必ず）。連鎖を数えて、連鎖のぶん大きく・デバフ・その子が強くなる
   */
  spillSkillDone(e, pl) {
    const K = S(this).spillSkill;
    if (!K || !this.spillSkillOf(e, pl.skillId) || this.bound || this.defeated) return;
    const run = this.save.currentRun;
    const before = this.spillChainNow();
    const chain = Math.min(K.maxChain, before + 1);
    run.spillChain = { n: chain, turn: this.exp.turnCount ?? 0, by: e.id };
    const extra = chain - 1;
    const already = (this.spillSerial ?? 0) > (pl.spillSerial0 ?? 0);
    const n = (already ? 0 : K.base) + extra + this.spillWebAdd(e);   // ウェブの外周「こぼし上手」：+1 つぶん
    const piece = Math.random() < (K.pieceChance ?? 0) + (K.piecePer ?? 0) * extra;
    this.spillSkillNow = pl.skillId;
    if (n > 0 || piece) this.spillFrom(e, Math.max(1, n), { piece, label: chain >= 2 ? `こぼれ連鎖 ×${chain}……止まらない` : 'こぼれた……', log: `${e.name}の「${this.skillLabel?.(pl.skillId, e) ?? pl.skillId}」で、経験値がこぼれた${chain >= 2 ? `（こぼれ連鎖 ×${chain}）` : ''}` });
    else if (run.spillPrime) run.spillPrime.skill = pl.skillId;
    this.spillSkillNow = null;
    if (run.spillPrime) run.spillPrime.skill = pl.skillId;
    if (chain < 2) {
      const hb0 = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.5, x: hb0.x, y: this.head(this.exp.hero).y - 150, text: `こぼれ連鎖 ×1……${K.chainTurns} ターンのうちに、またこぼれると ×2`, color: '#ff9fd0', size: 16, life: 1.8 });
      return;
    }
    // 連鎖：その子が強くなる・デバフ
    e.girlBoost = Math.min(2, (e.girlBoost ?? 1) * (K.boostPer ?? 1));
    const attr = pl.attr ?? this.attrOf?.(e.speciesId);
    if (attr && K.weakPer) this.gainWeakness(attr, K.weakPer * extra, { delay: 0.9 });
    if (chain === K.exposeAt) this.handleEvents(this.conditions.addStatus('weakExposed', K.exposeTurns), e, null);
    if (chain === K.habitAt) this.gainWeakness('spillHabit', 100, { delay: 1.2 });
    if (chain >= K.habitAt && !e.spillFinale) this.spillFinaleStart(e);   // こぼれ連鎖の大技「ぜんぶ搾り出す」を構える
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 185, text: `こぼれ連鎖 ×${chain}`, color: '#ff7ab8', size: 26 + 3 * chain, life: 1.8, wobble: 0.1 });
    if (chain >= 3) this.speak(e, chain >= K.habitAt ? 'もう、こぼすのが癖になっちゃったね♡' : 'またこぼれた♡ ……ねえ、止められないの？');
  },

  // ---------------- こぼれ拘束（2026-11-29。data/spillSkills.js の SPILL_BINDS） ----------------
  /** こぼれ拘束が始まった（startBound から。黒い粘液の子は、粘液に沈めたあと gooGirl.js から） */
  spillBindStart(e, skillId) {
    const D = SPILL_BINDS[skillId];
    const bound = this.bound;
    if (!D || !bound || bound.spill) return;
    bound.spill = { by: e.id, skillId, web: Boolean(D.web), sec: 0, ticks: 0, nodes: 0 };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 150, text: D.web ? 'こぼれ拘束……覚えたことまで、こぼれていく' : 'こぼれ拘束……抜け出さないと、こぼれ続ける', color: '#ff7ab8', size: 24, life: 2.2, wobble: 0.08 });
    this.fx({ type: 'wash', color: '#ff7ab8', alpha: 0.18, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.later(0.7, () => { if (this.bound === bound && this.exp.units.includes(e)) this.speak(e, D.line); });
    this.emit('log', 'girlNote', { text: `${e.name}の「こぼれ拘束」：果てないかわりに、抜け出すまで経験値${D.web ? 'とスキルウェブ' : ''}がこぼれ続ける。まわりの子が拾いに来る` });
  },

  /** こぼれ拘束の 1 秒（boundSecond から）：everySec 秒ごとに、こぼれる。長いほど多く。maxSec 秒で、満足して離す */
  spillBindSecond(bound) {
    const sp = bound.spill;
    if (!sp || this.climax.isClimax() || this.defeated) return;
    const K = S(this).spillBind;
    const e = bound.binders.find((b) => b.unit.id === sp.by)?.unit ?? bound.binders[0]?.unit;
    if (!e) return;
    sp.sec += 1;
    const mod = this.girlHook('spillBindMod', e) ?? {};   // その子ごと（とろけバニー：とろけが深いほど、多く・速く・長く。小さくする魔女：小さいと、とても強い）
    // 小さくされているあいだ（2026-11-29）：だれのこぼれ拘束でも、とても強い（spillBind.small）
    const small = this.shrunk?.() ? K.small : null;
    if (small && !sp.smallSeen) {
      sp.smallSeen = true;
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 175, text: '小さな体じゃ、こらえられない……ぜんぶ、こぼれていく', color: '#b48cff', size: 24, life: 2.4, wobble: 0.1 });
      this.fx({ type: 'wash', color: '#b48cff', alpha: 0.22, mode: 'edge', life: 1.6, inSec: 0.1 });
      this.fx({ type: 'shake', power: 1 });
      this.emit('log', 'girlNote', { text: '小さくされたまま、こぼれ拘束……こぼれる量も、続く長さも、能力のこぼれやすさも、ずっと大きい' });
    }
    if (sp.sec >= K.maxSec + (mod.secAdd ?? 0) + (small?.secAdd ?? 0)) {
      this.speak(e, '……ぜんぶ出たね♡ みんなに拾われる前に、取り返せるかな？');
      this.escapeBound('release');
      return;
    }
    if (sp.sec % (mod.everySec ?? K.everySec) !== 0) return;
    sp.ticks += 1;
    const n = Math.min(K.nMax, 1 + Math.floor(sp.sec / K.growSec)) + (SPILL_BINDS[sp.skillId]?.back && bound.isBackBind ? 1 : 0) + (mod.nAdd ?? 0) + (small?.nAdd ?? 0);   // 背後から：+1・その子ごと・小さいと +
    const piece = !sp.web && Math.random() < K.pieceChance + K.piecePerTick * sp.ticks + (small?.pieceAdd ?? 0);
    const first = sp.ticks === 1;
    this.spillFrom(e, n, { piece, quiet: !first, label: small ? '小さな体から、こぼれていく……' : 'こぼれ拘束……こぼれていく', log: `${e.name}のこぼれ拘束で、経験値がこぼれ続けている（抜け出すまで止まらない。まわりの子が拾いに来る）` });
    if (!first) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 120 - 4 * Math.min(6, sp.ticks), text: `こぼれ続ける……（${sp.ticks}）`, color: '#ff7ab8', size: 18 + Math.min(8, sp.ticks), life: 1.2, wobble: 0.06 });
    }
    // 小さいと、ノードまで（webMax まで）
    if (small && !sp.web && (sp.smallNodes ?? 0) < small.webMax && Math.random() < small.webChance) {
      const s = this.spillPiece(e, this.spillTiles(1)[0], { force: true, nodeOnly: true });
      if (s) sp.smallNodes = (sp.smallNodes ?? 0) + 1;
    }
    if (sp.web && sp.nodes < K.webMax && Math.random() < K.webChance) {
      const s = this.spillPiece(e, this.spillTiles(1)[0], { force: true, nodeOnly: true });
      if (s) {
        sp.nodes += 1;
        if (Math.random() < 0.5) this.speak(e, 'ほら、覚えたことも、とろっと……みんな、拾ってね');
      }
    }
  },

  /** こぼれ拘束のあいだ（拘束中の敵の番）：拘束に加わっていない子は、こぼれた雫を拾いに来る */
  spillBindAct(e) {
    const bound = this.bound;
    if (!bound?.spill || e.kind !== 'enemy' || e.hp <= 0 || e.decoyOf != null || bound.binders.some((b) => b.unit === e)) return false;
    const K = S(this).spillBind;
    const binder = bound.binders.find((b) => b.unit.id === bound.spill.by)?.unit;
    const call = binder ? this.girlHook('spillBindMod', binder)?.callRange ?? 0 : 0;   // とろけバニー：遠くの子まで呼ぶ
    const t = this.spills().filter((s) => chebyshev(s.x, s.y, e.tx, e.ty) <= K.seekRange + call + webPickReach(this.p, e.speciesId, this.B))
      .sort((a, b) => (b.kind !== 'exp') - (a.kind !== 'exp') || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
    if (!t) return false;
    if (!evStepTo(this, e, t)) return false;
    if (!e.spillBindSeen) {
      e.spillBindSeen = true;
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 36, text: '拾いに来た♡', color: this.theme(e).main, size: 16, life: 1.2 });
      if (Math.random() < 0.4) this.speak(e, 'こぼれてる♡ ……もったいないから、もらっちゃうね');
    }
    this.spillPickTurn();
    return true;
  },

  // ---------------- こぼれ連鎖の大技「ぜんぶ搾り出す」（2026-11-29） ----------------
  spillFinaleStart(e) {
    e.spillFinale = { at: (this.exp.turnCount ?? 0) + 1 };
    e.intent = { kind: 'finisher', label: 'ぜんぶ搾り出す（こぼれ）', sub: '能力がまとめてこぼれる：離れるか、叩いて止める', spillFinale: true };
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.6, x: b.x, y: this.head(e).y - 60, text: '「ぜんぶ搾り出す」を構えた……', color: '#ffd36b', size: 22, life: 2.0, wobble: 0.08 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
    this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, 'もう止まらないね♡ ……次で、ぜーんぶ搾り出してあげる'); });
    this.emit('log', 'girlNote', { text: `${e.name}が「ぜんぶ搾り出す」を構えた（次の番。隣にいると、能力がまとめてこぼれる。離れるか、叩けば止まる）` });
  },

  /** 構えた子の番（enemyDecide から）。まだなら構えたまま。来たら、隣なら撃つ・離れていれば空振り。undefined：構えていない */
  spillFinaleAct(e, dist) {
    const F = e.spillFinale;
    if (!F) return undefined;
    if (this.bound || this.defeated || this.solo) return undefined;
    e.intent = null;
    if ((this.exp.turnCount ?? 0) < F.at) {
      e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
      return null;
    }
    e.spillFinale = null;
    const b = this.body(e);
    if (dist > 1) {
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: '空振り', color: '#b9a8c4', size: 20, life: 1.2 });
      this.speak(e, '……逃げられちゃった。次は、逃がさないから');
      return null;
    }
    const Fn = S(this).finale;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.35, mode: 'full', life: 1.2, inSec: 0.05 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 170, text: 'ぜんぶ、搾り出された……', color: '#ffd36b', size: 30, life: 2.4, wobble: 0.12 });
    this.emit('se', { id: 'flashback', gain: 0.8 });
    this.spillFrom(e, Fn.n, { label: 'ぜんぶ搾り出す', log: `${e.name}の「ぜんぶ搾り出す」で、経験値と能力がまとめてこぼれた` });
    for (let i = 0; i < Fn.pieces; i++) this.spillPiece(e, this.spillTiles(1)[0], { force: true });
    this.later(0.8, () => { if (this.exp.units.includes(e)) this.speak(e, 'ぜーんぶ、出ちゃったね♡ ……みんな、拾っていいよ'); });
    this.actedThisTurn = true;
    return null;
  },

  /** 構えた子を叩いた：止まる */
  spillFinaleBreak(e) {
    if (!e?.spillFinale) return;
    e.spillFinale = null;
    e.intent = null;
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: '搾り出しを止めた！', color: '#9fe3ff', size: 22, life: 1.4 });
    this.emit('log', 'girlNote', { text: `${e.name}の「ぜんぶ搾り出す」を止めた` });
  },

  // ---------------- 口移し（2026-11-29） ----------------
  /** 雫を拾った子が、隣の子へ口移しで渡す（mouthPass.chance）。渡した先を返す（渡さなければ null） */
  spillMouthPass(u, s) {
    const M = S(this).mouthPass;
    if (!M || !u || u.kind !== 'enemy' || Math.random() >= M.chance) return null;
    const near = this.exp.units.filter((v) => v !== u && v.kind === 'enemy' && v.hp > 0 && v.decoyOf == null && chebyshev(v.tx, v.ty, u.tx, u.ty) <= 1);
    if (!near.length) return null;
    const v = near[Math.floor(Math.random() * near.length)];
    const th = this.theme(v);
    this.fx({ type: 'flow', from: this.head(u), to: this.head(v), shapes: ['lips', 'heart', 'dot'], colors: [th.main, '#ffffff', '#ff9fd0'], count: 10, size: [4, 8], life: 0.5, glow: true });
    this.fx({ type: 'callout', delay: 0.15, x: this.body(v).x, y: this.head(v).y - 56, text: `口移し♡　×${M.mul}`, color: th.main, size: 18, life: 1.4, wobble: 0.06 });
    if (!this.spillGulpQuiet && Math.random() < 0.5) this.speak(u, 'はい、あーん……んっ♡ 半分こ、じゃなくて、ぜんぶあげる');
    this.emit('se', { id: 'kissAir', tx: v.tx, ty: v.ty });
    this.emit('log', 'girlNote', { text: `${u.name}が、拾った${s.kind === 'exp' ? '経験値' : `「${s.name}」`}を、${v.name}に口移しで渡した（${v.name}が ×${M.mul} で育つ）` });
    return v;
  },

  /** 女の子が拾った能力が、その子のウェブの「奪った力の枠」に宿る（battle/girlSockets.js） */
  girlSocketTake(u, s) {
    if (!u || u.kind !== 'enemy' || !s?.id) return null;
    const res = socketTake(this.p, u.speciesId, { kind: s.kind, id: s.id, name: s.name ?? s.id });
    if (!res) return null;
    const ub = this.body(u);
    const th = this.theme(u);
    this.fx({ type: 'ring', delay: 0.5, x: ub.x, y: this.head(u).y - 10, r: 46, color: '#7ff0ff', width: 4, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'callout', delay: 0.6, x: ub.x, y: this.head(u).y - 88, text: res.upgraded ? `奪った「${s.name}」が、深く宿った（${res.entry.lv} 段）` : `奪った「${s.name}」が、ウェブに宿った`, color: '#7ff0ff', size: 18, life: 2.2, wobble: 0.06 });
    this.emit('log', 'girlNote', { text: `${u.name}のウェブの「奪った力の枠」に、主人公の「${s.name}」が宿った${res.upgraded ? `（${res.entry.lv} 段）` : ''}${res.replaced ? `（「${res.replaced.name}」と入れかわった）` : ''}。祭壇で取り返せる` });
    void th;
    this.emit('persist');
    return res;
  },

  /** こぼれ技か（数値で決まっているもの・こぼれ拘束・ウェブの外周でこぼれ技になったもの） */
  spillSkillOf(e, skillId) {
    if (!skillId) return false;
    if (isSpillSkill(skillId)) return true;
    return Boolean(e?.speciesId && webSpillSkills(this.p, e.speciesId, this.B).has(skillId));
  },
  /** ウェブの外周「こぼし上手」：こぼれる量の上乗せ（端数は確率） */
  spillWebAdd(e) {
    const a = e?.speciesId ? webSpillAdd(this.p, e.speciesId, this.B) : 0;
    return Math.floor(a) + (Math.random() < a - Math.floor(a) ? 1 : 0);
  },

  /** こぼれ技が連鎖しているあいだ：こぼれ技を選びやすい（×1 + weightPer × 連鎖） */
  spillChainWeights(e, actions) {
    const K = S(this).spillSkill;
    const chain = this.spillChainNow();
    if (!K || chain <= 0) return;
    for (const a of actions) if (a.skillId && this.spillSkillOf(e, a.skillId)) a.weight *= 1 + (K.weightPer ?? 0) * chain;
  },

  /**
   * 倒れた（2026-11-29。combatDefeat.defeatHarvest から）：床にまき散らした経験値を、まわりの子が回収していく。
   *   近い子から、いちばん近い雫へ。tickSec ごとに perTick 粒。ゴクッの音は gulpEvery 粒に 1 回（うるさくならないように）
   * @returns {number} 回収にかかる秒数
   */
  spillHarvest(units) {
    const H = S(this).harvest ?? { range: 12, tickSec: 0.18, perTick: 2, gulpEvery: 3 };
    const girls = (units ?? []).filter((u) => u && u.kind === 'enemy' && u.hp > 0 && this.exp.units.includes(u));
    const pool = this.spills().filter((s) => girls.some((u) => Math.max(Math.abs(u.tx - s.x), Math.abs(u.ty - s.y)) <= H.range));
    if (!girls.length || !pool.length) return 0;
    const ticks = Math.ceil(pool.length / H.perTick);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 160, text: `まき散らした経験値を、${girls.length} 人が回収していく……`, color: '#ff7ab8', size: 22, life: 2.4, wobble: 0.05 });
    this.emit('log', 'girlNote', { text: `倒れたまわりで、まき散らした経験値（${pool.length} つ）を、${girls.map((u) => u.name).join('・')}が回収していく……` });
    let k = 0;
    for (let t = 0; t < ticks; t++) {
      this.later(0.6 + t * H.tickSec, () => {
        for (let j = 0; j < H.perTick; j++) {
          const list = this.spills();
          const live = girls.filter((u) => this.exp.units.includes(u));
          if (!list.length || !live.length) return;
          // いちばん近い子と雫の組
          let best = null;
          for (const s of list) for (const u of live) {
            const d = Math.max(Math.abs(u.tx - s.x), Math.abs(u.ty - s.y));
            if (d <= H.range && (!best || d < best.d)) best = { s, u, d };
          }
          if (!best) return;
          k += 1;
          this.spillGulpQuiet = k % (H.gulpEvery ?? 3) !== 1;   // ゴクッは、何粒かに 1 回
          this.spillPick(best.u, best.s);
          this.spillGulpQuiet = false;
        }
      });
    }
    return 0.6 + ticks * H.tickSec;
  },

  /**
   * 多段のこぼれ技（2026-11-29）：当たるたびに 1 つぶんこぼれる（あしうら小悪魔の技は、自分のしくみで拍ごとにこぼす）。
   *   最後の拍は、いつもの spillByStrike（技ごとの量）も
   */
  spillMultiHit(e, skillId, index, count) {
    if (!e || this.bound || this.defeated || !this.spillSkillOf(e, skillId)) return 0;
    if (S(this).perHit?.[skillId] != null) return 0;
    const first = index === 0;
    return this.spillFrom(e, 1, { quiet: !first, label: `こぼれた……（${index + 1}/${count}）`, log: `${e.name}の多段の技で、当たるたびに経験値がこぼれる（${count} 回）` });
  },

  /** ほかの子の技で、まき散らす（balance の girls.soleImp.spill.by。拘束のあいだは無し）。こぼれ癖があると、必ず・1 つ多く */
  spillByStrike(e, skillId) {
    const row = S(this).by?.[skillId];
    if (!row || this.bound || !e) return 0;
    const [n, chance, label] = row;
    const habit = weakPct(this.p, 'spillHabit') > 0;
    const tiny = this.shrunk?.() ?? false;   // 小さくされているあいだ：こぼれやすい（たくさんこぼれるのは spillFrom）
    if (!habit && Math.random() >= chance * (tiny ? this.B.girlCombo?.shrinkStrikeChanceMul ?? 1 : 1)) return 0;
    return this.spillFrom(e, n + (habit ? 1 : 0) + this.spillWebAdd(e), { label, log: `${e.name}に押しつぶされて、経験値がまわりにまき散らされた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）` });
  },

  /** こぼれる演出：とろっとしたかたまりが、弧を描いて飛び、床でべちゃっと広がる */
  //   size：経験値の雫の大きさ（1〜4。重なって大きくなったほど、べちゃっと大きく。4：特大）
  spillFlowFx(from, t, kind, delay = 0, size = 1) {
    const L = SPILL_LOOK[kind];
    const T = this.B.tile.size;
    const to = { x: t.x * T + T / 2, y: t.y * T + T / 2 };
    const big = kind !== 'exp';
    const n = big ? 16 : 3 + 2 * size;
    // 2026-11-28：どこに落ちたか分かるように。主人公から落ちる先へ細い線（すぐ消える）→ 弧を描いて飛ぶ → 落ちたマスが光って残る
    this.fx({ type: 'telegraph', delay, from: { x: from.x, y: from.y - 20 }, to, color: L.color, width: big ? 6 : 3, alpha: 0.55, life: 0.55 });
    // 2026-11-29：生々しく。とろっとした太い流れ（大小の粒・泡）が高く弧を描き、べちゃっと落ちて、しぶきの冠が立つ
    const arc = 70 + Math.random() * 70;
    this.fx({ type: 'flow', delay, from: { x: from.x, y: from.y - 20 }, to, shapes: ['dot', 'dot', 'bubble', 'heart'], colors: [L.color, '#ffffff', '#ffd6ec'], count: n + 4, size: [3, big ? 14 : 8 + size * 1.5], life: 0.5, arc, glow: true });
    this.fx({ type: 'flow', delay: delay + 0.06, from: { x: from.x, y: from.y - 20 }, to, shapes: ['dot'], colors: [L.color], count: 3, size: [2, 4], life: 0.62, arc: arc * 0.8 });   // 糸を引いて、遅れて落ちる粒
    this.fx({ type: 'burst', delay: delay + 0.5, x: to.x, y: to.y + 6, shapes: ['dot', 'dot', 'bubble'], colors: [L.color, '#ffffff', '#ffd6ec'], count: n + 6, speed: [60, 170], size: [2, 7], life: 0.6, gravity: 380 });   // しぶきの冠
    this.fx({ type: 'burst', delay: delay + 0.52, x: to.x, y: to.y + 10, shapes: ['dot'], colors: [L.color], count: 6, speed: [20, 60], size: [3, 6], life: 0.8, gravity: 60 });   // 床に飛び散る、重い粒
    this.fx({ type: 'ring', delay: delay + 0.5, x: to.x, y: to.y + 10, r: big ? 34 : 12 + 7 * size, squash: 0.45, color: L.color, width: size >= 2 ? 4 : 3, alpha: 0.85, life: 0.45 });
    this.fx({ type: 'ring', delay: delay + 0.62, x: to.x, y: to.y + 10, r: big ? 48 : 18 + 9 * size, squash: 0.4, color: '#ffffff', width: 2, alpha: 0.5, life: 0.5 });
    this.fx({ type: 'tileMark', delay: delay + 0.45, x: to.x, y: to.y + 4, size: T * (big ? 1 : 0.6 + 0.15 * size), color: L.color, alpha: 0.9, life: 1.6 });
    if (!big && size >= 4) this.fx({ type: 'burst', delay: delay + 0.5, x: to.x, y: to.y - 6, shapes: ['heart', 'dot', 'bubble'], colors: [L.color, '#ff4fa3', '#ffffff'], count: 22, speed: [80, 220], size: [4, 10], life: 0.9, gravity: 300, glow: true });   // 特大：はね上がるしぶき
    if (!big && (size >= 4 || (size >= 2 && Math.random() < 0.35))) this.fx({ type: 'callout', delay: delay + 0.5, x: to.x + 10, y: to.y - 18, text: size >= 4 ? 'どぷっ……♡' : size >= 3 ? 'べちゃっ……' : 'ぴちゃっ', color: L.color, size: 13 + 2 * size, life: 0.8, rise: 10 });
  },

  /**
   * スキルかノードがひとつこぼれる（その階で perFloor まで）。どちらを持っているかで選ぶ（両方なら、くじ）
   * @returns {object|null} 床に落ちたもの
   */
  //   force：その階の上限（perFloor）を越えても、こぼす（こぼれ連鎖の大技・こぼれ拘束）。nodeOnly：スキルウェブのノードだけ
  spillPiece(e, t, { force = false, nodeOnly = false } = {}) {
    const C = S(this).web;
    const run = this.save.currentRun;
    const key = this.floorKey();
    if (!t) return null;
    if (run.spillWebFloor?.key !== key) run.spillWebFloor = { key, n: 0 };
    if (!force && run.spillWebFloor.n >= C.perFloor + (flag(this, 'blessing') ? 1 : 0)) return null;
    if (nodeOnly) {
      const ns = ownedHeroNodes(this.p);
      if (!ns.length) return null;
      const s = this.spillNode(ns[Math.floor(Math.random() * ns.length)], t);
      run.spillWebFloor.n += 1;
      this.spillFlowFx(this.body(this.exp.hero), t, s.kind, 0.35);
      return s;
    }
    const skills = Object.entries(run.runSkills ?? {}).filter(([id, lv]) => lv > (RUN_SKILLS_BY_ID[id]?.weapon ? 1 : 0)).map(([id]) => id).filter((id) => RUN_SKILLS_BY_ID[id]?.active);   // レリックの技能はこぼれない   // 武器技は Lv1 より下がらない
    const nodes = ownedHeroNodes(this.p);
    const rares = Object.keys(RARE_SKILLS).filter((id) => rareOwned(this.p, id));   // 2026-11-29：開いたレアスキルも、まれにこぼれる
    const pickSkill = skills.length && (!nodes.length || Math.random() < C.skillShare);
    let s = null;
    if (rares.length && Math.random() < (C.rareShare ?? 0)) s = this.spillRare(rares[Math.floor(Math.random() * rares.length)], t);
    else if (pickSkill) s = this.spillSkill(skills[Math.floor(Math.random() * skills.length)], t);
    else if (nodes.length) s = this.spillNode(nodes[Math.floor(Math.random() * nodes.length)], t);
    if (!s) return null;
    run.spillWebFloor.n += 1;
    this.spillFlowFx(this.body(this.exp.hero), t, s.kind, 0.35);
    return s;
  },

  /** スキルが 1 段こぼれる（1 段なら、なくなる） */
  spillSkill(id, t) {
    const run = this.save.currentRun;
    const lv = run.runSkills[id];
    if (lv <= 1) {
      delete run.runSkills[id];
      run.skillSlots = (run.skillSlots ?? []).filter((x) => x !== id);
    } else run.runSkills[id] = lv - 1;
    const name = RUN_SKILLS_BY_ID[id]?.name ?? id;
    const s = { x: t.x, y: t.y, kind: 'skill', id, name, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (run.spillPending ??= []).push({ kind: 'skill', id });
    this.spillPieceFx('skill', `スキル「${name}」がこぼれた！`);
    this.emit('log', 'girlNote', { text: `踏みこぼし：スキル「${name}」がこぼれた（踏めば拾い戻せる。女の子に拾われると、なくなる。拾われなければ、階を移ると戻る）` });
    return s;
  },

  /** スキルウェブのノードを閉じる（拠点の強化の段を下げる）。戻すための prev を返す。閉じられなければ null */
  closeHeroNode(id) {
    const p = this.p;
    const def = heroNodeDef(id);
    if (!def?.ups) return null;
    const prev = {};
    p.baseUpgrades ??= {};
    for (const [up, lv] of Object.entries(def.ups)) {
      prev[up] = p.baseUpgrades[up] ?? 0;
      const next = Math.min(prev[up], lv - 1);
      p.baseUpgrades[up] = next;
      if (up === 'maxMp') { this.hs.maxMp = Math.max(1, this.hs.maxMp - (prev[up] - next) * this.B.baseUpgradeValues.maxMp); this.hs.mp = Math.min(this.hs.mp, this.hs.maxMp); }
    }
    return prev;
  },

  /** スキルウェブのノードがひとつこぼれる（そのノードは閉じる） */
  spillNode(id, t) {
    const def = heroNodeDef(id);
    const prev = this.closeHeroNode(id);
    const s = { x: t.x, y: t.y, kind: 'node', id, name: def.name, prev, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (this.p.spillNodePending ??= []).push({ id, prev });
    this.spillPieceFx('node', `スキルウェブ「${def.name}」がこぼれた！`);
    this.emit('log', 'girlNote', { text: `踏みこぼし：スキルウェブのノード「${def.name}」がこぼれて、閉じた（踏めば拾い戻せる。女の子に拾われると、なくなる。拾われなければ、階を移ると戻る）` });
    return s;
  },

  /**
   * レアスキルがこぼれる（2026-11-29）：勇者のウェブのレアスキルが閉じて、床に落ちる。
   *   踏めば拾い戻せる。女の子に拾われると、もう戻らない（ウェブで開き直す）。その子のスキルウェブが 1 周分進む。拾われなければ、階を移ると戻る
   */
  spillRare(id, t) {
    const p = this.p;
    const def = RARE_SKILLS[id];
    const wasEquipped = p.rareEquip === id;
    p.rareSkills[id] = false;
    if (wasEquipped) p.rareEquip = null;
    const s = { x: t.x, y: t.y, kind: 'rare', id, name: def.name, equipped: wasEquipped, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (p.spillRarePending ??= []).push({ id, equipped: wasEquipped });
    this.spillRareFx(t, def.name);
    this.emit('log', 'girlNote', { text: `レアスキル「${def.name}」がこぼれた！（踏めば拾い戻せる。女の子に拾われると、もう戻らない。拾った子のスキルウェブが 1 周分進む。拾われなければ、階を移ると戻る）` });
    return s;
  },

  /** レアスキルがこぼれた：虹色の光の柱・画面のふち・大きな文字・重い鈴 */
  spillRareFx(t, name) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const T = this.B.tile.size;
    const to = { x: t.x * T + T / 2, y: t.y * T + T / 2 };
    const RAINBOW = ['#7ff0ff', '#ffd36b', '#ff8fe0', '#b8a8ff', '#9fffb8'];
    this.fx({ type: 'wash', delay: 0.2, color: '#7ff0ff', alpha: 0.35, mode: 'full', life: 1.6, inSec: 0.05 });
    this.fx({ type: 'flash', delay: 0.2, color: '#ffffff', alpha: 0.4, life: 0.3 });
    this.fx({ type: 'beam', delay: 0.3, from: { x: hb.x, y: hb.y - 30 }, to, color: '#7ff0ff', width: 18, life: 0.9 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.6 + k * 0.18, x: to.x, y: to.y + 6, r: 50 + k * 30, squash: 0.45, color: RAINBOW[k], width: 6, alpha: 0.95, life: 0.8 });
    this.fx({ type: 'burst', delay: 0.6, x: to.x, y: to.y - 10, shapes: ['star', 'heart', 'dot'], colors: RAINBOW, count: 46, speed: [80, 300], size: [4, 11], life: 1.3, gravity: -40, glow: true });
    this.fx({ type: 'tileMark', delay: 0.6, x: to.x, y: to.y + 4, size: T * 1.4, color: '#7ff0ff', alpha: 1, life: 3.5 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 170, text: `◆ レアスキル「${name}」がこぼれた！ ◆`, color: '#7ff0ff', size: 32, wobble: 0.12, life: 3.0 });
    this.fx({ type: 'callout', delay: 1.1, x: hb.x, y: this.head(hero).y - 132, text: '女の子に拾われたら、もう戻らない……', color: '#ffd6ec', size: 18, life: 2.6 });
    this.fx({ type: 'shake', delay: 0.4, power: 1.6 });
    this.emit('se', { id: 'spillNode', delay: 0.3, gain: 1.3 });
    this.emit('se', { id: 'ultimateCharge', delay: 0.5, gain: 0.8 });
  },

  /** レアスキルを女の子に拾われた：その子のスキルウェブが 1 周分進む（3 つのゾーンすべてに、いまの周 1 周分の点） */
  spillRareTaken(u, s) {
    const B = this.B;
    const lap = treeLap(this.p, u.speciesId, B);
    const total = B.skillTree.stageNeed.reduce((a, b) => a + b, 0) * (B.skillTree.laps?.needMul?.[lap - 1] ?? 1);
    this.treeGain(u, { charm: total, cruel: total, tease: total }, u);
    const to = this.body(u);
    const th = this.theme(u);
    const RAINBOW = ['#7ff0ff', '#ffd36b', '#ff8fe0', '#b8a8ff', '#9fffb8'];
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.8, inSec: 0.1 });
    this.fx({ type: 'beam', from: { x: to.x, y: to.y + 20 }, to: { x: to.x, y: to.y - 260 }, color: '#ffd36b', width: 26, life: 1.4 });
    for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: k * 0.15, x: to.x, y: to.y - 20, r: 60 + k * 40, color: RAINBOW[k], width: 7, alpha: 0.95, life: 0.9 });
    this.fx({ type: 'burst', x: to.x, y: this.head(u).y, shapes: ['star', 'heart'], colors: RAINBOW, count: 50, speed: [100, 320], size: [5, 12], life: 1.4, gravity: -60, glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: to.x, y: this.head(u).y - 70, text: `レアスキル「${s.name}」を、飲み込まれた……`, color: '#7ff0ff', size: 26, life: 2.8, wobble: 0.1 });
    const done = lapsDone(this.p, u.speciesId, B);
    this.fx({ type: 'callout', delay: 0.9, x: to.x, y: this.head(u).y - 38, text: `${u.name}のスキルウェブが、1 周分進んだ（${done} 周 回り終えた）`, color: '#ffd36b', size: 20, life: 2.8 });
    this.fx({ type: 'shake', power: 1.4 });
    this.emit('se', { id: 'ultimateBoom', gain: 0.9 });
    this.speak(u, 'これ、すっごく大事なものだったんでしょ？ ……もう、わたしのだよ♡');
    this.emit('log', 'girlNote', { text: `${u.name}が、こぼれたレアスキル「${s.name}」を拾った（もう戻らない。ウェブで開き直す）。${u.name}のスキルウェブが 1 周分進んだ` });
  },

  /** スキル・ノードがこぼれた：大きく知らせる（画面のふち・文字・その種類の音） */
  spillPieceFx(kind, text) {
    const L = SPILL_LOOK[kind];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', delay: 0.3, color: L.color, alpha: 0.3, mode: 'edge', life: 1.4, inSec: 0.05 });
    this.fx({ type: 'flash', delay: 0.3, color: '#ffffff', alpha: 0.25, life: 0.25 });
    this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: this.head(hero).y - 150, text, color: L.color, size: 28, wobble: 0.12, life: 2.4 });
    this.fx({ type: 'shake', delay: 0.35, power: 1.1 });
    this.emit('se', { id: kind === 'skill' ? 'spillSkill' : 'spillNode', delay: 0.3, gain: 1.1 });
  },

  /** 主人公が、こぼれたものの床を踏んだ（sigHeroStepped から）：拾い戻す */
  spillHeroStep(x, y) {
    if (this.defeated) return false;
    const r = heroReclaimRange(this.p);   // 勇者のウェブの外周「拾い戻しの手」：まわり 1 マスも
    const list = this.spills().filter((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) <= r);
    if (!list.length) return false;
    for (const s of list) this.spillPick(this.exp.hero, s, { hero: true });
    return true;
  },

  /** 拾う：その床に立っている子（となりのマスからは拾わない）。主人公が立っていれば、主人公が拾い戻す。古いこぼれ経験値は、しみこんで消える */
  spillPickTurn() {
    const list = this.spills();
    if (!list.length) return;
    const life = S(this).lifeTurns ?? Infinity;
    const old = list.filter((s) => s.kind === 'exp' && (this.exp.turnCount ?? 0) - (s.born ?? 0) >= life);
    if (old.length) {
      this.exp.spills = list.filter((s) => !old.includes(s));
      this.emit('log', 'girlNote', { text: `こぼれ経験値 ${old.length} つが、床にしみこんで消えた` });
      this.exp.refresh?.();
      return this.spillPickTurn();
    }
    for (const s of [...list]) {
      const u = this.exp.unitAt(s.x, s.y);
      if (u === this.exp.hero) this.spillPick(u, s, { hero: true });
      else if (u?.kind === 'enemy' && u.hp > 0 && !u.decoyOf) this.spillPick(u, s);
    }
  },

  /** 拾った：女の子なら、その子が育つ（経験値・スキルウェブ）。主人公なら、こぼした分が戻る */
  spillPick(u, s, { hero = false } = {}) {
    const C = S(this);
    const list = this.spills();
    const i = list.indexOf(s);
    if (i < 0) return;
    list.splice(i, 1);
    // 口移し（2026-11-29）：拾った子が、隣の子へ渡す。渡された子が ×mouthPass.mul で育つ
    let passMul = 1;
    if (!hero) {
      const v = this.spillMouthPass(u, s);
      if (v) { u = v; passMul = C.mouthPass?.mul ?? 2; }
    }
    const L = SPILL_LOOK[s.kind];
    const T = this.B.tile.size;
    const at = { x: s.x * T + T / 2, y: s.y * T + T / 2 };
    const to = this.body(u);
    if (hero) {
      this.spillReturn(s);
      if (s.potion) this.aphroGain(1);   // 媚薬入り：経験値は戻るが、媚薬が溜まる（ウィッチサキュバス）
      this.fx({ type: 'flow', from: at, to: { x: to.x, y: to.y - 20 }, shapes: ['dot', 'star'], colors: [L.color, '#ffffff'], count: 12, size: [3, 7], life: 0.4, glow: true });
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: s.kind === 'exp' ? '拾い戻した' : `「${s.name}」を拾い戻した`, color: L.color, size: s.kind === 'exp' ? 16 : 20, life: 1.6 });
      this.emit('se', { id: 'spillRegain', params: { kind: s.kind } });
      this.emit('log', 'girlNote', { text: s.kind === 'exp' ? `こぼれ経験値を拾い戻した（EXP +${s.exp}）` : `こぼれた「${s.name}」を拾い戻した` });
      this.exp.refresh?.();
      return;
    }
    if (s.potion) {   // 媚薬入りを踏んだ子は、しばらく発情して強くなる（ウィッチサキュバス）
      u.aphroHeatUntil = (this.exp.turnCount ?? 0) + 3;
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 62, text: '発情♡', color: '#ff5fb0', size: 16, life: 1.2 });
    }
    const self = u.speciesId === ID;
    const hugeMul = s.kind === 'exp' && (s.size ?? 1) >= 4 ? C.hugeMul ?? 1 : 1;   // 特大の雫（2026-11-29）：よく育つ
    const mul = (self ? C.pick.selfMul * (flag(this, 'snack') ? 1.5 : 1) : 1) * (isThief(u) ? C.pick.thiefMul : 1) * passMul * hugeMul * webPickMul(this.p, u.speciesId, this.B);   // ウェブの外周「拾い」
    const th = this.theme(u);
    // こぼれ拘束のあいだに拾った：拘束している子のしくみ（とろけバニー：とろけの宴で強くなる）
    if (this.bound?.spill) { const by = this.bound.binders.find((b) => b.unit.id === this.bound.spill.by)?.unit; if (by) this.girlHook('spillFeast', by, u, s); }
    if (s.kind === 'exp') {
      this.gainDrainExperience(u, s.units * mul, { fromHero: false, shown: Math.round(s.exp * mul) });
      this.treeGain(u, scalePts(C.pick.points, mul), u);
      if (!this.spillGulpQuiet) this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 40, text: isThief(u) ? 'いただき〜♡' : self ? 'こぼれた分、いただき♡' : 'ひろった♡', color: th.main, size: 16, life: 1.2 });   // 倒れたあとの回収では、何粒かに 1 回
      if (self && flag(this, 'snack')) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.2));   // 拾い食い（ウェブ）
    } else if (s.kind === 'rare') {
      this.spillForget(s);   // 拾われた：もう戻らない（ウェブで開き直す）
      this.spillRareTaken(u, s);
      this.girlSocketTake(u, s);   // 奪った力の枠に宿る（2026-11-29）
    } else {
      this.spillForget(s);   // 拾われた：もう戻らない
      this.girlSocketTake(u, s);   // 奪った力の枠に宿る（2026-11-29）
      this.gainDrainExperience(u, this.B.rpDrain.expPerLevel * mul, { fromHero: false });
      this.treeGain(u, scalePts(C.pick.webPoints, mul), u);
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: `「${s.name}」を拾われた……`, color: L.color, size: 20, life: 2.2, wobble: 0.08 });
      this.fx({ type: 'wash', color: L.color, alpha: 0.22, mode: 'edge', life: 1.0, inSec: 0.05 });
      this.emit('log', 'girlNote', { text: `${u.name}が、こぼれた${s.kind === 'skill' ? 'スキル' : 'ノード'}「${s.name}」を拾った（もう戻らない。${u.name}のウェブが大きく進む）` });
    }
    this.fx({ type: 'flow', from: at, to: { x: to.x, y: to.y - 20 }, shapes: ['dot', 'heart', 'star'], colors: [L.color, '#ffffff', th.main], count: 12, size: [3, 8], life: 0.45, glow: true });
    this.emit('se', { id: 'spillPick', tx: u.tx, ty: u.ty, params: { kind: s.kind } });
    // 2026-11-28：女の子が飲み込んだ：ゴクッ。雫が大きいほど大きく、深く（主人公の耳もとで聞かせる。場所で小さくしない）
    const big = s.kind !== 'exp' ? 3 : Math.min(4, s.size ?? 1);   // 4：特大（ゴクッ、ゴクッ……ゴクン）
    if (!this.spillGulpQuiet) this.emit('se', { id: 'spillGulp', delay: 0.18, gain: 0.7 + 0.35 * big, params: { size: big, web: s.kind !== 'exp' } });
    if (!this.spillGulpQuiet) this.fx({ type: 'callout', delay: 0.2, x: to.x + 56, y: this.head(u).y + 14, text: big >= 4 ? 'ゴクッ、ゴクッ……ゴクン♡♡' : big >= 3 ? 'ゴクッ……ゴクン♡' : big >= 2 ? 'ゴクッ♡' : 'こくっ', color: th.main, size: 14 + 4 * big, life: 1.0, rise: 12, wobble: 0.06 });
    this.exp.refresh?.();
  },

  /** 主人公のもとへ戻す（拾い戻した） */
  spillReturn(s) {
    if (s.kind === 'exp') { this.heroRegainExp(s.exp); return; }
    this.spillForget(s);
    if (s.kind === 'skill') this.restoreSpilledSkill(s.id);
    else if (s.kind === 'rare') this.restoreSpilledRare(s.id, s.equipped);
    else this.restoreSpilledNode(s.prev);
  },

  /** 戻す予定の一覧から外す */
  spillForget(s) {
    const L = s.kind === 'skill' ? this.save.currentRun.spillPending ?? [] : s.kind === 'node' ? this.p.spillNodePending ?? [] : s.kind === 'rare' ? this.p.spillRarePending ?? [] : [];
    const k = L.findIndex((x) => x.id === s.id);
    if (k >= 0) L.splice(k, 1);
  },

  /** こぼれたレアスキルが戻る（拾い戻した・階を移った）。持っていたものなら、持ち直す */
  restoreSpilledRare(id, equipped = false) {
    const p = this.p;
    p.rareSkills ??= {};
    p.rareSkills[id] = true;
    if (equipped && !p.rareEquip) p.rareEquip = id;
  },

  restoreSpilledSkill(id) {
    const run = this.save.currentRun;
    run.runSkills ??= {};
    run.runSkills[id] = (run.runSkills[id] ?? 0) + 1;
    run.skillSlots ??= [];
    if (!run.skillSlots.includes(id)) run.skillSlots.push(id);
  },

  restoreSpilledNode(prev) {
    const p = this.p;
    for (const [up, lv] of Object.entries(prev ?? {})) {
      const cur = p.baseUpgrades[up] ?? 0;
      if (lv <= cur) continue;
      p.baseUpgrades[up] = lv;
      if (up === 'maxMp') this.hs.maxMp += (lv - cur) * this.B.baseUpgradeValues.maxMp;
    }
  },

  /**
   * 媚薬が溜まる（ウィッチサキュバスの媚薬入りの雫を踏んだ。2026-11-27）：1 つごとに我慢の最大値 -mpMaxCut、
   *   一時状態「媚薬」（吸われやすい）。絶頂が終わる・階を移ると、抜ける（aphroClear）
   */
  aphroGain(n = 1) {
    const P = webCfg(this.p, 'witchSuccubus', this.B)?.potion;   // スキルウェブで変わる（媚薬の重なりの上限 など）
    if (!P) return 0;
    const run = this.save.currentRun;
    const a = (run.aphro ??= { stacks: 0, cut: 0 });
    const max = P.stackMax;
    const add = Math.max(0, Math.min(n, max - a.stacks));
    if (!add) return 0;
    const hs = this.hs;
    const cut = Math.max(1, Math.round((hs.maxMp + a.cut) * P.mpMaxCut * add));
    hs.maxMp = Math.max(1, hs.maxMp - cut);
    hs.mp = Math.min(hs.mp, hs.maxMp);
    a.cut += cut;
    a.stacks += add;
    this.handleEvents(this.conditions.addStatus('aphro', 99), null, null);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 74, text: `媚薬 ×${a.stacks}（我慢の最大値 -${cut}）`, color: '#ff5fb0', size: 18, life: 1.8, wobble: 0.06 });
    this.fx({ type: 'wash', color: '#ff5fb0', alpha: 0.18, mode: 'edge', life: 1.0, inSec: 0.05 });
    this.emit('log', 'girlNote', { text: `媚薬入りの雫を踏んで、媚薬が溜まった（${a.stacks} つ。我慢の最大値 -${a.cut}・吸われやすい。絶頂が終わるか、階を移ると抜ける）` });
    this.emit('persist');
    return add;
  },

  /** 媚薬が抜ける（絶頂が終わった・階を移った）：下がっていた我慢の最大値が戻る */
  aphroClear() {
    const run = this.save.currentRun;
    const a = run.aphro;
    if (!a?.stacks) return;
    this.hs.maxMp += a.cut;
    run.aphro = null;
    this.conditions.consume?.('aphro');
    this.emit('log', 'girlNote', { text: '媚薬が抜けた（我慢の最大値が戻った）' });
  },

  /** 経験値が戻る（レベルも上がる。上がっても HP は回復しない） */
  heroRegainExp(amount) {
    const { B, hs } = this;
    hs.exp += Math.max(0, Math.round(amount));
    while (hs.level < B.battle.heroLevelMax && hs.exp >= expNeeded(hs.level, B)) {
      hs.exp -= expNeeded(hs.level, B);
      hs.level += 1;
      hs.hpLevel = Math.max(hs.hpLevel ?? hs.level - 1, hs.level - 1);
      if (hs.level > hs.hpLevel) { hs.maxHp += B.battle.levelUp.hp; hs.hpLevel = hs.level; }
      hs.maxMp += B.battle.levelUp.mp;
    }
    this.emit('persist');
  },

  /**
   * 拾いに行く（敵の番）：近くにこぼれがあれば、そちらへ 1 歩。歩いたら true
   *   シーフ系統の子：何より先に、遠くからでも（主人公の隣にいても）。あしうら小悪魔もよく拾いに行く
   */
  spillSeek(e, dist) {
    const list = this.spills();
    if (!list.length || e.decoyOf || evOutsider(this, e)) return false;
    const C = S(this).seek;
    const thief = isThief(e);
    const self = e.speciesId === ID;
    const reach = webPickReach(this.p, e.speciesId, this.B);   // ウェブの外周「拾い」：遠くのこぼれにも気づく（拾いに来やすい）
    const range = (thief ? C.thief : self ? C.self : flag(this, 'gather') ? C.othersUp : C.others) + reach;
    const chance = thief ? C.thiefChance : self ? C.selfChance : flag(this, 'gather') ? C.chanceUp : C.chance;
    if (dist <= 1 && !thief) return false;   // 主人公の隣にいる子は、まず主人公（あしうら小悪魔も。シーフだけは、こぼれが先）
    const t = list.filter((s) => chebyshev(s.x, s.y, e.tx, e.ty) <= range)
      .sort((a, b) => (b.kind !== 'exp') - (a.kind !== 'exp') || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];   // スキル・ノードを先に
    if (!t || Math.random() >= chance) return false;
    const moved = evStepTo(this, e, t);
    if (moved) { e.fromX = e.tx; e.fromY = e.ty; this.actedThisTurn = true; this.spillPickTurn(); }
    return moved;
  },

  /** シーフ系統は、自分のしくみ（盗んで逃げる など）より先に、こぼれを拾いに行く（exploration の敵の番のはじめ） */
  spillFirst(e, dist) {
    if (!isThief(e) || this.bound || !this.spills().length) return false;
    return this.spillSeek(e, dist);
  },

  /** 階を移る（floorStart）：拾われなかったスキル・ノードは戻り、こぼれ経験値は消える */
  spillFloorStart() {
    const left = (this.exp.spills ?? []).filter((s) => s.kind === 'exp').length;
    this.exp.spills = [];
    const run = this.save.currentRun;
    const p = this.p;
    const names = [];
    for (const x of run.spillPending ?? []) { this.restoreSpilledSkill(x.id); names.push(RUN_SKILLS_BY_ID[x.id]?.name ?? x.id); }
    run.spillPending = [];
    for (const x of p.spillNodePending ?? []) { this.restoreSpilledNode(x.prev); names.push(heroNodeDef(x.id)?.name ?? x.id); }
    p.spillNodePending = [];
    for (const x of p.spillRarePending ?? []) { this.restoreSpilledRare(x.id, x.equipped); names.push(RARE_SKILLS[x.id]?.name ?? x.id); }
    p.spillRarePending = [];
    // 前の作りの残り（拠点の強化の段がひとつ）
    for (const id of p.spillWebPending ?? []) p.baseUpgrades[id] = (p.baseUpgrades[id] ?? 0) + 1;
    p.spillWebPending = [];
    if (names.length) this.emit('log', 'girlNote', { text: `拾われなかったものが、戻ってきた（${names.join('・')}）` });
    if (left) this.emit('log', 'girlNote', { text: `こぼれ経験値 ${left} つは、拾われないまま消えた` });
  }
};

function scalePts(pts, mul) {
  return Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, v * mul]));
}
