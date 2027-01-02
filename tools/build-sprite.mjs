// File: tools/build-sprite.mjs
// 使い方:
//   npm run sprite -- list kitten              必要なファイルと、置いてあるかどうかを表示
//   npm run sprite -- prompt kitten walk_side  ChatGPT に貼る依頼文を表示
//   npm run sprite -- pack kitten bind_side    参考パック（依頼文 ＋ 添える見本の画像）を work/kitten/pack/bind_side/ に作る（tools/sprite-pack.mjs）
//   npm run sprite -- build kitten             work/kitten/ の画像から public/assets/sprites/kitten.png と kitten.json を作る
//   npm run sprite -- build hero a --drawn     立体から書き出したシート（docs/hero-3d.md）を、元の絵だけのシートに戻す。付けなければ、上書きしない
//   npm run sprite -- watch kitten             work/kitten/ を監視し、画像を入れるたびに自動で作り直す
//   髪型ごとの絵（作り直しの女の子）: work/<キャラID>/<髪型ID>/ に置くと、髪型ごとに
//   public/assets/sprites/<キャラID>.<髪型ID>.png / .json を作る（例: thiefChan.straight.png）
// 背景は単色マゼンタ（#ff00ff）。透過PNGならそのまま使う。
// 1コマ 64×96 ちょうどで描かれた絵（idle.png が 64×96）は、縮小せずにそのまま並べる（緑の髪の子は、体の大きさをほかの子とそろえる。fitFinalFrames）。
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MOTIONS_BY_ID, motionsFor, MORE_SHEETS, POSE_SHEETS, SPRITE_SOURCES } from '../src/data/motions.js';
import { DESIGNS, SOURCE_FRAME, canvasSpec, FEET_LINE_PCT } from '../src/data/characterDesigns.js';
import { COMPANION_DESIGNS } from '../src/data/companionDesigns.js';
import { spritePrompt, spriteEntry, saveDir, backIdle, allSpriteIds } from './sprite-prompts.mjs';
import { BACK_IDLE_WALK_DOWN, HALF_FLOP, POSED_IDLE } from '../src/data/portraitLooks.js';
import { buildPack, bindPrompt, isBindPack } from './sprite-pack.mjs';
import { diagPrompt } from './walk8-docs.mjs';
import { isDiagMotion } from '../src/data/spriteStyle.js';
import { fromModel, writeEyes } from './sprite-eyes.mjs';
import { writeWalk } from './sprite-walk.mjs';
import { writeStand } from './sprite-stand.mjs';
import { writeHeadFit } from './sprite-head-fit.mjs';
import { ORNAMENT_TOP, HEAD_COVER } from '../src/data/spriteBody.js';
import { CLOTH_FILL, CLOTH_LOOSE, KEY_PAINT, LACE_IDS, TALL_PRONE, SPRITE_WIDEN } from '../src/data/spriteStyle.js';
import { FIT_DOT, despillEdge, enlarge, flopLegs, fillCloth, fillHoles, fillKeyPaint, dropHalo, dropStain, findHoles, fitScales, isHairKey, keyBackground, measureFinal, unmixRim } from './sprite-fit.mjs';

// ゲームの中の大きさ（ワールドの単位）。シートは、これを RES 倍した大きさで出す（2026-12-07）
//   元絵（216×324 前後）を 64×96 まで縮めるとドット絵が潰れるため、細かいまま残し、ゲームが描くときに 64×96 の枠へ縮める。
//   JSON の scale = RES（ゲームは frameW / scale で描く）。64×96 で描いた絵（主人公・NPC）は RES = 1 のまま
const BASE_W = 64;
const BASE_H = 96;
const BASE_IDLE_H = 92;   // idle の高さ。手を上げるポーズでも収まるよう、少し余白を残す
const BASE_IDLE_W = 60;
const HI_RES = Number(process.env.SPRITE_RES ?? 2);   // 1 画素で描かれた元絵の倍率（idle 184 画素）。0：元の絵の画素のまま（縮めない。試し用）
let RES = 1;
let FRAME_W = BASE_W;
let FRAME_H = BASE_H;
let FEET_TARGET = (FRAME_W - 1) / 2;   // 足元の中心を合わせるx座標
let IDLE_TARGET_H = BASE_IDLE_H;
let IDLE_MAX_W = BASE_IDLE_W;
let SX = 1;               // 横だけ広げる倍率（src/data/spriteStyle.js の SPRITE_WIDEN・scale.json の widen。2026-12-18）
let DOT = 1;              // 元絵の 1 ドットの画素数（2 なら、ちょうど 1/2 に最近傍で縮めてドットを崩さない）
let BODY_FRAME_H = BASE_H;   // 体が入る高さ（耳・羽の余白を除く。2026-12-08）
function setRes(r) {
  RES = r;
  FRAME_W = Math.round(BASE_W * r);
  FRAME_H = Math.round(BASE_H * r);
  BODY_FRAME_H = FRAME_H;
  FEET_TARGET = (FRAME_W - 1) / 2;
  IDLE_TARGET_H = BASE_IDLE_H * r;
  IDLE_MAX_W = BASE_IDLE_W * r;
}
// 耳・角・羽の余白（2026-12-08）：体の大きさは変えずに、コマを上・横へ広げる。ゲームは足元を基準に描くので、体の大きさはほかの子とそろう
const ROOM_MAX_H = 1.35;
const ROOM_MAX_W = 1.8;   // 2026-12-18：1.6 → 1.8（尾の口のサキュバスの、のばしたしっぽが切れていた）
function setRoom(needW, needH) {   // needW：足元の中心から左右の遠いほうまでの幅の 2 倍
  const w = Math.min(Math.round(BASE_W * RES * ROOM_MAX_W), Math.max(FRAME_W, Math.ceil(needW / 2) * 2 + 4));
  const h = Math.min(Math.round(BASE_H * RES * ROOM_MAX_H), Math.max(FRAME_H, Math.ceil(needH) + 2));
  FRAME_W = w;
  FRAME_H = h;
  FEET_TARGET = (FRAME_W - 1) / 2;
}

// 体の高さ（足元から頭のてっぺんまで）：髪は緑の目印の色で描くので、緑のいちばん上の行を頭のてっぺんとみなす。
// 耳・角・羽・カチューシャ・浮いた輪は緑でないので数えない。緑が無い子は data/spriteBody.js の ORNAMENT_TOP、無ければ絵全体
function bodyHeightOf(frame, id) {
  const orn = ORNAMENT_TOP[id];
  if (orn !== undefined) return { h: frame.height * (1 - orn), top: orn, by: 'ORNAMENT_TOP' };   // 髪を緑で描かない子（2026-12-23）：緑を探さない（行商ちゃんは、緑の目を髪とまちがえて、体が 1.4 倍に組み込まれていた）
  const { buf, width, height } = frame;
  const rows = new Uint32Array(height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (buf[i + 3] > 0 && isHairKey(buf[i], buf[i + 1], buf[i + 2])) rows[y] += 1;
    }
  }
  // 耳の中の緑の点などに引っかからないよう、その行から下の数行に、まとまった緑があるところを頭のてっぺんとする
  const span = Math.max(3, Math.round(height * 0.02));
  const need = Math.max(8, Math.round(width * 0.08));
  for (let y = 0; y < height; y++) {
    if (!rows[y]) continue;
    let sum = 0;
    for (let k = 0; k < span && y + k < height; k++) sum += rows[y + k];
    if (sum >= need) {
      // 帽子で髪が隠れる子などで、とても下に見つかったときは信じない（絵全体を使う）
      if (y / height > 0.35) return { h: height, top: 0, by: '絵全体（緑の髪が低すぎる）' };
      const cover = HEAD_COVER[id] ?? 0;   // 帽子・ヴェールの下に隠れた頭のぶん
      const h = Math.min(height, (height - y) / (1 - cover));
      return { h, top: 1 - h / height, by: cover ? '緑の髪＋帽子・ヴェールの下の頭（HEAD_COVER）' : '緑の髪' };
    }
  }
  return { h: height, top: 0, by: '絵全体' };
}
/**
 * 縦に伸びた絵を、idle の比率に戻す（2026-12-18）：ChatGPT が顔・体を縦長に描くことがある（ねこみみメイド など）。
 *   比率＝体の高さ（緑の髪のてっぺん〜足の裏）÷ 頭の幅（髪のてっぺんから、体の高さの 15% までの帯の、緑の髪の幅。10% だと首をかしげたコマで狂う）。
 *   ねこみみメイドの今の絵で測ると、正面のコマは idle の 1.02 倍まで、横は 1.14 倍まで（横顔は頭の幅がせまい）。
 *   idle より STRETCH_TRIGGER 倍（横・背面は STRETCH_TRIGGER_SIDE 倍）以上縦長のコマだけ、縦だけを縮めて idle の比率（横・背面は少しゆるく）に戻す。縮めるのは STRETCH_FLOOR 倍まで
 *   自動で直すのは TALL_PRONE（src/data/spriteStyle.js）の子と、scale.json に "squash": "auto" と書いた子。
 *   手で決めるときは scale.json に "squash": { "walk_side": 0.9 }（idle も書ける）
 */
