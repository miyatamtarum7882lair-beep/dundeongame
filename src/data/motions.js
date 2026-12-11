// File: src/data/motions.js
// ドット絵のモーションの登録表。
// モーションを増やすときは、MOTIONS に1つ足し、CHARACTER_MOTIONS のキャラに ID を足す。
//
// ファイル名の決まり:
//   work/<キャラID>/<モーションID>.png         そのモーションのコマを横一列に並べた1枚（draw が1なら1コマ）
//   work/<キャラID>/<モーションID>_<番号>.png  手直ししたコマだけを差し替えるとき（番号は layout の位置。1から）
//
// layout の書き方（シートに並ぶ順。左から）:
//   'd1' 'd2' …  このモーションの画像の、1コマ目・2コマ目…
//   'idle'       待機の1コマ目
//   '=2'         この layout の2番目と同じコマ（コピー）
//   '~2'         この layout の2番目を左右反転したコマ
//
// fps: 再生の速さ / loop: false は1回だけ再生（攻撃・特殊攻撃・被弾）/ optional: なくても警告しない
export const MOTIONS = [
  { id: 'idle', label: '待機', dir: '正面（下向き）', draw: 1, layout: ['d1', '=1'], fps: 2, loop: true,
    poses: ['まっすぐ立って、こちらを向く'] },
  { id: 'walk_down', label: '歩き（正面）', dir: '正面（下向き）', draw: 1, layout: ['idle', 'd1', '=1', '~2'], fps: 6, loop: true,
    poses: ['歩き。右足を前に出した瞬間'] },
  { id: 'walk_up', label: '歩き（背面）', dir: '背面（上向き）', draw: 2, layout: ['d1', 'd2', '=1', '~2'], fps: 6, loop: true,
    poses: ['背面の立ち姿', '背面で歩く。右足を前に出した瞬間'] },
  { id: 'walk_side', label: '歩き（横）', dir: '右向き', draw: 3, layout: ['d1', 'd2', '=1', 'd3'], fps: 6, loop: true,
    poses: ['横向きの立ち姿', '横向きで歩く。右足を前に出した瞬間', '横向きで歩く。左足を前に出した瞬間'] },
  { id: 'hit', label: '被弾', dir: '正面（下向き）', draw: 1, layout: ['d1'], fps: 8, loop: false,
    poses: ['のけぞって驚いた顔'] },

  { id: 'attack_down', label: '攻撃（正面）', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 8, loop: false,
    poses: ['右腕を後ろに引いて、拳を握って構える', '右腕を前へ振り抜く。拳は握ったまま、体を前へ傾ける'] },
  { id: 'attack_side', label: '攻撃（横）', dir: '右向き', draw: 2, layout: ['d1', 'd2'], fps: 8, loop: false,
    poses: ['右腕を後ろに引いて、拳を握って構える', '右腕を前へ振り抜く。拳は握ったまま、体を前へ傾ける'] },
  // 2026-12-03：上を向いて攻撃（combatShared.attackTag が使う。前は絵が無く、仮の動きだった）
  { id: 'attack_up', label: '攻撃（背面）', dir: '背面（上向き）', draw: 2, layout: ['d1', 'd2'], fps: 8, loop: false,
    poses: ['背面で、右腕を後ろに引いて、拳を握って構える', '背面で、右腕を前（画面の奥）へ振り抜く。拳は握ったまま、体を前へ傾ける'] },
  { id: 'guard', label: 'ガード', dir: '正面（下向き）', draw: 1, layout: ['d1'], fps: 8, loop: false,
    poses: ['両腕を前で交差させて身を守る'] },

  { id: 'skill_blowKiss', label: '特殊攻撃：投げキッス', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false,
    poses: ['片手を口元に当てる（構え）', '手を前へ送り出す（発動）'] },
  { id: 'skill_pinkBreath', label: '特殊攻撃：桃色の吐息', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false,
    poses: ['息を吸って胸を張る', '顔を前へ向けて息を吹く'] },
  { id: 'skill_sexyPose', label: '特殊攻撃：セクシーポーズ', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false,
    poses: ['腰に手を当てて振り返る', 'いたずらっぽく微笑んでウィンクする'] },

  { id: 'panic', label: '動揺', dir: '正面（下向き）', draw: 1, layout: ['d1'], fps: 6, loop: true, optional: true,
    poses: ['あたふたして両手を振る'] },
  { id: 'trance', label: '見入り', dir: '正面（下向き）', draw: 1, layout: ['d1'], fps: 6, loop: true, optional: true,
    poses: ['ぼうっと立ち尽くして見とれている'] },
  { id: 'flee', label: '逃走', dir: '右向き', draw: 1, layout: ['d1'], fps: 6, loop: true, optional: true,
    poses: ['怯えて走り出す'] },
  { id: 'cast', label: '魔法（回復・バフ）', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false, optional: true,
    poses: ['両手を胸の前で合わせる', '両手を前へ広げて差し出す'] },

  { id: 'charm', label: '誘惑（見とれ）', dir: '正面（下向き）', draw: 4, layout: ['d1', 'd2', 'd3', 'd4'], fps: 6, loop: true, optional: true,
    poses: ['こちらに目線を向ける', '片手で手招きする', '微笑む', '手招きを戻す'] },
  // 作り直し（docs/rework-plan.md 3-4）で 1 コマにした
  { id: 'beg', label: '命乞い誘惑', dir: '正面（下向き）', draw: 1, layout: ['d1'], fps: 6, loop: false, optional: true,
    poses: ['その場にしゃがみ込み、両手を胸の前で合わせて上目づかいでお願いする'] },
  // その子だけの必殺技のポーズ（構え・発動）。ポーズの中身は子ごとに依頼文で決める
  { id: 'skill_signature', label: '必殺技', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false, optional: true,
    poses: ['必殺技の構え', '必殺技の発動'] },
  // 2026-12-08：技の予告（見せつける構え）。前は必殺技の絵を、予告と本番の両方に使っていた。予告の技（見せる技）はこれを出す
  { id: 'skill_tell', label: '技の予告（構え）', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2', '=2'], fps: 4, loop: false, optional: true,
    poses: ['これから使う技を、見せつけて予告する構え', '予告の決めポーズ（そのまま少し止まる）'] },
  // 2026-12-08：技の種類ごとのコマ（その技を持つ子だけ。SKILL_MOTIONS）。絵が無ければ、前のコマ（motionAlt）で出す
  { id: 'skill_breath', label: '吐息・香り', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false, optional: true,
    poses: ['胸いっぱいに息を吸いこみ、ほおを少しふくらませる（ため）', '唇をすぼめて、こちらへ「ふーっ」と長く吹きかける。体を少し前へ乗り出す'] },
  { id: 'skill_stomp', label: '踏みつけ', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 8, loop: false, optional: true,
    poses: ['片脚をひざの高さまで上げて、足の裏をこちらへ向ける（ため）', '上げた足を、前の床へ踏み下ろす（つま先から）。太ももがむっちりと張る'] },
  { id: 'skill_hip', label: 'お尻で迫る', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 7, loop: false, optional: true,
    poses: ['くるりと後ろを向き、ひざに手をついて、お尻を後ろへ突き出す（ため）。肩ごしにこちらを見る', '腰を落として、お尻をこちらへ押しつける。お尻の丸みがいちばん大きく見える形'] },
  { id: 'skill_kiss', label: '投げキッス', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false, optional: true,
    poses: ['指先を唇に当てて、目を閉じる（ため）', '唇から離した手のひらを、こちらへ向けて投げる。片目を閉じて笑う'] },
  { id: 'skill_cast', label: '魔法', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false, optional: true,
    poses: ['両手を胸の前で向かい合わせて、力をためる（ため）', '両手を前へ突き出して、魔法を放つ。髪とすそがふわりと広がる'] },
  { id: 'skill_clone', label: '分身', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false, optional: true,
    poses: ['両手の指を胸の前で組んで、目を閉じる（ため）', '組んだ指をほどいて両腕を左右へ広げ、片目を開けて笑う（ゲームの中で分身が出る）'] },
  { id: 'skill_carry', label: '抱え上げ', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 6, loop: false, optional: true,
    poses: ['両腕を前へ大きく広げて、ひざを曲げる（ため）', '両腕で何かを胸に抱きかかえる形（腕の中は空。ゲームの中で相手の絵を重ねる）。胸に押しつけて微笑む'] },

  // 2026-12-04：仲間の穢れ（data/companions.js）。穢れが溜まると、待機の絵がこちらに替わる。ポーズは子ごと（companionDesigns.js の poses）
  { id: 'idle_k2', label: '待機（穢れ・中）', dir: '正面（下向き）', draw: 1, layout: ['d1', '=1'], fps: 2, loop: true, optional: true,
    poses: ['まっすぐ立って、こちらを向く。頬が赤く、少し息が上がっている。服が少し乱れている（襟元が少しゆるむ・裾が少しよれる程度。肌は見せない）'] },
  { id: 'idle_k4', label: '待機（穢れ・強）', dir: '正面（下向き）', draw: 1, layout: ['d1', '=1'], fps: 2, loop: true, optional: true,
    poses: ['立ったまま、内股で、両手を胸の前で握る。顔は真っ赤で、とろんとした目でこちらを見つめる。瞳にピンクのハートのハイライト。服は乱れているが、肌は見せない'] },
  // 2026-12-04：止まっているときの、しぐさ（穢れが少ないとき＝pure、多いとき＝lewd）。ポーズは子ごと（companionDesigns.js）
  { id: 'gesture_pure', label: 'しぐさ（清い）', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2', '=2', '=1'], fps: 3, loop: false, optional: true,
    poses: ['しぐさの1コマ目', 'しぐさの2コマ目'] },
  { id: 'gesture_lewd', label: 'しぐさ（穢れ）', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2', '=2', '=1'], fps: 3, loop: false, optional: true,
    poses: ['しぐさの1コマ目', 'しぐさの2コマ目'] },
  // 2026-12-04：武闘家ちゃんのスキンシップ（主人公のとなりで、右向き）
  { id: 'skinship', label: 'スキンシップ', dir: '右向き', draw: 2, layout: ['d1', 'd2'], fps: 4, loop: false, optional: true,
    poses: ['横向きで、右にいる人の腕に、笑顔で両腕を回して抱きつく', '横向きで、右にいる人の肩を、片手でばしっと叩いて、歯を見せて笑う'] },

  { id: 'bound', label: '拘束された姿（主人公）', dir: '正面（下向き）', draw: 1, layout: ['d1'], fps: 6, loop: true, optional: true,
    poses: ['体を縮めて動けず、顔を赤らめてうつむく'] },
  { id: 'down', label: '倒れ（敗北）', dir: '正面（下向き）', draw: 1, layout: ['d1'], fps: 6, loop: false, optional: true,
    poses: ['膝をついてうなだれる'] },
  { id: 'bind_down', label: '拘束中の敵（正面）', dir: '正面（下向き）', draw: 2, layout: ['d1', 'd2'], fps: 3, loop: true, optional: true,
    poses: ['両腕を前に伸ばして相手を抱き寄せる', 'さらに引き寄せて、顔を近づけて微笑む'] },
  { id: 'bind_side', label: '拘束中の敵（横）', dir: '右向き', draw: 2, layout: ['d1', 'd2'], fps: 3, loop: true, optional: true,
    poses: ['横向きで、両腕を前に伸ばして相手を抱き寄せる', '横向きで、さらに引き寄せて微笑む'] },
  // 2026-12-07：相手が奥（上のマス）にいるとき。手前から、背中を見せて相手に抱きつく（相手の顔が、この子の肩の上に見える）
  { id: 'bind_up', label: '拘束中の敵（背面）', dir: '背面（上向き）', draw: 2, layout: ['d1', 'd2'], fps: 3, loop: true, optional: true,
    poses: ['背中を見せて、両腕を相手の首に回して抱きつく', 'さらに体を押し付けて、顔を相手に寄せる'] }
];

