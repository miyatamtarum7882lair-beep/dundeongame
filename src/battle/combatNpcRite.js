// File: src/battle/combatNpcRite.js
// 捧げの儀式（2026-12-04。数値は balance.npcRite）：捕まった NPC（冒険者・仲間）が、祭壇や泉へ連れていかれて捧げられる
//   ① 連れていく（drag）：冒険者を捕まえた子は chance で、近くの祭壇・泉へ向かう（敵の番ごとに引きずる。仲間は companionDrag が同じ道を使う）
//      行き先は、連れていかれはじめた瞬間から地図とミニマップに印が出る（ui/npcRiteMarks.js）。デメリットが大きいかわりに、場所は分かる
//   ② 儀式（rite）：着くと turns ターンの儀式。そのあいだは吸われ方が速い（drainMul）。吸っている子を叩いて放させれば、儀式は途切れる
//   ③ 捧げられた（complete）：冒険者はその場で吸収され（その子は完全体）、仲間は「捧げの絶頂」（Lv −companionLoss。Lv1 になったら、さらわれる。2026-12-06）。階の子みんなのウェブが大きく進み、
//      主人公にもその部位の弱さが刻まれ、我慢が削られる。
//   ④ 飢えた祭壇（hunger）：捧げ終わった場所は、hungerTurns ターンのあいだ次の捧げものを待っている。
//      儀式が終わった瞬間にそばにいた（間に合わなかった）・あとから近づくと、主人公がその場所で捧げられる（combatCarryDest.carryDestAct）
//   状態：unit.adv.rite = { phase: 'drag' | 'rite', dest: { kind, x, y, attr, altar, spot }, by, left, total }／this.riteHunger = { map, list }
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { hasCharmAttr } from '../data/charmAttrs.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';

const NR = (c) => c.B.npcRite ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

const LINES = {
  drag: ['ねえ、いいところに連れてってあげる♡', 'みんなの祭壇に、捧げちゃお♡', 'ほら歩いて？ ……捧げものは、自分の足で行くの', '勇者さま、見てる？ この人、捧げちゃうね♡'],
  rite: ['さあ、捧げの時間♡ ……止めに来ないの？', 'ほら、祭壇が飲みたがってる♡', 'あと少しで、ぜんぶ捧げられちゃうよ？', '間に合うかな、勇者さま♡'],
  done: ['ごちそうさま♡ ……祭壇も、わたしたちも、いっぱい', '捧げ終わっちゃった♡ ……次は、だれにしよっか', 'ふふ、遅かったね♡ ……次は、あなたの番', '見てたよね？ ……捧げものって、こうなるの♡', '祭壇、よろこんでる♡ ……ねえ、あなたの分も、空いてるよ'],
  snare: ['あーあ、来ちゃった♡ ……次の捧げものは、あなた', 'ちょうどよかった♡ 祭壇が、まだ足りないって', 'いらっしゃい♡ ……空いてるよ、あなたの場所', '自分から来てくれたの？ ……いい子♡ そのまま、祭壇まで', '助けに来たつもりだった？ ……ふふ、捧げものが増えただけ♡']
};
const PLEA = ['だ、だれか……連れていかれる……！', 'あそこは、いやだ……っ！', '頼む、止めてくれ……！', '祭壇に……捧げられる……！'];

