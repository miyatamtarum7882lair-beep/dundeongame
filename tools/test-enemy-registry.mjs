import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ENEMIES, ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { B } from '../src/data/balance.js';
import { generateFloor } from '../src/dungeon/generate.js';

const root = path.resolve(import.meta.dirname, '..');
const rosterCsv = fs.readFileSync(path.join(root, 'mdungeon_pack', 'PROTOTYPE_ID_LIST_V6.csv'), 'utf8')
  .replace(/^\uFEFF/, '')
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [id, name, rank, attr] = line.split(',');
    return { id, name, rank, attr };
  });
const attrIds = { '口': 'mouth', '胸': 'bust', '尻': 'hip', '足': 'foot', '全': 'all' };

// 追加18体のうち、実装済みのもの（M_dangeon_additional_18_enemies_merchant/.../enemy_ids.csv）
const extraCsv = fs.readFileSync(path.join(root, 'M_dangeon_additional_18_enemies_merchant', 'M_dangeon_additional', 'enemy_ids.csv'), 'utf8')
  .replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1)
  .map((line) => {
    const m = line.match(/^(\d+),(\w+),([^,]+),(\w+),"?([^"]*)"?$/);
    return { id: m[2], name: m[3], rank: m[4], attrs: m[5].split(',').map((a) => ({ '口': 'mouth', '胸': 'bust', '尻': 'hip', '足': 'foot', '手': 'hand' })[a.trim()]) };
  });
const extra = extraCsv.filter((row) => ENEMIES_BY_ID[row.id]);
// 追加キャラ（オリジナル。enemies.js の custom）：一枚絵・技・絵（ドット絵か、代用の絵）があるか
const custom = ENEMIES.filter((enemy) => enemy.custom);
for (const enemy of custom) {
  const portraitDir = path.join(root, 'public', 'assets', 'portraits');
  assert.ok(['png', 'jpg', 'jpeg', 'webp'].some((ext) => fs.existsSync(path.join(portraitDir, `${enemy.id}.${ext}`))), `${enemy.id}: 一枚絵がない`);
  const sheetDir = path.join(root, 'public', 'assets', 'sprites');
  assert.ok(fs.existsSync(path.join(sheetDir, `${enemy.id}.png`)) || fs.existsSync(path.join(sheetDir, `${enemy.spriteFallback}.png`)), `${enemy.id}: 絵がない`);
  for (const skillId of [enemy.normalSkill, ...enemy.bindSkills, ...enemy.skills, enemy.advancedSkill]) {
    assert.ok(SKILL_DEFS[skillId] && B.skills[skillId], `${enemy.id}: 技 ${skillId} が未定義`);
  }
}
assert.equal(ENEMIES.length, 21 + extra.length + custom.length);
assert.equal(new Set(ENEMIES.map((enemy) => enemy.id)).size, ENEMIES.length);
for (const row of extra) {
  const enemy = ENEMIES_BY_ID[row.id];
  assert.equal(enemy.name, row.name, row.id);
  assert.equal(enemy.rank, row.rank, row.id);
  assert.deepEqual(new Set(enemy.sourceAttrs ?? [enemy.attr]), new Set(row.attrs), `${row.id}: 部位`);
  rosterCsv.push({ id: row.id, name: row.name, rank: row.rank, attr: null });
}
// 堕ちた冒険者（npcOnly）は、ふだんは出ない
assert.deepEqual(new Set(B.dungeon.enemySpecies), new Set(ENEMIES.filter((enemy) => !enemy.npcOnly).map((enemy) => enemy.id)));
for (const row of rosterCsv) {
  const enemy = ENEMIES_BY_ID[row.id];
  assert.ok(enemy, `${row.id}: ロスターにいない`);
  assert.equal(enemy.name, row.name);
  assert.equal(enemy.rank, row.rank);
  if (row.attr === '胸 / 手') assert.deepEqual(enemy.sourceAttrs, ['bust', 'hand']);
  else if (row.attr) assert.equal(enemy.attr, attrIds[row.attr]);
  const portraitDir = path.join(root, 'public', 'assets', 'portraits');
  assert.ok(['png', 'jpg', 'jpeg', 'webp'].some((ext) =>
    fs.existsSync(path.join(portraitDir, `${row.id}.${ext}`))), `${row.id}: 一枚絵がない`);
  const sheetDir = path.join(root, 'public', 'assets', 'sprites');
  assert.ok(fs.existsSync(path.join(sheetDir, `${row.id}.png`)), `${row.id}: スプライトPNGがない`);
  const sheet = JSON.parse(fs.readFileSync(path.join(sheetDir, `${row.id}.json`), 'utf8'));
  assert.ok(sheet.tags.idle && sheet.tags.walk_down && sheet.tags.walk_up && sheet.tags.walk_side,
    `${row.id}: 基本モーションが足りない`);
  for (const skillId of [enemy.normalSkill, ...enemy.bindSkills, ...enemy.skills]) {
    assert.ok(SKILL_DEFS[skillId] && B.skills[skillId], `${row.id}: 技 ${skillId} が未定義`);
  }
}

// 1 階からいろいろな子が出る（種族がばらける）。群れは固まりすぎない
{
  const kinds = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const generated = generateFloor(seed, 1, B);
    for (const spawn of generated.enemySpawns) kinds.add(spawn.species);
    const leaders = generated.enemySpawns;
    assert.ok(leaders.length >= B.dungeon.enemiesPerFloor.min || leaders.length > 0);
  }
  assert.ok(kinds.size >= 12, '1 階の種族がばらけていない');
  assert.ok([...kinds].some((id) => ENEMIES_BY_ID[id].rank !== 'basic'), '1 階でもユニーク・エリートが出る');
}
const onlyAngel = Object.fromEntries(ENEMIES.map((enemy) => [enemy.id, enemy.id === 'angelGirl' ? 1 : 0]));
assert.ok(generateFloor(1, 1, B, onlyAngel).enemySpawns.every((spawn) => spawn.species === 'angelGirl'));

console.log(`enemy registry: ${ENEMIES.length} characters, assets, skills, and floor weights verified`);
