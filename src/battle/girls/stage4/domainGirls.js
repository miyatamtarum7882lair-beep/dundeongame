// File: src/battle/girls/stage4/domainGirls.js
// ステージ 4 の、領域・ワープを使う 6 人（docs/stage4/design.md 4-6〜4-10・4-13）のしくみ。領域とワープの土台は battle/combatDomain.js
//   トレーナー（tamer）：なつき度（'tamer.tame'）。満タンで「しつけ」（おすわり：吸われる／ふせ：こぼれる／お手：手に弱い のどれか）。
//     呼び戻し（ワープ。なつき度が高いほど遠くから）・ごほうびの罠（拾うと、その場で拘束）・同じ技ほど効く（条件反射）
//   秘書のサキュバス（secretarySucc）：ラブレター（弾）が当たると「名刺」の印。印があれば呼び出し（ワープ）。転送：ほかの子の隣へ送る（ワープ）
//   ミルクのお姉さん（milkMama）：ちいさくなあれ（小さくする魔女と同じ。小さいあいだは抱っこでとろとろ＝こぼれ拘束）。
//     ゆりかごの領域：中で休むと吸われ、続けて休むと寝落ち（動けない）
//   ヴェールの踊り子（veilDancer）：舞台の領域（中では歩くと 2 ターン）・踊りの拍（胸・足が交互。拍の部位の技を選ぶ）・踊りの輪（まわりの雫を拾う）
//   ステンドグラスの聖女（glassSaint）：聖堂の領域（中でだれかの技を受けると、こぼれた雫が聖女の胸の飾りへ＝聖別 'glassSaint.gems'）。
//     ガラスの結界（割ると、破片と一緒にこぼれる）。倒すと、聖別された雫は床に戻る
//   パンストのお姉さん（hoseOnee）：足置き（歩くたびに押されてこぼれ、雫は足の裏にくっつく）。塗りこみは、くっついた数だけ強い。足裏の領域
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';

const turnOf = (c) => c.exp.turnCount ?? 0;
const say = (c, e, key) => { const l = STAGE4_DIALOGUE[e.speciesId]?.sys?.[key]; if (l && c.exp.units.includes(e)) c.speak(e, pick(l)); };
const cfg = (c, id) => webCfg(c.p, id, c.B)?.kit ?? {};   // スキルウェブの cfg を重ねた数値
/** となりの空いたマス（ワープの着く先） */
const besideOf = (c, e) => c.freeTilesAround?.(e.tx, e.ty, 1, 1, true)?.[0] ?? null;

// ---------------- トレーナー ----------------
const TM = 'tamer';
const TAME = `${TM}.tame`;
const tameUp = (c, n) => addMeter(c, TAME, n, { max: 100, label: 'なつき度', color: '#ffb020', popupAt: 8 });
/** しつけの 3 つ（どれを選んでも損。損の種類が違う） */
export const OBEY_OPTIONS = [
  { kind: 'sit', label: 'おすわり', desc: 'その場で吸われる' },
  { kind: 'down', label: 'ふせ', desc: '経験値がこぼれる（2 つぶん）' },
  { kind: 'paw', label: 'お手', desc: '手に弱くなる（永続 +2%）' }
];
/**
 * なつき度が満タン：しつけ。画面があれば（main.js が c.obeyUi を立てる）、主人公に 3 つから選ばせる（'tamerObey' を出す）。
 *   画面が無いとき（テスト・シミュレーター）は、ひとつを選ぶ
 */
