// File: src/battle/girls/summon/index.js
// 召喚の子 7 人（2026-12-12。docs/summon-girls/design.md）の看板のしくみ。数値は balance の girls[子のID].kit（data/summonGirls.js の SUMMON_GIRL_CFG）。どれも仮
//   全員：耐性のぴゅっぴゅが得意（技が当たるたびに、チャームポイントの部位の耐性から先に、ふつうの子の 2 倍を搾る。0 より下でも搾れる）。
//         しっぽのある子は、しっぽでちゅうちゅう吸う（ui/statSqueezeFx.js の「しっぽ」の型。combatWeakness.lossPopup が表の tail を見る）
//   たまっていくもの（girlMeters）：'hornNun.sin'・'roseBride.mero'・'moonWolf.photo'・'goldEmpress.paid'
//   主人公は自分では歩かない：運ぶ・引く・ワープは、どれも女の子がする（warpArm・pullHeroToward）
//   まとめてどっぴゅん♡（2026-12-12。全員の技。予告 1 ターン）：耐性をぜんぶまとめて、束ごと搾る（ui/statSqueezeFx.js の「まとめて」）。
//     ウェブで、鍛えた能力（攻撃力・会心率）もいっしょに搾るようになる。数値は kit の doppyun*（data/summonGirls.js の SUMMON_KIT_COMMON）
import { webCfg } from '../../skillTree.js';
import { STAGE5_DIALOGUE } from '../../../data/dialogue/stage5.js';
import { SUMMON_TABLE, SUMMON_COMMON, DOPPYUN_SKILLS } from '../../../data/summonGirls.js';
import { ENEMIES_BY_ID } from '../../../data/enemies.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';
import { expNeeded } from '../../damage.js';
import { tentacleOf } from '../../../data/tentacles.js';   // 触手（2026-12-17）

const turnOf = (c) => c.exp.turnCount ?? 0;
const say = (c, e, key) => { const l = STAGE5_DIALOGUE[e.speciesId]?.sys?.[key]; if (l && c.exp.units.includes(e)) c.speak(e, pick(l)); };
const cfg = (c, id) => webCfg(c.p, id, c.B)?.kit ?? {};
const hero = (c) => c.exp.hero;
const distTo = (c, e) => chebyshev(e.tx, e.ty, hero(c).tx, hero(c).ty);
const alive = (c, sp) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === sp);
const log = (c, text) => c.emit('log', 'girlNote', { text });
function note(c, text, color = '#ff9fd0', { delay = 0, size = 16, dy = 96 } = {}) {
  const h = hero(c);
  if (!h) return;
  c.fx({ type: 'callout', delay, x: c.body(h).x, y: c.head(h).y - dy, text, color, size, life: 1.8 });
}
/** 果てさせた子たち（拘束していた子・ひとりで果てさせた子） */
function climaxers(c) {
  return [...(c.climaxBinders?.() ?? []).map((b) => b.unit), c.climaxBy, ...(c.solo?.units ?? [])].filter(Boolean);
}
const byHer = (c, id) => climaxers(c).some((u) => u?.speciesId === id);

// ---------------- 全員：耐性のぴゅっぴゅ ----------------
/**
 * 耐性を搾る：チャームポイントの部位から先に（表の sourceAttrs の順。下限に着いていたら次の部位）。ふつうの子の resistMul 倍。
 *   0 より下でも搾れる（下限は balance.resist.floor）。しっぽのある子は、しっぽで吸う（lossPopup が表の tail を見る）。搾った量
 */
export function squeezeResist(c, e, { mul = 1, attr = null, tail } = {}) {
  if (!e || !c.p?.resistances || !c.harvestTake) return 0;
  const floor = c.B.resist?.floor ?? -100;
  const parts = attr ? [attr] : (ENEMIES_BY_ID[e.speciesId]?.sourceAttrs ?? [ENEMIES_BY_ID[e.speciesId]?.attr ?? 'bust']);
  const a = parts.find((p) => (c.p.resistances[p] ?? 0) > floor) ?? null;
  if (!a) return 0;
  const amt = Math.max(1, Math.round((SUMMON_COMMON.resistPer ?? 3) * (SUMMON_COMMON.resistMul ?? 2) * mul * (cfg(c, e.speciesId).squeezeMul ?? 1)));
  return c.harvestTake(e, 'resist', a, Math.min(amt, (c.p.resistances[a] ?? 0) - floor), { quiet: true, delay: 0.35, tail });
}

