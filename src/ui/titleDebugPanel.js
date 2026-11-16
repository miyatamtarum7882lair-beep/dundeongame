import { ENEMIES } from '../data/enemies.js';
import { saveSchema } from '../data/saveSchema.js';
import { heroStartLevel } from '../battle/heroBonus.js';
import { buildInventoryDebug } from './inventoryDebug.js';
import { resetEnemyData } from '../core/resetEnemyData.js';
import { resetAllData } from '../core/resetAllData.js';
import { saveNow, saveCharmPointsNow } from '../core/storage.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { FLOOR_THEMES } from '../data/floorThemes.js';
import { STAGES, spawnWeightsFor } from '../data/stages.js';

const make = (tag, text = '') => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

// デバッグ設定は永続側（persistent.debugSettings）に置く。敗北・クリアで新しいランになっても残る
function ensureDebugOptions(persistent) {
  persistent.debugSettings ??= {};
  const d = persistent.debugSettings;
  d.priestCompanion ??= true;
  d.enemySpawnWeights ??= {};
  d.stageSpawnWeights ??= {};   // ステージごとの出現頻度（ステージID → 敵ID → 重み）。あれば、そのステージでは共通の設定より優先
  // 開始レベル・最大HP/MP の上乗せの上書きは、もう使わない（勇者の力の解放で決める）。前のセーブに残っていたら消す
  delete d.startLevel;
  delete d.maxHpBonus;
  delete d.maxMpBonus;
  d.maxHpBonus ??= 0;
  d.maxMpBonus ??= 0;
  return d;
}

function repairHeroStats(hero, levelMax) {
  const defaults = saveSchema.currentRun.hero;
  const integer = (value, fallback) => Number.isFinite(value) ? Math.round(value) : fallback;
  hero.level = Math.max(1, Math.min(levelMax, integer(hero.level, defaults.level)));
  hero.maxHp = Math.max(1, Math.min(99999, integer(hero.maxHp, defaults.maxHp)));
  hero.maxMp = Math.max(0, Math.min(99999, integer(hero.maxMp, defaults.maxMp)));
  hero.hp = Math.max(0, Math.min(hero.maxHp, integer(hero.hp, defaults.hp)));
  hero.mp = Math.max(0, Math.min(hero.maxMp, integer(hero.mp, defaults.mp)));
}

function addRow(parent, labelText, control) {
  const row = make('label');
  Object.assign(row.style, {
    display: 'grid', gridTemplateColumns: 'minmax(150px, 1fr) minmax(150px, 1.2fr)',
    gap: '12px', alignItems: 'center', padding: '7px 0', color: '#f5eafa'
  });
  row.append(make('span', labelText), control);
  parent.append(row);
}

