// File: src/data/runSkills.js
// その冒険（ラン）だけの技能。敵を balance.runSkills.everyKills 体倒すごとに、offer 個から 1 つ選べる（選ばなくてもいい）。
//   max：何回まで取れるか / once：一度きり（取ったら消える効果） / when：選択肢に出る条件
//   weapon：その武器を持っているときだけ出る（data/weapons.js。拠点の「◯の熟練」で増える）
//   active：押して使う「スキル」。左上の枠に並び、クリックか 1〜4 キーで使う。
//           2026-11-24：枠は武器技 2 つ（固有技・範囲技。冒険のはじめから持っている）＋ 汎用スキル otherSlots 枠。
//           武器技は、技能を選ぶときに「Lv+1」が出る（levels.weaponMax まで）。汎用スキルは、もう一度選ぶとレベルが上がる（levels.max まで）
//           クールダウンは balance.runSkills.active[id].cooldown（強いものほど長い）。効き目は battle/combatSkills.js・combatWeaponSkills.js
//   数値は balance.js の runSkills.values / runSkills.active。常時の効き目は battle/heroBonus.js
//   スキルレベル：武器以外のスキルは、もう一度選ぶとレベルが上がる（balance.runSkills.levels。最大 max）。効き目が強くなり、クールダウンが縮む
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
  { id: 'attackCap', name: '攻撃上限アップ', icon: '▲', max: 2, desc: (v) => `攻撃力 +${pct(v.attackCap)}（どの武器でも）` },
  { id: 'mpUp', name: '忍耐の泉', icon: '◆', max: 3, desc: (v) => `我慢の最大値 +${v.mpUp}（この冒険のあいだ）。我慢も ${v.mpUp} 回復する` },
  { id: 'drainGuard', name: 'かたい守り', icon: '◇', max: 3, desc: (v) => `防御力 +${v.drainGuard}（削られる我慢が減る）` },
  { id: 'coolHead', name: '冷静な頭', icon: '❄', max: 2, desc: (v) => `いまの経験値の濃さを半分にする。この冒険のあいだ、濃くなる量 -${pct(v.coolHead)}` },
  { id: 'killHeal', name: '勝利の一息', icon: '♪', max: 2, desc: (v) => `敵を倒すたび、我慢が最大値の ${pct(v.killHeal)} 回復する` },
  { id: 'heartGuard', name: '心の盾', icon: '♡', max: 2, desc: (v) => `すべてのチャームポイントへの耐性 +${v.heartGuard}（吸われる量にだけ効く。脱出のクリック数は変わらない）` },
  { id: 'quickMind', name: '早い立ち直り', icon: '⟲', max: 2, desc: (v) => `すべてのスキルのクールダウン -${pct(v.quickMind)}` },
  { id: 'keenEye', name: '見切りの目', icon: '◎', max: 2, desc: (v) => `敵の技を避ける確率 +${pct(v.keenEye)}` },
  { id: 'calmBreath', name: '静かな呼吸', icon: '〜', max: 2, desc: (v) => `拘束されていないとき、毎ターン我慢が最大値の ${pct(v.calmBreath)} 回復する` },

  // ---- 武器の能力（その武器のときだけ） ----
  { id: 'swordEdge', weapon: 'sword', name: '剣の冴え', icon: '⚔', max: 2, desc: (v) => `剣の攻撃力 +${pct(v.swordEdge)}` },
  { id: 'swordCombo', weapon: 'sword', name: '剣の連撃', icon: '⚔', max: 2, desc: (v) => `剣の連撃率 +${pct(v.swordCombo)}` },
  { id: 'swordChain', weapon: 'sword', name: '連撃の極意', icon: '⚔', max: 2, desc: (v) => `連撃が続けて起こる上限 +${v.swordChain}` },
  { id: 'fistPower', weapon: 'fist', name: '重い拳', icon: '✊', max: 2, desc: (v) => `拳の攻撃力 +${pct(v.fistPower)}` },
  { id: 'fistCombo', weapon: 'fist', name: '拳の連撃', icon: '✊', max: 2, desc: (v) => `拳の連撃率 +${pct(v.fistCombo)}` },
  { id: 'steadyHand', weapon: 'fist', name: '触れない拳', icon: '✋', max: 2, desc: (v) => `拳で攻撃したとき、チャームポイントに触れてしまう確率 -${pct(v.steadyHand)}` },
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
  { id: 'lunge', weapon: 'sword', tech: 'sig', name: '踏み込み斬り', icon: '⚡', active: true, color: '#ffe066', desc: (v, a) => `向いている方向へ最大 ${a.lunge.steps} マス踏み込み、前 3 マスを斬る（攻撃力 ×${a.lunge.mul}${stun(a.lunge)}）` },
  { id: 'whirl', weapon: 'sword', tech: 'area', name: '旋風斬り', icon: '✺', active: true, color: '#ffe066', desc: (v, a) => `まわり 8 マスの敵すべてを斬る（攻撃力 ×${a.whirl.mul}${push(a.whirl)}）` },
  { id: 'seiken', weapon: 'fist', tech: 'sig', name: '正拳', icon: '✊', active: true, color: '#ffb36b', desc: (v, a) => `正面の 1 体に、攻撃力 ×${a.seiken.mul} の一撃（触れてしまわない${stun(a.seiken, '・')}）` },
  { id: 'hakkei', weapon: 'fist', tech: 'area', name: '発勁', icon: '◉', active: true, color: '#ffcf8a', desc: (v, a) => `正面の 1 体を ${Math.floor(a.hakkei.push)} マス吹き飛ばし、${Math.floor(a.hakkei.stun)} ターンひるませる（攻撃力 ×${a.hakkei.mul}）` },
  { id: 'thrust', weapon: 'spear', tech: 'sig', name: '突進突き', icon: '➤', active: true, color: '#9fd8ff', desc: (v, a) => `向いている方向の直線 ${a.thrust.len} マスを貫く（攻撃力 ×${a.thrust.mul}${stun(a.thrust)}）` },
  { id: 'sweep', weapon: 'spear', tech: 'area', name: '薙ぎ払い', icon: '☰', active: true, color: '#bfe6ff', desc: (v, a) => `前 3 マスと、その先の 3 マスをまとめて払う（攻撃力 ×${a.sweep.mul}${push(a.sweep)}）` },
  { id: 'pierceShot', weapon: 'bow', tech: 'sig', name: '貫通矢', icon: '➶', active: true, color: '#c8f7a8', desc: (v, a) => `向いている方向の直線 ${a.pierceShot.range} マスの敵を、すべて射抜く（攻撃力 ×${a.pierceShot.mul}${stun(a.pierceShot)}）` },
  { id: 'spreadShot', weapon: 'bow', tech: 'area', name: '拡散矢', icon: '⋘', active: true, color: '#c8f7a8', desc: (v, a) => `向いている方向と、その両側の ${1 + Math.floor(a.spreadShot.side) * 2} 方向へ射る（攻撃力 ×${a.spreadShot.mul}）` },
  { id: 'flamePillar', weapon: 'staff', tech: 'sig', name: '炎の柱', icon: '♨', active: true, color: '#ff9a6b', desc: (v, a) => `${a.flamePillar.range} マス以内のいちばん近い子を中心に、${(a.flamePillar.wide ?? 0) >= 1 ? '大きな' : ''}十字に炎が立つ（攻撃力 ×${a.flamePillar.mul}）` },
  { id: 'purgeLight', weapon: 'staff', tech: 'area', name: '浄化の光', icon: '✺', active: true, color: '#ffffff', desc: (v, a) => `見えている子すべてに光（攻撃力 ×${a.purgeLight.mul}${stun(a.purgeLight)}）。自分の状態異常も消える` },

  // ---- 負けの証のスキル（2026-11-27。data/defeatMarks.js）：選択肢には出ない。枠をふさいで、外せない。押しても損しかない ----
  { id: 'pressSelf', name: '押し付け自慰', icon: '祈', active: true, cursed: true, color: '#d9b8ff', max: 1, when: () => false,
    desc: (v, a) => `清楚なシスターが隣にいるときだけ押せる。自分から胸を押し付けて、経験値を出してしまう（彼女が汚れて、強くなる。主人公には何も良いことがない）` },

  // ---- 汎用スキル（押して使う。枠は otherSlots。クールダウンの短い順） ----
  // 動く・逃げる
  { id: 'backstep', move: true, name: '飛び退き', icon: '⇤', active: true, color: '#e6ffd6', desc: (v, a) => `向いている方向の反対へ、最大 ${a.backstep.dist} マス飛び退く（向きはそのまま）` },
  { id: 'sprint', move: true, name: '駆け抜け', icon: '≫', active: true, color: '#ffe9a8', desc: (v, a) => `向いている方向へ、まっすぐ最大 ${a.sprint.dist} マス走る（敵の手前で止まる）` },
  { id: 'vault', move: true, name: '跳躍', icon: '⤒', active: true, color: '#dff3ff', desc: (v, a) => `向いている方向へ ${a.vault.dist} マス跳ぶ（間に敵がいても越えられる）` },
  { id: 'swap', move: true, name: '入れ替わり', icon: '⇄', active: true, color: '#ff9bd0', desc: (v, a) => `${a.swap.range} マス以内のいちばん近い子と、場所を入れ替える（その子は ${Math.floor(a.swap.stun)} ターン戸惑う）` },
  { id: 'stealth', move: true, name: '気配消し', icon: '☾', active: true, color: '#b9a6ff', desc: (v, a) => `${a.stealth.turns} ターンのあいだ、隣に来るまで敵に気づかれない（匂いでも見つからない）` },
  { id: 'blink', move: true, name: '瞬間移動', icon: '➹', active: true, color: '#9ff0ff', desc: (v, a) => `${a.blink.minDist} マス以上離れた、近くに敵のいない場所へ跳ぶ` },
  // 整える
  { id: 'heal', name: '癒しの祈り', icon: '✚', active: true, color: '#7dffb0', desc: (v, a) => `我慢を最大値の ${pct(a.heal.mpRate)} 回復する` },
  { id: 'coolSplash', name: '冷や水', icon: '≈', active: true, color: '#7fd0ff', desc: (v, a) => `経験値の濃さを ${pct(1 - a.coolSplash.densityMul)} 下げる` },
  // 守る
  { id: 'mikiri', name: '見切り', icon: '⟡', active: true, color: '#c8f0ff', desc: (v, a) => `${a.mikiri.turns} ターンのあいだ、敵の技を避ける確率 +${pct(a.mikiri.evade)}` },
  { id: 'steadfast', name: '不動の心', icon: '⛰', active: true, color: '#ffd6a0', desc: (v, a) => `いまの状態異常を消し、蓄積デバフのゲージを ${a.steadfast.gaugeDrop} 下げる。${a.steadfast.turns} ターンのあいだ、新しい状態異常にかからない` },
  { id: 'barrier', name: '聖なる結界', icon: '◈', active: true, color: '#fff0a0', desc: (v, a) => `${a.barrier.turns} ターンのあいだ、防御力 +${a.barrier.def}・吸われる経験値 -${pct(1 - a.barrier.drainMul)}` },
  // 止める・攻める
  { id: 'flash', name: '閃光', icon: '☀', active: true, color: '#fff6a8', desc: (v, a) => `${a.flash.range} マス以内の見えている敵を、${a.flash.stun} ターンひるませる（動けない）` },
  { id: 'seal', name: '封印の印', icon: '⊘', active: true, color: '#e0c0ff', desc: (v, a) => `${a.seal.range} マス以内のいちばん近い見えている敵に印。${a.seal.turns} ターンのあいだ、技も拘束も使えず、ついてくるだけになる` },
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
function stun(A, sep = '。') {
  return (A.stun ?? 0) >= 1 ? `${sep}当たった子を ${Math.floor(A.stun)} ターンひるませる` : '';
}
function push(A) {
  return (A.push ?? 0) >= 1 ? `。当たった子を ${Math.floor(A.push)} マス押し返す` : '';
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
  return RUN_SKILLS.filter((s) => s.active   // 2026-11-24：常に効く技能は、レリック（宝箱）になった
    && (have[s.id] ?? 0) < s.max
    && (!s.when || s.when(have, run))
    && (!s.weapon || (s.weapon === weapon && pool.has(s.id)))
    && slotOpenFor(run, B, s));
}

