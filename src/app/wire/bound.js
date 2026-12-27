// File: src/app/wire/bound.js
// 配線：拘束の始まり・人数の変化・終わり（2026-12-27。src/main.js から切り出し）
import { app } from '../state.js';
import { combat, later, bgm, timeMode, exploration } from '../core.js';
import { boundCharm } from '../battleViews.js';
import { holdClicks } from '../scene.js';

//   2026-12-17：我慢のしずくをチャームポイントへ吸い寄せる流れ（pullTo・siphon）は外した。しずくはふつうにこぼれる
// 台詞の順番を作るための、少し遅れた処理
// 「あとで」：待っているあいだに拠点へ戻った・次の冒険に入ったら、動かさない（2026-12-23。前の冒険の技の続きが、次の冒険に届かないように）
combat.on('later', ({ sec, fn }) => {
  const run = combat.runEpoch;
  later(sec, () => { if (combat.runEpoch === run) fn(); });
});

combat.on('boundStart', () => {
  bgm.play('bound');
  app.boundPortraitLoading = true;
  void (async () => {
    try {
      await boundCharm.sync(combat.bound?.binders ?? []);
    } catch (error) {
      console.error('拘束画像の読み込みに失敗しました', error);
    } finally {
      app.boundPortraitLoading = false;
      if (combat.bound) timeMode.enterBound();
    }
  })();
});
combat.on('boundChanged', ({ binders }) => {
  const currentBinders = binders.map((unit) => combat.bound?.binders.find((binder) => binder.unit === unit)).filter(Boolean);
  void boundCharm.sync(currentBinders).catch((error) => {
    console.error('拘束画像の読み込みに失敗しました', error);
  });
});
combat.on('boundEnd', ({ defeated } = {}) => {
  // 脱出の連打の残りが、クリック移動・攻撃に化けないように
  holdClicks();
  exploration.travel = null;
  exploration.buffer = null;
  if (!defeated) exploration.startHeroTurn(true);
  bgm.play('explore');
  boundCharm.clear();
  if (timeMode.mode === 'BOUND') timeMode.leave();
});
timeMode.on('boundSecond', () => {
  combat.boundSecond();
  // 絶頂開始時のHPドレインで倒れた場合は、通常ターン処理を通らないためここで敗北処理を行う。
  if (combat.defeated) exploration.handleDefeat();
});
timeMode.on('boundTick', () => exploration.boundTick());
timeMode.on('boundMove', () => exploration.boundMove());
