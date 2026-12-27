// File: src/battle/companion/common.js
// 同じ組のファイルが、一緒に使う定数と小さな関数
// 仲間から奪う力（2026-12-03）：吸われた割合 50% で 1 つめ・92% で 2 つめ。ability は冒険者から奪う能力と同じしくみ（hasAbility）
export const COMPANION_POWERS = {
  priest: [
    { name: '癒しの祈り', ability: 'blessing', desc: '数ターンごとに、まわりの女の子の傷を癒やす' },
    { name: '反転した加護', tough: 1.35, desc: '聖なる加護をひっくり返して、打たれ強くなる（HP ×1.35）' }
  ],
  mage: [
    { name: '奪った魔力・遠間', ability: 'longReach', desc: '離れたところから使う技が、さらに遠くまで届く' },
    { name: '奪った魔力', boost: 1.25, desc: '技がすべて強くなる（×1.25）' }
  ],
  monk: [
    { name: '奪った鍛錬', tough: 1.3, desc: '鍛えたからだを奪って、打たれ強くなる（HP ×1.3）' },
    { name: '奪った気合い', boost: 1.2, desc: '技がすべて強くなる（×1.2）' }
  ]
};

export const CB = (c) => c.B.companions ?? {};
