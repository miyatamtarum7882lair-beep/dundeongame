// File: src/battle/girls/stage3/index.js
// ステージ 3 の 15 人（docs/stage3/design.md）のしくみ。子ごとのしくみは、このフォルダの <子のID>.js に作って、ここで差し替える。
//   まだしくみの無い子は、空の kit（ふつうの技だけで戦う）
const IDS = ['witchSuccubus', 'kissBunny', 'hypnoSister', 'twinAngel', 'twinDevil', 'meltBunny', 'bigHipBunny', 'pleadBunny',
  'backBunny', 'loveBunny', 'pamperOnee', 'shrinkWitch', 'gooGirl', 'clingBunny', 'casinoBunny'];

import { witchKit } from './witchSuccubus.js';
import { kissBunnyKit } from './kissBunny.js';
import { hypnoSisterKit } from './hypnoSister.js';
import { twinAngelKit, twinDevilKit } from './twins.js';
import { meltBunnyKit } from './meltBunny.js';
import { bigHipBunnyKit } from './bigHipBunny.js';
import { pleadBunnyKit } from './pleadBunny.js';
import { backBunnyKit } from './backBunny.js';
import { loveBunnyKit } from './loveBunny.js';
import { pamperOneeKit } from './pamperOnee.js';
import { shrinkWitchKit } from './shrinkWitch.js';
import { gooGirlKit } from './gooGirl.js';
import { clingBunnyKit } from './clingBunny.js';
import { casinoBunnyKit } from './casinoBunny.js';

const MADE = { witchSuccubus: witchKit, kissBunny: kissBunnyKit, hypnoSister: hypnoSisterKit, twinAngel: twinAngelKit, twinDevil: twinDevilKit, meltBunny: meltBunnyKit, bigHipBunny: bigHipBunnyKit, pleadBunny: pleadBunnyKit, backBunny: backBunnyKit, loveBunny: loveBunnyKit,
  pamperOnee: pamperOneeKit, shrinkWitch: shrinkWitchKit, gooGirl: gooGirlKit, clingBunny: clingBunnyKit, casinoBunny: casinoBunnyKit };
export const STAGE3_KITS = Object.fromEntries(IDS.map((id) => [id, MADE[id] ?? { id }]));
