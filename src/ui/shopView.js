// File: src/ui/shopView.js
// 行商ちゃんの店。夢の中で勇者の味方をしてくれる、ただひとりの子（お金だけ。値上がりも、誘惑も無い）。
//   品ぞろえ（階ごとに 5 枠：道具 2・回復・永続デバフの解除・スキル）／力を呼び戻す（吸われたレベルの半分）／買い戻し（盗まれた物）
// 一枚絵は public/assets/portraits/merchant.(png|jpg|webp)。無ければ仮の絵を描く。
import { ENEMIES, ENEMIES_BY_ID } from '../data/enemies.js';
import { el, button, fitPanel, uiScaleOf } from './uiKit.js';
import { ITEMS } from '../data/shopCatalog.js';
import { corruptionState } from '../data/corruption.js';
import { lootName, gearBuyBackBase } from '../battle/combatFence.js';

const PINK = '#ff4fa3';
const GOLD = '#ffd36b';

// 行商ちゃん：丁寧で柔らかい接客口調。勇者の味方で、夢から抜け出すのを応援してくれる
const GREETINGS = [
  'いらっしゃいませ♪ 勇者さま、ご無事でなによりです。',
  'この夢の中で、勇者さまの味方は私だけですから……しっかり支えますね。',
  '少しお疲れのご様子ですね。無理はなさらないでくださいね？',
  '吸われてしまった力も、少しなら呼び戻せますよ。',
  '甘い匂いに負けないで……出口は、きっとこの先です。',
  'どんなに夢が深くなっても、私はここで待っていますからね。'
];

