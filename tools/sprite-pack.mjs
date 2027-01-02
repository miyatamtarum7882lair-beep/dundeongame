// File: tools/sprite-pack.mjs
// 参考パック（2026-12-07）：新しいモーション・新しい仲間の絵を ChatGPT に頼むとき、毎回そろえて添える見本を、プログラムと今あるドット絵から作る。
//   npm run sprite -- pack <キャラID> <モーションID> [相手のID]  →  work/<キャラ>/pack/<モーション>/ に（相手：拘束の相手。既定は hero。仲間 priest・NPC npcCleric など）
//   見本は work/ の元絵から取る（女の子・仲間の元絵は 216×324・2×2 画素で 1 ドット。組み込んだ 64×96 の絵は縮んでくずれているので使わない）。元絵が無いときだけ、組み込んだ絵
//     prompt.txt            ChatGPT に貼る依頼文（いつもの依頼文 ＋ 添える画像の説明 ＋ プログラムの決まり）
//     1-self.png            そのキャラの確定済みの絵（立ち姿と、近い向きのコマ）。まだ無ければ work/ の元絵
//     2-hero.png            主人公の絵（拘束・主人公に向けるモーションのとき）
//     3-placement.png       ゲームと同じ置き方で、主人公とその子を並べた図（拘束のとき。マス目つき）
//     4-style.png           絵柄の見本（仲間なら今の仲間、女の子なら 4 面・5 面の子）
//   どれもドットが見えるように SCALE 倍（最近傍）で拡大する。拘束の絵が組み込み済みなら、3-placement.png がそのまま「はまり具合の確認」になる
//   ChatGPT はこちらの絵を覚えないので、絵をそろえる手がかりは、毎回添えるこの見本だけ（拘束の描き方は A：その子の絵を主人公の絵の上に重ねる）
import fs from 'node:fs';
import { EAST_DESIGNS } from '../src/data/eastGirlDesigns.js';
import { ACADEMY_DESIGNS } from '../src/data/academyGirlDesigns.js';
import { LAGOON_DESIGNS } from '../src/data/lagoonGirlDesigns.js';
import path from 'node:path';
import sharp from 'sharp';
import { B } from '../src/data/balance.js';
import { SPRITE_SOURCES, MOTIONS_BY_ID } from '../src/data/motions.js';
import { canvasSpec, FEET_LINE_PCT } from '../src/data/characterDesigns.js';
import { spriteEntry } from './sprite-prompts.mjs';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import * as S from '../src/data/spriteStyle.js';
import { legNote } from '../src/data/legSize.js';
import { bindFaceLine } from '../src/data/faceTypes.js';
import { lashLines } from '../src/data/portraitLooks.js';
import { frameAt } from '../src/ui/spriteSheet.js';
const { IDEAL_REFS, IDEAL_CHART } = S;

const SPRITES = path.join('public', 'assets', 'sprites');
const SCALE = 4;
const T = B.tile;   // { size: 64, spriteW: 64, spriteH: 96, anchorX: 32, anchorY: 96 }
const BG = { r: 40, g: 34, b: 48, alpha: 1 };
// 絵柄の見本（仲間・それ以外）
// 女の子の見本は、理想の体つきの子（src/data/spriteStyle.js の IDEAL_REFS。髪型つきのシート名）
const STYLE_REFS = { companion: ['priest', 'mage', 'monk'], girl: IDEAL_REFS.map((r) => path.basename(r.sheet, '.png')) };
// 向きの近いコマ（そのモーションを描くときに、いちばん参考になる確定済みのコマ）
const NEAR = { bind_side: ['walk_side', 'attack_side'], bind_down: ['walk_down', 'attack_down'], bind_up: ['walk_up'], attack_side: ['walk_side'], attack_down: ['walk_down'], attack_up: ['walk_up'] };
// 主人公の絵を添えるモーション（主人公が相手になるもの）と、そのときの主人公のコマ
const HERO_TAG = { bind_side: 'bound', bind_down: 'bound', bind_up: 'bound', attack_side: 'hit', attack_down: 'hit' };

const K = 216 / T.spriteW;   // 元絵（216×324）と、ゲームの 1 コマ（64×96）の比
const IDLE_H = 92;           // 組み込むとき、立ち姿の高さをこれにそろえる（build-sprite.mjs の IDLE_TARGET_H）
const workOf = (id) => path.join('work', SPRITE_SOURCES[id] ?? id);

