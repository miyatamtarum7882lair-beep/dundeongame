# マップの見た目（2026-11-29）

`src/ui/mapRealism.js`。どのステージの床・壁にも、うすく重ねて、リアルに見せる。

- **床の質感**：粒・不ぞろいな敷石のすき間・ひび・しみ。地形ごとの色（石・絨毯・草・街・夢）。12 通りを 1 度だけ作り、マスごとに使い分ける（重くならない）。
- **壁ぎわの影**：壁に接した床が、壁の側から暗くなる（上がいちばん濃い）。草原はうすい。
- **明かり**：主人公のまわりが暖かく明るく（たいまつのように、ゆらぐ）、遠くほど暗い。地形ごとの空気の色（ダンジョン 紫・草原 緑・繁華街 桃・寝室 紫桃・大娼館 紅）。
- **ダンジョンの壁**：レンガ 1 つずつの濃淡・ところどころの苔・上のふちの光・足元の影。
- **結界**：囲む結界（粘液の檻・祈りの結界・媚薬の通り道）とハートの檻は、輪の半径 +1（`balance.gimmick.cageRadiusAdd`）。中にいるかは、輪の中心と半径で見る（`combat.insideCage`）。
- **結界の見た目**（`ui/gimmickView.js`）：足元から立ちのぼる、色ガラスのような光の膜（上ほど透ける）。六角の網目・のぼる光の帯・ゆらぐ屈折の筋・足元の光の輪・脈打つハートの紋・のぼる光の粒。叩かれると、ガラスのように放射状に割れる。
- **結界は、女の子は通れる**：止まるのは主人公だけ（ぶつかると叩く）。女の子が膜の上にいると、膜がうすくなり、波紋が立つ（`tools/test-barrier-pass.mjs`）。

## ステージ 3 の壁（`ui/districtWalls.js`）

街区ごとに作り込んだ壁の正面。模様はマスの位置で決まり、となりのマスとつながって見える。

| 街区 | 壁 |
|---|---|
| 噴水の広場 | 切り石・軒の飾り・灯りのともったアーチ窓（カーテン・窓辺の人影・花の箱）・貼り紙・雨だれのしみ |
| 雨の裏通り | 濡れたレンガ・流れ落ちる雨筋・雨どい・ちらつくネオン看板（濡れた壁に映る）・しずくの垂れる室外機 |
| スラム街 | はがれた漆喰とのぞくレンガ・ひび・落書きのハート・板を打ちつけた窓・錆びた配管 |
| 地下のクラブ | 黒いつやの壁板・となりとつながって脈打つネオン管 2 本・震えるスピーカー・ポスター |
| 酒場 | 木目と節のある板壁・梁・ゆらぐ壁のランプ・酒瓶の棚 |
| カジノ | 金のダマスク模様の赤い壁紙・金の縁・はめ板の腰板・燭台 |

- 繁華街の明かりの暗さは、もとが夜なので、うすめ（0.22）。

## 作りこみ（2026-12-08）

ステージ 4 → 3 → 2 → 1 の順に。動かない床は、どれも覚えた絵（`tileSlot`）に描くので、毎フレームは描かない。

