// File: src/data/floorTraps.js
// 床のトラップ（2026-11-19。docs/traps.md）。階ごとにいくつか隠れていて、踏むまで分からない（罠見の水晶で見える）。
//   good：良い効果（3 割）・それ以外：悪い効果とイベント（7 割。女の子に負けるきっかけになるもの）
//   効き目は battle/combatFloorTraps.js、数値は balance.js の floorTraps
//   icon：見えたときの床の 1 文字 / color：その色 / text：踏んだときの一文
export const FLOOR_TRAPS = {
  // ---- 良い効果（6） ----
  healSpring: { good: true, label: '癒やしの泉', icon: '泉', color: '#9fe3ff', text: '澄んだ水が湧いた。我慢が回復する' },
  guardBlessing: { good: true, label: '女神の加護', icon: '護', color: '#9fe3ff', text: 'やさしい光に包まれた。しばらく、防御力が上がる' },
  powerShrine: { good: true, label: '力のほこら', icon: '力', color: '#ffd36b', text: '体に力がみなぎる。しばらく攻撃が強い' },
  treasure: { good: true, label: '隠し宝箱', icon: '宝', color: '#ffd36b', text: '床下に、宝箱が埋まっていた' },
  rpShard: { good: true, label: '雪辱の欠片', icon: '欠', color: '#9fe3ff', text: '負けた悔しさが、結晶になっていた。雪辱ポイントが増える' },
  stealthMoss: { good: true, label: '隠れ苔', icon: '苔', color: '#b8f28f', text: '苔の匂いが体を包む。しばらく気づかれにくい' },

  // ---- 悪い効果（11。2026-12-01：かかったら、そのまま収穫される流れに。battle/combatTrapHarvest.js） ----
  heartCage: { label: 'ハートの檻', icon: '檻', color: '#ff4fa3', text: 'ハートの檻が、降りてきた……動けない' },
  pinkGas: { label: '桃色のガス', icon: '霧', color: '#ff9fd0', text: '桃色のガスが噴き出した……視界がかすむ' },
  sweetMist: { label: '甘い霧', icon: '甘', color: '#ff7ab8', text: '甘い霧に包まれた……体の力が抜けていく' },
  alarmBell: { label: '呼び鈴', icon: '鈴', color: '#ff4fa3', text: 'リンリン……！ 鈴の音が、階じゅうに響いた' },
  pitfall: { label: '蜜壺の穴', icon: '穴', color: '#ff6fb8', text: '甘い蜜の穴に、足がはまった……抜けない' },
  heartShackle: { label: '引き寄せの鎖', icon: '鎖', color: '#ffb020', text: 'ハートの足枷が、女の子と鎖でつながった' },
  mirrorHall: { label: '見せつけの鏡', icon: '鏡', color: '#ff6fb8', text: '鏡に、弱いところが映し出された……' },
  memoryFloor: { label: '甘い記憶の床', icon: '憶', color: '#ff4fa3', text: '前に負けたときの記憶が、よみがえる……経験値が濃くなる' },
  slickFloor: { label: 'ぬるぬるの道', icon: '滑', color: '#9fe3ff', text: '女の子のほうへ、まっすぐ床がぬるぬるに……' },
  leakRune: { label: 'ゆるみの呪印', icon: '漏', color: '#c9a6ff', text: '呪印が光った……我慢が、ゆるんでいく' },
  charmTrap: { label: '魅了の罠', icon: '魅', color: '#ff4fa3', text: 'ハートの光を浴びた……くらっとする' },

  // ---- イベント（4） ----
  summonCircle: { event: true, label: '召喚陣', icon: '陣', color: '#ff4fa3', text: '召喚陣が光った……どこかに、女の子が呼ばれた' },
  warp: { event: true, label: '誘いの転移陣', icon: '転', color: '#c58bff', text: '足もとが光って……気づくと、女の子のすぐそばに' },
  mimicChest: { event: true, label: '怪しい宝箱', icon: '箱', color: '#ffd36b', text: '宝箱を開けたら……中から女の子が！' },
  lostGirl: { event: true, label: '迷子の女の子', icon: '迷', color: '#ff9fd0', text: '物陰から、女の子が飛びついてきた' },

  // ---- 特別な階だけ（ふつうの階には出ない。special） ----
  snare: { special: true, label: '通りすがりの罠', icon: '縄', color: '#c58bff', text: '足もとの縄が跳ね上がった……通りすがりの誰かが仕掛けた罠だ' }   // 狩人が狩られる夜（2026-12-07。combatHunt.js）
};

export const FLOOR_TRAP_IDS = Object.keys(FLOOR_TRAPS).filter((id) => !FLOOR_TRAPS[id].special);
export const GOOD_TRAP_IDS = FLOOR_TRAP_IDS.filter((id) => FLOOR_TRAPS[id].good);
export const BAD_TRAP_IDS = FLOOR_TRAP_IDS.filter((id) => !FLOOR_TRAPS[id].good);
