// File: src/core/audioFiles.js
// 音のファイルの一覧（2026-12-25）。vite.config.js が、開発サーバーの起動時・ビルド時に public/assets/ を見て、__AUDIO_FILES__ に入れる
//   前は、500 の SE × 3 種類の拡張子を全部たずねていて、録音が読み終わるまで 30 秒以上かかっていた
//   一覧が無いとき（テスト）は null＝これまでどおり、たずねて回る
const AUDIO_FILES = typeof __AUDIO_FILES__ === 'undefined' ? null : __AUDIO_FILES__;

/** そのファイルがあるか（dir：'se'・'bgm'。一覧が無いときは、たずねてみるしかないので true） */
export const hasAudioFile = (dir, name) => !AUDIO_FILES || (AUDIO_FILES[dir] ?? []).includes(name);
