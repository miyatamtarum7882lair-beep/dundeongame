// File: src/data/mapLife.js
// マップの「生きている感じ」の表（2026-12-31）：天井や軒からのしずく・湯気・灯りの映りこみ・雲のかげり・屋内の影・布のゆれ・ぬれた足あと。描くのは ui/life/
//   絵と音が、同じ物を指すように決める：しずくの音のするマップには、しずくが落ちて、着いた所に輪が広がる
//   キーは data/atmosphere.js と同じ「ステージ → マップ」。_ はステージの共通。under は、地下にいるときの分
//     drip   しずく [どこに, 10 マスあたりの数, [短い, 長い] 何秒に 1 滴, 落ちはじめる高さ, 色] の並び。無ければ、高さは 176・色は '206,222,255'
//              どこ：water 水の面・floor 屋根のある床・edge 北が壁の床（のき先・木の下）・span 橋と渡り廊下のふちの下・mouth 地下へ下りる階段の口・置き物の名前（DECO。SHEET 干したシーツのすそ など）
//     steam  湯気 [水や置き物の名前（dungeon/tiles.js の DECO）の並び, 10 マスあたりの数, 濃さ, のぼる高さ, 色, 出る所の高さ（卓の上・屋根の上から。無ければ 6）]
//     shine  磨いた床・ぬれた床に、灯りが手前へのびて映る濃さ（0〜0.4）
//     shade  雲のかげり [弱まる割合, 何秒で 1 回]：窓・天窓・月の光が、ゆっくり弱まって、もどる（点滅に見えないよう 20 秒より長く）
//     lean   屋内の、灯りの反対へのびる影の濃さ（0〜0.4）
//     steps  ぬれた足あとの残る秒（水たまりと水ぎわを歩いたあと）
//     sway   壁の布・鎖・蔦のゆれ [下のはしの幅, 何秒で 1 回]
//     spout  湯船の奥のふちの湯口 { of 湯の置き物の名前, look 形（ui/life/spout.js）, water 水の色（書かなければ湯の色） }
//     gust   草をわたる風の帯 [明るさ, 帯の幅（マス）, 色]（ui/life/gust.js）：通った所の草と花が、大きくゆれる
//     breeze 桜の木をわたる風 [何秒に 1 回, 1 秒に何マス, 1 本から散る花びら]（ui/east/breeze.js）：通った木のこずえがなびいて、花びらがまとまって散る
//     mirror 広い水面（川・堀・湯船・池・海）に、岸の子と木がさかさに映る濃さ 0〜0.6（ui/life/mirror.js）
//     ball   ダンスフロアの鏡の玉 [天井からの高さ, 何秒で 1 回り]（ui/life/ball.js）：光の粒が、床をゆっくり流れる
//     gloss  磨いた床（大理石・寄せ木）に、立っている子がさかさに映る濃さ 0〜0.24（ui/life/gloss.js）
export const LIFE = {
  isle: { _: { mirror: 0.26 } },   // 拠点の水鏡：そばに立つ子が映る（門は view/isleView.js の islePool）
  // ---------------- 地下迷宮 ----------------
  dungeon: {
    _: { lean: 0.24, sway: [2.4, 5] },
    stone: { drip: [['mouth', 10, [5, 9]]], under: { drip: [['water', 3, [4, 7]], ['floor', 0.4, [5, 9]]] } },
    prison: { drip: [['floor', 0.6, [5, 11]]], steps: 4, shade: [0.12, 34], under: { drip: [['water', 3, [3, 6]], ['floor', 0.8, [4, 8]]], steps: 4 } },
    bath: { drip: [['water', 0.9, [3, 7]], ['floor', 0.35, [6, 12]]], steam: [['WATER'], 2.4, 0.17, 66, '255,238,246'], spout: { of: 'WATER', look: 'heart' }, shine: 0.2, steps: 5, under: { drip: [['water', 3, [3, 6]], ['floor', 0.5, [5, 9]]], steps: 5 } },
    library: { shade: [0.18, 46], sway: [1.6, 6] },
    aqueduct: { drip: [['water', 0.9, [3, 7]], ['floor', 0.25, [7, 13]], ['span', 1.4, [3, 7], 20]], mirror: 0.34, steps: 5, shade: [0.14, 40], under: { drip: [['water', 3, [3, 6]], ['floor', 0.5, [5, 9]]], steps: 5 } },   // 地下水路（2026-12-31）
    fungus: { drip: [['water', 1.4, [4, 8]], ['floor', 0.3, [7, 14]]], mirror: 0.3, steps: 3, under: { drip: [['water', 3, [4, 7]], ['floor', 0.5, [5, 9]]] } },
    boss: { shine: 0.14, shade: [0.22, 28], sway: [5, 6] }
  },
  // ---------------- 草原 ----------------
  meadow: {
    _: { under: { drip: [['water', 3, [4, 7]], ['floor', 0.4, [5, 9]]], lean: 0.2 } },
    meadow: { gust: [0.1, 4] },
    forest: { drip: [['edge', 0.35, [5, 10], 150]], steps: 4 },
    riverside: { drip: [['span', 2, [2, 5], 20]], steps: 5, mirror: 0.42, gust: [0.06, 4] },
    flowerField: { gust: [0.11, 4.5, '255,226,214'] },
    windmill: { gust: [0.16, 5, '255,240,190'] },   // 風車の丘（2026-12-31）：風が強い
    ruins: { gust: [0.06, 3.5], mirror: 0.36, drip: [['edge', 0.14, [7, 13], 120]] },
    boss: { mirror: 0.46 }
  },
  // ---------------- 淫魔の繁華街 ----------------
  district: {
    _: { under: { drip: [['water', 3, [4, 7]], ['floor', 0.5, [4, 9]]], lean: 0.2 } },
    plaza: { steps: 4, steam: [['STALL'], 10, 0.3, 62, '255,240,232', 82] },
    rain: { drip: [['edge', 2.4, [0.8, 1.7], 118], ['span', 6, [0.7, 1.4]]], steps: 5 },
    slum: { drip: [['edge', 0.7, [3, 7], 84]], steps: 4 },
    arcade: { steps: 4, shine: 0.12, gloss: 0.1 },
    rooftop: { steps: 4 },
    club: { lean: 0.2, shine: 0.16, gloss: 0.16, ball: [150, 15] },
    tavern: { lean: 0.26, sway: [2, 5], steam: [['TTABLE'], 1.4, 0.12, 44, '255,238,214', 26], drip: [['BARREL', 1.4, [3, 6], 24, '255,190,104']] },
    casino: { lean: 0.22, shine: 0.16 }
  },
  // ---------------- 夢見の屋敷 ----------------
  mansion: {
    _: { lean: 0.24, sway: [2.4, 5], under: { drip: [['water', 3, [4, 7]], ['floor', 0.5, [5, 9]]] } },
    hall: { shine: 0.16, gloss: 0.17, shade: [0.16, 44] },
    bath: { drip: [['water', 0.7, [3, 7]], ['floor', 0.3, [6, 12]]], steam: [['WATER'], 2.4, 0.17, 70, '255,236,246'], spout: { of: 'WATER', look: 'lion' }, shine: 0.2, gloss: 0.12, mirror: 0.3, steps: 5 },
    shrine: { gust: [0.06, 3.5], steps: 3 },
    lab: { shine: 0.1, gloss: 0.08 },
    library: { shade: [0.16, 48] },
    garden: { gust: [0.08, 4], steps: 4 },
    greenhouse: { drip: [['floor', 0.6, [4, 9]], ['LEAF', 4, [3, 7], 74, '214,244,226']], shade: [0.14, 40], steps: 4 },
    ballroom: { shine: 0.22, gloss: 0.22, shade: [0.14, 46] },
    music: { shine: 0.14, gloss: 0.15, shade: [0.24, 34] },
    chapel: { shine: 0.12, gloss: 0.1, shade: [0.2, 44] },
    punish: { drip: [['floor', 0.5, [5, 11]]], steps: 4, shade: [0.12, 36] },
    kitchen: { drip: [], steam: [['TABLE'], 0.7, 0.1, 60, '255,246,236'] },
    laundry: { drip: [['SHEET', 4, [2.5, 6], 52, '214,234,255']], shine: 0.12, shade: [0.14, 42], steps: 4 },
    portrait: { gloss: 0.1, shade: [0.14, 38] },
    clock: { shade: [0.14, 40] },
    dining: { shine: 0.12, gloss: 0.13 },
    throne: { shine: 0.18, gloss: 0.2, shade: [0.22, 32], sway: [4, 6] }
  },
  // ---------------- 淫魔城 ----------------
  brothel: {
    _: { lean: 0.24, sway: [2.6, 5], under: { drip: [['water', 3, [4, 7]], ['floor', 0.5, [5, 9]]] } },
    gate: { steps: 4, gust: [0.07, 4, '226,214,255'] },
    academy: { shade: [0.24, 34] },
    greatHall: { shine: 0.16, gloss: 0.17 },
    gallery: { shine: 0.14, gloss: 0.13 },
    milkery: { drip: [['floor', 0.6, [4, 8]]], shine: 0.2 },
    overlook: { shade: [0.2, 36] },
    corridor: { shade: [0.18, 32], sway: [3, 5] },
    mirrorHall: { shine: 0.18, gloss: 0.2, shade: [0.2, 36] },
    throne: { shine: 0.2, gloss: 0.2, shade: [0.2, 34], sway: [4, 6] }
  },
  // ---------------- 東洋の町 ----------------
  east: {
    _: { under: { drip: [['water', 3, [4, 7]], ['floor', 0.5, [5, 9]]], lean: 0.2 } },
    onsen: { steam: [['ONSEN'], 2.6, 0.2, 74, '255,244,240'], spout: { of: 'ONSEN', look: 'bamboo' }, steps: 5, mirror: 0.3 },
    inn: { lean: 0.22, shine: 0.12, gloss: 0.12, mirror: 0.34, spout: { of: 'LAKE', look: 'bamboo', water: '206,226,240' } },
    apothecary: { steps: 4 },
    sakura: { steps: 4, mirror: 0.4, breeze: [16, 8, 12] },
    lakeside: { steps: 5, mirror: 0.42 },
    bamboo: { steps: 4 },   // 2026-12-31
    festival: { steps: 4 },
    pavilion: { steps: 4, mirror: 0.46, breeze: [18, 8, 8] }
  },
  // ---------------- サキュバス学園 ----------------
  academy: {
    _: { under: { drip: [['water', 3, [4, 7]], ['floor', 0.5, [5, 9]]], lean: 0.2 } },
    classWing: { lean: 0.2, shine: 0.12, gloss: 0.12, shade: [0.18, 40] },
    clinicLab: { lean: 0.2, shine: 0.16, gloss: 0.14, shade: [0.14, 42] },
    gymField: { gloss: 0.15, gust: [0.085, 4.5, '255,226,170'] },
    poolBeach: { steps: 6, mirror: 0.36 },
    canteen: { lean: 0.2, shine: 0.16, gloss: 0.14, shade: [0.14, 44] },
    bookMusic: { lean: 0.24, shade: [0.18, 46], sway: [1.6, 6] },
    dormShrine: { mirror: 0.42, gust: [0.05, 4, '255,220,190'], steps: 4 },
    councilRoom: { lean: 0.22, shine: 0.14, gloss: 0.13, shade: [0.16, 40], sway: [1.6, 6] }
  },
  // ---------------- 花ひらく水の都 ----------------
  lagoon: {
    _: { steps: 5, mirror: 0.3 },   // 岸と橋に立つ子が、水に映る（滝の行と、奥の岸の石には映らない：ui/life/mirror.js）
    canalRow: { drip: [['span', 3, [2, 5]]] },
    glassHouse: { drip: [['floor', 0.3, [5, 10]]], shade: [0.16, 40], gloss: 0.1 },
    moonPalace: { shade: [0.18, 34], gloss: 0.11 }
  }
};
