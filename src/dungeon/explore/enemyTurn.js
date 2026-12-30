// File: src/dungeon/explore/enemyTurn.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：敵 1 人の番
//   actEnemy：①いつもの動きの代わりになる行動を、上から順に聞く（BEFORE_STUN → ひるみ → AFTER_STUN → 場所の役目 → BEFORE_MOVE）
//             ②主人公に気づいているかを決める（enemySenses） ③拘束のターンなら加わりに、そうでなければ技を選ぶか、歩く
import { ambushWaiting, styleCfg } from '../../battle/enemyStyle.js';
import { eliteHas } from '../../battle/combatElite.js';
import { chebyshev, inRect } from '../gridMath.js';

const ANY = 'any';     // いつでも
const FREE = 'free';   // 拘束のターンではないとき
const BOUND = 'bound'; // 拘束のターンだけ
/** [combat のメソッド, いつ]。動いた（止まった）ら true を返し、その子の番は終わり */
const BEFORE_STUN = [
  ['domainIntentAct', FREE],    // 蜜室を開く・重ねる・奪い合う：予告した子は、ほかのことより先に（2026-12-30。combatDomainMulti.js）
  ['baitHidden', ANY],          // 弱そうな子の巣に、隠れて待っている（2026-12-08。combatBait.js）
  ['baitAct', FREE],            // 弱そうな子：怯えて、巣へ逃げる
  ['fakeSosHold', FREE],        // 偽の SOS：印のまわりに隠れて、待っている（2026-12-03）
  ['refAct', ANY],              // 契約の子・鍵の持ち主（2026-12-12。combatRefTricks.js）
  ['huntAct', FREE],            // 誘惑して狩る：逃げる子・看病している子・お腹を空かせた子（2026-12-07。combatHunt.js）
  ['schemeAct', FREE],          // 連携の企み（呼ぶ・作戦会議・追い込み。2026-12-07）
  ['rescueGuardHold', FREE],    // 救出の見張り：主人公が近づくまで、持ち場に（2026-12-03）
  ['companionFallenAct', ANY],  // 堕ちた仲間：献上しに行く・奪った力（2026-12-05。combatFallenTribute.js）
  ['girlOtherAct', ANY],        // ほかの子のしくみ（2026-12-01：同期した人形のもとへ寄って、いちゃいちゃ）
  ['districtAct', ANY]          // 繁華街：座っている子・うたた寝の子・踊っている子（combatDistrict.js）
];
const AFTER_STUN = [
  ['kneadAct', ANY],            // もみほぐし：となりの、手つきのやさしい子（2026-12-15。combatKnead.js）
  ['finSuckAct', ANY],          // 必殺ゲージに吸いつく：口の子（2026-12-16。combatFinSuck.js）
  ['tentacleAct', ANY],         // 触手：魔法陣から、オーブ・ウェブに吸いつく（2026-12-17。combatTentacle.js）
  ['kickAct', ANY],             // 金的：足技の子が構えて、次の番に蹴り上げる（2026-12-15。combatKick.js）
  ['otamaAct', ANY],            // おたま肥大魔法：魔法を使う子が、近くから唱える（2026-12-15。combatOtama.js）
  ['girlDomainAct', FREE],      // 蜜室の持ち主：中を動く・ふちで待つ（2026-12-30。combatGirlDomain.js）
  ['shoreAct', FREE],           // 水の都の岸の子：水の向こうの主人公を、持ち場で手まねき（2026-12-30。combatShoreBloom.js）
  ['warpAct', ANY]              // 予告したワープ：その子の行動として、印のマスへ引き寄せる（2026-12-01。combatDomain.js）
];
const BEFORE_MOVE = [
  ['earLockActs', ANY],         // 耳拘束：吸い付いている子は、キスし続けている（自分の番に何もしない）
  ['spillBindAct', BOUND],      // こぼれ拘束：拘束に加わっていない子は、こぼれた雫を拾いに来る（combatSpill.js）
  ['spillFirst', FREE],         // 踏みこぼし：シーフ系統は、何より先にこぼれを拾いに行く
  ['sigAct', FREE],             // 看板の攻め：跳び上がっている・余韻への追い打ち
  ['girlAct', FREE],            // 女の子ごとのしくみ（盗んで逃げる・透明化 など）
  ['comboTactic', FREE]         // 女の子の組：組ごとの動き方（挟み撃ち・囮・護衛・追い込み・波状・待ち伏せ・鎖・つけ回し・取り囲み・押しくら）
];
const TIMED = ['fireTimed', 'collectLoan', 'continueCharge'];   // 時限の印・貸し付けの取り立て・溜めの大技（溜めている間は、ほかの行動をしない）

