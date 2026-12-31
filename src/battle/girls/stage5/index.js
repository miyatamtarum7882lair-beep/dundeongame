// File: src/battle/girls/stage5/index.js
// 最後のステージの 23 人（docs/final-girls/design.md 4 章）の看板のしくみ。今あるしくみを、その子だけ極端に・形を変えて使う。
//   数値は balance の girls[子のID].kit（data/stage5Girls.js の STAGE5_GIRL_CFG）。どれも仮
//   たまっていくもの（girlMeters）：'queenSucc.obey'・'dragonMiko.hoard'・'lickOnee.imagine'・'crestGal.crest'・'fallingAngel.debt'・
//     'whiteSucc.vessel'・'bellGirl.bell'・'prefect.violation'・'clawFiend.tribute'・'collarImp.tribute'・'pirate.cargo'・'seniorWitch.class'・'bully.nick'
//   主人公は自分では歩かない：運ぶ・引く・ワープは、どれも女の子がする（warpArm・pullHeroToward）
import { addTreePoints } from '../../skillTree.js';
import { STAGE5_DIALOGUE } from '../../../data/dialogue/stage5.js';
import { STAGE5_TABLE } from '../../../data/stage5Girls.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { reachOk } from '../../../dungeon/levels.js';
import { pick, addMeter, turnOf, heroOf, distTo, kitOf, log, note, weakestPart, sayFrom } from '../common.js';
import { lineageOf } from '../../../data/lineages.js';
import { ENEMIES_BY_ID } from '../../../data/enemies.js';
import { easeWeakness } from '../../weakness.js';
import { RUN_SKILLS_BY_ID } from '../../../data/runSkills.js';

const say = sayFrom(STAGE5_DIALOGUE);
const isShade = (u) => u?.shadeOf != null || u?.crowdOf != null;   // 幻・人混みの分身
const alive = (c, sp) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === sp && !isShade(u));
const attrOfGirl = (u) => (u ? ENEMIES_BY_ID[u.speciesId]?.attr ?? 'all' : 'all');
const girlsNear = (c, x, y, r, not = null) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u !== not && chebyshev(u.tx, u.ty, x, y) <= r);
/** まわりの子を呼び寄せる（女の子が来る。主人公は動かない） */
function lure(c, e, r, filter = () => true) {
  let n = 0;
  const h = heroOf(c);
  for (const u of girlsNear(c, h.tx, h.ty, r, e)) if (filter(u)) { u.lured = true; u.noticed = true; n += 1; }
  return n;
}
/** 主人公の我慢を戻す（施し）。戻した量 */
function healMp(c, rate) {
  const h = c.hs;
  const before = h.mp;
  h.mp = Math.min(h.maxMp, h.mp + Math.round(h.maxMp * rate));
  return h.mp - before;
}
/** お金を取る（取った額） */
function takeGold(c, pct) {
  const run = c.save.currentRun;
  const g = Math.floor((run.gold ?? 0) * pct);
  if (g <= 0) return 0;
  run.gold -= g;
  return g;
}
/** 分身・幻（その子の絵で、弱い。倒しても経験値はほとんど無い） */
function spawnShade(c, owner, speciesId, { at = null, hpMul = 0.3, tag = 'shadeOf', name = null } = {}) {
  const base = at ?? { x: owner.tx, y: owner.ty };
  const spot = at && c.exp.map.isWalkable(at.x, at.y) && !c.exp.unitAt(at.x, at.y) ? at : c.exp.freeNear(base.x, base.y);
  if (!spot || c.exp.unitAt(spot.x, spot.y) || !c.exp.map.isWalkable(spot.x, spot.y)) return null;
  const u = c.exp.spawnEnemy(speciesId, spot.x, spot.y, owner.level);
  if (!u) return null;
  u.enter = { how: 'mist', say: '幻♡' };   // 幻：霧が、姿になる（2026-12-28）
  u.elite = null;
  u[tag] = owner.id;
  u.decoyLook = 'ghost';
  u.name = name ?? `${u.name}の幻`;
  u.maxHp = Math.max(1, Math.round(owner.maxHp * hpMul));
  u.hp = u.maxHp;
  u.noticed = true;
  u.lured = true;
  return u;
}
/** 主人公から離れた、空いた床（運ぶ先・連れ出す先） */
function farTile(c, from, minD = 6) {
  const map = c.exp.map;
  let best = null;
  let bd = -1;
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(Math.random() * map.w);
    const y = Math.floor(Math.random() * map.h);
    if (!map.isWalkable(x, y) || c.exp.unitAt(x, y)) continue;
    const d = chebyshev(x, y, from.x, from.y);
    if (d >= minD && d > bd) { bd = d; best = { x, y }; }
  }
  return best;
}
const companionUnits = (c) => ['priest', 'mage', 'monk'].map((id) => c.companionUnit?.(id)).filter(Boolean);

// ---------------- 1 女王さまサキュバス：命令（約束の特化）・従順・負けの証 ----------------
const QS = 'queenSucc';
export const queenSuccKit = {
  id: QS,
  skillHit(e, pl) {
    const K = kitOf(this, QS);
    if (pl.skillId === 'qsOrder') {
      this.save.currentRun.qsOrder = { until: turnOf(this) + (K.orderTurns ?? 2), by: e.id };
      note(this, `命令：跪きなさい（${K.orderTurns ?? 2} ターン。歩くと鞭）`, '#c02060', { size: 18 });
      this.emit('se', { id: 'obeyCommand', tx: e.tx, ty: e.ty });
    }
    if (pl.skillId === 'qsBig') {
      this.setMeter(`${QS}.obey`, 0);
      lure(this, e, 6);
      log(this, '女王さまの足置きの玉座……まわりの子が、見物に集まってきた');
    }
  },
  /** 命令のあいだに歩いた：背いた（鞭・負けの証） */
  heroStep() {
    const run = this.save.currentRun;
    const o = run.qsOrder;
    if (!o || o.until < turnOf(this)) return;
    const e = this.exp.units.find((u) => u.id === o.by && u.hp > 0);
    run.qsOrder = null;
    if (!e) return;
    const K = kitOf(this, QS);
    this.gimmickDrain(e, K.whipMp ?? 0.12, 'hand', '鞭', { noFinish: true, quiet: true });
    this.gainWeakness?.('foot', 1, { delay: 0.5 });
    run.qsDefied = turnOf(this);
    note(this, '命令に背いた……鞭と、負けの証（足に弱い）', '#c02060', { size: 17 });
    this.emit('se', { id: 'punishSlap', tx: e.tx, ty: e.ty });
    say(this, e, 'defy');
  },
  /** 命令を守りきった：従順 +1（従っても、損） */
  turnEnd() {
    const run = this.save.currentRun;
    const o = run.qsOrder;
    if (!o || o.until >= turnOf(this)) return;
    run.qsOrder = null;
    const e = this.exp.units.find((u) => u.id === o.by && u.hp > 0);
    if (!e) return;
    const n = addMeter(this, `${QS}.obey`, 1, { max: 5, label: '従順', color: '#c02060', popupAt: 1 });
    this.gainWeakness?.('foot', kitOf(this, QS).obeyFootWeak ?? 1, { delay: 0.4 });
    say(this, e, 'obey');
    if (n >= (kitOf(this, QS).bigAt ?? 5)) note(this, '従順が満ちた……女王さまが、玉座を構える', '#c02060');
  },
  drainMul() {
    return 1 + (kitOf(this, QS).obeyDrain ?? 0.1) * this.meter(`${QS}.obey`);
  },
  weights(e, actions) {
    const run = this.save.currentRun;
    const full = this.meter(`${QS}.obey`) >= (kitOf(this, QS).bigAt ?? 5);
    for (const a of actions) {
      if (a.skillId === 'qsBig') a.weight = full ? a.weight * 8 : 0;
      if (a.skillId === 'qsWhip' && turnOf(this) - (run.qsDefied ?? -99) <= 1) a.weight *= 6;
      if (a.skillId === 'qsOrder' && run.qsOrder) a.weight = 0;
    }
  }
};

