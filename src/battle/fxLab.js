// File: src/battle/fxLab.js
// 技の回想（2026-12-18）：金的・もみほぐし・おたま肥大魔法・注射を、ボタンで出して、見た目と音を確かめる。
//   2026-12-18 追加：特有の演出を ぜんぶ。触手のドレイン・必殺ゲージ吸い・先っぽカリカリ・指わっか・おあずけの札（鈴の札）・
//     道具と魔法の技（分身・小さくする・鎖・鞭・写真。data/strikeFx.js の SKILL_OWN）・搾り取り（耐性・攻撃力）・ウェブを奪われる・
//     吐息とキスマーク・丸呑み（冒険者）・どの子の技でも（その子の本物の技を、選択肢なし・必ず当たる形で）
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
import { TENTACLE_OF, tentacleOf } from '../data/tentacles.js';
import { SKILL_OWN } from '../data/strikeFx.js';
import { SKILL_DEFS } from '../data/skills.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_STAGES } from '../data/skillStages.js';
import { ADVENTURERS, pickAdventurer } from '../data/adventurers.js';
import { heroWebView } from './heroWeb.js';

const DOSE = 'nurseImp.dose';
const has = (id) => Boolean(ENEMIES_BY_ID[id]);

/** その子の技（ふつう・技・拘束・育った技・誘いの技。重ならないように） */
export function fxLabSkillsOf(id) {
  const e = ENEMIES_BY_ID[id];
  if (!e) return [];
  return [...new Set([e.normalSkill, ...(e.skills ?? []), ...(e.bindSkills ?? []), e.advancedSkill, e.choiceSkill].filter((s) => s && SKILL_DEFS[s]))];
}
const skillName = (s) => DEFEAT_SKILLS[s]?.name ?? SKILL_STAGES[s]?.name ?? s;
/** 技そのものの演出の型の名前（data/strikeFx.js の SKILL_OWN） */
export const OWN_NAMES = { inject: '注射', injectFall: '堕ちるおくすり', clone: '分身', seal: '札', peel: '札はがし', shrink: '小さくする魔法', scratch: 'カリカリ', ring: '指わっか', tether: '鎖・糸', whip: '鞭', camera: '写真' };
const ownSkillsOf = (id) => fxLabSkillsOf(id).filter((s) => SKILL_OWN[s]);
const ownLabel = (s) => { const n = skillName(s); const t = OWN_NAMES[SKILL_OWN[s]] ?? SKILL_OWN[s]; return n.includes(t) ? n : `${n}（${t}）`; };
const skillAct = (s) => ({ id: `skill:${s}`, label: SKILL_OWN[s] ? ownLabel(s) : skillName(s), hint: SKILL_DEFS[s]?.category === 'bind' ? '拘束の技（「拘束をとく」で終わる）' : '' });
/** 技を持つ子 ぜんぶ（図鑑の順） */
const ALL_GIRLS = Object.keys(ENEMIES_BY_ID).filter((id) => fxLabSkillsOf(id).length);
/** 必殺ゲージに吸いつく子（口の子。combatFinSuck.finSucker） */
const MOUTH_GIRLS = ALL_GIRLS.filter((id) => ENEMIES_BY_ID[id].attr === 'mouth');

