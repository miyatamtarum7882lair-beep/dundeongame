// File: src/app/wire/obey.js
// しつけの選択（2026-12-27。src/main.js から切り出し。見た目は ui/offerCards.js）
//   2026-12-01。なつかせ上手のトレーナー（battle/girls/stage4/domainGirls.js）：なつき度が満タンになると、3 つから選ばされる（どれも損。「選ばない」は無い）
import { B } from '../../data/balance.js';
import { tamerObeyChoose } from '../../battle/girls/stage4/domainGirls.js';
import { openOfferCards } from '../../ui/offerCards.js';
import { uiScaleOf } from '../../ui/uiKit.js';
import { audio, combat, clock, save } from '../core.js';

const ICONS = { sit: '⇩', down: '💧', paw: '✋' };

combat.obeyUi = true;
combat.on('tamerObey', ({ unit, options }) => {
  clock.pause('obey');
  openOfferCards({
    font: B.ui.fontFamily, scale: uiScaleOf(save), zIndex: 946, back: '120, 70, 10', titleColor: '#ffd36b', playSE: (id) => audio.playSE(id),
    title: `${unit.name}「はい、しつけの時間♡ ……どれにする？」`, sub: 'なつき度が満タン。どれを選んでも損（損の種類が違う）', pickLabel: '従う', skip: null,
    cards: options.map((o) => ({ value: o.kind, icon: ICONS[o.kind] ?? '♡', name: `「${o.label}」`, color: '#ffb020', text: o.desc })),
    onPick: (kind) => { clock.resume('obey'); tamerObeyChoose(combat, kind); }
  });
});
