// File: src/data/runSkills.js
// 階を進んだときと撃破の節目に選ぶ。trait は常時スキル。押す枠を使わず、宝箱のレリックには含めない。
//   max：何回まで取れるか / once：一度きり（取ったら消える効果） / when：選択肢に出る条件
//   weapon：その武器を持っているときだけ出る（data/weapons.js。拠点の「◯の熟練」で増える）
//   active：押して使う「スキル」。左上の枠に並び、クリックか 1〜4 キーで使う。
//           2026-11-24：枠は武器技 2 つ（固有技・範囲技。冒険のはじめから持っている）＋ 汎用スキル otherSlots 枠。
//           武器技は、技能を選ぶときに「Lv+1」が出る（levels.weaponMax まで）。汎用スキルは、もう一度選ぶとレベルが上がる（levels.max まで）
//           消費魔力は balance.runSkills.active[id].mana。効き目は battle/combatSkills.js・combatWeaponSkills.js
//   数値は balance.js の runSkills.values / runSkills.active。常時の効き目は battle/heroBonus.js
//   スキルレベル：武器以外のスキルは、もう一度選ぶとレベルが上がる（balance.runSkills.levels。最大 max）。効き目が強くなり、消費魔力が減る
import { weaponPoolIds } from './weapons.js';
import { B as BAL } from './balance.js';

/**
 * スキルを使ったときの、主人公の姿（2026-12-26。battle/combatSkills.js の heroSkillPose）。前は、17 のスキルで、棒立ちのままだった
 *   tag：'attack' は、向いているほうへ手を突き出す（放つ技）／guard 腕を交差して身を守る（守り・集中）／bound 目を伏せて静かに立つ（祈り。つかまった姿と同じ絵）／down ひざと手をつく／hit のけぞる／flee 走る（横を向いているときだけ）
 *   sec：見せる秒（歩き出したら、そこで終わる）／hop：足を開いて跳ぶ高さ（px）。武器技は、それぞれの技が、自分で振る
 *   専用の絵（祈り・魔法の構え・跳ぶ）が届いたら、ここの tag を替える
 */
export const SKILL_POSE = {
  flamePillar: { tag: 'attack' }, purgeLight: { tag: 'attack' }, flash: { tag: 'attack' }, seal: { tag: 'attack' }, thunder: { tag: 'attack' },
  barrier: { tag: 'guard', sec: 0.7 }, steadfast: { tag: 'guard', sec: 0.7 }, mikiri: { tag: 'guard', sec: 0.6 }, stealth: { tag: 'guard', sec: 0.6 }, blink: { tag: 'guard', sec: 0.45 },
  heal: { tag: 'bound', sec: 0.9 }, pressSelf: { tag: 'down', sec: 0.9 }, coolSplash: { tag: 'hit', sec: 0.5 },
  sprint: { tag: 'flee' }, backstep: { hop: 12 }, vault: { hop: 30 }, swap: { hop: 16 }
};

