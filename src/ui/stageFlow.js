// File: src/ui/stageFlow.js
// 拠点へ戻る・ステージに入る（2026-12-23 main.js から切り出し。動きは変えていない）：
//   showBaseCamp：題名から・冒険のあと（クリア・撤退・ゲームオーバー）・回想のあとに、拠点（浮島／面影の間）を始める。仲間の精算・出迎え・スキルウェブの進み
//   enterStage：ステージに入る前の支度（種・レベル・道具・その冒険だけの記録を最初から）をして、1 階を始める
//   片づけと支度の順番に意味がある（先に演出と戦闘の状態を消す → 仲間の精算 → 冒険の記録を新品に → 拠点を作る → 出迎え）。並べ替えるときは、テストも見る
//   2026-12-23：冒険の記録（currentRun）は、拠点に戻るとき・入るとき、どちらも丸ごと新品に（値を選んで消していたので、封印・必殺ゲージ などが次の冒険に残っていた）。
//     戦闘の側の値は combat.baseReset が、ページを開いた直後の姿に戻す。だから、新しい値を足しても、ここに書き足さなくてよい
//   テスト：tools/test-stage-flow.mjs
import { applyDreamToRun } from '../battle/dream.js';
import { refillItems } from '../battle/refill.js';
import { heroStartLevel } from '../battle/heroBonus.js';
import { heroOwnedIds } from '../battle/heroWeb.js';
import { blankRun, freshDreamHero, heroCarryLevel, resetRun, scheduleSave } from '../core/storage.js';
import { applyKeep, readKeep } from '../core/runKeep.js';
import { COMPANIONS } from '../data/companions.js';
import { resetFall } from '../data/corruption.js';
import { hasBlessing } from '../data/fallBlessings.js';
import { LEWD_ALLIES, invasionOf } from '../data/lewdAllies.js';
import { ITEMS, ITEM_IDS } from '../data/shopCatalog.js';
import { STAGES_BY_ID } from '../data/stages.js';
import { webSnapshotAll } from '../battle/webProgress.js';
import { openWebRecap } from './webRecapView.js';

/**
 * @param {object} o src/app の部品と、src/app に残した状態への口
 *   isTitleActive()・leaveTitle()：題名の画面。takeRunEndTitle()：冒険の終わり方の見出し（受け取ると消える）
 *   clearRunFx()：冒険の画面に残った演出を消す。clearRecapFx()：進みの全体図を出す前に、知らせの演出を消す。playIris()：場面の切り替えの幕
 *   companionsWelcome・lewdAllyWelcome・campBanter：出迎え（次の台詞の秒を返す）。dock()：用事の帯
 */