// ---------------- 2 ないしょの猫娘：仲間の目の届かない所へ連れ出す ----------------
const HC = 'hushCat';
const hiddenFromCompanions = (c) => {
  const h = heroOf(c);
  return companionUnits(c).every((a) => chebyshev(a.tx, a.ty, h.tx, h.ty) > 6);
};
export const hushCatKit = {
  id: HC,
  choice(e, skillId, answer) {
    if (skillId !== 'hcAsk' || answer !== 'accept') return;
    // 連れ出し：仲間からいちばん遠い所へ、抱えて運ぶ（ワープの形。運ぶのは彼女）
    const from = companionUnits(this)[0] ?? { tx: heroOf(this).tx, ty: heroOf(this).ty };
    const t = farTile(this, { x: from.tx, y: from.ty }, 8);
    if (t) this.warpArm(e, t, { label: 'ないしょの連れ出し', delay: 1, color: '#ffb040' });
    this.save.currentRun.hcAway = this.save.currentRun.floor;
    say(this, e, 'away');
  },
  drainMul() {
    return hiddenFromCompanions(this) ? kitOf(this, HC).hiddenMul ?? 1.5 : 1;
  },
  climaxStart(units) {
    const by = (units ?? []).map((x) => x.unit ?? x);
    if (!by.some((u) => u?.speciesId === HC)) return;
    const n = kitOf(this, HC).bigKegare ?? 6;
    for (const id of ['priest', 'mage', 'monk']) if (this.p.companions?.[id]?.join) this.companionKegareAdd?.(id, n, 'ないしょの秘密');
    log(this, 'ふたりだけの秘密……仲間には、言えないことが増えた（仲間の穢れ +）');
  },
  bindEnd(e, b, why) {
    const run = this.save.currentRun;
    if (run.hcAway !== run.floor || why !== 'escape') return;
    run.hcAway = null;
    const n = kitOf(this, HC).kegareBack ?? 3;
    for (const id of ['priest', 'mage', 'monk']) if (this.p.companions?.[id]?.join) this.companionKegareAdd?.(id, n, 'どこ行ってたの');
    say(this, e, 'back');
  }
};

// ---------------- 3 はだしの竜娘：宝物庫（回収・巣の領域・遠距離） ----------------
const DM = 'dragonMiko';
const HOARD = `${DM}.hoard`;
const hoardUp = (c, n) => addMeter(c, HOARD, n, { max: kitOf(c, DM).hoardMax ?? 30, label: '宝物庫', color: '#ff9a60', popupAt: 1 });
const nestOf = (c, e) => c.terrain().find((t) => t.kind === 'domain' && t.owner === e.id && t.domain === 'nest');
export const dragonMikoKit = {
  id: DM,
  turnEnd() {
    for (const e of alive(this, DM)) {
      if (!nestOf(this, e)) this.domainPlace(e, 'nest', { r: kitOf(this, DM).nestR ?? 2, turns: 999, label: '竜の巣', at: { x: e.tx, y: e.ty }, attr: 'bust' });
    }
  },
  skillHit(e, pl) {
    if (pl.skillId === 'dmBreath') { this.spillFrom?.(e, 1, { near: true, noCallout: true, log: '竜の息で、経験値がこぼれた' }); hoardUp(this, 1); say(this, e, 'hoard'); }
    if (pl.skillId === 'dmCarry') {
      const n = nestOf(this, e);
      if (n) this.warpArm(e, { x: n.cx, y: n.cy }, { label: '宝ごと、巣へ', delay: 1, color: '#ff9a60' });
    }
    if (pl.skillId === 'dmHunt' || pl.skillId === 'dmBig') hoardUp(this, 2);
    // 宝集め（2026-12-29）：攻めずに、まわりの雫を、宝物庫へ集める
    if (pl.skillId === 'dmHoard') {
      const K = kitOf(this, DM);
      const list = (this.spills?.() ?? []).filter((s) => !this.spillLocked?.(s) && chebyshev(s.x, s.y, e.tx, e.ty) <= (K.gatherR ?? 3) && reachOk(this.exp.map, e.tx, e.ty, s.x, s.y));
      for (const s of list) this.spillPick(e, s);
      hoardUp(this, (K.gatherGain ?? 3) + list.length);
      say(this, e, 'hoard');
    }
  },
  shotHit(e) {
    this.spillFrom?.(e, 1, { near: true, noCallout: true, log: '桃色の竜の息で、経験値がこぼれた' });
    hoardUp(this, 1);
  },
  drainMul(e, skillId) {
    const K = kitOf(this, DM);
    let k = 1 + (K.hoardDrain ?? 0.02) * this.meter(HOARD);
    if (skillId === 'dmBig') k *= 1 + this.meter(HOARD) / 20;
    return k;
  },
  bindMul(u) {
    const n = nestOf(this, u);
    return n && chebyshev(n.cx, n.cy, heroOf(this).tx, heroOf(this).ty) <= n.r ? kitOf(this, DM).nestBindMul ?? 1.5 : 1;
  },
  /** 倒すと、宝物庫が弾けて、こぼれが床に戻る */
  killed(e) {
    const n = Math.floor(this.meter(HOARD) / 3);
    if (n > 0) this.spillFrom?.(e, n, { near: false, log: '宝物庫が弾けて、こぼれた経験値が床に戻った' });
    this.setMeter(HOARD, 0);
  },
  weights(e, actions) {
    const full = this.meter(HOARD) >= (kitOf(this, DM).hoardMax ?? 30) * 0.5;
    for (const a of actions) if (a.skillId === 'dmBig') a.weight = full ? a.weight * 4 : a.weight * 0.2;
  }
};

// ---------------- 4 見せなめのお姉さん：想像（見つめてしまう・耳拘束の特化） ----------------
const LO = 'lickOnee';
const IMG = `${LO}.imagine`;
function imagineUp(c, n) {
  const K = kitOf(c, LO);
  const before = c.meter(IMG);
  const after = addMeter(c, IMG, n * (c.earLocks?.().length ? K.earMul ?? 2 : 1), { max: K.imagineMax ?? 20, label: '想像', color: '#4a80ff', popupAt: 1 });
  const every = K.weakEvery ?? 10;
  if (Math.floor(after / every) > Math.floor(before / every)) c.gainWeakness?.('mouth', 1, { delay: 0.4 });
  return after;
}
export const lickOneeKit = {
  id: LO,
  shotHit(e) { imagineUp(this, kitOf(this, LO).imaginePerShot ?? 1); say(this, e, 'imagine'); },
  skillHit(e, pl) {
    if (pl.skillId === 'loShow' || pl.skillId === 'loAlt') imagineUp(this, 2);
    if (pl.skillId === 'loBig') this.setMeter(IMG, 0);
  },
  drainMul(e, skillId) {
    const n = this.meter(IMG);
    if (skillId === 'loBig') return 1 + n / 10;
    if (skillId === 'loLick') return 1 + 0.03 * n;
    return 1;
  },
  weights(e, actions) {
    const ready = this.meter(IMG) >= (kitOf(this, LO).imagineMax ?? 20);
    for (const a of actions) if (a.skillId === 'loBig') a.weight = ready ? a.weight * 8 : 0;
  }
};