// 拘束の絵の、部位ごとのポーズ（2026-12-07。拘束技の部位 attr。tools/sprite-pack.mjs が依頼文に使う）。
//   ゲームでは、この子の絵を相手のほうへ寄せて、相手の絵の上に重ねる（balance.render.bindPull）
// 2026-12-11：拘束は「チャームポイントを押し当てて、主人公から吸い取っている絵」に。2 コマ＝押し当てる → ぎゅっと吸い上げる（ゲームが吸うたびに交互に見せる）
//   表情は満たされていく顔（見下ろさない）。吸い取る光・ハートはゲームが重ねるので描かない（spriteStyle.js の BIND_DRAIN_RULE）
export const BIND_POSES = {
  bust: { bind_side: ['相手を正面から抱き寄せ、胸の谷間に相手の顔をすっぽり埋めさせる。胸が相手の顔の形にむにゅっとつぶれる。頬を染めて目を細める', 'さらにぎゅっと抱きしめ、胸で相手の顔を左右から挟みこんで吸い上げる。背すじが少し伸び上がり、とろんとした半目で口もとがゆるむ'],
          bind_down: ['相手の後ろから抱きつき、胸を相手の後頭部と首すじにぴったり押し当てる。胸が相手の頭の形につぶれる', 'さらに抱きしめて、胸で相手の頭をうずめるように挟み、吸い上げる。相手の肩ごしに、うっとり目を細める'],
          bind_up: ['背中を見せて相手を抱きしめ、胸に相手の顔を埋めさせる（後ろから見て、相手の頭が胸の位置で隠れる）', 'さらに体を押しつけて、胸で相手の顔を包みこむ。背中が少しのけぞり、肩がふるえる'] },
  mouth: { bind_side: ['相手の首に腕を回して、唇をぴったり重ねる。頬を染めて目を閉じる', 'さらに深く口づけて、相手の息を吸い上げる。頬が少しすぼまり、眉を下げてうっとりと'],
           bind_down: ['相手の後ろから抱きつき、相手の首すじに唇をぴったり押し当てる', '首すじに吸いついたまま、さらに強く吸い上げる。目を細めて、頬を染める'],
           bind_up: ['背中を見せて相手の首に腕を回し、背伸びして唇を重ねる', 'さらに深く口づけて吸い上げる。つま先立ちになり、背中が少し反る'] },
  hip: { bind_side: ['相手に背を向けて、お尻を相手の腰にぴったり押し当てる。お尻の丸みが相手の腰の形につぶれる。振り返って頬を染める', 'さらに腰を沈めて、お尻でぎゅっと押しつぶすように吸い上げる。振り返った顔は、とろんとした半目'],
         bind_down: ['相手の後ろから抱きつき、腰とお尻を相手の背中にぴったり押し当てる', 'さらに腰を押しつけて、ぐっと沈みこむように吸い上げる。肩ごしに、うっとり目を細める'],
         bind_up: ['相手に背中を向けたまま、お尻を相手の腰にぴったり押し当てる（お尻がいちばん大きく見える）', '腰を沈めて、お尻をぎゅっと押しつけて吸い上げる。お尻の肉が少し広がる'] },
  foot: { bind_side: ['むっちりした太ももで、相手の腰を横から挟みこむ。太ももの肉が相手の体に食いこむ', '太ももでぎゅっと締めつけて、吸い上げる。太ももがさらに張り、頬を染めて目を細める'],
          bind_down: ['相手の後ろから、太ももで相手の腰を挟み、脚を前へ絡める', '太ももでぎゅっと締めつけて吸い上げる。肩ごしに、うっとり目を細める'],
          bind_up: ['背中を見せて、太ももで相手の腰を挟みこむ（太ももの裏の丸みが見える）', '太ももでぎゅっと締めつけて吸い上げる。ひざが少し曲がり、体が沈みこむ'] },
  hand: { bind_side: ['片手を相手の胸元に、片手を相手の頬に、手のひらをぴったり当てる。指を少し開く', '手のひらと指先を押し当てたまま、ぎゅっと吸い上げる。指先に力がこもり、うっとり目を細める'],
          bind_down: ['相手の後ろから、両手の手のひらを相手の胸とお腹にぴったり当てる', '両手で相手の体をなで上げながら吸い上げる。肩ごしに、うっとり目を細める'],
          bind_up: ['背中を見せて、両手で相手の頬を包み、手のひらを当てる', '両手で頬を包んだまま、吸い上げる。指先に力がこもる'] },
  all: { bind_side: ['相手を正面から抱きしめて、胸・お腹・太ももまで、全身をぴったり押し当てる', 'さらにぎゅっと抱きしめて、全身で吸い上げる。背すじが伸び上がり、とろんとした半目'],
         bind_down: ['相手の後ろから全身で抱きつき、胸と腰をぴったり押し当てる', 'さらにぎゅっと抱きしめて吸い上げる。肩ごしに、うっとり目を細める'],
         bind_up: ['背中を見せて相手に全身で抱きつく', 'さらにぎゅっと抱きしめて吸い上げる。背中が少しのけぞる'] }
};

