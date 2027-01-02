# docs の目次（2026-12-04）

設計メモの一覧です。「日付」はそのメモを最後に更新した日（git）。
数値は、どのメモでも `balance.js の ◯◯`（`B.◯◯`）と書いてあります。2026-12-04 から、中身は `src/data/balance/*.js` に分かれています（`B` の使い方は同じ）。

## いまの方針

| メモ | 中身 | 日付 |
|---|---|---|
| [../AGENTS.md](../AGENTS.md) | どの AI にも共通の決まり（命令・してはいけないこと・分野ごとの決まり） | 2026-12-31 |
| [teamwork.md](teamwork.md) | Codex・Claude Code・Muse・GPT で分けて進めるときの決まり（別の作業場所・分け方・頼み方） | 2026-12-29 |
| [cheat-hero/README.md](cheat-hero/README.md) | チート勇者の作り直し。**仕事 6 まで実装。仕事 7（音）は、Codex の版を取り下げて作り直した（続き 112。[se-master.md](se-master.md)）。** Lv9999 とウェブ全部開放で始まり、レベルが体力の代わり。魔力・ゲージ・勇者のウェブ・雪辱ポイント・はじめから・結末・アイテム・音の 7 つの仕事（Codex 向け） | 2026-12-31 |
| [sprite-upgrade/README.md](sprite-upgrade/README.md) | ドット絵の動きと光の向上（仕事 1 は実装済み・確認待ち）：灯りの側の縁を光らせる・向き替えに斜めの絵をはさむ。主人公の歩きと攻撃の描き直し（仕事 3・4）は、立体から書き出した絵にしたので、やめた。測った数と、使わないと決めた道具 | 2027-01-02 |
| [rework-plan.md](rework-plan.md) | 作り直しの方針（敵の女の子・ドット絵・スキルウェブ・RP）。新しいチャットへの引き継ぎ | 2026-12-01 |
| [webgl-plan.md](webgl-plan.md) | 描画を WebGL へ移す計画（絵は Canvas 2D、遠近の貼り付けだけ GPU） | 2026-12-04 |

## 実装済みのしくみ（コード・数値・テストの場所つき）

### 戦闘・責め
| メモ | 中身 | 日付 |
|---|---|---|
| [limit.md](limit.md) | 我慢と限界のゲージ・管とオーブ | 2026-12-31 |
| [defense.md](defense.md) | 防御力：削られる我慢だけを減らす能力。上がるもの・下がるもの・守りくずれ・勇者のウェブの守りの道・女の子の側 | 2026-12-31 |
| [burst.md](burst.md) | 暴発と、絶頂の溜め | 2026-11-20 |
| [harvest.md](harvest.md) | 最後まで搾り取る（倒れたあとの収穫） | 2026-11-30 |
| [spill.md](spill.md) | まき散らし（踏みこぼし・こぼれ技） | 2026-11-30 |
| [ear-lock.md](ear-lock.md) | 耳拘束 | 2026-11-28 |
| [pair-rub.md](pair-rub.md) | こすり合わせ | 2026-11-29 |
| [direction.md](direction.md) | 攻撃の向き | 2026-11-29 |
| [shots.md](shots.md) | リアルタイムの遠距離攻撃（小物を投げる水の都の子も）・沼・結界のウェブ | 2026-12-30 |
| [skill-kinds.md](skill-kinds.md) | 技の種類。分身・結界など、直接は攻めない技の決まりと演出 | 2026-12-30 |
| [girl-domains.md](girl-domains.md) | 女の子の蜜室（前の名前は「領域」）：魔性の子が、9×9 のマップを自分の場所に変える。予告・解け方（誘い出しても消えない）・**中では吸われる経験値 ×2 と、右の札**・何人もいるとき・効き目・賽の目・広がる蜜室・**間取り（蜜室のスキルウェブ）**・子ごとの演出・足し方 | 2026-12-31 |
| [escalation.md](escalation.md) | 子ごとの技のテコ入れ（第 3 段） | 2026-11-30 |
| [enemy-scheme.md](enemy-scheme.md) | 敵の意地悪な作戦 | 2026-11-29 |
| [tactics.md](tactics.md) | 新しい手（戦術） | 2026-11-30 |
| [sense-share.md](sense-share.md) | NPC との感覚共有 | 2026-11-30 |
| [npc-rite.md](npc-rite.md) | NPC 拘束の「あなたの番」と、祭壇・泉への捧げの儀式 | 2026-12-04 |
| [threat.md](threat.md) | 緊迫感（画面の外の気配） | 2026-11-30 |
| [traps.md](traps.md) | 床のトラップと夢の地図 | 2026-12-31 |
| [difficulty.md](difficulty.md) | 難しさの順番（ステージごとの抜けられる割合）と、召喚の子の出番。測り方・効いた数字と効かなかった数字 | 2026-12-28 |
| [enemy-restage.md](enemy-restage.md) | どの子が、どのステージ・どの場所に出るか（淫魔城は、ウェブの育った子が来る） | 2026-12-31 |
| [final-girls/castle-rebuild.md](final-girls/castle-rebuild.md) | 淫魔城：来る子の決め方（顔ぶれ）・見張り・階をまたぐ子・間取り | 2026-12-31 |
| [combo-reform.md](combo-reform.md) | 女の子どうしの組み合わせ：どこで組めるか・動き方・組の一覧（ステージごと） | 2026-12-31 |
| [four-girls.md](four-girls.md) | もとは仲間だった 4 人（敵として出る）：技・持ち味・ウェブ・蜜室・組 | 2026-12-31 |
| [boss-gate.md](boss-gate.md) | ボスが出口を守る：倒すと、決まった場所に階段が現れる。ボスの階だけの決まり・画面・コードの場所 | 2026-12-28 |
| [entrances.md](entrances.md) | 女の子の出てき方・落ち方・呼び方。マップごとの表・使い方・わけのない瞬間移動の受け皿・梯子 | 2026-12-28 |
| [ai-conflicts.md](ai-conflicts.md) | 敵の行動 AI の競合と、行動予告の確かめ | 2026-11-30 |