const STRETCH_TRIGGER = 1.08;
const STRETCH_TRIGGER_SIDE = 1.16;
const STRETCH_FLOOR = 0.8;
export function headRatio(frame) {
  const { buf, width, height } = frame;
  const rows = new Uint32Array(height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    if (buf[i + 3] > 0 && isHairKey(buf[i], buf[i + 1], buf[i + 2])) rows[y] += 1;
  }
  const span = Math.max(3, Math.round(height * 0.02));
  const need = Math.max(8, Math.round(width * 0.08));
  let top = -1;
  for (let y = 0; y < height && top < 0; y++) {
    if (!rows[y]) continue;
    let sum = 0;
    for (let k = 0; k < span && y + k < height; k++) sum += rows[y + k];
    if (sum >= need) top = y;
  }
  if (top < 0 || top / height > 0.35) return null;
  const bodyH = height - top;
  const band = top + Math.max(4, Math.round(bodyH * 0.15));
  let x0 = width, x1 = -1;
  for (let y = top; y < Math.min(height, band); y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    if (buf[i + 3] > 0 && isHairKey(buf[i], buf[i + 1], buf[i + 2])) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  }
  return x1 >= x0 ? bodyH / (x1 - x0 + 1) : null;
}
const MAX_COLORS = 24;
const ALPHA_CUT = 128;      // 縮小後の半透明をはっきり分ける境目
const FEET_ROWS_RATIO = 0.1;
const COLUMN_MIN_PIXELS = 3;   // コマの切り分けで、ノイズとみなす縦の画素数
const GROUP_MIN_WIDTH = 8;
const SIZE_CHECK_MOTIONS = ['walk_down', 'walk_up', 'walk_side', 'walk_diag_down', 'walk_diag_up'];   // idle と同じ高さになるはずのモーション
// 描いた絵の中のキャラの大きさは、モーションごとに違うことがある。
// 次のモーションは、描いたコマの高さの平均が idle と同じになるよう、縮尺を自動で決める。
// しゃがみ・倒れ・拘束・攻撃（武器で高さが変わる）は対象外。scale.json で手動調整する
const AUTO_NORMALIZE = new Set([
  'walk_down', 'walk_up', 'walk_side', 'walk_diag_down', 'walk_diag_up', 'hit', 'guard',
  'attack_down', 'attack_side', 'cast', 'flee',
  'skill_blowKiss', 'skill_pinkBreath', 'skill_sexyPose', 'panic', 'trance',
  'charm', 'bind_down', 'bind_side', 'stand_dirs'
]);
// コマごとに idle の高さへ合わせるモーション（立ったままのポーズ）
const PER_FRAME_NORMALIZE = new Set(['skill_blowKiss', 'skill_pinkBreath', 'skill_sexyPose']);
const PER_FRAME_RANGE = [0.8, 1.4];
/** シートに入れたコマに、名前（タグ）をつける。split のあるもの（立ち姿の追加）は、1 コマずつ別の名前に。made：描いた絵の印（tools/sprite-stand.mjs が、作った絵で上書きしない） */
function putTags(tags, m, from, count) {
  if (m.split) m.split.forEach((tag, i) => { tags[tag] = { from: from + i, to: from + i, fps: m.fps, loop: m.loop, made: true }; });
  else tags[m.id] = { from, to: from + count - 1, fps: m.fps, loop: m.loop };
}
const SIZE_TOLERANCE = 0.15;   // idle との高さの差がこの割合を超えたら警告
const IMAGE_EXTS = ['png', 'webp', 'jpg', 'jpeg'];
const COMMANDS = ['list', 'prompt', 'build', 'watch', 'pack', 'packs'];

const args = process.argv.slice(2).filter((a) => a !== '--drawn');
const DRAWN = process.argv.includes('--drawn');   // 立体から書き出したシートを、元の絵だけのシートに戻す（docs/hero-3d.md）
const command = COMMANDS.includes(args[0]) ? args.shift() : 'build';
const [characterId, motionArg] = args;

/** 出力先。ふだんは public/assets/sprites。環境変数 SPRITE_OUT で、別の場所に試し作りができる（2026-12-24） */
const OUT_DIR = process.env.SPRITE_OUT || path.join('public', 'assets', 'sprites');
const workDir = (id) => path.join('work', SPRITE_SOURCES[id] ?? id);   // 置き場所が別のキャラ（冒険者など）

let buildingOut = null;   // いま作っているシート（<ID>.<髪型>）
let buildingId = null;   // いま作っているキャラ（buildOne が決める）
function getMotion(motionId) {
  const m = MOTIONS_BY_ID[motionId];
  if (!m) throw new Error(`未定義のモーションです: ${motionId}（src/data/motions.js を確認してください）`);
  // 2026-12-09：待機が後ろ向きの子（お尻がチャームポイント）は、歩き（正面）に待機の絵を混ぜない（描いた 1 コマと、その左右反転で歩く）
  if (motionId === 'walk_down' && buildingId && (backIdle(buildingId) || POSED_IDLE.has(buildingId) || POSED_IDLE.has(buildingOut))) return { ...m, layout: BACK_IDLE_WALK_DOWN };
  return m;
}

/** 絵の置き場所。fixed/ に同じ名前の絵があれば、そちら（元の絵は残したまま、傷だけを直した絵。2026-12-28） */
function findImage(dir, base) {
  const fixed = path.join(dir, 'fixed', `${base}.png`);
  if (fs.existsSync(fixed)) return fixed;
  for (const ext of IMAGE_EXTS) {
    const file = path.join(dir, `${base}.${ext}`);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

function readJson(file) {
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    console.warn(`${file} を読めませんでした: ${error.message}`);
    return {};
  }
}

function cutAlpha(data) {
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] >= ALPHA_CUT ? 255 : 0;
}

// ---- 画像の読み込み ----
const mend = { rim: 0, filled: 0, kept: 0 };   // 直した画素の数（buildOne が最後に知らせる）
// 透過がなければ、マゼンタを背景として透過にする
async function readKeyed(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) clear += 1;
  const hadAlpha = clear > width * height * 0.01;
  let rgb = null;
  if (!hadAlpha) {
    const f = { data, w: width, h: height };
    const lace = LACE_IDS.has(buildingId);
    const kept = keyBackground(f, { lace });
    if (height > BASE_H) {
      // 2026-12-24：背景を抜いた傷を直す。大きさを測るところは、直す前の絵のまま（前と同じ縮尺になる）。描くときだけ、直した色（rgb）を使う
      const cloth = CLOTH_FILL[buildingId]?.[path.basename(file).split('.')[0]];
      const c = { data: Buffer.from(data), w: width, h: height };
      // 穴かすき間かは、ふちの混ざりを抜いた絵で見分ける（混ざったままだと、黒い輪郭が紫に見えて、すき間を服の穴とまちがえる）。埋める色は、もとの絵から
      const look = { ...c, data: Buffer.from(c.data) };
      dropHalo(look);
      unmixRim(look);
      const k = (height / 110) ** 2;
      const filled = (cloth ? fillCloth(c, cloth) : 0) + (lace ? 0 : fillHoles(c, k, findHoles(look, Math.round(Math.sqrt(k))), CLOTH_LOOSE.has(buildingId)))
        + (KEY_PAINT[buildingId] ? fillKeyPaint(c, KEY_PAINT[buildingId], Math.max(1, Math.round(width / height / (SOURCE_FRAME.w / SOURCE_FRAME.h))), Math.round(Math.sqrt(k))) : 0);   // 瞳・服の紫が、背景と同じ色の子（2026-12-26）
      const rim = (lace ? 0 : dropHalo(c) + dropStain(c)) + unmixRim(c);
      if (filled) for (let i = 3; i < data.length; i += 4) if (data[i] === 0 && c.data[i] > 0) c.data.copy(data, i - 3, i - 3, i + 1);
      rgb = c.data;
      mend.rim += rim; mend.filled += filled; mend.kept += kept;
    }
  }
  return { data, width, height, hadAlpha, rgb };
}

