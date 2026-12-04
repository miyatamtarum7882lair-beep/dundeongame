// File: src/ui/gameAudio.js
// main.js から切り出した音の受け口（2026-12-04）：効果音（combat の 'se'）・重ねたキスの音・演出の重ね音（data/seLayers.js）・
//   キス攻撃の録音（kissSound）・耳拘束のバキューム（earLockSound）・拘束中のキスの環境音（updateKissBindStreams。毎フレーム main.js のループから）
//   main.js の変数には触らず、渡されたものだけを使う（installGameAudio の引数）
import { isKissBind } from '../data/kissSounds.js';
import { bindSideOf } from './boundCharmMath.js';
import { SE_LAYERS, SE_LAYER_NEAR } from '../data/seLayers.js';
import { lickDeep, isStereo } from '../battle/girls/stage4/earLick.js';

/**
 * @param {object} o
 * @param {object} o.B
 * @param {object} o.combat
 * @param {object} o.exploration
 * @param {object} o.audio
 * @param {object} o.clock
 * @param {(sec: number, fn: () => void) => void} o.later
 * @param {(tx: number, ty: number) => object} o.spatialAudioOptions
 * @param {() => boolean} o.charmStrikeActive チャームポイントで直接責められている最中（衝撃を小さく）
 * @param {(e: object) => void} o.fxHandle 画面の揺れ・光（battleFx.handle）
 * @returns {{ updateKissBindStreams: () => void, playKissLayer: (o: object) => void }}
 */
