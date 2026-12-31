// File: src/ui/gameAudio.js
// main.js から切り出した音の受け口（2026-12-04）：効果音（combat の 'se'）・重ねたキスの音・演出の重ね音（data/seLayers.js）・
//   キス攻撃の録音（kissSound）・耳拘束のバキューム（earLockSound）・拘束中のキスの環境音（updateKissBindStreams。毎フレーム ui/gameAudio.js のループから）
//   2026-12-06：耳舐め魔法・耳拘束の耳舐め／耳キスの録音、拘束中のボイス（assets/stream/voice/。git には入れない）
//   src/app の変数には触らず、渡されたものだけを使う（installGameAudio の引数）
import { isKissBind } from '../data/kissSounds.js';
import { shuffle } from '../core/util.js';
import { bindSideOf } from '../dungeon/gridMath.js';
import { bindVoiceMix } from './bindVoiceMix.js';
import { SE_LAYERS, SE_LAYER_NEAR } from '../data/seLayers.js';
import { lickDeep } from '../battle/girls/stage4/earLick.js';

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
 * @param {(id: string) => number} [o.seGate] 同じ役の音が鳴っていたら 0（2026-12-31。ui/drainAudio.js の gate）
 * @returns {{ updateKissBindStreams: () => void, playKissLayer: (o: object) => void }}
 */
