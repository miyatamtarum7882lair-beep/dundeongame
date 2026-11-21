// File: src/data/enemyThemes.js
// 敵ごとのテーマ色。技の発光・技名の帯・粒子・吹き出しに使う。
// ゲームの主題（チャームポイントの誘惑に負けていく）に合わせ、main は全員ピンク系。
// キャラの個性は sub（presentation.colorImage を元にした副色）で出す。
// main 主色（ピンク系） / sub 副色（キャラの色） / glow 光の色（淡いピンク） / accent 締めの色
// 技の台本（skillStages.js）では '$main' '$sub' '$glow' '$accent' と書くと、この色に置き換わる。
export const ENEMY_THEMES = {
  thiefChan: { main: '#ff5fa2', sub: '#ffd36b', glow: '#ffe3f2', accent: '#c2186b' },   // ピンク＋金（盗品のきらめき）
  kissDevil: { main: '#ff4f9a', sub: '#b04fff', glow: '#f3dcff', accent: '#8a1f8f' },   // ピンク＋紫（唇のつや）
  peachGal: { main: '#ff7ab8', sub: '#ffb3c8', glow: '#ffe6f0', accent: '#e0407f' },    // 濃いピンク＋桃色
  jitoMaid: { main: '#ff6fa8', sub: '#3a3550', glow: '#f2e6ff', accent: '#8fa3c8' },    // 黒＋ピンクの差し色
  sweetOnee: { main: '#ff9fc8', sub: '#fff1d6', glow: '#fff4f8', accent: '#e07aa8' },   // 淡いピンク＋クリーム色
  fallenSister: { main: '#ff6fa8', sub: '#9a7bff', glow: '#efe6ff', accent: '#e0314f' },   // 黒い修道服＋淡い紫＋赤いハート
  fallenDancer: { main: '#ff5f7e', sub: '#ffd36b', glow: '#fff0d6', accent: '#e0a030' },   // 赤寄りのピンク＋金
  pinkBreathImp: { main: '#ff9ab8', sub: '#ffd6e6', glow: '#fff4f8', accent: '#ff7a8a' },  // 白っぽいピンク＋ピーチ
  bustSuccubus: { main: '#ff3d7a', sub: '#ff3355', glow: '#ffd36b', accent: '#b0103a' },   // 深い赤＋金（ユニーク）
  plumpGal: { main: '#ff6f9f', sub: '#5ad1ff', glow: '#ffe9a8', accent: '#ffd36b' },       // ピンク＋水色＋金（ユニーク）
  // ステージ 2
  nekoMaid: { main: '#ff6fa8', sub: '#ffcc33', glow: '#fff3d6', accent: '#3a3550' },        // ピンク＋金色の猫の目＋黒
  soleImp: { main: '#ff5fa2', sub: '#9966ff', glow: '#f0e0ff', accent: '#7a3fd0' },         // ピンク＋紫
  sexyBunny: { main: '#ff3d7a', sub: '#ff3355', glow: '#ffd36b', accent: '#20101a' },       // 深い赤＋金＋黒（ユニーク）
  traineeSuccubus: { main: '#ff6f9f', sub: '#ff5577', glow: '#ffe3ee', accent: '#3a4070' },  // ピンク＋紺のブレザー
  bustOnee: { main: '#ff9fc8', sub: '#ff88aa', glow: '#fff4e6', accent: '#e07aa8' },        // 淡いピンク＋クリーム
  hipOnee: { main: '#ff5f8f', sub: '#7755ff', glow: '#ffd36b', accent: '#1a0a2a' },         // ピンク＋青紫＋金（ユニーク）
  hipThief: { main: '#ff6f9f', sub: '#ff9933', glow: '#fff0d6', accent: '#7a4a20' },        // ピンク＋橙
  nigiIdol: { main: '#ff7ab8', sub: '#33ccff', glow: '#f0faff', accent: '#ff4f9a' },        // ピンク＋水色
  thighBunny: { main: '#ff9ab8', sub: '#cc6688', glow: '#fff4f8', accent: '#ffffff' },      // 白っぽいピンク＋白
  princess: { main: '#ff7ab8', sub: '#ffd36b', glow: '#fff6d6', accent: '#e0314f' }         // ピンク＋金＋赤い宝石（ボス）
};

const DEFAULT_THEME = { main: '#ff7ac0', sub: '#d17aff', glow: '#ffe3f2', accent: '#ff3d8b' };

// 主人公が抵抗に成功したときの色。これも淡いピンク（抗えても、甘さは消えない）
export const RESIST_COLORS = { main: '#ffd1e8', glow: '#ffffff' };

export function themeOf(speciesId) {
  return ENEMY_THEMES[speciesId] ?? DEFAULT_THEME;
}

// '$main' などのテーマ参照を、実際の色に置き換える。配列にも使える
export function resolveColor(value, theme) {
  if (Array.isArray(value)) return value.map((v) => resolveColor(v, theme));
  if (typeof value === 'string' && value.startsWith('$')) return theme[value.slice(1)] ?? DEFAULT_THEME.main;
  return value;
}
