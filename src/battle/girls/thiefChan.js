// File: src/battle/girls/thiefChan.js
// シーフちゃん（docs/girls/thiefChan.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   カモ度（0〜100）：主人公が「カモ」なほど、吸う量が増え、背後から捕まると、はじめから身を任せてしまう。100 で下がらなくなる
//   背面ホールド：ぎゅっ → だせだせ♡ → 出させる（脱力 = bound.surrenderRate で進む）
//   動き方：目覚め（いちばん伸びたゾーン）で変わる。0〜1 盗んだら離れる／2 物陰で待つ／4 背後へ回り込む
//   スキルウェブ（data/girlWebs.js）：
//     カモの道（固有）kamoFast・kamoSticky・earlyLock・kamoSqueeze
//     ブリッジ「隙うかがい」（ai）：攻撃した直後・背を向けた瞬間に背後へ回る。予告が出たら一歩引く
//     ブリッジ「ないしょの透明化」（cloak）：離れているあいだは姿もオーラも消える。1 マスまで近づくと現れる（背後なら抱きつく）。離れると、また消える
//   数値は balance.js の girls.thiefChan、台詞は data/dialogue/thiefChan.js の sys
import { chebyshev } from '../../dungeon/gridMath.js';
import { THIEF_DIALOGUE } from '../../data/dialogue/thiefChan.js';
import { treeFlag, awakenLevel, webCfg, webMeterGain } from '../skillTree.js';
import { sayLater } from './common.js';

const ID = 'thiefChan';
const K_KAMO = 'thiefChan.kamo';
const K_LOCK = 'thiefChan.kamoLock';
const SYS = THIEF_DIALOGUE.sys;
const GOLD = '#ffd36b';
const pick = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);

const cfg = (c) => webCfg(c.p, 'thiefChan', c.B) ?? c.B.girls.thiefChan;   // 2026-12-11：スキルウェブの cfg の効果を重ねる
const flag = (c, id) => treeFlag(c.p, ID, `thief.${id}`, c.B);
const awaken = (c) => awakenLevel(c.p, ID, c.B);

// ---- カモ度 ----
export function kamoOf(c) {
  return c.meter(K_KAMO);
}

function kamoK(c) {
  return Math.min(1, kamoOf(c) / cfg(c).kamo.max);
}

/** カモ確定になるカモ度（いいカモ発見で早まる） */
function lockAt(c) {
  const K = cfg(c).kamo;
  return flag(c, 'earlyLock') ? K.earlyLockAt : K.max;
}

/** カモ度を動かす。確定したら、もう下がらない。カモの目利きで上がりやすく、カモは逃がさないで下がりにくい */
function addKamo(c, n, e = null) {
  const K = cfg(c).kamo;
  if (!n) return;
  if (n < 0 && c.meter(K_LOCK)) return;
  if (n > 0 && flag(c, 'kamoFast')) n *= K.fastMul;
  if (n > 0 && c.p) n *= webMeterGain(c.p, K_KAMO, c.B);   // スキルウェブの meterGain（2026-12-11：setMeter で数えるので、ここで掛ける）
  if (n < 0 && flag(c, 'kamoSticky')) n *= K.stickyMul;
  const before = kamoOf(c);
  const after = Math.max(0, Math.min(K.max, before + n));
  if (after === before) return;
  c.setMeter(K_KAMO, after);
  const hero = c.exp.hero;
  if (hero && Math.abs(n) >= 5) {
    const hb = c.body(hero);
    c.fx({ type: 'callout', x: hb.x + 46, y: c.head(hero).y - 18, text: n > 0 ? `カモ度 +${Math.round(n)}` : `カモ度 ${Math.round(n)}`, color: n > 0 ? GOLD : '#9fe3ff', size: 14, life: 1.0, rise: 12 });
  }
  if (after >= lockAt(c) && !c.meter(K_LOCK)) {
    c.setMeter(K_LOCK, 1);
    const hb = hero ? c.body(hero) : null;
    if (hb) {
      c.fx({ type: 'wash', color: GOLD, alpha: 0.22, mode: 'edge', life: 1.4, inSec: 0.1 });
      c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: c.head(hero).y - 130, text: 'カモ確定♡', color: GOLD, size: 30, wobble: 0.08, life: 2.2 });
      c.fx({ type: 'burst', delay: 0.2, x: hb.x, y: c.head(hero).y, shapes: ['star', 'heart'], colors: [GOLD, '#ff5fa2', '#ffffff'], count: 24, speed: [80, 220], size: [4, 9], life: 1.0, glow: true });
    }
    const who = e ?? c.exp.units.find((u) => u.speciesId === ID && c.exp.map?.isVisible?.(u.tx, u.ty));
    if (who) c.later(0.6, () => c.speak(who, SYS.kamoMax));
    c.emit('log', 'girlNote', { text: 'シーフちゃん：カモ確定。この冒険のあいだ、カモ度はもう下がらない' });
    c.emit('se', { id: 'coinTribute', gain: 0.9 });
  }
}

