// File: src/ui/nextFloorView.js
// 次の階のマップを選ぶ画面：階段を降りるとき、2 枚の札から 1 つ（桃色の地下迷宮・草原・繁華街・屋敷）。見た目と選び方は ui/offerCards.js
import { stageCfg } from '../data/stages.js';
import { openOfferCards } from './offerCards.js';

/**
 * @param {{ B: object, floor: number, terrains: string[], exits?: object|null, stageId?: string, scale?: number, onChoose: (terrain: string) => void }} o
 *   exits：繁華街（ステージ 3）の、街区ごとの出口の条件（{ 街区: 'night' | 'key' | 'lamp' }）。札に書く
 */
export function openNextFloorView({ B, floor, terrains, exits = null, stageId = null, onChoose, scale, playSE = null }) {
  const SC = stageCfg(B, stageId);
  const card = (id) => {
    const t = SC?.terrains?.[id] ?? { label: id, desc: '' };
    const X = exits?.[id] ? SC?.exits?.[exits[id]] : null;
    return { value: id, icon: t.icon ?? '✿', name: t.label, color: t.color ?? '#ffb3d9', text: t.desc, note: X ? `出口：${X.icon} ${X.label}（${X.desc}）` : '' };
  };
  return openOfferCards({
    font: B.ui.fontFamily, scale, playSE, back: '60, 24, 70', skip: null,
    title: '次の階', sub: `${floor} 階は、どちらの道へ？`, pickLabel: 'ここへ行く', cards: terrains.map(card), onPick: onChoose
  });
}
