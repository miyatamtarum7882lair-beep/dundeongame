// File: src/dungeon/terrains/index.js
// 形を自分で決める地形（2026-12-31）：部屋と通路をばらまかず、水・岩・丘・石の壁から先に作る。呼ぶのは floor/landscape.js の buildLandscape
//   答え：{ rooms, bridges, height 高さ, stairMeta 段, posts 入れない置き物のマス, … }。名前は data/balance/explore.js の terrains と同じ
import { buildAqueduct } from './aqueduct.js';
import { buildFungus } from './fungus.js';
import { buildWindmill } from './windmill.js';
import { buildRuins } from './ruins.js';

export const OWN_TERRAINS = { aqueduct: buildAqueduct, fungus: buildFungus, windmill: buildWindmill, ruins: buildRuins };
