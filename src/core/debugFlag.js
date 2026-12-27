// File: src/core/debugFlag.js
// デバッグの操作を使えるか（2026-12-09）：開発中（npm run dev）と、exe にする前の試し（npm run app。electron/main.cjs が ?debug=1 を付ける）だけ。
//   配った exe では使えない（F3 のデバッグ表示と、その間の数字キーのデバッグ操作）
export const DEBUG_ENABLED = Boolean(import.meta.env?.DEV)
  || new URLSearchParams(globalThis.location?.search ?? '').has('debug');

/** はじめての案内（data/firstTips.js）を出さない・拠点の用事をはじめから全部並べる：確認の道具が、?tips=off を付けて開く（2026-12-28。絵が変わらず、途中で止まらないように） */
export const TIPS_OFF = new URLSearchParams(globalThis.location?.search ?? '').get('tips') === 'off';
