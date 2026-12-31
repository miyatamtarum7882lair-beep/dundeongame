// File: src/data/girlLooks.js
// 作り直しの女の子の見た目（docs/rework-plan.md 2 章・3-2）。
//   髪型：髪型ごとにドット絵のシートが1枚ある（public/assets/sprites/<絵のID>.<髪型ID>.png）
//         元の絵は work/<絵のID>/<髪型ID>/。npm run sprite -- build <絵のID> で作る
//   髪の色：シートの緑の髪を、ゲームの中で塗り替える（src/ui/hairTint.js）
//   どちらも、プレイヤーがキャラ設定画面で子ごとに選ぶ（persistent.girlLooks[子のID] = { style, hairColor }）
import { PORTRAIT_HAIR_COLOR, PORTRAIT_REDESIGN } from './portraitRefs.js';
import { COMPANION_DESIGNS, COMPANION_HAIR_DEFAULT } from './companionDesigns.js';
import { FINAL_DESIGNS } from './finalGirlDesigns.js';
import { SUMMON_DESIGNS } from './summonGirlDesigns.js';
import { SUMMON_ART } from './summonGirls.js';
import { EAST_DESIGNS } from './eastGirlDesigns.js';
import { EAST_ART } from './eastGirls.js';
import { ACADEMY_DESIGNS } from './academyGirlDesigns.js';
import { ACADEMY_ART, ACADEMY_ENEMY } from './academyGirls.js';
import { LAGOON_DESIGNS } from './lagoonGirlDesigns.js';
import { LAGOON_ART } from './lagoonGirls.js';
import { FOUR_IDS } from './fourGirls.js';

// art：ほかの子の絵を借りる（絵が届くまで）。styles：髪型（最初が初期値）
export const GIRL_LOOKS = {
  thiefChan: {
    styles: [
      { id: 'straight', label: 'ストレート' },
      { id: 'twin_tail', label: 'ツインテール' }
    ]
  },
  kissDevil: {
    styles: [
      { id: 'long', label: 'ロング' },
      { id: 'short', label: 'ハイポニーテール' }
    ]
  },
  peachGal: {
    styles: [
      { id: 'long', label: 'ロング' },
      { id: 'short', label: 'ショート' }
    ]
  },
  jitoMaid: {
    styles: [
      { id: 'short', label: 'ボブ' },
      { id: 'long', label: 'ロング' }
    ]
  },
  sweetOnee: {
    styles: [
      { id: 'long', label: 'ロング' },
      { id: 'short', label: 'ショート' }
    ]
  },
  // ステージ 1 の後半の 5 人（2026-11-19。依頼文：docs/girls/prompts/stage1/<ID>.md）
  fallenSister: {
    styles: [
      { id: 'long', label: 'ロング' },
      { id: 'short', label: 'ボブ' }
    ]
  },
  fallenDancer: {
    styles: [
      { id: 'bun', label: 'おだんご' },
      { id: 'pony', label: 'ポニーテール' }
    ]
  },
  pinkBreathImp: {
    styles: [
      { id: 'braids', label: '三つ編み' },
      { id: 'twin', label: 'ロング' }
    ]
  },
  bustSuccubus: {
    styles: [
      { id: 'long', label: 'ツインテール' },
      { id: 'short', label: 'ショート' }
    ]
  },
  plumpGal: {
    styles: [
      { id: 'long', label: 'ロング' },
      { id: 'twin', label: 'ツインテール' }
    ]
  },
  // ステージ 2（docs/girls/prompts/stage2/<ID>.md）。2026-11-21 に絵が届いた
  //   髪型の ID は依頼文の保存先（work/<ID>/<髪型ID>/）と同じ
  nekoMaid: { styles: [{ id: 'bob', label: 'ショートボブ' }, { id: 'twin', label: 'ローツインテール' }] },
  soleImp: { styles: [{ id: 'side', label: 'サイドテール' }, { id: 'long', label: 'ストレートロング' }] },
  sexyBunny: { styles: [{ id: 'wave', label: 'ウェーブロング' }, { id: 'pony', label: 'ハイポニーテール' }] },
  traineeSuccubus: { styles: [{ id: 'braid', label: '三つ編み' }, { id: 'semi', label: 'セミロング' }] },
  bustOnee: { styles: [{ id: 'loose', label: 'ゆるふわロング' }, { id: 'side', label: 'サイドの三つ編み' }] },
  hipOnee: { styles: [{ id: 'updo', label: 'まとめ髪' }, { id: 'long', label: 'ストレートロング' }] },
  hipThief: { styles: [{ id: 'pony', label: 'ポニーテール' }, { id: 'short', label: 'ショート' }] },
  nigiIdol: { styles: [{ id: 'twin', label: 'ツインテール' }, { id: 'bob', label: 'ボブ' }] },
  thighBunny: { styles: [{ id: 'fluffy', label: 'ふわふわボブ' }, { id: 'low', label: 'ゆるいおさげ' }] },
  princess: { styles: [{ id: 'drill', label: '縦ロール' }, { id: 'long', label: 'お姫さまロング' }] }
};

