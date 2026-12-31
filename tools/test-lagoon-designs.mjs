// File: tools/test-lagoon-designs.mjs
// 2026-12-30：花ひらく水の都の子 15 人の、ドット絵の依頼文（src/data/lagoonGirlDesigns.js → docs/girls/prompts/lagoon/）
//   15 人そろっている・全員が成人・服で覆う・体の部位を強調する文が、どの依頼文にも無い・髪のほかに緑を使わない
//   ポーズはコマの数どおりにあって、そのまま出る・使う手は左右が半分ずつ・色と花が、子ごとにちがう・設計書と同じ名前
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DRAWN_HAND, handOf } from '../src/data/handSide.js';
import { LAGOON_DESIGNS } from '../src/data/lagoonGirlDesigns.js';
import { BODY_GIRL, BODY_GIRL_PLAIN } from '../src/data/spriteStyle.js';
import { MOTIONS_BY_ID } from '../src/data/motions.js';
import { posePrompt } from './idle-pose-docs.mjs';
import { bindPartOf, bindPrompt } from './sprite-pack.mjs';
import { allSpriteIds, backIdle, lagoonReadme, promptMotions, saveDir, spriteEntry, spritePrompt } from './sprite-prompts.mjs';
import { diagPrompt } from './walk8-docs.mjs';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const ids = Object.keys(LAGOON_DESIGNS);
assert.equal(ids.length, 15, '15 人');
for (const id of ids) assert.ok(allSpriteIds().includes(id) && spriteEntry(id).group === 'lagoon', `${id}：水の都のグループ`);

// 設計書（名前・花・いる所は、water-city.md の 5 章で決めたもの）
const city = read('docs/new-girls-3/water-city.md').split('\n').filter((l) => /^\| \d+ \|/.test(l)).map((l) => l.split('|').map((x) => x.trim()));
ids.forEach((id, i) => {
  const d = LAGOON_DESIGNS[id], row = city.find((r) => r[1] === String(i + 1) && r.includes(`${d.name}（\`${id}\`）`));
  assert.ok(row, `${id}：設計書の ${i + 1} 番は ${d.name}（${id}）`);
  assert.ok(row.some((x) => x.startsWith(d.flower)) && row.includes(d.place), `${id}：花（${d.flower}）と、いる所（${d.place}）`);
});

