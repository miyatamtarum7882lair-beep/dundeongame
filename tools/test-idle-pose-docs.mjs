// File: tools/test-idle-pose-docs.mjs
// 立ち姿の依頼書（2026-12-27。tools/idle-pose-docs.mjs・src/data/cutePoses.js）と、届いた絵の使い方
//   描き直す子（仲間 7 人のほか全員）は、新しい立ち絵（idle）→ 向きちがい → かわいいポーズ → 2 つ目の髪型の順。見本は、新しい立ち絵
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { CUTE_POSES } from '../src/data/cutePoses.js';
import { MOTIONS_BY_ID, POSE_SHEETS, motionsFor } from '../src/data/motions.js';
import { HAIR_KEY, NO_KEY_COLOR } from '../src/data/spriteStyle.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { REL, poseIds, posePrompt } from './idle-pose-docs.mjs';
import { faceSize } from '../src/data/faceSize.js';
import { allSpriteIds, backIdle, needsRedraw, noArt, nowPose, promptMotions, spriteEntry, spritePrompt, spriteStyle2Prompt } from './sprite-prompts.mjs';
import { diagStyle2Prompt, stylesOf } from './walk8-docs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, REL);
const ids = poseIds();

// 1. かわいいポーズ：全員に 2 つ。同じ名前・同じ文は無い。体つき・色気・頬の赤み・ピースサインは書かない
assert.deepEqual(Object.keys(CUTE_POSES).sort(), [...ids].sort(), 'かわいいポーズは、男の人のほかの全員分');
const BODY = /谷間|おっぱい|お尻|むちむち|むっちり|色っぽ|太もも|爆乳|誘惑|エロ|性的|唇|キス|頬[^。、）」\n]{0,12}(赤|染)/;
const names = new Set(), texts = new Set(), kinds = {};
for (const [id, list] of Object.entries(CUTE_POSES)) {
  assert.equal(list.length, 2, `${id}：2 つ`);
  for (const [name, text, kind] of list) {
    assert.ok(/^[a-z-]+$/.test(kind ?? ''), `${id}：${name}：動作の種類`); (kinds[kind] ??= []).push([id, name]);
    assert.ok(!/しゃが|跳|両足のかかと|つま先立ち|をやめて立/.test(text), `${id}：${name}：背の高さが変わる形にしない`);
    assert.ok(!names.has(name) && !texts.has(text), `${id}：ほかの子と同じポーズ（${name}）`);
    names.add(name); texts.add(text);
    assert.ok(!BODY.test(text) && !/ピース|ふり返|。。|。$/.test(text), `${id}：${name}：${text}`);
    assert.ok(text.length >= 20 && text.length <= 110, `${id}：${name}：長さ ${text.length}`);
  }
}

// 動作の被り（2026-12-27。文がちがっても、「手をふる」が 9 人、「口もとをかくす」が 15 人いた）：同じ種類は 2 人まで、同じステージでは 1 人だけ
for (const [kind, list] of Object.entries(kinds)) {
  assert.ok(list.length <= 2, `動作「${kind}」が ${list.length} 人：${list.map(([id, n]) => `${id}「${n}」`).join('・')}`);
  assert.equal(new Set(list.map(([id]) => spriteEntry(id).group)).size, list.length, `動作「${kind}」が、同じステージに 2 人：${list.map(([id, n]) => `${id}「${n}」`).join('・')}`);
}
const legs = [...texts].filter((t) => /片足|足を|足は|ひざを寄せ|つま先/.test(t)).length;
assert.ok(legs >= 40, `足も変わるポーズが、手だけのポーズに混ざっている（${legs}）`);

