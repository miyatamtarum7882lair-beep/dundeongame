// File: src/battle/girls/thiefChan.js
// シーフちゃん（docs/girls/thiefChan.md）のしくみ。battle/combatGirls.js から、Combat を this にして呼ばれる。
//   カモ度（0〜100）：主人公が「カモ」なほど、吸う量が増え、背後から捕まると、はじめから身を任せてしまう。100 で下がらなくなる
//   胸元の金庫：盗んだ物（経験値・アイテム・心）を貯める。段が上がるほど強い。倒すと物は戻る（fence。経験値と心は戻らない）
//   背面ホールド：ぎゅっ → だせだせ♡ → 出させる（脱力 = bound.surrenderRate で進む）
//   動き方：目覚め（いちばん伸びた枝の段）で変わる。0〜1 盗んだら離れる／2 物陰で待つ／4 背後へ回り込む／6 透明化
//   数値は balance.js の girls.thiefChan、台詞は data/dialogue/thiefChan.js の sys
import { chebyshev } from '../../dungeon/gridMath.js';
import { THIEF_DIALOGUE } from '../../data/dialogue/thiefChan.js';
import { treeFlag, awakenLevel, treeComplete } from '../skillTree.js';

const ID = 'thiefChan';
const K_KAMO = 'thiefChan.kamo';
const K_LOCK = 'thiefChan.kamoLock';
const K_VAULT = 'thiefChan.vault';
const SYS = THIEF_DIALOGUE.sys;
const GOLD = '#ffd36b';
const pick = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a);

const cfg = (c) => c.B.girls.thiefChan;
const flag = (c, id) => treeFlag(c.p, ID, `thief.${id}`, c.B);
const awaken = (c) => awakenLevel(c.p, ID, c.B);

// ---- カモ度 ----
export function kamoOf(c) {
  return c.meter(K_KAMO);
}

function kamoK(c) {
  return Math.min(1, kamoOf(c) / cfg(c).kamo.max);
}

/** カモ度を動かす。100 になったら、もう下がらない */
function addKamo(c, n, e = null) {
  const K = cfg(c).kamo;
  if (!n) return;
  if (n < 0 && c.meter(K_LOCK)) return;
  const before = kamoOf(c);
  const after = Math.max(0, Math.min(K.max, before + n));
  if (after === before) return;
  c.setMeter(K_KAMO, after);
  const hero = c.exp.hero;
  if (hero && Math.abs(n) >= 5) {
    const hb = c.body(hero);
    c.fx({ type: 'callout', x: hb.x + 46, y: c.head(hero).y - 18, text: n > 0 ? `カモ度 +${Math.round(n)}` : `カモ度 ${Math.round(n)}`, color: n > 0 ? GOLD : '#9fe3ff', size: 14, life: 1.0, rise: 12 });
  }
  if (after >= K.max && !c.meter(K_LOCK)) {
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

// ---- 胸元の金庫 ----
function vaultStage(c) {
  const V = cfg(c).vault;
  return Math.min(V.maxStage, Math.floor(c.meter(K_VAULT) / V.ptsPerStage));
}

function vaultMul(c) {
  const V = cfg(c).vault;
  return 1 + vaultStage(c) * V.drainPerStage * (flag(c, 'greedy') ? V.greedyMul : 1);
}

/** 金庫にしまう（点）。しまう仕草：胸元にハートがポンッ */
function stash(c, e, pts, { line = false } = {}) {
  if (!(pts > 0)) return;
  const before = vaultStage(c);
  c.setMeter(K_VAULT, c.meter(K_VAULT) + pts * (flag(c, 'vaultPlus') ? 2 : 1));
  const after = vaultStage(c);
  if (!c.exp.units.includes(e)) return;
  const b = c.body(e);
  const y = c.head(e).y + 30;
  c.fx({ type: 'burst', x: b.x, y, shapes: ['heart', 'star'], colors: [GOLD, '#ff5fa2', '#ffffff'], count: 6 + 2 * after, speed: [30, 90], size: [3, 7], life: 0.6, gravity: -40, glow: true });
  if (after > before) {
    c.fx({ type: 'callout', x: b.x, y: c.head(e).y - 40, text: `胸元の金庫 ${after}段`, color: GOLD, size: 16, life: 1.4, rise: 10 });
    c.emit('se', { id: 'coinTribute', tx: e.tx, ty: e.ty, gain: 0.6 });
  }
  if (line) c.later(0.5, () => { if (c.exp.units.includes(e)) c.speak(e, pick(SYS.stash)); });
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

// ---- 透明化（完全体） ----
function cloak(c, e) {
  if (e.cloaked) return;
  e.cloaked = true;
  const hero = c.exp.hero;
  if (c.exp.map?.isVisible?.(e.tx, e.ty)) {
    const b = c.body(e);
    c.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['dot', 'heartLine'], colors: ['#ffffff', c.theme(e).glow], count: 14, speed: [30, 90], size: [3, 6], life: 0.7 });
    c.speak(e, SYS.cloakIn);
  }
  if (hero) {
    const hb = c.body(hero);
    c.fx({ type: 'callout', delay: 0.3, x: hb.x, y: c.head(hero).y - 96, text: '……足音が、消えた', color: '#d9c2ff', size: 18, life: 1.8 });
  }
  c.emit('log', 'girlNote', { text: 'シーフちゃんの姿が消えた……（攻撃が当たれば、姿を現す）' });
  c.emit('se', { id: 'warning', gain: 0.5 });
}

function uncloak(c, e, { broken = false } = {}) {
  if (!e.cloaked) return;
  e.cloaked = false;
  e.recloakAt = c.exp.turnCount + cfg(c).cloak.recloakTurns;
  const b = c.body(e);
  c.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['heart', 'star', 'dot'], colors: [c.theme(e).main, GOLD, '#ffffff'], count: 18, speed: [60, 180], size: [4, 8], life: 0.7, glow: true });
  if (broken) c.speak(e, SYS.cloakBroken);
}