/** 元絵の 1 コマ（マゼンタを抜いて、体のまわりで切る）：{ data, w, h } か null */
async function sourceFrame(id, tag) {
  const base = workOf(id);
  const dirs = [path.join(base, 'a'), base];
  for (const dir of dirs) for (const name of [`${tag}_1`, tag]) for (const ext of ['png', 'webp', 'jpg']) {
    const file = path.join(dir, `${name}.${ext}`);
    if (!fs.existsSync(file)) continue;
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const n = Math.max(1, Math.round(info.width / (info.height * (2 / 3))));   // 横に並んだ絵なら、いちばん左のコマ
    const fw = Math.floor(info.width / n);
    let x0 = fw, y0 = info.height, x1 = -1, y1 = -1;
    const out = Buffer.alloc(fw * info.height * 4);
    for (let y = 0; y < info.height; y++) for (let x = 0; x < fw; x++) {
      const i = (y * info.width + x) * 4;
      const o = (y * fw + x) * 4;
      const key = Math.hypot(data[i] - 255, data[i + 1], data[i + 2] - 255) < 90;
      const a = key ? 0 : data[i + 3];
      out[o] = data[i]; out[o + 1] = data[i + 1]; out[o + 2] = data[i + 2]; out[o + 3] = a;
      if (a >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    if (x1 < 0) continue;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const crop = await sharp(out, { raw: { width: fw, height: info.height, channels: 4 } }).extract({ left: x0, top: y0, width: w, height: h }).raw().toBuffer();
    return { data: crop, w, h, src: file };
  }
  return null;
}

/** そのキャラの並んだ絵（髪型があれば 1 つ目）：{ file, json } か null */
function sheetOf(id) {
  const names = fs.existsSync(SPRITES) ? fs.readdirSync(SPRITES) : [];
  const pick = [...(id.includes('.') ? [`${id}.png`] : []), `${id}.a.png`, ...names.filter((n) => n.startsWith(`${id}.`) && n.endsWith('.png') && n.split('.').length === 3), `${id}.png`].find((n) => names.includes(n));
  if (!pick) return null;
  const json = JSON.parse(fs.readFileSync(path.join(SPRITES, pick.replace(/\.png$/, '.json')), 'utf8'));
  return { file: path.join(SPRITES, pick), json };
}

/** 並んだ絵から 1 コマ（{ data, w, h } の RGBA） */
async function frameOf(sheet, tag, k = 0) {
  const t = sheet?.json.tags?.[tag];
  if (!t) return null;
  const i = Math.min(t.to, t.from + k);
  const { frameW: w, frameH: h } = sheet.json;
  const [left, top] = frameAt({ meta: sheet.json }, i);   // 段に分けたシートもある
  const data = await sharp(sheet.file).extract({ left, top, width: w, height: h }).ensureAlpha().raw().toBuffer();
  return { data, w, h };
}

/** 見本の 1 コマ：元絵があれば元絵、無ければ組み込んだ絵 */
async function refFrame(id, sheet, tag) {
  return (await sourceFrame(id, tag)) ?? (sheet ? await frameOf(sheet, tag) : null);
}

/**
 * 立ち姿と同じ組（同じフォルダ）の絵だけを使う（2026-12-23）：work/<ID>/ に、前の世代の小さい絵が残っていると、新しい立ち姿の倍率で縮めてしまい、
 *   主人公が 1/3 の大きさで見本に入っていた（bound）。「ドットの大きさを同じに」の指示とも食い違う
 */
export const sameSet = (f, idle) => (f?.src && idle?.src && path.dirname(f.src) !== path.dirname(idle.src) ? null : f);

/** 大きさをそろえる：立ち姿の高さが IDLE_H × k になるように（最近傍） */
async function fitFrame(f, idleH, k) {
  if (!f || !idleH) return f;
  const s = (IDLE_H * k) / idleH;
  const w = Math.max(1, Math.round(f.w * s)), h = Math.max(1, Math.round(f.h * s));
  return { data: await sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).resize(w, h, { kernel: 'nearest', fit: 'fill' }).raw().toBuffer(), w, h };
}

const flop = async (f) => (f ? { ...f, data: await sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).flop().raw().toBuffer() } : null);
const png = (f) => sharp(f.data, { raw: { width: f.w, height: f.h, channels: 4 } }).png().toBuffer();

