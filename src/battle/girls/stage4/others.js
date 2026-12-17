// File: src/battle/girls/stage4/others.js
// ステージ 4 の残りの 4 人（docs/stage4/design.md 4-1・4-5・4-11・4-12）のしくみ
//   メイド長（headMaid。ボス）：お給仕の献立（'headMaid.menu'。口・胸・手・尻・足の 5 品が来る順に決まる。献立どおりに受けるとコースが進み、
//     5 品そろうとフルコース（得意技）。よけると「おしかり」：次の 1 品が倍）。お呼び出し（ワープ）・言いつけ（「じっとしていなさい」：
//     そのあいだに歩くと、おしかり）・総動員（館のメイドを呼ぶ）
//   マスクのシスター（maskedNun）：お尻を見てしまった罪（'maskedNun.sin'。2026-12-01 作り直し）：背を向けた彼女を見ていると +1。
//     罪がたまると、お尻の懺悔（下敷きの拘束。罪の数だけこぼれる）。懺悔室では見させられる。告解を受けると罪は消えるが、お尻に弱くなる
//   ラバースーツの人形（latexDoll）：密着（拘束が解けても、数ターン毎ターン吸う）・同期（人形が NPC 扱いになり、まわりの子とのいちゃいちゃが主人公に伝わる。2026-12-01）・
//     操り糸（スキルの封印）・再起動（一度だけ、倒れても起き上がり、まわりの雫を吸いこむ）
//   小生意気な天使（smugAngel）：採点（'smugAngel.score'。誘いを受ける・拘束から逃げる・採点で減点。点が低いほど吸う）。
//     ざこ認定（30 点以下）：その階の子みんなに居場所が知られる。天使の檻（結界）。さかさまの祝福（我慢のゆるみ）
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { reachOk } from '../../../dungeon/levels.js';
import { pick, addMeter } from '../common.js';
import { SKILL_DEFS } from '../../../data/skills.js';
import { ATTR_WEAKNESS } from '../../../data/weaknesses.js';

const turnOf = (c) => c.exp.turnCount ?? 0;
const say = (c, e, key) => { const l = STAGE4_DIALOGUE[e.speciesId]?.sys?.[key]; if (l && c.exp.units.includes(e)) c.speak(e, pick(l)); };
const cfg = (c, id) => webCfg(c.p, id, c.B)?.kit ?? {};   // スキルウェブの cfg を重ねた数値
/** 主人公が、その子に背中を向けているか */
const backTo = (c, e) => {
  const h = c.exp.hero;
  const d = h.dir ?? { dx: 0, dy: 1 };
  return (e.tx - h.tx) * (d.dx ?? 0) + (e.ty - h.ty) * (d.dy ?? 0) < 0;
};
const faceAway = (c, e) => { const h = c.exp.hero; h.setDir(Math.sign(h.tx - e.tx) || 1, Math.sign(h.ty - e.ty)); };
const faceTo = (c, e) => { const h = c.exp.hero; h.setDir(Math.sign(e.tx - h.tx) || 1, Math.sign(e.ty - h.ty)); };

