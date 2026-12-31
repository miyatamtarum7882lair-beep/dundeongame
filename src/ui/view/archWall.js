// File: src/ui/view/archWall.js
// 通り口のアーチの上の壁（ui/relief/overArch.js）に貼る絵と、その高さ（2026-12-31）：両わきの壁と同じ物を選ぶ
//   壁が部屋を囲む所だけ：石の地下迷宮・屋敷・淫魔城。外（草原・街・町）のアーチは、上が空なので、ふさがない
import { RISE } from '../dungeon3d.js';
import { tileHash } from '../mapRealism.js';
import { faceTile, FACE_VARIANTS, capTile, CAP_VARIANTS } from '../stone/walls.js';
import { castleArchArt } from '../brothel3d.js';
import { castleWallStyle } from '../castleView.js';
import { plainWallArt } from '../mansion3d.js';
import { trimOfStyle, WALL_TRIM } from '../relief/wallTrim.js';

/** その階の、アーチの上の壁を選ぶ関数：(アーチ, x, y) → { H, img, cap, roof }（ふさがない所は null） */
export function archWallOf(view, F) {
  const { map, exp, T, PC, mansion, brothel } = F;
  if (F.isle || F.meadow || F.city) return null;
  const kind = mansion ? 'mansion' : brothel ? 'brothel' : 'dungeon', manorH = PC.mansionWallH ?? 184;
  return (a, x, y) => {
    const ends = a.flat ? [[a.x0 - 1, a.y0], [a.x1 + 1, a.y0]] : [[a.x0, a.y0 - 1], [a.x0, a.y1 + 1]];   // 両わきの壁
    const H = mansion ? manorH : Math.min(...ends.map(([p, q]) => F.topAt(p, q)));   // 低いほうに合わせる（宙に出ない）
    const [wx, wy] = ends.find(([p, q]) => map.explored[q * map.w + p]) ?? ends[0], tall = Math.max(1, Math.round(H / RISE));
    let art;
    if (mansion) art = plainWallArt(exp, map, T, H, wx, wy);
    else if (brothel) art = castleArchArt(T, Math.floor(tileHash(x, y, 31) * 6), castleWallStyle(view._castle, map, wx, wy), tall);
    else {
      const look = view._look;   // 地下水路・きのこの洞の、壁の絵
      art = look ? { img: look.face(x, y, T, tall), cap: look.cap(x, y, T) } : { img: faceTile(T, Math.floor(tileHash(x, y, 22) * FACE_VARIANTS), tall), cap: capTile(T, Math.floor(tileHash(x, y, 21) * CAP_VARIANTS)) };
    }
    if (!art?.img) return null;
    return { capC: [0.16, 0.08, 0.14], ...art, H, roof: trimOfStyle(view.reliefAt(map, exp, wx, wy, kind, F.RH), WALL_TRIM[kind])?.roof ?? null };
  };
}
