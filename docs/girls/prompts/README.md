# ドット絵の依頼文（全キャラ）

2026-12-08 に全員分を作り直した。`node tools/sprite-prompts.mjs` で作り直せる。1 つだけ見るときは `npm run sprite -- prompt <ID> <モーション>`。

## 全員共通の決まり（src/data/spriteStyle.js）

- **顔の大きさは全員同じ**（2026-12-27。`src/data/faceSize.js`）：頭の高さ・顔の幅・両目の間・目の大きさを、画素数で書いてある。顔の形（卵形・丸顔・面長・あごの小さい顔）は子ごとに少しちがうが、広さは同じ。ゲームは子ごとの身長の倍率を絵ごと掛けるので、**背の高い子は頭を少し小さく、背の低い子は少し大きく**頼む。ゲームに出たときに、背の高さはちがっても、顔の大きさがそろう。背中を向けてふり返るコマは、顔が少し小さく見えてよい（約 4.3 頭身まで）。頭身は約 4（3.8〜4.3。2026-12-30）。
- **同じタッチ**：輪郭は暗い色の 1 ドット、陰影は 3 段（髪は緑の 5 色、瞳は 3 段の虹彩）、肌の色も全員同じ。1 ドット＝仕上がりの 1 ピクセル。
- **目は作りこむ**（2026-12-27。`src/data/portraitLooks.js` の `EYE_RULES`）：二重の線・太い上まつげ・3 段の虹彩・縦長の瞳孔・光 2 つ・下まつげ。形と色は子ごとにちがう。まつ毛に色のある子は、少しだけ（`LASH_COLOR`。2026-12-29）。
- **理想の体つきの見本**（2026-12-30 に入れかえた。依頼文にも場所を書いてある）：パンストのお姉さん・尾の口のサキュバス・純白のサキュバス。
  - [ideal/proportions.png](ideal/proportions.png)：正面の姿に、頭のてっぺん・あご・くびれ・ひざ・足の裏の線。[ideal/hoseOnee.png](ideal/hoseOnee.png)・[ideal/tailMaw.png](ideal/tailMaw.png)・[ideal/whiteSucc.png](ideal/whiteSucc.png)：正面・横・背面（背面の無い子もいる）。元の絵は `public/assets/sprites/hoseOnee.a.png`・`public/assets/sprites/tailMaw.a.png`・`public/assets/sprites/whiteSucc.a.png`（作り直し：`node tools/ideal-docs.mjs`）。
  - 比率（頭＝てっぺんからあごまで。耳・お団子・帽子は含めない。頭と顔の大きさは、上の画素数が優先）：頭は身長の約25%（約 4頭身）／足の裏から測って、くびれ 約55%・股 約45%・ひざ 約25%の高さ／顔の幅は頭の高さの約3/4・こめかみの髪の幅は頭の高さくらい／頭の上の耳や飾りは頭の高さの1/3まで／胸の幅は顔の幅の約1.2倍・厚みは頭の半分／ウエストは顔の幅の約0.85・腰とお尻は顔の幅の1.4〜1.6倍（肩より広い）／太もも 1 本は顔の幅の約0.6で、左右が触れ合う。