// 2. 依頼書：置いてある文と絵が、いまの道具のとおり。どれも、いまのポーズが基準
const readme = fs.readFileSync(path.join(DIR, 'README.md'), 'utf8');
for (const id of ids) {
  const file = path.join(DIR, `${id}.md`), doc = fs.readFileSync(file, 'utf8'), styles = stylesOf(id), { kind } = spriteEntry(id), redraw = needsRedraw(id), work = redraw ? 'work/redraw' : 'work';
  assert.equal(redraw, kind !== 'companion', `${id}：仲間 7 人のほかは、描き直す`);
  assert.ok(readme.includes(`(${id}.md)`), `${id}：README に載っている`);
  for (const mid of POSE_SHEETS) {
    const p = posePrompt(id, mid);
    assert.ok(doc.includes(p), `${id} ${mid}：依頼書が古い（node tools/idle-pose-docs.mjs で作り直す）`);
    assert.ok(p.includes('仕上がりの画像サイズ: 横864×縦324ピクセル') && p.includes(NO_KEY_COLOR) && !/1024|1536|undefined|null/.test(p), `${id} ${mid}：大きさと背景の決まり`);
    assert.ok(p.includes(redraw ? '基準は、1-base.png のポーズ' : '基準は、1-now.png の左端のポーズ') && p.includes('足の裏の高さは、4コマとも同じ'), `${id} ${mid}：いまのポーズが基準・背の高さは同じ`);
    assert.ok(p.includes('大人の女性（成人）') && p.includes('きちんと着たまま') && p.includes('エフェクト（'), `${id} ${mid}：大人として、服は着たまま`);
    assert.ok(!BODY.test(p.replace(/太ももまで届く/g, '')), `${id} ${mid}：${p.match(BODY)?.[0]}`);   // 「太ももまで届く」は、髪の長さ
    assert.equal(p.includes(HAIR_KEY[0]), kind !== 'castGirl', `${id} ${mid}：髪を緑で頼むのは、ゲームで髪の色を塗り替える子だけ`);
    for (const s of styles) assert.ok(doc.includes(redraw && s === styles[0] ? `${work}/${s.dir}/` : `${work}/${s.dir}/${mid}.png`), `${id} ${mid}：保存先 ${s.dir}`);
    if (redraw) assert.ok(p.includes('3-now.png は、同じ人物の、描き直す前の絵') === !noArt(id) && p.includes(`頭の高さ（頭のてっぺんの髪の上から、あごの先まで）: ${faceSize(id).head}（`) && p.includes('- 髪: '), `${id} ${mid}：前の絵は服の形だけに使う・大きさの数字・髪の文`);
    assert.equal(p.includes('背中を向けてふり返った姿なので、顔が少し小さく'), redraw && backIdle(id), `${id} ${mid}：立ち絵が後ろ向きの子は、ほかの向きの顔を、数字に合わせる`);
    assert.ok(!motionsFor(id).includes(mid) && !promptMotions(id).includes(mid), `${mid}：足りない絵として数えない`);
  }
  for (const [name, text] of CUTE_POSES[id]) assert.ok(posePrompt(id, 'cute').includes(`「${name}」`) && posePrompt(id, 'cute').includes(text), `${id}：${name}`);
  assert.equal(posePrompt(id, 'stand_dirs').includes('ふり返らない'), backIdle(id), `${id}：後ろ向きの待機の子にだけ、ふり返らない、と書く`);
  if (styles[1] && redraw) assert.ok(doc.includes(spriteStyle2Prompt(id)), `${id}：2 つ目の髪型`);
  else if (styles[1]) assert.ok(doc.includes(diagStyle2Prompt(id, 4)) && diagStyle2Prompt(id, 4).includes('4 コマの、髪型') && diagStyle2Prompt(id, 4).includes('横864×'), `${id}：2 つ目の髪型`);
  for (const [, rel] of doc.matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(DIR, rel)), `見本の絵がある：${rel}`);
  // ふだんの待機の依頼文も、いまのポーズが基準
  const idle = spritePrompt(id, 'idle');
  if (noArt(id)) {   // まだ絵が無い子（2026-12-30。花ひらく水の都）：前の絵の見本は無い。借りている絵を、まねさせない
    assert.ok(!nowPose(id) && !/now\.png|描き直す前/.test(doc) && doc.includes('はじめて描く子') && doc.includes(idle), `${id}：はじめて描く子の依頼文`);
    continue;
  }
  assert.ok(nowPose(id) && idle.includes('now.png（いまの待機の絵）の左端が、ポーズの基準') && !idle.includes('立ち姿のポーズ:') && doc.includes(`img/${id}/now.png`) && (!redraw || doc.includes(idle)), `${id}：待機の依頼文`);
}
assert.ok(allSpriteIds().filter((id) => spriteEntry(id).kind === 'man').every((id) => !nowPose(id)), '男の人は、いままでどおり');
for (const mid of POSE_SHEETS) {
  const m = await sharp(path.join(DIR, 'img', 'common', `${mid}.png`)).metadata();
  assert.ok(Math.abs(m.width / m.height - 864 / 324) < 0.01, '向きの見本は、頼む絵と同じ縦横の比');
}

// 3. 届いた絵：1 枚の 4 コマが、4 つの名前に分かれる。止まっているときに、その向きの絵を使う（無ければ、いままでどおり）
assert.deepEqual(MOTIONS_BY_ID.stand_dirs.split, ['stand_diag_down', 'stand_side', 'stand_diag_up', 'stand_up']);
for (const mid of POSE_SHEETS) assert.equal(MOTIONS_BY_ID[mid].split.length, MOTIONS_BY_ID[mid].draw);
const range = (from, to = from) => ({ from, to, fps: 1, loop: true });
const base = { idle: range(0), walk_down: range(1, 4), walk_up: range(5, 8), walk_side: range(9, 12) };
const drawn = { stand_diag_down: range(20), stand_side: range(21), stand_diag_up: range(22), stand_up: range(23) };
const at = (tags, facing, diag = null) => { const a = Object.create(SpriteActor.prototype); Object.assign(a, { facing, diag, idleTag: 'idle', time: 0 }); return a.standingFrame({ meta: { tags } }); };
assert.deepEqual([at(base, 'down'), at(base, 'right'), at(base, 'left', 'down'), at(base, 'up')], [0, 9, 9, 5], '絵が無い子：いままでどおり');
const all = { ...base, ...drawn };
assert.deepEqual([at(all, 'down'), at(all, 'right'), at(all, 'left'), at(all, 'right', 'down'), at(all, 'left', 'up'), at(all, 'up')], [0, 21, 21, 20, 22, 23], '絵がある子：その向きの立ち姿');
const walk8 = { ...base, walk_diag_down: range(13, 16), walk_diag_up: range(17, 20) };
assert.deepEqual([at(walk8, 'right', 'down'), at({ ...walk8, stand_side: range(30) }, 'right', 'down'), at({ ...walk8, stand_diag_down: range(31) }, 'right', 'down')], [13, 13, 31], '斜めの歩きだけがある子は、その立ち姿');
console.log(`test-idle-pose-docs：OK（${ids.length} 人・かわいいポーズ ${texts.size} 個・動作 ${Object.keys(kinds).length} 種類・足も変わる ${legs} 個）`);
