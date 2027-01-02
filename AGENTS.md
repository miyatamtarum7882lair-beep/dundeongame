# M_dangeon：AI が作業を始めるときの決まり

Codex・Claude Code・Muse など、このリポジトリで作業する AI の共通の決まり。詳しい中身はリンク先に置き、ここは短く保つ（Codex が読む上限は 32 KiB）。

## 何のゲームか

主人公を後ろから見る疑似 3D で、マス目を歩くターン制のダンジョンゲーム。JavaScript（ES Modules）・Vite・Electron。Python は使わない。
登場人物は全員成人。露骨な性的表現は入れず、せりふも画面の文も言いかえる。

## 読む順番

1. この `AGENTS.md`
2. [AI_HANDOFF_CURRENT.md](AI_HANDOFF_CURRENT.md)：いまの方針と、新しい作業ログ（古いログは `docs/handoff/`）
3. [docs/README.md](docs/README.md)：設計メモの目次。触る分野のメモだけ読む
4. `src/` の実コード。書類と食い違ったら、実コードが正しい

二人以上で同時に進めるときは [docs/teamwork.md](docs/teamwork.md)。

## 土台の決まり（チート勇者。2026-12-31 に 7 つの仕事が全部入った）

- **Lv9999・勇者のウェブ全部開放で始まり、レベルが体力の代わり。** 主人公の HP・鍛錬・スキルの待ち時間は無い。スキルは**魔力**で使う（コードの `hero.mp` は我慢、`hero.mana` が魔力）。
- 女の子は敵だけ。連れて歩けるのは冒険者の仲間 3 人（僧侶・魔法使い・武闘家）。
- 数字はどれも仮（難しさは、あとで、まとめて合わせる）。
- 利用者の決定と、仕事ごとの中身：[docs/cheat-hero/README.md](docs/cheat-hero/README.md)

## 命令

| したいこと | 命令 |
|---|---|
| 動かす | `npm run dev`（5173 は利用者が使っていることがある。別に開くなら `npx vite --port 5174`） |
| 途中の確かめ | `npm run check:quick`（変えたファイルに関係するテストだけ） |
| 終わりの確かめ | `npm run check`（名前・文字・テスト全部・ビルド・実際の起動） |
| テストを選んで流す | `npm run test:logic -- --only click,camp`・種を決める `--seed 42` |
| バランス | `npm run difficulty`・`npm run sim` |
| 見た目を直す前と比べる | `npm run proof`（[docs/proof.md](docs/proof.md)） |

ブラウザを使う確かめが、サンドボックスで動かないときは、飛ばしてよい。**何を確かめていないかを、必ず報告する。**

## してはいけないこと

- **コミット・プッシュ・main への取り込み・exe の作り直しは、利用者に頼まれたときだけ。**
- **`git add -A`・`git add .` を使わない。** ルートには、公開してはいけない資料（参考の文章・画像・音声・動画）が大量にある。`git add -u` と、自分が作ったファイルの名前だけ。
- **`git clean`・`git checkout .`・`git reset --hard`・`git stash` を使わない。** ほかの担当の、まだコミットしていない変更が消える。
- 自分が書いていない変更を、戻さない・整えない。ぶつかったら、残したまま利用者に知らせる。
- ゲーム制作のために利用者が置いた参考資料は、依頼との関連性と内容を個別に判断して閲覧できる。資料の移動・削除・公開はしない。`mdungeon_pack/` は凍結。
- `src/ui/chestArt.js` の `HANDS_ON` を `true` にしない。

## 文字と改行（Windows）

- どのファイルも **UTF-8（BOM なし）・LF**。日本語が多い。
- **Windows PowerShell 5.1 の `Get-Content`・`Set-Content`・`Out-File`・`>` で、ファイルを読み書きしない**（日本語が化ける・BOM が付く）。編集の道具か、Node の `fs`（`'utf8'`）を使う。
- 化けた文字・BOM・CRLF は `tools/test-text-files.mjs` が見つける。

## コードの決まり

