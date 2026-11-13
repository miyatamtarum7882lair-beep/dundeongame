// File: src/battle/pickups.js
// 床に落ちている物（夢の中のダンジョン）。数値は balance.js の pickups。
//   gold   ：踏むと拾う（所持金）
//   weapon ：砥石（いまの武器 +1〜+2。その冒険だけ）。踏むと「使う／置いていく」
//   relic  ：装身具（data/relics.js）。着けるまで、呪われているか分からない。踏むと「着ける／置いていく」
//   gear   ：部位の装備（耐性）。踏むと「装備する／持ち物に入れる／置いていく」
import { GEAR, SLOT_NAMES } from '../data/shopCatalog.js';
import { makeGear } from './economy.js';
import { weaponLabel, attackPower } from './heroBonus.js';
import { TILE } from '../dungeon/generate.js';
import { RELICS, rollRelic } from '../data/relics.js';

function rollPlus(B) {
  const c = B.pickups.plusChance;
  let r = Math.random();
  for (let i = 0; i < c.length; i++) {
    if (r < c[i]) return i;
    r -= c[i];
  }
  return 0;
}

/** 落ちている砥石を 1 つ作る（+1〜+2） */
export function rollWeapon(B) {
  return { id: 'whetstone', plus: Math.max(1, rollPlus(B)) };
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
  // 装身具（呪われているかもしれない）
  if (B.relics && Math.random() < B.relics.relicChance) {
    const c = take();
    if (c) out.push({ ...c, kind: 'relic', item: rollRelic(B, exp.save?.persistent) });
  }
  return out;
}

/** 名前と説明（調べたときの画面） */
export function pickupInfo(pk, save, B) {
  const W = B.weapons;
  if (pk.kind === 'weapon') {
    const n = pk.item.plus ?? 1;
    return {
      title: `砥石 +${n}`, head: '✦ 砥石が落ちている ✦', equipLabel: '使う',
      desc: `いまの武器を +${n} する（攻撃力 +${W.plusAttack * n}。この冒険だけ）`,
      now: `いま：${weaponLabel(save, B)}（攻撃力 ${Math.round(attackPower(save, B))}）`, canBag: false
    };
  }
  if (pk.kind === 'relic') {
    const r = pk.item;
    const def = RELICS[r.id];
    const have = (save.currentRun.relics ?? []).map((x) => RELICS[x.id]?.name).filter(Boolean);
    // 呪われているかは、着けるまで分からない（呪いの目利きで見抜けたら、代償も出す）
    const hint = r.known
      ? (def.cursed ? `【呪い】${def.cost}（着けたら外せない）` : '【祝福】呪いは無い')
      : '呪われているかどうかは、着けるまで分からない（呪いは外せない）';
    return {
      title: `${def.icon} ${def.name}`, head: r.known && def.cursed ? '☠ 呪いの気配がする装身具 ☠' : '✧ 装身具が落ちている ✧', equipLabel: '着ける',
      desc: `${def.desc}。${hint}`, cursedKnown: Boolean(r.known && def.cursed),
      now: `着けている物：${have.length ? have.join('・') : 'なし'}`, canBag: false
    };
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
