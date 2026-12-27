// File: src/ui/detourView.js
// 寄り道を選ぶ画面：階段を降りるとき、部屋を 1 つ選んで次の階へ。見た目と選び方は ui/offerCards.js
//   ステージ 2（2026-11-23）：先に、次の階の地形を 2 つの候補から選ぶ（4 つの地形から、くじで 2 つ）。そのあと寄り道
import { DETOURS_BY_ID } from '../data/detours.js';
import { stageCfg } from '../data/stages.js';
import { BROTHEL_BY_ID, BROTHEL_ICONS } from '../data/brothelFloors.js';
import { openOfferCards } from './offerCards.js';
import { el } from './uiKit.js';

/** 地形の札のもと（名前・説明・色・印）。淫魔城（2026-12-05）は、次の階のマップ（data/brothelFloors.js） */
function terrainInfo(B, stageId, terrains) {
  const out = { ...(stageCfg(B, stageId)?.terrains ?? {}) };
  if (stageId !== 'brothel') return out;
  for (const id of terrains) {
    const F = BROTHEL_BY_ID[id];
    if (F) out[id] = { label: F.name, desc: F.desc, color: F.color, icon: BROTHEL_ICONS[id] ?? '♥', raw: F.raw };
  }
  return out;
}

/**
 * @param {{ B: object, options: string[], floor: number, terrains?: string[], exits?: object|null, stageId?: string, scale?: number, onChoose: (id: string, terrain: string|null) => void }} o
 *   exits：繁華街（ステージ 3）の、街区ごとの出口の条件（{ 街区: 'night' | 'key' | 'lamp' }）。札に書く
 */
export function openDetourView({ B, options, floor, terrains = [], exits = null, stageId = null, onChoose, scale, playSE = null }) {
  const TS = terrainInfo(B, stageId, terrains);
  const XS = stageCfg(B, stageId)?.exits ?? {};
  const base = { font: B.ui.fontFamily, scale, playSE, back: '60, 24, 70', skip: null };
  const view = {};   // いま開いている画面（root は、段ごとに入れかわる）

  // 1 段目：次の階の地形
  const terrainCard = (id) => {
    const t = TS[id] ?? { label: id, desc: '', color: '#ffb3d9', icon: '✿' };
    const X = exits?.[id] ? XS[exits[id]] : null;
    return {
      value: id, icon: t.icon ?? '✿', name: t.label, color: t.color ?? '#ffb3d9', text: t.desc,
      warn: t.raw ? ['生々しい階：城そのものが、搾ってくる'] : [],
      note: X ? `出口：${X.icon} ${X.label}（${X.desc}）` : ''
    };
  };
  const showTerrain = () => Object.assign(view, openOfferCards({
    ...base, title: '次の階', sub: stageId === 'brothel' ? `${floor} 階は、どちらの間へ？` : `${floor} 階は、どちらの道へ？`, pickLabel: 'ここへ行く',
    cards: terrains.map(terrainCard), onPick: showDetour
  }));

  // 2 段目：寄り道
  const showDetour = (terrain = null) => {
    const t = terrain ? TS[terrain] : null;
    Object.assign(view, openOfferCards({
      ...base, title: '寄り道', sub: `${floor} 階へ降りる前に、どの部屋に寄る？`, pickLabel: 'ここに寄る',
      lead: terrain ? el('div', `次の階：${t?.icon ?? ''} ${t?.label ?? terrain}`, { fontSize: 'calc(var(--u) * 15)', fontWeight: 'bold', color: t?.color ?? '#ffb3d9' }) : null,
      cards: options.map((id) => { const d = DETOURS_BY_ID[id]; return { value: id, icon: d.icon, name: d.name, color: d.color, text: d.desc, warn: d.risk ? [`危険：${d.risk}`] : [] }; }),
      onPick: (id) => onChoose(id, terrain)
    }));
  };
  if (terrains.length) showTerrain();
  else showDetour();
  return view;
}
