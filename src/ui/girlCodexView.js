// File: src/ui/girlCodexView.js
// 拠点の立ち姿から開く、その子の図鑑ページ（チャームポイントを設定したあと）。
// 2026-12-15：スクロールを減らす 3 段組み。左：絵と性格／真ん中：スキルウェブ（残りの高さいっぱい）／右：記録・組み合わせ・技
//   入りきらないときだけ、その段の中でスクロールする（ページ全体は動かさない）。一枚絵が無い子は、ドット絵で
//   左：一枚絵と、設定したチャームポイントの印・性格
//   右：戦いの記録（負けた回数・負けた階）・スキルウェブ（大きく。ノードを選ぶと効果）・技
//   上の帯：「全体図」「チャームポイントを設定し直す」「閉じる（Esc）」
import { el, card, rowGrid } from './uiKit.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { themeOf } from '../data/enemyThemes.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { getCharmPoints } from '../data/charmPoint.js';
import { ENEMY_PROFILES } from '../data/enemyProfiles.js';
import { STAGES_BY_ID, stageLabel } from '../data/stages.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_TREES, ZONES, ZONE_SIZE, branchLabel } from '../data/skillTrees.js';
import { CONDITIONS } from '../data/conditioning.js';
import { CLIMAX_KINDS } from '../data/climaxKinds.js';
import { treeView, wantBranch, webOpenCount, WEB_NODE_TOTAL, treeSkillsOf } from '../battle/skillTree.js';
import { getMarkScore, markTier, MARK_TIER_NAMES } from '../battle/learning.js';
import { buildWebCard } from './webCard.js';
import { withSpriteFallback, isSpriteArt } from './girlArt.js';
import { LINEAGES, lineageOf } from '../data/lineages.js';
import { weakTo } from '../battle/weakness.js';
import { combosWith } from '../data/girlCombos.js';

const PINK = '#ff7ab8';

/** その子の、プレイヤーが決めたチャームポイントがあるか（立ち姿から図鑑を開くかどうか） */
export function hasCharmSetup(persistent, id) {
  return Boolean(persistent?.charmPoints?.[id]?.length);
}

/**
 * @param {{ save, B, id, loadPortrait: (id) => Promise<HTMLImageElement|null>, onRecharm: () => void, onClose: () => void }} o
 */