/** 技の種類（見せる子・出し方） */
export const FX_LAB_KINDS = [
  {
    id: 'kick', name: '金的', girls: Object.keys(KICKERS).filter(has),
    note: '「構えだけ」→ となりから離れて →「蹴る」で、空振りも見られる',
    actions: (girl) => [
      ...Object.entries(KICK_TYPES).map(([t, d]) => ({ id: `kick:${t}`, label: `${d.name}`, hint: '構えて、すぐ蹴る' })),
      { id: 'windup', label: '構えだけ', hint: '足もとに印（種類は上で最後に選んだもの）' },
      { id: 'resolve', label: '蹴る', hint: '構えのあと。となりにいれば当たり、離れていれば空振り' },
      { id: 'kickAche', label: '1 歩ぶん、じんじん', hint: '当たったあと、歩くたびに濃くなる（2026-12-18）' }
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
  },
  {
    id: 'tentacle', name: '触手のドレイン', tab: '触手', girls: Object.keys(TENTACLE_OF).filter(has),
    note: '狙う → 吸いつく → ひと吸い（3 回で吸いきる）。レベルのオーブはレベルが、ウェブのオーブは次に果てたときのノードが吸われる',
    actions: () => [
      { id: 'tent:level', label: 'レベルのオーブを狙う', hint: '魔法陣が開く' },
      { id: 'tent:web', label: 'ウェブのオーブを狙う' },
      { id: 'tentLatch', label: '吸いつく', hint: '狙っていなければ、レベルのオーブに' },
      { id: 'tentPulse', label: 'ひと吸い' },
      { id: 'tentEnd:done', label: '吸いきって離れる' },
      { id: 'tentEnd:escape', label: '外れる（離れた）' },
      { id: 'tentEnd:whiff', label: '届かない（狙いだけ）' }
    ]
  },
  {
    id: 'finSuck', name: '必殺ゲージ吸い', tab: 'ゲージ吸い', girls: MOUTH_GIRLS,
    note: '口の子が、左上の必殺ゲージにくちびるで吸いつく。ゲージが空なら、満タンにしてから',
    actions: () => [
      { id: 'finLatch', label: '吸いつく' },
      { id: 'finPulse', label: 'ひと吸い' },
      { id: 'finEnd', label: '外れる（離れた）' },
      { id: 'finFill', label: '必殺ゲージを満タンに' }
    ]
  },
  {
    id: 'scratch', name: '先っぽカリカリ', tab: 'カリカリ', girls: ['goldBikini'].filter(has),
    note: 'もみもみを重ねてからカリカリすると、引っかき跡が濃くなる',
    actions: (girl) => [
      ...ownSkillsOf(girl).map(skillAct),
      { id: 'knead:rub', label: 'もみもみを重ねる' },
      { id: 'kneadEnd', label: 'もみもみを終える' }
    ]
  },
  {
    id: 'ring', name: '指わっか', girls: ['fallenPaladin'].filter(has),
    note: '重ねるほど（最大 4）しごく速さが上がる。管が細いと輪がすぼまる（「ちっちゃ♡」）',
    actions: (girl) => [
      ...ownSkillsOf(girl).map(skillAct),
      { id: 'ringMore', label: '輪を重ねる（+1）' },
      { id: 'ringEnd', label: '止める' }
    ]
  },
  {
    id: 'seal', name: 'おあずけの札', tab: '札', girls: ['sealNymph'].filter(has),
    note: '札は果てられなくする。はがれると、溜まったぶんが一気に。倒れると灰になる',
    actions: () => [
      { id: 'skill:snSeal', label: '「禁」の札を貼る' },
      { id: 'sealExt', label: '札をのばす（+3）' },
      { id: 'sealStrain', label: '札が押し上げられる', hint: '液面が札の下まで来て、ふちが震える' },
      { id: 'skill:snPeel', label: '札をはがす' },
      { id: 'sealAsh', label: '灰になる（倒れた）' },
      { id: 'skill:snBell', label: '鈴の札を貼る' },
      { id: 'bellRing', label: '鈴が鳴る（1 歩）' }
    ]
  },
  {
    id: 'own', name: '道具・魔法の技', tab: '道具・魔法', girls: ALL_GIRLS.filter((id) => ownSkillsOf(id).length),
    note: '分身・小さくする魔法・鎖・鞭・写真など、チャームポイントの絵を出さずに、その道具・魔法の演出が技になるもの',
    actions: (girl) => ownSkillsOf(girl).map(skillAct)
  },
  {
    id: 'squeeze', name: '搾り取り', girls: ALL_GIRLS,
    note: '左の耐性・攻撃力のゲージを取り出して、その子のチャームポイントで搾る（見た目だけ。数値は変わらない）',
    actions: (girl) => [
      { id: 'sq:resist', label: '耐性を搾る' },
      { id: 'sq:big', label: '耐性を大きく搾る' },
      { id: 'sq:atk', label: '攻撃力を搾る' },
      { id: 'sq:batch', label: '耐性をまとめて' },
      { id: 'sq:tail', label: tentacleOf(girl) ? 'しっぽで搾る' : 'しっぽ（触手）で搾る' },
      { id: 'sq:sink', label: '搾りきったあと', hint: 'もう搾れない：かわりに弱さを注ぎこまれる' }
    ]
  },
  {
    id: 'webLoss', name: 'ウェブを奪われる', tab: 'ウェブを奪う', girls: ALL_GIRLS,
    note: '左に自分のウェブを拡大して、ノードが無くなるところを見せる（見た目だけ。ノードはそのまま）',
    actions: () => [
      { id: 'wl:absorb', label: '吸われる' },
      { id: 'wl:taken', label: '拾われる' },
      { id: 'wl:rewrite', label: '書き換えられる' },
      { id: 'wl:spill', label: 'こぼれる' }
    ]
  },
  {
    id: 'sensual', name: '吐息・キスマーク', tab: '吐息・キス', girls: ALL_GIRLS,
    note: 'キスマークが付いた所は、一瞬つやっと光る。ハートの瞳は「動けない」のあいだ',
    actions: () => [
      { id: 'breath', label: '甘い吐息' },
      { id: 'ear:L', label: '左の耳にキス' },
      { id: 'ear:R', label: '右の耳にキス' },
      { id: 'screenKiss', label: '画面にキスマーク' },
      { id: 'bodyMark', label: '体に痕（チャームポイント）' },
      { id: 'sweat', label: '汗（我慢を 3 割に）' },
      { id: 'charmEyes', label: 'ハートの瞳（3 ターン）' }
    ]
  },
  {
    id: 'swallow', name: '丸呑み', girls: ALL_GIRLS,
    note: '冒険者を連れてきて、吸収 → 丸呑み（魔法陣から触手が下りて、上から覆いかぶさり、ごくん）',
    actions: () => [
      { id: 'advCall', label: '冒険者を連れてくる' },
      { id: 'advAbsorb', label: '吸収を始める' },
      { id: 'advSwallow', label: '丸呑み（吸収しきる）' }
    ]
  },
  {
    id: 'skill', name: 'どの子の技でも', tab: '技（ぜんぶ）', girls: ALL_GIRLS,
    note: 'その子の本物の技を、誘いの選択肢なし・必ず当たる形で出す（チャームポイントの一枚絵・拘束・特有の演出も、ゲームと同じ）',
    actions: (girl) => [...fxLabSkillsOf(girl).map(skillAct), { id: 'unbind', label: '拘束をとく' }]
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
  const cur = exp.units.find((u) => u.kind === 'enemy' && u.fxLabMain && u.hp > 0)   // 技で出てきた分身も動かない（fxLabHold）ので、見せる子には印（fxLabMain）
    ?? exp.units.find((u) => u.kind === 'enemy' && u.fxLabHold && u.decoyOf == null && u.hp > 0) ?? null;
  if (cur && cur.speciesId === speciesId) return cur;
  // 主人公の右（ふさがっていれば、まわりの空いた所）
  const free = (x, y) => exp.map?.isWalkable?.(x, y) !== false && !exp.units.some((u) => u !== cur && u.hp > 0 && u.tx === x && u.ty === y && u.kind !== 'prop');
  const spots = cur ? [[cur.tx, cur.ty]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => [hero.tx + dx, hero.ty + dy]);
  const [x, y] = spots.find(([sx, sy]) => cur || free(sx, sy)) ?? [hero.tx + 1, hero.ty];
  const e = exp.spawnEnemy(speciesId, x, y, level ?? Math.max(1, exp.save.currentRun?.hero?.level ?? 1));   // 先に出してから、前の子を下げる（模擬戦の「全員倒した」にしない）
  if (!e) return cur;
  if (cur) exp.removeUnit(cur);
  for (const u of exp.units.filter((x) => x.kind === 'enemy' && x !== e && x.hp > 0 && !x.fxLabMain)) exp.removeUnit(u);   // 前の子の分身・呼ばれた子も下げる（2026-12-18）
  e.fxLabHold = true;
  e.fxLabMain = true;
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
    case 'kickAche':
      if (!combat.save.currentRun.kickAche) return 'じんじんしていない（先に蹴られる）';
      combat.kickAcheStep();
      return `じんじん……（あと ${combat.save.currentRun.kickAche?.steps ?? 0} 歩）`;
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
    // ---- どの子の技でも・道具と魔法・カリカリ・指わっか・札 ----
    case 'skill':
      return fxLabSkill(combat, girl, arg);
    case 'unbind':
      if (!combat.bound) return '拘束されていない';
      combat.escapeBound('escape');
      return '拘束をといた';
    // ---- 触手 ----
    case 'tent': {
      if (combat.tentacleState) combat.tentacleEnd('cancel');
      combat.tentacleWindup(girl, arg === 'web' ? 'web' : 'level');
      return arg === 'web' ? '触手が、ウェブのオーブを狙う' : '触手が、レベルのオーブを狙う';
    }
    case 'tentLatch': {
      const st = combat.tentacleState;
      if (st && st.by !== girl.id) combat.tentacleEnd('cancel');
      if (st?.by === girl.id && st.phase !== 'windup') { combat.tentaclePulse(girl); return 'ひと吸い（もう吸いついている）'; }
      if (!combat.tentacleState) combat.tentacleWindup(girl, 'level');
      combat.tentacleLatch(girl);
      return `触手が、${combat.tentacleState?.target === 'web' || st?.target === 'web' ? 'ウェブ' : 'レベル'}のオーブに吸いついた`;
    }
    case 'tentPulse': {
      const st = combat.tentacleState;
      if (!st || st.phase === 'windup' || st.by !== girl.id) return 'まだ吸いついていない（先に「吸いつく」）';
      combat.tentaclePulse(girl);
      return combat.tentacleState ? `ひと吸い（のこり ${combat.tentacleState.left}）` : '吸いきって、離れた';
    }
    case 'tentEnd': {
      const st = combat.tentacleState;
      if (!st) return '触手は出ていない';
      if (arg === 'whiff' && st.phase !== 'windup') return '吸いついたあとは、届かない にはならない（「外れる」）';
      if (arg !== 'whiff' && st.phase === 'windup') return 'まだ狙っているだけ（「届かない」）';
      combat.tentacleEnd(arg);
      return { done: '吸いきって、離れた', escape: '外れた', whiff: '届かなかった' }[arg] ?? '離れた';
    }
    // ---- 必殺ゲージ吸い ----
    case 'finFill':
      run.finGauge = combat.finNeed?.() ?? 100;
      combat.emit('persist');
      return `必殺ゲージを満タンに（${run.finGauge}）`;
    case 'finLatch': {
      if (combat.finSuckState) combat.finSuckEnd(false);
      if (!(combat.finGauge?.() > 0)) run.finGauge = combat.finNeed?.() ?? 100;
      combat.finSuckLatch(girl);
      return '必殺ゲージに、吸いついた';
    }
    case 'finPulse': {
      const st = combat.finSuckState;
      if (!st || st.by !== girl.id) return 'まだ吸いついていない（先に「吸いつく」）';
      if (!(combat.finGauge() > 0)) return '必殺ゲージが空（「満タンに」）';
      combat.finSuckPulse(girl);
      return combat.finSuckState ? `ひと吸い（のこり ${combat.finSuckState.left}）` : '吸いきって、離れた';
    }
    case 'finEnd':
      if (!combat.finSuckState) return '吸いついていない';
      combat.finSuckEnd(true);
      return '外れた';
    // ---- 指わっか ----
    case 'ringMore':
      combat.ringStroke(girl);
      return `指わっか ×${combat.ring?.stacks ?? 1}`;
    case 'ringEnd':
      if (!combat.ring) return '指わっかは出ていない';
      combat.ring = null;
      combat.emit('ringStroke', { end: true });
      return '指わっかを止めた';
    // ---- おあずけの札・鈴の札 ----
    case 'sealExt':
      combat.sealExtend(girl, 3);
      return `札 のこり ${combat.sealLeft()} ターン`;
    case 'sealStrain':
      if (!combat.sealOn()) return '札が貼られていない（先に「札を貼る」）';
      combat.emit('sealTag', { phase: 'strain', color: combat.seal.color, k: 0.8 });
      return 'ふちが、ふるふる……';
    case 'sealAsh':
      if (!combat.seal) return '札が貼られていない';
      combat.sealClear('ash');
      return '札が灰になった';
    case 'bellRing':
      if (!combat.bellTagOn()) return '鈴の札が無い（先に「鈴の札を貼る」）';
      combat.bellTagStep();
      return 'ちりん♪';
    // ---- 搾り取り（見た目だけ） ----
    case 'sq':
      return fxLabSqueeze(combat, girl, arg);
    // ---- ウェブを奪われる（見た目だけ） ----
    case 'wl': {
      const ids = ownedHeroNodes(combat.p);
      if (!ids.length) return 'ウェブのノードが無い';
      const id = ids[Math.floor(Math.random() * ids.length)];
      combat.heroWebLoss([id], heroWebView(combat.p), arg, arg === 'spill' ? null : girl, { force: true });
      return { absorb: '吸われた', taken: '拾われた', rewrite: '書き換えられた', spill: 'こぼれた' }[arg] ?? '';
    }
    // ---- 吐息・キスマーク ----
    case 'breath':
      combat.emit('breathPuff', { by: girl });
      combat.emit('se', { id: 'breathScent', gain: 0.8 });
      return '甘い吐息……';
    case 'ear':
      combat.emit('earKissMark', { side: arg });
      combat.emit('se', { id: 'vacuumKiss', gain: 0.7 });
      return arg === 'L' ? '左の耳に、ちゅっ' : '右の耳に、ちゅっ';
    case 'screenKiss':
      combat.emit('screenKissMark', { n: 1, scale: 1.3 });
      combat.emit('se', { id: 'vacuumKiss', gain: 0.8 });
      return '画面に、ちゅっ';
    case 'bodyMark': {
      const attr = combat.attrOf?.(girl.speciesId) ?? 'mouth';
      if ((combat.B.bodyMark?.skipAttrs ?? []).includes(attr)) return '胸・お尻の痕は、残さない決まり（ほかの部位の子で）';
      combat.emit('bodyMark', { attr, power: 2, motion: 'press', color: combat.theme(girl)?.main, n: 1 });
      return `体に痕（${attr}）`;
    }
    case 'sweat': {
      const hs = run.hero;
      hs.mp = Math.max(1, Math.round(hs.maxMp * 0.3));
      return '我慢が 3 割に（汗がにじむ）';
    }
    case 'charmEyes':
      return fxLabAddStatus(combat, 'charmed', 3, girl);
    // ---- 丸呑み ----
    case 'advCall':
      return fxLabAdventurer(combat, girl) ? '冒険者が来た' : '冒険者を置ける所が無い';
    case 'advAbsorb': {
      const a = labAdventurer(combat) ?? fxLabAdventurer(combat, girl);
      if (!a) return '冒険者を置ける所が無い';
      if (a.adv.absorb) return 'もう吸収している';
      return combat.npcAbsorbStart(a, girl) ? '吸収が始まった' : '吸収できなかった';
    }
    case 'advSwallow': {
      const a = labAdventurer(combat) ?? fxLabAdventurer(combat, girl);
      if (!a) return '冒険者を置ける所が無い';
      if (!a.adv.absorb) combat.npcAbsorbStart(a, girl);
      combat.npcAbsorbDone(a);
      return 'ごくんっ♡';
    }
    default:
      return '';
  }
}

/**
 * その子の本物の技を出す（2026-12-18）：誘いの選択肢は出さない・避けない・押し返さない。拘束の技は拘束から。
 *   分身など、技で出てきた子も動かない（技の回想では、だれも自分からは動かない。exploration.actEnemy）
 */
export function fxLabSkill(combat, girl, skillId) {
  const def = SKILL_DEFS[skillId];
  if (!def) return '';
  const name = skillName(skillId);
  girl.telegraph = null;
  girl.choiceCooldown = 0;
  girl.intent = null;
  if (def.category === 'bind') {
    if (combat.bound && combat.bound.binders?.some((b) => b.unit === girl)) return `もう拘束している（「拘束をとく」）`;
    combat.startBound(girl, skillId, false, { answer: null, drainMul: 1 });
  } else {
    const keep = { evade: combat.evadeChance, contest: combat.rollContest };
    combat.evadeChance = () => 0;   // 必ず当たる（避けない・押し返さない）
    combat.rollContest = () => false;
    try {
      combat.useSkill(girl, skillId, { choiceResolved: true, choiceAnswer: null, timedFire: true, charge: null });
    } finally {
      combat.evadeChance = keep.evade;
      combat.rollContest = keep.contest;
    }
  }
  return `「${name}」`;
}

/** 搾り取り（見た目だけ。数値は変えない）：kind resist・big・atk・batch・tail・sink */
export function fxLabSqueeze(combat, girl, kind) {
  const attr = combat.attrOf?.(girl.speciesId) ?? ENEMIES_BY_ID[girl.speciesId]?.attr ?? 'bust';
  const part = ['bust', 'hip', 'mouth', 'foot', 'hand'].includes(attr) ? attr : 'bust';
  const shown = (a) => Math.round(combat.eco?.resistanceOf?.(a) ?? combat.p.resistances?.[a] ?? 0);
  const tl = tentacleOf(girl.speciesId) ?? 'heart';
  const by = girl;
  switch (kind) {
    case 'resist':
    case 'big': {
      const before = Math.max(20, shown(part));
      const cut = kind === 'big' ? 30 : 10;
      combat.emit('statSqueeze', { kind: 'resist', attr: part, part, tail: null, before, after: before - cut, by, tier: kind === 'big' ? 'big' : 'small' });
      combat.emit('se', { id: 'statVacuum', gain: 0.8 });
      return `耐性を搾られた（${before} → ${before - cut}）`;
    }
    case 'sink':
      combat.emit('statSqueeze', { kind: 'resist', attr: part, part, tail: null, before: 0, after: -10, by, tier: 'mid' });
      return 'もう搾れない……弱さを注ぎこまれた';
    case 'atk':
      combat.emit('statSqueeze', { kind: 'atk', part, tail: null, before: 1, after: 0.82, by, tier: 'mid' });
      combat.emit('se', { id: 'statVacuum', gain: 0.8 });
      return '攻撃力を搾られた';
    case 'tail': {
      const before = Math.max(20, shown(part));
      combat.emit('statSqueeze', { kind: 'resist', attr: part, part: 'tail', tail: tl, before, after: before - 12, by, tier: 'mid' });
      combat.emit('se', { id: 'statVacuum', gain: 0.8 });
      return 'しっぽで、ちゅうう……';
    }
    case 'batch': {
      const items = Object.keys(combat.p.resistances ?? {}).slice(0, 5).map((a) => { const b = Math.max(20, shown(a)); return { attr: a, before: b, after: b - 6, taken: 6 }; });
      if (!items.length) return '耐性が無い';
      combat.emit('statSqueeze', { kind: 'batch', items, part, tail: null, by, pulses: 3 });
      combat.emit('se', { id: 'statVacuum', gain: 0.8 });
      return `耐性を ${items.length} つ、まとめて`;
    }
    default:
      return '';
  }
}

/** 技の回想に連れてきた冒険者 */
const labAdventurer = (combat) => combat.exp.units.find((u) => u.kind === 'adventurer' && u.fxLabAdv && !u.adv?.companion) ?? null;   // 冒険者は hp ではなく adv.vigor

/** 冒険者を、見せる子のそばに連れてくる（前に連れてきた子は下げる） */
export function fxLabAdventurer(combat, girl) {
  const exp = combat.exp;
  const old = labAdventurer(combat);
  if (old && !old.adv?.absorb) return old;
  if (old) exp.removeUnit(old);
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => [girl.tx + dx, girl.ty + dy]);
  const spot = near.find(([x, y]) => exp.map?.isWalkable?.(x, y) !== false && !exp.units.some((u) => u.hp > 0 && u.tx === x && u.ty === y && u.kind !== 'prop'));
  if (!spot) return null;
  const def = pickAdventurer(ADVENTURERS.filter((a) => !a.companion), combat.B) ?? ADVENTURERS[0];
  const a = exp.spawnAdventurer(def, spot[0], spot[1]);
  if (!a) return null;
  a.fxLabAdv = true;
  a.adv.met = true;
  exp.refresh?.();
  return a;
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
  const ten = combat.tentacleState;
  if (ten) rows.push({ id: 'fx:tentacle', group: '技', label: `触手（${ten.target === 'web' ? 'ウェブ' : 'レベル'}）`, detail: ten.phase === 'windup' ? '狙っている' : `のこり ${ten.left}`, color: ten.color });
  if ((combat.tentacleWeb?.() ?? 0) > 0) rows.push({ id: 'fx:tentWeb', group: '技', label: `触手に吸われたウェブ ${combat.tentacleWeb()}`, detail: '次の絶頂で', color: '#9fe3ff' });
  if (combat.finSuckState) rows.push({ id: 'fx:finSuck', group: '技', label: `必殺ゲージ吸い（${combat.finSuckState.name}）`, detail: `のこり ${combat.finSuckState.left}`, color: combat.finSuckState.color });
  if (combat.ring) rows.push({ id: 'fx:ring', group: '技', label: `指わっか ×${combat.ring.stacks}`, detail: '', color: combat.ring.color });
  if (combat.seal) rows.push({ id: 'fx:seal', group: '技', label: 'おあずけの札', detail: `${combat.sealLeft?.() ?? 0}ターン`, color: combat.seal.color });
  if (combat.bellTagOn?.()) rows.push({ id: 'fx:bell', group: '技', label: '鈴の札', detail: `${run.bellTagUntil - turn + 1}ターン`, color: '#ffd36b' });
  if ((run.shrinkUntil ?? -1) >= turn) rows.push({ id: 'fx:shrink', group: '技', label: 'ちっちゃくされた', detail: `${run.shrinkUntil - turn + 1}ターン`, color: '#9fd0ff' });
  if (combat.bound) rows.push({ id: 'fx:bound', group: '技', label: '拘束されている', detail: (combat.bound.binders ?? []).map((b) => b.unit?.name).filter(Boolean).join('・'), color: '#ff4fa3' });
  const extra = combat.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.fxLabMain);
  if (extra.length) rows.push({ id: 'fx:clones', group: '技', label: `分身・呼ばれた子 ×${extra.length}`, detail: '', color: '#ffb3dd' });
  if (run.kickAche) rows.push({ id: 'fx:kickAche', group: '技', label: '金的のじんじん', detail: `あと ${run.kickAche.steps} 歩`, color: run.kickAche.color ?? '#ff6fb5' });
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
  if (id === 'fx:kickAche') { run.kickAche = null; combat.emit('kickAche', { end: true }); return 'じんじんを消した'; }
  if (id.startsWith('fx:kick:')) {
    const u = combat.exp.units.find((x) => String(x.id) === id.slice(8));
    if (u) combat.kickCancel(u);
    return '構えをやめさせた';
  }
  if (id === 'fx:tentacle') { combat.tentacleEnd('escape'); return '触手を離させた'; }
  if (id === 'fx:tentWeb') { combat.tentacleWebSpent(); return '触手に吸われたウェブを消した'; }
  if (id === 'fx:finSuck') { combat.finSuckEnd(true); return 'くちびるを離させた'; }
  if (id === 'fx:ring') return fxLabRun(combat, {}, 'ringEnd');
  if (id === 'fx:seal') { combat.sealClear('base'); return '札を消した'; }
  if (id === 'fx:bell') { run.bellTagUntil = null; combat.emit('bellTag', { on: false }); return '鈴の札を消した'; }
  if (id === 'fx:shrink') { run.shrinkUntil = null; combat.exp.refresh?.(); return 'もとの大きさに戻った'; }
  if (id === 'fx:bound') { if (combat.bound) combat.escapeBound('escape'); return '拘束をといた'; }
  if (id === 'fx:clones') {   // 見せる子だけ残す
    for (const u of combat.exp.units.filter((x) => x.kind === 'enemy' && !x.fxLabMain)) combat.exp.removeUnit(u);
    combat.exp.refresh?.();
    return '分身を消した';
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