function obedience(c, e) {
  if (c.obeyUi) {
    c.pendingObey = e.id;
    c.emit('tamerObey', { unit: e, options: OBEY_OPTIONS });
    return;
  }
  obeyApply(c, e, OBEY_OPTIONS[Math.floor(Math.random() * OBEY_OPTIONS.length)].kind);
}
/** しつけの画面で選んだ（main.js から）。kind が無ければ、ひとつを選ぶ */
export function tamerObeyChoose(c, kind = null) {
  const e = c.exp.units.find((u) => u.id === c.pendingObey && u.hp > 0);
  c.pendingObey = null;
  if (!e) return;
  obeyApply(c, e, kind ?? OBEY_OPTIONS[Math.floor(Math.random() * OBEY_OPTIONS.length)].kind);
}
function obeyApply(c, e, k) {
  const hb = c.body(c.exp.hero);
  const text = { sit: 'おすわり♡（吸われる）', down: 'ふせ♡（こぼれる）', paw: 'お手♡（手に弱くなる）' }[k];
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 100, text: `しつけ……${text}`, color: '#ffb020', size: 20, life: 2.0, wobble: 0.06 });
  c.emit('anim', { unit: c.exp.hero, tag: 'down' });
  c.emit('se', { id: 'obeyCommand' });
  if (k === 'sit') c.gimmickDrain(e, cfg(c, TM).sitMp ?? 0.08, 'hip', 'おすわり');
  if (k === 'down') c.spillFrom?.(e, 2, { label: 'ふせ……こぼれた', log: 'しつけの「ふせ」で、経験値がこぼれた' });
  if (k === 'paw') c.gainWeakness?.('hand', 2, { delay: 0.5 });
  c.setMeter(TAME, cfg(c, TM).afterObey ?? 40);
  say(c, e, 'obey');
  c.emit('log', 'girlNote', { text: `なつき度が満タンになって、しつけられた（${text}）` });
}
export const tamerKit = {
  id: TM,
  skillHit(e, pl) {
    const run = this.save.currentRun;
    run.tmTrain ??= {};
    run.tmTrain[pl.skillId] = (run.tmTrain[pl.skillId] ?? 0) + 1;   // 条件反射：同じ技ほど効く
    if (['tmPat', 'tmRub', 'tmSit', 'tmLap', 'tmPush'].includes(pl.skillId)) {
      if (tameUp(this, cfg(this, TM).tamePer ?? 12) >= 100) obedience(this, e);
    }
    if (pl.skillId === 'tmCall') {
      const t = besideOf(this, e);
      if (t) this.warpArm(e, t, { label: '呼び戻し', delay: 1, color: '#ffb020' });
    }
    if (pl.skillId === 'tmTreat') {
      const t = this.freeTilesAround?.(this.exp.hero.tx, this.exp.hero.ty, 1, 2, true)?.[0];
      if (t) { (this.exp.pickups ??= []).push({ x: t.x, y: t.y, kind: 'treat', by: e.id }); this.exp.refresh?.(); }
    }
  },
  choice(e, skillId, answer) {
    if (answer === 'accept' && tameUp(this, 25) >= 100) obedience(this, e);
  },
  drainMul(e, skillId) {
    const n = this.save.currentRun.tmTrain?.[skillId] ?? 0;
    return 1 + Math.min(cfg(this, TM).trainMax ?? 0.3, (cfg(this, TM).trainPer ?? 0.05) * n);
  },
  weights(e, actions, dist) {
    const tame = this.meter(TAME);
    const reach = 3 + Math.floor(tame / 20);
    for (const a of actions) {
      if (a.skillId === 'tmCall') a.weight = dist >= 3 && dist <= reach && !this.save.currentRun.warp ? a.weight * 2 : 0;
      if (a.skillId === 'tmBig') a.weight = tame >= 80 ? a.weight * 3 : a.weight * 0.3;
    }
  }
};
/** ごほうびを拾った（exploration.checkPickup から）：なつき度が上がり、その場で「よしよし」の拘束 */
export function pickTreat(c, pk) {
  const e = c.exp.units.find((u) => u.id === pk.by && u.hp > 0);
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 80, text: 'ごほうび……？（なつき度が上がった）', color: '#ffb020', size: 17, life: 1.6 });
  c.emit('se', { id: 'treatPick' });
  tameUp(c, 20);
  if (e && chebyshev(e.tx, e.ty, c.exp.hero.tx, c.exp.hero.ty) <= 2 && !c.bound) {
    say(c, e, 'treat');
    c.later(0.3, () => { if (c.exp.units.includes(e) && !c.bound) c.startBound(e, 'tmLap', true, { answer: 'charge', drainMul: 1 }); });
  }
}

