// File: src/ui/statusView.js
// ステータス画面。マップの様子を少しぼかして、その上に重ねる（武器の棚と同じ）。
//   ステージ中は M キー・画面下の「ステータス」、拠点は姿見から開く。Esc / M で閉じる
//   上にいつも見る数（攻撃力・防御力・魔力・我慢・次のスキル）、その下にタブ（アイテム・装備・能力・スキル・記録。← → でも切り替え）
//   2026-12-15：上のメニュー（☰）をやめて、ここにまとめた。上にログ・地図・拠点へ・あきらめる。
//     アイテムのタブ（押す・数字キーで、すぐ使う）／能力のタブに、耐性・永続デバフ（前は画面の左と右上に出ていた）
//   2026-12-24：docs/ui-rules.md に合わせて整理（同じ数を 2 度出さない・無いものの欄は出さない・くわしい説明は「？」）
import { snapshot, gearResist } from './heroStatus.js';
import { UP, resistAvg } from './statBars.js';
import { isKey, keyNote } from '../data/keys.js';
import { manaCostMul } from '../battle/heroBonus.js';
import { activeSkillIds, RUN_SKILLS_BY_ID, skillEffect, skillKindName, skillParams } from '../data/runSkills.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { WEAPON_INFO } from '../data/weapons.js';
import { PARTS, PART_NAMES } from '../data/equipment.js';
import { heldRelics } from '../battle/relicSystem.js';
import { PINK, GOLD, UI, el, button, card, closeButton, helpTip, tabBar, fitPanel, uiScaleOf } from './uiKit.js';
import { treeView } from '../battle/skillTree.js';
import { buildTreeSummaryRow } from './treeCard.js';
import { themeOf } from '../data/enemyThemes.js';
import { rareEquipped } from '../battle/rareSkill.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { DEFENSE_COLOR, defenseCutText } from './hud/defenseShield.js';
import { listMarks, heroTitle, heroRelations } from '../battle/defeatMarks.js';

const CARD_BG = 'rgba(255,255,255,.05)';
const TABS = [
  { id: 'item', label: 'アイテム', help: '行商ちゃんの店・宝箱・拠点の補充の箱で手に入る。' },
  { id: 'gear', label: '装備', help: '武器・防具：床で拾う\nレリック：宝箱\nレアスキル：金の宝箱' },
  { id: 'body', label: '能力・デバフ' },
  { id: 'skill', label: 'スキル', help: '拠点に戻ると消える。' },
  { id: 'log', label: '記録' }
];
let lastTab = 'item';

/**
 * @param {object} o
 * @param {object} o.save
 * @param {object} o.B
 * @param {(attr: string) => number} [o.resistanceOf] いまの耐性（防具込み）
 * @param {() => void} [o.retreat] 拠点へ戻る（ステージ中だけ）
 * @param {() => boolean} [o.inSandbox]
 * @param {() => void} [o.endRecollection]
 * @param {() => void} [o.onChange]
 * @param {() => void} o.onClose
 * @param {() => Array<{id:string, icon:string, name:string, desc:string, n:number, ok:boolean, why:string}>} [o.items] 持ち物（使えるか・使えない理由）
 * @param {(id: string) => void} [o.useItem] アイテムを使う（ステータスを閉じてから）
 * @param {() => Array<object>} [o.defenseRows] 防御力の内訳（combat.heroDefenseParts）
 * @param {() => boolean} [o.defenseOff] 防御力が効かないあいだか（限界・絶頂）
 * @param {() => {atk:number, mul:number}} [o.attackNow] いまの攻撃力（吸われた分を含む）と倍率
 * @param {() => Array<object>} [o.debuffs] 永続デバフ（ui/debuffPanel.js collectDebuffs）
 * @param {() => string|null} [o.giveUp] あきらめる（できなければ理由）
 * @param {() => void} [o.toggleLog] ログ
 * @param {() => boolean} [o.toggleMap] 地図（出しているか）
 */
