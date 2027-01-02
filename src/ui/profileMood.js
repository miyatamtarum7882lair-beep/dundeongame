// File: src/ui/profileMood.js
// お姉さんの芝居に必要な事実を、画面に見えている相手だけから拾う。値とターンは読むだけ。
import { B } from '../data/balance.js';
import { PROFILE, PROFILE_LINES, PROFILE_MOOD as M } from '../data/balance/profile.js';
import { treeEffects, webCfg } from '../battle/skillTree.js';

export function meetTier(defeats, tiers = B.encounterTaunt.tiers) {
  return tiers.reduce((n, limit) => n + Number(defeats >= limit), 0);
}

export function syncMood(s, now, context) {
  const { turn, run, flags, limits, lead, distance, defeats, other, learner } = context;
  const before = s.value, value = run.girlMeters?.['bustOnee.amae'] ?? 0;
  s.tier = meetTier(defeats);
  s.calm = flags.has('bo.calm');
  s.deep = flags.has('bo.deep') && value >= limits.deepAt;
  s.asleep = (run.boSleepUntil ?? -1) >= turn;
  s.drowsy = !s.asleep && (run.boDrowsyUntil ?? -1) >= turn;
  s.guiding = (s.drowsy || s.asleep) && flags.has('bo.ai');
  s.value = value;
  s.other = other;
  s.above = value >= limits.hugAt;
  if (lead && before < limits.hugAt && s.above) s.crossed = now;
  if (before > value && distance >= M.awayRange) s.fade = now;
  if (learner && learner !== s.learner && lead) {
    s.study = now;
    s.studySide = other;
  }
  s.learner = learner;
  s.lead = lead || now - (s.spokeAt ?? -Infinity) < M.speaker;
}

export function readMoods(exp, seen, hero) {
  const run = exp.save?.currentRun, p = exp.save?.persistent;
  if (!p || !run) return;
  const maids = seen.filter(q => q.v.acting && q.u.speciesId === PROFILE.id && (q.u.noticed || q.u.lured));
  if (!maids.length) return;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const recent = q => q.v.time - (q.v.acting.spokeAt ?? -Infinity) < M.speaker;
  const leader = maids.reduce((a, b) => recent(b) && !recent(a) || (recent(b) === recent(a) && dist(b, hero) < dist(a, hero)) ? b : a);
  const turn = exp.turnCount ?? 0;
  const limits = webCfg(p, PROFILE.id, B).amae;
  const flags = new Set(treeEffects(p, PROFILE.id, B).filter(q => q.kind === 'flag').map(q => q.id));
  const defeats = p.codex?.entries?.[PROFILE.id]?.defeats ?? 0;
  for (const q of maids) {
    const trainee = seen.find(a => a.u.speciesId === 'traineeSuccubus' &&
      (a.u.mimicSeen?.from === PROFILE.id && a.u.mimicSeen.turn === turn || a.u.gev?.phase === 'run'));
    let near;
    for (const a of seen) if (a !== q && (!near || dist(a, q) < dist(near, q))) near = a;
    const ally = trainee ?? near;
    const learner = trainee?.u.gev ?? trainee?.u.mimicSeen;
    syncMood(q.v.acting, q.v.time, { turn, run, flags, limits, lead: leader === q, distance: dist(q, hero), defeats,
      other: ally ? Math.sign(ally.x - q.x) : 0, learner });
  }
}

// 台詞、技が当たった結果、相手の反応を別々に記録。台詞の長さを時計には使わない。
export function hearMaid(view, { kind, line, skillId, tier }) {
  const s = view?.acting;
  if (!s || view.still) return;
  const now = view.time;
  if (kind === 'line') {
    s.spokeAt = now;
    const cue = PROFILE_LINES.find(([pattern]) => pattern.test(line))?.[1];
    if (cue) s.line = { at: now, cue };
  } else if (kind === 'return') {
    s.spokeAt = now;
    s.tier = tier + 1;
    s.lead = true;
    s.line = { at: now, cue: 'return' };
  } else if (kind === 'hit') {
    s.skill = { at: now, id: skillId };
  } else if (kind === 'cross') s.crossed = now;
  else if (kind === 'hug') s.touch = now;
  else if (kind === 'share') s.share = now;
}

