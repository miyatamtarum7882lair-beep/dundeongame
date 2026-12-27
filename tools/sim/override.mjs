// File: tools/sim/override.mjs
// src を変えずに、balance の値だけ差し替えて自動プレイする（tools/difficulty.mjs の --set。2026-12-28）
//   BAL='{"stages.dungeon.enemyLevelAdd":5}' node --import ./tools/sim/override.mjs tools/simulate.mjs …
import { registerHooks } from 'node:module';
const O = JSON.parse(process.env.BAL || '{}');
registerHooks({ load(url, ctx, next) {
  const r = next(url, ctx);
  if (!url.endsWith('/src/data/balance.js') || !Object.keys(O).length) return r;
  const s = String(r.source);
  const t = s.replace('export const B = deepFreeze(withStage1Rework({', 'const __set = (b) => { for (const [p, v] of Object.entries(' + JSON.stringify(O) + ')) { const k = p.split("."); let o = b; for (const x of k.slice(0, -1)) o = (o[x] ??= {}); o[k.at(-1)] = v; } return b; };\nexport const B = deepFreeze(__set(withStage1Rework({').replace('...DISPLAY }));', '...DISPLAY })));');
  if (s === t) throw new Error('差し替えられない');
  return { ...r, source: t };
} });
