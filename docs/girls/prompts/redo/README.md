# 描き直しの依頼書（ステージ 1 の 10 人）

2026-12-28 に届いた 10 人ぶんの絵を組み込んだとき、道具では直せなかったコマだけを集めた。**ほかのコマは、頼み直さなくてよい。** 届くまでは、近い絵で代用しているので、ゲームは動く。

`node tools/redo-docs.mjs` で作り直せる（手で直さない）。頼むコマの一覧は、`tools/redo-docs.mjs` の `ITEMS`。

## 頼みかた

1. その子の .md を開き、絵ごとの依頼文を 1 つずつ頼む。1 回に、絵を 1 枚だけ。
2. **見本の絵（base.png）を、必ず見てもらう。** 文だけでは、服の形と頭の大きさが合わない。
3. できた絵は、表の「保存先」に、その名前で置く。`stand_dirs_4.png` のように番号の付いた絵は、そのコマだけを差し替える（いまの `stand_dirs.png` は消さない）。`fixed/` フォルダに同じ名前の絵があるときは、そちらが先に使われるので、届いた絵を置いたら、`fixed/` の同じ名前の絵を消す。
4. `npm run sprite -- build <ID>` で組み込む。

## 先に頼む（10 枚・12 コマ）

立ち止まったときや、技のときに、長く見えるコマ。

| 子 | 髪型の置き場所 | 絵 | 直す理由 | 保存先 |
|---|---|---|---|---|
| [おっぱいサキュバス](bustSuccubus.md) | `long` | 立ち姿の背面（1 コマ） | いまは、腕を下ろした歩きの絵で代用している | `work/bustSuccubus/long/stand_dirs_4.png` |
| [おっぱいサキュバス](bustSuccubus.md) | `short` | 立ち姿の背面（1 コマ） | いまは、腕を下ろした歩きの絵で代用している | `work/bustSuccubus/short/stand_dirs_4.png` |
| [むちむちギャル](plumpGal.md) | `long` | 立ち姿の背面（1 コマ） | いまは、腕を下ろした歩きの絵で代用している | `work/plumpGal/long/stand_dirs_4.png` |
| [むちむちギャル](plumpGal.md) | `twin` | 立ち姿の背面（1 コマ） | いまは、腕を下ろした歩きの絵で代用している | `work/plumpGal/twin/stand_dirs_4.png` |
| [堕ちたシスター](fallenSister.md) | `short` | 立ち姿の背面（1 コマ） | いまは、腕を下ろした歩きの絵で代用している | `work/fallenSister/short/stand_dirs_4.png` |
| [堕ちたシスター](fallenSister.md) | `long` | 立ち姿の斜め後ろ（1 コマ） | いまは、腕を下ろした歩きの絵で代用している | `work/fallenSister/long/stand_dirs_3.png` |
| [ももちゃん](peachGal.md) | `long` | 立ち姿の斜め後ろ（1 コマ） | いまの 3 コマ目は、真横（2 コマ目）とほとんど同じ絵で、横顔が見えている | `work/peachGal/long/stand_dirs_3.png` |
| [ももちゃん](peachGal.md) | `short` | 立ち姿の斜め後ろ（1 コマ） | いまの 3 コマ目は、真横（2 コマ目）とほとんど同じ絵で、横顔が見えている | `work/peachGal/short/stand_dirs_3.png` |
| [堕ちたシスター](fallenSister.md) | `long` | 足を踏み下ろすコマ（2 コマ） | そでが広い茶色のそでに変わり、2 コマ目だけ頭が大きく、口を開けて怒っている（この子は、無口で静か） | `work/fallenSister/long/skill_stomp.png` |
| [堕ちたシスター](fallenSister.md) | `short` | 足を踏み下ろすコマ（2 コマ） | そでが広い茶色のそでに変わり、2 コマ目だけ頭が大きく、口を開けて怒っている（この子は、無口で静か） | `work/fallenSister/short/skill_stomp.png` |