/** レベルが目の前で移る：主人公のレベルを n 下げ、その子のレベルを n 上げる。数字を 2 つ並べて見せる */
export function levelTransfer(c, e, n, label = 'レベル') {
  n = Math.max(1, Math.round(n));
  const hs = c.hs;
  const minLv = c.B.bound?.expDrainMinLevel ?? 1;
  const can = Math.max(0, hs.level - minLv);
  const k = Math.min(n, can);
  if (k <= 0 || !c.loseMatchedExp) return 0;
  let exp = hs.exp ?? 0;
  for (let i = 1; i <= k; i++) exp += expNeeded(Math.max(1, hs.level - i), c.B);
  const lv0 = hs.level;
  c.loseMatchedExp(exp, e);
  const moved = Math.max(0, lv0 - hs.level);
  if (!moved) return 0;
  e.level += moved;
  const h = hero(c);
  const hb = c.body(h);
  const eb = c.body(e);
  // 続けて移ったときは、数字が重ならないよう少しずつ上へ
  const tNow = Date.now();
  c.lvTfStack = tNow - (c.lvTfAt ?? 0) < 900 ? Math.min(3, (c.lvTfStack ?? 0) + 1) : 0;
  c.lvTfAt = tNow;
  const dy = c.lvTfStack * 22;
  c.fx({ type: 'callout', x: hb.x - 40, y: c.head(h).y - 128 - dy, text: `勇者 Lv ${hs.level}（-${moved}）`, color: '#9fe3ff', size: 17, life: 1.4, rise: 10 });
  c.fx({ type: 'callout', x: eb.x + 40, y: c.head(e).y - 128 - dy, text: `${e.name} Lv ${e.level}（+${moved}）`, color: c.theme(e).main, size: 17, life: 1.4, rise: 10 });
  c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: eb.x, y: c.head(e).y + 10 }, shapes: ['heart', 'star'], colors: ['#ffd36b', c.theme(e).main, '#ffffff'], count: 10, size: [4, 8], life: 0.6, glow: true });
  c.emit('se', { id: 'levelDown', gain: 0.6 });
  c.emit('log', 'girlNote', { text: `${label}：${e.name}に、レベルが ${moved} 移った（勇者 Lv ${hs.level}・${e.name} Lv ${e.level}）` });
  return moved;
}

/**
 * まとめてどっぴゅん♡：耐性をぜんぶ、まとめて搾る（0 より下でも、下限まで）。ウェブで、鍛えた能力もいっしょに。
 *   演出は 1 回にまとめる（statSqueeze の batch）。搾った耐性の合計
 */
