// File: src/ui/titleDebugPanel.js
// デバッグの立て札（2026-12-03：作り直し。前は出現頻度のスライダー・持ち物・永続デバフ・初期化などを全部並べていて、多すぎた）
//   必要なものだけ：雪辱ポイント・仲間の連れ戻し・仲間の穢れ・すべてのステージ・この子だけ出す・敵を出現させない・女の子のスキルウェブ（2026-12-06）
//   設定は永続側（persistent）に、すぐ書く。持ち物・お金は、メニューのデバッグ欄（ui/inventoryDebug.js）で
import { ENEMIES } from '../data/enemies.js';
import { STAGES } from '../data/stages.js';
import { COMPANIONS, COMPANION_IDS, kegareStage } from '../data/companions.js';
import { runDebugAction } from '../core/debugTools.js';
import { TRAIN_STATS, STAT_LABEL, trainLv, setTrainLv, statText, TRAIN_PARTS, clampResist } from '../battle/heroTrain.js';
import { ATTRS } from '../data/enemies.js';

const make = (tag, text = '') => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

const BTN = { padding: '6px 12px', cursor: 'pointer', color: '#fff', background: '#4a2a55', border: '1px solid #d88db8', borderRadius: '7px', fontWeight: '600', fontSize: '13px' };

