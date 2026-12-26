// File: tools/sprite-prompts.mjs
// 全キャラのドット絵の依頼文を作る（2026-12-08。全員の絵を刷新するための版）。
//   女の子 77 人（ステージ 1〜4：girlSpriteDesigns.js／最後のステージ：finalGirlDesigns.js／堕ちた仲間：companionDesigns.js）、
//   召喚の子 7 人（summonGirlDesigns.js。2026-12-12）、東洋のステージの子 6 人（eastGirlDesigns.js。2026-12-15）、
//   サキュバス学園の子 23 人（academyGirlDesigns.js。2026-12-18。見出しに、その子の技の名前 labels を出す）、
//   仲間 3 人、主人公・冒険者の男 9 人・行商ちゃん（castDesigns.js）。
//   全員共通の決まり（同じタッチ・約 3.6頭身・むちむち・困り眉・胸の強調・髪型の見直し）は src/data/spriteStyle.js。
//   拘束（bind_*・bound）は、参考パック（npm run sprite -- pack <ID> <モーション>）で別に作るので、ここには入れない。
//
//   node tools/sprite-prompts.mjs           → docs/girls/prompts/<stage1〜4|final|summon|east|academy|companions|cast>/<ID>.md と README.md を書き直す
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
import { CAST_DESIGNS } from '../src/data/castDesigns.js';
import { ENEMIES } from '../src/data/enemies.js';
import { MOTIONS_BY_ID, motionsFor, SPRITE_SOURCES } from '../src/data/motions.js';
import { canvasSpec, FEET_LINE_PCT, SOURCE_FRAME } from '../src/data/characterDesigns.js';
import * as S from '../src/data/spriteStyle.js';
import { PORTRAIT_FACE, PORTRAIT_REDESIGN } from '../src/data/portraitRefs.js';
import { PORTRAIT_EYES, EYE_RULES, OUTFIT_RULES, OUTFIT_MOTIF, IDLE_STANCE, IDLE_BACK, idleIsBack } from '../src/data/portraitLooks.js';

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

