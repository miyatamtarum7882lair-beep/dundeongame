// File: src/battle/girls/stage4/index.js
// ステージ 4 の 16 人（docs/stage4/design.md）のしくみ。子ごとのしくみは、このフォルダの <子のID>.js に作って、ここで差し替える。
//   2026-12-01：16 人とも、しくみがある
import { brattyMaidKit } from './brattyMaid.js';
import { wetMaidKit } from './wetMaid.js';
import { skirtMaidKit } from './skirtMaid.js';
import { bustFoxKit, peonyFoxKit, oldFoxKit } from './foxes.js';
import { bigBustKit } from './bigBust.js';
import { tamerKit, milkMamaKit, veilDancerKit, glassSaintKit, hoseOneeKit } from './domainGirls.js';
import { headMaidKit, maskedNunKit, latexDollKit, smugAngelKit } from './others.js';

const IDS = ['headMaid', 'brattyMaid', 'wetMaid', 'skirtMaid', 'maskedNun', 'glassSaint', 'tamer', 'hoseOnee', 'milkMama', 'secretarySucc',
  'latexDoll', 'smugAngel', 'veilDancer', 'bustFox', 'peonyFox', 'oldFox'];
const MADE = { brattyMaid: brattyMaidKit, wetMaid: wetMaidKit, skirtMaid: skirtMaidKit, bustFox: bustFoxKit, peonyFox: peonyFoxKit, oldFox: oldFoxKit,
  tamer: tamerKit, secretarySucc: bigBustKit, milkMama: milkMamaKit, veilDancer: veilDancerKit, glassSaint: glassSaintKit, hoseOnee: hoseOneeKit,
  headMaid: headMaidKit, maskedNun: maskedNunKit, latexDoll: latexDollKit, smugAngel: smugAngelKit };
export const STAGE4_KITS = Object.fromEntries(IDS.map((id) => [id, MADE[id] ?? { id }]));