export const GIRL_NAMES = {
  thiefChan: 'シーフちゃん',
  kissDevil: 'キス小悪魔',
  peachGal: 'ももちゃん',
  jitoMaid: 'メイドさん',
  sweetOnee: '甘やかしお姉さん',
  fallenSister: '堕ちたシスター',
  fallenDancer: '堕ちた踊り子',
  pinkBreathImp: '桃色吐息小悪魔',
  bustSuccubus: 'おっぱいサキュバス',
  plumpGal: 'むちむちギャル',
  nekoMaid: 'ねこみみメイド',
  soleImp: 'あしうら小悪魔',
  sexyBunny: 'セクシーバニー',
  traineeSuccubus: '見習いサキュバス',
  bustOnee: 'おっぱいお姉さん',
  hipOnee: 'お尻お姉さん',
  hipThief: 'お尻シーフ',
  nigiIdol: 'にぎにぎアイドル',
  thighBunny: 'むちももバニー',
  princess: 'おひめさま'
};

// ステージ 3（docs/girls/prompts/stage3/<ID>.md）。2026-11-28 に絵が届いた。髪型の ID は work/<ID>/<髪型ID>/ のフォルダ名
//   2026-12-24：名前（label）を、いまの絵に合わせた。ID は保存とファイル名に使うので、前の絵のときのまま（絵と合わないものがある）
Object.assign(GIRL_LOOKS, {
  witchSuccubus: { styles: [{ id: 'bob', label: '低い結び' }, { id: 'wave', label: 'ストレートロング' }] },
  kissBunny: { styles: [{ id: 'high', label: 'ミディアム' }, { id: 'short', label: 'ツインテール' }] },
  hypnoSister: { styles: [{ id: 'bob', label: 'ボブ' }, { id: 'long', label: 'ロング' }] },
  twinAngel: { styles: [{ id: 'low', label: 'ロング（小さな結び）' }, { id: 'wave', label: '三つ編み' }] },
  twinDevil: { styles: [{ id: 'low', label: 'ショート' }, { id: 'wave', label: 'ミディアム' }] },
  meltBunny: { styles: [{ id: 'bob', label: 'ハイポニーテール' }, { id: 'wave', label: 'ストレートロング' }] },
  bigHipBunny: { styles: [{ id: 'long', label: 'ストレートロング' }, { id: 'updo', label: '三つ編み' }] },
  pleadBunny: { styles: [{ id: 'bob', label: 'ロング' }, { id: 'twin', label: 'ゆるいおさげ' }] },
  backBunny: { styles: [{ id: 'pony', label: 'ストレートロング' }, { id: 'short', label: 'ハーフアップ' }] },
  loveBunny: { styles: [{ id: 'curl', label: 'ロング' }, { id: 'long', label: 'ツインテール' }] },
  pamperOnee: { styles: [{ id: 'braid', label: 'まとめ髪' }, { id: 'wave', label: 'ウェーブロング' }] },
  shrinkWitch: { styles: [{ id: 'bun', label: '低めのツインテール' }, { id: 'long', label: '低い結び' }] },
  gooGirl: { styles: [{ id: 'bob', label: 'ショートのツインテール' }, { id: 'long', label: 'ボブ' }] },
  clingBunny: { styles: [{ id: 'bob', label: 'ストレートロング' }, { id: 'pony', label: 'ハイポニーテール' }] },
  casinoBunny: { styles: [{ id: 'roll', label: '三つ編み' }, { id: 'updo', label: 'まとめ髪' }] }
});
Object.assign(GIRL_NAMES, {
  witchSuccubus: 'ウィッチサキュバス', kissBunny: '投げキッスのバニー', hypnoSister: '清楚なシスター', twinAngel: 'ささやきの双子', twinDevil: 'ささやきの双子（妹）',
  meltBunny: 'とろけバニー', bigHipBunny: '大きなお尻のバニー', pleadBunny: 'おねだりバニー', backBunny: '背後のバニー', loveBunny: '両想いのバニー',
  pamperOnee: 'ひとりじめのお姉さん', shrinkWitch: '小さくする魔女', gooGirl: '黒い粘液の子', clingBunny: 'くっつきバニー', casinoBunny: 'カジノのバニー'
});