/** 吸う量の倍率：カモ度（カモの搾り方で、さらに） */
function kamoDrainMul(c) {
  const K = cfg(c).kamo;
  return (1 + kamoK(c) * K.drainMax) * (flag(c, 'kamoSqueeze') ? 1 + kamoK(c) * K.squeezeMax : 1);
}

/** 盗んだ：胸元にしまう仕草（光るだけ。しくみは無い） */
function pocket(c, e, { line = false, loot = true } = {}) {
  if (!c.exp.units.includes(e)) return;
  if (loot) lootGlimpse(c, e);
  const b = c.body(e);
  c.fx({ type: 'burst', x: b.x, y: c.head(e).y + 30, shapes: ['heart', 'star'], colors: [GOLD, '#ff5fa2', '#ffffff'], count: 8, speed: [30, 90], size: [3, 7], life: 0.6, gravity: -40, glow: true });
  if (line) c.later(0.5, () => { if (c.exp.units.includes(e)) c.speak(e, pick(SYS.steal)); });
}

/**
 * 谷間の盗品（チャームポイントのイベント）：盗むたびに、胸元のアップ。盗品が増えるほど大きく、長く映る。
 *   盗品 gazeAt 個から、見せびらかされて目が離せなくなる（目が離せない gazeTurns ターン）
 */
function lootGlimpse(c, e) {
  const G = c.B.charmGlimpse.thief;
  const run = c.save.currentRun;
  run.thiefLoot = (run.thiefLoot ?? 0) + 1;
  const n = Math.min(G.maxLoot, run.thiefLoot);
  if (!c.charmGlimpse(e, 'bust', 'glimpse', { key: ID, gap: G.gap, scale: 0.8 + 0.06 * n, sec: 1.0 + 0.12 * n })) return;
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: c.head(hero).y - 150, text: `谷間の盗品 ×${run.thiefLoot}`, color: GOLD, size: 18 + 2 * n, life: 1.6, rise: 8 });
  c.fx({ type: 'burst', delay: 0.25, x: hb.x, y: c.head(hero).y - 150, shapes: ['star', 'heart'], colors: [GOLD, '#ffffff', '#ff5fa2'], count: 6 + 2 * n, speed: [40, 120], size: [4, 8], life: 0.8, glow: true });
  c.emit('se', { id: 'pouchRummage', delay: 0.15, gain: 0.7 });
  if (run.thiefLoot >= G.gazeAt && !c.bound) {
    c.handleEvents(c.conditions.addStatus('gazeLocked', G.gazeTurns), e, null);
    sayLater(c, e, 0.9, pick(SYS.lootShow));
  }
}

// ---- 背面ホールドの 3 段 ----
function phaseOf(c, bound) {
  const H = cfg(c).hold;
  const r = bound?.surrenderRate ?? 0;
  return r >= H.phase3 ? 3 : r >= H.phase2 ? 2 : 1;
}

function announcePhase(c, e, phase) {
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const text = phase === 2 ? 'だせだせ♡' : '出させる♡';
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 120, text, color: phase === 3 ? GOLD : c.theme(e).main, size: phase === 3 ? 30 : 26, wobble: 0.08, life: 1.6 });
  c.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 70 + 20 * phase, squash: 0.5, color: phase === 3 ? GOLD : c.theme(e).main, width: 5, alpha: 0.8, life: 0.7 });
  if (phase === 3) c.fx({ type: 'wash', color: '#5a0f3f', alpha: 0.3, mode: 'full', life: 1.2, inSec: 0.1 });
  c.speak(e, phase === 2 ? SYS.phase2 : SYS.phase3, { bubble: false });
  c.emit('se', { id: phase === 3 ? 'heartBurst' : 'heartPop', gain: 0.8 });
}

/** 背後にいるか（主人公の向きの反対側） */
function behindHero(c, e) {
  const hero = c.exp.hero;
  const d = hero.dir ?? { dx: 0, dy: 1 };
  return (e.tx - hero.tx) * d.dx + (e.ty - hero.ty) * d.dy < 0;
}

