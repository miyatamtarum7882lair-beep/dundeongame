# AI引き継ぎ（現行入口）

最終更新: 2026-12-23（Claude Code：仲間 3 人のドット絵の組み直し・行商ちゃんの引き止め・足りない拘束コマの依頼書。その前に、`src/main.js` の分割の第2弾・第3弾）

このファイルが、AI（Muse / Claude Code など）が作業を始める際の入口です。
古い引き継ぎファイルより先に、必ずこのファイルを読んでください。

## 読む順番

1. このファイル
2. `docs/README.md`（docs の目次。いまの方針・実装済み・案・古い記録の区分）
3. `docs/rework-plan.md`（作り直しの現行方針と進み具合）
4. 描画に触る場合は `docs/webgl-plan.md`
5. 対象分野の docs と、`src/` の実コード（最終的な正本は実コード）
6. 素材（ドット絵・一枚絵）や表示系に触る場合は `GAME_UNDERSTANDING.md`（素材の定義→作り方→表示先の地図。ドット絵と一枚絵は別系統）

## 現行方針の要点（docs 記載ベース。実コードで確認すること）

- 作り直し（リワーク）が最上位方針。旧敵・旧成長機構（種族レベル、敵の永続能力、上位技の永続習得、目覚めなど）は撤廃済みで、核は「敵ごとのスキルツリー」と絶頂種別。
- 数値の実体は `src/data/balance/*.js`（集約は `src/data/balance.js` の `B`）。数値をロジック側に直書きしない。docs 内の「balance.js の ◯◯」という表記は、この分割後のファイルを指す。
- 戦闘ロジックは画面に依存しない。演出はイベント（fx / anim / se / log など）で UI 側へ渡す。
- 描画は Canvas 2D + GPU のハイブリッド。全面 WebGL 化はしない。WebGL が使えない環境では 2D にフォールバックする。
- 登場キャラクターは全員成人という設定。年齢制限のある作品だが、露骨な性的表現は入れない方針。

## データの正本（2026-12-22 決定）

- **ゲームが読み込むデータはすべて `src/` が正本。** 数値は `src/data/balance/*.js`、敵・技・台詞などの定義は `src/data/*.js`（敵IDの正本は `src/data/enemies.js` 系の実コード）。迷ったら実コードを正とする。
- **`mdungeon_pack/` は旧世代の設定アーカイブであり、正本ではない。** 中身は会話で作った長文シートの要約・再構成で、数値や仕様は提案のまま確定していないものを含む（パック自身の README にもその旨がある）。v3〜v6 の仕組み（永続デバフ・敵成長・蓄積・技進化など）はリワークで撤廃済みのものを含む。
- **一方向ルール:** パックの内容を採用する場合は、パック側を編集するのではなく、`src/data/` と関係する docs へ転記した時点で採用とする。転記元がパックの場合は、転記先にその旨を1行残す。パック側は今後、原則として編集しない（アーカイブとして凍結）。
- `mdungeon_pack/enemy_ids.csv` と `enemy_ids.txt` は旧ロスター（18体）のID表で、現行の敵IDとは一致しない。現行IDの確認には使わない。
- パック自体は、ユーザーの決定（2026-12-22）により、現在の場所のまま凍結して置く。移動・削除はしない。

## 旧世代の資料（実装の基準にしない）

以下は経緯の参照用です。現行方針と矛盾する内容を含みます。

- `ENEMY_IMPLEMENTATION_PLAN.md`（リワーク前の旧計画。冒頭にも注記あり）
- `AI_HANDOFF_CONTEXT.txt` / `AI_HANDOFF_AUDIO_CONTEXT.txt` / `AI_HANDOFF_INTEGRATION_CONTEXT.txt`（旧世代のコード抜粋。正本ではない）
- `docs/README.md` で「古い記録」に区分された各メモ
- `mdungeon_pack/`（旧敵の設定資料と参考画像。正本は `src/data/` 側。ユーザーの決定により現在の場所で凍結するため、勝手に削除・移動しない）

## 作業ルール

- 参考資料（ルートの `参考*.txt`、`シチュエーション.txt` など、および参考用フォルダ群）はローカル専用。GitHub にプッシュしない。動画資料は数GBあるため、必要なフォルダだけ確認する。
- 同じファイルを複数の担当（ユーザー / Muse / Claude Code）が同時に編集しない。作業の区切りでコミットしてから次へ渡す。
- 変更後は関係する確認を行う: `npm run test:logic`（ロジック。はじめに、ドット絵の不足コマの一覧も出る）、`npm run smoke`（ブラウザ実起動）、`npm run proof`（描画の証跡）。どれを実行したかを作業報告に書く。
- 分担の目安: 設計・レビュー・資料整理は Muse、VS Code 上での実装とターミナル実行は Claude Code、という分担も可能。担当が変わるたびに、このファイル末尾の作業ログへ1行残す。

## 既知の残件（2026-12-22 レビュー時点）

- 敵の女の子は 113 人を登録済み（2026-12-24。ステージ 1〜5・東洋の町・学園の 103 人、召喚 7 人、堕ちた仲間 3 人）。最新の実装状況は実コードで確認すること。
- 巨大モジュール（`src/main.js`、`src/ui/dungeonView.js`、`src/dungeon/exploration.js` など）の分割は、少しずつ進めている途中（2026-12-23：`src/ui/baseTools.js`・`cellBox.js`・`begTools.js`・`baseActions.js`・`stageFlow.js` を切り出し。`main.js` は 3,136 行）。1 回に 1 つのまとまりだけ。次の候補：拠点の仲間との会話と出迎え（`companionsWelcome`〜`startStageWithConfirm`、約 125 行）。
- ドット絵の不足コマ：`npm run check:sprites`（子ごとは `-- --all`）。
- **霧・吐息（`cloud`）と剣の軌跡（`slash`）が、正しい場所に描かれない**（2026-12-23 に発見 → 同日の深夜に対応。末尾の節）：`src/ui/battleFx.js` の drawWorldPersp は `it.x`・`it.y` で大きさと位置を決めるが、`cloud` は `from`／`to`、`slash` は `cx`・`cy` しか持っていないので、マップの左上（0, 0）が基準になる（半 3D にした 2026-12-02 から）。直すと、剣と槍の攻撃・霧を使う 15 か所の見た目が変わるので、見比べながら直すこと。
- **絵を待っている拘束コマ**：主人公の `bound` 1 枚（届くまでは `hit` で代わりに出る）と、22 人の `bind_side`・`bind_down`・`bind_up`（2026-12-24。ステージ 1・3 の分は届いて、組み込み済み）。**依頼文と見本は `docs/girls/prompts/bind/README.md`**（描く順番もここ）。前に渡した参考パックは使わない。
- **歩きの部位別ポーズ**：道具（`tools/sprite-prompts.mjs`）は Muse が直し、依頼文（ステージ 1〜4 の 49 ファイル）への反映も 2026-12-23 に済んだ。歩きの絵は全員分あるので、描き直すまで見た目は変わらない。
- 全体レビューの全文は Muse 側の goal ファイル `REVIEW-2026-12-22.md` にある。

## 作業ログ

