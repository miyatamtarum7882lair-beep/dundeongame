// File: tools/test-sprite-prompts.mjs
// 2026-12-18：ドット絵の依頼文の決まり
//   拘束の参考パックの依頼文（全員分）に、性的な言葉が入っていない。2 コマの差を小さくする決まりがある
//   お尻の子の待機（後ろ向き）・技の予告が、子ごとにちがう／眉は全員、困り眉ぎみ／縦に伸ばさない／ねこみみメイドは、とくに縦長に注意
import assert from 'node:assert/strict';
import { bindPrompt, isBindPack } from './sprite-pack.mjs';
import { allSpriteIds, spritePrompt, backIdle } from './sprite-prompts.mjs';
import { motionsFor } from '../src/data/motions.js';

const BAD = /谷間|おっぱい|お尻|吸い取|吸い上げ|精気|押しつけ|押し当て|むちむち|むっちり|色っぽ|太もも|密着|食いこ|爆乳|胸を寄せ|誘惑|エロ|性的/;
let packs = 0;
for (const id of allSpriteIds()) for (const mid of motionsFor(id).filter(isBindPack)) {
  const p = bindPrompt(id, mid);
  packs++;
  const hit = p.match(BAD);
  assert.ok(!hit, `${id} ${mid}：拘束の依頼文に性的な言葉（${hit?.[0]}）が無い`);
  if (mid !== 'bound') assert.ok(p.includes('2〜4 ドットまで') && p.includes('まったく同じにする'), `${id} ${mid}：2 コマの差を小さくする決まり`);
}
assert.ok(packs >= 280, `拘束のパックは全員分（${packs}）`);

const back = allSpriteIds().filter(backIdle);
const idlePose = (id) => spritePrompt(id, 'idle').split('【ポーズ】')[1].split('\n')[1];
const idles = back.map(idlePose);
assert.equal(new Set(idles).size, idles.length, `後ろ向きの待機は、子ごとにちがう（${back.join('・')}）`);
const tells = back.map((id) => spritePrompt(id, 'skill_tell').split('【ポーズ】')[1]);
assert.equal(new Set(tells).size, tells.length, '技の予告も、子ごとにちがう');

for (const id of ['thiefChan', 'nekoMaid', 'priest', 'hero']) {
  const p = spritePrompt(id, 'idle');
  assert.ok(/困り眉/.test(p), `${id}：困り眉ぎみ`);
}
const neko = spritePrompt('nekoMaid', 'idle');
assert.ok(neko.includes('縦長にしない（この子はとくに注意'), 'ねこみみメイド：縦長に注意');
assert.ok(neko.includes('小さなメイドのカチューシャ'), 'ねこみみメイド：カチューシャは小さく');
const girl = spritePrompt('thiefChan', 'idle');
assert.ok(girl.includes('縦に引きのばさない') && girl.includes('髪型は、下の文や一枚絵に忠実でなくてよい') && girl.includes('服は、体のラインが出るもの'), '全員の決まり（縦に伸ばさない・髪型・服）');
console.log(`sprite prompts: ok（拘束 ${packs} 個・後ろ向きの待機 ${back.length} 人）`);
