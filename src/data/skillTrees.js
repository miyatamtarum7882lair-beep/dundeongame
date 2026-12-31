// File: src/data/skillTrees.js
// 敵ごとのスキルツリー（docs/rework-plan.md 5 章）。中身は子ごとのキャラ設計書から書く。
//   枝 3 本 × 5 段と、3 本が 5 段に届くとひらく「魔性」。進み具合はゲームをまたいで残る（persistent.skillTrees）
//   点の入り方：絶頂のしかた・負け方ごとに balance.js の climaxKinds・skillTree.defeat。深い絶頂は ×deepClimax.pointMul
//   処理は battle/skillTree.js（点・段・効果）と battle/combatTree.js（戦闘の中の演出）
//
// 書き方
//   charm / cruel / tease：段の配列（5 つ。1 段目から）。complete：魔性
//   段 = { name, desc, effects: [効果, ...] }
//   効果
//     { kind: 'skill', id }            技を覚える（data/skills.js の技。特殊攻撃・拘束技どちらも）
//     { kind: 'mul', key, value }      倍率。key は drain（MP・経験値を吸う量）・climaxDrain（絶頂の瞬間の吸い上げ）
//     { kind: 'flag', id }             その子だけのしくみを開く（battle/girls/<子のID>.js が treeFlag で見る）
//     { kind: 'talent', id }           素質（data/girlTalents.js）。ここには書かない：数が増えるだけの大きなノードに、あとから置く
//   branchNames：画面に出す枝の名前を、その子だけのものにする（中身の分類は 魅力・凶悪・意地悪 のまま）
//   favorite：得意な絶頂（その種類で果てさせると、点が skillTree.favoriteMul 倍）
//   points：絶頂の種類ごとの点を、その子だけ変える（例: { gaze: { charm: 3 } }）

export const BRANCHES = {
  charm: { label: '魅力', color: '#ff7bb5', desc: 'その子の魅力が際立つ。見とれ・誘惑・チャームポイント' },
  cruel: { label: '凶悪', color: '#b85cff', desc: '吸う量・拘束・とどめが凶悪になる' },
  tease: { label: '意地悪', color: '#ffd36b', desc: '焦らし・うその予告・弱点を突く。意地悪になる' }
};
export const BRANCH_IDS = Object.keys(BRANCHES);

// スキルウェブ（docs/skill-web.md）：枝の 1〜4 段目がゾーン、5 段目が「隣のゾーンとの間のブリッジ」、魔性が中央。
//   ゾーン：チャームポイント ← 魅力の枝 ／ 系統 ← 凶悪の枝 ／ 固有 ← 意地悪の枝
//   ブリッジ：a のゾーンと b のゾーンが両方とも伸びきると開く（中身は a の枝の 5 段目）。3 つとも開くと中央（魔性）
export const ZONES = {
  charm: { label: 'チャームポイント', color: '#ff7bb5' },
  cruel: { label: '系統', color: '#b85cff' },
  tease: { label: '固有', color: '#ffd36b' }
};
export const ZONE_SIZE = 4;
// 2026-12-14：ウェブが進んだ理由のひとこと（戦闘の知らせ「ウェブ♡ わざと」。battle/combatTree.js の webDeed）
export const WEB_DEED_WHY = { accept: '乗った', deliberate: 'わざと', timeout: '黙ってた', lured: '自分から', showTouch: '触れた', showTouchInvited: '触れた', bindIdle: 'もがかない', crit: '急所' };
// 全体図の「進む条件」（ゾーンごと。balance.web.deeds の点の入り方と同じ）。果てるのが、いちばん大きい（3 つとも）
export const WEB_GROW_HINT = {
  charm: '誘いに乗る・わざと当たる・自分から食らう・見せつけに触る',
  cruel: 'わざと当たる・自分から食らう・急所に当たる・拘束でもがかない',
  tease: '誘いに乗る・黙っている・拘束でもがかない'
};
// 小さなノード（数値の補正）：ゾーンの大きなノードから枝分かれする。どの子も同じ（大きなノードの間で開く）
//   i 番目は、大きなノード i と i+1 の間の点で開く（4 つ目は、大きなノード 4 とブリッジの間）
export const MINOR_NODES = {
  charm: [
    { name: '甘い視線', desc: '吸う量 +2%', effects: [{ kind: 'mul', key: 'drain', value: 1.02 }] },
    { name: '香りの記憶', desc: '吸う量 +2%', effects: [{ kind: 'mul', key: 'drain', value: 1.02 }] },
    { name: '見とれさせ上手', desc: '吸う量 +2%', effects: [{ kind: 'mul', key: 'drain', value: 1.02 }] },
    { name: '魅了の余韻', desc: '吸う量 +2%', effects: [{ kind: 'mul', key: 'drain', value: 1.02 }] }
  ],
  cruel: [
    { name: '搾り取る手つき', desc: '絶頂の瞬間の吸い上げ +2%', effects: [{ kind: 'mul', key: 'climaxDrain', value: 1.02 }] },
    { name: '離さない力', desc: '絶頂の瞬間の吸い上げ +2%', effects: [{ kind: 'mul', key: 'climaxDrain', value: 1.02 }] },
    { name: '底まで吸う', desc: '絶頂の瞬間の吸い上げ +2%', effects: [{ kind: 'mul', key: 'climaxDrain', value: 1.02 }] },
    { name: '一滴残らず', desc: '絶頂の瞬間の吸い上げ +3%', effects: [{ kind: 'mul', key: 'climaxDrain', value: 1.03 }] }
  ],
  tease: [
    { name: 'くすくす笑い', desc: '吸う量 +1%・絶頂の瞬間 +1%', effects: [{ kind: 'mul', key: 'drain', value: 1.01 }, { kind: 'mul', key: 'climaxDrain', value: 1.01 }] },
    { name: 'じらしの間', desc: '吸う量 +1%・絶頂の瞬間 +1%', effects: [{ kind: 'mul', key: 'drain', value: 1.01 }, { kind: 'mul', key: 'climaxDrain', value: 1.01 }] },
    { name: '弱いところ探し', desc: '吸う量 +1%・絶頂の瞬間 +1%', effects: [{ kind: 'mul', key: 'drain', value: 1.01 }, { kind: 'mul', key: 'climaxDrain', value: 1.01 }] },
    { name: '意地悪な観察', desc: '吸う量 +2%・絶頂の瞬間 +2%', effects: [{ kind: 'mul', key: 'drain', value: 1.02 }, { kind: 'mul', key: 'climaxDrain', value: 1.02 }] }
  ]
};