- **攻撃は打撃にしない**：殴る・蹴る・叩く・ひっかく・武器で打つのは主人公と冒険者だけ。女の子の攻撃のコマは、チャームポイント（胸・お尻・脚・唇・手）を見せつけて押し当てる・触れる・キスしに行く形（`ATTACK_POSES`・`ATTACK_UP_POSES`・打撃だった子の直し `ATTACK_REVISIONS`）。
- **拘束は、静かに「つかまえている」絵**（2026-12-18 作り直し）：参考パックの依頼文には性的な言葉を使わない。部位ごとに、抱きしめる・耳もとに顔を寄せる・手をつかまえる・背中で寄りかかる・通せんぼ。2 コマの差は息づかいくらい（2〜4 ドット。足・体の向き・大きさは同じ）。全員分は `npm run sprite -- packs` で `work/<ID>/pack/<モーション>/` に作る（`src/data/spriteStyle.js` の `BIND_PLAIN_POSES`・`BIND_MOTION_RULE`）。
- **女の子はむちむちに**：太ももは触れ合うくらい太く、お尻は丸く大きく、腰は細く。服は体に沿わせて、体のラインが見えるように（体の前を隠すマント・ローブにしない）。
- **上から目線をやめる**：見下ろす・あごを上げる顔は使わない（文も置き換えた）。眉は全員、困り眉ぎみ（2026-12-18）。
- **表情は性格に合わせる**（2026-12-28。`src/data/faceTypes.js`・表は [docs/face-table.md](../../face-table.md)）：11 の型（からかい好き・自信家・人懐っこい・甘えん坊・恥ずかしがり・甘やかし・気だるげ・冷静・無口・きちんとした子・大人の余裕・女王さま）で気持ちと場面ごとの変わり方を決め、目・眉・口・首の作りは、1 人ずつ部品（`src/data/faceParts.js`。2026-12-31）で決める。同じ顔の子はいない。甘サドの顔は「からかい好き」の子だけ。仲間 7 人は、いまの表情のまま。
- **頬の赤みは描かない**（2026-12-18）：チーク・赤い丸・斜線は無し。照れ・うっとりは、眉と目と口の形で見せる。元の表に「頬が赤い」「頬を染めて」が残っていても、依頼文にするときに取りのぞく（`src/data/spriteStyle.js` の `noBlush`）。狐の隈取り・紅の線のような化粧は残す。
- **縦に引きのばさない**（2026-12-18）：顔はあごをとがらせない丸みのある形、首・胴は短く。縦長に描かれやすい子（ねこみみメイド）は `TALL_PRONE` で、もっと強く言う。それでも縦に伸びた絵は、組み込み（`npm run sprite -- build`）で、idle の比率（頭の幅に対する体の高さ）に合わせて縦だけ縮めて戻す（`TALL_PRONE` の子は自動。ほかの子は `scale.json` に `"squash": "auto"`、手で決めるなら `"squash": { "walk_side": 0.9 }`）。
- **髪型は 1 人ずつ決めてある**（2026-12-27。`src/data/hairPlan.js`）：形（45 種類）・長さ・前髪（10 種類）を決めて、同じステージでかぶらないようにした。短くても、あごより下まで。耳とえり足の出る短い髪・外はね・ばさばさの毛先にしない。髪は 5 色で、束・すじ・光の帯まで描く（`HAIR_SHAPE_RULES`・`HAIR_PAINT_RULES`）。仲間 7 人・堕ちた仲間・行商ちゃん・満員のお姉さんは、いまの髪型のまま。
- **2 つ目の髪型では、服も着がえる**（2026-12-31、利用者の決定。`src/data/secondOutfits.js`）：お城の組の 20 人。1 つ目の髪型は、一枚絵と同じ服のまま。女王さまサキュバス＝えんじの夜会服・爪の大悪魔＝青紫の長いドレス・まねっこ小悪魔＝縦じまの道化ふう・淫紋ギャル＝珊瑚色のニット・寝室の姉サキュバス＝桃色の長いガウン・寝室の妹サキュバス＝藤色の長いガウン・魔法学園の上級生＝こげ茶の冬の制服・風紀委員長＝紺の 2 列ボタン・いじめっ子＝からし色のニット・堕ちかけの天使＝灰へ変わる段のドレス・純白のサキュバス＝白い細身のドレス・慈愛の聖女＝空色の修道服・はだしの竜娘＝朱と白の長い衣・雨宿りのお姉さん＝水色の雨がっぱ・女海賊＝横じまの甲板服・落ちこぼれ魔導師＝継ぎはぎのローブ・首輪の小悪魔＝大きな格子の服・見せなめのお姉さん＝短い青い上着・ないしょの猫娘＝からし色の短い上着・鈴の子＝赤いひもの冬服。
- **服は体のラインが出るもの**（2026-12-18）：体に張りつく薄い布・ニット・レオタード。上着は短め、スカートはタイトか短め。
- **お尻の子のポーズは子ごとに別**（2026-12-18）：後ろ向きの待機・技の予告・攻撃が全員同じだったので、`HIP_POSES` で一人ずつ変えた。
- **部位別ポーズは子ごとにバリエーション**（2026-12-22）：固有ポーズが無いモーション（待機・歩き・攻撃・誘惑・被弾・命乞い・倒れ・必殺技・技の予告）は、部位ごとに 3 通りのバリエーションから、キャラ ID とモーションのハッシュで 1 つ選ぶ（`src/data/spriteStyle.js` の `*_VARIANTS`・`pickVariant`）。同じ部位の子どうしでもポーズが被りにくい。固有ポーズがある子は今までどおり固有が勝つ。
- **胸の大きい子を強調**：胸がいちばんの魅力の子は爆乳で、歩き・攻撃のコマで胸がゆれる。ほかに胸も魅力の子は「胸も大きい」。
- **絵の置き場所の名前は、前の髪型のまま**：描き直しで髪型が変わっても、フォルダの名前（`long`・`twin_tail` など）は変えない。
- **コマを足した**：全員に「上向きの攻撃（attack_up）」と「技の予告（skill_tell）」。技に合わせて、吐息・踏みつけ・お尻・キス・魔法・分身・運ぶのコマを、その技を持つ子だけに（`src/data/motions.js` の `SKILL_MOTIONS`）。絵が無いあいだは、前のコマで代わりに見せる。
- **元絵の大きさ**（2026-12-26）：1 コマは、横 216×縦 324 ピクセル。コマの数だけ横につなぐ（2 コマ 432×324・3 コマ 648×324・4 コマ 864×324）。身長は 324 の 70%、足元は下から 15%。64×96 は、ゲームの中で描く大きさで、元絵の大きさではない（数は `src/data/characterDesigns.js` の `SOURCE_FRAME`）。
- **耳・羽・帽子は身長に数えない**：依頼文で「身長は頭のてっぺんまで」と頼む。組み込み（npm run sprite -- build）は、緑の髪のてっぺんから足元までを体の高さとして大きさを決め、耳・羽のぶんはコマを上・横へ広げる（体は小さくならない）。帽子・ヴェールで髪が隠れる子は `src/data/spriteBody.js` の HEAD_COVER、緑の髪でない子は ORNAMENT_TOP。
- **身長の差はゲームで付ける**：依頼は全員同じ身長（227 画素）。子ごとの倍率（0.94〜1.06）は `src/data/spriteBody.js` の HEIGHT_K（足元はそのまま）。頭も同じ倍率になるので、頭と顔の画素数は、倍率で割って頼む。
- **拘束は別**：bind_side・bind_down・bind_up・bound は、参考パック（`npm run sprite -- pack <ID> <モーション>`）で作る。ここの依頼文には入れていない。
  - **いま足りない拘束コマは [bind/README.md](bind/README.md)**（2026-12-23）：依頼文と見本の絵を、そのまま使える形で置いてある（`npm run bind-docs`）。前に渡した参考パックは使わない。
