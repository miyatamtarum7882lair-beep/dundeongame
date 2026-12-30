// File: src/data/signatures.js
// 女の子それぞれの「看板の攻め」の、常時の性質（battle/combatSignature.js）。数値は balance.js の signature.lure
//   edge           寸止め：当たるたびに焦らしが積もり、積もりきると一気に解放
//   permit         許しのささやき：MP が減るほど、技が強い
//   afterglowChase 余韻への追い打ち：絶頂のあとの余韻のあいだ、技が強く、離れていても詰めてくる
//   sync           合わせ技：同じ性質の子と二人で、主人公の隣に並ぶと強い
//   技で使う仕掛け（予告・地形・押し出し・暗闇・絶頂の宣言）は、技の setup に書く（data/skills*.js）
//     例 setup: { kind: 'strike', pattern: 'timed', area: { shape: 'blast', r: 1 }, mpRate: 0.2, attr: 'mouth', label: '…', awake: { mpRate: 0.3 } }
//   割り当て（子ごとの看板の攻め）は、作り直し（docs/rework-plan.md）で外した。新しい子の分をここに足す

export const SIGNATURE_TRAITS = {};

/** その種族の常時の性質（無ければ空） */
export function signatureTraitsOf(speciesId) {
  return SIGNATURE_TRAITS[speciesId] ?? {};
}

// 予告の型の名前（画面の札・ログ）
export const STRIKE_PATTERNS = {
  timed: { label: '時限の床', mark: '時' },
  predict: { label: '先読み', mark: '読' },
  safe: { label: '安全地帯', mark: '安' },
  ripple: { label: '波紋', mark: '波' },
  rhythm: { label: 'リズム', mark: '拍' },
  bounce: { label: '跳ね返り', mark: '跳' },
  feint: { label: 'うその予告', mark: '尾' },
  landing: { label: '着地', mark: '着' },
  charm: { label: 'チャームポイント', mark: '♥' },
  kit: { label: '予告', mark: '♥' },   // その子のしくみが決めるマス（水の都の子。battle/girls/lagoon/）
  area: { label: '範囲', mark: '♥' }
};

// チャームポイントの見た目（床の印・余韻の演出）
export const CHARM_LOOK = {
  mouth: { label: '唇', icon: '💋', shape: 'lips', color: '#ff4f7a' },
  bust: { label: '胸', icon: '♥', shape: 'heart', color: '#ff7bb5' },
  hip: { label: 'お尻', icon: '🍑', shape: 'heart', color: '#c77dff' },
  foot: { label: '脚', icon: '👣', shape: 'heart', color: '#3fc9c0' },
  hand: { label: '指', icon: '✋', shape: 'heart', color: '#ff8a6b' }
};

// 地形の名前
export const TERRAIN_KINDS = {
  slick: { label: 'ぬるぬる床', icon: '💧', color: '#9fe3ff' },
  scent: { label: '甘い香り', icon: '♨', color: '#ff9fd0' },
  sofa: { label: 'ふかふかソファ', icon: '♥', color: '#ff7ac8' },
  light: { label: 'スポットライト', icon: '✦', color: '#fff3c0' },
  stage: { label: '舞台', icon: '★', color: '#ff4f7a' },
  fence: { label: 'ハートの柵', icon: '♥', color: '#ff4fa3' },
  // 水の都の子が、床に残す物（2026-12-30。battle/combatLagoon.js・ui/lagoon/marks.js）
  ribbon: { label: 'リボン', icon: '🎀', color: '#ffb0dc' },
  powder: { label: 'おしろいの粉', icon: '✿', color: '#ff9fd8' },
  sweet: { label: '甘い香り', icon: '♨', color: '#ff8fa8' },
  mist: { label: '桃色のもや', icon: '♨', color: '#ff9ab8' }   // 桃色吐息小悪魔（battle/girls/pinkBreathImp.js）：上にいると、口から吸われやすい
};
