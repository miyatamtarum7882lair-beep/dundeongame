// File: tools/test-girl-looks.mjs
// キャラ設定：見た目（data/girlLooks.js）と、口・手の位置（data/charmPoint.js の fx / fy）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { getGirlLook, setGirlLook, sheetIdFor, hasLooks, hairStylesFor, artIdOf, DEFAULT_HAIR } from '../src/data/girlLooks.js';
import { getCharmPoints, setCharmPoints, charmFocus, FOCUS_ATTRS } from '../src/data/charmPoint.js';

// ---- 見た目 ----
{
  const p = createDefaultSave().persistent;
  assert.deepEqual(p.girlLooks, {}, 'セーブに見た目の欄がある');
  assert.ok(hasLooks('thiefChan'));
  assert.deepEqual(hairStylesFor('thiefChan').map((s) => s.id), ['straight', 'twin_tail']);
  // 5 人とも、自分の絵（髪型 2 種類）
  for (const id of ['thiefChan', 'kissDevil', 'peachGal', 'jitoMaid', 'sweetOnee']) {
    assert.equal(artIdOf(id), id, `${id} は自分の絵`);
    assert.equal(hairStylesFor(id).length, 2, `${id} の髪型は 2 種類`);
  }
  assert.equal(sheetIdFor('kissDevil'), 'kissDevil.long', '初期の髪型');
  assert.equal(sheetIdFor('kissDevil', 'short'), 'kissDevil.short');
  assert.equal(sheetIdFor('kissDevil', 'nope'), 'kissDevil.long', '知らない髪型は初期の髪型');
  assert.equal(hasLooks('npcWarrior'), false, '男の冒険者は選べない');
  assert.equal(sheetIdFor('npcWarrior'), 'npcWarrior');

  assert.deepEqual(getGirlLook(p, 'kissDevil'), { style: 'long', hairColor: DEFAULT_HAIR.kissDevil }, '初期は一枚絵の色');
  const v = setGirlLook(p, 'kissDevil', { style: 'short' });
  assert.deepEqual(v, { style: 'short', hairColor: DEFAULT_HAIR.kissDevil });
  setGirlLook(p, 'kissDevil', { hairColor: '#FF6FB5' });
  assert.deepEqual(getGirlLook(p, 'kissDevil'), { style: 'short', hairColor: '#ff6fb5' }, '髪型はそのまま、色は小文字');
  setGirlLook(p, 'kissDevil', { hairColor: null });
  assert.equal(getGirlLook(p, 'kissDevil').hairColor, DEFAULT_HAIR.kissDevil, 'はじめの色に戻せる');
  p.girlLooks.kissDevil = { style: 'bald', hairColor: 'red' };
  assert.deepEqual(getGirlLook(p, 'kissDevil'), { style: 'long', hairColor: DEFAULT_HAIR.kissDevil }, '壊れた値は初期値');
}

// ---- 髪型の名前：絵の依頼文と、同じ種類の髪型（2026-12-24：絵だけが入れかわって、名前が前の絵のまま残っていた） ----
{
  const { LEGACY_DESIGNS } = await import('../src/data/girlSpriteDesigns.js');
  const { PORTRAIT_REDESIGN } = await import('../src/data/portraitRefs.js');
  const KINDS = ['ツイン', 'ポニー', 'サイドテール', 'おさげ', '編み', 'まとめ', '結い', 'だんご', '結び', 'ハーフアップ', 'ロール', 'ボブ', 'ショート', 'ミディアム', 'ロング', 'ストレート', 'ウェーブ'];
  for (const [id, d] of Object.entries(LEGACY_DESIGNS)) {
    const styles = hairStylesFor(id);
    assert.notEqual(styles[0].label, styles[1].label, `${id}：2 つの髪型の名前が同じ`);
    ['a', 'b'].forEach((k, i) => {
      const want = PORTRAIT_REDESIGN[id]?.hair?.[k]?.label ?? d.hair[k].label;
      assert.ok(KINDS.some((w) => want.includes(w) && styles[i].label.includes(w)), `${id}.${styles[i].id}：画面の名前「${styles[i].label}」が、依頼文の髪型「${want}」とちがう`);
    });
  }
}

