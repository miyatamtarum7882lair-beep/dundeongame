// File: tools/check-all-enemies.mjs
// 全キャラの点検：データのつじつまと、その子だけが出る冒険を自動で遊ばせたときの不具合を洗い出す。
//   node tools/check-all-enemies.mjs                 … 静的な点検 ＋ 全種族を 1 回ずつ遊ばせる
//   node tools/check-all-enemies.mjs --static        … 静的な点検だけ
//   node tools/check-all-enemies.mjs --only kitten,tia --minutes 6 --part 0/3
//   遊ばせる点検で見るもの：例外・console.error・主人公や女の子が壁の中／同じマスに重なる・MP や HP が数でない／範囲外・
//                           ターンが進まなくなる・看板の攻めを一度も使わない
import { B } from '../src/data/balance.js';
import { ENEMIES } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { STATUSES, CONDITIONS } from '../src/data/conditioning.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';
import { ENEMY_HINTS } from '../src/data/enemyHints.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { AWAKENINGS } from '../src/data/awakenings.js';
import { STRIKE_PATTERNS } from '../src/data/signatures.js';
import { SIG_ROSTER } from '../src/data/skillsSignature.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); if (i < 0) return def; const v = args[i + 1]; return v === undefined || v.startsWith('--') ? true : v; };
const STATIC_ONLY = Boolean(opt('static', false));
const ONLY = opt('only', null);
const MINUTES = Number(opt('minutes', 5));
const PART = opt('part', null);   // 'i/n'
const SEED = Number(opt('seed', 3));

const problems = [];
const bad = (who, what) => problems.push(`${who}: ${what}`);

// ================= 静的な点検 =================
const SHAPES = new Set(['blast', 'ring', 'scatter', 'checker', 'column', 'line', 'cone']);
const SIG_KINDS = new Set(['strike', 'terrain', 'push', 'dark', 'declare', 'present']);
const OTHER_KINDS = new Set(['barrier', 'decoy', 'zone', 'trap', 'missile', 'silence', 'swapHero', 'twinSwap', 'ribbon', 'shield', 'sealRelic', 'status', 'hop',
  'leash', 'buzz', 'smoke', 'wager', 'steal', 'overtime', 'pointSeal', 'foxTrick', 'quiz', 'confess', 'kneel', 'tab', 'drowsy', 'command', 'serve']);
const ATTRS = new Set(['mouth', 'bust', 'hip', 'foot', 'hand', 'all']);
const seOk = (id) => !id || id === '$skill' || Boolean(SE_TABLE[id]);

function checkStatus(who, st) {
  if (st && !STATUSES[st.id]) bad(who, `状態 ${st.id} が無い`);
}
function checkSetup(who, s) {
  if (!SIG_KINDS.has(s.kind) && !OTHER_KINDS.has(s.kind)) bad(who, `仕掛けの種類 ${s.kind} を扱う所が無い`);
  if (!SIG_KINDS.has(s.kind)) return;
  if (s.kind === 'strike' && s.pattern && !STRIKE_PATTERNS[s.pattern]) bad(who, `予告の型 ${s.pattern} が無い`);
  if (s.kind === 'terrain' && !B.signature.terrain[s.terrain]) bad(who, `地形 ${s.terrain} が無い`);
  if (s.charm && !B.signature.charm[s.charm]) bad(who, `チャームポイント ${s.charm} の余韻が無い`);
  if (s.area && !SHAPES.has(s.area.shape)) bad(who, `範囲の形 ${s.area.shape} が無い`);
  if (s.attr && !ATTRS.has(s.attr)) bad(who, `部位 ${s.attr} が無い`);
  checkStatus(who, s.status);
  if (s.awake) {
    for (const k of Object.keys(s.awake)) if (!(k in s) && !['status', 'pinTurns', 'turns', 'hp', 'n', 'r', 'area', 'temptChance', 'resistNeed', 'count', 'bounces', 'len', 'waves', 'holes', 'delay', 'wallPin', 'wallMpRate', 'mpRate'].includes(k)) bad(who, `awake.${k} は使われない`);
    if (s.awake.status) checkStatus(who, s.awake.status);
  }
}
function checkSkill(sp, id, role) {
  const who = `${sp}/${id}（${role}）`;
  const d = SKILL_DEFS[id];
  if (!d) return bad(who, '技の定義が無い');
  if (!B.skills[id]) bad(who, '技の数値が無い');
  if (!DEFEAT_SKILLS[id]?.name) bad(who, '技の名前が無い');
  if (!seOk(d.se)) bad(who, `SE ${d.se} が無い`);
  if (!seOk(d.windupSe)) bad(who, `構えの SE ${d.windupSe} が無い`);
  checkStatus(who, d.status);
  if (d.cond && !CONDITIONS[d.cond.id]) bad(who, `蓄積デバフ ${d.cond.id} が無い`);
  if (d.area && !SHAPES.has(d.area.shape)) bad(who, `範囲の形 ${d.area.shape} が無い`);
  if (d.setup) for (const s of [d.setup].flat()) checkSetup(who, s);
  if (d.setup && (B.skills[id]?.range ?? 0) < 1) bad(who, '仕掛けの技の届く距離が 0');
}