// ステージ 4（2026-12-01。docs/girls/prompts/stage4/<ID>.md）。2026-12-01 に絵が届いた。髪型の ID は work/<ID>/a・b（依頼文の 1 つ目・2 つ目の髪型）
Object.assign(GIRL_LOOKS, {
  headMaid: { styles: [{ id: 'a', label: 'ボブ' }, { id: 'b', label: 'まとめ髪' }] },
  brattyMaid: { styles: [{ id: 'a', label: 'ロング（ゆるいウェーブ）' }, { id: 'b', label: 'ツインテール' }] },
  wetMaid: { styles: [{ id: 'a', label: 'ロング（ストレート）' }, { id: 'b', label: 'ポニーテール' }] },
  skirtMaid: { styles: [{ id: 'a', label: 'まとめ髪' }, { id: 'b', label: 'ロング（おろし髪）' }] },
  maskedNun: { styles: [{ id: 'a', label: 'ロング（ぱっつん）' }, { id: 'b', label: '三つ編み' }] },
  glassSaint: { styles: [{ id: 'a', label: 'ロング（ゆるいウェーブ）' }, { id: 'b', label: 'ハーフアップ' }] },   // 2026-12-01：ドレインスライムの魔女になったが、絵は聖女のまま（魔女にも見える）
  tamer: { styles: [{ id: 'a', label: 'ロングのツインテール' }, { id: 'b', label: 'ロング（おろし髪）' }] },
  hoseOnee: { styles: [{ id: 'a', label: 'ロング' }, { id: 'b', label: 'ハーフアップ' }] },
  milkMama: { styles: [{ id: 'a', label: 'ロング（ゆる巻き）' }, { id: 'b', label: '低いおさげ' }] },
  secretarySucc: { styles: [{ id: 'a', label: 'ロング' }, { id: 'b', label: 'まとめ髪' }] },
  latexDoll: { styles: [{ id: 'a', label: 'ロング（ぱっつん）' }, { id: 'b', label: 'ツインテール' }] },
  smugAngel: { styles: [{ id: 'a', label: 'ボブ' }, { id: 'b', label: 'ショートのツインテール' }] },
  veilDancer: { styles: [{ id: 'a', label: 'ロング' }, { id: 'b', label: '三つ編み' }] },
  bustFox: { styles: [{ id: 'a', label: 'ロング（三つ編みの房）' }, { id: 'b', label: 'ポニーテール' }] },
  peonyFox: { styles: [{ id: 'a', label: 'ロング' }, { id: 'b', label: '結い上げ' }] },
  oldFox: { styles: [{ id: 'a', label: 'ロング' }, { id: 'b', label: '結い上げ' }] }
});
Object.assign(GIRL_NAMES, {
  headMaid: 'メイド長', brattyMaid: '生意気なネコメイド', wetMaid: '濡れたメイド', skirtMaid: 'たくし上げのメイド', maskedNun: 'マスクのシスター',
  glassSaint: 'ドレインスライムの魔女', tamer: 'なつかせ上手のトレーナー', hoseOnee: 'パンストのお姉さん', milkMama: 'ミルクのお姉さん',
  secretarySucc: '爆乳サキュバス', latexDoll: 'ラバースーツの人形', smugAngel: '小生意気な天使', veilDancer: 'ヴェールの踊り子',
  bustFox: 'もみくちゃの狐', peonyFox: '牡丹の狐', oldFox: '千年の狐'
});

// 最後のステージの 23 人（2026-12-05。docs/girls/prompts/final/<ID>.md）。髪型は依頼文の a・b（work/<ID>/a・b）。2026-12-05 に絵が届いた。
//   FINAL_ART：絵が無い子に、似た子の絵を貸す（いまは全員そろったので空）
const FINAL_ART = {};
for (const [id, d] of Object.entries(FINAL_DESIGNS)) {
  GIRL_LOOKS[id] = FINAL_ART[id] ? { art: FINAL_ART[id] } : { styles: ['a', 'b'].map((k) => ({ id: k, label: d.hair[k].label })) };
  GIRL_NAMES[id] = d.name;
}

