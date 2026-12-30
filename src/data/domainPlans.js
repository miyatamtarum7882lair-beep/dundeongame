// File: src/data/domainPlans.js
// 蜜室の間取り（2026-12-31。docs/girl-domains.md「間取り」）：蜜室そのものの、スキルウェブ。計算は battle/domainPlan.js・数値は B.girlDomain.plan
//   9×9 の部屋を 3×3 に分けた見取り図が、そのままウェブになる。まん中がその子で、まわりに 8 部屋。その子の蜜室の中で、負けた分だけ、ふえる：
//        奥 1　奥 3　奥 2     上の段＝奥　　（中で、果てるほど）
//        床 1　 ♥ 　床 2     左右　＝床　　（中で、こぼすほど）
//        戸 2　戸 1　戸 3     下の段＝戸口　（中で、捕まるほど・自分から入るほど）
//   8 部屋がそろうと、まん中が金になり、もう 1 つの効き目がつく。部屋の名前は、その子の場所の見た目（ui/domain/looks.js）ごと。効き目は、どの子も同じ並び
import { DOMAIN_TRAITS, girlDomainOf } from './girlDomains.js';

/** 部屋の並び：row 段（点の種類）・n その段の何番目にふえるか・x・y 見取り図の中の場所（0〜2） */
export const PLAN_ROOMS = [
  { row: 'door', n: 0, x: 1, y: 2 }, { row: 'door', n: 1, x: 0, y: 2 }, { row: 'door', n: 2, x: 2, y: 2 },
  { row: 'floor', n: 0, x: 0, y: 1 }, { row: 'floor', n: 1, x: 2, y: 1 },
  { row: 'inner', n: 0, x: 0, y: 0 }, { row: 'inner', n: 1, x: 2, y: 0 }, { row: 'inner', n: 2, x: 1, y: 0 }
];
export const PLAN_ROWS = { door: { label: '戸口', how: '捕まる' }, floor: { label: '床', how: 'こぼす' }, inner: { label: '奥', how: '果てる' } };

/** 効き目が、もう一段よくなったときの言葉（部屋の中に書くので、短く） */
export const TRAIT_UP = {
  mire: '濃い床がふえる', hop: '毎ターン現れる', swift: '3 マスずつ動く', mend: '傷が早くふさがる', guard: 'さらに通りにくい', reach: 'もっと遠くへ触れる', hold: 'さらにほどきにくい',
  gather: 'もっと集まる', crowd: 'まわりの子も、さらに', heat: 'もっと濃くなる', sure: '深く決まりやすい', dice: '賽の 1 が出ない', swell: '叩いても縮みにくい'
};
/** 効き目が 1 つだけの子の、2 段目 */
const TRAIT_UP2 = { hop: '背中から現れる', dice: '賽を 2 つ振る', sure: 'さらに深く決まる', mire: '濃い床がもっと', hold: 'ずっとほどきにくい', reach: 'ずっと遠くへ触れる', guard: 'ずっと通りにくい', heat: 'ずっと濃くなる' };

