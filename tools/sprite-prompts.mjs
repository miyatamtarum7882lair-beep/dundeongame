// File: tools/sprite-prompts.mjs
// 全キャラのドット絵の依頼文を作る（2026-12-08。全員の絵を刷新するための版）。
//   女の子 77 人（ステージ 1〜4：girlSpriteDesigns.js／最後のステージ：finalGirlDesigns.js／堕ちた仲間：companionDesigns.js）、
//   召喚の子 7 人（summonGirlDesigns.js。2026-12-12）、東洋のステージの子 6 人（eastGirlDesigns.js。2026-12-15）、
//   サキュバス学園の子 23 人（academyGirlDesigns.js。2026-12-18。見出しに、その子の技の名前 labels を出す）、
//   花ひらく水の都の子 15 人（lagoonGirlDesigns.js。2026-12-30。plain：体つきを強調する文を入れない。絵は 2026-12-31 に組み込んだ）、
//   仲間 3 人、主人公・冒険者の男 9 人・行商ちゃん（castDesigns.js）。
//   全員共通の決まり（同じタッチ・むちむち・困り眉・胸の強調）は src/data/spriteStyle.js。
//   頭と顔の大きさ（画素数）は src/data/faceSize.js、髪型は 1 人ずつ src/data/hairPlan.js（2026-12-27）。表情は、性格の型で src/data/faceTypes.js（2026-12-28。表 docs/face-table.md も書き出す）。
//   拘束（bind_*・bound）は、参考パック（npm run sprite -- pack <ID> <モーション>）で別に作るので、ここには入れない。
//
//   node tools/sprite-prompts.mjs           → docs/girls/prompts/<stage1〜4|final|summon|east|academy|lagoon|companions|cast>/<ID>.md と README.md を書き直す
//   npm run sprite -- prompt <ID> <モーション> → 1 つだけ画面に出す（build-sprite.mjs から spritePrompt を呼ぶ）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGACY_DESIGNS } from '../src/data/girlSpriteDesigns.js';
import { FINAL_DESIGNS, FINAL_WALK } from '../src/data/finalGirlDesigns.js';
import { COMPANION_DESIGNS, COMPANION_DESIGN_PARTS as CP } from '../src/data/companionDesigns.js';
import { SUMMON_DESIGNS } from '../src/data/summonGirlDesigns.js';
import { EAST_DESIGNS } from '../src/data/eastGirlDesigns.js';
import { ACADEMY_DESIGNS } from '../src/data/academyGirlDesigns.js';
import { LAGOON_DESIGNS } from '../src/data/lagoonGirlDesigns.js';
import { CAST_DESIGNS } from '../src/data/castDesigns.js';
import { ENEMIES } from '../src/data/enemies.js';
import { STAGES } from '../src/data/stages.js';
import { MOTIONS_BY_ID, motionsFor, POSE_SHEETS, SPRITE_SOURCES } from '../src/data/motions.js';
import { canvasSpec, FEET_LINE_PCT, SOURCE_FRAME } from '../src/data/characterDesigns.js';
import { faceSize, sizeLines } from '../src/data/faceSize.js';
import { LEG_ROWS, legLines } from '../src/data/legSize.js';
import { byDrawOrder, DRAW_ORDER, drawStep } from '../src/data/drawOrder.js';
import { OUTFIT2, outfit2Lines, style2What } from '../src/data/secondOutfits.js';
import { KEEP_HAIR, fixHairWords, keepsHair, plannedHair } from '../src/data/hairPlan.js';
import * as S from '../src/data/spriteStyle.js';
import { PORTRAIT_REDESIGN } from '../src/data/portraitRefs.js';
import { FACE_OF, FACE_TYPES, faceLines, faceOf, fixMouthWords } from '../src/data/faceTypes.js';
import { BROW, FACE_PARTS, GAZE, LID, LID_LINE, LIP, LOW_LID, MOUTH, MOUTH_ADD, UNEVEN } from '../src/data/faceParts.js';
import { LASH_COLOR, PORTRAIT_EYES, EYE_RULES, lashLines, OUTFIT_RULES, OUTFIT_RULES_PLAIN, OUTFIT_MOTIF, IDLE_STANCE, IDLE_BACK, BACK_IDLE } from '../src/data/portraitLooks.js';

const ENEMY_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));

/** 歩きの決まり文句（2026-12-23）：LEGACY_DESIGNS の walk_* には、大勢の子で一字一句同じ文
 *   （「歩き。右足を前に出した瞬間…」など）が固有ポーズとして入っていて、部位別のバリエーション表
 *   （WALK_VARIANTS）に届かなかった。5 人以上で共有されている文は「その子だけのポーズ」ではないので、
 *   歩きに限って固有ポーズとして扱わない。1〜2 人だけの文（「羽としっぽが見える」等）は特徴として残す。 */
const STOCK_WALK = (() => {
  const count = new Map();
  for (const d of Object.values(LEGACY_DESIGNS)) {
    for (const mid of ['walk_down', 'walk_side', 'walk_up']) {
      const poses = d.poses?.[mid];
      if (Array.isArray(poses)) { const k = `${mid}|${JSON.stringify(poses)}`; count.set(k, (count.get(k) ?? 0) + 1); }
    }
  }
  return new Set([...count].filter(([, n]) => n >= 5).map(([k]) => k));
})();
const isStockWalk = (mid, poses) => STOCK_WALK.has(`${mid}|${JSON.stringify(poses)}`);

/** 一枚絵をもとにした描き直し（src/data/portraitRefs.js）を重ねる。髪は ID を残して文だけ替える */
function withPortrait(id, d) {
  const r = PORTRAIT_REDESIGN[id];
  if (!r) return d;
  const { hair, ...rest } = r;
  const out = { ...d, ...rest };
  if (hair) out.portraitHair = hair;
  return out;
}

/** キャラの種類と、見た目の元 */
export function spriteEntry(id) {
  if (LEGACY_DESIGNS[id]) return { kind: 'girl', group: `stage${LEGACY_DESIGNS[id].stage}`, d: withPortrait(id, LEGACY_DESIGNS[id]) };
  if (FINAL_DESIGNS[id]) return { kind: 'girl', group: 'final', d: FINAL_DESIGNS[id] };
  if (SUMMON_DESIGNS[id]) return { kind: 'girl', group: 'summon', d: SUMMON_DESIGNS[id] };
  if (EAST_DESIGNS[id]) return { kind: 'girl', group: 'east', d: EAST_DESIGNS[id] };
  if (ACADEMY_DESIGNS[id]) return { kind: 'girl', group: 'academy', d: ACADEMY_DESIGNS[id] };
  if (LAGOON_DESIGNS[id]) return { kind: 'girl', group: 'lagoon', d: LAGOON_DESIGNS[id] };
  if (COMPANION_DESIGNS[id]) {
    const d = COMPANION_DESIGNS[id];
    return { kind: d.kind === 'fallen' ? 'fallen' : 'companion', group: 'companions', d };
  }
  if (CAST_DESIGNS[id]) {
    const d = CAST_DESIGNS[id];
    return { kind: d.sex === 'man' ? 'man' : 'castGirl', group: 'cast', d };
  }
  return null;
}

/** 依頼文を作るコマ（拘束と、斜めの歩きは、別に作るので除く） */
export function promptMotions(id) {
  return motionsFor(id).filter((mid) => MOTIONS_BY_ID[mid] && !S.isBindMotion(mid) && !S.isDiagMotion(mid));
}

const attrOf = (id) => ENEMY_BY_ID[id]?.attr ?? SUMMON_DESIGNS[id]?.attr ?? EAST_DESIGNS[id]?.attr ?? ACADEMY_DESIGNS[id]?.attr ?? LAGOON_DESIGNS[id]?.attr ?? (COMPANION_DESIGNS[id] ? 'bust' : 'all');
/** 待機が後ろ向き（肩越しにふり返る）の子か（2026-12-09。src/data/portraitLooks.js） */
export const backIdle = (id) => BACK_IDLE.has(id);
const hairOf = (id, d) => {
  if (!d.hair || typeof d.hair !== 'object') return null;
  const h = S.revisedHair(id, d.hair);
  const p = d.portraitHair ?? {};
  return plannedHair(id, { a: { ...h.a, ...(p.a ?? {}) }, b: { ...h.b, ...(p.b ?? {}) } });   // 2026-12-27：描き直しの髪型（1 人ずつ。data/hairPlan.js）
};
const hairDir = (id, d, style) => hairOf(id, d)?.[style]?.id ?? style;   // 絵の置き場所（girlLooks.js の髪型 ID）

