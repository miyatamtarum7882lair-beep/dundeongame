// File: src/data/enemyThemes.js
// 敵ごとのテーマ色。技の発光・技名の帯・粒子・吹き出しに使う。
// ゲームの主題（チャームポイントの誘惑に負けていく）に合わせ、main は全員ピンク系。
// キャラの個性は sub（presentation.colorImage を元にした副色）で出す。
// main 主色（ピンク系） / sub 副色（キャラの色） / glow 光の色（淡いピンク） / accent 締めの色
// 技の台本（skillStages.js）では '$main' '$sub' '$glow' '$accent' と書くと、この色に置き換わる。
export const ENEMY_THEMES = {
  kitten: { main: '#ff4fa3', sub: '#c86bff', glow: '#ffd6ec', accent: '#ff2d86' },
  blackRibbon: { main: '#ff7ec4', sub: '#d17aff', glow: '#ffe3f2', accent: '#ff3d8b' },
  pinkFox: { main: '#ff5fa8', sub: '#ff9ac2', glow: '#ffe6f1', accent: '#ffb35c' },
  thiefGirl: { main: '#ff7ab8', sub: '#a8dcff', glow: '#ffe8f4', accent: '#ff4fa3' },
  mikuGirl: { main: '#ff6fb0', sub: '#5fe0c0', glow: '#ffe6f2', accent: '#ff3d8b' },
  pleadingBunny: { main: '#ff8fc4', sub: '#ffd36b', glow: '#fff0f6', accent: '#ff4fa3' },
  angelGirl: { main: '#ff9fd0', sub: '#ffe28a', glow: '#fff3fa', accent: '#ff6fb0' },
  blondeBunny: { main: '#ff5c9d', sub: '#ffcf5c', glow: '#ffe1ee', accent: '#c2185b' },
  blueHairGal: { main: '#ff7ab8', sub: '#8fb8ff', glow: '#ffe6f3', accent: '#ff4fa3' },
  darkSister: { main: '#e0479a', sub: '#a070ff', glow: '#ffd9ee', accent: '#7a1f5c' },
  dreamLady: { main: '#ffa6cf', sub: '#e6d6ff', glow: '#fff3f9', accent: '#ff6fb0' },
  kissHunter: { main: '#ff4f9a', sub: '#7fe08f', glow: '#ffe1ef', accent: '#e0005f' },
  littleDevilLady: { main: '#ff6fae', sub: '#b8e6ff', glow: '#ffe3f1', accent: '#d61f6e' },
  pamperingLady: { main: '#ff9ccb', sub: '#a8dcff', glow: '#fff0f7', accent: '#ff6fb0' },
  powerBunny: { main: '#ff6f9f', sub: '#ffa64d', glow: '#ffe6ee', accent: '#ff3d7f' },
  silverFoxMaid: { main: '#ff8cc0', sub: '#d6e2f0', glow: '#fff0f7', accent: '#c94f8f' },
  velvetBunny: { main: '#ff3f8e', sub: '#ff9ac2', glow: '#ffdcea', accent: '#a0124f' },
  whisperDevil: { main: '#ff8fbf', sub: '#b77cff', glow: '#fff0f6', accent: '#8a2d6e' },
  demonicChinaGirl: { main: '#ff3fa0', sub: '#d65cff', glow: '#ffd9f0', accent: '#ffcf5c' },
  sakuraEnchantress: { main: '#ff9fc6', sub: '#c070ff', glow: '#fff0f5', accent: '#ff5c9d' },
  tricksterDevil: { main: '#ff2f8f', sub: '#9a4dff', glow: '#ffd2ea', accent: '#ff4f4f' },
  // 追加18体・前半8体
  blondeMaid: { main: '#ff7ab8', sub: '#ffd36b', glow: '#fff1f7', accent: '#c94f8f' },
  sweetBunny: { main: '#ff8fc4', sub: '#ffc6e0', glow: '#fff3f9', accent: '#ff5c9d' },
  yandereGirl: { main: '#ff4f8a', sub: '#a0204f', glow: '#ffd9e6', accent: '#6a0030' },
  littleDevilMaid: { main: '#ff6fb0', sub: '#9a6dff', glow: '#ffe3f1', accent: '#d61f6e' },
  jiangshiGirl: { main: '#ff6f9f', sub: '#ffcf5c', glow: '#ffe6ee', accent: '#c2185b' },
  silverDevil: { main: '#ff9fd0', sub: '#d6e2f0', glow: '#fff4fa', accent: '#ff5fa8' },
  expressionlessSuccubus: { main: '#e06fb0', sub: '#8f7bff', glow: '#f3e6ff', accent: '#5a2d8a' },
  sweetCatMaid: { main: '#ff7aa8', sub: '#e04f5f', glow: '#fff0f4', accent: '#ffd36b' },
  // 追加18体・後半10体
  demonicLady: { main: '#ff3fa0', sub: '#7a1f5c', glow: '#ffd9ee', accent: '#ffd36b' },
  mischievousDevil: { main: '#ff5fa8', sub: '#9a4dff', glow: '#ffe1f0', accent: '#ff2d86' },
  shyIdol: { main: '#ff7ac0', sub: '#7fd8ff', glow: '#fff0f8', accent: '#ffd36b' },
  corruptionLady: { main: '#e0479a', sub: '#c070ff', glow: '#ffd9ee', accent: '#5a1040' },
  pinkSuccubus: { main: '#ff4fa3', sub: '#d070ff', glow: '#ffd6ec', accent: '#8a1f5c' },
  curvyLittleDevil: { main: '#ff4f8a', sub: '#ff9ac2', glow: '#ffe1ee', accent: '#c2185b' },
  bluePrincess: { main: '#ff8fc4', sub: '#5f8fff', glow: '#f0f4ff', accent: '#ffd36b' },
  blackSister: { main: '#d0307a', sub: '#2a1a3a', glow: '#f3d9ea', accent: '#8a2d6e' },
  silverBunny: { main: '#ff8cc0', sub: '#d6e2f0', glow: '#ffffff', accent: '#ff4fa3' },
  assertiveMaid: { main: '#ff8fc4', sub: '#ff4f8a', glow: '#fff0f7', accent: '#c94f8f' },
  amaamaOtete: { main: '#ff4f8a', sub: '#ffd36b', glow: '#ffe0ec', accent: '#2b1a24' },
  muniMuni: { main: '#ff9fcf', sub: '#e6e6f0', glow: '#fff6fb', accent: '#c46aa0' },
  cosplayer: { main: '#ff6fb5', sub: '#ffffff', glow: '#ffe6f4', accent: '#ffcf4f' },
  chapatsuJD: { main: '#ff8fb0', sub: '#d9a066', glow: '#fff0f2', accent: '#b0405e' },
  majo: { main: '#ff6fb5', sub: '#b88cff', glow: '#f6eaff', accent: '#3a2a3e' },
  odoriko: { main: '#ff7fa8', sub: '#e0b04f', glow: '#fff3e0', accent: '#5a3a7a' },
  teisatu: { main: '#ff7fb0', sub: '#4f7bff', glow: '#eef2ff', accent: '#c8f02a' },
  tia: { main: '#ff8fc4', sub: '#5b8fd6', glow: '#fff4f9', accent: '#ffd9a0' },
  yellowHip: { main: '#ff8fb0', sub: '#ffd23f', glow: '#fffbe6', accent: '#3a3030' },
  silverBob: { main: '#ff6f9f', sub: '#d0304a', glow: '#fff0f4', accent: '#3a3040' },
  whipDemoness: { main: '#ff5fa8', sub: '#8a2dbe', glow: '#f6eaff', accent: '#1e1420' },
  fangTwintail: { main: '#ff4f8a', sub: '#c0203a', glow: '#ffe6ee', accent: '#2a1a30' },
  mercenary: { main: '#ff8fb0', sub: '#c9a24f', glow: '#fff6e6', accent: '#3a3a40' },
  backlessBeauty: { main: '#ff7fa8', sub: '#e0b04f', glow: '#fff3e0', accent: '#1a1418' },
  succubusNun: { main: '#ff6fb5', sub: '#9a5fd0', glow: '#fff0fa', accent: '#ffd36b' },
  heartEyeDevil: { main: '#ff6fb5', sub: '#ffb0d8', glow: '#fff0f7', accent: '#3a2030' },
  nurse: { main: '#ff8fc4', sub: '#4fd0e0', glow: '#f0fffe', accent: '#ffffff' },
  latexGal: { main: '#ff6f9f', sub: '#b0203a', glow: '#fff0f2', accent: '#2a1414' },
  bedroomDevil: { main: '#ff8fb8', sub: '#c0405a', glow: '#fff2f6', accent: '#5a2a3a' },
  roseMaid: { main: '#ff5f8f', sub: '#d0203a', glow: '#fff0f2', accent: '#1a1018' },
  // 堕ちた冒険者
  angelSister: { main: '#ff9fd0', sub: '#2a3a6a', glow: '#fff6e0', accent: '#e8c36a' },
  indigoIdol: { main: '#ff7ac8', sub: '#5a4fd0', glow: '#f0eeff', accent: '#2a2440' },
  pinkCat: { main: '#ff4fa3', sub: '#3a3050', glow: '#ffe3f2', accent: '#c0207a' },
  // 強敵・第5弾
  lilacNeko: { main: '#b98cff', sub: '#6b4fa8', glow: '#f1e8ff', accent: '#ff8fc8' },
  cautionHood: { main: '#ff4f6e', sub: '#2a2a30', glow: '#fff0f2', accent: '#ffd23f' },
  wetSilverLady: { main: '#7fd3ff', sub: '#1a2440', glow: '#eef8ff', accent: '#ff8fc8' },
  jitoTwintail: { main: '#3fd6c9', sub: '#1f3a40', glow: '#e6fffb', accent: '#ff7ac8' },
  tongueBunny: { main: '#ff6fa8', sub: '#1e2a5a', glow: '#fff0f6', accent: '#ffd36b' },
  hornedEmpress: { main: '#e8b84a', sub: '#2a1a14', glow: '#fff6e0', accent: '#c0204a' },
  fangPuppy: { main: '#8fd0ff', sub: '#3a4a6a', glow: '#eef8ff', accent: '#ff8fc8' },
  heartHandBunny: { main: '#ff6fae', sub: '#1a1a22', glow: '#f0fff2', accent: '#9fe0a8' },
  crimsonDemonMaid: { main: '#ff3f8e', sub: '#1a1018', glow: '#ffe6f0', accent: '#3f7fff' },
  ribbonMaid: { main: '#ff5a6e', sub: '#3a2a30', glow: '#fff0f2', accent: '#d0203a' },
  crimsonTwintail: { main: '#ff2d5a', sub: '#1a0a14', glow: '#ffe0e8', accent: '#b01040' },
  furWolf: { main: '#c58bff', sub: '#4a3070', glow: '#f6eeff', accent: '#ff8fc8' },
  beretDevil: { main: '#c070ff', sub: '#1a1a22', glow: '#f6eaff', accent: '#8fff7a' },
  momoImp: { main: '#ff8fc0', sub: '#2a1a22', glow: '#fff0f6', accent: '#ff4f9a' },
  smirkSuccubus: { main: '#ff4fa3', sub: '#2a1a20', glow: '#ffe6f2', accent: '#c0104a' },
  shushCat: { main: '#ffb84a', sub: '#1a2a2a', glow: '#fff6e6', accent: '#3fd6c9' },
  whisperTwins: { main: '#ff8fc8', sub: '#2a5a6a', glow: '#f0faff', accent: '#ff4f9a' },
  // 強敵・第6弾
  shackleAne: {main: '#c9a6ff', sub: '#2a1a3a', glow: '#f6eeff', accent: '#ff6fae'},
  leashImo: {main: '#ff8fc8', sub: '#2a1a3a', glow: '#fff0f6', accent: '#c9a6ff'},
  peachHorn: {main: '#ff6f9a', sub: '#3a1a2a', glow: '#ffe6ee', accent: '#ffb3c8'},
  violetHorn: {main: '#9a7fff', sub: '#1e1a3a', glow: '#efeaff', accent: '#ff8fc8'},
  tasteAo: {main: '#7fc8ff', sub: '#1a2a4a', glow: '#eef8ff', accent: '#ff6fa8'},
  tasteKii: {main: '#ffc46b', sub: '#3a2a1a', glow: '#fff6e6', accent: '#ff6fa8'},
  streamerGal: {main: '#ff7ac8', sub: '#1e1e24', glow: '#fff0f6', accent: '#ffffff'},
  kunoichi: {main: '#ff9f6b', sub: '#3a1a14', glow: '#fff0e6', accent: '#ff4f6e'},
  casinoBunny: {main: '#3fd6c9', sub: '#0e1a20', glow: '#e6fffb', accent: '#ff7ac0'},
  whimCat: {main: '#ffcf6b', sub: '#3a2a1a', glow: '#fff6e0', accent: '#ff7ac0'},
  secretaryBunny: {main: '#6b8fff', sub: '#14183a', glow: '#eef2ff', accent: '#3fd6e0'},
  maskDJ: {main: '#ffe14f', sub: '#1a1a1a', glow: '#fffbe0', accent: '#3fd6c9'},
  bunChina: {main: '#ff6f8f', sub: '#1a1414', glow: '#fff0f2', accent: '#e8c36a'},
  foxMiko: {main: '#ff7a9a', sub: '#3a1018', glow: '#ffeef2', accent: '#e8c36a'},
  clingyDevil: {main: '#ff8fb8', sub: '#2a1a20', glow: '#fff0f6', accent: '#c0104a'},
  poleBunny: {main: '#ffffff', sub: '#3a3a48', glow: '#fff6fb', accent: '#ff6fae'},
  sheerFairy: {main: '#e6c8ff', sub: '#3a3060', glow: '#fbf6ff', accent: '#9fe3ff'},
  fallenTutor: {main: '#ff6fae', sub: '#1a1420', glow: '#ffeef6', accent: '#4a4a5a'},
  maskedNun: {main: '#e8c36a', sub: '#14141e', glow: '#fff6e0', accent: '#c0204a'},
  barBunny: {main: '#c08b5a', sub: '#1a1010', glow: '#fff0e0', accent: '#a35cff'},
  nappingMaid: {main: '#c9c9e8', sub: '#2a2a3a', glow: '#f6f6ff', accent: '#ff8fc8'},
  headMaid: {main: '#e0304f', sub: '#140c10', glow: '#ffe6ea', accent: '#e8c36a'}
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
