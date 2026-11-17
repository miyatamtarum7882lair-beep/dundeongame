// File: src/proto/spriteCheck.js
// ドット絵の確認ページ（sprite-check.html）。作り直しの試作用。
// 髪型の切り替え・髪の色の塗り替え・モーションの再生を、ゲームを起動せずに確かめる。
import { GIRL_LOOKS, GIRL_NAMES, hairStylesFor, sheetIdFor } from '../data/girlLooks.js';

// 自分の絵を持つ子だけ（仮の子のように絵を借りている子は出さない）
const ART_GIRLS = Object.keys(GIRL_LOOKS).filter((id) => GIRL_LOOKS[id].styles?.length);
import { MOTIONS_BY_ID } from '../data/motions.js';
import { loadSpriteSheet, pickFrame, pickFrameOnce, drawFrame } from '../ui/spriteSheet.js';
import { tintedSheet, HAIR_COLOR_PRESETS } from '../ui/hairTint.js';

const state = {
  girl: ART_GIRLS[0],
  style: null,
  hex: null,
  motion: 'idle',
  flip: false,
  startedAt: performance.now()
};
const sheets = new Map();   // シートID → { image, meta } | null

const $ = (id) => document.getElementById(id);

function button(label, on, onClick, swatch = null) {
  const b = document.createElement('button');
  if (swatch) {
    const s = document.createElement('i');
    s.className = 'swatch';
    s.style.background = swatch;
    b.append(s);
  }
  b.append(label);
  b.classList.toggle('on', on);
  b.addEventListener('click', onClick);
  return b;
}

function fillRow(id, items) {
  const row = $(id);
  while (row.children.length > 1) row.lastChild.remove();
  row.append(...items);
}

async function loadGirl() {
  const styles = hairStylesFor(state.girl);
  state.style ??= styles[0]?.id ?? null;
  await Promise.all(styles.map(async (s) => {
    const id = sheetIdFor(state.girl, s.id);
    sheets.set(id, await loadSpriteSheet(id, { force: true }));
  }));
  render();
}

function currentSheet(styleId = state.style) {
  return tintedSheet(sheets.get(sheetIdFor(state.girl, styleId)), state.hex);
}

function render() {
  fillRow('girls', ART_GIRLS.map((g) =>
    button(GIRL_NAMES[g] ?? g, g === state.girl, () => {
      state.girl = g;
      state.style = null;
      void loadGirl();
    })));

  fillRow('styles', hairStylesFor(state.girl).map((s) =>
    button(s.label, s.id === state.style, () => {
      state.style = s.id;
      render();
    })));

  const picker = document.createElement('input');
  picker.type = 'color';
  picker.value = state.hex ?? '#66ff66';
  picker.addEventListener('input', () => {
    state.hex = picker.value;
    render();
  });
  fillRow('colors', [
    ...HAIR_COLOR_PRESETS.map((p) => button(p.label, p.hex === state.hex, () => {
      state.hex = p.hex;
      render();
    }, p.hex ?? '#66ff66')),
    picker
  ]);

  const sheet = currentSheet();
  const tags = sheet ? Object.keys(sheet.meta.tags) : [];
  fillRow('motions', tags.map((t) =>
    button(MOTIONS_BY_ID[t]?.label ?? t, t === state.motion, () => {
      state.motion = t;
      state.startedAt = performance.now();
      render();
    })));

  $('flip').classList.toggle('on', state.flip);
  const missing = hairStylesFor(state.girl)
    .filter((s) => !sheets.get(sheetIdFor(state.girl, s.id)))
    .map((s) => sheetIdFor(state.girl, s.id));
  $('note').textContent = missing.length
    ? `シートがありません: ${missing.join('、')}（npm run sprite -- build ${state.girl}）`
    : '右の枠は、2つの髪型を同じモーションで並べたもの（切り替えても体の大きさが変わらないかを見る）。下は全コマ。';
  drawStrip(sheet);
}

function frameFor(sheet, elapsed) {
  const range = sheet.meta.tags[state.motion];
  if (!range) return pickFrame(sheet, 'idle', elapsed);
  // 1回だけのモーションは、最後のコマで 0.8 秒止めてから繰り返す
  if (range.loop === false) {
    const count = range.to - range.from + 1;
    const length = count / (range.fps ?? 8) + 0.8;
    return pickFrameOnce(sheet, state.motion, elapsed % length);
  }
  return pickFrame(sheet, state.motion, elapsed);
}

function drawScaled(canvas, list, scale) {
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.imageSmoothingEnabled = false;
  g.scale(scale, scale);
  const elapsed = (performance.now() - state.startedAt) / 1000;
  const slot = canvas.width / scale / list.length;
  list.forEach((sheet, i) => {
    if (!sheet) return;
    drawFrame(g, sheet, frameFor(sheet, elapsed), slot * i + slot / 2, canvas.height / scale,{ flip: state.flip });
  });
}

function drawStrip(sheet) {
  const canvas = $('strip');
  if (!sheet) return;
  const scale = 2;
  canvas.width = sheet.image.width * scale;
  canvas.height = sheet.image.height * scale;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(sheet.image, 0, 0, canvas.width, canvas.height);
}

function tick() {
  drawScaled($('big'), [currentSheet()], 4);
  drawScaled($('pair'), hairStylesFor(state.girl).map((s) => currentSheet(s.id)), 3);
  requestAnimationFrame(tick);
}

$('flip').addEventListener('click', () => {
  state.flip = !state.flip;
  render();
});

void loadGirl();
requestAnimationFrame(tick);
