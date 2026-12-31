// File: src/battle/baseTodo.js
// 拠点で「いま、できること」（2026-12-11 拠点の改修）。旅の掲示板（ui/campBoardView.js）と、置き物の名札の印（ui/mainOverlays.js）が使う。
import { heroMissing } from './heroWeb.js';
import { refillTargets } from './refill.js';
import { ITEMS } from '../data/shopCatalog.js';
import { availableLewdAllies, invasionOf } from '../data/lewdAllies.js';
import { heroCarryLevel } from '../core/storage.js';
import { heroStartLevel } from './heroBonus.js';


export function baseTodo(p, B) {
  const web = p ? heroMissing(p) : 0;
  const supply = Object.entries(refillTargets(p, B))
    .map(([id, n]) => ({ id, name: ITEMS[id]?.name ?? id, now: p?.consumables?.[id] ?? 0, target: n }))
    .filter((x) => x.now < x.target);
  const ch = p?.companionChat;
  const chat = ch && !p.companions?.[ch.speaker]?.lost && !p.companions?.[ch.listener]?.lost ? ch : null;
  const newAllies = availableLewdAllies(p, B).filter((id) => !p.lewdAllies?.[id]?.met);
  // level（2026-12-19）：吸われたレベルを戻せる（レベルもどし薬・僧侶ちゃん）
  const level = Boolean(p) && heroCarryLevel(p, B) < heroStartLevel(p, B);
  return { web, supply, chat, newAllies, level: level || web > 0, invasion: invasionOf(p, B) };
}

/** 置き物・仲間の名札に出す、短い印（無ければ null） */
export function baseNoticeOf(todo, u) {
  if (!todo || !u) return null;
  const k = u.prop?.kind;
  if (k === 'supplyBox' && todo.supply.length) return '補充できる';
  if ((k === 'levelPotion' || u.speciesId === 'priest') && todo.level) return '力を戻せる';
  if (k === 'board' && (todo.web || todo.supply.length || todo.chat || todo.newAllies.length || todo.level)) return 'できることあり';
  if (u.kind === 'buddy') {
    if (todo.chat && [todo.chat.speaker, todo.chat.listener].includes(u.speciesId)) return 'ひそひそ話';
    if (todo.newAllies.includes(u.speciesId)) return 'はじめまして';
  }
  return null;
}