export const RUN_SKILLS = [
  { id: 'victoryMana', name: '勝ちの息吹', icon: '✧', trait: true, max: 1, desc: (v) => `敵を倒すたび、魔力 +${v.victoryMana}` },
  { id: 'fullBlade', name: '満ちる刃', icon: '⚔', trait: true, max: 1, desc: (v) => `魔力が ${pct(v.fullBladeAt)} 以上なら、武器の通常攻撃 +${pct(v.fullBlade)}` },
  { id: 'lastPush', name: '捨て身', icon: '➜', trait: true, max: 1, desc: (v) => `消費後の魔力が ${pct(v.lastPushAt)} 以下なら、攻撃スキルで敵を ${v.lastPush} マス押し返す` },
  { id: 'alternate', name: '連ね技', icon: '∞', trait: true, max: 1, desc: (v) => `前のターンと違うスキルを続けると、消費魔力 -${pct(v.alternateCut)}` },
  { id: 'scarPower', name: '傷あとの力', icon: '✦', trait: true, max: 1, desc: (v) => `勇者のウェブの失ったノード 1 つにつき、攻撃力 +${pct(v.scarPower)}` },
  { id: 'openSeat', name: '空いた席', icon: '◇', trait: true, max: 1, desc: (v) => `失ったノードが ${v.openSeatAt} 個以上なら、スキルの選択肢 +${v.openSeat}` },
  { id: 'limitFin', name: '限界の一閃', icon: '★', trait: true, max: 1, desc: (v) => `限界のあいだ、必殺ゲージのたまり方が ${v.limitFin} 倍` },
  { id: 'lightStep', name: '身軽', icon: '♪', trait: true, max: 1, desc: (v) => `アイテムを持っていないあいだ、回避率 +${pct(v.lightStep)}` },
  { id: 'attackCap', name: '攻撃上限アップ', icon: '▲', max: 2, desc: (v) => `攻撃力 +${pct(v.attackCap)}` },
  { id: 'mpUp', name: '忍耐の泉', icon: '◆', max: 3, desc: (v) => `我慢と、その最大値 +${v.mpUp}` },
  { id: 'drainGuard', name: 'かたい守り', icon: '◇', max: 3, desc: (v) => `防御力 +${v.drainGuard}` },
  { id: 'coolHead', name: '冷静な頭', icon: '❄', max: 2, desc: (v) => `経験値の濃さが半分になり、濃くなる量 -${pct(v.coolHead)}` },
  { id: 'killHeal', name: '勝利の一息', icon: '♪', max: 2, desc: (v) => `敵を倒すたび、我慢が ${pct(v.killHeal)} 回復` },
  { id: 'heartGuard', name: '心の盾', icon: '♡', max: 2, desc: (v) => `全部位の耐性 +${v.heartGuard}` },
  { id: 'quickMind', name: '早い立ち直り', icon: '⟲', max: 2, desc: (v) => `すべてのスキルの消費魔力 -${pct(v.quickMind)}` },
  { id: 'keenEye', name: '見切りの目', icon: '◎', max: 2, desc: (v) => `敵の技を避ける確率 +${pct(v.keenEye)}` },
  { id: 'calmBreath', name: '静かな呼吸', icon: '〜', max: 2, desc: (v) => `拘束されていないとき、毎ターン我慢が ${pct(v.calmBreath)} 回復` },

  // ---- 武器の能力（その武器のときだけ） ----
  { id: 'swordEdge', weapon: 'sword', name: '剣の冴え', icon: '⚔', max: 2, desc: (v) => `剣の攻撃力 +${pct(v.swordEdge)}` },
  { id: 'swordCombo', weapon: 'sword', name: '剣の連撃', icon: '⚔', max: 2, desc: (v) => `剣の連撃率 +${pct(v.swordCombo)}` },
  { id: 'swordChain', weapon: 'sword', name: '連撃の極意', icon: '⚔', max: 2, desc: (v) => `連撃の続く回数 +${v.swordChain}` },
  { id: 'fistPower', weapon: 'fist', name: '重い拳', icon: '✊', max: 2, desc: (v) => `拳の攻撃力 +${pct(v.fistPower)}` },
  { id: 'fistCombo', weapon: 'fist', name: '拳の連撃', icon: '✊', max: 2, desc: (v) => `拳の連撃率 +${pct(v.fistCombo)}` },
  { id: 'steadyHand', weapon: 'fist', name: '触れない拳', icon: '✋', max: 2, desc: (v) => `拳のさわり率 -${pct(v.steadyHand)}` },
  { id: 'spearEdge', weapon: 'spear', name: '槍の鋭さ', icon: '↟', max: 2, desc: (v) => `槍の攻撃力 +${pct(v.spearEdge)}` },
  { id: 'spearReach', weapon: 'spear', name: '長柄', icon: '↟', max: 2, desc: (v) => `2 マス先の子への威力 +${pct(v.spearReach)}` },
  { id: 'spearPush', weapon: 'spear', name: '押し込み', icon: '↟', max: 2, desc: (v) => `2 マス先の子を押し返す確率 +${pct(v.spearPush)}` },
  { id: 'bowPower', weapon: 'bow', name: '強弓', icon: '➹', max: 2, desc: (v) => `弓の攻撃力 +${pct(v.bowPower)}` },
  { id: 'bowRange', weapon: 'bow', name: '鷹の目', icon: '➹', max: 2, desc: (v) => `弓の射程 +${v.bowRange} マス` },
  { id: 'bowRapid', weapon: 'bow', name: '速射', icon: '➹', max: 2, desc: (v) => `弓の連撃率 +${pct(v.bowRapid)}` },
  { id: 'staffPower', weapon: 'staff', name: '魔導の極み', icon: '✶', max: 2, desc: (v) => `杖の攻撃力 +${pct(v.staffPower)}` },
  { id: 'staffThrift', weapon: 'staff', name: '弾ける光', icon: '✶', max: 2, desc: (v) => `杖のまわりへの威力 +${pct(v.staffThrift)}` },
  { id: 'staffSplash', weapon: 'staff', name: '爆ぜる魔力', icon: '✶', max: 2, desc: (v) => `当たった子のまわりへの威力 +${pct(v.staffSplash)}` },

  // ---- 武器技（押して使う。その武器のときだけ。冒険のはじめから持っている）。tech：sig 固有技・area 範囲技（拳は 2 つ目の技） ----
  //   レベルで増えるもの（balance.runSkills.levels.grow）：威力・届く距離・ひるませる・押し返す（Lv3・Lv5 で増える）
  { id: 'lunge', weapon: 'sword', tech: 'sig', name: '踏み込み斬り', icon: '⚡', active: true, color: '#ffe066', desc: (v, a) => `${a.lunge.steps} マス踏み込み、前 3 マスを斬る（攻撃力 ×${a.lunge.mul}${stun(a.lunge)}）` },
  { id: 'whirl', weapon: 'sword', tech: 'area', name: '旋風斬り', icon: '✺', active: true, color: '#ffe066', desc: (v, a) => `まわり 8 マスを斬る（攻撃力 ×${a.whirl.mul}${push(a.whirl)}）` },
  { id: 'seiken', weapon: 'fist', tech: 'sig', name: '正拳', icon: '✊', active: true, color: '#ffb36b', desc: (v, a) => `正面の 1 体を打つ。触れてしまわない（攻撃力 ×${a.seiken.mul}${stun(a.seiken)}）` },
  { id: 'hakkei', weapon: 'fist', tech: 'area', name: '発勁', icon: '◉', active: true, color: '#ffcf8a', desc: (v, a) => `正面の 1 体を ${Math.floor(a.hakkei.push)} マス吹き飛ばし、${Math.floor(a.hakkei.stun)} ターンひるませる（攻撃力 ×${a.hakkei.mul}）` },
  { id: 'thrust', weapon: 'spear', tech: 'sig', name: '突進突き', icon: '➤', active: true, color: '#9fd8ff', desc: (v, a) => `直線 ${a.thrust.len} マスを貫く（攻撃力 ×${a.thrust.mul}${stun(a.thrust)}）` },
  { id: 'sweep', weapon: 'spear', tech: 'area', name: '薙ぎ払い', icon: '☰', active: true, color: '#bfe6ff', desc: (v, a) => `前 3 マスと、その先 3 マスを払う（攻撃力 ×${a.sweep.mul}${push(a.sweep)}）` },
  { id: 'pierceShot', weapon: 'bow', tech: 'sig', name: '貫通矢', icon: '➶', active: true, color: '#c8f7a8', desc: (v, a) => `直線 ${a.pierceShot.range} マスを射抜く（攻撃力 ×${a.pierceShot.mul}${stun(a.pierceShot)}）` },
  { id: 'spreadShot', weapon: 'bow', tech: 'area', name: '拡散矢', icon: '⋘', active: true, color: '#c8f7a8', desc: (v, a) => `前と両側の ${1 + Math.floor(a.spreadShot.side) * 2} 方向へ射る（攻撃力 ×${a.spreadShot.mul}）` },
  { id: 'flamePillar', weapon: 'staff', tech: 'sig', name: '炎の柱', icon: '♨', active: true, color: '#ff9a6b', desc: (v, a) => `近い子（${a.flamePillar.range} マス以内）を中心に、${(a.flamePillar.wide ?? 0) >= 1 ? '大きな' : ''}十字の炎（攻撃力 ×${a.flamePillar.mul}）` },
  { id: 'purgeLight', weapon: 'staff', tech: 'area', name: '浄化の光', icon: '✺', active: true, color: '#ffffff', desc: (v, a) => `見えている子すべてに光。自分の状態異常も消える（攻撃力 ×${a.purgeLight.mul}${stun(a.purgeLight)}）` },

  // ---- 負けの証のスキル（2026-11-27。data/defeatMarks.js）：選択肢には出ない。枠をふさいで、外せない。押しても損しかない ----
  { id: 'pressSelf', name: '押し付け自慰', icon: '祈', active: true, cursed: true, color: '#d9b8ff', max: 1, when: () => false,
    desc: (v, a) => `清楚なシスターが隣にいると押せる。自分から経験値を出してしまい、彼女が強くなる` },

  // ---- 汎用スキル（押して使う。枠は otherSlots。消費魔力の目安順） ----
  // 動く・逃げる
  { id: 'backstep', move: true, name: '飛び退き', icon: '⇤', active: true, color: '#e6ffd6', desc: (v, a) => `後ろへ ${a.backstep.dist} マス飛び退く` },
  { id: 'sprint', move: true, name: '駆け抜け', icon: '≫', active: true, color: '#ffe9a8', desc: (v, a) => `前へ ${a.sprint.dist} マス走る。敵の手前で止まる` },
  { id: 'vault', move: true, name: '跳躍', icon: '⤒', active: true, color: '#dff3ff', desc: (v, a) => `前へ ${a.vault.dist} マス跳ぶ。敵も越えられる` },
  { id: 'swap', move: true, name: '入れ替わり', icon: '⇄', active: true, color: '#ff9bd0', desc: (v, a) => `近い子（${a.swap.range} マス以内）と場所を入れ替える。その子は ${Math.floor(a.swap.stun)} ターン動けない` },
  { id: 'stealth', move: true, name: '気配消し', icon: '☾', active: true, color: '#b9a6ff', desc: (v, a) => `${a.stealth.turns} ターン、隣に来るまで気づかれない` },
  { id: 'blink', move: true, name: '瞬間移動', icon: '➹', active: true, color: '#9ff0ff', desc: (v, a) => `${a.blink.minDist} マス以上遠くの、敵のいない所へ跳ぶ` },
  // 整える
  { id: 'heal', name: '癒しの祈り', icon: '✚', active: true, color: '#7dffb0', desc: (v, a) => `我慢を ${pct(a.heal.mpRate)} 回復` },
  { id: 'coolSplash', name: '冷や水', icon: '≈', active: true, color: '#7fd0ff', desc: (v, a) => `経験値の濃さを ${pct(1 - a.coolSplash.densityMul)} 下げる` },
  // 守る
  { id: 'mikiri', name: '見切り', icon: '⟡', active: true, color: '#c8f0ff', desc: (v, a) => `${a.mikiri.turns} ターン、敵の技を避ける確率 +${pct(a.mikiri.evade)}` },
  { id: 'steadfast', name: '不動の心', icon: '⛰', active: true, color: '#ffd6a0', desc: (v, a) => `状態異常を消し、${a.steadfast.turns} ターン防ぐ。溜まるゲージも ${a.steadfast.gaugeDrop} 下げる` },
  { id: 'barrier', name: '聖なる結界', icon: '◈', active: true, color: '#fff0a0', desc: (v, a) => `${a.barrier.turns} ターン、防御力 +${a.barrier.def}・吸われる経験値 -${pct(1 - a.barrier.drainMul)}` },
  // 止める・攻める
  { id: 'flash', name: '閃光', icon: '☀', active: true, color: '#fff6a8', desc: (v, a) => `見えている敵（${a.flash.range} マス以内）を、${a.flash.stun} ターン動けなくする` },
  { id: 'seal', name: '封印の印', icon: '⊘', active: true, color: '#e0c0ff', desc: (v, a) => `近い敵（${a.seal.range} マス以内）の技と拘束を、${a.seal.turns} ターン封じる` },
  { id: 'thunder', name: '雷鳴', icon: 'ϟ', active: true, color: '#c9a6ff', desc: (v, a) => `見えている敵すべてに、攻撃力 ${Math.round(a.thunder.rate * 100)} のダメージ` }
];
// 武器のスキルは 1 回きり。];
// 武器技は levels.weaponMax まで、汎用スキルは levels.max まで、レベルを上げられる
for (const s of RUN_SKILLS) if (s.active) s.max = s.weapon ? BAL.runSkills.levels.weaponMax : BAL.runSkills.levels.max;

