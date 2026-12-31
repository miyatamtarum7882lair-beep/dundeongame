# dundeongame 理解ドキュメント

作成: 2026-12-22（Muse がコードを追跡して作成。ユーザー確認待ち）
目的: 素材を作る・変える前に、「その素材がどこで定義され、どう作られ、ゲームのどこでどう表示されるか」を1か所で確認できるようにする。間違いがあればユーザーが指摘し、その都度直して正本として維持する。
根拠の表記: 各項目にファイルパスを付ける。行番号は 2026-12-22 時点の取得内容に基づく目安。

---

## 0. 全体像：絵には2つの系統がある（最重要）

このゲームのキャラの絵は、目的も経路も違う2系統に分かれる。混同すると提案が的外れになる。

- **系統A：ドット絵スプライト**。マップ上で歩き・戦う全身の小さい絵。全コマで体の大きさがそろっていることが前提（シート化とアニメーションの仕組み上、コマごとに拡大・寄りはできない）。
- **系統B：一枚絵（ポートレート）とチャームポイント切り抜き**。必殺技や拘束などの見せ場で、一枚絵を部位座標で切り抜いて大きく出す演出専用の系統。入力は「一枚絵＋座標」で、ドット絵のパイプラインとは無関係に動く。

合流点は2つだけ：
1. 一枚絵が無い子向けの代替表示（`withSpriteFallback`）。ただし効く表示先は限られる（回想・夢・図鑑など。第3章）。
2. チャームポイント編集画面が、ドット絵側の見た目設定（髪型・髪色）も同じ UI から扱うこと。

**「攻撃でチャームポイントを大きく見せる」挙動は系統Bで決まる**（どの一枚絵／部位別バリアントがあるか＋座標 cx/cy/zoom）。ドット絵の攻撃コマの描き方では変えられない。

---

## 1. ゲームの流れと主要ファイル

- 起動点 `src/main.js`（起動だけ）。本体は `src/app/`（2026-12-27 に分割）：全 View の生成 `core.js`、画面をまたぐ値 `state.js`、毎コマの仕事 `loop.js`・`render.js`、拠点 `camp.js`、冒険の始まりと終わり `runFlow.js`、戦闘の知らせ → 音と演出 `wire/`。
- タイトル画面：`src/ui/titleScreen.js`。足元に女の子たちの**ドット絵スプライト**が並ぶ。
- 拠点：歩いて回れるマップ（`src/dungeon/baseMap.js`、`src/ui/baseDock.js`）。装備・図鑑・キャラ設定・チャームポイント設定の入口。
- 探索：`src/dungeon/exploration.js`（画面に依存しない進行役）。階生成 `src/dungeon/generate.js`、視界 `src/dungeon/fov.js`。
- 戦闘：`src/battle/combat.js`（画面に依存しない）。演出は 'fx'/'anim'/'se'/'log' 等のイベントで外へ渡す。メソッドの大半は `src/battle/combat*.js` 群（100超）に分かれ、mixin で `Combat.prototype` に取り込まれる。
- 描画：`src/ui/dungeonView.js`（マップの描き方は `src/ui/view/` に分かれている）がユニットごとの `src/ui/spriteActor.js` を持ち、スプライトのアニメーションを管理する。
- 数値の正本：`src/data/balance/*.js`（`B` として deepFreeze）。データの正本は `src/`（詳細は `AI_HANDOFF_CURRENT.md`）。

基本線：**マップ上（タイトル・探索・通常戦闘）のキャラ表示は常にドット絵スプライト。一枚絵が出るのは専用演出 View の場面だけ。**

---

## 2. 系統A：ドット絵スプライト（定義 → 依頼文 → 生成絵 → 組み込み → 表示）

### 2-1. 定義（`src/data/`）

キャラ別デザイン表（見た目の正本）：
- `girlSpriteDesigns.js`：ステージ1〜4の51人（`LEGACY_DESIGNS`。who／charm／eyes／hair{a,b}／look／extra／none／cover／back／poses を持つ）
- `finalGirlDesigns.js`（最終ステージ23人＋`FINAL_WALK`）、`companionDesigns.js`（仲間）、`summonGirlDesigns.js`（召喚7人）、`eastGirlDesigns.js`（東洋6人）、`academyGirlDesigns.js`（学園23人）、`castDesigns.js`（主人公・男たち・行商ちゃん）、`characterDesigns.js`（hero＋描画規格 `canvasSpec`、`FEET_LINE_PCT=15`）