export function doppyun(c, e) {
  if (!e || !c.p?.resistances || !c.harvestTake) return 0;
  const K = cfg(c, e.speciesId);
  const floor = c.B.resist?.floor ?? -100;
  const per = Math.max(1, Math.round((K.doppyunPer ?? 6) * (K.squeezeMul ?? 1)));
  const tl = tentacleOf(e.speciesId);
  const items = [];
  for (const a of Object.keys(c.p.resistances)) {
    const raw = c.p.resistances[a] ?? 0;
    const amt = Math.min(per, raw - floor);
    if (amt <= 0) continue;
    const shown = (x) => c.eco?.resistanceOf?.(x) ?? c.p.resistances[x] ?? 0;   // 2026-12-13：HUD と同じ値で見せる
    const before = shown(a);
    c.harvestTake(e, 'resist', a, amt, { quiet: true, delay: 0.2, fx: false });
    items.push({ attr: a, before, after: shown(a), taken: raw - (c.p.resistances[a] ?? 0) });
  }
  const total = items.reduce((n, x) => n + x.taken, 0);
  if (items.length) c.emit('statSqueeze', { kind: 'batch', items, part: tl ? 'tail' : ENEMIES_BY_ID[e.speciesId]?.attr ?? 'bust', tail: tl, by: e, pulses: 3 });
  // ウェブ：鍛えた能力も（攻撃力・会心率）
  const extra = [];
  if ((K.doppyunAtk ?? 0) > 0 && c.harvestHave?.('atk') > 0) { c.harvestTake(e, 'atk', null, K.doppyunAtk, { quiet: true, delay: 2.4, fixed: true }); extra.push('攻撃力'); }
  if ((K.doppyunCrit ?? 0) > 0 && c.harvestHave?.('critRate') > 0) { c.harvestTake(e, 'critRate', null, K.doppyunCrit, { quiet: true, delay: 2.6, fx: false }); extra.push('会心率'); }
  if (total || extra.length) {
    c.emit('log', 'girlNote', { text: `まとめてどっぴゅん♡：${e.name}に、耐性をまとめて搾られた（ぜんぶで -${Math.round(total)}${extra.length ? `・${extra.join('・')}も` : ''}。戻らない）` });
    c.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.22, mode: 'full', life: 0.9, inSec: 0.05 });
    c.fx({ type: 'heartBurst', x: c.body(e).x, y: c.head(e).y - 10, size: 150, delay: 2.2 });
    say(c, e, 'doppyun');
  } else note(c, 'もう、搾れる耐性が、どこにも無い……', '#ff6fa8');
  return total;
}

/** 共通のしくみを、子のしくみに重ねる（技が当たるたび・予告が当たるたび・拘束のはじめに、耐性を搾る） */
function withCommon(kit) {
  const own = { ...kit };
  return {
    ...kit,
    summon: true,
    skillHit(e, pl) {
      if (pl?.skillId && !pl.blocked && DOPPYUN_SKILLS.has(pl.skillId)) doppyun(this, e);
      else if (pl?.skillId && !pl.blocked) {
        squeezeResist(this, e);
        // ウェブ：技が当たるたびに、レベルもひと口（levelSip：確率）
        const sip = cfg(this, e.speciesId).levelSip ?? 0;
        if (sip > 0 && Math.random() < sip) levelTransfer(this, e, 1, 'ひと口');
      }
      return own.skillHit?.call(this, e, pl);
    },
    strikeHit(e, k) {
      squeezeResist(this, e, { mul: 1.5 });
      return own.strikeHit?.call(this, e, k);
    },
    bindStart(e, skillId) {
      const n = Math.max(1, Math.round(cfg(this, e.speciesId).bindSqueeze ?? 1));
      for (let i = 0; i < n; i++) squeezeResist(this, e);
      return own.bindStart?.call(this, e, skillId);
    }
  };
}

// ---------------- 1 舌の大悪魔：舌の届く間合い・レベルの舐め移し ----------------
const TF = 'tongueFiend';
const tongueFiendKit = {
  id: TF,
  /** 拘束のあいだ、1 秒ごとにレベルが移る（舌巻きのキス・深いキス） */
  bindSecond(e, b) {
    const K = cfg(this, TF);
    b.tfAcc = (b.tfAcc ?? 0) + this.hs.level * (K.levelPerSec ?? 0.004);
    if (b.tfAcc < 1) return;
    const n = Math.floor(b.tfAcc);
    b.tfAcc -= n;
    if (levelTransfer(this, e, n, '舌巻きのキス') && Math.random() < 0.3) say(this, e, 'level');
  },
  /** 舐めとりの雨：彼女のまわりのこぼれ経験値を、ぜんぶ舐めとる */
  strikeHit(e) {
    const r = cfg(this, TF).lickR ?? 3;
    const near = (this.spills?.() ?? []).filter((s) => (s.kind === 'exp' || s.kind === 'npc') && chebyshev(s.x, s.y, e.tx, e.ty) <= r);
    for (const s of near) this.spillPick?.(e, s);
    if (near.length) { note(this, `こぼれた経験値 ${near.length} つを、ぜんぶ舐めとられた……`, '#e0307a'); say(this, e, 'lick'); }
  },
  skillHit(e, pl) {
    if (pl.skillId === 'tfSlurp') tongueFiendKit.strikeHit.call(this, e);
  },
  choice(e, skillId, answer) {
    if (skillId !== 'tfAsk') return;
    const K = cfg(this, TF);
    if (answer === 'accept') {
      const keep = Math.max(1, this.mpFloor?.() ?? 1);
      const loss = Math.max(0, Math.min(Math.round(this.hs.maxMp * (K.askMpRate ?? 0.25)), this.hs.mp - keep));
      this.hs.mp -= loss;
      e.girlBoost = Math.min(2.5, (e.girlBoost ?? 1) * (K.askBoost ?? 1.12));
      note(this, `漏らした……我慢 -${loss}。そのぶん、大悪魔が強くなった`, '#e0307a');
    } else {
      this.later?.(0.9, () => say(this, e, 'whisper'));   // 断っても、耳もとでもう一度（ためらい）
    }
  },
  /** 舌の届く間合い：2〜3 マスでも、舌で舐めてくる */
  weights(e, actions, dist) {
    const reach = cfg(this, TF).reach ?? 3;
    for (const a of actions) {
      if (a.skillId === 'tfReach' || a.skillId === 'tfSlurp') a.weight = dist >= 2 && dist <= reach ? a.weight * 4 : a.weight * 0.5;
    }
  },
  climaxStart() {
    const e = climaxers(this).find((u) => u.speciesId === TF);
    if (!e) return;
    this.later?.(1.2, () => { if (this.exp.units.includes(e)) levelTransfer(this, e, Math.max(3, this.hs.level * 0.03), '大悪魔の舐め尽くし'); });
  }
};

