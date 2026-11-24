// File: src/battle/relicSystem.js
// レリック（data/relics.js）の計算（画面に依存しない）。2026-11-24
//   ・種類：trinket（data/relics.js の RELICS。効き目は eff）／skill（data/runSkills.js の、押して使わない技能。効き目は runSkills の回数）
//   ・持っている物：currentRun.relics = [{ id }]（重なる。skill のものは、runSkills[id] も同じ数だけ）
//   ・宝箱を開けると、候補（balance.relics.offer 個）から 1 つ選ぶ（選ばなくてもよい）
//   ・拠点に戻るとき：持っていたレリックを雪辱ポイントに換える（relicCashOut。rpEach・呪いは rpCursed）
import { RELICS } from '../data/relics.js';
import { RUN_SKILLS, RUN_SKILLS_BY_ID, runSkillDesc } from '../data/runSkills.js';

/** skill のレリック（押して使わない技能。「取り戻す」は外した） */
const SKILL_RELICS = RUN_SKILLS.filter((s) => !s.active && s.id !== 'levelRestore');

/** レリックの中身：{ id, kind, name, icon, desc, max, cursed, cost, weapon } */
export function relicDef(id, B) {
  const t = RELICS[id];
  if (t) return { id, kind: 'trinket', name: t.name, icon: t.icon ?? '◇', desc: t.desc, cost: t.cost ?? null, cursed: Boolean(t.cursed), max: t.cursed ? (B?.relics?.cursedMax ?? 1) : (B?.relics?.trinketMax ?? 2), weapon: null };
  const s = RUN_SKILLS_BY_ID[id];
  if (s && !s.active && s.id !== 'levelRestore') return { id, kind: 'skill', name: s.name, icon: s.icon, desc: B ? runSkillDesc(s, B) : s.name, cost: null, cursed: false, max: s.max ?? 1, weapon: s.weapon ?? null };
  return null;
}

/** すべてのレリックの ID */
export function allRelicIds() {
  return [...Object.keys(RELICS), ...SKILL_RELICS.map((s) => s.id)];
}

/** いくつ持っているか */
export function relicCount(run, id) {
  return (run?.relics ?? []).filter((r) => r.id === id).length;
}

/** 持っているレリックを、種類ごとにまとめて：[{ id, n, def }]（拾った順） */
export function heldRelics(run, B) {
  const out = [];
  for (const r of run?.relics ?? []) {
    const cur = out.find((x) => x.id === r.id);
    if (cur) cur.n += 1;
    else {
      const def = relicDef(r.id, B);
      if (def) out.push({ id: r.id, n: 1, def });
    }
  }
  return out;
}

/**
 * 宝箱の候補：max まで持っていないもの。武器の能力は、いまの武器のものだけ。
 *   呪いは、候補のうち多くても 1 つ（cursedChance で混ざる）
 */
export function relicCandidates(run, B, n = B.relics.offer, rnd = Math.random) {
  const weapon = run?.hero?.weapon ?? 'sword';
  const ok = (id) => {
    const d = relicDef(id, B);
    return d && relicCount(run, id) < d.max && (!d.weapon || d.weapon === weapon);
  };
  const blessed = allRelicIds().filter((id) => ok(id) && !RELICS[id]?.cursed);
  const cursed = allRelicIds().filter((id) => ok(id) && RELICS[id]?.cursed);
  const picks = [];
  const take = (list) => list.splice(Math.floor(rnd() * list.length), 1)[0];
  if (cursed.length && rnd() < B.relics.cursedChance) picks.push(take(cursed));
  while (picks.length < n && blessed.length) picks.push(take(blessed));
  while (picks.length < n && cursed.length && !picks.some((id) => RELICS[id]?.cursed)) picks.push(take(cursed));
  return picks.sort(() => rnd() - 0.5);
}

/** レリックを 1 つ足す（skill のものは runSkills も）。max を超えるなら false */
export function addRelic(run, id, B, { force = false } = {}) {
  const d = relicDef(id, B);
  if (!d) return false;
  if (!force && relicCount(run, id) >= d.max) return false;
  run.relics ??= [];
  run.relics.push({ id });
  if (d.kind === 'skill') {
    run.runSkills ??= {};
    run.runSkills[id] = (run.runSkills[id] ?? 0) + 1;
  }
  return true;
}

/** レリックを 1 つ失う（index 番目。skill のものは runSkills も）。失った ID */
export function removeRelicAt(run, index) {
  const r = run?.relics?.[index];
  if (!r) return null;
  run.relics.splice(index, 1);
  if (RUN_SKILLS_BY_ID[r.id] && !RUN_SKILLS_BY_ID[r.id].active && (run.runSkills?.[r.id] ?? 0) > 0) {
    run.runSkills[r.id] -= 1;
    if (run.runSkills[r.id] <= 0) delete run.runSkills[r.id];
  }
  return r.id;
}

/** 拠点に戻るとき：持っていたレリックの雪辱ポイント（呪いは rpCursed） */
export function relicRpValue(run, B) {
  let rp = 0;
  for (const r of run?.relics ?? []) rp += RELICS[r.id]?.cursed ? B.relics.rpCursed : B.relics.rpEach;
  return rp;
}
