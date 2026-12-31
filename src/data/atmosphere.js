// File: src/data/atmosphere.js
// マップごとの天候・時刻・光（2026-12-24）。見た目だけの表（強さ・数値には関わらない）。描くのは ui/atmosphere.js
//   時刻：外の空・太陽や月の色と向き・まわりの明るさ（TIMES）。階が進むと、時刻も進む（ARCS）。マップの側で time を決めれば、そちらを使う
//   天候：雲・霧・雨・風に舞う花びらや葉（マップの表 ATMOS）
//   光：外は amb（まわりの明るさ。絵に掛け算）＋太陽・月の向きの影。中は amb ＋灯り・窓の光
//   色は 0〜255 の [r, g, b]（amb）か 'r,g,b'（光の色）。dir：影の伸びる向き（マス。y が正なら手前へ）

/** 時刻 */
export const TIMES = {
  // 夜明け前：空の下だけが、うっすら明るい
  predawn: { label: '夜明け前', sky: ['#111a4a', '#3c3f80', '#d8809c'], haze: '150,116,164', amb: [150, 150, 206], key: '236,176,196', keyK: 0.3, dir: { x: -0.5, y: 0.5 }, shadow: 0.2, stars: 0.35, orb: null, cloud: '#6a5a94', cloudLit: '#f0a0b4', sil: ['#4a4680', '#24224e'] },
  // 朝：低い日の、うす金色
  morning: { label: '朝', sky: ['#5b86cf', '#a9bfe6', '#ffe6c4'], haze: '255,232,204', amb: [238, 226, 220], key: '255,232,190', keyK: 0.55, dir: { x: -1.1, y: 0.7 }, shadow: 0.34, stars: 0, orb: { kind: 'sun', x: 0.76, y: 0.5, r: 20 }, cloud: '#c9d2ee', cloudLit: '#fff6e6', sil: ['#93a6cf', '#5f7a86'] },
  // 午後：おだやかな昼の光
  noon: { label: '昼さがり', sky: ['#4f8ad6', '#8fbdea', '#dff0ff'], haze: '226,238,250', amb: [246, 240, 232], key: '255,246,220', keyK: 0.5, dir: { x: 0.5, y: 0.5 }, shadow: 0.3, stars: 0, orb: null, cloud: '#d6e2f4', cloudLit: '#ffffff', sil: ['#9fb8d4', '#66889a'] },
  // 西日：影が長く、金色
  golden: { label: '西日', sky: ['#4d4a9c', '#e08a80', '#ffd48e'], haze: '255,184,134', amb: [255, 218, 186], key: '255,196,120', keyK: 0.6, dir: { x: 1.5, y: 0.85 }, shadow: 0.4, stars: 0, orb: { kind: 'sun', x: 0.24, y: 0.72, r: 26 }, cloud: '#c07a8c', cloudLit: '#ffe0a6', sil: ['#a8688c', '#5c3c5e'] },
  // 夕焼け：空が桃色に燃える
  sunset: { label: '夕焼け', sky: ['#33286e', '#b8487e', '#ff9468'], haze: '236,116,120', amb: [236, 178, 182], key: '255,140,110', keyK: 0.6, dir: { x: 1.9, y: 0.8 }, shadow: 0.38, stars: 0.1, orb: { kind: 'sun', x: 0.3, y: 0.95, r: 30 }, cloud: '#8a3f74', cloudLit: '#ffb07c', sil: ['#84396e', '#42204a'] },
  // 宵：日の残りと、いちばん星
  dusk: { label: '宵', sky: ['#131a4e', '#54397e', '#d8708e'], haze: '150,84,140', amb: [184, 162, 214], key: '244,160,196', keyK: 0.35, dir: { x: 1.2, y: 0.7 }, shadow: 0.24, stars: 0.4, orb: { kind: 'moon', x: 0.7, y: 0.36, r: 13, phase: 0.24 }, cloud: '#4a3478', cloudLit: '#e07c9c', sil: ['#583a78', '#2a1c48'] },
  // 月夜：青白い月の光
  night: { label: '月夜', sky: ['#070d2a', '#1a2054', '#4c3f80'], haze: '78,72,136', amb: [142, 152, 214], key: '196,210,255', keyK: 0.42, dir: { x: -0.95, y: 0.8 }, shadow: 0.34, stars: 0.9, orb: { kind: 'moon', x: 0.72, y: 0.42, r: 19, phase: 0.62 }, cloud: '#262a5a', cloudLit: '#8f98d6', sil: ['#2c2f62', '#14183a'] },
  // 夜更け：月は低く、いちばん暗い
  late: { label: '夜更け', sky: ['#04071c', '#10163e', '#332a62'], haze: '54,48,104', amb: [122, 128, 194], key: '172,184,250', keyK: 0.34, dir: { x: -1.3, y: 0.6 }, shadow: 0.3, stars: 1, orb: { kind: 'moon', x: 0.84, y: 0.66, r: 17, phase: 0.4 }, cloud: '#1a1c44', cloudLit: '#6d74b8', sil: ['#201f4c', '#0e102c'] },
  // 満月：まひるのように明るい、青い夜
  fullMoon: { label: '満月', sky: ['#0a1240', '#243078', '#7468ba'], haze: '112,104,180', amb: [166, 178, 236], key: '222,232,255', keyK: 0.6, dir: { x: 0.35, y: 1.05 }, shadow: 0.42, stars: 0.7, orb: { kind: 'moon', x: 0.44, y: 0.42, r: 34, phase: 1 }, cloud: '#33397a', cloudLit: '#c4ccff', sil: ['#363a7c', '#171b46'] },
  // 真珠の夜：水の都だけの、桃色をふくんだ明るい月夜。白い石と花の色が、青くしずまない（2026-12-30）
  pearl: { label: '真珠の夜', sky: ['#0d1546', '#403c8c', '#d592ba'], haze: '146,116,178', amb: [204, 188, 226], key: '240,226,255', keyK: 0.5, dir: { x: -0.8, y: 0.85 }, shadow: 0.32, stars: 0.75, orb: { kind: 'moon', x: 0.66, y: 0.4, r: 26, phase: 0.86 }, cloud: '#4a4690', cloudLit: '#f2c6e2', sil: ['#6a5c9c', '#3a336c'] },
  // 星の夜：雲の海の上（拠点の浮島）。大きな満月と、天の川。空の色は ui/isle/sky.js も使う
  starNight: { label: '星の夜', sky: ['#04061f', '#141450', '#5d50ae'], haze: '93,80,174', amb: [202, 198, 232], key: '216,222,255', keyK: 0.42, dir: { x: -0.28, y: 1 }, shadow: 0.36, stars: 1, orb: { kind: 'moon', x: 0.6, y: 0.4, r: 40, phase: 1 }, cloud: '#6b66ae', cloudLit: '#f4f2ff', sil: ['#5a5490', '#3f3b84'] },
  // 紅い月：城の奥だけの、桃色の夜
  bloodMoon: { label: '紅い月', sky: ['#16041f', '#4c1038', '#b8386a'], haze: '150,44,96', amb: [196, 132, 172], key: '255,140,176', keyK: 0.5, dir: { x: 0.4, y: 0.9 }, shadow: 0.36, stars: 0.5, orb: { kind: 'moon', x: 0.56, y: 0.44, r: 32, phase: 1, tint: '#ff7ca4' }, cloud: '#4a1440', cloudLit: '#ff8ab0', sil: ['#5a1a4a', '#240a26'] }
};