export const BRIDGES = [
  { id: 'charm', a: 'charm', b: 'cruel' },
  { id: 'cruel', a: 'cruel', b: 'tease' },
  { id: 'tease', a: 'tease', b: 'charm' }
];

/** その子の枝の名前（branchNames があれば、それ） */
export function branchLabel(speciesId, branch) {
  return SKILL_TREES[speciesId]?.branchNames?.[branch] ?? BRANCHES[branch]?.label ?? branch;
}

// 5 人の中身は data/girlWebs.js（2026-11 の見直し）
import { WEB_CORES } from './webCores.js';
import { autoTree } from './girlWebAuto.js';
import { LINEAGE_IDS, lineageMembers } from './lineages.js';
import { THIEF_TREE, KISS_TREE, PEACH_TREE, MAID_TREE, SWEET_TREE } from './girlWebs.js';
import { SISTER_TREE, DANCER_TREE, IMP_TREE, SUCC_TREE, PLUMP_TREE } from './girlWebs2.js';
import { NEKO_TREE, SOLE_TREE, BUNNY_TREE, TRN_TREE, BO_TREE, HO_TREE, HTH_TREE, IDOL_TREE, TB_TREE, HIME_TREE } from './girlWebs3.js';
import { KIWAMI12 } from './kiwami12.js';
import { WCH_TREE, KB_TREE, HYP_TREE, TWA_TREE, TWD_TREE, MLT_TREE, BH_TREE, PLD_TREE, BK_TREE, LV_TREE, PMP_TREE, SHR_TREE, GOO_TREE, CL_TREE, CAS_TREE } from './girlWebs4.js';

import { STAGE4_TREES } from './girlWebs5.js';
import { STAGE5_TREES } from './girlWebs6.js';
import { FOUR_TREES } from './girlWebsFour.js';
import { plantTalents } from './girlTalents.js';

