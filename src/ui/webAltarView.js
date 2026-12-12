// File: src/ui/webAltarView.js
// 拠点の「織り直しの祭壇」の画面（battle/webTrade.js）。雪辱ポイントで：
//   左：永続デバフ「◯◯に弱い」を消す（7% ずつ）
//   右：上に全体図（2026-12-12：はじめは 1 層目＝子の顔と種族どうしのノード。広げると 2 層目＝ウェブ）。図の子を押して選ぶと、
//       下に、ゾーンごとの「最後のノードを消す（払う）」「次のノードを開く（少しもらう・消せなくなる）」
import { el, card } from './uiKit.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { ZONES } from '../data/skillTrees.js';
import { BRANCH_IDS, branchLabel } from '../data/skillTrees.js';
import { listWeaknesses } from '../battle/weakness.js';
import { zoneState, eraseWebNode, sellWebNode, eraseNodeCost, eraseWeakStep, eraseWeakCost, webOpenSe, eraseMarkStep, eraseMarkCost, eraseLapPlan, eraseWebLap } from '../battle/webTrade.js';
import { socketsOf, socketReclaim, socketReclaimCost, socketDesc } from '../battle/girlSockets.js';
import { listMarks } from '../battle/defeatMarks.js';
import { webOpenCount, WEB_NODE_TOTAL } from '../battle/skillTree.js';
import { createWebViewer, placeName, sectorOf } from './webWorld.js';

