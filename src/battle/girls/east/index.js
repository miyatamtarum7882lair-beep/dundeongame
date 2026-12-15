// File: src/battle/girls/east/index.js
// 東洋の町の子 6 人（2026-12-15。docs/new-girls-2/design.md 3 版）の看板のしくみ。数値は balance の girls[子のID].kit（data/eastGirls.js の EAST_GIRL_CFG）。どれも仮
//   クリア後のステージなので、看板のしくみだけを強めにした（HP・吸う量・拘束・我慢を削る量は、ふつうの子と同じ）
//   ほかのしくみに差しこむところ（札・鈴・おくすり・指わっか）は battle/combatEast.js。HUD の演出は ui/sealTagFx.js・ringStrokeFx.js・syringeFx.js・tipScratchFx.js
//   主人公は自分では歩かない（引き寄せ・運ぶは、女の子がする）。強い看板の技は、予告 1 ターン（data/eastGirls.js の windup）
import { webCfg } from '../../skillTree.js';
import { STAGE5_DIALOGUE } from '../../../data/dialogue/stage5.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick } from '../common.js';
import { weakPct } from '../../weakness.js';
import { clonesOfFox, isFoxClone, spawnFoxClone, aroundHero, vanishClones } from '../stage4/foxClones.js';

const PARTS = ['bust', 'hip', 'foot', 'hand', 'mouth'];
const PART_JA = { bust: '胸', hip: 'お尻', foot: '足', hand: '手', mouth: '口' };
const turnOf = (c) => c.exp?.turnCount ?? 0;
const cfg = (c, id) => webCfg(c.p, id, c.B)?.kit ?? {};
const hero = (c) => c.exp.hero;
const distTo = (c, e) => chebyshev(e.tx, e.ty, hero(c).tx, hero(c).ty);
const say = (c, e, key) => { const l = STAGE5_DIALOGUE[e?.speciesId]?.sys?.[key]; if (l && c.exp.units.includes(e)) c.speak(e, pick(l)); };
const note = (c, text, color = '#ff9fd0', { delay = 0, size = 16, dy = 96 } = {}) => {
  const h = hero(c);
  if (h) c.fx({ type: 'callout', delay, x: c.body(h).x, y: c.head(h).y - dy, text, color, size, life: 1.8 });
};
const log = (c, text) => c.emit('log', 'girlNote', { text });
const busy = (c) => Boolean(c.bound || c.solo || c.defeated || c.choice || c.encore || c.climax?.isClimax?.() || c.exp?.arena);
/** 主人公のいちばん弱い部位 */
const weakestPart = (c) => PARTS.reduce((a, b) => (weakPct(c.p, b) > weakPct(c.p, a) ? b : a), PARTS[0]);
/** 主人公が、いま小さいか */
const heroSmall = (c) => (c.save.currentRun.shrinkUntil ?? -1) >= turnOf(c);
/** 「ためらい」：断られたとき、その子の誘いの迷いを代わりに言う */
const waver = (c, e) => c.later?.(0.8, () => say(c, e, 'waver'));

// ---------------- 1 おあずけ札の仙女 ----------------
const SN = 'sealNymph';
export const sealNymphKit = {
  id: SN,
  skillHit(e, pl) {
    if (pl.skillId === 'snSeal') this.sealStart?.(e, cfg(this, SN).sealTurns ?? 8);
    if (pl.skillId === 'snBell') this.bellTagStart?.(e);
    if (pl.skillId === 'snPeel' && this.sealOn?.()) this.sealClear?.('peel', e);
  },
  /** 誘い：受けると札がのびる（無ければ貼られる）・濃さ +。断ると、札の字が一瞬「欲」に変わる（ためらい） */
  choice(e, skillId, answer) {
    if (skillId !== 'snAsk') return;
    const C = cfg(this, SN);
    if (answer === 'accept' || answer === 'timeout') {
      this.sealExtend?.(e, C.askTurns ?? 3);
      this.addDensity?.(C.askDensity ?? 30, { noMpCut: true });
      log(this, `おあずけを、自分から受け入れた（札 +${C.askTurns ?? 3} ターン・濃さ +${C.askDensity ?? 30}）`);
    } else if (answer === 'resist') {
      if (this.sealOn?.()) this.emit('sealTag', { phase: 'waver' });
      note(this, '札の字が、一瞬「欲」に……', '#ff8fd8', { size: 16 });
      waver(this, e);
    }
  },
  /** 歩くたび：鈴の札が鳴る */
  heroStep() {
    this.bellTagStep?.();
  },
  /** 彼女が倒れた：札は灰になる（果てずに済む） */
  killed(e) {
    if (this.seal?.id === e.id) { say(this, e, 'ash'); this.sealClear?.('ash'); }
  },
  weights(e, actions, dist) {
    const sealed = Boolean(this.sealOn?.());
    const ripe = sealed && (Boolean(this.limitOn?.()) || this.hs.mp <= this.hs.maxMp * 0.25 || (this.sealLeft?.() ?? 9) <= 1);
    for (const a of actions) {
      if (a.skillId === 'snSeal') a.weight = sealed ? 0 : a.weight * (dist <= 3 ? 6 : 2);   // 札が無ければ、まず札
      if (a.skillId === 'snPeel') a.weight = ripe ? a.weight * 8 : 0;                      // 限界・我慢わずか・切れる前に、はがしに来る
      if (a.skillId === 'snBell') a.weight = this.bellTagOn?.() ? 0 : a.weight * 1.5;
      if (a.skillId === 'snAsk') a.weight = sealed ? a.weight * 2 : a.weight * 0.6;
    }
  }
};

