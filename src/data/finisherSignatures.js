// File: src/data/finisherSignatures.js
// その子だけの必殺技（シグネチャー）。finisherStyles.js の型（部位ごと）より優先する。
//   motif：一撃ごと・締めの演出の型（battle/finisherFx.js）／glyph：始まりに主人公の足元へ出る紋様（ui/fxShapes.js の形）
//   se：一撃ごとの音（seTable.js）／colors：粒の色（無ければその子の色）／shapes：散る形
//   hits・spread：攻撃回数と、最初から最後の一撃までの秒数（吸う量の合計は回数に関係なく同じ）
//   texts：一撃ごとの言葉／finish：締めの言葉
const P = '#ff7ac0';
const GOLD = '#ffd36b';
const W = '#ffffff';

export const FINISHER_SIGNATURES = {};