共通スタイルと上書き層（`src/data/spriteStyle.js`）：
- 共通の決まり文：`STYLE_BACKGROUND`（背景は単色マゼンタ #ff00ff）、`STYLE_PIXEL`（ドット均一・輪郭は暗色1ドット・陰影3段・24色以内など）、`BODY_GIRL`（約4頭身・頭25%・足の裏からの高さは くびれ55%／股45%／ひざ25%・顔幅＝頭高の約3/4・胸幅≈顔幅1.2・ウエスト≈顔幅0.85・腰と尻＝顔幅1.4〜1.6倍・太もも1本≈顔幅0.6・服は体に沿わせる）、`HAIR_KEY`（髪は緑3色のみ、他に緑を使わない）、`NO_UNDRESS`、`EFFECT_NOTE`
- 見本：`IDEAL_REFS`（hoseOnee／tailMaw／whiteSucc、`docs/girls/prompts/ideal/*.png`。作り直しは `node tools/ideal-docs.mjs`）、`IDEAL_CHART`（proportions.png）、`IDEAL_NOTE`
- 子ごとの見直し：`HAIR_REVISIONS`、`NARROW_SHOULDERS`、`TALL_PRONE`（縦長化しやすい子）＋`TALL_FIX`、`EMPHASIS`（チャームポイント強調文）
- 部位別ポーズ表：`ATTACK_POSES[attr]`、`ATTACK_UP_POSES[attr]`、`SKILL_TELL_POSES[attr]`、`ATTACK_REVISIONS[id]`（打撃だった子の個別書き換え）、`HIP_POSES[id]`（お尻の子専用）、`PART_NAME`、`ATTACK_RULE(part)`、`STRIKE_RE`（打撃表現の検出）
- 拘束用：`BIND_PLAIN_POSES[attr]`、`BIND_MOTION_RULE`、`BOUND_RULE`、`BIND_FACE`
- 向き判定：`BACK_MOTIONS`、`SIDE_MOTIONS`

一枚絵由来の層（ドット絵の依頼文にだけ効く。系統Bの素材そのものではない）：
- `src/data/portraitRefs.js`：`PORTRAIT_HAIR_COLOR`、`PORTRAIT_REDESIGN[id]`（ステージ1〜2のみ。eyes／look 等を一枚絵寄りに差し替える上書き）
- `src/data/portraitLooks.js`：`PORTRAIT_EYES[id]`、`EYE_RULES`、`OUTFIT_RULES`、`OUTFIT_MOTIF[attr]`、`IDLE_STANCE`（待機ポーズ）、`IDLE_BACK`・`BACK_IDLE`（待機が後ろ向きの 11 人）
- `src/data/faceTypes.js`：性格の型（`FACE_TYPES`。11）と、子ごとの表情（`FACE_OF[id]`）。`faceLines(id)`・`bindFaceLine(id)`（2026-12-28。前の `PORTRAIT_FACE`・`MEAN_BROWS` のかわり。表は `docs/face-table.md`）

モーション登録表（`src/data/motions.js`）：
- `MOTIONS[]`：id／dir／draw（描くコマ数）／layout／fps／loop／poses（汎用ポーズ文）
- 女の子用 `GIRL_MOTIONS`：idle, walk_down/up/side, hit, attack_down/side/up, charm, beg, down, skill_tell, skill_signature, bind_side/down/up ＋技種別の追加コマ（`GIRL_SKILL_MOTIONS`）
- layout トークン：`d<N>`＝描いた N コマ目、`idle`＝待機の1コマ目を流用、`=<N>`＝この並びの N 番目のコピー、`~<N>`＝N 番目の左右反転。例：walk_down は「立ち姿→右足前→立ち姿→反転した左足前」の4コマ。

