// File: src/battle/combatDrainSlime.js
// Combat のメソッド群：ドレインスライムの呪文（2026-12-01。数値は balance.drainSlime）
//   魔女（casters）が予告のあと、主人公の体内にドレインスライムを植えつける
//   ・体内のスライムは、毎ターン経験値を吸い、everyStat ターンごとに能力をひとかたまり吸う（ためこむ）
//   ・turns ターンたつと「大噴出」：ためこんだ経験値と能力が、特大のスライムになって、まわりにまき散らされる。
//     そのうえ、さらにまき散らし（技能・ノードも）・動けない・階じゅうに知られる・女の子みんなが強くなる・経験値がとても濃くなる・「こぼし癖」
//     まき散らされたスライムは、毎ターン、いちばん近い女の子のほうへ這っていく
//   ・育つのが早まる（2026-12-01。feed）：技で吸われる（hit）・果てる（climax）・誘いに乗る／おねだりする（accept）たびに、
//     残りのターンが減る。植えつけた魔女の near マス以内にいると、毎ターン nearCaster ぶん余計に減る（魔女の呼びかけ）。数値は balance.drainSlime.feed
//   ・解く方法：植えつけた魔女を倒す。倒すと、スライムが溶けて、ためこまれた経験値と能力が戻る
//   ・階を移っても、スライムは体内に残る。その魔女も、匂いを追って次の階に来る
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { pick, shuffle } from '../core/util.js';

const S = (c) => c.B.drainSlime ?? {};
const LINES = {
  cast: ['ふふ……お腹の中に、かわいい子を入れてあげる♡', 'この子が、あなたの中で育つの。……100 ターン後が楽しみね', '呪文、完成♡ ……もう、わたしを倒すしかないわよ', 'お腹、ちょっと冷たかった？ ……すぐ、なじむわ', 'わたしの子、大事に育ててね♡ ……あなたの経験値で'],
  tick: ['お腹の子、元気に育ってる？♡', 'あと少しで、ぜーんぶ出ちゃうわね', 'わたしを倒さないと……どうなるか、わかってる？', '今日もいっぱい食べてるわね、お腹の子♡', 'ほら、ぽこって動いた。……あなたの経験値、おいしいって', '倒しに来ないの？ ……ふふ、育つのを待ってるんだ'],
  // ため（2026-12-01）：噴き出す直前。植えつけた魔女が、ささやく（主人公はしゃべらない）
  brink: ['もうすぐ……ぱんぱんね♡', 'ほら、お腹……はちきれそう♡', 'あと少し。……がまん、できる？', 'もう、お腹の中、スライムでいっぱいね♡', '次のターンで……ぜんぶよ♡'],
  charge: ['ほら、出しちゃえ♡', 'だめよ、止められないの♡', 'ぜんぶ……出しなさい♡', 'ほら、みんな見てるわよ？ ……出して', 'こらえても無駄。……この子が、押し出しちゃうの♡'],
  burst: ['あはっ……ぜんぶ、出ちゃった♡', 'ほら、みんな。……ごちそうよ♡', '育てたスライムが、きれいに咲いたわ♡', 'あらあら、床じゅうスライムだらけ♡ ……ぜんぶ、あなたの経験値よ', 'みんな、拾って♡ ……早い者勝ちよ'],
  cured: ['……そんな、わたしの子が……'],
  // スライムで果てる（2026-12-02）
  writhe: ['お腹の子、暴れてるでしょ？♡ ……そのまま、出しちゃえ', '中から、くちゅくちゅ……♡ がまんできる？', 'わたしの子に、いじめられてるの？ かわいい♡', '触ってもいないのに、腰が引けてる……♡', 'お腹の中から、弱いところ、ぜんぶ知られちゃってるわね'],
  // その子のシーンの台詞（see・tease・peak・after。主人公はしゃべらない。女の子が気持ちを代わりに言う）
  climax: {
    see: '「あら……お腹の子が、暴れだしたみたい♡ ……もう、止まらないわよ」',
    tease: ['（お腹の奥で、スライムがぬるぬると、うごめきつづける）', '「中から、くちゅくちゅって……♡ わたしの子、あなたの弱いところ、ぜんぶ知ってるの」', '「腰、ひくひくしてる♡ ……触ってもいないのにね」'],
    peak: '「ほら……お腹の子に、ぜんぶ出しちゃえ♡」',
    after: '「あはっ、スライムだけで果てちゃった♡ ……ぜんぶ、この子のごはんよ」'
  },
  feed: {
    hit: ['吸われるたびに、お腹の子が喜んでる♡', 'ほら、また育った♡', 'あなたが吸われると、この子にも届くのよ♡', 'あら、また早まっちゃった'],
    climax: ['あはっ、果てたら……お腹の子が、ぐんと育ったわ♡', 'いっぱい出したから、ごはんがいっぱい♡', '果てるたびに、噴き出すのが早くなるのに……がまんできないのね'],
    accept: ['自分から？ ……お腹の子も、喜んでる♡', '誘いに乗るたび、この子が育つの。……知ってて乗ったでしょ', 'ほら、また育った。……負けたかったのね♡'],
    nearCaster: ['ママが近くにいると、育つのが早いの♡', 'わたしのそばだと、この子、はしゃいじゃうの', '近くにいてくれるの？ ……お腹の子、うれしそう♡'],
    witch: ['ほら、ごはん♡ お腹の子が、喜んでる', 'もっと大きくなあれ♡', 'ママからの、おやつよ♡']
  }
};

