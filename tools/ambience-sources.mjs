// File: tools/ambience-sources.mjs
// 環境音の元の録音と、切る位置（2026-12-28。docs/ambience.md）。作るのは tools/ambience-build.mjs。書き換えたら、作り直して、assets/CREDITS.md も直す
//   どれも archive.org にある、CC0 かパブリックドメインの、本物の録音（radio aporee＝世界の場所の録音・Red Library＝映画の効果音の録音）

/** 元のファイル → 置いてある所・題名・録った人・ライセンス */
export const WHERE = {
  '19774_22959.flac': { item: "aporee_19774_22959", file: "caverakovskocjan.flac", title: "1380 Rakov Skocjan, Słowenia - Cave", by: "j4rekszewczyk", lic: 'Public Domain Mark 1.0' },
  '43030_49053.mp3': { item: "aporee_43030_49053", file: "21JAN2019GurglingPipe.mp3", title: "Ochiai preservation district, Iya Valley, Shikoku, Japan - Gurgling irrigation pipe", by: "Sam Moss", lic: 'Public Domain Mark 1.0' },
  '51783_60423.flac': { item: "aporee_51783_60423", file: "739UNIKRAKOWDekertaraindropsontheroofwindowglass2104030063.flac", title: "Dekerta 2, Kraków, Poland - (739 UNI) Rain drops on a roof window", by: "Piotrek Zyla", lic: 'Public Domain Mark 1.0' },
  '61325_70532.mp3': { item: "aporee_61325_70532", file: "omisaug61240raininoldtown.mp3", title: "Omiš, Croatia, narrow street, rain", by: "alas23/sala", lic: 'Public Domain Mark 1.0' },
  '14326_17471.flac': { item: "aporee_14326_17471", file: "jesenskanevihtaoknokuhinja1.flac", title: "from/behind window, Mladinska, Maribor, Slovenia - rain", by: "OR poiesis", lic: 'Public Domain Mark 1.0' },
  '56612_64760.mp3': { item: "aporee_56612_64760", file: "15151900runningwatersmallwaterfallsedit.mp3", title: "Bubbling waterfall, small stream, Údolní 280, 147 00 Praha 4-Braník, Czechia - Bubbling waterfall, small hillside stream", by: "Peter Cusack", lic: 'Public Domain Mark 1.0' },
  '65017_75100.flac': { item: "aporee_65017_75100", file: "AlpineStreamII.flac", title: "5CCH+49 Hollersbach im Pinzgau, Austria - Alpine Stream 2", by: "htuggle", lic: 'Public Domain Mark 1.0' },
  'R23-43.flac': { item: "Red_Library_Water_2", file: "R23-43-Water Against Wood.flac", title: "R23-43-Water Against Wood", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  '71435_83344.mp3': { item: "aporee_71435_83344", file: "20251014PlagedeKamakuraDPA4060binauralDeityPR2.mp3", title: "Kamakura, Préfecture de Kanagawa, Japon - Waves at Kamakura", by: "Flavien Gillié", lic: 'Public Domain Mark 1.0' },
  '64714_74703.mp3': { item: "aporee_64714_74703", file: "HheikyHotSpring.mp3", title: "608-2 Jōzankei, Minami Ward, Sapporo, Hokkaido 061-2301, Japan - The waterwheel of Hōheikyō Hot Spring", by: "vanjeaf", lic: 'Public Domain Mark 1.0' },
  'R27-10.flac': { item: "Red_Library_Water_2", file: "R27-10-Water Pours into Tub.flac", title: "R27-10-Water Pours into Tub", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R23-30.flac': { item: "Red_Library_Water_2", file: "R23-30-Water Bubbling.flac", title: "R23-30-Water Bubbling", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  '27892_32146.mp3': { item: "aporee_27892_32146", file: "140810caldera1.mp3", title: "Caldara di Manziana - Small mud pools", by: "fabfur", lic: 'Public Domain Mark 1.0' },
  '71780_83834.mp3': { item: "aporee_71780_83834", file: "ForestGlade.mp3", title: "Miyawaka, Fukuoka Prefecture, Japan - Forest Glade", by: "thomasmartinnutt", lic: 'Public Domain Mark 1.0' },
  '32095_36863.mp3': { item: "aporee_32095_36863", file: "16050206.mp3", title: "Chilcompton, Radstock, Somerset BA3, UK - Woodland birdsong", by: "john", lic: 'Public Domain Mark 1.0' },
  'R01-45.flac': { item: "Red_Library_Animals_Misc", file: "R01-45-Far Away Crickets.flac", title: "R01-45-Far Away Crickets", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  '65285_75402.flac': { item: "aporee_65285_75402", file: "akiyioshidai.flac", title: "773V+27 Mine, Yamaguchi, Japan - Night in Akiyoshidai", by: "thomasmartinnutt", lic: 'Public Domain Mark 1.0' },
  '71953_84037.mp3': { item: "aporee_71953_84037", file: "Kogahandheldstereofrogs.mp3", title: "Koga, Fukuoka Prefecture, Japan - Tree Frogs", by: "thomasmartinnutt", lic: 'Public Domain Mark 1.0' },
  '73431_85817.mp3': { item: "aporee_73431_85817", file: "LateSUmmerCicadassaitozakiMASTER.mp3", title: "Fukutsu, Fukuoka Prefecture, Japan - Late Summer Cicadas", by: "thomasmartinnutt", lic: 'Public Domain Mark 1.0' },
  '38613_44126.mp3': { item: "aporee_38613_44126", file: "215414felixblumewindblowinginthecountrysideduringspringtallgrassprairieoklahomausa.mp3", title: "Tall Grass Prairie - Wind blowing in the countryside during spring, Tall Grass Prairie, Oklahoma, USA", by: "Felix BLUME", lic: 'Public Domain Mark 1.0' },
  '45007_51137.flac': { item: "aporee_45007_51137", file: "CAPSValleyTraoueroWindinthetreesleaves.flac", title: "Vallée des Traouiero, 22730 Trégastel, France - Wind in the trees leaves [Valley Traouïero]", by: "Yponomeutaneko !", lic: 'Public Domain Mark 1.0' },
  '19945_23226.mp3': { item: "aporee_19945_23226", file: "windstorm.mp3", title: "Porto, easyHotel at Rua Alexander Herculano, room 4.6 - windstorm", by: "maciej janasik", lic: 'Public Domain Mark 1.0' },
  'campfire-02.mp3': { item: "soundica-fs-729396-campfire-02", file: "729396__heckfricker__campfire-02.mp3", title: "Campfire 02", by: "heckfricker（Freesound）", lic: 'CC0 1.0' },
  '60408_69385.mp3': { item: "aporee_60408_69385", file: "944ABWOJCIECHOWICEfireplacehissandcracklingat2119221201002.mp3", title: "Colonel's House (fireplace), Kłodzko, Poland - 944 fireplace hiss and crackling", by: "Piotrek Zyla", lic: 'Public Domain Mark 1.0' },
  '51459_58716.mp3': { item: "aporee_51459_58716", file: "201107Birkenstein.mp3", title: "Kapellenweg 11, 83730 Fischbachau, Deutschland - das Knistern der Opferkerzen - das Plätschern des Weihwassers / the crackling of the sacrificial candles - Small Soundwalk", by: "Beat Oettinger", lic: 'Public Domain Mark 1.0' },
  'R05-22.flac': { item: "Red_Library_Crowds_Indoor_1", file: "R05-22-Bar Sounds.flac", title: "R05-22-Bar Sounds", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R08-14.flac': { item: "Red_Library_Crowds_Indoor_1", file: "R08-14-Dinner Party or Restaurant.flac", title: "R08-14-Dinner Party or Restaurant", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R08-48.flac': { item: "Red_Library_Crowds_Indoor_1", file: "R08-48-Crowd in Reverberant Space.flac", title: "R08-48-Crowd in Reverberant Space", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  '70549_82253.mp3': { item: "aporee_70549_82253", file: "BOLONHASANPETRONIOCHURCH.mp3", title: "San Petronio Church - Bologna, Emilia-Romagna, Italy - San Petronio Church", by: "Carlos Santos", lic: 'Public Domain Mark 1.0' },
  '14963_17436.mp3': { item: "aporee_14963_17436", file: "clock.mp3", title: "Heraklion, downtown, Agios Minas Cathedral - grandfathers clock", by: "maciej janasik", lic: 'Public Domain Mark 1.0' },
  'R28-23.flac': { item: "Red_Library_Machines_2", file: "R28-23-Clock Ticking.flac", title: "R28-23-Clock Ticking", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  '52729_60241.mp3': { item: "aporee_52729_60241", file: "thomasmartinnutt3000GlassWindChimesatByodoji.mp3", title: "1550 Nara, Tagawa, Fukuoka 826-0043, Japan - 3000 Glass Wind Chimes at Byodoji", by: "thmsntt", lic: 'Public Domain Mark 1.0' },
  'R01-27.flac': { item: "Red_Library_Animals_Birds", file: "R01-27-Great Horned Owl Hoot.flac", title: "R01-27-Great Horned Owl Hoot", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  '27513_31720.mp3': { item: "aporee_27513_31720", file: "Eveningcrows.mp3", title: "Friston Forest, Cuckmere Valley, East Sussex, UK - Evening crows", by: "RorySmith", lic: 'Public Domain Mark 1.0' },
  'R04-46.flac': { item: "Red_Library_Animals_Birds", file: "R04-46-Seagulls at Beach.flac", title: "R04-46-Seagulls at Beach", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R30-30.flac': { item: "Red_Library_Nature_Rain", file: "R30-30-Classic Thunder Clap.flac", title: "R30-30-Classic Thunder Clap", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R22-13.flac': { item: "Red_Library_Nature_Rain", file: "R22-13-Classic Thunder Strike.flac", title: "R22-13-Classic Thunder Strike", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R30-18.flac': { item: "Red_Library_Bells_Horns_Whistles", file: "R30-18-Church Bell Chimes.flac", title: "R30-18-Church Bell Chimes", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  '31518_36212.mp3': { item: "aporee_31518_36212", file: "54Miidera.mp3", title: "Mii-dera", by: "chase_lynn", lic: 'Public Domain Mark 1.0' },
  'R26-19.flac': { item: "Red_Library_Foley_Props_4", file: "R26-19-Foley Chains.flac", title: "R26-19-Foley Chains", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R26-05.flac': { item: "Red_Library_Creaks", file: "R26-05-Very Large Door Creaks.flac", title: "R26-05-Very Large Door Creaks", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R29-31.flac': { item: "Red_Library_Creaks", file: "R29-31-Slow Wood Floor Creaks.flac", title: "R29-31-Slow Wood Floor Creaks", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R23-02.flac': { item: "Red_Library_Creaks", file: "R23-02-Creaky Wooden Floor 2.flac", title: "R23-02-Creaky Wooden Floor 2", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R17-54.flac': { item: "Red_Library_Foley_Props_2", file: "R17-54-Turning Magazine Pages.flac", title: "R17-54-Turning Magazine Pages", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R17-08.flac': { item: "Red_Library_Foley_Props_1", file: "R17-08-Bottles and Dishes.flac", title: "R17-08-Bottles and Dishes", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R28-32.flac': { item: "Red_Library_Foley_Props_5", file: "R28-32-Bottles Moving on Wood Surface.flac", title: "R28-32-Bottles Moving on Wood Surface", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R15-81.flac': { item: "Red_Library_Foley_Props_1", file: "R15-81-Metal Clanking Coins.flac", title: "R15-81-Metal Clanking Coins", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R17-58.flac': { item: "Red_Library_Foley_Props_4", file: "R17-58-Money Down at a Poker Game.flac", title: "R17-58-Money Down at a Poker Game", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R18-29.flac': { item: "Red_Library_Foley_Props_2", file: "R18-29-Scrub with Brush and Water.flac", title: "R18-29-Scrub with Brush and Water", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' }
};
export const urlOf = (src) => `https://archive.org/download/${(WHERE[src] ?? SE_WHERE[src]).item}/${encodeURIComponent((WHERE[src] ?? SE_WHERE[src]).file)}`;

/**
 * 切り方：from・len 秒。hp・lp 低い音・高い音を落とす（Hz）。eq [高さ, 幅, dB]。wide：モノラルの録音の左右に、この秒数ずらした同じ録音を置く（ざわめきが広がる）
 *   top・max：これより大きい山は、max までに丸める（火のはぜる音）。align：つなぎ目を、秒針の刻みに合わせて、この秒数までずらす
 *   shot：単発（fi・fo：入り・消えの秒）。無ければ、輪（終わりの 3 秒を、頭に重ねる）
 */
export const CUTS = [
  { id: 'cave', src: '19774_22959.flac', from: 22, len: 52, hp: 120 },
  { id: 'spring', src: '43030_49053.mp3', from: 22, len: 46, hp: 150 },
  { id: 'rainRoof', src: '51783_60423.flac', from: 92, len: 40, hp: 120 },
  { id: 'rainStreet', src: '61325_70532.mp3', from: 104, len: 46, hp: 120 },
  { id: 'storm', src: '14326_17471.flac', from: 20, len: 54, hp: 70 },
  { id: 'brook', src: '56612_64760.mp3', from: 14, len: 46, hp: 220 },
  { id: 'river', src: '65017_75100.flac', from: 3, len: 50, hp: 120 },
  { id: 'lapping', src: 'R23-43.flac', from: 1, len: 26, wide: 17, hp: 90 },
  { id: 'waves', src: '71435_83344.mp3', from: 150, len: 54, hp: 70 },
  { id: 'hotSpring', src: '64714_74703.mp3', from: 60, len: 51, hp: 80 },
  { id: 'tubWater', src: 'R27-10.flac', from: 0.8, len: 14, wide: 8, hp: 100 },
  { id: 'bubbles', src: 'R23-30.flac', from: 40, len: 34, wide: 38, hp: 90 },
  { id: 'pot', src: '27892_32146.mp3', from: 130, len: 50, hp: 200 },
  { id: 'birds', src: '71780_83834.mp3', from: 2, len: 52, hp: 700 },
  { id: 'birdsBrook', src: '32095_36863.mp3', from: 100, len: 50, hp: 200 },
  { id: 'crickets', src: 'R01-45.flac', from: 4.7, len: 11, wide: 3.4, hp: 500, xfade: 2 },
  { id: 'bellInsects', src: '65285_75402.flac', from: 30, len: 50, hp: 500 },
  { id: 'frogs', src: '71953_84037.mp3', from: 217, len: 29.5, hp: 350 },
  { id: 'cicadas', src: '73431_85817.mp3', from: 122, len: 56, hp: 500, lp: 9000 },
  { id: 'grassWind', src: '38613_44126.mp3', from: 62, len: 54, hp: 140 },
  { id: 'leafWind', src: '45007_51137.flac', from: 22, len: 58, hp: 130 },
  { id: 'gale', src: '19945_23226.mp3', from: 20, len: 60, hp: 60, eq: [[330,4,-8]] },
  { id: 'campfire', src: 'campfire-02.mp3', from: 150, len: 55, hp: 90, top: 0.1, max: 0.3 },
  { id: 'hearth', src: '60408_69385.mp3', from: 22, len: 52, hp: 120, top: 0.12, max: 0.35 },
  { id: 'candles', src: '51459_58716.mp3', from: 142, len: 31, hp: 1300, top: 0.12, max: 0.35 },
  { id: 'tavern', src: 'R05-22.flac', from: 44, len: 45, wide: 22, hp: 90 },
  { id: 'dinner', src: 'R08-14.flac', from: 1, len: 34, wide: 17, hp: 90 },
  { id: 'hallCrowd', src: 'R08-48.flac', from: 1.5, len: 44, wide: 26, hp: 90 },
  { id: 'chapelAir', src: '70549_82253.mp3', from: 34, len: 36, hp: 80 },
  { id: 'clock', src: '14963_17436.mp3', from: 14, len: 32, hp: 500, xfade: 2, align: 1.6 },
  { id: 'smallClock', src: 'R28-23.flac', from: 1, len: 36, xfade: 1, align: 1 },
  { id: 'windBells', src: '52729_60241.mp3', from: 188, len: 50, hp: 800 },
  { id: 'owl1', src: 'R01-27.flac', from: 2.45, len: 2.6, hp: 200, fi: 0.15, shot: true },
  { id: 'owl2', src: 'R01-27.flac', from: 6.35, len: 2.6, hp: 200, fi: 0.15, shot: true },
  { id: 'crows', src: '27513_31720.mp3', from: 18, len: 7, hp: 600, fi: 0.9, fo: 2.4, shot: true },
  { id: 'gull1', src: 'R04-46.flac', from: 1.65, len: 1.5, hp: 500, fi: 0.12, fo: 0.5, shot: true },
  { id: 'gull2', src: 'R04-46.flac', from: 5.7, len: 2.3, hp: 500, fi: 0.12, fo: 0.6, shot: true },
  { id: 'thunder1', src: 'R30-30.flac', from: 0.72, len: 7.4, fo: 3.5, shot: true },
  { id: 'thunder2', src: 'R22-13.flac', from: 7.33, len: 5.9, fo: 2.5, shot: true },
  { id: 'churchBell', src: 'R30-18.flac', from: 29.3, len: 8.6, hp: 90, fo: 3.5, shot: true },
  { id: 'templeBell', src: '31518_36212.mp3', from: 19.4, len: 19, hp: 50, fo: 9, shot: true },
  { id: 'chain1', src: 'R26-19.flac', from: 16.6, len: 3.3, hp: 150, fi: 0.05, fo: 0.6, shot: true },
  { id: 'chain2', src: 'R26-19.flac', from: 24.2, len: 3.8, hp: 150, fi: 0.05, fo: 0.8, shot: true },
  { id: 'creak1', src: 'R26-05.flac', from: 20.9, len: 2.3, hp: 90, fi: 0.05, fo: 0.7, shot: true },
  { id: 'creak2', src: 'R26-05.flac', from: 29.6, len: 2.6, hp: 90, fi: 0.05, fo: 0.7, shot: true },
  { id: 'floor1', src: 'R29-31.flac', from: 3.5, len: 0.95, hp: 90, fi: 0.03, fo: 0.25, shot: true },
  { id: 'floor2', src: 'R29-31.flac', from: 5.45, len: 1.25, hp: 90, fi: 0.03, fo: 0.3, shot: true },
  { id: 'floor3', src: 'R23-02.flac', from: 4.05, len: 0.85, hp: 90, fi: 0.03, fo: 0.25, shot: true },
  { id: 'page1', src: 'R17-54.flac', from: 0.9, len: 0.9, hp: 200, fi: 0.03, fo: 0.25, shot: true },
  { id: 'page2', src: 'R17-54.flac', from: 6.5, len: 1, hp: 200, fi: 0.03, fo: 0.3, shot: true },
  { id: 'dish1', src: 'R17-08.flac', from: 13.9, len: 1.2, hp: 200, fi: 0.03, fo: 0.3, shot: true },
  { id: 'dish2', src: 'R28-32.flac', from: 7.35, len: 1.4, hp: 150, fi: 0.03, fo: 0.4, shot: true },
  { id: 'coin1', src: 'R15-81.flac', from: 0.26, len: 1.85, fi: 0.03, fo: 0.4, shot: true },
  { id: 'coin2', src: 'R15-81.flac', from: 2.45, len: 1.15, fi: 0.03, fo: 0.3, shot: true },
  { id: 'chips1', src: 'R17-58.flac', from: 10.1, len: 1.3, hp: 200, fi: 0.05, fo: 0.3, shot: true },
  { id: 'chips2', src: 'R17-58.flac', from: 7.7, len: 1.3, hp: 200, fi: 0.05, fo: 0.3, shot: true },
  { id: 'scrub', src: 'R18-29.flac', from: 8, len: 2.6, hp: 200, fi: 0.4, fo: 0.7, shot: true }
];

/**
 * 効果音の材料（2026-12-29。public/assets/se/mat*.ogg。鳴らすのは core/synth/real.js）：鼓動・息・吸いこむ音・衣ずれ・水のうなり・泡・風切り
 *   元は、どれも Red Library（映画の効果音の録音。CC0）。モノラル。lufs：大きさ（いちばん大きい所）
 */
export const SE_WHERE = {
  'R15-45.flac': { item: "Red_Library_Voices_Mixed", file: "R15-45-Heart Beat.flac", title: "R15-45-Heart Beat", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R15-55.flac': { item: "Red_Library_Voices_Women", file: "R15-55-Woman Breathing.flac", title: "R15-55-Woman Breathing", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R15-53.flac': { item: "Red_Library_Sci-Fi", file: "R15-53-Blood Sucking.flac", title: "R15-53-Blood Sucking", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R21-42.flac': { item: "Red_Library_Foley_Props_2", file: "R21-42-Heavy Fabric Rustling.flac", title: "R21-42-Heavy Fabric Rustling", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R13-57.flac': { item: "Red_Library_Water_1", file: "R13-57-Heavy Water Gurgles.flac", title: "R13-57-Heavy Water Gurgles", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R25-04.flac': { item: "Red_Library_Water_2", file: "R25-04-Blow Bubbles with Straw.flac", title: "R25-04-Blow Bubbles with Straw", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R24-18.flac': { item: "Red_Library_Foley_Props_3", file: "R24-18-Tent or Tarp Whoosh.flac", title: "R24-18-Tent or Tarp Whoosh", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' },
  'R26-29.flac': { item: "Red_Library_Weapons_Swords", file: "R26-29-Sword Whooshes.flac", title: "R26-29-Sword Whooshes", by: "Red Library（USC ／ Craig Smith）", lic: 'CC0 1.0' }
};
const M = (id, src, from, len, o = {}) => ({ id, src: `${src}.flac`, from, len, shot: true, fi: 0.006, fo: 0.12, lufs: -20, ...o });
export const SE_CUTS = [
  // 鼓動（どっ・くん の組）
  M('matHeart1', 'R15-45', 0.725, 0.62, { hp: 25, lp: 900 }), M('matHeart2', 'R15-45', 1.785, 0.6, { hp: 25, lp: 900 }), M('matHeart3', 'R15-45', 2.845, 0.6, { hp: 25, lp: 900 }), M('matHeart4', 'R15-45', 3.905, 0.62, { hp: 25, lp: 900 }),
  // 息：吐く・吸う
  M('matBreathOut1', 'R15-55', 2.84, 0.62, { fi: 0.05, fo: 0.2, hp: 160 }), M('matBreathOut2', 'R15-55', 5.76, 0.6, { fi: 0.05, fo: 0.18, hp: 160 }), M('matBreathOut3', 'R15-55', 10.16, 0.6, { fi: 0.05, fo: 0.18, hp: 160 }),
  M('matBreathIn1', 'R15-55', 1.32, 0.8, { fi: 0.03, fo: 0.35, hp: 200 }), M('matBreathIn2', 'R15-55', 4.89, 0.75, { fi: 0.03, fo: 0.3, hp: 200 }), M('matBreathIn3', 'R15-55', 9.29, 0.75, { fi: 0.03, fo: 0.3, hp: 200 }),
  // 吸いこむ：短い・中くらい・長い（終わりに、ずるっと抜ける）
  M('matSuck1', 'R15-53', 3.48, 1.06, { fi: 0.03, hp: 90 }), M('matSuck2', 'R15-53', 8.1, 1.66, { fi: 0.04, hp: 90 }), M('matSuck3', 'R15-53', 14.64, 4.1, { fi: 0.03, fo: 0.25, hp: 90 }),
  // 布がすれる・水がうなる（輪）・泡がのぼる
  M('matCloth', 'R21-42', 10, 6.4, { fi: 0.05, fo: 0.2, hp: 200 }), { id: 'matGurgle', src: 'R13-57.flac', from: 0.75, len: 8, xfade: 1.6, hp: 60, lufs: -24 }, M('matBubble', 'R25-04', 2.25, 5.6, { fi: 0.03, hp: 90 }),
  // 風：大きな布がひるがえる・細く切る
  M('matWhoosh1', 'R24-18', 4.44, 0.96, { fi: 0.03, fo: 0.3, hp: 60 }), M('matWhoosh2', 'R24-18', 8.32, 0.94, { fi: 0.03, fo: 0.3, hp: 60 }), M('matSwish1', 'R26-29', 5.56, 0.44, { fi: 0.01, fo: 0.2, hp: 80 }), M('matSwish2', 'R26-29', 7.08, 0.5, { fi: 0.01, fo: 0.2, hp: 80 })
];
export const SE_HEAD = '## 効果音の材料（assets/se/mat*.ogg）';

/** assets/CREDITS.md の「環境音」の節（tools/ambience-build.mjs --credits が書く。test-ambience.mjs が、ずれを見る） */
export const CREDIT_HEAD = '## 環境音（assets/ambience/*.ogg）';
const rowsOf = (where, cuts) => Object.entries(where).filter(([src]) => cuts.some((c) => c.src === src)).map(([src, w]) => {
    const ids = cuts.filter((c) => c.src === src).map((c) => c.id).join('・');
    return `| ${ids} | ${w.title.replaceAll('|', '／')} | ${w.by} | ${w.lic} | https://archive.org/details/${w.item} |`;
  });
/** 「効果音の材料」の節（--se --credits） */
export const seCreditText = () => `${SE_HEAD}

2026-12-29。魅了・ドレインの音に混ぜる、本物の録音。CC0。切り出し・大きさをそろえる加工をしてある（作り方：\`node tools/ambience-build.mjs --se\`）。

| ファイル | 元の題名 | 録った人 | ライセンス | 置いてある所 |
|---|---|---|---|---|
${rowsOf(SE_WHERE, SE_CUTS).join('\n')}
`;
export function creditText() {
  const rows = rowsOf(WHERE, CUTS);
  return `${CREDIT_HEAD}

2026-12-28。どれも、本物の場所や物の録音（合成音は無い）。archive.org にある、CC0 かパブリックドメインのもの。切り出し・大きさをそろえる・つなぎ目を消す加工をして使っている（tools/ambience-build.mjs）。

| ファイル | 元の題名 | 録った人 | ライセンス | 置いてある所 |
|---|---|---|---|---|
${rows.join('\n')}
`;
}
