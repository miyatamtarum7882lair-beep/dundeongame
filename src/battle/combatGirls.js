// File: src/battle/combatGirls.js
// Combat のメソッド群：女の子ごとのしくみ（battle/girls/<子のID>.js）を、戦闘の要所から呼ぶ。
//   呼ぶ所（その子の kit に、同じ名前の関数があれば呼ぶ。this は Combat）
//     drainMul(e, skillId, flags)   技で吸う量の倍率（useSkill）
//     bindMul(e, b, bound)          拘束で吸う量の倍率（binderPulse）
//     skillHit(e, pl)               技が当たった（onStageEnd）
//     skillMiss(e, skillId, dist)   予告した技が、届かなかった（予告のあいだに離れられた。enemyDecide）
//     choice(e, skillId, answer)    誘いの答え（resolveChoice）
//     bindStart(e, skillId)         拘束が始まった（startBound）
//     bindSecond(e, b, bound)       拘束の 1 秒ごと（boundSecond）
//     bindEnd(e, b, reason)         拘束が解けた（escapeBound。reason：escape / climax）
//     damaged(e, dmg)               主人公に叩かれた（onEnemyDamaged）
//     defendSelf(e) / defendOther(target)   主人公の攻撃の空振り・ダメージ倍率（heroAttack）
//     killed(e)                     倒れた（gimmickOnKill）
//     act(e)                        敵の番のはじめ。true なら、その番はおしまい（exploration）
//     otherAct(u)                   ほかの子の番のはじめ（その子が階にいるとき）。true なら、その子の番はおしまい（girlOtherAct）
//     weights(e, actions, dist)     行動の重み（enemyActions）
//     strikeHit(e, k)               看板の攻めの予告に当たった（sigHit）
//     voice(e, line)                台詞の言い換え（speak）
//     turnEnd()                     主人公のターンの終わり（その子が階にいるとき、1 回）
//     otherHit(e, pl)               ほかの子の技が当たった（その子が階にいるとき）
//     otherDamaged(e, dmg)          ほかの子が主人公に叩かれた（その子が階にいるとき。風紀委員長の違反 など）
//     climaxStart(units)            主人公が絶頂した（その子が階にいるとき）
//     strikePop(e, k)               その子の予告が弾けた（当たっても外れても）
//     setupCast(e, skillId, ok)     その子が仕掛けの技（予告・地形・見せつけ）を使った（castSetup）
//     forceTouch(e)                 叩いたときに触れてしまう部位（無ければ null）
//     watching()                    主人公を見物している（見とれ癖が効く）
//     allyWeights(e, actions, dist) ほかの子の行動の重み（メイドさんが弱点を教える など）
//     edgeSecMul(e)                 焦らしの長さ（treeEdgeSecMul）
//     skillGate(e, skillId, flags)  技の直前。false なら、その技はやめる（useSkill）
//   たまっていくもの（meter）：save.currentRun.girlMeters（画面の表示は data/girlMeters.js）
import { GIRL_KITS } from './girls/index.js';
import { kitIdOf } from '../data/enemies.js';
import { earLickRealtime, lickAttackMul } from './girls/stage4/earLick.js';
import { slimeSleeveRealtime } from './girls/slimeSleeve.js';
import { STAGE1_WEB_MILESTONES } from '../data/stage1Rework.js';
import { treeEffects, webSkillMul, stackMul, clearWebField } from './skillTree.js';
import { SKILL_DEFS } from '../data/skills.js';