const attrOf = (id) => ENEMY_BY_ID[id]?.attr ?? SUMMON_DESIGNS[id]?.attr ?? EAST_DESIGNS[id]?.attr ?? ACADEMY_DESIGNS[id]?.attr ?? (COMPANION_DESIGNS[id] ? 'bust' : 'all');
/** 待機が後ろ向き（肩越しにふり返る）の子か（2026-12-09。src/data/portraitLooks.js） */
export const backIdle = (id) => Boolean(PORTRAIT_FACE[id] && idleIsBack(attrOf(id)));
const hairOf = (id, d) => {
  if (!d.hair || typeof d.hair !== 'object') return null;
  const h = S.revisedHair(id, d.hair);
  const p = d.portraitHair ?? {};
  return { a: { ...h.a, ...(p.a ?? {}) }, b: { ...h.b, ...(p.b ?? {}) } };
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
  const poses = basePoses(id, entry, mid);
  return entry.kind !== 'man' && ATTACK_MIDS.has(mid) ? girlAttack(id, mid, poses) : poses;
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

function characterLines(id, entry, style) {
  const { d, kind } = entry;
  const L = ['', '【キャラクター】', `- ${S.fixLook(d.who)}`];
  if (d.charm) L.push(`- ${S.fixLook(d.charm)}`);
  if (d.eyes) L.push(`- ${d.eyes}`);
  if (d.mood) L.push(...d.mood);   // その子たちに共通の雰囲気（2026-12-26。エロ味方の「甘サド」）
  if (kind === 'man') {
    L.push(...d.look.map(S.fixOutfit));
  } else {
    if (kind === 'castGirl') L.push(`- 髪: ${d.hair}`);
    else L.push(`- 髪: ${hairOf(id, d)[style].text}`, ...S.HAIR_KEY);
    L.push(...(d.extra ?? []).map((x) => `- ${S.fixLook(x)}`), ...d.look.map(S.fixOutfit));
    const emph = d.emphasis ? d.emphasis.map((k) => S.EMPHASIS[k]) : S.emphasisLines(id, ENEMY_BY_ID[id]);
    L.push(...emph);
    if (PORTRAIT_FACE[id]) {
      const [eyes, mouth, gesture] = PORTRAIT_FACE[id];
      L.push('- この子だけの表情（ほかの子と同じ笑顔にしない。立ち姿は、ポーズの文より、この顔としぐさを優先する。ほかのコマでも、目と口の形のくせは残す）:',
        `  ・目つき: ${eyes}。`, `  ・口: ${mouth}。`, `  ・しぐさ・顔の向き: ${gesture}${backIdle(id) ? '（待機だけは後ろ向き。ふり返る形を優先する）' : ''}。`);
    }
    // 2026-12-09：その子だけの目のタッチ（一枚絵から）。誰が誰か、目で分かるように
    if (PORTRAIT_EYES[id]) {
      const [shape, iris, mark] = PORTRAIT_EYES[id];
      L.push('- この子の目のタッチ（ほかの子と描き分ける。どのコマでも同じ目にする）:', `  ・目の形: ${shape}。`, `  ・虹彩と光: ${iris}。`, `  ・まつげ・目元: ${mark}。`);
    }
    if (kind !== 'man') {
      L.push(...EYE_RULES, ...OUTFIT_RULES);
      L.push(`  ・この子の飾りどころ: ${d.motif ?? OUTFIT_MOTIF[attrOf(id)] ?? OUTFIT_MOTIF.all}。`);   // motif：その子だけの飾りどころ（2026-12-10。エロ味方の、受けついだ形見）
    }
    if (S.NARROW_SHOULDERS.has(id)) L.push(S.SHOULDER_FIX);
    if (S.TALL_PRONE.has(id)) L.push(...S.TALL_FIX);   // 顔や体が縦長に描かれやすい子（2026-12-18）   // 肩幅が広く描かれやすい子（2026-12-10）
    if (S.MEAN_GIRLS.has(id) || kind === 'castGirl') L.push(S.MEAN_BROWS);
  }
  L.push(`- 描かない物: ${Array.isArray(d.none) ? d.none.join('、') : d.none}`);
  if (d.cover) L.push(`- ${d.cover}`);
  L.push('- 左右対称に近いデザインにする（反転して使うため）。');
  return L;
}

// 2026-12-08：耳・羽のある子が小さく描かれないように（身長は頭のてっぺんまで。飾りは数えない）
export const HEIGHT_RULE = '- 身長は、足元から頭のてっぺん（髪の上）までで測る。うさぎ・猫・狐の耳、角、羽、カチューシャ、帽子、浮いた輪は身長に数えず、その上・横にはみ出してよい（画像の端には触れない）。耳や羽があっても、体を小さくしない。羽は体の幅の1.5倍まで。';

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
    L.push(`- 添付の参考画像は、堕ちる前の${COMPANION_DESIGNS[d.base].name}の立ち姿のドット絵。同じ顔・同じ髪型・同じドットの粗さで、頭身と体つきは下の見本の 3 人に合わせて（添付の絵と頭身が違えば、顔の形はそのままで、見本に合わせて直す）、下の【キャラクター】の姿（淫魔に堕ちた姿）に描き変える。`);
  } else if (mid !== 'idle') {
    L.push('- 添付の立ち姿のドット絵と、まったく同じキャラクター・同じ配色・同じドットの粗さ・同じ肩幅・同じ頭身で描く（添付の絵の頭身が下の見本の 3 人と違えば、顔の形はそのままで、見本に合わせて直す）。');
  } else {
    L.push('- 添付の「絵柄の見本」があれば、その絵とまったく同じタッチ（ドットの粗さ・輪郭線・陰影の段数・目の描き方）で描く。見本のキャラの服や髪はまねしない。');
  }
  L.push(...(kind === 'man' ? S.IDEAL_NOTE_MAN : S.IDEAL_NOTE));
  L.push('', '【背景】', ...S.STYLE_BACKGROUND, '', '【絵柄】', ...S.STYLE_PIXEL,
    ...(kind === 'man' ? S.BODY_MAN : kind === 'fallen' ? [...S.BODY_GIRL, ...S.BODY_FALLEN_EXTRA] : S.BODY_GIRL),
    ...characterLines(id, entry, style),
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
  if (idleBackNow) L.push(`- ${S.HIP_POSES[id]?.idle ?? IDLE_BACK}。`, ...(d.back ? [`  （後ろ姿で見える物: ${d.back}）`] : []));
  else if (S.BACK_MOTIONS.has(mid)) L.push('- 向き: 背面（後ろ姿）。髪型の後ろ姿をはっきり描く。', ...(d.back ? [`  （後ろ姿で見える物: ${d.back}）`] : []));
  else if (S.SIDE_MOTIONS.has(mid)) L.push('- 向き: 右向き（真横）。体のラインが横からはっきり分かるようにする（胸とお尻の丸みの輪郭）。');
  else if (m.draw === 4) L.push('- 向き: 正面。繰り返し再生するので、1コマ目と4コマ目は近い形にする。');
  else if (mid.startsWith('gesture_')) L.push('- 向き: 正面。1コマ目→2コマ目→1コマ目と戻して再生するので、なめらかにつながる形にする。');
  else L.push(mid === 'idle' && kind !== 'man' ? '- 向き: 正面（こちら向き）。少しポーズをつけてよい（体の向きは正面のまま）。' : '- 向き: 正面（こちら向き）。体を斜めにしない。');
  const poses = posesOf(id, entry, mid);
  if (idleBackNow) L.push('- 待機の立ち姿。後ろ向きでも、顔・髪の前・服の前の色と形が分かるくらい、ふり返る（ほかのコマの見本にもなる）。');
  else if (m.draw === 1) L.push(`- ${poses[0]}`);
  else poses.slice(0, m.draw).forEach((p, i) => L.push(`  ${i + 1}コマ目: ${p}`));
  if (mid === 'idle' && kind !== 'man' && kind !== 'castGirl' && !idleBackNow) L.push(`- 立ち姿のポーズ: ${IDLE_STANCE[attrOf(id)] ?? IDLE_STANCE.all}。`);
  if (kind !== 'man' && ATTACK_MIDS.has(mid)) L.push(S.ATTACK_RULE(S.PART_NAME[attrOf(id)] ?? S.PART_NAME.all));
  if (kind !== 'man' && mid.startsWith('walk_')) L.push(S.WALK_RULE(S.PART_NAME[attrOf(id)] ?? S.PART_NAME.all));
  if (kind !== 'man' && mid === 'charm') L.push(S.CHARM_RULE(S.PART_NAME[attrOf(id)] ?? S.PART_NAME.all));
  if (kind !== 'man') L.push(S.NO_UNDRESS);
  L.push(S.EFFECT_NOTE);
  return S.noBlush(L.join('\n'));   // 2026-12-18：頬の赤みは、依頼文から消す
}

