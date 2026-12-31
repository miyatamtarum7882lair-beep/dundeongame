# 花ひらく水の都の 15 人：絵の依頼

`node tools/sprite-prompts.mjs` で作り直せる（手で直さない）。もとは `src/data/lagoonGirlDesigns.js`。

**15 人とも、絵が届いて、ゲームに入っている**（2026-12-31）。このページは、描き直しと、しぐさの絵（③）を足すときに使う。

## 15 人に共通

- **服で、しっかり覆う。** 肌が見えるのは、顔・首・手だけ。体の部位を強調しない。女の子らしさは、手つき・表情・小物で見せる。
- **頭身は約 4**。頭と顔の大きさは、画素数で書いてある。前髪で目を隠さない。
- **花は、その子の飾りどころに 1 つ。** 葉は描かない（髪を緑で描くため、髪のほかに緑を使わない）。
- **片側だけの飾りにしない。** ゲームで左右を反転して使う。
- 立ち姿で使う手は、15 人で左右が半分ずつになるように決めてある。

## 頼みかた

1. **はじめに、渡し場の船長の立ち絵（1 番）だけを頼み、大きさ・服・花を確かめる。** よければ、ほかの子へ進む。
2. 1 人につき、文書は 3 つ。**立ち姿 → 歩き・攻撃・技 → 斜めの歩き** の順に頼む。1 番の立ち絵が、その子のほかの絵ぜんぶの見本になる。
3. 1 回に、絵を 1 枚だけ。大きさは、1 コマが横 216×縦 324 ピクセル。
4. できた絵は `work/redraw/<ID>/a/`（2 つ目の髪型は `b/`）に置く。
5. 拘束の 3 枚は、立ち姿ができてから `npm run sprite -- pack <ID> bind_side` などで依頼文を作る。

## 一覧

「手」は、立ち姿でおもに使う手（画面で見て）。

| 番号 | 子 | 服の色 | 花 | 手 | 性格 | 1. 立ち姿 | 2. 歩き・攻撃・技 | 3. 斜め |
|---|---|---|---|---|---|---|---|---|
| 1 | 菓子舟のバニー | 桃色と白 | 苺の花 | 右 | 人懐っこい | [立ち姿](../idle-pose/sweetsBunny.md) | [12 種類](sweetsBunny.md) | [斜め](../walk8/sweetsBunny.md) |
| 2 | 橋下の猫メイド | 藤色と白 | すずらん | 左 | 気だるげ | [立ち姿](../idle-pose/shoeCat.md) | [12 種類](shoeCat.md) | [斜め](../walk8/shoeCat.md) |
| 3 | 天蓋舟のお姉さん | クリーム色と薄いすみれ色 | 睡蓮 | 両手 | 甘やかし | [立ち姿](../idle-pose/beddingOnee.md) | [12 種類](beddingOnee.md) | [斜め](../walk8/beddingOnee.md) |
| 4 | おしろいの小悪魔 | 赤と黒 | おしろい花 | 左 | 自信家 | [立ち姿](../idle-pose/powderImp.md) | [12 種類](powderImp.md) | [斜め](../walk8/powderImp.md) |
| 5 | 星読みの占い師 | 濃い藍色と銀 | 桔梗 | 右 | 大人の余裕 | [立ち姿](../idle-pose/jewelSeer.md) | [12 種類](jewelSeer.md) | [斜め](../walk8/jewelSeer.md) |
| 6 | 水鏡の吸血鬼 | 黒と、裏地の赤 | 彼岸花 | 左 | 甘えん坊 | [立ち姿](../idle-pose/rougeVampire.md) | [12 種類](rougeVampire.md) | [斜め](../walk8/rougeVampire.md) |
| 7 | 採寸の猫メイド | 桃色と黒 | 鉄線 | 右 | からかい好き | [立ち姿](../idle-pose/tapeCat.md) | [12 種類](tapeCat.md) | [斜め](../walk8/tapeCat.md) |
| 8 | 着せかえの令嬢 | 明るい青と銀 | 矢車菊 | 左 | 冷静・無口 | [立ち姿](../idle-pose/windupLady.md) | [12 種類](windupLady.md) | [斜め](../walk8/windupLady.md) |
| 9 | 爪塗りのお姉さん | 紺色と白と茶色 | 鳳仙花 | 右 | 甘やかし | [立ち姿](../idle-pose/nailArtist.md) | [12 種類](nailArtist.md) | [斜め](../walk8/nailArtist.md) |
| 10 | 渡し場の船長 | 白と水色と金 | 白百合 | 両手 | きちんとした子 | [立ち姿](../idle-pose/ferryCaptain.md) | [12 種類](ferryCaptain.md) | [斜め](../walk8/ferryCaptain.md) |
| 11 | 薔薇流しの魔女 | 葡萄色と金 | 薔薇 | 左 | 女王さま | [立ち姿](../idle-pose/roseWitch.md) | [12 種類](roseWitch.md) | [斜め](../walk8/roseWitch.md) |
| 12 | 花束のバニー | 灰色がかった桃色と茶色 | かすみ草 | 両手 | 恥ずかしがり | [立ち姿](../idle-pose/wrapBunny.md) | [12 種類](wrapBunny.md) | [斜め](../walk8/wrapBunny.md) |
| 13 | 欄干のギャル | 珊瑚色と黒 | ハイビスカス | 右 | 自信家 | [立ち姿](../idle-pose/railingGal.md) | [12 種類](railingGal.md) | [斜め](../walk8/railingGal.md) |
| 14 | 花冠の狼 | 焦げ茶とクリーム色 | 月見草 | 左 | 人懐っこい | [立ち姿](../idle-pose/flowerWolf.md) | [12 種類](flowerWolf.md) | [斜め](../walk8/flowerWolf.md) |
| 15 | 月傘のサキュバス | 夜の青紫と黒 | 月下美人 | 左 | 大人の余裕 | [立ち姿](../idle-pose/parasolSuccubus.md) | [12 種類](parasolSuccubus.md) | [斜め](../walk8/parasolSuccubus.md) |

## 渡す文（はじめの 1 人）

```
docs/girls/prompts/idle-pose/ferryCaptain.md の「1. 新しい立ち絵」の依頼文のとおりに、絵を 1 枚描いてください。
見本は docs/girls/prompts/ideal/proportions.png です。合わせるのは、頭身と、体の太さの比率と、塗り方だけです。服・髪・顔・色・ポーズは、依頼文のとおりにしてください。
大きさは横 216×縦 324 ピクセル、背景は #ff00ff の 1 色です。できた絵は work/redraw/ferryCaptain/a/idle.png に置いてください。
頭のてっぺん・あご・足の裏の行を測って、依頼文の【大きさ】と 2 画素より大きくずれていたら、直してから渡してください。
```