export const MOTIONS_BY_ID = Object.fromEntries(MOTIONS.map((m) => [m.id, m]));

// キャラごとに作るモーション。書かれていないキャラは DEFAULT_MOTIONS
export const CHARACTER_MOTIONS = {
  // 2026-12-03：ゲームで実際に再生するモーション（attack_up：上向きの攻撃／flee：逃げる／bound：拘束／down：敗北）
  hero: ['idle', 'walk_down', 'walk_up', 'walk_side', 'attack_down', 'attack_side', 'attack_up', 'guard', 'hit',
         'flee', 'bound', 'down'],
  // 同行する仲間（2026-12-03。data/companions.js）：攻撃しない。加護・魔法（cast）・捕まって吸われる（bound）・さらわれる（down）
  priest: ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit', 'panic', 'trance', 'flee',
           'cast', 'bound', 'down'],
  mage: ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit', 'panic', 'trance', 'flee',
         'cast', 'bound', 'down'],
  // 2026-12-04：3 人目の仲間・武闘家ちゃん
  monk: ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit', 'panic', 'trance', 'flee',
         'cast', 'bound', 'down', 'skinship'],
  // 2026-12-10：エロ味方（docs/lewd-allies.md）：くっつく（skinship）・誘う（charm）と、その子の「お手伝い」（cast：お世話・感度の魔法・マッサージ）
  maidAlly: ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit', 'trance', 'cast', 'skinship', 'charm', 'gesture_lewd'],
  gyaruAlly: ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit', 'trance', 'cast', 'skinship', 'charm', 'gesture_lewd'],
  chinaAlly: ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit', 'trance', 'cast', 'skinship', 'charm', 'gesture_lewd'],
};
// 2026-12-04：仲間の穢れの待機・しぐさ（なくても動く。絵があれば使う）
for (const id of ['priest', 'mage', 'monk']) CHARACTER_MOTIONS[id].push('idle_k2', 'idle_k4', 'gesture_pure', 'gesture_lewd');

