// File: src/battle/combatSpite.js
// 2026-11-30：ハメの追加（docs/hame-ideas.md の 3・6・13・14・18）と、女の子が主人公にとっていちばん嫌な行動をとるしくみ。数値は balance.spite
//   3  蹴り飛ばし：主人公が雫に近づくと、雫のそばの子が「蹴り飛ばす」を予告し、次の番に遠くへ蹴る。蹴られた瞬間、主人公からまき散らしが起きる。
//      蹴られた経験値の雫は、落ちた先で、いくつかに飛び散る
//   6  追い込み漁：気づいた子が 2 人以上いると、まわりでいちばん逃げ場の無い所（壁ぎわ・行き止まり・粘液の溜まり場）を見つけ、
//      主人公の反対側へ回り込んでから迫る（主人公が逃げる先が、その袋小路になる）。階段に向かうと、ひとりが階段の前をふさぐ
//   13 最後のひとつ狙い：レベルが低く、残っている能力が 1 種類だけになると、全員がそれを狙う（技が当たるたびに、それを取る）
//   14 空っぽ認定：レベルが低く、能力をすべて取り切られると「空っぽ」。そのあとは、技が当たるたびに永続デバフ（◯◯に弱い）が刻まれる
//   18 保証人：感覚共有でつながった冒険者が「保証人」にされる。すぐには吸い尽くされず、じっくりいたぶられる（2026-12-01）。
//      主人公が保証人から離れるほど、主人公のこぼれ・弱さ・我慢の削れが大きくなる（guarantorTurn）
//   いちばん嫌な行動（spiteWeights・spiteDenyKey）：弱い部位の技・我慢が少ないときの拘束・背中からの技・拾い戻そうとしている雫の横取り
import { chebyshev } from '../dungeon/gridMath.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';
import { weakPct } from './weakness.js';
import { SKILL_DEFS } from '../data/skills.js';
import { isBehindHero } from './combatLure.js';
import { DECO } from '../dungeon/generate.js';
import { combosWith } from '../data/girlCombos.js';
import { styleIdOf } from '../data/enemyStyles.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SP = (c) => c.B.spite;
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KICK_LINES = ['えいっ♡ ……取りに行かせてあげない', 'あーあ、飛んでっちゃった♡ ほら、取ってきて？', 'それ、あなたの？ ……もう、遠いね♡', '拾わせると思った？'];
const HERD_LINES = ['そっちは、行き止まりだよ♡', 'みんな、あっちから回って♡ ……ほら、逃げて逃げて', 'ゆっくり、追い込んであげる♡'];
const GUARD_LINES = ['どこ行くの？ ……出口は、こっちじゃないよ♡', '帰さないよ♡ まだ、残ってるでしょ？'];
const LAST_LINES = ['あと、これだけだね♡', '最後のひとつ……みんなで、もらっちゃお♡', 'ねえ、それ、最後でしょ？ ……ちょうだい♡'];
const EMPTY_LINES = ['もう、なんにも残ってないね♡ ……じゃあ、体に刻んであげる', '空っぽ♡ ……でも、まだ感じられるでしょ？', '取るものが無くなっても、終わりじゃないよ♡'];
const GUARANTOR_LINES = ['この子、あなたの保証人ね♡ ……すぐには終わらせないから、そばで見てて', 'つながっちゃったね♡ じゃあ、この子は人質。……離れたら、そのぶんあなたがこぼれるよ？'];
const GUARANTOR_FAR = ['離れちゃうの？ ……この子は、まだ全部は吸わないよ♡ そのかわり、あなたがこぼれるの', '遠くにいても、この子のぶん、ちゃんと払ってもらうからね♡', 'ほら、離れるほど、あなたのほうが溶けてく♡'];
const GUARANTOR_TEASE = ['保証人さん、まだまだ吸わせてもらうね……ゆっくり♡', 'すぐには終わらせないよ？ この子は、あなたの保証人だもん♡', 'ほら、見てて。……じっくり、いじめてあげる'];
export { GUARANTOR_TEASE };

