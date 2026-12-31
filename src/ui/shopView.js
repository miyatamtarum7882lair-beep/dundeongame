// File: src/ui/shopView.js
// 行商ちゃんの店。夢の中で勇者の味方をしてくれる、ただひとりの子（お金だけ。値上がりも、誘惑も無い）。
//   品ぞろえ（階ごとに 5 枠：道具 2・回復・永続デバフの解除・スキル）／レベルを戻す（吸われたレベルの半分）
// 一枚絵は public/assets/portraits/merchant.(png|jpg|webp)。無ければ仮の絵を描く。
import { el, button, closeButton, fitPanel, uiScaleOf, UI } from './uiKit.js';
import { pickLine } from '../core/util.js';

const PINK = '#ff4fa3';
const GOLD = '#ffd36b';

// 行商ちゃん：丁寧で柔らかい接客口調。勇者の味方で、夢から抜け出すのを応援してくれる
const GREETINGS = [
  'いらっしゃいませ♪ 勇者さま、ご無事でなによりです。',
  'この夢の中で、勇者さまの味方は私だけですから……しっかり支えますね。',
  '少しお疲れのご様子ですね。無理はなさらないでくださいね？',
  '吸われてしまったレベルも、少しなら戻してさしあげますね。',
  '甘い匂いに負けないで……出口は、きっとこの先です。',
  'どんなに夢が深くなっても、私はここで待っていますからね。'
];

