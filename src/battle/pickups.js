// File: src/battle/pickups.js
// 床に落ちている物（夢の中のダンジョン）。数値は balance.js の pickups。
//   gold   ：踏むと拾う（所持金）
//   weapon     ：砥石（いまの武器 +1〜+2。その冒険だけ）。踏むと「使う／置いていく」
//   weaponItem ：武器（data/equipment.js）。拾ったときだけ持ち替えられる。「持ち替える／置いていく」
//   gear       ：防具（部位ごとの耐性）。拾ったときだけ着け替えられる。「着る／置いていく」
//   relic      ：装飾品（data/relics.js）。着けるまで、呪われているか分からない。枠が埋まっていたら持ち物へ
import { ARMORS, WEAPON_ITEMS, makeArmor, makeWeaponItem, armorText, ACCESSORY_SLOTS } from '../data/equipment.js';
import { weaponUnlocked } from '../data/weapons.js';
import { weaponLabel, attackPower, heroWeapon } from './heroBonus.js';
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

/** 落ちている防具を 1 つ作る（触れたがりの手袋のような、呪いめいた物は落ちていない） */
export function rollGear() {
  const ids = Object.keys(ARMORS).filter((id) => !ARMORS[id].touchAlways && !ARMORS[id].noDrop);
  return makeArmor(ids[Math.floor(Math.random() * ids.length)]);
}

/**
 * 落ちている武器を 1 つ作る：いま持っている種類（type）だけ。深い階ほど、良い物まで出る（1 階 ★1、2〜3 階 ★2 まで、4 階〜 ★3 まで）
 *   type を省くと、開放した種類から（デバッグ用）
 */
export function rollWeaponItem(persistent, floor = 1, rnd = Math.random, type = null) {
  const top = Math.min(3, 1 + Math.floor(Math.max(1, floor) / 2));
  const ids = Object.keys(WEAPON_ITEMS).filter((id) => WEAPON_ITEMS[id].tier <= top && (type ? WEAPON_ITEMS[id].type === type : weaponUnlocked(persistent, WEAPON_ITEMS[id].type)));
  if (!ids.length) return null;
  return makeWeaponItem(ids[Math.floor(rnd() * ids.length)]);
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
  // 牢獄の区画（ステージ 1）：扉の開いた牢の中に、お金の山
  for (const s of gen.goldSpots ?? []) {
    const ci = cells.findIndex((c) => c.x === s.x && c.y === s.y);
    if (ci < 0) continue;
    cells.splice(ci, 1);
    const amount = Math.max(1, Math.round((P.gold.base + P.gold.perFloor * floor) * (1.2 + Math.random() * P.gold.spread)));
    out.push({ x: s.x, y: s.y, kind: 'gold', amount, cell: true });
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
      // 砥石・武器・防具
      const S = P.shares;
      const r = Math.random() * (S.whetstone + S.weapon + S.armor);
      const wi = r >= S.whetstone && r < S.whetstone + S.weapon ? rollWeaponItem(exp.save?.persistent, floor, Math.random, exp.save ? heroWeapon(exp.save) : null) : null;   // いま持っている種類の武器だけ
      if (r < S.whetstone) out.push({ ...c, kind: 'weapon', item: rollWeapon(B) });
      else if (wi) out.push({ ...c, kind: 'weaponItem', item: wi });
      else out.push({ ...c, kind: 'gear', item: rollGear() });
    }
  }
  // 装飾品（呪われているかもしれない）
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
    const full = have.length >= ACCESSORY_SLOTS;
    // 呪われているかは、着けるまで分からない（呪いの目利きで見抜けたら、代償も出す）
    const hint = r.known
      ? (def.cursed ? `【呪い】${def.cost}（着けたら外せない）` : '【祝福】呪いは無い')
      : '呪われているかどうかは、着けるまで分からない（呪いは外せない）';
    return {
      title: `${def.icon} ${def.name}`, head: r.known && def.cursed ? '☠ 呪いの気配がする装飾品 ☠' : '✧ 装飾品が落ちている ✧', equipLabel: full ? '拾う' : '着ける',
      desc: `${def.desc}。${hint}`, cursedKnown: Boolean(r.known && def.cursed),
      now: full ? `装飾品の枠は埋まっている（${have.join('・')}）。拾うと持ち物へ。ステータス画面で付け替えられる` : `着けている物：${have.length ? have.join('・') : 'なし'}`, canBag: false
    };
  }
  if (pk.kind === 'weaponItem') {
    const it = pk.item;
    return {
      title: `${it.name}（${W[it.type]?.name ?? it.type}）`, head: '✦ 武器が落ちている ✦', equipLabel: '持ち替える',
      desc: `攻撃力 ${(W[it.type]?.attack ?? 0) + it.atk}（${W[it.type]?.name ?? ''}の素の攻撃力 +${it.atk}）。${WEAPON_ITEMS[it.id]?.desc ? `効果：${WEAPON_ITEMS[it.id].desc}。` : ''}持ち替えるのは、拾ったときだけ`,
      now: `いま：${weaponLabel(save, B)}（攻撃力 ${Math.round(attackPower(save, B))}）`, canBag: false
    };
  }
  const g = pk.item;
  const cur = save.persistent.equipment?.armor;
  return {
    title: g.name, head: '✦ 防具が落ちている ✦', equipLabel: '着る',
    desc: `耐性 ${armorText(g)}・耐久 ${g.dur}（拘束されるたびに、責められた部位を覆う防具が溶かされる）。着替えるのは、拾ったときだけ`,
    now: `いま：${cur ? `${cur.name}（${armorText(cur)}）` : 'なし'}`,
    canBag: false
  };
}