export function openGirlCodex({ save, B, id, loadPortrait, onRecharm, onClose, onMap = null }) {
  const p = save.persistent;
  const def = ENEMIES_BY_ID[id];
  const th = themeOf(id);
  const entry = p.codex?.entries?.[id] ?? {};

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column',
    background: `radial-gradient(ellipse at 18% 30%, ${th.main}22, transparent 55%), radial-gradient(ellipse at 80% 90%, #7a3fa022, transparent 60%), rgba(12,8,18,0.97)`, color: '#fff', fontSize: '14px'
  });
  root.classList.add('rich-backdrop');
  // ---- 上の帯 ----
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 16px', borderBottom: `2px solid ${th.main}66`, flexWrap: 'wrap', background: `linear-gradient(90deg, ${th.main}26, rgba(0,0,0,0) 60%)`, boxShadow: `0 6px 20px rgba(0,0,0,.35)` });
  top.append(el('div', '敵図鑑', { color: '#cbbbd0', fontSize: '13px' }));
  top.append(el('div', def?.name ?? id, { fontSize: '26px', fontWeight: '900', color: th.main, letterSpacing: '.04em', textShadow: `0 0 14px ${th.main}99` }));
  top.append(el('div', `チャームポイント：${charmAttrsOf(id).map((a) => ATTRS[a]?.label ?? a).join('・')}`, { color: th.glow }));
  top.append(el('div', '', { flex: '1' }));
  const lin = lineageOf(id);
  if (lin) top.append(el('div', `系統：${LINEAGES[lin].name}`, { color: LINEAGES[lin].color, fontSize: '13px' }));
  if (onMap) top.append(pill('全体図', '#8a6bb0', () => { close(); onMap(); }));
  const recharm = pill('チャームポイントを設定し直す', th.main, () => { close(); onRecharm(); });
  const closeBtn = pill('閉じる（Esc）', '#6b5a75', () => { close(); onClose(); });
  top.append(recharm, closeBtn);
  root.append(top);

  const body = el('div', '', {
    flex: '1', minHeight: '0', overflow: 'auto', display: 'grid', gap: '14px', padding: '12px 14px',
    gridTemplateColumns: 'minmax(220px, 300px) minmax(380px, 1fr) minmax(300px, 400px)', gridTemplateRows: 'minmax(0, 1fr)'
  });
  root.append(body);
  const column = () => el('div', '', { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0', minHeight: '0', overflowY: 'auto', paddingRight: '2px' });

  // ---- 左：一枚絵とチャームポイント・性格 ----
  const left = column();
  const W = 320;
  const H = 440;
  const art = el('canvas', '', {
    width: '100%', maxWidth: `${W}px`, maxHeight: 'calc(100vh - 300px)', objectFit: 'contain', alignSelf: 'center', flexShrink: '0', boxSizing: 'border-box',
    borderRadius: '14px', background: `radial-gradient(ellipse at 50% 70%, ${th.main}33, #110c16 70%)`, border: `2px solid ${th.main}`, boxShadow: `0 0 24px ${th.main}55`
  });
  art.width = W;
  art.height = H;
  left.append(art);
  void withSpriteFallback(loadPortrait)(id).then((img) => drawPortrait(art, img, p, id, B, th)).catch(() => drawPortrait(art, null, p, id, B, th));
  const pr = ENEMY_PROFILES[id];
  if (pr) {
    const prof = card('性格', { compact: true });
    prof.append(el('div', pr.archetype, { fontWeight: 'bold', color: '#ffd6ec', marginBottom: '4px' }));
    for (const t of pr.traits) prof.append(el('div', `♡ ${t}`, { color: '#d9c4e0', fontSize: '13px' }));
    prof.append(el('div', `一人称「${pr.firstPerson}」・呼び方「${pr.heroCall}」`, { color: '#bba', fontSize: '12px', marginTop: '4px' }));
    left.append(prof);
  }
  body.append(left);

  // ---- 右 ----
  const mid = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '0', minHeight: '0' });
  const right = column();
  body.append(mid, right);

  // 戦いの記録
  const rec = card('戦いの記録', { compact: true });
  const tiles = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', marginBottom: '8px' });
  tiles.append(tile('出会った', entry.encounters ?? 0, '#cbbbd0'), tile('倒した', entry.kills ?? 0, '#9fe3ff'), tile('負けた', entry.defeats ?? 0, PINK));
  rec.append(tiles);
  rec.append(el('div', '負けた階', { fontWeight: 'bold', color: PINK, margin: '4px 0' }));
  const floors = Object.entries(entry.defeatFloors ?? {})
    .map(([k, n]) => { const [st, f] = k.split(':'); return { st, f: Number(f), n, no: STAGES_BY_ID[st]?.no ?? 99 }; })
    .sort((a, b) => a.no - b.no || a.f - b.f);
  if (!floors.length) {
    rec.append(el('div', (entry.defeats ?? 0) > 0 ? '（負けた階の記録は、これから残ります）' : 'まだ負けていない', { color: '#cbbbd0', fontSize: '13px' }));
  } else {
    const max = Math.max(...floors.map((x) => x.n));
    const list = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '4px 10px', alignItems: 'center', fontSize: '13px' });
    for (const x of floors) {
      const s = STAGES_BY_ID[x.st];
      list.append(el('span', `${s ? stageLabel(s) : 'ステージ?'}「${s?.short ?? x.st}」${x.f}階`, { color: '#ffd6ec' }));
      const track = el('div', '', { height: '10px', borderRadius: '5px', background: 'rgba(255,255,255,.08)', overflow: 'hidden' });
      track.append(el('div', '', { width: `${Math.round((x.n / max) * 100)}%`, height: '100%', background: `linear-gradient(90deg, ${th.main}, ${PINK})` }));
      list.append(track, el('span', `${x.n} 回`, { color: PINK, fontWeight: 'bold' }));
    }
    rec.append(list);
    const first = floors.reduce((a, b) => (a.no < b.no || (a.no === b.no && a.f < b.f) ? a : b));
    rec.append(el('div', `いちばん浅いところで負けたのは、ステージ${STAGES_BY_ID[first.st]?.no ?? '?'}の ${first.f} 階`, { color: '#cbbbd0', fontSize: '12px', marginTop: '6px' }));
  }
  const row = rowGrid(rec, { fontSize: 12, labelMin: 120 });
  const drained = Math.round(p.drainedBy?.[id] ?? 0);
  row('あなたから吸った経験値', drained ? drained.toLocaleString() : 'まだ吸われていない', drained ? '#d7b5ff' : '#fff0f7');
  const score = getMarkScore(p, id);
  row('カモだと思われている度合い', `${score}（${MARK_TIER_NAMES[markTier(score, B)] ?? ''}）`, th.main);
  const wk = weakTo(p, id);
  row('この子への弱さ', wk > 1.0001 ? `吸われる量 ×${wk.toFixed(2)}` : 'なし', wk > 1.0001 ? PINK : '#fff0f7');
  const condId = Object.keys(CONDITIONS).find((c) => CONDITIONS[c].source === id);
  if (condId) {
    const stage = p.conditioning?.[condId]?.stage ?? 0;
    row('この子の蓄積デバフ', `${CONDITIONS[condId].name}${stage ? `（永続 ${['', 'I', 'II', 'III', 'IV', 'V'][stage]}）` : ''}`, stage ? PINK : '#fff0f7');
  }
  right.append(rec);

  // スキルウェブ
  const tv = treeView(p, id, B);
  if (tv) {
    const want = wantBranch(p, id, B);
    const open = webOpenCount(p, id, B);
    const sum = el('div', '', { display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', margin: '0 0 -4px' });
    sum.append(el('div', `開いたノード ${open} / ${WEB_NODE_TOTAL}`, { fontSize: '18px', fontWeight: 'bold', color: tv.complete ? '#ffd36b' : th.main }));
    // 周回：1 周目を回り終えたら、いまの周（回り終えたら「◯周 回り終えた」）
    if (tv.lapsDone >= 1) sum.append(el('div', tv.lapsDone >= tv.lapMax ? `${tv.lapMax} 周 回り終えた（極み）` : `${tv.lap} 周目`, { fontSize: '16px', fontWeight: 'bold', color: tv.lapColor, padding: '2px 10px', borderRadius: '999px', border: `1px solid ${tv.lapColor}` }));
    if (want) sum.append(el('div', `いま伸ばしたがっているゾーン：${ZONES[want].label}（${branchLabel(id, want)}）`, { color: ZONES[want].color, fontSize: '13px' }));
    mid.append(sum);
    const wc = buildWebCard(tv, { save, B, id, fill: true });
    Object.assign(wc.style, { flex: '1', minHeight: '0', display: 'flex', flexDirection: 'column', marginBottom: '0' });
    mid.append(wc);
  }

  // 組み合わせ（2026-11-28。data/girlCombos.js）：その子の入った組・組の絆・組の癖
  const mine = combosWith(id);
  if (mine.length) {
    const cb = card(`組み合わせ（${mine.length} 組）`, { compact: true });
    const G = B.girlCombo ?? {};
    const need = G.bond?.need ?? [];
    const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 8px', fontSize: '12px', alignItems: 'center' });
    for (const E of mine) {
      const pts = p.comboBonds?.[E.id] ?? 0;
      const bond = need.filter((n) => pts >= n).length;
      const nextNeed = need[bond];
      const mark = p.debuffs?.comboMarks?.[E.id] ?? 0;
      const partners = E.members.filter((m) => m !== id).map((m) => ENEMIES_BY_ID[m]?.name ?? m).join('・');
      grid.append(el('span', E.members.length >= 3 ? '3 人組' : '2 人組', { color: E.members.length >= 3 ? '#ffd36b' : '#bba' }));
      const name = el('span', '', { minWidth: '0' });
      name.append(el('span', E.name, { fontWeight: 'bold', color: th.main }), el('span', `　× ${partners}`, { color: '#d9c4e0' }), el('span', E.climax ? '　果てる' : bond >= 5 ? '　果てる（絆の極み）' : '　果てない（我慢 1 で止まる）', { color: E.climax || bond >= 5 ? PINK : '#9fe3ff', fontSize: '12px' }));
      grid.append(name);
      const sub = el('div', '', { gridColumn: '2', display: 'flex', gap: '10px', marginBottom: '4px' });
      sub.append(el('span', `絆 ${'♥'.repeat(bond)}${'♡'.repeat(Math.max(0, 5 - bond))}${nextNeed ? `（あと ${nextNeed - pts}）` : '（極み）'}`, { color: bond ? '#ffd36b' : '#8a7a92', fontSize: '11px' }));
      if (mark) sub.append(el('span', `癖 ${mark} 段`, { color: PINK, fontSize: '11px' }));
      grid.append(sub);
    }
    cb.append(grid);
    const note = el('div', '絆の効果（カーソルを合わせると説明）', { color: '#9c8aa3', fontSize: '11px', marginTop: '6px', cursor: 'help' });
    note.title = '絆：その組の組み合わせ技を受けるほど深まる。1 段 技 ×1.1／2 段 相方を連れてきやすい／3 段 構えやすい／4 段 効果が強い／5 段 極み（果てない組も果てる・交代搾り 2 回・技 ×1.25）';
    cb.append(note);
    right.append(cb);
  }

  // 技
  const sk = card('技', { compact: true });
  const learned = new Set(tv ? treeSkillsOf(p, id, B) : []);   // ウェブで覚えた技（周回中の見た目に左右されない）
  const treeSkillIds = SKILL_TREES[id] ? ['charm', 'cruel', 'tease'].flatMap((b) => SKILL_TREES[id][b]).flatMap((n) => n.effects ?? []).filter((e) => e.kind === 'skill').map((e) => e.id) : [];
  const listS = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '2px 10px', fontSize: '13px', alignItems: 'baseline' });
  const kinds = [[def?.normalSkill, '通常'], ...(def?.bindSkills ?? []).map((s) => [s, '拘束']), ...(def?.skills ?? []).map((s) => [s, '必殺技']), ...treeSkillIds.map((s) => [s, 'ウェブ'])].filter(([s]) => s);
  for (const [sid, kind] of kinds) {
    const lost = entry.defeatsBySkill?.[sid] ?? 0;
    const locked = kind === 'ウェブ' && !learned.has(sid);
    listS.append(el('span', kind, { color: '#bba' }));
    listS.append(el('span', DEFEAT_SKILLS[sid]?.name ?? sid, { fontWeight: 'bold', color: locked ? '#8a7a92' : '#fff' }));
    const st = [locked ? 'まだ覚えていない' : kind === 'ウェブ' ? '覚えた' : '', lost ? `この技で ${lost} 回負けた` : ''].filter(Boolean).join('・');
    if (st) listS.append(el('span', ''), el('span', st, { color: lost ? PINK : '#cbbbd0', fontSize: '11px', marginTop: '-2px', marginBottom: '2px' }));
  }
  sk.append(listS);
  right.append(sk);

  for (const c of [...left.children, ...right.children]) c.style.marginBottom = '0';   // 段の中は gap で空ける（カードの下の余白と二重にしない）

  // ---- 開く・閉じる ----
  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    close();
    onClose();
  };
  function close() {
    window.removeEventListener('keydown', onKey, true);
    root.remove();
  }
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { close };
}