// ---------------- 秘書のサキュバス ----------------
const SC = 'secretarySucc';
export const secretaryKit = {
  id: SC,
  /** ラブレターが当たった：名刺の印 */
  shotHit(e) {
    const run = this.save.currentRun;
    if (run.scCard === e.id) return;
    run.scCard = e.id;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 84, text: '💌 名刺の印（いつでも呼び出される）', color: '#ff4fa3', size: 16, life: 1.8 });
    this.emit('se', { id: 'loveLetter' });
    this.emit('log', 'girlNote', { text: `${e.name}のラブレター（名刺）を受け取ってしまった。${e.name}は、いつでも主人公を呼び出せる（倒せば消える）` });
  },
  skillHit(e, pl) {
    if (pl.skillId === 'scCall' && this.save.currentRun.scCard === e.id) {
      const t = besideOf(this, e);
      if (t) this.warpArm(e, t, { label: '呼び出し', delay: 1 });
    }
    if (pl.skillId === 'scSend' || pl.skillId === 'scBig') {
      // 転送：ほかの子（いちばん強い子）の隣へ
      const others = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u !== e && u.foxCloneOf == null);
      const to = others.sort((a, b) => b.level - a.level)[0] ?? e;
      const t = besideOf(this, to);
      if (t) this.warpArm(e, t, { label: pl.skillId === 'scBig' ? '重役会議への転送' : '転送', delay: 1 });
      if (pl.skillId === 'scBig') for (const u of others) { u.noticed = true; u.lured = true; }
    }
  },
  killed(e) {
    if (this.save.currentRun.scCard === e.id) this.save.currentRun.scCard = null;
  },
  weights(e, actions, dist) {
    const card = this.save.currentRun.scCard === e.id;
    for (const a of actions) {
      if (a.skillId === 'scCall') a.weight = card && dist >= 3 && !this.save.currentRun.warp ? a.weight * 3 : 0;
      if (a.skillId === 'scSend') a.weight = dist <= 3 && !this.save.currentRun.warp ? a.weight : 0;
      if (a.skillId === 'scBig') a.weight = card ? a.weight * 2 : a.weight * 0.2;
    }
  }
};

// ---------------- ミルクのお姉さん ----------------
const MM = 'milkMama';
export const milkMamaKit = {
  id: MM,
  skillHit(e, pl) {
    if (pl.skillId === 'mmShrink') {
      const run = this.save.currentRun;
      run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turnOf(this) + (cfg(this, MM).shrinkTurns ?? 4));
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: `ちいさくなった……（${cfg(this, MM).shrinkTurns ?? 4} ターン）`, color: '#ffc0d0', size: 18, life: 1.8 });
      this.emit('se', { id: 'shrinkDown' });
      this.emit('log', 'girlNote', { text: 'ミルクのお姉さんに、小さくされた（抱っこから抜けにくく、こぼれ拘束がとても強い）' });
    }
    if (pl.skillId === 'mmCradle') this.domainPlace(e, 'cradle', { r: 2, turns: cfg(this, MM).cradleTurns ?? 6, label: 'ゆりかご', color: '#ffc0d0' });
    if (pl.skillId === 'mmLull') this.handleEvents(this.conditions.addStatus('dreamFog', 2), e, pl.skillId);
  },
  /** ゆりかごの中で休んだ：吸われる。続けて休むと、寝落ち */
  domainTurn(e, d, inside) {
    if (d.domain !== 'cradle') return;
    const run = this.save.currentRun;
    const rested = inside && this.exp.lastWaitTurn != null && turnOf(this) - this.exp.lastWaitTurn <= 1;
    if (!rested) { run.mmRest = 0; return; }
    run.mmRest = (run.mmRest ?? 0) + 1;
    this.gimmickDrain(e, cfg(this, MM).restMp ?? 0.05, 'bust', 'ゆりかごで休んだ');
    if (run.mmRest >= (cfg(this, MM).sleepAfter ?? 2)) {
      run.mmRest = 0;
      this.handleEvents(this.conditions.addStatus('charmed', cfg(this, MM).sleepTurns ?? 2), e, null);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 90, text: 'ねんね……（寝落ちして、動けない）', color: '#ffc0d0', size: 19, life: 2.0 });
      this.emit('se', { id: 'lullaby' });
      say(this, e, 'sleep');
    }
  },
  weights(e, actions) {
    const small = this.shrunk?.();
    for (const a of actions) {
      if (a.skillId === 'mmMelt') a.weight = small ? a.weight * 3 : 0;
      if (a.skillId === 'mmShrink') a.weight = small ? 0 : a.weight * 1.5;
      if (a.skillId === 'mmBig') a.weight = this.conditions.has('charmed') ? a.weight * 4 : a.weight * 0.3;
    }
  }
};

