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
  princess: { main: '#ff7ab8', sub: '#ffd36b', glow: '#fff6d6', accent: '#e0314f' },        // ピンク＋金＋赤い宝石（ボス）
  // ステージ 3（docs/stage3/design.md）
  witchSuccubus: { main: '#ff5fb0', sub: '#c070ff', glow: '#f3dcff', accent: '#2a1030' },   // ピンク＋紫＋黒の帽子
  kissBunny: { main: '#ff4f7a', sub: '#ff7aa0', glow: '#ffe3ee', accent: '#1a2a5a' },       // 唇の赤ピンク＋紺
  hypnoSister: { main: '#ff8fc8', sub: '#d9b8ff', glow: '#fff6d6', accent: '#1a1a24' },     // ピンク＋淡い紫＋黒の修道服（ユニーク）
  twinAngel: { main: '#ff9fd0', sub: '#9fd0ff', glow: '#f0faff', accent: '#ff6fb8' },       // ピンク＋水色
  twinDevil: { main: '#ff5c9d', sub: '#ff9fc8', glow: '#ffe3f2', accent: '#2a1018' },       // ピンク＋黒い手袋
  meltBunny: { main: '#ff7a9f', sub: '#ffb36b', glow: '#fff0d6', accent: '#3a2010' },       // ピンク＋琥珀
  bigHipBunny: { main: '#ff6fae', sub: '#ff8fc0', glow: '#ffe3f2', accent: '#1a0a14' },     // 濃いピンク
  pleadBunny: { main: '#ff9fc8', sub: '#c8a8ff', glow: '#fff4fa', accent: '#ffd36b' },      // 淡いピンク＋薄紫
  backBunny: { main: '#ff8fc0', sub: '#e6e6ff', glow: '#ffffff', accent: '#3355aa' },       // ピンク＋銀＋青い蝶ネクタイ
  loveBunny: { main: '#ff4fa3', sub: '#3a8ee0', glow: '#ffe3f2', accent: '#ff2d6b' },       // ピンク＋青
  pamperOnee: { main: '#ff8fb8', sub: '#ffd6a0', glow: '#fff6e6', accent: '#1a1014' },      // ピンク＋金＋黒のドレス
  shrinkWitch: { main: '#ff6fb8', sub: '#b48cff', glow: '#f3e6ff', accent: '#e0314f' },     // ピンク＋紫の帽子
  gooGirl: { main: '#ff5fa2', sub: '#8a6a9e', glow: '#f0d6ff', accent: '#120a18' },         // ピンク＋黒い粘液（ユニーク）
  clingBunny: { main: '#ff7ab8', sub: '#e0a030', glow: '#fff0d6', accent: '#2a1a0a' },      // ピンク＋金
  casinoBunny: { main: '#ff5f9f', sub: '#ffd36b', glow: '#fff6d6', accent: '#101018' },     // ピンク＋金＋黒（ボス）
  // ステージ 4（docs/stage4/design.md）
  headMaid: { main: '#ff4f7a', sub: '#e0a030', glow: '#fff0e0', accent: '#120a10' },        // 赤ピンク＋金＋黒（ボス）
  brattyMaid: { main: '#ff5fa8', sub: '#ffffff', glow: '#ffe3f2', accent: '#1a0a14' },      // ピンク＋白い毛
  wetMaid: { main: '#ff7ab8', sub: '#40b0e0', glow: '#e6f6ff', accent: '#9a7ad0' },         // ピンク＋水色＋藤色
  skirtMaid: { main: '#ff6fae', sub: '#a060d0', glow: '#f3e6ff', accent: '#101018' },       // ピンク＋紫＋黒
  maskedNun: { main: '#ff6fb8', sub: '#a070e0', glow: '#efe0ff', accent: '#0a0a12' },       // ピンク＋紫＋黒の修道服
  glassSaint: { main: '#c070ff', sub: '#8fe07a', glow: '#f2e8ff', accent: '#2a1840' },      // 紫＋スライムの黄緑（ドレインスライムの魔女。ユニーク）
  tamer: { main: '#ff8fc0', sub: '#ffb020', glow: '#fff4d6', accent: '#3aa0d0' },           // ピンク＋黄＋水色
  hoseOnee: { main: '#ff6fa8', sub: '#606070', glow: '#f0e6f0', accent: '#1a1a20' },        // ピンク＋パンストの灰
  milkMama: { main: '#ff9fc8', sub: '#fff0c0', glow: '#fffaf0', accent: '#d06090' },        // 淡いピンク＋クリーム
  secretarySucc: { main: '#ff4fa3', sub: '#d040a0', glow: '#ffe3f2', accent: '#202028' },   // ピンク＋紫ピンク＋スーツの灰
  latexDoll: { main: '#ff5f9a', sub: '#9a80e0', glow: '#efe6ff', accent: '#0a0a10' },       // ピンク＋薄紫＋黒いラバー
  smugAngel: { main: '#ff7ac8', sub: '#c040c0', glow: '#fff4fa', accent: '#8fb8ff' },       // ピンク＋紫＋白い羽
  veilDancer: { main: '#ff8fc0', sub: '#e0b060', glow: '#fff6e6', accent: '#b080e0' },      // ピンク＋金＋紫
  bustFox: { main: '#ff7ab0', sub: '#e8c070', glow: '#fff6e0', accent: '#101010' },         // ピンク＋狐の金
  peonyFox: { main: '#ff6f9f', sub: '#ffb0c8', glow: '#fff0f4', accent: '#e0a030' },        // 牡丹のピンク＋金
  oldFox: { main: '#ff5f9f', sub: '#d0a030', glow: '#fff6d6', accent: '#2a2028' },          // ピンク＋金＋灰のしっぽ（ユニーク）
  // 最後のステージ（docs/final-girls/design.md）。どれもピンクが主
  queenSucc: { main: '#ff3f8f', sub: '#ffd36b', glow: '#ffe3f2', accent: '#0a0a10' },   // ピンク＋金髪＋黒いラテックス
  hushCat: { main: '#ff7ab8', sub: '#ffc040', glow: '#fff4dc', accent: '#141018' },
  dragonMiko: { main: '#ff6fa0', sub: '#ff9a60', glow: '#fff0e6', accent: '#f4f0ff' },
  lickOnee: { main: '#ff5fa8', sub: '#4a80ff', glow: '#e6f0ff', accent: '#c0c0d0' },
  dropoutMage: { main: '#ff6fb8', sub: '#a050ff', glow: '#f3e6ff', accent: '#ffd36b' },
  crestGal: { main: '#ff3fa0', sub: '#ffd36b', glow: '#ffe3f2', accent: '#101010' },
  fallingAngel: { main: '#ff8fc8', sub: '#80d0ff', glow: '#f0faff', accent: '#ffffff' },
  scentBunny: { main: '#ff4f80', sub: '#e03050', glow: '#ffe6ea', accent: '#101010' },
  squatBunny: { main: '#ff7ab8', sub: '#c0c8e0', glow: '#f6f8ff', accent: '#101018' },
  whiteSucc: { main: '#ff9fd0', sub: '#f0f0ff', glow: '#ffffff', accent: '#c0c0e0' },
  bellGirl: { main: '#ff7ab8', sub: '#ffd040', glow: '#fff8dc', accent: '#ffffff' },
  crowdOnee: { main: '#ff5f9f', sub: '#5a4060', glow: '#f0e6f0', accent: '#101010' },
  copyImp: { main: '#ff5fb0', sub: '#40a0ff', glow: '#e6f4ff', accent: '#101018' },
  prefect: { main: '#ff7ab0', sub: '#a0a0c0', glow: '#f4f4ff', accent: '#203060' },
  clawFiend: { main: '#ff4f9f', sub: '#8020a0', glow: '#f0dcff', accent: '#ffd36b' },   // ユニーク
  collarImp: { main: '#ff60b0', sub: '#202020', glow: '#ffe3f2', accent: '#ffd36b' },
  rainOnee: { main: '#ff8fc0', sub: '#80a0c0', glow: '#eaf2ff', accent: '#303040' },
  pirate: { main: '#ff3f7f', sub: '#a02040', glow: '#ffe6ee', accent: '#ffd36b' },
  seniorWitch: { main: '#ff6fa0', sub: '#8a2040', glow: '#fff4e6', accent: '#f0e0c0' },   // 学園のボス
  bully: { main: '#ff7ab0', sub: '#b07850', glow: '#fff0e6', accent: '#909090' },
  peachHorn: { main: '#ff88c0', sub: '#ffffff', glow: '#fff0f8', accent: '#ff4f9f' },
  violetHorn: { main: '#ff5fb0', sub: '#8040c0', glow: '#efe0ff', accent: '#101010' },
  pinkSaint: { main: '#ff70c0', sub: '#b070ff', glow: '#fff4fa', accent: '#ffffff' },   // 最終ボス
  // 召喚の子（2026-12-12。ボス級）
  tongueFiend: { main: '#ff3f8f', sub: '#201020', glow: '#ffe0f0', accent: '#ffd36b' },
  hornNun: { main: '#ff4f7f', sub: '#b01838', glow: '#ffe6ee', accent: '#101010' },
  goldEmpress: { main: '#ff6fa8', sub: '#d0a020', glow: '#fff4d0', accent: '#6a2a8a' },
  throneHips: { main: '#ff5fb0', sub: '#3060d0', glow: '#e6eeff', accent: '#101018' },
  roseBride: { main: '#ff6fa8', sub: '#ffffff', glow: '#fff0f6', accent: '#e02060' },
  moonWolf: { main: '#ff8fc8', sub: '#a0b0e0', glow: '#f0f4ff', accent: '#3050a0' },
  tailMaw: { main: '#ff5fc0', sub: '#a070e0', glow: '#f4e6ff', accent: '#101010' },
  // 東洋の町の子（2026-12-15）
  sealNymph: { main: '#ff8fd8', sub: '#f4f0ff', glow: '#fff0fa', accent: '#d0103a' },
  yuFox: { main: '#ff8fc0', sub: '#8fc8ff', glow: '#eef6ff', accent: '#ffd36b' },
  fallenPaladin: { main: '#ff7ab0', sub: '#ffd36b', glow: '#fff8e0', accent: '#101018' },
  nurseImp: { main: '#ff5fc8', sub: '#a050d0', glow: '#ffe6f6', accent: '#101010' },
  pandaMaid: { main: '#ff8fc8', sub: '#9fd0ff', glow: '#f0f8ff', accent: '#202028' },
  goldBikini: { main: '#ff6fa8', sub: '#ffc23a', glow: '#fff4d0', accent: '#202020' },
  // サキュバス学園の子（2026-12-18）
  hipSwayDancer: { main: '#ff7ab0', sub: '#f0b040', glow: '#fff4d8', accent: '#181018' },
  brushSensei: { main: '#ff6fa0', sub: '#3a4a8a', glow: '#ffe8f0', accent: '#d0103a' },
  cleavageWitch: { main: '#ff7ad0', sub: '#b070ff', glow: '#f6e8ff', accent: '#181020' },
  kissmarkCheer: { main: '#ff5fa8', sub: '#ffffff', glow: '#ffe6f2', accent: '#202020' },
  toeGymnast: { main: '#ff8fc8', sub: '#8fd8ff', glow: '#f0faff', accent: '#3060c0' },
  padlockMaid: { main: '#ff7ab8', sub: '#ffd6ea', glow: '#fff0f8', accent: '#c02060' },
  // 2 回目（2026-12-19）
  heartHandsMaid: { main: '#ff8fc0', sub: '#7fd0ff', glow: '#f0faff', accent: '#202028' },
  hipDropNurse: { main: '#ff8fc0', sub: '#c8a8f0', glow: '#ffffff', accent: '#e04080' },
  lickClerk: { main: '#ff6fb0', sub: '#a070e0', glow: '#ffe6f4', accent: '#201828' },
  candyBunny: { main: '#ff8fc8', sub: '#f0d070', glow: '#fff6dc', accent: '#201820' },
  stockingHonor: { main: '#ff7ab8', sub: '#9a6ad0', glow: '#f2e8ff', accent: '#181018' },
  flickRunner: { main: '#ff8fb8', sub: '#7fd8f0', glow: '#fff8c8', accent: '#f0d040' },
  // 3 回目（2026-12-19）
  fanserviceIdol: { main: '#ff8fc0', sub: '#f0d070', glow: '#fff6dc', accent: '#3a3a80' },
  pressChemist: { main: '#ff5f8f', sub: '#2a2030', glow: '#ffe0ea', accent: '#e02040' },
  pafuMaid: { main: '#ff9fd0', sub: '#8fd0f0', glow: '#fff0f8', accent: '#202028' },
  thighSensei: { main: '#e88fb0', sub: '#8a5a40', glow: '#ffeede', accent: '#402818' },
  heartbeatLibrarian: { main: '#ff8fc8', sub: '#c8a8f0', glow: '#f6eeff', accent: '#808090' },
  stringSensei: { main: '#ff9fc0', sub: '#f8f8ff', glow: '#fff4f8', accent: '#201820' },
  // 4 回目（2026-12-19）
  bustPresident: { main: '#ff8fc0', sub: '#2a3a78', glow: '#fff6dc', accent: '#e8c060' },
  kneadKickSwimmer: { main: '#ff8fc8', sub: '#7fd8f0', glow: '#f0faff', accent: '#202028' },
  bosomMiko: { main: '#ff8fb0', sub: '#e03a3a', glow: '#fff4ec', accent: '#a05a3a' },
  thighClampAdventurer: { main: '#ff8fb8', sub: '#f0c850', glow: '#fff8e0', accent: '#202020' },
  liftGal: { main: '#ff8fc0', sub: '#8fd0f0', glow: '#f0faff', accent: '#203060' },
  // ---- 花ひらく水の都（2026-12-30。data/lagoonGirls.js） ----  この都の床は藤色なので、main に青・藤色を使わない（予告の光が、床にとけて見えない）
  sweetsBunny: { main: '#ff8fa8', sub: '#fff0d8', glow: '#fff4f0', accent: '#e8485a' },
  shoeCat: { main: '#e06bff', sub: '#a8c0ff', glow: '#eef4ff', accent: '#ff8fc0' },
  beddingOnee: { main: '#f07aff', sub: '#c9b6ff', glow: '#f6f0ff', accent: '#ff9fc8' },
  powderImp: { main: '#ff9fd8', sub: '#fff0fa', glow: '#fff6fc', accent: '#ff4fa0' },
  jewelSeer: { main: '#c77dff', sub: '#ffd98a', glow: '#eeecff', accent: '#8f8cff' },
  rougeVampire: { main: '#e8406a', sub: '#ffc0cc', glow: '#ffe4ea', accent: '#7a1030' },
  tapeCat: { main: '#6fcfc0', sub: '#ffe08a', glow: '#eafff9', accent: '#ff7ab0' },
  windupLady: { main: '#ff6fd0', sub: '#7fa8ff', glow: '#eef4ff', accent: '#ffcf6a' },
  nailArtist: { main: '#ff8478', sub: '#ffd8d0', glow: '#fff0ec', accent: '#ff4f8a' },
  ferryCaptain: { main: '#ff7ab8', sub: '#7f98e8', glow: '#eef2ff', accent: '#ffc850' },
  roseWitch: { main: '#e0508a', sub: '#8f5ac0', glow: '#ffe0ee', accent: '#ffd06a' },
  wrapBunny: { main: '#ffb0dc', sub: '#ffffff', glow: '#fff4fb', accent: '#ff6fb0' },
  railingGal: { main: '#ff9a50', sub: '#8fe8f0', glow: '#fff2e0', accent: '#ff5f90' },
  flowerWolf: { main: '#ffcf58', sub: '#ff9fc8', glow: '#fffae0', accent: '#ff6f90' },
  parasolSuccubus: { main: '#ff7fe0', sub: '#c8d4ff', glow: '#f6f8ff', accent: '#9a7af0' },
  // もと仲間の 4 人（2026-12-31。docs/four-girls.md）
  maidAlly: { main: '#ff8fbe', sub: '#ffffff', glow: '#ffe9f3', accent: '#5a3a5a' },        // 桃色＋エプロンの白
  gyaruAlly: { main: '#ff7ab0', sub: '#ffc85a', glow: '#fff2cc', accent: '#9a5ae0' },       // ピンク＋金髪の金＋紫の瞳
  chinaAlly: { main: '#d06bff', sub: '#ff8fb8', glow: '#f1e6ff', accent: '#2a2440' },       // 紫のけむり＋ピンク＋黒いチャイナ
  loverAlly: { main: '#ff5f92', sub: '#ffc0a8', glow: '#ffe6e2', accent: '#8a5a48' }        // 恋の赤ピンク＋淡い栗色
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