// ---------------- 2 幻の九尾：分身が得意 ----------------
const YF = 'yuFox';
const YF_MAIN_ONLY = new Set(['yfClone', 'yfBig', 'yfUlt', 'yfCenter', 'yfAsk', 'yfSig']);
/** となり（主人公の）の分身の数 */
const clonesNearHero = (c, main) => clonesOfFox(c, main).filter((u) => distTo(c, u) <= 1).length;
const mainOf = (c, u) => (isFoxClone(u) ? c.exp.units.find((x) => x.id === u.foxCloneOf && x.hp > 0) ?? null : u);
function foxSplit(c, e, n) {
  const C = cfg(c, YF);
  const spots = aroundHero(c).sort(() => Math.random() - 0.5);
  let made = 0;
  for (const t of spots) {
    if (made >= n) break;
    if (spawnFoxClone(c, e, { at: t, hpMul: C.hpMul ?? 0.3, max: C.cloneMax ?? 4 })) made += 1;
  }
  // まわりが詰まっていたら、彼女のそば
  for (let i = made; i < n; i++) if (spawnFoxClone(c, e, { hpMul: C.hpMul ?? 0.3, max: C.cloneMax ?? 4 })) made += 1;
  return made;
}
export const yuFoxKit = {
  id: YF,
  skillHit(e, pl) {
    if (pl.skillId === 'yfClone' && !isFoxClone(e)) {
      const n = foxSplit(this, e, cfg(this, YF).clonePer ?? 2);
      if (n) { say(this, e, 'clone'); note(this, `分身の術……（${clonesOfFox(this, e).length} 体）`, '#8fc8ff'); }
    }
    if (pl.skillId === 'yfBig' && !isFoxClone(e)) say(this, e, 'hug');
  },
  /** よけられても、分身は出る */
  skillMiss(e, pl) {
    if (pl.skillId === 'yfClone') yuFoxKit.skillHit.call(this, e, pl);
  },
  /** 入れ替わり：本体を叩くと、swapEvery ターンに 1 回、近くの分身と入れ替わる（叩いたのは分身） */
  defendSelf(e) {
    if (isFoxClone(e)) return null;
    const C = cfg(this, YF);
    if (turnOf(this) - (e.foxSwapAt ?? -99) < (C.swapEvery ?? 4)) return null;
    const cl = clonesOfFox(this, e).filter((u) => chebyshev(u.tx, u.ty, e.tx, e.ty) <= 3).sort((a, b) => chebyshev(a.tx, a.ty, e.tx, e.ty) - chebyshev(b.tx, b.ty, e.tx, e.ty))[0];
    if (!cl) return null;
    e.foxSwapAt = turnOf(this);
    const a = { x: e.tx, y: e.ty };
    e.moveTo(cl.tx, cl.ty); e.fromX = e.tx; e.fromY = e.ty;
    cl.moveTo(a.x, a.y); cl.fromX = a.x; cl.fromY = a.y;
    this.exp.refresh?.();
    const b = this.body(cl);
    const m = this.body(e);
    this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['dot', 'heart'], colors: ['#ffffff', '#8fc8ff'], count: 14, speed: [30, 100], size: [3, 8], life: 0.7 });
    this.fx({ type: 'callout', x: b.x, y: this.head(cl).y - 30, text: 'ぽんっ♡ 入れ替わり（叩いたのは、分身）', color: '#8fc8ff', size: 15, life: 1.4 });
    this.fx({ type: 'callout', delay: 0.25, x: m.x, y: this.head(e).y - 40, text: '本物は、こっち♡', color: '#ffd36b', size: 14, life: 1.4 });
    this.emit('se', { id: 'foxPoof', tx: cl.tx, ty: cl.ty, gain: 0.9 });
    this.emit('se', { id: 'heroBell', delay: 0.15, gain: 0.7 });
    say(this, e, 'swap');
    // 叩いたのは分身：分身は、ぽんと薄くなる
    cl.hp = Math.max(1, cl.hp - Math.ceil(cl.maxHp * 0.5));
    return { dodge: true };
  },
  /** 九尾の抱擁：となりの分身 1 体ごとに、吸う量 +hugPer */
  drainMul(e, skillId) {
    if (skillId !== 'yfBig' && skillId !== 'yfUlt') return 1;
    const main = mainOf(this, e) ?? e;
    return 1 + (cfg(this, YF).hugPer ?? 0.3) * clonesNearHero(this, main);
  },
  /** しっぽ巻き：となりの分身 1 体ごとに、強く */
  bindMul(e, b) {
    if (b?.skillId !== 'yfTail') return 1;
    const main = mainOf(this, e) ?? e;
    return 1 + (cfg(this, YF).tailPer ?? 0.2) * clonesNearHero(this, main);
  },
  /** 誘い：受けると、目を閉じて待ってしまう。分身が増えて囲む */
  choice(e, skillId, answer) {
    if (skillId !== 'yfAsk' || isFoxClone(e)) return;
    if (answer === 'accept' || answer === 'timeout') {
      const C = cfg(this, YF);
      const n = foxSplit(this, e, C.askClones ?? 2);
      if (n) note(this, `目を閉じて待っていたら……分身が ${n} 体、まわりに`, '#8fc8ff', { size: 17 });
    } else if (answer === 'resist') {
      for (const u of [e, ...clonesOfFox(this, e)]) this.fx({ type: 'callout', x: this.body(u).x, y: this.head(u).y - 30, text: '♪', color: '#8fc8ff', size: 15, life: 1.0 });
      waver(this, e);
    }
  },
  killed(e) {
    if (!isFoxClone(e)) vanishClones(this, e);
  },
  weights(e, actions, dist) {
    const clone = isFoxClone(e);
    const main = clone ? null : e;
    const n = main ? clonesOfFox(this, main).length : 0;
    const max = cfg(this, YF).cloneMax ?? 4;
    for (const a of actions) {
      if (clone && YF_MAIN_ONLY.has(a.skillId)) { a.weight = 0; continue; }
      if (a.skillId === 'yfClone') a.weight = n < max && dist <= 4 ? a.weight * (n ? 3 : 9) : 0;   // 分身が得意：いないうちは、まず分身
      if (a.skillId === 'yfBig' || a.skillId === 'yfUlt') a.weight *= main && clonesNearHero(this, main) >= 2 ? 4 : 0.4;
      if (a.skillId === 'yfTail') a.weight *= 1 + 0.5 * (main ? clonesNearHero(this, main) : 0);
    }
  }
};

