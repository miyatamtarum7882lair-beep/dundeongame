// File: src/ui/baseTools.js
import { heroOwnedIds, restoreHeroWeb } from '../battle/heroWeb.js';
import { HERO_IDS } from '../data/heroNodes.js';
// 拠点の小さな用事（2026-12-23 main.js から切り出し。動きは変えていない）：
//   wipeDebuffsAtBase：浄化の泉（デバッグ）／heroLevelInfo・drinkLevelPotion：ちからもどし薬
//   テスト：tools/test-base-tools.mjs
import { heroStartLevel } from '../battle/heroBonus.js';
import { heroCarryLevel, scheduleSave } from '../core/storage.js';
import { wipePermanentDebuffs } from '../data/saveSchema.js';

/**
 * @param {object} o src/app の部品。refreshBaseHero()：拠点の主人公の強さを作り直す
 */
export function createBaseTools({ B, save, clock, audio, floatLog, exploration, combat, refreshBaseHero }) {
  /** 浄化の泉（デバッグ）：永続デバフをすべて消す。2 回調べると確定 */
  let wipeArmedAt = -Infinity;
  function wipeDebuffsAtBase() {
    const n = Object.keys(save.persistent.weak ?? {}).length;
    if (clock.time - wipeArmedAt > 3) {
      wipeArmedAt = clock.time;
      audio.playSE('tick');
      floatLog.push({ text: `浄化の泉（デバッグ）：永続デバフ ${n} 個をすべて消す？ もう一度調べると消える`, color: 'cyan', mark: '◇', importance: 'major' });
      return;
    }
    wipeArmedAt = -Infinity;
    wipePermanentDebuffs(save.persistent);
    combat.debuffEpoch = (combat.debuffEpoch ?? 0) + 1;   // 重なる堕落を数え直す
    const hero = exploration.hero;
    const hb = combat.body(hero);
    combat.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 130, color: '#9fe3ff', width: 8, alpha: 0.95, life: 0.9 });
    audio.playSE('holyChime');
    floatLog.push({ text: `浄化の泉で、永続デバフ ${n} 個がすべて消えた（デバッグ）`, color: 'cyan', mark: '✧', importance: 'major' });
    scheduleSave(save);
  }

  /** 持ち帰ったレベルを、僧侶ちゃんかちからもどし薬で無料で戻す。 */
  function heroLevelInfo() {
    const before = heroCarryLevel(save.persistent, B);
    const after = heroStartLevel(save.persistent, B);
    const owned = new Set(heroOwnedIds(save.persistent));
    const missing = HERO_IDS.filter((id) => !owned.has(id));
    const summary = [before !== after && `Lv${before} → Lv${after}`, missing.length && `ウェブ ${owned.size} 個 → ${HERO_IDS.length} 個`].filter(Boolean).join('　');
    return { carry: after - before, before, after, missing, summary, can: after > before || missing.length > 0 };
  }
  function drinkLevelPotion() {
    const p = save.persistent;
    const info = heroLevelInfo();
    const { before } = info;
    const hero = exploration.hero;
    const hb = combat.body(hero);
    if (!info.can) {
      audio.playSE('tick');
      floatLog.push({ text: `ちからもどし薬：吸われた力は無い（Lv${before} のまま）`, color: 'white', mark: '◇' });
      return;
    }
    delete p.heroReturnLevel;
    restoreHeroWeb(p);
    refreshBaseHero();
    if (info.missing.length) combat.emit('heroWebRegain', { ids: info.missing, base: true });
    const { summary } = info;
    combat.fx({ type: 'burst', x: hb.x, y: combat.head(hero).y, shapes: ['star', 'dot'], colors: ['#ffd36b', '#ffffff', '#fff0b2'], count: 28, speed: [80, 220], size: [4, 8], life: 1.0, gravity: -60, glow: true });
    combat.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 110, color: '#ffd36b', width: 7, alpha: 0.95, life: 0.9 });
    combat.fx({ type: 'callout', x: hb.x, y: combat.head(hero).y - 80, text: summary, color: '#ffe066', size: 25, life: 1.8 });
    audio.playSE('learn');
    floatLog.push({ text: summary, color: 'gold', mark: '▲', importance: 'major' });
    scheduleSave(save);
  }

  return { wipeDebuffsAtBase, heroLevelInfo, drinkLevelPotion };
}
