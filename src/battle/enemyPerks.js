// File: src/battle/enemyPerks.js
// 敵の永続能力。種族ごとに、ゲームをまたいで残る（persistent.enemyPerks[raceId]）。
//   枠    その種族の「累計で上がったレベル」が 50 ごとに 1 枠ひらき、すぐに永続能力を1つ覚える（最大 5 枠）
//   段階  それぞれの永続能力は 1〜10 段。絶頂させたとき・ゲームオーバーのとき・こすり合わせで絆を結んだとき・
//         誘いに乗らせたとき・おかわりさせたときに、どれか1つが 1 段上がる（10 で最大）
//   傾き  チャームポイント（部位）ごとに覚えやすい能力が違う（bias）
// 保存形式：{ lifetimeLevels, slots: [{ id, level }] }

export const PERKS = {
  sweetSuction: { name: '甘い吸引', per: 0.03, unit: '%', desc: '吸われる量（すべて）', bias: [] },
  expHunger: { name: '経験値喰らい', per: 0.05, unit: '%', desc: '吸われる経験値', bias: ['mouth', 'hip'] },
  manaHunger: { name: '魔力喰らい', per: 0.05, unit: '%', desc: '吸われる MP', bias: ['mouth', 'bust'] },
  meltSkin: { name: '蕩ける柔肌', per: 4, unit: '', desc: 'チャームポイントの柔らかさ', bias: ['bust', 'hip'] },
  suctionSkin: { name: '吸い付く肌', per: 0.08, unit: '%', desc: 'クリティカル（フラッシュバック）の出やすさ', bias: ['bust', 'mouth'] },
  heartbeatSync: { name: '鼓動同調', per: 0.05, unit: '%', desc: 'クリティカルの威力', bias: ['hand', 'mouth'] },
  whisperPoison: { name: '囁きの毒', per: 0.06, unit: '%', desc: 'その子の蓄積デバフの溜まり方', bias: ['mouth', 'hand'] },
  climaxRule: { name: '絶頂の支配', per: 0.06, unit: '%', desc: '絶頂中に吸われる量', bias: ['hip', 'foot'] },
  bindEmbrace: { name: '柔らかな抱擁', per: 0.05, unit: '%', desc: '拘束中に吸われる量', bias: ['bust', 'hip'] },
  showOffEyes: { name: '誘惑の瞳', per: 0.08, unit: '%', desc: 'チャームポイントを見せつけてくる確率', bias: ['bust', 'hip', 'foot'] },
  encoreChain: { name: '余韻の鎖', per: 0.06, unit: '%', desc: 'おかわりで吸われる量', bias: ['mouth', 'bust'] },
  callFriends: { name: '仲間呼び', per: 0.05, unit: '%', desc: '拘束に加わってくる確率', bias: ['hand', 'foot'] },
  rubMaster: { name: '擦り付け上手', per: 0.06, unit: '%', desc: 'こすり合わせの速さ', bias: ['bust', 'hip'] },
  backTaker: { name: '背後取り', per: 0.05, unit: '%', desc: '背後からの技の威力', bias: ['hip', 'foot'] },
  giftGiver: { name: '贈り物上手', per: 0.05, unit: '%', desc: '贈り物（呪いの装備）を着けさせる確率', bias: ['hand', 'foot'] },
  weakSeer: { name: '見透かし', per: 0.08, unit: '%', desc: '教え合った弱点の効き目', bias: ['mouth', 'hand'] },
  tracker: { name: 'しつこい追跡', per: 0.06, unit: '%', desc: '階の始まりに居場所を嗅ぎつける確率', bias: ['foot', 'hip'] },
  touchLure: { name: '触れさせ上手', per: 0.06, unit: '%', desc: '拘束中に自分から触れたとき、吸われる量', bias: ['mouth', 'bust'] },
  thiefHands: { name: '盗み癖', per: 0.08, unit: '%', desc: 'アイテムを奪う確率', bias: ['hand'] },
  deepMark: { name: '深い刻印', per: 0.2, unit: 'step', desc: '負かしたときに永続デバフを刻む回数（5段ごとに +1）', bias: ['hip', 'bust'] },
  // ---- 21〜40 ----
  rubShow: { name: '見せつけ擦り', per: 0.06, unit: '%', desc: 'こすり合わせを見ているだけで吸われる量', bias: ['bust', 'hip'] },
  uniteBreath: { name: '二人の息', per: 0.05, unit: '%', desc: 'ユナイト攻撃（二人の連携）の威力', bias: ['hand', 'foot'] },
  escapeTax: { name: '逃げ道ふさぎ', per: -0.08, unit: '%', desc: '抜け出したときに戻る MP', bias: ['hand', 'foot'] },
  greedyGrowth: { name: '貪欲な成長', per: 0.08, unit: '%', desc: '吸った経験値で育つ量', bias: ['mouth', 'hip'] },
  levelSurge: { name: '絆の高まり', per: 0.1, unit: '%', desc: 'こすり合わせの「能力上昇」で上がるレベル', bias: ['mouth', 'foot'] },
  touchTrap: { name: '触れたら最後', per: 0.02, unit: 'pt', desc: '拳で殴ったとき、触れてしまう確率', bias: ['bust', 'hip'] },
  counterKiss: { name: '仕返しのキス', per: 0.04, unit: 'pt', desc: '殴られたとき、MP を吸い返す確率', bias: ['mouth'] },
  stubbornLife: { name: 'しぶとさ', per: 0.05, unit: '%', desc: '最大 HP', bias: ['hip', 'foot'] },
  showOffDrain: { name: '見せびらかし', per: 0.08, unit: '%', desc: '見せつけで吸われる MP', bias: ['bust', 'hip'] },
  beckonHands: { name: '焦らしの手招き', per: 0.06, unit: '%', desc: '見せつけの「触って？」が続く時間', bias: ['hand', 'bust'] },
  gazeChain: { name: '絡む視線', per: 0.2, unit: 'step', desc: '見せつけで目が離せなくなるターン（5段ごとに +1）', bias: ['mouth', 'foot'] },
  climaxBurst: { name: '絶頂の一吸い', per: 0.08, unit: '%', desc: '絶頂した瞬間に吸われる経験値', bias: ['mouth', 'hip'] },
  encoreBrand: { name: '断っても刻む', per: 0.1, unit: '%', desc: 'おかわりを断ったときに溜まる蓄積デバフ', bias: ['mouth', 'bust'] },
  habitRoots: { name: '根付く負け癖', per: 0.2, unit: 'step', desc: '負かしたときに付く負け癖（5段ごとに +1）', bias: ['hip', 'hand'] },
  resistBreak: { name: '耐性崩し', per: 0.1, unit: '%', desc: '負かしたときの、その部位の耐性の下がり方', bias: ['hand', 'mouth'] },
  meltHeart: { name: 'とろけさせ上手', per: 0.03, unit: 'pt', desc: '拘束したときの「身を任せる」度合い', bias: ['bust', 'mouth'] },
  crowdFever: { name: '群がりの熱', per: 0.04, unit: '%', desc: '2人以上で拘束しているときに吸う量', bias: ['hand', 'foot'] },
  monopoly: { name: '独り占め', per: 0.05, unit: '%', desc: '1人で拘束しているときに吸う量', bias: ['bust', 'hip'] },
  idleSweet: { name: '放っておけない', per: 0.1, unit: '%', desc: 'もがかずにいると身を任せていく速さ', bias: ['mouth', 'bust'] },
  stingyExp: { name: '名残惜しさ', per: -0.04, unit: '%', desc: '倒したときにもらえる経験値', bias: ['foot', 'hand'] }
};
export const PERK_IDS = Object.keys(PERKS);