// ---------------- 3 堕ちた聖騎士：指わっか ----------------
const FP = 'fallenPaladin';
export const fallenPaladinKit = {
  id: FP,
  /** 番：見えている 5 マス以内なら、ringEvery ターンに 1 回、離れた所から指の輪でしごく（となりなら、ふつうに襲う） */
  act(e) {
    if (busy(this) || e.hp <= 0) return false;
    if (e.intent?.skillId) return false;   // 予告した技は、そのまま
    const C = cfg(this, FP);
    const d = distTo(this, e);
    if (d < 2 || d > (C.ringR ?? 5)) return false;
    if (!this.exp.map.isVisible(e.tx, e.ty)) return false;   // 壁の陰・見えない所：輪は止まる
    if (turnOf(this) - (e.ringAt ?? -99) < (C.ringEvery ?? 2)) return false;
    e.ringAt = turnOf(this);
    e.noticed = true;
    this.ringStroke?.(e);
    return true;
  },
  /** 誘い：受けると、その場で果てる（ぜんぶ彼女の口へ）。断ると、指の輪をすぼめて、からかう */
  choice(e, skillId, answer) {
    if (skillId !== 'fpAsk') return;
    if (answer === 'accept') {
      this.later(0.6, () => {
        if (this.bound || this.solo || this.defeated || !this.exp.units.includes(e)) return;
        const prev = this.begging;
        this.begging = true;   // 自分から（限界の決まり・札の外）
        try { this.startSoloScene([e], { skillId: 'fpAsk', kind: 'skill', caption: 'しゃがんで、舌を出して待っている口へ' }); } finally { this.begging = prev; }
      });
      this.fallSting?.(0.5);   // 受けた分の 0.6 に足して、大きく
    } else if (answer === 'resist') {
      note(this, 'ちっちゃ♡（指の輪を、すぼめて笑う）', '#ffd36b', { size: 16 });
      waver(this, e);
    }
  },
  weights(e, actions, dist) {
    for (const a of actions) {
      if (a.skillId === 'fpSquat' || a.skillId === 'fpAsk') a.weight *= dist <= 3 ? 1.5 : 0.8;
    }
  }
};

