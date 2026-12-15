// File: src/ui/statusView.js
// ステータス画面。マップの様子を少しぼかして、その上に重ねる（武器の棚と同じ）。
//   左：主人公（与えるダメージ・HP・MP・次の技能まで・耐性）／右：装備 4 枠（武器・防具・装飾品 ×2）
//   武器・防具は拾ったときだけ変えられる。装飾品は、ここで持ち物と付け替えられる（呪いは外せない）
//   ステージ中は M キー・画面下の「ステータス」、拠点は姿見から開く。Esc / M で閉じる
//   2026-12-04：分かりやすく作り直し。上にいつも見る数（ダメージ・HP・我慢・次の技能）、その下にタブ（装備・能力・スキル・記録。← → でも切り替え）。
//     装備の枠は、大きなアイコン・種類の札・効き目・「どうすれば変えられるか」の札
//   2026-12-15：上のメニュー（☰）をやめて、ここにまとめた。上にログ・地図・拠点へ・あきらめる。
//     アイテムのタブ（押す・数字キーで、すぐ使う）／能力のタブに、攻撃力・耐性・永続デバフ（前は画面の左と右上に出ていた）
import { snapshot, gearResist, UP } from './heroStatus.js';
import { RUN_SKILLS, runSkillDesc } from '../data/runSkills.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { WEAPON_INFO } from '../data/weapons.js';
import { PARTS, PART_NAMES } from '../data/equipment.js';
import { heldRelics } from '../battle/relicSystem.js';
import { ATTRS } from '../data/enemies.js';
import { PINK, GOLD, el, button, fitPanel, uiScaleOf, slideIn } from './uiKit.js';
import { treeView } from '../battle/skillTree.js';
import { buildTreeSummaryRow } from './treeCard.js';
import { themeOf } from '../data/enemyThemes.js';
import { rareEquipped } from '../battle/rareSkill.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { listMarks, heroTitle, heroRelations } from '../battle/defeatMarks.js';

