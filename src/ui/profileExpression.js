// File: src/ui/profileExpression.js
// M38。見つめ合った最初の一度だけ、目と口元を順に動かす。短い視線の途切れでは繰り返さない。
import { PROFILE_REACTION as T, PROFILE_ACTING, PROFILE_MOOD as M } from '../data/balance/profile.js';

export function stepGreeting(state, now, looking, ready, seed = 0, acting = null) {
  if (!looking) {
    state.lost ??= now;
    if (now - state.lost >= (acting ? M.reset : T.reset)) state.at = null;
    return null;
  }
  state.lost = null;
  if (!ready) {
    if (state.at != null) state.at = now - T.end;
    return null;
  }
  const tier = acting?.tier ?? 0;
  state.at ??= now + seed * PROFILE_ACTING.stagger + (acting?.lead === false ? M.stagger : 0);
  const t = now - state.at;
  if (t < 0 || t >= T.end) return null;
  if (tier >= 3) return { smile: t < T.full ? 1 : t < T.calm ? 2 : 1, wide: false, mood: 'knowing' };
  if (tier === 2) return { smile: t < T.corner ? 1 : 2, wide: false, mood: 'praise' };
  if (tier === 1) return { smile: t < T.look ? 0 : t < T.both ? 1 : 2, wide: false, mood: t < T.corner ? 'notice' : 'praise' };
  const smile = t < T.corner ? 0 : t < T.both ? 1 : t < T.full ? 2 : t < T.ease ? 3 : t < T.calm ? 2 : 1;
  return { smile, wide: t >= T.look && t < T.corner };
}

// 足が止まった直後は、その側に布が流れている待機コマから続ける。まばたき用の時計はそのまま。
export function idleClock(now, stop, profile) {
  if (!stop || !profile.greeting) return now;
  const phase = T.hemPhase + (stop.leg ? 0 : 0.5);
  return Math.max(0, now - stop.at) + phase * profile.idleSec;
}

// 正面・斜め前の着地後だけ。横に向き直った時や別の行動に入った時は打ち切る。
export function liftingHand(now, stop) {
  return !!stop && !stop.cancelled && now >= stop.at && now - stop.at < T.arrivalSec - 1e-8;
}

export function landingFrame(now, stop, profile, key) {
  if (!liftingHand(now, stop)) return null;
  const frames = profile.landing?.[key]?.[stop.leg];
  if (!frames?.length) return null;
  return frames[Math.floor((now - stop.at) * frames.length / T.arrivalSec)];
}

// 一つの枠に4段階を横並びで保持。指や髪の画素は透過。姿勢と色が同じならサイズをまたいで再使用。
const cache = new WeakMap();
const W = 7, H = 5;
export function profileLip(profile, frame, step) {
  const entry = profile?.greeting?.[frame] ?? profile?.talk?.[frame];
  if (!entry || !Number.isInteger(step) || step < 0 || step > 3) return null;
  if (!cache.has(profile)) cache.set(profile, new Map());
  const frames = cache.get(profile);
  if (!frames.has(frame)) {
    const c = document.createElement('canvas');
    c.width = W * 4;
    c.height = H;
    const g = c.getContext('2d');
    const pixels = g.createImageData(c.width, H);
    for (let k = 0; k < 4; k++) {
      const indices = atob(entry[k + 2]);
      for (let j = 0; j < W * H; j++) {
        const n = indices.charCodeAt(j);
        if (!n) continue;
        const p = (Math.floor(j / W) * c.width + k * W + j % W) * 4;
        pixels.data.set(profile.greetingColors[n], p);
        pixels.data[p + 3] = 255;
      }
    }
    g.putImageData(pixels, 0, 0);
    frames.set(frame, c);
  }
  return { image: frames.get(frame), sx: W * step, sy: 0, x: entry[0], y: entry[1], w: W, h: H };
}
