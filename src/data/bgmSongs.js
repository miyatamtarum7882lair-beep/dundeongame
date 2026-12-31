// File: src/data/bgmSongs.js
// BGM の楽譜の入口（2026-12-28：マップごとに 1 曲。前はステージに 1 曲だった）。鳴らすのは core/bgm.js、編曲は core/bgm/arrange.js、読み方は core/bgmTheory.js
//   BGM_SONGS[ステージ] = { theme, main, maps: { マップ: 曲 }, boss, like: { 曲の無いマップ: 借りるマップ } }
//     theme：ステージの主題 { key, 4: [和音, 旋律], 3: [...] }（4 拍子・3 拍子）。曲の form の T で、調を合わせて借りる
//     main：マップの曲が無いときの曲／boss：ボスの階の曲
//   曲 = {
//     meter 拍子（4 か 3）・bpm・swing 裏の 8 分を遅らせる割合
//     A・B・C：['和音 | 和音 | ...', '旋律']（8 小節ずつ）／T：主題を借りる調の名前
//     form：'I1 A2 B3 T3 A4'…部分の順と、厚さ（1 旋律と下じき・2 ＋低音と太鼓・3 ＋対旋律・4 ＋ハモり）。I は前奏（はじめの 1 回だけ）
//     lead・lead2（B と主題で替わる）・ctr 対旋律・pad 下じき・arp [楽器, 型]・comp [楽器, 刻み]・bass [楽器, 型]・drums 太鼓の型・fill おかず（型は core/bgm/grooves.js、楽器は instruments.js）
//     oct・oct2・arpOct・compOct：高さをずらす（半音）／mix：役ごとの大きさ（デシベル）
//     room 部屋の響き・wet 響きの量・echo こだま（echoAt：16 分の数）・pump 4 つ打ちで下じきをくぼませる・breath 何小節に 1 回の吐息・timp ティンパニ
//     keepGroove：拘束中も、ノリを残して鼓動を重ねる
//   }
//   旋律の書き方：'Ab5:3 F5 r:2 | ...'…音名＋オクターブ、:長さ は 8 分音符の数（無ければ 1）、r 休み、| 小節
import title, { base } from './bgm/title.js';
import dungeon from './bgm/dungeon.js';
import meadow from './bgm/meadow.js';
import district from './bgm/district.js';
import mansion from './bgm/mansion.js';
import brothel from './bgm/brothel.js';
import east from './bgm/east.js';
import academy from './bgm/academy.js';
import lagoon from './bgm/lagoon.js';

export const BGM_SONGS = { title, base, dungeon, meadow, district, mansion, brothel, east, academy, lagoon };