for (const e of ENEMIES) {
  const sp = e.id;
  if (e.normalSkill) checkSkill(sp, e.normalSkill, '通常');
  for (const id of e.bindSkills ?? []) checkSkill(sp, id, '拘束');
  for (const id of e.skills ?? []) checkSkill(sp, id, '必殺技');
  if (e.advancedSkill) checkSkill(sp, e.advancedSkill, '上位技');
  if (!e.npcOnly && !ENEMY_HINTS[sp]) bad(sp, 'ヒントが無い');
  // 必殺技（自分から食らいに行く技）に使える、当てる技が 1 つはある
  if (!e.npcOnly && !(e.skills ?? []).some((id) => SKILL_DEFS[id]?.category === 'special' && !SKILL_DEFS[id]?.setup && !SKILL_DEFS[id]?.timed) && SIG_ROSTER[sp]) bad(sp, '当てる必殺技が無い（必殺技の誘いが出ない）');
}

// 看板の攻め：台詞・目覚めの条件が、その子の技で満たせるか
const FEAT_FROM = {
  strike: (ss, f) => ss.some((s) => s.kind === 'strike' && (!f.pattern || (s.pattern ?? 'area') === f.pattern)),
  charm: (ss, f) => ss.some((s) => (s.charm === f.pattern) || (s.kind === 'strike' && s.pattern === 'charm' && (s.charm ?? f.pattern) === f.pattern)),
  sofa: (ss) => ss.some((s) => s.kind === 'terrain' && s.terrain === 'sofa'),
  scentTempt: (ss) => ss.some((s) => s.kind === 'terrain' && s.terrain === 'scent'),
  wallSlam: (ss) => ss.some((s) => s.kind === 'push' && !s.pull),
  slide: (ss) => ss.some((s) => s.kind === 'terrain' && s.terrain === 'slick'),
  presentTouch: (ss) => ss.some((s) => s.kind === 'present'),
  declareFire: (ss) => ss.some((s) => s.kind === 'declare')
};
for (const [sp, ids] of Object.entries(SIG_ROSTER)) {
  const e = ENEMIES.find((x) => x.id === sp);
  if (!e) { bad(sp, 'SIG_ROSTER の子がいない'); continue; }
  if (JSON.stringify(e.skills) !== JSON.stringify(ids)) bad(sp, '必殺技が SIG_ROSTER と違う');
  const sig = ids.filter((id) => SKILL_DEFS[id]?.setup);
  if (sig.length !== 1) bad(sp, `看板の攻めが ${sig.length} 個`);
  const ss = sig.flatMap((id) => [SKILL_DEFS[id].setup].flat());
  for (const id of sig) if (!ENEMY_DIALOGUE[sp]?.skillLines?.[id]?.use?.length) bad(sp, `${id} の台詞が無い`);
  if (e.choiceSkill && !SKILL_DEFS[e.choiceSkill]?.setup && ENEMY_DIALOGUE[sp]?.choice?.skillId !== e.choiceSkill) bad(sp, '選択肢の台詞の技が違う');
  if (e.choiceSkill && SKILL_DEFS[e.choiceSkill]?.setup) bad(sp, '選択肢の技が仕掛けの技になっている');
  const a = AWAKENINGS[`sig_${sp}`];
  if (!a) { bad(sp, '目覚めの条件が無い'); continue; }
  const f = a.feat;
  if (!FEAT_FROM[f.kind]) bad(sp, `目覚めの条件の種類 ${f.kind} を数える所が無い`);
  else if (!FEAT_FROM[f.kind](ss, f)) bad(sp, `目覚めの条件（${f.kind}${f.pattern ? ':' + f.pattern : ''}）が、その子の看板の攻めでは満たせない`);
  if (!(f.need >= 1)) bad(sp, '目覚めに要る回数がおかしい');
}
for (const [id, a] of Object.entries(AWAKENINGS)) if (!ENEMIES.find((x) => x.id === a.enemy)) bad(id, `目覚めの子 ${a.enemy} がいない`);

