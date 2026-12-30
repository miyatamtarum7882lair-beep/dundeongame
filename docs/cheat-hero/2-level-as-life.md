# 仕事 2：HP と鍛錬をなくす・Lv9999 から始める

全体は [README.md](README.md)。

**やること**：主人公の HP をなくし、レベルを体力の代わりにする。いつも Lv9999 で始める。鍛錬を取り除く。

## 負けの条件

いま、負けには 2 つの道がある。**残すのは 2 つめだけ。**

| 道 | 場所 | どうする |
|---|---|---|
| 絶頂で HP が 0 になる | `src/battle/combat.js` の絶頂の受け口（`getHp`・`loseHp`・`hpLossFor`・`onDefeat`）→ `src/battle/combatDefeat.js` の `defeatByClimax` | なくす |
| 経験値を吸い尽くされる（Lv1・経験値 0） | `combatDefeat.js` の `exhaustDefeat` | 残す |

気をつけること：

- 絶頂の最中に Lv1 になったとき、`exhaustDefeat` が必ず呼ばれるか。前は、同じ絶頂で HP が先に 0 になっていた回がある。絶頂の演出を最後まで見せてから、負けに入る。
- `defeatByClimax` がしていた片づけ（ひとりの場面を閉じる・拘束を解く・「あきらめさせた」の伸び）が、`exhaustDefeat` の側でも行われるか。

## HP を外す所

**`maxHp` は、女の子・仲間の HP でもある。まとめて置きかえない。** 主人公の分だけを外す。

- 戦闘：`src/battle/climax/flow.js`（`fallClimaxHpLoss`・`rareEndureLoss`・余韻の回復）・`combat.js`（僧侶の回復・ターンごとの回復）・`economy.js`（`applyBaseStats`）・`expDrain.js`・`enemy/stageHits.js`・`combatHero.js`（レベルアップ）・`combatGiveUp.js`・`combatHunt.js`・`combatLewdAllyTech.js`・`combatFloor.js`・`girls/bustOnee.js`・`girls/thighBunny.js`・`girls/summon/index.js`
- 画面：`src/ui/heroStatus.js`・`src/ui/hud/heroBars.js`・`src/ui/hudBarFx.js`
- ほか：`src/dungeon/explore/haven.js`・`src/app/camp.js`・`src/app/loop.js`・`src/app/recollection.js`・`src/core/debugTools.js`
- 道具：`tools/simulate.mjs`・`tools/sim/watch.mjs`（主人公の HP の見張りを、魔力の見張りに）

HP に効いていたものの行き先（仮）：

| もの | これから |
|---|---|
| 僧侶ちゃんの回復・余韻のあとの回復・深い階の贈り物 | 我慢の回復 |
| ウェブの「体力の器 I・II」・拠点の強化 `maxHp` | 「魔力の器 I・II」（最大値 +15・+30） |
| 「折れない心」の HP の分 | 魔力の最大値 +50 |
| レアスキル「不屈」（1 度だけ HP 1 でこらえる） | 1 度だけ、Lv1 になる直前で吸い尽くしが止まる |
| 堕ち度・とろけ肌で増える HP の減り | なくす（吸われる経験値の側は、いまのまま） |
| レリックの `climaxHpMul`（絶頂で減る HP） | 絶頂のときに失う魔力や、我慢の戻り方など、別の効き目に。候補を 2 つ見せて、利用者に選んでもらう |

## レベル

- 冒険の始めは、いつも Lv9999。`B.heroDream`（1000 から始まり、1 段 +100）と、強化「勇者の力の解放」（`heroPower`・90 段）は使わない。`src/battle/heroBonus.js` の `heroStartLevel` が、`B.battle.heroLevelMax` を返すだけになる。
- 「勇者の力の解放」の段を吸うしくみ（`src/battle/economy.js` の `heroPowerDrained`）も外す。始めのレベルの上限は下がらない。
- 吸われたまま持ち帰るしくみ（`heroReturnLevel`・`heroCarryLevel`）と、僧侶ちゃん・レベルもどし薬は残す。
- 倒して上がる経験値は残す。吸われたあとの取り返しになる。Lv9999 のときは何も起きないので、数字も出さない。
- 吸われる量の数は、いまのまま。Lv9999 の必要経験値の合計は約 20 億で、画面の数字が長くなる。省いた書き方があるかを、管のまわり・結果・図鑑で確かめる。
- レベルが体力なので、レベルの表示をいちばん目立たせる。残りの割合が分かる輪か帯を、レベルのオーブの目盛りに出す（`src/ui/levelHud.js`）。

## 鍛錬をなくす

- 消す：`src/battle/heroTrain.js`・`src/ui/heroTrainView.js`・`B.heroTrain`・武闘家ちゃんの稽古（`src/ui/companionView.js` の `MONK_COURSES`）・拠点の鍛錬の柱・設定とデバッグの項目。
- 使っている所：`src/battle/` の `combatBind`・`combatHarvest`・`combatHero`・`combatWeakness`・`defense`・`economy`・`heroBonus`・`baseTodo`・`spill/pieces`、`src/ui/` の `baseActions`・`baseDock`・`baseFixtures3d`・`basePropsView`・`campBoardView`・`heroStatsHud`・`titleDebugPanel`、`src/data/guide.js`、`tools/ui-tour.mjs`。
- 鍛えた値を元にする、奪い・こぼれの種類 `mpMax`（我慢の最大値）と `guard`（部位への抵抗）、`combatHarvest.js` の `TRAIN_KINDS`（攻撃力・会心・防御力・振りほどく力）も外す。技の表に残る `stat: 'mpMax'`・`stat: 'guard'`（`src/data/girlEscalation.js`）と、好み（`systems.js` の `taste`）は `mana` に置きかえる。
- 会心率・会心倍率・振りほどく力は、いまの「何も鍛えていないとき」の値で止める。
- 柱の跡には、何も置かない。

## 古いセーブ

レベルは 9999 に。`heroTrain`・`heroPowerDrained`・`heroPower` は捨てる。冒険の途中の控えは、HP を捨てて、そのときのレベルのまま続ける。

## 直す書類

[../limit.md](../limit.md)・[../defense.md](../defense.md)（鍛錬の行）・[../base-camp.md](../base-camp.md)・[../spill.md](../spill.md)・[../harvest.md](../harvest.md)・`AGENTS.md` の「HP が減るのは絶頂のときだけ」。

## 終わりの目安

- `tools/test-level-life.mjs`：何度果てても、レベルが残っていれば負けない・Lv1 で経験値 0 なら負ける・負けの演出と結果が最後まで流れる・次の冒険が Lv9999（持ち帰りがあれば、その値）で始まる。
- `tools/test-hero-train.mjs` は消す。`test-defense`・`test-harvest`・`test-sole-spill`・`test-summon-girls`・`test-base-map`・`test-base-actions` は、鍛錬の所だけ直す。
- 画面に、主人公の HP がどこにも出ない（女の子と仲間の HP は残る）。
