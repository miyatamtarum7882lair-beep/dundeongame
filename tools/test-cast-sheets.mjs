// File: tools/test-cast-sheets.mjs
// 2026-12-23：主人公・行商ちゃんを、12-11 に描き直したシート（<ID>.a・<ID>.b）で出す（data/girlLooks.js の CAST_STYLE）
//   使うシートの名前／要るコマ／体の大きさが、ほかの子とそろう（行商ちゃんは、緑の目を髪とまちがえて、1.4 倍に組み込まれていた）
//   ／拘束の依頼パックの見本に、前の世代の小さい主人公が入らない（tools/sprite-pack.mjs の sameSet）
//   ／立ったコマが小さくなっていない・コマの端で切れていない（主人公の逃げる・横の攻撃が、縮んで切れていた）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { ADVENTURERS } from '../src/data/adventurers.js';
import { CAST_STYLE, getGirlLook, hasLooks, sheetIdFor } from '../src/data/girlLooks.js';
import { ORNAMENT_TOP } from '../src/data/spriteBody.js';
import { sameSet } from './sprite-pack.mjs';

const DIR = 'public/assets/sprites';

// 1. 使うシート：決まった 1 枚。髪型・髪の色は選べないまま（行商ちゃんは目が緑なので、髪の塗り替えに入れると、目の色が変わる）
assert.equal(sheetIdFor('hero'), `hero.${CAST_STYLE.hero}`);
assert.equal(sheetIdFor('gyousyoumaid'), `gyousyoumaid.${CAST_STYLE.gyousyoumaid}`);
for (const id of Object.keys(CAST_STYLE)) {
  assert.equal(hasLooks(id), false, `${id}：見た目は選べない`);
  assert.deepEqual(getGirlLook({}, id), { style: null, hairColor: null }, `${id}：髪を塗り替えない`);
}
for (const a of ADVENTURERS) if (!hasLooks(a.id)) assert.equal(sheetIdFor(a.id), a.id, `${a.id}：ほかの子は、そのまま`);