function pill(label, color, onClick) {
  const b = el('button', label, {
    padding: '8px 16px', borderRadius: '999px', cursor: 'pointer', color: '#fff', font: 'inherit', fontSize: '14px', fontWeight: 'bold',
    background: `${color}55`, border: `1px solid ${color}`
  });
  b.type = 'button';
  b.classList.add('rich-btn');
  b.addEventListener('click', onClick);
  return b;
}

function tile(label, n, color) {
  const t = el('div', '', { padding: '6px 8px', borderRadius: '10px', background: `linear-gradient(180deg, ${color}1f, rgba(255,255,255,.03))`, border: `1px solid ${color}55`, textAlign: 'center' });
  t.append(el('div', label, { fontSize: '11px', color: '#cbbbd0' }));
  t.append(el('div', `${n} 回`, { fontSize: '20px', fontWeight: 'bold', color, textShadow: `0 0 10px ${color}66` }));
  return t;
}

/** 一枚絵と、チャームポイントの印（部位の名前つきの輪） */
function drawPortrait(canvas, img, p, id, B, th) {
  const g = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  g.fillStyle = '#110c16';
  g.fillRect(0, 0, W, H);
  if (!img) {
    g.fillStyle = '#8a7a92';
    g.font = '14px sans-serif';
    g.textAlign = 'center';
    g.fillText('一枚絵がありません', W / 2, H / 2);
    return;
  }
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (isSpriteArt(img)) {
    // ドット絵（一枚絵が無い子）：ぼかさず、整数倍で。チャームポイントの印は、一枚絵の位置なので描かない
    const k = Math.min(W / iw, (H - 20) / ih);
    g.imageSmoothingEnabled = k < 1;   // 縮めるときだけ補間（細い線が抜けないように）
    g.imageSmoothingQuality = 'high';
    const grd = g.createRadialGradient(W / 2, H * 0.62, 10, W / 2, H * 0.62, W * 0.7);
    grd.addColorStop(0, `${th.main}44`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    g.drawImage(img, (W - iw * k) / 2, H - 10 - ih * k, iw * k, ih * k);
    return;
  }
  const s = Math.min(W / iw, H / ih);
  const dw = iw * s;
  const dh = ih * s;
  const ox = (W - dw) / 2;
  const oy = (H - dh) / 2;
  g.drawImage(img, ox, oy, dw, dh);
  for (const pt of getCharmPoints(p, id, B.charm)) {
    const x = ox + (pt.fx ?? pt.cx) * dw;
    const y = oy + (pt.fy ?? pt.cy) * dh;
    const color = ATTRS[pt.attr]?.color ?? th.main;
    g.lineWidth = 3;
    g.strokeStyle = '#ffffff';
    g.beginPath();
    g.arc(x, y, 16, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    g.strokeStyle = color;
    g.beginPath();
    g.arc(x, y, 19, 0, Math.PI * 2);
    g.stroke();
    const label = ATTRS[pt.attr]?.label ?? pt.attr;
    g.font = 'bold 13px sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(20,6,20,.9)';
    g.strokeText(label, x, y - 24);
    g.fillStyle = color;
    g.fillText(label, x, y - 24);
  }
}
