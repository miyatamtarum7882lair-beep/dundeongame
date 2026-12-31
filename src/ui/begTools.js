// File: src/ui/begTools.js
// 深呼吸とおねだり（2026-12-23 main.js から切り出し。動きは変えていない）：
//   tryBreath：深呼吸（battle/combatBreath.js）／begReady：おねだりできるか／openBegView：おねだりの画面（battle/combatLimit.js）
//   ボタン（begBtn）と B キーも、ここでつなぐ。画面を開いているか（begView）は、この中だけの状態
//   テスト：tools/test-beg-tools.mjs
import { BEG_OPEN, BEG_THINK } from '../battle/combatLimit.js';
import { openOfferCards } from './offerCards.js';
import { el } from './uiKit.js';
import { pickSafe } from '../core/util.js';

/** 札の印：最上位技・ふたりで・その子ならでは・拘束・見とれて・技 */
const begIcon = (o) => (o.ult ? '✸' : o.kind === 'combo' || o.kind === 'duo' ? '⚭' : o.unique ? '✿' : o.kind === 'bind' || o.kind === 'hurry' ? '⛓' : o.kind === 'gaze' ? '◉' : '♡');
const wayOf = (o) => String(o.way ?? '').replace(/（.*?）/g, '');

/**
 * @param {object} o src/app の部品。uiScale()：文字の大きさ。isTitleActive()・atBase()・canExplore()：いまの場面（src/app の状態なので、関数で受け取る）
 */
export function createBegTools({ B, uiScale, clock, combat, exploration, audio, input, floatLog, timeMode, inputGate, aim, recapView, begBtn, isTitleActive, atBase, canExplore }) {
  let begView = null;   // 開いているおねだりの画面（1 つだけ）

  /**
   * 深呼吸（2026-12-09。battle/combatBreath.js）：ターンを使わない。主人公の番（敵の番・演出・イベントの最中ではない）か、拘束の最中だけ
   *   使えないときは、理由を出す
   */
  function tryBreath() {
    if (isTitleActive() || clock.paused || atBase() || recapView.active() || begView) return false;
    const fail = (why) => { floatLog.push({ text: why, color: 'white', mark: '✦' }); return false; };
    if (!combat.breathKnown?.()) return fail(combat.breathBlocked?.() ?? '今は使えない');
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
    // 2026-12-14：会話をはさむ。その子が、主人公の気持ちを代弁して聞いてくる（主人公は話さない）
    const talk = el('div', `${e.name}「${pickSafe(BEG_OPEN)}」`, { fontSize: 'calc(var(--u) * 18)', fontWeight: 'bold', padding: 'calc(var(--u) * 10) calc(var(--u) * 18)', borderRadius: '14px', maxWidth: '900px', lineHeight: '1.5',
      background: 'rgba(40, 6, 30, 0.85)', border: '2px solid #ff6fb5' });
    const view = openOfferCards({
      font: B.ui.fontFamily, scale: uiScale(), zIndex: 945, back: '120, 10, 70', titleColor: '#ff8fc8', playSE: (id) => audio.playSE(id), keep: true, skipEsc: true,
      title: `${e.name}に、おねだり……♡`, sub: '濃くなり、その部位に弱くなる（子によっては、聞いてもらえない）', lead: talk, pickLabel: 'おねだりする', skip: 'おねだりしない',
      cards: opts.map((o) => ({ value: o, icon: begIcon(o), name: `「${o.way}」`, color: '#ff6fb5', text: o.desc })),
      onPick: (o) => (o ? showBegAnswer(e, o, { view, talk, close }) : close(null))
    });
    const close = (opt) => {
      view.close();
      begView = null;
      clock.resume('beg');
      if (opt) exploration.doBeg(e, opt);
    };
    begView = view;
  }

  /** 選んだら、その子の答えを見せてから果てる（2026-12-14。考える → 「いいよ♡」か「だーめ♡」 → つづける） */
  function showBegAnswer(e, opt, { view, talk, close }) {
    const refused = combat.begWillRefuse?.(e, opt) ?? false;
    const R = combat.begUniqueOf?.(e)?.refuse;
    view.clear();
    talk.textContent = `${e.name}「${pickSafe(BEG_THINK).replace('{way}', wayOf(opt))}」`;
    const stamp = el('div', '', { fontSize: 'calc(var(--u) * 42)', fontWeight: '900', minHeight: '1.4em', letterSpacing: '4px', transition: 'transform .25s, opacity .25s', opacity: '0', transform: 'scale(1.6)' });
    const answer = el('div', '', { fontSize: 'calc(var(--u) * 18)', color: '#ffe0f0', minHeight: '1.5em', maxWidth: '900px', textAlign: 'center', lineHeight: '1.5' });
    const next = el('div', '', { fontSize: 'calc(var(--u) * 14)', color: '#d9b3c9', minHeight: '1.5em' });
    view.panel.append(stamp, answer, next);
    audio.playSE('begPlead', { gain: 0.8 });
    let ready = false;
    let gone = false;
    const go = () => {
      if (!ready || gone) return;
      gone = true;
      window.removeEventListener('keydown', key, true);
      close({ ...opt, refused, shown: true });
    };
    const key = (ev) => { if (ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); go(); } };
    setTimeout(() => {
      stamp.textContent = refused ? '✕ だーめ♡' : '♡ いいよ♡';
      Object.assign(stamp.style, { color: refused ? '#c9b8c8' : '#ff4f9a', textShadow: refused ? '0 0 14px rgba(90,58,80,.9)' : '0 0 18px rgba(255,45,134,.9)', opacity: '1', transform: 'scale(1)' });
      answer.textContent = refused ? `${e.name}「${R?.line ?? 'だーめ♡ ……まだ、イかせてあげない'}」` : `${e.name}「しかたないなあ……♡ おねだりどおりに、果てさせてあげる」`;
      next.textContent = 'クリック・Enter で つづける';
      audio.playSE(refused ? 'smugBuzz' : 'heartPop', { gain: 0.8 });
      ready = true;
    }, 1100);
    view.root.addEventListener('click', go);
    window.addEventListener('keydown', key, true);
    setTimeout(go, 4200);   // 置いておいても、つづく
  }

  begBtn.addEventListener('click', () => openBegView());
  window.addEventListener('keydown', (ev) => {
    if (!input.is('beg', ev.code) || ev.repeat || !begReady()) return;
    ev.preventDefault();
    openBegView();
  });

  return { tryBreath, begReady, openBegView };
}
