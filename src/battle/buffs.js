import { B } from '../data/balance.js';

export const BUFFS = {
  atkUp: { label: '攻撃強化', desc: 'ダメージ+30%', mult: { damage: 1.3 } },
  drainGuard: { label: '守りの光', desc: '防御力 +50・吸われる経験値 -30%', mult: { drainTaken: 0.7, def: 50 } },
  escapeAid: { label: '脱出補助', desc: '脱出必要数-30%', mult: { escapeNeed: 0.7 } },
};

// 僧侶がかけるのは、この 3 つ（下は、スキルでかかるもの）
export const BUFF_IDS = Object.keys(BUFFS);
Object.assign(BUFFS, {
  focus: { label: '集中', desc: '与えるダメージが上がる', mult: { damage: B.runSkills.focusBuffMul } },   // イベントでかかる
  barrier: { label: '聖なる結界', desc: '防御力が大きく上がり、吸われる経験値も減る', mult: { drainTaken: B.runSkills.active.barrier.drainMul, def: B.runSkills.active.barrier.def } },
  winGuard: { label: '勝ちの勢い', desc: '敵を倒した勢いで、防御力が上がっている', mult: {} },   // 勇者のウェブ（2026-12-29。combatDefense.js winGuard）
  stealth: { label: '気配消し', desc: '敵に気づかれにくい（隣に来るまで）', mult: {} },
  // 汎用スキル
  mikiri: { label: '見切り', desc: '敵の技を避けやすい', mult: {} },
  steadfast: { label: '不動の心', desc: '状態異常にかからない', mult: {} },
  // 仲間（2026-12-03。battle/combatCompanion.js）
  priestWard: { label: '僧侶の加護', desc: '防御力が上がり、吸われる経験値も減る', mult: { drainTaken: B.companions?.priest?.drainMul ?? 0.8, def: B.companions?.priest?.def ?? 30 } },
  mageMight: { label: '力の魔法', desc: '与えるダメージが上がる', mult: { damage: B.companions?.mage?.damageMul ?? 1.25 } },
  monkGuts: { label: '気合い', desc: '拘束を振りほどきやすくなる', mult: { escapeNeed: B.companions?.monk?.escapeMul ?? 0.7 } },   // 武闘家ちゃん（2026-12-04）
  // 穢れで変わる技（2026-12-05。balance.companions.castTiers）：甘い・堕ちかけ
  priestWardSweet: { label: 'ぬくもりの加護', desc: '防御力が上がり、吸われる経験値も減る（抱きしめられながら）', mult: { drainTaken: B.companions?.castTiers?.priest?.sweet?.drainMul ?? 0.72, def: B.companions?.castTiers?.priest?.sweet?.def ?? 45 } },
  priestWardLewd: { label: '甘い加護', desc: '防御力が上がり、吸われる経験値も減る（甘くささやかれながら）', mult: { drainTaken: B.companions?.castTiers?.priest?.lewd?.drainMul ?? 0.65, def: B.companions?.castTiers?.priest?.lewd?.def ?? 65 } },
  mageMightSweet: { label: '熱の魔法', desc: '与えるダメージが上がる（からだが熱い）', mult: { damage: B.companions?.castTiers?.mage?.sweet?.damageMul ?? 1.35 } },
  mageMightLewd: { label: '口移しの魔力', desc: '与えるダメージが大きく上がる（唇から流しこまれた）', mult: { damage: B.companions?.castTiers?.mage?.lewd?.damageMul ?? 1.5 } },
  // 誘惑して狩る（2026-12-07。combatHunt.js）。keep：ターンで減らない（約束のお守り）
  huntIncense: { label: '抑制の香', desc: '女の子が怖がって逃げる・防御力 +50・吸われる経験値も減る', mult: { drainTaken: B.floorThemes?.themes?.huntedNight?.incenseDrain ?? 0.7, def: 50 } },
  promiseWard: { label: '約束のお守り', desc: '誘いを断ると、我慢が少し戻る。誘いに乗ると砕ける', mult: {} },
  // ママのミルク（2026-12-08。combatMilk.js）。label は重なった数で変わる（item.label）
  altarThrall: { label: '祭壇の虜', desc: '祭壇で捧げさせられた余韻。防御力が下がり、吸われる経験値も増える', mult: { drainTaken: B.partAltar?.thrallDrainMul ?? 1.3, def: -30 } },
  imprint: { label: '刷り込み', desc: '溜めの最中の誘いに乗った。溜めはじめると我慢が削れ、あの子たちは溜めのたびに来る（断ると薄れる）', mult: {} },
  heelMark: { label: 'ヒールの音', desc: 'ヒールの足で果てさせられた。ヒールの足音が聞こえるだけで、我慢が削れる（階を進むと薄れる）', mult: {} },
  mamaScent: { label: 'ママのにおい', desc: 'ママのミルクのにおい。ママのそばを離れると、我慢が少しずつ削れる。満ちると、育てたぶんを収穫される', mult: {} },
  monkGutsSweet: { label: 'ぎゅっと気合い', desc: '拘束をもっと振りほどきやすくなる', mult: { escapeNeed: B.companions?.castTiers?.monk?.sweet?.escapeMul ?? 0.6 } },
  monkGutsLewd: { label: 'とろける気合い', desc: '拘束をずっと振りほどきやすくなる（からだを押しつけられながら）', mult: { escapeNeed: B.companions?.castTiers?.monk?.lewd?.escapeMul ?? 0.5 } }
});