/** 階ごとの時刻（1 階から順に）。マップの表に time があれば、そちら */
export const ARCS = {
  dungeon: ['golden', 'dusk', 'night', 'late', 'predawn'],
  meadow: ['golden', 'sunset', 'dusk', 'night', 'fullMoon'],
  district: ['sunset', 'dusk', 'night', 'late', 'late'],
  mansion: ['night'],
  brothel: ['dusk', 'dusk', 'night', 'night', 'night', 'late', 'late', 'bloodMoon', 'bloodMoon', 'predawn'],
  east: ['golden', 'sunset', 'dusk', 'night', 'fullMoon'],
  academy: ['golden', 'golden', 'sunset', 'sunset', 'dusk'],
  lagoon: ['dusk', 'dusk', 'pearl', 'pearl', 'fullMoon']   // 水の都：宵に着いて、満月の水殿で終わる
};

/**
 * マップの表。
 *   外（outdoor）：clouds 雲の多さ 0〜1／fog 霧 0〜1／rain 雨 0〜1／dapple 木漏れの模様 0〜1／horizon 遠くの景色（ui/atmosphere.js の HORIZON）
 *     ground：まだ見ていない地面の色
 *   中（indoor）：amb まわりの明るさ／grade 全体の色味
 *   air：舞うもの [種類, 数]（petal 花びら・leaf 葉・dust ほこり・firefly 蛍・ember 火の粉・drip しずく・steam 湯気・pollen 花粉・heart 香のハート）
 *   torch：燭台の光の色／lamp：灯りの色／beam：窓・天井からの光の色（無ければ、時刻の光）
 *   note：どんな場面か（作る人のための覚え書き。画面には出ない）
 */