// ---------------- 5 落ちこぼれ魔導師：失敗魔法のくじ ----------------
const DP = 'dropoutMage';
const FAILS = ['seal', 'shrink', 'misfire', 'exposed'];
const FAIL_JA = { seal: '封印（スキルが使えない）', shrink: '小さくなあれ（こぼれやすい）', misfire: '写し取って暴発（こぼれる）', exposed: '身代わりの呪い（吸われやすい）' };
function failMagic(c, e, kind) {
  const K = kitOf(c, DP);
  const run = c.save.currentRun;
  switch (kind) {
    case 'seal': c.sealHero?.({ turns: K.sealTurns ?? 3, by: e, label: '失敗魔法の封印', color: '#b050ff' }); break;
    case 'shrink': run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turnOf(c) + (K.shrinkTurns ?? 3)); c.exp.refresh?.(); break;
    case 'misfire': c.spillFrom?.(e, 2, { near: true, noCallout: true, log: '写し取った技が暴発して、経験値がこぼれた' }); break;
    default: c.handleEvents(c.conditions.addStatus('weakExposed', 2), e, null); break;
  }
}
export const dropoutMageKit = {
  id: DP,
  skillHit(e, pl) {
    if (pl.skillId === 'dpFail' || pl.skillId === 'dpAlt') {
      const kind = FAILS[Math.floor(Math.random() * FAILS.length)];
      say(this, e, 'roll');
      note(this, `失敗魔法のくじ：${FAIL_JA[kind]}`, '#b050ff', { size: 17 });
      failMagic(this, e, kind);
    }
    if (pl.skillId === 'dpSeal') failMagic(this, e, 'seal');
    if (pl.skillId === 'dpBig') { for (const k of FAILS) failMagic(this, e, k); note(this, '大失敗：くじの目が、ぜんぶ出た', '#b050ff', { size: 18 }); }
  }
};

// ---------------- 6 淫紋ギャル：育つ淫紋（付けられ物・濃さ） ----------------
const CG = 'crestGal';
const CREST = `${CG}.crest`;
export const crestGalKit = {
  id: CG,
  /** 誰で果てても、淫紋が育つ（彼女が近くにいなくても） */
  // climaxStart は、果てるたびに 2 回呼ばれる（climaxKind から units つき・combatClimax から units なし）。units つきの 1 回だけ数える
  climaxStart(units) {
    if (!units || !this.gearCount?.('lewdCrest')) return;
    const n = addMeter(this, CREST, 1, { max: 3, label: '淫紋', color: '#ff40a0', popupAt: 1 });
    note(this, `淫紋が育った（${n} 段）……どの子に吸われても、光る`, '#ff40a0', { delay: 0.6 });
  },
  /** 拘束のあいだ、淫紋が光って、さらに削れる（段ごとに） */
  turnEnd() {
    const n = this.meter(CREST);
    if (!n || !this.bound || !this.gearCount?.('lewdCrest')) return;
    const by = this.bound.binders?.[0]?.unit;
    const add = (kitOf(this, CG).drainAdd ?? [0.1, 0.2, 0.35])[n - 1] ?? 0.1;
    if (by) this.gimmickDrain(by, 0.02 * (1 + add * 5), 'bust', '淫紋の光', { noFinish: true, quiet: true, soft: true });
    this.addDensity?.(Math.round(10 * ((kitOf(this, CG).densityMul ?? [1.3, 1.6, 2])[n - 1] ?? 1)));
  },
  skillHit(e, pl) {
    if (pl.skillId === 'cgBig' && this.meter(CREST) >= 3) {
      const t = this.freeTilesAround?.(e.tx, e.ty, 1, 1, true)?.[0];
      if (t) this.warpArm(e, t, { label: '淫紋の満開', delay: 1, color: '#ff40a0' });
      for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0) u.cheerUntil = turnOf(this) + 3;
      log(this, '淫紋の満開……階の子みんなが、しばらく強く吸う');
    }
  },
  killed() { this.setMeter(CREST, 0); },
  /** 逃げ回る：4 マス以内には寄らない（遠くから見ている） */
  weights(e, actions, dist) {
    for (const a of actions) {
      if (a.category === 'move' && dist <= 4 && !this.bound) a.weight *= 0.2;
      if (a.skillId === 'cgBig') a.weight = this.meter(CREST) >= 3 ? a.weight * 6 : 0;
    }
  }
};

// ---------------- 7 堕ちかけの天使：施しと取り立て ----------------
const FA = 'fallingAngel';
const DEBT = `${FA}.debt`;
export const fallingAngelKit = {
  id: FA,
  choice(e, skillId, answer) {
    if (skillId !== 'faAsk' || answer !== 'accept') return;
    const got = healMp(this, 0.3);
    const run = this.save.currentRun;
    run.faGifts = (run.faGifts ?? 0) + 1;
    addMeter(this, DEBT, got, { max: this.hs.maxMp * 2, label: '借り', color: '#80d0ff', popupAt: 1 });
    note(this, `我慢が戻った（+${got}）……そのぶん、借りがたまった`, '#80d0ff');
    say(this, e, 'debt');
  },
  skillHit(e, pl) {
    if (pl.skillId === 'faBless') {
      for (const u of girlsNear(this, e.tx, e.ty, 4)) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.1));
      log(this, '祝福の光で、まわりの女の子が癒やされた');
    }
    if (pl.skillId === 'faBig' || pl.skillId === 'faUlt') {
      this.setMeter(DEBT, 0);
      this.save.currentRun.faGifts = 0;
      e.fallenAngel = false;
    }
  },
  /** 取り立て：借りが多いほど吸う。堕天のあいだは 2 倍 */
  drainMul(e, skillId) {
    const debt = this.meter(DEBT) / Math.max(1, this.hs.maxMp);
    let k = 1 + debt;
    if (skillId === 'faBig') k *= kitOf(this, FA).collectMul ?? 2;
    return k;
  },
  turnEnd() {
    const K = kitOf(this, FA);
    const due = this.meter(DEBT) >= this.hs.maxMp * (K.debtAt ?? 0.6) || (this.save.currentRun.faGifts ?? 0) >= (K.maxGifts ?? 3);
    for (const e of alive(this, FA)) {
      if (due && !e.fallenAngel) { e.fallenAngel = true; say(this, e, 'collect'); note(this, '天秤が傾いた……取り立てが来る', '#5040a0'); }
    }
  },
  weights(e, actions) {
    for (const a of actions) {
      if (a.skillId === 'faBig') a.weight = e.fallenAngel ? a.weight * 8 : 0;
      if (a.skillId === 'faAsk' && this.bound) a.weight *= 3;   // 捕まっているところへ「助けてあげましょうか？」
    }
  }
};

// ---------------- 8 香りのバニー：残り香（経験値を嗅ぐ・香りの地形） ----------------
const SB = 'scentBunny';
export const scentBunnyKit = {
  id: SB,
  turnEnd() {
    for (const e of alive(this, SB)) {
      if (turnOf(this) % 3 === 0) this.domainPlace(e, 'scent', { r: 1, turns: kitOf(this, SB).trailTurns ?? 6, label: '残り香', at: { x: e.tx, y: e.ty }, attr: 'bust', quiet: true });
    }
  },
  domainTurn(e, d, inside) {
    if (d.domain !== 'scent' || !inside) return;
    this.addDensity?.(kitOf(this, SB).densityPerTurn ?? 8);
    if (Math.random() < 0.3) lure(this, e, 8);
  },
  choice(e, skillId, answer) {
    if (skillId !== 'sbAsk' || answer !== 'accept') return;
    this.addDensity?.(60);
    e.scentUntil = turnOf(this) + 4;
  },
  skillHit(e, pl) {
    if (pl.skillId === 'sbBig') this.placeBarrier?.(e, { shape: 'cage', r: 2, hp: 3, turns: 5, label: '香りの檻' });
    if (pl.skillId === 'sbAlt' || pl.skillId === 'sbUlt') lure(this, e, 10);
  },
  drainMul(e) {
    return (e.scentUntil ?? -1) >= turnOf(this) ? kitOf(this, SB).askMul ?? 1.5 : 1;
  }
};

