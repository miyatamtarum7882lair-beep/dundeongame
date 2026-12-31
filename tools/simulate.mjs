// File: tools/simulate.mjs
// バランスの自動チェック：画面を出さずに、ボットが冒険を何度もくり返し、結果をまとめる。
//
//   npm run sim                       … 既定（20回・新しいセーブで毎回・Lv1から）
//   npm run sim -- --runs 50 --seed 7 … 回数と乱数の種（同じ種なら同じ結果）
//   npm run sim -- --carry            … 永続の成長（負け癖・種族レベル・腕前など）を、回をまたいで持ち越す（堕ちていく様子を見る）
//   npm run sim -- --level 10         … 主人公のレベル
//   npm run sim -- --cps 6            … 拘束中にもがく速さ（1秒あたりのクリック数。0 で身を任せる）
//   npm run sim -- --choice accept    … 誘い（選択肢）への答え（resist ／ accept）
//   npm run sim -- --minutes 20       … 1回の冒険の上限（ゲーム内の分）
//   npm run sim -- --json out.json    … 1回ごとの結果を JSON で保存
//   npm run sim -- --theme darkness   … 毎階、その特別な階にする（data/floorThemes.js の ID）
//   npm run sim -- --stage meadow     … そのステージで遊ぶ（data/stages.js の ID）
//   npm run sim -- --poses            … 女の子の絵（動き）が、どれだけ使われたかを数える（2026-12-28。ドット絵を頼む順を決めるため）
//   npm run sim -- --only thiefChan   … その子だけを出す（女の子ごとのしくみの確かめ。技・たまっていくもの も集計する）
//   npm run sim -- --skills           … 主人公もスキルを使い、技能・宝箱（レリック・レアスキル）を選ぶ（2026-11-27。数値を決めるため）
//   npm run sim -- --rares            … レアスキルをすべて開いた状態で始める（金の宝箱から出る）
//   npm run sim -- --web-lap 3        … すべての子のスキルウェブを、その周まで回り終えた状態で始める（0〜3。2026-11-28 の周回を確かめる）
//   npm run sim -- --persona waver    … 遊ぶ人の性格（tools/sim/personas.mjs。resist ／ waver ／ tempted ／ seek。2026-12-22）：誘い・「触って？」・おかわり・身を委ねる・押し付け・おねだりを、画面と同じ入口で
//   npm run sim -- --story 1          … その回の冒険を、できごと順に書き出す（--persona といっしょに）
//   npm run sim -- --no-bound-move    … 拘束中に、まわりの子が動かない（2026-11-27 より前のシミュレーターと同じ。比べるとき用）
//   npm run sim -- --check            … 見張り（tools/sim/watch.mjs。2026-12-24）：数が壊れた・壁の中・同じマスに 2 人・進めない・例外を記録する。見つかれば終了コード 1
//   npm run sim -- --keep-last d    … 最後の階に着いた瞬間の控えを、フォルダ d に書き出す（2026-12-28。ボスの強さを測るため。tools/difficulty.mjs の --boss が使う）
//   npm run sim -- --from-last d    … その控えから、最後の階だけを遊ぶ（1 回ごとに、次の控え）
//   npm run sim -- --se-gaps          … 札や知らせが出たのに、効果音が無かった場面を数える（tools/sim/seGaps.mjs。2026-12-29）
//   npm run sim -- --allies           … 仲間 3 人を連れていく
//   npm run sim -- --no-plots         … 組み合わせの企み（battle/combatPlot.js）を止める（2026-12-07。企みのあり・なしを比べる）
//
// ボットの動き：階段までの道を地図から計算して1歩ずつ進み、隣に敵がいれば攻撃する。おかわりの誘いは断る。
// 演出の待ち（later）は、ゲームと同じくゲーム内の時間で待つ。
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { resetRun } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { RUN_SKILLS_BY_ID, weaponTechIds } from '../src/data/runSkills.js';
import { RELICS } from '../src/data/relics.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { climbOk } from '../src/dungeon/levels.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { lapStart } from '../src/battle/skillTree.js';
import { createPersona, PERSONAS } from './sim/personas.mjs';
import { createTally } from './sim/tally.mjs';
import { createWatch } from './sim/watch.mjs';
import { createSeGaps } from './sim/seGaps.mjs';

// ---- 引数 ----
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = args[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const RUNS = Number(opt('runs', 20));
const SEED = Number(opt('seed', 1));
const CARRY = Boolean(opt('carry', false));
const LEVEL = Number(opt('level', B.battle.heroLevelMax));
const EAR_FACE_SEC = 0.5;   // 耳拘束を振りほどくとき、振り向く間（秒）
const WEB_LAP = opt('web-lap', null) == null ? null : Number(opt('web-lap', 0));
const CPS = Number(opt('cps', 5));
const CHOICE = String(opt('choice', 'resist'));
const MINUTES = Number(opt('minutes', 15));
const JSON_OUT = opt('json', null);
const PERSONA = opt('persona', null);   // 性格。無ければ、前と同じ（--choice の答えだけ）
if (PERSONA && !PERSONAS[PERSONA]) { console.error(`そんな性格は無い：${PERSONA}（${Object.keys(PERSONAS).join('・')}）`); process.exit(2); }
const STORY = Number(opt('story', 0));
const KEEP_LAST = opt('keep-last', null);
const FROM_LAST = opt('from-last', null);
const LAST_FILES = FROM_LAST ? fs.readdirSync(FROM_LAST).filter((f) => f.startsWith(`${opt('stage', '')}-`)).sort().map((f) => `${FROM_LAST}/${f}`) : [];
const THEME = opt('theme', null);
const STAGE = opt('stage', null);
const ONLY = opt('only', null);
const TERRAIN = opt('terrain', null);   // 繁華街：ランダムな階の街区を決め打ち（plaza・club・rain・tavern・slum・arcade・rooftop）
const TERRAIN_TALLY = {};
const COMBO_NAMES = {};   // 組み合わせ技の名前ごとの回数   // 街区・出口の条件ごとの、着いた回数と負けた回数
const DEBUG = Boolean(opt('debug', false));
const PHASES = [];   // 相手の番の長さ（秒）。画面でまつ時間
const watcher = args.includes('--check') ? createWatch() : null;
const seGaps = args.includes('--se-gaps') ? createSeGaps() : null;
const ALLIES = args.includes('--allies');
const SKILLS = Boolean(opt('skills', false));
const EMPTY_WEB = Boolean(opt('empty-web', false));   // 全喪失のまま、薬を使わずに再出発
const RARES = Boolean(opt('rares', false));
const BOUND_MOVE = !args.includes('--no-bound-move');   // 拘束中の、まわりの子の動き（ゲームでは app/wire/bound.js の timeMode が動かす）
const SKILL_TALLY = { uses: {}, picks: {}, relics: {}, rares: {} };
// 群れ：敵の数を CROWD 倍に（援軍の上限も）。監査：敵の行動予測（頭上の予告）と、実際の行動を突き合わせる
const CROWD = Number(opt('crowd', 1));
const AUDIT = Boolean(opt('audit', false));
const audit = { decided: 0, match: 0, fallbackMove: 0, mismatch: {}, samples: [], doubleAct: 0, uniteUnplanned: 0, errors: 0, comboPartnerActed: 0 };
if (AUDIT) {
  const orig = console.error;
  console.error = (...a) => { audit.errors += 1; if (audit.errors <= 5) orig(...a); };
}
// balance は凍結されているので、群れのときは書き換えられる写しを使う
const thaw = (v) => (Array.isArray(v) ? v.map(thaw) : v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, thaw(x)])) : v);
const BX = CROWD > 1 ? thaw(B) : B;
if (CROWD > 1) {
  const mul = (o) => { if (!o) return; o.min = Math.round(o.min * CROWD); o.max = Math.round(o.max * CROWD); };
  mul(BX.dungeon.enemiesPerFloor);
  BX.dungeon.reinforce.maxEnemies = Math.round(BX.dungeon.reinforce.maxEnemies * CROWD);
  for (const st of Object.values(BX.stages ?? {})) {
    mul(st.dungeon?.enemiesPerFloor);
    if (st.dungeon?.reinforce) st.dungeon.reinforce.maxEnemies = Math.round(st.dungeon.reinforce.maxEnemies * CROWD);
  }
}   // 時間切れのとき、止まっている理由を書き出す   // 特別な階を決め打ち（data/floorThemes.js の ID）
const DT = 1 / 20;
// 時計は、ゲームの中の時間で進める（2026-12-30）：自動プレイは、本当の時間の 100 倍より速く進む。本当の時計のままだと、「捕まえる子が駆けてくるあいだは、
//   もがけない」（core/util.js の nowSec を見る、短い待ち）が、ゲームの中では何十秒にもなり、同じ種でも、PC の忙しさで結果がずれていた
const realNow = Date.now.bind(Date);
let simMs = 1000;
performance.now = () => simMs;
Date.now = () => 1798000000000 + simMs;
const CLIMAX_TALLY = { kinds: {}, deep: 0, densities: [], stages: 0, complete: 0 };
const POSES = args.includes('--poses'), POSE_TALLY = {};
const GIRL_TALLY = { skills: {}, notes: {}, meters: {} };   // --only のとき：技の回数・しくみの記録・冒険の終わりの、たまっていくもの   // 絶頂のしかた（battle/climaxKind.js）の集計
const HUNT_TALLY = {};   // 誘惑して狩る（2026-12-07。battle/combatHunt.js）
const PLOT_TALLY = {};   // 組み合わせの企み（2026-12-07。battle/combatPlot.js）：呼ぶ・相談・崩した・決まった