- **斜めの歩きは別**（2026-12-26。8 方向）：walk_diag_down・walk_diag_up は、向きと足の出し方の見本を添えて頼む。[walk8/README.md](walk8/README.md)（`node tools/walk8-docs.mjs` で作り直せる）。主人公と仲間 7 人は組み込み済み。敵の女の子・堕ちた仲間・行商ちゃん・冒険者の依頼書も、全員分ある。
- **待機のポーズは、いまの絵が基準**（2026-12-27）：待機を描き直すときは、いまの待機の絵（`idle-pose/img/<ID>/now.png`）を添付して、同じポーズにする。部位ごとの決まり文句（みんな片足重心）はやめた。引きつぐのは、ポーズ・服・持ち物。髪・目・顔の大きさは、文と数字のとおりに新しく描く。まだ絵が無い新しい子だけ、性格に合う足の置き方を選ぶ（`src/data/portraitLooks.js` の `IDLE_STANCE`）。
- **攻撃をなめらかにする絵は別**（2026-12-31。いまは主人公の横だけ）：描いてもらわない。いまある絵を部品に切って、`node tools/attack-more.mjs` が間のコマを作る（[hero-blade.md](../../hero-blade.md)）。
- **できた絵の一部だけの描き直しは別**（2026-12-28）：[redo/README.md](redo/README.md)（`node tools/redo-docs.mjs` で作り直せる）。届いた絵のうち、道具で直せなかったコマだけを、見本の絵を付けて頼む。
- **4 頭身に近づける描き直しは別**（2026-12-30）：頭が小さい子と、顔を描き直す子など。一覧はリンク先。その子たちは、ここの依頼文を使わず、[remake/README.md](remake/README.md)（`node tools/remake-docs.mjs` で作り直せる）で頼む。
- **片目を隠す前髪をやめる直しも別**（2026-12-30）：8 人。前髪と隠れていた目だけを直す → [bangs/README.md](bangs/README.md)。これから描く絵は、どの子も、前髪で目を隠さない。
- **描き直しは、立ち絵から**（2026-12-27）：[idle-pose/README.md](idle-pose/README.md) の順に、待機 → 向きちがいの立ち姿 → かわいいポーズ → 2 つ目の髪型。そのあと、ここの依頼文で、歩き・攻撃・技を頼む。できた絵は、組み込むまで `work/redraw/<ID>/` に置く。
- **花ひらく水の都の 15 人**（2026-12-30。`src/data/lagoonGirlDesigns.js`）：2026-12-31 に、15 人とも絵を組み込んだ。入口は [lagoon/README.md](lagoon/README.md)。体つき・攻撃・歩きの文は、ほかの子とちがう（`spriteStyle.js` の `…_PLAIN`）：頭身と大きさは全員と同じで、**全身を服で覆い、体の部位を強調せず、手つき・小物・表情で見せる**。
- **頼む順**（2026-12-28。`src/data/drawOrder.js`）：① 先に頼む（ずっと見えている絵と、いちばんよく使う絵） → ② 次に頼む（ここまでそろったら、ゲームに組み込める） → ③ あとで頼む（出番が少ない。無いあいだは、近い絵で代わりに見せる）。1 人ずつの表は、その子の文書の「頼む順」。2 つ目の髪型は ③。① と ② がそろったら、1 つ目の髪型だけでゲームに組み込める。
- **立ち姿を増やす絵は別**（2026-12-27）：横や後ろを向いても棒立ちにならない「向きちがいの立ち姿」と、1 人 2 つの「かわいいポーズ」。[idle-pose/README.md](idle-pose/README.md)（`node tools/idle-pose-docs.mjs` で作り直せる）。

