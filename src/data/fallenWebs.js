// File: src/data/fallenWebs.js
// 堕ちた仲間のウェブ（2026-12-05）：主人公から吸う → サキュバスに献上する → 見返りに、さらなる力をもらう
//   献上するたびに点が入り、枝の段が開く。進み具合は冒険をまたいで残る（persistent.companions[仲間のID].fallenWeb）
//   枝 3 本（献上・奪った力・昔の記憶）× 4 段、3 本とも伸びきると中央「完全な堕落」
//   処理は battle/combatFallenTribute.js、数値は balance.companions.fallen（webNeed・webPts など）
//
// ノードの fx（効果。battle/combatFallenTribute.js が見る）
//   quickCarry 献上へ向かうとき 2 歩・kiss 献上のたび全快＋吸う量・callMistress 献上を受けた子が主人公を追う・doubleTribute 献上が倍
//   ability 冒険者から奪う能力と同じしくみ（hasAbility）・boost 吸う量（girlBoost）・tough 打たれ強さ（toughMul）
//   prayer 拘束中の主人公に祈る（我慢）・curse 呪いの言葉（我慢）・dash 飛びつき（間合いを詰める）
//   meetMul 出会ったときの我慢の揺らぎ・lureMul いまの仲間を誘う穢れ・callName 思い出を話すたび我慢・nearSpawn 主人公の近くに出る
//   core 完全な堕落（自分がサキュバスになる：レベル・HP・吸う量、献上は運ばずに自分の中へ）

export const FALLEN_WEB_BRANCHES = ['tribute', 'power', 'memory'];

const TRIBUTE = [
  { name: '献上の悦び', desc: '献上しに行くとき、1 ターンに 2 歩進む', fx: { quickCarry: true } },
  { name: '主の口づけ', desc: '献上のたびに、ごほうびの口づけ：HP が全快し、この階のあいだ吸う量 ×1.15（重なる）', fx: { kiss: true } },
  { name: '捧げ物の香り', desc: '献上を受けた子は、勇者さまの居場所を知って迫ってくる（その子の吸う量 ×1.2）', fx: { callMistress: true } },
  { name: 'もっと、ご主人さまに', desc: '献上が倍になる（受けた子の強さ・ウェブの伸び、自分のウェブの伸び）', fx: { doubleTribute: true } }
];
const MEMORY = (who) => [
  { name: '思い出話', desc: `出会ったとき、勇者さまの我慢が倍揺らぐ（「${who}」のころの話をする）`, fx: { meetMul: true } },
  { name: 'いまの仲間へ', desc: 'いまの仲間を誘うとき、穢れが倍たまる', fx: { lureMul: true } },
  { name: '昔の呼び方', desc: '責めながら思い出を話すたびに、勇者さまの我慢が削れる', fx: { callName: true } },
  { name: '思い出の場所', desc: '階のはじめから、勇者さまのすぐ近くにいる', fx: { nearSpawn: true } }
];
const CORE = { name: '完全な堕落', desc: 'サキュバスになった。HP・吸う量 ×1.3。献上は、もう運ばない：その場で、自分の中へ', fx: { core: true } };