// ---------------- 2 角の背教シスター：罪・告解・赦し ----------------
const HN = 'hornNun';
const SIN = `${HN}.sin`;
const addSin = (c, n) => addMeter(c, SIN, n, { max: cfg(c, HN).sinMax ?? 20, label: '罪', color: '#b01838', popupAt: 1 });
const hornNunKit = {
  id: HN,
  drainMul() { return 1 + (cfg(this, HN).sinMul ?? 0.05) * this.meter(SIN); },
  /** 告解室：我慢が 0 に近いほど、深く（長く）吸われる */
  bindMul(e) {
    const low = this.hs.mp <= this.hs.maxMp * 0.3;
    return low ? cfg(this, HN).confessLowMul ?? 1.6 : 1;
  },
  /** 告解室（拘束）が終わると、罪 +1 */
  bindEnd(e) { addSin(this, 1); say(this, e, 'sin'); },
  /** 祈りの奪取：耐性のゲージを 1 本選んで、祈りの光で吸い上げる（胸の型。しっぽは使わない） */
  strikeHit(e) {
    const P = ['bust', 'hip', 'foot', 'hand', 'mouth'];
    const a = P.reduce((x, y) => ((this.p.resistances?.[y] ?? 0) > (this.p.resistances?.[x] ?? 0) ? y : x), P[0]);
    squeezeResist(this, e, { attr: a, mul: 2, tail: null });
    say(this, e, 'pray');
  },
  choice(e, skillId, answer) {
    if (skillId !== 'hnAsk' || answer !== 'accept') return;
    const hs = this.hs;
    const heal = Math.round(hs.maxHp * (cfg(this, HN).forgiveHp ?? 0.05));
    hs.hp = Math.min(hs.maxHp, hs.hp + heal);
    addSin(this, 2);
    this.fallSting?.(0.8);   // 赦されるほど、堕ちる
    this.selfLoss?.('forgiven');
    note(this, `赦された……HP +${heal}。でも、罪 +2`, '#b01838');
    say(this, e, 'forgive');
  },
  /** 果てた：罪 +1。彼女で果てると、罪が永続の弱さになる（sinWeakAt ごとに 1 段） */
  climaxStart() {
    if (!alive(this, HN).length) return;
    addSin(this, 1);
    if (!byHer(this, HN)) return;
    const at = cfg(this, HN).sinWeakAt ?? 5;
    const n = Math.floor(this.meter(SIN) / at);
    if (n <= 0) return;
    for (let i = 0; i < n; i++) this.gainWeakness?.('bust', 1, { delay: 0.6 + 0.2 * i });
    this.setMeter(SIN, this.meter(SIN) - n * at);
    log(this, `罪が、消えない弱さになった（胸に弱い +${n}）`);
  },
  weights(e, actions) {
    const lowMp = this.hs.mp <= this.hs.maxMp * 0.3;
    for (const a of actions) if (a.skillId === 'hnConfess' && lowMp) a.weight *= 3;
  }
};