体の大きさ（`src/data/spriteBody.js`）：`HEIGHT_K[id]`（0.94〜1.06。依頼は全員同身長で、差は表示側で付ける）、`HEAD_COVER`、`ORNAMENT_TOP`。

合成・優先順位（`tools/sprite-prompts.mjs`）：
- キャラ取得 `spriteEntry(id)`：LEGACY → FINAL → SUMMON → EAST → ACADEMY → COMPANION → CAST の順
- LEGACY のみ `withPortrait` を通す：`PORTRAIT_REDESIGN` があれば eyes／look 等を上書き（髪は上書きせず別保持し、髪型の文では redesign 側が優先）
- ポーズ決定 `basePoses` の優先順位：①`HIP_POSES[id]` ②キャラ固有 `d.poses` ③仲間・堕ち仲間の共通表 ④`FINAL_WALK` ⑤attack_up／skill_tell は部位別表 ⑥汎用（`MOTIONS_BY_ID`）
- 攻撃の書き換え `girlAttack`：`ATTACK_REVISIONS[id]` → 語句置換（ぶつける→押しつける等）→ それでも打撃表現（`STRIKE_RE`）が残れば部位別 `ATTACK_POSES` で丸ごと差し替え
- 歩行（walk_*）と誘惑（charm）の実態（2026-12-22 再生成で確認）：大半の子にはキャラ固有のポーズ文が既にある（強調の度合いは子によってまちまち）。部位別表が無かったのは「固有ポーズが無い子向けの受け皿」で、その場合は汎用文に落ちていた。2026-12-22 に `WALK_POSES[attr]`／`CHARM_POSES[attr]` を受け皿として新設し、あわせて全員の歩行・誘惑の依頼文に部位別の決まり文（`WALK_RULE`／`CHARM_RULE`）を追加した。

### 2-2. 依頼文の生成（`tools/sprite-prompts.mjs`）

- 入口：`npm run sprite -- prompt <ID> <モーション>`、または `node tools/sprite-prompts.mjs` で全員分の文書（`docs/girls/prompts/<group>/<ID>.md`）を再生成。
- `spritePrompt(id, mid, style)` の構成：共通指示 → 添付絵の扱い（idle は見本、他は「添付の立ち姿とまったく同じキャラで」）→ 見本の指示（`IDEAL_NOTE`）→ 背景・絵柄・体つき → キャラ詳細（who／charm／eyes／髪＋`HAIR_KEY`／look／強調文／`faceLines`（性格の型の表情）／`PORTRAIT_EYES`／飾りどころ／描かない物／cover）→ レイアウト（`canvasSpec`）→ ポーズ（向き指定＋ポーズ文＋idle は `IDLE_STANCE`、攻撃は `ATTACK_RULE`）。最後に `noBlush`（頬の赤みを除去）を全文に適用。
- 髪型2は別文（`spriteStyle2Prompt`）：1つ目の絵を添付し「髪だけ描き変える」専用。
- 拘束モーションは依頼文の対象外（第2-5節のパック方式）。

### 2-3. 生成された絵の置き場と形式

- 置き場：`work/<キャラID>/<髪型ID>/<モーションID>.png`（コマは横一列に並べた1枚。透過 PNG でも可）。work/ は git 管理外。
- 描画規格 `canvasSpec(draw)`：draw=1 は縦長2:3でキャラ高さ70%、draw=2 は横長3:2で55%、draw=3 は50%、draw=4以上は40%。足元は下端から15%の高さ。
- 差し替え規約：`<モーション>_<番号>.png`（横長1枚がある場合は layout 位置のコマ差し替え、無い場合は描いたコマそのもの）。`scale.json` でモーション別縮尺・squash・widen を指定できる。

### 2-4. 組み込み（`tools/build-sprite.mjs`）

