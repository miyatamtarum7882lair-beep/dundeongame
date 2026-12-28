// File: src/battle/combatChoice.js
// Combat のメソッド群：選択肢・遠くからの誘惑・見とれて当たる。combat.js から Combat.prototype へ取り込む。
import { releaseChoiceOf } from '../data/burstRelease.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { canStep, chebyshev, ACTION_DIRS } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { normalizeStage } from './skillStage.js';
import { choiceFor, sceneLineFor, midLineFor } from '../data/enemyDialogue.js';
import { CONDITIONS, STATUSES } from '../data/conditioning.js';
import { recordChoice } from './skillEvolution.js';
import { companionLureChoice, fallenRiteChoice } from '../data/companions.js';
import { PLEDGE, DEAL, KEPT, SELL } from '../data/teaseIdeas.js';
import { SURRENDER, HUNGRY } from '../data/huntTricks.js';
import { MILK } from '../data/milkBait.js';
import { CHARGE } from '../data/heroFinisher.js';
import { enemyLevelDrainMul as lvMul } from './drainLevel.js';
import { weakStageTo } from './weakness.js';
import { REF_ASKS } from './combatRefTricks.js';
import { CHOICE_PUSH, CHOICE_LAST, CHOICE_HOVER, CHOICE_PLEA, CHOICE_SLIP, CHOICE_INNER } from './combatShared.js';
import { nowSec, pickLine as pickOf } from '../core/util.js';

// 女の子のひとこと（どの子が言ってもよい形）
const LURED_ACCEPT_LINES = ['自分から来てくれたんだ♡ ……ぎゅーっ', 'おいでって言ったら、ほんとに来ちゃった♡', 'ほら、腕の中。……ここに来たかったんでしょ？', '負けたくないって顔して、足は正直だね♡'];
const LURED_TIMEOUT_LINES = ['ずっと見とれてたね♡ ……ほら、つかまえた', '返事、まだ？ ……待ってるあいだに、つかまえちゃった', 'ぼーっとしてるから……もう、腕の中だよ♡'];
const AGAIN_LINES = ['もう一回、ね？♡', 'またよけないの？ ……じゃあ、もう一発♡', 'まだ見とれてる。……おかわり、いくよ', 'ふふ、ちゃんと見ててね。……もう一回♡'];
const CHARM_CAPTURE_LINES = ['ほら……もう、つかまえた♡', '動けないなら、こっちから行くね♡', 'とろんとした顔……そのまま、おいで'];
const streakLines = (n) => [`ふふ……${n}回も乗ってくれたね♡ もう、自分から来てるのと同じだよ？`, '断ろうと思えば、断れたのにね♡ ……つかまえた', 'また乗っちゃった。……もう、迷ってるふりはおしまい♡', '誘うたびに来てくれるんだもん。……今度は、離さないよ'];
// 選択肢を出したときに、答えを待っている誘い（取りやめたら、出さなかったのと同じに戻す）
const PENDING_KEYS = ['refAskPending', 'companionLurePending', 'surrenderPending', 'hungryPending', 'lewdAskPending', 'milkPending', 'chargePending', 'keptPending', 'sellPending', 'pledgePending', 'dealPending', 'fallenRitePending'];