// 列 x0〜x1 の中のキャラの外接矩形で切り出す。何もなければ null
function cropBox(raw, x0, x1) {
  const { data, width, height } = raw;
  let minX = x1 + 1;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = x0; x <= x1; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const cut = (from) => {
    const out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      const src = ((minY + y) * width + minX) * 4;
      from.copy(out, y * w * 4, src, src + w * 4);
    }
    return out;
  };
  const buf = cut(data);
  const clean = raw.rgb ? cut(raw.rgb) : null;   // ふちのマゼンタを抜いた色
  if (clean) for (let i = 3; i < buf.length; i += 4) clean[i] = Math.min(clean[i], buf[i]);   // どちらかで透明なら、透明（離れた効果を消した所・ふちの外の桃色）
  return { buf, clean, width: w, height: h };
}

/** 切り出したコマを、左右反転する */
function flopRaw(f) {
  const turn = (from) => {
    if (!from) return from;
    const out = Buffer.alloc(from.length);
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) from.copy(out, (y * f.width + f.width - 1 - x) * 4, (y * f.width + x) * 4, (y * f.width + x) * 4 + 4);
    return out;
  };
  return { ...f, buf: turn(f.buf), clean: turn(f.clean) };
}

/**
 * scale.json のほうが、絵より古いとき：前の絵のために書いた直しなので、知らせる（2026-12-28。盗賊ちゃんの攻撃が、前の絵の縮尺で小さくなっていた）
 *   scale.json に書けるもの
 *     { "walk_side": 1.05 }                         そのモーションの大きさ
 *     { "frames": { "skill_tell": [0.82, 1] } }     描いたコマごとの大きさ（ほかの直しに、さらに掛ける。npm run check:heads -- <ID> --write が書く）
 *     { "frames": { "stand_dirs_4": [1.05] } }     番号の付いた画像（1 コマだけの差し替え）の大きさ
 *     { "pick": { "stand_dirs": ["2", "3", "4", "walk_up:1"] } }   コマの入れ替え。"~2" は左右反転・"walk_up:1" はほかのモーションのコマ
 *     { "keep": ["skill_signature"] }               体から離れた小さな物（投げたコインなど）を消さない
 *     { "widen": 1.05 }・{ "squash": … }            横に広げる・縦に縮める
 */
function warnOldScale(dir, cfg) {
  const at = fs.existsSync(path.join(dir, 'scale.json')) ? fs.statSync(path.join(dir, 'scale.json')).mtimeMs : 0;
  if (!at) return;
  const mids = new Set([...Object.keys(cfg).filter((k) => MOTIONS_BY_ID[k]), ...Object.keys(cfg.frames ?? {}), ...Object.keys(cfg.pick ?? {})]);
  const old = [...mids].filter((mid) => { const file = path.join(dir, `${mid}.png`); return fs.existsSync(file) && fs.statSync(file).mtimeMs > at; });
  if (old.length) console.warn(`  注意: ${dir}/scale.json は、絵より古いです（${old.join('・')}）。前の絵のための直しなら、消してください`);
}

// 縦に何もない隙間で区切って、コマの範囲を求める
function columnGroups(raw) {
  const { data, width, height } = raw;
  const counts = new Uint32Array(width);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 0) counts[x] += 1;
    }
  }
  const minGap = Math.max(6, Math.round(width * 0.01));
  const groups = [];
  let start = -1;
  let last = -1;
  for (let x = 0; x <= width; x++) {
    const filled = x < width && counts[x] >= COLUMN_MIN_PIXELS;
    if (filled) {
      if (start < 0) start = x;
      last = x;
    } else if (start >= 0 && (x === width || x - last >= minGap)) {
      groups.push([start, last]);
      start = -1;
    }
  }
  return {
    counts,
    groups: groups.filter(([a, b]) => b - a + 1 >= GROUP_MIN_WIDTH)
  };
}

const SMALL_GROUP_RATIO = 0.12;   // 最大のかたまりの画素数に対して、これ未満は絵の中の効果（ハート・吐息など）とみなす

// 見つけたかたまりの数が合わないときに、count 個へ近づける
//   多すぎる: 小さなかたまり（描き込まれたハートや吐息）を外し、それでも多ければ隙間の狭い隣どうしを合わせる
//   少なすぎる: いちばん幅の広いかたまりを、中央付近でいちばん画素の少ない列で2つに割る
function fitGroups(groups, counts, count) {
  const mass = ([a, b]) => {
    let m = 0;
    for (let x = a; x <= b; x++) m += counts[x];
    return m;
  };
  let list = groups.map((g) => [...g]);
  if (list.length > count) {
    const biggest = Math.max(...list.map(mass));
    const kept = list.filter((g) => mass(g) >= biggest * SMALL_GROUP_RATIO);
    if (kept.length >= count) list = kept;
  }
  while (list.length > count) {
    let best = 0;
    for (let i = 1; i < list.length - 1; i++) {
      if (list[i + 1][0] - list[i][1] < list[best + 1][0] - list[best][1]) best = i;
    }
    list.splice(best, 2, [list[best][0], list[best + 1][1]]);
  }
  while (list.length < count && list.length > 0) {
    let wide = 0;
    for (let i = 1; i < list.length; i++) {
      if (list[i][1] - list[i][0] > list[wide][1] - list[wide][0]) wide = i;
    }
    const [a, b] = list[wide];
    // 何コマ分が1つのかたまりになっているかを幅から見積もり、最初の境目で割る
    const pieces = Math.max(2, count - list.length + 1);
    const center = a + (b - a + 1) / pieces;
    const span = (b - a + 1) / pieces * 0.35;
    let cut = Math.round(center);
    for (let x = Math.round(center - span); x <= Math.round(center + span); x++) {
      if (counts[x] < counts[cut]) cut = x;
    }
    list.splice(wide, 1, [a, cut - 1], [cut, b]);
  }
  return list;
}

const STRAY_RATIO = 0.15;   // 最大の塊に対して、これ未満の大きさで、体の横幅の外にある塊は消す

// コマの範囲 x0〜x1 で、キャラの横に離れて描かれた小さな効果（ハート・吐息・汗など）を消す。
// 体の上にある物（天使の輪・耳など）は、体の横幅の内側にあるので残る
function removeStrays(raw, x0, x1) {
  const { data, width, height } = raw;
  const w = x1 - x0 + 1;
  const label = new Int32Array(w * height).fill(-1);
  const comps = [];
  const stack = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (label[i] >= 0 || data[(y * width + x0 + x) * 4 + 3] === 0) continue;
      const comp = { size: 0, minX: x, maxX: x, sumX: 0, pixels: [] };
      label[i] = comps.length;
      stack.push(i);
      while (stack.length) {
        const j = stack.pop();
        const jx = j % w;
        const jy = (j - jx) / w;
        comp.size += 1;
        comp.sumX += jx;
        comp.pixels.push(j);
        if (jx < comp.minX) comp.minX = jx;
        if (jx > comp.maxX) comp.maxX = jx;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = jx + dx;
            const ny = jy + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= height) continue;
            const k = ny * w + nx;
            if (label[k] >= 0 || data[(ny * width + x0 + nx) * 4 + 3] === 0) continue;
            label[k] = comps.length;
            stack.push(k);
          }
        }
      }
      comps.push(comp);
    }
  }
  if (comps.length < 2) return;
  const main = comps.reduce((a, b) => (b.size > a.size ? b : a));
  for (const c of comps) {
    if (c === main || c.size >= main.size * STRAY_RATIO) continue;
    const cx = c.sumX / c.size;
    if (cx >= main.minX && cx <= main.maxX) continue;
    for (const j of c.pixels) {
      const jx = j % w;
      const jy = (j - jx) / w;
      data[(jy * width + x0 + jx) * 4 + 3] = 0;
    }
  }
}

// 横一列の画像を count コマに切り分ける。見つけた数が合わないときは fitGroups で合わせる
function splitStrip(raw, count, label, keep = false) {
  const frames = keep && raw.width === SOURCE_FRAME.w * count ? Array.from({ length: count }, (_, i) => [i * SOURCE_FRAME.w, (i + 1) * SOURCE_FRAME.w - 1]) : splitRanges(raw, count, label);   // 残すときは、決まりの幅で分ける（離れた物を、コマと数えまちがえない）
  return frames.map(([a, b]) => {
    if (!keep) removeStrays(raw, a, b);
    const one = cropBox(raw, a, b); if (one && keep) one.keep = true;
    return one;
  });
}

function splitRanges(raw, count, label) {
  const { groups, counts } = columnGroups(raw);
  if (count === 1) {
    // 1コマでも、離れて描かれた小さな効果は外す（キャラが小さく縮むのを防ぐ）
    return groups.length ? fitGroups(groups, counts, 1) : [[0, raw.width - 1]];
  }
  if (groups.length === count) return groups;
  console.warn(`  注意: ${label} のコマを ${groups.length} 個見つけました（期待は ${count} 個）。自動で ${count} 個に合わせます。ずれるときは、コマの間隔を広げて作り直してください`);
  return fitGroups(groups, counts, count);
}

