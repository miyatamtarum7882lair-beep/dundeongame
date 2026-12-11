// File: src/ui/lewdAllyView.js
// エロ味方（2026-12-10。data/lewdAllies.js）：拠点で話しかけた画面（子ごと）。
//   左に立ち絵・右に選べること（連れていく／置いていく・一枚絵とチャームポイント・ウェブ・拠点の浸食）・下に台詞の窓
//   はじめて会ったときは、自己紹介（いなくなった仲間の場所に現れる）
import { LEWD_ALLIES, LEWD_WEBS, LEWD_TECHS, LEWD_RELEASE, LEWD_GESTURES, TECH_BRANCH, ALLY_AFFINITY, lewdAllyState, lewdStageOf, lewdWebOpen, invasionOf, INVASION } from '../data/lewdAllies.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { STAGES } from '../data/stages.js';
import { figureOf, choiceCard } from './companionView.js';
import { el, button, typewriter, floatAnim } from './uiKit.js';

const pick = (a) => a?.[Math.floor(Math.random() * a.length)];

/**
 * @param {{ id: string, B, save, playSE?, onPortrait?: () => void, onChange?, onClose?, afterRun?: boolean }} o
 *   onPortrait：一枚絵・チャームポイントの設定を開く（この画面は閉じる）
 */
