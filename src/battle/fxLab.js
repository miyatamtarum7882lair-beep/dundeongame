// File: src/battle/fxLab.js
// 技の回想（2026-12-18）：金的・もみほぐし・おたま肥大魔法・注射を、ボタンで出して、見た目と音を確かめる。
//   面影の間の「技の水盤」（dungeon/baseMap.js）・回想部屋のカード から始める。回想（main.startRecollection）の中なので、結果は残らない
//   見せる子は主人公のとなりに立ち、ボタンを押すまで動かない（unit.fxLabHold。exploration.actEnemy）
//   状態異常の管理：一時状態（data/conditioning.js の STATUSES）を付ける・外す。ほぐし・おたま・おくすり・堕ちるおくすり・金的の構え・封印・なめられ・女の子ごとのたまるもの も外せる
//   操作の画面は ui/fxLabPanel.js。ここは、画面を持たない手続きだけ（tools/test-fx-lab.mjs で確かめる）
import { KICKERS, KICK_TYPES } from '../data/kickLines.js';
import { KNEADERS } from '../data/kneadLines.js';
import { OTAMA_CASTERS } from '../data/otamaLines.js';
import { STATUSES } from '../data/conditioning.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { ownedHeroNodes } from './combatSpill.js';
import { autoBuyHeroWeb } from './heroWeb.js';
import { CORRUPTION, fallLevelOf, shiftCorruption } from '../data/corruption.js';

const DOSE = 'nurseImp.dose';
const has = (id) => Boolean(ENEMIES_BY_ID[id]);

/** 技の種類（見せる子・出し方） */
export const FX_LAB_KINDS = [
  {
    id: 'kick', name: '金的', girls: Object.keys(KICKERS).filter(has),
    note: '「構えだけ」→ となりから離れて →「蹴る」で、空振りも見られる',
    actions: (girl) => [
      ...Object.entries(KICK_TYPES).map(([t, d]) => ({ id: `kick:${t}`, label: `${d.name}`, hint: '構えて、すぐ蹴る' })),
      { id: 'windup', label: '構えだけ', hint: '足もとに印（種類は上で最後に選んだもの）' },
      { id: 'resolve', label: '蹴る', hint: '構えのあと。となりにいれば当たり、離れていれば空振り' }
    ]
  },
  {
    id: 'knead', name: 'もみほぐし', girls: Object.keys(KNEADERS).filter(has),
    note: '重ねると強く（最大 3）。ターンを進めると、もみもみの拍が出る',
    actions: (girl) => [
      ...(KNEADERS[girl] === 'foot' ? [{ id: 'knead:foot', label: '足裏ふみふみ' }] : [{ id: 'knead:squeeze', label: '両側から、ぎゅーっ' }, { id: 'knead:rub', label: 'もみもみ' }]),
      { id: 'kneadTick', label: '1 ターンぶん', hint: 'ターンの終わりのもみもみ（ほぐされているとき）' },
      { id: 'kneadEnd', label: 'ほぐしを終える' }
    ]
  },
  {
    id: 'otama', name: 'おたま肥大魔法', tab: 'おたま肥大', girls: Object.keys(OTAMA_CASTERS).filter(has),
    note: '唱えるたびに 1 段ふくらむ（最大 3）。歩くと、玉がこすれる',
    actions: () => [
      { id: 'otamaCast', label: '唱える（+1 段）' },
      { id: 'otamaRub', label: '1 歩ぶん、こすれる' },
      { id: 'otamaClear', label: 'とく' }
    ]
  },
  {
    id: 'syringe', name: '注射', girls: ['nurseImp'].filter(has),
    note: 'ウェブへの注射は 3 本まで。次の絶頂で使いきる',
    actions: () => [
      { id: 'doseWeb', label: 'ウェブに注射（+1）' },
      { id: 'doseFall', label: '堕ちるおくすり' },
      { id: 'doseSpent', label: '使いきる（果てたとき）' },
      { id: 'doseClear', label: '消す' }
    ]
  }
];

export const fxLabKind = (id) => FX_LAB_KINDS.find((k) => k.id === id) ?? FX_LAB_KINDS[0];

/** 見やすく（回想を始めた直後。結果は残らない）：こぼれる経験値とウェブのノードがあるように、Lv と勇者のウェブを少し足す */
export const FX_LAB_MIN_LEVEL = 30;
export const FX_LAB_MIN_NODES = 12;
export function fxLabBoost(save) {
  const hs = save.currentRun.hero;
  if ((hs.level ?? 1) < FX_LAB_MIN_LEVEL) { hs.level = FX_LAB_MIN_LEVEL; hs.exp = 0; }
  const p = save.persistent;
  for (let i = 0; i < 60 && ownedHeroNodes(p).length < FX_LAB_MIN_NODES; i++) {
    p.rp = (p.rp ?? 0) + 40;
    autoBuyHeroWeb(p, { center: false });
  }
}