console.log(`静的な点検：${problems.length ? problems.length + ' 件' : '問題なし'}`);
for (const p of problems) console.log('  ✗ ' + p);
if (STATIC_ONLY) process.exit(problems.length ? 1 : 0);

// ================= 遊ばせる点検 =================
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const DT = 1 / 20;

// 道さがし（tools/simulate.mjs と同じ。角は切らない）
function nextStep(exp, goal, throughEnemies = false) {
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
        const k = ny * W + nx;
        if (prev.has(k)) continue;
        if (fakes.has(k) && k !== target) continue;   // 夢魔の寝室：偽の出口は避けて通る（出口が灯る前の「出口」は、みな偽物）
        const occ = exp.unitAt(nx, ny);
        if (occ && occ.kind !== 'ally' && !(throughEnemies && occ.kind === 'enemy') && k !== target) continue;   // 仲間とは入れ替われる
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

function runSpecies(sp) {
  const issues = new Set();
  const save = createDefaultSave();
  const weights = {};
  for (const id of B.dungeon.enemySpecies) weights[id] = id === sp ? 1 : 0;
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), enemySpawnWeights: weights };
  save.currentRun.seed = (Math.random() * 0xffffffff) >>> 0;
  save.currentRun.floor = 1;
  save.currentRun.hero = newRunHero(save.persistent, B.battle.levelUp, 5000);
  save.currentRun.hero.hp = save.currentRun.hero.maxHp;
  save.currentRun.hero.mp = save.currentRun.hero.maxMp;
  const errs = [];
  const origErr = console.error;
  const origWarn = console.warn;
  console.error = (...a) => errs.push(a.map(String).join(' ').slice(0, 200));
  console.warn = (...a) => { const t = a.map(String).join(' '); if (/fail|error/i.test(t)) errs.push(t.slice(0, 200)); };
  const used = { sig: 0, gimmickFailed: 0, feats: 0 };
  let exp;
  try {
    exp = new Exploration(B, save);
    const c = exp.combat;
    c.stage.live = () => true;
    const timers = [];
    c.on('later', ({ sec, fn }) => timers.push({ t: sec, fn }));
    const sigIds = new Set((SIG_ROSTER[sp] ?? []).filter((id) => SKILL_DEFS[id]?.setup).map((id) => DEFEAT_SKILLS[id]?.name));
    const recent = [];
    c.on('log', (kind, p) => {
      recent.push(kind); if (recent.length > 10) recent.shift();
      if (kind === 'gimmickSet' && sigIds.has(String(p?.skill).replace(/・改$/, ''))) used.sig += 1;   // 進化すると「・改」が付く
      if (kind === 'gimmickFailed' && sigIds.has(String(p?.skill).replace(/・改$/, ''))) used.gimmickFailed += 1;
      if (kind === 'sigFeat') used.feats += 1;
    });
    let ended = false;
    exp.on('dungeonClear', () => { ended = true; });
    exp.on('runReset', () => { ended = true; });
    exp.on('detour', ({ options }) => exp.resolveDetour(options[0]));
    exp.startFloor(1);
    const input = { heldCodes: new Set(), pointer: {}, isDown: () => false, drain: () => [], drainRaw: () => [] };
    let sec = 0;
    let lastTurn = 0;
    let lastTurnSec = 0;
    let clicks = 0;
    let tried = -1;
    let moveTurn = -1;
    let moveTries = 0;
    while (!ended && sec < MINUTES * 60) {
      sec += DT;
      for (const tm of timers.splice(0)) { tm.t -= DT; if (tm.t <= 0) tm.fn(); else timers.push(tm); }
      if (c.bound) {
        c.selfPress.update(DT, false);
        c.boundUpdate(DT);
        if (!c.climax.isClimax()) { clicks += 5 * DT; while (clicks >= 1) { clicks -= 1; c.struggle(); if (!c.bound) break; } }
      }
      c.climax.update(DT);
      c.encoreUpdate(DT);
      if (c.encore) c.answerEncore('refuse');
      if (c.defeated && !exp.defeatSeq) exp.handleDefeat();
      c.bonds.update(DT);
      c.adventurerUpdate(DT);
      c.densityDecay(DT);
      c.flashback.update(DT);
      if (c.choice && !c.choice.prelude) c.resolveChoice('resist');
      c.director.update(DT);
      c.stage.update(DT);
      exp.updatePhase();
      const canAct = !c.bound && !c.climax.isClimax() && !c.choice && !c.encore && !exp.phaseBusy();
      if (canAct && exp.busySec <= 0 && !exp.buffer && !exp.travel) {
        const h = exp.hero;
        moveTries = moveTurn === exp.turnCount ? moveTries + 1 : 0;
        moveTurn = exp.turnCount;
        if (moveTries > 3) exp.buffer = { kind: 'wait', age: 0 };   // 歩けない（影縫い・点穴など）：待つ
        else if (exp.onStairs) exp.buffer = { kind: 'interact', age: 0 };
        else {
          const near = exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && Math.max(Math.abs(u.tx - h.tx), Math.abs(u.ty - h.ty)) === 1);
          const stuck = tried === exp.turnCount;
          if (near && !stuck) { tried = exp.turnCount; exp.buffer = { kind: 'move', dx: near.tx - h.tx, dy: near.ty - h.ty, shift: false, age: B.explore.diagonalGraceSec }; }
          else {
            let goal = exp.map.stairs;
            if (exp.dream && !exp.dream.exit) { const w = (exp.specialTiles ?? []).filter((t) => t.kind === 'wake'); if (w[0]) goal = w[0]; }
            const st = goal ? (nextStep(exp, goal) ?? (stuck ? null : nextStep(exp, goal, true))) : null;
            if (st && (st.dx || st.dy)) { if (exp.unitAt(h.tx + st.dx, h.ty + st.dy)?.kind === 'enemy') tried = exp.turnCount; exp.buffer = { kind: 'move', dx: st.dx, dy: st.dy, shift: false, age: B.explore.diagonalGraceSec }; }
            else exp.buffer = { kind: 'wait', age: 0 };
          }
        }
      }
      exp.update(DT, input, canAct);
      // ---- 見張り ----
      const hs = c.hs;
      if (!Number.isFinite(hs.mp) || !Number.isFinite(hs.hp)) issues.add('MP/HP が数でない');
      if (hs.mp < -1 || hs.mp > hs.maxMp + 1) issues.add(`MP が範囲外（${hs.mp}/${hs.maxMp}）`);
      const h = exp.hero;
      if (exp.map && !exp.base) {
        if (!exp.map.isWalkable(h.tx, h.ty)) issues.add(`主人公が壁の中（${h.tx},${h.ty}）`);
        const at = new Map();
        for (const u of exp.units) {
          if (u.hp <= 0 && u.kind === 'enemy') continue;
          if (!Number.isFinite(u.tx) || !Number.isFinite(u.ty)) { issues.add(`${u.kind} の位置が数でない`); continue; }
          if (u.kind === 'enemy' && !exp.map.isWalkable(u.tx, u.ty) && !u.caged) issues.add(`${u.name} が壁の中`);
          if (u.kind === 'enemy' && !Number.isFinite(u.hp)) issues.add(`${u.name} の HP が数でない`);
          const k = u.tx + ',' + u.ty;
          if (at.has(k) && !c.bound && !u.bonding && !at.get(k).bonding && u.kind !== 'npc' && at.get(k).kind !== 'npc') issues.add(`${at.get(k).kind}:${at.get(k).name} と ${u.kind}:${u.name} が同じマス（直前：${recent.join(',')}）`);
          at.set(k, u);
        }
        for (const k of exp.strikes ?? []) if (k.tiles.some((t) => !Number.isFinite(t.x) || !Number.isFinite(t.y)) || !Number.isFinite(k.delay)) issues.add('予告のマスが数でない');
        if ((exp.strikes ?? []).some((k) => k.delay > 9)) issues.add('予告がいつまでも弾けない');
      }
      if (exp.turnCount !== lastTurn) { lastTurn = exp.turnCount; lastTurnSec = sec; }
      else if (sec - lastTurnSec > 45 && !c.bound && !c.climax.isClimax()) { issues.add(`ターンが進まない（${exp.turnCount} ターン目・敵の番=${Boolean(exp.enemyPhase)}・演出=${c.director.busy()}・busy=${exp.busySec?.toFixed?.(2)}・phaseBusy=${exp.phaseBusy()}・buffer=${JSON.stringify(exp.buffer)}・travel=${Boolean(exp.travel)}・choice=${Boolean(c.choice)}・encore=${Boolean(c.encore)}・climax=${c.climax.isClimax()}・defeat=${Boolean(exp.defeatSeq)}・solo=${Boolean(c.solo)}・stun=${c.stunTurns}・lock=${exp.turnLockSec}・主人公=${exp.hero.tx},${exp.hero.ty}・階段=${JSON.stringify(exp.map.stairs)}・道=${JSON.stringify(exp.map.stairs ? nextStep(exp, exp.map.stairs) : null)}・道(敵ごし)=${JSON.stringify(exp.map.stairs ? nextStep(exp, exp.map.stairs, true) : null)}・結界=${(exp.barriers ?? []).length}・直前：${recent.join(',')}）`); break; }
    }
    if (SIG_ROSTER[sp] && used.sig === 0) issues.add('看板の攻めを一度も使わなかった');
    if (used.gimmickFailed > used.sig && used.gimmickFailed > 2) issues.add(`看板の攻めの失敗が多い（成功 ${used.sig}・失敗 ${used.gimmickFailed}）`);
    return { sp, issues: [...issues], errs: [...new Set(errs)].slice(0, 4), turns: exp.turnCount, used };
  } catch (err) {
    return { sp, issues: [...issues, `例外：${err.stack?.split('\n').slice(0, 3).join(' / ')}`], errs, turns: exp?.turnCount ?? 0, used };
  } finally {
    console.error = origErr;
    console.warn = origWarn;
  }
}

let list = ENEMIES.filter((e) => !e.npcOnly).map((e) => e.id);
if (ONLY) list = String(ONLY).split(',');
if (PART) { const [i, n] = String(PART).split('/').map(Number); list = list.filter((_, k) => k % n === i); }
Math.random = mulberry32(SEED);
let ng = 0;
for (const sp of list) {
  const r = runSpecies(sp);
  const name = ENEMIES.find((e) => e.id === sp)?.name ?? sp;
  const flag = r.issues.length || r.errs.length;
  if (flag) ng += 1;
  console.log(`${flag ? '✗' : '○'} ${sp}（${name}）${r.turns} ターン・看板 ${r.used.sig} 回・目覚め進行 ${r.used.feats}${flag ? '' : ''}`);
  for (const i of r.issues) console.log('    - ' + i);
  for (const e of r.errs) console.log('    ! ' + e);
}
console.log(`遊ばせる点検：${list.length} 種族中 ${ng} 種族に気になる点`);
