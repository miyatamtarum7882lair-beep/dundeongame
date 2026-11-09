// File: src/battle/combat.js
// 戦闘の進行（TURN モード）。主人公の攻撃・防御、敵の行動の抽選、仲間の回復、敗北の記録を受け持つ。
// 画面には依存しない。演出は 'fx' / 'anim' / 'se' / 'log' / 'learning' / 'persist' のイベントで外へ渡す。
import { Emitter, clamp } from '../core/util.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { joinEffectFor } from '../data/flashbackData.js';
import { RACE_ABILITIES_BY_ID, drainAbilityId } from '../data/raceAbilities.js';
import { canStep, chebyshev } from '../dungeon/gridMath.js';
import {
  applyLearning, pickWeighted, getMarkScore, markTier, getRememberedSkill, recordDefeat, recordMarkEvent, recordSkillSeen
} from './learning.js';
import { addAbilityProgress, getAbilityLevel } from './raceGrowth.js';
import { getSoftness, softnessEffects, touchChanceAddFor, bindersSoftness, softRhythm } from './softness.js';
import { rollRate, calcDamage, expNeeded, expReward } from './damage.js';
import { calcRequiredClicks } from './escape.js';
import { ClimaxController, climaxDurationSec } from './climaxController.js';
import { BuffManager, BUFFS, BUFF_IDS } from './buffs.js';
import { loseHeroExp } from './expDrain.js';
import { enemyExpNeeded } from './enemyStats.js';
import { SkillDirector, normalizeStage, cuesFor } from './skillStage.js';
import { STAGE_FX } from './stageFx.js';
import { SKILL_STAGES } from '../data/skillStages.js';
import { choiceFor, speechFor, windupLineFor, sceneLineFor, familiarLineFor, climaxVoiceFor } from '../data/enemyDialogue.js';
import { ENEMY_HINTS, GENERAL_HINTS } from '../data/enemyHints.js';
import { FlashbackController } from './flashback.js';
import { FLASHBACK_STRONG } from '../data/flashbackRules.js';
import { HeroConditions } from './conditioning.js';
import { CONDITIONS, STATUSES, PERMANENT_STAGE_NAMES, STAGE5_NAMES, condStageLabel } from '../data/conditioning.js';
import { isEvolved, recordChoice, recordEvoProgress, learnAdvanced } from './skillEvolution.js';
import { themeOf, RESIST_COLORS } from '../data/enemyThemes.js';
import { formationFor } from '../data/bindFormations.js';
import { bindSideOf } from '../ui/boundCharmMath.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { PairBonds, uniteNameOf, rubAttrsOf, partnerReady, uniteTypeFor } from './pairBond.js';
import { ENEMY_GROUPS, sharedGroup } from '../data/enemyGroups.js';
import { Economy, conditionOfRace } from './economy.js';
import { Gaze } from './gaze.js';
import { enemyLevelDrainMul as lvMul, unitsLevelDrainMul } from './drainLevel.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';
import { perkMul, perkAdd, perkLevel, addLifetimeLevels, perkStep, perkMulMax, growPerk, PERKS } from './enemyPerks.js';
import { softCrit } from './softness.js';
import { corruptionState } from '../data/corruption.js';
import { SelfPress } from './selfPress.js';
import { kissKindOf } from '../data/kissSounds.js';
import { bindPatternFor, BIND_PATTERNS } from '../data/bindPatterns.js';
import { SAME_ATTR_TIERS, sameAttrTierName } from '../data/charmTiers.js';
import { remember, escapeMulFor, drainMulFor, startSurrenderFor, weakShareMulFor } from './enemyMemory.js';
import { powerMulFor, resistBonusMulFor, onResist, onLand, bindDrainMulFor, bindExpMulFor, tickPressure, escapeMulForBound } from './enemyTraits.js';

const WEAPON_NAMES = { sword: '剣', fist: '拳' };
const SO_CRIT = (B) => B.critical.showOffMul;

// 絶頂のあと、余韻の中で
const ENCORE_AFTER = [
  'はぁ……♡ いっぱい出たね。……でも、まだ欲しそうな顔してる',
  'ふふ、ぴくぴくしてる……かわいい♡',
  'ねえ、こっち見て？ ……まだ、終わりたくないでしょ'
];
// おかわりの誘い
const ENCORE_INVITE = [
  'ねえ……もう一回、しよ？♡ 今度は、もっとゆっくり吸ってあげる',
  'まだ残ってるでしょ？ ぜんぶ、ちょうだい……♡',
  'ほら、おいで？ ……自分から来てくれたら、もっと気持ちよくしてあげる',
  '余韻が消える前に、もう一回……ね？♡'
];

// チャームポイントを見せつけてくる声（部位ごと）
const SHOW_OFF_LINES = {
  mouth: ['ほら、唇……見て？ ちゅってしたら、どうなっちゃうかな♡', 'ん～っ♡ ……今、キスされるとこ想像したでしょ', 'この唇で、ぜんぶ吸ってあげるのに♡'],
  bust: ['ほら、見て♡ ……ここ、好きでしょ？', 'むにゅって、してみたい？ ふふ、だーめ♡', '谷間、見すぎ♡ 顔、真っ赤だよ？'],
  hand: ['この指、見て……♡ からめたら、もう離せないよ？', 'ほら、おいで？ 手、つないであげる♡', 'ゆびさき、なぞってほしい？'],
  hip: ['ほら……お尻、見て？ ふりふり♡', '後ろ姿、ずっと見てたでしょ♡', 'ここに座られたら、もう動けないね？'],
  foot: ['太もも、見て……♡ 挟まれたい？', 'ほら、脚……すべすべでしょ？', '踏んでほしいって顔、してる♡'],
  all: ['ほら、見て♡', 'ねえ、どこ見てるの？ ……ふふ']
};

// HP が 0 になったあと、吸い尽くされるあいだの声（後ろほど深い）
const HARVEST_LINES = [
  'まだ終わりじゃないよ？ ……ほら、もっと出して♡',
  'みんなで、ちょっとずつ……ううん、ぜんぶもらうね♡',
  'ふふ、レベル、どんどん下がってく♡ 気持ちいいね？',
  'からっぽになっても、離してあげない……♡',
  'ごちそうさま♡ ……次も、ちゃんと負けに来てね？'
];
// 触れたがりの手袋で、攻撃のたびにチャームポイントへ触れられた敵の声
const TOUCH_GEAR_LINES = {
  mouth: ['ん……♡ 唇、触りたかったの？', 'ふふ、攻撃するふりして、唇なぞってる♡', 'その指、舐めちゃおっか♡'],
  bust: ['きゃっ♡ ……むにゅって、したね？', '殴るんじゃなくて、揉みにきたんだ♡', 'ほら、もっと沈めていいよ？♡'],
  hand: ['ぎゅっ♡ ……手、つなぎたかったんだ', '攻撃なのに、指からめてくるんだ♡', 'にぎにぎ……♡ 離してあげない'],
  hip: ['ひゃん♡ お尻、撫でたでしょ', 'ふふ、またお尻に手が来た♡', 'そんなに触りたいなら、押し付けてあげる♡'],
  foot: ['くすぐった……♡ 脚、好きなんだ？', '攻撃しながら太もも撫でるの、えっち♡', 'その手、踏んじゃおっかな♡']
};
const ALLY_NAMES = { priest: '僧侶', mage: '魔法使い' };

function attackTag(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return 'attack_side';
  return dy > 0 ? 'attack_down' : 'attack_up';
}
function bindTag(dx, dy) {
  return Math.abs(dx) >= Math.abs(dy) ? 'bind_side' : 'bind_down';
}

// 拘束中に、自分から触れてしまったときの声（回数で甘くなる）
const BOUND_TOUCH_LINES = {
  mouth: ['ん……♡ 唇、さわっちゃうんだ', 'ふふ、指まで吸ってあげる♡', 'もう、自分から求めてるね……♡ ちゅっ'],
  bust: ['あんっ……♡ 自分から触っちゃうの？', 'ほら、もっと沈めて？ むにゅ～って♡', 'もう手、離せないね……♡ ぜんぶ吸ってあげる'],
  hand: ['ん、手、にぎり返してくれるの？♡', '指、からめちゃお……♡', 'ほら、もう離さないよ？'],
  hip: ['ひゃんっ……♡ どこ触ってるの？', 'ふふ、もっと、ぎゅってしていいよ♡', '自分から触って……ほんとにカモだね♡'],
  foot: ['くすぐったい……♡ 脚、好きなんだ？', 'ほら、すりすり……♡', '触るたびに、とろけてくね♡']
};

export class Combat extends Emitter {
  constructor(B, save, exp) {
    super();
    this.B = B;
    this.save = save;
    this.exp = exp;
    this.defeated = null;        // { raceId, skillId, attr, name }
    this.stunTurns = 0;
    this.guarding = false;
    this.beat = 0;
    this.actedThisTurn = false;
    this.grown = new Set();      // 同じ階では、同じ能力は+1Lvまで
    this.bound = null;
    this.choice = null;
    this.escapeInvulnTurns = 0;

    const run = () => this.save.currentRun;
    this.buffs = new BuffManager();
    this.buffs.restore(run().buffs ?? []);
    this.climax = new ClimaxController({
      getCount: () => run().climaxCount ?? 0,
      setCount: (n) => {
        run().climaxCount = n;
      },
      emit: (name, payload) => {
        this.onClimaxEvent(name, payload);
        this.emit(name, payload);
      },
      releaseBinders: () => this.escapeBound('climax'),
      restoreMp: () => {
        this.hs.mp = this.hs.maxMp;
      },
      onSecond: (info) => this.climaxSecond(info),
      getHp: () => this.hs.hp,
      getMaxHp: () => this.hs.maxHp,
      loseHp: (n) => {
        this.hs.hp = Math.max(0, this.hs.hp - n);
      },
      onDefeat: () => this.defeatByClimax(),
      getBinderCount: () => this.bound?.binders.length ?? 1
    });
    this.climax.restore({ afterglowTurns: run().afterglowTurns ?? 0 });
    this.flashback = new FlashbackController({
      cfg: this.B.flashbackFx,
      getMode: () => this.save.settings.flashback ?? 'full',
      getFloorKey: () => {
        const r = this.save.currentRun;
        return `${r.seed}:${r.dungeon}:${r.floor}`;
      },
      emit: (name, payload) => this.emit(name, payload),
      isBlocked: () => this.climax.isClimax() || this.climax.isAfterglow()
    });
    this.conditions = new HeroConditions(this.B, () => this.save);
    this.bonds = new PairBonds(this);
    this.eco = new Economy(this);
    this.gaze = new Gaze(this);
    this.selfPress = new SelfPress(this);
    this.director = new SkillDirector({
      maxDt: this.B.stage.maxDt,
      onStart: (perf) => this.onStageStart(perf),
      onHit: (perf, index) => this.onStageHit(perf, index),
      onEnd: (perf, cancelled) => this.onStageEnd(perf, cancelled)
    });
  }

  get hs() {
    return this.save.currentRun.hero;
  }

  get p() {
    return this.save.persistent;
  }

  // ---- 位置（ワールド座標。ドット層と同じ座標）----
  body(u) {
    const T = this.B.tile.size;
    return { x: u.tx * T + T / 2, y: (u.ty + 1) * T - 48 };
  }

  head(u) {
    const T = this.B.tile.size;
    return { x: u.tx * T + T / 2, y: (u.ty + 1) * T - 104 };
  }

  fx(e) {
    this.emit('fx', e);
  }

  nextDelay() {
    const d = this.beat * this.B.battle.beatSec;
    this.beat += 1;
    return d;
  }

  attrOf(raceId, fallback = 'mouth') {
    const attr = ENEMIES_BY_ID[raceId]?.attr;
    return !attr || attr === 'all' ? fallback : attr;
  }

  theme(unit) {
    return themeOf(unit?.speciesId);
  }

  // 永続化の判定で「別の遭遇」とみなす区切り（ラン・階ごと）
  floorKey() {
    const r = this.save.currentRun;
    return `${this.p.runCount}:${r.seed}:${r.floor}`;
  }

  // 見とれて、わざと当たってしまうような技（投げキッス・セクシーポーズ・視線など）
  canDeliberate(skillId) {
    const def = SKILL_DEFS[skillId];
    return Boolean(def && def.category === 'special' && (def.resist === 'dodge' || ['skill_blowKiss', 'skill_sexyPose'].includes(def.motion)));
  }

  // 選択肢の説明：どんな技か、それぞれを選ぶと何が起こるか
  choiceNotes(enemy, skillId) {
    const { B } = this;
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
    if (n.mpRate) drains.push(`MP 約${Math.round(n.mpRate * B.battle.mpDrainBase * lv)}`);
    if (n.expRate) drains.push(`経験値 約${Math.round(n.expRate * B.battle.expDrainBase * lv)}`);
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
    if (def.category === 'bind') acc.push('そのまま抱かれて拘束される（抜け出しにくく、はじめから深く吸われる。抜けても MP が戻らない）');
    else if (dist > 1 && !def.pull && !def.chargeBind) acc.push('敵の方へふらふらと寄っていき、そのまま抱きつかれてしまう');
    else if (def.pull || def.chargeBind) acc.push('ぐっと引き寄せられてしまう');
    acc.push(`吸われる量 ×${T.acceptDrainMul}`);
    if (cond) acc.push(`「${cond}」が ${T.acceptCondMul} 倍溜まる`);
    if (def.acceptStatus && STATUSES[def.acceptStatus.id]) acc.push(`「${STATUSES[def.acceptStatus.id].name}」${def.acceptStatus.turns}ターン`);
    const deliberate = this.canDeliberate(skillId)
      ? `その場で、わざと当たる（吸われる量 ×${T.deliberate.drainMul}・続けて使ってくる・${T.deliberate.captureAt}回続けると魅了されて動けなくなる）`
      : null;
    return {
      skill: parts.join('・'),
      resist,
      accept: acc.join('・'),
      deliberate,
      timeout: `答えないと、受け入れたことになる（吸われる量 ×${T.timeoutDrainMul}）`
    };
  }

  offerChoice(enemy, skillId, continueSkill) {
    const choice = choiceFor(enemy.speciesId, skillId);
    if (!choice || this.choice || this.encore || this.inviteSequence) return false;
    // 同じ敵の選択肢は、数ターン空ける（v6 ルール9）
    if ((enemy.choiceCooldown ?? 0) > 0) return false;
    enemy.choiceCooldown = this.B.temptation.cooldownTurns;
    // 技名 → 敵の誘惑 → 選択肢の画面、の順に見せる。前置きの間も this.choice があるので、他の敵は待つ
    const active = {
      enemy, skillId, continueSkill, prelude: true,
      info: {
        enemyId: enemy.speciesId,
        name: enemy.name,
        skillName: this.skillLabel(skillId, enemy),
        choice,
        notes: this.choiceNotes(enemy, skillId),
        deliberate: this.canDeliberate(skillId) ? `わざと当たってしまう${(enemy.deliberateHits ?? 0) ? `（${enemy.deliberateHits + 1}回目）` : ''}` : null,
        theme: this.theme(enemy)
      }
    };
    this.choice = active;
    this.actedThisTurn = true;
    const sec = this.B.temptation.preludeSec;
    this.director.start({
      stage: normalizeStage({ flashSec: 0, durationSec: sec, hits: { count: 1, startSec: sec - 0.05 }, fx: [], se: [] }, 'special', this.B.stage),
      payload: { prelude: true, e: enemy, skillId, active }
    });
    return true;
  }

  // 選択肢の前置き：技名を出し、敵が誘惑してくる
  startChoicePrelude({ e, skillId, active }) {
    const def = SKILL_DEFS[skillId];
    const hero = this.exp.hero;
    const theme = this.theme(e);
    const sec = this.B.temptation.preludeSec;
    const eb = this.body(e);
    const hb = this.body(hero);
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_sexyPose' });
    this.emit('skillName', { key: skillId, title: active.info.skillName, sub: e.name, attr: def.attr ?? this.attrOf(e.speciesId), color: theme.main, holdSec: sec + 0.3 });
    this.emit('skillFlash', { x: eb.x, y: eb.y, attr: def.attr, color: theme.main, sec: 0.35 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
    this.emit('se', { id: 'temptPrelude', tx: e.tx, ty: e.ty, delay: 0.45 });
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
    this.emit('log', 'enemySpeak', { name: e.name, line: active.info.choice.intro });
  }

  // 前置きが終わったら、選択肢の画面を出す（その間に決着していなければ）
  endChoicePrelude({ active }) {
    if (this.choice !== active || !active.prelude) return;
    active.prelude = false;
    this.emit('enemyChoiceStart', active.info);
  }

  dodgeChoice(enemy) {
    const hero = this.exp.hero;
    const options = [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }]
      .filter(({ dx, dy }) => canStep(this.exp.walk, hero.tx, hero.ty, dx, dy)
        && !this.exp.unitAt(hero.tx + dx, hero.ty + dy));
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
  }

  // 選択肢の結果。自発的受容と時間切れは別々に数える（v6 ルール6・8）
  resolveChoice(answer) {
    const active = this.choice;
    if (!active) return false;
    this.choice = null;
    this.emit('enemyChoiceEnd');
    const { enemy, skillId } = active;
    const def = SKILL_DEFS[skillId];
    // わざと当たる：受け入れた扱い（その場で受ける）。続けて当たった回数を数える
    const deliberate = answer === 'deliberate';
    if (deliberate) {
      answer = 'accept';
      enemy.deliberateHits = (enemy.deliberateHits ?? 0) + 1;
    } else {
      enemy.deliberateHits = 0;
    }
    this.handleEvents(recordChoice(this.p, enemy.speciesId, skillId, answer, this.B), enemy, skillId);
    if (answer === 'accept') this.p.stats.acceptCount = (this.p.stats.acceptCount ?? 0) + 1;
    if (answer === 'resist') this.temptStreak = null;
    else if (answer === 'timeout') this.p.stats.timeoutCount = (this.p.stats.timeoutCount ?? 0) + 1;
    if (answer === 'resist') onResist(this, enemy);
    if (answer === 'resist' && def?.cond) {
      this.handleEvents(this.conditions.recordResist(def.cond.id), enemy, skillId);
    }
    // 固有の断り方を持たない技（拘束など）は、従来どおり横へ避ける
    if (answer === 'resist' && !def?.resist) {
      if (this.dodgeChoice(enemy)) return true;
      this.emit('log', 'choiceBlocked', { name: enemy.name });
    }
    const drainMul = deliberate ? this.B.temptation.deliberate.drainMul
      : answer === 'timeout' ? this.B.temptation.timeoutDrainMul
        : answer === 'accept' ? this.B.temptation.acceptDrainMul : 1;
    if (answer === 'timeout') this.emit('log', 'choiceTimeout', { name: enemy.name });
    else if (answer === 'accept') this.emit('log', 'choiceAccepted', { name: enemy.name });
    if (answer !== 'resist') this.emit('se', { id: 'temptAccept', tx: enemy.tx, ty: enemy.ty, gain: 0.7 });
    if (answer === 'accept') this.fallSting(0.6);   // 自分から受け入れた：堕ちていく音
    active.continueSkill({ answer, drainMul, deliberate });
    if (deliberate) this.afterDeliberate(enemy, skillId);
    else if (answer === 'accept') this.noteTempted(enemy);
    // 誘惑に乗ると、その子の「贈り物」を無理やり着けさせられることがある
    if (answer !== 'resist') this.eco.rollGift(enemy, def?.attr ?? this.attrOf(enemy.speciesId), answer);
    return true;
  }

  clearChoice() {
    if (!this.choice) return;
    this.choice = null;
    this.emit('enemyChoiceEnd');
  }

  resetFloor() {
    this.clearChoice();
    this.director?.clear();
    this.grown = new Set();
    this.beat = 0;
    this.stunTurns = 0;
    this.guarding = false;
    this.bound = null;
    this.emit('bindFormation', { formation: null });
    this.escapeInvulnTurns = 0;
    this.buffs.restore(this.save.currentRun.buffs ?? []);
    this.climax.restore({ afterglowTurns: this.save.currentRun.afterglowTurns ?? 0 });
    this.flashback.cancel();
    this.flashback.syncFloor();
    this.conditions.onFloorStart();
    this.bonds.reset();
    this.save.currentRun.gazeLock = 0;
  }

  beginTurn() {
    this.beat = 0;
    this.actedThisTurn = false;
    this.guarding = false;
  }

  // ---- 主人公の行動 ----
  toggleWeapon() {
    const hs = this.hs;
    hs.weapon = hs.weapon === 'fist' ? 'sword' : 'fist';
    this.emit('log', 'weaponSwitch', { weapon: WEAPON_NAMES[hs.weapon] });
    this.emit('persist');
  }

  heroGuard() {
    const hero = this.exp.hero;
    this.guarding = true;
    const b = this.body(hero);
    this.emit('anim', { unit: hero, tag: 'guard' });
    this.fx({ type: 'ring', x: b.x, y: b.y, r: 52 });
    this.emit('se', { id: 'tick', tx: hero.tx, ty: hero.ty });
  }

  heroAttack(enemy) {
    const { B, p } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const weapon = hs.weapon === 'fist' ? 'fist' : 'sword';
    const W = B.weapons[weapon];

    // 負け癖が深いほど、その種族への攻撃が弱くなる
    const stage = p.debuffs.loseHabit.byRace[enemy.speciesId] ?? 0;
    const cut = Math.min(stage * B.habit.loseAttackPerStage, B.habit.loseAttackCap);
    const rate = rollRate(B.battle.rate[weapon] * (1 - cut), W.minRate, W.maxRate, hs.level - enemy.level, B);
    const touchGear = this.eco.touchGear() ?? (this.conditions.has('handLed') ? { name: '絡められた指', touchAlways: true } : null);
    const dmg = Math.max(1, Math.round(calcDamage(enemy.maxHp, rate) * this.eco.attackMul()));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    this.bonds.interrupt(enemy);

    this.actedThisTurn = true;
    const d = this.nextDelay();
    const dx = enemy.tx - hero.tx;
    const dy = enemy.ty - hero.ty;
    const b = this.body(enemy);

    this.emit('anim', { unit: hero, tag: attackTag(dx, dy) });
    if (weapon === 'sword') this.fx({ type: 'slash', delay: d, x: b.x, y: b.y, dx, dy });
    else this.fx({ type: 'impact', delay: d + 0.04, x: b.x, y: b.y, size: 36 });
    this.fx({ type: 'sparks', delay: d + 0.05, x: b.x, y: b.y, color: '#fff0b8', count: weapon === 'fist' ? 10 : 6 });
    this.fx({ type: 'damage', delay: d + 0.06, x: b.x, y: this.head(enemy).y, text: String(dmg), style: 'enemy' });
    this.emit('se', { id: weapon === 'sword' ? 'slash' : 'thud', tx: enemy.tx, ty: enemy.ty, delay: d });

    if (enemy.hp > 0) {
      this.emit('anim', { unit: enemy, tag: 'hit', delay: d + 0.05 });
      // 永続能力：仕返しのキス
      if (hs.mp > 0 && Math.random() < perkAdd(p, enemy.speciesId, 'counterKiss')) {
        const back = Math.min(hs.mp, Math.round(B.battle.mpDrainBase * B.battle.touch.mpRate * lvMul(enemy.level, B)));
        hs.mp -= back;
        const hb0 = this.body(hero);
        this.fx({ type: 'hearts', delay: d + 0.2, x: hb0.x, y: hb0.y - 24, count: 5, size: 0.8 });
        this.fx({ type: 'damage', delay: d + 0.25, x: hb0.x, y: this.head(hero).y - 30, text: `MP -${back}`, style: 'mp' });
        this.later(0.2, () => this.speak(enemy, 'いたぁい……仕返し、ちゅっ♡'));
      }
    }
    if (touchGear) this.touchCheck(enemy, d, touchGear);
    else if (weapon === 'fist') this.touchCheck(enemy, d);
    if (enemy.hp <= 0) this.killEnemy(enemy, d + 0.1);
  }

  // 攻撃できるマス：剣は正面と斜め前の 3 マス、拳は正面の 1 マス
  attackTiles(dx, dy, weapon = this.hs.weapon) {
    const hero = this.exp.hero;
    if (!dx && !dy) return [];
    const front = [{ dx, dy }];
    if (weapon !== 'fist') {
      if (dx && dy) front.push({ dx, dy: 0 }, { dx: 0, dy });
      else if (dx) front.push({ dx, dy: -1 }, { dx, dy: 1 });
      else front.push({ dx: -1, dy }, { dx: 1, dy });
    }
    return front.map((d) => ({ tx: hero.tx + d.dx, ty: hero.ty + d.dy }));
  }

  // 向いている方向へ攻撃（剣は 3 マス）。当たった数と、連撃が起きたかを返す
  heroAttackDir(dx, dy) {
    const { B } = this;
    const weapon = this.hs.weapon === 'fist' ? 'fist' : 'sword';
    const targets = this.attackTiles(dx, dy, weapon)
      .map((t) => this.exp.unitAt(t.tx, t.ty))
      .filter((u) => u?.kind === 'enemy' && u.hp > 0);
    if (!targets.length) return { hits: 0, combo: false };
    this.touchedOnAttack = false;
    for (const u of targets) if (this.exp.units.includes(u)) this.heroAttack(u);
    // 連撃：攻撃が当たったとき、もう一度自分のターン。チャームポイントに触れてしまったら止まる
    const chain = this.comboChain ?? 0;
    const combo = !this.touchedOnAttack && !this.bound && !this.defeated && chain < B.turn.comboMax
      && this.exp.units.some((u) => u.kind === 'enemy') && Math.random() < (B.weapons[weapon].comboRate ?? 0);
    this.comboChain = combo ? chain + 1 : 0;
    if (combo) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: this.head(this.exp.hero).y - 70, text: chain ? `連撃発生！×${chain + 2}` : '連撃発生！', color: '#ffe066', size: 30, life: 1.1, wobble: 0.08 });
      this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y, r: 60, color: '#ffe066', width: 4, alpha: 0.8, life: 0.5 });
      this.emit('se', { id: 'skillEvolve', gain: 0.6 });
      this.emit('log', 'heroCombo', { n: chain + 2 });
    } else if (this.touchedOnAttack && chain > 0) {
      this.emit('log', 'heroComboStop', {});
    }
    return { hits: targets.length, combo };
  }

  // 拳で非拘束の敵を殴ったときの接触ペナルティ（5.3）
  // gear: 触れたがりの手袋など。着けていると必ず触れてしまう（剣でも）
  touchCheck(enemy, d, gear = null) {
    // 余韻中でも、癖は進む
    const { B, p } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const attr = this.attrOf(enemy.speciesId);
    const chance = B.weapons.fist.touchChance + touchChanceAddFor(enemy.speciesId, attr, B, p) + perkAdd(p, enemy.speciesId, 'touchTrap');
    if (!gear && Math.random() >= chance) return;
    this.touchedOnAttack = true;   // チャームポイントに触れてしまった：連撃は止まる
    if (gear) this.gearTouchFx(enemy, attr, d, gear);

    const kind = Math.floor(Math.random() * 3);
    let effect;
    if (kind === 0) {
      this.stunTurns += 1;
      effect = '行動不能';
    } else if (kind === 1) {
      const lose = Math.min(hs.mp, Math.round(B.battle.mpDrainBase * B.battle.touch.mpRate * lvMul(enemy.level, B)));
      hs.mp -= lose;
      effect = `MP -${lose}`;
    } else {
      const cur = p.resistances[attr] ?? 0;
      const next = Math.max(B.resist.floor, cur - B.battle.touch.resistDrop);
      p.resistances[attr] = next;
      effect = `${ATTRS[attr].label}耐性 ${cur} → ${next}`;
    }

    const th = p.debuffs.touchHabit;
    th.count += 1;
    const stage = Math.min(B.habit.touchMax, Math.floor(th.count / B.habit.touchPerStage));
    if (stage > th.stage) {
      th.stage = stage;
      this.emit('log', 'touchHabitUp', { stage });
      this.deepenDebuff('touch', '接触の記憶');
    }

    this.abilityEvents(addAbilityProgress(p, enemy.speciesId, 'weaknessLearn', B, { pts: 1, grownThisBattle: this.grown }));
    const hb = this.body(hero);
    this.fx({ type: 'hearts', delay: d + 0.1, x: hb.x, y: hb.y - 20, count: 7, size: 0.9 });
    this.emit('log', 'touchPenalty', { name: enemy.name, effect });
    this.requestFlashback('touch', enemy, attr);
    this.emit('persist');
  }

  // 触れたがりの手袋：攻撃の手が、そのまま敵のチャームポイントへ吸い寄せられる
  gearTouchFx(enemy, attr, d, gear) {
    const th = this.theme(enemy);
    const b = this.body(enemy);
    const hy = this.head(enemy).y;
    const y = { mouth: hy + 6, hand: b.y + 4, bust: b.y - 16, hip: b.y + 14, foot: b.y + 36 }[attr] ?? b.y;
    const label = ATTRS[attr]?.label ?? '';
    this.fx({ type: 'swirl', delay: d + 0.08, x: b.x, y, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow, '#ffd6ec'], count: 12, r0: 50, r1: 6, turns: 1.1, life: 0.6, size: [4, 7], glow: true });
    this.fx({ type: 'ring', delay: d + 0.12, x: b.x, y, r: 34, squash: 0.7, color: th.main, width: 4, alpha: 0.8, life: 0.45 });
    this.fx({ type: 'callout', delay: d + 0.15, x: b.x, y: hy - 46, text: `（${label}に、手が勝手に……♡）`, color: th.main, size: 18, life: 1.3 });
    this.emit('se', { id: 'heartPop', tx: enemy.tx, ty: enemy.ty, delay: d + 0.12 });
    const lines = TOUCH_GEAR_LINES[attr] ?? TOUCH_GEAR_LINES.bust;
    this.later(d + 0.35, () => {
      if (this.exp.units.includes(enemy)) this.speak(enemy, lines[Math.floor(Math.random() * lines.length)]);
    });
    this.emit('log', 'gearTouch', { name: enemy.name, item: gear.name, attr: label });
  }

  // フラッシュバックが実際に出たら true（クリティカル）
  requestFlashback(kind, enemy, attr, skillId = null) {
    return this.flashback.request({
      kind,
      enemyId: enemy.id ?? enemy.speciesId,
      speciesId: enemy.speciesId,
      attr,
      skillId,
      tx: enemy.tx,
      ty: enemy.ty
    });
  }

  killEnemy(enemy, d) {
    const { B } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const exp = Math.round(expReward(enemy.level, B) * this.eco.expRewardMul() * Math.max(0.3, perkMul(this.p, enemy.speciesId, 'stingyExp')));
    hs.exp += exp;
    this.eco.killReward(enemy);

    this.emit('learning', recordMarkEvent(this.p, enemy.speciesId, 'kill', B));
    const b = this.body(enemy);
    this.fx({ type: 'poof', delay: d, x: b.x, y: b.y });
    this.emit('log', 'enemyDown', { name: enemy.name, exp });
    this.exp.removeUnit(enemy);

    while (hs.level < B.battle.heroLevelMax && hs.exp >= expNeeded(hs.level, B)) {
      hs.exp -= expNeeded(hs.level, B);
      hs.level += 1;
      this.runStats();
      // 最大HPは、そのランで初めて届いたレベルのときだけ増える（レベルダウンでは減らないため）
      hs.hpLevel = Math.max(hs.hpLevel ?? hs.level - 1, hs.level - 1);
      if (hs.level > hs.hpLevel) {
        hs.maxHp += B.battle.levelUp.hp;
        hs.hpLevel = hs.level;
      }
      hs.maxMp += B.battle.levelUp.mp;
      hs.hp = Math.min(hs.maxHp, hs.hp + Math.round(hs.maxHp * B.battle.levelUp.healRate));
      this.emit('log', 'heroLevelUp', { level: hs.level });
      const hb = this.body(hero);
      this.fx({ type: 'sparkle', delay: d + 0.15, x: hb.x, y: hb.y });
    }
    this.emit('persist');
  }

  // ---- 敵の行動 ----
  // 戻り値: 'move'（呼び出し側で近づく）または null（行動した・何もしない）
  enemyDecide(e, { dist, sees, bindImmediately = false }) {
    const { B, p } = this;
    // おかわりの誘いの最中は、ほかの子は様子を見ている（誘いを邪魔しない）
    if (this.encore) return null;
    const def = ENEMIES_BY_ID[e.speciesId];
    const W = B.battle.baseWeights;
    const actions = [];

    if (e.pendingSkill) {
      const pending = e.pendingSkill;
      e.pendingSkill = null;
      const range = B.skills[pending.skillId]?.range ?? 1;
      if (dist > range || (pending.category === 'bind' && dist > 1)) return 'move';
      if (pending.category === 'bind') this.startBound(e, pending.skillId, pending.ctx?.preFlashed);
      else this.useSkill(e, pending.skillId, pending.ctx);
      return null;
    }

    // 絆を結んだ相方が近くにいれば、二人でユナイト攻撃
    const unitePartner = this.unitePartnerFor(e, dist);
    if (unitePartner) {
      this.uniteAttack(e, unitePartner);
      return null;
    }
    // なめた擦り付け：カモだと思っている子が、目の前で仲間とチャームポイントをこすり合わせ始める
    const MK = B.mockRub;
    if (sees && dist <= MK.maxDist && !this.bound && !bindImmediately && !e.bonding && this.bonds.active.length < B.pairBond.maxActive
      && (markTier(getMarkScore(p, e.speciesId), B) !== 'stranger' || (p.debuffs.loseHabit.byRace[e.speciesId] ?? 0) > 0)
      && Math.random() < MK.chance) {
      const partner = this.exp.units.find((u) => u !== e && u.kind === 'enemy' && !u.bonding && u.hp > 0
        && chebyshev(u.tx, u.ty, e.tx, e.ty) === 1 && this.exp.map.isVisible(u.tx, u.ty)
        && !this.bound?.binders.some((b) => b.unit === u) && !(e.bondDoneWith ?? []).includes(u.id));
      if (partner) {
        this.bonds.start(e, partner, { mock: true });
        this.actedThisTurn = true;
        return null;
      }
    }
    // 見えているところから、チャームポイントを見せつけてくる
    const SO = B.showOff;
    const chain = Math.min(SO.chainMax, this.save.currentRun.inviteChain ?? 0);
    if (sees && dist <= SO.maxDist && !this.bound && !bindImmediately && (e.showOffCooldown ?? -Infinity) <= this.exp.turnCount
      && this.showOffTurn !== this.exp.turnCount   // 敵の1ターンに、見せつけは1回だけ
      && this.showOffRefusedTurn !== this.exp.turnCount   // 誘いを断ったターンは、もう誘わない
      && (this.showOffPriority || Math.random() < SO.chance * (1 + SO.chainChancePer * chain) * perkMul(p, e.speciesId, 'showOffEyes') * (this.stage5Of(e.speciesId) ? B.conditioning.stage5.showOffMul : 1))) {
      this.showOffPriority = false;
      this.showOffTurn = this.exp.turnCount;
      this.showOff(e);
      return null;
    }
    // 隣にいると、ときどきポーチを漁られ、奪ったアイテムをその場で使われる
    if (dist <= 1 && !this.bound && !bindImmediately && Math.random() < B.itemSnatch.chance * perkMul(p, e.speciesId, 'thiefHands') && this.eco.snatchAndUse(e)) return null;

    if (dist <= 1) {
      const normalSkill = def.normalSkill ?? 'normalAttack';
      actions.push({ id: normalSkill, category: 'attack', skillId: normalSkill, weight: W.attack });
      const binds = e.bindImmune || this.escapeInvulnTurns > 0
        ? []
        : def.bindSkills.filter((id) => SKILL_DEFS[id]);
      for (const id of binds) {
        actions.push({ id, category: 'bind', skillId: id, weight: W.bind / binds.length });
      }
    } else {
      actions.push({ id: 'move', category: 'move', weight: W.move });
    }
    // 何もしない（様子見）。行動を1回むだにする代わりに、主人公をからかう
    if (dist <= 1 || sees) actions.push({ id: 'idle', category: 'idle', weight: W.idle ?? 0 });

    const skillIds = [...def.skills];
    if (e.advancedSkillUnlocked && e.advancedSkill) skillIds.push(e.advancedSkill);
    const specials = skillIds.filter((id) => {
      const s = SKILL_DEFS[id];
      const range = B.skills[id]?.range ?? 1;
      return s?.category === 'special' && dist <= range && (dist <= 1 || sees);
    });
    for (const id of specials) {
      actions.push({ id, category: 'special', skillId: id, weight: W.special / specials.length });
    }
    // 最上位技：上位技が「改」になり、レベルが届いた子だけ。使ったあとはしばらく使わない
    const ult = this.ultimateReady(e) ? ULTIMATE_BY_RACE[e.speciesId] : null;
    if (ult && (e.ultimateCdTurn ?? -1) <= this.exp.turnCount && dist <= ult.range && (dist <= 1 || sees)) {
      actions.push({ id: ult.id, category: 'special', skillId: ult.id, weight: W.special * B.ultimate.weightMul });
    }

    const ctx = {
      markScore: getMarkScore(p, e.speciesId),
      teasingPlayLv: getAbilityLevel(p, e.speciesId, 'teasingPlay'),
      rememberedSkillId: getRememberedSkill(p, e.speciesId)?.skillId ?? null
    };
    // 連携技（しっぽフェイント → ヒップアタックなど）は、次の行動で優先する
    const combo = e.comboNext ? actions.find((a) => a.skillId === e.comboNext) : null;
    e.comboNext = null;
    const picked = combo && Math.random() < B.battle.comboChance
      ? combo
      : pickWeighted(applyLearning(actions, ctx, B));
    if (!picked) return null;
    if (picked.category === 'move') return 'move';
    if (picked.category === 'idle') {
      this.enemyIdle(e);
      return null;
    }
    if (picked.category === 'bind' && bindImmediately) {
      this.startBound(e, picked.skillId);
      return null;
    }
    if (picked.category === 'bind' || B.skills[picked.skillId]?.windup) {
      this.prepareSkill(e, picked.skillId, ctx);
      return null;
    }
    this.useSkill(e, picked.skillId, ctx);
    return null;
  }