// 冒険者（味方の NPC。data/adventurers.js）。男は捕まって吸われる姿（bound）と、吸い尽くされた姿（down）まで
const NPC_MAN_MOTIONS = ['idle', 'walk_down', 'walk_up', 'walk_side', 'attack_down', 'attack_side', 'hit', 'trance', 'bound', 'down'];

// 絵の置き場所が work/<キャラID>/ でないキャラ（work/ からの相対パス）
export const SPRITE_SOURCES = {
  npcMartialArtist: 'npcMan/01_martial_artist',
  npcCleric: 'npcMan/02_cleric',
  npcWarrior: 'npcMan/03_warrior',
  npcThief: 'npcMan/04_thief',
  npcNoble: 'npcMan/05_noble',
  npcPerformer: 'npcMan/06_traveling_performer',
  npcTank: 'npcMan/07_tank',
  npcArcher: 'npcMan/08_archer',
  npcScholar: 'npcMan/09_scholar'
};
for (const id of Object.keys(SPRITE_SOURCES)) CHARACTER_MOTIONS[id] = NPC_MAN_MOTIONS;

// 作り直しの女の子（docs/rework-plan.md 3-4）。絵は髪型ごとに work/<キャラID>/<髪型ID>/ に置く
// 2026-12-08：上向きの攻撃（attack_up。前は絵が無く、仮の動きだった）と、技の予告（skill_tell）を足した
export const GIRL_MOTIONS = ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit', 'attack_down', 'attack_side', 'attack_up',
                             'charm', 'beg', 'down', 'skill_tell', 'skill_signature',
                             'bind_side', 'bind_down', 'bind_up'];   // 2026-12-07：拘束（無くても動く。絵が届いたら使う）