export const ATMOS = {
  // ---------------- ステージ 1：地下迷宮。天井の割れ目から、外の時刻が差しこむ ----------------
  dungeon: {
    _: { indoor: true, amb: [128, 112, 158] },
    stone: { indoor: true, amb: [150, 132, 182], air: [['dust', 20]], note: '乾いた石の回廊。割れ目からの光に、ほこりが舞う' },
    prison: { indoor: true, amb: [118, 138, 182], torch: '255,150,170', beamMix: 0.45, rain: 0.35, note: '外は雨。鉄格子の窓から、冷たい青い光。天井からしずく' },
    bath: { indoor: true, amb: [198, 148, 178], torch: '255,176,206', mist: 0.55, air: [['steam', 8]], note: '湯気に灯りがにじむ、桃色のあたたかい明るさ' },
    library: { indoor: true, amb: [168, 128, 104], torch: '255,190,140', beamMix: 0.2, air: [['dust', 34], ['paper', 6]], note: '高窓の光の中を、金色のほこり。灯りはろうそくの色' },
    aqueduct: { indoor: true, amb: [140, 172, 186], beamMix: 0.1, mist: 0.2, air: [['dust', 12]], note: '水の青緑が、石に映る。天井の割れ目から、淡い光が水の上へ（2026-12-31）' },
    fungus: { indoor: true, amb: [108, 118, 136], mist: 0.25, air: [['firefly', 22]], note: '日の光の届かない洞。きのこの灯りだけが、青緑・紫・桃色ににじむ（2026-12-31）' },
    boss: { indoor: true, amb: [136, 122, 198], air: [['dust', 26], ['heart', 6]], note: '高い天窓。夜明け前のうす桃色の光が、何本も落ちる' }
  },
  // ---------------- ステージ 2：甘い香りの草原。1 階の西日から、最後の満月まで ----------------
  meadow: {
    _: { outdoor: true, clouds: 0.4, horizon: 'forest', air: [['petal', 10]] },
    meadow: { outdoor: true, clouds: 0.7, cloudShadow: 0.5, wind: 1, horizon: 'hills', air: [['pollen', 16], ['petal', 8]], note: '風のある草原。雲の影が、草の上をわたる' },
    forest: { outdoor: true, clouds: 0.3, fog: 0.6, dapple: 0.55, horizon: 'forest', ambK: 0.92, air: [['firefly', 18], ['leaf', 8]], note: '森の霧と木漏れ日。梢のすき間から、光の柱' },
    riverside: { outdoor: true, clouds: 0.85, fog: 0.45, rain: 0.3, horizon: 'lake', air: [['firefly', 14]], note: '川霧と、細かな雨。水面に空の色' },
    flowerField: { outdoor: true, clouds: 0.35, wind: 0.8, horizon: 'flowers', air: [['petal', 34], ['pollen', 10]], note: '花吹雪。遠くまで花の丘' },
    windmill: { outdoor: true, clouds: 0.9, cloudShadow: 0.6, wind: 1, horizon: 'hills', air: [['pollen', 22], ['petal', 6]], note: '高い所の、風の丘。麦の穂がなびき、雲の影がわたる（2026-12-31）' },
    ruins: { outdoor: true, clouds: 0.45, fog: 0.35, dapple: 0.25, horizon: 'forest', air: [['pollen', 10], ['leaf', 8], ['firefly', 8]], note: '草にのまれた遺跡。うすいもやの中に、苔の石と、折れた柱（2026-12-31）' },
    boss: { outdoor: true, time: 'fullMoon', clouds: 0.15, horizon: 'forest', air: [['firefly', 20], ['petal', 14], ['heart', 6]], note: '雲ひとつない満月の庭。月へ向かって、長い影' }
  },
  // 拠点「星空の浮島」：いつも星の夜
  isle: {
    _: { outdoor: true, time: 'starNight', clouds: 0, wind: 0.3, horizon: 'none', air: [['stardust', 30], ['petal', 5]], note: '雲の海に浮かぶ、白い石の庭園。大きな月と、舞いあがる星の粉' },
    // 面影の間（2026-12-31）：前は表に無く、灯りのまわりだけ明るい暗い部屋で、奥の列の子の色が見えなかった
    gallery: { indoor: true, amb: [206, 184, 214], torch: '255,190,170', lamp: '255,210,200', air: [['stardust', 14]], note: '思い出の子たちが並ぶ、静かな広間' }
  },
  // ---------------- ステージ 3：淫魔の繁華街。日の沈んだ直後から、深夜まで ----------------
  district: {
    _: { outdoor: true, clouds: 0.4, horizon: 'town' },
    plaza: { outdoor: true, clouds: 0.35, horizon: 'town', wet: 0.35, air: [['petal', 10]], note: '雨上がりの広場。街灯と店の灯りが、敷石ににじむ' },
    rain: { outdoor: true, clouds: 1, fog: 0.35, horizon: 'town', wet: 1, rain: 0.9, ambK: 1.12, stars: 0, note: '雨の裏通り。ネオンが、ぬれた路面に長くのびる' },
    slum: { outdoor: true, clouds: 0.8, fog: 0.5, horizon: 'slum', wet: 0.15, ambK: 1.12, stars: 0.2, air: [['dust', 18], ['ember', 8]], note: 'もやの低くたまる路地。裸電球の、とぼしい灯り' },
    arcade: { outdoor: true, clouds: 0.3, horizon: 'town', wet: 0.12, ambK: 1.34, air: [['petal', 6]], note: 'ガラス屋根の下の、明るい商店街。店の灯りと、丸い街灯' },   // 2026-12-31
    rooftop: { outdoor: true, clouds: 0.22, horizon: 'town', wet: 0.22, wind: 1.3, ambK: 1.3, air: [['petal', 4]], note: 'ビルの屋上。月と夜景が見えて、谷間からネオンの光が上がってくる' },   // 2026-12-31
    club: { indoor: true, amb: [196, 144, 232], torch: '255,110,210', mist: 0.35, sweep: true, air: [['heart', 8]], note: '暗いフロアに、桃色と青の照明がめぐる。床に煙' },
    tavern: { indoor: true, amb: [166, 122, 96], torch: '255,190,110', air: [['dust', 18]], note: 'ランプの琥珀色。煙ったあたたかい空気' },
    casino: { indoor: true, amb: [150, 104, 110], torch: '255,204,130', air: [['dust', 12], ['heart', 6]], note: '金のシャンデリアと、卓ごとの明かり。時刻を忘れさせる明るさ' }
  },
  // ---------------- ステージ 4：夢見の屋敷。扉を開けるたびに、時刻も天気も変わる ----------------
  mansion: {
    // 2026-12-31：屋根の上に、その時刻の空と、遠くの景色（horizon）。skyK は空の明るさ（朝の空は、部屋より明るくなりすぎるので下げる）
    _: { indoor: true, time: 'night', amb: [126, 100, 134], clouds: 0.3, horizon: 'castle' },
    hall: { indoor: true, time: 'dusk', amb: [136, 106, 138], clouds: 0.4, horizon: 'castle', air: [['dust', 14]], note: '宵の玄関。高窓の残り日と、シャンデリア' },
    bath: { indoor: true, time: 'night', amb: [160, 124, 150], clouds: 0.4, horizon: 'forest', mist: 0.55, air: [['steam', 9]], note: '月明かりの大浴場。湯気' },
    shrine: { outdoor: true, time: 'fullMoon', clouds: 0.35, cloudShadow: 0.35, fog: 0.4, horizon: 'pagoda', air: [['petal', 12], ['firefly', 8]], ambK: 0.86, note: '満月の社。朱の鳥居と石灯籠、散る夜桜' },
    lab: { indoor: true, time: 'late', amb: [170, 142, 218], clouds: 0.3, horizon: 'castle', air: [['pollen', 14]], note: '夜更けの研究室。大釜の火と、魔法陣の紫' },
    library: { indoor: true, time: 'golden', amb: [218, 174, 142], clouds: 0.45, horizon: 'hills', skyK: 0.86, air: [['dust', 40]], note: '西日の図書室。金色のほこり' },
    garden: { outdoor: true, time: 'night', clouds: 0.45, cloudShadow: 0.45, fog: 0.45, horizon: 'castle', ambK: 0.95, air: [['firefly', 18], ['petal', 10]], note: '月夜の庭園。夜霧と街灯' },
    greenhouse: { indoor: true, time: 'morning', amb: [214, 228, 206], clouds: 0.8, horizon: 'forest', skyK: 0.6, rain: 0.5, glassRoof: true, air: [['pollen', 16]], note: '朝の温室。ガラス屋根を伝う、にわか雨と、日の光' },
    ballroom: { indoor: true, time: 'sunset', amb: [156, 120, 112], clouds: 0.5, horizon: 'hills', skyK: 0.9, air: [['dust', 14], ['heart', 6]], note: '夕焼けの舞踏室。金の燭台と、めぐるスポット' },
    music: { indoor: true, time: 'dusk', amb: [170, 142, 196], clouds: 0.4, horizon: 'castle', air: [['dust', 12]], note: '宵の音楽室。三日月と、桃色の灯' },
    chapel: { indoor: true, time: 'golden', amb: [130, 118, 156], clouds: 0.4, horizon: 'hills', skyK: 0.8, air: [['dust', 26]], note: '西日のステンドグラス。色ガラスの光が、床に落ちる' },
    punish: { indoor: true, time: 'late', amb: [200, 152, 190], clouds: 0.9, horizon: 'castle', rain: 0.3, note: '雨の夜更け。鉄格子の、細い光' },
    kitchen: { indoor: true, time: 'morning', amb: [188, 164, 146], clouds: 0.35, horizon: 'forest', skyK: 0.62, air: [['steam', 5]], note: '朝の厨房。窓の日の光と、かまどの火' },
    laundry: { indoor: true, time: 'morning', amb: [160, 168, 192], clouds: 0.3, horizon: 'hills', skyK: 0.62, air: [['steam', 5], ['pollen', 8]], note: '晴れた朝の洗濯場。白い光' },
    portrait: { indoor: true, time: 'late', amb: [168, 130, 152], clouds: 0.4, horizon: 'castle', air: [['dust', 14]], note: '夜更けの回廊。額ごとの、上からの灯り' },
    clock: { indoor: true, time: 'predawn', amb: [200, 172, 178], clouds: 0.4, horizon: 'mountain', air: [['dust', 26]], note: '夜明け前の時計塔。琥珀の灯と、歯車のほこり' },
    dining: { indoor: true, time: 'dusk', amb: [150, 114, 118], clouds: 0.45, horizon: 'castle', air: [['dust', 10]], note: '晩餐の時刻。卓の燭台' },
    dorm: { indoor: true, time: 'dusk', amb: [160, 122, 138], clouds: 0.35, horizon: 'forest', air: [['dust', 8]], note: '灯りを落とした寮' },
    throne: { indoor: true, time: 'fullMoon', amb: [140, 108, 166], clouds: 0.35, horizon: 'castle', air: [['dust', 18], ['heart', 8]], note: '満月の主の間。月の光が、玉座へ何本も' }
  },
  // ---------------- ステージ 5：淫魔城。登るほど夜が深まり、最上階で夜明け前 ----------------
  brothel: {
    // 2026-12-31：屋根の上に、その時刻の空と、遠くの景色（のぼるほど、山が低く、空が広い）
    _: { indoor: true, amb: [128, 90, 122], clouds: 0.35, horizon: 'forest' },
    gate: { outdoor: true, clouds: 0.55, fog: 0.4, ambK: 1.12, horizon: 'castle', wet: 0.3, air: [['petal', 14], ['firefly', 8]], note: '雨上がりの宵。城の窓の灯りと、低い霧' },
    servants: { indoor: true, amb: [186, 156, 158], clouds: 0.5, horizon: 'forest', torch: '255,178,150', lamp: '255,200,170', air: [['steam', 6]], note: '使用人の区画。洗い場の湯気と、ランプ' },
    academy: { indoor: true, amb: [142, 146, 214], clouds: 0.25, horizon: 'forest', torch: '206,176,255', lamp: '214,200,255', air: [['dust', 24]], note: '月夜の学び舎。高窓の月明かり' },
    greatHall: { indoor: true, amb: [188, 146, 130], clouds: 0.35, horizon: 'hills', torch: '255,186,130', lamp: '255,208,146', air: [['dust', 14], ['heart', 6]], note: '宴の大広間。大シャンデリアの金色' },
    gallery: { indoor: true, amb: [190, 154, 158], clouds: 0.35, horizon: 'hills', torch: '255,190,140', lamp: '255,206,160', air: [['dust', 20]], note: '楽士の桟敷。舞台の色の光' },
    milkery: { indoor: true, amb: [172, 122, 160], clouds: 0.6, horizon: 'forest', torch: '255,150,214', lamp: '255,180,226', beam: '255,190,226', note: '搾精場。格子窓の細い光と、桃色に光る雫' },
    overlook: { indoor: true, amb: [194, 134, 164], clouds: 0.4, horizon: 'mountain', torch: '255,140,180', lamp: '255,170,190', mist: 0.45, air: [['heart', 10]], note: 'お香のもやがたなびく桟敷' },
    corridor: { indoor: true, amb: [178, 110, 128], clouds: 0.3, horizon: 'mountain', torch: '255,120,136', lamp: '255,150,160', air: [['heart', 8]], note: '紅い月の光の差す、寝室の廊下' },
    mirrorHall: { indoor: true, amb: [156, 160, 222], clouds: 0.25, horizon: 'mountain', torch: '206,190,255', lamp: '214,214,255', air: [['dust', 18]], note: '魔鏡が月の光を返す、冷たい明るさ' },
    throne: { indoor: true, amb: [198, 148, 176], clouds: 0.35, horizon: 'mountain', torch: '255,160,180', lamp: '255,196,196', beam: '255,186,214', air: [['heart', 12], ['dust', 14]], note: '夜明け前。長い夜の終わりの、桃色の光' }
  },
  // ---------------- 東洋の町：夕暮れに着き、満月の楼閣で終わる ----------------
  east: {
    _: { outdoor: true, clouds: 0.35, horizon: 'oldtown', air: [['petal', 10]] },
    onsen: { outdoor: true, clouds: 0.4, fog: 0.55, horizon: 'mountain', wet: 0.3, air: [['steam', 10], ['leaf', 8]], note: '湯けむりの温泉街。山の稜線に日が沈む' },
    inn: { indoor: true, amb: [196, 158, 132], torch: '255,206,150', air: [['dust', 10]], note: '行灯のともる座敷。障子ごしの、やわらかい光' },
    apothecary: { outdoor: true, clouds: 0.6, fog: 0.35, horizon: 'oldtown', wet: 0.2, air: [['pollen', 14], ['ember', 6]], note: '薬種の匂う路地。煎じ薬の湯気と、軒の提灯' },
    sakura: { outdoor: true, clouds: 0.2, wind: 0.8, horizon: 'oldtown', air: [['petal', 40]], note: '夜桜の道。提灯に照らされた花吹雪' },
    lakeside: { outdoor: true, clouds: 0.3, fog: 0.5, horizon: 'lake', farLights: 7, air: [['firefly', 24]], note: '湖の霧と、水面の光の道。蛍。向こう岸に、小さな灯り' },
    bamboo: { outdoor: true, time: 'night', clouds: 0.15, fog: 0.5, dapple: 0.7, wind: 0.6, horizon: 'forest', ambK: 0.96, air: [['leaf', 16], ['firefly', 14]], note: '竹の葉ずれと、もれる月明かり。小道の先に、庵の灯' },   // 2026-12-31
    festival: { outdoor: true, time: 'dusk', clouds: 0.25, horizon: 'mountain', farLights: 5, air: [['ember', 14], ['petal', 8]], note: '提灯の列の、だいだい色の明かり。石段の上に、社' },   // 2026-12-31
    pavilion: { outdoor: true, time: 'fullMoon', clouds: 0.2, horizon: 'pagoda', wet: 0.3, air: [['petal', 20], ['heart', 6]], note: '満月の楼閣。参道の灯籠' }
  },
  // ---------------- サキュバス学園：放課後の西日から、残照の生徒会室へ ----------------
  academy: {
    _: { outdoor: true, clouds: 0.4, horizon: 'campus' },
    classWing: { indoor: true, amb: [196, 160, 148], air: [['dust', 24]], note: '放課後の教室棟。窓の西日が、廊下に並ぶ' },
    clinicLab: { indoor: true, amb: [164, 150, 160], air: [['dust', 12]], note: '保健室と理科室。白いカーテンごしの日' },
    gymField: { outdoor: true, clouds: 0.5, cloudShadow: 0.35, horizon: 'campus', air: [['dust', 14], ['leaf', 6]], note: '夕日のグラウンド。長い影と、土ぼこり' },
    poolBeach: { outdoor: true, clouds: 0.45, horizon: 'sea', wet: 0.4, air: [['pollen', 10]], note: '海の夕日。水面に、光の道' },
    canteen: { indoor: true, amb: [184, 148, 126], air: [['steam', 5], ['dust', 10]], note: '夕方の食堂。湯気と、西日' },
    bookMusic: { indoor: true, amb: [200, 162, 158], air: [['dust', 30]], note: '図書室と音楽室。静かな西日と、ほこり' },
    dormShrine: { outdoor: true, clouds: 0.3, fog: 0.3, horizon: 'campus', air: [['petal', 9], ['leaf', 5], ['firefly', 6, ['sunset', 'dusk']]], note: '寮の灯りがともるころ。社へ続く石段' },
    councilRoom: { indoor: true, amb: [176, 134, 150], air: [['dust', 18], ['heart', 6]], note: '日が沈んだあとの生徒会室。残照と、机のランプ' }
  },
  // ---------------- 花ひらく水の都：月の夜の、水に浮かぶ白い都 ----------------
  //   ほかの夜のマップ（繁華街のネオン・東洋の町の提灯）より、白くて静か。ambK：水と石が暗く沈まないように、少し明るく
  lagoon: {
    _: { outdoor: true, clouds: 0.25, horizon: 'lagoon', ambK: 1.12, air: [['petal', 10]] },
    lilyGarden: { outdoor: true, clouds: 0.2, fog: 0.15, horizon: 'lagoon', ambK: 1.14, air: [['firefly', 20], ['petal', 8]], note: '月の庭。葉の上の蛍と、睡蓮の花びら' },
    floatMarket: { outdoor: true, clouds: 0.3, horizon: 'lagoon', ambK: 1.16, air: [['petal', 8], ['ember', 4]], note: '舟の屋台の灯りが、水に映る' },
    canalRow: { outdoor: true, clouds: 0.3, horizon: 'lagoon', ambK: 1.12, air: [['petal', 12]], note: '白と桃色の家。窓の灯りと、窓辺の花' },
    fountainCourt: { outdoor: true, clouds: 0.15, horizon: 'lagoon', ambK: 1.14, wet: 0.15, air: [['petal', 14]], note: '噴水のしぶきに、月の光' },
    glassHouse: { outdoor: true, clouds: 0.1, fog: 0.2, horizon: 'lagoon', ambK: 1.12, glassRoof: true, air: [['pollen', 18], ['petal', 8]], note: 'ガラスごしの月。花のかおりの霧' },
    boatInn: { outdoor: true, clouds: 0.3, fog: 0.25, horizon: 'lagoon', ambK: 1.12, air: [['firefly', 14]], note: '舟の灯りと、川霧' },
    moonPalace: { outdoor: true, time: 'fullMoon', clouds: 0.12, horizon: 'lagoon', ambK: 1.1, air: [['petal', 22], ['heart', 5]], note: '満月の池。向こう岸の、白い御殿' }
  }
};

