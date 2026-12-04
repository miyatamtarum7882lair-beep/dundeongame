// File: src/data/characterDesigns.js
// ChatGPT に渡すプロンプトの材料。キャラの説明は、全モーションで同じ文を使う。
// 参考画像と違うときは、ここを書き換える。
export const DESIGNS = {
  hero: {
    who: '成人の男性（20代）。真面目で、少し頼りない表情。',
    look: [
      '髪: 短い茶髪。左右対称に近い形で、分け目は目立たせない',
      '上半身: 青い長袖のチュニック（青は #4da3ff に近い色）。その上に茶色の革のベスト。胸の中央に金色の留め具が1つ',
      '下半身: 茶色のズボンと茶色の革のブーツ。腰に細い茶色のベルト'
    ],
    none: [
      'マント',
      '剣・鞘・盾・杖などの武器（全ポーズで素手。攻撃のポーズでも持たせない）',
      'ポーチ・肩当て・手袋・帽子・アクセサリー'
    ]
  }
  // 仲間・堕ちた仲間の見た目は src/data/companionDesigns.js（2026-12-04。敵の女の子と同じ規格で描く）
};

// 画像の形と、キャラの大きさ（画像の高さに対する割合）。コマ数が多いほど小さくする
export function canvasSpec(draw) {
  if (draw === 1) return { shape: '縦長（2:3、例 1024×1536）', heightPct: 70 };
  if (draw === 2) return { shape: '横長（3:2、例 1536×1024）', heightPct: 55 };
  if (draw === 3) return { shape: '横長（3:2、例 1536×1024）', heightPct: 50 };
  return { shape: '横長（3:2、例 1536×1024）', heightPct: 40 };
}

export const FEET_LINE_PCT = 15;   // 足元を、画像の下端からこの高さに揃える