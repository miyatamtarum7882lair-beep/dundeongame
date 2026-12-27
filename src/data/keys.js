// File: src/data/keys.js
// キーの名前と、変えられる操作の一覧（2026-12-28）
//   画面の文に出すキーは、ここの keyName・keyNote・keyLead で作る（「（M）」と直に書かない。変えたキーと食い違うため）
//   いまの割り当ては save.settings.keyBindings。変えたら src/app/core.js の applyKeys() が、入力（core/input.js）と、ここの両方へ渡す
//   変える画面：ui/menu/keysPage.js ／ テスト：tools/test-keys.mjs
import { DEFAULT_KEY_BINDINGS } from './saveSchema.js';

/** 変えられる操作。並びは、変える画面のとおり */
export const KEY_GROUPS = [
  { name: '移動', rows: [['up', '上'], ['down', '下'], ['left', '左'], ['right', '右'], ['upLeft', '左上'], ['upRight', '右上'], ['downLeft', '左下'], ['downRight', '右下']] },
  { name: '行動', rows: [
    ['weaponSwitch', '向いている方へ攻撃'], ['skill1', '1 つ目のスキル'], ['skill2', '2 つ目のスキル'], ['skill3', '3 つ目のスキル'], ['skill4', '4 つ目のスキル'],
    ['finisher', '必殺'], ['breath', '深呼吸'], ['guard', 'ガード'], ['wait', 'その場で待つ'], ['interact', '調べる・階段・身を委ねる'], ['inspect', 'カーソルの先の子を調べる']
  ] },
  { name: '拘束されたとき', rows: [['struggle', 'もがく'], ['selfPress', '自分から押し付ける'], ['beg', 'おねだり']] },
  { name: '画面', rows: [['menu', 'ステータス'], ['log', 'ログ'], ['map', '地図']] }
];
export const KEY_LABELS = Object.fromEntries(KEY_GROUPS.flatMap((g) => g.rows));

/** 1 つの操作に付けられるキーの数 */
export const KEYS_PER_ACTION = 3;

// ---- キーの名前 ----
const NAMES = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  Minus: '-', Equal: '^', IntlYen: '¥', BracketLeft: '@', BracketRight: '[', Semicolon: ';', Quote: ':', Backslash: ']', Comma: ',', Period: '.', Slash: '/', IntlRo: '\\',   // 日本語のキーボードの刻印
  NumpadEnter: 'テンキー Enter', NumpadAdd: 'テンキー +', NumpadSubtract: 'テンキー -', NumpadMultiply: 'テンキー *', NumpadDivide: 'テンキー /', NumpadDecimal: 'テンキー .'
};
const SHORT = { Space: 'Spc', Enter: 'Ent', Backspace: 'BS', Insert: 'Ins', PageUp: 'PgU', PageDown: 'PgD' };

/** キーの名前（KeyQ → Q、Numpad8 → テンキー 8）。割り当てに使えないキーは null。short：左上の枠の角に入る長さ */
export function codeName(code, { short = false } = {}) {
  const m = /^(Key|Digit|Numpad)([A-Z0-9])$/.exec(code ?? '');
  if (m) return m[1] !== 'Numpad' ? m[2] : short ? `N${m[2]}` : `テンキー ${m[2]}`;
  const name = NAMES[code];
  if (!name) return null;
  return short ? SHORT[code] ?? name.replace('テンキー ', 'N').slice(0, 3) : name;
}

// ---- いまの割り当て ----
let live = DEFAULT_KEY_BINDINGS;
export function setKeyNames(bindings) { live = bindings ?? DEFAULT_KEY_BINDINGS; }

const firstCode = (action) => (live[action] ?? []).find((c) => codeName(c)) ?? null;
/** その操作のキー（いちばん上に出すもの）。付いていなければ '' */
export const keyName = (action, o) => codeName(firstCode(action), o) ?? '';
/** その操作のキーの名前ぜんぶ（遊び方の「歩く：↑←↓→ か WASD」など） */
export const keyNames = (action) => (live[action] ?? []).map((c) => codeName(c)).filter(Boolean);
/** 歩くキー：「↑←↓→ か WASD」（4 つそろっている組だけ） */
export function walkKeys() {
  const all = ['up', 'left', 'down', 'right'].map((d) => keyNames(d));
  const sets = [0, 1, 2].map((i) => all.map((names) => names[i])).filter((s) => s.every(Boolean));
  return sets.slice(0, 2).map((s) => s.join('')).join(' か ') || all.map((names) => names[0] ?? '（なし）').join('・');
}
/** 「（M）」。付いていなければ '' */
export const keyNote = (action) => { const k = keyName(action); return k && `（${k}）`; };
/** 「E：」。付いていなければ '' */
export const keyLead = (action) => { const k = keyName(action); return k && `${k}：`; };
/** そのキーが、その操作に付いているか（画面を閉じるキーなど） */
export const isKey = (action, code) => (live[action] ?? []).includes(code);

// ---- 割り当てを変える（bindings を書き換える） ----
/**
 * action の index 番目のキーを code にする（index が今の数以上なら、足す）。ほかの操作に付いていたら、そちらから外す（1 つのキーは 1 つの操作）
 * @returns {{ ok: boolean, from: string|null }} from：キーを取られた操作
 */
export function assignKey(bindings, action, index, code) {
  if (!codeName(code)) return { ok: false, from: null };
  const own = bindings[action] ?? [];
  const old = own[index];
  let from = null;
  for (const [id, codes] of Object.entries(bindings)) {
    if (id === action || !codes.includes(code)) continue;
    bindings[id] = codes.filter((c) => c !== code);
    from = id;
  }
  const next = own.filter((c) => c !== code || c === old);
  const at = old === undefined ? next.length : next.indexOf(old);
  next[at] = code;
  bindings[action] = next;
  return { ok: true, from };
}

/** action の index 番目のキーを外す */
export function removeKey(bindings, action, index) {
  bindings[action] = (bindings[action] ?? []).filter((_, i) => i !== index);
}

/** はじめの割り当てに戻す */
export function resetKeys(bindings) {
  for (const [id, codes] of Object.entries(DEFAULT_KEY_BINDINGS)) bindings[id] = [...codes];
}
/** はじめの割り当てのままか */
export const keysAreDefault = (bindings) => Object.entries(DEFAULT_KEY_BINDINGS).every(([id, codes]) => (bindings[id] ?? []).join() === codes.join());
