// File: src/ui/realism/eastLooks.js
// 東洋の町のマップの作りこみの表（2026-12-31）：水たまり・映りこみ・光の柱・地下の水。形は ui/dungeonRealism.js の LOOKS と同じ（キーは map.terrain。無いマップは null ＝ 何も足さない）
//   outdoor だけ（city は付けない）：水たまりには、その時刻の空が映る（ネオンの町の影は、この町に合わない）
//   水たまりは、水の合う所だけ：温泉街＝湯のこぼれた石畳／薬屋の通り＝土の道のぬかるみ／桜の道＝花びらの小道／楼閣＝雨あがりの参道。宿は乾いた座敷で、中庭にだけ月の光。湖のほとりは、湖そのものが映す
import { DECO } from '../../dungeon/tiles.js';

const TOWN = { outdoor: true, puddle: 0, underPuddle: 0.12, shaft: 0, mirror: 0, water: '16,18,34', sheen: '236,206,220', beam: '214,224,255', reflWall: '62,54,60', waterCap: ['#1c2a40', '#22304a', '#141e30'], caustic: '150,210,236', canalWall: '#4a4450', canalNorth: '#5a5460', bridge: 'wood' };
export const EAST_LOOKS = {
  onsen: { ...TOWN, puddle: 0.55, streetPuddle: 0.012, sheen: '255,224,232', okDeco: [DECO.PAVE, DECO.STONES] },
  apothecary: { ...TOWN, mud: '58,44,32', puddle: 0.3, streetPuddle: 0.014, okDeco: [DECO.ROAD, DECO.LANE] },
  sakura: { ...TOWN, mud: '56,44,36', puddle: 0.3, streetPuddle: 0.008, sheen: '255,212,228', okDeco: [DECO.PETALS] },
  pavilion: { ...TOWN, puddle: 0.4, streetPuddle: 0.01, okDeco: [DECO.PAVE] },
  inn: { ...TOWN, shaft: 1, shaftPer: 60, shaftTop: 1.6, beam: '206,220,255', okDeco: [DECO.GRAVEL] },
  bamboo: { ...TOWN, underPuddle: 0, shaft: 0.85, shaftTop: 1.8, beam: '206,232,255', dust: 22, glades: true, okDeco: [DECO.GROVE, DECO.SANDO] }   // 竹林の小道（2026-12-31）：林の広場（glades）に、竹のすき間からもれる月の光
};