/**
 * レベル level のスキルの数値（balance.runSkills.active に levels.grow を足し、クールダウンを levels.cdCut ずつ縮める）
 *   もとが整数の値（ターン・マス）は、切り捨てて整数のまま
 */
export function skillParams(B, id, level = 1) {
  const base = B.runSkills.active[id] ?? {};
  const L = B.runSkills.levels;
  const tech = Boolean(RUN_SKILLS_BY_ID[id]?.weapon);   // 武器技：weaponMax まで・縮み方は weaponCdCut
  const k = Math.max(0, Math.min(tech ? L.weaponMax : L.max, level) - 1);
  const out = { ...base };
  for (const [f, d] of Object.entries(L.grow[id] ?? {})) {
    const b0 = base[f] ?? 0;
    const v = b0 + d * k;
    out[f] = INT_FIELDS.has(f) ? Math.floor(v + 1e-9) : Math.round(v * 1000) / 1000;
  }
  if (base.cooldown) out.cooldown = Math.max(1, Math.round(base.cooldown * (1 - (tech ? L.weaponCdCut : L.cdCut) * k)));
  return out;
}

/** スキルの種類の名前：固有技・範囲技（拳は武器技）・汎用・汎用・動き・武器の能力 */
export function skillKindName(s) {
  if (!s.active) return s.weapon ? '武器の能力' : '';
  if (s.tech) return s.tech === 'sig' ? '固有技' : s.weapon === 'fist' ? '武器技' : '範囲技';
  return s.move ? '汎用・動き' : '汎用';
}
/** 効き目の文（数値入り）。level：そのレベルの数値で（候補では、次のレベル） */
export function skillEffect(skill, B, level = 1) {
  const R = B.runSkills;
  return skill.desc(R.values, skill.active ? { ...R.active, [skill.id]: skillParams(B, skill.id, level) } : R.active);
}
/** 説明文：種類・効き目・クールダウンを 1 行に（店・ログ） */
export function runSkillDesc(skill, B, level = 1) {
  const kind = skillKindName(skill);
  const text = `${kind ? `【${kind}】` : ''}${skillEffect(skill, B, level)}`;
  return skill.active ? `${text}。使うと ${skillParams(B, skill.id, level).cooldown} ターン使えない` : text;
}