const ATTACK_MIDS = new Set(['attack_down', 'attack_side', 'attack_up']);
/** 女の子の攻撃：打撃に見える形を、チャームポイントの誘惑に置き換える（2026-12-11。打撃は主人公と冒険者だけ） */
function girlAttack(id, mid, poses) {
  const fix = S.ATTACK_REVISIONS[id]?.[mid];
  if (fix) return fix;
  const soft = poses.map((p) => p.replace(/ぶつける/g, '押しつける').replace(/ぶつけ/g, '押しつけ'));
  if (!soft.some((p) => S.STRIKE_RE.test(p))) return soft;
  const attr = attrOf(id) ?? 'all';
  if (mid === 'attack_up') return S.pickVariant(id, mid, S.ATTACK_UP_VARIANTS, attr);
  return S.pickVariant(id, mid, S.ATTACK_VARIANTS, attr)[mid];
}

function posesOf(id, entry, mid) {
  const poses = basePoses(id, entry, mid).map((p) => fixHairWords(id, p));
  return entry.kind !== 'man' && !entry.d.plain && ATTACK_MIDS.has(mid) ? girlAttack(id, mid, poses) : poses;
}

function basePoses(id, entry, mid) {
  const { d, kind } = entry;
  const hip = S.HIP_POSES[id]?.[mid];   // 2026-12-18：お尻の子は、子ごとに別のポーズ（みんな同じだった）
  if (Array.isArray(hip)) return hip;
  const own = d.poses?.[mid];
  if (own && !(mid.startsWith('walk_') && isStockWalk(mid, own))) return own.map(S.fixLook);
  if (kind === 'companion' && CP.COMPANION_POSES[mid]) return CP.COMPANION_POSES[mid];
  if (kind === 'fallen' && CP.FALLEN_POSES[mid]) return CP.FALLEN_POSES[mid].map(S.fixLook);
  // 2026-12-22：歩きは部位ごとのバリエーションを先に使う（FINAL_WALK は全員同じ文なので、後だと部位別表に届かなかった）
  if (kind !== 'man' && mid.startsWith('walk_')) return S.pickVariant(id, mid, S.WALK_VARIANTS, attrOf(id))[mid];
  if (kind !== 'man' && FINAL_WALK[mid]) return FINAL_WALK[mid];
  // 2026-12-22：誘惑・攻撃（背面）・技の予告は、部位ごとのバリエーション（その子の poses 等が無いとき。子ごとに選ぶ）
  if (kind !== 'man' && mid === 'charm') return S.pickVariant(id, mid, S.CHARM_VARIANTS, attrOf(id));
  if (mid === 'attack_up' && kind !== 'man') return S.pickVariant(id, mid, S.ATTACK_UP_VARIANTS, attrOf(id));
  if (mid === 'skill_tell') return S.pickVariant(id, mid, S.SKILL_TELL_VARIANTS, attrOf(id));
  // 2026-12-22：待機・被弾・命乞い・倒れ・必殺技も、部位ごとのバリエーション（固有ポーズが無いモーションの受け皿）
  if (kind !== 'man' && S.POSE_VARIANTS[mid]) return S.pickVariant(id, mid, S.POSE_VARIANTS[mid], attrOf(id));
  return MOTIONS_BY_ID[mid].poses.map(S.fixLook);
}

/** 髪の行：形（1 人ずつ）・緑の 5 色・形の決まり・塗り方。行商ちゃんは、髪型が 1 つで、緑で塗らない */
export function hairLines(id, d, style = 'a') {
  if (typeof d.hair === 'string') return [`- 髪: ${d.hair}`, ...S.HAIR_PAINT_RULES];
  const keep = keepsHair(id) ? [`- 髪型は、上の「髪」の文${KEEP_HAIR.has(id) ? 'と、見本の立ち絵' : ''}のとおり。同じ子のコマは、どの向きでも、同じ髪型・同じ長さにそろえる。`] : S.HAIR_SHAPE_RULES;
  return [`- 髪: ${hairOf(id, d)[style].text}`, ...S.HAIR_KEY, ...keep, ...S.HAIR_PAINT_RULES];
}

function characterLines(id, entry, style, mid) {
  const { d, kind } = entry;
  const L = ['', '【キャラクター】', `- ${S.fixLook(d.who)}`];
  if (d.charm) L.push(`- ${S.fixLook(d.charm)}`);
  if (d.eyes) L.push(`- ${d.eyes}`);
  if (d.mood) L.push(...d.mood);   // その子たちに共通の雰囲気（2026-12-26。companionDesigns.js の「甘サド」）
  if (kind === 'man') {
    L.push(...d.look.map(S.fixOutfit));
  } else {
    L.push(...hairLines(id, d, style), ...(d.extra ?? []).map((x) => fixHairWords(id, `- ${S.fixLook(x)}`)), ...d.look.map((x) => fixHairWords(id, S.fixOutfit(x))));
    const emph = d.emphasis ? d.emphasis.map((k) => S.EMPHASIS[k]) : S.emphasisLines(id, ENEMY_BY_ID[id]);
    L.push(...emph);
    L.push(...faceLines(id, mid));   // 性格の型（data/faceTypes.js）と、1 人ずつの顔の部品（data/faceParts.js。2026-12-31）
    // 2026-12-09：その子だけの目のタッチ（一枚絵から）。誰が誰か、目で分かるように
    if (PORTRAIT_EYES[id]) {
      const [shape, iris, mark] = PORTRAIT_EYES[id];
      L.push('- この子の目のタッチ（ほかの子と描き分ける。どのコマでも同じ目にする）:', `  ・目の形: ${shape}。${faceOf(id) ? '形だけの指定。どのくらい開くか・どこを見るかは、上の「この子の顔の作り」のとおり。' : ''}`, `  ・虹彩と光: ${iris}。`, `  ・まつげ・目元: ${mark}。`);
    }
    L.push(...lashLines(id));   // 2026-12-29：まつ毛に色のある子（少しだけ）
    if (kind !== 'man') {
      L.push(...EYE_RULES, ...(d.plain ? OUTFIT_RULES_PLAIN : OUTFIT_RULES));
      L.push(`  ・この子の飾りどころ: ${d.motif ?? OUTFIT_MOTIF[attrOf(id)] ?? OUTFIT_MOTIF.all}。`);   // motif：その子だけの飾りどころ（2026-12-10）
    }
    if (S.NARROW_SHOULDERS.has(id)) L.push(S.SHOULDER_FIX);
    if (S.TALL_PRONE.has(id)) L.push(...S.TALL_FIX);   // 顔や体が縦長に描かれやすい子（2026-12-18）   // 肩幅が広く描かれやすい子（2026-12-10）
  }
  L.push(`- 描かない物: ${Array.isArray(d.none) ? d.none.join('、') : d.none}`);
  if (d.cover) L.push(`- ${d.cover}`);
  L.push('- 左右対称に近いデザインにする（反転して使うため）。');
  return L;
}

// 2026-12-08：耳・羽のある子が小さく描かれないように（身長は頭のてっぺんまで。飾りは数えない）
export const HEIGHT_RULE = '- 身長は、足元から頭のてっぺん（髪の上）までで測る。うさぎ・猫・狐の耳、角、羽、カチューシャ、帽子、浮いた輪は身長に数えず、その上・横にはみ出してよい（画像の端には触れない）。耳や羽があっても、体を小さくしない。羽は体の幅の1.5倍まで。';

/** いまの待機の絵（左端が待機のポーズ。tools/idle-pose-docs.mjs が書き出す）。待機を描き直すときは、このポーズを基準にする（2026-12-27）。まだ絵が無い子は null */
const POSE_DOCS = 'docs/girls/prompts/idle-pose';
export function nowPose(id) {
  const rel = `${POSE_DOCS}/img/${id}/now.png`;
  return fs.existsSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', rel)) ? rel : null;
}