// ---------------- 4 注射の小悪魔ナース ----------------
const NI = 'nurseImp';
export const nurseImpKit = {
  id: NI,
  /** はじめて見られたとき：主人公のいちばん弱い部位を、カルテに書く（番は使わない） */
  act(e) {
    if (e.chartPart || busy(this) || e.hp <= 0) return false;
    if (distTo(this, e) > 6 || !this.exp.map.isVisible(e.tx, e.ty)) return false;
    e.chartPart = weakestPart(this);
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 60, text: `カルテ：${PART_JA[e.chartPart]}がいちばん弱い`, color: '#e060d0', size: 16, life: 2.2 });
    this.emit('se', { id: 'pouchRummage', gain: 0.6 });
    say(this, e, 'chart');
    log(this, `${e.name}が、カルテを書いた（主人公のいちばん弱い部位：${PART_JA[e.chartPart]}。その子の技は、そこを狙って、よく効く）`);
    return false;
  },
  skillHit(e, pl) {
    if (pl.skillId === 'niShot' || pl.skillId === 'niBig') this.doseAdd?.(e, 1);
    if (pl.skillId === 'niFall') this.fallBoostStart?.(e);
  },
  /** カルテの部位を狙う：その子の技は、よく効く */
  drainMul(e) {
    return e.chartPart ? cfg(this, NI).chartMul ?? 1.25 : 1;
  },
  choice(e, skillId, answer) {
    if (skillId !== 'niAsk') return;
    if (answer === 'accept' || answer === 'timeout') this.doseAdd?.(e, cfg(this, NI).askDose ?? 2);
    else if (answer === 'resist') waver(this, e);
  },
  weights(e, actions) {
    const dose = this.eastDose?.() ?? 0;
    const max = cfg(this, NI).doseMax ?? 3;
    for (const a of actions) {
      if (a.skillId === 'niShot') a.weight = dose < max ? a.weight * 3 : a.weight * 0.2;
      if (a.skillId === 'niFall') a.weight = this.fallBoostOn?.() ? 0 : a.weight * 2;
    }
  }
};