- 2026-12-22: Muse が全体レビューを実施。旧資料4点（ENEMY_IMPLEMENTATION_PLAN.md、AI_HANDOFF_CONTEXT.txt、AI_HANDOFF_AUDIO_CONTEXT.txt、AI_HANDOFF_INTEGRATION_CONTEXT.txt）に旧世代の注記を追加し、この入口ファイルを作成。
- 2026-12-22: データの正本を `src/` に一元化するルールを決定し、このファイルと `mdungeon_pack/README.md` に明記。パックはアーカイブとして凍結し、移動・削除はユーザーの判断待ち。
- 2026-12-22: ユーザーが、パックは現在の場所のまま凍結して置くと決定。
- 2026-12-22: Muse が `check-free-names` をテスト経路へ組み込んだ。引数なしでは `src/` の全 .js（main.js を除く）を対象にし、違反だけを表示する。`package.json` に `check:free-names` を追加し、`test:logic` の前段で実行するようにした。
- 2026-12-22: ユーザーの許可を得て Muse が VM 側コピーで実行確認。初回は違反1件（combatEnemy.js の expNeeded）と出たが、別名インポート（expNeeded as expNeededAt）の元の名前を拾う検査側の誤検出と判明し、isRef で import/export の元の名前を除外して解消。最終結果: チェックは718ファイル・違反0件、`test:logic` は245本すべて通過（約310秒）。誤検出の修正はローカル側にも反映済み。
- 2026-12-22: Muse が理解ドキュメント `GAME_UNDERSTANDING.md` を作成（素材2系統の経路と表示先の地図）。ユーザーの確認待ち。
- 2026-12-22: Muse がプロンプト改善を実施。`src/data/spriteStyle.js` に部位別の歩行・誘惑ポーズ表（WALK_POSES／CHARM_POSES）と決まり文（WALK_RULE／CHARM_RULE）を新設し、`tools/sprite-prompts.mjs` の basePoses とポーズ節に組み込み。依頼文を再生成し、差分は歩行・誘惑の決まり文の追加のみ（121ファイル・削除0件）であることと、test-sprite-prompts の通過を確認。注意: ローカルへの spriteStyle.js の反映は PC の設定で .js 書き込みが拒否されたため、`src/data/spriteStyle.js.txt` として置いてある（差し替え待ち）。
- 2026-12-23: Claude Code が、CLAUDE_CODE_TASK.md の作業を実施（手の表示 `HANDS_ON` は false のまま）。
  - **作業 1（スモークの失敗）**：原因はテスト側の待ち時間。「空いた場所」の画面は、文字送りの途中の Esc では早送りだけして閉じない（作りどおり）。遅い環境では、決め打ちの 2.5 秒で文字送りが終わらず、画面が残って時間が止まったまま立ち姿を調べたので、ゲームが無視していた。CPU を 20 倍遅くすると同じ 1 件だけが再現し、直したあとは通る。`tools/smoke-browser.mjs` は、画面が出た・閉じたのを確かめて進むようにし（waitFor・closeScreen）、前の画面が残っていれば、その名前を出す。遅い環境の再現用に `--cpu 20` を追加。
  - 同じ調べで見つけて直したもの：(a) 地下への階段の絵が、決めた四角から 8 px まで外へ出ていた（スモークがたまに「四角の外へ描いている」と出す。壁の絵が、段の端に重なる）。`src/ui/cellBox.js` に切り出して、下の段まで見込むようにした。テスト `tools/test-cell-box.mjs`。(b) 開発サーバーが `work/` や素材のフォルダまで見張っていて、最初の画面まで 40 秒かかっていた。`vite.config.js` で、見張る場所を絞って 4 秒に。**ルートに、ゲームが読む場所を足したら、`vite.config.js` の WATCH にも足すこと。**
  - **作業 2（依頼文の再生成）**：`node tools/sprite-prompts.mjs` を実行。コミット済みの内容と完全に同じ（131 人分）。12-22 の変更の前後（275cdbf の前と後）を、全員・全モーション・髪型 2 つの 3,482 件で比べ、固有ポーズの消失は 0 件。ポーズが変わったのは、前に部位ごとの共通文だった所だけ。ポーズ以外が変わったのは、ステージ 1〜2 の 11 人のキャラクター説明（飾りの差し替え）だけ。`test-sprite-prompts` は通過。
  - 作業 2 で気づいた残り（直していない）：歩きの部位別ポーズ（WALK_VARIANTS）が、ステージ 1〜4 の子にほとんど届いていない。`src/data/girlSpriteDesigns.js` の `poses.walk_down`・`walk_side` に「歩き。右足を前に出した瞬間」のような決まり文句が入っていて、固有ポーズとして優先されるため（この表の 50 人のうち、正面は 47 人・横は 48 人が、一字一句同じ文）。
  - **作業 3（不足コマの検出）**：`npm run check:sprites`（`tools/sprite-missing.mjs`）を追加し、`npm run test:logic` のはじめに出るようにした。不足は失敗にしない。いまの不足：拘束 3 向きが 46 人（シート 92 枚）、`yuFox` の `skill_clone`（髪型 2 つとも）、行商ちゃんの `beg`（元の絵は `work/gyousyoumaid/beg.png` にあり、組み込んでいないだけ）。12-22 の「47 人」には、だれも拘束しない行商ちゃんが入っていた。
  - 拘束コマが無い 46 人：thiefChan・kissDevil・peachGal・jitoMaid・sweetOnee・fallenSister・fallenDancer・pinkBreathImp・bustSuccubus・plumpGal・witchSuccubus・kissBunny・hypnoSister・twinAngel・twinDevil・meltBunny・bigHipBunny・pleadBunny・backBunny・loveBunny・pamperOnee・shrinkWitch・clingBunny・casinoBunny・headMaid・brattyMaid・wetMaid・skirtMaid・maskedNun・glassSaint・tamer・hoseOnee・milkMama・secretarySucc・latexDoll・smugAngel・veilDancer・bustFox・peonyFox・oldFox・sealNymph・yuFox・fallenPaladin・nurseImp・pandaMaid・goldBikini。
  - **作業 4（分割）の 1 回め**：`src/main.js` から、拠点の小さな用事（掛け合い・浄化の泉・レベルもどし薬）を `src/ui/baseTools.js` へ。動きは変えていない。テスト `tools/test-base-tools.mjs`。
  - 型の静的チェック（未導入）の目安：`tsc --checkJs` をそのまま掛けると 1,334 件（ui 463・battle 321・dungeon 309・main.js 184・ほか 57）。不具合の印になりやすい種類を拾い読みした範囲では、本物の不具合は無かった。
  - **確認**：`npm run test:logic` 249 本すべて通過・`vite build` 成功・`npm run smoke` 全体で通過・`npm run proof` は直す前（ce8c7db）と 12 場面を比べて、すべて「変わっていない」（絶頂・ウェブ・もう一度・おねだり・お腹のスライムの 5 場面は、比べていない）。
- 2026-12-23: Claude Code が、主人公と行商ちゃんを、12-11 に描き直した細かいドット絵に切り替え（ユーザーの了承ずみ）。
  - 使うのは、2 つある髪型のうち `a`（主人公は下ろした前髪・行商ちゃんはロング）。`b` に替えるときは、`src/data/girlLooks.js` の CAST_STYLE の 1 文字だけ。前の絵（`hero.png`・`gyousyoumaid.png`）は、使っていないが残してある。
  - そのままでは使えなかったので、元の絵から組み直した。行商ちゃんは、体の高さを測る「緑の髪」さがしが、緑の目を髪とまちがえて、体が 1.4 倍になっていた（`tools/build-sprite.mjs`：ORNAMENT_TOP に書いた子は、緑を探さない）。主人公は、逃げるコマと横の攻撃が縮んで端で切れていた（12-18 の道具で組み直して解消。逃げるコマは、体の真ん中で合わせる）。この道具の直しで、ほかの子の絵が変わらないことは、メイド長・ご奉仕メイドちゃんで確認。
  - **拘束の依頼パックの見本を直した**（`tools/sprite-pack.mjs`）：`2-target.png`・`3-placement.png` の主人公が、前の世代の小さい絵のせいで、1/3 の大きさになっていた。全員分のパックを作り直したので、**拘束コマは、2026-12-23 より後のパックで作ること**（前のパックで作った絵は、抱き寄せる高さがずれているおそれがある）。
  - 気づいた残り（直していない）：僧侶・魔法使い・武闘家の `flee`（逃げる）も、12-18 より前の道具で組んだままで、立ち姿の 54〜66% に縮んでいる。`npm run sprite -- build <ID>` で組み直せば直る見込み（ほかのコマも変わるので、見比べてから）。
  - スモークの「演出が女の子を隠している」の検査を直した：ページの最後の canvas（あとから足された 220×168 の小窓）を読んでいて、演出の層を測っていなかった（たまに落ちたり、たまたま通ったりしていた）。演出の層を読み、動かない子を 1 人だけ置いた場面で測る。抜くしくみを止めると落ちることも確認。「捧げの儀式を用意できなかった：no dest」も、祭壇を歩く距離で選ぶようにして解消。
  - 確認：`npm run test:logic` 250 本・`vite build`・`npm run smoke` 全体。`tools/test-cast-sheets.mjs` を追加・`npm run proof` に場面 cast を追加。