`npm run sprite -- build <ID> [髪型]` の流れ：
1. 読み込みとキー抜き（マゼンタを色距離で透過化、アルファ二値化）
2. コマ切り分け（縦の空白列で推定し draw 数に合わせる）
3. 体の高さの測定：髪の緑を目印に「緑の最上行＝頭のてっぺん」とし足元までを測る（耳・角・羽は緑でないので数えない。`HEAD_COVER` で割り戻し）
4. 解像度と縮尺：idle の1コマ目が基準。基準コマ 64×96、idle の目標高さ92px。シートは倍率つきで出力し、JSON の `scale` に記録、ゲーム側が 64×96 枠へ縮めて描く。idle がちょうど 64×96 の絵は「最終形」として無縮小。
5. 正規化：モーション別・コマ別の高さ揃え（`scale.json` が最優先）。`checkSizes` が idle とのずれを検出して案内を出す。
6. squash（縦伸び補正）：頭身比率が idle より一定以上縦長のコマだけ縦を縮める。自動適用は `TALL_PRONE` の子と scale.json で `"squash": "auto"` の子。
7. layout の解決（`idle`／`=<N>`／`~<N>` の展開、差し替え優先）。作れないモーションは記録され、ゲームでは idle で代用される。
8. 出力：`public/assets/sprites/<outId>.png` と `.json`。髪型がある子は outId＝`<ID>.<髪型ID>`。JSON は frameW/frameH/scale/padTop/frameCount と、モーションごとのコマ範囲・fps・loop（tags）。

### 2-5. 拘束モーションの参考パック方式（`tools/sprite-pack.mjs`）

- 依頼文の生成器が別（`bindPrompt`）。「性的な言葉を使わない」方針で、体の見た目は文で書かず添付の確定絵に合わせる。ポーズは `BIND_PLAIN_POSES[部位]`、2コマの差は息づかい程度（`BIND_MOTION_RULE`）。
- `npm run sprite -- pack <ID> <モーション> [相手ID]` で `work/<ID>/pack/<モーション>/` に prompt.txt と見本一式（1-self／2-hero／3-placement／4-style、最近傍4倍拡大）を生成。`packs` で全員分＋索引 `work/bind-packs.md`。
- 組み込み以降は通常経路と合流（work に置いて build）。

### 2-6. 実行時の読み込みと表示

- ローダー `src/ui/spriteSheet.js`：`assets/sprites/<id>.json/.png` を読む。見た目を選べる子は全髪型のシートを読む。シートが無い子は `spriteFallback`（似た子の絵）→ `STANDINS`（色染め代用）。
- 髪色：`hairTint.js` が緑の髪を塗り替えたシートを返す。髪型・髪色の決定は `src/data/girlLooks.js`（`hairStylesFor`／`sheetIdFor`）とセーブの `girlLooks`。
- 再生：`pickFrame`（繰り返し）／`pickFrameOnce`（1回）。描画 `drawFrame` は足元中心基準、64×96 相当、HEIGHT_K で身長倍率。
- アクター `src/ui/spriteActor.js`：移動中は向きで walk_*、停止時は idle 等。タグがシートに無い場合は仮の動き（踏み込み・横揺れ）で見せる。拘束コマは相手方向へ寄せて描く（BIND_PULL）。
- 表示場所：マップ（`dungeonView.js`）、タイトル画面、仲間表示、成長カードの顔（idle）、チャームポイント編集画面のプレビュー（idle のみ）。

---

## 3. 系統B：一枚絵とチャームポイント（入手 → 座標 → 切り抜き → 表示）

### 3-1. 入手経路と優先順位

読み込みの中心は `src/ui/charmArt.js` の `loadEnemyPortrait(speciesId, attr)`（`src/app/core.js` で生成され各 View へ注入）。

1. **部位別バリアント** `<id>~<attr>`（`charmVariantId`、`src/ui/portraitLoader.js`）を先に探す。attr が無い／'all' のときは探さない。
2. **その子の一枚絵** `getPortrait(id)`。中身の優先順位：(a) プレイヤー取り込み画像（IndexedDB `dungeonGame.images`、`src/core/imageStore.js`）→ (b) 同梱 `public/assets/portraits/<id>`（拡張子は png/jpg/jpeg/webp の順）→ (c) 無ければ null。
3. 同梱は現状 `gyousyoumaid.jpg` のみ。取り込みは `importPortrait`（PNG/JPEG/WebP、長辺4096超のみ縮小）で、タイトル画面の設定などから行う。書き出し（export）もあり。

