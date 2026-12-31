// File: src/data/stages.js
// ステージ（拠点から選んで入る冒険の舞台）。名前・説明・開く条件・見た目。数値は balance.js の stages。
//   通常ステージ 7 つは、はじめから好きな順に選べる。過半数を抜けると、最終ステージ（final。淫魔城）の門が開く（2026-12-30。docs/stage-select.md）
//   no：そのステージの子（enemies.js の stage）とつなぐ番号。順番ではないので、画面には出さない（呼ぶときは名前で）
//   ステージごとに、地形の作り（generate.js の layout）・視界・敵の強さ・特別な地面（草むら・花畑）が変わる
//   planned: まだ作っていないステージ（拠点では「準備中」と出す）
import { B } from './balance.js';
import { ENEMIES_BY_ID } from './enemies.js';
import { weakStageTo } from '../battle/weakness.js';
import { STAGE_GUESTS } from './stageGuests.js';
import { castleCalled } from '../battle/castleCall.js';

export const STAGES = [
  {
    id: 'dungeon', no: 1, name: '桃色の地下迷宮', short: '地下迷宮',
    desc: '石造りの部屋と通路。大広間には、甘い霧が漂っている',
    color: '#ff9dcc', bg: '#06050c'
  },
  {
    id: 'meadow', no: 2, name: '甘い香りの草原', short: '草原',
    desc: '森に囲まれた野原と小道。草むらの奥は見えず、花畑の香りは経験値を濃くする',
    color: '#9fe39a', bg: '#0b1a0d'
  },
  {
    id: 'district', no: 3, name: '淫魔の繁華街', short: '繁華街',
    desc: 'ネオンの灯る夜の街。夜が更けるまで出口は開かない。客引き・ネオン看板・夜の店に気をつけて',
    color: '#ff5fd2', bg: '#0a0614'
  },
  {
    id: 'mansion', no: 4, name: '夢見の屋敷', short: '屋敷',
    desc: 'メイドたちが仕える、広いお屋敷。部屋ごとに、魔女の研究室・庭園・狐の社・大浴場……と、場面が変わる',
    color: '#c9a6ff', bg: '#0e0814'
  },
  {
    // 2026-12-15。docs/new-girls-2/east-stage.md。ランダムな街区の 4 階と、最後に楼閣の庭
    id: 'east', no: 6, name: '東洋の町', short: '東洋の町',
    desc: '瓦屋根と提灯の町。露天風呂・宿の座敷・薬屋通り・夜桜の舞台・湖畔の浜……と、階ごとに街区がくじで変わる。最後は楼閣の庭',
    color: '#ff8fa8', bg: '#100a08'
  },
  {
    // 2026-12-19。docs/academy/stage.md。ランダムな区画の 4 階と、最後に生徒会室
    id: 'academy', no: 7, name: 'サキュバス学園', short: '学園',
    desc: '放課後のサキュバス学園。教室棟・保健室と理科室・体育館とグラウンド・プールと臨海の浜・購買と調理室・図書室と音楽室・寮と裏庭の社……と、階ごとに区画がくじで変わる。最後は生徒会室',
    color: '#ff9fc6', bg: '#0c0812'
  },
  {
    // 2026-12-30。docs/new-girls-3/water-city.md。水に浮かぶ白い都。ランダムな区画の 4 階と、最後に月の水殿
    id: 'lagoon', no: 8, name: '花ひらく水の都', short: '水の都',
    desc: '月の夜の、水に浮かぶ白い都。出口は水路の向こう。橋なら遠回り。岸の子の花びらの道なら、まっすぐ渡れる',
    color: '#c9b4ff', bg: '#0a0c1e'
  },
  {
    id: 'brothel', no: 5, name: '淫魔城', short: '淫魔城', final: true,
    desc: '淫魔たちの住む城。6 つの階層を、上へ上へと登っていく。階層は下の階と上の階の 2 枚。西と東の大階段には、見張りが 1 人ずつ。上の階の吹き抜けや落とし穴から落ちれば、下からやり直し。いちばん上で、城の主が待っている',
    color: '#ff6fae', bg: '#14060e'
  }
];

/** 最終ステージ（淫魔城。抜けると、勇者が目を覚ます） */
export const FINAL_STAGE_ID = STAGES.find((s) => s.final).id;
/** 通常ステージ（好きな順に選べる） */
export const NORMAL_STAGES = STAGES.filter((s) => !s.final && !s.planned);
/** 淫魔城の門が開くのに要る、抜けた通常ステージの数（過半数） */
export const FINAL_NEED = Math.floor(NORMAL_STAGES.length / 2) + 1;

export const STAGES_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s]));

export function stageOf(id) {
  return STAGES_BY_ID[id] ?? STAGES[0];
}

/** そのステージに入れるか（デバッグの「すべてのステージを選べる」なら、作ってあるものは全部） */
export function stageUnlocked(persistent, id) {
  const s = STAGES_BY_ID[id];
  if (!s || s.planned) return false;
  if (!s.final || persistent?.debugSettings?.allStages) return true;
  return (persistent?.stageClears?.[id] ?? 0) > 0 || finalGate(persistent).by !== null;   // 1 度抜けた門は、閉じない
}