// ---- 乱数（種を固定できる） ----
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
Math.random = mulberry32(SEED);

// ---- 1回の冒険 ----
function runOnce(save, index) {
  // 拠点の「ダンジョンに入る」と同じ準備
  save.persistent.enemyLevels = {};
  if (STAGE) save.currentRun.stageId = String(STAGE);   // ステージ（data/stages.js）
  if (THEME) save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: String(THEME) };
  if (ONLY) save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), enemySpawnWeights: Object.fromEntries(B.dungeon.enemySpecies.map((id) => [id, id === ONLY ? 1 : 0])) };
  save.currentRun.seed = (Math.random() * 0xffffffff) >>> 0;
  if (WEB_LAP != null) {   // すべての子のウェブを、その周まで回り終えた状態に（毎回そろえる）
    const pts = WEB_LAP > 0 ? lapStart(WEB_LAP + 1, B) : 0;
    save.persistent.skillTrees = Object.fromEntries(Object.keys(SKILL_TREES).map((id) => [id, { pts: { charm: pts, cruel: pts, tease: pts }, complete: WEB_LAP > 0 }]));
  }
  if (RARES) save.persistent.rareSkills = Object.fromEntries(['rareBlade', 'rareEndure', 'rareReason', 'rareSeal', 'rareVow', 'rareGuide'].map((id) => [id, true]));
  if (EMPTY_WEB) {
    save.persistent.baseUpgrades = {};
    save.persistent.rareSkills = {};
    save.persistent.rareEquip = null;
  }
  if (ALLIES) for (const c of Object.values(save.persistent.companions ?? {})) { c.join = true; c.lost = false; }
  const rp0 = save.persistent.rp ?? 0;
  save.currentRun.floor = 1;
  if (LEVEL > 1) save.currentRun.hero = newRunHero(save.persistent, B.battle.levelUp, LEVEL);   // ゲームと同じ作り方（最大MPもレベルの分）
  save.currentRun.hero.mp = save.currentRun.hero.maxMp;

  const kept = LAST_FILES.length ? JSON.parse(fs.readFileSync(LAST_FILES[(SEED + index) % LAST_FILES.length], 'utf8')) : null;   // 最後の階の控えから
  if (kept) {
    save.persistent = kept.persistent;
    save.currentRun = kept.currentRun;
    // 最終階の控えにはセーブの版がない。魔力を導入する前の控えも使えるようにする。
    save.currentRun.hero.maxMana ??= B.mana.max;
    save.currentRun.hero.mana ??= save.currentRun.hero.maxMana;
  }

  const exp = new Exploration(BX, save);
  if (kept) { exp.turnCount = kept.turnCount; exp.nextUnitId = kept.nextUnitId; }
  const combat = exp.combat;
  if (!kept) {   // 拠点の強化とウェブの分（我慢 +1500・魔力 +180）。ゲームは、入るときに足す（ui/stageFlow.js）。2026-12-31：抜けていて、少ないまま測っていた
    combat.eco.applyBaseStats();
    const h = save.currentRun.hero;
    h.mp = h.maxMp;
    h.mana = h.maxMana;
  }
  combat.stage.live = () => true;
  if (AUDIT) installAudit(combat, exp);
  // 演出の待ち（later）：ゲームと同じく、ゲーム内の時間で待ってから実行する
  const timers = [];
  combat.on('later', ({ sec, fn }) => timers.push({ t: sec, fn }));   // 画面は無いが、演出が見えている扱いにする（焦らし・見せつけなどが起きる）
  const stat = {
    run: index + 1, outcome: 'timeout', floor: 1, sec: 0, turns: 0, binds: 0, traps: 0, escapes: 0, climaxes: 0, combos: 0, comboKinds: {},
    edges: 0, maxDensity: 0, expLost: 0, peakLevel: save.currentRun.hero.level, endLevel: 0, defeatBy: null, choices: 0, encores: 0,
    chests: 0, goldChests: 0, relicsEnd: 0, relicRp: 0, rareRp: 0, skillUses: 0, techLv: 0, summons: []
  };
  // 召喚の子（2026-12-28）：どの経路（器・罠・詠唱・深い階・大釜・尾に呑まれて）で、何階に出たか
  const summonSpawn = combat.summonSpawn.bind(combat);
  combat.summonSpawn = (x, y, o = {}) => { const u = summonSpawn(x, y, o); if (u) stat.summons.push({ via: o.via ?? 'vessel', id: u.speciesId, floor: save.currentRun.floor }); return u; };
  let ended = false;
  let choiceT = -1;
  let clickCarry = 0;
  const boundClock = { move: 0, tick: 0, sec: 0 };   // 拘束中の時計（ゲームの timeMode と同じ間隔）
  combat.on('boundStart', () => { stat.binds += 1; });
  combat.on('log', (kind) => { if (kind === 'floorTrapGood' || kind === 'floorTrapBad') stat.traps += 1; });   // 床のトラップを踏んだ
  combat.on('log', (kind) => { if (kind === 'treeStage') CLIMAX_TALLY.stages += 1; if (kind === 'treeComplete') CLIMAX_TALLY.complete += 1; });
  combat.on('climaxKind', ({ kind, deep }) => {
    CLIMAX_TALLY.kinds[kind] = (CLIMAX_TALLY.kinds[kind] ?? 0) + 1;
    if (deep) CLIMAX_TALLY.deep += 1;
    CLIMAX_TALLY.densities.push(combat.expDensity());
  });
  if (args.includes('--no-plots')) combat.schemeCfg = () => null;   // 企みを止める（2026-12-07）
  combat.on('huntEvent', ({ k } = {}) => { HUNT_TALLY[k] = (HUNT_TALLY[k] ?? 0) + 1; });
  combat.on('plotEnd', ({ kind, why, phase } = {}) => { const k = `${kind}:${phase === 'plan' ? '予告中' : '実行'}:${why}`; PLOT_TALLY[k] = (PLOT_TALLY[k] ?? 0) + 1; });
  combat.on('log', (kind, p) => {   // 企み（2026-12-07）
    const t = kind === 'girlNote' ? String(p?.text ?? '') : '';
    const k = /番のうちに叩けば、途切れる/.test(t) ? '呼ぶ' : /駆けつけた/.test(t) ? '駆けつけた' : /ひそひそ相談/.test(t) ? '相談' : /を崩した/.test(t) ? '崩した' : /足を払われ/.test(t) ? '転ばせ' : /に囲まれた。/.test(t) ? '檻' : /^催眠の鐘：/.test(t) ? '鐘' : null;
    if (k) PLOT_TALLY[k] = (PLOT_TALLY[k] ?? 0) + 1;
  });
  combat.on('boundEnd', ({ escaped } = {}) => { if (escaped) stat.escapes += 1; });
  if (ONLY) {
    combat.on('skillName', ({ key } = {}) => { if (key) GIRL_TALLY.skills[key] = (GIRL_TALLY.skills[key] ?? 0) + 1; });
    combat.on('log', (kind, p) => { if (kind === 'girlNote') GIRL_TALLY.notes[p.text] = (GIRL_TALLY.notes[p.text] ?? 0) + 1; });
  }
  if (POSES) combat.on('anim', ({ unit, tag }) => {
    if (unit?.kind !== 'enemy') return;
    const h = exp.hero, dx = (h?.tx ?? 0) - unit.tx, dy = (h?.ty ?? 0) - unit.ty;   // 攻撃の絵は、主人公のいる向き（ui/spriteActor.js と同じ分けかた）
    const key = tag === 'attack' ? `attack_${Math.abs(dx) >= Math.abs(dy) ? 'side' : dy > 0 ? 'down' : 'up'}` : tag;
    POSE_TALLY[key] = (POSE_TALLY[key] ?? 0) + 1;
  });
  const tally = PERSONA ? createTally({ exp, combat, stat, story: STORY === index + 1 }) : null;
  const me = PERSONA ? createPersona(PERSONA, { exp, combat, tally }) : null;
  combat.on('enemyChoiceStart', () => { stat.choices += 1; choiceT = 0.8; });
  combat.on('heroExpDrained', ({ amount } = {}) => { stat.expLost += amount ?? 0; });
  combat.on('log', (kind, p) => {
    if (kind === 'climaxStart') stat.climaxes += 1;
    if (kind === 'edgeStart') stat.edges += 1;
    if (kind === 'uniteAttack') { stat.combos += 1; stat.comboKinds[p.label] = (stat.comboKinds[p.label] ?? 0) + 1; COMBO_NAMES[p.skill] = (COMBO_NAMES[p.skill] ?? 0) + 1; }
    if (kind === 'heroDefeated' || kind === 'expExhausted') stat.defeatBy = p.name;
  });
  exp.on('floorStart', () => {
    stat.floor = save.currentRun.floor;
    stat.terrain = exp.map?.terrain ? `${exp.map.terrain}${exp.night?.exit ? `/${exp.night.exit}` : ''}` : null;
    if (stat.terrainAt != null && stat.terrainPrev) TERRAIN_TALLY[stat.terrainPrev].turns += exp.turnCount - stat.terrainAt;
    stat.terrainAt = exp.turnCount;
    stat.terrainPrev = stat.terrain;
    if (stat.terrain) (TERRAIN_TALLY[stat.terrain] ??= { reach: 0, lose: 0, turns: 0 }).reach += 1;
  });
  // 宝箱・レリック（--skills でなくても数える）
  combat.on('relicOffer', () => { stat.chests += 1; });
  combat.on('rareOffer', () => { stat.goldChests += 1; });
  exp.on('relicCashOut', ({ count, rp, rare }) => { if (rare) stat.rareRp += rp; else { stat.relicRp += rp; stat.relicsEnd = count; } });
  if (SKILLS) {
    const run = () => save.currentRun;
    const techLv = () => Math.max(0, ...weaponTechIds(run().hero?.weapon ?? 'sword').map((id) => run().runSkills?.[id] ?? 0));
    // 技能：武器技のレベル上げより、汎用スキルを先に（枠が空いていれば）。あとは並びの先頭
    combat.on('runSkillOffer', ({ options }) => timers.push({ t: 0.05, fn: () => {
      const id = options.find((x) => !RUN_SKILLS_BY_ID[x]?.weapon && !(run().runSkills?.[x] > 0)) ?? options[0];
      if (combat.chooseRunSkill(id)) SKILL_TALLY.picks[id] = (SKILL_TALLY.picks[id] ?? 0) + 1;
      stat.techLv = Math.max(stat.techLv, techLv());
    } }));
    // 宝箱：呪いでないものの先頭（呪いしか無ければ、呪いも）
    combat.on('relicOffer', ({ options }) => timers.push({ t: 0.05, fn: () => {
      const id = options.find((x) => !RELICS[x]?.cursed) ?? options[0];
      if (combat.chooseRelic(id)) SKILL_TALLY.relics[id] = (SKILL_TALLY.relics[id] ?? 0) + 1;
    } }));
    combat.on('rareOffer', ({ options }) => timers.push({ t: 0.05, fn: () => {
      if (combat.chooseRare(options[0])) SKILL_TALLY.rares[options[0]] = (SKILL_TALLY.rares[options[0]] ?? 0) + 1;
    } }));
    combat.on('log', (kind, p) => {
      if (kind === 'runSkillGet') stat.techLv = Math.max(stat.techLv, techLv());   // 使ってレベルが上がったときも
      if (kind !== 'skillUse') return;
      stat.skillUses += 1;
      SKILL_TALLY.uses[p.name] = (SKILL_TALLY.uses[p.name] ?? 0) + 1;
    });
  }
  // 次の階のマップ：くじで 1 つ（--terrain なら、そのマップ）
  exp.on('nextFloor', ({ terrains }) => {
    if (TERRAIN) Object.assign(exp.pendingNext, { terrains: [TERRAIN], exits: exp.exitOptions([TERRAIN]) });
    exp.goNextFloor(TERRAIN ?? terrains[Math.floor(Math.random() * terrains.length)]);
  });
  if (TERRAIN) save.currentRun.nextTerrain = TERRAIN;
  // ボスの階（2026-12-28）：着いた・倒した・着いたときの HP・残った ボスの HP・この階のターンと絶頂の数
  exp.on('floorStart', () => {
    if (!exp.bossGate) return;
    const hs = save.currentRun.hero;
    stat.boss = { heroMana: hs.mana / hs.maxMana, heroLv: hs.level, turn0: exp.turnCount, climax0: stat.climaxes, left: 1 };
  });
  exp.on('turn', () => { const b = stat.boss && exp.gateBoss(); if (b) stat.boss.left = Math.min(stat.boss.left, b.hp / b.maxHp); });
  exp.on('bossGateOpen', () => { Object.assign(stat.boss, { down: true, left: 0, turns: exp.turnCount - stat.boss.turn0, climaxes: stat.climaxes - stat.boss.climax0 }); });
  exp.on('dungeonClear', () => { stat.outcome = 'clear'; ended = true; });
  exp.on('runReset', () => { stat.outcome = 'defeat'; ended = true; });
  if (KEEP_LAST) exp.on('floorKeep', ({ floor }) => {
    if (floor < exp.dcfg.floorsPerDungeon) return;
    fs.writeFileSync(`${KEEP_LAST}/${save.currentRun.stageId}-${SEED}-${index}.json`, JSON.stringify({ floor, turnCount: exp.turnCount, nextUnitId: exp.nextUnitId, persistent: save.persistent, currentRun: save.currentRun }));
  });
  exp.startFloor(kept?.floor ?? 1);
  if (SKILLS && !kept) {
    save.currentRun.entryHero = { level: save.currentRun.hero.level, exp: save.currentRun.hero.exp, maxMp: save.currentRun.hero.maxMp };
    combat.grantEntrySkill();   // 武器技と、汎用スキルを 1 つ
    stat.techLv = Math.max(stat.techLv, 1);
  }

  const input = { heldCodes: new Set(), pointer: {}, isDown: () => false, drain: () => [], drainRaw: () => [] };
  const limit = MINUTES * 60;
  const watch = watcher?.start({ exp, combat, save, run: index + 1 });
  const gapTick = seGaps?.attach(combat, () => stat.sec);
  const trail = [];
  const casts = [], start0 = combat.director.begin.bind(combat.director);
  if (DEBUG) combat.director.begin = (q) => { casts.push(`${stat.sec.toFixed(1)}:${q.payload?.enemy?.name ?? ''}:${q.payload?.skillId ?? q.stage?.name}(${q.endAt.toFixed(1)})`); if (casts.length > 24) casts.shift(); return start0(q); };
  let phaseSec = 0;
  let hang = 0;   // 相手の番が、終わらないまま過ぎた秒（--debug。2026-12-28）
  while (!ended && stat.sec < limit) {
    stat.sec += DT;
    simMs += DT * 1000;
    tally?.tick(DT);
    watch?.tick(DT);
    gapTick?.();
    for (const tm of timers.splice(0)) { tm.t -= DT; if (tm.t <= 0) tm.fn(); else timers.push(tm); }
    const bound = combat.bound;
    if (!bound) { boundClock.move = 0; boundClock.tick = 0; boundClock.sec = 0; }
    if (bound && BOUND_MOVE) {
      // 2026-11-27：拘束中も、まわりの子は moveSec ごとに動いて拘束に加わりに来る・tickSec ごとに 1 ターン進む（ゲームと同じ）
      boundClock.move += DT;
      while (combat.bound && boundClock.move >= BX.bound.moveSec) { boundClock.move -= BX.bound.moveSec; exp.boundMove(); }
      boundClock.tick += DT;
      const ts = combat.climax.boundTickSec?.() ?? BX.bound.tickSec;
      while (combat.bound && boundClock.tick >= ts) { boundClock.tick -= ts; exp.boundTick(); }
    }
    if (bound) {
      combat.selfPress.update(DT, me?.pressing(DT) ?? false);
      combat.boundUpdate(DT);
      // 2026-12-01：拘束の 1 秒ごと（ゲームでは timeMode の boundSecond）。こぼれ拘束の終わり・女の子の拘束のしくみ
      boundClock.sec += DT;
      while (combat.bound && boundClock.sec >= 1) { boundClock.sec -= 1; combat.boundSecond(); }
      // もがく（絶頂中・焦らしの合図のあとなどは、関数の中で無視される）
      const cps = me ? CPS * me.struggle(DT) : CPS;
      if (cps > 0 && !combat.climax.isClimax()) {
        clickCarry += cps * DT;
        while (clickCarry >= 1) { clickCarry -= 1; combat.struggle(); if (!combat.bound) break; }
      }
      if (combat.defeated) exp.handleDefeat();
    }
    combat.climax.update(DT);
    combat.encoreUpdate(DT);
    if (combat.encore && me) { if (me.encore(DT)) stat.encores += 1; } else if (combat.encore) { combat.answerEncore('refuse'); stat.encores += 1; }
    if (combat.defeated && !exp.defeatSeq) exp.handleDefeat();
    combat.bonds.update(DT);
    combat.adventurerUpdate(DT);
    combat.girlRealtime(DT);   // ターンを待たない、女の子ごとのしくみ（ゲームと同じ）
    // 濃さは、時間では減らない（2026-11-23。歩く・攻撃するときだけ）   // 捕まっている冒険者は、リアルタイムで吸われる
    combat.flashback.update(DT);
    if (me) me.choice(DT);
    else if (combat.choice && choiceT >= 0) {
      choiceT -= DT;
      if (choiceT < 0 && !combat.choice.prelude) combat.resolveChoice(CHOICE);
      else if (choiceT < 0) choiceT = 0.1;
    }
    combat.director.update(DT);
    combat.stage.update(DT);
    exp.updatePhase();
    const canAct = !combat.bound && !combat.climax.isClimax() && !combat.choice && !combat.encore && !exp.phaseBusy();
    if (canAct && exp.busySec <= 0 && !exp.buffer && !exp.travel && !me?.act(DT)) botAct(exp);
    exp.update(DT, input, canAct);
    stat.maxDensity = Math.max(stat.maxDensity, combat.expDensity());
    stat.peakLevel = Math.max(stat.peakLevel, save.currentRun.hero.level ?? 1);
    stat.turns = exp.turnCount;
    if (!combat.bound && !combat.choice && !combat.solo && !combat.climax.isClimax() && !combat.defeated) {   // 相手の番の長さ（動けるときの、待ち時間。2026-12-28）
      if (exp.enemyPhase) phaseSec += DT;
      else if (phaseSec > 0) { PHASES.push(phaseSec); (stat.phases ??= []).push(+phaseSec.toFixed(2)); phaseSec = 0; }
    }
    if (DEBUG) {
      hang = exp.enemyPhase && !combat.bound && !combat.choice && !combat.solo && !combat.climax.isClimax() && !combat.defeated ? hang + DT : 0;
      if (hang > 90) { const q = combat.director.current; console.log(`\n[番が止まった] ${hang.toFixed(0)} 秒・演出=${JSON.stringify(q && { skill: q.payload?.skillId, age: q.age, end: q.endAt, stage: q.stage })}・列=${combat.director.queue.length}・番の中=${exp.enemyPhase.index}/${exp.enemyPhase.units.length}・始めた技 ${casts.join(' ')}・舞台=${JSON.stringify(combat.stage.current ?? null)}・挟み=${Boolean(combat.sandwich)}・${exp.map.stageId} ${stat.floor} 階 ${exp.turnCount} 番`); process.exitCode = 1; break; }
    }
    if (DEBUG && trail.at(-1)?.[0] !== exp.turnCount) { trail.push([exp.turnCount, exp.hero.tx, exp.hero.ty, Math.round(stat.sec), combat.bound ? '拘' : combat.climax.isClimax() ? '絶' : '']); if (trail.length > 60) trail.shift(); }   // 足取り（2026-12-28）
  }
  if (DEBUG && !ended) {
    console.log(`\n足取り（番:x,y@秒）${trail.map((q) => `${q[0]}:${q[1]},${q[2]}@${q[3]}${q[4]}`).join(' ')}`);
    console.log(`  見えている敵=${JSON.stringify(exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && exp.map.isVisible(u.tx, u.ty)).map((u) => [u.name, u.tx, u.ty, Math.round(u.hp), Math.round(u.maxHp ?? 0)]))}`);
    const h = exp.hero;
    const near = exp.units.filter((u) => u !== h && Math.max(Math.abs(u.tx - h.tx), Math.abs(u.ty - h.ty)) <= 1).map((u) => `${u.kind}:${u.name}`);
    console.log(`
[時間切れ ${index + 1}] 主人公(${h.tx},${h.ty}) 階段(${exitCell(exp).x},${exitCell(exp).y}${exp.bossGateShut() ? '・ボスを倒すまで無い' : ''}) 道=${JSON.stringify(nextStepToward(exp, exitCell(exp)))} ターン=${exp.turnCount}`);
    { const wk = (exp.specialTiles ?? []).filter((t) => t.kind === "wake"); console.log("  wakeSteps", JSON.stringify(wk.map((t) => [t.x, t.y, nextStepToward(exp, t), nextStepToward(exp, t, true), exp.map.tileAt(t.x, t.y)]))); }
    console.log(`  夢=${JSON.stringify(exp.dream ? { w: exp.dream.wakes, n: exp.dream.need, exit: exp.dream.exit, ph: exp.dream.phase } : null)} しるし=${JSON.stringify((exp.specialTiles ?? []).map((t) => [t.kind, t.x, t.y]))}`);
    { const st = nextStepToward(exp, exitCell(exp)); if (st) { const tx = h.tx + st.dx, ty = h.ty + st.dy; console.log(`  止めるもの：高さ=${exp.heightBlock(h.tx, h.ty, tx, ty)} 祭壇=${JSON.stringify(combat.riteDangerAt?.(tx, ty) ?? null)} 罠=${combat.trapMoveCheck?.() ?? null} 体=${combat.bodyMoveCheck?.() ?? null} 付けられ物=${combat.gearMoveCheck?.(st.dx, st.dy) ?? null} 女の子=${JSON.stringify(combat.girlMoveCheck?.(st.dx, st.dy) ?? null)}`); } }   // 2026-12-05
    { const st = nextStepToward(exp, exitCell(exp)); if (st) { const tx = h.tx + st.dx, ty = h.ty + st.dy; console.log(`  次のマス=(${tx},${ty}) 歩ける=${exp.map.isWalkable(tx, ty)} だれか=${exp.unitAt(tx, ty)?.name ?? null} 結界=${Boolean(combat.barrierAt?.(tx, ty))} 試し=${exp.doMove(st.dx, st.dy, false)} ターン後=${exp.turnCount} 敵の番=${Boolean(exp.enemyPhase)} phaseBusy=${exp.phaseBusy?.()}`); } }   // 2026-12-01
    if (combat.bound) { const b = combat.bound; console.log(`  拘束の中身=${JSON.stringify({ skills: b.binders.map((x) => x.skillId), spill: b.spill ? { sec: b.spill.sec, by: b.spill.by } : null, limit: combat.limitOn?.(), mp: combat.hs.mp, maxMp: combat.hs.maxMp, esc: b.escapeProgress, need: b.requiredClicks, giveUp: b.giveUp, self: b.selfLocked, sec: b.sec ?? b.elapsed })}`); }   // 2026-12-01
    console.log(`  拘束=${Boolean(combat.bound)} 絶頂=${combat.climax.isClimax()} 選択肢=${Boolean(combat.choice)} おかわり=${Boolean(combat.encore)} 敵の番=${Boolean(exp.enemyPhase)} 敗北中=${Boolean(exp.defeatSeq)} 引き寄せ=${Boolean(combat.rangedPull)}`);
    console.log(`  busy=${exp.busySec.toFixed(2)} lock=${(exp.turnLockSec ?? 0).toFixed(2)} buffer=${JSON.stringify(exp.buffer)} travel=${Boolean(exp.travel)} 行動不能=${combat.stunTurns} 演出中=${combat.director.busy()} 舞台=${JSON.stringify(combat.stage.current ?? combat.stage.active ?? null)} 隣=${near.join(",")}`);
  }
  if (stat.boss && !stat.boss.down) Object.assign(stat.boss, { turns: exp.turnCount - stat.boss.turn0, climaxes: stat.climaxes - stat.boss.climax0 });
  tally?.finish();
  stat.endLevel = save.currentRun.hero.level ?? 1;
  stat.rpGain = (save.persistent.rp ?? 0) - rp0;   // この冒険でもらった雪辱ポイント（クリア・敗北・お金・レリック）
  if (!stat.relicsEnd) stat.relicsEnd = (save.currentRun.relics ?? []).length;   // 時間切れ：まだポイントになっていない
  for (const [k, n] of Object.entries(save.currentRun.girlMeters ?? {})) (GIRL_TALLY.meters[k] ??= []).push(n);
  if (stat.outcome === 'timeout' && combat.defeated) stat.outcome = 'defeat';
  return stat;
}