/** 1 モーションの依頼文（style：髪型 a / b。b は「髪だけ描き変える」の文を別に使う） */
export function spritePrompt(id, mid, style = 'a') {
  const entry = spriteEntry(id);
  if (!entry) throw new Error(`依頼文の元がありません：${id}`);
  const m = MOTIONS_BY_ID[mid];
  if (!m) throw new Error(`モーションがありません：${mid}`);
  const { d, kind } = entry;
  const spec = canvasSpec(m.draw);
  const L = ['【共通の指示】', '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- オリジナルキャラクター。既存の作品のキャラクターに似せない。'];
  if (kind === 'fallen' && mid === 'idle') {
    L.push(`- 添付の参考画像は、堕ちる前の${COMPANION_DESIGNS[d.base].name}の立ち姿のドット絵。同じ顔立ち・同じ髪型で、頭と顔の大きさは下の【大きさ】の画素数に、体つきは下の見本の子たちに合わせて、下の【キャラクター】の姿（淫魔に堕ちた姿）に描き変える。`);
  } else if (mid !== 'idle') {
    L.push('- 添付の立ち姿のドット絵と、まったく同じキャラクター・同じ髪型・同じ目・同じ配色・同じドットの粗さ・同じ肩幅で描く。頭と顔の大きさは、下の【大きさ】の画素数に合わせる（添付の絵が数字とちがえば、顔立ちはそのままで、大きさだけ直す）。');
  } else {
    L.push('- 添付の「絵柄の見本」があれば、その絵と同じタッチ（輪郭線・陰影の段数・肌の色）で描く。見本のキャラの服・髪・目の描き方・頭の大きさはまねしないで、下の文と数字に合わせる。');
  }
  const now = mid === 'idle' ? nowPose(id) : null;
  if (now) L.push('- 添付の now.png（いまの待機の絵）の左端が、ポーズの基準。手の形と位置・持ち物・足の置き方・体の傾き・首のかしげ方は、その絵のとおりに描く。下に書いたポーズの文と絵が違うときは、絵のとおり。',
    `- now.png から引きつぐのは、ポーズ・服・持ち物・肌の色・耳や角や羽やしっぽ${keepsHair(id) ? '・髪型' : ''}。${keepsHair(id) ? '' : '髪型・'}髪の塗り方・目の描き方・表情・頭と顔の大きさ・ドットの細かさは、now.png をまねしないで、下の文と数字のとおりに、新しく描き直す。`);
  L.push(...(kind === 'man' ? S.IDEAL_NOTE_MAN : d.plain ? S.IDEAL_NOTE_PLAIN : S.IDEAL_NOTE));
  L.push('', '【背景】', ...S.STYLE_BACKGROUND, '', '【絵柄】', ...S.STYLE_PIXEL,
    ...(kind === 'man' ? S.BODY_MAN : kind === 'fallen' ? [...S.BODY_GIRL, ...S.BODY_FALLEN_EXTRA] : d.plain ? S.BODY_GIRL_PLAIN : S.BODY_GIRL),
    ...characterLines(id, entry, style, mid),
    ...(id === 'hero' ? [] : ['', ...sizeLines(id, { man: kind === 'man' })]),   // 主人公は、絵がそろっているので、いまの大きさのまま
    '', '【レイアウト】', ...spec.lines);
  const heightRule = HEIGHT_RULE;
  if (m.draw === 1) {
    L.push(`- キャラは1体だけ。左右の中央に置く。立った場合の身長が画像の高さの${spec.heightPct}%になる大きさ（しゃがむ・座る・倒れるときは、実際は低くなる）。`, heightRule,
      `- 足元は、画像の下端から${FEET_LINE_PCT}%の高さ。キャラは画像の端に触れない。`);
  } else {
    L.push(`- 同じキャラ1体を、${m.draw}回、横一列に等間隔で並べる（左から順）。身長は画像の高さの${spec.heightPct}%。`, heightRule,
      `- 足元は全コマ、画像の下端から${FEET_LINE_PCT}%の高さの同じ水平線上にそろえる。`,
      '- コマとコマの間に、キャラの幅の半分以上の余白を空ける。キャラは画像の端に触れない。');
  }
  L.push('', '【ポーズ】');
  const idleBackNow = mid === 'idle' && backIdle(id);
  if (idleBackNow) L.push(`- ${S.HIP_POSES[id]?.idle ?? IDLE_BACK}。`, ...(d.back ? [`  （後ろ姿で見える物: ${fixHairWords(id, d.back)}）`] : []));
  else if (S.BACK_MOTIONS.has(mid)) L.push('- 向き: 背面（後ろ姿）。髪型の後ろ姿をはっきり描く。', '- 後ろ姿の服・髪・飾りは、どの動きでも同じ形にする（後ろ向きの立ち姿・歩きの絵が先にあれば、それと同じ。前から見えないリボン・肩ひも・肩かけを、このコマだけ足したり消したりしない）。', ...(d.back ? [`  （後ろ姿で見える物: ${fixHairWords(id, d.back)}）`] : []));
  else if (S.SIDE_MOTIONS.has(mid)) L.push(`- 向き: 右向き（真横）。${d.plain ? '服と小物の、横から見た形を、はっきり描く。' : '体のラインが横からはっきり分かるようにする（胸とお尻の丸みの輪郭）。'}`, ...(kind === 'man' ? [] : legLines(id, { front: '添付の待機の絵の', stand: mid === 'walk_side', walk: true })));
  else if (m.draw === 4) L.push('- 向き: 正面。繰り返し再生するので、1コマ目と4コマ目は近い形にする。');
  else if (mid.startsWith('gesture_')) L.push('- 向き: 正面。1コマ目→2コマ目→1コマ目と戻して再生するので、なめらかにつながる形にする。');
  else L.push(mid === 'idle' && kind !== 'man' ? (now ? '- 向き: 正面（こちら向き）。ポーズは、now.png の左端のとおり。' : '- 向き: 正面（こちら向き）。少しポーズをつけてよい（体の向きは正面のまま）。') : '- 向き: 正面（こちら向き）。体を斜めにしない。');
  const poses = posesOf(id, entry, mid);
  if (idleBackNow) L.push('- 待機の立ち姿。後ろ向きでも、顔・髪の前・服の前の色と形が分かるくらい、ふり返る（ほかのコマの見本にもなる）。');
  else if (m.draw === 1) L.push(`- ${poses[0]}`);
  else poses.slice(0, m.draw).forEach((p, i) => L.push(`  ${i + 1}コマ目: ${p}`));
  if (mid === 'idle' && kind !== 'man' && !now && !d.plain) L.push(`- 立ち姿のポーズ: ${IDLE_STANCE}。`);
  if (kind !== 'man' && ATTACK_MIDS.has(mid)) L.push(d.plain ? S.ATTACK_RULE_PLAIN : S.ATTACK_RULE(S.PART_NAME[attrOf(id)] ?? S.PART_NAME.all));
  if (kind !== 'man' && mid.startsWith('walk_')) L.push(d.plain ? S.WALK_RULE_PLAIN : S.WALK_RULE(S.PART_NAME[attrOf(id)] ?? S.PART_NAME.all));
  if (kind !== 'man' && mid === 'charm') L.push(d.plain ? S.CHARM_RULE_PLAIN : S.CHARM_RULE(S.PART_NAME[attrOf(id)] ?? S.PART_NAME.all));
  if (kind !== 'man') L.push(S.NO_UNDRESS);
  L.push(S.EFFECT_NOTE);
  return S.noBlush(fixMouthWords(id, L.join('\n')));   // 2026-12-18：頬の赤みは、依頼文から消す
}

/** 2 つ目の髪型：1 つ目の同じポーズの絵を添付して、髪だけ（着がえる子は、髪と服。secondOutfits.js）描き変える */
export function spriteStyle2Prompt(id) {
  const { d } = spriteEntry(id), dress = Boolean(OUTFIT2[id]);
  return ['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    dress ? '- 添付の 1-base.png（1 つ目の髪型でできた絵）と、まったく同じキャラクター・同じポーズ・同じ肌と瞳の色・同じドットの細かさ・同じ頭と顔の大きさで描く。' : '- 添付の 1-base.png（1 つ目の髪型でできた絵）と、まったく同じキャラクター・同じポーズ・同じ配色・同じドットの細かさ・同じ頭と顔の大きさで描く。',
    dress ? '- 髪型と服を、下の【新しい髪型】【新しい服】に変える。体の大きさ・位置・足元の高さ・頭の位置・顔・手の位置・コマの数と並びは、添付の絵から1ドットも変えない。' : '- 髪型だけを、次のものに変える。体の大きさ・位置・足元の高さ・頭の位置・顔・服・コマの数と並びは、添付の絵から1ドットも変えない。',
    `- 仕上がりの画像サイズ（ピクセル数）も、添付の絵と同じにする（1コマは横${SOURCE_FRAME.w}×縦${SOURCE_FRAME.h}ピクセル。これより小さい画像に縮めない）。`,
    ...S.STYLE_BACKGROUND, S.NO_KEY_COLOR, S.KEEP_COLORS, ...(dress ? ['- 服の色は、下の【新しい服】が優先。2 枚目からは、2-hair.png の服と同じ色にする。'] : []), ...lashLines(id),
    '- アンチエイリアス・ぼかし・グラデーション・半透明は使わない。',
    '', '【新しい髪型】', ...hairLines(id, d, 'b'), '- 2-hair.png（この髪型の、同じ人物の絵）も添付してあるときは、髪の形と長さを、その絵にも合わせる（塗り方は、上の文のとおり）。',
    '- 後ろ姿・横向きのコマでは、この髪型の後ろ・横から見た形を描く。', ...outfit2Lines(id)].join('\n');
}