// ---- 最上位技 ----
  // 上位技を覚えていて、それが「改」になり、レベルが届いている
  ultimateReady(e) {
    const ult = ULTIMATE_BY_RACE[e?.speciesId];
    const adv = ENEMIES_BY_ID[e?.speciesId]?.advancedSkill;
    if (!ult || !adv || !e.advancedSkillUnlocked) return false;
    if (!isEvolved(this.p, e.speciesId, adv) || (e.level ?? 1) < this.B.ultimate.minLevel) return false;
    // はじめて使えるようになった：お知らせ（種族ごとに1回）
    this.p.ultimateKnown ??= {};
    if (!this.p.ultimateKnown[e.speciesId]) {
      this.p.ultimateKnown[e.speciesId] = true;
      this.emit('log', 'ultimateUnlocked', { name: e.name, skill: ult.name });
      if (this.exp.units.includes(e)) {
        const h = this.head(e);
        this.fx({ type: 'callout', x: this.body(e).x, y: h.y - 70, text: `最上位技「${ult.name}」を会得した`, color: '#ffd36b', size: 22, life: 2.6, rise: 12 });
        this.fx({ type: 'burst', x: this.body(e).x, y: h.y, shapes: ['star', 'heart'], colors: ['#ffd36b', this.theme(e).main, '#ffffff'], count: 30, speed: [80, 220], size: [6, 11], life: 1.2, gravity: -40, glow: true });
        this.emit('se', { id: 'ultimateCharge', tx: e.tx, ty: e.ty });
      }
      this.emit('persist');
    }
    return true;
  }

  // 最上位技を受けた：魅了され、そのまま抱きつかれることがある
  ultimateAftermath(e) {
    const U = this.B.ultimate;
    e.ultimateCdTurn = this.exp.turnCount + U.cooldownTurns;
    if (this.defeated || this.bound) return;
    this.handleEvents(this.conditions.addStatus('charmed', U.charmTurns), e, null);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(this.exp.hero).y - 150, text: '（最上位技の余韻で……体に、力が入らない）', color: '#ffd36b', size: 18, life: 2.0 });
    const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
    if (bindId && Math.random() < U.bindChance && this.exp.units.includes(e)) {
      this.later(1.0, () => {
        if (this.bound || this.defeated || !this.exp.units.includes(e)) return;
        if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1) this.pullToward(e, true);
        if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1) return;
        this.speak(e, 'ふふ……このまま、抱きしめてあげる♡');
        this.startBound(e, bindId, true, { answer: 'timeout', drainMul: 1.5 });
      });
    }
  }

  // 何もせずに様子を見る。ときどき、からかう台詞と小さなハートを出す
  enemyIdle(e) {
    const hero = this.exp.hero;
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.actedThisTurn = true;
    const theme = this.theme(e);
    const h = this.head(e);
    this.fx({ type: 'burst', x: h.x, y: h.y - 4, shape: 'heart', colors: [theme.main, theme.glow], count: 3,
      speed: [20, 60], size: [4, 7], life: 0.9, gravity: -50 });
    if (Math.random() < this.B.battle.idleTalkChance) {
      const line = sceneLineFor(e.speciesId, 'idle');
      if (line) this.speak(e, line);
    }
    this.emit('log', 'enemyIdle', { name: e.name });
  }

  prepareSkill(e, skillId, ctx) {
    const def = SKILL_DEFS[skillId];
    const motion = def.category === 'bind' ? bindTag(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty) : def.motion ?? 'skill_sexyPose';
    const target = this.body(this.exp.hero);
    e.pendingSkill = { skillId, category: def.category, ctx: { ...ctx, preFlashed: true } };
    e.setDir(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    this.actedThisTurn = true;
    this.emit('anim', { unit: e, tag: motion });
    this.emit('se', { id: def.windupSe ?? 'warning', tx: e.tx, ty: e.ty, params: { variant: `${e.speciesId}:${skillId}:windup` } });
    // 構え：敵へ光が集まり、狙われたマスに予告が出る
    const theme = this.theme(e);
    const eb = this.body(e);
    this.fx({ type: 'ring', x: target.x, y: target.y, r: 44, color: theme.main, width: 5, alpha: 0.6 });
    this.fx({ type: 'sparks', x: target.x, y: target.y - 36, color: theme.main, count: 5 });
    this.fx({
      type: 'swirl', x: eb.x, y: eb.y - 10, shapes: ['heart', 'heart', 'heartLine'], colors: [theme.main, theme.glow, theme.accent],
      count: 12, r0: 80, r1: 8, turns: 1.2, life: 0.75, size: [4, 7], glow: true
    });
    this.fx({ type: 'tileMark', x: target.x, y: target.y + 42, color: theme.main, life: 1.0, alpha: 0.6 });
    this.runCueList(e, SKILL_STAGES[skillId]?.windup, 'start', {});
    const line = windupLineFor(e.speciesId, skillId);
    if (line) this.speak(e, line);
    this.emitSkillName(e, skillId, 0.9);
    this.emit('log', 'enemyWindup', { name: e.name, skill: this.skillLabel(skillId, e) });
    const stage = normalizeStage(SKILL_STAGES[skillId], def.category, this.B.stage);
    this.director.start({
      stage: {
        ...stage,
        durationSec: 0.05,
        hits: { count: 1, startSec: 0, endSec: 0 },
        hitNumbers: false,
        fx: [],
        se: []
      },
      payload: { e, skillId, def, attr: def.attr ?? this.attrOf(e.speciesId), ctx, skillName: this.skillLabel(skillId, e), windupOnly: true }
    });
  }

  // 敵の台詞を、吹き出しとログに出す
  speak(e, line, { bubble = true } = {}) {
    if (!line) return;
    const head = this.head(e);
    if (bubble) this.fx({ type: 'bubble', x: head.x, y: head.y - 30, text: line, color: this.theme(e).main });
    this.emit('log', 'enemySpeak', { name: e.name, line });
  }

  // 台本のキュー（at の指定は無視して全部）を、その場で流す
  runCueList(e, list, at = 'start', flags = {}) {
    if (!list?.length) return false;
    const hero = this.exp.hero;
    const context = {
      hero: { body: this.body(hero), head: this.head(hero) },
      enemy: { body: this.body(e), head: this.head(e) },
      dir: { dx: Math.sign(e.tx - hero.tx), dy: Math.sign(e.ty - hero.ty) },
      def: SKILL_DEFS[e.pendingSkill?.skillId] ?? {},
      attr: null, index: 0, count: 1, progress: at === 'end' ? 1 : 0,
      hpLoss: 0, mpLoss: 0, expLost: 0,
      theme: this.theme(e)
    };
    for (const cue of list) {
      if (!this.cueAllowed(cue, flags)) continue;
      const build = STAGE_FX[cue.id];
      if (!build) {
        console.warn(`Unknown skill stage effect: ${cue.id}`);
        continue;
      }
      for (const fx of build({ ...context, opts: cue })) {
        this.fx({ ...fx, delay: (fx.delay ?? 0) + (cue.delay ?? 0) });
      }
    }
    return true;
  }

  // when: 'accepted' / ['!resisted', 'evolved'] のような条件
  cueAllowed(cue, flags) {
    if (!cue.when) return true;
    const list = Array.isArray(cue.when) ? cue.when : [cue.when];
    return list.every((w) => (w.startsWith('!') ? !flags[w.slice(1)] : Boolean(flags[w])));
  }

  startBound(e, skillId, preFlashed = false, choiceResult = null) {
    if (this.climax.blocksBinding()) {
      this.autoGuardBind(e);
      return;
    }
    if (this.bound) return this.addBoundBinder(e, skillId);
    if (!choiceResult && this.offerChoice(e, skillId, (result) => this.startBound(e, skillId, preFlashed, result))) return;
    // 拘束の台詞は、拘束の演出（大きな文字）と重なるので吹き出しは出さない
    if (!choiceResult) this.speak(e, sceneLineFor(e.speciesId, 'bind') ?? speechFor(e.speciesId, this.attrOf(e.speciesId)), { bubble: !SKILL_STAGES[skillId]?.bind });
    const bindAttr = SKILL_DEFS[skillId]?.attr ?? this.attrOf(e.speciesId);
    if (!preFlashed) {
      this.emitSkillName(e, skillId, 0.9);
      const body = this.body(e);
      const flashSec = this.B.stage.defaults.special.flashSec;
      this.emit('skillFlash', { x: body.x, y: body.y, attr: bindAttr, color: this.theme(e).main, sec: flashSec });
      if (this.save.settings.flashback !== 'off') this.emit('se', { id: 'skillFlash', tx: e.tx, ty: e.ty });
    }
    const dx = e.tx - this.exp.hero.tx;
    const dy = e.ty - this.exp.hero.ty;
    const heroDir = this.exp.hero.dir;
    // 体勢崩し中は、尻の拘束が背面からになる
    const isBackBind = dx * heroDir.dx + dy * heroDir.dy < 0 || this.conditions.backBind(bindAttr);
    this.bound = {
      binders: [],
      isBackBind,
      elapsed: 0,
      sincePulse: 0,
      pulseTimer: Math.max(0, this.B.bound.pulseSec - this.B.bound.firstPulseDelaySec),
      idleSec: 0,
      surrenderRate: isBackBind ? this.B.bound.backSurrenderGain : 0,
      escapeProgress: 0,
      requiredClicks: 0,
      choiceDrainMul: choiceResult?.drainMul ?? 1
    };
    this.addBoundBinder(e, skillId, false);
    recordSkillSeen(this.p, e.speciesId, skillId);
    this.bound.surrenderRate = Math.min(1, this.bound.surrenderRate + startSurrenderFor(this.p, e.speciesId, this.B) + perkAdd(this.p, e.speciesId, 'meltHeart'));
    this.bound.requiredClicks = this.getRequiredClicks();
    if (choiceResult?.answer === 'accept') this.applyTemptBind(this.bound, e, Boolean(choiceResult.streak));
    // 選択肢付きの拘束を受け入れたら、その敵の蓄積デバフが進む
    const bindDef = SKILL_DEFS[skillId];
    if (choiceResult && choiceResult.answer !== 'resist' && bindDef?.cond) {
      const mulC = choiceResult.answer === 'timeout' ? this.B.temptation.timeoutCondMul : this.B.temptation.acceptCondMul;
      this.handleEvents(this.conditions.gain(bindDef.cond.id, bindDef.cond.gain * mulC, {
        floorKey: this.floorKey(), voluntary: choiceResult.answer === 'accept'
      }), e, skillId);
    }
    this.actedThisTurn = true;
    this.emit('anim', { unit: this.exp.hero, tag: 'bound' });
    this.emit('boundStart', { binder: e, skillId, isBackBind });
    if (this.requestFlashback('bind', e, SKILL_DEFS[skillId]?.attr ?? this.attrOf(e.speciesId), isBackBind ? `${skillId}:back:${this.exp.turnCount}` : skillId)) {
      // クリティカル：この拘束は、深く吸われる（絶頂中も）
      this.bound.critical = true;
      this.bound.choiceDrainMul = (this.bound.choiceDrainMul ?? 1) * this.B.critical.bindMul;
      this.criticalFx(e, skillId);
    }
    this.emit('se', { id: SKILL_DEFS[skillId]?.se ?? 'bind', tx: e.tx, ty: e.ty });
    if (isBackBind) {
      // 背後から抱きすくめられる：最初から少し身を任せてしまう
      this.bound.surrenderRate = Math.min(1, this.bound.surrenderRate + this.B.backAttack.bindSurrender);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'wash', color: '#7a0050', alpha: 0.35, mode: 'edge', life: 1.2, inSec: 0.05 });
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 100, text: '背後から、抱きすくめられた……', color: this.theme(e).main, size: 26, life: 1.8, rise: 10 });
      this.fx({ type: 'swirl', x: hb.x, y: hb.y - 10, shapes: ['ribbon', 'heartLine', 'heart'], colors: [this.theme(e).main, '#7a0050', '#ffd6ec'], count: 22, r0: 110, r1: 10, turns: -1.4, life: 1.0, size: [5, 10], glow: true });
      this.emit('se', { id: 'backAttack', tx: e.tx, ty: e.ty });
    }
    this.bindEffect(e, skillId, false);
    this.fx({ type: 'tint', delay: 0.15 });
    this.emit('persist');
  }

  addBoundBinder(e, skillId, pushBack = true, attrOverride = null) {
    const bound = this.bound;
    if (!bound || bound.binders.length >= this.B.bound.maxBinders) return false;
    if (bound.binders.some((b) => b.unit === e)) return false;
    const skill = SKILL_DEFS[skillId];
    const ratio = bound.requiredClicks ? bound.escapeProgress / bound.requiredClicks : 0;
    const attr = attrOverride ?? skill.attr ?? this.attrOf(e.speciesId);
    bound.binders.push({ unit: e, skillId, attr });
    // 拘束攻撃を受けるたびに、その子専用の蓄積デバフ（→ 永続段階）が進む
    this.bindCondGain(e, skillId, this.B.conditioning.bindHitGain);
    e.setDir(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: bindTag(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty) });
    if (pushBack) {
      this.abilityEvents(addAbilityProgress(this.p, e.speciesId, 'uniteAttack', this.B, {
        pts: 1, grownThisBattle: this.grown
      }));
    }
    bound.requiredClicks = this.getRequiredClicks();
    if (pushBack) {
      bound.escapeProgress = Math.max(
        0,
        Math.min(bound.requiredClicks, ratio * bound.requiredClicks - this.B.bound.unitePushback * bound.requiredClicks)
      );
      this.emit('log', 'uniteJoin', { name: e.name });
      const effect = joinEffectFor(attr);
      this.emit('se', {
        id: effect?.se ?? 'unite',
        tx: e.tx,
        ty: e.ty,
        gain: effect?.gain ?? 1
      });
      this.emit('se', { id: 'bindJoin', tx: e.tx, ty: e.ty });
      this.joinEffect(e, bound.binders.length);
      this.bindEffect(e, skillId, false);
      if (Math.random() < this.B.bound.joinSkillChance) {
        this.emitSkillName(e, skillId, 1.2);
        const me = bound.binders.find((b) => b.unit === e);
        const P = bindPatternFor(skillId, attr);
        this.later(0.5, () => { if (this.bound?.binders.includes(me)) this.binderPulse(me, P, Math.max(P.everySec, 1.2) * this.B.bound.joinSkillMul); });
      }
      this.emit('boundChanged', { binders: bound.binders.map((b) => b.unit) });
      this.climax.extend();
    }
    this.updateFormation();
    this.updateCharmTier();
    return true;
  }

  // 別の敵が拘束に加わったときの演出。人数が増えるほど派手になる
  joinEffect(e, count) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hh = this.head(hero);
    const theme = this.theme(e);
    const k = Math.min(1, (count - 1) / 3);
    this.fx({ type: 'flow', from: this.head(e), to: { x: hb.x, y: hb.y - 16 }, shapes: ['heart', 'heart', 'heartLine'],
      colors: [theme.main, theme.glow, theme.accent], count: 14, life: 0.45, spanSec: 0.3, arc: 30, size: [6, 10], glow: true });
    this.fx({ type: 'speedLines', delay: 0.15, x: hb.x, y: hb.y, color: theme.main, count: 40 + 20 * k, alpha: 0.5 });
    this.fx({ type: 'flash', delay: 0.15, color: theme.main, alpha: 0.2 + 0.2 * k });
    this.fx({ type: 'ring', delay: 0.15, x: hb.x, y: hb.y + 40, r: 90 + 30 * k, squash: 0.45, color: theme.main, width: 7, alpha: 0.75, life: 0.5 });
    this.fx({ type: 'burst', delay: 0.18, x: hb.x, y: hb.y - 10, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow, '#ff2d86'],
      count: 16 + 14 * k, speed: [120, 300], size: [6, 12], life: 0.8, glow: true });
    this.fx({ type: 'shake', delay: 0.15, power: 0.6 + 0.6 * k });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hh.y - 40, text: `追加拘束！ ×${count}`, color: theme.main, size: 30 + 8 * k, wobble: 0.1 });
    this.fx({ type: 'callout', delay: 0.45, x: this.body(e).x, y: this.head(e).y - 30, text: `${e.name}も♡`, color: theme.glow, size: 20 });
    this.emit('drainPulse', { strength: 1, delay: 0.15 });
  }

  // 主人公から見た、拘束している敵の向き
  binderSides() {
    const hero = this.exp.hero;
    return (this.bound?.binders ?? []).map(({ unit }) => bindSideOf(unit.tx - hero.tx, unit.ty - hero.ty, hero.dir));
  }

  // 複数方向からの拘束の陣形を求め直す。新しく成立した陣形は演出で知らせる
  updateFormation() {
    const bound = this.bound;
    if (!bound) return;
    const before = new Set(bound.formation?.ids ?? []);
    bound.formation = formationFor(this.binderSides());
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hh = this.head(hero);
    bound.formation.active.forEach((f, i) => {
      if (before.has(f.id)) return;
      const d = 0.5 + i * 0.35;
      this.emit('log', 'formationOn', { name: f.name, desc: f.desc });
      this.emit('se', { id: 'formationOn', delay: d });
      this.fx({ type: 'callout', delay: d, x: hb.x, y: hh.y - 80, text: `【${f.name}】`, color: f.color, size: 30, wobble: 0.06, life: 1.6 });
      this.fx({ type: 'wash', delay: d, color: f.color, alpha: 0.3, life: 1.0 });
      this.fx({ type: 'swirl', delay: d, x: hb.x, y: hb.y - 10, shapes: ['heart', 'heartLine'], colors: [f.color, '#ffd6ec'],
        count: 16, r0: 130, r1: 30, turns: 1.2, life: 0.9, size: [6, 10], glow: true });
      const sides = this.binderSides();
      for (const [side, line] of Object.entries(f.lines ?? {})) {
        const i = sides.indexOf(side);
        if (i >= 0) this.later(d + 0.3, () => this.bound && this.speak(this.bound.binders[i]?.unit, line));
      }
      if (f.chorus) {
        this.fx({ type: 'callout', delay: d + 0.6, x: hb.x, y: hh.y - 120, text: f.chorus, color: f.color, size: 34, wobble: 0.08, life: 2.0 });
        this.emit('log', 'formationChorus', { line: f.chorus });
      }
    });
    if (before.size !== bound.formation.ids.length || bound.formation.ids.some((id) => !before.has(id))) {
      this.refreshBoundRequirement();
    }
    this.emit('bindFormation', { formation: bound.formation });
  }

  bindEffect(e, skillId, pulse = false) {
    // 台本に拘束の演出があれば、そちらを使う
    const custom = SKILL_STAGES[skillId]?.bind?.[pulse ? 'pulse' : 'start'];
    if (custom) {
      this.runCueList(e, custom, pulse ? 'hit' : 'start', { evolved: isEvolved(this.p, e.speciesId, skillId) });
      return;
    }
    const hero = this.exp.hero;
    const body = this.body(hero);
    const head = this.head(hero);
    const dx = Math.sign(e.tx - hero.tx);
    const dy = Math.sign(e.ty - hero.ty);
    const attr = SKILL_DEFS[skillId]?.attr ?? this.attrOf(e.speciesId);
    const scale = pulse ? 0.72 : 1;
    if (attr === 'mouth') {
      this.fx({ type: 'kiss', x: body.x + dx * 16, y: head.y + 8 + dy * 8, dx, dy });
    } else if (attr === 'bust') {
      this.fx({ type: pulse ? 'hearts' : 'bindHeartWave', x: body.x, y: body.y - 22, count: 5, size: scale, color: '#ff9dcc' });
      if (!pulse) this.fx({ type: 'impact', x: body.x, y: body.y - 20, size: 38 });
    } else if (attr === 'hip') {
      this.fx({ type: 'slash', x: body.x, y: body.y + 8, dx: dx || 1, dy: dy || 0 });
      if (!pulse) this.fx({ type: 'ring', x: body.x, y: body.y + 8, r: 42 });
    } else if (skillId === 'footStomp') {
      this.fx({ type: 'impact', x: body.x, y: body.y + 34, size: 42 });
      this.fx({ type: 'shake', power: pulse ? 0.35 : 0.7 });
    } else {
      this.fx({ type: 'sparkle', x: body.x, y: body.y + 34, color: '#ffe38a' });
    }
  }

  refreshBoundRequirement() {
    const bound = this.bound;
    if (!bound) return;
    const ratio = bound.requiredClicks ? bound.escapeProgress / bound.requiredClicks : 0;
    bound.requiredClicks = this.getRequiredClicks();
    bound.escapeProgress = Math.min(bound.requiredClicks, ratio * bound.requiredClicks);
  }

  tryUnite(e) {
    if (!this.bound || this.bound.binders.length >= this.B.bound.maxBinders) return false;
    if (e.bonding) return false;
    const def = ENEMIES_BY_ID[e.speciesId];
    const SJ = this.B.sameAttrJoin;
    // いま責められている部位（いちばん多い部位）。同じ部位の拘束技を持つ子は加わりやすく、その部位で拘束してくる
    const main = this.charmTierOf().attr;
    const binds = def.bindSkills.filter((id) => SKILL_DEFS[id]);
    const sameSkill = main ? binds.find((id) => SKILL_DEFS[id].attr === main) : null;
    const skillId = sameSkill ?? binds[0];
    let attrOverride = null;
    if (main && !sameSkill && charmAttrsOf(e.speciesId).includes(main) && Math.random() < SJ.switchChance) attrOverride = main;
    const chance = this.B.bound.uniteChance * (sameSkill || attrOverride ? SJ.chanceMul : 1) * perkMul(this.p, e.speciesId, 'callFriends');
    // 絆を結んだ相方が拘束していれば、必ず息を合わせて加わる（ユナイト拘束）
    const partner = e.bondPartner && this.bound.binders.find((b) => b.unit === e.bondPartner);
    if (!skillId || (!partner && Math.random() >= chance)) return false;
    const ok = this.addBoundBinder(e, skillId, true, attrOverride);
    if (ok && partner) {
      const me = this.bound.binders.find((b) => b.unit === e);
      me.unite = true;
      partner.unite = true;
      this.uniteFlourish(partner.unit, e, true);
    }
    return ok;
  }

  // ---- ユナイト攻撃（二人の連携）----
  // 種類：同じまとまり（enemyGroups.js）の二人はそのまとまりの専用技、それ以外はこすり合わせた部位の技
  uniteType(a, b) {
    return uniteTypeFor(a, b, (x, y) => {
      const g = sharedGroup(x, y);
      return g ? ENEMY_GROUPS[g] : null;
    });
  }

  // 二人の見せ場の演出。bindJoin = 拘束中に相方が加わったとき
  uniteFlourish(a, b, bindJoin = false) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ta = this.theme(a);
    const tb = this.theme(b);
    const type = this.uniteType(a, b);
    const name = type.name;
    this.emit('skillName', { key: `unite:${a.id}:${b.id}`, title: `ユナイト：${name}`, sub: `${a.name} × ${b.name}${type.group ? `（${type.group}）` : ''}`, attr: (a.bondAttrs ?? [])[0], color: ta.main, holdSec: 1.4 });
    this.emit('se', { id: 'uniteStrike', tx: a.tx, ty: a.ty });
    for (const [u, th] of [[a, ta], [b, tb]]) {
      const ub = this.body(u);
      this.fx({ type: 'glyph', x: ub.x, y: ub.y + 42, style: 'heart', color: th.main, sub: th.glow, r: 48, life: 1.2, spin: 2 });
      this.fx({ type: 'flow', delay: 0.15, from: this.head(u), to: { x: hb.x, y: hb.y - 20 }, shapes: ['heart', 'heartLine'],
        colors: [th.main, th.glow, '#ffd6ec'], count: 16, life: 0.5, spanSec: 0.3, arc: 40, size: [6, 11], glow: true });
    }
    this.fx({ type: 'swirl', delay: 0.4, x: hb.x, y: hb.y - 20, shapes: ['heart', 'heart', 'heartLine'], colors: [ta.main, tb.main, '#ffd6ec'],
      count: 22, r0: 140, r1: 20, turns: 1.5, life: 0.9, size: [7, 12], glow: true });
    this.fx({ type: 'flash', delay: 0.45, color: ta.main, alpha: 0.35 });
    this.fx({ type: 'shake', delay: 0.45, power: 1.1 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 90, text: 'せーのっ♡', color: tb.main, size: 30, wobble: 0.1, life: 1.2 });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 50, text: bindJoin ? 'ユナイト拘束♡' : `${name}♡`, color: ta.main, size: 32, wobble: 0.08, life: 1.6 });
    if (type.line) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 130, text: type.line, color: tb.glow, size: 20, life: 2.0 });
    this.emit('drainPulse', { strength: 1, delay: 0.45 });
    return type;
  }

  // 二人同時の攻撃：大きく吸い、二人ぶんの蓄積デバフを進め、種類ごとの効果のあと、二人がかりで拘束する
  uniteAttack(a, b) {
    const { B, hs } = this;
    const U = B.unite;
    this.actedThisTurn = true;
    a.uniteReadyTurn = this.exp.turnCount + U.cooldownTurns;
    b.uniteReadyTurn = a.uniteReadyTurn;
    const type = this.uniteFlourish(a, b);
    this.emit('log', 'uniteAttack', { a: a.name, b: b.name, skill: type.name });
    const E = U.effects[type.effect] ?? {};
    this.later(0.55, () => {
      if (this.defeated) return;
      const scale = this.climax.drainScale() * this.buffs.mult('drainTaken') * this.conditions.mult('drainTaken')
        * (a.bondPower ?? 1) * (b.bondPower ?? 1) * (a.bondPartner === b ? 1 : U.groupPowerMul)
        * perkMulMax(this.p, [a, b], 'uniteBreath')   // 永続能力：二人の息
        * unitsLevelDrainMul([a, b], B);   // 敵のレベル
      const mp = Math.min(hs.mp, Math.round(B.battle.mpDrainBase * U.mpRate * (E.mp ?? 1) * scale));
      hs.mp -= mp;
      const res = this.drainHeroExp(U.expRate * (E.exp ?? 1) * scale);
      const hb = this.body(this.exp.hero);
      const hy = this.head(this.exp.hero).y;
      if (mp > 0) this.fx({ type: 'damage', x: hb.x, y: hy - 26, text: `MP -${mp}`, style: 'mp', big: true });
      if (res.lost > 0) this.fx({ type: 'damage', x: hb.x, y: hy - 56, text: `EXP -${res.lost}`, style: 'exp', big: true });
      for (const u of [a, b]) {
        this.gainDrainExperience(u, (mp + res.lost) / 2);
        const condId = conditionOfRace(u.speciesId);
        if (condId) this.handleEvents(this.conditions.gain(condId, U.condGain * (E.cond ?? 1), { floorKey: this.floorKey() }), u, null);
      }
      this.uniteEffect(type, a, b);
      if (hs.mp === 0) this.emit('log', 'mpEmpty', {});
      this.emit('persist');
    });
    if (E.noBind) return;
    // 続けて、二人がかりで拘束する
    this.later(E.bindDelay ?? 1.2, () => {
      if (this.defeated || this.bound || this.climax.blocksBinding()) return;
      if (!this.exp.units.includes(a) || !this.exp.units.includes(b)) return;
      const bindA = ENEMIES_BY_ID[a.speciesId]?.bindSkills.find((id) => SKILL_DEFS[id]);
      const bindB = ENEMIES_BY_ID[b.speciesId]?.bindSkills.find((id) => SKILL_DEFS[id]);
      if (!bindA || !bindB) return;
      const hero = this.exp.hero;
      if (chebyshev(b.tx, b.ty, hero.tx, hero.ty) > 1) this.exp.stepToward?.(b);
      this.startBound(a, bindA, true, { answer: 'unite', drainMul: U.bindDrainMul * (E.bindDrain ?? 1) });
      if (!this.bound) return;
      this.bound.binders[0].unite = true;
      this.bound.surrenderRate = Math.min(1, this.bound.surrenderRate + (E.surrender ?? 0));
      if (chebyshev(b.tx, b.ty, hero.tx, hero.ty) <= 1 && this.addBoundBinder(b, bindB)) {
        const me = this.bound.binders.find((x) => x.unit === b);
        if (me) me.unite = true;
      }
      this.refreshBoundRequirement();
    });
  }

  // 連携攻撃の種類ごとの追加効果
  uniteEffect(type, a, b) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ta = this.theme(a);
    const add = (id, turns) => this.handleEvents(this.conditions.addStatus(id, turns), a, null);
    switch (type.effect) {
      case 'chorus':   // メイド隊：呼び鈴で仲間が集まり、声をそろえる
        this.callMaids(a);
        this.emit('se', { id: 'maidChorus', clear: true });
        add('exhausted', 3);
        break;
      case 'rush':     // バニーズ：左右から飛び込み、転ばせる
        add('tripped', 1);
        this.fx({ type: 'speedLines', x: hb.x, y: hb.y, color: ta.main, count: 70, alpha: 0.6 });
        break;
      case 'whisper':  // 小悪魔：左右の耳から囁き。音がこもり、集中が切れる
        add('unfocused', 4);
        this.emit('uniteWhisper', { sec: 3 });
        this.fx({ type: 'callout', x: hb.x - 110, y: hy - 10, text: 'びゅー……♡', color: ta.main, size: 22, life: 1.8 });
        this.fx({ type: 'callout', delay: 0.3, x: hb.x + 110, y: hy - 10, text: 'だしちゃえだしちゃえ……♡', color: this.theme(b).main, size: 20, life: 1.8 });
        this.fx({ type: 'wash', color: ta.main, alpha: 0.3, mode: 'edge', life: 2.4 });
        break;
      case 'doubleDrain':   // サキュバス：二重の吸精（経験値を大きく）
        this.fx({ type: 'swirl', x: hb.x, y: hy, shapes: ['dot', 'heart'], colors: ['#c08bff', ta.main], count: 30, r0: 120, r1: 10, turns: 2, life: 1.4, size: [4, 8], glow: true });
        break;
      case 'judgment':      // シスター：二人のカウントダウン
        ['ご', 'よん', 'さん', 'に', 'いち', 'ぜろ。'].forEach((t, i) => this.fx({ type: 'callout', delay: i * 0.3, x: hb.x, y: hy - 40, text: t, color: ta.main, size: 54, life: 0.32, wobble: 0 }));
        this.emit('se', { id: 'zeroDrop', delay: 1.6 });
        add('cowed', 3);
        break;
      case 'command':       // 高貴な二人：二重命令で服従
        add('obedient', 4);
        break;
      case 'capture':       // 追跡者：逃げ場を塞ぐ
        add('cornered', 4);
        break;
      case 'lullaby':       // 甘やかし：とろとろに寝かしつける
        add('asleep', 1);
        this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['note', 'fluff'], colors: [ta.main, '#ffffff'], count: 14, speed: [20, 60], size: [6, 10], life: 1.4, gravity: -30 });
        break;
      case 'gaze':          // 視線包囲：視線ロックが一気に溜まる
        this.save.currentRun.gazeLock = this.B.traits.gazeMax - 1;
        add('pinned', 1);
        break;
      default:
        if (type.status) add(type.status, 2);
    }
  }

  // ---- 離れた所からの誘惑を受け入れた ----
  // 技の始まり：ハートの光がまっすぐ届き、目がハートになる
  rangedAcceptIntro(e, timeout) {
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
  }

  // 技のあと：一歩ずつ、あの子の胸の中へ歩いていき、そのまま抱きとめられて拘束される
  rangedAcceptFollow(e, timeout) {
    const RA = this.B.temptation.rangedAccept;
    const hero = this.exp.hero;
    if (this.bound || !this.exp.units.includes(e)) return;
    const path = this.pathToNeighbor(hero, e);
    this.rangedPull = true;
    const th = this.theme(e);
    path.forEach((cell, i) => {
      this.later(RA.stepSec * (i + 1), () => {
        if (this.bound || this.defeated) return;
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
      this.speak(e, timeout ? 'ずっと見とれてたね♡ ……ほら、つかまえた' : '自分から来てくれたんだ♡ ……ぎゅーっ♡');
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
  }

  // 主人公から、敵の隣の空いたマスまでの道（歩く順）。見つからなければ空
  pathToNeighbor(hero, e) {
    const walk = (x, y) => this.exp.walk(x, y) && (!this.exp.unitAt(x, y) || this.exp.unitAt(x, y) === hero);
    const key = (x, y) => `${x},${y}`;
    const start = key(hero.tx, hero.ty);
    const prev = new Map([[start, null]]);
    const queue = [{ x: hero.tx, y: hero.ty }];
    while (queue.length && prev.size < 4000) {
      const cur = queue.shift();
      if (chebyshev(cur.x, cur.y, e.tx, e.ty) === 1 && key(cur.x, cur.y) !== start) {
        const path = [];
        for (let c = cur; c && key(c.x, c.y) !== start; c = prev.get(key(c.x, c.y))) path.unshift(c);
        return path.slice(0, this.B.temptation.rangedAccept.maxSteps);
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (prev.has(key(nx, ny)) || !walk(nx, ny) || !canStep(walk, cur.x, cur.y, dx, dy)) continue;
        prev.set(key(nx, ny), cur);
        queue.push({ x: nx, y: ny });
      }
    }
    return [];
  }

  // ---- 追加18体の専用の仕組み ----
  // 選択肢付き技を受け入れた（applySkillEffects から）
  onTemptAccepted(e, def, flags) {
    // 自分から受け入れると、その子が成長する（ご褒美の罠・過保護の罠・甘えのおねだり）
    if (def.acceptGrow && !flags.timeout) {
      this.gainDrainExperience(e, this.B.memory.acceptGrowExp);
      this.celebrateEnemy(e, '甘えてくれた♡ 成長');
      this.emit('log', 'acceptGrow', { name: e.name });
    }
    this.rememberYield(e);
  }

  // お願いを聞いた・抵抗をやめた：カモ認定と諦め学習
  rememberYield(e) {
    if (remember(this.p, e.speciesId, 'kamo', this.B)) {
      this.later(0.4, () => this.speak(e, 'やったぁ♡ ……おにーさん、カモ確定だね'));
      this.emit('log', 'memoryKamo', { name: e.name });
    }
    if (remember(this.p, e.speciesId, 'giveUps', this.B)) this.emit('log', 'memoryGiveUp', { name: e.name });
  }

  // メイド連携追跡：呼び鈴で、階にいるメイドたちが集まってくる
  callMaids(caller) {
    const hero = this.exp.hero;
    let n = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u === caller || !ENEMIES_BY_ID[u.speciesId]?.maid) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > this.B.memory.maidCallRange) continue;
      u.lured = true;
      n += 1;
      const b = this.body(u);
      this.fx({ type: 'callout', delay: 0.3 + n * 0.15, x: b.x, y: this.head(u).y - 30, text: 'はい、ただいま', color: this.theme(u).main, size: 18 });
      this.emit('se', { id: 'heelStep', tx: u.tx, ty: u.ty, delay: 0.3 + n * 0.15 });
    }
    if (n) this.emit('log', 'maidCall', { name: caller.name, count: n });
  }

  // メイドが2人以上で拘束していると、声をそろえて吸い上げる
  maidChorus(bound) {
    bound.chorusTimer = (bound.chorusTimer ?? 0) - 1;
    if (bound.chorusTimer > 0) return;
    bound.chorusTimer = 4;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '「「経験値、だして……♡」」', color: '#ff7ab8', size: 30, wobble: 0.08, life: 1.6 });
    this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.18, mode: 'edge', life: 1.2 });
    this.emit('se', { id: 'maidChorus', clear: true });
  }

  // この敵が、いまユナイト攻撃できる相方。絆を結んだ相手が最優先、いなければ近くにいる同じまとまりの仲間
  unitePartnerFor(e, dist) {
    const U = this.B.unite;
    if (dist > 1 || this.bound || this.climax.blocksBinding()) return null;
    if ((e.uniteReadyTurn ?? 0) > this.exp.turnCount) return null;
    const hero = this.exp.hero;
    const ok = (p) => p && p !== e && p.hp > 0 && !p.bonding && !(p.stunTurns > 0) && (p.uniteReadyTurn ?? 0) <= this.exp.turnCount
      && chebyshev(p.tx, p.ty, hero.tx, hero.ty) <= U.partnerRange;
    const bonded = partnerReady(e, this.exp.units);
    if (ok(bonded)) return Math.random() < U.chance ? bonded : null;
    const mates = this.exp.units.filter((u) => u.kind === 'enemy' && ok(u) && sharedGroup(e.speciesId, u.speciesId));
    if (!mates.length || Math.random() >= U.groupChance) return null;
    return mates[Math.floor(Math.random() * mates.length)];
  }

  getRequiredClicks() {
    const bound = this.bound;
    const binders = bound.binders;
    const first = binders[0];
    const res = this.eco.resistanceOf(first.attr);
    const softness = bindersSoftness(
      binders.map(({ unit, attr }) => ({ raceId: unit.speciesId, attr })),
      this.B,
      this.p
    );
    const abilityLevel = binders.reduce(
      (sum, b) => sum + getAbilityLevel(this.p, b.unit.speciesId, drainAbilityId(b.attr)),
      0
    ) / binders.length;
    const unite = this.B.escape.uniteCoef[Math.min(binders.length, this.B.escape.uniteCoef.length) - 1];
    const base = calcRequiredClicks({
      unite,
      resCoef: 1 + Math.max(0, -Math.max(res, this.B.resist.floor)) / 100 * 0.5,
      yieldCoef: 1 / (1 - 0.35 * bound.surrenderRate),
      raceCoef: 1 + 0.02 * abilityLevel,
      softEscapeMul: softness.escapeMul,
      isBackBind: bound.isBackBind
    }, this.B);
    // 一時状態（油断・誘惑受容など）と、発症中の蓄積デバフで脱出しにくくなる
    const condMul = this.conditions.mult('escapeNeed') * this.conditions.boost(first.unit.speciesId, 'escape')
      * (bound.formation?.escape ?? 1)
      * Math.max(...binders.map((b) => this.eco.escapeMulFrom(b.unit.speciesId)))   // 贈り物の呪い
      * Math.max(...binders.map((b) => escapeMulFor(this.p, b.unit.speciesId, this.B)))   // 逃げた回数・覚えた逃げ方
      * escapeMulForBound(this, bound)   // 重圧
      * (bound.temptEscapeMul ?? 1);   // 誘惑に乗って拘束に入った
    // デバフ・贈り物・記憶などで増える分は弱める（増えすぎて抜け出せないのを防ぐ）
    const raw = this.buffs.mult('escapeNeed') * condMul;
    const damp = this.B.escape.debuffDamp ?? 1;
    const mul = raw > 1 ? 1 + (raw - 1) * damp : raw;
    return Math.max(1, Math.round(base * mul));
  }

  struggle() {
    const bound = this.bound;
    if (!bound) return false;
    if (this.climax.escapeLocked()) return true;
    if (bound.selfLocked) return true;   // 自分から溺れている間は、もがけない
    bound.idleSec = 0;
    bound.surrenderRate = Math.max(0, bound.surrenderRate - 0.01);
    this.refreshBoundRequirement();
    // 集中力低下などで、もがき1回の効きが落ちる
    bound.escapeProgress = Math.min(bound.requiredClicks, bound.escapeProgress + this.conditions.mult('struggle'));
    this.emit('se', { id: 'tick', tx: this.exp.hero.tx, ty: this.exp.hero.ty });
    this.fx({ type: 'ring', x: this.body(this.exp.hero).x, y: this.body(this.exp.hero).y, r: 36 });
    if (bound.escapeProgress >= bound.requiredClicks) this.escapeBound();
    return true;
  }

  // 拘束で吸われている間も、その子専用の蓄積デバフ（→ 永続段階）が進む
  bindCondGain(unit, skillId, amount) {
    if (!(amount > 0)) return;
    const condId = SKILL_DEFS[skillId]?.cond?.id ?? conditionOfRace(unit.speciesId);
    if (!condId || !CONDITIONS[condId]) return;
    this.handleEvents(this.conditions.gain(condId, amount, { floorKey: this.floorKey() }), unit, skillId);
  }

  // 主人公のEXPを失う。足りなければレベルが下がる
  drainHeroExp(rate) {
    const { B, hs } = this;
    rate *= this.conditions.mult('expTaken');   // 弱点看破などで、経験値が吸われやすくなる
    rate *= 1 + B.habit.levelLeakExpPerStage * (this.p.debuffs.levelLeakHabit?.stage ?? 0);   // レベル漏れ癖
    // 吸われる量は基礎値から（主人公のレベルには比例しない）
    const amount = Math.max(1, Math.round(B.battle.expDrainBase * rate));
    this.runStats();   // 吸われる前のレベルを、このランの最高レベルとして記録しておく
    const res = loseHeroExp(hs, amount, {
      needFn: (lv) => expNeeded(lv, B),
      levelUp: B.battle.levelUp,
      minLevel: B.bound.expDrainMinLevel,
      keepHp: true
    });
    if (res.lost > 0) {
      if (this.harvest) {
        this.harvest.expLost += res.lost;
        this.harvest.levelsLost += res.levelsLost;
      }
      const rs = this.runStats();
      rs.expLost += res.lost;
      this.emit('heroExpDrained', { amount: res.lost, levelsLost: res.levelsLost, level: hs.level, soft: this.drainSoft ?? null });
      // レベル1・経験値0まで吸い尽くされた：吸った子（gainDrainExperience）が分かったところで強制敗北
      if (hs.level <= 1 && hs.exp <= 0 && !this.defeated) this.exhausted = true;
    }
    if (res.levelsLost > 0) {
      // レベル漏れ癖：レベルが下がるたびに溜まる（永続）
      const lk = (this.p.debuffs.levelLeakHabit ??= { count: 0, stage: 0 });
      lk.count += res.levelsLost;
      const lst = Math.min(B.habit.levelLeakMax, Math.floor(lk.count / B.habit.levelLeakPerStage));
      if (lst > lk.stage) {
        lk.stage = lst;
        this.emit('log', 'levelLeakUp', { stage: lst });
        this.deepenDebuff('levelLeak', 'レベル漏れ癖');
      }
      const hb = this.body(this.exp.hero);
      this.fx({
        type: 'damage',
        x: hb.x,
        y: this.head(this.exp.hero).y - 52,
        text: `Lv -${res.levelsLost}`,
        style: 'mp',
        big: true
      });
      this.emit('log', 'levelDown', { level: hs.level });
    }
    return res;
  }

  checkClimaxStart() {
    if (!this.bound || this.climax.isClimax()) return;
    this.climax.tryStart({ bound: true, mp: this.hs.mp });
  }

  // 絶頂中の毎秒処理（ClimaxController.onSecond から）。MPは0なので、EXPが削られ続ける
  climaxSecond({ drainMult, progress }) {
    const { B } = this;
    const bound = this.bound;
    if (!bound) return;
    // 経験値は、拘束役ごとのリズム（climaxPulses）で吸う。ここでは毎秒の倍率を覚えておく
    bound.climaxMult = drainMult;
    bound.climaxProgress = progress;
    // 絶頂中は、その子専用の蓄積デバフがいっそう深く刻まれる
    const showCond = bound.defeatShow ? B.defeatHarvest.bindShow.condMul : 1;
    for (const { unit, skillId } of bound.binders) this.bindCondGain(unit, skillId, B.conditioning.bindGainPerSec * B.conditioning.climaxGainMul * showCond);
    const n = bound.binders.length;
    for (const { unit } of bound.binders) {
      this.emit('se', {
        id: 'climaxPulse',
        tx: unit.tx,
        ty: unit.ty,
        behind: bound.isBackBind,
        gain: 1 / Math.sqrt(n),
        params: { progress }
      });
    }
    for (const { unit, skillId } of bound.binders) this.bindEffect(unit, skillId, true);
    // 拘束役が、絶頂に合わせて囁く（性格で言い方が違う）
    const voice = bound.binders[Math.floor(Math.random() * bound.binders.length)]?.unit;
    if (voice) {
      const hb2 = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb2.x + (Math.random() - 0.5) * 120, y: this.head(this.exp.hero).y - 20 - Math.random() * 50,
        text: climaxVoiceFor(voice.speciesId), color: this.theme(voice).main, size: 24 + 10 * progress, wobble: 0.1, life: 1.2 });
    }
    this.fx({ type: 'shake', power: 0.6 + 0.8 * progress });
    this.emit('drainPulse', { strength: 0.6 });
    this.emit('persist');
  }

  // ClimaxController のイベントに対する、戦闘側の演出
  onClimaxEvent(name, payload = {}) {
    if (name === 'climaxEnd') {
      this.save.currentRun.afterglowTurns = payload.afterglowTurns ?? 0;
    } else if (name === 'afterglowTurn') {
      this.save.currentRun.afterglowTurns = payload.left ?? 0;
    } else if (name === 'afterglowEnd') {
      this.save.currentRun.afterglowTurns = 0;
    }
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (name === 'climaxStart') {
      this.onFinish();
      this.p.stats.climaxCount = (this.p.stats.climaxCount ?? 0) + 1;
      this.runStats().climaxes += 1;
      const lead = this.bound?.binders[0]?.unit;
      if (lead) {
        const line = sceneLineFor(lead.speciesId, 'climaxStart');
        this.speak(lead, line);
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 70, text: line.length > 14 ? 'イけ♡' : line,
          color: this.theme(lead).main, size: 40, wobble: 0.12, life: 1.6 });
      }
      const first = this.bound?.binders[0]?.unit;
      this.flashback?.cancel();
      // 絶頂の音（wav）を、0.5秒ずらして2回重ねる
      for (const delay of this.B.climaxSe.delays) this.emit('se', { id: 'climaxBurst', delay, exact: true });
      this.emit('se', {
        id: 'climaxStart',
        tx: first?.tx ?? hero.tx,
        ty: first?.ty ?? hero.ty,
        behind: this.bound?.isBackBind ?? false
      });
      this.fx({ type: 'shake', power: 1.4 });
      this.fx({ type: 'tint' });
      this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 112, color: '#ff4fa3' });
      this.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hb.y, r: 74, color: '#ff9dcc' });
      this.emit('drainPulse', { strength: 1 });
      if (payload.hpLoss) {
        this.fx({
          type: 'damage',
          delay: 0.2,
          x: hb.x,
          y: this.head(hero).y,
          text: String(payload.hpLoss),
          style: 'hero',
          big: true
        });
      }
      this.emit('log', 'climaxStart', { hpLoss: payload.hpLoss ?? 0 });
      this.climaxStartDrain(payload.count ?? 1);
    } else if (name === 'climaxRelease') {
      const first = this.bound?.binders[0];
      this.emit('se', { id: 'climaxPulse', tx: first?.unit.tx ?? hero.tx, ty: first?.unit.ty ?? hero.ty, gain: 1.15 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 86, color: '#ff4fa3' });
      this.fx({ type: 'hearts', x: hb.x, y: this.head(hero).y, count: 12, size: 1.25 });
      for (const { unit } of this.bound?.binders ?? []) {
        const point = this.body(unit);
        this.fx({ type: 'impact', x: point.x, y: point.y, size: 48 });
      }
    } else if (name === 'climaxExtend') {
      this.emit('se', { id: 'climaxExtend' });
      this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 90, color: '#ff4fa3' });
      this.fx({ type: 'hearts', x: hb.x, y: this.head(hero).y, count: 10, size: 1.2 });
      this.emit('log', 'climaxExtend', { addSec: payload.addSec ?? 0 });
    } else if (name === 'climaxEnd') {
      this.fx({ type: 'sparkle', x: hb.x, y: this.head(hero).y });
      this.emit('log', 'climaxEnd', { turns: payload.afterglowTurns ?? 0 });
    } else if (name === 'afterglowEnd') {
      this.emit('log', 'afterglowEnd', {});
    }
  }

  // 絶頂の瞬間に、まとめて大きく吸い上げる。拘束役が多いほど、絶頂を重ねているほど多い
  climaxStartDrain(count) {
    const { B } = this;
    const bound = this.bound;
    if (!bound?.binders.length) return;
    // 絶頂した：拘束役それぞれの専用の蓄積デバフが、どっと溜まる
    for (const { unit, skillId } of bound.binders) this.bindCondGain(unit, skillId, B.conditioning.climaxStartGain ?? 0);
    if (this.eco.consumeAmulet()) return;   // 身代わりのお守り
    if (Math.random() < B.rpDrain.climaxChance) {
      const thief = bound.binders[Math.floor(Math.random() * bound.binders.length)].unit;
      this.later(1.2, () => this.eco.drainBaseUpgrade(thief));
    }
    const C = B.climax.startDrain;
    const n = bound.binders.length;
    const rate = C.expRate * (1 + C.perBinder * (n - 1)) * (1 + Math.min(C.countCap, C.perCount * (count - 1)))
      * this.buffs.mult('drainTaken') * (bound.choiceDrainMul ?? 1) * perkMulMax(this.p, bound.binders.map((b) => b.unit), 'climaxBurst')
      * unitsLevelDrainMul(bound.binders.map((b) => b.unit), B);
    const res = this.drainHeroExp(rate);
    if (!(res.lost > 0)) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    for (const [i, { unit }] of bound.binders.entries()) {
      const share = res.lost * B.bound.expShareRate * C.shareMul / n;
      this.later(0.25 + i * 0.12, () => this.gainDrainExperience(unit, share));
      const th = this.theme(unit);
      const eb = this.body(unit);
      this.fx({ type: 'flow', delay: 0.2 + i * 0.12, from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: this.head(unit).y + 20 },
        shapes: ['heart', 'dot', 'heart'], colors: ['#b85cff', th.main, '#ffd6ec'], count: 26, size: [5, 10], life: 0.9, spread: 26, glow: true });
      this.fx({ type: 'ring', delay: 0.9 + i * 0.12, x: eb.x, y: eb.y, r: 70, color: th.main, width: 6, alpha: 0.8, life: 0.5 });
    }
    this.fx({ type: 'wash', color: '#9b3dff', alpha: 0.28, mode: 'full', life: 1.3, inSec: 0.15 });
    this.fx({ type: 'burst', delay: 0.1, x: hb.x, y: hy, shapes: ['heart', 'heartLine', 'dot'], colors: ['#b85cff', '#ff4fa3', '#ffd6ec'],
      count: 34, speed: [160, 360], size: [6, 13], life: 1.1, gravity: 80, glow: true });
    this.fx({ type: 'damage', delay: 0.35, x: hb.x, y: hy - 70, text: `EXP -${res.lost}`, style: 'exp', big: true });
    this.emit('se', { id: 'expDrained', delay: 0.2, gain: 1.3 });
    this.emit('se', { id: 'levelDown', delay: 0.55, gain: res.levelsLost > 0 ? 1 : 0.5 });
    this.emit('log', 'climaxStartDrain', { amount: res.lost });
  }

  // MP0 フィニッシュ。拘束技の進化（finish）と、指定技による上位技の永続習得
  onFinish() {
    // 絶頂させた子たちの永続能力が強くなる
    for (const { unit } of this.bound?.binders ?? []) this.growPerkOf(unit);
    if (this.B.conditioning.climaxOnset) {
      for (const { unit } of this.bound?.binders ?? []) {
        const cid = conditionOfRace(unit.speciesId);
        if (cid) this.handleEvents(this.conditions.markOnset(cid, `climax:${this.floorKey()}`), unit, null);
      }
    }
    for (const { unit, skillId } of this.bound?.binders ?? []) {
      const raceId = unit.speciesId;
      this.handleEvents(recordEvoProgress(this.p, raceId, skillId, SKILL_DEFS[skillId], 'finish'), unit, skillId);
      const advanced = ENEMIES_BY_ID[raceId]?.advancedSkill;
      if (!advanced || SKILL_DEFS[advanced]?.advancedFrom !== skillId) continue;
      if (!learnAdvanced(this.p, raceId, advanced)) continue;
      for (const u of this.exp.units) {
        if (u.kind === 'enemy' && u.speciesId === raceId) u.advancedSkillUnlocked = true;
      }
      this.emit('log', 'advancedLearned', { name: unit.name, skill: this.skillLabel(advanced) });
      this.emit('se', { id: 'skillEvolve', tx: unit.tx, ty: unit.ty });
      this.celebrateEnemy(unit, '上位技 習得');
    }
    this.emit('persist');
  }

  // 永続デバフが深まった。画面と永続デバフの欄で知らせる（id は debuffPanel の collectDebuffs と同じ）
  deepenDebuff(id, label) {
    this.emit('debuffDeepen', { id, label });
    this.emit('se', { id: 'debuffDeepen', delay: 0.15 });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#c2006b', alpha: 0.32, mode: 'full', life: 1.4, inSec: 0.25 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 60, text: `「${label}」が刻まれた…`, color: '#ff4fa3', size: 24, life: 1.8, rise: 20 });
    this.fx({ type: 'burst', delay: 0.15, x: hb.x, y: this.head(hero).y - 30, shapes: ['heart', 'heartLine'], colors: ['#c2006b', '#ff4fa3', '#ffd6ec'],
      count: 18, speed: [60, 160], size: [6, 11], life: 1.4, gravity: 160, glow: true });
  }

  // ランの中の記録（敗北の回想に使う）
  runStats() {
    const run = this.save.currentRun;
    run.runStats ??= { expLost: 0, climaxes: 0, peakLevel: 0 };
    run.runStats.peakLevel = Math.max(run.runStats.peakLevel ?? 0, this.hs.level);
    return run.runStats;
  }

  // 演出の合図を少し遅らせる（台詞の順番を作る）。'later' の受け手が無いテストでは、すぐ実行する
  later(sec, fn) {
    if (this.handlers.get('later')?.size) this.emit('later', { sec, fn });
    else fn();
  }

  // 前に負けた敵と再会したとき：勝った記憶で煽ってくる。負けた回数が多いほど強く
  encounterTaunt(u) {
    const gift = this.eco.giftsOf(u.speciesId)[0];
    if (gift) {
      // 自分の贈り物を着けているのに気づく
      this.speak(u, `あっ……わたしの${gift.name.split('の').pop()}、着けてくれてるんだ♡`);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart'], colors: [this.theme(u).main, '#ffd6ec'], count: 10, speed: [40, 120], size: [5, 8], life: 0.9, gravity: -40 });
      return;
    }
    const defeats = this.p.codex?.entries?.[u.speciesId]?.defeats ?? 0;
    if (defeats <= 0) return;
    const C = this.B.encounterTaunt;
    const tier = defeats >= C.tiers[2] ? 2 : defeats >= C.tiers[1] ? 1 : 0;
    const theme = this.theme(u);
    const b = this.body(u);
    const h = this.head(u);
    this.speak(u, familiarLineFor(u.speciesId, tier));
    this.emit('log', 'enemyRemembers', { name: u.name, count: defeats });
    this.fx({ type: 'burst', x: h.x, y: h.y, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow, theme.accent],
      count: 6 + tier * 8, speed: [40, 120 + tier * 60], size: [5, 9 + tier * 2], life: 1.0, gravity: -40, glow: tier > 0 });
    if (tier >= 1) this.fx({ type: 'glyph', x: b.x, y: b.y + 42, style: 'heart', color: theme.main, sub: theme.glow, r: 40 + tier * 12, life: 1.6 });
    if (tier >= 2) this.fx({ type: 'wash', color: theme.main, alpha: 0.18, life: 1.2 });
    this.emit('se', { id: tier >= 1 ? 'temptPrelude' : 'warning', tx: u.tx, ty: u.ty, gain: 0.6 + 0.2 * tier });
  }

  // 敗北の回想に出す内容（finalizeDefeat の中で集める）
  buildDefeatRecap(d, beforeLose) {
    const p = this.p;
    const rs = this.runStats();
    const name = ENEMIES_BY_ID[d.raceId]?.name ?? d.name;
    const hints = [ENEMY_HINTS[d.raceId], GENERAL_HINTS[p.stats.defeatCount % GENERAL_HINTS.length]].filter(Boolean);
    return {
      raceId: d.raceId,
      name,
      skill: DEFEAT_SKILLS[d.skillId]?.name ?? SKILL_STAGES[d.skillId]?.name ?? d.skillId,
      line: sceneLineFor(d.raceId, 'defeat'),
      theme: themeOf(d.raceId),
      expLost: rs.expLost,
      climaxes: rs.climaxes,
      peakLevel: rs.peakLevel,
      level: this.hs.level,
      defeats: p.codex?.entries?.[d.raceId]?.defeats ?? 0,
      loseHabit: { from: beforeLose, to: p.debuffs.loseHabit.byRace[d.raceId] ?? 0 },
      harvest: this.harvest ? { ...this.harvest } : null,
      rpGain: this.lastRpGain ?? 0,
      hints
    };
  }

  // 敵が強くなったときの演出
  celebrateEnemy(unit, text) {
    const theme = this.theme(unit);
    const b = this.body(unit);
    const h = this.head(unit);
    this.fx({ type: 'glyph', x: b.x, y: b.y + 42, style: 'heart', color: theme.main, sub: theme.glow, r: 58, life: 1.8, spin: 2 });
    this.fx({ type: 'burst', x: b.x, y: h.y, shapes: ['heart', 'heart', 'heartLine'], colors: [theme.main, theme.glow, theme.accent], count: 18, speed: [80, 220], size: [5, 10], life: 1.0, gravity: -40, glow: true });
    this.fx({ type: 'ring', x: b.x, y: b.y, r: 80, color: theme.main, width: 6, alpha: 0.7, life: 0.5 });
    this.fx({ type: 'callout', x: b.x, y: h.y - 30, text, color: theme.main, size: 26 });
    this.emit('anim', { unit, tag: 'skill_sexyPose' });
  }

  // 経験値を、すべて吸い尽くされた（レベル1・経験値0）：強制敗北
  exhaustDefeat(enemy) {
    if (this.defeated) return;
    this.exhausted = false;
    const binder = this.bound?.binders.find((b) => b.unit === enemy) ?? this.bound?.binders[0];
    const def = ENEMIES_BY_ID[enemy.speciesId];
    const skillId = binder?.skillId ?? def?.bindSkills?.[0] ?? def?.normalSkill;
    this.defeated = {
      raceId: enemy.speciesId, skillId, attr: binder?.attr ?? this.attrOf(enemy.speciesId), name: enemy.name, exhausted: true,
      binders: (this.bound?.binders ?? []).map((b) => ({ unit: b.unit, raceId: b.unit.speciesId, attr: b.attr, skillId: b.skillId, name: b.unit.name }))
    };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'wash', color: '#3a0030', alpha: 0.5, mode: 'full', life: 2.2, inSec: 0.2 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 120, text: '経験値を、すべて吸い尽くされた……', color: '#b85cff', size: 30, life: 2.4, rise: 10 });
    this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['heart', 'heartLine', 'dot'], colors: ['#b85cff', '#ff4fa3', '#ffd6ec'], count: 40, speed: [80, 260], size: [5, 11], life: 1.3, gravity: 60, glow: true });
    this.emit('se', { id: 'levelDown', gain: 1.2 });
    this.fallSting(1);
    this.emit('log', 'expExhausted', { name: enemy.name });
    this.later(0.5, () => { if (this.exp.units.includes(enemy)) this.speak(enemy, 'あれ……もう、なんにも残ってない♡ ぜーんぶ、わたしのものになっちゃったね'); });
    if (this.bound) {
      this.climax.abort?.();
      this.bound = null;
      this.emit('bindFormation', { formation: null });
      this.emit('boundEnd', { escaped: false, defeated: true });
    }
    this.emit('anim', { unit: hero, tag: 'down' });
    this.emit('persist');
  }

  // 絶頂開始時のHPドレインで倒れたとき
  defeatByClimax() {
    const first = this.bound?.binders[0];
    if (first && !this.defeated) {
      this.defeated = {
        raceId: first.unit.speciesId,
        skillId: first.skillId,
        attr: first.attr,
        name: first.unit.name,
        binders: this.bound.binders.map((b) => ({ unit: b.unit, raceId: b.unit.speciesId, attr: b.attr, skillId: b.skillId, name: b.unit.name }))
      };
      const skillName = DEFEAT_SKILLS[first.skillId]?.name ?? first.skillId;
      this.emit('log', 'heroDefeated', { name: first.unit.name, skill: skillName });
    }
    this.emit('anim', { unit: this.exp.hero, tag: 'down' });
    this.bound = null;
    this.emit('bindFormation', { formation: null });
    this.emit('boundEnd', { escaped: false, defeated: true });
    this.emit('se', { id: 'bindRelease', tx: this.exp.hero.tx, ty: this.exp.hero.ty });
    this.emit('persist');
  }

  // 余韻中の拘束攻撃は自動防御する（敵のターンだけ消費する）
  autoGuardBind(e) {
    this.actedThisTurn = true;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y, r: 60, color: '#96dcff' });
    this.fx({ type: 'sparks', x: hb.x, y: hb.y - 20, color: '#96dcff', count: 8 });
    this.emit('se', { id: 'autoGuard', tx: e.tx, ty: e.ty });
    this.emit('log', 'autoGuard', { name: e.name });
  }

  boundSecond() {
    if (this.bound?.defeatShow) return;
    const bound = this.bound;
    if (!bound) return;
    const wasClimax = this.climax.isClimax();
    this.checkClimaxStart();
    if (!this.bound) return;
    if (wasClimax) return;
    if (this.climax.isClimax()) return;
    bound.elapsed += 1;
    bound.idleSec += 1;
    if (tickPressure(this, bound)) this.refreshBoundRequirement();
    // 拘束中、動けないうちにポーチを漁られる
    if (Math.random() < this.B.itemSnatch.bindChancePerSec) {
      const binder = bound.binders?.[Math.floor(Math.random() * bound.binders.length)]?.unit;
      if (binder) this.eco.snatchAndUse(binder);
    }
    if (bound.idleSec >= this.B.bound.idleSurrenderSec) {
      bound.surrenderRate = Math.min(1, bound.surrenderRate + this.B.bound.surrenderPerIdleSec * perkMulMax(this.p, bound.binders.map((b) => b.unit), 'idleSweet'));
      this.refreshBoundRequirement();
    }
  }

  // 拘束中の吸収パルス。毎フレーム呼ぶ（dtSec はポーズ中 0）。
  // 1回の吸収量は前回からの秒数に比例するので、間隔を変えても毎秒の吸収量は変わらない
  boundUpdate(dtSec) {
    const bound = this.bound;
    if (!bound || !(dtSec > 0)) return;
    bound.blissSec = Math.max(0, (bound.blissSec ?? 0) - dtSec);
    bound.touchCdSec = Math.max(0, (bound.touchCdSec ?? 0) - dtSec);
    if (this.climax.isClimax()) {
      this.climaxPulses(dtSec);
      return;
    }
    // 拘束役ごとに、それぞれのリズムで吸う（自分から押し付けていると、間隔が詰まる）
    const speed = bound.pressing ? this.B.selfPress.pulseRateMul : 1;
    this.updateBoundSpecial(dtSec);
    if (!this.bound) return;
    const R = this.B.softness.rhythm;
    for (const b of [...bound.binders]) {
      const P = this.binderPattern(b);
      // 柔らかい子：吸ったあと、少し遅れて、もう一度小さく吸う（1回ぶんの量を分けるだけ）
      if (b.trickleSec > 0) {
        b.trickleSec -= dtSec * speed;
        if (b.trickleSec <= 0) {
          this.binderPulse(b, { ...P, amountMul: P.amountMul * R.trickleShare, minor: true }, P.everySec);
          if (!this.bound || this.hs.mp <= 0) break;
        }
      }
      if (b.surgeSec > 0) b.surgeSec = Math.max(0, b.surgeSec - dtSec);
      const surge = b.surgeSec > 0 ? this.B.boundSpecial.bindSurgePulseMul : 1;
      b.pulseTimer = (b.pulseTimer ?? Math.max(0, P.everySec - this.B.bound.firstPulseDelaySec)) + dtSec * speed * surge;
      if (b.pulseTimer < P.everySec) continue;
      b.pulseTimer -= P.everySec;
      if (P.trickle) {
        this.binderPulse(b, { ...P, amountMul: P.amountMul * (1 - R.trickleShare) }, P.everySec);
        b.trickleSec = P.everySec * R.trickleAt;
      } else {
        this.binderPulse(b, P, P.everySec);
      }
      if (!this.bound || this.hs.mp <= 0) break;
    }
    this.checkClimaxStart();
  }

