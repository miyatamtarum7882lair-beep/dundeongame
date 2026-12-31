// File: src/app/denySe.js
// できないことを押したときの音（2026-12-31。前は、左下の文だけで、音が無かった）
//   魔力が足りない … 光が集まらずに、ほどける（manaEmpty）／ほかのわけ … 画面の「できない」の音（uiDeny）を、小さく
import { audio } from './core.js';

export function denySe(why) {
  if (String(why ?? '').startsWith('魔力が足りない')) audio.playSE('manaEmpty');
  else audio.playSE('uiDeny', { gain: 0.5 });
}