## ステージ 1 の女の子

- [シーフちゃん（thiefChan）](stage1/thiefChan.md)：14 種類 52 コマ
- [おっぱいサキュバス（bustSuccubus）](stage1/bustSuccubus.md)：13 種類 48 コマ
- [堕ちた踊り子（fallenDancer）](stage1/fallenDancer.md)：14 種類 52 コマ
- [堕ちたシスター（fallenSister）](stage1/fallenSister.md)：14 種類 52 コマ
- [メイドさん（jitoMaid）](stage1/jitoMaid.md)：14 種類 52 コマ
- [キス小悪魔（kissDevil）](stage1/kissDevil.md)：14 種類 52 コマ
- [ももちゃん（peachGal）](stage1/peachGal.md)：14 種類 52 コマ
- [桃色吐息小悪魔（pinkBreathImp）](stage1/pinkBreathImp.md)：14 種類 52 コマ
- [むちむちギャル（plumpGal）](stage1/plumpGal.md)：13 種類 48 コマ
- [甘やかしお姉さん（sweetOnee）](stage1/sweetOnee.md)：14 種類 52 コマ

## ステージ 2 の女の子

- [おっぱいお姉さん（bustOnee）](stage2/bustOnee.md)：13 種類 48 コマ
- [お尻お姉さん（hipOnee）](stage2/hipOnee.md)：14 種類 52 コマ
- [お尻シーフ（hipThief）](stage2/hipThief.md)：14 種類 52 コマ
- [ねこみみメイド（nekoMaid）](stage2/nekoMaid.md)：13 種類 48 コマ
- [にぎにぎアイドル（nigiIdol）](stage2/nigiIdol.md)：14 種類 52 コマ
- [おひめさま（princess）](stage2/princess.md)：14 種類 52 コマ
- [セクシーバニー（sexyBunny）](stage2/sexyBunny.md)：13 種類 48 コマ
- [あしうら小悪魔（soleImp）](stage2/soleImp.md)：14 種類 52 コマ
- [むちももバニー（thighBunny）](stage2/thighBunny.md)：13 種類 48 コマ
- [見習いサキュバス（traineeSuccubus）](stage2/traineeSuccubus.md)：13 種類 48 コマ

