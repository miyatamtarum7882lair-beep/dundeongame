// キーの変更（src/data/keys.js・src/core/input.js）と、声の音量の引き継ぎ（src/core/storage.js。2026-12-28）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

globalThis.HTMLElement ??= class {};
const { DEFAULT_KEY_BINDINGS, createDefaultSave } = await import('../src/data/saveSchema.js');
const { KEY_GROUPS, KEY_LABELS, codeName, setKeyNames, keyName, keyNote, keyLead, isKey, assignKey, removeKey, resetKeys, keysAreDefault } = await import('../src/data/keys.js');
const { Input } = await import('../src/core/input.js');
const { importSaveText } = await import('../src/core/storage.js');
const { FIN } = await import('../src/data/heroFinisher.js');
const { YIELD_TEXT } = await import('../src/data/yieldLines.js');
const { B } = await import('../src/data/balance.js');

const fresh = () => structuredClone(DEFAULT_KEY_BINDINGS);

// 一覧：変えられないのは Esc（ポーズ）と、使っていないスキルの枠だけ。名前の無い操作・名前の無いキーは無い
{
  const listed = new Set(KEY_GROUPS.flatMap((g) => g.rows.map(([id]) => id)));
  const missing = Object.keys(DEFAULT_KEY_BINDINGS).filter((id) => !listed.has(id));
  assert.deepEqual(missing.sort(), ['pause', 'skill5']);
  assert.equal(B.runSkills.maxActive, 4, 'スキルの枠が増えたら、一覧にも足す');
  for (const id of listed) assert.ok(DEFAULT_KEY_BINDINGS[id]?.length && KEY_LABELS[id], id);
  for (const [id, codes] of Object.entries(DEFAULT_KEY_BINDINGS)) for (const c of codes) assert.ok(id === 'pause' || codeName(c), `${id}：${c}`);
  const all = Object.values(DEFAULT_KEY_BINDINGS).flat();
  assert.equal(new Set(all).size, all.length, 'はじめの割り当てに、重なりは無い');
}
// 名前。割り当てられないキー
assert.equal(codeName('KeyQ'), 'Q');
assert.equal(codeName('Numpad8'), 'テンキー 8');
assert.equal(codeName('Numpad8', { short: true }), 'N8');
assert.equal(codeName('Space', { short: true }), 'Spc');
for (const c of ['Escape', 'ShiftLeft', 'ControlRight', 'AltLeft', 'MetaLeft', 'F3', 'F11', 'Delete', 'CapsLock', 'Backquote', '']) assert.equal(codeName(c), null, c);

