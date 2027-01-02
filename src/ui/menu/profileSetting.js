// File: src/ui/menu/profileSetting.js
// その場で2コマだけ合成し、保存する値と標準の一時表示を分ける。
import { expression } from '../profileMood.js';
import { actingLife } from '../profileActing.js';
import { profileLip, stepGreeting } from '../profileExpression.js';
import { profileEyes, browColor } from '../profileEyes.js';
import { PROFILE, PROFILE_ACTING, PROFILE_MOOD, bustSize } from '../../data/balance/profile.js';
import { getGirlLook } from '../../data/girlLooks.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { frameAt, isMirrored, profileSource, loadSpriteSheet } from '../spriteSheet.js';
import { drawProfileRegion, prepareSizes } from '../profileSheet.js';
import { tintPixels } from '../hairTint.js';
import { el, button } from '../uiKit.js';

const views = [
  ['正面と横', 'idle', 'stand_side'],
  ['斜めと横', 'stand_diag_down', 'stand_side'],
  ['歩行', 'walk_down', 'walk_side'],
  ['背面', 'stand_diag_up', 'stand_up'],
  ['攻撃', 'attack_down', 'attack_up'],
  ['手を下ろす', 'walk_down', 'walk_diag_down'],
  ['会釈', 'idle', 'stand_diag_down', 'nod'],
  ['袖口を整える', 'idle', 'stand_diag_down', 'cuff'],
  ['考えごと', 'idle', 'stand_diag_down', 'think'],
  ['見送り', 'idle', 'stand_diag_down', 'glance'],
  ['おいで？', 'idle', 'stand_diag_down', 'beckon'],
  ['お茶をどうぞ', 'idle', 'stand_diag_down', 'tea'],
  ['初対面', 'idle', 'stand_diag_down', null, 'meet'],
  ['再会', 'idle', 'stand_diag_down', null, 'return'],
  ['甘え 50', 'idle', 'stand_diag_down', null, 'cross'],
  ['被弾のあと', 'idle', 'stand_diag_down', null, 'ordinary'],
  ['お姉さんの余裕', 'idle', 'stand_diag_down', null, 'calm'],
  ['うとうと', 'idle', 'stand_diag_down', null, 'drowsy'],
  ['眠り', 'idle', 'stand_diag_down', null, 'asleep'],
  ['よしよし', 'idle', 'stand_diag_down', null, 'praise'],
  ['うふふ', 'idle', 'stand_diag_down', null, 'laugh'],
  ['ちょっと、休んでいかない？', 'idle', 'stand_diag_down', null, 'ask'],
  ['表情の見本・休む', 'idle', 'stand_diag_down', null, 'accept'],
  ['表情の見本・首を振る', 'idle', 'stand_diag_down', null, 'refuse'],
  ['表情の見本・時間切れ', 'idle', 'stand_diag_down', null, 'timeout'],
  ['技の予告', 'skill_tell', 'skill_signature']
];