## ステージ 3 の女の子

- [背後のバニー（backBunny）](stage3/backBunny.md)：13 種類 48 コマ
- [大きなお尻のバニー（bigHipBunny）](stage3/bigHipBunny.md)：14 種類 52 コマ
- [カジノのバニー（casinoBunny）](stage3/casinoBunny.md)：13 種類 48 コマ
- [くっつきバニー（clingBunny）](stage3/clingBunny.md)：13 種類 48 コマ
- [黒い粘液の子（gooGirl）](stage3/gooGirl.md)：13 種類 48 コマ
- [清楚なシスター（hypnoSister）](stage3/hypnoSister.md)：13 種類 48 コマ
- [投げキッスのバニー（kissBunny）](stage3/kissBunny.md)：14 種類 52 コマ
- [両想いのバニー（loveBunny）](stage3/loveBunny.md)：13 種類 48 コマ
- [とろけバニー（meltBunny）](stage3/meltBunny.md)：14 種類 52 コマ
- [ひとりじめのお姉さん（pamperOnee）](stage3/pamperOnee.md)：13 種類 48 コマ
- [おねだりバニー（pleadBunny）](stage3/pleadBunny.md)：13 種類 48 コマ
- [小さくする魔女（shrinkWitch）](stage3/shrinkWitch.md)：15 種類 56 コマ
- [ささやきの双子・甘いほう（twinAngel）](stage3/twinAngel.md)：13 種類 48 コマ
- [ささやきの双子・意地悪なほう（twinDevil）](stage3/twinDevil.md)：13 種類 48 コマ
- [ウィッチサキュバス（witchSuccubus）](stage3/witchSuccubus.md)：14 種類 52 コマ

## ステージ 4 の女の子

