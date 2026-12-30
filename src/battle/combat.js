// File: src/battle/combat.js
// 戦闘の進行（TURN モード）。主人公の攻撃・防御、敵の行動の抽選、仲間の回復、敗北の記録を受け持つ。
// 画面には依存しない。演出は 'fx' / 'anim' / 'se' / 'log' / 'learning' / 'persist' のイベントで外へ渡す。
// メソッドの多くは combat*.js に分けてあり、末尾の mixin で Combat.prototype へ取り込む。
import { Emitter, nowSec } from '../core/util.js';
import { earLickTurnEnd } from './girls/stage4/earLick.js';
import { slimeSleeveTurnEnd } from './girls/slimeSleeve.js';
import { fallLevelOf } from '../data/corruption.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { liftAt } from '../dungeon/levels.js';
import { ClimaxController } from './climaxController.js';
import { BuffManager, BUFFS, BUFF_IDS } from './buffs.js';
import { SkillDirector } from './skillStage.js';
import { FlashbackController } from './flashback.js';
import { HeroConditions } from './conditioning.js';
import { themeOf } from '../data/enemyThemes.js';
import { PairBonds } from './pairBond.js';
import { Economy } from './economy.js';
import { Gaze } from './gaze.js';
import { SelfPress } from './selfPress.js';
import { mixin, ALLY_NAMES, bindTag } from './combatShared.js';
import { ShowStage } from './showStage.js';
import { heroMethods } from './combatHero.js';
import { choiceMethods } from './combatChoice.js';
import { enemyMethods } from './combatEnemy.js';
import { ultimateMethods } from './combatUltimate.js';
import { uniteMethods } from './combatUnite.js';
import { bindMethods } from './combatBind.js';
import { bindPulseMethods } from './combatBindPulse.js';
import { climaxMethods } from './combatClimax.js';
import { soloMethods } from './combatSolo.js';
import { defeatMethods } from './combatDefeat.js';
import { squeezeMethods } from './combatSqueeze.js';
import { scentMethods } from './combatScent.js';
import { densityMethods } from './combatDensity.js';
import { lureMethods } from './combatLure.js';
import { teachMethods } from './combatTeach.js';
import { kamoMethods } from './combatKamo.js';
import { giveUpMethods } from './combatGiveUp.js';
import { comboMethods } from './combatCombo.js';
import { floorMethods } from './combatFloor.js';
import { debuffGlowMethods } from './combatDebuffGlow.js';
import { runSkillMethods } from './combatRunSkill.js';
import { skillMethods } from './combatSkills.js';
import { weaponSkillMethods } from './combatWeaponSkills.js';
import { synergyMethods } from './debuffSynergy.js';
import { duoMethods } from './combatDuo.js';
import { adventurerMethods } from './combatAdventurer.js';
import { eliteMethods } from './combatElite.js';
import { counterMethods } from './combatCounter.js';
import { skillTypeMethods } from './skillTypes.js';
import { intentPlusMethods } from './combatIntents.js';
import { gimmickMethods } from './combatGimmick.js';
import { climaxKindMethods } from './climaxKind.js';
import { treeMethods } from './combatTree.js';
import { linkMethods } from './combatLink.js';
import { uniqueMethods } from './combatUnique.js';
import { floorTrapMethods } from './combatFloorTraps.js';
import { signatureMethods } from './combatSignature.js';
import { girlMethods } from './combatGirls.js';
import { releaseMethods } from './combatRelease.js';
import { aftermathMethods } from './combatAftermath.js';
import { spillMethods } from './combatSpill.js';
import { earLockMethods } from './combatEarLock.js';
import { meadowFloorMethods } from './combatMeadowFloors.js';
import { dungeonTerrainMethods } from './combatDungeonTerrain.js';
import { districtMethods } from './combatDistrict.js';
import { girlComboMethods } from './combatGirlCombo.js';
import { comboSceneMethods } from './combatComboScene.js';
import { plotMethods } from './combatPlot.js';
import { huntMethods } from './combatHunt.js';
import { yieldMethods } from './combatYield.js';
import { milkMethods } from './combatMilk.js';
import { baitMethods } from './combatBait.js';
import { heroFinisherMethods } from './combatHeroFinisher.js';
import { heroSkillFxMethods } from './heroSkillFx.js';
import { safeLoungeMethods } from './combatSafeLounge.js';
import { combatHavenMethods } from './combatHaven.js';   // ボス戦の前のセーフティルーム（2026-12-30）
import { growthMethods } from './combatGrowth.js';
import { aimMethods } from './combatAim.js';
import { enemySynergyMethods } from './combatSynergy.js';
import { weaknessMethods } from './combatWeakness.js';
import { sandwichMethods } from './combatSandwich.js';
import { schemeMethods } from './combatScheme.js';
import { shotMethods } from './combatShots.js';
import { summonMethods } from './combatSummon.js';   // 召喚の子（2026-12-12）
import { refTricksMethods } from './combatRefTricks.js';
import { kneadMethods } from './combatKnead.js';   // もみほぐし（2026-12-15）
import { kickMethods } from './combatKick.js';   // 金的（2026-12-15）
import { finSuckMethods } from './combatFinSuck.js';   // 必殺ゲージに吸いつく（2026-12-16）
import { lagoonMethods } from './combatLagoon.js';   // 水の都の子：床に残る物・塗りたての爪（2026-12-30）
import { lagoonDuoMethods } from './combatLagoonDuo.js';   // 水の都の組み合わせ：床の光が重なる「重ね看板」（2026-12-30）
import { academyMethods } from './combatAcademy.js';   // サキュバス学園の子：続いている搾り取り（腰振り・淫紋・谷間・キスマーク・足指・南京錠。2026-12-18）
import { eastMethods } from './combatEast.js';   // 東洋の町の子：おあずけの札・鈴の札・おくすり・指わっか（2026-12-15）
import { tentacleMethods } from './combatTentacle.js';   // 触手で、レベルの宝石・ウェブに吸いつく（2026-12-17）
import { approachMethods, LED } from './combatApproach.js';   // 敵が動いてから攻める時の、つなぎ（2026-12-29）
import { appearMethods } from './combatAppear.js';   // 女の子が、いきなり現れた（2026-12-17）
import { skillVoiceMethods } from './skillVoice.js';   // 技に重ねる音（魅了・ドレイン。2026-12-28）
import { skillOwnMethods } from './combatSkillOwn.js';   // 技そのものの演出（注射・分身・札・鎖 など。2026-12-17）
import { otamaMethods } from './combatOtama.js';   // おたま肥大魔法（2026-12-15）
import { levelSuckMethods } from './combatLevelSuck.js';   // レベルを直接吸われる演出（2026-12-12）   // 新しい参考資料のしかけ：契約・おあずけ・ささやき・搾りの時間など（2026-12-12）
import { threatMethods } from './combatThreat.js';
import { harvestMethods } from './combatHarvest.js';
import { tacticsMethods } from './combatTactics.js';
import { senseShareMethods } from './combatSenseShare.js';
import { escalationMethods } from './combatEscalation.js';
import { areaMethods } from './combatAreas.js';
import { spiteMethods } from './combatSpite.js';
import { limitMethods } from './combatLimit.js';
import { defenseMethods } from './combatDefense.js';   // 防御力（2026-12-29）
import { breathMethods } from './combatBreath.js';
import { siteClimaxMethods } from './combatSiteClimax.js';
import { lewdAllyMethods } from './combatLewdAlly.js';
import { allyBanterMethods } from './combatAllyBanter.js';
import { LEWD_ALLIES } from '../data/lewdAllies.js';
import { skillKindMethods } from './combatSkillKind.js';
import { indirectMethods } from './combatIndirect.js';   // 直接は攻めない技：分身・蜜室など（2026-12-29）
import { bigBodyMethods } from './combatBigBody.js';
import { gearMethods } from './combatGear.js';
import { domainMethods } from './combatDomain.js';
import { domainMultiMethods } from './combatDomainMulti.js';
import { shoreBloomMethods } from './combatShoreBloom.js';   // 水の都の岸の子と、花の近道（2026-12-30）
import { domainPlanMethods } from './combatDomainPlan.js';   // 蜜室の間取り（2026-12-31）
import { girlDomainMethods } from './combatGirlDomain.js';   // 女の子の蜜室：9×9 のマップが変わる（2026-12-30）
import { fountainMethods } from './combatFountain.js';
import { trapHarvestMethods } from './combatTrapHarvest.js';
import { portraitKissMethods } from './combatPortraitKiss.js';
import { mansionMethods } from './combatMansion.js';
import { castleMethods } from './combatCastle.js';
import { tetherMethods } from './combatTether.js';
import { teaseMethods } from './combatTease.js';
import { drainSceneMethods } from './combatDrainScene.js';
import { drainSlimeMethods } from './combatDrainSlime.js';
import { cellarMethods } from './combatCellar.js';
import { magicMethods } from './combatMagic.js';
import { npcAbsorbMethods } from './combatNpcAbsorb.js';
import { npcRiteMethods } from './combatNpcRite.js';
import { walkMethods } from './combatWalk.js';
import { brainMethods } from './combatBrain.js';
import { partAltarMethods } from './combatPartAltar.js';
import { lossEventMethods } from './combatLossEvents.js';
import { companionMethods } from './combatCompanion.js';
import { fallenTributeMethods } from './combatFallenTribute.js';
import { companionEventMethods } from './combatCompanionEvents.js';
import { companionTheme } from '../data/companions.js';
import { carryDestMethods } from './combatCarryDest.js';
import { lossLedgerMethods } from './combatLossLedger.js';
import { climaxDrainMethods } from './combatClimaxDrain.js';
import { webCoreMethods } from './combatWebCore.js';
import { directionMethods } from './combatDirection.js';
import { hasBlessing } from '../data/fallBlessings.js';
import { heroRegenMul, heroAfterglowAdd } from './heroUps.js';
import { noteSaid } from '../core/freshPick.js';

