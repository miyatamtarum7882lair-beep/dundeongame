// File: src/data/domainStages.js
// 女の子の蜜室の「開き方」の表（2026-12-30。docs/girl-domains.md）：全員ちがう。名前・見た目・効き目は data/girlDomains.js
//   [床の広がり方, 大きな見せ場, 添えるもの, 音の素材]
//   広がり方：SPREADS（このファイル）。見せ場と添えるもの：「動き:もの」。動きは ui/domain/stages.js の ACTS・ものは ui/domain/things.js か置き物（props.js）か形（fxShapes.js）
//   音の素材：core/synth/domain.js の MATERIAL。閉じるときは、同じ見せ場を、逆回しにする
//   決まり：点滅・画面の揺れは無し。体の一部は描かない。キャラは隠さない（体の形で抜いて描く）

const TABLE = {
  // ---- ステージ 1 ----
  thiefChan: ['scatter', 'stack:chest', 'rain:coin', 'coin'],
  kissDevil: ['heart', 'raise:moon', 'stamp:lips', 'air'],
  peachGal: ['round', 'pair:blossom', 'rain:peach', 'leaf'],
  jitoMaid: ['rows', 'open:door', 'ring:candles', 'door'],
  sweetOnee: ['girl', 'open:canopy', 'rain:feather', 'cloth'],
  fallenSister: ['cross', 'raise:rosewindow', 'ring:candles', 'stone'],
  fallenDancer: ['curtain', 'open:curtain', 'beams:stage', 'cloth'],
  pinkBreathImp: ['drip', 'wave:steam', 'float:heart', 'breath'],
  bustSuccubus: ['north', 'raise:throne', 'scatter:bat', 'stone'],
  plumpGal: ['inward', 'strands:neon', 'burst:star', 'neon'],
  nekoMaid: ['scatter', 'raise:cattower', 'march:paw', 'soft'],
  soleImp: ['rows', 'strands:lace', 'float:ribbon', 'cloth'],
  sexyBunny: ['petals', 'fan:card', 'beams:stage', 'card'],
  traineeSuccubus: ['wave', 'draw:shaky', 'burst:star', 'magic'],
  bustOnee: ['south', 'drop:pillow', 'rain:fluff', 'soft'],
  hipOnee: ['girl', 'ring:chair', 'swirl:rose', 'stone'],
  hipThief: ['checker', 'ring:door', 'scatter:star', 'door'],
  nigiIdol: ['left', 'pair:speaker', 'burst:ribbon', 'pop'],
  thighBunny: ['south', 'stack:cushions', 'float:fluff', 'soft'],
  princess: ['cross', 'drop:chandelier', 'swirl:star', 'glass'],
  // ---- ステージ 2・3 ----
  witchSuccubus: ['spiral', 'raise:cauldron', 'float:bubble', 'boil'],
  kissBunny: ['north', 'beams:live', 'stamp:lips', 'pop'],
  hypnoSister: ['round', 'drop:bigbell', 'float:feather', 'bell'],
  twinAngel: ['left', 'open:cloud', 'float:feather', 'air'],
  twinDevil: ['right', 'wave:dark', 'scatter:bat', 'air'],
  meltBunny: ['drip', 'raise:tub', 'wave:steam', 'steam'],
  bigHipBunny: ['inward', 'drop:sofa', 'beams:one', 'thud'],
  pleadBunny: ['heart', 'ring:plush', 'swirl:heart', 'soft'],
  backBunny: ['checker', 'ring:standmirror', 'shards:mirror', 'glass'],
  loveBunny: ['heart', 'raise:arch', 'rain:rose', 'leaf'],
  pamperOnee: ['curtain', 'open:canopy', 'swirl:petal', 'cloth'],
  shrinkWitch: ['ring', 'ring:mushroom', 'swirl:star', 'magic'],
  gooGirl: ['drip', 'arms:goo', 'float:drop', 'goo'],
  clingBunny: ['left', 'wave:quilt', 'float:fluff', 'cloth'],
  casinoBunny: ['spiral', 'drop:dice', 'stack:chips', 'card'],
  // ---- ステージ 4 ----
  headMaid: ['rows', 'raise:clock', 'orbit:key', 'clock'],
  brattyMaid: ['scatter', 'drop:yarn', 'burst:bell', 'soft'],
  wetMaid: ['left', 'strands:laundry', 'float:bubble', 'water'],
  skirtMaid: ['curtain', 'pair:standmirror', 'swirl:ribbon', 'cloth'],
  maskedNun: ['inward', 'dome:veil', 'float:cross', 'stone'],
  glassSaint: ['drip', 'ring:jar', 'arms:slime', 'goo'],
  tamer: ['round', 'drop:hoop', 'draw:circle', 'whip'],
  hoseOnee: ['rows', 'strands:thread', 'pair:spools', 'cloth'],
  milkMama: ['ring', 'ring:fence', 'rain:star', 'wood'],
  secretarySucc: ['scatter', 'stack:papers', 'rain:paper', 'paper'],
  latexDoll: ['inward', 'dome:rubber', 'strands:tape', 'rubber'],
  smugAngel: ['checker', 'stamp:mark', 'float:feather', 'stamp'],
  veilDancer: ['wave', 'open:veil', 'swirl:petal', 'cloth'],
  bustFox: ['south', 'ring:torii', 'swirl:flame', 'wood'],
  peonyFox: ['petals', 'fan:peony', 'rain:petal', 'leaf'],
  oldFox: ['north', 'raise:torii', 'orbit:flame', 'drum'],
  // ---- ステージ 5 ----
  queenSucc: ['north', 'drop:crown', 'ring:banner', 'stone'],
  hushCat: ['diag', 'raise:steps', 'march:paw', 'wood'],
  dragonMiko: ['girl', 'arms:dragon', 'rain:coin', 'coin'],
  lickOnee: ['hero', 'beams:one', 'float:lips', 'breath'],
  dropoutMage: ['scatter', 'drop:bigflask', 'burst:star', 'boil'],
  crestGal: ['spiral', 'stamp:crest', 'strands:neon', 'neon'],
  fallingAngel: ['scatter', 'open:wings', 'rain:feather', 'air'],
  scentBunny: ['round', 'arms:vine', 'float:petal', 'leaf'],
  squatBunny: ['rows', 'drop:numbersign', 'ring:chair', 'clock'],
  whiteSucc: ['south', 'raise:cradle', 'rain:fluff', 'soft'],
  bellGirl: ['round', 'strands:bellrope', 'rain:bell', 'bell'],
  crowdOnee: ['left', 'march:train', 'strands:strap', 'train'],
  copyImp: ['curtain', 'shards:mirror', 'pair:mask', 'glass'],
  prefect: ['rows', 'pair:signboard', 'stamp:batsu', 'stamp'],
  clawFiend: ['diag', 'stamp:claw', 'raise:throne', 'stone'],
  collarImp: ['inward', 'drop:cage', 'strands:chain', 'chain'],
  rainOnee: ['drip', 'dome:umbrella', 'rain:drop', 'water'],
  pirate: ['wave', 'raise:sail', 'wave:water', 'wood'],
  seniorWitch: ['rows', 'raise:blackboard', 'orbit:book', 'chalk'],
  bully: ['right', 'drop:letter', 'strands:tape', 'thud'],
  peachHorn: ['curtain', 'raise:bed', 'float:heart', 'cloth'],
  violetHorn: ['inward', 'drop:key', 'dome:veil', 'chain'],
  pinkSaint: ['cross', 'beams:glass', 'rain:petal', 'choir'],
  // ---- 召喚の子 ----
  tongueFiend: ['girl', 'raise:honeypot', 'wave:goo', 'goo'],
  hornNun: ['inward', 'ring:candelabra', 'stamp:cross', 'stone'],
  goldEmpress: ['spiral', 'stack:goldbar', 'burst:coin', 'coin'],
  throneHips: ['north', 'strands:cloth', 'raise:throne', 'cloth'],
  roseBride: ['south', 'fan:rose', 'strands:ribbon', 'bell'],
  moonWolf: ['round', 'raise:moon', 'scatter:star', 'wind'],
  tailMaw: ['spiral', 'arms:tail', 'float:bubble', 'goo'],
  // ---- 東洋の町 ----
  sealNymph: ['checker', 'stamp:talisman', 'strands:rope', 'paper'],
  yuFox: ['round', 'orbit:flame', 'wave:mist', 'water'],
  fallenPaladin: ['cross', 'drop:sword', 'beams:holy', 'metal'],
  nurseImp: ['rows', 'raise:syringe', 'stamp:cross', 'glass'],
  pandaMaid: ['left', 'raise:teapot', 'orbit:cup', 'water'],
  goldBikini: ['wave', 'raise:sun', 'wave:water', 'water'],
  // ---- サキュバス学園 ----
  hipSwayDancer: ['curtain', 'fan:foldfan', 'swirl:petal', 'bell'],
  brushSensei: ['rows', 'draw:enso', 'arms:ink', 'brush'],
  cleavageWitch: ['hero', 'drop:hat', 'swirl:star', 'magic'],
  kissmarkCheer: ['star', 'pair:pompom', 'stamp:lips', 'drum'],
  toeGymnast: ['diag', 'strands:ribbon', 'orbit:hoop', 'cloth'],
  padlockMaid: ['inward', 'drop:padlock', 'strands:chain', 'chain'],
  heartHandsMaid: ['heart', 'draw:heart', 'burst:heart', 'pop'],
  hipDropNurse: ['left', 'open:clinic', 'drop:pillow', 'cloth'],
  lickClerk: ['north', 'open:shutter', 'stack:bread', 'door'],
  candyBunny: ['drip', 'ring:lollipop', 'rain:candy', 'pop'],
  stockingHonor: ['spiral', 'raise:bigflask', 'orbit:bubble', 'boil'],
  flickRunner: ['left', 'draw:track', 'march:hurdle', 'run'],
  fanserviceIdol: ['star', 'beams:live', 'burst:ribbon', 'pop'],
  pressChemist: ['inward', 'wave:smoke', 'ring:bigflask', 'steam'],
  pafuMaid: ['petals', 'stack:cakestand', 'float:heart', 'soft'],
  thighSensei: ['curtain', 'open:shoji', 'raise:scroll', 'door'],
  heartbeatLibrarian: ['rows', 'orbit:book', 'draw:pulse', 'paper'],
  stringSensei: ['diag', 'strands:goo', 'draw:math', 'chalk'],
  bustPresident: ['left', 'raise:scales', 'stamp:hanko', 'stamp'],
  kneadKickSwimmer: ['north', 'wave:water', 'drop:floatring', 'water'],
  bosomMiko: ['cross', 'strands:rope', 'pair:lantern', 'bell'],
  thighClampAdventurer: ['scatter', 'raise:tent', 'stack:crates', 'wood'],
  liftGal: ['wave', 'drop:ball', 'pair:palm', 'water'],
  // ---- 花ひらく水の都（2026-12-30。data/lagoonGirls.js） ----
  sweetsBunny: ['rows', 'stack:cakestand', 'rain:candy', 'pop'],
  shoeCat: ['right', 'ring:spools', 'march:paw', 'wood'],
  beddingOnee: ['girl', 'raise:pillow', 'dome:veil', 'soft'],
  powderImp: ['scatter', 'wave:mist', 'rain:fluff', 'breath'],
  jewelSeer: ['star', 'drop:crystal', 'orbit:star', 'glass'],
  rougeVampire: ['curtain', 'raise:standmirror', 'scatter:bat', 'door'],
  tapeCat: ['diag', 'strands:tape', 'pair:dressform', 'cloth'],
  windupLady: ['round', 'ring:teatable', 'orbit:cup', 'clock'],
  nailArtist: ['petals', 'stack:jar', 'float:bubble', 'brush'],
  ferryCaptain: ['wave', 'raise:mast', 'strands:rope', 'bell'],
  roseWitch: ['spiral', 'raise:rosebig', 'swirl:rose', 'leaf'],
  wrapBunny: ['ring', 'drop:bouquet', 'strands:ribbon', 'paper'],
  railingGal: ['south', 'pair:parasol', 'rain:drop', 'glass'],
  flowerWolf: ['hero', 'ring:flowerbed', 'march:paw', 'leaf'],
  parasolSuccubus: ['north', 'raise:umbrella', 'swirl:petal', 'wind'],
  // ---- もと仲間の 4 人（2026-12-31。data/fourGirls.js） ----
  maidAlly: ['rows', 'pair:teapot', 'float:bell', 'bell'],
  gyaruAlly: ['checker', 'raise:book', 'rain:card', 'neon'],   // 大きなアルバム
  chinaAlly: ['drip', 'drop:gong', 'wave:steam', 'drum'],
  loverAlly: ['heart', 'raise:door', 'float:bell', 'door'],   // ふたりのおうちの、玄関
  // ---- 堕ちた仲間 ----
  fallenPriest: ['cross', 'dome:light', 'float:cross', 'choir'],
  fallenMage: ['spiral', 'draw:sigil', 'orbit:star', 'magic'],
  fallenMonk: ['cross', 'raise:gong', 'flip:tatami', 'drum']
};
const FALLBACK = ['ring', 'raise:moon', 'float:heart', 'air'];

