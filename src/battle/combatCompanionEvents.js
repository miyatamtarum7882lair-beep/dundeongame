// File: src/battle/combatCompanionEvents.js
// 仲間のイベント（2026-12-05）：背徳感を煽る。主人公は話さない。数値は balance.companions.events、台詞は data/dialogue/companionEvents.js
//   1 野営の夜：焚き火で休む。寝言に穢れがもれ、穢れの濃い子は眠った勇者さまにふれてくる。夜中、女の子が、となりの仲間を吸いに来る
//   4 再会の罠：救出した子の穢れが濃いと、からだが勝手に勇者さまを抱きとめる（さらった子の教えこみ）。そのあいだに、女の子が寄ってくる
//   6 献上を見せつけられる：堕ちた仲間が、主のサキュバスに、勇者さまの経験値を捧げている。止めに入る（ふたりがかり）か、目が離せない（見ているだけで吸われ、捧げられる）
//   （10 仲間どうしの会話・13 告解は、拠点の画面：ui/companionView.js）
//   技の段：穢れで、加護・魔法・気合いが「ふれながら（甘い）」「堕ちかけ」に変わる。捕まった勇者さまの気持ちを、堕ちかけの子が代わりに囁く（balance.companions.castTiers）
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { COMPANIONS, COMPANION_IDS } from '../data/companions.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { CAMP_LINES, RAIDER_LINES, CLING_LINES, CLING_CAPTOR_LINES, RITE_LINES, RITE_WATCHER_LINES, CAST_LINES, CAST_WATCH_LINES } from '../data/dialogue/companionEvents.js';
import { MISTRESS_LINES } from '../data/dialogue/fallenCompanions.js';
import { expNeeded } from './damage.js';
import { pickSafe } from '../core/util.js';

const EV = (c) => c.B.companions?.events ?? {};
const BUFF_WORD = { priest: '加護', mage: '魔法', monk: '気合い' };
const tierOf = (k) => (k >= 60 ? 'lewd' : k >= 30 ? 'mid' : 'pure');