/** 保存先（work/ からの相対） */
export function saveDir(id, style = 'a') {
  const entry = spriteEntry(id);
  if (!entry || entry.kind === 'man' || entry.kind === 'castGirl') return SPRITE_SOURCES[id] ?? id;
  return `${id}/${hairDir(id, entry.d, style)}`;
}

/** 絵を描き直す子（2026-12-27。利用者の予定：斜めの立ち絵を作る段階で、作り直す）。仲間 7 人は 12-26 に描き直したばかりで、顔の大きさもそろっている */
export const needsRedraw = (id) => ['girl', 'fallen', 'castGirl'].includes(spriteEntry(id).kind);
/** 描き直した絵を、全部そろうまで置いておく場所。work/<ID>/ に直に入れると、git に無い元の絵が消えて、新しい髪と前の髪が混ざる */
export const redrawDir = (dir) => `work/redraw/${dir}`;
/** まだ自分の絵が無い子（2026-12-30。ゲームでは、ほかの子の絵を借りている。data/girlLooks.js の art）。前の絵の見本（now.png など）は付けない */
export const noArt = (id) => Boolean(spriteEntry(id)) && !fs.existsSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites', `${id}.a.json`)) && Boolean(LAGOON_DESIGNS[id]);
/** 描き直した絵を、組み込む手順 */
export const redrawBuild = (id, styles = []) => noArt(id) ? `その子の **① と ② の絵がそろってから**（1 つ目の髪型だけでもよい。③ は、あとから足せる）、\`work/redraw/${id}/\` の中身を \`work/${id}/\` へ移して、\`src/data/lagoonGirls.js\` の \`LAGOON_ART\` からその子の行を消し、\`npm run sprite -- build ${[id, styles.join(',')].filter(Boolean).join(' ')}\` で組み込む。それまでは、ゲームでは、ほかの子の絵を借りて出る。` : `その子の **① と ② の絵がそろってから**（1 つ目の髪型だけでもよい。③ は、あとから足せる）、\`work/redraw/${id}/\` の中身を \`work/${id}/\` へ移して（前の絵は、消さずに別の場所へ。前の \`scale.json\` は使わない）、\`npm run sprite -- build ${[id, styles.join(',')].filter(Boolean).join(' ')}\` で組み込む。途中で組み込むと、動きによって髪型と顔の大きさが変わって見える。`;

export const GROUP_TITLE = {
  stage1: 'ステージ 1 の女の子', stage2: 'ステージ 2 の女の子', stage3: 'ステージ 3 の女の子', stage4: 'ステージ 4 の女の子',
  final: '最後のステージの女の子', summon: '召喚の子', east: '東洋のステージの女の子（docs/new-girls-2/design.md）', academy: 'サキュバス学園の女の子（docs/academy/design.md）', lagoon: '花ひらく水の都の女の子（docs/new-girls-3/design.md・water-city.md）', companions: '仲間と、堕ちた仲間', cast: '主人公・冒険者・行商ちゃん'
};