// ---------------- 3 黄金の女帝：買い取り・金の鎖・持ち物 ----------------
const GE = 'goldEmpress';
const PAID = `${GE}.paid`;
function geBoost(c, e) {
  const n = addMeter(c, PAID, 1, { max: 30, label: '買い取り', color: '#d0a020', popupAt: 1 });
  e.girlBoost = Math.min(2.5, (e.girlBoost ?? 1) * (1 + (cfg(c, GE).boostPer ?? 0.04)));
  return n;
}
/** 払わせる：お金 → 装備（レリック） → レベル。払ったものの名前 */
function gePay(c, e) {
  const run = c.save.currentRun;
  const K = cfg(c, GE);
  const g = Math.floor((run.gold ?? 0) * (K.buyGold ?? 0.2));
  if (g > 0) {
    run.gold -= g;
    c.emit('se', { id: 'coinTribute', gain: 0.8 });
    geBoost(c, e);
    return `お金 ${g}`;
  }
  const relics = run.relics ?? [];
  if (relics.length) {
    const r = relics.splice(Math.floor(Math.random() * relics.length), 1)[0];
    (run.geTaken ??= []).push(r);
    c.emit('se', { id: 'coinTribute', gain: 1 });
    geBoost(c, e);
    return `装備（${r?.name ?? r?.id ?? 'レリック'}）`;
  }
  const lv = levelTransfer(c, e, Math.max(1, c.hs.level * (K.levelPrice ?? 0.01)), '買い取り');
  if (lv) { geBoost(c, e); return `レベル ${lv}`; }
  return null;
}
const goldEmpressKit = {
  id: GE,
  skillHit(e, pl) {
    if (pl.skillId === 'geChain') this.pullHeroToward?.(e, cfg(this, GE).pullN ?? 2);
  },
  bindStart(e) {
    if (this.save.currentRun.geOwned && this.bound) this.bound.styleEscapeMul = (this.bound.styleEscapeMul ?? 1) * 1.4;   // 持ち物は、逃げる足が遅い
  },
  /** 買い取り：2 秒ごとに払わせる */
  bindSecond(e, b) {
    b.geSec = (b.geSec ?? 0) + 1;
    if (b.geSec % 2) return;
    const what = gePay(this, e);
    if (!what) return;
    note(this, `買い取られた：${what}`, '#d0a020', { size: 17 });
    if (Math.random() < 0.4) say(this, e, 'buy');
  },
  choice(e, skillId, answer) {
    if (skillId !== 'geAsk' || answer !== 'accept') return;
    const run = this.save.currentRun;
    const add = Math.max(50, Math.round((run.gold ?? 0) * (cfg(this, GE).ownedGold ?? 0.15)) + 100);
    run.gold = (run.gold ?? 0) + add;
    run.geOwned = true;
    e.lured = true;
    note(this, `お金 +${add}……この冒険のあいだ、女帝の「持ち物」になった`, '#d0a020');
    say(this, e, 'owned');
  },
  drainMul() { return this.save.currentRun.geOwned ? 1.2 : 1; },
  weights(e, actions, dist) {
    const owned = this.save.currentRun.geOwned;
    for (const a of actions) if (a.skillId === 'geChain') a.weight = dist >= 3 ? a.weight * (owned ? 6 : 3) : a.weight * 0.2;
  },
  /** 果てた：お金と装備を、まとめて */
  climaxStart() {
    const e = climaxers(this).find((u) => u.speciesId === GE);
    if (!e) return;
    this.later?.(1.2, () => {
      if (!this.exp.units.includes(e)) return;
      const out = [gePay(this, e), gePay(this, e)].filter(Boolean);
      if (out.length) log(this, `果てたぶん、女帝にまとめて買い取られた（${out.join('・')}）`);
    });
  },
  /** 倒すと、取られた装備が戻る（お金とレベルは戻らない） */
  killed() {
    const run = this.save.currentRun;
    if (run.geTaken?.length) { (run.relics ??= []).push(...run.geTaken); log(this, `女帝が倒れて、取られた装備 ${run.geTaken.length} つが戻った`); run.geTaken = []; }
    run.geOwned = false;
  }
};

