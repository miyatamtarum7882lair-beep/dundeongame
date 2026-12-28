// File: src/battle/companion/party.js
// 仲間の出入り：冒険の始め・階の始め・さらわれる・助けた・連れて行かれた
import { pickSafe } from '../../core/util.js';
import { COMPANIONS, COMPANION_IDS } from '../../data/companions.js';
import { CB, COMPANION_POWERS } from './common.js';
import { bfsDistances, chebyshev } from '../../dungeon/gridMath.js';

export const companionPartyMethods = {
  /** この冒険の仲間の状態 */
  companionState() {
    return this.save.currentRun.companions ?? null;
  },

  /** 階にいる、その仲間（冒険者のユニット） */
  companionUnit(id) {
    return this.exp?.units?.find((u) => u.kind === 'adventurer' && u.adv?.companion === id) ?? null;
  },

  companionLine(id, key) {
    return pickSafe(COMPANIONS[id]?.lines?.[key]) ?? null;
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
    if (ex.units.includes(e)) this.later(0.5, () => this.speak(e, pickSafe(final
      ? ['この子は、もうわたしのもの♡ ……さよなら、勇者さま', 'ごちそうさま♡ ……この子、夢の奥で、ずっと可愛がってあげる', '追いかけてきても、もう、どこにもいないよ♡', 'この子の最後の声、聞こえた？ ……あなたの名前だったよ♡']
      : ['この子、もらっていくね♡ ……返してほしかったら、追いかけてきて？', 'ふふ、いい子……おうちに連れて帰っちゃお♡', '取り返しに来てね？ ……来られたら、だけど♡', '次の階で待ってるね♡ ……それまで、この子がもつかな？', '勇者さまの仲間、ちょっと借りてくね♡ ……返すころには、別の子かも'])));
    // 心が揺れる：我慢が削られる
    const shock = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (CB(this).shockMp ?? 0.1) * this.defMul({ soft: true })));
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
    const spot = pickSafe(cands);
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
        Object.assign(p.companions[id], { lost: true, join: false, fallen: true, lastWords: s.lastLine ?? pickSafe(COMPANIONS[id].lines.abducted) ?? null, lostBy: s.byName ?? null, memo: null });   // 戻らなかった：夢の奥で堕ちて、あとの冒険に出てくる（2026-12-04）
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

  // ================= 仲間の絶頂（2026-12-03） =================
  /** その仲間の、いまのレベル（この冒険のあいだ。はじめは startLevel） */
  companionLevel(id) {
    return Math.max(1, Math.round(this.companionState()?.[id]?.level ?? CB(this).startLevel ?? 3000));
  },

  // ================= 2026-12-04：仲間の日々（帰ってからの会話の種・しぐさ・スキンシップ・見ている目） =================
  /** この冒険で、仲間が見たこと・されたこと（companionsSettle が、拠点での会話に残す） */
  companionMemo(id, key, n = 1) {
    const s = this.companionState()?.[id];
    if (!s) return;
    s.memo ??= {};
    s.memo[key] = (s.memo[key] ?? 0) + n;
  }
};
