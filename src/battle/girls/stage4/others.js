// File: src/battle/girls/stage4/others.js
// ステージ 4 の残りの 4 人（docs/stage4/design.md 4-1・4-5・4-11・4-12）のしくみ
//   メイド長（headMaid。ボス）：お給仕の献立（'headMaid.menu'。口・胸・手・尻・足の 5 品が来る順に決まる。献立どおりに受けるとコースが進み、
//     5 品そろうとフルコース（得意技）。よけると「おしかり」：次の 1 品が倍）。お呼び出し（ワープ）・言いつけ（「じっとしていなさい」：
//     そのあいだに歩くと、おしかり）・総動員（館のメイドを呼ぶ）
//   マスクのシスター（maskedNun）：罪（'maskedNun.sin'）：彼女に背中を向けているターンごとに +1（罪のロザリオで +2）。
//     罪がたまると、お仕置き（拘束）に来る。懺悔室（結界）：中では、主人公はかならず彼女に背を向ける。告解を受けると罪は消えるが、尻に弱くなる
//   ラバースーツの人形（latexDoll）：密着（拘束が解けても、数ターン毎ターン吸う）・同期（数ターン、彼女に背を向けられない）・
//     操り糸（スキルの封印）・再起動（一度だけ、倒れても起き上がり、まわりの雫を吸いこむ）
//   小生意気な天使（smugAngel）：採点（'smugAngel.score'。誘いを受ける・拘束から逃げる・採点で減点。点が低いほど吸う）。
//     ざこ認定（30 点以下）：その階の子みんなに居場所が知られる。天使の檻（結界）。さかさまの祝福（我慢のゆるみ）
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';
import { SKILL_DEFS } from '../../../data/skills.js';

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
const MN = 'maskedNun';
const SIN = `${MN}.sin`;
const sinUp = (c, n) => addMeter(c, SIN, n, { max: 6, label: '罪', color: '#a070e0', popupAt: 1 });
export const maskedNunKit = {
  id: MN,
  /** ターンの終わり：背中を向けていたら、罪。懺悔室の中では、背を向けさせられる */
  turnEnd() {
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.hp <= 0 || e.speciesId !== MN || this.bound) continue;
      const hero = this.exp.hero;
      if (this.insideCage?.(e.id, '懺悔室')) faceAway(this, e);
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 3 && backTo(this, e)) {
        const n = this.gearCount?.('sinRosary') ? 2 : 1;
        const after = sinUp(this, n);
        if (after >= (cfg(this, MN).sinAt ?? 4) && !e.mnWarned) { e.mnWarned = true; say(this, e, 'sin'); }
      }
    }
  },
  skillHit(e, pl) {
    if (pl.skillId === 'mnRoom' && !this.bound) this.placeBarrier(e, { shape: 'cage', r: 1, turns: 6, hp: 2, label: '懺悔室' });
    if (pl.skillId === 'mnAlms') for (const s of [...(this.spills?.() ?? [])]) if (!this.spillLocked?.(s) && chebyshev(s.x, s.y, e.tx, e.ty) <= 1) this.spillPick(e, s);
  },
  /** お仕置きが始まった：罪は清められる */
  bindStart(e, skillId) {
    if (skillId === 'mnPunish') { this.setMeter(SIN, 0); e.mnWarned = false; }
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
const LX = 'latexDoll';
export const latexDollKit = {
  id: LX,
  skillHit(e, pl) {
    if (pl.skillId === 'lxSync') {
      e.lxSync = turnOf(this) + (cfg(this, LX).syncTurns ?? 4);
      faceTo(this, e);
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
  turnEnd() {
    const st = this.save.currentRun.lxStick;
    const stick = st && st.until >= turnOf(this) ? this.exp.units.find((u) => u.id === st.by && u.hp > 0) : null;
    if (stick && !this.bound) this.gimmickDrain(stick, cfg(this, LX).stickMp ?? 0.03, 'bust', '密着');
    // 同期：彼女に背を向けられない
    for (const e of this.exp.units) if (e.kind === 'enemy' && e.hp > 0 && e.speciesId === LX && (e.lxSync ?? -1) >= turnOf(this) && !this.bound) faceTo(this, e);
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
  weights(e, actions) {
    for (const a of actions) {
      if (a.skillId === 'lxReboot') a.weight = 0;   // 再起動は、倒れたときに勝手に
      if (a.skillId === 'lxBig') a.weight = (e.lxSync ?? -1) >= turnOf(this) ? a.weight * 3 : a.weight * 0.3;
    }
  }
};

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