/**
 * 見本の拡大の倍率（整数。ドットの形を崩さない）：立ち姿が、どの子も、ほぼ同じ高さに写るように（2026-12-23）
 *   前は、その子が 4 倍・主人公が 2 倍で書き出されることがあり、「大きさを比べる見本」どうしの大きさが、食い違っていた
 */
export const rowScale = (idle) => Math.max(1, Math.round((IDLE_H * K * 2) / (idle?.h || IDLE_H * K)));

/** コマを横に並べて、拡大して書く */
async function writeRow(file, frames, gap = 8, scale = SCALE) {
  frames = frames.filter(Boolean);
  if (!frames.length) return false;
  const w = frames.reduce((a, f) => a + f.w + gap, gap);
  const h = Math.max(...frames.map((f) => f.h)) + gap * 2;
  let x = gap;
  const layers = [];
  for (const f of frames) { layers.push({ input: await png(f), left: x, top: gap + (h - gap * 2 - f.h) }); x += f.w + gap; }
  const img = await sharp({ create: { width: w, height: h, channels: 4, background: BG } }).composite(layers).png().toBuffer();
  await sharp(img).resize(w * scale, h * scale, { kernel: 'nearest' }).png().toFile(file);
  return true;
}

/** マス目の線（SVG） */
function gridSvg(w, h, x0, y0) {
  const lines = [];
  for (let x = x0 % T.size; x <= w; x += T.size) lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1"/>`);
  for (let y = y0 % T.size; y <= h; y += T.size) lines.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1"/>`);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${lines.join('')}</svg>`);
}

/**
 * ゲームと同じ置き方：主人公はマスの真ん中に足もと（anchor）。横の拘束は、その子が左隣のマスから右を向いて。正面の拘束は、その子が 1 つ上（奥）のマスから下を向いて、主人公の後ろに
 */
