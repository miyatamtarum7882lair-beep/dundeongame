// 画面（メニュー・店・図鑑など）を、同じ中身のセーブで、つづけて撮る（docs/ui-rules.md の 7 章）
//   node tools/ui-tour.mjs 出力先 [--ui normal|large|xlarge] [--only 02,05,20] [--part base|stage|first]
//   大きさは 1280×720。--only は、はじめの番号で選ぶ（00〜18：拠点、20〜30：ステージ。23〜27 は、1 つ選ぶ画面、40〜：はじめて遊ぶ人の案内。ふだんは出さない）。部分ごとに分けて、同時に走らせるとよい
import fs from 'node:fs';
import { launch } from './proof/harness.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const out = args[0] && !args[0].startsWith('--') ? args[0] : 'tools/out/ui';
const ui = opt('ui', 'large');
const only = opt('only', '').split(',').filter(Boolean);
const part = opt('part', '');
const want = (name) => !only.length || only.some((x) => name.startsWith(x));
fs.mkdirSync(out, { recursive: true });

const H = await launch({ width: 1280, height: 720 });
let p;
const click = async (label, exact = false) => {
  const hit = exact ? `x.textContent.trim() === ${JSON.stringify(label)}` : `x.textContent.includes(${JSON.stringify(label)})`;
  const ok = await p.run(`const b = [...document.querySelectorAll('button')].filter((x) => x.getClientRects().length && ${hit}).at(-1); b?.click(); return Boolean(b);`);
  if (!ok) console.log(`  ボタンが無い：${label}`);
};
const shot = async (name, sec = 0.6) => { await p.step(sec); if (want(name)) await p.shot(name); };
const esc = async () => { await p.key('Escape', 'Escape', 27); await p.step(0.3); };
/** 画面をひとつ：開く → 撮る → （中を動かして撮る）→ Esc で閉じる → ポーズが開いていないか見る */
const page = async (name, open, more = null) => {
  if (!want(name)) return;
  await open();
  await shot(name);
  await more?.();
  await esc();
  if (await p.run(`${p.G} return g.clock.reasons.has('esc');`)) { console.log(`  Esc で閉じたあとに、ポーズが開いた：${name}`); await esc(); }
};
const view = (file, call) => p.run(`${p.G} const m = await import('/src/ui/${file}.js'); ${call} return 1;`);

/** 出会い・敗北・弱さ・雪辱ポイントが、少しずつあるセーブにする */
const fill = () => p.run(`${p.G} const P = g.save.persistent; g.save.settings.uiScale = '${ui}';
  const W = await import('/src/battle/weakness.js'); const D = await import('/src/battle/defeatMarks.js'); const E = await import('/src/data/enemies.js');
  const MD = await import('/src/data/defeatMarks.js'); const T = await import('/src/battle/skillTree.js');
  W.addWeakness(P, g.B, 'foot', 7);
  D.addMark(P, MD.DEFEAT_MARK_IDS[0], 2);
  const ids = (window.__ids = E.ENEMIES.slice(0, 9).map((e) => e.id));
  ids.forEach((id, i) => {
    const d = E.ENEMIES_BY_ID[id];
    const lost = i % 3;
    P.codex.entries[id] = { seen: true, encounters: 6 + i, kills: 3 + i, defeats: lost, seenSkills: d.skills.slice(0, 1), defeatsBySkill: lost ? { [d.bindSkills[0]]: lost } : {}, defeatFloors: lost ? { 'dungeon:3': lost } : {} };
  });
  P.stageClears = { ...(P.stageClears ?? {}), dungeon: 2, meadow: 2 };
  P.consumables.manaVial = 3;
  T.treeState(P, ids[0]).pts.charm = 40;
  P.rp = 640;
  return 1;`);

