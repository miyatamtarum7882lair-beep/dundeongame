// File: src/battle/spill/beats.js
// いつこぼれるか：絶頂の拍、技のあと、コンビ技、続けて当たった攻撃
import { S, SPILL_LOOK } from './common.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { pick } from '../../core/util.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { isSpillSkill, SPILL_BINDS } from '../../data/spillSkills.js';
import { webSpillSkills } from '../skillTree.js';
import { weakPct } from '../weakness.js';

// こぼれ技の連続（2026-12-06）：続けて使うと決めたとき（announce）・連鎖が伸びたとき（chain2・chain3・chain4：4 以上）。主人公の気持ちを、女の子が代弁する
const SPILL_REPEAT_TALK = {
  announce: [
    'まだ出るよね？ ……もう一回♡',
    'こぼれるの、止まらないんだ？ じゃあ、続けてあげる♡',
    '逃げないの？ ……ふふ、もう一回してほしいんだ',
    'ほら、またこぼれる準備、できてる顔♡',
    '離れれば止まるのに……そこにいてくれるんだ',
    'さっきの、まだ床に残ってるよ？ その上に、もう一回'
  ],
  chain2: [
    '二回目なのに、さっきよりたくさん♡',
    'また、こぼしちゃったね♡ ……もう、くせになってる？',
    '拾われるの分かってるのに、止められないんだね♡',
    'ほら、また。……さっきより、こぼれるの早かったよ',
    '二回目は、我慢するの忘れちゃった？'
  ],
  chain3: [
    '三回目♡ ……出すたびに、気持ちよくなってるでしょ',
    'ねえ、自分から差し出してるみたい♡',
    'こぼれるたびに、腰が抜けていく顔……かわいい♡',
    'いち、に、さん……ちゃんと数えてるからね',
    'もうやめたいって顔なのに、足はこっちに来てる'
  ],
  chain4: [
    'もう止まらないね♡ ……ぜんぶ、こぼしちゃお',
    '経験値、床いっぱい♡ ……みんなで拾ってあげる',
    'こぼすために、ここに来たみたい♡ ……ほら、もう一回',
    '数えるの、もうやめよっか。どうせ止まらないもんね',
    '床、あなたの経験値でびしょびしょ……みんな、拾いほうだい'
  ]
};