export const RUN_SKILLS_BY_ID = Object.fromEntries(RUN_SKILLS.map((s) => [s.id, s]));
export const ACTIVE_SKILLS = RUN_SKILLS.filter((s) => s.active);

function pct(v) {
  return `${Math.round(v * 100)}%`;
}
/** 説明のおまけ：ひるませる・押し返す（レベルで付く） */
function stun(A) {
  return (A.stun ?? 0) >= 1 ? `・${Math.floor(A.stun)} ターンひるませる` : '';
}
function push(A) {
  return (A.push ?? 0) >= 1 ? `・${Math.floor(A.push)} マス押し返す` : '';
}

// ターン・マス・回数の項目（レベルで増えても、切り捨てて整数のまま）
const INT_FIELDS = new Set(['steps', 'stun', 'push', 'len', 'range', 'side', 'wide', 'dist', 'turns', 'minDist', 'safeRange', 'gaugeDrop']);

/** その武器の武器技（[固有技, 範囲技]） */
export function weaponTechIds(weapon) {
  return RUN_SKILLS.filter((s) => s.weapon === weapon && s.tech).sort((a, b) => (a.tech === 'sig' ? -1 : 1) - (b.tech === 'sig' ? -1 : 1)).map((s) => s.id);
}

/** 覚えているスキル（左上の枠の順。武器技（固有技・範囲技）が前、そのあとに汎用スキル（覚えた順）） */
export function activeSkillIds(run, max = 4) {
  const have = run?.runSkills ?? {};
  const list = (run?.skillSlots ?? []).filter((id) => RUN_SKILLS_BY_ID[id]?.active && have[id]);
  for (const s of ACTIVE_SKILLS) if (have[s.id] && !list.includes(s.id)) list.push(s.id);
  const weapon = weaponTechIds(run?.hero?.weapon ?? 'sword').filter((id) => have[id]);
  for (const id of list) if (RUN_SKILLS_BY_ID[id].weapon && !weapon.includes(id)) weapon.push(id);
  const other = list.filter((id) => !RUN_SKILLS_BY_ID[id].weapon);
  return [...weapon, ...other].slice(0, max);
}