### 成長・デバフ
| メモ | 中身 | 日付 |
|---|---|---|
| [skill-web.md](skill-web.md) | 勇者のウェブの喪失と復元・女の子のウェブの**育ち方と素質**・初期化 | 2026-12-31 |
| [debuffs.md](debuffs.md) | 永続デバフと状態異常（3 つの層） | 2026-12-29 |

### 世界・見た目・音
| メモ | 中身 | 日付 |
|---|---|---|
| [areas.md](areas.md) | 世界の作り込み（第 4 段） | 2026-11-30 |
| [base-camp.md](base-camp.md) | 拠点（星空の浮島・面影の間）：並び・仲間の立つ場所・力の復元 | 2026-12-31 |
| [map-look.md](map-look.md) | マップの見た目（柱・登れる構造物・視界・天候と光まで） | 2026-12-31 |
| [map-check.md](map-check.md) | マップを 1 枚ずつ確かめた記録：見方・マップごとに見つけて直した物・直していない物 | 2026-12-31 |
| [ui-rules.md](ui-rules.md) | 画面の決まり（名前・文は短く・比べる数値はグラフ・色・並べ方・部品） | 2026-12-29 |
| [safe-room.md](safe-room.md) | ボス戦の前のセーフティルーム（小さな島）：流れ・できること・ステージごとの空・コードの場所 | 2026-12-30 |
| [stage-select.md](stage-select.md) | ステージの選び方：通常ステージ 7 つを好きな順に。4 つクリアまたは 10 敗で淫魔城へ。脱出時の戦績で結末が分かれる | 2026-12-31 |
| [summon-girls/design.md](summon-girls/design.md) | 召喚の子 7 人（ボス級・召喚の器・召喚陣の罠・召喚の詠唱・深い階・耐性のしっぽ吸い） | 2026-12-12 |
| [girls/ref-tricks.md](girls/ref-tricks.md) | 新しい参考資料のしかけ（誓いの契約・二人のささやき・おあずけの鍵と貢ぎ物・慣れきった子・搾りの時間・スイッチ・捕食中） | 2026-12-12 |
| [fx/mark-prompts.md](fx/mark-prompts.md) | キスマーク・部位の痕・ハートの画像の依頼文（GPT 向け） | 2026-12-12 |
| [ambience.md](ambience.md) | 環境音：マップごとに、本物の録音だけ。決まり・しくみ・音の向き・音の替え方 | 2026-12-29 |
| [se-master.md](se-master.md) | 効果音の仕上げ（すべての SE が通る段）・技に重ねる音・敵の技に音の並びを作らない決まり・本物の録音から作る音・吸われる音の 3 つの役（ほかの音がよける） | 2026-12-31 |
| [face-table.md](face-table.md) | 性格の型（11）と、1 人ずつの顔の部品（まぶた・黒目・眉・口・唇・首）。絵の依頼文に効く（もとは `src/data/faceTypes.js`・`faceParts.js`） | 2026-12-31 |
| [girls/variety-ideas.md](girls/variety-ideas.md) | 髪型の種類（45 種類。足した形と、使う子）と、2 つ目の髪型のときの着がえ（お城の組の 20 人） | 2026-12-31 |
| [stand-table.md](stand-table.md) | 1 人ずつの立ち方と、動きの速さ（ステージ 1 のほかの 103 人） | 2026-12-28 |
| [sprite-motion-plan.md](sprite-motion-plan.md) | 立っているあいだの動きの決まりと、しくみ | 2026-12-28 |
| [sprite-life.md](sprite-life.md) | まばたき・視線（だれを見るか）・髪の揺れ・動きに反応する髪・目を細める・屋内の縁の光 | 2027-01-01 |
| [hero-3d.md](hero-3d.md) | 主人公の絵：Blender の立体から書き出したドット絵。歩き 12 枚・攻撃 10 枚・息をする立ち姿。シートの形・直しかた・手で描いた絵への戻しかた | 2027-01-02 |
| [hero-blade.md](hero-blade.md) | 主人公の攻撃：腕と当たりの時刻・刃の絵（三日月・突き）・連撃の向き・10 コマの攻撃 | 2027-01-02 |
| [hair-eye-plan.md](hair-eye-plan.md) | 髪型・前髪・目・顔の大きさのそろえ方、使う手の左右（組み込むとき、大きすぎる頭だけ縮める） | 2026-12-30 |
| [sprite-prompts.md](sprite-prompts.md) | ドット絵の依頼文（プレイヤー・仲間） | 2026-12-03 |
| [girls/prompts/remake/README.md](girls/prompts/remake/README.md) | 4 頭身に近づける描き直し 20 人の依頼文と見本の絵（`node tools/remake-docs.mjs` で作り直す） | 2026-12-30 |
| [girls/prompts/bind/README.md](girls/prompts/bind/README.md) | 足りない拘束コマの依頼文（いまは 0 人。`npm run bind-docs` で作り直す） | 2026-12-23 |

