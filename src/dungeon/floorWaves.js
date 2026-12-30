// File: src/dungeon/floorWaves.js
// 敵を段階的に出す（2026-12-04。balance.floorWaves、ステージごとに balance.stages[id].floorWaves で上書き）
//   階の始めに全員を置かず、ふつうの子の一部（holdRate。主人公から遠い子から）と強敵を、待たせておく。
//   強敵＝enemies.js の strong と、階の始めにエリートになった子（rollFloorElites のあとで待たせる）。
//   every ターンごとに perWave 人ずつ、主人公から見えない所（もとの場所が見えていなければ、そこ）から入ってくる。
//   強敵は strongAfter ターンを過ぎてから、1 回に 1 人まで。
//   拘束・その子のシーン・絶頂・余韻のあいだは来ない（ハメが重ならないように）。
//   待っている子がいるあいだは、ふつうの援軍（tickReinforce）は来ない
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { stageCfg } from '../data/stages.js';

/** その階の、段階的に出す設定（無効なら null） */
export function floorWaveCfg(exp) {
  const W = { ...(exp.B.floorWaves ?? {}), ...(stageCfg(exp.B, exp.save.currentRun.stageId)?.floorWaves ?? {}) };
  return W.enabled ? W : null;
}

/**
 * 階の始め：待たせる子を、マップから下げて列に入れる（protectRooms：大娼館の扉のある部屋。そこの子は下げない）。
 *   下げない：特別な階の二人組・道場・双子・一緒に来た相方・その相方を連れてきた子
 */
export function holdFloorWaves(exp, protectRooms = null) {
  exp.waveQueue = [];
  exp.waveNext = null;
  const W = floorWaveCfg(exp);
  if (!W) return 0;
  const inProtected = (u) => protectRooms && exp.map.rooms.some((r, i) => protectRooms.has(i) && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h);
  const enemies = exp.units.filter((u) => u.kind === 'enemy');
  const brought = new Set(enemies.map((u) => u.companionOf).filter((x) => x != null));
  const free = enemies.filter((u) => u.twinId == null && u.companionOf == null && !brought.has(u.id) && !u.comboId && !u.dojoRole && !u.npcOnly && !u.keyHolder && u.decoyOf == null && !u.shore && !inProtected(u));
  const far = (u) => -Math.max(Math.abs(u.tx - exp.hero.tx), Math.abs(u.ty - exp.hero.ty));
  const isStrong = (u) => Boolean(ENEMIES_BY_ID[u.speciesId]?.strong || u.elite);   // 強敵（enemies.js の strong）とエリート
  const strong = free.filter(isStrong);
  const normal = free.filter((u) => !isStrong(u)).sort((a, b) => far(a) - far(b));
  const keepAtLeast = Math.max(0, W.minStart ?? 0);
  let canHold = Math.max(0, enemies.length - strong.length - keepAtLeast);
  const nHold = Math.min(canHold, Math.round(enemies.length * (W.holdRate ?? 0)));
  const held = [...(W.holdStrong === false ? [] : strong), ...normal.slice(0, nHold)];
  while (held.length && enemies.length - held.length < keepAtLeast) held.pop();   // 2026-12-10：強い子ばかりの階でも、最初から minStart 人はいる（ふつうの子から戻す）
  for (const u of held) {
    exp.waveQueue.push({ species: u.speciesId, level: u.level, x: u.tx, y: u.ty, strong: isStrong(u), elite: u.elite ? [...(u.elite.traits ?? [u.elite.trait])].filter(Boolean) : null });
    exp.removeUnit(u);
  }
  exp.waveNext = W.every ?? 15;
  return held.length;
}

/** 毎ターン（finishHeroTurn）：時が来たら、待っていた子が入ってくる */
export function tickFloorWaves(exp) {
  const q = exp.waveQueue;
  if (!q?.length || exp.arena) return 0;
  const W = floorWaveCfg(exp);
  if (!W) return 0;
  const c = exp.combat;
  if (c.bound || c.solo || c.defeated || c.climax?.isClimax?.() || c.climax?.isAfterglow?.()) return 0;   // ハメが重ならないように
  const t = exp.floorTurns();
  if (t < (exp.waveNext ?? 0)) return 0;
  exp.waveNext = t + (W.every ?? 15);
  const came = [];
  let strongCame = 0;
  for (const s of [...q]) {
    if (came.length >= (W.perWave ?? 2)) break;
    if (s.strong && (t < (W.strongAfter ?? 0) || strongCame >= 1)) continue;
    const cell = waveCell(exp, s, W);
    if (!cell) continue;
    const e = exp.spawnEnemy(s.species, cell.x, cell.y, s.level);
    q.splice(q.indexOf(s), 1);
    if (!e) continue;
    exp.countSpawnSeen?.(s.species);
    if (s.elite) c.makeElite?.(e, s.elite.length ? s.elite : null);   // エリートは、そのまま
    else c.rollReinforceElite?.(e);   // まれに、エリート個体
    if (s.strong) { strongCame += 1; e.waveStrong = true; }
    came.push(e);
  }
  if (came.length) {
    exp.emit('reinforce', { crowd: came });
    const big = came.find((e) => e.waveStrong);
    if (big) c.emit('log', 'waveStrong', { name: big.name });
    else c.emit('log', 'waveArrive', { count: came.length, left: q.length });
  }
  return came.length;
}

/** 入ってくる場所：もとの場所が見えていない・空いている・主人公から離れていれば、そこ。でなければ、見えない所 */
function waveCell(exp, s, W) {
  const m = exp.map;
  const min = W.minPathDist ?? 9;
  const d = exp.heroDist?.[s.y * m.w + s.x];
  if (m.isWalkable(s.x, s.y) && !m.isVisible(s.x, s.y) && !exp.unitAt(s.x, s.y) && d != null && d >= min && d < Infinity) return { x: s.x, y: s.y };
  return exp.hiddenSpawnCell(min);
}
