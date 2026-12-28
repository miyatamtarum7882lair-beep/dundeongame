// File: src/battle/girls/stage3/kissBunny.js
// 投げキッスのバニー（docs/stage3/design.md 5-2）のしくみ。
//   リアルタイムの投げキッス：見えていれば、ターンに関係なく throw.everySec 秒ごとに、唇（ハート）を投げる。
//     投げる 0.4 秒前に、唇がきらっと光る（予告）。ハートは目に見える速さ（speedTiles マス/秒）で、投げた瞬間の主人公のマスへ飛ぶ。
//     着いたときに主人公がそのマスにいれば当たり（我慢が削れ、唇の跡 +1）。外れたキスは床に 3 ターン残り、踏むと跡 +1
//   唇の跡（kissBunny.lips。0〜5）：多いほど、彼女の口の技が深い。5 で得意技「舌を絡める深いキス」
//   負けの証：唇の跡が満ちたまま、彼女で果てると「唇の跡」（画面のふちの唇。data/defeatMarks.js）
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg, treeFlag } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { addMeter, pick } from '../common.js';
import { webShot } from '../../skillTree.js';
import { blownKissCfg, hitPart, kissApproach, kissLeadIn, kissPitch } from '../../blownKiss.js';

const ID = 'kissBunny';
const K_LIPS = 'kissBunny.lips';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B);   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）
const AIM_SEC = 0.4;
const THROW_PITCH = 1.02;   // 投げた音の高さ（2026-12-25。ほかの子は data/girlShots.js の se.pitch）

export const lipsOf = (c) => c.meter(K_LIPS);

function addLips(c, n) {
  return addMeter(c, K_LIPS, n, { max: cfg(c).marksMax, label: '唇の跡', color: '#ff4f7a', popupAt: 1 });
}

/**
 * リアルタイムの投げキッスの強さの段（0〜3。スキルウェブ：ぷるぷる唇 kb.markFx・キスマークのしるし kb.markFx2・唇の極み kb.markFx3）。
 *   段が上がるほど、当たったときのハートが大きく多く、画面にキスマークが残る（1 段 1 つ・2 段 2 つ・3 段 3 つ）
 */
export function throwFxTier(c) {
  return ['kb.markFx', 'kb.markFx2', 'kb.markFx3'].filter((id) => treeFlag(c.p, ID, id, c.B)).length;
}

// 当たったときの音（2026-11-29）：連続の数で変わる。投げた子の方向から聞こえる（tx・ty）
const HIT_SE = [
  [{ id: 'kissLayer' }],
  [{ id: 'kissSample' }, { id: 'lipSmack', delay: 0.12 }],
  [{ id: 'hunterKiss' }, { id: 'kissLayer', delay: 0.1 }],
  [{ id: 'vacuumKiss' }, { id: 'lipSmack', delay: 0.2 }],
  [{ id: 'deepDrainKiss' }, { id: 'kissLayer', delay: 0.08, double: true }]
];
const hitSeOf = (s) => HIT_SE[Math.min(HIT_SE.length - 1, s - 1)] ?? HIT_SE[0];
const hitGainOf = (s) => 0.9 + 0.08 * s;
const STREAK_LINES = ['', 'もういっこ♡', 'ほら、また当たった♡', 'よけないの？ ……キス、好きなんだ', 'もう、唇だらけ♡', 'ぜんぶ、うちのキスでいっぱい♡'];

/** 連続で当たった数（streakSec 秒のうち。外れると切れる） */
export const kissStreakOf = (c) => c.exp?.kbStreak?.n ?? 0;