// ---------------- 5 お世話係のチャイナメイド：小さくするのが得意 ----------------
const PM = 'pandaMaid';
function shrinkBy(c, e, turns) {
  const run = c.save.currentRun;
  const n = turns + (c.markAdd?.('shrinkTurns') ?? 0);
  run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turnOf(c)) + n;   // 重ねがけで、さらにのびる
  const left = run.shrinkUntil - turnOf(c);
  const h = hero(c);
  const hb = c.body(h);
  c.fx({ type: 'ring', x: hb.x, y: hb.y - 16, r: 70, color: '#ffffff', width: 4, alpha: 0.9, life: 0.7 });
  c.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart'], colors: ['#ffffff', '#9fd0ff', '#ff9fd0'], count: 18, r0: 80, r1: 6, turns: 1.2, life: 0.8, size: [4, 8], glow: true });
  c.fx({ type: 'callout', x: hb.x, y: c.head(h).y - 90, text: `ちっちゃくされた……（あと ${left} ターン）`, color: '#9fd0ff', size: 20, life: 1.8, wobble: 0.06 });
  c.emit('se', { id: 'shrinkDown', gain: 0.9 });
  say(c, e, 'shrink');
  log(c, `${e.name}に、ちっちゃくされた（あと ${left} ターン。そのあいだ、彼女の技がよく効き、抜け出しにくい。抱っこ・足裏ふみふみ）`);
  c.exp.refresh?.();
}
export const pandaMaidKit = {
  id: PM,
  skillHit(e, pl) {
    if (pl.skillId === 'pmShrink') shrinkBy(this, e, cfg(this, PM).shrinkTurns ?? 10);
  },
  /** 小さいあいだ：彼女の技は、ぜんぶ強い */
  drainMul(e) {
    return heroSmall(this) ? cfg(this, PM).smallMul ?? 1.3 : 1;
  },
  /** 小さいあいだの拘束：抜け出す手間 ×escapeMul。抱っこは、哺乳瓶 */
  bindStart(e, skillId) {
    if (!this.bound) return;
    if (heroSmall(this)) this.bound.styleEscapeMul = (this.bound.styleEscapeMul ?? 1) * (cfg(this, PM).escapeMul ?? 1.5);
    if (skillId === 'pmHold') { say(this, e, 'hold'); this.emit('se', { id: 'carryLift', gain: 0.8 }); }
  },
  choice(e, skillId, answer) {
    if (skillId !== 'pmAsk') return;
    const C = cfg(this, PM);
    if (answer === 'accept' || answer === 'timeout') {
      // 我慢はすこし戻る。そのかわり濃さが大きく上がり、小さいのがのびる（差し引き損）
      const hs = this.hs;
      const add = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * (C.askMp ?? 0.15)));
      if (add > 0) hs.mp += add;
      this.addDensity?.(C.askDensity ?? 40, { noMpCut: true });
      shrinkBy(this, e, C.askTurns ?? 4);
      say(this, e, 'milk');
      this.emit('se', { id: 'manaDrip', gain: 0.7 });
      log(this, `哺乳瓶を、自分から（我慢 +${add}・濃さ +${C.askDensity ?? 40}・小さいのが ${C.askTurns ?? 4} ターンのびた）`);
    } else if (answer === 'resist') waver(this, e);
  },
  weights(e, actions, dist) {
    const small = heroSmall(this);
    for (const a of actions) {
      if (a.skillId === 'pmShrink') a.weight = small && (this.save.currentRun.shrinkUntil - turnOf(this)) > 4 ? 0 : a.weight * (dist <= 3 ? 5 : 1.5);
      if (a.skillId === 'pmHold') a.weight = small ? a.weight * 4 : 0;   // 抱っこは、小さいときだけ
      if (a.skillId === 'pmLap') a.weight *= small ? 0.5 : 1;
    }
  }
};

// ---------------- 6 金ビキニのギャル：先っぽカリカリ・たまたまもみもみ ----------------
const GB = 'goldBikini';
/** 先っぽカリカリ：濃さの管の先っぽを、ネイルで n 回。もみもみが重なっているほど、よく上がる */
function tipScratch(c, e, n) {
  const C = cfg(c, GB);
  const stacks = c.kneadOn?.() ? c.knead?.stacks ?? 0 : 0;
  const per = (C.scratchDensity ?? 14) * (1 + (C.kneadSyn ?? 0.3) * stacks);
  const color = c.theme(e)?.main ?? '#ffc23a';
  c.emit('tipScratch', { n, color, stacks });
  say(c, e, 'scratch');
  let total = 0;
  for (let i = 0; i < n; i++) {
    c.later(0.15 + 0.42 * i, () => {
      if (c.defeated) return;
      total += c.addDensity?.(per, { noMpCut: true }) ?? 0;
      c.emit('se', { id: 'nailScratch', gain: 0.9 });
      if (i === n - 1) log(c, `${e.name}に、濃さの管の先っぽを ${n} 回、カリカリされた（濃さ +${Math.round(total)}${stacks ? `・もみもみ ×${stacks} で、よく上がる` : ''}）`);
    });
  }
}
export const goldBikiniKit = {
  id: GB,
  skillHit(e, pl) {
    if (pl.skillId === 'gbScratch') tipScratch(this, e, cfg(this, GB).scratchN ?? 3);
  },
  choice(e, skillId, answer) {
    if (skillId !== 'gbAsk') return;
    if (answer === 'accept' || answer === 'timeout') tipScratch(this, e, (cfg(this, GB).scratchN ?? 3) * (cfg(this, GB).askScratch ?? 2));
    else if (answer === 'resist') { note(this, '「ふーん」（ネイルを見せびらかして笑う）', '#ffc23a', { size: 16 }); waver(this, e); }
  },
  weights(e, actions, dist) {
    for (const a of actions) {
      if (a.skillId === 'gbScratch') a.weight *= dist <= 1 ? (this.kneadOn?.() ? 6 : 3) : 1;   // もみもみのあとは、カリカリ
    }
  }
};

export const EAST_KITS = Object.fromEntries([sealNymphKit, yuFoxKit, fallenPaladinKit, nurseImpKit, pandaMaidKit, goldBikiniKit].map((k) => [k.id, k]));
