// File: src/ui/fonts.js
// 文字の書体（2026-12-16）：場面ごとに書体を分ける。書体は public/assets/fonts（SIL Open Font License 1.1。同じ所に OFL-*.txt）
//   ui      ふだんの表示・ログ（いままでの書体。読みやすさ優先）
//   speech  女の子の言葉（吹き出し・字幕・シーンの台詞・ログの「」の行）：丸ゴシック（Zen Maru Gothic Bold）
//   sfx     オノマトペ（ちゅっ♡・むにゅっ♡・どぴゅっ♡）：ぽってりした丸い書体（Mochiy Pop One）。桃色で（ui/onoma.js）
//   strong  絶頂にかかわる強い言葉：太い書体（Dela Gothic One）。大きめに出す
//   読みこみが終わるまでは、ふだんの書体で描く（読みこめなくても、遊べる）
const BASE = '"Noto Sans JP", "Yu Gothic UI", "Hiragino Sans", "Meiryo", sans-serif';

export const FONT = {
  ui: BASE,
  speech: `"Zen Maru Gothic", ${BASE}`,
  sfx: `"Mochiy Pop One", ${BASE}`,
  strong: `"Dela Gothic One", ${BASE}`
};

const FILES = [
  ['Zen Maru Gothic', 'ZenMaruGothic-Bold.woff2'],
  ['Mochiy Pop One', 'MochiyPopOne-Regular.woff2'],
  ['Dela Gothic One', 'DelaGothicOne-Regular.woff2']
];

let loading = null;
/** 書体を読みこむ（何度呼んでも 1 回）。読みこめなかった書体は、ふだんの書体のまま */
export function loadGameFonts() {
  if (loading) return loading;
  if (typeof document === 'undefined' || typeof FontFace === 'undefined') return (loading = Promise.resolve([]));
  loading = Promise.all(FILES.map(async ([family, file]) => {
    try {
      // 太さは 1 つだけの書体：どの太さ（bold・900）で指定しても、この書体が使われるように
      const f = new FontFace(family, `url(assets/fonts/${file})`, { weight: '100 900', style: 'normal', display: 'swap' });
      await f.load();
      document.fonts.add(f);
      return family;
    } catch {
      return null;
    }
  }));
  return loading;
}

// 絶頂にかかわる強い言葉（大きめ・太い書体で）
const STRONG_RE = /絶頂|イく|イっ|イッ|イか|イけ|イこ|果て|ぴゅ|びゅ|どぴゅ|ドピュ|ビュ|出ちゃ|出して|出しきり|出しきっ|射精|搾り取|しぼり取|搾りき|ぜんぶ出|最後の一滴|限界/;
/** 強い言葉か（絶頂にかかわる言葉が入っている） */
export function isStrongText(text) {
  return STRONG_RE.test(String(text ?? ''));
}

// オノマトペらしい短い言葉（かな・♡・！・〜 だけ、8 文字まで）
const ONOMA_RE = /^[ぁ-んァ-ヶー〜～っッ…！!？?♡♥♪゛゜]+$/;
/** オノマトペらしい（大きな文字を、桃色のオノマトペの書体で出す） */
export function isOnomaText(text) {
  const s = String(text ?? '');
  return s.length > 0 && [...s].length <= 9 && ONOMA_RE.test(s);
}
