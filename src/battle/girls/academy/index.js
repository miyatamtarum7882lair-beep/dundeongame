// File: src/battle/girls/academy/index.js
// サキュバス学園の子（2026-12-18。docs/academy/design.md）。1 人 1 ファイル：しくみ（Mech）と、技のつなぎ（Kit）
//   Kit は battle/girls/index.js の GIRL_KITS へ、Mech は battle/combatAcademy.js へ
//   2026-12-31：利用者の決定で、舐めあげ・ファンサ・糸引き・懐のぬくもりの 4 つを外した。その 4 人（購買部・軽音部アイドル・数学教師・狐巫女）は、ふつうの技だけの子（しくみは持たない）
import { hipSwayDancerKit, hipSwayMech } from './hipSwayDancer.js';
import { brushSenseiKit, crestMech } from './brushSensei.js';
import { cleavageWitchKit, cleavageMech } from './cleavageWitch.js';
import { kissmarkCheerKit, kissMarkMech } from './kissmarkCheer.js';
import { toeGymnastKit, toePickMech } from './toeGymnast.js';
import { padlockMaidKit, padlockMech } from './padlockMaid.js';
import { heartHandsMaidKit, heartHandsMech } from './heartHandsMaid.js';
import { hipDropNurseKit, hipDropMech } from './hipDropNurse.js';
import { candyBunnyKit, candyMech } from './candyBunny.js';
import { stockingHonorKit, stockingMech } from './stockingHonor.js';
import { flickRunnerKit, flickMech } from './flickRunner.js';
import { pressChemistKit, bustPressMech } from './pressChemist.js';
import { pafuMaidKit, pafuMech } from './pafuMaid.js';
import { thighSenseiKit, thighPinchMech } from './thighSensei.js';
import { heartbeatLibrarianKit, heartbeatMech } from './heartbeatLibrarian.js';
import { bustPresidentKit, scaleMech } from './bustPresident.js';
import { kneadKickSwimmerKit, loosenMech } from './kneadKickSwimmer.js';
import { thighClampAdventurerKit, thighClampMech } from './thighClampAdventurer.js';
import { liftGalKit, liftMech } from './liftGal.js';

export const ACADEMY_KITS = {
  hipSwayDancer: hipSwayDancerKit,
  brushSensei: brushSenseiKit,
  cleavageWitch: cleavageWitchKit,
  kissmarkCheer: kissmarkCheerKit,
  toeGymnast: toeGymnastKit,
  padlockMaid: padlockMaidKit,
  heartHandsMaid: heartHandsMaidKit,
  hipDropNurse: hipDropNurseKit,
  candyBunny: candyBunnyKit,
  stockingHonor: stockingHonorKit,
  flickRunner: flickRunnerKit,
  pressChemist: pressChemistKit,
  pafuMaid: pafuMaidKit,
  thighSensei: thighSenseiKit,
  heartbeatLibrarian: heartbeatLibrarianKit,
  bustPresident: bustPresidentKit,
  kneadKickSwimmer: kneadKickSwimmerKit,
  thighClampAdventurer: thighClampAdventurerKit,
  liftGal: liftGalKit
};

/** 続いている状態のしくみ（key → Mech） */
export const ACADEMY_MECHS = Object.fromEntries([
  hipSwayMech, crestMech, cleavageMech, kissMarkMech, toePickMech, padlockMech,
  heartHandsMech, hipDropMech, candyMech, stockingMech, flickMech,
  bustPressMech, pafuMech, thighPinchMech, heartbeatMech,
  scaleMech, loosenMech, thighClampMech, liftMech
].map((m) => [m.key, m]));
