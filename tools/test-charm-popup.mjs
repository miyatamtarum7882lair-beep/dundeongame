// File: tools/test-charm-popup.mjs
// 2026-11-23：技でチャームポイントの絵が出ているあいだ、吸った数字は、ドット絵ではなく、その絵の上に（app/wire/skillFx.js の charmAnchorWorld）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { CharmStrikeView } from '../src/ui/charmStrikeView.js';
import { FlashbackFx } from '../src/ui/flashbackFx.js';

{
  const v = new CharmStrikeView({ loadPortrait: async () => null, getPoints: () => [], charmCfg: {} });
  await v.start({ speciesId: 'soleImp', attr: 'foot', beats: 2 });
  assert.equal(v.anchorFor('soleImp'), null, '絵がまだ出ていなければ、ドット絵の上のまま');
  v.active.canvas = {};
  const a = v.anchorFor('soleImp');
  assert.ok(a && a.x === 640 && a.y < 720 * 0.52, `絵の真ん中より少し上（${JSON.stringify(a)}）`);
  assert.equal(v.anchorFor('nekoMaid'), null, 'ほかの子の数字は、その子の上');
  v.active.t = v.active.total;
  assert.equal(v.anchorFor('soleImp'), null, '消えかけたら、ドット絵の上');
}
{
  const f = new FlashbackFx({ cfg: B.flashbackFx, render: B.render });
  const id = f.start({ kind: 'glimpse', attr: 'bust', mode: 'full', durationSec: 1.2, speciesId: 'sexyBunny' });
  assert.ok(id);
  assert.equal(f.anchorFor('sexyBunny'), null, '絵が届く前は、ドット絵の上');
  f.setArt(id, {});
  f.active.age = 0.3;   // 出てから少しあと（update は画面の部品に触れるので、時間だけ進める）
  const a = f.anchorFor('sexyBunny');
  assert.ok(a && Math.abs(a.x - B.render.logicalWidth / 2) < 1, `一瞬のアップの、絵の上（${JSON.stringify(a)}）`);
  assert.equal(f.anchorFor('soleImp'), null);
}
console.log('charm popup: ok');