// ---------------- ヴェールの踊り子 ----------------
const VD = 'veilDancer';
const beatOf = (c) => (Math.floor(turnOf(c) / 2) % 2 === 0 ? 'bust' : 'foot');
const FOOT_BEAT = new Set(['vdLegs', 'vdStep', 'vdCircle', 'vdSig']);
const BUST_BEAT = new Set(['vdSleeve', 'vdStage', 'vdBig', 'vdVeil', 'vdUlt', 'vdCenter', 'vdAsk']);
export const veilDancerKit = {
  id: VD,
  skillHit(e, pl) {
    if (pl.skillId === 'vdStage') this.domainPlace(e, 'stage', { r: 2, turns: cfg(this, VD).stageTurns ?? 6, label: '舞台', color: '#e0b060' });
    if (pl.skillId === 'vdCircle') {
      let n = 0;
      for (const s of [...(this.spills?.() ?? [])]) if (!this.spillLocked?.(s) && chebyshev(s.x, s.y, e.tx, e.ty) <= 2) { this.spillPick(e, s); n += 1; }
      if (n) this.emit('log', 'girlNote', { text: `踊りの輪の中の雫 ${n} つが、${e.name}のものになった` });
    }
  },
  /** 踊りの拍：胸・足の拍が 2 ターンずつ交互。拍の部位の技を選ぶ（頭上に拍を出す） */
  weights(e, actions) {
    const beat = beatOf(this);
    for (const a of actions) {
      if (!a.skillId) continue;
      if ((beat === 'foot' ? FOOT_BEAT : BUST_BEAT).has(a.skillId)) a.weight *= 2;
    }
    if (this.exp.map.isVisible?.(e.tx, e.ty) && e.vdBeatShown !== turnOf(this)) {
      e.vdBeatShown = turnOf(this);
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: beat === 'bust' ? '♪ 胸の拍' : '♪ 足の拍', color: '#e0b060', size: 13, life: 1.0, rise: 6 });
    }
  }
};

// ---------------- ステンドグラスの聖女 ----------------
const GS = 'glassSaint';
const GEMS = `${GS}.gems`;
const gemUp = (c, n) => addMeter(c, GEMS, n, { max: 6, label: '聖別した雫', color: '#b070e0', popupAt: 1 });
function sanctify(c, e, s) {
  if (c.meter(GEMS) >= 6) return false;
  e.gsHeld = (e.gsHeld ?? 0) + (s.exp ?? 0);
  c.spillPick(e, s);
  gemUp(c, 1);
  const p = c.body({ tx: s.x, ty: s.y });
  c.fx({ type: 'flow', from: { x: p.x, y: p.y - 10 }, to: { x: c.body(e).x, y: c.head(e).y + 20 }, shapes: ['heart', 'star'], colors: ['#b070e0', '#9fdcff', '#ffd36b'], count: 10, size: [3, 6], life: 0.5, glow: true });
  return true;
}
export const glassSaintKit = {
  id: GS,
  skillHit(e, pl) {
    if (pl.skillId === 'gsChapel') this.domainPlace(e, 'chapel', { r: 2, turns: cfg(this, GS).chapelTurns ?? 6, label: '聖堂', color: '#b070e0' });
    if (pl.skillId === 'gsGlass' && !this.bound) this.placeBarrier(e, { shape: 'cage', r: 1, turns: 6, hp: 2, label: 'ガラスの結界' });
    if (pl.skillId === 'gsSanctify') {
      for (const s of [...(this.spills?.() ?? [])]) if (s.kind === 'exp' && chebyshev(s.x, s.y, e.tx, e.ty) <= 3) sanctify(this, e, s);
    }
  },
  /** 聖堂の中で、だれかの技を受けた：こぼれて、聖女の胸の飾りへ */
  domainHit(e, d, attacker) {
    if (d.domain !== 'chapel' || Math.random() >= (cfg(this, GS).chapelSpill ?? 0.4)) return;
    const s0 = this.spills?.().length ?? 0;
    this.spillFrom?.(attacker ?? e, 1, { near: true, noCallout: true, label: '光の中で、こぼれた', log: '聖堂の光の中で、経験値がこぼれた' });
    for (const s of (this.spills?.() ?? []).slice(s0)) sanctify(this, e, s);
  },
  /** ガラスの結界が割れた：破片と一緒に、こぼれる */
  barrierBroken(e, b) {
    if (b?.label !== 'ガラスの結界') return;
    this.spillFrom?.(e, 1, { noCallout: true, label: 'ガラスの破片と一緒に、こぼれた', log: 'ガラスの結界を割って、経験値がこぼれた' });
  },
  drainMul() {
    return 1 + (cfg(this, GS).gemDrain ?? 0.08) * this.meter(GEMS);
  },
  /** 倒れた：聖別した雫が、床に戻る */
  killed(e) {
    const held = e.gsHeld ?? 0;
    if (held > 0) this.spillDrop?.({ x: e.tx, y: e.ty }, held, 1, 0);
    this.setMeter(GEMS, 0);
    this.exp.refresh?.();
  },
  weights(e, actions) {
    const gems = this.meter(GEMS);
    for (const a of actions) {
      if (a.skillId === 'gsBig') a.weight *= 0.4 + gems / 2;
      if (a.skillId === 'gsChapel') a.weight = this.heroDomain?.('chapel') ? 0 : a.weight * 1.5;
      if (a.skillId === 'gsGlass') a.weight = this.barriers?.().some((b) => b.owner === e.id) ? 0 : a.weight;
    }
  }
};