export function openWebAltar({ save, B, onClose, onChange = () => {}, playSE = () => {} }) {
  const p = save.persistent;
  let selected = null;   // 選んだ席（全体図の place）
  let message = '';
  let viewer = null;
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column', background: 'rgba(12,8,18,0.97)', color: '#fff', fontSize: '14px' });
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '14px', padding: '10px 16px', borderBottom: '2px solid #9fe3ff55', flexWrap: 'wrap' });
  const rpLabel = el('div', '', { fontSize: '18px', fontWeight: 'bold', color: '#9fe3ff' });
  const msg = el('div', '', { color: '#ffd6ec', fontSize: '13px' });
  const closeBtn = el('button', '閉じる（Esc）', { padding: '6px 14px', borderRadius: '10px', border: '1px solid #6b5a75', background: '#2a2030', color: '#fff', cursor: 'pointer', font: 'inherit' });
  closeBtn.addEventListener('click', () => { close(); onClose?.(); });
  top.append(el('div', '織り直しの祭壇', { fontSize: '22px', fontWeight: 'bold', color: '#ffb9dc' }), rpLabel, msg, el('div', '', { flex: '1' }), closeBtn);
  root.append(top);
  const body = el('div', '', { flex: '1', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gap: '16px', padding: '14px 16px', alignItems: 'start' });
  root.append(body);
  const leftBox = el('div', '');
  const right = el('div', '', { display: 'flex', flexDirection: 'column', gap: '12px' });
  body.append(leftBox, right);
  // 全体図（作るのは 1 回だけ。選び直しても、カメラはそのまま）
  const area = el('div', '', { position: 'relative', height: '62vh', minHeight: '360px', borderRadius: '12px', border: '1px solid #ffffff1a' });
  const tools = el('div', '', { position: 'absolute', right: '8px', top: '44px', display: 'flex', gap: '6px', zIndex: '3' });
  const hint = el('div', '縮めると顔と種族どうしのノード、広げるとウェブ。子を押すと選ぶ', { position: 'absolute', left: '10px', bottom: '8px', fontSize: '11px', color: '#9c8aa3', zIndex: '3', pointerEvents: 'none' });
  const zc = el('div', '');
  right.append(area, zc);

  const btn = (label, fn, { disabled = false, color = '#ff6fb5' } = {}) => {
    const b = el('button', label, { padding: '5px 10px', borderRadius: '9px', border: `1px solid ${disabled ? '#4a3d52' : color}`, background: disabled ? '#1e1824' : `${color}26`, color: disabled ? '#6f6178' : '#fff', cursor: disabled ? 'not-allowed' : 'pointer', font: 'inherit', fontSize: '12px' });
    if (!disabled) b.addEventListener('click', fn);
    return b;
  };
  const after = (res, okText, se = null) => {
    message = res.ok ? okText : res.message;
    playSE(se ?? (res.ok ? 'holyChime' : 'tick'));
    onChange();
    render();
  };

  function render() {
    rpLabel.textContent = `雪辱ポイント ${p.rp ?? 0}`;
    msg.textContent = message;
    leftBox.replaceChildren();
    zc.replaceChildren();
    // ---- 左：永続デバフ ----
    const left = card('永続デバフを消す');
    left.append(el('div', `「◯◯に弱い」を ${B.weakness.step}% ずつ消す（${eraseWeakCost(B)} ポイント）`, { fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' }));
    const ws = listWeaknesses(p);
    if (!ws.length) left.append(el('div', 'いまは、永続デバフは無い', { color: '#9c8aa3', fontSize: '13px' }));
    for (const w of ws) {
      const row = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 8px', borderRadius: '10px', background: 'rgba(255,255,255,.04)', marginBottom: '6px' });
      row.append(el('div', `${w.label} +${Math.round(w.pct * 10) / 10}%`, { flex: '1', color: w.color, fontWeight: 'bold' }));
      row.append(btn(`−${B.weakness.step}%（${eraseWeakCost(B)}）`, () => after(eraseWeakStep(p, w.id, B), `${w.label}を ${B.weakness.step}% 消した`), { disabled: (p.rp ?? 0) < eraseWeakCost(B), color: '#9fe3ff' }));
      left.append(row);
    }
    // 負けの証（2026-11-27）：1 つずつ消す。デバフもいっしょに消える
    const marks = listMarks(p);
    if (marks.length) {
      left.append(el('div', `負けの証を 1 つずつ消す（${eraseMarkCost(B)} ポイント。対応するデバフも消える）`, { fontSize: '12px', color: '#cbbbd0', margin: '12px 0 8px' }));
      for (const m of marks) {
        const row = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 8px', borderRadius: '10px', background: 'rgba(255,255,255,.04)', marginBottom: '6px' });
        const info = el('div', '', { flex: '1' });
        info.append(el('div', `${m.def.icon} ${m.def.text}${m.stacks > 1 ? ` ×${m.stacks}` : ''}`, { color: m.def.color, fontWeight: 'bold' }),
          el('div', `${m.def.debuff.name}：${m.def.debuff.desc}`, { fontSize: '11px', color: '#cbbbd0' }));
        row.append(info);
        row.append(btn(`消す（${eraseMarkCost(B)}）`, () => after(eraseMarkStep(p, m.id, B), `証「${m.def.debuff.name}」を 1 つ消した`), { disabled: (p.rp ?? 0) < eraseMarkCost(B), color: '#9fe3ff' }));
        left.append(row);
      }
    }
    leftBox.append(left);
    // ---- 右：選んだ子のウェブを織り直す ----
    const id = selected?.id ?? null;
    const kind = selected?.kind ?? 'girl';
    const zcard = card(id ? `${placeName(selected)}（${sectorOf(selected.lineage).name}）のウェブを織り直す${kind === 'girl' && ENEMIES_BY_ID[id] ? `　${webOpenCount(p, id, B)} / ${WEB_NODE_TOTAL}` : ''}` : '敵のウェブを織り直す');
    const zcAppend = (...xs) => zcard.append(...xs);
    if (!id) zcAppend(el('div', '上の全体図で、子を押して選ぶ', { color: '#9c8aa3', fontSize: '13px' }));
    else if (kind !== 'girl' || !ENEMIES_BY_ID[id]) zcAppend(el('div', kind === 'fallenAlly' ? '堕ちた仲間のウェブは、サキュバスに献上するたびに伸びる。祭壇では織り直せない' : 'エロ仲間のウェブは、誘惑に乗るたびに伸びる。祭壇では織り直せない', { color: '#cbbbd0', fontSize: '12px' }));
    if (id && kind === 'girl' && ENEMIES_BY_ID[id]) zcAppend(el('div', `消す：いちばん後に開いたノードから 1 つずつ（払う。後ろほど高い）　開く：その子が強くなるかわりに、雪辱ポイント +${B.webTrade.sellGain}（自分で開いたノードも、あとで消せる）`, { fontSize: '12px', color: '#cbbbd0', marginBottom: '8px', lineHeight: '1.5' }));
    if (id && kind === 'girl' && ENEMIES_BY_ID[id]) {
      const selected = id;   // 下の処理は、子の ID で
      for (const zone of BRANCH_IDS) {
        const z = zoneState(p, selected, zone, B);
        const cost = eraseNodeCost(p, selected, zone, B);
        const row = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '10px', background: `${ZONES[zone].color}14`, border: `1px solid ${ZONES[zone].color}44`, marginBottom: '6px', flexWrap: 'wrap' });
        const info = el('div', '', { flex: '1', minWidth: '220px' });
        info.append(el('div', `${ZONES[zone].label}（${branchLabel(selected, zone)}）　${z.lap > 1 ? `${z.lap} 周目 ` : ''}${Math.min(z.inLap, z.perLap)} / ${z.perLap}`, { fontWeight: 'bold', color: ZONES[zone].color }));
        info.append(el('div', [z.last ? `最後に開いた：「${z.last}」` : 'まだ開いていない', z.next ? `次：「${z.next}」` : '伸びきっている'].filter(Boolean).join('　'), { fontSize: '12px', color: '#d9c4e0' }));
        row.append(info);
        const canErase = z.opened > 0;
        row.append(btn(`消す（${cost}）`, () => after(eraseWebNode(p, selected, zone, B), `「${z.last}」を消した`), { disabled: !canErase || (p.rp ?? 0) < cost, color: '#9fe3ff' }));
        row.append(btn(`開く（+${B.webTrade.sellGain}）`, () => {
          const res = sellWebNode(p, selected, zone, B);
          // 戦闘でウェブが進んだときと同じ音（ノード・ブリッジ・中央）
          const se = webOpenSe(res, z.opened, z.total);
          after(res, `「${z.next}」を開いて、雪辱ポイント +${res.gain ?? 0}${res.complete ? '（中央まで開いた）' : ''}`, se);
        }, { disabled: z.opened >= z.total, color: '#ff4fa3' }));
        zcAppend(row);
      }
      // 一周分消す（2026-11-29）：いまの周のノードを、3 つのゾーンともまとめて
      const plan = eraseLapPlan(p, selected, B);
      if (plan) {
        const row = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '10px', background: '#9fe3ff14', border: '1px solid #9fe3ff44', flexWrap: 'wrap' });
        row.append(el('div', plan.n ? `一周分消す：${plan.lap} 周目のノード ${plan.n} 個を、3 つのゾーンともまとめて（1 つずつ消すより ${Math.round((1 - (B.webTrade.lapEraseMul ?? 1)) * 100)}% 安い）` : '一周分消す：消せるノードが無い', { flex: '1', minWidth: '220px', fontSize: '12px', color: '#d9c4e0' }));
        row.append(btn(`一周分消す（${plan.cost}）`, () => after(eraseWebLap(p, selected, B), `${plan.lap} 周目のノード ${plan.n} 個を消した`), { disabled: !plan.n || (p.rp ?? 0) < plan.cost, color: '#9fe3ff' }));
        zcAppend(row);
      }
      // 奪った力の枠（2026-11-29）：宿っている力を、取り返す
      socketsOf(p, selected).forEach((s, i) => {
        if (!s) return;
        const cost = socketReclaimCost(s, B);
        const row = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '10px', background: '#7ff0ff14', border: '1px solid #7ff0ff44', marginTop: '6px', flexWrap: 'wrap' });
        row.append(el('div', socketDesc(s, i), { flex: '1', minWidth: '220px', fontSize: '12px', color: '#d9f6ff' }));
        row.append(btn(`取り返す（${cost}）`, () => after(socketReclaim(p, selected, i, B), `奪われた「${s.name}」を取り返した`), { disabled: (p.rp ?? 0) < cost, color: '#7ff0ff' }));
        zcAppend(row);
      });
    }
    zc.append(zcard);
    viewer?.refresh();
  }

  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    close();
    onClose?.();
  };
  function close() {
    window.removeEventListener('keydown', onKey, true);
    viewer?.destroy();
    root.remove();
  }
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  viewer = createWebViewer({
    save, B, container: area, selectedId: null,
    onOpenGirl: (_id, place) => { selected = place; message = ''; viewer.setSelected(place.id); render(); }
  });
  viewer.setClickHint('押すと選ぶ');
  const tbtn = (label, fn) => {
    const b = el('button', label, { padding: '4px 10px', borderRadius: '9px', border: '1px solid #6b5a75', background: '#2a2030dd', color: '#fff', cursor: 'pointer', font: 'inherit', fontSize: '12px' });
    b.addEventListener('click', fn);
    tools.append(b);
  };
  tbtn('＋', () => viewer.zoomBy(1.3));
  tbtn('－', () => viewer.zoomBy(1 / 1.3));
  tbtn('全体', () => viewer.fitAll());
  tbtn('選んだ子に寄る', () => { if (selected?.id) viewer.flyFocus(selected.id, 0.42); });
  area.append(tools, hint);
  render();
  return { close };
}
