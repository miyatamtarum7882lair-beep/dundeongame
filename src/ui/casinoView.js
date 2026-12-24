// File: src/ui/casinoView.js
// カジノの台の画面（2026-11-28。battle/casino.js）。スロット・ルーレット・ハイ＆ロー。開いているあいだ、時間は止まる（main.js）
//   スロット：リールはリアルタイムで回り、「止める」（またはスペース）で 1 つずつ止める。2 つそろうと「リーチ！」で 3 つ目がゆっくりに
//   ルーレット：その階にいる子の色に賭ける。玉はリアルタイムで回って、だんだん遅くなって止まる
//   ハイ＆ロー：バニーのディーラーと 1 対 1。勝つたびに賭けが倍。やめるには「もう一回だけ♡」を断る
import { el, button, fitPanel, uiScaleOf } from './uiKit.js';
import { GIRL_NAMES } from '../data/girlLooks.js';
import {
  SYMBOL_LOOK, casinoState, buyChips, placeBet, settleSlot, rouletteSectors, settleRoulette,
  drawCard, highLow, loseHighLow, collectHighLow, leaveTable
} from '../battle/casino.js';
import { pick } from '../core/util.js';

const GOLD = '#ffd36b';
const PINK = '#ff4fa3';
const DEALER = {
  hello: ['いらっしゃいませ、お客さま。……ひと勝負、いかがです？', '今夜は、ついていらっしゃいますよ？', 'チップは、お金でも……経験値でも、結構ですよ♡'],
  reach: ['あら……リーチ、ですね♡', 'そろうかしら？ ……どきどきしますね'],
  win: ['あら、お強い', 'おめでとうございます♡ ……もう一回、いかが？', 'ふふ、ついていらっしゃる'],
  lose: ['あら、また負け♡ ……お支払いは、あちらの子に', '残念でした。……もう一回だけ、ね？', 'ハウスの勝ちです♡'],
  more: ['もう一回だけ♡ ……ね？', 'ここでやめるなんて、もったいないですよ？', '勝ってるうちに、やめられます？'],
  debt: ['チップが無くても……ツケで遊べますよ♡', 'お支払いは、あとで結構です。……あとで、ね？']
};
const SECTOR_COLORS = ['#ff4f9a', '#ffb347', '#9b6bff', '#33ccaa', '#4f9bff', '#ff6f6f', '#e0c040', '#c058d0'];

/**
 * @param {{ save, B, combat, table: 'slot'|'roulette'|'highLow', roster: string[], playSe: (id) => void, onClose: () => void }} o
 */
