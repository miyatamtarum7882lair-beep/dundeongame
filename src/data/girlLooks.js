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
      { id: 'devil_original', label: 'ふわふわロング' },
      { id: 'devil_short', label: 'ショート' }
    ]
  },
  peachGal: {
    styles: [
      { id: 'momo_original', label: 'ゆる巻き' },
      { id: 'momo_long', label: 'ロング' }
    ]
  },
  jitoMaid: {
    styles: [
      { id: 'maid_short', label: 'ショート' },
      { id: 'maid_braids', label: '三つ編み' }
    ]
  },
  sweetOnee: {
    styles: [
      { id: 'lady_original', label: 'ふんわり' },
      { id: 'lady_long', label: 'ロング' }
    ]
  }
};

export const GIRL_NAMES = {
  thiefChan: 'シーフちゃん',
  kissDevil: 'キス小悪魔',
  peachGal: 'ももちゃん',
  jitoMaid: 'メイドさん',
  sweetOnee: '甘やかしお姉さん'
};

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
