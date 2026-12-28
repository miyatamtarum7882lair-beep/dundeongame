// File: src/battle/spill/bind.js
// 拘束でこぼす：踏み搾り・仕上げ・口移し
import { SPILL_BINDS } from '../../data/spillSkills.js';
import { pick, nowSec } from '../../core/util.js';
import { S } from './common.js';
import { webOpenCount, WEB_NODE_TOTAL, lapsDone, webPickReach } from '../skillTree.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { evStepTo } from '../girls/girlEvent.js';
import { socketTake } from '../girlSockets.js';

// こぼれ拘束のあいだのセリフ（2026-11-29）：拾いに来る子（近づく・拾った）と、拘束している子（主人公の気持ちを代弁）が、かわるがわる
const SPILL_TALK = {
  come: [
    'こぼれてる、こぼれてる♡ ……拾ってあげるね',
    '動けないんだ？ ……じゃあ、ゆっくり拾いに行くね♡',
    'そんなに出しちゃって……もったいないなあ♡',
    'ねえ、それ、わたしがもらってもいいよね？',
    'あ、まだあったかそう……♡ 待ってて',
    '急がなくていいよね。あなた、どこにも行けないもん♡'
  ],
  pick: [
    'ん……♡ 経験値、とろっとしてる',
    'いただきます♡ ……あなたの、目の前で',
    'ほら見て。あなたのだったのに……もう、わたしの♡',
    'おいしい♡ ……もっと、こぼしていいよ',
    '拾っちゃった♡ 返してほしい？ ……だーめ',
    'あなたの頑張ってきたぶん、こんな味なんだね',
    'ちゃんと見てた？ 飲みこむところ'
  ],
  binder: [
    'みんなに拾われてくの、見てるしかないね♡',
    '取り返したいのに、こぼれるのが止まらないんだ……？',
    '悔しいのに、ちょっと気持ちいい……って顔してる♡',
    'ほら、また一粒。……数えてあげよっか？',
    '目の前で拾われるの、くやしいね♡ ……でも、離してあげない',
    '止めたいのに、止めたくない……どっちなの？',
    'こぼれるたびに、みんなが寄ってくるね。人気者だよ'
  ]
};
const pickNew = (list, last) => { const c = list.filter((x) => x !== last); return c[Math.floor(Math.random() * c.length)] ?? list[0]; };

