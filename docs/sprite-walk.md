# 歩きの見え方と 8 方向（2026-12-26）

## 足の出し方

- 見た目の場所（マス）が動いたぶんだけ、足を出す。1 歩ごとに、右足と左足を替える（`src/ui/spriteActor.js` の `gaitStep`・`walkFrame`）。
- 数値は `src/data/balance/battle.js` の `gait`。1 歩は 0.2 秒以上・1 マス以上。はじめの 7 割で足を出した絵、残りは立ち姿。
- 1 マスだけの移動でも、動き出したコマから足が出る。次の 1 マスでは、反対の足。
- 足を出さない動き（`src/ui/dungeonView.js` の `carried`）：ワープ・滑る床・主人公が引き寄せられる／運ばれる・階の移動。
- 前は「動いてから 0.1 秒」の印で見分けていて、1 マス（0.12 秒）の途中で毎回切れ、足の出た絵がほとんど出なかった（主人公で 0〜5%）。いまは約 6 割。

## 左右のずれ

- コマは「床に着いている足」の真ん中でそろえてある。片足を上げたコマは、体ごと横へずれる。
- `tools/sprite-walk.mjs` が、立ち姿と頭の場所がそろう量を測って、シートの JSON に `walkDx { コマ: 右へ動かす画素 }` と書く。描くときに戻す（左向きは反対へ）。
- `npm run sprite -- build` が、シートを作ったあとに書く。手で測り直すときは `node tools/sprite-walk.mjs`、目で見るときは `--sheet 出す先.png hero.a`。

## 8 方向

- 絵は `walk_diag_down`（斜め前・右下向き）と `walk_diag_up`（斜め後ろ・右上向き）の 2 枚。左向きは反転。1 枚に 3 コマ（立ち姿・右足が前・左足が前）。
- **無くても動く**：無い子・無い向きは、横の絵のまま。攻撃などのほかの動きは、いままでどおり 4 方向。
- 増やすとき：`src/data/motions.js` の `CHARACTER_MOTIONS` に 2 つ足す → `node tools/walk8-docs.mjs <ID>` で依頼書（`docs/girls/prompts/walk8/`）→ 届いた絵を `work/<ID>/…/` に置いて `npm run sprite -- build <ID>`。
- 依頼書の見本の人形は `tools/pose-doll.mjs`。比率は主人公に合わせてある（`--check 出す先.png` で、いまの絵に重ねて確かめる）。
- 届いたら確かめること：右足と左足が替わっているか・頭の大きさが横の絵と同じか・斜め前の立ち姿のまばたき（`node tools/sprite-eyes.mjs --sheet`）。

## テスト

`tools/test-walk-view.mjs`（足の出方・左右のずれ）・`tools/test-walk8-docs.mjs`（依頼書と人形）。