/** 開いた理由は現在の戦績から毎回求める。負けで開いても、あとから目を覚ませる。 */
export function finalGate(persistent) {
  const total = NORMAL_STAGES.filter((s) => (persistent?.stageClears?.[s.id] ?? 0) > 0).length;
  const n = Math.min(FINAL_NEED, total), left = FINAL_NEED - n;
  const defeats = persistent?.stats?.defeatCount ?? 0;
  const defeatNeed = B.finalGate.defeats, defeatLeft = Math.max(0, defeatNeed - defeats);
  const by = !left ? 'clear' : !defeatLeft ? 'defeat' : null;
  const pips = '♥'.repeat(n) + '♡'.repeat(left);
  const lines = [`クリア ${pips}`, `負け ${Math.min(defeats, defeatNeed)} / ${defeatNeed}`];
  const why = by ? '' : `あと ${left} つクリア、または ${defeatLeft} 回負けると開く`;
  return { n, total, need: FINAL_NEED, left, defeats, defeatNeed, defeatLeft, by, pips, lines, why };
}

function alreadyOpen(p) {
  return p?.stageClears?.[FINAL_STAGE_ID] > 0 || p?.debugSettings?.allStages;
}

export function gateAfterClear(p, stageId) {
  const G = finalGate(p);
  if (STAGES_BY_ID[stageId]?.final || alreadyOpen(p) || G.total > G.need || !G.defeatLeft) return null;
  return { ...G, opened: G.by === 'clear' };
}

export function gateAfterDefeat(p) {
  const G = finalGate(p);
  if (alreadyOpen(p) || !G.left || G.defeats > G.defeatNeed) return null;
  return { ...G, opened: G.by === 'defeat' };
}

/** そのステージの地形・敵の設定（balance.dungeon に、stages[id].dungeon を重ねたもの） */
export function stageDungeon(B, id) {
  const over = B.stages?.[id]?.dungeon;
  return over ? { ...B.dungeon, ...over } : B.dungeon;
}

/**
 * そのステージの、敵ごとの出現の重み（敵ID → 重み）
 *   1. デバッグの「ステージごとの出現頻度」（debugSettings.stageSpawnWeights[stageId]）があれば、それ
 *   2. なければ、共通の出現頻度（debugSettings.enemySpawnWeights）× ステージのよく出る子（balance.stages[id].spawnBias）
 */
/**
 * 満遍なく出す倍率（balance.dungeon.spawnBalance）：これまでに出会った回数が、同じ格（ふつうの子／強敵）の平均より少ないほど大きい
 *   seen：persistent.spawnSeen（種族 → 出会った回数）
 */
export function spawnBalanceMuls(persistent, B, ids) {
  const S = B.dungeon.spawnBalance;
  const out = {};
  if (!S?.enabled) return out;
  const seen = persistent?.spawnSeen ?? {};
  const strongOf = (sp) => Boolean(ENEMIES_BY_ID[sp]?.strong);
  for (const cls of [true, false]) {
    const list = ids.filter((sp) => strongOf(sp) === cls);
    if (!list.length) continue;
    const mean = list.reduce((a, sp) => a + (seen[sp] ?? 0), 0) / list.length;
    for (const sp of list) {
      const m = Math.pow((mean + S.k) / ((seen[sp] ?? 0) + S.k), S.power);
      out[sp] = Math.min(S.max, Math.max(S.min, m));
    }
  }
  return out;
}

/**
 * そのステージに出る子（ENEMIES の stage）。ステージの番号と同じ子がいれば、その子たちだけ。
 *   まだ子のいないステージ（3〜5）は、その番号までの子みんな（作るまでのつなぎ）
 *   淫魔城（2026-12-31）：城の主と、女の子のウェブのいちばん育った子たち（persistent から。battle/castleCall.js）
 */
export function stageRoster(stageId, persistent = null) {
  const S = STAGES_BY_ID[stageId], no = S?.no ?? 1;
  const own = new Set(Object.values(ENEMIES_BY_ID).filter((e) => (e.stage ?? 1) === no).map((e) => e.id));
  if (S?.final) for (const id of castleCalled(persistent, B)) own.add(id);
  if (own.size) return own;
  // 2026-12-15：子のまだいないステージで、仮の顔ぶれ（data/stageGuests.js の fill）があれば、その子たち（東洋の町：6 人を入れるまで）
  const fill = STAGE_GUESTS[stageId]?.fill;
  if (fill) return new Set(fill.filter((id) => ENEMIES_BY_ID[id] && !ENEMIES_BY_ID[id].boss && !ENEMIES_BY_ID[id].npcOnly));
  return new Set(Object.values(ENEMIES_BY_ID).filter((e) => (e.stage ?? 1) <= no).map((e) => e.id));
}

/**
 * ほかのエリアから迷いこむ子（2026-11-23）：自分のステージの子がいるステージにだけ。ボスは来ない。2026-12-05：ステージごとに決めた子（data/stageGuests.js）
 *   ほかのステージの子で、ステージの番号が違う子
 */
