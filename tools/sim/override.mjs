// File: tools/sim/override.mjs
// src を変えずに、balance の値だけ差し替えて自動プレイする（tools/difficulty.mjs の --set。2026-12-28）
//   BAL='{"stages.dungeon.enemyLevelAdd":5}' node --import ./tools/sim/override.mjs tools/simulate.mjs …
import { registerHooks } from 'node:module';
const O = JSON.parse(process.env.BAL || '{}');
registerHooks({ load(url, ctx, next) {
  const r = next(url, ctx);
  if (!url.endsWith('/src/data/balance.js') || !Object.keys(O).length) return r;
  const s = String(r.source);
  // 「export const B = deepFreeze(…);」の 1 行の、中身を __set で包む（2026-12-30：表が増えても壊れないように、行ごと見つける）
  const set = `const __set = (b) => { for (const [p, v] of Object.entries(${JSON.stringify(O)})) { const k = p.split('.'); let o = b; for (const x of k.slice(0, -1)) o = (o[x] ??= {}); o[k.at(-1)] = v; } return b; };\n`;
  const t = s.replace(/^export const B = deepFreeze\((.*)\);$/m, (_, body) => `${set}export const B = deepFreeze(__set(${body}));`);
  if (s === t) throw new Error('差し替えられない');
  return { ...r, source: t };
} });