for (const id of ['thiefChan', 'kissDevil', 'peachGal', 'jitoMaid', 'sweetOnee', 'fallenSister', 'fallenDancer', 'pinkBreathImp', 'bustSuccubus', 'plumpGal',
  'nekoMaid', 'soleImp', 'sexyBunny', 'traineeSuccubus', 'bustOnee', 'hipOnee', 'hipThief', 'nigiIdol', 'thighBunny', 'princess',
  // ステージ 3
  'witchSuccubus', 'kissBunny', 'hypnoSister', 'twinAngel', 'twinDevil', 'meltBunny', 'bigHipBunny', 'pleadBunny', 'backBunny', 'loveBunny',
  'pamperOnee', 'shrinkWitch', 'gooGirl', 'clingBunny', 'casinoBunny',
  // ステージ 4
  'headMaid', 'brattyMaid', 'wetMaid', 'skirtMaid', 'maskedNun', 'glassSaint', 'tamer', 'hoseOnee', 'milkMama', 'secretarySucc',
  'latexDoll', 'smugAngel', 'veilDancer', 'bustFox', 'peonyFox', 'oldFox',
  // 最後のステージ（2026-12-05）
  'queenSucc', 'hushCat', 'dragonMiko', 'lickOnee', 'dropoutMage', 'crestGal', 'fallingAngel', 'scentBunny', 'squatBunny', 'whiteSucc', 'bellGirl', 'crowdOnee',
  'copyImp', 'prefect', 'clawFiend', 'collarImp', 'rainOnee', 'pirate', 'seniorWitch', 'bully', 'peachHorn', 'violetHorn', 'pinkSaint',
  // 2026-12-04：さらわれて堕ちた仲間（あとの周回で、敵として出る）
  'fallenPriest', 'fallenMage', 'fallenMonk']) CHARACTER_MOTIONS[id] = GIRL_MOTIONS;

