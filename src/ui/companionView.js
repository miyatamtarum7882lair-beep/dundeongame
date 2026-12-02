// File: src/ui/companionView.js
// 拠点の仲間（2026-12-03。data/companions.js）：話しかけた画面と、ステージに入る前の確認。
//   僧侶ちゃん：デバフの解除（冒険から戻るたびに 1 つ）・レベルの回復・同行のお願い
//   魔法使いちゃん：Q&A（ゲームの仕組み）・同行のお願い
//   ふたりとも、サキュバスの夢についていくのは気が進まない。……でも、勇者のお願いなら、承諾する（主人公は話さない。選ぶだけ）
import { COMPANIONS, COMPANION_IDS, kegareStage } from '../data/companions.js';
import { WEAKNESSES } from '../data/weaknesses.js';
import { guideTopics } from './guideCatView.js';
import { getSpriteSheet, pickFrame, drawFrame } from './spriteSheet.js';
import { el, button } from './uiKit.js';

const pick = (a) => a?.[Math.floor(Math.random() * a.length)];

/** 穢れのゲージ（2026-12-03） */
function kegareBar(v = 0, w = 160) {
  const s = kegareStage(v);
  const wrap = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' });
  const bar = el('div', '', { width: `${w}px`, height: '8px', borderRadius: '4px', background: 'rgba(255,255,255,.12)', overflow: 'hidden' });
  bar.append(el('div', '', { width: `${Math.min(100, v)}%`, height: '100%', background: `linear-gradient(90deg, #ffd6ec, ${s.color})` }));
  wrap.append(el('span', '穢れ', { color: '#d8c8e0' }), bar, el('span', `${s.label}（${Math.round(v)}）`, { color: s.color, fontWeight: 'bold' }));
  return wrap;
}

