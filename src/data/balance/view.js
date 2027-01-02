// File: src/data/balance/view.js
// balance.js の一部（2026-12-04 に分けた）：描画・時間と状態（render・ui・decision など）。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）

export const VIEW = {
  // ---- 描画 ----
  render: { logicalWidth: 1280, logicalHeight: 720, tilt: 0.78,
    // 遠近の見下ろし（2026-12-02。ui/perspective.js）：カメラは主人公の南（手前）の上。height 高さ・dist 後ろへの距離・focal 寄り・targetY 主人公が来る画面の高さ（割合）
    //   ahead / behind：描く奥行き（マス）・wallH：壁の高さ（ワールドの量）。いまはステージ 1・拠点だけ（ほかは tilt）
    persp: { on: true, webgl: true, landRise: 30, height: 300, dist: 400, focal: 692, targetY: 0.68, ahead: 13, behind: 3, farFade: 3, liftFollowSec: 0.07, underFade: [0.4, 4], underInSec: 0.22, nearFadeMin: 0.35, wallH: 176, dungeonWallH: 212, cityWallH: 236, mansionWallH: 184, brothelWallH: 184, voidDepth: 210, nearScaleMax: 1.25, nearFadeFrom: 1.1, nearFadeAlpha: 0.5 },   // landRise（2026-12-30）：段々の地面（水の都。ui/landProfile.js）で、石段 1 行ごとに上がる高さ   // liftFollowSec（2026-12-29）：カメラが、主人公の高さに追いつく秒・underFade：地下へ何段下りたら、上の階が［透けはじめる, すっかり見えない］   // near*（2026-12-09）：高台の上で手前（カメラの近く）に来た子：主人公の足もとの大きさの nearScaleMax 倍まで。nearFadeFrom 倍から、すこし透ける（画面をふさがない）   // voidDepth：淫魔城の吹き抜けの見かけの深さ（2026-12-08：152 → 210。下の階が「1 階下」に見えるよう）   // 2026-12-03：壁・障害物を高く（奥が見えにくい）
    // 拘束の絵を、相手のほうへ寄せる量（マスの割合。2026-12-07。ui/spriteActor.js・tools/sprite-pack.mjs の置き方の図）。
    //   bind_side：横から（相手より手前に描く）／bind_down：奥から（相手の後ろ）／bind_up：手前から（背中を向けて、相手より手前）
    // ドット層（マップとキャラ）の細かさの上限（2026-12-30。core/renderScale.js）：論理の 1 を、何画素で描くか。画面の実ピクセルまでなので、1080p では 1.5・1440p からは 2。
    //   シートの絵は、1080p の画面に出る大きさとほぼ同じ（体の高さ 184px）なので、これより上げても、細かくは見えない
    worldRes: 2,
    // 主人公の輪郭（2026-12-22。ui/heroOutline.js）：手前の子に、頭（体の上から head 割）の minShare 以上が隠れたら、頭と肩の、隠れた所にだけ出す。fill：中のうすい色。faceY・faceR：手前の子の顔（足もとからの高さ・半径。背の高さの割合）には、かけない
    heroOutline: { enabled: true, head: 0.42, minShare: 0.4, color: '#bfe9ff', width: 1.4, alpha: 0.85, fill: 0.16, faceY: 0.76, faceR: 0.26 },
    // キャラの形の型紙（2026-12-23。ui/spriteClear.js）：床の印・演出を、主人公・女の子・仲間・冒険者の体の形で抜く。
    //   floor：床のもの（予告のマスなど）を抜く強さ（1 で、足の下に見える）／fx：体にかかる演出（フラッシュバックの光とハートも）／tint：画面の色付け・集中線／vision：こすり合わせの丸い絵／keep：フラッシュバックで景色がぼけるあいだ、キャラをくっきり描き直す濃さ／halo：形を太らせる px（体のまわりに、細いすきま）
    charMask: { enabled: true, floor: 1, fx: 0.82, tint: 0.65, vision: 0.7, keep: 0.9, halo: 1.5 },
    // 屋内の縁の光。原画の画素で測る。3 方向を 1 組にして、1 回の描画で増やすのは 1 組まで。
    rimLight: {
      enabled: true, minAlpha: 0.98, minLight: 0.04, gain: 1.6, maxFrames: 96,
      radius: 16, blur: 2, side: [1, -0.35, 0.2], back: [0, -1, 0.2], dot: 0.55,
      edge: 4, limit: 8, strong: 0.85, soft: 0.45, opacity: 0.8, dark: 60, line: 0.25,
      face: { sides: 6, up: 8, down: 14 },
      // 燭台・窓・地下の灯りなど。隣の色との境で小さく揺れても、同じ色を使う。
      defaultColor: [255, 190, 215], hold: 12,
      colors: [[255, 160, 92], [255, 194, 120], [255, 221, 169], [255, 218, 220],
        [255, 152, 187], [209, 169, 255], [154, 191, 255], [146, 237, 230]]
    },
    // まばたきと髪の揺れ（2026-12-25。ui/spriteLife.js）：blinkGap 次のまばたきまでの秒［最短, 平均, 最長］（指数分布：短い間が多く、ときどき長い。2026-12-31、利用者の 2 本めの参考の動画から）・blinkSec まぶたの段ごとの秒（閉じる half → low → 閉じている shut・長めの shutLong → 開く rise → riseHalf → 開ききった勢い wide。閉じるのは速く、開くのは 2 倍ゆっくり。2026-12-31、利用者の参考の動画から）・blinkTwice 続けて 2 回する割合・blinkLong 長めに閉じる割合
    //   swayPx 長い髪の先の揺れ幅（シートの画素。［風の無い所, 強い所］）・swaySec 1 周りの秒（同じ順）。風は data/atmosphere.js の wind
    spriteLife: { enabled: true, blinkGap: [0.9, 3.4, 9], blinkSec: { half: 0.04, low: 0.04, shut: 0.08, shutLong: 0.4, rise: 0.06, riseHalf: 0.07, wide: 0.09 }, blinkTwice: 0.2, blinkLong: 0.18, swayPx: [2, 4.5], swaySec: [4, 2.6],
      // 視線（2026-12-31。ui/spriteGaze.js・ui/view/lookAt.js）：side 横へ 1・2 画素動かす、相手の向きのずれ（1 で真横）・down 上下・keep 境目の余裕・hold 相手を見ている秒・glance そのあと、ちらっと外す割合・away 外している秒・wander 相手がいないとき、1 か所を見ている秒（どれも［最短, 平均, 最長］）
      //   react 気づいてから目が向くまでの秒・passSec 端から端へ動くとき、まん中を通る秒・blink 大きく動いたとき、いっしょにまばたきする割合・head ひとみ 1 画素あたりの、頭のずれ（画素）・headSec 頭がついていく遅れ（秒）（横顔は、動かさない）・see 見える角度（度。まっすぐ前から）・range 見る遠さ（マス。girl 女の子が主人公を・hero 主人公が女の子を・mate 仲間やほかの人が、主人公を）
      gaze: { side: [0.2, 0.6], down: 0.5, keep: 0.07, hold: [1.4, 3.6, 9], glance: 0.45, away: [0.3, 0.7, 1.6], wander: [0.6, 1.9, 6], react: 0.22, passSec: 0.035, blink: 0.45, head: 0.8, headSec: 0.22, see: 105, range: { girl: 9, hero: 6, mate: 4 } },
      // 動きに反応する髪（2026-12-31。ui/hairSwing.js）：root まんなか・tip 毛先（hz 1 秒に揺れる回数・damp 減り方・start はじめのまんなかの割合・follow 毛先がまんなかの何倍を追うか）・sec 揺れを見せる秒・fps 形を替える回数・max いちばん大きいずれ（画素）・calmSec そのあと、風の揺れに戻る秒
      //   毛先のずれ（シートの画素）：walk 歩いて止まった・run 走って止まった・front 手前や奥へ歩いて止まった・turn 向きを変えた・hit 当たった
      // 絵の切り替わりをやわらげるまぶた（2026-12-31。ui/easeLid.js）：かわいいポーズの前に close 秒で目を細め、替わったあと open 秒で開く
      hairSwing: { root: { hz: 1.8, damp: 0.4, start: 0.42 }, tip: { hz: 1.6, damp: 0.25, follow: 1.5 }, sec: 1.5, fps: 30, max: 8, calmSec: 1.2, walk: 6, run: 7.5, front: 3, turn: 5, hit: 6.5 },
      easeLid: { close: 0.18, open: 0.24 } },
    // 主人公の刃（2026-12-31。ui/fx/blade.js・色と形は data/bladeLooks.js）：dot 1 ドットの大きさ（ワールドの px）・fps 1 秒のコマ数・sweep 刃先まで走る秒（heroSwing の wind〜hit より短く）・hold 崩れはじめるまでの秒・fade 筋と点に崩れて消える秒
    blade: { dot: 1, fps: 30, sweep: 0.0333, hold: 0.0333, fade: 0.2333 },
    // 立ち方の動き（2026-12-26。ui/standMove.js・data/standPoses.js）：enabled false で止まる（足の置き方の絵は、そのまま）・easeSec 立ち止まってから、ふつうの大きさになるまでの秒
    standMove: { enabled: true, easeSec: 0.9 },
    // すぐ手前の子の名札・予告は、主人公の顔にかかるので、その子の足もとへ下ろす（2026-12-22。dungeonView.layoutOverlays）。near：真ん前とみなす横のずれ（背の高さの割合。いちど下ろしたら +keep）・chin：あごの高さ・below：足もとからのすき間（px）
    faceClear: { enabled: true, near: 0.3, keep: 0.08, chin: 0.5, below: 8 },
    labelEdge: { top: 6, bar: { x0: 392, x1: 700, y1: 48 } },   // 名札の、上の限り。bar：上のボタン（ステータス・ポーズ・階段）の所（2026-12-31）
    cutePoseSec: 0.95,   // 誘うしぐさで、かわいいポーズ（1 コマの絵）を見せる秒（2026-12-28。ui/flirtPose.js）
    bindPull: { bind_side: 0.45, bind_down: 0.35, bind_up: 0.35 },
    // 飛ぶ弾・投げキッスの大きさの上限（2026-12-07）：奥行きの拡大は主人公の所の shotScaleMax 倍まで・弾そのもの（育ち・連続ヒット）は shotSizeMax 倍まで
    shotScaleMax: 1.4, shotSizeMax: 3 },   // tilt：半 3D の傾き（ワールドの縦の縮み。1 で真上から。ui/viewZoom.js。2026-12-02）
  hires: { maxDpr: 2 },                    // 高解像度層の倍率の上限
  tile: { size: 64, spriteW: 64, spriteH: 96, anchorX: 32, anchorY: 96},
  portrait: {
    maxSide: 4096,                              // 一枚絵の長辺の上限。これ以下は元ファイルのまま保存
    jpegQuality: 0.95,                          // 上限を超えた JPEG を縮小するときの品質
    exts: ['png', 'jpg', 'jpeg', 'webp']        // 標準の絵を探す拡張子の順番
  },
  charm: {
    zoomMin: 1,
    zoomMax: 5,
    zoomStep: 0.05,
    defaultZoom: 2,
    centerTransparency: 0.4,
    innerRatio: 0.68,      // 中心（はっきり見える範囲）の広さ。0〜1
    edgeSharpness: 1.8,    // 大きいほど、中心の外ですぐ消える
    sizePx: 590,           // 拘束中のチャームポイントの絵の大きさ（設定の「表示の大きさ」を掛ける。少し小さめ）
    sizeMul: 1.12,         // 表示の大きさの初期値
    offsetPx: 210,
    sideOffsetPx: 380,     // 左右から拘束されたときの絵の位置（外側へ）
    anchorX: 640,
    anchorY: 360,
    outputPx: 512,         // 絵の解像度（大きく出してもぼやけないように）
    fadeInSec: 0.35
  },
  drainFx: {
    edge: {
      periodSec: 2.6,
      lowMpStart: 0.5,
      lowMpAlpha: 0.16,
      membraneAlpha: 0.10,
      membraneRiseSec: 0.12,
      membraneDecaySec: 0.9,
      capAlpha: 0.22,
      climaxAlpha: 0.20,
      climaxCapAlpha: 0.42,
      threatAlpha: 0.16,   // 危険度（2026-11-29）：ふちの濃さの上乗せ（ふちの上限 capAlpha は同じ）
      color: [255, 95, 170]
    },
    flow: {
      perSec: 7,
      climaxExtraPerSec: 14,
      reachPx: 190,
      lifeSec: 0.9,
      wobblePx: 18,
      maxParticles: 140
    },
    climax: {
      orbitCount: 16,
      orbitRadiusPx: 70,
      orbitSpeed: 1.6,
      burstPerSec: 3,
      burstExtraPerSec: 7,
      burstReachPx: 170
    },
    heartbeat: {
      startRatio: 0.35,
      bpmMin: 60,
      bpmMax: 100,
      climaxBpm: 120
    }
  },
  ui: { fontFamily: '"Noto Sans JP", "Yu Gothic UI", "Hiragino Sans", "Meiryo", sans-serif' },

  // ---- 時間・状態 ----
  decision: { baseSec: 8, speedMin: 0.5, speedMax: 2.0 },   // speed は制限時間の減る速さ
  watchdog: { eventLockSec: 90 }
};
