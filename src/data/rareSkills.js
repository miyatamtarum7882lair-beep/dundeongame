// File: src/data/rareSkills.js
// レアスキル（docs/skill-web.md 4 章）。勇者のウェブのいちばん外（ブリッジの先）に 2 つずつ。雪辱ポイントで開く。
//   2026-11-24：常に持つのはやめた。ウェブで開くと「冒険の中の金の宝箱から出る」ようになる。
//   金の宝箱は、各ステージの中ほどの階に 1 つ（ほかの階にも、ときどき）。開いたものから 2 つが入っていて、1 つ選ぶ。
//   1 回の冒険で持てるのは 1 つだけ（persistent.rareEquip。2 つ目を選ぶと持ち替え）。拠点に戻ると消えて、雪辱ポイントに換わる
//   bridge：つながっているブリッジ（data/heroWeb.js の bridges）。数値は balance.js の rareSkills
export const RARE_SKILLS = {
  rareBlade: { bridge: 'charm', name: '勇者の剣気', desc: '攻撃のダメージ ×1.4', icon: 'rare' },
  rareEndure: { bridge: 'charm', name: '不屈', desc: '1 度だけ、倒れるはずの絶頂を HP 1 でこらえる', icon: 'rare' },
  rareReason: { bridge: 'cruel', name: '鋼の理性', desc: '防御力 +20・吸われる経験値 ×0.85', icon: 'rare' },
  rareSeal: { bridge: 'cruel', name: '弱さの封印', desc: '永続デバフの効き目が半分', icon: 'rare' },
  rareVow: { bridge: 'tease', name: '雪辱の誓い', desc: 'この冒険で得る雪辱ポイント ×1.5', icon: 'rare' },
  rareGuide: { bridge: 'tease', name: '導きの星', desc: '階段の場所が、すぐ分かる。宝箱 +20%', icon: 'rare' },
  // ---- 外周の先（2026-11-29）：outer のゾーンの、いちばん外の大きなノード（X3）から開く ----
  rareFirst: { outer: 'charm', name: '先手の極意', desc: '無傷の子への攻撃のダメージ ×1.8', icon: 'rare' },
  rareBreak: { outer: 'charm', name: '解き放ち', desc: '抜け出したあと、3 ターン捕まらない', icon: 'rare' },
  rareSecond: { outer: 'cruel', name: '二度目の目覚め', desc: '1 度だけ、果てたあと、HP と我慢がすべて戻る', icon: 'rare' },
  rareComboBreak: { outer: 'cruel', name: '組み破り', desc: '組み合わせ技で吸われる量 ×0.6', icon: 'rare' },
  rareSpillLock: { outer: 'tease', name: 'こぼれぬ器', desc: 'こぼれる経験値が半分。スキルはこぼれない', icon: 'rare' },
  rareGoldRush: { outer: 'tease', name: '黄金の夢', desc: '拾うお金 ×2', icon: 'rare' }
};

export const RARE_IDS = Object.keys(RARE_SKILLS);