export class BuffManager {
  constructor() {
    this.items = [];
  }

  /** 重ねがけは持続ターンの更新。 */
  add(id, turns = B.buffs.durationTurns, mult = null) {
    if (!BUFFS[id]) return null;
    const cur = this.items.find((b) => b.id === id);
    if (cur) {
      cur.turnsLeft = turns;
      if (mult) cur.mult = { ...mult };
      return { id, refreshed: true };
    }
    this.items.push(mult ? { id, turnsLeft: turns, mult: { ...mult } } : { id, turnsLeft: turns });
    return { id, refreshed: false };
  }

  /** 1ターン経過。失効したバフのIDを返す。 */
  tick() {
    const expired = [];
    for (const b of this.items) if (!b.keep) b.turnsLeft -= 1;
    this.items = this.items.filter((b) => {
      if (b.turnsLeft > 0) return true;
      expired.push(b.id);
      return false;
    });
    return expired;
  }

  /** 指定ステータスの倍率（複数バフは積）。 */
  mult(stat) {
    let m = 1;
    for (const b of this.items) m *= b.mult?.[stat] ?? BUFFS[b.id].mult[stat] ?? 1;   // スキルのバフは、かけたときのレベルの倍率
    return m;
  }

  /** 足し算の上乗せ（見切り：回避率） */
  evadeAdd() {
    let a = 0;
    for (const b of this.items) a += b.mult?.evadeAdd ?? 0;
    return a;
  }

  entries() {
    return this.items.map((b) => ({
      id: b.id,
      label: b.label ?? BUFFS[b.id].label,
      desc: BUFFS[b.id].desc,
      turnsLeft: b.keep ? null : b.turnsLeft,
    }));
  }

  serialize() {
    return this.items.map((b) => ({ ...b }));
  }

  restore(list = []) {
    this.items = list
      .filter((b) => BUFFS[b.id] && b.turnsLeft > 0)
      .map((b) => ({ id: b.id, turnsLeft: Math.floor(b.turnsLeft), ...(b.mult ? { mult: { ...b.mult } } : {}), ...(b.keep ? { keep: true } : {}), ...(b.label ? { label: b.label } : {}) }));
  }

  remove(id) {
    this.items = this.items.filter((b) => b.id !== id);
  }

  has(id) {
    return this.items.some((b) => b.id === id && b.turnsLeft > 0);
  }

  clear() {
    this.items = [];
  }
}