// 元絵の 1 ドットの画素数（2026-12-07）。同じ色の横・縦の並びの長さが、ほぼすべて d の倍数なら d
function dotSize(frame) {
  const { buf, width: w, height: h } = frame;
  const px = (x, y) => {
    const i = (y * w + x) * 4;
    return buf[i + 3] === 0 ? -1 : (buf[i] << 16) | (buf[i + 1] << 8) | buf[i + 2];
  };
  const runs = [];
  const scan = (n, m, at) => {
    for (let a = 0; a < n; a++) {
      let len = 0;
      let prev = null;
      for (let b = 0; b <= m; b++) {
        const c = b < m ? at(a, b) : null;
        if (c === prev) { len++; continue; }
        if (prev !== null && prev !== -1) runs.push(len);
        prev = c;
        len = 1;
      }
    }
  };
  scan(h, w, (y, x) => px(x, y));
  scan(w, h, (x, y) => px(x, y));
  if (runs.length < 50) return 1;
  for (const d of [3, 2]) if (runs.filter((r) => r % d === 0).length / runs.length >= 0.8) return d;
  return 1;
}

// ---- コマの加工 ----
function calcFeetX(data, w, h) {
  const rows = Math.max(1, Math.round(h * FEET_ROWS_RATIO));
  let sumX = 0;
  let count = 0;
  for (let y = h - rows; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] === 255) {
        sumX += x;
        count += 1;
      }
    }
  }
  return count ? sumX / count : (w - 1) / 2;
}

const BODY_COLUMN_RATIO = 0.35;   // 縦に画素がこの割合以上ある列を「体」とみなす

// 走っていて、片足の先しか地面に着いていないコマ（2026-12-23）：足もとで合わせると、体が 1/4 マス後ろへずれるので、体の真ん中で合わせる
const CENTER_BY_BODY = new Set(['flee']);
function bodyCenterX(data, w, h) {
  const counts = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 0) counts[x] += 1;
  const min = Math.max(...counts) * BODY_COLUMN_RATIO;
  let a = 0, b = w - 1;
  while (a < b && counts[a] < min) a += 1;
  while (b > a && counts[b] < min) b -= 1;
  return (a + b) / 2;
}
const anchorX = (mid, data, w, h) => (CENTER_BY_BODY.has(mid) ? bodyCenterX : calcFeetX)(data, w, h);

// 横に長い絵（吐息・差し出したハートなど）は、縮めずに体のまわりだけを残す。
// 体の大きさが他のコマとそろい、はみ出した効果の先だけがコマの端で切れる
function cropToBody(frame, scale) {
  const counts = new Uint32Array(frame.width);
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      if (frame.buf[(y * frame.width + x) * 4 + 3] > 0) counts[x] += 1;
    }
  }
  const max = Math.max(...counts);
  let first = 0;
  let last = frame.width - 1;
  while (first < last && counts[first] < max * BODY_COLUMN_RATIO) first += 1;
  while (last > first && counts[last] < max * BODY_COLUMN_RATIO) last -= 1;
  // 体の中心から左右それぞれ、コマの半分の幅まで（片側だけはみ出す絵にも効く）
  const half = (FRAME_W - 2) / 2 / (scale * SX);   // SX：横に広げる子は、広げたあとでコマに収まる幅で（2026-12-18）
  const center = (first + last) / 2;
  const x0 = Math.max(0, Math.round(center - half));
  const x1 = Math.min(frame.width, Math.round(center + half));
  if (x0 === 0 && x1 === frame.width) return frame;
  const window = x1 - x0;
  const buf = Buffer.alloc(window * frame.height * 4);
  for (let y = 0; y < frame.height; y++) {
    const src = (y * frame.width + x0) * 4;
    frame.buf.copy(buf, y * window * 4, src, src + window * 4);
  }
  return { buf, width: window, height: frame.height };
}

async function scaleFrame(raw, scale, sy = 1, mid = null) {
  const source = raw.clean ? { ...raw, buf: raw.clean } : raw;   // 描くときは、ふちのマゼンタを抜いた色で（2026-12-24）
  // 元絵の余白や足元の偏りで64×96から切れないよう、必要なコマだけ縮める。
  // keep のコマ（横へのばした足など。2026-12-31）：足もとで合わせてコマに収まるなら、体のまわりだけに切らない
  const f0 = raw.keep ? anchorX(mid, source.buf, source.width, source.height) : 0, k0 = scale * SX;
  const frame = raw.keep && (f0 + 1) * k0 <= FEET_TARGET && (source.width - f0) * k0 <= FEET_TARGET ? source : cropToBody(source, scale);
  let size = scale;
  for (let attempt = 0; attempt < 12; attempt++) {
    const w = Math.max(1, Math.round(frame.width * size * SX));   // SX：縦長すぎる子を、横に広げる（2026-12-18）
    const h = Math.max(1, Math.round(frame.height * size * sy));   // sy：縦に伸びた絵を戻す（2026-12-18）
    const exact = DOT > 1 && Math.abs(size * DOT - 1) < 1e-6;   // ちょうど 1 ドット = 1 画素：最近傍でドットを崩さない
    const data = await sharp(frame.buf, { raw: { width: frame.width, height: frame.height, channels: 4 } })
      .resize(w, h, { kernel: exact ? 'nearest' : 'lanczos3', fit: 'fill' })   // fill：縦横で倍率がちがっても切らない（既定の cover は、広げた子の頭と足を切っていた。2026-12-18）
      .raw()
      .toBuffer();
    cutAlpha(data);
    const feetX = anchorX(mid, data, w, h);
    const dx = Math.round(FEET_TARGET - feetX);
    if (w <= FRAME_W && h <= FRAME_H && dx >= 0 && dx + w <= FRAME_W) {
      return { data, w, h, feetX, measured: true };
    }
    size *= 0.9;
  }
  throw new Error(`コマを${FRAME_W}×${FRAME_H}に収められませんでした`);
}

function flopFrame(f) {
  const data = Buffer.alloc(f.data.length);
  for (let y = 0; y < f.h; y++) {
    for (let x = 0; x < f.w; x++) {
      const s = (y * f.w + x) * 4;
      const d = (y * f.w + (f.w - 1 - x)) * 4;
      f.data.copy(data, d, s, s + 4);
    }
  }
  return { ...f, data, feetX: f.w - 1 - f.feetX };
}

// <モーションID>_<番号>.png があれば、そのコマを優先する
async function loadOverride(dir, motionId, index) {
  const file = findImage(dir, `${motionId}_${index}`);
  if (!file) return null;
  const raw = await readKeyed(file);
  if (raw.width === FRAME_W && raw.height === FRAME_H && raw.hadAlpha) {
    cutAlpha(raw.data);
    return { kind: 'final', frame: { data: raw.data, w: FRAME_W, h: FRAME_H, feetX: FEET_TARGET } };
  }
  const crop = cropBox(raw, 0, raw.width - 1);
  return crop ? { kind: 'raw', frame: crop } : null;
}

// ---- 組み立て ----
// 髪型のフォルダ（中に idle の画像があるフォルダ）。無ければ空
function hairStyleDirs(id) {
  const dir = workDir(id);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && findImage(path.join(dir, e.name), 'idle'))
    .map((e) => e.name);
}

/** いまのシートが、立体から書き出した絵か。そうなら、元の絵で上書きしない（--drawn を付けたときだけ） */
function keepsModel(outId) {
  if (DRAWN || !fromModel(readJson(path.join(OUT_DIR, `${outId}.json`)))) return false;
  console.error(`${OUT_DIR}/${outId}.png は、立体から書き出した絵です（docs/hero-3d.md）。そのままにしました。元の絵だけのシートに戻すなら、--drawn を付けてください`);
  process.exitCode = 1;
  return true;
}

async function build(id) {
  const dir = workDir(id);
  if (!fs.existsSync(dir)) {
    throw new Error(`${dir} がありません。npm run sprite -- list ${id} で作れます`);
  }
  const all = hairStyleDirs(id);
  if (all.length === 0) return keepsModel(id) ? undefined : buildOne(id, dir, id);
  // 2026-12-18：髪型をしぼれる（npm run sprite -- build <キャラ> a,b。古い髪型のフォルダが残っていても、作り直さない）
  const only = command === 'build' && motionArg ? motionArg.split(',') : null;
  const styles = only ? all.filter((d) => only.includes(d)) : all;
  if (only && styles.length === 0) throw new Error(`髪型のフォルダ ${motionArg} がありません（あるのは ${all.join('・')}）`);
  for (const style of styles) {
    if (keepsModel(`${id}.${style}`)) continue;
    console.log(`
■ 髪型 ${style}`);
    await buildOne(id, path.join(dir, style), `${id}.${style}`);
  }
}

