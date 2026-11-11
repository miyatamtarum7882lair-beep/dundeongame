// File: src/data/detours.js
// 寄り道：階段を降りるとき、いくつかの部屋から 1 つ選んで次の階へ（数値は balance.js の detour）。
//   当日の効果は dungeon/exploration.js の resolveDetour / startFloor（floorDetour）
export const DETOURS = [
  {
    id: 'spring', icon: '♨', name: '休憩の泉', color: '#9fe3ff',
    desc: '澄んだ泉で、ひと休み。HP と MP がすべて回復する', risk: ''
  },
  {
    id: 'merchant', icon: '⚖', name: '行商ちゃんの部屋', color: '#ffd36b',
    desc: '次の階には、行商ちゃんが必ず店を開いている', risk: ''
  },
  {
    id: 'temptation', icon: '❤', name: '誘惑の小部屋', color: '#ff6fb5',
    desc: '甘い香りの部屋。その場で技能を 1 つ選べる', risk: '経験値の濃さが上がる。次の階の敵が増える'
  },
  {
    id: 'treasure', icon: '◆', name: '宝物の間', color: '#ffe066',
    desc: '次の階は、落ちているお金が 2 倍。装備も必ず 1 つ落ちている', risk: '次の階の敵が増える'
  },
  {
    id: 'quiet', icon: '☾', name: '静かな回廊', color: '#b8a8ff',
    desc: '次の階は敵が少なく、援軍もなかなか来ない', risk: ''
  }
];
export const DETOURS_BY_ID = Object.fromEntries(DETOURS.map((d) => [d.id, d]));

/** 寄り道の選択肢を n 個（ばらばらの順） */
export function pickDetours(n, rnd = Math.random) {
  const pool = [...DETOURS];
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0].id);
  return out;
}