/** 見せる子を、主人公のとなりに立たせる（いなければ出す。ちがう子なら入れ替える）。立たせた子を返す */
export function fxLabGirl(exp, speciesId, level = null) {
  const hero = exp.hero;
  const cur = exp.units.find((u) => u.kind === 'enemy' && u.fxLabHold && u.hp > 0) ?? null;
  if (cur && cur.speciesId === speciesId) return cur;
  // 主人公の右（ふさがっていれば、まわりの空いた所）
  const free = (x, y) => exp.map?.isWalkable?.(x, y) !== false && !exp.units.some((u) => u !== cur && u.hp > 0 && u.tx === x && u.ty === y && u.kind !== 'prop');
  const spots = cur ? [[cur.tx, cur.ty]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => [hero.tx + dx, hero.ty + dy]);
  const [x, y] = spots.find(([sx, sy]) => cur || free(sx, sy)) ?? [hero.tx + 1, hero.ty];
  const e = exp.spawnEnemy(speciesId, x, y, level ?? Math.max(1, exp.save.currentRun?.hero?.level ?? 1));   // 先に出してから、前の子を下げる（模擬戦の「全員倒した」にしない）
  if (!e) return cur;
  if (cur) exp.removeUnit(cur);
  e.fxLabHold = true;
  e.noticed = true;
  e.fromX = e.tx;
  e.fromY = e.ty;
  e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
  exp.refresh?.();
  return e;
}

/**
 * 技を出す。actionId は FX_LAB_KINDS の actions の id。返り値：ログに出す一言
 *   lab：{ kickType }（構えだけ のときの種類を覚えておく）
 */
export function fxLabRun(combat, girl, actionId, lab = {}) {
  if (!girl) return '見せる子がいない';
  const [act, arg] = actionId.split(':');
  const run = combat.save.currentRun;
  switch (act) {
    case 'kick': {
      lab.kickType = arg;
      combat.kickWindup(girl, arg);
      combat.later(1.1, () => { if (girl.kickReady != null && combat.exp.units.includes(girl)) combat.kickResolve(girl); });
      return `金的「${KICK_TYPES[arg]?.name ?? arg}」`;
    }
    case 'windup':
      combat.kickWindup(girl, lab.kickType ?? 'up');
      return `構えた（${KICK_TYPES[lab.kickType ?? 'up'].name}）`;
    case 'resolve':
      if (girl.kickReady == null) return 'まだ構えていない（先に「構えだけ」）';
      combat.kickResolve(girl);
      return '蹴った';
    case 'knead':
      combat.kneadStart(girl, arg);
      return `もみほぐし ×${combat.knead?.stacks ?? 1}`;
    case 'kneadTick':
      if (!combat.kneadOn()) return 'ほぐされていない';
      combat.kneadTurn();
      return combat.kneadOn() ? `もみもみ（のこり ${combat.knead.turns} ターン）` : 'ほぐしが終わった';
    case 'kneadEnd':
      if (combat.knead) combat.emit('kneadEnd', {});
      combat.knead = null;
      return 'ほぐしを終えた';
    case 'otamaCast':
      combat.otamaCast(girl);
      return `おたま肥大 ×${combat.otamaStacks()}`;
    case 'otamaRub':
      if (!combat.otamaOn()) return 'ふくらんでいない（先に「唱える」）';
      combat.otamaStep();
      return 'すりっ……';
    case 'otamaClear':
      combat.otamaClear();
      combat.emit('log', 'girlNote', { text: 'おたま肥大の魔法が、とけた……（玉が、もとの大きさに）' });
      return 'とけた';
    case 'doseWeb':
      combat.doseAdd(girl, 1);
      return `おくすり ${combat.eastDose()}`;
    case 'doseFall': {   // 2026-12-18：堕ち度が上がる。いっぱいなら、ハートが肥大する
      const before = fallLevelOf(combat.p);
      combat.fallBoostStart(girl);
      const now = fallLevelOf(combat.p);
      return now > before ? `堕ち度 ${before} → ${now}` : `堕ち度はいっぱい……ハートが肥大 ×${combat.fallSwell?.() ?? 0}`;
    }
    case 'doseSpent':
      if (!combat.eastDose()) return 'おくすりが入っていない';
      combat.doseSpent();
      return '使いきった';
    case 'doseClear':
      combat.setMeter(DOSE, 0);
      run.nurseFallUntil = null;
      run.nurseFallSwell = 0;
      combat.emit('syringe', { clear: true });
      return '注射を消した';
    default:
      return '';
  }
}