// ---- ボット：隣の敵を攻撃。いなければ、階段へ1歩 ----
// 攻撃が空振りした（壁の角をはさんだ斜めなど）ターン：次は足踏みする
/** 出口：階段。ボスを倒すまで無い階では、これから現れる所 */
const exitCell = (exp) => exp.map.stairs ?? exp.bossGate;
const bot = { triedTurn: -1, key: null, tries: 0, chest: null, skip: new WeakSet() };
function botAct(exp) {
  const hero = exp.hero;
  if (!hero) return;
  if (exp.onStairs) { exp.buffer = { kind: 'interact', age: 0 }; return; }
  const move = (dx, dy) => { exp.buffer = { kind: 'move', dx, dy, shift: false, age: B.explore.diagonalGraceSec }; };
  const stuck = bot.triedTurn === exp.turnCount;
  // 耳拘束（2026-11-28）：吸い付いている子の側へ振り向いて、振りほどく（人の手の速さ：EAR_FACE_SEC に 1 回。両耳なら左右交互）
  const locks = exp.combat.earLocks?.() ?? [];
  if (locks.length && (bot.earClock ?? 0) <= (exp.combat.earClock ?? 0)) {
    bot.earClock = (exp.combat.earClock ?? 0) + EAR_FACE_SEC;
    const lock = locks.find((l) => l.side !== exp.combat.earLastShake) ?? locks[0];
    const e = exp.units.find((u) => u.id === lock.id);
    if (e) {
      hero.setDir(Math.sign(e.tx - hero.tx), Math.sign(e.ty - hero.ty));
      exp.combat.heroFaced();
      return;
    }
  }
  if (SKILLS && botSkill(exp)) return;
  // ボスの階（2026-12-28）：ボスが届く所にいれば、必殺（満タンなら）。となりに何人かいれば、ボスから叩く
  const boss = exp.bossGateShut() ? exp.gateBoss() : null;
  const toBoss = boss ? chebyshev(boss.tx, boss.ty, hero.tx, hero.ty) : Infinity;
  if (SKILLS && toBoss <= 2 && !stuck && !exp.combat.finBlocked() && !exp.combat.limitOn?.()) {
    bot.triedTurn = exp.turnCount;
    exp.buffer = { kind: 'finisher', age: 0 };
    return;
  }
  //   分身とまぎれているあいだ（おひめさまの仮面舞踏会）は、どれが本物か分からないので、となりの子から当てずっぽうで
  const beside = exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) === 1);
  const lost = boss?.masked && boss.himeAct === 2;
  const near = lost ? beside[Math.floor(Math.random() * beside.length)] : toBoss === 1 ? boss : beside[0];
  if (near && !stuck) {
    bot.triedTurn = exp.turnCount;
    move(near.tx - hero.tx, near.ty - hero.ty);
    return;
  }
  // 階段へ。敵が通路をふさいでいれば、敵を無視した道で進み、ふさいでいる敵を攻撃する
  // 夢魔の寝室：出口が灯るまでは、いちばん近い目覚めのしるしへ
  let goal = exitCell(exp);
  // 淫魔城の下の階（2026-12-05）：出口の階段は無い。近いほうの大階段を、上の踊り場まで歩いて上る
  if (exp.castleLv?.level === 'lower' && exp.castleLv.halls?.length) {
    const h = exp.hero;
    const tops = exp.castleLv.halls.map((sh) => ({ x: sh.cx, y: sh.yTop }));
    tops.sort((a, b) => (Math.abs(a.x - h.tx) + Math.abs(a.y - h.ty)) - (Math.abs(b.x - h.tx) + Math.abs(b.y - h.ty)));
    goal = tops[0];
  }
  if (exp.dream && !exp.dream.exit) {
    const h = exp.hero;
    const wakes = (exp.specialTiles ?? []).filter((t) => t.kind === 'wake');
    wakes.sort((a, b) => (Math.abs(a.x - h.tx) + Math.abs(a.y - h.ty)) - (Math.abs(b.x - h.tx) + Math.abs(b.y - h.ty)));
    if (wakes[0]) goal = wakes[0];
  }
  // 繁華街の「鍵を持つ子」：出口が開くまでは、その子を探して倒しに行く（居場所は、いつも地図に印がある）
  if (exp.night?.exit === 'key' && !exp.district?.open) {
    const k = exp.units.find((u) => u.keyHolder && u.hp > 0);
    if (k) goal = { x: k.tx, y: k.ty };
  }
  // ボスが守っている出口（2026-12-28）：倒すまで階段が無いので、ボスを倒しに行く（居場所は、いつも地図に印がある）
  if (exp.bossGateShut()) {
    const b = exp.gateBoss();
    if (b) goal = { x: b.tx, y: b.ty };
  }
  // --skills：見えている宝箱があれば、寄っていく（遊ぶ人と同じく、宝箱は拾いに行く）
  if (SKILLS) {
    const h = exp.hero;
    const chests = (exp.pickups ?? []).filter((p) => p.kind === 'chest' && exp.map.isVisible(p.x, p.y));
    chests.sort((a, b) => (Math.abs(a.x - h.tx) + Math.abs(a.y - h.ty)) - (Math.abs(b.x - h.tx) + Math.abs(b.y - h.ty)));
    // 2026-12-28：1 つ決めたら、見えなくなっても取りに行く（見えたり隠れたりする所で、行ったり来たりして時間切れになっていた）。80 ターンたっても取れなければ、あきらめる
    if (bot.chest && (bot.chest.exp !== exp || bot.chest.floor !== exp.save.currentRun.floor || !(exp.pickups ?? []).includes(bot.chest.p))) bot.chest = null;
    if (bot.chest && exp.turnCount - bot.chest.at > 80) { bot.skip.add(bot.chest.p); bot.chest = null; }
    if (!bot.chest) {
      const p = chests.find((c) => !bot.skip.has(c) && nextStepToward(exp, c));   // 届かない宝箱は、あきらめる
      if (p) bot.chest = { p, at: exp.turnCount, floor: exp.save.currentRun.floor, exp };
    }
    if (bot.chest && nextStepToward(exp, bot.chest.p)) goal = bot.chest.p;
  }
  const step = nextStepToward(exp, goal) ?? (stuck ? null : nextStepToward(exp, goal, true));
  const blocker = step ? exp.unitAt(hero.tx + step.dx, hero.ty + step.dy) : null;
  if (blocker && blocker.kind !== 'enemy' && !passable(blocker)) { exp.buffer = { kind: 'wait', age: 0 }; return; }   // 2026-12-05：階段の上に冒険者（捧げの儀式の途中）など。どくまで待つ
  // 2026-12-22：同じ番に、同じ一歩が何度も通らない（限界で叩けない子が道をふさいでいる・罠で動けない）：足踏みして、番を進める。前は、時間切れまで押し続けていた
  const key = step ? `${exp.turnCount}:${hero.tx},${hero.ty}:${step.dx},${step.dy}` : null;
  bot.tries = key && key === bot.key ? bot.tries + 1 : 0;
  bot.key = key;
  if (bot.tries >= 3 / DT) {   // 3 秒。番の始めの 0.4 秒は、入力が捨てられる（それを「通らない」と数えない）
    bot.tries = 0; exp.buffer = { kind: 'wait', age: 0 }; return; }
  if (step && (step.dx || step.dy)) {   // 繁華街：出口の場所に着いても、夜までは足踏み
    if (exp.unitAt(hero.tx + step.dx, hero.ty + step.dy)?.kind === 'enemy') bot.triedTurn = exp.turnCount;
    move(step.dx, step.dy);
  } else {
    exp.buffer = { kind: 'wait', age: 0 };
  }
}

