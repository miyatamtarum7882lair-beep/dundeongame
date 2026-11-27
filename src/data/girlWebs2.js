// File: src/data/girlWebs2.js
// ステージ 1 の後半の 5 人のスキルウェブ（docs/girls/<子のID>.md 6 章。書き方は data/girlWebs.js の先頭と同じ）
//   charm = チャームポイント・cruel = 系統・tease = 固有。各ゾーンの 5 つ目はブリッジ（charm[4] 必殺技・cruel[4] 行動 AI・tease[4] パッシブ）
const mul = (key, value) => ({ kind: 'mul', key, value });
const skill = (id) => ({ kind: 'skill', id });
const flag = (id) => ({ kind: 'flag', id });

// 堕ちたシスター（docs/girls/fallenSister.md）
export const SISTER_TREE = {
  branchNames: { charm: '脚線の道', cruel: '堕落の道', tease: 'カウントの道' },
  favorite: ['counted', 'declared'],
  charm: [
    { name: 'ストッキングの光沢', desc: '踏みしめが当たると、ときどき見とれてしまう', effects: [flag('sister.gloss')] },
    { name: '脚の数え歌', desc: '足の技で吸う量 +15%', effects: [mul('drain', 1.15)] },
    { name: 'スリットの誘い', desc: '技「スリットの誘い」を覚える（脚を組み替えて、見とれさせる）', effects: [skill('sisterSlit')] },
    { name: '脚線の主', desc: '審判の踏みしめ ×1.3', effects: [flag('sister.judgeUp'), mul('climaxDrain', 1.2)] },
    { name: '最後の審判、踏みしめの聖譚', desc: '必殺技「最後の審判、踏みしめの聖譚」を覚える', effects: [skill('sisterUltSaint'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '堕ちた祈り', desc: '宣告で、カウントが 3 つ減る', effects: [flag('sister.decree3')] },
    { name: '戒律破り', desc: '吸う量 +10%', effects: [mul('drain', 1.1)] },
    { name: '懺悔の拘束', desc: '脚絡めで吸う量 +30%', effects: [flag('sister.legs')] },
    { name: '堕天', desc: '絶頂の瞬間 +25%', effects: [mul('climaxDrain', 1.25)] },
    { name: '沈黙の歩み', desc: '行動が賢くなる：カウントが多いうちは間合いを取って宣告を重ね、2 以下で一気に詰める', effects: [flag('sister.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '早口の数え', desc: 'カウントが 4 から始まる', effects: [flag('sister.early')] },
    { name: '止まらない数え', desc: '叩かれても、カウントが戻らない', effects: [flag('sister.steady'), mul('drain', 1.1)] },
    { name: '遠くからの数え', desc: '8 マス離れるまで、カウントが止まらない', effects: [flag('sister.far')] },
    { name: '二重の審判', desc: '審判のあと、カウントが 3 から始まる', effects: [flag('sister.double'), mul('climaxDrain', 1.2)] },
    { name: '赦しなき鐘', desc: '審判のたびに「足に弱い」+3%', effects: [flag('sister.bell'), mul('drain', 1.15)] }
  ],
  complete: {
    name: '終わりの日の踏みしめ',
    desc: '新しい技「終わりの日の踏みしめ」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('sisterUltDoom'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// 堕ちた踊り子（docs/girls/fallenDancer.md）
export const DANCER_TREE = {
  branchNames: { charm: '腰つきの道', cruel: '堕落の道', tease: '熱狂の道' },
  favorite: ['gaze', 'selfAccept'],
  charm: [
    { name: 'コインの輝き', desc: '流し目のターンで、見とれやすい', effects: [flag('dancer.coin')] },
    { name: '桃尻の重み', desc: 'お尻で吸う量 +15%', effects: [mul('drain', 1.15)] },
    { name: '振り返りの流し目', desc: '技「振り返りの流し目」を覚える（背中ごしの見とれ）', effects: [skill('dancerBack')] },
    { name: '腰つきの主', desc: '腰振り搾りの舞 ×1.3', effects: [flag('dancer.showUp'), mul('climaxDrain', 1.2)] },
    { name: '千夜の腰振り', desc: '必殺技「千夜の腰振り」を覚える', effects: [skill('dancerUltNight'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '堕ちた舞', desc: '流し目のターンの熱狂 +10', effects: [flag('dancer.turnUp')] },
    { name: '戒律破り', desc: '吸う量 +10%', effects: [mul('drain', 1.1)] },
    { name: '夜更けの舞台', desc: 'お尻の座布団で吸う量 +30%', effects: [flag('dancer.seat')] },
    { name: '堕天', desc: '絶頂の瞬間 +25%', effects: [mul('climaxDrain', 1.25)] },
    { name: '舞台回し', desc: '行動が賢くなる：見える所を回りながら踊り、熱狂 70 で一気に詰める', effects: [flag('dancer.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '割れんばかりの歓声', desc: '熱狂の上がり方 ×1.5', effects: [flag('dancer.fast')] },
    { name: '冷めない熱', desc: '熱狂の下がり方が半分', effects: [flag('dancer.sticky'), mul('drain', 1.1)] },
    { name: '早い開演', desc: '腰振り搾りの舞が、熱狂 55 から', effects: [flag('dancer.early')] },
    { name: '満員御礼', desc: '虜の舞台（自分から歩み寄る）が、熱狂 85 から', effects: [flag('dancer.full'), mul('climaxDrain', 1.2)] },
    { name: 'アンコール', desc: '彼女で果てても、熱狂が 50 までしか下がらない', effects: [flag('dancer.encore'), mul('drain', 1.15)] }
  ],
  complete: {
    name: '堕ちた舞姫の終幕',
    desc: '新しい技「堕ちた舞姫の終幕」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('dancerUltFinale'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// 桃色吐息小悪魔（docs/girls/pinkBreathImp.md）
export const IMP_TREE = {
  branchNames: { charm: 'くちびるの道', cruel: '小悪魔の道', tease: 'もやの道' },
  favorite: ['skill', 'burst'],
  charm: [
    { name: '桃色のくちびる', desc: 'ふーっが当たると、ときどき見とれてしまう', effects: [flag('imp.gloss')] },
    { name: '甘い吐息', desc: '口で吸う量 +15%', effects: [mul('drain', 1.15)] },
    { name: 'くちうつし上手', desc: 'くちうつしの吐息で吸う量 +30%', effects: [flag('imp.kiss')] },
    { name: 'くちびるの主', desc: 'とろとろ吐息の海 ×1.3', effects: [flag('imp.oceanUp'), mul('climaxDrain', 1.2)] },
    { name: '桃色吐息の大嵐', desc: '必殺技「桃色吐息の大嵐」を覚える', effects: [skill('impUltStorm'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '小悪魔の霧雨', desc: '桃色の霧雨のもやが、まわり 1 マス広く残る', effects: [flag('imp.rain2')] },
    { name: 'いたずら心', desc: '吸う量 +10%', effects: [mul('drain', 1.1)] },
    { name: '小悪魔の群れ', desc: 'キス小悪魔が同じ階にいると、吸う量 +20%', effects: [flag('imp.flock')] },
    { name: '悪だくみ', desc: '絶頂の瞬間 +25%', effects: [mul('climaxDrain', 1.25)] },
    { name: '風上取り', desc: '行動が賢くなる：隣には寄らず、間合いを保って範囲の吐息を撃つ', effects: [flag('imp.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '消えないもや', desc: 'もやが 6 ターン残る', effects: [flag('imp.long')] },
    { name: 'ひろがるもや', desc: 'ふーっでも、主人公のまわりにもやが残る', effects: [flag('imp.wide'), mul('drain', 1.1)] },
    { name: '濃いもや', desc: 'もやの上で吸われる量 ×1.5', effects: [flag('imp.thick')] },
    { name: 'もやの呼吸', desc: 'もやの上にいるだけで、毎ターン口から少し吸われる', effects: [flag('imp.breathe'), mul('climaxDrain', 1.2)] },
    { name: '残り香の口づけ', desc: 'もやの上で吸われるたびに「唇に弱い」+1%（1 階につき 5 回まで）', effects: [flag('imp.weak'), mul('drain', 1.15)] }
  ],
  complete: {
    name: '世界ごと、とろける吐息',
    desc: '新しい技「世界ごと、とろける吐息」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('impUltWorld'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// おっぱいサキュバス（docs/girls/bustSuccubus.md。ユニーク）
export const SUCC_TREE = {
  branchNames: { charm: 'おっぱいの道', cruel: 'サキュバスの道', tease: 'わからせの道' },
  favorite: ['showTouch', 'selfAccept'],
  charm: [
    { name: '谷間の自慢', desc: 'ぱふぱふで、ときどき見とれてしまう', effects: [flag('succ.cleavage')] },
    { name: '重たいおっぱい', desc: '胸で吸う量 +15%', effects: [mul('drain', 1.15)] },
    { name: '下乳ちら見せ', desc: 'おっぱい自慢が 4 ターン続く', effects: [flag('succ.longShow')] },
    { name: 'おっぱいの主', desc: 'わからせぱふぱふ ×1.3', effects: [flag('succ.wakaraseUp'), mul('climaxDrain', 1.2)] },
    { name: 'おっぱい大洪水', desc: '必殺技「おっぱい大洪水」を覚える', effects: [skill('succUltFlood'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: '淫魔の手ほどき', desc: '谷間の誘惑で、3 マス引き寄せる', effects: [flag('succ.pull3')] },
    { name: '淫らな契約', desc: '吸う量 +10%', effects: [mul('drain', 1.1)] },
    { name: '夢の中まで', desc: 'おっぱい挟みで吸う量 +30%', effects: [flag('succ.squeeze')] },
    { name: '淫魔の血', desc: '絶頂の瞬間 +25%', effects: [mul('climaxDrain', 1.25)] },
    { name: '上から目線', desc: '行動が賢くなる：いつも主人公の正面に回る（叩かれると胸に触れる位置）', effects: [flag('succ.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: '中毒の始まり', desc: 'おっぱい中毒の上がり方 ×1.5', effects: [flag('succ.fast')] },
    { name: '抜けない中毒', desc: 'おっぱい中毒の下がり方が半分', effects: [flag('succ.sticky'), mul('drain', 1.1)] },
    { name: 'おっぱいの刻印', desc: '専用の永続デバフ「おっぱいに逆らえない」を刻む：彼女で果てる・わからせぱふぱふのたびに +5%（だれの胸の攻めでも吸われる量が増え、胸の子を叩くと胸に触れてしまう）', effects: [flag('succ.brand'), mul('climaxDrain', 1.1)] },
    { name: 'おっぱい負け確定', desc: 'おっぱい負け（叩くと必ず胸に触れる）が、中毒 85 から', effects: [flag('succ.early'), mul('climaxDrain', 1.2)] },
    { name: 'おっぱい教育', desc: '彼女の攻めでは「胸に弱い」が 1.5 倍効く', effects: [flag('succ.teach'), mul('drain', 1.15)] }
  ],
  complete: {
    name: 'おっぱいの女王',
    desc: '新しい技「おっぱいの女王」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('succUltQueen'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};

// むちむちギャル（docs/girls/plumpGal.md。ユニーク）
export const PLUMP_TREE = {
  branchNames: { charm: 'むちむちの道', cruel: 'ギャルの道', tease: '観賞の道' },
  favorite: ['bind', 'crowd'],
  charm: [
    { name: 'むちむちアピール', desc: 'ここ、おいでで見とれやすい', effects: [flag('plump.appeal')] },
    { name: '太ももの圧', desc: '足で吸う量 +15%', effects: [mul('drain', 1.15)] },
    { name: '胸の圧', desc: '全身ホールドの胸の吸い上げ +20%', effects: [flag('plump.bust')] },
    { name: 'むちむちの主', desc: '全身ホールド ×1.3', effects: [flag('plump.hold'), mul('climaxDrain', 1.2)] },
    { name: '全身むちむち大包囲', desc: '必殺技「全身むちむち大包囲」を覚える', effects: [skill('plumpUltWrap'), mul('climaxDrain', 1.3)] }
  ],
  cruel: [
    { name: 'ギャルのノリ', desc: '太ももサンドで、2 ターン動けない', effects: [flag('plump.sandwich2')] },
    { name: '長いハグ', desc: '時間稼ぎ：チャームポイントで直接の拍が、相手（こすり合わせ・吸われている冒険者）1 つにつき、さらに +1', effects: [flag('plump.longer'), mul('drain', 1.1)] },
    { name: 'ずっといっしょ', desc: '全身ホールドのあいだ、ときめきが倍たまる', effects: [flag('plump.together')] },
    { name: '盛り上げ上手', desc: '彼女に責められているあいだ、まわりのこすり合わせ・冒険者の吸い上げが、さらに速く進む（×1.5 → ×1.8。「このままでいいの？」は ×2 → ×2.4）', effects: [flag('plump.hype'), mul('climaxDrain', 1.25)] },
    { name: '見物上手', desc: '行動が賢くなる：主人公が弱るまで（我慢 3 割）は見物に回り、弱ったら自分で詰める', effects: [flag('plump.ai'), mul('drain', 1.15)] }
  ],
  tease: [
    { name: 'かぶりつき', desc: 'ときめきの上がり方 ×1.5', effects: [flag('plump.fast')] },
    { name: 'おこぼれ上手', desc: 'おこぼれが倍になる', effects: [flag('plump.leech')] },
    { name: '遠目も好き', desc: '6 マス先まで見物できる', effects: [flag('plump.far'), mul('drain', 1.1)] },
    { name: '呼びこみ', desc: '全身ホールドすると、階の子がみんな寄ってくる', effects: [flag('plump.call'), mul('climaxDrain', 1.2)] },
    { name: '見られ癖', desc: '彼女に見られて果てるたびに「見とれ癖」+2%', effects: [flag('plump.seen'), mul('drain', 1.15)] }
  ],
  complete: {
    name: 'むちむちの特等席',
    desc: '新しい技「むちむちの特等席」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5',
    effects: [skill('plumpUltSeat'), mul('drain', 1.5), mul('climaxDrain', 1.5)]
  }
};