export const spillBeatMethods = {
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
    if (Math.random() >= (C.chance ?? 1) || !this.spillOtherOk('climax')) return 0;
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
    // 2026-12-06：離れたところから決まったこぼれ技は、ときどきしか、こぼれない（連鎖も数えない）
    const hero = this.exp.hero;
    if (hero && chebyshev(e.tx, e.ty, hero.tx, hero.ty) >= 2 && !this.spillOtherOk('rangedSkill')) return;
    const run = this.save.currentRun;
    const before = this.spillChainNow();
    const chain = Math.min(K.maxChain, before + 1);
    run.spillChain = { n: chain, turn: this.exp.turnCount ?? 0, by: e.id };
    const extra = chain - 1;
    const already = (this.spillSerial ?? 0) > (pl.spillSerial0 ?? 0);
    const n = (already ? 0 : K.base) + extra * (K.perChain ?? 1) + this.spillWebAdd(e);   // ウェブの外周「こぼし上手」：+1 つぶん。連鎖のボーナス（2026-12-06：連鎖ごとに +perChain）
    const piece = Math.random() < (K.pieceChance ?? 0) + (K.piecePer ?? 0) * extra;
    const serial = this.spillSerial;
    this.spillSkillNow = pl.skillId;
    if (n > 0 || piece) this.spillFrom(e, Math.max(1, n), { piece, label: chain >= 2 ? `こぼれ連鎖 ×${chain}……止まらない` : 'こぼれた……', log: `${e.name}の「${this.skillLabel?.(pl.skillId, e) ?? pl.skillId}」で、経験値がこぼれた${chain >= 2 ? `（こぼれ連鎖 ×${chain}）` : ''}` });
    // 当たった時点でこぼれ、ここでは追加の粒が出ない技でも、魔力は一度こぼす。
    if (already && this.spillSerial === serial) this.spillStatTry('mana');
    this.spillSkillNow = null;
    if (run.spillPrime) run.spillPrime.skill = pl.skillId;
    this.spillRepeatPlan(e, pl.skillId, chain);   // 2026-12-06：次の番も、続けて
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
    this.emit('se', { id: 'spillChain', delay: 0.2, gain: 0.8, params: { n: chain } });   // こぼれ連鎖が伸びた（2026-11-29）
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 185, text: `こぼれ連鎖 ×${chain}`, color: '#ff7ab8', size: 26 + 3 * chain, life: 1.8, wobble: 0.1 });
    if (K.webPts > 0) this.treeGain?.(e, { charm: K.webPts * extra, cruel: K.webPts * extra, tease: K.webPts * extra }, e);   // 連鎖のボーナス：その子が育つ（2026-12-06）
    this.later(0.7, () => { if (this.exp.units.includes(e)) this.speak(e, chain >= K.habitAt ? pick(['もう、こぼすのが癖になっちゃったね♡', 'こぼさないと、落ちつかなくなってきた？', 'からだが、こぼし方を覚えちゃったね', '止めかた、もう思い出せないでしょ？']) : pick(SPILL_REPEAT_TALK[chain >= 4 ? 'chain4' : chain === 3 ? 'chain3' : 'chain2'])); });
  },

  /**
   * こぼれ技の連続（2026-12-06）：決まったら、その子は次の番も同じ技を続けて使う（確率は連鎖が伸びるほど下がる。balance の spillSkill.repeat）。
   *   決めたら、頭上に「もう一回♡」と台詞。次の番の行動選び（spillChainWeights）で、その技だけを選ぶ
   */
  spillRepeatPlan(e, skillId, chain) {
    const K = S(this).spillSkill;
    const R = K?.repeat;
    if (!R?.length || !e || chain >= (K.maxChain ?? 6)) { if (e) e.spillRepeat = null; return; }
    const chance = R[Math.min(R.length - 1, chain - 1)] ?? 0;
    if (Math.random() >= chance) { e.spillRepeat = null; return; }
    e.spillRepeat = { skillId, turn: this.exp.turnCount ?? 0, chain };
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 1.0, x: b.x, y: this.head(e).y - 60, text: `もう一回♡（こぼれ連鎖 ×${chain + 1} を狙っている）`, color: '#ff7ab8', size: 17, life: 1.8, rise: 6 });
    this.later(1.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(SPILL_REPEAT_TALK.announce)); });
    this.emit('log', 'girlNote', { text: `${e.name}は、次の番も「${this.skillLabel?.(skillId, e) ?? skillId}」を続けて使うつもりだ（決まると、こぼれ連鎖 ×${chain + 1}。こぼれる量も、その子の育ちも大きくなる）` });
  },

  // ---------------- 組み合わせ技のまき散らし（2026-11-29。combatCombo.comboHit・comboFinish から。spill.combo） ----------------
  /** こぼせる子か（こぼれ技・こぼれ拘束を持つ・ウェブでこぼれ技になった技がある） */
  spillerOf(u) {
    const E = u?.speciesId ? ENEMIES_BY_ID[u.speciesId] : null;
    if (!E) return false;
    const ids = [...(E.skills ?? []), ...(E.bindSkills ?? []), E.normalSkill, E.advancedSkill, E.choiceSkill].filter(Boolean);
    return ids.some((id) => isSpillSkill(id) || SPILL_BINDS[id]) || webSpillSkills(this.p, u.speciesId, this.B).size > 0;
  },

  /** その組み合わせ技のデータに、もう「こぼす」効果があるか（女の子の組。あれば、ここでは足しすぎない） */
  comboOwnSpill(combo) {
    const E = this.comboEntry?.(combo);
    return Boolean(E?.fx?.some((f) => f.do === 'spill'));
  },

  /**
   * 組み合わせ技の一撃（2026-11-29）：hitChance（こぼせる子 1 人ごとに +spillerHit）で 1 つぶん、こぼれる。
   *   前は、データに「こぼす」効果がある組（女の子の組の一部）しか、こぼれなかった
   */
  spillComboHit(combo, u, i) {
    const K = S(this).combo;
    if (!K || this.defeated || !u) return 0;
    const units = [combo.a, combo.b, combo.c].filter(Boolean);
    const spillers = units.filter((x) => this.spillerOf(x)).length;
    const own = this.comboOwnSpill(combo);
    const chance = (own ? 0 : K.hitChance) + K.spillerHit * spillers;
    if (!(chance > 0) || Math.random() >= chance * (S(this).other?.combo ?? 1)) return 0;
    return this.spillFrom(u, 1, { noCallout: i > 0, label: `${combo.def?.name ?? '組み合わせ技'}……こぼれた`, log: `${units.map((x) => x.name).join('と')}の組み合わせ技で、経験値がこぼれた` });
  },

  /**
   * 組み合わせ技の決め（2026-11-29）：finishN（データに「こぼす」効果がある組は 0）＋ こぼせる子 1 人ごとに spillerFinish（＋ウェブの「こぼし上手」）つぶん。
   *   こぼせる子がいれば、こぼれ連鎖にも数える
   */
  spillComboFinish(combo) {
    const K = S(this).combo;
    if (!K || this.defeated) return 0;
    const units = [combo.a, combo.b, combo.c].filter((x) => x && this.exp.units.includes(x));
    const spillers = units.filter((x) => this.spillerOf(x));
    let n = (this.comboOwnSpill(combo) || !this.spillOtherOk('combo') ? 0 : K.finishN) + K.spillerFinish * spillers.length;
    for (const x of spillers) n += this.spillWebAdd(x);
    if (n <= 0) return 0;
    const lead = spillers[0] ?? units[0];
    let chain = 0;
    if (spillers.length && K.chain) {
      const SK = S(this).spillSkill;
      chain = Math.min(SK?.maxChain ?? 9, this.spillChainNow() + 1);
      this.save.currentRun.spillChain = { n: chain, turn: this.exp.turnCount ?? 0, by: lead.id };
    }
    const made = this.spillFrom(lead, n, { piece: spillers.length > 0 && Math.random() < (K.pieceChance ?? 0), label: `${combo.def?.name ?? '組み合わせ技'}……二人がかりで、こぼれた${chain >= 2 ? `（こぼれ連鎖 ×${chain}）` : ''}`, log: `${units.map((x) => x.name).join('と')}の組み合わせ技の決めで、経験値が ${n} つぶんまき散らされた${chain >= 2 ? `（こぼれ連鎖 ×${chain}）` : ''}` });
    if (made && spillers.length) this.later(0.9, () => { if (this.exp.units.includes(lead)) this.speak(lead, units.length >= 3 ? pick(['みんなで搾ったら、こんなにこぼれた♡', 'ひとりずつより、みんないっしょのほうが好きなんだね', 'ほら、床いっぱい……みんなで分けよっか']) : pick(['ふたりがかりだと、こぼれる量もすごいね♡', 'ひとりのときより、ずっと多いね……正直なからだ', 'はさまれると、こんなに出ちゃうんだ'])); });
    return made;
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
    if (Math.random() >= Math.min(1, chance * (habit ? 2 : 1)) * (tiny ? this.B.girlCombo?.shrinkStrikeChanceMul ?? 1 : 1) * (S(this).other?.strike ?? 1)) return 0;   // 2026-12-06：こぼれ癖でも、必ずではなく ×2
    return this.spillFrom(e, n + (habit ? 1 : 0) + this.spillWebAdd(e), { label, log: `${e.name}に押しつぶされて、経験値がまわりにまき散らされた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）` });
  },

  /** こぼれる演出：とろっとしたかたまりが、弧を描いて飛び、床でべちゃっと広がる */
  //   size：経験値の雫の大きさ（1〜4。重なって大きくなったほど、べちゃっと大きく。4：特大）
  spillFlowFx(from, t, kind, delay = 0, size = 1) {
    const L = SPILL_LOOK[kind];
    const T = this.B.tile.size;
    const to = this.spot(t.x, t.y);
    const big = kind !== 'exp' && kind !== 'npc';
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
  }
};
