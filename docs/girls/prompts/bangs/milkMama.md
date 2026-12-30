# 前髪の直し：ミルクのお姉さん（milkMama）

`node tools/bangs-docs.mjs` で作り直せる（手で直さない）。進めかたは [README.md](README.md)。

前髪を「流し前髪」に替えて、両目を見せる。体・服・ポーズは変えない。

![いまの絵（1 つ目の髪型）](img/milkMama-a.png) ![2 つ目の髪型](img/milkMama-b.png)

## ① 立ち姿（1 つ目の髪型：低いひとつ結び）

添付：`docs/girls/prompts/bangs/img/milkMama-a.png`（1-now.png）

保存先：`work/codex/bangs/milkMama/a/idle.png`

```
【仕事】
- 添付の 1-now.png の、前髪と、前髪に隠れていた目だけを直す。ほかは、1ドットも変えない。画像を1枚だけ出力する。説明文は不要。
- 20代後半の大人の女性。包みこむように甘やかす。オリジナルのキャラクター。

【直す所】
- 前髪は、額の上から大きくななめに流す（両目は隠さない）。画面左の目にかぶっている長い束を、眉の上から、画面左のほおの横へ流す。束の先は、目尻より外側に置く。分け目の所に、額が細く見える。
- 画面左の目：いまは髪に隠れているので、新しく描く。画面右の見えている目（桃色がかった赤い虹彩の、大きなたれ目。長い上まつげ）と、同じ大きさ・同じまぶたの開き・同じ色で、左右を返した形にする。同じ眉も描く。
- 両目の中心の間は、約21画素。首をかしげている分だけ、目と眉のならびも、同じ角度にかたむける。
- 髪がどいた所の額とほおは、見えている側と同じ肌の色。前髪のすぐ下にだけ、影を1段付ける。

【残す所】1-now.png のとおり
- 見えている目・口・表情・視線・顔の輪郭。後ろの髪・横の髪・結んだ髪の、形と長さ。
- 体・服・飾り・ポーズ・首のかしげ・立っている場所。
- 白いカチューシャは、いまの形と場所のまま。

【絵柄】
- ドット絵。1ドットは、仕上がりの1ピクセル。輪郭は、暗い色の1ドットの線。ぼかし・半透明・なめらかなグラデーションは使わない。
  ★髪だけは次の5色の緑だけで塗る。光の帯 #a8ffa8／明るい所 #66ff66／中間 #00cc00／暗い所 #007700／すじと重なりの影 #004400
  ★髪以外（目・服・飾り・角など）には緑色・黄緑色を一切使わない。
- 背景は、単色のマゼンタ（#ff00ff）だけ。キャラクターには、この色に近い色を使わない。
- 仕上がり: 1-now.png と同じ、横と縦のピクセル数。大きく描いてから、この大きさに整えてよい。

【してはいけないこと】
- 前髪で、目を隠さない。両目とも、まぶたから下まぶたまで見せる。
- 頭・顔・目を大きくしない。頭の形、髪のてっぺんの高さ、あごの先の高さを変えない。幼く見せない。大人の女性の顔のまま。
- 体・服・飾り・ポーズ・立っている場所・背の高さを変えない。新しい飾りを足さない。
- 頬の赤み（チーク・丸・斜線）・汗・文字・効果は描かない。1-now.png のほおの赤い線は消して、左右を同じ肌の色にする。
```

## ② 立ち姿（2 つ目の髪型：低いふたつ結び）

①が決まってから。添付：`docs/girls/prompts/bangs/img/milkMama-b.png`（1-now.png）・決まった①の絵（2-base.png）

保存先：`work/codex/bangs/milkMama/b/idle.png`

```
【仕事】
- 添付の 1-now.png の、前髪と、前髪に隠れていた目だけを直す。ほかは、1ドットも変えない。画像を1枚だけ出力する。説明文は不要。
- 20代後半の大人の女性。包みこむように甘やかす。オリジナルのキャラクター。
- 添付の 2-base.png は、同じ人物の、ちがう髪型の、直した絵（決定した絵）。前髪の形・目の形と色を、これに合わせる。結びかたと後ろの髪は写さず、1-now.png のままにする。

【直す所】
- 前髪は、額の上から大きくななめに流す（両目は隠さない）。画面左の目にかぶっている長い束を、眉の上から、画面左のほおの横へ流す。束の先は、目尻より外側に置く。分け目の所に、額が細く見える。
- 画面左の目：いまは髪に隠れているので、新しく描く。画面右の見えている目（桃色がかった赤い虹彩の、大きなたれ目。長い上まつげ）と、同じ大きさ・同じまぶたの開き・同じ色で、左右を返した形にする。同じ眉も描く。
- 両目の中心の間は、約21画素。首をかしげている分だけ、目と眉のならびも、同じ角度にかたむける。
- 髪がどいた所の額とほおは、見えている側と同じ肌の色。前髪のすぐ下にだけ、影を1段付ける。

【残す所】1-now.png のとおり
- 見えている目・口・表情・視線・顔の輪郭。後ろの髪・横の髪・結んだ髪の、形と長さ。
- 体・服・飾り・ポーズ・首のかしげ・立っている場所。
- 白いカチューシャは、いまの形と場所のまま。

【絵柄】
- ドット絵。1ドットは、仕上がりの1ピクセル。輪郭は、暗い色の1ドットの線。ぼかし・半透明・なめらかなグラデーションは使わない。
  ★髪だけは次の5色の緑だけで塗る。光の帯 #a8ffa8／明るい所 #66ff66／中間 #00cc00／暗い所 #007700／すじと重なりの影 #004400
  ★髪以外（目・服・飾り・角など）には緑色・黄緑色を一切使わない。
- 背景は、単色のマゼンタ（#ff00ff）だけ。キャラクターには、この色に近い色を使わない。
- 仕上がり: 1-now.png と同じ、横と縦のピクセル数。大きく描いてから、この大きさに整えてよい。

【してはいけないこと】
- 前髪で、目を隠さない。両目とも、まぶたから下まぶたまで見せる。
- 頭・顔・目を大きくしない。頭の形、髪のてっぺんの高さ、あごの先の高さを変えない。幼く見せない。大人の女性の顔のまま。
- 体・服・飾り・ポーズ・立っている場所・背の高さを変えない。新しい飾りを足さない。
- 頬の赤み（チーク・丸・斜線）・汗・文字・効果は描かない。1-now.png のほおの赤い線は消して、左右を同じ肌の色にする。
```

