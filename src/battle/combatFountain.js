// File: src/battle/combatFountain.js
// Combat のメソッド群：捧げの泉（2026-12-01。数値は balance.fountain）
//   女の子に捧げるための泉。主人公にとっては、損しかない置き物（調べても、得るものは無い）
//   ・吸い寄せ：泉のまわり pull マスの雫（こぼれた経験値・能力のかたまり）は、毎ターン 1 マスずつ、ずるずると泉へ這っていく
//   ・捧げもの：雫が泉に入ると、その階にいる女の子みんなのスキルウェブが進む（経験値の雫は大きさぶん。能力・スキル・ノードは、もう戻らない）
//   ・泉のそば：となりに立つと、毎ターン雫が 1 つぶん泉へしたたる。泉の中に立つと、もっとこぼれ、我慢も削られる
//   ・蹴り飛ばし（combatSpite）：泉が届く所にあれば、女の子は雫を泉へ蹴りこむ
//   ・泉へ運ぶ（combatTactics の抱えて運ぶ）：主人公を運べる子は、予告のあと、主人公を泉まで運び、泉の中で思いっきり絞る（fountainSqueeze）
import { chebyshev } from '../dungeon/gridMath.js';

const F = (c) => c.B.fountain ?? {};
const DIRS8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LINES = {
  offer: ['泉が、またひとくち飲んだ♡', 'ほら、あなたの分……みんなのものになったよ', 'いい音♡ ……泉が、喜んでる', 'ぽたっ……また、こぼれちゃったね♡', '泉のそばって、こぼれやすいの。……知ってた？', 'あなたの経験値で、みんな強くなっていくね♡'],
  carry: ['泉まで、連れてってあげる♡', 'あそこで、ぜーんぶ絞ってあげる♡ ……暴れないで？', '泉に、ご奉仕しよっか♡', '泉が、あなたを待ってるよ♡ ……行こ？', 'はい、だっこ♡ ……みんなのところまで、運んであげる'],
  squeeze: ['ほら、泉に注いで♡ ……もっと、もっと', 'ぎゅーっ♡ ……一滴も、残さないで', 'あなたの全部、泉に捧げようね♡', 'みんなのために、出しきって？', '泉の中だと、ぜんぶ溶けちゃうね♡', 'ほら、まだ出る。……泉がもっとって言ってる', 'みんなに見られながら、泉に捧げるの。……どんな気分？'],
  done: ['からっぽ♡ ……泉は、いっぱい', 'ごちそうさま♡ みんな、強くなっちゃった', 'また連れてきてあげるね♡', 'あなたのぶんで、泉がいっぱい♡ ……えらいえらい', 'ずぶ濡れだね。……しばらく、我慢がゆるんだままだよ♡']
};

