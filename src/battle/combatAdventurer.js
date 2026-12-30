// File: src/battle/combatAdventurer.js
// 冒険者（味方の NPC。data/adventurers.js）と、女の子たちとのやりとり。Combat に mixin で取り込む。
//   女の子は、近くの見えている冒険者を狙う：隣まで来ると捕まえる（捕まえるのは、主人公から見えているときだけ）。
//   捕まえたら、こすり合わせのようにリアルタイムで吸う（40〜60 秒で吸い尽くす）。離れても・主人公が拘束されても続く。
//   吸っている子に攻撃を当てると、放させられる。
//   吸い尽くされた冒険者は倒れ、男は去り、女の子は堕ちて敵になる（exploration.finishAdventurer）。
//   見入る：吸われている冒険者にカーソルを合わせ続けると、吸われる速さが上がり、MP が抜けて経験値が濃くなる。
//   堕ちた子（元・冒険者。enemies.js の npcOnly）は、冒険者をよく狙い、速く吸う。
// 冒険者の状態は unit.adv：{ def, vigor（0〜1）, level0, binders[], down, stun, met, watchSec, ... }
import { bindTag } from './combatShared.js';
import { GUARANTOR_TEASE } from './combatSpite.js';
import { WITCH_LINES } from '../data/companions.js';
import { eventHostOf } from './girls/girlEvent.js';
import { chebyshev, DIRS8 } from '../dungeon/gridMath.js';
import { reachOk } from '../dungeon/levels.js';
import { conditionOfRace } from './economy.js';
import { expNeeded } from './damage.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { enemyLevelUp } from './enemyStats.js';
import { ITEMS } from '../data/shopCatalog.js';
import {
  FALLEN_ABILITIES, ADVENTURER_FAN_LINES, ADVENTURER_GIFTS, advRank,
  ADVENTURER_CAUGHT, ADVENTURER_DRAIN_LINES, ADVENTURER_WATCH_LINES, ADVENTURER_EMPTY_LINES, ADVENTURER_FALL_LINES
} from '../data/adventurers.js';
import { pick, pickLine } from '../core/util.js';

const between = ([a, b]) => a + Math.random() * (b - a);
/** 堕ちた子（元・冒険者） */
export const isFallen = (u) => Boolean(ENEMIES_BY_ID[u?.speciesId]?.npcOnly && !ENEMIES_BY_ID[u?.speciesId]?.summonOnly);   // 召喚の子（2026-12-12）は、元・冒険者ではない
/** 堕ちた子の特別な能力（'blessing' / 'fanService' / 'hunter'）。無ければ null */
export const fallenAbilityOf = (u) => (u?.kind === 'enemy' ? ENEMIES_BY_ID[u.speciesId]?.fallenAbility ?? null : null);
/** その子が、その能力を持っているか（堕ちた子の能力か、冒険者から吸い取った能力） */
export const hasAbility = (u, id) => u?.kind === 'enemy' && (fallenAbilityOf(u) === id || (u.absorbed ?? []).includes(id));