/** 枠の空き：{ weapon, other }（武器のスキル・ほかのスキル） */
export function skillSlotRoom(run, B) {
  const ids = activeSkillIds(run, 99);
  const w = ids.filter((id) => RUN_SKILLS_BY_ID[id].weapon).length;
  const R = B?.runSkills ?? {};
  return { weapon: Math.max(0, (R.weaponSlots ?? 2) - w), other: Math.max(0, (R.otherSlots ?? 2) - (ids.length - w)) };
}

/** そのスキルの枠が空いているか */
export function slotOpenFor(run, B, skill) {
  if (!skill?.active) return true;
  if ((run?.runSkills?.[skill.id] ?? 0) > 0) return true;   // 持っているスキルのレベル上げは、枠を使わない
  const room = skillSlotRoom(run, B);
  return skill.weapon ? room.weapon > 0 : room.other > 0;
}

/**
 * いま選択肢に出てよい技能。
 *   ・武器の技能は、持っている武器のものだけ（拠点の「◯の熟練」の段で増える）
 *   ・スキルの枠（武器・ほか）が埋まっていたら、その種類の新しいスキルは出ない
 */
export function runSkillCandidates(run, B = null, persistent = null) {
  const have = run.runSkills ?? {};
  const weapon = run.hero?.weapon ?? 'sword';
  const pool = new Set(weaponPoolIds(persistent, weapon));
  return RUN_SKILLS.filter((s) => (s.active || s.trait)
    && (have[s.id] ?? 0) < s.max
    && (!s.when || s.when(have, run))
    && (!s.weapon || (s.weapon === weapon && pool.has(s.id)))
    && slotOpenFor(run, B, s));
}