export function stageGuests(stageId) {
  const no = STAGES_BY_ID[stageId]?.no ?? 1;
  const all = Object.values(ENEMIES_BY_ID);
  if (!all.some((e) => (e.stage ?? 1) === no)) return new Set();
  // 2026-12-05：ステージごとに決めたゲスト（data/stageGuests.js）。決めていなければ、前のとおり（ステージ 1・2 の子）
  const set = STAGE_GUESTS[stageId]?.girls;
  if (set) return new Set(set.filter((id) => ENEMIES_BY_ID[id] && (ENEMIES_BY_ID[id].stage ?? 1) !== no && !ENEMIES_BY_ID[id].boss && !ENEMIES_BY_ID[id].npcOnly));
  return new Set(all.filter((e) => (e.stage ?? 1) !== no && !e.boss && !e.npcOnly && !e.cloneSpawn && (e.stage ?? 1) <= 2).map((e) => e.id));
}

export function spawnWeightsFor(persistent, B, stageId) {
  const d = persistent?.debugSettings ?? {};
  const roster = stageRoster(stageId, persistent), final = STAGES_BY_ID[stageId]?.final;
  const base = d.enemySpawnWeights ?? {};
  const st = d.stageSpawnWeights?.[stageId] ?? {};
  const bias = B.stages?.[stageId]?.spawnBias;
  const favored = new Set(bias ? [...(bias.species ?? []), ...(bias.groups ?? []).flatMap((g) => bias.groupMembers?.[g] ?? [])] : []);
  const out = {};
  const balance = final ? {} : spawnBalanceMuls(persistent, B, B.dungeon.enemySpecies.filter((sp) => (st[sp] ?? base[sp] ?? 1) > 0));   // 満遍なく（淫魔城は、育った子ほど出る。地図ごとの重みは castleCall.js の castleWeights）
  for (const sp of B.dungeon.enemySpecies) {
    if (!roster.has(sp)) { out[sp] = 0; continue; }   // ほかのステージの子は出ない
    if (ENEMIES_BY_ID[sp]?.boss && !ENEMIES_BY_ID[sp]?.cloneSpawn) { out[sp] = 0; continue; }   // ボス（カジノのバニー）：最後の階だけ
    if (st[sp] != null) {
      out[sp] = st[sp];
      continue;
    }
    let w = base[sp] ?? B.dungeon.defaultSpawnWeight ?? 1;
    if (favored.has(sp)) w *= bias.mul;
    // 夢魔の寝室：主人公が弱い子ほど「甘い思い出」として出てくる（前は負け癖）
    const mem = B.stages?.[stageId]?.memoryBias;
    if (mem && persistent) w *= 1 + mem * weakStageTo(persistent, sp, B);
    // イベントの途中の子は、よく出てくる（見習いサキュバス：見逃すほど、また会いに来る）
    w *= eventSpawnMul(persistent, B, sp);
    w *= balance[sp] ?? 1;   // 出会いの少ない子ほど、出やすい
    if (ENEMIES_BY_ID[sp]?.unique) w *= B.unique?.spawnMul ?? 1;   // ユニーク：ほかの子より少し出にくい
    if (ENEMIES_BY_ID[sp]?.cloneSpawn) w *= B.girls?.[sp]?.clone?.spawnWeight ?? 1;   // ボスの分身（おひめさま）
    out[sp] = w;
  }
  // ほかのエリアの子：全体の guestShare（1 割）ぐらいが、迷いこんでくる（ステージの子の重みの合計から、割り戻す）
  const share = B.dungeon.guestShare ?? 0;
  const guests = [...stageGuests(stageId)].filter((sp) => B.dungeon.enemySpecies.includes(sp) && (st[sp] ?? base[sp] ?? 1) > 0);
  if (share > 0 && share < 1 && guests.length) {
    const own = Object.values(out).reduce((s, w) => s + w, 0);
    const each = (own * share) / (1 - share) / guests.length;
    for (const sp of guests) out[sp] = st[sp] != null ? st[sp] : each;
  }
  return out;
}

/** イベントの途中の子の出やすさ（balance.events.spawnBoost。達成すると、ふつうに戻る） */
export function eventSpawnMul(persistent, B, sp) {
  const boost = B.events?.spawnBoost?.[sp];
  if (!boost) return 1;
  const st = persistent?.events?.[boost.event];
  if (!st || st.done || !(st.n > 0)) return 1;
  return 1 + boost.perStep * st.n;
}

/** そのステージの数値（なければ空） */
export function stageCfg(B, id) {
  return B.stages?.[id] ?? {};
}

/** 階段で上へ進むステージか（2026-12-05：淫魔城は、上の階へ上っていく。城の主は最上階） */
export function stairsGoUp(id) {
  return id === 'brothel';
}

/** 階段の動詞：上る / 降りる */
export function stairsVerb(id) {
  return stairsGoUp(id) ? '上る' : '降りる';
}