// 冒険と冒険のあいだも残す値（wipeRunState）：画面から付けた印・精算の結果（このあと拠点が使う）・通し番号（同じ番号を 2 度使わない）
const KEEP_BETWEEN_RUNS = new Set(['obeyUi', 'pointerTile', 'pendingSettle', 'spillSerial', 'growthSeq', 'phaseSerial']);

// 絶頂の溜めのあいだ、取っておいて弾けた瞬間に出すもの（docs/burst.md 4 章）
const HELD_ON_CHARGE = new Set(['fx', 'se', 'log', 'later', 'debuffDeepen']);

export class Combat extends Emitter {
  // 絶頂の溜めのあいだ（climaxHold.capturing）は、見せるものを取っておく（combatClimax.js の flushClimaxHold で出す）
  emit(name, ...args) {
    const h = this.climaxHold;
    if (h?.capturing && HELD_ON_CHARGE.has(name)) {
      h.queue.push([name, args]);
      return;
    }
    if (this.leadSec > 0 && LED.has(name)) {   // 体が着くまで、攻めの見た目を待つ（2026-12-29。combatApproach.js）
      super.emit('later', { sec: this.leadSec, fn: () => super.emit(name, ...args) });
      return;
    }
    super.emit(name, ...args);
  }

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
    this.on('log', (kind, params) => this.teachOnLog(kind, params));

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
        // 暴発（D）は出し切れなかったので、MP も半分しか戻らない
        this.hs.mp = this.solo?.kind === 'burst' ? Math.round(this.hs.maxMp * this.B.solo.burstKeep.mp) : this.hs.maxMp;
      },
      onSecond: (info) => {
        this.climaxSecond(info);
        this.climaxFinalCheck(info);   // 最後のドレイン：残りが少なくなったら溜めて、残りの濃さを特大で
      },
      getHp: () => this.hs.hp,
      getMaxHp: () => this.hs.maxHp,
      getFall: () => fallLevelOf(this.save.persistent),   // 堕ち度：深いほど、余韻が短い
      getAfterglowAdd: () => heroAfterglowAdd(this.save.persistent, this.B),   // 深層の要石「鋼の心」（2026-12-07）
      loseHp: (n) => {
        this.hs.hp = Math.max(0, this.hs.hp - n);   // 減る量は堕ち度で決まる（fallClimaxHpLoss。とろけ肌も、そこで）
      },
      hpLossFor: () => this.rareEndureLoss(this.fallClimaxHpLoss()),   // レアスキル「不屈」：1 度だけ、HP 1 でこらえる
      onDefeat: () => this.defeatByClimax(),
      getBinderCount: () => this.bound?.binders.length ?? 1
    });
    this.climax.restore({ afterglowTurns: run().afterglowTurns ?? 0 });
    this.debuffEpoch = 0;
    this.on('debuffDeepen', () => { this.debuffEpoch += 1; });   // 重なる堕落を数え直す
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
    this.conditions.getTurn = () => this.exp?.turnCount ?? 0;   // 封印の残り（状態の欄）
    this.conditions.blockStatus = () => this.buffs?.has?.('steadfast') ?? false;   // スキル「不動の心」
    this.bonds = new PairBonds(this);
    this.eco = new Economy(this);
    this.gaze = new Gaze(this);
    this.selfPress = new SelfPress(this);
    // 大きな演出は1つずつ（showStage.js）。テストで later が即時のときは止めない
    this.stage = new ShowStage(this.B, { live: () => Boolean(this.handlers.get('later')?.size) });
    this.stage.freqMul = () => this.tuning().showFreq;
    this.director = new SkillDirector({
      maxDt: this.B.stage.maxDt,
      onStart: (perf) => this.onStageStart(perf),
      onHit: (perf, index) => this.onStageHit(perf, index),
      onEnd: (perf, cancelled) => this.onStageEnd(perf, cancelled)
    });
    this.runEpoch = 0;   // いくつめの冒険か（baseReset で進む）。前の冒険の「あとで」（later）を、次の冒険で動かさないため（src/app）
    this.bornKeys = null;
    this.bornKeys = new Set(Object.keys(this));   // 作ったときからある値。ここに無いものは、遊んでいるうちに付いた値（wipeRunState）
  }

  /**
   * 冒険のあいだに付いた値（this.〇〇 = …）を、ページを開いた直後の姿に戻す（2026-12-23。combatGirls.baseReset から）。
   *   1 つずつ消す書き方だと、しくみを足すたびに消し忘れて、次の冒険に残っていた（ひとりの場面・なめる舌・触手の袖・熱の残り など 100 以上）
   *   関数（src/app が付けた viewPoint など）と、KEEP_BETWEEN_RUNS は残す
   */
  wipeRunState() {
    for (const k of Object.keys(this)) {
      if (this.bornKeys.has(k) || KEEP_BETWEEN_RUNS.has(k) || typeof this[k] === 'function') continue;
      delete this[k];
    }
    this.bound = null;
    this.defeated = null;
    this.stunTurns = 0;
    this.escapeInvulnTurns = 0;
    this.stage.clear();   // 並んでいた大きな演出
    this.stage.newTurn();
    this.runEpoch += 1;
  }

  get hs() {
    return this.save.currentRun.hero;
  }

  // 拘束されていないとき、MP は 1 より下がらない（1 ＝ 尽きかけ）。0 になるのは拘束中だけ（焦らしのあと、絶頂へ）
  //   限界（2026-12-01。combatLimit.js）：拘束の外では、絶頂ゲージは limitFloor より下がらない（女の子はとどめを刺せない）
  mpFloor() {
    if (this.bound && this.sealOn?.()) return 1;   // おあずけの札（2026-12-15。combatEast.js）：拘束の中でも果てられない。sealOn は副作用なしの判定（札は必ず外れる）
    if (this.bound && this.padlockOn?.()) return 1;   // 愛の南京錠（2026-12-18。battle/girls/academy/padlockMaid.js）：札と同じ。padlockOn は副作用なしの判定（錠は必ず外れる）
    if (this.bound && this.lockOn?.()) return 1;   // おあずけの鍵（2026-12-12。combatRefTricks.js）：拘束の中でも果てられない。lockOn は副作用なしの判定で、切れたら即 0 に戻る
    if (!this.bound && this.limitOn?.()) return this.limitSkillFloor?.() ?? this.limitFloor();
    return this.bound ? 0 : 1;
  }

  // いま減らせる MP
  mpRoom() {
    return Math.max(0, this.hs.mp - this.mpFloor());
  }

  /** 余韻中は、敵に減らされる MP がかなり少ない（balance.climax.afterglowDrainRate）。mpRoom と一緒に使う */
  afterglowCut(n) {
    if (this.afterglowShield()) return 0;
    return this.climax?.isAfterglow?.() ? Math.round(n * this.B.climax.afterglowDrainRate) : n;
  }

  /**
   * 余韻の守り（2026-12-04）：果てたあとの余韻のあいだは、実質無敵。拘束されない（climax.blocksBinding）・我慢も経験値も吸われない・こぼれない。
   *   主人公が自分から受けたもの（おねだり・イベント：limitBypass）・その子のシーン・拘束の中は、守らない。balance.climax.afterglowShield で切れる
   */
  afterglowShield() {
    if (this.B.climax?.afterglowShield === false) return false;
    return Boolean(this.climax?.isAfterglow?.() && !this.climax.isClimax() && !this.bound && !this.solo && !this.limitBypass && !this.defeated);
  }

  // MP が尽きた（拘束されていなければ 1、拘束中は 0）
  //   2026-12-01：尽きたら、まず「限界」に入る（すぐには果てない。combatLimit.js）。限界のあいだ、拘束の外では尽きない
  mpSpent() {
    if (this.hs.mp > this.mpFloor()) return false;
    if (this.bound && (this.lockOn?.() || this.sealOn?.() || this.padlockOn?.()) && !this.limitBypass && !this.limitEventHost?.()) return false;   // おあずけの札（2026-12-15）も   // おあずけの鍵（2026-12-12）：拘束の中では果てない。鍵は必ず切れる（combatRefTricks.js の lockOn）
    if (this.limitBypass || this.limitEventHost?.()) return true;   // 主人公が自分から受けたもの（イベント・おねだり）：今までどおり果てる
    if (this.limitOn?.()) return Boolean(this.bound) && this.hs.mp <= 0;
    if (this.B.limit?.enabled && !this.bound && !this.defeated && !this.solo && !this.climax?.isClimax?.() && !this.climax?.isAfterglow?.()) {
      this.enterLimit?.();
      return false;
    }
    return true;
  }

  get p() {
    return this.save.persistent;
  }

  // 強さの設定（settings.tuning）
  tuning() {
    const t = this.save.settings?.tuning ?? {};
    return {
      drainMul: t.drainMul ?? 1,
      showFreq: this.B.tuning.showFreqs[t.showFreq] ?? 1,
      bindLen: Math.max(0.2, t.bindLen ?? 1)
    };
  }

  // 堕ち度の恩恵「甘い呼吸」：自分から誘いに乗ると、MP が少し戻る
  sweetBreath() {
    if (!hasBlessing(this.p, 'sweetBreath')) return;
    const add = Math.round(this.hs.maxMp * this.B.fall.breathMpRate);
    if (add <= 0 || this.hs.mp >= this.hs.maxMp) return;
    this.hs.mp = Math.min(this.hs.maxMp, this.hs.mp + add);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'damage', delay: 0.6, x: hb.x + 26, y: this.head(this.exp.hero).y - 20, text: `我慢 +${add}`, style: 'mp' });
  }

  // ---- 位置（ワールド座標。ドット層と同じ座標）----
  //   2026-12-02：半 3D の傾き（balance.render.tilt）。キャラは立ったまま描くので、足もとからの高さは、傾きで割ったワールドの量
  //   2026-12-03：遠近のときは、画面でその点に重なる床の点（app/core.js の viewPoint）。床の高さは立体で、体の高さは立て札の絵と同じ大きさで。
  //   前は、高さを主人公の足もとの縮みで北へずらすだけで、台の上・主人公から離れた所では、体からずれていた
  upAt(u, up) {
    const T = this.B.tile.size;
    // 2026-12-04：滑っている・運ばれている（glide）・ワープの途中（warpFx）は、見た目の位置に（光・札が、体より先に着いた先へ飛ばないように）
    //   着いてから出す見た目（leadSec）は、着くマスに（2026-12-29）
    const r = (u.glide || u.warpFx) && u.renderTile && !(this.leadSec > 0) ? u.renderTile(1) : null;
    const x = (r ? r.x : u.tx) * T + T / 2;
    const y = ((r ? r.y : u.ty) + 1) * T;
    const lift = this.liftOf(u);
    return this.viewPoint?.(x, y, lift, up) ?? { x, y: y - (up + lift) / (this.viewTilt?.() ?? this.B.render?.tilt ?? 1) };
  }

  /**
   * マス (tx, ty) の床（高い床・段なら、その上）から up だけ上の点（ワールド。演出の位置。2026-12-03）
   *   遠近では、マスの絵は半マス南に描く（キャラの足もと＝マスの真ん中＝(ty + 1) * T）。前の「ty * T + T / 2」は、半マス北にずれていた
   */
  //   up：立て札のような高さ（キャラの胸など）。dy：マスの中で南へずらす量（マス。壁の手前の面の肖像画は 0.5）。h3：立体の高さ（像の唇・壁の絵）
  spot(tx, ty, up = 0, dy = 0, h3 = 0) {
    const T = this.B.tile.size;
    const x = tx * T + T / 2;
    const h = h3 + (this.viewTilt && this.B.render?.persp?.on ? liftAt(this.exp?.map, tx, ty, this.B.render.persp) : 0);
    return this.viewPoint?.(x, (ty + 1 + dy) * T, h, up) ?? { x, y: (ty + 0.5 + dy) * T - (up + h3) / (this.viewTilt?.() ?? this.B.render?.tilt ?? 1) };
  }

  // 体の高さ（キャラの絵は 96 の高さ）。遠近のとき：腰 44・顔 84（前の、傾きで割った 48・104 と、主人公の足もとで同じ画面の位置）
  body(u) {
    return this.viewPoint?.(0, 0, 0) ? this.upAt(u, 44) : this.upAt(u, 48);
  }

  head(u) {
    return this.viewPoint?.(0, 0, 0) ? this.upAt(u, 84) : this.upAt(u, 104);
  }

  /** 足もとの y（ワールド。床の高さのぶん、ずらす。2026-12-02：地下室で、札・光が浮かないように） */
  feetY(u) {
    return this.upAt(u, 0).y;
  }

  /** 足もとの点（ワールド。床の高さのぶん。2026-12-03：台の上の主人公の足もとの印が、下の床に出ないように） */
  feetAt(u) {
    return this.upAt(u, 0);
  }

  /** 高い床（屋敷の回廊・高台）の上に立つ子の、持ち上がる高さ（遠近の画面があるときだけ。2026-12-02） */
  liftOf(u) {
    if (!this.viewTilt || !this.B.render?.persp?.on) return 0;
    const map = this.exp?.map;
    return liftAt(map, u.tx, u.ty, this.B.render.persp);   // 段・低い床も（dungeon/levels.js）
  }

  // se（2026-12-28）：画面の言葉に、音を 1 つ添える（'音の ID' か ['音の ID', 大きさ, params]）。別に emit('se') を書かなくてよい
  fx(e) {
    this.emit('fx', e);
    if (e.se) {
      const [id, gain = 1, params = {}] = Array.isArray(e.se) ? e.se : [e.se];
      this.emit('se', { id, gain, params, delay: e.delay ?? 0 });
    }
  }

  nextDelay() {
    const d = this.beat * this.B.battle.beatSec;
    this.beat += 1;
    return d;
  }

  /**
   * その子が、いま拘束の姿でいてよいか（2026-12-12）：主人公を拘束している・拘束技を構えている・冒険者を捕まえている。
   *   拘束を解いたのに拘束の姿が続く不具合の、見た目の側の安全網（ui/dungeonView.js が毎フレーム見る）
   */
  bindPoseOk(u) {
    if (!u) return false;
    if (this.bound?.binders?.some((b) => b.unit === u)) return true;
    if (u.pendingSkill?.category === 'bind') return true;
    return Boolean(u.npcHold || u.npcAbsorb);
  }

  /**
   * その子が、いま続けているはずの姿（2026-12-26）。無ければ null。
   *   拘束・倒れの姿は続くもの、被弾・誘惑などは 1 回きりの動き。前は、1 回きりの動きが終わると、続く姿が消えて、平然とした立ち姿に戻っていた。
   *   見た目の側（ui/dungeonView.js）が、動きの終わった子をここで聞いて、姿へ戻す
   */
  holdTag(u) {
    const hero = this.exp?.hero;
    if (!u || !hero) return null;
    if (this.bound && nowSec() < (this.bound.arriveAt ?? 0)) return null;   // 捕まえる子が、まだ駆けてくる途中（2026-12-29）
    if (u === hero) {
      if (this.bound) return 'bound';
      if (this.defeated) return null;
      if (this.exp.nurse || this.exp.scheme?.trip) return 'down';
      return this.climax.isClimax() || this.heroCarried() ? 'bound' : null;   // 果てている最中・運ばれているあいだは、うなだれたまま（前は、のけぞる絵を、何百回も出し直していた）
    }
    if (u.adv) return u.adv.down > 0 ? 'down' : u.adv.binders?.length ? 'bound' : null;
    const held = this.bound?.binders?.some((b) => b.unit === u) ? hero : u.npcHold;
    return held && !u.glide?.rush ? bindTag(held.tx - u.tx, held.ty - u.ty) : null;   // 駆けてくる途中は、まだ
  }

  attrOf(raceId, fallback = 'mouth') {
    const attr = ENEMIES_BY_ID[raceId]?.attr;
    return !attr || attr === 'all' ? fallback : attr;
  }

  theme(unit) {
    const la = LEWD_ALLIES[unit?.adv?.lewdAlly ?? (unit?.kind === 'buddy' ? unit.speciesId : null)];   // エロ味方（2026-12-10）
    if (la) return { main: la.ring, glow: la.glow, accent: la.color, sub: la.color };
    const cid = unit?.adv?.companion ?? (unit?.kind === 'buddy' ? unit.speciesId : null);   // 仲間（2026-12-03）：僧侶ちゃん・魔法使いちゃんの色
    if (cid) return companionTheme(cid) ?? themeOf(unit?.speciesId);
    return themeOf(unit?.speciesId);
  }

  // 永続化の判定で「別の遭遇」とみなす区切り（ラン・階ごと）
  floorKey() {
    const r = this.save.currentRun;
    return `${this.p.runCount}:${r.seed}:${r.floor}`;
  }

  resetFloor() {
    this.clearChoice();
    this.director?.clear();
    this.grown = new Set();
    this.beat = 0;
    this.stunTurns = 0;
    this.guarding = false;
    this.bound = null;
    this.growthWins?.clear();   // 2026-12-11：前の階の「強くなった」窓は捨てる（拘束が階の移動で打ち切られたとき、閉じずに残らないように）
    this.emit('bindFormation', { formation: null });
    this.escapeInvulnTurns = 0;
    this.buffs.restore(this.save.currentRun.buffs ?? []);
    this.climax.restore({ afterglowTurns: this.save.currentRun.afterglowTurns ?? 0 });
    this.flashback.cancel();
    this.flashback.syncFloor();
    this.climaxHold = null;   // 前の階の、出しそびれた絶頂の表示は捨てる
    this.plumpStall = null;   // むちむちギャルの時間稼ぎ
    this.save.currentRun.trapCaught = null;   // 罠にかかって果てる：前の階の罠は数えない
    this.conditions.onFloorStart();
    this.bonds.reset();
    this.save.currentRun.gazeLock = 0;
    this.syncGirlDomains?.();   // 女の子の蜜室（2026-12-30）：前の階で開いたウェブの力を、残さない
    this.resetGimmicks();   // 強敵の仕掛け（結界・場・罠・投げキッス・しーっ）
    this.gearOnFloor?.();   // 付けられ物（2026-12-01。combatGear.js）：付けた子のいない階を抜けると、ゆるむ
    Object.assign(this.save.currentRun, { trapCage: null, trapPit: null, trapChain: null });   // 罠（2026-12-01。combatTrapHarvest.js）は、階をまたがない
  }

  beginTurn() {
    this.beat = 0;
    this.actedThisTurn = false;
    this.guarding = false;
  }

  // 敵の台詞を、吹き出しとログに出す
  speak(e, line, { bubble = null } = {}) {
    if (!line) return;
    noteSaid(line);   // しばらく、同じ文を選ばない（core/freshPick.js）
    // 2026-12-06：見えていない子（画面の外・暗がり）の吹き出しは出さない（前は、画面のはしに寄せられて、だれの台詞か分からない所に出ていた）。ログには残す
    if (bubble == null) bubble = !this.exp?.map?.isVisible || !e || e.tx == null || this.exp.map.isVisible(e.tx, e.ty);
    line = this.girlHook?.('voice', e, line) ?? line;   // 女の子ごとの言い換え（カモくん など）
    const head = this.head(e);
    if (bubble) {
      // こすり合わせ中の子は、頭上にこすり合わせの表示があるので、組の外側（顔の横）に出す
      const pair = e.bonding;
      if (pair) {
        const others = [pair.a, pair.b, ...(pair.extra ?? [])].filter((u) => u !== e);
        const midX = others.reduce((t, u) => t + this.head(u).x, 0) / Math.max(1, others.length);
        const side = head.x >= midX ? 1 : -1;
        this.fx({ type: 'bubble', x: head.x + side * 96, y: head.y + 18, text: line, color: this.theme(e).main });
      } else {
        this.fx({ type: 'bubble', x: head.x, y: head.y - 30, text: line, color: this.theme(e).main });
      }
    }
    this.emit('log', 'enemySpeak', { name: e.name, line });
  }

  /** 技の最中の台詞：画面の下の字幕で（頭上の吹き出しは出さない。2026-12-05）。ログにも残す */
  skillSay(e, line, holdSec = 2.6, { scene = false } = {}) {
    if (!line || !e) return;
    noteSaid(line);
    line = this.girlHook?.('voice', e, line) ?? line;
    // 強いドレインの前の場面の台詞のあいだは、ほかの字幕を控える（ログには残す。2026-12-05。combatDrainScene.js）
    if (scene || !this.sceneSaying?.()) this.emit('skillLine', { name: e.name, line, color: this.theme(e).main, holdSec });
    this.emit('log', 'enemySpeak', { name: e.name, line });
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
    if (this.handlers.get('later')?.size) this.emit('later', { sec: sec + (this.leadSec ?? 0), fn });
    else fn();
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
    this.magicTick();   // スキルのクールダウン
    this.cloneLeash?.();   // 本体から 10 マス以上離れた分身は、消える（2026-12-17。battle/combatAppear.js）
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

    this.gimmickTurn();   // 強敵の仕掛けが進む（combatGimmick.js）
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
    this.floorTurn();   // 特別な階（暗闇の匂い・道場の教え）
    this.yieldHintTurn?.();   // 身を委ねる：はじめて隣に来たとき、やり方を見せる（2026-12-08。combatYield.js）
    this.altarTurn?.();   // 祭壇の呼び声：捧げものの入った祭壇のそばで、我慢が削れる（2026-12-08。combatPartAltar.js）
    this.finTurn?.();   // 必殺ゲージが 1 たまる・満タンのあいだは、そばの子の誘い（2026-12-13。combatHeroFinisher.js）
    this.huntTurn?.();   // 誘惑して狩る：抑制の香・看病・降参のふり・約束のお守り（2026-12-07。combatHunt.js）
    this.terrainTurn?.();   // ステージ 1 の地形（牢の格子の手）
    this.comboTurn?.();     // 女の子の組：ハートの檻・嫉妬・「♥組」の札（combatGirlCombo.js）
    this.girlEach('turnEnd');   // 女の子ごとのしくみ（battle/girls/*.js）
    this.summonTurn?.();   // 召喚の子：召喚の器・魔法陣・召喚の詠唱（2026-12-12。combatSummon.js）
    this.refTurn?.();   // 契約の命令・おあずけの鍵・搾りの時間（2026-12-12。combatRefTricks.js）
    this.eastTurn?.();   // おあずけの札・指わっか・鈴の札・堕ちるおくすりの残り（2026-12-15。combatEast.js）
    this.academyTurn?.();   // サキュバス学園の子：続いている搾り取りの 1 ターン（2026-12-18。combatAcademy.js）
    this.kneadTurn?.();   // もみほぐされているあいだ、少しずつ濃くなる（2026-12-15。combatKnead.js）
    this.otamaTurn?.();   // おたま肥大魔法の残りターン（2026-12-15。combatOtama.js）
    earLickTurnEnd(this);   // 遠隔耳舐め：耳とろけが戻る（2026-12-03。だれが使っても）
    slimeSleeveTurnEnd(this);   // 遠隔スライム操作魔法：とろみが戻る（2026-12-20）
    this.teaseTurn?.();   // すき・真面目な子・思い出の上書き・約束・おねだり（2026-12-05。combatTease.js）
    this.releaseTurn();   // 暴発のあと：出しきりの誘い・負けぐせのある子の誘い（combatRelease.js）
    this.aftermathTurn();   // 勇者の力の印が、薄れていく（combatAftermath.js）
    this.spillPickTurn();   // 踏みこぼし：女の子が、こぼれ経験値を拾う（combatSpill.js）
    if (!this.bound) this.defBreakTick();   // 守りくずれが、少しずつ戻る（2026-12-29。combatDefense.js）
    if ((this.save.currentRun.mockTurns ?? 0) > 0 && !this.bound) {   // なめられ（暴発のあと）
      this.save.currentRun.mockTurns -= 1;
      if (!this.save.currentRun.mockTurns) this.emit('log', 'burstMockEnd', {});
    }
    this.linkTurn();   // 連携：まわり 8 マスの同じ系統の子（combatLink.js）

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
        hs.hp = Math.min(hs.maxHp, hs.hp + Math.max(1, Math.round(hs.maxHp * B.battle.regenRate * heroRegenMul(this.p, B))));   // 深層「癒しの息吹」
      }
      if (!this.limitOn?.()) hs.mp = Math.min(hs.maxMp, hs.mp + Math.max(1, Math.round(hs.maxMp * B.battle.regenRate * heroRegenMul(this.p, B))));   // 限界のあいだは、自然には戻らない
    }
    if (this.escapeInvulnTurns > 0) {
      this.escapeInvulnTurns -= 1;
      for (const u of this.exp.units) u.bindImmune = false;
    }
    this.save.currentRun.buffs = this.buffs.serialize();
    if (hadBuffs) this.emit('persist');
  }
}

