// File: tools/test-walk8-docs.mjs
// 斜めの歩き（8 方向。2026-12-26）の依頼書と、ポーズの見本の人形（tools/walk8-docs.mjs・tools/pose-doll.mjs）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MOTIONS_BY_ID, motionsFor } from '../src/data/motions.js';
import { isDiagMotion } from '../src/data/spriteStyle.js';
import { drawDoll, TALL } from './pose-doll.mjs';
import { promptMotions } from './sprite-prompts.mjs';
import { diagIds, diagPrompt, diagStyle2Prompt } from './walk8-docs.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'girls', 'prompts', 'walk8');
const mids = motionsFor('hero').filter(isDiagMotion);
assert.deepEqual(mids, ['walk_diag_down', 'walk_diag_up']);
assert.ok(!promptMotions('hero').some(isDiagMotion), 'ふだんの依頼文には、斜めを入れない');

// 1. 人形：いちばん手前の足・手足の見え方。右＝だいだい・左＝青
const count = (d, test) => { let n = 0, x = 0; for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] && test(d.data[i], d.data[i + 1], d.data[i + 2])) { n++; x += (i / 4) % d.w; } return { n, x: n ? x / n - d.mid : null }; };
const orange = (r, g, b) => r > b + 90 && g < r * 0.75, blue = (r, g, b) => b > r + 60;
for (const [yaw, side] of [[0, -1], [45, -1], [135, 1], [180, 1]]) {
  const d = drawDoll('stand', yaw, 3), R = count(d, orange), L = count(d, blue);
  assert.ok(R.x * side > 0 && L.x * side < 0, `向き ${yaw}：この人の右手・右足は、画面の${side < 0 ? '左' : '右'}`);
  if (yaw === 45 || yaw === 135) assert.ok(R.n > L.n * 1.2, `向き ${yaw}：右の手足のほうが手前（大きく見える） ${R.n} ${L.n}`);
}
const eyes = (yaw) => count(drawDoll('stand', yaw, 3), (r, g, b) => r === 40 && g === 30 && b === 34).n;
assert.ok(eyes(0) > eyes(45) && eyes(45) > eyes(90) && eyes(135) === 0, '正面・斜め前・横の順に、目が隠れていく。斜め後ろでは見えない');
for (const yaw of [45, 135]) {
  const top = (p) => { const d = drawDoll(p, yaw, 3); let y = 0; while (y < d.h && !d.data.subarray(y * d.w * 4, (y + 1) * d.w * 4).some((v, i) => i % 4 === 3 && v)) y++; return (d.feet - y) / 3; };
  for (const p of ['stand', 'right', 'left']) assert.ok(Math.abs(top(p) - TALL) <= 5, `向き ${yaw}・${p}：背の高さ ${top(p).toFixed(1)}（${TALL}）`);
}

// 2. 依頼書：置いてある文と絵が、いまの道具のとおり
const doc = fs.readFileSync(path.join(DIR, 'hero.md'), 'utf8');
for (const mid of mids) {
  const p = diagPrompt('hero', mid);
  assert.ok(doc.includes(p), `${mid}：依頼書が古い（node tools/walk8-docs.mjs で作り直す）`);
  assert.equal(MOTIONS_BY_ID[mid].draw, 3);
  assert.ok(p.includes('必ず反対') && p.includes('2-guide.png') && !/頬[^。、）」\n]{0,12}(赤|染)/.test(p));
  const m = await sharp(path.join(DIR, 'img', 'hero', `${mid}-guide.png`)).metadata();
  assert.deepEqual([m.width, m.height], [1296, 648], '見本は、頼む絵（648×324）の 2 倍');
  for (const [, rel] of doc.matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(DIR, rel)), `見本の絵がある：${rel}`);
}

// 3. 仲間 7 人（2026-12-26）：人形は使わず、できあがった主人公の斜めの絵を、向きと足の出し方の見本にする
const others = diagIds().filter((id) => id !== 'hero');
assert.deepEqual([...others].sort(), ['chinaAlly', 'gyaruAlly', 'loverAlly', 'mage', 'maidAlly', 'monk', 'priest']);
const readme = fs.readFileSync(path.join(DIR, 'README.md'), 'utf8');
const BODY = /谷間|おっぱい|お尻|むちむち|むっちり|色っぽ|太もも|爆乳|誘惑|エロ|性的|頬[^。、）」\n]{0,12}(赤|染)/;   // 体つき・色気の説明は書かない（見た目は、1-self.png のとおり）
for (const id of others) {
  const text = fs.readFileSync(path.join(DIR, `${id}.md`), 'utf8');
  assert.ok(readme.includes(`(${id}.md)`), `${id}：README に載っている`);
  assert.ok(!promptMotions(id).some(isDiagMotion), `${id}：ふだんの依頼文には、斜めを入れない`);
  for (const mid of mids) {
    const p = diagPrompt(id, mid);
    assert.ok(text.includes(p), `${id} ${mid}：依頼書が古い（node tools/walk8-docs.mjs で作り直す）`);
    assert.ok(p.includes('横648×縦324ピクセル') && p.includes('必ず反対') && p.includes('2-pose.png') && p.includes('大人の女性') && !/人形|1024|1536/.test(p), `${id} ${mid}：決まり`);
    assert.ok(!BODY.test(p), `${id} ${mid}：${p.match(BODY)?.[0]}`);
    assert.ok(text.includes(`work/${id}/a/${mid}.png`) && text.includes(`work/${id}/b/${mid}.png`), `${id} ${mid}：保存先`);
  }
  assert.ok(text.includes(diagStyle2Prompt(id)) && diagStyle2Prompt(id).includes('横648×縦324ピクセル'), `${id}：2 つ目の髪型`);
  for (const [, rel] of text.matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(DIR, rel)), `見本の絵がある：${rel}`);
}
// 仲間 7 人は、新しい絵で組み込み済み（2026-12-26）：1-self.png が新しい絵なので、「1-self.png から変える所」は無い。斜めの絵は、2 つの髪型ともシートにある
for (const id of others) {
  assert.ok(!mids.some((mid) => diagPrompt(id, mid).includes('変える所')), `${id}：変える所は、もう無い`);
  for (const style of ['a', 'b']) { const { tags } = JSON.parse(fs.readFileSync(`public/assets/sprites/${id}.${style}.json`, 'utf8')); assert.ok(mids.every((mid) => tags[mid]), `${id}.${style}：斜めの絵`); }
}
for (const mid of mids) {
  const m = await sharp(path.join(DIR, 'img', 'common', `${mid}-pose.png`)).metadata();
  assert.ok(Math.abs(m.width / m.height - 2) < 0.01, '見本は、頼む絵（648×324）と同じ縦横の比');
}
console.log(`test-walk8-docs：OK（主人公と ${others.length} 人）`);
