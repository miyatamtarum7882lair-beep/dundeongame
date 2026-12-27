// File: src/ui/menu/recollectionPage.js
// 回想部屋：負けた技の回想・敵を選んでの模擬戦
import { card, el, button, PINK } from '../uiKit.js';
import { FX_LAB_KINDS } from '../../battle/fxLab.js';
import { ENEMIES } from '../../data/enemies.js';
import { themeOf } from '../../data/enemyThemes.js';
import { skillName } from './skillText.js';
import { DEBUG_ACTIONS } from '../../core/debugTools.js';
import { DEBUG_ENABLED } from '../../core/debugFlag.js';

/** 回想部屋：負けた技の回想・敵を選んでの模擬戦 */
export function createRecollectionPage({ o, B, p, close, save, body, render }) {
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

  return { renderRecollection };
}