## ③ ほかの動き

①と②が決まってから。1 回に 1 枚。文は、どの絵も同じ。添付：下の表の前の絵（1-now.png）・その髪型の決まった立ち姿（2-base.png）

```
【仕事】
- 添付の 1-now.png の、前髪と、前髪に隠れていた目だけを直す。ほかは、1ドットも変えない。画像を1枚だけ出力する。説明文は不要。
- 1-now.png には、左から順に、コマが並んでいる。コマの数・順番・ポーズは変えない。
- 添付の 2-base.png は、同じ人物の、直した立ち姿（決定した絵）。前髪の形・目の形と色を、これに合わせる。

【直す所】顔の見えるコマだけ。後ろ姿のコマは、そのまま返す
- 前髪は、額の上から大きくななめに流す（両目は隠さない）。画面左の目にかぶっている長い束を、眉の上から、画面左のほおの横へ流す。束の先は、目尻より外側に置く。分け目の所に、額が細く見える。
- 正面・斜め前のコマ：両目を見せる。新しく描く目は、同じコマで見えている目と、同じまぶたの開きにする（つむっているコマ・「×」や「＞＜」の目のコマは、両目とも同じ形）。
- 横向きのコマ：こちら側の目が、髪に隠れている。前髪の束を、額から耳のほうへ流して、目と眉を見せる。
- しゃがむ・寝るコマも同じ。顔のかたむきに合わせて、目と眉のならびをかたむける。
- 髪がどいた所の額とほおは、見えている側と同じ肌の色。前髪のすぐ下にだけ、影を1段付ける。

【残す所】1-now.png のとおり
- 見えている目・口・表情・視線・顔の輪郭。後ろの髪・横の髪・結んだ髪の、形と長さ。
- 体・服・飾り・ポーズ・コマの中の、立っている場所。
- 白いカチューシャは、いまの形と場所のまま。

【絵柄】
- ドット絵。1ドットは、仕上がりの1ピクセル。輪郭は、暗い色の1ドットの線。ぼかし・半透明・なめらかなグラデーションは使わない。
  ★髪だけは次の5色の緑だけで塗る。光の帯 #a8ffa8／明るい所 #66ff66／中間 #00cc00／暗い所 #007700／すじと重なりの影 #004400
  ★髪以外（目・服・飾り・角など）には緑色・黄緑色を一切使わない。
- 背景は、単色のマゼンタ（#ff00ff）だけ。キャラクターには、この色に近い色を使わない。
- 仕上がり: 1-now.png と同じ、横と縦のピクセル数。キャラは、となりのコマに触れない。

【してはいけないこと】
- 前髪で、目を隠さない。両目とも、まぶたから下まぶたまで見せる。
- 頭・顔・目を大きくしない。頭の形、髪のてっぺんの高さ、あごの先の高さを変えない。幼く見せない。大人の女性の顔のまま。
- 体・服・飾り・ポーズ・立っている場所・背の高さを変えない。新しい飾りを足さない。
- 頬の赤み（チーク・丸・斜線）・汗・文字・効果は描かない。1-now.png のほおの赤い線は消して、左右を同じ肌の色にする。
```

1 つ目の髪型