// 見た目ごと：[部屋の名前 8 つ（戸口 3・床 2・奥 3）, 8 部屋そろったときの、もう 1 つの効き目（上から、その子の持っていないもの）]
const LOOK_ROOMS = {
  vault: ['手まねきの格子', '鉄の大扉', '抜け穴', '金貨の床', '宝石の小道', '鍵つきの宝箱', '目録の棚', '大金庫', 'guard sure gather'],
  void: ['まねく灯り', '闇のとばり', '星の抜け道', '星くずの床', '月あかりの敷物', 'ささやきの間', '水晶の棚', '夜空の広間', 'hop reach sure'],
  garden: ['花のアーチ', '高い生け垣', '裏木戸', '花びらの小道', '蜜だまり', '花の寝床', '蜂蜜の棚', '大温室', 'mend heat hold'],
  manor: ['お出迎えの玄関', '重い鎧戸', '使用人の通路', '赤いじゅうたん', '磨いた床', '客用の寝室', '支度の小部屋', '舞踏の間', 'crowd guard hold'],
  boudoir: ['半開きの扉', '厚いカーテン', '合いかぎの棚', '毛足の長い敷物', '重ねた毛布', '天蓋の寝台', '香油の棚', '続きの間', 'heat hold mend'],
  chapel: ['祈りの門', '石の回廊', '告解の小部屋', '色硝子の床', '長い敷き布', '祭壇のうしろ', '聖歌の書庫', '大聖堂の奥', 'hold mend guard'],
  stage: ['花道', '厚い緞帳', '楽屋口', '回り舞台', 'すべる板張り', '特等席', '衣装部屋', '大舞台', 'crowd swift sure'],
  steam: ['湯気ののれん', 'くもり硝子', '番台の裏口', 'ぬれたタイル', '湯の流れる床', '蒸し部屋', '香りの棚', '大浴場', 'mend hold sure'],
  throne: ['長いじゅうたん', '近衛の大扉', '隠し通路', '紋章の床', '階段の敷物', 'あるじの寝所', '宝冠の間', '玉座の広間', 'reach guard sure'],
  club: ['光る階段', '防音の扉', '関係者の通用口', '光る床', '低いソファ席', 'いちばん奥の席', 'レコードの棚', '大フロア', 'crowd heat swift'],
  lace: ['薄布の入口', '重ねたカーテン', '仕立て屋の裏口', 'レースの敷物', '糸の小道', '採寸の小部屋', '型紙の棚', '大きな試着室', 'hold reach sure'],
  casino: ['金の回転扉', '黒服の壁', '換金所の裏口', '緑のラシャ', '数字の敷物', '特別な卓', '札の棚', '大きな賭場', 'gather crowd sure'],
  lab: ['開いたままの扉', '厚い硝子窓', '非常口', '薬のしみた床', '光る目盛り', '調合台', '標本の棚', '大実験室', 'reach sure mend'],
  nursery: ['おいでの扉', 'クッションの壁', '小さな通用口', 'キルトの敷物', 'ふかふかの床', 'ひざまくらの席', '毛布の棚', '大きな昼寝部屋', 'heat mend hold'],
  alley: ['路地の灯り', '積んだ木箱', '塀の切れ目', '石だたみ', '屋根づたいの道', 'かくれ家', '落とし物の箱', '袋小路の広場', 'gather hop sure'],
  witch: ['まねく燭台', '茨のかべ', '使い魔の抜け穴', '魔法陣', '煮こぼれの床', '大釜', '禁書の棚', '星よみの塔', 'reach mire sure'],
  heaven: ['雲の門', '光の幕', '羽根の小道', '雲のじゅうたん', 'やわらかい霧', 'ゆりかごの雲', '祝福の泉', '天の大広間', 'swift mend sure'],
  mirror: ['まねく鏡', '合わせ鏡の壁', '鏡の裏側', '映る床', 'きらめく床', '三面鏡の席', '衣装の棚', '鏡の大回廊', 'reach sure hop'],
  goo: ['とろける入口', 'ねばる幕', '床下の流れ', '吸いつく床', '蜜のたまり', '溶けあう寝床', '瓶づめの棚', '底なしの広間', 'hold heat gather'],
  pool: ['飛びこみ台', '水の幕', '更衣室の通路', 'ぬれたデッキ', 'ゆれる水面', '浮き輪の席', '道具の棚', '大プール', 'hold reach mend'],
  gym: ['集合の白線', '高いネット', '部室の裏口', 'はずむマット', '磨いた床板', '特訓の部屋', '道具置き場', '大体育館', 'crowd mend hold'],
  office: ['呼び出しの内線', 'すりガラスの壁', '夜間の通用口', '書類の山', '静かなカーペット', '応接のソファ', '極秘の棚', '大会議室', 'crowd guard hold'],
  rubber: ['伸びる入口', '厚いゴムの壁', '縮む通路', '吸いつく床', '光る床', '包まれる小部屋', '型の棚', '大きな箱', 'sure heat mire'],
  shrine: ['朱の鳥居', 'お札の垣', '裏参道', '玉砂利の道', '鈴の小道', '奥の間', '絵馬の棚', '大拝殿', 'hop mend sure'],
  train: ['閉まる扉', '人の壁', '連結の通路', 'ゆれる床', 'つり革の列', '座席のすみ', '網棚', '貸し切り車両', 'heat sure guard'],
  classroom: ['呼び出しの放送', '鍵のかかる引き戸', '非常階段', 'ならんだ机', 'ワックスの床', '教壇', '資料の棚', '大講堂', 'guard hold crowd'],
  cell: ['まねく鎖', '二重の鉄格子', '看守の通路', '鎖の這う床', '冷たい石の床', '奥の独房', '鍵束の棚', '地下の大部屋', 'guard mire reach'],
  rain: ['相合い傘', '雨の幕', '軒づたいの道', '水たまりの道', 'ぬれた石の道', '雨宿りの軒先', '忘れ傘の棚', '雨の広場', 'reach hop hold'],
  deck: ['渡し板', '高い船べり', '縄ばしご', 'ゆれる甲板', '波のかかる板', '船長室', '海図の棚', '大船倉', 'gather swift hold'],
  moon: ['月の道', '夜霧の幕', '獣道', '銀のすすき', '月を映す水', '月見の席', '夜露のつぼ', '満月の野', 'mend hop reach'],
  infirmary: ['「どうぞ」の札', '白いカーテン', '夜の出入口', '消毒した床', 'やわらかい床', '奥の寝台', '薬の棚', '大きな病室', 'hold heat sure'],
  washitsu: ['開いたふすま', '重ねた障子', 'にじり口', '青い畳', '座ぶとんの列', '床の間', '掛け軸の裏', '大座敷', 'mend hold sure'],
  beach: ['海の家', '高い砂山', '岩場の抜け道', '熱い砂', '寄せる波', '日よけの陰', '貝がらの棚', '貸し切りの浜', 'mend heat swift'],
  cafe: ['呼び鈴の扉', 'レースの窓', '厨房の裏口', '市松の床', '甘い香りの道', '窓ぎわの席', 'お菓子の棚', '貸し切りの広間', 'crowd heat mend'],
  candy: ['飴の門', '焼き菓子の壁', '綿あめの小道', 'はちみつの床', 'クリームの床', 'お菓子の寝床', 'ジャムの棚', '大きな菓子の家', 'mend heat hold'],
  library: ['まねく書見台', '高い本棚', '隠し扉', '静かなじゅうたん', '開いたままの本', '閉架の小部屋', '禁帯出の棚', '大書庫', 'hop reach hold']
};
export const PLAN_LOOKS = Object.keys(LOOK_ROOMS);

