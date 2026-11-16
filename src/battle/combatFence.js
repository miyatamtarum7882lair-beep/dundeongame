// File: src/battle/combatFence.js
// Combat のメソッド群：盗品の闇取引（シーフ系の敵 × 行商ちゃん）。数値は balance.js の fence
//   1. シーフ系の子（fence.thieves）の盗む技が当たると、お金・アイテムに加えて、ときどき装備（武器・防具・装飾品）を盗まれる
//      盗まれた物は、その子が持っている（currentRun.loot = [{ thiefId, kind, ... }]）。倒せば取り返せる
//   2. 行商ちゃんがいる階では、盗品を持った子は、行商ちゃんのところへ走っていく（気まぐれ猫が奪った武器も）
//   3. たどり着かれると、盗品を売られる。売った子は全回復し、その種族の力が目覚める（永続。data/awakenings.js の fence_<種族>）
//        シーフちゃん：大怪盗の手口／盗賊お姉さん：根こそぎの盗賊／海賊メイド：七つの海の手癖／気まぐれ猫：気まぐれの本性
//      売られた物は、行商ちゃんの「買い戻し」に並ぶ（装備は currentRun.fencedGear、アイテムは persistent.stolenItems）
//   4. 階を移ると、持ち逃げされた物も、行商ちゃんの「買い戻し」に流れる
import { RELICS } from '../data/relics.js';
import { ITEMS } from '../data/shopCatalog.js';
import { chebyshev } from '../dungeon/gridMath.js';

/** 盗品の名前 */
export function lootName(l) {
  if (l.kind === 'weapon') return l.item?.name ?? '武器';
  if (l.kind === 'armor') return l.item?.name ?? '防具';
  if (l.kind === 'relic') return RELICS[l.id]?.name ?? '装飾品';
  return ITEMS[l.id]?.name ?? 'アイテム';
}

/** 素の武器（拠点で選んだ種類）を、盗品として持てる形にする */
export function plainWeaponItem(B, type) {
  return { plain: true, type, name: B.weapons[type]?.name ?? '武器', tier: 0, atk: 0 };
}

/** 買い戻しの値段（行商ちゃんの値引きの前） */
export function gearBuyBackBase(B, g) {
  const P = B.fence.price;
  const mul = g.priceMul ?? 1;   // 目覚めた盗賊に売られた物は高い
  if (g.kind === 'weapon') return P.weapon[Math.max(0, Math.min(P.weapon.length - 1, g.item?.tier ?? 1))] * mul;
  if (g.kind === 'armor') return P.armor * mul;
  return P.relic * mul;
}