### 3-2. チャームポイントのデータ

- 部位一覧 `charmAttrsOf(raceId)`（`src/data/charmAttrs.js`）：敵の `sourceAttrs` → 主属性1つ → 主属性 'all' の敵は使う技の属性すべての和集合（順序は mouth, bust, hand, hip, foot）→ どれも無ければ `['mouth']`。
- 座標 `src/data/charmPoint.js`：部位ごとの仮置き（mouth {0.5,0.18}、bust {0.5,0.38}、hand {0.28,0.5}、hip {0.5,0.64}、foot {0.5,0.88}、all {0.5,0.5}）。mouth/hand のみ、切り出し中心とは別に「演出が狙う点」fx/fy を持てる。
- 保存形式：`persistent.charmPoints[speciesId] = [{attr, cx, cy, zoom, fx?, fy?}]`（セーブ内＋別キー `dungeonGame.charmPoints.v1` にも分離保存）。
- 編集 UI `src/ui/charmPointEditor.js`：タイトル画面の設定のほか、拠点の会話・像の図鑑・立ち姿からも開ける。点の位置、拡大率、中心の透明度・内側比率・表示の大きさ（設定として保存）、一枚絵とバリアントの取り込み／削除、書き出し、髪型・髪色を扱う。

### 3-3. 切り抜きの仕組み

- `charmCrop`（`src/ui/boundCharmMath.js`）：切り出しは正方形、一辺＝min(画像の縦横) ÷ zoom（zoom は1〜5）。中心は (cx×幅, cy×高さ)、画像の外にはみ出してよい（はみ出し部は透明）。
- `buildCharmCanvas`（`src/ui/charmCanvas.js`）：既定512pxの正方形に切り抜きを描き、楕円形の放射グラデーションマスクで縁を溶かす（中心は `1 - centerTransparency` の不透明度、外縁で0）。向き（front/back/left/right）で楕円の向きが変わる。つまり画面に出る絵の実体は「元画像そのもの」ではなく「座標で切り抜き＋マスク付きの合成キャンバス」。
- 数値（`src/data/balance/view.js` の `B.charm`）：zoomMin 1／zoomMax 5／defaultZoom 2、centerTransparency 0.4、innerRatio 0.68、sizePx 590（拘束中の絵の大きさ）、outputPx 512 など。透明度・内側比率・大きさはプレイヤー設定が優先される。

### 3-4. 表示する画面部品（いつ・何が出るか）

| 部品 | いつ | どう出すか |
|---|---|---|
| CharmStrikeView | 必殺技命中時と、拘束の遅いリズムの拍（combat イベント 'charmStrike'、発火元 `src/battle/combatClimax.js`）。設定でフラッシュバック off なら出ない | 部位の点で切り抜いた絵を画面中央に大きく（既定420px）。拍ごとに押し付けモーション＋輪・光。**一枚絵が無い子は絵が出ない**（代替なし）。代わりに吸われる流れがマップ上のその子の体座標へ向かう |
| SoloSceneView | 技で果てる「その子のシーン」 | 一枚絵の切り抜きを中央に。拍は `charmMotion`（部位別の動き） |
| BoundCharmView | 拘束中（常時） | 切り抜きを主人公の周囲に配置（拘束者との相対位置で front/back/left/right）。拍で `kick()`、触れる判定と柔らかさ（`src/battle/softness.js`）が効く |
| CharmTouchView | ダンジョンで敵を見つめ続ける／カーソルを合わせる | 一枚絵をパネル表示し、チャームポイントに的。バリアントを持つ部位は的を出さない。クリックで誘い系に接続 |
| CharmBurnView | 見せつけ返しの残像／おっぱい負け中／むちむちギャル見物中 | 画面端のドックに部位の切り抜きを淡く表示 |
| EncoreShowView | 拘束した子が経験値を見せびらかす「おかわりの誘い」 | 中央に丸い切り抜き |
| PairBondView | 敵どうしのこすり合わせ中 | 二人の部位の切り抜きを丸く出し、頭上付近で押し付け合う |
| FlashbackFx | 技でフラッシュバックが起きるとき | 部位の切り抜きをピクセルレイヤーへ合成 |
| EnemyChoiceView | 敵の技への選択肢イベント | 一枚絵を**切り抜かず全画面**に出し、台詞と2択 |
| DefeatRecapView／夢 | 敗北の回想／夢 | `withSpriteFallback` 使用（一枚絵が無い子はドット絵で代替される数少ない表示先） |

