// File: src/ui/bindVoiceMix.js
// 拘束中のボイスの向き（2026-12-11）。録音（assets/stream/voice/bind_*.mp3）は「左の耳元の子」が左チャンネル、
//   「右の耳元の子」が右チャンネル。左右を混ぜずに（モノラルにしない）、チャンネルごとの大きさとこもりで、声の来る所を作る：
//     ・左右：拘束している子が、主人公の向きから見てどれだけ右／左にいるか（斜めも、なめらかに）。真正面・真後ろは、両方を centerMul
//     ・前後：後ろにいる子ほど、その側の声がこもる（背中越しの声）。前の子は、こもらない
//     ・拘束している箇所（部位）：口は耳元で近く・はっきり。胸・手は少し下から。お尻・足は低く遠く（小さく、こもる）
//   何人かいるときは、チャンネルごとに、いちばん大きく聞こえる子の大きさ・こもりを使う
import { snapDir } from '../dungeon/gridMath.js';

export const OPEN_HZ = 20000;
// 部位ごと：mul 大きさ・hz こもり（その周波数より上を落とす）
const PART = {
  mouth: { mul: 1.1, hz: OPEN_HZ },
  bust: { mul: 1.0, hz: 9000 },
  hand: { mul: 0.95, hz: 9000 },
  hip: { mul: 0.82, hz: 4800 },
  foot: { mul: 0.7, hz: 3200 },
  all: { mul: 1.0, hz: 12000 }
};

/**
 * @param {Array<{ unit: { tx: number, ty: number }, attr?: string }>} binders
 * @param {{ tx: number, ty: number, dir: { dx: number, dy: number } }} hero
 * @param {{ centerMul?: number, behindHz?: number }} V balance.audio.bindVoice
 * @returns {{ left: number, right: number, lowL: number, lowR: number }}
 */
export function bindVoiceMix(binders, hero, V = {}) {
  const center = V.centerMul ?? 0.6;
  const behindHz = V.behindHz ?? 2400;
  const d = snapDir(hero.dir ?? { dx: 0, dy: 1 });
  const ch = { L: { g: 0, hz: OPEN_HZ }, R: { g: 0, hz: OPEN_HZ } };
  for (const b of binders) {
    const dx = b.unit.tx - hero.tx;
    const dy = b.unit.ty - hero.ty;
    const len = Math.hypot(dx, dy) || 1;
    const fwd = (dx * d.dx + dy * d.dy) / len;     // 1：真正面・-1：真後ろ
    const rt = (dx * -d.dy + dy * d.dx) / len;     // 1：真右・-1：真左
    const part = PART[b.attr] ?? PART.all;
    const side = Math.abs(rt);
    const own = (center + (1 - center) * side) * part.mul;   // その子のいる側
    const opp = center * (1 - side) * part.mul;              // 反対の側（真横なら 0）
    const back = Math.max(0, -fwd);
    const hz = Math.min(part.hz, OPEN_HZ * Math.pow(behindHz / OPEN_HZ, Math.pow(back, 1.2)));   // 後ろほど、こもる
    const [a, o] = rt >= 0 ? ['R', 'L'] : ['L', 'R'];
    if (own > ch[a].g) ch[a] = { g: own, hz };
    if (opp > ch[o].g) ch[o] = { g: opp, hz };
  }
  return { left: Math.min(1.2, ch.L.g), right: Math.min(1.2, ch.R.g), lowL: ch.L.hz, lowR: ch.R.hz };
}