| ステージ | ファイル | 足したもの |
|---|---|---|
| 4 夢見の屋敷 | `ui/manor3d.js`・`dungeon/mansionRooms.js`（`mansionFloorDecor`） | 廊下の絨毯（ランナー）・部屋の敷居・大広間と客間の床（大理石・寄木・毛足）と敷物。北の外壁の月明かりの窓（床に青い光）・肖像画・鏡・扉・付け柱・カーテン・化粧台。窓のある壁には燭台を付けない |
| 3 繁華街 | `ui/street3d.js` | 石畳・歩道・ぬかるみ・広場の扇模様と桃色の輪・立体の噴水（二段・水のカーテン・ハート）。屋上（手すり・ネオン・室外機・給水塔・天窓）。雨の裏通りとスラムの、通りに渡したハートの提灯。カジノの卓（フェルト・カード・チップ） |
| 2 草原 | `ui/meadow3d.js` | 木の下の花びら・きのこ・石・綿毛・落ち葉・ハートの花。川（岸の浅瀬・月の映りこみ・睡蓮と桃色の花・泡・葦）。道のへりの草。夜の蛍（桃色と黄緑。主人公のすぐそばは薄く） |
| 1 地下迷宮 | `ui/crypt3d.js` | 壁の飾り 7 種（桃色の旗・燭台の窪み・鎖とリボン・桃色の水晶・閉ざされた扉・花の蔦・ハートの浮き彫り）を手前の面と通路の横の面に。窪み・水晶・扉の下は、ゆらめく光と床の光だまり。大きな平らな部屋に古い絨毯か桃色の魔法陣。壁ぎわの苔・小石・床の灯り・花びら・水たまり・排水の格子・ハートの落書き。浴場の湯に、浮かぶ花びらと蓮の灯籠 |

確かめ：`node work/stageshot.mjs --stage dungeon --terrains stone,prison --views 3`（`--ri 6,5` で部屋の番号、`--deco 10` で水のそば、`--sheet /src/ui/crypt3d.js` で飾りの絵を並べる）。work/ は git に入らない。

## 地下・高い所の見え方の決まり（2026-12-18。ステージ 2 以降でも、そのまま守る）

ステージ 1 の地下（`dungeon/terrainRelief.js` の `UG_KINDS`）と高い塔（空中回廊）で直したこと。新しい地下・高低差を作るときも、この決まりに乗せる。

| 決まり | どこで | 前に起きていたこと |
|---|---|---|
| 地下へ下りる階段の入口は、**高さ 0 の床**だけ（段の上の高さは 0 から下りる） | `carveCellar`・`carveChamber`・`carveTunnel` の入口の条件 | 屋敷の高い床（高さ 1）から高さ 0 の段を掘っていて、下りると上がれなかった |
| 行けるマスは、どれも始まりへ**歩いて戻れる** | `tools/test-stair-return.mjs`（全ステージ） | ―（一方通行の段差を作ったら落ちる） |
| 地下にいるときのマスの選び方は、**視線と高さの平面の交わり**（高い面から順に）。主人公より手前の、土の中として薄く描く段は、足もとより下を押したときだけ | `dungeonView.pickCellarTile` | カメラのすぐ近くの段の四角が画面いっぱいになり、地下室の奥を押しても段が選ばれた |
| 主人公より手前（カメラ側）に描く段・台・壁は、**主人公の姿の所をくり抜く**（ふちはぼかす） | `dungeonView.heroWindowDraw`（`levelsRowPersp` の透かす段・地下の手前の壁） | 手前の段・壁の面が主人公の足や体に重なって見えなくなった |
| 床の上の層に描く大きな物（捧げの泉）は、手前に立つ子の姿をくり抜く | `worldOverlays.drawFountain` | 泉より手前の主人公に、泉が重なって描かれていた |
| 2 段より高い所では、**カメラごと上がる**（高さ − 1 段） | `dungeonView.drawPersp` の `camLiftWant`・`liftK` | 塔の上の主人公が画面の上の端で切れた |
| 高い塔・橋のある部屋には、シャンデリアを吊らない | `chandeliersOf(map, towers)` | 橋より低いシャンデリアの鎖が、橋と主人公の前を貫いていた |

確かめ（work/ は git に入らない）：`node work/stair-try.mjs --kind cellar --terrain stone --dy -1 --seed 9 --n 4 --burst 1`（段を上り下りしながら撮る。`--down 1` で下りる）・`node work/ug-tour.mjs --dy -1`（地下の種類ごとに、段の下・段の途中・奥）・`node work/pick-try.mjs --dy -1`（地下で、画面のどこを押すと、どのマスになるか）。

## ステージ 2（甘い香りの草原）の作りこみ（2026-12-18）

