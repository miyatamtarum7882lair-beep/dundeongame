// File: src/battle/girls/stage3/witchSuccubus.js
// ウィッチサキュバス（docs/stage3/design.md 5-1）のしくみ。battle/girls/stage3/index.js から登録する。
//   こぼさせて、媚薬に変える：
//     ・胸の技が当たると、経験値が雫になって、まわりのマスに落ちる（踏みこぼしの雫。combatSpill.js）
//     ・舌の呪文（wchLick）：見えている雫を、すべて媚薬入りに変える
//     ・媚薬入りの雫を主人公が踏むと、経験値は戻るが「媚薬」が溜まる（combatSpill.js の aphroGain）
//     ・媚薬入りの雫は、steamSec 秒（リアルタイム）ごとに桃色の湯気を立てる（雫は消えない。2026-11-29）。湯気のまわり 1 マスでは、我慢がじわじわ削れる
//     ・媚薬の通り道（wchRoad）：媚薬の雫のマスだけを空けて、主人公を結界で囲む（雫を踏まないと出られない）
//   負けの証：媚薬が溜まったまま果てると、「媚薬漬け」（data/defeatMarks.js）
//   数値は balance.js の girls.witchSuccubus（data/stage3Girls.js）、台詞は data/dialogue/stage3.js
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { sayLater, pick } from '../common.js';

const ID = 'witchSuccubus';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B);   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）
const BUST = ['wchHug', 'wchBig', 'wchSpill', 'wchUlt', 'wchCenter'];

/** 見えている、媚薬になっていない経験値の雫 */
function plainDrops(c, e, range = 6) {
  return c.spills().filter((s) => s.kind === 'exp' && !s.potion && chebyshev(s.x, s.y, e.tx, e.ty) <= range);
}

/** 雫を媚薬入りにする（リアルタイムの秒を数えはじめる） */
function brew(c, list) {
  const T = c.B.tile.size;
  for (const s of list) {
    s.potion = true;
    s.potionAge = 0;
    c.fx({ type: 'burst', x: s.x * T + T / 2, y: s.y * T + T / 2, shapes: ['heart', 'dot'], colors: ['#ff5fb0', '#ffd6ec'], count: 10, speed: [30, 90], size: [3, 7], life: 0.7, gravity: -40, glow: true });
  }
  if (list.length) c.exp.refresh?.();
}

