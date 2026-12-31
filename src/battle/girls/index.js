// File: src/battle/girls/index.js
// 女の子ごとのしくみの一覧。新しい子は、battle/girls/<子のID>.js を作って、ここに足す
import { thiefKit } from './thiefChan.js';
import { kissKit } from './kissDevil.js';
import { peachKit } from './peachGal.js';
import { maidKit } from './jitoMaid.js';
import { sweetKit } from './sweetOnee.js';
import { sisterKit } from './fallenSister.js';
import { dancerKit } from './fallenDancer.js';
import { impKit } from './pinkBreathImp.js';
import { succKit } from './bustSuccubus.js';
import { plumpKit } from './plumpGal.js';
// ステージ 2（docs/stage2/design.md）
import { nekoKit } from './nekoMaid.js';
import { soleKit } from './soleImp.js';
import { bunnyKit } from './sexyBunny.js';
import { trnKit } from './traineeSuccubus.js';
import { boKit } from './bustOnee.js';
import { hoKit } from './hipOnee.js';
import { hthKit } from './hipThief.js';
import { idolKit } from './nigiIdol.js';
import { tbKit } from './thighBunny.js';
import { princessKit } from './princess.js';
// ステージ 3（docs/stage3/design.md。battle/girls/stage3/）
import { STAGE3_KITS } from './stage3/index.js';
// ステージ 4（docs/stage4/design.md。battle/girls/stage4/）
import { STAGE4_KITS } from './stage4/index.js';
// 最後のステージ（docs/final-girls/design.md。battle/girls/stage5/）
import { STAGE5_KITS } from './stage5/index.js';
// 召喚の子（2026-12-12。docs/summon-girls/design.md。battle/girls/summon/）
import { SUMMON_KITS } from './summon/index.js';
// 東洋の町の子（2026-12-15。docs/new-girls-2/design.md。battle/girls/east/）
import { EAST_KITS } from './east/index.js';
// サキュバス学園の子（2026-12-18。docs/academy/design.md。battle/girls/academy/）
import { ACADEMY_KITS } from './academy/index.js';
import { LAGOON_KITS } from './lagoon/index.js';
// ご奉仕メイドちゃん・おっぱいギャルちゃん・黒チャイナのおねえさん・恋人ねこちゃん（2026-12-31。docs/four-girls.md。battle/girls/four/）
import { FOUR_KITS } from './four/index.js';

export const GIRL_KITS = {
  thiefChan: thiefKit,
  kissDevil: kissKit,
  peachGal: peachKit,
  jitoMaid: maidKit,
  sweetOnee: sweetKit,
  fallenSister: sisterKit,
  fallenDancer: dancerKit,
  pinkBreathImp: impKit,
  bustSuccubus: succKit,
  plumpGal: plumpKit,
  nekoMaid: nekoKit,
  soleImp: soleKit,
  sexyBunny: bunnyKit,
  traineeSuccubus: trnKit,
  bustOnee: boKit,
  hipOnee: hoKit,
  hipThief: hthKit,
  nigiIdol: idolKit,
  thighBunny: tbKit,
  princess: princessKit,
  ...STAGE3_KITS,
  ...STAGE4_KITS,
  ...STAGE5_KITS,
  ...SUMMON_KITS,
  ...EAST_KITS,
  ...ACADEMY_KITS,
  ...LAGOON_KITS,
  ...FOUR_KITS
};