export function openLewdAllyTalk({ id, B, save, playSE = () => {}, onPortrait = null, onChange = null, onClose = null, afterRun = false }) {
  const C = LEWD_ALLIES[id];
  const st = lewdAllyState(save.persistent, id);
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', fontFamily: B.ui.fontFamily, color: '#fff', overflow: 'hidden',
    background: `radial-gradient(ellipse at 24% 45%, ${C.ring}33, transparent 55%), radial-gradient(ellipse at center, rgba(50, 14, 42, 0.86), rgba(10, 4, 12, 0.96))`, backdropFilter: 'blur(6px)'
  });
  const close = button('閉じる（Esc）', () => finish(), { small: true });
  Object.assign(close.style, { position: 'absolute', top: '18px', right: '22px' });
  // 左：立ち絵と名札
  const left = el('div', '', { position: 'absolute', left: '4vw', top: '4vh', bottom: '30vh', width: '34vw', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' });
  const fig = figureOf(C.id, 4, C);
  const plate = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '14px', background: 'rgba(26,6,22,.8)', border: `1px solid ${C.ring}88`, boxShadow: `0 0 18px ${C.ring}33` });
  const badge = el('div', '', { fontSize: '12px', fontWeight: 'bold', padding: '3px 10px', borderRadius: '999px' });
  const stats = el('div', '', { fontSize: '12px', color: '#ffd6ec' });
  plate.append(el('div', C.role, { fontSize: '12px', color: '#d8c8e0', textAlign: 'center', maxWidth: '30vw' }), stats, badge);
  left.append(fig.node, plate);
  // 右：選べること
  const right = el('div', '', { position: 'absolute', right: '4vw', top: '9vh', bottom: '31vh', width: 'min(560px, 54vw)', display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', paddingRight: '4px', scrollbarColor: `${C.ring}88 transparent`, scrollbarWidth: 'thin' });
  const menuHead = el('div', '― どうする？', { fontSize: '14px', fontWeight: 'bold', color: C.ring, letterSpacing: '.1em' });
  const acts = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
  const sub = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
  right.append(menuHead, acts, sub);
  // 下：台詞の窓
  const win = el('div', '', {
    position: 'absolute', left: '4vw', right: '4vw', bottom: '4vh', minHeight: '20vh', boxSizing: 'border-box', padding: '28px 34px 22px', borderRadius: '20px', cursor: 'pointer',
    background: 'linear-gradient(180deg, rgba(48,10,40,.94), rgba(18,4,16,.97))', border: `2px solid ${C.ring}aa`, boxShadow: `0 0 30px ${C.ring}33, inset 0 0 40px rgba(255,120,190,.08)`
  });
  const tag = el('div', C.name, {
    position: 'absolute', left: '26px', top: '-18px', padding: '5px 18px', borderRadius: '12px', fontSize: '18px', fontWeight: 'bold', color: '#2a0d24',
    background: `linear-gradient(180deg, ${C.glow}, ${C.ring})`, boxShadow: `0 0 14px ${C.ring}88`
  });
  const text = el('div', '', { fontSize: '19px', lineHeight: '1.85', color: '#fff6fb', minHeight: '3.4em', maxHeight: '19vh', overflowY: 'auto' });
  const note = el('div', '', { fontSize: '13px', color: '#ffd6ec', marginTop: '6px', minHeight: '1.2em' });
  const more = floatAnim(el('div', '♡', { position: 'absolute', right: '26px', bottom: '14px', fontSize: '18px', color: C.ring, opacity: '0', transition: 'opacity .3s' }), 1.6);
  win.append(tag, text, note, more);
  root.append(left, right, win, close);

  let tw = null;
  const queue = [];
  const speak = (line, extra = '') => {
    more.style.opacity = '0';
    note.textContent = '';
    tw?.skip();
    tw = typewriter(text, `「${line ?? ''}」`, { onDone: () => { more.style.opacity = '1'; if (extra) note.textContent = extra; } });
  };
  const say = (key, extra = '') => speak(pick(C.lines[key]), extra);
  // 台詞を続けて言う（クリックで次へ）
  const sayAll = (lines) => { queue.push(...lines.slice(1)); speak(lines[0]); };
  win.addEventListener('click', () => {
    if (tw?.skip()) return;
    if (queue.length) speak(queue.shift());
  });

  function render() {
    acts.textContent = '';
    sub.textContent = '';
    badge.textContent = st.join ? '♥ 次の冒険に、ついてくる' : '次の冒険には、ついてこない';
    Object.assign(badge.style, st.join ? { color: '#2a0d24', background: C.ring } : { color: '#d8c8e0', background: 'rgba(255,255,255,.08)' });
    stats.textContent = `ついてきた冒険 ${st.runs} 回・誘惑された ${st.teases} 回${st.photos ? `・撮られた写真 ${st.photos} 枚` : ''}`;
    let d = 0;
    const add = (...a) => { acts.append(choiceCard(...a.slice(0, 4), { ...(a[4] ?? {}), delay: (d += 0.05) })); };
    if (st.join) {
      add('✕', '置いていく', '次の冒険には、連れていかない', () => { st.join = false; onChange?.(); playSE('heartPop'); say('stay'); render(); }, { color: '#c9a6ff' });
    } else {
      add('♥', '連れていく', `戦いでは、何も助けてくれない。そばで誘惑し、${C.sign.label}で「${C.sign.stackLabel}」を重ね、敵の女の子とこすり合わせて強くする。……連れていくだけ損（育つほど、拠点も浸食される）`, () => { st.join = true; onChange?.(); playSE('temptAccept'); say('join'); render(); }, { color: C.ring, primary: true });
    }
    add('✎', '一枚絵・チャームポイントを設定する', '一枚絵を選ぶと、胸を当てたとき・ささやいたときに、その部位が浮かぶ', () => { finish(); onPortrait?.(); }, { color: '#ffd36b', disabled: !onPortrait });
    add('✿', `${C.name}のウェブを見る`, 'そばで誘惑するたびに育つ（冒険をまたいで残る）。育つほど、連れていく損が大きくなる', () => showWeb(), { color: '#ff9fd0' });
    add('❦', `${C.name}の技を見る`, 'そばで勝手に仕掛けてくる技と、選択肢で聞いてくる技（ウェブの 4 本目で強くなる）', () => showTechs(), { color: '#ffc0e0' });
    add('❀', 'なかよしの子・拠点の浸食を見る', 'ステージごとの、相性のいい子（組み合わせ技）と、野営地がどこまで彼女たちのものになったか', () => showInvasion(), { color: '#ffb0d8' });
  }

  function showWeb() {
    sub.textContent = '';
    sub.append(webPanel(B, id, st));
    sub.scrollIntoView?.({ block: 'nearest' });
  }
  function showTechs() {
    sub.textContent = '';
    sub.append(techPanel(B, save.persistent, id));
    sub.scrollIntoView?.({ block: 'nearest' });
  }
  function showInvasion() {
    sub.textContent = '';
    sub.append(invasionPanel(B, save.persistent, id));
    sub.scrollIntoView?.({ block: 'nearest' });
  }

  if (!st.met) {
    st.met = true;
    onChange?.();
    sayAll(C.lines.appear);
  } else if (!afterRun && C.lines.greetDeep?.length && lewdWebOpen(save.persistent, id, B).length >= (B.lewdAllies?.tech?.deepAt ?? 10) && Math.random() < 0.5) say('greetDeep');
  else say(afterRun ? 'afterRun' : 'greet');
  render();

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    fig.stop();
    tw?.skip();
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => {
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(); }
    else if (ev.code === 'Enter' || ev.code === 'Space') {
      ev.preventDefault();
      ev.stopPropagation();
      if (!tw?.skip() && queue.length) speak(queue.shift());
    }
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: finish };
}

