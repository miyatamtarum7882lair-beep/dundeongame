// File: src/battle/spill/drop.js
// 床へこぼす：散る場所をえらぶ、床の経験値を置く、音の大きさ
import { shuffle } from '../../core/util.js';
import { S, STAT_KINDS, SPILL_LOOK } from './common.js';
import { hasLevels, standLow, standTop, underAt } from '../../dungeon/levels.js';
import { heroSpillLocked, heroSpillSkipChance } from '../heroUps.js';
import { lapsDone, webOpenCount, WEB_NODE_TOTAL, webSpillAdd, webSpillSkills } from '../skillTree.js';

export const spillDropMethods = {
  /** こぼれ技以外のこぼれ（2026-12-06）：その種類の確率に通ったか（balance の spill.other） */
  spillOtherOk(kind) {
    const k = S(this).other?.[kind];
    return k == null || Math.random() < k;
  },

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
    const loose = false;   // まずは、見えている（探索済みの）マスだけ（spillSeen）
    for (let r = r0; r <= r1 && out.length < n; r++) {
      const ring = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || taken.has(`${x},${y}`) || (st && st.x === x && st.y === y) || !this.spillSeen(x, y, loose)) continue;
        ring.push({ x, y });
      }
      shuffle(ring, Math.random);
      for (const p of ring) { if (out.length >= n) break; out.push(p); taken.add(`${p.x},${p.y}`); }
    }
    // 2026-11-29 直し：まわりが埋まっている（拘束中・狭い通路）と、何もこぼれなかった → もっと外へ広げて、それでも無ければ、雫の上に重ねる
    if (out.length < n) {
      const more = this.spillFreeTiles(r1 + 1, r1 + 8, taken);
      for (const p of more) { if (out.length >= n) break; out.push(p); taken.add(`${p.x},${p.y}`); }
    }
    if (out.length < n) {
      const stack = this.spills().filter((s) => !this.exp.unitAt(s.x, s.y))
        .sort((a, b) => Math.max(Math.abs(a.x - hero.tx), Math.abs(a.y - hero.ty)) - Math.max(Math.abs(b.x - hero.tx), Math.abs(b.y - hero.ty)));
      for (const s of stack) { if (out.length >= n) break; out.push({ x: s.x, y: s.y }); }
    }
    // それでも無い（まわりが、まだ見ていないマスだけ）：見ていないマスにも落とし、そのマスを見えるようにする
    if (out.length < n) {
      const more = this.spillFreeTiles(r0, r1 + 8, taken, true);
      for (const p of more) { if (out.length >= n) break; this.spillReveal(p); out.push(p); taken.add(`${p.x},${p.y}`); }
    }
    return out;
  },

  /**
   * そのマスに、こぼれを落としてよいか（2026-11-29）：見えている（探索済みの）マスだけ。
   *   前は、見ていない暗いマスにも落ちていて、雫は描かれない（dungeonView は探索済みのマスだけ描く）ので、大量にこぼすと消えたように見えた
   *   loose：見ていないマスでもよい（最後の手段。落としたら spillReveal で見えるようにする）
   */
  spillSeen(x, y, loose = false) {
    if (!this.spillLevelOk(x, y)) return false;
    if (loose) return true;
    const m = this.exp.map;
    return !m?.explored || Boolean(m.explored[y * m.w + x]);
  },

  /**
   * 高さの上で、そこへ落ちてよいか（2026-12-17）：主人公より高い床（1 段を越えて上）には落ちない。
   *   地下室・すり鉢の底など、低い所にいるあいだ（上の階が見えなくなる。ui/dungeonView.js の cellarK）は、低い所の床だけ。
   *   前は、地下室の壁の向こうの上の階の床にも落ちて、雫が見えず、光る印だけが上の階の高さに浮いて出ていた
   */
  spillLevelOk(x, y) {
    const m = this.exp.map;
    const hero = this.exp.hero;
    if (!hero || !m || !hasLevels(m)) return true;
    if (standLow(m, x, y) > standTop(m, hero.tx, hero.ty) + 1) return false;
    const low = underAt(m, hero.tx, hero.ty);
    return !low || m.heightAt(x, y) < 0;
  },

  /** 見ていないマスに落とした：そのマスを見えるようにする（落ちた雫が、見えないまま残らないように） */
  spillReveal(t) {
    const m = this.exp.map;
    if (t && m?.explored) m.explored[t.y * m.w + t.x] = 1;
  },

  /** 主人公から r0〜r1 マスの、空いた床（近い順。人・雫・階段・taken を除く） */
  spillFreeTiles(r0, r1, taken = null, loose = false) {
    const hero = this.exp.hero;
    const st = this.exp.map.stairs;
    const used = taken ?? new Set(this.spills().map((s) => `${s.x},${s.y}`));
    const out = [];
    for (let r = Math.max(1, r0); r <= r1; r++) {
      const ring = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || used.has(`${x},${y}`) || (st && st.x === x && st.y === y) || !this.spillSeen(x, y, loose)) continue;
        ring.push({ x, y });
      }
      shuffle(ring, Math.random);
      out.push(...ring);
    }
    // 壁の向こうの部屋は、あとまわし（2026-12-31）：歩いて行くと遠回りになる所に落ちた雫は、拾いに行けなかった
    if (out.length > 1) {
      const m = this.exp.map, walk = this.exp.climbDistances?.((x, y) => this.exp.walk(x, y), hero.tx, hero.ty) ?? null;
      const far = (p) => { const d = walk ? walk[p.y * m.w + p.x] : 0; return d < 0 || d > 2 * Math.max(Math.abs(p.x - hero.tx), Math.abs(p.y - hero.ty)) + 2 ? 1 : 0; };
      if (walk) out.sort((a, b) => far(a) - far(b));   // 同じ組の中では、近い順のまま（安定な並べかえ）
    }
    return out;
  },

  /**
   * 踏みこぼし：n つの経験値（と、piece ならスキルかノードをひとつ）が、主人公からこぼれて床に落ちる
   * @returns {number} こぼれた経験値の数
   */
  //   seq：[何つ目, 全部で]（拍ごとに 1 つずつこぼすとき。知らせは 1 つ目、ログは最後に）
  //   label・log：あしうら小悪魔以外の子がこぼさせたときの言葉（ウィッチサキュバス）。near：すぐ隣のマスだけ
  //   noCallout：大きな知らせ（callout）を出さない（遠距離攻撃は、当たった札にまとめる。2026-11-29）。spillLastLost：この回でこぼれた経験値
  spillFrom(e, n, { piece = false, web = false, seq = null, label = null, log = null, near = false, quiet = false, noCallout = false } = {}) {
    const C = S(this);
    this.spillLastLost = 0;
    piece ||= web;
    if (n <= 0 || this.defeated) return 0;
    if (this.afterglowShield?.()) return 0;   // 余韻の守り（2026-12-04）：こぼれない
    // まき散らしの技を受けた（2026-11-29）：このあと果てると、絶頂のドレインのたびに、まき散らす（quiet＝絶頂のドレインのまき散らし自身は数えない）
    if (!quiet && e?.kind === 'enemy') this.save.currentRun.spillPrime = { turn: this.exp.turnCount ?? 0, by: e.id, skill: this.spillSkillNow ?? null };   // 回想・模擬戦でも、こぼれる（終わると保存データごと元に戻るので、結果は残らない）
    // 勇者のウェブの外周（2026-11-29）：こぼれぬ器（量が半分・能力はこぼれない）・こぼれ止め（1 つぶんごとに、こぼれない確率）
    {
      if (heroSpillLocked(this.save)) { n = Math.max(0, Math.round(n * (this.B.rareSkills.spillMul ?? 0.5))); piece = false; web = false; }
      const skip = heroSpillSkipChance(this.p, this.B);
      if (skip > 0) { let k = 0; for (let i = 0; i < n; i++) if (Math.random() >= skip) k += 1; n = k; }
      if (n <= 0 && !piece) return 0;
    }
    // 包囲されている（2026-11-30。combatTactics.js）：こぼれる量が増える
    if (!quiet && this.surrounded?.()) n += this.B.girlTactics?.surround?.spillAdd ?? 0;
    if (!quiet) n += this.areaSpillAdd?.() ?? 0;   // 舞台に上げられている・粘液の溜まり場（2026-11-30。combatAreas.js）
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
      const t0 = this.spillDropTile(near);   // 2026-11-29：落ちる先が無ければ、経験値も減らさない（前は、減ったのに何も落ちなかった）
      if (!t0) break;
      const res = this.drainHeroExp(0, { exact: this.expForLevels(this.spillLevels()), quiet: true });
      if (!(res?.lost > 0)) break;
      this.expLedger = Math.max(0, (this.expLedger ?? 0) - res.lost);   // 吸った子のものではない（拾った子が、あとで得る）
      // 1 つぶんを split 粒に分けて、まき散らす（総量は同じ）。同じマスに落ちた粒は、まとまって大きくなる
      const k = Math.min(split, res.lost);
      for (let j = 0; j < k; j++) {
        const t = j === 0 ? t0 : this.spillDropTile(near);   // 1 粒目は、確かめたマス（探し直すと、床の上限で古い雫を余計に消す）
        if (!t) break;
        const exp = Math.floor(res.lost / k) + (j < res.lost % k ? 1 : 0);
        const s = this.spillDrop(t, exp, res.units / k, (res.levelsLost ?? 0) / k);
        if (s.count > 1) grown += 1;
        if (s.size >= 4 && s.count === (C.hugeAt ?? 4)) huge += 1;
        drops += 1;
        if (drops <= 4) this.emit('se', { id: 'spillSplat', tx: t.x, ty: t.y, delay: 0.5 + drops * 0.035 + 0.04 * Math.random(), gain: 0.55 + 0.12 * Math.min(4, s.size ?? 1), params: { size: s.size ?? 1 } });   // 落ちた場所で、べちゃっ（2026-11-29）
        this.spillFlowFx(hb, t, 'exp', drops * 0.035, s.size);
      }
      lost += res.lost;
      made += 1;
    }
    if (piece) { const t = this.spillTiles(1, near)[0]; if (t) this.spillPiece(e, t); }
    if (made) for (const k of STAT_KINDS) this.spillStatTry(k, quiet, near);   // 雪辱ポイント・鍛えた我慢の最大値・部位への抵抗も、こぼれる（2026-11-29）
    if (!made) return 0;
    this.spillLastLost = lost;
    if (this.exp.map.domains) this.domainFed();   // 蜜室が広がる（2026-12-30。combatGirlDomain.js）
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
    // やられ（2026-11-29）：主人公が、びくっと身をすくめる（絶頂のドレインに合わせたまき散らしは、絶頂の動きのまま）
    if (!quiet && !this.climax.isClimax()) {
      this.emit('anim', { unit: hero, tag: 'hit' });
      this.emit('se', { id: 'heroFlinch', gain: 0.6 + 0.08 * Math.min(5, made) });
      this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y + 6, shapes: ['dot', 'heart'], colors: ['#ffffff', '#ff9fd0'], count: 6 + 2 * Math.min(5, made), speed: [40, 90], size: [2, 5], life: 0.45, gravity: 80 });
    }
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
    if (!noCallout) this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110 - 6 * (k - 1), text: `${text}　×${drops}${grown ? '♡' : ''}`, color: SPILL_LOOK.exp.color, size: 20 + Math.min(8, 2 * k), wobble: 0.08, life: 1.4, ...(e?.id != null ? { drain: e.id, hold: true } : {}) });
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
    let loose = false;   // まずは、見えている（探索済みの）マスだけ（spillSeen）
    const freeIn = (a, b) => {
      const free = [];
      for (let dy = -b; dy <= b; dy++) for (let dx = -b; dx <= b; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (d < a || d > b) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || taken.has(`${x},${y}`) || (st && st.x === x && st.y === y) || !this.spillSeen(x, y, loose)) continue;
        free.push({ x, y });
      }
      return free;
    };
    let free = freeIn(r0, r1);
    if (!free.length) free = freeIn(r1 + 1, r1 + (C.spreadMore ?? 3));   // 近くが雫でいっぱい：外側へ（2026-11-29：すぐ隣だけ（拘束中）でも）
    if (!free.length) free = freeIn(r1 + (C.spreadMore ?? 3) + 1, r1 + 10);   // それでも無い：もっと外へ
    if (free.length) return free[Math.floor(Math.random() * free.length)];   // 2026-11-29：床の雫の上限（maxOnMap）は、なくした
    if (drops.length) return drops[Math.floor(Math.random() * drops.length)];
    const any = list.filter((s) => s.kind === 'exp' && inRing(s.x, s.y));
    if (any.length) return any[Math.floor(Math.random() * any.length)];
    // 2026-11-29：まわりに床も雫も無い：どこかの経験値の雫（人が立っていない）に重ねる。それも無ければ、ほかの雫のマスに
    const far = list.filter((s) => s.kind === 'exp' && !this.exp.unitAt(s.x, s.y));
    if (far.length) return far[Math.floor(Math.random() * far.length)];
    const other = list.filter((s) => !this.exp.unitAt(s.x, s.y));
    if (other.length) return { x: other[0].x, y: other[0].y };
    // 最後の手段：見ていないマスにも落とし、そのマスを見えるようにする
    loose = true;
    const dark = freeIn(r0, r1 + 10);
    if (!dark.length) return null;
    const t = dark[Math.floor(Math.random() * dark.length)];
    this.spillReveal(t);
    return t;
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
  }
};