async function writePlacement(file, motionId, hero, girl) {
  const side = motionId.endsWith('side');
  const up = motionId === 'bind_up';
  const tile = Math.round(T.size * K);
  const pull = (B.render.bindPull?.[motionId] ?? 0) * tile;   // ゲームは、拘束の絵を相手のほうへこれだけ寄せて描く（ui/spriteActor.js）
  const tallest = Math.max(hero?.h ?? 0, girl?.h ?? 0);
  const w = side ? tile * 3 : tile * 2;
  const h = tallest + (side ? 0 : tile) + 40;
  const heroTile = side ? { x: tile * 1.5, y: h - 20 } : { x: tile, y: up ? h - 20 - tile : h - 20 };   // 足もと（画素）
  const girlFeet = side ? { x: heroTile.x - tile + pull, y: heroTile.y } : { x: heroTile.x, y: up ? heroTile.y + tile - pull : heroTile.y - tile + pull };
  const at = (f, feet) => ({ left: Math.round(feet.x - f.w / 2), top: Math.round(feet.y - f.h) });   // 体の真ん中・足の裏
  const grid = [];
  for (let x = (heroTile.x - tile / 2) % tile; x <= w; x += tile) grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2"/>`);
  for (let y = heroTile.y % tile; y <= h; y += tile) grid.push(`<line x1="0" y1="${y}" x2="${w}" y2="${y}" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2"/>`);
  const layers = [{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${grid.join('')}</svg>`), left: 0, top: 0 }];
  // 重ね順（ゲームと同じ）：横・手前からは、この子が相手の上に重なる。奥からは、相手の後ろ
  const order = motionId === 'bind_down' ? [[girl, girlFeet], [hero, heroTile]] : [[hero, heroTile], [girl, girlFeet]];
  for (const [f, feet] of order) if (f) layers.push({ input: await png(f), ...at(f, feet) });
  await sharp({ create: { width: w, height: h, channels: 4, background: BG } }).composite(layers).png().toFile(file);
}

/** 拘束のモーション（参考パックの依頼文を、ここで作る） */
export const isBindPack = (mid) => mid.startsWith('bind_') || mid === 'bound';

/**
 * その子のつかまえ方の部位（2026-12-12：チャームポイント＝敵の attr を先に見る。無い（全身）ときだけ拘束技の部位。堕ちた仲間は決め打ち）
 */
const FALLEN_CHARM = { fallenPriest: 'bust', fallenMage: 'foot', fallenMonk: 'bust' };
export function bindPartOf(id) {
  const isPart = (a) => a && a !== 'all' && S.BIND_PLAIN_POSES[a];
  const eAttr = ENEMIES_BY_ID[id]?.attr ?? EAST_DESIGNS[id]?.attr ?? ACADEMY_DESIGNS[id]?.attr ?? LAGOON_DESIGNS[id]?.attr, sAttr = SKILL_DEFS[ENEMIES_BY_ID[id]?.bindSkills?.[0]]?.attr;
  return FALLEN_CHARM[id] ?? (isPart(eAttr) ? eAttr : isPart(sAttr) ? sAttr : 'all');
}

/**
 * 拘束の依頼文（2026-12-18 作り直し）：性的な言葉を使わない。体の見た目は文で書かず、添付の 1-self.png に合わせてもらう。
 *   2 コマの差は、息づかいくらいの小さな動き（BIND_MOTION_RULE）
 */
export function bindPrompt(id, motionId) {
  const entry = spriteEntry(id);
  const kind = entry?.kind ?? 'girl';
  const m = MOTIONS_BY_ID[motionId];
  if (!m) throw new Error(`モーションがありません：${motionId}`);
  const spec = canvasSpec(m.draw);
  const bound = motionId === 'bound';
  const part = bindPartOf(id);
  const poses = bound ? m.poses : S.BIND_PLAIN_POSES[part][motionId];
  const dir = bound ? '正面（こちら向き）' : { bind_side: part === 'hip' ? '真横。右の相手に背を向けるので、体は左向き（下のポーズのとおり）' : '右向き（真横）', bind_down: '正面（こちら向き）', bind_up: part === 'hip' ? '正面（こちら向き。下のポーズのとおり）' : '背面（後ろ姿）' }[motionId];
  const L = ['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- オリジナルキャラクター。既存の作品のキャラクターに似せない。',
    '- 添付の 1-self.png のキャラクターとまったく同じ人物で描く（顔・髪型・服・配色・頭身・体つき・ドットの粗さを変えない）。服は 1-self.png のとおり、きちんと着たまま。',
    kind === 'man' ? '- 成人の男性として描く。' : '- 大人の女性（成人）として描く。子どもに見せない。',
    '', '【場面】',
    bound ? '- 相手につかまって、身動きがとれずにいる姿。'
      : '- このキャラが、隣のマスの相手（主人公）をつかまえて、離さないでいる場面。動きの少ない、静かなポーズ。相手は描かない（ゲームが、相手の絵に重ねて描く）。',
    '', '【背景】', ...S.STYLE_BACKGROUND,
    '', '【絵柄】', ...S.STYLE_PIXEL.filter((x) => !x.startsWith('- 目は')), '- 目の描き方・表情のくせは、1-self.png のとおり。', ...lashLines(id),
    ...(['girl', 'companion', 'fallen'].includes(kind) ? ['- 髪の色:', ...S.HAIR_KEY] : []),
    '- 顔・首・胴・脚を縦に引きのばさない（1-self.png の立ち姿と同じ比率・同じ大きさ）。',
    '', '【レイアウト】', ...spec.lines];
  if (m.draw === 1) L.push(`- キャラは1体だけ。左右の中央に置く。立った場合の身長が画像の高さの${spec.heightPct}%になる大きさ。`, `- 足元は、画像の下端から${FEET_LINE_PCT}%の高さ。キャラは画像の端に触れない。`);
  else L.push(`- 同じキャラ1体を、${m.draw}回、横一列に等間隔で並べる（左から順）。身長は画像の高さの${spec.heightPct}%。`,
    `- 足元は全コマ、画像の下端から${FEET_LINE_PCT}%の高さの同じ水平線上にそろえる。`,
    '- コマとコマの間に、キャラの幅の半分以上の余白を空ける。キャラは画像の端に触れない。');
  L.push('', '【ポーズ】', `- 向き: ${dir}。`);
  if (m.draw === 1) L.push(`- ${poses[0]}`);
  else poses.slice(0, m.draw).forEach((p, i) => L.push(`  ${i + 1}コマ目: ${p}`));
  if (motionId === 'bind_side' && kind !== 'man') L.push(legNote('1-self.png'));
  L.push(...(bound ? [S.BOUND_RULE] : S.BIND_MOTION_RULE));
  L.push(bound ? '- 表情: 困った顔。頬の赤みは描かない。眉は困り眉（眉尻を下げる）。' : bindFaceLine(id) ?? S.BIND_FACE, S.EFFECT_NOTE);
  return S.noBlush(L.join('\n'));
}

/** まだ絵が無いキャラ：work/ の元絵（参考画像）を探す */
function sourceImages(workDir) {
  if (!fs.existsSync(workDir)) return [];
  return fs.readdirSync(workDir).filter((n) => /^(ref|reference|source|元|参考).*\.(png|jpe?g|webp)$/i.test(n) || /^idle\.(png|jpe?g|webp)$/i.test(n)).map((n) => path.join(workDir, n));
}

/** 1 枚のシート（髪型ちがい など）の見本だけを書く：立ち姿と、頼むコマに近い向き（tools/bind-docs.mjs） */
export async function writeSheetRow(file, sheetId, tags) {
  const sheet = sheetOf(sheetId);
  const idle = sheet && await frameOf(sheet, 'idle');
  if (!idle) return false;
  return writeRow(file, [idle, ...(await Promise.all(tags.map((t) => frameOf(sheet, t))))], 16, rowScale(idle));
}

/**
 * 参考パックを作る
 * @param {{ id: string, motionId: string, workDir: string, prompt: string, companion: boolean, target?: string }} o
 *   target：拘束の相手（既定 hero。仲間 priest・NPC npcCleric など）
 */
export async function buildPack({ id, motionId, workDir, prompt, companion, target = 'hero' }) {
  if (isBindPack(motionId)) prompt = bindPrompt(id, motionId);   // 2026-12-18：拘束は、性的な言葉を使わない依頼文に
  const out = path.join(workDir, 'pack', target === 'hero' ? motionId : `${motionId}-${target}`);
  fs.mkdirSync(out, { recursive: true });
  for (const n of fs.readdirSync(out)) fs.rmSync(path.join(out, n));
  const attach = [];
  const self = sheetOf(id);
  const near = NEAR[motionId] ?? [];
  const who = target === 'hero' ? '主人公' : '相手';
  // 1. そのキャラ（元絵。2×2 画素で 1 ドットなので、2 倍で見せる）
  const selfIdle = await refFrame(id, self, 'idle');
  const now = sameSet(await sourceFrame(id, motionId), selfIdle);   // いまの同じモーション（あれば）
  if (selfIdle) {
    const frames = [selfIdle, ...(await Promise.all(near.map((t) => refFrame(id, self, t)))), now];
    if (await writeRow(path.join(out, '1-self.png'), frames, 16, rowScale(selfIdle))) attach.push(['1-self.png', `このキャラの確定済みのドット絵（左から 立ち姿${near.length ? '・近い向きのコマ' : ''}${frames.at(-1) ? '・いまの同じモーション' : ''}）。顔・髪・服・配色・ドットの大きさを、これとまったく同じに`]);
  } else {
    for (const [i, f] of sourceImages(workDir).entries()) { const n = `1-source-${i + 1}${path.extname(f)}`; fs.copyFileSync(f, path.join(out, n)); attach.push([n, 'このキャラの元絵（参考画像）']); }
  }
  // 2・3. 相手（拘束の相手：主人公・仲間・NPC）
  const tag = HERO_TAG[motionId];
  const tSheet = sheetOf(target);
  const tIdle = tag ? await refFrame(target, tSheet, 'idle') : null;
  if (tag && tIdle) {
    // その姿の絵がまだ無ければ、ゲームで代わりに出る姿（app/wire/skillFx.js の ANIM_FALLBACK と同じ順）
    let tFrame = tIdle, shown = 'idle';
    for (const t of [tag, 'beg', 'hit']) { const f = sameSet(await refFrame(target, tSheet, t), tIdle); if (f) { tFrame = f; shown = t; break; } }
    await writeRow(path.join(out, '2-target.png'), [tIdle, tFrame], 8, rowScale(tIdle));
    attach.push(['2-target.png', `${who}のドット絵（立ち姿と、このとき${who}が見せるコマ「${shown}」）。${who}は描かない。大きさを比べるための見本`]);
    if (motionId.startsWith('bind_')) {
      // 大きさは、組み込むときと同じ決まり（立ち姿の高さを IDLE_H に）で、元絵の大きさ（× K）にそろえる
      const girl0 = now ?? (await refFrame(id, self, { bind_side: 'walk_side', bind_up: 'walk_up' }[motionId] ?? 'walk_down')) ?? selfIdle;
      const girl = await fitFrame(girl0, selfIdle?.h, K);
      const body = await fitFrame(tFrame, tIdle.h, K);
      await writePlacement(path.join(out, '3-placement.png'), motionId, body, girl);
      attach.push(['3-placement.png', {
        bind_side: `ゲームでの置き方（マス目つき）：左がこのキャラ、右が${who}。この位置（${who}に半マスほど寄った所）で、${who}を抱き寄せる。このキャラは${who}の手前に重なって描かれる。体が${who}に触れる位置と、二人の大きさの比を、この図に合わせる`,
        bind_down: `ゲームでの置き方（マス目つき）：奥がこのキャラ、手前が${who}。このキャラは${who}の後ろに描かれる（${who}に隠れる所は見えない）。${who}の肩の上から顔・腕が見えるように`,
        bind_up: `ゲームでの置き方（マス目つき）：手前がこのキャラ（背中を見せる）、奥が${who}。このキャラは${who}の手前に重なって描かれる。${who}の顔が、このキャラの肩の上に見えるように`
      }[motionId] ?? '']);
    }
  }
  // 4. 絵柄の見本（元絵）
  const refIds = (companion ? STYLE_REFS.companion : STYLE_REFS.girl).filter((r) => r.split('.')[0] !== id);
  const styleFrames = await Promise.all(refIds.map((r) => refFrame(r.split('.')[0], sheetOf(r), 'idle')));
  if (await writeRow(path.join(out, '4-style.png'), styleFrames, 16, rowScale(styleFrames.find(Boolean)))) {
    attach.push(['4-style.png', companion ? '絵柄の見本（今の仲間）。頭身・体つき・線の太さ・塗りの段数・ドットの大きさをそろえる' : `絵柄の見本（理想の体つきの女の子：${IDEAL_REFS.map((r) => r.name).join('・')}。リポジトリの ${IDEAL_CHART} にも、頭・あご・くびれ・ひざ・足の裏の線つきで置いてある）。頭身・顔の大きさ・体つき・線の太さ・塗りの段数・ドットの大きさをそろえる（服・髪・顔はまねしない）`]);
  }
  const rules = [
    '■ プログラムの決まり（ずれると、ゲームの中でずれて見えます）',
    '・ドットの大きさ・頭身は、1-self.png・4-style.png とまったく同じに（ぼかし・なめらかな線・グラデーションは使わない）',
    '・足の裏は、どのコマも同じ高さ（立ち姿と同じ、画像の下のほうの同じ線）にそろえる',
    motionId.startsWith('bind_')
      ? `・相手との距離・重なり方は、3-placement.png のとおり（マス目 1 つ分は、立ち姿の高さのおよそ ${Math.round((T.size / IDLE_H) * 100) / 100} 倍）`
      : `・隣のマスの子は、立ち姿の高さのおよそ ${Math.round((T.size / IDLE_H) * 100) / 100} 倍ぶん離れて立っている（3-placement.png のマス目 1 つ分）`,
    '・背景は単色のマゼンタ（#ff00ff）。影・床・文字は描かない',
    ...(motionId.startsWith('bind_') ? [`・このキャラだけを描く（${who}は描かない。ゲームで、${who}の絵に重ねる）`, `・3-placement.png の位置に立って、${who}に体を寄せる（ゲームが、この子の絵を${who}のほうへ寄せて描く）`] : [])
  ];
  const text = [
    prompt.trim(),
    '',
    '■ 添付する画像（この順に、すべて添付してください）',
    ...attach.map(([n, d], i) => `${i + 1}. ${n}：${d}`),
    '',
    ...rules
  ].join('\n');
  fs.writeFileSync(path.join(out, 'prompt.txt'), text, 'utf8');
  return { out, attach: attach.map(([n]) => n) };
}