export const companionEventMethods = {
  /** いま一緒にいる（捕まっていない）仲間のユニット */
  companionsAwake() {
    return COMPANION_IDS.map((id) => (this.companionState()?.[id]?.status === 'ACTIVE' ? this.companionUnit(id) : null))
      .filter((a) => a && !a.adv.binders.length);
  },

  // ================= 技の段（2026-12-05）：穢れで、技が甘く・堕ちかけに =================
  /** 'pure' | 'sweet' | 'lewd' */
  companionCastTier(id) {
    const T = this.B.companions?.castTiers ?? {};
    const k = this.companionKegareOf(id);
    return k >= (T.lewdAt ?? 80) ? 'lewd' : k >= (T.sweetAt ?? 40) ? 'sweet' : 'pure';
  },
  /** その段の技のバフ id（priestWard → priestWardSweet / priestWardLewd） */
  companionCastBuffId(id, tier = this.companionCastTier(id)) {
    const base = COMPANIONS[id]?.buff;
    return tier === 'pure' ? base : `${base}${tier === 'sweet' ? 'Sweet' : 'Lewd'}`;
  },
  /** 甘い・堕ちかけの技：勇者さまにふれてかける。我慢が少し戻る／削れる・その子の穢れ・見ていた女の子が寄ってくる。companionCast から（fx の遅れ d） */
  companionCastTouch(a, tier, d = 0) {
    if (tier === 'pure') return null;
    const ex = this.exp;
    const hero = ex.hero;
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    const T = this.B.companions?.castTiers ?? {};
    const R = T[id]?.[tier] ?? {};
    // ふれる距離まで、寄ってくる（主人公は動かない）
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) ex.stepTowardUnit?.(a, hero);
    a.setDir?.(Math.sign(hero.tx - a.tx), Math.sign(hero.ty - a.ty));
    this.emit('anim', { unit: a, tag: 'skinship', delay: d });
    const mpd = Math.round(this.hs.maxMp * Math.abs(R.mp ?? 0)) * Math.sign(R.mp ?? 0);
    const got = mpd > 0 ? Math.min(mpd, this.hs.maxMp - this.hs.mp) : -Math.min(-mpd, this.hs.mp);
    this.hs.mp += got;
    const vis = ex.map.isVisible(a.tx, a.ty);
    if (vis) {
      const ab = this.body(a);
      const hb = this.body(hero);
      const mid = { x: (ab.x + hb.x) / 2, y: (ab.y + hb.y) / 2 - 52 };
      const shapes = id === 'mage' && tier === 'lewd' ? ['lips', 'heart'] : tier === 'lewd' ? ['heart', 'heartLine'] : ['heart', 'petal'];
      this.fx({ type: 'burst', delay: d + 0.25, x: mid.x, y: mid.y, shapes, colors: [C.ring, '#ff7ab8', '#ffd6ec', '#ffffff'], count: tier === 'lewd' ? 18 : 12, speed: [40, 120], size: [3, 8], life: 0.9, gravity: -50 });
      if (got) this.fx({ type: 'damage', delay: d + 0.7, x: hb.x + 30, y: this.head(hero).y - 6, text: `我慢 ${got > 0 ? '+' : '-'}${Math.abs(got)}`, style: got > 0 ? 'heal' : 'mp' });
      this.emit('se', { id: tier === 'lewd' && id === 'mage' ? 'kissAir' : 'heartPop', delay: d + 0.2, tx: a.tx, ty: a.ty, gain: 0.8 });
    }
    this.companionKegareAdd(id, R.kegare ?? 1, tier === 'lewd' ? `${BUFF_WORD[id]}を、甘くかけた` : `ふれながら、${BUFF_WORD[id]}をかけた`);
    // 見ていた女の子：見せつけられて、寄ってくる
    const seen = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.boss && !u.riteHold && chebyshev(u.tx, u.ty, a.tx, a.ty) <= (T.lureRange ?? 6) && ex.map.isVisible(u.tx, u.ty));
    for (const u of seen) u.lured = true;
    if (seen.length) {
      const w = seen[0];
      this.later(d + 1.6, () => { if (ex.units.includes(w)) this.speak(w, pickSafe(CAST_WATCH_LINES)); });
    }
    return { got, seen: seen.length };
  },
  /** 堕ちかけの囁き：勇者さまが捕まっているとき、そばの穢れの濃い子が、勇者さまの気持ちを代わりに囁く（companionTurn から。囁いたら true） */
  companionWhisper(a) {
    const W = this.B.companions?.castTiers?.whisper ?? {};
    const bound = this.bound;
    const ex = this.exp;
    const hero = ex.hero;
    const id = a?.adv?.companion;
    if (!bound || !id || this.defeated || this.companionKegareOf(id) < (W.at ?? 60)) return false;
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > (W.range ?? 3)) return false;
    const s = this.companionState()?.[id];
    const turn = ex.turnCount ?? 0;
    if (!s || turn - (s.whisperT ?? -99) < (W.every ?? 4) || (bound.whispers ?? 0) >= (W.maxPerBind ?? 3)) return false;
    s.whisperT = turn;
    bound.whispers = (bound.whispers ?? 0) + 1;
    const cut = Math.min(this.hs.mp, Math.round(this.hs.maxMp * (W.mp ?? 0.03) * this.defMul({ soft: true })));
    this.hs.mp -= cut;
    const binders = (bound.binders ?? []).map((b) => b.unit).filter((u) => u && u.hp > 0);
    for (const u of binders) u.girlBoost = (u.girlBoost ?? 1) * (W.boost ?? 1.05);
    a.setDir?.(Math.sign(hero.tx - a.tx), Math.sign(hero.ty - a.ty));
    this.emit('anim', { unit: a, tag: 'gesture_lewd' });
    const line = pickSafe(CAST_LINES[id]?.whisper);
    if (line) this.speak(a, line, { bubble: ex.map.isVisible(a.tx, a.ty) });
    if (ex.map.isVisible(a.tx, a.ty)) {
      const ab = this.body(a);
      const hb = this.body(hero);
      this.fx({ type: 'flow', delay: 0.2, from: { x: ab.x, y: ab.y - 44 }, to: { x: ab.x + (hb.x - ab.x) * 0.6, y: ab.y - 54 + (hb.y - ab.y) * 0.6 }, shapes: ['heartLine', 'heart'], colors: [COMPANIONS[id].ring, '#ff7ab8', '#ffd6ec'], count: 7, size: [3, 6], life: 0.9, arc: 16 });
      if (cut > 0) this.fx({ type: 'damage', delay: 0.6, x: hb.x + 30, y: this.head(hero).y - 6, text: `我慢 -${cut}`, style: 'mp' });
      this.emit('se', { id: 'heartPop', delay: 0.15, tx: a.tx, ty: a.ty, gain: 0.5 });
    }
    this.companionKegareAdd(id, W.kegare ?? 1, '捕まった勇者さまの気持ちを、代わりに囁いた');
    this.emit('log', 'girlNote', { text: `${COMPANIONS[id].name}が、勇者さまの気持ちを代わりに囁いた${cut > 0 ? `（我慢 -${cut}` : '（'}・吸っている子の吸う量 ×${(W.boost ?? 1.05).toFixed(2)}）` });
    return true;
  },
  companionKegareOf(id) {
    return this.p.companions?.[id]?.kegare ?? 0;
  },

  // ================= 1 野営の夜 =================
  /** 階の始まり：焚き火が 1 つ（仲間がいる階で） */
  campSetup() {
    const E = EV(this).camp ?? {};
    const ex = this.exp;
    const run = this.save.currentRun;
    if (ex.arena || ex.base || !ex.hero) return null;
    if ((run.floor ?? 1) < (E.minFloor ?? 2) || (run.campUsed ?? 0) >= (E.perRun ?? 1)) return null;
    if (!this.companionsAwake().length || Math.random() >= (E.chance ?? 0.35)) return null;
    const [lo, hi] = E.dist ?? [5, 14];
    const hero = ex.hero;
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
    const cands = [];
    for (let y = 1; y < ex.map.h - 1; y++) for (let x = 1; x < ex.map.w - 1; x++) {
      const d = dist[y * ex.map.w + x];
      if (d < lo || d > hi || !ex.walk(x, y) || ex.unitAt(x, y) || ex.specialTiles?.some((t) => t.x === x && t.y === y)) continue;
      let open = 0;   // 部屋の中（まわりが開けている）
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (ex.walk(x + dx, y + dy)) open += 1;
      if (open >= 8) cands.push({ x, y });
    }
    const spot = pickSafe(cands);
    if (!spot) return null;
    const u = ex.spawn({ kind: 'prop', speciesId: 'camp', name: '野営の焚き火', spriteId: null, color: '#ffb36b' }, spot.x, spot.y);
    u.prop = { kind: 'camp', camp: true, x: spot.x, y: spot.y };
    this.emit('log', 'girlNote', { text: 'この階に、野営できそうな焚き火がある……（仲間と休める。女の子の気配がないときだけ）' });
    return u;
  },

  /** 休めるか（女の子が見えていない・捕まっていない）。休めなければ、知らせて false */
  campCanRest() {
    const E = EV(this).camp ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    const near = ex.units.some((u) => u.kind === 'enemy' && u.hp > 0 && !u.dormant && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (E.enemyRange ?? 6) && ex.map.isVisible(u.tx, u.ty));
    if (!this.bound && !this.choice && !near) return true;
    const hb = this.body(hero);
    this.fx({ type: 'callout', se: ['uiDeny', 0.9], x: hb.x, y: this.head(hero).y - 70, text: 'まだ、休めない……女の子の気配がする', color: '#d9c8e0', size: 18, life: 1.6, rise: 10 });
    return false;
  },

  /** 焚き火で休む（主人公が焚き火にぶつかった） */
  campRest(u) {
    const E = EV(this).camp ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    const run = this.save.currentRun;
    run.campUsed = (run.campUsed ?? 0) + 1;
    ex.units = ex.units.filter((x) => x !== u);
    const mates = this.companionsAwake();
    // 寄りそって眠る
    for (const a of mates) {
      if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) { const p = ex.freeNear(hero.tx, hero.ty); if (p) { a.moveTo(p.x, p.y); a.fromX = a.tx; a.fromY = a.ty; } }
      this.emit('anim', { unit: a, tag: 'down' });
    }
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#12061c', alpha: 0.5, mode: 'edge', life: 5.5, inSec: 0.8 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '焚き火のそばで、野営する……', color: '#ffb36b', size: 22, life: 2.4, wobble: 0.03 });
    this.emit('se', { id: 'holyChime', gain: 0.4 });
    // 寝言：穢れがもれる
    let t = 1.4;
    for (const a of mates) {
      const id = a.adv.companion;
      const k = this.companionKegareOf(id);
      const line = pickSafe(CAMP_LINES[id]?.sleep?.[tierOf(k)]);
      this.later(t, () => { if (ex.units.includes(a)) this.speak(a, line); });
      if (k >= 30) this.later(t + 0.2, () => this.emit('log', 'girlNote', { text: `${COMPANIONS[id].name}の寝言……夢の中まで、あの子たちのことが、もれている` }));
      t += 2.4;
    }
    // 穢れの濃い子は、眠った勇者さまにふれてくる（眠ったふりを、してしまう）
    let mpMul = 1;
    const toucher = mates.filter((a) => this.companionKegareOf(a.adv.companion) >= (E.touchAt ?? 50)).sort((p, q) => this.companionKegareOf(q.adv.companion) - this.companionKegareOf(p.adv.companion))[0];
    if (toucher) {
      const id = toucher.adv.companion;
      mpMul = E.touchMpMul ?? 0.6;
      this.companionKegareAdd(id, E.touchKegare ?? 3, '眠った勇者さまに、ふれてしまった');
      this.later(t, () => {
        if (!ex.units.includes(toucher)) return;
        this.speak(toucher, pickSafe(CAMP_LINES[id]?.touch));
        const b = this.body(hero);
        this.fx({ type: 'swirl', x: b.x, y: b.y - 30, shapes: ['heart'], colors: [COMPANIONS[id].ring, '#ff4fa3', '#ffd6ec'], count: 12, r0: 50, r1: 8, turns: 1, life: 1.0, size: [4, 7] });
        this.emit('se', { id: 'heartPop', tx: hero.tx, ty: hero.ty, gain: 0.5 });
      });
      this.later(t + 1.6, () => this.emit('log', 'girlNote', { text: `……眠ったふりを、してしまった。${COMPANIONS[id].name}の手が、ずっと離れなかった（休みが浅い・${COMPANIONS[id].name}の穢れ +${E.touchKegare ?? 3}）` }));
      t += 2.6;
    }
    // 我慢が戻る
    const gain = Math.min(this.hs.maxMp - this.hs.mp, Math.round(this.hs.maxMp * (E.mp ?? 0.4) * mpMul));
    if (gain > 0) { this.hs.mp += gain; this.fx({ type: 'damage', delay: 1.0, x: hb.x, y: this.head(hero).y - 30, text: `我慢 +${gain}`, style: 'heal' }); }
    // 夜の訪問者：となりで眠る仲間を、吸いに来る
    const avg = mates.length ? mates.reduce((s, a) => s + this.companionKegareOf(a.adv.companion), 0) / mates.length : 0;
    const raidChance = (E.raidBase ?? 0.3) + avg * (E.raidPerKegare ?? 0.004);
    if (mates.length && Math.random() < raidChance) this.campRaid(mates, t);
    this.emit('log', 'girlNote', { text: `仲間と、焚き火のそばで休んだ（我慢 +${Math.max(0, gain)}）` });
    this.emit('persist');
  },

  /** 夜の訪問者：いちばん穢れた仲間のとなりに、女の子が忍び寄る。勇者さまは、眠っていて起きられない */
  campRaid(mates, t = 0) {
    const E = EV(this).camp ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    const a = [...mates].sort((p, q) => this.companionKegareOf(q.adv.companion) - this.companionKegareOf(p.adv.companion))[0];
    const raider = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.boss && !u.npcHold && !u.fallenCompanion && !u.riteHold && u.decoyOf == null)
      .sort((p, q) => chebyshev(p.tx, p.ty, a.tx, a.ty) - chebyshev(q.tx, q.ty, a.tx, a.ty))[0];
    if (!raider) return null;
    const spot = ex.freeNear(a.tx, a.ty);
    if (!spot) return null;
    raider.moveTo(spot.x, spot.y);
    raider.fromX = raider.tx;
    raider.fromY = raider.ty;
    raider.noticed = true;
    this.adventurerBind(raider, a, { force: true });
    this.handleEvents(this.conditions.addStatus('pinned', E.sleepTurns ?? 2), raider, null);
    const id = a.adv.companion;
    const C = COMPANIONS[id];
    this.later(t + 0.4, () => { if (ex.units.includes(raider)) this.speak(raider, pickSafe(RAIDER_LINES)); });
    this.later(t + 2.0, () => { if (ex.units.includes(a)) this.speak(a, pickSafe(CAMP_LINES[id]?.raided)); });
    this.later(t + 2.4, () => {
      const hb = this.body(hero);
      this.emit('se', { id: 'companionPeril', gain: 1, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `夜中……となりで、${C.name}が……`, color: C.ring, size: 22, life: 2.6, wobble: 0.05 });
    });
    this.emit('log', 'girlNote', { text: `夜中、${raider.name}が忍び寄って、となりで眠る${C.name}を吸いはじめた……勇者さまは、眠っていて起きられない（${E.sleepTurns ?? 2} ターン）` });
    return raider;
  },

  // ================= 4 再会の罠 =================
  /** 救出した（companionRescued から）：穢れが濃いと、からだに教えこみが残っている */
  companionClingArm(id) {
    const E = EV(this).cling ?? {};
    const k = this.companionKegareOf(id);
    const s = this.companionState()?.[id];
    if (!s || k < (E.at ?? 40)) return false;
    if (Math.random() >= (E.chance ?? 0.3) + (k - (E.at ?? 40)) * (E.perKegare ?? 0.008)) return false;
    s.clingTrap = true;
    return true;
  },

  /** 仲間の番のはじめ：教えこみが残っていれば、勇者さまのもとへ駆け寄って、抱きとめる。この番を使ったら true */
  companionClingCheck(a) {
    const id = a.adv.companion;
    const s = this.companionState()?.[id];
    if (!s?.clingTrap) return false;
    const E = EV(this).cling ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) { ex.stepTowardUnit(a, hero); return true; }   // うれしそうに駆け寄ってくる
    s.clingTrap = false;
    const C = COMPANIONS[id];
    this.handleEvents(this.conditions.addStatus('pinned', E.pinTurns ?? 2), null, null);
    const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (E.mp ?? 0.08) * this.defMul()));
    if (cut > 0) this.hs.mp -= cut;
    this.companionKegareAdd(id, E.kegare ?? 4, '勇者さまを、抱きとめてしまった');
    this.emit('anim', { unit: a, tag: 'skinship' });
    const hb = this.body(hero);
    this.speak(a, pickSafe(CLING_LINES[id]));
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: [C.ring, '#ff4fa3', '#2a0d24'], count: 18, r0: 70, r1: 10, turns: 1.3, life: 1.2, size: [4, 8] });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 120, text: `${C.name}に抱きとめられて、動けない……`, color: C.ring, size: 21, life: 2.4, wobble: 0.05 });
    if (cut > 0) this.fx({ type: 'damage', delay: 0.8, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' });
    this.emit('se', { id: 'warning', gain: 0.6 });
    // 近くの子が、寄ってくる（さらった子の教えどおり）
    const near = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (E.callRange ?? 8));
    for (const u of near) u.lured = true;
    const caller = near.sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty))[0];
    if (caller) this.later(1.8, () => { if (ex.units.includes(caller)) this.speak(caller, pickSafe(CLING_CAPTOR_LINES)); });
    this.emit('log', 'girlNote', { text: `${C.name}に、抱きとめられた……救ったはずの子の腕が、ほどけない。からだに、さらった子の教えこみが残っていた（${E.pinTurns ?? 2} ターン動けない・我慢 -${cut}・まわりの子が寄ってくる）` });
    return true;
  },

  // ================= 6 献上を見せつけられる =================
  /** 堕ちた子が出たとき（companionFallenFloor から）：主のそばで、献上の儀式をしている */
  fallenRiteSetup(e) {
    const E = EV(this).rite ?? {};
    if (Math.random() >= (E.chance ?? 0.5)) return false;
    const ex = this.exp;
    const m = this.fallenMistress?.(e);
    if (!m) return false;
    const spot = ex.freeNear(m.tx, m.ty);
    if (!spot) return false;
    e.moveTo(spot.x, spot.y);
    e.fromX = e.tx;
    e.fromY = e.ty;
    e.riteHold = true;
    m.riteHold = true;
    e.lured = false;
    m.lured = false;
    e.fallenRite = { state: 'wait', m };
    return true;
  },

  /** 予告の札：儀式の最中 */
  riteIntent(e) {
    if (!e?.riteHold) return null;
    return { kind: 'idle', label: '献上の儀式の最中', sub: '勇者さまの経験値を、捧げている……（近づくと、気づかれる）' };
  },

  /** リアルタイム（companionFallenTick から）：見えるところまで来たら、儀式を見せつける。処理したら true */
  fallenRiteTick(e, vis, d) {
    const r = e.fallenRite;
    if (!r || r.state !== 'wait') return false;
    const E = EV(this).rite ?? {};
    if (!vis || d > (E.range ?? 6) || this.bound || this.choice) return true;
    const m = r.m;
    const ex = this.exp;
    if (!ex.units.includes(m) || m.hp <= 0) { this.fallenRiteEnd(e); return false; }
    this.fallenRitePending = { name: COMPANIONS[e.fallenCompanion].name };
    const ok = this.offerChoice(m, 'fallenRite', (res) => this.fallenRiteAnswer(e, m, res));
    if (!ok) { this.fallenRitePending = null; return true; }
    r.state = 'choice';
    e.fallenMet = true;
    e.fallenT = 6;
    const pc = this.p.companions?.[e.fallenCompanion];
    if (pc) pc.fallenMet = (pc.fallenMet ?? 0) + 1;
    const eb = this.body(e);
    const mb = this.body(m);
    this.speak(e, pickSafe(ENEMY_DIALOGUE[e.speciesId]?.sys?.offer));
    this.fx({ type: 'beam', from: { x: eb.x, y: eb.y - 40 }, to: { x: mb.x, y: mb.y - 40 }, color: '#ff4fa3', width: 12, life: 2.4 });
    this.fx({ type: 'swirl', x: mb.x, y: mb.y - 30, shapes: ['heart'], colors: ['#ff4fa3', '#2a0d24', '#ffd6ec'], count: 20, r0: 80, r1: 6, turns: 1.6, life: 2.0, size: [4, 9] });
    // いまの仲間も、見てしまう
    for (const a of this.companionsAwake()) {
      const cid = a.adv.companion;
      this.companionMemo(cid, 'fallenMet');
      this.later(1.2, () => { if (ex.units.includes(a)) { this.emit('anim', { unit: a, tag: 'panic' }); this.speak(a, pickSafe(RITE_WATCHER_LINES[cid])); } });
    }
    this.emit('log', 'girlNote', { text: `堕ちた${COMPANIONS[e.fallenCompanion].name}が、${m.name}に、勇者さまの経験値を捧げている……` });
    return true;
  },

  fallenRiteEnd(e) {
    const m = e.fallenRite?.m;
    e.riteHold = false;
    if (m) m.riteHold = false;
    if (e.fallenRite) e.fallenRite.state = 'done';
  },

  /** 選択の結果：止めに入る（ふたりがかり）・目が離せない（見ているだけで吸われ、捧げられる） */
  fallenRiteAnswer(e, m, { answer }) {
    const E = EV(this).rite ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    this.fallenRitePending = null;
    this.fallenRiteEnd(e);
    const C = COMPANIONS[e.fallenCompanion];
    if (answer === 'resist') {
      for (const u of [e, m]) { u.lured = true; u.ambushPounce = true; u.noticed = true; }
      m.girlBoost = (m.girlBoost ?? 1) * (E.interruptBoost ?? 1.2);
      this.later(0.4, () => { if (ex.units.includes(m)) this.speak(m, pickSafe(RITE_LINES.interrupt)); });
      this.emit('log', 'girlNote', { text: `儀式を止めに入った……${m.name}と、堕ちた${C.name}が、ふたりがかりで捕まえに来る` });
      return;
    }
    const turns = E.watchTurns ?? 3;
    this.handleEvents(this.conditions.addStatus('pinned', turns), m, null);
    const hb = this.body(hero);
    this.emit('se', { id: 'companionPeril', gain: 1, params: { k: 0.9 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `目が、離せない……（${turns} ターン）`, color: '#ff7ab8', size: 21, life: 2.4, wobble: 0.04 });
    for (let i = 0; i < turns; i++) {
      this.later(0.9 + i * 1.7, () => {
        if (!ex.units.includes(e) || !ex.units.includes(m) || this.defeated) return;
        const amount = Math.round(expNeeded(this.hs.level ?? 1, this.B) * (E.expPct ?? 0.12));
        this.gainDrainExperience(e, amount);   // 見ているだけで、吸われていく（献上ぶんに貯まる）
        const cut = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (E.mp ?? 0.04) * this.defMul({ soft: true })));
        if (cut > 0) { this.hs.mp -= cut; const b = this.body(hero); this.fx({ type: 'damage', delay: 0.2, x: b.x, y: this.head(hero).y - 30, text: `我慢 -${cut}`, style: 'mp' }); }
        this.speak(i % 2 ? m : e, i % 2 ? pickSafe(MISTRESS_LINES.toHero) : pickSafe(RITE_LINES.watch));
        this.fallenOffer?.(e, m);   // そのまま、捧げられる
      });
    }
    this.later(1.2 + turns * 1.7, () => {
      for (const u of [e, m]) if (ex.units.includes(u)) { u.lured = true; u.noticed = true; }
      if (ex.units.includes(m)) this.speak(m, pickSafe(RITE_LINES.watched));
    });
    for (const a of this.companionsAwake()) this.companionKegareAdd(a.adv.companion, E.kegare ?? 4, '勇者さまが、献上を黙って見ていた');
    this.emit('log', 'girlNote', { text: `止めに入れなかった……見ているあいだ、勇者さまの経験値は、堕ちた${C.name}の手で、${m.name}に捧げられていく（${turns} ターン動けない）` });
  }
};