## 案（確認用・まだ実装していないもの）

一部は、あとで実装に移っています（実装したものは、上の「実装済み」のメモに書いてあります）。

| メモ | 中身 | 日付 |
|---|---|---|
| [new-girls-3/design.md](new-girls-3/design.md) | 追加の 15 人（蜜室使い）と、蜜室を主役にした新しいステージの 5 つの案（おすすめは「夢のパッチワーク」）。1 人ずつの性能・決めること | 2026-12-30 |
| [new-girls-3/water-city.md](new-girls-3/water-city.md) | 「花ひらく水の都」（地図 7 枚と 15 人を作った）：**花びらの道**と、そのまん中で足もとに咲く蜜室・段々に上がっていく地面（10 章）・15 人の性質と看板と答え、まだ作っていない所（11 章）・遠距離攻撃（12 章） | 2026-12-31 |
| [new-girls-3/combos.md](new-girls-3/combos.md) | 水の都の組み合わせ「重ね看板」（15 組）：二人の床の光が、同じターンに重なる。よけ方・いつ組むか・足し方 | 2026-12-30 |
| [new-systems-1201.md](new-systems-1201.md) | 戦闘のしくみを変える新しいシステム案 | 2026-12-01 |
| [new-ideas-1130.md](new-ideas-1130.md) | 新しいアイデア集（3・4・8・14・47 は [tactics.md](tactics.md) で実装済み） | 2026-11-30 |
| [girl-web-escalation.md](girl-web-escalation.md) | 女の子の技のテコ入れ：設計案 | 2026-11-30 |
| [hame-ideas.md](hame-ideas.md) | ハメの追加案 | 2026-11-30 |
| [sense-share-ideas.md](sense-share-ideas.md) | 感覚共有のアイデア集 | 2026-11-30 |

## 古い記録（いまの作りとは違うところがある）

| メモ | 中身 | 日付 |
|---|---|---|
| [skill-revamp-plan.md](skill-revamp-plan.md) | 技の刷新案（作り直しより前） | 2026-11-12 |
| [fixes-1130.md](fixes-1130.md) | 2026-11-30 第 1 段の直しの記録 | 2026-11-30 |

## フォルダ

| フォルダ | 中身 |
|---|---|
| [girls/](girls/) | 女の子ごとのキャラ設計書（`<子のID>.md`） |
| [stage1/](stage1/)・[stage2/](stage2/)・[stage3/](stage3/)・[stage4/](stage4/) | ステージごとの設計 |
| [handoff/](handoff/) | 作業ログの古い分（`AI_HANDOFF_CURRENT.md` から移した物） |
| [new-stage4/](new-stage4/) | ステージ 4（屋敷）の作り直しの設計 |

## 確かめる道具