| 絵 | コマ | 前の絵（1-now.png） | 保存先 |
|---|---|---|---|
| 歩き（正面）（walk_down） | 1 | `work/milkMama/a/walk_down.png` | `work/codex/bangs/milkMama/a/walk_down.png` |
| 歩き（横）（walk_side） | 3 | `work/milkMama/a/walk_side.png` | `work/codex/bangs/milkMama/a/walk_side.png` |
| 被弾（hit） | 1 | `work/milkMama/a/hit.png` | `work/codex/bangs/milkMama/a/hit.png` |
| 攻撃（正面）（attack_down） | 2 | `work/milkMama/a/attack_down.png` | `work/codex/bangs/milkMama/a/attack_down.png` |
| 攻撃（横）（attack_side） | 2 | `work/milkMama/a/attack_side.png` | `work/codex/bangs/milkMama/a/attack_side.png` |
| 誘惑（見とれ）（charm） | 4 | `work/milkMama/a/charm.png` | `work/codex/bangs/milkMama/a/charm.png` |
| 命乞い誘惑（beg） | 1 | `work/milkMama/a/beg.png` | `work/codex/bangs/milkMama/a/beg.png` |
| 倒れ（敗北）（down） | 1 | `work/milkMama/a/down.png` | `work/codex/bangs/milkMama/a/down.png` |
| 技の予告（構え）（skill_tell） | 2 | `work/milkMama/a/skill_tell.png` | `work/codex/bangs/milkMama/a/skill_tell.png` |
| 必殺技（skill_signature） | 2 | `work/milkMama/a/skill_signature.png` | `work/codex/bangs/milkMama/a/skill_signature.png` |
| 魔法（skill_cast） | 2 | `work/milkMama/a/skill_cast.png` | `work/codex/bangs/milkMama/a/skill_cast.png` |
| 抱え上げ（skill_carry） | 2 | `work/milkMama/a/skill_carry.png` | `work/codex/bangs/milkMama/a/skill_carry.png` |
| 拘束中の敵（横）（bind_side） | 2 | `work/milkMama/a/bind_side.png` | `work/codex/bangs/milkMama/a/bind_side.png` |
| 拘束中の敵（正面）（bind_down） | 2 | `work/milkMama/a/bind_down.png` | `work/codex/bangs/milkMama/a/bind_down.png` |
| 歩き（斜め前）（walk_diag_down） | 3 | `work/milkMama/a/walk_diag_down.png` | `work/codex/bangs/milkMama/a/walk_diag_down.png` |
| 向きちがいの立ち姿（stand_dirs） | 4 | `work/milkMama/a/stand_dirs.png` | `work/codex/bangs/milkMama/a/stand_dirs.png` |
| かわいいポーズ（cute） | 4 | `work/milkMama/a/cute.png` | `work/codex/bangs/milkMama/a/cute.png` |

2 つ目の髪型

| 絵 | コマ | 前の絵（1-now.png） | 保存先 |
|---|---|---|---|
| 歩き（正面）（walk_down） | 1 | `work/milkMama/b/walk_down.png` | `work/codex/bangs/milkMama/b/walk_down.png` |
| 歩き（横）（walk_side） | 3 | `work/milkMama/b/walk_side.png` | `work/codex/bangs/milkMama/b/walk_side.png` |
| 被弾（hit） | 1 | `work/milkMama/b/hit.png` | `work/codex/bangs/milkMama/b/hit.png` |
| 攻撃（正面）（attack_down） | 2 | `work/milkMama/b/attack_down.png` | `work/codex/bangs/milkMama/b/attack_down.png` |
| 攻撃（横）（attack_side） | 2 | `work/milkMama/b/attack_side.png` | `work/codex/bangs/milkMama/b/attack_side.png` |
| 誘惑（見とれ）（charm） | 4 | `work/milkMama/b/charm.png` | `work/codex/bangs/milkMama/b/charm.png` |
| 命乞い誘惑（beg） | 1 | `work/milkMama/b/beg.png` | `work/codex/bangs/milkMama/b/beg.png` |
| 倒れ（敗北）（down） | 1 | `work/milkMama/b/down.png` | `work/codex/bangs/milkMama/b/down.png` |
| 技の予告（構え）（skill_tell） | 2 | `work/milkMama/b/skill_tell.png` | `work/codex/bangs/milkMama/b/skill_tell.png` |
| 必殺技（skill_signature） | 2 | `work/milkMama/b/skill_signature.png` | `work/codex/bangs/milkMama/b/skill_signature.png` |
| 魔法（skill_cast） | 2 | `work/milkMama/b/skill_cast.png` | `work/codex/bangs/milkMama/b/skill_cast.png` |
| 抱え上げ（skill_carry） | 2 | `work/milkMama/b/skill_carry.png` | `work/codex/bangs/milkMama/b/skill_carry.png` |
| 拘束中の敵（横）（bind_side） | 2 | `work/milkMama/b/bind_side.png` | `work/codex/bangs/milkMama/b/bind_side.png` |
| 拘束中の敵（正面）（bind_down） | 2 | `work/milkMama/b/bind_down.png` | `work/codex/bangs/milkMama/b/bind_down.png` |
| 歩き（斜め前）（walk_diag_down） | 3 | `work/milkMama/b/walk_diag_down.png` | `work/codex/bangs/milkMama/b/walk_diag_down.png` |
| 向きちがいの立ち姿（stand_dirs） | 4 | `work/milkMama/b/stand_dirs.png` | `work/codex/bangs/milkMama/b/stand_dirs.png` |
| かわいいポーズ（cute） | 4 | `work/milkMama/b/cute.png` | `work/codex/bangs/milkMama/b/cute.png` |
