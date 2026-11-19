// File: src/ui/statusView.js
// ステータス画面。マップの様子を少しぼかして、その上に重ねる（武器の棚と同じ）。
//   左：主人公（与えるダメージ・HP・MP・次の技能まで・耐性）／右：装備 4 枠（武器・防具・装飾品 ×2）
//   武器・防具は拾ったときだけ変えられる。装飾品は、ここで持ち物と付け替えられる（呪いは外せない）
//   ステージ中は M キー・画面下の「ステータス」、拠点は姿見から開く。Esc / M で閉じる
import { snapshot, gearResist, UP } from './heroStatus.js';
import { RUN_SKILLS, runSkillDesc } from '../data/runSkills.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { EVENTS, EVENT_IDS } from '../data/events.js';
import { AWAKENINGS } from '../data/awakenings.js';
import { WEAPON_INFO } from '../data/weapons.js';
import { PARTS, PART_NAMES, ACCESSORY_SLOTS } from '../data/equipment.js';
import { ATTRS } from '../data/enemies.js';
import { PINK, GOLD, el, button, fitPanel, uiScaleOf } from './uiKit.js';
import { treeView } from '../battle/skillTree.js';
import { buildTreeSummaryRow } from './treeCard.js';
import { themeOf } from '../data/enemyThemes.js';
import { rareEquipped } from '../battle/rareSkill.js';
import { RARE_SKILLS } from '../data/rareSkills.js';

const CARD_BG = 'rgba(255,255,255,.05)';
const LINE = 'rgba(255,190,225,.22)';

/**
 * @param {object} o
 * @param {object} o.save
 * @param {object} o.B
 * @param {(attr: string) => number} [o.resistanceOf] いまの耐性（防具込み）
 * @param {(slot: number, bagIndex: number|null) => {ok:boolean, message:string}} [o.swapRelic] 装飾品の付け替え
 * @param {() => void} [o.retreat] 拠点へ戻る（ステージ中だけ）
 * @param {() => boolean} [o.inSandbox]
 * @param {() => void} [o.endRecollection]
 * @param {() => void} [o.onChange]
 * @param {() => void} o.onClose
 */
