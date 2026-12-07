# 組み合わせの企み（2026-12-07）

組み合わせ技が「強い技がたまに出るだけ」にならないように、組の子が**相談して、主人公を窮地に追いこむ**しくみ。

- コード：`src/battle/combatPlot.js`（Combat のメソッド群 `plotMethods`）
- 台詞・組ごとの企み：`src/data/comboSchemes.js`
- 数値（仮）：`src/data/balance/battle.js` の `girlCombo.scheme`
- テスト：`tools/test-combo-plots.mjs`
- シミュレーションの集計：`tools/simulate.mjs` の最後に「組み合わせの企み」の行が出る

既存の `src/battle/combatScheme.js`（敵の意地悪な作戦：こぼれのとどめ・濃さを育てる）とは別のもの。

## A 合流

| しくみ | 中身 | 崩しかた |
|---|---|---|
| 呼び寄せ | 主人公を見つけた子が、遠くの相方（この階にいなければ、同じステージの子）を呼ぶ。`callTurns` 番呼び続けたあと、相方がそばに駆けつけて、そのまま相談に入る | 呼んでいるあいだに、その子を叩く |
| 相談 | 組の子が `planRange` マス以内にそろうと、ひそひそ相談して企みを立てる。頭上の札は「企み・◯◯（あと N）」。予告は `planTurns` ターン | 予告のあいだに、組の子を `breakHits` 回叩く |

- 1 人の子が呼ぶか決めるのは 1 回だけ。同じ組の企みは、その階で 1 回だけ
- 企みが終わると、`cooldownTurns` ターンは次の企みを立てない
- 動きだしたら、組の子は 1 番に `rushSteps` 歩、駆け寄る

## B 窮地

| 企み | 中身 |
|---|---|
| 組み合わせ技（strike） | 組の誰かが隣に来たら、ほかの子もすべりこんで、組み合わせ技 |
| 行き止まりへ（deadEnd） | 先導の子がまっすぐ詰め寄り、もう一人が開けた側へ回りこんで押す。壁ぎわに追いこまれる（空いた床が `freeMax` 以下）か、二人に挟まれると、組み合わせ技 ×`boost`。追いこめなくても、最後の番で隣にいれば、ふつうの組み合わせ技 |
| 転ばせて、座る（trip） | 足の子が足を払う → 主人公は `downTurns` ターン歩けない（隣の子を叩くことはできる）→ 尻の子が駆け寄って上に座る（拘束。吸われる速さ ×`drainMul`）。**仲間は起こしてくれない**。座られる前に起き上がれば終わり |
| ハートの檻（cage） | 3 人組が主人公を半径 `r` の輪で囲み、残りの輪を結界でふさぐ。中にいるあいだ、毎ターン我慢を吸われる。**3 人の誰か 1 人を倒すまで消えない**（`turns` で消える安全弁つき。結界の耐久は `hp`） |

### 見せ方（2026-12-07）

動き方は 6 つ（strike / deadEnd / trip / cage / show / bell）。それぞれに、札と台詞だけを変えた「見せ方」がある（`SCHEMES` の `base` が動き方）。

| 見せ方 | 動き方 | どこで |
|---|---|---|
| お部屋に閉じこめ（room） | 檻（二人でも） | 屋敷（ステージ 4）の組 |
| 踊り場へ追いこみ（stairs） | 行き止まり | 淫魔城（ステージ 5）の組 |
| 転ばせて、のしかかる（tripBust） | 転ばせ | 足の子と胸の子の組 |
| 転ばせて、くちづけ（tripMouth） | 転ばせ | 足の子と口の子の組 |
| 目の前で、見せつけ（showOff） | 見せつけ | 胸の子と口の子の組 |

組ごとに決まった企み（`SCHEME_OF`）：

| 企み | 組 |
|---|---|
| 転ばせ | `tripSit` |
| 転ばせて、のしかかる | `throneFootrest`・`maidTraining` |
| 転ばせて、くちづけ | `grassSecret` |
| 行き止まり | `deadEndHips`・`walkiesPaw`・`stockingStomp` |
| 踊り場へ追いこみ | `bellRush`・`collarHandover` |
| 檻 | `heartNet`・`bustSea`・`hipWall` |
| お部屋に閉じこめ | `wetThighCage`・`dollhouse` |
| 見せつけ | `watchedCling`・`judgeRecord` |
| 目の前で、見せつけ | `crestTongue`・`scoredKisses`・`sleepEar` |
| 催眠の鐘 | `hypnoBell` |

それ以外の組は、状況で選ぶ（上から順に）：

1. 3 人組 → 檻
2. 足の子の組 → 転ばせ。尻の子が相方なら必ず、ほかの部位なら `tripChance`。見せ方は相方の部位で変わる
3. 近くに冒険者・仲間 → 見せつけ（胸と口の組は「目の前で」）
4. 屋敷・城の子 → `stageChance` で、お部屋に閉じこめ／踊り場へ追いこみ
5. AI が herd / pincer → 行き止まり
6. どれでもなければ → 組み合わせ技

「盗んで、使う」の企みは、作らない（2026-12-07）。

## C 見せつけ

| 企み | 中身 |
|---|---|
| 見せつけ（show） | 冒険者を吸える子が、近く（`range` マス以内）の冒険者・仲間を捕まえる。もう一人が主人公を押さえる（拘束）。拘束のあいだ、`leakSec` 秒ごとに、主人公の経験値が、冒険者を責める子へ流れる。捕まった子は ×`drainMul` で吸われる。むちむちギャルは冒険者を吸わないので、押さえる側。狙う子がいなくなった・半分の番が過ぎても捕まえられないときは、組み合わせ技に切りかえる |
| 催眠の鐘（bell） | `hypnoBell` の組。鐘を鳴らすと、この階の仲間が `turns` 番、敵に回る（主人公の隣で我慢を吸う）。我に返ると、仲間の穢れ +`kegare` |
| 組の二人で、同じ子を | 冒険者・仲間を組の二人が吸っていると、吸われる速さ ×`npcPair.mul` |

## つなぎ目

| どこから呼ばれる | 呼ぶもの |
|---|---|
| `exploration.actEnemy` | `schemeAct`（企みの子の番） |
| `exploration.doMove` | `schemeMoveCheck`（倒れていて歩けない） |
| `combatGirlCombo.comboTurn` | `schemeTurn`（主人公のターンの終わり）・`schemeTags`（頭上の札） |
| `combatCombo.comboAttack` | `boost` / `boostTag`（行き止まり） |
| `combatGimmick` | 結界の `owners`（誰か 1 人が倒れたら消える） |
| `combatCompanion.companionTurn` | `companionHypnoTurn`（催眠の鐘） |
| `combatCompanion.companionDrainMul`・`combatAdventurer.adventurerUpdate` | 見せつけ・組の二人 の速さ、`schemeShowTick` |