// 1コマ 64×96 ちょうどで描かれた絵か（idle で判定する）
async function isPixelFinal(dir) {
  const file = findImage(dir, 'idle');
  if (!file) return false;
  const meta = await sharp(file).metadata();
  return meta.width === FRAME_W && meta.height === FRAME_H;
}

// 64×96 ちょうどの絵を、縮めずにコマへ切り分ける。コマの中の位置もそのまま使う
async function readFinalStrip(file, count, label) {
  const raw = await readKeyed(file);
  cutAlpha(raw.data);
  if (raw.height !== FRAME_H || raw.width !== FRAME_W * count) {
    console.warn(`  注意: ${label} は ${raw.width}×${raw.height} です（期待は ${FRAME_W * count}×${FRAME_H}）。使いません`);
    return null;
  }
  const frames = [];
  for (let k = 0; k < count; k++) {
    const data = Buffer.alloc(FRAME_W * FRAME_H * 4);
    for (let y = 0; y < FRAME_H; y++) {
      const src = (y * raw.width + k * FRAME_W) * 4;
      raw.data.copy(data, y * FRAME_W * 4, src, src + FRAME_W * 4);
    }
    frames.push({ data, w: FRAME_W, h: FRAME_H, feetX: FEET_TARGET, measured: false });
  }
  return frames;
}

// 64×96 ちょうどの絵から、シートに並べるコマを作る
async function collectFinalFrames(dir, motionIds) {
  const frames = [];
  const tags = {};
  const missing = [];
  for (const mid of motionIds) {
    const m = getMotion(mid);
    const file = findImage(dir, mid);
    let drawnFrames = file ? await readFinalStrip(file, m.draw, `${mid}.png`) : null;
    // 横長の 1 枚が無く、描いたコマが 1 枚ずつ（<モーション>_1.png, _2.png …）置いてあるとき：番号は「描いたコマ」の番号
    //   （横長の 1 枚があるときの <モーション>_<番号> は、これまでどおり「並べたコマ」の差し替え）
    const perDrawn = !file && findImage(dir, `${mid}_1`);
    if (perDrawn) {
      drawnFrames = [];
      for (let k = 1; k <= m.draw; k++) {
        const f = findImage(dir, `${mid}_${k}`);
        drawnFrames.push(f ? (await readFinalStrip(f, 1, path.basename(f)))?.[0] ?? null : null);
      }
    }
    const local = [];
    let ok = true;
    for (let i = 0; i < m.layout.length && ok; i++) {
      const label = `${mid} の${i + 1}コマ目`;
      let frame = null;
      const over = perDrawn ? null : findImage(dir, `${mid}_${i + 1}`);
      const token = m.layout[i];
      let match = null;
      if (over) {
        frame = (await readFinalStrip(over, 1, path.basename(over)))?.[0] ?? null;
      } else if (token === 'idle') {
        frame = frames[tags.idle?.from] ?? null;
      } else if ((match = token.match(/^d(\d+)$/))) {
        frame = drawnFrames?.[Number(match[1]) - 1] ?? null;
      } else if ((match = token.match(/^=(\d+)$/))) {
        frame = local[Number(match[1]) - 1] ?? null;
      } else if ((match = token.match(/^~(\d+)$/))) {
        const src = local[Number(match[1]) - 1];
        if (src) frame = flopFrame(src);
      }
      if (frame) local.push({ ...frame, label });
      else ok = false;
    }
    if (!ok) {
      if (mid === 'idle') throw new Error(`idle を作れませんでした（${dir}）`);
      missing.push(mid);
      continue;
    }
    putTags(tags, m, frames.length, local.length);
    frames.push(...local);
  }
  return { frames, tags, missing };
}

// 64×96 ちょうどの絵の、体の大きさをそろえる（2026-12-24。測る・広げる計算は tools/sprite-fit.mjs）
/** 並べるコマを、体の大きさをそろえた縮尺に変える。そろえない絵（緑の髪が無い）なら、そのまま返す */
function fitFinalFrames(id, frames, tags) {
  const idle = frames[tags.idle.from];
  const m0 = measureFinal(idle);
  const body = bodyHeightOf(cropBox({ data: idle.data, width: idle.w, height: idle.h }, 0, idle.w - 1), id);
  if (!m0 || !body.by.startsWith('緑の髪')) return frames;
  const foot = idle.h - 1 - m0.bottom;
  let holes = 0, spill = 0;
  frames = frames.map((f) => { const c = { ...f, data: Buffer.from(f.data) }; holes += fillHoles(c); spill += despillEdge(c); return c; });
  const grown = [];
  const out = [];
  for (const [mid, t] of Object.entries(tags)) {
    const list = frames.slice(t.from, t.to + 1);
    const ms = list.map(measureFinal);
    const ks = fitScales(mid, ms);
    list.forEach((f, i) => {
      if (ks[i] !== 1) grown.push(`${mid} の${i + 1}コマ目 ${Math.round(ks[i] * 100)}%`);
      // 広げるコマは、そのコマの足の裏を地面に。ほかは idle と同じ地面で（跳ねたコマは、浮いたまま）
      out[t.from + i] = enlarge(f, FIT_DOT * ks[i], ks[i] !== 1 ? f.h - 1 - ms[i].bottom : foot);
    });
  }
  setRes(FIT_DOT * body.h / BASE_IDLE_H);
  let half = 0, tall = 0;
  for (const f of out) for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.data[(y * f.w + x) * 4 + 3] > 0) { half = Math.max(half, Math.abs(x - f.feetX) + 1); tall = Math.max(tall, f.h - y); }
  setRoom(2 * half, tall);
  // コマの枠に合わせて、まわりの透明な所を切る（左右は真ん中から同じだけ・上だけ）
  const cut = out.map((f) => {
    const cx = Math.max(0, Math.ceil((f.w - FRAME_W) / 2)), cy = Math.max(0, f.h - FRAME_H);
    if (!cx && !cy) return f;
    const w = f.w - cx * 2, h = f.h - cy;
    const data = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) f.data.copy(data, y * w * 4, ((y + cy) * f.w + cx) * 4, ((y + cy) * f.w + cx + w) * 4);
    return { ...f, data, w, h, feetX: (w - 1) / 2 };
  });
  console.log(`  体の高さ ${body.h.toFixed(0)}（${body.by}）を ${BASE_IDLE_H} にそろえます。足の下の余白 ${foot} 行を落としました`);
  if (holes || spill) console.log(`  背景といっしょに抜けた穴を ${holes} 画素埋め、輪郭に混ざったマゼンタを ${spill} 画素抜きました`);
  if (grown.length) console.log(`  小さく描かれたコマを広げました：${grown.join('・')}`);
  return cut;
}