// 技 → その技で出すコマ（2026-12-08。data/skills.js が技の motion に入れる。元の motion は motionAlt に残して、絵が無いときに使う）
export const SKILL_MOTIONS = {"impRain":"skill_breath","impRing":"skill_breath","impSig":"skill_breath","peachHurricane":"skill_breath","dmBreath":"skill_breath","dmSig":"skill_breath","sbMelt":"skill_breath","sbTrail":"skill_breath",
  "sisterKneel":"skill_stomp","sisterJudge":"skill_stomp","soleSig":"skill_stomp","hsStomp":"skill_stomp","hsSig":"skill_stomp","qsOrder":"skill_stomp","vdStep":"skill_stomp","cfSole":"skill_stomp","maidSig":"skill_stomp",
  "hoCounter":"skill_hip","hoPunish":"skill_hip","bhDrop":"skill_hip","sqWeight":"skill_hip","sqNext":"skill_hip","sqSig":"skill_hip","shrLook":"skill_hip","mltHeat":"skill_hip","mnAlms":"skill_hip","hmHip":"skill_hip","hthWall":"skill_hip","dancerShow":"skill_hip",
  "kissTriple":"skill_kiss","kissRain":"skill_kiss","thiefKiss":"skill_kiss","sweetHeart":"skill_kiss","kbLatch":"skill_kiss","kbRain":"skill_kiss","saRain":"skill_kiss","saSig":"skill_kiss","wmBounce":"skill_kiss","wmSplash":"skill_kiss","idolWhisper":"skill_kiss","ciSig":"skill_kiss",
  "wchSig":"skill_cast","shrShrink":"skill_cast","dpFail":"skill_cast","dpSeal":"skill_cast","dpSig":"skill_cast","swLecture":"skill_cast","gsSpread":"skill_cast","ofSig":"skill_cast","cgGlow":"skill_cast","cgSig":"skill_cast","wsPure":"skill_cast","psBless":"skill_cast","faBless":"skill_cast","mmShrink":"skill_cast",
  "himeSplit":"skill_clone","bfClone":"skill_clone","pfDecoy":"skill_clone","pfSig":"skill_clone","ofClone":"skill_clone",
  "phCarry":"skill_carry","tmSit":"skill_carry","mmBig":"skill_carry"};