/** 唇が主人公に当たった（飛んできたキス・床に残ったキスを踏んだ）。2026-11-28：投げキッスでは果てない（我慢が尽きても、それ以上は削れない） */
function kissLanded(c, e, { floor = false } = {}) {
  const C = cfg(c).throw;
  const n = addLips(c, 1);
  // 連続（2026-11-29）：飛んできたキスが続けて当たるほど、エスカレートする
  const st = (c.exp.kbStreak ??= { n: 0, sec: 0 });
  if (!floor) { st.n = Math.min(C.streakMax ?? 8, st.n + 1); st.sec = 0; }
  const s = floor ? 0 : st.n;
  if (e && c.exp.units.includes(e) && !floor) c.gimmickDrain(e, C.mpRate * (1 + 0.1 * n) * (C.hitMul ?? 1) * (1 + (C.streakPer ?? 0) * Math.max(0, s - 1)) * webShot(c.p, ID, c.B).power, 'mouth', '投げキッス', { noFinish: true, soft: true });
  if (!floor) { kissHitFx(c, e, s, C); return; }
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const tier = throwFxTier(c);
  c.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: ['#ff4f7a', '#ffd6ec', ...(tier >= 2 ? ['#ffffff'] : [])], count: 10 + 8 * tier, speed: [40, 120 + 30 * tier], size: [5, 9 + 3 * tier], life: 0.6 + 0.15 * tier, glow: true });
  if (tier >= 1) c.fx({ type: 'ring', x: hb.x, y: c.head(hero).y + 4, r: 26 + 10 * tier, color: '#ff4f7a', width: 3, alpha: 0.8, life: 0.6 });
  if (tier >= 2) c.fx({ type: 'wash', color: '#ff4f7a', alpha: 0.1 + 0.05 * tier, mode: 'edge', life: 0.7, inSec: 0.05 });
  c.fx({ type: 'callout', x: hb.x + 30, y: c.head(hero).y - 30, text: floor ? 'ちゅっ……（床のキスを踏んだ）' : 'ちゅっ♡', color: '#ff4f7a', size: 18 + 3 * tier, life: 1.0, rise: 12 });
  if (tier >= 1) c.emit('screenKissMark', { n: tier });   // 画面にキスマーク（段の数だけ）
  if (floor) c.emit('se', tier >= 1 ? { id: 'kissLayer', params: { double: tier >= 2 } } : { id: 'kissAir', gain: 0.8 });
}