代替表示 `withSpriteFallback`（`src/ui/girlArt.js`）：一枚絵が null のとき、ドット絵シートの1コマ（優先タグ charm／skill_signature／beg／idle の中間コマ）を大きく描いて代替する。使うのは DefeatRecapView、夢、図鑑（enemyInspect）、ゲームメニューなど。**CharmStrikeView など切り抜き系の主役は使わない。**

### 3-5. 拍モーション

- `charmMotion(attr, t, k, kick)`（`src/ui/soloSceneView.js`）が部位ごとの動きの正本：bust は押し付け＋平たく潰れる、mouth は小刻みな吸い付き、hand は形を変えずなでて握る、hip は横擦り＋押し潰し、foot は踏みつけの周期、既定は等倍のふくらみ。
- CharmStrikeView は自前の型（pop/press/slam/sway/grind/smother/kiss 等）と `CONTACT`（ガラスへの押し当て度）・`SQUASH`（潰れ強さ）表を持つ。
- `src/ui/softBody.js`：部位ごとの柔らかさ表（`SOFT`：遅れ・揺れ・周波数）と `jiggleAt`（拍直前に押し込まれ拍後に弾み返す波形）、行ごとにずらして描く `drawSoft`。CharmStrikeView は切り抜き絵をこれで描く。

---

## 4. 戦闘の場面ごとに何が出るか（早見表）

| 場面 | 画面に出るもの | 経路 |
|---|---|---|
| 通常攻撃（主人公・敵） | ドット絵の attack_* アニメーションのみ | combat が 'anim' イベント → SpriteActor |
| 技の予告（skill_tell） | ドット絵の構え＋対象マスのリング・技名。必殺技だけ予告札が残る | `prepareSkill`（combatEnemy.js） |
| 必殺技・技の発動 | ドット絵の技モーション＋技名バナー（**一枚絵のカットイン帯**）＋下記の charmStrike が重なる複合 | 台本 `skillStages.js` を `SkillDirector` が再生 |
| 技の strike 拍・拘束の大きな拍 | **一枚絵のチャームポイント切り抜き（大画面）** | 'charmStrike' → CharmStrikeView。無い子は絵が出ない |
| 拘束中（常時） | 一枚絵の切り抜き（主人公の周囲）＋敵のドット絵は bind_* モーション | BoundCharmView＋SpriteActor |
| 遠距離攻撃（shots） | マップ上を弾のグリフ（♥・●・✦）が飛ぶ fx。スプライトでも一枚絵でもない | `girlShots.js`／`combatShots.js` → dungeonView の drawShots |
| 選択肢技への回答 | 一枚絵の全画面＋台詞＋2択 | EnemyChoiceView |
| 技で果てるシーン | 一枚絵の切り抜き（部位へ寄っていく）＋台詞 | SoloSceneView |

敵データの正本は `src/data/enemies.js`（id／name／attr／sourceAttrs／stage／技の割当）。技の実体は `skills.js`、台本は `skillStages.js`、子ごとの固有処理は `src/battle/girls/<ID>.js`。
attr（部位）の主な消費先：技の属性と charmStrike の切り抜き部位、マップ上で部位が光る演出、台詞の選択（`speechFor(speciesId, attr, skillId)`）、弱点の倍率（`weaknesses.js`）、部位別耐性（セーブの persistent.resistances）、チャームポイント座標、拘束・絶頂・選択肢の分岐条件。

---

## 5. 台詞・音声・セーブ

