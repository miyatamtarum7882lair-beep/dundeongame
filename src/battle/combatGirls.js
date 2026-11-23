// File: src/battle/combatGirls.js
// Combat のメソッド群：女の子ごとのしくみ（battle/girls/<子のID>.js）を、戦闘の要所から呼ぶ。
//   呼ぶ所（その子の kit に、同じ名前の関数があれば呼ぶ。this は Combat）
//     drainMul(e, skillId, flags)   技で吸う量の倍率（useSkill）
//     bindMul(e, b, bound)          拘束で吸う量の倍率（binderPulse）
//     skillHit(e, pl)               技が当たった（onStageEnd）
//     choice(e, skillId, answer)    誘いの答え（resolveChoice）
//     bindStart(e, skillId)         拘束が始まった（startBound）
//     bindSecond(e, b, bound)       拘束の 1 秒ごと（boundSecond）
//     bindEnd(e, b, reason)         拘束が解けた（escapeBound。reason：escape / climax）
//     damaged(e, dmg)               主人公に叩かれた（onEnemyDamaged）
//     defendSelf(e) / defendOther(target)   主人公の攻撃の空振り・ダメージ倍率（heroAttack）
//     killed(e)                     倒れた（gimmickOnKill）
//     act(e)                        敵の番のはじめ。true なら、その番はおしまい（exploration）
//     weights(e, actions, dist)     行動の重み（enemyActions）
//     strikeHit(e, k)               看板の攻めの予告に当たった（sigHit）
//     voice(e, line)                台詞の言い換え（speak）
//     turnEnd()                     主人公のターンの終わり（その子が階にいるとき、1 回）
//     otherHit(e, pl)               ほかの子の技が当たった（その子が階にいるとき）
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

export const girlMethods = {
  girlKitOf(e) {
    return e?.kind === 'enemy' ? GIRL_KITS[e.speciesId] ?? null : null;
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
      if (GIRL_KITS[u.speciesId]) out.push(GIRL_KITS[u.speciesId]);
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
    for (const kit of this.girlKitsHere()) kit.realtime?.call(this, dt);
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

  /** ほかの子の行動の重み（その場にいる子の allyWeights。自分は除く） */
  girlAllyWeights(e, actions, dist) {
    for (const kit of this.girlKitsHere()) if (kit.id !== e?.speciesId) kit.allyWeights?.call(this, e, actions, dist);
  },

  /** その子にかかっている強化（踊り子の声援の舞）の、吸う量の倍率 */
  girlUnitMul(u) {
    const T = this.B.tactics?.dancerCheer;
    const cheer = u && (u.cheerUntil ?? -1) >= (this.exp?.turnCount ?? 0) ? (T?.mul ?? 1) : 1;
    return cheer * (u?.girlBoost ?? 1) * (this.harvestUnitMul?.(u) ?? 1);   // 収穫祭の女王   // girlBoost：その子だけの強さ（ねこみみメイドの盗品をもらった・おひめさまの寵愛 など）
  },

  girlDrainMul(e, skillId, flags) {
    return (this.girlHook('drainMul', e, skillId, flags) ?? 1) * (this.burstHabitDrainMul?.(e) ?? 1);   // 負けぐせ：その子の技で吸われやすい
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
    return Boolean(this.girlHook('act', e));
  },

  /** 主人公の攻撃の空振り・ダメージ倍率：{ dodge, mul } か null */
  girlDefendMod(target) {
    let out = this.girlHook('defendSelf', target) ?? null;
    for (const kit of this.girlKitsHere()) {
      const m = kit.defendOther?.call(this, target);
      if (!m) continue;
      out = { ...(out ?? {}), dodge: Boolean(out?.dodge || m.dodge), mul: (out?.mul ?? 1) * (m.mul ?? 1) };
    }
    return out;
  },

  // ---- たまっていくもの ----
  meter(key) {
    return this.save.currentRun.girlMeters?.[key] ?? 0;
  },

  setMeter(key, n) {
    const run = this.save.currentRun;
    run.girlMeters ??= {};
    run.girlMeters[key] = Math.round(n * 100) / 100;
  }
};
