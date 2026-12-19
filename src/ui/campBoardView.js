// File: src/ui/campBoardView.js
// 旅の掲示板（2026-12-11 拠点の改修。dungeon/baseMap.js の board）：次の冒険の前に、拠点で見ておくことを 1 枚にまとめる。
//   左：いまできること（雪辱ポイント・スキルウェブ・鍛錬・補充・持っていく武器）と、ステージ
//   右：仲間 3 人の場所（いる子：同行・穢れ／いなくなった子：代わりに来たエロ味方・ついてくるか・ウェブ）と、拠点の浸食
//   見るだけ（ここでは何も変えない）。それぞれの置き物の場所も書く（その足で行けるように）
import { COMPANIONS, COMPANION_IDS, kegareStage } from '../data/companions.js';
import { LEWD_ALLIES, ALLY_OF, INVASION, lewdWebOpen } from '../data/lewdAllies.js';
import { STAGES, stageUnlocked, stageLabel } from '../data/stages.js';
import { WEAPON_INFO } from '../data/weapons.js';
import { baseTodo } from '../battle/baseTodo.js';
import { el, button, slideIn } from './uiKit.js';

const PANEL = { background: 'linear-gradient(180deg, rgba(58,34,30,.92), rgba(36,20,22,.95))', border: '1px solid #c99a5a88', borderRadius: '16px', padding: '14px 16px', boxShadow: 'inset 0 0 30px rgba(0,0,0,.35)' };

function paper(title, color = '#fff4e0', tilt = 0) {
  const p = el('div', '', {
    background: color, color: '#3a2618', borderRadius: '4px', padding: '10px 12px 12px', position: 'relative',
    boxShadow: '0 3px 8px rgba(0,0,0,.35)', transform: `rotate(${tilt}deg)`, display: 'flex', flexDirection: 'column', gap: '6px'
  });
  p.append(el('div', '', { position: 'absolute', top: '-5px', left: '50%', width: '10px', height: '10px', marginLeft: '-5px', borderRadius: '50%', background: color === '#ffd6ea' ? '#ff4fa3' : '#d84a4a', boxShadow: '0 1px 2px rgba(0,0,0,.5)' }));
  if (title) p.append(el('div', title, { fontWeight: 'bold', fontSize: '15px', borderBottom: '1px dashed rgba(58,38,24,.35)', paddingBottom: '4px' }));
  return p;
}
function row(icon, text, sub = '', { on = false, color = '#3a2618' } = {}) {
  const r = el('div', '', { display: 'grid', gridTemplateColumns: '22px 1fr', gap: '6px', alignItems: 'start', fontSize: '13px', lineHeight: '1.45' });
  r.append(el('div', icon, { color: on ? '#d8306f' : '#8a6a50', fontWeight: 'bold', textAlign: 'center' }));
  const t = el('div', '', { color });
  t.append(el('div', text, { fontWeight: on ? 'bold' : 'normal' }));
  if (sub) t.append(el('div', sub, { fontSize: '11.5px', color: '#7a5a48' }));
  r.append(t);
  return r;
}
function meter(v, max, col) {
  const w = el('div', '', { height: '6px', borderRadius: '3px', background: 'rgba(58,38,24,.18)', overflow: 'hidden', marginTop: '2px' });
  w.append(el('div', '', { width: `${Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))}%`, height: '100%', background: col }));
  return w;
}

/**
 * @param {{ B, save, playSE?, onClose? }} o
 */