// ---------------- パンストのお姉さん ----------------
const HS = 'hoseOnee';
const footrestOwner = (c) => {
  const f = c.save.currentRun.footrest;
  if (!f || f.until < turnOf(c)) return null;
  return c.exp.units.find((u) => u.id === f.by && u.hp > 0) ?? null;
};
export const hoseOneeKit = {
  id: HS,
  skillHit(e, pl) {
    if (pl.skillId === 'hsRest') {
      this.save.currentRun.footrest = { by: e.id, until: turnOf(this) + (cfg(this, HS).restTurns ?? 4) };
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 84, text: '足置きにされた……（歩くたびに、足の裏で押される）', color: '#ff6fa8', size: 16, life: 2.0 });
    }
    if (pl.skillId === 'hsUlt') this.domainPlace(e, 'sole', { r: 2, turns: 6, label: '足裏の領域', color: '#ff6fa8' });
    if (pl.skillId === 'hsBig') e.hsSole = 0;   // 塗りこみ：くっついた雫を、ぜんぶ使った
  },
  /** 足置き：歩くたびに押されてこぼれ、雫は足の裏にくっつく */
  heroStep() {
    const e = footrestOwner(this);
    if (!e || this.bound) return;
    const s0 = this.spills?.().length ?? 0;
    this.spillFrom?.(e, 1, { near: true, noCallout: true, quiet: true, label: '踏まれて、こぼれた' });
    for (const s of (this.spills?.() ?? []).slice(s0)) { this.spillPick(e, s); e.hsSole = (e.hsSole ?? 0) + 1; }
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x + 30, y: this.head(this.exp.hero).y - 30, text: `ぎゅっ（足の裏に ${e.hsSole ?? 0}）`, color: '#ff6fa8', size: 13, life: 0.8, rise: 8 });
    this.emit('se', { id: 'soleStep' });
  },
  /** 塗りこみは、足の裏にくっついた数だけ強い。足裏の領域の中では、足の技が強い */
  drainMul(e, skillId) {
    let m = 1;
    if (skillId === 'hsBig') m *= 1 + (cfg(this, HS).solePer ?? 0.2) * (e.hsSole ?? 0);
    if (this.heroDomain?.('sole')) m *= cfg(this, HS).soleDomainMul ?? 1.3;
    return m;
  },
  weights(e, actions) {
    for (const a of actions) {
      if (a.skillId === 'hsBig') a.weight = (e.hsSole ?? 0) >= 3 ? a.weight * 4 : a.weight * 0.2;
      if (a.skillId === 'hsRest') a.weight = footrestOwner(this) ? 0 : a.weight * 1.5;
    }
  }
};