- [生意気なネコメイド（brattyMaid）](stage4/brattyMaid.md)：13 種類 48 コマ
- [もみくちゃの狐（bustFox）](stage4/bustFox.md)：14 種類 52 コマ
- [ステンドグラスの聖女（glassSaint）](stage4/glassSaint.md)：14 種類 52 コマ
- [メイド長（headMaid）](stage4/headMaid.md)：14 種類 52 コマ
- [パンストのお姉さん（hoseOnee）](stage4/hoseOnee.md)：14 種類 52 コマ
- [ラバースーツの人形（latexDoll）](stage4/latexDoll.md)：13 種類 48 コマ
- [マスクのシスター（maskedNun）](stage4/maskedNun.md)：14 種類 52 コマ
- [ミルクのお姉さん（milkMama）](stage4/milkMama.md)：15 種類 56 コマ
- [千年の狐（oldFox）](stage4/oldFox.md)：15 種類 56 コマ
- [牡丹の狐（peonyFox）](stage4/peonyFox.md)：14 種類 52 コマ
- [秘書のサキュバス（secretarySucc）](stage4/secretarySucc.md)：13 種類 48 コマ
- [たくし上げのメイド（skirtMaid）](stage4/skirtMaid.md)：13 種類 48 コマ
- [小生意気な天使（smugAngel）](stage4/smugAngel.md)：14 種類 52 コマ
- [なつかせ上手のトレーナー（tamer）](stage4/tamer.md)：14 種類 52 コマ
- [ヴェールの踊り子（veilDancer）](stage4/veilDancer.md)：14 種類 52 コマ
- [濡れたメイド（wetMaid）](stage4/wetMaid.md)：14 種類 52 コマ

## 最後のステージの女の子

- [女王さまサキュバス（queenSucc）](final/queenSucc.md)：14 種類 52 コマ
- [ないしょの猫娘（hushCat）](final/hushCat.md)：13 種類 48 コマ
- [はだしの竜娘（dragonMiko）](final/dragonMiko.md)：14 種類 52 コマ
- [見せなめのお姉さん（lickOnee）](final/lickOnee.md)：13 種類 48 コマ
- [落ちこぼれ魔導師（dropoutMage）](final/dropoutMage.md)：14 種類 52 コマ
- [淫紋ギャル（crestGal）](final/crestGal.md)：14 種類 52 コマ
- [堕ちかけの天使（fallingAngel）](final/fallingAngel.md)：14 種類 52 コマ
- [香りのバニー（scentBunny）](final/scentBunny.md)：14 種類 52 コマ
- [しゃがみバニーメイド（squatBunny）](final/squatBunny.md)：14 種類 52 コマ
- [純白のサキュバス（whiteSucc）](final/whiteSucc.md)：14 種類 52 コマ
- [鈴の子（bellGirl）](final/bellGirl.md)：13 種類 48 コマ
- [満員のお姉さん（crowdOnee）](final/crowdOnee.md)：13 種類 48 コマ
- [まねっこ小悪魔（copyImp）](final/copyImp.md)：14 種類 52 コマ
- [風紀委員長（prefect）](final/prefect.md)：13 種類 48 コマ
- [爪の大悪魔（clawFiend）](final/clawFiend.md)：14 種類 52 コマ
- [首輪の小悪魔（collarImp）](final/collarImp.md)：13 種類 48 コマ
- [雨宿りのお姉さん（rainOnee）](final/rainOnee.md)：13 種類 48 コマ
- [女海賊（pirate）](final/pirate.md)：13 種類 48 コマ
- [魔法学園の上級生（seniorWitch）](final/seniorWitch.md)：14 種類 52 コマ
- [いじめっ子（bully）](final/bully.md)：13 種類 48 コマ
- [寝室の姉サキュバス（peachHorn）](final/peachHorn.md)：14 種類 52 コマ
- [寝室の妹サキュバス（violetHorn）](final/violetHorn.md)：13 種類 48 コマ
- [慈愛の聖女（pinkSaint）](final/pinkSaint.md)：14 種類 52 コマ

## 召喚の子

- [舌の大悪魔（tongueFiend）](summon/tongueFiend.md)：15 種類 56 コマ
- [角の背教シスター（hornNun）](summon/hornNun.md)：15 種類 56 コマ
- [黄金の女帝（goldEmpress）](summon/goldEmpress.md)：14 種類 52 コマ
- [目かくしの玉座（throneHips）](summon/throneHips.md)：15 種類 56 コマ
- [薔薇園の花嫁（roseBride）](summon/roseBride.md)：15 種類 56 コマ
- [月夜の狼（moonWolf）](summon/moonWolf.md)：14 種類 52 コマ
- [尾の口のサキュバス（tailMaw）](summon/tailMaw.md)：15 種類 56 コマ