// 次のレベルで変わるものの名前（skillLevelDiff）。fmt：値の見せ方
const DIFF_LABELS = {
  mul: ['威力', (v) => `×${v}`], rate: ['威力', (v) => `${Math.round(v * 100)}`], cooldown: ['クールダウン', (v) => `${v}ターン`],
  steps: ['踏み込み', (v) => `${v}マス`], len: ['長さ', (v) => `${v}マス`], range: ['届く距離', (v) => `${v}マス`], dist: ['距離', (v) => `${v}マス`],
  stun: ['ひるませる', (v) => `${v}ターン`], push: ['押し返す', (v) => `${v}マス`], side: ['方向', (v) => `${1 + v * 2}方向`], wide: ['炎の広がり', (v) => (v >= 1 ? '大きな十字' : '十字')],
  turns: ['続く', (v) => `${v}ターン`], mpRate: ['回復', (v) => `${Math.round(v * 100)}%`], densityMul: ['濃さが残る', (v) => `${Math.round(v * 100)}%`],
  evade: ['避ける', (v) => `+${Math.round(v * 100)}%`], def: ['防御力', (v) => `+${v}`], drainMul: ['吸われる経験値', (v) => `${Math.round(v * 100)}%`], gaugeDrop: ['ゲージを下げる', (v) => `${v}`]
};

/**
 * スキルのレベル from → to で変わるもの：[{ label, before, after, unlock }]（unlock：0 から増えた＝新しく付く）
 *   例：旋風斬り Lv2 → 3 は「押し返す なし → 1マス（新しく）」
 */
export function skillLevelDiff(B, id, from, to) {
  const a = skillParams(B, id, from);
  const b = skillParams(B, id, to);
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
