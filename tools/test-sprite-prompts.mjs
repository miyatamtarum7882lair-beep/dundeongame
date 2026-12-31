// File: tools/test-sprite-prompts.mjs
// 2026-12-18：ドット絵の依頼文の決まり
//   拘束の参考パックの依頼文（全員分）に、性的な言葉が入っていない。2 コマの差を小さくする決まりがある
//   頬の赤みは、どの依頼文にも無い（2026-12-18。元の表に残っていても、依頼文にするときに取りのぞく。化粧の線は残す）
//   元絵の大きさは、1 コマ 216×324 ピクセル。どの依頼文にも、つないだ大きさが書いてある（2026-12-26。前は書いてなくて、64×96 の絵が届いていた）
//   お尻の子の待機（後ろ向き）・技の予告が、子ごとにちがう／眉は全員、困り眉ぎみ／縦に伸ばさない／ねこみみメイドは、とくに縦長に注意
import assert from 'node:assert/strict';
import { bindPrompt, isBindPack } from './sprite-pack.mjs';
import { allSpriteIds, spritePrompt, backIdle, promptMotions, spriteEntry } from './sprite-prompts.mjs';
import { MOTIONS_BY_ID, motionsFor } from '../src/data/motions.js';
import { NO_KEY_COLOR } from '../src/data/spriteStyle.js';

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

// 頬の赤み：全員・全コマ・拘束のパック
const BLUSH = /頬[^。、）」\n]{0,12}(赤|染)|赤ら|真っ赤|チーク/;
const BLUSH_OK = /頬の赤み（チーク・赤い丸・斜線）は描かない|頬の赤い丸・幼い表情にしない|頬の赤みは描かない|頬に、?赤い紅の線|頬に赤い隈取り/g;
let blushChecked = 0;
for (const id of allSpriteIds()) {
  const mids = [...promptMotions(id), ...motionsFor(id).filter(isBindPack)];
  for (const mid of mids) {
    const p = isBindPack(mid) ? bindPrompt(id, mid) : spritePrompt(id, mid);
    blushChecked++;
    assert.ok(p.includes(`仕上がりの画像サイズ: 横${216 * MOTIONS_BY_ID[mid].draw}×縦324ピクセル`), `${id} ${mid}：画像の大きさ`);
    assert.ok(!/1024|1536|縦約?9[26]個/.test(p) && p.includes('身長が画像の高さの70%') !== p.includes('身長は画像の高さの70%'), `${id} ${mid}：ほかの大きさが混ざっていない`);
    if (spriteEntry(id).kind !== 'man' || isBindPack(mid)) assert.ok(p.includes('頬の赤み'), `${id} ${mid}：頬の赤みは描かない、の決まり`);   // 男の立ち絵には、目・頬の決まりを入れていない
    assert.ok(p.includes(NO_KEY_COLOR), `${id} ${mid}：紫やピンクを、背景と同じ色で塗らない（透けて見えるため。2026-12-26）`);
    const hit = p.replace(BLUSH_OK, '').match(BLUSH);
    assert.ok(!hit, `${id} ${mid}：頬の赤み（${hit?.[0]}）が残っていない`);
    assert.ok(!/、、|。。|、。|（）/.test(p), `${id} ${mid}：取りのぞいたあとの句読点`);
  }
}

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
assert.ok(girl.includes('縦に引きのばさない') && girl.includes('文とちがう、よくある髪型に直さない') && girl.includes('服は、体のラインが出るもの'), '全員の決まり（縦に伸ばさない・髪型・服）');
// 2026-12-26（利用者の指定）：ご奉仕メイドちゃん・おっぱいギャルちゃん・黒チャイナのおねえさん・恋人ねこちゃんは「甘サド」・恋人ねこの服に猫のマークなし・ギャルの髪は毛先まで緑
for (const id of ['maidAlly', 'gyaruAlly', 'chinaAlly', 'loverAlly']) for (const mid of promptMotions(id)) {
  const p = spritePrompt(id, mid);
  assert.ok(p.includes('雰囲気は「甘サド」'), `${id} ${mid}：甘サド`);
  assert.ok(!/はにか|むくれた顔|口を大きく開け|もじもじ|女の子座り/.test(p), `${id} ${mid}：甘サドと食い違う顔が残っていない`);
}
for (const mid of promptMotions('loverAlly')) {
  const p = spritePrompt('loverAlly', mid);
  assert.ok(p.includes('猫のマーク') && p.includes('一切付けない') && !/猫の顔の形|猫の耳の形|のぞく胸/.test(p), `loverAlly ${mid}：服に猫のマークなし`);
}
for (const st of ['a', 'b']) {
  const p = spritePrompt('gyaruAlly', 'idle', st);
  assert.ok(p.includes('根もとから毛先まで全部を、緑の5色だけで塗る') && !/d8508a|f8e08a|fffaf0|緑ではなく/.test(p), `gyaruAlly ${st}：髪は毛先まで緑`);
}
assert.ok(['maidAlly', 'gyaruAlly', 'chinaAlly', 'loverAlly', 'priest', 'mage', 'monk'].every((id) => spritePrompt(id, 'idle').includes('甘サド') === /Ally$/.test(id)), 'ふつうの仲間 3 人には付けない');
console.log(`sprite prompts: ok（拘束 ${packs} 個・後ろ向きの待機 ${back.length} 人・頬の赤み無し ${blushChecked} 個）`);