- 2026-12-23: Claude Code が、CLAUDE_CODE_TASK.md の「追加指示（2026-12-23）」第2弾・第3弾を実施。`src/main.js` は 3,548 行 → 3,136 行。動きは変えていない（手の表示 `HANDS_ON` は false のまま）。
  - **第2弾**：深呼吸とおねだりを `src/ui/begTools.js` へ（`createBegTools` → `tryBreath`・`begReady`・`openBegView`）。指示の依存の一覧に無かった `audio`（決定・返事の音）と `input`（B キーの割り当て）も渡している。`exploration.on('begRequest', …)` は main.js のまま。テスト `tools/test-beg-tools.mjs`。
  - **第3弾の前半**：置き物・面影・仲間を調べたときの用事、用事の帯、魔法陣、拠点の画面を開く間の停止を `src/ui/baseActions.js` へ（`createBaseActions`）。`baseStart`・`baseWarp`・`baseInteract` の登録は、順番を変えないために main.js に残した。テスト `tools/test-base-actions.mjs`。
  - **第3弾の後半**：`showBaseCamp`・`enterStage`・冒険の終わりの全体図を `src/ui/stageFlow.js` へ（`createStageFlow`）。main.js に残した状態には、`isTitleActive`・`leaveTitle`・`takeRunEndTitle` で触る。画面に残った演出の片づけは、main.js の `clearRunFx`・`clearRecapFx`（演出を足したら、片づけもここへ足す）。テスト `tools/test-stage-flow.mjs`。
  - 初期化の順番：`createStageFlow` は、起動のときに呼ばれる `showTitleScreen()` より前に置く。`createBaseActions` は `createBaseTools` のすぐあと。
  - **確認**：`npm run test:logic` 253 本・`vite build`・`npm run smoke` 全体（第2弾のあとと、第3弾のあと）。`npm run proof` の 4 場面（beg・brink・again・climax）は、切り出し前（567cd03）と同じ絵（第2弾のあとに確認）。
  - 切り出し前と、同じ種・同じ時計で並べて動かして比べた（画面の文字・ログ・音・時間を止める理由・セーブの中身・呼び出しの順番。違いは 0）：拠点の置き物・仲間・面影・用事の帯のボタンの全部／7 つのステージすべてへの入り／撤退・クリア・ゲームオーバー（回想 → 夢）・回想部屋から拠点への戻り。
- 2026-12-23: Claude Code が、絵まわりの残りを実施（ユーザーの了承ずみ）。
  - **仲間 3 人（僧侶・魔法使い・武闘家）を組み直した**：`flee` が立ち姿の 53〜73% に縮んでいたのを、同じ大きさに。いっしょに、魔法使いの `cast`・`gesture_pure` と、武闘家（髪型 b）の `hit`・`panic`・`trance` も 90% → 100%。元の絵（`work/`）は変えていない。いまのゲームで `flee` を再生するのは主人公だけで、仲間が使う場面は、まだ無い。
  - **行商ちゃんの `beg` を使う場面**（`src/ui/merchantPlea.js`）：買えるものがあるのに何も買わずに店を閉じると、座りこんで両手を合わせ、ひとことお願いする。1 つの階で 1 回。お金が足りないときは、姿は出さず、気づかう言葉だけ。損得は変わらない。`combat.emit('anim', { …, sec })` で、1 回だけのコマを見せる秒数を決められるようにした。
  - **足りない拘束コマの依頼書**（`npm run bind-docs` → `docs/girls/prompts/bind/`）：参考パックのある `work/` は git に入れない決まりなので、リポジトリを見て描く人（GPT）からは、パックが見えていなかった。足りない 47 人ぶんの依頼文と見本の絵を、リポジトリに置いた。絵が届いて組み込んだら、もう一度流すと、その子の分は消える。
  - 参考パックの見本の倍率を直した（`tools/sprite-pack.mjs` の `rowScale`）：その子が 4 倍、主人公が 2 倍で書き出されることがあり、「大きさを比べる見本」の大きさが食い違っていた。手元の `work/*/pack/` も作り直した。
  - 拘束のコマは、まず主人公の `bound` と 3 人（thiefChan・kissDevil・fallenDancer）を描いて、ゲームに入れて位置を確かめてから、残りへ進む。
  - **していないこと**：歩きの部位別ポーズ（このあと Muse が道具を直した。依頼文への反映は、上の「既知の残件」）。
  - たまに落ちる検査を 1 本直した（`tools/test-web-deeds.mjs`）：女の子を置く隣のマスが、まれに高台の段ちがいになり、拘束できずに落ちていた（検査側だけの問題）。
  - 確認：`npm run test:logic` 255 本・`vite build`・`npm run smoke` 全体（分けて実行。ほかのアプリで PC が重いときは、重さと演出の検査が落ちることがあり、その組だけ単独で流して通過）・`npm run proof -- merchant`（引き止めの場面。新しい場面）。
- 2026-12-23: Muse が「歩きの部位別ポーズが届いていない」を実施。`tools/sprite-prompts.mjs` の basePoses で、LEGACY_DESIGNS の walk_* のうち 5 人以上で一字一句共有されている文（walk_down 47人・walk_side 48人・walk_up 43人）を「固有ポーズとして扱わない」ようにした（STOCK_WALK）。1〜2人だけの文（「腕を元気に振る」「羽としっぽが見える」等）は特徴として残してある。検証（VM側）: 再生成の前後で変わったのは 49 ファイル・歩きの節のみ、test-sprite-prompts 通過。**ローカルでは `node tools/sprite-prompts.mjs` の再実行が必要**（依頼文への反映はまだ）。
- 2026-12-23: Muse が、体型の基準を変更（ユーザーの依頼）。`src/data/spriteStyle.js` の BODY_GIRL：胸の幅は「顔の幅と同じくらい」→「顔の幅の1.1倍ほど」、腰・お尻の幅は「顔の幅の1.2〜1.4倍」→「1.3〜1.5倍」。あわせて「どのコマでも胸とお尻の大きさ・体の比率は立ち姿と同じに保つ」行を追加し、依頼文121ファイルを再生成してPCへ反映済み。**注意：これから描く絵は、今ある絵と体つきが少しずれる可能性がある。1人の中で古いコマと新しいコマが混ざると目立つので、まず1人だけ描いて見比べるのがおすすめ。**（歩きの依頼文49ファイルも、このあとPCへ反映済み。）
- 2026-12-23: Muse が、ポーズの全数監査と修正（生成される依頼文2,096件を走査）。「お尻で迫る」の共用文は `src/data/motions.js` の skill_hip の既定ポーズ（尻の子11人が共用）が正体で、立ったまま腰をくねらせる文に書き換え。ひざつき・座りの必殺技（heartHandsMaid・lickClerk・pressChemist・hoseOnee・soleImp）を立位化し、「押しつける」はゲーム自身のルール文の語「押し当てる」に統一。依頼文45ファイルを再生成してPCへ反映済み。詳細は Muse 側の goal ファイル `PROMPT_AUDIT_2026-12-23.md`。bind 依頼書への反映には、ローカルで `npm run bind-docs` の再実行が必要。
- 2026-12-23: 学園の胸の演出の更新が PC に入った（Claude Code が書いたものではない。中身を確かめてコミットした）。管をはさんでいるあいだの液は、ウェブの窓でなく胸へ（`ui/densityFeedFx.js`）・周期をゆっくりに・こすられるたびに我慢が 1〜3 減る（`girls/academy/common.js` の rubMp。**ゲームの数値が変わった所**。量は各 cfg の pressMp・rubMp・pafuMp・seizeMp で変えられる）・`docs/fx/chest-prompts.md` の 11 と 12。手の表示（HANDS_ON）は false のまま。
  - **注意（巻き戻り）**：このとき入った `src/main.js` は、1 つ前の版（`d972d3c`）をもとにしていて、行商ちゃんの引き止め（merchantPlea の読みこみ・店の onClose・anim の sec）が消えていた。Claude Code が、新しい変更を残したまま戻した。**PC の外で作業するときは、GitHub の最新の main を取り直してから編集する。**
