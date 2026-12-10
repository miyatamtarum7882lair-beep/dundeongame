# 敵キャラの再配置（2026-12-10）

ステージの内容（場所・セリフの舞台）に合わせて、出現ステージを変えた。強さと組み合わせは考えていない（数値はすべて仮）。

## しくみ

- `src/data/enemies.js` の `RESTAGE` で `stage` を上書きする。元のステージは `homeStage` に残る（テストの「設計の組」はこちらを見る）。
- ユニークはいったん撤廃。`UNIQUE_ON = false` で `unique` を外し、元ユニークは `wasUnique` で分かる。コード（出現率・HP・吸い取り・通知・金のオーラ）は残してあるので、`UNIQUE_ON = true` に戻せば元どおりになる。
- ステージ5から移った子は、ステージ5の「生まれつきの強さ」を持ったまま。強さを考えないという前提なので、そのままにしてある。

## 移したキャラ

| 移動先 | キャラ | 理由 |
|---|---|---|
| 1 ダンジョン | collarImp, lickOnee, dropoutMage, twinAngel, twinDevil | 牢・浴場・書庫の内容に合う |
| 2 草原 | scentBunny, hushCat, milkMama, tamer, bellGirl | 花畑・森・牧場・野の内容に合う |
| 3 繁華街 | rainOnee, crowdOnee, pirate | セリフの舞台が雨・満員電車・港と酒場 |
| 4 屋敷 | jitoMaid, nekoMaid | メイド |
| 5 城 | shrinkWitch | 城の学院（教室） |

人数：ステージ1が14、2が14、3が15、4が16、5が15。

## 地形ごとの出やすさ（`src/data/terrainCast.js`）

| ステージ | 地形 | 出やすい子（倍率） |
|---|---|---|
| ダンジョン | 牢 | collarImp 3, thiefChan 1.5 |
| | 浴場 | lickOnee 3, sweetOnee 1.5 |
| | 書庫 | dropoutMage 3, twinAngel 2.5, twinDevil 2.5 |
| 草原 | 草原 | tamer 2.5, milkMama 2, bellGirl 2 |
| | 森 | hushCat 3 |
| | 川辺 | milkMama 2, bellGirl 1.5 |
| | 花畑 | scentBunny 3 |
| 繁華街 | 雨 | rainOnee 3 |
| | クラブ | crowdOnee 3 |
| | 広場 | crowdOnee 2 |
| | 酒場 | pirate 3 |
| | 裏通り | pirate 2 |

## ゲスト（よそのステージから来る子）

- ダンジョン：traineeSuccubus, soleImp, nekoMaid, crestGal（firstPractice）
- 草原：peachGal, plumpGal, clingBunny, collarImp（meadowNap, collarHandover）
- 繁華街：fallenDancer, sexyBunny, hipOnee, latexDoll, bellGirl（streetBell）
- 娼館：変更なし
- メンバーが同じステージにそろった組み合わせ（maidTraining, collarDelivery, pastureMilk, grassSecret, pocketPlead, lastTrain, shrinkLesson, banquetDance）は、ゲスト扱いをやめて通常の組み合わせにした。

## 屋敷（`mansionRooms.js`）

- jitoMaid は広間・客間・書庫・時計室、nekoMaid は食堂・厨房・洗濯場・寮に住む。
- 屋敷を出た milkMama・tamer は、浴場・温室・客間・庭などのゲストにした。
- maidTraining は広間と寮の組み合わせにした。

## 城（`castleCast.js`・`castleRooms.js`）

- 部屋のお気に入りは、ステージ5の子だけにした。shrinkWitch は学院の教室にいる。
- 今まで住む場所のなかった dragonMiko・clawFiend を、大広間・搾乳場・見晴らし台・鏡の間に住ませた。
- 城を出た子（ステージ1〜3へ移った子）は、場所に合うマップのゲストにした（例：学院に dropoutMage、搾乳場に tamer・milkMama）。

## そのほか

- 仲間を呼ぶ手（combatPlot）は、同じステージの子に加えて、元のステージが同じ子も呼べる。
- 屋敷の僧侶の「女主人」に veilDancer を加えた（tamer が屋敷を出たため）。