## 東洋のステージの女の子（docs/new-girls-2/design.md）

- [おあずけ札の仙女（sealNymph）](east/sealNymph.md)：15 種類 56 コマ
- [幻の九尾（yuFox）](east/yuFox.md)：15 種類 56 コマ
- [堕ちた聖騎士（fallenPaladin）](east/fallenPaladin.md)：14 種類 52 コマ
- [注射の小悪魔ナース（nurseImp）](east/nurseImp.md)：14 種類 52 コマ
- [お世話係のチャイナメイド（pandaMaid）](east/pandaMaid.md)：16 種類 60 コマ
- [金ビキニのギャル（goldBikini）](east/goldBikini.md)：13 種類 48 コマ

## サキュバス学園の女の子（docs/academy/design.md）

- [腰振りの舞姫（hipSwayDancer）](academy/hipSwayDancer.md)：14 種類 52 コマ
- [淫紋の書道教師（brushSensei）](academy/brushSensei.md)：14 種類 52 コマ
- [ハートのお手々のメイド（heartHandsMaid）](academy/heartHandsMaid.md)：14 種類 52 コマ
- [ヒップドロップの保健の先生（hipDropNurse）](academy/hipDropNurse.md)：14 種類 52 コマ
- [谷間の魔女（cleavageWitch）](academy/cleavageWitch.md)：14 種類 52 コマ
- [キスマークの応援団長（kissmarkCheer）](academy/kissmarkCheer.md)：14 種類 52 コマ
- [食いしんぼうの購買部（lickClerk）](academy/lickClerk.md)：14 種類 52 コマ
- [飴玉うさぎの飼育委員（candyBunny）](academy/candyBunny.md)：14 種類 52 コマ
- [胸の天秤の生徒会長（bustPresident）](academy/bustPresident.md)：14 種類 52 コマ
- [あざとい軽音部アイドル（fanserviceIdol）](academy/fanserviceIdol.md)：14 種類 52 コマ
- [のしかかりの化学部長（pressChemist）](academy/pressChemist.md)：13 種類 48 コマ
- [ぱふぱふのメイド喫茶（pafuMaid）](academy/pafuMaid.md)：14 種類 52 コマ
- [足指の新体操部（toeGymnast）](academy/toeGymnast.md)：14 種類 52 コマ
- [ストッキングの魔法薬学の優等生（stockingHonor）](academy/stockingHonor.md)：14 種類 52 コマ
- [太ももの古文教師（thighSensei）](academy/thighSensei.md)：14 種類 52 コマ
- [心音の図書委員（heartbeatLibrarian）](academy/heartbeatLibrarian.md)：14 種類 52 コマ
- [ほぐし蹴りの水泳部（kneadKickSwimmer）](academy/kneadKickSwimmer.md)：14 種類 52 コマ
- [カウベルの数学教師（stringSensei）](academy/stringSensei.md)：14 種類 52 コマ
- [でこぴんの陸上部（flickRunner）](academy/flickRunner.md)：14 種類 52 コマ
- [お祓いの狐巫女（bosomMiko）](academy/bosomMiko.md)：14 種類 52 コマ
- [太もも挟みの冒険部（thighClampAdventurer）](academy/thighClampAdventurer.md)：13 種類 48 コマ
- [リフティングの臨海ギャル（liftGal）](academy/liftGal.md)：14 種類 52 コマ
- [南京錠の地雷メイド（padlockMaid）](academy/padlockMaid.md)：14 種類 52 コマ

## 花ひらく水の都の女の子（docs/new-girls-3/design.md・water-city.md）