// 召喚の子 7 人（2026-12-12。docs/girls/prompts/summon/<ID>.md）。絵が届くまで、似た子の絵を借りる（SUMMON_ART）
for (const [id, d] of Object.entries(SUMMON_DESIGNS)) {
  GIRL_LOOKS[id] = SUMMON_ART[id] ? { art: SUMMON_ART[id] } : { styles: ['a', 'b'].map((k) => ({ id: k, label: d.hair[k].label })) };
  GIRL_NAMES[id] = d.name;
}

// 東洋の町の子 6 人（2026-12-15。docs/girls/prompts/east/<ID>.md）。髪型の ID は、依頼文の髪型の id（絵は public/assets/sprites/<ID>.<髪型の id>.png）
for (const [id, d] of Object.entries(EAST_DESIGNS)) {
  GIRL_LOOKS[id] = EAST_ART[id] ? { art: EAST_ART[id] } : { styles: ['a', 'b'].map((k) => ({ id: d.hair[k].id, label: d.hair[k].label })) };
  GIRL_NAMES[id] = d.name;
}

// サキュバス学園の子（2026-12-18。docs/girls/prompts/academy/<ID>.md）。実装した子だけ（data/academyGirls.js の ACADEMY_ENEMY）。絵が届くまで、似た子の絵を借りる（ACADEMY_ART）
for (const id of Object.keys(ACADEMY_ENEMY)) {
  const d = ACADEMY_DESIGNS[id];
  GIRL_LOOKS[id] = ACADEMY_ART[id] ? { art: ACADEMY_ART[id] } : { styles: ['a', 'b'].map((k) => ({ id: k, label: d.hair[k].label })) };
  GIRL_NAMES[id] = d.name;
}

// 花ひらく水の都の子 15 人（2026-12-30。docs/girls/prompts/lagoon/<ID>.md）。15 人とも、自分の絵がある（2026-12-31）
for (const [id, d] of Object.entries(LAGOON_DESIGNS)) {
  GIRL_LOOKS[id] = LAGOON_ART[id] ? { art: LAGOON_ART[id] } : { styles: ['a', 'b'].map((k) => ({ id: k, label: d.hair[k].label })) };
  GIRL_NAMES[id] = d.name;
}

// もとは仲間だった 4 人（2026-12-31 から敵。data/fourGirls.js）。絵の設計は、仲間と同じ所（companionDesigns.js）にある
for (const id of FOUR_IDS) {
  GIRL_LOOKS[id] = { styles: ['a', 'b'].map((k) => ({ id: k, label: COMPANION_DESIGNS[id].hair[k].label })) };
  GIRL_NAMES[id] = COMPANION_DESIGNS[id].name;
}

// 一枚絵をもとに描き直した髪型（ステージ 1〜2。2026-12-08）：名前も依頼文に合わせる（ID はそのまま）
for (const [id, r] of Object.entries(PORTRAIT_REDESIGN)) {
  const styles = GIRL_LOOKS[id]?.styles;
  if (!styles) continue;
  ['a', 'b'].forEach((k, i) => { if (r.hair?.[k] && styles[i]) styles[i] = { ...styles[i], label: r.hair[k].label }; });
}

// 仲間と、堕ちた仲間（2026-12-04。src/data/companionDesigns.js）：髪型 2 つ・髪の色。堕ちた子は、元の仲間の見た目（髪型・髪の色）をそのまま使う
//   DEFAULT_HAIR：髪の色を選んでいないときの色（髪は緑で描いてあるので、ゲームで塗り替える）
// maidAlly・gyaruAlly・chinaAlly・loverAlly のシートは、髪型の名前つき（maidAlly.a_long など）だったが、2026-12-18 にドット絵を描き直して、ほかの子と同じ a・b に（maidAlly.a・maidAlly.b）。
//   前の名前で保存された髪型（a_long など）は、a・b に読みかえる（LEGACY_STYLE）
const SHEET_STYLE = {};
const LEGACY_STYLE = { a_long: 'a', b_braids: 'b', a_twintails: 'a', b_sidetail: 'b', a_buns_tails: 'a', b_straight: 'b', b_long: 'b' };
const COMPANION_STYLES = Object.fromEntries(['priest', 'mage', 'monk'].map((id) => [id, ['a', 'b'].map((k) => ({ id: SHEET_STYLE[id]?.[k] ?? k, label: COMPANION_DESIGNS[id].hair[k].label }))]));
export const LOOK_ALIAS = { fallenPriest: 'priest', fallenMage: 'mage', fallenMonk: 'monk' };
//   敵の子は、一枚絵（src/data/portraitRefs.js）の髪の色を初期の色にする
export const DEFAULT_HAIR = { ...PORTRAIT_HAIR_COLOR, ...COMPANION_HAIR_DEFAULT };
for (const [id, styles] of Object.entries(COMPANION_STYLES)) GIRL_LOOKS[id] = { styles, companion: true };
for (const [id, base] of Object.entries(LOOK_ALIAS)) GIRL_LOOKS[id] = { styles: COMPANION_STYLES[base], companion: true };
Object.assign(GIRL_NAMES, { priest: '僧侶ちゃん', mage: '魔法使いちゃん', monk: '武闘家ちゃん', fallenPriest: '堕ちた僧侶ちゃん', fallenMage: '堕ちた魔法使いちゃん', fallenMonk: '堕ちた武闘家ちゃん' });

