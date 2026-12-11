// File: src/battle/baseTodo.js
// 拠点で「いま、できること」（2026-12-11 拠点の改修）。旅の掲示板（ui/campBoardView.js）と、置き物の名札の印（ui/mainOverlays.js）が使う。
//   web：雪辱ポイントで開けるスキルウェブのノードの数（自動振り分けと同じ順で、開ける分だけ）
//   train：鍛錬の柱で、いま上げられる項目の数・supply：補充の箱で増える道具・chat：仲間どうしのひそひそ話・newAllies：まだ話していないエロ味方
import { autoBuyHeroWeb } from './heroWeb.js';
import { TRAIN_KEYS, trainLv, trainCost, trainCfg } from './heroTrain.js';
import { refillTargets } from './refill.js';
import { ITEMS } from '../data/shopCatalog.js';
import { availableLewdAllies, invasionOf } from '../data/lewdAllies.js';

export function baseTodo(p, B) {
  const rp = p?.rp ?? 0;
  let web = 0;
  try { web = autoBuyHeroWeb(p, { dryRun: true }).ids.length; } catch { web = 0; }
  const train = TRAIN_KEYS.filter((k) => { const lv = trainLv(p, k); return lv < (trainCfg(B, k)?.max ?? 0) && rp >= trainCost(B, k, lv); }).length;
  const supply = Object.entries(refillTargets(p, B))
    .map(([id, n]) => ({ id, name: ITEMS[id]?.name ?? id, now: p?.consumables?.[id] ?? 0, target: n }))
    .filter((x) => x.now < x.target);
  const ch = p?.companionChat;
  const chat = ch && !p.companions?.[ch.speaker]?.lost && !p.companions?.[ch.listener]?.lost ? ch : null;
  const newAllies = availableLewdAllies(p).filter((id) => !p.lewdAllies?.[id]?.met);
  return { rp, web, train, supply, chat, newAllies, invasion: invasionOf(p, B) };
}

/** 置き物・仲間の名札に出す、短い印（無ければ null） */
export function baseNoticeOf(todo, u) {
  if (!todo || !u) return null;
  const k = u.prop?.kind;
  if (k === 'upgradeAltar' && todo.web > 0) return `開けるノード ${todo.web}`;
  if (k === 'trainPillar' && todo.train > 0) return '鍛えられる';
  if (k === 'supplyBox' && todo.supply.length) return '補充できる';
  if (k === 'board' && (todo.web || todo.train || todo.supply.length || todo.chat || todo.newAllies.length)) return 'できることあり';
  if (u.kind === 'buddy') {
    if (todo.chat && [todo.chat.speaker, todo.chat.listener].includes(u.speciesId)) return 'ひそひそ話';
    if (todo.newAllies.includes(u.speciesId)) return 'はじめまして';
  }
  return null;
}