export const drainSlimeMethods = {
  /** 体内のスライム（無ければ null） */
  drainSlime() {
    return this.save.currentRun?.drainSlime ?? null;
  },

  /** その子が、呪文を唱える子か */
  drainSlimeCaster(e) {
    return Boolean(S(this).casters?.includes(e?.speciesId));
  },

  /** 予告（tacticIntent から）：見えていて、近い。体内にまだスライムがいない */
  drainSlimeIntent(e, dist) {
    const C = S(this);
    if (!this.drainSlimeCaster(e) || this.drainSlime() || dist > (C.range ?? 4) || !this.exp.map.isVisible?.(e.tx, e.ty)) return null;
    if ((e.slimeCd ?? -1) > (this.exp.turnCount ?? 0) || Math.random() >= (C.casterChance?.[e.speciesId] ?? C.chance ?? 0.25)) return null;
    e.tactic = { kind: 'slimeCurse' };
    const b = this.body(e);
    this.fx({ type: 'glyph', x: b.x, y: b.y + 40, style: 'heart', color: '#9b6bff', sub: '#c9ff9f', r: 70, life: 1.6, spin: 3 });
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 52, text: '「……ドレインスライムの呪文」詠唱中', color: '#b48cff', size: 18, life: 1.8, rise: 6 });
    this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: 0.7, params: { sec: 1 } });
    return { kind: 'slimeCurse', sub: `次の番、体内にドレインスライムを植えつけられる（${C.turns ?? 100} ターン後に大噴出。この魔女を倒すと解ける）` };
  },

  /** 実行（tacticAct から） */
  drainSlimeAct(e, dist) {
    const C = S(this);
    e.slimeCd = (this.exp.turnCount ?? 0) + (C.cdTurns ?? 12);
    if (dist > (C.range ?? 4)) return 'move';
    this.drainSlimePlant(e);
    this.actedThisTurn = true;
    return null;
  },

  /** 植えつける */
  drainSlimePlant(e, { left = null } = {}) {
    const C = S(this);
    if (this.drainSlime() || this.defeated) return false;
    const run = this.save.currentRun;
    run.drainSlime = { by: e.id, sp: e.speciesId, name: e.name, left: left ?? C.turns ?? 100, total: left ?? C.turns ?? 100, exp: 0, units: 0, stats: [], burst: false };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const eb = this.body(e);
    this.fx({ type: 'beam', from: { x: eb.x, y: eb.y - 40 }, to: { x: hb.x, y: hb.y - 20 }, color: '#9b6bff', width: 8, life: 0.7 });
    this.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 40 }, to: { x: hb.x, y: hb.y - 10 }, shapes: ['bubble', 'heart'], colors: ['#9b6bff', '#c9ff9f', '#ff9fd0'], count: 24, size: [4, 9], life: 0.6, arc: 40, glow: true });
    this.fx({ type: 'glyph', delay: 0.3, x: hb.x, y: hb.y + 30, style: 'heart', color: '#9b6bff', sub: '#c9ff9f', r: 90, life: 1.6, spin: 2 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 140, text: 'お腹の中に、ドレインスライムを植えつけられた……', color: '#b48cff', size: 26, life: 2.6, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: this.head(hero).y - 106, text: `${run.drainSlime.left} ターン後に大噴出（${e.name}を倒すと解ける）`, color: '#e8ffd0', size: 17, life: 3.0 });
    this.emit('se', { id: 'slimePlant', gain: 1 });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(LINES.cast)); });
    this.emit('log', 'girlNote', { text: `${e.name}の呪文で、体内にドレインスライムを植えつけられた。毎ターン経験値を、${C.everyStat ?? 10} ターンごとに能力を吸われ、${run.drainSlime.left} ターン後に大噴出する（${e.name}を倒すと解けて、吸われた分が戻る）` });
    e.lured = true;
    return true;
  },

  /**
   * 育つのが早まる（2026-12-01）：reason＝hit（技で吸われた）・climax（果てた）・accept（誘いに乗った・おねだりした）・near（魔女のそば）
   *   残りは 1 より下げない（大噴出は、ターンの区切り drainSlimeTurn で起きる）
   */
  drainSlimeFeed(reason, nOverride = null) {
    const sl = this.drainSlime();
    if (!sl || sl.burst || this.defeated) return 0;
    const n = nOverride ?? S(this).feed?.[reason] ?? 0;
    if (!(n > 0) || sl.left <= 1) return 0;
    const before = sl.left;
    sl.left = Math.max(1, sl.left - n);
    const got = before - sl.left;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const big = reason === 'climax' || reason === 'accept' || n >= 8;
    this.fx({ type: 'callout', delay: big ? 0.6 : 0.2, x: hb.x + (big ? 0 : 46), y: this.head(hero).y - (big ? 96 : 34), text: big ? `お腹のスライムが、ぐんと育った……（あと ${sl.left} ターン）` : `スライム -${got}`, color: '#b48cff', size: big ? 20 : 13, life: big ? 2.0 : 0.9, rise: 8 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: big ? 48 : 26, squash: 0.7, color: '#9b6bff', width: big ? 4 : 2, alpha: 0.7, life: 0.5 });
    if (big) this.emit('se', { id: 'slimeCrawl', gain: 0.7 });
    sl.fedNote ??= {};
    if (!sl.fedNote[reason]) {   // しくみごとに 1 回だけ、何で早まったかを知らせる
      sl.fedNote[reason] = true;
      const why = { hit: '技で吸われるたびに', climax: '果てるたびに', accept: '誘いに乗る・おねだりするたびに', nearCaster: '植えつけた魔女のそばにいると、毎ターン', witch: 'ドレインスライムの魔女の技を受けるたびに' }[reason];
      this.emit('log', 'girlNote', { text: `ドレインスライムは、${why}早く育つ（-${n} ターン）` });
      const by = this.exp.units.find((u) => u.id === sl.by);
      if (by && this.exp.map.isVisible?.(by.tx, by.ty)) this.later(0.5, () => { if (this.exp.units.includes(by)) this.speak(by, pick(LINES.feed[reason] ?? LINES.tick)); });
    }
    return got;
  },

  /** 1 ターンごと（planIntents から） */
  drainSlimeTurn() {
    const sl = this.drainSlime();
    if (!sl || this.defeated || this.solo || this.exp.haven) return;   // ボス戦の前のセーフティルームでは、育たない（2026-12-31）
    if (sl.burst) { this.drainSlimeCrawl(); return; }
    if (sl.charging) { sl.charging = false; this.drainSlimeBurst(); return; }   // ための途中で止まっていた（読みこみ直しなど）：そのまま噴き出す
    const C = S(this);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    sl.left -= 1;
    // 植えつけた魔女のそば：呼びかけで、よけいに育つ
    const caster = this.exp.units.find((u) => u.id === sl.by && u.hp > 0);
    if (caster && sl.left > 1 && chebyshev(caster.tx, caster.ty, hero.tx, hero.ty) <= (C.feed?.near ?? 3)) this.drainSlimeFeed('nearCaster');
    // 経験値を吸う
    const res = this.drainHeroExp(0, { exact: this.expForLevels(Math.max(1, Math.round((this.spillLevels?.() ?? 1) * (C.expPerTurn ?? 0.4)))), quiet: true });
    if (res?.lost > 0) {
      sl.exp += res.lost;
      sl.units += res.units ?? 0;
      if (this.exhausted && caster) this.exhaustedBy ??= caster;
    }
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 22 + 10 * (1 - sl.left / sl.total), squash: 0.7, color: '#9b6bff', width: 2, alpha: 0.6, life: 0.5 });
    // 能力を吸う
    const every = C.everyStat ?? 10;
    if (sl.left > 0 && (sl.total - sl.left) % every === 0) {
      const x = (this.harvestInspect?.() ?? []).filter((q) => ['mana', 'resist'].includes(q.kind))[0];
      const amt = x ? this.harvestAmount?.(x.kind, x.attr, C.stat) ?? 0 : 0;
      if (x && amt > 0) {
        this.spillStatTake?.(x.kind, x.attr, amt);
        sl.stats.push({ kind: x.kind, attr: x.attr, amt });
        this.emit('persist');
      }
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `お腹のスライムが育つ……（あと ${sl.left} ターン${x && amt > 0 ? `・${this.spillStatName?.(x.kind, x.attr, amt) ?? '能力'}を吸われた` : ''}）`, color: '#b48cff', size: 16, life: 1.6 });
      this.emit('se', { id: 'slimeCrawl', gain: 0.8 });
      const by = this.exp.units.find((u) => u.id === sl.by);
      if (by && this.exp.map.isVisible?.(by.tx, by.ty) && Math.random() < 0.5) this.speak(by, pick(LINES.tick));
    }
    if (sl.left === 10) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: 'お腹のスライムが、暴れだした……（あと 10 ターン）', color: '#ff4fa3', size: 22, life: 2.2, wobble: 0.06 });
      this.emit('se', { id: 'conditionDanger', gain: 0.8 });
    }
    // 噴き出す前の予告（2026-12-01）：あと 2 ターン・あと 1 ターン
    if (sl.left === 2 || sl.left === 1) {
      const by = this.exp.units.find((u) => u.id === sl.by && u.hp > 0);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: sl.left === 1 ? 'お腹のスライムが、はちきれそう……（次のターン、噴き出す）' : 'お腹が、ぐるぐる鳴っている……（あと 2 ターン）', color: '#ff4fa3', size: sl.left === 1 ? 24 : 20, life: 2.2, wobble: 0.05 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: sl.left === 1 ? 70 : 50, squash: 0.7, color: '#c9ff9f', width: 4, alpha: 0.8, life: 0.7 });
      this.emit('se', { id: 'slimeCrawl', gain: 0.9 });
      if (sl.left === 1) this.emit('se', { id: 'conditionDanger', delay: 0.2, gain: 0.7 });
      if (by && this.exp.map.isVisible?.(by.tx, by.ty)) this.later(0.5, () => { if (this.exp.units.includes(by)) this.speak(by, pick(LINES.brink)); });
    }
    if (sl.left <= 0) { this.drainSlimeCharge(); return; }
    this.drainSlimeLimitTurn(sl);
  },

  /**
   * スライムで果てる（2026-12-02）：限界のあいだ、お腹のスライムがうごめいて、限界ゲージを進める。
   *   底まで来たら、スライムだけで果てる（植えつけた魔女がいれば、その子のシーン。いなければ、いちばん近い子）
   */
  drainSlimeLimitTurn(sl) {
    const C = S(this).climax ?? {};
    if (!this.limitOn?.() || this.bound || this.solo || this.defeated || this.climax?.isClimax?.()) return;
    const hs = this.hs;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const floor = this.limitFloor?.() ?? 1;
    const before = hs.mp;
    const cut = Math.max(1, Math.round(hs.maxMp * (C.limitRate ?? 0.07)));
    hs.mp = Math.max(floor, hs.mp - cut);
    const lost = before - hs.mp;
    const by = this.exp.units.find((u) => u.id === sl.by && u.hp > 0);
    if (lost > 0) {
      this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 20, text: this.limitGainText(lost), style: 'mp' });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: 'お腹のスライムが、中でうごめく……', color: '#b48cff', size: 16, life: 1.3, rise: 10 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 30, r: 34, squash: 0.7, color: '#c9ff9f', width: 3, alpha: 0.8, life: 0.6 });
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 36, shapes: ['bubble', 'dot', 'heart'], colors: ['#c9ff9f', '#b48cff', '#ffd6ec'], count: 10, speed: [20, 70], size: [3, 7], life: 0.7, gravity: -20, glow: true });
      this.emit('se', { id: 'slimeCrawl', gain: 0.85 });
      this.emit('drainPulse', { strength: 0.4 });
      if (by && this.exp.map.isVisible?.(by.tx, by.ty) && Math.random() < 0.3) this.speak(by, pick(LINES.writhe));
    }
    if (hs.mp > floor) return;
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    if (run.slimeClimaxAt != null && turn - run.slimeClimaxAt < (C.cdTurns ?? 15)) return;
    const girl = by ?? this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.dormant).sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
    const prevBeg = this.begging;
    this.begging = true;   // 限界の決まりの外（スライムが果てさせる）で、シーンを出せるか
    const can = Boolean(girl && this.canSoloScene?.());
    this.begging = prevBeg;
    if (!can) return;
    run.slimeClimaxAt = turn;
    this.fx({ type: 'wash', color: '#7a4fd0', alpha: 0.35, mode: 'full', life: 1.6, inSec: 0.2 });
    // 2026-12-22：札は、0.6 秒後のシーンが始まるころに消す（前は 2.2 秒残って、シーンの題と、同じ文が 2 つ並んでいた。npm run proof -- drainSlime）
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 140, text: 'お腹のスライムだけで……果てさせられる', color: '#c9ff9f', size: 26, life: 1.1, wobble: 0.1 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['bubble', 'heart', 'dot'], colors: ['#c9ff9f', '#b48cff', '#ff9fd0'], count: 30, r0: 160, r1: 8, turns: 1.4, life: 1.2, size: [4, 9], glow: true });
    this.emit('se', { id: 'slimeCrawl', gain: 1.1 });
    this.emit('log', 'girlNote', { text: 'お腹のドレインスライムがうごめいて、スライムだけで果てた（スライムイキ）' });
    this.later(0.6, () => {
      if (this.bound || this.solo || this.defeated || !this.exp.units.includes(girl)) return;
      this.begging = true;   // 限界の決まりの外（スライムが果てさせる）
      try { this.startSoloScene([girl], { skillName: 'ドレインスライム', kind: 'skill', lines: LINES.climax, caption: 'お腹のスライムだけで、果てさせられる' }); } finally { this.begging = false; }
    });
  },

  /**
   * ため（2026-12-01）：噴き出す前に、ひと呼吸。お腹がふくらみ、まわりのスライムの気配が主人公へ吸い寄せられ、
   *   ぐぷ……ごぽっ……と鳴って、しぼむ輪がだんだん速くなる。そのあいだは動けない。終わったら大噴出（揺らさない・点滅させない）
   */
  drainSlimeCharge() {
    const sl = this.drainSlime();
    if (!sl || sl.burst || sl.charging) return;
    const C = S(this);
    const sec = C.chargeSec ?? 2.4;
    sl.charging = true;
    const ex = this.exp;
    const hero = ex.hero;
    const by = ex.units.find((u) => u.id === sl.by && u.hp > 0) ?? null;
    ex.holdBusy?.(sec + 0.6);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'callout', x: hb.x, y: hy - 150, text: 'お腹のスライムが……ふくらんでいく……', color: '#c9ff9f', size: 26, life: sec, wobble: 0.04 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 20, style: 'heart', color: '#9b6bff', sub: '#c9ff9f', r: 90, life: sec + 0.2, spin: 1.2 });
    // しぼむ輪が、だんだん速く（6 つ。間が詰まっていく）
    let at = 0;
    for (let k = 0; k < 6; k++) {
      const gap = 0.55 - 0.08 * k;
      this.fx({ type: 'ring', delay: at, x: hb.x, y: hb.y - 10, r: 150 - 12 * k, r1: 18, squash: 0.6, color: k % 2 ? '#c9ff9f' : '#9b6bff', width: 3 + k * 0.6, alpha: 0.6 + 0.06 * k, life: Math.max(0.3, gap + 0.1), shrink: true });
      this.fx({ type: 'swirl', delay: at, x: hb.x, y: hb.y - 30, shapes: ['bubble', 'drop'], colors: ['#9b6bff', '#c9ff9f', '#ff9fd0'], count: 8 + 3 * k, r0: 140, r1: 10, turns: 0.8, life: Math.max(0.35, gap), size: [3, 7], glow: true });
      this.emit('se', { id: 'slimeCrawl', delay: at, gain: 0.5 + 0.08 * k });
      at += gap;
    }
    // お腹の音（ことばではなく、音として）
    this.fx({ type: 'callout', delay: 0.5, x: hb.x - 50, y: hy - 70, text: 'ぐぷ……', color: '#b48cff', size: 18, life: 0.9, rise: 10 });
    this.fx({ type: 'callout', delay: 1.2, x: hb.x + 50, y: hy - 84, text: 'ごぽっ……', color: '#b48cff', size: 21, life: 0.9, rise: 10 });
    this.fx({ type: 'callout', delay: 1.8, x: hb.x, y: hy - 100, text: 'ぐぷぷぷ……♡', color: '#ff9fd0', size: 25, life: 0.8, wobble: 0.08 });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.later(1.2, () => { if (!this.defeated) this.emit('anim', { unit: hero, tag: 'hit' }); });
    this.later(1.9, () => { if (!this.defeated) this.emit('anim', { unit: hero, tag: 'hit' }); });
    this.emit('se', { id: 'conditionDanger', gain: 0.8 });
    if (by && ex.map.isVisible?.(by.tx, by.ty)) this.later(0.9, () => { if (ex.units.includes(by)) this.speak(by, pick(LINES.charge)); });
    this.emit('log', 'girlNote', { text: 'お腹のスライムが、ふくらんでいく……（噴き出す）' });
    this.later(sec, () => {
      const s = this.drainSlime();
      if (!s || s.burst || this.defeated) { if (s) s.charging = false; return; }
      s.charging = false;
      this.drainSlimeBurst();
    });
  },

  /** 大噴出：ためこんだものが、特大のスライムになってまき散らされる。そのうえ、特大のデメリット */
  drainSlimeBurst() {
    const sl = this.drainSlime();
    const C = S(this);
    if (!sl || sl.burst) return;
    sl.burst = true;
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const by = ex.units.find((u) => u.id === sl.by && u.hp > 0) ?? null;
    const T = this.B.tile.size;
    // 1) ためこんだ経験値：特大のスライムの雫（いくつにも分けて、まわりへ）
    const n = Math.max(6, Math.min(C.burstDrops ?? 14, Math.ceil(sl.exp / Math.max(1, this.expForLevels(this.spillLevels())))));
    const spots = this.spillFreeTiles?.(1, 6) ?? [];
    shuffle(spots, Math.random);
    const list = this.spills();
    let made = 0;
    for (let i = 0; i < n && spots[i]; i++) {
      const p = spots[i];
      const exp = Math.max(1, Math.round(sl.exp / n));
      list.push({ x: p.x, y: p.y, kind: 'exp', exp, units: sl.units / n, levels: 0, count: 4, size: 4, born: ex.turnCount ?? 0, seed: Math.random() * 10, slime: true });
      made += 1;
      this.fx({ type: 'flow', delay: 0.05 * i, from: { x: hb.x, y: hb.y - 20 }, to: this.spot(p.x, p.y), shapes: ['bubble', 'heart'], colors: ['#9b6bff', '#c9ff9f', '#ff7ab8'], count: 6, size: [5, 10], life: 0.5, arc: 80, glow: true });
      this.emit('se', { id: 'spillSplat', delay: 0.4 + 0.05 * i, tx: p.x, ty: p.y, gain: 0.7, params: { size: 4 } });
    }
    // 2) ためこんだ能力：能力のスライム（女の子に拾われると、戻らない）
    for (const [k, st] of sl.stats.entries()) {
      const p = spots[n + k];
      if (!p) break;
      const id = `slime${Date.now().toString(36)}${k}`;
      list.push({ x: p.x, y: p.y, kind: st.kind, id, attr: st.attr, name: this.spillStatName?.(st.kind, st.attr, st.amt) ?? '能力', amt: st.amt, born: ex.turnCount ?? 0, seed: Math.random() * 10, slime: true });
      if (st.kind !== 'mana') (this.p.spillStatPending ??= []).push({ id, kind: st.kind, attr: st.attr, amt: st.amt });
    }
    // 3) 特大のデメリット
    this.spillFrom?.(by, C.burstSpill ?? 8, { piece: true, web: true, quiet: true, label: '大噴出……' });
    this.handleEvents(this.conditions.addStatus('pinned', C.burstPinned ?? 3), by, null);
    for (const u of ex.units) if (u.kind === 'enemy' && u.hp > 0) { u.lured = true; u.girlBoost = (u.girlBoost ?? 1) * (C.burstBoost ?? 1.2); }
    this.addDensity?.(C.burstDensity ?? 400, { full: true });
    this.gainWeakness?.('spillHabit', C.burstWeak ?? 30, { delay: 1.4 });
    // 演出：紫と黄緑のスライムが、何度も噴き上がる（揺らさない・点滅させない）
    for (let w = 0; w < 4; w++) {
      this.fx({ type: 'burst', delay: 0.25 * w, x: hb.x, y: hb.y - 30, shapes: ['bubble', 'heart', 'drop'], colors: ['#9b6bff', '#c9ff9f', '#ff7ab8', '#ffffff'], count: 40, speed: [120, 340], size: [6, 14], life: 1.3, gravity: 380, glow: true });
      this.fx({ type: 'ring', delay: 0.25 * w, x: hb.x, y: hb.y + 10, r: 120 + 60 * w, squash: 0.55, color: w % 2 ? '#c9ff9f' : '#9b6bff', width: 7, alpha: 0.9, life: 1.0 });
    }
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 40, shapes: ['bubble', 'heart'], colors: ['#9b6bff', '#c9ff9f', '#ff9fd0'], count: 40, r0: 260, r1: 20, turns: 1.8, life: 1.4, size: [6, 12], glow: true });
    this.fx({ type: 'wash', color: '#9b6bff', alpha: 0.35, mode: 'edge', life: 2.0, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 170, text: 'ドレインスライム、大噴出――', color: '#c9ff9f', size: 38, life: 3.0, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: hy - 126, text: `ためこまれた経験値・能力が、特大のスライムになって ${made + sl.stats.length} つ……`, color: '#e8d8ff', size: 19, life: 3.2 });
    this.fx({ type: 'callout', delay: 1.2, x: hb.x, y: hy - 98, text: `${C.burstPinned ?? 3} ターン動けない・階じゅうに知られた・女の子みんなが強くなった`, color: '#ff9fd0', size: 16, life: 3.2 });
    this.emit('se', { id: 'slimeBurst', gain: 1.2 });
    this.emit('se', { id: 'spillDrop', delay: 0.3, gain: 1.2, params: { n: 6, amt: 1, huge: true } });
    this.emit('anim', { unit: hero, tag: 'hit' });
    if (by) this.later(0.8, () => { if (ex.units.includes(by)) this.speak(by, pick(LINES.burst)); });
    this.emit('log', 'girlNote', { text: `ドレインスライムが大噴出した……ためこまれた経験値と能力が、特大のスライムになってまき散らされた（スライムは、近くの女の子へ這っていく）` });
    this.emit('persist');
    ex.refresh?.();
  },

  /** 噴き出したスライムは、毎ターン、いちばん近い女の子のほうへ 1 マス這う */
  drainSlimeCrawl() {
    const ex = this.exp;
    const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);
    let any = false;
    for (const s of this.spills()) {
      if (!s.slime || !girls.length) continue;
      const g = girls.sort((a, b) => chebyshev(a.tx, a.ty, s.x, s.y) - chebyshev(b.tx, b.ty, s.x, s.y))[0];
      if (chebyshev(g.tx, g.ty, s.x, s.y) <= 0) continue;
      const step = [[Math.sign(g.tx - s.x), Math.sign(g.ty - s.y)], [Math.sign(g.tx - s.x), 0], [0, Math.sign(g.ty - s.y)]].find(([dx, dy]) => (dx || dy) && ex.walk(s.x + dx, s.y + dy) && ex.unitAt(s.x + dx, s.y + dy) !== ex.hero);
      if (!step) continue;
      s.x += step[0];
      s.y += step[1];
      any = true;
    }
    if (!this.spills().some((s) => s.slime)) this.save.currentRun.drainSlime = null;   // ぜんぶ拾われた・拾い戻した：おしまい
    if (any) { this.emit('se', { id: 'slimeCrawl', gain: 0.6 }); ex.refresh?.(); }
  },

  /** 倒した（killEnemy から）：植えつけた魔女なら、スライムが溶けて、ためこまれた分が戻る */
  drainSlimeOnKill(enemy) {
    const sl = this.drainSlime();
    if (!sl || sl.burst || sl.by !== enemy.id) return;
    this.save.currentRun.drainSlime = null;
    if (sl.exp > 0) this.heroRegainExp?.(sl.exp);
    for (const st of sl.stats) this.spillStatGive?.(st.kind, st.attr, st.amt);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['star', 'bubble'], colors: ['#ffffff', '#c9ff9f', '#9fe3ff'], count: 30, speed: [60, 180], size: [4, 9], life: 1.0, gravity: -60, glow: true });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 140, color: '#c9ff9f', width: 5, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `スライムが溶けた……吸われた経験値${sl.stats.length ? 'と能力' : ''}が戻った`, color: '#c9ff9f', size: 24, life: 2.4 });
    this.emit('se', { id: 'spillRegain', gain: 1 });
    this.emit('log', 'girlNote', { text: `${enemy.name}を倒して、ドレインスライムの呪いが解けた（経験値 ${sl.exp}${sl.stats.length ? `・能力 ${sl.stats.length} つ` : ''}が戻った）` });
    this.emit('persist');
  },

  /** 階の始め（exploration から）：スライムが体内に残っていれば、植えつけた魔女も、匂いを追って来る */
  drainSlimeFloor() {
    const sl = this.drainSlime();
    if (!sl) return;
    if (sl.burst) { this.save.currentRun.drainSlime = null; return; }   // 噴き出したスライムは、階を移ると消える
    if (this.exp.units.some((u) => u.id === sl.by && u.hp > 0)) return;
    if (!ENEMIES_BY_ID[sl.sp]) return;
    const cell = this.exp.hiddenSpawnCell?.(6, 14) ?? this.exp.hiddenSpawnCell?.(3);
    const u = cell ? this.exp.spawnEnemy(sl.sp, cell.x, cell.y) : null;
    if (!u) return;
    sl.by = u.id;
    u.lured = true;
    this.emit('log', 'girlNote', { text: `${u.name}が、お腹のスライムの匂いを追って、この階に来た（倒すと解ける。あと ${sl.left} ターン）` });
  }
};