// 体の部位を強調する言葉・脱ぐ形・年を下に見せる言葉。決まりの文（「強調しない」「見せつけない」）は、先に抜く
const BODY = /谷間|おっぱい|お尻|むちむち|むっちり|色っぽ|爆乳|巨乳|誘惑|エロ|性的|押し当|見せつけ|吸い取|大きな胸|胸の丸み|胸を寄せ|張りつめ|食いこ|唇を(とが|寄せ)|キス/;
const RULES = [/体の線を見せつけない/g, /体の線を見せつけるポーズ[^。]*にしない/g, /体の部位を強調しない/g];
const plainOf = (p) => RULES.reduce((s, re) => s.replace(re, ''), p);
const COVER = '肌が見えるのは、顔・首・手だけ';
for (const id of ids) {
  const d = LAGOON_DESIGNS[id], text = JSON.stringify({ ...d, name: '', hair: null, none: '' }), poses = JSON.stringify(d.poses), mids = promptMotions(id);
  assert.match(d.who, /^成人の女性（20代/, `${id}：成人の女性`);
  assert.ok(!/緑/.test(text), `${id}：髪のほかに緑を使わない`);
  assert.ok(!/生徒|女子|少女|幼|子ども|制服/.test(text), `${id}：年を下に見せる言葉が無い`);
  assert.ok(!/脱い|脱ぐ|はだけ|ずらし|ずらす/.test(poses) && !/見下|高慢/.test(text) && !/ピース/.test(text.replace(/ワンピース/g, '')), `${id}：脱ぐ形・見下ろす顔が無い`);
  assert.ok(/タイツ/.test(d.look.join('')) || /ズボン（足首/.test(d.look.join('')), `${id}：脚を、タイツか長いズボンで覆う`);
  assert.ok(/葉/.test(d.none) && !backIdle(id), `${id}：葉は描かない・待機は正面`);
  assert.ok(d.sourceAttrs.includes(d.attr) && bindPartOf(id) === d.attr, `${id}：部位`);
  assert.deepEqual([saveDir(id, 'a'), saveDir(id, 'b')], [`${id}/a`, `${id}/b`], `${id}：絵の置き場所`);
  assert.deepEqual(Object.keys(d.poses).sort(), [...mids].sort(), `${id}：全部の絵に、この子のポーズがある（部位ごとの決まり文句を使わない）`);
  assert.deepEqual(Object.keys(d.labels), ['skill_tell', 'skill_signature'], `${id}：予告と看板の名前`);
  for (const mid of mids) {
    assert.equal(d.poses[mid].length, MOTIONS_BY_ID[mid].draw, `${id}：${mid} は ${MOTIONS_BY_ID[mid].draw} コマ`);
    const p = spritePrompt(id, mid);
    for (const t of d.poses[mid]) assert.ok(p.includes(t), `${id} ${mid}：ポーズがそのまま出る（${t}）`);
    assert.ok(BODY_GIRL_PLAIN.every((l) => p.includes(l)) && p.includes(COVER) && p.includes('体の部位を強調しない'), `${id} ${mid}：この 15 人の決まり`);
    assert.ok(!BODY.test(plainOf(p)) && !/undefined|null/.test(p), `${id} ${mid}：${plainOf(p).match(BODY)?.[0]}`);
  }
  for (const [name, p] of [['stand_dirs', posePrompt(id, 'stand_dirs')], ['cute', posePrompt(id, 'cute')], ['斜め前', diagPrompt(id, 'walk_diag_down')], ['斜め後ろ', diagPrompt(id, 'walk_diag_up')], ['拘束', bindPrompt(id, 'bind_side')]]) assert.ok(!BODY.test(plainOf(p)) && !/undefined|null/.test(p), `${id} ${name}：${plainOf(p).match(BODY)?.[0]}`);
  assert.ok(fs.existsSync(new URL(`../docs/girls/prompts/lagoon/${id}.md`, import.meta.url)), `${id}：依頼文のファイル`);
}
assert.ok(BODY.test(BODY_GIRL.join('')), 'ほかの子の決まりとは、別の文');

// 子ごとにちがう：服の色・花・立ち姿・看板
for (const [what, of] of [['服の色', (d) => d.colors], ['花', (d) => d.flower], ['立ち姿', (d) => d.poses.idle[0]], ['看板', (d) => d.poses.skill_signature.join('')], ['飾りどころ', (d) => d.motif]]) assert.equal(new Set(ids.map((id) => of(LAGOON_DESIGNS[id]))).size, 15, `${what}は、15 人ともちがう`);
// 使う手：ゲームで見える手の、左右の数の差は 1 人まで（2026-12-30、利用者。反転して見せる子は、見える側で数える）。立ち姿の文・できた絵と合う
const hands = { left: 0, right: 0 };
for (const id of ids) {
  const { hand, poses } = LAGOON_DESIGNS[id], w = { left: '画面の左に見える手', right: '画面の右に見える手' };
  assert.equal(hand, DRAWN_HAND[id] ?? null, `${id}：できた絵で使っている手`);
  if (hand) { hands[handOf(id)]++; assert.ok(poses.idle[0].includes(w[hand]) && !poses.idle[0].includes(w[hand === 'left' ? 'right' : 'left']), `${id}：使う手`); } else assert.ok(!/画面の(左|右)に見える手/.test(poses.idle[0]), `${id}：両手`);
}
assert.ok(Math.abs(hands.left - hands.right) <= 1, `使う手：左 ${hands.left}・右 ${hands.right}`);
const parts = Object.groupBy(ids, (id) => LAGOON_DESIGNS[id].attr);
assert.deepEqual(Object.fromEntries(Object.entries(parts).map(([k, l]) => [k, l.length])), { hip: 4, foot: 4, mouth: 3, hand: 4 }, '部位の数（設計書の 1 章）');

assert.equal(read('docs/girls/prompts/lagoon/README.md'), lagoonReadme(), '入口のページは node tools/sprite-prompts.mjs で作り直す');
console.log(`lagoon designs: ok（${ids.length} 人・使う手 左 ${hands.left} 右 ${hands.right}）`);