export const FALLEN_WEBS = {
  fallenPriest: {
    labels: { tribute: '献上', power: '反転した加護', memory: '昔の記憶' },
    tribute: TRIBUTE,
    power: [
      { name: '反転した祈り', desc: '数ターンごとに、まわりの女の子の傷を癒やす', fx: { ability: 'blessing' } },
      { name: '甘い聖水', desc: '吸う量 ×1.15', fx: { boost: true } },
      { name: '穢れの結界', desc: '打たれ強くなる（HP ×2 相当）', fx: { ability: 'ironWall' } },
      { name: '勇者さまのための祈り', desc: '勇者さまが捕まっていると、そばで祈る：毎ターン、我慢が削れる', fx: { prayer: true } }
    ],
    memory: MEMORY('加護'),
    core: CORE
  },
  fallenMage: {
    labels: { tribute: '献上', power: '奪われた魔力', memory: '昔の記憶' },
    tribute: TRIBUTE,
    power: [
      { name: '遠間の魔力', desc: '離れたところから使う技が、さらに遠くまで届く', fx: { ability: 'longReach' } },
      { name: '吸い上げの術式', desc: '吸う量 ×1.15', fx: { boost: true } },
      { name: '堕ちた身のこなし', desc: '打たれ強くなる（HP ×1.5 相当）', fx: { ability: 'vigorous' } },
      { name: '呪いの言葉', desc: '数ターンごとに、離れたところから甘い呪いをかける：我慢が削れる', fx: { curse: true } }
    ],
    memory: MEMORY('魔法'),
    core: CORE
  },
  fallenMonk: {
    labels: { tribute: '献上', power: '奪われた気合い', memory: '昔の記憶' },
    tribute: TRIBUTE,
    power: [
      { name: '軽い身のこなし', desc: '勇者さまの攻撃を、ときどきかわす', fx: { ability: 'evasive' } },
      { name: '鍛えたからだ', desc: '打たれ強くなる（HP ×1.5 相当）', fx: { ability: 'vigorous' } },
      { name: '甘える気合い', desc: '吸う量 ×1.2', fx: { boost: true, boostMul: 1.2 } },
      { name: '飛びつき', desc: '少し離れていると、ひと跳びで間合いを詰めてくる', fx: { dash: true } }
    ],
    memory: MEMORY('稽古'),
    core: CORE
  }
};

/** 保存（無ければ作る）：{ pts: { tribute, power, memory }, offers, core } */
export function fallenWebState(pc) {
  pc.fallenWeb ??= { pts: {}, offers: 0, core: false };
  const w = pc.fallenWeb;
  w.pts ??= {};
  for (const b of FALLEN_WEB_BRANCHES) w.pts[b] = Math.max(0, Number(w.pts[b]) || 0);
  w.offers ??= 0;
  return w;
}

/** 点 → 開いた段の数（0〜4） */
export function fallenStageOf(pts, need) {
  let total = 0;
  let n = 0;
  for (const k of need) { total += k; if (pts >= total) n += 1; else break; }
  return n;
}

/** 開いているノード [{ branch, i, node }]（中央を含む） */
export function fallenWebOpen(pc, fid, B) {
  const def = FALLEN_WEBS[fid];
  if (!def || !pc?.fallenWeb) return [];
  const need = B.companions?.fallen?.webNeed ?? [2, 3, 4, 5];
  const out = [];
  for (const b of FALLEN_WEB_BRANCHES) {
    const n = fallenStageOf(pc.fallenWeb.pts?.[b] ?? 0, need);
    for (let i = 0; i < n; i++) out.push({ branch: b, i, node: def[b][i] });
  }
  if (pc.fallenWeb.core) out.push({ branch: 'core', i: 0, node: def.core });
  return out;
}

/** そのノードの効果が開いているか */
export function fallenWebHas(pc, fid, key, B) {
  return fallenWebOpen(pc, fid, B).some((x) => x.node.fx?.[key]);
}

/** 点を足す。戻り値：新しく開いたノード [{ branch, i, node }] */
export function fallenWebAdd(pc, fid, points, B) {
  const def = FALLEN_WEBS[fid];
  if (!def) return [];
  const w = fallenWebState(pc);
  const before = new Set(fallenWebOpen(pc, fid, B).map((x) => `${x.branch}:${x.i}`));
  for (const [b, n] of Object.entries(points ?? {})) if (FALLEN_WEB_BRANCHES.includes(b) && n > 0) w.pts[b] += n;
  const need = B.companions?.fallen?.webNeed ?? [2, 3, 4, 5];
  if (!w.core && FALLEN_WEB_BRANCHES.every((b) => fallenStageOf(w.pts[b], need) >= def[b].length)) w.core = true;
  return fallenWebOpen(pc, fid, B).filter((x) => !before.has(`${x.branch}:${x.i}`));
}
