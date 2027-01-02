// File: src/ui/profileStage.js
// 構えと決め手の途中では、戦闘の時間に合わせて専用の手と目を使う。歩きや被弾に持ち越さない。
import { PROFILE_ACTING as A, PROFILE_MOOD as M } from '../data/balance/profile.js';

export function actionTake(action) {
  if (!action || action.loop || action.tag === 'skill_tell' || action.tag === 'hit') return null;
  if (action.indirect === 'domain') return 'room';
  if (action.indirect === 'buff') return 'share';
  switch (action.skillId) {
    case 'boPat': return 'pat';
    case 'boHug': return 'beckon';
    case 'boLullaby': return 'lull';
    case 'boDeep': return 'deep';
    case 'boUltCenter': return 'guide';
    case 'boSig': return 'song';
    default: return action.offer || null;
  }
}

const fraction = a => Math.max(0, Math.min(1, a.elapsed / (a.duration || 1)));
export function actionPose(a, profile, diagonal) {
  const take = actionTake(a);
  if (!take || !profile?.gestures) return null;
  if (take === 'song') return null;
  const group = diagonal ? 'stand_diag_down' : 'idle';
  const name = take === 'tea' ? 'tea' : ['deep', 'lull', 'room'].includes(take) ? 'nod' : 'beckon';
  const span = profile.gestures[group]?.[name];
  if (!span) return null;
  const t = fraction(a);
  let u = t;
  if (take === 'pat') u = t < M.rest ? M.warm * t / M.rest : M.warm * (1 - t) / (1 - M.rest);
  if (take === 'share') u = M.wave - M.warm * t;
  if (take === 'guide') u = Math.min(M.warm, t * M.eyes);
  // 「おいで？」は曲げた指を一拍見せ、残り時間で最後の2姿勢までほどく。
  if (take === 'beckon' && !a.offer) {
    u = t <= M.wave ? Math.min(M.last, t) : M.last + (1 - M.last) * (t - M.wave) / (1 - M.wave);
  }
  if (take === 'beckon' && a.offer && a.afterCall) u = M.warm * Math.sin(Math.PI * t);
  if (take === 'lull' || take === 'room') u = M.eyes * Math.min(t, 1 - t);
  if (take === 'deep') u = Math.min(M.wave, t);
  if (a.missed && t > M.half) u = Math.max(0, 1 - t);
  return span[0] + Math.min(span[1] - 1, Math.floor(u * span[1]));
}

export function actDuring(s, a, life) {
  const u = fraction(a);
  if (a.tag === 'skill_tell') {
    const lid = !a.duration || u >= M.wait ? 1 : 0;
    return { ...life, lid, gaze: { x: 0, y: 0 }, smile: null, mood: lid ? null : 'soft' };
  }
  const take = actionTake(a);
  if (!take || take === 'song') return life;
  const result = { ...life, gaze: { x: 0, y: 0 }, lid: life?.lid || 0, mood: 'soft' };
  if (a.missed && u > M.half) return { ...result, mood: 'notice', lid: 0 };
  if (take === 'tea') {
    result.gaze.y = u > M.teaDown && u < M.teaUp ? 1 : 0;
    if (u > M.teaUp) { result.mood = 'knowing'; result.smile = 1; }
  } else if (take === 'lull' || take === 'deep' || take === 'room') {
    result.mood = take === 'deep' || (take === 'lull' && s.deep) ? 'lull' : 'soft';
    result.lid = u > M.eyes && u < M.finish ? 2 : u > M.half ? 1 : 0;
    result.warm = true;
    result.smile = take === 'lull' && u < M.eyes ? 3 : 1;
  } else if (take === 'guide') {
    result.gaze.x = u < M.glance ? s.other || 0 : 0;
    result.mood = u < M.glance ? 'soft' : 'praise';
  } else if (take === 'pat' || take === 'share') {
    result.mood = 'praise';
    if (take === 'share') result.gaze.x = u < M.eyes ? s.other || 0 : 0;
    result.gaze.y = u > M.half && take === 'pat' ? 1 : 0;
  } else if (u >= M.warm) {
    result.mood = 'knowing';
    result.smile = u < M.last ? 1 : 2;
  }
  return result;
}

export function stageExtra(s, now) {
  if (s.share != null && now - s.share < A.duration.beckon) return 'beckon';
  if (s.study != null && now - s.study > M.glance && now - s.study < A.duration.nod) return 'nod';
  if (s.skill && s.skill.id === 'boDeep' && s.asleep && now - s.skill.at < A.duration.nod) return 'nod';
  return null;
}