export function openStatusView(o) {
  const { save, B } = o;
  if (o.tab && TABS.some((x) => x.id === o.tab)) lastTab = o.tab;   // 開くタブ（レリックを押したら、装備）
  let msgText = '';

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '945', display: 'grid', placeItems: 'center', color: '#fff', fontFamily: B.ui.fontFamily,
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.45), rgba(8, 5, 12, 0.72))', backdropFilter: 'blur(4px)'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '18px 22px', borderRadius: '18px', boxSizing: 'border-box', overflow: 'hidden',
    background: 'rgba(28,16,36,.96)', border: `1px solid ${UI.panelLine}`
  });
  root.append(panel);
  fitPanel(panel, { scale: uiScaleOf(save), w: 960, h: 680 });   // 高さは決めて、タブの中身だけスクロール（タブで大きさが変わらない）

  function header() {
    const head = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px' });
    head.append(el('div', 'ステータス', { fontSize: '22px', fontWeight: 'bold', color: '#ffd6ec', marginRight: '10px' }));
    if (o.toggleLog) head.append(button(`ログ${keyNote('log')}`, () => { close(); o.toggleLog(); }, { small: true }));
    if (o.toggleMap) {
      const label = (on) => `${on ? '地図を隠す' : '地図を出す'}${keyNote('map')}`;
      const mb = button(label(o.mapOn?.()), () => { mb.textContent = label(o.toggleMap()); }, { small: true });
      head.append(mb);
    }
    head.append(el('div', '', { flex: '1' }));   // 冒険をやめる操作は、ログ・地図から離す
    if (o.inSandbox?.()) head.append(button('回想を終える', () => { close(); o.endRecollection?.(); }, { small: true, color: PINK }));
    else if (o.retreat) {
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
      head.append(rb);
    }
    if (o.giveUp && !o.inSandbox?.()) {
      const gb = button('あきらめる', () => {
        if (!gb.dataset.armed) {
          gb.dataset.armed = '1';
          gb.textContent = '身を任せる？（もう一度：敗北する）';
          gb.style.borderColor = PINK;
          return;
        }
        close();
        const why = o.giveUp();
        if (why) msgText = why;
      }, { small: true });
      gb.title = '敵に身を任せる。思いっきり濃くされて、搾り取られて敗北する（2 回押し）';
      head.append(gb);
    }
    const cb = closeButton(close);
    cb.style.marginLeft = '14px';   // 「あきらめる」と押し間違えない
    head.append(cb);
    return head;
  }

  // 数値の大きな札
  function stat(label, value, { color = '#fff0f7', sub = '', bar = null } = {}) {
    const box = el('div', '', { padding: '10px 12px', borderRadius: '12px', background: CARD_BG });
    // 文字を大きくしても、現在値と上限が 1 行に並び、3 本の棒の高さがそろうようにする。
    const size = value.length > 9 ? '18px' : value.length > 7 ? '20px' : '24px';
    box.append(el('div', label, { fontSize: '12px', color: '#cbbbd0' }), el('div', value, { fontSize: size, fontWeight: 'bold', color, lineHeight: '30px' }));
    if (bar) {
      const track = el('div', '', { height: '6px', borderRadius: '3px', background: 'rgba(0,0,0,.45)', overflow: 'hidden', marginTop: '6px' });
      track.append(el('div', '', { height: '100%', width: `${Math.max(0, Math.min(1, bar.rate)) * 100}%`, background: bar.color }));
      box.append(track);
    }
    if (sub) box.append(el('div', sub, { fontSize: '12px', color: '#cbbbd0', marginTop: '3px' }));
    return box;
  }

  // いつも見る数（上の帯）
  function summary(s) {
    const { mana, maxMana } = save.currentRun.hero;
    const limit = o.limitReading?.();
    const strip = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '10px' });
    const an = o.attackNow?.();
    strip.append(
      stat('攻撃力', `${Math.round(an?.atk ?? s.attack)}`, { color: GOLD, sub: `ダメージ ${Math.round(s.dmgMin * (an?.mul ?? 1))}〜${Math.round(s.dmgMax * (an?.mul ?? 1))}`, bar: an && an.mul < 0.999 ? { rate: an.mul, color: GOLD } : null }),
      stat('防御力', String(s.defense), { color: s.defense < 0 ? '#ff9fd0' : DEFENSE_COLOR, sub: o.defenseOff?.() ? '限界のあいだは効かない' : defenseCutText(s.defense, B) }),
      stat('魔力', `${mana}/${maxMana}`, { bar: { rate: mana / maxMana, color: '#ad81ff' } }),
      limit == null
        ? stat('我慢', `${s.mp}/${s.maxMp}`, { bar: { rate: s.mp / Math.max(1, s.maxMp), color: '#6fa8ff' } })
        : stat('限界ゲージ', `${limit}/100`, { bar: { rate: limit / 100, color: '#ff69ad' } }),
      save.persistent.baseUpgrades?.skillMemory
        ? stat('撃破でスキル', `あと ${s.nextSkill} 体`, { bar: { rate: 1 - s.nextSkill / s.interval, color: '#e6d8ea' } })
        : stat('技の記憶', '喪失中', { color: '#ff9fd0' })
    );
    return strip;
  }

  function heroSide(s) {
    const side = el('div', '', { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0' });
    // 永続デバフ（2026-12-15：右上の欄から移した）
    const ds = o.debuffs?.() ?? [];
    const dbox = card(`永続デバフ　${ds.length} 個`, { compact: true, help: '冒険が終わっても残る。\n僧侶ちゃんか行商ちゃんに頼むと消せる' });
    dbox.style.marginBottom = '0';
    const dgrid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '6px' });
    for (const d of ds) {
      const col = d.color ?? '#ff6fb8';
      const cell = el('div', '', { display: 'grid', gridTemplateColumns: '34px 1fr', gap: '8px', alignItems: 'start', padding: '6px 8px', borderRadius: '10px', background: 'rgba(0,0,0,.28)' });
      cell.append(el('div', d.glyph ?? '♡', { width: '34px', height: '34px', borderRadius: '9px', display: 'grid', placeItems: 'center', fontSize: '17px', fontWeight: 'bold', color: '#fff', background: `${col}66` }));
      const info = el('div', '', { minWidth: '0' });
      const hearts = d.max ? '♥'.repeat(Math.max(0, Math.min(d.max, d.stage ?? 0))) + '♡'.repeat(Math.max(0, d.max - Math.min(d.max, d.stage ?? 0))) + (d.lap > 1 ? ` ×${d.lap}` : '') : '';
      info.append(el('div', `${d.label ?? ''}${hearts ? `　${hearts}` : ''}`, { fontSize: '13px', fontWeight: 'bold', color: col }));
      for (const line of (d.desc ?? []).slice(0, 3)) info.append(el('div', line, { fontSize: '11px', color: '#e6d8ea', lineHeight: '1.4' }));
      cell.append(info);
      dgrid.append(cell);
    }
    dbox.append(dgrid);
    // 耐性（2026-12-29）：5 部位の平均で 1 本。いちばん弱い所だけ、名前を出す（ぜんぶの値は、カーソルを合わせると出る）
    const avg = resistAvg(s.resist);
    const signed = (v) => `${v > 0 ? '+' : ''}${v}`;
    const res = card(`耐性（平均）　${signed(avg)}`, { compact: true, help: PARTS.map((a) => `${PART_NAMES[a]}　${signed(s.resist[a])}`).join('\n') });
    res.style.marginBottom = '0';
    const track = el('div', '', { height: '10px', borderRadius: '5px', background: 'rgba(0,0,0,.45)', overflow: 'hidden', position: 'relative' });
    const len = Math.min(50, Math.abs(avg));
    track.append(el('div', '', { position: 'absolute', top: '0', bottom: '0', left: avg >= 0 ? '50%' : `${50 - len}%`, width: `${len}%`, background: avg >= 0 ? UP : '#ff4fa3' }),
      el('div', '', { position: 'absolute', top: '0', bottom: '0', left: 'calc(50% - 1px)', width: '2px', background: '#fff0f7' }));
    res.append(track);
    const weak = PARTS.reduce((w, a) => (s.resist[a] < s.resist[w] ? a : w), PARTS[0]);
    if (s.resist[weak] < avg - 0.5) res.append(el('div', `弱い所：${PART_NAMES[weak]} ${signed(s.resist[weak])}`, { fontSize: '13px', color: '#ff9fd0', marginTop: '6px' }));
    // 防御力の内訳（2026-12-29。docs/defense.md）
    const dc = card(`防御力　${s.defense}`, { compact: true, help: `削られる我慢が減る。経験値・限界ゲージ・魔力には効かない。\n体に触れない技（視線・声・香り）と、最上位技には、半分だけ効く（いまなら ${defenseCutText(s.defense, B, B.defense.softPierce).replace('削られる我慢 ', '')}）` });
    dc.style.marginBottom = '0';
    const dl = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '6px' });
    for (const r of s.defenseRows) {
      const line = el('div', '', { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '6px 10px', borderRadius: '9px', background: 'rgba(0,0,0,.28)', fontSize: '13px' });
      line.append(el('span', r.label, { color: '#e6d8ea', minWidth: '0' }), el('span', `${r.value > 0 ? '+' : ''}${r.value}`, { fontWeight: 'bold', color: r.value < 0 ? '#ff9fd0' : DEFENSE_COLOR }));
      dl.append(line);
    }
    dc.append(dl);
    const two = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', alignItems: 'start' });
    two.append(dc, res);
    side.append(two);
    if (ds.length) side.append(dbox);
    // 負けの証（2026-11-27）：肩書き・関係・証の一覧
    const marks = listMarks(save.persistent);
    if (marks.length) {
      const box = card('負けの証', { compact: true });
      box.style.marginBottom = '0';
      const title = heroTitle(save.persistent);
      if (title) box.append(el('div', `肩書き：${title}`, { fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }));
      for (const r of heroRelations(save.persistent)) box.append(el('div', r, { fontSize: '14px', fontWeight: 'bold', color: '#ff6fb8', marginBottom: '4px' }));
      const mgrid = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 16px', fontSize: '13px', lineHeight: '1.5' });
      for (const m of marks) {
        mgrid.append(el('div', `${m.def.icon} ${m.def.text}${m.stacks > 1 ? ` ×${m.stacks}` : ''}`, { fontWeight: 'bold', color: m.def.color }),
          el('div', `${m.def.debuff.name}：${m.def.debuff.desc}`, { color: '#e6d8ea' }));
      }
      box.append(mgrid);
      side.append(box);
    }
    return side;
  }

  // 装備・スキルの 1 枠：アイコン・種類・名前・効き目。locked：外せない理由があるときだけ・note：下の小さい字・short：足りない魔力
  function slot(kind, glyph, color, name, sub, { locked = '', empty = false, note = '', short = 0 } = {}) {
    const box = el('div', '', {
      display: 'grid', gridTemplateColumns: '56px 1fr', gap: '14px', alignItems: 'start', padding: '14px 16px', borderRadius: '14px',
      background: empty ? 'rgba(255,255,255,.02)' : CARD_BG
    });
    box.append(el('div', glyph, {
      width: '56px', height: '56px', borderRadius: '14px', display: 'grid', placeItems: 'center', fontSize: '26px', fontWeight: 'bold',
      color: empty ? '#776a80' : color, background: 'rgba(0,0,0,.35)'
    }));
    const info = el('div', '', { minWidth: '0', display: 'flex', flexDirection: 'column', gap: '2px' });
    info.append(el('div', kind, { fontSize: '12px', color: '#cbbbd0' }), el('div', name, { fontSize: '17px', fontWeight: 'bold', color: empty ? '#a596b0' : '#fff0f7' }));
    if (sub) info.append(el('div', sub, { fontSize: '14px', color: empty ? '#b5a6bf' : '#efe2f0', lineHeight: '1.5', whiteSpace: 'pre-line' }));
    if (note) info.append(el('div', short > 0 ? `${note}（あと ${short}）` : note, { fontSize: '13px', color: short > 0 ? '#ffcf8a' : '#cbbbd0' }));
    if (locked) info.append(el('div', locked, { fontSize: '13px', fontWeight: 'bold', color: '#ff9fd0' }));
    box.append(info);
    return box;
  }

  function gearSide(s) {
    const side = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '10px', minWidth: '0' });
    const wi = WEAPON_INFO[s.weaponType];
    side.append(slot('武器', wi?.glyph ?? '剣', wi?.color ?? GOLD, s.weapon, [wi?.reach ? `届く範囲：${wi.reach}` : '', s.weaponDesc].filter(Boolean).join('\n')));
    side.append(s.armor
      ? slot('防具', '防', '#9fe3ff', s.armor.name, [s.armor.text, `耐久 ${s.armor.dur} / ${s.armor.maxDur}`, s.armor.desc].filter(Boolean).join('\n'))
      : slot('防具', '防', '#9fe3ff', 'なし', '床で拾う', { empty: true }));
    // レリック（2026-11-24。装飾品をまとめた）：同じ物はまとめて ×n
    const held = heldRelics(save.currentRun, B);
    if (!held.length) side.append(slot('レリック', '✦', '#d9a6ff', 'なし', '宝箱から出る', { empty: true }));
    for (const h of held) {
      const d = h.def;
      side.append(slot('レリック', d.icon, d.cursed ? PINK : '#d9a6ff', `${d.name}${h.n > 1 ? ` ×${h.n}` : ''}${d.cursed ? '（呪い）' : ''}`, d.cursed ? `${d.desc}\n代償：${d.cost}` : d.desc, { locked: d.cursed ? '呪いで外せない' : '' }));
    }
    // レアスキル（金の宝箱で選ぶ。1 回の冒険で 1 つ。拠点に戻ると消える）
    const rid = rareEquipped(save.persistent);
    side.append(rid
      ? slot('レアスキル', '◆', '#7ff0ff', RARE_SKILLS[rid].name, RARE_SKILLS[rid].desc)
      : slot('レアスキル', '◆', '#7ff0ff', 'なし', '持っているノードから金の宝箱に出る', { empty: true }));
    return side;
  }

  // アイテム（2026-12-15：左上の枠から移した）：大きな札で、押すとすぐ使う。数字キーでも
  function itemsSide() {
    const list = o.items?.() ?? [];
    const box = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
    if (!list.length) {
      box.append(el('div', 'アイテムは無い', { fontSize: '14px', color: '#cbbbd0' }));
      return box;
    }
    if (o.giveUp) box.append(el('div', '使うと 1 ターン進む', { fontSize: '13px', color: '#cbbbd0' }));
    const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '10px' });
    list.forEach((it, i) => {
      const has = it.n > 0;
      const col = has ? '#ffb3d9' : '#776';
      const cell = el('div', '', {
        display: 'grid', gridTemplateColumns: '34px 1fr', gap: '10px', alignItems: 'stretch', padding: '12px', borderRadius: '14px',
        background: has ? CARD_BG : 'rgba(255,255,255,.02)', opacity: has ? '1' : '0.6'
      });
      cell.append(el('div', it.icon, { width: '34px', height: '34px', display: 'grid', placeItems: 'center', fontSize: '26px', fontWeight: 'bold', color: col }));
      const info = el('div', '', { minWidth: '0', display: 'flex', flexDirection: 'column', gap: '4px' });
      info.append(el('div', `${it.name}　×${it.n}`, { fontSize: '16px', fontWeight: 'bold', color: has ? '#fff0f7' : '#998' }),
        el('div', it.desc, { fontSize: '12px', color: '#e6d8ea', lineHeight: '1.45' }));
      if (it.preview) info.append(el('div', it.preview, { fontSize: '15px', fontWeight: 'bold', color: '#ffd36b', whiteSpace: 'nowrap' }));
      const row = el('div', '', { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginTop: 'auto', paddingTop: '4px' });
      const b = button(`使う［${i + 1}］`, () => use(it), { small: true, color: it.ok ? PINK : undefined });
      if (!it.ok) { b.disabled = true; b.style.opacity = '0.45'; b.style.cursor = 'default'; }
      row.append(b);
      if (!it.ok && it.why && has) row.append(el('span', it.why, { fontSize: '11px', color: '#ff9fd0' }));
      info.append(row);
      cell.append(info);
      grid.append(cell);
    });
    box.append(grid);
    return box;
  }
  function use(it) {
    if (!it?.ok || !o.useItem) {
      if (it?.why) { msgText = it.why; render(); }
      return;
    }
    close();
    o.useItem(it.id);
  }

  // 身につけているスキル：左上の枠と同じ順で、そのあとに常時スキルを並べる。
  function skillsSide() {
    const have = save.currentRun.runSkills ?? {};
    const ids = activeSkillIds(save.currentRun, 99);
    const traits = Object.keys(have).filter((id) => have[id] && RUN_SKILLS_BY_ID[id]?.trait);
    if (!ids.length && !traits.length) return el('div', 'まだ無い', { fontSize: '15px', color: '#cbbbd0' });
    const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '10px', minWidth: '0' });
    ids.forEach((id, i) => {
      const s = RUN_SKILLS_BY_ID[id];
      const n = have[id];
      const mana = o.skillMana?.(id) ?? skillParams(B, id, n, manaCostMul(save, B), save.currentRun.hero.maxMana).mana;
      grid.append(slot(`${i + 1} キー・${skillKindName(s)}`, s.icon, s.color ?? '#ffe066', `${s.name}${s.max > 1 ? `　Lv${n} / ${s.max}` : ''}`, skillEffect(s, B, n), { note: `消費魔力 ${mana}`, short: mana - save.currentRun.hero.mana }));
    });
    for (const id of traits) {
      const s = RUN_SKILLS_BY_ID[id];
      grid.append(slot(skillKindName(s), s.icon, '#9fe3ff', s.name, skillEffect(s, B)));
    }
    return grid;
  }

  // イベント（進行中の進め方）と、目覚めた力
  function eventsSide() {
    const p = save.persistent;
    const box = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
    const heading = (text, help) => {
      const h = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 'bold', color: UI.head });
      h.append(el('span', text), helpTip(help));
      return h;
    };
    // クエスト（この冒険だけ）：盗まれた物を取り返す
    const quests = (save.currentRun.quests ?? []).slice(-6).reverse();
    if (quests.length) {
      box.append(heading('クエスト', '盗んだ子を倒すと、取り返せる。\n行商ちゃんの所で売られると、その子が強くなる。'));
      for (const q of quests) {
        const st = { active: ['追跡中', '#ffd36b'], done: ['達成', '#9fe3ff'], failed: ['失敗', '#ff9fd0'] }[q.state] ?? ['', '#fff'];
        const cell = el('div', '', { padding: '10px 12px', borderRadius: '12px', background: CARD_BG });
        const line = el('div', '', { display: 'flex', gap: '12px', fontSize: '14px', fontWeight: 'bold' });
        line.append(el('span', st[0], { color: st[1], flexShrink: '0' }), el('span', `${q.thief}から「${q.items.join('・')}」を取り返す`));
        cell.append(line);
        if (q.state === 'active') cell.append(el('div', '売られるか、階を移ると失敗', { fontSize: '13px', color: '#ff9fd0', marginTop: '2px' }));
        else if (q.note) cell.append(el('div', q.note, { fontSize: '13px', color: '#cbbbd0', marginTop: '2px' }));
        box.append(cell);
      }
    }
    // 女の子のウェブ：出会った子の進み具合（くわしくは図鑑・全体図）
    const trees = Object.keys(p.skillTrees ?? {}).map((id) => [id, treeView(p, id, B)]).filter(([, v]) => v);
    if (trees.length) box.append(heading('女の子のウェブ', 'あなたを果てさせた子のウェブが伸びる。くわしくは、拠点の図鑑。'));
    if (!trees.length && !quests.length) box.append(el('div', 'まだ記録は無い', { fontSize: '14px', color: '#cbbbd0' }));
    for (const [id, v] of trees) box.append(buildTreeSummaryRow(ENEMIES_BY_ID[id]?.name ?? id, themeOf(id).main, v));
    return box;
  }

  function render() {
    panel.textContent = '';
    const env = { defenseRows: o.defenseRows, ...(o.resistanceOf ? { resistBaseOf: (a) => o.resistanceOf(a) - gearResist(save, a) } : {}) };
    const s = snapshot(save, B, env);
    panel.append(header(), summary(s), tabBar(TABS, lastTab, (id) => { lastTab = id; render(); }));
    const body = lastTab === 'item' ? itemsSide() : lastTab === 'gear' ? gearSide(s) : lastTab === 'body' ? heroSide(s) : lastTab === 'skill' ? skillsSide() : eventsSide();
    const scroller = el('div', '', { flex: '1', minHeight: '0', overflowY: 'auto', paddingRight: '4px', scrollbarColor: `${PINK}88 transparent`, scrollbarWidth: 'thin' });
    scroller.append(body);
    panel.append(scroller);
    panel.append(el('div', msgText, { minHeight: '1.2em', fontSize: '13px', color: '#ff9fd0' }));
  }

  function onKey(ev) {
    if (ev.key === 'Escape' || isKey('menu', ev.code)) {
      ev.preventDefault();
      ev.stopPropagation();
      close();
    } else if (/^[1-9]$/.test(ev.key) && o.items && lastTab === 'item') {   // 数字キー：アイテムを、すぐ使う（アイテムのタブを見ているときだけ。ほかのタブで、見えない物を使わない）
      ev.preventDefault();
      ev.stopPropagation();
      const it = (o.items() ?? [])[Number(ev.key) - 1];
      if (it) use(it);
    } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {   // タブを切り替える
      ev.preventDefault();
      ev.stopPropagation();
      const i = TABS.findIndex((t) => t.id === lastTab);
      lastTab = TABS[(i + (ev.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id;
      render();
    }
  }
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    o.onClose?.();
  }
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) close(); });
  window.addEventListener('keydown', onKey, true);
  render();
  document.body.append(root);
  return { close, isOpen: () => !closed };
}