export const thiefKit = {
  id: ID,

  // ---- 吸う量 ----
  /** 技で吸う量の倍率（useSkill から） */
  drainMul(e, skillId) {
    let m = (1 + kamoK(this) * cfg(this).kamo.drainMax) * vaultMul(this);
    if (skillId === 'thiefPeek' && flag(this, 'peek')) m *= cfg(this).peekStrong;
    if (skillId === 'thiefUltVault') m *= 1 + vaultStage(this) * cfg(this).vault.openPerStage;
    return m;
  },

  /** 拘束で吸う量の倍率（binderPulse から）。背面ホールドの段・合いの手の拍 */
  bindMul(e, b, bound) {
    const H = cfg(this).hold;
    const phase = phaseOf(this, bound);
    let m = H.mul[phase - 1] * (1 + kamoK(this) * cfg(this).kamo.drainMax) * vaultMul(this);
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
    const { skillId, flags } = pl;
    const run = this.save.currentRun;
    addKamo(this, K.gain.hit, e);
    if (skillId === 'thiefPeek' || skillId === 'thiefKiss' || skillId === 'thiefUltHeart') addKamo(this, K.gain.gaze, e);   // 見とれた
    // 同じ手に、続けて引っかかった
    const last = run.thiefLastHit;
    if (last && last.skillId === skillId && this.exp.turnCount - last.turn <= 4) addKamo(this, K.gain.repeat, e);
    run.thiefLastHit = { skillId, turn: this.exp.turnCount };
    // 胸元の金庫：吸った分・盗んだ物・心
    const stolen = skillId === 'thiefPick' || skillId === 'thiefShadow';
    const heart = skillId === 'thiefKiss' || skillId === 'thiefUltHeart';
    stash(this, e, (pl.total?.exp > 0 || pl.total?.mp > 0 ? 1 : 0) + (stolen ? 1 : 0) + (heart ? 1 : 0), { line: stolen && Math.random() < 0.5 });
    if (skillId === 'thiefUltVault') this.setMeter(K_VAULT, 0);   // 大開放：金庫は空っぽ
    // 心泥棒の道
    if (heart && flag(this, 'kissSteal')) this.handleEvents(this.conditions.addStatus('inattentive', cfg(this).kissSteal.turns), e, skillId);
    if (heart && flag(this, 'like') && Math.random() < cfg(this).likeSteal.charmChance) this.handleEvents(this.conditions.addStatus('charmed', 1), e, skillId);
    // 背中の道：回り込んだら、次は抱きつく
    if (skillId === 'thiefShadow') e.comboNext = 'thiefBackHold';
    if (stolen) {
      if (flag(this, 'split') && !flags?.gentle) this.eco.steal(e, skillId);   // 山分けの帳簿：もう一回
      if (flag(this, 'greedy')) e.greedyUntil = this.exp.turnCount + cfg(this).vault.greedyOpenTurns;   // 欲張って、隙ができる
      // 目覚め 0〜1：盗んだら、すぐ離れる
      if (awaken(this) <= 1) e.thiefFleeUntil = this.exp.turnCount + cfg(this).flee.turns;
    }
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
    if (e.thiefSigPending) add += C.hold.sigStartSurrender;
    if (e.cloakAmbush) add += C.cloak.ambushSurrender;
    bound.surrenderRate = Math.min(1, bound.surrenderRate + add);
    if (skillId === 'thiefUltHold') bound.surrenderRate = Math.max(bound.surrenderRate, C.hold.phase3);
    e.thiefSigPending = false;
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
        stash(this, e, 1);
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
      this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, wasKamo ? SYS.endured : pick(['ちぇ〜、逃げられた', 'え〜、まだ出してないじゃん'])); });
    }
    // ずっとおんぶ：離れても、張りついたまま
    if (flag(this, 'cling')) {
      e.clingUntil = this.exp.turnCount + C.cling.turns;
      if (reason === 'escape') this.later(1.0, () => { if (this.exp.units.includes(e)) this.speak(e, SYS.cling); });
    }
    if (treeComplete(this.p, ID)) e.recloakAt = this.exp.turnCount + C.cloak.recloakTurns;
  },

  // ---- 叩かれた・倒れた ----
  damaged(e) {
    if (e.cloaked) uncloak(this, e, { broken: true });
  },

  /** 自分が叩かれるとき（heroAttack から）：欲張っている直後は、受けるダメージが増える */
  defendSelf(e) {
    if ((e.greedyUntil ?? -1) >= this.exp.turnCount) {
      this.speak(e, SYS.greedy);
      return { mul: cfg(this).vault.greedyHitMul };
    }
    return null;
  },

  /** ほかの子が叩かれるとき：私だけ見て（彼女が見えていると、ほかの子への攻撃が空振りしやすい） */
  defendOther(target) {
    if (target.speciesId === ID || !flag(this, 'watchMe')) return null;
    const me = this.exp.units.find((u) => u.speciesId === ID && !u.cloaked && this.exp.map?.isVisible?.(u.tx, u.ty));
    if (!me || Math.random() >= cfg(this).watchMe.dodge) return null;
    this.later(0.2, () => { if (this.exp.units.includes(me)) this.speak(me, pick(['ねえ、どこ見てんの？ あたしだけ見て♡', 'よそ見とか、ありえないんだけど'])); });
    return { dodge: true };
  },

  killed(e) {
    const C = cfg(this);
    addKamo(this, -C.kamo.lose.kill, e);
    const n = this.meter(K_VAULT);
    const rest = this.exp.units.filter((u) => u !== e && u.speciesId === ID && u.hp > 0).length;
    if (n > 0) {
      this.setMeter(K_VAULT, rest ? n * rest / (rest + 1) : 0);   // 倒した子の分だけ、金庫が減る
      // 経験値と心は、その場で弾けて消える（物は fence が返す）
      const b = this.body(e);
      this.fx({ type: 'burst', x: b.x, y: this.head(e).y + 30, shapes: ['heart', 'star', 'dot'], colors: [GOLD, '#c08bff', '#ff5fa2'], count: 30, speed: [80, 240], size: [4, 9], life: 1.1, glow: true });
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 50, text: '金庫の中身が、弾けて消えた……', color: '#d9c2ff', size: 16, life: 1.8 });
    }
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
      // 利子
      if (flag(this, 'interest') && turn % C.vault.interestEvery === 0 && this.meter(K_VAULT) > 0) stash(this, e, 1);
      // 完全体：透明化
      if (treeComplete(this.p, ID) && !e.cloaked && !this.bound && turn >= (e.recloakAt ?? 0)) cloak(this, e);
      else if (e.cloaked && d <= 4) {
        // 透明のあいだも、予兆は出す（空気のゆらぎ）
        const b = this.body(e);
        this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['dot'], colors: ['#ffffff', '#d9c2ff'], count: 4, speed: [10, 30], size: [2, 4], life: 0.8, gravity: -20 });
      }
    }
  },

  // ---- 動き方（敵の番のはじめ。true なら、この番はおしまい） ----
  act(e) {
    const C = cfg(this);
    const hero = this.exp.hero;
    if (!hero || this.bound) return false;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    const turn = this.exp.turnCount;
    // 完全体：透明のまま、背後へ回り込み、現れて抱きつく
    if (e.cloaked) {
      if (d <= 1 && behindHero(this, e)) {
        uncloak(this, e);
        e.cloakAmbush = true;
        this.speak(e, SYS.cloakAmbush);
        this.startBound(e, 'thiefBackHold');
        return true;
      }
      const dir = hero.dir ?? { dx: 0, dy: 1 };
      const goal = { tx: hero.tx - dir.dx, ty: hero.ty - dir.dy };
      if (d <= 2 && this.blinkBehind(e)) return true;
      this.exp.stepTowardUnit?.(e, goal);
      return true;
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
    if (awaken(this) >= C.behind.awaken && d <= 1 && !behindHero(this, e) && Math.random() < C.behind.chance && this.blinkBehind(e)) return true;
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
      }
      if (a.category === 'move' && lv === C.lurk.awaken && dist > 1) a.weight *= 0.3;   // 目覚め 2：物陰で待つ
      if (['thiefUltHold', 'thiefUltHeart', 'thiefUltVault'].includes(a.skillId)) a.weight *= 1.6;
      if (a.skillId === 'thiefUltVault' && vaultStage(this) < 2) a.weight *= 0.2;   // 貯まってから開ける
    }
  },

  /** 看板の攻め「うしろから抱きつき」に当たった：背後へ回って、2 段目から */
  strikeHit(e) {
    if (this.bound || this.defeated) return;
    if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1 || !behindHero(this, e)) this.blinkBehind(e);
    if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1) return;
    e.thiefSigPending = true;
    this.speak(e, 'みーつけた。動いちゃだめだよ？');
    this.startBound(e, 'thiefBackHold');
  },

  /** 台詞：カモ度が高いと「カモくん」 */
  voice(e, line) {
    return kamoOf(this) >= cfg(this).kamo.callAt ? line.replaceAll('おにーさん', 'カモくん') : line;
  }
};
