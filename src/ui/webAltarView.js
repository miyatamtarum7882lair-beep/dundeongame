// File: src/ui/webAltarView.js
// 拠点の「織り直しの祭壇」の画面（battle/webTrade.js）。雪辱ポイントで：
//   左：永続デバフ「◯◯に弱い」を消す（7% ずつ）
//   右：上に全体図（2026-12-12：はじめは 1 層目＝子の顔と種族どうしのノード。広げると 2 層目＝ウェブ）。図の子を押して選ぶと、
//       下に、ゾーンごとの「最後のノードを消す（払う）」「次のノードを開く（少しもらう・消せなくなる）」
import { el, button, card, closeButton, helpTip, fitBar, uiScaleOf } from './uiKit.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { ZONES } from '../data/skillTrees.js';
import { BRANCH_IDS, branchLabel } from '../data/skillTrees.js';
import { listWeaknesses } from '../battle/weakness.js';
import { zoneState, eraseWebNode, sellWebNode, eraseNodeCost, eraseWeakStep, eraseWeakCost, webOpenSe, eraseMarkStep, eraseMarkCost, eraseLapPlan, eraseWebLap, lastPlanRoom, erasePlanRoom } from '../battle/webTrade.js';
import { planOpen, PLAN_ROW_IDS } from '../battle/domainPlan.js';
import { socketsOf, socketReclaim, socketReclaimCost, socketDesc } from '../battle/girlSockets.js';
import { listMarks } from '../battle/defeatMarks.js';
import { webOpenCount, WEB_NODE_TOTAL } from '../battle/skillTree.js';
import { createWebViewer, placeName } from './webWorld.js';