// 消した能力 → 置き換える能力（古いセーブ用。段はそのまま引き継ぐ）
const REPLACED = { supple: 'rubShow', clingyArms: 'uniteBreath', evadeSeal: 'levelSurge', sweetVoice: 'touchLure' };

/** 古いセーブに残った、消した能力を置き換える（storage.js の migrate から） */
export function migratePerkIds(p) {
  for (const st of Object.values(p?.enemyPerks ?? {})) {
    for (const key of ['slots', 'bonusSlots']) {
      if (!Array.isArray(st?.[key])) continue;
      const seen = new Set();
      st[key] = st[key].map((s) => ({ ...s, id: REPLACED[s.id] ?? s.id })).filter((s) => PERKS[s.id] && !seen.has(s.id) && seen.add(s.id));
    }
  }
}

export function perkState(p, raceId) {
  p.enemyPerks ??= {};
  p.enemyPerks[raceId] ??= { lifetimeLevels: 0, slots: [] };
  p.enemyPerks[raceId].bonusSlots ??= [];
  return p.enemyPerks[raceId];
}

/** ふつうの枠と、追加枠（こすり合わせでもらった能力）を合わせたもの */
export function allSlots(st) {
  return [...(st?.slots ?? []), ...(st?.bonusSlots ?? [])];
}

/** その種族の、その永続能力の段（0〜10）。ふつうの枠と追加枠の、高いほう */
export function perkLevel(p, raceId, id) {
  const st = p?.enemyPerks?.[raceId];
  if (!st) return 0;
  let lv = 0;
  for (const s of st.slots ?? []) if (s.id === id && s.level > lv) lv = s.level;
  for (const s of st.bonusSlots ?? []) if (s.id === id && s.level > lv) lv = s.level;
  return lv;
}

/** 1 + 1段ごとの割合 × 段 */
export function perkMul(p, raceId, id) {
  return 1 + (PERKS[id]?.per ?? 0) * perkLevel(p, raceId, id);
}

/** 5段ごとに +1（深い刻印・絡む視線・根付く負け癖） */
export function perkStep(p, raceId, id) {
  return Math.floor(perkLevel(p, raceId, id) / 5);
}