// ---------------- メイド長 ----------------
const HM = 'headMaid';
const PARTS = ['mouth', 'bust', 'hand', 'hip', 'foot'];
const PART_JA = { mouth: '口', bust: '胸', hand: '手', hip: '尻', foot: '足' };
const MENU = `${HM}.menu`;
/** 献立（この冒険のあいだ）：{ order：5 品の順, i：いま何品目, scold：おしかり } */
export function menuOf(c) {
  const run = c.save.currentRun;
  if (!run.hmMenu) {
    const order = [...PARTS].sort(() => Math.random() - 0.5);
    run.hmMenu = { order, i: 0, scold: false };
  }
  return run.hmMenu;
}
export const menuText = (m) => m.order.map((p, k) => (k < m.i ? `✓${PART_JA[p]}` : k === m.i ? `【${PART_JA[p]}】` : PART_JA[p])).join(' ');
function menuAdvance(c, e) {
  const m = menuOf(c);
  m.i += 1;
  m.scold = false;
  c.setMeter(MENU, m.i);
  const eb = c.body(e);
  c.fx({ type: 'callout', x: eb.x, y: c.head(e).y - 56, text: m.i >= 5 ? '献立：デザート（フルコース）' : `献立：次は「${PART_JA[m.order[m.i]]}」`, color: '#e0a030', size: 16, life: 1.6 });
  c.emit('se', { id: 'menuBell', tx: e.tx, ty: e.ty });
  if (m.i >= 5) say(c, e, 'dessert');
}
export const headMaidKit = {
  id: HM,
  skillHit(e, pl) {
    const m = menuOf(this);
    const attr = SKILL_DEFS[pl.skillId]?.attr;
    if (m.i < 5 && attr === m.order[m.i]) menuAdvance(this, e);
    if (pl.skillId === 'hmBig' && m.i >= 5) { m.i = 0; m.order = [...PARTS].sort(() => Math.random() - 0.5); this.setMeter(MENU, 0); }
    if (pl.skillId === 'hmCall') {
      const t = this.freeTilesAround?.(e.tx, e.ty, 1, 1, true)?.[0];
      if (t) this.warpArm(e, t, { label: 'お呼び出し', delay: 1, color: '#e0a030' });
    }
    if (pl.skillId === 'hmOrder') {
      this.save.currentRun.hmRule = { until: turnOf(this) + (cfg(this, HM).ruleTurns ?? 2), by: e.id };
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 96, text: `言いつけ：じっとしていなさい（${cfg(this, HM).ruleTurns ?? 2} ターン。歩くと、おしかり）`, color: '#e0a030', size: 16, life: 2.2 });
      this.emit('se', { id: 'menuBell', tx: e.tx, ty: e.ty, gain: 0.7 });
    }
    if (pl.skillId === 'hmUlt') {
      for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0 && ['brattyMaid', 'wetMaid', 'skirtMaid', 'jitoMaid', 'nekoMaid'].includes(u.speciesId)) { u.noticed = true; u.lured = true; }
      this.emit('log', 'girlNote', { text: 'メイド長が、館のメイドたちを呼んだ（総動員）' });
    }
  },
  /** よけられた：おしかり（次の 1 品が倍） */
  skillMissed(e) {
    const m = menuOf(this);
    if (m.i >= 5) return;
    m.scold = true;
    say(this, e, 'scold');
  },
  /** 言いつけを破って歩いた：おしかり */
  heroStep() {
    const run = this.save.currentRun;
    const r = run.hmRule;
    let e = r && r.until >= turnOf(this) ? this.exp.units.find((u) => u.id === r.by && u.hp > 0) : null;
    // 召使いの首輪（付けられ物）：言いつけが、いつも 1 つ有効（3 ターンに 1 度）
    if (!e && this.gearCount?.('servantCollar') && turnOf(this) - (run.hmCollarScold ?? -99) >= 3) {
      e = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === HM) ?? null;
      if (e) run.hmCollarScold = turnOf(this);
    }
    if (!e) return;
    menuOf(this).scold = true;
    this.save.currentRun.hmRule = null;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 80, text: '言いつけを破った……おしかり（次の 1 品が倍）', color: '#e0a030', size: 16, life: 1.8 });
    this.emit('se', { id: 'scoldSnap', tx: e.tx, ty: e.ty });
    say(this, e, 'scold');
  },
  drainMul(e, skillId) {
    const m = menuOf(this);
    const attr = SKILL_DEFS[skillId]?.attr;
    let k = 1;
    if (m.i < 5 && attr === m.order[m.i]) k *= cfg(this, HM).dishMul ?? 1.2;
    if (m.scold) k *= 2;
    return k;
  },
  weights(e, actions, dist) {
    const m = menuOf(this);
    const part = m.i < 5 ? m.order[m.i] : null;
    for (const a of actions) {
      const attr = SKILL_DEFS[a.skillId]?.attr;
      if (part && attr === part) a.weight *= 3;
      if (a.skillId === 'hmBig') a.weight = m.i >= 5 ? a.weight * 6 : 0;
      if (a.skillId === 'hmCall') a.weight = dist >= 4 && !this.save.currentRun.warp ? a.weight * 2 : 0;
    }
  }
};