function addRow(parent, labelText, ...controls) {
  const row = make('div');
  Object.assign(row.style, { display: 'grid', gridTemplateColumns: '150px 1fr', gap: '12px', alignItems: 'center', padding: '6px 0', color: '#f5eafa' });
  const right = make('div');
  Object.assign(right.style, { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' });
  right.append(...controls);
  row.append(make('span', labelText), right);
  parent.append(row);
  return right;
}

function numberControl(value, min, max, onChange, width = '110px') {
  const input = make('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = '1';
  input.value = String(value);
  Object.assign(input.style, { width, boxSizing: 'border-box', padding: '6px' });
  input.addEventListener('change', () => {
    const next = Math.max(min, Math.min(max, Math.round(Number(input.value) || 0)));
    input.value = String(next);
    onChange(next);
  });
  return input;
}

function button(text, onClick) {
  const b = make('button', text);
  b.type = 'button';
  Object.assign(b.style, BTN);
  b.addEventListener('click', onClick);
  return b;
}

function section(parent, title) {
  const block = make('section');
  Object.assign(block.style, { borderTop: '1px solid #59435e', paddingTop: '10px', marginTop: '10px' });
  const heading = make('h3', title);
  Object.assign(heading.style, { margin: '0 0 4px', fontSize: '15px', color: '#ffb9dc' });
  block.append(heading);
  parent.append(block);
  return block;
}

/** デバッグの立て札（拠点・タイトル・メニューから）。onClose(changed)：changed.companions は、仲間を連れ戻したか */
export function openTitleDebugPanel({ save, B, onClose, resistOffset = null, resistClamp = null }) {
  const p = save.persistent;
  const options = (p.debugSettings ??= {});
  const changed = { companions: false };
  const overlay = make('div');
  Object.assign(overlay.style, {
    position: 'absolute', inset: '0', display: 'grid', placeItems: 'center', padding: '16px',
    boxSizing: 'border-box', background: 'rgba(4, 3, 8, .86)', zIndex: '2'
  });
  const panel = make('section');
  Object.assign(panel.style, {
    width: 'min(560px, 100%)', maxHeight: 'min(88vh, 760px)', overflowY: 'auto', padding: '20px',
    boxSizing: 'border-box', borderRadius: '12px', color: '#fff', background: '#17111f',
    border: '1px solid #9d668d', textAlign: 'left', font: `14px ${B.ui.fontFamily}`
  });
  const heading = make('h2', 'デバッグの立て札');
  Object.assign(heading.style, { margin: '0 0 2px', textAlign: 'center' });
  panel.append(heading);

  // ---- 雪辱ポイント ----
  const rpSec = section(panel, '雪辱ポイント');
  const rp = numberControl(p.rp ?? 0, 0, 9999999, (v) => { p.rp = v; }, '140px');
  addRow(rpSec, '持っている量', rp,
    button('+100', () => { p.rp = (p.rp ?? 0) + 100; rp.value = String(p.rp); }),
    button('+1000', () => { p.rp = (p.rp ?? 0) + 1000; rp.value = String(p.rp); }));

  // ---- 鍛錬（2026-12-12）：無制限に伸ばす（1 周に 1 回の制限・段の上限を外す）・値を直接いじる ----
  const trSec = section(panel, '鍛錬');
  const unl = make('input');
  unl.type = 'checkbox';
  unl.checked = Boolean(options.trainUnlimited);
  unl.addEventListener('change', () => { options.trainUnlimited = unl.checked; });
  const unlLabel = make('label');
  Object.assign(unlLabel.style, { display: 'flex', gap: '6px', alignItems: 'center', cursor: 'pointer' });
  unlLabel.append(unl, make('span', '何度でも鍛えられる・上限なし（稽古・鍛錬の柱）'));
  addRow(trSec, '無制限', unlLabel);
  for (const key of TRAIN_STATS) {
    const show = make('span');
    Object.assign(show.style, { color: '#ffd6ec', minWidth: '70px' });
    const sync = () => { show.textContent = statText(p, B, key); };
    const num = numberControl(trainLv(p, key), 0, 99999, (v) => { setTrainLv(p, key, v); sync(); }, '90px');
    const bump = (d) => () => { setTrainLv(p, key, trainLv(p, key) + d); num.value = String(trainLv(p, key)); sync(); };
    sync();
    addRow(trSec, `　${STAT_LABEL[key]}（段）`, num, button('+1', bump(1)), button('+10', bump(10)), show);
  }
  p.resistances ??= {};
  // 2026-12-13：左の耐性の表示（装備・技能・レリック・拠点の強化を足した値）で見せて、その値になるように素の値を書く（前は素の値で、表示とずれていた）
  for (const a of TRAIN_PARTS) {
    const off = () => resistOffset?.(a) ?? 0;
    const shown = () => (resistClamp ?? clampResist)((p.resistances[a] ?? 0) + off());
    const write = (target) => { const t = clampResist(target); p.resistances[a] = Math.round(t - off()); };
    const num = numberControl(shown(), -100, 100, (v) => { write(v); num.value = String(shown()); }, '90px');
    const set = (v) => () => { write(v); num.value = String(shown()); };
    const note = make('span', off() ? `（装備・技能などの ${off() > 0 ? '+' : '−'}${Math.abs(off())} 込み）` : '');
    Object.assign(note.style, { color: '#c9a8c0', fontSize: '12px' });
    addRow(trSec, `　${ATTRS[a]?.label ?? a}の耐性`, num, button('-100', set(-100)), button('0', set(0)), button('+100', set(100)), note);
  }

  // ---- 仲間：連れ戻し・穢れ ----
  const compSec = section(panel, '仲間（連れ戻し・穢れ）');
  p.companions ??= {};
  for (const id of COMPANION_IDS) {
    const C = COMPANIONS[id];
    const st = (p.companions[id] ??= { join: false, lost: false, kegare: 0 });
    const state = make('span');
    Object.assign(state.style, { minWidth: '110px', fontSize: '13px' });
    const back = button('連れ戻す', () => {
      st.lost = false;
      st.join = false;
      if (id === 'priest') st.purifyReady = true;
      changed.companions = true;
      paint();
    });
    const paint = () => {
      state.textContent = st.lost ? 'さらわれたまま' : st.join ? '拠点にいる（同行）' : '拠点にいる';
      state.style.color = st.lost ? '#ff7a9a' : '#bfe8c8';
      back.disabled = !st.lost;
      back.style.opacity = st.lost ? '1' : '0.4';
    };
    paint();
    addRow(compSec, C.name, state, back);
    const label = make('span');
    Object.assign(label.style, { fontSize: '13px', minWidth: '90px' });
    const paintKegare = () => {
      const s = kegareStage(st.kegare ?? 0);
      label.textContent = s.label;
      label.style.color = s.color;
    };
    const kg = numberControl(st.kegare ?? 0, 0, 100, (v) => { st.kegare = v; paintKegare(); }, '80px');
    const setKg = (v) => () => { st.kegare = v; kg.value = String(v); paintKegare(); };
    paintKegare();
    addRow(compSec, '　穢れ（0〜100）', kg, label, button('0', setKg(0)), button('50', setKg(50)), button('100', setKg(100)));
  }

  // ---- ステージ ----
  const stageSec = section(panel, 'ステージ');
  const allStages = make('input');
  allStages.type = 'checkbox';
  allStages.checked = Boolean(options.allStages);
  allStages.addEventListener('change', () => { options.allStages = allStages.checked; });
  addRow(stageSec, 'すべて選べる', allStages);

  // ---- この子だけ出す（前の、敵ごとの出現頻度のスライダーの代わり）----
  const spawnSec = section(panel, '出現する子');
  const sel = make('select');
  Object.assign(sel.style, { width: '100%', padding: '6px' });
  const none = make('option', 'ふつう（全員）');
  none.value = '';
  sel.append(none);
  for (const s of STAGES.filter((x) => !x.planned)) {
    const grp = make('optgroup');
    grp.label = `ステージ${s.no} ${s.name}`;
    for (const e of ENEMIES.filter((x) => (x.stage ?? 1) === s.no && B.dungeon.enemySpecies.includes(x.id) && !x.npcOnly)) {
      const o = make('option', e.name);
      o.value = e.id;
      grp.append(o);
    }
    if (grp.children.length) sel.append(grp);
  }
  sel.value = options.onlyGirl ?? '';
  sel.addEventListener('change', () => {
    const id = sel.value || null;
    options.onlyGirl = id;
    options.stageSpawnWeights = {};
    options.enemySpawnWeights = {};
    if (id) for (const sp of B.dungeon.enemySpecies) options.enemySpawnWeights[sp] = sp === id ? 1 : 0;
  });
  addRow(spawnSec, 'この子だけ出す', sel);
  // 敵を出現させない（2026-12-03）：次の階から。階の最初の子も、あとから来る子も、呼ばれて来る子も出ない
  const noEnemies = make('input');
  noEnemies.type = 'checkbox';
  noEnemies.checked = Boolean(options.noEnemies);
  noEnemies.addEventListener('change', () => { options.noEnemies = noEnemies.checked; });
  addRow(spawnSec, '敵を出現させない', noEnemies);
  const hint = make('p', 'どちらも次の階から。「この子だけ出す」をふつうに戻すと、出現の調整はすべて消えます');
  Object.assign(hint.style, { margin: '2px 0 0', fontSize: '12px', color: '#cbbbd0' });
  spawnSec.append(hint);

  // ---- 女の子のスキルウェブ（2026-12-06）----
  const webSec = section(panel, '女の子のスキルウェブ');
  const webMsg = make('p');
  Object.assign(webMsg.style, { margin: '4px 0 0', fontSize: '12px', color: '#ffd36b', minHeight: '16px' });
  const webRun = (id, ask) => () => {
    if (ask && !window.confirm(ask)) return;
    webMsg.textContent = runDebugAction(id, save, B).message;
  };
  addRow(webSec, 'すべての子', button('スキルウェブをすべて消す', webRun('clearGirlWebsAll', '女の子のスキルウェブを、すべて消しますか？')),
    button('全員を魔性にする', webRun('perfectGirlsAll', null)));
  webSec.append(webMsg);

  const back = button('保存して戻る', () => onClose?.(changed));
  Object.assign(back.style, { width: '100%', marginTop: '16px', padding: '11px', background: '#713d76', font: `600 15px ${B.ui.fontFamily}` });
  panel.append(back);
  overlay.append(panel);
  return overlay;
}
