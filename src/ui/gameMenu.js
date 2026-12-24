// File: src/ui/gameMenu.js
// メニューの画面（ひとつずつ独立。タブは無い）。拠点のそれぞれの置き物から開く（ステータスは ui/statusView.js）。
//   図鑑       … 出会った敵の一枚絵・チャームポイント・技（進化・上位技・その技で負けた回数）・負け癖・絆。デバッグ操作も兼ねる
//   回想部屋   … 負けた技の回想（再現）と、敵を選んでの模擬戦（結果は保存されない）。デバッグ操作
//   交換所     … 堕ち度の恩恵と、堕ちた者の交換所（勇者のウェブの画面から開く）
//   設定       … 音量（全体・BGM・効果音）など（オルゴール・タイトル）
import { ENEMIES, ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { CONDITIONS, STATUSES, PERMANENT_STAGE_NAMES, STAGE5_NAMES, STAGE5_EFFECT } from '../data/conditioning.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { themeOf } from '../data/enemyThemes.js';
import { isEvolved, evoState } from '../battle/skillEvolution.js';
import { getMarkScore, markTier, MARK_TIER_NAMES } from '../battle/learning.js';
import { DEBUG_ACTIONS } from '../core/debugTools.js';
import { DEBUG_ENABLED } from '../core/debugFlag.js';   // 配った exe では、デバッグの欄を出さない（2026-12-09）
import { rubAttrsOf, rubLabelOf } from '../battle/pairBond.js';
import { ensureEconomy } from '../battle/economy.js';
import { memoryLines } from '../battle/enemyMemory.js';
import { buildInventoryDebug } from './inventoryDebug.js';
import { buildSoftnessList, softHearts } from '../battle/softness.js';
import { softHeartsEl } from './softHearts.js';
import { treeView } from '../battle/skillTree.js';
import { buildWebCard } from './webCard.js';
import { withSpriteFallback, isSpriteArt } from './girlArt.js';
import { FX_LAB_KINDS } from '../battle/fxLab.js';
import { FALL_BLESSINGS, FALL_EXCHANGE, exchangeText, doExchange, fallCosts } from '../data/fallBlessings.js';
import { CORRUPTION, corruptionState, bestFallLevel } from '../data/corruption.js';
import { PINK, el, button, card, closeButton, tabBar, rowGrid, fitPanel, uiScaleOf, UI_SCALES, UI_SCALE_NAMES } from './uiKit.js';
import { weakTo, weakStageTo, addWeakness } from '../battle/weakness.js';
import { exportSaveText, importSaveText, replaceSave, saveNow } from '../core/storage.js';
import { isApp, isFullscreen, toggleFullscreen, quitGame } from '../core/shell.js';



function skillName(id) {
  return DEFEAT_SKILLS[id]?.name ?? id;
}

// 技の進化条件（図鑑）。進み具合も添える
function evolveConditionLines(p, B, raceId, sid, kind) {
  const def = SKILL_DEFS[sid] ?? {};
  const st = p.skillEvolution?.[raceId]?.[sid] ?? {};
  const prog = (need) => `（${Math.min(st.progress ?? 0, need)} / ${need}）`;
  const lines = [];
  if (kind === '上位') {
    const from = def.advancedFrom;
    lines.push(from ? `習得：「${skillName(from)}」で絶頂させられると、永続で覚える` : '習得：永続では覚えない');
    lines.push(`または：1体に経験値を ${B.enemy.specialUnlockDrain} 吸われると、その子だけが使ってくる（その場限り）`);
    return lines;
  }
  const rule = def.evolve;
  const need = rule?.need ?? 1;
  const condName = CONDITIONS[def.cond?.id]?.name ?? STATUSES[def.cond?.id]?.name ?? '蓄積デバフ';
  const text = {
    debuff_max: () => `この技で「${condName}」を最大まで溜められる`,
    finish: () => `この拘束技で絶頂させられる${prog(need)}`,
    repeated_use: () => `この技を ${need} 回受ける${prog(need)}`,
    choice_count: () => `この技の誘惑を受け入れる・力比べに負ける${prog(need)}`,
    exp_absorbed: () => `この技で経験値を ${need} 吸われる${prog(need)}`,
    mp_zero: () => `この技で我慢を 0 にされる${prog(need)}`
  }[rule?.type];
  if (text) lines.push(`進化：${text()}`);   // 進化しない技には、何も書かない
  if (ENEMIES_BY_ID[raceId]?.choiceSkill === sid || st.manual || st.timeout) {
    const T = B.temptation;
    lines.push(`${text ? 'または' : '進化'}：誘惑を自分から受け入れる（${Math.min(st.manual ?? 0, T.evolveManualAccept)} / ${T.evolveManualAccept}）、時間切れで受け入れる（${Math.min(st.timeout ?? 0, T.evolveTimeoutAccept)} / ${T.evolveTimeoutAccept}）`);
  }
  return lines;
}

/**
 * @param {object} o
 * @param {object} o.save
 * @param {object} o.B
 * @param {string} [o.tab]
 * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
 * @param {(volume: object) => void} o.onVolume
 * @param {() => void} o.onSettings 設定を変えた（保存など）
 * @param {(sec: string) => void} [o.onTestSe]
 * @param {(spec: object) => void} o.startRecollection 模擬戦・回想を始める
 * @param {(kind: string) => void} [o.startFxLab] 技の回想を始める（2026-12-18）
 * @param {() => boolean} o.inSandbox
 * @param {() => void} o.endRecollection
 * @param {(actionId: string, opts: object) => {ok:boolean, message:string}} o.runDebug
 * @param {() => void} [o.openDebugSettings]
 * @param {() => void} o.onClose
 */
export function openGameMenu(o) {
  const { save, B } = o;
  const p = ensureEconomy(save.persistent);
  let tab = o.tab ?? 'settings';
  let showAll = false;         // 図鑑：未遭遇も表示（デバッグ）
  let debugBagOpen = false;    // 設定：所持金・アイテムのデバッグ欄を開いているか
  let selected = (ENEMIES.find((e) => p.codex.entries[e.id]?.seen) ?? ENEMIES[0]).id;   // 図鑑：はじめは、出会った子を開く
  let listTop = 0;             // 図鑑：左の一覧の送り（子を選んでも、上に戻さない）
  let entryPage = 'profile';   // 図鑑の詳細のページ（2026-12-15：スクロールの代わりに、ページを切り替える）

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '950', display: 'grid', placeItems: 'center',
    background: 'radial-gradient(ellipse at center, rgba(46,25,55,.9), rgba(6,5,12,.96))', color: '#fff',
    fontFamily: B.ui.fontFamily
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column',
    background: 'rgba(18,13,27,.96)', border: '1px solid #9d668d', borderRadius: '14px', overflow: 'hidden'
  });
  const tabs = el('div', '', { display: 'flex', gap: '14px', padding: '10px 14px 10px 18px', borderBottom: '1px solid #59435e', alignItems: 'center' });
  const body = el('div', '', { flex: '1', overflow: 'auto', padding: '14px 16px' });
  panel.append(tabs, body);
  root.append(panel);
  // 表示の大きさ（設定）に合わせて、パネルを丸ごと拡大する
  const fit = () => fitPanel(panel, { scale: uiScaleOf(save), w: 1040, h: 720 });
  fit();

  const TITLES = { codex: '図鑑', recollection: '回想部屋', exchange: '堕ちた者の交換所', settings: '設定' };
  if (!TITLES[tab]) tab = 'settings';
  function renderTabs() {
    tabs.replaceChildren();
    tabs.append(el('div', TITLES[tab], { fontSize: '20px', fontWeight: 'bold', color: '#ffd6ec' }));
    if (tab === 'codex') tabs.append(el('div', `出会った子 ${ENEMIES.filter((e) => p.codex.entries[e.id]?.seen).length} / ${ENEMIES.length}`, { fontSize: '14px', color: '#cbbbd0' }));
    if (tab === 'exchange') tabs.append(el('div', `雪辱ポイント ${p.rp ?? 0}`, { fontSize: '16px', fontWeight: 'bold', color: '#9fe3ff' }));
    if (tab === 'recollection') tabs.append(el('div', 'ここでの結果は保存されません', { fontSize: '14px', color: '#cbbbd0' }));
    tabs.append(el('div', '', { flex: '1' }));
    if (o.inSandbox()) tabs.append(button('回想を終える', () => { close(); o.endRecollection(); }, { small: true, color: PINK }));
    else if (o.retreat) {
      // 拠点へ戻る：押すと確認に変わり、もう一度押すと戻る
      const rb = button('拠点へ戻る', () => {
        if (!rb.dataset.armed) {
          rb.dataset.armed = '1';
          rb.textContent = '本当に戻る？（もう一度）';
          rb.style.borderColor = PINK;
          return;
        }
        close();
        o.retreat();
      }, { small: true });
      tabs.append(rb);
    }
    tabs.append(closeButton(close));
  }

  function render() {
    renderTabs();
    body.replaceChildren();
    if (tab === 'codex') renderCodex();
    else if (tab === 'recollection') renderRecollection();
    else if (tab === 'exchange') renderExchange();
    else renderSettings();
  }

  // 堕ち度：いまの段階・恩恵と代償（交換所のとなりに出す）
  function fallCard() {
    const cs = corruptionState(p);
    const box = card(`堕ち度「${CORRUPTION.names[cs.level] || 'なし'}」　${cs.level} / 5`);
    const F = B.fall;
    const brow = rowGrid(box);
    brow('吸われる経験値', `×${(1 + F.drainPerLevel * cs.level).toFixed(2)}`);
    brow('削られる我慢', `×${(1 + F.mpPerLevel * cs.level).toFixed(2)}`);
    brow('一度に吸われる上限', `×${(1 + F.capPerLevel * cs.level).toFixed(2)}`);
    brow('次の絶頂で減る HP', `最大HPの ${Math.round((F.climaxHp[cs.level] ?? 0) * 100)}%（0 になったら負け）`);
    brow('これまでの最高', `${bestFallLevel(p)} 段`);
    box.append(el('div', '恩恵', { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec', marginTop: '8px' }));
    for (const b of FALL_BLESSINGS) {
      const on = cs.level >= b.level;
      const r = el('div', '', { margin: '4px 0', color: on ? '#fff0f7' : '#94879c' });
      r.append(el('div', `${CORRUPTION.names[b.level]}：${b.name}`, { fontSize: '13px', fontWeight: 'bold' }), el('div', b.desc, { fontSize: '12px', lineHeight: '1.5' }));
      box.append(r);
    }
    box.append(el('div', '代償', { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec', marginTop: '8px' }));
    for (const c of fallCosts(cs.level, B)) {
      const r = el('div', '', { margin: '4px 0', color: c.on ? '#fff0f7' : '#94879c' });
      r.append(el('div', c.name, { fontSize: '13px', fontWeight: 'bold' }), el('div', c.desc, { fontSize: '12px', lineHeight: '1.5' }));
      box.append(r);
    }
    return box;
  }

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
      row('あなたから吸った経験値', n ? `${n}（${rank} 位${tier ? `・${B.drainedBy.tierNames[tier - 1]}` : ''}）` : 'まだ吸われていない', n ? '#d7b5ff' : '#fff0f7');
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
      const wc = buildWebCard(tv, { save: o.save ?? { persistent: p }, B, id, fill: true });
      Object.assign(wc.style, { flex: '1', minHeight: '0', display: 'flex', flexDirection: 'column', marginBottom: '0' });
      put('web', wc);
    }

    // 絆
    const bonds = Object.entries(p.pairBonds ?? {}).filter(([key]) => key.split('|').includes(id));
    const bondCard = card('絆', { help: 'ほかの子と、チャームポイントをこすり合わせた回数です。' });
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

  // ---- 回想部屋 ----
  const arenaSpec = { enemies: [{ speciesId: 'kissDevil', level: 5 }, { speciesId: 'thiefChan', level: 5 }], priest: false, preBond: false, startBond: false };
  function renderRecollection() {
    if (o.inSandbox()) {
      const now = card('回想中');
      now.append(el('div', '終えると、始める前の状態に戻ります。', { color: '#ffe3f2' }));
      body.append(now);
    }
    // 技の回想（2026-12-18。battle/fxLab.js・ui/fxLabPanel.js）：金的・もみほぐし・おたま肥大魔法・注射を、ボタンで出して見る
    if (o.startFxLab) {
      const lab = card('技の回想', { help: '女の子がとなりに立ち、右のボタンで技を出します。状態異常を付けたり外したりもできます。' });
      const row = el('div', '', { display: 'flex', gap: '6px', flexWrap: 'wrap' });
      for (const k of FX_LAB_KINDS) if (k.girls.length) row.append(button(k.tab ?? k.name, () => { close(); o.startFxLab(k.id); }, { small: true }));   // 2026-12-18：技の種類 ぜんぶ（battle/fxLab.js の FX_LAB_KINDS）
      lab.append(row);
      body.append(lab);
    }
    // 負けた技の回想
    const memo = card('敗北の回想', { help: 'あなたが負けた技を、もう一度受けます。何度でも、あの瞬間に戻れます。' });
    let any = false;
    for (const e of ENEMIES) {
      const entry = p.codex.entries[e.id];
      for (const [sid, n] of Object.entries(entry?.defeatsBySkill ?? {})) {
        any = true;
        const th = themeOf(e.id);
        const r = el('div', '', { display: 'flex', gap: '10px', alignItems: 'center', margin: '4px 0' });
        r.append(el('span', `${e.name}「${skillName(sid)}」`, { color: th.main, fontWeight: 'bold', flex: '1' }), el('span', `${n} 回`, { color: PINK }));
        r.append(button('回想する', () => start({ enemies: [{ speciesId: e.id, level: Math.max(1, save.currentRun.hero.level) }], replaySkill: sid }), { small: true, color: th.main }));
        memo.append(r);
      }
    }
    if (!any) memo.append(el('div', 'まだ、負けた記憶はない', { color: '#cbbbd0' }));
    body.append(memo);

    // 模擬戦
    const arena = card('模擬戦', { help: '敵を選んで、ひと部屋だけのアリーナで戦います。左上の階段に乗ると終わります。' });
    arenaSpec.enemies.forEach((slot, i) => {
      const r = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', margin: '4px 0' });
      const sel = el('select', '', { padding: '6px', flex: '1' });
      for (const e of ENEMIES) {
        const opt = el('option', e.name);
        opt.value = e.id;
        sel.append(opt);
      }
      sel.value = slot.speciesId;
      sel.addEventListener('change', () => { slot.speciesId = sel.value; });
      const lv = el('input', '', { width: '64px', padding: '6px' });
      lv.type = 'number';
      lv.min = '1';
      lv.max = String(B.battle.heroLevelMax);
      lv.value = String(slot.level);
      lv.addEventListener('change', () => { slot.level = Math.max(1, Math.min(B.battle.heroLevelMax, Math.round(Number(lv.value) || 1))); });
      r.append(el('span', `${i + 1}`, { width: '18px', color: '#bba' }), sel, el('span', 'Lv'), lv);
      r.append(button('外す', () => { arenaSpec.enemies.splice(i, 1); render(); }, { small: true }));
      arena.append(r);
    });
    const ops = el('div', '', { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', margin: '8px 0' });
    if (arenaSpec.enemies.length < 6) ops.append(button('敵を追加', () => { arenaSpec.enemies.push({ speciesId: ENEMIES[arenaSpec.enemies.length % ENEMIES.length].id, level: 5 }); render(); }, { small: true }));
    const check = (label, key) => {
      const l = el('label', '', { display: 'flex', gap: '4px', alignItems: 'center', fontSize: '13px' });
      const c = el('input');
      c.type = 'checkbox';
      c.checked = arenaSpec[key];
      c.addEventListener('change', () => { arenaSpec[key] = c.checked; });
      l.append(c, el('span', label));
      ops.append(l);
    };
    check('僧侶を同行', 'priest');
    check('二人ずつ絆を結んだ状態で始める', 'preBond');
    check('すぐにこすり合わせを始める', 'startBond');
    arena.append(ops);
    arena.append(button('模擬戦を始める', () => start({ ...arenaSpec, enemies: arenaSpec.enemies.map((x) => ({ ...x })) }), { primary: true }));
    body.append(arena);

    // デバッグ操作
    const dbg = card('デバッグ操作');
    const raceSel = el('select', '', { padding: '6px', marginBottom: '8px' });
    for (const e of ENEMIES) {
      const opt = el('option', e.name);
      opt.value = e.id;
      raceSel.append(opt);
    }
    const msg = el('div', '', { color: PINK, fontSize: '13px', minHeight: '1.2em', marginTop: '6px' });
    dbg.append(el('div', '対象の敵（敵を選ぶ操作のみ）', { fontSize: '12px', color: '#cbbbd0' }), raceSel);
    const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '6px' });
    for (const action of DEBUG_ACTIONS) {
      const r = el('div', '', { display: 'flex', gap: '6px', alignItems: 'center' });
      let input = null;
      if (action.input) {
        input = el('input', '', { width: '70px', padding: '5px' });
        input.type = 'number';
        input.value = String(action.input.def(B));
        r.append(input);
      }
      r.append(button(action.label, () => {
        const res = o.runDebug(action.id, { value: input?.value ?? null, raceId: raceSel.value });
        msg.textContent = res.message;
      }, { small: true }));
      grid.append(r);
    }
    dbg.append(grid, msg);
    if (o.openDebugSettings) dbg.append(el('div', '', { height: '8px' }), button('デバッグ設定（レベル・同行者・出現頻度）', () => o.openDebugSettings(), { small: true }));
    if (DEBUG_ENABLED) body.append(dbg);
  }

  function start(spec) {
    close();
    o.startRecollection(spec);
  }

  // ---- 堕ちた者の交換所 ----
  // 堕ちるほど得るもの：堕ち度（いままでの最高）でひらく品と、いまの堕ち度の恩恵・代償
  // 2026-12-24：前の「雪辱の祭壇（強化の一覧）」は、勇者のウェブに同じ強化があるので消し、ここでしかできない交換だけを残した
  function renderExchange() {
    const best = bestFallLevel(p);
    const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '14px', alignItems: 'start' });
    const ex = card('交換できる品');
    const msg = el('div', '', { color: PINK, fontSize: '13px', minHeight: '1.4em' });
    for (const e of FALL_EXCHANGE) {
      const open = best >= e.level;
      const r = el('div', '', { display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '12px', alignItems: 'center', margin: '10px 0', opacity: open ? '1' : '0.55' });
      const info = el('div');
      info.append(el('div', e.name, { fontWeight: 'bold' }), el('div', open ? exchangeText(e) : `堕ち度「${CORRUPTION.names[e.level]}」まで堕ちると、ひらく`, { fontSize: '13px', color: '#cbbbd0' }));
      r.append(info, el('span', `${e.cost} ポイント`, { color: '#9fe3ff', fontWeight: 'bold', whiteSpace: 'nowrap' }));
      r.append(button('交換する', () => {
        const err = doExchange(save, e);
        if (err) { msg.textContent = err; return; }
        o.onSettings();
        render();
      }, { small: true, disabled: !open || (p.rp ?? 0) < e.cost }));
      ex.append(r);
    }
    ex.append(msg);
    cols.append(ex, fallCard());
    body.append(cols);
  }

  // ---- 設定 ----
  function renderSettings() {
    const s = save.settings;
    const sound = card('音量');
    const row = rowGrid(sound, { form: true });
    for (const [key, label] of [['master', '全体'], ['bgm', 'BGM'], ['se', '効果音']]) {
      const wrap = el('div', '', { display: 'grid', gridTemplateColumns: '1fr 48px 64px', gap: '10px', alignItems: 'center', width: '100%', maxWidth: '560px' });
      const r = el('input', '', { width: '100%' });
      r.type = 'range';
      r.min = '0';
      r.max = '1';
      r.step = '0.05';
      r.value = String(s.volume[key] ?? 1);
      const out = el('span', `${Math.round((s.volume[key] ?? 1) * 100)}%`, { textAlign: 'right' });
      r.addEventListener('input', () => {
        s.volume[key] = Number(r.value);
        out.textContent = `${Math.round(s.volume[key] * 100)}%`;
        o.onVolume(s.volume);
      });
      r.addEventListener('change', () => {
        o.onSettings();
        if (key !== 'bgm') o.onTestSe?.();
      });
      wrap.append(r, out, key === 'bgm' ? el('span') : button('試聴', () => o.onTestSe?.(), { small: true }));
      row(label, wrap);
    }
    body.append(sound);

    const view = card('表示');
    const vrow = rowGrid(view, { form: true });
    const scaleSel = el('select', '', { padding: '6px', fontSize: '15px' });
    for (const k of Object.keys(UI_SCALES)) {
      const opt = el('option', UI_SCALE_NAMES[k]);
      opt.value = k;
      scaleSel.append(opt);
    }
    scaleSel.value = s.uiScale ?? 'large';
    scaleSel.addEventListener('change', () => { s.uiScale = scaleSel.value; fit(); o.onSettings(); });
    vrow('文字の大きさ', scaleSel);
    body.append(view);

    // 強さの設定
    const tune = card('強さ', { help: '好みに合わせて変えられます。脱出に必要なクリック数と、与えるダメージは変わりません。' });
    const trow = rowGrid(tune, { form: true });
    s.tuning ??= { drainMul: 1, showFreq: 'normal', bindLen: 1 };
    const pick = (opts, value, onChange) => {
      const sel = el('select', '', { padding: '6px', fontSize: '15px' });
      for (const [v, l] of opts) {
        const opt = el('option', l);
        opt.value = String(v);
        sel.append(opt);
      }
      sel.value = String(value);
      sel.addEventListener('change', () => { onChange(sel.value); o.onSettings(); });
      return sel;
    };
    trow('吸われる経験値', pick(B.tuning.drainMuls.map((v) => [v, `×${v}${v === 1 ? '（標準）' : ''}`]), s.tuning.drainMul ?? 1, (v) => { s.tuning.drainMul = Number(v); }));
    trow('演出の頻度', pick([['low', '少なめ'], ['normal', '標準'], ['high', '多め']], s.tuning.showFreq ?? 'normal', (v) => { s.tuning.showFreq = v; }), undefined, '見せつけ・なめた擦り付けの起こりやすさと、敵の 1 ターンに出る大きな演出の数です。');
    trow('拘束の長さ', pick(B.tuning.bindLens.map((v) => [v, `×${v}${v === 1 ? '（標準）' : ''}`]), s.tuning.bindLen ?? 1, (v) => { s.tuning.bindLen = Number(v); }), undefined, '我慢が削られる速さです。長いほど、ゆっくり削られます。');
    body.append(tune);

    // 画面（2026-12-09）：全画面の切り替え・ゲームの終了。マウスだけでもできるように（F11・ウィンドウの × に頼らない）
    const scr = card('画面・操作');
    const srow = rowGrid(scr, { form: true });
    // 長押しの長さ（攻撃準備・敵を調べる）：マウスの操作がゆっくりでも、移動のクリックが長押しにならないように
    const holdSel = el('select', '', { padding: '6px' });
    for (const [v, l] of [['short', '短い'], ['normal', '標準'], ['long', '長い']]) {
      const opt = el('option', l);
      opt.value = v;
      holdSel.append(opt);
    }
    holdSel.value = s.holdSpeed ?? 'normal';
    holdSel.addEventListener('change', () => { s.holdSpeed = holdSel.value; o.onSettings(); });
    srow('長押しの長さ', holdSel, undefined, '攻撃の準備と、敵を調べるときの長押しです。クリックが長押しになってしまうときは、長くしてください。');
    // 選択肢の制限時間（2026-12-09）：敵の技の選択肢・おかわりの誘い。マウスでボタンまで動かす時間がほしいとき。止めると、答えるまで待ってくれる
    const decSel = el('select', '', { padding: '6px' });
    const DEC = [[1.5, '短め'], [1, '標準'], [0.5, '長め（2 倍）'], [0, '止める（答えるまで待つ）']];
    for (const [v, l] of DEC) {
      const opt = el('option', l);
      opt.value = String(v);
      decSel.append(opt);
    }
    const curDec = Number(s.decisionTimerScale ?? 1);
    decSel.value = String(DEC.reduce((a, b) => (Math.abs(b[0] - curDec) < Math.abs(a[0] - curDec) ? b : a))[0]);
    decSel.addEventListener('change', () => { s.decisionTimerScale = Number(decSel.value); o.onSettings(); });
    srow('選択肢の制限時間', decSel, undefined, '敵の誘いに答えるまでの時間です。');
    const fs = el('input');
    fs.type = 'checkbox';
    isFullscreen().then((on) => { fs.checked = on; });
    fs.addEventListener('change', () => { toggleFullscreen().then((on) => { fs.checked = on; }); });
    srow('全画面（F11）', fs);
    if (isApp()) {
      // 押し間違いで終わらないように、2回押し（3 秒で戻る）
      let armed = null;
      const quit = button('セーブして終了', () => {
        if (!armed) {
          quit.textContent = 'もう一度押すと終了します';
          armed = setTimeout(() => { armed = null; quit.textContent = 'セーブして終了'; }, 3000);
          return;
        }
        clearTimeout(armed);
        saveNow(save);
        quitGame();
      }, { small: true });
      quit.style.justifySelf = 'start';
      srow('ゲームの終了', quit);
    }
    body.append(scr);

    const fx = card('演出');
    const frow = rowGrid(fx, { form: true });
    const sel = el('select', '', { padding: '6px' });
    for (const [v, l] of [['full', 'すべて'], ['reduced', '控えめ'], ['off', 'なし']]) {
      const opt = el('option', l);
      opt.value = v;
      sel.append(opt);
    }
    sel.value = s.flashback;
    sel.addEventListener('change', () => { s.flashback = sel.value; o.onSettings(); });
    frow('フラッシュバック', sel);
    for (const [key, label] of [['screenShake', '画面の揺れ'], ['kissMarks', 'キスマーク'], ['spatialAudio', '立体音響'], ['showMinimap', 'ミニマップ'], ['lowMpHeartbeat', '我慢が少ないときの鼓動']]) {
      const c = el('input');
      c.type = 'checkbox';
      c.checked = s[key] !== false;
      c.addEventListener('change', () => { s[key] = c.checked; o.onSettings(); });
      frow(label, c);
    }
    const lensC = el('input');   // 2026-12-24：data/lens.js の表
    lensC.type = 'checkbox';
    lensC.checked = s.mapLens !== false;
    lensC.addEventListener('change', () => { s.mapLens = lensC.checked; o.onSettings(); });
    frow('遠くのぼけと灯りのにじみ', lensC, undefined, '遠くの景色をぼかし、灯りをにじませます。切ると、くっきり見えて、動きも少し軽くなります。');
    body.append(fx);

    // セーブデータ（2026-12-04）：ファイルに書き出す・読み込む（長く遊んだデータの控え）
    const sv = card('セーブデータ');
    sv.append(el('div', isApp() ? 'セーブは、このアプリの中に 1 つだけです。壊れたときに戻せるよう、ときどき書き出してください。' : 'セーブは、このブラウザの中に 1 つだけです。履歴の消去で消えることがあるので、ときどき書き出してください。', { fontSize: '13px', color: '#cbbbd0', marginBottom: '8px' }));
    const svMsg = el('div', '', { fontSize: '13px', marginTop: '8px', minHeight: '18px' });
    const svRow = el('div', '', { display: 'flex', gap: '10px', flexWrap: 'wrap' });
    svRow.append(button('ファイルに書き出す', () => {
      try {
        const blob = new Blob([exportSaveText(save)], { type: 'application/json' });
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const a = el('a');
        a.href = URL.createObjectURL(blob);
        a.download = `mdungeon-save-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        svMsg.style.color = '#9fe3ff';
        svMsg.textContent = `書き出しました（${a.download}）`;
      } catch (e) {
        svMsg.style.color = '#ff8fa8';
        svMsg.textContent = `書き出せませんでした：${e.message}`;
      }
    }));
    const file = el('input');
    file.type = 'file';
    file.accept = '.json,application/json';
    file.style.display = 'none';
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      file.value = '';
      if (!f) return;
      try {
        const next = importSaveText(await f.text());
        const runs = next.persistent?.runCount ?? 0;
        if (!window.confirm(`「${f.name}」を読み込みます。
今のセーブは、このファイルの中身で上書きされます（元に戻せません）。

読み込むと、ゲームが最初から読み込み直されます。よろしいですか？
（ファイルの記録：冒険 ${runs} 回）`)) return;
        replaceSave(next);
        location.reload();
      } catch (e) {
        svMsg.style.color = '#ff8fa8';
        svMsg.textContent = `読み込めませんでした：${e.message}`;
      }
    });
    svRow.append(button('ファイルから読み込む', () => file.click()), file);
    sv.append(svRow, svMsg);
    body.append(sv);

    // デバッグ：所持金・アイテム・装備を自由に変更（開いたまま操作できるよう、折りたたみ）
    const dbg = card('');
    const det = el('details');
    det.open = debugBagOpen;
    det.addEventListener('toggle', () => { debugBagOpen = det.open; });
    det.append(el('summary', 'デバッグ：所持金・アイテム・装備を変更する', { cursor: 'pointer', color: '#ffb9dc', fontWeight: 'bold' }));
    det.append(buildInventoryDebug(save, B, () => {
      o.onSettings();
      const top = body.scrollTop;
      render();
      body.scrollTop = top;
    }));
    dbg.append(det);
    if (DEBUG_ENABLED) body.append(dbg);
  }

  function onKey(ev) {
    ev.stopPropagation();
    if (ev.key === 'Escape' || ev.code === 'KeyM') {
      if (ev.target?.tagName === 'INPUT' && ev.key !== 'Escape') return;
      ev.preventDefault();
      close();
    }
  }
  window.addEventListener('keydown', onKey, true);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    o.onClose?.();
  }

  render();
  document.body.append(root);
  return { close, isOpen: () => !closed };
}