/** 飛んできたキスが当たった：演出・音（投げた子の方向から）・まき散らし・連続の効果 */
function kissHitFx(c, e, s, C) {
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const hy = c.head(hero).y;
  const from = e && c.exp.units.includes(e) ? e : null;
  const k = Math.min(1, (s - 1) / 4);
  // 唇の光線と、顔に咲くキスマーク
  if (from) c.fx({ type: 'beam', from: { x: c.body(from).x, y: c.head(from).y + 8 }, to: { x: hb.x, y: hy + 6 }, color: '#ff4f7a', width: 6 + 4 * k, life: 0.35 });
  c.fx({ type: 'burst', x: hb.x, y: hy + 4, shapes: ['lips', 'heart', 'heartLine'], colors: ['#ff4f7a', '#ffd6ec', '#ffffff'], count: 16 + 10 * s, speed: [60, 160 + 40 * s], size: [6, 11 + 2 * s], life: 0.8, gravity: -40, glow: true });
  c.fx({ type: 'ring', x: hb.x, y: hy + 4, r: 36 + 14 * s, color: '#ff4f7a', width: 4, alpha: 0.9, life: 0.6 });
  c.fx({ type: 'wash', color: '#ff4f7a', alpha: Math.min(0.35, 0.1 + 0.05 * s), mode: 'edge', life: 0.8, inSec: 0.04 });
  { const m = Math.min(5, throwFxTier(c) + s - 1); if (m >= 1) c.emit('screenKissMark', { n: m, scale: 1 + 0.4 * webShot(c.p, ID, c.B).grow }); }   // 画面のキスマーク：ウェブの段 ＋ 連続の 2 回目から
  if (s >= 3) c.fx({ type: 'shake', power: Math.min(2, 0.5 + 0.25 * s) });
  if (s >= 4) c.fx({ type: 'flash', color: '#ff4f7a', alpha: Math.min(0.4, 0.15 + 0.05 * s) });
  c.fx({ type: 'callout', x: hb.x + 34, y: hy - 34 - 4 * Math.min(5, s), text: s >= 2 ? `ちゅっ♡ ×${s}` : 'ちゅっ♡', color: '#ff4f7a', size: 20 + 4 * Math.min(5, s), life: 1.2, rise: 14, wobble: 0.08 });
  // 音：連続の数で変わる・投げた子の方向から
  const ear = c.shotEarOf?.(from) ?? null;   // 左右から：その耳からだけ（2026-11-29）
  const at = ear ? { ear } : from ? { tx: from.tx, ty: from.ty } : {};
  const BK = blownKissCfg(c.B);
  for (const x of hitSeOf(s)) c.emit('se', { ...at, id: x.id, delay: x.delay ?? 0, gain: hitGainOf(s), params: { double: Boolean(x.double), ...hitPart(BK, x.id) } });
  // まき散らし（2026-11-29）：当たると、経験値がこぼれる。連続 2 回ごとに +1・4 連から能力も
  c.spillFrom?.(from ?? e, (C.spill ?? 1) + Math.floor((s - 1) / 2), { piece: s >= 4 && Math.random() < 0.3, label: s >= 2 ? `投げキッスで、こぼれた（連続 ×${s}）` : '投げキッスで、こぼれた', log: `投げキッスが当たって、経験値がこぼれた${s >= 2 ? `（連続 ×${s}）` : ''}` });
  // 連続の効果
  if (s === 3) c.handleEvents(c.conditions.addStatus('charmed', 2), from, null);
  if (s === 4) c.handleEvents(c.conditions.addStatus('gazeLocked', 2), from, null);
  if (s >= 5) { c.handleEvents(c.conditions.addStatus('weakExposed', 2), from, null); addLips(c, 1); }
  if (s >= 2 && from && STREAK_LINES[Math.min(STREAK_LINES.length - 1, s)]) c.later(0.3, () => { if (c.exp.units.includes(from)) c.speak(from, STREAK_LINES[Math.min(STREAK_LINES.length - 1, s)]); });
  if (s >= 3) c.emit('log', 'girlNote', { text: `投げキッスが ${s} 回続けて当たった……${s === 3 ? '魅了された' : s === 4 ? '目が離せない' : '吸われやすい'}` });
  // 当たった向き（正面・背後・左右）と、1 ターンの数（2026-11-29。combatShots.js）
  c.shotDirFx?.(from, 'kiss', { seId: 'kissLayer', color: '#ff4f7a', scale: 1 + 0.5 * webShot(c.p, ID, c.B).grow });   // 育ち方：唇が大きくなる
  c.shotStreakHit?.(from ?? e, ID);   // 連続ヒット（2026-12-01。前は shotCount）
  // 2026-11-29：横から当たっても、耳拘束には移らない（遠距離攻撃は、遠距離のまま）
}

