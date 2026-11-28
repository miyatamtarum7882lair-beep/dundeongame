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

const ID = 'soleImp';
const S = (c) => c.B.girls.soleImp.spill;
const flag = (c, id) => treeFlag(c.p, ID, `sole.${id}`, c.B);
export const SPILL_LOOK = {
  exp: { color: '#ff7ab8', rgb: '255,122,184', label: 'こぼれ経験値' },
  skill: { color: '#ffd36b', rgb: '255,211,107', label: 'こぼれたスキル' },
  node: { color: '#7fd8ff', rgb: '127,216,255', label: 'こぼれたノード' }
};
export const isThief = (u) => lineageOf(u?.speciesId) === 'thief';

/** 主人公のスキルウェブの、持っているノード（中央・まれなスキルは除く） */
export function ownedHeroNodes(p) {
  const out = [];
  for (const zone of ['charm', 'cruel', 'tease']) for (const kind of ['M', 'm']) {
    const list = HERO_WEB[zone]?.[kind === 'M' ? 'major' : 'minor'] ?? [];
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
  spillFrom(e, n, { piece = false, web = false, seq = null, label = null, log = null, near = false } = {}) {
    const C = S(this);
    piece ||= web;
    if (n <= 0 || this.defeated) return 0;   // 回想・模擬戦でも、こぼれる（終わると保存データごと元に戻るので、結果は残らない）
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
        drops += 1;
        this.spillFlowFx(hb, t, 'exp', drops * 0.035, s.size);
      }
      lost += res.lost;
      made += 1;
    }
    if (piece) { const t = this.spillTiles(1, near)[0]; if (t) this.spillPiece(e, t); }
    if (!made) return 0;
    this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 26, text: `EXP -${lost}`, style: 'exp', big: made >= 3, drain: e?.id });
    const [k, total] = seq ?? [made, made];
    // まき散らした：ドレインパルスと同じく、その子のチャームポイントの絵が出ていれば、絵の上にも（drain・hold）
    const text = label ?? (total > 1 ? `踏みこぼし……（${k}/${total}）` : '踏みこぼし……経験値がこぼれた');
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110 - 6 * (k - 1), text: `${text}　×${drops}${grown ? '♡' : ''}`, color: SPILL_LOOK.exp.color, size: 20 + Math.min(8, 2 * k), wobble: 0.08, life: 1.4, ...(e?.id != null ? { drain: e.id, hold: true } : {}) });
    this.emit('se', { id: 'expLeak', gain: 0.8, params: { k: Math.min(1, 0.3 + 0.15 * k) } });
    this.emit('se', { id: 'spillDrop', gain: 0.9 + 0.05 * k, params: { n: drops } });
    if (k === total) this.emit('log', 'girlNote', { text: log ?? `踏みこぼし：${e?.name ?? 'あしうら小悪魔'}にほぐされて、経験値が ${total} つぶん、まわりにまき散らされた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）` });
    this.exp.refresh?.();
    return made;
  },

  /**
   * 粒の落ちる先（2026-11-28）：spread マスの床。mergeChance で、もうある経験値の雫のマス（同じマスに重なって大きくなる）。
   *   床の雫が maxOnMap に達したら、もうある雫へ。near：すぐ隣のマスだけ
   */
  spillDropTile(near = false) {
    const C = S(this);
    const hero = this.exp.hero;
    const [r0, r1] = near ? [1, 1] : C.spread;
    const st = this.exp.map.stairs;
    const list = this.spills();
    const inRing = (x, y) => { const d = Math.max(Math.abs(x - hero.tx), Math.abs(y - hero.ty)); return d >= r0 && d <= r1; };
    const drops = list.filter((s) => s.kind === 'exp' && (s.size ?? 1) < 3 && inRing(s.x, s.y) && !this.exp.unitAt(s.x, s.y));
    const full = list.length >= C.maxOnMap;
    if (drops.length && (full || Math.random() < (C.mergeChance ?? 0))) return drops[Math.floor(Math.random() * drops.length)];
    if (!full) {
      const taken = new Set(list.map((s) => `${s.x},${s.y}`));
      const free = [];
      for (let dy = -r1; dy <= r1; dy++) for (let dx = -r1; dx <= r1; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < r0) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || taken.has(`${x},${y}`) || (st && st.x === x && st.y === y)) continue;
        free.push({ x, y });
      }
      if (free.length) return free[Math.floor(Math.random() * free.length)];
    }
    const any = list.filter((s) => s.kind === 'exp' && inRing(s.x, s.y));
    return any.length ? any[Math.floor(Math.random() * any.length)] : null;
  },

  /** 粒を床に落とす。そのマスに経験値の雫があれば、まとまって大きくなる（count 1：小・2：中・3 から：大） */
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
    s.size = Math.min(3, s.count);
    return s;
  },

  /** ほかの子の技で、まき散らす（balance の girls.soleImp.spill.by。拘束のあいだは無し）。こぼれ癖があると、必ず・1 つ多く */
  spillByStrike(e, skillId) {
    const row = S(this).by?.[skillId];
    if (!row || this.bound || !e) return 0;
    const [n, chance, label] = row;
    const habit = weakPct(this.p, 'spillHabit') > 0;
    const tiny = this.shrunk?.() ?? false;   // 小さくされているあいだ：こぼれやすい（たくさんこぼれるのは spillFrom）
    if (!habit && Math.random() >= chance * (tiny ? this.B.girlCombo?.shrinkStrikeChanceMul ?? 1 : 1)) return 0;
    return this.spillFrom(e, n + (habit ? 1 : 0), { label, log: `${e.name}に押しつぶされて、経験値がまわりにまき散らされた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）` });
  },

  /** こぼれる演出：とろっとしたかたまりが、弧を描いて飛び、床でべちゃっと広がる */
  //   size：経験値の雫の大きさ（1〜3。重なって大きくなったほど、べちゃっと大きく）
  spillFlowFx(from, t, kind, delay = 0, size = 1) {
    const L = SPILL_LOOK[kind];
    const T = this.B.tile.size;
    const to = { x: t.x * T + T / 2, y: t.y * T + T / 2 };
    const big = kind !== 'exp';
    const n = big ? 16 : 3 + 2 * size;
    this.fx({ type: 'flow', delay, from: { x: from.x, y: from.y - 20 }, to, shapes: ['dot', 'dot', 'heart'], colors: [L.color, '#ffffff'], count: n, size: [4, big ? 13 : 7 + size], life: 0.5, arc: 80, glow: true });
    this.fx({ type: 'burst', delay: delay + 0.5, x: to.x, y: to.y + 6, shapes: ['dot'], colors: [L.color, '#ffffff'], count: n, speed: [30, 90], size: [3, 7], life: 0.55, gravity: 160 });
    this.fx({ type: 'ring', delay: delay + 0.5, x: to.x, y: to.y + 10, r: big ? 34 : 12 + 7 * size, squash: 0.45, color: L.color, width: size >= 2 ? 4 : 3, alpha: 0.85, life: 0.45 });
  },

  /**
   * スキルかノードがひとつこぼれる（その階で perFloor まで）。どちらを持っているかで選ぶ（両方なら、くじ）
   * @returns {object|null} 床に落ちたもの
   */
  spillPiece(e, t) {
    const C = S(this).web;
    const run = this.save.currentRun;
    const key = this.floorKey();
    if (run.spillWebFloor?.key !== key) run.spillWebFloor = { key, n: 0 };
    if (run.spillWebFloor.n >= C.perFloor + (flag(this, 'blessing') ? 1 : 0)) return null;
    const skills = Object.entries(run.runSkills ?? {}).filter(([id, lv]) => lv > (RUN_SKILLS_BY_ID[id]?.weapon ? 1 : 0)).map(([id]) => id).filter((id) => RUN_SKILLS_BY_ID[id]?.active);   // レリックの技能はこぼれない   // 武器技は Lv1 より下がらない
    const nodes = ownedHeroNodes(this.p);
    const pickSkill = skills.length && (!nodes.length || Math.random() < C.skillShare);
    let s = null;
    if (pickSkill) s = this.spillSkill(skills[Math.floor(Math.random() * skills.length)], t);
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
    const s = this.spills().find((q) => q.x === x && q.y === y);
    if (!s || this.defeated) return false;
    this.spillPick(this.exp.hero, s, { hero: true });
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
    const mul = (self ? C.pick.selfMul * (flag(this, 'snack') ? 1.5 : 1) : 1) * (isThief(u) ? C.pick.thiefMul : 1);
    const th = this.theme(u);
    if (s.kind === 'exp') {
      this.gainDrainExperience(u, s.units * mul, { fromHero: false, shown: Math.round(s.exp * mul) });
      this.treeGain(u, scalePts(C.pick.points, mul), u);
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 40, text: isThief(u) ? 'いただき〜♡' : self ? 'こぼれた分、いただき♡' : 'ひろった♡', color: th.main, size: 16, life: 1.2 });
      if (self && flag(this, 'snack')) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.2));   // 拾い食い（ウェブ）
    } else {
      this.spillForget(s);   // 拾われた：もう戻らない
      this.gainDrainExperience(u, this.B.rpDrain.expPerLevel * mul, { fromHero: false });
      this.treeGain(u, scalePts(C.pick.webPoints, mul), u);
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: `「${s.name}」を拾われた……`, color: L.color, size: 20, life: 2.2, wobble: 0.08 });
      this.fx({ type: 'wash', color: L.color, alpha: 0.22, mode: 'edge', life: 1.0, inSec: 0.05 });
      this.emit('log', 'girlNote', { text: `${u.name}が、こぼれた${s.kind === 'skill' ? 'スキル' : 'ノード'}「${s.name}」を拾った（もう戻らない。${u.name}のウェブが大きく進む）` });
    }
    this.fx({ type: 'flow', from: at, to: { x: to.x, y: to.y - 20 }, shapes: ['dot', 'heart', 'star'], colors: [L.color, '#ffffff', th.main], count: 12, size: [3, 8], life: 0.45, glow: true });
    this.emit('se', { id: 'spillPick', tx: u.tx, ty: u.ty, params: { kind: s.kind } });
    this.exp.refresh?.();
  },

  /** 主人公のもとへ戻す（拾い戻した） */
  spillReturn(s) {
    if (s.kind === 'exp') { this.heroRegainExp(s.exp); return; }
    this.spillForget(s);
    if (s.kind === 'skill') this.restoreSpilledSkill(s.id);
    else this.restoreSpilledNode(s.prev);
  },

  /** 戻す予定の一覧から外す */
  spillForget(s) {
    const L = s.kind === 'skill' ? this.save.currentRun.spillPending ?? [] : s.kind === 'node' ? this.p.spillNodePending ?? [] : [];
    const k = L.findIndex((x) => x.id === s.id);
    if (k >= 0) L.splice(k, 1);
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
    const range = thief ? C.thief : self ? C.self : flag(this, 'gather') ? C.othersUp : C.others;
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