function doc(id) {
  const entry = spriteEntry(id);
  const { d, kind } = entry;
  const mids = needsRedraw(id) ? byDrawOrder(promptMotions(id)) : promptMotions(id);   // 描き直す子は、頼む順に並べる（2026-12-28）
  const total = mids.reduce((a, mid) => a + MOTIONS_BY_ID[mid].draw, 0);
  const twoStyles = Boolean(hairOf(id, d));
  const labelOf = (mid) => (d.labels?.[mid] ? `${MOTIONS_BY_ID[mid].label}＝${d.labels[mid]}` : MOTIONS_BY_ID[mid].label);   // その子の技の名前（学園の子。2026-12-18）
  const extra = mids.filter((mid) => MOTIONS_BY_ID[mid].optional && /^skill_(breath|stomp|hip|kiss|cast|clone|carry|tail)$/.test(mid));
  const L = [`# ドット絵の依頼文：${d.name}（${id}）`, '',
    `\`node tools/sprite-prompts.mjs\` で作り直せる（全員共通の決まり：\`src/data/spriteStyle.js\`）。体つきの見本：\`docs/girls/prompts/ideal/\`・全 ${mids.length} 種類 ${total} コマ${twoStyles ? '・髪型 2 つ' : ''}。拘束のコマは、参考パック（\`npm run sprite -- pack ${id} bind_side\` など）で別に作る。`, ''];
  if (extra.length) L.push(`この子の技に合わせて足したコマ：${extra.map((mid) => `${labelOf(mid)}（${mid}）`).join('・')}。無くてもゲームは動く（前のコマで代わりに見せる）。`, '');
  if (d.revise) L.push('**2026-12-26 に変えた所**（いまの絵は、変える前のもの。描き直すときは、待機の絵から作り直し、前の絵を見本にしない）：', '', ...d.revise.map((x) => `- ${x.replace(/（1-self\.png [^）]*）/g, '').replace('1-self.png にある所は、', '前の絵にあった所は、')}。`), '');
  if (needsRedraw(id)) L.push(...orderTable(id, mids));
  L.push('## 使い方', '');
  const first = kind === 'fallen'
    ? `最初に待機（idle）を作る。そのときは、堕ちる前の${COMPANION_DESIGNS[d.base].name}の待機の絵（\`work/${saveDir(d.base)}/idle.png\`）を添付する。2 枚目からは、できた待機の絵を添付する。`
    : d.plain ? '最初に待機（idle）を作る。頭身と体の太さの見本は、リポジトリの `docs/girls/prompts/ideal/proportions.png`。添付できるなら「絵柄の見本」として添付する。2 枚目からは、毎回その子の待機の絵を添付する。'
    : '最初に待機（idle）を作る。頭身・体つきの見本はリポジトリの `docs/girls/prompts/ideal/`（`proportions.png`・' + S.IDEAL_REFS.map((r) => `\`${r.id}.png\``).join('・') + '）。添付できるなら `proportions.png` を「絵柄の見本」として添付する。2 枚目からは、毎回その子の待機の絵を添付する。';
  const nowNote = nowPose(id) ? `待機を描き直すときは、**いまの待機の絵（\`${nowPose(id)}\`）も添付する。左端のポーズが基準**。かわいいポーズ・向きちがいの立ち姿は、[別の依頼文](../idle-pose/${id}.md)で頼む。` : null;
  const redraw = needsRedraw(id), dirOf = (style) => (redraw ? redrawDir(saveDir(id, style)) : `work/${saveDir(id, style)}`), size = faceSize(id);
  const backNote = backIdle(id) ? 'この子の待機は**後ろ向き**（お尻がチャームポイント）。正面のコマを頼むときは、待機の絵に加えて、できていれば「歩き（正面）」の絵も添付する（正面の顔と服の見本）。' : null;
  if (twoStyles) {
    const h = hairOf(id, d);
    L.push(`1. **1 つ目の髪型（${h.a.label}）**から作る。下の文を、1 回に 1 つずつ ChatGPT に貼る。`, `   - ${first}`, ...(nowNote ? [`   - ${nowNote}`] : []), ...(backNote ? [`   - ${backNote}`] : []), `   - 保存先：\`${dirOf('a')}/<ファイル名>\``,
      `2. **2 つ目の髪型（${h.b.label}）**は、1 つ目の同じポーズの絵（1-base.png）を添付して、${style2What(id)}${OUTFIT2[id] ? 'を' : ''}描き変えてもらう。`, `   - 保存先：\`${dirOf('b')}/<ファイル名>\``);
  } else {
    L.push('1. 下の文を、1 回に 1 つずつ ChatGPT に貼る。', `   - ${first}`, ...(nowNote ? [`   - ${nowNote}`] : []), ...(backNote ? [`   - ${backNote}`] : []), `   - 保存先：\`${dirOf()}/<ファイル名>\``);
  }
  L.push('3. 横に並べたコマが崩れたら、1 コマずつ（1 枚を横 216×縦 324 ピクセルで）頼み、`walk_side_1.png` `walk_side_2.png` …の名前で保存する。',
    '4. 絵の大きさは、**1 コマが横 216×縦 324 ピクセル**（2 コマなら 432×324、3 コマなら 648×324、4 コマなら 864×324）。64×96 などの小さい絵で届いたら、組み込まずに、この大きさで描き直してもらう（小さい絵を引きのばしても、細かさは戻らない）。',
    id === 'hero' ? '5. 待機の絵ができたら、いまの絵と並べて、頭の大きさと身長が同じかを確かめる。'
      : `5. 待機の絵ができたら、まず**大きさ**を確かめる（1 コマ 216×324 の中の画素数。2 画素までのずれはよい）：身長 ${size.body}・頭の高さ ${backIdle(id) ? `${size.turned}〜${size.head}（背中を向けてふり返る姿なので、顔が少し小さく見えてよい。下の 2 つは、歩き（正面）の絵で確かめる）` : size.head}・顔の幅 ${size.width}${kind === 'man' ? '' : `・左右の黒目の間 ${size.eyeGap}`}。ちがっていたら、「頭の高さを ${size.head} 画素、顔の幅を ${size.width} 画素に直す」のように、数字で頼む。ほかのコマは、この待機の絵が見本になるので、ここで必ずそろえる。脚が長く細ければ「脚を短く（股は身長の約45%、ひざは約25%の高さ）」と足す。`);
  if (kind !== 'man') L.push(`6. ${d.plain ? '体が細く見えたら「体の太さを、見本（proportions.png）と同じ比率に」と足す。肌が出ていたら「服とタイツで、しっかり覆う」と足す。' : '体が細く見えたら「胸とお尻をもっと大きく、太ももをむっちり、腰はもっと細く」と足す。'}眉がつり上がったら「眉を下げて困り眉に」と足す。`,
    ...(faceOf(id) ? [`   - 表情が弱い・ほかの子と同じ笑顔に見えたら、「この子の顔の作りの、${['上まぶた', '黒目', '口'].filter((w) => (w === '口' ? !faceOf(id).hide.mouth : !faceOf(id).hide.eyes)).join('・')}を、文のとおりに」と、部品の名前を 1 つずつ言う（この子は「${faceOf(id).label}」。表：\`docs/face-table.md\`）。`] : []),
    '   - 肩幅が広く・ごつく見えたら「肩幅をせまく、なで肩に。肩まわりの飾りと襟を小さく、袖は細く」と足す。それでも直らない子は `src/data/spriteStyle.js` の `NARROW_SHOULDERS` に ID を足して、`node tools/sprite-prompts.mjs` で作り直す（その子の文に、肩の注意が入る）。',
    `   - 横向きの脚が太く描かれたら「横向きの脚を細く。脚1本を、正面の絵の脚1本と同じ太さに（ひざの上${LEG_ROWS[0][2]}・ふくらはぎ${LEG_ROWS[2][2]}・足首${LEG_ROWS[3][2]}画素まで。奥の脚は、手前の脚に隠す）」と足す。届いた絵の脚の太さは、\`npm run check:legs -- ${id}\` で測れる。`,
    '   - 飾りが多すぎたら「飾りを減らして、服の形と色だけに」と足す。');
  L.push(redraw ? `7. ${redrawBuild(id)}` : `7. そろったら \`npm run sprite -- build ${id}\`。`, '', '---', '');
  if (twoStyles) L.push(`## 1 つ目の髪型：${hairOf(id, d).a.label}`, '');
  mids.forEach((mid, i) => {
    const m = MOTIONS_BY_ID[mid];
    const att = mid === 'idle' ? (kind === 'fallen' ? `※堕ちる前の${COMPANION_DESIGNS[d.base].name}の待機の絵を添付` : '※絵柄の見本があれば添付') + (nowNote ? '・いまの待機の絵（now.png）を添付' : '') : '※待機の絵を添付';
    L.push(`### ${i + 1}. ${redraw ? `${drawStep(mid).mark} ` : ''}${labelOf(mid)} ${mid}（${m.draw}コマ・${S.dirShort(mid)}${m.optional ? '・任意' : ''}）→ \`${mid}.png\`　${att}`, '', '```', spritePrompt(id, mid), '```', '');
  });
  if (twoStyles) {
    L.push(`## 2 つ目の髪型：${hairOf(id, d).b.label}`, '',
      ...(OUTFIT2[id] ? [`**服も着がえる：${OUTFIT2[id].name}**（2026-12-31。1 つ目の髪型は、一枚絵と同じ服のまま）。先に [立ち姿の文書](../idle-pose/${id}.md) の 4 番で、立ち絵（idle.png）と向きちがいの立ち姿（stand_dirs.png）を作り、ここでは、その 2 枚（2-hair.png・3-dirs.png）も添付する。`, ''] : []),
      `1 つ目の髪型の**同じポーズの絵**（1-base.png）を添付して、次の文を貼る（${mids.length} 回。ファイル名は 1 つ目と同じ）。`, '',
      '```', spriteStyle2Prompt(id), '```', '');
  }
  return { text: L.join('\n'), total: total * (twoStyles ? 2 : 1), kinds: mids.length };
}

export function allSpriteIds() {
  return [...Object.keys(LEGACY_DESIGNS), ...Object.keys(FINAL_DESIGNS), ...Object.keys(SUMMON_DESIGNS), ...Object.keys(EAST_DESIGNS), ...Object.keys(ACADEMY_DESIGNS), ...Object.keys(LAGOON_DESIGNS), ...Object.keys(COMPANION_DESIGNS), ...Object.keys(CAST_DESIGNS)];
}

/** その子の、頼む順の表（2026-12-28。src/data/drawOrder.js）。依頼文の置き場所も書く */
function orderTable(id, mids) {
  const all = [...mids, ...POSE_SHEETS, ...motionsFor(id).filter((mid) => mid.startsWith('bind_') || S.isDiagMotion(mid))], two = Boolean(hairOf(id, spriteEntry(id).d));
  const where = (mid) => (POSE_SHEETS.includes(mid) ? '＊1' : S.isDiagMotion(mid) ? '＊2' : mid.startsWith('bind_') ? '＊3' : '');
  const rows = DRAW_ORDER.map((s) => { const list = byDrawOrder([...new Set(all)].filter((mid) => drawStep(mid) === s)), n = list.reduce((a, mid) => a + MOTIONS_BY_ID[mid].draw, 0); return `| **${s.mark} ${s.title}** | ${list.map((mid) => `${MOTIONS_BY_ID[mid].label}${where(mid)}`).join('・') || '（なし）'}${s.mark === '③' && two ? '・2 つ目の髪型の絵ぜんぶ' : ''} | ${n} | ${s.why} |`; });
  return ['## 頼む順', '', '| 順 | 絵 | コマ数（髪型 1 つ） | 理由 |', '|---|---|---|---|', ...rows, '', `＊の無い絵の依頼文は、下に、この順で並べてある（見出しの ①②③）。＊1 は [立ち姿の文書](../idle-pose/${id}.md)、＊2 は [斜めの歩きの文書](../walk8/${id}.md)、＊3 は参考パック（\`npm run sprite -- pack ${id} bind_side\` など）。`, ''];
}