export function profileSetting(save, changed) {
  const box = el('div', '', { width: '100%', maxWidth: '560px', minWidth: '0' });
  const { style, hairColor } = getGirlLook(save.persistent, PROFILE.id);
  const controls = el('div', '', { display: 'grid', gridTemplateColumns: 'minmax(68px,1fr) 40px auto', gap: '6px', alignItems: 'center' });
  const input = el('input', '', { width: '100%', minWidth: '0' });
  input.setAttribute('aria-label', '胸の大きさ');
  input.type = 'range';
  input.min = String(PROFILE.min);
  input.max = String(PROFILE.max);
  input.step = '1';
  input.value = String(bustSize(save.settings.bustSize));
  const value = el('output', input.value, { textAlign: 'center', fontWeight: 'bold', fontVariantNumeric: 'tabular-nums' });
  const reset = button('標準に戻す', () => {
    input.value = String(PROFILE.standard);
    compare = false;
    commit();
  }, { small: true });
  controls.append(input, value, reset);

  const strip = el('div', '', { display: 'flex', alignItems: 'end', justifyContent: 'space-evenly', borderRadius: '10px',
    background: '#211525', overflow: 'hidden', marginTop: '7px', paddingTop: '5px' });
  const image = el('div', '', { width: '32%', maxWidth: '158px', aspectRatio: '9 / 10', backgroundSize: '800% 700%', backgroundRepeat: 'no-repeat' });
  image.setAttribute('role', 'img');
  image.setAttribute('aria-label', '3Dモデルの見本');
  image.style.backgroundImage = 'url("assets/profile/' + style + '.webp")';
  const dots = el('canvas', '', { width: '64%', maxWidth: '348px', imageRendering: 'pixelated' });
  dots.setAttribute('aria-label', 'ゲーム内の正面と横向き');
  const g = dots.getContext('2d', { willReadFrequently: true });
  const options = el('div', '', { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginTop: '6px' });
  const view = el('select', '', { flex: '1', minWidth: '98px', fontSize: '14px' });
  view.setAttribute('aria-label', '見本の動作');
  views.forEach(([label], i) => {
    const option = el('option', label);
    option.value = String(i);
    view.append(option);
  });
  let raw = null, compare = false, playing = false, timer = 0, job = 0, step = 0;
  const play = button('再生', () => {
    playing = !playing;
    play.textContent = playing ? '停止' : '再生';
    schedule();
  }, { small: true });
  const baseline = button('標準を見る', () => { compare = !compare; schedule(); }, { small: true });
  const status = el('div', '', { color: '#ffd6e9', fontSize: '13px' });
  status.setAttribute('role', 'status');
  options.append(view, play, baseline);
  function schedule() {
    clearTimeout(timer);
    if (!job) job = requestAnimationFrame(() => { job = 0; if (box.isConnected) show(); });
  }
  function show() {
    const size = compare ? PROFILE.standard : bustSize(input.valueAsNumber);
    const n = size - PROFILE.min;
    value.textContent = String(size);
    baseline.textContent = compare ? '設定値を見る' : '標準を見る';
    baseline.setAttribute('aria-pressed', String(compare));
    play.setAttribute('aria-pressed', String(playing));
    image.style.backgroundPosition = (100 * (n % PROFILE.columns) / (PROFILE.columns - 1)) + '% ' +
      (100 * Math.floor(n / PROFILE.columns) / Math.floor((PROFILE.max - PROFILE.min) / PROFILE.columns)) + '%';
    if (!raw) return;
    if (!raw.sizes && size !== PROFILE.standard) {
      if (!status.textContent) status.textContent = '見本を読み込み中…';
      return;
    }
    const { frameW: w, frameH: h, profile: p, tags } = raw.meta;
    const [name, a, b, gesture, cue] = views[view.selectedIndex];
    if (dots.width !== 2 * w || dots.height !== h) { dots.width = 2 * w; dots.height = h; }
    g.clearRect(0, 0, w * 2, h);
    g.imageSmoothingEnabled = false;
    const frames = [];
    for (const [i, tag] of [a, b].entries()) {
      const t = tags[tag], seq = p.cycles[tag];
      const span = p.gestures?.[tag]?.[gesture];
      const j = span ? step % span[1] : 0;
      let frame = span ? span[0] + j : seq ? seq[step % seq.length] : t.from + step % (t.to - t.from + 1);
      const phase = seq ? (step % seq.length) / seq.length * p.idleSec : 0;
      const clock = playing ? phase : cue === 'meet' ? PROFILE_MOOD.heldStep : PROFILE_MOOD.previewStep;
      const injury = cue === 'ordinary' || cue === 'calm';
      if (injury && playing && phase < PROFILE_MOOD.hitPause) frame = tags.hit.from;
      frames.push(frame);
      const [sx, sy] = frameAt(raw, frame);
      g.save();
      const flip = isMirrored(raw, frame);
      g.translate((i + Number(flip)) * w, 0);
      if (flip) g.scale(-1, 1);
      drawProfileRegion(g, raw, frame, sx, sy, size);
      const life = { lid: 0, gaze: { x: 0, y: 0 }, brow: browColor(hairColor) };
      if (span) {
        const t = (j + 0.5) * PROFILE_ACTING.duration[gesture] / span[1];
        Object.assign(life, actingLife({ take: gesture, from: 0 }, t, life, null, null, false));
        life.steam = gesture === 'tea' && dots.getBoundingClientRect().height >= PROFILE_MOOD.steam;
      } else if (cue && p.greeting?.[frame]) {
        const start = injury ? PROFILE_MOOD.hitPause : 0;
        if (cue === 'meet') Object.assign(life, stepGreeting({ at: 0 }, clock, true, true));
        else if (clock - start < PROFILE_MOOD.line || ['drowsy', 'asleep', 'return'].includes(cue)) {
          expression(cue, clock - start, life, { tier: 3 });
        }
      } else if (playing && seq && p.greeting?.[frame]) {
        const time = (step % seq.length) / seq.length * p.idleSec;
        const reaction = stepGreeting({ at: PROFILE_ACTING.preview }, time, true, true);
        if (reaction) {
          const patch = profileLip(p, frame, reaction.smile);
          life.wide = reaction.wide;
          if (patch) g.drawImage(patch.image, patch.sx, patch.sy, patch.w, patch.h, patch.x, patch.y, patch.w, patch.h);
        }
      }
      const lip = profileLip(p, frame, life.smile);
      if (lip) g.drawImage(lip.image, lip.sx, lip.sy, lip.w, lip.h, lip.x, lip.y, lip.w, lip.h);
      if (life.wide && cue === 'meet') { life.wide = false; life.mood = 'notice'; }
      const pieces = profileEyes(p, frame, life, life.gaze.x * (flip ? -1 : 1), life.gaze.y);
      for (const part of pieces ?? []) g.drawImage(part.image, part.x, part.y);
      g.restore();
    }
    if (hairColor) {
      const pixels = g.getImageData(0, 0, w * 2, h);
      tintPixels(pixels.data, hairColor);
      g.putImageData(pixels, 0, 0);
    }
    dots.setAttribute('aria-label', view.selectedIndex ? 'ゲーム内の' + name : 'ゲーム内の正面と横向き');
    dots.dataset.frames = frames.join(',');
    dots.dataset.source = raw.id;
    dots.dataset.release = p.release || '';
    dots.dataset.size = String(size);
    if (playing) {
      const span = p.gestures?.[a]?.[gesture];
      const fps = span ? span[1] / PROFILE_ACTING.duration[gesture] : a.startsWith('walk_') ? p.walkFps : p.cycles[a] ? p.cycles[a].length / p.idleSec : tags[a].fps;
      timer = setTimeout(() => { step++; schedule(); }, 1000 / fps);
    }
  }
  function update() { compare = false; value.textContent = input.value; schedule(); }
  function commit() {
    save.settings.bustSize = bustSize(input.valueAsNumber);
    update();
    changed();
  }
  input.addEventListener('input', update);
  input.addEventListener('change', commit);
  view.addEventListener('change', () => {
    const name = views[view.selectedIndex][3];
    step = !playing && name ? Math.floor((raw?.meta.profile.gestures?.idle?.[name]?.[1] ?? 0) / 2) : 0;
    schedule();
  });
  strip.append(dots, image);
  box.append(el('div', ENEMIES_BY_ID[PROFILE.id].name, { fontSize: '14px', color: '#ffd6e9', marginBottom: '4px' }), controls, strip, options, status);
  input.disabled = play.disabled = reset.disabled = baseline.disabled = true;
  void loadSpriteSheet(PROFILE.id).then(async () => {
    if (!box.isConnected) return;
    raw = profileSource(PROFILE.id);
    if (!raw?.meta?.profile) throw new Error('差分を使用できません');
    schedule();
    await prepareSizes(raw);
    status.textContent = '';
    input.disabled = play.disabled = reset.disabled = baseline.disabled = false;
    schedule();
  }).catch(() => { status.textContent = '大きさの見本を読み込めませんでした'; });
  return box;
}