export function openShop({ save, B, eco, loadPortrait, playSe, onClose, fake = null }) {
  const p = save.persistent;
  let tab = 'stock';
  let line = fake ? 'いらっしゃいませ♪ ……今日は、とくべつに、うんとお安くしておくのじゃ……です♡' : GREETINGS[Math.floor(Math.random() * GREETINGS.length)];

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '950', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at 30% 50%, rgba(80,40,30,.85), rgba(10,6,12,.95))'
  });
  const panel = el('div', '', {
    display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gridTemplateRows: 'minmax(0, 1fr)',
    background: 'rgba(24,14,22,.95)', border: `1px solid ${GOLD}88`, borderRadius: '16px', overflow: 'hidden', boxShadow: '0 18px 60px rgba(0,0,0,.6)'
  });
  fitPanel(panel, { scale: uiScaleOf(save), w: 1060, h: 690 });
  const left = el('div', '', { position: 'relative', background: 'linear-gradient(180deg, #3a1f2b, #160c14)', overflow: 'hidden', minHeight: '0' });
  const art = el('canvas', '', { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', objectFit: 'cover' });
  art.width = 340;
  art.height = 690;
  const bubble = el('div', '', {
    position: 'absolute', left: '12px', right: '12px', bottom: '14px', padding: '12px 14px', borderRadius: '14px', fontWeight: 'bold', lineHeight: '1.5',
    background: 'rgba(30,6,30,.88)', border: `2px solid ${PINK}`, boxShadow: `0 0 18px ${PINK}55`, fontSize: '15px'
  });
  left.append(art, bubble);
  const right = el('div', '', { display: 'flex', flexDirection: 'column', minWidth: '0' });
  const head = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', padding: '12px 14px', borderBottom: '1px solid #59435e' });
  const body = el('div', '', { flex: '1', overflow: 'auto', padding: '12px 14px' });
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

  const cost = (gold) => `${gold} G`;

  function afterPay(res, okLine) {
    if (!res.ok) {
      say(res.message === 'お金が足りない' ? 'ごめんなさい、お金が少し足りないみたいです……床に落ちているお金も、拾ってみてくださいね' : res.message);
      playSe('choiceWarning');
      render();
      return false;
    }
    say(okLine);
    playSe('coinTribute');
    render();
    return true;
  }

  function renderHead() {
    head.replaceChildren();
    const hs = save.currentRun.hero;
    head.append(el('div', `所持金 ${save.currentRun.gold} G`, { color: GOLD, fontWeight: 'bold' }));
    head.append(el('div', `Lv${hs.level}  EXP ${hs.exp}`, { color: '#c08bff', fontWeight: 'bold' }));
    head.append(el('div', '', { flex: '1' }));
    head.append(button('店を出る（Esc）', close));
    const tabs = el('div', '', { display: 'flex', gap: '6px', width: '100%', marginTop: '6px', flexWrap: 'wrap' });
    for (const [id, label] of fake ? [['stock', '大安売り']] : [['stock', '品ぞろえ'], ['back', '買い戻し']]) {
      tabs.append(button(label, () => { tab = id; render(); }, { primary: tab === id }));
    }
    head.append(tabs);
  }

  function row(name, desc, priceText, action, extra = null) {
    const r = el('div', '', {
      display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '10px', alignItems: 'center', padding: '8px 10px', marginBottom: '6px',
      borderRadius: '10px', background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,190,225,.18)'
    });
    const info = el('div');
    info.append(el('div', name, { fontWeight: 'bold' }), el('div', desc, { fontSize: '12px', color: '#cbbbd0' }));
    if (extra) info.append(extra);
    r.append(info, el('div', priceText, { color: GOLD, fontWeight: 'bold', whiteSpace: 'nowrap' }), action);
    body.append(r);
  }

  function render() {
    renderHead();
    bubble.textContent = `「${line}」`;
    body.replaceChildren();
    if (fake) {
      // 行商ちゃん？（化け狐）：どれも格安。買うと……
      body.append(el('div', '本日かぎりの大安売り。どれも、ふだんでは考えられないお値段です♡', { fontSize: '12px', color: '#ffe3f2', marginBottom: '8px' }));
      fake.offers().forEach((o, i) => {
        row(`${o.icon} ${o.name}（レリック）`, o.desc, cost(o.price), button('買う', () => {
          const res = fake.buy(i);
          if (!res.ok) { afterPay(res, ''); return; }
          playSe('coinTribute');
          close();
        }, { primary: true }));
      });
      return;
    }
    if (tab === 'stock') {
      // 力を呼び戻す：この冒険で吸われたレベルの半分（階ごとに 1 回）
      const r = eco.restoreInfo();
      const act = r.used ? el('div', 'この階では済み', { color: '#887', fontWeight: 'bold' })
        : r.n <= 0 ? el('div', '吸われていない', { color: '#887', fontWeight: 'bold' })
          : button('お願いする', () => afterPay(eco.restoreLevels(), `はい、ぎゅっ……♪ 吸われた力、${r.n} レベルぶん呼び戻しましたよ`), { primary: true, color: GOLD });
      row(`▲ 力を呼び戻す（+${r.n} レベル）`, `この冒険で吸われたレベル（${r.lost}）のうち ${r.n} レベルを戻してもらう。この階で 1 回だけ`, r.used || r.n <= 0 ? '—' : cost(r.price), act);
      body.append(el('div', '今日の品ぞろえは、この 5 つだけ。売り切れたら、この階ではおしまい', { fontSize: '12px', color: '#ffe3f2', marginBottom: '8px' }));
      eco.merchantStock().forEach((slot, i) => {
        const info = eco.stockInfo(slot);
        const own = slot.kind === 'item' ? `（所持 ${p.consumables[slot.id] ?? 0}）` : '';
        const act = slot.sold
          ? el('div', '売り切れ', { color: '#887', fontWeight: 'bold' })
          : button('買う', () => afterPay(eco.buyStock(i), slot.kind === 'skill' ? '勇者さまなら、きっとすぐ使いこなせますよ♪' : slot.kind === 'heal' ? 'はい、ゆっくり息をして……少し、楽になりましたか？' : `はい、『ちゃり～ん……♡』 お買い上げありがとうございます♪`), { primary: true });
        row(`${info.icon} ${info.name}${own}`, info.desc, slot.sold ? '—' : cost(eco.price(slot.base)), act);
      });
    } else if (tab === 'back') {
      const gear = save.currentRun.fencedGear ?? [];
      if (!p.stolenItems.length && !gear.length) body.append(el('div', '盗まれた物は無い', { color: '#cbbbd0' }));
      // 盗品として持ち込まれた装備（この冒険だけ）
      gear.forEach((g, i) => {
        const kind = { weapon: '武器', armor: '防具', relic: 'レリック' }[g.kind] ?? '';
        row(`【${kind}】${lootName(g)}`, `${ENEMIES_BY_ID[g.raceId]?.name ?? 'シーフ'}が売りに来た、勇者さまの装備`, cost(eco.price(gearBuyBackBase(B, g))),
          button('買い戻す', () => afterPay(eco.buyBackGear(i), 'ちゃんと、とっておきましたから……どうぞ、お持ちください'), { primary: true }));
      });
      p.stolenItems.forEach((st, i) => {
        const it = ITEMS[st.id];
        row(it.name, `${ENEMIES_BY_ID[st.raceId]?.name ?? ''}に盗まれた物。どこかで手に入れてきたみたい`, cost(eco.price(it.price * B.merchant.buyBackMul * (st.priceMul ?? 1))),
          button('買い戻す', () => afterPay(eco.buyBack(i), 'あの子たちから取り返しておきました。どうぞ、お持ちください♪'), { primary: true }));
      });
    }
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
    onClose?.();
  }
  say(line);
  render();
  document.body.append(root);
  playSe('shopBell');
  return { close, isOpen: () => !closed };
}