// ---- 透明化（ブリッジ「ないしょの透明化」）。姿も、まわりのオーラも消える ----
function cloak(c, e) {
  if (e.cloaked) return;
  e.cloaked = true;
  const hero = c.exp.hero;
  if (c.exp.map?.isVisible?.(e.tx, e.ty)) {
    const b = c.body(e);
    c.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['dot', 'heartLine'], colors: ['#ffffff', c.theme(e).glow], count: 14, speed: [30, 90], size: [3, 6], life: 0.7 });
    c.speak(e, SYS.cloakIn);
    if (hero) {
      const hb = c.body(hero);
      c.fx({ type: 'callout', delay: 0.3, x: hb.x, y: c.head(hero).y - 96, text: '……足音が、消えた', color: '#d9c2ff', size: 18, life: 1.8 });
    }
    c.emit('log', 'girlNote', { text: 'シーフちゃんの姿が消えた……（1 マスまで近づくと、姿を現す）' });
    c.emit('se', { id: 'warning', gain: 0.5 });
  }
}

function uncloak(c, e, { broken = false } = {}) {
  if (!e.cloaked) return;
  e.cloaked = false;
  const b = c.body(e);
  c.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['heart', 'star', 'dot'], colors: [c.theme(e).main, GOLD, '#ffffff'], count: 18, speed: [60, 180], size: [4, 8], life: 0.7, glow: true });
  if (broken) c.speak(e, SYS.cloakBroken);
}

/** 主人公の攻撃の予告・攻撃の届くマスにいるか（隙うかがい：いたら一歩引く） */
function inHeroThreat(c, e) {
  const hero = c.exp.hero;
  const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
  const dir = hero.dir ?? { dx: 0, dy: 1 };
  return d <= 1 && (e.tx - hero.tx) === dir.dx && (e.ty - hero.ty) === dir.dy;   // 主人公の正面（次に殴られるマス）
}

/**
 * 背後の予告（2026-11-23。docs/stage1/design.md 3-1）：背後へ回る前に、主人公の背中のマスが光る。
 *   次のターン、主人公が同じ場所・同じ向きのままなら、背後へ回って抱きつく。振り向く・動くと、外れる
 */
function planBehind(c, e) {
  const hero = c.exp.hero;
  const d = hero.dir ?? { dx: 0, dy: 1 };
  const x = hero.tx - d.dx;
  const y = hero.ty - d.dy;
  if (!c.exp.map.isWalkable(x, y) || (c.exp.unitAt(x, y) && c.exp.unitAt(x, y) !== e)) return false;
  e.thiefBackPlan = { x, y, hx: hero.tx, hy: hero.ty, dx: d.dx, dy: d.dy, turn: c.exp.turnCount };
  c.warnTile?.({ x, y, color: '#ff9933', label: 'うしろ', owner: e.id, turns: 1 });
  const hb = c.body(hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 96, text: '背中を、ねらわれている……（振り向けば防げる）', color: '#ffb366', size: 17, life: 1.8 });
  c.speak(e, pick(['うしろ、がら空き〜♡', 'ねえ、背中……見せてくれてるの？', 'つぎ、うしろからいくね♡', '振り向かないの？ じゃあ、背中もらうね♡', 'そのまま前向いてて〜？ すぐ行くから']));
  c.emit('se', { id: 'warning', gain: 0.5 });
  return true;
}

/** 予告の次のターン：まだ背中を向けていれば、背後へ回って抱きつく */
function fireBehind(c, e) {
  const P = e.thiefBackPlan;
  e.thiefBackPlan = null;
  c.clearWarnTiles?.(e.id);
  const hero = c.exp.hero;
  const d = hero.dir ?? { dx: 0, dy: 1 };
  const still = hero.tx === P.hx && hero.ty === P.hy && d.dx === P.dx && d.dy === P.dy;
  if (!still) {
    c.speak(e, pick(['あっ、気づかれた〜', 'ちぇー、振り向いちゃった', 'むー、カンがいいなぁ', 'え、こっち見んの？ ずるくない？', 'はいはい、今回はやめとく〜']));
    return false;
  }
  if (!c.blinkBehind(e)) return false;
  c.speak(e, pick(['うしろ、いただき♡', 'つかまえた〜♡ 背中、あったかいね', 'ばぁ♡ 振り向かなかったね〜', 'はい、おんぶ確定〜♡', '言ったじゃん、うしろから行くって♡']));
  if (!c.bound && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) c.startBound(e, 'thiefBackHold');
  return true;
}