export const girlMethods = {
  girlKitOf(e) {
    return e?.kind === 'enemy' ? GIRL_KITS[kitIdOf(e.speciesId)] ?? null : null;   // 技を借りている子（堕ちた仲間。2026-12-04）は、借りた先のしくみ
  },

  /** その子の kit の name を呼ぶ（無ければ undefined） */
  girlHook(name, e, ...args) {
    const kit = this.girlKitOf(e);
    return kit?.[name] ? kit[name].call(this, e, ...args) : undefined;
  },

  /** いまの階にいる子の kit（同じ子は 1 回） */
  girlKitsHere() {
    const seen = new Set();
    const out = [];
    for (const u of this.exp?.units ?? []) {
      if (u.kind !== 'enemy' || seen.has(u.speciesId)) continue;
      seen.add(u.speciesId);
      const kit = GIRL_KITS[kitIdOf(u.speciesId)];
      if (kit && !out.includes(kit)) out.push(kit);
    }
    return out;
  },

  /** 階にいる子の kit の name を呼んで、どれか 1 つでも true なら true */
  girlAny(name, ...args) {
    return this.girlKitsHere().some((kit) => Boolean(kit[name]?.call(this, ...args)));
  },

  /** リアルタイム（毎フレーム、ゲーム内の秒）：その場にいる子の realtime（むちむちギャルの「このままでいいの？」など） */
  girlRealtime(dt) {
    if (!(dt > 0)) return;
    const paused = this.rangedPaused();   // 2026-12-03：技を受けているあいだは、遠くからのリアルタイムの攻撃は止まる
    this.heroStillTrack?.(dt, paused);   // 棒立ちの秒（2026-12-13。遠距離攻撃・耳舐めの「自分から」）
    this.portraitKissRealtime?.(dt, paused);   // 肖像画のキス（2026-12-14。combatPortraitKiss.js）
    for (const kit of this.girlKitsHere()) if (!(paused && kit.rangedRealtime)) kit.realtime?.call(this, dt);
    earLickRealtime(this, dt, paused);   // 遠隔耳舐め（止まっても、なめている音は鳴り続ける）
    slimeSleeveRealtime(this, dt, paused);   // 遠隔スライム操作魔法（2026-12-20）：筒のスライムが、濃さの管を包んで上下する
    this.earLockRealtime?.(dt);   // 耳拘束（combatEarLock.js）
    if (!paused) this.shotsUpdate?.(dt);       // リアルタイムの遠距離攻撃（combatShots.js）。止まるあいだは、飛んでいる弾も宙で止まる
    if (!paused) this.limitBrink?.();   // 限界：限界ゲージが 50 に届いた知らせ（2026-12-22。combatLimit.js）
    this.trapRealtime?.(dt, paused);      // ハートの檻・口づけの像（2026-12-01。combatTrapHarvest.js）
    if (!paused) this.districtRealtime?.(dt);  // 地下のクラブのスポットライト（combatDistrict.js）
  },

  /** 技を受けているあいだか（技の演出・拘束・シーン・選択・絶頂）：遠くからのリアルタイムの攻撃を止める（2026-12-03） */
  rangedPaused() {
    return Boolean(this.director?.busy?.() || this.bound || this.solo || this.choice || this.encore || this.sandwich || this.defeated
      || this.climax?.isClimax?.() || this.climax?.isAfterglow?.());
  },

  /** 主人公が壁ぎわにいる（まわり 8 マスで通れるのが、お尻シーフの wallAt 以下） */
  heroAtWall() {
    const h = this.exp?.hero;
    const map = this.exp?.map;
    if (!h || !map) return false;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && map.isWalkable(h.tx + dx, h.ty + dy)) n += 1;
    return n <= (this.B.girls.hipThief?.wall?.wallAt ?? 5);
  },

  /** こすり合わせに加わらない子・冒険者を吸わない子（むちむちギャル：時間を稼ぐ側） */
  girlNoRub(u) { return Boolean(this.girlKitOf(u)?.noRub); },
  girlNoNpc(u) { return Boolean(this.girlKitOf(u)?.noNpc); },

  /** 時間稼ぎ：こすり合わせ・吸われている冒険者の進みの倍率（むちむちギャルに責められているあいだ。無ければ 1） */
  stallMul() {
    let m = 1;
    for (const kit of this.girlKitsHere()) m = Math.max(m, kit.stallMul?.call(this) ?? 1);
    return m;
  },

  /** こすり合わせに、時間の制限が無い（むちむちギャルの「このままでいいの？」のあいだ） */
  rubUnlimited() {
    return this.girlKitsHere().some((kit) => Boolean(kit.rubUnlimited?.call(this)));
  },

  /** 階にいる子の kit の name を、それぞれ 1 回呼ぶ */
  girlEach(name, ...args) {
    for (const kit of this.girlKitsHere()) kit[name]?.call(this, ...args);
  },

  /** ほかの子の技が当たった：その場にいる子の otherHit（自分の技は除く） */
  girlOtherHit(e, pl) {
    for (const kit of this.girlKitsHere()) if (kit.id !== e?.speciesId) kit.otherHit?.call(this, e, pl);
  },

  /** ほかの子が叩かれた：その場にいる子の otherDamaged（叩かれた子のしくみは除く） */
  girlOtherDamaged(e, dmg) {
    for (const kit of this.girlKitsHere()) if (kit.id !== e?.speciesId) kit.otherDamaged?.call(this, e, dmg);
  },

  /** ほかの子の行動の重み（その場にいる子の allyWeights。自分は除く） */
  girlAllyWeights(e, actions, dist) {
    for (const kit of this.girlKitsHere()) if (kit.id !== e?.speciesId) kit.allyWeights?.call(this, e, actions, dist);
  },

  /** その子にかかっている強化（踊り子の声援の舞）の、吸う量の倍率 */
  girlUnitMul(u) {
    const T = this.B.tactics?.dancerCheer;
    const cheer = u && (u.cheerUntil ?? -1) >= (this.exp?.turnCount ?? 0) ? (T?.mul ?? 1) : 1;
    const heat = u && (u.aphroHeatUntil ?? -1) >= (this.exp?.turnCount ?? 0) ? 1.2 : 1;   // 媚薬入りの雫を踏んで発情（ウィッチサキュバス）
    return cheer * heat * (u?.girlBoost ?? 1) * (this.harvestUnitMul?.(u) ?? 1);   // 収穫祭の女王   // girlBoost：その子だけの強さ（ねこみみメイドの盗品をもらった・おひめさまの寵愛 など）
  },

  girlDrainMul(e, skillId, flags) {
    return (this.sukiDrainMul?.(e) ?? 1) * (this.learnedDrainMul?.(e, skillId) ?? 1) * (this.earnestDrainMul?.(e) ?? 1) * (this.keptDrainMul?.(e) ?? 1)   // 飼われている子も（2026-12-05）  // すき・覚えた技・煽られた真面目な子（2026-12-05。combatTease.js）
      * (this.girlHook('drainMul', e, skillId, flags) ?? 1) * (this.burstHabitDrainMul?.(e) ?? 1) * this.webDrainMul(e, skillId) * (this.dirDrainMul?.(e) ?? 1) * (this.refDrainMul?.(e) ?? 1);   // 搾りの時間（2026-12-12）   // 得意な向きから（combatDirection.js）   // 負けぐせ：その子の技で吸われやすい
  },

  /** スキルウェブの汎用の効果：その技の吸う量（skillMul）・たまっていくものが多いほど（meterDrain） */
  webDrainMul(e, skillId) {
    if (!e?.speciesId) return 1;
    const ult = Boolean(SKILL_DEFS[skillId]?.ultimate), effects = treeEffects(this.p, e.speciesId, this.B);
    const full = (x) => Math.max(0, Math.min(1, this.meter(x.meter) / (x.max ?? 100)));
    // 周の上乗せは、ほかの倍率と同じく、足し合わせてから 1 回だけ掛ける（2026-12-31。ここだけ掛け合わせたままで、10 周の子が 300 倍をこえて吸っていた）
    return webSkillMul(this.p, e.speciesId, skillId, this.B)
      * stackMul(effects, (x) => ult && x.kind === 'ultMul')   // 周回の「必殺技・改」
      * stackMul(effects, (x) => x.kind === 'meterDrain', (x) => 1 + x.per * full(x));
  },

  /** スキルウェブの汎用の効果：その子の技が当たると、主人公に一時状態（onHit） */
  webOnHit(e, pl) {
    if (!e?.speciesId || this.bound || this.climax?.isClimax?.()) return;
    for (const x of treeEffects(this.p, e.speciesId, this.B)) {
      if (x.kind !== 'onHit' || (x.skills !== 'any' && !x.skills.includes(pl.skillId))) continue;
      if (Math.random() >= (x.chance ?? 1)) continue;
      this.handleEvents(this.conditions.addStatus(x.status, x.turns ?? 1), e, pl.skillId);
    }
  },

  /** 経験値を吸う量・上限の倍率（いまの階の子の expBoost。お尻シーフのハメハメ）：{ mul, capMul } か null */
  //   peek：見るだけ（吸われた回数を数えない。エスカレートが進まない）
  expDrainBoost({ peek = false } = {}) {
    let out = null;
    for (const kit of this.girlKitsHere()) {
      const b = kit.expBoost?.call(this, { peek });
      if (b) out = { mul: (out?.mul ?? 1) * (b.mul ?? 1), capMul: (out?.capMul ?? 1) * (b.capMul ?? 1), beatMul: (out?.beatMul ?? 1) * (b.beatMul ?? 1),
        climaxMul: (out?.climaxMul ?? 1) * (b.climaxMul ?? b.mul ?? 1), climaxCapMul: (out?.climaxCapMul ?? 1) * (b.climaxCapMul ?? b.capMul ?? 1) };
    }
    return out;
  },

  /** 主人公が歩こうとした（その子の heroMoveCheck）：'wait'（その場で 1 ターン）・'block'・{ dx, dy } か null */
  girlMoveCheck(dx, dy) {
    for (const kit of this.girlKitsHere()) {
      const r = kit.heroMoveCheck?.call(this, dx, dy);
      if (r) return r;
    }
    return null;
  },

  /** 最後のドレインを、まだしない（つづけて果てさせる途中。お尻シーフのハメハメの 1・2 回目） */
  holdFinalDrain() {
    return this.girlKitsHere().some((kit) => kit.holdFinalDrain?.call(this));
  },

  girlAct(e) {
    // 2026-12-02：予告した手口・連携・大技は、予告どおりに（前は、予告を見ない子のしくみが先に動いて、予告と違う動きになることがあった）
    const KEEP = ['carry', 'bell', 'slimeCurse', 'doll', 'shrinkOrb', 'ritual', 'push', 'dive', 'squeeze', 'finisher', 'pincer', 'cover', 'unite', 'combo', 'comboPartner', 'ultimate'];
    if (!e.gev && e.planned && (e.tactic || KEEP.includes(e.intent?.kind))) return false;
    return Boolean(this.girlHook('act', e));
  },

  /** ほかの子の番（その子の kit 以外。階にいる子の kit の otherAct）：true なら、その番はおしまい（2026-12-01：人形の同期） */
  girlOtherAct(e) {
    if (this.kitStrikeHold?.(e)) return true;   // 看板を構えている（床が光っている）あいだは、動かない（2026-12-30。combatLagoon.js）
    return this.girlKitsHere().some((kit) => Boolean(kit.otherAct?.call(this, e)));
  },

  /** 主人公の攻撃の空振り・ダメージ倍率：{ dodge, mul } か null */
  girlDefendMod(target) {
    let out = this.girlHook('defendSelf', target) ?? null;
    for (const kit of this.girlKitsHere()) {
      const m = kit.defendOther?.call(this, target);
      if (!m) continue;
      out = { ...(out ?? {}), dodge: Boolean(out?.dodge || m.dodge), mul: (out?.mul ?? 1) * (m.mul ?? 1) };
    }
    const guard = this.exp?.map?.domains ? this.domainGuard(target) : 1;   // 蜜室の中で、守られている（2026-12-30）
    if (guard < 1) out = { ...(out ?? {}), mul: (out?.mul ?? 1) * guard };
    const lick = lickAttackMul(this);   // 力が抜ける：耳をなめられた秒数だけ、だれを叩いても弱い（その階のあいだ。だれになめられても）
    if (lick < 1) out = { ...(out ?? {}), mul: (out?.mul ?? 1) * lick };
    return out;
  },

  // ---- たまっていくもの ----
  /** 持ち味が満ちたとき（data/stage1Rework.js の STAGE1_WEB_MILESTONES）：いちばん近いその子のウェブが育つ。1 階に 1 回 */
  meterMilestone(key, before, after) {
    const M = STAGE1_WEB_MILESTONES[key];
    if (!M || !this.exp?.units) return;
    const at = M.at(this.B);
    const crossed = M.countdown ? before > at && after <= at : before < at && after >= at;
    if (!crossed) return;
    const run = this.save.currentRun;
    run.meterMilestones ??= {};
    if (run.meterMilestones[key] === run.floor) return;
    run.meterMilestones[key] = run.floor;
    const species = key.split('.')[0];
    const hero = this.exp.hero;
    const u = this.exp.units.filter((x) => x.kind === 'enemy' && x.hp > 0 && x.speciesId === species)
      .sort((a, b) => Math.max(Math.abs(a.tx - hero.tx), Math.abs(a.ty - hero.ty)) - Math.max(Math.abs(b.tx - hero.tx), Math.abs(b.ty - hero.ty)))[0];
    if (u) this.treeGain(u, M.points, u);
  },

  /** 予告のマス（2026-11-23。シーフちゃんの背中など）：turns ターンのあいだ、床に光る印（app/draw/mapMarks.js の drawWarnTiles） */
  warnTile({ x, y, color = '#ff6fb5', label = '', owner = null, turns = 1 }) {
    this.warnTiles = (this.warnTiles ?? []).filter((t) => !(t.x === x && t.y === y));
    this.warnTiles.push({ x, y, color, label, owner, until: (this.exp?.turnCount ?? 0) + turns });
  },

  clearWarnTiles(owner = null) {
    this.warnTiles = owner == null ? [] : (this.warnTiles ?? []).filter((t) => t.owner !== owner);
  },

  /** いま光っている予告のマス */
  activeWarnTiles() {
    const now = this.exp?.turnCount ?? 0;
    this.warnTiles = (this.warnTiles ?? []).filter((t) => t.until >= now);
    return this.warnTiles;
  },

  /** その階のあいだ、その子の値を止める（絶頂のあと。girls/aftermath1.js）：{ noDown, min } */
  holdMeter(key, { noDown = false, min = null } = {}) {
    const run = this.save.currentRun;
    run.girlMeterHold ??= {};
    run.girlMeterHold[key] = { floor: run.floor, noDown, min };
  },

  meter(key) {
    return this.save.currentRun.girlMeters?.[key] ?? 0;
  },

  /** 拠点に入った（2026-11-29。main.showBaseCamp から）：冒険の中の状態を、すべて消す */
  baseReset() {
    const run = this.save.currentRun;
    clearWebField(this.p);        // 蜜室の中で冒険が終わると、その子のウェブが「ぜんぶ開いた」まま残っていた（2026-12-31。開いた印は、この先の wipeRunState で先に消える）
    this.webSnap = null;          // ウェブの小さな知らせの、前の開き具合（combatTree.js）
    run.girlMeters = {};          // 女の子のしくみの値（唇の跡・恋心・しつけ・催眠 など）
    run.girlMeterHold = {};
    run.spillPrime = null;
    run.spillChain = null;
    run.shrinkUntil = -1;
    run.twinOrder = null;
    run.twinTrick = false;
    run.drainSlime = null;        // 2026-12-11：お腹のドレインスライムも、拠点には持ちこまない（大噴出の雫も、下の spills で消える）
    // 2026-12-15：拠点に戻ったら、経験値の濃さは 0。おたま肥大魔法・もみほぐし・金的の構えも、持ちこまない
    if ((run.expDensity ?? 0) > 0) { const was = run.expDensity; run.expDensity = 0; this.emit('expDensity', { gain: -was, total: 0, before: was, reset: true }); }
    this.otamaClear?.();
    if (run.kickAche) { run.kickAche = null; this.emit('kickAche', { end: true }); }   // 金的のじんじん（2026-12-18）
    if (this.knead) { this.knead = null; this.emit('kneadEnd', {}); }
    this.aphroClear?.();          // 媚薬（ウィッチサキュバス）
    if (this.tentacleState) this.tentacleEnd?.('cancel');   // 触手（2026-12-17。combatTentacle.js）：吸いつき・ウェブに入った分も、持ちこまない
    run.tentacleWeb = 0;
    this.academyBaseReset?.();    // 学園の子の続いている搾り取り（2026-12-18。combatAcademy.js）
    this.lagoonReset?.();         // 塗りたての爪・紅の跡（2026-12-30。combatLagoon.js）
    this.eastBaseReset?.();       // おあずけの札・鈴の札・指わっか・堕ちるおくすり（2026-12-15。combatEast.js）
    for (const l of this.earLocks?.() ?? []) if (l.style === 'vacuum') this.emit('earLockSound', { phase: 'end', id: l.id });
    this.earLockList = [];
    this.sandwich = null;
    this.shotTurnHits = 0;
    const ex = this.exp;
    if (ex) {
      ex.kbStreak = null;
      ex.kbKisses = [];
      ex.kbLips = [];
      ex.shots = [];
      ex.gooSwamp = [];
      ex.spills = [];             // こぼれ・スライムの雫（拾われなかった能力は、p の pending から次の階の始めに戻る）
      ex.barriers = [];
      ex.hazards = [];
      ex.witchSteam = [];
    }
    this.wipeRunState();          // 残りの、冒険のあいだに付いた値 ぜんぶ（2026-12-23。combat.js）。上は、演出を止める知らせを出すため
  },

  setMeter(key, n) {
    const run = this.save.currentRun;
    run.girlMeters ??= {};
    // 止められた値（holdMeter。その階のあいだ）：下がらない（noDown）・min より下がらない
    const hold = run.girlMeterHold?.[key];
    if (hold && hold.floor === run.floor) {
      const cur = run.girlMeters[key] ?? 0;
      if (hold.noDown && n < cur) n = cur;
      if (hold.min != null && n < hold.min) n = hold.min;
    }
    const before = run.girlMeters[key] ?? 0;
    run.girlMeters[key] = Math.round(n * 100) / 100;
    this.meterMilestone?.(key, before, run.girlMeters[key]);   // 持ち味が満ちた：その子のウェブが育つ（ステージ 1）
  }
};