// --skills：使えるスキルがあれば使う（攻める技は近くに敵がいるとき。回復・濃さ・守りは、そのときに要るものだけ。動きのスキルは使わない）
const ATTACK_SKILLS = new Set(['thunder', 'flash', 'seal']);
const GUARD_SKILLS = new Set(['barrier', 'mikiri', 'steadfast']);
function botSkill(exp) {
  const c = exp.combat;
  const hero = exp.hero;
  const hs = c.hs;
  const near = (r) => exp.units.some((u) => u.kind === 'enemy' && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= r && exp.map.isVisible(u.tx, u.ty));
  for (const id of c.skillSlotIds()) {
    if (hs.mana < c.skillMana(id) || c.skillBlocked(id)) continue;
    const s = RUN_SKILLS_BY_ID[id];
    const want = s.weapon || ATTACK_SKILLS.has(id) ? near(3)
      : GUARD_SKILLS.has(id) ? near(2)
        : id === 'heal' ? hs.mp < hs.maxMp * 0.5
          : id === 'coolSplash' ? (exp.save.currentRun.expDensity ?? 0) > 300
            : false;
    if (!want) continue;
    exp.buffer = { kind: 'skill', id, age: 0 };
    return true;
  }
  return false;
}

// 位置を入れ替えて通れる相手（仲間・捕まっても倒れてもいない冒険者。explore/heroActions.moveBump と同じ）
//   2026-12-28：前は、冒険者を通れないと思っていて、戸口に立たれると、時間切れまで足踏みしていた
const passable = (u) => u.kind === 'ally' || (u.kind === 'adventurer' && !u.adv?.binders?.length && !(u.adv?.down > 0));

