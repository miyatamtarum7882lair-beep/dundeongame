// File: src/data/girlShots.js
// リアルタイムの遠距離攻撃（2026-11-29。battle/combatShots.js）。投げキッスのバニーの投げキッス（battle/girls/stage3/kissBunny.js）と同じしくみを、ほかの子にも。
//   見えていて range マス以内なら、ターンに関係なく everySec 秒ごとに：aimSec 秒の予告 → 投げた瞬間の主人公のマスへ、speedTiles マス/秒で飛ぶ → 着いたときに、そのマス（area マス以内）にいれば当たり
//   当たると：我慢 mpRate（投げキッスでは果てない）。当たった向きで、画面・デバフが変わる（正面：大きなキスマーク・背後：まき散らし・左右：耳に弱い・音が耳に残る）
//   kind：kiss 投げキッス／heart ハート／breath 吐息（着いた先のまわりにも当たる）／beam ビーム（速い。予告に線）
//   look：glyph（飛ぶ形）・size（大きさの倍率）・color・trail（軌跡の色）
//   se：throw 投げた音（彼女の方向から）・fly 飛んでいる音・hit 当たった音（投げた子の方向から。並びの中から）
//   スキルウェブで強くなる（battle/skillTree.js の webShot：開いたノード・周回・外周の「遠くからの◯◯」）。速さは変わらない。
//   grow（2026-11-29）：育ち方（育ち具合 g＝webShot().grow で、子ごとに違う形で強くなる）
//     size   ：弾が大きくなる（×1 + 0.5g）。g が sizeAreaAt 以上で、まわり 1 マスにも当たる。画面のキスマークも大きい
//     area   ：吐息が広がる（当たる範囲 +1。g が 1 以上で、さらに +1）
//     double ：2 連射（g が 0.6 以上。2 発目は、1 発目を撃ったあとの主人公のマスを狙い直す）
//     volley ：一度に飛ばす数が増える（1 + g/0.6。最大 3。2 つ目からは主人公のまわりへ）
//     homing ：途中で、主人公のいまのマスへ曲がる（g が 0.5 以上。1 マスまで）
//     echo   ：左右から当たったときの残響が長く、「耳に弱い」が深い（×1 + g）
//   streak（2026-12-01。battle/combatShots.js の shotStreak*）：その子の弾が need 回つづけて当たると、その子だけが act をする（外れると数え直し）。
//     つづけて当たるほど、その子は「どうせ、よけない」と思って、溜めが長く・ハートが大きく・遅い弾を投げてくる（balance.shots.streak）
//     act：snatch 飛びついてスリ／fog 吐息の霧／fullBurst 全力のビーム／pull 両想いの引き寄せ／kissStorm キスの嵐／callTwin 双子を呼ぶ／earWhisper 耳元のいじわる／lipsRain 唇の雨
export const SHOTS = {
  thiefChan: {
    label: '特大の投げキッス', kind: 'kiss', grow: 'size', growText: '特大の♡が、もっと大きくなる（大きくなると、まわりにも当たる）', everySec: 6.5, aimSec: 0.9, speedTiles: 1.5, range: 7, mpRate: 0.06, area: 0, attr: 'mouth',
    look: { glyph: '♥', size: 2.2, color: '#ff3d7f', trail: '#ffb3d0' },
    se: { throw: 'kittenBlowKiss', fly: 'kissAir', hit: ['deepDrainKiss', 'kissLayer'] },
    lines: { throw: ['とっておき、あげる♡', 'よけてみて？ ……おっきいよ♡'], hit: ['命中♡ 心、いただき♡'] },
    streak: { need: 3, act: 'snatch', label: '飛びついてスリ' }
  },
  pinkBreathImp: {
    label: '桃色の吐息', kind: 'breath', grow: 'area', growText: '吐息が広がる（当たる範囲が広い）', everySec: 2.4, aimSec: 0.5, speedTiles: 2.2, range: 3, mpRate: 0.025, area: 1, attr: 'mouth',
    look: { glyph: '●', size: 1.4, color: '#ff9fd0', trail: '#ffd6ec' },
    se: { throw: 'peachBreath', fly: 'closeBreath', hit: ['sweetWhisper', 'peachBreathHold'] },
    lines: { throw: ['ふぅ～……♡', 'あまい匂い、届いた？'], hit: ['吸いこんじゃったね♡'] },
    streak: { need: 4, act: 'fog', label: '吐息の霧' }
  },
  sexyBunny: {
    label: 'セクシービーム', kind: 'beam', grow: 'double', growText: '2 連射（2 発目は、よけた先を狙い直す）', everySec: 4.5, aimSec: 1.1, speedTiles: 14, range: 7, mpRate: 0.05, area: 0, attr: 'bust',
    look: { glyph: '✦', size: 1.2, color: '#ff4fd8', trail: '#ffe0fb' },
    se: { throw: 'sexyBeam', fly: null, hit: ['heartBeam', 'pafuBounce'], aim: 'beamCharge' },
    lines: { throw: ['セクシー、ビーム♡', 'ずきゅーん♡'], hit: ['撃ち抜いちゃった♡'] },
    streak: { need: 3, act: 'fullBurst', label: '全力のビーム' }
  },
  loveBunny: {
    label: '手のハート', kind: 'heart', grow: 'volley', growText: '一度に飛ばすハートが増える（まわりへ散らばる）', everySec: 2.8, aimSec: 0.4, speedTiles: 3, range: 6, mpRate: 0.03, area: 0, attr: 'bust',
    look: { glyph: '♥', size: 1.1, color: '#ff7ab8', trail: '#ffd0e6' },
    se: { throw: 'heartPop', fly: 'missWhoosh', hit: ['heartBurst', 'heartPop'] },
    lines: { throw: ['すき、届け～♡', 'はい、ハート♡'], hit: ['受け取ってくれた♡'] },
    streak: { need: 4, act: 'pull', label: '両想いの引き寄せ' }
  },
  kissDevil: {
    label: '投げキッス', kind: 'kiss', grow: 'size', growText: '唇が大きくなる（画面のキスマークも大きい）', everySec: 2.9, aimSec: 0.4, speedTiles: 2.8, range: 6, mpRate: 0.03, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 1, color: '#ff4f7a', trail: '#ffb3c8' },
    se: { throw: 'kittenBlowKiss', fly: 'kissAir', hit: ['kissLayer', 'kissSample'] },
    lines: { throw: ['ちゅっ♡', 'えいっ、キス♡'], hit: ['当たり♡'] },
    streak: { need: 4, act: 'kissStorm', label: 'キスの嵐' }
  },
  twinAngel: {
    label: '天使の投げキッス', kind: 'kiss', grow: 'homing', growText: 'キスが追いかけてくる（途中で、いまの場所へ曲がる）', everySec: 3.2, aimSec: 0.45, speedTiles: 2.6, range: 6, mpRate: 0.028, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 0.95, color: '#ff9fd0', trail: '#cfeaff' },
    se: { throw: 'kittenBlowKiss', fly: 'kissAir', hit: ['kissLayer', 'lipSmack'] },
    lines: { throw: ['いい子には、キス♡', 'ちゅ……♡'], hit: ['えらいね、ちゃんと受け取った'] },
    streak: { need: 3, act: 'callTwin', label: '妹を呼ぶ' }
  },
  twinDevil: {
    label: '悪魔の投げキッス', kind: 'kiss', grow: 'echo', growText: '左右から当たると、耳にずっと残る（耳に弱いが深い）', everySec: 3.2, aimSec: 0.45, speedTiles: 2.6, range: 6, mpRate: 0.03, area: 0, attr: 'mouth',
    look: { glyph: '💋', size: 0.95, color: '#ff5c9d', trail: '#2a1018' },
    se: { throw: 'kittenBlowKiss', fly: 'kissAir', hit: ['hunterKiss', 'lipSmack'] },
    lines: { throw: ['はい、意地悪なキス♡', 'よけたら、お仕置き'], hit: ['くすくす……当たった'] },
    streak: { need: 3, act: 'earWhisper', label: '耳元のいじわる' }
  }
};

/** リアルタイムの遠距離攻撃をする子（投げキッスのバニーも） */
export const SHOOTERS = new Set([...Object.keys(SHOTS), 'kissBunny']);
/** 投げキッスのバニーの育ち方（battle/girls/stage3/kissBunny.js） */
/** 投げキッスのバニーの連続ヒット（2026-12-01） */
export const KISS_BUNNY_STREAK = { need: 5, act: 'lipsRain', label: '唇の雨' };
/** その子の連続ヒットの決まり（無ければ null） */
export const streakOf = (speciesId) => SHOTS[speciesId]?.streak ?? (speciesId === 'kissBunny' ? KISS_BUNNY_STREAK : null);
export const KISS_BUNNY_GROW = { grow: 'size', growText: '唇が大きくなる（画面のキスマークが大きく、多い）' };
export const growOf = (speciesId) => SHOTS[speciesId] ?? (speciesId === 'kissBunny' ? KISS_BUNNY_GROW : null);
export const isShooter = (speciesId) => SHOOTERS.has(speciesId);
