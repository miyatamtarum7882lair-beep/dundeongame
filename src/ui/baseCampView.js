// File: src/ui/baseCampView.js
// 拠点（ベースキャンプ）。画面いっぱいに表示し、スクロールを出さない。
//   上：ステータスの札（レベル・所持金・雪辱ポイント・堕ち度・冒険の回数）
//   左：「ダンジョンに入る」と、いまの状態（永続デバフ・堕ち度の恩恵）
//   右：施設のタイル（大きな押しやすいボタン）
// 画面が小さいときは、はみ出さないように全体を縮める（設定の大きさが上限）。
import { el, UI, PINK, GOLD, uiScaleOf } from './uiKit.js';
import { CORRUPTION, corruptionState } from '../data/corruption.js';
import { FALL_BLESSINGS, fallRpMul } from '../data/fallBlessings.js';
import { collectDebuffs } from './debuffPanel.js';
import { STAGES, STAGES_BY_ID, stageUnlocked } from '../data/stages.js';
import { heroStartLevel } from '../battle/heroBonus.js';
import { WEAPON_IDS, WEAPON_INFO, weaponUnlocked, selectedWeapon, masteryLevel } from '../data/weapons.js';
import { BASE_UPGRADES } from '../data/shopCatalog.js';

// 拠点のレイアウトの基準の大きさ（この大きさで組み、zoom で合わせる）
const BASE_W = 1180;
const BASE_H = 660;

function chip(label, value, color) {
  const c = el('div', '', {
    padding: '8px 16px', borderRadius: '12px', background: 'rgba(255,255,255,.06)', border: `1px solid ${UI.line}`,
    display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '96px'
  });
  c.append(el('div', label, { fontSize: '13px', color: UI.dim }), el('div', value, { fontSize: '20px', fontWeight: 'bold', color }));
  return c;
}

function tile({ icon, label, desc, onClick, accent = '#65546d' }) {
  const b = el('button', '', {
    display: 'grid', gridTemplateColumns: '46px 1fr', alignItems: 'center', gap: '10px', textAlign: 'left',
    padding: '12px 16px', borderRadius: '14px', cursor: 'pointer', color: '#fff', minHeight: '0',
    background: 'rgba(41,34,48,.92)', border: `1px solid ${accent}`, font: 'inherit'
  });
  b.type = 'button';
  const ic = el('div', icon, { fontSize: '30px', textAlign: 'center', color: accent === '#65546d' ? '#ffb9dc' : accent });
  const t = el('div');
  t.append(el('div', label, { fontSize: '19px', fontWeight: 'bold' }));
  if (desc) t.append(el('div', desc, { fontSize: '13px', color: UI.dim, marginTop: '2px' }));
  b.append(ic, t);
  b.addEventListener('mouseenter', () => { b.style.background = 'rgba(80,44,74,.95)'; });
  b.addEventListener('mouseleave', () => { b.style.background = 'rgba(41,34,48,.92)'; });
  b.addEventListener('click', onClick);
  return b;
}

/**
 * @param {object} o
 * @param {object} o.B
 * @param {object} o.save
 * @param {(stageId: string) => void} o.onEnter ステージに入る
 * @param {{icon, label, desc, onClick, accent?}[]} o.tiles
 * @returns {{ root: HTMLElement, fit: () => void }}
 */
