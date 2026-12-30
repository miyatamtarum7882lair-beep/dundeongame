// File: src/dungeon/floor/spawns.js
// 階を作る：だれを、どこに置くか
// 敵の種族を、設定の出現率だけで選ぶ（階・格・前に出た種族などは見ない）。rnd は 0〜1 を返す関数
import { shuffle } from '../../core/util.js';
import { relatedSpecies } from '../../data/enemyGroups.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { MANSION_ROOMS, MANSION_GUESTS, MANSION_COMBOS } from '../../data/mansionRooms.js';
import { COMBO_BY_ID2 } from '../../data/girlCombos.js';

export function speciesPicker(floor, B, enemySpawnWeights = {}) {
  const D = B.dungeon;
  // 出現率は、設定（デバッグの「敵ごとの出現頻度」）だけで決める。設定していない子は、みな同じ（defaultSpawnWeight）
  const weighted = D.enemySpecies.map((species) => ({
    species,
    weight: Math.max(0, Number(enemySpawnWeights[species] ?? D.defaultSpawnWeight ?? 1) || 0)
  })).filter((entry) => entry.weight > 0);
  const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  return {
    total,
    pick(rnd) {
      let roll = rnd() * total;
      for (const entry of weighted) {
        roll -= entry.weight;
        if (roll < 0) return entry.species;
      }
      return weighted.at(-1)?.species;
    },
    // 同じ階でもう出た種族は出にくくする（used: 種族 → 回数）
    pickVaried(rnd, used = {}) {
      const pen = D.repeatPenalty ?? 1;
      const ws = weighted.map((e) => ({ species: e.species, weight: e.weight * Math.pow(pen, used[e.species] ?? 0) }));
      const t = ws.reduce((sum, e) => sum + e.weight, 0);
      let roll = rnd() * t;
      for (const e of ws) {
        roll -= e.weight;
        if (roll < 0) return e.species;
      }
      return ws.at(-1)?.species;
    },
    // 群れの仲間を選ぶ：B.dungeon.relatedPackChance の確率で、群れの頭と関連のある種族（同じまとまり）から
    pickRelated(leaderSpecies, rnd, chance) {
      const allowed = new Set(weighted.map((e) => e.species));
      const related = relatedSpecies(leaderSpecies).filter((s) => allowed.has(s));
      if (related.length && rnd() < chance) return related[Math.floor(rnd() * related.length)];
      return this.pick(rnd);
    }
  };
}

const mixOk = (sp) => Boolean(ENEMIES_BY_ID[sp] && !ENEMIES_BY_ID[sp].boss && !ENEMIES_BY_ID[sp].npcOnly && !ENEMIES_BY_ID[sp].cloneSpawn);
export function mansionMix({ enemySpawns, kindMap, w, rnd, ri, MX }) {
  const roomOf = (s) => { const k = kindMap[s.y * w + s.x]; return k ? MANSION_ROOMS[k - 1]?.id ?? null : null; };
  const free = (s) => !s.comboId && !s.role;
  for (const s of enemySpawns) {
    const list = (MANSION_GUESTS[roomOf(s)] ?? []).filter(mixOk);
    if (free(s) && list.length && rnd() < (MX.guestChance ?? 0)) { s.species = list[ri(0, list.length - 1)]; s.guest = true; }
  }
  let made = 0;
  const order = shuffle(enemySpawns.filter(free), rnd);
  for (const s of order) {
    if (made >= (MX.comboMax ?? 0)) break;
    if (!free(s)) continue;
    const combos = (MANSION_COMBOS[roomOf(s)] ?? []).map((id) => COMBO_BY_ID2[id]).filter((c) => c && c.members.every(mixOk));
    if (!combos.length || rnd() >= (MX.comboChance ?? 0)) continue;
    const c = combos[ri(0, combos.length - 1)];
    const pack = 900 + made;
    const mates = enemySpawns.filter((o) => o !== s && o.pk != null && o.pk === s.pk && free(o));
    c.members.forEach((sp, i) => {
      const t = i === 0 ? s : mates[i - 1] ?? null;
      if (t) Object.assign(t, { species: sp, comboId: c.id, pack });
      else enemySpawns.push({ x: s.x, y: s.y, species: sp, extra: true, comboId: c.id, pack });
    });
    made += 1;
  }
}
