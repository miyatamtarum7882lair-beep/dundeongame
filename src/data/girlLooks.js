// File: src/data/girlLooks.js
// 作り直しの女の子の見た目（docs/rework-plan.md 2 章・3-2）。
//   髪型：髪型ごとにドット絵のシートが1枚ある（public/assets/sprites/<絵のID>.<髪型ID>.png）
//         元の絵は work/<絵のID>/<髪型ID>/。npm run sprite -- build <絵のID> で作る
//   髪の色：シートの緑の髪を、ゲームの中で塗り替える（src/ui/hairTint.js）
//   どちらも、プレイヤーがキャラ設定画面で子ごとに選ぶ（persistent.girlLooks[子のID] = { style, hairColor }）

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
      { id: 'short', label: 'ショート' }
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
      { id: 'short', label: 'ショート' },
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
      { id: 'short', label: 'ショート' }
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
      { id: 'twin', label: 'ツイン' }
    ]
  },
  bustSuccubus: {
    styles: [
      { id: 'long', label: 'ロング' },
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
Object.assign(GIRL_LOOKS, {
  witchSuccubus: { styles: [{ id: 'bob', label: 'ボブ' }, { id: 'wave', label: 'ウェーブ' }] },
  kissBunny: { styles: [{ id: 'high', label: 'ハイポニーテール' }, { id: 'short', label: 'ショート' }] },
  hypnoSister: { styles: [{ id: 'bob', label: 'ボブ' }, { id: 'long', label: 'ロング' }] },
  twinAngel: { styles: [{ id: 'low', label: '低めの結び' }, { id: 'wave', label: 'ウェーブ' }] },
  twinDevil: { styles: [{ id: 'low', label: '低めの結び' }, { id: 'wave', label: 'ウェーブ' }] },
  meltBunny: { styles: [{ id: 'bob', label: 'ボブ' }, { id: 'wave', label: 'ウェーブ' }] },
  bigHipBunny: { styles: [{ id: 'long', label: 'ロング' }, { id: 'updo', label: 'まとめ髪' }] },
  pleadBunny: { styles: [{ id: 'bob', label: 'ボブ' }, { id: 'twin', label: 'ツインテール' }] },
  backBunny: { styles: [{ id: 'pony', label: 'ポニーテール' }, { id: 'short', label: 'ショート' }] },
  loveBunny: { styles: [{ id: 'curl', label: 'ゆるふわカール' }, { id: 'long', label: 'ロング' }] },
  pamperOnee: { styles: [{ id: 'braid', label: '三つ編み' }, { id: 'wave', label: 'ウェーブ' }] },
  shrinkWitch: { styles: [{ id: 'bun', label: 'おだんご' }, { id: 'long', label: 'ロング' }] },
  gooGirl: { styles: [{ id: 'bob', label: 'ボブ' }, { id: 'long', label: 'ロング' }] },
  clingBunny: { styles: [{ id: 'bob', label: 'ボブ' }, { id: 'pony', label: 'ポニーテール' }] },
  casinoBunny: { styles: [{ id: 'roll', label: '縦ロール' }, { id: 'updo', label: 'まとめ髪' }] }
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
  secretarySucc: '秘書のサキュバス', latexDoll: 'ラバースーツの人形', smugAngel: '小生意気な天使', veilDancer: 'ヴェールの踊り子',
  bustFox: 'もみくちゃの狐', peonyFox: '牡丹の狐', oldFox: '千年の狐'
});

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

/** 髪型のシートのID。髪型が無い・知らない髪型なら、その子の初期の髪型 */
export function sheetIdFor(girlId, styleId = null) {
  const styles = hairStylesFor(girlId);
  if (styles.length === 0) return girlId;
  const fallback = GIRL_LOOKS[girlId]?.defaultStyle;
  const style = styles.find((s) => s.id === styleId) ?? styles.find((s) => s.id === fallback) ?? styles[0];
  return `${artIdOf(girlId)}.${style.id}`;
}

/** プレイヤーが選んだ見た目 { style, hairColor }（hairColor が null なら元の色） */
export function getGirlLook(persistent, girlId) {
  const saved = persistent?.girlLooks?.[girlId] ?? {};
  const styles = hairStylesFor(girlId);
  const style = styles.some((s) => s.id === saved.style) ? saved.style : (GIRL_LOOKS[girlId]?.defaultStyle ?? styles[0]?.id ?? null);
  const hairColor = typeof saved.hairColor === 'string' && /^#[0-9a-f]{6}$/i.test(saved.hairColor) ? saved.hairColor.toLowerCase() : null;
  return { style, hairColor };
}

/** 見た目を変える（patch の項目だけ）。保存した値を返す */
export function setGirlLook(persistent, girlId, patch) {
  persistent.girlLooks ??= {};
  const next = { ...getGirlLook(persistent, girlId), ...patch };
  persistent.girlLooks[girlId] = { style: next.style, hairColor: next.hairColor ?? null };
  return getGirlLook(persistent, girlId);
}