/** その子のウェブ：開いたノードは濃く、まだのノードは名前だけ、うすく */
export function webPanel(B, id, st) {
  const C = LEWD_ALLIES[id];
  const LEWD_WEB = LEWD_WEBS[id];
  const need = B.lewdAllies?.webNeed ?? [3, 5, 8, 12, 16];
  const box = el('div', '', { width: '100%', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,.1)' });
  box.append(el('div', `――勇者くんのそばで、育ったもの（誘惑 ${st.teases} 回）`, { fontSize: '13px', color: C.color, textAlign: 'center' }));
  const cols = el('div', '', { display: 'grid', gridTemplateColumns: `repeat(${LEWD_WEB.branches.length >= 4 ? 2 : LEWD_WEB.branches.length}, 1fr)`, gap: '8px' });
  for (const b of LEWD_WEB.branches) {
    const pts = st.web?.pts?.[b] ?? 0;
    const open = lewdStageOf(pts, need);
    let total = 0;
    const nextAt = need.map((k) => (total += k)).find((x) => x > pts);
    const col = el('div', '', { display: 'flex', flexDirection: 'column', gap: '5px' });
    col.append(el('div', `${LEWD_WEB.labels[b]}（${open}/${LEWD_WEB[b].length}）`, { fontSize: '13px', fontWeight: 'bold', color: C.ring, textAlign: 'center' }),
      el('div', nextAt ? `点 ${pts}／次の段まで ${nextAt - pts}` : `点 ${pts}（伸びきった）`, { fontSize: '11px', color: '#b8a8c0', textAlign: 'center' }));
    LEWD_WEB[b].forEach((n, i) => {
      const on = i < open;
      const card = el('div', '', { padding: '5px 8px', borderRadius: '8px', border: `1px solid ${on ? '#ff4fa3' : 'rgba(255,255,255,.1)'}`, background: on ? 'rgba(255,79,163,.14)' : 'rgba(255,255,255,.03)', opacity: on ? '1' : '0.45' });
      card.append(el('div', `${on ? '♥' : '♡'} ${n.name}`, { fontSize: '13px', color: on ? '#ffd6ec' : '#c8b8d0' }), el('div', n.desc, { fontSize: '11px', color: '#b8a8c0', lineHeight: '1.4' }));
      col.append(card);
    });
    cols.append(col);
  }
  box.append(cols);
  const core = st.web?.core;
  const coreBox = el('div', '', { padding: '6px 10px', borderRadius: '10px', textAlign: 'center', border: `1px solid ${core ? '#ffd36b' : 'rgba(255,255,255,.1)'}`, opacity: core ? '1' : '0.45', background: core ? 'rgba(255,211,107,.12)' : 'transparent' });
  coreBox.append(el('div', `${core ? '★' : '☆'} ${LEWD_WEB.core.name}`, { fontSize: '14px', color: core ? '#ffd36b' : '#c8b8d0' }), el('div', `${LEWD_WEB.core.desc}（${LEWD_WEB.branches.length} 本とも伸びきると開く）`, { fontSize: '11px', color: '#b8a8c0' }));
  box.append(coreBox);
  return box;
}

/** その子の技（2026-12-11。data/lewdAllies.js の LEWD_TECHS）：4 本目の枝の開き具合も */
export function techPanel(B, p, id) {
  const C = LEWD_ALLIES[id];
  const W = LEWD_WEBS[id];
  const b = TECH_BRANCH[id];
  const open = lewdStageOf(p?.lewdAllies?.[id]?.web?.pts?.[b] ?? 0, B.lewdAllies?.webNeed ?? [3, 5, 8, 12, 16]);
  const box = el('div', '', { width: '100%', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,.1)' });
  box.append(el('div', `――${C.name}の技（ウェブ「${W.labels[b]}」${open}/${W[b].length} 段で強くなる）`, { fontSize: '13px', color: C.color, textAlign: 'center' }));
  for (const t of [...(LEWD_TECHS[id] ?? []), LEWD_RELEASE]) {
    const card = el('div', '', { padding: '6px 10px', borderRadius: '8px', border: `1px solid ${C.ring}66`, background: 'rgba(255,79,163,.08)' });
    card.append(el('div', `${t.ask ? '❔' : '♥'} ${t.name}${t.ask ? '（選択肢で聞いてくる）' : ''}`, { fontSize: '13px', color: '#ffd6ec' }), el('div', t.desc, { fontSize: '11px', color: '#b8a8c0', lineHeight: '1.5' }));
    box.append(card);
  }
  const gs = (LEWD_GESTURES[id] ?? []).map((g) => g.text).join('　');
  if (gs) box.append(el('div', `しぐさ（歩いているとき）：${gs}`, { fontSize: '11px', color: '#b8a8c0', textAlign: 'center' }));
  box.append(el('div', '連れていくだけ損：どの技も、受けても断っても、主人公の得にはならない', { fontSize: '11px', color: '#b8a8c0', textAlign: 'center' }));
  return box;
}

/** なかよしの子（ステージごと）と、拠点の浸食 */
export function invasionPanel(B, p, id) {
  const C = LEWD_ALLIES[id];
  const inv = invasionOf(p, B);
  const box = el('div', '', { width: '100%', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,.1)' });
  box.append(el('div', `――${C.name}の、なかよしの子（そろうと、組み合わせ技）`, { fontSize: '13px', color: C.color, textAlign: 'center' }));
  for (const [stageId, a] of Object.entries(ALLY_AFFINITY[id] ?? {})) {
    const stName = STAGES.find((x) => x.id === stageId)?.name ?? stageId;
    const card = el('div', '', { padding: '5px 8px', borderRadius: '8px', border: `1px solid ${C.ring}55`, background: 'rgba(255,255,255,.03)' });
    card.append(el('div', `${stName}：${ENEMIES_BY_ID[a.girl]?.name ?? a.girl} ×「${a.name}」`, { fontSize: '13px', color: '#ffd6ec' }));
    box.append(card);
  }
  box.append(el('div', `――拠点の浸食：段 ${inv.lv}「${inv.name}」（点 ${inv.pts}${inv.next ? `／次の「${inv.next.name}」まで ${inv.next.at - inv.pts}` : ''}）`, { fontSize: '13px', color: '#ffb0d8', textAlign: 'center', marginTop: '6px' }));
  INVASION.forEach((x, i) => {
    const on = i <= inv.lv;
    const card = el('div', '', { padding: '5px 8px', borderRadius: '8px', border: `1px solid ${on ? '#ff4fa3' : 'rgba(255,255,255,.1)'}`, background: on ? 'rgba(255,79,163,.14)' : 'rgba(255,255,255,.03)', opacity: on ? '1' : '0.45' });
    card.append(el('div', `${on ? '♥' : '♡'} ${x.name}`, { fontSize: '13px', color: on ? '#ffd6ec' : '#c8b8d0' }), el('div', x.desc, { fontSize: '11px', color: '#b8a8c0', lineHeight: '1.4' }));
    box.append(card);
  });
  box.append(el('div', '浸食の点：3 人の開いたノード ×2 ＋ ついてきた冒険の回数（連れていかなくても、浸食はかかる）', { fontSize: '11px', color: '#b8a8c0', textAlign: 'center' }));
  return box;
}
