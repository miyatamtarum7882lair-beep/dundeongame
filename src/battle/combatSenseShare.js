// File: src/battle/combatSenseShare.js
// 2026-11-30：NPC（吸われている冒険者）との感覚共有の基本システム（docs/sense-share-ideas.md の「決まったこと」）。Combat に mixin で取り込む。
//   つながる条件（どれか 1 つ）：
//     見入る（吸われている冒険者にカーソルを合わせ続けて watchSec 秒）・そばにいる（nearRange マス以内に nearTurns ターン）・
//     同じ弱さ（吸っている部位の「◯◯に弱い」が weakAt% 以上）・助けたことがある（同じ冒険者を、前に助けた。ゲームをまたぐ）・
//     誘いを受ける（吸っている子が床に置いた桃色の印に、自分から乗る）
//   ほどける条件：その冒険者が放される／助けられる／倒れる（2026-12-01：前は、離れる・背を向けるでもほどけた。見えなくなっても続く）
//   つながっているあいだ：
//     耳の共有：冒険者が吸われるたび、その音が主人公の耳元（冒険者のいる側の耳だけ）で鳴り、我慢が少し減る。続くと「耳が弱い」が少しずつ上がる
//     まき散らし：吸われている冒険者から、経験値（水色の雫）がこぼれる（つながっていなくても）。女の子が拾うと育ち、主人公が拾うと冒険者に戻る。
//                 つながっていると、冒険者がこぼすたびに、主人公からも 1 つぶんこぼれる
//     桃色の糸が、主人公と冒険者のあいだに見える（ui/dungeonView.js の drawSenseThread）
//   つながりは同時に 1 人まで（いちばん新しいつながりが優先）。状態は save.currentRun.senseLink / senseInvite
import { chebyshev } from '../dungeon/gridMath.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';
import { weakPct } from './weakness.js';
import { lxSyncThread } from './girls/stage4/others.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const SS = (c) => c.B.senseShare;
const REASON_TEXT = {
  watch: '見入りすぎて……',
  near: 'そばにいすぎて……',
  weak: '弱いところから……',
  rescued: '気にかけていたぶん……',
  invite: '自分から……'
};
// 吸っている子が、主人公の感じていることを代わりに言う（主人公は話さない）
const LINK_LINES = [
  'この子が感じてるの、あなたにも伝わってるでしょ？♡',
  'いま、ぞくってしたね？ ……全部、伝わってるよ♡',
  '見てるだけのつもりだった？ ……もう、つながっちゃった♡',
  'ふふ、この子といっしょに、とけちゃおっか♡',
  '助けたかったのに、同じところで感じちゃってるね',
  '離れれば、ほどけるよ？ ……離れられるなら、ね'
];
const EAR_LINES = [
  'ちゅっ……♡ ほら、この音、あなたの耳にも聞こえてるでしょ',
  '耳の奥まで、届いてる……？ この子の感じてるところ♡',
  '目をそらしても、耳は正直だね♡',
  'この子が吸われるたび、あなたも、びくってしてる♡',
  'ほら、ちゅぱって。……今の、どっちが感じたのかな',
  '耳、ふさいでもいいよ？ もう、中まで届いてるけど'
];
const INVITE_LINES = [
  'ねえ……この子の気持ち、感じてみる？ そこに立てば、伝わるよ♡',
  '知りたい？ この子が、いまどんな気持ちか……♡ そこ、空けておいたよ',
  'ほら、あそこ。乗ったら、この子とつながれるよ♡',
  'この子のとろけ方、気になってたでしょ？ そこに立ってみて',
  'あのマス、乗っちゃだめだよ？ ……ふふ、乗りたい顔'
];
const PICK_LINES = [
  'この人の、こぼれちゃった♡ ……いただき',
  'ふふ、水色の、ちょっと薄いね♡ ……あなたのほうが、濃いかな',
  'ごくっ……♡ 助けられなかったね',
  'この人の雫、ひろっちゃった。……次は、あなたの番',
  '見てるだけだったね？ ……ほら、こんなに甘いのに'
];