// 踏むと足を取られる床（ぬるぬる・ソファ・リボン。dungeon/clickWalk.js と同じ）は、よける道が先。無いときだけ踏む
//   2026-12-31：厨房のクリームで、同じ 4 マスをすべり続けて、出口に乗れない回があった
const STICKY = new Set(['slick', 'sofa', 'ribbon']);
function nextStepToward(exp, goal, throughEnemies = false) {
  const sticky = new Set((exp.terrain ?? []).filter((t) => !t.cloud && STICKY.has(t.kind)).map((t) => t.y * exp.map.w + t.x));
  return (sticky.size ? firstStep(exp, goal, throughEnemies, sticky) : null) ?? firstStep(exp, goal, throughEnemies, null);
}

// 幅優先探索で、目的地への最初の1歩
function firstStep(exp, goal, throughEnemies, avoid) {
  const { hero, map } = exp;
  const W = map.w;
  const start = hero.ty * W + hero.tx;
  const target = goal.y * W + goal.x;
  const prev = new Map([[start, -1]]);
  const fakes = new Set((exp.specialTiles ?? []).filter((t) => t.kind === 'fakeExit').map((t) => t.y * W + t.x));
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === target) break;
    const cx = cur % W;
    const cy = (cur - cx) / W;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= map.h || !exp.walk(nx, ny)) continue;
        if (dx && dy && (!exp.walk(cx + dx, cy) || !exp.walk(cx, cy + dy))) continue;   // 角は切らない
        if (map.height && !climbOk(map, cx, cy, nx, ny)) continue;   // 2026-12-05：段差（高台は段・梯子からしか上れない）。これを見ないと、段差の前で足踏みし続けて時間切れになっていた
        const k = ny * W + nx;
        if (prev.has(k) || (avoid?.has(k) && k !== target)) continue;
        if (fakes.has(k) && k !== target) continue;   // 夢魔の寝室：偽の出口は避けて通る（出口が灯る前の「出口」は、みな偽物）
        const occ = exp.unitAt(nx, ny);
        if (occ && !passable(occ) && !(throughEnemies && occ.kind === 'enemy') && k !== target) continue;   // 仲間とは入れ替われる
        prev.set(k, cur);
        queue.push(k);
      }
    }
  }
  if (!prev.has(target)) return null;
  let k = target;
  while (prev.get(k) !== start && prev.get(k) !== -1) k = prev.get(k);
  return { dx: (k % W) - hero.tx, dy: Math.floor(k / W) - hero.ty };
}

