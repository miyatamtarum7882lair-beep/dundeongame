> **【旧記録・2026-12-22 注記】この文書は作り直し（リワーク）前の旧計画です。現行方針とは矛盾します。**
> 現行の方針は `docs/README.md` と `docs/rework-plan.md` を正とし、数値の実体は `src/data/balance/*.js` です。
> この文書が前提とする mdungeon_pack の v2〜v6 資料（永続デバフ・敵成長・蓄積・技進化など）と旧ロスターは、リワークで撤廃・再構成された仕組みです。新しい実装の基準には使わず、経緯の参照用としてのみ残します。

# 敵21体の実装順序

## 資料の扱い

- ロスター・選択肢付き技は `mdungeon_pack/README_V6.md` と `CHOICE_SKILL_MATRIX_V6.csv` を基準にする。
- 技別進化は v5、蓄積状態は v4、永続デバフと敵成長は v3、役割と対抗手段は v2 を参照する。
- 各資料の数値・台詞には提案がある。技の威力や発症回数を確定値として機械的に転記しない。

## 現在の登録範囲

- 21体のID・名前・ランク・主属性を登録。全員の一枚絵とスプライトを使用できる。
- 1階は basic のみ、2階は basic と unique、3階は elite も含めて出現する。デバッグ画面で敵別の重みを上書きできる。
- **39体すべてに固有技を実装済み**（初期21体 ＋ 追加18体）（通常技・拘束技・特殊技・上位技・選択肢付き技1つ・蓄積デバフ・台詞・演出・SE）。
  - 初期3体：`src/data/skills.js` / `skillStages.js` / `enemyDialogue.js`
  - 前半9体：`skillsWave1.js` / `skillStagesWave1.js` / `enemyDialogueWave1.js`
  - 後半9体：`skillsWave2.js` / `skillStagesWave2.js` / `enemyDialogueWave2.js`
  - 追加18体・前半8体（unique）：`skillsWave3.js` / `skillStagesWave3.js` / `enemyDialogueWave3.js`、敵ごとの記憶は `src/battle/enemyMemory.js`
  - 追加18体・後半10体（elite）：`skillsWave4.js` / `skillStagesWave4.js` / `enemyDialogueWave4.js`、専用の仕組みは `src/battle/enemyTraits.js`
  - 関連のある敵のまとまり（一緒に湧く・連携攻撃の種類）：`src/data/enemyGroups.js`
  - 蓄積デバフと一時状態：`src/data/conditioning.js`、技ごとの進化：`src/battle/skillEvolution.js`
- 数値・台詞はすべて仮。実プレイで調整する。
- 手属性を実装済み。`demonicChinaGirl` は胸（抱擁・弱点看破）と手（ハンド・妖手・お仕置き・搾取）の二つのチャームポイントを持つ。
- チャームポイントは `src/data/charmAttrs.js` で敵ごとに決まる（「全」の敵は使う技の属性ぶん）。設定画面の枠もこの数だけ。
- 敵どうしの絆（こすり合わせ・ユナイト攻撃）：`src/battle/pairBond.js`。図鑑・回想部屋・模擬戦・設定：`src/ui/gameMenu.js`（M キー）。
- お金・貢ぎ・装備・敵からの贈り物（呪いの装備）・アイテム・拠点：`src/battle/economy.js` と `src/data/shopCatalog.js`。商人ちゃんの店：`src/ui/shopView.js`（絵は `work/merchant/` → `npm run sprite -- build merchant`、一枚絵は `public/assets/portraits/merchant.png`）。

## 実装順序

1. **共通の土台**：技IDと技データの登録形式、手属性、技ごとの命中・回避、選択肢の手動受容と時間切れの別記録、アプリ非アクティブ時のタイマー停止、保存データの追加項目を整える。
2. **既存の初期3体**：`kitten`、`blackRibbon`、`pinkFox` の固有技と会話を v6 に合わせる。現在の選択肢付き技は v6 と異なるため、この段階で切り替える。
3. **残りの basic 3体**：`thiefGirl`、`mikuGirl`、`pleadingBunny`。敵ごとに通常技、拘束技、特殊技、選択肢付き技を完成させる。
4. **unique 12体**：各敵の役割と対抗手段を保ちながら、小さな単位で追加する。祝福・睡眠・囁きなどの状態異常、追跡・突進・退路封鎖、MP/EXP回収の順に共通機構を増やす。
5. **elite 3体**：`sakuraEnchantress`、`demonicChinaGirl`、`tricksterDevil`。堕落、胸/手の複合属性、罠と直接EXP吸収を実装する。
6. **進化と永続化**：v4の蓄積→発症→永続化、v5の技単位進化、v6の受容回数による追加進化条件、段階的回復を各敵に適用する。上位技の解放とは別に保存する。
7. **全体調整**：3階の出現比率、複数敵の連携、救済手段、描画・音・負荷、セーブ移行を確認する。

各敵は「見た目→行動と技→台詞と選択肢→対抗手段→進化・保存→動作確認」の順で完成させ、固有技がないまま完成扱いにしない。

## 画像と確認事項

- 新規18体の `bind_down` / `bind_side` は未配置。現状は待機絵で代用する。専用の拘束アニメを使う場合に画像が必要。
- 一部の元画像で横並びコマの区切りを自動検出できず、ビルダーが等分している。生成したスプライトの目視確認をキャラ実装時に行う。
- 1階から全ランクをデバッグで出すことは可能。通常出現は上記の階層別重みを使用する。
