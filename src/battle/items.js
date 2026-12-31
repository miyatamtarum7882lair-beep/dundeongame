// File: src/battle/items.js
// 同じ計算を、アイテムを選ぶ前の表示と、使った直後の結果に使う。

export function honeyPlan(hero, B) {
  const before = hero.level;
  const lost = Math.max(0, B.battle.heroLevelMax - before);
  const gain = Math.min(lost, Math.ceil(lost * B.economy.levelHoney.share));
  const after = before + gain;
  return { gain, after, text: `Lv ${before.toLocaleString('ja-JP')} → ${after.toLocaleString('ja-JP')}` };
}

// 地図の効力をマップ自身に付ける。城の上下を往復しても使った階だけに残る。
export function mapReadable(exp) {
  return Boolean(exp.base || exp.map?.dreamMap || exp.save?.persistent?.baseUpgrades?.mapReading);
}

export function openDreamMap(c) {
  const exp = c.exp;
  exp.map.dreamMap = true;
  exp.map.explored.fill(1);
  // 視界・索敵は広げない。ボスを倒すまで無い階段も作らない。
  exp.stairsRevealed = !exp.bossGateShut?.();
  exp.stairsForgetUntil = 0;
  c.revealFloorTraps();
}