// dir の絵から、public/assets/sprites/<outId>.png / .json を作る。モーションの一覧は id（キャラID）で決まる
async function buildOne(id, dir, outId) {
  buildingId = id;
  buildingOut = outId;
  mend.rim = mend.filled = mend.kept = 0;
  const motionIds = ['idle', ...motionsFor(id).filter((m) => m !== 'idle'), ...[...POSE_SHEETS, ...MORE_SHEETS].filter((m) => findImage(dir, m))];
  setRes(1);
  DOT = 1;
  SX = 1;
  if (await isPixelFinal(dir)) {
    console.log(`  ${dir}: 64×96 の絵をそのまま使います`);
    const { frames, tags, missing } = await collectFinalFrames(dir, motionIds);
    await writeSheet(dir, outId, fitFinalFrames(id, frames, tags), tags, missing);
    return;
  }
  const scaleOverrides = readJson(path.join(dir, 'scale.json'));   // 例: { "skill_blowKiss": 0.9 }

  // 1. 各モーションの画像を読み、コマに切り分ける
  const drawn = new Map();
  const perDrawnSet = new Set();
  for (const mid of motionIds) {
    const m = getMotion(mid);
    const file = findImage(dir, mid);
    if (file) {
      drawn.set(mid, splitStrip(await readKeyed(file), m.draw, `${mid}.png`, scaleOverrides.keep?.includes(mid)));
    } else if (findImage(dir, `${mid}_1`)) {
      // 描いたコマが 1 枚ずつ（<モーション>_1.png, _2.png …）のとき：番号は「描いたコマ」の番号
      perDrawnSet.add(mid);
      const list = [];
      for (let k = 1; k <= m.draw; k++) {
        const f1 = findImage(dir, `${mid}_${k}`);
        if (!f1) { list.push(null); continue; }
        const raw = await readKeyed(f1);
        removeStrays(raw, 0, raw.width - 1);
        list.push(cropBox(raw, 0, raw.width - 1));
      }
      drawn.set(mid, list);
    }
  }

  // 1b. コマの入れ替え（scale.json の pick。2026-12-28）
  for (const [mid, refs] of Object.entries(scaleOverrides.pick ?? {})) {
    if (!drawn.has(mid)) continue;
    const from = new Map(drawn);   // 入れ替える前の絵から取る
    drawn.set(mid, refs.map((ref) => {
      const [, flop, other, n] = String(ref).match(/^(~?)(?:(\w+):)?(\d+)$/) ?? [];
      const src = n ? from.get(other ?? mid)?.[n - 1] : null;
      if (!src) throw new Error(`${dir}/scale.json の pick.${mid} の「${ref}」に当たるコマがありません`);
      return flop ? flopRaw(src) : src;
    }));
  }
  warnOldScale(dir, scaleOverrides);

  // 2. 縮尺の基準は idle の1コマ目
  const idleOverride = perDrawnSet.has('idle') ? null : await loadOverride(dir, 'idle', 1);
  const idleRaw = idleOverride?.kind === 'raw' ? idleOverride.frame : drawn.get('idle')?.[0];
  if (!idleRaw && idleOverride?.kind !== 'final') {
    throw new Error(`idle の画像がありません（縮尺の基準です）。${dir}/idle.png を置いてください`);
  }
  // 解像度：2 画素ドットの元絵は「ちょうど 1/2」になる倍率、1 画素の元絵は HI_RES 倍（2026-12-07）
  DOT = idleRaw ? dotSize(idleRaw) : 1;
  const body = idleRaw ? bodyHeightOf(idleRaw, id) : null;   // 2026-12-08：耳・羽を除いた体の高さで大きさを決める
  if (!idleRaw) setRes(1);
  else if (DOT > 1) setRes(body.h / DOT / BASE_IDLE_H);
  else setRes(HI_RES || body.h / BASE_IDLE_H);
  const baseScale = idleRaw ? IDLE_TARGET_H / body.h : 1;
  if (idleRaw) {
    // 髪や羽が片側へ流れていても縮めないよう、足元の中心から左右の遠いほうで幅を決める
    const fx = calcFeetX(idleRaw.buf, idleRaw.width, idleRaw.height);
    SX = Number(scaleOverrides.widen ?? SPRITE_WIDEN[id] ?? 1) || 1;
    if (SX !== 1) console.log(`  横を ${Math.round(SX * 100)}% に広げます（縦長すぎる絵。src/data/spriteStyle.js の SPRITE_WIDEN・scale.json の widen）`);
    var idleHalf = Math.max(fx + 1, idleRaw.width - fx) * baseScale * SX;   // 足元の中心から、左右の遠いほうまで（シートの画素）
  }
  // 2026-12-18：縦に伸びた絵を戻す（headRatio）
  const squashCfg = scaleOverrides.squash ?? (TALL_PRONE.has(id) ? 'auto' : null);
  const autoSquash = squashCfg === 'auto' || squashCfg?.auto === true;
  const idleRatio = idleRaw && autoSquash ? headRatio(idleRaw) : null;
  const SIDE_OR_BACK = /side|_up$|flee|skinship/;
  const squashMemo = new Map();
  const squashOf = (mid, src) => {
    if (!src) return 1;
    const manual = typeof squashCfg === 'object' && squashCfg ? squashCfg[mid] : null;
    if (typeof manual === 'number') return manual;
    if (!autoSquash || !idleRatio || mid === 'idle') return 1;
    if (squashMemo.has(src)) return squashMemo.get(src);
    const r = headRatio(src);
    const side = SIDE_OR_BACK.test(mid);   // 横・背面は、頭の幅が正面よりせまく見えるので、ゆるく
    const goal = idleRatio * (side ? 1.04 : 1);
    const sy = r && r > idleRatio * (side ? STRETCH_TRIGGER_SIDE : STRETCH_TRIGGER) ? Math.max(STRETCH_FLOOR, goal / r) : 1;
    if (sy < 1) console.log(`  縦に伸びた絵を戻しました：${mid}（縦を ${Math.round(sy * 100)}% に。頭の幅に対する体の高さ ${r.toFixed(2)} → idle ${idleRatio.toFixed(2)}）`);
    squashMemo.set(src, sy);
    return sy;
  };
  const idleSquash = squashOf('idle', idleRaw);
  if (idleSquash !== 1) console.log(`  idle の縦を ${Math.round(idleSquash * 100)}% に（scale.json の squash.idle）`);
  const normalizeScale = (mid) => {
    if (idleRaw && mid === 'cute') {   // かわいいポーズ：手を頭の上へ上げるポーズがあるので、絵の高さではなく、正面のコマの体の高さ（髪のてっぺんから）で合わせる
      const hs = [0, 2].map((i) => drawn.get(mid)?.[i]).filter(Boolean).map((f) => bodyHeightOf(f, id).h);
      return hs.length ? body.h / (hs.reduce((a, b) => a + b, 0) / hs.length) : 1;
    }
    if (!idleRaw || !AUTO_NORMALIZE.has(mid)) return 1;
    const heights = (drawn.get(mid) ?? []).filter(Boolean).map((f) => f.height * squashOf(mid, f));
    if (heights.length === 0) return 1;
    const avg = heights.reduce((sum, h) => sum + h, 0) / heights.length;
    return (idleRaw.height * idleSquash) / avg;
  };

  // 立ったままの特殊技は、元絵でコマごとに大きさが違うことがあるので、1コマずつ idle の高さに合わせる。
  // 手を上げたポーズなどで極端にならないよう、モーション全体の縮尺の PER_FRAME_RANGE 倍に収める
  const frameFix = (mid, src) => scaleOverrides.frames?.[mid]?.[drawn.get(mid)?.indexOf(src)] ?? 1;   // コマごとの直し（scale.json の frames。2026-12-28）
  const frameScale = (mid, src, scale) => frameFix(mid, src) * motionScale(mid, src, scale);
  const motionScale = (mid, src, scale) => {
    if (!idleRaw || !PER_FRAME_NORMALIZE.has(mid) || scaleOverrides[mid]) return scale;
    const own = baseScale * ((idleRaw.height * idleSquash) / (src.height * squashOf(mid, src)));
    return Math.min(scale * PER_FRAME_RANGE[1], Math.max(scale * PER_FRAME_RANGE[0], own));
  };

  // コマの幅（2026-12-18）：idle だけでなく、全部のコマ（羽・しっぽ・腕を広げたポーズ・座りこみ）が、実際に描く大きさで収まる幅に（ROOM_MAX_W まで）。
  //   前は idle の幅だけで決めていて、幅のあるコマがコマの端で切れていた
  if (idleRaw) {
    let needHalf = idleHalf, tall = idleRaw.height * baseScale;
    for (const [mid, list] of drawn) {
      for (const fr of list ?? []) {
        if (!fr) continue;
        const sc = frameScale(mid, fr, baseScale * normalizeScale(mid) * (scaleOverrides[mid] ?? 1)) * SX;
        const f2 = anchorX(mid, fr.buf, fr.width, fr.height);
        needHalf = Math.max(needHalf, (f2 + 1) * sc, (fr.width - f2) * sc);
        tall = Math.max(tall, fr.height * (sc / SX) * (mid === 'idle' ? idleSquash : squashOf(mid, fr)));   // 頭の上へ上げた手や道具が切れないように、コマを上へ広げる（2026-12-27。12-28：全部のコマ。前は、枠を 1〜2% はみ出しただけのコマが、scaleFrame で 1 割縮んでいた）
      }
    }
    setRoom(2 * needHalf, tall);
  }
  const room = FRAME_H > BODY_FRAME_H || FRAME_W > Math.round(BASE_W * RES);
  console.log(`  ${dir}: 元絵の 1 ドット ${DOT} 画素 → シートは ${FRAME_W}×${FRAME_H}（ゲームでは体を 64×96 の大きさで描く）`);
  if (body) console.log(`  体の高さの基準：${body.by}${body.top ? `（頭の上の飾り ${Math.round(body.top * 100)}%）` : ''}${room ? '。耳・羽・幅のあるポーズのぶん、コマを広げました' : ''}`);

  // 3. シートに並べるコマを作る
  const frames = [];
  const tags = {};
  const missing = [];
  const measuredHeights = new Map();   // モーションID → 縮小後のコマの高さの平均（idle との比較用）
  let idleFrame = null;

  for (const mid of motionIds) {
    const m = getMotion(mid);
    const scale = baseScale * normalizeScale(mid) * (scaleOverrides[mid] ?? 1);
    const local = [];
    let ok = true;

    for (let i = 0; i < m.layout.length && ok; i++) {
      const label = `${mid} の${i + 1}コマ目`;
      let frame = null;
      const override = perDrawnSet.has(mid) ? null : await loadOverride(dir, mid, i + 1);

      if (override) {
        frame = override.kind === 'final'
          ? { ...override.frame, label }
          : { ...(await scaleFrame(override.frame, scale * (scaleOverrides.frames?.[`${mid}_${i + 1}`]?.[0] ?? 1), squashOf(mid, override.frame), mid)), label };
      } else {
        const token = m.layout[i];
        let match = null;
        if (token === 'idle') {
          frame = idleFrame ? { ...idleFrame, measured: false } : null;
        } else if ((match = token.match(/^d(\d+)$/))) {
          const src = drawn.get(mid)?.[Number(match[1]) - 1];
          if (src) frame = { ...(await scaleFrame(src, frameScale(mid, src, scale), mid === 'idle' ? idleSquash : squashOf(mid, src), mid)), label };
        } else if ((match = token.match(/^=(\d+)$/))) {
          frame = local[Number(match[1]) - 1] ?? null;
        } else if ((match = token.match(/^~(\d+)$/))) {
          const src = local[Number(match[1]) - 1];
          if (src) frame = HALF_FLOP[buildingOut] && /^walk_(down|up)$/.test(mid) ? flopLegs(src, HALF_FLOP[buildingOut]) : flopFrame(src);
        } else {
          throw new Error(`layout の書き方が不正です: ${mid} → ${token}`);
        }
      }
      if (frame) local.push(frame);
      else ok = false;
    }

    if (!ok) {
      if (mid === 'idle') throw new Error('idle を作れませんでした。画像の背景がマゼンタか確認してください');
      missing.push(mid);
      continue;
    }
    if (mid === 'idle') idleFrame = local[0];

    const measured = local.filter((f) => f.measured);
    if (measured.length) {
      measuredHeights.set(mid, measured.reduce((sum, f) => sum + f.h, 0) / measured.length);
    }
    putTags(tags, m, frames.length, local.length);
    frames.push(...local);
  }

  if (mend.rim || mend.filled || mend.kept) console.log(`  元絵の傷を直しました：ふちに混ざったマゼンタ ${mend.rim} 画素・背景といっしょに抜けた穴 ${mend.filled} 画素・背景に近い色の服など ${mend.kept} 画素を残しました`);
  await writeSheet(dir, outId, frames, tags, missing);
  checkSizes(dir, measuredHeights, idleFrame, scaleOverrides);
}

