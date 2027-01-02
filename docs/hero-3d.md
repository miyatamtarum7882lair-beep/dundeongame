# 主人公の絵：立体から書き出したドット絵（2027-01-02）

主人公（`hero.a`）の絵は、Blender の立体を写して、ドット絵に塗った物。**ゲームは、いままでどおり PNG と JSON を読むだけ。** 遊ぶのにも、ゲームを作り直すのにも、Blender と Python は要らない。

利用者の決定（2027-01-02）：「ゲームに入れましょう」「ドット絵を３dで忠実に再現するというより、ドット絵を基に、さらなる絵の質の向上も狙っています」。

- **変えない**：顔・髪・服と色・頭身（約 4 頭身）・背の高さ・歩く速さ・当たりの時刻。
- **元の絵より良くしてよい**：間のコマ、足と体の重さの乗り方、コマとコマのつじつま（例：前の絵は、攻撃のあいだ足が動かず、横歩きの奥の脚が一度も前に出なかった）。

## 何が変わったか

| 動き | 手で描いた絵 | いま |
|---|---|---|
| 歩き（5 つの向き） | 1 周 4 コマ（ちがう絵は 3 枚） | 12 枚。上着のすそが少し揺れる |
| 攻撃（横・奥・手前） | 横 6 枚・奥と手前は 2 枚。足は動かない | どれも 10 枚。足を踏み込み、後ろのかかとが上がり、立ち姿へもどる |
| 立ち姿（5 つの向き） | 1 枚 | 息をする 3.2 秒のくり返し（32 コマ。ちがう絵は 12〜16 枚） |
| 防ぐ・のけぞる・逃げる・捕まる・倒れる | 1 枚ずつ | **手で描いた絵のまま**（開いた手や口が、よく描けているため） |

## シートの形（`public/assets/sprites/hero.a.png`・`hero.a.json`）

メイドのポーズ集（`public/assets/profile/`。[sprite-life.md](sprite-life.md)）と同じ、段に分けた形。

- 1 コマ 160×192。1 枚の横長にすると、GPU に置ける大きさ（16384 画素）を超えるので、76 列で折り返して 3 段にしてある。
- `profile.columns` が列の数。**コマの場所を `コマ × 幅` で求めない。** `src/ui/spriteSheet.js` の `frameAt(sheet, frame)` を使う（1 段のシートでも同じに使える）。
- `profile.cycles`：歩きと立ち姿の、コマの並び。歩きは前半が右足の 1 歩・後半が左足の 1 歩。`idleSec` は立ち姿の 1 周の秒。
- 0〜37 は、手で描いたシートと同じ絵・同じ番号。そのうちゲームに出るのは 28〜32（防ぐ〜倒れる）だけ。梯子・落ちる・跳ぶあいだの脚も、`profile.cycles` から取る（`src/ui/spriteActor.js` の `strideFrame`。番号を直に書くと、そこだけ手で描いた絵にもどる）。
- 攻撃の間のコマは `attack_side_more`・`attack_down_more`・`attack_up_more`。`at` が、それぞれのコマの始まる秒（はじめの 0 は構え）。**0.12 が当たり**（`B.heroSwing.hit`）で、数字・音・ヒットストップと同じ時刻。選ぶのは `src/ui/swingFrames.js`。
- `profile.sameEyes`：息と歩きのどのコマでも、目のまわりの絵が同じ、という印（頭が 1〜2 画素動くだけ）。視線とまばたきの絵を、並びのはじめのコマで 1 回だけ作り、ずらして使う（`src/ui/spriteLife.js`）。コマごとに作ると用意が間に合わず、立ち止まったあとの 3 秒ほど、視線が 1〜4 回ずつ正面へもどって、ちらついた。
- `eyes`：まばたきの目の場所。立体から書き出したコマは、顔の見える物の全部に書いてある（手で描いた 0〜37 は、0・1・10・14 だけ）。

## 直すとき