## 余裕があれば（10 枚・20 コマ）

後ろ向きの攻撃・拘束の絵で、服や髪の形が、ほかの後ろ姿と少しちがう。出ている時間が短いので、あとでよい。

| 子 | 髪型の置き場所 | 絵 | 直す理由 | 保存先 |
|---|---|---|---|---|
| [シーフちゃん](thiefChan.md) | `twin_tail` | 後ろ向きの攻撃（2 コマ） | 背中に細い肩ひもが増え、腰のポーチとリボンが大きい | `work/thiefChan/twin_tail/attack_up.png` |
| [シーフちゃん](thiefChan.md) | `twin_tail` | 後ろ向きの拘束（2 コマ） | 背中に細い肩ひもが増え、腰のポーチとリボンが大きい | `work/thiefChan/twin_tail/bind_up.png` |
| [メイドさん](jitoMaid.md) | `long` | 後ろ向きの攻撃（2 コマ） | 背中が白いブラウスになっている（ほかの絵は紺の服） | `work/jitoMaid/long/attack_up.png` |
| [メイドさん](jitoMaid.md) | `long` | 後ろ向きの拘束（2 コマ） | 背中が白いブラウスになっている（ほかの絵は紺の服） | `work/jitoMaid/long/bind_up.png` |
| [メイドさん](jitoMaid.md) | `short` | 後ろ向きの攻撃（2 コマ） | 腰の後ろに、ほかの絵には無い大きな金のリボンがある | `work/jitoMaid/short/attack_up.png` |
| [メイドさん](jitoMaid.md) | `short` | 後ろ向きの拘束（2 コマ） | 腰の後ろに、ほかの絵には無い大きな金のリボンがある | `work/jitoMaid/short/bind_up.png` |
| [甘やかしお姉さん](sweetOnee.md) | `short` | 後ろ向きの攻撃（2 コマ） | 髪が 1 本の三つ編みになっている（ほかの絵は、低い位置のおだんご） | `work/sweetOnee/short/attack_up.png` |
| [甘やかしお姉さん](sweetOnee.md) | `short` | 後ろ向きの拘束（2 コマ） | 髪が 1 本の三つ編みになっている（ほかの絵は、低い位置のおだんご） | `work/sweetOnee/short/bind_up.png` |
| [堕ちたシスター](fallenSister.md) | `long` | 後ろ向きの攻撃（2 コマ） | ヴェールの下の、金のふちの肩かけが無い | `work/fallenSister/long/attack_up.png` |
| [堕ちたシスター](fallenSister.md) | `long` | 後ろ向きの拘束（2 コマ） | ヴェールの下の、金のふちの肩かけが無い | `work/fallenSister/long/bind_up.png` |

## 次の子を描くときに、気をつけること

届いた 10 人・912 コマを見て、何度も出てきたまちがい。

- **向きちがいの立ち姿（`stand_dirs`）は、1 コマ目が斜め前。** 正面から始めて、最後の背面が抜けた絵が 5 つあった。4 コマは「斜め前・右向き・斜め後ろ・背面」。正面は入れない。
- **画面の右を向く。** 左を向いた絵が混ざっていた（ゲームが左右を反転するので、右向きだけを描く）。
- **しゃがむ・かがむコマを、立った高さまで引きのばさない。** 頭の大きさは、どのコマでも立ち姿と同じ。しゃがめば、頭のてっぺんは下がる。
- **上げた手を、頭の飾りとして残さない。** 手を頭の上で組む立ち姿の子で、ほかのコマにも、頭の上に手だけが残っていた。手は 2 本だけ。
- **後ろ姿は、どの動きでも同じ服・同じ髪型。** 前から見えない所（リボン・肩かけ・結び目）を、コマごとに作り変えない。
- **両足をそろえて横を向くコマの脚は、1 本ぶんの太さ。**