export const fenceMethods = {
  fenceCfg() {
    return this.B.fence;
  },

  isFenceThief(e) {
    return Boolean(e && this.B.fence.thieves.includes(e.speciesId));
  },

  /** その子が持っている盗品 */
  lootOf(e) {
    return (this.save.currentRun.loot ?? []).filter((l) => l.thiefId === e.id);
  },

  /** 盗品を持たせる（アイテムは economy.steal から。持たせたら true） */
  fenceHold(e, loot) {
    if (!this.isFenceThief(e)) return false;
    const run = this.save.currentRun;
    run.loot ??= [];
    run.loot.push({ ...loot, thiefId: e.id, raceId: e.speciesId });
    this.fenceQuest(e, loot);
    return true;
  },

  // ---- クエスト（この冒険だけ。currentRun.quests）：盗まれた物を取り返す ----
  //   state：active（追いかけている）／done（取り返した）／failed（売られた・持ち逃げされた）。ステータス画面（M）の「クエスト」に出る
  fenceQuest(e, loot) {
    const run = this.save.currentRun;
    run.quests ??= [];
    let q = run.quests.find((x) => x.thiefId === e.id && x.state === 'active' && x.floor === run.floor);
    const fresh = !q;
    if (!q) {
      q = { id: `q${run.quests.length + 1}`, thiefId: e.id, thief: e.name, raceId: e.speciesId, items: [], state: 'active', floor: run.floor };
      run.quests.push(q);
    }
    q.items.push(lootName(loot));
    const hero = this.exp.hero;
    if (fresh && hero) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', delay: 0.8, x: hb.x, y: this.head(hero).y - 120, text: `クエスト：${e.name}から「${lootName(loot)}」を取り返せ！`, color: '#ffd36b', size: 21, life: 2.6 });
      this.emit('se', { id: 'eventProgress', delay: 0.8 });
      this.w10Log(`クエスト開始：${e.name}を倒して、盗まれた「${lootName(loot)}」を取り返す${this.exp.merchant ? '（行商ちゃんに売られると失敗）' : ''}（ステータス画面（M）の「クエスト」）`);
    }
    return q;
  },

  /** クエストの終わり（done：取り返した／failed：売られた・持ち逃げ） */
  fenceQuestEnd(thiefId, state, note = '') {
    const run = this.save.currentRun;
    for (const q of run.quests ?? []) {
      if (q.state !== 'active' || (thiefId != null && q.thiefId !== thiefId)) continue;
      q.state = state;
      q.note = note;
      this.w10Log(state === 'done' ? `クエスト達成：${q.thief}から「${q.items.join('・')}」を取り返した` : `クエスト失敗：${note}`);
    }
  },

  /** 盗む技が当たった（combatEnemy から）：ときどき装備も盗まれる */
  fenceSteal(e, skillId) {
    if (!this.isFenceThief(e) || this.defeated) return null;
    const F = this.B.fence;
    const chance = this.awakenOf?.(e, 'fence_thiefGirl') && (F.gearChance[skillId] ?? 0) > 0 ? 1   // 大怪盗の手口：必ず装備を狙う
      : (F.gearChance[skillId] ?? 0) * (this.awakenOf?.(e, `fence_${e.speciesId}`) ? this.B.awaken.thiefGear : 1);   // 目覚めた盗賊は、よく盗む
    if (!(chance > 0) || Math.random() >= chance) return null;
    const run = this.save.currentRun;
    const hero = run.hero;
    const p = this.p;
    const pool = [];
    if (hero && hero.stolenBy == null && !hero.weaponLost) pool.push('weapon');   // 拾った武器が無ければ、素の武器（素手になる）
    if (p.equipment?.armor) pool.push('armor');
    if ((run.relicBag ?? []).length || (run.relics ?? []).some((r) => !RELICS[r.id]?.cursed)) pool.push('relic');
    if (!pool.length) return null;
    const kind = pool[Math.floor(Math.random() * pool.length)];
    let loot;
    if (kind === 'weapon') {
      if (hero.weaponItem) {
        loot = { kind, item: hero.weaponItem };
        hero.weaponItem = null;   // 素の武器（拠点で選んだ種類）に戻る
      } else {
        loot = { kind, item: plainWeaponItem(this.B, hero.weapon) };
        hero.weaponLost = true;   // 素の武器を盗まれた：素手（取り返す・買い戻すまで）
      }
    } else if (kind === 'armor') {
      loot = { kind, item: p.equipment.armor };
      p.equipment.armor = null;
      this.eco.syncArmorMp();
    } else {
      // 持ち物の装飾品から。無ければ、着けている物（呪いは盗めない）
      if ((run.relicBag ?? []).length) {
        const i = Math.floor(Math.random() * run.relicBag.length);
        loot = { kind, id: run.relicBag.splice(i, 1)[0].id };
      } else {
        const idx = run.relics.map((r, i) => (RELICS[r.id]?.cursed ? -1 : i)).filter((i) => i >= 0);
        const i = idx[Math.floor(Math.random() * idx.length)];
        loot = { kind, id: run.relics.splice(i, 1)[0].id };
      }
    }
    this.fenceHold(e, loot);
    const name = lootName(loot);
    const eb = this.body(e);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: eb.y - 30 }, shapes: ['star', 'heart', 'dot'], colors: ['#ffd36b', '#ffffff', this.theme(e).main], count: 16, size: [4, 8], life: 0.55, glow: true });
    this.fx({ type: 'callout', delay: 0.4, x: eb.x, y: this.head(e).y - 40, text: `${name}、いただき♡`, color: '#ffd36b', size: 20, life: 1.6 });
    this.emit('se', { id: 'heartSteal', tx: e.tx, ty: e.ty, delay: 0.2 });
    this.w10Log(`${e.name}に「${name}」を盗まれた！ 倒せば取り返せる${this.exp.merchant ? '……行商ちゃんのところへ持っていく気だ' : ''}`);
    if (this.awakenOf?.(e, 'fence_thiefGirl')) this.thiefSmoke(e);   // 大怪盗の手口：煙玉で、遠くへ
    return loot;
  },

  /** 大怪盗の手口：盗んだら、煙玉で姿をくらます（見えない遠くへ） */
  thiefSmoke(e) {
    const [a, b] = this.B.awaken.thiefWarp;
    let cell = this.exp.hiddenSpawnCell?.(a, b);
    if (!cell) {
      // 見えない所が無い（明るい部屋など）：主人公から a〜b マスの、空いた床
      const hero = this.exp.hero;
      const cands = [];
      for (let y = hero.ty - b; y <= hero.ty + b; y++) for (let x = hero.tx - b; x <= hero.tx + b; x++) {
        const d = chebyshev(x, y, hero.tx, hero.ty);
        if (d >= a && d <= b && this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y)) cands.push({ x, y });
      }
      cell = cands[Math.floor(Math.random() * cands.length)] ?? null;
    }
    if (!cell) return false;
    const p = this.body(e);
    this.fx({ type: 'cloud', from: p, to: p, colors: ['#d8d0e0', '#a898b8', '#ffffff'], count: 18, r: [20, 60], life: 1.2, spread: 50, lift: 20 });
    this.fx({ type: 'callout', x: p.x, y: this.head(e).y - 40, text: 'じゃあね♡ ……ドロン！', color: this.theme(e).main, size: 20 });
    this.emit('se', { id: 'missWhoosh', tx: e.tx, ty: e.ty });
    e.moveTo(cell.x, cell.y);
    e.fromX = cell.x; e.fromY = cell.y;
    // 煙玉で消えた先では、向かう先（行商ちゃん。いなければ、主人公から離れる向き）を向く
    const m = this.exp.merchant;
    if (m && this.exp.units.includes(m)) e.setDir?.(m.tx - e.tx, m.ty - e.ty);
    else e.setDir?.(e.tx - this.exp.hero.tx, e.ty - this.exp.hero.ty);
    this.exp.refresh?.();
    return true;
  },

  /** 盗品（か、奪った武器）を持っていて、行商ちゃんへ向かう子か */
  fenceCarrying(e) {
    if (!this.exp.merchant || !this.exp.units.includes(this.exp.merchant)) return false;
    const hero = this.save.currentRun.hero;
    return this.lootOf(e).length > 0 || hero?.stolenBy === e.id;   // 気まぐれ猫が奪った武器（素の武器でも）
  },

  /** 敵の番（actEnemy から）：盗品を持っていたら、行商ちゃんのところへ。動いたら true */
  fenceAct(e) {
    if (!this.fenceCarrying(e) || this.bound) return false;
    if (this.whimRests?.(e)) return true;   // 気まぐれ猫：武器をくわえたまま、ひと休み
    const m = this.exp.merchant;
    if (chebyshev(e.tx, e.ty, m.tx, m.ty) <= 1) {
      this.fenceSell(e);
      return true;
    }
    let moved = false;
    const steps = e.speciesId === 'whimCat' && this.save.currentRun.hero?.stolenBy === e.id ? 1 : this.B.fence.steps;   // 気まぐれ猫は、くわえて 1 歩ずつ
    for (let i = 0; i < steps; i++) {
      if (!this.exp.stepTowardUnit(e, m)) break;
      moved = true;
      if (chebyshev(e.tx, e.ty, m.tx, m.ty) <= 1) break;
    }
    if (moved) {
      // 向き：このターンに動いた向き（画面では、ターンの初めの位置から今の位置へ滑って見える）。
      //   行商ちゃんの方向に決め打ちすると、回り道の途中で横歩き・後ろ歩きに見えてしまう
      const dx = e.tx - (e.fromX ?? e.tx);
      const dy = e.ty - (e.fromY ?? e.ty);
      if (dx || dy) e.setDir?.(dx, dy);
      return true;
    }
    // 道がふさがっている（主人公や、ほかの子が通路に立っている）：主人公から離れて、すきをうかがう
    if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) <= 2 && this.exp.fleeStep(e, [this.exp.hero])) return true;
    return false;   // 逃げ場も無い：ふつうに動く
  },

  /** 行商ちゃんに盗品を売った：買い戻しに並び、売った子は強くなる */
  fenceSell(e) {
    const run = this.save.currentRun;
    const F = this.B.fence;
    const sold = this.lootOf(e);
    run.loot = (run.loot ?? []).filter((l) => l.thiefId !== e.id);
    // 気まぐれ猫が奪っていた武器も、売られる（素の武器に戻る）
    if (run.hero?.stolenBy === e.id) {
      delete run.hero.stolenBy;
      if (run.hero.weaponItem) sold.push({ kind: 'weapon', item: run.hero.weaponItem });
      else {
        sold.push({ kind: 'weapon', item: plainWeaponItem(this.B, run.hero.weapon) });
        run.hero.weaponLost = true;   // 素の武器を売られた：買い戻すまで素手
      }
      run.hero.weaponItem = null;
    }
    if (!sold.length) return;
    run.fencedGear ??= [];
    for (const l of sold) {
      if (l.kind === 'item') this.p.stolenItems.push({ id: l.id, raceId: e.speciesId });
      else run.fencedGear.push({ kind: l.kind, item: l.item ?? null, id: l.id ?? null, raceId: e.speciesId });
    }
    // 全回復。その種族の力が目覚める（永続）
    e.hp = e.maxHp;
    e.fenceSold = (e.fenceSold ?? 0) + sold.length;
    const awakenId = `fence_${e.speciesId}`;
    const fresh = !this.awakened(awakenId);
    // 演出：盗品が行商ちゃんへ、お金と甘い光が売った子へ
    const m = this.exp.merchant;
    const eb = this.body(e);
    const mb = this.body(m);
    const th = this.theme(e);
    this.fx({ type: 'flow', from: { x: eb.x, y: eb.y - 30 }, to: { x: mb.x, y: mb.y - 30 }, shapes: ['star', 'dot'], colors: ['#ffffff', '#ffd36b'], count: 14, size: [4, 7], life: 0.5, glow: true });
    this.fx({ type: 'flow', delay: 0.5, from: { x: mb.x, y: mb.y - 30 }, to: { x: eb.x, y: eb.y - 30 }, shapes: ['dot', 'heart'], colors: ['#ffd36b', '#fff2b0', th.main], count: 22, size: [4, 8], life: 0.6, glow: true });
    this.fx({ type: 'ring', delay: 1.0, x: eb.x, y: eb.y - 20, r: 70, color: '#ff4fa3', width: 7, alpha: 0.95, life: 0.7 });
    this.fx({ type: 'burst', delay: 1.0, x: eb.x, y: eb.y - 30, shapes: ['heart', 'star'], colors: ['#ff4fa3', '#ffd36b', '#ffffff'], count: 26, speed: [80, 220], size: [4, 9], life: 0.9 });
    this.fx({ type: 'callout', delay: 0.1, x: mb.x, y: this.head(m).y - 40, text: F.merchantLines[Math.floor(Math.random() * F.merchantLines.length)], color: '#ffd36b', size: 17, life: 2.4 });
    this.fx({ type: 'callout', delay: 0.9, x: eb.x, y: this.head(e).y - 60, text: F.thiefLines[Math.floor(Math.random() * F.thiefLines.length)], color: th.main, size: 19, life: 2.4 });
    this.emit('se', { id: 'coinTribute', tx: e.tx, ty: e.ty, delay: 0.5 });
    this.emit('se', { id: 'skillEvolve', tx: e.tx, ty: e.ty, delay: 1.0, gain: 0.9 });
    const names = sold.map(lootName).join('・');
    this.fenceQuestEnd(e.id, 'failed', `${e.name}に「${names}」を行商ちゃんへ売られた（買い戻しで取り戻せる）`);
    this.w10Log(`${e.name}が、行商ちゃんに「${names}」を売ってしまった……（買い戻しに並んだ）`);
    if (fresh) this.awaken(awakenId);   // 特別な音と演出（combatEvents.js）
    // 目覚めた盗賊に売られた物は、買い戻しが高い
    const priceMul = this.awakened(awakenId) ? this.B.awaken.fenceBuyBackMul : 1;
    if (priceMul > 1) {
      for (const g of (run.fencedGear ?? []).slice(-sold.length)) g.priceMul = priceMul;
      for (const it of this.p.stolenItems.slice(-sold.filter((l) => l.kind === 'item').length || this.p.stolenItems.length)) if (it.raceId === e.speciesId) it.priceMul = priceMul;
      this.w10Log(`${e.name}の盗品は、買い戻しが ${priceMul} 倍の値段になった`, true);
    }
    this.emit('persist');
  },

  /** 倒した（gimmickOnKill から）：盗品を取り返す */
  fenceOnKill(e) {
    const run = this.save.currentRun;
    const mine = this.lootOf(e);
    if (!mine.length) return;
    run.loot = run.loot.filter((l) => l.thiefId !== e.id);
    for (const l of mine) this.fenceReturn(l);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 80, text: `取り返した！（${mine.map(lootName).join('・')}）`, color: '#9fe3ff', size: 20, life: 1.8 });
    this.emit('se', { id: 'buffGain', delay: 0.3 });
    this.w10Log(`盗まれていた「${mine.map(lootName).join('・')}」を取り返した`);
    this.fenceQuestEnd(e.id, 'done');
  },

  /** 盗品を主人公に戻す（取り返した・買い戻した） */
  fenceReturn(l) {
    const run = this.save.currentRun;
    if (l.kind === 'item') this.p.consumables[l.id] = (this.p.consumables[l.id] ?? 0) + 1;
    else if (l.kind === 'relic') this.eco.gainRelic({ id: l.id, known: true });
    else if (l.kind === 'weapon') {
      if (l.item?.plain) {
        delete run.hero.weaponLost;   // 素の武器が戻った
        run.hero.weapon = l.item.type ?? run.hero.weapon;
      } else this.eco.equipPicked({ ...l.item, kind: 'weapon' });
    } else if (l.kind === 'armor') this.eco.equipPicked({ ...l.item, kind: 'armor' });
  },

  /** 階の始め：持ち逃げされた物は、行商ちゃんの「買い戻し」へ */
  resetFence() {
    const run = this.save.currentRun;
    const left = run?.loot ?? [];
    if (!run || !left.length) return;
    run.fencedGear ??= [];
    for (const l of left) {
      if (l.kind === 'item') this.p.stolenItems.push({ id: l.id, raceId: l.raceId ?? 'thiefGirl' });
      else run.fencedGear.push({ kind: l.kind, item: l.item ?? null, id: l.id ?? null, raceId: l.raceId ?? null });
    }
    run.loot = [];
    this.fenceQuestEnd(null, 'failed', '持ち逃げされた（行商ちゃんの買い戻しに並ぶ）');
    this.w10Log('持ち逃げされた物は、どこかで行商ちゃんの手に渡ったらしい（買い戻しに並ぶ）', true);
  }
};