export function openWebAltar({ save, B, onClose, onChange = () => {}, playSE = () => {} }) {
  const p = save.persistent;
  let selected = null;   // 選んだ席（全体図の place）
  let message = '';
  let viewer = null;
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column', background: 'rgba(12,8,18,0.97)', color: '#fff', fontSize: '14px' });
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '14px', padding: '10px 16px', borderBottom: '1px solid #ffffff22', whiteSpace: 'nowrap' });
  const rpLabel = el('div', '', { fontSize: '18px', fontWeight: 'bold', color: '#9fe3ff' });
  const msg = el('div', '', { flex: '1', minWidth: '0', color: '#ffd6ec', fontSize: '14px' });
  top.append(el('div', '織り直しの祭壇', { fontSize: '22px', fontWeight: 'bold', color: '#ffb9dc' }), rpLabel, msg,
    helpTip('雪辱ポイントで、永続デバフと、女の子のウェブを消す。\n反対に、ノードを開くと、その子が強くなるかわりに、雪辱ポイントをもらえる。\n\n図は、ドラッグで動かし、ホイールで拡大・縮小します。縮めると顔、広げるとウェブが見えます。', { label: '織り直しの祭壇の説明', width: 420 }),
    closeButton(() => { close(); onClose?.(); }));
  root.append(top);
  const body = el('div', '', { flex: '1', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gap: '16px', padding: '14px 16px', alignItems: 'start' });
  root.append(body);
  const leftBox = el('div', '');
  const right = el('div', '', { display: 'flex', flexDirection: 'column', gap: '12px' });
  body.append(leftBox, right);
  // 全体図（作るのは 1 回だけ。選び直しても、カメラはそのまま）
  const area = el('div', '', { position: 'relative', height: '50vh', minHeight: '340px', borderRadius: '12px', border: '1px solid #ffffff1a' });
  const tools = el('div', '', { position: 'absolute', right: '8px', bottom: '8px', display: 'flex', gap: '6px', zIndex: '3' });
  const zc = el('div', '');
  right.append(area, zc);

  const btn = (label, fn, { disabled = false, color = null } = {}) => button(label, fn, { small: true, disabled, color });
  const rowStyle = { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '10px', background: 'rgba(255,255,255,.04)', marginBottom: '6px' };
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
    const ws = listWeaknesses(p);
    const marks = listMarks(p);
    const has = ws.length + marks.length > 0;   // 消すものが無ければ、左の列ごと出さない（図を広く使う）
    body.style.gridTemplateColumns = has ? `${Math.round(320 * Math.min(1.25, uiScaleOf(save)))}px 1fr` : '1fr';
    leftBox.style.display = has ? '' : 'none';
    const left = el('div');
    if (ws.length) left.append(el('div', '弱さを消す', { fontSize: '16px', fontWeight: 'bold', color: '#ffb9dc', marginBottom: '8px' }));
    for (const w of ws) {
      const row = el('div', '', rowStyle);
      row.append(el('div', `${w.label} +${Math.round(w.pct * 10) / 10}%`, { flex: '1', color: w.color, fontWeight: 'bold' }));
      row.append(btn(`${B.weakness.step}% 消す：${eraseWeakCost(B)} ポイント`, () => after(eraseWeakStep(p, w.id, B), `${w.label}を ${B.weakness.step}% 消した`), { disabled: (p.rp ?? 0) < eraseWeakCost(B) }));
      left.append(row);
    }
    // 負けの証（2026-11-27）：1 つずつ消す。デバフもいっしょに消える
    if (marks.length) {
      left.append(el('div', '負けの証を消す', { fontSize: '16px', fontWeight: 'bold', color: '#ffb9dc', margin: ws.length ? '16px 0 8px' : '0 0 8px' }));
      for (const m of marks) {
        const row = el('div', '', rowStyle);
        const info = el('div', '', { flex: '1' });
        info.append(el('div', `${m.def.icon} ${m.def.text}${m.stacks > 1 ? ` ×${m.stacks}` : ''}`, { color: m.def.color, fontWeight: 'bold' }),
          el('div', `${m.def.debuff.name}：${m.def.debuff.desc}`, { fontSize: '12px', color: '#cbbbd0' }));
        row.append(info);
        row.append(btn(`消す：${eraseMarkCost(B)} ポイント`, () => after(eraseMarkStep(p, m.id, B), `証「${m.def.debuff.name}」を 1 つ消した`), { disabled: (p.rp ?? 0) < eraseMarkCost(B) }));
        left.append(row);
      }
    }
    leftBox.append(left);
    // ---- 右：選んだ子のウェブを織り直す ----
    const id = selected?.id ?? null;
    const kind = selected?.kind ?? 'girl';
    const zcard = card(id ? `${placeName(selected)}のウェブ${kind === 'girl' && ENEMIES_BY_ID[id] ? `　${webOpenCount(p, id, B)} / ${WEB_NODE_TOTAL}` : ''}` : '');
    const zcAppend = (...xs) => zcard.append(...xs);
    if (!id) zcAppend(el('div', '図の子を押すと、その子のウェブを織り直せる', { color: '#cbbbd0', fontSize: '14px' }));
    else if (kind !== 'girl' || !ENEMIES_BY_ID[id]) zcAppend(el('div', kind === 'fallenAlly' ? '堕ちた仲間のウェブは、サキュバスに献上するたびに伸びる。祭壇では織り直せない' : 'エロ仲間のウェブは、誘惑に乗るたびに伸びる。祭壇では織り直せない', { color: '#cbbbd0', fontSize: '14px' }));
    if (id && kind === 'girl' && ENEMIES_BY_ID[id]) zcAppend(el('div', `開くと、${placeName(selected)}が強くなるかわりに、${B.webTrade.sellGain} ポイントもらえる`, { fontSize: '14px', color: '#ff9fd0', marginBottom: '8px' }));
    if (id && kind === 'girl' && ENEMIES_BY_ID[id]) {
      const selected = id;   // 下の処理は、子の ID で
      for (const zone of BRANCH_IDS) {
        const z = zoneState(p, selected, zone, B);
        const cost = eraseNodeCost(p, selected, zone, B);
        const row = el('div', '', rowStyle);
        const info = el('div', '', { flex: '1', minWidth: '220px' });
        info.append(el('div', `${ZONES[zone].label}（${branchLabel(selected, zone)}）　${z.lap > 1 ? `${z.lap} 周目 ` : ''}${Math.min(z.inLap, z.perLap)} / ${z.perLap}`, { fontWeight: 'bold', color: ZONES[zone].color }));
        info.append(el('div', [z.last ? `最後に開いた：${z.last}` : 'まだ開いていない', z.next ? `次：${z.next}` : '伸びきっている'].filter(Boolean).join('　'), { fontSize: '12px', color: '#d9c4e0' }));
        row.append(info);
        const canErase = z.opened > 0;
        row.append(btn(`消す：${cost} ポイント`, () => after(eraseWebNode(p, selected, zone, B), `「${z.last}」を消した`), { disabled: !canErase || (p.rp ?? 0) < cost }));
        row.append(btn(`開く：+${B.webTrade.sellGain} ポイント`, () => {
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
        const row = el('div', '', rowStyle);
        row.append(el('div', plan.n ? `${plan.lap} 周目のノード ${plan.n} 個を、まとめて消す（1 つずつより ${Math.round((1 - (B.webTrade.lapEraseMul ?? 1)) * 100)}% 安い）` : '一周分をまとめて消す', { flex: '1', minWidth: '220px', fontSize: '13px', color: '#e6d8ea' }));
        row.append(btn(`一周分消す：${plan.cost} ポイント`, () => after(eraseWebLap(p, selected, B), `${plan.lap} 周目のノード ${plan.n} 個を消した`), { disabled: !plan.n || (p.rp ?? 0) < plan.cost }));
        zcAppend(row);
      }
      // 蜜室の間取り（2026-12-31）：段ごとに、いちばん後にふえた部屋を消す
      const rooms = planOpen(p, selected, B);
      if (rooms.n) {
        const row = el('div', '', { ...rowStyle, flexWrap: 'wrap' });
        row.append(el('div', `蜜室の間取り　${rooms.n} / 8`, { flex: '1', minWidth: '160px', fontWeight: 'bold', color: '#ffd36b' }));
        for (const r of PLAN_ROW_IDS) {
          const last = lastPlanRoom(p, selected, r, B);
          if (last) row.append(btn(`「${last.name}」を消す：${last.cost} ポイント`, () => after(erasePlanRoom(p, selected, r, B), `「${last.name}」を消した`), { disabled: (p.rp ?? 0) < last.cost }));
        }
        zcAppend(row);
      }
      // 奪った力の枠（2026-11-29）：宿っている力を、取り返す
      socketsOf(p, selected).forEach((s, i) => {
        if (!s) return;
        const cost = socketReclaimCost(s, B);
        const row = el('div', '', rowStyle);
        row.append(el('div', socketDesc(s, i), { flex: '1', minWidth: '220px', fontSize: '13px', color: '#d9f6ff' }));
        row.append(btn(`取り返す：${cost} ポイント`, () => after(socketReclaim(p, selected, i, B), `奪われた「${s.name}」を取り返した`), { disabled: (p.rp ?? 0) < cost }));
        zcAppend(row);
      });
    }
    zc.append(zcard);
    viewer?.refresh();
  }

  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();   // ゲームの操作まで届くと、閉じたあとに、ポーズが開いてしまう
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
    tools.append(button(label, fn, { small: true }));
  };
  tbtn('拡大', () => viewer.zoomBy(1.3));
  tbtn('縮小', () => viewer.zoomBy(1 / 1.3));
  tbtn('全体', () => viewer.fitAll());
  tbtn('選んだ子に寄る', () => { if (selected?.id) viewer.flyFocus(selected.id, 0.42); });
  area.append(tools);
  render();
  const sc = uiScaleOf(save);
  fitBar(top, sc);
  leftBox.style.zoom = String(sc);
  zc.style.zoom = String(sc);
  return { close };
}