// 子ごとの、技の種類のコマ（SKILL_MOTIONS の技を持つ子）
export const GIRL_SKILL_MOTIONS = {"pinkBreathImp":["skill_breath"],"peachGal":["skill_breath"],"dragonMiko":["skill_breath"],"scentBunny":["skill_breath"],"fallenSister":["skill_stomp"],"soleImp":["skill_stomp"],"hoseOnee":["skill_stomp"],"queenSucc":["skill_stomp"],"veilDancer":["skill_stomp"],"clawFiend":["skill_stomp"],"jitoMaid":["skill_stomp"],"hipOnee":["skill_hip"],"bigHipBunny":["skill_hip"],"squatBunny":["skill_hip"],"shrinkWitch":["skill_hip","skill_cast"],"meltBunny":["skill_hip"],"maskedNun":["skill_hip"],"headMaid":["skill_hip"],"hipThief":["skill_hip"],"fallenDancer":["skill_hip"],"kissDevil":["skill_kiss"],"thiefChan":["skill_kiss"],"sweetOnee":["skill_kiss"],"kissBunny":["skill_kiss"],"smugAngel":["skill_kiss"],"wetMaid":["skill_kiss"],"nigiIdol":["skill_kiss"],"copyImp":["skill_kiss"],"witchSuccubus":["skill_cast"],"dropoutMage":["skill_cast"],"seniorWitch":["skill_cast"],"glassSaint":["skill_cast"],"oldFox":["skill_cast","skill_clone"],"crestGal":["skill_cast"],"whiteSucc":["skill_cast"],"pinkSaint":["skill_cast"],"fallingAngel":["skill_cast"],"milkMama":["skill_cast","skill_carry"],"princess":["skill_clone"],"bustFox":["skill_clone"],"peonyFox":["skill_clone"],"peachHorn":["skill_carry"],"tamer":["skill_carry"]};
for (const [id, extra] of Object.entries(GIRL_SKILL_MOTIONS)) CHARACTER_MOTIONS[id] = [...GIRL_MOTIONS.slice(0, GIRL_MOTIONS.indexOf('skill_signature') + 1), ...extra, ...GIRL_MOTIONS.slice(GIRL_MOTIONS.indexOf('skill_signature') + 1)];

export const DEFAULT_MOTIONS = ['idle', 'walk_down', 'walk_up', 'walk_side', 'hit',
                                'skill_blowKiss', 'skill_pinkBreath', 'skill_sexyPose',
                                'beg', 'bind_down', 'bind_side', 'bind_up'];

export function motionsFor(characterId) {
  return CHARACTER_MOTIONS[characterId] ?? DEFAULT_MOTIONS;
}