元の立体と道具は `work/claude/hero-3d/`（git の外。**この PC にだけある**）。Blender は持ち運び版 5.2.6。いまゲームに入っている版は `out/g20`（部品は `snap24/`）。

1. 直す所：動き `snap24/move/motion.py`（と `smooth/motion/motion.py`）・形と服の塗り `snap24/body/`・頭 `snap24/head/`・手 `snap24/hands/`（指の線は `finger_lines.py`）・攻撃と歩きのしわ `snap24/paint/`。
2. 1 つの向きだけ、すばやく見る（1 分ほど）：`bash probe/qp.sh out/試し snap24 side`（`side`・`back`・`front`。歩きは `ONLY=walk` を付ける）。
3. 全部を作る（2〜5 分）：`bash build.sh snap24 out/名前`。点検の結果は `out/名前/log/`。`rows-check.log` の終わりが「ぜんぶ合」であること。
   - **体か頭の形を変えたら、立ち姿の書き出しも先にやり直す**：`FROM=snap24 bash idle/go.sh 名前 render` → `bash build.sh snap24 out/名前 idle/out/名前/r`。3 つめを渡さないと、立ち姿だけ前の形（`idle/out/g4t/r`）のままになる。
4. `out/名前/rows/hero.a.png` と `hero.a.json` を `public/assets/sprites/` へ写す。
5. 攻撃のこぶしの場所が変わったら、槍の突きの出どころ（`src/data/bladeLooks.js` の `PIERCE`）も合わせる。`node tools/test-hero-blade.mjs` が、絵のこぶしのまん中と比べる（当たりは 4 画素・腕が出るときは 6 画素まで）。
6. 下の「確かめ」。

シートを作る道具（`tools/build-sprite.mjs`・`sprite-eyes`・`sprite-walk`・`sprite-stand`）は、このシートを見つけると断る。手で描いた絵だけのシートにもどすときは `npm run sprite -- build hero a --drawn`。もどすと `test-model-sheet` と `test-hero-blade` が落ちる（立体の絵であることと、こぶしの場所を見ている）ので、その 2 つと `PIERCE` も直す。

## 確かめ

- `node tools/test-model-sheet.mjs`（絵の大きさ・段・タグ・並び・目の枠・当たりの秒・梯子と落ちるあいだの絵・道具が書き直さないこと）
- `node tools/test-eye-share.mjs`（`sameEyes` の印が本当か・立ち止まって横を見ているあいだ、視線が正面へもどらないこと）
- `node tools/test-attack-more.mjs`（コマの順番と秒。3 つの向きで、頭の大きさ・足が浮かない・胴の穴・当たりで腕が伸びる）・`node tools/test-cast-sheets.mjs`（背の高さ・足もと）
- 手で描いた絵と画面で比べる：`PROOF_SPRITES=work/claude/hero-3d/drawn npm run proof -- cast --out work/proof/drawn` と、付けないもの。
- 前の絵・前の版と、動かして見くらべる：`work/claude/hero-3d/page/hero.html`。作り直すのは、`work/claude/hero-3d` で `node page3.mjs 出す.html "名前=シートのフォルダ" …`。
- 本物のゲームで撮る（はじめのフォルダで流す）：`node work/claude/hero-3d/shot/swing.mjs 出す先 fist,spear side,up,down`（攻撃）・`shot/ladder.mjs 出す先`（梯子・落ちる）・`shot/gaze.mjs 出す先`（立ち止まって見ているあいだの視線）・`shot/places.mjs 出す先`（拠点・メニュー・拘束・小さくなった姿）。

## まだのこと（頼まれたら）

- 防ぐ・のけぞる・逃げる・捕まる・倒れるを、立体で動かす。
- 髪の揺れ（歩き・攻撃）。いまは、頭と一緒に動くだけ。ゲームの髪のずらし方（`spriteLife` の `swayPixels`）を歩きに掛けるのは、試してやめた（短い髪なので、形はほとんど変わらず、後ろ髪のふちが崩れるだけ）。やるなら、立体の毛先を動かす。