export const fountainMethods = {
  /** この階の泉（無ければ null） */
  fountain() {
    return this.exp?.fountain ?? null;
  },

  /** 泉までの距離（無ければ Infinity） */
  fountainDist(x, y) {
    const f = this.fountain();
    return f ? chebyshev(x, y, f.x, f.y) : Infinity;
  },

  /** 泉の水面の、画面の座標 */
  fountainPoint() {
    const f = this.fountain();
    const T = this.B.tile.size;
    return f ? this.spot(f.x, f.y) : null;
  },

  /**
   * 雫を泉に捧げる：床から消え、その階にいる女の子みんなのウェブが進む。
   *   経験値の雫は大きさぶん（offerPts × size）。能力・スキル・ノード・レアスキルは、もう戻らない（pieceMul・statMul 倍）
   *   delay：雫が泉へ飛びこむまでの秒（演出だけ）
   */
  fountainOffer(list, { delay = 0, quiet = false } = {}) {
    const f = this.fountain();
    const all = this.spills?.() ?? [];
    const take = (list ?? []).filter((s) => all.includes(s));
    if (!f || !take.length) return 0;
    const C = F(this);
    let mul = 0;
    for (const s of take) {
      all.splice(all.indexOf(s), 1);
      if (s.kind === 'exp' || s.kind === 'npc') mul += Math.max(1, s.size ?? 1);
      else {
        this.spillForget?.(s);   // もう戻らない
        mul += ['rp', 'mpMax', 'guard', 'resist'].includes(s.kind) ? C.statMul ?? 4 : C.pieceMul ?? 6;
        if (!quiet) this.emit('log', 'girlNote', { text: `「${s.name ?? 'こぼれたもの'}」が、泉に捧げられた（もう戻らない）` });
      }
    }
    f.offered = (f.offered ?? 0) + mul;
    const girls = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);
    this.growthMark?.('fountain', { label: '捧げの泉', color: '#ff9fd0', card: !quiet });   // 2026-12-11：どれだけ強くなったか（combatGrowth.js。泉で絞られている間は、絞り終わりまで 1 枚に）
    const pts = {};
    for (const [k, v] of Object.entries(C.offerPts ?? { charm: 1, cruel: 1, tease: 1 })) pts[k] = v * mul;
    const seen = new Set();
    for (const u of girls) {
      if (seen.has(u.speciesId)) continue;   // 同じ子が何人いても、その子のウェブは 1 回
      seen.add(u.speciesId);
      this.treeGain?.(u, pts, u);
    }
    // 演出：雫が泉へ飛びこみ、水面が揺れて、ハートがみんなへ流れていく
    const at = this.fountainPoint();
    const T = this.B.tile.size;
    for (const s of take) {
      const from = this.spot(s.x, s.y);
      if (s.x !== f.x || s.y !== f.y) this.fx({ type: 'flow', delay, from, to: at, shapes: ['dot', 'bubble', 'heart'], colors: ['#ff7ab8', '#ffffff', '#ffd6ec'], count: 8, size: [3, 7], life: 0.4, arc: 50, glow: true });
    }
    this.later(delay + 0.35, () => {
      if (this.fountain() !== f) return;
      this.fx({ type: 'ring', x: at.x, y: at.y + 6, r: 30 + 4 * Math.min(8, mul), squash: 0.5, color: '#ff9fd0', width: 3, alpha: 0.85, life: 0.7 });
      this.fx({ type: 'burst', x: at.x, y: at.y - 6, shapes: ['bubble', 'heart', 'dot'], colors: ['#ffd6ec', '#ff7ab8', '#ffffff'], count: 8 + Math.min(16, 2 * mul), speed: [40, 120], size: [3, 7], life: 0.7, gravity: 160, glow: true });
      this.emit('se', { id: 'fountainOffer', tx: f.x, ty: f.y, gain: 0.7 + 0.05 * Math.min(6, mul) });
      for (const u of girls.slice(0, 6)) {
        if (!this.exp.map.isVisible?.(u.tx, u.ty)) continue;
        this.fx({ type: 'flow', delay: 0.15, from: at, to: { x: this.body(u).x, y: this.head(u).y + 10 }, shapes: ['heart'], colors: [this.theme(u).main, '#ffffff'], count: 5, size: [3, 6], life: 0.6, arc: 70, glow: true });
      }
      if (!quiet) {
        const sum = Object.values(pts).reduce((a, b) => a + b, 0);
        this.fx({ type: 'callout', x: at.x, y: at.y - 64, text: `泉に捧げられた……（女の子 ${seen.size} 人のウェブ +${Math.round(sum)}）`, color: '#ff9fd0', size: 16, life: 1.6, rise: 8 });
        const near = girls.filter((u) => this.exp.map.isVisible?.(u.tx, u.ty));
        if (near.length && Math.random() < 0.35) this.speak(pick(near), pick(LINES.offer));
      }
      this.exp.refresh?.();
    });
    if (!quiet) this.emit('log', 'girlNote', { text: `泉に、雫 ${take.length} つが捧げられた（この階の女の子 ${seen.size} 人のスキルウェブが進んだ）` });
    return mul;
  },

  /**
   * 1 ターンごと（planIntents から）：雫が泉へ這う・泉に入った雫を捧げる・そばにいる主人公から、したたる
   */
  fountainTurn() {
    const f = this.fountain();
    if (!f || this.defeated || this.solo) return;
    const C = F(this);
    const ex = this.exp;
    const list = this.spills?.() ?? [];
    // 吸い寄せ：泉のまわりの雫が、1 マス這う（太ももの間の雫など、持ち主のいる雫は動かない）
    const T = this.B.tile.size;
    let crawled = 0;
    for (const s of [...list]) {
      if (this.spillLocked?.(s)) continue;
      const d = chebyshev(s.x, s.y, f.x, f.y);
      if (d === 0 || d > (C.pull ?? 3)) continue;
      const sx = Math.sign(f.x - s.x);
      const sy = Math.sign(f.y - s.y);
      const tries = [[sx, sy], [sx, 0], [0, sy]].filter(([a, b]) => a || b);
      const step = tries.find(([a, b]) => ex.walk(s.x + a, s.y + b));
      if (!step) continue;
      const from = this.spot(s.x, s.y);
      s.x += step[0];
      s.y += step[1];
      crawled += 1;
      if (ex.map.isVisible?.(s.x, s.y)) this.fx({ type: 'flow', from, to: this.spot(s.x, s.y), shapes: ['dot', 'bubble'], colors: ['#ff7ab8', '#ffd6ec'], count: 4, size: [2, 4], life: 0.35, arc: 0 });
    }
    if (crawled && ex.map.isVisible?.(f.x, f.y)) this.emit('se', { id: 'slimeCrawl', tx: f.x, ty: f.y, gain: 0.5 + 0.1 * Math.min(4, crawled) });
    // 泉の中の雫：捧げられる（主人公が泉の中に立っていれば、拾い戻すより先に、泉が飲む）
    const inside = list.filter((s) => s.x === f.x && s.y === f.y && !this.spillLocked?.(s));
    if (inside.length) this.fountainOffer(inside);
    // 泉のそばの主人公：したたる（拘束中・運ばれているあいだは、絞りのほうで）
    const hero = ex.hero;
    if (this.bound || f.squeezing) return;
    const d = chebyshev(hero.tx, hero.ty, f.x, f.y);
    // 2026-12-04：刻印「泉の捧げ癖」があると、泉の近く（markRange マス以内）にいるだけで、したたる
    if (d > 0 && d <= (C.markRange ?? 2) && (C.markDrip ?? 0) > 0 && this.carryMarked?.('fountain')) {
      if (!f.markWarned) {
        f.markWarned = true;
        const hb0 = this.body(hero);
        this.fx({ type: 'callout', x: hb0.x, y: this.head(hero).y - 96, text: '刻印がうずく……泉に近づいただけで、体からしたたる', color: '#ff7ab8', size: 17, life: 2.0 });
      }
      this.fountainDrain(null, C.markDrip, { quiet: true });
      this.emit('se', { id: 'fountainDrip', gain: 0.7 });
      return;
    }
    if (d > 0) { f.warned = false; return; }   // 2026-12-02：となりにいるだけでは、捧げない（泉の中に入ったときだけ）
    const on = d === 0;
    const n = on ? C.onDrip ?? 2 : C.nearDrip ?? 1;
    const hb = this.body(hero);
    if (!f.warned) {
      f.warned = true;
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 96, text: on ? '泉に浸かってしまった……（こぼれた分は、泉が飲む）' : '泉のそばで、体からしたたる……（離れないと、泉に捧げてしまう）', color: '#ff9fd0', size: 17, life: 2.0 });
      this.emit('log', 'girlNote', { text: '捧げの泉：そばにいると、毎ターン経験値が泉へしたたる。泉の中に立つと、もっとこぼれて、我慢も削られる（主人公には、損しかない）' });
    }
    this.fountainDrain(null, n, { quiet: true });
    if (on && (C.onMpRate ?? 0) > 0) {
      const owner = ex.units.find((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);
      if (owner) this.gimmickDrain?.(owner, C.onMpRate, 'all', '泉に浸かった', { quiet: true });
    }
    this.emit('se', { id: 'fountainDrip', gain: on ? 0.9 : 0.6 });
  },

  /**
   * 主人公から n つぶんこぼし、こぼれた雫を、そのまま泉へ（能力の雫も）。stat：能力も、ひとかたまり絞り出す
   * @returns {number} 捧げた重さ
   */
  fountainDrain(e, n, { quiet = true, stat = false, delay = 0.45 } = {}) {
    if (!this.fountain()) return 0;
    const before = new Set(this.spills?.() ?? []);
    this.spillFrom?.(e, n, { near: true, quiet, label: '泉に、絞り出された', log: '泉に、経験値を絞り出された' });
    if (stat) this.fountainStatDrop();
    const made = (this.spills?.() ?? []).filter((s) => !before.has(s));
    return this.fountainOffer(made, { delay, quiet: true });
  },

  /** 能力を、ひとかたまり床へ（泉の絞り）。残りがいちばん多い能力から（squeeze.stat の量） */
  fountainStatDrop() {
    const S = F(this).squeeze?.stat;
    const list = (this.harvestInspect?.() ?? []).filter((x) => ['rp', 'mpMax', 'guard', 'resist'].includes(x.kind));
    const x = list[0];
    if (!x || !S) return null;
    const amt = this.harvestAmount?.(x.kind, x.attr, S) ?? 0;
    return amt > 0 ? this.spillStatDrop?.(x.kind, x.attr, amt, { quiet: true, near: true }) : null;
  },

  /**
   * 泉を叩いた（2026-12-02。exploration.doMove から）：ひびが入り、近くの子が気づいて寄ってくる。hp 回で壊れる（その階では、もう捧げられない）
   */
  hitFountain(f) {
    const C = F(this);
    f.hp = (f.hp ?? C.hp ?? 4) - 1;
    const T = this.B.tile.size;
    const p = this.spot(f.x, f.y, 20);
    this.fx({ type: 'burst', x: p.x, y: p.y, shapes: ['dot', 'bubble', 'heart'], colors: ['#ffd6ec', '#ffffff', '#ff9fd0'], count: 16, speed: [60, 160], size: [3, 7], life: 0.7, gravity: 280 });
    this.emit('se', { id: 'statueCrack', tx: f.x, ty: f.y, gain: 0.95 });
    const hero = this.exp.hero;
    const girls = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.dormant).sort((a, b) => chebyshev(a.tx, a.ty, f.x, f.y) - chebyshev(b.tx, b.ty, f.x, f.y));
    girls.slice(0, C.lure ?? 3).forEach((u) => { u.lured = true; });
    if (f.hp > 0) {
      this.fx({ type: 'callout', x: p.x, y: p.y - 50, text: `捧げの泉に、ひびが入った（あと ${f.hp}）……水音で、女の子が集まってくる`, color: '#ff9fd0', size: 15, life: 1.4 });
      const near = girls.find((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 6);
      if (near && Math.random() < 0.6) this.later(0.4, () => { if (this.exp.units.includes(near)) this.speak(near, pick(['あっ、泉になにしてるの！', 'だめ、それ、わたしたちのなのに♡', 'こわしちゃう子には、おしおき♡', 'ひびが入っちゃった……もう、許さないから', 'その泉、みんなの宝物なの。……さわらないで♡'])); });
      return;
    }
    // 壊れた
    this.fx({ type: 'burst', x: p.x, y: p.y, shapes: ['bubble', 'heart', 'dot'], colors: ['#ff9fd0', '#ffffff', '#cfe6ff'], count: 40, speed: [80, 260], size: [4, 10], life: 1.2, gravity: 240 });
    this.fx({ type: 'ring', x: p.x, y: p.y + 24, r: 90, squash: 0.45, color: '#cfe6ff', width: 6, alpha: 0.9, life: 1.0 });
    this.fx({ type: 'callout', x: p.x, y: p.y - 60, text: '捧げの泉が、崩れた', color: '#9fe3ff', size: 22, life: 1.8 });
    this.emit('log', 'girlNote', { text: '捧げの泉を壊した（この階では、もう泉に捧げられない・運ばれない）' });
    this.exp.fountain = null;
    this.exp.refresh?.();
  },

  // ---------------- 泉へ運ぶ（抱えて運ぶ の泉版） ----------------
  /** 運べる子か（抱えて運ぶ子・泉の運び手） */
  fountainCarrier(e) {
    if (this.B.girlTactics?.carry?.species?.includes(e?.speciesId) || F(this).carriers?.includes(e?.speciesId)) return true;
    // 2026-12-02：泉の近く（anyGirl マス以内）にいる主人公なら、どの子でも抱えて運ぶ
    const any = F(this).nearCarry?.anyGirl ?? 0;
    const hero = this.exp?.hero;
    return Boolean(e?.kind === 'enemy' && hero && any > 0 && this.fountainDist(hero.tx, hero.ty) <= any);
  },

  /** 予告（tacticIntent から）：となりにいて、泉が遠すぎない */
  fountainCarryIntent(e, dist) {
    const f = this.fountain();
    const C = F(this);
    if (!f || f.squeezing || dist > 1 || !this.fountainCarrier(e)) return null;
    const d = this.fountainDist(this.exp.hero.tx, this.exp.hero.ty);
    // 2026-12-02：泉に近いほど、運ばれやすい（range マス以内で、近いほど nearCarry.chance に近づく）
    const NC = C.nearCarry ?? {};
    const near = NC.range ? Math.max(0, 1 - (d - 1) / NC.range) : 0;
    const chance = (C.carryChance ?? 0.3) + ((NC.chance ?? 0) - (C.carryChance ?? 0.3)) * near;
    if (d < 1 || d > (C.seek ?? Infinity) || Math.random() >= Math.min(0.95, Math.max(C.carryChance ?? 0.3, chance) * (this.carryChanceMul?.('fountain') ?? 1))) return null;
    if ((this.carryWalkDist?.({ x: f.x, y: f.y }) ?? 0) > (C.steps ?? Infinity) + 1) return null;   // 2026-12-01：距離の上限は無し（道のつながった泉なら、どこからでも）
    e.tactic = { kind: 'carry', fountain: true, at: (this.exp.turnCount ?? 0) + 1 };
    this.carryMarkDest?.('fountain', this.fountainPoint(), { life: 2.4 });   // 行き先の印（2026-12-02）
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 50, text: '「泉まで、連れてってあげる♡」抱え上げる構え', color: this.theme(e).main, size: 18, life: 1.8, rise: 6 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
    return { kind: 'carry', sub: '次の番、抱えて泉まで運ばれ、泉の中で絞られる（経験値も能力も、女の子みんなのものに）' };
  },

  /** 泉のとなりの、空いた床（主人公から道なりでいちばん近い）。無ければ null */
  fountainSide() {
    const f = this.fountain();
    const ex = this.exp;
    if (!f) return null;
    const list = DIRS8.map(([dx, dy]) => ({ x: f.x + dx, y: f.y + dy })).filter((p) => ex.walk(p.x, p.y) && (!ex.unitAt(p.x, p.y) || ex.unitAt(p.x, p.y) === ex.hero));
    if (!list.length) return null;
    return list.map((p) => ({ p, d: this.carryWalkDist?.(p) ?? 0 })).sort((a, b) => a.d - b.d)[0].p;
  },

  /** 主人公を抱えて、泉の中まで運ぶ。着いたら、絞る（2026-12-02：運ぶ本体は combatCarryDest.carryHeroTo。演出・行き先の印・限界） */
  fountainCarry(e) {
    const f = this.fountain();
    if (!f) return 0;
    const limit = Boolean(this.limitOn?.());
    this.speak(e, pick(LINES.carry));
    // 2026-12-02：泉のとなり（主人公からいちばん近い空いた床）へ。泉の中に立つと、大きな水盤に隠れて見えなくなるので
    const side = this.fountainSide?.() ?? { x: f.x, y: f.y };
    return this.carryHeroTo(e, side, { label: '捧げの泉へ', color: this.theme(e).main, dest: 'fountain', destAt: this.fountainPoint(), limit, arrive: () => this.fountainSqueeze(e, { limit }) });
  },

  /**
   * 泉の絞り（運ばれてきた／泉の運び手の技）：泉の中で、何度も絞られる。こぼれたものは、ぜんぶ泉へ。
   *   拍ごとに：経験値 drops つぶん（そのまま泉へ）・我慢を mpRate。最後の拍で、能力もひとかたまり
   */
  fountainSqueeze(e, { limit = false } = {}) {
    const f = this.fountain();
    const S = F(this).squeeze ?? {};
    if (!f || f.squeezing || this.defeated) return;
    const ex = this.exp;
    const hero = ex.hero;
    // 2026-12-04：2 回目から深く（drops が増える）・刻印で 2 回多く
    const visit = this.carryVisit?.('fountain') ?? 0;
    const marked = this.carryMarked?.('fountain');
    const pulses = (S.pulses ?? 6) + (marked ? 2 : 0);
    const drops = Math.round((S.drops ?? 3) * (this.carryAgainMul?.(visit) ?? 1));
    const gap = S.gap ?? 0.6;
    f.squeezing = true;
    this.growthMark?.('fountain', { label: '捧げの泉（泉の中で絞られた）', color: '#ff9fd0', closeIn: 0.5 + gap * pulses + 2.6 });   // 2026-12-11：絞り終わり（みんなの girlBoost）まで含めて 1 枚
    this.later(1.2 + gap * pulses, () => { f.squeezing = false; });   // 途中で終わっても（倒した・果てた）、戻す
    ex.holdBusy(pulses * gap + 1.6);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const at = this.fountainPoint();
    const th = this.theme(e);
    // 沈められる：ざぶん。水柱と、泉の大きな輪。その子の胸の一枚絵が迫る（2026-12-01：大きく）
    this.fx({ type: 'beam', from: { x: at.x, y: at.y + 10 }, to: { x: at.x, y: at.y - 260 }, color: '#ffd6ec', width: 26, life: 1.0 });
    this.fx({ type: 'burst', x: at.x, y: at.y - 20, shapes: ['drop', 'bubble', 'heart'], colors: ['#ffffff', '#ffd6ec', '#ff7ab8'], count: 50, speed: [120, 320], size: [5, 12], life: 1.3, gravity: 420, glow: true });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.15 * k, x: at.x, y: at.y + 6, r: 90 + 70 * k, squash: 0.5, color: k % 2 ? '#ffffff' : '#ff4fa3', width: 6 - k, alpha: 0.9, life: 1.1 });
    this.fx({ type: 'wash', color: '#ff7ab8', alpha: 0.3, mode: 'edge', life: pulses * gap + 1.2, inSec: 0.2 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 160, text: '捧げの泉に、沈められた――', color: '#ffd6ec', size: 34, life: 2.4, wobble: 0.04 });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 120, text: '泉の中で、ぜんぶ絞られる（経験値・能力・技能……すべて泉へ）', color: '#ff9fd0', size: 18, life: 2.6 });
    this.emit('se', { id: 'fountainPlunge', gain: 1.2 });
    this.carryRiteOpen?.('fountain', at, { color: '#ff7ab8', label: '捧げの泉' }, visit, '― 捧げの儀 ―　泉の中で、ぜんぶ絞られる');
    this.emit('anim', { unit: e, tag: 'skill_signature' });
    this.charmStrike?.(e, 'bust', { beats: pulses, gapSec: gap, size: 500, firstBeat: 0.5, power: 3, motion: 'smother', press: 0.25, sound: false });
    // 階の女の子みんなが、泉のまわりに集まって見ている（気づく）
    for (const u of ex.units) if (u.kind === 'enemy' && u.hp > 0 && u !== e) u.lured = true;
    this.emit('log', 'girlNote', { text: `${e.name}に捧げの泉へ沈められ、泉の中で絞られた（経験値・能力・技能が、ぜんぶ泉へ。この階の女の子みんなのウェブが進み、強くなる）` });
    let total = 0;
    for (let i = 0; i < pulses; i++) {
      this.later(0.5 + gap * i, () => {
        if (this.defeated || !ex.units.includes(e)) return;
        const last = i === pulses - 1;
        const k = i / Math.max(1, pulses - 1);
        this.emit('anim', { unit: hero, tag: 'hit' });
        this.emit('se', { id: 'fountainSqueeze', gain: 0.9 + 0.15 * i, params: { progress: k } });
        this.fx({ type: 'burst', x: at.x, y: at.y - 10, shapes: ['bubble', 'heart', 'drop'], colors: ['#ff7ab8', '#ffffff', th.main], count: 16 + 5 * i, speed: [80, 200 + 30 * i], size: [4, 9], life: 0.8, gravity: 300, glow: true });
        this.fx({ type: 'ring', x: at.x, y: at.y + 6, r: 60 + 25 * i, squash: 0.5, color: th.main, width: 4, alpha: 0.85, life: 0.7 });
        this.fx({ type: 'beam', from: { x: at.x, y: at.y }, to: { x: at.x, y: at.y - 120 - 30 * i }, color: '#ffd6ec', width: 10 + 2 * i, life: 0.4 });
        this.fx({ type: 'callout', delay: 0.1, x: hb.x + (i % 2 ? 60 : -60), y: hy - 60 - 8 * i, text: pick(['ぎゅうっ♡', 'ざぶん', 'しぼって♡', '一滴残らず', 'ごぽっ', '泉へ♡']), color: th.main, size: 22 + 2 * i, life: 0.9, rise: 12 });
        const stat = (S.statPulses ?? [2, 5]).includes(i);
        total += this.fountainDrain(e, drops, { quiet: true, stat, delay: 0.3 });
        // 2026-12-02：捧げられている描写（主人公から泉へ、経験値の雫がまっすぐ流れこむ・泉のそばに、捧げものの数）
        this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: at, shapes: ['dot', 'drop', 'heart'], colors: ['#9fe3ff', '#ff7ab8', '#ffffff'], count: 10 + 2 * i, size: [4, 8], life: 0.4, arc: 50, glow: true });
        this.fx({ type: 'callout', delay: 0.45, x: at.x + 70, y: at.y - 40 - 6 * i, text: `捧げもの +${drops}（ぜんぶで ${Math.round(total)}）`, color: '#ffd6ec', size: 14 + i, life: 0.9, rise: 8 });
        if (i === 0) this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 90, text: 'あなたの経験値が、泉に捧げられていく……', color: '#ff9fd0', size: 17, life: 2.2 });
        if (last && S.piece) {
          // 最後の拍：技能か、ウェブのノードも、ひとつ泉へ
          const before = new Set(this.spills());
          this.spillPiece?.(e, this.spillTiles(1, true)[0], { force: true });
          const made = this.spills().filter((s) => !before.has(s));
          total += this.fountainOffer(made, { delay: 0.3 });
        }
        if ((S.mpRate ?? 0) > 0) this.gimmickDrain?.(e, S.mpRate, 'all', '泉の絞り', { quiet: true });
        if (i % 2 === 0) this.speak(e, pick(LINES.squeeze));
        if (last) {
          this.later(0.7, () => {
            if (ex.units.includes(e)) this.speak(e, pick(LINES.done));
            // 泉が満ちた：この階の女の子みんなが強くなる・ずぶ濡れ（我慢がゆるむ）・経験値が濃くなる
            for (const u of ex.units) if (u.kind === 'enemy' && u.hp > 0) u.girlBoost = (u.girlBoost ?? 1) * (S.boost ?? 1.1);
            this.handleEvents(this.conditions.addStatus('manaLeak', S.soakTurns ?? 4), e, null);
            this.addDensity?.(S.density ?? 150, { full: true });
            this.fx({ type: 'swirl', x: at.x, y: at.y - 30, shapes: ['heart', 'bubble'], colors: ['#ff7ab8', '#ffd6ec', '#ffffff'], count: 36, r0: 40, r1: 260, turns: 1.4, life: 1.6, size: [5, 11], glow: true });
            this.fx({ type: 'callout', x: at.x, y: at.y - 110, text: `泉が、満ちた……（捧げもの ${Math.round(total)}・この階の子みんなが強くなった）`, color: '#ffd6ec', size: 24, life: 2.8, wobble: 0.04 });
            this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 80, text: `ずぶ濡れ……我慢がゆるむ（${S.soakTurns ?? 4} ターン）`, color: '#9fdcff', size: 17, life: 2.4 });
            this.emit('se', { id: 'fountainOffer', gain: 1.2 });
            ex.refresh?.();
            this.carryBrand?.('fountain', at, 0.6);   // 2026-12-04：はじめてなら、刻印
            if (limit) this.later(1.0, () => this.carryLimitClimax?.(e, 'fountain'));   // 限界：そのまま、泉で果てさせられる（2026-12-02）
          });
        }
      });
    }
  }
};
