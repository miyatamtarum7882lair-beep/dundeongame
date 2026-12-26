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

## 続く姿と、スキルの姿（2026-12-26）

- **続く姿**：拘束（`bound`）・抱きつき（`bind_*`）・倒れている姿は、状態から決まる。`src/battle/combat.js` の `holdTag(子)` が答える。被弾などの 1 回きりの動きが終わると、見た目の側（`src/ui/dungeonView.js` の `update` → `src/main.js` の `holdPose`）が、同じコマのうちにその姿へ戻す。続く姿を新しく足すときは、`holdTag` に条件を足す。
- 続く姿のあいだに被弾したら、体がびくっと弾む（`balance/battle.js` の `hitSquash.held`）。
- **スキルの姿**：`src/data/runSkills.js` の `SKILL_POSE`。いまは、ある絵の使い回し（放つ技＝手を突き出す、守り・集中＝腕を組む、祈り＝座って目を閉じる、冷や水＝のけぞる、駆け抜け＝走る、跳ぶ技＝足を開いて跳ねる）。専用の絵が届いたら、表の `tag` を替える。新しいスキルを足したら、この表にも足す（武器技は、自分で `swingPose()` を呼ぶ）。
- 主人公が手を振る絵は、`swingPose(dx, dy)` で出す（向いているほうの絵になる）。`attack_side` を直に書かない。`heroSwing` は別もの（空振りの一撃。ターンを使う）。
- 攻撃・構え・座る姿の余韻は、歩き出したらそこで終わる。のけぞり（`hit`）は、押されて動くことがあるので、そのまま。

## テスト

`tools/test-walk-view.mjs`（足の出方・左右のずれ）・`tools/test-walk8-docs.mjs`（依頼書と人形）・`tools/test-hero-pose.mjs`（続く姿・スキルの姿・跳ぶ弧）。