/** 拘束役の中で一番大きい倍率 */
export function perkMulMax(p, units, id) {
  return Math.max(1, ...units.map((u) => perkMul(p, u.speciesId, id)));
}

/** 加算の値（柔らかさなど） */
export function perkAdd(p, raceId, id) {
  return (PERKS[id]?.per ?? 0) * perkLevel(p, raceId, id);
}

export function perkText(id, level) {
  const d = PERKS[id];
  if (!d) return id;
  const v = d.per * level;
  const sign = (x) => (x < 0 ? `-${-x}` : `+${x}`);
  const val = d.unit === '%' ? `${sign(Math.round(v * 100))}%`
    : d.unit === 'pt' ? `${sign(Math.round(v * 100))}pt`
    : d.unit === 'step' ? `+${Math.floor(level / 5)}`
    : sign(Math.round(v));
  return `${d.desc} ${val}`;
}

// 部位による傾き：その子のチャームポイントに合う能力は、4 倍覚えやすい
function pickPerk(attrs, owned, rnd = Math.random, B) {
  const cand = PERK_IDS.filter((id) => !owned.includes(id));
  if (!cand.length) return null;
  const weights = cand.map((id) => (PERKS[id].bias.some((a) => attrs.includes(a)) ? (B?.enemyPerks?.biasWeight ?? 4) : 1));
  let roll = rnd() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cand.length; i++) {
    roll -= weights[i];
    if (roll < 0) return cand[i];
  }
  return cand.at(-1);
}

/**
 * 累計で上がったレベルを足す。50 ごとに枠がひらき、すぐに永続能力を1つ覚える。
 * @returns {Array<{kind:'perkNew', raceId, id, level}>}
 */
export function addLifetimeLevels(p, raceId, gained, attrs, B, rnd = Math.random) {
  const E = B.enemyPerks;
  const st = perkState(p, raceId);
  st.lifetimeLevels += gained;
  const events = [];
  const open = Math.min(E.maxSlots, Math.floor(st.lifetimeLevels / E.levelsPerSlot));
  while (st.slots.length < open) {
    const id = pickPerk(attrs, allSlots(st).map((s) => s.id), rnd, B);
    if (!id) break;
    st.slots.push({ id, level: 1 });
    events.push({ kind: 'perkNew', raceId, id, level: 1 });
  }
  return events;
}

/**
 * 絶頂・ゲームオーバー・絆などのきっかけで、どれか1つの永続能力が 1 段上がる（部位に合うものが上がりやすい）
 * @returns {Array<{kind:'perkUp', raceId, id, level}>}
 */
export function growPerk(p, raceId, attrs, B, rnd = Math.random) {
  const st = perkState(p, raceId);
  const open = allSlots(st).filter((s) => s.level < B.enemyPerks.maxLevel);
  if (!open.length) return [];
  const weights = open.map((s) => (PERKS[s.id]?.bias.some((a) => attrs.includes(a)) ? 2 : 1));
  let roll = rnd() * weights.reduce((a, b) => a + b, 0);
  let slot = open[0];
  for (let i = 0; i < open.length; i++) {
    roll -= weights[i];
    if (roll < 0) { slot = open[i]; break; }
  }
  slot.level += 1;
  return [{ kind: 'perkUp', raceId, id: slot.id, level: slot.level }];
}

/**
 * こすり合わせを完遂した：giver が自分の永続能力（ふつうの枠）を1つ、receiver の追加枠へ渡す。
 * 追加枠（最大 bonusSlots）はレベルでは増えない。いっぱいのとき・渡せる能力が無いときは、receiver の能力がどれか1段上がる。
 * @returns {Array<{kind:'perkGift'|'perkUp', raceId, id, level, from?}>}
 */
export function giftPerk(p, giverRace, receiverRace, receiverAttrs, B, rnd = Math.random) {
  const E = B.enemyPerks;
  const rst = perkState(p, receiverRace);
  const gst = p.enemyPerks?.[giverRace];
  const owned = allSlots(rst).map((s) => s.id);
  const cand = giverRace === receiverRace ? [] : (gst?.slots ?? []).filter((s) => !owned.includes(s.id));
  if (cand.length && rst.bonusSlots.length < (E.bonusSlots ?? 5)) {
    const s = cand[Math.floor(rnd() * cand.length)];
    rst.bonusSlots.push({ id: s.id, level: s.level, from: giverRace });
    return [{ kind: 'perkGift', raceId: receiverRace, id: s.id, level: s.level, from: giverRace }];
  }
  // 追加枠がいっぱい（または渡せるものが無い）：どれか1つがランダムで上がる
  const open = allSlots(rst).filter((s) => s.level < E.maxLevel);
  if (!open.length) return [];
  const slot = open[Math.floor(rnd() * open.length)];
  slot.level += 1;
  return [{ kind: 'perkUp', raceId: receiverRace, id: slot.id, level: slot.level }];
}