// ---------------- 9 しゃがみバニーメイド：お尻の下・順番待ち ----------------
const SQ = 'squatBunny';
export const squatBunnyKit = {
  id: SQ,
  bindStart(e, skillId) {
    if (skillId !== 'sqSit' && skillId !== 'sqDrop') return;
    const n = lure(this, e, 7);
    if (n) { note(this, `順番待ちの列ができた（${n} 人）`, '#c0c8e0'); say(this, e, 'queue'); }
  },
  /** 座っているあいだ、そばに並んだ子の数だけ、重く吸う */
  bindMul(u) {
    const h = heroOf(this);
    return 1 + 0.15 * girlsNear(this, h.tx, h.ty, 2, u).length;
  },
  skillHit(e, pl) {
    if (pl.skillId === 'sqNext') { const n = lure(this, e, 8); if (n) say(this, e, 'queue'); }
    if (pl.skillId === 'sqWeight') this.spillFrom?.(e, 1, { near: true, noCallout: true, log: 'お尻の重みで、経験値がこぼれた' });
  }
};

// ---------------- 10 純白のサキュバス：清め・白い器 ----------------
const WS = 'whiteSucc';
const VESSEL = `${WS}.vessel`;
export const whiteSuccKit = {
  id: WS,
  choice(e, skillId, answer) {
    if (skillId !== 'wsAsk') return;
    if (answer === 'accept') {
      const K = kitOf(this, WS);
      easeWeakness(this.p, weakestPart(this), K.cleanseWeak ?? 7);   // 弱さは、本当に減る……
      addMeter(this, VESSEL, K.cleanseWeak ?? 7, { max: K.vesselMax ?? 30, label: '白い器', color: '#c0c0ff', popupAt: 1 });
      this.handleEvents(this.conditions.addStatus('weakExposed', 3), e, null);   // 弱さは清められたのに、抵抗が削られた
      note(this, '清められた……のに、白い器のぶん、抵抗が削られた', '#f0f0ff');
    }
  },
  skillHit(e, pl) {
    if (pl.skillId === 'wsLamb') {
      for (const id of ['priest', 'mage', 'monk']) {
        const st = this.p.companions?.[id];
        if (st?.join && (st.kegare ?? 0) > 0) {
          st.kegare = Math.max(0, st.kegare - 10);
          const rs = this.companionState?.()?.[id];
          if (rs) rs.saintOf = WS;   // この冒険のあいだ、彼女を慕う（combatCompanion.companionTurn）
        }
      }
      log(this, '純白のサキュバスが、仲間を清めた……仲間は、彼女を「聖女さま」と呼びはじめた');
    }
    if (pl.skillId === 'wsBig' || pl.skillId === 'wsUlt') {
      const v = this.meter(VESSEL);
      if (v > 0) {
        for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0 && u !== e) addTreePoints(this.p, u.speciesId, Math.ceil(v / 3), this.B);
        log(this, '白い器の中身が、階じゅうの子に配られた（みんなのウェブが育つ）');
        this.setMeter(VESSEL, 0);
      }
    }
  },
  drainMul() { return 1 + 0.02 * this.meter(VESSEL); },
  weights(e, actions) {
    const full = this.meter(VESSEL) >= (kitOf(this, WS).vesselMax ?? 30);
    for (const a of actions) if (a.skillId === 'wsBig') a.weight = full ? a.weight * 8 : a.weight * 0.3;
  }
};

// ---------------- 11 鈴の子：鈴の数と追跡 ----------------
const BG = 'bellGirl';
const BELL = `${BG}.bell`;
export const bellGirlKit = {
  id: BG,
  skillHit(e, pl) {
    if (pl.skillId === 'bgBell') { addMeter(this, BELL, 1, { max: kitOf(this, BG).bellMax ?? 3, label: '鈴', color: '#ffd040', popupAt: 1 }); say(this, e, 'bell'); }
    if (pl.skillId === 'bgCall' || pl.skillId === 'bgBig' || pl.skillId === 'bgJingle') lure(this, e, 6 + 2 * this.meter(BELL));
  },
  shotHit(e) { if (this.meter(BELL) > 0) lure(this, e, 3 + this.meter(BELL)); },
  /** 遠くからの技（2026-12-08：演出が長くてうざい）：「ちりん、ちりん」と 2 回すばやく鳴って終わる。溜め・クリティカルの待ちも無し */
  strikePlan(e, skillId, plan) {
    if (chebyshev(e.tx, e.ty, heroOf(this).tx, heroOf(this).ty) <= 1) return plan;
    return { ...plan, pattern: 'chime', motion: 'pop', lead: this.B.charmStrike.lead, status: null };
  },
  /** 鈴が鳴るたび（歩くたび）、彼女が 1 歩近づく */
  heroStep() {
    if (!this.meter(BELL)) return;
    for (const e of alive(this, BG)) { e.noticed = true; e.lured = true; e.forcePursue = true; }
  },
  killed() { this.setMeter(BELL, 0); this.gearRemoveBy?.((r) => r.id === 'bellCollar', '鈴の子を倒した'); }
};

// ---------------- 12 満員のお姉さん：人混み（分身・包囲） ----------------
const CO = 'crowdOnee';
const crowdOf = (c, e) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.crowdOf === e.id);
export const crowdOneeKit = {
  id: CO,
  skillHit(e, pl) {
    if (!isShade(e) && (pl.skillId === 'coCrowd' || pl.skillId === 'coHerd' || pl.skillId === 'coUlt')) {   // 人混みは、人混みを呼ばない（2026-12-31：前は、本体を倒しても、人混みの人混みが残った）
      const max = kitOf(this, CO).cloneMax ?? 4;
      const spots = this.freeTilesAround?.(heroOf(this).tx, heroOf(this).ty, 1, 1, true) ?? [];
      let n = 0;
      for (const t of spots) {
        if (crowdOf(this, e).length >= max) break;
        if (spawnShade(this, e, CO, { at: t, hpMul: 0.25, tag: 'crowdOf', name: '人混みのお姉さん' })) n += 1;
        if (n >= 2) break;
      }
      if (n) { note(this, `人混みが、押しよせる（${crowdOf(this, e).length} 人）`, '#5a4060'); say(this, e, 'crowd'); }
    }
    if (pl.skillId === 'coBig') this.placeBarrier?.(e, { shape: 'cage', r: 1, hp: 3, turns: 5, label: '満員の輪' });
  },
  weights(e, actions) {
    if (isShade(e)) for (const a of actions) if (a.skillId === 'coCrowd' || a.skillId === 'coBig' || a.skillId === 'coUlt') a.weight = 0;
  },
  /** 前後を人混みでふさがれる：満員（吸う量 ×packMul） */
  drainMul(e) {
    const h = heroOf(this);
    const near = crowdOf(this, e).filter((u) => chebyshev(u.tx, u.ty, h.tx, h.ty) <= 1).length;
    return near >= 2 ? kitOf(this, CO).packMul ?? 1.3 : 1;
  },
  killed(e) {
    // 本人を倒した時点で人混みも盤上から外す。分身の討伐報酬は出さない。
    for (const u of crowdOf(this, e)) {
      u.hp = 0;
      this.exp.removeUnit(u);
    }
  }
};