/** その子の、もう 1 つの効き目（8 部屋そろったとき）。岸の子（水の都）は、花の道に濃い床を作らないので、mire は選ばない */
export function planExtraTrait(speciesId) {
  const D = girlDomainOf(speciesId);
  if (!D) return null;
  const list = (LOOK_ROOMS[D.look] ?? LOOK_ROOMS.void)[8].split(' ');
  return list.find((t) => DOMAIN_TRAITS[t] && !D.traits.includes(t)) ?? 'mend';
}
/** その子の 8 部屋（PLAN_ROOMS の順）：name 名前・effect 効き目の短い言葉（plan：B.girlDomain.plan） */
export function planRoomsOf(speciesId, plan) {
  const D = girlDomainOf(speciesId), names = LOOK_ROOMS[D.look] ?? LOOK_ROOMS.void, [a, b] = D.traits, swell = D.traits.includes('swell');
  const effects = [`${plan.pull} マス引き寄せる`, '外から守られる', 'またすぐ開く', TRAIT_UP[a], b ? TRAIT_UP[b] : TRAIT_UP2[a] ?? TRAIT_UP[a], `吸う量 +${Math.round(plan.power * 100)}%`, 'ウェブがさらに強い', swell ? '7×7 で開く' : '11×11 に広がる'];
  return PLAN_ROOMS.map((r, i) => ({ ...r, name: names[i], effect: effects[i] }));
}
