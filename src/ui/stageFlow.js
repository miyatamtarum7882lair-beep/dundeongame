// File: src/ui/stageFlow.js
// 拠点へ戻る・ステージに入る（2026-12-23 main.js から切り出し。動きは変えていない）：
//   showBaseCamp：題名から・冒険のあと（クリア・撤退・ゲームオーバー）・回想のあとに、拠点（野営地／面影の間）を始める。仲間の精算・出迎え・スキルウェブの進み
//   enterStage：ステージに入る前の支度（種・レベル・道具・その冒険だけの記録を最初から）をして、1 階を始める
//   片づけと支度の順番に意味がある（先に演出と戦闘の状態を消す → 仲間の精算 → 拠点を作る → 出迎え）。並べ替えるときは、テストも見る
//   テスト：tools/test-stage-flow.mjs
import { refillItems } from '../battle/refill.js';
import { heroStartLevel } from '../battle/heroBonus.js';
import { heroOwnedIds } from '../battle/heroWeb.js';
import { freshDreamHero, heroCarryLevel, scheduleSave } from '../core/storage.js';
import { COMPANIONS } from '../data/companions.js';
import { resetFall } from '../data/corruption.js';
import { hasBlessing } from '../data/fallBlessings.js';
import { LEWD_ALLIES, invasionOf } from '../data/lewdAllies.js';
import { ITEMS, ITEM_IDS } from '../data/shopCatalog.js';
import { STAGES_BY_ID } from '../data/stages.js';
import { webSnapshotAll } from './webProgress.js';
import { openWebRecap } from './webRecapView.js';

/**
 * @param {object} o main.js の部品と、main.js に残した状態への口
 *   isTitleActive()・leaveTitle()：題名の画面。takeRunEndTitle()：冒険の終わり方の見出し（受け取ると消える）
 *   clearRunFx()：冒険の画面に残った演出を消す。clearRecapFx()：進みの全体図を出す前に、知らせの演出を消す。playIris()：場面の切り替えの幕
 *   companionsWelcome・lewdAllyWelcome・campBanter：出迎え（次の台詞の秒を返す）。dock()：用事の帯
 */