// ---- 口・手の位置（切り出しの中心とは別） ----
{
  const p = createDefaultSave().persistent;
  const R = B.charm;
  assert.deepEqual(FOCUS_ATTRS, ['mouth', 'hand']);
  // 決めていなければ、部位の位置 = 切り出しの中心
  const [m0] = getCharmPoints(p, 'kissDevil', R);
  assert.deepEqual(charmFocus(m0), { fx: m0.cx, fy: m0.cy });
  // 引いた構図：中心は顔の真ん中、口は少し下
  setCharmPoints(p, 'kissDevil', [{ attr: 'mouth', cx: 0.5, cy: 0.2, zoom: 1.5, fx: 0.52, fy: 0.27 }], R);
  const [m1] = getCharmPoints(p, 'kissDevil', R);
  assert.equal(m1.cx, 0.5);
  assert.deepEqual(charmFocus(m1), { fx: 0.52, fy: 0.27 }, '保存して読み戻せる');
  // 手も決められる。胸は決められない（中心のまま）
  setCharmPoints(p, 'sweetOnee', [{ attr: 'hand', cx: 0.3, cy: 0.5, zoom: 1.4, fx: 0.25, fy: 0.62 }], R);
  assert.deepEqual(charmFocus(getCharmPoints(p, 'sweetOnee', R)[0]), { fx: 0.25, fy: 0.62 }, '手の位置');
  // 口（シーフちゃんの 2 つ目のチャームポイント）
  const stored = setCharmPoints(p, 'thiefChan', [
    { attr: 'bust', cx: 0.5, cy: 0.4, zoom: 2, fx: 0.1, fy: 0.1 },
    { attr: 'mouth', cx: 0.3, cy: 0.5, zoom: 1.4, fx: 0.25, fy: 0.62 }
  ], R);
  assert.equal(stored[0].fx, undefined, '胸は部位の位置を持たない');
  assert.deepEqual(charmFocus(stored[1]), { fx: 0.25, fy: 0.62 });
  // 範囲の外は、画像の中に収める
  setCharmPoints(p, 'kissDevil', [{ attr: 'mouth', cx: 0.5, cy: 0.2, zoom: 1.5, fx: 1.4, fy: -0.2 }], R);
  assert.deepEqual(charmFocus(getCharmPoints(p, 'kissDevil', R)[0]), { fx: 1, fy: 0 });
  // 中心に戻す（fx・fy を消す）と、また中心に合わせて動く
  setCharmPoints(p, 'kissDevil', [{ attr: 'mouth', cx: 0.4, cy: 0.3, zoom: 2 }], R);
  assert.deepEqual(charmFocus(getCharmPoints(p, 'kissDevil', R)[0]), { fx: 0.4, fy: 0.3 });
}

console.log('girl looks / charm focus: ok');

// ---- 立ち姿の図鑑：チャームポイントを決めた子だけ。負けた階の記録 ----
{
  const { hasCharmSetup } = await import('../src/ui/girlCodexView.js');
  const { recordDefeat } = await import('../src/battle/learning.js');
  const p = createDefaultSave().persistent;
  assert.equal(hasCharmSetup(p, 'thiefChan'), false, 'まだ決めていない子は、キャラ設定を開く');
  setCharmPoints(p, 'thiefChan', [{ attr: 'bust', cx: 0.5, cy: 0.4, zoom: 2 }], B.charm);
  assert.equal(hasCharmSetup(p, 'thiefChan'), true, '決めた子は、図鑑を開く');
  recordDefeat(p, { causeRaceId: 'thiefChan', skillId: 'thiefBackHold', defeatType: 'beatenDown', floor: 3, stageId: 'dungeon' }, B);
  recordDefeat(p, { causeRaceId: 'thiefChan', skillId: 'thiefBackHold', defeatType: 'beatenDown', floor: 3, stageId: 'dungeon' }, B);
  recordDefeat(p, { causeRaceId: 'thiefChan', skillId: 'thiefKiss', defeatType: 'beatenDown', floor: 1, stageId: 'meadow' }, B);
  assert.deepEqual(p.codex.entries.thiefChan.defeatFloors, { 'dungeon:3': 2, 'meadow:1': 1 }, 'どのステージの何階で負けたか');
  assert.equal(p.codex.entries.thiefChan.defeats, 3);
}
console.log('statue codex: ok');