export const adventurerMethods = {
  adventurers() {
    return this.exp.units.filter((u) => u.kind === 'adventurer');
  },

  /** 女の子に狙われうる冒険者：倒れていない・見えている・まだ群がれる */
  adventurerPrey(a) {
    const st = a.adv;
    if (!st || st.lewdAlly || st.down > 0) return false;   // エロ味方（2026-12-10）：あちら側なので、狙われない
    // 捕まえ始めるのは、見えているときだけ。もう捕まっている冒険者には、見えていなくても群がる
    if (!st.binders.length && !this.exp.map.isVisible(a.tx, a.ty)) return false;
    return st.binders.length < (this.B.adventurer.maxBinders ?? 1);
  },

  /**
   * この子が、次に冒険者を狙うか。狙うならその冒険者、狙わないなら null。
   * 吸っている最中なら、その冒険者（放さない）
   */
  adventurerTargetOf(e) {
    const R = this.B.adventurer;
    if (!R || e.kind !== 'enemy' || this.girlNoNpc?.(e)) return null;
    if (e.npcHold && this.exp.units.includes(e.npcHold)) return e.npcHold;
    if (this.bound?.binders.some((b) => b.unit === e) || e.bonding || e.pendingSkill || e.stunTurns > 0) return null;
    let best = null;
    let bestD = Infinity;
    for (const a of this.adventurers()) {
      if (!this.adventurerPrey(a)) continue;
      const d = chebyshev(e.tx, e.ty, a.tx, a.ty);
      if (d > R.huntRange + (isFallen(e) ? 2 : 0) || d >= bestD) continue;
      if (d > 1 && this.exp.leashBlocked?.(e, a.tx, a.ty) && DIRS8.every((o) => this.exp.leashBlocked(e, a.tx + o.dx, a.ty + o.dy))) continue;   // 持ち場・蜜室から出ないと届かない相手（2026-12-31）
      best = a;
      bestD = d;
    }
    if (!best) return null;
    const hero = this.exp.hero;
    const heroD = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    // 仲間（2026-12-03。combatCompanion.js）：主人公が捕まっている・はぐれている・穢れが濃いほど、狙われる
    if (best.adv?.companion) return (this.bound || !(heroD <= 1 && bestD > 1)) && Math.random() < (this.companionHuntChance?.(e, best, bestD, heroD) ?? 0.3) ? best : null;
    // 主人公のすぐ隣にいるなら、主人公が先
    if (heroD <= 1 && bestD > 1) return null;
    if (isFallen(e)) return best;   // 元・冒険者：かつての仲間を、まっさきに狙う
    return Math.random() < (bestD < heroD ? R.huntCloserChance : R.huntAnyChance) ? best : null;
  },

  /**
   * 冒険者を捕まえる（隣にいるとき）。ほかの子が吸っていれば、群がる。
   * 格（rank）の dodge で、ひらりとかわされることがある（群がる手は半分）。force：必ず捕まる（はじめから捕まっている）
   * @returns {boolean} 捕まえた
   */
  adventurerBind(e, a, { force = false } = {}) {
    const st = a.adv;
    if (st?.lewdAlly) return false;   // エロ味方（2026-12-10）：あちら側なので、捕まらない
    if (this.girlNoNpc?.(e)) return false;   // むちむちギャル：冒険者は吸わない（時間を稼ぐ側）
    const joined = st.binders.length > 0;
    const R = this.B.adventurer;
    const rank = advRank(st.def, this.B);
    if (!force && Math.random() < (rank.dodge ?? 0) * (joined ? 0.5 : 1)) {
      this.adventurerDodged(e, a);
      return false;
    }
    st.binders.push(e);
    st.drainSec ??= between(R.drainSec) * (st.def.vigor ?? 1) * (rank.drainMul ?? 1);
    st.pulseT = R.pulseSec;
    st.lineT ??= between(R.lineEverySec);
    e.npcHold = a;
    e.npcHoldHp = e.hp;
    // 吸うときの部位（拘束技の部位）。頭上の表示に、その子のチャームポイントの一枚絵を出す（ui/npcBindView.js）
    const bindAttr = SKILL_DEFS[ENEMIES_BY_ID[e.speciesId]?.bindSkills?.[0]]?.attr;
    e.npcAttr = bindAttr && bindAttr !== 'all' ? bindAttr : this.attrOf(e.speciesId, 'bust');
    e.setDir(a.tx - e.tx, a.ty - e.ty);
    a.setDir(e.tx - a.tx, e.ty - a.ty);
    this.emit('anim', { unit: e, tag: bindTag(a.tx - e.tx, a.ty - e.ty) });
    this.emit('anim', { unit: a, tag: 'bound' });
    const th = this.theme(e);
    const ab = this.body(a);
    this.fx({ type: 'ring', x: ab.x, y: ab.y, r: 46, squash: 0.6, color: th.main, width: 4, alpha: 0.85, life: 0.5 });
    this.fx({ type: 'burst', x: ab.x, y: ab.y - 20, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow], count: 10, speed: [60, 150], size: [4, 7], life: 0.6, gravity: -40 });
    this.emit('se', { id: 'heartPop', tx: a.tx, ty: a.ty });
    if (joined) {
      this.emit('log', 'advJoin', { name: a.name, enemy: e.name });
      if (this.exp.map.isVisible(a.tx, a.ty)) this.fx({ type: 'callout', delay: 0.15, x: ab.x, y: this.head(a).y - 70, text: `${e.name}も、加わった……`, color: th.main, size: 17, life: 1.4, rise: 8 });
    } else {
      // 捕まった瞬間（2026-12-01）：足もとに大きなハートの紋様・「捕まった――！」・女の子から冒険者へ、ハートが飛びつく
      if (this.exp.map.isVisible(a.tx, a.ty)) {
        const eb = this.body(e);
        this.fx({ type: 'glyph', x: ab.x, y: ab.y + 30, style: 'heart', color: th.main, sub: '#ffd6ec', r: 80, life: 1.6, spin: 2.2 });
        this.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 30 }, to: { x: ab.x, y: ab.y - 30 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffffff'], count: 16, size: [4, 8], life: 0.4, arc: 30, glow: true });
        for (let k = 0; k < 2; k++) this.fx({ type: 'ring', delay: 0.1 + 0.15 * k, x: ab.x, y: ab.y + 6, r: 60 + 40 * k, squash: 0.45, color: k ? '#ffffff' : th.main, width: 5 - 2 * k, alpha: 0.85, life: 0.6 });
        this.fx({ type: 'callout', delay: 0.1, x: ab.x, y: this.head(a).y - 80, text: `${a.name}が、捕まった――！`, color: th.main, size: 24, life: 2.0, wobble: 0.05 });
        this.emit('se', { id: 'bind', tx: a.tx, ty: a.ty, gain: 0.8 });
        this.emit('se', { id: 'bindLock', tx: a.tx, ty: a.ty, gain: 0.85 });   // ガチャ（2026-12-13）
      }
      else this.emit('se', { id: 'warning', gain: 0.45 });   // 見えていない所で捕まった（画面のふちに印。ui/dungeonView.drawNpcSos）
      if (st.companion) {   // 仲間（2026-12-03）：捕まえた子が、いじめる・主人公のそばの子が誘ってくる
        this.companionSay?.(a, 'caught');
        st.perilBrink = false;
        this.companionPerilSe?.(a, 'caught', 0.35 + 0.4 * ((this.companionKegare?.(st.companion) ?? 0) / 100), { by: e });   // 仲間の危機（2026-12-07）：見えていなくても、呼ぶ声が届く
        this.later(0.8, () => { if (st.companion === 'mage' && this.isWitch?.(e)) this.speak(e, pickLine(WITCH_LINES.bind)); else this.companionBully?.(e, a, e.girlLover ? 'lover' : 'bind'); });
        this.later(1.4, () => { if (a.adv.binders.length) this.companionLureOffer?.(a, e); });
      }
      else this.speak(a, pick(ADVENTURER_CAUGHT[st.def.sex] ?? ADVENTURER_CAUGHT.man));
      this.emit('log', 'advCaught', { name: a.name, enemy: e.name });
      this.senseOnBind?.(a);
      if (!force) this.npcRiteRoll?.(e, a);   // 祭壇・泉へ連れていく（2026-12-04。combatNpcRite.js）。はじめから捕まっている場面（囚われの客の間など）は、その場のまま   // 感覚共有（2026-11-30。combatSenseShare.js）：助けたことがある・同じ弱さなら、すぐつながる
    }
    return true;
  },

  /** 冒険者が、捕まえに来た手をひらりとかわした。その子は少しふらつく */
  adventurerDodged(e, a) {
    const R = this.B.adventurer;
    e.stunTurns = Math.max(e.stunTurns ?? 0, R.dodgeStunTurns ?? 0);
    a.setDir(e.tx - a.tx, e.ty - a.ty);
    if (!this.exp.map.isVisible(a.tx, a.ty)) return;
    const ab = this.body(a);
    this.fx({ type: 'callout', x: ab.x, y: this.head(a).y - 40, text: 'ひらり', color: '#9fe3ff', size: 18, life: 0.9, rise: 12 });
    this.emit('se', { id: 'missWhoosh', tx: a.tx, ty: a.ty, gain: 0.6 });
    this.emit('log', 'advDodge', { name: a.name, enemy: e.name });
    if (Math.random() < 0.4) this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['あれ、逃げられちゃった', 'もう、すばしっこい……♡', '次は、逃がさないから', 'ひらりって……♡ 追いかけっこ、好きなの？', 'よけた顔、ちょっと得意げ……かわいい♡'])); });
  },

  /**
   * 毎フレーム（ゲーム内の秒）：捕まっている冒険者は、リアルタイムで吸われる。
   * 離れていても・主人公が拘束されていても続く（見えているときだけ、演出と声を出す）
   */
  adventurerUpdate(dt) {
    if (!(dt > 0) || this.defeated) return;
    const R = this.B.adventurer;
    if (!R) return;
    this.schemeShowTick?.(dt);   // 見せつけ（2026-12-07。combatPlot.js）：主人公の経験値が、もう一人へ流れる
    for (const a of this.adventurers()) {
      const st = a.adv;
      if (st?.absorb) { this.npcAbsorbTick?.(a, dt); continue; }   // 吸収（2026-12-13：リアルタイム。combatNpcAbsorb.js）
      if (!st || st.down > 0 || !st.binders.length) continue;
      // 吸っている子が、倒れた・離れた・こすり合わせを始めた：その子は手を離す
      st.binders = st.binders.filter((e) => {
        const ok = this.exp.units.includes(e) && e.hp > 0 && e.npcHold === a && !e.bonding && chebyshev(e.tx, e.ty, a.tx, a.ty) <= 1;
        if (!ok && e.npcHold === a) {
          e.npcHold = null;
          if (this.exp.units.includes(e)) this.emit('anim', { unit: e, tag: 'stop' });
        }
        return ok;
      });
      if (!st.binders.length) {
        this.emit('anim', { unit: a, tag: 'stop' });
        st.schemeShow = null;   // 見せつけ（2026-12-07）：放されたら終わり
        continue;
      }
      this.adventurerSwarm(a, dt);   // その冒険者を狙っている子は、ターンを待たずに群がってくる
      if (st.rescue && this.companionRescueBound?.(a, dt)) continue;   // 救出の階：儀式で果てさせられる（時間では進まない。2026-12-03）
      const e = st.binders[0];
      // 速さ：二人目が加わる・堕ちた子が吸う・見入られている
      let mul = 1 + R.joinMul * (st.binders.length - 1);
      if (st.binders.some(isFallen)) mul *= R.fallenMul;
      if (st.watchK > 0) mul *= 1 + (R.watch.speedMul - 1) * st.watchK;
      if (st.guarantor && !(st.watchK > 0)) mul *= this.B.spite?.guarantor?.slowMul ?? 0.5;   // 保証人（2026-12-01）：すぐには吸い尽くさず、じっくりいたぶる（見入られているあいだは、見せつけて速く）
      mul *= this.stallMul?.() ?? 1;   // 時間稼ぎ：むちむちギャルに責められているあいだ、速く吸われる
      if (st.companion) mul *= this.companionDrainMul?.(a) ?? 1;
      else { if (st.schemeShow) mul *= this.schemeCfg?.()?.show?.drainMul ?? 1; mul *= this.schemeNpcPairMul?.(a) ?? 1; }   // 連携の企み（2026-12-07。combatPlot.js）：見せつけ・組み合わせの二人で同じ子を
      if (st.rite?.phase === 'rite') mul *= this.B.npcRite?.drainMul ?? 1;   // 捧げの儀式の最中（2026-12-04）
      st.drainMulNow = mul;   // 残り秒の見積もり（ui/npcTurnBanner.js）   // 仲間：女の子の弱いところを知っている子・主人公と同時に（2026-12-03）
      // だんだん激しくなる：吸われた割合は（経った時間 / drainSec）^ escalatePow。はじめは少しずつ、終わりほど一気に
      st.elapsed = (st.elapsed ?? 0) + dt * mul;
      // 捧げの儀式の最中（2026-12-04）：捧げものとして、吸い尽くされる手前（holdProg）で止められる
      if (st.rite?.phase === 'rite' && !st.companion) st.elapsed = Math.min(st.elapsed, Math.max(1, st.drainSec ?? 50) * (this.B.npcRite?.holdProg ?? 0.95));
      if (st.companion) this.companionHeldTick?.(a, dt);   // 仲間（2026-12-11）：リアルタイムで吸われる（ターンぶんに直した秒で数える）
      if (st.down > 0 || !st.binders.length) continue;   // 果てさせられて、倒れた・放された
      const prog = st.companion ? Math.min(0.999, (st.heldTurns ?? 0) / (this.companionClimaxTurns?.() ?? 50)) : Math.min(1, st.elapsed / Math.max(1, st.drainSec ?? 50));   // 仲間：果てるまでの進み（companionHeldTick）
      st.vigor = Math.max(0, 1 - Math.pow(prog, R.escalatePow ?? 1));
      this.npcBindPhaseCheck?.(a, 1 - st.vigor);   // 拘束の段階（2026-12-02。combatNpcAbsorb.js）
      if (st.companion) this.companionBoundTick?.(a, 1 - st.vigor, dt);   // 仲間の喘ぎ（2026-12-03。combatCompanion.js）
      // 秒数ごとに、吸っている子が強くなる（こすり合わせの段階と同じ形。見入られていると早く進む）
      const every = R.stageEverySec ?? 0;
      while (every > 0 && st.vigor > 0 && st.elapsed >= every * ((st.stage ?? 0) + 1)) {
        st.stage = (st.stage ?? 0) + 1;
        this.adventurerStage(a, st.stage);
      }
      const S = R.stream;
      // 2026-12-04：見えていなくても、遠くで吸われている音が聞こえる（小さく・間をあけて）。見えていれば、吸い上げのあいだも細い流れが続く
      if (S) {
        const seen = this.exp.map.isVisible(a.tx, a.ty);
        st.streamT = (st.streamT ?? 0) - dt * Math.min(2, mul);
        if (st.streamT <= 0) {
          st.streamT = (S.fromSec + (S.toSec - S.fromSec) * prog) * (seen ? 1 : S.farSlow ?? 1.6);
          this.emit('se', { id: 'npcSuck', tx: a.tx, ty: a.ty, gain: (S.gain[0] + (S.gain[1] - S.gain[0]) * prog) * (seen ? 1 : S.farGain ?? 0.45), params: { attr: e.npcAttr, k: prog } });
          if (seen) {
            const ab = this.body(a);
            const b = st.binders[Math.floor(Math.random() * st.binders.length)];
            this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 24 }, to: { x: this.body(b).x, y: this.head(b).y + 10 }, shapes: ['heart', 'dot'], colors: [this.theme(b).main, '#ffffff'], count: 2 + Math.round(3 * prog), size: [3, 5], life: 0.45, glow: true });
          }
        }
      }
      st.pulseT = (st.pulseT ?? R.pulseSec) - dt;
      if (st.pulseT <= 0 || st.vigor <= 0) {
        st.pulseT = R.pulseSec * (1 - (R.pulseQuicken ?? 0) * prog);   // 終わりに近いほど、吸い上げの間隔も短く
        this.adventurerPulse(a, mul, prog);
      }
      if (st.vigor <= 0) {
        this.adventurerEmptied(a, e);
        continue;
      }
      // 見えていれば、ときどき主人公に見せつける
      st.lineT = (st.lineT ?? between(R.lineEverySec)) - dt;
      if (st.lineT <= 0) {
        st.lineT = between(R.lineEverySec);
        if (this.exp.map.isVisible(a.tx, a.ty)) {
          if (st.companion && Math.random() >= 0.4) this.companionDrainLine?.(a, e);   // 仲間：吸っている子がいじめる・ほかの子が主人公にささやく（2026-12-03）
          else if (Math.random() < 0.4) this.npcPlea?.(a);   // 冒険者が、助けを呼ぶ（2026-12-02）
          else this.speak(e, pick(st.guarantor ? GUARANTOR_TEASE : st.watchK > 0 ? ADVENTURER_WATCH_LINES : ADVENTURER_DRAIN_LINES));
        }
      }
    }
    if (this.save.currentRun.senseLink) this.senseLinked?.();   // 感覚共有：放された・倒れたら、すぐほどく
    this.lewdAllyTick?.(dt);   // エロ味方（2026-12-10）：捕まったら後ろから・果てたら、からかう
    this.companionTick?.(dt);   // 仲間：主人公が捕まった・限界・果てたのを見て、声をあげる（2026-12-03）
  },

  /** 吸い上げの区切り（pulseSec ごと）：吸った子が育ち、見えていれば演出を出す */
  adventurerPulse(a, mul = 1, prog = 0) {
    const R = this.B.adventurer;
    const st = a.adv;
    const levelBefore = st.shownLevel ?? st.level0;
    const levelNow = this.adventurerLevel(a);
    st.shownLevel = levelNow;
    const lost = levelBefore - levelNow;
    // 見せる経験値は、主人公の経験値の単位。いちばん激しいとき（吸い尽くす直前）の 1 回が、主人公のレベル popupLevels 段分
    const shownExp = this.adventurerPopupExp(prog);
    // 吸った子が育つ（吸ったレベルが多いほど）。ポップアップは、主人公の単位の量
    for (const [i, e] of st.binders.entries()) {
      const share = i ? R.joinMul : 1;
      // ポップアップは、冒険者の頭上の表示の上に 1 つだけ（吸っている子の頭上には出さない。重なって見づらいので）
      const rank = advRank(st.def, this.B);   // まれな冒険者ほど、吸った子がぐんと育つ
      this.gainDrainExperience(e, Math.max(1, lost) * R.growPerLevel * share * (rank.growMul ?? 1), { shared: true, npc: true, shown: 0 });
      // 吸ったレベルの分だけ、その子のレベルが上がる（端数は持ち越す）
      e.npcLevelCarry = (e.npcLevelCarry ?? 0) + Math.max(0, lost) * (R.levelPerNpcLevel ?? 0) * share * (rank.levelMul ?? 1);
      const up = Math.floor(e.npcLevelCarry);
      if (up > 0) {
        e.npcLevelCarry -= up;
        this.adventurerLevelUp(e, up);
      }
      const PW = this.B.npcAbsorb?.pulseWeb;   // 2026-12-02：吸い上げのたび、ウェブも進む
      if (PW) this.treeGain(e, Object.fromEntries(Object.entries(PW).map(([k, v]) => [k, v * share * (rank.growMul ?? 1)])), e);
    }
    this.sensePulse?.(a, prog);   // 感覚共有（2026-11-30）：冒険者のまき散らし・耳の共有・誘い
    if (!this.exp.map.isVisible(a.tx, a.ty) || lost <= 0) return;
    const e = st.binders[0];
    const th = this.theme(e);
    const ab = this.body(a);
    const big = Math.min(1, prog * 1.2);   // 激しくなるほど、演出も大きく
    for (const b of st.binders) {
      this.fx({ type: 'flow', from: { x: ab.x, y: ab.y - 20 }, to: { x: this.body(b).x, y: this.head(b).y + 10 }, shapes: ['heart', 'heartLine', 'dot'], colors: [th.main, th.glow, '#ffffff'], count: Math.round(6 + 4 * mul + 14 * big), size: [4, 7 + 3 * big], life: 0.8, glow: true });
    }
    this.fx({ type: 'damage', delay: 0.1, x: ab.x + (Math.random() - 0.5) * 30, y: this.head(a).y - 205, text: `-${shownExp.toLocaleString()} EXP`, style: 'mp', big: big > 0.5 });   // 頭上の表示の、さらに上
    if (big > 0.6) this.fx({ type: 'ring', x: ab.x, y: ab.y, r: 40 + 20 * big, squash: 0.5, color: th.main, width: 3 + 3 * big, alpha: 0.6, life: 0.4 });
    // 2026-12-01：冒険者がびくっと震え、吸った子の足もとに吸いこみの輪（激しいほど大きく）
    this.emit('anim', { unit: a, tag: 'hit' });
    for (const b of st.binders) {
      const bb = this.body(b);
      this.fx({ type: 'ring', delay: 0.35, x: bb.x, y: bb.y + 18, r: 46 + 26 * big, squash: 0.45, color: this.theme(b).main, width: 3 + 2 * big, alpha: 0.75, life: 0.45 });
      this.fx({ type: 'burst', delay: 0.4, x: bb.x, y: this.head(b).y + 10, shapes: ['heart', 'dot'], colors: [this.theme(b).main, '#9fe3ff', '#ffffff'], count: 6 + Math.round(8 * big), speed: [20, 70], size: [3, 6], life: 0.6, gravity: -40 });
    }
    this.emit('se', { id: 'npcGulp', tx: a.tx, ty: a.ty, gain: 0.45 + 0.1 * Math.min(2, mul) + 0.4 * big, params: { attr: e.npcAttr, k: prog } });   // ごくっ：まとめて吸い込まれる
  },

  /**
   * 1 回の吸い上げで見せる経験値（主人公の経験値の単位）。
   * いちばん激しいとき（吸い尽くす直前・見入られている）が、主人公のいまのレベルから popupLevels 段分。それより多くはならない
   */
  adventurerPopupExp(prog) {
    const R = this.B.adventurer;
    const L = this.hs.level;
    let full = 0;
    for (let k = 0; k < (R.popupLevels ?? 3); k++) full += expNeeded(Math.max(1, L - k), this.B);
    // エスカレートの傾き（吸い尽くす直前を 1）。見入る・二人がかりは、そこへ早くたどり着くだけで、上限は同じ
    const p = R.escalatePow ?? 1;
    const rate = Math.pow(Math.max(0.02, Math.min(1, prog)), p - 1);
    return Math.max(1, Math.round(full * rate));
  },

  /** 冒険者を吸って、レベルが上がった（その子だけ。見えていれば、体の横に「強くなった♡ ウェブ 23/55」。2026-12-25：レベルではなく、ウェブの進み） */
  adventurerLevelUp(e, n) {
    const lvBefore = e.level;
    enemyLevelUp(e, n, this.B);
    if (!this.exp.map.isVisible(e.tx, e.ty)) return;
    const step = this.B.enemy.levelPopupStep ?? 100;
    if (Math.floor(e.level / step) <= Math.floor(lvBefore / step)) return;   // 100 の区切りを越えたときだけ
    const th = this.theme(e);
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x + 34, y: b.y - 6, text: this.growWord(e.speciesId), color: th.main, size: 17, life: 1.0, rise: 10 });   // 体の横（頭上の表示と重ならないように）
    this.emit('se', { id: 'enemyLvMilestone', tx: e.tx, ty: e.ty, gain: 0.6 });   // 2026-12-11：SE（前は無音）
    this.fx({ type: 'burst', x: b.x, y: this.head(e).y, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow], count: 6, speed: [50, 110], size: [4, 7], life: 0.7, gravity: -50 });
  },

  /**
   * 冒険者が捕まっている間、その冒険者を狙っている子（e.npcTarget）は、ターンを待たずに swarmStepSec ごとに 1 歩ずつ寄ってきて、群がる
   */
  adventurerSwarm(a, dt) {
    if (eventHostOf(this)) return;   // ほかの子のイベントの最中は、冒険者をつかまえない（2026-11-23）
    const R = this.B.adventurer;
    const st = a.adv;
    st.swarmT = (st.swarmT ?? R.swarmStepSec) - dt;
    if (st.swarmT > 0) return;
    st.swarmT = R.swarmStepSec;
    for (const e of this.exp.units) {
      if (st.binders.length >= R.maxBinders) return;
      if (e.kind !== 'enemy' || e.npcTarget !== a || e.npcHold || e.hp <= 0 || e.bonding || e.stunTurns > 0 || e.pendingSkill) continue;
      if (this.bound?.binders.some((b) => b.unit === e)) continue;
      const d = chebyshev(e.tx, e.ty, a.tx, a.ty);
      if (d <= 1 && (this.exp.walk?.(a.tx, a.ty) ?? true)) {
        if (!reachOk(this.exp.map, e.tx, e.ty, a.tx, a.ty)) { e.npcTarget = null; continue; }   // 2026-12-09：高台の上と下からは、捕まえない（あきらめる）
        this.adventurerBind(e, a);
        continue;
      }
      if (this.exp.stepTowardUnit?.(e, a)) {
        e.fromX = e.tx;   // ターンの外の 1 歩：その場に置く
        e.fromY = e.ty;
      }
    }
  },

  /** 秒数ごとの強化（stageBoosts。最後の段はくり返す） */
  adventurerStage(a, n) {
    const R = this.B.adventurer;
    const list = R.stageBoosts ?? [];
    if (!list.length) return;
    const S = list[Math.min(n, list.length) - 1];
    const st = a.adv;
    const labels = [];
    for (const u of st.binders) {
      if (S.kind === 'level') {
        enemyLevelUp(u, S.gain, this.B);
      } else if (S.kind === 'power') {
        u.bondPower = Math.max(u.bondPower ?? 1, (u.bondPower ?? 1) * S.mul);
      } else if (S.kind === 'guard') {
        u.toughMul = (u.toughMul ?? 1) * S.mul;   // 主人公から受けるダメージが減る（combatElite.damageTakenMul）
      } else if (S.kind === 'skill') {
        u.bondSkillAttrs = [...new Set([...(u.bondSkillAttrs ?? []), u.npcAttr ?? this.attrOf(u.speciesId)])];
        u.bondSkillMul = Math.max(u.bondSkillMul ?? 1, S.mul);
      }
    }
    const e = st.binders[0];
    if (!e) return;
    const text = S.kind === 'level' ? '能力上昇♡' : S.kind === 'power' ? '吸う力が強くなった♡'
      : S.kind === 'guard' ? 'HP が増えた♡' : `${{ mouth: '口', bust: '胸', hip: '尻', foot: '足', hand: '手' }[e.npcAttr] ?? ''}の技が強化♡`;
    labels.push(text);
    this.emit('log', 'advStage', { enemy: st.binders.map((u) => u.name).join('と'), name: a.name, n, effect: text.replace('♡', '') });
    if (!this.exp.map.isVisible(a.tx, a.ty)) return;
    const th = this.theme(e);
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text, color: th.main, size: 20, life: 1.5 });
    this.fx({ type: 'ring', x: b.x, y: b.y + 30, r: 60, squash: 0.45, color: th.main, width: 4, alpha: 0.75, life: 0.5 });
    this.emit('se', { id: 'pairStage', tx: e.tx, ty: e.ty, gain: 0.7 });
  },

  /** 冒険者を助けた：お礼（技能・アイテム・お金・MP）をもらい、冒険者は地上へ帰っていく */
  adventurerRescued(a) {
    const R = this.B.adventurer.rescue;
    const gift = ADVENTURER_GIFTS[a.adv.def.id] ?? { kind: 'gold', line: 'ありがとう、助かったよ' };
    const b = this.body(a);
    const y = this.head(a).y;
    const names = [];
    const giveItem = (id) => {
      if (!id || !ITEMS[id]) return;
      this.p.consumables[id] = (this.p.consumables[id] ?? 0) + R.items;
      names.push(`${ITEMS[id].name}${R.items > 1 ? ` ×${R.items}` : ''}`);
    };
    if (gift.kind === 'gold') {
      const n = this.eco.gainGold((R.gold[0] + Math.random() * (R.gold[1] - R.gold[0])) * (gift.mul ?? 1) * Math.max(1, this.save.currentRun.floor ?? 1), b.x, y - 30);
      names.push(`${n}G`);
    } else if (gift.kind === 'mp') {
      const add = Math.min(this.hs.maxMp - this.hs.mp, Math.round(this.hs.maxMp * R.mpRate));
      this.hs.mp += add;
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'flow', from: { x: b.x, y: y + 6 }, to: { x: hb.x, y: this.head(this.exp.hero).y + 6 }, shapes: ['star', 'dot'], colors: ['#9fe3ff', '#ffffff'], count: 12, size: [4, 7], life: 0.7, glow: true });
      this.fx({ type: 'damage', delay: 0.5, x: hb.x, y: this.head(this.exp.hero).y - 20, text: `我慢 +${add}`, style: 'heal' });
      names.push('我慢');
      giveItem(gift.item);
    } else if (gift.kind === 'item') {
      giveItem(gift.item);
    } else if (gift.kind === 'skill') {
      const offered = this.offerRunSkill(`${a.name}のお礼：スキルを 1 つ選ぶ`);
      names.push(offered ? 'スキル' : '');
      if (!offered) {
        const n = this.eco.gainGold(R.gold[1] * Math.max(1, this.save.currentRun.floor ?? 1), b.x, y - 30);
        names.push(`${n}G`);
      }
    }
    this.speak(a, gift.line);
    this.fx({ type: 'callout', x: b.x, y: y - 40, text: 'ありがとう！', color: '#9fe3ff', size: 22, life: 1.5 });
    this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['star', 'dot'], colors: ['#9fe3ff', '#ffffff', '#ffd36b'], count: 16, speed: [60, 160], size: [3, 7], life: 0.9 });
    this.fx({ type: 'poof', delay: 0.9, x: b.x, y: b.y });
    this.emit('se', { id: 'buffGain', gain: 0.7 });
    this.emit('log', 'advRescued', { name: a.name, gift: names.filter(Boolean).join('と') || 'お礼' });
    this.runStats().rescued = (this.runStats().rescued ?? 0) + 1;
    this.senseRemember?.(a);   // 感覚共有：助けた冒険者を覚えておく（次に捕まると、すぐつながる）
    this.emit('persist');
  },

  /** 冒険者を吸い尽くした：その冒険者に応じた能力を得る（data/adventurers.js の absorb） */
  adventurerAbsorb(e, a) {
    const id = a.adv.def.absorb;
    const ab = FALLEN_ABILITIES[id];
    if (!id || !ab || hasAbility(e, id)) return null;
    const A = this.B.fallenAbility[id] ?? {};
    e.absorbed = [...(e.absorbed ?? []), id];
    // その場で効く能力
    if (id === 'noble') {
      enemyLevelUp(e, Math.round(e.level * (A.levelMul - 1)), this.B);
    } else if (id === 'scholar') {
      if (e.advancedSkill) {
        e.advancedSkillUnlocked = true;
        e.drainExp = this.B.enemy.specialUnlockDrain;
      }
      enemyLevelUp(e, A.levelGain, this.B);
    }
    const name = ab.absorbName ?? ab.name;
    this.emit('log', 'advAbsorb', { enemy: e.name, name: a.name, ability: name, desc: ab.desc });
    if (this.exp.map.isVisible(e.tx, e.ty)) {
      const th = this.theme(e);
      const b = this.body(e);
      this.fx({ type: 'callout', se: ['statStolen', 0.6], delay: 0.9, x: b.x, y: this.head(e).y - 70, text: `能力「${name}」を吸い取った`, color: th.accent ?? th.main, size: 20, life: 2.2 });
      this.fx({ type: 'swirl', delay: 0.8, x: b.x, y: b.y - 20, shapes: ['star', 'heart'], colors: ['#ffd36b', th.main, '#ffffff'], count: 16, r0: 70, r1: 8, turns: 1.2, life: 0.8, size: [4, 8], glow: true });
    }
    return id;
  },

  /** 冒険者のいまのレベル（吸われるほど下がる。見た目だけ） */
  adventurerLevel(a) {
    const st = a.adv;
    if (st.companion) return Math.max(1, st.level0 ?? 1);   // 仲間：果てるたびに下がる（2026-12-03）
    return Math.max(1, Math.round(st.level0 * st.vigor));
  },

  /** 吸っている子たちが放す。stun：放された冒険者がふらつくターン数 */
  adventurerRelease(a, { stun = 0, by = null } = {}) {
    const st = a.adv;
    for (const e of st.binders) {
      if (e.npcHold === a) e.npcHold = null;
      if (this.exp.units.includes(e)) this.emit('anim', { unit: e, tag: 'stop' });
      if (by === e || (by == null && this.exp.units.includes(e))) this.emit('log', 'advFreed', { name: a.name, enemy: e.name });
    }
    st.binders = [];
    if (st.rite) this.npcRiteCancel?.(a);   // 捧げの儀式も途切れる（2026-12-04）
    st.stun = Math.max(st.stun, stun);
    if (st.down <= 0) this.emit('anim', { unit: a, tag: stun ? 'hit' : 'stop' });
  },

  /**
   * 主人公の行動のあと（冒険者が動く前）：吸っている子が倒された・攻撃されたら、放させる
   */
  adventurerCheckHolds() {
    const R = this.B.adventurer;
    for (const a of this.adventurers()) {
      const st = a.adv;
      if (!st.binders.length || st.down > 0) continue;
      const gone = st.binders.filter((e) => !this.exp.units.includes(e) || e.hp <= 0);
      const hit = R.releaseOnHit ? st.binders.filter((e) => !gone.includes(e) && e.hp < (e.npcHoldHp ?? e.hp)) : [];
      if (!gone.length && !hit.length) continue;
      for (const e of [...gone, ...hit]) if (e.npcHold === a) e.npcHold = null;
      for (const e of hit) {
        this.emit('anim', { unit: e, tag: 'stop' });
        this.emit('log', 'advFreed', { name: a.name, enemy: e.name });
        this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, 'いったぁ……もう、いいところだったのに'); });
      }
      st.binders = st.binders.filter((e) => !gone.includes(e) && !hit.includes(e));
      if (!st.binders.length) {
        st.stun = Math.max(st.stun, R.stunAfterRelease);
        this.emit('anim', { unit: a, tag: 'hit' });
      }
    }
  },

  /** 吸い尽くされた：倒れる。消える（女の子は堕ちる）のは downTurns ターン後 */
  adventurerEmptied(a, e) {
    if (a.adv?.companion) return this.companionClimax?.(a, e);   // 仲間は、果てる。レベル 1 になったら、さらわれる（2026-12-03。combatCompanion.js）
    if (a.adv?.rite?.phase === 'rite' && this.npcRiteComplete?.(a, e)) return;   // 儀式の最中に吸い尽くされた：そのまま捧げられる（2026-12-04）
    if (a.adv?.rite) a.adv.rite = null;
    const R = this.B.adventurer;
    this.girlEach?.('npcEmptied', a);   // 時間稼ぎが実った（むちむちギャル）
    const st = a.adv;
    st.down = R.downTurns;
    st.fallLevel = Math.max(e.level, 1) + (R.fallLevelAdd ?? 0);
    for (const b of st.binders) {
      if (b.npcHold === a) b.npcHold = null;
      if (this.exp.units.includes(b)) this.emit('anim', { unit: b, tag: 'stop' });
      if (this.exp.units.includes(b) && b !== e) this.adventurerAbsorb(b, a);   // その冒険者に応じた能力を得る（吸収する子は、吸収しきったときに）
    }
    st.binders = [];
    this.emit('anim', { unit: a, tag: 'down' });
    const th = this.theme(e);
    const ab = this.body(a);
    this.fx({ type: 'burst', x: ab.x, y: ab.y - 16, shapes: ['heart', 'heartLine', 'star'], colors: [th.main, th.glow, '#ffffff'], count: 22, speed: [80, 200], size: [4, 8], life: 0.9, gravity: -40, glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: ab.x, y: this.head(a).y - 50, text: st.def.fallenId ? '……♡' : '空っぽ……', color: th.main, size: 30, life: 2.2, wobble: 0.04 });
    // 2026-12-01：冒険者から女の子へ光の柱・女の子の足もとで光が渦を巻く・冒険者の足もとの輪がしぼむ
    if (this.exp.map.isVisible(a.tx, a.ty)) {
      const eb = this.body(e);
      this.fx({ type: 'beam', from: { x: ab.x, y: ab.y - 30 }, to: { x: eb.x, y: eb.y - 30 }, color: '#9fe3ff', width: 14, life: 0.8 });
      this.fx({ type: 'beam', delay: 0.1, from: { x: ab.x, y: ab.y - 30 }, to: { x: eb.x, y: eb.y - 30 }, color: th.main, width: 6, life: 0.9 });
      this.fx({ type: 'swirl', delay: 0.3, x: eb.x, y: eb.y - 20, shapes: ['heart', 'dot', 'star'], colors: [th.main, '#9fe3ff', '#ffffff'], count: 30, r0: 110, r1: 8, turns: 1.6, life: 1.0, size: [4, 9], glow: true });
      this.fx({ type: 'glyph', delay: 0.5, x: eb.x, y: eb.y + 30, style: 'heart', color: th.main, sub: '#ffd36b', r: 70, life: 1.4, spin: 3 });
      for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.15 * k, x: ab.x, y: ab.y + 6, r: 90 - 25 * k, squash: 0.45, color: '#9fe3ff', width: 3, alpha: 0.7, life: 0.5 });
      this.emit('se', { id: 'deepDrainKiss', delay: 0.3, tx: e.tx, ty: e.ty, gain: 0.8 });
    }
    this.emit('se', { id: 'levelDrainKiss', tx: a.tx, ty: a.ty, gain: 0.7 });
    this.emit('log', 'advEmptied', { name: a.name, enemy: e.name });
    // 2026-12-02：すぐには消えない。吸っていた子が、まるごと吸収しはじめる（combatNpcAbsorb.js）
    if (this.npcAbsorbStart?.(a, e)) return;
    if (this.exp.units.includes(e)) this.adventurerAbsorb(e, a);
    if (!st.def.fallenId) this.later(0.6, () => { if (this.exp.units.includes(e)) this.speak(e, pick(ADVENTURER_EMPTY_LINES)); });
    else this.later(0.6, () => { if (this.exp.units.includes(a)) this.speak(a, '……あ、れ……なんだか……♡'); });
  },

  /** 女の子の冒険者が、堕ちて敵になった（exploration.finishAdventurer から） */
  adventurerFallen(enemy, a) {
    const th = this.theme(enemy);
    const b = this.body(enemy);
    this.fx({ type: 'wash', color: th.main, alpha: 0.25, mode: 'full', life: 1.0, inSec: 0.1 });
    this.fx({ type: 'swirl', x: b.x, y: b.y - 20, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow, th.accent], count: 18, r0: 70, r1: 8, turns: 1.4, life: 0.9, size: [4, 8], glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(enemy).y - 50, text: '堕ちた……♡', color: th.main, size: 28, life: 1.8, wobble: 0.1 });
    this.emit('anim', { unit: enemy, tag: 'skill_sexyPose' });
    this.emit('se', { id: 'heartPop', tx: enemy.tx, ty: enemy.ty, gain: 1.0 });
    const lines = ADVENTURER_FALL_LINES[enemy.speciesId] ?? ['……ふふ♡'];
    this.later(0.5, () => { if (this.exp.units.includes(enemy)) this.speak(enemy, pick(lines)); });
    this.emit('log', 'advFallen', { name: a.name, enemy: enemy.name, level: enemy.level });
    const ab = FALLEN_ABILITIES[fallenAbilityOf(enemy)];
    if (ab) {
      this.fx({ type: 'callout', delay: 1.0, x: b.x, y: this.head(enemy).y - 84, text: `特別な能力「${ab.name}」`, color: th.accent, size: 20, life: 2.2 });
      this.emit('log', 'advAbility', { enemy: enemy.name, ability: `${FALLEN_ABILITIES.common.name}・${ab.name}`, desc: `${FALLEN_ABILITIES.common.desc}。${ab.desc}` });
    }
  },

  /**
   * 堕ちた子の、敵の番ごとの能力（行動とは別）。
   *   堕天の祝福：まわりの女の子（自分以外）の HP を癒やす
   */
  // 堕天の祝福：数ターンごとに、まわりの女の子（自分以外）の傷を少し癒やす
  fallenAbilityTurn(e) {
    if (!hasAbility(e, 'blessing')) return;
    const A = this.B.fallenAbility.blessing;
    e.blessT = (e.blessT ?? 0) + 1;
    if (e.blessT < (A.everyTurns ?? 1)) return;
    e.blessT = 0;
    const healed = [];
    for (const u of this.exp.units) {
      if (u === e || u.kind !== 'enemy' || u.hp <= 0 || u.hp >= u.maxHp) continue;
      if (chebyshev(u.tx, u.ty, e.tx, e.ty) > A.range) continue;
      u.hp = Math.min(u.maxHp, u.hp + Math.max(1, Math.round(u.maxHp * A.healPct)));
      healed.push(u);
    }
    if (!healed.length || !this.exp.map.isVisible(e.tx, e.ty)) return;
    const th = this.theme(e);
    for (const u of healed) {
      const b = this.body(u);
      this.fx({ type: 'burst', x: b.x, y: b.y - 24, shapes: ['fluff', 'heart'], colors: ['#ffffff', th.accent, th.main], count: 8, speed: [30, 90], size: [4, 7], life: 0.8, gravity: -50 });
    }
    this.emit('se', { id: 'holyChime', tx: e.tx, ty: e.ty, gain: 0.5 });
  },

  /** ファンサービス：この男の冒険者を、見とれさせている堕ちたアイドル（いなければ null） */
  adventurerIdolOf(a) {
    if (a.adv?.def?.sex !== 'man') return null;
    const A = this.B.fallenAbility.fanService;
    return this.exp.units.find((u) => hasAbility(u, 'fanService') && u.hp > 0
      && chebyshev(u.tx, u.ty, a.tx, a.ty) <= A.lureRange && this.exp.map.isVisible(u.tx, u.ty)) ?? null;
  },

  /** 男の冒険者が、堕ちたアイドルに見とれた（はじめて見とれたときだけ、声とログ） */
  adventurerFanned(a, idol) {
    this.emit('anim', { unit: a, tag: 'trance' });
    if (a.adv.fanOf === idol.id) return;
    a.adv.fanOf = idol.id;
    this.speak(a, pick(ADVENTURER_FAN_LINES));
    this.emit('log', 'advFan', { name: a.name, idol: idol.name });
  },

  /** 冒険者が殴る。当たれば最大 HP の hitShare（1 割）を削る。ただし倒すことはできない（HP は 1 残る） */
  adventurerAttack(a, e) {
    const dmg = Math.max(0, Math.min(e.hp - 1, Math.max(1, Math.round(e.maxHp * (this.B.adventurer.hitShare ?? 0.1) * (advRank(a.adv?.def, this.B).hitMul ?? 1)))));
    a.setDir(e.tx - a.tx, e.ty - a.ty);
    this.emit('anim', { unit: a, tag: a.tx !== e.tx ? 'attack_side' : 'attack_down' });
    const b = this.body(e);
    this.fx({ type: 'impact', delay: 0.08, x: b.x, y: b.y, size: 24 });
    if (dmg > 0) {
      e.hp -= dmg;
      this.fx({ type: 'damage', delay: 0.12, x: b.x, y: this.head(e).y, text: String(dmg), style: 'enemy' });
      this.emit('anim', { unit: e, tag: 'hit', delay: 0.1 });
    }
    this.emit('se', { id: 'thud', tx: e.tx, ty: e.ty, delay: 0.08, gain: 0.6 });
    this.emit('log', 'advHit', { name: a.name, enemy: e.name, dmg: Math.max(0, dmg) });
    if (Math.random() < 0.3) this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['ふふ、くすぐったい♡', 'それで本気？ かわいい♡', 'いけない子……♡ 先に吸ってあげる', 'あん……♡ たたかれるの、きらいじゃないかも', 'じゃましないで？ ……この人のあとで、あなたもね♡'])); });
  },

  /**
   * 見入る（毎フレーム）。a：カーソルの下の、吸われている冒険者（いなければ null）。k：見入っている深さ（0〜1）。dt はゲーム内の秒
   * 見入っているあいだは吸われる速さが上がり（watch.speedMul）、MP が抜けて、経験値が濃くなる
   */
  adventurerWatchTick(a, k, dt) {
    const W = this.B.adventurer?.watch;
    this.senseWatchTick?.(a && k > 0 && a.adv?.binders?.length && !this.bound && !this.solo ? a : null, dt);   // 感覚共有：見入り続けると、つながる
    for (const u of this.adventurers()) if (u !== a && u.adv.watchK) u.adv.watchK = 0;
    if (!W || !a || !(dt > 0) || this.bound || this.defeated || this.solo) {
      if (a?.adv) a.adv.watchK = 0;
      return;
    }
    const st = a.adv;
    if (!st || st.down > 0 || !st.binders.length) return;
    const e = st.binders[0];
    if (!this.exp.units.includes(e)) return;
    st.watchSec = (st.watchSec ?? 0) + dt;
    st.watchK = k;   // 見入っている深さ：吸われる速さが上がる（adventurerUpdate）
    if (!st.watched) {
      st.watched = true;
      this.fx({ type: 'callout', x: this.body(a).x, y: this.head(a).y - 70, text: '見入っている……♡', color: this.theme(e).main, size: 20, life: 1.8 });
      this.emit('se', { id: 'heartPop', gain: 0.7 });
      this.emit('log', 'advWatch', { name: a.name });
      this.later(0.5, () => { if (this.exp.units.includes(e)) this.speak(e, pick(ADVENTURER_WATCH_LINES)); });
      st.watchLineT = W.lineEverySec;
    }
    // MP が抜けて、吸っている子へ
    const hs = this.hs;
    st.watchMpCarry = (st.watchMpCarry ?? 0) + hs.maxMp * W.mpPerSec * (0.5 + 0.5 * k) * dt * this.defMul({ soft: true });
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.floor(st.watchMpCarry)));
    if (mp > 0) {
      st.watchMpCarry -= mp;
      hs.mp -= mp;   // 我慢が削れるだけ（2026-11-27：前は、吸っている子が育った）
    }
    // 経験値が濃くなり、吸っている子の蓄積デバフが進む
    this.addDensity(W.densityPerSec * k * dt);
    const condId = conditionOfRace(e.speciesId);
    if (condId) this.handleEvents(this.conditions.gain(condId, W.condPerSec * k * dt, { floorKey: this.floorKey() }), e, null);
  }
};