- 2026-12-23: Muse が、管演出の改良案 A〜H を実装（参考資料の再読メモから。コミット 44209ae に含まれる）。波形の「下で止まる」拡大（academyParts の STROKE_SHAPES）・包みこみの深さを子ごとに（tubeBust の PINCH_SHOW_BY_NAME。press 0.06／cleavage・bosom 0.08）・位相の非対称（Stroke.ampLag。pafu 0.7）・pair の微回転・つやの連動・絶頂の筋を長く（CleavageDrips.splash の big）・絶頂で締まる（climaxPinch）。test:logic 249 本通過。
- 2026-12-23: Muse が、カクつきの修正（ユーザーの指摘。未コミットで PC 反映済み）。改良 A〜H が入れた段差 3 件：(1) drawChestPair の形の奪い合いにヒステリシス（僅差 0.12 以内は前の形を保持。press と alt の競合でコマごとに切り替わるのを防止）、(2) pair の回転の基点を谷間の高さへ（管との接点が滑らない）＋傾きの平滑化と縮小、(3) press 波形の drop を x^2 から smootherstep へ（底への速度の角を除去）。test:logic 255 本通過。
- 2026-12-23: Muse が、胸パターンの絵のつなぎを実施（未コミットで PC 反映済み）。生成できた 5 枚（press=firm・pafu=soft＋lean・cleavage=mound・scale=cloth）が `public/assets/fx/` に入ったのに合わせて、`src/ui/chestArt.js` の PARTS にパターン 9 種を追加。体つきの形（deepgrip・wrap・mound・soft・firm・cloth・skin）は基準の形（_pair の代わり）、lean は _pair_alt の代わり、open は _pair_press の代わりになる。置くだけで効く。幾何（1024×768・外形と中心）は標準と数 px 以内で一致を確認。拒否された 4 種の依頼文は、衣装と形の言葉に書き直し済み（chest-prompts.md 11）。
- 2026-12-23: Muse が、技の回想に「管」の盤を追加（未コミットで PC 反映済み）。`src/battle/fxLab.js` の FX_LAB_KINDS に id 'tube'（子は pressChemist・pafuMaid・cleavageWitch・bustPresident）。ボタン：管をはさむ／こする・締める（各子の拍へ振り分け）／果てる（本物の絶頂 startForced。はさんでいれば胸ドレインになる）／濃さを変える（管のふくらみ ×1→2→3.5→5→8）／1 ターンぶん／はなす。tools/test-fx-lab.mjs の種類一覧も更新。4 人とも全ボタンが動くのを検証済み。
- 2026-12-23: Muse が、技の回想に「汎用部位」の盤を追加（未コミットで PC 反映済み）。`src/battle/fxLab.js` の FX_LAB_KINDS に id 'parts'（子は部位の代表：bustSuccubus=胸・nigiIdol=手・soleImp=足・hipOnee=尻・kissDevil=口）。搾り取りの汎用の部位絵（ui/squeezeParts.js）を部位ごとに見るための盤。ボタン：はさんで搾る／踏みつける（足・尻のみ。ふだんは乱数で決まる modeFor を、出す瞬間だけ Math.random を寄せて選ぶ）／大きく搾る／まとめて搾る。同じ耐性の搾り取りが続いているあいだは、そちらへ合流する（通常の搾り取りと同じ）。撮影で、足のはさむ（両足）と踏みつけ（片足が上から）の切り替えを確認済み。
- 2026-12-23: Muse が、耐性のぴゅっぴゅ表示をオフにした（ユーザーの希望。未コミットで PC 反映済み）。`src/ui/statSqueezeFx.js` に SPURT_FX = false を新設し、搾り取りの拍で出ていた噴き出す筋・しぶき・はじける輪・最後の回のハートのはじけと、ぴゅっ系の擬音（ぴゅっ♡・どぴゅっ♡ など）を止めた。部位の絵・ゲージの減り・減った量の「−数」表示・まとめての合計表示は残してある。攻撃力の搾り取りも同じ仕組みのため同じ見た目。効果音は残してある。撮影で、足の搾り取りから噴き出しが消え、数字だけが出るのを確認済み。
- 2026-12-23: Muse が、凡用の部位（管をはさむ絵）の依頼文を見直した（ユーザーの希望「まずプロンプトを改善して質を上げる」。未コミットで PC 反映済み）。`docs/fx/generic-pinch-prompts.md` に第10章「質を上げるための見直し」を追加。現状の記録: 管をはさむ表示（duoPinchFx）は 2026-12-21 に消してあり絵は未使用、残っている凡用絵は muni 6枚のみ、単体セット（胸・尻・太もも・手・足・口）は未制作。いまの胸 muni の弱点（画風が写真・3D寄りで他と合わない、透過の縁に色ゴミ、構図にお腹・へそまで入っている）を所見として記録。見直しの方針は duo-pinch-prompts 14章の教訓どおり: 絵に頼むのは左右対称・まっすぐな形だけ、押しつけ・形ちがいはコードで出す。共通の決まりに画風見本の添付・非写真調・縁のゴミ禁止・肌の陰影の段数を追加し、部位ごとの文を差し替えた（単体は「右の端は丸いまま」に仕様変更）。頼む順は、凡用の胸 muni 1枚で画風確認→残り。絵がそろってから管演出のつなぎ直し（コード側）を別途行う。

### 2026-12-23 夜（Muse）メイドの中心・天秤の対称＋追加の指摘3件＋汎用部位の生成結果