/** そのマップの表の名前：[ステージ, マップ] */
export function atmosKeyOf(map) {
  if (!map) return null;
  if (map.look === 'isle') return ['isle', '_'];
  if (map.camp) return ['isle', 'gallery'];
  if (map.mansionLook) return ['mansion', map.mansionLook];
  if (map.castleLook) return ['brothel', map.castleLook];
  const st = map.stageId === 'castle' ? 'brothel' : map.stageId;
  return ATMOS[st] ? [st, map.terrain ?? '_'] : null;
}

const cloudy = (amb, k) => { const m = (amb[0] + amb[1] + amb[2]) / 3; return amb.map((v) => Math.round((v + (m - v) * 0.35 * k) * (1 - 0.1 * k))); };

/** そのマップ・その階の、景色（時刻と天候を重ねたもの）。表に無いステージは null（前の明かりのまま） */
export function atmosSpecOf(map, floor = 1) {
  const key = atmosKeyOf(map);
  if (!key) return null;
  const [st, id] = key;
  const M = ATMOS[st][id] ?? ATMOS[st]._;
  const arc = ARCS[st] ?? ['night'];
  const time = M.time ?? arc[Math.max(0, Math.min(arc.length - 1, Math.floor(floor) - 1))];
  const Tm = TIMES[time];
  const cl = M.clouds ?? 0;
  const amb = M.indoor ? M.amb : cloudy(Tm.amb, Math.max(0, cl - 0.5) * 2).map((v) => Math.round(v * (M.ambK ?? 1)));
  const mixK = M.beamMix ?? 0;
  const mix = (a, b, k) => { const p = a.split(',').map(Number); const q = b.split(',').map(Number); return p.map((v, i) => Math.round(v + (q[i] - v) * k)).join(','); };
  const md = map.camp?.mood;   // ボス戦の前のセーフティルーム（2026-12-30。data/havens.js）：ステージごとの光
  if (md) amb.splice(0, 3, ...md.light.amb);
  return {
    stage: st, id, time, ...Tm, ...M, amb,
    outdoor: Boolean(M.outdoor), indoor: Boolean(M.indoor),
    clouds: cl, fog: M.fog ?? 0, rain: M.rain ?? 0, wind: M.wind ?? 0.35, wet: M.wet ?? 0, dapple: M.dapple ?? 0, mist: M.mist ?? 0,
    stars: M.stars ?? Tm.stars * (1 - Math.max(0, cl - 0.35)),
    shadow: Tm.shadow * (1 - 0.75 * Math.max(0, cl - 0.5) * 2 * (M.rain ? 1 : 0.6)),
    beam: M.beam ?? mix(Tm.key, '214,222,255', mixK),
    air: (M.air ?? []).filter(([, , when]) => !when || when.includes(time))   // 3 つめ：その時刻にだけ舞う（学園の寮の蛍。2026-12-31）
      .map((q) => (q[0] === 'firefly' ? [q[0], Math.round(q[1] * Math.min(1, Tm.stars * 2.2))] : q)).filter(([, n]) => n > 0),   // 蛍は、暗くなってから（2026-12-31：西日の湖にも 24 匹が、白い玉になって浮いていた）
    ...(md ? { key: md.light.key, haze: md.light.haze, beam: md.light.key, air: md.air } : null)
  };
}