try {
  if (!['stage', 'first'].includes(part) && (!only.length || only.some((x) => x < '20'))) {
    p = await H.open({ seed: 7, stage: null, outDir: out, scale: 1 });
    await fill();
    await p.run(`${p.G} g.showBaseCamp(); return 1;`);
    await p.step(1.5);
    await shot('00_base');
    if (want('01')) { await click('夢の門へ'); await shot('01_gate'); await click('夢の門へ'); await p.step(0.2); }
    await page('02_rack', () => click('武器の棚'), async () => { await p.run(`[...document.querySelectorAll('div')].filter((d) => d.style.minHeight === '220px')[1]?.dispatchEvent(new MouseEvent('mouseenter')); return 1;`); await shot('02_rack_compare'); });
    await page('03_status', () => click('ステータス', true));
    await page('04_board', () => click('旅の掲示板'));
    await page('05_web', () => click('勇者のウェブ'));
    await page('06_exchange', async () => { await click('勇者のウェブ'); await p.step(0.5); await click('堕ち度の効果'); });
    await page('07_altar', () => click('織り直しの祭壇'));
    await page('08_codex', () => click('図鑑', true), async () => { for (const [i, t] of ['技', 'ウェブ'].entries()) { await click(t, true); await shot(`08_codex${i + 1}`); } });
    await page('09_recollection', () => click('回想部屋'));
    await page('10_settings', () => click('設定', true), async () => { await p.run(`for (const d of document.querySelectorAll('div')) if (d.scrollHeight > d.clientHeight + 40 && getComputedStyle(d).overflowY === 'auto') d.scrollTop = 99999; return 1;`); await shot('10_settings_end'); });
    await page('11_priest', () => click('僧侶ちゃん'));
    await page('14_girl', () => p.run(`${p.G} g.openStatueCodex(window.__ids[1], () => {}); return 1;`));
    await page('15_map', () => view('webMapView', 'm.openWebMap({ B: g.B, save: g.save, onPick() {}, onClose() {} });'), async () => { await p.run(`document.querySelector('button[aria-label="全体図の見方"]')?.click(); return 1;`); await shot('15_map_help'); });
    await page('16_charm', () => p.run(`${p.G} g.openCharmEditor(window.__ids[1], () => {}); return 1;`));
    await page('17_guide', () => click('遊び方'), async () => { await click('マウスでの操作'); await shot('17_guide1'); });
    await page('18_keys', async () => { await click('設定', true); await p.step(0.4); await click('キーを変える'); });
  }
  if (!['base', 'first'].includes(part) && (!only.length || only.some((x) => x >= '20' && x < '40'))) {
    p = await H.open({ seed: 7, stage: 'dungeon', warmSec: 2.5, outDir: out, scale: 1 });
    await fill();
    await p.run(`${p.G} const R = await import('/src/data/runSkills.js'); const run = g.save.currentRun; run.gold = 180; run.runSkills = { ...run.runSkills };
      for (const s of R.RUN_SKILLS.filter((x) => x.active).slice(0, 3)) run.runSkills[s.id] = 1;
      run.quests = [{ thief: 'シーフちゃん', items: ['気付けの小瓶'], state: 'active' }]; return 1;`);
    await page('20_shop', () => p.run(`${p.G} g.openShop(); return 1;`));
    await page('21_status', () => click('ステータス', true), async () => { for (const [i, t] of ['装備', '能力・デバフ', 'スキル', '記録'].entries()) { await click(t, true); await shot(`21_status${i + 1}`); } });
    // 1 つ選ぶ画面（ui/offerCards.js。2026-12-27）：合わせていない絵と、2 枚目に合わせた絵
    const pickPage = async (name, call) => {
      if (!want(name)) return;
      await p.run(`${p.G} const run = g.save.currentRun; ${call} return 1;`);
      await shot(name);
      await p.run(`[...document.querySelectorAll('.oc-card')][1]?.dispatchEvent(new PointerEvent('pointerenter')); return 1;`);
      await shot(`${name}_on`, 0.4);
      await p.run(`(document.querySelector('.oc-skip') ?? document.querySelector('.oc-card'))?.click(); return 1;`);
      await p.step(1);
    };
    await pickPage('23_skill', "run.runSkills.lunge = 2; run.runSkillOffer = ['lunge', 'barrier', 'thunder']; g.offers.showNext();");
    await pickPage('24_relic', "run.relicOffer = ['luckyBell', 'cravingBlade', 'warmRing']; g.offers.showNext();");
    // 床の装備を拾う画面（いまの装備との、棒グラフ）：防具・武器
    for (const [name, make] of [['25_pickup_armor', "{ kind: 'gear', item: E.makeArmor('knightArmor') }"], ['25_pickup_weapon', "{ kind: 'weaponItem', item: E.makeWeaponItem('chainSaber') }"]]) {
      if (!want('25_pickup')) continue;
      await p.run(`${p.G} const E = await import('/src/data/equipment.js'); const P = await import('/src/battle/pickups.js'); const V = await import('/src/ui/pickupView.js'); const C = await import('/src/app/camp.js');
        const pk = ${make}; window.__pk = V.openPickupView({ B: g.B, info: P.pickupInfo(pk, g.save, g.B), compare: C.pickupCompare(pk), onChoose() {} }); return 1;`);
      await shot(name);
      await p.run('window.__pk?.close?.(); return 1;');
      await p.step(0.3);
    }
    await pickPage('26_terrain', "const m = await import('/src/ui/nextFloorView.js'); m.openNextFloorView({ B: g.B, scale: 1.2, floor: 3, terrains: ['forest', 'riverside'], stageId: 'meadow', onChoose() {} });");
    await pickPage('27_obey', "const T = await import('/src/battle/girls/stage4/domainGirls.js'); const u = ex.units.find((x) => x.kind === 'enemy'); c.pendingObey = u.id; c.emit('tamerObey', { unit: u, options: T.OBEY_OPTIONS });");
    // 左上の枠（ui/hudSlots.js）：ふだん・スキル・レリックに合わせた
    if (want('28_slots')) {
      await p.run(`${p.G} const run = g.save.currentRun; run.runSkills = { lunge: 1, whirl: 1, barrier: 1, thunder: 2 }; run.skillSlots = c.skillSlotIds(); run.hero.mana = c.skillMana('thunder') - 1;
        for (const id of ['luckyBell', 'cravingBlade', 'warmRing', 'sharpCharm', 'luckyCat']) { run.relicOffer = [id]; c.chooseRelic(id); } return 1;`);
      await p.move(900, 500, false);
      await shot('28_slots', 4);
      const at = (kind, i) => p.run(`const s = window.__game.hud.slotsOf('${kind}')[${i}]; return s ? { x: s.x + s.w / 2, y: s.y + s.h / 2 } : null;`);
      for (const [kind, i] of [['skill', 0], ['skill', 1], ['skill', 3], ['finisher', 0], ['relic', 1]]) {
        const s = await at(kind, i);
        if (!s) { console.log('枠が無い', kind); continue; }
        await p.move(s.x, s.y, false);
        await shot(`28_slots_${kind}${i}`, 0.3);
      }
      await p.move(900, 500, false);
      // 結界を使い、同じ枠をもう一度押して不足分を出す。ほかの場面の状態は変えない。
      if (only.includes('28')) {
        const state = () => p.run(`${p.G} return [c.hs.mana, ex.turnCount];`);
        const before = await state();
        await p.key('3', 'Digit3', 51);
        await p.step(0.3);
        await p.key('3', 'Digit3', 51);
        await shot('28_slots_used', 1.5);
        const used = await state();
        const bar = await at('skill', 2);
        await p.move(bar.x, bar.y, false);
        await p.press(bar.x, bar.y);
        await p.step(0.05);
        await p.release(bar.x, bar.y);
        await shot('28_slots_short', 0.5);
        console.log('魔力・ターン（使用前／使用後／不足時）', before, used, await state());
      }
    }
    await page('22_inspect', () => p.run(`${p.G} g.inspectEnemy(ex.units.find((x) => x.kind === 'enemy')); return 1;`));
    // 外周の残りレベルと、中の経験値の量が別々に読めるか。
    if (want('30_level')) {
      const before = await p.run(`${p.G} return { level: c.hs.level, exp: c.hs.exp };`);
      await shot('30_level');
      await p.run(`${p.G} Object.assign(c.hs, { level: 5000, exp: 150000 }); return 1;`);
      await shot('30_level_half');
      await p.run(`${p.G} Object.assign(c.hs, ${JSON.stringify(before)}); return 1;`);
    }
    await page('29_pause', () => p.key('Escape', 'Escape', 27));
  }
  // はじめて遊ぶ人（2026-12-28。data/firstTips.js）：まっさらなセーブで、案内を出したまま
  if (part === 'first' || only.some((x) => x >= '40')) {
    p = await H.open({ seed: 7, stage: null, outDir: out, scale: 1, tips: true });
    await p.run(`window.__game.save.settings.uiScale = '${ui}'; return 1;`);
    await shot('40_first_base', 1);
    p = await H.open({ seed: 7, stage: 'dungeon', outDir: out, scale: 1, tips: true });
    await p.run(`window.__game.save.settings.uiScale = '${ui}'; return 1;`);
    await shot('41_first_run', 1);
  }
  if (H.problems.length) console.log(H.problems.slice(0, 8));
} finally { await H.close(); }