const CARD_BG = 'rgba(255,255,255,.05)';
const LINE = 'rgba(255,190,225,.22)';
const TABS = [
  { id: 'item', icon: '◍', label: 'アイテム', hint: '押すか、数字キー（1〜）で、すぐ使う（ステータスが閉じて、1 ターン使う）' },
  { id: 'gear', icon: '⚔', label: '装備', hint: 'いま身につけている物。武器・防具は床で拾ったときに持ち替え、レリックは宝箱から' },
  { id: 'body', icon: '♥', label: '能力・デバフ', hint: '攻撃力・部位ごとの耐性（0 より下は弱い）・永続デバフ・負けの証' },
  { id: 'skill', icon: '✦', label: 'スキル', hint: 'この冒険で身につけたスキル（拠点に戻ると消える）' },
  { id: 'log', icon: '⚑', label: '記録', hint: '進めているクエストと、女の子たちのスキルウェブ' }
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
    background: 'linear-gradient(160deg, rgba(60,30,70,.94), rgba(20,10,26,.96))', border: `2px solid ${PINK}88`, boxShadow: `0 0 30px ${PINK}44`
  });
  root.append(panel);
  fitPanel(panel, { scale: uiScaleOf(save), w: 960, h: 680 });   // 高さは決めて、タブの中身だけスクロール（タブで大きさが変わらない）

  function header() {
    const head = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px' });
    head.append(el('div', '♥ ステータス', { fontSize: '22px', fontWeight: 'bold', color: '#ffd6ec' }), el('div', '', { flex: '1' }));
    if (o.toggleLog) head.append(button('ログ（L）', () => { close(); o.toggleLog(); }, { small: true }));
    if (o.toggleMap) {
      const label = (on) => (on ? '地図を隠す（Tab）' : '地図を出す（Tab）');
      const mb = button(label(o.mapOn?.()), () => { mb.textContent = label(o.toggleMap()); }, { small: true });
      head.append(mb);
    }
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
      gb.title = 'HP 1 になって、敵に身を任せる。思いっきり濃くされて、搾り取られて敗北する（2 回押し）';
      head.append(gb);
    }
    head.append(button('閉じる（Esc）', close, { small: true }));
    return head;
  }

  // 数値の大きな札
  function stat(label, value, { color = '#fff0f7', sub = '', bar = null } = {}) {
    const box = el('div', '', { padding: '10px 12px', borderRadius: '12px', background: CARD_BG, border: `1px solid ${LINE}` });
    box.append(el('div', label, { fontSize: '12px', color: '#cbbbd0' }), el('div', value, { fontSize: '24px', fontWeight: 'bold', color, lineHeight: '1.25' }));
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
    const strip = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '10px' });
    const an = o.attackNow?.();
    strip.append(
      stat('攻撃力', `${Math.round(an?.atk ?? s.attack)}`, { color: GOLD, sub: an && an.mul < 0.999 ? `吸われて ${Math.round(an.mul * 100)}%` : '', bar: an ? { rate: Math.min(1, an.mul), color: 'linear-gradient(90deg, #d8a040, #ffe9a0)' } : null }),
      stat('与えるダメージ', `${s.dmgMin}〜${s.dmgMax}`, { color: GOLD }),
      stat('HP', `${s.hp} / ${s.maxHp}`, { bar: { rate: s.hp / Math.max(1, s.maxHp), color: 'linear-gradient(90deg, #ff4f7a, #ff9fb8)' } }),
      stat('我慢', `${s.mp} / ${s.maxMp}`, { bar: { rate: s.mp / Math.max(1, s.maxMp), color: 'linear-gradient(90deg, #4f8bff, #9fd0ff)' } }),
      stat('次の技能まで', `あと ${s.nextSkill} 体`, { color: '#9fe3ff', bar: { rate: 1 - s.nextSkill / s.interval, color: 'linear-gradient(90deg, #6fd0ff, #c8f7ff)' } })
    );
    return strip;
  }

  function heroSide(s) {
    const side = el('div', '', { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0' });
    // 永続デバフ（2026-12-15：右上の欄から移した）
    const ds = o.debuffs?.() ?? [];
    const dbox = el('div', '', { padding: '10px 12px', borderRadius: '12px', background: CARD_BG, border: '1px solid #ff6fb866' });
    dbox.append(el('div', `永続デバフ（冒険が終わっても残る）${ds.length ? `　${ds.length} こ` : ''}`, { fontSize: '12px', color: '#ff9fd0', marginBottom: '6px', fontWeight: 'bold' }));
    if (!ds.length) dbox.append(el('div', 'いまは無い', { fontSize: '13px', color: '#cbbbd0' }));
    const dgrid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '6px' });
    for (const d of ds) {
      const col = d.color ?? '#ff6fb8';
      const card = el('div', '', { display: 'grid', gridTemplateColumns: '34px 1fr', gap: '8px', alignItems: 'start', padding: '6px 8px', borderRadius: '10px', background: 'rgba(0,0,0,.28)', border: `1px solid ${col}55` });
      card.append(el('div', d.glyph ?? '♡', { width: '34px', height: '34px', borderRadius: '9px', display: 'grid', placeItems: 'center', fontSize: '17px', fontWeight: 'bold', color: '#fff', background: `radial-gradient(circle at 50% 35%, ${col}cc, ${col}44)`, textShadow: '0 0 6px #000' }));
      const info = el('div', '', { minWidth: '0' });
      const hearts = d.max ? '♥'.repeat(Math.max(0, Math.min(d.max, d.stage ?? 0))) + '♡'.repeat(Math.max(0, d.max - Math.min(d.max, d.stage ?? 0))) + (d.lap > 1 ? ` ×${d.lap}` : '') : '';
      info.append(el('div', `${d.label ?? ''}${hearts ? `　${hearts}` : ''}`, { fontSize: '13px', fontWeight: 'bold', color: col }));
      for (const line of (d.desc ?? []).slice(0, 3)) info.append(el('div', line, { fontSize: '11px', color: '#e6d8ea', lineHeight: '1.4' }));
      card.append(info);
      dgrid.append(card);
    }
    dbox.append(dgrid);
    // 耐性：部位ごとの札（マイナスはピンク）
    const res = el('div', '', { padding: '10px 12px', borderRadius: '12px', background: CARD_BG, border: `1px solid ${LINE}` });
    res.append(el('div', '耐性', { fontSize: '12px', color: '#cbbbd0', marginBottom: '6px' }));
    const row = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' });
    for (const a of PARTS) {
      const v = s.resist[a];
      const chip = el('div', '', { textAlign: 'center', padding: '6px 0', borderRadius: '9px', background: 'rgba(0,0,0,.3)', border: `1px solid ${ATTRS[a].color}66` });
      chip.append(el('div', PART_NAMES[a], { fontSize: '13px', fontWeight: 'bold', color: ATTRS[a].color }),
        el('div', `${v > 0 ? '+' : ''}${v}`, { fontSize: '18px', fontWeight: 'bold', color: v < 0 ? '#ff9fd0' : v > 0 ? UP : '#fff0f7' }));
      const track = el('div', '', { height: '5px', margin: '4px 8px 0', borderRadius: '3px', background: 'rgba(0,0,0,.45)', overflow: 'hidden', position: 'relative' });
      track.append(el('div', '', { position: 'absolute', top: '0', bottom: '0', left: v >= 0 ? '50%' : `${50 - Math.min(50, -v)}%`, width: `${Math.min(50, Math.abs(v))}%`, background: v >= 0 ? UP : '#ff4fa3' }));
      chip.append(track);
      row.append(chip);
    }
    res.append(row);
    side.append(res);
    side.append(dbox);
    // 負けの証（2026-11-27）：肩書き・関係・証の一覧
    const marks = listMarks(save.persistent);
    if (marks.length) {
      const box = el('div', '', { padding: '10px 12px', borderRadius: '12px', background: CARD_BG, border: '1px solid #ff6fb866' });
      box.append(el('div', '負けの証', { fontSize: '12px', color: '#ff9fd0', marginBottom: '6px', fontWeight: 'bold' }));
      const title = heroTitle(save.persistent);
      if (title) box.append(el('div', `肩書き：${title}`, { fontSize: '14px', fontWeight: 'bold', color: '#9fd0ff' }));
      for (const r of heroRelations(save.persistent)) box.append(el('div', `♡ ${r}`, { fontSize: '14px', fontWeight: 'bold', color: '#ff6fb8' }));
      for (const m of marks) {
        box.append(el('div', `${m.def.icon} ${m.def.text}${m.stacks > 1 ? ` ×${m.stacks}` : ''}　―　${m.def.debuff.name}：${m.def.debuff.desc}`, { fontSize: '12px', color: m.def.color, lineHeight: '1.5' }));
      }
      side.append(box);
    }
    return side;
  }

  // 装備の 1 枠（2026-12-04：大きなアイコン・種類の札・効き目・変え方の札）
  function slot(kind, glyph, color, name, sub, { action = null, locked = '', empty = false } = {}) {
    const box = el('div', '', {
      display: 'grid', gridTemplateColumns: '64px 1fr auto', gap: '14px', alignItems: 'center', padding: '12px 14px', borderRadius: '14px', position: 'relative', overflow: 'hidden',
      background: empty ? 'rgba(255,255,255,.02)' : `linear-gradient(100deg, ${color}22, rgba(255,255,255,.03) 55%)`,
      border: `1px solid ${empty ? 'rgba(255,255,255,.12)' : `${color}88`}`, boxShadow: empty ? 'none' : `inset 3px 0 0 ${color}`
    });
    box.append(el('div', glyph, {
      width: '64px', height: '64px', borderRadius: '16px', display: 'grid', placeItems: 'center', fontSize: '30px', fontWeight: 'bold',
      color: empty ? '#776' : color, background: empty ? 'rgba(0,0,0,.3)' : `radial-gradient(circle at 50% 40%, ${color}44, rgba(0,0,0,.45) 70%)`,
      border: `1px solid ${empty ? '#443' : color}77`, textShadow: empty ? 'none' : `0 0 12px ${color}`
    }));
    const info = el('div', '', { minWidth: '0', display: 'flex', flexDirection: 'column', gap: '3px' });
    const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' });
    top.append(el('span', kind, { fontSize: '11px', fontWeight: 'bold', padding: '1px 8px', borderRadius: '999px', color: empty ? '#bba' : '#1d0b1c', background: empty ? 'rgba(255,255,255,.1)' : color }),
      el('span', name, { fontSize: '17px', fontWeight: 'bold', color: empty ? '#998' : '#fff0f7' }));
    info.append(top);
    if (sub) info.append(el('div', sub, { fontSize: '13px', color: empty ? '#a99' : '#e6d8ea', lineHeight: '1.5', whiteSpace: 'pre-line' }));
    box.append(info);
    if (action) box.append(action);
    else if (locked) box.append(el('div', locked, { fontSize: '11px', color: '#d8c8e0', textAlign: 'center', whiteSpace: 'nowrap', padding: '4px 8px', borderRadius: '8px', background: 'rgba(0,0,0,.3)', border: '1px solid rgba(255,255,255,.12)' }));
    else box.append(el('span'));
    return box;
  }

  function gearSide(s) {
    const side = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '10px', minWidth: '0' });
    const wi = WEAPON_INFO[s.weaponType];
    side.append(slot('武器', wi?.glyph ?? '剣', wi?.color ?? GOLD, s.weapon, `攻撃力 ${s.attack}・${wi?.reach ?? ''}${s.weaponDesc ? `・${s.weaponDesc}` : ''}`, { locked: '拾うと持ち替え' }));
    side.append(s.armor
      ? slot('防具', '防', '#9fe3ff', s.armor.name, `${s.armor.text}・耐久 ${s.armor.dur}/${s.armor.maxDur}${s.armor.desc ? `　${s.armor.desc}` : ''}`, { locked: '拾うと着替え' })
      : slot('防具', '防', '#9fe3ff', 'なし', '床に落ちている防具を拾うと着られる', { empty: true }));
    // レリック（2026-11-24。装飾品をまとめた）：同じ物はまとめて ×n
    const held = heldRelics(save.currentRun, B);
    if (!held.length) side.append(slot('レリック', '✦', '#d9a6ff', 'なし', '宝箱を開けると、1 つ選べる（拠点に戻ると、雪辱ポイントに換わる）', { empty: true }));
    for (const h of held) {
      const d = h.def;
      side.append(slot('レリック', d.icon, d.cursed ? PINK : '#d9a6ff', `${d.name}${h.n > 1 ? ` ×${h.n}` : ''}${d.cursed ? '（呪い）' : ''}`, d.cursed ? `効き目：${d.desc}\n【代償】${d.cost}` : `効き目：${d.desc}`, { locked: d.cursed ? '呪いで外せない' : '' }));
    }
    // レアスキル（金の宝箱で選ぶ。1 回の冒険で 1 つ。拠点に戻ると消える）
    const rid = rareEquipped(save.persistent);
    side.append(rid
      ? slot('レアスキル', '◆', '#7ff0ff', RARE_SKILLS[rid].name, RARE_SKILLS[rid].desc, { locked: 'この冒険だけ' })
      : slot('レアスキル', '◆', '#7ff0ff', 'なし', '勇者のウェブで開くと、冒険の中の金の宝箱から出る（1 回の冒険で 1 つ）', { empty: true }));
    return side;
  }

  // アイテム（2026-12-15：左上の枠から移した）：大きな札で、押すとすぐ使う。数字キーでも
  function itemsSide() {
    const list = o.items?.() ?? [];
    const box = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
    if (!list.length) {
      box.append(el('div', 'アイテムは無い（行商ちゃん・宝箱で手に入る）', { fontSize: '13px', color: '#cbbbd0' }));
      return box;
    }
    const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' });
    list.forEach((it, i) => {
      const has = it.n > 0;
      const col = has ? '#ffb3d9' : '#776';
      const card = el('div', '', {
        display: 'grid', gridTemplateColumns: '58px 1fr', gap: '12px', alignItems: 'center', padding: '12px 14px', borderRadius: '14px',
        background: has ? 'linear-gradient(100deg, rgba(255,120,190,.16), rgba(255,255,255,.03) 60%)' : 'rgba(255,255,255,.02)',
        border: `1px solid ${has ? '#ff9fd088' : 'rgba(255,255,255,.12)'}`, opacity: has ? '1' : '0.6'
      });
      card.append(el('div', it.icon, { width: '58px', height: '58px', borderRadius: '14px', display: 'grid', placeItems: 'center', fontSize: '28px', fontWeight: 'bold', color: col, background: 'radial-gradient(circle at 50% 40%, rgba(255,120,190,.3), rgba(0,0,0,.45) 70%)', border: `1px solid ${col}77` }));
      const info = el('div', '', { minWidth: '0', display: 'flex', flexDirection: 'column', gap: '4px' });
      info.append(el('div', `${it.name}　×${it.n}`, { fontSize: '16px', fontWeight: 'bold', color: has ? '#fff0f7' : '#998' }),
        el('div', it.desc, { fontSize: '12px', color: '#e6d8ea', lineHeight: '1.45' }));
      const row = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' });
      const b = button(`使う［${i + 1}］`, () => use(it), { small: true, color: it.ok ? PINK : undefined });
      if (!it.ok) { b.disabled = true; b.style.opacity = '0.45'; b.style.cursor = 'default'; }
      row.append(b);
      if (!it.ok && it.why) row.append(el('span', it.why, { fontSize: '11px', color: '#ff9fd0' }));
      info.append(row);
      card.append(info);
      grid.append(card);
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

  // 身につけている技能（この冒険だけ）：押して使うスキル（レベル・待ち時間）と、常時の技能（回数）
  function skillsSide() {
    const have = save.currentRun.runSkills ?? {};
    const ids = RUN_SKILLS.filter((s) => s.active && (have[s.id] ?? 0) > 0);   // 常に効く技能は、レリックの欄に出る（2026-11-27）
    const box = el('div', '', { display: 'flex', flexDirection: 'column', gap: '6px' });
    box.append(el('div', '✦ 身につけているスキル（この冒険だけ）', { fontSize: '15px', fontWeight: 'bold', color: '#9fe3ff' }));
    if (!ids.length) {
      box.append(el('div', 'まだ無い（敵を倒すと、技能を選べる）', { fontSize: '12px', color: '#cbbbd0' }));
      return box;
    }
    const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '6px' });
    const active = ids.filter((s) => s.active);
    const passive = ids.filter((s) => !s.active);
    for (const s of [...active, ...passive]) {
      const n = have[s.id];
      const tag = s.active ? (s.max > 1 ? `Lv${n}` : 'スキル') : (s.max > 1 ? `${n} / ${s.max}` : '');
      const edge = s.active ? `${s.color ?? '#ffe066'}88` : 'rgba(159,227,255,.35)';
      const card = el('div', '', { padding: '7px 10px', borderRadius: '10px', background: CARD_BG, border: `1px solid ${edge}` });
      card.append(
        el('div', `${s.icon} ${s.name}${tag ? `　${tag}` : ''}`, { fontSize: '14px', fontWeight: 'bold', color: s.active ? (s.color ?? '#ffe066') : '#d6f2ff' }),
        el('div', runSkillDesc(s, B, n), { fontSize: '11px', color: '#e6d8ea', lineHeight: '1.4', marginTop: '2px' })
      );
      grid.append(card);
    }
    box.append(grid);
    return box;
  }

  // イベント（進行中の進め方）と、目覚めた力
  function eventsSide() {
    const p = save.persistent;
    const box = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
    // クエスト（この冒険だけ）：盗まれた物を取り返す
    const quests = (save.currentRun.quests ?? []).slice(-6).reverse();
    if (quests.length) {
      box.append(el('div', '⚑ クエスト（この冒険だけ）', { fontSize: '15px', fontWeight: 'bold', color: '#ffd36b' }));
      for (const q of quests) {
        const st = { active: ['追跡中', '#ffd36b'], done: ['達成', '#9fe3ff'], failed: ['失敗', '#ff9fd0'] }[q.state] ?? ['', '#fff'];
        const card = el('div', '', { padding: '8px 12px', borderRadius: '12px', background: CARD_BG, border: `1px solid ${st[1]}66` });
        card.append(el('div', `【${st[0]}】${q.thief}から「${q.items.join('・')}」を取り返す`, { fontSize: '14px', fontWeight: 'bold', color: st[1] }));
        if (q.state === 'active') card.append(el('div', '進め方：その子を倒せば取り返せる。行商ちゃんがいる階では、行商ちゃんの所へ売りに走る（売られると失敗し、その子の力が目覚める）。階を移ると持ち逃げされる', { fontSize: '12px', color: '#fff0f7', lineHeight: '1.45', marginTop: '2px' }));
        else if (q.note) card.append(el('div', q.note, { fontSize: '12px', color: '#cbbbd0', marginTop: '2px' }));
        box.append(card);
      }
    }
    // スキルウェブ：出会った子の進み具合（くわしくは図鑑・全体図）
    const trees = Object.keys(p.skillTrees ?? {}).map((id) => [id, treeView(p, id, B)]).filter(([, v]) => v);
    box.append(el('div', '♡ スキルウェブ', { fontSize: '15px', fontWeight: 'bold', color: '#ffb9dc' }));
    if (!trees.length) box.append(el('div', 'まだ誰のウェブも伸びていない（果てさせた子のウェブが伸びる。くわしくは図鑑）', { fontSize: '12px', color: '#cbbbd0' }));
    for (const [id, v] of trees) box.append(buildTreeSummaryRow(ENEMIES_BY_ID[id]?.name ?? id, themeOf(id).main, v));
    return box;
  }

  function tabBar() {
    const bar = el('div', '', { display: 'flex', gap: '6px', borderBottom: `1px solid ${LINE}` });
    for (const t of TABS) {
      const on = t.id === lastTab;
      const b = el('button', `${t.icon} ${t.label}`, {
        padding: '9px 20px', font: 'inherit', fontSize: '15px', fontWeight: 'bold', cursor: 'pointer', borderRadius: '12px 12px 0 0', marginBottom: '-1px',
        color: on ? '#2a0d24' : '#e6d8ea', background: on ? 'linear-gradient(180deg, #ffd6ec, #ff9fd0)' : 'rgba(255,255,255,.05)',
        border: `1px solid ${on ? '#ffb9dc' : LINE}`, borderBottom: on ? '1px solid #ff9fd0' : `1px solid ${LINE}`
      });
      b.type = 'button';
      b.addEventListener('click', () => { lastTab = t.id; render(); });
      bar.append(b);
    }
    return bar;
  }

  function render() {
    panel.textContent = '';
    const env = o.resistanceOf ? { resistBaseOf: (a) => o.resistanceOf(a) - gearResist(save, a) } : {};
    const s = snapshot(save, B, env);
    panel.append(header(), summary(s), tabBar());
    const T = TABS.find((t) => t.id === lastTab) ?? TABS[0];
    panel.append(el('div', T.hint, { fontSize: '12px', color: '#cbbbd0', marginTop: '-4px' }));
    const body = lastTab === 'item' ? itemsSide() : lastTab === 'gear' ? gearSide(s) : lastTab === 'body' ? heroSide(s) : lastTab === 'skill' ? skillsSide() : eventsSide();
    slideIn(body);
    const scroller = el('div', '', { flex: '1', minHeight: '0', overflowY: 'auto', paddingRight: '4px', scrollbarColor: `${PINK}88 transparent`, scrollbarWidth: 'thin' });
    scroller.append(body);
    panel.append(scroller);
    panel.append(el('div', msgText, { minHeight: '1.2em', fontSize: '13px', color: '#ff9fd0' }));
  }

  function onKey(ev) {
    if (ev.key === 'Escape' || ev.code === 'KeyM') {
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
