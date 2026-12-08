# 育てて、狩る（2026-12-08）

参考資.txt（ママのミルク）・シチュエーション.txt（弱そうなサキュバスを追いかけたら罠）から、女の子目線の 2 つのしくみ。

- コード：`src/battle/combatMilk.js`（`milkMethods`）・`src/battle/combatBait.js`（`baitMethods`）
- 台詞・役の子：`src/data/milkBait.js`
- 数値（仮）：`src/data/balance/battle.js` の `milkGift`・`bait`
- 選択肢：`milkAsk`（`src/data/stage2Girls.js` に `eventOnly` で登録。中身は `combatChoice.js`）
- 呼ばれる所：`combatHunt.js` の `huntFloorStart`（においが薄れる）・`huntFloorLate`（囮を決める）・`huntTurn`（ミルク・囮）・`huntQuiet`（囮は撃たない）、`exploration.actEnemy`（囮の動き・隠れ役は動かない）、`exploration.applyHiding`（隠れ役は見えない）
- テスト：`tools/test-milk-bait.mjs`

## ママのミルク

| 段 | 中身 |
|---|---|
| 差し出す | 我慢が最大の `mpAt` 以下のとき、`range` マス以内のママ（`MILK_GIVERS`：各ステージのお姉さん・ママ）が `chance` で「ミルク、のむ？」。1 人 `cooldown` ターンに 1 回、1 つの階で `perFloor` 回まで |
| のむ | 我慢 +最大の `heal`。「ママのにおい」+1（`maxScent` まで）。自分から甘えた：堕ち度 `fall` |
| 断る | 何も起きない |
| 答えない | のまされる（堕ち度は上がらない） |
| においがある | `missRange` マス以内にママがいないと、毎ターン 我慢 −最大の `missMp` × におい（恋しさ。吸われはしない）。ほかの子がときどきからかう |
| 満ちる | ママたちが迎えに来る。隣に来られると収穫：拘束（吸われる量 ×`harvestDrainMul`）。においは消える |
| 階を移る | においが `decayPerFloor` 薄れる |

- 予約は無し。もらえるのは我慢だけ（レベルは増えない）
- においは状態の欄（「ママのにおい ×n」）。名札には出さない
- 役目のある子（檻・座っている・見張り・お腹を空かせた子 など）・エリート・ボスは、くれない

## 弱そうな子

| 段 | 中身 |
|---|---|
| 階の始め | `chance` で、小さな子（`BAIT_GIRLS`）ひとりが囮になる。名札のレベルはうそ（`fakeLevel`）、HP ×`hpMul`（本当に弱い）。巣（勇者から歩いて `nestMin`〜`nestMax`、見えない所）のまわりに `crew` 人が隠れる |
| 見つける | `spotRange` 以内で見えると、怯えて逃げる。襲わない・撃たない。勇者が `waitRange` より離れると、ふり返って待つ |
| 巣まで追う | 巣から `springRange` 以内に来るか、巣で追いつめると正体：名札のレベルが本当に戻る（「Lv3 …… Lv58」）、仲間が `lungeSteps` 歩飛び出す、ママに教わったレベルドレイン（`drainLevels` 段ぶん）。隣の仲間は次の番に抱きつく |
| 巣の手前で倒す | 罠は空振り。隠れていた子は、ふつうに出てくる |
| 追わない | 見つからないまま `ttl` ターンで諦める |

- 名札の文字は増やさない（レベルの数字がうそになるだけ）。見つけたときのログ・調べる画面も、うそのレベル
- 囮・隠れ役は、ほかのしくみ（偽の SOS・企み・お腹を空かせた子・降参のふり・身を委ねる）に使われない
- 狩人が狩られる夜（`huntedNight`）には出ない