mixin(Combat,
  threatMethods,
  harvestMethods,
  tacticsMethods,
  senseShareMethods,
  escalationMethods,
  areaMethods,
  spiteMethods,
  limitMethods, defenseMethods,
  breathMethods,
  siteClimaxMethods,
  lewdAllyMethods,
  allyBanterMethods,
  skillKindMethods,
  indirectMethods,
  bigBodyMethods,
  gearMethods,
  domainMethods,
  domainMultiMethods,
  shoreBloomMethods,
  girlDomainMethods,
  domainPlanMethods,
  fountainMethods,
  trapHarvestMethods,
  portraitKissMethods,   // 肖像画のキス（2026-12-14）
  mansionMethods,
  castleMethods,
  tetherMethods,
  teaseMethods,
  drainSceneMethods,
  drainSlimeMethods,
  cellarMethods,
  magicMethods,
  npcAbsorbMethods,
  npcRiteMethods,
  walkMethods,
  brainMethods,
  partAltarMethods,
  lossEventMethods,
  companionMethods,
  fallenTributeMethods,
  companionEventMethods,
  carryDestMethods,
  climaxDrainMethods,
  lossLedgerMethods,
  webCoreMethods,
  heroMethods,
  sandwichMethods,
  schemeMethods,
  shotMethods,
  summonMethods,
  refTricksMethods,
  kneadMethods,
  kickMethods,
  finSuckMethods,
  eastMethods,
  academyMethods,
  lagoonMethods,
  lagoonDuoMethods,
  otamaMethods,
  appearMethods,
  approachMethods,
  skillOwnMethods,
  skillVoiceMethods,
  tentacleMethods,
  levelSuckMethods,
  directionMethods,
  weaknessMethods,
  choiceMethods,
  enemyMethods,
  ultimateMethods,
  uniteMethods,
  bindMethods,
  bindPulseMethods,
  climaxMethods,
  soloMethods,
  defeatMethods,
  squeezeMethods,
  scentMethods,
  densityMethods,
  lureMethods,
  teachMethods,
  kamoMethods,
  giveUpMethods,
  comboMethods,
  floorMethods,
  debuffGlowMethods,
  runSkillMethods,
  skillMethods,
  weaponSkillMethods,
  synergyMethods,
  duoMethods,
  adventurerMethods,
  eliteMethods,
  counterMethods,
  skillTypeMethods,
  intentPlusMethods,
  gimmickMethods,
  enemySynergyMethods,
  climaxKindMethods,
  treeMethods,
  linkMethods,
  uniqueMethods,
  floorTrapMethods,
  signatureMethods,
  girlMethods,
  releaseMethods,
  aftermathMethods,
  spillMethods,
  earLockMethods,
  meadowFloorMethods,
  dungeonTerrainMethods,
  districtMethods,
  girlComboMethods,
  comboSceneMethods,
  plotMethods,
  huntMethods,
  yieldMethods,
  milkMethods,
  baitMethods,
  heroFinisherMethods,
  heroSkillFxMethods,
  combatHavenMethods,   // ボス戦の前のセーフティルーム：仲間を出す・薬・武器の持ちかえ（2026-12-30。combatHaven.js）
  safeLoungeMethods,   // セーフティルームのエロ味方：くつろぐ・膝枕などの誘い（2026-12-14。combatSafeLounge.js）
  aimMethods,
  growthMethods   // 女の子が、どれだけ強くなったか（2026-12-11。combatGrowth.js）
);