export function installGameAudio({ B, combat, exploration, audio, clock, later, spatialAudioOptions, charmStrikeActive, fxHandle }) {
  // ---- 拘束中のキス：左右から、耳元のキスの音を流し続ける（13 分の録音を、ランダムな位置から）----
  function updateKissBindStreams() {
    let right = 0;
    let left = 0;
    let center = 0;
    const bound = combat.bound;
    if (bound && !clock.paused && !combat.defeated) {
      const hero = exploration.hero;
      for (const b of bound.binders) {
        if (!isKissBind(b.skillId)) continue;
        const side = bindSideOf(b.unit.tx - hero.tx, b.unit.ty - hero.ty, hero.dir);
        if (side === 'right') right = 1;
        else if (side === 'left') left = 1;
        else center = 1;   // 正面・背後は、くちゅくちゅ（ループ）
      }
    }
    // ネコメイドの遠隔耳舐め魔法（2026-12-02。girls/stage4/earLick.js）：なめられている耳から、口の拘束と同じ録音
    //   2026-12-03：双子は 2 人で片耳ずつ（combat.bmLick2）。両耳そろうと、真ん中の「くちゅくちゅ」も少し重なる
    if (!clock.paused && !combat.defeated && (combat.bmLick?.phase === 'lick' || combat.bmLick2?.phase === 'lick')) {
      for (const L of [combat.bmLick, combat.bmLick2]) {
        if (L?.phase !== 'lick') continue;
        if (L.both || L.side === 'R') right = 1;
        if (L.both || L.side === 'L') left = 1;
      }
      if (isStereo(combat)) center = Math.max(center, 0.35);
      const d = lickDeep(combat);   // 2026-12-03：継続の段 3 から、真ん中の「くちゅくちゅ」も重なる（段ほど大きく）
      if (d >= 3) center = Math.max(center, 0.3 * (d - 2));
    }
    const level = B.audio.kissBindGain;
    audio.setStream('kissBindRight', 'assets/stream/kissBindRight.mp3', right * level);
    audio.setStream('kissBindLeft', 'assets/stream/kissBindLeft.mp3', left * level);
    audio.setStream('kissBindCenter', 'assets/stream/kissBindCenter.mp3', center * level);
  }

  // ---- 重ねたキスの音（2026-11-28。素材は assets/se/kissLayer01〜13・lipSmack。出典は assets/CREDITS.md）----
  //   ランダムに選んだキスの音 3 つを 0・145・310 ミリ秒で鳴らし、190 ミリ秒にリップスマックを重ねる。
  //   連続キス（double）は、さらに 2 つ（420・610 ミリ秒）。再生速度は、毎回ゆらぐ（audio.playSE のピッチのゆらぎ）
  const KISS_LAYER_IDS = Array.from({ length: 13 }, (_, i) => `kissLayer${String(i + 1).padStart(2, '0')}`);
  function playKissLayer({ pan = 0, vertical = 0, behind = false, gain = 1, double = false, dry = false, clear = false, dist = null, near = 0 }) {
    const ids = [...KISS_LAYER_IDS].sort(() => Math.random() - 0.5);
    const at = [0, 0.145, 0.31, ...(double ? [0.42, 0.61] : [])];
    at.forEach((t, i) => later(t, () => audio.playSE(ids[i], { pan, vertical, behind, dry, clear, dist, near, gain: gain * (0.8 + Math.random() * 0.35) })));
    later(0.19, () => audio.playSE('lipSmack', { pan, vertical, behind, dry, clear, dist, near, gain: gain * 0.85 }));
  }

  // 演出の強化：大事な音に、別の音を重ね、画面を揺らし・光らせる（data/seLayers.js）
  function playSeLayers(id, tx, ty, gain, params) {
    const L = SE_LAYERS[id];
    if (!L) return;
    for (const [lid, lg, ld] of L.layers ?? []) combat.emit('se', { id: lid, tx, ty, gain: gain * lg, delay: ld, params, layered: true });
    const hero = exploration.hero;
    const near = tx == null || !hero || Math.max(Math.abs(tx - hero.tx), Math.abs(ty - hero.ty)) <= SE_LAYER_NEAR;
    if (!near) return;
    // チャームポイントで直接責められているあいだは、衝撃を小さく（2026-11-28。ハートとやわらかさで見せる）
    const softK = charmStrikeActive() ? 0.3 : 1;
    if (L.shake) fxHandle({ type: 'shake', power: L.shake * Math.min(1.5, gain) * softK });
    if (L.flash) fxHandle({ type: 'flash', color: L.flash[0], alpha: L.flash[1] * softK, life: 0.3 });
  }

  //   ear（2026-11-29）：'L'・'R'。耳元で、その耳からだけ（真横に振り切り・響きなし・こもらせない）。左右から当たった遠距離攻撃 など
  combat.on('se', ({ id, tx, ty, pan = null, ear = null, delay = 0, behind = false, gain = 1, ally = false, params = {}, exact = false, clear = false, layered = false }) =>
    later(delay, () => {
      const earAt = ear ? { pan: ear === 'R' ? 1 : -1, vertical: 0, behind: false, dry: true, clear: true, dist: 1, near: 1 } : null;   // 耳元（2026-12-02：立体定位の near）
      if (id === 'kissLayer') {   // 重ねたキスの音。pan があれば、その耳の側から（耳拘束）
        const at = earAt ?? (pan != null ? { pan, vertical: 0, behind: false } : spatialAudioOptions(tx, ty));
        playKissLayer({ ...at, gain, double: Boolean(params?.double) });
        return;
      }
      if (!layered) playSeLayers(id, earAt ? undefined : tx, earAt ? undefined : ty, gain, params);   // 演出の強化：大事な音に、音と揺れ・光を重ねる（data/seLayers.js）
      const position = earAt ?? (pan != null ? { pan, vertical: 0, behind: false } : spatialAudioOptions(tx, ty));   // pan：その耳の側から（遠距離攻撃の残響 など）
      audio.playSE(id, {
        ...position,
        gain,
        ally,
        params,
        exact,
        clear: clear || Boolean(earAt),
        behind: behind || position.behind
      });
    })
  );

  // ---- キス攻撃の録音（キス・バキューム）。技が終わったらフェードで止める ----
  const kissHandles = new Map();
  combat.on('kissSound', ({ phase, perf, kind, unit }) => {
    if (phase === 'start') {
      const pos = spatialAudioOptions(unit.tx, unit.ty);
      const handle = kind === 'vacuum'
        ? audio.playHandle('vacuumSample', { pan: pos.pan, near: pos.near ?? 0, vertical: pos.vertical ?? 0, dist: pos.dist ?? null, gain: 1, offset: 'random', loop: true, fadeIn: 0.25 })
        : audio.playHandle('kissSample', { pan: pos.pan, near: pos.near ?? 0, vertical: pos.vertical ?? 0, dist: pos.dist ?? null, gain: 1, offset: 0 });
      if (handle) kissHandles.set(perf, { handle, kind });
      return;
    }
    const cur = kissHandles.get(perf);
    if (!cur) return;
    kissHandles.delete(perf);
    cur.handle.fade(cur.kind === 'vacuum' ? B.audio.vacuumFadeSec : 0.8);
  });

  const earVacuumHandles = new Map();
  combat.on('earLockSound', ({ phase, id, side, pan = null }) => {
    if (phase === 'start') {
      const h = audio.playHandle('vacuumSample', { pan: pan ?? (side === 'R' ? 1 : -1), near: 1, dist: 1, gain: 1, offset: 'random', loop: true, fadeIn: 0.25 });   // 耳に吸い付いている：耳元（2026-12-02）
      if (h) earVacuumHandles.set(id, h);
      return;
    }
    const h = earVacuumHandles.get(id);
    if (phase === 'pan') { h?.setPan?.(pan ?? 0); return; }   // 向きを変えた：録音の左右も動く
    if (h) { earVacuumHandles.delete(id); h.fade(B.audio.vacuumFadeSec); }
  });

  return { updateKissBindStreams, playKissLayer };
}