| コマンド | 中身 |
|---|---|
| `npm run check` | 作業の終わりの確かめをまとめて：名前・ドット絵の不足・テスト全部・ビルド・実際の起動（`tools/check.mjs`。途中は `npm run check:quick` で、変えたファイルに関係するテストだけ） |
| `npm run worktree -- add 名前` | 二人で同時に進めるための、別の作業場所を作る（`tools/team-worktree.mjs`。[teamwork.md](teamwork.md)） |
| `npm run test:logic` | ロジックのテスト（`tools/run-tests.mjs`。`tools/test-*.mjs` をすべて）。1 本ごとに乱数の種を選び、落ちたら種を出す（`--seed`・`--seeds 1-60`。docs/proof.md） |
| `npm run proof` | 撮り直せる確認：決まった場面を、決まった時刻に撮って、直す前と比べる（`tools/proof.mjs`。docs/proof.md） |
| `npm run sweep` | コマ数の総ざらい：女の子のしくみを 30・120 コマ/秒で進めて、コマ数に左右される数を探す（`tools/fps-sweep.mjs`。docs/proof.md） |
| `npm run smoke` | 実際のゲームをブラウザで起動して、タイトル → 拠点 → 設定 → 全ステージを歩き、エラーが無いか確かめる（`tools/smoke-browser.mjs`。画面は `tools/out/smoke/`）。動きの重さ（fps・1 コマの処理の時間）も測って `tools/out/smoke/perf.json` に書く（`--max-ms 50` を越えたら失敗）。遅い PC でだけ落ちるときは `-- --stages , --no-rite --cpu 20` で、CPU を遅くして拠点の場面だけ流す |
| `npm run check:sprites` | ドット絵の不足コマの一覧（`tools/sprite-missing.mjs`。登録表 `src/data/motions.js` にあって、シートに無いコマ。`-- --all` で子ごと）。`npm run test:logic` のはじめにも出る。不足は失敗にしない |
| `npm run sim` | バランスのシミュレーター（`tools/simulate.mjs`。既定は Lv5000） |
| `npm run difficulty` | 難しさの順番：全ステージを並べて自動プレイして、抜けられる割合と、召喚の子の出番を出す（1 分ほど。`--set` で、値を差し替えて試せる。docs/difficulty.md） |
| `node tools/check-free-names.mjs [ファイル…]` | 宣言の無い名前・取り込みの間違い・`const` への代入・同じ名前の 2 回の宣言を、動かさずに見つける（渡さなければ `src/` 全部。`npm run test:logic` のはじめにも流れる） |
| `node tools/map-tour.mjs --out 出す先 --maps east:sakura --views a,k,l` | マップを、同じ種・同じ立ち位置で撮る（a・b：大きな部屋、h：高い所、j：段、k：置き物、l：水ぎわ、w：窓、u：地下）。見た目を直す前と後を見くらべる |
| `node tools/ui-tour.mjs 出す先 --only 02,05` | 画面をひととおり撮る（docs/ui-rules.md の 7） |

## ソースの分け方（2026-12-27）

| 場所 | 受け持ち |
|---|---|
| `src/main.js` | 起動だけ |
| `src/app/` | ゲームの本体：`core.js`（状態を持たない部品）・`state.js`（画面をまたいで変わる値 `app`）・`loop.js`・`render.js`・`wire/`（戦闘の知らせ → 音と演出）・`draw/`（画面の表示） |
| `src/dungeon/` | 地形・歩き。`tiles.js` は、ほかを取り込まない（`TILE`・`DECO` はここから）。屋敷の部屋の置き物は `mansionFurnish.js` に、部屋の種類ごとに 1 つ |
| `src/battle/` | 戦闘。大きなクラスは `Object.assign(X.prototype, xxxMethods)` で分けている |
| `src/ui/view/` | マップの描き方（`dungeonView.js` のメソッド）。`ui/relief/`：立体の部品・`ui/stone/`・`ui/realism/`・`ui/academy/`：ステージの絵 |
| `src/ui/hud/`・`ui/overlays/`・`ui/screen/`・`ui/encore/`・`ui/menu/` | 画面の表示・重ねる演出・おかわりの誘惑・メニューのページ（図鑑・回想部屋・交換所・設定・キーの変更。外わくは `ui/gameMenu.js`） |
| `src/core/storage.js`・`src/core/runKeep.js`・`src/core/restart.js` | セーブ v23、階の始めからの再開、「はじめから」の精算と直前の控え |
| `src/data/keys.js` | キーの割り当て。画面に出すキーの名前も、ここから取る |
| `src/data/guide.js`・`src/data/firstTips.js` | 遊び方の説明・はじめての案内の文。動かすのは `src/core/firstTips.js`（出す順）と `src/app/firstTips.js`（ゲームとのつなぎ） |
| `src/data/` | 数値・台詞・表 |