/** 出る場所（表の見出し用） */
export const placeOf = (id) => {
  const st = STAGES.find((x) => x.id === ENEMY_BY_ID[id]?.stage || (x.no && x.no === ENEMY_BY_ID[id]?.stage)), g = spriteEntry(id).group;
  return { summon: '召喚の子', companions: '堕ちた仲間', cast: '行商人' }[g] ?? (st ? (st.no <= 5 ? `ステージ ${st.no}・${st.name}` : st.name) : g);
};
/** 性格の型と表情の表（docs/face-table.md） */
export function faceTable() {
  const of = (type) => Object.keys(FACE_OF).filter((id) => FACE_OF[id][0] === type), n = Object.keys(FACE_OF).length;
  const LINE = { 丸: 'まるい弧', たれ: 'たれ目の弧', 猫: '猫目の弧', 平: '水平', とろ: 'とろんと下がる', 長: '横に長い弧' }, LOW = { 平: '平ら', 上: '少し上がる', 弓: '弓なり（笑い目）', 垂: '目尻がたるむ' };
  const LOOK = { 正: '正面', 近: '内寄り', 遠: '外寄り', 上: '上目づかい', 横: '流し目', 逸: 'そらす', 伏: '伏し目' }, GAP = { 片細: '片目が細い', 片閉: 'ウインク', 片閉左: 'ウインク（左）' }, WEAR = { 牙右: '八重歯 1 本', 牙両: '牙 2 本', 舌右: '舌先' };
  const BROWS = { 弧: 'なだらかな弧', 下がり: '下がり眉', 八: '八の字', つまみ: '眉頭だけ上がる', 水平: '水平', 片上: '片方だけ高い', 短丸: '短くて丸い', 長細: '細くて長い', 高弧: '高い弧', 低め: '低い' };
  const face = (id) => { const p = FACE_PARTS[id], h = FACE_OF[id][3]?.hide ?? {}; return [h.eyes ?? [LID[p.lid][0], LINE[p.line], ...(p.low === '平' ? [] : [`下まぶたは${LOW[p.low]}`]), LOOK[p.gaze], ...(p.uneven ? [GAP[p.uneven]] : [])].join('・'), BROWS[p.brow], h.mouth ?? [MOUTH[p.mouth][0], `唇は${{ 厚: '厚い', 並: 'ふつう', 薄: 'うすい' }[p.lip]}`, ...(p.add ? [WEAR[p.add]] : [])].join('・')]; };
  const list = (key, o, name, text) => Object.entries(o).map(([k, v]) => `| ${name(k, v)} | ${text(v)} | ${Object.values(FACE_PARTS).filter((p) => String(p[key]) === k).length} |`);
  return ['# 性格の型と表情', '',
    '`node tools/sprite-prompts.mjs` で作り直せる（手で直さない）。もとは `src/data/faceTypes.js`（性格・くせ・場面ごとの変わり方）と `src/data/faceParts.js`（顔の部品と、1 人ずつの組み合わせ）。', '',
    '- 利用者が決めたこと（2026-12-28）：シーフちゃんの甘サドの顔は、この強さでよい。ほかの子は、全員を甘サドにせず、**その子の性格に合わせる**。下の 11 の型で進める。',
    '- 利用者が決めたこと（2026-12-31）：対応する一枚絵に似せるのではなく、**性格とキャラごとの表情（目の作り・口の形など）を、もっと細かく**。型の文だけだと、同じ型の子が同じ顔になっていたので、目・眉・口・首を部品に分けて、1 人ずつ組み合わせた。',
    `- ${n} 人（敵の女の子・堕ちた仲間・行商ちゃん）。目と口の組み合わせが同じ子は、1 人もいない。仲間 7 人は 12-26 に描き直したばかりで、表情も決まっているので入れない。`,
    '- 4 頭身に描き直した 20 人（`docs/girls/prompts/remake/`）と、花ひらく水の都の 15 人は、もう絵が届いているので、絵の顔が基準。この表と違う所は、絵に合わせる。',
    '- 効くのは、**これから描く絵の依頼文だけ**（立ち姿・歩き・攻撃・技・拘束）。いまの絵は変わらない。',
    '- 全員に共通：眉尻は下げる。にらむ顔・見下ろす顔にしない。頬の赤みは描かない。虹彩の大きさは全員同じで、まぶたで、かくす量がちがう。',
    '- かわいいポーズ（`src/data/cutePoses.js`）の表情は、いつもとちがう顔を見せるための文なので、そのまま。', '',
    `## まつ毛に色のある子（${Object.keys(LASH_COLOR).length} 人）`, '', '利用者（2026-12-29）：まつ毛にも色があると個性が出る。人数は少なめ。もとは `src/data/portraitLooks.js` の `LASH_COLOR`。ほかの子は、黒に近い濃い色のまま。', '',
    '| 子 | 出る場所 | まつ毛の色 | わけ |', '|---|---|---|---|', ...Object.entries(LASH_COLOR).map(([id, c]) => `| ${spriteEntry(id).d.name}（${id}） | ${placeOf(id)} | ${c.name}（${c.color}・ふちは ${c.deep}） | ${c.why} |`), '',
    '## 型', '', '「攻める・誘う・やられ」は、いつもの顔からの変わり方。', '', '| 型 | どんな子 | 人数 | 攻める・技 | 誘う・見せる | やられ・お願い |', '|---|---|---|---|---|---|',
    ...Object.entries(FACE_TYPES).map(([k, t]) => `| **${t.label}** | ${t.of} | ${of(k).length} | ${['aim', 'lure', 'hurt'].map((x) => t.scenes[x][0]).join(' | ')} |`), '',
    ...Object.entries(FACE_TYPES).flatMap(([k, t]) => [`## ${t.label}（${of(k).length} 人）`, '', '| 子 | 出る場所 | 性格 | 目 | 眉 | 口 | この子だけのくせ |', '|---|---|---|---|---|---|---|',
      ...of(k).map((id) => `| ${spriteEntry(id).d.name}（${id}） | ${placeOf(id)} | ${FACE_OF[id][1]} | ${face(id).join(' | ')} | ${FACE_OF[id][2]} |`), '']),
    '## 部品の一覧', '', '数字は、1 コマ 横 216×縦 324 の画素。片目は横 15×縦 13、顔の幅は 43。', '',
    ...[['lid', '上まぶたの下がり方', LID, (k, v) => v[0], (v) => `${v[2]}（見える虹彩の高さ ${v[1]}）`], ['line', '上まぶたの線', LID_LINE, (k) => LINE[k], (v) => v], ['low', '下まぶた', LOW_LID, (k) => LOW[k], (v) => v[1]], ['gaze', '黒目', GAZE, (k) => LOOK[k], (v) => v], ['uneven', '左右の差', UNEVEN, (k) => GAP[k], (v) => v[1]], ['brow', '眉', BROW, (k) => BROWS[k], (v) => v], ['mouth', '口', MOUTH, (k, v) => v[0], (v) => v[3]], ['lip', '唇', LIP, (k) => ({ 厚: '厚い', 並: 'ふつう', 薄: 'うすい' })[k], (v) => v], ['add', '口に足す物', MOUTH_ADD, (k) => WEAR[k], (v) => v]]
      .flatMap(([key, t, o, name, text]) => [`### ${t}`, '', '| 名前 | 作り | 人数 |', '|---|---|---|', ...list(key, o, name, text), ''])].join('\n');
}

/** はじめに 1 人だけ試す子：左右が同じ形で、大きさ・服・花のずれを確かめやすい */
const LAGOON_FIRST = 'ferryCaptain';
/** 花ひらく水の都の 15 人の、入口のページ（2026-12-30） */
export function lagoonReadme() {
  const ids = Object.keys(LAGOON_DESIGNS), HAND = { left: '左', right: '右' }, first = LAGOON_DESIGNS[LAGOON_FIRST].name, one = promptMotions(LAGOON_FIRST);
  return ['# 花ひらく水の都の 15 人：絵の依頼', '',
    '`node tools/sprite-prompts.mjs` で作り直せる（手で直さない）。もとは `src/data/lagoonGirlDesigns.js`。', '',
    ids.some(noArt) ? 'どの子も、はじめて描く。ゲームでは、絵が届くまで、ほかの子の絵を借りて出る。' : '**15 人とも、絵が届いて、ゲームに入っている**（2026-12-31）。このページは、描き直しと、しぐさの絵（③）を足すときに使う。', '',
    '## 15 人に共通', '',
    '- **服で、しっかり覆う。** 肌が見えるのは、顔・首・手だけ。体の部位を強調しない。女の子らしさは、手つき・表情・小物で見せる。',
    '- **頭身は約 4**。頭と顔の大きさは、画素数で書いてある。前髪で目を隠さない。',
    '- **花は、その子の飾りどころに 1 つ。** 葉は描かない（髪を緑で描くため、髪のほかに緑を使わない）。',
    '- **片側だけの飾りにしない。** ゲームで左右を反転して使う。',
    '- 立ち姿で使う手は、15 人で左右が半分ずつになるように決めてある。', '',
    '## 頼みかた', '',
    `1. **はじめに、${first}の立ち絵（1 番）だけを頼み、大きさ・服・花を確かめる。** よければ、ほかの子へ進む。`,
    '2. 1 人につき、文書は 3 つ。**立ち姿 → 歩き・攻撃・技 → 斜めの歩き** の順に頼む。1 番の立ち絵が、その子のほかの絵ぜんぶの見本になる。',
    '3. 1 回に、絵を 1 枚だけ。大きさは、1 コマが横 216×縦 324 ピクセル。',
    '4. できた絵は `work/redraw/<ID>/a/`（2 つ目の髪型は `b/`）に置く。',
    `5. 拘束の 3 枚は、立ち姿ができてから \`npm run sprite -- pack <ID> bind_side\` などで依頼文を作る。`, '',
    '## 一覧', '', '「手」は、立ち姿でおもに使う手（画面で見て）。', '',
    '| 番号 | 子 | 服の色 | 花 | 手 | 性格 | 1. 立ち姿 | 2. 歩き・攻撃・技 | 3. 斜め |', '|---|---|---|---|---|---|---|---|---|',
    ...ids.map((id, i) => { const d = LAGOON_DESIGNS[id]; return `| ${i + 1} | ${d.name} | ${d.colors} | ${d.flower} | ${HAND[d.hand] ?? '両手'} | ${faceOf(id).label} | [立ち姿](../idle-pose/${id}.md) | [${one.length - 1} 種類](${id}.md) | [斜め](../walk8/${id}.md) |`; }), '',
    '## 渡す文（はじめの 1 人）', '', '```',
    `docs/girls/prompts/idle-pose/${LAGOON_FIRST}.md の「1. 新しい立ち絵」の依頼文のとおりに、絵を 1 枚描いてください。`,
    '見本は docs/girls/prompts/ideal/proportions.png です。合わせるのは、頭身と、体の太さの比率と、塗り方だけです。服・髪・顔・色・ポーズは、依頼文のとおりにしてください。',
    `大きさは横 216×縦 324 ピクセル、背景は #ff00ff の 1 色です。できた絵は ${redrawDir(`${LAGOON_FIRST}/a`)}/idle.png に置いてください。`,
    '頭のてっぺん・あご・足の裏の行を測って、依頼文の【大きさ】と 2 画素より大きくずれていたら、直してから渡してください。', '```', ''].join('\n');
}

