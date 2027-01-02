// File: tools/test-bust-profile.mjs
// 旧セーブと再起動、表示に使う 2 髪型のポーズ表・透過・サイズ差分を確認する。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { PROFILE, bustSize } from '../src/data/balance/profile.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { saveNow, loadSave, exportSaveText, importSaveText } from '../src/core/storage.js';

const db = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  setItem: (key, text) => db.set(key, text), getItem: (key) => db.get(key) ?? null, removeItem: (key) => db.delete(key)
} });
const save = createDefaultSave();
assert.equal(save.settings.bustSize, 100);
delete save.settings.bustSize;
assert.ok(saveNow(save));
assert.equal(loadSave().settings.bustSize, 100);
for (const [input, expected] of [[5, 65], [117, 117], [82.7, 83], [130, 120], [null, 100], ['bad', 100]]) {
  save.settings.bustSize = input;
  assert.ok(saveNow(save));
  assert.equal(loadSave().settings.bustSize, expected);
  assert.equal(importSaveText(exportSaveText(save)).settings.bustSize, expected);
}
assert.equal(bustSize(Infinity), 100);
const { validateProfile, isProfileSheet } = await import('../src/ui/profileSheet.js');
const { frameAt } = await import('../src/ui/spriteSheet.js');
assert.equal(isProfileSheet('bustOnee.unknown'), false);
for (const style of ['loose', 'side']) {
  const id = PROFILE.id + '.' + style;
  const p = 'public/assets/profile/' + id;
  const meta = JSON.parse(fs.readFileSync(p + '.json', 'utf8'));
  const original = JSON.parse(fs.readFileSync('public/assets/sprites/' + id + '.json', 'utf8'));
  assert.deepEqual(meta.tags, original.tags);
  assert.equal(meta.frameCount, 480);
  for (const key of ['frameW', 'frameH', 'scale', 'padTop']) assert.equal(meta[key], original[key]);
  const actor = new SpriteActor({ id: PROFILE.id, x: 0, y: 0, speed: 1 });
  const { cycles, idleSec, walkFps } = meta.profile;
  const used = new Set(Array.from({ length: original.frameCount }, (_, i) => i));
  for (const [dir, facing, diag] of [['down', 'down'], ['up', 'up'], ['side', 'right'], ['diag_down', 'left', 'down'], ['diag_up', 'right', 'up']]) {
    actor.facing = facing;
    actor.diag = diag;
    const idle = cycles[dir === 'down' ? 'idle' : 'stand_' + dir];
    const walk = cycles['walk_' + dir];
    assert.equal(idle.length, 48);
    assert.equal(new Set(idle).size, 48);
    assert.equal(idleSec, 3.2);
    assert.equal(idle[0], original.tags[dir === 'down' ? 'idle' : 'stand_' + dir].from);
    actor.time = idleSec;
    assert.equal(actor.standingFrame({ meta }), idle[0]);
    assert.equal(new Set(walk).size, 16);
    for (const f of [...idle, ...walk]) {
      assert.ok(Number.isInteger(f) && f >= 0 && f < meta.frameCount);
      used.add(f);
    }
    for (let j = 0; j < idle.length; j++) {
      actor.time = (j + 0.1) * idleSec / idle.length;
      assert.equal(actor.standingFrame({ meta }), idle[j]);
    }
    assert.equal(walkFps, 24);
    for (let j = 0; j < 16; j++) {
      actor.gait = null;
      actor.walkTime = (j + 0.1) / walkFps;
      assert.equal(actor.walkFrame({ meta }), walk[j]);
      const progress = (j % 8 + 0.1) / 8;
      actor.gait = { leg: j >> 3, t: progress * 0.2, d: progress, sec: 0.2 };
      assert.equal(actor.walkFrame({ meta }), walk[(j + 1) % 16]);
    }
  }
  // 左右それぞれから歩行を終えた時に、実際の描画で使う中間姿勢を確認する。
  for (const [key, facing, diag] of [['idle', 'down', null], ['stand_diag_down', 'right', 'down']]) {
    for (const leg of [0, 1]) {
      const stop = new SpriteActor({ id: PROFILE.id, x: 0, y: 0, speed: 1 });
      Object.assign(stop, { facing, diag, gait: { leg } });
      stop.hairStop(false);
      for (const [j, t] of [0.03, 0.10, 0.17].entries()) {
        stop.time = t;
        const f = stop.standingFrame({ meta });
        assert.equal(f, meta.profile.landing[key][leg][j]);
        assert.ok(!used.has(f) && f >= 0 && f < meta.frameCount);
        used.add(f);
      }
      stop.time = 0.21;
      assert.ok(cycles[key].includes(stop.standingFrame({ meta })));
    }
  }
  for (const name of ['idle', 'stand_diag_down']) {
    const gestures = meta.profile.gestures[name];
    assert.deepEqual(Object.keys(gestures), ['nod', 'cuff', 'think', 'glance', 'beckon', 'tea']);
    for (const [start, count] of Object.values(gestures)) {
      for (let i = start; i < start + count; i++) {
        assert.ok(i < meta.frameCount && !used.has(i));
        used.add(i);
      }
    }
  }
  assert.equal(used.size, meta.frameCount);
  // 40 fps、1 マス 0.2 秒で、各歩の 8 コマを順に描く。境界ちょうどの判定も含む。
  const moving = new SpriteActor({ id: PROFILE.id, x: 0, y: 0, speed: 1 });
  moving.facing = 'down';
  moving.gaitStep(0, 0, 0);
  for (let frame = 1; frame <= 32; frame++) {
    moving.gaitStep(0, frame / 8, 0.025);
    assert.equal(moving.walkFrame({ meta }), cycles.walk_down[frame % 16]);
  }
  // 従来の三つ編みは余白が異なる。頭上の余白を引くと両方とも高さ 96。
  const displayHeight = m => (m.frameH - m.padTop) / m.scale;
  assert.equal(displayHeight(meta), displayHeight(original));
  const base = await sharp(p + '.png').metadata();
  const { columns } = meta.profile;
  assert.equal(columns, 80);
  assert.equal(meta.profile.release, 'M46');
  assert.equal(isProfileSheet(id), true);
  for (const f of [0, 75, 76, 77, 151, 152, 153, 154, 227, 230, 231, 307, 78, 79, 80, 81, 159, 160, 239, 240, 308, 319, 399, 400, 439, 440, 479]) {
    assert.deepEqual(frameAt({ meta }, f), [(f % columns) * meta.frameW, Math.floor(f / columns) * meta.frameH]);
  }
  assert.equal(base.width, meta.frameW * columns);
  assert.equal(base.height, meta.frameH * Math.ceil(meta.frameCount / columns));
  assert.ok(base.hasAlpha);
  const { data, info } = await sharp(p + '.sizes.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // 透過は 0 / 255。サイズを変えた部分も全身と同じ色数に収める。
  const colors = new Set();
  for (const pixels of [await sharp(p + '.png').ensureAlpha().raw().toBuffer(), data]) {
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] === 0) continue;
      if (pixels[i + 3] !== 255) assert.fail(id + ' に半透明の縁があります');
      colors.add(pixels.readUInt32BE(i));
    }
  }
  assert.ok(colors.size > 24 && colors.size <= 128);
  const { height, rects } = meta.profile;
  assert.equal(info.height, height * (PROFILE.max - PROFILE.min + 1));
  for (const [x, y, w, h, u, v] of rects) {
    assert.ok(x >= 0 && x + w <= base.width && y >= 0 && y + h <= base.height);
    assert.ok(u >= 0 && u + w <= info.width && v >= 0 && v + h <= height);
    assert.equal(Math.floor(y / meta.frameH), Math.floor((y + h - 1) / meta.frameH));
    assert.equal(Math.floor(x / meta.frameW), Math.floor((x + w - 1) / meta.frameW));
  }
  assert.equal(validateProfile(meta, base, info).size, rects.length);
  const bad = mutate => {
    const broken = structuredClone(meta);
    mutate(broken.profile);
    assert.throws(() => validateProfile(broken, base, info));
  };
  bad(p => { p.rects[0][4] = info.width; });
  bad(p => { p.rects[0][1] = meta.frameH - 1; });
  bad(p => { p.rects.push(p.rects[0]); });
  bad(p => { p.cycles.idle[5] = 480; });
  bad(p => { p.cycles.walk_side[1] = -1; });
  const stride = info.width * height * 4;
  for (let n = 1; n < 56; n++) {
    assert.ok(!data.subarray((n - 1) * stride, n * stride).equals(data.subarray(n * stride, (n + 1) * stride)));
  }
  const preview = await sharp('public/assets/profile/' + style + '.webp').metadata();
  assert.equal(preview.width, PROFILE.columns * 288);
  assert.equal(preview.height, 7 * 320);
}
console.log('胸の大きさ　読込・保存・再起動・2髪型 × 480コマ × 56段階 OK');