export const witchKit = {
  id: ID,

  skillHit(e, pl) {
    const C = cfg(this);
    const { skillId } = pl;
    // 胸の技：経験値がこぼれる
    if (BUST.includes(skillId) && !this.bound && Math.random() < (skillId === 'wchSpill' ? 1 : C.spill.chance)) {
      const n = C.spill.units + (skillId === 'wchSpill' || skillId === 'wchBig' ? 1 : 0);
      if (this.spillFrom(e, n, { label: '谷間で搾られて、経験値がこぼれた', log: `${e.name}の胸に搾られて、経験値がこぼれた（踏めば拾い戻せる。媚薬入りになると、拾うたびに媚薬が溜まる）` }) > 0) sayLater(this, e, 0.3, pick(SYS.spill));
    }
    // 舌の呪文：見えている雫を、すべて媚薬入りに
    if (skillId === 'wchLick') {
      const list = plainDrops(this, e);
      brew(this, list);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 96, text: list.length ? `雫が、媚薬入りに……（${list.length}）` : '舌から、甘い唾液が垂れる……', color: '#ff5fb0', size: 20, life: 1.6 });
      if (list.length) this.emit('log', 'girlNote', { text: `${e.name}の舌の呪文で、こぼれた経験値 ${list.length} つが媚薬入りになった（踏むと戻るが、媚薬が溜まる。しばらくすると、湯気になって消える）` });
      sayLater(this, e, 0.3, pick(SYS.lick));
    }
    // 媚薬の通り道：雫が無ければこぼさせて媚薬にし、そのマスだけ空けて囲む
    if (skillId === 'wchRoad' && !this.bound) {
      const hero = this.exp.hero;
      let near = this.spills().filter((s) => s.kind === 'exp' && chebyshev(s.x, s.y, hero.tx, hero.ty) === 1);
      if (!near.length) {
        this.spillFrom(e, 1, { label: '経験値が、足元にこぼれた', near: true });
        near = this.spills().filter((s) => s.kind === 'exp' && chebyshev(s.x, s.y, hero.tx, hero.ty) === 1);
      }
      brew(this, near.filter((s) => !s.potion));
      const exclude = new Set(near.map((s) => `${s.x},${s.y}`));
      if (near.length) this.placeBarrier(e, { shape: 'cage', r: 1, turns: 6, hp: 1, label: '媚薬の通り道', exclude });
    }
  },

  /** リアルタイム：媚薬入りの雫は、時間で湯気に。湯気のまわりでは、我慢がじわじわ削れる */
  realtime(dt) {
    const C = cfg(this).potion;
    const T = this.B.tile.size;
    const key = this.floorKey?.() ?? '';
    // 湯気は時間で薄れて消える（この階のものだけ）。新しい湯気は、このあとに足す
    const steam = (this.exp.witchSteam = (this.exp.witchSteam ?? []).filter((m) => m.key === key && (m.sec -= dt) > 0));
    for (const s of [...this.spills()]) {
      if (!s.potion) continue;
      s.potionAge = (s.potionAge ?? 0) + dt;
      if (s.potionAge < C.steamSec) continue;
      // 2026-11-29：雫は消さない（床に残る）。steamSec ごとに、桃色の湯気が立ちのぼる
      s.potionAge = 0;
      if (steam.some((m) => m.x === s.x && m.y === s.y)) continue;
      steam.push({ x: s.x, y: s.y, sec: C.steamSec, key });
      this.fx({ type: 'burst', x: s.x * T + T / 2, y: s.y * T + T / 2, shapes: ['dot', 'heart'], colors: ['#ff9fd0', '#ffffff'], count: 14, speed: [10, 50], size: [6, 12], life: 1.6, gravity: -50, glow: true });
      this.exp.refresh?.();
    }
    // 湯気：まわり 1 マスにいると、毎秒 我慢の最大値の steamRate
    const hero = this.exp.hero;
    if (!hero || this.bound || this.defeated || this.climax.isClimax()) return;
    const inSteam = this.exp.witchSteam.some((m) => chebyshev(m.x, m.y, hero.tx, hero.ty) <= 1);
    if (!inSteam) { this.witchSteamCarry = 0; return; }
    this.witchSteamCarry = (this.witchSteamCarry ?? 0) + this.hs.maxMp * C.steamRate * dt;
    const lose = Math.min(this.mpRoom(), this.afterglowCut(Math.floor(this.witchSteamCarry)));
    if (lose > 0) {
      this.witchSteamCarry -= lose;
      this.hs.mp -= lose;
      const hb = this.body(hero);
      this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 20, text: `我慢 -${lose}`, style: 'mp' });
    }
  },

  /** 絶頂した：媚薬が溜まったままなら、負けの証「媚薬漬け」 */
  climaxStart() {
    if ((this.save.currentRun.aphro?.stacks ?? 0) > 0 && this.exp.units.some((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0)) {
      this.gainMark('witchSuccubus', 1, { delay: 1.4 });
    }
  },

  /** 雫があれば舌の呪文、媚薬の雫があれば通り道、媚薬が溜まっていれば得意技 */
  weights(e, actions, dist) {
    const plain = plainDrops(this, e).length;
    const potions = this.spills().filter((s) => s.potion).length;
    const aphro = this.save.currentRun.aphro?.stacks ?? 0;
    for (const a of actions) {
      if (a.skillId === 'wchLick') a.weight *= plain ? 3 : 0.2;
      if (a.skillId === 'wchRoad') a.weight *= potions || plain ? 1.6 : 0.6;
      if (a.skillId === 'wchBig') a.weight *= aphro >= 2 ? 3 : 0.6;
      if (a.skillId === 'wchSpill') a.weight *= 1.4;
    }
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
