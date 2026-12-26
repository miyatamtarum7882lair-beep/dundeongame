# 足りない拘束コマの依頼文

`npm run bind-docs` で作り直せる（手で直さない）。いま絵が無いコマの分だけを出している。絵が届いて組み込んだら、もう一度流すと、その子の分は消える。

**絵を描くときは、このフォルダの依頼文と見本だけを使う。** 前に渡した参考パックは使わない（主人公の見本が小さい・大きさの倍率が違うものがある）。

**女の子の絵は、描き直す予定（2026-12-27。[立ち姿の依頼文](../idle-pose/README.md)）。** 女の子の拘束コマは、その子の新しい絵を組み込んで、`npm run bind-docs` で見本を作り直してから頼む（前の絵を見本にすると、髪型と顔の大きさが食い違う）。主人公の分は、先に頼んでよい。

## 頼みかた

1. その子の .md を開き、コマごとの依頼文を 1 つずつ頼む（1 回に絵 1 枚）。
2. 見本の絵（self・hero・place・style）も、いっしょに見てもらう。依頼文だけでは、大きさと位置が合わない。
3. できた絵は `work/<ID>/<髪型>/<コマ>.png` に置いて、`npm run sprite -- build <ID>`。大きさは、1 コマが横 216×縦 324 ピクセル（2 コマの絵は 432×324）。64×96 などの小さい絵で届いたら、この大きさで描き直してもらう。
4. `npm run check:sprites` で、足りないコマが減ったのを確かめて、`npm run bind-docs` を流す。

## 3. 残り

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