- 数値は `src/data/balance/*.js`（コードでは `B.◯◯`）。処理の中に直に書かない。敵・技・せりふの表は `src/data/`。
- 戦闘（`src/battle/`）と地形（`src/dungeon/`）は、画面を知らない。演出は `fx`・`se`・`log` などの知らせで `src/app/wire/` へ渡す。`src/core/`・`src/battle/`・`src/dungeon/`・`src/data/` から、`src/ui/` と `src/app/` を取り込まない。
- 大きなクラスは `Object.assign(X.prototype, …Methods)` で分けてある。新しいしくみは、新しいファイルに分ける。
- 新しいファイルの 1 行目は `// File: 場所`、その下に、何をするかを短く。説明は日本語で、なぜそうしたかを書く。
- しくみを足したら `tools/test-◯◯.mjs` を作る（並べたテストに自動で入る）。乱数と、PC の忙しさに左右されないように書く（床を平らにするときは、柱（`columns` と `posts`）・段・橋の表も空にし、`startFloor` のすぐあとに `tools/testFixtures.mjs` の `plainFloor(exp)`（特別な階を外す）と `exp.castWeights = null`。本物の階で拘束を始めるときの、となりのますは `besideHero(exp)`（高台の上と下では、拘束できない）。時計は `performance.now` を差し替える。例：`tools/test-approach.mjs`）。種を変えて `--seeds 1-60` で確かめる。
- 並びをまぜるときは `src/core/util.js` の `shuffle`（`sort(() => rnd() - 0.5)` は片寄る。`tools/test-exit-spots.mjs` が見張る）。
- 依存パッケージを増やすときは、先に利用者に聞く。

## 分野ごとの決まり（触る前に読む）

| 分野 | 決まり | とくに大事なこと |
|---|---|---|
| 画面・文 | [docs/ui-rules.md](docs/ui-rules.md) | 文は短く、見れば分かることは書かない。比べる数値はグラフ。1 つの物に名前は 1 つ。点滅・画面の揺れは無し |
| マップ | [docs/map-look.md](docs/map-look.md)・[docs/webgl-plan.md](docs/webgl-plan.md) | 入れない所を、入れそうに見せない。壁を変えたら `node tools/wall-gaps.mjs` |
| 音 | [docs/se-master.md](docs/se-master.md)・[docs/ambience.md](docs/ambience.md) | 敵の側の音で、音程のある音を 3 つ以上並べない。環境音は本物の録音だけ。「ちゅっ」は録音のまま。新しい音に、息・衣ずれを入れない |
| 難しさ | [docs/difficulty.md](docs/difficulty.md) | **いまは調整しない**（要素がそろってから、まとめて合わせる）。足したステージが進めなくならないかだけ見る |
| 我慢・防御・限界 | [docs/defense.md](docs/defense.md)・[docs/limit.md](docs/limit.md) | 我慢を削る所は `defMul` を通す。経験値を吸われる量を減らすしくみは作らない。主人公は Lv1 で経験値も 0 になると敗北。絶頂ごとに最大魔力の 20% を失う |
| 敵の動き | [docs/enemy-approach.md](docs/enemy-approach.md)・[docs/entrances.md](docs/entrances.md) | 体が着いてから攻める。わけのない瞬間移動をさせない |
| ドット絵 | [GAME_UNDERSTANDING.md](GAME_UNDERSTANDING.md)・`docs/girls/prompts/` | 絵を描くのは GPT。**主人公（`hero.a`）は立体から書き出した絵**で、描き直しを頼まない（[docs/hero-3d.md](docs/hero-3d.md)）。背の高さを変えない。頬の赤みを頼まない。横を向いているあいだは、伸び縮み・傾きをつけない（[docs/sprite-life.md](docs/sprite-life.md)） |
| クリックで歩く | [docs/click-walk.md](docs/click-walk.md) | クリックを無視しない。行けないときは、わけを出す |

利用者の決定で取り除いたもの。もう一度作らない・提案しない：

- 寄り道（階のあいだの寄り道の場所）。テンポが悪くなるため。
- マップの中のセーフティルーム（3 の倍数の階の、結界の部屋）。代わりに、ボス戦の前に小さな島のセーフティルームがある（[docs/safe-room.md](docs/safe-room.md)）。
- 高い所にいる子が、だれでも投げキッスをするしくみ。投げるのは、投げキッスを持つ子だけ。
- 技の「ファンサ」「懐のぬくもり」「糸引き」「舐めあげ」（2026-12-31）。
- エロ仲間（連れて歩く淫魔のしくみ。2026-12-31）。4 人は、敵として出る（[docs/four-girls.md](docs/four-girls.md)）。

## 作業の終わりに

1. `npm run check`（または、関係する確かめ）を流す。
2. 決まりやしくみが変わったら、その分野の `docs/` も直す。
3. [AI_HANDOFF_CURRENT.md](AI_HANDOFF_CURRENT.md) の末尾に `## 日付（続き N）題名（担当）` で足す：変えたこと・流した確かめと結果・残っていること。3 行目の「最終更新」も直す。
4. 利用者への報告は日本語で。流していない確かめ・落ちたテストは、そのまま書く。
