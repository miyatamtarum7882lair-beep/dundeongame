// File: src/dungeon/landRows.js
// 段々の地面の、石段の行（2026-12-30。水の都）。map.district.land = [{ y（いちばん北の行）, rows }]（南から北の順。dungeon/lagoonTerrains.js）
//   地面の高さは、行だけで決まる。石段の行と行のあいだは、どこも同じ高さ。画面での高さは ui/landProfile.js
/** その行は、石段の行か */
export const stepRow = (map, y) => { const L = map?.district?.land; if (L) for (const s of L) if (y >= s.y && y < s.y + s.rows) return true; return false; };
/** y0〜y1 の行は、ぜんぶ同じ高さか（石段の行を含まない） */
export const flatRows = (map, y0, y1) => !map?.district?.land?.some((s) => s.y <= y1 && s.y + s.rows > y0);