export const SKILL_TREES = {
  thiefChan: THIEF_TREE,
  kissDevil: KISS_TREE,
  peachGal: PEACH_TREE,
  jitoMaid: MAID_TREE,
  sweetOnee: SWEET_TREE,
  fallenSister: SISTER_TREE,
  fallenDancer: DANCER_TREE,
  pinkBreathImp: IMP_TREE,
  bustSuccubus: SUCC_TREE,
  plumpGal: PLUMP_TREE,
  // ステージ 2（data/girlWebs3.js）
  nekoMaid: NEKO_TREE,
  soleImp: SOLE_TREE,
  sexyBunny: BUNNY_TREE,
  traineeSuccubus: TRN_TREE,
  bustOnee: BO_TREE,
  hipOnee: HO_TREE,
  hipThief: HTH_TREE,
  nigiIdol: IDOL_TREE,
  thighBunny: TB_TREE,
  princess: HIME_TREE,
  // ステージ 3（data/girlWebs4.js）
  witchSuccubus: WCH_TREE, kissBunny: KB_TREE, hypnoSister: HYP_TREE, twinAngel: TWA_TREE, twinDevil: TWD_TREE,
  meltBunny: MLT_TREE, bigHipBunny: BH_TREE, pleadBunny: PLD_TREE, backBunny: BK_TREE, loveBunny: LV_TREE,
  pamperOnee: PMP_TREE, shrinkWitch: SHR_TREE, gooGirl: GOO_TREE, clingBunny: CL_TREE, casinoBunny: CAS_TREE,
  // ステージ 4（data/girlWebs5.js。2026-12-01）
  ...STAGE4_TREES,
  // 最後のステージ（data/girlWebs6.js。2026-12-05）
  ...STAGE5_TREES,
  // もと仲間の 4 人（data/girlWebsFour.js。2026-12-31）
  ...FOUR_TREES
};
// あとから足した子（2026-12-11）：系統（data/lineages.js の members）にいて、ウェブがまだ書かれていない子は、
//   その子の技・しくみからウェブを組み立てる（data/girlWebAuto.js の autoTree）。書いたら、上の一覧に足せば置きかわる
for (const lin of LINEAGE_IDS) for (const id of lineageMembers(lin)) if (!SKILL_TREES[id]) { const t = autoTree(id); if (t) SKILL_TREES[id] = t; }
// 中央「魔性の力」（2026-12-01。data/webCores.js・battle/combatWebCore.js）：どの子の中央にも、その子だけの力を足す
for (const [id, core] of Object.entries(WEB_CORES)) {
  const c = SKILL_TREES[id]?.complete;
  if (!c) continue;
  SKILL_TREES[id].complete = { ...c, desc: `${c.desc}。魔性の力「${core.name}」：${core.desc}`, effects: [...(c.effects ?? []), { kind: 'core', ...core }] };
}
// ステージ 1・2 の子の 3 周目「極み」（2026-11-28。data/kiwami12.js）
for (const [id, node] of Object.entries(KIWAMI12)) if (SKILL_TREES[id]) SKILL_TREES[id].laps = { ...(SKILL_TREES[id].laps ?? {}), 3: node };

// 素質（2026-12-31。data/girlTalents.js）：数が増えるだけだった大きなノードを、見て分かる変化に置きかえる
plantTalents(SKILL_TREES);

// ---- 周回のごほうび（2026-11-28。balance.skillTree.laps）：その周の中央が開くと ----
//   2 周目「必殺技・改」：その子の必殺技（ultimate の技）の吸う量 ×1.4。技の名前に「・改」、チャームポイントの演出が一段派手に
//   3 周目「極み」：その子のいちばんの特徴がきわまる。子ごとの中身は、ウェブの laps[3]（無ければ、吸う量・絶頂の瞬間 ×1.3）
//   どの周も、子のウェブに laps[k] を書けば、その子だけのごほうびにできる
const LAP_DEFAULT = {
  2: { name: '必殺技・改', desc: '必殺技の吸う量 ×1.4。名前に「・改」が付き、演出が一段派手になる', effects: [{ kind: 'ultMul', value: 1.4 }, { kind: 'flag', id: 'lap.kai' }] },
  3: { name: '極み', desc: '吸う量 ×1.3・絶頂の瞬間 ×1.3', effects: [{ kind: 'mul', key: 'drain', value: 1.3 }, { kind: 'mul', key: 'climaxDrain', value: 1.3 }] }
};

/** k 周目の中央のごほうび（{ name, desc, effects }） */
export function lapReward(speciesId, k) {
  const own = SKILL_TREES[speciesId]?.laps?.[k];
  // 4 周目から（2026-11-29）：「極み・◯段」。控えめに、吸う量・絶頂の瞬間 ×1.05
  const base = LAP_DEFAULT[k] ?? (k >= 4 ? { name: `極み・${k - 2}段`, desc: '吸う量 ×1.05・絶頂の瞬間 ×1.05', effects: [{ kind: 'mul', key: 'drain', value: 1.05 }, { kind: 'mul', key: 'climaxDrain', value: 1.05 }] } : null);
  if (!own) return base ?? null;
  // 2 周目の「改」は、子ごとのごほうびにも付ける
  return k === 2 && base ? { ...own, effects: [...base.effects, ...own.effects] } : own;
}