// ---------------- 4 目かくしの玉座：玉座・運ぶ・押しつぶし ----------------
const TH = 'throneHips';
const throneOf = (c, e) => c.terrain().find((t) => t.kind === 'domain' && t.domain === 'seat' && t.owner === e.id) ?? null;
function placeThrone(c, e) {
  let at = null;
  const map = c.exp.map;
  for (let i = 0; i < 120 && !at; i++) {
    const x = e.tx + Math.floor(Math.random() * 9) - 4;
    const y = e.ty + Math.floor(Math.random() * 9) - 4;
    if (map.isWalkable(x, y) && !c.exp.unitAt(x, y) && chebyshev(x, y, hero(c).tx, hero(c).ty) >= 3) at = { x, y };
  }
  return c.domainPlace(e, 'seat', { r: cfg(c, TH).throneR ?? 1, turns: 999, label: '玉座', at: at ?? { x: e.tx, y: e.ty }, attr: 'hip' });
}
function carryToThrone(c, e, label = '玉座へ') {
  const t = throneOf(c, e) ?? placeThrone(c, e);
  if (!t) return false;
  c.warpArm?.(e, { x: t.cx, y: t.cy }, { label, delay: 1, color: '#3060d0' });
  e.thSeat = true;
  say(c, e, 'carry');
  return true;
}
const throneHipsKit = {
  id: TH,
  turnEnd() {
    for (const e of alive(this, TH)) {
      if (!throneOf(this, e)) placeThrone(this, e);
      // 主人公が玉座にいる：そばへ寄って、上に座る
      const t = throneOf(this, e);
      if (t && chebyshev(hero(this).tx, hero(this).ty, t.cx, t.cy) <= t.r) { e.lured = true; e.noticed = true; }
    }
  },
  skillHit(e, pl) {
    if (pl.skillId === 'thCarry') carryToThrone(this, e);
  },
  /** 目かくしの手さぐり：当たると、そのまま玉座へ */
  strikeHit(e) { carryToThrone(this, e, '手さぐりで、玉座へ'); },
  /** 押しつぶし：押すたびに、数字が入れ替わる */
  bindSecond(e, b) {
    b.thAcc = (b.thAcc ?? 0) + this.hs.level * (cfg(this, TH).levelPerPress ?? 0.003);
    if (b.thAcc < 1) return;
    const n = Math.floor(b.thAcc);
    b.thAcc -= n;
    if (levelTransfer(this, e, n, '押しつぶし') && Math.random() < 0.3) say(this, e, 'crush');
  },
  /** 玉座の上では、押しつぶしが重い */
  bindMul(e) {
    const t = throneOf(this, e);
    return t && chebyshev(hero(this).tx, hero(this).ty, t.cx, t.cy) <= t.r ? 1.5 : 1;
  },
  weights(e, actions, dist) {
    const t = throneOf(this, e);
    const onSeat = t && chebyshev(hero(this).tx, hero(this).ty, t.cx, t.cy) <= t.r;
    for (const a of actions) {
      if (a.skillId === 'thCrush' && onSeat) a.weight *= 4;
      if (a.skillId === 'thCarry') a.weight = onSeat || dist > 1 ? 0 : a.weight * 2;
    }
  },
  climaxStart() {
    const e = climaxers(this).find((u) => u.speciesId === TH);
    if (!e) return;
    this.later?.(1.2, () => { if (this.exp.units.includes(e)) levelTransfer(this, e, Math.max(3, this.hs.level * 0.03), '玉座の重み'); });
  }
};