export const choiceMethods = {
  // 見とれて、その場で当たってしまうような技（投げキッス・セクシーポーズ・視線など）
  //   2026-12-11：「わざと当たる」のボタンは外した。答えられずに時間が切れると、見とれたまま、その場で当たる
  canDeliberate(skillId) {
    const def = SKILL_DEFS[skillId];
    return Boolean(def && !def.eventOnly && def.category === 'special' && (def.resist === 'dodge' || ['skill_blowKiss', 'skill_sexyPose'].includes(def.motionAlt ?? def.motion)));
  },

  // 選択肢の説明：どんな技か、それぞれを選ぶと何が起こるか
  choiceNotes(enemy, skillId) {
    const { B } = this;
    if (REF_ASKS.has(skillId) && this.refAskPending?.skillId === skillId) return this.refAskPending.notes;   // 契約・おあずけ（2026-12-12。combatRefTricks.js）
    if (skillId === 'companionLure') {   // 仲間が捕まった瞬間の誘い（2026-12-03）
      const L = B.companions?.lure ?? {};
      const name = this.companionLurePending?.name ?? '仲間';
      return { skill: `${name}が捕まった瞬間の、誘い`, resist: `振り払って、${name}を助けに向かう`, accept: `見とれて ${L.acceptTurns ?? 2} ターン動けない。そのあいだ、${name}は早く吸われ、穢れる`, deliberate: null, timeout: `答えないと、見とれたことになる（${L.timeoutTurns ?? 1} ターン）` };
    }
    if (skillId === 'surrenderAsk') {   // 降参のふり（2026-12-07。combatHunt.js）
      const H = B.huntTricks?.surrender ?? {};
      return { skill: '追いつめた子の、降参', resist: 'とどめを刺す（何も起こらない）', accept: `見逃して近づくと、抱きつかれてそのまま吸われる（×${H.drainMul ?? 1}）。自分から油断した：堕ち度が上がる`, timeout: '答えないと、見逃したことになる' };
    }
    if (skillId === 'hungryAsk') {   // お腹を空かせた子（2026-12-07。combatHunt.js）
      const H = B.huntTricks?.hungry ?? {};
      return { skill: 'お腹を空かせた子の、おねだり', resist: `断る（ついてきて、${H.asks ?? 3} 回までねだってくる）`, accept: `経験値を分ける。${enemy.name}は目覚めて、強い狩人になる。堕ち度が上がる`, timeout: '答えないと、分けたことになる' };
    }
    if (enemy?.adv?.lewdAlly) return this.lewdChoiceNotes?.(enemy, skillId);   // エロ味方の誘い（2026-12-10。combatLewdAlly.js）
    if (skillId === 'milkAsk') {   // ママのミルク（2026-12-08。combatMilk.js）
      const M = B.milkGift ?? {};
      const n = this.milkScent?.() ?? 0;
      return { skill: 'ママのミルク', resist: '断る（何も起こらない）', accept: `我慢が最大の ${Math.round((M.heal ?? 0.35) * 100)}% 戻る。かわりに「ママのにおい」が重なる（いま ${n}／${M.maxScent ?? 4}。満ちると、育てたぶんを収穫される）。自分から甘えた：堕ち度が上がる`, deliberate: null, timeout: '答えないと、のまされる（堕ち度は上がらない）' };
    }
    if (skillId === 'chargeAsk') {   // 必殺の溜めの最中の誘い（2026-12-08。combatHeroFinisher.js）
      const T = B.heroFinisher?.tempt ?? {};
      const n = this.imprintCount?.() ?? 0;
      return { skill: '満タンの力へのささやき', resist: `目を閉じて、力をとどめる（次の必殺の威力 +${Math.round((T.resistBonus ?? 0.25) * 100)}%。しばらく誘いに来ない。刷り込みが 1 つ薄れる）`, accept: `溜まった力が抜け、必殺ゲージが空になる。我慢 -${Math.round((T.leakMp ?? 0.08) * 100)}%。「刷り込み」が重なり（${n} → ${n + 1}）、次に満タンになると、また来る。自分から乗った：堕ち度が上がる`, deliberate: null, timeout: '答えないと、抜かれたことになる（堕ち度は上がらない）' };
    }
    if (skillId === 'keptAsk') {   // 勝っていたのに、負けにいく（2026-12-05。combatTease.js）
      return { skill: 'あと一撃で倒せる子の、引き止め', resist: 'とどめを刺しにいく（何も起こらない）', accept: `${enemy.name}は元気になり、そのまま果てさせられる。この冒険のあいだ、あの子たちに飼われる（吸われる量 ×${KEPT.keptMul}）`, timeout: '答えないと、負けにいったことになる' };
    }
    if (skillId === 'sellAsk') {   // 仲間の居場所を売る（2026-12-05。combatTease.js）
      return { skill: '話せば、イかせてもらえる', resist: `口をつぐむ：我慢が ${Math.round(SELL.resistMp * 100)}% 削れる`, accept: `ごほうびに果てさせられる。次の階では、${SELL.ambush} 人が階段で待ちかまえる（仲間がいれば、穢れも進む）`, timeout: '答えないと、話したことになる' };
    }
    if (skillId === 'pledgeAsk') {   // 二度と倒せなくなる約束（2026-12-05。combatTease.js）
      return { skill: '果てる前の、確かめ', resist: `こらえる：我慢が ${Math.round(PLEDGE.resistMp * 100)}% 削れる`, accept: `経験値をこぼし、${enemy.name}の種類への攻撃が、ずっと ×${(1 - PLEDGE.per).toFixed(2)} ずつ弱くなる`, timeout: '答えないと、受け入れたことになる' };
    }
    if (skillId === 'dealAsk') {   // 寸止め中の、無茶なおねだり（2026-12-05。combatTease.js）
      const g = this.dealPending?.gold ?? 0;
      return { skill: '寸止め中の、おねだり', resist: `断る：すねて、我慢が ${Math.round(DEAL.resistMp * 100)}% 削れる`, accept: `${g > 0 ? `${g} G` : '経験値'}を渡す。返ってくるのは、我慢が少しだけ（${enemy.name}は強くなる）`, timeout: '答えないと、渡したことになる' };
    }
    if (skillId === 'fallenRite') {   // 献上を見せつけられる（2026-12-05。combatCompanionEvents.js）
      const R = B.companions?.events?.rite ?? {};
      const name = this.fallenRitePending?.name ?? '仲間';
      return { skill: `堕ちた${name}の、献上の儀式`, resist: `止めに入る：${enemy.name}と堕ちた${name}が、ふたりがかりで捕まえに来る`, accept: `見ているあいだ（${R.watchTurns ?? 3} ターン動けない）、経験値と我慢が吸われ、そのまま献上される。ふたりとも強くなる`, deliberate: null, timeout: '答えないと、見ていたことになる' };
    }
    const def = SKILL_DEFS[skillId] ?? {};
    const n = B.skills[skillId] ?? {};
    const T = B.temptation;
    const hero = this.exp.hero;
    const dist = chebyshev(enemy.tx, enemy.ty, hero.tx, hero.ty);
    const lv = lvMul(enemy.level, B);
    const parts = [];
    if (def.category === 'bind') parts.push('抱きついて拘束してくる技');
    else parts.push(n.range > 1 ? `離れた所から届く技（射程 ${n.range}）` : 'すぐそばで使う技');
    const drains = [];
    if (n.mpRate) drains.push(`我慢約${Math.round(n.mpRate * B.battle.mpDrainBase * lv)}`);
    if (n.expRate) drains.push(`経験値 約${Math.round(n.expRate * B.battle.expDrainBase * lv * this.stackedFallMul()).toLocaleString()}`);
    if (drains.length) parts.push(`当たると ${drains.join('・')} を吸われる`);
    const cond = def.cond?.id && CONDITIONS[def.cond.id] ? CONDITIONS[def.cond.id].name : null;
    if (cond) parts.push(`「${cond}」が溜まる`);
    const resist = {
      dodge: `横へ避ける（避けられれば無傷。避けきれないと当たる）`,
      guard: '身構える（被害が減り、追加の効果を防ぐ）',
      contest: '押し返す（力比べ。負けると押し切られる）',
      interrupt: '集中して止める（うまくいけばカウントが止まる）'
    }[def.resist] ?? (def.category === 'bind' ? '横へ逃げる（逃げ場がないと捕まる）' : '抵抗する');
    const acc = [];
    if (def.category === 'bind') acc.push('そのまま抱かれて拘束される（抜け出しにくく、はじめから深く吸われる。抜けても我慢が戻らない）');
    else if (dist > 1 && !def.pull && !def.chargeBind) acc.push('敵の方へふらふらと寄っていき、そのまま抱きつかれてしまう');
    else if (def.pull || def.chargeBind) acc.push('ぐっと引き寄せられてしまう');
    acc.push(`吸われる量 ×${T.acceptDrainMul}`);
    if (cond) acc.push(`「${cond}」が ${T.acceptCondMul} 倍溜まる`);
    if (def.acceptStatus && STATUSES[def.acceptStatus.id]) acc.push(`「${STATUSES[def.acceptStatus.id].name}」${def.acceptStatus.turns}ターン`);
    const entrance = this.canDeliberate(skillId);
    return {
      skill: parts.join('・'),
      resist,
      accept: acc.join('・'),
      deliberate: null,
      timeout: entrance
        ? `答えられないと、見とれたまま その場で当たる（吸われる量 ×${T.deliberate.drainMul}・続けて使ってくる・${T.deliberate.captureAt}回続くと魅了されて動けなくなる）`
        : `答えないと、受け入れたことになる（吸われる量 ×${T.timeoutDrainMul}）`
    };
  },

  /** 体が覚える：この冒険で、その種族の誘いを受け入れた・振り払った回数（すねたかどうか） */
  temptMemory(speciesId) {
    const run = this.save.currentRun;
    run.temptMemory ??= {};
    return (run.temptMemory[speciesId] ??= { accept: 0, refuse: 0, sulk: false });
  },

  /** 誘いの技の重み（enemyActions から）：受け入れた子ほど、しつこく誘ってくる */
  /** 選択肢を出す技か（B.temptation.choiceSkills に入っている誘いだけ。ほかは、ふつうの技として当たる） */
  activeChoiceFor(speciesId, skillId) {
    if (REF_ASKS.has(skillId)) { const a = this.refAskPending; return a?.skillId === skillId ? { skillId, intro: a.intro, acceptLabel: a.acceptLabel, resistLabel: a.resistLabel, acceptLine: a.acceptLine, resistLine: a.resistLine, timeoutLine: a.timeoutLine } : null; }   // 契約・おあずけ（2026-12-12）
    if (skillId === 'releaseAsk') return releaseChoiceOf(speciesId);   // 出しきりの誘い（data/burstRelease.js）
    if (skillId === 'companionLure') return this.companionLurePending ? companionLureChoice(this.companionLurePending.name) : null;
    if (skillId === 'surrenderAsk') return this.surrenderPending ? { skillId, intro: this.surrenderPending.intro, acceptLabel: SURRENDER.acceptLabel, resistLabel: SURRENDER.resistLabel, acceptLine: SURRENDER.acceptLine, resistLine: SURRENDER.resistLine, timeoutLine: SURRENDER.timeoutLine } : null;   // 2026-12-07
    if (skillId === 'hungryAsk') return this.hungryPending ? { skillId, intro: this.hungryPending.intro, acceptLabel: HUNGRY.acceptLabel, resistLabel: HUNGRY.resistLabel, acceptLine: HUNGRY.acceptLine, resistLine: HUNGRY.resistLine, timeoutLine: HUNGRY.timeoutLine } : null;
    if (this.lewdAskPending?.skillId === skillId) return { skillId, intro: this.lewdAskPending.intro, acceptLabel: this.lewdAskPending.acceptLabel ?? (skillId === 'allyHomeAsk' ? '帰る' : 'してもらう'), resistLabel: this.lewdAskPending.resistLabel ?? (skillId === 'allyHomeAsk' ? 'まだ帰らない' : '断る'), acceptLine: this.lewdAskPending.acceptLine, resistLine: this.lewdAskPending.resistLine, timeoutLine: this.lewdAskPending.timeoutLine };   // エロ味方（2026-12-10）
    if (skillId === 'milkAsk') return this.milkPending ? { skillId, intro: this.milkPending.intro, acceptLabel: MILK.acceptLabel, resistLabel: MILK.resistLabel, acceptLine: MILK.acceptLine, resistLine: MILK.resistLine, timeoutLine: MILK.timeoutLine } : null;   // 2026-12-08
    if (skillId === 'chargeAsk') return this.chargePending ? { skillId, intro: this.chargePending.intro, acceptLabel: CHARGE.acceptLabel, resistLabel: CHARGE.resistLabel, acceptLine: CHARGE.acceptLine, resistLine: CHARGE.resistLine, timeoutLine: CHARGE.timeoutLine } : null;   // 2026-12-08
    if (skillId === 'keptAsk') return this.keptPending ? { skillId, intro: this.keptPending.intro, acceptLabel: KEPT.acceptLabel, resistLabel: KEPT.resistLabel, acceptLine: KEPT.acceptLine, resistLine: KEPT.resistLine, timeoutLine: KEPT.timeoutLine } : null;   // 2026-12-05
    if (skillId === 'sellAsk') return this.sellPending ? { skillId, intro: this.sellPending.intro, acceptLabel: SELL.acceptLabel, resistLabel: SELL.resistLabel, acceptLine: SELL.acceptLine, resistLine: SELL.resistLine, timeoutLine: SELL.timeoutLine } : null;
    if (skillId === 'pledgeAsk') return this.pledgePending ? { skillId, intro: this.pledgePending.intro, acceptLabel: PLEDGE.acceptLabel, resistLabel: PLEDGE.resistLabel, acceptLine: PLEDGE.acceptLine, resistLine: PLEDGE.resistLine, timeoutLine: PLEDGE.timeoutLine } : null;   // 2026-12-05
    if (skillId === 'dealAsk') return this.dealPending ? { skillId, intro: this.dealPending.intro, acceptLabel: DEAL.acceptLabel, resistLabel: DEAL.resistLabel, acceptLine: DEAL.acceptLine, resistLine: DEAL.resistLine, timeoutLine: DEAL.timeoutLine } : null;
    if (skillId === 'fallenRite') return this.fallenRitePending ? fallenRiteChoice(this.fallenRitePending.name) : null;   // 献上を見せつけられる（2026-12-05）   // 仲間が捕まった瞬間の誘い（2026-12-03。combatCompanion.js）
    const list = this.B.temptation.choiceSkills;
    if (list && !list.includes(skillId)) return null;
    return choiceFor(speciesId, skillId);
  },

  temptWeightMul(speciesId) {
    const M = this.B.temptation.memory;
    const mem = this.temptMemory(speciesId);
    if (mem.sulk) return 1;
    return 1 + M.weightPerAccept * Math.min(M.maxStack, mem.accept);
  },

  /**
   * 2026-12-13：選択肢を出せない場面。拘束されている・運ばれている・ひとりで果てる場面・果てる最中・負けた など
   *   （前は、運ばれている最中や拘束のあいだにも、ほかの子の誘いの選択肢が出ていた）
   */
  choiceBlocked() {
    return Boolean(this.bound || this.solo || this.defeated || this.encore || this.heroCarried() || this.rangedPull || this.temptCapturePending
      || this.yielding || this.exp?.defeatSeq || this.climax?.isClimax?.());
  },

  /** 主人公が抱えられて運ばれている（着いた先の場面の台詞まで）。sec 秒のあいだ */
  heroCarry(sec) {
    this.carryUntil = Math.max(this.carryUntil ?? 0, nowSec() + Math.max(0, sec));
  },
  heroCarried() {
    return (this.carryUntil ?? 0) > nowSec();
  },

  offerChoice(enemy, skillId, continueSkill) {
    let choice = this.activeChoiceFor(enemy.speciesId, skillId);
    if (!choice || this.choice || this.encore || this.inviteSequence || this.choiceBlocked() || !this.stage.canStart('choice')) return false;
    const M = this.B.temptation.memory;
    const mem = this.temptMemory(enemy.speciesId);
    if (mem.sulk) return false;   // すねている：もう誘ってこない
    // 同じ敵の選択肢は、数ターン空ける（v6 ルール9）。受け入れた子ほど、早く次を誘ってくる
    if ((enemy.choiceCooldown ?? 0) > 0) return false;
    enemy.choiceCooldown = Math.max(1, Math.round(this.B.temptation.cooldownTurns * (mem.accept > 0 ? M.acceptCooldownMul : 1)));
    // 受け入れたことのある子は、勇者の迷いを見透かして迫ってくる（心情代弁）
    //   その子の、いつもの誘いだけ。降参のふり・取り引きなど、場面のある誘いは、その場面の言い出しのまま（2026-12-28：前は、これも入れ替わっていた）
    const own = choice === choiceFor(enemy.speciesId, skillId);
    if (own && mem.accept > 0) {
      const line = sceneLineFor(enemy.speciesId, 'request');
      if (line) choice = { ...choice, intro: line };
    } else if (own && choice.intros) choice = { ...choice, intro: pickOf([choice.intro, ...choice.intros]) };   // 誘いの言い出しも、毎回同じにしない（2026-12-28）
    // 技名 → 敵の誘惑 → 選択肢の画面、の順に見せる。前置きの間も this.choice があるので、他の敵は待つ
    const active = {
      enemy, skillId, continueSkill, prelude: true,
      info: {
        enemyId: enemy.speciesId,
        name: enemy.name,
        skillName: this.skillLabel(skillId, enemy),
        choice,
        notes: this.choiceNotes(enemy, skillId),
        theme: this.theme(enemy),
        tempt: this.choiceTempt(enemy, skillId, choice)
      }
    };
    this.lewdChoiceOffered?.(enemy, active.info);   // エロ味方：ギャルの「受けちゃえ♡」（2026-12-11）
    this.choice = active;
    this.stage.begin('choice', { hold: true });
    this.actedThisTurn = true;
    const sec = this.B.temptation.preludeSec;
    this.director.start({
      stage: normalizeStage({ flashSec: 0, durationSec: sec, hits: { count: 1, startSec: sec - 0.05 }, fx: [], se: [] }, 'special', this.B.stage),
      payload: { prelude: true, e: enemy, skillId, active }
    });
    return true;
  },

  /** 選択肢の画面で、迷っているあいだに深まっていく誘い（2026-12-11）
   *  pushes：時間とともに出す台詞（その子の技の台詞 → 気持ちの代弁 → とどめ）
   *  holdSec：振り払うのに、ボタン（1）を押し続ける長さ。受け入れたことがある子・負け癖のある子ほど長い */
  choiceTempt(enemy, skillId, choice) {
    const H = this.B.temptation.resistHold ?? {};
    const mem = this.temptMemory(enemy.speciesId);
    const weak = enemy.adv?.lewdAlly ? 0 : weakStageTo(this.p, enemy.speciesId, this.B);
    const mid = enemy.adv?.lewdAlly ? null : midLineFor(enemy.speciesId, skillId, choice.intro);
    const hits = enemy.deliberateHits ?? 0;
    return {
      pushes: [mid ?? pickOf(CHOICE_PUSH), pickOf(CHOICE_PUSH.filter((l) => l !== mid)), pickOf(CHOICE_LAST)],
      hover: CHOICE_HOVER, plea: CHOICE_PLEA, slip: CHOICE_SLIP,
      inner: CHOICE_INNER.map((l) => pickOf(l)),
      holdSec: Math.min(H.maxSec ?? 1.3, (H.baseSec ?? 0.45) + (H.perAccept ?? 0.12) * Math.min(4, mem.accept) + (H.perWeak ?? 0.08) * weak),
      warnHoldMul: H.warnMul ?? 1.35,
      entrance: this.canDeliberate(skillId),
      entranceNote: hits ? `見とれて当たったのは、これで ${hits} 回……` : null
    };
  },

  // 選択肢の前置き：技名を出し、敵が誘惑してくる
  startChoicePrelude({ e, skillId, active }) {
    const def = SKILL_DEFS[skillId];
    const hero = this.exp.hero;
    const theme = this.theme(e);
    const sec = this.B.temptation.preludeSec;
    const eb = this.body(e);
    const hb = this.body(hero);
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_sexyPose', alt: def.motionAlt });
    this.emit('skillName', { key: skillId, title: active.info.skillName, sub: e.name, attr: def.attr ?? this.attrOf(e.speciesId), color: theme.main, holdSec: sec + 0.3 });
    this.emit('skillFlash', { x: eb.x, y: eb.y, attr: def.attr, color: theme.main, sec: 0.35 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
    this.emit('se', { id: 'temptPrelude', tx: e.tx, ty: e.ty, delay: 0.45 });
    this.voiceTell?.(e, skillId, { delay: 0.5, gain: 1.1 });   // 誘いの問いかけ：息を吸ったまま、答えを待つ
    this.fx({ type: 'glyph', x: eb.x, y: eb.y + 42, style: 'heart', color: theme.main, sub: theme.glow, r: 50, life: sec + 0.2 });
    this.fx({ type: 'swirl', x: eb.x, y: eb.y - 10, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow], count: 12,
      r0: 20, r1: 70, turns: 0.8, rise: 20, life: 0.9, size: [5, 8] });
    this.fx({ type: 'flow', delay: 0.5, from: this.head(e), to: { x: hb.x, y: hb.y - 20 }, shapes: ['heart', 'heart', 'heartLine'],
      colors: [theme.main, theme.glow], count: 12, life: 0.7, spanSec: 0.6, arc: 40, wobble: 14, size: [5, 9], glow: true });
    this.fx({ type: 'swirl', delay: 0.9, x: hb.x, y: hb.y - 10, shape: 'heart', colors: [theme.main, theme.glow], count: 14,
      r0: 100, r1: 24, turns: 1.2, life: sec - 0.8, size: [5, 9] });
    this.fx({ type: 'wash', delay: 0.4, color: theme.main, alpha: 0.24, life: sec, inSec: 0.6 });
    const head = this.head(e);
    this.fx({ type: 'bubble', delay: 0.3, x: head.x, y: head.y - 30, text: active.info.choice.intro, color: theme.main, life: sec });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hb.y + 64, text: '攻撃・移動で 振り払う', color: '#d9c8e0', size: 16, life: sec - 0.2, rise: 0 });
    this.emit('log', 'enemySpeak', { name: e.name, line: active.info.choice.intro });
  },

  /** 迷ったら負け：前置きの間に動いた。その場で振り払う（選択肢の画面は出さない） */
  //   技は撃たれずに終わる。移動の入力なら、その方向へ 1 歩離れる（動けなければ、その場で振り払う）
  quickResist(action = null) {
    const active = this.choice;
    if (!active || !active.prelude) return false;
    active.prelude = false;
    const e = active.enemy;
    const { skillId } = active;
    const def = SKILL_DEFS[skillId];
    // 選択肢を閉じる（技の続き continueSkill は呼ばない：撃たせない）
    this.choice = null;
    this.stage.end('choice');
    this.emit('enemyChoiceEnd');
    if (e?.adv?.lewdAlly || REF_ASKS.has(skillId)) {   // エロ味方の誘い・契約とおあずけ：振り払った＝断った（2026-12-10・12）
      const cur = this.director.current;
      if (cur?.payload?.prelude && cur.payload.active === active) this.director.finish(cur, true);
      active.continueSkill({ answer: 'resist' });
      return true;
    }
    this.handleEvents(recordChoice(this.p, e.speciesId, skillId, 'resist', this.B), e, skillId);
    this.temptStreak = null;
    if (def?.cond) this.handleEvents(this.conditions.recordResist(def.cond.id), e, skillId);
    this.rememberTempt(e, 'resist');
    // 前置きを打ち切る
    const cur = this.director.current;
    if (cur?.payload?.prelude && cur.payload.active === active) this.director.finish(cur, true);
    // 移動の入力：その方向へ 1 歩
    const dir = ACTION_DIRS[action];
    const hero = this.exp.hero;
    let moved = false;
    if (dir) {
      const [dx, dy] = dir;
      const nx = hero.tx + dx;
      const ny = hero.ty + dy;
      if (canStep(this.exp.walk, hero.tx, hero.ty, dx, dy) && !this.exp.unitAt(nx, ny) && climbOk(this.exp.map, hero.tx, hero.ty, nx, ny)) {   // 2026-12-12：段差は、段・梯子から
        hero.moveTo(nx, ny);
        hero.setDir(dx, dy);
        this.exp.refresh();
        this.emit('anim', { unit: hero, tag: 'flee' });
        moved = true;
      }
    }
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: moved ? '振り払って、離れた' : '振り払った', color: '#d9c8e0', size: 20, life: 1.2, rise: 12 });
    this.emit('se', { id: 'missWhoosh', tx: e.tx, ty: e.ty });
    this.emit('log', 'choiceShrugged', { name: e.name });
    return true;
  },

  // 前置きが終わったら、選択肢の画面を出す（その間に決着していなければ）
  endChoicePrelude({ active }) {
    if (this.choice !== active || !active.prelude) return;
    active.prelude = false;
    // 2026-12-13：前置きのあいだに、捕まった・運ばれはじめた など：選択肢の画面は出さずに、誘いを取りやめる
    if (this.choiceBlocked()) { this.cancelChoice(active); return; }
    this.emit('enemyChoiceStart', active.info);
  },

  /** 誘いを取りやめる（答えは数えない。誘いを出さなかったのと同じ） */
  cancelChoice(active = this.choice) {
    if (!active || this.choice !== active) return;
    this.choice = null;
    this.stage.end('choice');
    this.emit('enemyChoiceEnd');
    const cur = this.director.current;
    if (cur?.payload?.prelude && cur.payload.active === active) this.director.finish(cur, true);
    for (const k of PENDING_KEYS) if (this[k]) this[k] = null;
    if (active.enemy) active.enemy.choiceCooldown = 0;   // 次の機会には、また誘える
  },

  dodgeChoice(enemy) {
    const hero = this.exp.hero;
    const options = [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }]
      .filter(({ dx, dy }) => canStep(this.exp.walk, hero.tx, hero.ty, dx, dy)
        && !this.exp.unitAt(hero.tx + dx, hero.ty + dy) && climbOk(this.exp.map, hero.tx, hero.ty, hero.tx + dx, hero.ty + dy));   // 2026-12-12：段差の上へは、よけられない
    if (options.length === 0) return false;
    options.sort((a, b) => chebyshev(hero.tx + b.dx, hero.ty + b.dy, enemy.tx, enemy.ty)
      - chebyshev(hero.tx + a.dx, hero.ty + a.dy, enemy.tx, enemy.ty));
    hero.moveTo(hero.tx + options[0].dx, hero.ty + options[0].dy);
    hero.fromX = hero.tx;
    hero.fromY = hero.ty;
    this.exp.refresh();
    this.emit('anim', { unit: hero, tag: 'flee' });
    this.emit('log', 'choiceAvoided', { name: enemy.name });
    return true;
  },

  // 選択肢の結果。自発的受容と時間切れは別々に数える（v6 ルール6・8）
  resolveChoice(answer) {
    const active = this.choice;
    if (!active) return false;
    this.choice = null;
    this.stage.end('choice');
    this.emit('enemyChoiceEnd');
    const { enemy, skillId } = active;
    const def = SKILL_DEFS[skillId];
    // エロ味方の誘い（2026-12-10。combatLewdAlly.js）：女の子の記録には入れない
    if (enemy?.adv?.lewdAlly) {
      if (answer === 'deliberate') answer = 'accept';
      if (answer === 'accept') this.p.stats.acceptCount = (this.p.stats.acceptCount ?? 0) + 1;
      if (answer !== 'resist') this.emit('se', { id: 'temptAccept', tx: enemy.tx, ty: enemy.ty, gain: 0.7 });
      active.continueSkill({ answer });
      return true;
    }
    // 見とれて、その場で当たる：見とれる技で答えられないまま時間が切れた（2026-12-11。前の「わざと当たる」ボタンの代わり）
    const deliberate = answer === 'deliberate' || (answer === 'timeout' && this.canDeliberate(skillId));
    if (deliberate) {
      if (answer === 'deliberate') answer = 'accept';
      enemy.deliberateHits = (enemy.deliberateHits ?? 0) + 1;
    } else {
      enemy.deliberateHits = 0;
    }
    this.handleEvents(recordChoice(this.p, enemy.speciesId, skillId, answer, this.B), enemy, skillId);
    if (answer === 'accept') this.p.stats.acceptCount = (this.p.stats.acceptCount ?? 0) + 1;
    if (answer === 'resist') this.temptStreak = null;
    else if (answer === 'timeout') this.p.stats.timeoutCount = (this.p.stats.timeoutCount ?? 0) + 1;
    this.rememberTempt(enemy, answer);
    this.promiseOnChoice?.(enemy, answer);   // 約束のお守り（2026-12-07。combatHunt.js）：断れば支え、乗れば砕ける
    this.girlHook('choice', enemy, skillId, answer);   // 女の子ごとのしくみ
    this.lewdOnEnemyChoice?.(enemy, answer);
    this.refOnChoice?.(enemy, answer, skillId);   // 慣れきった子のあしらい（2026-12-12）   // エロ味方：ギャルの「受けちゃえ」・チャイナのからかい（2026-12-10）
    if (answer === 'resist' && def?.cond) {
      this.handleEvents(this.conditions.recordResist(def.cond.id), enemy, skillId);
    }
    // 固有の断り方を持たない技（拘束など）は、従来どおり横へ避ける
    if (answer === 'resist' && !def?.resist && !REF_ASKS.has(skillId)) {   // 契約・おあずけは、断った答えを返す
      if (this.dodgeChoice(enemy)) return true;
      this.emit('log', 'choiceBlocked', { name: enemy.name });
    }
    const drainMul = deliberate ? Math.max(this.B.temptation.deliberate.drainMul, answer === 'timeout' ? this.B.temptation.timeoutDrainMul : 0)
      : answer === 'timeout' ? this.B.temptation.timeoutDrainMul
        : answer === 'accept' ? this.B.temptation.acceptDrainMul : 1;
    if (answer === 'timeout') this.emit('log', 'choiceTimeout', { name: enemy.name });
    else if (answer === 'accept') this.emit('log', 'choiceAccepted', { name: enemy.name });
    if (answer !== 'resist') this.emit('se', { id: 'temptAccept', tx: enemy.tx, ty: enemy.ty, gain: 0.7 });
    if (answer === 'accept') this.fallSting(0.6);   // 自分から受け入れた：堕ちていく音
    if (answer === 'accept') this.sweetBreath();
    if (answer === 'accept') { const hb = this.body(this.exp.hero); this.fx({ type: 'heartBurst', x: hb.x, y: hb.y - 50, size: 200, life: 0.9 }); }   // 自分から受け入れた：弾けるハート（2026-12-12）
    active.continueSkill({ answer, drainMul, deliberate });
    // 自分から誘惑に乗った：その子のウェブが進む（黙っていたのも、断らなかったのと同じ）
    if (answer !== 'resist') this.webDeed?.(enemy, deliberate ? 'deliberate' : answer === 'timeout' ? 'timeout' : 'accept');
    if (answer !== 'resist') this.companionSawTempt?.(enemy, answer);   // 仲間の目の前で、誘いに乗った（2026-12-03）
    if (deliberate) this.afterDeliberate(enemy, skillId);
    else if (answer === 'accept') this.noteTempted(enemy);
    return true;
  },

  /** 体が覚える：受け入れたか、振り払ったか。一度も受け入れずに何度も振り払われた子は、すねる */
  rememberTempt(enemy, answer) {
    const M = this.B.temptation.memory;
    const mem = this.temptMemory(enemy.speciesId);
    if (answer === 'resist') mem.refuse += 1;
    else mem.accept += 1;
    if (answer === 'resist' && mem.accept === 0 && mem.refuse >= M.sulkAfter && !mem.sulk) {
      mem.sulk = true;
      this.later(0.9, () => {
        if (!this.exp.units.includes(enemy)) return;
        this.speak(enemy, sceneLineFor(enemy.speciesId, 'requestRefuse') ?? 'つれないのね……もう、いいわ');
        this.emit('log', 'temptSulk', { name: enemy.name });
      });
    }
  },

  clearChoice() {
    if (!this.choice) return;
    this.choice = null;
    this.stage.end('choice');
    this.emit('enemyChoiceEnd');
  },

  // ---- 離れた所からの誘惑を受け入れた ----
  // 技の始まり：ハートの光がまっすぐ届き、目がハートになる
  rangedAcceptIntro(e, timeout) {
    this.stage.begin('tempt', { sec: this.B.showStage.temptSec });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    const eh = this.head(e);
    this.fx({ type: 'wash', color: th.main, alpha: 0.38, mode: 'full', life: 1.8, inSec: 0.2 });
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.3, mode: 'edge', life: 2.6, inSec: 0.3 });
    this.fx({ type: 'flow', from: { x: eh.x, y: eh.y + 24 }, to: { x: hb.x, y: hy + 6 }, shapes: ['heart', 'heart', 'heartLine'],
      colors: [th.main, th.glow, '#ffd6ec'], count: 40, life: 0.7, spanSec: 1.2, arc: 20, size: [6, 12], glow: true });
    this.fx({ type: 'speedLines', delay: 0.2, x: hb.x, y: hb.y, color: th.main, count: 60, alpha: 0.5 });
    this.fx({ type: 'swirl', delay: 0.5, x: hb.x, y: hy + 4, shapes: ['heart'], colors: [th.main, '#ff2d86'], count: 12, r0: 50, r1: 10, turns: 2, life: 1.2, size: [5, 9], glow: true });
    this.fx({ type: 'glyph', delay: 0.3, x: hb.x, y: hb.y + 42, style: 'heart', color: th.main, sub: th.glow, r: 70, life: 2.2, spin: 1.5 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 80, text: timeout ? '（目が……離せない……♡）' : '（あの子のところへ……行かなきゃ♡）', color: th.main, size: 26, life: 2.2, rise: 10 });
    this.fx({ type: 'callout', delay: 0.9, x: eh.x, y: eh.y - 40, text: 'おいで……♡', color: th.glow, size: 30, wobble: 0.1, life: 1.8 });
    this.emit('se', { id: 'temptAccept', tx: e.tx, ty: e.ty, gain: 1.2 });
    this.emit('se', { id: 'lowMpHeartbeat', delay: 0.3, gain: 1.0 });
    this.emit('se', { id: 'lowMpHeartbeat', delay: 0.9, gain: 1.1 });
    this.emit('drainPulse', { strength: 1, delay: 0.4 });
    this.emit('log', 'rangedAccept', { name: e.name });
  },

  // 技のあと：一歩ずつ、あの子の胸の中へ歩いていき、そのまま抱きとめられて拘束される
  rangedAcceptFollow(e, timeout) {
    const RA = this.B.temptation.rangedAccept;
    const hero = this.exp.hero;
    if (this.bound || !this.exp.units.includes(e)) return;
    const path = this.pathToNeighbor(hero, e);
    this.rangedPull = true;
    const th = this.theme(e);
    let stopped = false;
    path.forEach((cell, i) => {
      this.later(RA.stepSec * (i + 1), () => {
        if (this.bound || this.defeated || stopped) return;
        // 歩いているあいだに、ほかの子がそのマスへ入ってきた（または道が途切れた）：そこで止まる（同じマスに重ならない）
        const other = this.exp.unitAt(cell.x, cell.y);
        if ((other && other !== hero) || chebyshev(cell.x, cell.y, hero.tx, hero.ty) !== 1 || !this.exp.walk(cell.x, cell.y)) { stopped = true; return; }
        hero.moveTo(cell.x, cell.y);
        hero.setDir(e.tx - hero.tx, e.ty - hero.ty);
        this.exp.refresh?.();
        this.emit('heroPulled', { unit: hero });
        const hb = this.body(hero);
        this.fx({ type: 'burst', x: hb.x, y: hb.y + 30, shapes: ['heart'], colors: [th.main, '#ffd6ec'], count: 5, speed: [20, 60], size: [4, 7], life: 0.8, gravity: -50 });
      });
    });
    this.later(RA.stepSec * (path.length + 1) + 0.15, () => {
      this.rangedPull = false;
      if (this.bound || this.defeated || !this.exp.units.includes(e)) return;
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return;
      const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills.find((id) => SKILL_DEFS[id]);
      if (!bindId) return;
      const hb = this.body(hero);
      this.speak(e, pickOf(timeout ? LURED_TIMEOUT_LINES : LURED_ACCEPT_LINES));
      this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '自分から、飛び込んだ……♡', color: th.main, size: 30, wobble: 0.08, life: 1.8 });
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, th.glow, '#ff2d86'], count: 30, speed: [120, 300], size: [7, 13], life: 1.0, glow: true });
      this.fx({ type: 'flash', color: th.main, alpha: 0.35 });
      this.startBound(e, bindId, true, { answer: 'accept', drainMul: RA.bindDrainMul });
      if (this.bound) {
        // 自分から身を任せたので、最初から抜け出しにくい
        this.bound.surrenderRate = Math.min(1, this.bound.surrenderRate + RA.surrender);
        this.refreshBoundRequirement();
      }
    });
  },

  // 主人公から、敵の隣の空いたマスまでの道（歩く順）。見つからなければ空
  pathToNeighbor(hero, e) {
    const walk = (x, y) => this.exp.walk(x, y) && (!this.exp.unitAt(x, y) || this.exp.unitAt(x, y) === hero);
    const key = (x, y) => `${x},${y}`;
    const start = key(hero.tx, hero.ty);
    const prev = new Map([[start, null]]);
    const queue = [{ x: hero.tx, y: hero.ty }];
    while (queue.length && prev.size < 4000) {
      const cur = queue.shift();
      if (chebyshev(cur.x, cur.y, e.tx, e.ty) === 1 && key(cur.x, cur.y) !== start && reachOk(this.exp.map, cur.x, cur.y, e.tx, e.ty)) {   // 2026-12-12：着く所は、その子と高さの上で触れ合えるマス
        const path = [];
        for (let c = cur; c && key(c.x, c.y) !== start; c = prev.get(key(c.x, c.y))) path.unshift(c);
        return path.slice(0, this.B.temptation.rangedAccept.maxSteps);
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (prev.has(key(nx, ny)) || !walk(nx, ny) || !canStep(walk, cur.x, cur.y, dx, dy) || !climbOk(this.exp.map, cur.x, cur.y, nx, ny)) continue;   // 2026-12-12：段差は、段・梯子から
        prev.set(key(nx, ny), cur);
        queue.push({ x: nx, y: ny });
      }
    }
    return [];
  },

  // ---- 追加18体の専用の仕組み ----
  // 選択肢付き技を受け入れた（applySkillEffects から）
  onTemptAccepted(e, def, flags) {
    this.drainSlimeFeed?.('accept');   // 誘いに乗った：ドレインスライムが育つ（2026-12-01）
    // 自分から受け入れると、その子が成長する（ご褒美の罠・過保護の罠・甘えのおねだり）
    if (def.acceptGrow && !flags.timeout) {
      this.gainDrainExperience(e, this.B.memory.acceptGrowExp, { fromHero: false });
      this.celebrateEnemy(e, '甘えてくれた♡ 成長');
      this.emit('se', { id: 'enemyGrow', tx: e.tx, ty: e.ty, gain: 0.8 });   // 2026-12-11：SE（前は無音）
      this.emit('log', 'acceptGrow', { name: e.name });
    }
  },

  // 誘惑に乗った回数（続けて）。count 回で、その子に即座に拘束されて吸われる
  noteTempted(e) {
    const TS = this.B.temptStreak;
    const n = (this.temptStreak?.n ?? 0) + 1;
    this.temptStreak = { n, unit: e };
    const hero = this.exp.hero;
    if (n < TS.count) {
      this.fx({ type: 'callout', delay: 0.5, x: this.body(hero).x, y: this.head(hero).y - 175, text: `（誘惑に、${n}回続けて乗ってしまった……）`, color: '#ff9fd0', size: 16, life: 1.6 });
      return false;
    }
    this.temptStreak = null;
    this.inviteSequence = null;   // 次の見せつけは来ない：そのまま捕まる
    this.emit('log', 'temptStreakCaptured', { name: e.name, n });
    this.temptCapturePending = true;
    this.later(TS.captureDelaySec, () => { this.temptCapturePending = false; this.temptCapture(e); });
    return true;
  },

  // 見とれて、その場で当たった：その子は続けて同じ技を使ってくる。captureAt 回続けると、魅了されて動けないまま拘束される
  afterDeliberate(e, skillId) {
    this.stage.begin('tempt', { sec: this.B.showStage.temptSec });
    const D = this.B.temptation.deliberate;
    const n = e.deliberateHits ?? 0;
    const hero = this.exp.hero;
    this.temptStreak = null;   // 続けて乗った回数は、こちらで数える
    if (n >= D.captureAt) {
      e.deliberateHits = 0;
      this.later(D.chainSec, () => {
        if (this.defeated || this.bound || this.solo || !this.exp.units.includes(e)) return;
        // C：見とれて受け続けて、魅了されたまま果てる（触れられてもいないのに）
        if (this.startSoloScene([e], { skillId, kind: 'gaze' })) return;
        const hb = this.body(hero);
        this.fx({ type: 'callout', se: 'faintNo', x: hb.x, y: this.head(hero).y - 110, text: '魅了されて、動けない……', color: '#ff2d86', size: 30, life: 2.0, wobble: 0.1 });
        this.emit('log', 'deliberateCharmed', { name: e.name, n });
        this.speak(e, `ふふ……${n}回も、見とれて棒立ちだったね♡ じゃあ、もっと近くで撃ってあげる`);
        e.pendingSkill = null;
        this.deliberateApproach(e, skillId, 0);
      });
      return;
    }
    this.fx({ type: 'callout', delay: 0.6, x: this.body(hero).x, y: this.head(hero).y - 175, text: `（見とれて、動けなかった……${n}回目）`, color: '#ff9fd0', size: 16, life: 1.6 });
    // 続けて使ってくる（技の演出が終わってから）
    const again = (tries = 0) => {
      if (this.defeated || this.bound || this.encore || this.solo || !this.exp.units.includes(e) || e.hp <= 0) return;
      if (this.director.busy() || this.choice) {
        if (tries < 20) this.later(0.4, () => again(tries + 1));
        return;
      }
      e.choiceCooldown = 0;
      this.speak(e, pickOf(AGAIN_LINES));
      this.useSkill(e, skillId, {});
    };
    this.later(D.chainSec, () => again());
  },

  // 魅了されて動けないところへ、一歩ずつ近づいてくる → ゼロ距離で撃つ → 拘束
  deliberateApproach(e, skillId, steps) {
    if (this.defeated || this.bound || this.solo || !this.exp.units.includes(e)) return;
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1 && steps < 12) {
      const moved = this.exp.stepToward?.(e);
      if (moved) {
        this.exp.refresh();
        e.setDir(hero.tx - e.tx, hero.ty - e.ty);
        this.emit('unitStep', e);
        this.later(0.32, () => this.deliberateApproach(e, skillId, steps + 1));
        return;
      }
      this.pullToward(e, false);
    }
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.later(0.45, () => this.deliberateZeroShot(e, skillId));
  },

  deliberateZeroShot(e, skillId) {
    if (this.defeated || this.bound || !this.exp.units.includes(e)) return;
    const { B, hs, p } = this;
    const D = B.temptation.deliberate;
    const n = B.skills[skillId] ?? {};
    const def = SKILL_DEFS[skillId] ?? {};
    const th = this.theme(e);
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_blowKiss', alt: def.motionAlt });
    this.emit('skillName', { key: `zero:${skillId}`, title: `ゼロ距離${this.skillLabel(skillId, e)}`, sub: e.name, attr: def.attr ?? this.attrOf(e.speciesId), color: th.main, holdSec: 1.6 });
    this.emit('se', { id: def.se ?? 'temptPrelude', tx: e.tx, ty: e.ty, params: { variant: `${e.speciesId}:${skillId}` } });
    this.voiceCast?.(e, skillId, { at: 0.5, k: 1 });   // 技に重ねる音
    this.zeroRangeFx(e, skillId);
    const k = B.boundSpecial.zeroRangeMul * D.drainMul * lvMul(e.level, B);
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(B.battle.mpDrainBase * (n.mpRate ?? 0.05) * 2 * k * this.defMul({ e, skillId }))));
    hs.mp -= mp;
    const res = this.drainHeroExp((n.expRate || (n.mpRate ?? 0.05) * 0.5) * 2 * k);
    this.gainDrainExperience(e, res.units);
    const hb = this.body(this.exp.hero);
    if (mp > 0) this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 30, text: `我慢 -${mp}`, style: 'mp', big: true });
    if (res.lost > 0) this.fx({ type: 'damage', delay: 0.45, x: hb.x, y: this.head(this.exp.hero).y - 60, text: `EXP -${res.lost}`, style: 'exp', big: false });
    if (def.cond?.id && CONDITIONS[def.cond.id]) this.handleEvents(this.conditions.gain(def.cond.id, (def.cond.gain ?? 1) * D.condMul, { floorKey: this.floorKey() }), e, skillId);
    this.later(1.3, () => this.temptCapture(e, { line: pickOf(CHARM_CAPTURE_LINES), text: '魅了されて動けないまま、抱きすくめられた……' }));
  },

  // 誘惑に乗り続けた：その子に抱きすくめられて、そのまま吸われる
  temptCapture(e, opts = {}) {
    if (this.defeated || this.encore || !this.exp.units.includes(e) || e.hp <= 0) return false;
    const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
    if (!bindId) return false;
    if (this.bound) {
      if (this.bound.binders.some((b) => b.unit === e)) {
        this.applyTemptBind(this.bound, e, true);
        return true;
      }
      return this.addBoundBinder(e, bindId);
    }
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(e) === false) this.pullToward(e, true);   // 2026-12-12：隣でも、高台の上と下なら詰め直す
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    if (this.climax.blocksBinding()) this.climax.afterglowLeft = 0;   // 余韻の守りも、誘惑に溶かされる
    const th = this.theme(e);
    const hb = this.body(hero);
    this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.1, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: opts.text ?? '誘惑に乗り続けて……そのまま、抱かれてしまった♡', color: th.main, size: 24, life: 1.8, rise: 12 });
    this.speak(e, opts.line ?? pickOf(streakLines(this.B.temptStreak?.count ?? 3)));
    this.fallSting(1);
    e.pendingSkill = null;
    this.startBound(e, bindId, true, { answer: 'accept', drainMul: this.B.temptStreak.drainMul, streak: true });
    return true;
  },

  // 誘惑に乗って拘束に入った代償：脱出しにくく、はじめから身を任せていて、深く吸われ始める。抜け出しても MP は戻らない
  applyTemptBind(bound, e, streak = false) {
    const T = this.B.temptBind;
    const k = streak ? T.streakMul : 1;
    bound.tempted = true;
    bound.temptEscapeMul = Math.max(bound.temptEscapeMul ?? 1, 1 + (T.escapeMul - 1) * k);
    bound.surrenderRate = Math.min(1, bound.surrenderRate + T.surrender * k);
    bound.elapsed = Math.max(bound.elapsed ?? 0, T.escalateStartSec * k);
    if (T.noEscapeMp) bound.noEscapeMp = true;
    this.refreshBoundRequirement();
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', se: ['chainTug', 0.7], delay: 0.9, x: hb.x, y: this.head(this.exp.hero).y - 140, text: '（誘惑に乗った代償：抜け出しにくく、深く吸われていく）', color: '#ff9fd0', size: 15, life: 2.2 });
    this.emit('log', 'temptBind', { name: e.name });
  },
};
