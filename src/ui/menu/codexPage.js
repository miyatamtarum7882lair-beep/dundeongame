// File: src/ui/menu/codexPage.js
// 図鑑：出会った子の一覧と、1 人ぶんのページ
import { expText } from '../expText.js';
import { ENEMIES, ATTRS, ENEMIES_BY_ID } from '../../data/enemies.js';
import { el, PINK, tabBar, rowGrid, card, button } from '../uiKit.js';
import { DEBUG_ENABLED } from '../../core/debugFlag.js';
import { themeOf } from '../../data/enemyThemes.js';
import { weakStageTo, weakTo, addWeakness } from '../../battle/weakness.js';
import { charmAttrsOf } from '../../data/charmAttrs.js';
import { treeView } from '../../battle/skillTree.js';
import { withSpriteFallback, isSpriteArt } from '../girlArt.js';
import { getMarkScore, MARK_TIER_NAMES, markTier } from '../../battle/learning.js';
import { CONDITIONS, STAGE5_NAMES, STAGE5_EFFECT, PERMANENT_STAGE_NAMES } from '../../data/conditioning.js';
import { memoryLines } from '../../battle/enemyMemory.js';
import { isEvolved, evoState } from '../../battle/skillEvolution.js';
import { skillName, evolveConditionLines } from './skillText.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { defenseSkillLines } from '../../data/defenseSkills.js';
import { buildSoftnessList, softHearts } from '../../battle/softness.js';
import { softHeartsEl } from '../softHearts.js';
import { buildWebCard } from '../webCard.js';
import { buildTalentCard } from '../talentCard.js';
import { rubLabelOf, rubAttrsOf } from '../../battle/pairBond.js';

