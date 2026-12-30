// File: tools/test-walk8-docs.mjs
// 斜めの歩き（8 方向。2026-12-26）の依頼書と、ポーズの見本の人形（tools/walk8-docs.mjs・tools/pose-doll.mjs）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MOTIONS_BY_ID, motionsFor } from '../src/data/motions.js';
import { HAIR_KEY, NO_KEY_COLOR, isDiagMotion } from '../src/data/spriteStyle.js';
import { drawDoll, TALL } from './pose-doll.mjs';
import { faceSize } from '../src/data/faceSize.js';
import { allSpriteIds, backIdle, needsRedraw, noArt, promptMotions, spriteEntry, spriteStyle2Prompt } from './sprite-prompts.mjs';
import { diagIds, diagPrompt, diagStyle2Prompt, isSmallArt, stylesOf } from './walk8-docs.mjs';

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

// 3. 主人公のほかの全員（2026-12-26）：人形は使わず、できあがった主人公の斜めの絵を、向きと足の出し方の見本にする
const others = diagIds().filter((id) => id !== 'hero');
assert.deepEqual([...others].sort(), allSpriteIds().filter((id) => id !== 'hero').sort(), '依頼書は、全員分ある');
const readme = fs.readFileSync(path.join(DIR, 'README.md'), 'utf8');
const section = (title) => readme.split(`## ${title}`)[1]?.split('\n## ')[0] ?? '';
const BODY = /谷間|おっぱい|お尻|むちむち|むっちり|色っぽ|太もも|爆乳|誘惑|エロ|性的|頬[^。、）」\n]{0,12}(赤|染)/;   // 体つき・色気の説明は書かない（見た目は、1-self.png のとおり）
const tagsOf = (sheet) => (noArt(sheet.split('.')[0]) ? {} : JSON.parse(fs.readFileSync(`public/assets/sprites/${sheet}.json`, 'utf8')).tags);
const state = { done: [], small: [], todo: [] };
for (const id of others) {
  const text = fs.readFileSync(path.join(DIR, `${id}.md`), 'utf8'), styles = stylesOf(id), { kind } = spriteEntry(id), redraw = needsRedraw(id);
  const st = styles.every((s) => mids.every((mid) => tagsOf(s.sheet)[mid])) ? 'done' : isSmallArt(id) ? 'small' : 'todo';
  state[st].push(id);
  assert.ok(section({ done: '済んだ子', small: '先に、ふつうの絵を描き直す子', todo: 'これから頼む子' }[st]).includes(`(${id}.md)`), `${id}：README の、いまの状態の所に載っている（node tools/walk8-docs.mjs で作り直す）`);
  assert.equal(text.includes('この依頼は、済んでいる'), st === 'done', `${id}：済みの印`);
  assert.equal(text.includes('先に、ふつうの絵を描き直す'), st === 'small', `${id}：先に描き直す、の印`);
  assert.ok(!promptMotions(id).some(isDiagMotion), `${id}：ふだんの依頼文には、斜めを入れない`);
  for (const mid of mids) {
    const p = diagPrompt(id, mid);
    assert.ok(text.includes(p), `${id} ${mid}：依頼書が古い（node tools/walk8-docs.mjs で作り直す）`);
    assert.ok(p.includes('横648×縦324ピクセル') && p.includes('必ず反対') && p.includes('2-pose.png') && p.includes(NO_KEY_COLOR) && !/人形|1024|1536|undefined/.test(p), `${id} ${mid}：決まり`);
    assert.ok(p.includes(kind === 'man' ? '成人の男性' : '大人の女性（成人）') && p.includes('きちんと着たまま'), `${id} ${mid}：大人として、服は着たまま`);
    assert.equal(p.includes(HAIR_KEY[0]), !['man', 'castGirl'].includes(kind), `${id} ${mid}：髪を緑で頼むのは、ゲームで髪の色を塗り替える子だけ`);
    if (noArt(id)) assert.ok(!/3-self\.png|描き直す前の絵/.test(p) && !text.includes('self.png'), `${id} ${mid}：まだ絵が無い子に、前の絵の見本を書かない（借りている絵を、まねしてしまう）`);
    assert.ok(!p.includes('変える所'), `${id} ${mid}：いまの絵から変える所は、無い`);
    assert.ok(!BODY.test(p.replace(/太ももまで届く/g, '')), `${id} ${mid}：${p.match(BODY)?.[0]}`);   // 「太ももまで届く」は、髪の長さ
    // 描き直す子（2026-12-27）は、新しい立ち絵が見本。前の絵は、服の横と後ろだけ
    assert.equal(p.includes('1-base.png とまったく同じ人物') && p.includes(noArt(id) ? '3-walk.png は、同じ人物の、できあがった右向きの歩きの絵' : '3-self.png は、同じ人物の、描き直す前の絵') && p.includes(`あごの先まで）: ${faceSize(id).head}（`), redraw, `${id} ${mid}：描き直しの見本`);
    for (const s of styles) assert.ok(text.includes(`work/${redraw ? 'redraw/' : ''}${s.dir}/${mid}.png`), `${id} ${mid}：保存先 ${s.dir}`);
  }
  assert.ok(text.includes(`npm run sprite -- build ${[id, styles.map((s) => s.key).filter(Boolean).join(',')].filter(Boolean).join(' ')}\``), `${id}：組み込みの命令（髪型の名前つき）`);
  assert.equal(text.includes('## 2 つ目の髪型'), styles.length === 2, `${id}：2 つ目の髪型`);
  if (styles[1] && redraw) assert.ok(text.includes(spriteStyle2Prompt(id)), `${id}：2 つ目の髪型の文`);
  else if (styles[1]) assert.ok(text.includes(diagStyle2Prompt(id)) && diagStyle2Prompt(id).includes('横648×縦324ピクセル') && diagStyle2Prompt(id).includes(NO_KEY_COLOR), `${id}：2 つ目の髪型の文`);
  for (const [, rel] of text.matchAll(/!\[[^\]]+\]\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(DIR, rel)), `見本の絵がある：${rel}`);
}
// 仲間 7 人は、新しい絵で組み込み済み（2026-12-26）。冒険者 9 人は、いまの絵が小さい（1 コマ 64×96）ので、先にふつうの絵から
for (const id of ['priest', 'mage', 'monk', 'maidAlly', 'gyaruAlly', 'chinaAlly', 'loverAlly']) assert.ok(state.done.includes(id), `${id}：斜めの絵は、2 つの髪型ともシートにある`);
assert.ok(state.small.every((id) => id.startsWith('npc')), '小さい絵のままなのは、冒険者だけ');
for (const id of others.filter(backIdle)) assert.ok(!/立ち姿（正面/.test(fs.readFileSync(path.join(DIR, `${id}.md`), 'utf8')), `${id}：待機が後ろ向きの子の見本に、待機を入れない`);
for (const mid of mids) {
  const m = await sharp(path.join(DIR, 'img', 'common', `${mid}-pose.png`)).metadata();
  assert.ok(Math.abs(m.width / m.height - 2) < 0.01, '見本は、頼む絵（648×324）と同じ縦横の比');
}
console.log(`test-walk8-docs：OK（主人公と ${others.length} 人。残り ${state.todo.length} 人・先に描き直す ${state.small.length} 人・済み ${state.done.length + 1} 人）`);
