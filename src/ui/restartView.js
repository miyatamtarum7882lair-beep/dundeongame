// File: src/ui/restartView.js
// 題名からの再出発。戦績を確認してから、前の割り振りを出発点に初期能力を選び直す。
import { el, button, closeButton, fitPanel, uiScaleOf } from './uiKit.js';
import { prepareRestart, innateCost, nextCost } from '../core/restart.js';

const names = { maxMp: '我慢の最大値', maxMana: '魔力の最大値', manaRegen: '魔力の回復／ターン', attack: '攻撃力', defense: '防御力' };
const cyan = '#9fe3ff', pink = '#ffb9dc', sub = '#d9c4e0';
const grid = (columns, gap = '12px') => el('div', '', { display: 'grid', gridTemplateColumns: columns, gap, alignItems: 'center' });
const head = (text, color = pink) => el('strong', text, { color, fontSize: '16px' });
const line = (text) => el('div', text, { color: sub, fontSize: '14px' });
const num = (n) => n.toLocaleString();

export function openRestart({ save, B, titleRoot, onStart }) {
  const { report, start } = prepareRestart(save);
  const draft = { ...save.persistent.innate };
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '950', display: 'grid', placeItems: 'center', background: '#160c1f', color: '#fff0f7', font: `15px ${B.ui.fontFamily}` });
  const panel = el('section', '', { display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px 24px', background: '#29172f', borderRadius: '18px', boxSizing: 'border-box', lineHeight: '1.5' });
  fitPanel(panel, { scale: uiScaleOf(save), w: 780, h: 526 });
  const top = grid('1fr auto');
  const heading = el('strong', '', { fontSize: '22px', color: pink });
  top.append(heading, closeButton(close));
  const body = el('div', '', { flex: '1', minHeight: '0', overflow: 'auto' });
  const foot = grid('auto 1fr auto');
  const msg = el('div', '', { textAlign: 'right', color: pink, fontSize: '14px' });
  panel.append(top, body, foot);
  root.append(panel);
  titleRoot.inert = true;
  document.body.append(root);
  window.addEventListener('keydown', key, true);

  function close() {
    window.removeEventListener('keydown', key, true);
    titleRoot.inert = false;
    root.remove();
  }
  function key(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  }

  function history(page = 0) {
    heading.textContent = '前の遊びの記録';
    const plays = save.persistent.plays;
    const perPage = 7, pages = Math.ceil(plays.length / perPage);
    const rows = grid('1.5fr 1fr 1fr 1fr 1fr', '12px');
    Object.assign(rows.style, { textAlign: 'right', padding: '8px 16px' });
    rows.append(...['日付', 'クリア', '負け', '出会った子', '獲得ポイント'].map(line));
    const end = plays.length - page * perPage;
    for (const play of plays.slice(Math.max(0, end - perPage), end).reverse()) {
      rows.append(el('div', play.date), el('div', play.clears + ' 回'), el('div', play.defeats + ' 回'),
        el('div', play.met + ' 人'), head('+' + num(play.points), cyan));
    }
    body.replaceChildren(rows);
    if (pages > 1) {
      const nav = grid('auto 1fr auto');
      nav.style.textAlign = 'center';
      nav.append(button('新しい記録', () => history(page - 1), { disabled: !page, small: true }), line(`${page + 1} / ${pages}`),
        button('古い記録', () => history(page + 1), { disabled: page + 1 >= pages, small: true }));
      body.append(nav);
    }
    body.scrollTop = 0;
    msg.textContent = '獲得ポイントは精算済みです。';
    foot.replaceChildren(button('戦績に戻る', overview), msg);
  }

  function overview() {
    heading.textContent = 'はじめから';
    const columns = grid('1fr 1fr');
    for (const [t, color, ...items] of [
      ['残るもの', cyan, '余った雪辱ポイント、初期能力、設定', '図鑑、回想、前の遊びの記録'],
      ['消えるもの', pink, 'クリア、勝ち負け、仲間、アイテム', '女の子のウェブ、勇者のウェブの傷、癖']
    ]) {
      const c = el('div', '', { padding: '12px 16px', background: '#3a2340', borderRadius: '10px' });
      c.append(head(t, color), ...items.map(line));
      columns.append(c);
    }
    const rows = grid('1fr auto 130px', '6px 20px');
    Object.assign(rows.style, { padding: '14px 16px', textAlign: 'right' });
    const row = (label, value, score) => rows.append(el('div', label, { textAlign: 'left' }), line(value), el('strong', score, { color: cyan }));
    row('いまの戦績', '雪辱ポイント', num(save.persistent.rp));
    for (const [label, value, points] of report.rows) row(label, value, '+' + num(points));
    row('合計', '戦績 +' + num(report.points), num(report.available));
    body.replaceChildren(columns, rows);
    if (save.persistent.plays.length) body.append(button('前の遊びの記録', () => history(), { small: true }));
    body.scrollTop = 0;
    msg.textContent = '直前の控えは、設定から戻せます。';
    foot.replaceChildren(button('題名に戻る', close), msg, button('初期能力を選ぶ', allocate, { primary: true }));
  }

  function allocate() {
    heading.textContent = 'はじめから　初期能力';
    const balance = el('strong', '', { fontSize: '18px', color: cyan });
    const header = grid('1fr auto');
    header.append(line('吸われない力。次の「はじめから」まで変えられません。'), balance);
    const rows = grid('minmax(148px, 1.5fr) minmax(78px, 1fr) 72px 36px 65px 36px 102px', '12px 8px');
    Object.assign(rows.style, { textAlign: 'center', padding: '18px 2px' });
    rows.append(line('能力'), line(''), line('上乗せ'), line(''), line('段階'), line(''), line('次の 1 段'));
    // 棒の目盛りを固定し、別の能力を買っても長さが変わらないようにする。
    const { first, step: increase } = B.restart.cost;
    const offset = first - increase / 2;
    const max = Math.max(1, Math.floor(increase ? (Math.sqrt(offset ** 2 + 2 * increase * report.budget) - offset) / increase : report.budget / first));
    const controls = [];
    for (const [key, name] of Object.entries(names)) {
      const track = el('div', '', { height: '9px', background: '#49304f', borderRadius: '6px', overflow: 'hidden' });
      const bar = el('div', '', { height: '100%', background: cyan, borderRadius: '6px' });
      track.append(bar);
      const value = head('', cyan), rank = el('strong'), price = line('');
      const step = (symbol, delta) => {
        const b = button(symbol, () => { draft[key] += delta; update(); }, { small: true });
        b.style.padding = '4px';
        b.setAttribute('aria-label', name + (delta > 0 ? 'を上げる' : 'を下げる'));
        return b;
      };
      const minus = step('−', -1), plus = step('＋', 1);
      rows.append(el('div', name, { textAlign: 'left' }), track, value, minus, rank, plus, price);
      controls.push((left) => {
        const n = draft[key], cost = nextCost(n);
        bar.style.width = `${n / max * 100}%`;
        value.textContent = '+' + num(n * B.restart.bonus[key]);
        rank.textContent = num(n);
        price.textContent = num(cost) + ' ポイント';
        minus.disabled = !n;
        plus.disabled = cost > left;
        for (const b of [minus, plus]) { b.style.opacity = b.disabled ? '0.4' : '1'; b.style.cursor = b.disabled ? 'default' : 'pointer'; }
      });
    }
    function update() {
      const left = report.budget - innateCost(draft);
      balance.textContent = `雪辱ポイント　残り ${num(left)}`;
      for (const draw of controls) draw(left);
    }
    const reset = button('前の割り振りに戻す', () => { Object.assign(draft, save.persistent.innate); update(); }, { small: true });
    const subrow = grid('1fr auto');
    subrow.append(line('段階を下げると、使った分が戻ります。'), reset);
    body.replaceChildren(header, rows, subrow);
    body.scrollTop = 0;
    msg.textContent = '今の遊びを終えて、拠点から始めます。';
    const go = button('決定して、はじめから', () => {
      if (!root.isConnected) return;
      try { start(draft); } catch (err) {
        msg.textContent = err.name === 'QuotaExceededError' ? '控えを作れません。空き容量を確かめてください。' : err.message;
        return;
      }
      close();
      onStart();
    }, { primary: true });
    foot.replaceChildren(button('戦績に戻る', overview), msg, go);
    update();
  }
  overview();
}
