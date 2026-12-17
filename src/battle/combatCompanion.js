// File: src/battle/combatCompanion.js
// 同行する仲間（2026-12-03。data/companions.js・数値は balance.companions）：僧侶ちゃん・魔法使いちゃん
//   ふたりは冒険者（combatAdventurer.js）と同じしくみで、女の子に捕まって吸われる（吸っている子を叩くと放す）。
//   ちがうところ：
//     ・攻撃はしない。主人公のそばについて歩き、一定ターンごとに、僧侶ちゃんは守りの加護・魔法使いちゃんは力の魔法
//     ・吸い尽くされると、さらわれる（吸っていた子ごと、夢の奥へ消える）
//     ・次の階で救出：さらった子に、どこかで吸われている（SOS）。放させれば、また仲間に。吸い尽くされる・階を降りると、もう戻らない
//     ・助けられないまま拠点へ戻ると、その子は、もういない（persistent.companions[id].lost）
//   2026-12-03：穢れ（persistent.companions[id].kegare 0〜100）。捕まる・さらわれる・主人公が果てるのを見るほど、たまる。
//     濃いほど：早く吸い尽くされる・狙われやすい・加護や魔法の間が空く・喘ぎが早く甘くなる・堕ちかけ（80〜）は、女の子に見とれて立ち止まる
//     僧侶ちゃんが、拠点で清められる（冒険から戻るたびに 1 回。主人公の弱さか、どちらかの穢れ）。拠点に戻るたびに、少しだけ薄れる
//   2026-12-03：女の子の AI：仲間を狙う（主人公が捕まっている・はぐれている・穢れが濃いほど）・引き離す（捕まえた仲間を、主人公から引きずっていく）・
//     通せんぼ（仲間が捕まっていると、手の空いた子が、主人公と仲間のあいだをふさぐ）
//   状態：save.currentRun.companions[id] = { status: 'ACTIVE' | 'ABDUCTED' | 'RESCUE' | 'LOST', buffT, by, level, ... }
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { climbOk } from '../dungeon/levels.js';
import { COMPANIONS, COMPANION_IDS, kegareStage, BULLY_LINES, WITCH_LINES, RESCUE_LINES, FALLEN_OF } from '../data/companions.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { CAST_LINES } from '../data/dialogue/companionEvents.js';
import { hasCharmAttr } from '../data/charmAttrs.js';
import { fallenWebHas } from '../data/fallenWebs.js';

// 仲間から奪う力（2026-12-03）：吸われた割合 50% で 1 つめ・92% で 2 つめ。ability は冒険者から奪う能力と同じしくみ（hasAbility）
const COMPANION_POWERS = {
  priest: [
    { name: '癒しの祈り', ability: 'blessing', desc: '数ターンごとに、まわりの女の子の傷を癒やす' },
    { name: '反転した加護', tough: 1.35, desc: '聖なる加護をひっくり返して、打たれ強くなる（HP ×1.35）' }
  ],
  mage: [
    { name: '奪った魔力・遠間', ability: 'longReach', desc: '離れたところから使う技が、さらに遠くまで届く' },
    { name: '奪った魔力', boost: 1.25, desc: '技がすべて強くなる（×1.25）' }
  ],
  monk: [
    { name: '奪った鍛錬', tough: 1.3, desc: '鍛えたからだを奪って、打たれ強くなる（HP ×1.3）' },
    { name: '奪った気合い', boost: 1.2, desc: '技がすべて強くなる（×1.2）' }
  ]
};
import { brainOf } from '../data/girlBrains.js';
import { COMPANION_MOANS } from '../data/dialogue/companionMoans.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { BUFFS } from './buffs.js';

const CB = (c) => c.B.companions ?? {};
const pick = (a) => a?.[Math.floor(Math.random() * a.length)];