/** 図鑑：出会った子の一覧と、1 人ぶんのページ */
export function createCodexPage({ o, B, p, body, render }) {
  let showAll = false;         // 図鑑：未遭遇も表示（デバッグ）

  let selected = (ENEMIES.find((e) => p.codex.entries[e.id]?.seen) ?? ENEMIES[0]).id;   // 図鑑：はじめは、出会った子を開く
  let listTop = 0;             // 図鑑：左の一覧の送り（子を選んでも、上に戻さない）
  let entryPage = 'profile';   // 図鑑の詳細のページ（2026-12-15：スクロールの代わりに、ページを切り替える）

  // ---- 図鑑 ----
  function discovered(id) {
    return showAll || p.codex.entries[id]?.seen === true;
  }

  function renderCodex() {
    const wrap = el('div', '', { display: 'grid', gridTemplateColumns: '240px 1fr', gridTemplateRows: 'minmax(0, 1fr)', gap: '14px', height: '100%' });
    const list = el('div', '', { overflowY: 'auto', paddingRight: '6px' });
    const detail = el('div', '', { overflowY: 'auto' });
    wrap.append(list, detail);
    body.append(wrap);
    const toggle = el('label', '', { display: 'flex', gap: '6px', alignItems: 'center', fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' });
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = showAll;
    cb.addEventListener('change', () => { showAll = cb.checked; render(); });
    toggle.append(cb, el('span', '未遭遇も表示（デバッグ）'));
    if (DEBUG_ENABLED) list.append(toggle);
    for (const e of ENEMIES) {
      const found = discovered(e.id);
      const th = themeOf(e.id);
      const lose = weakStageTo(p, e.id, B);
      const b = el('button', '', {
        display: 'flex', alignItems: 'baseline', gap: '6px', width: '100%', textAlign: 'left', padding: '6px 10px', marginBottom: '2px', cursor: 'pointer', font: 'inherit',
        color: found ? '#fff' : '#94879c', borderRadius: '8px', border: 'none', background: e.id === selected ? `${th.main}44` : 'rgba(255,255,255,.03)'
      });
      b.type = 'button';
      b.append(el('span', found ? e.name : '？？？', { fontWeight: 'bold', fontSize: '13px', flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }));
      if (found) b.append(el('span', charmAttrsOf(e.id).map((a) => ATTRS[a].label).join('・'), { fontSize: '12px', color: '#cbbbd0', flexShrink: '0' }));
      if (found && lose) b.append(el('span', `弱さ ${lose}`, { fontSize: '12px', color: PINK, flexShrink: '0' }));
      b.addEventListener('click', () => { selected = e.id; render(); });
      list.append(b);
    }
    list.scrollTop = listTop;
    list.addEventListener('scroll', () => { if (list.isConnected) listTop = list.scrollTop; });
    renderEntry(detail, selected);
  }

  function renderEntry(detail, id) {
    const def = ENEMIES_BY_ID[id];
    const th = themeOf(id);
    if (!discovered(id)) {
      detail.append(el('div', 'まだ出会っていない', { color: '#cbbbd0', padding: '20px' }));
      return;
    }
    const entry = p.codex.entries[id] ?? {};
    // ページ：プロフィール（絵・記録・柔らかさ・絆）／技／ウェブ（／デバッグ）
    const tv = treeView(p, id, B);
    const PAGES = { profile: 'プロフィール', skills: '技', ...(tv ? { web: 'ウェブ' } : {}), ...(DEBUG_ENABLED ? { debug: 'デバッグ' } : {}) };
    if (!PAGES[entryPage]) entryPage = 'profile';
    Object.assign(detail.style, { display: 'flex', flexDirection: 'column', overflowY: 'hidden', minHeight: '0' });
    const pbar = el('div', '', { display: 'flex', gap: '18px', marginBottom: '12px', flexShrink: '0', alignItems: 'center' });
    pbar.append(el('div', def.name, { fontSize: '20px', fontWeight: '900', color: th.main }), tabBar(Object.entries(PAGES).map(([k, label]) => ({ id: k, label })), entryPage, (k) => { entryPage = k; render(); }));
    const page = el('div', '', { flex: '1', minHeight: '0', overflowY: 'auto', display: 'flex', flexDirection: 'column' });
    detail.append(pbar, page);
    const put = (k, node) => { if (k === entryPage) page.append(node); };
    const head = el('div', '', { display: 'flex', gap: '14px', alignItems: 'flex-start', marginBottom: '12px', flexWrap: 'wrap' });
    const art = el('canvas', '', { width: '200px', height: '260px', borderRadius: '12px', background: '#1a1222' });
    art.width = 200;
    art.height = 260;
    if (entryPage === 'profile') void withSpriteFallback(o.loadPortrait)(id).then((img) => {
      if (!img) return;
      const g = art.getContext('2d');
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (isSpriteArt(img)) {   // 一枚絵が無い子：ドット絵を、まるごと入れる
        const k = Math.min(200 / iw, 250 / ih);
        g.imageSmoothingEnabled = k < 1;
        g.drawImage(img, (200 - iw * k) / 2, 256 - ih * k, iw * k, ih * k);
        return;
      }
      const s = Math.max(200 / iw, 260 / ih);
      g.drawImage(img, (200 - iw * s) / 2, 0, iw * s, ih * s);
    }).catch(() => {});
    const info = el('div', '', { flex: '1', minWidth: '260px' });
    const row = rowGrid(info);
    row('チャームポイント', charmAttrsOf(id).map((a) => ATTRS[a].label).join('・'));
    const score = getMarkScore(p, id);
    row('出会った回数', `${entry.encounters ?? 0} 回`);
    row('倒した回数', `${entry.kills ?? 0} 回`);
    row('負けた回数', `${entry.defeats ?? 0} 回`, PINK);
    row('この冒険で上がったレベル', `+${p.enemyLevels?.[id] ?? 0}`, '#ffd27a');
    {
      const drained = p.drainedBy ?? {};
      const n = Math.round(drained[id] ?? 0);
      const rank = Object.values(drained).filter((v) => v > (drained[id] ?? 0)).length + 1;
      const tier = B.drainedBy.tiers.filter((t) => n >= t).length;
      row('あなたから吸った経験値', n ? `${expText(n)}（${rank} 位${tier ? `・${B.drainedBy.tierNames[tier - 1]}` : ''}）` : 'まだ吸われていない', n ? '#d7b5ff' : '#fff0f7');
    }
    row('カモ度', `${score}（${MARK_TIER_NAMES[markTier(score, B)]}）`, th.main);
    const wk = weakTo(p, id);
    row('この子への弱さ', wk > 1.0001 ? `吸われる量 ×${wk.toFixed(2)}` : 'なし', wk > 1.0001 ? PINK : '#fff0f7', 'その子のチャームポイントの部位と、得意な果て方に、あなたがどれだけ弱くなっているかです。');
    const condId = Object.keys(CONDITIONS).find((c) => CONDITIONS[c].source === id);
    if (condId) {
      const stage = p.conditioning?.[condId]?.stage ?? 0;
      row('この子の蓄積デバフ', `${CONDITIONS[condId].name}${stage >= 5 ? `（永続 V「${STAGE5_NAMES[condId]}」：${STAGE5_EFFECT}）` : stage ? `（永続 ${PERMANENT_STAGE_NAMES[stage]}）` : ''}`, stage ? PINK : '#fff0f7');
    }
    for (const text of memoryLines(p, id)) row('この子が覚えていること', text, PINK);
    head.append(art, info);
    put('profile', head);

    // 技
    const skills = card('');
    const all = [
      [def.normalSkill, '通常'], ...def.bindSkills.map((s) => [s, '拘束']), ...def.skills.map((s) => [s, '特殊']), [def.advancedSkill, '上位']
    ].filter(([s]) => s);
    const table = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', gap: '4px 12px', fontSize: '13px', alignItems: 'center' });
    for (const [sid, kind] of all) {
      const seen = showAll || (entry.seenSkills ?? []).includes(sid) || kind === '通常';
      const evo = p.skillEvolution?.[id]?.[sid];
      const evolved = isEvolved(p, id, sid);
      const lost = entry.defeatsBySkill?.[sid] ?? 0;
      table.append(el('span', kind, { color: '#bba' }));
      // 技名は、まだ受けていない・進化していない技も表示する（進化すると「・改」）
      const name = el('span', `${skillName(sid)}${evolved ? '・改' : ''}`, { fontWeight: 'bold', color: evolved ? PINK : seen ? '#fff' : '#bfb0c6' });
      table.append(name);
      const attr = SKILL_DEFS[sid]?.attr;
      table.append(el('span', attr ? ATTRS[attr]?.label ?? '' : '', { color: attr ? ATTRS[attr]?.color : '#fff' }));
      const status = [];
      if (kind === '上位') status.push('拘束で果てさせると、この冒険のあいだひらく');
      if (!seen) status.push('まだ受けていない');
      if (evolved) status.push('進化済み');
      else if (kind !== '上位' && SKILL_DEFS[sid]?.evolve) status.push('未進化');
      if (lost) status.push(`この技で ${lost} 回負けた`);
      table.append(el('span', status.join('・'), { color: lost ? PINK : '#cbbbd0', fontSize: '12px' }));
      const cond = el('div', '', { gridColumn: '2 / -1', fontSize: '12px', color: evolved ? '#ffb9dc' : '#9fe3ff', marginBottom: '6px', lineHeight: '1.5' });
      for (const line of defenseSkillLines(sid, B)) cond.append(el('div', line, { color: '#d3e0f2' }));   // 防御力とのかかわり（2026-12-29）
      for (const line of evolveConditionLines(p, B, id, sid, kind)) cond.append(el('div', line));
      if (evolved) cond.append(el('div', `進化後：「${skillName(sid)}・改」（吸う量 ×${B.skillEvolution.powerMul}）`, { color: PINK }));
      table.append(cond);
    }
    skills.append(table);
    put('skills', skills);

    // チャームポイントの柔らかさ
    const perkCard = card('柔らかさ');
    for (const sv of buildSoftnessList(id, B, p)) {
      const sr = el('div', `${sv.label}の柔らかさ ${sv.value}（${sv.tierName}）`, { fontSize: '13px', color: ATTRS[sv.attr]?.color ?? '#fff', margin: '2px 0' });
      sr.prepend(softHeartsEl(softHearts(sv.value, B), sv.tier === 'melting'));
      perkCard.append(sr);
    }

    // 女の子のウェブ（ゲームをまたいで残る）。開いているページのときだけ作る（見えない所で動かさない）
    if (tv && entryPage === 'web') {
      // 2026-12-31：左にウェブ、右に素質（何ができるようになったか・これから身につくか）と、吸う強さ
      const row = el('div', '', { flex: '1', minHeight: '0', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 290px)', gridTemplateRows: 'minmax(0, 1fr)', gap: '10px' });
      const wc = buildWebCard(tv, { save: o.save ?? { persistent: p }, B, id, fill: true });
      Object.assign(wc.style, { minWidth: '0', minHeight: '0', display: 'flex', flexDirection: 'column', marginBottom: '0' });
      const side = el('div', '', { minHeight: '0', overflowY: 'auto' });
      const tc = buildTalentCard({ p, B, id });
      tc.style.marginBottom = '0';
      side.append(tc);
      row.append(wc, side);
      put('web', row);
    }

    // 絆
    const bonds = Object.entries(p.pairBonds ?? {}).filter(([key]) => key.split('|').includes(id));
    const bondCard = card('絆', { help: 'ほかの子と、こすり合わせた回数。' });
    for (const [key, rec] of bonds) {
      const other = key.split('|').find((x) => x !== id) ?? id;
      const name = ENEMIES_BY_ID[other]?.name ?? other;
      bondCard.append(el('div', `${name}と ${rec.completed} 回（${rubLabelOf(rubAttrsOf(id, other))}）`, { color: themeOf(other).main, fontWeight: 'bold', fontSize: '13px' }));
    }
    // 柔らかさと絆は、プロフィールの下に横並び
    const pair = el('div', '', { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', alignItems: 'start' });
    perkCard.style.marginBottom = '0';
    bondCard.style.marginBottom = '0';
    pair.append(perkCard);
    if (bonds.length) pair.append(bondCard);
    put('profile', pair);

    // デバッグ（図鑑の操作でそのまま調整できる）
    const dbg = card('デバッグ');
    const line = el('div', '', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
    const msg = el('div', '', { color: PINK, fontSize: '12px', marginTop: '6px', minHeight: '1em' });
    const after = (text) => { o.onSettings(); render(); setTimeout(() => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = text; }, 0); };
    msg.dataset.msg = '1';
    line.append(
      button('部位の弱さ ＋', () => { for (const a of charmAttrsOf(id)) addWeakness(p, B, a); after('この子の部位の弱さを上げた'); }, { small: true }),
      button('レベル −', () => { p.enemyLevels[id] = Math.max(0, (p.enemyLevels[id] ?? 0) - 1); after('この冒険のレベルを下げた'); }, { small: true }),
      button('レベル ＋', () => { p.enemyLevels[id] = (p.enemyLevels[id] ?? 0) + 1; after('この冒険のレベルを上げた'); }, { small: true }),
      button('全技を進化', () => { for (const [sid] of all) evoState(p, id, sid).evolved = true; after('すべての技を進化させた'); }, { small: true }),
      button('進化を戻す', () => { for (const [sid] of all) evoState(p, id, sid).evolved = false; after('進化を戻した'); }, { small: true }),
      button('上位技を「改」に', () => {
        if (def.advancedSkill) evoState(p, id, def.advancedSkill).evolved = true;
        after('上位技を「改」にした（使うのは、この冒険でひらいたとき）');
      }, { small: true })
    );
    if (condId) {
      const stage = p.conditioning?.[condId]?.stage ?? 0;
      line.append(button('蓄積の永続段階 ＋', () => {
        p.conditioning ??= {};
        const st = (p.conditioning[condId] ??= { stage: 0, onsetKeys: [], recovery: 0 });
        st.stage = Math.min(B.conditioning.maxStage, stage + 1);
        after('永続段階を上げた');
      }, { small: true }), button('蓄積の永続段階 −', () => {
        const st = p.conditioning?.[condId];
        if (st) st.stage = Math.max(0, st.stage - 1);
        after('永続段階を下げた');
      }, { small: true }));
    }
    dbg.append(line, msg);
    if (DEBUG_ENABLED) put('debug', dbg);
  }

  return { renderCodex };
}
