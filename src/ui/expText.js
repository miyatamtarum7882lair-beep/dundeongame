// File: src/ui/expText.js
// オーブの周囲や図鑑の狭い欄でも、桁が多い経験値の大きさが読めるようにする。
const compact = new Intl.NumberFormat('ja-JP', { notation: 'compact', maximumSignificantDigits: 4 });
export const expText = (n) => n < 10000 ? String(Math.round(n)) : compact.format(n);