// ---- 永続段階 V（虜の刻印） ----
  stage5Of(raceId) {
    const cid = conditionOfRace(raceId);
    return cid && this.conditions.stage(cid) >= 5 ? cid : null;
  }

  // V になった瞬間：大きく刻まれる
  stage5Fx(cid, e) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const src = e && this.exp.units.includes(e) ? e : null;
    const color = src ? this.theme(src).main : CONDITIONS[cid]?.color ?? '#ff4fa3';
    this.fx({ type: 'wash', color, alpha: 0.4, mode: 'full', life: 1.6, inSec: 0.1 });
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 30, style: 'heart', color, sub: '#7a0050', r: 90, life: 2.4, spin: 1 });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 120, text: `虜の刻印「${STAGE5_NAMES[cid] ?? ''}」`, color, size: 28, life: 2.6, rise: 12 });
    this.fx({ type: 'callout', delay: 1.2, x: hb.x, y: this.head(hero).y - 86, text: '（もう、あの子のものになってしまった……）', color: '#ffd6ec', size: 16, life: 2.2 });
    this.emit('se', { id: 'fallSting', gain: 1.1, params: { k: 1 } });
    if (src) this.later(0.8, () => this.speak(src, 'ふふ……これで、ずーっとわたしのもの♡'));
  }

  // 毎ターン：虜の刻印の子が見えていると、MP がその子へ流れ込む
  stage5Turn() {
    const { B, hs } = this;
    if (this.bound || this.defeated || hs.mp <= 0) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || !this.stage5Of(u.speciesId) || !(this.exp.map.isVisible?.(u.tx, u.ty) ?? true)) continue;
      const mp = Math.min(hs.mp, Math.max(1, Math.round(B.battle.mpDrainBase * B.conditioning.stage5.mpLeakRate * lvMul(u.level, B))));
      if (mp <= 0) break;
      hs.mp -= mp;
      const th = this.theme(u);
      this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: this.head(u), shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 8, size: [3, 6], life: 0.9, glow: true });
      this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 26, text: `MP -${mp}`, style: 'mp' });
      this.later(0.6, () => this.gainDrainExperience(u, mp));
    }
  }

  // ---- 拘束中、拘束役がときどき特殊技（射程 1）で追加に吸う ----
  boundSpecialSkillOf(u) {
    const list = (ENEMIES_BY_ID[u.speciesId]?.skills ?? []).filter((sid) => SKILL_DEFS[sid]?.category === 'special'
      && ((this.B.skills[sid]?.mpRate ?? 0) > 0 || (this.B.skills[sid]?.expRate ?? 0) > 0));
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }

  updateBoundSpecial(dtSec) {
    const bound = this.bound;
    const S = this.B.boundSpecial;
    if (!bound || this.climax.isClimax() || this.hs.mp <= 0 || this.encore) return;
    bound.specialGap = Math.max(0, (bound.specialGap ?? S.gapSec * 0.5) - dtSec);
    for (const b of bound.binders) b.specialCd = Math.max(0, (b.specialCd ?? S.cooldownSec * 0.5) - dtSec);
    if (bound.specialGap > 0) return;
    for (const b of bound.binders) {
      if (b.specialCd > 0 || Math.random() >= S.chancePerSec * dtSec) continue;
      const binds = (ENEMIES_BY_ID[b.unit.speciesId]?.bindSkills ?? []).filter((id) => SKILL_DEFS[id]);
      const useBind = binds.length && Math.random() < S.bindShare;
      const sid = useBind ? binds[Math.floor(Math.random() * binds.length)] : this.boundSpecialSkillOf(b.unit);
      if (!sid) continue;
      b.specialCd = S.cooldownSec;
      bound.specialGap = S.gapSec;
      if (useBind) this.boundBindSkill(b, sid);
      else this.boundSpecialAttack(b, sid);
      return;
    }
  }

  boundSpecialAttack(b, sid) {
    const { B, hs, p } = this;
    const S = B.boundSpecial;
    const bound = this.bound;
    const u = b.unit;
    const n = B.skills[sid] ?? {};
    const def = SKILL_DEFS[sid] ?? {};
    const attr = def.attr ?? b.attr;
    const soft = bindersSoftness([{ raceId: u.speciesId, attr: b.attr }], B, p);
    const zero = (n.range ?? 1) > 1;   // 遠距離の技を、抱きついたままゼロ距離で
    const k = (zero ? S.zeroRangeMul : 1) * lvMul(u.level, B) * soft.drainMul * this.bindEscalation(bound) * (bound.choiceDrainMul ?? 1)
      * perkMul(p, u.speciesId, 'sweetSuction') * this.buffs.mult('drainTaken') * this.conditions.mult('drainTaken');
    const mp = Math.min(hs.mp, Math.round(B.battle.mpDrainBase * (n.mpRate ?? 0) * S.mpMul * k * perkMul(p, u.speciesId, 'manaHunger')));
    hs.mp -= mp;
    this.drainSoft = getSoftness(u.speciesId, b.attr, B, p) / 100;
    const res = this.drainHeroExp((n.expRate || (n.mpRate ?? 0) * 0.5) * S.expMul * k * perkMul(p, u.speciesId, 'expHunger'));
    this.drainSoft = null;
    this.gainDrainExperience(u, mp * B.bound.expShareRate + res.lost);
    if (def.cond?.id && CONDITIONS[def.cond.id]) this.handleEvents(this.conditions.gain(def.cond.id, (def.cond.gain ?? 1) * S.condMul, { floorKey: this.floorKey() }), u, sid);
    // 演出：技名・その子の色の渦・主人公からの流れ
    const th = this.theme(u);
    // 技名は、その子のチャームポイントの絵の上に出す
    this.emit('boundSkillShow', { unit: u, title: zero ? `ゼロ距離${this.skillLabel(sid, u)}` : this.skillLabel(sid, u), sub: zero ? 'ゼロ距離で、まともに……♡' : '抱かれたまま……', color: th.main, kind: zero ? 'zero' : 'special' });
    const eb = this.body(u);
    const hb = this.body(this.exp.hero);
    const hy = this.head(this.exp.hero).y;
    this.fx({ type: 'swirl', x: eb.x, y: eb.y - 10, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, th.glow, th.accent], count: 16, r0: 90, r1: 8, turns: 1.3, life: 0.8, size: [5, 9], glow: true });
    this.fx({ type: 'flow', delay: 0.35, from: { x: hb.x, y: hb.y - 10 }, to: this.head(u), shapes: ['heart', 'dot', 'heartLine'], colors: ['#b85cff', th.main, '#ffd6ec'], count: 20, size: [5, 9], life: 0.8, glow: true });
    if (zero) this.zeroRangeFx(u, sid);
    this.emit('se', { id: def.se ?? 'temptPrelude', tx: u.tx, ty: u.ty, params: { variant: `${u.speciesId}:${sid}` } });
    this.emit('drainPulse', { strength: 1, delay: 0.35 });
    this.emit('bindDrainPopup', { unit: u, exp: res.lost, mp, pattern: 'special', pressing: bound.pressing, soft: getSoftness(u.speciesId, b.attr, B, p) / 100 });
    const line = zero ? null : windupLineFor(u.speciesId, sid);
    if (line) this.speak(u, line);
    recordSkillSeen(p, u.speciesId, sid);
    this.emit('log', 'boundSpecial', { name: u.name, skill: this.skillLabel(sid, u), mp, exp: res.lost });
    this.emit('persist');
  }

  // ゼロ距離：顔と顔がくっつくほどの近さで放たれる。主人公の顔のすぐ前で、大きくはじける
  zeroRangeFx(u, sid, { speak = true } = {}) {
    const def = SKILL_DEFS[sid] ?? {};
    const th = this.theme(u);
    const hb = this.body(this.exp.hero);
    const hy = this.head(this.exp.hero).y;
    const shape = def.fx === 'kiss' ? 'lips' : 'heart';
    this.fx({ type: 'wash', color: th.main, alpha: 0.3, mode: 'full', life: 0.8, inSec: 0.05 });
    this.fx({ type: 'burst', delay: 0.15, x: hb.x, y: hy + 6, shapes: [shape, 'heart', 'heartLine'], colors: [th.main, '#ff2d86', '#ffd6ec'], count: 34, speed: [40, 180], size: [8, 16], life: 0.9, gravity: -30, glow: true });
    this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hy + 6, r: 30, color: th.main, width: 6, alpha: 0.9, life: 0.35 });
    this.fx({ type: 'impact', delay: 0.15, x: hb.x, y: hy + 6, size: 54 });
    this.fx({ type: 'shake', delay: 0.15, power: 0.9 });
    if (speak) this.later(0.05, () => this.speak(u, def.fx === 'kiss' ? 'この距離なら、ぜったい外さないよ……ちゅっ♡' : 'この距離なら、避けられないね♡'));
  }

  // 拘束中に、拘束技を重ねてくる：しばらくその子の吸うリズムが速く・深くなり、部位ごとの効果がある
  boundBindSkill(b, sid) {
    const { B, hs, p } = this;
    const S = B.boundSpecial;
    const bound = this.bound;
    const u = b.unit;
    const def = SKILL_DEFS[sid] ?? {};
    const attr = def.attr ?? b.attr;
    const fx = S.bindEffects[attr === 'all' ? 'mouth' : attr] ?? {};
    b.skillId = sid;   // リズムも、その技のものになる
    b.surgeSec = S.bindSurgeSec;
    const th = this.theme(u);
    const lv = lvMul(u.level, B);
    let effect = '';
    if (fx.expRate) {
      this.drainSoft = getSoftness(u.speciesId, b.attr, B, p) / 100;
      const res = this.drainHeroExp(fx.expRate * lv * (bound.choiceDrainMul ?? 1));
      this.drainSoft = null;
      this.gainDrainExperience(u, res.lost);
      this.bindCondGain(u, sid, fx.cond ?? 0);
      this.emit('bindDrainPopup', { unit: u, exp: res.lost, mp: 0, pattern: 'bindSkill', pressing: bound.pressing, soft: this.drainSoft ?? 0.5 });
      effect = '深いキスで、経験値をひと息に';
    } else if (fx.surrender) {
      bound.surrenderRate = Math.min(1, bound.surrenderRate + fx.surrender);
      this.refreshBoundRequirement();
      effect = '沈み込んで、身を任せてしまう';
    } else if (fx.pushback) {
      bound.escapeProgress = Math.max(0, bound.escapeProgress - bound.requiredClicks * fx.pushback);
      effect = '指を絡められて、もがきが戻る';
    } else if (fx.mpRate) {
      const mp = Math.min(hs.mp, Math.round(B.battle.mpDrainBase * fx.mpRate * lv * (bound.choiceDrainMul ?? 1)));
      hs.mp -= mp;
      this.gainDrainExperience(u, mp * B.bound.expShareRate);
      this.emit('bindDrainPopup', { unit: u, exp: 0, mp, pattern: 'bindSkill', pressing: bound.pressing, soft: 0.5 });
      effect = '重みで、MP をまとめて搾られる';
    } else if (fx.escalateSec) {
      bound.elapsed = (bound.elapsed ?? 0) + fx.escalateSec;
      effect = '踏みしだかれて、吸い方が一気に激しく';
    }
    this.emit('boundSkillShow', { unit: u, title: this.skillLabel(sid, u), sub: `${effect}（しばらく速く・深く吸われる）`, color: th.main, kind: 'bind' });
    this.emit('se', { id: def.se ?? 'bind', tx: u.tx, ty: u.ty, params: { variant: `${u.speciesId}:${sid}` } });
    this.bindEffect(u, sid, true);
    this.emit('drainPulse', { strength: 1 });
    const line = sceneLineFor(u.speciesId, 'bind');
    if (line) this.speak(u, line);
    recordSkillSeen(p, u.speciesId, sid);
    this.emit('log', 'boundBindSkill', { name: u.name, skill: this.skillLabel(sid, u), effect });
    this.emit('persist');
  }

  // 拘束役の吸うリズム：拘束技のリズムに、その子のチャームポイントの柔らかさを重ねる
  binderPattern(b) {
    return softRhythm(bindPatternFor(b.skillId, b.attr), getSoftness(b.unit.speciesId, b.attr, this.B, this.p), this.B);
  }

  // 絶頂中も、拘束役ごとのリズムで経験値を吸う（MP は 0 なので経験値だけ）。パルスごとにポップアップ
  climaxPulses(dtSec) {
    const bound = this.bound;
    const { B } = this;
    bound.elapsed = (bound.elapsed ?? 0) + dtSec;   // 絶頂中も、エスカレートは続く
    const mult = bound.climaxMult ?? B.climax.drainMultStart;
    const n = bound.binders.length;
    const speed = bound.pressing ? B.selfPress.pulseRateMul : 1;
    for (const b of [...bound.binders]) {
      const P = this.binderPattern(b);
      b.pulseTimer = (b.pulseTimer ?? 0) + dtSec * speed;
      if (b.pulseTimer < P.everySec) continue;
      b.pulseTimer -= P.everySec;
      const u = b.unit;
      const rate = B.bound.expDrainPerSec * mult * this.buffs.mult('drainTaken') * (bound.choiceDrainMul ?? 1)
        * (P.amountMul ?? 1) * P.everySec / n * ((cti0) => (cti0.tier && cti0.attr === b.attr ? cti0.tier.drainMul : 1))(this.charmTierOf(bound))
        * this.bindEscalation(bound)
        * perkMul(this.p, u.speciesId, 'sweetSuction') * perkMul(this.p, u.speciesId, 'bindEmbrace') * perkMul(this.p, u.speciesId, 'climaxRule') * perkMul(this.p, u.speciesId, 'expHunger')
        * this.selfPress.drainMulFor(u) * weakShareMulFor(this.p, u.speciesId, b.attr, B)
        * lvMul(u.level, B);   // 敵のレベル
      this.drainSoft = P.soft;
      const res = this.drainHeroExp(rate);
      this.drainSoft = null;
      this.gainDrainExperience(u, res.lost * B.bound.expShareRate);
      b.pulseCount = (b.pulseCount ?? 0) + 1;
      const every = Math.max(1, Math.round(1.2 / P.everySec));
      this.bindPatternFx(b, P, b.pulseCount % every === 0);
      if (bound.pressing) this.selfPressPulseFx(b);
      this.emit('bindDrainPopup', { unit: u, exp: res.lost, mp: 0, pattern: P.id, climax: true, pressing: bound.pressing, soft: P.soft });
      this.emit('drainPulse', { strength: Math.min(1, 0.4 + P.everySec / 3) });
      if (!this.bound) return;
    }
  }

  // 全員を一度に吸う（テスト・旧来の呼び出し用）
  boundPulse(durationSec) {
    const bound = this.bound;
    if (!bound) return;
    for (const b of [...bound.binders]) this.binderPulse(b, { id: 'steady', ...BIND_PATTERNS.steady }, durationSec);
  }

  // 拘束しているチャームポイントの種類（拘束役みんなのチャームポイントを合わせる）と、その強化
  // 永続能力を覚えた・強くなった：その子の上に大きく出す
  perkEvents(events, unit) {
    for (const ev of events) {
      const d = PERKS[ev.id];
      if (!d) continue;
      const name = ENEMIES_BY_ID[ev.raceId]?.name ?? ev.raceId;
      const isGift = ev.kind === 'perkGift';
      const isNew = ev.kind === 'perkNew' || isGift;
      const from = ENEMIES_BY_ID[ev.from]?.name ?? ev.from;
      this.emit('log', isGift ? 'perkGift' : isNew ? 'perkNew' : 'perkUp', { name, perk: d.name, level: ev.level, from });
      if (unit && this.exp.units.includes(unit)) {
        const th = this.theme(unit);
        const b = this.body(unit);
        const h = this.head(unit);
        this.fx({ type: 'callout', x: b.x, y: h.y - 60, text: isGift ? `${from}から「${d.name}」${ev.level}段をもらった` : isNew ? `永続能力「${d.name}」を覚えた` : `「${d.name}」${ev.level}段`, color: '#b85cff', size: isNew ? 22 : 18, life: 2.0, rise: 12 });
        this.fx({ type: 'ring', x: b.x, y: b.y + 30, r: 56, squash: 0.45, color: '#b85cff', width: 5, alpha: 0.8, life: 0.8 });
        this.fx({ type: 'burst', x: b.x, y: h.y, shapes: ['star', 'heart'], colors: ['#b85cff', th.main, '#ffffff'], count: isNew ? 22 : 10, speed: [60, 180], size: [5, 9], life: 1.0, gravity: -50, glow: true });
      }
      this.emit('se', { id: isNew ? 'skillEvolve' : 'enemyGrow', gain: isNew ? 1 : 0.7 });
    }
    if (events.length) this.emit('persist');
  }

  // きっかけ（絶頂・ゲームオーバー・絆・誘い・おかわり）で、その子の永続能力が1つ強くなる
  growPerkOf(unit) {
    if (!unit) return;
    this.perkEvents(growPerk(this.p, unit.speciesId, charmAttrsOf(unit.speciesId), this.B), unit);
  }

  // 拘束が長引くほど、吸われる量が増えていく（拘束の経過秒数から）
  bindEscalation(bound = this.bound) {
    if (!bound) return 1;
    const B0 = this.B.bound;
    return Math.min(B0.escalateMax, 1 + B0.escalatePerSec * (bound.elapsed ?? 0));
  }

  // 同じチャームポイント（拘束技の部位）で何人に拘束されているか。いちばん多い部位と、その強化
  charmTierOf(bound = this.bound) {
    if (!bound?.binders.length) return { count: 0, attr: null, tier: null };
    const counts = {};
    for (const b of bound.binders) counts[b.attr] = (counts[b.attr] ?? 0) + 1;
    let attr = null;
    let count = 0;
    for (const [a, n] of Object.entries(counts)) if (n > count) [attr, count] = [a, n];
    const tiers = this.B.charmTiers;
    const base = count >= 2 ? tiers[Math.min(count, tiers.length - 1)] ?? null : null;
    const tier = base ? { ...base, name: sameAttrTierName(attr, count), effect: SAME_ATTR_TIERS[attr]?.effect ?? '' } : null;
    return { count, attr, attrs: attr ? [attr] : [], tier };
  }

  // 重ね責めの、部位ごとの効果（パルスごと）
  sameAttrEffect(b, cti, mpAmount, durationSec) {
    const bound = this.bound;
    const E = this.B.sameAttrEffects[b.attr];
    if (!bound || !E) return;
    const L = cti.tier.level;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    bound.sameAttr = { attr: b.attr, level: L };   // 解放されたあとの効果のために覚えておく
    if (b.attr === 'bust') {
      // 沈み込むたびに甘えが溜まり、満ちると勝手に押し付けてしまう
      bound.bustSink = (bound.bustSink ?? 0) + 1;
      if (bound.bustSink >= Math.max(2, E.sinkPulses - L)) {
        bound.bustSink = 0;
        bound.forcedPressSec = E.forcePressSec * L;
        this.fx({ type: 'callout', x: hb.x, y: hy - 110, text: '（胸にうずもれて……勝手に、押し付けて……）', color: '#ff2d86', size: 20, life: 1.8 });
        this.fallSting(0.6);
      }
    } else if (b.attr === 'hip') {
      // MP ではなく、経験値を搾られる
      const res = this.drainHeroExp(this.B.bound.expDrainPerSec * durationSec * E.expSqueezePerLevel * L * 3);
      if (res.lost > 0) {
        this.gainDrainExperience(b.unit, res.lost);
        this.emit('bindDrainPopup', { unit: b.unit, exp: res.lost, mp: 0, pattern: 'squeeze' });
      }
    }
  }

  // 拘束から解放された：重ね責めの余波（手・尻・足）
  sameAttrAftermath(info) {
    if (!info) return;
    const E = this.B.sameAttrEffects[info.attr];
    if (!E) return;
    const L = info.level;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    if (info.attr === 'hand') {
      this.conditions.addStatus('handLed', E.ledTurnsPerLevel * L);
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 90, text: '（手が……まだ、あの子たちの指を探してる）', color: '#ffb36b', size: 18, life: 2.0 });
    } else if (info.attr === 'hip') {
      this.stunTurns += E.stunPerLevel * L;
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 90, text: '（腰が抜けて、立てない……）', color: '#ff9fd0', size: 18, life: 2.0 });
    } else if (info.attr === 'foot') {
      this.conditions.addStatus('footTamed', E.tamedTurnsPerLevel * L);
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 90, text: '（足が……躾けられてしまった）', color: '#c58bff', size: 18, life: 2.0 });
    }
  }

  // 踏みしだきの躾け：歩くたびに、足がもつれて転ぶ（転ぶと吸われる）。転んだら true
  stumbleCheck() {
    if (!this.conditions.has('footTamed')) return false;
    const E = this.B.sameAttrEffects.foot;
    const lv = this.lastFootTameLevel ?? 1;
    if (Math.random() >= E.stumbleChancePerLevel * lv) return false;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const res = this.drainHeroExp(E.stumbleExpRate * lv);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '（足がもつれて……）', color: '#c58bff', size: 20, life: 1.2 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 30, shapes: ['heart', 'dot'], colors: ['#c58bff', '#ff9fd0'], count: 10, speed: [40, 120], size: [4, 7], life: 0.7 });
    if (res.lost > 0) this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 30, text: `EXP -${res.lost}`, style: 'exp' });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.emit('se', { id: 'bindHeavy', gain: 0.6 });
    this.emit('log', 'stumble', { amount: res.lost });
    return true;
  }

  // 重ね責めのパルス：その部位に、拘束役の色の輪が重なって脈打つ
  sameAttrPulseFx(b, cti) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const yOf = { mouth: hy + 6, bust: hb.y - 16, hand: hb.y + 2, hip: hb.y + 14, foot: hb.y + 36 };
    const y = yOf[b.attr] ?? hb.y;
    const color = ATTRS[b.attr]?.color ?? '#ff2d86';
    this.fx({ type: 'ring', x: hb.x, y, r: 30 + 12 * cti.count, color, width: 5, alpha: 0.85, life: 0.5 });
    this.fx({ type: 'ring', delay: 0.1, x: hb.x, y, r: 50 + 14 * cti.count, color: this.theme(b.unit).main, width: 3, alpha: 0.6, life: 0.6 });
    b.soakFx = (b.soakFx ?? 0) + 1;
    if (b.soakFx % 4 === 1) this.fx({ type: 'callout', x: hb.x + (Math.random() - 0.5) * 60, y: y - 50, text: `${ATTRS[b.attr]?.label}♡×${cti.count}`, color, size: 22, life: 0.9, wobble: 0.1 });
    if (b === this.bound.binders.find((x) => x.attr === b.attr)) this.handleEvents(this.conditions.addStatus('doubleSoaked', cti.tier.soakTurns ?? 4), b.unit, null);
  }

  // 重ね責めが始まった・深くなったとき：名前を大きく出す
  updateCharmTier() {
    const bound = this.bound;
    if (!bound) return;
    const { count, tier, attrs } = this.charmTierOf(bound);
    if (count <= (bound.charmTierCount ?? 0)) {
      bound.charmTierCount = count;
      return;
    }
    bound.charmTierCount = count;
    if (!tier) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const labels = attrs.map((a) => ATTRS[a]?.label).filter(Boolean).join('・');
    const color = ATTRS[attrs[0]]?.color ?? '#ff2d86';
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.35, mode: 'edge', life: 1.4, inSec: 0.05 });
    this.fx({ type: 'flash', color, alpha: 0.35 });
    this.fx({ type: 'shake', power: 0.8 });
    // 名前と効果は、画面上部の紋章（main.js drawSameAttrEmblem）に出す
    // 同じ部位の子たちが、声をそろえる
    const same = bound.binders.filter((x) => x.attr === attrs[0]);
    const chorus = SAME_ATTR_TIERS[attrs[0]]?.chorus ?? [];
    const pick = chorus[Math.floor(Math.random() * chorus.length)] ?? [];
    same.slice(0, 2).forEach((x, i) => this.later(0.4 + 0.9 * i, () => { if (this.bound?.binders.includes(x) && pick[i]) this.speak(x.unit, pick[i]); }));
    this.emit('sameAttrTier', { attr: attrs[0], count: bound.charmTierCount, name: tier.name, effect: tier.effect });
    this.fx({ type: 'speedLines', x: hb.x, y: hb.y - 10, color, count: 70, alpha: 0.55 });
    this.emit('se', { id: 'conditionPermanent', delay: 0.3, gain: 0.9 });
    this.fallSting(0.7);
    this.handleEvents(this.conditions.addStatus('doubleSoaked', tier.soakTurns ?? 4), bound.binders[0].unit, null);
    this.emit('log', 'charmTier', { name: tier.name, attrs: labels, mul: tier.drainMul });
  }

  // 拘束役1人ぶんの吸収。P はリズム（bindPatterns.js）
  binderPulse(b, P, durationSec) {
    const bound = this.bound;
    if (!bound || this.hs.mp <= 0) return;
    const { B, hs } = this;
    const n = bound.binders.length;
    const softness = bindersSoftness([{ raceId: b.unit.speciesId, attr: b.attr }], B, this.p);
    const maids = bound.binders.filter((x) => ENEMIES_BY_ID[x.unit.speciesId]?.maid).length;
    const u = b.unit;
    const ability = getAbilityLevel(this.p, u.speciesId, drainAbilityId(b.attr));
    const lose = this.p.debuffs.loseHabit.byRace[u.speciesId] ?? 0;
    const evolved = isEvolved(this.p, u.speciesId, b.skillId) ? B.skillEvolution.powerMul : 1;
    const cond = this.conditions.boost(u.speciesId, 'drain');
    const formation = bound.formation?.drain(b.attr) ?? 1;
    const bond = (u.bondPower ?? 1) * ((u.bondSkillAttrs ?? []).includes(b.attr) ? (u.bondSkillMul ?? 1) : 1)
      * (b.unite ? B.unite.bindDrainMul : 1)
      * this.eco.drainMulFrom(u.speciesId)   // 贈り物の呪い・貢いだ額
      * drainMulFor(this.p, u.speciesId, B)   // カモ認定
      * bindDrainMulFor(this, b, bound)   // 丁寧な収奪・重圧
      * (maids >= 2 && ENEMIES_BY_ID[u.speciesId]?.maid ? B.memory.maidChorusMul : 1);   // メイドの合唱
    const press = this.selfPress.drainMulFor(u) * weakShareMulFor(this.p, u.speciesId, b.attr, B);   // 自分から押し付けている・教え合った弱点
    const drainMul = (1 + B.battle.drainPerLevel * ability) * (1 + lose * B.habit.loseMpPerStage) * evolved * cond * formation * bond * press;
    const resistance = this.eco.resistanceOf(b.attr);
    const resMul = 1 + Math.max(0, -resistance) / 100;
    // 何人がかりかの倍率は、全体で吸う量にかかる（1人あたりは人数で割る）
    const uniteMul = B.escape.uniteCoef[Math.min(n, B.escape.uniteCoef.length) - 1] / n;
    const backMul = bound.isBackBind ? B.bound.backAbsorb : 1;
    const surrenderMul = 1 + bound.surrenderRate * 0.8;
    const mul = Math.min(B.bound.absorbCap, drainMul * softness.drainMul * resMul * backMul * surrenderMul) * uniteMul;
    const touched = 1 + Math.min(B.boundTouch.stackMax, B.boundTouch.stackPer * (bound.touchCount ?? 0));   // 自分から触れた回数
    const scale = this.climax.drainScale() * this.buffs.mult('drainTaken') * this.conditions.mult('drainTaken') * touched;
    const choiceMul = bound.choiceDrainMul ?? 1;
    const cti = this.charmTierOf(bound);
    const ct = cti.tier && cti.attr === b.attr ? cti.tier : null;   // 同じ部位を重ねて責めている子だけ
    const perkK = perkMul(this.p, u.speciesId, 'sweetSuction') * perkMul(this.p, u.speciesId, 'bindEmbrace')
      * perkMul(this.p, u.speciesId, n >= 2 ? 'crowdFever' : 'monopoly');
    const surgeK = b.surgeSec > 0 ? B.boundSpecial.bindSurgeDrainMul : 1;   // 拘束技を重ねられている
    const k = mul * scale * choiceMul * (P.amountMul ?? 1) * (ct?.drainMul ?? 1) * this.bindEscalation(bound) * perkK * lvMul(u.level, B) * surgeK;
    const amount = Math.min(hs.mp, Math.max(1, Math.round(B.bound.mpPerSec * durationSec * k * perkMul(this.p, u.speciesId, 'manaHunger'))));
    hs.mp -= amount;
    this.eco.wearGear([b]);   // その部位の装備が溶かされていく
    const expMul = (SKILL_DEFS[b.skillId]?.bindExpMul ?? 1) * bindExpMulFor(this, b, bound);
    this.drainSoft = P.soft ?? null;
    const res = this.drainHeroExp(B.bound.expDrainPerSec * durationSec * k * expMul * perkMul(this.p, u.speciesId, 'expHunger'));
    this.drainSoft = null;
    this.gainDrainExperience(u, amount * B.bound.expShareRate);
    this.bindCondGain(u, b.skillId, B.conditioning.bindGainPerSec * durationSec * (ct?.condMul ?? 1));
    if (ct?.surrenderPerSec) bound.surrenderRate = Math.min(1, bound.surrenderRate + ct.surrenderPerSec * durationSec);
    if (ct) {
      this.sameAttrPulseFx(b, cti);
      this.sameAttrEffect(b, cti, amount, durationSec);
    }
    if (ct?.resistErodeChance && Math.random() < ct.resistErodeChance * durationSec) {
      // 重ね責め：その部位の耐性が、少しずつ削れていく（永続）
      const a = b.attr;
      if (this.p.resistances[a] !== undefined) {
        const cur = this.p.resistances[a];
        this.p.resistances[a] = Math.max(B.resist.floor, cur - 1);
        if (this.p.resistances[a] !== cur) this.emit('log', 'resistDown', { attr: ATTRS[a]?.label ?? a, from: cur, to: this.p.resistances[a] });
      }
    }
    const abilityId = drainAbilityId(b.attr);
    if (!P.minor) b.pulseCount = (b.pulseCount ?? 0) + 1;
    // 遅いリズムの1回は大きく、速いリズムはときどき（演出と記録が多すぎないように）。追加の小さな吸収は控えめに
    const every = Math.max(1, Math.round(1.2 / P.everySec));
    const major = !P.minor && b.pulseCount % every === 0;
    if (major && abilityId) this.abilityEvents(addAbilityProgress(this.p, u.speciesId, abilityId, B, { pts: 1, grownThisBattle: this.grown }));
    this.bindPatternFx(b, P, major);
    if (bound.pressing) this.selfPressPulseFx(b);
    if (major) {
      // 耳をふさがれている間も、拘束役の音だけは耳元ではっきり聞こえる
      this.emit('se', { id: SKILL_DEFS[b.skillId].se, tx: u.tx, ty: u.ty, behind: bound.isBackBind, clear: (bound.formation?.muffle ?? 0) > 0, params: { variant: `${u.speciesId}:${b.skillId}` } });
      this.bindEffect(u, b.skillId, true);
      if (maids >= 2 && b === bound.binders[0]) this.maidChorus(bound);
    }
    // 吸われた経験値のポップアップ：パルスごとに、すべて出す
    this.emit('bindDrainPopup', { unit: u, exp: res.lost, mp: amount, pattern: P.id, pressing: bound.pressing, soft: P.soft });
    // 記録はまとめて（3 秒ごと）
    b.logMp = (b.logMp ?? 0) + amount;
    b.logSec = (b.logSec ?? 0) + durationSec;
    if (b.logSec >= 3) {
      const skillName = DEFEAT_SKILLS[b.skillId]?.name ?? b.skillId;
      this.emit('log', 'heroDrained', { name: u.name, skill: skillName, amount: b.logMp });
      b.logMp = 0;
      b.logSec = 0;
    }
    if (hs.mp === 0) this.emit('log', 'mpEmpty', {});
    this.emit('drainPulse', { strength: Math.min(1, 0.35 + durationSec / 3) });
    if (!bound.lowMpSaid && hs.mp > 0 && hs.mp / hs.maxMp < B.boundTouch.lowMpWhisperRatio) {
      bound.lowMpSaid = true;
      this.speak(u, sceneLineFor(u.speciesId, 'lowMp'));
    }
    if (bound.blissSec > 0 && major) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: ['#ff4fa3', '#ffd6ec', '#ff9fd0'],
        count: 10, speed: [80, 200], size: [6, 11], life: 0.9, gravity: -60, glow: true });
    }
    this.emit('persist');
  }

  // 背後から：画面のふちが暗いピンクに沈み、背中側から影が覆いかぶさる。体勢を崩され、次は拘束が来やすい
  backAttackFx(e, skillId, attr) {
    const { B } = this;
    const BA = B.backAttack;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    const eb = this.body(e);
    this.fx({ type: 'wash', color: '#7a0050', alpha: 0.38, mode: 'edge', life: 1.0, inSec: 0.04 });
    this.fx({ type: 'flash', color: th.main, alpha: 0.3 });
    this.fx({ type: 'shake', power: 0.9 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 96, text: '背後から……！', color: '#ff2d86', size: 30, life: 1.4, rise: 8 });
    this.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 20 }, to: { x: hb.x, y: hb.y - 20 }, shapes: ['ribbon', 'heart', 'heartLine'], colors: [th.main, '#7a0050', '#ffd6ec'], count: 18, size: [5, 10], life: 0.5, glow: true });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 10, shapes: ['heartLine', 'heart'], colors: [th.main, '#7a0050'], count: 16, r0: 90, r1: 12, turns: -1.2, life: 0.8, size: [5, 9], glow: true });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.emit('se', { id: 'backAttack', tx: e.tx, ty: e.ty });
    this.emit('log', 'backAttack', { name: e.name, skill: this.skillLabel(skillId, e) });
    this.handleEvents(this.conditions.addStatus('offBalance', BA.offBalanceTurns), e, null);
    const crit = Math.random() < BA.flashbackChance * softCrit(e.speciesId, attr, B, this.p).chanceMul * perkMul(this.p, e.speciesId, 'suctionSkin') && this.requestFlashback('strong', e, attr, `back:${skillId}:${this.exp.turnCount}`);
    // 体勢を崩したところへ、続けて拘束しにくる
    if (Math.random() < BA.comboBindChance) {
      const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
      if (bindId) e.comboNext = bindId;
    }
    const lines = ['だーれだ♡ ……ふふ、後ろ、がら空きだよ？', '後ろから、ぎゅーってされるの好きでしょ？', 'ほら、振り向けないね……♡'];
    this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, lines[Math.floor(Math.random() * lines.length)]); });
    return crit;
  }

  // クリティカル（フラッシュバックが出た技）：その技がぐっと深く刺さる
  criticalFx(e, skillId) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 140, text: 'クリティカル♡', color: '#ff2d86', size: 34, life: 1.6, rise: 12, wobble: 0.06 });
    this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y - 10, r: 120, color: th.main, width: 8, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'burst', delay: 0.15, x: hb.x, y: hy, shapes: ['heart', 'heart', 'star'], colors: ['#ff2d86', th.main, '#ffffff'], count: 28, speed: [120, 300], size: [6, 12], life: 1.0, glow: true });
    this.fx({ type: 'speedLines', x: hb.x, y: hb.y - 10, color: th.main, count: 50, alpha: 0.5 });
    this.emit('log', 'critical', { name: e.name, skill: this.skillLabel(skillId, e) });
  }

  // 自分から押し付けている間の、パルスごとの演出：主人公から拘束役へ身体ごと押し付け、ハートがあふれる
  selfPressPulseFx(b) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const u = b.unit;
    const th = this.theme(u);
    const locked = this.bound?.selfLocked;
    this.fx({ type: 'wash', color: '#ff2d86', alpha: locked ? 0.22 : 0.15, mode: 'edge', life: 0.45, inSec: 0.03 });
    this.fx({ type: 'shake', power: locked ? 0.45 : 0.32 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 14 }, to: { x: this.body(u).x, y: this.head(u).y + 14 }, shapes: ['heart', 'heart', 'heartLine'], colors: ['#ff2d86', th.main, '#ffd6ec'], count: locked ? 10 : 7, size: [5, 9], life: 0.5, glow: true });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 36, color: '#ff4fa3', width: 4, alpha: 0.75, life: 0.35 });
    b.pressFx = (b.pressFx ?? 0) + 1;
    if (b.pressFx % 3 === 1) {
      const words = locked ? ['もっと……♡', 'ぎゅうっ♡', '離れたくない……'] : ['ぎゅっ♡', 'むぎゅ……', '自分から……♡'];
      this.fx({ type: 'callout', x: hb.x + (Math.random() - 0.5) * 70, y: hy - 40, text: words[Math.floor(Math.random() * words.length)], color: '#ff2d86', size: 22, life: 0.8, wobble: 0.1 });
    }
    this.emit('se', { id: 'pafuDrain', gain: 0.6 });
    this.emit('selfPressPulse', { unit: u });
  }

  // リズムごとの演出：吸い付く・押しつぶす・なでる・ずしっとのしかかる・小刻みに震わせる
  bindPatternFx(b, P, major) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const u = b.unit;
    const th = this.theme(u);
    const ey = this.head(u).y;
    const yOf = { mouth: hy + 6, bust: hb.y - 16, hand: hb.y + 2, hip: hb.y + 14, foot: hb.y + 36 };
    const y = yOf[b.attr] ?? hb.y;
    const label = (text, size = 18) => this.fx({ type: 'callout', x: hb.x + (Math.random() - 0.5) * 60, y: y - 40, text, color: th.main, size, life: 0.9, wobble: 0.08 });
    switch (P.id) {
      case 'vacuum':
        this.fx({ type: 'flow', from: { x: hb.x, y: hy + 4 }, to: { x: this.body(u).x, y: ey + 8 }, shapes: ['heart', 'dot'], colors: [th.main, '#b85cff', '#ffd6ec'], count: 3, size: [3, 6], life: 0.45, glow: true });
        if (major) {
          this.fx({ type: 'ring', x: hb.x, y: hy + 6, r: 22, color: th.main, width: 3, alpha: 0.6, life: 0.35 });
          if (b.pulseCount % 6 === 0) label(P.label, 16);
        }
        if (b.pulseCount % 3 === 0) this.emit('se', { id: 'bindSuck', tx: u.tx, ty: u.ty, gain: 0.55 });
        break;
      case 'rhythm':
        // 電気あんま：一定間隔で小刻みに震わせる
        this.fx({ type: 'shake', power: 0.18 });
        this.fx({ type: 'burst', x: hb.x, y, shapes: ['dot', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 6, speed: [120, 220], size: [2, 4], life: 0.25 });
        this.emit('se', { id: 'bindBuzz', tx: u.tx, ty: u.ty, gain: 0.6 });
        if (b.pulseCount % 5 === 0) label(P.label, 16);
        break;
      case 'heavy':
      case 'stomp':
        this.fx({ type: 'shake', power: P.id === 'heavy' ? 0.85 : 0.6 });
        this.fx({ type: 'ring', x: hb.x, y, r: 48, squash: 0.5, color: th.main, width: 6, alpha: 0.8, life: 0.55 });
        this.fx({ type: 'burst', x: hb.x, y, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, '#b85cff', '#ffd6ec'], count: 16, speed: [80, 200], size: [6, 11], life: 0.9, glow: true });
        this.emit('se', { id: 'bindHeavy', tx: u.tx, ty: u.ty, gain: P.id === 'heavy' ? 1 : 0.8 });
        label(P.label, 24);
        break;
      case 'squeeze':
      case 'smother':
        this.fx({ type: 'ring', x: hb.x, y, r: 40, squash: 0.75, color: th.main, width: 5, alpha: 0.7, life: 0.7 });
        this.fx({ type: 'burst', x: hb.x, y, shapes: ['heart', 'bubble'], colors: [th.main, '#ffd6ec'], count: 10, speed: [40, 120], size: [5, 9], life: 1.0, gravity: -40 });
        this.emit('se', { id: 'pafuDrain', tx: u.tx, ty: u.ty, gain: 0.8 });
        label(P.label, 20);
        break;
      case 'grind':
        this.fx({ type: 'ring', x: hb.x, y, r: 30, squash: 0.5, color: th.main, width: 4, alpha: 0.6, life: 0.5 });
        this.emit('se', { id: 'rub', tx: u.tx, ty: u.ty, gain: 0.8 });
        label(P.label, 18);
        break;
      case 'stroke':
        this.fx({ type: 'flow', from: { x: hb.x - 30, y: hy }, to: { x: hb.x + 30, y: hb.y + 20 }, shapes: ['heartLine', 'dot'], colors: [th.main, '#ffd6ec'], count: 6, size: [3, 6], life: 0.5 });
        this.emit('se', { id: 'stroke', tx: u.tx, ty: u.ty, gain: 0.7 });
        if (major) label(P.label, 16);
        break;
      default:
        break;
    }
  }

  // ---- 拘束中に、拘束役のチャームポイントへ触れる ----
  // 自分から触れてしまう（デメリットしかない）。背後から抱きついている子には、手が届かない
  /** 手が届くか（背後から抱きついている子には届かない） */
  boundTouchReachable(unit) {
    const bound = this.bound;
    if (!bound || this.defeated || this.encore) return false;
    const b = bound.binders.find((x) => x.unit === unit);
    if (!b) return false;
    const hero = this.exp.hero;
    const behind = (unit.tx - hero.tx) * hero.dir.dx + (unit.ty - hero.ty) * hero.dir.dy < 0;
    return !(behind || (bound.isBackBind && bound.binders[0] === b));
  }

  canBoundTouch(unit) {
    return this.boundTouchReachable(unit) && (this.bound.touchCdSec ?? 0) <= 0;
  }

  boundTouch(unit) {
    if (!this.canBoundTouch(unit)) return false;
    const { B, p, hs } = this;
    const T = B.boundTouch;
    const bound = this.bound;
    const b = bound.binders.find((x) => x.unit === unit);
    const attr = b.attr === 'all' ? this.attrOf(unit.speciesId) : b.attr;
    const label = ATTRS[attr]?.label ?? '';
    bound.touchCdSec = T.cooldownSec;
    bound.touchCount = (bound.touchCount ?? 0) + 1;
    bound.blissSec = T.blissSec;
    const n = bound.touchCount;
    // 柔らかいほど・触れるほど・唇を重ねられているほど、深く吸われる
    const soft = bindersSoftness([{ raceId: unit.speciesId, attr }], B, p);
    const lips = this.charmTierOf(bound);
    const lipsMul = lips.tier && lips.attr === 'mouth' ? 1 + B.sameAttrEffects.mouth.touchDrainPerLevel * lips.tier.level : 1;
    let mul = soft.drainMul * lvMul(unit.level, B) * perkMul(p, unit.speciesId, 'touchLure') * lipsMul * (1 + T.chainPer * Math.min(T.chainMax, n - 1));
    const crit = Math.random() < T.critChance * softCrit(unit.speciesId, attr, B, p).chanceMul * perkMul(p, unit.speciesId, 'suctionSkin')
      && this.requestFlashback('touch', unit, attr, `boundTouch:${attr}:${n}`);
    if (crit) mul *= B.critical.touchMul ?? 1.5;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(unit);
    // 吸われる
    const mp = Math.min(hs.mp, Math.round(B.battle.mpDrainBase * T.mpRate * mul));
    hs.mp -= mp;
    this.drainSoft = getSoftness(unit.speciesId, attr, B, p) / 100;
    const res = this.drainHeroExp(T.expRate * mul);
    this.later(0.4, () => this.gainDrainExperience(unit, mp + res.lost * 2));
    this.emit('bindDrainPopup', { unit, exp: res.lost, mp, pressing: true, soft: this.drainSoft });
    this.drainSoft = null;
    // 脱出が遠のき、身を任せていく
    bound.escapeProgress = Math.max(0, bound.escapeProgress - bound.requiredClicks * T.pushback);
    bound.surrenderRate = Math.min(1, bound.surrenderRate + T.surrender);
    this.refreshBoundRequirement();
    // その子の蓄積デバフ・その部位の耐性・接触癖
    this.bindCondGain(unit, b.skillId, T.condGain * mul);
    if (p.resistances[attr] !== undefined) {
      const cur = p.resistances[attr];
      const next = Math.max(B.resist.floor, cur - T.resistDrop);
      p.resistances[attr] = next;
      if (next !== cur) this.emit('log', 'resistDown', { attr: label, from: cur, to: next });
    }
    const th2 = p.debuffs.touchHabit;
    th2.count += 1;
    const stage = Math.min(B.habit.touchMax, Math.floor(th2.count / B.habit.touchPerStage));
    if (stage > th2.stage) {
      th2.stage = stage;
      this.emit('log', 'touchHabitUp', { stage });
      this.deepenDebuff('touch', '接触の記憶');
    }
    if (Math.random() < T.loseChance) {
      const byRace = p.debuffs.loseHabit.byRace;
      const before = byRace[unit.speciesId] ?? 0;
      if (before < B.habit.loseMax) {
        byRace[unit.speciesId] = before + 1;
        this.emit('log', 'loseHabitUp', { name: unit.name, stage: before + 1 });
      }
    }
    p.stats.requestAcceptCount = (p.stats.requestAcceptCount ?? 0) + 1;   // 堕ち度：自分から求めた
    this.rememberYield(unit);
    this.eco.rollGift(unit, attr, 'request');
    if (Math.random() < T.perkGrowChance) this.growPerkOf(unit);
    // 演出
    this.fallSting(0.6 + 0.1 * Math.min(4, n));
    this.emit('se', { id: 'heartPop', tx: unit.tx, ty: unit.ty });
    this.emit('se', { id: 'temptAccept', gain: 0.7 });
    this.emit('selfPressPulse', {});
    this.emit('drainPulse', { strength: 1 });
    this.fx({ type: 'wash', color: th.main, alpha: 0.22 + (crit ? 0.15 : 0), mode: 'full', life: 1.0 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, th.glow, '#ff2d86'], count: 18 + 4 * Math.min(4, n), speed: [100, 260], size: [6, 12], life: 1.0, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: hy - 70, text: n > 1 ? `（また、${label}に……触れてしまった ×${n}）` : `（${unit.name}の${label}に……触れてしまった）`, color: th.main, size: 20, life: 1.6 });
    if (crit) this.criticalFx(unit, b.skillId);
    const lines = BOUND_TOUCH_LINES[attr] ?? BOUND_TOUCH_LINES.bust;
    this.later(0.3, () => this.speak(unit, lines[Math.min(lines.length - 1, n - 1)]));
    this.emit('log', 'boundTouched', { name: unit.name, attr: label, n });
    this.emit('persist');
    return true;
  }

  gainDrainExperience(enemy, amount) {
    if (this.exhausted && !this.defeated && enemy) this.exhaustDefeat(enemy);
    if (!(amount > 0)) return;
    // この拘束で、それぞれの子が吸い取った量（おかわりの誘いで見せびらかす）
    if (this.bound?.binders.some((b) => b.unit === enemy)) {
      this.bound.taken ??= new Map();
      this.bound.taken.set(enemy, (this.bound.taken.get(enemy) ?? 0) + amount);
    }
    // 吸われた経験値の行き先（種族ごとの累計。図鑑・オーラ）
    this.p.drainedBy ??= {};
    this.p.drainedBy[enemy.speciesId] = (this.p.drainedBy[enemy.speciesId] ?? 0) + amount;
    const absorbedExp = amount * (this.B.enemy.absorbExpMultiplier ?? 1) * perkMul(this.p, enemy.speciesId, 'greedyGrowth');
    enemy.exp += absorbedExp;
    this.emit('enemyExperience', { enemy, amount: absorbedExp });
    // 一気に何レベルも上がっても、演出とログは1回にまとめる
    let gained = 0;
    const raceId = enemy.speciesId;
    while (enemy.exp >= enemyExpNeeded(enemy.level + gained, this.B)) {
      enemy.exp -= enemyExpNeeded(enemy.level + gained, this.B);
      gained += 1;
    }
    if (gained > 0) {
      this.p.enemyLevels[raceId] = (this.p.enemyLevels[raceId] ?? 0) + gained;
      // 累計で上がったレベル：50 ごとに枠がひらき、永続能力を覚える（ゲームをまたいで残る）
      this.perkEvents(addLifetimeLevels(this.p, raceId, gained, charmAttrsOf(raceId), this.B), enemy);
      const raceUnits = this.exp.units.filter((unit) => unit.kind === 'enemy' && unit.speciesId === raceId);
      if (!raceUnits.includes(enemy)) raceUnits.push(enemy);
      for (const unit of raceUnits) {
        unit.level += gained;
        unit.maxHp += this.B.enemy.hpPerLevel * gained;
        unit.hp = Math.min(unit.maxHp, unit.hp + this.B.enemy.hpPerLevel * gained);
        if (!this.exp.units.includes(unit)) continue;
        this.emit('anim', { unit, tag: 'skill_sexyPose' });
        const pos = this.body(unit);
        const th = this.theme(unit);
        const big = Math.min(3, gained);
        this.fx({ type: 'burst', x: pos.x, y: this.head(unit).y, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow, th.accent], count: 10 + 6 * big, speed: [60, 140 + 30 * big], size: [5, 8 + big], life: 0.9, gravity: -50, glow: true });
        this.fx({ type: 'ring', x: pos.x, y: pos.y + 40, r: 50 + 8 * big, squash: 0.45, color: th.main, width: 5, alpha: 0.7, life: 0.5 });
        this.fx({ type: 'callout', x: pos.x, y: this.head(unit).y - 34, text: gained > 1 ? `Lv UP×${gained}♡` : 'Lv UP♡', color: th.main, size: 30 + 4 * big, life: 1.6, rise: 16, wobble: 0.06 });
      }
      // レベルが上がっただけのログは流さない（ポップアップで見せる）。永続能力など、レベルに関わる出来事のログは別に流れる
    }
    if (!enemy.advancedSkill || enemy.advancedSkillUnlocked) return;
    enemy.drainExp += amount;
    if (enemy.drainExp < this.B.enemy.specialUnlockDrain) return;
    enemy.drainExp = this.B.enemy.specialUnlockDrain;
    enemy.advancedSkillUnlocked = true;
    const skillName = DEFEAT_SKILLS[enemy.advancedSkill]?.name ?? enemy.advancedSkill;
    this.emit('log', 'enemySkillLearn', { name: enemy.name, skill: skillName });
    this.emit('anim', { unit: enemy, tag: 'skill_sexyPose' });
    this.fx({ type: 'sparkle', x: this.body(enemy).x, y: this.head(enemy).y });
  }

  escapeBound(reason = 'escape') {
    const bound = this.bound;
    if (!bound) return;
    if (bound.defeatShow) {
      if (reason === 'climax') this.endDefeatShow();
      return;
    }
    const byClimax = reason === 'climax';
    if (!byClimax && this.climax.escapeLocked()) return;
    if (!byClimax && bound.selfLocked) return;   // 絶頂するまで、離れられない
    const hero = this.exp.hero;
    for (const { unit } of bound.binders) {
      const dx = Math.sign(unit.tx - hero.tx);
      const dy = Math.sign(unit.ty - hero.ty);
      const x = unit.tx + dx;
      const y = unit.ty + dy;
      if (this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y)) unit.moveTo(x, y);
      unit.setDir(hero.tx - unit.tx, hero.ty - unit.ty);   // 離れても、こちらを向いたまま
      unit.bindImmune = true;
    }
    if (!byClimax) {
      this.showOffPriority = true;   // 抜け出したら、次は見せつけ
      const tax = Math.min(...bound.binders.map((b) => perkMul(this.p, b.unit.speciesId, 'escapeTax')));
      if (!bound.noEscapeMp) this.hs.mp = Math.min(this.hs.maxMp, this.hs.mp + Math.round(this.B.bound.escapeRecoverMp * Math.max(0.2, tax)));
    }
    if (!byClimax) {
      for (const { unit } of bound.binders) {
        const key = unit.speciesId === 'yandereGirl' ? 'escapes' : unit.speciesId === 'jiangshiGirl' ? 'learn' : null;
        if (key && remember(this.p, unit.speciesId, key, this.B)) {
          this.later(0.3, () => this.speak(unit, key === 'escapes' ? '……逃げたね。覚えたよ' : 'その逃げ方、おぼえちゃった♡'));
          this.emit('log', key === 'escapes' ? 'memoryEscape' : 'memoryLearn', { name: unit.name });
        }
      }
    }
    this.escapeInvulnTurns = 1;
    const aftermath = bound.sameAttr;
    if (aftermath?.attr === 'foot') this.lastFootTameLevel = aftermath.level;
    this.bound = null;
    this.sameAttrAftermath(aftermath);
    for (const [id, def] of Object.entries(STATUSES)) if (def.consumeOnBind) this.conditions.consume(id);
    this.emit('bindFormation', { formation: null });
    this.emit('anim', { unit: hero, tag: 'idle' });
    this.emit('boundEnd', { escaped: true, reason: byClimax ? 'climax' : 'escape' });
    // 拘束が解けたあとの順番：おかわりの誘い → 見せつけ → ほかの行動
    if (byClimax && !this.defeated && Math.random() < this.encoreChance(bound.binders.map((b) => b.unit))) this.startEncore(bound.binders.map((b) => b.unit), bound);
    else if (!this.defeated) this.showOffPriority = true;
    this.emit('se', { id: 'bindRelease', tx: hero.tx, ty: hero.ty });
    this.emit('persist');
  }

  boundTurnElapsed() {
    this.exp.refresh();
    this.exp.turnCount += 1;
  }

  // 技名。進化済みの技は「・改」が付く
  skillLabel(skillId, unit = null) {
    const name = DEFEAT_SKILLS[skillId]?.name ?? SKILL_STAGES[skillId]?.name ?? skillId;
    return unit && isEvolved(this.p, unit.speciesId, skillId) ? `${name}・改` : name;
  }

  shouldBanner(def, rawStage) {
    return rawStage?.banner ?? this.B.stage.bannerCategories.includes(def.category);
  }

  emitSkillName(e, skillId, holdSec) {
    const def = SKILL_DEFS[skillId];
    if (!def || !this.shouldBanner(def, SKILL_STAGES[skillId])) return;
    if (def.ultimate) {
      this.emit('skillName', { key: skillId, title: this.skillLabel(skillId, e), sub: e.name, attr: def.attr, color: this.theme(e).main, holdSec: Math.max(holdSec, 3.4), ultimate: true, raceId: e.speciesId });
      return;
    }
    this.emit('skillName', {
      key: skillId,
      title: this.skillLabel(skillId, e),
      sub: e.name,
      attr: def.attr ?? this.attrOf(e.speciesId),
      color: this.theme(e).main,
      holdSec
    });
  }

  stageContext(perf, index, progress, losses) {
    const { e, def, attr } = perf.payload;
    const hero = this.exp.hero;
    return {
      hero: { body: this.body(hero), head: this.head(hero) },
      enemy: { body: this.body(e), head: this.head(e) },
      dir: { dx: Math.sign(e.tx - hero.tx), dy: Math.sign(e.ty - hero.ty) },
      def, attr, index, count: perf.stage.hits.count, progress,
      theme: this.theme(e),
      ...losses
    };
  }

  runCues(perf, at, index, losses = { hpLoss: 0, mpLoss: 0, expLost: 0 }) {
    const { e, def } = perf.payload;
    const { stage } = perf;
    const count = stage.hits.count;
    const progress = at === 'start' ? 0 : at === 'end' ? 1 : count > 1 ? index / (count - 1) : 0;
    const context = this.stageContext(perf, index, progress, losses);
    const flags = perf.payload.flags ?? {};
    for (const cue of cuesFor(stage.fx, at, index, count)) {
      if (!this.cueAllowed(cue, flags)) continue;
      const build = STAGE_FX[cue.id];
      if (!build) {
        console.warn(`Unknown skill stage effect: ${cue.id}`);
        continue;
      }
      for (const fx of build({ ...context, opts: cue })) {
        this.fx({ ...fx, delay: (fx.delay ?? 0) + (cue.delay ?? 0) });
      }
    }
    for (const cue of cuesFor(stage.se, at, index, count)) {
      if (!this.cueAllowed(cue, flags)) continue;
      const id = cue.id === '$skill' ? def.se : cue.id;
      if (!id) continue;
      const from = cue.gain ?? 1;
      const to = cue.gainEnd ?? from;
      this.emit('se', {
        id, tx: e.tx, ty: e.ty,
        gain: from + (to - from) * progress,
        delay: cue.delay ?? 0,
        // 技ごとの音の個性（同じ SE でも、敵と技で音色が変わる）
        params: { progress, variant: `${e.speciesId}:${perf.payload.skillId ?? ''}` }
      });
    }
  }

  onStageStart(perf) {
    if (perf.payload.prelude) {
      this.startChoicePrelude(perf.payload);
      return;
    }
    const { e, skillId, def, attr, ctx, skillName, windupOnly } = perf.payload;
    const { stage } = perf;
    if (!windupOnly && perf.payload.flags?.rangedAccept) this.rangedAcceptIntro(e, perf.payload.flags.timeout);
    // キス攻撃：録音したキス・バキュームの音（終わりでフェード）
    const kissKind = windupOnly || perf.payload.blocked ? null : kissKindOf(skillId);
    if (kissKind) this.emit('kissSound', { phase: 'start', perf, kind: kissKind, unit: e });
    if (!windupOnly) {
      const hero = this.exp.hero;
      const motion = def.category === 'attack'
        ? attackTag(hero.tx - e.tx, hero.ty - e.ty)
        : def.category === 'bind'
          ? bindTag(hero.tx - e.tx, hero.ty - e.ty)
          : def.motion ?? 'skill_sexyPose';
      this.emit('anim', { unit: e, tag: motion });
      if (skillId === ctx?.rememberedSkillId) this.emit('log', 'rememberUse', { name: e.name, skill: skillName });
    }
    if (stage.flashSec > 0) {
      const b = this.body(e);
      this.emit('skillFlash', { x: b.x, y: b.y, attr, color: this.theme(e).main, sec: stage.flashSec });
      if (this.save.settings.flashback !== 'off') this.emit('se', { id: 'skillFlash', tx: e.tx, ty: e.ty });
    }
    if (windupOnly) return;
    if (def.category === 'special' && !ctx?.choiceResolved) {
      this.speak(e, speechFor(e.speciesId, attr, skillId));
    }
    if (this.shouldBanner(def, SKILL_STAGES[skillId])) {
      this.emit('skillName', {
        key: skillId,
        title: skillName,
        sub: e.name,
        attr,
        color: this.theme(e).main,
        holdSec: Math.max(this.B.stage.banner.holdMinSec, stage.flashSec + stage.durationSec + 0.2),
        ...(def.ultimate ? { ultimate: true, raceId: e.speciesId } : {})
      });
    }
    this.runCues(perf, 'start', 0);
  }

  onStageHit(perf, index) {
    const pl = perf.payload;
    if (pl.windupOnly || pl.prelude) return;
    const { B, hs } = this;
    const { e, skillId, def, nums, attr, skillName } = pl;
    const { stage } = perf;
    const count = stage.hits.count;
    const per = stage.perHit;
    // 押し返した・中断した・まだ無害な技のときは、演出だけ流して被害は無い
    if (pl.blocked || pl.flags?.gentle) {
      this.runCues(perf, 'hit', index);
      return;
    }
    const guard = this.guarding ? B.battle.guardMul : 1;
    const scale = this.climax.drainScale() * this.buffs.mult('drainTaken') * (pl.choiceDrainMul ?? 1)
      * this.conditions.mult('drainTaken');

    let hpLoss = 0;
    if (nums.hpRate && per.hp > 0) {
      const [lo, hi] = def.category === 'attack' ? [B.damage.minRate, B.damage.maxRate] : [0, 1];
      const rate = rollRate(nums.hpRate, lo, hi, 0, B);   // 主人公のレベルとの差は見ない
      hpLoss = Math.min(hs.hp, Math.max(1, Math.round(hs.maxHp * rate * per.hp * guard * (pl.powerMul ?? 1) * (B.battle.climaxHpMul ?? 1))));
    }
    let mpLoss = 0;
    if (nums.mpRate && per.mp > 0) {
      mpLoss = Math.round(B.battle.mpDrainBase * nums.mpRate * pl.mpMul * per.mp * guard * scale * perkMul(this.p, e.speciesId, 'manaHunger') * lvMul(e.level, B));
    }
    // HP は絶頂のときにしか減らない。それ以外の打撃は、体の力（MP）が抜けていく分に変わる
    if (hpLoss > 0 && !this.climax.isClimax()) {
      mpLoss += Math.round(B.battle.mpDrainBase * (hpLoss / hs.maxHp) * B.battle.hpToMpRate * lvMul(e.level, B));
      hpLoss = 0;
    }
    mpLoss = Math.min(hs.mp, mpLoss);
    let expLost = 0;
    if (nums.expRate && per.exp > 0) {
      expLost = this.drainHeroExp(nums.expRate * pl.mpMul * per.exp * guard * scale * perkMul(this.p, e.speciesId, 'expHunger') * lvMul(e.level, B)).lost;
    }
    hs.hp -= hpLoss;
    hs.mp -= mpLoss;
    pl.total.hp += hpLoss;
    pl.total.mp += mpLoss;
    pl.total.exp += expLost;

    const absorbed = mpLoss + expLost;
    if (absorbed > 0) this.gainDrainExperience(e, absorbed);
    if (absorbed > 0) this.emit('drainPulse', { strength: 0.5 });

    const hb = this.body(this.exp.hero);
    const headY = this.head(this.exp.hero).y;
    if (hpLoss > 0) {
      this.fx({ type: 'damage', delay: 0.14, x: hb.x, y: headY, text: String(hpLoss), style: 'hero', big: true });
      this.fx({ type: 'shake', delay: 0.12, power: clamp((hpLoss / hs.maxHp) * 6, 0.5, 1.4) });
    }
    if (stage.hitNumbers) {
      if (mpLoss > 0) this.fx({ type: 'damage', delay: 0.26, x: hb.x, y: headY - 26, text: `MP -${mpLoss}`, style: 'mp' });
      if (expLost > 0) {
        this.fx({
          type: 'damage', delay: 0.26, x: hb.x, y: headY - (mpLoss > 0 ? 44 : 26),
          text: `EXP -${expLost}`, style: 'exp'
        });
      }
    }
    this.runCues(perf, 'hit', index, { hpLoss, mpLoss, expLost });
    this.witness((nums.allyCharm ?? (def.category === 'attack' ? B.ally.charmOnHit : B.ally.charmOnDrain)) / count);

    if (mpLoss > 0 && hs.mp === 0 && !pl.mpEmptyLogged) {
      pl.mpEmptyLogged = true;
      this.emit('log', 'mpEmpty', {});
    }
    if (index === count - 1 && pl.total.mp > 0) {
      this.abilityEvents(addAbilityProgress(this.p, e.speciesId, drainAbilityId(attr), B, {
        pts: 1, grownThisBattle: this.grown
      }));
    }
    if (index === count - 1 && (pl.total.hp > 0 || pl.total.mp > 0)) {
      const advDef = !def.evolve && ENEMIES_BY_ID[e.speciesId]?.advancedSkill === skillId ? { ...def, evolve: { type: 'repeated_use', need: B.ultimate.advancedEvolveUses } } : def;
      this.handleEvents(recordEvoProgress(this.p, e.speciesId, skillId, advDef, 'repeated_use'), e, skillId);
    }
    if (hs.hp <= 0) {
      this.emit('anim', { unit: this.exp.hero, tag: 'down', delay: 0.2 });
      if (!this.defeated) {
        this.defeated = { raceId: e.speciesId, skillId, attr, name: e.name };
        this.emit('log', 'heroDefeated', { name: e.name, skill: skillName });
      }
      this.director.cancel();
      return;
    }
    if (hpLoss > 0) this.emit('anim', { unit: this.exp.hero, tag: 'hit', delay: 0.12 });
    this.emit('persist');
  }

  onStageEnd(perf, cancelled) {
    const pl = perf.payload;
    if (pl.prelude) {
      if (!cancelled) this.endChoicePrelude(pl);
      return;
    }
    if (pl.windupOnly) return;
    if (pl.def?.ultimate && !cancelled) this.later(0.3, () => this.ultimateAftermath(pl.e));
    this.emit('kissSound', { phase: 'end', perf });
    const { e, skillName, total } = pl;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const headY = this.head(hero).y;
    if (total.hp > 0) this.emit('log', 'heroDamaged', { name: e.name, skill: skillName, amount: total.hp });
    if (total.mp > 0) this.emit('log', 'heroDrained', { name: e.name, skill: skillName, amount: total.mp });
    if (total.exp > 0) this.emit('log', 'heroExpDrained', { name: e.name, skill: skillName, amount: total.exp });

    if (perf.stage.hits.count > 1 && !perf.stage.hitNumbers) {
      if (total.mp > 0) this.fx({ type: 'damage', x: hb.x, y: headY - 26, text: `MP -${total.mp}`, style: 'mp', big: true });
      if (total.exp > 0) {
        this.fx({
          type: 'damage', x: hb.x, y: headY - (total.mp > 0 ? 62 : 26),
          text: `EXP -${total.exp}`, style: 'exp', big: true
        });
      }
    }
    if (total.exp > 0) {
      this.handleEvents(recordEvoProgress(this.p, e.speciesId, pl.skillId, pl.def, 'exp_absorbed', total.exp), e, pl.skillId);
    }
    if (pl.def?.countdown && total.mp > 0 && this.hs.mp === 0) {
      this.handleEvents(recordEvoProgress(this.p, e.speciesId, pl.skillId, pl.def, 'mp_zero', 1), e, pl.skillId);
    }
    if (!cancelled) {
      this.runCues(perf, 'end', perf.stage.hits.count - 1, {
        hpLoss: total.hp, mpLoss: total.mp, expLost: total.exp
      });
      if (!pl.blocked && !this.defeated) this.applySkillEffects(pl);
      if (pl.flags?.rangedAccept && !this.defeated) this.rangedAcceptFollow(e, pl.flags.timeout);
      if (!pl.blocked && !pl.flags?.gentle && !this.defeated) this.eco.steal(e, pl.skillId);
      if (!pl.blocked && !pl.flags?.gentle && !this.defeated) onLand(this, pl);
    }
    // 拘束技以外で MP が尽きた：その子に捕まって、そのまま絶頂へ
    if (pl.def?.category !== 'bind' && total.mp > 0 && this.hs.mp <= 0) this.mpZeroCapture(e);
    this.emit('persist');
  }

  // ---- 絶頂のあと：おかわりの誘い ----
  // 解放した子たちがこちらを向いたまま余韻を見せつけ、少しして「もう一回……♡」と誘ってくる
  startEncore(units, boundInfo = null) {
    const E = this.B.encore;
    const alive = units.filter((u) => this.exp.units.includes(u));
    if (!alive.length) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    // 余韻：みんながこちらを向いて、甘いハートが漂ってくる
    alive.forEach((u, i) => {
      const th = this.theme(u);
      this.emit('anim', { unit: u, tag: i % 2 ? 'skill_blowKiss' : 'skill_sexyPose', delay: 0.2 + 0.2 * i });
      this.fx({ type: 'flow', delay: 0.3 + 0.2 * i, from: this.head(u), to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 12, size: [4, 8], life: 1.0, glow: true });
      this.later(0.5 + 0.7 * i, () => { if (this.exp.units.includes(u)) this.speak(u, ENCORE_AFTER[Math.floor(Math.random() * ENCORE_AFTER.length)]); });
    });
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.2, mode: 'edge', life: 2.0, inSec: 0.4 });
    this.later(E.delaySec, () => {
      if (this.bound || this.defeated) return;
      const unit = alive.find((u) => this.exp.units.includes(u));
      if (!unit) return;
      // 構えていた技や、出かけていた選択肢は取りやめる（誘いを邪魔しない）
      for (const u of this.exp.units) if (u.kind === 'enemy') u.pendingSkill = null;
      this.clearChoice();
      // いちばんたくさん吸い取った子が、それを見せびらかしながら誘ってくる
      const taken = boundInfo?.taken ?? new Map();
      const showy = [...alive].filter((u) => this.exp.units.includes(u)).sort((a, b) => (taken.get(b) ?? 0) - (taken.get(a) ?? 0))[0] ?? unit;
      const binder = boundInfo?.binders.find((b) => b.unit === showy);
      this.encore = {
        unit: showy, units: alive.filter((u) => this.exp.units.includes(u)), age: 0, timeoutSec: E.timeoutSec,
        line: ENCORE_INVITE[Math.floor(Math.random() * ENCORE_INVITE.length)],
        attr: binder?.attr ?? this.attrOf(showy.speciesId),
        amount: Math.round(taken.get(showy) ?? 0),
        total: this.p.drainedBy?.[showy.speciesId] ?? 0
      };
      // 見せびらかしの台詞（量に触れる）
      this.later(0.9, () => { if (this.encore?.unit === showy) this.speak(showy, `見て？ あなたの経験値、ここに……${this.encore.amount}も♡ ほら、まだ温かいよ`); });
      this.speak(showy, this.encore.line, { bubble: false });
      this.emit('se', { id: 'temptPrelude', tx: showy.tx, ty: showy.ty, gain: 0.8 });
      this.emit('se', { id: 'snatchUse', delay: 0.3, tx: showy.tx, ty: showy.ty, gain: 0.8 });
      this.emit('encoreStart', { encore: this.encore });
    });
  }

  // おかわりの誘いが来る確率：負け癖・その子の永続デバフ・誘いに乗った回数で上がる
  encoreChance(units) {
    const C = this.B.encore.chance;
    const byRace = this.p.debuffs.loseHabit.byRace;
    const lose = Math.max(0, ...units.map((u) => byRace[u.speciesId] ?? 0));
    const cond = Math.max(0, ...units.map((u) => { const cid = conditionOfRace(u.speciesId); return cid ? this.conditions.stage(cid) : 0; }));
    const invite = this.save.currentRun.inviteChain ?? 0;
    return Math.min(C.max, C.base + C.perLose * lose + C.perCondStage * cond + C.perInvite * invite);
  }

  // 毎フレーム（探索中）。答えないと、受け入れたことになる
  encoreUpdate(dt) {
    if (!this.encore) return;
    this.encore.age += dt;
    if (this.encore.age >= this.encore.timeoutSec) this.answerEncore('timeout');
  }

  // accept：自分から、もう一回 / timeout：答えられないまま流される / refuse：離れる
  answerEncore(answer) {
    const enc = this.encore;
    if (!enc) return false;
    this.encore = null;
    this.emit('encoreEnd', { answer });
    const E = this.B.encore;
    const u = enc.unit;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(u);
    if (answer === 'refuse') {
      this.speak(u, 'ちぇ……。じゃあ、余韻が消えたら、また来るね♡');
      const cid = conditionOfRace(u.speciesId);
      if (cid) this.handleEvents(this.conditions.gain(cid, E.refuseCond * perkMul(this.p, u.speciesId, 'encoreBrand'), { floorKey: this.floorKey() }), u, null);
      this.emit('log', 'encoreRefused', { name: u.name });
      this.showOffPriority = true;   // おかわりを断ったら、次は見せつけ
      return true;
    }
    // もう一回：余韻の守りを捨て、戻った MP も差し出して、自分から抱かれにいく
    const p = this.p;
    this.climax.afterglowLeft = 0;
    this.hs.mp = Math.round(this.hs.mp * E.mpKeep);
    if (answer === 'accept') {
      const byRace = p.debuffs.loseHabit.byRace;
      const before = byRace[u.speciesId] ?? 0;
      if (before < this.B.habit.loseMax) {
        byRace[u.speciesId] = Math.min(this.B.habit.loseMax, before + E.loseHabit);
        this.emit('log', 'loseHabitUp', { name: u.name, stage: byRace[u.speciesId] });
      }
      p.stats.encoreCount = (p.stats.encoreCount ?? 0) + 1;
      this.growPerkOf(u);
    }
    this.fallSting(answer === 'accept' ? 1 : 0.7);
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 120, text: answer === 'accept' ? '（自分から……もう一回……♡）' : '（答えられないまま、また……）', color: '#ff2d86', size: 26, life: 1.8, rise: 10 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: this.head(u), shapes: ['heart', 'heart', 'heartLine'], colors: ['#ff2d86', th.main, '#ffd6ec'], count: 26, size: [5, 10], life: 0.8, glow: true });
    this.emit('log', 'encoreAccepted', { name: u.name });
    this.speak(u, answer === 'accept' ? 'ふふ、自分からおかわり？♡ ……いいよ、からっぽになるまで、ね' : 'ほら、答えないなら……そういうことだよね♡');
    this.later(0.5, () => {
      if (this.bound || this.defeated || !this.exp.units.includes(u)) return;
      u.bindImmune = false;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) this.pullToward(u, true);
      const bindId = ENEMIES_BY_ID[u.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
      if (!bindId) return;
      this.startBound(u, bindId, true, { answer: 'accept', drainMul: E.drainMul * perkMul(this.p, u.speciesId, 'encoreChain') });
      // さっきまで一緒だった子たちも、また加わる
      for (const o of enc.units) {
        if (o === u || !this.exp.units.includes(o) || !this.bound) continue;
        o.bindImmune = false;
        if (chebyshev(o.tx, o.ty, hero.tx, hero.ty) > 1) this.pullToward(o, true);
        const id = ENEMIES_BY_ID[o.speciesId]?.bindSkills?.find((x) => SKILL_DEFS[x]);
        if (id && chebyshev(o.tx, o.ty, hero.tx, hero.ty) <= 1) this.addBoundBinder(o, id);
      }
    });
    return true;
  }

  // 誘いを断った（触れずにやり過ごした）：そのターンは、もう誘ってこない。連鎖も途切れる
  refuseInvite(unit) {
    this.showOffRefusedTurn = this.exp.turnCount;
    this.inviteSequence = null;
    this.temptStreak = null;
    if (unit && this.exp.units.includes(unit)) this.speak(unit, 'ふーん……触らないんだ。……つまんないの');
    this.emit('log', 'inviteRefused', { name: unit?.name ?? '' });
  }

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
  }

  // わざと当たった：その子は続けて同じ技を使ってくる。captureAt 回続けると、魅了されて動けないまま拘束される
  afterDeliberate(e, skillId) {
    const D = this.B.temptation.deliberate;
    const n = e.deliberateHits ?? 0;
    const hero = this.exp.hero;
    this.temptStreak = null;   // 続けて乗った回数は、こちらで数える
    if (n >= D.captureAt) {
      e.deliberateHits = 0;
      this.later(D.chainSec, () => {
        if (this.defeated || this.bound || !this.exp.units.includes(e)) return;
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: '魅了されて、動けない……', color: '#ff2d86', size: 30, life: 2.0, wobble: 0.1 });
        this.emit('log', 'deliberateCharmed', { name: e.name, n });
        this.speak(e, `ふふ……${n}回も、わざと当たりにきたね♡ じゃあ、もっと近くで撃ってあげる`);
        e.pendingSkill = null;
        this.deliberateApproach(e, skillId, 0);
      });
      return;
    }
    this.fx({ type: 'callout', delay: 0.6, x: this.body(hero).x, y: this.head(hero).y - 175, text: `（わざと、当たってしまった……${n}回目）`, color: '#ff9fd0', size: 16, life: 1.6 });
    // 続けて使ってくる（技の演出が終わってから）
    const again = (tries = 0) => {
      if (this.defeated || this.bound || this.encore || !this.exp.units.includes(e) || e.hp <= 0) return;
      if (this.director.busy() || this.choice) {
        if (tries < 20) this.later(0.4, () => again(tries + 1));
        return;
      }
      e.choiceCooldown = 0;
      this.speak(e, 'もう一回、ね？♡');
      this.useSkill(e, skillId, {});
    };
    this.later(D.chainSec, () => again());
  }

  // 魅了されて動けないところへ、一歩ずつ近づいてくる → ゼロ距離で撃つ → 拘束
  deliberateApproach(e, skillId, steps) {
    if (this.defeated || this.bound || !this.exp.units.includes(e)) return;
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
  }

  deliberateZeroShot(e, skillId) {
    if (this.defeated || this.bound || !this.exp.units.includes(e)) return;
    const { B, hs, p } = this;
    const D = B.temptation.deliberate;
    const n = B.skills[skillId] ?? {};
    const def = SKILL_DEFS[skillId] ?? {};
    const th = this.theme(e);
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_blowKiss' });
    this.emit('skillName', { key: `zero:${skillId}`, title: `ゼロ距離${this.skillLabel(skillId, e)}`, sub: e.name, attr: def.attr ?? this.attrOf(e.speciesId), color: th.main, holdSec: 1.6 });
    this.emit('se', { id: def.se ?? 'temptPrelude', tx: e.tx, ty: e.ty, params: { variant: `${e.speciesId}:${skillId}` } });
    this.zeroRangeFx(e, skillId);
    const k = B.boundSpecial.zeroRangeMul * D.drainMul * lvMul(e.level, B);
    const mp = Math.min(hs.mp, Math.round(B.battle.mpDrainBase * (n.mpRate ?? 0.05) * 2 * k));
    hs.mp -= mp;
    const res = this.drainHeroExp((n.expRate || (n.mpRate ?? 0.05) * 0.5) * 2 * k);
    this.gainDrainExperience(e, mp * B.bound.expShareRate + res.lost);
    const hb = this.body(this.exp.hero);
    if (mp > 0) this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 30, text: `MP -${mp}`, style: 'mp', big: true });
    if (res.lost > 0) this.fx({ type: 'damage', delay: 0.45, x: hb.x, y: this.head(this.exp.hero).y - 60, text: `EXP -${res.lost}`, style: 'exp', big: true });
    if (def.cond?.id && CONDITIONS[def.cond.id]) this.handleEvents(this.conditions.gain(def.cond.id, (def.cond.gain ?? 1) * D.condMul, { floorKey: this.floorKey() }), e, skillId);
    this.later(1.3, () => this.temptCapture(e, { line: 'ほら……もう、つかまえた♡', text: '魅了されて動けないまま、抱きすくめられた……' }));
  }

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
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) this.pullToward(e, true);
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    if (this.climax.blocksBinding()) this.climax.afterglowLeft = 0;   // 余韻の守りも、誘惑に溶かされる
    const th = this.theme(e);
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.1, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: opts.text ?? '誘惑に乗り続けて……そのまま、抱かれてしまった♡', color: th.main, size: 24, life: 1.8, rise: 12 });
    this.speak(e, opts.line ?? 'ふふ……3回も乗ってくれたね♡ もう、自分から来てるのと同じだよ？');
    this.fallSting(1);
    e.pendingSkill = null;
    this.startBound(e, bindId, true, { answer: 'accept', drainMul: this.B.temptStreak.drainMul, streak: true });
    return true;
  }

  // 誘惑に乗って拘束に入った代償：脱出しにくく、はじめから身を任せていて、深く吸われ始める。抜け出しても MP は戻らない
  applyTemptBind(bound, e, streak = false) {
    const T = this.B.temptBind;
    const k = streak ? T.streakMul : 1;
    bound.tempted = true;
    bound.temptEscapeMul = Math.max(bound.temptEscapeMul ?? 1, 1 + (T.escapeMul - 1) * k);
    bound.surrenderRate = Math.min(1, bound.surrenderRate + T.surrender * k);
    bound.elapsed = Math.max(bound.elapsed ?? 0, T.escalateStartSec * k);
    if (T.noEscapeMp) bound.noEscapeMp = true;
    if (streak || Math.random() < T.loseHabitChance) {
      const byRace = this.p.debuffs.loseHabit.byRace;
      const before = byRace[e.speciesId] ?? 0;
      if (before < this.B.habit.loseMax) {
        byRace[e.speciesId] = before + 1;
        this.emit('log', 'loseHabitUp', { name: e.name, stage: before + 1 });
      }
    }
    this.refreshBoundRequirement();
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: this.head(this.exp.hero).y - 140, text: '（誘惑に乗った代償：抜け出しにくく、深く吸われていく）', color: '#ff9fd0', size: 15, life: 2.2 });
    this.emit('log', 'temptBind', { name: e.name });
  }

  // 誘いに乗った：ターンを使わず、すぐに次の見せつけが来る（同じ子か、見えているほかの子）。その間、ほかの子は動かない
  continueInvite(unit) {
    const SO = this.B.showOff;
    if (this.temptCapturePending) return;   // 3回続けて乗った：次の見せつけではなく、そのまま捕まる
    this.inviteSequence = { last: unit };
    this.later(SO.chainDelaySec, () => {
      if (!this.inviteSequence || this.defeated || this.bound) return;
      const hero = this.exp.hero;
      const near = (u) => u.kind === 'enemy' && u.hp > 0 && this.exp.units.includes(u) && this.exp.map.isVisible(u.tx, u.ty)
        && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= SO.maxDist && !u.bonding;
      const next = near(unit) ? unit : this.exp.units.find(near);
      if (!next) {
        this.inviteSequence = null;
        return;
      }
      this.showOff(next, { chained: true });
    });
  }

  // チャームポイントを見せつけられる：フラッシュバックの演出。見とれて MP が抜け、その子の蓄積デバフが進む
  showOff(e, { chained = false } = {}) {
    const { B, hs } = this;
    const SO = B.showOff;
    const hero = this.exp.hero;
    const attrs = charmAttrsOf(e.speciesId);
    const attr = attrs[Math.floor(Math.random() * attrs.length)] ?? this.attrOf(e.speciesId);
    const label = ATTRS[attr]?.label ?? '';
    const chain = Math.min(SO.chainMax, this.save.currentRun.inviteChain ?? 0);
    e.showOffCooldown = this.exp.turnCount + Math.max(3, SO.cooldownTurns - SO.chainCooldownPer * chain);
    e.showOffCount = (e.showOffCount ?? 0) + 1;
    if (chained) this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 150, text: '（また、見せつけられて……）', color: '#ff9fd0', size: 16, life: 1.4 });
    this.actedThisTurn = true;
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    hero.setDir(Math.sign(e.tx - hero.tx), Math.sign(e.ty - hero.ty));   // 思わず、そちらを向いてしまう
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    const th = this.theme(e);
    const eb = this.body(e);
    const eh = this.head(e);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const yOf = { mouth: eh.y + 6, bust: eb.y - 16, hand: eb.y + 2, hip: eb.y + 14, foot: eb.y + 36 };
    // フラッシュバック（その子の一枚絵の、その部位）
    const crit = this.requestFlashback('strong', e, attr, `showOff:${attr}:${e.showOffCount}`);
    const cm = crit ? SO_CRIT(B) : 1;
    this.fx({ type: 'ring', x: eb.x, y: yOf[attr] ?? eb.y, r: 44, color: th.main, width: 5, alpha: 0.85, life: 0.6 });
    this.fx({ type: 'swirl', x: eb.x, y: yOf[attr] ?? eb.y, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow, '#ffd6ec'], count: 18, r0: 80, r1: 6, turns: 1.2, life: 0.8, size: [5, 9], glow: true });
    this.fx({ type: 'flow', delay: 0.3, from: { x: eb.x, y: yOf[attr] ?? eb.y }, to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 14, size: [4, 8], life: 0.7, glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 90, text: `（${e.name}の${label}から、目が離せない……♡）`, color: th.main, size: 22, life: 1.8, rise: 10 });
    this.emit('se', { id: 'temptPrelude', tx: e.tx, ty: e.ty, gain: 0.8, params: { variant: `${e.speciesId}:showOff` } });
    this.later(0.3, () => this.speak(e, SHOW_OFF_LINES[attr]?.[Math.floor(Math.random() * 3)] ?? 'ほら、見て♡'));
    // 効果
    const mp = Math.min(hs.mp, Math.round(B.battle.mpDrainBase * SO.mpRate * cm * perkMul(this.p, e.speciesId, 'showOffDrain') * lvMul(e.level, B)));
    hs.mp -= mp;
    if (mp > 0) this.fx({ type: 'damage', delay: 0.5, x: hb.x, y: hy - 30, text: `MP -${mp}`, style: 'mp', big: crit });
    if (crit) this.criticalFx(e, 'sexyPose');
    const condId = conditionOfRace(e.speciesId);
    if (condId) this.handleEvents(this.conditions.gain(condId, SO.condGain * cm, { floorKey: this.floorKey() }), e, null);
    this.handleEvents(this.conditions.addStatus('gazeLocked', SO.gazeTurns + perkStep(this.p, e.speciesId, 'gazeChain')), e, null);
    this.emit('log', 'showOff', { name: e.name, attr: label });
    // 「触って？」の誘い：その子の一枚絵が浮かび、見せつけた部位が手招きする
    this.emit('showOffInvite', { unit: e, attr, sec: (SO.inviteSec + SO.chainSecPer * chain) * perkMul(this.p, e.speciesId, 'beckonHands') });
    // 見とれて、一歩近づいてしまう
    if (Math.random() < SO.pullChance && chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
      this.later(0.9, () => {
        const dx = Math.sign(e.tx - hero.tx);
        const dy = Math.sign(e.ty - hero.ty);
        const nx = hero.tx + dx;
        const ny = hero.ty + dy;
        if (this.bound || !this.exp.map.isWalkable(nx, ny) || this.exp.unitAt(nx, ny)) return;
        hero.moveTo(nx, ny);
        this.exp.refresh();
        this.emit('heroPulled', { toward: e });
        this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 50, text: '（ふらっと、近づいて……）', color: '#ff9fd0', size: 16, life: 1.2 });
      });
    }
    this.emit('persist');
  }

  // 自分から敗北に向かう選択をしたときの、堕ちていく音。堕ち度が高いほど深く長い
  fallSting(k = 0.5) {
    const mood = corruptionState(this.p).mood;
    this.emit('se', { id: 'fallSting', gain: 0.8 + 0.4 * k, params: { k: Math.min(1, k * 0.6 + mood * 0.6) } });
  }

  // MP が尽きたところを、その子に抱きすくめられる（拘束 → 絶頂）
  mpZeroCapture(e) {
    if (!this.B.battle.mpZeroCapture || this.bound || this.defeated || !this.exp.units.includes(e)) return false;
    const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
    if (!bindId) return false;
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) this.pullToward(e, true);
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    const th = this.theme(e);
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: th.main, alpha: 0.35, mode: 'full', life: 1.0, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: 'MP が尽きて……もう、逃げられない♡', color: th.main, size: 26, life: 1.6, rise: 12 });
    this.emit('se', { id: 'bind', tx: e.tx, ty: e.ty });
    this.emit('log', 'mpZeroCaptured', { name: e.name });
    this.speak(e, 'あ、からっぽになっちゃった？ ……じゃあ、このまま最後まで、ね♡');
    e.pendingSkill = null;
    this.later(0.5, () => {
      if (this.bound || this.defeated || !this.exp.units.includes(e)) return;
      this.startBound(e, bindId, true, { answer: 'timeout', drainMul: 1 });
    });
    return true;
  }

  // 技が当たったあとの追加効果：蓄積デバフ・一時状態・連携・進化の進み
  applySkillEffects(pl) {
    const { B } = this;
    const { e, skillId, def, flags = {} } = pl;
    // 余韻中でも、蓄積デバフ・一時状態は進む
    const guarded = flags.resisted && def.resist === 'guard';
    if (def.cond && !guarded) {
      let gain = def.cond.gain;
      if (flags.timeout) gain *= B.temptation.timeoutCondMul;
      else if (flags.accepted) gain *= B.temptation.acceptCondMul;
      if (flags.evolved) gain *= B.skillEvolution.condMul;
      if (flags.backstab) gain *= B.backAttack.condMul;
      if (flags.critical) gain *= B.critical.condMul;
      gain *= perkMul(this.p, e.speciesId, 'whisperPoison');
      if (flags.rangedAccept) gain *= B.temptation.rangedAccept.condMul;
      this.handleEvents(this.conditions.gain(def.cond.id, gain, {
        floorKey: this.floorKey(),
        voluntary: flags.accepted && !flags.timeout
      }), e, skillId);
    }
    if (def.status && !guarded && Math.random() < (def.status.chance ?? 1)) {
      this.handleEvents(this.conditions.addStatus(def.status.id, def.status.turns), e, skillId);
    }
    if (def.acceptStatus && (flags.accepted || flags.contestLose)) {
      this.handleEvents(this.conditions.addStatus(def.acceptStatus.id, def.acceptStatus.turns), e, skillId);
    }
    // 押されるままになると、背中を向けてしまう（次の背面すりすりが背面拘束になる）
    if (def.resist === 'contest' && (flags.accepted || flags.contestLose)) {
      const hero = this.exp.hero;
      hero.setDir(hero.tx - e.tx, hero.ty - e.ty);
    }
    if (def.combo) e.comboNext = def.combo;
    // 偽りの祝福：HP を少し回復する（そのぶん MP が漏れていく）
    if (def.heal && !guarded) {
      const hs = this.hs;
      const heal = Math.min(hs.maxHp - hs.hp, Math.round(hs.maxHp * (pl.nums?.healRate ?? 0)));
      if (heal > 0) {
        hs.hp += heal;
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'damage', delay: 0.1, x: hb.x, y: this.head(this.exp.hero).y, text: `+${heal}`, style: 'heal' });
      }
    }
    // 押し飛ばす
    if (def.knockback) this.knockHero(e, def.knockback);
    // 漏れた分を、まとめて回収する
    if (def.collect) this.collectLeaked(e, pl.nums?.collectMul ?? 1);
    // 足元に罠を仕掛ける
    if (def.traps) this.placeTraps(e, def.traps);
    // 突進が当たったら、そのまま抱きついて拘束に入る
    if (def.chargeBind && !this.bound && !e.bindImmune && this.escapeInvulnTurns <= 0
      && Math.abs(e.tx - this.exp.hero.tx) + Math.abs(e.ty - this.exp.hero.ty) === 1) {
      const bindId = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.[0];
      if (bindId) this.startBound(e, bindId, true, { answer: 'charge', drainMul: 1 });
    }
    if (def.maidCall) this.callMaids(e);
    // 印を付けた種族の敵は、どこにいても追ってくる
    if (def.lure && !guarded) {
      for (const u of this.exp.units) if (u.kind === 'enemy' && u.speciesId === e.speciesId) u.lured = true;
    }
    if (flags.accepted || flags.contestLose) {
      this.handleEvents(recordEvoProgress(this.p, e.speciesId, skillId, def, 'choice_count'), e, skillId);
      this.onTemptAccepted(e, def, flags);
    }
  }

  // 回避率。技の基本値 + 選択肢・防御の上乗せ に、主人公の状態の倍率を掛ける
  evadeChance(nums, bonus = 0) {
    const base = nums.evade ?? 0;
    if (base <= 0 && bonus <= 0) return 0;
    const guard = this.guarding ? this.B.battle.guardEvade : 0;
    return clamp((base + bonus + guard) * this.conditions.mult('evade'), 0, 0.95);
  }

  // 技をかわした
  missSkill(e, skillId, byChoice) {
    const hero = this.exp.hero;
    if (byChoice) this.dodgeChoice(e);
    else this.emit('log', 'skillMiss', { name: e.name, skill: this.skillLabel(skillId, e) });
    const def = SKILL_DEFS[skillId];
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_sexyPose' });
    this.emit('se', { id: def.se, tx: e.tx, ty: e.ty, gain: 0.6, params: { variant: `${e.speciesId}:${skillId}` } });
    this.emit('se', { id: 'missWhoosh', tx: hero.tx, ty: hero.ty, delay: 0.2 });
    const hb = this.body(hero);
    const theme = this.theme(e);
    this.fx({ type: 'flow', delay: 0.05, from: this.head(e), to: { x: hb.x, y: hb.y - 20 }, shape: 'heart', colors: [theme.main, theme.glow], count: 6, life: 0.4, spanSec: 0.2, arc: 30, size: [4, 7] });
    this.fx({ type: 'burst', delay: 0.2, x: hb.x, y: hb.y - 10, shapes: ['heartLine', 'heart'], colors: [RESIST_COLORS.main, RESIST_COLORS.glow, theme.glow], count: 8, speed: [120, 240], size: [5, 9], life: 0.5 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 18, text: 'かわした！', color: RESIST_COLORS.main, size: 28 });
    this.actedThisTurn = true;
  }

  // カウントダウンの中断。成功すればカウントが止まり、永続段階の回復も進む
  rollInterrupt(e) {
    const c = this.B.interrupt;
    const chance = clamp(c.base + (this.hs.level - e.level) * c.perLevel - this.conditions.value('submission') * 0.03, c.min, c.max);
    const ok = Math.random() < chance;
    this.emit('log', ok ? 'countInterrupted' : 'countNotInterrupted', { name: e.name });
    if (ok) this.handleEvents(this.conditions.recordResist('submission'), e, 'countdown');
    return ok;
  }

  // 主人公を、敵から離れる向きに n マス押し飛ばす
  knockHero(e, n) {
    const hero = this.exp.hero;
    const dx = Math.sign(hero.tx - e.tx);
    const dy = Math.sign(hero.ty - e.ty);
    if (!dx && !dy) return;
    const from = this.body(hero);
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (!this.exp.map.isWalkable(x, y) || this.exp.unitAt(x, y)) break;
      hero.moveTo(x, y);
      moved += 1;
    }
    hero.setDir(-dx, -dy);
    if (!moved) return;
    hero.fromX = hero.tx;
    hero.fromY = hero.ty;
    this.exp.refresh();
    const to = this.body(hero);
    this.fx({ type: 'flow', from, to, shape: 'streak', colors: ['#ffffff', this.theme(e).main], count: 8, life: 0.25, spanSec: 0.1, arc: 0, wobble: 4, size: [6, 10] });
    this.fx({ type: 'burst', x: to.x, y: to.y + 36, shape: 'fluff', colors: ['#ffc2dc', '#ffe3f2'], count: 8, speed: [40, 120], size: [8, 14], life: 0.6, gravity: -20 });
  }

  // 魔力漏出で漏れた分を、まとめて回収する
  collectLeaked(e, mul) {
    const hs = this.hs;
    const run = this.conditions.run;
    const leaked = run.leaked ?? 0;
    const amount = Math.min(hs.mp, Math.round(leaked * mul));
    run.leaked = 0;
    const hb = this.body(this.exp.hero);
    const eb = this.body(e);
    const theme = this.theme(e);
    if (amount <= 0) {
      this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 30, text: '回収するものがありませんね', color: theme.glow, size: 18 });
      return;
    }
    hs.mp -= amount;
    this.gainDrainExperience(e, amount);
    this.emit('log', 'manaCollected', { name: e.name, amount });
    // まわりに散った魔力が、すべてメイドの手元へ吸い寄せられる
    this.fx({ type: 'swirl', x: eb.x, y: eb.y - 20, shapes: ['dot', 'heart'], colors: ['#c9a6ff', theme.main, '#ffffff'], count: 24, r0: 220, r1: 6, turns: 0.8, life: 0.9, size: [3, 6], glow: true });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: eb.y - 20 }, shapes: ['dot', 'heart'], colors: ['#c9a6ff', theme.main], count: 16, life: 0.5, spanSec: 0.3, arc: 30, size: [3, 6], glow: true });
    this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 20, text: `MP -${amount}`, style: 'mp', big: true });
    this.fx({ type: 'callout', delay: 0.5, x: eb.x, y: this.head(e).y - 34, text: '回収完了です', color: theme.main, size: 22 });
  }

  // 主人公のまわりに罠を仕掛ける（踏むと転倒して体勢を崩す）
  placeTraps(e, n) {
    const T = this.B.traps;
    const hero = this.exp.hero;
    const traps = (this.exp.traps ??= []);
    const cells = [];
    for (let dy = -T.radius; dy <= T.radius; dy++) {
      for (let dx = -T.radius; dx <= T.radius; dx++) {
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if ((!dx && !dy) || !this.exp.map.isWalkable(x, y) || this.exp.unitAt(x, y)) continue;
        if (traps.some((t) => t.x === x && t.y === y)) continue;
        cells.push({ x, y });
      }
    }
    const theme = this.theme(e);
    let placed = 0;
    for (let i = 0; i < n && cells.length && traps.length < T.max; i++) {
      const c = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
      traps.push({ x: c.x, y: c.y, species: e.speciesId, turns: T.lifeTurns, color: theme.main });
      const p = this.body({ tx: c.x, ty: c.y });
      this.fx({ type: 'glyph', delay: 0.15 * i, x: p.x, y: p.y + 42, style: 'heart', color: theme.main, sub: theme.sub, r: 30, life: 0.8 });
      placed += 1;
    }
    if (placed) this.emit('log', 'trapsSet', { name: e.name, count: placed });
  }

  // 罠を踏んだ
  triggerTrap(trap) {
    const T = this.B.traps;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const owner = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === trap.species) ?? null;
    this.emit('se', { id: 'trapSpring', tx: hero.tx, ty: hero.ty });
    this.emit('log', 'trapTriggered', {});
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: 'heart', color: trap.color, sub: '#ffffff', r: 50, life: 0.7, spin: 4 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 20, shapes: ['heart', 'heartLine'], colors: [trap.color, '#ffd6ec'], count: 16, speed: [120, 260], size: [5, 9], life: 0.7, angle: -Math.PI / 2, spread: Math.PI });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 30, text: 'ひっかかった♡', color: trap.color, size: 30, wobble: 0.12 });
    this.fx({ type: 'shake', power: 0.6 });
    this.emit('anim', { unit: hero, tag: 'hit' });

    this.handleEvents(this.conditions.gain('trapHabit', T.condGain, { floorKey: this.floorKey() }), owner, 'footTrap');
    this.handleEvents(this.conditions.addStatus('offBalance', 2), owner, 'footTrap');
    this.handleEvents(this.conditions.addStatus('tripped', 1), owner, 'footTrap');
    this.emit('persist');
  }

  // 主人公の隣（前後左右）の、敵にいちばん近い空きマスへ一気に詰める（charge: 突進の見た目）
  pullToward(e, charge = false) {
    const hero = this.exp.hero;
    if (Math.abs(e.tx - hero.tx) + Math.abs(e.ty - hero.ty) <= 1) return;
    const spots = [[0, -1], [1, 0], [0, 1], [-1, 0]]
      .map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy }))
      .filter(({ x, y }) => this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y))
      .sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty));
    if (!spots.length) return;
    const from = this.body(e);
    e.moveTo(spots[0].x, spots[0].y);
    e.fromX = e.tx;
    e.fromY = e.ty;
    const to = this.body(e);
    const theme = this.theme(e);
    this.fx({ type: 'flow', from, to, shape: 'streak', colors: [theme.main, theme.glow], count: charge ? 22 : 10, life: 0.25, spanSec: 0.12, arc: 0, wobble: charge ? 14 : 6, size: charge ? [8, 14] : [6, 10], glow: true });
    if (charge) this.fx({ type: 'burst', x: from.x, y: from.y + 36, shape: 'fluff', colors: ['#ffc2dc', '#ffe3f2'], count: 10, speed: [60, 160], size: [10, 16], life: 0.6, gravity: -20 });
    this.fx({ type: 'burst', x: to.x, y: to.y + 30, shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow], count: 8, speed: [60, 140], size: [5, 8], life: 0.5 });
    this.exp.refresh();
  }

  // 力比べ。勝てば押し返して、相手を1ターンひるませる
  rollContest(e) {
    const { B, hs } = this;
    const c = B.contest;
    let chance = c.base + (hs.level - e.level) * c.perLevel;
    if (this.conditions.has('offBalance')) chance -= c.offBalancePenalty;
    chance -= this.conditions.value('hipPressure') * c.perGauge;
    const win = Math.random() < clamp(chance, c.min, c.max);
    if (!win) {
      this.emit('log', 'contestLose', { name: e.name });
      return false;
    }
    const hero = this.exp.hero;
    const x = e.tx + Math.sign(e.tx - hero.tx);
    const y = e.ty + Math.sign(e.ty - hero.ty);
    if (this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y)) e.moveTo(x, y);
    e.stunTurns = 1;
    this.emit('log', 'contestWin', { name: e.name });
    this.handleEvents(this.conditions.recordResist('hipPressure'), e, 'foxPushContest');
    return true;
  }

  // 蓄積デバフ・状態・進化のイベントを、ログ・音・演出にする
  handleEvents(events, e, skillId) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hh = this.head(hero);
    for (const ev of events ?? []) {
      const cond = CONDITIONS[ev.id];
      switch (ev.kind) {
        case 'condWarn':
          this.emit('log', 'condWarn', { cond: cond.name, hint: cond.hint });
          this.emit('se', { id: 'conditionWarn', delay: 0.1 });
          this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hh.y - 46, text: `${cond.name} 前兆`, color: cond.color, size: 22 });
          this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y, r: 60, color: cond.color, width: 3, alpha: 0.6 });
          break;
        case 'condOnset':
          this.emit('log', 'condOnset', { cond: cond.name });
          this.emit('se', { id: 'conditionOnset', delay: 0.1 });
          this.fx({ type: 'swirl', delay: 0.1, x: hb.x, y: hb.y - 10, shape: 'heartLine', colors: [cond.color, '#ffffff'], count: 10, r0: 30, r1: 90, turns: 0.6, life: 0.9, size: [7, 11] });
          this.fx({ type: 'wash', delay: 0.1, color: cond.color, alpha: 0.22, life: 1.0 });
          this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hh.y - 46, text: `${cond.name} 発症`, color: cond.color, size: 28 });
          break;
        case 'condDanger':
          this.emit('log', 'condDanger', { cond: cond.name });
          this.emit('se', { id: 'conditionDanger', delay: 0.2 });
          if (e && this.exp.units.includes(e)) this.speak(e, sceneLineFor(e.speciesId, 'danger'));
          this.fx({ type: 'wash', delay: 0.2, color: cond.color, alpha: 0.3, mode: 'full', life: 1.2 });
          break;
        case 'condMax':
          if (!e) break;
          this.handleEvents(recordEvoProgress(this.p, e.speciesId, skillId, SKILL_DEFS[skillId], 'debuff_max'), e, skillId);
          break;
        case 'condPermanent':
          this.emit('log', ev.stage >= 5 ? 'condStage5' : 'condPermanent', { cond: cond.name, stage: PERMANENT_STAGE_NAMES[ev.stage], special: STAGE5_NAMES[ev.id] ?? '' });
          this.deepenDebuff(`cond:${ev.id}`, condStageLabel(ev.id, ev.stage));
          if (ev.stage >= 5) this.stage5Fx(ev.id, e);
          this.emit('se', { id: 'conditionPermanent', delay: 0.3 });
          this.fx({ type: 'flash', delay: 0.3, color: cond.color, alpha: 0.35, life: 0.5 });
          this.fx({ type: 'glyph', delay: 0.3, x: hb.x, y: hb.y + 42, style: 'heart', color: cond.color, sub: '#ffffff', r: 80, life: 1.8 });
          break;
        case 'condRecoverProgress':
          this.emit('log', 'condRecoverProgress', { cond: cond.name, progress: ev.progress, need: ev.need });
          break;
        case 'condRecover':
          this.emit('log', 'condRecover', { cond: cond.name, stage: PERMANENT_STAGE_NAMES[ev.stage] || 'なし' });
          this.emit('se', { id: 'conditionRecover' });
          this.fx({ type: 'sparkle', x: hb.x, y: hh.y, color: RESIST_COLORS.main });
          break;
        case 'statusAdd': {
          const st = STATUSES[ev.id];
          this.emit('log', 'statusAdd', { status: st.name, turns: ev.turns });
          this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: hh.y - 70, text: st.name, color: st.color, size: 22 });
          if (ev.stun) this.stunTurns += ev.stun;
          break;
        }
        case 'statusLeak': {
          const hs = this.hs;
          const leak = Math.min(hs.mp, Math.max(1, Math.round(this.B.battle.mpDrainBase * ev.rate)));
          if (leak <= 0) break;
          hs.mp -= leak;
          this.conditions.run.leaked = (this.conditions.run.leaked ?? 0) + leak;
          this.fx({ type: 'damage', x: hb.x, y: hh.y - 30, text: `MP -${leak}`, style: 'mp' });
          this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'dot'], colors: ['#c08bff', '#ffc6e2'],
            count: 6, speed: [30, 80], size: [3, 6], life: 0.9, gravity: 140 });
          break;
        }
        case 'statusEnd':
          this.emit('log', 'statusEnd', { status: STATUSES[ev.id]?.name ?? ev.id });
          break;
        case 'skillEvolved': {
          const unit = e && e.speciesId === ev.raceId ? e : null;
          this.emit('log', 'skillEvolved', { name: ENEMIES_BY_ID[ev.raceId]?.name ?? ev.raceId, skill: this.skillLabel(ev.skillId) });
          this.emit('se', { id: 'skillEvolve', tx: unit?.tx, ty: unit?.ty, delay: 0.3 });
          const line = sceneLineFor(ev.raceId, 'evolved');
          if (unit) {
            this.celebrateEnemy(unit, '技が進化！');
            if (line) this.speak(unit, line);
          }
          break;
        }
        default:
          break;
      }
    }
  }

  useSkill(e, skillId, ctx) {
    const { B, p } = this;
    const def = SKILL_DEFS[skillId];
    if (!def) return;
    // おかわりの誘いの最中は、ほかの子の技は届かない（構えていた技も取りやめる）
    if (this.encore && e !== this.encore.unit) return;
    recordSkillSeen(p, e.speciesId, skillId);   // 図鑑：見たことのある技
    const nums = B.skills[skillId] ?? {};
    const attr = def.attr ?? this.attrOf(e.speciesId);
    if (!ctx?.choiceResolved && this.offerChoice(e, skillId, (result) =>
      this.useSkill(e, skillId, {
        ...ctx, choiceResolved: true, choiceAnswer: result.answer, choiceDrainMul: result.drainMul, deliberate: result.deliberate
      })
    )) return;

    // 選択肢の結果と、演出の条件（台本の when）
    const answer = ctx?.choiceAnswer ?? null;
    const flags = {
      evolved: isEvolved(p, e.speciesId, skillId),
      accepted: answer === 'accept' || answer === 'timeout',
      timeout: answer === 'timeout',
      resisted: answer === 'resist',
      careless: this.conditions.has('careless')
    };
    let blocked = false;
    if (def.resist === 'contest') {
      // 断る＝押し返す。選択肢が出なかったときも、力比べになる
      if (!flags.accepted) {
        flags.contestWin = this.rollContest(e);
        blocked = flags.contestWin;
      }
      flags.contestLose = !flags.contestWin;
    } else if (def.resist === 'interrupt' && flags.resisted) {
      // 集中して中断する：成功すればカウントは止まる
      flags.interrupted = this.rollInterrupt(e);
      blocked = flags.interrupted;
    } else if (def.resist === 'guard' && flags.resisted) {
      this.guarding = true;   // 身構える：この技の被害を減らし、追加効果を防ぐ
    } else if (def.category === 'special' && !flags.accepted) {
      const bonus = flags.resisted && def.resist === 'dodge' ? B.temptation.resistEvadeBonus * resistBonusMulFor(this, e) : 0;
      const hb0 = this.exp.hero.dir;
      const behind = (e.tx - this.exp.hero.tx) * hb0.dx + (e.ty - this.exp.hero.ty) * hb0.dy < 0;
      if (Math.random() < this.evadeChance(nums, bonus) * (behind ? B.backAttack.evadeMul : 1)) {
        this.missSkill(e, skillId, flags.resisted);
        return;
      }
      if (flags.resisted) this.emit('log', 'choiceBlocked', { name: e.name });
    }

    const FS = B.flashbackScenes;
    const fbN = (this.fbCount = (this.fbCount ?? 0) + 1);
    let crit = false;
    // 柔らかいほど、永続能力「吸い付く肌」があるほど、クリティカル（フラッシュバック）が出やすい
    const sc = softCrit(e.speciesId, attr, B, p);
    const cm = sc.chanceMul * perkMul(p, e.speciesId, 'suctionSkin');
    if (FLASHBACK_STRONG.has(skillId) || def.ultimate) crit = this.requestFlashback('strong', e, attr, def.ultimate ? `${skillId}:${fbN}` : skillId);
    else if (skillId === ctx?.rememberedSkillId) crit = this.requestFlashback('rematch', e, attr, skillId);
    else if (flags.accepted && !flags.timeout && Math.random() < FS.acceptChance * cm) crit = this.requestFlashback('strong', e, attr, `accept:${skillId}:${fbN}`);
    else if (flags.evolved && Math.random() < FS.evolvedChance * cm) crit = this.requestFlashback('strong', e, attr, `evo:${skillId}:${fbN}`);
    else if (def.category === 'special' && Math.random() < FS.specialChance * cm) crit = this.requestFlashback('strong', e, attr, `sp:${skillId}:${fbN}`);
    else if (def.category !== 'bind' && Math.random() < sc.chance * perkMul(p, e.speciesId, 'suctionSkin')) crit = this.requestFlashback('strong', e, attr, `soft:${skillId}:${fbN}`);

    // 離れた所からの誘惑を受け入れた：自分から、あの子の胸の中へ歩いていく
    const RA = B.temptation.rangedAccept;
    flags.deliberate = Boolean(ctx?.deliberate);
    flags.rangedAccept = Boolean(flags.accepted && !flags.deliberate && def.category === 'special' && !def.pull && !def.chargeBind
      && chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > 1);
    // にじり寄る技：主人公の隣まで一気に詰める
    if (def.pull || def.chargeBind) this.pullToward(e, def.chargeBind);
    // 最初は無害な技：蓄積デバフが発症するか、技が進化するまでは被害を出さない
    flags.gentle = Boolean(def.gentle && !flags.evolved && !flags.rangedAccept
      && (!def.cond || this.conditions.value(def.cond.id) < B.conditioning.onsetAt));
    flags.countdown = Boolean(def.countdown);
    const heroBack = this.exp.hero.dir;
    flags.backstab = (e.tx - this.exp.hero.tx) * heroBack.dx + (e.ty - this.exp.hero.ty) * heroBack.dy < 0;
    if (flags.backstab && !blocked && this.backAttackFx(e, skillId, attr)) crit = true;
    flags.critical = Boolean(crit && !blocked);

    let mpMul = 1;
    if (nums.mpRate || nums.expRate) {
      const drainLv = getAbilityLevel(p, e.speciesId, drainAbilityId(attr));
      const loseMp = (p.debuffs.loseHabit.byRace[e.speciesId] ?? 0) * B.habit.loseMpPerStage;
      const soft = softnessEffects(getSoftness(e.speciesId, attr, B, p), B).drainMul;
      mpMul = Math.min(B.bound.absorbCap, (1 + B.battle.drainPerLevel * drainLv) * (1 + loseMp) * soft);
      mpMul *= this.conditions.boost(e.speciesId, 'drain') * this.eco.drainMulFrom(e.speciesId) * drainMulFor(p, e.speciesId, B);
      // 一度負けた相手ほど溶かされる（甘やかしバニーの敗北依存）
      if (nums.loseHabitBonus) mpMul *= 1 + nums.loseHabitBonus * (p.debuffs.loseHabit.byRace[e.speciesId] ?? 0);
      if (flags.careless && nums.carelessBonus) mpMul *= nums.carelessBonus;
      if (flags.backstab && nums.backBonus) mpMul *= nums.backBonus;
      if (flags.backstab) mpMul *= B.backAttack.powerMul;   // 背後からは、どの技も強い
      if (nums.bonusWhen && this.conditions.has(nums.bonusWhen.status)) {
        mpMul *= nums.bonusWhen.mul;
        flags.bonus = true;
      }
    }
    // 敵どうしの絆で強くなった技（能力上昇・こすり合わせた部位の技の強化）
    const bondMul = (e.bondPower ?? 1) * ((e.bondSkillAttrs ?? []).includes(attr) ? (e.bondSkillMul ?? 1) : 1);
    const powerMul = (flags.evolved ? B.skillEvolution.powerMul : 1) * bondMul * (flags.rangedAccept ? RA.drainMul : 1)
      * powerMulFor(this, e, skillId, nums);   // 自信成長・吸収進化・弱点学習・視線ロック
    mpMul *= powerMul;
    if (def.category !== 'bind') mpMul *= B.battle.nonBindPowerMul ?? 1;   // 拘束技以外は強め
    mpMul *= perkMul(p, e.speciesId, 'sweetSuction');   // 永続能力：甘い吸引
    if (flags.backstab) mpMul *= perkMul(p, e.speciesId, 'backTaker');
    if (flags.critical) {
      // フラッシュバックが出た：クリティカル（柔らかいほど・鼓動同調があるほど強い）
      mpMul *= B.critical.powerMul * softCrit(e.speciesId, attr, B, p).power * perkMul(p, e.speciesId, 'heartbeatSync');
      this.criticalFx(e, skillId);
    }
    mpMul *= weakShareMulFor(p, e.speciesId, attr, B);   // 仲間と教え合った弱点
    let stage = normalizeStage(SKILL_STAGES[skillId], def.category, B.stage);
    if (ctx?.preFlashed) stage = { ...stage, flashSec: 0 };
    this.director.start({
      stage,
      payload: {
        e, skillId, def, nums, attr, ctx, mpMul, powerMul, flags, blocked,
        choiceDrainMul: ctx?.choiceDrainMul ?? 1,
        skillName: this.skillLabel(skillId, e),
        total: { hp: 0, mp: 0, exp: 0 },
        mpEmptyLogged: false
      }
    });
    this.actedThisTurn = true;
  }
  witness(gain) {
    const { B } = this;
    const hero = this.exp.hero;
    for (const u of this.exp.units) {
      if (u.kind !== 'ally') continue;
      const st = this.save.currentRun.allies[u.speciesId];
      if (!st || st.status !== 'ACTIVE') continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > B.ally.witnessRange) continue;
      const rate = B.ally.charmRate[u.speciesId] ?? 1;
      st.charmGauge = Math.min(100, Math.round((st.charmGauge + gain * rate) * 10) / 10);
    }
  }

  abilityEvents(events) {
    for (const ev of events) {
      if (ev.kind !== 'raceAbilityGrow') continue;
      this.emit('log', 'raceAbilityGrow', {
        name: ENEMIES_BY_ID[ev.raceId].name,
        ability: RACE_ABILITIES_BY_ID[ev.abilityId].name,
        level: ev.level
      });
    }
  }

  // ---- 仲間 ----
  // 戻り値: 行動したら true（その場合、移動はしない）
  allyAct(u) {
    const { B } = this;
    if (u.speciesId !== 'priest') return false;
    const st = this.save.currentRun.allies[u.speciesId];
    if (!st || st.status !== 'ACTIVE') return false;
    const hs = this.hs;
    const hero = this.exp.hero;
    if (hs.hp <= 0) return false;

    st.turnCounter = Math.min(B.priest.actEveryTurns, (st.turnCounter ?? 0) + 1);
    if (st.turnCounter < B.priest.actEveryTurns) return false;
    if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > B.ally.healRange) return false;
    st.turnCounter = 0;

    const heal = Math.min(hs.maxHp - hs.hp, Math.max(1, Math.round(hs.maxHp * B.priest.healRate)));
    hs.hp += heal;
    const buffId = BUFF_IDS[Math.floor(Math.random() * BUFF_IDS.length)];
    this.buffs.add(buffId);
    this.actedThisTurn = true;

    const d = this.nextDelay();
    const hb = this.body(hero);
    this.emit('anim', { unit: u, tag: 'cast', delay: d });
    this.fx({ type: 'sparkle', delay: d + 0.3, x: hb.x, y: hb.y });
    this.fx({ type: 'ring', delay: d + 0.3, x: hb.x, y: hb.y - 10, r: 48 });
    if (heal > 0) {
      this.fx({ type: 'damage', delay: d + 0.35, x: hb.x, y: this.head(hero).y, text: `+${heal}`, style: 'heal' });
    }
    this.fx({ type: 'damage', delay: d + 0.5, x: hb.x, y: this.head(hero).y - 26, text: BUFFS[buffId].label, style: 'heal' });
    this.emit('se', { id: 'priestCast', tx: u.tx, ty: u.ty, delay: d + 0.3, ally: true });
    this.emit('se', { id: 'buffGain', delay: d + 0.6 });
    this.emit('log', 'allyHeal', { ally: ALLY_NAMES[u.speciesId] ?? u.name, amount: heal });
    this.emit('log', 'priestBuff', {
      ally: ALLY_NAMES[u.speciesId] ?? u.name,
      buff: BUFFS[buffId].label,
      turns: B.buffs.durationTurns
    });
    this.emit('persist');
    return true;
  }

  // ---- ターンの終わり ----
  endTurn() {
    this.eco.endTurn();
    const { B } = this;
    const hs = this.hs;
    const hero = this.exp.hero;
    const threat = this.exp.units.some(
      (u) => u.kind === 'enemy' && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2
    );

    if (!this.bound) this.climax.onHeroTurnEnd({ voluntary: !this.autoTurn });
    this.stage5Turn();
    this.autoTurn = false;
    const hadBuffs = this.buffs.items.length > 0;
    this.buffs.tick();

    // 罠は時間がたつと消える
    if (this.exp.traps?.length) {
      for (const t of this.exp.traps) t.turns -= 1;
      this.exp.traps = this.exp.traps.filter((t) => t.turns > 0);
    }
    const near = new Set();
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy') continue;
      if (u.choiceCooldown > 0) u.choiceCooldown -= 1;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= B.conditioning.nearRange) near.add(u.speciesId);
    }
    this.handleEvents(this.conditions.tickTurn(near), null, null);

    for (const u of this.exp.units) {
      if (u.cooldown > 0) u.cooldown -= 1;
      if (u.kind !== 'ally') continue;
      const st = this.save.currentRun.allies[u.speciesId];
      if (!st) continue;
      st.mp = Math.min(B.ally.mp, st.mp + B.ally.mpRegenPerTurn);
      if (!threat) st.charmGauge = Math.max(0, st.charmGauge - B.ally.charmDecay);
    }
    if (!threat && hs.hp > 0) {
      if (this.climax.hpRegenScale() > 0) {
        hs.hp = Math.min(hs.maxHp, hs.hp + Math.max(1, Math.round(hs.maxHp * B.battle.regenRate)));
      }
      hs.mp = Math.min(hs.maxMp, hs.mp + Math.max(1, Math.round(hs.maxMp * B.battle.regenRate)));
    }
    if (this.escapeInvulnTurns > 0) {
      this.escapeInvulnTurns -= 1;
      for (const u of this.exp.units) u.bindImmune = false;
    }
    this.save.currentRun.buffs = this.buffs.serialize();
    if (hadBuffs) this.emit('persist');
  }

  // ---- 敗北 ----
  // 敗北の搾取：倒れた主人公から、まわりの敵が経験値を吸い尽くし、癖を刻み込む。
  // 演出の長さ（秒）を返す。finalizeDefeat はその後に呼ぶ
  // onDone：演出がすべて終わったら呼ぶ（拘束の演出は長さが決まらないため）。戻り値は、決まった長さのときの秒数（拘束の演出なら -1）
  defeatHarvest(onDone = null) {
    const d = this.defeated;
    if (!d || this.harvest) return 0;
    const { B, p, hs } = this;
    const H = B.defeatHarvest;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const near = (u) => Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty));
    const present = this.exp.units
      .filter((u) => u.kind === 'enemy' && (this.exp.map.isVisible(u.tx, u.ty) || near(u) <= H.range))
      .sort((a, b) => near(a) - near(b))
      .slice(0, H.maxEnemies);
    const cause = present.find((u) => u.speciesId === d.raceId) ?? null;
    // 拘束していた子たち（とどめの子も含む）。みんなが吸い尽くしに加わり、代償も刻む
    const binderUnits = (d.binders ?? []).map((b) => b.unit).filter((u) => this.exp.units.includes(u));
    for (const u of binderUnits) if (!present.includes(u)) present.push(u);
    const culprits = [...new Set([...(cause ? [cause] : []), ...binderUnits])];
    const harvest = { expLost: 0, levelsLost: 0, debuffs: [], enemies: present.map((u) => u.name), gold: 0 };
    // 所持金は、すべて貢がされる
    const run = this.save.currentRun;
    if (run.gold > 0) {
      harvest.gold = run.gold;
      p.tributes ??= {};
      p.tributes[d.raceId] = (p.tributes[d.raceId] ?? 0) + run.gold;
      run.gold = 0;
      this.later(0.9, () => {
        const target = cause ?? present[0];
        if (!target) return;
        this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: this.head(target), shapes: ['dot', 'dot', 'heart'], colors: ['#ffd36b', '#fff2b0', '#ff4fa3'], count: 26, size: [4, 8], life: 0.8, glow: true });
        this.fx({ type: 'damage', x: hb.x, y: hy - 100, text: `-${harvest.gold}G`, style: 'mp', big: true });
        this.emit('se', { id: 'coinTribute' });
      });
    }
    this.harvest = harvest;
    this.clearChoice();
    this.director.clear();

    // 拘束していた子がいれば：もう一度抱きすくめられ、絶頂が終わるまで吸われ続ける
    const showUnits = H.bindShow ? binderUnits.slice(0, B.bound.maxBinders) : [];
    // 暗転と、勝ち誇る声
    this.fx({ type: 'wash', color: '#3a0030', alpha: 0.45, mode: 'full', life: showUnits.length ? 2.4 : H.firstWaveSec + H.waves * H.waveGapSec + H.tailSec + 0.6, inSec: 0.4 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 80, text: '敗北……', color: '#ff4fa3', size: 46, life: 2.2, rise: 10 });
    this.emit('se', { id: 'levelDown', gain: 1.2 });
    this.emit('se', { id: 'temptPrelude', delay: 0.3, gain: 0.8 });
    const speaker = cause ?? present[0];
    if (speaker) this.later(0.6, () => this.speak(speaker, sceneLineFor(speaker.speciesId, 'defeat')));
    // 拘束していたほかの子たちも、順に勝ち誇る
    culprits.filter((u) => u !== speaker).forEach((u, i) => this.later(1.3 + 0.8 * i, () => { if (this.exp.units.includes(u)) this.speak(u, sceneLineFor(u.speciesId, 'defeat')); }));
    if (culprits.length > 1) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 120, text: `拘束していた ${culprits.length} 人が、群がってくる……`, color: '#ff4fa3', size: 24, life: 2.0 });
    // とどめを刺した子と、拘束していた子たちの永続能力が強くなる
    for (const u of culprits) this.growPerkOf(u);

    if (showUnits.length) {
      this.later(H.bindShow.startDelaySec, () => this.startDefeatShow(showUnits, () => {
        this.defeatMarks(d, present, culprits, cause);
        this.later(H.tailSec, () => onDone?.());
      }));
      return -1;
    }

    // 吸い尽くす：何度かに分けて、全員で経験値を吸い上げる
    const waves = H.waves;
    const total = B.battle.expDrainBase * H.expRate * (1 + H.perEnemy * Math.max(0, present.length - 1));
    for (let w = 0; w < waves; w++) {
      this.later(H.firstWaveSec + w * H.waveGapSec, () => {
        const res = loseHeroExp(hs, Math.round(total / waves), {
          needFn: (lv) => expNeeded(lv, B), levelUp: B.battle.levelUp, minLevel: 1, keepHp: true
        });
        harvest.expLost += res.lost;
        harvest.levelsLost += res.levelsLost;
        if (res.lost > 0) this.emit('heroExpDrained', { amount: res.lost, levelsLost: res.levelsLost, level: hs.level });
        const takers = present.filter((u) => this.exp.units.includes(u));
        for (const u of takers) {
          const th = this.theme(u);
          const eb = this.body(u);
          this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: this.head(u).y + 20 },
            shapes: ['heart', 'dot', 'heartLine'], colors: ['#b85cff', th.main, '#ffd6ec'], count: 18, size: [5, 10], life: 0.8, spread: 30, glow: true });
          this.later(0.7, () => this.gainDrainExperience(u, (res.lost * H.shareMul) / takers.length));
        }
        this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['heart', 'heartLine'], colors: ['#b85cff', '#ff4fa3', '#ffd6ec'],
          count: 20 + 6 * w, speed: [100, 260], size: [5, 11], life: 1.0, gravity: 60, glow: true });
        if (res.lost > 0) this.fx({ type: 'damage', x: hb.x + (w - 1) * 40, y: hy - 40 - w * 20, text: `EXP -${res.lost}`, style: 'exp', big: true });
        this.fx({ type: 'shake', power: 0.5 + 0.2 * w });
        this.emit('se', { id: 'expDrained', gain: 1 + 0.08 * w });
        this.emit('se', { id: 'expSquish', delay: 0.15, gain: 1.1 });
        this.emit('drainPulse', { strength: 1 });
        if (takers.length && w % 2 === 1) {
          const u = takers[Math.floor(Math.random() * takers.length)];
          this.speak(u, HARVEST_LINES[Math.min(HARVEST_LINES.length - 1, Math.floor((w / waves) * HARVEST_LINES.length))]);
        }
        if (w === waves - 1) this.fx({ type: 'callout', x: hb.x, y: hy - 130, text: 'ぜんぶ、吸い尽くされた……', color: '#b85cff', size: 30, life: 2.0, rise: 12 });
      });
    }

    // 癖を刻み込む：まわりにいた敵の負け癖・蓄積デバフ・チャームポイントの耐性
    const markAt = H.firstWaveSec + waves * H.waveGapSec + 0.2;
    this.later(markAt, () => this.defeatMarks(d, present, culprits, cause));
    this.later(markAt + H.tailSec, () => onDone?.());
    return markAt + H.tailSec;
  }

  // 敗北の演出：拘束していた子たちに、もう一度抱きすくめられる。絶頂が終わるまで、ふだんよりずっと深く吸われ続ける
  startDefeatShow(units, onEnd) {
    const { B } = this;
    const S = B.defeatHarvest.bindShow;
    const d = this.defeated;
    const alive = units.filter((u) => this.exp.units.includes(u));
    if (!alive.length) { onEnd(); return; }
    const hero = this.exp.hero;
    const binders = alive.map((u) => {
      const bd = (d?.binders ?? []).find((x) => x.unit === u);
      const skillId = bd?.skillId ?? ENEMIES_BY_ID[u.speciesId]?.bindSkills?.[0];
      return { unit: u, skillId, attr: bd?.attr ?? SKILL_DEFS[skillId]?.attr ?? this.attrOf(u.speciesId) };
    });
    this.bound = {
      binders, defeatShow: true, onShowEnd: onEnd, isBackBind: false, elapsed: 0, sincePulse: 0, pulseTimer: 0, idleSec: 0,
      surrenderRate: 1, escapeProgress: 0, requiredClicks: 1, choiceDrainMul: S.drainMul, selfLocked: true
    };
    for (const b of binders) {
      b.unit.setDir(hero.tx - b.unit.tx, hero.ty - b.unit.ty);
      this.emit('anim', { unit: b.unit, tag: bindTag(hero.tx - b.unit.tx, hero.ty - b.unit.ty) });
    }
    this.emit('anim', { unit: hero, tag: 'bound' });
    this.emit('boundStart', { binder: binders[0].unit, skillId: binders[0].skillId, isBackBind: false, defeatShow: true });
    const hb = this.body(hero);
    const th = this.theme(binders[0].unit);
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: binders.length > 1 ? `${binders.length}人に抱きすくめられて……もう、終わるまで離してもらえない` : 'もう一度、抱きすくめられて……終わるまで、離してもらえない', color: th.main, size: 24, life: 2.2, rise: 10 });
    this.later(0.4, () => this.speak(binders[0].unit, 'まだ終わりじゃないよ？ ……最後に、いちばん深いところまで吸ってあげる♡'));
    this.emit('log', 'defeatBindShow', { names: binders.map((b) => b.unit.name).join('と') });
    // 絶頂（HP は減らない）。ふだんより長く
    this.climax.startForced(climaxDurationSec(this.save.currentRun.climaxCount ?? 0) * S.durationMul);
  }

  // 絶頂が終わった：離されて、倒れ込む
  endDefeatShow() {
    const bound = this.bound;
    if (!bound?.defeatShow) return;
    const onEnd = bound.onShowEnd;
    this.bound = null;
    this.emit('bindFormation', { formation: null });
    this.emit('boundEnd', { escaped: false, defeated: true });
    this.emit('anim', { unit: this.exp.hero, tag: 'down' });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 130, text: 'ぜんぶ、吸い尽くされた……', color: '#b85cff', size: 30, life: 2.0, rise: 12 });
    this.emit('persist');
    onEnd?.();
  }

  // 敗北の代償を刻む（負け癖・蓄積デバフ・贈り物・耐性・拠点の強化）
  defeatMarks(d, present, culprits, cause) {
    const { B, p } = this;
    const H = B.defeatHarvest;
    const harvest = this.harvest;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    {
      const byRace = p.debuffs.loseHabit.byRace;
      const seenRace = new Set([d.raceId]);
      for (const u of present) {
        if (seenRace.has(u.speciesId)) continue;
        seenRace.add(u.speciesId);
        if (Math.random() >= H.bystanderLoseChance) continue;
        const before = byRace[u.speciesId] ?? 0;
        if (before >= B.habit.loseMax) continue;
        byRace[u.speciesId] = before + 1;
        harvest.debuffs.push(`負け癖・${u.name} ${before} → ${before + 1}`);
        this.emit('log', 'loseHabitUp', { name: u.name, stage: before + 1 });
      }
      // 拘束していたほかの子たちも、負かした子と同じように刻む（負け癖・永続デバフ・贈り物）
      for (const u of culprits) {
        if (u.speciesId === d.raceId) continue;
        const before = byRace[u.speciesId] ?? 0;
        const next = Math.min(B.habit.loseMax, before + 1 + (H.causeLoseExtra ?? 0));
        if (next > before) {
          byRace[u.speciesId] = next;
          harvest.debuffs.push(`負け癖・${u.name} ${before} → ${next}`);
          this.emit('log', 'loseHabitUp', { name: u.name, stage: next });
        }
        const cid = Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === u.speciesId);
        if (cid) {
          const ev = [];
          const n = (B.conditioning.defeatOnsets ?? 1) + perkStep(p, u.speciesId, 'deepMark');
          for (let k = 0; k < n; k++) ev.push(...this.conditions.markOnset(cid, `defeat:${p.runCount}:${u.speciesId}:${k}`));
          if (ev.length) {
            harvest.debuffs.push(`${condStageLabel(cid, this.conditions.stage(cid))}に悪化`);
            this.handleEvents(ev, u, null);
          }
        }
        if (H.forceGift) {
          const binder = (d.binders ?? []).find((x) => x.unit === u);
          const gift = this.eco.forceGift(u, binder?.attr ?? this.attrOf(u.speciesId));
          if (gift) harvest.debuffs.push(`${gift.name}を着けられた（${gift.level}段）`);
        }
      }
      // 負かした敵の負け癖は、さらに深く
      if (H.causeLoseExtra) {
        const before = byRace[d.raceId] ?? 0;
        const next = Math.min(B.habit.loseMax, before + H.causeLoseExtra);
        if (next > before) {
          byRace[d.raceId] = next;
          harvest.debuffs.push(`負け癖・${ENEMIES_BY_ID[d.raceId]?.name ?? d.raceId} ${before} → ${next}`);
          this.emit('log', 'loseHabitUp', { name: ENEMIES_BY_ID[d.raceId]?.name ?? d.raceId, stage: next });
        }
      }
      // まわりの敵の蓄積デバフが、どっと溜まる
      if (H.condFill) {
        const done = new Set();
        for (const u of present) {
          const cid = Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === u.speciesId);
          if (!cid || done.has(cid)) continue;
          done.add(cid);
          this.handleEvents(this.conditions.gain(cid, H.condFill, { floorKey: this.floorKey() }), u, null);
        }
      }
      // 雪辱ポイントで得た永続能力まで、吸われる
      for (let i = 0; i < (B.rpDrain.defeatCount ?? 0); i++) {
        const thief = (i === 0 ? cause : null) ?? present[i % Math.max(1, present.length)];
        const r = thief ? this.eco.drainBaseUpgrade(thief) : null;
        if (r) harvest.debuffs.push(`${r.name} ${r.before} → ${r.after}段（拠点の強化を吸われた）`);
      }
      // 負かした敵が、贈り物（呪いの装備）を着けさせる
      if (H.forceGift && cause) {
        const gift = this.eco.forceGift(cause, this.attrOf(cause.speciesId));
        if (gift) harvest.debuffs.push(`${gift.name}を着けられた（${gift.level}段）`);
      }
      // 負かした敵の蓄積デバフ：発症を1回ぶん刻む（永続段階へ近づく）
      const condId = Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === d.raceId);
      if (condId) {
        // 負かした子の蓄積デバフは、負けただけで永続段階が進むくらい深く刻まれる
        const events = [];
        const nMark = (B.conditioning.defeatOnsets ?? 1) + perkStep(p, d.raceId, 'deepMark');
        for (let k = 0; k < nMark; k++) events.push(...this.conditions.markOnset(condId, `defeat:${p.runCount}:${k}`));
        const st = this.conditions.stage(condId);
        harvest.debuffs.push(events.length
          ? `${condStageLabel(condId, st)}に悪化`
          : `${CONDITIONS[condId].name}が体に染みついた`);
        if (events.length && cause) this.handleEvents(events, cause, null);
      }
      // その場にいたほかの子の蓄積デバフにも、発症が刻まれる
      const marked = new Set([condId, ...culprits.map((u) => Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === u.speciesId))]);
      for (const u of present) {
        const cid = Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === u.speciesId);
        if (!cid || marked.has(cid)) continue;
        marked.add(cid);
        const ev = [];
        for (let k = 0; k < (B.conditioning.bystanderOnsets ?? 0); k++) ev.push(...this.conditions.markOnset(cid, `defeat:${p.runCount}:by:${k}`));
        if (ev.length) {
          harvest.debuffs.push(`${condStageLabel(cid, this.conditions.stage(cid))}に悪化`);
          this.handleEvents(ev, u, null);
        }
      }
      // まわりの敵のチャームポイントの耐性が、さらに下がる
      const attrs = new Set();
      for (const u of present) for (const a of charmAttrsOf(u.speciesId)) attrs.add(a);
      for (const attr of [...attrs].slice(0, H.maxResistAttrs)) {
        const cur = p.resistances[attr] ?? 0;
        const next = Math.max(B.resist.floor, cur - H.resistDrop);
        if (next === cur) continue;
        p.resistances[attr] = next;
        harvest.debuffs.push(`${ATTRS[attr].label}耐性 ${cur} → ${next}`);
      }
      this.fx({ type: 'wash', color: '#c2006b', alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.2 });
      this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: 'heart', color: '#ff2d86', sub: '#ffd6ec', r: 90, life: 2.0, spin: 1.5 });
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 70, text: '負け癖が刻まれていく……', color: '#ff4fa3', size: 26, life: 1.8, rise: 16 });
      this.emit('se', { id: 'debuffDeepen' });
      this.emit('se', { id: 'conditionPermanent', delay: 0.35 });
      this.emit('persist');
    }
  }

  // 学習（カモ度・最後に負けた技）と、癖・耐性の悪化を記録する。ランのリセットは呼び出し側
  finalizeDefeat() {
    const d = this.defeated;
    if (!d) return;
    const { B, p } = this;
    const run = this.save.currentRun;

    const present = this.exp.units
      .filter((u) => u.kind === 'enemy' && this.exp.map.isVisible(u.tx, u.ty))
      .map((u) => u.speciesId);
    this.emit('learning', recordDefeat(p, {
      causeRaceId: d.raceId,
      skillId: d.skillId,
      defeatType: 'beatenDown',
      presentRaceIds: present,
      run: p.runCount,
      floor: run.floor
    }, B));

    const byRace = p.debuffs.loseHabit.byRace;
    const beforeLose = byRace[d.raceId] ?? 0;
    byRace[d.raceId] = Math.min(B.habit.loseMax, (byRace[d.raceId] ?? 0) + 1 + perkStep(p, d.raceId, 'habitRoots'));
    this.emit('log', 'loseHabitUp', { name: d.name, stage: byRace[d.raceId] });
    this.deepenDebuff(`lose:${d.raceId}`, `負け癖・${d.name}`);

    // 拘束していたほかの子たちへの負け癖・その部位の耐性も
    for (const bd of d.binders ?? []) {
      if (bd.raceId === d.raceId) continue;
      byRace[bd.raceId] = Math.min(B.habit.loseMax, (byRace[bd.raceId] ?? 0) + 1 + perkStep(p, bd.raceId, 'habitRoots'));
      this.emit('log', 'loseHabitUp', { name: bd.name, stage: byRace[bd.raceId] });
      const a2 = bd.attr === 'all' ? 'mouth' : bd.attr;
      if (a2 !== (d.attr === 'all' ? 'mouth' : d.attr) && p.resistances[a2] !== undefined) {
        const c2 = p.resistances[a2];
        p.resistances[a2] = Math.max(B.resist.floor, c2 - Math.round(B.battle.defeatResistDrop * perkMul(p, bd.raceId, 'resistBreak')));
        if (p.resistances[a2] !== c2) this.emit('log', 'resistDown', { attr: ATTRS[a2].label, from: c2, to: p.resistances[a2] });
      }
    }
    const attr = d.attr === 'all' ? 'mouth' : d.attr;
    const cur = p.resistances[attr] ?? 0;
    const next = Math.max(B.resist.floor, cur - Math.round(B.battle.defeatResistDrop * perkMul(p, d.raceId, 'resistBreak')));
    if (next !== cur) {
      p.resistances[attr] = next;
      this.emit('log', 'resistDown', { attr: ATTRS[attr].label, from: cur, to: next });
      this.deepenDebuff(`res_${attr}`, `${ATTRS[attr].label}耐性`);
    }

    p.stats.defeatCount += 1;
    // 拠点の強化に使う雪辱ポイント
    const rpGain = this.eco.rpForDefeat(run.floor, this.runStats().climaxes);
    p.rp = (p.rp ?? 0) + rpGain;
    this.lastRpGain = rpGain;
    // 図鑑・回想部屋：どの技で何回負けたか
    const entry = p.codex.entries[d.raceId];
    if (entry && d.skillId) {
      entry.defeatsBySkill ??= {};
      entry.defeatsBySkill[d.skillId] = (entry.defeatsBySkill[d.skillId] ?? 0) + 1;
    }
    this.emit('defeatRecap', this.buildDefeatRecap(d, beforeLose));
    p.runCount += 1;
    this.defeated = null;
    this.harvest = null;
    this.stunTurns = 0;
    this.clearChoice();
    this.director.clear();
    this.climax.reset();
    this.buffs.clear();
    this.flashback.reset();
    this.emit('persist');
  }
}
