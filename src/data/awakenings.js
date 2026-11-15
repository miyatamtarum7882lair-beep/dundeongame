// File: src/data/awakenings.js
// 目覚めた力：その敵だけの能力が、より厄介になる（永続。persistent.awakened[id] = true）。
//   目覚めるきっかけ
//     fence … 盗品の闇取引：その子に盗まれた物を、行商ちゃんに売られる（battle/combatFence.js）
//     event … イベントを達成する（data/events.js。イベントの id と同じ id）
//     feat  … 看板の攻めを、主人公に決める（data/skillsSignature.js の SIG_AWAKENINGS。battle/combatSignature.js の sigFeat）
//   目覚めた子を倒す・その子の誘惑をはねのけると、雪辱ポイントを多めにもらえる（balance.js の awaken）
//   also：同じ力を持つ、もう一人（双子）
//   数値は balance.js の awaken。処理は battle/combatEvents.js（と、それぞれの子の仕組みの中）
import { SIG_AWAKENINGS } from './skillsSignature.js';

export const AWAKENINGS = {
  // ---- 看板の攻め（skillsSignature.js）----
  ...SIG_AWAKENINGS,
  // ---- 盗品の闇取引 ----
  fence_thiefGirl: { enemy: 'thiefGirl', from: 'fence', name: '大怪盗の手口', desc: '盗む技は必ず装備を狙い、アイテムも必ず盗む。盗んだら煙玉で遠くへ消える。盗品を持っている間、技 ×1.5。売られた物の買い戻しは 3 倍の値段' },
  fence_mercenary: { enemy: 'mercenary', from: 'fence', name: '根こそぎの盗賊', desc: '雪辱ポイントを盗む量 ×3・持てる上限 ×3。倒しても、盗まれた雪辱ポイントは半分しか戻らない。装備を盗む確率 ×2。売られた物の買い戻しは 3 倍の値段' },
  fence_amaamaOtete: { enemy: 'amaamaOtete', from: 'fence', name: '七つの海の手癖', desc: 'どの技が当たっても、所持金を盗む。拘束している間、何度もポーチを漁る。お金・アイテム・装備を盗む量や確率 ×2。売られた物の買い戻しは 3 倍の値段' },
  fence_whimCat: { enemy: 'whimCat', from: 'fence', name: '気まぐれの本性', desc: '武器を 2 マス遠くからくわえ取る。取り返そうとすると、必ず胸を押しつけてくる（吸われる量 ×1.5）。奪われている間の素手は、ほとんど効かない。売られた物の買い戻しは 3 倍の値段' },
  // ---- イベント ----
  apprenticeDebut: { enemy: 'bedroomDevil', from: 'event', name: '一人前のサキュバス', desc: 'もう技を失敗しない。技の威力 ×1.4' },
  catAttach: { enemy: 'whimCat', from: 'event', name: 'なつき猫の甘え', desc: '胸の押しつけで吸われる MP ×2.5' },
  napRoom: { enemy: 'nappingMaid', from: 'event', name: '深い眠りへの誘い', desc: '眠気のオーラ ×2・届く範囲 +2' },
  maidInterview: { enemy: 'headMaid', from: 'event', name: '完璧な采配', desc: '指揮が 3 ターン長く、集まった子の技 ×1.5' },
  thiefVault: { enemy: 'mercenary', from: 'event', name: '金庫番の執念', desc: 'HP ×1.6。盗んだ雪辱ポイントを持つほど、技が強い（最大 ×1.8）' },
  foxOmikuji: { enemy: 'foxMiko', from: 'event', name: '狐の神託', desc: '化かしのにせ階段 +2。にせ階段がある間、技の威力 ×1.3' },
  fakeMerchant: { enemy: 'foxMiko', from: 'event', name: '化け狐の変化', desc: '主人公の攻撃を 25% で化かしてかわす' },
  casinoBet: { enemy: 'casinoBunny', from: 'event', name: '仕組まれた賭け', desc: '賭けの期限 -2 ターン（最低 2）。負けたときに吸われる MP ×2' },
  chinaScroll: { enemy: 'demonicChinaGirl', from: 'event', name: '秘伝の点穴', desc: '技が当たると、2 ターン点穴（攻撃・移動・アイテムのどれかを封じる）' },
  policeCheck: { enemy: 'teisatu', from: 'event', name: '押収', desc: '技が当たると 30% で、装飾品をひとつ押収される（行商ちゃんの買い戻しへ。呪いは押収されない）' },
  tutorDetention: { enemy: 'fallenTutor', from: 'event', name: '居残り補習', desc: '補習の檻 +3 ターン。不正解で吸われる MP ×2' },
  mirrorTwins: { enemy: 'peachHorn', also: ['violetHorn'], from: 'event', name: '写し身の極み', desc: '入れ替わっても跡が残らない。入れ替わった直後 2 ターン、二人の技 ×1.4' },
  tasteTwins: { enemy: 'tasteAo', also: ['tasteKii'], from: 'event', name: 'おかわり自由', desc: '味見の印の上限 +3。印ひとつの威力 +0.2' },
  confession: { enemy: 'darkSister', from: 'event', name: '祈りの束縛', desc: '拘束で吸われる量 ×1.5・技の威力 ×1.2' },
  witchPotion: { enemy: 'majo', from: 'event', name: '惚れ薬の調合', desc: '技が当たると 35% で、2 ターン魅了される' },
  whisperSecret: { enemy: 'whisperTwins', from: 'event', name: '囁きの重奏', desc: '二人で左右から挟んでいる間、技の威力 ×1.6' },
  doubleService: { enemy: 'blondeMaid', also: ['sweetCatMaid'], from: 'event', name: 'ご奉仕の連携', desc: '相方が主人公を拘束している間、技 ×1.5 で、1 歩よけいに詰めてくる' }
};

/** その種族の、目覚めている力 */
export function awakeningsOf(p, speciesId) {
  return Object.entries(AWAKENINGS).filter(([id, a]) => (a.enemy === speciesId || a.also?.includes(speciesId)) && p?.awakened?.[id]).map(([id, a]) => ({ id, ...a }));
}