- 台詞：子ごとの台詞は `src/data/dialogue/<ID>.js`（約26ファイル）、集約は `src/data/enemyDialogue.js`（speech／skillLines／lines／choice。無い子は汎用文）。拠点の雑談 `dialogue/campBanter.js`、ログ文 `logMessages.js`。表示は頭上の吹き出し（Combat.speak）と画面下の字幕（skillSay）。
- 音声：SE は `src/core/audio.js`。`public/assets/se/<ID>.*` があればそのファイル、無ければ合成音（`src/core/synthParts.js` 系）。ID と合成パラメータは `src/data/seTable.js`。BGM は `src/core/bgm.js`（ファイルがあればループ再生、無ければ合成曲。楽譜は `src/data/bgmSongs.js`）。拘束中のボイス等の録音は git 管理外。
- セーブ：`src/data/saveSchema.js`（SAVE_VERSION 17）、保存先は localStorage `dungeonGame.save`。`settings`（キー・音量・チャーム表示設定など）、`persistent`（図鑑・スキルツリー・弱さ・耐性・**チャームポイント座標**・**見た目 girlLooks**・寄り座標 characterProfiles 等）、`currentRun`（その冒険限り）。取り込み画像はセーブに入らず IndexedDB に別保存。

---

## 6. 検証の仕組み（素材・表示を変えたときに使うもの）

- `npm run test:logic`：check-free-names＋ロジックテスト約245本。
- `npm run smoke`（tools/smoke-browser.mjs）：実ブラウザでタイトル→拠点→全ステージ入場・歩行を通し、例外と console.error を集める。描画・配線の確認用。
- `npm run proof`（tools/proof.mjs）：決まった場面を決まった時刻に撮影し、変更前後で同じコマを比較（`--save before`／`--diff before`）。場面には通常攻撃の当たり・必殺技・絶頂・スライム系シーン（sleeve／drainSlime）・おねだり等がある。**演出や素材を変えたときの見た目確認に最も使える。**
- `sweep`：30fps と 120fps で数値の変化を比べる（フレーム依存バグ検出）。`audit`：自動プレイで絶頂の分布を集計するバランス監査。`sim`：バランスシミュレーション。

---

## 7. 混同しやすい境界と作業ルール（今回の教訓を含む）

1. **ドット絵のコマに「寄り」はない**：全コマ同寸が前提。「2コマ目で部位を大きく中心に」のような指示はドット絵には成立しない。大きく見せる話は系統B（切り抜き座標と素材）の話。
2. **CharmStrikeView にドット絵代替はない**：一枚絵が無い子は、必殺技・拘束の拍で切り抜き絵そのものが出ない。代替が効くのは回想・夢・図鑑などだけ。
3. **一枚絵場面＝必ず一枚絵、ではない**：表示先ごとに代替の有無が違う（第3-4節の表で確認してから提案する）。
4. **`PORTRAIT_REDESIGN` はドット絵の依頼文の上書き層**であって、系統Bの一枚絵素材ではない。名前が似ているので注意。
5. **拘束ドット絵は専用パック方式**：通常の依頼文生成（sprite-prompts）を通らない。
6. 提案の前に、その提案が効く範囲（どの素材・どの表示系か）を明示する。表示系に関わる提案は、実行時コード（View と main.js の配線）を読んでから出す。
7. このドキュメントと実コードが食い違ったら、実コードが正。食い違いを見つけたらこのドキュメントを直す。

---

## 7.5 実プレイで分かったこと（2026-12-22、スモークプレイ＋画面確認）