/** コマごとの、足もとから上までの高さと、左右の端（ゲームの大きさ。1 マス 64） */
async function measure(sheet) {
  const m = JSON.parse(fs.readFileSync(`${DIR}/${sheet}.json`, 'utf8'));
  const { data, info } = await sharp(`${DIR}/${sheet}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const C = m.profile?.columns ?? m.frameCount, at = (f, x, y) => ((Math.floor(f / C) * m.frameH + y) * info.width + (f % C) * m.frameW + x) * 4;
  assert.equal(info.width, m.frameW * C, `${sheet}：絵の幅とコマの数が合う`);
  assert.equal(info.height, m.frameH * Math.ceil(m.frameCount / C));
  const s = m.scale ?? 1, rise = (tag) => (/^walk_.*_loop$/.test(tag) ? 5 : m.tags[`${tag.replace(/_more$/, '')}_more`]?.at ? 2 : 0);      // 足を運ぶ絵は、足の裏が、コマの下の端から少し上がる（歩き・立体から書き出した攻撃）
  const frames = {};
  for (const [tag, r] of Object.entries(m.tags)) {
    frames[tag] = [];
    for (let f = r.from; f <= r.to; f++) {
      let x0 = Infinity, x1 = -1, top = Infinity, bottom = -1;
      for (let y = 0; y < m.frameH; y++) for (let x = 0; x < m.frameW; x++) {
        if (!data[at(f, x, y) + 3]) continue;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); top = Math.min(top, y); bottom = y;
      }
      // 頭の幅：髪の上から 10〜20（ゲームの大きさ）の、いちばん広い所
      let head = 0;
      for (let y = top + 10 * s; y < top + 20 * s; y++) { let a = Infinity, b = -1; for (let x = 0; x < m.frameW; x++) { const i = at(f, x, y); if (data[i + 3] > 60 && data[i] > data[i + 2]) { a = Math.min(a, x); b = x; } } head = Math.max(head, b - a + 1); }
      frames[tag].push({ head: head / s, h: (m.frameH - top) / s, bodyMid: ((x0 + x1) / 2 - (m.frameW - 1) / 2) / s, cut: x0 === 0 || x1 === m.frameW - 1, feet: bottom >= m.frameH - 1 - rise(tag) });
    }
  }
  return { m, frames };
}

const NEEDS = {
  hero: ['idle', 'walk_down', 'walk_up', 'walk_side', 'attack_down', 'attack_side', 'attack_up', 'guard', 'hit', 'flee', 'down'],
  gyousyoumaid: ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit', 'beg', 'skill_blowKiss', 'skill_pinkBreath', 'skill_sexyPose']
};
const SITTING = new Set(['down', 'beg', 'bound']);
for (const [id, tags] of Object.entries(NEEDS)) for (const st of ['a', 'b']) {
  const sheet = `${id}.${st}`;
  const { frames } = await measure(sheet);
  for (const t of tags) assert.ok(frames[t], `${sheet}：${t} がある`);
  // 2. 体の大きさ：立ち姿は、頭の上の飾りを除いて 92（tools/build-sprite.mjs の BASE_IDLE_H）
  const body = frames.idle[0].h * (1 - (ORNAMENT_TOP[id] ?? 0));
  assert.ok(Math.abs(body - 92) <= 2, `${sheet}：体の高さ ${body.toFixed(1)}（92）`);
  // 3. 立ったコマは、立ち姿と同じ大きさ。コマの端で切れない。足もとは、コマの下の端
  for (const [t, list] of Object.entries(frames)) list.forEach((f, i) => {
    assert.ok(f.feet, `${sheet} ${t} ${i + 1}：足もと`);
    assert.ok(!f.cut, `${sheet} ${t} ${i + 1}：コマの端で切れない`);
    // 前かがみで走る絵（2026-12-26 の主人公）は、背が低くてよい。頭の大きさが、横向きの立ち姿と同じなら、縮んではいない
    const lean = t === 'flee' && f.h > frames.idle[0].h * 0.75 && Math.abs(f.head / frames.walk_side[0].head - 1) < 0.08;
    if (!SITTING.has(t) && !lean) assert.ok(f.h > frames.idle[0].h * 0.94 && f.h < frames.idle[0].h * 1.06, `${sheet} ${t} ${i + 1}：高さ ${f.h}（立ち姿 ${frames.idle[0].h}）・頭の幅 ${f.head}`);
  });
  // 4. 走って逃げるコマ：片足しか地面に着かないが、体が後ろへずれない（道具の CENTER_BY_BODY）
  if (frames.flee) assert.ok(Math.abs(frames.flee[0].bodyMid) < 10, `${sheet}：逃げるコマの体の真ん中 ${frames.flee[0].bodyMid.toFixed(1)}`);
}
// 仲間 3 人（2026-12-23 に組み直し）：逃げるコマが、立ち姿の 53〜73% に縮んでいた。立ったコマは、立ち姿と同じ大きさで、端で切れない
for (const id of ['priest', 'mage', 'monk']) for (const st of ['a', 'b']) {
  const { frames } = await measure(`${id}.${st}`);
  assert.ok(frames.flee && frames.hit && frames.panic, `${id}.${st}`);
  for (const [t, list] of Object.entries(frames)) list.forEach((f, i) => {
    assert.ok(f.feet && !f.cut, `${id}.${st} ${t} ${i + 1}：足もと・コマの端`);
    if (!SITTING.has(t)) assert.ok(f.h > frames.idle[0].h * 0.88 && f.h < frames.idle[0].h * 1.12, `${id}.${st} ${t} ${i + 1}：高さ ${f.h}（立ち姿 ${frames.idle[0].h}）`);
  });
}
// 5. 依頼パック：立ち姿と別のフォルダ（前の世代）の絵は、見本に使わない。組み込んだ絵（src なし）は、そのまま
const idle = { src: 'work/hero/a/idle.png' };
assert.equal(sameSet({ src: 'work/hero/bound.png' }, idle), null, '前の世代の小さい絵');
assert.ok(sameSet({ src: 'work/hero/a/bound.png' }, idle), '同じ組の絵');
assert.ok(sameSet({ w: 1 }, idle) && sameSet({ src: 'work/hero/a/hit.png' }, { w: 1 }), 'シートから取った絵');
assert.equal(sameSet(null, idle), null);
console.log('cast sheets: ok（主人公・行商ちゃん・仲間 3 人 × 髪型 2 つ）');
