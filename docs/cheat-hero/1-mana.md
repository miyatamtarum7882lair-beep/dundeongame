# 仕事 1：魔力と、スキルの消費

全体は [README.md](README.md)。

**やること**：魔力（`mana`）を作り、スキルの待ち時間を、魔力の消費に置きかえる。敵の技とこぼれ技で、魔力を奪えるようにする。

## いまの作り

| もの | 場所 |
|---|---|
| スキルの待ち時間 | `src/battle/combatSkills.js` の `skillCooldown`・`skillWait`・`skillTick`・`skillBlocked`・`heroSkill`。残りは `currentRun.skillCd` |
| 待ち時間の数 | `src/data/balance/systems.js` の `runSkills.active[ID].cooldown` |
| 待ち時間を使うほかの所 | `src/battle/combatBreath.js`（深呼吸）・`src/battle/combatEscalation.js`（女の子に写し取られる）・`src/app/firstTips.js`・`src/ui/statusView.js`・`src/ui/hudSlots.js`・`src/ui/hud/slotIcon.js`・`src/ui/hud/slotTips.js` |
| 待ち時間を縮めるもの | 技能「早い立ち直り」（`quickMind`）・レリックの砂時計（`sandGlass` の `skillCdMul`） |
| 左上のバー | `src/ui/hud/heroBars.js` の `HERO_BARS`。減ったときの演出は `src/ui/hudBarFx.js` |

## 魔力のしくみ

- `currentRun.hero` に `mana`・`maxMana`。満タンで冒険を始める。
- 数（仮。`B.mana` を新しく作る）：最大 100・回復は 1 ターンに 2。
- 回復は、我慢とちがい、敵が近くにいても止めない。止まるのは、拘束されているあいだだけ。拘束は秒で進むので、回復させると、待つほど得になってしまう。
- しくみは新しいファイル `src/battle/combatMana.js` に置く。使う・戻す・奪われる・こぼれる、の 4 つを、ここだけで行う。

## スキルの消費

- `cooldown` を `mana` に置きかえる。**消費 ＝ いまの待ちターン × 2**（飛び退き 16・踏み込み斬り 16・旋風斬り 28・閃光 36・聖なる結界 48・雷鳴 60）。深呼吸も同じ決まりで。
- 1 つのスキルだけを使い続けるなら、使える回数はいまと同じ。ちがうのは、満タンなら続けて使えること。
- `skillBlocked` のわけは「魔力が足りない（あと 12）」のように、足りない数を出す。
- スキルのレベルが上がると待ち時間が縮んでいた分は、消費が減ることに読みかえる。早い立ち直りと砂時計も同じ。
- **気をつけること**：閃光・封印の印・気配消しを続けて使って、敵をずっと止められないか。満タンから、自動回復も入れて、止め続けられるのは長くて 6 ターンまで。越えるなら、そのスキルの消費だけを上げる（新しい決まりは足さない）。

## 魔力を吸う技

- 新しい表 `src/data/manaSkills.js` に `技の ID: 奪う割合`（最大値に対して）を並べる。まずは 20〜30 の技。いまある技に足す。新しい技は作らない。
- 選び方：吸精・魅了・術の技から、女の子 1 人に 1 つまで。どのステージにも 2〜3 人はいるように。魔女・シスター・魔性の子を先に。
- 1 回で奪うのは、最大の 10〜25%。魔力が 0 なら、何も奪われない（我慢や経験値に振りかえない）。
- 直接は攻めない技（`src/data/indirectSkills.js`）には付けない。
- 当たりの処理は `src/battle/enemy/stageHits.js`。我慢の数字とは別の色で「魔力 -12」を出し、技の説明（図鑑・敵を調べる）にも一言入れる。
- 女の子の側の得は付けない。

## 魔力がこぼれる

- 新しい種類 `mana` を `src/battle/spill/common.js` の `SPILL_LOOK` と、ふつうのまき散らしでこぼれる能力 `STAT_KINDS` に足す。床の印は `src/ui/view/goo.js`。
- 1 粒で最大の 8〜15%。拾うと、その分が戻る。女の子が拾うと消えるだけ。
- こぼれるのは、こぼれ技（`src/data/spillSkills.js`）と、拘束中のまき散らし。

## 画面

- 魔力のバーは、左上のバーの場所に置く。仕事 2 で HP がなくなるまでは、3 本並べてよい。
- スキルの枠は、残りターンの代わりに、消費の数を小さく出す。足りないときは暗く。
- 色は、我慢の水色とまちがえない紫〜藍。言葉は、どこでも「魔力」だけ（MP・マナと書かない）。

## 直す文

`src/data/runSkills.js`（早い立ち直り）・`src/data/relics.js`（砂時計）・`src/data/guide.js`・`src/data/firstTips.js`・`src/ui/hud/slotTips.js`。`クールダウン` で全体を探す。

## 終わりの目安

- `tools/test-mana.mjs`：使うと減る・足りないと使えない・ターンで戻る・拘束中は戻らない・上限を越えない・技で奪われる・こぼれて拾える・古いセーブで満タンになる。
- `tools/simulate.mjs` のボットも、魔力を見てスキルを使う。40 回流して、使った回数が、いまの 1 回 25〜39 回から大きく離れていない。
- `src/` に `skillCd` と `クールダウン` が残っていない（古いセーブの読みかえは別）。
