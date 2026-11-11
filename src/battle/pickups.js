// File: src/battle/pickups.js
// 床に落ちている物（夢の中のダンジョン）。数値は balance.js の pickups。
//   gold   ：踏むと拾う（所持金）
//   weapon ：剣+・斧・槍・グローブ（その冒険だけ）。踏むと「装備する／置いていく」
//   gear   ：部位の装備（耐性）。踏むと「装備する／持ち物に入れる／置いていく」
import { GEAR, SLOT_NAMES } from '../data/shopCatalog.js';
import { makeGear } from './economy.js';
import { weaponLabel } from './heroBonus.js';
import { TILE } from '../dungeon/generate.js';

const RARE_WEAPONS = ['axe', 'spear', 'glove', 'sword'];

function rollPlus(B) {
  const c = B.pickups.plusChance;
  let r = Math.random();
  for (let i = 0; i < c.length; i++) {
    if (r < c[i]) return i;
    r -= c[i];
  }
  return 0;
}

/** 落ちている武器を 1 つ作る（剣は +1 以上だけ） */
export function rollWeapon(B) {
  const id = RARE_WEAPONS[Math.floor(Math.random() * RARE_WEAPONS.length)];
  let plus = rollPlus(B);
  if (id === 'sword') plus = Math.max(1, plus);
  return { id, plus };
}

/** 落ちている部位の装備を 1 つ作る（触れたがりの手袋のような、呪いめいた物は落ちていない） */
export function rollGear() {
  const ids = Object.keys(GEAR).filter((id) => !GEAR[id].touchAlways && !GEAR[id].noDrop);
  return makeGear(ids[Math.floor(Math.random() * ids.length)]);
}

/** その階に落とす物 */
export function makeFloorPickups(exp, gen, floor, B) {
  const P = B.pickups;
  const map = exp.map;
  const cells = [];
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      if (map.tileAt(x, y) !== TILE.FLOOR || exp.unitAt(x, y)) continue;
      if (Math.abs(x - gen.start.x) + Math.abs(y - gen.start.y) < 3) continue;
      cells.push({ x, y });
    }
  }
  const take = () => (cells.length ? cells.splice(Math.floor(Math.random() * cells.length), 1)[0] : null);
  const out = [];
  const n = P.gold.min + Math.floor(Math.random() * (P.gold.max - P.gold.min + 1));
  for (let i = 0; i < n; i++) {
    const c = take();
    if (!c) break;
    const amount = Math.max(1, Math.round((P.gold.base + P.gold.perFloor * floor) * (1 - P.gold.spread + Math.random() * 2 * P.gold.spread)));
    out.push({ ...c, kind: 'gold', amount });
  }
  // 繁華街：夜の店（建物の中）には、お金の山が多い
  const SC = B.stages?.[gen.stageId ?? map.stageId];
  if (SC?.shopGold) {
    for (const r of (gen.rooms ?? []).filter((x) => x.shop)) {
      const k = SC.shopGold.min + Math.floor(Math.random() * (SC.shopGold.max - SC.shopGold.min + 1));
      for (let i = 0; i < k; i++) {
        const x = r.x + Math.floor(Math.random() * r.w);
        const y = r.y + Math.floor(Math.random() * r.h);
        const ci = cells.findIndex((c) => c.x === x && c.y === y);
        if (ci < 0) continue;
        cells.splice(ci, 1);
        const amount = Math.max(1, Math.round((P.gold.base + P.gold.perFloor * floor) * (1 + Math.random() * P.gold.spread)));
        out.push({ x, y, kind: 'gold', amount, shop: true });
      }
    }
  }
  // 拠点の強化「落とし物の勘」で装備が出やすく。寄り道「宝物の間」なら必ず
  const boost = exp.floorBoost ?? {};
  const luck = B.baseUpgradeValues.pickupLuck * (exp.save?.persistent?.baseUpgrades?.pickupLuck ?? 0);
  if (boost.goldMul > 1) {
    const extra = out.filter((o) => o.kind === 'gold' && !o.shop).length * (boost.goldMul - 1);
    for (let i = 0; i < extra; i++) {
      const c = take();
      if (!c) break;
      const amount = Math.max(1, Math.round((P.gold.base + P.gold.perFloor * floor) * (1 - P.gold.spread + Math.random() * 2 * P.gold.spread)));
      out.push({ ...c, kind: 'gold', amount });
    }
  }
  if (boost.equip || Math.random() < (SC?.equipChance ?? P.equipChance) + luck) {
    const c = take();
    if (c) {
      if (Math.random() < P.weaponShare) out.push({ ...c, kind: 'weapon', item: rollWeapon(B) });
      else out.push({ ...c, kind: 'gear', item: rollGear() });
    }
  }
  return out;
}

/** 名前と説明（調べたときの画面） */
export function pickupInfo(pk, save, B) {
  const W = B.weapons;
  if (pk.kind === 'weapon') {
    const w = pk.item;
    const def = W[w.id];
    const rate = Math.round(((w.id === 'glove' ? W.glove.maxRate : def.maxRate) + W.plusRate * (w.plus ?? 0)) * 100);
    const reach = { sword: '正面と斜め前の 3 マス', axe: 'まわり 8 マスすべて', spear: '剣の 3 マス ＋ 正面 2 マス先', glove: '拳（正面の 1 マス）' }[w.id];
    const extra = w.id === 'glove'
      ? `拳の割合 ${rate}%・連撃率 +${Math.round(W.glove.comboAdd * 100)}%・触れてしまう確率 ${Math.round(W.glove.touchAdd * 100)}%`
      : `1 回で敵の最大HPの ${rate}%・連撃率 ${Math.round(def.comboRate * 100)}%`;
    const hero = save.currentRun.hero;
    const cur = w.id === 'glove' ? (hero.glove ? weaponLabel(hero.glove, B) : 'なし（素手）') : weaponLabel(hero.mainWeapon ?? { id: 'sword', plus: 0 }, B);
    return { title: weaponLabel(w, B), desc: `${reach}。${extra}`, now: `いま：${cur}`, canBag: false };
  }
  const g = pk.item;
  const cur = save.persistent.equipment?.slots?.[g.slot];
  return {
    title: `${g.name}（${SLOT_NAMES[g.slot]}）`,
    desc: `${SLOT_NAMES[g.slot]}への耐性 +${g.resist}・耐久 ${g.dur}（拘束されるたびに溶かされる）`,
    now: `いま：${cur ? cur.name : 'なし'}${cur?.kind === 'gift' ? '（外せない贈り物）' : ''}`,
    canBag: true
  };
}