export function openShop({ save, B, eco, loadPortrait, playSe, onClose, fake = null }) {
  const p = save.persistent;
  let line = fake ? 'いらっしゃいませ♪ ……今日は、とくべつに、うんとお安くしておくのじゃ……です♡' : pickLine(GREETINGS);

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '950', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at 30% 50%, rgba(80,40,30,.85), rgba(10,6,12,.95))'
  });
  const panel = el('div', '', {
    display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gridTemplateRows: 'minmax(0, 1fr)',
    background: 'rgba(24,14,22,.96)', border: `1px solid ${GOLD}66`, borderRadius: '16px', overflow: 'hidden'
  });
  fitPanel(panel, { scale: uiScaleOf(save), w: 1060, h: 690 });
  const left = el('div', '', { position: 'relative', background: '#26141d', overflow: 'hidden', minHeight: '0' });
  const art = el('canvas', '', { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', objectFit: 'cover' });
  art.width = 340;
  art.height = 690;
  const bubble = el('div', '', {
    position: 'absolute', left: '12px', right: '12px', bottom: '14px', padding: '12px 14px', borderRadius: '14px', fontWeight: 'bold', lineHeight: '1.5',
    background: 'rgba(30,6,30,.9)', border: `1px solid ${PINK}`, fontSize: '15px'
  });
  left.append(art, bubble);
  const right = el('div', '', { display: 'flex', flexDirection: 'column', minWidth: '0' });
  const head = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #59435e' });
  const body = el('div', '', { flex: '1', overflow: 'auto', padding: '14px 16px' });
  right.append(head, body);
  panel.append(left, right);
  root.append(panel);

  // 仮の一枚絵（本物の絵が来たら差し替わる）
  function drawPlaceholder() {
    const g = art.getContext('2d');
    g.clearRect(0, 0, art.width, art.height);
    const grad = g.createRadialGradient(170, 260, 20, 170, 260, 240);
    grad.addColorStop(0, '#ff9fd0');
    grad.addColorStop(1, '#3a1f2b');
    g.fillStyle = grad;
    g.fillRect(0, 0, art.width, art.height);
    g.fillStyle = 'rgba(40,10,30,.85)';
    g.beginPath();
    g.arc(170, 200, 62, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(170, 420, 120, 170, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffe3f2';
    g.font = `bold 22px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.fillText('行商ちゃん', 170, 80);
    g.font = `13px ${B.ui.fontFamily}`;
    g.fillText('（一枚絵は準備中）', 170, 104);
  }
  drawPlaceholder();
  void loadPortrait('gyousyoumaid').then((img) => {
    if (!img) return;
    const g = art.getContext('2d');
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const s = Math.max(art.width / iw, art.height / ih);
    g.clearRect(0, 0, art.width, art.height);
    g.drawImage(img, (art.width - iw * s) / 2, 0, iw * s, ih * s);
  }).catch(() => {});

  const say = (text) => {
    line = text;
    bubble.textContent = `「${line}」`;
  };

  let bought = false;   // 店を開いてから、何か買った・お願いした（閉じたときの引き止め。ui/merchantPlea.js）
  const cost = (gold) => `${gold} G`;

  function afterPay(res, okLine) {
    if (!res.ok) {
      say(res.message === 'お金が足りない' ? 'ごめんなさい、お金が少し足りないみたいです……床に落ちているお金も、拾ってみてくださいね' : res.message);
      playSe('choiceWarning');
      render();
      return false;
    }
    bought = true;
    say(okLine);
    playSe('coinTribute');
    render();
    return true;
  }

  function renderHead() {
    head.replaceChildren();
    head.append(el('div', `所持金 ${save.currentRun.gold} G`, { color: GOLD, fontWeight: 'bold', fontSize: '18px' }), el('div', '', { flex: '1' }), closeButton(close, '店を出る'));
  }

  function row(name, desc, priceText, action) {
    const r = el('div', '', {
      display: 'grid', gridTemplateColumns: '1fr auto 104px', gap: '14px', alignItems: 'center', padding: '7px 12px', marginBottom: '5px',
      borderRadius: '10px', background: 'rgba(255,255,255,.05)'
    });
    const info = el('div');
    info.append(el('div', name, { fontWeight: 'bold' }), el('div', desc, { fontSize: '13px', color: '#cbbbd0', lineHeight: '1.5' }));
    r.append(info, el('div', priceText, { color: GOLD, fontWeight: 'bold', whiteSpace: 'nowrap' }), action);
    Object.assign(action.style, { justifySelf: 'stretch', textAlign: 'center' });
    body.append(r);
  }

  function render() {
    renderHead();
    bubble.textContent = `「${line}」`;
    body.replaceChildren();
    const done = (text) => el('div', text, { color: '#a596b0', fontSize: '13px' });
    body.append(el('div', fake ? '大安売り' : '品ぞろえ', { fontSize: '16px', fontWeight: 'bold', color: UI.head, marginBottom: '8px' }));
    eco.merchantStock().forEach((slot, i) => {
      const info = eco.stockInfo(slot);
      const own = slot.kind === 'item' ? `（所持 ${p.consumables[slot.id] ?? 0}）` : '';
      const act = slot.sold
        ? done('売り切れ')
        : slot.kind === 'item' && eco.itemFull(slot.id) ? done('入手済み')
        : button('買う', () => afterPay(eco.buyStock(i), slot.kind === 'skill' ? '勇者さまなら、きっとすぐ使いこなせますよ♪' : slot.kind === 'heal' ? 'はい、ゆっくり息をして……少し、楽になりましたか？' : `はい、『ちゃり～ん……♡』 お買い上げありがとうございます♪`), { small: true });
      row(`${info.icon} ${info.name}${own}`, info.desc, slot.sold ? '' : cost(eco.price(slot.base)), act);
    });
    // レベルを戻す：この冒険で吸われたレベルの半分（階ごとに 1 回）
    const r = eco.restoreInfo();
    body.append(el('div', 'お願い', { fontSize: '16px', fontWeight: 'bold', color: UI.head, margin: '14px 0 8px' }));
    row('レベルを戻してもらう', `${r.n > 0 && !r.used ? `吸われた ${r.lost} レベルのうち、${r.n} 戻る` : '吸われたレベルが、少し戻る'}（1 階で 1 回）`, r.used || r.n <= 0 ? '' : cost(r.price),
      r.used ? done('この階では済み') : r.n <= 0 ? done('吸われていない')
        : button('お願いする', () => afterPay(eco.restoreLevels(), `はい、ぎゅっ……♪ 吸われたレベル、${r.n} つぶん戻しましたよ`), { small: true }));
  }

  function onKey(ev) {
    ev.stopPropagation();
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
    }
  }
  window.addEventListener('keydown', onKey, true);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.({ bought, affordable: eco.canBuyAny() });
  }
  say(line);
  render();
  document.body.append(root);
  playSe('shopBell');
  return { close, isOpen: () => !closed };
}