export const companionMethods = {
  /** この冒険の仲間の状態 */
  companionState() {
    return this.save.currentRun.companions ?? null;
  },

  /** 階にいる、その仲間（冒険者のユニット） */
  companionUnit(id) {
    return this.exp?.units?.find((u) => u.kind === 'adventurer' && u.adv?.companion === id) ?? null;
  },

  companionLine(id, key) {
    return pick(COMPANIONS[id]?.lines?.[key]) ?? null;
  },

  /** 仲間がしゃべる（見えていれば吹き出し・いつもログ） */
  companionSay(a, key) {
    const id = a?.adv?.companion;
    const line = id && this.companionLine(id, key);
    if (!line) return;
    const s = this.companionState()?.[id];
    if (s) s.lastLine = line;   // 最後のことば（2026-12-04：戻らなかったら、拠点の空いた場所に残る）
    this.speak(a, line, { bubble: this.exp.map.isVisible(a.tx, a.ty) });
  },

  // ================= 冒険の始まり・階の始まり =================
  /** 冒険に入る（main.enterStage）：同行させる子を決める */
  companionsStartRun() {
    const p = this.p;
    const run = this.save.currentRun;
    run.companions = {};
    for (const id of COMPANION_IDS) {
      const s = p.companions?.[id];
      if (s?.join && !s.lost) run.companions[id] = { status: 'ACTIVE', buffT: 0, level: CB(this).startLevel ?? 3000 };   // レベル（2026-12-03）：果てるたびに下がり、1 でさらわれる
    }
    run.companionsRan = true;
    return Object.keys(run.companions);
  },

  /** 階の始まり（exploration.startFloor）：そばに出る・さらわれた子の救出・助けられなかった子 */
  companionFloorStart() {
    const cs = this.companionState();
    const ex = this.exp;
    if (ex.arena || ex.base) return;
    this.companionFallenFloor?.();   // 堕ちた仲間が、この階にいるか（2026-12-04）
    if (!cs) return;
    const hero = ex.hero;
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      if (!s) continue;
      if (s.status === 'RESCUE') {   // 救出できないまま、階を降りた
        s.status = 'LOST';
        this.companionLostNote(id, '助けられないまま、階を降りてしまった……');
        continue;
      }
      if (s.status === 'ABDUCTED') { this.companionRescueStart(id, s); continue; }
      if (s.status !== 'ACTIVE') continue;
      const spot = ex.freeNear(hero.tx, hero.ty);
      if (!spot) continue;
      const a = this.companionSpawn(id, spot.x, spot.y);
      if (a && Math.random() < 0.5) this.later(0.8, () => { if (ex.units.includes(a)) this.companionSay(a, 'floor'); });
    }
    this.companionLoverSetup?.();   // 女の子の弱いところを知っている子（2026-12-03。仲間を出したあとで）
  },

  /** 階を降りる（exploration.startFloor のはじめ。前の階のユニットが残っているうちに）：捕まったままの仲間は、吸っていた子にさらわれる */
  companionLeaveFloor() {
    const cs = this.companionState();
    if (!cs) return;
    for (const a of this.exp?.units ?? []) {
      const id = a.adv?.companion;
      const s = id && cs[id];
      const e = a.adv?.binders?.[0];
      if (!s || !e || s.status === 'LOST') continue;
      const C = COMPANIONS[id];
      if (s.status === 'RESCUE') continue;   // 救出の階を降りた：次の階の始まりで、戻らなくなる
      Object.assign(s, { status: 'ABDUCTED', by: e.speciesId, byLevel: e.level, byName: e.name, floor: this.save.currentRun.floor ?? 0, captorPowers: [...(e.companionPowers ?? [])] });
      this.companionKegareAdd(id, CB(this).kegare?.abduct ?? 20, '置いていかれて、さらわれた');
      this.emit('log', 'girlNote', { text: `${C.name}を置いて、階を降りてしまった……${e.name}に、さらわれた（次の階で救出）` });
    }
  },

  /** 仲間を、その階に出す（冒険者のしくみで） */
  companionSpawn(id, x, y) {
    const C = COMPANIONS[id];
    const B = CB(this);
    const def = { id, name: C.name, sex: 'girl', rank: 'companion', vigor: 1, companion: true };
    const a = this.exp.spawnAdventurer(def, x, y);
    if (!a) return null;
    a.spriteId = C.spriteId;
    a.color = C.color;
    a.adv.companion = id;
    a.adv.met = true;
    a.adv.level0 = this.companionLevel(id);
    a.adv.drainSec = this.companionDrainSec(id, B.drainSec ?? 35);
    a.setDir?.(0, 1);
    return a;
  },

  // ================= 番ごと（exploration.adventurersAct） =================
  companionTurn(a, skip = null) {
    const ex = this.exp;
    const hero = ex.hero;
    const st = a.adv;
    const id = st.companion;
    const s = this.companionState()?.[id];
    const B = CB(this);
    if (!s) return;
    const turn = ex.turnCount ?? 0;
    if (st.binders.length) { st.wasBound = true; return; }   // 捕まっている：もがくだけ（吸っている子を叩くと放す）。吸われるのはリアルタイム（companionHeldTick。2026-12-11）
    st.heldTurns = 0;   // 放された：数えなおし
    if (st.peakProg > 0) { this.companionKegareAdd(id, Math.round((CB(this).kegare?.perBind ?? 14) * st.peakProg * (st.loverTouched ? CB(this).lover?.kegareMul ?? 1.5 : 1)), st.loverTouched ? '女の子の弱いところを、知られてしまった' : '捕まって吸われた'); st.peakProg = 0; st.loverTouched = false; }   // 放された：吸われたぶん、穢れる
    if (st.rescue || s.status === 'RESCUE') { st.wasBound = false; this.companionRescued(a); }   // 救出の階：さらった子が放した
    else if (st.wasBound) { st.wasBound = false; this.companionSay(a, 'freed'); }
    if (st.stun > 0) { st.stun -= 1; return; }
    if (this.companionHypnoTurn?.(a)) return;   // 催眠の鐘（2026-12-07。combatPlot.js）：数ターン、女の子の側
    if (this.companionClingCheck?.(a)) return;
    if (this.companionWhisper?.(a)) return;   // 堕ちかけの囁き（2026-12-05）：捕まった勇者さまの気持ちを、代わりに囁く（助けない）   // 再会の罠（2026-12-05。combatCompanionEvents.js）：からだが勝手に、勇者さまを抱きとめる
    // 取り戻したあと（2026-12-03）：とろけていて、1 番おきにしか歩けない・加護も魔法もかけられない
    if ((s.weakUntil ?? -1) > turn) {
      if (turn % 2 === 0) { if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) ex.stepTowardUnit(a, hero); }
      else if (Math.random() < 0.2) this.companionSay(a, 'weak');
      return;
    }
    // 加護・魔法（一定ターンごと。主人公のそば）
    const P = B[id] ?? {};
    s.buffT = (s.buffT ?? 0) + 1;
    const kg = this.companionKegare(id) / 100;
    if (s.buffT >= (P.every ?? 8) + Math.round((CB(this).kegare?.everyAdd ?? 4) * kg) && chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= (P.range ?? 3) && !this.defeated) {
      s.buffT = 0;
      this.companionCast(a);
      return;
    }
    // 女の子が近づいてきた
    const near = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, a.tx, a.ty) <= 3 && ex.map.isVisible(u.tx, u.ty));
    if (near.length && turn - (s.warnTurn ?? -99) >= (B.warnEvery ?? 10)) { s.warnTurn = turn; this.companionSay(a, 'warn'); }
    if (a === skip) return;   // 主人公と入れ替わった
    // 純白のサキュバスに清められた仲間（2026-12-05。battle/girls/stage5/）：彼女を「聖女さま」と慕って、ときどき、そばへ寄っていく（主人公から、はぐれる）
    const saint = s.saintOf ? ex.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === s.saintOf && chebyshev(u.tx, u.ty, a.tx, a.ty) <= 8) : null;
    if (saint && Math.random() < (B.saintPull ?? 0.3)) {
      if (chebyshev(saint.tx, saint.ty, a.tx, a.ty) > 1) ex.stepTowardUnit(a, saint);
      this.emit('anim', { unit: a, tag: 'trance' });
      if (turn - (s.saintTurn ?? -99) >= 8) {
        s.saintTurn = turn;
        const b = this.body(a);
        this.fx({ type: 'callout', x: b.x, y: this.head(a).y - 30, text: '聖女さま……♡', color: '#f0f0ff', size: 15, life: 1.6, rise: 6 });
        this.emit('log', 'girlNote', { text: `${a.name}が、勇者さまのそばを離れて、${saint.name}のほうへ寄っていく……` });
      }
      return;
    }
    // 堕ちかけ（穢れ 80〜）：近くの女の子に見とれて、立ち止まる（主人公から、はぐれる）
    if (kg >= (CB(this).kegare?.dazeAt ?? 0.8) && near.length && Math.random() < (CB(this).kegare?.dazeChance ?? 0.3)) {
      this.emit('anim', { unit: a, tag: 'trance' });
      if (turn - (s.dazeTurn ?? -99) >= 6) { s.dazeTurn = turn; this.companionSay(a, 'dazed'); }
      return;
    }
    // ついて歩く（となりにいれば、その場。女の子がとなりなら、主人公の反対側へ）
    const d = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    if (d > 1) { ex.stepTowardUnit(a, hero); return; }
    const adj = near.filter((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) === 1);
    if (adj.length && Math.random() < (B.dodgeStep ?? 0.5)) {
      const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
      const far = (x, y) => Math.min(...adj.map((u) => chebyshev(u.tx, u.ty, x, y)));
      const c = D8.map(([dx, dy]) => ({ x: a.tx + dx, y: a.ty + dy })).filter((p) => ex.walk(p.x, p.y) && !ex.unitAt(p.x, p.y) && chebyshev(p.x, p.y, hero.tx, hero.ty) === 1 && far(p.x, p.y) > far(a.tx, a.ty)
        && climbOk(ex.map, a.tx, a.ty, p.x, p.y))[0];   // 2026-12-12：段差をよじ登らない
      if (c) { a.moveTo(c.x, c.y); ex.emit('unitStep', a); return; }
    }
    this.companionIdleTurn(a);   // となりで止まっている：しぐさ・スキンシップ（2026-12-04）
  },

  /** 加護・魔法：主人公にバフ（攻撃には加わらない） */
  companionCast(a) {
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const P = CB(this)[id] ?? {};
    const hero = this.exp.hero;
    if (id === 'mage' && this.mageHijack?.(a)) return;   // 近くの魔女に横取りされた（2026-12-03）
    const tier = this.companionCastTier?.(id) ?? 'pure';   // 穢れで、技が甘く・堕ちかけに（2026-12-05）
    const buffId = this.companionCastBuffId?.(id, tier) ?? C.buff;
    this.buffs.items = this.buffs.items.filter((b) => b.id === buffId || !b.id.startsWith(C.buff));   // 段が変わったら、前の段の技は消える
    this.buffs.add(buffId, P.buffTurns ?? 6);
    const d = this.nextDelay?.() ?? 0;
    const hb = this.body(hero);
    const ab = this.body(a);
    this.emit('anim', { unit: a, tag: 'cast', delay: d });
    this.fx({ type: 'flow', delay: d + 0.1, from: { x: ab.x, y: ab.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['star', 'heart'], colors: [C.ring, '#ffffff', C.color], count: 14, size: [4, 8], life: 0.5, arc: 30, glow: true });
    this.fx({ type: 'ring', delay: d + 0.45, x: hb.x, y: hb.y - 10, r: 56, squash: 0.55, color: C.ring, width: 4, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'damage', delay: d + 0.55, x: hb.x, y: this.head(hero).y - 26, text: BUFFS[buffId]?.label ?? C.role, style: tier === 'pure' ? 'heal' : 'heart' });
    this.emit('se', { id: 'priestCast', tx: a.tx, ty: a.ty, delay: d + 0.2, ally: true });
    this.emit('se', { id: 'buffGain', delay: d + 0.6 });
    const touch = this.companionCastTouch?.(a, tier, d);
    const tl = tier === 'pure' ? null : pick(CAST_LINES[id]?.[tier]);
    if (tl) this.speak(a, tl, { bubble: this.exp.map.isVisible(a.tx, a.ty) });
    else this.companionSay(a, 'buff');
    this.emit('log', 'girlNote', { text: tier === 'pure' ? `${C.name}：${C.role}（${P.buffTurns ?? 6} ターン）`
      : `${C.name}：${BUFFS[buffId]?.label}（${BUFFS[buffId]?.desc}・${P.buffTurns ?? 6} ターン）${touch?.got ? `・我慢 ${touch.got > 0 ? '+' : ''}${touch.got}` : ''}${touch?.seen ? `・見ていた女の子 ${touch.seen} 人が寄ってくる` : ''}` });
    this.emit('persist');
  },

  /** リアルタイム（adventurerUpdate のおわり）：主人公が捕まった・限界・果てた を見て、声をあげる */
  companionTick(dt = 0) {
    this.companionFallenTick?.(dt);   // 堕ちた仲間（2026-12-04）：見つけた・昔を思い出しながら責める
    const cs = this.companionState();
    if (!cs) return;
    this.companionGuiltTick?.(dt);   // 見せつけ・遠くから呼ぶ・ふたりの声（2026-12-03）
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      const a = s?.status === 'ACTIVE' ? this.companionUnit(id) : null;
      if (!a || a.adv.binders.length || !this.exp.map.isVisible(a.tx, a.ty)) continue;
      if (this.bound && this.companionSeenBound?.[id] !== this.bound) { (this.companionSeenBound ??= {})[id] = this.bound;   // 2026-12-03：セーブに入れない（拘束はユニットを指していて、保存できない）
        this.companionMemo(id, 'boundSeen');
        this.emit('anim', { unit: a, tag: 'panic' }); if (Math.random() < 0.8) this.later(0.6 + Math.random() * 0.6, () => this.companionSay(a, 'heroBound')); }   // あわてる（動揺の絵）
      const lim = Boolean(this.limitOn?.());
      if (lim && !s.seenLimit) { s.seenLimit = true; this.later(0.4, () => this.companionSay(a, 'heroLimit')); }
      if (!lim) s.seenLimit = false;
      const cl = Boolean(this.climax?.isClimax?.());
      if (cl && !s.seenClimax) { s.seenClimax = true; this.companionMemo(id, 'climaxSeen'); if (id === 'priest') this.companionWardDefiled(); this.later(1.0 + Math.random(), () => this.companionSay(a, 'heroClimax')); this.companionKegareAdd(id, CB(this).kegare?.watchClimax ?? 3, '果てるところを、見てしまった'); }
      if (!cl) s.seenClimax = false;
    }
  },

  // ================= さらわれる・救出 =================
  /** 吸い尽くされた（adventurerEmptied から）：吸っていた子に、さらわれる。救出の最中なら、もう戻らない */
  companionAbducted(a, e) {
    const ex = this.exp;
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const cs = this.companionState() ?? {};
    const s = cs[id] ?? (cs[id] = {});
    const final = s.status === 'RESCUE';
    const th = this.theme(e);
    const ab = this.body(a);
    const hero = ex.hero;
    const hb = this.body(hero);
    for (const b of a.adv.binders) {
      if (b.npcHold === a) b.npcHold = null;
      if (ex.units.includes(b) && b !== e) this.emit('anim', { unit: b, tag: 'stop' });
    }
    a.adv.binders = [];
    this.companionSay(a, 'abducted');
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: final ? `${C.name}が……夢の奥へ、連れ去られた` : `${C.name}が、さらわれた――！`, color: '#ff2d6a', size: 28, life: 2.6, wobble: 0.06 });
    if (!final) this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 116, text: `${e.name}に連れていかれた……次の階で、取り戻せるかもしれない`, color: '#ffd6ec', size: 16, life: 2.8 });
    this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 30 }, to: { x: this.body(e).x, y: this.body(e).y - 30 }, shapes: ['heart', 'star'], colors: [C.ring, th.main, '#ffffff'], count: 20, size: [4, 8], life: 0.6, arc: 40, glow: true });
    this.fx({ type: 'poof', delay: 0.8, x: ab.x, y: ab.y });
    this.fx({ type: 'wash', color: '#ff2d6a', alpha: 0.2, mode: 'edge', life: 1.6, inSec: 0.1 });
    this.emit('se', { id: 'warning', gain: 1 });
    this.emit('se', { id: 'deepDrainKiss', delay: 0.3, tx: e.tx, ty: e.ty, gain: 0.8 });
    this.companionPerilSe(a, 'taken', 1, { delay: 0.1, by: e });   // 仲間の危機（2026-12-07）：連れ去られる声
    if (ex.units.includes(e)) this.later(0.5, () => this.speak(e, pick(final
      ? ['この子は、もうわたしのもの♡ ……さよなら、勇者さま', 'ごちそうさま♡ ……この子、夢の奥で、ずっと可愛がってあげる', '追いかけてきても、もう、どこにもいないよ♡', 'この子の最後の声、聞こえた？ ……あなたの名前だったよ♡']
      : ['この子、もらっていくね♡ ……返してほしかったら、追いかけてきて？', 'ふふ、いい子……おうちに連れて帰っちゃお♡', '取り返しに来てね？ ……来られたら、だけど♡', '次の階で待ってるね♡ ……それまで、この子がもつかな？', '勇者さまの仲間、ちょっと借りてくね♡ ……返すころには、別の子かも'])));
    // 心が揺れる：我慢が削られる
    const shock = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (CB(this).shockMp ?? 0.1)));
    if (shock > 0) {
      this.hs.mp -= shock;
      this.fx({ type: 'damage', delay: 0.6, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${shock}`, style: 'mp' });
    }
    this.companionKegareAdd(id, CB(this).kegare?.abduct ?? 20, 'さらわれた');
    a.adv.peakProg = 0;
    if (final) {
      s.status = 'LOST';
      s.byName = e.name;   // 敗北の回想に出す（2026-12-04）
      this.emit('log', 'girlNote', { text: `${C.name}は、${e.name}に夢の奥へ連れ去られた……もう、戻らない（拠点に戻っても、いない）` });
    } else {
      Object.assign(s, { status: 'ABDUCTED', by: e.speciesId, byLevel: e.level, byName: e.name, floor: this.save.currentRun.floor ?? 0, captorPowers: [...(e.companionPowers ?? [])] });
      this.emit('log', 'girlNote', { text: `${C.name}が、${e.name}にさらわれた（次の階で救出：さらった子を叩けば、取り戻せる。助けられないまま拠点へ戻ると、${C.name}は、もういない）` });
    }
    // 連れ去る：さらった子も、いっしょに消える（次の階で待っている）
    this.later(0.9, () => {
      if (ex.units.includes(a)) ex.removeUnit(a);
      if (ex.units.includes(e) && e.npcHold === a) e.npcHold = null;
      const busy = this.bound?.binders?.some((b) => b.unit === e) || this.solo?.units?.includes(e) || e.boss;   // 主人公とのシーンの最中・ボスは、その場に残る
      if (ex.units.includes(e) && !busy) { this.fx({ type: 'poof', x: this.body(e).x, y: this.body(e).y }); ex.removeUnit(e); }
      ex.refresh?.();
    });
    // もうひとりの仲間
    const other = COMPANION_IDS.map((x) => (x !== id && cs[x]?.status === 'ACTIVE' ? this.companionUnit(x) : null)).find(Boolean);
    if (other) this.later(1.4, () => this.companionSay(other, 'partnerLost'));
    this.emit('persist');
    return true;
  },

  /** 救出の始まり（さらわれた次の階）：さらった子が、どこかで吸っている（SOS） */
  companionRescueStart(id, s) {
    const ex = this.exp;
    const map = ex.map;
    const hero = ex.hero;
    const C = COMPANIONS[id];
    const B = CB(this);
    const dist = bfsDistances(map.w, map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
    const cands = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      const d = dist[y * map.w + x];
      if (d < (B.rescueMinDist ?? 10) || d > (B.rescueMaxDist ?? 24) || ex.unitAt(x, y) || !ex.walk(x, y)) continue;
      const side = ex.freeNear(x, y);
      if (side && chebyshev(side.x, side.y, x, y) === 1) cands.push({ x, y, side });
    }
    const spot = pick(cands);
    const e = spot ? ex.spawnEnemy(s.by, spot.x, spot.y, s.byLevel ?? s.level) : null;
    const a = e ? this.companionSpawn(id, spot.side.x, spot.side.y) : null;
    if (!e || !a) {   // 置き場所が無かった：救出の機会も無く、戻らない
      if (e) ex.removeUnit(e);
      s.status = 'LOST';
      this.companionLostNote(id, '夢の奥へ連れ去られて、見つからなかった……');
      return false;
    }
    s.status = 'RESCUE';
    for (const key of s.captorPowers ?? []) { const [cid, i] = key.split(':'); this.companionGrantPower(e, cid, Number(i), { quiet: true }); }   // 奪った力は、そのまま（2026-12-03）
    if (s.captorPowers?.length) this.emit('log', 'girlNote', { text: `${s.byName ?? 'さらった子'}は、${COMPANIONS[id].name}から奪った力を持ったまま（${s.captorPowers.map((k) => COMPANION_POWERS[k.split(':')[0]]?.[Number(k.split(':')[1])]?.name).filter(Boolean).join('・')}）` });
    a.adv.drainSec = this.companionDrainSec(id, B.rescueDrainSec ?? 80);
    this.adventurerBind(e, a, { force: true });
    a.adv.drainSec = this.companionDrainSec(id, B.rescueDrainSec ?? 80);
    a.adv.rescue = true;
    const guards = this.companionRescueStage(id, a, e);   // 儀式と見張り（2026-12-03）
    const rit = e.rescueRitual;
    const hb = this.body(hero);
    this.later(0.6, () => {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 150, text: `${C.name}の声がする……どこかで、儀式にかけられている！`, color: '#ff2d6a', size: 24, life: 3.0, wobble: 0.05 });
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 116, text: `${rit.total} ターンごとに果てさせられる（いま Lv${this.companionLevel(id)}。Lv1 で果てると、もう戻らない）・見張り ${guards.length} 人・${s.byName ?? 'さらった子'}を叩けば取り戻せる`, color: '#ffd6ec', size: 16, life: 4.0 });
      this.emit('se', { id: 'mimicCall', tx: a.tx, ty: a.ty, gain: 0.9 });
      this.emit('log', 'girlNote', { text: `救出：${C.name}は、この階のどこかで${s.byName ?? 'さらった子'}に儀式にかけられている（SOS の印の方角。声が聞こえる方へ）。${rit.total} ターンごとに果てさせられ、Lv1 で果てると、もう戻らない。まわりに見張りが ${guards.length} 人。階を降りても、もう戻らない` });
      const line = this.companionLine(id, 'rescueCall');
      if (line) this.emit('log', 'girlNote', { text: `遠くから、${C.name}の声……「${line}」` });
    });
    return true;
  },

  /** 救出した */
  companionRescued(a) {
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const s = this.companionState()?.[id];
    this.companionMemo(id, 'rescued');
    if (s) { s.status = 'ACTIVE'; s.buffT = 0; s.level = Math.max(s.level ?? 1, CB(this).rescueLevel ?? 1000); a.adv.level0 = s.level; }   // 取り戻したら、少し持ち直す（2026-12-03）
    a.adv.rescue = false;
    a.adv.vigor = Math.max(a.adv.vigor, 0.3);
    for (const u of this.exp.units) if (u.rescueRitual?.id === id) u.rescueRitual = null;   // 儀式は、途切れる（2026-12-03）
    for (const u of this.exp.units) if (u.rescueGuard) { u.rescueGuard = null; u.lured = true; }
    {
      const RR = CB(this).rescue ?? {};
      if (s) s.weakUntil = (this.exp.turnCount ?? 0) + (RR.weakTurns ?? 6);   // とろけている：ゆっくりしか歩けず、加護・魔法をかけられない
      const heal = Math.min(this.hs.maxMp - this.hs.mp, Math.round(this.hs.maxMp * (RR.heroMp ?? 0.1)));
      if (heal > 0) { this.hs.mp += heal; const hb = this.body(this.exp.hero); this.fx({ type: 'damage', delay: 0.6, x: hb.x, y: this.head(this.exp.hero).y - 30, text: `我慢 +${heal}`, style: 'heal' }); }
      const pk = this.p.companions?.[id];
      if (pk) pk.kegare = Math.max(0, (pk.kegare ?? 0) - (RR.kegareRelief ?? 5));   // 勇者さまが来てくれた
    }
    a.adv.elapsed = 0;
    a.adv.phase = 0;   // 拘束の段（力を奪う・節目）も、はじめから（2026-12-03）
    a.adv.stage = 0;
    a.adv.peakProg = 0;
    a.adv.dragged = 0;
    a.adv.dragDest = undefined;
    a.adv.offered = false;
    a.adv.drainSec = this.companionDrainSec(id, CB(this).drainSec ?? 35);
    const ab = this.body(a);
    this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 80, text: `${C.name}を、取り戻した！`, color: C.ring, size: 26, life: 2.4, wobble: 0.05 });
    this.fx({ type: 'burst', x: ab.x, y: ab.y - 20, shapes: ['star', 'heart'], colors: [C.ring, '#ffffff', C.color], count: 26, speed: [80, 200], size: [4, 9], life: 1.0, gravity: -60, glow: true });
    this.emit('se', { id: 'holyChime', gain: 0.9 });
    this.companionSay(a, 'rescued');
    this.companionClingArm?.(id);   // 穢れが濃いと、からだに教えこみが残っている（2026-12-05）
    this.emit('log', 'girlNote', { text: `${C.name}を、取り戻した（また、いっしょに来てくれる）` });
    this.emit('persist');
  },

  /**
   * 冒険の終わり（負けた・あきらめた・撤退・クリア。exploration.settleRunParty から）：
   *   まだ女の子に捕まっている仲間・連れ去られる途中（Lv1 で果てた直後）の仲間は、そのまま、さらわれる（2026-12-11）
   *   戻り値：さらわれた仲間の ID
   */
  companionsTakenAtEnd() {
    const cs = this.companionState();
    if (!cs) return [];
    const out = [];
    for (const a of this.exp?.units ?? []) {
      const id = a.adv?.companion;
      const s = id && cs[id];
      if (!s || s.status !== 'ACTIVE') continue;
      const e = a.adv.binders?.find((u) => u?.kind === 'enemy') ?? null;
      if (!e && !a.adv.abducting) continue;
      Object.assign(s, { status: 'ABDUCTED', by: e?.speciesId ?? s.by ?? null, byLevel: e?.level ?? null, byName: e?.name ?? s.byName ?? null, floor: this.save.currentRun.floor ?? 0 });
      this.emit('log', 'girlNote', { text: `${COMPANIONS[id].name}は、${e ? `${e.name}に` : ''}捕まったまま……連れ去られた（拠点に戻っても、もういない）` });
      out.push(id);
    }
    return out;
  },

  /** 戻らなかった（知らせ） */
  companionLostNote(id, why) {
    const C = COMPANIONS[id];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.later(0.6, () => {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 140, text: `${C.name}は……もう、戻らない`, color: '#c9a6ff', size: 24, life: 3.0 });
      this.emit('se', { id: 'fallSting', gain: 0.7 });
    });
    this.emit('log', 'girlNote', { text: `${C.name}：${why}（拠点に戻っても、もういない）` });
  },

  // ================= 拠点へ戻った（main.showBaseCamp） =================
  /** 冒険の結果をまとめる：戻らなかった子は、いなくなる。僧侶ちゃんのお祈りの力が戻る。{ lost: [id], went: [id] } */
  companionsSettle() {
    const run = this.save.currentRun;
    const p = this.p;
    p.companions ??= {};
    const out = { lost: [], went: [] };
    if (!run.companionsRan) return out;
    for (const id of COMPANION_IDS) {
      const s = run.companions?.[id];
      p.companions[id] ??= { join: false, lost: false };
      if (!s) continue;
      out.went.push(id);
      if (s.status !== 'ACTIVE') {
        Object.assign(p.companions[id], { lost: true, join: false, fallen: true, lastWords: s.lastLine ?? pick(COMPANIONS[id].lines.abducted) ?? null, lostBy: s.byName ?? null, memo: null });   // 戻らなかった：夢の奥で堕ちて、あとの冒険に出てくる（2026-12-04）
        out.lost.push(id);
      } else p.companions[id].memo = { ...(s.memo ?? {}) };   // 帰ってからの会話（2026-12-04）：この冒険で見たこと・されたこと（話しかけると、消える）
    }
    if (p.companions.priest) { p.companions.priest.purifyReady = true; p.companions.priest.confessReady = true; }   // 冒険から戻ると、お祈りの力が戻る・また告解できる（2026-12-05）
    // 仲間どうしの会話（2026-12-05。ui/companionView.openCompanionChat）：2 人以上いると、穢れの濃い子が、もう一人に話している
    {
      const here = COMPANION_IDS.filter((id) => p.companions[id] && !p.companions[id].lost);
      p.companionChat = null;
      if (here.length >= 2 && Math.random() < (CB(this).events?.chat?.chance ?? 0.6)) {
        const sorted = [...here].sort((a, b) => (p.companions[b].kegare ?? 0) - (p.companions[a].kegare ?? 0));
        p.companionChat = { speaker: sorted[0], listener: sorted[1 + Math.floor(Math.random() * (sorted.length - 1))] };
        out.chat = p.companionChat;
      }
    }
    for (const id of COMPANION_IDS) if (p.companions[id] && !p.companions[id].lost) p.companions[id].kegare = Math.max(0, (p.companions[id].kegare ?? 0) - (CB(this).kegare?.restFade ?? 4));   // 拠点で休むと、少しだけ薄れる
    run.companions = null;
    run.companionsRan = false;
    return out;
  },

  // ================= 穢れ（2026-12-03） =================
  companionKegare(id) {
    return Math.max(0, Math.min(100, this.p.companions?.[id]?.kegare ?? 0));
  },

  /** 穢れが増える（段が上がったら知らせる） */
  companionKegareAdd(id, n, why = '') {
    if (!(n > 0)) return 0;
    const p = this.p;
    p.companions ??= {};
    const st = (p.companions[id] ??= { join: false, lost: false });
    const before = st.kegare ?? 0;
    st.kegare = Math.min(100, before + n);
    const s0 = kegareStage(before);
    const s1 = kegareStage(st.kegare);
    const C = COMPANIONS[id];
    if (s1 !== s0) {
      const a = this.companionUnit(id);
      if (a && this.exp.map.isVisible(a.tx, a.ty)) {
        const ab = this.body(a);
        this.fx({ type: 'callout', delay: 0.4, x: ab.x, y: this.head(a).y - 60, text: `穢れ：${s1.label}`, color: s1.color, size: 18, life: 2.0, rise: 8 });
        this.emit('se', { id: 'debuffDeepen', delay: 0.4, tx: a.tx, ty: a.ty, gain: 0.6, ally: true });   // 2026-12-11：SE（前は無音）
        this.fx({ type: 'burst', delay: 0.4, x: ab.x, y: ab.y - 30, shapes: ['heart', 'drop'], colors: [s1.color, '#ffffff'], count: 12, speed: [40, 110], size: [3, 7], life: 0.8, gravity: -40 });
      }
      this.emit('log', 'girlNote', { text: `${C.name}の穢れが「${s1.label}」になった（${why}）` });
    }
    this.emit('persist');
    return st.kegare - before;
  },

  /** 吸い尽くされるまでの秒（穢れが濃いほど、早い） */
  /** ターンに直した 1 秒（2026-12-11：仲間のドレインはリアルタイム。heldSecPerTurn 秒で 1 ターンぶん進む） */
  companionSecPerTurn() {
    return Math.max(0.2, CB(this).heldSecPerTurn ?? 1.2);
  },

  /**
   * 捕まって吸われているあいだ（adventurerUpdate から。リアルタイム。2026-12-11：前はターンごと）：
   *   climaxTurns ターンぶん（× heldSecPerTurn 秒）で果てさせられる。そのあいだも、レベルが少しずつ吸われる。魔女・✿の子・穢れで速まる（救出の儀式は別）
   */
  companionHeldTick(a, dt) {
    const st = a.adv;
    if (st.rescue || st.down > 0 || st.abducting) return;
    const e = st.binders[0];
    if (!e) return;
    const k = this.companionKegare(st.companion) / 100;
    const speed = (this.companionDrainMul?.(a) ?? 1) / Math.max(0.3, 1 - (CB(this).kegare?.drainCut ?? 0.45) * k);
    const step = (speed * dt) / this.companionSecPerTurn();   // この dt で進むターン
    st.heldTurns = (st.heldTurns ?? 0) + step;
    st.heldSpeed = speed;   // あと何ターンか（ui/npcTurnBanner.js）
    // 2026-12-06：捕まっているあいだ、毎ターン少しずつレベルが吸われる（前は果てるまで減らず、減っていないように見えた）。捧げの儀式の最中は ×riteMul
    const K = CB(this).climax ?? {};
    const id = st.companion;
    const s = this.companionState()?.[id];
    if (s && (K.turnLevel ?? 0) > 0) {
      // 端数はためておいて、まとめて減らす（数字は showSec 秒ごとに、まとめて出す）
      st.lvAcc = (st.lvAcc ?? 0) + K.turnLevel * step * (st.rite?.phase === 'rite' ? K.riteMul ?? 2 : 1);
      const before = this.companionLevel(id);
      const drop = Math.min(before - 2, Math.floor(st.lvAcc));
      if (drop > 0) {
        st.lvAcc -= drop;
        s.level = before - drop;
        st.level0 = s.level;
        st.lvShown = (st.lvShown ?? 0) + drop;
      }
      st.lvShowT = (st.lvShowT ?? 0) - dt;
      if (st.lvShowT <= 0 && st.lvShown > 0) {
        st.lvShowT = K.showSec ?? 1.0;
        if (this.exp.map.isVisible(a.tx, a.ty)) {
          this.fx({ type: 'damage', x: this.body(a).x + (Math.random() - 0.5) * 30, y: this.head(a).y - 40, text: `Lv -${st.lvShown}`, style: 'mp' });
          this.emit('se', { id: 'drainGulp', tx: a.tx, ty: a.ty, gain: 0.35, ally: true });   // 2026-12-11：仲間のレベルが吸われる、こくっ（数字といっしょに）
        }
        st.lvShown = 0;
      }
    }
    if (st.heldTurns >= this.companionClimaxTurns()) {
      st.heldTurns = 0;
      this.companionClimax(a, e);
    }
  },

  /**
   * 仲間の危機の音（2026-12-07。core/girlMotifSynth.companionPeril）：kind 'caught' | 'pulse' | 'brink' | 'fall' | 'taken'。
   *   遠くにいても maxDist マスより遠くには聞こえない（向きはそのまま）。吸っている子の「ちゅるっ」も重ねる
   */
  companionPerilSe(a, kind, k, { delay = 0, by = null } = {}) {
    const PR = this.B.audio?.companionPeril ?? {};
    const voice = a?.adv?.companion;
    this.emit('se', { id: 'companionPeril', delay, tx: a.tx, ty: a.ty, gain: PR.gain ?? 1, params: { k, voice, kind }, maxDist: PR.maxDist ?? 3 });
    const e = by ?? a.adv?.binders?.[0];
    if (e && (kind === 'pulse' || kind === 'brink')) this.emit('se', { id: 'companionSlurp', delay: delay + 0.25, tx: e.tx, ty: e.ty, gain: 0.8 + 0.4 * k, params: { k }, maxDist: (PR.maxDist ?? 3) + 1 });
  },

  /** 吸われ続けているあいだ（companionBoundTick から。リアルタイム）：深くなるほど、短い間隔で警報。果てる寸前に一度、強く */
  companionPerilTick(a, p, dt) {
    const PR = this.B.audio?.companionPeril ?? {};
    const st = a.adv;
    if (p < (PR.from ?? 0.45) || st.rescue) { st.perilT = 0; return; }
    if (p >= (PR.brinkAt ?? 0.8) && !st.perilBrink) {
      st.perilBrink = true;
      st.perilT = PR.everySec ?? 3.4;
      this.companionPerilSe(a, 'brink', p);
      return;
    }
    st.perilT = (st.perilT ?? 0) - dt;
    if (st.perilT > 0) return;
    const from = PR.from ?? 0.45;
    const u = Math.min(1, (p - from) / Math.max(0.01, 1 - from));
    st.perilT = (PR.everySec ?? 3.4) - ((PR.everySec ?? 3.4) - (PR.minSec ?? 1.6)) * u;
    this.companionPerilSe(a, 'pulse', p);
  },

  /** 果てさせられるまでのターン数 */
  companionClimaxTurns() {
    return Math.max(1, CB(this).climaxTurns ?? 50);
  },

  companionDrainSec(id, sec) {
    const k = this.companionKegare(id) / 100;
    return Math.max(8, sec * (1 - (CB(this).kegare?.drainCut ?? 0.45) * k));
  },

  /** 捕まって吸われているあいだ（adventurerUpdate から。リアルタイム）：喘ぎ（息と声・浮かぶ言葉）。穢れが濃いほど、早く甘く */
  companionBoundTick(a, prog, dt) {
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const st = a.adv;
    st.peakProg = Math.max(st.peakProg ?? 0, prog);
    const kg = this.companionKegare(id) / 100;
    const p = Math.min(1, prog + 0.3 * kg);   // 穢れが濃いほど、先の段へ
    this.companionPerilTick(a, p, dt);   // 仲間の危機の音（2026-12-07）
    st.moanT = (st.moanT ?? 0.6) - dt;
    if (st.moanT > 0) return;
    const M = CB(this).moan ?? {};
    st.moanT = ((M.slowSec ?? 3.0) - ((M.slowSec ?? 3.0) - (M.fastSec ?? 1.0)) * p) * (0.8 + 0.4 * Math.random());
    const stage = Math.min(3, Math.floor(p * 4));
    const kind = stage === 0 ? (Math.random() < 0.7 ? 'pant' : 'moan') : Math.random() < 0.35 + 0.15 * stage ? 'moan' : 'pant';
    const PR = this.B.audio?.companionPeril ?? {};
    const peril = p >= (PR.from ?? 0.45);
    this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: (M.gain ?? 0.8) * (0.7 + 0.5 * p) * (peril ? 1 + (PR.moanBoost ?? 0.9) * p : 1), params: { k: p, voice: id, kind }, maxDist: peril ? PR.maxDist ?? 3 : null });   // 危機：大きく・遠くても聞こえる（2026-12-07）
    const MO = COMPANION_MOANS[id];
    st.moanN = (st.moanN ?? 0) + 1;
    if (!this.exp.map.isVisible(a.tx, a.ty)) {   // 見えないところ（2026-12-11）：ときどき、ログに遠くの声
      if (MO?.far && Math.random() < (M.farChance ?? 0.22)) this.emit('log', 'girlNote', { text: pick(MO.far) });
      return;
    }
    const witched = id === 'mage' && st.binders.some((b) => this.isWitch(b)) && Math.random() < 0.4;
    // 吸っている子の部位の喘ぎ（2026-12-11）：その子が何をしているかで、声が変わる
    const g = st.binders[0];
    let attr = ENEMIES_BY_ID[g?.speciesId]?.attr ?? g?.npcAttr ?? null;
    if (attr === 'all' || !MO?.attr?.[attr]) attr = pick(Object.keys(MO?.attr ?? {}));
    const attrLines = MO?.attr?.[attr]?.[stage >= 2 ? 'late' : 'early'];
    const pool = Math.random() < (M.attrChance ?? 0.45) && attrLines?.length ? attrLines : [...(C.moan?.[stage] ?? []), ...(MO?.stage?.[stage] ?? [])];
    const text = st.rescue && Math.random() < 0.35 ? pick(C.lines.ritualMoan) : witched ? pick(C.lines.witchBound) : pick(pool);
    if (!text) return;
    // ト書き（からだの様子）：narrEvery 回に 1 回。吹き出しの下に小さく・ログにも
    if (MO?.narr && st.moanN % (M.narrEvery ?? 3) === 0) {
      const narr = pick(MO.narr[stage]);
      if (narr) {
        this.fx({ type: 'callout', delay: 0.35, x: this.body(a).x, y: this.body(a).y + 26, text: narr, color: '#ffd6ec', size: 13, life: 2.2, rise: 4 });
        this.emit('log', 'girlNote', { text: narr });
      }
    }
    const ab = this.body(a);
    const side = Math.random() < 0.5 ? -1 : 1;
    this.fx({ type: 'callout', x: ab.x + side * (70 + 40 * Math.random()), y: this.head(a).y - 10 - 40 * Math.random(), text, color: stage >= 2 ? '#ff7ab8' : C.ring, size: 14 + 3 * stage, life: 1.2 + 0.2 * stage, rise: 14, wobble: 0.02 + 0.03 * stage });
    if (stage >= 2 && Math.random() < 0.5) this.fx({ type: 'burst', x: ab.x, y: ab.y - 36, shapes: ['heart', 'drop'], colors: ['#ff9fd0', '#ffffff'], count: 3 + stage, speed: [20, 60], size: [3, 6], life: 0.7, gravity: -30 });
    if (Math.random() < (M.logChance ?? 0.45)) this.emit('log', 'girlNote', { text: `${C.name}「${text}」` });
    this.allyBanterOnDrain?.(a, stage);   // エロ味方が、吸われている仲間をからかう（2026-12-11。combatAllyBanter.js）
  },

  // ================= 女の子の AI（2026-12-03） =================
  /** その子が、仲間を狙う確率（adventurerTargetOf から） */
  companionHuntChance(e, a, dist, heroD) {
    const A = CB(this).ai ?? {};
    if (e.boss || e.decoyOf != null) return 0;   // ボス・分身は、仲間を狙わない（2026-12-03）
    if (e.girlLover) return Math.min(0.95, (A.base ?? 0.3) * (CB(this).lover?.huntMul ?? 2.5) * (this.bound ? A.heroBoundMul ?? 2.2 : 1));   // 女の子の弱いところを知っている子
    const hero = this.exp.hero;
    let c = A.base ?? 0.3;
    if (this.bound) c *= A.heroBoundMul ?? 2.2;                                                  // 主人公が捕まっている：いまのうち
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) >= 2) c *= A.strayMul ?? 1.6;                  // はぐれている
    c *= 1 + (A.kegareMul ?? 1) * (this.companionKegare(a.adv.companion) / 100);               // 穢れが濃い：甘い匂い
    const role = brainOf(e.speciesId).role;
    if (role === 'collector' || role === 'trickster' || role === 'teaser') c *= A.roleMul ?? 1.4;   // 拾い屋・くせ者・焦らし役は、横取りが好き
    if (this.exp.units.some((u) => u !== e && u.npcTarget === a && !u.npcHold)) c *= A.sharedMul ?? 0.5;   // もう狙っている子がいる
    if (dist < heroD) c *= 1.3;
    const s = this.companionState()?.[a.adv.companion];
    if ((s?.weakUntil ?? -1) > (this.exp.turnCount ?? 0)) c *= (CB(this).rescue?.weakHuntMul ?? 2);   // 取り戻したばかりで、とろけている
    if (a.adv.companion === 'mage' && this.isWitch(e)) c *= (CB(this).witch?.huntMul ?? 2) * (e.resonated ? 1.3 : 1);   // 魔女は、魔法使いちゃんが好き（共鳴したら、なおさら）
    if ((s?.jealousUntil ?? -1) > (this.exp.turnCount ?? 0)) c *= CB(this).monk?.jealousHuntMul ?? 1.8;   // スキンシップを見せつけた：やきもち（2026-12-04）
    if (e.fallenCompanion) c *= CB(this).fallen?.huntMul ?? 1.6;   // 堕ちた仲間は、いまの仲間も、こっちへ誘う
    return Math.min(0.9, c);
  },

  /** 引き離し（exploration.huntAdventurer から。敵の番）：捕まえた仲間を、主人公から引きずっていく。動いたら true */
  companionDrag(e, a) {
    const A = CB(this).ai ?? {};
    const ex = this.exp;
    const st = a.adv;
    if (st.rite?.phase === 'rite') return false;   // 捧げの儀式の最中（2026-12-04。combatNpcRite.js）：その場から動かない
    if (!st.companion || st.binders[0] !== e || (st.dragged ?? 0) >= (st.dragDest ? A.destMax ?? 12 : A.dragMax ?? 5) || Math.random() >= (st.dragDest ? A.destChance ?? 0.8 : A.dragChance ?? 0.55)) return false;
    // 捧げ先（泉・大釜・その子の部位の祭壇）があれば、そちらへ。着いたら捧げる（2026-12-03）
    if (st.dragDest === undefined) st.dragDest = this.companionDragDest(e);
    const dest = st.offered ? null : st.dragDest;
    if (dest && !st.rite) this.npcRiteMark?.(e, a, dest);   // 行き先を地図に（2026-12-04）
    if (dest && (chebyshev(a.tx, a.ty, dest.x, dest.y) <= 1 || chebyshev(e.tx, e.ty, dest.x, dest.y) <= 1)) { this.companionOffered(e, a, dest); return false; }
    // 吸っている子が先に立って、捧げ先へ近づく（無ければ主人公から離れる）。仲間は、あとから引きずられる（combatNpcRite.npcDragStep）
    if (!this.npcDragStep(e, a, dest)) return false;
    st.dragged = (st.dragged ?? 0) + 1;
    if (st.dragged === 1) {
      const C = COMPANIONS[st.companion];
      this.emit('log', 'girlNote', { text: st.dragDest ? `${e.name}が、${C.name}を${st.dragDest.kind === 'altar' ? this.altarLook?.(st.dragDest.attr)?.label ?? '祭壇' : st.dragDest.kind === 'fountain' ? '捧げの泉' : '魔女の大釜'}へ連れていく……着いたら、捧げられる（${e.name}を叩けば放す）` : `${e.name}が、${C.name}を主人公から引き離していく……（追いかけて、${e.name}を叩けば放す）` });
      if (ex.map.isVisible(a.tx, a.ty)) {
        const ab = this.body(a);
        this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 90, text: `${C.name}が、引きずられていく……！`, color: '#ff4fa3', size: 18, life: 1.6 });
        this.emit('se', { id: 'leashTug', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });   // 2026-12-11：SE（前は無音）
        this.speak(e, pick(['こっち、来て♡ ……勇者さまには、見えないところで', 'ふふ、ふたりきりになろ？', 'ほら、勇者さまから離れちゃった♡', 'ここなら、声を出しても、勇者さまには届かないよ？', 'もっと奥へ……♡ だれにも見られないところで、ね']));
      }
    }
    return true;
  },

  /** 通せんぼ（planIntents のおわり）：仲間が捕まっていると、手の空いた子が、主人公と仲間のあいだをふさぐ */
  companionBlockPlan() {
    const A = CB(this).ai ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    if (!hero || this.bound || this.solo || this.defeated) return;
    const caught = ex.units.filter((u) => u.adv?.companion && u.adv.binders.length && chebyshev(u.tx, u.ty, hero.tx, hero.ty) >= 3);
    if (!caught.length) return;
    const a = caught.sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty))[0];
    const turn = ex.turnCount ?? 0;
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), a.tx, a.ty);
    const dAt = (x, y) => dist[y * ex.map.w + x] ?? -1;
    const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    // 主人公から仲間への道すじの、主人公寄りのマス（2〜3 歩目）
    const path = [];
    let cx = hero.tx;
    let cy = hero.ty;
    for (let i = 0; i < 3; i++) {
      const nx = D8.map(([dx, dy]) => ({ x: cx + dx, y: cy + dy })).filter((p) => dAt(p.x, p.y) >= 0 && dAt(p.x, p.y) < dAt(cx, cy)).sort((p, q) => dAt(p.x, p.y) - dAt(q.x, q.y))[0];
      if (!nx) break;
      if (i >= 1) path.push(nx);
      cx = nx.x;
      cy = nx.y;
    }
    if (!path.length) return;
    const free = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && u.planned && !u.tactic && !u.pendingSkill && !u.npcHold && !u.herdSlot && !u.perch
      && (u.intent?.kind === 'move' || u.intent?.kind === 'attack' || u.intent?.kind === 'idle') && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (A.blockRange ?? 6) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1);
    const C = COMPANIONS[a.adv.companion];
    let n = 0;
    for (const p of path.slice(0, A.blockers ?? 2)) {
      if (!free.length) break;
      free.sort((u, v) => chebyshev(u.tx, u.ty, p.x, p.y) - chebyshev(v.tx, v.ty, p.x, p.y));
      const g = free.shift();
      g.herdSlot = { x: p.x, y: p.y, turn, guard: true };
      g.intent = { ...g.intent, kind: 'move', label: '通せんぼ', showMove: true, sub: `${C.name}のところへ行かせない（あいだをふさぐ）` };
      n += 1;
    }
    if (n && this.companionBlockSaid !== this.floorKey?.()) {
      this.companionBlockSaid = this.floorKey?.();
      const g = ex.units.find((u) => u.herdSlot?.guard && u.intent?.label === '通せんぼ');
      if (g) this.later(0.3, () => { if (ex.units.includes(g)) this.speak(g, pick(['だーめ♡ あの子のところには、行かせない', 'ここは、通せんぼ♡', 'ほら、あの子の声……聞こえる？ ……でも、行かせてあげない', '助けたいなら、わたしを押しのけてみる？ ……できるかな♡', 'あの子より、こっちを見て？ ……ほら、足が止まった♡'])); });
      this.emit('log', 'girlNote', { text: `女の子たちが、${C.name}のところへ行かせまいと、あいだをふさいでいる（通せんぼ）` });
    }
    return n;
  },

  // ================= いじめる台詞（2026-12-03） =================
  /** 女の子が、仲間をいじめる（見えていれば吹き出し） */
  companionBully(e, a, key) {
    const id = a?.adv?.companion;
    const L = BULLY_LINES[key];
    const line = pick(Array.isArray(L) ? L : L?.[id]);
    if (!line || !this.exp.units.includes(e)) return;
    this.speak(e, line, { bubble: this.exp.map.isVisible(e.tx, e.ty) });
  },

  /** 仲間が吸われているあいだ（adventurerUpdate の台詞の番）：吸っている子がいじめる・ほかの子が主人公にささやく */
  companionDrainLine(a, e) {
    if (e.girlLover && Math.random() < 0.5) { this.companionBully(e, a, 'lover'); return; }
    if (Math.random() < 0.35) {
      const hero = this.exp.hero;
      const near = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u !== e && !u.npcHold && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2);
      if (near) { this.companionBully(near, a, 'toHero'); return; }
    }
    if ((this.companionKegare(a.adv.companion) >= 60) && Math.random() < 0.3) { this.companionBully(e, a, 'kegare'); return; }
    this.companionBully(e, a, 'drain');
  },

  // ================= 仲間から奪う力（2026-12-03） =================
  /** 吸っている子が、仲間の力を奪う（拘束の段：npcBindPhase から。n＝1〜4）。さらった子は、次の階でも持っている */
  companionStealPower(e, a, n) {
    const cid = a.adv.companion;
    const list = COMPANION_POWERS[cid] ?? [];
    const lover = a.adv.binders.some((b) => b.girlLover);
    const i = lover ? (n === 1 ? 0 : n === 3 ? 1 : -1) : n === 2 ? 0 : n >= 4 ? 1 : -1;   // 女の子の弱いところを知っている子は、早く奪う
    if (i < 0 || !list[i]) return null;
    return this.companionGrantPower(e, cid, i);
  },

  /** 力を与える（quiet：救出の階で、さらった子に付け直すとき） */
  companionGrantPower(e, cid, i, { quiet = false } = {}) {
    const pw = COMPANION_POWERS[cid]?.[i];
    const key = `${cid}:${i}`;
    if (!pw || !e || (e.companionPowers ?? []).includes(key)) return null;
    e.companionPowers = [...(e.companionPowers ?? []), key];
    if (pw.ability && !(e.absorbed ?? []).includes(pw.ability)) e.absorbed = [...(e.absorbed ?? []), pw.ability];
    if (pw.tough) e.toughMul = (e.toughMul ?? 1) / pw.tough;   // HP で硬くなる（toughMul は小さいほど硬い。HP ×1/toughMul。combatElite.syncToughHp。2026-12-03：向きを直した）
    if (pw.boost) e.girlBoost = (e.girlBoost ?? 1) * pw.boost;
    if (quiet) return pw;
    const C = COMPANIONS[cid];
    this.emit('log', 'girlNote', { text: `${e.name}が、${C.name}から力を奪った：「${pw.name}」（${pw.desc}）` });
    if (this.exp.map.isVisible(e.tx, e.ty)) {
      const b = this.body(e);
      const th = this.theme(e);
      this.fx({ type: 'callout', delay: 0.5, x: b.x, y: this.head(e).y - 80, text: `${C.name}の力を奪った：「${pw.name}」`, color: C.ring, size: 19, life: 2.4, rise: 6 });
      this.fx({ type: 'swirl', delay: 0.3, x: b.x, y: b.y - 20, shapes: ['star', 'heart'], colors: [C.ring, th.main, '#ffffff'], count: 18, r0: 80, r1: 8, turns: 1.3, life: 0.9, size: [4, 8], glow: true });
      this.emit('se', { id: 'grow', delay: 0.3, tx: e.tx, ty: e.ty, gain: 0.7 });
    }
    this.later(1.0, () => this.companionBully(e, { adv: { companion: cid } }, 'stolen'));
    return pw;
  },

  // ================= 捧げる（泉・大釜・部位の祭壇。2026-12-03） =================
  /** 引き離す先：その子の部位の祭壇・泉・大釜のうち、近いもの（無ければ null。主人公から離れるだけ） */
  companionDragDest(e) {
    const A = CB(this).ai ?? {};
    const ex = this.exp;
    const out = [];
    for (const al of this.partAltars?.() ?? []) out.push({ kind: 'altar', x: al.x, y: al.y, attr: al.attr, altar: al, mine: hasCharmAttr(e.speciesId, al.attr) });
    const f = this.fountain?.();
    if (f) out.push({ kind: 'fountain', x: f.x, y: f.y, mine: true });
    for (const sp of this.carryDestSpots?.('cauldron') ?? []) out.push({ kind: 'cauldron', x: sp.at.x, y: sp.at.y, spot: sp, mine: true });
    const near = out.filter((d) => chebyshev(d.x, d.y, e.tx, e.ty) <= (A.destRange ?? 12)).sort((p, q) => (q.mine - p.mine) || chebyshev(p.x, p.y, e.tx, e.ty) - chebyshev(q.x, q.y, e.tx, e.ty));
    return near[0] ?? null;
  },

  /** 着いた：仲間が捧げられる（穢れ・早く吸われる・捧げ先の子たちが育つ） */
  companionOffered(e, a, dest) {
    const A = CB(this).ai ?? {};
    const cid = a.adv.companion;
    const C = COMPANIONS[cid];
    const st = a.adv;
    st.offered = true;
    this.companionMemo(cid, 'offered');
    this.npcRiteBegin?.(e, a, dest);   // 捧げの儀式（2026-12-04。combatNpcRite.js）：あと何ターンで、さらわれる
    st.drainSec = Math.max(8, (st.drainSec ?? 35) * (A.offerDrainMul ?? 0.6));
    this.companionKegareAdd(cid, CB(this).kegare?.offer ?? 12, `${dest.kind === 'altar' ? this.altarLook?.(dest.attr)?.label ?? '祭壇' : dest.kind === 'fountain' ? '捧げの泉' : '魔女の大釜'}に捧げられた`);
    const label = dest.kind === 'altar' ? this.altarLook?.(dest.attr)?.label ?? '祭壇' : dest.kind === 'fountain' ? '捧げの泉' : '魔女の大釜';
    const pts = this.B.fountain?.offerPts ?? { charm: 1, cruel: 1, tease: 1 };
    const seen = new Set();
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || seen.has(u.speciesId)) continue;
      if (dest.kind === 'altar' && !hasCharmAttr(u.speciesId, dest.attr)) continue;
      seen.add(u.speciesId);
      this.treeGain?.(u, pts, u);
    }
    if (dest.kind === 'altar' && dest.altar) dest.altar.offered = (dest.altar.offered ?? 0) + 2;
    if (dest.kind === 'fountain') { const f = this.fountain?.(); if (f) f.offered = (f.offered ?? 0) + 2; }
    if (dest.kind === 'cauldron' && dest.spot) {
      const pot = this.cauldronPot?.(dest.spot);
      if (pot) { pot.exp += Math.round(pot.need * (A.offerCauldron ?? 0.25)); if (pot.exp >= pot.need) this.later(1.2, () => this.cauldronSummon?.(dest.spot, e)); }
    }
    this.emit('log', 'girlNote', { text: `${C.name}が、${e.name}に${label}へ連れていかれ、捧げられている……（穢れ・早く吸われる。${dest.kind === 'altar' ? 'その部位の子' : '女の子たち'}が育つ）` });
    this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 1, params: { k: 0.8, voice: cid, kind: 'gasp' } });
    if (!this.exp.map.isVisible(a.tx, a.ty)) return;
    const T = this.B.tile.size;
    const ab = this.body(a);
    const dp = this.spot(dest.x, dest.y, 10);
    this.fx({ type: 'beam', from: { x: ab.x, y: ab.y - 30 }, to: dp, color: C.ring, width: 10, life: 1.2 });
    this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 30 }, to: dp, shapes: ['heart', 'star', 'drop'], colors: [C.ring, '#ff9fd0', '#ffffff'], count: 18, size: [4, 8], life: 0.6, arc: 50, glow: true });
    this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 110, text: `${C.name}が、${label}に捧げられている……！`, color: '#ff4fa3', size: 20, life: 2.4, wobble: 0.05 });
    this.later(0.4, () => this.companionBully(e, a, 'offer'));
  },

  /** ハーレムの輪（ringFinale から）：となりにいる仲間も、輪の子に捕まる */
  companionRingCatch(girls) {
    const ex = this.exp;
    const hero = ex.hero;
    for (const a of ex.units.filter((u) => u.adv?.companion && !u.adv.binders.length && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1)) {
      const e = [...girls.slice(2), ...girls.slice(0, 2)].find((g) => ex.units.includes(g) && !g.npcHold && !g.boss && chebyshev(g.tx, g.ty, a.tx, a.ty) <= 1);   // シーンの主役（先頭の 2 人）は、あとに
      if (!e) continue;
      this.adventurerBind(e, a, { force: true });
      this.companionKegareAdd(a.adv.companion, CB(this).kegare?.ring ?? 6, 'ハーレムの輪に、いっしょに閉じこめられた');
      this.later(0.5, () => this.companionBully(e, a, 'ring'));
    }
  },

  // ================= 背徳感（2026-12-03） =================
  /** 見えている・捕まっていない仲間（主人公から range マス以内） */
  companionsWatching(range = 7) {
    const ex = this.exp;
    const hero = ex.hero;
    const cs = this.companionState() ?? {};
    return ex.units.filter((u) => u.adv?.companion && cs[u.adv.companion]?.status === 'ACTIVE' && !u.adv.binders.length && ex.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= range);
  },

  /** 1 仲間の目の前で、誘いを受けた（resolveChoice から）：仲間の反応・穢れ・見られた恥ずかしさで我慢が削られる */
  companionSawTempt(enemy, answer) {
    const K = CB(this).guilt ?? {};
    const list = this.companionsWatching(K.seeRange ?? 7);
    if (!list.length) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    list.forEach((a, i) => {
      this.later(0.9 + 0.7 * i, () => {
        if (!this.exp.units.includes(a)) return;
        this.emit('anim', { unit: a, tag: Math.random() < 0.5 ? 'panic' : 'trance' });
        if (a.adv.selfLossTurn !== (this.exp.turnCount ?? 0)) this.companionSay(a, 'sawTempt');   // 同じ番に、もう声をあげていれば言わない（2026-12-06：companionSawSelfLoss）
        this.companionMemo(a.adv.companion, 'tempt');
        this.companionKegareAdd(a.adv.companion, K.sawTemptKegare ?? 2, '誘いに乗るところを、見てしまった');
      });
    });
    const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (K.sawTemptMp ?? 0.04) * list.length));
    if (cut > 0) {
      this.hs.mp -= cut;
      this.later(1.0, () => {
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `${list.map((a) => a.name).join('と')}に、見られていた……`, color: '#ffb9dc', size: 18, life: 1.8 });
        this.emit('se', { id: 'watchedShame', gain: 0.8 });   // 2026-12-11：仲間に見られていた（前は無音）
        this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' });
      });
    }
    this.emit('log', 'girlNote', { text: `${list.map((a) => a.name).join('と')}の目の前で、${enemy.name}の誘いに${answer === 'timeout' ? '答えられなかった' : '乗ってしまった'}……（見られた恥ずかしさで、我慢 -${cut}）` });
  },

  /**
   * 主人公が、自分から負けに向かうのを見た（2026-12-06。combatClimax.selfLoss から）：見ている仲間が声をあげる（いつも。前は誘いに乗ったときだけ）。
   *   kind：statue（像の投げキッスをよけない）・sandwich（こすり合わせの間に入った）・giveUp（身を任せた）・そのほか。
   *   何度も見ていると、あきれた・悲しい声（selfLossAgain）。見られた恥ずかしさで、我慢が少し削れる。仲間も、少し穢れる
   */
  companionSawSelfLoss(kind = 'choice', pts = 1) {
    const K = CB(this).selfLoss ?? {};
    const list = this.companionsWatching(K.seeRange ?? 11);
    if (!list.length) return 0;
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    const key = kind === 'statue' ? 'selfLossStatue' : kind === 'sandwich' ? 'selfLossSandwich' : kind === 'giveUp' ? 'selfLossGiveUp' : 'selfLoss';
    // 話すのは、まだこの番に話していない子（ふだんは 1 人。重いとき・何度目かは、ふたりとも）
    const fresh = list.filter((a) => a.adv.selfLossTurn !== turn);
    if (!fresh.length) return 0;
    run.selfLossSeen ??= {};
    const both = kind === 'giveUp' || kind === 'sandwich' || pts >= (K.bothAt ?? 2);
    const talkers = both ? fresh : [fresh[(run.selfLossRot = ((run.selfLossRot ?? 0) + 1)) % fresh.length]];
    const hero = this.exp.hero;
    talkers.forEach((a, i) => {
      const id = a.adv.companion;
      a.adv.selfLossTurn = turn;
      const n = (run.selfLossSeen[id] = (run.selfLossSeen[id] ?? 0) + 1);
      this.later(0.6 + 0.8 * i, () => {
        if (!this.exp.units.includes(a)) return;
        a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
        this.emit('anim', { unit: a, tag: Math.random() < 0.6 ? 'panic' : 'trance' });
        const again = n >= (K.againFrom ?? 3) && Math.random() < (K.againChance ?? 0.45);
        this.companionSay(a, again ? 'selfLossAgain' : key);
        this.companionMemo(id, 'selfLoss');
        this.companionKegareAdd(id, K.kegare ?? 1, '主人公が自分から負けに向かうのを、見てしまった');
      });
    });
    const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (K.mp ?? 0.02) * talkers.length));
    if (cut > 0) {
      this.hs.mp -= cut;
      const hb = this.body(hero);
      this.fx({ type: 'damage', delay: 1.0, x: hb.x, y: this.head(hero).y - 30, text: `見られていた……我慢 -${cut}`, style: 'mp' });
      this.emit('se', { id: 'watchedShame', delay: 0.9, gain: 0.7 });   // 2026-12-11（前は無音）
    }
    return talkers.length;
  },

  /** 仲間の吸われる速さ（adventurerUpdate から）：女の子の弱いところを知っている子・主人公と同時に吸われている */
  companionDrainMul(a) {
    const K = CB(this);
    let m = 1;
    if (a.adv.binders.some((b) => b.girlLover)) { m *= K.lover?.drainMul ?? 1.6; a.adv.loverTouched = true; }
    if (this.bound) m *= K.guilt?.bothBoundMul ?? 1.15;
    if (a.adv.companion === 'mage' && a.adv.binders.some((b) => this.isWitch(b))) m *= K.witch?.drainMul ?? 1.4;   // 魔女の魔力が、混ざる
    if (a.adv.schemeShow) m *= this.schemeCfg?.()?.show?.drainMul ?? 1;   // 見せつけ（2026-12-07。combatPlot.js）
    m *= this.schemeNpcPairMul?.(a) ?? 1;   // 組み合わせの二人で同じ子を
    return m;
  },

  /** 3・6・10（companionTick から。リアルタイム）：見せつけ・遠くから呼ぶ・ふたりの声が重なる・加護を穢す */
  companionGuiltTick(dt) {
    const K = CB(this).guilt ?? {};
    const cs = this.companionState();
    if (!cs || !(dt > 0)) return;
    const ex = this.exp;
    const hero = ex.hero;
    this.companionCallT ??= {};
    this.companionShown ??= {};
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      const a = s?.status === 'ACTIVE' || s?.status === 'RESCUE' ? this.companionUnit(id) : null;
      if (!a) continue;
      const C = COMPANIONS[id];
      // 3 見せつけ：主人公を拘束している子が、仲間に見せつける（拘束ごとに 1 回）
      if (this.bound && !a.adv.binders.length && ex.map.isVisible(a.tx, a.ty) && this.companionShown[id] !== this.bound) {
        this.companionShown[id] = this.bound;
        const e = this.bound.binders?.[0]?.unit;
        if (e && ex.units.includes(e) && Math.random() < (K.showOffChance ?? 0.75)) {
          this.later(1.6, () => {
            if (!this.bound || !ex.units.includes(a)) return;
            this.companionBully(e, a, 'showOff');
            this.later(1.4, () => {
              if (!ex.units.includes(a)) return;
              this.emit('anim', { unit: a, tag: 'trance' });
              this.companionSay(a, 'watched');
              this.companionKegareAdd(id, K.watchedKegare ?? 2, '見せつけられた');
            });
          });
        }
      }
      // 6 遠くから呼ぶ：主人公が拘束されているあいだ、ときどき（見えていなくても、声は届く）
      if (this.bound && !a.adv.binders.length) {
        this.companionCallT[id] = (this.companionCallT[id] ?? (K.callFirstSec ?? 2.5)) - dt;
        if (this.companionCallT[id] <= 0) {
          this.companionCallT[id] = (K.callEverySec ?? 7) * (0.8 + 0.4 * Math.random());
          const line = this.companionLine(id, 'callHero');
          if (line) {
            const hb = this.body(hero);
            const ab = this.body(a);
            const dx = ab.x - hb.x;
            const far = !ex.map.isVisible(a.tx, a.ty) || Math.abs(dx) > 260;
            this.fx({ type: 'callout', x: hb.x + Math.max(-300, Math.min(300, far ? Math.sign(dx || 1) * 300 : dx)), y: this.head(hero).y - 60 - 20 * Math.random(), text: `「${line}」`, color: C.ring, size: 15, life: 1.8, rise: 6 });
            this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 0.45, params: { k: 0.3, voice: id, kind: 'gasp' } });
            this.emit('log', 'girlNote', { text: `${C.name}「${line}」` });
          }
        }
      } else if (!this.bound) this.companionCallT[id] = null;
      // 6 ふたりの声が重なる：主人公と仲間が、同時に吸われている（拘束ごとに 1 回、知らせる）
      if (this.bound && a.adv.binders.length && this.companionShown[`both:${id}`] !== this.bound) {
        this.companionShown[`both:${id}`] = this.bound;
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 160, text: `（${C.name}の声と、自分の声が……重なる）`, color: '#ff9fd0', size: 17, life: 2.4 });
        this.emit('log', 'girlNote', { text: `${C.name}も、同じときに吸われている……ふたりの声が重なって、${C.name}は少し早く吸われる` });
      }
    }
  },

  /** 10 加護を穢す：僧侶ちゃんの加護のなかで、果てた（companionTick の「果てた」から） */
  companionWardDefiled() {
    if (!this.buffs?.items?.some((b) => b.id.startsWith('priestWard'))) return false;
    const s = this.companionState()?.priest;
    const a = s?.status === 'ACTIVE' ? this.companionUnit('priest') : null;
    if (!a) return false;
    const K = CB(this).guilt ?? {};
    this.buffs.items = this.buffs.items.filter((b) => !b.id.startsWith('priestWard'));
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: 'companionPeril', gain: 0.9, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 1.2, x: hb.x, y: this.head(hero).y - 150, text: '僧侶ちゃんの加護を……穢してしまった', color: '#ffe9a8', size: 22, life: 2.4, wobble: 0.04 });
    this.fx({ type: 'ring', delay: 1.2, x: hb.x, y: hb.y - 10, r: 90, squash: 0.55, color: '#ff9fd0', width: 5, alpha: 0.9, life: 0.8 });
    this.later(2.0, () => { if (this.exp.units.includes(a)) { this.emit('anim', { unit: a, tag: 'panic' }); this.companionSay(a, 'wardDefiled'); } });
    this.companionKegareAdd('priest', K.wardKegare ?? 6, '加護のなかで、果てられた');
    s.buffT = -(K.wardPenaltyTurns ?? 6);   // しばらく、加護をかけられない（落ちこんでいる）
    this.emit('log', 'girlNote', { text: '僧侶ちゃんの加護のなかで、果ててしまった……加護は甘く濁って消え、僧侶ちゃんは、しばらく加護をかけられない' });
    this.emit('persist');
    return true;
  },

  /** 9 仲間が捕まった瞬間、主人公のそばの子が誘ってくる（adventurerBind から）。受けると、動けず・仲間が早く吸われる */
  companionLureOffer(a, binder) {
    const L = CB(this).lure ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    if (this.bound || this.solo || this.choice || this.defeated || Math.random() >= (L.chance ?? 0.6)) return false;
    const e = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u !== binder && u.decoyOf == null && !u.npcHold && !u.boss && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (L.range ?? 2) && ex.map.isVisible(u.tx, u.ty))
      .sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty))[0];
    if (!e) return false;
    this.companionLurePending = { name: a.name };
    const ok = this.offerChoice(e, 'companionLure', (res) => this.companionLureAnswer(e, a, res));
    if (!ok) this.companionLurePending = null;
    return ok;
  },

  companionLureAnswer(e, a, { answer }) {
    const L = CB(this).lure ?? {};
    this.companionLurePending = null;
    const ex = this.exp;
    const hero = ex.hero;
    const hb = this.body(hero);
    if (answer === 'resist') {
      if (ex.units.includes(e)) this.speak(e, 'ふーん……あの子のほうが、大事なんだ');
      this.emit('log', 'girlNote', { text: `${e.name}の誘いを振り払った（${a.name}を助けに向かう）` });
      return;
    }
    const turns = answer === 'timeout' ? L.timeoutTurns ?? 1 : L.acceptTurns ?? 2;
    this.handleEvents(this.conditions.addStatus('pinned', turns), e, null);
    if (ex.units.includes(a)) a.adv.drainSec = Math.max(8, (a.adv.drainSec ?? 35) * (L.drainMul ?? 0.75));
    if (a.adv?.companion) this.companionKegareAdd(a.adv.companion, L.kegare ?? 3, '勇者さまが、助けに来てくれなかった');
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `見とれて、動けない……（${turns} ターン。そのあいだに、${a.name}が……）`, color: this.theme(e).main, size: 19, life: 2.4 });
    if (ex.units.includes(e)) this.speak(e, answer === 'timeout' ? 'ほら、迷ってるうちに……あの子、どんどん吸われてくよ？' : 'いい子♡ ……あの子の声、聞こえないふりしてようね');
    this.emit('log', 'girlNote', { text: `${e.name}に見とれて、${a.name}を助けに行けなかった（${turns} ターン動けない・${a.name}は早く吸われる）` });
  },

  // ================= 女の子の弱いところを知っている子（2026-12-03） =================
  /** 階の始まり（仲間がいる階）：女の子の弱いところを知っている子が、1 人いることがある */
  companionLoverSetup() {
    const K = CB(this).lover ?? {};
    const ex = this.exp;
    if (!ex.units.some((u) => u.adv?.companion) || Math.random() >= (K.floorChance ?? 0.6)) return null;
    const pool = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.boss && !u.girlLover);
    if (!pool.length) return null;
    const pref = pool.filter((u) => ['teaser', 'collector', 'trickster'].includes(brainOf(u.speciesId).role));
    const u = pick(pref.length && Math.random() < 0.7 ? pref : pool);
    u.girlLover = true;
    this.emit('log', 'girlNote', { text: `この階の${u.name}は、女の子の弱いところを知っている……（✿：仲間を狙いやすく、早く吸い、早く力を奪う）` });
    return u;
  },

  // ================= 仲間の絶頂（2026-12-03） =================
  /** その仲間の、いまのレベル（この冒険のあいだ。はじめは startLevel） */
  companionLevel(id) {
    return Math.max(1, Math.round(this.companionState()?.[id]?.level ?? CB(this).startLevel ?? 3000));
  },

  /**
   * 吸い尽くされた（adventurerEmptied から）：果てる。レベルが levelLoss 下がり、まわりに雫をまき散らす。
   *   レベルが 1 になったら、吸っていた子にさらわれる（救出の階なら、もう戻らない）。まだ残っていれば、そのまま吸われ続ける（はじめから）
   */
  companionClimax(a, e, { loss = null, rite = false } = {}) {
    const K = CB(this).climax ?? {};
    const ex = this.exp;
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const cs = this.companionState() ?? {};
    const s = cs[id] ?? (cs[id] = { status: 'ACTIVE' });
    const st = a.adv;
    if (st.abducting) return true;   // もう連れ去られるところ（2026-12-03：同じ絶頂を、毎フレーム繰り返さない）
    const before = this.companionLevel(id);
    const after = Math.max(1, before - (loss ?? K.levelLoss ?? 1000));   // 捧げの絶頂（2026-12-06：儀式の終わり）は loss
    s.level = after;
    st.level0 = after;
    s.climaxes = (s.climaxes ?? 0) + 1;
    this.companionMemo(id, 'selfClimax');
    const vis = ex.map.isVisible(a.tx, a.ty);
    const ab = this.body(a);
    const th = this.theme(e);
    // 演出：主人公の絶頂と同じ流れ（白くはじける・ハートの輪・鼓動・レベルが落ちる・言葉）。画面全体は覆わない（ふちだけ）
    this.emit('anim', { unit: a, tag: 'hit' });
    this.later(0.5, () => { if (ex.units.includes(a)) this.emit('anim', { unit: a, tag: 'bound' }); });
    this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 1.1, params: { k: 1, voice: id, kind: 'gasp' } });
    this.emit('se', { id: 'climaxPulse', delay: 0.15, tx: a.tx, ty: a.ty, gain: 0.95 });
    this.emit('se', { id: 'companionMoan', delay: 0.5, tx: a.tx, ty: a.ty, gain: 1.1, params: { k: 1, voice: id, kind: 'moan' } });
    this.emit('se', { id: 'lowMpHeartbeat', delay: 0.4, gain: 0.8 });
    this.companionPerilSe(a, 'fall', 1, { delay: 0.3, by: e });   // 仲間の危機（2026-12-07）：果てた。遠くても聞こえる
    st.perilBrink = false;
    if (vis) {
      this.fx({ type: 'wash', color: C.ring, alpha: 0.2, mode: 'edge', life: 1.6, inSec: 0.05 });
      this.fx({ type: 'wash', delay: 0.3, color: '#ff4fa3', alpha: 0.16, mode: 'edge', life: 1.4, inSec: 0.1 });
      for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: 0.1 * k, x: ab.x, y: ab.y - 20, r: 60 + 40 * k, squash: 0.6, color: k % 2 ? '#ffffff' : C.ring, width: 6 - k, alpha: 0.9, life: 0.7 });
      this.fx({ type: 'burst', x: ab.x, y: ab.y - 30, shapes: ['heart', 'heartLine', 'drop', 'star'], colors: [C.ring, '#ff9fd0', '#ffffff', '#9fe3ff'], count: 46, speed: [120, 320], size: [4, 11], life: 1.2, gravity: 160, glow: true });
      this.fx({ type: 'glyph', x: ab.x, y: ab.y + 30, style: 'heart', color: '#ff4fa3', sub: C.ring, r: 90, life: 1.6, spin: 2.4 });
      this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 120, text: rite ? `${C.name}……捧げの絶頂――` : `${C.name}……絶頂――`, color: '#ff2d86', size: 28, life: 2.4, wobble: 0.07 });
      this.fx({ type: 'damage', delay: 0.5, x: ab.x, y: this.head(a).y - 70, text: `Lv${before} → Lv${after}`, style: 'mp' });
      this.later(0.6, () => { if (ex.units.includes(a)) this.speak(a, pick(C.lines.climax ?? C.lines.plea)); });
      this.later(1.4, () => { if (ex.units.includes(e)) this.speak(e, pick(BULLY_LINES.climax ?? BULLY_LINES.kegare)); });
    }
    // まき散らし：仲間のまわりに、雫（主人公が拾うと、仲間に戻る。女の子が拾うと育つ）
    this.later(0.45, () => { if (ex.units.includes(a)) this.npcSpill?.(a, K.spill ?? 6); });
    // 吸っていた子が育つ・仲間が穢れる
    for (const b of st.binders) if (ex.units.includes(b)) this.treeGain?.(b, K.webPts ?? { charm: 2, cruel: 2, tease: 2 }, b);
    this.companionKegareAdd(id, K.kegare ?? 10, '果てさせられた');
    if (id === 'mage' && this.isWitch(e) && !e.mageLearned) {   // 魔女が、魔法使いちゃんの術式を覚えた（2026-12-03）：強くなり、魔法の間が短くなる
      e.mageLearned = true;
      e.girlBoost = (e.girlBoost ?? 1) * (CB(this).witch?.learnBoost ?? 1.4);
      e.toughMul = (e.toughMul ?? 1) / (CB(this).witch?.learnTough ?? 1.3);   // 打たれ強く（HP ×）
      this.later(1.8, () => { if (ex.units.includes(e)) this.speak(e, pick(WITCH_LINES.learned)); });
      // 演出：魔女の頭上に星の冠・足もとに大きな魔法陣・光の柱
      this.later(1.2, () => {
        if (!ex.units.includes(e) || !ex.map.isVisible(e.tx, e.ty)) return;
        const eb = this.body(e);
        this.fx({ type: 'glyph', x: eb.x, y: eb.y + 30, style: 'star', color: '#9b7bff', sub: '#ffd36b', r: 120, life: 2.2, spin: 1.6 });
        this.fx({ type: 'beam', from: { x: eb.x, y: eb.y + 20 }, to: { x: eb.x, y: eb.y - 280 }, color: '#9b7bff', width: 30, life: 1.4 });
        this.fx({ type: 'burst', x: eb.x, y: this.head(e).y - 20, shapes: ['star'], colors: ['#ffd36b', '#9b7bff', '#ffffff'], count: 30, speed: [60, 200], size: [4, 10], life: 1.2, gravity: -40, glow: true });
        this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 90, text: `${e.name}が、魔法使いちゃんの術式を覚えた――`, color: '#c9b8ff', size: 22, life: 2.6, wobble: 0.05 });
        this.emit('se', { id: 'ultimateCharge', tx: e.tx, ty: e.ty, gain: 0.8 });
      });
      this.emit('log', 'girlNote', { text: `${e.name}が、魔法使いちゃんの術式を覚えた（ずっと強く、打たれ強くなり、身代わり人形・ちいさくなあれ・堕落の儀式のすべてを、よく唱えるようになった）` });
    }
    this.emit('log', 'girlNote', { text: `${C.name}が、${e.name}に${rite ? '捧げの儀式で' : ''}果てさせられた（Lv${before} → Lv${after}・まわりに雫がこぼれた）${after <= 1 ? '……もう、力が残っていない。さらわれる' : `。Lv1 になると、さらわれる`}` });
    // 仲間が果てるのを見た主人公も、少し我慢が溶ける
    const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (K.heroMp ?? 0.03)));
    if (cut > 0 && vis) { this.hs.mp -= cut; const hb = this.body(ex.hero); this.fx({ type: 'damage', delay: 0.8, x: hb.x, y: this.head(ex.hero).y - 30, text: `我慢 -${cut}`, style: 'mp' }); }
    // レベル 1：さらわれる（救出の階なら、もう戻らない）
    if (after <= 1) {
      st.abducting = true;
      st.down = 99;   // 吸われるのは止まる（adventurerUpdate は倒れた冒険者を飛ばす）。連れ去られるまで、そのまま
      this.later(1.6, () => { if (ex.units.includes(a)) { st.down = 0; this.companionAbducted(a, e); } });
      return true;
    }
    // まだ残っている：吸われ続ける（はじめから。段・節目も、はじめから）
    st.vigor = 1;
    st.elapsed = 0;
    st.heldTurns = 0;
    st.phase = 0;
    st.stage = 0;
    st.peakProg = 0;
    this.emit('persist');
    return true;
  },

  // ================= 救出のイベント（2026-12-03：手の込んだものに） =================
  //   ① 儀式：さらった子は、仲間を魔法陣の上で責めている。ritualTurns ターンごとに、仲間は果てさせられる（Lv −1000）。Lv1 で果てると、もう戻らない
  //   ② 見張り：まわりに guards 人。主人公が近づくまで、持ち場を離れない（叩かれると動く）。近づくと、みんなで通せんぼ
  //   ③ 手がかり：clueEvery ターンごとに、仲間の声が、その方角から（遠い・近い・すぐそこ）
  //   ④ 取り戻したあと：仲間は weakTurns ターン、とろけていて、ゆっくりしか歩けず、加護・魔法もかけられない。女の子は、また狙ってくる
  /** 救出の儀式の、見張りを置く（companionRescueStart から） */
  companionRescueStage(id, a, e) {
    const R = CB(this).rescue ?? {};
    const ex = this.exp;
    e.rescueRitual = { left: R.ritualTurns ?? 9, total: R.ritualTurns ?? 9, id };
    e.rescueCaptor = id;
    const guards = [];
    const spots = [];
    for (let r = 2; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = e.tx + dx;
      const y = e.ty + dy;
      if (ex.walk(x, y) && !ex.unitAt(x, y)) spots.push({ x, y });
    }
    spots.sort(() => Math.random() - 0.5);
    for (let i = 0; i < (R.guards ?? 2) && spots.length; i++) {
      const p = spots.shift();
      const sp = ex.randomSpecies?.() ?? e.speciesId;
      const g = sp ? ex.spawnEnemy(sp, p.x, p.y) : null;
      if (!g) continue;
      g.rescueGuard = { x: p.x, y: p.y, captor: e.id };
      g.setDir?.(0, 1);
      guards.push(g);
    }
    return guards;
  },

  /** 見張りは、主人公が近づくまで持ち場にいる（exploration.actEnemy から）。待つなら true */
  rescueGuardHold(e) {
    const G = e.rescueGuard;
    if (!G) return false;
    const R = CB(this).rescue ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    const captor = ex.units.find((u) => u.id === G.captor);
    const woke = e.hp < e.maxHp || !captor || !captor.rescueRitual || chebyshev(hero.tx, hero.ty, e.tx, e.ty) <= (R.guardWake ?? 4) || chebyshev(hero.tx, hero.ty, captor.tx, captor.ty) <= (R.guardWake ?? 4) + 1;
    if (woke) {
      e.rescueGuard = null;
      e.lured = true;
      e.noticed = true;
      if (ex.map.isVisible(e.tx, e.ty)) this.speak(e, pick(RESCUE_LINES.guard));
      return false;
    }
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    return true;
  },

  /** 番ごと（planIntents のはじめ）：儀式のカウント・手がかり・取り戻したあと */
  companionRescueTurn() {
    const R = CB(this).rescue ?? {};
    const cs = this.companionState();
    const ex = this.exp;
    const hero = ex.hero;
    if (!cs || !hero || this.defeated) return;
    const turn = ex.turnCount ?? 0;
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      if (s?.status !== 'RESCUE') continue;
      const a = this.companionUnit(id);
      const e = a?.adv.binders?.find((b) => b.rescueRitual);
      if (!a || !e) continue;
      const C = COMPANIONS[id];
      const rit = e.rescueRitual;
      if (rit.lastTurn === turn) continue;
      rit.lastTurn = turn;
      const d = chebyshev(hero.tx, hero.ty, e.tx, e.ty);
      // 主人公が来た
      if (d <= (R.guardWake ?? 4) + 1 && !rit.met) {
        rit.met = true;
        if (ex.map.isVisible(e.tx, e.ty)) this.speak(e, pick(RESCUE_LINES.arrive));
        this.emit('log', 'girlNote', { text: `${C.name}のところに着いた……儀式の仕上げまで、あと ${rit.left} ターン。${e.name}を叩けば、放す` });
      }
      // 手がかり：声が、その方角から
      if (d > 6 && (turn % (R.clueEvery ?? 3)) === 0) {
        const line = this.companionLine(id, 'rescueCall') ?? '……';
        const dx = e.tx - hero.tx;
        const dy = e.ty - hero.ty;
        const dir = Math.abs(dx) > Math.abs(dy) * 2 ? (dx > 0 ? '右' : '左') : Math.abs(dy) > Math.abs(dx) * 2 ? (dy > 0 ? '手前' : '奥') : `${dy > 0 ? '手前' : '奥'}の${dx > 0 ? '右' : '左'}`;
        const far = d >= 16 ? '遠く' : d >= 10 ? '少し先' : 'すぐ近く';
        this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 0.7, params: { k: 1 - rit.left / rit.total, voice: id, kind: 'moan' } });
        this.emit('log', 'girlNote', { text: `${dir}の${far}から、${C.name}の声……「${line}」（儀式 あと ${rit.left} ターン）` });
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x + Math.sign(dx || 1) * Math.min(300, 40 + Math.abs(dx) * 20), y: this.head(hero).y - 70 + Math.sign(dy) * 30, text: `「${line}」`, color: C.ring, size: 15, life: 2.0, rise: 6 });
      }
      // 儀式
      rit.left -= 1;
      if (rit.left === 2) {
        this.emit('log', 'girlNote', { text: `${C.name}：儀式の仕上げまで、あと 2 ターン……！（${e.name}を叩けば止まる）` });
        if (ex.map.isVisible(e.tx, e.ty)) { const eb = this.body(e); this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 70, text: '儀式の仕上げまで、あと 2', color: '#ff2d6a', size: 18, life: 1.6 }); }
        this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
      }
      if (rit.left <= 0) {
        if (ex.map.isVisible(e.tx, e.ty)) this.speak(e, pick(RESCUE_LINES.ritual));
        this.companionClimax(a, e);
        if (s.status === 'RESCUE' && ex.units.includes(e) && e.rescueRitual) e.rescueRitual.left = e.rescueRitual.total;
      }
    }
    // 取り戻したあと：とろけている
    for (const id of COMPANION_IDS) {
      const s = cs[id];
      if (s?.status === 'ACTIVE' && (s.weakUntil ?? -1) === turn) {
        const a = this.companionUnit(id);
        if (a) { this.companionSay(a, 'floor'); this.emit('log', 'girlNote', { text: `${COMPANIONS[id].name}が、立ち直った（また、加護・魔法をかけられる）` }); }
      }
    }
  },

  /** 救出の階で捕まっているあいだ（adventurerUpdate から。リアルタイム）：吸い尽くされるのは儀式で（時間では進まない）。喘ぎだけ */
  companionRescueBound(a, dt) {
    const e = a.adv.binders.find((b) => b.rescueRitual);
    if (!e) return false;
    const rit = e.rescueRitual;
    const prog = Math.min(1, Math.max(0, 1 - rit.left / Math.max(1, rit.total)));
    a.adv.vigor = 1 - prog;
    this.companionBoundTick(a, prog, dt);
    return true;
  },

  // ================= 魔女と魔法使いちゃん（2026-12-03） =================
  isWitch(e) {
    return Boolean(e?.kind === 'enemy' && (CB(this).witch?.species ?? []).includes(e.speciesId));
  },

  /** 魔法使いちゃんのユニット（いれば。捕まっていても） */
  mageUnit() {
    const s = this.companionState()?.mage;
    return s && (s.status === 'ACTIVE' || s.status === 'RESCUE') ? this.companionUnit('mage') : null;
  },

  /** 共鳴：魔女が、魔法使いちゃんの近く（resRange マス）にいる。魔法使いちゃんを捕まえていれば、なおさら */
  witchResonant(e) {
    if (!this.isWitch(e) || e.hp <= 0) return false;
    const a = this.mageUnit();
    return Boolean(a && (a.adv.binders.includes(e) || chebyshev(a.tx, a.ty, e.tx, e.ty) <= (CB(this).witch?.resRange ?? 5)));
  },

  /** 共鳴の演出（番ごと）：魔女と魔法使いちゃんのあいだに、魔力の糸。はじめて共鳴した魔女は、知らせる */
  witchResonanceFx() {
    const ex = this.exp;
    const a = this.mageUnit();
    if (!a) return;
    const ab = this.body(a);
    for (const w of ex.units) {
      if (!this.witchResonant(w) || !ex.map.isVisible(w.tx, w.ty)) continue;
      const wb = this.body(w);
      this.fx({ type: 'beam', from: { x: ab.x, y: ab.y - 34 }, to: { x: wb.x, y: wb.y - 34 }, color: '#9b7bff', width: 3, life: 0.9 });
      this.fx({ type: 'burst', x: wb.x, y: wb.y - 40, shapes: ['star', 'dot'], colors: ['#9b7bff', '#e3d8ff'], count: 5, speed: [20, 60], size: [2, 5], life: 0.8, gravity: -40 });
      if (!w.resonated) {
        w.resonated = true;
        this.fx({ type: 'callout', x: wb.x, y: this.head(w).y - 70, text: '魔力が、共鳴している……', color: '#c9b8ff', size: 17, life: 1.8, rise: 6 });
        this.speak(w, pick(['あら……いい魔力の匂い♡ あなた、魔法使いね？', 'ふふ、あなたのそばだと、魔法がよく通る♡', 'わたしの術式と、相性ばっちりね♡', 'その魔力、ちょっと分けてくれない？ ……ふふ、もらうけど♡']));
        this.emit('se', { id: 'chargeRise', tx: w.tx, ty: w.ty, gain: 0.5, params: { sec: 0.8 } });
        this.emit('log', 'girlNote', { text: `${w.name}と魔法使いちゃんの魔力が、共鳴している（${w.name}の魔法が強く・よく唱え・遠くまで届く。技も強い）` });
      }
    }
  },

  /** 魔女の魔法の伸び（combatMagic.magicIntent から）：{ chance 唱える確率 ×, range 射程 +, cdSkip 間をとばす確率 } */
  witchMagicBoost(e) {
    const W = CB(this).witch ?? {};
    let chance = 1;
    let range = 0;
    let cdSkip = 0;
    if (this.witchResonant(e)) { chance *= W.resMagicMul ?? 2; range += W.resRange2 ?? 2; cdSkip = Math.max(cdSkip, W.resCdSkip ?? 0.35); }
    if (e.mageLearned) { chance *= W.learnMagicMul ?? 1.6; range += 1; cdSkip = Math.max(cdSkip, W.learnCdSkip ?? 0.6); }
    return { chance, range, cdSkip };
  },

  /** 魔女の技の威力（combatGimmick.gimmickPowerMul から）：共鳴 ×resPower・吸い上げた魔力（manaSiphon） */
  witchPowerMul(e) {
    if (!this.isWitch(e)) return 1;
    const W = CB(this).witch ?? {};
    return (this.witchResonant(e) ? W.resPower ?? 1.3 : 1) * (e.manaSiphon ?? 1);
  },

  /** 横取り：魔法使いちゃんの力の魔法を、近くの魔女が奪う（companionCast から）。奪われたら true */
  mageHijack(a) {
    const W = CB(this).witch ?? {};
    const ex = this.exp;
    const k = this.companionKegare('mage') / 100;
    const w = ex.units.filter((u) => this.isWitch(u) && u.hp > 0 && chebyshev(u.tx, u.ty, a.tx, a.ty) <= (W.hijackRange ?? 4) && ex.map.isVisible(u.tx, u.ty))
      .sort((p, q) => chebyshev(p.tx, p.ty, a.tx, a.ty) - chebyshev(q.tx, q.ty, a.tx, a.ty))[0];
    if (!w || Math.random() >= Math.min(0.95, (W.hijackChance ?? 0.6) + 0.3 * k)) return false;
    w.hijacks = (w.hijacks ?? 0) + 1;
    if (w.hijacks <= (W.hijackMax ?? 2)) w.girlBoost = (w.girlBoost ?? 1) * (W.hijackBoost ?? 1.15);
    const ab = this.body(a);
    const wb = this.body(w);
    this.emit('anim', { unit: a, tag: 'cast' });
    // 演出（2026-12-03）：魔法使いちゃんの足もとの魔法陣から、光が魔女へ吸いこまれ、魔女の魔法陣が花ひらく
    this.fx({ type: 'glyph', x: ab.x, y: ab.y + 30, style: 'star', color: '#9b7bff', sub: '#e3d8ff', r: 60, life: 1.0, spin: 2 });
    this.fx({ type: 'beam', delay: 0.2, from: { x: ab.x, y: ab.y - 30 }, to: { x: wb.x, y: wb.y - 30 }, color: '#9b7bff', width: 8, life: 0.8 });
    this.fx({ type: 'flow', delay: 0.2, from: { x: ab.x, y: ab.y - 30 }, to: { x: wb.x, y: wb.y - 30 }, shapes: ['star', 'heart'], colors: ['#9b7bff', '#ff7ab8', '#ffffff'], count: 26, size: [4, 9], life: 0.7, arc: 50, glow: true });
    this.fx({ type: 'glyph', delay: 0.7, x: wb.x, y: wb.y + 30, style: 'heart', color: '#ff4fa3', sub: '#9b7bff', r: 80, life: 1.4, spin: 2.6 });
    this.fx({ type: 'swirl', delay: 0.7, x: wb.x, y: wb.y - 20, shapes: ['star', 'heart'], colors: ['#9b7bff', '#ff4fa3', '#ffffff'], count: 24, r0: 90, r1: 8, turns: 1.4, life: 1.0, size: [4, 8], glow: true });
    this.fx({ type: 'callout', delay: 0.6, x: wb.x, y: this.head(w).y - 60, text: `力の魔法を、横取りされた（${w.name} ×${(w.girlBoost ?? 1).toFixed(2)}）`, color: '#ff7ab8', size: 19, life: 2.0, wobble: 0.04 });
    this.emit('se', { id: 'grow', delay: 0.7, tx: w.tx, ty: w.ty, gain: 0.8 });
    this.companionSay(a, 'hijacked');
    this.later(1.0, () => { if (ex.units.includes(w)) this.speak(w, pick(WITCH_LINES.hijack)); });
    this.companionKegareAdd('mage', W.hijackKegare ?? 2, '魔力を、魔女に横取りされた');
    this.emit('log', 'girlNote', { text: `魔法使いちゃんの力の魔法を、${w.name}に横取りされた（${w.name}が強くなった）` });
    return true;
  },

  /** 合わせ魔法：魔女が魔法使いちゃんを捕まえていると、その魔力で主人公に（予告のあと）。番ごと（planIntents のはじめ） */
  companionWitchTurn() {
    const W = CB(this).witch ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    this.witchResonanceFx?.();   // 共鳴：魔女と魔法使いちゃんのあいだの、魔力の糸（2026-12-03）
    const a = this.companionUnit('mage');
    const e = a?.adv.binders?.[0];
    if (!a || !e || !this.isWitch(e) || this.bound || this.solo || this.defeated) return;
    const turn = ex.turnCount ?? 0;
    if (e.jointTurn === turn) return;
    e.jointTurn = turn;
    // 魔力の吸い上げ（2026-12-03）：毎ターン、傷が癒え、強くなっていく（上限 siphonMax）
    {
      const heal = Math.round(e.maxHp * (W.siphonHeal ?? 0.05));
      if (heal > 0 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + heal);
      const before = e.manaSiphon ?? 1;
      e.manaSiphon = Math.min(W.siphonMax ?? 1.6, before + (W.siphonPer ?? 0.05));
      if (ex.map.isVisible(e.tx, e.ty)) {
        const ab = this.body(a);
        const eb = this.body(e);
        this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 30 }, to: { x: eb.x, y: eb.y - 30 }, shapes: ['star', 'dot'], colors: ['#9b7bff', '#e3d8ff', '#ffffff'], count: 8, size: [3, 6], life: 0.5, arc: 20, glow: true });
        if (Math.floor(before * 20) !== Math.floor(e.manaSiphon * 20) && e.manaSiphon >= 1.2 && !e.siphonSaid) { e.siphonSaid = true; this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 70, text: `魔法使いちゃんの魔力を、吸い上げている（×${e.manaSiphon.toFixed(2)}）`, color: '#c9b8ff', size: 16, life: 1.8 }); }
      }
    }
    // 主人公が届く所にいるときだけ、唱える（遠くでは、ためない。2026-12-03：救出の階で、届かない詠唱がくり返されていた）
    if (chebyshev(hero.tx, hero.ty, e.tx, e.ty) > (W.jointRange ?? 7) || !ex.map.isVisible(e.tx, e.ty)) { e.jointT = 0; return; }
    e.jointT = (e.jointT ?? 0) + 1;
    const every = W.jointEvery ?? 4;
    if (e.jointT === every - 1) {
      this.warnTiles = [...(this.warnTiles ?? []), { x: hero.tx, y: hero.ty, until: turn + 1, color: '#9b7bff', label: '合わせ' }];
      const eb = this.body(e);
      if (ex.map.isVisible(e.tx, e.ty)) this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 60, text: '「合わせ魔法」詠唱中――次の番', color: '#9b7bff', size: 18, life: 1.8 });
      this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: 0.7, params: { sec: 1 } });
      this.emit('log', 'girlNote', { text: `${e.name}が、魔法使いちゃんの魔力で「合わせ魔法」を唱えている……次の番（${W.jointRange ?? 7} マスより離れれば届かない）` });
      return;
    }
    if (e.jointT < every) return;
    e.jointT = 0;
    if (chebyshev(hero.tx, hero.ty, e.tx, e.ty) > (W.jointRange ?? 7)) {
      this.emit('log', 'girlNote', { text: '合わせ魔法は、届かなかった' });
      return;
    }
    const ab = this.body(a);
    const eb = this.body(e);
    const hb = this.body(hero);
    // 演出（2026-12-03）：ふたりの足もとに魔法陣・魔力の糸がより合わさって、主人公へ。主人公のまわりに紫とピンクの輪、ふちが染まる
    this.fx({ type: 'glyph', x: ab.x, y: ab.y + 30, style: 'star', color: '#9b7bff', sub: '#e3d8ff', r: 70, life: 1.6, spin: 2 });
    this.fx({ type: 'glyph', x: eb.x, y: eb.y + 30, style: 'heart', color: '#ff4fa3', sub: '#9b7bff', r: 90, life: 1.6, spin: -2 });
    this.fx({ type: 'beam', from: { x: ab.x, y: ab.y - 30 }, to: { x: eb.x, y: eb.y - 30 }, color: '#9b7bff', width: 10, life: 0.8 });
    this.fx({ type: 'beam', delay: 0.35, from: { x: eb.x, y: eb.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, color: '#ff4fa3', width: 18, life: 0.9 });
    this.fx({ type: 'beam', delay: 0.4, from: { x: eb.x, y: eb.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, color: '#ffffff', width: 6, life: 0.8 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.6 + 0.12 * k, x: hb.x, y: hb.y - 10, r: 50 + 40 * k, squash: 0.55, color: k % 2 ? '#ff4fa3' : '#9b7bff', width: 5 - k, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'burst', delay: 0.6, x: hb.x, y: hb.y - 30, shapes: ['star', 'heart'], colors: ['#9b7bff', '#ff4fa3', '#ffffff'], count: 40, speed: [100, 260], size: [4, 10], life: 1.0, glow: true });
    this.fx({ type: 'wash', delay: 0.6, color: '#9b7bff', alpha: 0.2, mode: 'edge', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 140, text: '合わせ魔法――魔法使いちゃんの魔力で', color: '#c9b8ff', size: 22, life: 2.2, wobble: 0.04 });
    this.emit('se', { id: 'ultimateCharge', gain: 0.6 });
    this.emit('se', { id: 'heartBurst', delay: 0.6, gain: 1 });
    this.speak(e, pick(WITCH_LINES.joint));
    this.later(0.6, () => {
      if (this.defeated) return;
      this.gimmickDrain(e, W.jointRate ?? 0.2, null, '合わせ魔法');
      this.handleEvents(this.conditions.addStatus('charmed', W.jointCharm ?? 2), e, null);
      const run = this.save.currentRun;
      run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, (ex.turnCount ?? 0) + (W.jointShrink ?? 3));   // 小さくされる
    });
    this.emit('se', { id: 'companionMoan', tx: a.tx, ty: a.ty, gain: 0.9, params: { k: 0.7, voice: 'mage', kind: 'gasp' } });
    this.companionKegareAdd('mage', W.jointKegare ?? 2, '魔力を、合わせ魔法に使われた');
  },

  // ================= 2026-12-04：仲間の日々（帰ってからの会話の種・しぐさ・スキンシップ・見ている目） =================
  /** この冒険で、仲間が見たこと・されたこと（companionsSettle が、拠点での会話に残す） */
  companionMemo(id, key, n = 1) {
    const s = this.companionState()?.[id];
    if (!s) return;
    s.memo ??= {};
    s.memo[key] = (s.memo[key] ?? 0) + n;
  },

  /** 主人公が捕まっている・果てているのを、この仲間が見ている（頭の上に目の印。ui/adventurerLabels.js） */
  companionWatchingHero(a) {
    const id = a?.adv?.companion;
    const s = id && this.companionState()?.[id];
    if (!s || s.status !== 'ACTIVE' || a.adv.binders.length || !this.exp?.hero) return false;
    if (!this.bound && !this.climax?.isClimax?.()) return false;
    const hero = this.exp.hero;
    return this.exp.map.isVisible(a.tx, a.ty) && chebyshev(a.tx, a.ty, hero.tx, hero.ty) <= (CB(this).guilt?.seeRange ?? 7);
  },

  /** となりで止まっている（companionTurn から）：ときどき、しぐさ。穢れが濃いと、女の子や主人公を見つめる。武闘家ちゃんは、くっついてくる */
  companionIdleTurn(a) {
    const ex = this.exp;
    const hero = ex.hero;
    const id = a.adv.companion;
    const s = this.companionState()?.[id];
    if (!s || this.bound || this.defeated) return;
    const turn = ex.turnCount ?? 0;
    const G = CB(this).gesture ?? {};
    if (id === 'monk') {
      const M = CB(this).monk ?? {};
      if (turn - (s.skinT ?? -99) >= (M.skinEvery ?? 9) && Math.random() < (M.skinChance ?? 0.35) && chebyshev(a.tx, a.ty, hero.tx, hero.ty) === 1) {
        s.skinT = turn;
        this.companionSkinship(a);
        return;
      }
    }
    if (turn - (s.gestT ?? -99) < (G.every ?? 6) || Math.random() >= (G.chance ?? 0.3)) return;
    s.gestT = turn;
    const kg = this.companionKegare(id);
    const lewd = kg >= (G.lewdAt ?? 40);
    let target = null;
    if (lewd) {
      const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, a.tx, a.ty) <= (G.gazeRange ?? 6) && ex.map.isVisible(u.tx, u.ty));
      target = girls.length && Math.random() < 0.6 ? girls[0] : hero;   // 女の子に見とれる・主人公を熱っぽく見つめる
    }
    if (target) a.setDir?.(Math.sign(target.tx - a.tx), Math.sign(target.ty - a.ty));
    else a.setDir?.(0, 1);
    this.emit('anim', { unit: a, tag: lewd ? 'gesture_lewd' : 'gesture_pure' });
    if (!ex.map.isVisible(a.tx, a.ty)) return;
    if (Math.random() < (G.lineChance ?? 0.4)) this.companionSay(a, lewd ? 'gestureLewd' : 'gesturePure');
    if (lewd && target) {   // 見つめる先へ、小さなハート（主人公には重ねない：手前で消える）
      const ab = this.body(a);
      const tb = this.body(target);
      const C = COMPANIONS[id];
      this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 40 }, to: { x: ab.x + (tb.x - ab.x) * 0.55, y: ab.y - 50 + (tb.y - ab.y) * 0.55 }, shapes: ['heart'], colors: [kegareStage(kg).color, C.ring, '#ffffff'], count: kg >= 80 ? 8 : 5, size: [3, 6], life: 0.8, arc: 20 });
    }
  },

  /** 武闘家ちゃんのスキンシップ：主人公にくっつく（我慢が少し戻る）。見ていた女の子は、やきもちを焼いて、武闘家ちゃんを狙う */
  companionSkinship(a) {
    const ex = this.exp;
    const hero = ex.hero;
    const M = CB(this).monk ?? {};
    const s = this.companionState()?.monk;
    const C = COMPANIONS.monk;
    a.setDir?.(Math.sign(hero.tx - a.tx), Math.sign(hero.ty - a.ty));
    this.emit('anim', { unit: a, tag: 'skinship' });
    const heal = Math.min(this.hs.maxMp - this.hs.mp, Math.round(this.hs.maxMp * (M.skinMp ?? 0.03)));
    const vis = ex.map.isVisible(a.tx, a.ty);
    if (heal > 0) this.hs.mp += heal;
    if (vis) {
      const ab = this.body(a);
      const hb = this.body(hero);
      this.fx({ type: 'burst', delay: 0.2, x: (ab.x + hb.x) / 2, y: (ab.y + hb.y) / 2 - 50, shapes: ['heart', 'star'], colors: [C.ring, '#ffd6ec', '#ffffff'], count: 12, speed: [40, 120], size: [3, 7], life: 0.8, gravity: -50 });
      if (heal > 0) this.fx({ type: 'damage', delay: 0.4, x: hb.x, y: this.head(hero).y - 26, text: `我慢 +${heal}`, style: 'heal' });
      this.emit('se', { id: 'heartPop', delay: 0.15, tx: a.tx, ty: a.ty, gain: 0.7 });
      this.companionSay(a, 'skinship');
    }
    this.emit('log', 'girlNote', { text: `${C.name}が、くっついてきた${heal > 0 ? `（我慢 +${heal}）` : ''}` });
    const seen = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.boss && chebyshev(u.tx, u.ty, a.tx, a.ty) <= (M.jealousRange ?? 6) && ex.map.isVisible(u.tx, u.ty));
    if (!seen.length || !s) return;
    s.jealousUntil = (ex.turnCount ?? 0) + (M.jealousTurns ?? 8);   // やきもち：しばらく、武闘家ちゃんが狙われやすい
    const e = seen[0];
    this.later(1.0, () => { if (ex.units.includes(e)) this.speak(e, pick(BULLY_LINES.jealous)); });
    this.later(1.9, () => { if (ex.units.includes(a)) this.companionSay(a, 'jealous'); });
    this.emit('log', 'girlNote', { text: `${e.name}に、見られていた……やきもちを焼かれて、しばらく${C.name}が狙われやすい` });
  },

  // ================= 2026-12-04：堕ちた仲間（さらわれて戻らなかった子が、あとの冒険に出てくる） =================
  /** 階の始まり：堕ちた子が、この階にいるか（1 回の冒険で perRun 回まで） */
  companionFallenFloor() {
    const F = CB(this).fallen ?? {};
    const ex = this.exp;
    const run = this.save.currentRun;
    const floor = run.floor ?? 1;
    const out = [];
    if (floor < (F.minFloor ?? 2) || !ex.hero) return out;
    for (const id of COMPANION_IDS) {
      const pc = this.p.companions?.[id];
      if (!pc?.fallen || !pc.lost) continue;
      run.fallenSeen ??= {};
      if ((run.fallenSeen[id] ?? 0) >= (F.perRun ?? 1) || Math.random() >= (F.floorChance ?? 0.3)) continue;
      const map = ex.map;
      const hero = ex.hero;
      const dist = bfsDistances(map.w, map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
      const near = fallenWebHas(pc, FALLEN_OF[id], 'nearSpawn', this.B);   // 思い出の場所（2026-12-05）：主人公のすぐ近く
      const [lo, hi] = near ? (F.nearDist ?? [3, 6]) : [F.minDist ?? 8, F.maxDist ?? 20];
      const cands = [];
      for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
        const d = dist[y * map.w + x];
        if (d >= lo && d <= hi && ex.walk(x, y) && !ex.unitAt(x, y)) cands.push({ x, y });
      }
      const spot = pick(cands);
      const lv = Math.max(0, ...ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.boss).map((u) => u.level ?? 0));   // その階の子と同じくらいの強さ（いなければ、ふつうの決め方）
      const e = spot ? ex.spawnEnemy(FALLEN_OF[id], spot.x, spot.y, lv > 0 ? Math.round(lv * (F.levelMul ?? 1.15)) : null) : null;
      if (!e) continue;
      run.fallenSeen[id] = (run.fallenSeen[id] ?? 0) + 1;
      e.fallenCompanion = id;
      e.lured = true;   // 勇者の居場所は、知っている
      e.maxHp = Math.round(e.maxHp * (F.hpMul ?? 1.3));
      e.hp = e.maxHp;
      this.fallenWebApply?.(e);   // 献上で育ったウェブ（2026-12-05。combatFallenTribute.js）
      if (!this.fallenMistress?.(e)) this.fallenSummonMistress?.(e, { quiet: true });   // 献上を受ける主のサキュバス
      this.fallenRiteSetup?.(e);   // 献上の儀式を見せつける（2026-12-05。combatCompanionEvents.js）
      out.push(e);
      const C = COMPANIONS[id];
      this.later(0.8, () => {
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 140, text: '……聞き覚えのある声が、する', color: C.ring, size: 22, life: 2.6, wobble: 0.04 });
        this.emit('se', { id: 'mimicCall', tx: e.tx, ty: e.ty, gain: 0.8 });
      });
      this.emit('log', 'girlNote', { text: `この階のどこかに、${C.name}の気配がする……（夢の奥で堕ちた${C.name}が、女の子として出てくる。倒しても、また会いに来る）` });
    }
    return out;
  },

  /** リアルタイム（companionTick から）：見つけた・責めながら昔を思い出す・いまの仲間を誘う */
  companionFallenTick(dt) {
    const F = CB(this).fallen ?? {};
    const ex = this.exp;
    const hero = ex?.hero;
    if (!hero || !(dt > 0)) return;
    for (const e of ex.units) {
      if (!e.fallenCompanion || e.hp <= 0) continue;
      const D = ENEMY_DIALOGUE[e.speciesId]?.sys ?? {};
      const id = e.fallenCompanion;
      const C = COMPANIONS[id];
      const vis = ex.map.isVisible(e.tx, e.ty);
      const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
      if (this.fallenRiteTick?.(e, vis, d)) continue;   // 献上の儀式（2026-12-05）
      if (!e.fallenMet) {
        if (!vis || d > (F.meetRange ?? 7)) continue;
        e.fallenMet = true;
        e.fallenT = F.rememberFirstSec ?? 4;
        const pc = this.p.companions?.[id];
        if (pc) pc.fallenMet = (pc.fallenMet ?? 0) + 1;
        const eb = this.body(e);
        this.speak(e, pick(D.meet));
        this.fx({ type: 'callout', delay: 0.3, x: eb.x, y: this.head(e).y - 90, text: `${C.name}……？`, color: C.ring, size: 24, life: 2.4, wobble: 0.05 });
        this.fx({ type: 'swirl', x: eb.x, y: eb.y - 30, shapes: ['heart'], colors: ['#ff4fa3', C.ring, '#2a0d24'], count: 16, r0: 70, r1: 8, turns: 1.2, life: 1.0, size: [4, 8] });
        this.emit('se', { id: 'warning', gain: 0.7 });
        // いまの仲間：昔の仲間の、変わり果てた姿を見る
        for (const cid of COMPANION_IDS) {
          if (this.companionState()?.[cid]?.status !== 'ACTIVE') continue;
          const a = this.companionUnit(cid);
          if (!a) continue;
          this.companionMemo(cid, 'fallenMet');
          this.later(1.6, () => { if (ex.units.includes(a)) { this.emit('anim', { unit: a, tag: 'panic' }); this.companionSay(a, 'fallenSeen'); } });
        }
        // 主人公の心：見てしまった（我慢が少し揺らぐ）
        const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (F.meetMp ?? 0.05) * (this.fallenHas?.(e, 'meetMul') ? 2 : 1)));
        if (cut > 0) { this.hs.mp -= cut; const hb = this.body(hero); this.fx({ type: 'damage', delay: 0.8, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' }); }
        this.emit('log', 'girlNote', { text: `${C.name}が、そこにいた……すっかり、淫魔の姿になって。昔のことを覚えたまま、責めてくる（我慢 -${cut}）` });
        continue;
      }
      if (!vis) continue;
      e.fallenT = (e.fallenT ?? 0) - dt;
      if (e.fallenT > 0) continue;
      e.fallenT = (F.rememberSec ?? 9) * (0.7 + 0.6 * Math.random());
      // いまの仲間が近くにいれば、誘う（穢れ）。でなければ、昔を思い出しながら、勇者に
      const mate = COMPANION_IDS.map((cid) => (this.companionState()?.[cid]?.status === 'ACTIVE' ? this.companionUnit(cid) : null))
        .find((a) => a && !a.adv.binders.length && chebyshev(a.tx, a.ty, e.tx, e.ty) <= (F.lureRange ?? 3));
      if (mate && Math.random() < 0.5) {
        this.speak(e, pick(D.toCompanion));
        this.companionKegareAdd(mate.adv.companion, (F.lureKegare ?? 2) * (this.fallenHas?.(e, 'lureMul') ? 2 : 1), `堕ちた${C.name}に、誘われた`);
      } else if (d <= (F.rememberRange ?? 4) || this.bound?.binders?.some((b) => b.unit === e)) {
        this.speak(e, pick(D.remember));
        if (this.fallenHas?.(e, 'callName')) this.fallenMpCut?.(F.callMp ?? 0.02, e);   // 昔の呼び方（2026-12-05）
      }
    }
  },

  /** 堕ちた仲間を倒した（killEnemy から）：消えるが、また会いに来る */
  companionFallenKilled(e) {
    if (!e?.fallenCompanion) return;
    const line = ENEMY_DIALOGUE[e.speciesId]?.sys?.killed;
    if (line) this.speak(e, line);
    const pc = this.p.companions?.[e.fallenCompanion];
    if (pc) pc.fallenBeaten = (pc.fallenBeaten ?? 0) + 1;
    this.fallenTributeLost?.(e);   // 抱えていた献上ぶんは、散る（2026-12-05）
    this.emit('log', 'girlNote', { text: `${e.name}は、消えていった……また、会いに来る` });
  },
};