// ================= 状態異常の管理 =================
/** いまかかっているもの（一時状態・技の状態・女の子ごとのたまるもの）。{ id, label, detail, color, group } */
export function fxLabStates(combat) {
  const rows = [];
  const run = combat.save.currentRun;
  const turn = combat.exp?.turnCount ?? 0;
  if (combat.kneadOn?.()) rows.push({ id: 'fx:knead', group: '技', label: `もみほぐし ×${combat.knead.stacks}`, detail: `${combat.knead.turns}ターン・${{ squeeze: 'ぎゅーっ', rub: 'もみもみ', foot: '足裏' }[combat.knead.style] ?? ''}`, color: combat.knead.color });
  if (combat.otamaOn?.()) rows.push({ id: 'fx:otama', group: '技', label: `おたま肥大 ×${run.otama.stacks}`, detail: `${run.otama.turns}ターン`, color: run.otama.color });
  const dose = combat.eastDose?.() ?? 0;
  if (dose > 0) rows.push({ id: 'fx:dose', group: '技', label: `ウェブのおくすり ${dose}`, detail: `次の絶頂でノード +${dose}`, color: '#e060d0' });
  if (combat.fallBoostOn?.()) rows.push({ id: 'fx:fall', group: '技', label: '堕ちるおくすり', detail: `${run.nurseFallUntil - turn + 1}ターン${run.nurseFallSwell ? `・肥大 ×${run.nurseFallSwell}` : ''}`, color: '#c2006b' });
  for (const u of combat.kickReadyUnits?.() ?? []) rows.push({ id: `fx:kick:${u.id}`, group: '技', label: `金的の構え（${u.name}）`, detail: KICK_TYPES[u.kickType]?.name ?? '', color: '#ff6fb5' });
  for (const r of combat.conditions?.entries?.() ?? []) {
    const group = r.id.startsWith('girl:') ? '女の子' : r.id.startsWith('cond:') ? '蓄積' : '状態';
    rows.push({ id: r.id, group, label: r.label, detail: r.detail ?? '', color: r.color });
  }
  return rows;
}

/** ひとつ外す */
export function fxLabRemove(combat, id) {
  const run = combat.save.currentRun;
  if (id === 'fx:knead') return fxLabRun(combat, {}, 'kneadEnd');
  if (id === 'fx:otama') { combat.otamaClear(); return 'おたま肥大をといた'; }
  if (id === 'fx:dose') { combat.doseSpent(); return 'おくすりを消した'; }
  if (id === 'fx:fall') { run.nurseFallUntil = null; run.nurseFallSwell = 0; combat.emit('syringe', { target: 'fall', end: true }); return '堕ちるおくすりを消した'; }
  if (id.startsWith('fx:kick:')) {
    const u = combat.exp.units.find((x) => String(x.id) === id.slice(8));
    if (u) combat.kickCancel(u);
    return '構えをやめさせた';
  }
  if (id === 'seal') { run.heroSeal = null; return '封印をといた'; }
  if (id === 'mockTurns') { combat.conditions.run.mockTurns = 0; return 'なめられを消した'; }
  if (id.startsWith('girl:')) { delete run.girlMeters?.[id.slice(5)]; return '消した'; }
  if (id.startsWith('cond:')) { delete combat.conditions.run.gauges?.[id.slice(5)]; return '消した'; }
  if (STATUSES[id]) {
    combat.conditions.consume(id);
    if (combat.conditions.run.grace) delete combat.conditions.run.grace[id];
    if (id === 'charmed') combat.stunTurns = 0;
    return `${STATUSES[id].name}を外した`;
  }
  return '';
}

/** 一時状態を付ける（解けたあとの猶予も消して、すぐ付くように） */
export function fxLabAddStatus(combat, id, turns, girl = null) {
  if (!STATUSES[id]) return '';
  turns = Math.max(1, Math.min(99, Math.round(Number(turns) || 1)));
  delete combat.conditions.run.grace?.[id];
  combat.conditions.consume(id);   // 付け直し（ターン数を、選んだ数に）
  combat.handleEvents(combat.conditions.addStatus(id, turns), girl, null);
  return combat.conditions.has(id) ? `${STATUSES[id].name}（${turns}ターン）` : `${STATUSES[id].name}は付かなかった（スキル・ウェブで守られている）`;
}

/** ぜんぶ外す（濃さ・我慢はそのまま） */
export function fxLabClearAll(combat) {
  for (const r of fxLabStates(combat)) fxLabRemove(combat, r.id);
  combat.conditions.run.grace = {};
  return 'ぜんぶ外した';
}

/** 一時状態の一覧（付けるときの選択肢） */
export const FX_LAB_STATUSES = Object.entries(STATUSES).map(([id, d]) => ({ id, name: d.name, color: d.color }));

/** 堕ち度を決める（0〜CORRUPTION.max。技の回想：注射で満ちる・肥大するのを見るため。2026-12-18） */
export function fxLabSetFall(combat, level) {
  const now = fallLevelOf(combat.p);
  shiftCorruption(combat.p, Math.max(0, Math.min(CORRUPTION.max, level)) - now);
  combat.emit('persist');
  return `堕ち度を ${fallLevelOf(combat.p)} に`;
}