- [菓子舟のバニー（sweetsBunny）](lagoon/sweetsBunny.md)：13 種類 48 コマ
- [橋下の猫メイド（shoeCat）](lagoon/shoeCat.md)：13 種類 48 コマ
- [天蓋舟のお姉さん（beddingOnee）](lagoon/beddingOnee.md)：13 種類 48 コマ
- [おしろいの小悪魔（powderImp）](lagoon/powderImp.md)：13 種類 48 コマ
- [星読みの占い師（jewelSeer）](lagoon/jewelSeer.md)：13 種類 48 コマ
- [水鏡の吸血鬼（rougeVampire）](lagoon/rougeVampire.md)：13 種類 48 コマ
- [採寸の猫メイド（tapeCat）](lagoon/tapeCat.md)：13 種類 48 コマ
- [着せかえの令嬢（windupLady）](lagoon/windupLady.md)：13 種類 48 コマ
- [爪塗りのお姉さん（nailArtist）](lagoon/nailArtist.md)：13 種類 48 コマ
- [渡し場の船長（ferryCaptain）](lagoon/ferryCaptain.md)：13 種類 48 コマ
- [薔薇流しの魔女（roseWitch）](lagoon/roseWitch.md)：13 種類 48 コマ
- [花束のバニー（wrapBunny）](lagoon/wrapBunny.md)：13 種類 48 コマ
- [欄干のギャル（railingGal）](lagoon/railingGal.md)：13 種類 48 コマ
- [花冠の狼（flowerWolf）](lagoon/flowerWolf.md)：13 種類 48 コマ
- [月傘のサキュバス（parasolSuccubus）](lagoon/parasolSuccubus.md)：13 種類 48 コマ

## 仲間と、堕ちた仲間

- [僧侶ちゃん（priest）](companions/priest.md)：14 種類 40 コマ
- [魔法使いちゃん（mage）](companions/mage.md)：14 種類 40 コマ
- [武闘家ちゃん（monk）](companions/monk.md)：15 種類 44 コマ
- [ご奉仕メイドちゃん（maidAlly）](companions/maidAlly.md)：10 種類 38 コマ
- [おっぱいギャルちゃん（gyaruAlly）](companions/gyaruAlly.md)：10 種類 38 コマ
- [黒チャイナのおねえさん（chinaAlly）](companions/chinaAlly.md)：10 種類 38 コマ
- [恋人ねこちゃん（loverAlly）](companions/loverAlly.md)：10 種類 38 コマ
- [堕ちた僧侶ちゃん（fallenPriest）](companions/fallenPriest.md)：13 種類 48 コマ
- [堕ちた魔法使いちゃん（fallenMage）](companions/fallenMage.md)：13 種類 48 コマ
- [堕ちた武闘家ちゃん（fallenMonk）](companions/fallenMonk.md)：13 種類 48 コマ

## 主人公・冒険者・行商ちゃん

- [主人公（hero）](cast/hero.md)：11 種類 17 コマ
- [武闘家（npcMartialArtist）](cast/npcMartialArtist.md)：9 種類 14 コマ
- [神官（npcCleric）](cast/npcCleric.md)：9 種類 14 コマ
- [戦士（npcWarrior）](cast/npcWarrior.md)：9 種類 14 コマ
- [盗賊（npcThief）](cast/npcThief.md)：9 種類 14 コマ
- [貴族のお坊ちゃん（npcNoble）](cast/npcNoble.md)：9 種類 14 コマ
- [旅芸人（npcPerformer）](cast/npcPerformer.md)：9 種類 14 コマ
- [重騎士（npcTank）](cast/npcTank.md)：9 種類 14 コマ
- [弓使い（npcArcher）](cast/npcArcher.md)：9 種類 14 コマ
- [学者（npcScholar）](cast/npcScholar.md)：9 種類 14 コマ
- [行商ちゃん（gyousyoumaid）](cast/gyousyoumaid.md)：9 種類 15 コマ

合計 6930 コマ（髪型 2 つの子は、2 つ目は 1 つ目の絵の髪を描き変えるだけ。着がえる子は、髪と服）。