export const senseShareMethods = {
  /** つながっている冒険者（いなければ null）。条件が崩れていれば、ここでほどく */
  senseLinked() {
    const L = this.save.currentRun.senseLink;
    if (!L) return null;
    const a = this.exp.units.find((u) => u.kind === 'adventurer' && u.id === L.advId);
    if (!a) { this.senseUnlink('gone'); return null; }
    const st = a.adv;
    if (st?.absorb) return a;   // 吸収されているあいだは、ほどけない（2026-12-02。combatNpcAbsorb.js）
    if (!st || st.down > 0) { this.senseUnlink('down', a); return null; }
    if (!st.binders.length) { this.senseUnlink('freed', a); return null; }
    return a;
  },

  /** 感覚がつながる（同時に 1 人まで。新しいつながりが優先） */
  senseLink(a, why) {
    const S = SS(this);
    if (!S || !a?.adv || a.adv.down > 0 || !a.adv.binders.length || this.defeated || this.solo) return false;
    const run = this.save.currentRun;
    if (run.senseLink?.advId === a.id) return false;
    if (run.senseLink) this.senseUnlink('switch');
    run.senseLink = { advId: a.id, why, turn: this.exp.turnCount ?? 0, back: 0, earCarry: 0, mpCarry: 0, pulses: 0 };
    if (run.senseInvite?.advId === a.id) run.senseInvite = null;
    const e = a.adv.binders[0];
    const th = this.theme(e);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const ab = this.body(a);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 96, text: `${REASON_TEXT[why] ?? ''}感覚が、つながった♡`, color: th.main, size: 22, life: 2.0, wobble: 0.08 });
    this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 20 }, to: { x: hb.x, y: hb.y - 24 }, shapes: ['heart', 'heartLine', 'dot'], colors: [th.main, '#ffd6ec', '#ffffff'], count: 18, size: [3, 7], life: 0.7, glow: true });
    this.fx({ type: 'wash', color: th.main, alpha: 0.18, mode: 'edge', life: 1.0, inSec: 0.08 });
    this.emit('se', { id: 'senseLink', gain: 0.9 });
    this.emit('log', 'girlNote', { text: `感覚共有：${a.name}と、感覚がつながった（${{ watch: '見入った', near: 'そばにいた', weak: '同じところが弱い', rescued: '前に助けた', invite: '誘いを受けた' }[why] ?? ''}）。${a.name}が吸われるたび、耳元で聞こえて我慢が減り、${a.name}がこぼすと、主人公もこぼれる。${S.breakRange} マスより離れるか、背を向け続けるとほどける` });
    this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(LINK_LINES)); });
    this.guarantorSet?.(a);   // 保証人（2026-11-30。combatSpite.js）
    return true;
  },

  /** つながりがほどける。why：far（離れた）・back（背を向けた）・freed（放された）・down（倒れた）・gone（いない）・switch（ほかの子とつながった） */
  senseUnlink(why, a = null) {
    const run = this.save.currentRun;
    if (!run.senseLink) return;
    run.senseLink = null;
    if (a?.adv && (why === 'far' || why === 'back')) { a.adv.senseNear = 0; a.adv.senseCool = (this.exp.turnCount ?? 0) + (SS(this)?.coolTurns ?? 3); }   // 自分で離れた・目をそらした：しばらく、そばにいてもつながらない
    if (why === 'switch') return;
    const hero = this.exp.hero;
    if (!hero) return;
    const hb = this.body(hero);
    const text = { far: '離れて……感覚が、ほどけた', back: '目をそらして……感覚が、ほどけた', freed: '感覚が、ほどけた', down: '……感覚が、途切れた' }[why] ?? '感覚が、ほどけた';
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 96, text, color: '#d9c2ff', size: 18, life: 1.5 });
    this.emit('se', { id: 'senseBreak', gain: 0.7 });
    const cause = { far: '離れた', back: '目をそらし続けた', freed: '放された', down: '倒れた', gone: 'いなくなった' }[why];
    this.emit('log', 'girlNote', { text: `感覚共有：${a?.name ? `${a.name}との` : ''}感覚が、ほどけた${cause ? `（${cause}）` : ''}` });
  },

  /** 冒険者のつながり候補：吸われている・倒れていない・見えている・breakRange 以内 */
  senseCandidate(a) {
    const S = SS(this);
    const st = a?.adv;
    if (!S || !st || st.down > 0 || !st.binders.length) return false;
    const hero = this.exp.hero;
    return this.exp.map.isVisible(a.tx, a.ty) && chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= S.breakRange;
  },

  /** 同じ弱さ：吸っている部位の「◯◯に弱い」が weakAt% 以上 */
  senseWeakMatch(a) {
    const e = a.adv?.binders?.[0];
    const id = ATTR_WEAKNESS[e?.npcAttr];
    return Boolean(id) && weakPct(this.p, id) >= (SS(this)?.weakAt ?? Infinity);
  },

  /** 冒険者が捕まった瞬間（adventurerBind から。はじめの 1 人のとき）：助けたことがある・同じ弱さなら、すぐつながる */
  senseOnBind(a) {
    if (!this.senseCandidate(a)) return;
    if ((this.p.senseRescued ?? []).includes(a.adv.def.id)) this.senseLink(a, 'rescued');
    else if (this.senseWeakMatch(a)) this.senseLink(a, 'weak');
  },

  /** 冒険者を助けた（adventurerRescued から）：覚えておく（次に同じ冒険者が捕まると、すぐつながる。ゲームをまたぐ） */
  senseRemember(a) {
    const list = (this.p.senseRescued ??= []);
    if (a?.adv?.def?.id && !list.includes(a.adv.def.id)) list.push(a.adv.def.id);
  },

  /**
   * 見入る（毎フレーム。adventurerWatchTick から）：a は見入っている冒険者（いなければ null）。続けて watchSec 秒で、つながる
   */
  senseWatchTick(a, dt) {
    const w = (this.senseWatch ??= { a: null, sec: 0 });
    if (!a || a !== w.a) { w.a = a; w.sec = 0; }
    if (!a || !(dt > 0)) return;
    w.sec += dt;
    if (w.sec >= (SS(this)?.watchSec ?? Infinity) && this.save.currentRun.senseLink?.advId !== a.id) this.senseLink(a, 'watch');
  },

  /**
   * ターンごと（planIntents から）：そばにいる・同じ弱さでつながる。離れる・背を向け続けるとほどける。誘いの印の期限
   */
  senseTurn() {
    const S = SS(this);
    if (!S || this.defeated) return;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const turn = this.exp.turnCount ?? 0;
    if (run.senseInvite && (turn > run.senseInvite.until || !this.exp.units.some((u) => u.id === run.senseInvite.advId && u.adv?.binders.length))) run.senseInvite = null;
    // ほどける（2026-12-01：見えなくなっても・離れても・背を向けても、ほどけない。ほどけるのは、冒険者が放される・助けられる・倒れたときだけ（senseLinked））
    //   保証人は、じっくりいたぶられる。主人公が離れるほど、主人公のこぼれ・弱さが大きくなる（combatSpite.guarantorTurn）
    const linked = this.senseLinked();
    if (linked?.adv?.guarantor) this.guarantorTurn?.(linked);
    // つながる（そばにいる・同じ弱さ）
    for (const a of this.exp.units) {
      if (a.kind !== 'adventurer' || !a.adv) continue;
      const st = a.adv;
      if (!this.senseCandidate(a)) { st.senseNear = 0; continue; }
      const facing = (a.tx - hero.tx) * hero.dir.dx + (a.ty - hero.ty) * hero.dir.dy >= 0;   // 背を向けていると、そばにいても数えない
      const cool = (st.senseCool ?? -1) >= turn;
      st.senseNear = !cool && facing && chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= S.nearRange ? (st.senseNear ?? 0) + 1 : 0;
      if (run.senseLink?.advId === a.id || cool) continue;
      if (st.senseNear >= S.nearTurns) this.senseLink(a, 'near');
      else if (!run.senseLink && this.senseWeakMatch(a)) this.senseLink(a, 'weak');
    }
  },

  /** 主人公が歩いた（sigHeroStepped から）：誘いの印に乗ったら、つながる */
  senseHeroStep(x, y) {
    const inv = this.save.currentRun.senseInvite;
    if (!inv || inv.x !== x || inv.y !== y) return false;
    this.save.currentRun.senseInvite = null;
    const a = this.exp.units.find((u) => u.kind === 'adventurer' && u.id === inv.advId);
    if (!a || !a.adv?.binders.length) return false;
    this.runStats().senseInvited = (this.runStats().senseInvited ?? 0) + 1;
    return this.senseLink(a, 'invite');
  },

  /** 吸っている子が、誘いの印を置く（冒険者のそばの空いた床。乗れば、つながる） */
  senseInviteTry(a) {
    const S = SS(this)?.invite;
    const run = this.save.currentRun;
    const st = a.adv;
    if (!S || run.senseInvite || run.senseLink?.advId === a.id || st.senseInvited || this.bound || !this.senseCandidate(a) || Math.random() >= S.chance) return false;
    const hero = this.exp.hero;
    const spots = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = a.tx + dx;
      const y = a.ty + dy;
      if ((!dx && !dy) || !this.exp.walk(x, y) || this.exp.unitAt(x, y)) continue;
      spots.push({ x, y, d: chebyshev(x, y, hero.tx, hero.ty) });
    }
    if (!spots.length) return false;
    spots.sort((p, q) => p.d - q.d);
    const t = spots[0];
    st.senseInvited = true;
    run.senseInvite = { advId: a.id, x: t.x, y: t.y, until: (this.exp.turnCount ?? 0) + S.turns };
    const e = st.binders[0];
    const T = this.B.tile.size;
    this.fx({ type: 'ring', x: t.x * T + T / 2, y: t.y * T + T * 0.7, r: 30, squash: 0.5, color: this.theme(e).main, width: 3, alpha: 0.8, life: 0.6 });
    this.emit('se', { id: 'heartPop', tx: t.x, ty: t.y, gain: 0.5 });
    this.speak(e, pick(INVITE_LINES));
    this.emit('log', 'girlNote', { text: `感覚共有の誘い：${e.name}が、${a.name}のそばに桃色の印を置いた（乗ると、${a.name}と感覚がつながる。${S.turns} ターンで消える）` });
    return true;
  },

  /**
   * 冒険者の吸い上げの区切り（adventurerPulse から）：まき散らし・耳の共有・誘い
   */
  sensePulse(a, prog = 0) {
    const S = SS(this);
    if (!S || !a?.adv || this.defeated) return;
    const linked = this.senseLinked() === a;
    const seen = this.exp.map.isVisible(a.tx, a.ty);
    if (seen || linked) {   // 2026-12-01：つながっていれば、見えなくても（こぼれ・主人公のこぼれ）
      const P = S.npcSpill;
      const n = Math.random() < P.chance ? 1 + (prog >= P.lateAt ? 1 : 0) + (prog >= (P.floodAt ?? 2) ? 1 : 0) : 0;
      const made = n ? this.npcSpill(a, n) : 0;
      if (made && linked) this.senseHeroSpill(a);
      if (!linked) this.senseInviteTry(a);
    }
    if (linked) this.senseEar(a, prog);
  },

  /** 耳の共有：冒険者のいる側の耳だけで、吸われている音。我慢が少し減り、耳が弱くなっていく */
  senseEar(a, prog) {
    const S = SS(this).ear;
    const L = this.save.currentRun.senseLink;
    const e = a.adv.binders[0];
    const hero = this.exp.hero;
    const side = a.tx < hero.tx ? 'L' : a.tx > hero.tx ? 'R' : (L.pulses % 2 ? 'L' : 'R');
    L.pulses = (L.pulses ?? 0) + 1;
    this.emit('se', { id: 'npcSuck', ear: side, gain: S.gain * (0.8 + 0.4 * prog), params: { attr: e?.npcAttr, k: prog } });
    this.emit('se', { id: 'kissAir', ear: side, delay: 0.12, gain: S.gain * 0.7 });
    // 我慢が少し減る
    const hs = this.hs;
    L.mpCarry = (L.mpCarry ?? 0) + hs.maxMp * S.mpRate * (0.6 + 0.8 * prog);
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.floor(L.mpCarry)));
    const hb = this.body(hero);
    if (mp > 0) {
      L.mpCarry -= mp;
      hs.mp -= mp;
      this.fx({ type: 'damage', x: hb.x + (side === 'L' ? -40 : 40), y: this.head(hero).y - 4, text: `我慢 -${mp}`, style: 'mp' });
    }
    // 耳の側に、小さなハート
    this.fx({ type: 'burst', x: hb.x + (side === 'L' ? -18 : 18), y: this.head(hero).y + 8, shapes: ['heart', 'dot'], colors: [this.theme(e).main, '#ffffff'], count: 5, speed: [30, 70], size: [3, 5], life: 0.5, gravity: -40 });
    // 長く続くと、耳が弱くなる（1% たまるごとに）
    L.earCarry = (L.earCarry ?? 0) + S.weakPct;
    if (L.earCarry >= 1) {
      const n = Math.floor(L.earCarry);
      L.earCarry -= n;
      this.gainWeakness('ear', n);
    }
    if (L.pulses % S.lineEvery === 0 && e) this.speak(e, pick(EAR_LINES));
  },

  /** つながっている冒険者がこぼした：主人公からも 1 つぶんこぼれる */
  senseHeroSpill(a) {
    const S = SS(this);
    const L = this.save.currentRun.senseLink;
    const turn = this.exp.turnCount ?? 0;
    // 2026-12-09：冒険者がこぼすたび（リアルタイムで約 1.5 秒ごと）では多すぎた：ターンの間を空けて、ときどき
    if (L && turn - (L.heroSpillTurn ?? -Infinity) < (S.heroSpillEveryTurns ?? 5)) return;
    if (Math.random() >= (S.heroSpillChance ?? 0.35)) return;
    if (L) L.heroSpillTurn = turn;
    const n = S.heroSpill ?? 1;
    this.spillFrom(null, n, { label: '感覚共有……いっしょに、こぼれた', log: `感覚共有：${a.name}がこぼすのといっしょに、主人公からも経験値が ${n} つぶんこぼれた` });
  },

  /**
   * NPC のまき散らし：吸われている冒険者から、経験値（水色の雫）がこぼれる。冒険者のまわりの空いた床へ
   * @returns {number} こぼれた数
   */
  npcSpill(a, n) {
    const P = SS(this).npcSpill;
    const st = a.adv;
    const list = this.spills();
    const taken = new Set(list.map((s) => `${s.x},${s.y}`));
    const st0 = this.exp.map.stairs;
    const free = [];
    for (let r = 1; r <= 3 && free.length < n; r++) {
      const ring = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = a.tx + dx;
        const y = a.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || taken.has(`${x},${y}`) || (st0 && st0.x === x && st0.y === y) || !this.spillSeen(x, y)) continue;
        ring.push({ x, y });
      }
      ring.sort(() => Math.random() - 0.5);
      free.push(...ring);
    }
    const lv = Math.max(1, Math.round(st.level0 * P.levelRate));
    const ab = this.body(a);
    const e = st.binders[0];
    let made = 0;
    for (const t of free.slice(0, n)) {
      list.push({ x: t.x, y: t.y, kind: 'npc', advId: a.id, advName: a.name, lv, size: 2, count: 2, born: this.exp.turnCount ?? 0, seed: Math.random() * 10 });
      this.spillFlowFx(ab, t, 'npc', 0.05 * made, 2);
      this.emit('se', { id: 'spillSplat', tx: t.x, ty: t.y, delay: 0.35 + 0.05 * made, gain: 0.5, params: { size: 2 } });
      made += 1;
    }
    if (!made) return 0;
    st.npcSpilled = (st.npcSpilled ?? 0) + made;
    this.fx({ type: 'burst', x: ab.x, y: ab.y - 24, shapes: ['dot', 'bubble'], colors: ['#9fe3ff', '#ffffff', '#cdeeff'], count: 10 + 4 * made, speed: [70, 140], size: [3, 7], life: 0.6, gravity: 380, glow: true });
    this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 120, text: `${a.name}から、こぼれた……${made > 1 ? ` ×${made}` : ''}`, color: '#9fe3ff', size: 16, life: 1.2 });
    if (st.npcSpilled === made) this.emit('log', 'girlNote', { text: `${a.name}から、経験値（水色の雫）がこぼれた。女の子が拾うと育ち、主人公が拾うと${a.name}に戻る` });
    if (e && Math.random() < 0.3) this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['あーあ、こぼれちゃった♡ ……みんな、拾っていいよ', 'この人、もう我慢できてないね。……あなたも、でしょ？', 'ほら、こぼれた分は早いもの勝ちだよ', 'こぼれるところ、ちゃんと見てた？'])); });
    this.exp.refresh?.();
    return made;
  },

  /** 水色の雫を拾った（spillPick から）。主人公なら冒険者に戻る（少し持ち直す）。女の子なら、その子が育つ */
  npcSpillPick(u, s, { hero = false, mul = 1 } = {}) {
    const P = SS(this).npcSpill;
    const a = this.exp.units.find((x) => x.kind === 'adventurer' && x.id === s.advId);
    const T = this.B.tile.size;
    const at = this.spot(s.x, s.y);
    if (hero) {
      const st = a?.adv;
      if (st && !(st.down > 0)) {
        const drainSec = Math.max(1, st.drainSec ?? 50);
        st.elapsed = Math.max(0, (st.elapsed ?? 0) - drainSec * P.returnRate);
        const R = this.B.adventurer;
        st.vigor = Math.max(0, 1 - Math.pow(Math.min(1, st.elapsed / drainSec), R.escalatePow ?? 1));
        const ab = this.body(a);
        this.fx({ type: 'flow', from: at, to: { x: ab.x, y: ab.y - 20 }, shapes: ['dot', 'star'], colors: ['#9fe3ff', '#ffffff'], count: 12, size: [3, 6], life: 0.5, glow: true });
        this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 110, text: `${a.name}に戻った（少し持ち直した）`, color: '#9fe3ff', size: 16, life: 1.5 });
        this.emit('log', 'girlNote', { text: `水色の雫を拾って、${a.name}に返した（${a.name}が少し持ち直した）` });
      } else {
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 50, text: '……返す相手が、もういない', color: '#9fe3ff', size: 16, life: 1.5 });
      }
      this.emit('se', { id: 'spillRegain', params: { kind: 'node' } });
      return;
    }
    const R = this.B.adventurer;
    this.gainDrainExperience(u, s.lv * R.growPerLevel * P.growMul * mul, { fromHero: false, shared: true, npc: true, shown: 0 });
    u.npcLevelCarry = (u.npcLevelCarry ?? 0) + s.lv * (R.levelPerNpcLevel ?? 0) * mul;
    const up = Math.floor(u.npcLevelCarry);
    if (up > 0) { u.npcLevelCarry -= up; this.adventurerLevelUp(u, up); }
    const to = this.body(u);
    this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 40, text: `${s.advName ?? '冒険者'}の雫、ひろった♡`, color: this.theme(u).main, size: 16, life: 1.2 });
    if (Math.random() < 0.35) this.later(0.3, () => { if (this.exp.units.includes(u)) this.speak(u, pick(PICK_LINES)); });
  },

  /** 糸の描画用（ui/dungeonView.js）：つながっている冒険者と、強さ（0〜1：吸われ具合） */
  senseThread() {
    const L = this.save.currentRun.senseLink;
    if (!L) return lxSyncThread(this);   // 同期した人形（2026-12-01。girls/stage4/others.js）
    const a = this.exp.units.find((u) => u.kind === 'adventurer' && u.id === L.advId);
    if (!a?.adv) return null;
    return { a, k: a.adv.absorb ? 1 : 1 - (a.adv.vigor ?? 1), color: this.theme(a.adv.binders[0] ?? a.adv.absorb?.by ?? a).main };
  }
};
