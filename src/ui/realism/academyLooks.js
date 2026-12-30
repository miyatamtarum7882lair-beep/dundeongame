// File: src/ui/realism/academyLooks.js
// サキュバス学園のマップの作りこみの表（2026-12-31）：水たまり・映りこみ・光の柱・地下の水。形は ui/dungeonRealism.js の LOOKS と同じ（キーは map.terrain。無いマップは null ＝ 何も足さない）
import { DECO } from '../../dungeon/tiles.js';

/** 地下の水と壁の色は、どのマップも同じ（学園の、白い石の地下） */
const UNDER = { waterCap: ['#1c3044', '#20364c', '#162738'], caustic: '160,214,240', canalWall: '#56505c', canalNorth: '#66606c', bridge: 'iron' };
export const ACADEMY_LOOKS = {
  // プールサイドの、ぬれた石：夕焼けの空が映る
  poolBeach: { outdoor: true, city: true, lamp: '255,206,170', puddle: 0.6, underPuddle: 0.2, shaft: 0, mirror: 0, water: '70,60,104', sheen: '255,196,206', beam: '255,224,214', reflWall: '120,96,120', okDeco: [DECO.POOLDECK], ...UNDER }
};