/** 2 つ目の髪型：1 つ目の同じポーズの絵を添付して、髪だけ描き変える */
export function spriteStyle2Prompt(id) {
  const { d } = spriteEntry(id);
  return ['【共通の指示】',
    '- 画像生成機能で、画像を1枚だけ出力する。表・コード・文字での出力は禁止。説明文や感想も不要。',
    '- 添付のドット絵と、まったく同じキャラクター・同じポーズ・同じ配色・同じドットの粗さ・同じ頭身（約 3.6頭身）で描く。',
    '- 髪型だけを、次のものに変える。体の大きさ・位置・足元の高さ・頭の位置・顔・服・コマの数と並びは、添付の絵から1ドットも変えない。',
    `- 仕上がりの画像サイズ（ピクセル数）も、添付の絵と同じにする（1コマは横${SOURCE_FRAME.w}×縦${SOURCE_FRAME.h}ピクセル。これより小さい画像に縮めない）。`,
    ...S.STYLE_BACKGROUND, S.NO_KEY_COLOR,
    '- アンチエイリアス・ぼかし・グラデーション・半透明は使わない。',
    '', '【新しい髪型】', `- 髪: ${hairOf(id, d).b.text}`, ...S.HAIR_KEY,
    '- 後ろ姿・横向きのコマでは、この髪型の後ろ・横から見た形を描く。'].join('\n');
}