// ---------------- 13 まねっこ小悪魔（2026-12-06 作り直し）：口と胸の魅力 ----------------
//   胸の技（ちらっ・おっぱいまくら・胸の中で、ちゅー）が当たると、見とれる（peekGaze ターン）
//   口の技は、見とれているあいだ ×gazeMul、この子が耳舐め魔法で耳をなめているあいだ ×lickMul（重なる）
//   耳舐め魔法（data/earLickers.js の copyImp）で、遠くからも耳を吸う。まねっこ（写し取り）のしくみは無くした
const CI = 'copyImp';
const CI_ATTR = (id) => STAGE5_TABLE[CI].skills.find((x) => x[0] === id)?.[2] ?? null;
const lickingBy = (c, e) => [c.bmLick, c.bmLick2].some((q) => q?.phase === 'lick' && q.owner === e.id);
export const copyImpKit = {
  id: CI,
  skillHit(e, pl) {
    if (CI_ATTR(pl.skillId) !== 'bust') return;
    const turns = kitOf(this, CI).peekGaze ?? 2;
    this.handleEvents(this.conditions.addStatus('gazeLocked', turns), e, null);
    say(this, e, 'peek');
  },
  drainMul(e, skillId) {
    if (CI_ATTR(skillId) !== 'mouth') return 1;
    const K = kitOf(this, CI);
    let k = 1;
    if (this.conditions?.has?.('gazeLocked')) k *= K.gazeMul ?? 1.4;   // 胸に見とれているところへ、唇
    if (lickingBy(this, e)) k *= K.lickMul ?? 1.5;   // 耳をなめながら、唇
    return k;
  }
};

// ---------------- 14 風紀委員長：違反ノートと居残り ----------------
const PR = 'prefect';
const VIOL = `${PR}.violation`;
function violate(c, why) {
  const watcher = alive(c, PR).find((u) => c.exp.map?.isVisible?.(u.tx, u.ty) && distTo(c, u) <= 6);
  if (!watcher) return;
  const K = kitOf(c, PR);
  const before = c.meter(VIOL);
  const n = addMeter(c, VIOL, 1, { max: 9, label: `違反（${why}）`, color: '#a0a0c0', popupAt: 1 });
  say(c, watcher, 'violation');
  if (before < (K.detentionAt ?? 3) && n >= (K.detentionAt ?? 3)) {
    c.placeBarrier?.(watcher, { shape: 'cage', r: 2, hp: 3, turns: 6, label: '居残り' });
    c.sealHero?.({ turns: K.sealTurns ?? 3, by: watcher, label: '反省文', color: '#a0a0c0' });
    lure(c, watcher, 10, (u) => lineageOf(u.speciesId) === 'school');
    say(c, watcher, 'detention');
  }
}
export const prefectKit = {
  id: PR,
  heroStep(x, y) {
    const run = this.save.currentRun;
    // 階段へ向かう（階段の 2 マス以内に入った）：その階で 1 回
    const st = this.exp.map?.stairs;
    if (st && chebyshev(x, y, st.x, st.y) <= 2 && run.prStairsFloor !== run.floor) { run.prStairsFloor = run.floor; violate(this, '勝手に帰ろうとした'); }
    run.prStepTurn = turnOf(this);
    run.prSteps = (run.prSteps ?? 0) + 1;
    if (run.prSteps >= 3) { run.prSteps = 0; violate(this, '廊下を走った'); }
  },
  /** 歩かなかったターンがあれば、走ったことにならない（数え直し） */
  turnEnd() {
    const run = this.save.currentRun;
    if (run.prStepTurn !== turnOf(this)) run.prSteps = 0;
  },
  damaged() { violate(this, '女の子を叩いた'); },
  /** ほかの子を叩いても、違反（見ていれば） */
  otherDamaged(e) { if (!isShade(e)) violate(this, '女の子を叩いた'); },
  bindEnd(e, b, why) { if (why === 'escape') violate(this, '振りほどいた'); },
  skillHit(e, pl) {
    if (pl.skillId === 'prEscort') this.pullHeroToward?.(e, 2);
    if (pl.skillId === 'prBig' || pl.skillId === 'prUlt') {
      const K = kitOf(this, PR);
      const long = pl.skillId === 'prBig';
      this.placeBarrier?.(e, { shape: 'cage', r: 2, hp: 4, turns: long ? K.suspendTurns ?? 8 : 6, label: long ? '停学' : '居残り' });
      this.sealHero?.({ turns: long ? K.suspendTurns ?? 8 : K.sealTurns ?? 3, by: e, label: long ? '停学' : '反省文', color: '#a0a0c0' });
    }
  },
  drainMul(e, skillId) { return skillId === 'prReflect' ? 1 + 0.1 * this.meter(VIOL) : 1; },
  weights(e, actions) {
    const n = this.meter(VIOL);
    for (const a of actions) {
      if (a.skillId === 'prBig') a.weight = n >= (kitOf(this, PR).suspendAt ?? 5) ? a.weight * 6 : 0;
      if (a.skillId === 'prEscort') a.weight = n >= 2 ? a.weight * 2 : 0;
    }
  },
  killed() { this.setMeter(VIOL, 0); }
};

// ---------------- 15 爪の大悪魔：献上と玉座 ----------------
const CF = 'clawFiend';
const TRIB = `${CF}.tribute`;
export const clawFiendKit = {
  id: CF,
  turnEnd() {
    for (const e of alive(this, CF)) {
      if (!this.terrain().some((t) => t.kind === 'domain' && t.owner === e.id)) this.domainPlace(e, 'throne', { r: kitOf(this, CF).throneR ?? 2, turns: 999, label: '玉座', at: { x: e.tx, y: e.ty }, attr: 'bust' });
      // 足裏の下賜：玉座の前（となり）にいると、足の裏を押しつけて我慢を削る（拘束中は gimmickDrain が何もしない）
      if (distTo(this, e) === 1) this.gimmickDrain(e, kitOf(this, CF).soleMp ?? 0.03, 'foot', '足裏の下賜', { noFinish: true, quiet: true });
    }
  },
  /** ほかの子が吸った：その半分が、献上される。献上が積もるほど、彼女の HP も上がる */
  otherHit(e) {
    if (!alive(this, CF).length || !e || e.speciesId === CF) return;
    addMeter(this, TRIB, 1, { max: 40, label: '献上', color: '#8020a0', popupAt: 3 });
    const f = alive(this, CF)[0];
    if (f && this.meter(TRIB) < 40) {
      const add = Math.max(1, Math.round(f.maxHp * (kitOf(this, CF).tributeHp ?? 0.02)));
      f.maxHp += add;
      f.hp += add;
    }
    if (f && Math.random() < 0.25) {
      this.fx({ type: 'flow', from: this.body(e), to: this.body(f), shapes: ['heart', 'drop'], colors: ['#ff4fa3', '#8020a0'], count: 8, size: [3, 6], life: 0.7 });
      if (Math.random() < 0.3) say(this, f, 'tribute');
    }
  },
  skillHit(e, pl) {
    if (pl.skillId === 'cfClaw') this.pullHeroToward?.(e, kitOf(this, CF).clawRange ?? 6);
    if (pl.skillId === 'cfBig' || pl.skillId === 'cfUlt') lure(this, e, 12);
    // 玉座の頬杖（2026-12-29）：攻めずに、まわりの子を呼びつける。献上が進む
    if (pl.skillId === 'cfThrone') {
      const K = kitOf(this, CF);
      lure(this, e, K.callR ?? 10);
      addMeter(this, TRIB, K.callTrib ?? 2, { max: 40, label: '献上', color: '#8020a0', popupAt: 3 });
      say(this, e, 'tribute');
    }
  },
  drainMul() { return 1 + 0.03 * this.meter(TRIB); },
  /** 玉座から、ほとんど動かない */
  weights(e, actions) {
    for (const a of actions) if (a.category === 'move') a.weight *= 0.1;
  },
  killed() { this.setMeter(TRIB, 0); }
};

