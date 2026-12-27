// File: tools/sprite-missing.mjs
// ドット絵の不足コマの一覧（2026-12-23）。npm run check:sprites
//   登録表（src/data/motions.js の motionsFor）にあるのに、シート（public/assets/sprites/<ID>.<髪型>.json の tags）に無いコマを数える。
//   npm run test:logic のはじめにも流れる。不足は「失敗」にしない（絵を作るのは別の作業で、無いあいだは、近いコマで代わりに出る：app/wire/skillFx.js の ANIM_FALLBACK）。
//
//   npm run check:sprites            … コマごとのまとめ
//   npm run check:sprites -- --all   … 子ごとに、足りないコマと、どの髪型か
//
//   数え方：髪型が 2 つの子は、シートも 2 枚。片方だけ足りないときは、その髪型だけを数える
//   元の絵（work/<ID>/<髪型>/<コマ>.png）が置いてあるのに、シートに入っていないコマは、別に出す（npm run sprite -- build <ID> で入る）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADVENTURERS } from '../src/data/adventurers.js';
import { CAST_DESIGNS } from '../src/data/castDesigns.js';
import { ENEMIES } from '../src/data/enemies.js';
import { CAST_STYLE, GIRL_NAMES, artIdOf, hairStylesFor, sheetIdFor } from '../src/data/girlLooks.js';
import { CHARACTER_MOTIONS, MOTIONS_BY_ID, SPRITE_SOURCES, motionsFor } from '../src/data/motions.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHEETS = path.join(ROOT, 'public', 'assets', 'sprites');
const WORK = path.join(ROOT, 'work');

// 行商ちゃん（登録表に無いので、motionsFor は DEFAULT_MOTIONS を返す）は、敵ではなく、だれも拘束しない：拘束のコマは要らない
const MERCHANT = 'gyousyoumaid';
export const expectedMotions = (id) => (id === MERCHANT ? motionsFor(id).filter((mid) => !mid.startsWith('bind_')) : motionsFor(id));

/** ゲームに出る全員の ID（登録表・敵・冒険者・行商ちゃん） */
export const allCharacterIds = () => [...new Set([...Object.keys(CHARACTER_MOTIONS), ...ENEMIES.map((e) => e.id), ...ADVENTURERS.map((a) => a.id), MERCHANT])];

/** その子が使うシート [{ sheet, dir }]（dir：work/ の中の、元の絵の置き場所） */
export function sheetsOf(id) {
  const styles = hairStylesFor(id);
  if (!styles.length) return [{ sheet: sheetIdFor(id), dir: CAST_STYLE[id] ? `${id}/${CAST_STYLE[id]}` : SPRITE_SOURCES[id] ?? id }];
  return styles.map((s) => ({ sheet: sheetIdFor(id, s.id), dir: `${artIdOf(id)}/${s.id}` }));
}

/**
 * 足りないコマを数える（ファイルは読まない。読む口は渡す）
 * @param {object} o
 * @param {string[]} o.ids
 * @param {(id: string) => string[]} o.motionsOf その子に要るコマ
 * @param {(id: string) => {sheet: string, dir: string}[]} o.sheetsOf
 * @param {(sheet: string) => Record<string, unknown> | null} o.tagsOf シートのコマ（シートが無ければ null）
 * @param {(dir: string, motion: string) => boolean} [o.hasSource] 元の絵が置いてあるか
 * @returns {{ girls: number, sheets: number, noSheet: string[], missing: {id: string, sheet: string, motion: string, source: boolean}[] }}
 */
export function findMissing({ ids, motionsOf, sheetsOf: sheetsFor, tagsOf, hasSource = () => false }) {
  const noSheet = [];
  const missing = [];
  let sheets = 0;
  for (const id of ids) for (const { sheet, dir } of sheetsFor(id)) {
    sheets++;
    const tags = tagsOf(sheet);
    if (!tags) { noSheet.push(sheet); continue; }
    for (const motion of motionsOf(id)) if (!tags[motion]) missing.push({ id, sheet, motion, source: hasSource(dir, motion) });
  }
  return { girls: ids.length, sheets, noSheet, missing };
}