export function buildBaseCamp({ B, save, onEnter, tiles }) {
  const run = save.currentRun;
  const p = save.persistent;
  const cs = corruptionState(p);
  const root = el('main', '', {
    position: 'fixed', inset: '0', zIndex: '900', overflow: 'hidden', color: '#fff', fontFamily: B.ui.fontFamily,
    background: 'radial-gradient(ellipse at 30% 40%, rgba(70, 30, 70, 0.96), rgba(6, 5, 12, 0.99))'
  });
  const stage = el('div', '', {
    width: `${BASE_W}px`, height: `${BASE_H}px`, display: 'grid', gridTemplateRows: 'auto 1fr', gap: '16px',
    padding: '20px 24px', boxSizing: 'border-box', position: 'absolute', left: '50%', top: '50%', transformOrigin: 'center'
  });
  root.append(stage);

  // 上：見出しと札
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'nowrap' });
  const title = el('div');
  title.append(el('div', '夢の入り口', { fontSize: '36px', fontWeight: 'bold', letterSpacing: '.08em' }),
    el('div', '魔王を倒した勇者は、夢魔の夢に囚われた。HP が尽きるか、レベルが 1 まで吸われたら、夢の中で一生を過ごすことになる。抜け出して、目を覚まそう', { fontSize: '13px', color: UI.dim, maxWidth: '560px', lineHeight: '1.4' }));
  top.append(title, el('div', '', { flex: '1' }));
  top.append(
    chip('勇者のレベル', `Lv${heroStartLevel(p, B)}`, '#fff'),
    chip('雪辱ポイント', `${p.rp ?? 0}`, '#9fe3ff'),
    chip('堕ち度', cs.level ? `${'♥'.repeat(cs.level)} ${CORRUPTION.names[cs.level]}` : '—', CORRUPTION.colors[cs.level] ?? PINK),
    chip('冒険の回数', `${p.runCount ?? 0} 回`, '#fff')
  );
  stage.append(top);

  // 本体：左（出発と状態）・右（施設）
  const main = el('div', '', { display: 'grid', gridTemplateColumns: '400px 1fr', gap: '18px', minHeight: '0' });
  stage.append(main);

  const left = el('div', '', { display: 'grid', gridTemplateRows: 'auto auto 1fr', gap: '12px', minHeight: '0' });
  // 冒険に出る：ステージを選ぶ（2×2）。まだ入れないステージは、解放の条件を出す
  const go = el('div', '', { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' });
  for (const s of STAGES) {
    const open = stageUnlocked(p, s.id);
    const clears = p.stageClears?.[s.id] ?? 0;
    const card = el('button', '', {
      padding: '12px 10px', borderRadius: '14px', cursor: open ? 'pointer' : 'default', color: '#fff', font: 'inherit', textAlign: 'left',
      background: open ? `linear-gradient(135deg, ${s.color}55, rgba(60,30,70,.85))` : 'rgba(255,255,255,.04)',
      border: `2px solid ${open ? s.color : 'rgba(255,255,255,.12)'}`, boxShadow: open ? `0 0 18px ${s.color}55` : 'none', opacity: open ? '1' : '0.55',
      minHeight: '92px', display: 'flex', flexDirection: 'column', gap: '3px'
    });
    card.type = 'button';
    card.disabled = !open;
    const need = s.unlockAfter ? STAGES_BY_ID[s.unlockAfter] : null;
    const sub = s.planned ? '準備中' : open ? s.desc : `ステージ${need?.no}「${need?.name}」をクリアすると入れる`;
    card.append(
      el('div', `ステージ${s.no}`, { fontSize: '12px', color: open ? s.color : UI.dim, fontWeight: 'bold' }),
      el('div', open || !s.planned ? `♥ ${s.name}` : '？？？', { fontSize: '17px', fontWeight: 'bold' }),
      el('div', sub, { fontSize: '11px', color: '#ffe3f2', lineHeight: '1.35' }),
      ...(clears ? [el('div', `クリア ${clears} 回`, { fontSize: '11px', color: GOLD })] : [])
    );
    if (open) card.addEventListener('click', () => onEnter(s.id));
    go.append(card);
  }
  left.append(go);

  // 持っていく武器（剣のほかは、雪辱ポイントの「◯の開放」で選べるようになる）
  const wbox = el('div', '', {
    borderRadius: '14px', background: 'rgba(255,255,255,.05)', border: `1px solid ${UI.line}`, padding: '10px 12px',
    display: 'flex', flexDirection: 'column', gap: '6px'
  });
  const wrow = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' });
  const wdesc = el('div', '', { fontSize: '12px', color: '#ffe3f2', lineHeight: '1.4', minHeight: '34px' });
  const renderWeapons = () => {
    wrow.textContent = '';
    const cur = selectedWeapon(p);
    for (const id of WEAPON_IDS) {
      const info = WEAPON_INFO[id];
      const open = weaponUnlocked(p, id);
      const on = id === cur;
      const b = el('button', '', {
        padding: '6px 2px', borderRadius: '10px', cursor: open ? 'pointer' : 'default', font: 'inherit', color: '#fff',
        background: on ? `linear-gradient(135deg, ${info.color}66, rgba(60,30,70,.9))` : 'rgba(255,255,255,.05)',
        border: `2px solid ${on ? info.color : open ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.08)'}`, opacity: open ? '1' : '0.5',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1px'
      });
      b.type = 'button';
      b.disabled = !open;
      const mv = masteryLevel(p, id);
      b.append(el('div', open ? info.glyph : '🔒', { fontSize: '20px', fontWeight: 'bold', color: open ? info.color : UI.dim }),
        el('div', open ? `${B.weapons[id].name}${mv ? ` ★${mv}` : ''}` : `${BASE_UPGRADES[info.unlock]?.cost?.(0) ?? '?'}pt`, { fontSize: '11px', color: open ? '#fff' : UI.dim }));
      b.title = open ? `${B.weapons[id].name}：${info.reach}。${info.style}` : `拠点の強化「${BASE_UPGRADES[info.unlock]?.name}」で開放`;
      if (open) b.addEventListener('click', () => { p.selectedWeapon = id; renderWeapons(); });
      wrow.append(b);
    }
    const info = WEAPON_INFO[cur];
    wdesc.textContent = `${B.weapons[cur].name}（攻撃力 ${B.weapons[cur].attack}）：${info.reach}。${info.trait}`;
  };
  renderWeapons();
  wbox.append(el('div', '持っていく武器', { fontSize: '14px', fontWeight: 'bold', color: UI.head }), wrow, wdesc);
  left.append(wbox);

  // いまの状態（はみ出す分は省く）
  const state = el('div', '', {
    borderRadius: '14px', background: 'rgba(255,255,255,.05)', border: `1px solid ${UI.line}`, padding: '14px 16px',
    display: 'flex', flexDirection: 'column', gap: '6px', overflow: 'hidden', minHeight: '0'
  });
  state.append(el('div', 'いまの状態', { fontSize: '17px', fontWeight: 'bold', color: UI.head }));
  const debuffs = collectDebuffs(p, B);
  state.append(el('div', debuffs.length ? `永続デバフ ${debuffs.length} 個` : '永続デバフ：まだ何も刻まれていない', { fontSize: '15px', color: debuffs.length ? PINK : UI.dim }));
  const SHOW = 16;
  const debuffGrid = el('div', '', { display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: '10px', rowGap: '2px' });
  for (const d of debuffs.slice(0, SHOW)) debuffGrid.append(el('div', `♡ ${d.label}`, { fontSize: '13px', color: '#ffc4e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }));
  if (debuffs.length) state.append(debuffGrid);
  if (debuffs.length > SHOW) state.append(el('div', `ほか ${debuffs.length - SHOW} 個（ステータスで確認）`, { fontSize: '13px', color: UI.dim }));
  state.append(el('div', `雪辱ポイント ×${fallRpMul(p, B).toFixed(2)}`, { fontSize: '15px', color: '#9fe3ff', marginTop: '6px' }));
  const blessings = FALL_BLESSINGS.filter((b) => cs.level >= b.level);
  state.append(el('div', blessings.length ? `堕ち度の恩恵：${blessings.map((b) => b.name).join('・')}` : '堕ち度の恩恵：まだない', { fontSize: '14px', color: blessings.length ? PINK : UI.dim }));
  left.append(state);
  main.append(left);

  // 施設のタイル（行数に合わせて高さを分ける）
  const cols = 2;
  const rows = Math.ceil(tiles.length / cols);
  const grid = el('div', '', {
    display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, gap: '12px', minHeight: '0'
  });
  for (const t of tiles) grid.append(tile(t));
  main.append(grid);

  // 画面に合わせる：設定の大きさを上限に、はみ出さないように縮める（スクロールを出さない）
  const fit = () => {
    const want = uiScaleOf(save) / 1.2;   // 「大きい」で、この基準の大きさ
    const k = Math.min(want, window.innerWidth / BASE_W, window.innerHeight / BASE_H);
    stage.style.transform = `translate(-50%, -50%) scale(${k})`;
  };
  fit();
  window.addEventListener('resize', fit);
  root.addEventListener('remove-listeners', () => window.removeEventListener('resize', fit));
  return { root, fit };
}