export function createStageFlow({
  B, save, clock, audio, bgm, floatLog, exploration, combat, timeMode, boundCharm, offers, dock, isTitleActive, leaveTitle, takeRunEndTitle, clearRunFx, clearRecapFx, playIris,
  refreshBaseHero, refreshCorruption, clearNormalDebuffs, applyDebugLoadout, companionsWelcome, lewdAllyWelcome, campBanter, heroLevelInfo
}) {
  function showBaseCamp({ room = 'camp', near = null } = {}) {
    if (!isTitleActive() && !exploration.base) { audio.playSE('irisOpen'); playIris(); }   // 冒険から戻った（2026-12-21）
    leaveTitle();
    bgm.setStage(null);   // 拠点は、いつもの曲
    if (timeMode.mode !== 'TURN') timeMode.leave();
    combat.climax.reset();
    clearRunFx();   // 画面に残った演出（src/app）
    combat.baseReset?.();   // 冒険の中の状態（しくみの値・連続・弾・沼・耳拘束 など）も、すべて消す（2026-11-29）
    boundCharm.clear();
    audio.setMuffle(0);
    resetFall(save.persistent);   // 拠点では、堕ち度は 0（雪辱ポイントは、敗北・クリアのときの段で計算済み）
    refreshCorruption();
    // 2026-12-11：負けた・撤退・クリアのときは、冒険の記録を消す前に決めてある（exploration.settleRunParty）。それ以外は、ここで
    const pend = combat.pendingSettle;
    combat.pendingSettle = null;
    const lewdWent = pend?.lewdWent ?? combat.lewdAllySettle?.() ?? [];   // エロ味方（2026-12-10）：拠点の浸食で、残っている仲間が染まる
    const settle = pend?.settle ?? combat.companionsSettle?.() ?? { lost: [], went: [] };   // 同行した仲間：戻らなかった子は、もういない（2026-12-03）
    // 冒険は、ここで終わり（2026-12-23）：負け・クリア・撤退では、もう消してある。冒険の途中でページを読み直した・ゲームを終えたときは、ここで消す
    resetRun(save);
    refreshBaseHero();
    exploration.startBase(room, { arrive: room !== 'camp', near });
    clearNormalDebuffs();
    scheduleSave(save);
    if (room === 'camp') {
      const t = companionsWelcome(settle);
      const t2 = lewdAllyWelcome(lewdWent, settle, save.persistent.lewdInvasionSeen ?? 0, t);
      campBanter(Math.max(t ?? 0, t2 ?? 0) + 0.6);
    }
    save.persistent.lewdInvasionSeen = invasionOf(save.persistent, B).lv;
    showWebRecapIfAny();
    if (room === 'camp') {
      const last = STAGES_BY_ID[save.persistent.lastStageId];
      floatLog.push({ text: last ? `目の前の門で、もう一度「${last.name}」へ` : '夢の入り口：できることは、右の「拠点の用事」から', color: 'gold', mark: '✦', importance: 'major' });
      if (heroLevelInfo().can) floatLog.push({ text: 'レベルもどし薬で力を戻せる', color: 'gold', mark: '▲', importance: 'major' });
    }
    dock()?.dirty();
  }

  // 冒険の終わり（クリア・撤退・ゲームオーバー）に、スキルウェブの全体図で、この冒険で進んだ分を見せる（2026-12-09。ui/webRecapView.js）
  function showWebRecapIfAny() {
    const before = save.currentRun.webStart;
    if (!before || save.sandboxBackup) return;
    save.currentRun.webStart = null;
    scheduleSave(save);
    clearRecapFx();   // 進み具合の知らせ・吸われた経験値の線 など（src/app）
    const title = takeRunEndTitle() ?? '冒険の終わり';
    clock.pause('webRecap');
    openWebRecap({ save, B, before, title, playSE: (id, o) => audio.playSE(id, o), fontFamily: B.ui.fontFamily, onClose: () => clock.resume('webRecap') });
  }

  /** ステージに入る（拠点の扉から） */
  function enterStage(stageId = 'dungeon') {
    combat.baseReset?.();   // 拠点の掛け合いの続き・（拠点を通らずに入ったときの）前の冒険の残り
    combat.pendingSettle = null;
    blankRun(save);   // 冒険の記録は、まっさらから（2026-12-23）
    save.currentRun.stageId = stageId;   // ステージ（data/stages.js）
    save.persistent.lastStageId = stageId;   // 2026-12-19：拠点の「もう一度の門」・帯の「もう一度」（さっきのステージへ、すぐ入り直す）
    save.currentRun.webStart = webSnapshotAll(save.persistent, B);   // この冒険で、スキルウェブがどれだけ進んだか（帰ったときに全体図で見せる）
    save.currentRun.heroWebStart = heroOwnedIds(save.persistent);   // 2026-12-16：冒険の始めに持っていた勇者のウェブのノード（吸われたノードを、割れた台座で見せる）
    bgm.setStage(stageId);               // ステージごとの BGM
    // ダンジョンに入るたびに、敵は Lv1 から（吸った累計・負け癖・記憶などは残る）
    save.persistent.enemyLevels = { ...(save.persistent.dreamEnemyLevels ?? {}) };
    delete save.persistent.dreamEnemyLevels;
    save.currentRun.seed = (Math.random() * 0xffffffff) >>> 0;   // 入るたびに、違う形・違う敵
    // 持ち帰ったレベルと拠点で選んだ武器で入る。
    const carried = heroCarryLevel(save.persistent, B, { enter: true });
    freshDreamHero(save, { enter: true });   // 2026-12-11：吸われたまま持ち帰ったレベルなら、そのレベルで（僧侶ちゃんに戻してもらっていなければ）
    if (carried < heroStartLevel(save.persistent, B)) floatLog.push({ text: `吸われたままの Lv${carried.toLocaleString()} で、夢の奥へ……`, color: 'pink', mark: '♥', importance: 'major' });
    // 2026-12-15 拠点の改修 2：補充の箱を調べ忘れても、出かけるときに決めた数まで補充する（無料・決めた数までなので、損得は変わらない）
    { const got = refillItems(save.persistent, B); if (got.length) floatLog.push({ text: `出かける前に補充した：${got.map((x) => `${x.name} ${x.before} → ${x.after}`).join("・")}`, color: "gold", mark: "▲" }); }
    combat.eco.applyBaseStats();   // 拠点で強化した我慢・魔力の最大値
    // 敗北後の夢で選んだこと（2026-12-23：前は、ここで勇者を作り直したときに消えて、効いていなかった）
    const dream = applyDreamToRun(save.persistent, save.currentRun);
    if (dream?.mpMul) floatLog.push({ text: `夢の約束：我慢の最大値 ×${dream.mpMul}（この冒険だけ）`, color: 'pink', mark: '♥', importance: 'major' });
    if (dream?.gold) floatLog.push({ text: `夢の約束：所持金 +${dream.gold}G`, color: 'pink', mark: '♥', importance: 'major' });
    // 入るときは、魔力と我慢を全回復
    save.currentRun.hero.mana = save.currentRun.hero.maxMana;
    save.currentRun.hero.mp = save.currentRun.hero.maxMp;
    const h0 = save.currentRun.hero;
    // 装備は床で拾う（デバッグの装備棚で選んでいれば、それを着けて始まる）
    save.persistent.equipment ??= {};
    save.persistent.equipment.armor = null;
    applyDebugLoadout();
    save.currentRun.hero.mp = save.currentRun.hero.maxMp;
    resetFall(save.persistent);   // 堕ち度は、ダンジョンに入るたびに 0（自分から負けに向かうたびに上がる。2026-12-06）
    refreshCorruption();
    save.currentRun.entryHero = { level: h0.level, exp: h0.exp, maxMp: h0.maxMp - (h0.tempMaxMp ?? 0) };
    save.currentRun.honeyTaken = save.persistent.consumables.levelHoney > 0;
    // 堕ち度の恩恵「堕落の祝福」：入るたびに、アイテムを1つ
    if (hasBlessing(save.persistent, 'fallenGrace')) {
      const ids = ITEM_IDS.filter((id) => id !== 'levelHoney');
      const id = ids[Math.floor(Math.random() * ids.length)];
      save.persistent.consumables[id] = (save.persistent.consumables[id] ?? 0) + 1;
      floatLog.push({ text: `堕落の祝福：${ITEMS[id].name}をもらった`, importance: 'major', color: '#ff4fa3' });
    }
    const went = combat.companionsStartRun?.() ?? [];   // 同行する仲間（2026-12-03。combatCompanion.js）
    if (went.length) floatLog.push({ text: `${went.map((id) => COMPANIONS[id].name).join('と')}が、いっしょに来てくれた`, color: '#ffe9a8', mark: '◆', importance: 'major' });
    const lewdWent = combat.lewdAllyStartRun?.() ?? [];   // エロ味方（2026-12-10）
    if (lewdWent.length) floatLog.push({ text: `${lewdWent.map((id) => LEWD_ALLIES[id].name).join('と')}が、ついてきた`, color: LEWD_ALLIES[lewdWent[0]].color, mark: '♥', importance: 'major' });
    firstFloor();
  }

  /** 1 階を始める（入ったとき・1 階の続きから） */
  function firstFloor() {
    exploration.startFloor(1);
    clearNormalDebuffs();   // 1 階を始めたあとで（階の始まりに足される蓄積ゲージも消す）
    scheduleSave(save);
    // 入った瞬間に、ランダムなスキルを 1 つ（選べるなら、すぐに選ぶ画面。選ぶまで時間は止まる）
    combat.grantEntrySkill();
    offers.showNext();
    scheduleSave(save);
  }

  /**
   * 続きから（2026-12-28。core/runKeep.js）：控えてある階を、その階の始めの状態から、もう一度始める。控えが無ければ、何もせず false
   *   戦闘の側は、ページを開いた直後の姿にしてから、冒険の記録と残る記録を戻す（baseReset は、いまの冒険の記録も書きかえるので、必ず先に）
   */
  function resumeStage() {
    const kept = readKeep(save);
    if (!kept) return false;
    leaveTitle();
    if (timeMode.mode !== 'TURN') timeMode.leave();
    combat.climax.reset();
    clearRunFx();
    combat.baseReset?.();
    combat.pendingSettle = null;
    boundCharm.clear();
    audio.setMuffle(0);
    applyKeep(save, exploration, kept);
    refreshCorruption();
    bgm.setStage(kept.stageId);
    const st = STAGES_BY_ID[kept.stageId];
    floatLog.push({ text: `${st?.name ?? ''}：${save.currentRun.haven === kept.floor ? 'セーフティルームから' : 'この階の始めから'}、続きを始めた`, color: 'gold', mark: '✦', importance: 'major' });
    if (kept.floor <= 1) firstFloor();
    else if (save.currentRun.haven === kept.floor) {   // ボス戦の前のセーフティルームから（2026-12-30）
      exploration.startHaven(kept.floor);
      scheduleSave(save);
    } else {
      exploration.startFloor(kept.floor);   // 選んでいる途中だった候補は、floorStart の知らせで、もう一度出る（app/wire/explore.js）
      scheduleSave(save);
    }
    return true;
  }

  return { showBaseCamp, enterStage, resumeStage };
}