// ---------------- 16 首輪の小悪魔：飼い主と上納 ----------------
const CK = 'collarImp';
const CKT = `${CK}.tribute`;
export const collarImpKit = {
  id: CK,
  /** 首輪をつけられていると、ほかの子に吸われるたびに、上納 */
  otherHit(e) {
    if (!this.gearCount?.('petCollar') || !alive(this, CK).length || e?.speciesId === CK) return;
    const g = takeGold(this, kitOf(this, CK).tributePct ?? 0.02);
    if (g > 0) {
      addMeter(this, CKT, g, { max: 999999, label: '上納', color: '#ffd36b', popupAt: 1 });
      const imp = alive(this, CK)[0];
      if (imp && Math.random() < 0.3) say(this, imp, 'tribute');
      this.emit('se', { id: 'coinTribute', gain: 0.4 });
    }
  },
  skillHit(e, pl) {
    if (pl.skillId === 'ckLend' || pl.skillId === 'ckBig') { const n = lure(this, e, 8); if (n) log(this, `首輪の小悪魔が、主人公をほかの子に貸し出した（${n} 人）`); }
  },
  /** 倒すと、上納された分の半分が戻る */
  killed() {
    const back = Math.floor(this.meter(CKT) / 2);
    if (back > 0) { this.save.currentRun.gold = (this.save.currentRun.gold ?? 0) + back; log(this, `上納されたお金の半分（${back}）が戻った`); }
    this.setMeter(CKT, 0);
  }
};

// ---------------- 17 雨宿りのお姉さん：雨と傘 ----------------
const RO = 'rainOnee';
export const rainOneeKit = {
  id: RO,
  choice(e, skillId, answer) {
    if (skillId !== 'roAsk' || answer !== 'accept') return;
    this.domainPlace(e, 'umbrella', { r: kitOf(this, RO).umbrellaR ?? 1, turns: 8, label: '傘', at: { x: heroOf(this).tx, y: heroOf(this).ty }, attr: 'bust' });
    this.placeBarrier?.(e, { shape: 'cage', r: 1, hp: 2, turns: 4, label: '行かないで' });
  },
  skillHit(e, pl) {
    if (pl.skillId === 'roBig') this.domainPlace(e, 'umbrella', { r: 2, turns: 8, label: '大きな傘', at: { x: e.tx, y: e.ty }, attr: 'bust' });
  },
  /** 傘の下：彼女の技が強い（2026-12-29：入っているだけでは、我慢は減らない。前は、毎ターン少し減っていた） */
  drainMul() { return this.heroDomain?.('umbrella') ? kitOf(this, RO).umbrellaMul ?? 1.2 : 1; },
  shotHit(e) { if (!this.heroDomain?.('umbrella')) this.spillFrom?.(e, 1, { near: true, noCallout: true, log: 'ハートの雨だれで、経験値がこぼれた' }); say(this, e, 'rain'); },
  /** 傘から出た：濡れる（経験値の濃さ +・wetTurns ターン、毎ターン少しずつ） */
  heroStep(x, y) {
    if (!alive(this, RO).length) return;
    const run = this.save.currentRun;
    const inside = Boolean(this.domainsAt?.(x, y, 'umbrella')?.length);
    if (run.roUnder && !inside) {
      run.roWet = kitOf(this, RO).wetTurns ?? 3;
      note(this, '傘の外は、雨……濡れていく', '#a0c0ff');
    }
    run.roUnder = inside;
  },
  turnEnd() {
    const run = this.save.currentRun;
    if (!(run.roWet > 0)) return;
    run.roWet -= 1;
    if (alive(this, RO).length) this.addDensity?.(kitOf(this, RO).wetDensity ?? 12);
  }
};

// ---------------- 18 女海賊：略奪と積み荷 ----------------
const PI = 'pirate';
const CARGO = `${PI}.cargo`;
function loot(c, e, n = 1) {
  const run = c.save.currentRun;
  run.pirateCargo ??= [];
  let took = 0;
  for (let i = 0; i < n; i++) {
    const relics = (run.relics ?? []).filter((r) => !r.forced && !r.cursed);
    if (relics.length && Math.random() < 0.5) {
      const r = relics[Math.floor(Math.random() * relics.length)];
      run.relics = run.relics.filter((x) => x !== r);
      run.pirateCargo.push({ relic: r });
      took += 1;
    } else {
      const g = takeGold(c, 0.1);
      if (g > 0) { run.pirateCargo.push({ gold: g }); took += 1; }
    }
  }
  c.setMeter(CARGO, run.pirateCargo.length);
  if (took) { note(c, `積み荷にされた（${run.pirateCargo.length}）`, '#a02040'); say(c, e, 'loot'); e.forcePursue = true; }
  return took;
}
function giveBack(c, k = Infinity) {
  const run = c.save.currentRun;
  const list = run.pirateCargo ?? [];
  const out = list.splice(0, k);
  for (const x of out) {
    if (x.relic) (run.relics ??= []).push(x.relic);
    if (x.gold) run.gold = (run.gold ?? 0) + x.gold;
  }
  c.setMeter(CARGO, list.length);
  return out.length;
}
/** 積み荷があると、階段へ逃げる。階段に着いたら、積み荷ごと次の階へ（次の階で、追ってくる子として出る） */
function pirateFlee(c, e) {
  const run = c.save.currentRun;
  if (!(run.pirateCargo?.length) || c.defeated || c.climax?.isClimax?.()) return false;
  if (c.bound?.binders?.some((b) => b.unit === e)) return false;   // 自分が拘束しているあいだは、逃げない
  const st = c.exp.map?.stairs;
  if (!st || c.exp.arena) return false;
  if (chebyshev(e.tx, e.ty, st.x, st.y) <= 1) {
    c.exp.fledPursuer = { speciesId: e.speciesId, level: e.level, name: e.name, drained: Math.round(e.floorDrained ?? 0), elite: e.elite ? [...(e.elite.traits ?? [])] : null };
    say(c, e, 'flee');
    log(c, `${e.name}が、積み荷（${run.pirateCargo.length}）ごと階段を降りていった……次の階で、追ってくる`);
    if (c.exp.map.isVisible(e.tx, e.ty)) c.fx({ type: 'burst', ...c.spot(e.tx, e.ty), shapes: ['heart', 'dot'], colors: ['#a02040', '#ffd36b'], count: 10, speed: [30, 70], size: [3, 5], life: 0.6, gravity: 40 });
    c.exp.removeUnit(e);
    return true;
  }
  // 遠くにいるうちは、主人公から盗むほうを優先（積み荷が 2 つからは、まっすぐ逃げる）
  if (run.pirateCargo.length < 2 && distTo(c, e) <= 2 && Math.random() < 0.5) return false;
  return c.exp.stepTowardUnit(e, { tx: st.x, ty: st.y });
}
export const pirateKit = {
  id: PI,
  act(e) { return pirateFlee(this, e); },
  /** 積み荷があるうちは、階を移っても追ってくる */
  turnEnd() { if (this.save.currentRun.pirateCargo?.length) for (const e of alive(this, PI)) e.forcePursue = true; },
  skillHit(e, pl) {
    if (pl.skillId === 'piLoot') loot(this, e, 1);
    if (pl.skillId === 'piBig') loot(this, e, 3);
  },
  bindEnd(e, b, why) { if (why === 'climax' || e.speciesId === PI) loot(this, e, 1); },
  choice(e, skillId, answer) {
    if (skillId !== 'piAsk' || answer !== 'accept') return;
    const paid = takeGold(this, 0.2);
    const n = giveBack(this, 1);
    note(this, n ? `身代金（${paid}）を払って、積み荷を 1 つ返してもらった` : `身代金（${paid}）を払った……が、積み荷は無かった`, '#a02040');
  },
  killed(e) { const n = giveBack(this); if (n) log(this, `${e.name}を倒した。積み荷が ${n} つ戻った`); }
};

