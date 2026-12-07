# 耳に刻まれる音・仲間の危機の音（2026-12-07）

- 合成音：`src/core/girlMotifSynth.js`（`GIRL_MOTIF_SYNTH`。audio.js の SYNTH のいちばん最後に重ねる）
- 表：`src/data/seTable.js`（2026-12-07 の段）／重ね音：`src/data/seLayers.js`
- 数値（仮）：`src/data/balance/audio.js` の `audio.companionPeril`
- テスト：`tools/test-se-motifs.mjs`
- 仕上げの段（響き・圧縮）は [se-master.md](se-master.md)

## 女の子の合図

同じ形で何度も聞かせて、聞いただけで体が反応するようにする音。形を崩さないよう、高さの揺らぎをかけない（`rig.rate = 1`）。

| 音 | 形 | 鳴る場面 |
|---|---|---|
| `girlClaim`「捕まえた♡」 | 耳元で息を吸う → 唇の「ちゅ」と唾の粒 → 鼻にかかった二音「ん、ふ♡」（いつも短三度で下がる）→ 胸の奥の鼓動 → 満足した、ふぅ | 拘束（`bind`）・合体（`unite`）・誘いに乗った（`temptAccept`）に重ねる。壁際の拘束・ハートの檻・交代搾り・耳拘束・看病のお礼 など |
| `girlMock` くすくす | 1〜3 人が少しずつずれて、ふふっ・くすくす。k で人数と大きさ | 自分から負けた（`fallSting`）・果てたあと（`climaxStart` の 1.3 秒後）・アンコール・負けぐせ・約束を破った・かわされた など |

- 合図は続けて鳴らない（`ui/gameAudio.js` の `MIN_GAP`：捕まえた 0.9 秒・くすくす 0.7 秒・仲間の危機 0.8 秒）。重なって形が崩れると、覚えられないため

## 仲間の危機

`combatCompanion.companionPerilSe(a, kind, k)`。**遠くにいても `maxDist` マスより遠くには聞こえない**（向きはそのまま。`se` の `maxDist`）。見えていない所で捕まっても、呼ぶ声が届く。

| kind | 場面 | 音 |
|---|---|---|
| `caught` | 捕まった瞬間（`adventurerBind`） | 警報の二音・鼓動・「ひっ……勇者さま！」 |
| `pulse` | 吸われ続けている（`from` より深い）。`everySec`→`minSec` と、深いほど短い間隔 | 警報・鼓動（深いほど速く）・ときどき声。吸っている子の「ちゅるっ」（`companionSlurp`）を重ねる |
| `brink` | 果てる寸前（`brinkAt`）。一度だけ | 浅い息を三つ・「だめ……っ」 |
| `fall` | 果てた（`companionClimax`） | 声が落ちて沈む・吸った子が笑う |
| `taken` | さらわれた（`companionAbducted`） | 呼ぶ声が、遠ざかる |

- 危機のあいだは、喘ぎ（`companionMoan`）も最大 ×(1 + `moanBoost`) まで大きく、遠くても聞こえる
- 加護を穢した・野営の夜這い・堕ちた仲間の儀式・献上しに行く にも鳴らす

## 誘惑して狩る（[girls/hunt-tricks.md](girls/hunt-tricks.md)）

| 音 | 場面 |
|---|---|
| `incenseHuff` | 抑制の香を吸う |
| `snareSnap` | 通りすがりの罠：縄が締まる → くすくす |
| `huntTurnback` | 香が切れた：うなり・速くなる鼓動・いくつもの笑い |
| `girlLie` | 降参のふり：抱きつく → 「あはっ」 |
| `nurseCoo` | 看病：撫でる手・子守唄の二音（休むたびに小さく） |
| `hungryAwake` | お腹を空かせた子が目覚める：ごくっ、ごくっ → 合図の二音（高く） |
| `promiseGive`・`promiseShatter` | 約束のお守り：もらう・砕ける |

## プチッという音の修正

合成音の部品（`synthParts` の tone・noise・vib・bubble・hum、`grainBank` の粒、`enemySynth` のぶるぶる、鼓動）の音量は、作った直後の初期値が 1 だった。
鳴り始めの 1 サンプルが素通りして、高い帯域（息の擦れ など）で大きな「プチッ」になっていた（例：仲間の喘ぎ 0.08 の声に、0.86 のプチッ）。**初期値を 0 に**した。

## 音を作り直すとき

ブラウザで、音を 1 つずつ書き出して大きさを測る（`work/se-render.mjs`。git には入れない）。目安は、ピーク 0.5 以下・rms 0.015〜0.08。
