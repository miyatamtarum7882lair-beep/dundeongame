// File: src/battle/baseTodo.js
// 拠点で「いま、できること」（2026-12-11 拠点の改修）。旅の掲示板（ui/campBoardView.js）と、置き物の名札の印（ui/mainOverlays.js）が使う。
//   web：雪辱ポイントで開けるスキルウェブのノードの数（自動振り分けと同じ順で、開ける分だけ）
//   train：この周回で、まだ鍛えていない（1）／鍛えた（0）。武闘家ちゃんがいれば稽古、いなければ鍛錬の柱（2026-12-12）・supply：補充の箱で増える道具・chat：仲間どうしのひそひそ話・newAllies：まだ話していないエロ味方
import { autoBuyHeroWeb } from './heroWeb.js';
import { trainReady } from './heroTrain.js';
import { refillTargets } from './refill.js';
import { ITEMS } from '../data/shopCatalog.js';
import { availableLewdAllies, invasionOf } from '../data/lewdAllies.js';
import { heroCarryLevel } from '../core/storage.js';
import { heroStartLevel } from './heroBonus.js';

// 開けるノードの数は、雪辱ポイント・開いたノードが変わったときだけ数え直す（2026-12-19）。
//   拠点の帯（ui/baseDock.js）が毎コマ baseTodo を呼ぶ。数えるには、自動振り分けを最後まで試す（1 つ開くたびに、全ノードを調べ直す）ので、
//   ポイントがたまっているほど重かった（開ける数 × 全ノード。拠点で、止まっていても毎コマ）
const webMemo = new WeakMap();
function webCount(p) {
  if (!p) return 0;
  const key = JSON.stringify([p.rp ?? 0, p.baseUpgrades ?? null, p.heroWebLap ?? null, p.heroWebLapsDone ?? 0, p.rareSkills ?? null]);
  const m = webMemo.get(p);
  if (m && m.key === key) return m.web;
  let web = 0;
  try { web = autoBuyHeroWeb(p, { dryRun: true }).ids.length; } catch { web = 0; }
  webMemo.set(p, { key, web });
  return web;
}

export function baseTodo(p, B) {
  const rp = p?.rp ?? 0;
  const web = webCount(p);
  const train = p && trainReady(p) ? 1 : 0;
  const trainBy = p?.companions?.monk?.lost ? 'pillar' : 'monk';
  const supply = Object.entries(refillTargets(p, B))
    .map(([id, n]) => ({ id, name: ITEMS[id]?.name ?? id, now: p?.consumables?.[id] ?? 0, target: n }))
    .filter((x) => x.now < x.target);
  const ch = p?.companionChat;
  const chat = ch && !p.companions?.[ch.speaker]?.lost && !p.companions?.[ch.listener]?.lost ? ch : null;
  const newAllies = availableLewdAllies(p, B).filter((id) => !p.lewdAllies?.[id]?.met);
  // level（2026-12-19）：吸われたレベルを戻せる（レベルもどし薬・僧侶ちゃん）
  let level = false;
  try { level = Boolean(p) && ((p.heroPowerDrained ?? 0) > 0 || heroCarryLevel(p, B) < heroStartLevel(p, B)); } catch { level = false; }
  return { rp, web, train, trainBy, supply, chat, newAllies, level, invasion: invasionOf(p, B) };
}

/** 置き物・仲間の名札に出す、短い印（無ければ null） */
export function baseNoticeOf(todo, u) {
  if (!todo || !u) return null;
  const k = u.prop?.kind;
  if (k === 'upgradeAltar' && todo.web > 0) return `開けるノード ${todo.web}`;
  if (k === 'trainPillar' && todo.train > 0) return '鍛えられる';
  if (k === 'supplyBox' && todo.supply.length) return '補充できる';
  if (k === 'levelPotion' && todo.level) return 'レベルを戻せる';
  if (k === 'board' && (todo.web || todo.train || todo.supply.length || todo.chat || todo.newAllies.length || todo.level)) return 'できることあり';
  if (u.kind === 'buddy') {
    if (todo.chat && [todo.chat.speaker, todo.chat.listener].includes(u.speciesId)) return 'ひそひそ話';
    if (todo.newAllies.includes(u.speciesId)) return 'はじめまして';
    if (u.speciesId === 'monk' && todo.train > 0) return '稽古できる';
  }
  return null;
}
