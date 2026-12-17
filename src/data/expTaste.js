// File: src/data/expTaste.js
// 経験値の味の好み：子によって、好きな「濃さ」が違う。好みによって焦らし方が変わる。
//   ・濃いめ好き：うんと濃くなるまで待つ。焦らしが長く、早めに始め、凝縮も速い。濃いほど、よく吸う
//   ・あっさり好き：薄いうちにすぐ欲しい。焦らしは短く、遅め。濃さが低いうちが、いちばんおいしい
//   ・熟成好き：じっくり寝かせる。焦らしは長く、寸止めの吸い方が弱い（ぎりぎりのまま、長く）。凝縮は人数で増える
//   ・とろとろ好き：甘く煮詰めた、ほどよい濃さが好き。拘束する前に、見せつけで甘く煮詰める
// 数値の倍率は balance.expDensity.tastes で変えられる（ここは、性格と台詞）。

export const TASTES = {
  rich: {
    id: 'rich', label: '濃いめ好き', short: '濃いめ',
    desc: 'うんと濃くなるまで、焦らして待つ',
    edgeLines: ['まだ薄い……♡ もっと、もっと濃くして', 'どろっどろになるまで、イかせてあげない♡', 'ん……濃い匂い♡ でも、まだ足りない', 'いま出したら、もったいないよ？ ……もっと煮詰めよ', 'とろみが出てきた♡ ……あと少しで、いちばんおいしくなる'],
    sniffLines: ['まだ薄い……♡', 'もっと濃く……♡', 'どろどろにして……♡', 'もっと重く……♡', 'まだまだ……♡'],
    cueLine: 'いま……♡ いちばん濃いの、ちょうだい',
    teaseLine: 'まだ捕まえない♡ ……うんと濃くなってからね'
  },
  fresh: {
    id: 'fresh', label: 'あっさり好き', short: 'あっさり',
    desc: '薄いうちに、すぐ欲しい（焦らしは短い）',
    edgeLines: ['焦らすの、苦手なんだよね♡ ……もう、ちょうだい', 'あっさりしてるうちが、おいしいの♡', 'がまんできない……♡ すぐ吸いたい', '濃くなる前の、いまがいちばんなのに♡', '焦らされて苦しい顔より、すぐ出しちゃう顔が見たいな'],
    sniffLines: ['もういい……？♡', 'すぐちょうだい♡', 'さらさら……♡', 'いま、ちょうだい……♡', 'まだ間に合う……♡'],
    cueLine: 'もう待てない♡ いただきまーす',
    teaseLine: '焦らすのとか、いいや♡ ……すぐ捕まえちゃお'
  },
  aged: {
    id: 'aged', label: '熟成好き', short: '熟成',
    desc: 'ぎりぎりのまま、じっくり寝かせる',
    edgeLines: ['じっくり……寝かせよ？♡ ぎりぎりのまま', 'あせらないで♡ 熟れるまで、ずーっとこのまま', 'ほら、まだ熟してない……♡ もうちょっと寝かせて', 'ぎりぎりのまま、ずっと置いておくの。……つらい？ それがいいの', '出させないし、離さない。……熟れるまで、こうしてようね♡'],
    sniffLines: ['熟れてきた……♡', 'じっくり……♡', 'いい熟れ具合……♡', 'もう少し……♡', 'まだ、青い……♡'],
    cueLine: '熟れた……♡ みんなで、召し上がれ',
    teaseLine: 'まだ若いね♡ ……じっくり熟させてあげる'
  },
  sweet: {
    id: 'sweet', label: 'とろとろ好き', short: 'とろとろ',
    desc: '見せつけで甘く煮詰めた、ほどよい濃さが好き',
    edgeLines: ['とろとろ……♡ あまく煮詰まってきた', 'ほどよく甘いのが、いちばん好き♡', 'とろーり……♡ まだかき混ぜてあげる', '甘すぎず、濃すぎず……♡ そのまま、とろとろでいてね', 'こうやって、くるくる……♡ 甘い匂いになってきた'],
    sniffLines: ['あまい……♡', 'とろとろ……♡', 'いい甘さ……♡', 'とろーり……♡', 'もうちょっと、甘く……♡'],
    cueLine: 'とろとろになった♡ ……いただきます',
    teaseLine: 'ほら、見て？♡ ……もっと甘く、とろとろにしてから'
  }
};
const ORDER = ['rich', 'fresh', 'aged', 'sweet'];

/** その子の味の好み（種族ごとに決まる。charmPoint の感じ方とは別の決め方） */
// 子によっては、決まった好み
const TASTE_BY_RACE = {};

export function tasteOf(speciesId) {
  if (TASTE_BY_RACE[speciesId]) return TASTES[TASTE_BY_RACE[speciesId]];
  let h = 7;
  for (const ch of String(speciesId)) h = (h * 131 + ch.charCodeAt(0) * 7) >>> 0;
  return TASTES[ORDER[h % ORDER.length]];
}

/** 好みの数値（balance.expDensity.tastes） */
export function tasteCfg(B, taste) {
  return B.expDensity.tastes[taste?.id] ?? {};
}

/**
 * その子が、いまの濃さをどれだけおいしく感じるか（吸う経験値の倍率）
 * 濃いめ好き：濃いほど上がる（上限なし）／あっさり好き：薄いうちほど高い／熟成好き：ゆっくり上がる／とろとろ好き：ほどよい濃さが最高
 */
export function tasteExpMul(B, taste, density) {
  const T = tasteCfg(B, taste);
  const d = Math.max(0, density);
  switch (taste?.id) {
    case 'rich': return 1 + d * (T.likePer ?? 0);
    case 'fresh': return 1 + (T.lightBonus ?? 0) * Math.max(0, 1 - d / (T.lightUntil ?? 1));
    case 'aged': return 1 + d * (T.likePer ?? 0);
    case 'sweet': {
      const c = T.sweetCenter ?? 100;
      const w = T.sweetWidth ?? 80;
      return 1 + (T.sweetBonus ?? 0) * Math.max(0, 1 - Math.abs(d - c) / w);
    }
    default: return 1;
  }
}