ステージ 1 と同じ決まり（地形ごとの見た目・合う所だけの水たまり・大中小の地下・高い構造と橋）を、外のマップに合わせて作った。

| 地形 | 地上の水たまり | 地下（小／中／大）※大は入口 2 つ | 高い構造 | 光 |
|---|---|---|---|---|
| 草原 meadow | 無し（乾いた野原） | 土のほら穴 burrow／洞窟の泉 caveSpring／地下の小川 creek（木の橋） | 木の上の吊り橋 | ― |
| 森 forest | 小道のぬかるみ | 根のうろ rootHollow／根の洞窟と湧き水 rootCave／根のトンネル rootTunnel（太い根の柱で 2 本の道） | 木の上の吊り橋（よく出る） | 木漏れ月（梢のすき間から） |
| 川辺 riverside | 土手のぬかるみ（多め） | 川辺のほら穴 riverCave／湧き水の洞窟 springCave／地下の川 undercurrent（広い流れと木の橋） | 木の上の吊り橋（ときどき） | ― |
| お花畑 flowerField | 無し | 球根の地下室 bulbCellar（小だけ。たいていは無し） | 無し（平らなまま） | ― |
| ボスの庭 boss | ― | 無し | 無し | ― |

- 地下を掘るのは**木のマスだけ**（川・生け垣・川の橋は掘らない。`terrainRelief.js` の `NOT_ROCK`）。地下の水（`~`）は、かならず四角に（水面の映りこみは四角ぜんたいに描く）
- 森の蔦の帳・ステージ 1 の根の帳（`generate.js` の `hedgeGaps`）は、高さ 0 の所だけ（地下の柱を帳にしない）
- 木の上の吊り橋（`terrainRelief.js` の `canopyBridge`）：同じ行の木のマス 3〜12 の両はしの空き地に、岩の塔（高さ 6）と段。橋の下は木なので地面の道はふさがない（塔と段で、地面の道がとぎれないことも確かめる）。出る確率は `B.relief.structures.canopyBridge`。絵は `span3d.js` の `suspension`（橋脚の無い板の吊り橋・垂れる蔦と桃色の花）。`spanAt` は、草原の高さ 5 以上の橋のとなりの木を、低い側に数える
- 見た目（`dungeonRealism.js` の `MEADOW_LOOKS`）：外なので鏡は無い。水たまりには、壁・燭台のかわりに夜空・星・月の照りと、奥の木の影が映る（`outdoorReflect`）。まわりは泥のぬかるみ（`mud`）。地下の光は、格子ではなく根のすき間から
- 土と岩の絵（`ui/meadowCave.js`）：地下の壁・窪地の内がわ（`drawPitPersp` の `wallArt`）、高台・塔の面（`earthFaceArt`）、地下の床（`drawCaveFloor`）、地下の柱（`dungeonView.cavePillar2D`）。地形ごとに色・根の多さ・ぬれた筋（川辺）・球根（お花畑）
- 地下にいるあいだは、地上の木・生け垣・草むら・景色・蛍を消す（`meadowRowPersp` の `up`）
- テスト：`tools/test-meadow-realism.mjs`（地形ごとの地下・水たまり・吊り橋・行けるか）。`tools/test-stair-return.mjs` に草原も
- 確かめ：`node work/map-shot.mjs --stage meadow --terrain forest --want sky --only sky,skyTop,shaft,under`・`node work/ug-tour.mjs --stage meadow --list meadow:caveSpring,forest:rootCave`

## ステージ 3（淫魔の繁華街）の作りこみ（2026-12-18）

ステージ 1・2 と同じ決まりを、街区に合わせて作った。地下の入口は、部屋のふちのほか、**通りに面した建物の壁**からも掘れる（`UG.street`。せまい路地の多い街区でも地下が入る）。