// ---------------- 19 魔法学園の上級生：授業・弱点の講義・補習 ----------------
const SW = 'seniorWitch';
export const seniorWitchKit = {
  id: SW,
  skillHit(e, pl) {
    if (pl.skillId === 'swClass' || pl.skillId === 'swBig') { const n = lure(this, e, kitOf(this, SW).callR ?? 8); if (n) say(this, e, 'class'); }
    if (pl.skillId === 'swAlt') this.handleEvents(this.conditions.addStatus('pinned', 1), e, pl.skillId);   // 指名（2026-12-30）：前の席に座らされて、1 ターン動けない
    if (pl.skillId === 'swLecture') {
      // 弱点の講義：主人公のいちばん弱い部位を、階じゅうに教える
      const top = weakestPart(this);
      this.save.currentRun.swLecture = top;
      this.gainWeakness?.(top, 1, { delay: 0.5 });
      note(this, '弱点の講義……いちばん弱いところを、階じゅうに教えられた', '#8a2040');
    }
    if (pl.skillId === 'swRemedial') remedial(this, e);
  },
  /** 倒すと、補習で取り上げたスキルが戻る */
  killed(e) {
    const run = this.save.currentRun;
    const back = Object.entries(run.skillTaken ?? {}).filter(([, t]) => t.by === SW).map(([id]) => id);
    for (const id of back) delete run.skillTaken[id];
    if (back.length) log(this, `${e.name}を倒した。補習で取り上げられていたスキル（${back.map((id) => RUN_SKILLS_BY_ID[id]?.name ?? id).join('・')}）が戻った`);
  },
  /** 授業：拘束のあいだ、見ている子（まわり 3 マス）のウェブが育つ（彼女の蜜室の教室では、studentMul 倍） */
  bindStart(e) {
    const h = heroOf(this);
    const mul = this.heroDomain?.('classroom') ? kitOf(this, SW).studentMul ?? 2 : 1;
    const watchers = girlsNear(this, h.tx, h.ty, 3, e);
    for (const u of watchers) addTreePoints(this.p, u.speciesId, mul, this.B);
    if (watchers.length) { addMeter(this, `${SW}.class`, watchers.length, { max: 99, label: '授業', color: '#8a2040', popupAt: 1 }); log(this, `公開授業……見ていた子 ${watchers.length} 人のウェブが育った`); }
  }
};

/** 補習：主人公のスキルを 1 つ取り上げる（最後に使ったスキル。無ければ持っているうちから）。彼女を倒すまで戻らない（階を移っても）。
 *   取り上げるスキルが無ければ、反省文の封印（4 ターン） */
function remedial(c, e) {
  const run = c.save.currentRun;
  run.skillTaken ??= {};
  const owned = (c.skillSlotIds?.() ?? []).filter((id) => RUN_SKILLS_BY_ID[id]?.active && !run.skillTaken[id]);
  const id = owned.includes(run.lastHeroSkill) ? run.lastHeroSkill : owned[Math.floor(Math.random() * owned.length)];
  say(c, e, 'remedial');
  if (!id) { c.sealHero?.({ turns: 4, by: e, label: '補習', color: '#8a2040' }); return; }
  run.skillTaken[id] = { by: SW, name: e.name };
  const s = RUN_SKILLS_BY_ID[id];
  note(c, `補習……「${s.name}」を取り上げられた（倒すまで戻らない）`, '#8a2040');
  log(c, `${e.name}の補習で、スキル「${s.name}」を取り上げられた。彼女を倒すまで、階を移っても戻らない`);
}

// ---------------- 20 いじめっ子：主人公専門（あだ名・ひとりじめ・通せんぼ） ----------------
const BY = 'bully';
const NICKS = { bust: '胸に弱いくん', hip: 'お尻に弱いくん', foot: '踏まれたいくん', hand: '手だけで出ちゃうくん', mouth: 'キスで出ちゃうくん', all: 'すぐ出ちゃうくん' };
const nicksOf = (c) => (c.p.bullyNicks ??= []);
export const bullyKit = {
  id: BY,
  /** 果てた：その果て方から、あだ名（次の冒険まで覚えている） */
  climaxStart(units) {
    if (!units || !alive(this, BY).length) return;
    const u = (units ?? []).map((x) => x.unit ?? x).find(Boolean);
    const attr = attrOfGirl(u);
    const name = NICKS[attr] ?? NICKS.all;
    const list = nicksOf(this);
    if (!list.includes(name) && list.length < (kitOf(this, BY).nickMax ?? 6)) list.push(name);
    this.setMeter(`${BY}.nick`, list.length);
    const b = alive(this, BY)[0];
    this.later(0.8, () => { if (this.exp.units.includes(b)) this.speak(b, pick([`あだ名、決めた♡ ……「${name}」`, `今日から、あんたは「${name}」ね♡`, `「${name}」。……ぴったりじゃん♡`])); });
  },
  /** ほかの子に放された瞬間：「おかえり♡」 */
  turnEnd() {
    const run = this.save.currentRun;
    const was = run.byWasBound;
    run.byWasBound = Boolean(this.bound);
    if (!was || this.bound) return;
    const b = alive(this, BY).find((u) => distTo(this, u) <= 4);
    if (!b) return;
    this.speak(b, pick(['おかえり♡ ……ほかの子に吸われて、すっきりした？', 'おかえり～♡ ……ほかの子の前でも、すぐ出ちゃったんだ？', 'あ、戻ってきた♡ ……で、何回出したの？ 数えといてあげる']));
    this.gimmickDrain(b, 0.04, 'hand', 'おかえり', { noFinish: true, quiet: true });
  },
  skillHit(e, pl) {
    if (pl.skillId === 'byBlock' || pl.skillId === 'bySig') { this.placeBarrier?.(e, { shape: 'line', hp: 2, turns: 4, label: '通せんぼ' }); say(this, e, 'block'); }
    if (pl.skillId === 'byNick' && nicksOf(this).length) this.speak(e, pick([`ねえ、${pick(nicksOf(this))}♡`, `おーい、${pick(nicksOf(this))}♡ ……返事は？`, `${pick(nicksOf(this))}、今日もざこだね♡`]));
    if (pl.skillId === 'byBig') { this.placeBarrier?.(e, { shape: 'cage', r: 1, hp: 3, turns: 4, label: '二人きり' }); this.gainWeakness?.('bust', 1, { delay: 0.6 }); }
  },
  drainMul() { return 1 + (kitOf(this, BY).nickDrain ?? 0.08) * nicksOf(this).length; },
  weights(e, actions) {
    for (const a of actions) {
      if (a.skillId === 'byBig') a.weight = nicksOf(this).length >= 3 ? a.weight * 5 : 0;
      if (this.bound && a.category === 'bind') a.weight = 0;   // ひとりじめ：ほかの子の拘束には加わらない（見て笑う）
    }
  }
};