/** 敵 1 人の番 */
export const enemyTurnMethods = {
  actEnemy(e, boundPhase) {
    const { combat } = this;
    if (combat.bound?.binders.some((b) => b.unit === e) || combat.defeated) return;
    if (e.fxLabHold || this.arena?.fxLab) return;   // 技の回想（2026-12-18。battle/fxLab.js）：見せる子は、ボタンで技を出すまで動かない。技で出てきた分身・呼ばれた子も
    if (e.bonding || e.allyRub) return;   // 相方・エロ味方とこすり合わせている間は、動かない
    // 冒険者を吸っている最中は、何よりも先に、その場で吸い続ける（2026-12-01：前は、ほかのしくみが先に動いて離れてしまい、捕まえた次の番に拘束が解けていた）
    if (e.npcHold && this.huntAdventurer(e, boundPhase)) return;
    if (combat.kitStrikeHold(e)) { if (e.stunTurns > 0) e.stunTurns -= 1; return; }   // 看板を構えている（床が光っている）：どのしくみよりも先に、その場で（2026-12-30。battle/combatLagoon.js）
    if (this.askActs(BEFORE_STUN, e, boundPhase)) return;
    if (e.stunTurns > 0) { e.stunTurns -= 1; return; }   // ひるみ中は動かない
    if (e.charging) { if (!boundPhase) combat.continueCharge(e); return; }   // 溜めの大技の途中：ほかのしくみより先に、その場で溜めつづける（2026-12-31。冒険者を追ったり、拘束に加わったりして、溜めたまま歩いていた）
    if (this.askActs(AFTER_STUN, e, boundPhase)) return;
    if (this.greeterTurn(e, boundPhase) || this.cagedTurn(e, boundPhase)) return;
    if (this.askActs(BEFORE_MOVE, e, boundPhase)) return;
    if (!boundPhase) combat.synergyAct?.(e);   // 相乗効果：追い込み
    combat.fallenAbilityTurn(e);   // 堕ちた子の能力（堕天の祝福）
    combat.eliteTurn(e);           // エリートの能力（魅惑の香・呼び声）
    if (this.bossSeatTurn(e)) return;   // ボス：近づくまで、自分の場所で待つ（2026-12-28。bossGate.js）
    if (!boundPhase && this.stairGuardTurn(e)) return;
    if (this.huntAdventurer(e, boundPhase)) return;   // 冒険者を狙っているなら、近づいて捕まえる
    const sight = { dist: this.enemyDist(e), seen: this.map.canNotice(e.tx, e.ty), pathDist: this.heroDist[e.ty * this.map.w + e.tx] };   // 番の始めの、主人公との間
    if (this.lurkTurn(e, sight, boundPhase)) return;
    if (!boundPhase && TIMED.some((k) => combat[k](e))) return;

    const s = this.enemySenses(e, sight, boundPhase);
    // 見つかった瞬間（2026-11-29。combatThreat.noticeCheck）：初めて気づいた子は「♡！」で、この番は止まる
    if (!boundPhase && combat.noticeCheck?.(e, s)) return;
    if (s.scented) combat.sniffed(e, { visible: this.map.isVisible(e.tx, e.ty) || this.nearSight(e.tx, e.ty, 1) });
    if (boundPhase && combat.bound) this.joinBindTurn(e, s);
    else this.freeTurn(e, s);
  },

  /** 表の行動を、上から順に聞く。どれかが動いたら true */
  askActs(table, e, boundPhase) {
    for (const [name, when] of table) {
      if (when !== ANY && (when === BOUND) !== Boolean(boundPhase)) continue;
      if (name === 'spillFirst' ? this.combat.spillFirst?.(e, this.enemyDist(e)) : this.combat[name]?.(e, boundPhase)) return true;
    }
    return false;
  },

  /** 主人公のほうを向く */
  faceHero(e) { e.setDir?.(this.hero.tx - e.tx, this.hero.ty - e.ty); },

  /** 大娼館のお出迎えの列：主人公が前を通るまで並んで待つ。前を向いて通ると見せつけ、背を向けると後ろから */
  greeterTurn(e, boundPhase) {
    if (!e.greeter || e.greeterFree) return false;
    const { hero } = this;
    if (e.hp < e.maxHp) { e.greeterFree = true; return false; }
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) { e.setDir?.(0, 1); return true; }
    e.greeterFree = true;
    const back = (e.tx - hero.tx) * (hero.dir?.dx ?? 0) + (e.ty - hero.ty) * (hero.dir?.dy ?? 0) < 0;
    if (back || boundPhase || this.combat.bound) return false;
    this.combat.showOff(e);
    return true;
  },

  /** 格子見世：格子の向こうの子は、格子が壊れるまで出てこない（見せつけ・遠くからの技はしてくる）。すり抜けの技などで外へ出た子は、もう閉じ込められていない */
  cagedTurn(e, boundPhase) {
    if (!e.caged) return false;
    // 2026-12-31：牢獄の子は、部屋ではなく、牢（prisonCells）の中にいる。前は、はじめの番で「外へ出た」ことになり、格子の手を、ほとんど出さなかった
    const r = e.cageRoom != null ? this.map.rooms[e.cageRoom] : null;
    const inside = r ? inRect(r, e.tx, e.ty) : (this.prisonCells ?? []).some((c) => !c.open && !c.broken && c.inside.some((p) => p.x === e.tx && p.y === e.ty));
    if (!inside) e.caged = false;
    if (!e.caged || boundPhase) return false;
    const dist = this.enemyDist(e);
    if (this.map.isVisible(e.tx, e.ty)) this.combat.enemyDecide(e, { dist, sees: true });
    return true;
  },

  /** 淫魔城の大階段の見張り（2026-12-05）と、エリートの階段番：主人公が階段に近づくまで、階段のそばで待つ */
  stairGuardTurn(e) {
    if (this.arena) return false;
    if (e.watchPost && this.castleWatchTurn(e)) return true;
    const s = this.map.stairs;
    if (!s || !eliteHas(e, 'stairGuard')) return false;
    const G = this.B.elite.traits.stairGuard;
    if (chebyshev(this.hero.tx, this.hero.ty, s.x, s.y) <= G.guardRange) return false;
    if (chebyshev(e.tx, e.ty, s.x, s.y) > G.stayDist) this.stepTowardUnit(e, { tx: s.x, ty: s.y });
    return true;
  },

  /** 待ち伏せ（近くに来るまで、じっとしている。来たら飛び出す）と、回廊・高台の子（主人公が同じ高さに上がるまで、その場から撃つだけ） */
  lurkTurn(e, sight, boundPhase) {
    if (ambushWaiting(this.B, e, sight.dist)) {
      if (sight.seen) this.faceHero(e);
      return true;
    }
    if (this.springAmbush(e)) sight.dist = this.enemyDist(e);   // 飛び出した
    if (!e.perch || this.perchReleased(e)) return false;
    if (sight.seen) {
      this.faceHero(e);
      if (!boundPhase) this.combat.enemyDecide(e, { dist: sight.dist, sees: true });   // 届く技があれば撃つ（歩く答えは、無視）
    }
    return true;
  },

  /**
   * 主人公に、どう気づいているか
   * @returns {{ dist, seen, pathDist, aware, scented, kamo, style }} aware：主人公へ向かってくる・scented：匂いで追ってくる（見えていなくても）・kamo：カモ度「いいカモ」
   */
  enemySenses(e, { dist, seen, pathDist }, boundPhase) {
    const { combat } = this;
    const D = this.dcfg;
    const reach = pathDist >= 0;
    const style = styleCfg(this.B, e);
    // カモ度「いいカモ」：見えていなくても居場所が分かり、すり寄ってくる
    const kamo = !boundPhase && Boolean(combat.kamoAware?.(e, pathDist));
    if (kamo) combat.kamoNotice(e, seen);
    // 気づかれにくさ：スキル「気配消し」は、隣に来るまで。草むらに隠れていると、近くに来るまで（草原）
    const sneak = combat.buffs?.has?.('stealth');
    const hide = sneak ? 1 : this.map.inTallGrass?.(this.hero.tx, this.hero.ty) ? this.B.stages?.[this.map.stageId]?.tallGrass?.hideAggro : null;
    const aware = (seen && reach && pathDist <= (hide != null ? Math.min(hide, D.aggroRange) : D.aggroRange))
      || (e.lured && reach)   // 拘束の声を聞きつけた
      || (e.bellTurn != null && (this.turnCount ?? 0) - e.bellTurn <= 1 && reach)   // 鈴の音を聞いた（2026-11-30。combatTactics.bellStep）
      || (boundPhase && reach && pathDist <= D.bindAggroRange)
      || (style?.id === 'cling' && !boundPhase && reach && pathDist <= D.aggroRange + style.aggroAdd)   // べったり：遠くからでもついてくる
      || kamo;
    // 経験値の匂い：絶頂が近いほど・経験値が多いほど、遠くの子も嗅ぎつける
    const scent = combat.scentRange();
    const scented = !aware && !sneak && scent > 0 && reach && pathDist <= scent;
    return { dist, seen, pathDist, aware, scented, kamo, style };
  },

  /**
   * ななめの隣から、拘束できる位置（上下左右）へ移る。移れたら true
   * 移った同じ行動の中で技・拘束に入るので、着いたとき（触れ合える）だけ arrive を呼ぶ（2026-12-11：段差を回りこむと、1 歩では着かない）
   *   体の動きと、着いてから攻めが始まるつなぎは、battle/combatApproach.js（2026-12-29。前は、歩きの補間を止めて、演出と同時にすべっていた）
   */
  slideToBind(e, arrive) {
    const diagonal = Math.abs(e.tx - this.hero.tx) === 1 && Math.abs(e.ty - this.hero.ty) === 1;
    if (!diagonal || !this.stepTowardBindPosition(e)) return false;
    if (this.enemyDist(e) <= 1) {
      e.fromX = e.tx;
      e.fromY = e.ty;
      arrive();
    }
    return true;
  },

  /** 拘束のターン：寄ってくるのは、見えている範囲から少し（joinSightMargin マス）の敵だけ。遠くの敵は気づかない */
  joinBindTurn(e, { dist, seen, pathDist, scented, style }) {
    const D = this.dcfg;
    const margin = this.B.bound.joinSightMargin ?? 3;
    const near = pathDist >= 0 && this.nearSight(e.tx, e.ty, margin + (style?.joinMarginAdd ?? 0));   // 群れたがりは、少し遠くからも加わりに来る
    if (this.slideToBind(e, () => this.combat.tryUnite(e))) return;
    if (dist <= 1) this.combat.tryUnite(e);
    else if ((near && (seen || e.lured || pathDist <= D.bindAggroRange + margin)) || scented) {
      if (chebyshev(e.tx, e.ty, this.hero.tx, this.hero.ty) === 1) this.stepTowardBindPosition(e);
      else this.stepToward(e);
    } else if (Math.random() < D.wanderChance) this.wanderStep(e);
  },

  /** ふだんのターン：匂いを追う・技を選ぶ・歩く */
  freeTurn(e, { dist, seen, aware, scented, kamo }) {
    const { combat, hero } = this;
    if (scented && dist > 1) {   // 匂いを嗅ぎつけた子は、見えていなくても寄ってくる
      if (combat.shooterRest?.(e, dist)) return;   // 遠距離攻撃の子は、控えめに（2026-11-29）
      this.stepToward(e);
      this.hunterExtraStep(e);
      return;
    }
    if (!aware && dist > 1) {
      if (Math.random() < this.dcfg.wanderChance) this.wanderStep(e);
      return;
    }
    const diagonal = Math.abs(e.tx - hero.tx) === 1 && Math.abs(e.ty - hero.ty) === 1;
    if (this.slideToBind(e, () => combat.enemyDecide(e, { dist: 1, sees: seen, bindImmediately: true }))) return;
    const act = combat.enemyDecide(e, { dist, sees: seen, bindImmediately: diagonal });
    if (act === 'retreat') this.fleeStep(e, [hero]);   // 間合い取り・恥ずかしがり：下がる
    else if (act === 'move' && !combat.shooterRest?.(e, dist)) {   // 遠距離攻撃の子は、その場で撃つ・ゆっくり寄る（2026-11-29）
      this.styleMove(e);
      // いいカモ：離れていれば、もう 1 歩すり寄る
      if (kamo && chebyshev(e.tx, e.ty, hero.tx, hero.ty) >= this.B.kamo.rushFrom && this.stepToward(e) && this.map.isVisible(e.tx, e.ty)) combat.kamoRushFx(e);
    }
  }
};