// ---------------- マスクのシスター ----------------
//   2026-12-01 作り直し：「お尻を見てしまった罪」。彼女は背を向けて歩き、お尻を見せる（act：showBack の確率で、その番は背を向けて揺らすだけ）
//   罪（'maskedNun.sin'）：彼女が背を向けているときに、主人公が彼女のほうを向いていると、ターンの終わりに +1（罪のロザリオで +2）。lookRange マス以内・見えているとき
//   罪が sinAt 以上：お尻の懺悔（mnPunish。お尻の下敷きの拘束）を狙う。始まった瞬間、罪の数だけこぼれる（spillPerSin）。罪は清められる
//   懺悔室（結界）：中では、彼女は背を向け、主人公は彼女のほうを向かされる（罪が毎ターンたまる）
//   告解（誘い）を受ける：罪は消えるが、「見たこと」を認めたので、お尻に弱くなる
const MN = 'maskedNun';
const SIN = `${MN}.sin`;
const sinUp = (c, n) => addMeter(c, SIN, n, { max: 6, label: '見てしまった罪', color: '#a070e0', popupAt: 1 });
/** その子が、主人公に背を向けているか */
const turnedAway = (c, e) => {
  const h = c.exp.hero;
  const d = e.dir ?? { dx: 0, dy: 1 };
  return (h.tx - e.tx) * (d.dx ?? 0) + (h.ty - e.ty) * (d.dy ?? 0) < 0;
};
/** 主人公が、その子のほうを向いているか */
const lookingAt = (c, e) => !backTo(c, e) && !(c.exp.hero.tx === e.tx && c.exp.hero.ty === e.ty);
const showBack = (c, e) => { const h = c.exp.hero; e.setDir?.(Math.sign(e.tx - h.tx) || 1, Math.sign(e.ty - h.ty)); };
export const maskedNunKit = {
  id: MN,
  /** 背を向けて、お尻を揺らす（その番は、それだけ） */
  act(e) {
    if (this.bound) return false;
    const C = cfg(this, MN);
    const d = chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty);
    if (d < 2 || d > (C.lookRange ?? 4) || this.meter(SIN) >= (C.sinAt ?? 4) || Math.random() >= (C.showBack ?? 0.45)) return false;
    showBack(this, e);
    this.emit('anim', { unit: e, tag: 'charm' });
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: pick(['ゆさ……', 'ふり……', '……']), color: '#a070e0', size: 15, life: 0.9, rise: 6 });
    if (Math.random() < 0.3) say(this, e, 'look');
    return true;
  },
  /** ターンの終わり：背を向けた彼女を見ていたら、罪。懺悔室の中では、見させられる */
  turnEnd() {
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.hp <= 0 || e.speciesId !== MN || this.bound) continue;
      const hero = this.exp.hero;
      if (this.insideCage?.(e.id, '懺悔室')) { showBack(this, e); faceTo(this, e); }
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > (cfg(this, MN).lookRange ?? 4) || !this.exp.map.isVisible?.(e.tx, e.ty)) continue;
      if (!turnedAway(this, e) || !lookingAt(this, e)) continue;
      const n = this.gearCount?.('sinRosary') ? 2 : 1;
      const after = sinUp(this, n);
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 60, text: `見てしまった罪 +${n}（${Math.floor(after)}）`, color: '#a070e0', size: 15, life: 1.3, rise: 8 });
      this.emit('se', { id: 'royalBell', tx: e.tx, ty: e.ty, gain: 0.4 });
      if (after >= (cfg(this, MN).sinAt ?? 4) && !e.mnWarned) { e.mnWarned = true; say(this, e, 'sin'); }
    }
  },
  skillHit(e, pl) {
    if (pl.skillId === 'mnRoom' && !this.bound) this.placeBarrier(e, { shape: 'cage', r: 1, turns: 6, hp: 2, label: '懺悔室' });
    if (pl.skillId === 'mnAlms') for (const s of [...(this.spills?.() ?? [])]) if (!this.spillLocked?.(s) && chebyshev(s.x, s.y, e.tx, e.ty) <= 1 && reachOk(this.exp.map, e.tx, e.ty, s.x, s.y)) this.spillPick(e, s);   // 2026-12-12：高台の上と下の雫には、手が届かない
  },
  /** お尻の懺悔（お仕置き）が始まった：罪の数だけ、こぼれる。罪は清められる */
  bindStart(e, skillId) {
    if (skillId !== 'mnPunish') return;
    const sin = Math.floor(this.meter(SIN));
    if (sin > 0) {
      const n = Math.max(1, Math.round(sin * (cfg(this, MN).spillPerSin ?? 1)));
      this.later(0.6, () => { if (this.bound) this.spillFrom?.(e, n, { near: true, label: `見てしまった罪の数だけ、こぼれる（${sin}）`, log: `お尻の懺悔：見てしまった罪の数だけ、こぼれた（${n}）` }); });
    }
    this.setMeter(SIN, 0);
    e.mnWarned = false;
  },
  choice(e, skillId, answer) {
    if (answer === 'accept') { this.setMeter(SIN, 0); this.gainWeakness?.('hip', 2, { delay: 0.6 }); }
  },
  drainMul(e, skillId) {
    return skillId === 'mnBig' || skillId === 'mnPunish' ? 1 + (cfg(this, MN).sinDrain ?? 0.15) * this.meter(SIN) : 1;
  },
  weights(e, actions) {
    const sin = this.meter(SIN);
    for (const a of actions) {
      if (a.skillId === 'mnPunish') a.weight *= sin >= (cfg(this, MN).sinAt ?? 4) ? 5 : 0.5;
      if (a.skillId === 'mnRoom') a.weight = this.barriers?.().some((b) => b.owner === e.id) ? 0 : a.weight;
      if (a.skillId === 'mnBig') a.weight = sin >= 3 ? a.weight * 2 : a.weight * 0.3;
    }
  }
};