export function openCampBoard({ B, save, playSE = () => {}, onClose = null }) {
  const p = save.persistent;
  const todo = baseTodo(p, B);
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', fontFamily: B.ui.fontFamily, color: '#fff', overflow: 'auto',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 30, 0.86), rgba(8, 5, 10, 0.96))', backdropFilter: 'blur(5px)',
    display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '4vh 2vw', boxSizing: 'border-box'
  });
  const board = el('div', '', { ...PANEL, width: 'min(1100px, 96vw)', display: 'flex', flexDirection: 'column', gap: '12px' });
  const head = el('div', '', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' });
  head.append(el('div', '旅の掲示板', { fontSize: '22px', fontWeight: 'bold', color: '#ffe3c0', letterSpacing: '.12em', textShadow: '0 2px 6px rgba(0,0,0,.6)' }));
  const close = button('閉じる（Esc）', () => finish(), { small: true });
  head.append(close);
  board.append(head);
  const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' });
  const left = el('div', '', { display: 'flex', flexDirection: 'column', gap: '18px' });
  const right = el('div', '', { display: 'flex', flexDirection: 'column', gap: '18px' });
  cols.append(left, right);
  board.append(cols);
  root.append(board);

  // ---- いまできること ----
  const now = paper('出かける前に', '#fff4e0', -0.6);
  now.append(row('✦', `雪辱ポイント ${todo.rp}`, '負け・クリアでたまる。着く場所の左の「雪辱の祠」で使う', { on: todo.rp > 0 }));
  now.append(row('◈', todo.web ? `スキルウェブ：いま ${todo.web} 個開ける` : 'スキルウェブ：いまは開けない', '雪辱の祭壇（着く場所の左。レベルもどし薬のとなり）', { on: todo.web > 0 }));
  if (todo.level) now.append(row('▲', '吸われたレベルを戻せる', 'レベルもどし薬（着く場所のすぐ左。無料）・僧侶ちゃんに頼んでも同じ', { on: true }));
  now.append(row(todo.trainBy === 'pillar' ? '柱' : '稽古', todo.train ? 'この周回は、まだ鍛えていない' : 'この周回は、もう鍛えた（冒険から戻ると、また）', todo.trainBy === 'pillar' ? '鍛錬の柱（祠の左はし）：耐性・攻撃力・会心・我慢の最大値などをひとつ' : '武闘家ちゃんと稽古：選んだ型で、いくつもの値がいっしょに上がる', { on: todo.train > 0 }));
  now.append(row('箱', todo.supply.length ? `補充：${todo.supply.map((x) => `${x.name} ${x.now}→${x.target}`).join('・')}` : '補充：足りている', `補充の箱（着く場所のすぐ右）${todo.invasion.fx?.supplyCut ? `。浸食で、補充できる数が ${todo.invasion.fx.supplyCut} 減っている` : ''}`, { on: todo.supply.length > 0 }));
  const w = WEAPON_INFO[p.selectedWeapon ?? 'sword'];
  now.append(row(w?.glyph ?? '剣', `持っていく武器：${w?.glyph ?? '剣'}（${w?.style ?? ''}）`, '武器の棚（補充の箱の右）で持ち替える'));
  if (todo.chat) now.append(row('♡', `${COMPANIONS[todo.chat.speaker].name}と${COMPANIONS[todo.chat.listener].name}が、ひそひそ話している`, 'どちらかに話しかけると、立ち聞きしてしまう', { on: true }));
  left.append(now);

  // ---- ステージ ----
  const sp = paper('夢の門', '#f0f6ff', 0.5);
  for (const s of STAGES) {
    const open = stageUnlocked(p, s.id) && !s.planned;
    const n = p.stageClears?.[s.id] ?? 0;
    sp.append(row(open ? (n ? '★' : '♥') : '🔒', `${stageLabel(s)}　${s.name}`, open ? (n ? `抜けた回数 ${n}` : 'まだ抜けていない') : (s.unlockAfter ? `${STAGES.find((q) => q.id === s.unlockAfter)?.name ?? '前のステージ'}を抜けると開く` : '前のステージを抜けると開く'), { on: open && !n }));
  }
  left.append(sp);

  // ---- 仲間 ----
  const pc = paper('仲間のテント', '#fff4e0', 0.4);
  for (const id of COMPANION_IDS) {
    const C = COMPANIONS[id];
    const st = p.companions?.[id] ?? {};
    if (!st.lost) {
      const kg = st.kegare ?? 0;
      const ks = kegareStage(kg);
      const r = row('●', `${C.name}　${st.join ? '（次の冒険に同行する）' : '（留守番）'}`, `穢れ ${ks.label}（${Math.round(kg)}）${kg >= 50 ? '……あの子たちの甘い匂いに、揺れている' : ''}`, { on: Boolean(st.join) });
      r.append(el('div'), meter(kg, 100, `linear-gradient(90deg, #ffd6ec, ${ks.color})`));
      pc.append(r);
      continue;
    }
    const aid = ALLY_OF[id];
    const A = LEWD_ALLIES[aid];
    const as = p.lewdAllies?.[aid] ?? {};
    const nodes = lewdWebOpen(p, aid, B).length;
    pc.append(row('◇', `${C.name}は、いない`, `テントの前に、${A.name}（${A.nook?.name ?? '家具'}）。${as.met ? `${as.join ? '次の冒険に、ついてくる' : 'ついてこない'}・ウェブ ${nodes} 段・ついてきた回数 ${as.runs ?? 0}` : 'まだ話していない'}`, { on: Boolean(as.join), color: '#6a2a4a' }));
  }
  right.append(pc);

  // ---- 浸食 ----
  const inv = todo.invasion;
  const ip = paper(`拠点の浸食　段 ${inv.lv}「${inv.name}」`, inv.lv ? '#ffd6ea' : '#f6f0ff', -0.4);
  ip.append(el('div', inv.desc, { fontSize: '12.5px', lineHeight: '1.5' }));
  if (inv.next) { ip.append(el('div', `次の「${inv.next.name}」まで、あと ${inv.next.at - inv.pts}（いま ${inv.pts}）`, { fontSize: '12px', color: '#8a3a5a' })); ip.append(meter(inv.pts, inv.next.at, 'linear-gradient(90deg, #ffb0d0, #ff4fa3)')); }
  const steps = el('div', '', { display: 'flex', gap: '4px', marginTop: '4px' });
  INVASION.forEach((x, i) => steps.append(el('div', i <= inv.lv ? '♥' : '♡', { flex: '1', textAlign: 'center', fontSize: '14px', color: i <= inv.lv ? '#d8306f' : '#b8a0b0' })));
  ip.append(steps);
  ip.append(el('div', '浸食は、エロ味方が育つほど進む（3 人の開いたウェブ ×2 ＋ ついてきた回数）。戻す手段は無い', { fontSize: '11px', color: '#7a5a48' }));
  right.append(ip);

  [now, sp, pc, ip].forEach((n, i) => slideIn(n, 0.04 * i));
  document.body.append(root);
  playSE('heartPop');
  const onKey = (ev) => { if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(); } };
  window.addEventListener('keydown', onKey, true);
  root.addEventListener('click', (ev) => { if (ev.target === root) finish(); });
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  }
  return { close: finish };
}