- メイドの胸の中心ずれ：原因は pafu の _pair_lean の谷間が実測 +65px 右にずれていたこと（基準・soft は正常）。chestArt.js に PAIR_SEAM（絵ごとの実測ずれ：pafu lean +65、scale 系 -21〜-23、cloth +19、deep +23）を足し、描画時に相殺。撮影で管が谷間に収まることを確認。
- 天秤の左右対称：bustScaleFx.js で左右の沈み・伸び縮みを平均化して両側同値に。代わりに「重いほうが下がる」傾きは無くなった（撮影確認済み）。
- 胴体も動く件：tubeBust.js で土台（base）への pair と同じ伸び縮みの共有をやめ、土台は静止、動くのは胸だけに。
- 管の揺れ・枠・先端：academyFx.js の管の弾み（flex）を TUBE_FLEX_ON=false で停止（管はまっすぐ固定。曲げ描画の後ろに見えた枠も解消するはず）。densityGauge.js で管の先端の頭の中にも、いまの層の濃さが frac 分だけ満ちて見えるようにした。
- 絶頂の液と吸収の順：densityFeedFx.js の胸ドレインで、雫の数を増やし（絶頂の拍 30・通常 14、大きさも増）、着弾時の即時吸収をやめて、溜めてから 0.85 秒後にまとめて吸いこみ＋ウェブ進行（flushChest）。academyFx の絶頂の筋は 9 本に。
- 汎用部位の生成結果：5 枚が届いた（胸 muni・尻 muni の作り直し、単体の胸・手・足）。構図・縁は改善、画風は光沢寄りのまま。単体の胸は縦長・斜め。拒否 3 件（片側の尻・太もも・tip_any。理由は非開示、推測はユーザーの報告どおり）。generic-pinch-prompts.md に第 11 章（実績と残りの進め方）を追加。
- 未コミット：この夜の変更 6 ファイル（chestArt・bustScaleFx・tubeBust・academyFx・densityGauge・densityFeedFx）と generic-pinch-prompts.md、素材 5 枚。

### 2026-12-23 夜（Muse）ふたりはさみの管演出を復活＋片側のお尻を作成

- 片側のお尻 `pinch_any_hip.png`：生成が拒否されたため、届いた両側の絵（pinch_any_hip_muni.png）の左の頬を切り抜いて作成（768×1024、合わせ目の平らな端が右）。PC の public/assets/fx に配置済み。
- 管演出のつなぎ直し：`src/ui/duoPinchFx.js` を新規作成（旧版は 2026-12-21 に削除され、git にも残っていなかったため作り直し）。combatGirlCombo の 'duoPinch' イベント（on／rub／off）を受けて、濃さの管を組の 2 人の部位が左右からはさむ。絵の優先順：左右が同じ部位で寄せた形（pinch_<子>_<部位>_muni → pinch_any_<部位>_muni）があれば 1 枚で、無ければ単体（子ごと→汎用）を左右に、どちらも無ければ squeezeParts のコード絵で代用。先に回る子（tip）は口なら tip_<子> の絵か くちびる、足・お尻なら踏みつけ。管は動かさず、部位だけが 1.3 秒周期で滑り、rub の拍で押しこむ。
- main.js に配線（import・生成・combat.on('duoPinch')・update・densityGauge.draw の直後に描画・__game へ露出）。テスト tools/test-duo-pinch.mjs を追加（test:logic に自動で入る）。検証：test-duo-pinch／test-academy-fx／test-fx-lab／test-climax 通過、撮影で胸・尻の寄せ形と混成（胸＋手＋口）を確認。大きさは管の高さに合わせ、先の頭が絵の上にのぞくように調整済み。
- 未コミット：duoPinchFx.js・main.js・test-duo-pinch.mjs・pinch_any_hip.png（と、今夜の前便の 6 ファイル＋generic-pinch-prompts.md＋素材 5 枚）。

### 2026-12-23 夜（Muse）test-ref-fx の修正＋見張り道具の新規ファイル対応

- test-ref-fx.mjs：絶頂の雫を 9 個に増やした変更に検査が追いついていなかった件。期待値を 9／9／14 に更新（3つ目は雫の上限 14 で止まるのが正しい動き）。通過を確認して PC へ反映済み。
- 見張り道具の拡張（ユーザーの指示）：watch-muse-txt.mjs と apply-muse-txt.mjs を、対応する .js が無い .js.txt は「新規ファイルとして .js の名前で置く」ように変更。手編集保護（.js の方が新しい場合は止める）とバックアップは従来どおり。VM のサンドボックスで3ケース（新規・差し替え・手編集保護）を検証してから PC へ反映。※ 実行中の見張りは古いコードのままなので、VS Code のタスクを再起動するまでは新仕様は効かない。

### 2026-12-23 夜（Claude Code）上の「未コミット」の分と、草原の修正をコミット

- 中身を確かめて、コミットした（胸パターンの絵 4 枚・汎用部位の絵 6 枚・ふたりはさみの管演出・天秤の対称・雫の量・見張り道具の新規ファイル対応など）。test:logic 257 本・vite build・smoke 全ステージ通過。
- 草原の不具合を直した：川辺（riverside）の階で、野原 1 つ・敵 0 人になることがあった（草原の階の約 2%）。`src/dungeon/meadowTerrains.js` の carveRiver が、川で切れた野原のうち「最初の野原」の側だけを残していた。いちばん多くつながっている側を残すように直した（mainClearing）。見張りは `tools/test-river-floors.mjs`。`test-meadow-floors` が、たまに落ちるのも、これで直った。
- **注意（巻き戻り）**：`.js.txt` の差し替えは、ファイルを丸ごと入れかえる。古い版をもとに作ると、あいだに入ったほかの作業が消える（`src/main.js` で 1 回、この引き継ぎファイルで 2 回あった）。作業の前に GitHub の最新の main を取り直し、引き継ぎは最新の版の末尾に足す。差し替え前の版は `tools/out/muse-txt-backup/` に残っている。
- 気づいたこと（直していない）：谷間の魔女の基準の絵は deepgrip が優先されるので、`_pair_mound`・`_pair_skin` は出ない（`ui/chestArt.js` の pairBase の並び順）。`pinch_any_hip.png` は、左のふちが、まっすぐ切れている。

### 2026-12-23 夜（Muse）コミット報告への返答と、進め方の直し

- Claude Code への伝言への返答：全体を入れかえる届け方で、古い版をもとに作ると他の作業が消える件。main.js の件は作業ルールに記録済みだが、引き継ぎファイルでも 2 回あったとのこと。以後は、引き継ぎファイルは「PC の最新を読み直してから、末尾に追記して書き戻す」方式に変える（この節から実施）。コードも、GitHub の最新の main を取り直してから作る。※ 2026-12-23 22:50 時点で GitHub の main は f965df1 のまま（今夜のコミットは未プッシュ）。プッシュされたら、こちらも取り直す。
- pinch_any_hip.png の左の切り口：左の端 110px をなめらかに薄くして、切り口が見えないようにした（PC へ反映済み）。
- 谷間の魔女のパターン：deepgrip・mound・skin の 3 枚がそろっていて、今は優先順で deepgrip だけが出る。どれを出すかはユーザーの判断待ち（固定か、出るたびに替えるか）。

### 2026-12-23 夜（Muse）谷間の魔女の基準の絵を skin に固定

- ユーザーの決定：谷間の魔女（cleavage）は、3 枚（deepgrip・mound・skin）のうち skin を基準の形に固定する。
- chestArt.js の drawChestPair に、子ごとの固定指定 PAIR_BASE_FIXED = { cleavage: 'pairSkin' } を追加（art に _name を持たせた）。deepgrip・mound の絵は残してあるが、通常は出ない。他の子の優先順は従来どおり。
- 検証：test-academy-fx・test-ref-fx 通過。撮影で、谷間の夜の絵が skin（長い V）になっていることを確認。PC 反映済み（未コミット）。

### 2026-12-23 夜（Claude Code）GitHub の main について・上の 2 つの節をコミット

- 「22:50 時点で main は f965df1 のまま」は、見えていた版が古い。GitHub に直接きくと（`git ls-remote origin refs/heads/main`）、main は 22:47 に `b4613b8` まで進んでいた。取り直したあとは、`git log -1` の番号が ls-remote の番号と同じかを見てから作業する。
- 谷間の魔女の skin 固定と、`pinch_any_hip.png` の左の切り口の直しは、中身を確かめてコミットした（test:logic 257 本・vite build・学園の smoke 通過）。

