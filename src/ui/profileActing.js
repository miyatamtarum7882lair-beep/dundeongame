// File: src/ui/profileActing.js
// 銀髪のメイドの仕草だけを進める。戦闘判定や移動時間は変えず、表示を中断できるようにする。
import { actDuring, stageExtra } from './profileStage.js';
import { respond } from './profileMood.js';
import { PROFILE_ACTING as A, PROFILE_MOOD as M } from '../data/balance/profile.js';

export function contactShadow(g, sheet, frame, fx, fy, scale, flip) {
  const spans = sheet.meta.profile?.ground?.[frame];
  if (!spans?.length) return;
  const unit = scale / (sheet.meta.scale ?? 1);
  g.save();
  g.globalAlpha *= A.contactAlpha;
  g.fillStyle = '#321a29';
  for (const [cx, radius] of spans) {
    g.beginPath();
    g.ellipse(fx + (flip ? -cx : cx) * unit, fy - unit, (radius + 1) * unit, A.contactDepth * scale, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function play(state, now, name) {
  state.take = name;
  state.from = now;
  state.until = now + A.duration[name];
  state.next = state.until + A.pause + A.offset * state.seed;
}

export function updateActing(s, now, { ready, facing, look, range, moving, hit, seed, stood }) {
  s.seed ??= seed;
  const before = !!s.looking;
  const changed = s.facing !== undefined && s.facing !== facing;
  s.facing = facing;
  if (s.hit && !hit) s.recover = now;
  s.hit = hit;
  if (moving && !s.moving) {
    s.leave = stood >= A.departAfter && !changed && !s.take && !ready ? now : null;
    s.travel = now;
  }
  if (changed) s.leave = null;
  s.moving = moving;
  if (!ready || changed) {
    s.take = null;
    s.returnAt = null;
    s.near = null;
    if (before) s.gone = now;
    s.looking = false;
    s.next = now + A.pause + A.offset * seed;
    s.sampleAt = null;
    return;
  }
  s.next ??= now + A.pause + A.offset * seed;
  if (s.take && now >= s.until) {
    s.returnAt = s.until;
    s.take = null;
  }
  s.looking = !!look;
  if (look && !before) {
    s.met = now;
    if (s.gone == null || now - s.gone > A.reset) s.saluted = false;
    s.gone = null;
  }
  if (!look && before) {
    s.gone = now;
    if (!s.take && now - s.met >= A.partAfter) play(s, now, 'glance');
  }
  if (!look || range == null) s.sampleAt = null;
  else {
    if (s.sampleAt == null || now - s.sampleAt > A.sample) {
      s.lastRange = range;
      s.sampleAt = now;
    }
    if (range < A.near && s.lastRange - range >= A.quick &&
        now - (s.near ?? -A.cooldown) >= A.cooldown) s.near = now;
  }
  const reply = s.line && now - s.line.at < M.line && s.line.cue !== 'return';
  if (look && reply) s.saluted = true;
  const extra = look && !s.take && stageExtra(s, now);
  if (extra) {
    play(s, now, extra);
    s.saluted = true;
  } else if (look && !s.saluted && now - s.met >= A.nodAt && !s.take) {
    s.saluted = true;
    if (!s.tier || s.tier === 1) play(s, now, 'nod');
    if (s.tier === 2) s.nodded = now;
  } else if (!s.take && !reply && now >= s.next && now - (s.recover ?? -1) > A.recovery) {
    s.alternate = s.alternate == null ? seed > 0.5 : !s.alternate;
    play(s, now, s.alternate ? 'cuff' : 'think');
  }
}

export function actingFrame(s, now, p, key) {
  if (s?.looking && !s.take && p?.gestures?.[key]?.nod) {
    const start = p.gestures[key].nod[0];
    const laugh = s.line?.cue === 'laugh' ? (now - s.line.at) / M.laugh : -1;
    const tiny = (now - s.nodded) / M.lowNod;
    // 首を振り切らず、肩と指が動く最初の数コマだけで返す。
    if (laugh >= 0 && laugh < 1) return start + Math.round(2 * Math.sin(laugh * Math.PI));
    if (tiny >= 0 && tiny < 1) return start + Math.round(3 * Math.sin(tiny * Math.PI));
    const soften = (now - s.recover - M.hitPause) / M.gentle;
    if (s.calm && soften >= 0 && soften < 1 && p.gestures[key].beckon) {
      return p.gestures[key].beckon[0] + Math.round(3 * Math.sin(soften * Math.PI));
    }
  }
  const span = p?.gestures?.[key]?.[s?.take];
  if (!span || now < s.from || now >= s.until) return null;
  const u = (now - s.from) / A.duration[s.take];
  const share = s.take === 'beckon' && s.share != null && s.from >= s.share && s.from - s.share < A.duration.beckon;
  return span[0] + Math.min(span[1] - 1, Math.floor((share ? M.wave - M.warm * u : u) * span[1]));
}

// 踏み出しの手は着地の逆順。歩行のリズムと当たり判定の時計を止めない。
export function leavingFrame(s, now, p, tag, foot) {
  if (!s?.moving || s.leave == null) return null;
  const key = tag === 'walk_down' ? 'idle' : tag === 'walk_diag_down' ? 'stand_diag_down' : null;
  const list = p?.landing?.[key]?.[foot], u = (now - s.leave) / (s.guiding ? M.short * A.release : A.release);
  return list?.length && u >= 0 && u < 1 ? list[list.length - 1 - Math.floor(u * list.length)] : null;
}

export function actingLife(s, time, life, look, action, moving) {
  if (action) return actDuring(s, action, life);
  if (moving) {
    const t = time - s.travel;
    if (s.guiding && look && t >= M.start) return { gaze: { x: Math.sign(look.x), y: 1 }, lid: 0, mood: 'praise' };
    if (look && t >= A.follow && t < A.followEnd) return { gaze: { x: Math.sign(look.x), y: 0 }, lid: 0 };
    return life;
  }
  if (!life) return life;
  const t = time - s.met;
  if (s.looking && !s.tier && !(s.line?.cue === 'ask' && time - s.line.at < M.line) && t >= A.away && t < A.return) life.gaze = { x: look?.x >= 0 ? -1 : 1, y: 0 };
  if (s.looking && t >= A.return && t < A.nodAt) life.gaze = { x: 0, y: 0 };
  if (s.near != null && time - s.near < A.surprise) {
    life.wide = true;
    life.lid = 0;
    life.gaze = { x: 0, y: 0 };
  }
  if (s.take) {
    const u = (time - s.from) / A.duration[s.take];
    life.gaze = { x: 0, y: 0 };
    life.lid = 0;
    if (s.take === 'beckon' && s.share != null && s.from - s.share < A.duration.beckon && s.from >= s.share) {
      return actDuring(s, { indirect: 'buff', elapsed: u, duration: 1 }, life);
    }
    if (s.take === 'tea' || s.take === 'beckon') return actDuring(s, { offer: s.take, elapsed: u, duration: 1 }, life);
    if (s.take === 'nod') {
      life.warm = true;
      life.lid = u < 0.23 ? 0 : u < 0.33 ? 1 : u < 0.56 ? 2 : u < 0.68 ? 3 : u < 0.8 ? 1 : 0;
    } else if (s.take === 'cuff' && u > 0.16 && u < 0.79) life.gaze.y = 1;
    else if (s.take === 'think' && u > 0.18 && u < 0.7) life.gaze = { x: -1, y: 1 };
    else if (s.take === 'glance' && u < 0.76) life.gaze.x = 1;
  } else if (s.recover != null && time - s.recover < A.recovery) {
    const u = (time - s.recover) / A.recovery;
    life.lid = u < 0.2 ? 3 : u < 0.46 ? 1 : 0;
    life.smile = u < 0.35 || !s.calm ? 0 : 1;
    life.recover = u > 0.42 && u < 0.78;
  }
  return respond(s, time, life);
}