export function installGameAudio({ B, combat, exploration, audio, clock, later, spatialAudioOptions, charmStrikeActive, fxHandle, seGate = () => 1 }) {
  // ---- 拘束中のキス：左右から、耳元のキスの音を流し続ける（13 分の録音を、ランダムな位置から）----
  let earKissFile = null;   // いま流している耳キスの録音
  function updateKissBindStreams() {
    followKissHandles();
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
    //   2026-12-06：なめている耳の側の子の、耳舐めの録音（assets/stream/voice/earLick〜.ogg の、その側のチャンネル）
    const lick = { L: 0, R: 0 };
    const earKiss = { L: 0, R: 0 };
    const live = !clock.paused && !combat.defeated;
    if (live && (combat.bmLick?.phase === 'lick' || combat.bmLick2?.phase === 'lick')) {
      for (const L of [combat.bmLick, combat.bmLick2]) {
        if (L?.phase !== 'lick') continue;
        if (L.both || L.side === 'R') lick.R = 1;
        if (L.both || L.side === 'L') lick.L = 1;
      }
      const d = lickDeep(combat);   // 2026-12-03：継続の段 3 から、真ん中の「くちゅくちゅ」も重なる（段ほど大きく）
      if (d >= 3) center = Math.max(center, 0.3 * (d - 2));
    }
    // 耳拘束（combatEarLock）：なめる子は耳舐め、キスする子は耳キスの録音を、その耳から（バキュームは、これまでどおり earLockSound）
    if (live) for (const lock of combat.earLocks?.() ?? []) {
      if (lock.style === 'vacuum' || (lock.side !== 'L' && lock.side !== 'R')) continue;
      if (lock.style === 'lick') lick[lock.side] = 1;
      else earKiss[lock.side] = 1;
    }
    // 2026-12-27：wav を Ogg Opus へ小さくした（314 → 33 MB。tools/compress-voice.mjs。もとは work/voice-wav/）
    // 録音（assets/stream/voice/）は、どれも「左の耳元の子」と「右の耳元の子」の 2 人。左チャンネル＝左の子、右チャンネル＝右の子（2026-12-06）
    //   → その側に子がいるときだけ、その側のチャンネルを鳴らす（右だけなら、右の子の声だけが右の耳に）。両側なら、録音どおり 2 人
    const A = B.audio;
    const on = (o) => (o.L || o.R ? 1 : 0);
// 耳舐めの録音（2026-12-20。もとは 耳舐め音声/。tools/prep-ear-lick-audio.mjs で作る）：
    //   片耳だけ：その耳の側の録音（左用・右用の 2 本ずつ）。継続の段で、ゆっくり（Slow）→ 息まじり（Breath。段 2 から）→ あえぎ（Moan。段 4 から）
    //   左右の耳を、ふたりに：W 耳舐め（両耳から、ふたり）の 1 本だけ
    const two = Boolean(lick.L && lick.R);
    const deep = on(lick) ? lickDeep(combat) : 0;
    const tier = deep >= (A.earLickMoanDeep ?? 4) ? 'Moan' : deep >= (A.earLickBreathDeep ?? 2) ? 'Breath' : 'Slow';
    const want = !on(lick) ? null : two ? 'W' : tier + (lick.R ? 'R' : 'L');
    const mix = A.earLickMix ?? {};
    for (const id of ['W', 'SlowL', 'SlowR', 'BreathL', 'BreathR', 'MoanL', 'MoanR']) {
      audio.setStream('earLick' + id, `assets/stream/voice/earLick${id}.ogg`, want === id ? A.earLickGain * (mix[id.replace(/[LR]$/, '')] ?? 1) : 0, { fadeSec: 0.8 });
    }
    if (!on(earKiss)) earKissFile = null;
    else earKissFile ??= Math.random() < 0.5 ? 'earKiss1' : 'earKiss2';   // 耳キスの録音は 2 つ。キスが始まるたびに、どちらか
    for (const f of ['earKiss1', 'earKiss2']) audio.setStream(f, `assets/stream/voice/${f}.ogg`, earKissFile === f ? A.earKissGain : 0, { left: earKiss.L, right: earKiss.R });
    // 拘束中のボイス（2026-12-06）：はじめは「我慢」と誘惑 → 我慢が減ると、あえぎ → 限界・絶頂で、フィニッシュ
    //   拘束している子が右にいれば右の子の声、左なら左の子の声。正面・背後の子は、両方を少し小さく
    //   2026-12-11：向き（斜めもなめらかに）・前後（後ろの子はこもる）・拘束している部位（足・お尻は低く遠く）で、声の来る所を作る（ui/bindVoiceMix.js）
    const V = A.bindVoice;
    let voice = null;
    let vs = { left: 0, right: 0, lowL: 20000, lowR: 20000 };
    if (live && bound) {
      vs = bindVoiceMix(bound.binders, exploration.hero, V);
      const hs = combat.hs;
      if (combat.limitOn?.() || combat.climax?.isClimax?.()) voice = 'finish';
      else if (hs && hs.maxMp > 0 && hs.mp / hs.maxMp < V.moanBelow) voice = 'moan';
      else voice = 'tempt';
    }
    for (const id of ['tempt', 'moan', 'finish']) audio.setStream(`bindVoice_${id}`, `assets/stream/voice/bind_${id}.mp3`, voice === id ? V.gain : 0, { fadeSec: V.fadeSec, ...vs });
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
    const ids = shuffle([...KISS_LAYER_IDS]);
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
  //   maxDist（2026-12-07）：遠くても、このマスより遠くには聞こえない（向きはそのまま。危機の仲間の声など、聞き逃させない音）
  // 合図の音（2026-12-07）：続けて鳴らない最短の間（捕まった合図が、重ねて何度も鳴ると、形が崩れて覚えられない）
  //   2026-12-31：こぼれた物を続けて飲まれるとき（0.2 秒おきに 5 つ）も、1 口ずつ聞こえるように
  const MIN_GAP = { girlClaim: 0.9, girlMock: 0.7, companionPeril: 0.8, webFeast: 1.0, spillGulp: 0.5, spillPick: 0.17 };
  const lastAt = new Map();
  // 技に重ねる音（battle/skillVoice.js）：何人も同時に構えた・技を出したときは、重ねずに、順番に（2 つ待ったら、残りは鳴らさない）
  const SPREAD = { skillTell: 0.55, skillAura: 0.4 };
  const queue = new Map();   // 音 → 次に鳴らしてよい時刻
  combat.on('se', ({ id, tx, ty, pan = null, ear = null, delay = 0, behind = false, gain = 1, ally = false, params = {}, exact = false, clear = false, layered = false, maxDist = null, pitch = 1, queued = false, focus = null, hold = null, mute = false }) =>
    later(delay, () => {
      const open = mute ? 0 : seGate(id);   // mute（2026-12-31）：音は ui/drainAudio.js の役にまかせて、揺れと光だけ
      if (!(open > 0)) { if (!layered) playSeLayers(id, ear ? undefined : tx, ear ? undefined : ty, gain, params); return; }   // 音を休んでも、揺れと光は、前のまま
      gain *= open;
      const earAt = ear ? { pan: ear === 'R' ? 1 : -1, vertical: 0, behind: false, dry: true, clear: true, dist: 1, near: 1 } : null;   // 耳元（2026-12-02：立体定位の near）
      if (MIN_GAP[id]) {
        const now = performance.now() / 1000;
        if (now - (lastAt.get(id) ?? -99) < MIN_GAP[id]) return;
        lastAt.set(id, now);
      }
      if (SPREAD[id] && !queued) {
        const now = performance.now() / 1000;
        const at = Math.max(now, queue.get(id) ?? 0);
        if (at - now > SPREAD[id] * 2.01) return;
        queue.set(id, at + SPREAD[id]);
        if (at - now > 0.02) { combat.emit('se', { id, tx, ty, pan, ear, delay: at - now, behind, gain: gain * 0.85, ally, params, clear, maxDist, queued: true }); return; }
      }
      if (id === 'kissLayer') {   // 重ねたキスの音。pan があれば、その耳の側から（耳拘束）
        const at = earAt ?? (pan != null ? { pan, vertical: 0, behind: false } : spatialAudioOptions(tx, ty));
        playKissLayer({ ...at, gain, double: Boolean(params?.double) });
        return;
      }
      if (!layered) playSeLayers(id, earAt ? undefined : tx, earAt ? undefined : ty, gain, params);   // 演出の強化：大事な音に、音と揺れ・光を重ねる（data/seLayers.js）
      const position = earAt ?? (pan != null ? { pan, vertical: 0, behind: false } : spatialAudioOptions(tx, ty));   // pan：その耳の側から（遠距離攻撃の残響 など）
      if (maxDist != null && position.dist != null && position.dist > maxDist) position.dist = maxDist;
      audio.playSE(id, {
        ...position,
        gain,
        ally,
        params,
        exact,
        pitch,
        focus,
        hold,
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
      if (handle) kissHandles.set(perf, { handle, kind, unit, key: '' });
      return;
    }
    const cur = kissHandles.get(perf);
    if (!cur) return;
    kissHandles.delete(perf);
    cur.handle.fade(cur.kind === 'vacuum' ? B.audio.vacuumFadeSec : 0.8);
  });

  // 鳴っている途中のキスの録音：主人公が向きを変えたり、子が動いたりしたら、音の位置もついて行く（2026-12-09）
  function followKissHandles() {
    if (!kissHandles.size) return;
    const hero = exploration.hero;
    for (const cur of kissHandles.values()) {
      const u = cur.unit;
      if (!u || cur.handle.stopped) continue;
      const key = `${u.tx},${u.ty},${hero.tx},${hero.ty},${hero.dir.dx},${hero.dir.dy}`;
      if (key === cur.key) continue;
      const first = cur.key === '';
      cur.key = key;
      if (!first) cur.handle.setPos?.(spatialAudioOptions(u.tx, u.ty));
    }
  }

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