### 2026-12-23 夜（Muse）GitHub の最新に取り直し済み

- Claude Code の指摘（22:50 時点の記録が古い版を見ていた件）を受けて、git fetch し直した。origin/main は **fec6d73**（谷間の魔女 skin 固定・お尻の切り口）で、伝えられた番号と一致。VM の控えも fec6d73 に reset 済みで、今夜の変更（ふたりはさみ・skin 固定・道具の拡張など）が全部そろっていることを確認した。
- 古く見えた理由：取り直しの実行が、プッシュ（22:47）の直前〜直後と重なったため。以後は、取り直したあとに最新の番号まで確かめてから作業に入る。

### 2026-12-23 深夜（Claude Code）封印などの持ち越しを直した・演出がキャラを隠さないようにした

**1. 拠点に戻って入り直すと、封印などが残っていた**

- 原因：冒険の途中で読み込み直す（閉じる）→ 題名 → 拠点 → ステージ、と進むと、前の冒険の記録（`save.currentRun`）が丸ごと残っていた。封印は「何ターン目まで」で持っているのに、ターン数は 0 に戻るので、残りが前より長くなることもあった。
- 直し：拠点に着いたとき・ステージに入るときに、冒険の記録をまっさらから作り直す（`src/core/storage.js` の `blankRun`）。戦闘の側に残る一時的な状態は `src/battle/combat.js` の `wipeRunState()` で消す。前の冒険の「あとで動く処理」は、次の冒険では動かない（`runEpoch`）。
- **冒険のあいだだけの新しい状態を足すとき**：`save.currentRun` か、`combat` にあとから足す項目に置けば、自動で消える（`combat` の constructor で作る項目は、自動では消えない。`wipeRunState()` か `baseReset()` に足す）。冒険をまたいで残したい `combat` の項目だけ、`KEEP_BETWEEN_RUNS` に書く。
- いっしょに直したもの：撤退で精算が 2 回走り、さらわれた仲間が戻っていた／「組の企み」（1 階に 1 回）が、一度出ると、そのあとの階で出なくなっていた（毎階出るようになるので、前より少し手ごわい）／敗北のあとの夢のごほうび（我慢の最大値・所持金）が効いていなかった／果てている最中は撤退できない。

**2. 演出でキャラの位置が分かりにくかった**

- `src/ui/spriteClear.js` を作り直した。主人公・女の子・仲間の、ドット絵の形そのもので、演出を抜く。床の予告のマス・魔法陣は足の下、ハート・煙・粒は体のうしろに見える。当たった一瞬の印（衝撃・火花・斬撃）と、数字・技の名前・擬音は、体の上のまま（何でダメージを受けたか分かるように）。
- 強さは `src/data/balance/view.js` の `render.charMask`（`enabled: false` で前の見え方に戻る）。
- フラッシュバックのあいだ、ぼけるのは景色だけにした。数字は顔をよける。
- 煙・吐息（`cloud`）と斬撃（`slash`）が、奥行きのある画面で、ずれた所に描かれていたのを直した（`src/ui/battleFx.js` の `anchorOf`）。
- わざと見えなくするもの（暗闇・夢の霧・吐息の曇り・包囲・その子のシーン・敗北の暗転）と、チャームポイントの絵は、変えていない。
- **新しい演出を足すとき**：`battleFx` の部品なら自動で抜ける（床のものか・体にかかるものかは `fxLayerOf`）。`main.js` の描画に直接足すときは、床のものは `spriteClear.under`、体にかかるものは `spriteClear.pass` を通す。

**確認**：test:logic 259 本（新しく `test-run-leftovers`・`test-char-clear`）・vite build・smoke 全ステージ＋仲間＋儀式、すべて通過。本物の画面で、封印 → 撤退／読み込み直し → 入り直し、のあとに封印が無いことを確かめた。1 コマの重さは +0.5 ミリ秒ほど。

- 注意：`src/main.js` をまた丸ごと入れかえるときは、`spriteClear`・`runEpoch` が残っているかを見る。

### 2026-12-24 未明（Claude Code）ステージ 3 の 15 人の新しいドット絵を組み込んだ

- 元絵 492 枚（15 人 × 髪型 2 つ。`stage3_v2_motions.zip`）が `work/` に入っていたので、`npm run sprite -- build <ID>` で `public/assets/sprites/` のシート 30 枚を作り直した。拘束のコマ（bind_side・bind_down・bind_up）も入った。髪型は 30 種類とも依頼文どおり（loveBunny・kissBunny は、**前の絵のほうが** 2 つ逆だった）。
- 組み込み道具（`tools/build-sprite.mjs`・新しい `tools/sprite-fit.mjs`）に、64×96 ちょうどの絵の調整を足した。元絵は書きかえない（シートに出すときに直す）：
  - 体の大きさ：新しい絵は、耳まで 64×96 に収めてあり、体がほかの子より約 15% 小さく、足の下に 4 画素の余白があった → 同じ大きさ・同じ足の高さに。
  - 腕を広げたコマ（charm の 4 コマ目・bind_up の 1 コマ目など）は、体ごと 1〜3 割小さく描かれていた → 同じ動きのほかのコマとそろえた。
  - 背景（マゼンタ）といっしょにピンク・紫の明るい所が抜けて、体に小さな穴があいていた（ほぼ全部のコマ。shrinkWitch の帽子・手袋、twinAngel のショートパンツ、bigHipBunny のタイツが多い）→ まわりの色で埋めた。輪郭に混ざったマゼンタも抜いた。
- **絵を作る側へのお願い**（次に作る絵・作り直しのとき）：
  1. 背景を抜いてから縮めるとき、**ピンク・紫の服を背景とまちがえて抜かない**（背景の色を広く取りすぎている）。
  2. 腕を広げるコマは、**体を小さくせずに、コマの横幅を広げる**（1 コマが 64 より広くてもよいかは、先に決める）。
  3. **待機（idle）だけ、ほかの動きより頭が小さい**（頭の幅で平均 1 割。loveBunny/curl・pleadBunny/twin は 3 割、kissBunny/high・gooGirl/long は 2 割強）。歩き出すと頭が大きくなって見える。道具では直せないので、idle を、ほかの動きと同じ頭身で描き直すのがよい。
  4. shrinkWitch/long の skill_signature の 2 コマ目に、白い光が描きこまれている（エフェクトは絵に描かない決まり）。

### 2026-12-24（Claude Code）全ステージのマップに、天候・時刻・光を入れた

ユーザーの依頼：「マップの作りこみを上げる。1 ステージの 1 マップずつ。天候や時刻、光源や光の差し込み方も考える」。

