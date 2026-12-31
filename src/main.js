// File: src/main.js
// ゲームの入口（2026-12-27：中身は src/app/ に分けた）。部品と配線を、下の順に読みこんでから、拠点とタイトルを出して、ループを始める
//   core（土台：セーブ・時計・音・探索・戦闘・画面の層・入力）→ 画面の部品（〜Views・docks）→ 場面ごとの機能 → 配線（wire/）→ 描画とループ
//   決まり：core.js は、state.js のほかの src/app のファイルを取り込まない（作る順がくずれる）。画面をまたいで変わる値は、state.js の app に置く
import { exploration } from './app/core.js';
import './app/battleViews.js';
import './app/gaugeViews.js';
import './app/mapViews.js';
import './app/docks.js';
import './app/windowEvents.js';
import './app/wire/skillFx.js';
import './app/wire/soloScene.js';
import './app/wire/gaugeFeed.js';
import './app/wire/drains.js';
import './app/wire/webs.js';
import './app/wire/hudFx.js';
import './app/wire/domains.js';
import './app/wire/bound.js';
import './app/wire/explore.js';
import './app/wire/haven.js';
import './app/wire/obey.js';
import { showTitleScreen } from './app/runFlow.js';
import { loop } from './app/loop.js';
import './app/devHandle.js';

exploration.startBase();   // タイトルの裏も、拠点マップ（ダンジョンの階のログを出さない）
showTitleScreen();
requestAnimationFrame(loop);