const cache = new Map();
const part = (s) => { const [act, what] = s.split(':'); return Object.freeze({ act, what }); };
/** その子の開き方：{ spread, main: { act, what }, sub: { act, what }, mat } */
export function domainStageOf(speciesId) {
  let d = cache.get(speciesId);
  if (!d) { const [spread, main, sub, mat] = TABLE[speciesId] ?? FALLBACK; cache.set(speciesId, d = Object.freeze({ spread, main: part(main), sub: part(sub), mat })); }
  return d;
}
export const DOMAIN_STAGE_IDS = Object.keys(TABLE);

// ---- 床の広がり方 ----
const cheb = (x, y) => Math.max(Math.abs(x), Math.abs(y));
const noise = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const turn = (x, y) => (Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1;   // 北から右まわりに 0〜1
/**
 * マスごとの、変わる順番（0 はじめ 〜 1 おわり）。x, y：まん中からのずれ・r：半分の広さ（まわりの壁は r + 1）
 *   o：{ gx, gy（その子）, hx, hy（主人公）, s（でたらめの種） } どれも、まん中からのずれ
 */
export const SPREADS = {
  ring: (x, y, R) => cheb(x, y) / R,
  round: (x, y, R) => Math.hypot(x, y) / (R * 1.42),
  girl: (x, y, R, o) => Math.hypot(x - o.gx, y - o.gy) / (R * 1.42 + Math.hypot(o.gx, o.gy)),
  hero: (x, y, R, o) => Math.hypot(x - o.hx, y - o.hy) / (R * 1.42 + Math.hypot(o.hx, o.hy)),
  inward: (x, y, R) => 1 - cheb(x, y) / R,
  spiral: (x, y, R) => 0.62 * (Math.hypot(x, y) / (R * 1.42)) + 0.38 * turn(x, y),
  left: (x, y, R) => (x + R) / (2 * R),
  right: (x, y, R) => (R - x) / (2 * R),
  north: (x, y, R) => (y + R) / (2 * R),
  south: (x, y, R) => (R - y) / (2 * R),
  curtain: (x, y, R) => Math.abs(x) / R,
  diag: (x, y, R) => (x + y + 2 * R) / (4 * R),
  cross: (x, y, R) => 0.45 * (cheb(x, y) / R) + 0.55 * (Math.min(Math.abs(x), Math.abs(y)) / R),
  scatter: (x, y, R, o) => noise(x, y, o.s),
  checker: (x, y, R) => 0.55 * ((x + y) & 1) + 0.45 * (cheb(x, y) / R),
  rows: (x, y, R) => { const n = 2 * R + 1, k = y + R; return (k + ((k & 1 ? R - x : x + R) / n)) / n; },
  wave: (x, y, R) => Math.min(1, Math.max(0, (x + R + 1.6 * Math.sin(y * 1.15)) / (2 * R))),
  petals: (x, y, R) => { const s = Math.floor(turn(x, y) * 8 + 0.5) & 1; return 0.4 * s + 0.6 * (Math.hypot(x, y) / (R * 1.42)); },
  drip: (x, y, R, o) => { let d = 9; for (let i = 0; i < 6; i++) d = Math.min(d, Math.hypot(x - (noise(i, 1, o.s) * 2 - 1) * R * 0.8, y - (noise(i, 2, o.s) * 2 - 1) * R * 0.8) / 4.6 + 0.08 * i); return Math.min(1, d); },
  heart: (x, y, R) => { const a = Math.abs(x) / R, b = -y / R; return Math.min(1, Math.hypot(a, b - 0.55 * Math.sqrt(a)) / 1.62); },   // ハートの形のまま、ふくらむ
  star: (x, y, R) => { const a = turn(x, y) * 5 % 1; return Math.min(1, (Math.hypot(x, y) / (R * 1.42)) * (0.72 + 0.56 * Math.abs(a - 0.5) * 2)); }
};
/** そのマスが変わりはじめるまでの秒 */
export function spreadDelay(kind, x, y, r, o, sec) { return Math.min(1, Math.max(0, (SPREADS[kind] ?? SPREADS.ring)(x, y, r + 1, o))) * sec; }