export function expression(cue, t, life, s = {}) {
  const act = (mood, smile, x = 0, y = 0, lid = 0) =>
    Object.assign(life, { mood, smile, gaze: { x, y }, lid, wide: false });
  switch (cue) {
    case 'return':
      return act(s.tier >= 3 || t > M.pause ? 'knowing' : 'praise', s.tier >= 3 ? 1 : t < M.pause ? 1 : 2);
    case 'ask': return act(t < M.pause ? 'soft' : 'knowing', t < M.pause ? 0 : t < M.wait ? 1 : 2);
    case 'care': return act('soft', t < M.pause ? 0 : t < M.wait ? 3 : 1);
    case 'praise':
      return act('praise', t < M.pause ? 1 : 2, 0, 0, t < M.start ? 1 : 0);
    case 'laugh': return act('praise', t < M.wait ? 3 : 2, 0, 0, t > M.pause && t < M.warm ? 2 : 0);
    case 'cross': return act(null, 1);
    case 'hug': return act(t < M.surprise ? 'notice' : 'knowing', t < M.surprise ? 0 : t < M.wait ? 1 : 2);
    case 'calm': return act('knowing', t < M.hitPause ? 0 : 1);
    case 'ordinary': return act('soft', 0, 0, 0, t < M.pause ? 1 : 0);
    case 'drowsy': return act('soft', 1, Math.sign(life.gaze?.x ?? 0));
    case 'lull': return act(t < M.softBlink ? 'soft' : 'lull', t < M.softBlink ? 3 : 1);
    case 'asleep': return act('lull', 2, 0, 0, t < M.falling ? 2 : 0);
    case 'accept': return act('praise', t < M.pause ? 1 : 2, 0, 0, t < M.blink ? 2 : 0);
    case 'refuse': return act('soft', t < M.rest ? 0 : 1);
    case 'timeout': return act('knowing', 1, 0, 0, t < M.start ? 1 : t < M.echo ? 2 : t < M.softBlink ? 1 : 0);
    case 'guide': return act('praise', 2, t < M.glance ? s.other || 0 : 0);
    default: return life;
  }
}

const elapsed = (now, stamp) => stamp == null ? Infinity : now - stamp;
export function respond(s, now, life) {
  if (!life) return life;
  const recovery = elapsed(now, s.recover);
  if (recovery < M.warm) {
    if (recovery > M.hitPause && s.calm) return expression('calm', recovery, life);
    if (!s.calm) life.smile = 0;
    return life;
  }
  if (s.take && s.take !== 'glance') return life;
  if (s.take === 'glance') return Object.assign(life, { smile: 1, mood: 'soft' });
  if (!s.looking) return life;
  const touch = elapsed(now, s.touch), cross = elapsed(now, s.crossed), skill = elapsed(now, s.skill?.at);
  if (touch < M.touch) return expression('hug', touch, life);
  if (s.skill?.id === 'boHug' && skill < M.pull) return Object.assign(life, { mood: 'knowing', smile: 2, gaze: { x: 0, y: 1 } });
  if (cross < M.crossing) return expression('cross', cross, life);
  if (s.asleep) return expression('asleep', skill, life);
  if (elapsed(now, s.fade) < M.falling) return expression('refuse', 0, life);
  if (s.skill?.id === 'boPat' && skill < M.warm) return expression('praise', skill, life);
  if (s.drowsy) return expression('drowsy', skill, life);
  if (elapsed(now, s.study) < M.echo) return expression('guide', elapsed(now, s.study), life, { other: s.studySide });
  const line = elapsed(now, s.line?.at);
  if (line < M.line && s.line.cue !== 'return') return expression(s.line.cue, line, life, s);
  if (elapsed(now, s.near) < M.pause || life.lid) return life;
  if (s.tier && (line < M.line || life.smile != null)) {
    life.mood = s.tier >= 3 || elapsed(now, s.met) > M.pause ? 'knowing' : 'praise';
  } else if (life.smile === 1 && !life.wide) life.mood = 'knowing';
  else if (!s.above && !life.wide && life.smile == null) life.mood = 'soft';
  return life;
}
