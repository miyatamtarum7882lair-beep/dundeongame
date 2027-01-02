# 仕事 4：主人公の正面と背面の攻撃を 6 コマに

> **やめた（2027-01-02）。** 主人公は、立体から書き出した絵になった（[../hero-3d.md](../hero-3d.md)）。この仕事はしない。考え方と測った数の記録として残す。

全体は [README.md](README.md)。

**やること**：横の攻撃（6 コマ）と同じなめらかさを、正面と背面にも付ける。腕が手前や奥を向くので、関節曲げでは作れない。**GPT に描いてもらう**（2 枚）。

**触ってよい場所**：`tools/pose-doll.mjs`・`docs/girls/prompts/`・`src/data/motions.js`・`work/codex/hero-attack/`・届いた絵の組み込み（`public/assets/sprites/hero.a.*`）・テスト。

## いまのしくみ

- 横は `attack_side`（2 コマ）と `attack_side_more`（5 コマ）。くわしくは [../hero-blade.md](../hero-blade.md) の「6 コマの攻撃」。
- 見せるコマは `src/ui/swingFrames.js` の `moreFrame` が選ぶ。`<攻撃のタグ>_more` があれば、正面（`attack_down`）・背面（`attack_up`）でも、そのまま働く。**秒は変えない**（当たりは 0.12 秒）。

## 流れ

1. `attack_down_more`・`attack_up_more` を `src/data/motions.js` に登録する（`attack_side_more` の行と同じ形。`MORE_SHEETS` にも）。無くても動くこと。
2. 人形に 5 つの姿勢を足す：踏み込み・腕が半分・当たり・振り抜き・戻し。正面と背面の 2 向き。振るのは右手で、拳。
3. 依頼文と見本を作って、**止まる**。1 枚に 5 コマ、横 1080×縦 324。見本に、いまの `attack_down`・`attack_up` の 2 コマも付けて、構えと振り抜きをそろえてもらう。
4. 絵が届いたら、背の高さ・頭の大きさ・使う手・足の裏の行を確かめて組み込む。

## 終わりの目安

- 当たりのコマが、数字・音・ヒットストップと同じ時刻に出る（`tools/test-hero-blade.mjs`・`tools/test-attack-more.mjs`）。
- 刃の絵と、腕の先がずれない。奥へ振る刃は体のうしろのまま。
- `npm run proof -- cast hit` で、前と後を比べる。`npm run check` を通す。

## 利用者に見せる物

`work/codex/hero-attack/` に：3 つの向きの攻撃の GIF（前と後。実際の速さと 4 分の 1）。