/**
 * レベル level のスキルの数値（balance.runSkills.active に levels.grow を足し、消費魔力を levels.manaCut ずつ減らす）
 *   もとが整数の値（ターン・マス）は、切り捨てて整数のまま
 *   maxMana：主人公の最大魔力。敵を止めるスキル（manaRate）は、その割合で払う
 */
export function skillParams(B, id, level = 1, manaMul = 1, maxMana = B.mana.max) {
  const base = B.runSkills.active[id] ?? {};
  const L = B.runSkills.levels;
  const tech = Boolean(RUN_SKILLS_BY_ID[id]?.weapon);   // 武器技：weaponMax まで・消費の減り方は weaponManaCut
  const k = Math.max(0, Math.min(tech ? L.weaponMax : L.max, level) - 1);
  const out = { ...base };
  for (const [f, d] of Object.entries(L.grow[id] ?? {})) {
    const b0 = base[f] ?? 0;
    const v = b0 + d * k;
    out[f] = INT_FIELDS.has(f) ? Math.floor(v + 1e-9) : Math.round(v * 1000) / 1000;
  }
  const cut = 1 - (tech ? L.weaponManaCut : L.manaCut) * k;
  if (base.mana) out.mana = Math.max(1, Math.round(base.mana * cut * manaMul));
  else if (base.manaRate) out.mana = Math.max(1, Math.round(maxMana * Math.max(base.minRate, base.manaRate * cut * manaMul)));
  return out;
}

