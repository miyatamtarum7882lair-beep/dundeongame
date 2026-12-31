// File: src/data/girlMeters.js
// 女の子ごとの「たまっていくもの」（カモ度・キスの印・とろけ・安心 など）。その冒険のあいだだけ（save.currentRun.girlMeters）
//   画面の状態一覧（右下）に出す。中身のしくみは battle/girls/<子のID>.js、数値は balance.js の girls
//   glyph 右下のアイコンの 1 文字 / label 名前 / color 色 / max 上限（ゲージの割合）/ detail(n, run) 表示 / short(n, run) 印の下の字（無ければ detail のはじめの数）/ desc カーソルを合わせたときの説明
import { B } from './balance.js';

export const GIRL_METERS = {
  // ---- 召喚の子（2026-12-12。battle/combatSummon.js・battle/girls/summon/）----
  'summon.vessel': { glyph: '召', label: '召喚の器', color: '#ff4fa3', max: 100, detail: (n) => `${Math.floor(n)}%`, desc: ['吸われた経験値がたまる', '満ちると、3 ターン後に召喚の子（ボス級）が出る'] },
  'hornNun.sin': { glyph: '罪', label: '罪', color: '#b01838', max: 20, detail: (n) => `${n}`, desc: ['角の背教シスターに、受け入れた・果てた数', '多いほど、彼女の技が重い', '彼女で果てると「胸に弱い」が刻まれる'] },
  'goldEmpress.paid': { glyph: '金', label: '買い取り', color: '#d0a020', max: 30, detail: (n) => `${n}`, desc: ['黄金の女帝に買い取られた数', '多いほど、彼女が強い。倒すと、装備だけ戻る'] },
  'roseBride.mero': { glyph: '恋', label: 'メロメロ', color: '#ff6fa8', max: 10, detail: (n) => `${n}/10`, desc: ['薔薇園の花嫁のそばにいるとたまる', '10：ハートの檻（3 ターン出られない）', '彼女で果てると、次の階まで残る'] },
  'moonWolf.photo': { glyph: '写', label: '写し', color: '#a0b0e0', max: 30, detail: (n) => `${n} 枚`, desc: ['月夜の狼に撮られた、負けた姿', '多いほど、階の子みんなが少し強い', '彼女で果てると、次の冒険まで残る'] },
  // ---- 最後のステージ（2026-12-05。battle/girls/stage5/）----
  'queenSucc.obey': { glyph: '冠', label: '従順', color: '#c02060', max: 5, detail: (n) => `${n}/5${n >= 5 ? '（玉座）' : ''}`, desc: ['女王さまの命令に従った数', '1 つごとに、彼女の吸う量 +10%', '5：足置きの玉座'] },
  'dragonMiko.hoard': { glyph: '宝', label: '宝物庫', color: '#ff9a60', max: 30, detail: (n) => `${Math.floor(n)}/30`, desc: ['竜娘の巣にしまわれた経験値', '多いほど、竜娘が強く吸う。倒すと床に戻る'] },
  'lickOnee.imagine': { glyph: '想', label: '想像', color: '#4a80ff', max: 20, detail: (n) => `${Math.floor(n)}/20${n >= 20 ? '（答え合わせ）' : ''}`, desc: ['見せなめで、想像させられた数', '10 ごとに、口に弱くなる', '20：「全部、想像どおり」'] },
  'crestGal.crest': { glyph: '紋', label: '淫紋', color: '#ff40a0', max: 3, detail: (n) => `${n} 段`, desc: ['果てるたびに育つ（誰でも）', '拘束のたびに、さらに削れて、濃くなる', '3：「淫紋の満開」'] },
  'fallingAngel.debt': { glyph: '借', label: '借り', color: '#80d0ff', max: 9999, detail: (n) => `${Math.floor(n)}`, desc: ['天使・聖女に助けてもらった分', '我慢の最大値の 6 割をこえると、取り立て'] },
  'whiteSucc.vessel': { glyph: '器', label: '白い器', color: '#c0c0ff', max: 30, detail: (n) => `${Math.floor(n)}/30`, desc: ['純白のサキュバスに清めてもらった分', '多いほど吸われやすい。満ちると、階じゅうの子に配られる'] },
  'bellGirl.bell': { glyph: '鈴', label: '鈴', color: '#ffd040', max: 3, detail: (n) => `${n}/3`, desc: ['多いほど、遠くから音で気づかれる', '階段を降りると、鈴の子が追ってくる'] },
  'prefect.violation': { glyph: '違', label: '違反ノート', color: '#a0a0c0', max: 9, detail: (n) => `${n}`, desc: ['風紀委員長の前で、走る・振りほどく・叩くと増える', '3：居残り（結界と反省文）'] },
  'clawFiend.tribute': { glyph: '献', label: '献上', color: '#8020a0', max: 40, detail: (n) => `${n}`, desc: ['ほかの子が吸った分の、大悪魔への献上', '多いほど、大悪魔が強く吸う'] },
  'collarImp.tribute': { glyph: '納', label: '上納', color: '#ffd36b', max: 999999, detail: (n) => `${Math.floor(n)}`, desc: ['首輪の子に納めたお金', '倒すと、半分戻る'] },
  'pirate.cargo': { glyph: '荷', label: '積み荷', color: '#a02040', max: 10, detail: (n) => `${n}`, desc: ['女海賊に奪われた物とお金', '身代金で 1 つ、倒すとぜんぶ戻る'] },
  'bully.nick': { glyph: '名', label: 'あだ名', color: '#b07850', max: 6, detail: (n) => `${n}`, desc: ['いじめっ子につけられたあだ名', '多いほど、強く吸われる。次の冒険でも残る'] },
  // ---- ステージ 4（2026-12-01。battle/girls/stage4/）----
  'brattyMaid.ear': {
    glyph: '耳', label: '耳とろけ', color: '#ff5fa8', max: 100,
    detail: (n, run) => {
      const L = B.girls?.brattyMaid?.kit?.lick ?? {};
      const sec = run?.bmAtkFloor === run?.floor ? run?.bmAtkSec ?? 0 : 0;
      const atk = Math.round(Math.min(1 - (L.atkMin ?? 0.3), (L.atkPerSec ?? 0.015) * sec) * 100);
      return `${Math.floor(n)}/100${n >= 100 ? '（耳イキ）' : n >= 70 ? '（よわよわ）' : n >= 50 ? '（もう片方の耳へ、呼ぶ）' : ''}${atk > 0 ? `・攻撃 −${atk}%` : ''}`;
    },
    desc: ['たまる：生意気なネコメイドの、耳舐め魔法・口の技', '離れても続く。叩く・倒す・次の階で、途切れる', 'なめられた時間だけ、その階の攻撃力が下がる', '30 骨抜き・50 両耳なめ・70 よわよわ・100 耳イキ']
  },
  'secretarySucc.hypno': {   // 2026-12-03：爆乳サキュバス（girls/stage4/bigBust.js）
    glyph: '乳', label: '乳催眠', color: '#ff4fa3', max: 100,
    detail: (n) => `${Math.floor(n)}/100${n >= 80 ? '（深い）' : n >= 45 ? '（見とれ）' : ''}`,
    desc: ['たまる：爆乳サキュバスの胸を近くで見る・胸の技', '離れると戻る', '45 見とれ（手や足が止まる）・60 アイテムも封じられる・80 深い・100 乳催眠']
  },
  'milkMama.baby': {
    glyph: '哺', label: 'バブ度', color: '#ffc0d0', max: 100,
    detail: (n) => `${Math.floor(n)}/100${n >= 100 ? '（バブ堕ち）' : n >= 60 ? '（よちよち）' : n >= 30 ? '（あまえんぼ）' : ''}`,
    desc: ['たまる：ミルクのお姉さんの技（小さいあいだは 1.5 倍）', '離れると戻る', '30 吸われやすい・60 攻撃が弱い・100 バブ堕ち']
  },
  'wetMaid.wet': {
    glyph: '濡', label: '濡れ度', color: '#40b0e0', max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: ['濡れたメイドの技でたまる', '多いほど、絞り（拘束）で強く吸われて、こぼれる', '100：「しぶきの嵐」']
  },
  'headMaid.menu': {
    glyph: '膳', label: 'お給仕の献立', color: '#e0a030', max: 5,
    detail: (n, run) => (run.hmMenu ? run.hmMenu.order.map((p, k) => ({ mouth: '口', bust: '胸', hand: '手', hip: '尻', foot: '足' }[p] + (k < run.hmMenu.i ? '✓' : k === run.hmMenu.i ? '←' : ''))).join(' ') + (run.hmMenu.scold ? '（おしかり：次は倍）' : '') : ''),
    short: (n, run) => ({ mouth: '口', bust: '胸', hand: '手', hip: '尻', foot: '足' }[run.hmMenu?.order[run.hmMenu.i]] ?? ''),   // いまの一品
    desc: ['メイド長が責めてくる部位の順番（← がいま）', '5 品受けると「フルコース」', 'よけると「おしかり」：次の 1 品が倍']
  },
  'maskedNun.sin': {
    glyph: '罪', label: '見てしまった罪', color: '#a070e0', max: 6,
    detail: (n) => `${Math.floor(n)}/6`,
    desc: ['マスクのシスターの、背中を見ていると増える', '4：お尻の懺悔（下敷きの拘束）', '告解を受けると消えるが、お尻に弱くなる']
  },
  'smugAngel.score': {
    glyph: '点', label: '天使の採点', color: '#c040c0', max: 100,
    detail: (n) => `${Math.max(0, 100 - Math.round(n))} 点`,
    desc: ['減る：誘いに乗る・拘束から逃げる', '低いほど、小生意気な天使に吸われる', '30 点以下：階の子みんなに居場所が知られる']
  },
  'tamer.tame': {
    glyph: '躾', label: 'なつき度', color: '#ffb020', max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: ['たまる：トレーナーのなでなで・誘いを受ける', '高いほど、遠くから呼び戻される', '100：「しつけ」']
  },
  'oldFox.tails': {
    glyph: '尾', label: '千年の狐のしっぽ', color: '#d0a030', max: 4,
    detail: (n) => `${5 + Math.round(n)} 本`,
    desc: ['分身が雫を拾うたびに増える', '多いほど、千年の狐が強く吸う', '9 本：「九尾」']
  },
  'skirtMaid.peek': {
    glyph: '裾', label: 'たくし上げ', color: '#a060d0', max: 60,
    detail: (n) => `${Math.floor(n)}cm`,
    desc: ['たくし上げのメイドの、スカートの高さ', '30cm：見とれて、太ももの檻に捕まりやすい', '檻でこぼれた雫は、彼女を倒すまで拾えない']
  },
  'thiefChan.kamo': {
    glyph: '鴨',
    label: 'カモ度',
    color: '#ffd36b',
    max: 100,
    detail: (n, run) => (run.girlMeters?.['thiefChan.kamoLock'] ? 'カモ確定' : `${Math.floor(n)}/100`),
    short: (n, run) => (run.girlMeters?.['thiefChan.kamoLock'] ? '確定' : `${Math.floor(n)}`),
    desc: ['上がる：見とれる・受け入れる・連打をやめる', '下がる：振り向く・抜け出す・断る・倒す', '高いほど、シーフちゃんに吸われる', '100：この冒険のあいだ、下がらない']
  },
  'kissDevil.mark': {
    glyph: '唇',
    label: 'キスの印',
    color: '#ff4f9a',
    max: 6,
    detail: (n) => `💋×${Math.floor(n)}`,
    desc: ['キス小悪魔のキスで増える', '3 目が離せない・4 歩み寄ってしまう・5 動けない', '減る：2 ターンキスされない・彼女を叩く']
  },
  'peachGal.melt': {
    glyph: '蕩',
    label: 'とろけ',
    color: '#ff9fc8',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: ['たまる：ももちゃんの甘いもやの中（外で減る）', '30 おねだりが出やすい・60 心が揺れる']
  },
  'peachGal.friend': {
    glyph: '仲',
    label: 'ももちゃんの仲良し度',
    color: '#ffb3c8',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: ['上がる：おねだりを受ける・もやの中にいる', '下がる：断る・彼女を叩く', '高いほど、強く吸われる']
  },
  'jitoMaid.watch': {
    glyph: '観',
    label: 'メイドさんの観察',
    color: '#8fa3c8',
    max: 5,
    detail: (n) => `📓×${Math.floor(n)}`,
    desc: ['上がる：メイドさんに見られる・同じ方向へ避ける', '下がる：彼女を叩く・違う向きに避ける・隠れる', '1 弱い所を知られる・2 突かれる・3 先を読まれる・4 焦らされる・5 記録、完了']
  },
  'sweetOnee.relief': {
    glyph: '安',
    label: '安心',
    color: '#ffc6dc',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100 ♥`,
    desc: ['上がる：甘やかしを受ける・そばで何もしない', '下がる：甘やかしお姉さんを叩く・断る・離れる', '80 甘やかしドレイン・100 捕まると身を任せてしまう']
  },
  'fallenSister.count': {
    glyph: '審',
    label: '審判のカウント',
    color: '#9a7bff',
    max: 5,
    invert: true,
    show: (n, run) => Boolean(run.sisterCounting),
    detail: (n) => (n <= 0 ? '審判' : `あと ${Math.ceil(n)}`),
    desc: ['減る：堕ちたシスターの技・そばで何もしない', '0：「審判の踏みしめ」', '彼女を叩くと 1 戻る。5 マス離れると止まる']
  },
  'fallenDancer.fever': {
    glyph: '舞',
    label: '熱狂',
    color: '#ff5f7e',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: ['上がる：堕ちた踊り子の踊りを見る', '下がる：彼女を叩く・見えない所にいる', '40 見とれる・70 腰振り搾りの舞・100 歩み寄ってしまう']
  },
  'bustSuccubus.addict': {
    glyph: '乳',
    label: 'おっぱい中毒',
    color: '#ff3355',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: ['上がる：おっぱいサキュバスの胸の技', '下がる：彼女を叩く・離れる', '30 叩くとき、胸に触れることがある・80 わからせぱふぱふ・100 必ず触れる']
  },
  'plumpGal.thrill': {
    glyph: '見',
    label: 'ギャルのときめき',
    color: '#ff6f9f',
    max: 100,
    detail: (n) => `${Math.floor(n)}/100`,
    desc: ['上がる：むちむちギャルに、果てるところを見られる', '下がる：彼女を叩く・時間がたつ', '40 見ながら彼女も吸う・70 特等席の観賞・100 全身ホールドが強い']
  },
  // ---- ステージ 2（docs/stage2/design.md）----
  'nekoMaid.snack': {
    glyph: '猫', label: 'つまみ食い', color: '#ffcc33', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['ねこみみメイドのつまみ食いで上がる', '80：「ぜんぶもらうにゃ」']
  },
  'soleImp.loose': {
    glyph: '足', label: 'ほぐれ', color: '#9966ff', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['上がる：あしうら小悪魔の足の技（花畑で 1.5 倍）', '下がる：彼女を叩く', '高いほど、足で吸われる。転ぶと、按摩が来る']
  },
  'traineeSuccubus.conf': {
    glyph: '見', label: '見習いの自信', color: '#ff5577', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['上がる：見習いサキュバスが吸う・果てさせる', '下がる：彼女を叩く', '39 まで 吸う量 ×0.8・80 から ×1.3']
  },
  'bustOnee.amae': {
    glyph: '甘', label: '甘え', color: '#ff88aa', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['おっぱいお姉さんの技で上がる。離れると下がる', '50：叩こうとして、抱きついてしまうことがある']
  },
  'nigiIdol.watch': {
    glyph: '観', label: '観察', color: '#33ccff', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['我慢が減っているところを、にぎにぎアイドルに見られると上がる', '高いほど、強く吸われる。叩くと下がる', '80：「ファンサの握手会」']
  },
  'hypnoSister.hypno': {
    glyph: '催', label: '催眠', color: '#d9b8ff', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['たまる：清楚なシスターの胸の技・揺れるペンダントを見る', '30 攻撃が弱い・60 見える範囲が狭い・100 自分から出してしまう', '祈りの結界の中では 2 倍']
  },
  'twinAngel.train': {
    glyph: '躾', label: 'しつけ', color: '#9fd0ff', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['ささやきの双子の命令に従うとたまる', '従うと我慢が少し戻り、従わないと削れる', 'ないしょ話のあとは、逆の命令', '100：自分から横になる']
  },
  'meltBunny.melt': {
    glyph: '蕩', label: 'とろけ', color: '#ffb36b', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['とろけバニーのお尻の技でたまる', '50 こぼれる量 +1・80「とろけ座り」・100 拘束が長い', 'こぼれた雫を拾った子は、強くなる']
  },
  'bigHipBunny.craze': {
    glyph: '夢', label: '夢中', color: '#ff8fc0', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['大きなお尻のバニーのお尻を見ているとたまる', '100：次のお尻の技が、避けられない', '壁際で押されると、座られる（拘束）']
  },
  'pleadBunny.plead': {
    glyph: '願', label: 'お願い', color: '#c8a8ff', max: 5, detail: (n) => `${Math.floor(n)}/5`,
    desc: ['おねだりバニーのお願いを聞いた数（黙っていても進む）', '手 → 指 → ハグ → キス → ぜんぶ', '断ると、まわりの子が怒る']
  },
  'loveBunny.love': {
    glyph: '恋', label: '恋心', color: '#ff6fb8', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['たまる：両想いのバニーの胸の技・ポーズを見る', '高いほど、彼女を叩けない', '100：告白']
  },
  'pamperOnee.depend': {
    glyph: '依', label: '依存', color: '#ffd6a0', max: 100, detail: (n) => `${Math.floor(n)}/100`,
    desc: ['ひとりじめのお姉さんに癒やされるとたまる', '高いほど、ほかの回復が効きにくい', '彼女が見えないと、寂しさで我慢が削れる']
  },
  'kissBunny.lips': {
    glyph: '唇', label: '唇の跡', color: '#ff4f7a', max: 5, detail: (n) => `${Math.floor(n)}/5`,
    desc: ['投げキッスのバニーのキスで増える（床のキスも）', '多いほど、彼女の口の技が強い', '5：「舌を絡める深いキス」']
  },
  'thighBunny.mark': {
    glyph: '刻', label: '刻み', color: '#cc6688', max: 5, detail: (n) => `${Math.floor(n)}/5`,
    desc: ['むちももバニーの太ももで増える', '4：「刻みの太ももしぼり」', '5：「足に弱い」+1%']
  }
};