- 前は、どのマップも「暗い幕に、灯りの形の穴」で、同じ紫の暗さだった。マップと階から時刻・天候を決めて、「まわりの明るさ × 灯りの色」を画面に掛ける形に作り直した。全ステージ（1〜5・東洋の町・学園）と拠点の、すべてのマップに、1 つずつ場面を決めた。
- **色・時刻・天気の表は `src/data/atmosphere.js` だけ**。見た目だけで、強さ・敵の出方・数値は変えていない。説明と決まりは `docs/map-look.md` の「天候・時刻・光」。
- 新しいファイル：`src/data/atmosphere.js`・`src/ui/atmosphere.js`（空・影・霧・雨・舞うもの・光の絵）・`src/ui/windowLight.js`（窓の形の光）・`src/ui/lampSources.js`（街灯・店の窓・ネオン・提灯・焚き火）・`tools/map-tour.mjs`（同じ条件で全マップを撮る）・`tools/test-atmosphere.mjs`。
- 直したファイル：`src/ui/` の dungeonView・dungeonRealism・manor3d・castleView・brothel3d・academy3d・east3d・districtView・district3d・street3d・meadow3d。
- いっしょに直したもの：草原の木の葉が左右でまっすぐ切れていた（`TREE_W`）／クラブの床と壁の絵が、ほとんど真っ黒だった。
- **注意**：`src/ui/dungeonView.js` を丸ごと入れかえるときは、`atmosFrame`・`drawLightField`・`windowsOf`・`lampLights` の呼び出しが残っているかを見る。消えると、前の「同じ紫の暗さ」に戻る。
- **新しいマップ・窓のある壁を足すとき**：`ATMOS` に 1 行足す（無いと `test-atmosphere` が落ちる）。窓の位置の計算は `windowLight.js` にも合わせる。
- **確認**：test:logic 261 本（新しく `test-atmosphere`）・check:free-names・check:sprites・vite build・smoke（全ステージ・拠点・仲間・儀式・演出の下のキャラ）、すべて通過。重さは、どのステージも約 60 fps（1 コマ平均 2.5〜6.8 ミリ秒）。コマ数の総ざらい（`npm run sweep`）は、見た目だけの変更なので、3 場面（control・bound・climax）だけ。

### 2026-12-24（Claude Code）画面の決まりを作り、メニュー・店・図鑑などを直した

ユーザーの依頼：一般的な Web の画面の決まりを、このゲームに合わせて取捨選択する →「ルールを残して、全て直してください」。

- **決まりは `docs/ui-rules.md`**（名前・文字・色・並べ方・大きさ・部品）。画面を作る・直す前に読む。撮り直しは `node tools/ui-tour.mjs 出力先 [--ui xlarge] [--only 02,05]`。
- **名前をそろえた**：「技能」→「スキル」、「スキルウェブ・雪辱の祭壇・強化の一覧」→「勇者のウェブ」「女の子のウェブ」、「pt」→「ポイント」、「力を呼び戻す」→「レベルを戻す」。コードの中の名前（`skillWeb` など）は変えていない。
- **見た目**：つや・光・飾りの記号・左だけの色の線を外して、平らな色に。「閉じる」はどの画面も右上。くわしい説明は「？」に入れ、値段・失うもの・元に戻せないことは、いつも見えるところに残した。
- **部品（`src/ui/uiKit.js`）**：新しく `tabBar`・`fitBar`、`rowGrid` の `form`、`card` の `help`。`closeButton`・`helpTip` を全画面で使う。
- **前の「強化の一覧」を消した**。効果のある強化は、どれも勇者のウェブで上限まで取れる（計算で確かめた）。前の一覧では、2026-12-16 に効果を無くした 7 つ（心の鎧・果ての耐えなど）も、ポイントを払って買えてしまっていた。ここにしか無かった「堕ちた者の交換所」は、独立した画面にして、勇者のウェブの上のボタンから開く（`gameMenu.js` の `exchange`）。
- **いっしょに直した不具合**：
  - 勇者のウェブ・織り直しの祭壇・全体図・女の子の図鑑・カジノを Esc で閉じると、ポーズが開いていた。
  - 設定の「文字の大きさ」が、武器の棚・鍛錬の柱・案内猫・掲示板と、画面いっぱいの画面に効いていなかった。
  - 文字を大きくすると、ウェブの図で、指した所と選ばれる所がずれていた。
  - 拠点の下のメッセージが「拠点の用事」の帯にかくれていた（`main.js` の `logRect`）。
- 強さ・値段・敵の出方は変えていない。
- **注意**：`src/ui/` の画面のファイルを丸ごと入れかえるときは、Esc の `ev.stopPropagation()` と、`fitPanel`／`fitBar` の呼び出しが残っているかを見る。消えると、上の不具合が戻る。
- **確認**：test:logic 261 本・check:free-names・check:sprites・vite build・smoke（全ステージ・拠点・仲間・儀式・演出の下のキャラ）、すべて通過。画面は、文字「大きい」「とても大きい」で撮って見た。`tools/smoke-browser.mjs` のフラッシュバックの検査は、パソコンが重いと演出が終わってから測っていたので、測ってから撮る順番に直した。

### 2026-12-24（Claude Code）高解像度の新しい絵を組み込み、全シートの輪郭のマゼンタを抜いた

ユーザーの依頼：「work に高解像度版の絵を入れました」「全シートの輪郭のマゼンタを抜いて直してください」。

**1. 新しい絵**

- 25 人 × 髪型 2 つ（ステージ 1 の 10 人・ステージ 3 の 15 人）。1 コマ 216×324。拘束のコマ（bind_side・bind_down・bind_up）も入った。ステージ 3 は、64×96 の粗い絵から置き換わった。
- 甘やかしお姉さん（sweetOnee）は、服が変わった（薄紫の毛皮とボディスーツ → 花飾り・白い肩かけ・桃色のドレス）。シーフちゃんは、猫耳 → 大きなリボン。依頼文（`docs/girls/prompts/stage1/`）は前の服のまま。
- `work/gooGirl/bob/scale.json`（12-11 に、前の絵のために置いた 0.9 倍の指定）が残っていて、髪型の片方だけ小さくなった → `scale.old-2026-12-11.json` に名前を変えて外した。**絵を入れかえたときは、古い `scale.json` が残っていないかを見る。**

**2. 組み込み道具（`tools/build-sprite.mjs`・`tools/sprite-fit.mjs`）が、元絵の傷を直すようになった**

元絵は書きかえない。ログに「元絵の傷を直しました：…」と出る。

| 傷 | 直し方（`sprite-fit.mjs`） |
|---|---|
| 輪郭に、背景のマゼンタが混ざっている | `unmixRim`：混ざった割合を計算して、混ざる前の色に戻す。`dropHalo`：黒い輪郭の外に付いた桃色の点を消す |
| 背景に近い色の服が、背景といっしょに抜けていた（床が透けて見えた） | `keyBackground`：外側とつながった所と、囲まれた「背景の色そのもの」だけを抜く。`fillHoles`：残った抜けを、まわりの服の色で埋める |
| 腕と体の間・しっぽの輪の中など、本当のすき間 | あいたまま。まわりが黒い輪郭で囲まれているか（`isDamage` の `lined`）で見分ける |

- 子ごとの指定は `src/data/spriteStyle.js`：`CLOTH_FILL`（goldEmpress の待機の服は、背景と同じ色で塗られている）・`CLOTH_LOOSE`（紫の帽子や手袋が抜けやすい 8 人）・`LACE_IDS`（透けるのが正しい whiteSucc の羽）。
- 結果：輪郭のうち濃いマゼンタの割合は、全シートの平均で 34% → 5%（残りは、紫の服の輪郭など、もともとの色）。床が透けていた服は、goldEmpress・soleImp・shrinkWitch・glassSaint・bigHipBunny・fanserviceIdol・tongueFiend・crestGal など、約 40 シートで直った。
- 元絵のあるシート 253 枚を、全部作り直した。12-18 に直した「広げた腕・羽・しっぽが、コマの端で切れる」も、まだ届いていなかった 118 枚に入った。絵のファイルは合計 62 MB → 72 MB。
- 作り直していないもの：髪型の名前が付いていない古い 4 枚（hero・priest・mage・gyousyoumaid）。髪型つきの絵がある。
- `SPRITE_OUT=フォルダ` を付けると、ゲームの絵を変えずに、別の所へ試しに作れる。

**絵を作る側へのお願い**：

