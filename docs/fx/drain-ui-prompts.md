# 搾り取り・こぼれの演出：画像の依頼文（目次）

2026-12-13。耐性・攻撃力を搾られる演出（`ui/statSqueezeFx.js`）と、スキルウェブがこぼれる・吸われる演出（`ui/heroWebLossFx.js`。この演出は 12-15 にやめ、ファイルは 12-27 に消した）の、画像に差し替えると質が上がるところです。依頼文は、優先度ごとに別のファイルに分けました。

| 優先 | ファイル | 中身 | 頼み先 |
|---|---|---|---|
| A | [drain-ui-prompts-A.md](drain-ui-prompts-A.md) | 胸元・腰まわり・足裏・くちびる・手（2026-12-18 の描き直しは A-4：両手で持つ・足の裏で挟む・両手で包む） | 性的な表現を抑えた依頼文。画像が無くても、コードの絵（ui/squeezeParts.js）で動く |
| B | [drain-ui-prompts-B.md](drain-ui-prompts-B.md) | 液体の筋・はじける輪・ガラス管・剣 | GPT |
| C | [drain-ui-prompts-C.md](drain-ui-prompts-C.md) | 結晶のしずく・小窓の枠 | GPT |

届いた画像は `public/assets/fx/` に置きます。読み込みのコードは、画像が届いてから足します（それまでは、いまの描き方のまま）。

| 優先 | 素材 | ファイル名 | 使うところ |
|---|---|---|---|
| A | 胸元・腰まわり・足裏（左右に分けた 2 枚） | `squeeze_<部位>_l.png`・`squeeze_<部位>_r.png` | 取り出したゲージの両わき |
| A | 踏みつけの足の裏（2026-12-18） | `squeeze_foot_stomp.png` | 上からゲージの先を踏みつける（無ければ `squeeze_foot_r.png`） |
| A | くちびる | `squeeze_mouth.png` | ゲージの上 |
| A | 手（奥と手前） | `squeeze_hand_back.png`・`squeeze_hand_front.png` | ゲージを握る |
| B | 噴き上がる液体の筋 | `squirt_jet_01.png` 〜 `_04.png` | ゲージの先から噴き出す筋 |
| B | はじける輪 | `squirt_splash_01.png` 〜 `_03.png` | 噴き出した口で、はじける |
| B | 耐性のガラス管 | `gauge_tube.png` | 取り出した耐性ゲージの器 |
| B | 攻撃力の剣 | `gauge_sword.png` | 攻撃力のゲージ（HUD と、取り出したとき） |
| C | こぼれたノードのしずく | `node_drop_spill.png`・`node_drop_drain.png` | スキルウェブのノードが溶けて落ちる・吸われて飛ぶ |
| C | 演出の枠 | `panel_frame_cyan.png`・`panel_frame_pink.png` | 「あなたのスキルウェブ」の小窓の枠 |
