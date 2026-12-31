// File: src/data/lineages.js
// 系統（docs/skill-web.md 2 章）。系統の中で、スキルウェブの育ちが伝わる。
//   2026-11-28：人数を決めずに持つ。系統ごとの members（いる子の ID の並び）だけを書けば、
//     人数・全体図の席・系統の中央のノードの段・陣形の人数は、すべてそこから決まる（何人になってもよい）。
//   子を足す：その系統の members に ID を 1 つ足す。消す：members から外す（敵の一覧に無い ID は、自動で飛ばす）
//   planned：まだいない子の席（後のステージのボスなど）。全体図に空き席として描く。いる子になったら members へ移す
//   boss：系統のボスの ID（members の中の 1 人。全体図で、系統の最後の席に置く）
import { ENEMIES_BY_ID } from './enemies.js';

export const LINEAGES = {
  thief: { name: 'シーフ', color: '#ffd36b', members: ['thiefChan', 'hipThief', 'pirate'] },
  imp: { name: '小悪魔', color: '#ff4f9a', members: ['kissDevil', 'pinkBreathImp', 'soleImp', 'twinAngel', 'smugAngel', 'fallingAngel', 'copyImp', 'collarImp', 'nurseImp', 'lickClerk', 'powderImp'] },
  maid: { name: 'メイド', color: '#8fa3c8', members: ['jitoMaid', 'nekoMaid', 'twinDevil', 'brattyMaid', 'wetMaid', 'skirtMaid', 'headMaid', 'pandaMaid', 'padlockMaid', 'heartHandsMaid', 'pafuMaid', 'shoeCat', 'tapeCat', 'maidAlly'], boss: 'headMaid' },
  succubus: { name: 'サキュバス', color: '#b85cff', members: ['bustSuccubus', 'traineeSuccubus', 'witchSuccubus', 'shrinkWitch', 'gooGirl', 'secretarySucc', 'glassSaint', 'queenSucc', 'whiteSucc', 'peachHorn', 'violetHorn', 'clawFiend', 'cleavageWitch', 'rougeVampire', 'roseWitch', 'parasolSuccubus', 'pinkSaint'], boss: 'pinkSaint' },   // 2026-12-05：最終ボスの席に、慈愛の聖女
  gal: { name: 'ギャル', color: '#ff9fc8', members: ['peachGal', 'plumpGal', 'meltBunny', 'clingBunny', 'tamer', 'crestGal', 'goldBikini', 'liftGal', 'railingGal', 'gyaruAlly'] },
  onee: { name: 'おねえさん', color: '#ffc6dc', members: ['sweetOnee', 'bustOnee', 'hipOnee', 'pamperOnee', 'hoseOnee', 'milkMama', 'lickOnee', 'crowdOnee', 'rainOnee', 'hipDropNurse', 'thighSensei', 'stringSensei', 'beddingOnee', 'nailArtist', 'chinaAlly'] },
  fallen: { name: '堕ちた冒険者', color: '#9fe3ff', members: ['fallenSister', 'fallenDancer', 'hypnoSister', 'maskedNun', 'fallenPaladin', 'thighClampAdventurer'] },
  idol: { name: 'アイドル・プリンセス', color: '#ffb36b', members: ['nigiIdol', 'loveBunny', 'pleadBunny', 'veilDancer', 'bellGirl', 'kissmarkCheer', 'fanserviceIdol', 'jewelSeer', 'windupLady', 'ferryCaptain', 'princess'], boss: 'princess' },
  bunny: { name: 'バニー', color: '#e6c8ff', members: ['sexyBunny', 'thighBunny', 'kissBunny', 'bigHipBunny', 'backBunny', 'scentBunny', 'squatBunny', 'candyBunny', 'sweetsBunny', 'wrapBunny', 'casinoBunny'], boss: 'casinoBunny' },
  // 魔物娘（2026-12-01。ステージ 4 から）：狐の 3 人と、動く人形。千年の狐が系統のボス。ステージ 5 以降の魔物娘も、ここに足す
  monster: { name: '魔物娘', color: '#e8a060', members: ['latexDoll', 'bustFox', 'peonyFox', 'oldFox', 'hushCat', 'dragonMiko', 'sealNymph', 'yuFox', 'bosomMiko', 'flowerWolf', 'loverAlly'], boss: 'oldFox' },
  // 学園（2026-12-05。最後のステージから）：魔導師・委員長・いじめっ子。上級生が系統のボス
  school: { name: '学園', color: '#c08060', members: ['dropoutMage', 'prefect', 'bully', 'hipSwayDancer', 'brushSensei', 'toeGymnast', 'stockingHonor', 'flickRunner', 'pressChemist', 'heartbeatLibrarian', 'kneadKickSwimmer', 'bustPresident', 'seniorWitch'], boss: 'seniorWitch' }   // 2026-12-18：サキュバス学園の子も（docs/academy/design.md）
};
export const LINEAGE_IDS = Object.keys(LINEAGES);