// ---- 監査：敵の予告と、実際の行動 ----
function installAudit(combat, exp) {
  let actor = null;       // いま enemyDecide している敵
  let acted = null;       // その敵が実際にしたこと
  let phaseActed = new Set();
  let phaseTurn = -1;
  const note = (what) => { if (actor && !acted) acted = what; };
  const wrap = (obj, name, fn) => {
    const o = obj[name].bind(obj);
    obj[name] = (...a) => { fn(...a); return o(...a); };
  };
  wrap(combat, 'useSkill', (e, id) => { if (e === actor) note('skill:' + id); });
  wrap(combat, 'prepareSkill', (e, id) => { if (e === actor) note('skill:' + id); });
  wrap(combat, 'startBound', (e, id) => { if (e === actor) note('skill:' + id); });
  wrap(combat, 'showOff', (e) => { if (e === actor) note('showOff'); });
  wrap(combat, 'enemyIdle', (e) => { if (e === actor) note('idle'); });
  wrap(combat, 'comboAttack', (a, b) => {
    if (actor && (a === actor || b === actor)) note('unite');
    // 連携した相方は、この敵の番で、もう自分の行動をしない（したら二重行動）
    for (const u of [a, b]) phaseActed.add(u.id);
  });
  wrap(combat.bonds, 'start', (a) => { if (a === actor) note('mockRub'); });
  // 2026-12-12：作戦・魔法・拾う も、予告の名前で数える（前は数えておらず「何もしない」に見えていた）
  for (const [fn, what] of [['carryHero', 'carry'], ['carryDestAct', 'carry'], ['fountainCarry', 'carry'], ['bellAttach', 'bell'], ['diveAct', 'dive'], ['drainSlimeAct', 'slimeCurse'], ['mansionPushAct', 'push'], ['mimicCall', 'mimic']]) {
    if (typeof combat[fn] === 'function') wrap(combat, fn, (e) => { if (e === actor) note(what); });
  }
  if (typeof combat.spillPickAct === 'function') { const o = combat.spillPickAct.bind(combat); combat.spillPickAct = (e, t) => { const r = o(e, t); if (r && e === actor) note('spillPick'); return r; }; }
  if (typeof combat.magicAct === 'function') wrap(combat, 'magicAct', (e, tac) => { if (e === actor) note(tac?.kind ?? 'magic'); });
  const decide = combat.enemyDecide.bind(combat);
  combat.enemyDecide = (e, ctx) => {
    if (phaseTurn !== combat.phaseSerial) { phaseTurn = combat.phaseSerial; phaseActed = new Set(); }
    const already = phaseActed.has(e.id);
    const intent = e.intent ? { ...e.intent } : null;
    const tacBefore = e.tactic ?? null;
    actor = e;
    acted = null;
    const r = decide(e, ctx);
    if (r === 'move' && !acted) acted = 'move';
    actor = null;
    if (already && acted) audit.doubleAct += 1;   // この敵の番に、すでに動いていたのに、また何かした
    phaseActed.add(e.id);
    if (!intent || e.pendingSkill === undefined) return r;
    audit.decided += 1;
    const did = acted ?? 'none';
    const want = intent.skillId ? 'skill:' + intent.skillId
      : intent.kind === 'move' ? 'move' : intent.kind === 'idle' ? 'idle' : intent.kind === 'showOff' ? 'showOff'
        : intent.kind === 'mockRub' ? 'mockRub' : intent.kind === 'unite' ? 'unite' : intent.kind;
    let ok = did === want;
    // 予告した作戦の「その時」を待っている（抱えて運ぶ・飛び降りる・詠唱）：作戦が残っていれば正しい
    if (!ok && did === 'none' && tacBefore && e.tactic === tacBefore) ok = true;
    // こすり合わせの相方は、呼ばれるのを待つ
    if (intent.kind === 'mockRubPartner' && did === 'none') ok = true;
    // 偽りの予告（様子見のふり → 声真似などの技）
    if (intent.feint && (did === 'skill:' + intent.feint || did === 'mimic')) ok = true;
    // 印の誘い・組み合わせ技は、乗る／乗らないで変わる（どれでも正しい）
    if (['combo', 'finisher', 'backTease'].includes(intent.kind)) ok = true;
    if (intent.kind === 'comboPartner') { ok = did === 'none' || did === 'unite' || did === 'move'; if (!ok) audit.comboPartnerActed += 1; }
    // 予告した技が、ほかの敵の動きなどで届かなくなった：近づく（正しい）
    if (!ok && did === 'move' && intent.skillId) { audit.fallbackMove += 1; ok = true; }
    if (did === 'unite' && want !== 'unite' && intent.kind !== 'combo' && intent.kind !== 'comboPartner') audit.uniteUnplanned += 1;
    if (ok) audit.match += 1;
    else {
      const key = `${intent.kind}→${did.split(':')[0]}`;
      audit.mismatch[key] = (audit.mismatch[key] ?? 0) + 1;
      if (audit.samples.length < 12 || (did.startsWith('skill') && audit.samples.length < 24)) audit.samples.push({ name: e.name, intent: want, did, dist: ctx?.dist });
    }
    return r;
  };
}