// ---------------- 5 薔薇園の花嫁：メロメロ・ハートの檻 ----------------
const RB = 'roseBride';
const MERO = `${RB}.mero`;
const addMero = (c, n) => addMeter(c, MERO, n, { max: cfg(c, RB).meroMax ?? 10, label: 'メロメロ', color: '#ff6fa8', popupAt: 1 });
function meroOverflow(c, e) {
  const K = cfg(c, RB);
  c.setMeter(MERO, 0);
  c.placeBarrier?.(e, { shape: 'cage', r: 1, hp: 3, turns: K.cageTurns ?? 3, label: 'ハートの檻' });
  e.lured = true;
  e.noticed = true;
  note(c, 'メロメロが溢れた……ハートの檻（3 ターン出られない）', '#ff6fa8', { size: 18 });
  c.emit('se', { id: 'cageLock', tx: e.tx, ty: e.ty });
  say(c, e, 'mero');
}
const roseBrideKit = {
  id: RB,
  /** そばにいるだけで、メロメロ +1。溢れると、ハートの檻 */
  turnEnd() {
    const K = cfg(this, RB);
    const e = alive(this, RB).find((u) => distTo(this, u) <= (K.near ?? 2));
    if (!e) return;
    if (addMero(this, 1) >= (K.meroMax ?? 10)) meroOverflow(this, e);
  },
  bindStart(e, skillId) {
    if (skillId !== 'rbVow') return;
    if (addMero(this, cfg(this, RB).vowAdd ?? 3) >= (cfg(this, RB).meroMax ?? 10)) this.later?.(1.0, () => meroOverflow(this, e));
    const hb = this.body(hero(this));
    for (let i = 0; i < 3; i++) this.fx({ type: 'burst', delay: 0.3 * i, x: hb.x + (i - 1) * 70, y: this.head(hero(this)).y - 140, shapes: ['heart'], colors: ['#ff6fa8', '#ffffff'], count: 6, speed: [20, 60], size: [6, 10], life: 1.2, gravity: -30 });
  },
  drainMul(e, skillId) {
    const run = this.save.currentRun;
    const up = skillId === 'rbAsk' ? run.rbAskUp ?? 1 : 1;
    return (1 + (cfg(this, RB).meroDrain ?? 0.03) * this.meter(MERO)) * up;
  },
  choice(e, skillId, answer) {
    if (skillId !== 'rbAsk') return;
    const run = this.save.currentRun;
    if (answer === 'accept') {
      run.rbAskUp = 1;
      addMero(this, 99);
      this.later?.(0.8, () => meroOverflow(this, e));
    } else {
      run.rbAskUp = Math.min(3, (run.rbAskUp ?? 1) * (cfg(this, RB).askUp ?? 1.3));   // 泣きそうな顔：次の誘いが強い
      this.later?.(0.8, () => say(this, e, 'sad'));
    }
  },
  weights(e, actions) {
    const run = this.save.currentRun;
    for (const a of actions) if (a.skillId === 'rbAsk' && (run.rbAskUp ?? 1) > 1) a.weight *= 2;
  },
  /** 彼女で果てると、メロメロが次の階まで残る */
  climaxStart() {
    if (byHer(this, RB)) { this.save.currentRun.rbKeep = true; log(this, 'メロメロが、胸に残った（次の階まで）'); }
  }
};