function numberControl(value, min, max, onChange) {
  const input = make('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = '1';
  input.value = String(value);
  Object.assign(input.style, { width: '100%', boxSizing: 'border-box', padding: '7px' });
  input.addEventListener('change', () => {
    const next = Math.max(min, Math.min(max, Math.round(Number(input.value) || 0)));
    input.value = String(next);
    onChange(next);
  });
  return input;
}

function rangeControl(value, min, max, onChange) {
  const wrap = make('div');
  Object.assign(wrap.style, { display: 'grid', gridTemplateColumns: '1fr 48px', gap: '8px', alignItems: 'center' });
  const input = make('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = '10';
  input.value = String(value);
  const output = make('span', `${value}%`);
  output.style.textAlign = 'right';
  input.addEventListener('input', () => {
    output.textContent = `${input.value}%`;
    onChange(Number(input.value));
  });
  wrap.append(input, output);
  return wrap;
}

function section(parent, title) {
  const block = make('section');
  Object.assign(block.style, { borderTop: '1px solid #59435e', paddingTop: '12px', marginTop: '12px' });
  const heading = make('h3', title);
  Object.assign(heading.style, { margin: '0 0 7px', fontSize: '16px', color: '#ffb9dc' });
  block.append(heading);
  parent.append(block);
  return block;
}

/** Build a title-screen debug editor. Changes are written into the active save immediately. */
export function openTitleDebugPanel({ save, B, onClose }) {
  const run = save.currentRun;
  const options = ensureDebugOptions(save.persistent);
  repairHeroStats(run.hero, B.debug.heroLevelMax);
  const overlay = make('div');
  Object.assign(overlay.style, {
    position: 'absolute', inset: '0', display: 'grid', placeItems: 'center', padding: '16px',
    boxSizing: 'border-box', background: 'rgba(4, 3, 8, .86)', zIndex: '2'
  });
  const panel = make('section');
  Object.assign(panel.style, {
    width: 'min(680px, 100%)', maxHeight: 'min(88vh, 850px)', overflowY: 'auto',
    padding: '22px', boxSizing: 'border-box', borderRadius: '12px', color: '#fff',
    background: '#17111f', border: '1px solid #9d668d', textAlign: 'left'
  });
  const heading = make('h2', 'デバッグ設定');
  Object.assign(heading.style, { margin: '0 0 4px', textAlign: 'center' });
  const note = make('p', '設定はこのセーブデータに保存されます。レベルと同行者は、敗北して新しい冒険になっても引き継がれます。');
  Object.assign(note.style, { margin: '0 0 12px', color: '#cbbbd0', fontSize: '13px', textAlign: 'center' });
  panel.append(heading, note);

  const party = section(panel, '同行者');
  const priest = make('input');
  priest.type = 'checkbox';
  priest.checked = options.priestCompanion !== false;
  priest.addEventListener('change', () => { options.priestCompanion = priest.checked; });
  addRow(party, '僧侶を同行させる', priest);

  // ステージ：クリアしていなくても、作ってあるステージを全部選べる
  const stageSec = section(panel, 'ステージ');
  const allStages = make('input');
  allStages.type = 'checkbox';
  allStages.checked = Boolean(options.allStages);
  allStages.addEventListener('change', () => { options.allStages = allStages.checked; });
  addRow(stageSec, 'すべてのステージを選べる', allStages);

  // 特別な階：決め打ち（毎階その階になる）
  const floorSec = section(panel, '特別な階');
  const themeSel = make('select');
  Object.assign(themeSel.style, { width: '100%', padding: '7px' });
  for (const [id, label] of [['', 'ふつう（ときどき特別な階）'], ...Object.entries(FLOOR_THEMES).map(([k, v]) => [k, v.name.replace('{attr}', 'ひとつの部位')])]) {
    const o = make('option', label);
    o.value = id;
    themeSel.append(o);
  }
  themeSel.value = options.floorTheme ?? '';
  themeSel.addEventListener('change', () => { options.floorTheme = themeSel.value || null; });
  addRow(floorSec, '毎階この階にする', themeSel);

  // 主人公のレベルは、拠点の強化「勇者の力の解放」で決まる（デバッグで上書きしない）
  const hero = section(panel, '主人公');
  const heroNote = make('p', `冒険に入るときのレベル：Lv${heroStartLevel(save.persistent, B)}（拠点の強化「勇者の力の解放」で調整します。雪辱ポイントは「持ち物」の欄で増やせます）`);
  Object.assign(heroNote.style, { margin: '0', color: '#cbbbd0', fontSize: '13px' });
  hero.append(heroNote);

  const inventory = section(panel, '持ち物（所持金・アイテム・装備）');
  inventory.append(buildInventoryDebug(save, B, () => {}));

  const habits = section(panel, '永続デバフ');
  const d = save.persistent.debuffs;
  addRow(habits, '転倒癖', numberControl(d.fallHabit.stage, 0, B.habit.fallMax, (n) => { d.fallHabit.stage = n; }));
  addRow(habits, '接触癖', numberControl(d.touchHabit.stage, 0, B.habit.touchMax, (n) => {
    d.touchHabit.stage = n;
    d.touchHabit.count = n * B.habit.touchPerStage;
  }));
  addRow(habits, '懇願癖', numberControl(d.beggingHabit.stage, 0, B.habit.beggingMax, (n) => { d.beggingHabit.stage = n; }));
  addRow(habits, '僧侶狙いの癖', numberControl(d.allyTarget.priest, 0, B.habit.allyTargetMax, (n) => { d.allyTarget.priest = n; }));
  addRow(habits, '魔法使い狙いの癖', numberControl(d.allyTarget.mage, 0, B.habit.allyTargetMax, (n) => { d.allyTarget.mage = n; }));
  d.levelLeakHabit ??= { count: 0, stage: 0 };
  addRow(habits, 'レベル漏れ癖', numberControl(d.levelLeakHabit.stage, 0, B.habit.levelLeakMax, (n) => { d.levelLeakHabit.stage = n; d.levelLeakHabit.count = n * B.habit.levelLeakPerStage; }));
  d.edgeHabit ??= { progress: 0, stage: 0 };
  addRow(habits, '焦らさせ癖', numberControl(d.edgeHabit.stage, 0, B.habit.edgeMax, (n) => { d.edgeHabit.stage = n; d.edgeHabit.progress = 0; }));
  d.rubGazeHabit ??= { progress: 0, stage: 0 };
  addRow(habits, '見とれ癖', numberControl(d.rubGazeHabit.stage, 0, B.habit.rubGazeMax, (n) => { d.rubGazeHabit.stage = n; d.rubGazeHabit.progress = 0; }));
  for (const [attr, label] of [['mouth', '口'], ['bust', '胸'], ['hand', '手'], ['hip', '尻'], ['foot', '足']]) {
    addRow(habits, `${label}の耐性`, numberControl(save.persistent.resistances[attr], B.resist.floor, 100, (n) => {
      save.persistent.resistances[attr] = n;
    }));
  }

  const defeat = section(panel, '負け癖（敵ごと）');
  const selector = make('select');
  Object.assign(selector.style, { width: '100%', padding: '7px' });
  for (const enemy of ENEMIES) {
    const option = make('option', enemy.name);
    option.value = enemy.id;
    selector.append(option);
  }
  const loseInput = numberControl(0, 0, B.habit.loseMax, () => {});
  const syncLose = () => {
    const stage = d.loseHabit.byRace[selector.value] ?? 0;
    loseInput.value = String(stage);
  };
  selector.addEventListener('change', syncLose);
  loseInput.addEventListener('change', () => {
    const stage = Math.max(0, Math.min(B.habit.loseMax, Math.round(Number(loseInput.value) || 0)));
    d.loseHabit.byRace[selector.value] = stage;
    loseInput.value = String(stage);
  });
  addRow(defeat, '対象の敵', selector);
  addRow(defeat, '負け癖の段階', loseInput);
  syncLose();

  const frequency = section(panel, '敵ごとの出現頻度');
  const description = make('p', '出現率の基本はここの設定です。そこへ「満遍なく」の補正（これまで出会った回数が少ない子ほど出やすい）と、同じ階に同じ子が続きにくい補正がかかります。未調整の敵はみな100%、0%で出なくなります。ステージを選ぶと、そのステージだけの頻度を調整できます（共通の設定より優先。繁華街は、ギャル・バニー・サキュバスが最初から多め）。');
  Object.assign(description.style, { margin: '0 0 6px', color: '#cbbbd0', fontSize: '13px' });
  frequency.append(description);
  // 調整するステージ：'all' は全ステージ共通（enemySpawnWeights）、ほかはそのステージだけ（stageSpawnWeights[id]）
  let target = 'all';
  const targetObj = () => (target === 'all' ? options.enemySpawnWeights : (options.stageSpawnWeights ??= {})[target] ??= {});
  const effectiveWeight = (id) => (target === 'all'
    ? options.enemySpawnWeights[id] ?? (B.dungeon.defaultSpawnWeight ?? 1)
    : spawnWeightsFor({ debugSettings: options }, B, target)[id]);
  const stageSel = make('select');
  Object.assign(stageSel.style, { padding: '6px', margin: '0 0 8px', font: `600 13px ${B.ui.fontFamily}` });
  for (const [id, label] of [['all', '全ステージ共通'], ...STAGES.filter((s) => !s.planned).map((s) => [s.id, `ステージ${s.no} ${s.name}だけ`])]) {
    const o = make('option', label);
    o.value = id;
    stageSel.append(o);
  }
  const stageReset = make('button', 'このステージの調整を消す');
  stageReset.type = 'button';
  Object.assign(stageReset.style, { margin: '0 0 8px 8px', padding: '6px 10px', cursor: 'pointer' });
  stageReset.disabled = true;
  stageReset.addEventListener('click', () => {
    if (target === 'all') return;
    delete options.stageSpawnWeights[target];
    refreshSliders();
  });
  addRow(frequency, '調整するステージ', stageSel);
  frequency.append(stageReset);
  stageSel.addEventListener('change', () => {
    target = stageSel.value;
    refreshSliders();
  });
  // 調整した頻度をすべて消して、標準（階ごとの重み）に戻す
  const overridden = Object.keys(options.enemySpawnWeights ?? {}).length;
  const resetFreq = make('button', overridden ? `出現頻度の調整をすべて戻す（${overridden}体ぶん調整中）` : '出現頻度は標準のまま');
  resetFreq.type = 'button';
  Object.assign(resetFreq.style, { margin: '4px 0 8px', padding: '6px 10px', cursor: 'pointer' });
  resetFreq.disabled = !overridden;
  resetFreq.addEventListener('click', () => {
    options.enemySpawnWeights = {};
    resetFreq.textContent = '標準に戻しました（開き直すと反映）';
    resetFreq.disabled = true;
  });
  frequency.append(resetFreq);
  // チャームポイントごとに「〇〇のみ出現」：その部位を持つ子だけ 100%、ほかは 0%
  const onlyRow = make('div');
  Object.assign(onlyRow.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '0 0 10px', alignItems: 'center' });
  const onlyNote = make('span', '');
  Object.assign(onlyNote.style, { fontSize: '12px', color: '#ffb9dc', marginLeft: '4px' });
  const sliders = new Map();   // 敵ID → { input, output }
  const refreshSliders = () => {
    for (const [id, sl] of sliders) {
      const v = Math.round(effectiveWeight(id) * 100);
      sl.input.value = String(Math.min(300, v));
      sl.output.textContent = `${v}%`;
    }
    stageReset.disabled = target === 'all';
  };
  const setWeight = (enemyId, percent) => {
    targetObj()[enemyId] = percent / 100;
    const sl = sliders.get(enemyId);
    if (sl) {
      sl.input.value = String(percent);
      sl.output.textContent = `${percent}%`;
    }
  };
  for (const [attr, label] of [['mouth', '口'], ['bust', '胸'], ['hand', '手'], ['hip', '尻'], ['foot', '足']]) {
    const ids = B.dungeon.enemySpecies.filter((id) => charmAttrsOf(id).includes(attr));
    const b = make('button', `${label}のみ出現（${ids.length}体）`);
    b.type = 'button';
    Object.assign(b.style, { padding: '6px 10px', cursor: 'pointer', borderRadius: '7px', border: '1px solid #ff9dcc', background: '#3b2142', color: '#fff', font: `600 13px ${B.ui.fontFamily}` });
    b.addEventListener('click', () => {
      for (const id of B.dungeon.enemySpecies) setWeight(id, ids.includes(id) ? 100 : 0);
      onlyNote.textContent = `${label}のチャームポイントを持つ子だけが出ます（次の階から）`;
      resetFreq.disabled = false;
      resetFreq.textContent = '出現頻度の調整をすべて戻す';
    });
    onlyRow.append(b);
  }
  const allBtn = make('button', 'すべて出現（100%）');
  allBtn.type = 'button';
  Object.assign(allBtn.style, { padding: '6px 10px', cursor: 'pointer', borderRadius: '7px', border: '1px solid #65546d', background: '#292230', color: '#fff', font: `600 13px ${B.ui.fontFamily}` });
  allBtn.addEventListener('click', () => {
    for (const id of B.dungeon.enemySpecies) setWeight(id, 100);
    onlyNote.textContent = 'すべての子が同じ確率で出ます';
  });
  onlyRow.append(allBtn, onlyNote);
  frequency.append(onlyRow);
  for (const enemyId of B.dungeon.enemySpecies) {
    const enemy = ENEMIES.find((entry) => entry.id === enemyId);
    if (!enemy) continue;
    const defaultWeight = B.dungeon.defaultSpawnWeight ?? 1;   // 標準はみな同じ
    const weight = Math.round((options.enemySpawnWeights[enemyId] ?? defaultWeight) * 100);   // 開いたときは「共通」
    const attrs = charmAttrsOf(enemyId).map((a) => ({ mouth: '口', bust: '胸', hand: '手', hip: '尻', foot: '足' })[a] ?? a).join('・');
    const control = rangeControl(weight, 0, 300, (percent) => {
      targetObj()[enemyId] = percent / 100;
    });
    sliders.set(enemyId, { input: control.querySelector('input'), output: control.querySelector('span') });
    addRow(frequency, `${enemy.name}（${attrs}）`, control);
  }

  // ---- 危険な操作：敵情報の初期化（いちばん下・誤って押さないよう、確認のチェックと二度押しが必要）----
  const danger = make('section');
  Object.assign(danger.style, {
    marginTop: '36px', padding: '14px', border: '2px dashed #c0405a', borderRadius: '10px', background: 'rgba(80, 10, 25, .35)'
  });
  const dangerTitle = make('h3', '⚠ 危険な操作：敵情報の初期化');
  Object.assign(dangerTitle.style, { margin: '0 0 6px', fontSize: '15px', color: '#ff7a8f' });
  const dangerNote = make('p', '敵の成長と、敵が覚えていること（種族レベル・育った能力・技の進化・上位技・カモ度・敵ごとの記憶・吸った経験値の累計・絆・貢いだ額・雪辱の敵）をすべて消します。元に戻せません。');
  Object.assign(dangerNote.style, { margin: '0 0 8px', fontSize: '12px', color: '#e8c5cc', lineHeight: '1.6' });
  danger.append(dangerTitle, dangerNote);
  const check = (label) => {
    const wrap = make('label');
    Object.assign(wrap.style, { display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13px', margin: '4px 0', color: '#f5eafa', cursor: 'pointer' });
    const box = make('input');
    box.type = 'checkbox';
    wrap.append(box, make('span', label));
    danger.append(wrap);
    return box;
  };
  const withHero = check('主人公側に残った、敵ごとの負け癖・蓄積デバフも消す');
  const withCodex = check('図鑑の記録（出会った・倒した・負けた回数、見た技）も消す');
  const sep = make('div');
  Object.assign(sep.style, { borderTop: '1px solid #6a3040', margin: '8px 0' });
  danger.append(sep);
  const understand = check('元に戻せないことを理解した');
  const resetBtn = make('button', '敵情報を初期化する');
  resetBtn.type = 'button';
  resetBtn.disabled = true;
  Object.assign(resetBtn.style, {
    marginTop: '6px', padding: '9px 14px', cursor: 'pointer', color: '#fff', borderRadius: '7px',
    border: '1px solid #ff7a8f', background: '#5a1424', font: `600 14px ${B.ui.fontFamily}`, opacity: '0.45'
  });
  const result = make('div');
  Object.assign(result.style, { marginTop: '8px', fontSize: '12px', color: '#ffb9c6', minHeight: '1em', lineHeight: '1.6' });
  let armedUntil = 0;
  let armTimer = 0;
  const disarm = () => {
    armedUntil = 0;
    resetBtn.textContent = '敵情報を初期化する';
    resetBtn.style.background = '#5a1424';
  };
  understand.addEventListener('change', () => {
    resetBtn.disabled = !understand.checked;
    resetBtn.style.opacity = understand.checked ? '1' : '0.45';
    disarm();
  });
  resetBtn.addEventListener('click', () => {
    if (!understand.checked) return;
    const now = performance.now();
    if (now > armedUntil) {
      // 1回目：確認の状態にする（4秒以内にもう一度押すと実行）
      armedUntil = now + 4000;
      resetBtn.textContent = 'もう一度押すと初期化します（4秒以内）';
      resetBtn.style.background = '#a01c3a';
      window.clearTimeout(armTimer);
      armTimer = window.setTimeout(disarm, 4000);
      return;
    }
    window.clearTimeout(armTimer);
    const done = resetEnemyData(save.persistent, { withHero: withHero.checked, withCodex: withCodex.checked });
    disarm();
    understand.checked = false;
    resetBtn.disabled = true;
    resetBtn.style.opacity = '0.45';
    result.textContent = `初期化しました：${done.join('・')}`;
  });
  // チャームポイントの位置以外を、すべて初期化（目覚めた力・イベント・出会った回数なども）
  const wipeEnemyBtn = make('button', 'チャームポイントの位置以外の敵情報を、すべて初期化する');
  wipeEnemyBtn.type = 'button';
  wipeEnemyBtn.disabled = true;
  Object.assign(wipeEnemyBtn.style, {
    marginTop: '10px', marginLeft: '0', padding: '9px 14px', cursor: 'pointer', color: '#fff', borderRadius: '7px', display: 'block',
    border: '1px solid #ff7a8f', background: '#5a1424', font: `600 14px ${B.ui.fontFamily}`, opacity: '0.45'
  });
  const wipeEnemyNote = make('p', '上の初期化に加えて、主人公側の負け癖・蓄積デバフ、図鑑、目覚めた力と目覚めの進み具合、イベント、出会った回数、自分から食らいに行った回数、技で果てた記録、盗まれた物なども消します。チャームポイントの位置（と一枚絵の見せ方）は残ります。');
  Object.assign(wipeEnemyNote.style, { margin: '6px 0 0', fontSize: '12px', color: '#e8c5cc', lineHeight: '1.6' });
  let wipeEnemyArmedUntil = 0;
  let wipeEnemyTimer = 0;
  const wipeEnemyDisarm = () => {
    wipeEnemyArmedUntil = 0;
    wipeEnemyBtn.textContent = 'チャームポイントの位置以外の敵情報を、すべて初期化する';
    wipeEnemyBtn.style.background = '#5a1424';
  };
  understand.addEventListener('change', () => {
    wipeEnemyBtn.disabled = !understand.checked;
    wipeEnemyBtn.style.opacity = understand.checked ? '1' : '0.45';
    wipeEnemyDisarm();
  });
  wipeEnemyBtn.addEventListener('click', () => {
    if (!understand.checked) return;
    const now = performance.now();
    if (now > wipeEnemyArmedUntil) {
      wipeEnemyArmedUntil = now + 4000;
      wipeEnemyBtn.textContent = 'もう一度押すと、すべて初期化します（4秒以内）';
      wipeEnemyBtn.style.background = '#a01c3a';
      window.clearTimeout(wipeEnemyTimer);
      wipeEnemyTimer = window.setTimeout(wipeEnemyDisarm, 4000);
      return;
    }
    window.clearTimeout(wipeEnemyTimer);
    const done = resetEnemyData(save.persistent, { everything: true });
    saveNow(save);   // すぐに保存（チャームポイントの位置は残っている）
    wipeEnemyDisarm();
    understand.checked = false;
    for (const b of [resetBtn, wipeEnemyBtn]) { b.disabled = true; b.style.opacity = '0.45'; }
    result.textContent = `初期化しました（チャームポイントの位置は残しています）：${done.join('・')}`;
  });
  danger.append(resetBtn, wipeEnemyBtn, wipeEnemyNote, result);
  panel.append(danger);

  // ---- 危険な操作：すべてのデータの初期化（敵も勇者も、はじめから）----
  const wipe = make('section');
  Object.assign(wipe.style, {
    marginTop: '18px', padding: '14px', border: '2px dashed #ff3050', borderRadius: '10px', background: 'rgba(110, 6, 24, .45)'
  });
  const wipeTitle = make('h3', '⚠ 危険な操作：すべてのデータの初期化');
  Object.assign(wipeTitle.style, { margin: '0 0 6px', fontSize: '15px', color: '#ff5a75' });
  const wipeNote = make('p', '敵の成長・記憶と、勇者の進み具合（雪辱ポイント・拠点の強化・永続デバフ・堕ち度・図鑑・クリア記録・持ち物・お金・装備・いまの冒険）をすべて消して、はじめの状態に戻します。設定（音量・キー配置など）とデバッグ設定は残ります。元に戻せません。実行すると、保存して読み込み直します。');
  Object.assign(wipeNote.style, { margin: '0 0 8px', fontSize: '12px', color: '#f0c8d0', lineHeight: '1.6' });
  wipe.append(wipeTitle, wipeNote);
  const wipeCheck = (label) => {
    const wrap = make('label');
    Object.assign(wrap.style, { display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13px', margin: '4px 0', color: '#f5eafa', cursor: 'pointer' });
    const box = make('input');
    box.type = 'checkbox';
    wrap.append(box, make('span', label));
    wipe.append(wrap);
    return box;
  };
  const wipeCharm = wipeCheck('チャームポイントの設定（一枚絵のどこが弱点か）も消す');
  const wipeSep = make('div');
  Object.assign(wipeSep.style, { borderTop: '1px solid #7a2638', margin: '8px 0' });
  wipe.append(wipeSep);
  const wipeOk = wipeCheck('すべてのデータが消え、元に戻せないことを理解した');
  const wipeBtn = make('button', 'すべてのデータを初期化する');
  wipeBtn.type = 'button';
  wipeBtn.disabled = true;
  Object.assign(wipeBtn.style, {
    marginTop: '6px', padding: '9px 14px', cursor: 'pointer', color: '#fff', borderRadius: '7px',
    border: '1px solid #ff5a75', background: '#6a0c20', font: `600 14px ${B.ui.fontFamily}`, opacity: '0.45'
  });
  const wipeResult = make('div');
  Object.assign(wipeResult.style, { marginTop: '8px', fontSize: '12px', color: '#ffb9c6', minHeight: '1em', lineHeight: '1.6' });
  let wipeArmedUntil = 0;
  let wipeTimer = 0;
  const wipeDisarm = () => {
    wipeArmedUntil = 0;
    wipeBtn.textContent = 'すべてのデータを初期化する';
    wipeBtn.style.background = '#6a0c20';
  };
  wipeOk.addEventListener('change', () => {
    wipeBtn.disabled = !wipeOk.checked;
    wipeBtn.style.opacity = wipeOk.checked ? '1' : '0.45';
    wipeDisarm();
  });
  wipeBtn.addEventListener('click', () => {
    if (!wipeOk.checked) return;
    const now = performance.now();
    if (now > wipeArmedUntil) {
      // 1回目：確認の状態にする（4秒以内にもう一度押すと実行）
      wipeArmedUntil = now + 4000;
      wipeBtn.textContent = 'もう一度押すと、すべて消します（4秒以内）';
      wipeBtn.style.background = '#b0102e';
      window.clearTimeout(wipeTimer);
      wipeTimer = window.setTimeout(wipeDisarm, 4000);
      return;
    }
    window.clearTimeout(wipeTimer);
    const done = resetAllData(save, { withCharm: wipeCharm.checked });
    if (wipeCharm.checked) saveCharmPointsNow({});   // 別に取ってある控えも空に（読み込み時に戻ってこないように）
    saveNow(save);
    wipeBtn.disabled = true;
    wipeResult.textContent = `初期化しました：${done.join('・')}。読み込み直します……`;
    window.setTimeout(() => window.location.reload(), 900);
  });
  wipe.append(wipeBtn, wipeResult);
  panel.append(wipe);

  const footer = make('div');
  Object.assign(footer.style, { display: 'flex', gap: '10px', marginTop: '18px' });
  const back = make('button', '保存して戻る');
  back.type = 'button';
  Object.assign(back.style, {
    flex: '1', padding: '11px', cursor: 'pointer', color: '#fff', background: '#713d76',
    border: '1px solid #d88db8', borderRadius: '7px', font: `600 15px ${B.ui.fontFamily}`
  });
  back.addEventListener('click', onClose);
  footer.append(back);
  panel.append(footer);
  overlay.append(panel);
  return overlay;
}
