// File: src/ui/baseActions.js
// 拠点の用事（2026-12-23 main.js から切り出し。動きは変えていない）：
//   置き物・面影・仲間を調べたとき（interact・runBaseProp）／用事の帯（baseDockAction・baseDockState。ui/baseDock.js）／魔法陣で部屋を移る（warpRoom）
//   openBaseOverlay：拠点の画面を開いている間、時間を止める。閉じたら、主人公・置き物の印・帯を入れ直して、セーブする
//   画面遷移（showBaseCamp・enterStage・題名へ）は src/app のまま。ここからは、受け取った関数で呼ぶ
//   テスト：tools/test-base-actions.mjs
import { baseNoticeOf, baseTodo } from '../battle/baseTodo.js';
import { refillItems, refillTargets } from '../battle/refill.js';
import { TIPS_OFF } from '../core/debugFlag.js';
import { scheduleSave } from '../core/storage.js';
import { COMPANION_IDS, COMPANIONS } from '../data/companions.js';
import { LEWD_ALLIES } from '../data/lewdAllies.js';
import { ITEMS } from '../data/shopCatalog.js';
import { STAGES_BY_ID, stageUnlocked, finalGate } from '../data/stages.js';
import { dockStages } from './baseDock.js';
import { openCampBoard } from './campBoardView.js';
import { openMementoView } from './companionView.js';
import { hasCharmSetup, openGirlCodex } from './girlCodexView.js';
import { openHeroTrainView } from './heroTrainView.js';
import { openHeroWeb } from './heroWebView.js';
import { openTitleDebugPanel } from './titleDebugPanel.js';
import { openWeaponRackView } from './weaponRackView.js';
import { openWebAltar } from './webAltarView.js';
import { openWebMap } from './webMapView.js';

/**
 * @param {object} o src/app の部品と、src/app の画面を開く関数
 *   later(秒, 関数)：ゲームの時計で、あとで呼ぶ。dock()：用事の帯（ui/baseDock.js）。rackCompare(武器の ID)：持ち替えたときの差の表
 *   openMenu・openStatus・showTitleScreen・startStageWithConfirm・openCompanionTalkAt・openLewdAllyTalkAt・openGuideCat・openDebugArmory・startFxLab
 */
