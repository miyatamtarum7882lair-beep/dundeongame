// File: src/ui/baseTools.js
// 拠点の小さな用事（2026-12-23 main.js から切り出し。動きは変えていない）：
//   campBanter：仲間とエロ味方の掛け合い／wipeDebuffsAtBase：浄化の泉（デバッグ）／heroLevelInfo・drinkLevelPotion：レベルもどし薬
//   テスト：tools/test-base-tools.mjs
import { heroStartLevel } from '../battle/heroBonus.js';
import { heroCarryLevel, scheduleSave } from '../core/storage.js';
import { BANTER_TEMPTED_AT, CAMP_BANTER } from '../data/dialogue/campBanter.js';
import { wipePermanentDebuffs } from '../data/saveSchema.js';
import { BASE_UPGRADES } from '../data/shopCatalog.js';

/**
 * @param {object} o main.js の部品。later(秒, 関数)：ゲームの時計で、あとで呼ぶ。refreshBaseHero()：拠点の主人公の強さを作り直す
 */
export function createBaseTools({ B, save, clock, later, audio, floatLog, exploration, combat, refreshBaseHero }) {
  /**
   * 拠点の掛け合い（2026-12-11。data/dialogue/campBanter.js）：残っている仲間と、代わりに来たエロ味方。拠点に戻ったとき、ときどき 1 組だけ
   *   仲間の穢れが濃いと、揺れている台詞（負けたくない／負けたい）
   */
  function campBanter(t0) {
    const here = exploration.units.filter((u) => u.kind === 'buddy');
    const pairs = [];
    for (const c of here) for (const a of here) { const set = CAMP_BANTER[c.speciesId]?.[a.speciesId]; if (set) pairs.push({ c, a, set }); }
    if (!pairs.length || Math.random() > (B.lewdAllies?.banterChance ?? 0.6)) return t0;
    const { c, a, set } = pairs[Math.floor(Math.random() * pairs.length)];
    const kg = save.persistent.companions?.[c.speciesId]?.kegare ?? 0;
    const pool = kg >= BANTER_TEMPTED_AT && set.tempted?.length ? set.tempted : set.wary;
    const [lc, la] = pool[Math.floor(Math.random() * pool.length)];
    later(t0, () => { if (exploration.base) combat.speak(c, lc); });
    later(t0 + 2.6, () => { if (exploration.base) { combat.speak(a, la); audio.playSE('heartPop'); } });
    return t0 + 5.2;
  }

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

  /**
   * 拠点で戻せるレベル（2026-12-11）：
   *   carry：冒険で吸われたまま持ち帰ったレベル（p.heroReturnLevel。storage.heroCarryLevel）
   *   drained：敵に吸われた「勇者の力の解放」の段（p.heroPowerDrained）
   *   before：いまのレベル・after：戻したあとのレベル・can：戻すものがある
   */
  function heroLevelInfo() {
    const p = save.persistent;
    const n = p.heroPowerDrained ?? 0;
    const start = heroStartLevel(p, B);
    const before = heroCarryLevel(p, B);
    const after = n > 0 ? heroStartLevel({ ...p, baseUpgrades: { ...p.baseUpgrades, heroPower: Math.min(BASE_UPGRADES.heroPower.max, (p.baseUpgrades.heroPower ?? 0) + n) } }, B) : start;
    return { drained: n, carry: before < start ? start - before : 0, before, after, can: after > before };
  }

  /** レベルもどし薬：吸われたまま持ち帰ったレベルと、敵に吸われた「勇者の力の解放」の段（開始レベル）を、吸われる前に戻す（無料・何度でも） */
  function drinkLevelPotion() {
    const p = save.persistent;
    const info = heroLevelInfo();
    const { drained: n, before } = info;
    const hero = exploration.hero;
    const hb = combat.body(hero);
    if (!info.can) {
      audio.playSE('tick');
      floatLog.push({ text: `レベルもどし薬：吸われた力は無い（Lv${before} のまま）`, color: 'white', mark: '◇' });
      return;
    }
    if (n > 0) p.baseUpgrades.heroPower = Math.min(BASE_UPGRADES.heroPower.max, (p.baseUpgrades.heroPower ?? 0) + n);
    p.heroPowerDrained = 0;
    delete p.heroReturnLevel;
    refreshBaseHero();
    const after = heroStartLevel(p, B);
    combat.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 110, color: '#ffd36b', width: 7, alpha: 0.95, life: 0.9 });
    combat.fx({ type: 'burst', x: hb.x, y: combat.head(hero).y, shapes: ['star', 'dot'], colors: ['#ffd36b', '#ffffff', '#fff0b2'], count: 28, speed: [80, 220], size: [4, 8], life: 1.0, gravity: -60, glow: true });
    combat.fx({ type: 'callout', x: hb.x, y: combat.head(hero).y - 80, text: `Lv${before} → Lv${after}`, color: '#ffe066', size: 34, life: 1.8, wobble: 0.06 });
    audio.playSE('learn');
    floatLog.push({ text: `吸われていた力が戻った（Lv${before} → Lv${after}）`, color: 'gold', mark: '▲', importance: 'major' });
    scheduleSave(save);
  }

  return { campBanter, wipeDebuffsAtBase, heroLevelInfo, drinkLevelPotion };
}