// ---- まとめ ----
const stats = [];
let save = createDefaultSave();
const t0 = realNow();
for (let i = 0; i < RUNS; i++) {
  if (!CARRY) save = createDefaultSave();
  else resetRun(save);
  let s;
  try { s = runOnce(save, i); } catch (e) {
    if (!watcher) throw e;
    watcher.crash(e, i + 1);
    if (CARRY) save = createDefaultSave();
    continue;
  }
  stats.push(s);
  process.stdout.write(`\r${i + 1}/${RUNS} 回目 … ${s.outcome === 'clear' ? 'クリア' : s.outcome === 'defeat' ? `敗北（${s.floor}階）` : `時間切れ（${s.floor}階）`}        `);
}
process.stdout.write('\n');
for (const s of stats) if (s.outcome !== 'clear' && s.terrain && TERRAIN_TALLY[s.terrain]) TERRAIN_TALLY[s.terrain].lose += 1;

const num = (xs) => xs.filter((x) => Number.isFinite(x));
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const row = (label, xs, fmt = (v) => v.toFixed(1)) => {
  const v = num(xs);
  return { 項目: label, 平均: fmt(avg(v)), 中央: fmt(med(v)), 最小: fmt(Math.min(...v)), 最大: fmt(Math.max(...v)) };
};
const pct = (n) => `${Math.round((n / Math.max(1, stats.length)) * 100)}%`;
console.log(`\nシミュレーション：${RUNS}回（種 ${SEED}${STAGE ? `・ステージ「${STAGE}」` : ""}${THEME ? `・特別な階「${THEME}」` : ''}・Lv${LEVEL}・もがく ${CPS}回/秒・誘いには「${CHOICE}」${CARRY ? '・成長を持ち越す' : ''}）　${((realNow() - t0) / 1000).toFixed(1)}秒`);
console.log(`クリア ${pct(stats.filter((s) => s.outcome === 'clear').length)}　敗北 ${pct(stats.filter((s) => s.outcome === 'defeat').length)}　時間切れ ${pct(stats.filter((s) => s.outcome === 'timeout').length)}`);
console.table([
  row('到達した階', stats.map((s) => s.floor)),
  row('かかった時間（分）', stats.map((s) => s.sec / 60)),
  row('ターン数', stats.map((s) => s.turns), (v) => v.toFixed(0)),
  row('拘束された回数', stats.map((s) => s.binds)),
  row('トラップを踏んだ回数', stats.map((s) => s.traps)),
  row('抜け出した回数', stats.map((s) => s.escapes)),
  row('絶頂した回数', stats.map((s) => s.climaxes)),
  row('焦らされた回数', stats.map((s) => s.edges)),
  row('組み合わせ技を受けた回数', stats.map((s) => s.combos)),
  row('経験値の濃さ（最大）', stats.map((s) => s.maxDensity), (v) => v.toFixed(0)),
  row('吸われた経験値', stats.map((s) => s.expLost), (v) => v.toFixed(0)),
  row('最高レベル', stats.map((s) => s.peakLevel), (v) => v.toFixed(0)),
  row('選択肢の数', stats.map((s) => s.choices)),
  row('宝箱を開けた数', stats.map((s) => s.chests)),
  row('金の宝箱（レアスキル）', stats.map((s) => s.goldChests)),
  row('持ち帰ったレリック', stats.map((s) => s.relicsEnd)),
  row('レリックの雪辱ポイント', stats.map((s) => s.relicRp + s.rareRp), (v) => v.toFixed(0)),
  row('もらった雪辱ポイント（合計）', stats.map((s) => s.rpGain), (v) => v.toFixed(0)),
  ...(SKILLS ? [row('スキルを使った回数', stats.map((s) => s.skillUses)), row('武器技のレベル（最高）', stats.map((s) => s.techLv))] : [])
]);
if (SKILLS) {
  const top = (o, n = 12) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join('・') || 'なし';
  console.log('使ったスキル：', top(SKILL_TALLY.uses));
  console.log('選んだ技能：', top(SKILL_TALLY.picks));
  console.log('選んだレリック：', top(SKILL_TALLY.relics));
  console.log('選んだレアスキル：', top(SKILL_TALLY.rares));
}
if (AUDIT) {
  console.log(`\n監査（敵の数 ×${CROWD}）：予告どおり ${audit.match} / ${audit.decided}（${(100 * audit.match / Math.max(1, audit.decided)).toFixed(1)}%）・届かず近づいた ${audit.fallbackMove}・予告なしの連携攻撃 ${audit.uniteUnplanned}・連携待ちが動いた ${audit.comboPartnerActed}・同じ敵の番に二度動いた ${audit.doubleAct}・エラー ${audit.errors}`);
  console.log('予告と違った行動：', JSON.stringify(audit.mismatch));
  for (const x of audit.samples) console.log('  例：', JSON.stringify(x));
}
if (Object.keys(TERRAIN_TALLY).length) console.log('街区／出口（着いた回数・そこで負けた回数）：' + Object.entries(TERRAIN_TALLY).sort().map(([k, v]) => k + ' ' + v.reach + '・負け ' + v.lose + '（' + Math.round((100 * v.lose) / Math.max(1, v.reach)) + '%・抜けるまで ' + Math.round(v.turns / Math.max(1, v.reach - v.lose)) + ' ターン）').join('　'));
const causes = {};
for (const s of stats) if (s.defeatBy) causes[s.defeatBy] = (causes[s.defeatBy] ?? 0) + 1;
if (Object.keys(causes).length) {
  console.log('とどめを刺した子');
  console.table(Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ 名前: name, 回数: n })));
}
const kinds = {};
for (const s of stats) for (const [k, n] of Object.entries(s.comboKinds)) kinds[k] = (kinds[k] ?? 0) + n;
if (Object.keys(COMBO_NAMES).length) console.log('組み合わせ技（名前ごと）：', Object.entries(COMBO_NAMES).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n).join('・'));
if (Object.keys(kinds).length) console.log('組み合わせ技の種類：', Object.entries(kinds).map(([k, n]) => `${k} ${n}回`).join('・'));
{
  const total = Object.values(CLIMAX_TALLY.kinds).reduce((a, b) => a + b, 0);
  if (total) {
    const d = [...CLIMAX_TALLY.densities].sort((a, b) => a - b);
    const q = (x) => d[Math.min(d.length - 1, Math.floor(d.length * x))].toFixed(0);
    console.log('絶頂のしかた：', Object.entries(CLIMAX_TALLY.kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join('・'), `／深い絶頂 ${CLIMAX_TALLY.deep} / ${total}／ツリーの段 +${CLIMAX_TALLY.stages}・完全体 ${CLIMAX_TALLY.complete}`);
    console.log(`絶頂した瞬間の濃さ：中央 ${q(0.5)}・上位 25% ${q(0.75)}・上位 10% ${q(0.9)}・最大 ${q(0.999)}`);
  }
}
seGaps?.report();
if (POSES) console.log('女の子の絵が使われた回数：', JSON.stringify(POSE_TALLY));
if (ONLY) {
  console.log('技（名前が出た回数）：', Object.entries(GIRL_TALLY.skills).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join('・'));
  for (const [k, list] of Object.entries(GIRL_TALLY.meters)) console.log(`冒険の終わりの ${k}：平均 ${(list.reduce((a, b) => a + b, 0) / list.length).toFixed(1)}・最大 ${Math.max(...list)}（${list.length} 回）`);
  for (const [t, n] of Object.entries(GIRL_TALLY.notes)) console.log(`${t}：${n} 回`);
}
{
  const VIA = { vessel: '器', trap: '罠', chant: '詠唱', deep: '深い階', cauldron: '大釜', carry: '尾に呑まれて' };
  const seen = stats.filter((s) => s.summons.length);
  const via = {};
  for (const s of stats) for (const x of s.summons) via[x.via] = (via[x.via] ?? 0) + 1;
  console.log(`召喚の子：出た冒険 ${pct(seen.length)}・合わせて ${stats.reduce((n, s) => n + s.summons.length, 0)} 人（${Object.entries(via).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${VIA[k] ?? k} ${n}`).join('・') || 'なし'}）`);
}
if (Object.keys(HUNT_TALLY).length) console.log(`誘惑して狩る：${Object.entries(HUNT_TALLY).map(([k, n]) => `${k} ${n}`).join("・")}`);
if (Object.keys(PLOT_TALLY).length) console.log(`組み合わせの企み：${Object.entries(PLOT_TALLY).map(([k, n]) => `${k} ${n}`).join("・")}`);
if (PERSONA) {
  const { summary, printSummary } = await import('./sim/tally.mjs');
  printSummary(summary(stats));
}
if (PHASES.length) {
  const l = [...PHASES].sort((a, b) => a - b), q = (k) => l[Math.min(l.length - 1, Math.floor(l.length * k))].toFixed(1);
  console.log(`相手の番の長さ（秒。早送りなし）：中央 ${q(0.5)}・上位 10% ${q(0.9)}・上位 1% ${q(0.99)}・最大 ${l.at(-1).toFixed(1)}・10 秒より長い ${((100 * l.filter((v) => v > 10).length) / l.length).toFixed(2)}%（${l.length} 番）`);
}
if (JSON_OUT) {
  fs.writeFileSync(String(JSON_OUT), JSON.stringify(stats, null, 2));
  console.log(`1回ごとの結果：${JSON_OUT}`);
}
if (watcher && watcher.print()) process.exitCode = 1;