/** スキルの種類の名前：固有技・範囲技（拳は武器技）・汎用・汎用・動き・武器の能力 */
export function skillKindName(s) {
  if (s.trait) return '常時スキル';
  if (!s.active) return s.weapon ? '武器の能力' : '';
  if (s.tech) return s.tech === 'sig' ? '固有技' : s.weapon === 'fist' ? '武器技' : '範囲技';
  return s.move ? '汎用・動き' : '汎用';
}
/** 効き目の文（数値入り）。level：そのレベルの数値で（候補では、次のレベル） */
export function skillEffect(skill, B, level = 1) {
  const R = B.runSkills;
  return skill.desc(R.values, skill.active ? { ...R.active, [skill.id]: skillParams(B, skill.id, level) } : R.active);
}
/** 説明文：種類・効き目・消費魔力を 1 行に（店・ログ） */
export function runSkillDesc(skill, B, level = 1, manaMul = 1, maxMana = undefined) {
  const kind = skillKindName(skill);
  const text = `${kind ? `【${kind}】` : ''}${skillEffect(skill, B, level)}`;
  return skill.active ? `${text}。消費魔力 ${skillParams(B, skill.id, level, manaMul, maxMana).mana}` : text;
}

// 次のレベルで変わるものの名前（skillLevelDiff）。fmt：値の見せ方
const DIFF_LABELS = {
  mul: ['威力', (v) => `×${v}`], rate: ['威力', (v) => `${Math.round(v * 100)}`], mana: ['消費魔力', (v) => `${v}`],
  steps: ['踏み込み', (v) => `${v}マス`], len: ['長さ', (v) => `${v}マス`], range: ['届く距離', (v) => `${v}マス`], dist: ['距離', (v) => `${v}マス`],
  stun: ['ひるませる', (v) => `${v}ターン`], push: ['押し返す', (v) => `${v}マス`], side: ['方向', (v) => `${1 + v * 2}方向`], wide: ['炎の広がり', (v) => (v >= 1 ? '大きな十字' : '十字')],
  turns: ['続く', (v) => `${v}ターン`], mpRate: ['回復', (v) => `${Math.round(v * 100)}%`], densityMul: ['濃さが残る', (v) => `${Math.round(v * 100)}%`],
  evade: ['避ける', (v) => `+${Math.round(v * 100)}%`], def: ['防御力', (v) => `+${v}`], drainMul: ['吸われる経験値', (v) => `${Math.round(v * 100)}%`], gaugeDrop: ['ゲージを下げる', (v) => `${v}`]
};

/**
 * スキルのレベル from → to で変わるもの：[{ label, before, after, unlock }]（unlock：0 から増えた＝新しく付く）
 *   例：旋風斬り Lv2 → 3 は「押し返す なし → 1マス（新しく）」
 */
export function skillLevelDiff(B, id, from, to, manaMul = 1, maxMana = undefined) {
  const a = skillParams(B, id, from, manaMul, maxMana);
  const b = skillParams(B, id, to, manaMul, maxMana);
  const out = [];
  for (const [k, [label, fmt]] of Object.entries(DIFF_LABELS)) {
    if (a[k] === undefined && b[k] === undefined) continue;
    if (a[k] === b[k]) continue;
    const unlock = !(a[k] > 0) && b[k] > 0 && INT_FIELDS.has(k);
    out.push({ label, before: unlock ? 'なし' : fmt(a[k] ?? 0), after: fmt(b[k] ?? 0), unlock });
  }
  return out;
}

/** レベルのあるスキルか（押して使うスキル。武器技は Lv5 まで・汎用は Lv3 まで） */
export function skillHasLevels(skill) {
  return Boolean(skill?.active && skill.max > 1);
}
