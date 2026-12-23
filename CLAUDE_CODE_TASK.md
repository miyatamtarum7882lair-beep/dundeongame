# Claude Code への指示（2026-12-23）

まず `AI_HANDOFF_CURRENT.md` を読んでください。それが現行の引き継ぎ入口です（旧来の `AI_HANDOFF_*.txt` と `ENEMY_IMPLEMENTATION_PLAN.md` は旧世代の資料です）。

## 現在の状態（前提）

- 学園の「胸で管を挟む」演出4種（pafu／bustPress／bustScale／cleavage）に、動きのパターン（`src/ui/tubeBust.js` の `pattern`: lift／press／rock／drape）と、手の素材枠（`src/ui/chestArt.js` の `hand_side`／`hand_top`／`arm`）が入っています。
- **手の表示はユーザーの指示で一時的にオフ**です。`src/ui/chestArt.js` の `HANDS_ON = false` が全体のスイッチで、`drawChestHand` と天秤の腕組み描画がこれを見ています。素材・配置コード・パターンは消さずに残してあります。**勝手に true に戻さないでください**（再開はユーザーの指示があったときだけ）。
- 胸の柔らかさ・重み・管の弾力（Jiggle／ChestSway／tubeFlex）などの動きの改善は有効なままです。こちらは戻さないでください。
- データの正本は `src/` です。`mdungeon_pack` は凍結したアーカイブなので、移動・削除・編集をしないでください。
- 参考資料（`参考（胸）`、`参考用です`、`参考motion`、`圧縮` フォルダ）は GitHub にプッシュしないでください。

## お願いしたい作業

1. **スモークテストの失敗1件の切り分け**
   `tools/smoke-browser.mjs` の実行で「堕ちた子の立ち姿から一枚絵の設定が開かない」という失敗が1件出ています（2026-12-22 時点で未切り分け）。再現して、原因がテスト側か実装側か特定し、実装側なら修正してください。
2. **ドット絵の依頼文の再生成と差分確認**
   `node tools/sprite-prompts.mjs` を実行し、`docs/girls/prompts/` の差分を確認してください。ポーズのバリエーション表（`src/data/spriteStyle.js` の部位別バリエーション）と折衷案デザイン（`src/data/portraitRefs.js`）が反映された再生成です。意図しない差分（固有ポーズの消失など）があれば報告してください。テスト `test-sprite-prompts` も通してください。
3. **不足コマの検出をテストに組み込む**
   現状の不足（2026-12-22 調査）: 拘束コマ bind_side／bind_down／bind_up が47人分未作成、`yuFox` の skill_clone が1件不足。この検出を `test:logic` の流れで定期的に確認できる形にしてください（不足は「失敗」ではなく一覧として出す形が望ましいです。制作は GPT 側の作業なので、コード側は検出まで）。
4. **巨大モジュールの段階的分割（余力があれば）**
   `src/main.js`（約3,600行）と `src/ui/dungeonView.js`（約5,300行）が単一ファイルとして大きいです。挙動を変えない範囲で、関心ごと単位の切り出しを少しずつ進めてください。1回ごとに `test:logic` とスモーク（`npm run smoke`）を通し、初期化順序に依存する部分（main.js 冒頭の import 群と生成順）には特に注意してください。大きな一括分割はしないでください。

## 進め方

- 変更は小さく分け、各作業ごとに `npm run test:logic`（check:free-names 込み）が通ることを確認してください。
- 作業結果は `AI_HANDOFF_CURRENT.md` の末尾に日付つきで追記してください（Muse 側と共有するため）。

---

# 追加指示（2026-12-23、モジュール分割の続き）

第1弾（baseTools.js への切り出し）は確認済みです。きれいな切り出しでした。同じ進め方で次をお願いします。

## 第2弾：命乞い（beg）まわりを `src/ui/begTools.js` へ切り出す

対象は main.js の約3238〜3410行の一群です。

- `begBtn` のクリック配線、`let begView` の状態、`tryBreath`、`begReady`、`openBegView`、末尾のキー処理（beg キー）
- `exploration.on('begRequest', ...)` の接続は main.js 側に残し、返り値の `openBegView` を呼ぶ形でよいです

この一群が良い理由： 状態変数 `begView` の参照がこの一群の中だけに閉じています（main.js の他所からは参照されていません。Muse が確認済み）。

進め方：

- baseTools と同じ factory 方式（`createBegTools({ ... })` が `{ tryBreath, begReady, openBegView }` を返す）にしてください
- `begView` の状態は新しいモジュールの中に閉じ込めてください
- 注入する依存： B、clock、combat、exploration、floatLog、timeMode、inputGate、aim、recapView、begBtn。`titleActive` と `atBase` と `canExplore` は main.js 側の状態・関数なので、関数として渡してください（`isTitleActive()` など）
- 呼び出し側の差し替え： handleInput 内の breath 処理（約2617行）、HUD のボタン（約2792行）、begRequest の接続（約3304行）
- 挙動は変えないでください。台詞データ（BEG_OPEN／BEG_THINK）は combatLimit.js からの import のままです

## 第3弾（第2弾のあとで）：拠点まわり

`showBaseCamp` から `baseDockState` までの一群（約1737〜2065行、約330行）が次の候補です。ただし画面遷移（タイトル・ステージ入場）との相互参照が多いので、第2弾より慎重に。相互参照はコールバック注入で解いてください。無理に1回で終わらせず、分割して構いません。

## 確認

- 各弾ごとに `npm run test:logic` と `npm run smoke` を通してください
- 結果は `AI_HANDOFF_CURRENT.md` の末尾に日付つきで追記してください
- 手の表示（`HANDS_ON = false`）は戻さないでください（再開はユーザーの指示時のみ）