// ---------------- 21・22 寝室の姉妹：ベッド・連携・嫉妬 ----------------
const PH = 'peachHorn';
const VH = 'violetHorn';
const sisterOf = (c, e) => alive(c, e.speciesId === PH ? VH : PH)[0] ?? null;
const sisterKit = (id) => ({
  id,
  skillHit(e, pl) {
    if (pl.skillId === 'phCarry') {
      // 抱っこしてベッドへ：ベッドが無ければ、彼女のとなりに置いて、そこへ運ぶ（2026-12-30）
      const at = this.freeTilesAround?.(e.tx, e.ty, 1, 2, true)?.[0];
      const bed = this.terrain().find((t) => t.kind === 'domain' && t.domain === 'bed') ?? (at ? this.domainPlace(e, 'bed', { r: 1, turns: kitOf(this, PH).bedTurns ?? 8, label: 'ベッド', at, attr: 'bust' }) : null);
      if (bed) this.warpArm(e, { x: bed.cx, y: bed.cy }, { label: '抱っこしてベッドへ', delay: 1, color: '#ff88c0' });
    }
    if (pl.skillId === 'phUlt' || pl.skillId === 'vhUlt') { const s = sisterOf(this, e); if (s) { s.lured = true; s.noticed = true; } }
  },
  /** ベッドの上：我慢が戻る（休める）……そこへ、妹が入ってくる */
  domainTurn(e, d, inside) {
    if (d.domain !== 'bed' || !inside) return;
    healMp(this, 0.03);
    for (const v of alive(this, VH)) { v.lured = true; v.noticed = true; }
    if (Math.random() < 0.3) say(this, e, 'bed');
  },
  /** 片方を叩くと、もう片方が嫉妬して強くなる */
  damaged(e) {
    const s = sisterOf(this, e);
    if (s) s.girlBoost = Math.min(1.6, (s.girlBoost ?? 1) * 1.1);
  },
  drainMul(e) {
    const h = heroOf(this);
    if (e.speciesId === VH && this.hs.mp <= this.hs.maxMp * 0.3) return 1.4;   // とろけたところを、吸い上げる
    const s = sisterOf(this, e);
    return s && chebyshev(s.tx, s.ty, h.tx, h.ty) <= 1 ? 1.25 : 1;   // 二人の間
  }
});
export const peachHornKit = sisterKit(PH);
export const violetHornKit = sisterKit(VH);

// ---------------- 23 慈愛の聖女：総決算（祝福・告解・洗礼） ----------------
const PS = 'pinkSaint';
const ledgerTotal = (c) => Object.values(c.save.currentRun.lossLedger?.girls ?? {}).reduce((s, g) => s + (g.climaxes ?? 0), 0);
export const pinkSaintKit = {
  id: PS,
  turnEnd() {
    for (const e of alive(this, PS).filter((u) => !u.shadeOf)) {
      const [p2, p3] = kitOf(this, PS).phase ?? [0.7, 0.35];
      const ph = e.hp <= e.maxHp * p3 ? 3 : e.hp <= e.maxHp * p2 ? 2 : 1;
      if (ph === (e.saintPhase ?? 1)) continue;
      e.saintPhase = ph;
      say(this, e, 'phase');
      if (ph === 2) {
        // 告解：台帳に載っている子の幻を、多かった順に呼ぶ
        const L = this.save.currentRun.lossLedger?.girls ?? {};
        const top = Object.entries(L).filter(([sp]) => sp !== PS).sort((a, b) => (b[1].climaxes ?? 0) - (a[1].climaxes ?? 0) || (b[1].exp ?? 0) - (a[1].exp ?? 0)).slice(0, 3);
        for (const [sp] of top) spawnShade(this, e, sp, { hpMul: 0.2 });
        note(this, top.length ? `告解……奪われた相手の幻が、呼ばれた（${top.length} 人）` : '告解……台帳は、まだ白い', '#ff70c0', { size: 18 });
      }
      if (ph === 3) this.domainPlace(e, 'chapel', { r: 3, turns: 999, label: '聖堂', at: { x: e.tx, y: e.ty } });
    }
  },
  choice(e, skillId, answer) {
    if (skillId !== 'psAsk' || answer !== 'accept') return;
    const got = healMp(this, 0.35);
    addMeter(this, DEBT, got, { max: this.hs.maxMp * 2, label: '借り', color: '#ff70c0', popupAt: 1 });
    note(this, `祝福で我慢が戻った（+${got}）……借りとして、台帳に`, '#ff70c0');
  },
  skillHit(e, pl) {
    if (pl.skillId === 'psPray') this.sealHero?.({ turns: 3, by: e, label: '祈り', color: '#ff70c0' });
    // 祝福（2026-12-29）：攻めずに、我慢を少し戻してくれる。……そのぶんは、借り
    if (pl.skillId === 'psBless') {
      const got = healMp(this, kitOf(this, PS).blessMp ?? 0.1);
      if (got > 0) {
        addMeter(this, DEBT, got, { max: this.hs.maxMp * 2, label: '借り', color: '#ff70c0', popupAt: 1 });
        note(this, `我慢が戻った（+${got}）……借りとして、台帳に`, '#ff70c0');
      }
    }
    if (pl.skillId === 'psBig' || pl.skillId === 'psCenter') this.setMeter(DEBT, 0);
  },
  /** 洗礼：台帳の合計（果てた回数）の分だけ、吸う量が上がる。聖堂の中は全部位の弱さが倍 */
  drainMul(e, skillId) {
    let k = 1 + 0.05 * ledgerTotal(this);
    if ((e.saintPhase ?? 1) >= 3 && this.heroDomain?.('chapel')) k *= 1.5;
    if (skillId === 'psBig') k *= 1 + this.meter(DEBT) / Math.max(1, this.hs.maxMp);
    return k;
  },
  weights(e, actions) {
    const ph = e.saintPhase ?? 1;
    for (const a of actions) {
      if (a.skillId === 'psBig') a.weight = ph >= 3 ? a.weight * 6 : 0;
      if (a.skillId === 'psAsk' || a.skillId === 'psBless') a.weight *= ph === 1 ? 3 : 0.3;
      if (a.skillId === 'psConfess') a.weight *= ph === 2 ? 3 : 0.5;
    }
  }
};

const KITS = {
  queenSucc: queenSuccKit, hushCat: hushCatKit, dragonMiko: dragonMikoKit, lickOnee: lickOneeKit, dropoutMage: dropoutMageKit,
  crestGal: crestGalKit, fallingAngel: fallingAngelKit, scentBunny: scentBunnyKit, squatBunny: squatBunnyKit, whiteSucc: whiteSuccKit,
  bellGirl: bellGirlKit, crowdOnee: crowdOneeKit, copyImp: copyImpKit, prefect: prefectKit, clawFiend: clawFiendKit,
  collarImp: collarImpKit, rainOnee: rainOneeKit, pirate: pirateKit, seniorWitch: seniorWitchKit, bully: bullyKit,
  peachHorn: peachHornKit, violetHorn: violetHornKit, pinkSaint: pinkSaintKit
};
// 幻・人混みの分身が倒れても、本体のしくみ（積み荷が戻る・宝物庫が弾ける など）は動かない
for (const k of Object.values(KITS)) {
  if (!k.killed) continue;
  const f = k.killed;
  k.killed = function killedUnlessShade(e, ...a) { return isShade(e) ? undefined : f.call(this, e, ...a); };
}
export const STAGE5_KITS = KITS;
