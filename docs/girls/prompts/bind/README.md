# 足りない拘束コマの依頼文

`npm run bind-docs` で作り直せる（手で直さない）。いま絵が無いコマの分だけを出している。絵が届いて組み込んだら、もう一度流すと、その子の分は消える。

**絵を描くときは、このフォルダの依頼文と見本だけを使う。** 前に渡した参考パックは使わない（主人公の見本が小さい・大きさの倍率が違うものがある）。

## 頼みかた

1. その子の .md を開き、コマごとの依頼文を 1 つずつ頼む（1 回に絵 1 枚）。
2. 見本の絵（self・hero・place・style）も、いっしょに見てもらう。依頼文だけでは、大きさと位置が合わない。
3. できた絵は `work/<ID>/<髪型>/<コマ>.png` に置いて、`npm run sprite -- build <ID>`。
4. `npm run check:sprites` で、足りないコマが減ったのを確かめて、`npm run bind-docs` を流す。

## 1. はじめに：主人公のつかまった姿

いまは、被弾の絵（hit）で代わりに出している。1 枚で、すべての拘束の場面に効く。

- [主人公（hero）](hero.md)：bound

## 2. つぎに：3 人で試す

つかまえ方が、ひとりずつ違う 3 人。ゲームに入れて、位置と大きさを確かめてから、残りへ進む。

- [シーフちゃん（thiefChan）](thiefChan.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [キス小悪魔（kissDevil）](kissDevil.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [堕ちた踊り子（fallenDancer）](fallenDancer.md)：bind_side・bind_down・bind_up・髪型 2 つ

## 3. 残り

### stage1

- [ももちゃん（peachGal）](peachGal.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [メイドさん（jitoMaid）](jitoMaid.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [甘やかしお姉さん（sweetOnee）](sweetOnee.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [堕ちたシスター（fallenSister）](fallenSister.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [桃色吐息小悪魔（pinkBreathImp）](pinkBreathImp.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [おっぱいサキュバス（bustSuccubus）](bustSuccubus.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [むちむちギャル（plumpGal）](plumpGal.md)：bind_side・bind_down・bind_up・髪型 2 つ

### stage3

- [ウィッチサキュバス（witchSuccubus）](witchSuccubus.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [投げキッスのバニー（kissBunny）](kissBunny.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [清楚なシスター（hypnoSister）](hypnoSister.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [ささやきの双子・甘いほう（twinAngel）](twinAngel.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [ささやきの双子・意地悪なほう（twinDevil）](twinDevil.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [とろけバニー（meltBunny）](meltBunny.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [大きなお尻のバニー（bigHipBunny）](bigHipBunny.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [おねだりバニー（pleadBunny）](pleadBunny.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [背後のバニー（backBunny）](backBunny.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [両想いのバニー（loveBunny）](loveBunny.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [ひとりじめのお姉さん（pamperOnee）](pamperOnee.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [小さくする魔女（shrinkWitch）](shrinkWitch.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [くっつきバニー（clingBunny）](clingBunny.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [カジノのバニー（casinoBunny）](casinoBunny.md)：bind_side・bind_down・bind_up・髪型 2 つ

### stage4

- [メイド長（headMaid）](headMaid.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [生意気なネコメイド（brattyMaid）](brattyMaid.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [濡れたメイド（wetMaid）](wetMaid.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [たくし上げのメイド（skirtMaid）](skirtMaid.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [マスクのシスター（maskedNun）](maskedNun.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [ステンドグラスの聖女（glassSaint）](glassSaint.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [なつかせ上手のトレーナー（tamer）](tamer.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [パンストのお姉さん（hoseOnee）](hoseOnee.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [ミルクのお姉さん（milkMama）](milkMama.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [秘書のサキュバス（secretarySucc）](secretarySucc.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [ラバースーツの人形（latexDoll）](latexDoll.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [小生意気な天使（smugAngel）](smugAngel.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [ヴェールの踊り子（veilDancer）](veilDancer.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [もみくちゃの狐（bustFox）](bustFox.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [牡丹の狐（peonyFox）](peonyFox.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [千年の狐（oldFox）](oldFox.md)：bind_side・bind_down・bind_up・髪型 2 つ

### east

- [おあずけ札の仙女（sealNymph）](sealNymph.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [幻の九尾（yuFox）](yuFox.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [堕ちた聖騎士（fallenPaladin）](fallenPaladin.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [注射の小悪魔ナース（nurseImp）](nurseImp.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [お世話係のチャイナメイド（pandaMaid）](pandaMaid.md)：bind_side・bind_down・bind_up・髪型 2 つ
- [金ビキニのギャル（goldBikini）](goldBikini.md)：bind_side・bind_down・bind_up・髪型 2 つ
