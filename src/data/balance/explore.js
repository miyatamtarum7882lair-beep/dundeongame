// File: src/data/balance/explore.js
// balance.js の一部（2026-12-04 に分けた）：探索（ステージ・迷宮・ターン）。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）
import { ENEMIES } from '../enemies.js';

export const EXPLORE = {
  // ---- 探索（ステップ1）----
  // ステージ（data/stages.js）。dungeon は balance.dungeon に重ねる（地形・視界・敵の数など）
  //   難しさの順番（2026-12-28。docs/difficulty.md）：断る遊び方（Lv5000）で抜けられる割合が、奥のステージほど下がるように。測り方と、効いた数字・効かなかった数字も、そこに
  //   elite：エリートの出やすさの上書き（balance.elite の floorChance・perFloor・secondMul・maxPerFloor・reinforceChance。combatElite.eliteFloorCfg）
  stages: {
    // boss（2026-12-28）：最後の階のボス。hpMul：HP はふつうの子の何倍か（おひめさまは girls.princess.boss.hpMul）
    //   exit：倒すと、決まった場所に出口の階段が現れる（dungeon/explore/bossGate.js）。at：'stairs' もとの階段の場所・'throne' 玉座の前 ahead マス・{ x, y } そのマス／seat：玉座の無い階で、ボスが待っている場所／where：画面に出す場所の名前
    //   ボスのいないステージ（桃色の地下迷宮・東洋の町）には、無い（はじめから階段がある）
    meadow: {
      boss: { exit: { at: 'stairs', where: '玉座のうしろ' } },
      enemyLevelAdd: 4,          // 敵のレベル（ダンジョンより強い）
      //   2026-12-28：最後の階でボスを倒すことになったので、途中の階を、その分やさしくした（人数 3〜5・援軍 58 ターンごと・拘束の声で来にくい。docs/difficulty.md）
      dungeon: {
        layout: 'meadow',
        width: 74,
        height: 50,
        fovRadius: 12,           // 外は明るく、遠くまで見える（その代わり、部屋ごとに明るくはならない）
        roomLit: false,
        // 野原（楕円の空き地）。森（壁）に囲まれ、曲がりくねった土の小道でつながる
        clearings: { min: 7, max: 10, rMin: 4, rMax: 8, attempts: 260, margin: 3 },
        pathWidth: { min: 2, max: 3 },
        pathWander: 0.3,         // 小道の曲がりやすさ
        extraCorridorRate: 0.45,
        treeScatter: 0.03,       // 野原の中に、ぽつんと立つ木
        enemiesPerFloor: { min: 3, max: 5, perFloor: 0.5 },   // 前は 4〜6
        packSize: { min: 1, max: 3 },
        reinforce: { everyTurns: 58, maxEnemies: 8, minPathDist: 10 },
        bindCall: { chance: 0.1, min: 1, max: 1, cooldownTurns: 60, minPathDist: 5, maxPathDist: 12 },   // 拘束の声で来る子（いつもは 25%・40 ターンに 1 回）
        aggroRange: 14           // 見通しがいいので、遠くからでも気づかれる
      },
      // 草むら：奥は seeRange マス以内に来ないと見えない（隠れている敵も）。主人公が入っていると、敵が気づく距離が hideAggro まで縮む
      //   待ち伏せ：草むらに踏み込むと ambushChance で、まわり（ambushRange マス以内の、見えない草むら）から ambush 体が飛び出してくる。
      //   一度飛び出したら ambushCooldown ターンは起きない。その階の敵が ambushMaxEnemies 以上なら起きない
      tallGrass: { patches: { min: 7, max: 10 }, rMin: 2, rMax: 4, seeRange: 1, hideAggro: 3,
        ambushChance: 0.3, ambush: { min: 1, max: 3 }, ambushRange: 4, ambushCooldown: 8, ambushMaxEnemies: 11 },
      // 花畑：踏むと MP が mpHeal 回復する代わりに、経験値が density 濃くなる。lureRange 以内の子が、lureChance で香りに気づく
      flowers: { patches: { min: 3, max: 5 }, rMin: 1, rMax: 3, mpHeal: 0.03, density: 10, lureRange: 7, lureChance: 0.35 },
      // 地形（2026-11-21。dungeon/meadowTerrains.js・docs/stage2/design.md 10 章）：階ごとに、重み weight のくじで選ぶ
      //   grass：草むらの数（null なら無し）／flowers：花畑の数／deadEnds：行き止まりの数と長さ／dungeon：その地形だけの地形・視界の上書き
      terrainChoices: 2,   // 階段を降りるとき、地形の候補をいくつ見せるか（4 つから、くじで。どちらかを選ぶ）
      terrains: {
        //   icon / color：階段を降りるときの、地形を選ぶ札
        meadow: { weight: 1, label: '草原', icon: '☘', color: '#8fd06a', desc: '見通しのいい野原と小道。ところどころに行き止まり',
          grass: { min: 1, max: 2, rMin: 1, rMax: 2 }, flowers: { min: 3, max: 5 }, deadEnds: { min: 4, max: 6, len: [3, 6] } },
        // 森（2026-11-23）：幅 2〜3（trailWidth）の曲がりくねった獣道（wobble：それやすさ）で空き地をつなぐ（loopRate：輪の多さ）。
        //   木（trees：広い所に 1 本ずつ立つ割合。通れないが、まわりは歩ける）・わき道（spurs）・森の奥への小さなくぼみ（hollows：行き止まり）
        forest: { weight: 1, label: '森', icon: '♣', color: '#5fa646', desc: '曲がりくねった獣道。木立で見通しが悪く、わき道や小さなくぼみが多い',
          grass: null, flowers: { min: 1, max: 2 }, clearings: { min: 9, max: 12, rMin: 2, rMax: 3 },
          trailWidth: [2, 3], wobble: 0.35, loopRate: 0.35, trees: 0.06, spurs: { min: 4, max: 7, len: [5, 10] }, hollows: { min: 8, max: 11, len: [2, 4] },
          pressureMul: 1.5,   // 長居のターン（警告・援軍・大物）と、階段が見えるまでのターンの倍率（道が入り組んで、時間がかかるので緩く）
          dungeon: { fovRadius: 7, aggroRange: 8, width: 61, height: 43, enemiesPerFloor: { min: 4, max: 6, perFloor: 0.5 }, packSize: { min: 1, max: 2 } } },
        riverside: { weight: 1, label: '川辺', icon: '≈', color: '#9fd6ff', desc: '野原を川が横切る。橋は数本だけ。川の向こうは見える',
          grass: null, flowers: { min: 2, max: 3 }, river: { width: [3, 4], bridges: [2, 3], wander: 0.35 } },
        // お花畑（2026-11-23）：広い野原が一面の花（flowers）。花の生け垣（hedges：野原ごとに perRoom 本、長さ len。壁だが見通しは通す）。
        //   flowerStep：この地形の花を踏んだとき（どこも花なので、1 歩ずつは弱く。そのかわり、歩くほど濃くなる）
        flowerField: { weight: 1, label: 'お花畑', icon: '✿', color: '#ffb3d9',
          desc: '一面の花畑。花の生け垣で道は曲がるが、見通しはいい。どこを歩いても甘い香りで、少しずつ濃くなる',
          grass: null, flowers: { min: 32, max: 38, rMin: 2, rMax: 4 }, hedges: { perRoom: [1, 2], len: [3, 6] },
          flowerStep: { mpHeal: 0.008, density: 3, lureChance: 0.08 },
          dungeon: { clearings: { min: 6, max: 8, rMin: 6, rMax: 9, attempts: 260, margin: 3 }, treeScatter: 0, aggroRange: 13 } }
      },
      // 最後の階：決まった形のボスの庭園（meadowTerrains.js の BOSS_GARDEN）。ふつうの子・援軍・冒険者・行商・罠は出ない
      bossMap: { label: '姫の庭園', desc: 'おひめさまの玉座へ続く、花の庭園',
        dungeon: { width: 46, height: 32, fovRadius: 10, reinforce: { everyTurns: 99999, maxEnemies: 0, minPathDist: 10 } } }
    },
    // ステージ 1：桃色の地下迷宮（2026-11-23。dungeon/dungeonTerrains.js・docs/stage1/design.md 1 章）。地形のくじ（階段で 4 つから 2 つ選ぶ）
    dungeon: {
      // 2026-12-28：はじめのステージなのに、いちばん抜けにくかった（断る人で 6%）ので、人数・待ち伏せ・声を聞きつけて来る子を減らした（前は balance.dungeon の値のまま：3〜4 人・待ち伏せ 3〜5 人・援軍 68 ターンごと 7 人まで・声 25%）
      dungeon: {
        hpPerFloor: 0.1,   // 前は 0.2（2 階から、倒すのに 1 手多くかかっていた）
        enemiesPerFloor: { min: 2, max: 3, perFloor: 0.4 },
        ambush: { min: 1, max: 1, minDistance: 4, mpRestore: 0.4 },
        bindCall: { chance: 0.1, min: 1, max: 1, cooldownTurns: 60, minPathDist: 5, maxPathDist: 12 },
        reinforce: { everyTurns: 95, maxEnemies: 5, minPathDist: 10 }
      },
      terrainChoices: 2,
      terrains: {
        stone: { weight: 1, label: '石の回廊', icon: '▦', color: '#ff9dcc', desc: 'いつもの部屋と通路。大広間には、甘い霧' },
        // 牢獄：部屋の上に牢（roomChance・openChance：扉の開いた牢。中にお金）。閉じた牢に prisoners 人。
        //   格子の手：閉じた牢の格子の隣を通ると、grabMpRate の MP を吸われ、grabStop の確率で足が止まる（1 ターン）
        prison: { weight: 1, label: '牢獄の区画', icon: '▥', color: '#c9a2ff', desc: '牢屋の並ぶ区画。格子の中から、女の子が手を伸ばしてくる。開いた牢には、お金',
          prison: { roomChance: 0.75, openChance: 0.35, minW: 7, minH: 6 }, prisoners: { min: 2, max: 4 }, grabMpRate: 0.04, grabStop: 0.25,
          dungeon: { rooms: { min: 9, max: 12, attempts: 160, minSize: 7, maxSize: 10 } } },
        // 浴場：広い部屋に湯船。湯気の中は steamR マスまでしか見えない。leak：通路に漏れる湯気
        bath: { weight: 1, label: '霧の浴場', icon: '♨', color: '#9fe3ff', desc: '湯気のたちこめる浴場。湯気の中は 2 マス先までしか見えず、近づかれるまで気づけない',
          bath: { minW: 9, minH: 7, steamR: 2, leak: 0.5 } },
        // 書庫：部屋に本棚の列。fallenChance：倒れた本棚で、端の通路がふさがる
        library: { weight: 1, label: '崩れた書庫', icon: '▤', color: '#e8c48a', desc: '本棚の列で見通しが悪い。棚の端を曲がると、目の前に女の子',
          library: { minW: 6, minH: 6, fallenChance: 0.5, books: 0.12 }, dungeon: { rooms: { min: 8, max: 11, attempts: 160, minSize: 6, maxSize: 9 } } }
      },
      // 最後の階：吹き抜けの大広間（dungeonTerrains.js の buildAtrium。docs/stage1/design.md 2 章）。ボスはいない。援軍・冒険者・行商・罠も無し
      //   perch：2 階の回廊に置く、遠くの技を持つ子の数（上から撃つだけで、降りてこない。主人公が上がってくると、ふつうに戦う）／ground：1 階の子の数
      bossMap: { kind: 'atrium', label: '吹き抜けの大広間', desc: '2 階の回廊から、女の子たちが見下ろしている。上がる階段は 2 つだけ。出口は 2 階の奥',
        perch: { min: 3, max: 4 }, ground: { min: 2, max: 3 },   // 2026-12-28：5〜7 人・3〜4 人から。ここまで来た人の 4 割が、ここで負けていた
        dungeon: { width: 48, height: 34, fovRadius: 14, roomLit: true, reinforce: { everyTurns: 99999, maxEnemies: 0, minPathDist: 10 } } }
    },
    // ステージ3：淫魔の繁華街（2026-11-28 作り直し。docs/stage3/district.md）。5 階：ランダムな街区の 4 階 ＋ 最後の階はカジノの館
    district: {
      boss: { hpMul: 2.6, exit: { at: { x: 54, y: 20 }, seat: { x: 52, y: 20 }, where: '館の東のはし', nightTurns: 80 } },
      enemyLevelAdd: 20,
      floorWaves: { minStart: 4, every: 20 },   // 2026-12-28：草原より抜けやすかったので、出そろうのを早く（前は、はじめに 3 人・33 ターンごと）
      // よく出る子：ギャル・バニー・サキュバス（重み ×mul）。デバッグで、ステージごとに変えられる
      spawnBias: {
        mul: 2,   // よく出る子（前は ×4。ほかの子がほとんど出なくなるので弱めた）
        species: [],
        groups: [],
        groupMembers: {}
      },
      dungeon: {
        layout: 'district',
        width: 64,
        height: 42,
        floorsPerDungeon: 5,
        hpPerFloor: 0.22,        // 5 階：最後の階で ×1.88（前の 3 階建ての 3 階 ×1.8 と同じくらい）
        fovRadius: 9,
        roomLit: true,
        enemiesPerFloor: { min: 6, max: 8, perFloor: 0.25 },
        packSize: { min: 2, max: 3 },
        reinforce: { everyTurns: 27, maxEnemies: 12, minPathDist: 9 },
        bindCall: { chance: 0.1, min: 1, max: 1, cooldownTurns: 60, minPathDist: 5, maxPathDist: 12 },   // 2026-12-28：最後の階でボスを倒す分、途中をやさしく（いつもは 25%・40 ターンに 1 回）
        aggroRange: 12
      },
      // 街区（districtTerrains.js）：階段で 2 枚の札から選ぶ（1 階はくじ）。dungeon：その街区だけの地形・視界の上書き
      //   refArea：敵の数は、歩ける床がこのマス数のときに enemiesPerFloor のまま。狭い街区ほど少なく（×0.55 まで）
      terrainChoices: 2,
      refArea: 1500,
      terrains: {
        // 噴水の広場：噴水のふち（rim）に立っていると、我慢が毎ターン restMp 戻る。代わりに、callRange マス以内の子が気づいて集まってくる
        plaza: { weight: 1, label: '噴水の広場', icon: '⛲', color: '#8fdcff',
          desc: '大きな丸い広場と屋台。見通しがよく、囲まれやすい。噴水のふちで休むと我慢が戻るが、広場じゅうの子に見つかる',
          plaza: { rx: [13, 16], ry: [9, 11], subs: [6, 8], subRx: [4, 7], subRy: [3, 5], loop: 0.7, fountainR: 2, stalls: [8, 12] },
          fountain: { restMp: 0.03, callRange: 14 },
          dungeon: { aggroRange: 13 } },
        // 地下のクラブ：暗い（fovRadius）。ダンスフロアをスポットライトが回る。光の輪（r マス）に入ると、callRange マス以内の子に見つかる（cooldownSec 秒に 1 回）
        //   shooterMul（2026-11-29）：リアルタイムの遠距離攻撃をする子（data/girlShots.js）が、この倍出やすい
        club: { weight: 1, label: '地下のクラブ', icon: '♪', color: '#c88bff', shooterMul: 3,
          desc: '暗いダンスフロアを、スポットライトがゆっくり回る。光の中に入ると、フロアじゅうの子に見つかる。歩けばよけられる',
          club: { hallW: [28, 34], hallH: [13, 16], lights: [2, 3], lightSpeed: 0.22, lightR: 2.2, stageW: 14, stageH: 4 },   // stageW・stageH：大ステージ（2026-11-30）
          spot: { callRange: 18, cooldownSec: 5, density: 6 },
          // ステージ（2026-11-29）：スポットライトに照らされると、遠距離攻撃の子が n 人、ステージに現れる（1 つの階で max 回まで）
          stageCall: { max: 3, n: [2, 3] },
          dungeon: { fovRadius: 6, roomLit: false, width: 70, height: 44 } },
        // 雨の裏通り：雨で見通しは rainR マス。軒下（EAVES）に立つと、ふつうの見通し。水たまりを踏むと、noise マス以内の子が気づく
        rain: { weight: 1, label: '雨の裏通り', icon: '☂', color: '#7fa8ff',
          desc: '細い道が入り組んだ、雨の街。見通しは 3 マス。軒下からは遠くまで見える。水たまりを踏むと、音で気づかれる',
          rain: { blockW: [6, 9], blockH: [5, 8], narrow: 0.3, dropRate: 0.22, yardChance: 0.3, eaves: 0.55, puddles: 0.08, rainR: 3, pools: [2, 3], poolR: 1.7 },   // pools・poolR：粘液の溜まり場（2026-11-30）
          puddle: { noise: 8 },
          dungeon: { roomLit: false, width: 68, height: 44 } },
        // 酒場：席（テーブルのそば）に、seated 人が座っている。隣を通るまで動かない。隣を通ると立ち上がって、誘ってくる（見せつけ）
        tavern: { weight: 1, label: '酒場', icon: '🍷', color: '#ffb36b',
          desc: 'テーブルの並ぶ広間。席に座っている子は、隣を通るまで動かない。隣を通ると、立ち上がって誘ってくる',
          tavern: { halls: [4, 6], hallW: [14, 20], hallH: [10, 13] },
          seated: { share: 0.5 },
          dungeon: { width: 70, height: 44 } },
        // スラム街：がれきの壁は hits 回叩くと壊れて、近道になる。壊す音で、noise マス以内の子が気づく
        slum: { weight: 1, label: 'スラム街', icon: '⌂', color: '#c8a27a',
          desc: '崩れかけた小屋と、がれきの入り組んだ路地。がれきの壁は 2 回叩くと壊れて近道になるが、音で気づかれる',
          slum: { plotW: 7, plotH: 6, emptyPlot: 0.08, junk: [18, 26], rubble: [12, 18] },
          rubble: { hits: 2, noise: 9 },
          dungeon: { fovRadius: 8 } }
      },
      // 出口の条件（階ごとのくじ。札に書く）。どれでも nightTurns ターン（無ければ night.turns）で夜になる（敵のレベル +levelAdd・援軍が早い）
      //   night：夜になるまで出口が無い／key：鍵を持つ子を倒すと出口が開く（夜になると、その子が自分から来る）／lamp：出口は、はじめから見えている（遠い）
      exits: {
        night: { weight: 1, label: '夜を待つ', icon: '☾', desc: '出口は、夜になるまで開かない' },
        key: { weight: 1, nightTurns: 100, label: '鍵を持つ子', icon: '🔑', desc: 'どこかの子が、出口の鍵を持っている。その子を倒すと、出口が開く' },
        lamp: { weight: 1, nightTurns: 80, label: '遠くの灯り', icon: '✦', desc: '出口は、はじめから見えている。ただし、いちばん遠く' }
      },
      night: { turns: 50, levelAdd: 6, reinforceEvery: 18 },
      // 賭けのイベント（マップ上。1 つの階に perFloor 個、種類は重ならない）。近づくと、得るものと危険が出る
      gambles: {
        perFloor: [1, 2], minDist: 10, apart: 10, noticeRange: 3,
        kinds: {
          // うたた寝の子：隣に立っているターンの終わりごとに、起きる確率 wake[0], wake[1], …。2 ターン目まで起きなければ、レリック。
          //   起きると、すぐ拘束技。その階のあいだ、レベル +levelAdd・エリート
          doze: { weight: 1, label: 'うたた寝の子', wake: [0.15, 0.3, 0.5], levelAdd: 8,
            reward: 'レリックを抱いて眠っている。隣で 1 ターン待つと、そっと取れる', risk: '隣にいるほど起きやすい。起きると、すぐに拘束される。その子は強くなる' },
          // 囮の金貨：ふつうのお金の goldMul 倍。拾うと、見えない所（range マス以内）から ambush 人
          bait: { weight: 1, label: '囮の金貨', goldMul: 5, ambush: [2, 3], range: 6,
            reward: 'お金の山（ふつうの 5 倍）', risk: '拾うと、まわりの物陰から女の子が飛び出してくる' },
          // 見せつけの舞台：見物のマスに turns ターン立っていると、レアスキル。そのあいだ毎ターン 我慢 mpRate・濃さ +density。離れると、何ももらえない
          show: { weight: 1, label: '見せつけの舞台', turns: 4, mpRate: 0.05, density: 12,
            reward: '最後まで見届けると、レアスキルを 1 つ選べる', risk: '見ているあいだ（その場から動かない）、我慢が削れて、経験値が濃くなる。途中で離れると、何ももらえない' },
          // 封じられた宝箱：結界（hp）に囲まれている。宝箱のマスに turns ターン立つと開く（レリックか、雪辱ポイント rp）。立ったとたん、callRange マス以内の子が集まる
          seal: { weight: 1, label: '封じられた宝箱', turns: 5, barrierHp: 2, callRange: 16, rp: 40, rpChance: 0.4,
            reward: '開けると、レリックか雪辱ポイント', risk: '開けるまで 5 ターン、その場を動けない。そのあいだに、封印の音で女の子が集まってくる' }
        }
      },
      // カジノの館（最後の階）：テーブルの並び（districtTerrains.js の CASINO_LAYOUTS）はくじ。台は tables 台（3 種類から）。出口は、はじめから見えている
      casino: {
        tables: 2,
        dungeon: { width: 60, height: 40, fovRadius: 10, enemiesPerFloor: { min: 5, max: 7, perFloor: 0 } }
      },
      equipChance: 0.4
    },
    // ステージ4：大娼館 桃源楼。7 階建て。1 階はロビー、2〜7 階は 10 種類の階から（data/brothelFloors.js）
    // ステージ 4：夢見の屋敷（2026-12-01。docs/new-stage4/plan.md）。6 階。部屋ごとに種類があり、棟（階のくじ）で出やすい部屋が変わる
    //   女の子はステージ 4 の 16 人（メイド長がボス）。屋敷ぜんたいのしくみ（おもてなし・決まり・巡回・鍵）は、あとで
    mansion: {
      boss: { hpMul: 3, exit: { at: 'throne', ahead: 2, where: '主の間の玉座の前' } },
      enemyLevelAdd: 12,
      // 2026-12-04：屋敷は広いので、階段の場所が早く分かる（revealStairsTurns。ほかのステージは explore.revealStairsTurns）・長居の締めつけ（警告・敵がよく湧く・大物）が遅い（pressureMul 倍のターン）
      //   段階的に出す（floorWaves）：強敵が入ってくるのも遅い
      revealStairsTurns: 50, pressureMul: 1.6,
      floorWaves: { every: 45, strongAfter: 180 },   // 2026-12-28：every 36 → 45（2026-12-04：前は every 16・strongAfter 110）
      // 部屋のしくみ（battle/combatMansion.js）
      //   noboseMax：のぼせの満タン（大浴場の湯気の 1 歩で +1。湯気の外で 1 ターン noboseCool 下がる）・noboseTurns：湯あたりで動けない・noboseLure：気づく子
      //   runeCool：魔法陣が効くまでの間・runeShrink：小さくなるターン・runeDensity：経験値の濃さ／toriiFoxChance：鳥居で狐のそばへ化かされる
      //   bedHeal・bedCool・bedLure：客室のベッド
      rooms: { noboseMax: 6, noboseCool: 1, noboseTurns: 2, noboseLure: 2, runeCool: 3, runeShrink: 4, runeDensity: 60, toriiFoxChance: 0.4, bedHeal: 0.08, bedCool: 6, bedLure: 1,
        // 2 回目：chair（大食堂の椅子）・sheet（洗濯場）・danceChance・drowse（音楽室の眠気）・clockEvery（時計塔の鐘）・confess（告解室）・vine（温室）
        chairHeal: 0.06, chairCool: 5, chairRange: 6, chairMpRate: 0.08, sheetChance: 0.25, sheetRange: 7, sheetPull: 3, danceChance: 0.35,
        drowseMax: 6, drowseTurns: 2, clockEvery: 24, confessTurns: 3, confessCool: 12, vineChance: 0.35, vineDensity: 15 },
      // ゲストと組み合わせ（2026-12-03。data/mansionRooms.js の MANSION_GUESTS・MANSION_COMBOS。dungeon/generate.js）
      //   guestChance：部屋にいる子が、その部屋に合うほかのステージの子に入れ替わる割合
      //   comboChance：組み合わせのある部屋の群れが、その組になる確率・comboMax：1 つの階の組の数まで
      mix: { guestChance: 0.18, comboChance: 0.6, comboMax: 3 },   // 2026-12-04：ゲストとの組を足したので、1 つの階の組を 3 まで
      // 部屋の地の利（2026-12-04。data/mansionRooms.js の MANSION_ROOM_COMBO）：組の部屋で放った組み合わせ技の強さ
      comboRoom: { mul: 1.25 },
      // お仕置き部屋（2026-12-03。battle/combatMansion.js の mansionCell・mansionTag）
      //   独房の扉：子のいる独房に入ると、入口に結界（doorHp 回叩くと壊れる・doorTurns ターンで開く・その子を倒しても開く）。1 つの独房は doorCool ターンに 1 回
      //   お仕置きの札：廊下に tags 枚隠れている。踏むと「決まり違反」で、子のいる独房へ運ばれて、扉が閉まる
      cell: { doorHp: 3, doorTurns: 9, doorCool: 30, maxArea: 110, tags: { min: 3, max: 5 }, tagLure: 1 },   // maxArea：これより広い部屋（大階段の広間）は独房にしない
      // 庭園の花壇（草原の花畑と同じ。combatFloor.flowerStep）
      flowers: { mpHeal: 0.03, density: 10, lureRange: 7, lureChance: 0.35 },
      // 階を選ぶ（2026-12-01）：ほかのステージと同じく、階段で 2 枚の札から次の階を選ぶ。選んだ階は、その部屋をまるごと広げた階
      //   （始まりの部屋だけは客室。部屋は大きめ：dungeon）。1 階（玄関）と最後の階（主の間）は、いままでどおり棟のくじ
      terrainChoices: 2,
      //   2026-12-03：階ごとに作りを変える（dungeon の上書き）。rooms.minW/maxW/minH/maxH（細長い部屋）・rooms.gap（部屋のあいだ）・
      //   roomShapes（部屋の形のくじ：round 楕円・octagon 八角・cross 十字・L）・corridorWidth（通路の幅）・corridorStyle（L ふつう・zigzag くねる・hub 中心へ集まる）
      terrains: {
        bath: { weight: 1, label: '大浴場', icon: '♨', color: '#9fd6ff', desc: 'どの部屋も湯船と湯気。湯気を歩くと、のぼせがたまる。真ん中の源泉は捧げの泉', dungeon: { rooms: { min: 6, max: 8, attempts: 260, minSize: 12, maxSize: 17, gap: 3 }, corridorWidth: { min: 3, max: 3 }, corridorStyle: 'hub', extraCorridorRate: 0.2 } },
        shrine: { weight: 1, label: '狐の社', icon: '⛩', color: '#ff6a4a', desc: '鳥居が並ぶ社の階。鳥居を踏むと、別の鳥居へ化かされて飛ぶ。狐が多い', dungeon: { rooms: { min: 9, max: 12, attempts: 220, minSize: 9, maxSize: 14 }, corridorWidth: { min: 3, max: 3 }, corridorStyle: 'zigzag' } },
        lab: { weight: 1, label: '魔女の研究室', icon: '⚗', color: '#9b6bff', desc: 'どの部屋にも魔法陣と大釜。魔法陣を踏むと体が変わり、大釜へ運ばれると煮られる', dungeon: { rooms: { min: 10, max: 14, attempts: 240, minSize: 8, maxSize: 12 }, roomShapes: ['L', 'L', 'octagon', 'rect'], corridorWidth: { min: 1, max: 1 }, corridorStyle: 'zigzag', extraCorridorRate: 0.3 } },
        library: { weight: 1, label: '書庫', icon: '▤', color: '#c9a07a', desc: '高い本棚の列で、見通しが悪い。棚の陰から、女の子', dungeon: { rooms: { min: 10, max: 14, attempts: 260, minW: 7, maxW: 11, minH: 11, maxH: 17 }, corridorWidth: { min: 1, max: 1 }, extraCorridorRate: 0.55 } },
        garden: { weight: 1, label: '庭園', icon: '✿', color: '#8fd06a', desc: '生け垣と花壇の庭。花を踏むと甘い香りで濃くなる。噴水は捧げの泉', dungeon: { rooms: { min: 8, max: 11, attempts: 240, minSize: 10, maxSize: 15, gap: 3 }, roomShapes: ['round', 'round', 'octagon'], corridorWidth: { min: 3, max: 3 }, corridorStyle: 'zigzag', extraCorridorRate: 0.5 } },
        greenhouse: { weight: 1, label: '温室', icon: '❀', color: '#6fc070', desc: '蔓の床が足に巻きつく。花の香りが満ちている', dungeon: { rooms: { min: 9, max: 12, attempts: 220, minSize: 9, maxSize: 14 }, roomShapes: ['round', 'octagon'], corridorWidth: { min: 3, max: 3 }, corridorStyle: 'zigzag', extraCorridorRate: 0.4 } },
        ballroom: { weight: 1, label: '舞踏室', icon: '♪', color: '#ffd36b', desc: '広いダンスフロア。となりの子に手を取られると、くるりと回されて見とれる', dungeon: { rooms: { min: 6, max: 8, attempts: 260, minSize: 12, maxSize: 17, gap: 3 }, roomShapes: ['octagon', 'rect', 'rect'], corridorWidth: { min: 3, max: 3 }, corridorStyle: 'hub', extraCorridorRate: 0.2 } },
        music: { weight: 1, label: '音楽室', icon: '♫', color: '#d8b8ff', desc: '子守歌が流れる。歩かないと眠くなり、たまると寝落ち', dungeon: { rooms: { min: 9, max: 13, attempts: 220, minSize: 8, maxSize: 12 }, roomShapes: ['octagon', 'round'], corridorWidth: { min: 2, max: 2 }, corridorStyle: 'zigzag', extraCorridorRate: 0.3 } },
        chapel: { weight: 1, label: '礼拝堂', icon: '✝', color: '#ffe6a0', desc: '告解室に入ると、懺悔が終わるまで出られない', dungeon: { rooms: { min: 8, max: 11, attempts: 240, minSize: 9, maxSize: 15 }, roomShapes: ['cross', 'rect'], corridorWidth: { min: 2, max: 2 }, extraCorridorRate: 0.25 } },
        punish: { weight: 1, label: 'お仕置き部屋', icon: '⛓', color: '#ff4fa3', desc: 'ハートの檻と引き寄せの鎖の罠が、床に隠れている', dungeon: { rooms: { min: 14, max: 18, attempts: 300, minSize: 6, maxSize: 9 }, corridorWidth: { min: 1, max: 1 }, corridorStyle: 'zigzag', extraCorridorRate: 0.25 } },
        kitchen: { weight: 1, label: '厨房', icon: '☕', color: '#f0e0c8', desc: 'クリームのぬるぬる床。滑ると、おっぱいに飛びこんでしまう', dungeon: { rooms: { min: 11, max: 15, attempts: 260, minW: 8, maxW: 13, minH: 7, maxH: 10 }, corridorWidth: { min: 1, max: 1 }, extraCorridorRate: 0.6 } },
        laundry: { weight: 1, label: '洗濯場', icon: '≋', color: '#c9d6e0', desc: 'シーツの陰から抱きつかれて、くるまれる', dungeon: { rooms: { min: 9, max: 12, attempts: 240, minW: 11, maxW: 16, minH: 8, maxH: 11 }, corridorWidth: { min: 2, max: 2 }, extraCorridorRate: 0.35 } },
        portrait: { weight: 1, label: '肖像画の回廊', icon: '▣', color: '#c9a24a', desc: '肖像画が並ぶ回廊。まっすぐ並ぶと、肖像画がウインクを撃ってくる', dungeon: { rooms: { min: 8, max: 11, attempts: 260, minW: 14, maxW: 20, minH: 8, maxH: 10 }, corridorWidth: { min: 2, max: 2 }, extraCorridorRate: 0.3 } },
        clock: { weight: 1, label: '時計塔', icon: '◷', color: '#c9a24a', desc: '振り子の床では時間がゆっくり。鐘が鳴ると、階じゅうに知られる', dungeon: { rooms: { min: 9, max: 12, attempts: 220, minSize: 9, maxSize: 13 }, roomShapes: ['octagon', 'round', 'cross'], corridorWidth: { min: 1, max: 1 }, corridorStyle: 'zigzag', extraCorridorRate: 0.3 } },
        dining: { weight: 1, label: '大食堂', icon: '☗', color: '#d8cfd8', desc: '椅子に座ると我慢が戻るが、「あーん」で口から吸われる', dungeon: { rooms: { min: 7, max: 10, attempts: 260, minW: 13, maxW: 18, minH: 9, maxH: 12 }, corridorWidth: { min: 2, max: 2 }, corridorStyle: 'hub', extraCorridorRate: 0.25 } }
      },
      // 強敵：1 階から、1 階に 1 体まで（2026-12-28：2 体から。城は 2 体のまま）
      strong: { minFloor: 1, maxPerFloor: 1, guarantee: [], guaranteeChance: 0.5 },
      dungeon: {
        layout: 'mansion',   // （階段の気配・長居・段階的に出す：stages.mansion の revealStairsTurns・pressureMul・floorWaves）
        width: 84,    // 2026-12-03：大階段・中二階を置けるよう、広く（前は 64 × 46）
        height: 60,
        floorsPerDungeon: 6,
        hpPerFloor: 0.1,   // 2026-12-28：0.2 → 0.1
        fovRadius: 8,
        rooms: { min: 11, max: 15, attempts: 220, minSize: 7, maxSize: 12 },
        halls: { min: 1, max: 2, minW: 14, maxW: 18, minH: 11, maxH: 13 },   // 2026-12-03：大階段の広間
        corridorWidth: { min: 2, max: 2 },
        extraCorridorRate: 0.35,
        // 2026-12-28：城より抜けにくかった（断る人で 0〜3%）ので、人数（前は 7〜9・+0.4/階）・待ち伏せ（3〜5 人）・声（25%・40 ターンに 1 回）・援軍（58 ターンごと 10 人まで）を減らした
        enemiesPerFloor: { min: 4, max: 6, perFloor: 0.2 },
        ambush: { min: 1, max: 1, minDistance: 4, mpRestore: 0.4 },
        bindCall: { chance: 0.1, min: 1, max: 1, cooldownTurns: 60, minPathDist: 5, maxPathDist: 12 },
        packSize: { min: 1, max: 2 },
        reinforce: { everyTurns: 90, maxEnemies: 7, minPathDist: 10 },
        aggroRange: 9
      }
    },
    brothel: {
      boss: { hpMul: 1.2, guards: 1, maxEnemies: 3, exit: { at: 'throne', ahead: 2, where: '玉座の前' } },   // まわりの子が強いので、少なめ
      enemyLevelAdd: 15,
      // よく出る子：結界を張る強敵・メイド・バニー・サキュバス（重み ×mul）
      spawnBias: {
        mul: 2,   // よく出る子（前は ×3）
        species: []
      },
      // 強敵：1 階から、1 階に 2 体まで。結界を張る子が、どの階にも必ず 1 体はいる
      // guaranteeChance：結界を張る子が必ず出る階の割合（毎階だと、この 6 人ばかりになるので半分に。満遍なく）
      strong: { minFloor: 1, maxPerFloor: 2, guarantee: [], guaranteeChance: 0.5 },
      dungeon: {
        layout: 'brothel',
        width: 72,         // 2026-12-05 作り直し：広い城（上の階と下の階は、同じ大きさ。落ちた所の真下へ）
        height: 52,
        floorsPerDungeon: 10,   // 6 階層・10 枚（data/brothelFloors.js の CASTLE_FLOOR_ORDER）
        hpPerFloor: 0.08,       // 2026-12-06：0.12 → 0.08
        hpMul: 0.7,             // 2026-12-06：女の子の HP を、ステージ全体で ×0.7
        fovRadius: 8,
        corridorWidth: { min: 2, max: 3 },
        extraCorridorRate: 0.35,
        enemiesPerFloor: { min: 2, max: 4, perFloor: 0.15 },   // 2026-12-06：4〜6（+0.3/階）→ 2〜4（+0.15/階）
        packSize: { min: 1, max: 2 },
        reinforce: { everyTurns: 90, maxEnemies: 6, minPathDist: 10 },   // 2026-12-06：36 ターンごと・10 体まで → 60 ターンごと・6 体まで
        aggroRange: 10
      },
      climaxFee: 0.25,           // お代：果てるたびに、持っているお金のこれだけ
      nominateDensity: 30,       // 「指名待ち」の扉を開けた：経験値の濃さ +（そのうえ、見とれて 1 ターン動けない）
      mirrorHits: 2,             // 鏡張りの壁は、体当たり 2 回で割れて曇る
      mirrorFee: 15,             // 弁償代（× 階）。足りない分は、体で払う（MP ×2）
      grandMirrorFee: 100,       // 大きな姿見の弁償代（× 階）。割ると、その階の鏡がぜんぶ曇る
      barrierMirrorRange: 3,     // 主人公から鏡まで、このマス以内で張られた結界は、鏡に映ってもう 1 組できる
      // 呼び鈴：鳴らすと近くの子が来る（noise マス）。代わりに、ボーイさんがお世話してくれる：MP 回復・チップ（tip × 階）・階段の場所
      bell: { noise: 10, mpHeal: 0.15, tip: 20 },
      // 部屋の種類（2026-12-05。data/castleRooms.js・battle/combatCastle.js）。数値は仮
      mix: { favChance: 0.45, comboChance: 0.2, comboMax: 1 },   // 部屋が得意な子・部屋の組（1 つの階で 1 組まで。2026-12-06：0.35 → 0.2）
      comboRoom: { mul: 1.25 },                                   // 組の部屋で放つと、技 ×1.25
      rooms: {
        bedHeal: 0.08, bedCool: 6, bedLure: 1,                    // 寝室の寝台（夢見の屋敷のベッドと同じ）
        chairHeal: 0.06, chairCool: 5, chairRange: 6, chairMpRate: 0.08,   // 宴の席（「あーん」）
        kneelDensity: 20, kneelRange: 6,                          // 謁見の間の絨毯：女の子に見られていると、ひざまずかされる（1 つの階で 1 回）
        coinGold: 12, coinLure: 3,                                // 宝物庫の金貨（× 階）：拾うと、番の子に気づかれる
        shackleTurns: 2, shackleLure: 2, shackleDensity: 20,      // 地下牢の隠れた枷
        deskDensity: 40, deskLure: 2,                             // 教室の机：座ると、補習（1 ターン動けない）
        altarTurns: 3,                                            // 礼拝堂の祭壇：弱みをさらされる
        bathDensity: 6, incenseDensity: 10,                       // 浴場・魔香の間：いるだけで、経験値が濃くなる（毎ターン）
        fleshDensity: 6, fleshStick: 0.12,        // 肉の回廊：肉の壁のとなりで揉まれる（濃くなる。我慢は削らない 2026-12-05）・肉の床に足が沈む（確率）
        wombDensity: 14, wombBeat: 3, coreDensity: 80, corePct: 6, // 胎内：毎ターン濃くなる・芯に触れると、どろどろに（1 つの階で 1 回）
        pumpTurns: 3, pumpRate: 0.5, pumpMp: 0.04, pumpLure: 3,   // 搾りの台：つながれて、毎ターン経験値を搾られる（城の蓄えになる）
        moanCharm: 0.25, moanDensity: 8, moanEvery: 4             // 嬌声の寝所：まわりの声で、見とれる・濃くなる
      }
    },
    // エクストラステージ：東洋の町（2026-12-15。docs/new-girls-2/east-stage.md）。淫魔城を抜けたあと。数値は仮
    //   5 階：はじめの 4 階は、5 つの街区からくじ（札は選ばない。同じ街区は 1 回の冒険で 1 回まで）。最後の階は楼閣の庭（ボスの階）
    //   街区だけのしくみは持たない。地図の作り（dungeon/eastTerrains.js）と見た目（ui/east3d.js）で個性を出す
    //   作りは繁華街と同じ（layout: 'district'）。夜・出口の条件・賭けのイベントは無い
    east: {
      // 2026-12-22：本編より易しかったので（断る人で、クリア 5 割）、はじめから出そろう人数を増やして、援軍を早く。HP とレベルは、少しだけ（docs/proof.md の測った結果）
      enemyLevelAdd: 25,          // 前は 22
      // 2026-12-28：城に近い難しさに。レベル・HP・人数を盛っても効かず、エリート（城の子は全員エリート）と、大きな群れが効いた
      floorWaves: { minStart: 6, every: 8, holdStrong: false },   // 前は、はじめに 5 人・10 ターンごと。強敵とエリートも、はじめからいる
      elite: { floorChance: 1, perFloor: 0, secondMul: 1, maxPerFloor: 4, reinforceChance: 0.4 },   // どの階にも、エリートが 4 人（ほかのステージは 1 人か 2 人）
      spawnBias: { mul: 2, species: [], groups: [], groupMembers: {} },
      dungeon: {
        layout: 'district',
        width: 64,
        height: 42,
        floorsPerDungeon: 5,
        hpPerFloor: 0.22,
        hpMul: 1.5,              // 2026-12-28：1.1 → 1.5
        fovRadius: 9,
        roomLit: true,
        enemiesPerFloor: { min: 9, max: 11, perFloor: 0.25 },   // 2026-12-28：7〜9 → 9〜11（床が狭い区画では、少し減る）
        packSize: { min: 3, max: 4 },   // 前は 2〜3
        reinforce: { everyTurns: 23, maxEnemies: 13, minPathDist: 9 },   // 前は 27 ターンごと・12 人まで
        bindCall: { chance: 0.5, min: 1, max: 1, cooldownTurns: 20, minPathDist: 5, maxPathDist: 12 },   // 2026-12-28：拘束の声で、来やすい（ほかのステージは 25%・40 ターンに 1 回）
        aggroRange: 16           // 2026-12-28：12 → 16
      },
      randomTerrains: true,   // 札を出さず、くじで。同じ街区は 1 回の冒険で 1 回まで（exploration.pickEastTerrain）
      refArea: 1400,
      terrains: {
        // 露天風呂（お風呂はここだけ）：湯屋に囲まれた湯の庭。岩の湯船・湯船を渡る飛び石・竹の垣
        onsen: { weight: 1, label: '露天風呂', icon: '♨', color: '#ffb0c8',
          desc: '湯屋に囲まれた、いくつもの湯の庭。湯船は岩に囲まれ、飛び石が湯の上を渡る。竹の垣の向こうは見えない',
          onsen: { pools: [4, 5], rocks: 0.35, fence: 0.5, deck: 0.25, sakura: [2, 3] },
          dungeon: { width: 64, height: 42 } },
        // 宿の座敷（中）：中庭を回廊が囲み、まわりに畳の部屋。部屋は障子で仕切られ、ところどころ襖でつながる
        inn: { weight: 1, label: '宿の座敷', icon: '⛩', color: '#ffcf9a',
          desc: '畳の部屋が、障子で仕切られて並ぶ宿。中庭を縁側の回廊が囲む。部屋の中は、戸を開けるまで見えない',
          inn: { courtW: [14, 18], courtH: [9, 11], roomW: [5, 7], roomH: [4, 5], fusuma: 0.12, table: 0.55 },
          dungeon: { width: 60, height: 40, fovRadius: 8 } },
        // 薬屋通り：大通りと細い路地。店の中に入れる。いちばん大きな建物は診療所
        apothecary: { weight: 1, label: '薬屋通り', icon: '⚕', color: '#c8e0ff',
          desc: '薬屋の並ぶ大通りと、細い路地の入り組んだ町。店の中を抜けられる。いちばん大きな建物は診療所',
          apothecary: { laneGap: [8, 12], backLane: 0.55, shops: [6, 9], racks: [6, 9] },
          dungeon: { width: 66, height: 44 } },
        // 夜桜の舞台：桜の公園。真ん中に舞台と灯籠の輪。花びらの小道・池と橋。夜なので、見通しが短い
        sakura: { weight: 1, label: '夜桜の舞台', icon: '❀', color: '#ff9ad0',
          desc: '夜桜の公園。真ん中の舞台を、灯籠が囲む。桜の木のあいだは見通せるが、夜なので遠くは見えない',
          sakura: { houses: [6, 9], stageW: [9, 11], stageH: [5, 6], pond: 0.7, trees: [22, 30], treeGap: 3 },
          dungeon: { width: 66, height: 44, fovRadius: 7, roomLit: false } },
        // 湖畔の浜：地図の上は湖（通れない・見える）。砂浜・桟橋・日傘と岩・遊歩道・茶屋
        lakeside: { weight: 1, label: '湖畔の浜', icon: '≈', color: '#8fd8ff',
          desc: '湖のほとりの砂浜。湖の向こうまで見渡せる。桟橋は行き止まり。南は茶屋の並ぶ町',
          lakeside: { lake: 0.36, piers: 3, parasols: [6, 9] },
          dungeon: { width: 66, height: 44, fovRadius: 12 } }
      },
      // 最後の階：楼閣の庭（ボスの階。ボスは、これから作る新しい子）
      lastTerrain: 'pavilion',
      lastFloor: { label: '楼閣の庭', desc: '灯籠の並ぶ参道の先に、楼閣がそびえる',
        dungeon: { width: 56, height: 40, fovRadius: 12, enemiesPerFloor: { min: 5, max: 7, perFloor: 0 } } },
      equipChance: 0.4
    },
    // エクストラステージ 2：サキュバス学園（2026-12-19。docs/academy/stage.md）。東洋の町を抜けたあと。数値は仮
    //   5 階：はじめの 4 階は、7 つの区画からくじ（札は選ばない。同じ区画は 1 回の冒険で 1 回まで）。最後の階は生徒会室（ボスの階）
    //   区画だけのしくみは持たない。地図の作り（dungeon/academyTerrains.js）と見た目（ui/academy3d.js）で個性を出す
    //   作りは繁華街・東洋の町と同じ（layout: 'district'）。夜・出口の条件・賭けのイベントは無い
    academy: {
      boss: { hpMul: 1.5, guards: 1, maxEnemies: 3, exit: { at: 'stairs', where: '会長の席のうしろ' } },   // もとの HP が、ほかのステージの 1.5 倍ある（下の hpMul）ので、3 倍にはしない
      // 2026-12-22：本編より易しかったので（断る人で、クリア 4 割）、はじめから出そろう人数を増やして、援軍を早く。HP とレベルは、少しだけ（docs/proof.md の測った結果）
      enemyLevelAdd: 29,          // 前は 26
      // 2026-12-28：城に近い難しさに。レベル・HP・人数を盛っても効かず、エリート（城の子は全員エリート）と、大きな群れが効いた
      floorWaves: { minStart: 6, every: 8, holdStrong: false },   // 前は、はじめに 5 人・10 ターンごと。強敵とエリートも、はじめからいる
      elite: { floorChance: 1, perFloor: 0, secondMul: 1, maxPerFloor: 4, reinforceChance: 0.4 },   // どの階にも、エリートが 4 人（ほかのステージは 1 人か 2 人）
      spawnBias: { mul: 2, species: [], groups: [], groupMembers: {} },
      dungeon: {
        layout: 'district',
        width: 64,
        height: 42,
        floorsPerDungeon: 5,
        hpPerFloor: 0.22,
        hpMul: 1.5,              // 2026-12-28：1.1 → 1.5
        fovRadius: 9,
        roomLit: true,
        enemiesPerFloor: { min: 9, max: 11, perFloor: 0.25 },   // 2026-12-28：7〜9 → 9〜11（床が狭い区画では、少し減る）
        packSize: { min: 3, max: 4 },   // 前は 2〜3
        reinforce: { everyTurns: 23, maxEnemies: 13, minPathDist: 9 },   // 前は 27 ターンごと・12 人まで
        bindCall: { chance: 0.5, min: 1, max: 1, cooldownTurns: 20, minPathDist: 5, maxPathDist: 12 },   // 2026-12-28：拘束の声で、来やすい（ほかのステージは 25%・40 ターンに 1 回）
        aggroRange: 16           // 2026-12-28：12 → 16
      },
      randomTerrains: true,   // 札を出さず、くじで。同じ区画は 1 回の冒険で 1 回まで（exploration.pickEastTerrain）
      refArea: 1400,
      terrains: {
        // 教室棟（中）：東西の廊下 2 本と南北の廊下 3 本。両がわに教室（黒板・教卓・机）。まん中に中庭。1 部屋は学園祭のメイド喫茶
        classWing: { weight: 1, label: '教室棟', icon: '✎', color: '#ffd9a8',
          desc: '放課後の教室が、長い廊下の両がわに並ぶ。机のあいだは見通せるが、教室の中は、戸口からのぞくまで見えない。まん中に、桜の中庭',
          classWing: { roomW: [8, 10], desks: 0.85, lockers: [3, 5] },
          dungeon: { width: 64, height: 42, fovRadius: 8 } },
        // 保健室と理科室（中）：外まわりの廊下と十字の廊下。保健室（ベッドの列）・休養室・薬品庫・理科室（実験台）・魔法薬学の教室
        clinicLab: { weight: 1, label: '保健室と理科室', icon: '✚', color: '#c8f0e0',
          desc: '白いタイルの棟。ベッドの並ぶ保健室と、実験台の並ぶ理科室。薬品庫は、棚のあいだが細い',
          dungeon: { width: 60, height: 40, fovRadius: 8 } },
        // 体育館とグラウンド（外）：北にグラウンド（トラックと芝）。南に体育館（板の床・舞台・跳び箱）と部室棟
        gymField: { weight: 1, label: '体育館とグラウンド', icon: '◎', color: '#ffb48a',
          desc: '夕焼けのグラウンドと、体育館。トラックは見晴らしがいい。体育館の中と部室は、入るまで見えない',
          dungeon: { width: 66, height: 44, fovRadius: 12 } },
        // プールと臨海の浜（外）：北は海（通れない・見える）と砂浜。南にプール（水の中は通れない・見える）と更衣室
        poolBeach: { weight: 1, label: 'プールと臨海の浜', icon: '≈', color: '#8fd8ff',
          desc: '臨海学校の浜と、学園のプール。海もプールも、水の向こうまで見渡せる。桟橋は行き止まり',
          poolBeach: { sea: 0.2, parasols: [5, 8] },
          dungeon: { width: 66, height: 44, fovRadius: 12 } },
        // 購買と調理室（中）：食堂（長い机の列）・購買（カウンターと商品棚）・調理室・家庭科室・倉庫
        canteen: { weight: 1, label: '購買と調理室', icon: '♨', color: '#ffe08a',
          desc: '長い机の並ぶ食堂と、カウンターの購買。調理室は、台のあいだを縫って歩く',
          dungeon: { width: 60, height: 40, fovRadius: 8 } },
        // 図書室と音楽室（中）：図書室（本棚の列は見通せない。まん中に読書の広場）・音楽室（舞台とグランドピアノ）・練習室
        bookMusic: { weight: 1, label: '図書室と音楽室', icon: '♪', color: '#d8b8ff',
          desc: '背の高い本棚が並ぶ図書室。棚の向こうは見えない。となりは、グランドピアノの音楽室',
          dungeon: { width: 62, height: 40, fovRadius: 8 } },
        // 寮と裏庭の社（外）：北に裏庭（芝・参道・社・灯籠・桜・池）。南に寮（まん中の廊下の両がわに、小さな部屋）
        dormShrine: { weight: 1, label: '寮と裏庭の社', icon: '⛩', color: '#ffa8c8',
          desc: '桜の裏庭の奥に、小さな社。参道を灯籠が照らす。南は寮。小さな部屋が、廊下の両がわに並ぶ',
          dungeon: { width: 64, height: 44 } }
      },
      // 最後の階：生徒会室（ボスの階。ボスは、胸の天秤の生徒会長）
      lastTerrain: 'councilRoom',
      lastFloor: { label: '生徒会室', desc: '赤い絨毯の廊下の先に、生徒会室。大きな机の向こうで、生徒会長が待っている',
        dungeon: { width: 52, height: 40, fovRadius: 10, enemiesPerFloor: { min: 5, max: 7, perFloor: 0 } } },
      equipChance: 0.4
    }
  },
  dungeon: {
    width: 66,
    height: 46,
    floorsPerDungeon: 5,
    hpPerFloor: 0.2,                  // 1 階深くなるごとに、敵の HP +20%（階の少ないステージほど大きい）
    // 複数の敵に囲まれやすいよう、広めの部屋と大広間、幅の広い通路にする
    rooms: { min: 6, max: 9, attempts: 120, minSize: 6, maxSize: 11 },
    halls: { min: 1, max: 2, minW: 13, maxW: 17, minH: 9, maxH: 12 },   // 大広間
    corridorWidth: { min: 2, max: 3 },
    extraCorridorRate: 0.5,
    fovRadius: 8,
    // 女の子が、見て気づく広さ：見える広さ（fovRadius）から、これだけ引く（2026-12-28：見える広さを 1〜2 マス広げた。気づかれる距離は、前のまま）
    //   from：これより広く見えるマップでは far、ほかは near。マップごとに決めるなら noticeRadius（dungeon/floorMap.js の canNotice）
    noticeLess: { near: 1, far: 2, from: 11 },
    roomLit: true,
    enemySpecies: ENEMIES.filter((enemy) => !enemy.npcOnly).map((enemy) => enemy.id),   // 堕ちた冒険者（npcOnly）は、ふだんは出ない
    guestShare: 0.1,                  // ほかのエリア（ステージ 1・2）の子が、まざって出る割合（data/stages.js の stageGuests。ボスは来ない）
    defaultSpawnWeight: 1,            // 出現率の標準（デバッグ設定の「敵ごとの出現頻度」で上書き）。階・格・群れ・前に出た種族などは見ない
    // 個体ごとの重み。デバッグ画面で指定した敵は、その値で上書きできる。
    enemiesPerFloor: { min: 3, max: 4, perFloor: 0.5 },   // 階が深いほど perFloor ずつ増える
    packSize: { min: 1, max: 2 },     // 敵は1〜2体ずつ（固まりすぎない）
    packSpread: 9,                    // 群れどうしは、このマス数以上離す
    repeatPenalty: 0.2,               // 同じ階で同じ種族が続かないよう、出た種族の重みにこの倍率（援軍にも効く）
    // 満遍なく出す：これまでに出会った回数（persistent.spawnSeen）が、同じ格（ふつうの子／強敵）の平均より少ない子ほど出やすい
    //   倍率 = ((平均 + k) / (回数 + k)) ^ power を min〜max に。特別な階・ステージのよく出る子で偏っても、遊ぶうちに均される
    spawnBalance: { enabled: true, k: 4, power: 1, min: 0.25, max: 4 },
    runRepeatPenalty: 0.5,            // 同じ冒険の前の階に出た種族も、少し出にくい
    relatedPackChance: 0.4,           // 群れの仲間が、頭と関連のある敵（enemyGroups.js）になる確率
    packRadius: 2,
    // 時間がたつと、見えない所から敵が増える（maxEnemies まで）
    reinforce: { everyTurns: 68, maxEnemies: 7, minPathDist: 10 },
    // 拘束されると、声を聞きつけた敵が見えない所から来る。bindAggroRange 以内の敵も気づいて寄ってくる
    bindCall: { chance: 0.25, min: 1, max: 1, cooldownTurns: 40, minPathDist: 5, maxPathDist: 12 },   // 拘束の声を聞きつけて来る子（chance で 1 人。来たら cooldownTurns は来ない）
    bindAggroRange: 18,
    // 大広間の待ち伏せ：入ると MP が mpRestore だけ戻り、縁に min〜max 体の敵が現れる
    ambush: { min: 3, max: 5, minDistance: 4, mpRestore: 0.25 },
    enemyMinDistance: 7,
    aggroRange: 9,
    wanderChance: 0.5,
    allies: []   // 僧侶ちゃんは、いったん出さない（戻すときは ['priest']）
  },
  // 接敵したら、自分のターンと敵のターンをはっきり分ける（連打の誤動作を防ぐ）
  turn: {
    stunShowSec: 0.9,         // 行動不能で流れるターンは、これだけ長く「動けない」を見せてから流す
    engageRange: 2,         // 見えている敵がこのマス以内にいたら「接敵」
    bannerSec: 0.9,         // 「自分のターン」の表示
    inputLockSec: 0.4,      // 自分のターンになってから、この秒数の入力は受け付けない（連打の残りを捨てる）
    walkLockSec: 0.14,      // 接敵中に、クリックの歩きが続くときの、1 歩の間（2026-12-25。このあいだに押したクリックは、次の行き先になる）
    comboMax: 3             // 連撃が続けて起こる上限
  },
  explore: {
    moveSec: 0.12,
    tapWindowSec: 0.2,
    diagonalGraceSec: 0.05,
    mergeSec: 0.06,
    keyHoldSec: 0.6,       // 自分の番の始め（turn.inputLockSec のあいだ）に押したキーを、取っておく長さ（2026-12-23）
    pointerHoldSec: 1.2,   // 敵の番のあいだにしたクリック・フリックを、自分の番まで取っておく長さ（2026-12-09。exploration.handleEvents）
    cameraFollow: 14,
    bannerSec: 2.5,
    minimapScale: 3,
    revealStairsTurns: 160,
    stairSensePer: 40,        // 勇者のスキルウェブ「階段の気配」1 段ごとに、階段が分かるまでのターン -これだけ
    searchRadius: [0, 8, 16, Infinity],   // ミニマップに映る敵の範囲（索敵の段 0〜3。0 は見えている敵だけ）   // 同じ階でこのターン数を過ぎると、ミニマップに次の階段が出る（floorPressure.warnTurn の警告と同じとき）
    combatSec: 0.22,
    // クリックの歩き（2026-12-25。dungeon/clickWalk.js）：避けたいマスに足す重さ（1 歩 ＝ 10）
    walk: {
      contact: 25,       // 見えている女の子の、すぐとなり
      aimed: 20,         // 技の予告が出ているマス
      special: 15,       // 特別な階のマス・香りや光の中
      hazard: 400,       // 見えているトラップ・罠・ぬるぬるの床・結界・飢えた祭壇・捧げの泉（ほかに道があれば、通らない）
      avoidSteps: 3,     // contact・aimed・special を避けて、余分に歩いてよい歩数（これより長く回るなら、まっすぐ）
      drop: 12,          // 段を使わずに飛び降りる
      nearStep: 0.12,    // 行けないマスを押したとき：近さ（マス）に、1 歩につきこれだけ足して、いちばん小さいマスへ
      detour: 5,         // 女の子がそばにいるとき、まっすぐよりこれ以上多く歩くなら、先に知らせる
      sightTurns: 8      // これだけのターン前まで見えていた子は、また見えても、足を止めない
    }
  }
};