1. **背景の色（#ff00ff）に近い、明るい桃紫を、服・飾りに使わない**（少し暗い紫か、白っぽい桃色にする）。いちばん困っているのは goldEmpress の待機の服。
2. 腕を広げるコマは、体を小さくせずに、コマの横幅を広げる。
3. shrinkWitch/long の skill_signature に、光を描きこまない。

**髪型の名前と絵のちがい（前からある）**：ステージ 3 は、選ぶ画面の名前（`girlLooks.js` の label）と、絵の髪型がちがう子が多い（絵は依頼文どおり）。例：kissBunny の「ハイポニーテール」はボブ、「ショート」はツインテール。gooGirl の「ボブ」はツインテール、「ロング」はボブ。→ 2026-12-24 に、名前を絵に合わせて直した（末尾の節）。

## 2026-12-24（Claude Code）遠くのピントぼけ・灯りのにじみの試作（森・雨の裏通りの 2 か所だけ）

- ユーザーが見つけた `hd2d-world-builder`（HD-2D のマップを AI に作らせる手順書）は、組み込んでいない。描き方がちがい（Three.js・Godot）、手で決めた野外のマップ向きのため。見せ方だけを、自前の描画で作った。
- **遠くのピントぼけ**：主人公から 6 マス先より奥の、空・木・建物・床だけをぼかす。手前の物と、遠くにいるキャラは、くっきりしたまま。
- **灯りのにじみ**：ネオン・街灯・月明かり・蛍など、本当に明るい所だけが、まわりへにじむ。キャラの上では弱める。
- 設定 →「演出」→「遠くのぼけと灯りのにじみ」で切れる（`settings.mapLens`。はじめは入）。
- ファイル：`src/data/lens.js`（表）・`src/ui/lens.js`（描く）・`src/ui/dungeonView.js` の `drawPersp`（呼ぶ所）・`tools/test-lens.mjs`。決まりと重さは `docs/map-look.md` の先頭。
- **まだ試作**：ほかのマップへ広げるかどうかは、ユーザーの返事待ち。

## 2026-12-24（Claude Code）ピントぼけを全マップへ・主人公を隠す壁・端の透ける壁・奥の途切れる床

ユーザーの依頼：上の試作を「全てのステージにも広げてください」。あわせて、壁で主人公が隠れすぎる／端の壁が透けて不自然／奥で床が途切れて、そこから背景が続く、の 3 つを直す。上の節の「まだ試作」は、これで終わり。

**1. 遠くのピントぼけ・灯りのにじみ**：全マップと拠点（地下にいるあいだは無し）。マップごとの強さは `src/data/lens.js`。白い床や昼の空のような広く明るい面は、にじませない（食堂・保健室などで、床が真っ白に飛んだため）。

**2・3. 手前の壁**：マスごとに薄くするのをやめた。壁・木・建物はいつも不透明に描き、主人公・女の子・仲間のまわりだけを、やわらかい楕円で溶かす。

| ファイル | 役目 |
|---|---|
| `src/ui/wallMelt.js`（新） | どこを、どれだけ溶かすか。`glScene.js` のシェーダーと同じ式 |
| `src/ui/meltLayer.js`（新） | 2D で描く背の高い物（桜・灯籠・傘・鳥居・社・渡り廊下）を、同じように抜く |
| `src/ui/dungeonView.js` | 溶かす所を集めて渡す。溶けた壁の下の切り口（`drawWallFoot`） |

**4. 奥の終わり**：奥の 3〜4 行は、薄くせずに、空と同じ色のもやへ溶かす。部屋の中は闇へ沈む。

**測った結果**（`node tools/hero-visible.mjs`。57 マップ × 40 か所で、主人公の体の何割が見えているか）

- 平均 94.0% → 98.4%。8 割も見えない場所は 2,280 か所のうち 206 → 26（このあと桜と渡り廊下も直したので、今はもっと少ない。全マップの測り直しはしていない）。
- 残りは、仲間が手前に立っている、門のアーチの真下、など。
- 1 コマの重さ：壁の変更は、前とほぼ同じ。ぼけとにじみで、約 1 割増える（設定で切れる）。桜並木は、別の直しで 85 → 17 ミリ秒。別のゲームが動いているパソコンで測ったので、比べる目安。

**いっしょに直した、前からの不具合**：夢見の屋敷の食堂で、鏡を描くたびに、絵の設定が 1 つ戻し忘れられていた（`dungeonRealism.js` の `drawMirrorPersp`）。歩き回るとマップ全体がどんどん薄くなり、真っ黒になった。

**確認**：test:logic 263 本・check:free-names・check:sprites・vite build、すべて通過。smoke は全 7 ステージ。

- smoke の「主人公の足もとのクリック」は、歩いている途中に測ると 1 マスずれて、前の版でもたまに落ちていた。着いてから測るように直した。
- smoke の「大階段を上りきって上の階へ」が、通しで 5 回流したうち最初の 1 回だけ落ちた（続く演出の検査 3 件も落ちた）。原因は不明。同じ操作を別に 78 回しても出ない。次に出たら、時計を止めた理由がエラーの文（`paused`・`log`）に出る。

**注意**

- マップを足したら、`data/atmosphere.js` と `data/lens.js` の両方に足す。
- 主人公を隠しうる 2D の置き物を足したら、`dungeonView.js` の `propA` か、`MELT_PROPS`（`meltLayer.js`）を通す。
- 決まりの全部は `docs/map-look.md` の先頭。
- 残り：夢見の屋敷の庭は、生け垣の絵が前から重い（今回とは無関係。未着手）。

## 2026-12-24 夜（ChatGPT（Codex）・Claude Code）テストの一時フォルダをためない・髪型の名前を絵に合わせた

**1. テストの一時フォルダ（ユーザーが Codex に依頼。この変更は、残したまま進める）**

- SSD に、ブラウザを使うテストの一時フォルダが約 112 GB たまっていた。`tools/browser-run.mjs`（新）が、起動したブラウザ・サーバーと、専用の一時フォルダを、終わったとき・エラー・Ctrl+C のどれでも片付ける。`smoke-browser`・`browser-check`・`proof/harness`（proof・sweep・map-tour・ui-tour・hero-visible の土台）が使う。テストは `tools/test-browser-run.mjs`。
- Claude Code が 1 か所だけ足した：パソコンが混んでいると、Chrome のロックが片付けの待ち（約 7 秒）より長く残り、proof がフォルダを 1 つ残して、場面は正しく撮れたのに失敗（終了コード 1）で終わった。ロックのあいだは、間をあけてやり直す（`removeWhenUnlocked`）。
- もう 1 か所：`browser-check` が、いつも「開発サーバーが起動しない」で止まっていた。サーバーの出力は、色の記号が `Local` と `:` の間にはさまるので、`Local:` では見つからない。`Local` だけを探すように直した（前からあった待ち損ねで、前は 15 秒むだに待ってから進んでいた）。
- **ブラウザを使う道具を足すとき**：自分で `mkdtemp` と `spawn` をせずに、`browserRun` を使う。`tools/se-level.mjs` は、まだ自前の片付けのまま。

**2. 髪型の名前（`src/data/girlLooks.js` の label）**

- ステージ 3 の 14 人（hypnoSister のほか全員）と、ステージ 1 の 5 人（kissDevil・jitoMaid・fallenSister・pinkBreathImp・bustSuccubus）の名前を、いまの絵に合わせた。絵・ID・セーブは変えていない（選んである髪型は、そのまま）。
- ID は前の絵のときのまま（例：kissBunny の `high` はミディアム、`short` はツインテール）。ファイル名とセーブに使うので、変えない。
- `tools/test-girl-looks.mjs` が、画面の名前と、依頼文の髪型の種類がちがうと落ちる。**絵を入れかえて髪型が変わったときは、label も直す。**