// ---------------- ラバースーツの人形 ----------------
//   同期（lxSync。2026-12-01 に作り直し）：当たると、人形は「NPC 扱い」になる（run.lxSync）。主人公とは感覚がつながり（桃色の糸）、
//     人形は主人公を攻めず、まわりの女の子のいちゃいちゃの相手になる。女の子が人形といちゃいちゃするたび、その感覚が主人公に伝わる
//     （我慢 flirtMp・経験値の濃さ flirtDensity・その子の部位に少し弱く flirtWeak・flirtSpill の確率で主人公からこぼれ、その子が拾う）
//   まわり（lureRange マス）の女の子は、人形のもとへ寄ってくる（exploration.actEnemy → combatGirls.girlOtherAct → otherAct）
//   ほどける：人形のまわり（lureRange マス）の女の子が、みんないなくなる（倒す）・人形が倒れる。見えなくなっても、離れても、ほどけない
const LX = 'latexDoll';
/** 同期している人形（いなければ、片づけて null） */
function syncedDoll(c) {
  const S = c.save.currentRun.lxSync;
  if (!S) return null;
  const d = c.exp.units.find((u) => u.id === S.by && u.hp > 0) ?? null;
  if (!d) { unsync(c, null, 'down'); return null; }
  return d;
}
/** まわりの女の子（人形のほか。lureRange マス以内） */
const flirtersOf = (c, d) => c.exp.units.filter((u) => u !== d && u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && chebyshev(u.tx, u.ty, d.tx, d.ty) <= (cfg(c, LX).lureRange ?? 6));
function unsync(c, d, why) {
  const run = c.save.currentRun;
  if (!run.lxSync) return;
  run.lxSync = null;
  if (d) d.lxNpc = false;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 96, text: why === 'down' ? '人形が倒れて……同期が、切れた' : 'まわりの子がいなくなって……同期が、ほどけた', color: '#d9c2ff', size: 18, life: 1.8 });
  c.emit('se', { id: 'senseBreak', gain: 0.7 });
  c.emit('log', 'girlNote', { text: `ラバースーツの人形との同期が、ほどけた（${why === 'down' ? '人形が倒れた' : 'まわりの子がいなくなった'}）` });
  if (d && c.exp.units.includes(d)) say(c, d, 'unsync');
}
/** いちゃいちゃ：その子と人形。その感覚が、主人公に伝わる */
function flirt(c, u, d) {
  const C = cfg(c, LX);
  const hero = c.exp.hero;
  const th = c.theme(u);
  u.setDir?.(d.tx - u.tx, d.ty - u.ty);
  d.setDir?.(u.tx - d.tx, u.ty - d.ty);
  const ub = c.body(u);
  const db = c.body(d);
  const hb = c.body(hero);
  const attr = c.attrOf?.(u.speciesId, 'bust') ?? 'bust';
  c.fx({ type: 'flow', from: { x: ub.x, y: ub.y - 30 }, to: { x: db.x, y: db.y - 30 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 8, size: [3, 6], life: 0.5, glow: true });
  c.fx({ type: 'flow', delay: 0.3, from: { x: db.x, y: db.y - 30 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heartLine', 'dot'], colors: ['#ff9fd0', '#ffffff'], count: 8, size: [3, 5], life: 0.5, glow: true });
  c.emit('anim', { unit: u, tag: 'attack' });
  c.emit('se', { id: 'npcSuck', tx: d.tx, ty: d.ty, gain: 0.6, params: { attr, k: 0.5 } });
  // 主人公に伝わる
  c.gimmickDrain?.(u, C.flirtMp ?? 0.03, attr, 'いちゃいちゃの感覚', { noFinish: true, quiet: true });
  c.addDensity?.(C.flirtDensity ?? 12);
  const wid = ATTR_WEAKNESS[attr];
  if (wid) c.gainWeakness?.(wid, C.flirtWeak ?? 0.5, { quiet: true });
  if (Math.random() < (C.flirtSpill ?? 0.35)) {
    const s0 = c.spills?.().length ?? 0;
    c.spillFrom?.(u, 1, { near: true, noCallout: true, quiet: true, label: '人形との感覚で、こぼれた' });
    for (const s of (c.spills?.() ?? []).slice(s0)) c.spillPick(u, s);
  }
  c.fx({ type: 'callout', delay: 0.3, x: hb.x + 40, y: c.head(hero).y - 40, text: pick(['……っ♡（人形の感じていることが、伝わってくる）', 'いちゃいちゃ……♡', 'ぞくっ……♡']), color: '#ff9fd0', size: 14, life: 1.0, rise: 8 });
  c.treeGain?.(u, { charm: 1, cruel: 1, tease: 1 }, u);
  const S = c.save.currentRun.lxSync;
  S.flirts = (S.flirts ?? 0) + 1;
  if (S.flirts === 1) c.emit('log', 'girlNote', { text: `${u.name}が、同期した人形といちゃいちゃ……そのたびに、感覚が主人公に伝わる（我慢・濃さ・${attr ? '部位の弱さ' : ''}・こぼれ）。まわりの子を倒すと、ほどける` });
  if (Math.random() < 0.35) c.later(0.4, () => { if (c.exp.units.includes(u)) c.speak(u, pick(['人形ちゃん、かわいい♡ ……ねえ、あなたにも伝わってる？', 'ほら、ここ……♡ 感じてるの、あっちの人だよね', 'ふふ、見てるだけなのに、そんな顔しちゃって', 'この子をなでると、あなたがびくってするの。……おもしろーい♡', 'やめてほしかったら、わたしを倒せば？ ……ほら、またなでちゃう'])); });
  else if (Math.random() < 0.3) c.later(0.4, () => { if (c.exp.units.includes(d)) say(c, d, 'flirt'); });
}
export const latexDollKit = {
  id: LX,
  skillHit(e, pl) {
    if (pl.skillId === 'lxSync' && !this.save.currentRun.lxSync) {
      this.save.currentRun.lxSync = { by: e.id, turn: turnOf(this), flirts: 0 };
      e.lxNpc = true;
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 110, text: '人形と、同期した……（人形の感じていることが、伝わってくる）', color: '#9a80e0', size: 19, life: 2.4, wobble: 0.05 });
      this.emit('se', { id: 'senseLink', gain: 0.9 });
      this.emit('log', 'girlNote', { text: `${e.name}と同期した。人形は主人公を攻めず、まわりの子のいちゃいちゃの相手になる。そのたびに、感覚が伝わる。まわりの子を倒すと、ほどける` });
      say(this, e, 'sync');
      for (const u of flirtersOf(this, e)) u.lured = true;
    }
    if (pl.skillId === 'lxSync' || pl.skillId === 'lxCling') this.emit('se', { id: 'latexSqueak', tx: e.tx, ty: e.ty, gain: 0.7 });
    if (pl.skillId === 'lxString') this.sealHero?.({ turns: 2, by: e, label: '操り糸', color: '#9a80e0' });
  },
  /** 密着：拘束が解けても、数ターン吸い続ける */
  bindEnd(e, b, reason) {
    if (reason !== 'escape' || (b?.skillId !== 'lxCling' && b?.skillId !== 'lxVacuum')) return;
    this.save.currentRun.lxStick = { by: e.id, until: turnOf(this) + (cfg(this, LX).stickTurns ?? 3) };
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 84, text: 'ラバーが、まだ吸いついている……（密着）', color: '#9a80e0', size: 16, life: 1.8 });
    this.emit('se', { id: 'latexSqueak', tx: e.tx, ty: e.ty });
  },
  /** 同期している人形は、NPC 扱い：主人公を攻めない（その場で、まわりの子を待つ） */
  act(e) {
    const d = syncedDoll(this);
    if (d !== e) return false;
    if (Math.random() < 0.15) say(this, e, 'flirt');
    return true;
  },
  /** ほかの子の番（girlOtherAct から）：同期した人形のもとへ寄って、いちゃいちゃする。true なら、その番はおしまい */
  otherAct(u) {
    const d = syncedDoll(this);
    if (!d || u === d || u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || this.bound?.binders?.some((b) => b.unit === u)) return false;
    const hero = this.exp.hero;
    if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1 && Math.random() < 0.5) return false;   // となりの主人公も、ときどき攻める
    const dist = chebyshev(u.tx, u.ty, d.tx, d.ty);
    if (dist <= 1) { flirt(this, u, d); return true; }
    if (dist <= (cfg(this, LX).lureRange ?? 6)) return Boolean(this.exp.stepTowardUnit?.(u, d));
    return false;
  },
  turnEnd() {
    const st = this.save.currentRun.lxStick;
    const stick = st && st.until >= turnOf(this) ? this.exp.units.find((u) => u.id === st.by && u.hp > 0) : null;
    if (stick && !this.bound) this.gimmickDrain(stick, cfg(this, LX).stickMp ?? 0.03, 'bust', '密着');
    // 同期：まわりの子がいなくなれば、ほどける
    const d = syncedDoll(this);
    if (d && !flirtersOf(this, d).length) unsync(this, d, 'free');
  },
  /** 再起動：一度だけ、倒れても起き上がる（まわりの雫を吸いこむ） */
  damaged(e) {
    if (e.hp > 0 || e.lxRebooted) return;
    e.lxRebooted = true;
    e.hp = Math.max(1, Math.round(e.maxHp * (cfg(this, LX).rebootHp ?? 0.4)));
    let n = 0;
    for (const s of [...(this.spills?.() ?? [])]) if (!this.spillLocked?.(s) && chebyshev(s.x, s.y, e.tx, e.ty) <= 2) { this.spillPick(e, s); n += 1; }
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: `再起動……完了${n ? `（雫を ${n} つ吸いこんだ）` : ''}`, color: '#9a80e0', size: 17, life: 1.8 });
    this.fx({ type: 'ring', x: b.x, y: b.y - 20, r: 60, color: '#9a80e0', width: 4, alpha: 0.9, life: 0.6 });
    this.emit('se', { id: 'chargeRise', tx: e.tx, ty: e.ty, gain: 0.6, params: { sec: 0.8 } });
    say(this, e, 'reboot');
  },
  killed(e) {
    if (this.save.currentRun.lxSync?.by === e.id) unsync(this, e, 'down');
  },
  weights(e, actions) {
    const others = flirtersOf(this, e).length;
    for (const a of actions) {
      if (a.skillId === 'lxReboot') a.weight = 0;   // 再起動は、倒れたときに勝手に
      if (a.skillId === 'lxSync') a.weight = !this.save.currentRun.lxSync && others > 0 ? a.weight * 6 : 0;   // まわりに子がいるときだけ（そのときは強く狙う）
    }
  }
};

