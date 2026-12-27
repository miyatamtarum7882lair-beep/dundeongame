// File: src/dungeon/explore/runEnd.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：拾いもの・換金と、冒険の終わり（降りる・撤退・敗北・クリア）
import { hasBlessing, fallRpMul } from '../../data/fallBlessings.js';
import { pickTreat } from '../../battle/girls/stage4/domainGirls.js';
import { pickCatYarn, pickBrattyBait } from '../../battle/girls/stage4/brattyMaid.js';
import { foxTrickTriggered } from '../../battle/girls/stage4/foxes.js';
import { heroRpMul } from '../../battle/heroUps.js';
import { relicRpValue } from '../../battle/relicSystem.js';
import { rareEquipped } from '../../battle/rareSkill.js';
import { RARE_SKILLS } from '../../data/rareSkills.js';
import { noteHeroReturnLevel, resetRun } from '../../core/storage.js';
import { corruptionState, decayCorruption, CORRUPTION } from '../../data/corruption.js';
import { onDungeonClear } from '../../battle/learning.js';
import { FINAL_STAGE_ID } from '../../data/stages.js';

/** 拾いもの・換金と、冒険の終わり（降りる・撤退・敗北・クリア） */
export const runEndMethods = {
  // ---- 床に落ちている物 ----
  // お金は拾う。装備は「調べる」（画面で、装備するか選ぶ。app/wire/explore.js の pickupEquip）
  checkPickup(x, y) {
    const pk = this.pickups?.find((p) => p.x === x && p.y === y);
    if (!pk) return;
    if (pk.kind === 'levelPotion') {   // セーフティルームのレベルもどし薬（2026-12-12）
      this.drinkSafePotion(pk);
      return;
    }
    if (pk.kind === 'gold') {
      this.pickups = this.pickups.filter((p) => p !== pk);
      const b = this.combat.body(this.hero);
      const mul = hasBlessing(this.save.persistent, 'sweetCoins') ? 1.3 : 1;   // 堕ち度の恩恵「甘い小銭」
      this.combat.eco.gainGold(pk.amount * mul, b.x, this.combat.head(this.hero).y - 10);
      this.emit('pickupGold', pk);
      if (pk.bait) this.combat.districtBait?.(pk);   // 繁華街：囮の金貨
      return;
    }
    if (pk.kind === 'treat') {
      // トレーナーのごほうび（2026-12-01）：拾うと、なつき度が上がり、その場で捕まる
      this.pickups = this.pickups.filter((p) => p !== pk);
      pickTreat(this.combat, pk);
      return;
    }
    if (pk.kind === 'catYarn') {
      // 毛糸玉の罠（2026-12-03。生意気なネコメイド）：足がからまり、飛びこんできた胸で押しつけられ、両耳をなめられる
      this.pickups = this.pickups.filter((p) => p !== pk);
      pickCatYarn(this.combat, pk);
      return;
    }
    if (pk.kind === 'brattyBait') {
      // おあずけの雫（2026-12-01。生意気なネコメイド）：踏めば雫は戻る。彼女がとなりにいれば、そのまま胸でおさえこまれる
      this.pickups = this.pickups.filter((p) => p !== pk);
      pickBrattyBait(this.combat, pk);
      return;
    }
    if (pk.kind === 'chest') {
      // 宝箱：開けると、レリックを 1 つ選べる（battle/combatRunSkill.js の openChest）
      this.pickups = this.pickups.filter((p) => p !== pk);
      if (pk.fox != null) { foxTrickTriggered(this.combat, pk); return; }   // 千年の狐の、化かしの宝箱（2026-12-01）
      if (pk.item?.tier === 'gold') this.combat.openGoldChest?.();
      else this.combat.openChest?.();
      return;
    }
    this.emit('pickupEquip', pk);
  },

  /** 調べた装備をどうするか：'equip' / 'bag' / 'leave' */
  resolvePickup(pk, choice) {
    if (!this.pickups?.includes(pk) || choice === 'leave') return { ok: false };
    const hero = this.save.currentRun.hero;
    let res = { ok: true };
    if (pk.kind === 'weapon') {
      // 砥石：いまの武器が +plus
      if (choice !== 'equip') return { ok: false };
      hero.weaponPlus = (hero.weaponPlus ?? 0) + (pk.item.plus ?? 1);
      this.pickups = this.pickups.filter((p) => p !== pk);
      res.message = `砥石で、${this.B.weapons[hero.weapon]?.name ?? '武器'}が +${hero.weaponPlus} になった（攻撃力 +${this.B.weapons.plusAttack * (pk.item.plus ?? 1)}）`;
    } else {
      // 武器・防具：拾ったときだけ持ち替えられる
      if (choice !== 'equip') return { ok: false };
      res = this.combat.eco.equipPicked(pk.item);
      this.pickups = this.pickups.filter((p) => p !== pk);
    }
    this.combat.emit('persist');
    return res;
  },

  // 冒険が終わった：余ったお金を、雪辱ポイントに換える
  cashOutGold(reason) {
    const run = this.save.currentRun;
    const gold = Math.max(0, Math.floor(run.gold ?? 0));
    const rp = Math.floor((gold / this.B.pickups.goldPerRp) * heroRpMul(this.save.persistent, this.B));   // 雪辱の心得
    if (rp > 0) this.save.persistent.rp = (this.save.persistent.rp ?? 0) + rp;
    run.gold = 0;
    if (gold > 0) this.emit('goldCashOut', { gold, rp, reason });
    // レリック（2026-11-24）：持っていた分を、雪辱ポイントに換えて 0 に
    const n = (run.relics ?? []).length;
    const rrp = Math.floor(relicRpValue(run, this.B) * heroRpMul(this.save.persistent, this.B));
    if (rrp > 0) this.save.persistent.rp = (this.save.persistent.rp ?? 0) + rrp;
    run.relics = [];
    if (n > 0) this.emit('relicCashOut', { count: n, rp: rrp, reason });
    // レアスキル：持っていたら、ポイントに（消すのは resetRun）
    const rid = rareEquipped(this.save.persistent);
    const rarp = rid ? this.B.rareSkills.rpOnReturn : 0;
    if (rarp > 0) {
      this.save.persistent.rp = (this.save.persistent.rp ?? 0) + rarp;
      this.emit('relicCashOut', { count: 1, rp: rarp, reason, rare: RARE_SKILLS[rid]?.name });
    }
    return rp + rrp + rarp;
  },

  // ---- 敗北 ----
  // ステップ2では、学習を記録して、新しいランを1階から始める（リザルトは後のステップ）
  // 倒れたあと、敵が経験値を吸い尽くす演出を見せてから、新しいランを始める
  handleDefeat() {
    if (this.defeatSeq) return;
    this.defeatSeq = true;
    this.emit('defeatStart');   // 画面が、だんだん暗くなっていく（ui/screenEffects.js の暗転）
    // 吸い尽くされたあと、真っ暗になってから回想へ（暗転が無いとき＝テストでは、すぐ）
    const fadeThen = (fn) => (this.defeatFade ? this.defeatFade(fn) : fn());
    this.combat.defeatHarvest(() => fadeThen(() => {
      this.combat.finalizeDefeat();
      this.defeatSeq = false;
      if (this.arena) {
        this.emit('arenaExit', { reason: 'defeat' });
        return;
      }
      this.fallDecay('base');   // 拠点に戻った：堕ち度が少し醒める
      this.cashOutGold('defeat');
      this.emit('dreamCaptured', { stageId: this.save.currentRun.stageId });   // 夢魔の夢に囚われた（夢の中で一生を……）
      this.settleRunParty();   // 2026-12-11：冒険の記録を消す前に、仲間・エロ味方の行方を決める（前は消したあとで、さらわれた子が拠点に戻っていた）
      noteHeroReturnLevel(this.save, this.B);   // 2026-12-11：吸われたレベルのまま、拠点へ（僧侶ちゃんに戻してもらう）
      resetRun(this.save);
      this.combat.eco.applyNewRun();
      this.emit('runReset');   // 次の冒険は、拠点の「ダンジョンに入る」から
    }));
  },

  /**
   * 冒険の終わり（負けた・撤退・クリア）：冒険の記録（currentRun）を作り直す前に、同行した仲間とエロ味方の行方を決める（2026-12-11）。
   *   さらわれたまま・連れ去られた仲間は、もういない（persistent に残る）。結果は combat.pendingSettle に置き、拠点に戻ったときに src/app が使う
   */
  settleRunParty() {
    const c = this.combat;
    if (!c || c.pendingSettle) return;
    c.companionsTakenAtEnd?.();   // 捕まったまま・連れ去られる途中の仲間は、戻らない（2026-12-11）
    const lewdWent = c.lewdAllySettle?.() ?? [];
    const settle = c.companionsSettle?.() ?? { lost: [], went: [] };
    c.pendingSettle = { lewdWent, settle };
  },

  // 堕ち度が醒める：次の階へ・クリア・拠点へ戻るたびに 1 段階下がる
  fallDecay(reason) {
    const p = this.save.persistent;
    const before = corruptionState(p).level;
    const d = decayCorruption(p);
    if (!d) return;
    const after = corruptionState(p).level;
    this.emit('fallDecay', { reason, from: before, to: after, name: CORRUPTION.names[after] || 'なし', points: -d });
  },

  descend() {
    if (this.pendingDetour) return;   // 寄り道を選んでいる最中
    if (!this.arena && this.castleClimb()) return;   // 淫魔城の下の階：大階段で、上の階へ（2026-12-05）
    if (!this.arena && this.combat.stairToll?.()) return;   // 階段番のエリート：一度だけ引き止められる
    this.combat.floorExit();   // 特別な階を抜けたご褒美
    if (this.arena) {
      this.emit('arenaExit', { reason: 'exit' });
      return;
    }
    const run = this.save.currentRun;
    if (run.floor < this.dcfg.floorsPerDungeon) this.rememberPursuer();   // いちばん吸った子は、次の階まで追ってくる
    this.fallDecay(run.floor >= this.dcfg.floorsPerDungeon ? 'clear' : 'floor');   // 一時状態・蓄積デバフのゲージは、次の階の始まりに戻る
    if (run.floor < this.dcfg.floorsPerDungeon) this.coolDensity();
    if (run.floor >= this.dcfg.floorsPerDungeon) this.clearDungeon();
    else if (this.handlers.get('detour')?.size) {
      // 寄り道を選んでから、次の階へ（選ぶ画面が無いとき＝シミュレーターなどは、そのまま降りる）
      const terrains = this.terrainOptions(run.floor + 1);
      const exits = this.exitOptions(terrains);
      this.pendingDetour = { floor: run.floor + 1, options: this.detourOptions(), terrains, exits };
      this.emit('detour', { options: this.pendingDetour.options, floor: run.floor + 1, terrains, exits });
    } else this.startFloor(run.floor + 1);
  },

  // ダンジョンの途中で、拠点へ戻る（撤退）。レベル・経験値・所持金はクリアと同じく持ち帰る。報酬は無い。
  // 拘束中・敗北中・敵の番・誘いや選択肢の最中は戻れない。戻れないときは理由を返す
  canRetreat() {
    const c = this.combat;
    if (c.defeated || this.defeatSeq) return '負けている最中は戻れない';
    if (c.bound) return '拘束されている間は戻れない';
    if (c.solo || c.climax?.isClimax?.()) return '果てている最中は戻れない';   // 2026-12-23：ひとりの場面が、途中のまま拠点に残っていた
    if (c.encore || c.choice || c.inviteSequence) return '誘われている最中は戻れない';
    if (this.enemyPhase) return '敵の番が終わるまで待って';
    return null;
  },

  retreatToBase() {
    const why = this.canRetreat();
    if (why) return why;
    this.fallDecay('base');
    const p = this.save.persistent;
    p.runCount += 1;
    this.cashOutGold('retreat');
    this.settleRunParty();   // 2026-12-11：冒険の記録を消す前に、仲間・エロ味方の行方を決める（前は消したあとで、さらわれた子が拠点に戻っていた）
    noteHeroReturnLevel(this.save, this.B);   // 2026-12-11：いまのレベルを持ち帰る
    resetRun(this.save);
    this.combat.eco.applyNewRun();
    // 2026-12-23：拠点の画面は、負け・クリアと同じく、片付けたあとで。前は先に出していたので、精算が 2 回走り、
    //   2 回めの結果が残って、次の冒険の精算（さらわれた仲間）が飛ばされていた
    this.emit('retreat');
    return null;
  },

  // ステージをクリアした。記録・持ち帰りをして、クリアの演出（src/app）のあとに、冒険を片付ける（finish）。
  //   2026-11-22：すぐに冒険を片付けると、拠点に戻るまでの間に、別のステージの見た目で描かれていた（一瞬ワープしたように見えた）。
  //   演出のあいだは clearSeq（入力を受けない）。dungeonClear の受け手が無い（テスト）ときは、すぐ片付ける
  clearDungeon() {
    if (this.clearSeq) return;
    const p = this.save.persistent;
    // ステージのクリア回数（次のステージが解放される）
    const sid = this.save.currentRun.stageId ?? 'dungeon';
    const hs = this.save.currentRun.hero;
    const rs = this.combat.runStats?.() ?? {};
    const summary = {
      stageId: sid, level: hs?.level ?? 1, startLevel: hs?.startLevel ?? null, peakLevel: rs.peakLevel ?? hs?.level ?? 1,
      climaxes: rs.climaxes ?? 0, expLost: rs.expLost ?? 0, floors: this.dcfg.floorsPerDungeon, gold: Math.max(0, Math.floor(this.save.currentRun.gold ?? 0)),
      rp: Math.round(this.B.baseCamp.rpOnClear * fallRpMul(p, this.B))
    };
    p.stageClears ??= {};
    p.stageClears[sid] = (p.stageClears[sid] ?? 0) + 1;
    this.emit('stageClear', { stageId: sid, count: p.stageClears[sid] });
    onDungeonClear(p, this.B);
    p.clearCount += 1;
    p.runCount += 1;
    p.rp = (p.rp ?? 0) + Math.round(this.B.baseCamp.rpOnClear * fallRpMul(p, this.B));
    this.cashOutGold('clear');
    // 最後のステージを抜けた：勇者は目を覚ます（2026-12-01：夢魔の寝室を消して、大娼館が最後に）
    if (sid === FINAL_STAGE_ID) {   // 2026-12-15：エクストラステージ（東洋の町）は数えない
      p.awakenings = (p.awakenings ?? 0) + 1;
      this.emit('awaken', { count: p.awakenings });
    }
    summary.first = (p.stageClears[sid] ?? 0) === 1;
    noteHeroReturnLevel(this.save, this.B);   // 2026-12-11：吸われたレベルのまま、拠点へ
    this.clearSeq = true;
    const finish = () => {
      if (!this.clearSeq) return;
      this.clearSeq = false;
      this.settleRunParty();   // 2026-12-11：冒険の記録を消す前に、仲間・エロ味方の行方を決める（前は消したあとで、さらわれた子が拠点に戻っていた）
      resetRun(this.save);
      this.combat.eco.applyNewRun();   // 次の冒険は、拠点の「ダンジョンに入る」から
    };
    const waits = Boolean(this.handlers.get('dungeonClear')?.size);
    this.emit('dungeonClear', { ...summary, finish });
    if (!waits) finish();
  }
};