export function openStatusView(o) {
  const { save, B } = o;
  let picking = null;   // 付け替えている装飾品の枠（0 / 1）
  let msgText = '';

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '945', display: 'grid', placeItems: 'center', color: '#fff', fontFamily: B.ui.fontFamily,
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.45), rgba(8, 5, 12, 0.72))', backdropFilter: 'blur(4px)'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '18px 22px', borderRadius: '18px', boxSizing: 'border-box', overflow: 'auto',
    background: 'linear-gradient(160deg, rgba(60,30,70,.94), rgba(20,10,26,.96))', border: `2px solid ${PINK}88`, boxShadow: `0 0 30px ${PINK}44`
  });
  root.append(panel);
  fitPanel(panel, { scale: uiScaleOf(save), w: 900, h: 0 });

  function header() {
    const head = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px' });
    head.append(el('div', '♥ ステータス', { fontSize: '22px', fontWeight: 'bold', color: '#ffd6ec' }), el('div', '', { flex: '1' }));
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

  function heroSide(s) {
    const side = el('div', '', { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0' });
    side.append(el('div', '主人公', { fontSize: '15px', fontWeight: 'bold', color: '#ffb9dc' }));
    side.append(stat('与えるダメージ', `${s.dmgMin}〜${s.dmgMax}`, { color: GOLD }));
    const two = el('div', '', { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' });
    two.append(
      stat('最大HP', String(s.maxHp), { sub: `いま ${s.hp}`, bar: { rate: s.hp / Math.max(1, s.maxHp), color: 'linear-gradient(90deg, #ff4f7a, #ff9fb8)' } }),
      stat('最大MP', String(s.maxMp), { sub: `いま ${s.mp}`, bar: { rate: s.mp / Math.max(1, s.maxMp), color: 'linear-gradient(90deg, #4f8bff, #9fd0ff)' } })
    );
    side.append(two);
    side.append(stat('次の技能まで', `あと ${s.nextSkill} 体`, { color: '#9fe3ff', bar: { rate: 1 - s.nextSkill / s.interval, color: 'linear-gradient(90deg, #6fd0ff, #c8f7ff)' } }));
    // 耐性：部位ごとの札（マイナスはピンク）
    const res = el('div', '', { padding: '10px 12px', borderRadius: '12px', background: CARD_BG, border: `1px solid ${LINE}` });
    res.append(el('div', '耐性', { fontSize: '12px', color: '#cbbbd0', marginBottom: '6px' }));
    const row = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' });
    for (const a of PARTS) {
      const v = s.resist[a];
      const chip = el('div', '', { textAlign: 'center', padding: '6px 0', borderRadius: '9px', background: 'rgba(0,0,0,.3)', border: `1px solid ${ATTRS[a].color}66` });
      chip.append(el('div', PART_NAMES[a], { fontSize: '13px', fontWeight: 'bold', color: ATTRS[a].color }),
        el('div', `${v > 0 ? '+' : ''}${v}`, { fontSize: '18px', fontWeight: 'bold', color: v < 0 ? '#ff9fd0' : v > 0 ? UP : '#fff0f7' }));
      row.append(chip);
    }
    res.append(row);
    side.append(res);
    return side;
  }

  // 装備の 1 枠
  function slot(kind, glyph, color, name, sub, { action = null, locked = '', empty = false } = {}) {
    const box = el('div', '', {
      display: 'grid', gridTemplateColumns: '46px 1fr auto', gap: '10px', alignItems: 'center', padding: '10px 12px', borderRadius: '12px',
      background: empty ? 'rgba(255,255,255,.02)' : CARD_BG, border: `1px solid ${empty ? 'rgba(255,255,255,.12)' : `${color}88`}`
    });
    box.append(el('div', glyph, {
      width: '46px', height: '46px', borderRadius: '10px', display: 'grid', placeItems: 'center', fontSize: '22px', fontWeight: 'bold',
      color: empty ? '#776' : color, background: 'rgba(0,0,0,.35)', border: `1px solid ${empty ? '#443' : color}55`
    }));
    const info = el('div', '', { minWidth: '0' });
    info.append(el('div', kind, { fontSize: '11px', color: '#cbbbd0' }), el('div', name, { fontSize: '16px', fontWeight: 'bold', color: empty ? '#887' : '#fff0f7' }));
    if (sub) info.append(el('div', sub, { fontSize: '12px', color: '#d9c8de', lineHeight: '1.4', whiteSpace: 'pre-line' }));
    box.append(info);
    if (action) box.append(action);
    else if (locked) box.append(el('div', locked, { fontSize: '11px', color: '#cbbbd0', textAlign: 'right', maxWidth: '90px' }));
    else box.append(el('span'));
    return box;
  }

  function gearSide(s) {
    const side = el('div', '', { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0' });
    side.append(el('div', '装備', { fontSize: '15px', fontWeight: 'bold', color: '#ffb9dc' }));
    const wi = WEAPON_INFO[s.weaponType];
    side.append(slot('武器', wi?.glyph ?? '剣', wi?.color ?? GOLD, s.weapon, `攻撃力 ${s.attack}・${wi?.reach ?? ''}${s.weaponDesc ? `・${s.weaponDesc}` : ''}${s.touchRange ? `・さわり率 ${Math.round(s.touchRange.min * 100)}〜${Math.round(s.touchRange.max * 100)}%（敵・部位ごと。胸・尻は高め）` : ''}`, { locked: '拾ったときだけ持ち替え' }));
    side.append(s.armor
      ? slot('防具', '防', '#9fe3ff', s.armor.name, `${s.armor.text}・耐久 ${s.armor.dur}/${s.armor.maxDur}${s.armor.desc ? `　${s.armor.desc}` : ''}`, { locked: '拾ったときだけ着替え' })
      : slot('防具', '防', '#9fe3ff', 'なし', '床に落ちている防具を拾うと着られる', { empty: true }));
    for (let i = 0; i < ACCESSORY_SLOTS; i++) {
      const r = s.accessories[i];
      const kind = `装飾品 ${i + 1}`;
      const can = s.bag.length > 0 || (r && !r.cursed);
      const action = r?.cursed ? null : button(picking === i ? 'やめる' : '付け替え', () => { picking = picking === i ? null : i; msgText = ''; render(); }, { small: true, disabled: !can, primary: picking === i });
      side.append(r
        ? slot(kind, r.icon, r.cursed ? PINK : '#d9a6ff', `${r.name}${r.cursed ? '（呪い）' : ''}`, r.cursed ? `効き目：${r.desc}\n【呪い】${r.cost}` : `効き目：${r.desc}`, { action, locked: r.cursed ? '呪いで外せない' : '' })
        : slot(kind, '◇', '#d9a6ff', 'なし', s.bag.length ? '持ち物の装飾品を着けられる' : '床に落ちている装飾品を拾うと着けられる', { action: s.bag.length ? action : null, empty: true }));
      if (picking === i) side.append(chooser(s, i));
    }
    // レアスキル（拠点の雪辱の祭壇で持ち替える。持っていけるのは 1 つだけ）
    const rid = rareEquipped(save.persistent);
    side.append(rid
      ? slot('レアスキル', '◆', '#7ff0ff', RARE_SKILLS[rid].name, RARE_SKILLS[rid].desc, { locked: '拠点の雪辱の祭壇で持ち替え' })
      : slot('レアスキル', '◆', '#7ff0ff', 'なし', '勇者のウェブのいちばん外で開ける（持っていけるのは 1 つだけ）', { empty: true }));
    return side;
  }

  // 装飾品の付け替え：持ち物から選ぶ（呪われているかは、着けるまで分からない）
  function chooser(s, i) {
    const box = el('div', '', { display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px', borderRadius: '12px', background: 'rgba(0,0,0,.3)', border: `1px dashed ${LINE}` });
    if (!s.bag.length) box.append(el('div', '持ち物に装飾品が無い', { fontSize: '13px', color: '#cbbbd0' }));
    s.bag.forEach((r, k) => {
      const known = (save.currentRun.relicBag ?? [])[k]?.known;
      const line = el('div', '', { display: 'grid', gridTemplateColumns: '1fr auto', gap: '8px', alignItems: 'center' });
      const info = el('div');
      info.append(el('div', `${r.icon} ${r.name}`, { fontWeight: 'bold', color: '#d9a6ff' }),
        el('div', known && r.cursed ? `${r.desc}。【呪い】${r.cost}` : known ? `${r.desc}。呪いは無い` : `${r.desc}。呪われているかは、着けるまで分からない`, { fontSize: '12px', color: '#cbbbd0' }));
      line.append(info, button('着ける', () => act(i, k), { small: true, primary: true }));
      box.append(line);
    });
    if (s.accessories[i] && !s.accessories[i].cursed) box.append(button('外して持ち物へ', () => act(i, null), { small: true }));
    return box;
  }

  function act(i, k) {
    const res = o.swapRelic?.(i, k) ?? { ok: false, message: '' };
    msgText = res.message ?? '';
    picking = null;
    o.onChange?.();
    render();
  }

  // 身につけている技能（この冒険だけ）：押して使うスキル（レベル・待ち時間）と、常時の技能（回数）
  function skillsSide() {
    const have = save.currentRun.runSkills ?? {};
    const ids = RUN_SKILLS.filter((s) => (have[s.id] ?? 0) > 0);
    const box = el('div', '', { display: 'flex', flexDirection: 'column', gap: '6px' });
    box.append(el('div', '✦ 身につけている技能（この冒険だけ）', { fontSize: '15px', fontWeight: 'bold', color: '#9fe3ff' }));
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
    box.append(el('div', '♡ イベント', { fontSize: '15px', fontWeight: 'bold', color: '#ffb9dc' }));
    const live = EVENT_IDS.filter((id) => { const st = p.events?.[id]; return st && (st.seen || st.n > 0) && !st.done; });
    if (!live.length) box.append(el('div', '進行中のイベントは無い（見つけると、ここに進め方が出る）', { fontSize: '12px', color: '#cbbbd0' }));
    for (const id of live) {
      const ev = EVENTS[id];
      const st = p.events[id];
      const a = AWAKENINGS[id];
      const card = el('div', '', { padding: '10px 12px', borderRadius: '12px', background: CARD_BG, border: `1px solid ${PINK}66` });
      card.append(
        el('div', `${ev.icon} ${ev.name}　${st.n} / ${ev.goal}`, { fontSize: '15px', fontWeight: 'bold', color: '#ffd6ec' }),
        el('div', `進め方：${ev.how}`, { fontSize: '12px', color: '#fff0f7', marginTop: '3px', lineHeight: '1.45' }),
        el('div', `達成すると：${ENEMIES_BY_ID[ev.enemy]?.name ?? ''}の力「${a?.name ?? ''}」が目覚める（永続。${a?.desc ?? ''}）。目覚めた子を倒すと、雪辱ポイントが多めにもらえる`, { fontSize: '12px', color: '#ff9fd0', marginTop: '2px', lineHeight: '1.45' })
      );
      const track = el('div', '', { height: '6px', borderRadius: '3px', background: 'rgba(0,0,0,.45)', overflow: 'hidden', marginTop: '6px' });
      track.append(el('div', '', { height: '100%', width: `${(st.n / ev.goal) * 100}%`, background: 'linear-gradient(90deg, #ff4fa3, #ffb3d9)' }));
      card.append(track);
      box.append(card);
    }
    // 目覚めの兆し：看板の攻めを決められるたびに進む（data/skillsSignature.js）
    const near = Object.keys(AWAKENINGS).filter((id) => AWAKENINGS[id].from === 'feat' && !p.awakened?.[id] && (p.feats?.[id] ?? 0) > 0);
    if (near.length) {
      box.append(el('div', '♡ 目覚めの兆し', { fontSize: '15px', fontWeight: 'bold', color: '#ffb9dc', marginTop: '4px' }));
      for (const id of near) {
        const a = AWAKENINGS[id];
        const n = p.feats[id];
        const card = el('div', '', { padding: '8px 12px', borderRadius: '12px', background: CARD_BG, border: `1px solid ${PINK}44` });
        card.append(
          el('div', `${ENEMIES_BY_ID[a.enemy]?.name ?? ''}　${n} / ${a.feat.need}`, { fontSize: '14px', fontWeight: 'bold', color: '#ffd6ec' }),
          el('div', `${a.feat.how}たびに進む。そろうと「${a.name}」が目覚める（永続。${a.desc}）。その子は目覚めたがって、この攻めを多めに使ってくる`, { fontSize: '12px', color: '#fff0f7', marginTop: '2px', lineHeight: '1.45' })
        );
        const track = el('div', '', { height: '6px', borderRadius: '3px', background: 'rgba(0,0,0,.45)', overflow: 'hidden', marginTop: '6px' });
        track.append(el('div', '', { height: '100%', width: `${(n / a.feat.need) * 100}%`, background: 'linear-gradient(90deg, #ff4fa3, #ffb3d9)' }));
        card.append(track);
        box.append(card);
      }
    }
    const woke = Object.keys(AWAKENINGS).filter((id) => p.awakened?.[id]);
    if (woke.length) {
      box.append(el('div', '目覚めた力（永続）', { fontSize: '13px', fontWeight: 'bold', color: '#ff4fa3', marginTop: '4px' }));
      for (const id of woke) {
        const a = AWAKENINGS[id];
        box.append(el('div', `♥ ${ENEMIES_BY_ID[a.enemy]?.name ?? ''}「${a.name}」：${a.desc}（倒すと雪辱ポイント +${B.awaken.rpKill}・誘惑をはねのけると +${B.awaken.rpResist}）`, { fontSize: '12px', color: '#ffd6ec', lineHeight: '1.45' }));
      }
    }
    return box;
  }

  function render() {
    panel.textContent = '';
    const env = o.resistanceOf ? { resistBaseOf: (a) => o.resistanceOf(a) - gearResist(save, a) } : {};
    const s = snapshot(save, B, env);
    panel.append(header());
    const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' });
    cols.append(heroSide(s), gearSide(s));
    panel.append(cols);
    panel.append(skillsSide());
    panel.append(eventsSide());
    panel.append(el('div', msgText, { minHeight: '1.2em', fontSize: '13px', color: '#ff9fd0' }));
  }

  function onKey(ev) {
    if (ev.key === 'Escape' || ev.code === 'KeyM') {
      ev.preventDefault();
      ev.stopPropagation();
      close();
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