// 敵の一覧に無い ID（消した子）は飛ばす
const alive = (id) => Boolean(ENEMIES_BY_ID[id]);

/** その系統の、いまいる子（並び順。ボスは最後） */
export function lineageMembers(lin) {
  const L = LINEAGES[lin];
  if (!L) return [];
  const list = (L.members ?? []).filter(alive);
  return L.boss && list.includes(L.boss) ? [...list.filter((id) => id !== L.boss), L.boss] : list;
}

/** 系統の人数（いる子だけ。まだいない子の席は数えない） */
export function lineageSize(lin) {
  return lineageMembers(lin).length;
}

/** 陣形になる人数（系統の人数。2 人から 8 人まで：まわり 8 マスに入る数） */
export function formationSize(lin) {
  return Math.max(2, Math.min(8, lineageSize(lin)));
}

/** 陣形の名前（人数から） */
export function formationName(lin) {
  const n = formationSize(lin);
  const shape = { 2: 'ふたり並び', 3: '三角', 4: '菱形', 5: '星', 6: '環' }[n] ?? '大きな輪';
  return `${LINEAGES[lin]?.name ?? ''}の${shape}（${n} 人）`;
}

// 系統の中央のノード（どの系統にも 1 つ）：系統の子たちのウェブの、開いたノードの合計で段が開く。段ごとに、その系統の子すべての吸う量が増える
//   段の目安は、人数から決める（1 人あたり CORE_PER の点。人数が変わっても、1 人ぶんの重さは同じ）
const CORE_PER = [10 / 3, 25 / 3, 15, 23.5];
const CORE_NAMES = {
  thief: '盗賊団の掟', imp: '小悪魔の悪だくみ', maid: 'メイドの誓い', succubus: '淫夢の玉座', gal: 'ギャルのノリ',
  onee: 'おねえさんの包容', fallen: '堕落の契り', idol: 'ステージの熱狂', bunny: 'バニーの舞台', monster: '魔物娘の宴'
};
export const LINEAGE_CORES = {};

// 連携（全体図に線で描く。戦闘での動きは battle/combatLink.js）。pair：異なる系統の 2 人（全体図で、2 人を向かい合わせに置く）
//   同じ系統の連携は、まわり 8 マスに同じ系統の子が 2 人から。系統の人数（formationSize）がそろうと陣形
export const WEB_LINKS = [
  { kind: 'pair', a: 'thiefChan', b: 'kissDevil', name: '前後挟み撃ち' },
  { kind: 'pair', a: 'nekoMaid', b: 'hipThief', name: '盗み食い同盟' }
];
// 全体図で、向かい合わせに置く 2 人（連携ではない。並びだけ）：系統の違う双子
export const WEB_NEIGHBORS = [['twinAngel', 'twinDevil']];
// 姉妹（2026-11-29）：片方が湧くと、もう片方も一緒に湧きやすい（battle/combatSynergy.js の synergyInvite）
export const SISTERS = [['twinAngel', 'twinDevil']];

/**
 * 全体図の席：{ lineage, n（系統の中の番号）, id（いる子。まだいない席は null）, role（'boss'・'final'）, label（まだいない席の名前） }
 *   いる子のあとに、まだいない席（planned）を並べる。位置は ui/webWorld.js が人数から決める
 */
export const WEB_SLOTS = [];
const LINEAGE_OF = new Map();   // 子の ID → 系統（rebuildLineages で作る）

/** 席と段の目安を、members から作り直す（読み込みのときに 1 回。テストで members を変えたときも） */
export function rebuildLineages() {
  WEB_SLOTS.length = 0;
  LINEAGE_OF.clear();
  for (const lin of LINEAGE_IDS) {
    const L = LINEAGES[lin];
    const ids = lineageMembers(lin);
    ids.forEach((id, n) => { WEB_SLOTS.push({ lineage: lin, n, id, role: id === L.boss ? 'boss' : null }); if (!LINEAGE_OF.has(id)) LINEAGE_OF.set(id, lin); });
    (L.planned ?? []).forEach((pl, k) => WEB_SLOTS.push({ lineage: lin, n: ids.length + k, id: null, role: pl.role ?? null, label: pl.label ?? null }));
    const size = Math.max(1, ids.length);
    LINEAGE_CORES[lin] = { name: CORE_NAMES[lin] ?? `${L.name}の絆`, desc: `${L.name}全員の吸う量が増える`, at: CORE_PER.map((k) => Math.max(1, Math.round(k * size))), drainPer: 0.05 };
  }
}
rebuildLineages();

/** その子の系統（無ければ null） */
export function lineageOf(id) {
  return LINEAGE_OF.get(id) ?? null;
}

/** 同じ系統の、いまいる子（自分は除く） */
export function lineageMates(id) {
  const lin = lineageOf(id);
  return lin ? lineageMembers(lin).filter((x) => x !== id) : [];
}