export function openCasino({ save, B, combat, table = 'slot', roster = [], playSe = () => {}, onClose }) {
  const c = combat;
  let tab = table;
  let bet = B.casino.bets[0];
  let line = pick(DEALER.hello);
  let raf = 0;
  let closed = false;

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '950', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at 50% 30%, rgba(90,20,60,.88), rgba(8,4,12,.96))'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '10px', padding: '16px 18px',
    background: 'rgba(24,10,22,.96)', border: `2px solid ${GOLD}aa`, borderRadius: '18px', boxShadow: `0 0 40px ${PINK}55`
  });
  fitPanel(panel, { scale: uiScaleOf(save), w: 980, h: 700 });
  root.append(panel);
  document.body.append(root);

  const head = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' });
  const status = el('div', '', { flex: '1', fontWeight: 'bold', color: GOLD, fontSize: '15px' });
  const bubble = el('div', '', { padding: '10px 14px', borderRadius: '12px', background: 'rgba(40,8,30,.9)', border: `1px solid ${PINK}`, fontWeight: 'bold', minHeight: '1.4em' });
  const body = el('div', '', { flex: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', minHeight: '0' });
  const foot = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' });
  panel.append(head, bubble, body, foot);

  function say(t) { line = t; bubble.textContent = `カジノのバニー「${line}」`; }
  function refreshStatus() {
    const st = casinoState(c);
    status.textContent = `チップ ${st.chips} 枚${st.debt ? `　ツケ ${st.debt} 枚` : ''}　所持金 ${save.currentRun.gold ?? 0}G　我慢 ${c.hs.mp}/${c.hs.maxMp}　Lv${c.hs.level}`;
  }
  function header() {
    head.replaceChildren();
    for (const [id, label] of [['slot', '♥ スロット'], ['roulette', '◎ ルーレット'], ['highLow', '♠ ハイ＆ロー']]) {
      head.append(button(label, () => { if (!busy()) { tab = id; render(); } }, { small: true, primary: tab === id }));
    }
    head.append(status);
  }
  function footer() {
    foot.replaceChildren();
    const buy = el('div', '', { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' });
    buy.append(el('span', 'チップを買う：', { fontSize: '13px', color: '#cbbbd0' }));
    buy.append(button(`10 枚（${10 * B.casino.chipGold}G）`, () => { const r = buyChips(c, 'gold', 10); say(r.ok ? pick(DEALER.hello) : r.message); refreshStatus(); playSe('coinTribute'); }, { small: true }));
    buy.append(button(`経験値で ${B.casino.expChips} 枚（1 レベル）`, () => { const r = buyChips(c, 'exp', B.casino.expChips); say(r.ok ? 'ふふ……経験値、たしかに頂きました♡' : r.message); refreshStatus(); playSe('expLeak'); }, { small: true, color: PINK }));
    const bets = el('div', '', { display: 'flex', gap: '6px', alignItems: 'center' });
    bets.append(el('span', '賭け：', { fontSize: '13px', color: '#cbbbd0' }));
    for (const b of B.casino.bets) bets.append(button(`${b} 枚`, () => { if (!busy()) { bet = b; footer(); } }, { small: true, primary: bet === b }));
    foot.append(buy, bets, button('台を離れる', close, { small: true }));
  }

  /** 賭ける（チップが足りなければツケ。ツケも満ちていれば、賭けられない） */
  function stake() {
    const st = casinoState(c);
    const wasDebt = st.chips < bet;
    if (!placeBet(c, bet)) { say('ツケが、もういっぱいですよ？ ……お支払いを、先に♡'); return false; }
    if (wasDebt) say(pick(DEALER.debt));
    refreshStatus();
    return true;
  }

  // ---------- スロット ----------
  const slot = { reels: [0, 0, 0].map(() => ({ pos: Math.random() * 12, speed: 0, stopped: true, sym: null })), running: false, reach: false, result: null };
  function slotView() {
    const cv = el('canvas', '', { width: '600px', height: '260px', borderRadius: '14px', background: '#14060f', border: `2px solid ${GOLD}` });
    cv.width = 600;
    cv.height = 260;
    const ctrl = el('div', '', { display: 'flex', gap: '10px' });
    const spinB = button('回す', () => {
      if (slot.running || !stake()) return;
      slot.running = true;
      slot.reach = false;
      slot.result = null;
      for (const r of slot.reels) { r.stopped = false; r.speed = B.casino.slot.spinPerSec * (0.85 + Math.random() * 0.3); r.sym = null; }
      playSe('suctionSwell');
    }, { primary: true });
    const stopB = button('止める（スペース）', stopNext);
    ctrl.append(spinB, stopB);
    body.append(cv, ctrl, el('div', 'そろった絵柄（チャームポイント）に応じて払い戻し。ハートが 3 つでジャックポット（チップ ×30 ＋ 宝箱）。そろわないと、真ん中の絵柄の子に責められる', { fontSize: '12px', color: '#cbbbd0', maxWidth: '600px', textAlign: 'center' }));
    slot.cv = cv;
  }
  function stopNext() {
    if (!slot.running) return;
    const r = slot.reels.find((x) => !x.stopped);
    if (!r) return;
    r.stopped = true;
    const strip = B.casino.slot.strip;
    r.pos = Math.round(r.pos) % strip.length;
    r.sym = strip[r.pos];
    playSe('heartPop');
    const st = slot.reels.filter((x) => x.stopped);
    // リーチ：2 つ止まって、そろっている → 3 つ目がゆっくりに
    if (st.length === 2 && st[0].sym === st[1].sym) {
      slot.reach = true;
      slot.reels[2].speed *= 0.35;
      say(pick(DEALER.reach));
      playSe('warning');
    }
    if (st.length === 3) {
      slot.running = false;
      const res = settleSlot(c, slot.reels.map((x) => x.sym), bet);
      slot.result = res;
      say(res.win > 0 ? pick(DEALER.win) : pick(DEALER.lose));
      playSe(res.kind === 'jackpot' ? 'skillEvolve' : res.win > 0 ? 'coinTribute' : 'expLeak');
      refreshStatus();
    }
  }
  function drawSlot(dt) {
    const g = slot.cv?.getContext('2d');
    if (!g) return;
    const strip = B.casino.slot.strip;
    g.clearRect(0, 0, 600, 260);
    slot.reels.forEach((r, i) => {
      if (!r.stopped) r.pos = (r.pos + r.speed * dt) % strip.length;
      const x = 40 + i * 180;
      g.fillStyle = slot.reach && i === 2 && !r.stopped ? `rgba(255,45,134,${(0.25 + 0.2 * Math.sin(performance.now() / 80)).toFixed(3)})` : '#2a0c20';
      g.fillRect(x, 30, 160, 200);
      g.strokeStyle = GOLD;
      g.lineWidth = 3;
      g.strokeRect(x, 30, 160, 200);
      // 3 つの絵柄（上・真ん中・下）
      for (let k = -1; k <= 1; k++) {
        const idx = Math.floor(r.pos) + k;
        const frac = r.stopped ? 0 : r.pos - Math.floor(r.pos);
        const sym = strip[((idx % strip.length) + strip.length) % strip.length];
        const L = SYMBOL_LOOK[sym];
        const y = 130 + (k - frac) * 66;
        if (y < 40 || y > 220) continue;
        g.globalAlpha = k === 0 ? 1 : 0.45;
        g.fillStyle = L.color;
        g.font = 'bold 50px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(sym === 'heart' ? '♥' : L.label, x + 80, y);
        g.globalAlpha = 1;
      }
    });
    g.strokeStyle = PINK;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(30, 130);
    g.lineTo(570, 130);
    g.stroke();
    if (slot.reach && slot.running) {
      g.fillStyle = '#fff6c8';
      g.font = 'bold 30px sans-serif';
      g.textAlign = 'center';
      g.fillText('リーチ！', 300, 22);
    }
    if (slot.result) {
      g.fillStyle = slot.result.win > 0 ? GOLD : '#ff9fd0';
      g.font = 'bold 22px sans-serif';
      g.textAlign = 'center';
      g.fillText(slot.result.kind === 'jackpot' ? `ジャックポット！ +${slot.result.win}` : slot.result.win > 0 ? `+${slot.result.win} 枚` : `ハズレ……我慢 -${slot.result.lose ?? 0}`, 300, 252);
    }
  }

  // ---------- ルーレット ----------
  const wheel = { sectors: [], pickId: null, angle: 0, speed: 0, spinning: false, t: 0, result: null };
  function rouletteView() {
    wheel.sectors = rouletteSectors(c, roster);
    wheel.pickId ??= wheel.sectors[0];
    const cv = el('canvas', '', { width: '320px', height: '320px' });
    cv.width = 320;
    cv.height = 320;
    const picks = el('div', '', { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '620px' });
    for (const id of wheel.sectors) {
      picks.append(button(GIRL_NAMES[id] ?? id, () => { if (!wheel.spinning) { wheel.pickId = id; render(); } }, { small: true, primary: wheel.pickId === id, color: SECTOR_COLORS[wheel.sectors.indexOf(id) % SECTOR_COLORS.length] }));
    }
    const spinB = button('回す', () => {
      if (wheel.spinning || !stake()) return;
      wheel.spinning = true;
      wheel.t = 0;
      wheel.result = null;
      wheel.speed = 14 + Math.random() * 6;
      playSe('suctionSwell');
    }, { primary: true });
    body.append(cv, picks, spinB, el('div', `賭けた子の色に止まれば、チップ ×${(wheel.sectors.length * B.casino.roulette.payRate).toFixed(1)}。外れると、止まった色の子が取り立てに来る`, { fontSize: '12px', color: '#cbbbd0' }));
    wheel.cv = cv;
  }
  function drawWheel(dt) {
    const g = wheel.cv?.getContext('2d');
    if (!g) return;
    const n = Math.max(1, wheel.sectors.length);
    if (wheel.spinning) {
      wheel.t += dt;
      wheel.angle += wheel.speed * dt;
      wheel.speed = Math.max(0, wheel.speed * Math.pow(0.45, dt));   // だんだん遅く
      if (wheel.speed < 0.25 || wheel.t > B.casino.roulette.spinSec + 3) {
        wheel.spinning = false;
        // 針は上（-π/2）：盤の上で、針の下にある角度 = -π/2 - 回った角度
        const a = (((-Math.PI / 2 - wheel.angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const landed = wheel.sectors[Math.floor(a / (Math.PI * 2 / n)) % n];
        const res = settleRoulette(c, wheel.pickId, landed, n, bet);
        wheel.result = { landed, ...res };
        say(res.win > 0 ? pick(DEALER.win) : `あら……${GIRL_NAMES[landed] ?? landed}の色。取り立てに行きますね♡`);
        playSe(res.win > 0 ? 'coinTribute' : 'expLeak');
        refreshStatus();
      }
    }
    g.clearRect(0, 0, 320, 320);
    g.save();
    g.translate(160, 160);
    g.rotate(wheel.angle);
    wheel.sectors.forEach((id, i) => {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      g.fillStyle = SECTOR_COLORS[i % SECTOR_COLORS.length];   // 子のテーマ色はピンクばかりなので、見分けやすい色で塗り、名前の頭の字を書く
      g.globalAlpha = id === wheel.pickId ? 1 : 0.7;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 140, a0, a1);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = id === wheel.pickId ? '#ffffff' : '#2a0c20';
      g.lineWidth = id === wheel.pickId ? 5 : 3;
      g.stroke();
      const mid = (a0 + a1) / 2;
      g.save();
      g.rotate(mid);
      g.fillStyle = '#ffffff';
      g.font = 'bold 20px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText((GIRL_NAMES[id] ?? id).slice(0, 2), 92, 0);
      g.restore();
    });
    g.restore();
    // 針（上）
    g.fillStyle = GOLD;
    g.beginPath();
    g.moveTo(160, 28);
    g.lineTo(148, 4);
    g.lineTo(172, 4);
    g.closePath();
    g.fill();
    if (wheel.result) {
      g.fillStyle = wheel.result.win > 0 ? GOLD : '#ff9fd0';
      g.font = 'bold 18px sans-serif';
      g.textAlign = 'center';
      g.fillText(wheel.result.win > 0 ? `当たり！ +${wheel.result.win} 枚` : `${GIRL_NAMES[wheel.result.landed] ?? ''}：我慢 -${wheel.result.lose ?? 0}`, 160, 316);
    }
  }

  // ---------- ハイ＆ロー ----------
  const hl = { cur: drawCard(), pot: 0, rounds: 0, playing: false, last: null };
  const CARD = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  function highLowView() {
    const box = el('div', '', { display: 'flex', gap: '24px', alignItems: 'center' });
    const card = (v, dim) => el('div', CARD[v] ?? '?', { width: '110px', height: '160px', borderRadius: '12px', display: 'grid', placeItems: 'center', fontSize: '56px', fontWeight: 'bold', background: dim ? '#3a2030' : '#fff6f9', color: dim ? '#8a6a7e' : '#c2186b', border: `3px solid ${GOLD}` });
    // 前のカード（うすく）→ 勝ち・負け → いまのカード
    if (hl.last) box.append(card(hl.last.prev, true), el('div', hl.last.win ? '→ 勝ち →' : '→ 負け →', { fontSize: '22px', fontWeight: 'bold', color: hl.last.win ? GOLD : '#ff9fd0' }));
    box.append(card(hl.cur, false));
    body.append(box, el('div', hl.playing ? `いまの賭け：${hl.pot} 枚（勝つたびに倍。${hl.rounds} 回目）` : '次のカードが、いまより上か下か。同じ数はハウスの勝ち', { fontSize: '14px', color: '#fff0f7' }));
    const ctrl = el('div', '', { display: 'flex', gap: '10px' });
    const guess = (g) => {
      if (!hl.playing) {
        if (!stake()) return;
        hl.playing = true;
        hl.pot = bet;
        hl.rounds = 0;
      }
      const r = highLow(hl.cur, g);
      hl.last = { ...r, prev: hl.cur };
      hl.rounds += 1;
      hl.cur = r.next;
      if (r.win) {
        hl.pot *= 2;
        say(hl.rounds >= B.casino.highLow.maxRounds ? 'まあ……ここまで勝つなんて。今夜は、ここまでです' : pick(DEALER.more));
        playSe('coinTribute');
        if (hl.rounds >= B.casino.highLow.maxRounds) { collectHighLow(c, hl.pot); hl.playing = false; hl.pot = 0; }
      } else {
        const p = loseHighLow(c, hl.pot, bet);
        say(`${pick(DEALER.lose)}（我慢 -${p.lose}）`);
        playSe('expLeak');
        hl.playing = false;
        hl.pot = 0;
      }
      refreshStatus();
      render();
    };
    ctrl.append(button('ハイ（上）', () => guess('high'), { primary: true }), button('ロー（下）', () => guess('low'), { primary: true }));
    if (hl.playing) {
      // やめるには「もう一回だけ♡」を断る
      ctrl.append(button(`断って、やめる（${hl.pot} 枚もらう）`, () => {
        collectHighLow(c, hl.pot);
        say('あら、賢明ですこと。……また、いらしてくださいね');
        hl.playing = false;
        hl.pot = 0;
        refreshStatus();
        render();
      }, { color: '#9fe3ff' }));
    }
    body.append(ctrl);
  }

  const busy = () => slot.running || wheel.spinning;

  function render() {
    header();
    body.replaceChildren();
    slot.cv = null;
    wheel.cv = null;
    if (tab === 'slot') slotView();
    else if (tab === 'roulette') rouletteView();
    else highLowView();
    footer();
    say(line);
    refreshStatus();
  }

  let last = performance.now();
  function loop(now) {
    if (closed) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (tab === 'slot') drawSlot(dt);
    if (tab === 'roulette') drawWheel(dt);
    raf = requestAnimationFrame(loop);
  }

  function onKey(ev) {
    if (ev.code === 'Space' && tab === 'slot') { ev.preventDefault(); stopNext(); }
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); if (!busy()) close(); }   // ゲームの操作まで届くと、閉じたあとに、ポーズが開いてしまう
  }

  function close() {
    if (closed || busy()) return;
    if (hl.playing) { collectHighLow(c, hl.pot); hl.playing = false; }
    closed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    const out = leaveTable(c);
    root.remove();
    onClose?.(out);
  }

  window.addEventListener('keydown', onKey, true);
  render();
  raf = requestAnimationFrame(loop);
  return { isOpen: () => !closed, close };
}