/** 保存先（work/ からの相対） */
export function saveDir(id, style = 'a') {
  const entry = spriteEntry(id);
  if (!entry || entry.kind === 'man' || entry.kind === 'castGirl') return SPRITE_SOURCES[id] ?? id;
  return `${id}/${hairDir(id, entry.d, style)}`;
}

export const GROUP_TITLE = {
  stage1: 'ステージ 1 の女の子', stage2: 'ステージ 2 の女の子', stage3: 'ステージ 3 の女の子', stage4: 'ステージ 4 の女の子',
  final: '最後のステージの女の子', summon: '召喚の子', east: '東洋のステージの女の子（docs/new-girls-2/design.md）', academy: 'サキュバス学園の女の子（docs/academy/design.md）', companions: '仲間と、堕ちた仲間', cast: '主人公・冒険者・行商ちゃん'
};

function doc(id) {
  const entry = spriteEntry(id);
  const { d, kind } = entry;
  const mids = promptMotions(id);
  const total = mids.reduce((a, mid) => a + MOTIONS_BY_ID[mid].draw, 0);
  const twoStyles = Boolean(hairOf(id, d));
  const labelOf = (mid) => (d.labels?.[mid] ? `${MOTIONS_BY_ID[mid].label}＝${d.labels[mid]}` : MOTIONS_BY_ID[mid].label);   // その子の技の名前（学園の子。2026-12-18）
  const extra = mids.filter((mid) => MOTIONS_BY_ID[mid].optional && /^skill_(breath|stomp|hip|kiss|cast|clone|carry|tail)$/.test(mid));
  const L = [`# ドット絵の依頼文：${d.name}（${id}）`, '',
    `\`node tools/sprite-prompts.mjs\` で作り直せる（全員共通の決まり：\`src/data/spriteStyle.js\`）。**約 3.6頭身**（見本：\`docs/girls/prompts/ideal/\`）・全 ${mids.length} 種類 ${total} コマ${twoStyles ? '・髪型 2 つ' : ''}。拘束のコマは、参考パック（\`npm run sprite -- pack ${id} bind_side\` など）で別に作る。`, ''];
  if (extra.length) L.push(`この子の技に合わせて足したコマ：${extra.map((mid) => `${labelOf(mid)}（${mid}）`).join('・')}。無くてもゲームは動く（前のコマで代わりに見せる）。`, '');
  if (d.revise) L.push('**2026-12-26 に変えた所**（いまの絵は、変える前のもの。描き直すときは、待機の絵から作り直し、前の絵を見本にしない）：', '', ...d.revise.map((x) => `- ${x.replace(/（1-self\.png [^）]*）/g, '').replace('1-self.png にある所は、', '前の絵にあった所は、')}。`), '');
  L.push('## 使い方', '');
  const first = kind === 'fallen'
    ? `最初に待機（idle）を作る。そのときは、堕ちる前の${COMPANION_DESIGNS[d.base].name}の待機の絵（\`work/${saveDir(d.base)}/idle.png\`）を添付する。2 枚目からは、できた待機の絵を添付する。`
    : '最初に待機（idle）を作る。頭身・体つきの見本はリポジトリの `docs/girls/prompts/ideal/`（`proportions.png`・`skirtMaid.png`・`oldFox.png`・`tamer.png`）。添付できるなら `proportions.png` を「絵柄の見本」として添付する。2 枚目からは、毎回その子の待機の絵を添付する。';
  const backNote = backIdle(id) ? 'この子の待機は**後ろ向き**（お尻がチャームポイント）。正面のコマを頼むときは、待機の絵に加えて、できていれば「歩き（正面）」の絵も添付する（正面の顔と服の見本）。' : null;
  if (twoStyles) {
    const h = hairOf(id, d);
    L.push(`1. **1 つ目の髪型（${h.a.label}）**から作る。下の文を、1 回に 1 つずつ ChatGPT に貼る。`, `   - ${first}`, ...(backNote ? [`   - ${backNote}`] : []), `   - 保存先：\`work/${saveDir(id, 'a')}/<ファイル名>\``,
      `2. **2 つ目の髪型（${h.b.label}）**は、1 つ目の同じポーズの絵を添付して、髪だけ描き変えてもらう。`, `   - 保存先：\`work/${saveDir(id, 'b')}/<ファイル名>\``);
  } else {
    L.push('1. 下の文を、1 回に 1 つずつ ChatGPT に貼る。', `   - ${first}`, ...(backNote ? [`   - ${backNote}`] : []), `   - 保存先：\`work/${saveDir(id)}/<ファイル名>\``);
  }
  L.push('3. 横に並べたコマが崩れたら、1 コマずつ（1 枚を横 216×縦 324 ピクセルで）頼み、`walk_side_1.png` `walk_side_2.png` …の名前で保存する。',
    '4. 絵の大きさは、**1 コマが横 216×縦 324 ピクセル**（2 コマなら 432×324、3 コマなら 648×324、4 コマなら 864×324）。64×96 などの小さい絵で届いたら、組み込まずに、この大きさで描き直してもらう（小さい絵を引きのばしても、細かさは戻らない）。',
    '5. 待機の絵ができたら、まず `docs/girls/prompts/ideal/proportions.png` と並べて、**頭身（約 3.6）・顔の幅・胸とお尻と太ももの太さ**が見本の 3 人と同じかを確かめる。頭が大きければ「頭を少し小さく（頭の高さは身長の約28%、顔の幅は頭の高さの3/4）」、脚が長く細ければ「脚を短く太く（股は身長の約30%の高さ）」と足す。');
  if (kind !== 'man') L.push('6. 体が細く見えたら「胸とお尻をもっと大きく、太ももをむっちり、腰はもっと細く」と足す。眉がつり上がったら「眉を下げて困り眉に」と足す。',
    '   - 肩幅が広く・ごつく見えたら「肩幅をせまく、なで肩に。肩まわりの飾りと襟を小さく、袖は細く」と足す。それでも直らない子は `src/data/spriteStyle.js` の `NARROW_SHOULDERS` に ID を足して、`node tools/sprite-prompts.mjs` で作り直す（その子の文に、肩の注意が入る）。',
    '   - 飾りが多すぎたら「飾りを減らして、服の形と色だけに」と足す。');
  L.push(`7. そろったら \`npm run sprite -- build ${id}\`。`, '', '---', '');
  if (twoStyles) L.push(`## 1 つ目の髪型：${hairOf(id, d).a.label}`, '');
  mids.forEach((mid, i) => {
    const m = MOTIONS_BY_ID[mid];
    const att = mid === 'idle' ? (kind === 'fallen' ? `※堕ちる前の${COMPANION_DESIGNS[d.base].name}の待機の絵を添付` : '※絵柄の見本があれば添付') : '※待機の絵を添付';
    L.push(`### ${i + 1}. ${labelOf(mid)} ${mid}（${m.draw}コマ・${S.dirShort(mid)}${m.optional ? '・任意' : ''}）→ \`${mid}.png\`　${att}`, '', '```', spritePrompt(id, mid), '```', '');
  });
  if (twoStyles) {
    L.push(`## 2 つ目の髪型：${hairOf(id, d).b.label}`, '',
      `1 つ目の髪型の**同じポーズの絵**を添付して、次の文を貼る（${mids.length} 回。ファイル名は 1 つ目と同じ）。`, '',
      '```', spriteStyle2Prompt(id), '```', '');
  }
  return { text: L.join('\n'), total: total * (twoStyles ? 2 : 1), kinds: mids.length };
}