function writeAll() {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'girls', 'prompts');
  const groups = {};
  let all = 0;
  for (const id of allSpriteIds()) {
    const entry = spriteEntry(id);
    const dir = path.join(root, entry.group);
    fs.mkdirSync(dir, { recursive: true });
    const r = doc(id);
    fs.writeFileSync(path.join(dir, `${id}.md`), r.text);
    all += r.total;
    (groups[entry.group] ??= []).push(`- [${entry.d.name}（${id}）](${entry.group}/${id}.md)：${r.kinds} 種類 ${r.total} コマ`);
  }
  const readme = ['# ドット絵の依頼文（全キャラ）', '',
    '2026-12-08 に全員分を作り直した。`node tools/sprite-prompts.mjs` で作り直せる。1 つだけ見るときは `npm run sprite -- prompt <ID> <モーション>`。', '',
    '## 全員共通の決まり（src/data/spriteStyle.js）', '',
    '- **顔の大きさは全員同じ**（2026-12-27。`src/data/faceSize.js`）：頭の高さ・顔の幅・両目の間・目の大きさを、画素数で書いてある。顔の形（卵形・丸顔・面長・あごの小さい顔）は子ごとに少しちがうが、広さは同じ。ゲームは子ごとの身長の倍率を絵ごと掛けるので、**背の高い子は頭を少し小さく、背の低い子は少し大きく**頼む。ゲームに出たときに、背の高さはちがっても、顔の大きさがそろう。背中を向けてふり返るコマは、顔が少し小さく見えてよい（約 4.3 頭身まで）。頭身は約 4（3.8〜4.3。2026-12-30）。',
    '- **同じタッチ**：輪郭は暗い色の 1 ドット、陰影は 3 段（髪は緑の 5 色、瞳は 3 段の虹彩）、肌の色も全員同じ。1 ドット＝仕上がりの 1 ピクセル。',
    '- **目は作りこむ**（2026-12-27。`src/data/portraitLooks.js` の `EYE_RULES`）：二重の線・太い上まつげ・3 段の虹彩・縦長の瞳孔・光 2 つ・下まつげ。形と色は子ごとにちがう。まつ毛に色のある子は、少しだけ（`LASH_COLOR`。2026-12-29）。',
    `- **理想の体つきの見本**（2026-12-30 に入れかえた。依頼文にも場所を書いてある）：${S.IDEAL_REFS.map((r) => r.name).join('・')}。`,
    `  - [ideal/proportions.png](ideal/proportions.png)：正面の姿に、頭のてっぺん・あご・くびれ・ひざ・足の裏の線。${S.IDEAL_REFS.map((r) => `[ideal/${r.id}.png](ideal/${r.id}.png)`).join('・')}：正面・横・背面（背面の無い子もいる）。元の絵は ${S.IDEAL_REFS.map((r) => `\`${r.sheet}\``).join('・')}（作り直し：\`node tools/ideal-docs.mjs\`）。`,
    '  - 比率（頭＝てっぺんからあごまで。耳・お団子・帽子は含めない。頭と顔の大きさは、上の画素数が優先）：頭は身長の約25%（約 4頭身）／足の裏から測って、くびれ 約55%・股 約45%・ひざ 約25%の高さ／顔の幅は頭の高さの約3/4・こめかみの髪の幅は頭の高さくらい／頭の上の耳や飾りは頭の高さの1/3まで／胸の幅は顔の幅の約1.2倍・厚みは頭の半分／ウエストは顔の幅の約0.85・腰とお尻は顔の幅の1.4〜1.6倍（肩より広い）／太もも 1 本は顔の幅の約0.6で、左右が触れ合う。',
    '- **攻撃は打撃にしない**：殴る・蹴る・叩く・ひっかく・武器で打つのは主人公と冒険者だけ。女の子の攻撃のコマは、チャームポイント（胸・お尻・脚・唇・手）を見せつけて押し当てる・触れる・キスしに行く形（`ATTACK_POSES`・`ATTACK_UP_POSES`・打撃だった子の直し `ATTACK_REVISIONS`）。',
    '- **拘束は、静かに「つかまえている」絵**（2026-12-18 作り直し）：参考パックの依頼文には性的な言葉を使わない。部位ごとに、抱きしめる・耳もとに顔を寄せる・手をつかまえる・背中で寄りかかる・通せんぼ。2 コマの差は息づかいくらい（2〜4 ドット。足・体の向き・大きさは同じ）。全員分は `npm run sprite -- packs` で `work/<ID>/pack/<モーション>/` に作る（`src/data/spriteStyle.js` の `BIND_PLAIN_POSES`・`BIND_MOTION_RULE`）。',
    '- **女の子はむちむちに**：太ももは触れ合うくらい太く、お尻は丸く大きく、腰は細く。服は体に沿わせて、体のラインが見えるように（体の前を隠すマント・ローブにしない）。',
    '- **上から目線をやめる**：見下ろす・あごを上げる顔は使わない（文も置き換えた）。眉は全員、困り眉ぎみ（2026-12-18）。',
    `- **表情は性格に合わせる**（2026-12-28。\`src/data/faceTypes.js\`・表は [docs/face-table.md](../../face-table.md)）：${Object.keys(FACE_TYPES).length} の型（${Object.values(FACE_TYPES).map((t) => t.label).join('・')}）で気持ちと場面ごとの変わり方を決め、目・眉・口・首の作りは、1 人ずつ部品（\`src/data/faceParts.js\`。2026-12-31）で決める。同じ顔の子はいない。甘サドの顔は「${FACE_TYPES.tease.label}」の子だけ。仲間 7 人は、いまの表情のまま。`,
    '- **頬の赤みは描かない**（2026-12-18）：チーク・赤い丸・斜線は無し。照れ・うっとりは、眉と目と口の形で見せる。元の表に「頬が赤い」「頬を染めて」が残っていても、依頼文にするときに取りのぞく（`src/data/spriteStyle.js` の `noBlush`）。狐の隈取り・紅の線のような化粧は残す。',
    '- **縦に引きのばさない**（2026-12-18）：顔はあごをとがらせない丸みのある形、首・胴は短く。縦長に描かれやすい子（ねこみみメイド）は `TALL_PRONE` で、もっと強く言う。それでも縦に伸びた絵は、組み込み（`npm run sprite -- build`）で、idle の比率（頭の幅に対する体の高さ）に合わせて縦だけ縮めて戻す（`TALL_PRONE` の子は自動。ほかの子は `scale.json` に `"squash": "auto"`、手で決めるなら `"squash": { "walk_side": 0.9 }`）。',
    '- **髪型は 1 人ずつ決めてある**（2026-12-27。`src/data/hairPlan.js`）：形（45 種類）・長さ・前髪（10 種類）を決めて、同じステージでかぶらないようにした。短くても、あごより下まで。耳とえり足の出る短い髪・外はね・ばさばさの毛先にしない。髪は 5 色で、束・すじ・光の帯まで描く（`HAIR_SHAPE_RULES`・`HAIR_PAINT_RULES`）。仲間 7 人・堕ちた仲間・行商ちゃん・満員のお姉さんは、いまの髪型のまま。',
    `- **2 つ目の髪型では、服も着がえる**（2026-12-31、利用者の決定。\`src/data/secondOutfits.js\`）：お城の組の ${Object.keys(OUTFIT2).length} 人。1 つ目の髪型は、一枚絵と同じ服のまま。${Object.entries(OUTFIT2).map(([id, o]) => `${spriteEntry(id).d.name}＝${o.name}`).join('・')}。`,
    '- **服は体のラインが出るもの**（2026-12-18）：体に張りつく薄い布・ニット・レオタード。上着は短め、スカートはタイトか短め。',
    '- **お尻の子のポーズは子ごとに別**（2026-12-18）：後ろ向きの待機・技の予告・攻撃が全員同じだったので、`HIP_POSES` で一人ずつ変えた。',
    '- **部位別ポーズは子ごとにバリエーション**（2026-12-22）：固有ポーズが無いモーション（待機・歩き・攻撃・誘惑・被弾・命乞い・倒れ・必殺技・技の予告）は、部位ごとに 3 通りのバリエーションから、キャラ ID とモーションのハッシュで 1 つ選ぶ（`src/data/spriteStyle.js` の `*_VARIANTS`・`pickVariant`）。同じ部位の子どうしでもポーズが被りにくい。固有ポーズがある子は今までどおり固有が勝つ。',
    '- **胸の大きい子を強調**：胸がいちばんの魅力の子は爆乳で、歩き・攻撃のコマで胸がゆれる。ほかに胸も魅力の子は「胸も大きい」。',
    '- **絵の置き場所の名前は、前の髪型のまま**：描き直しで髪型が変わっても、フォルダの名前（`long`・`twin_tail` など）は変えない。',
    '- **コマを足した**：全員に「上向きの攻撃（attack_up）」と「技の予告（skill_tell）」。技に合わせて、吐息・踏みつけ・お尻・キス・魔法・分身・運ぶのコマを、その技を持つ子だけに（`src/data/motions.js` の `SKILL_MOTIONS`）。絵が無いあいだは、前のコマで代わりに見せる。',
    '- **元絵の大きさ**（2026-12-26）：1 コマは、横 216×縦 324 ピクセル。コマの数だけ横につなぐ（2 コマ 432×324・3 コマ 648×324・4 コマ 864×324）。身長は 324 の 70%、足元は下から 15%。64×96 は、ゲームの中で描く大きさで、元絵の大きさではない（数は `src/data/characterDesigns.js` の `SOURCE_FRAME`）。',
    '- **耳・羽・帽子は身長に数えない**：依頼文で「身長は頭のてっぺんまで」と頼む。組み込み（npm run sprite -- build）は、緑の髪のてっぺんから足元までを体の高さとして大きさを決め、耳・羽のぶんはコマを上・横へ広げる（体は小さくならない）。帽子・ヴェールで髪が隠れる子は `src/data/spriteBody.js` の HEAD_COVER、緑の髪でない子は ORNAMENT_TOP。',
    '- **身長の差はゲームで付ける**：依頼は全員同じ身長（227 画素）。子ごとの倍率（0.94〜1.06）は `src/data/spriteBody.js` の HEIGHT_K（足元はそのまま）。頭も同じ倍率になるので、頭と顔の画素数は、倍率で割って頼む。',
    '- **拘束は別**：bind_side・bind_down・bind_up・bound は、参考パック（`npm run sprite -- pack <ID> <モーション>`）で作る。ここの依頼文には入れていない。', '  - **いま足りない拘束コマは [bind/README.md](bind/README.md)**（2026-12-23）：依頼文と見本の絵を、そのまま使える形で置いてある（`npm run bind-docs`）。前に渡した参考パックは使わない。',
    '- **斜めの歩きは別**（2026-12-26。8 方向）：walk_diag_down・walk_diag_up は、向きと足の出し方の見本を添えて頼む。[walk8/README.md](walk8/README.md)（`node tools/walk8-docs.mjs` で作り直せる）。主人公と仲間 7 人は組み込み済み。敵の女の子・堕ちた仲間・行商ちゃん・冒険者の依頼書も、全員分ある。',
    '- **待機のポーズは、いまの絵が基準**（2026-12-27）：待機を描き直すときは、いまの待機の絵（`idle-pose/img/<ID>/now.png`）を添付して、同じポーズにする。部位ごとの決まり文句（みんな片足重心）はやめた。引きつぐのは、ポーズ・服・持ち物。髪・目・顔の大きさは、文と数字のとおりに新しく描く。まだ絵が無い新しい子だけ、性格に合う足の置き方を選ぶ（`src/data/portraitLooks.js` の `IDLE_STANCE`）。',
    '- **攻撃をなめらかにする絵は別**（2026-12-31。いまは主人公の横だけ）：描いてもらわない。いまある絵を部品に切って、`node tools/attack-more.mjs` が間のコマを作る（[hero-blade.md](../../hero-blade.md)）。',
    '- **できた絵の一部だけの描き直しは別**（2026-12-28）：[redo/README.md](redo/README.md)（`node tools/redo-docs.mjs` で作り直せる）。届いた絵のうち、道具で直せなかったコマだけを、見本の絵を付けて頼む。',
    '- **4 頭身に近づける描き直しは別**（2026-12-30）：頭が小さい子と、顔を描き直す子など。一覧はリンク先。その子たちは、ここの依頼文を使わず、[remake/README.md](remake/README.md)（`node tools/remake-docs.mjs` で作り直せる）で頼む。',
    '- **片目を隠す前髪をやめる直しも別**（2026-12-30）：8 人。前髪と隠れていた目だけを直す → [bangs/README.md](bangs/README.md)。これから描く絵は、どの子も、前髪で目を隠さない。',
    '- **描き直しは、立ち絵から**（2026-12-27）：[idle-pose/README.md](idle-pose/README.md) の順に、待機 → 向きちがいの立ち姿 → かわいいポーズ → 2 つ目の髪型。そのあと、ここの依頼文で、歩き・攻撃・技を頼む。できた絵は、組み込むまで `work/redraw/<ID>/` に置く。',
    '- **花ひらく水の都の 15 人**（2026-12-30。`src/data/lagoonGirlDesigns.js`）：2026-12-31 に、15 人とも絵を組み込んだ。入口は [lagoon/README.md](lagoon/README.md)。体つき・攻撃・歩きの文は、ほかの子とちがう（`spriteStyle.js` の `…_PLAIN`）：頭身と大きさは全員と同じで、**全身を服で覆い、体の部位を強調せず、手つき・小物・表情で見せる**。',
    `- **頼む順**（2026-12-28。\`src/data/drawOrder.js\`）：${DRAW_ORDER.map((s) => `${s.mark} ${s.title}（${s.why}）`).join(' → ')}。1 人ずつの表は、その子の文書の「頼む順」。2 つ目の髪型は ③。① と ② がそろったら、1 つ目の髪型だけでゲームに組み込める。`,
    '- **立ち姿を増やす絵は別**（2026-12-27）：横や後ろを向いても棒立ちにならない「向きちがいの立ち姿」と、1 人 2 つの「かわいいポーズ」。[idle-pose/README.md](idle-pose/README.md)（`node tools/idle-pose-docs.mjs` で作り直せる）。', ''];
  for (const [g, rows] of Object.entries(groups)) readme.push(`## ${GROUP_TITLE[g] ?? g}`, '', ...rows, '');
  readme.push(`合計 ${all} コマ（髪型 2 つの子は、2 つ目は 1 つ目の絵の髪を描き変えるだけ。着がえる子は、髪と服）。`, '');
  fs.writeFileSync(path.join(root, 'README.md'), readme.join('\n'));
  fs.writeFileSync(path.join(root, 'lagoon', 'README.md'), lagoonReadme());
  fs.writeFileSync(path.join(root, '..', '..', 'face-table.md'), faceTable());
  console.log(`docs/girls/prompts/ に ${allSpriteIds().length} 人分を書きました（合計 ${all} コマ）`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) writeAll();
