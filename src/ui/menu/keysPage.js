// File: src/ui/menu/keysPage.js
// 設定：キーの変更（2026-12-28）。操作ごとに、付いているキーの札を並べる。札を押す → 次に押したキーに変わる
//   Esc（ポーズ・閉じる）と、画面の中の 1・2・Enter・矢印は変えられない（ここで付けたキーと重なっても、両方とも働く）
import { card, el, button, UI, PINK, GOLD } from '../uiKit.js';
import { KEY_GROUPS, KEY_LABELS, KEYS_PER_ACTION, codeName, assignKey, removeKey, resetKeys, keysAreDefault } from '../../data/keys.js';

/** @returns {{ renderKeys: () => void, takeKey: (ev: KeyboardEvent) => boolean }} takeKey：キーを待っているあいだ、キーを受け取る（受け取ったら true） */
export function createKeysPage({ o, save, body, render }) {
  let waiting = null;   // { action, index } キーを待っている札
  let note = null;      // { text, color } いま起きたこと

  const table = () => save.settings.keyBindings;
  const wait = (action, index) => { waiting = { action, index }; note = null; refresh(); };
  /** 作り直しても、見ていた所を動かさない */
  function refresh() {
    const top = body.scrollTop;
    render();
    body.scrollTop = top;
  }
  function changed(next) {
    waiting = null;
    note = next;
    o.onSettings();
    refresh();
  }

  function takeKey(ev) {
    if (!waiting) return false;
    ev.preventDefault();
    if (ev.repeat) return true;
    const { action, index } = waiting;
    if (ev.code === 'Escape') { waiting = null; refresh(); return true; }
    if (ev.code === 'Delete') {
      removeKey(table(), action, index);
      changed({ text: `「${KEY_LABELS[action]}」のキーを外しました` });
      return true;
    }
    const name = codeName(ev.code);
    if (!name) { note = { text: 'そのキーは使えません。ほかのキーを押してください', color: GOLD }; refresh(); return true; }
    const { from } = assignKey(table(), action, index, ev.code);
    const left = from && table()[from].length === 0;
    changed(from
      ? { text: `${name} を「${KEY_LABELS[action]}」にしました。「${KEY_LABELS[from]}」からは外れました${left ? '（キーが 1 つも無くなりました）' : ''}`, color: left ? GOLD : UI.text }
      : { text: `${name} を「${KEY_LABELS[action]}」にしました` });
    return true;
  }

  /** キーの札 */
  function chip(action, index, code) {
    const on = waiting?.action === action && waiting.index === index;
    const b = button(on ? 'キーを押す' : code ? codeName(code) ?? code : '足す', () => wait(action, index), { small: true });
    Object.assign(b.style, { minWidth: '46px', borderColor: on ? PINK : UI.btnLine, background: on ? '#5a2550' : code ? UI.btnBg : 'transparent', color: code || on ? '#fff' : UI.dim });
    b.dataset.silent = '';
    b.setAttribute('aria-label', `${KEY_LABELS[action]}：${code ? codeName(code) ?? code : 'キーを足す'}`);
    return b;
  }

  function rowOf(action, label) {
    const codes = table()[action] ?? [];
    const row = el('div', '', { display: 'flex', alignItems: 'center', gap: '6px', minHeight: '34px' });
    row.append(el('div', label, { flex: '1', color: codes.length ? UI.sub : GOLD, fontSize: '14px' }));
    codes.forEach((c, i) => row.append(chip(action, i, c)));
    if (codes.length < KEYS_PER_ACTION) row.append(chip(action, codes.length, null));
    return row;
  }

  function renderKeys() {
    // いまの案内：いつも同じ高さ（押しても、下の並びが動かない）。スクロールしても見える
    const bar = el('div', '', {
      position: 'sticky', top: '-14px', zIndex: '1', display: 'flex', alignItems: 'center', gap: '12px', minHeight: '46px', margin: '-14px -16px 12px', padding: '6px 16px', boxSizing: 'border-box',
      background: 'rgb(24,17,34)', borderBottom: `1px solid ${UI.line}`, fontSize: '14px'
    });
    const text = waiting ? `「${KEY_LABELS[waiting.action]}」に使うキーを押してください` : note?.text ?? 'キーを押すと、変えられます。Esc（ポーズ・閉じる）は変えられません。';
    bar.append(el('div', text, { flex: '1', color: waiting ? '#ffd6ec' : note?.color ?? UI.dim }));
    if (waiting) {
      const { action, index } = waiting;
      if (table()[action]?.[index]) bar.append(button('このキーを外す（Delete）', () => { removeKey(table(), action, index); changed({ text: `「${KEY_LABELS[action]}」のキーを外しました` }); }, { small: true }));
      bar.append(button('やめる（Esc）', () => { waiting = null; refresh(); }, { small: true }));
    } else if (!keysAreDefault(table())) {
      bar.append(button('全部、はじめのキーに戻す', () => { resetKeys(table()); changed({ text: 'はじめのキーに戻しました' }); }, { small: true }));
    }
    body.append(bar);
    const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '0 12px', alignItems: 'start' });
    const [move, act, bound, screen] = KEY_GROUPS.map((g) => {
      const box = card(g.name, { compact: true });
      for (const [action, label] of g.rows) box.append(rowOf(action, label));
      return box;
    });
    const left = el('div');
    const right = el('div');
    left.append(act);
    right.append(move, bound, screen);
    cols.append(left, right);
    body.append(cols);
  }

  return { renderKeys, takeKey, leave: () => { waiting = null; note = null; } };
}