export function allSpriteIds() {
  return [...Object.keys(LEGACY_DESIGNS), ...Object.keys(FINAL_DESIGNS), ...Object.keys(SUMMON_DESIGNS), ...Object.keys(EAST_DESIGNS), ...Object.keys(ACADEMY_DESIGNS), ...Object.keys(COMPANION_DESIGNS), ...Object.keys(CAST_DESIGNS)];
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
    '- **同じタッチ・同じ等身**：全員 約 3.6頭身、同じ頭の大きさ・肩幅。輪郭は暗い色の 1 ドット、陰影は 3 段、目の描き方と肌の色も全員同じ。',
    '- **理想の体つきの見本**（2026-12-11。依頼文にも場所を書いてある）：たくし上げのメイド・千年の狐・なつかせ上手のトレーナー。',
    '  - [ideal/proportions.png](ideal/proportions.png)：3 人の立ち姿に、頭のてっぺん・あご・股・足の裏の線。[ideal/skirtMaid.png](ideal/skirtMaid.png)・[ideal/oldFox.png](ideal/oldFox.png)・[ideal/tamer.png](ideal/tamer.png)：正面・横・背面。元の絵は `public/assets/sprites/skirtMaid.a.png`・`oldFox.b.png`・`tamer.a.png`（作り直し：`work/make-ideal.mjs`）。',
    '  - 測った比率（頭＝てっぺんからあごまで。耳・お団子・帽子は含めない）：頭は身長の約28%（約 3.6頭身）／あご〜股 約1.5・股〜足の裏 約1.1（股は身長の約30%の高さ。脚は胴より短い）／顔の幅は頭の高さの約3/4・こめかみの髪の幅は頭の高さくらい／頭の上の耳や飾りは頭の高さの1/3まで／胸の幅は顔の幅くらい・厚みは頭の半分／ウエストは顔の幅の約0.7・腰とお尻は顔の幅の1.2〜1.4倍（肩より広い）／太もも 1 本は顔の幅の約半分で、左右が触れ合う。',
    '- **攻撃は打撃にしない**：殴る・蹴る・叩く・ひっかく・武器で打つのは主人公と冒険者だけ。女の子の攻撃のコマは、チャームポイント（胸・お尻・脚・唇・手）を見せつけて押し当てる・触れる・キスしに行く形（`ATTACK_POSES`・`ATTACK_UP_POSES`・打撃だった子の直し `ATTACK_REVISIONS`）。',
    '- **拘束は、静かに「つかまえている」絵**（2026-12-18 作り直し）：参考パックの依頼文には性的な言葉を使わない。部位ごとに、抱きしめる・耳もとに顔を寄せる・手をつかまえる・背中で寄りかかる・通せんぼ。2 コマの差は息づかいくらい（2〜4 ドット。足・体の向き・大きさは同じ）。全員分は `npm run sprite -- packs` で `work/<ID>/pack/<モーション>/` に作る（`src/data/spriteStyle.js` の `BIND_PLAIN_POSES`・`BIND_MOTION_RULE`）。',
    '- **女の子はむちむちに**：太ももは触れ合うくらい太く、お尻は丸く大きく、腰は細く。服は体に沿わせて、体のラインが見えるように（体の前を隠すマント・ローブにしない）。',
    '- **上から目線をやめる**：見下ろす・あごを上げる顔は使わない（文も置き換えた）。眉は全員、困り眉ぎみ（2026-12-18）。意地悪・強気な子は、はっきり困り眉。',
    '- **頬の赤みは描かない**（2026-12-18）：チーク・赤い丸・斜線は無し。照れ・うっとりは、眉と目と口の形で見せる。元の表に「頬が赤い」「頬を染めて」が残っていても、依頼文にするときに取りのぞく（`src/data/spriteStyle.js` の `noBlush`）。狐の隈取り・紅の線のような化粧は残す。',
    '- **縦に引きのばさない**（2026-12-18）：顔はあごをとがらせない丸みのある形、首・胴は短く。縦長に描かれやすい子（ねこみみメイド）は `TALL_PRONE` で、もっと強く言う。それでも縦に伸びた絵は、組み込み（`npm run sprite -- build`）で、idle の比率（頭の幅に対する体の高さ）に合わせて縦だけ縮めて戻す（`TALL_PRONE` の子は自動。ほかの子は `scale.json` に `"squash": "auto"`、手で決めるなら `"squash": { "walk_side": 0.9 }`）。',
    '- **髪型は一枚絵・文に忠実でなくてよい**（2026-12-18）：見やすく似合う形なら変えてよい（同じ子のコマどうしはそろえる）。',
    '- **服は体のラインが出るもの**（2026-12-18）：体に張りつく薄い布・ニット・レオタード。上着は短め、スカートはタイトか短め。',
    '- **お尻の子のポーズは子ごとに別**（2026-12-18）：後ろ向きの待機・技の予告・攻撃が全員同じだったので、`HIP_POSES` で一人ずつ変えた。',
    '- **部位別ポーズは子ごとにバリエーション**（2026-12-22）：固有ポーズが無いモーション（待機・歩き・攻撃・誘惑・被弾・命乞い・倒れ・必殺技・技の予告）は、部位ごとに 3 通りのバリエーションから、キャラ ID とモーションのハッシュで 1 つ選ぶ（`src/data/spriteStyle.js` の `*_VARIANTS`・`pickVariant`）。同じ部位の子どうしでもポーズが被りにくい。固有ポーズがある子は今までどおり固有が勝つ。',
    '- **胸の大きい子を強調**：胸がいちばんの魅力の子は爆乳で、歩き・攻撃のコマで胸がゆれる。ほかに胸も魅力の子は「胸も大きい」。',
    '- **髪型**：くせ毛・ウェーブを減らし、前髪あり・ストレートを増やした（`HAIR_REVISIONS`。絵の置き場所の名前は前のまま）。',
    '- **コマを足した**：全員に「上向きの攻撃（attack_up）」と「技の予告（skill_tell）」。技に合わせて、吐息・踏みつけ・お尻・キス・魔法・分身・運ぶのコマを、その技を持つ子だけに（`src/data/motions.js` の `SKILL_MOTIONS`）。絵が無いあいだは、前のコマで代わりに見せる。',
    '- **元絵の大きさ**（2026-12-26）：1 コマは、横 216×縦 324 ピクセル。コマの数だけ横につなぐ（2 コマ 432×324・3 コマ 648×324・4 コマ 864×324）。身長は 324 の 70%、足元は下から 15%。64×96 は、ゲームの中で描く大きさで、元絵の大きさではない（数は `src/data/characterDesigns.js` の `SOURCE_FRAME`）。',
    '- **耳・羽・帽子は身長に数えない**：依頼文で「身長は頭のてっぺんまで」と頼む。組み込み（npm run sprite -- build）は、緑の髪のてっぺんから足元までを体の高さとして大きさを決め、耳・羽のぶんはコマを上・横へ広げる（体は小さくならない）。帽子・ヴェールで髪が隠れる子は `src/data/spriteBody.js` の HEAD_COVER、緑の髪でない子は ORNAMENT_TOP。',
    '- **身長の差はゲームで付ける**：依頼は全員同じ身長。子ごとの倍率（0.94〜1.06）は `src/data/spriteBody.js` の HEIGHT_K（足元はそのまま、等身も崩れない）。',
    '- **拘束は別**：bind_side・bind_down・bind_up・bound は、参考パック（`npm run sprite -- pack <ID> <モーション>`）で作る。ここの依頼文には入れていない。', '  - **いま足りない拘束コマは [bind/README.md](bind/README.md)**（2026-12-23）：依頼文と見本の絵を、そのまま使える形で置いてある（`npm run bind-docs`）。前に渡した参考パックは使わない。',
    '- **斜めの歩きは別**（2026-12-26。8 方向）：walk_diag_down・walk_diag_up は、向きと足の出し方の見本を添えて頼む。[walk8/README.md](walk8/README.md)（`node tools/walk8-docs.mjs` で作り直せる）。主人公と仲間 7 人は組み込み済み。敵の女の子・堕ちた仲間・行商ちゃん・冒険者の依頼書も、全員分ある。', ''];
  for (const [g, rows] of Object.entries(groups)) readme.push(`## ${GROUP_TITLE[g] ?? g}`, '', ...rows, '');
  readme.push(`合計 ${all} コマ（髪型 2 つの子は、2 つ目は 1 つ目の絵の髪を描き変えるだけ）。`, '');
  fs.writeFileSync(path.join(root, 'README.md'), readme.join('\n'));
  console.log(`docs/girls/prompts/ に ${allSpriteIds().length} 人分を書きました（合計 ${all} コマ）`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) writeAll();