export const kissBunnyKit = {
  id: ID,
  rangedRealtime: true,   // 2026-12-03：技を受けているあいだは止まる（combatGirls.girlRealtime）

  /** リアルタイム：投げキッス（予告 → 飛ぶ → 当たり／外れて床に残る） */
  realtime(dt) {
    const C = cfg(this).throw;
    const hero = this.exp.hero;
    const kisses = (this.exp.kbKisses ??= []);
    // 飛んでいるキス
    const st = this.exp.kbStreak;
    if (st?.n) { st.sec += dt; if (st.sec > (C.streakSec ?? 8)) st.n = 0; }   // しばらく当たらないと、連続は切れる
    for (const k of [...kisses]) {
      k.t += dt;
      // 飛んでいるあいだ：近づいてくる音（そのキスのいる方向から。2026-11-29）
      const u = Math.min(1, k.t / k.dur);
      const BK = blownKissCfg(this.B);   // 2026-12-25：「ちゅっ」のかわりに、近づく合図（battle/blownKiss.js）
      if (BK) {
        kissApproach(this, BK, k, kissPitch(BK, THROW_PITCH, k.size));
        k.sfx1 = k.sfx2 = true;
        const s = Math.min(C.streakMax ?? 8, (st?.n ?? 0) + 1);   // 当たったら、何連になるか
        if (!k.leadIn && BK.hitLead?.[hitSeOf(s)[0].id]) {
          const from = this.exp.units.find((x) => x.id === k.owner) ?? null;
          const on = Boolean(hero) && hero.tx === k.tx && hero.ty === k.ty && !this.bound && !this.defeated && !this.climax.isAfterglow?.();
          kissLeadIn(this, BK, k, { id: hitSeOf(s)[0].id, gain: hitGainOf(s) }, this.shotHitAt(from), on);
        }
      }
      if (!k.sfx1 && u >= 0.45) { k.sfx1 = true; this.emit('se', { id: 'kissAir', tx: k.fx + (k.tx - k.fx) * u, ty: k.fy + (k.ty - k.fy) * u, gain: 0.45 }); }
      if (!k.sfx2 && u >= 0.8) { k.sfx2 = true; this.emit('se', { id: 'kissAir', tx: k.fx + (k.tx - k.fx) * u, ty: k.fy + (k.ty - k.fy) * u, gain: 0.6 }); }
      if (k.t < k.dur) continue;
      kisses.splice(kisses.indexOf(k), 1);
      const owner = this.exp.units.find((u) => u.id === k.owner);
      if (hero && hero.tx === k.tx && hero.ty === k.ty && !this.bound && !this.defeated && !this.climax.isAfterglow?.()) kissLanded(this, owner);   // 余韻のあいだは、効かない（2026-11-30）
      else if (hero && hero.tx === k.tx && hero.ty === k.ty) { /* 余韻：ほどけて消える（床にも残らない） */ }
      else if (this.exp.map.isWalkable(k.tx, k.ty)) {
        if (this.exp.kbStreak?.n >= 2 && owner) this.speak(owner, 'あ、よけた……連続、切れちゃった');
        if (this.exp.kbStreak) this.exp.kbStreak.n = 0;   // 外れた：連続が切れる
        this.shotStreakMiss?.(owner);   // 連続ヒット（2026-12-01）も切れる
        if (BK && !this.bound && !this.defeated && this.exp.map.isVisible(k.tx, k.ty)) this.emit('se', { id: 'missWhoosh', tx: k.tx, ty: k.ty, gain: BK.missGain });   // 2026-12-25：よけた音（前は無音）
        (this.exp.kbLips ??= []).push({ x: k.tx, y: k.ty, until: (this.exp.turnCount ?? 0) + 3 });
        if (owner && Math.random() < 0.3) this.speak(owner, pick(SYS.miss));
      }
    }
    if (!hero || this.bound || this.solo || this.defeated || this.choice || this.climax.isClimax() || this.climax.isAfterglow?.()) return;
    for (const e of this.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== ID || e.hp <= 0) continue;
      if (!this.exp.map.isVisible(e.tx, e.ty) || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > C.range) { e.kbTimer = 0; e.kbAim = null; continue; }
      if (e.kbAim != null) {
        e.kbAim -= dt;
        if (e.kbAim > 0) continue;
        e.kbAim = null;
        const dist = Math.max(1, Math.hypot(hero.tx - e.tx, hero.ty - e.ty));
        const SM = this.shotStreakMods?.(e) ?? { k: 0, sizeMul: 1, speedMul: 1 };   // 連続ヒット（2026-12-01）：大きく・遅く
        kisses.push({ owner: e.id, fx: e.tx, fy: e.ty, tx: hero.tx, ty: hero.ty, t: 0, size: SM.sizeMul, dur: dist / (C.speedTiles * webShot(this.p, ID, this.B).speed * (this.B.shots?.speedMul ?? 1) * SM.speedMul) });
        const BK = blownKissCfg(this.B);
        this.emit('se', { id: 'kittenBlowKiss', tx: e.tx, ty: e.ty, gain: 0.8, ...(BK ? { pitch: kissPitch(BK, THROW_PITCH, SM.sizeMul) } : {}) });   // 投げた音（彼女の方向から。2026-12-25：大きいほど低く）
        this.emit('anim', { unit: e, tag: 'attack_down' });
        if (Math.random() < 0.4) this.speak(e, pick(SYS.throw));
        continue;
      }
      e.kbTimer = (e.kbTimer ?? 0) + dt;
      if (e.kbTimer < C.everySec * webShot(this.p, ID, this.B).every) continue;   // ウェブが進むほど、短い間隔
      e.kbTimer = 0;
      const SM = this.shotStreakMods?.(e) ?? { k: 0, aimMul: 1, sizeMul: 1 };   // 連続ヒット（2026-12-01）：溜めが長く・大きく
      const aim = AIM_SEC * SM.aimMul;
      e.kbAim = aim;   // 予告：唇がきらっと光る
      const b = this.body(e);
      this.fx({ type: 'burst', x: b.x, y: this.head(e).y + 8, shapes: ['heart'], colors: ['#ff4f7a', '#ffffff'], count: 6 + 4 * SM.k, speed: [20, 50], size: [4 * SM.sizeMul, 7 * SM.sizeMul], life: aim, glow: true });
      this.fx({ type: 'ring', x: b.x, y: this.head(e).y + 8, r: 14 * SM.sizeMul, color: '#ff4f7a', width: 3 + SM.k, alpha: 0.9, life: aim });
      if (SM.k > 0) this.shotStreakTaunt?.(e, { look: { color: '#ff4f7a' } }, SM, aim);
    }
  },

  /** 主人公が、床に残ったキスを踏んだ */
  heroStep(x, y) {
    const list = this.exp.kbLips ?? [];
    const i = list.findIndex((l) => l.x === x && l.y === y);
    if (i < 0) return;
    list.splice(i, 1);
    kissLanded(this, null, { floor: true });
  },

  /** ターンの終わり：床のキスは 3 ターンで消える */
  turnEnd() {
    const turn = this.exp.turnCount ?? 0;
    if (this.exp.kbLips) this.exp.kbLips = this.exp.kbLips.filter((l) => l.until > turn);
  },

  /** 唇の跡が多いほど、彼女の口の技が深い（1 つごと +10%）。舌なめずりは、さらに跡の数だけ */
  drainMul(e, skillId) {
    const n = lipsOf(this);
    let m = 1 + 0.1 * n;
    if (skillId === 'kbLick') m *= 1 + 0.15 * n;
    return m;
  },

  skillHit(e, pl) {
    if (['kbPeck', 'kbRain', 'kbWink'].includes(pl.skillId)) addLips(this, pl.skillId === 'kbRain' ? 2 : 1);
    if (pl.skillId === 'kbAsk') addLips(this, 2);   // 「目、閉じて？」が当たった
  },

  choice(e, skillId, answer) {
    if (answer === 'accept') addLips(this, cfg(this).marksMax);   // 目を閉じた：跡が一気に満ちる
  },

  /** 跡が満ちたまま、彼女で果てた：負けの証 */
  climaxStart() {
    const by = this.climaxBinders?.().some((b) => b.unit?.speciesId === ID);
    if (by && lipsOf(this) >= cfg(this).marksMax) this.gainMark('kissBunny', 1, { delay: 1.4 });
  },

  /** 得意技は、跡が満ちてから */
  weights(e, actions, dist) {
    const full = lipsOf(this) >= cfg(this).marksMax;
    for (const a of actions) {
      if (a.skillId === 'kbBig') a.weight = full && dist <= 1 ? a.weight * 6 : 0;
      if (a.skillId === 'kbLick') a.weight *= lipsOf(this) >= 2 ? 1.8 : 0.4;
      if (a.skillId === 'kbRain') a.weight *= dist >= 2 ? 1.8 : 0.6;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