// ---------------- 6 夜の銀狼：写し・見せびらかし ----------------
const MW = 'moonWolf';
const PHOTO = `${MW}.photo`;
const addPhoto = (c, n) => addMeter(c, PHOTO, n, { max: cfg(c, MW).photoMax ?? 30, label: '写し', color: '#a0b0e0', popupAt: 1 });
function flash(c, e) {
  const hb = c.body(hero(c));
  c.fx({ type: 'wash', color: '#ffffff', alpha: 0.25, mode: 'edge', life: 0.35, inSec: 0.02 });
  c.fx({ type: 'callout', x: hb.x + 60, y: c.head(hero(c)).y - 60, text: 'ぱしゃっ♡', color: '#a0b0e0', size: 18, life: 1.0 });
  c.emit('se', { id: 'hs_flash', tx: e.tx, ty: e.ty });
}
const moonWolfKit = {
  id: MW,
  bindStart(e, skillId) {
    if (skillId !== 'mwPhoto') return;
    addPhoto(this, 1);
    flash(this, e);
    say(this, e, 'photo');
  },
  skillHit(e, pl) {
    if (pl.skillId === 'mwFlash') { addPhoto(this, 1); flash(this, e); }
  },
  /** 見せびらかし：当たっても外れても、階じゅうの子が集まってくる */
  strikePop(e) {
    let n = 0;
    for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0 && u !== e && !u.decoyOf) { u.lured = true; u.noticed = true; n += 1; }
    if (n) { note(this, `写しを見せびらかされた……階の子 ${n} 人が集まってくる`, '#a0b0e0'); say(this, e, 'show'); }
  },
  choice(e, skillId, answer) {
    if (skillId !== 'mwAsk') return;
    if (answer === 'accept') { addPhoto(this, 2); flash(this, e); }
    else { this.save.currentRun.mwCamera = turnOf(this) + (cfg(this, MW).cameraTurns ?? 1); this.later?.(0.8, () => say(this, e, 'camera')); }
  },
  /** カメラを向けたまま：次のターン、彼女の技が当たりやすい（強く吸う） */
  drainMul() { return (this.save.currentRun.mwCamera ?? -1) >= turnOf(this) ? 1.3 : 1; },
  weights(e, actions) {
    const cam = (this.save.currentRun.mwCamera ?? -1) >= turnOf(this);
    for (const a of actions) if (cam && (a.skillId === 'mwFlash' || a.skillId === 'mwPhoto')) a.weight *= 3;
  },
  climaxStart() {
    if (!alive(this, MW).length) return;
    addPhoto(this, 1);
    if (byHer(this, MW)) {
      this.p.moonWolfPhotos = Math.max(this.p.moonWolfPhotos ?? 0, this.meter(PHOTO));   // 写しが、次の冒険まで残る
      log(this, '果てた顔を、撮られた……写しは、次の冒険まで残る');
    }
  }
};

// ---------------- 7 尾の口のサキュバス：尾の丸呑み・ふたつの口 ----------------
const TM = 'tailMaw';
function swallow(c, e, { long = false } = {}) {
  c.pullHeroToward?.(e, cfg(c, TM).swallowR ?? 4);
  if (distTo(c, e) > 1) return false;
  c.save.currentRun.tmLong = long;
  c.later?.(0.5, () => { if (c.exp.units.includes(e) && e.hp > 0 && !c.bound) c.startBound(e, 'tmKiss', true); });
  say(c, e, 'swallow');
  return true;
}
const tailMawKit = {
  id: TM,
  skillHit(e, pl) {
    if (pl.skillId === 'tmSwallow') swallow(this, e);
  },
  bindStart(e) {
    if (this.save.currentRun.tmLong && this.bound) this.bound.styleEscapeMul = (this.bound.styleEscapeMul ?? 1) * 1.5;   // 自分から入った：そのぶん長い
  },
  /** ふたつの口：尾で呑んだまま、本体もキスしてくる（吸う量 ×2） */
  bindMul() {
    const K = cfg(this, TM);
    return (K.twinMul ?? 2) * (this.save.currentRun.tmLong ? K.askSec ?? 1.5 : 1);
  },
  bindSecond(e, b) {
    b.tmSec = (b.tmSec ?? 0) + 1;
    if (b.tmSec === 2) say(this, e, 'twin');
  },
  bindEnd() { this.save.currentRun.tmLong = false; },
  choice(e, skillId, answer) {
    if (skillId !== 'tmAsk' || answer !== 'accept') return;
    swallow(this, e, { long: true });
  },
  weights(e, actions, dist) {
    const r = cfg(this, TM).swallowR ?? 4;
    for (const a of actions) if (a.skillId === 'tmSwallow') a.weight = dist >= 2 && dist <= r ? a.weight * 4 : 0;
  },
  /** 彼女で果てると、尾に呑まれたまま、次の階へ運ばれる */
  climaxStart() {
    if (byHer(this, TM)) { this.save.currentRun.tmCarry = true; log(this, '尾に呑まれたまま……次の階まで、運ばれていく'); }
  }
};

export const SUMMON_KITS = Object.fromEntries([tongueFiendKit, hornNunKit, goldEmpressKit, throneHipsKit, roseBrideKit, moonWolfKit, tailMawKit]
  .map((k) => [k.id, withCommon(k)]));
export const SUMMON_KIT_IDS = Object.keys(SUMMON_TABLE);