/** 仲間の顔（ドット絵の待機の 1 コマ）。絵が無ければ、色の丸 */
function faceOf(id, size = 84) {
  const C = COMPANIONS[id];
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  Object.assign(cv.style, { width: `${size}px`, height: `${size}px`, imageRendering: 'pixelated', borderRadius: '14px', background: `${C.ring}22`, border: `2px solid ${C.ring}` });
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const sheet = getSpriteSheet(C.spriteId);
  if (sheet) {
    g.save();
    g.translate(size / 2, size + size * 0.55);
    g.scale(1.5, 1.5);
    drawFrame(g, sheet, pickFrame(sheet, 'idle', 0), 0, 0);
    g.restore();
  } else {
    g.fillStyle = C.color;
    g.beginPath();
    g.arc(size / 2, size / 2, size * 0.32, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}

/** 魔法使いちゃんの Q&A：案内猫の答えを、魔法使いちゃんの口調に */
export function mageTopics(B) {
  const voice = (t) => t
    .replace(/にゃ？/g, 'わよ？')
    .replace(/……ほどほどにするわよ？/g, '……ほどほどにしなさいよ？')
    .replace(/安心するにゃ。/g, '安心しなさい。')
    .replace(/大事にするにゃ。/g, '大事にしなさいよ。')
    .replace(/見るにゃ。/g, '見ておきなさい。')
    .replace(/決めるにゃ。/g, '決めなさい。')
    .replace(/にゃ。/g, 'わ。')
    .replace(/にゃ/g, 'わ');
  return guideTopics(B).map((t) => ({ ...t, a: t.a.map(voice) }))
    .map((t) => (t.id === 'base' ? { ...t, a: ['ここは夢の入り口。上の扉からステージへ行けるわ。この夢から抜け出すには、ステージを攻略していくしかないの。', '姿見でステータス、本棚で図鑑、回想の水晶で回想部屋、オルゴールで設定。武器の棚で、持っていく武器を選ぶの。', '僧侶ちゃんは、弱さを清めたり、吸われた力を呼び戻したりしてくれるわ。……わたしたちを連れていくなら、ちゃんと守りなさいよね。', '下に並んでる女の子に話しかけると、その子のチャームポイントを調整できるわ。'] } : t));
}

/**
 * 話しかけた画面
 * @param {{ B, save, id, playSE?, purify?: (weakId) => object, levelBack?: () => object, levelInfo?: () => { drained:number, before:number, after:number }, onChange?, onClose? }} o
 */
export function openCompanionTalk({ B, save, id, playSE = () => {}, purify = null, cleanse = null, levelBack = null, levelInfo = null, onChange = null, onClose = null }) {
  const C = COMPANIONS[id];
  const p = save.persistent;
  p.companions ??= {};
  p.companions[id] ??= { join: false, lost: false };
  const st = p.companions[id];
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.5), rgba(8, 5, 12, 0.8))', backdropFilter: 'blur(3px)'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '14px', padding: '18px 22px', width: 'min(760px, 94vw)', maxHeight: '90vh', boxSizing: 'border-box', overflowY: 'auto',
    borderRadius: '18px', background: 'linear-gradient(160deg, rgba(60,30,70,.96), rgba(20,10,26,.98))', border: `2px solid ${C.ring}`, boxShadow: `0 0 26px ${C.ring}55`
  });
  root.append(panel);
  const head = el('div', '', { display: 'flex', alignItems: 'center', gap: '14px' });
  const nameBox = el('div', '', { display: 'flex', flexDirection: 'column', gap: '4px' });
  nameBox.append(el('div', C.name, { fontSize: '24px', fontWeight: 'bold', color: C.color }), kegareBar(st.kegare ?? 0));
  head.append(faceOf(id), nameBox, el('div', '', { flex: '1' }), button('閉じる（Esc）', () => finish(), { small: true }));
  const bubble = el('div', '', { padding: '14px 18px', borderRadius: '16px', background: 'rgba(255,255,255,.06)', border: `1px solid ${C.ring}55`, fontSize: '16px', lineHeight: '1.8', minHeight: '56px', color: '#fff6fb' });
  const say = (key, extra = '') => { bubble.textContent = `「${pick(C.lines[key]) ?? ''}」${extra ? `\n${extra}` : ''}`; bubble.style.whiteSpace = 'pre-wrap'; };
  const acts = el('div', '', { display: 'flex', flexWrap: 'wrap', gap: '8px' });
  const sub = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
  panel.append(head, bubble, acts, sub);

  function render() {
    acts.textContent = '';
    sub.textContent = '';
    if (id === 'priest') {
      acts.append(button(`デバフを清めてもらう${st.purifyReady === false ? '（お祈りの力が戻っていない）' : ''}`, () => showPurify(), { disabled: !purify }));
      const li = levelInfo?.();
      acts.append(button(li?.drained > 0 ? `吸われたレベルを戻してもらう（Lv${li.before} → Lv${li.after}）` : 'レベルを戻してもらう（吸われた力は無い）', () => doLevel(), { disabled: !levelBack }));
    }
    if (id === 'mage') acts.append(button('この夢のことを聞く（Q&A）', () => showQA()));
    acts.append(st.join
      ? button('今回は、待っていてもらう', () => { st.join = false; playSE('tick'); say('stay'); onChange?.(); render(); })
      : button('いっしょに来てほしいと頼む', () => askJoin(), { primary: true }));
    acts.append(el('div', st.join ? '（次の冒険に、同行する）' : '（次の冒険には、ついてこない）', { alignSelf: 'center', fontSize: '13px', color: st.join ? C.color : '#b8a8c0' }));
  }

  function askJoin() {
    playSE('heartPop');
    say('ask');
    sub.textContent = '';
    const row = el('div', '', { display: 'flex', gap: '8px' });
    row.append(
      button('それでも、お願いする', () => { st.join = true; playSE('holyChime'); say('accept', `${C.name}が、同行してくれることになった（${C.role}。攻撃には加わらない。守りきれないと、さらわれる）`); onChange?.(); render(); }, { primary: true }),
      button('……やめておく', () => { say('stay'); render(); })
    );
    sub.append(row);
  }

  function showPurify() {
    sub.textContent = '';
    if (st.purifyReady === false) { say('purifyTired'); return; }
    const list = Object.entries(p.weak ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const kegs = COMPANION_IDS.filter((cid) => !p.companions?.[cid]?.lost && (p.companions?.[cid]?.kegare ?? 0) > 0);
    if (!list.length && !kegs.length) { say('nothing'); return; }
    bubble.textContent = '「どの穢れを、清めましょうか……？ いまのわたしでは、ひとつだけです」';
    const grid = el('div', '', { display: 'flex', flexWrap: 'wrap', gap: '6px' });
    // 仲間の穢れ（2026-12-03）
    for (const cid of kegs) {
      const v = p.companions[cid].kegare;
      grid.append(button(`${cid === 'priest' ? '僧侶ちゃん自身' : COMPANIONS[cid].name}の穢れ（${kegareStage(v).label} ${Math.round(v)}）`, () => {
        const r = cleanse?.(cid);
        if (!r) return;
        st.purifyReady = false;
        playSE('holyChime');
        say(cid === 'priest' ? 'selfCleansed' : 'cleansed', `穢れ ${Math.round(r.before)} → ${Math.round(r.after)}（冒険から戻ると、またお願いできる）`);
        onChange?.();
        render();
      }, { small: true, color: kegareStage(v).color }));
    }
    for (const [wid, v] of list) {
      const label = WEAKNESSES[wid]?.label ?? wid;
      grid.append(button(`${label} ${Math.round(v)}%`, () => {
        const r = purify?.(wid);
        if (!r) return;
        st.purifyReady = false;
        playSE('holyChime');
        say('purified', `「${label}」が消えた（冒険から戻ると、またお願いできる）`);
        onChange?.();
        render();
      }, { small: true }));
    }
    sub.append(grid);
  }

  function doLevel() {
    const r = levelBack?.();
    if (!r) return;
    if (r.drained > 0) { playSE('learn'); say('leveled', `開始レベル Lv${r.before} → Lv${r.after}`); }
    else { playSE('tick'); bubble.textContent = '「いまは、吸われた力はありません。……よかった」'; }
    onChange?.();
    render();
  }

  function showQA() {
    sub.textContent = '';
    const topics = mageTopics(B);
    say('qaIntro');
    const wrap = el('div', '', { display: 'grid', gridTemplateColumns: '180px 1fr', gap: '10px', maxHeight: '46vh' });
    const list = el('div', '', { display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto' });
    const ans = el('div', '', { overflowY: 'auto', padding: '10px 14px', borderRadius: '12px', background: 'rgba(255,255,255,.05)', fontSize: '15px', lineHeight: '1.75' });
    for (const t of topics) list.append(button(t.q, () => { ans.textContent = ''; ans.append(el('div', t.q, { fontWeight: 'bold', color: C.color, marginBottom: '6px' })); for (const line of t.a) ans.append(el('p', line, { margin: '0 0 8px' })); }, { small: true }));
    wrap.append(list, ans);
    sub.append(wrap);
  }

  say('greet');
  render();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => { if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(); } };
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) finish(); });
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: finish };
}