// 4. 全コマを横一列に並べ、足元の中心をコマの下端中央に合わせる
async function writeSheet(dir, id, frames, tags, missing) {
  const sheetW = FRAME_W * frames.length;
  const sheet = Buffer.alloc(sheetW * FRAME_H * 4);   // 0 埋め = 完全な透明
  const warned = new Set();
  frames.forEach((f, index) => {
    const dx = Math.round(FEET_TARGET - f.feetX);
    const dy = FRAME_H - f.h;
    if ((f.h > FRAME_H || dx < 0 || dx + f.w > FRAME_W) && !warned.has(f.label)) {
      warned.add(f.label);
      console.warn(`  注意: ${f.label} がコマからはみ出して切れます（${f.w}×${f.h}）。${dir}/scale.json でそのモーションの縮尺を下げてください`);
    }
    for (let y = 0; y < f.h; y++) {
      for (let x = 0; x < f.w; x++) {
        const px = dx + x;
        const py = dy + y;
        if (px < 0 || px >= FRAME_W || py < 0 || py >= FRAME_H) continue;
        const src = (y * f.w + x) * 4;
        if (f.data[src + 3] === 0) continue;
        const dst = (py * sheetW + index * FRAME_W + px) * 4;
        sheet[dst] = f.data[src];
        sheet[dst + 1] = f.data[src + 1];
        sheet[dst + 2] = f.data[src + 2];
        sheet[dst + 3] = 255;
      }
    }
  });

  const outDir = OUT_DIR;
  fs.mkdirSync(outDir, { recursive: true });
  await sharp(sheet, { raw: { width: sheetW, height: FRAME_H, channels: 4 } })
    .png({ palette: true, colours: MAX_COLORS, dither: 0 })   // シート全体で1回だけ減色
    .toFile(path.join(outDir, `${id}.png`));
  fs.writeFileSync(
    path.join(outDir, `${id}.json`),
    JSON.stringify({ frameW: FRAME_W, frameH: FRAME_H, ...(RES !== 1 ? { scale: BODY_FRAME_H / BASE_H } : {}), ...(FRAME_H > BODY_FRAME_H ? { padTop: FRAME_H - BODY_FRAME_H } : {}), frameCount: frames.length, tags }, null, 2)
  );

  if (await writeHeadFit(id, { dir: outDir })) console.log('  頭が大きいので、頭だけを縮めました（tools/sprite-head-fit.mjs の HEAD_FIT）');   // 目や歩きの場所を測る前に（2026-12-30）
  await writeWalk(id, { dir: outDir });   // 歩きのコマの、左右のずれ（2026-12-26）
  await writeEyes(id, { dir: outDir });   // まばたき用の目の場所（2026-12-25）。見つけ違えた子は、tools/sprite-eyes.mjs の HINT に書く
  await writeStand(id, { dir: outDir });  // 横・後ろの、立ち方の絵（2026-12-26。data/standPoses.js）。描き直した絵は、tools/sprite-stand.mjs の GEOM（脚の場所）も見直す
  console.log(`出力しました: ${outDir}/${id}.png / ${id}.json（${frames.length}コマ、${sheetW}×${FRAME_H}）`);
  console.table(Object.entries(tags).map(([tag, t]) => ({ モーション: tag, コマ: `${t.from}〜${t.to}` })));
  if (missing.length) console.log(`未作成（ゲームでは idle で代用されます）: ${missing.join(', ')}`);
}

// 歩きのキャラの高さが idle と大きく違うときに、scale.json に書く倍率を案内する
function checkSizes(dir, measuredHeights, idleFrame, scaleOverrides) {
  if (!idleFrame) return;
  const idleH = idleFrame.h;
  const problems = [];
  for (const mid of SIZE_CHECK_MOTIONS) {
    const h = measuredHeights.get(mid);
    if (!h) continue;
    const ratio = h / idleH;
    if (Math.abs(ratio - 1) <= SIZE_TOLERANCE) continue;
    const current = scaleOverrides[mid] ?? 1;
    problems.push({
      モーション: mid,
      idleとの高さ比: ratio.toFixed(2),
      scale_jsonに書く値: Number((current / ratio).toFixed(2))
    });
  }
  if (problems.length === 0) return;
  console.warn(`\n  注意: 次のモーションは idle と高さが ${Math.round(SIZE_TOLERANCE * 100)}% 以上ずれています。`);
  console.warn(`  ${dir}/scale.json に下の値を書くと揃います（例: { "walk_side": 1.15 }）`);
  console.table(problems);
}

// ---- 一覧 ----
function list(id) {
  const dir = workDir(id);
  fs.mkdirSync(dir, { recursive: true });
  const ids = motionsFor(id);
  let total = 0;
  const rows = ids.map((mid) => {
    const m = getMotion(mid);
    total += m.draw;
    const done = Boolean(findImage(dir, mid));
    return {
      モーション: m.label,
      ファイル名: `${mid}.png`,
      コマ数: m.draw,
      向き: m.dir,
      状態: done ? '済' : m.optional ? '未（任意）' : '未'
    };
  });
  console.log(`■ ${id}: ${dir}/ に入れるファイル（描くのは合計 ${total} コマ）`);
  console.table(rows);

  const overrides = fs.readdirSync(dir).filter((n) => /^.+_\d+\.(png|webp|jpg|jpeg)$/.test(n));
  if (overrides.length) console.log(`手直しコマ（優先して使われます）: ${overrides.join(', ')}`);
}

