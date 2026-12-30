// File: src/battle/combatHaven.js
// Combat のメソッド（2026-12-30。docs/safe-room.md）：ボス戦の前のセーフティルーム。地図と流れは dungeon/explore/haven.js・画面の側は app/wire/haven.js
//   着いたとき：階の始め（combatFloor.js の floorStart）のうち、前の階から続いているものの片づけだけをする
//     ごほうび（深層・野営）と、女の子を呼ぶしくみ（契約・召喚・相性の子・追ってくる子）は、ここでは動かさない。門の先の階で、いつもどおり動く
//     さらわれた仲間の救出も、門の先の階で（ここで数えると、助ける機会が 1 階ぶん消える）
//   用事：レベルもどし薬（この冒険で吸われたレベルを、ぜんぶ戻す）・武器の持ちかえ（ここだけ。武器技のレベルは引きつぐ。拾った武器は棚に残り、選び直せる）
import { COMPANION_IDS } from '../data/companions.js';
import { BANTER_TEMPTED_AT } from '../data/dialogue/campBanter.js';
import { HAVEN_TALK } from '../data/dialogue/haven.js';
import { weaponTechIds } from '../data/runSkills.js';
import { techStartLevel, weaponUnlocked } from '../data/weapons.js';
import { pickLine } from '../core/util.js';
import { refillTargets } from './refill.js';

/** 連れの並び方（主人公からのずれ）：主人公をはさんで左右から（名札が重ならないように）。3 人目からは、斜め前（2026-12-31。真ん前だと、1 人目を隠した） */
const PARTY_SPOTS = [[-1, 0], [1, 0], [-2, -1], [2, -1], [-1, 1], [1, 1], [0, 1]];

export const combatHavenMethods = {
  /** 着いた（exploration.startHaven から。地図と置き物ができたあと） */
  havenFloorStart() {
    const run = this.save.currentRun;
    this.floorLinger();   // 前の階から続いているもの（combatFloor.js）
    run.floorTheme = null;
    run.floorMarkRp = 0;
    this.floorLingerGirls();
    this.refFloorClear?.();   // 鍵と禁断症状（会いに来る子は、門の先の階で）
    this.havenCompanions();
    this.havenLewdAllies();
  },

  /** 連れが立つ、空いたマス（無ければ null）：主人公の左右 → うしろ → 前。門への道のまん中には、立たない */
  havenSpot() {
    const { hero, map } = this.exp;
    const beside = PARTY_SPOTS.map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy })).find((q) => map.isWalkable(q.x, q.y) && !this.exp.unitAt(q.x, q.y));
    const c = beside ?? this.exp.freeNear(hero.tx, hero.ty);
    return c && (c.x !== hero.tx || c.y !== hero.ty) ? c : null;
  },

  /** 同行している仲間を、そばに出す。ひとりが、ひとこと */
  havenCompanions() {
    const ex = this.exp;
    const here = [];
    for (const id of COMPANION_IDS) {
      if (this.companionState()?.[id]?.status !== 'ACTIVE') continue;
      const c = this.havenSpot();
      const a = c && this.companionSpawn(id, c.x, c.y);
      if (a) here.push(a);
    }
    const who = here.length ? here[Math.floor(Math.random() * here.length)] : null;
    if (!who) return;
    const id = who.adv.companion;
    const T = HAVEN_TALK[id];
    const kegare = this.p.companions?.[id]?.kegare ?? 0;
    const line = pickLine(kegare >= BANTER_TEMPTED_AT ? T?.tempted : T?.wary);
    if (line) this.later(2.2, () => { if (ex.haven && ex.units.includes(who)) this.speak(who, line, { bubble: true }); });
  },

  /** エロ味方を、そばに出す（くつろぎと誘いは combatSafeLounge.js が、そのまま動かす） */
  havenLewdAllies() {
    for (const id of Object.keys(this.lewdRuns?.() ?? {})) {
      const c = this.havenSpot();
      const a = c && this.lewdAllySpawn(id, c.x, c.y);
      if (!a) continue;
      Object.assign(this.lewdRun(id), { rub: null, rubTarget: null, boundSeen: null, lowMpSaid: false, techT: 0 });
      this.lewdEntrance(a);
    }
  },

  /** 置き物の名札の印：いま、できることがあるか（無ければ null） */
  havenNotice(kind) {
    if (kind === 'levelPotion') return (this.eco?.levelsLostThisRun?.() ?? 0) > 0 ? 'レベルを戻せる' : null;
    if (kind === 'supplyBox') return Object.entries(refillTargets(this.p, this.B)).some(([id, n]) => (this.p.consumables?.[id] ?? 0) < n) ? '補充できる' : null;
    return null;
  },

  /** レベルもどし薬：この冒険で吸われたレベルを、ぜんぶ戻す。戻り値：{ before, after }（吸われていなければ null） */
  havenDrinkPotion() {
    const lost = this.eco?.levelsLostThisRun?.() ?? 0;
    if (lost <= 0) return null;
    const hs = this.hs;
    const before = hs.level;
    const full = hs.mp >= hs.maxMp;
    hs.level += lost;
    hs.maxMp += lost * this.B.battle.levelUp.mp;   // 最大の我慢も、戻したレベルの分だけ（行商ちゃんの「力を呼び戻す」と同じ）
    hs.exp = 0;
    if (full) hs.mp = hs.maxMp;   // 着いたときに満タンにした分が、減って見えないように
    this.emit('persist');
    return { before, after: hs.level };
  },

  /** 武器の棚に出す、いまの武器（種類）と、棚に置いてある拾った武器 */
  havenRack() {
    const run = this.save.currentRun;
    return { current: run.hero.weapon ?? 'sword', item: run.hero.weaponItem ?? null, kept: run.havenWeapon ?? null };
  },

  /**
   * 武器を持ちかえる：種類 id。戻り値：持った武器の名前（替えられなければ null）
   *   砥石の + は残る。拾った武器（weaponItem）は、棚に置いておく（同じ種類を選び直せば、また持てる）
   *   武器技は、上げた段数を引きつぐ（はじめのレベルは、その武器の熟練の段）。前の武器の技は、手放す（残すと、枠がふさがる）
   *     種類ごとのレベルを覚えておく（行き来して、増えも減りもしない）
   */
  havenTakeWeapon(id) {
    const run = this.save.currentRun;
    const hero = run.hero;
    const was = hero.weapon ?? 'sword';
    if (id === was || (!weaponUnlocked(this.p, id) && run.havenWeapon?.type !== id)) return null;
    if (hero.weaponItem) run.havenWeapon = hero.weaponItem;
    hero.weapon = id;
    hero.weaponItem = run.havenWeapon?.type === id ? run.havenWeapon : null;
    run.runSkills ??= {};
    run.havenTechs ??= {};
    const S = run.runSkills;
    const old = weaponTechIds(was);
    const levels = (run.havenTechs[was] = old.map((t) => S[t] ?? techStartLevel(this.p, was)));
    for (const t of old) delete S[t];
    const max = this.B.runSkills.levels.weaponMax;
    const first = techStartLevel(this.p, id);
    weaponTechIds(id).forEach((t, i) => { S[t] = run.havenTechs[id]?.[i] ?? Math.min(max, first + Math.max(0, (levels[i] ?? 0) - techStartLevel(this.p, was))); });
    run.skillSlots = this.skillSlotIds();
    this.emit('persist');
    return hero.weaponItem?.name ?? this.B.weapons[id]?.name ?? id;
  }
};
