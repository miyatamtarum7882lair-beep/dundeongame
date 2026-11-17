// File: src/ui/girlCodexView.js
// 拠点の立ち姿から開く、その子の図鑑ページ（チャームポイントを設定したあと）。
//   左：一枚絵と、設定したチャームポイントの印・性格
//   右：戦いの記録（負けた回数・負けた階）・スキルツリー（目覚め・伸ばしたがっている枝・段）・技
//   上の帯：「チャームポイントを設定し直す」「閉じる（Esc）」
import { el, card, rowGrid } from './uiKit.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { themeOf } from '../data/enemyThemes.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { getCharmPoints } from '../data/charmPoint.js';
import { ENEMY_PROFILES } from '../data/enemyProfiles.js';
import { STAGES_BY_ID } from '../data/stages.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_TREES, BRANCHES, branchLabel } from '../data/skillTrees.js';
import { CONDITIONS } from '../data/conditioning.js';
import { CLIMAX_KINDS } from '../data/climaxKinds.js';
import { treeView, awakenLevel, wantBranch } from '../battle/skillTree.js';
import { getMarkScore, markTier, MARK_TIER_NAMES } from '../battle/learning.js';
import { buildTreeCard } from './treeCard.js';

const PINK = '#ff7ab8';

/** その子の、プレイヤーが決めたチャームポイントがあるか（立ち姿から図鑑を開くかどうか） */
export function hasCharmSetup(persistent, id) {
  return Boolean(persistent?.charmPoints?.[id]?.length);
}

/**
 * @param {{ save, B, id, loadPortrait: (id) => Promise<HTMLImageElement|null>, onRecharm: () => void, onClose: () => void }} o
 */