// ---- ChatGPT に貼る依頼文 ----
function printPrompt(id, motionId) {
  if (isDiagMotion(motionId)) { console.log(diagPrompt(id, motionId)); console.log('\n→ 見本の絵つきの依頼文は node tools/walk8-docs.mjs（docs/girls/prompts/walk8/）'); return; }   // 2026-12-26：斜めの歩き
  if (isBindPack(motionId)) { console.log(bindPrompt(id, motionId)); console.log(`\n→ 参考パック（添える見本の絵つき）は npm run sprite -- pack ${id} ${motionId}`); return; }   // 2026-12-18：拘束は、性的な言葉を使わない依頼文
  // 2026-12-08：全キャラ（女の子・仲間・主人公・冒険者・行商ちゃん）の依頼文は tools/sprite-prompts.mjs。拘束（bind_*・bound）だけ、下の古い形（pack が足す）
  const entry = spriteEntry(id);
  if (entry && !motionId.startsWith('bind_') && motionId !== 'bound') {
    console.log(spritePrompt(id, motionId));
    console.log(`
→ できた画像は work/${saveDir(id)}/${motionId}.png として保存してください（全部の手順は docs/girls/prompts/${entry.group}/${id}.md）`);
    return;
  }
  const m = getMotion(motionId);
  const design = DESIGNS[id];
  const spec = canvasSpec(m.draw);
  const isIdle = motionId === 'idle';
  const L = [];

  L.push(
    isIdle
      ? '添付の参考画像のキャラクターを、ドット絵スタイルの「正面の立ち姿」1体にしてください。'
      : '添付の2枚（参考画像と、確定済みの立ち姿のドット絵）と、まったく同じキャラクター・同じ配色・同じドットの粗さで、次のポーズのドット絵を作ってください。',
    '',
    '【出力】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・Excel・CSV・スプレッドシート・コード・文字での出力は禁止。説明文や感想も不要。',
    ...spec.lines,
    '',
    '【レイアウト】'
  );
  if (m.draw === 1) {
    L.push('- キャラは1体だけ。画像の左右の中央に置く。');
  } else {
    L.push(`- 同じキャラ1体を、${m.draw} 回、横一列に等間隔で並べる（左から順）。`);
  }
  L.push(
    `- 立っている場合の身長が、画像の高さの ${spec.heightPct}% になる大きさにする。頭の大きさと肩幅は、全コマで添付の立ち姿と同じ。`,
    `- 足元（地面に接する位置）は、画像の下端から ${FEET_LINE_PCT}% の高さの同じ水平線上に、全コマで揃える。`,
    '- キャラは画像の端に触れない。'
  );
  if (m.draw > 1) {
    L.push('- コマとコマの間に、キャラの幅の半分以上の何もない余白を空ける。キャラどうしを重ねない。');
  }

  L.push(
    '',
    '【背景】',
    '- 背景は単色のマゼンタ（#ff00ff）だけ。影・床・地面の線・模様・グラデーション・エフェクト・文字は描かない。',
    '- グリッド線・マス目・枠・区切り線・番号・ラベルは描かない。スプライトシートや表の形にしない。',
    '',
    '【絵柄】',
    // 2026-12-07：シートは元絵の細かさのまま組み込む（64×96 まで縮めない）ので、ドットの粗さは、確定済みの絵に合わせる
    isIdle
      ? '- ドット絵。ドットの大きさは画像全体で均一で、ひとつひとつがはっきり見える粗さ（身長に縦約180個のドットが並ぶ程度）。'
      : '- ドット絵。ドットの大きさは画像全体で均一で、添付の確定済みの立ち姿のドット絵と同じ粗さ。',
    '- アンチエイリアス・ぼかし・グラデーション・半透明は使わない。輪郭は暗い色の1ドットの線。',
    '- 色は24色以内。配色は添付と同じ。',
    '',
    '【キャラクター】'
  );
  if (design) {
    L.push(`- ${design.who}`);
    for (const line of design.look) L.push(`- ${line}`);
    L.push(`- 描かない物: ${design.none.join('、')}`);
  } else {
    L.push('- 添付の参考画像と同じ服装・髪型・配色。成人で、服をきちんと着ている。');
  }
  L.push('- 左右対称に近いデザインにする（反転して使うため）。', '', '【ポーズ】', `- 向き: ${m.dir}。体を斜めにせず、指定の向きにそろえる。`);
  if (m.draw === 1) {
    L.push(`- ポーズ: ${m.poses[0]}`);
  } else {
    L.push('- ポーズ（コマの順）:');
    m.poses.forEach((p, i) => L.push(`  ${i + 1}コマ目: ${p}`));
  }

  console.log(L.join('\n'));
  const styles = hairStyleDirs(id);   // 髪型ごとのフォルダ（a・b など）があれば、そこへ
  const dir = styles.length ? `${workDir(id)}/${styles[0]}` : workDir(id);
  console.log(`\n→ できた画像は ${dir}/${motionId}.png として保存してください${styles.length > 1 ? `（髪型ごとに：${styles.map((d) => `${workDir(id)}/${d}/`).join('・')}）` : ''}`);
  console.log(isIdle ? '→ 添付: 参考画像のみ' : `→ 添付: 参考画像 と ${dir}/idle.png`);
}

// ---- 監視 ----
async function watch(id) {
  const dir = workDir(id);
  fs.mkdirSync(dir, { recursive: true });
  let running = false;
  let again = false;
  let timer = null;
  const run = async () => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      await build(id);
    } catch (error) {
      console.error(error.message);
    }
    running = false;
    if (again) {
      again = false;
      run();
    }
  };
  await run();
  console.log(`${dir}/ を監視しています（Ctrl+C で終了）`);
  fs.watch(dir, () => {
    clearTimeout(timer);
    timer = setTimeout(run, 800);
  });
}

/**
 * 全キャラの拘束の参考パック（2026-12-18）：拘束のモーション（bind_side・bind_down・bind_up・bound）を持つ全員の分を、work/<キャラ>/pack/<モーション>/ に作る。
 *   npm run sprite -- packs [キャラID…]（ID を書けば、その子だけ）。一覧は work/bind-packs.md
 */
async function allPacks(only) {
  const ids = only.length ? only : allSpriteIds();
  const rows = ['# 拘束の参考パック（全キャラ）', '', `npm run sprite -- packs で作り直せる（${new Date().toISOString().slice(0, 10)}）。依頼文に性的な言葉は使わない。2 コマの差は息づかいくらいの小さな動き（src/data/spriteStyle.js の BIND_PLAIN_POSES・BIND_MOTION_RULE）。`, '',
    '使い方：フォルダの prompt.txt を ChatGPT に貼り、prompt.txt の「添付する画像」の順に、同じフォルダの画像を添付する。できた絵は、そのキャラの work フォルダに <モーション>.png で保存して npm run sprite -- build <ID>。', ''];
  let n = 0;
  const lines = [];
  async function one(id, at) {
    const mids = motionsFor(id).filter(isBindPack);
    if (!mids.length) return;
    const made = [];
    for (const mid of mids) {
      const r = await buildPack({ id, motionId: mid, workDir: workDir(id), prompt: '', companion: Boolean(COMPANION_DESIGNS[id]) });
      made.push(`[${mid}](${path.relative('work', r.out).replace(/\\/g, '/')}/prompt.txt)（添付 ${r.attach.length} 枚${r.attach.includes('1-self.png') ? '' : '・確定済みの絵が無い'}）`);
      n++;
    }
    lines[at] = `- ${spriteEntry(id)?.d?.name ?? id}（${id}）：${made.join('・')}`;
  }
  const jobs = ids.map((id, at) => () => one(id, at));
  await Promise.all(Array.from({ length: 8 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));   // 8 人ずつ、同時に（2026-12-23）
  rows.push(...lines.filter(Boolean));
  if (!only.length) fs.writeFileSync(path.join('work', 'bind-packs.md'), rows.join('\n') + '\n');
  console.log(`拘束の参考パックを ${n} 個作りました${only.length ? '' : '（一覧：work/bind-packs.md）'}`);
}

async function main() {
  if (command === 'packs') return allPacks(args);
  if (!characterId) {
    console.error('使い方: npm run sprite -- <list|prompt|build|watch|pack|packs> <キャラID> [モーションID]');
    process.exit(1);
  }
  if (command === 'list') list(characterId);
  else if (command === 'prompt') {
    if (!motionArg) throw new Error('モーションIDを指定してください（例: npm run sprite -- prompt kitten walk_side）');
    printPrompt(characterId, motionArg);
  } else if (command === 'pack') {
    if (!motionArg) throw new Error('モーションIDを指定してください（例: npm run sprite -- pack kitten bind_side）');
    // いつもの依頼文を受け取って、添える見本の説明とプログラムの決まりを足す
    const lines = [];
    const log0 = console.log;
    console.log = (...a) => lines.push(a.join(' '));
    try { printPrompt(characterId, motionArg); } finally { console.log = log0; }
    const r = await buildPack({ id: characterId, motionId: motionArg, workDir: workDir(characterId), prompt: lines.join('\n'), companion: Boolean(COMPANION_DESIGNS[characterId]), target: args[2] ?? 'hero' });   // 3 つ目：拘束の相手（priest・npcCleric など）
    console.log(`参考パックを作りました：${r.out}`);
    console.log(`  prompt.txt を ChatGPT に貼り、次の画像をこの順に添付してください：${r.attach.join('・')}`);
  } else if (command === 'watch') await watch(characterId);
  else await build(characterId);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