export const spillBindMethods = {
  // ---------------- こぼれ拘束（2026-11-29。data/spillSkills.js の SPILL_BINDS） ----------------
  /** こぼれ拘束が始まった（startBound から。黒い粘液の子は、粘液に沈めたあと gooGirl.js から） */
  spillBindStart(e, skillId) {
    const D = SPILL_BINDS[skillId];
    const bound = this.bound;
    if (!D || !bound || bound.spill) return;
    bound.spill = { by: e.id, skillId, web: Boolean(D.web), sec: 0, ticks: 0, nodes: 0 };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    // 2026-11-29：その子のスキルウェブと、壁ぎわかどうかで強くなる（spillBindBoost）。始まりに決める
    const boost = (bound.spill.boost = this.spillBindBoost(e));
    if (boost.k >= 0.3) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: this.head(hero).y - 120, text: `ウェブで強くなったこぼれ拘束（${boost.laps ? `${boost.laps} 周・` : ''}こぼれる量 +${boost.webN}）`, color: this.theme(e).main, size: 17, life: 2.2 });
    if (boost.wall) {
      this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 185, text: '壁に押しつけられて……逃げ場もなく、こぼれていく', color: '#ff4fa3', size: 24, life: 2.4, wobble: 0.1 });
      this.fx({ type: 'shake', delay: 0.5, power: 1.2 });
      this.fx({ type: 'wash', delay: 0.5, color: '#ff4fa3', alpha: 0.25, mode: 'edge', life: 1.4, inSec: 0.05 });
      this.later(1.6, () => { if (this.bound === bound && this.exp.units.includes(e)) this.speak(e, pick(['壁ぎわだと、逃げられないね♡ ……ほら、ぎゅーって押しつけたら、もっと出ちゃう', 'うしろは壁、前はわたし……どこにも行けないね', '壁ぎわに来ちゃったのは、あなたのほうだよ？'])); });
      this.emit('log', 'girlNote', { text: `壁ぎわで、こぼれ拘束……こぼれる量・続く長さ・能力のこぼれやすさが大きい（壁から離れて捕まれば、弱まる）` });
    }
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 150, text: D.web ? 'こぼれ拘束……覚えたことまで、こぼれていく' : 'こぼれ拘束……抜け出さないと、こぼれ続ける', color: '#ff7ab8', size: 24, life: 2.2, wobble: 0.08 });
    this.fx({ type: 'wash', color: '#ff7ab8', alpha: 0.18, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.later(0.7, () => { if (this.bound === bound && this.exp.units.includes(e)) this.speak(e, D.line); });
    this.emit('log', 'girlNote', { text: `${e.name}の「こぼれ拘束」：果てないかわりに、抜け出すまで経験値${D.web ? 'と勇者のウェブ' : ''}がこぼれ続ける。まわりの子が拾いに来る` });
  },

  /**
   * こぼれ拘束の強さ（2026-11-29。spillBind.webBoost・wall）：
   *   ウェブ：k = 開いたノードの割合 × openK ＋ 回り終えた周 × lapK（max まで）。こぼれる量 +floor(k × nPer)・長く +k × secPer 秒・能力 +k × piecePer・
   *     遠くの子まで呼ぶ +round(k × callPer)・k が fastAt 以上で間隔 -1 秒・nodeAt 以上でノードまで（webChance・webMax）
   *   壁ぎわ（combatGirls.heroAtWall）：こぼれる量 +nAdd・長く +secAdd・能力 +pieceAdd・間隔 -everyCut・呼ぶ +callAdd
   * @returns {{ k, laps, webN, wall, nAdd, secAdd, pieceAdd, everyCut, callAdd, webChance, webMax }}
   */
  spillBindBoost(e) {
    const K = S(this).spillBind;
    const W = K.webBoost ?? {};
    const sp = e?.speciesId;
    const open = sp ? webOpenCount(this.p, sp, this.B) / WEB_NODE_TOTAL : 0;
    const laps = sp ? lapsDone(this.p, sp, this.B) : 0;
    const k = Math.min(W.max ?? 0, open * (W.openK ?? 0) + laps * (W.lapK ?? 0));
    const webN = Math.floor(k * (W.nPer ?? 0));
    const wall = Boolean(K.wall) && Boolean(this.heroAtWall?.());
    const Wl = wall ? K.wall : {};
    return {
      k, laps, webN, wall,
      nAdd: webN + (Wl.nAdd ?? 0),
      secAdd: Math.round(k * (W.secPer ?? 0)) + (Wl.secAdd ?? 0),
      pieceAdd: k * (W.piecePer ?? 0) + (Wl.pieceAdd ?? 0),
      everyCut: (k >= (W.fastAt ?? Infinity) ? 1 : 0) + (Wl.everyCut ?? 0),
      callAdd: Math.round(k * (W.callPer ?? 0)) + (Wl.callAdd ?? 0),
      webChance: k >= (W.nodeAt ?? Infinity) ? W.webChance ?? 0 : 0,
      webMax: W.webMax ?? 0
    };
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
      this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.8 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 175, text: '小さな体じゃ、こらえられない……ぜんぶ、こぼれていく', color: '#b48cff', size: 24, life: 2.4, wobble: 0.1 });
      this.fx({ type: 'wash', color: '#b48cff', alpha: 0.22, mode: 'edge', life: 1.6, inSec: 0.1 });
      this.fx({ type: 'shake', power: 1 });
      this.emit('log', 'girlNote', { text: '小さくされたまま、こぼれ拘束……こぼれる量も、続く長さも、能力のこぼれやすさも、ずっと大きい' });
    }
    const bo = sp.boost ?? {};   // スキルウェブ・壁ぎわ（spillBindBoost）
    // 満足して離す。ただし、自分から離れられない（selfLocked・あきらめ）あいだは、果てるまで続く（我慢も残さない：combatBindPulse）
    if (sp.sec >= K.maxSec + (mod.secAdd ?? 0) + (small?.secAdd ?? 0) + (bo.secAdd ?? 0) && !bound.selfLocked && !bound.giveUp) {
      this.speak(e, pick(['……ぜんぶ出たね♡ みんなに拾われる前に、取り返せるかな？', 'はい、おしまい。急がないと、床のぶん、みんなのになっちゃうよ', '離してあげる……拾いに行く元気、残ってる？']));
      this.escapeBound('release');
      return;
    }
    this.spillBindTalk(bound, e);
    if (sp.sec % Math.max(1, (mod.everySec ?? K.everySec) - (bo.everyCut ?? 0)) !== 0) return;
    sp.ticks += 1;
    const n = Math.min(K.nMax, 1 + Math.floor(sp.sec / K.growSec)) + (SPILL_BINDS[sp.skillId]?.back && bound.isBackBind ? 1 : 0) + (mod.nAdd ?? 0) + (small?.nAdd ?? 0) + (bo.nAdd ?? 0);   // 背後から：+1・その子ごと・小さいと +・ウェブ・壁ぎわ
    const piece = !sp.web && Math.random() < K.pieceChance + K.piecePerTick * sp.ticks + (small?.pieceAdd ?? 0) + (bo.pieceAdd ?? 0);
    const first = sp.ticks === 1;
    this.emit('spillBindBurst', { n, unit: e });   // 真ん中のチャームポイントの絵から、噴き出す（2026-11-29）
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
    // ウェブが進んだ子：ノードまで（webBoost.webMax まで）
    if (!sp.web && !small && (bo.webChance ?? 0) > 0 && (sp.boostNodes ?? 0) < bo.webMax && Math.random() < bo.webChance) {
      const s = this.spillPiece(e, this.spillTiles(1)[0], { force: true, nodeOnly: true });
      if (s) { sp.boostNodes = (sp.boostNodes ?? 0) + 1; if (Math.random() < 0.5) this.speak(e, pick(['覚えたことまで、とろっと……♡ わたし、上手になったでしょ？', 'ウェブのほうまで、こぼれてきた……わたし、うまくなったでしょ', '身につけたことまで、出てきちゃったね'])); }
    }
    if (sp.web && sp.nodes < K.webMax && Math.random() < K.webChance) {
      const s = this.spillPiece(e, this.spillTiles(1)[0], { force: true, nodeOnly: true });
      if (s) {
        sp.nodes += 1;
        if (Math.random() < 0.5) this.speak(e, pick(['ほら、覚えたことも、とろっと……みんな、拾ってね', '経験値だけじゃなくて、覚えたことまで……もったいないね', '積み上げてきたもの、床に落ちてるよ？ みんな、早いもの勝ち']));
      }
    }
  },

  /**
   * こぼれ拘束のセリフ（2026-11-29。spillBindSecond から 1 秒ごと）：talkEverySec 秒ごとに 1 人。
   *   拾ったばかりの子 → 拾ったセリフ／近づいている子 → 近づくセリフ／binderEvery 回に 1 回は、拘束している子（主人公の気持ちを代弁）
   */
  spillBindTalk(bound, binder) {
    const sp = bound.spill;
    const K = S(this).spillBind;
    if (sp.sec % (K.talkEverySec ?? 2) !== 0) return null;
    sp.talks = (sp.talks ?? 0) + 1;
    const alive = (u) => u && this.exp.units.includes(u) && u.hp > 0;
    const recent = (u, key) => alive(u) && u[key] != null && sp.sec - u[key] <= (K.talkEverySec ?? 2);
    const others = this.exp.units.filter((u) => u.kind === 'enemy' && !bound.binders.some((b) => b.unit === u));
    const picked = others.filter((u) => recent(u, 'spillPickedSec'));
    const coming = others.filter((u) => recent(u, 'spillCollectSec'));
    let who = null;
    let kind = null;
    if (sp.talks % (K.binderEvery ?? 3) === 0 || (!picked.length && !coming.length)) { who = binder; kind = 'binder'; }
    else if (picked.length) { who = picked[Math.floor(Math.random() * picked.length)]; kind = 'pick'; }
    else { who = coming[Math.floor(Math.random() * coming.length)]; kind = 'come'; }
    if (!alive(who)) return null;
    const line = pickNew(SPILL_TALK[kind], sp.lastLine);
    sp.lastLine = line;
    this.speak(who, line);
    return { who, kind, line };
  },

  /** こぼれ拘束のあいだ（拘束中の敵の番）：拘束に加わっていない子は、こぼれた雫を拾いに来る */
  //   2026-11-29：ゆっくり（stepEvery 回の番に 1 歩・glideSec 秒かけて歩く）。待つ番も、雫のほうを向いて、ほかのことはしない
  spillBindAct(e) {
    const bound = this.bound;
    if (!bound?.spill || e.kind !== 'enemy' || e.hp <= 0 || e.decoyOf != null || bound.binders.some((b) => b.unit === e)) return false;
    const K = S(this).spillBind;
    const binder = bound.binders.find((b) => b.unit.id === bound.spill.by)?.unit;
    const call = (binder ? this.girlHook('spillBindMod', binder)?.callRange ?? 0 : 0) + (bound.spill.boost?.callAdd ?? 0);   // とろけバニー：遠くの子まで呼ぶ・ウェブ・壁ぎわ
    const reach = K.seekRange + call + webPickReach(this.p, e.speciesId, this.B);   // 雫ごとに数え直さない（2026-12-24：雫が多いと、1 手で 1 秒止まっていた）
    const t = this.spills().filter((s) => chebyshev(s.x, s.y, e.tx, e.ty) <= reach)
      .sort((a, b) => (b.kind !== 'exp' && b.kind !== 'npc') - (a.kind !== 'exp' && a.kind !== 'npc') || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
    if (!t) return false;
    e.spillStepWait = (e.spillStepWait ?? 0) + 1;
    if (e.spillStepWait < (K.stepEvery ?? 1)) { e.setDir?.(t.x - e.tx, t.y - e.ty); return true; }
    e.spillStepWait = 0;
    const fx = e.tx;
    const fy = e.ty;
    if (!evStepTo(this, e, t)) return false;
    if (K.glideSec && (e.tx !== fx || e.ty !== fy)) e.glide = { fx, fy, at: nowSec(), dur: K.glideSec };   // ゆっくり歩く（見た目。dungeon/unit.js の renderTile）
    e.spillCollectSec = bound.spill.sec;
    if (!e.spillBindSeen) {
      e.spillBindSeen = true;
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 36, text: '拾いに来た♡', color: this.theme(e).main, size: 16, life: 1.2 });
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
    this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['もう止まらないね♡ ……次で、ぜーんぶ搾り出してあげる', '次の番で、まとめて出しちゃお。離れるなら、今だよ？', '叩いて止める？ それとも、ぜんぶ出してみる？'])); });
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
      this.speak(e, pick(['……逃げられちゃった。次は、逃がさないから', 'あれ、いない……離れるの、上手になったね', 'せっかく、ぜんぶ出させてあげようと思ったのに']));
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
    this.later(0.8, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['ぜーんぶ、出ちゃったね♡ ……みんな、拾っていいよ', 'からっぽの顔……床に散らばったの、ぜんぶあなたのだよ', '今まで集めてきたの、こんなにあったんだ。みんなで分けるね'])); });
    this.actedThisTurn = true;
    return null;
  },

  /** 構えた子を叩いた：止まる */
  spillFinaleBreak(e) {
    if (!e?.spillFinale) return;
    e.spillFinale = null;
    e.intent = null;
    const b = this.body(e);
    this.fx({ type: 'callout', se: ['shakeOff', 1], x: b.x, y: this.head(e).y - 34, text: '搾り出しを止めた！', color: '#9fe3ff', size: 22, life: 1.4 });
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
    if (!this.spillGulpQuiet && Math.random() < 0.5) this.speak(u, pick(['はい、あーん……んっ♡ 半分こ、じゃなくて、ぜんぶあげる', 'ん……口移し。この人の、まだあったかいよ', '見てて。あなたのを、この子にあげちゃう', '半分こ、のつもりだったのに。……ぜんぶ渡しちゃった', 'おすそわけ♡ ……もとは、あなたのだけどね', 'わたしはいいから、あなたが先に育って？', '拾ったの、わたしなのに。……もう、あげるってば', 'ほら、落とさないように。……大事なものなんだから', '取り返しにくるなら、いまだよ？ ……はい、遅い♡']));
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
  }
};