export const npcRiteMethods = {
  /** 行き先の名前と色 */
  riteLook(dest) {
    if (dest?.kind === 'altar') { const L = this.altarLook?.(dest.attr); return { label: L?.label ?? '祭壇', color: L?.color ?? '#ff4fa3' }; }
    if (dest?.kind === 'cauldron') return { label: '魔女の大釜', color: '#9b6bff' };
    return { label: '捧げの泉', color: '#ff7ab8' };
  },

  /** 連れていく先：その子の部位の祭壇・泉（近いもの。無ければ null） */
  riteDest(e) {
    const ex = this.exp;
    const range = NR(this).destRange ?? 16;
    const out = [];
    for (const al of this.partAltars?.() ?? []) out.push({ kind: 'altar', x: al.x, y: al.y, attr: al.attr, altar: al, mine: hasCharmAttr(e.speciesId, al.attr) });
    const f = this.fountain?.();
    if (f) out.push({ kind: 'fountain', x: f.x, y: f.y, mine: true });
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y) || out.some((d) => d.x === x && d.y === y), e.tx, e.ty);
    const dOf = (d) => dist[d.y * ex.map.w + d.x] ?? -1;
    return out.filter((d) => dOf(d) >= 0 && dOf(d) <= range).sort((p, q) => (q.mine - p.mine) || dOf(p) - dOf(q))[0] ?? null;
  },

  /** 捕まえた瞬間（adventurerBind から）：chance で、祭壇・泉へ連れていくと決める */
  npcRiteRoll(e, a) {
    const C = NR(this);
    const st = a.adv;
    if (!C.chance || st.rite || st.companion || st.rescue || e.boss || e.decoyOf != null) return false;
    if (Math.random() >= C.chance) return false;
    const dest = this.riteDest(e);
    if (!dest) return false;
    this.npcRiteMark(e, a, dest);
    return true;
  },

  /** 連れていかれはじめた：地図に印・知らせ */
  /** 儀式のターン数（仲間は短い。2026-12-06） */
  riteTurnsFor(a) {
    const C = NR(this);
    return a.adv?.companion ? C.companionTurns ?? 12 : C.turns ?? 6;
  },

  npcRiteMark(e, a, dest) {
    const st = a.adv;
    st.rite = { phase: 'drag', dest, by: e, left: 0, total: this.riteTurnsFor(a) };
    const L = this.riteLook(dest);
    const what = st.companion ? `捧げられると、${a.name}は「捧げの絶頂」でレベルが ${NR(this).companionLoss ?? 1500} 下がり（Lv1 になると、さらわれる）、女の子たちが大きく育つ` : '捧げられると、女の子たちが大きく育ち、主人公にも弱さが刻まれる';
    this.emit('log', 'girlNote', { text: `${e.name}が、${a.name}を${L.label}へ連れていこうとしている……着くと捧げの儀式（${st.rite.total} ターン）。${what}。行き先は地図に印（${e.name}を叩けば放す）` });
    this.emit('se', { id: 'npcRiteBell', tx: dest.x, ty: dest.y, gain: 0.55, params: { k: 0 } });
    if (!this.exp.map.isVisible(a.tx, a.ty)) return;
    const ab = this.body(a);
    this.fx({ type: 'callout', delay: 0.6, x: ab.x, y: this.head(a).y - 120, text: `${L.label}へ、連れていかれる……！`, color: L.color, size: 20, life: 2.2, wobble: 0.05 });
    const dp = this.spot(dest.x, dest.y, 10);
    this.fx({ type: 'flow', delay: 0.4, from: { x: ab.x, y: ab.y - 30 }, to: dp, shapes: ['heart', 'dot'], colors: [L.color, '#ffffff'], count: 14, size: [3, 7], life: 0.7, arc: 60, glow: true });
    this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, pick(LINES.drag)); });
  },

  /** 1 歩引きずる（dest があれば近づく・無ければ主人公から離れる）。動いたら true。仲間の companionDrag も使う */
  npcDragStep(e, a, dest) {
    const ex = this.exp;
    const hero = ex.hero;
    const ox = dest ? dest.x : hero.tx;
    const oy = dest ? dest.y : hero.ty;
    const dist = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y) || (x === ox && y === oy), ox, oy);
    const hd = (x, y) => (dest ? -(dist[y * ex.map.w + x] ?? 9999) : dist[y * ex.map.w + x] ?? -1);   // 行き先へは近づく・主人公からは離れる
    const cur = hd(e.tx, e.ty);   // 吸っている子が先に立って（捕まった子は、あとから引きずられる）
    const cands = [];
    for (const [ux, uy] of [[e.tx, e.ty], [a.tx, a.ty]]) for (const [dx, dy] of D8) {
      const p = { x: ux + dx, y: uy + dy };
      if (chebyshev(p.x, p.y, e.tx, e.ty) !== 1 || !ex.walk(p.x, p.y) || ex.unitAt(p.x, p.y) || (dist[p.y * ex.map.w + p.x] ?? -1) < 0 || hd(p.x, p.y) <= cur) continue;
      // 2026-12-09：段差：吸っている子は段・梯子からしか上れない。捕まった子も、あとから同じ所を通れて、離れても触れ合える高さ
      if (!climbOk(ex.map, e.tx, e.ty, p.x, p.y)) continue;
      if (chebyshev(p.x, p.y, a.tx, a.ty) > 1 ? !climbOk(ex.map, a.tx, a.ty, e.tx, e.ty) || !reachOk(ex.map, p.x, p.y, e.tx, e.ty) : !reachOk(ex.map, p.x, p.y, a.tx, a.ty)) continue;
      cands.push(p);
    }
    const to = cands.sort((p, q) => hd(q.x, q.y) - hd(p.x, p.y))[0];
    if (!to) return false;
    const ex0 = e.tx;
    const ey0 = e.ty;
    e.moveTo(to.x, to.y);
    ex.emit('unitStep', e);
    if (chebyshev(e.tx, e.ty, a.tx, a.ty) > 1) { a.moveTo(ex0, ey0); ex.emit('unitStep', a); }   // 引きずられる
    e.setDir?.(a.tx - e.tx, a.ty - e.ty);
    this.pruneStaleIntents?.();   // 引きずって離れた子の、こすり合わせの予告を消す（2026-12-08）
    return true;
  },

  /** 敵の番（exploration.huntAdventurer から）：冒険者を、行き先へ引きずる。着いたら儀式 */
  npcRiteDrag(e, a) {
    const st = a.adv;
    const r = st.rite;
    if (!r || r.phase !== 'drag' || r.by !== e) return false;
    const dest = r.dest;
    if (chebyshev(a.tx, a.ty, dest.x, dest.y) <= 1 || chebyshev(e.tx, e.ty, dest.x, dest.y) <= 1) { this.npcRiteBegin(e, a, dest); return false; }
    if (Math.random() >= (NR(this).dragChance ?? 0.85)) return false;
    const moved = this.npcDragStep(e, a, dest);
    if (moved && this.exp.map.isVisible(a.tx, a.ty)) {
      this.emit('se', { id: 'heelStep', tx: e.tx, ty: e.ty, gain: 0.6 });
      if (Math.random() < 0.3) this.speak(a, pick(PLEA));
    }
    if (moved && (chebyshev(a.tx, a.ty, dest.x, dest.y) <= 1 || chebyshev(e.tx, e.ty, dest.x, dest.y) <= 1)) this.npcRiteBegin(e, a, dest);
    return moved;
  },

  /** 着いた：儀式の始まり（仲間は companionOffered からも） */
  npcRiteBegin(e, a, dest) {
    const C = NR(this);
    const st = a.adv;
    if (st.rite?.phase === 'rite') return;
    const n = this.riteTurnsFor(a);
    st.rite = { phase: 'rite', dest, by: e, left: n, total: n };
    const L = this.riteLook(dest);
    this.emit('log', 'girlNote', { text: `捧げの儀式：${a.name}が、${L.label}で捧げられはじめた（あと ${st.rite.left} ターン。${st.companion ? `そのあいだ、レベルが速く吸われる。終わると「捧げの絶頂」で Lv −${C.companionLoss ?? 1500}（Lv1 でさらわれる）。` : ''}${e.name}を叩いて放させれば止まる。間に合わずにそばにいると、主人公が次の捧げものに）` });
    this.emit('se', { id: 'npcRiteBell', tx: dest.x, ty: dest.y, gain: 0.9, params: { k: 0.3 } });
    this.emit('se', { id: 'warning', gain: 0.5 });
    if (!this.exp.map.isVisible(dest.x, dest.y)) return;
    const dp = this.spot(dest.x, dest.y, 10);
    const ab = this.body(a);
    this.fx({ type: 'glyph', x: dp.x, y: dp.y + 24, style: 'heart', color: L.color, sub: '#ffd6ec', r: 110, life: 2.4, spin: 1.4 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.12 * k, x: dp.x, y: dp.y + 10, r: 60 + 30 * k, squash: 0.45, color: k % 2 ? '#ffffff' : L.color, width: 4, alpha: 0.85, life: 0.7 });
    this.fx({ type: 'beam', from: { x: ab.x, y: ab.y - 30 }, to: dp, color: L.color, width: 8, life: 1.0 });
    this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 130, text: `捧げの儀式――あと ${st.rite.left} ターン！`, color: '#ff2d6a', size: 24, life: 2.4, wobble: 0.06 });
    if (st.companion) this.fx({ type: 'callout', delay: 0.35, x: ab.x, y: this.head(a).y - 100, text: `終わると、捧げの絶頂（Lv −${C.companionLoss ?? 1500}）`, color: '#ffd6ec', size: 16, life: 2.4, rise: 4 });
    this.later(0.7, () => { if (this.exp.units.includes(e)) this.speak(e, pick(LINES.rite)); });
  },

  /** 途切れた（放させた・倒した・離れた） */
  npcRiteCancel(a, why = 'freed') {
    const r = a.adv?.rite;
    if (!r) return;
    a.adv.rite = null;
    if (r.phase !== 'rite' && why === 'quiet') return;
    const L = this.riteLook(r.dest);
    this.emit('log', 'girlNote', { text: `${a.name}の捧げの儀式は、途切れた（${L.label}）` });
    if (why === 'quiet' || !this.exp.units.includes(a) || !this.exp.map.isVisible(a.tx, a.ty)) return;
    const ab = this.body(a);
    this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 100, text: r.phase === 'rite' ? '儀式を、止めた！' : '連れていかれずに済んだ', color: '#9fe3ff', size: 20, life: 1.8, rise: 8 });
    this.emit('se', { id: 'holyChime', gain: 0.55 });
  },

  /** 番ごと（exploration.adventurersAct の始め）：儀式を進める・飢えた祭壇に近づいたら捧げられる */
  npcRiteTurn() {
    const ex = this.exp;
    for (const a of ex.units) {
      const r = a.adv?.rite;
      if (!r) continue;
      const e = r.by;
      const held = a.adv.binders.includes(e) && ex.units.includes(e) && e.hp > 0;
      if (!held) { this.npcRiteCancel(a, a.adv.binders.length ? 'quiet' : 'freed'); continue; }
      if (r.phase !== 'rite') continue;
      if (chebyshev(e.tx, e.ty, r.dest.x, r.dest.y) > 2) { this.npcRiteCancel(a); continue; }
      r.left -= 1;
      const k = 1 - r.left / r.total;
      const call = r.left <= 5 || r.left % (NR(this).callEvery ?? 5) === 0;   // 鐘と残りの文字は、ときどき（終わり間際は毎ターン）
      if (call) this.emit('se', { id: 'npcRiteBell', tx: r.dest.x, ty: r.dest.y, gain: 0.55 + 0.35 * k, params: { k } });
      if (ex.map.isVisible(r.dest.x, r.dest.y)) {
        const dp = this.spot(r.dest.x, r.dest.y, 10);
        const L = this.riteLook(r.dest);
        this.fx({ type: 'ring', x: dp.x, y: dp.y + 10, r: 50 + 50 * k, squash: 0.45, color: L.color, width: 3 + 3 * k, alpha: 0.8, life: 0.6 });
        this.fx({ type: 'flow', from: { x: this.body(a).x, y: this.body(a).y - 30 }, to: dp, shapes: ['heart', 'drop', 'dot'], colors: [L.color, '#9fe3ff', '#ffffff'], count: 6 + Math.round(10 * k), size: [3, 7], life: 0.5, arc: 40, glow: true });
        if (call) this.fx({ type: 'callout', x: dp.x, y: dp.y - 70, text: r.left > 0 ? `${a.adv.companion ? '捧げの絶頂まで' : '捧げまで'} あと ${r.left}` : '捧げられる――', color: r.left <= 2 ? '#ff2d6a' : '#ffd6ec', size: 16 + 4 * k, life: 1.1, rise: 10 });
      }
      if (r.left <= 0) this.npcRiteComplete(a, e);
    }
    this.riteHungerTurn();
  },

  /** 捧げられた：NPC は吸収・さらわれる。階の子みんなが育ち、主人公にも弱さ。その場所は飢えた祭壇に */
  npcRiteComplete(a, e) {
    const C = NR(this);
    const ex = this.exp;
    const st = a.adv;
    const r = st.rite;
    if (!r) return false;
    st.rite = null;
    const dest = r.dest;
    const L = this.riteLook(dest);
    const hero = ex.hero;
    // 階の子みんなのウェブ（同じ子は 1 回）
    this.growthMark?.('rite', { label: `捧げの儀式（${L.label}）`, color: L.color ?? '#ff2d6a', closeIn: 2.6 });   // 2026-12-11（combatGrowth.js）
    const seen = new Set();
    for (const u of ex.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || seen.has(u.speciesId)) continue;
      seen.add(u.speciesId);
      this.treeGain?.(u, { ...(C.web ?? { charm: 6, cruel: 6, tease: 6 }) }, u);
    }
    if (dest.altar) dest.altar.offered = (dest.altar.offered ?? 0) + 4;
    if (dest.kind === 'fountain') { const f = this.fountain?.(); if (f) f.offered = (f.offered ?? 0) + 4; }
    // 主人公：その部位の弱さ・我慢
    const wid = ATTR_WEAKNESS[dest.kind === 'altar' ? dest.attr : e.npcAttr];
    if (wid && C.heroWeak > 0) this.gainWeakness?.(wid, C.heroWeak, { delay: 1.0 });
    const shock = Math.min(this.mpRoom?.() ?? 0, Math.round(this.hs.maxMp * (C.heroMp ?? 0.12)));
    const hb = this.body(hero);
    if (shock > 0) { this.hs.mp -= shock; this.fx({ type: 'damage', delay: 0.8, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${shock}`, style: 'mp', big: true }); }
    this.emit('log', 'girlNote', { text: `捧げの儀式：${a.name}は、${L.label}に捧げられた……（この階の女の子みんなのウェブが大きく進んだ${wid ? `・主人公に「${this.attrWeakLabel?.(wid) ?? wid}」+${C.heroWeak}%` : ''}${shock > 0 ? `・我慢 -${shock}` : ''}）。${L.label}は、次の捧げものを待っている（${C.hungerTurns ?? 12} ターン、近づくと捧げられる）` });
    this.emit('se', { id: 'npcRiteOffer', tx: dest.x, ty: dest.y, gain: 1 });
    this.fx({ type: 'wash', color: '#ff2d6a', alpha: 0.16, mode: 'edge', life: 1.4, inSec: 0.1 });
    if (ex.map.isVisible(dest.x, dest.y)) {
      const dp = this.spot(dest.x, dest.y, 10);
      this.fx({ type: 'swirl', x: dp.x, y: dp.y - 20, shapes: ['heart', 'star', 'drop'], colors: [L.color, '#ffd36b', '#ffffff'], count: 40, r0: 150, r1: 8, turns: 1.8, life: 1.2, size: [4, 10], glow: true });
      this.fx({ type: 'callout', delay: 0.3, x: dp.x, y: dp.y - 110, text: `${a.name}が、捧げられた……`, color: '#ff2d6a', size: 26, life: 2.6, wobble: 0.06 });
      this.later(1.2, () => { if (ex.units.includes(e)) this.speak(e, pick(LINES.done)); });
    }
    // 捕まっていた子：冒険者はその場で吸収（その子は完全体）・仲間は捧げの絶頂（2026-12-06：前は、レベルに関係なく、すぐさらわれていた。Lv1 になったら、さらわれる）
    if (st.companion) { st.heldTurns = 0; this.companionClimax?.(a, e, { loss: C.companionLoss ?? 1500, rite: true }); }
    else {
      for (const b of st.binders) if (b !== e && b.npcHold === a) { b.npcHold = null; if (ex.units.includes(b)) this.emit('anim', { unit: b, tag: 'stop' }); }
      st.binders = [];
      st.down = 1;
      st.absorb = { by: e, left: 0, total: 1, hits: 0 };
      e.npcHold = a;
      e.npcAbsorb = a;
      this.npcAbsorbDone?.(a);
    }
    // 飢えた祭壇：間に合わなかった（そばにいた）なら、そのまま主人公が捧げられる
    const H = this.riteHungerList();
    const h = { kind: dest.kind, x: dest.x, y: dest.y, attr: dest.attr, by: e, left: C.hungerTurns ?? 12, total: C.hungerTurns ?? 12 };
    H.push(h);
    if (chebyshev(hero.tx, hero.ty, dest.x, dest.y) <= (C.lateRange ?? 2)) this.later(1.6, () => this.riteSnare(h, true));
    this.emit('persist');
    return true;
  },

  riteHungerList() {
    if (this.riteHunger?.map !== this.exp.map) this.riteHunger = { map: this.exp.map, list: [] };
    return this.riteHunger.list;
  },

  /** 飢えた祭壇の番：近づいた主人公は、捧げられる。時間が経つと、おさまる */
  riteHungerTurn() {
    const H = this.riteHungerList();
    const hero = this.exp.hero;
    for (const h of [...H]) {
      h.left -= 1;
      if (h.left <= 0) { H.splice(H.indexOf(h), 1); continue; }
      if (hero && chebyshev(hero.tx, hero.ty, h.x, h.y) <= (NR(this).snareRange ?? 1)) this.riteSnare(h, false);
    }
  },

  /** 主人公が、その場所で捧げられる（運ばれて、祭壇の儀・泉の絞り） */
  riteSnare(h, late) {
    const ex = this.exp;
    const hero = ex.hero;
    const H = this.riteHungerList();
    if (!H.includes(h) || !hero || this.defeated || this.bound || this.solo || (ex.busySec ?? 0) > 0) return false;
    // 捧げる子：捧げた子がいれば、その子。いなければ、近くの子
    // 2026-12-08：仲間・冒険者を捕まえている子は、選ばない（前は、仲間を吸っていた子が、仲間を置いて主人公の隣へ消えて現れていた）
    const holding = (u) => ex.units.some((a) => a.adv?.binders?.includes(u));
    const near = (u) => u.kind === 'enemy' && u.hp > 0 && !u.boss && u.decoyOf == null && !u.npcHold && !u.bonding && !holding(u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (NR(this).snareGirlRange ?? 8);
    const e = ex.units.includes(h.by) && near(h.by) ? h.by : ex.units.filter(near).sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty))[0];
    if (!e) return false;
    H.splice(H.indexOf(h), 1);
    // 主人公のとなりへ（離れていれば、歩いて寄ってくる。2026-12-08：前は、煙とともに隣へ現れた）
    let walk = 0;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
      const to = D8.map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy })).filter((p) => ex.walk(p.x, p.y) && !ex.unitAt(p.x, p.y)).sort((p, q) => chebyshev(p.x, p.y, e.tx, e.ty) - chebyshev(q.x, q.y, e.tx, e.ty))[0];
      if (!to) return false;
      walk = this.walkUnitTo(e, to.x, to.y, { stepSec: 0.2, maxSec: 1.6 });
      ex.holdBusy?.(walk + 0.7);
    }
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    const L = this.riteLook(h);
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 170, text: late ? '間に合わなかった――次の捧げものは、主人公' : `${L.label}が、主人公を待っていた――`, color: '#ff2d6a', size: 24, life: 2.4, wobble: 0.06 });
    this.emit('se', { id: 'npcRiteBell', tx: h.x, ty: h.y, gain: 1, params: { k: 1 } });
    this.emit('log', 'girlNote', { text: `${late ? '間に合わなかった……' : ''}${L.label}は、次の捧げものを待っていた。${e.name}に捕まり、主人公が捧げられる` });
    this.speak(e, pick(LINES.snare));
    const tac = { dest: h.kind, attr: h.attr, target: { x: h.x, y: h.y } };
    this.later(0.5 + walk, () => {
      if (this.defeated || this.bound || !ex.units.includes(e)) return;
      this.carryDestAct?.(e, tac);
    });
    return true;
  },

  /** 地図の印（ui/npcRiteMarks.js・ui/minimap.js）：[{ x, y, phase: 'drag'|'rite'|'hunger', left, total, label, color, name }] */
  npcRiteMarks() {
    const out = [];
    const ex = this.exp;
    if (!ex?.units) return out;
    for (const a of ex.units) {
      const r = a.adv?.rite;
      if (!r || !a.adv.binders.length) continue;
      const L = this.riteLook(r.dest);
      out.push({ x: r.dest.x, y: r.dest.y, phase: r.phase, left: r.left, total: r.total, label: L.label, color: L.color, name: a.name, r: r.phase === 'rite' ? NR(this).lateRange ?? 2 : 0 });
    }
    if (this.riteHunger?.map === ex.map) for (const h of this.riteHunger.list) { const L = this.riteLook(h); out.push({ x: h.x, y: h.y, phase: 'hunger', left: h.left, total: h.total, label: L.label, color: L.color, name: '', r: NR(this).snareRange ?? 1 }); }
    return out;
  },

  /** そのマスが危ないか（2026-12-04）：hunger＝入ると捧げられる／rite＝儀式が終わる瞬間にいると捧げられる。無ければ null */
  riteDangerAt(x, y) {
    const C = NR(this);
    if (this.riteHunger?.map === this.exp?.map) for (const h of this.riteHunger.list) if (chebyshev(x, y, h.x, h.y) <= (C.snareRange ?? 1)) return { kind: 'hunger', label: this.riteLook(h).label, left: h.left };
    for (const a of this.exp?.units ?? []) {
      const r = a.adv?.rite;
      if (r?.phase === 'rite' && a.adv.binders.length && chebyshev(x, y, r.dest.x, r.dest.y) <= (C.lateRange ?? 2)) return { kind: 'rite', label: this.riteLook(r.dest).label, left: r.left };
    }
    return null;
  },

  /**
   * 飢えた祭壇へ踏みこむ前の確かめ（exploration.doMove から。2026-12-04）：はじめの 1 回は止めて知らせる。同じマスへもう一度で、進む。
   *   歩いて向かっている途中（travel）は、手前で止まる。もう中にいるなら、止めない。止めたら 'block'
   */
  riteStepGuard(x, y) {
    const d = this.riteDangerAt(x, y);
    const hero = this.exp.hero;
    if (d?.kind !== 'hunger' || this.riteDangerAt(hero.tx, hero.ty)?.kind === 'hunger') { this.riteConfirm = null; return null; }
    const key = `${x},${y}`;
    if (this.riteConfirm === key) { this.riteConfirm = null; return null; }
    this.riteConfirm = key;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: `その先は、飢えた${d.label}――入ると捧げられる`, color: '#ff2d6a', size: 18, life: 1.8, rise: 6 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: this.head(hero).y - 34, text: 'もう一度で、進む', color: '#ffd6ec', size: 14, life: 1.6, rise: 4 });
    this.emit('se', { id: 'npcRiteBell', tx: x, ty: y, gain: 0.45, params: { k: 0.6 } });
    this.emit('log', 'girlNote', { text: `その先は、飢えた${d.label}（あと ${d.left} ターン）。入ると、主人公が捧げられる。進むなら、もう一度` });
    return 'block';
  },

  /** いま捕まっている NPC の様子（ui/npcTurnBanner.js）：[{ unit, name, prog, sec, turns, rite }] */
  npcBindStatus() {
    const out = [];
    for (const a of this.exp?.units ?? []) {
      const st = a.adv;
      if (a.kind === 'adventurer' && st?.absorb && st.absorb.total > 0) {   // 吸収のあいだも出す（2026-12-13）：進み・残りの秒・止めるまでに叩く回数
        const ab = st.absorb;
        out.push({ unit: a, name: a.name, prog: Math.min(1, ab.sec / ab.total), sec: Math.max(0, Math.ceil(ab.total - ab.sec)), turns: null, lv: null, rite: null, by: ab.by?.name ?? '', absorb: { hitsLeft: Math.max(0, (this.B.npcAbsorb?.breakHits ?? 3) - (ab.hits ?? 0)) } });
        continue;
      }
      if (a.kind !== 'adventurer' || !st || !st.binders?.length || st.down > 0) continue;
      const prog = 1 - (st.vigor ?? 1);
      let sec = null;
      let turns = null;
      if (st.companion) sec = Math.max(1, Math.ceil((((this.companionClimaxTurns?.() ?? 50) - (st.heldTurns ?? 0)) * (this.companionSecPerTurn?.() ?? 1.2)) / Math.max(0.3, st.heldSpeed ?? 1)));   // 2026-12-11：リアルタイム（秒）
      else {
        const elapsedLeft = Math.max(0, (st.drainSec ?? 50) - (st.elapsed ?? 0));
        sec = Math.max(1, Math.ceil(elapsedLeft / Math.max(0.2, st.drainMulNow ?? 1)));
      }
      out.push({ unit: a, name: a.name, prog, sec, turns, lv: st.companion ? this.companionLevel?.(st.companion) ?? null : null, riteLoss: st.companion ? NR(this).companionLoss ?? 1500 : null, rite: st.rite ? { phase: st.rite.phase, left: st.rite.left, label: this.riteLook(st.rite.dest).label } : null, by: st.binders[0]?.name ?? '' });
    }
    return out;
  }
};