export function createBaseActions({
  B, save, clock, later, audio, floatLog, exploration, combat, dock, loadEnemyPortrait, openCharmEditor, refreshBaseHero, rackCompare,
  heroLevelInfo, drinkLevelPotion, wipeDebuffsAtBase, openMenu, openStatus, showTitleScreen, startStageWithConfirm, openCompanionTalkAt, openLewdAllyTalkAt,
  openGuide, openDebugArmory, startFxLab, preloadGallery = null
}) {
  // 拠点の画面（武器の棚・デバッグ）を開いている間は、時間を止める（主人公が歩かない）
  /** 立ち姿の図鑑ページ。「チャームポイントを設定し直す」でキャラ設定へ（閉じると、図鑑に戻る） */
  function openStatueCodex(id, done) {
    openGirlCodex({
      save, B, id,
      loadPortrait: (x) => loadEnemyPortrait(x),
      onRecharm: () => openCharmEditor(id, () => openStatueCodex(id, done)),
      onMap: () => openWebMap({ save, B, onPick: (x) => openStatueCodex(x, done), onClose: done }),
      onClose: done
    });
  }

  function openBaseOverlay(reason, open) {
    clock.pause(reason);
    open(() => {
      audio.playSE('uiClose');   // 2026-12-11：閉じる音（どの画面も、閉じるときは無音だった）
      clock.resume(reason);
      refreshBaseHero();
      refreshBaseNotices();   // 2026-12-11：置き物の絵（持っていく武器 など）と、名札の「できること」の印を、入れ直す
      dock()?.dirty();
      scheduleSave(save);
    });
  }

  /**
   * 拠点の改修（2026-12-11）：置き物・仲間の名札に、いまできることの印（battle/baseTodo.js）。置き物の立体の絵の値も入れ直す
   *   u.baseNotice：ui/mainOverlays.js の drawBaseLabels が出す。prop.notice：立体の絵（補充の箱の光 など）
   */
  function refreshBaseNotices() {
    if (!exploration.base) return;
    exploration.refreshBaseFixtures?.();
    const todo = baseTodo(save.persistent, B);
    for (const u of exploration.units) {
      if (u.kind !== 'prop' && u.kind !== 'buddy') continue;
      u.baseNotice = baseNoticeOf(todo, u);
      if (u.prop) u.prop.notice = Boolean(u.baseNotice);
    }
  }

  function openWeaponRack() {
    audio.playSE('heartPop');
    openBaseOverlay('rack', (done) => openWeaponRackView({ B, save, compareFor: rackCompare, onChange: () => { refreshBaseHero(); scheduleSave(save); }, onClose: done }));
  }

  /** 拠点を作り直す（立て札で仲間を連れ戻したとき：その子を、拠点に戻す）。主人公は、いた所のまま */
  function rebuildBaseKeepHero() {
    const h = exploration.hero;
    const at = h ? { x: h.tx, y: h.ty, dx: h.dir?.dx, dy: h.dir?.dy } : null;
    exploration.startBase();
    const n = exploration.hero;
    if (at && n && exploration.map.isWalkable(at.x, at.y) && !exploration.unitAt(at.x, at.y)) { n.tx = at.x; n.ty = at.y; n.fromX = at.x; n.fromY = at.y; n.setDir?.(at.dx ?? 0, at.dy ?? 1); exploration.refresh?.(); }
    scheduleSave(save);
  }

  function openBaseDebug() {
    openBaseOverlay('debug', (done) => {
      const editor = openTitleDebugPanel({ save, B, resistOffset: (a) => combat.eco.resistOffset(a), resistClamp: (v) => combat.eco.clampResistShown(v), onClose: (ch) => { editor.remove(); done(); if (ch?.companions) rebuildBaseKeepHero(); else refreshBaseHero(); scheduleSave(save); } });
      Object.assign(editor.style, { position: 'fixed', zIndex: '960' });
      document.body.append(editor);
    });
  }

  /** 拠点の魔法陣（2026-12-06。浮島 ↔ 面影の間）。光に包まれて、もう一方の部屋の魔法陣のとなりへ */
  function warpRoom({ to }) {
    if (!exploration.base) return;
    audio.playSE('heroWarp', { gain: 0.8 });
    if (to === 'gallery') preloadGallery?.();   // 立ち姿の絵を、暗転のあいだに読む（2026-12-31。足もとの輪だけが先に出ていた）
    const hb0 = combat.body(exploration.hero);
    combat.fx({ type: 'ring', x: hb0.x, y: hb0.y - 10, r: 90, color: '#ff9fd0', width: 6, alpha: 0.9, life: 0.5 });
    later(0.3, () => {
      if (!exploration.base) return;
      exploration.startBase(to, { arrive: true });
      const hb = combat.body(exploration.hero);
      combat.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'dot'], colors: ['#ff9fd0', '#ffffff', '#ffd0e6'], count: 22, speed: [60, 180], size: [4, 8], life: 0.9, gravity: -40, glow: true });
      floatLog.push({ text: to === 'gallery' ? '面影の間：面影の前に立って調べると、その子の設定を変えられる' : '星空の浮島に戻った', color: 'gold', mark: '✦' });
    });
  }

  /** 調べた相手（面影・仲間・家具・置き物）の用事 */
  function interact(u) {
    if (!exploration.base || clock.paused) return;
    if (u.kind === 'statue') {
      audio.playSE('heartPop');
      // チャームポイントを設定した子は、図鑑ページ（そこから設定し直せる）。まだの子は、キャラ設定
      //   エロ味方（2026-12-11）は図鑑が無いので、いつもキャラ設定
      if (!LEWD_ALLIES[u.speciesId] && hasCharmSetup(save.persistent, u.speciesId)) openBaseOverlay('codex', (done) => openStatueCodex(u.speciesId, done));
      else openBaseOverlay('charm', (done) => openCharmEditor(u.speciesId, done));
      return;
    }
    if (u.kind === 'buddy') { openCompanionTalkAt(u.speciesId); return; }   // 僧侶ちゃん・魔法使いちゃん（2026-12-03）
    if (u.prop?.kind === 'allyNook') { openLewdAllyTalkAt(u.prop.id); return; }   // エロ味方の家具（2026-12-11）：その子と話す
    if (u.prop?.kind === 'memento') { openBaseOverlay('memento', (done) => openMementoView({ B, save, id: u.prop.id, playSE: (x) => audio.playSE(x), onClose: done })); return; }   // 空いた場所（2026-12-04）
    runBaseProp(u.prop);
  }

  /** 置き物の用事（歩いて調べたとき・拠点の用事の帯から。2026-12-15：帯からも同じ処理を呼べるように、取り出した） */
  function runBaseProp(p) {
    switch (p?.kind) {
      case 'door': {
        const s = STAGES_BY_ID[p.stageId];
        if (!s || s.planned) {
          audio.playSE('uiDeny');
          floatLog.push({ text: 'この扉の先は、まだ準備中', color: 'white', mark: '◇' });
        } else if (!stageUnlocked(save.persistent, s.id)) {
          audio.playSE('uiDeny');
          floatLog.push({ text: `${s.name}の門は閉ざされている（${finalGate(save.persistent).why}）`, color: 'white', mark: '🔒' });
        } else {
          audio.playSE('holyChime');
          startStageWithConfirm(s);   // 仲間を連れていくか、確かめてから（2026-12-03）
        }
        break;
      }
      case 'weaponRack': openWeaponRack(); break;
      case 'trainPillar': audio.playSE('heartPop'); openBaseOverlay('train', (done) => openHeroTrainView({ B, save, onChange: () => { refreshBaseHero(); scheduleSave(save); }, onClose: done, playSE: (id) => audio.playSE(id) })); break;
      case 'upgradeAltar': audio.playSE('heartPop'); openBaseOverlay('heroWeb', (done) => openHeroWeb({ save, B, onClose: done, onChange: () => scheduleSave(save), playSE: (id) => audio.playSE(id), onExchange: () => { done(); openMenu('exchange'); } })); break;
      case 'webAltar': audio.playSE('heartPop'); openBaseOverlay('webAltar', (done) => openWebAltar({ save, B, onClose: done, onChange: () => scheduleSave(save), playSE: (id) => audio.playSE(id) })); break;
      case 'levelPotion': drinkLevelPotion(); break;
      case 'supplyBox': {
        const got = refillItems(save.persistent, B);
        if (got.length) {
          audio.playSE('learn');
          floatLog.push({ text: `補充の箱：${got.map((x) => `${x.name} ${x.before} → ${x.after}`).join('・')}`, color: 'gold', mark: '▲', importance: 'major' });
          scheduleSave(save);
        } else {
          audio.playSE('tick');
          const tg = refillTargets(save.persistent, B);
          floatLog.push({ text: `補充の箱：もう足りている（${Object.entries(tg).map(([id, n]) => `${ITEMS[id]?.name ?? id} ${n}`).join('・')} まで。勇者のウェブ「補充の心得」で増える）`, color: 'white', mark: '◇' });
        }
        break;
      }
      case 'mirror': openStatus(); break;
      case 'board': openBaseOverlay('board', (done) => openCampBoard({ B, save, playSE: (x) => audio.playSE(x), onClose: done })); break;   // 旅の掲示板（2026-12-11）
      case 'guide': openGuide(); break;
      case 'debugArmory': openDebugArmory(); break;
      case 'bookshelf': openMenu('codex'); break;
      case 'memoryCrystal': openMenu('recollection'); break;
      case 'techBasin': startFxLab(); break;   // 技の水盤（2026-12-18）：技の回想
      case 'musicBox': openMenu('settings'); break;
      case 'debugSign': openBaseDebug(); break;
      case 'debuffWipe': wipeDebuffsAtBase(); break;
      case 'exitPath': audio.playSE('uiClose'); showTitleScreen(); break;
      default: break;
    }
  }

  /**
   * 拠点の用事の帯（2026-12-15。ui/baseDock.js）：押した用事を、歩かずにすぐ開く
   *   kind：置き物の種類（runBaseProp と同じ）・'door'（arg：ステージ）・'train'・'buddy'（arg：仲間の ID）・'memento'・'warp'
   */
  function baseDockAction(kind, arg) {
    if (!exploration.base || clock.paused) return;
    if (kind === 'door') { runBaseProp({ kind: 'door', stageId: arg }); return; }
    if (kind === 'train') {
      if (!save.persistent.companions?.monk?.lost && exploration.units.some((u) => u.kind === 'buddy' && u.speciesId === 'monk')) openCompanionTalkAt('monk');   // 武闘家ちゃんがいれば、稽古
      else runBaseProp({ kind: 'trainPillar' });
      return;
    }
    if (kind === 'buddy') { openCompanionTalkAt(arg); return; }
    if (kind === 'memento') { openBaseOverlay('memento', (done) => openMementoView({ B, save, id: arg, playSE: (x) => audio.playSE(x), onClose: done })); return; }
    if (kind === 'dockAll') { save.settings.dockAll = true; audio.playSE('uiTab'); scheduleSave(save); dock()?.dirty(); return; }
    if (kind === 'warp') { exploration.emit('baseWarp', { to: exploration.baseRoom === 'gallery' ? 'camp' : 'gallery' }); return; }
    if (kind === 'supplyBox' || kind === 'levelPotion') { runBaseProp({ kind }); dock()?.dirty(); return; }
    runBaseProp({ kind });
  }

  /** 帯に出す、いまの拠点の様子 */
  function baseDockState() {
    const todo = baseTodo(save.persistent, B);
    const room = exploration.baseRoom ?? 'camp';
    const buddies = [];
    const extras = [];
    const p = save.persistent;
    if (room === 'camp') {
      for (const u of exploration.units) {
        if (u.kind === 'buddy') buddies.push({ id: u.speciesId, name: u.name, notice: baseNoticeOf(todo, u), color: LEWD_ALLIES[u.speciesId]?.color ?? null });
        else if (u.prop?.kind === 'memento') extras.push({ kind: 'memento', id: u.prop.id, name: u.name });
      }
    } else {
      for (const id of COMPANION_IDS) if (p.companions?.[id] && !p.companions[id].lost) buddies.push({ id, name: COMPANIONS[id].name, notice: null, color: null });
    }
    const stages = dockStages((id) => stageUnlocked(p, id), (id) => (p.stageClears?.[id] ?? 0) > 0, finalGate(p));
    const retry = stages.find((s) => s.id === p.lastStageId && s.open) ?? null;   // 2026-12-19：さっきのステージへ、もう一度
    const lv = heroLevelInfo();
    const first = !TIPS_OFF && p.runCount === 0 && !save.settings.dockAll;   // はじめての冒険の前：要る用事だけ（2026-12-28）
    return { room, todo, buddies, extras, stages, retry, first, level: lv.can ? { before: lv.before, after: lv.after } : null };
  }

  return { openStatueCodex, openBaseOverlay, refreshBaseNotices, openWeaponRack, warpRoom, interact, baseDockAction, baseDockState, rebuildBaseKeepHero };
}