| 街区 | 地上の水たまり | 地下（小／中／大）※大は入口 2 つ | 高い構造 | 鏡・その他 |
|---|---|---|---|---|
| 広場 plaza | 雨あがりの水たまり（少し） | 泉の地下室 fountainVault／揚水の間 pumpHall／地下の水道 aqueduct | 屋根の上の渡り橋・空中回廊（よく出る） | 街灯の暖かい灯り |
| クラブ club | 無し | VIP ルーム vipRoom／檻の舞台 cageStage（鉄格子の檻）／裏の通路 backTunnel（柱の列） | 無し | 鏡（多め）・ピンクのネオンの灯り |
| 雨の路地 rain | **水たまりのマス（PUDDLE）だけ** | 排水の縦穴 drainPit／雨水の貯留槽 stormTank（細い柱の格子）／地下の雨水路 stormDrain | 屋根の上の鉄の渡り橋（steel） | 濡れた路面に、ネオンの縦のにじみ・建物の影・紫の夜空（`cityReflect`） |
| 酒場 tavern | こぼれた酒の琥珀色の水たまり | 酒蔵 aleVault／ワインセラー wineCellar（大は無し） | 中二階・屋根裏（`terrainMul`） | バーの鏡・樽（地下は `B` マス＝樽の壁） |
| スラム slum | 路地の泥の水たまり（`streetPuddle`） | **無し** | 無し | ― |
| カジノの館 casino | ― | 無し | 無し | 鏡 |

- 掘らない物（`terrainRelief.js` の `notRock`）：屋台・噴水・ソファ・カウンター・テーブル・樽・がれき・がらくた・小屋の壁・鉄格子。家具の上は掘らない
- 地下の灯り（`dungeonRealism.js` の `underLampSpots`・`underLampLights`、`dungeonView.underLampsRow`）：北に壁のある通路に、3 マスおきに腕木と小さなランタン。街区は地下にいるあいだだけ、主人公のまわりの丸い灯りではなく灯りの地図（`drawLightMap`）で照らす
- 地下の樽（`dungeonView.js` の `drawCellarBarrels`）：たが・ふた・呑み口。3 つにひとつ、ピンクのハートの焼き印
- 地下にいるあいだは、屋根・渡り橋・雨の重ね絵を描かない
- **土の切り口**（`dungeonView.cellarCapRow`。全ステージ）：地下にいるとき、地下の北がわ（8 行ぶん）の地上のマスを、高さ 0 の暗い土の面でふさぐ。階段の両わきや壁のすき間から地上が透けて見えるのを隠し、奥の地下が見やすくなる。**主人公より手前（南）の行はふさがない**（カメラの目の前の面が画面いっぱいになる）。地下のふちには、ステージの色の細い線
- 手前の行の、透かす段の幽霊の階段は薄く（0.12）。地下に下りた泉は、手前の子をくり抜く範囲を広く（`drawFountain` の `sunk`）
- ミニマップ（`ui/minimap.js`）：地下への入口に、暗い丸と水色の下向きの三角（`underEntrances`・`drawUnderMarks`）。高い所の橋・吊り橋（`map.skyBridges`）は木の色の帯と縄の線。段・梯子・地下・高い所の色を分けた
- テスト：`tools/test-district-realism.mjs`（街区ごとの地下の有無・水たまり・鏡・高い橋・行けるか・家具を掘らない）。`tools/test-stair-return.mjs` に繁華街も
- 確かめ：`node work/map-shot.mjs --stage district --terrain rain --want sky --only skyOn,skyFar`・`node work/map-shot.mjs --stage district --terrain tavern --want aleVault --only uf`

## ステージ 4（夢見の屋敷）の作りこみ（2026-12-18）

屋敷は、街区・地形ではなく「部屋の種類の階」（階段で選ぶ 15 種）ごとに決めた。1 階（玄関）は `hall`、最後の階（主の間）は `throne`（`map.mansionLook`）。
大浴場・書庫は、ステージ 1 と名前が同じなので、地下と構造の表は別にした（`B.relief.underground.mansion`・`B.relief.structures.terrainMul.mansion`）。