/** 足りない子の顔ぶれが同じコマ（拘束の 3 向き など）を、1 つにまとめる → [{ motions, ids, sheets }]（人数の多い順） */
export function groupMissing(missing) {
  const by = new Map();
  for (const m of missing) {
    if (!by.has(m.motion)) by.set(m.motion, []);
    by.get(m.motion).push(m);
  }
  const groups = new Map();
  for (const [motion, list] of by) {
    const key = list.map((m) => m.sheet).sort().join(',');
    if (!groups.has(key)) groups.set(key, { motions: [], ids: [...new Set(list.map((m) => m.id))], sheets: list.length });
    groups.get(key).motions.push(motion);
  }
  return [...groups.values()].sort((a, b) => b.ids.length - a.ids.length);
}

/** 実際のシートを読んで数える */
export function scanSprites() {
  const tagsOf = (sheet) => {
    const json = path.join(SHEETS, `${sheet}.json`);
    if (!fs.existsSync(json) || !fs.existsSync(path.join(SHEETS, `${sheet}.png`))) return null;
    return JSON.parse(fs.readFileSync(json, 'utf8')).tags ?? {};
  };
  const hasSource = (dir, motion) => ['png', 'webp', 'jpg', 'jpeg'].some((ext) => fs.existsSync(path.join(WORK, dir, `${motion}.${ext}`)));
  const ids = allCharacterIds();
  const r = findMissing({ ids, motionsOf: expectedMotions, sheetsOf, tagsOf, hasSource });
  const used = new Set(ids.flatMap((id) => sheetsOf(id).map((s) => s.sheet)));
  const unused = fs.readdirSync(SHEETS).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((s) => !used.has(s));
  return { ...r, unused };
}

const nameOf = (id) => GIRL_NAMES[id] ?? CAST_DESIGNS[id]?.name ?? ENEMIES.find((e) => e.id === id)?.name ?? id;
const labelOf = (motion) => MOTIONS_BY_ID[motion]?.label ?? motion;

/** 画面に出す行 */
export function report({ girls, sheets, noSheet, missing, unused = [] }, { all = false } = {}) {
  const L = [];
  const people = new Set(missing.map((m) => m.id)).size;
  L.push(missing.length
    ? `不足コマ：${people} 人・のべ ${missing.length} 個（${girls} 人・シート ${sheets} 枚を確認。一覧だけで、失敗にはしない）`
    : `不足コマ：なし（${girls} 人・シート ${sheets} 枚を確認）`);
  for (const g of groupMissing(missing)) {
    const names = all || g.ids.length <= 3 ? `：${g.ids.map((id) => `${nameOf(id)}（${id}）`).join('・')}` : '';
    L.push(`  - ${g.motions.map((m) => `${labelOf(m)} ${m}`).join('／')}　${g.ids.length} 人・シート ${g.sheets} 枚${names}`);
  }
  if (noSheet.length) L.push(`  - シートが無い：${noSheet.join('・')}`);
  const ready = missing.filter((m) => m.source);
  if (ready.length) L.push(`  - 元の絵はあるのに、組み込んでいない（npm run sprite -- build <ID>）：${ready.map((m) => `${m.sheet} の ${m.motion}`).join('・')}`);
  if (all) {
    const by = new Map();
    for (const m of missing) by.set(m.sheet, [...(by.get(m.sheet) ?? []), m.motion]);
    if (by.size) L.push('  シートごと：', ...[...by].map(([sheet, ms]) => `    ${sheet}：${ms.join(' ')}`));
    if (unused.length) L.push(`  ゲームが使っていないシート：${unused.join('・')}`);
  } else if (missing.length) L.push('  子ごとの一覧は npm run check:sprites -- --all');
  return L;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  console.log(report(scanSprites(), { all: process.argv.includes('--all') }).join('\n'));
}