/** 同期している人形（糸の表示用。combatSenseShare.senseThread から） */
export function lxSyncThread(c) {
  const d = syncedDoll(c);
  return d ? { a: d, k: Math.min(1, (c.save.currentRun.lxSync?.flirts ?? 0) / 10), color: '#9a80e0' } : null;
}

// ---------------- 小生意気な天使 ----------------
const SA = 'smugAngel';
const SCORE = `${SA}.score`;
/** 点数（100 から減っていく）。meter は減点の合計 */
export const scoreOf = (c) => Math.max(0, 100 - Math.round(c.meter(SCORE)));
const deduct = (c, e, n, why) => {
  addMeter(c, SCORE, n, { max: 100, label: '減点', color: '#c040c0', popupAt: 5 });
  if (e && c.exp.map.isVisible?.(e.tx, e.ty)) {
    const b = c.body(e);
    c.fx({ type: 'callout', x: b.x, y: c.head(e).y - 44, text: `${why}：−${n}点（いま ${scoreOf(c)} 点）`, color: '#c040c0', size: 14, life: 1.3, rise: 6 });
    c.emit('se', { id: 'smugBuzz', tx: e.tx, ty: e.ty, gain: 0.7 });
  }
  if (scoreOf(c) <= (cfg(c, SA).zakoAt ?? 30) && !c.save.currentRun.saZako) {
    c.save.currentRun.saZako = true;
    for (const u of c.exp.units) if (u.kind === 'enemy' && u.hp > 0) { u.noticed = true; u.lured = true; }
    const hb = c.body(c.exp.hero);
    c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 110, text: 'ざこ認定……（この階の子みんなに、居場所が知られた）', color: '#c040c0', size: 18, life: 2.2, wobble: 0.06 });
    c.emit('se', { id: 'smugBuzz', gain: 1 });
    c.emit('se', { id: 'surroundSting', delay: 0.5, gain: 0.8 });
    if (e) say(c, e, 'zako');
  }
};
export const smugAngelKit = {
  id: SA,
  skillHit(e, pl) {
    if (pl.skillId === 'saScore') deduct(this, e, cfg(this, SA).scorePer ?? 10, '採点');
    if (pl.skillId === 'saCage' && !this.bound) this.placeBarrier(e, { shape: 'cage', r: 1, turns: 5, hp: 2, label: '天使の檻' });
    if (pl.skillId === 'saBless') this.handleEvents(this.conditions.addStatus('manaLeak', 3), e, pl.skillId);
  },
  choice(e, skillId, answer) {
    if (answer === 'accept') deduct(this, e, 15, '誘いに乗った');
  },
  bindEnd(e, b, reason) {
    if (reason === 'escape') deduct(this, e, 10, '逃げた');
  },
  drainMul(e) {
    const low = (100 - scoreOf(this)) / 100;
    const cage = this.insideCage?.(e.id, '天使の檻') ? cfg(this, SA).cageMul ?? 1.2 : 1;
    return (1 + (cfg(this, SA).lowDrain ?? 0.4) * low) * cage;
  },
  weights(e, actions) {
    const zako = this.save.currentRun.saZako;
    for (const a of actions) {
      if (a.skillId === 'saBig') a.weight = zako ? a.weight * 3 : a.weight * 0.2;
      if (a.skillId === 'saCage') a.weight = this.barriers?.().some((b) => b.owner === e.id) ? 0 : a.weight;
    }
  }
};