// 変える：付いていたキーと入れかえ・ほかの操作からは外れる・同じ操作の中なら場所だけ
{
  const b = fresh();
  let r = assignKey(b, 'finisher', 0, 'KeyG');
  assert.deepEqual([r, b.finisher, b.guard], [{ ok: true, from: 'guard' }, ['KeyG'], []]);
  r = assignKey(b, 'skill1', 2, 'KeyT');   // 空いたキーを、足す
  assert.deepEqual([r.from, b.skill1], [null, ['Digit1', 'KeyR', 'KeyT']]);
  r = assignKey(b, 'skill1', 0, 'KeyR');   // 同じ操作の 2 つ目を、1 つ目に
  assert.deepEqual([r.from, b.skill1], [null, ['KeyR', 'KeyT']]);
  assignKey(b, 'skill1', 1, 'KeyT');       // 同じキーを、同じ所に
  assert.deepEqual(b.skill1, ['KeyR', 'KeyT']);
  assert.equal(assignKey(b, 'skill1', 0, 'Escape').ok, false);
  assert.deepEqual(b.skill1, ['KeyR', 'KeyT']);
  removeKey(b, 'skill1', 0);
  assert.deepEqual(b.skill1, ['KeyT']);
  const all = Object.values(b).flat();
  assert.equal(new Set(all).size, all.length, '1 つのキーは、1 つの操作');
  assert.equal(keysAreDefault(b), false);
  resetKeys(b);
  assert.ok(keysAreDefault(b));
  assert.deepEqual(b, fresh());
  b.up.push('KeyP');
  assert.ok(!DEFAULT_KEY_BINDINGS.up.includes('KeyP'), 'はじめの表は、書き換わらない');
}
// 画面の文：変えたキーになる・外したら、キーを書かない
{
  const b = fresh();
  assert.match(FIN.ready({ kind: '必殺技', name: 'x' }), /（T）$/);
  assignKey(b, 'finisher', 0, 'KeyP');
  removeKey(b, 'interact', 0);
  setKeyNames(b);
  assert.equal(keyName('finisher'), 'P');
  assert.match(FIN.ready({ kind: '必殺技', name: 'x' }), /（P）$/);
  assert.match(FIN.readyLog({ kind: '必殺技', name: 'x' }), /P キーで/);
  assert.equal(keyNote('interact') + keyLead('interact'), '');
  assert.ok(YIELD_TEXT.hint().startsWith('この子に'));
  assert.ok(isKey('finisher', 'KeyP') && !isKey('finisher', 'KeyT'));
  removeKey(b, 'finisher', 0);
  assert.match(FIN.readyLog({ kind: '必殺技', name: 'x' }), /左上のゲージで/);
  setKeyNames(DEFAULT_KEY_BINDINGS);
}
// 入力：変えたキーで動き、前のキーでは動かない
{
  const listeners = {};
  const input = new Input({ addEventListener: (t, fn) => { listeners[t] = fn; }, removeEventListener() {} });
  input.attach();
  const b = fresh();
  assignKey(b, 'inspect', 0, 'KeyP');
  input.setBindings(b);
  const press = (code) => { listeners.keydown({ code, key: '', target: null, preventDefault() {} }); return input.drain().map((x) => x.action); };
  assert.deepEqual(press('KeyP'), ['inspect']);
  assert.deepEqual(press('KeyV'), []);
}
// 前のセーブ：足した操作のキーが付く・声の音量は、効果音の音量を引き継ぐ（聞こえる大きさが変わらない）
{
  const old = createDefaultSave();
  delete old.settings.keyBindings.inspect;
  old.settings.keyBindings.finisher = [];   // 外したキーは、外したまま
  old.settings.volume = { master: 0.9, bgm: 0.4, se: 0.3 };
  const s = importSaveText(JSON.stringify(old));
  assert.deepEqual(s.settings.keyBindings.inspect, ['KeyV']);
  assert.deepEqual(s.settings.keyBindings.finisher, []);
  assert.deepEqual(s.settings.volume, { master: 0.9, bgm: 0.4, se: 0.3, voice: 0.3, amb: 0.3 });
  s.settings.volume.voice = 0; s.settings.volume.amb = 0;
  assert.equal(importSaveText(JSON.stringify(s)).settings.volume.voice, 0, '消した声が、また鳴り出さない');
  assert.equal(importSaveText(JSON.stringify(s)).settings.volume.amb, 0, '消した環境音が、また鳴り出さない');
  assert.equal(createDefaultSave().settings.volume.voice, 1);
  assert.equal(createDefaultSave().settings.volume.amb, 0.8);
}
// 変えられるキーの名前を、画面の文に直に書いていない
{
  const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
  const bad = [];
  for (const f of files('src')) {
    if (/saveSchema|data.keys\.js|inventoryDebug|draw.panels|pickupView/.test(f)) continue;   // 表そのもの・開発の表示・その画面だけのキー（B）
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      const code = line.replace(/\s\/\/ .*$/, '');
      if (/^\s*(\/\/|\*|\/\*)/.test(code)) return;
      for (const m of code.matchAll(/'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
        const t = m[1] ?? m[2];
        if (/（([A-Z]|Tab)）|(?<![A-Za-z])[A-Z] キー|^[A-Z]：/.test(t)) bad.push(`${f}:${i + 1} ${t.slice(0, 60)}`);
      }
    });
  }
  assert.deepEqual(bad, [], 'src/data/keys.js の keyName・keyNote・keyLead で書く');
}
console.log('test-keys: ok');