/** 拘束中のスリ：ほかの子が主人公を拘束していると、隣へ寄って持ち物やお金を抜き取る（every ターンに 1 回） */
function boundSteal(c, e) {
  const T = c.B.tactics.thiefSteal;
  const hero = c.exp.hero;
  if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
    c.exp.stepTowardUnit?.(e, hero);
    return true;
  }
  const turn = c.exp.turnCount;
  if ((e.boundStealTurn ?? -99) + T.every > turn) return true;   // 隙をうかがう
  e.boundStealTurn = turn;
  c.eco.steal(e, 'thiefPick');
  pocket(c, e, { line: true });
  c.emit('log', 'girlNote', { text: 'シーフちゃんが、動けないすきに懐を探っている……' });
  return true;
}

export const thiefKit = {
  id: ID,

  // ---- 吸う量 ----
  /** 技で吸う量の倍率（useSkill から） */
  drainMul(e, skillId) {
    let m = kamoDrainMul(this);
    if (skillId === 'thiefPeek' && flag(this, 'peek')) m *= cfg(this).peekStrong;
    return m;
  },

  /** 拘束で吸う量の倍率（binderPulse から）。背面ホールドの段・合いの手の拍 */
  bindMul(e, b, bound) {
    const H = cfg(this).hold;
    const phase = phaseOf(this, bound);
    let m = H.mul[phase - 1] * kamoDrainMul(this);
    if (phase >= 2) {
      b.thiefBeat = ((b.thiefBeat ?? 0) + 1) % 2;
      if (b.thiefBeat === 0) m *= H.rhythmMul;   // だせ・だせ・♡ の「♡」
      if (flag(this, 'dasedase')) m *= H.dasedaseUp;
    }
    if (b.skillId === 'thiefUltHold') m *= H.ultMul;
    return m;
  },

  // ---- 技が当たった ----
  skillHit(e, pl) {
    const K = cfg(this).kamo;
    const { skillId } = pl;
    const run = this.save.currentRun;
    addKamo(this, K.gain.hit, e);
    if (skillId === 'thiefPeek' || skillId === 'thiefKiss' || skillId === 'thiefUltHeart' || skillId === 'thiefSig') addKamo(this, K.gain.gaze, e);   // 見とれた
    // 同じ手に、続けて引っかかった
    const last = run.thiefLastHit;
    if (last && last.skillId === skillId && this.exp.turnCount - last.turn <= 4) addKamo(this, K.gain.repeat, e);
    run.thiefLastHit = { skillId, turn: this.exp.turnCount };
    const stolen = skillId === 'thiefPick' || skillId === 'thiefShadow' || skillId === 'thiefSig';
    const heart = skillId === 'thiefKiss' || skillId === 'thiefUltHeart';
    if (stolen || heart) pocket(this, e, { line: stolen && Math.random() < 0.5, loot: stolen });
    // 心泥棒の道
    if (heart && flag(this, 'kissSteal')) this.handleEvents(this.conditions.addStatus('inattentive', cfg(this).kissSteal.turns), e, skillId);
    if (heart && flag(this, 'like') && Math.random() < cfg(this).likeSteal.charmChance) this.handleEvents(this.conditions.addStatus('charmed', 1), e, skillId);
    // 背中の道：回り込んだら、次は抱きつく
    if (skillId === 'thiefShadow') e.comboNext = 'thiefBackHold';
    // 目覚め 0〜1：盗んだら、すぐ離れる
    if (stolen && awaken(this) <= 1) e.thiefFleeUntil = this.exp.turnCount + cfg(this).flee.turns;
  },

  /** 誘い（ちらり見せ）の答え */
  choice(e, skillId, answer) {
    const K = cfg(this).kamo;
    if (answer === 'accept') addKamo(this, K.gain.accept, e);
    else if (answer === 'timeout') addKamo(this, K.gain.gaze, e);
    else if (answer === 'resist') addKamo(this, -K.lose.resist, e);
  },

  // ---- 拘束 ----
  bindStart(e, skillId) {
    const bound = this.bound;
    if (!bound || bound.binders[0]?.unit !== e) return;
    const C = cfg(this);
    let add = kamoK(this) * C.kamo.surrenderMax * 0.5;   // カモほど、はじめから身を任せている
    if (e.cloakAmbush) add += C.cloak.ambushSurrender;
    bound.surrenderRate = Math.min(1, bound.surrenderRate + add);
    if (skillId === 'thiefUltHold') bound.surrenderRate = Math.max(bound.surrenderRate, C.hold.phase3);
    e.cloakAmbush = false;
    bound.thiefPhase = phaseOf(this, bound);
    this.refreshBoundRequirement();
    if (bound.thiefPhase >= 2) this.later(0.9, () => { if (this.bound === bound) announcePhase(this, e, bound.thiefPhase); });
  },

  /** 拘束の 1 秒ごと（boundSecond から） */
  bindSecond(e, b, bound) {
    const C = cfg(this);
    // 身を任せる：脱力の溜まりが速い（損しかない）
    if (bound.pressing) {
      bound.surrenderRate = Math.min(1, bound.surrenderRate + C.hold.pressSurrenderPerSec);
      addKamo(this, C.kamo.gain.pressPerSec, e);
      if (!b.thiefPressSaid) {
        b.thiefPressSaid = true;
        this.speak(e, SYS.kamoPress);
      }
      this.refreshBoundRequirement();
    }
    // 連打をやめた
    if (bound.idleSec >= C.kamo.idleSec && !b.thiefIdleSaid) {
      b.thiefIdleSaid = true;
      addKamo(this, C.kamo.gain.idle, e);
      this.speak(e, SYS.kamoIdle);
    }
    // 段が上がった
    const phase = phaseOf(this, bound);
    if (phase > (bound.thiefPhase ?? 1)) {
      bound.thiefPhase = phase;
      announcePhase(this, e, phase);
    }
    // 手ずから貢がせ：主人公自身の手で、差し出させる
    if (flag(this, 'tribute')) {
      b.thiefTributeSec = (b.thiefTributeSec ?? 0) + 1;
      if (b.thiefTributeSec >= C.hold.tributeEverySec) {
        b.thiefTributeSec = 0;
        this.eco.steal(e, 'thiefTribute');
        pocket(this, e);
        if (!b.thiefTributeSaid) {
          b.thiefTributeSaid = true;
          this.speak(e, SYS.tribute);
        }
      }
    }
  },

  bindEnd(e, b, reason) {
    const C = cfg(this);
    if (reason === 'escape') {
      const wasKamo = kamoOf(this) >= C.kamo.callAt;
      addKamo(this, -C.kamo.lose.escape, e);
      this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, wasKamo ? SYS.endured : pick(['ちぇ〜、逃げられた', 'え〜、まだ出してないじゃん', 'あ、ずるっ。せっかく背中あったかかったのに', 'ふーん、逃げるんだ。……また背中ねらうから'])); });
    }
    // ずっとおんぶ：離れても、張りついたまま
    if (flag(this, 'cling')) {
      e.clingUntil = this.exp.turnCount + C.cling.turns;
      if (reason === 'escape') this.later(1.0, () => { if (this.exp.units.includes(e)) this.speak(e, SYS.cling); });
    }
  },

  // ---- 叩かれた・倒れた ----
  damaged(e) {
    if (e.cloaked) uncloak(this, e, { broken: true });
  },

  /** ほかの子が叩かれるとき：私だけ見て（彼女が見えていると、ほかの子への攻撃が空振りしやすい） */
  defendOther(target) {
    if (target.speciesId === ID || !flag(this, 'watchMe')) return null;
    const me = this.exp.units.find((u) => u.speciesId === ID && !u.cloaked && this.exp.map?.isVisible?.(u.tx, u.ty));
    if (!me || Math.random() >= cfg(this).watchMe.dodge) return null;
    this.later(0.2, () => { if (this.exp.units.includes(me)) this.speak(me, pick(['ねえ、どこ見てんの？ あたしだけ見て♡', 'よそ見とか、ありえないんだけど', 'その子より、あたしのほうがいいでしょ？', 'はい、手元が留守〜♡ ちゃんとこっち見な？'])); });
    return { dodge: true };
  },

  killed(e) {
    addKamo(this, -cfg(this).kamo.lose.kill, e);
    this.speak(e, SYS.killed);
  },

  // ---- ターン ----
  turnEnd() {
    const C = cfg(this);
    const hero = this.exp.hero;
    if (!hero) return;
    const turn = this.exp.turnCount;
    for (const e of this.exp.units) {
      if (e.speciesId !== ID || e.kind !== 'enemy') continue;
      const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
      // 背後を取られる前に、振り向いた
      const behind = behindHero(this, e);
      if (e.thiefWasBehind && !behind && d <= 2 && !this.bound && turn - (e.thiefFaceTurn ?? -99) >= C.kamo.faceEvery) {
        e.thiefFaceTurn = turn;
        addKamo(this, -C.kamo.lose.face, e);
      }
      e.thiefWasBehind = behind && d <= 2;
      // ないしょの透明化：離れると消える。1 マスまで近づくと現れる
      if (flag(this, 'cloak')) {
        const inBind = this.bound?.binders?.some((b) => b.unit === e);
        if (!e.cloaked && !inBind && d >= C.cloak.hideDist) cloak(this, e);
        else if (e.cloaked && d <= C.cloak.revealDist) uncloak(this, e);
      }
    }
  },

  // ---- 動き方（敵の番のはじめ。true なら、この番はおしまい） ----
  act(e) {
    const C = cfg(this);
    const hero = this.exp.hero;
    if (hero && this.bound && !this.bound.binders.some((b) => b.unit === e)) return boundSteal(this, e);   // ほかの子が拘束している：スリに回る
    if (!hero || this.bound) return false;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    const turn = this.exp.turnCount;
    // 透明のあいだ：背後へ回り込み、1 マスまで来たら現れる（背後なら、そのまま抱きつく）
    if (e.cloaked) {
      const dir = hero.dir ?? { dx: 0, dy: 1 };
      const goal = { tx: hero.tx - dir.dx, ty: hero.ty - dir.dy };
      if (d <= 2 && this.blinkBehind(e)) {
        if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= C.cloak.revealDist) {
          uncloak(this, e);
          e.cloakAmbush = true;
          this.speak(e, SYS.cloakAmbush);
          this.startBound(e, 'thiefBackHold');
        }
        return true;
      }
      this.exp.stepTowardUnit?.(e, goal);
      return true;
    }
    // 背後の予告の次のターン
    if (e.thiefBackPlan) {
      if (turn > e.thiefBackPlan.turn) return fireBehind(this, e) || true;
      return true;   // 予告したターンは、待つ
    }
    // 隙うかがい：主人公の正面（次に殴られるマス）にいたら一歩引く。背を向けた・攻撃した直後なら、背後をねらう（予告）
    if (flag(this, 'ai')) {
      const lastAttack = this.save.currentRun.lastHeroAttackTurn ?? -99;
      if (d <= 2 && !behindHero(this, e) && turn - lastAttack <= 1 && turn - (e.thiefAiBlinkTurn ?? -99) >= C.ai.blinkEvery && planBehind(this, e)) {
        e.thiefAiBlinkTurn = turn;
        return true;
      }
      if (inHeroThreat(this, e) && Math.random() < C.ai.stepBackChance) {
        this.exp.fleeStep?.(e, [hero]);
        return true;
      }
    }
    // 目覚め 0〜1：盗んだら、すぐ離れる
    if ((e.thiefFleeUntil ?? -1) > turn && awaken(this) <= 1) {
      if (!e.thiefFleeSaid) {
        e.thiefFleeSaid = true;
        this.speak(e, SYS.flee);
      }
      this.exp.fleeStep?.(e, [hero]);
      return true;
    }
    e.thiefFleeSaid = false;
    // 目覚め 4：いつも背後をねらう。向きを合わされたら、回り込む
    if (awaken(this) >= C.behind.awaken && d <= 1 && !behindHero(this, e) && Math.random() < C.behind.chance && planBehind(this, e)) return true;
    return false;
  },

  /** 行動の重み（enemyActions から） */
  weights(e, actions, dist) {
    const C = cfg(this);
    const turn = this.exp.turnCount;
    const lv = awaken(this);
    for (const a of actions) {
      if (a.category === 'bind') {
        a.weight *= 1 + kamoK(this);                                   // カモからは、搾り取りたい
        if ((e.clingUntil ?? -1) >= turn) a.weight *= C.cling.bindMul;  // ずっとおんぶ
        if (flag(this, 'ai') && behindHero(this, e)) a.weight *= C.ai.backBindMul;   // 隙うかがい：背後からなら、すかさず抱きつく
      }
      if (a.category === 'move' && lv === C.lurk.awaken && dist > 1) a.weight *= 0.3;   // 目覚め 2：物陰で待つ
      if (['thiefUltHold', 'thiefUltHeart'].includes(a.skillId)) a.weight *= 1.6;
    }
  },

  /** 台詞：カモ度が高いと「カモくん」 */
  voice(e, line) {
    return kamoOf(this) >= cfg(this).kamo.callAt ? line.replaceAll('おにーさん', 'カモくん') : line;
  }
};