- 画面は疑似3Dのダンジョン探索。主人公ドット絵を背後から見る構図で、壁・階段・魔法陣が立体的に描かれる。HUD は、左上に魔力（HP は 2026-12-31 に無くなった）・武器・スキル・必殺ゲージ、左下に我慢の管・レベルのオーブ・勇者のウェブのオーブ、「経験値の濃さ」と「堕ち度」、右上にステージと階数。
- 拠点（野営地）はステージ内の一角で、焚き火で休む（我慢回復）、失った仲間の「空いた場所」を調べると祈りの台の画面が出て、最後のことばと「あちら側で育ったもの（献上・反転した加護・昔の記憶）」を確認できる。堕ちた仲間は拠点に現れて力を貸し（見送りバフ）、セリフを話す。
- 面影の間（ギャラリー）には堕ちた子の立ち姿（statue）が並び、触れると一枚絵のキャラ設定が開く想定。※2026-12-22 の VM スモークで「堕ちた武闘家ちゃんの立ち姿から一枚絵の設定が開かない」が1件失敗したのは、テスト側の待ち時間が原因（2026-12-23 に再現して修正。ゲームは正常）。空いた場所の画面は、文字送りの途中の Esc では早送りだけして閉じない。遅い環境では 2.5 秒で文字送りが終わらず、画面が残ったまま立ち姿を調べていた。
- 戦闘はターンの圧迫感が特徴：仲間が捕まると「あなたの番。動くまで時間は待ってくれない。迷っているあいだにも吸われていく」と制限時間つきで判断を迫られ、EXP が吸われ続ける。女の子のセリフと吹き出し、魔法陣や煙の演出が重なる。
- タイトルは「ダンジョンゲーム ― 甘い誘惑の待つダンジョンへ」。

## 8. 未確認・要確認事項

- CharmStrikeView の `start` 引数 `size`（表示の大きさ）が呼び出し側でどう決まるか（必殺技の強さ等）は未追跡。
- 「胸で管を挟む演出」（スライム系シーン、proof の sleeve／drainSlime）の現行実装の詳細は未読。改善に着手する前に該当コードを読むこと。
- 瞬き・揺れの実装状況：スプライト側の揺れは実装済み（2026-11-30）。`drawFrame` の jiggle（帯 [上,中,下] の中線をずらす3分割変形）に、`SpriteActor.jiggleNow` が歩行・呼吸・はずみの変位を供給し、`dungeonView` が部位ごとに強さと帯を割り当てる（bust は帯 [0.33,0.42,0.5]・強さ1、hip は帯 [0.5,0.57,0.65]・強さ0.9、その他は強さ0.5で胸の帯）。foot／hand／mouth 専用の帯は無く、子ごとの強さ調整も無い（広げるとしたらここ）。一枚絵側は `softBody.js` の `jiggleAt`／`drawSoft` が拍に同期して揺らす。瞬き専用の仕組みがあるかは未確認。
- 不足コマ：**いまの一覧は `npm run check:sprites`（子ごとは `-- --all`）**。`npm run test:logic` のはじめにも出る（2026-12-23〜）。2026-12-23 の時点では、拘束（bind_side／bind_down／bind_up）が46人・全髪型（シート92枚）、yuFox の skill_clone（髪型2つとも）、主人公の bound（同じ日に主人公・行商ちゃんを新しい絵へ切り替えたため。届くまでは hit で代わりに出る）。拘束の作り方は通常の依頼文ではなく専用パック方式。12-22 の調査の「47人」には、だれも拘束しない行商ちゃんが入っていた。
- 「ゲーム内で新しくコマの種類が必要な場面」の調査（2026-12-22）：コードが要求するタグはすべて登録表にあり、受け皿の無いタグはほぼ無い（例外は汎用タグ 'attack' の3か所で、常に仮の動きになる）。一方、流用で済ませている場面はある：①技の発動は、種類別コマ（breath/stomp/hip/kiss/cast/clone/tail/carry）に割り当てられた技が約2割で、残りは skill_signature（434技）・charm（235技）・attack_down（190技）の汎用コマで発動する。②冒険者の女の子の捕まった姿・倒れた姿（bound/down）は専用コマが無く beg で代用する現仕様（main.js の ANIM_FALLBACK）。③しぐさ（gesture_*）と skinship は、絵が無ければ何もしない設計（SKIP_MISSING）。
- 穢れ（kegare）の適用範囲（2026-12-22 訂正）：穢れは仲間3人（priest／mage／monk）だけの仕組み（セーブの `persistent.companions.<id>.kegare`、0〜100。捕まる・吸われる・主人公が果てるのを見る等でたまり、拠点で清める）。段階で待機絵が idle_k2（40〜）／idle_k4（80〜）に変わり、技の質も変わる。**堕ちた仲間に穢れは無い**（値自体が存在しない）。エロ味方のしくみは 2026-12-31 に消した（4 人は敵。`docs/four-girls.md`）。