| 階 | 地上の水たまり | 地下（小／中／大）※大は入口 2 つ | 高い構造 | 鏡・光 |
|---|---|---|---|---|
| 大浴場 bath | ぬれたタイル（どの部屋も） | 湯沸かしの釜場 boilerRoom／源泉の湯殿 sourceSpring／地下の湯の樋 hotConduit（朱塗りの橋） | 低いまま | 姿見・湯気の中の光 |
| 狐の社 shrine | 石畳の水たまり（夜空が映る） | 狐の巣穴 foxDen／地下の祠 underShrine／稲荷の地下参道 foxPassage（柱の列） | ― | ― |
| 魔女の研究室 lab | こぼれた薬（紫） | 薬の貯蔵庫 potionStore（樽）／地下の錬金室 alchemyVault（薬の水槽）。大は無し | 梯子のロフト | 魔法の鏡 |
| 書庫 library | 無し | 地下書庫 archive／封印書庫 sealed／書架の回廊 stacks | 書架の塔と木の渡り橋（よく出る） | 金色のほこりの光 |
| 庭園 garden | 水やりのあと（夜空が映る） | 庭のグロット grottoFolly／地下の貯水槽 gardenCistern／地下の用水路 gardenCanal | 低いまま | ― |
| 温室 greenhouse | 水やりのあと | 球根の地下室 bulbCellar（小だけ） | 低いまま | ガラス屋根からの月の光 |
| 舞踏室 ballroom | 無し | 夜会の酒蔵 wineCellar（小だけ） | 見物の回廊（中二階・大階段） | 鏡の間（鏡が多い） |
| 音楽室 music | 無し | 無し | ― | 鏡・月の光 |
| 礼拝堂 chapel | 無し | 納骨堂 crypt／地下墓所 ossuary／カタコンベ catacomb | 聖歌隊席（中二階） | ステンドグラスの色の光（柱ごとに色・床に色ガラスの模様） |
| お仕置き部屋 punish | したたる水 | 地下牢 cellar／地下の独房 cellblock／排水路 sewer | ― | 鉄格子の高窓の光 |
| 厨房 kitchen | 流しの水 | 食料庫 pantry（樽）／酒蔵 wineCellar／井戸の地下水路 wellStream | ― | ― |
| 洗濯場 laundry | 石けん水（泡のつぶ） | 地下の洗い場 washPit／浸け置きの水槽 soakTank／排水路 laundryDrain | ― | 湯気の中の光 |
| 肖像画の回廊 portrait | 無し | 隠し通路 secretPassage（大だけ） | 渡り廊下・空中回廊 | 肖像画のあいだの鏡・月の光 |
| 時計塔 clock | 無し | 歯車の地下 gearPit（小だけ） | 渡り廊下・梯子のロフト（鉄の橋） | 文字盤からの光 |
| 大食堂 dining | こぼれたワイン（赤） | 酒蔵 wineCellar／樽の貯蔵庫 aleVault | ― | 鏡 |
| 主の間 throne | ― | 無し | ― | 何本もの光の柱・鏡 |

- 掘らない壁（`terrainRelief.js` の `STRICT_ROCK`）：屋敷では、飾りのある壁（棚・肖像画・大釜・社 など）はどれも掘らない
- パンストのお姉さんの階：`forceCellar`（0.4）の割合で、これまでどおり牢のある地下室。ほかは、その階らしい地下（無し・入らないときは牢の地下室）。番人として地下で待つのは、牢のある地下だけ（`exploration.placeCellarKeeper`）
- 地下の見た目：床は石の床（部屋の床の絵ではなく。`dungeonView` の床と段の絵）、地下のまわりの壁は石の壁（壁紙ではなく）。樽・本棚・水面・地下の橋・吊り灯（`lamp`）は、ステージ 3 と同じしくみ
- 鏡は、部屋の奥の壁に。高窓（`map.mansionWindows`）には掛けない
- 橋の形（`MANSION_SPAN`）：書庫は木・時計塔は鉄・社と大浴場は朱塗り・庭は石・ほかは大理石
- テスト：`tools/test-mansion-realism.mjs`（階ごとの地下の種類・水たまり・鏡・高い橋・行けるか・置き物を掘らない・ステンドグラスの光）
- 確かめ：`node work/map-shot.mjs --stage mansion --terrain chapel --floor 3 --only shaft`・`node work/map-shot.mjs --stage mansion --terrain kitchen --floor 3 --want wineCellar --only uf,underA`（特別な階は引き直す）