export function openGirlCodex({ save, B, id, loadPortrait, onRecharm, onClose }) {
  const p = save.persistent;
  const def = ENEMIES_BY_ID[id];
  const th = themeOf(id);
  const entry = p.codex?.entries?.[id] ?? {};

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column',
    background: 'rgba(12,8,18,0.97)', color: '#fff', fontSize: '14px'
  });
  // ---- 上の帯 ----
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 16px', borderBottom: `2px solid ${th.main}66`, flexWrap: 'wrap' });
  top.append(el('div', '敵図鑑', { color: '#cbbbd0', fontSize: '13px' }));
  top.append(el('div', def?.name ?? id, { fontSize: '24px', fontWeight: 'bold', color: th.main }));
  top.append(el('div', `チャームポイント：${charmAttrsOf(id).map((a) => ATTRS[a]?.label ?? a).join('・')}`, { color: th.glow }));
  top.append(el('div', '', { flex: '1' }));
  const recharm = pill('チャームポイントを設定し直す', th.main, () => { close(); onRecharm(); });
  const closeBtn = pill('閉じる（Esc）', '#6b5a75', () => { close(); onClose(); });
  top.append(recharm, closeBtn);
  root.append(top);

  const body = el('div', '', { flex: '1', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'minmax(280px, 340px) 1fr', gap: '16px', padding: '14px 16px', alignItems: 'start' });
  root.append(body);

  // ---- 左：一枚絵とチャームポイント・性格 ----
  const left = el('div', '', { display: 'flex', flexDirection: 'column', gap: '10px', position: 'sticky', top: '0' });
  const W = 320;
  const H = 440;
  const art = el('canvas', '', { width: '100%', maxWidth: `${W}px`, borderRadius: '12px', background: '#110c16', border: `2px solid ${th.main}` });
  art.width = W;
  art.height = H;
  left.append(art);
  void loadPortrait(id).then((img) => drawPortrait(art, img, p, id, B, th)).catch(() => drawPortrait(art, null, p, id, B, th));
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
  const right = el('div', '', { display: 'flex', flexDirection: 'column', gap: '12px', minWidth: '0' });
  body.append(right);

  // 戦いの記録
  const rec = card('戦いの記録');
  const tiles = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '10px' });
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
      list.append(el('span', `ステージ${s?.no ?? '?'}「${s?.short ?? x.st}」${x.f}階`, { color: '#ffd6ec' }));
      const track = el('div', '', { height: '10px', borderRadius: '5px', background: 'rgba(255,255,255,.08)', overflow: 'hidden' });
      track.append(el('div', '', { width: `${Math.round((x.n / max) * 100)}%`, height: '100%', background: `linear-gradient(90deg, ${th.main}, ${PINK})` }));
      list.append(track, el('span', `${x.n} 回`, { color: PINK, fontWeight: 'bold' }));
    }
    rec.append(list);
    const first = floors.reduce((a, b) => (a.no < b.no || (a.no === b.no && a.f < b.f) ? a : b));
    rec.append(el('div', `いちばん浅いところで負けたのは、ステージ${STAGES_BY_ID[first.st]?.no ?? '?'}の ${first.f} 階`, { color: '#cbbbd0', fontSize: '12px', marginTop: '6px' }));
  }
  const row = rowGrid(rec, { fontSize: 13, labelMin: 150 });
  const drained = Math.round(p.drainedBy?.[id] ?? 0);
  row('あなたから吸った経験値', drained ? drained.toLocaleString() : 'まだ吸われていない', drained ? '#d7b5ff' : '#fff0f7');
  const score = getMarkScore(p, id);
  row('カモだと思われている度合い', `${score}（${MARK_TIER_NAMES[markTier(score, B)] ?? ''}）`, th.main);
  const lose = p.debuffs?.loseHabit?.byRace?.[id] ?? 0;
  row('負け癖', lose ? `${lose} 段` : 'なし', lose ? PINK : '#fff0f7');
  const condId = Object.keys(CONDITIONS).find((c) => CONDITIONS[c].source === id);
  if (condId) {
    const stage = p.conditioning?.[condId]?.stage ?? 0;
    row('この子の蓄積デバフ', `${CONDITIONS[condId].name}${stage ? `（永続 ${['', 'I', 'II', 'III', 'IV', 'V'][stage]}）` : ''}`, stage ? PINK : '#fff0f7');
  }
  right.append(rec);

  // スキルツリー
  const tv = treeView(p, id, B);
  if (tv) {
    const lv = awakenLevel(p, id, B);
    const want = wantBranch(p, id, B);
    const sum = card(tv.complete ? '目覚めと伸び具合（完全体）' : '目覚めと伸び具合');
    const meter = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', flexWrap: 'wrap' });
    meter.append(el('div', `目覚め ${lv} / 6`, { fontSize: '18px', fontWeight: 'bold', color: lv >= 6 ? '#ffd36b' : th.main }));
    const hearts = el('div', '', { display: 'flex', gap: '3px' });
    for (let i = 1; i <= 6; i++) hearts.append(el('span', i <= lv ? '♥' : '♡', { color: i === 6 ? '#ffd36b' : th.main, fontSize: '18px' }));
    meter.append(hearts);
    if (want) meter.append(el('div', `いま伸ばしたがっている枝：${branchLabel(id, want)}`, { color: BRANCHES[want].color, fontSize: '13px' }));
    sum.append(meter);
    const branches = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', marginBottom: '6px' });
    for (const b of tv.branches) {
      const br = BRANCHES[b.id];
      const next = b.nodes[b.stage];
      const box = el('div', '', { padding: '8px', borderRadius: '10px', background: `${br.color}18`, border: `1px solid ${br.color}66` });
      box.append(el('div', `${b.label ?? br.label}`, { fontWeight: 'bold', color: br.color }));
      box.append(el('div', `${b.stage} / ${b.nodes.length} 段`, { fontSize: '20px', fontWeight: 'bold' }));
      box.append(el('div', next ? `次：「${next.name}」まで ${Math.max(0, Math.ceil((b.next - b.pts) * 10) / 10)} 点` : '最後の段まで伸びた', { fontSize: '12px', color: '#d9c4e0' }));
      branches.append(box);
    }
    sum.append(branches);
    // 何をされると、どの枝が伸びるか（この子の得意な絶頂）
    const tree = SKILL_TREES[id];
    if (tree?.favorite?.length) sum.append(el('div', `得意な絶頂：${tree.favorite.map((k) => CLIMAX_KINDS[k]?.label ?? k).join('・')}（その果て方をすると、よく伸びる）`, { fontSize: '12px', color: '#ffb9dc' }));
    right.append(sum);
    right.append(buildTreeCard(tv));
  }

  // 技
  const sk = card('技');
  const learned = new Set();
  if (tv) for (const b of tv.branches) for (const n of b.nodes) if (n.got) for (const e of n.effects ?? []) if (e.kind === 'skill') learned.add(e.id);
  const treeSkillIds = SKILL_TREES[id] ? ['charm', 'cruel', 'tease'].flatMap((b) => SKILL_TREES[id][b]).flatMap((n) => n.effects ?? []).filter((e) => e.kind === 'skill').map((e) => e.id) : [];
  const listS = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '4px 12px', fontSize: '13px' });
  const kinds = [[def?.normalSkill, '通常'], ...(def?.bindSkills ?? []).map((s) => [s, '拘束']), ...(def?.skills ?? []).map((s) => [s, '必殺技']), ...treeSkillIds.map((s) => [s, 'ツリー'])].filter(([s]) => s);
  for (const [sid, kind] of kinds) {
    const lost = entry.defeatsBySkill?.[sid] ?? 0;
    const locked = kind === 'ツリー' && !learned.has(sid);
    listS.append(el('span', kind, { color: '#bba' }));
    listS.append(el('span', DEFEAT_SKILLS[sid]?.name ?? sid, { fontWeight: 'bold', color: locked ? '#8a7a92' : '#fff' }));
    listS.append(el('span', [locked ? 'まだ覚えていない' : kind === 'ツリー' ? '覚えた' : '', lost ? `この技で ${lost} 回負けた` : ''].filter(Boolean).join('・'), { color: lost ? PINK : '#cbbbd0', fontSize: '12px' }));
  }
  sk.append(listS);
  right.append(sk);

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
  b.addEventListener('click', onClick);
  return b;
}

function tile(label, n, color) {
  const t = el('div', '', { padding: '8px 10px', borderRadius: '10px', background: 'rgba(255,255,255,.05)', border: `1px solid ${color}55`, textAlign: 'center' });
  t.append(el('div', label, { fontSize: '12px', color: '#cbbbd0' }));
  t.append(el('div', `${n} 回`, { fontSize: '24px', fontWeight: 'bold', color }));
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
