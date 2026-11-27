// File: src/data/rareSkills.js
// レアスキル（docs/skill-web.md 4 章）。勇者のウェブのいちばん外（ブリッジの先）に 2 つずつ。雪辱ポイントで開く。
//   2026-11-24：常に持つのはやめた。ウェブで開くと「冒険の中の金の宝箱から出る」ようになる。
//   金の宝箱は、各ステージの中ほどの階に 1 つ（ほかの階にも、ときどき）。開いたものから 2 つが入っていて、1 つ選ぶ。
//   1 回の冒険で持てるのは 1 つだけ（persistent.rareEquip。2 つ目を選ぶと持ち替え）。拠点に戻ると消えて、雪辱ポイントに換わる
//   bridge：つながっているブリッジ（data/heroWeb.js の bridges）。数値は balance.js の rareSkills
export const RARE_SKILLS = {
  rareBlade: { bridge: 'charm', name: '勇者の剣気', desc: '攻撃のダメージ ×1.4', icon: 'rare' },
  rareEndure: { bridge: 'charm', name: '不屈', desc: '1 回の冒険で 1 度だけ、倒れるはずの絶頂を、HP 1 でこらえる', icon: 'rare' },
  rareReason: { bridge: 'cruel', name: '鋼の理性', desc: '削られる我慢・吸われる経験値 ×0.85', icon: 'rare' },
  rareSeal: { bridge: 'cruel', name: '弱さの封印', desc: '永続デバフ「◯◯に弱い」の効き目が半分（この冒険の間だけ）', icon: 'rare' },
  rareVow: { bridge: 'tease', name: '雪辱の誓い', desc: 'この冒険で得る雪辱ポイント ×1.5', icon: 'rare' },
  rareGuide: { bridge: 'tease', name: '導きの星', desc: '階に入ってすぐ、階段の場所が分かる。宝箱が置かれている確率 +20%', icon: 'rare' }
};

export const RARE_IDS = Object.keys(RARE_SKILLS);