## ステージ 5（淫魔城）の作りこみ（2026-12-18）

城は、10 枚のマップ（`data/brothelFloors.js` の id）ごとに決めた（`map.castleLook`）。地下は、地面の上にある城門前・使用人の区画だけ（上の階層の下は下の階なので、地下は無い）。
地下と構造の表は、ステージ 1 と名前がぶつからないように別にした（`B.relief.underground.brothel`・`B.relief.structures.terrainMul.brothel`）。

| マップ | 水たまり | 地下（小／中／大）※大は入口 2 つ | 高い構造 | 鏡・光 |
|---|---|---|---|---|
| 城門前 gate | 雨上がりの庭（夜空が映る） | 堀の水門室 moatGate／城外の地下牢 outerCells／城の下の地下水路 moatTunnel | 塔の上の空中回廊（高さ 6・薔薇色のアーチ橋） | ― |
| 使用人の区画 servants | 洗い場の水 | 使用人の食料庫 servantsStore（樽）／城の地下の洗い場 castleWash（水槽と柱）／下水道 sewer | ― | 湯気の中の光 |
| 学び舎 academy | 無し | 無し | ― | 高窓の月の光・ほこり |
| 大広間 greatHall | こぼれた葡萄酒 | 無し | ― | 高窓の光 |
| 楽士の桟敷 gallery | 無し | 無し | ― | 舞台の色の光（金・桃・薄紫） |
| 搾精場 milkery | こぼれた経験値の雫（桃色にほのかに光る） | 無し | ― | 格子窓の光 |
| 見下ろしの桟敷 overlook | 無し | 無し | ― | お香の靄の中の桃色の光 |
| 寝室の回廊 corridor | 無し | 無し | ― | 少しだけ |
| 魔鏡の吹き抜け mirrorHall | 無し | 無し | ― | 薄紫と桃色の光・魔鏡 |
| 城の主の間 throne | 無し | 無し（パンストのお姉さんの牢の地下室は別） | ― | 何本もの光の柱 |

- 鏡：作りこみの鏡は足さない。城の魔鏡（`DECO.MIRROR`。技が跳ね返る壁）に、前に立つキャラが映る（`dungeonRealism.reflectMirrorUnits`。`brothel3d.drawBrothelWallPersp` の `reflect`）。地下にいるあいだは映さない
- 掘らない壁（`STRICT_ROCK`）：城でも、飾りのある壁は掘らない。城門前の生け垣のすき間は、地下の壁にはしない（`hedgeGaps` に高さを渡す）
- 地下の水槽・水門のまわりは空ける（柱は手前だけ）。はしが削れても、奥の床へ回れる
- 地下の見た目：床は石の床、水面は床の絵（城の水の置き物ではなく）、樽は地下の高さに（`dungeonView` の壁の 2D の絵）
- 捧げの泉のくり抜き：その子の足もとで 1 マスが画面で何ピクセルかで、窓の大きさを測る（地下の主人公で窓が大きくなりすぎて、泉が縦に切れていた）
- テスト：`tools/test-castle-realism.mjs`（マップごとの見た目・地下の種類・行けるか・置き物を掘らない・水たまり・高い橋・光）
- 確かめ：`node work/map-shot.mjs --stage brothel --floor 9 --only cmirror`（魔鏡に映る）・`node work/map-shot.mjs --stage brothel --floor 1 --want moatGate --only under`（階の番号＝マップの順）