/**
 * ステージに入る前の確認：連れていく仲間（いる子だけ）。ここでも切り替えられる
 * @param {{ B, save, stage: { no, name, color }, onGo: () => void, onCancel?: () => void, onChange?, playSE? }} o
 */
export function openStageConfirm({ B, save, stage, onGo, onCancel = null, onChange = null, playSE = () => {} }) {
  const p = save.persistent;
  p.companions ??= {};
  const ids = COMPANION_IDS.filter((id) => !p.companions[id]?.lost);
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '945', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.5), rgba(8, 5, 12, 0.82))', backdropFilter: 'blur(3px)'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px 24px', width: 'min(640px, 94vw)', boxSizing: 'border-box',
    borderRadius: '18px', background: 'linear-gradient(160deg, rgba(60,30,70,.96), rgba(20,10,26,.98))', border: `2px solid ${stage.color ?? '#ffb9dc'}`, boxShadow: '0 0 26px #ffb9dc44'
  });
  root.append(panel);
  panel.append(el('div', `ステージ${stage.no ?? ''}「${stage.name ?? ''}」へ`, { fontSize: '22px', fontWeight: 'bold', color: stage.color ?? '#ffd6ec' }));
  panel.append(el('div', '連れていく仲間（攻撃には加わらない。守りきれないと、さらわれる。次の階で助けられなければ、もう戻らない）', { fontSize: '13px', color: '#d8c8e0' }));
  const rows = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
  panel.append(rows);
  const line = el('div', '', { fontSize: '15px', minHeight: '24px', color: '#fff6fb' });
  function render() {
    rows.textContent = '';
    for (const id of ids) {
      const C = COMPANIONS[id];
      const st = (p.companions[id] ??= { join: false, lost: false });
      const r = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 10px', borderRadius: '12px', background: st.join ? `${C.ring}22` : 'rgba(255,255,255,.04)', border: `1px solid ${st.join ? C.ring : 'rgba(255,255,255,.12)'}` });
      const info = el('div', '', { flex: '1', display: 'flex', flexDirection: 'column', gap: '4px' });
      info.append(el('div', `${C.name}\n${C.role}`, { whiteSpace: 'pre-wrap', fontSize: '14px', color: C.color }), kegareBar(st.kegare ?? 0, 120));
      r.append(faceOf(id, 56), info,
        button(st.join ? '同行する ✓' : '待っている', () => {
          st.join = !st.join;
          line.textContent = `${C.name}「${pick(C.lines[st.join ? 'accept' : 'stay'])}」`;
          playSE(st.join ? 'holyChime' : 'tick');
          onChange?.();
          render();
        }, { small: true, primary: st.join }));
      rows.append(r);
    }
  }
  render();
  const going = ids.filter((id) => p.companions[id]?.join);
  line.textContent = going.length ? `${COMPANIONS[going[0]].name}「${pick(COMPANIONS[going[0]].lines.confirmGo)}」` : 'だれも連れていかない（ひとりで行く）';
  panel.append(line);
  const btns = el('div', '', { display: 'flex', gap: '10px', justifyContent: 'flex-end' });
  btns.append(button('やめる（Esc）', () => finish(false)), button('このまま出発（Enter）', () => finish(true), { primary: true }));
  panel.append(btns);
  let done = false;
  const finish = (go) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    if (go) onGo?.();
    else onCancel?.();
  };
  const onKey = (ev) => {
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(false); }
    else if (ev.code === 'Enter' || ev.code === 'NumpadEnter') { ev.preventDefault(); ev.stopPropagation(); finish(true); }
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: () => finish(false) };
}