export function createStageFlow({
  B, save, clock, audio, bgm, floatLog, exploration, combat, timeMode, boundCharm, offers, dock, isTitleActive, leaveTitle, takeRunEndTitle, clearRunFx, clearRecapFx, playIris,
  refreshBaseHero, refreshCorruption, clearNormalDebuffs, applyDebugLoadout, companionsWelcome, lewdAllyWelcome, campBanter, heroLevelInfo
}) {
  function showBaseCamp({ room = 'camp' } = {}) {
    if (!isTitleActive() && !exploration.base) { audio.playSE('irisOpen'); playIris(); }   // 冒険から戻った（2026-12-21）
    leaveTitle();
    bgm.setStage(null);   // 拠点は、いつもの曲
    if (timeMode.mode !== 'TURN') timeMode.leave();
    combat.climax.reset();
    clearRunFx();   // 画面に残った演出（main.js）
    combat.baseReset?.();   // 冒険の中の状態（しくみの値・連続・弾・沼・耳拘束 など）も、すべて消す（2026-11-29）
    boundCharm.clear();
    audio.setMuffle(0);
    refreshBaseHero();
    resetFall(save.persistent);   // 拠点では、堕ち度は 0（雪辱ポイントは、敗北・クリアのときの段で計算済み）
    refreshCorruption();
    // 2026-12-11：負けた・撤退・クリアのときは、冒険の記録を消す前に決めてある（exploration.settleRunParty）。それ以外は、ここで
    const pend = combat.pendingSettle;
    combat.pendingSettle = null;
    const lewdWent = pend?.lewdWent ?? combat.lewdAllySettle?.() ?? [];   // エロ味方（2026-12-10）：拠点の浸食で、残っている仲間が染まる
    const settle = pend?.settle ?? combat.companionsSettle?.() ?? { lost: [], went: [] };   // 同行した仲間：戻らなかった子は、もういない（2026-12-03）
    exploration.startBase(room, { arrive: room !== 'camp' });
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
      floatLog.push({ text: last ? `夢の入り口：目の前の「もう一度の門」で、${last.name}へ入り直せる。左に雪辱（勇者ウェブ・レベルもどし薬）、右に支度。右の「拠点の用事」からも、すぐ開ける` : '夢の入り口：左に雪辱（勇者ウェブ・レベルもどし薬）、右に支度、奥に夢の門。右の「拠点の用事」からも、すぐ開ける', color: 'gold', mark: '✦', importance: 'major' });
      if (heroLevelInfo().can) floatLog.push({ text: '吸われたレベルを戻せる（左のレベルもどし薬・右の帯の「Lv もどし」）', color: 'gold', mark: '▲', importance: 'major' });
    }
    dock()?.dirty();
  }

  // 冒険の終わり（クリア・撤退・ゲームオーバー）に、スキルウェブの全体図で、この冒険で進んだ分を見せる（2026-12-09。ui/webRecapView.js）
  function showWebRecapIfAny() {
    const before = save.currentRun.webStart;
    if (!before || save.sandboxBackup) return;
    save.currentRun.webStart = null;
    scheduleSave(save);
    clearRecapFx();   // 進み具合の知らせ・吸われた経験値の線 など（main.js）
    const title = takeRunEndTitle() ?? '冒険の終わり';
    clock.pause('webRecap');
    openWebRecap({ save, B, before, title, playSE: (id, o) => audio.playSE(id, o), fontFamily: B.ui.fontFamily, onClose: () => clock.resume('webRecap') });
  }

  /** ステージに入る（拠点の扉から） */
  function enterStage(stageId = 'dungeon') {
    save.currentRun.stageId = stageId;   // ステージ（data/stages.js）
    save.persistent.lastStageId = stageId;   // 2026-12-19：拠点の「もう一度の門」・帯の「もう一度」（さっきのステージへ、すぐ入り直す）
    save.currentRun.webStart = webSnapshotAll(save.persistent, B);   // この冒険で、スキルウェブがどれだけ進んだか（帰ったときに全体図で見せる）
    save.currentRun.heroWebStart = heroOwnedIds(save.persistent);   // 2026-12-16：冒険の始めに持っていた勇者のウェブのノード（吸われたノードを、割れた台座で見せる）
    bgm.setStage(stageId);               // ステージごとの BGM
    // ダンジョンに入るたびに、敵は Lv1 から（吸った累計・負け癖・記憶などは残る）
    save.persistent.enemyLevels = { ...(save.persistent.dreamEnemyLevels ?? {}) };
    delete save.persistent.dreamEnemyLevels;
    save.currentRun.seed = (Math.random() * 0xffffffff) >>> 0;   // 入るたびに、違う形・違う敵
    save.currentRun.floor = 1;   // ダンジョンは毎回 1 階から
    // 夢魔の夢：入るたびに、勇者は同じレベル（勇者の力の解放で上がる）・選んだ武器で
    const carried = heroCarryLevel(save.persistent, B, { enter: true });
    freshDreamHero(save, { enter: true });   // 2026-12-11：吸われたまま持ち帰ったレベルなら、そのレベルで（僧侶ちゃんに戻してもらっていなければ）
    if (carried < heroStartLevel(save.persistent, B)) floatLog.push({ text: `吸われたままの Lv${carried.toLocaleString()} で、夢の奥へ……（拠点のレベルもどし薬で、戻せた）`, color: 'pink', mark: '♥', importance: 'major' });
    save.currentRun.gold = 0;   // 所持金は 0 から（床に落ちているのを拾う）
    // 2026-12-15 拠点の改修 2：補充の箱を調べ忘れても、出かけるときに決めた数まで補充する（無料・決めた数までなので、損得は変わらない）
    { const got = refillItems(save.persistent, B); if (got.length) floatLog.push({ text: `出かける前に補充した：${got.map((x) => `${x.name} ${x.before} → ${x.after}`).join("・")}`, color: "gold", mark: "▲" }); }
    combat.eco.applyBaseStats();   // 拠点で強化した最大MP・最大HP
    // ダンジョンに入るときは、HP と MP を全回復
    save.currentRun.hero.hp = save.currentRun.hero.maxHp;
    save.currentRun.hero.mp = save.currentRun.hero.maxMp;
    const h0 = save.currentRun.hero;
    // その冒険だけのもの（技能・スキルの枠とクールダウン・寄り道・誘いの記憶・装身具・追ってくる子）は、入るたびに最初から。スキルは入ったあとで、また 1 つ手に入る
    save.currentRun.kills = 0;
    // 身を委ねる（2026-12-08）：このランで委ねた・迷って引き返した回数
    save.currentRun.yielded = 0;
    save.currentRun.yieldBacked = 0;
    save.currentRun.yieldBackedTotal = 0;
    save.currentRun.yieldHinted = false;
    save.currentRun.runSkills = {};
    save.currentRun.runSkillOffer = null;
    save.currentRun.runSkillOfferTitle = null;
    save.currentRun.skillSlots = [];
    save.currentRun.skillCd = {};
    save.currentRun.skillTaken = {};   // 補習で取り上げられたスキル（2026-12-05）
    save.currentRun.pirateCargo = [];   // 女海賊の積み荷（2026-12-05）
    save.currentRun.detour = null;
    save.currentRun.temptMemory = {};
    save.currentRun.relics = [];
    save.currentRun.pursuer = null;
    // 装備は床で拾う（デバッグの装備棚で選んでいれば、それを着けて始まる）
    save.persistent.equipment ??= {};
    save.persistent.equipment.armor = null;
    applyDebugLoadout();
    save.currentRun.hero.mp = save.currentRun.hero.maxMp;
    resetFall(save.persistent);   // 堕ち度は、ダンジョンに入るたびに 0（自分から負けに向かうたびに上がる。2026-12-06）
    refreshCorruption();
    save.currentRun.entryHero = { level: h0.level, exp: h0.exp, hpLevel: h0.hpLevel, maxHp: h0.maxHp, maxMp: h0.maxMp - (h0.tempMaxMp ?? 0) };
    // 堕ち度の恩恵「堕落の祝福」：入るたびに、アイテムを1つ
    if (hasBlessing(save.persistent, 'fallenGrace')) {
      const ids = ITEM_IDS;
      const id = ids[Math.floor(Math.random() * ids.length)];
      save.persistent.consumables[id] = (save.persistent.consumables[id] ?? 0) + 1;
      floatLog.push({ text: `堕落の祝福：${ITEMS[id].name}をもらった`, importance: 'major', color: '#ff4fa3' });
    }
    const went = combat.companionsStartRun?.() ?? [];   // 同行する仲間（2026-12-03。combatCompanion.js）
    if (went.length) floatLog.push({ text: `${went.map((id) => COMPANIONS[id].name).join('と')}が、いっしょに来てくれた（守りきれないと、さらわれる）`, color: '#ffe9a8', mark: '◆', importance: 'major' });
    const lewdWent = combat.lewdAllyStartRun?.() ?? [];   // エロ味方（2026-12-10）
    if (lewdWent.length) floatLog.push({ text: `${lewdWent.map((id) => LEWD_ALLIES[id].name).join('と')}が、ついてきた（戦いでは助けない。そばで、ずっと誘惑してくる）`, color: LEWD_ALLIES[lewdWent[0]].color, mark: '♥', importance: 'major' });
    exploration.startFloor(1);
    clearNormalDebuffs();   // 1 階を始めたあとで（階の始まりに足される蓄積ゲージも消す）
    scheduleSave(save);
    // 入った瞬間に、ランダムなスキルを 1 つ（選べるなら、すぐに選ぶ画面。選ぶまで時間は止まる）
    combat.grantEntrySkill();
    offers.showNext();
    scheduleSave(save);
  }

  return { showBaseCamp, enterStage };
}