// 主人公・行商ちゃん（2026-12-23）：髪型は選べず、髪の色も塗り替えない（hasLooks は false のまま）。絵は、12-11 に描き直した髪型つきのシートのうち、ここに書いた 1 枚を使う。
//   もう 1 つの髪型（hero.b：前髪を分けた髪・gyousyoumaid.b：ツインテール）に替えるときは、ここを 'b' に
export const CAST_STYLE = { hero: 'a', gyousyoumaid: 'a' };

/** 仲間・堕ちた仲間か（髪型のシートが無ければ、前のシート（髪型なし）や仮の絵で出す） */
export function isCompanionArt(id) {
  return Boolean(GIRL_LOOKS[id]?.companion);
}

/** 絵のID（ほかの子の絵を借りていれば、その子） */
export function artIdOf(girlId) {
  return GIRL_LOOKS[girlId]?.art ?? girlId;
}

/** 髪型を選べる子か */
export function hasLooks(girlId) {
  return Boolean(GIRL_LOOKS[artIdOf(girlId)]?.styles?.length);
}

export function hairStylesFor(girlId) {
  return GIRL_LOOKS[artIdOf(girlId)]?.styles ?? [];
}

/** 髪型のシートのID。知らない髪型なら、その子の初期の髪型。髪型を選べない子は、決まったシート（CAST_STYLE）か、ID そのまま */
export function sheetIdFor(girlId, styleId = null) {
  const styles = hairStylesFor(girlId);
  if (styles.length === 0) return CAST_STYLE[girlId] ? `${girlId}.${CAST_STYLE[girlId]}` : girlId;
  const fallback = GIRL_LOOKS[girlId]?.defaultStyle;
  const style = styles.find((s) => s.id === styleId) ?? styles.find((s) => s.id === fallback) ?? styles[0];
  return `${artIdOf(girlId)}.${style.id}`;
}

/** プレイヤーが選んだ見た目 { style, hairColor }（hairColor が null なら元の色） */
export function getGirlLook(persistent, girlId) {
  const lookId = LOOK_ALIAS[girlId] ?? girlId;   // 堕ちた仲間は、元の仲間の見た目
  const saved0 = persistent?.girlLooks?.[lookId] ?? {};
  const styles = hairStylesFor(girlId);
  const saved = !styles.some((s) => s.id === saved0.style) && LEGACY_STYLE[saved0.style] ? { ...saved0, style: LEGACY_STYLE[saved0.style] } : saved0;   // 前の名前の髪型（2026-12-18）
  const style = styles.some((s) => s.id === saved.style) ? saved.style : (GIRL_LOOKS[girlId]?.defaultStyle ?? styles[0]?.id ?? null);
  const hairColor = typeof saved.hairColor === 'string' && /^#[0-9a-f]{6}$/i.test(saved.hairColor) ? saved.hairColor.toLowerCase() : (DEFAULT_HAIR[lookId] ?? null);
  return { style, hairColor };
}

/** 見た目を変える（patch の項目だけ）。保存した値を返す */
export function setGirlLook(persistent, girlId, patch) {
  persistent.girlLooks ??= {};
  const next = { ...getGirlLook(persistent, girlId), ...patch };
  persistent.girlLooks[LOOK_ALIAS[girlId] ?? girlId] = { style: next.style, hairColor: next.hairColor ?? null };
  return getGirlLook(persistent, girlId);
}
