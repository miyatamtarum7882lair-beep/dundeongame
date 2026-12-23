// File: src/ui/begTools.js
// 深呼吸とおねだり（2026-12-23 main.js から切り出し。動きは変えていない）：
//   tryBreath：深呼吸（battle/combatBreath.js）／begReady：おねだりできるか／openBegView：おねだりの画面（battle/combatLimit.js）
//   ボタン（begBtn）と B キーも、ここでつなぐ。画面を開いているか（begView）は、この中だけの状態
//   テスト：tools/test-beg-tools.mjs
import { BEG_OPEN, BEG_THINK } from '../battle/combatLimit.js';

/**
 * @param {object} o main.js の部品。isTitleActive()・atBase()・canExplore()：いまの場面（main.js の状態なので、関数で受け取る）
 */
export function createBegTools({ B, clock, combat, exploration, audio, input, floatLog, timeMode, inputGate, aim, recapView, begBtn, isTitleActive, atBase, canExplore }) {
  let begView = null;   // 開いているおねだりの画面（1 つだけ）

  /**
   * 深呼吸（2026-12-09。battle/combatBreath.js）：ターンを使わない。主人公の番（敵の番・演出・イベントの最中ではない）か、拘束の最中だけ
   *   使えないときは、理由を出す
   */
  function tryBreath() {
    if (isTitleActive() || clock.paused || atBase() || recapView.active() || begView || !combat.breathKnown?.()) return false;
    const fail = (why) => { floatLog.push({ text: why, color: 'white', mark: '✦', key: 'magicFail' }); return false; };
    if (combat.bound) {
      if (timeMode.mode !== 'BOUND') return fail('今は使えない');
    } else if (!canExplore() || !inputGate.canAct() || exploration.phaseBusy?.() || exploration.enemyPhase || aim.active() || combat.choice || combat.encore) {
      return fail('今は使えない（自分の番に）');
    }
    const why = combat.heroBreath();
    if (why) return fail(why);
    return true;
  }

  /** おねだりできるか（ボタンを出すか） */
  function begReady() {
    if (isTitleActive() || clock.paused || begView || !combat.begTarget?.()) return false;
    return Boolean(combat.bound) || (!exploration.phaseBusy?.() && !exploration.enemyPhase);   // 拘束の最中も、おねだりできる（2026-12-01）
  }

  /** おねだりの画面：果てさせ方を選ぶ → その子の答え → 果てる（exploration.doBeg） */
  function openBegView() {
    if (!begReady()) return;
    const e = combat.begTarget();
    const opts = combat.begOptions(e);
    if (!opts.length) return;
    clock.pause('beg');
    const el = (tag, text = '', style = {}) => { const n = document.createElement(tag); if (text) n.textContent = text; Object.assign(n.style, style); return n; };
    const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '945', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
      background: 'radial-gradient(ellipse at center, rgba(120, 10, 70, 0.78), rgba(10, 2, 10, 0.92))' });
    const panel = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '20px', maxWidth: opts.length > 4 ? '1160px' : '920px' });
    root.append(panel);
    // 2026-12-14：会話をはさむ。その子が、主人公の気持ちを代弁して聞いてくる（主人公は話さない）
    const pickL = (a) => a[Math.floor(Math.random() * a.length)];
    const talk = el('div', `${e.name}「${pickL(BEG_OPEN)}」`, { fontSize: '20px', fontWeight: 'bold', color: '#fff', padding: '12px 20px', borderRadius: '14px', maxWidth: '760px', lineHeight: '1.5',
      background: 'rgba(40, 6, 30, 0.85)', border: '2px solid #ff6fb5', boxShadow: '0 0 18px rgba(255,45,134,.35)' });
    const begHint = el('div', '果てさせ方を選んで、おねだりする。濃くなり、その部位に弱くなる（子によっては、聞いてもらえない）', { fontSize: '14px', color: '#ffd6ec' });
    panel.append(
      el('div', `${e.name}に、おねだり……♡`, { fontSize: '28px', fontWeight: 'bold', color: '#ff8fc8', textShadow: '0 0 16px rgba(255,45,134,.7)' }),
      talk,
      begHint
    );
    const row = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${opts.length}, minmax(${opts.length > 4 ? 150 : 180}px, 220px))`, gap: '12px' });   // 2026-12-22：最上位技・ふたりで が足されて、5 つまで
    panel.append(row);
    let done = false;
    const close = (opt) => {
      window.removeEventListener('keydown', onKey, true);
      root.remove();
      begView = null;
      clock.resume('beg');
      if (opt) exploration.doBeg(e, opt);
    };
    // 2026-12-14：選んだら、その子の答えを見せてから（会話 → 間 → 「いいよ♡」か「だーめ♡」）
    const finish = (opt) => {
      if (done) return;
      done = true;
      if (!opt) { close(null); return; }
      const refused = combat.begWillRefuse?.(e, opt) ?? false;
      const R = combat.begUniqueOf?.(e)?.refuse;
      row.remove();
      cancel.remove();
      begHint.remove();
      talk.textContent = `${e.name}「${pickL(BEG_THINK).replace('{way}', o2way(opt))}」`;
      const stamp = el('div', '', { fontSize: '44px', fontWeight: '900', minHeight: '58px', letterSpacing: '4px', transition: 'transform .25s, opacity .25s', opacity: '0', transform: 'scale(1.6)' });
      const answer = el('div', '', { fontSize: '18px', color: '#ffe0f0', minHeight: '26px', maxWidth: '760px', textAlign: 'center', lineHeight: '1.5' });
      const next = el('div', '', { fontSize: '13px', color: '#d9b3c9', minHeight: '18px' });
      panel.append(stamp, answer, next);
      audio.playSE('begPlead', { gain: 0.8 });
      const going = { opt: { ...opt, refused, shown: true } };
      setTimeout(() => {
        stamp.textContent = refused ? '✕ だーめ♡' : '♡ いいよ♡';
        stamp.style.color = refused ? '#c9b8c8' : '#ff4f9a';
        stamp.style.textShadow = refused ? '0 0 14px rgba(90,58,80,.9)' : '0 0 18px rgba(255,45,134,.9)';
        stamp.style.opacity = '1';
        stamp.style.transform = 'scale(1)';
        answer.textContent = refused ? `${e.name}「${R?.line ?? 'だーめ♡ ……まだ、イかせてあげない'}」` : `${e.name}「しかたないなあ……♡ おねだりどおりに、果てさせてあげる」`;
        next.textContent = 'クリック・Enter で つづける';
        audio.playSE(refused ? 'smugBuzz' : 'heartPop', { gain: 0.8 });
        going.ready = true;
      }, 1100);
      const go = () => { if (!going.ready || going.done) return; going.done = true; close(going.opt); };
      root.addEventListener('click', go);
      going.key = (ev) => { if (ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); go(); } };
      window.addEventListener('keydown', going.key, true);
      setTimeout(go, 4200);   // 置いておいても、つづく
      going.cleanup = () => window.removeEventListener('keydown', going.key, true);
      const origRemove = root.remove.bind(root);
      root.remove = () => { going.cleanup(); origRemove(); };
    };
    const o2way = (o) => String(o.way ?? '').replace(/（.*?）/g, '');
    opts.forEach((o, i) => {
      const card = el('button', '', { padding: '14px 12px', borderRadius: '14px', cursor: 'pointer', color: '#fff', font: 'inherit', textAlign: 'left',
        background: 'linear-gradient(160deg, rgba(255,45,134,.35), rgba(60,10,50,.92))', border: '2px solid #ff6fb5', boxShadow: '0 0 18px rgba(255,45,134,.35)',
        display: 'flex', flexDirection: 'column', gap: '6px', minHeight: '120px' });
      card.type = 'button';
      card.append(el('div', `${i + 1}`, { fontSize: '12px', color: '#ff8fc8', fontWeight: 'bold' }),
        el('div', `「${o.way}」`, { fontSize: '18px', fontWeight: 'bold' }),
        el('div', o.desc, { fontSize: '13px', color: '#ffe0f0', lineHeight: '1.5' }));
      card.addEventListener('click', () => finish(o));
      row.append(card);
    });
    const cancel = el('button', 'おねだりしない（0）', { padding: '8px 24px', borderRadius: '12px', cursor: 'pointer', color: '#ddd', font: 'inherit', fontSize: '14px',
      background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.25)' });
    cancel.type = 'button';
    cancel.addEventListener('click', () => finish(null));
    panel.append(cancel);
    const onKey = (ev) => {
      if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(null); return; }
      const m = /^(?:Digit|Numpad)([0-9])$/.exec(ev.code);
      if (!m) return;
      ev.preventDefault();
      ev.stopPropagation();
      const k = Number(m[1]);
      if (k === 0) finish(null);
      else if (opts[k - 1]) finish(opts[k - 1]);
    };
    window.addEventListener('keydown', onKey, true);
    document.body.append(root);
    begView = { root };
  }

  begBtn.addEventListener('click', () => openBegView());
  window.addEventListener('keydown', (ev) => {
    if (!input.is('beg', ev.code) || ev.repeat || !begReady()) return;
    ev.preventDefault();
    openBegView();
  });

  return { tryBreath, begReady, openBegView };
}
