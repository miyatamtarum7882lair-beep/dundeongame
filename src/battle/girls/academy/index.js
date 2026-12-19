// File: src/battle/girls/academy/index.js
// サキュバス学園の子（2026-12-18。docs/academy/design.md）。1 人 1 ファイル：しくみ（Mech）と、技のつなぎ（Kit）
//   Kit は battle/girls/index.js の GIRL_KITS へ、Mech は battle/combatAcademy.js へ
import { hipSwayDancerKit, hipSwayMech } from './hipSwayDancer.js';
import { brushSenseiKit, crestMech } from './brushSensei.js';
import { cleavageWitchKit, cleavageMech } from './cleavageWitch.js';
import { kissmarkCheerKit, kissMarkMech } from './kissmarkCheer.js';
import { toeGymnastKit, toePickMech } from './toeGymnast.js';
import { padlockMaidKit, padlockMech } from './padlockMaid.js';
import { heartHandsMaidKit, heartHandsMech } from './heartHandsMaid.js';
import { hipDropNurseKit, hipDropMech } from './hipDropNurse.js';
import { lickClerkKit, lickUpMech } from './lickClerk.js';
import { candyBunnyKit, candyMech } from './candyBunny.js';
import { stockingHonorKit, stockingMech } from './stockingHonor.js';
import { flickRunnerKit, flickMech } from './flickRunner.js';
import { fanserviceIdolKit, fanServiceMech } from './fanserviceIdol.js';
import { pressChemistKit, bustPressMech } from './pressChemist.js';
import { pafuMaidKit, pafuMech } from './pafuMaid.js';
import { thighSenseiKit, thighPinchMech } from './thighSensei.js';
import { heartbeatLibrarianKit, heartbeatMech } from './heartbeatLibrarian.js';
import { stringSenseiKit, stringPullMech } from './stringSensei.js';
import { bustPresidentKit, scaleMech } from './bustPresident.js';
import { kneadKickSwimmerKit, loosenMech } from './kneadKickSwimmer.js';
import { bosomMikoKit, bosomMech } from './bosomMiko.js';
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
  lickClerk: lickClerkKit,
  candyBunny: candyBunnyKit,
  stockingHonor: stockingHonorKit,
  flickRunner: flickRunnerKit,
  fanserviceIdol: fanserviceIdolKit,
  pressChemist: pressChemistKit,
  pafuMaid: pafuMaidKit,
  thighSensei: thighSenseiKit,
  heartbeatLibrarian: heartbeatLibrarianKit,
  stringSensei: stringSenseiKit,
  bustPresident: bustPresidentKit,
  kneadKickSwimmer: kneadKickSwimmerKit,
  bosomMiko: bosomMikoKit,
  thighClampAdventurer: thighClampAdventurerKit,
  liftGal: liftGalKit
};

/** 続いている状態のしくみ（key → Mech） */
export const ACADEMY_MECHS = Object.fromEntries([
  hipSwayMech, crestMech, cleavageMech, kissMarkMech, toePickMech, padlockMech,
  heartHandsMech, hipDropMech, lickUpMech, candyMech, stockingMech, flickMech,
  fanServiceMech, bustPressMech, pafuMech, thighPinchMech, heartbeatMech, stringPullMech,
  scaleMech, loosenMech, bosomMech, thighClampMech, liftMech
].map((m) => [m.key, m]));