export const spiteMethods = {
  // ================= 3 蹴り飛ばし =================
  /** 予告（tacticIntent から）：雫のそばにいて、主人公がその雫に近づいている */
  kickIntent(e) {
    const K = SP(this)?.kick;
    const hero = this.exp.hero;
    const list = this.spills?.() ?? [];
    if (!K || !list.length || e.npcHold || !this.exp.map.isVisible(e.tx, e.ty) || chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) return null;   // 主人公の隣の子は、蹴るより攻める
    const val = (s) => (s.kind === 'exp' || s.kind === 'npc' ? (s.size ?? 1) : 10);
    const cand = list.filter((s) => chebyshev(s.x, s.y, e.tx, e.ty) <= 1 && !(s.x === e.tx && s.y === e.ty)
      && chebyshev(s.x, s.y, hero.tx, hero.ty) >= 1 && chebyshev(s.x, s.y, hero.tx, hero.ty) <= K.heroNear)
      .sort((a, b) => val(b) - val(a) || chebyshev(a.x, a.y, hero.tx, hero.ty) - chebyshev(b.x, b.y, hero.tx, hero.ty));
    const s = cand[0];
    if (!s || Math.random() >= K.chance) return null;
    e.tactic = { kind: 'kick', x: s.x, y: s.y };
    return { kind: 'kick', sub: '次の番、雫を遠くへ蹴り飛ばす（蹴られた瞬間、まき散らされる）' };
  },

  /** 蹴る（tacticAct から）。雫が無くなっていれば undefined（いつもの流れ） */
  kickAct(e, tac) {
    const K = SP(this).kick;
    const s = this.spills().find((q) => q.x === tac.x && q.y === tac.y);
    if (!s) return undefined;
    if (chebyshev(s.x, s.y, e.tx, e.ty) > 1) return 'move';
    this.kickDrop(e, s);
    this.actedThisTurn = true;
    e.tacticCd = (this.exp.turnCount ?? 0) + K.cdTurns;   // しばらく蹴らない
    return null;
  },

  /** 雫を、主人公から遠いほうへ蹴る。蹴った瞬間、主人公からまき散らし。経験値の雫は、落ちた先で飛び散る */
  kickDrop(e, s) {
    const K = SP(this).kick;
    const ex = this.exp;
    const hero = ex.hero;
    let dx = Math.sign(s.x - hero.tx);
    let dy = Math.sign(s.y - hero.ty);
    if (!dx && !dy) [dx, dy] = pick(DIRS8);
    const taken = new Set(this.spills().filter((q) => q !== s).map((q) => `${q.x},${q.y}`));
    const ok = (x, y) => ex.walk(x, y) && !taken.has(`${x},${y}`) && !(ex.map.stairs && ex.map.stairs.x === x && ex.map.stairs.y === y);
    // 捧げの泉が届く所にあれば、泉へ蹴りこむ（2026-12-01。combatFountain.js）
    const fo = this.fountain?.();
    if (fo && chebyshev(s.x, s.y, fo.x, fo.y) <= K.dist + 2) {
      e.setDir?.(s.x - e.tx, s.y - e.ty);
      this.emit('anim', { unit: e, tag: e.tx !== s.x ? 'attack_side' : 'attack_down' });
      this.emit('se', { id: 'missWhoosh', tx: s.x, ty: s.y, gain: 0.9 });
      const T0 = this.B.tile.size;
      this.fx({ type: 'callout', x: s.x * T0 + T0 / 2, y: s.y * T0 - 40, text: '泉へ、蹴りこまれた……！', color: this.theme(e).main, size: 20, life: 1.4, wobble: 0.06 });
      this.spillFrom(e, K.spill, { label: '蹴られた瞬間……まき散らされた', log: `${e.name}に雫を泉へ蹴りこまれ、その瞬間、経験値がまき散らされた` });
      this.fountainOffer([s], { delay: 0.1 });
      this.speak(e, 'えいっ♡ ……泉に、ごちそう');
      return;
    }
    // まっすぐ遠くへ（壁で止まる）。止まった所が近すぎれば、遠い空いた床
    let land = null;
    for (let k = 1; k <= K.dist; k++) {
      const x = s.x + dx * k;
      const y = s.y + dy * k;
      if (!ex.walk(x, y)) break;
      if (ok(x, y)) land = { x, y };
    }
    if (!land || chebyshev(land.x, land.y, hero.tx, hero.ty) < 3) {
      const far = [];
      for (let r = 3; r <= K.dist; r++) for (const [ax, ay] of DIRS8) { const x = s.x + ax * r; const y = s.y + ay * r; if (ok(x, y) && chebyshev(x, y, hero.tx, hero.ty) > chebyshev(s.x, s.y, hero.tx, hero.ty)) far.push({ x, y }); }
      land = far.sort((a, b) => chebyshev(b.x, b.y, hero.tx, hero.ty) - chebyshev(a.x, a.y, hero.tx, hero.ty))[0] ?? land;
    }
    const T = this.B.tile.size;
    const from = { x: s.x * T + T / 2, y: s.y * T + T / 2 };
    e.setDir?.(s.x - e.tx, s.y - e.ty);
    this.emit('anim', { unit: e, tag: e.tx !== s.x ? 'attack_side' : 'attack_down' });
    this.emit('se', { id: 'missWhoosh', tx: s.x, ty: s.y, gain: 0.9 });
    this.emit('se', { id: 'heroFlinch', gain: 0.5 });
    const th = this.theme(e);
    this.fx({ type: 'callout', x: from.x, y: from.y - 60, text: '蹴り飛ばされた……！', color: th.main, size: 20, life: 1.4, wobble: 0.06 });
    // 蹴られた瞬間：主人公からまき散らし（その雫は、主人公の一部）
    this.spillFrom(e, K.spill, { label: '蹴られた瞬間……まき散らされた', log: `${e.name}に雫を蹴り飛ばされ、その瞬間、経験値がまき散らされた` });
    if (!land) { this.speak(e, pick(KICK_LINES)); return; }
    const to = { x: land.x * T + T / 2, y: land.y * T + T / 2 };
    this.fx({ type: 'flow', from, to, shapes: ['dot', 'bubble', 'heart'], colors: ['#ff7ab8', '#ffffff', th.main], count: 14, size: [3, 8], life: 0.5, arc: 90, glow: true });
    // 経験値の雫（2 つ以上重なった雫）は、落ちた先で飛び散る
    const n = (s.kind === 'exp' || s.kind === 'npc') ? Math.min(K.splitMax, s.count ?? 1) : 1;
    if (n > 1) {
      const list = this.spills();
      list.splice(list.indexOf(s), 1);
      const spots = [land];
      for (let r = 1; r <= 3 && spots.length < n; r++) for (const [ax, ay] of DIRS8) {
        if (spots.length >= n) break;
        const x = land.x + ax * r;
        const y = land.y + ay * r;
        if (ok(x, y) && !spots.some((q) => q.x === x && q.y === y)) spots.push({ x, y });
      }
      spots.forEach((q, i) => {
        const part = { ...s, x: q.x, y: q.y, count: 1, size: 1, seed: Math.random() * 10, born: ex.turnCount ?? 0, drawT0: undefined, kicked: true };
        for (const k of ['exp', 'units', 'levels', 'lv']) if (typeof s[k] === 'number') part[k] = s[k] / spots.length;   // 合計は同じ
        if (typeof part.exp === 'number') part.exp = Math.max(1, Math.round(part.exp));
        if (typeof part.lv === 'number') part.lv = Math.max(1, Math.round(part.lv));
        list.push(part);
        this.emit('se', { id: 'spillSplat', tx: q.x, ty: q.y, delay: 0.45 + 0.04 * i, gain: 0.6, params: { size: 1 } });
        this.fx({ type: 'burst', delay: 0.45, x: q.x * T + T / 2, y: q.y * T + T / 2, shapes: ['dot', 'bubble'], colors: ['#ff7ab8', '#ffffff'], count: 6, speed: [40, 120], size: [2, 5], life: 0.5, gravity: 300 });
      });
      this.fx({ type: 'callout', delay: 0.5, x: to.x, y: to.y - 40, text: `飛び散った……×${spots.length}`, color: '#ff7ab8', size: 16, life: 1.2 });
    } else {
      s.x = land.x;
      s.y = land.y;
      s.drawT0 = undefined;
      this.emit('se', { id: 'spillSplat', tx: land.x, ty: land.y, delay: 0.45, gain: 0.7, params: { size: s.size ?? 2 } });
    }
    this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(KICK_LINES)); });
    this.emit('log', 'girlNote', { text: `${e.name}が、雫を遠くへ蹴り飛ばした` });
    ex.refresh?.();
  },

  // ================= 6 追い込み漁（＋ 階段の見張り） =================
  /** ターンごと（spiteTurn から）：追い込む先と、それぞれの子の回り込む場所を決める */
  herdPlan() {
    const H = SP(this)?.herd;
    const ex = this.exp;
    const hero = ex.hero;
    const turn = ex.turnCount ?? 0;
    if (!H || this.bound || this.solo || this.defeated || !hero) return;
    // 予告が「接近」の子だけ（技・拾う・連携待ちなどを予告した子は、予告どおりに）
    const mateNear = (u) => combosWith(u.speciesId).some((E) => E.members.some((m) => m !== u.speciesId && ex.units.some((v) => v !== u && v.speciesId === m && v.hp > 0 && chebyshev(v.tx, v.ty, u.tx, u.ty) <= (this.B.girlCombo?.ai?.mateRange ?? 6))));
    const free = (u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant && !u.seated && !u.caged && !u.bonding && !u.npcHold && !u.npcTarget && !u.pendingSkill && !u.tactic
      && u.planned && u.intent?.kind === 'move' && !u.intent.label && styleIdOf(u.speciesId) !== 'stalker' && !mateNear(u);
    const girls = ex.units.filter((u) => free(u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= H.range && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1 && (u.aware || ex.map.isVisible(u.tx, u.ty)));
    // 階段の見張り：主人公が階段に近づいていて、階段により近い子がいれば、その子が階段の前へ
    const st = ex.map.stairs;
    if (st && chebyshev(st.x, st.y, hero.tx, hero.ty) <= H.stairsWatch) {
      const g = girls.filter((u) => chebyshev(u.tx, u.ty, st.x, st.y) < chebyshev(hero.tx, hero.ty, st.x, st.y) + 2)
        .sort((a, b) => chebyshev(a.tx, a.ty, st.x, st.y) - chebyshev(b.tx, b.ty, st.x, st.y))[0];
      if (g) {
        const sx = Math.sign(hero.tx - st.x);
        const sy = Math.sign(hero.ty - st.y);
        const spot = [[sx, sy], [sx, 0], [0, sy]].map(([ax, ay]) => ({ x: st.x + ax, y: st.y + ay })).find((p) => ex.walk(p.x, p.y) && (p.x !== st.x || p.y !== st.y));
        if (spot) {
          g.herdSlot = { x: spot.x, y: spot.y, turn, guard: true };
          g.intent = { ...g.intent, label: '階段をふさぐ', sub: '階段の前で待ちかまえる' };
          if (g.guardSaid !== this.floorKey?.()) { g.guardSaid = this.floorKey?.(); this.speak(g, pick(GUARD_LINES)); this.emit('log', 'girlNote', { text: `${g.name}が、階段の前をふさぎに行く` }); }
          girls.splice(girls.indexOf(g), 1);
        }
      }
    }
    if (girls.length < H.minGirls) return;
    // 逃げ場の無い所：壁に囲まれている・行き止まり・粘液の溜まり場
    let best = null;
    for (let dy = -H.trapR; dy <= H.trapR; dy++) for (let dx = -H.trapR; dx <= H.trapR; dx++) {
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if ((!dx && !dy) || !ex.walk(x, y)) continue;
      let walls = 0;
      for (const [ax, ay] of DIRS8) if (!ex.walk(x + ax, y + ay)) walls += 1;
      let score = walls * 2 + (walls >= 6 ? 4 : 0) + (ex.map.decoAt?.(x, y) === DECO.SLIME ? 5 : 0) - 0.4 * Math.max(Math.abs(dx), Math.abs(dy));
      if (!best || score > best.score) best = { x, y, score };
    }
    if (!best || best.score < H.minScore) return;
    let vx = Math.sign(hero.tx - best.x);
    let vy = Math.sign(hero.ty - best.y);
    if (!vx && !vy) vx = 1;
    const px = -vy;
    const py = vx;
    const slots = [
      { x: hero.tx + vx * 2, y: hero.ty + vy * 2 },
      { x: hero.tx + vx * 2 + px * 2, y: hero.ty + vy * 2 + py * 2 },
      { x: hero.tx + vx * 2 - px * 2, y: hero.ty + vy * 2 - py * 2 },
      { x: hero.tx + vx + px * 2, y: hero.ty + vy + py * 2 },
      { x: hero.tx + vx - px * 2, y: hero.ty + vy - py * 2 }
    ].filter((p) => ex.walk(p.x, p.y));
    if (!slots.length) return;
    const left = [...girls];
    for (const sl of slots) {
      if (!left.length) break;
      left.sort((a, b) => chebyshev(a.tx, a.ty, sl.x, sl.y) - chebyshev(b.tx, b.ty, sl.x, sl.y));
      const g = left.shift();
      g.herdSlot = { x: sl.x, y: sl.y, turn };
      g.intent = { ...g.intent, label: '回り込む', sub: '逃げ場の無いほうへ、追い込んでくる' };
    }
    this.herdTrap = { x: best.x, y: best.y, turn };
    const key = this.floorKey?.();
    if (this.herdSaidKey !== key) {
      this.herdSaidKey = key;
      const g = girls[0];
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '追い込まれている……', color: '#ff9fd0', size: 20, life: 1.8 });
      this.later(0.3, () => { if (this.exp.units.includes(g)) this.speak(g, pick(HERD_LINES)); });
      this.emit('log', 'girlNote', { text: '女の子たちが、逃げ場の無いほうへ追い込もうとしている（反対側へ回り込んでくる）' });
    }
  },

  /** 動く（exploration.styleMove のはじめ）：回り込む場所へ。着いたら、いつもどおり迫る。動いたら true */
  herdMove(e) {
    const s = e.herdSlot;
    const ex = this.exp;
    if (!s || s.turn !== (ex.turnCount ?? 0)) return false;
    if (chebyshev(e.tx, e.ty, ex.hero.tx, ex.hero.ty) <= 1) return false;
    if (e.tx === s.x && e.ty === s.y) return Boolean(s.guard);   // 階段の見張りは、その場で待つ
    if (!s.guard && chebyshev(e.tx, e.ty, s.x, s.y) <= 1) return false;
    return Boolean(ex.stepTowardTile?.(e, s.x, s.y));
  },

  // ================= 13 最後のひとつ・14 空っぽ =================
  /** 残っている能力の種類（kind ごと。部位はまとめる） */
  spiteKinds() {
    const list = this.harvestInspect?.() ?? [];
    const kinds = new Map();
    for (const x of list) if (!kinds.has(x.kind)) kinds.set(x.kind, x);
    return [...kinds.values()];
  },

  /** ターンごと（planIntents から）：最後のひとつ・空っぽ・追い込み漁 */
  spiteTurn() {
    const S = SP(this);
    if (!S || this.defeated) return;
    const run = this.save.currentRun;
    for (const u of this.exp.units) if (u.herdSlot) u.herdSlot = null;   // 追い込み漁は、予告が決まってから（planIntents の最後の herdPlan）
    if (this.harvestLow?.()) {
      const kinds = this.spiteKinds();
      if (!kinds.length) this.spiteEmpty(run);
      else if (kinds.length === 1) this.spiteLast(run, kinds[0]);
      else run.spiteLast = null;
    }
  },

  /** 最後のひとつ：全員が狙う（知らせは、その能力が変わったときだけ） */
  spiteLast(run, x) {
    const key = `${x.kind}:${x.attr ?? ''}`;
    if (run.spiteLast?.key === key) return;
    run.spiteLast = { key, kind: x.kind, attr: x.attr ?? null };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const label = this.harvestLabel?.(x.kind, x.attr) ?? x.kind;
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `最後に残った「${label}」が、狙われている`, color: '#ffb3e0', size: 20, life: 2.4, wobble: 0 });
    this.fx({ type: 'wash', color: '#ff7ab8', alpha: 0.18, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.emit('se', { id: 'inspectScan', gain: 0.8 });
    const near = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= SP(this).last.callRange);
    for (const u of near) u.aware = true;
    const g = near.sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
    if (g) this.later(0.4, () => { if (this.exp.units.includes(g)) this.speak(g, pick(LAST_LINES)); });
    this.emit('log', 'girlNote', { text: `残っている能力が「${label}」だけになった。まわりの子が、みんなそれを狙ってくる（技が当たるたびに取られる）` });
  },

  /** 空っぽ認定（冒険に 1 回知らせる） */
  spiteEmpty(run) {
    if (run.spiteEmpty) return;
    run.spiteEmpty = true;
    run.spiteLast = null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: '空っぽ……もう、何も残っていない', color: '#d9c2ff', size: 24, life: 2.6, wobble: 0.05 });
    this.fx({ type: 'wash', color: '#8a5cff', alpha: 0.25, mode: 'full', life: 1.4, inSec: 0.2 });
    this.emit('se', { id: 'debuffDeepen', gain: 1 });
    const g = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty))
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
    if (g) this.later(0.6, () => { if (this.exp.units.includes(g)) this.speak(g, pick(EMPTY_LINES)); });
    this.emit('log', 'girlNote', { text: '空っぽ認定：能力をすべて取り切られた。これからは、技が当たるたびに「◯◯に弱い」が刻まれていく' });
  },

  /** 技が当たった（onStageEnd から）：最後のひとつを取る・空っぽなら弱さを刻む */
  spiteAfterSkill(pl) {
    const S = SP(this);
    const e = pl?.e;
    if (!S || !e || pl.blocked || this.defeated || e.kind !== 'enemy' || pl.def?.category === 'attack') return;
    const run = this.save.currentRun;
    if (run.spiteEmpty && this.harvestLow?.()) {
      if (this.spiteKinds().length) { run.spiteEmpty = false; return; }   // 何かを取り戻した
      const attr = pl.attr ?? pl.def?.attr;
      const id = ATTR_WEAKNESS[attr] ?? 'tempt';
      this.gainWeakness(id, S.empty.weakPct);
      return;
    }
    const L = run.spiteLast;
    if (!L) return;
    if (L.kind === 'skill' || L.kind === 'node') {
      const t = this.spillTiles?.(1)?.[0];
      if (t) this.spillPiece?.(e, t, { force: true, nodeOnly: L.kind === 'node' });
      return;
    }
    const amt = this.harvestAmount?.(L.kind, L.attr, S.last.take) ?? 0;
    if (amt > 0) this.harvestTake(e, L.kind, L.attr, amt);
  },

  // ================= 18 保証人 =================
  /** 感覚共有がつながった（senseLink から）：吸っている子が、冒険者を保証人にする */
  guarantorSet(a) {
    const e = a?.adv?.binders?.[0];
    if (!e || !SP(this)?.guarantor) return;
    a.adv.guarantor = true;
    const ab = this.body(a);
    this.fx({ type: 'callout', delay: 0.9, x: ab.x, y: this.head(a).y - 140, text: '保証人にされた……', color: '#ffd36b', size: 18, life: 2.2 });
    this.later(1.2, () => { if (this.exp.units.includes(e)) this.speak(e, pick(GUARANTOR_LINES)); });
    this.emit('log', 'girlNote', { text: `${a.name}が「保証人」にされた（すぐには吸い尽くされず、じっくりいたぶられる。主人公が離れるほど、主人公のこぼれ・弱さが大きくなる）` });
  },

  /**
   * 保証人（2026-12-01 作り直し。前は、離れるとその場で吸い尽くされた）：ターンごと（senseTurn から）。
   *   保証人はじっくりいたぶられる（吸われる速さ ×slowMul：combatAdventurer）。主人公が保証人から離れるほど、主人公にのしかかる：
   *   near マスより 1 マス遠いごとに k が 1。こぼれ（spillPer × k の確率で、1 + floor(k / 2) つ。spillMax まで）・
   *   その子の部位の弱さ（weakPer × k %。weakMax まで）・我慢（mpPer × k）
   */
  guarantorTurn(a) {
    const G = SP(this)?.guarantor;
    const st = a?.adv;
    if (!G || !st?.guarantor || st.down > 0 || !st.binders.length || this.defeated || this.bound) return;
    const e = st.binders[0];
    const hero = this.exp.hero;
    const d = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    const k = Math.max(0, d - (G.near ?? 2));
    st.guarantorK = k;
    if (k <= 0) return;
    const hb = this.body(hero);
    // 我慢
    this.gimmickDrain?.(e, Math.min(0.06, (G.mpPer ?? 0.004) * k), e.npcAttr ?? null, '保証人の分', { noFinish: true, quiet: true });
    // 弱さ（その子が吸っている部位）
    const wid = ATTR_WEAKNESS[e.npcAttr];
    if (wid) this.gainWeakness?.(wid, Math.min(G.weakMax ?? 3, (G.weakPer ?? 0.3) * k), { quiet: true });
    // こぼれ
    if (Math.random() < Math.min(1, (G.spillPer ?? 0.15) * k)) {
      const n = Math.min(G.spillMax ?? 3, 1 + Math.floor(k / 2));
      this.spillFrom?.(e, n, { near: true, noCallout: true, label: '保証人から離れたぶん、こぼれた', log: `保証人から離れたぶん、経験値がこぼれた（${d} マス・${n} つ）` });
    }
    // 離れるほど、言葉でもいたぶる
    st.guarantorNoteK ??= 0;
    if (k > st.guarantorNoteK) {
      st.guarantorNoteK = k;
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: `保証人から離れるほど……（${d} マス。こぼれ・弱さが重くなる）`, color: '#ffd36b', size: 16, life: 1.6 });
      if (this.exp.units.includes(e)) this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(GUARANTOR_FAR)); });
    } else if (k < st.guarantorNoteK) st.guarantorNoteK = k;
  },

  // ================= いちばん嫌な行動 =================
  /** 行動の重み（enemyActions の最後）：弱い部位・我慢が少ないときの拘束・背中から・拾い戻しの最中のこぼれ技 */
  spiteWeights(e, actions) {
    const S = SP(this)?.weights;
    if (!S || this.bound || this.solo || this.defeated || !actions?.length) return;
    const hero = this.exp.hero;
    const mpR = this.hs.mp / Math.max(1, this.hs.maxMp);
    const behind = isBehindHero(hero, e);
    const collecting = (this.spills?.() ?? []).some((s) => chebyshev(s.x, s.y, hero.tx, hero.ty) <= 2);
    for (const a of actions) {
      if (!a.skillId) continue;
      const attr = SKILL_DEFS[a.skillId]?.attr ?? this.attrOf?.(e.speciesId);
      const wid = ATTR_WEAKNESS[attr];
      if (wid) a.weight *= Math.min(S.weakCap, 1 + weakPct(this.p, wid) / S.weakDiv);   // いちばん弱い所を
      if (a.category === 'bind' && mpR <= S.lowMp) a.weight *= S.lowMpBind;            // 我慢が少ない：捕まえて、とどめ
      if (behind && (a.category === 'bind' || a.category === 'special')) a.weight *= S.behindMul;   // 背中から
      if (collecting && this.spillSkillOf?.(e, a.skillId)) a.weight *= S.collectSpillMul;        // 拾い戻している最中に、またこぼす
      if (this.harvestLow?.() && this.spillSkillOf?.(e, a.skillId)) a.weight *= S.lowSpillMul;
    }
  },

  /** 雫の拾う順（spillSeekPlan から）：主人公が拾いに来ている雫を先に（横取り）。小さいほど先 */
  spiteDenyKey(s) {
    const hero = this.exp.hero;
    const d = chebyshev(s.x, s.y, hero.tx, hero.ty);
    return d <= (SP(this)?.denyRange ?? 2) ? 0 : 1;
  }
};
