// File: tools/sprite-eyes.mjs
// ドット絵から目の場所を探して、シートの JSON（public/assets/sprites/<ID>.json）に書く（2026-12-25。まばたき ui/spriteLife.js が使う）
//   node tools/sprite-eyes.mjs                … 全部のシート
//   node tools/sprite-eyes.mjs thiefChan.straight,hero.a … その絵だけ
//   node tools/sprite-eyes.mjs --check        … 書かずに、いまの JSON と違うものを言う
//   node tools/sprite-eyes.mjs --sheet 出す先.png [ID,…] … 目を開けた・半分・閉じた顔を並べた絵（目で確かめる）
//   npm run sprite -- build も、シートを作ったあとに、これを呼ぶ（新しい絵が届いても、書き忘れない）
//   書くもの：eyes { コマの番号: [[左, 上, 右, 下], …] }（端を含む。画素）・face [r, g, b]（顔の肌）・hair（髪を緑で塗っていない絵の、髪の色の決まり）
//   自動でうまくいかない子は、下の HINT に、だいたいの目のまん中 [x, y] を書く（4 画素までのずれは、自動で合わせる）。
//   口もとを布で隠した子などは、枠 [左, 上, 右, 下] を、そのまま書く。目の見えない子は none
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { clearHair, hairMaskOf, lidPixels } from '../src/ui/spriteLife.js';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');

// 自動で見つけられない子の、手入れ。idle 待機・side 横向きの立ち姿（拘束は、下の BIND）：[だいたいの、目のまん中 x, y] か、[左, 上, 右, 下]（この枠のまま）。none：目が見えない・目隠し。face：顔の肌の色
const HINT = {
  // 4 頭身に描き直した 20 人と、水の都の 15 人（2026-12-31 の新しい絵）。目を閉じて笑うしぐさは none。頬杖の子は、手にかからない所だけ
  'thighClampAdventurer.a': { cute_b_diag: [[91, 41, 102, 46], [109, 41, 115, 46]] },
  'pressChemist.a': { idle: [[70, 47, 79, 51], [88, 43, 97, 48]], side: [[90, 42, 98, 47]], walk_diag_down: [[78, 49, 87, 53], [95, 49, 99, 53]], stand_diag_down: [[72, 49, 82, 53], [93, 47, 101, 51]], stand_side: [[89, 47, 95, 51]],
    cute_a: [[67, 49, 77, 54], [87, 49, 98, 54]], cute_a_diag: [[75, 48, 85, 52], [94, 45, 99, 49]], cute_b: [[67, 50, 77, 55], [87, 50, 98, 54]], cute_b_diag: [[72, 48, 83, 53], [92, 44, 98, 49]] },
  'pressChemist.b': { idle: [[73, 36, 83, 41], [91, 32, 99, 37]], side: [[93, 32, 99, 37]], walk_diag_down: [[81, 34, 91, 38]], stand_diag_down: [[82, 33, 92, 37], [99, 33, 104, 37]], stand_side: [[93, 33, 100, 37]],
    cute_a: [[71, 35, 81, 39], [91, 35, 100, 39]], cute_a_diag: [[76, 32, 87, 37], [96, 32, 100, 37]], cute_b: [[72, 35, 82, 40], [91, 35, 99, 40]], cute_b_diag: [[73, 33, 83, 38], [91, 33, 96, 38]] },
  'bigHipBunny.long': { cute_b_diag: [[59, 55, 64, 60], [72, 55, 81, 61]] }, 'meltBunny.bob': { cute_a: 'none', cute_b: 'none' }, 'flickRunner.a': { cute_b: 'none' }, 'bosomMiko.a': { cute_a_diag: 'none' }, 'liftGal.a': { cute_b: 'none', cute_b_diag: 'none' },
  'headMaid.a': { idle: [[74, 41, 82, 46], [92, 39, 100, 44]] }, 'headMaid.b': { idle: [[66, 43, 74, 48], [86, 41, 94, 47]] }, 'hipSwayDancer.b': { cute_b_diag: 'none', walk_diag_down: [[73, 35, 84, 41], [92, 34, 103, 39]] }, 'jewelSeer.b': { walk_diag_down: [[83, 39, 94, 45], [101, 38, 108, 44]] }, 'roseWitch.a': { walk_diag_down: [[85, 54, 95, 59], [102, 54, 110, 61]] },
  'beddingOnee.a': { idle: [[76, 40, 82, 44], [91, 37, 100, 41]] }, 'beddingOnee.b': { idle: [[69, 41, 75, 45], [85, 37, 93, 41]], side: [[82, 37, 91, 42]], walk_diag_down: [[71, 40, 82, 44], [91, 36, 97, 42]] }, 'hipSwayDancer.a': { idle: [[58, 41, 67, 46], [74, 38, 85, 42]], stand_diag_down: [[60, 38, 68, 43], [73, 36, 86, 40]] }, 'rainOnee.a': { bind_side: [[72, 37, 84, 45]] }, 'pinkBreathImp.twin': { stand_diag_down: [[81, 51, 96, 60], [104, 51, 114, 60]] }, 'bustSuccubus.short': { side: [[99, 43, 112, 52]] },
  'latexDoll.a': { cute_b: 'none', cute_b_diag: 'none' }, 'sweetOnee.short': { cute_b_diag: 'none' }, 'sweetOnee.long': { cute_b_diag: 'none' }, 'jitoMaid.short': { cute_b_diag: 'none' }, 'kissDevil.long': { cute_b_diag: 'none' }, 'bustSuccubus.long': { cute_b: 'none' }, 'smugAngel.a': { cute_b: 'none' }, 'smugAngel.b': { cute_b: 'none' },   // 目に、手がかかっているしぐさ
  'plumpGal.long': { walk_diag_down: [[80, 44, 94, 51], [101, 42, 106, 48]] }, 'kissBunny.high': { stand_diag_down: [[75, 57, 86, 64], [94, 58, 101, 64]] }, 'twinDevil.low': { walk_diag_down: [[83, 40, 97, 47], [103, 38, 109, 45]] },
  'shoeCat.a': { idle: [[82, 42, 90, 47], [98, 42, 110, 47]] }, 'shoeCat.b': { idle: [[75, 46, 84, 50], [94, 46, 103, 50]] }, 'wrapBunny.b': { idle: [[82, 38, 92, 43], [101, 38, 110, 43]] }, 'railingGal.a': { walk_diag_down: [[76, 39, 83, 43], [90, 39, 97, 43]] },
  // 淫魔の繁華街の 15 人と、東洋の町の 6 人（2026-12-30 の新しい絵）。粘液の子は、横向きで目が前髪に隠れる。目を閉じて笑うしぐさは none
  'twinAngel.low': { walk_diag_down: [[66, 35, 76, 43], [84, 31, 95, 39]] }, 'gooGirl.bob': { side: 'none', stand_side: 'none', bind_side: 'none', walk_diag_down: [[86, 30, 97, 36]], cute_a: [[85, 28, 95, 34]] }, 'gooGirl.long': { stand_diag_down: [[91, 29, 99, 36]], side: 'none', stand_side: 'none', bind_side: 'none', cute_a: [[76, 28, 87, 34]], bind_down: [[78, 28, 89, 34]] },
  'shrinkWitch.bun': { bind_side: [[89, 62, 98, 69]], face: [254, 223, 208] }, 'shrinkWitch.long': { bind_side: [[108, 51, 117, 58]], face: [254, 223, 208] },
  'backBunny.short': { idle: [[72, 58, 83, 65], [86, 55, 98, 60]], walk_diag_down: [[81, 57, 93, 65], [96, 57, 107, 66]], cute_b_diag: [[80, 57, 92, 66], [96, 56, 107, 62]] }, 'backBunny.pony': { cute_a_diag: [[77, 60, 88, 68], [91, 58, 104, 64]] },
  'clingBunny.bob': { cute_b_diag: [[104, 53, 110, 59]], stand_diag_down: [[84, 62, 98, 70], [106, 63, 112, 71]], stand_side: [[91, 62, 105, 70]] }, 'clingBunny.pony': { cute_b: [[86, 48, 97, 53]], cute_b_diag: 'none' },
  // 大娼館の 16 人の、新しい絵（2026-12-29）。目が前髪に隠れる横向き・目を閉じたしぐさは none
  'milkMama.a': { side: 'none', bind_down: 'none', stand_diag_down: [[111, 31, 123, 36]], cute_a: 'none', cute_a_diag: [[111, 35, 123, 43]], cute_b: 'none' }, 'milkMama.b': { side: 'none', stand_side: 'none' }, 'bustFox.a': { side: 'none', stand_side: 'none' }, 'bustFox.b': { side: 'none', stand_side: 'none' }, 'wetMaid.a': { side: 'none', stand_side: 'none', cute_b: [[99, 40, 112, 47]] }, 'wetMaid.b': { side: 'none', stand_side: 'none', cute_b: 'none', cute_b_diag: [[112, 46, 125, 52]] },
  'glassSaint.a': { walk_diag_down: [[113, 39, 120, 45], [129, 39, 133, 45]], cute_b_diag: 'none' },
  'glassSaint.b': { idle: [[86, 42, 96, 48], [106, 42, 115, 48]], side: [[129, 37, 138, 43]], walk_diag_down: [[108, 39, 117, 45], [124, 39, 130, 44]], stand_diag_down: [[102, 38, 113, 45], [120, 38, 126, 44]], stand_side: [[120, 36, 129, 42]],
    cute_a: [[87, 42, 96, 47], [105, 41, 115, 47]], cute_a_diag: [[107, 42, 116, 48], [121, 40, 127, 47]], cute_b: [[87, 42, 96, 47]], cute_b_diag: 'none' },
  'maskedNun.a': { idle: [[82, 42, 93, 48], [102, 42, 114, 48]], side: [[105, 38, 115, 44]], walk_diag_down: [[91, 37, 101, 43], [109, 37, 114, 42]], stand_diag_down: [[92, 37, 102, 43], [113, 37, 119, 43]], stand_side: [[103, 37, 113, 42]],
    cute_a: 'none', cute_a_diag: [[100, 40, 110, 46]], cute_b: 'none', cute_b_diag: 'none', face: [254, 224, 209] },
  'maskedNun.b': { idle: [[85, 42, 95, 48], [104, 42, 114, 48]], side: [[115, 35, 124, 40]], walk_diag_down: [[100, 36, 110, 41], [119, 36, 125, 40]], stand_diag_down: [[99, 36, 109, 41], [117, 36, 122, 41]], stand_side: [[116, 35, 125, 40]],
    cute_a: [[87, 40, 96, 46]], cute_a_diag: [[98, 40, 106, 46]], cute_b: 'none', cute_b_diag: 'none', face: [254, 224, 209] },
  'veilDancer.a': { face: [254, 224, 208] }, 'veilDancer.b': { face: [254, 224, 208] },
  'hero.a': { idle: [[68, 40, 77, 46], [84, 40, 93, 46]], side: [[83, 41, 91, 48]], walk_diag_down: [[77, 41, 87, 47], [93, 41, 99, 47]] },   // コマの幅が 160 のときの場所（2026-12-31、6 コマの攻撃で 148 → 160）。幅が変わったら、差の半分をずらす
  'hero.b': { idle: [[60, 46, 71, 57], [81, 46, 95, 57]], side: [[81, 45, 93, 55]] },
  // 踊り子（2026-12-28 の新しい絵）：口布を、目・ほほの色とまちがえるので、枠と肌の色を書く。cute_b は、目を閉じて笑う絵
  'fallenDancer.bun': { idle: [[89, 55, 97, 59], [105, 51, 118, 58]], side: [[103, 47, 115, 53]], walk_diag_down: [[94, 50, 107, 56], [115, 50, 119, 56]], stand_diag_down: [[88, 51, 101, 57], [108, 53, 115, 59]], stand_side: [[112, 49, 118, 55]],
    cute_a: [[86, 50, 96, 58], [104, 48, 115, 56]], cute_a_diag: [[98, 49, 111, 56], [119, 47, 124, 54]], cute_b: 'none', cute_b_diag: [[85, 45, 91, 51], [97, 48, 109, 53]], face: [253, 221, 206] },
  'fallenDancer.pony': { idle: [[77, 55, 86, 60], [93, 50, 105, 56]], side: [[98, 49, 110, 56]], walk_diag_down: [[88, 50, 101, 57], [109, 50, 113, 57]], stand_diag_down: [[75, 51, 88, 57], [95, 53, 102, 59]], stand_side: [[102, 50, 108, 56]],
    cute_a: [[71, 57, 83, 65], [92, 55, 107, 63]], cute_a_diag: [[69, 55, 82, 64], [88, 53, 101, 61]], cute_b: 'none', cute_b_diag: [[73, 46, 79, 52], [84, 49, 96, 54]], face: [252, 219, 204] },
  // ステージ 2 の 10 人（2026-12-29 の新しい絵）。盗賊は、片目をつぶった絵が多いので、開いている目だけを書く。face：まぶただけ濃く見えた子
  'bustOnee.side': { face: [254, 222, 207] }, 'nekoMaid.twin': { cute_b: 'none', face: [254, 222, 207] },
  'hipOnee.updo': { idle: [[71, 47, 79, 52], [84, 47, 94, 51]], walk_diag_down: [[68, 47, 80, 53], [90, 47, 98, 54]], stand_diag_down: [[68, 48, 79, 53], [87, 46, 95, 53]],
    cute_a: [[67, 47, 77, 52], [86, 47, 96, 51]], cute_a_diag: 'none', cute_b: [[72, 48, 81, 53], [91, 47, 100, 51]], cute_b_diag: [[70, 48, 81, 53], [90, 45, 98, 53]] },
  'hipOnee.long': { idle: [[74, 38, 81, 42], [90, 37, 100, 42]], side: [[98, 33, 107, 39]], walk_diag_down: [[85, 35, 96, 40], [103, 35, 109, 40]], stand_diag_down: [[80, 37, 91, 41], [99, 35, 108, 41]], stand_side: [[87, 35, 97, 40]], face: [254, 222, 207] },
  'hipThief.pony': { idle: [[86, 42, 96, 51]], side: 'none', stand_side: 'none', walk_diag_down: [[115, 37, 122, 47]], stand_diag_down: [[102, 40, 111, 49]],
    cute_a: [[86, 37, 97, 48]], cute_a_diag: [[115, 39, 121, 49]], cute_b: [[86, 38, 97, 48]], cute_b_diag: [[117, 35, 125, 45]] },
  'hipThief.short': { idle: [[103, 63, 111, 71]], side: 'none', stand_side: 'none', walk_diag_down: [[117, 68, 126, 77]], stand_diag_down: [[117, 66, 126, 74]], cute_a: 'none', cute_a_diag: 'none', cute_b: 'none', cute_b_diag: [[94, 55, 99, 63], [105, 54, 111, 62]] },
  'princess.long': { walk_diag_down: [[93, 47, 106, 56], [115, 47, 122, 55]], stand_diag_down: [[94, 51, 108, 60], [117, 51, 123, 59]] },
  'sexyBunny.wave': { cute_a_diag: 'none', cute_b: [[71, 59, 85, 67]], cute_b_diag: 'none' },
  'soleImp.long': { walk_diag_down: [[94, 45, 106, 53], [115, 45, 120, 52]], cute_b: [[88, 48, 98, 56]] },
  'soleImp.side': { walk_diag_down: [[92, 42, 104, 50], [114, 41, 121, 49]], stand_diag_down: [[95, 44, 106, 51], [116, 42, 122, 50]], cute_a_diag: [[104, 41, 115, 49], [126, 40, 131, 48]], cute_b_diag: [[112, 40, 124, 48], [133, 39, 138, 46]] },
  'fallenMage.a': { idle: [[73, 56], [91, 53]], side: [[92, 52]] }, 'fallenMage.b': { idle: [[73, 56], [91, 53]], side: [[80, 42, 90, 52]] },
  'seniorWitch.a': { idle: [[79, 37]], side: 'none' }, 'seniorWitch.b': { idle: [[81, 36]], side: 'none' },
  'squatBunny.a': { idle: [[64, 42], [77, 40]] }, 'squatBunny.b': { idle: [[65, 53], [77, 51]] },
  'gyousyoumaid.a': { idle: [[61, 46, 72, 55], [81, 45, 93, 54]], side: [[89, 46]] }, 'gyousyoumaid.b': { idle: [[61, 48, 72, 56], [81, 47, 94, 55]], side: [[91, 46]] },
  'crowdOnee.a': { idle: [[48, 48, 56, 53], [60, 46, 73, 52]] }, 'crowdOnee.b': { idle: [[48, 48, 55, 53], [59, 46, 73, 52]] },
  'dragonMiko.a': { idle: [[75, 36, 86, 42]], face: [238, 146, 98] },
  // 召喚だけで出る 7 人（2026-12-29 の新しい絵）。黄金の女帝は、前髪で目が細いので、枠と肌の色を書く。月狼は、片目をつぶった絵が多い。座の尻の子は目隠し
  'goldEmpress.a': { idle: [[92, 43, 102, 48], [111, 40, 121, 46]], side: [[116, 39, 122, 44]], walk_diag_down: [[102, 40, 113, 46], [120, 40, 126, 45]], stand_diag_down: [[96, 41, 103, 47], [110, 40, 123, 47]], stand_side: [[113, 39, 120, 44]],
    cute_a: [[89, 40, 99, 46], [109, 37, 119, 45]], cute_a_diag: [[99, 37, 111, 45], [120, 33, 127, 41]], cute_b: [[90, 39, 99, 45], [108, 37, 119, 45]], cute_b_diag: [[102, 39, 111, 45], [120, 38, 127, 45]], face: [204, 130, 81] },
  'goldEmpress.b': { idle: [[93, 54, 101, 59], [108, 52, 117, 57]], side: [[121, 51, 127, 57]], walk_diag_down: [[79, 53, 86, 59], [94, 51, 105, 58]], stand_diag_down: [[90, 56, 97, 62], [105, 54, 117, 61]], stand_side: [[118, 49, 126, 55]],
    cute_a: [[84, 53, 93, 59], [101, 50, 112, 57]], cute_a_diag: [[85, 53, 92, 58], [99, 46, 109, 54]], cute_b: [[84, 52, 93, 58], [101, 50, 111, 56]], cute_b_diag: 'none', face: [204, 130, 81] },
  'hornNun.a': { cute_b: [[79, 41, 90, 49]] }, 'hornNun.b': { cute_a_diag: [[103, 42, 117, 49], [125, 41, 132, 48]], cute_b_diag: [[98, 42, 112, 49]] },
  'moonWolf.a': { cute_a: [[69, 51, 80, 60], [88, 50, 98, 59]], cute_a_diag: [[83, 50, 94, 59], [103, 49, 109, 57]], cute_b_diag: [[102, 48, 108, 55]] },
  'moonWolf.b': { walk_diag_down: [[87, 55, 99, 64], [109, 55, 117, 63]], stand_side: 'none', cute_a: 'none', cute_b: 'none' },
  'roseBride.a': { walk_diag_down: [[97, 48, 111, 58], [118, 44, 126, 54]], stand_diag_down: [[96, 48, 109, 58], [117, 44, 124, 54]] },
  'roseBride.b': { idle: [[95, 51, 106, 60], [114, 46, 126, 55]], walk_diag_down: [[104, 43, 117, 53], [122, 42, 131, 51]], cute_a: [[97, 48, 107, 56], [113, 42, 128, 52]], cute_b: [[96, 49, 107, 57], [112, 43, 127, 52]], cute_a_diag: [[114, 46, 127, 55]], cute_b_diag: [[111, 47, 124, 56]] },
  'tailMaw.b': { cute_b_diag: 'none' }, 'tongueFiend.a': { cute_b: 'none' },
  'throneHips.a': { idle: 'none', side: 'none' }, 'throneHips.b': { idle: 'none', side: 'none' },
  // 顔の色を、ほほの赤みから取っていた子（まぶただけ濃く見えた）
  'bellGirl.b': { side: [[86, 42]] },
  'dragonMiko.b': { idle: [[75, 36, 86, 42]], side: 'none', face: [238, 146, 98] }, 'clawFiend.a': { side: 'none', idle: [[72, 33, 83, 39]], bind_down: [[68, 37, 82, 45]] }, 'clawFiend.b': { side: 'none', idle: [[77, 34, 87, 42]], bind_down: [[73, 40, 86, 49]] }, 
  'whiteSucc.a': { side: 'none' }, 'whiteSucc.b': { side: 'none' },
  'dropoutMage.a': { side: [[88, 53]] }, 'dropoutMage.b': { side: [[73, 51, 86, 60]] },
  // サキュバス学園（2026-12-29 の新しい絵）。図書委員・数学教師は眼鏡：まぶたを塗るとふちが消えるので、まばたき無し（数学教師の横顔は、ふちが描かれていない）
  ...Object.fromEntries(['heartbeatLibrarian.a', 'heartbeatLibrarian.b', 'stringSensei.a', 'stringSensei.b'].map((id) => [id, { ...Object.fromEntries(['idle', 'walk_diag_down', 'stand_diag_down', 'cute_a', 'cute_a_diag', 'cute_b', 'cute_b_diag', 'bind_down'].map((k) => [k, 'none'])), ...(id.startsWith('heart') ? { side: 'none', stand_side: 'none', bind_side: 'none' } : {}), face: [255, 224, 208] }])),
  //   マスク・前髪・褐色の肌などで、片目しか見つからなかったコマは、枠を書く（目盛りの絵で読んだ）
  'toeGymnast.b': { cute_a_diag: [[76, 38, 88, 45], [93, 37, 100, 45]], cute_b_diag: [[81, 36, 93, 44], [97, 37, 103, 45]] },
  'stockingHonor.b': { walk_diag_down: [[100, 44, 112, 50], [117, 42, 124, 50]], stand_diag_down: [[103, 45, 114, 52], [120, 44, 126, 52]], cute_a_diag: [[108, 43, 119, 50], [124, 42, 130, 50]] },
  'kneadKickSwimmer.a': { walk_diag_down: [[85, 35, 95, 42], [101, 34, 107, 42]] },
  'kneadKickSwimmer.b': { walk_diag_down: [[80, 34, 92, 41], [97, 34, 103, 41]], stand_diag_down: [[84, 34, 96, 41], [102, 35, 108, 41]] },
  'fanserviceIdol.a': { cute_b_diag: [[76, 33, 87, 41], [92, 31, 98, 39]] },
  'cleavageWitch.a': { stand_diag_down: [[75, 45, 81, 52], [87, 46, 99, 52]] },
  'cleavageWitch.b': { stand_diag_down: [[76, 44, 82, 51], [88, 44, 101, 50]], cute_a_diag: [[92, 45, 104, 51], [109, 44, 117, 51]], cute_b_diag: [[93, 45, 106, 51], [111, 44, 120, 52]] },
  'candyBunny.a': { stand_diag_down: [[68, 34, 80, 41], [86, 34, 92, 41]] },
  'bustPresident.a': { walk_diag_down: [[85, 44, 97, 51], [102, 43, 109, 51]], stand_diag_down: [[80, 44, 92, 51], [97, 43, 104, 51]] },
  'bustPresident.b': { stand_diag_down: [[91, 47, 103, 54], [109, 46, 116, 54]], cute_a_diag: [[97, 44, 111, 51], [115, 44, 122, 52]] },
  'brushSensei.a': { stand_diag_down: [[53, 48, 60, 54], [65, 46, 76, 52]], face: [255, 224, 208] },
  'brushSensei.b': { walk_diag_down: [[63, 33, 74, 40], [80, 32, 87, 40]], stand_diag_down: [[61, 34, 73, 41], [77, 32, 85, 41]], cute_a_diag: [[62, 33, 74, 40], [79, 34, 86, 42]], cute_b_diag: [[64, 32, 75, 40], [80, 33, 87, 41]], face: [255, 224, 208] },
  'kissmarkCheer.a': { face: [255, 224, 208], stand_diag_down: [[89, 38, 101, 46], [107, 36, 112, 43]] },
  'lickClerk.a': { cute_b_diag: [[73, 36, 87, 42], [94, 36, 101, 43]] },
  // 仲間（2026-12-26 に描き直した絵）。武闘家の穢れた待機（idle_k4）は、はじめから目を閉じている
  'priest.a': { side: [[87, 41]], walk_diag_down: [[77, 41], [91, 41]] }, 'priest.b': { side: [[86, 40]], walk_diag_down: [[75, 41], [89, 41]] },
  'mage.a': { side: [[86, 48]], walk_diag_down: [[73, 47, 83, 54], [88, 47, 94, 54]] }, 'mage.b': { side: [[85, 48]], walk_diag_down: [[71, 48, 81, 55], [86, 48, 91, 54]] },
  'monk.a': { idle_k4: 'none', walk_diag_down: [[82, 37, 92, 44], [98, 37, 104, 44]] }, 'monk.b': { idle_k4: 'none', walk_diag_down: [[83, 42, 93, 49], [97, 42, 103, 49]] },
  'maidAlly.a': { walk_diag_down: [[68, 38, 77, 45], [82, 37, 88, 44]] }, 'maidAlly.b': { walk_diag_down: [[65, 38, 75, 45], [82, 36, 88, 43]] },
  'gyaruAlly.a': { side: [[85, 37]], walk_diag_down: [[77, 37], [92, 37]] }, 'gyaruAlly.b': { walk_diag_down: [[69, 41, 79, 47], [85, 41, 91, 46]] },
  // 頭を縮めた子（2026-12-30。tools/sprite-head-fit.mjs）：縮める前に見つけていた場所を、写したもの
  'nekoMaid.bob': { face: [254, 222, 207], idle: [[79, 53, 91, 58], [101, 46, 113, 54]], stand_diag_down: [[79, 51, 91, 57], [101, 45, 115, 53]] },
  'plumpGal.twin': { stand_side: [[84, 35, 93, 41]], cute_a_diag: 'none', cute_b_diag: 'none' },
  'secretarySucc.b': { stand_diag_down: [[94, 37, 108, 47], [113, 38, 124, 47]], cute_b: [[76, 40, 89, 50], [94, 40, 107, 48]] },
  // 冒険者（前の小さな絵）。学者は眼鏡なので、まばたき無し
  ...Object.fromEntries(['npcArcher', 'npcCleric', 'npcMartialArtist', 'npcPerformer'].map((id) => [id, { idle: [[22, 31, 29, 36], [36, 31, 43, 36]], side: [[38, 30, 44, 35]] }])),
  npcNoble: { idle: [[22, 32, 29, 36], [36, 32, 43, 36]], side: [[38, 30, 45, 35]] }, npcWarrior: { idle: [[22, 30, 29, 35], [36, 30, 43, 35]], side: [[38, 30, 44, 35]] },
  npcTank: { idle: [[23, 29, 29, 34], [36, 29, 42, 34]], side: [[38, 29, 44, 33]] },
  npcThief: { idle: [[24, 30, 29, 35], [36, 30, 41, 35]], side: [[38, 30, 43, 34]] }
};
// 拘束の絵の、手入れ（書き方は同じ）。正面・横の目の高さと違いすぎて、自動では書かない子
const BIND = {
  'toeGymnast.a': { bind_side: [[101, 50, 113, 58]] },
  // 4 頭身に描き直した子と、水の都（2026-12-31）
  'pandaMaid.bun': { bind_side: [[113, 62, 124, 68]] }, 'heartHandsMaid.a': { bind_side: [[107, 51, 115, 58]] }, 'pressChemist.a': { bind_down: [[69, 49, 78, 53], [89, 46, 98, 51]], bind_side: [[95, 70, 104, 75]] }, 'pressChemist.b': { bind_down: [[73, 35, 83, 40], [92, 34, 102, 38]], bind_side: [[92, 49, 102, 54]] },
  'nigiIdol.twin': { bind_side: [[114, 69, 126, 77]] }, 'bigHipBunny.long': { bind_side: [[88, 76, 99, 82]] }, 'skirtMaid.a': { bind_side: [[121, 79, 131, 85]] }, 'skirtMaid.b': { bind_side: [[120, 65, 132, 73]] }, 'headMaid.a': { bind_side: [[95, 72, 106, 77]] }, 'headMaid.b': { bind_side: [[100, 75, 112, 82]] },
  'meltBunny.bob': { bind_down: [[83, 74, 93, 79], [100, 74, 109, 79]] }, 'meltBunny.wave': { bind_side: 'none' }, 'flickRunner.a': { bind_down: [[111, 60, 118, 64]] }, 'bosomMiko.a': { bind_side: [[81, 59, 91, 66]] }, 'fallenMonk.a': { bind_down: 'none', bind_side: [[105, 57, 112, 61]] }, 'fallenMonk.b': { bind_down: 'none', bind_side: 'none' },
  'beddingOnee.b': { bind_down: [[64, 34, 74, 39], [83, 34, 90, 39]] }, 'ferryCaptain.a': { bind_side: [[95, 40, 104, 44]] }, 'ferryCaptain.b': { bind_side: [[85, 69, 94, 74]] }, 'railingGal.b': { bind_down: [[66, 43, 75, 49], [84, 43, 92, 49]] },
  // サキュバス学園（2026-12-29）
  'kneadKickSwimmer.a': { bind_side: [[104, 51, 117, 59]] },
  'glassSaint.b': { bind_down: [[86, 41, 94, 47], [104, 41, 113, 47]], bind_side: [[135, 38, 143, 44]] }, 'maskedNun.a': { bind_down: 'none', bind_side: 'none' }, 'maskedNun.b': { bind_down: [[89, 40, 98, 47], [108, 40, 118, 47]], bind_side: [[130, 39, 139, 46]] }, 'bustFox.a': { bind_side: 'none' }, 'bustFox.b': { bind_side: 'none' },
  'fallenDancer.bun': { bind_down: [[89, 56, 102, 66], [110, 56, 123, 66]], bind_side: [[131, 54, 140, 62]] }, 'fallenDancer.pony': { bind_down: [[76, 50, 89, 58], [97, 50, 110, 58]], bind_side: [[114, 59, 123, 67]] },
  'hipOnee.updo': { bind_down: [[70, 61, 79, 66], [87, 60, 98, 65]], bind_side: [[94, 63, 104, 69]] }, 'hipOnee.long': { bind_side: [[94, 44, 104, 49]] },
  'pinkBreathImp.braids': { bind_down: [[71, 59, 85, 67], [94, 59, 108, 67]] },
  'hipThief.pony': { bind_down: [[87, 66, 98, 76]], bind_side: 'none' }, 'hipThief.short': { bind_down: [[103, 58, 111, 68], [117, 58, 126, 68]], bind_side: [[131, 60, 140, 68]] }, 'soleImp.side': { bind_side: [[121, 71, 129, 79]] },
  'goldEmpress.a': { bind_down: [[92, 40, 102, 47], [111, 39, 123, 47]], bind_side: [[131, 39, 140, 45]] }, 'goldEmpress.b': { bind_down: [[86, 56, 94, 62], [103, 53, 113, 60]], bind_side: [[140, 52, 149, 59]] },
  'moonWolf.a': { bind_down: [[68, 52, 79, 62], [87, 52, 98, 62]], bind_side: [[109, 73, 118, 81]] }, 'moonWolf.b': { bind_down: [[84, 68, 94, 76], [102, 68, 112, 76]], bind_side: [[122, 57, 132, 65]] },
  'roseBride.a': { bind_down: [[86, 46, 98, 55], [107, 46, 120, 54]], bind_side: [[130, 68, 140, 77]] }, 'roseBride.b': { bind_down: [[97, 48, 112, 56], [114, 45, 128, 54]], bind_side: [[137, 64, 149, 73]] },
  'crowdOnee.a': { bind_down: [[55, 58], [72, 58]] }, 'crowdOnee.b': { bind_down: [[53, 59], [69, 59]] },
  'dragonMiko.b': { bind_down: [[79, 46]] }, 'dropoutMage.a': { bind_side: [[85, 55]] }, 'dropoutMage.b': { bind_down: [[52, 54, 62, 62], [71, 50, 83, 57]], bind_side: [[80, 53]] },
  'fallenMage.a': { bind_side: [[94, 48]] }, 'fallenMage.b': { bind_side: [[90, 47]] },
  'hushCat.b': { bind_down: [[60, 60], [77, 57]], bind_side: [[74, 57]] }, 'prefect.a': { bind_down: [[56, 53], [74, 53]] },
  'queenSucc.b': { bind_down: [[60, 49], [76, 48]] },
  'whiteSucc.a': { bind_down: [[81, 35]] }, 'fallenPriest.b': { bind_side: [[87, 40]] },
};
// 拘束の絵の 2 コマ目で、もう目を閉じて笑っている子（2026-12-31。花ひらく水の都の 15 人）：1 コマ目だけ、まばたきさせる
const BIND_SHUT = new Set(['sweetsBunny', 'shoeCat', 'beddingOnee', 'powderImp', 'jewelSeer', 'rougeVampire', 'tapeCat', 'windupLady', 'nailArtist', 'ferryCaptain', 'roseWitch', 'wrapBunny', 'railingGal', 'flowerWolf', 'parasolSuccubus']);
// 目の高さ [正面, 横]（コマの上からの画素。目のまん中。2026-12-29）：帽子・頭飾り・上げた髪・マスクで、髪の上から測る高さが外れる子。探す場所を、この高さのまわりだけにして、向きの違う絵も自分で見つける
const EYE_Y = {
  // サキュバス学園（2026-12-29 の新しい絵）
  'cleavageWitch.a': [48, 48], 'cleavageWitch.b': [47, 46], 'pafuMaid.b': [42, 42],
  'brushSensei.a': [47, 47], 'brushSensei.b': [38, 38], 'kissmarkCheer.a': [41, 43],
  'toeGymnast.a': [40, 40], 'toeGymnast.b': [45, 44], 'stockingHonor.a': [39, 40], 'stockingHonor.b': [46, 46], 'lickClerk.a': [39, 38],
  'kneadKickSwimmer.a': [40, 38], 'kneadKickSwimmer.b': [41, 37], 'hipDropNurse.a': [43, 43], 'hipDropNurse.b': [46, 48], 'fanserviceIdol.a': [38, 38],
  'candyBunny.a': [37, 36], 'bustPresident.b': [46, 48],
  // 淫魔の繁華街の 15 人と、東洋の町の 6 人（2026-12-30 の新しい絵）
  'backBunny.pony': [60, 61], 'backBunny.short': [60, 61], 'casinoBunny.updo': [61, 62], 'clingBunny.bob': [61, 65], 'clingBunny.pony': [57, 59], 'loveBunny.curl': [55, 60], 'loveBunny.long': [58, 61],
  'pleadBunny.twin': [60, 63], 'fallenPaladin.long': [46, 44], 'fallenPaladin.twin': [42, 39], 'goldBikini.twin': [39, 36], 'gooGirl.bob': [34, 41], 'gooGirl.long': [34, 40],
  'pamperOnee.wave': [38, 35], 'sealNymph.hime': [39, 35], 'sealNymph.loop': [40, 38], 'shrinkWitch.bun': [51, 49], 'shrinkWitch.long': [43, 43], 'twinAngel.low': [40, 39], 'twinAngel.wave': [40, 39], 'twinDevil.low': [42, 43],
  'witchSuccubus.bob': [52, 52], 'witchSuccubus.wave': [53, 53], 'yuFox.long': [53, 53],
  // 4 頭身に描き直した 20 人と、水の都の 15 人（2026-12-31 の新しい絵）
  'thighClampAdventurer.a': [48, 44], 'thighClampAdventurer.b': [39, 36], 'pandaMaid.bun': [45, 46], 'heartHandsMaid.a': [46, 38], 'hypnoSister.bob': [38, 37], 'hypnoSister.long': [38, 36], 'pressChemist.a': [46, 43], 'pressChemist.b': [36, 33],
  'nigiIdol.twin': [42, 47], 'bigHipBunny.long': [67, 62], 'skirtMaid.a': [56, 51], 'skirtMaid.b': [48, 45], 'headMaid.a': [42, 45], 'headMaid.b': [45, 44], 'meltBunny.bob': [59, 61], 'meltBunny.wave': [63, 62],
  'flickRunner.a': [45, 43], 'flickRunner.b': [37, 39], 'bosomMiko.a': [54, 50], 'chinaAlly.b': [42, 39], 'fallenMonk.a': [46, 39], 'fallenMonk.b': [51, 44], 'sweetsBunny.b': [52, 50], 'beddingOnee.a': [41, 39],
  'beddingOnee.b': [46, 43], 'powderImp.a': [43, 46], 'jewelSeer.a': [43, 39], 'jewelSeer.b': [42, 39], 'rougeVampire.a': [39, 35], 'rougeVampire.b': [38, 38], 'nailArtist.b': [48, 46], 'ferryCaptain.a': [48, 52],
  'ferryCaptain.b': [51, 45], 'roseWitch.a': [56, 54], 'roseWitch.b': [58, 57], 'wrapBunny.a': [42, 40], 'wrapBunny.b': [45, 41], 'railingGal.a': [42, 44], 'railingGal.b': [44, 45], 'flowerWolf.a': [48, 47],
  'flowerWolf.b': [47, 49], 'parasolSuccubus.a': [38, 39], 'parasolSuccubus.b': [38, 36]
};
// 髪を緑で塗っていない絵（主人公・行商ちゃん）：色相・彩度・明るさ・ここより下は髪とみなさない高さ
export const HAIR = {
  'hero.a': { hue: [0, 34], sat: 0.45, maxY: 59, top: 36 },   // 2026-12-26：新しい絵（赤茶の混ざった髪・小さめの頭）
  'hero.b': { hue: [12, 34], sat: 0.45, maxY: 70, top: 34 },
  'gyousyoumaid.a': { hue: [325, 356], sat: 0.35, val: [0.2, 1] }, 'gyousyoumaid.b': { hue: [325, 356], sat: 0.35, val: [0.2, 1] }
};
const OLD = 100;   // コマの高さがこれ以下：前の小さな絵（冒険者）。目は、上の表にある子だけ

const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

/** シート 1 枚を読む */
export async function readSheet(id, dir = DIR) {
  const meta = JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8'));
  const { data, info } = await sharp(path.join(dir, `${id}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { id, meta, data, W: info.width };
}

/** 立体から書き出した絵のシートか（段に分けてある。docs/hero-3d.md）。目の場所・歩きのずれ・立ち姿は、書き出すときに入れてあるので、ここの道具では書き直さない */
export const fromModel = (meta) => Boolean(meta.profile);

export function cutFrame({ meta: { frameW: w, frameH: h }, data, W }, f) {
  const d = new Uint8ClampedArray(w * h * 4);
  const C = Math.floor(W / w), o = Math.floor(f / C) * h, l = (f % C) * w; for (let y = 0; y < h; y++) d.set(data.subarray(((o + y) * W + l) * 4, ((o + y) * W + l + w) * 4), y * w * 4);
  return { w, h, d };
}

/** 画素を分ける：0 なし・1 髪・2 肌・3 白・4 暗い・5 そのほかの色 */
function sortPixels({ w, h, d }, rule) {
  const hair = hairMaskOf(d, w, h, rule);
  let hy0 = 0;
  for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) n += hair[y * w + x]; if (n >= 16) { hy0 = y; break; } }
  // 顔の肌：髪の下の、いちばん多い、肌らしい色
  const mid = Math.floor(w / 2);
  const F = commonest(d, w, h, hair, [mid - 26, hy0 + 24, mid + 34, hy0 + 66], 30, (r, g, b) => r > 130 && r >= g - 6 && g >= b - 22 && r - b > 6 && (r - b) / r < 0.55 && lum(r, g, b) > 120)?.c ?? [250, 220, 205];
  const FL = lum(...F);
  const clear = clearHair(d, hair, w, h);
  const cls = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!d[i * 4 + 3]) continue;
    if (hair[i] && (rule || clear[i])) { cls[i] = 1; continue; }
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], L = lum(r, g, b), mn = Math.min(r, g, b);
    if (L < FL * 0.42) cls[i] = 4;
    else if (Math.abs(r - F[0]) + Math.abs(g - F[1]) + Math.abs(b - F[2]) < 42) cls[i] = 2;
    else if (mn > 200 && Math.max(r, g, b) - mn < 22 && L > FL + 4) cls[i] = 3;
    else if (r >= g && r >= b && r - F[0] > -48 && Math.abs((g - b) - (F[1] - F[2])) < 34 && L > FL - 52) cls[i] = 2;
    else cls[i] = 5;
  }
  return { w, h, d, hair, cls, hy0, F };
}

/** 四角の中で、いちばん多い色（近い色はまとめて数える） */
function commonest(d, w, h, hair, [x0, y0, x1, y1], near, ok) {
  const bins = new Map();
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
    const i = y * w + x, r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    if (!d[i * 4 + 3] || hair[i] || !ok(r, g, b)) continue;
    const k = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3);
    const q = bins.get(k) ?? [0, 0, 0, 0];
    q[0]++; q[1] += r; q[2] += g; q[3] += b; bins.set(k, q);
  }
  const list = [...bins.values()].map((q) => [q[0], q[1] / q[0], q[2] / q[0], q[3] / q[0]]);
  let best = null;
  for (const c of list) {
    let n = 0; const s = [0, 0, 0];
    for (const p of list) if (Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]) + Math.abs(p[3] - c[3]) < near) { n += p[0]; for (let q = 0; q < 3; q++) s[q] += p[q + 1] * p[0]; }
    if (!best || n > best.n) best = { n, c: s.map((v) => Math.round(v / n)) };
  }
  return best;
}

/** 目の下のほほの色（まぶたを塗る色）。取れなければ顔の色 */
function cheek(a, boxes) {
  let best = null;
  for (const [x0, , x1, y1] of boxes) {
    const c = commonest(a.d, a.w, a.h, a.hair, [x0 - 1, y1 + 1, x1 + 2, y1 + 8], 26, (r, g, b) => r >= 90 && r >= g - 4 && lum(r, g, b) >= 70);
    if (c && (!best || c.n > best.n)) best = c;
  }
  return best && best.n >= 12 ? best.c : a.F;
}

/** 種類 kinds の画素の数を、どの四角でも、すぐ数えられるようにする */
function summed({ w, h, cls }, ...kinds) {
  const I = new Int32Array((w + 1) * (h + 1)), on = new Uint8Array(8);
  for (const k of kinds) on[k] = 1;
  for (let y = 0, i = 0, o = w + 2; y < h; y++, o++) for (let x = 0, s = 0; x < w; x++, i++, o++) { s += on[cls[i]]; I[o] = I[o - w - 1] + s; }
  return (x0, y0, x1, y1) => {
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w, x1); y1 = Math.min(h, y1);
    return x1 <= x0 || y1 <= y0 ? 0 : I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
  };
}

/** 目を探す。side：横顔（1 つ）。hint：だいたいのまん中。返す：{ boxes, score } か null */
export function findEyes(a, side, hint = null, eyeY = null) {
  const { w, h, cls, hy0 } = a;
  if (hint?.every((q) => q.length === 4)) return { score: 9, boxes: hint };
  const n = (...k) => summed(a, ...k);
  const E = n(3, 4, 5), D = n(4), S = n(2), H = n(1), O = n(0), WC = n(3, 5);
  // 目らしさ：上に濃いまつげ・中に白目とひとみ・下はほほの肌
  const like = (cx, cy, bw, bh) => {
    const x0 = cx - (bw >> 1), y0 = cy - (bh >> 1), x1 = x0 + bw, y1 = y0 + bh, A = bw * bh;
    return Math.min(0.8, D(x0, y0, x1, y0 + 3) / (bw * 3)) * 1.3 + Math.min(0.75, E(x0, y0, x1, y1) / A) * 1.2 + Math.min(0.45, WC(x0, y0 + 2, x1, y1) / A) * 2
      + (S(x0 + 1, y1, x1 - 1, y1 + 3) / ((bw - 2) * 3)) * 1.2 + (S(x0 - 2, y1, x1 + 2, y1 + 6) / ((bw + 4) * 6)) * 1.6
      - (H(x0, y0, x1, y1) / A) * 1.8 - (O(x0 - 1, y0, x1 + 1, y1) / A) * 3 - (S(x0, y0, x1, y1) / A) * 0.5 - Math.max(0, D(x0, y0, x1, y1) / A - 0.5) * 4;
  };
  const [bw, bh] = side ? [9, 10] : [12, 9];
  if (hint) return { score: 9, boxes: hint.map((q) => {
    if (q.length === 4) return q;
    const [hx, hy] = q;
    let best = null;
    for (let y = hy - 4; y <= hy + 4; y++) for (let x = hx - 4; x <= hx + 4; x++) { const s = like(x, y, bw, bh) - (Math.abs(x - hx) + Math.abs(y - hy)) * 0.12; if (!best || s > best[0]) best = [s, x, y]; }
    return tighten(a, best[1], best[2], bw, bh);
  }) };
  const prior = eyeY ? (cy) => -(((cy - eyeY) / 7) ** 2) * 0.9 : (cy) => -(((cy - (hy0 + 35)) / 13) ** 2) * 0.9;
  const ya = eyeY ? eyeY - 10 : Math.max(6, hy0 + 18), yb = eyeY ? eyeY + 11 : Math.min(h - 14, hy0 + 64), mid = Math.floor(w / 2);
  let best = null;
  if (side) {
    for (let cy = ya; cy < yb; cy++) for (let cx = Math.floor(w * 0.3); cx < w - 6; cx++) {
      const s0 = like(cx, cy, bw, bh);
      let fx = 0;   // 顔の前の輪郭まで
      for (let x = cx + 4; x < Math.min(w, cx + 16); x++) if (cls[cy * w + x] === 0) { fx = x - cx; break; }
      const s = s0 * 2 + (fx ? (fx >= 5 && fx <= 13 ? 0.8 : 0.2) : -1) * 1.4 + prior(cy) * 2;
      if (!best || s > best.s) best = { s, at: [[cx, cy, s0]] };
    }
  } else {
    const memo = new Map();
    const at = (x, y) => { const k = y * 1000 + x; let v = memo.get(k); if (v === undefined) memo.set(k, v = like(x, y, bw, bh)); return v; };
    for (let cy = ya; cy < yb; cy++) for (let cx = mid - 26; cx <= mid + 26; cx++) for (let g = 7; g <= 13; g++) for (let t = -3; t <= 3; t++) {
      const L = at(cx - g, cy - t), R = at(cx + g, cy + t);
      const s = Math.max(1.2, Math.min(L, R)) * 1.1 + Math.max(L, R) * 0.9 + (S(cx - 2, cy - 2, cx + 3, cy + 5) / 35) * 1.2 + prior(cy) * 2 - Math.abs(t) * 0.12 - Math.abs(cx - mid) * 0.012;
      if (!best || s > best.s) best = { s, at: [[cx - g, cy - t, L], [cx + g, cy + t, R]] };
    }
    if (best) { const top = Math.max(best.at[0][2], best.at[1][2]); best.at = best.at.filter((q) => q[2] > 2.7 || q[2] > top * 0.72); }   // 片目が、髪で隠れている・つぶっている
  }
  return best && { score: Math.min(...best.at.map((q) => q[2])), boxes: best.at.map(([cx, cy]) => tighten(a, cx, cy, bw, bh)) };
}

/** 枠を、まつげの上・目の下・左右の端に合わせる */
function tighten({ w, cls }, cx, cy, bw, bh) {
  const e = (x, y) => cls[y * w + x] >= 3;
  let x0 = cx - (bw >> 1), x1 = x0 + bw - 1, y0 = cy - (bh >> 1), y1 = y0 + bh - 1;
  const row = (y) => { let n = 0; for (let x = x0 + 2; x <= x1 - 2; x++) n += e(x, y); return n / (x1 - x0 - 3); };
  const col = (x) => { let n = 0; for (let y = y0; y <= y1; y++) n += e(x, y); return n / (y1 - y0 + 1); };
  for (let k = 0; k < 7 && row(y1 + 1) > 0.3; k++) y1++;
  while (y1 > y0 + 4 && row(y1) < 0.18) y1--;
  for (let k = 0; k < 3 && row(y0 - 1) > 0.45; k++) y0--;
  while (y0 < y1 - 4 && row(y0) < 0.3) y0++;
  for (let k = 0; k < 3 && col(x0 - 1) > 0.25; k++) x0--;
  while (x0 < x1 - 6 && col(x0) < 0.15) x0++;
  for (let k = 0; k < 3 && col(x1 + 1) > 0.25; k++) x1++;
  while (x1 > x0 + 6 && col(x1) < 0.15) x1--;
  return [x0, y0, x1, y1];
}

/** 同じ顔を、別のコマの中で探す（待機の 2 コマ目・拘束の 2 コマ目のように、少しだけ動いた絵）。返す：[dx, dy, 違いの大きさ] */
function follow(from, to, boxes, reach = 5) {
  const x0 = Math.min(...boxes.map((b) => b[0])) - 2, x1 = Math.max(...boxes.map((b) => b[2])) + 2, y0 = Math.min(...boxes.map((b) => b[1])) - 2, y1 = Math.max(...boxes.map((b) => b[3])) + 3;
  let best = null;
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
    let s = 0, n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = (y * from.w + x) * 4, j = ((y + dy) * to.w + x + dx) * 4;
      for (let q = 0; q < 3; q++) s += Math.abs((from.d[i + q] ?? 0) - (to.d[j + q] ?? 0));
      n += 3;
    }
    s = s / n + (Math.abs(dx) + Math.abs(dy)) * 0.05;
    if (!best || s < best[2]) best = [dx, dy, s];
  }
  return best;
}

// はじめから、つぶって描かれている目（ウインク・笑った目）。0 = 絵の左の目、1 = 右の目。まばたきで動かすと、つぶった目がもう一度動くので、枠から外す（2026-12-31。白目・瞳の色が無い目を、全部並べて見て決めた）
const WINK = {
  'bigHipBunny.updo': { cute_b_diag: [1] }, 'fallenPriest.a': { bind_down: [0, 1] }, 'fallenPriest.b': { bind_down: [0] }, 'flickRunner.a': { idle: [0] }, 'flickRunner.b': { cute_a: [0], cute_a_diag: [0], cute_b_diag: [0] },
  'goldBikini.bob': { idle: [0] }, 'goldBikini.twin': { bind_down: [0], cute_b: [0, 1], cute_b_diag: [0] }, 'heartHandsMaid.a': { cute_b_diag: [1] }, 'kissmarkCheer.a': { cute_b_diag: [1] }, 'kissmarkCheer.b': { idle: [1] },
  'nekoMaid.bob': { cute_b_diag: [0] }, 'nigiIdol.twin': { cute_b: [1] }, 'pamperOnee.braid': { cute_b_diag: [0, 1] }, 'peachGal.long': { idle: [1], cute_b: [1], stand_diag_down: [0], stand_side: [0] },
  'peachGal.short': { idle: [1], stand_side: [0], walk_diag_down: [1] }, 'smugAngel.a': { cute_b_diag: [0, 1] }, 'soleImp.side': { cute_b: [1] }, 'tapeCat.a': { idle: [0] }, 'tapeCat.b': { idle: [0] }, 'twinAngel.low': { cute_b_diag: [1] }
};

/** シート 1 枚の、目の場所・肌の色。コマ：待機・横向きの立ち姿・拘束（動かないで長く映るもの） */
export function eyesOfSheet(sheet) {
  const { id, meta } = sheet;
  const rule = HAIR[id] ?? (meta.frameH <= OLD ? { none: true } : null);   // 前の小さな絵は、髪を緑で塗っていない（緑の服・フードを、髪とまちがえない）
  const out = { eyes: {}, face: null, ...(rule ? { hair: rule } : {}) };
  if (meta.frameH <= OLD && !HINT[id]) return out;
  const hint = { ...HINT[id], ...BIND[id] }, Y = EYE_Y[id];
  const seen = new Map();
  const get = (f) => { let a = seen.get(f); if (!a) seen.set(f, a = sortPixels(cutFrame(sheet, f), rule)); return a; };
  const put = (f, boxes) => { out.eyes[f] = boxes; };
  /** コマの並び from〜to：はじめのコマで見つけて、ほかは、ずれを追う（大きく違えば、書かない） */
  const run = (range, side, hintAt, min) => {
    if (!range || hintAt === 'none') return null;
    const a = get(range.from);
    const e = findEyes(a, side, hintAt, Y?.[side ? 1 : 0]);
    if (!e || e.score < min) return null;
    put(range.from, e.boxes);
    for (let f = range.from + 1; f <= range.to; f++) {
      const [dx, dy, s] = follow(a, get(f), e.boxes);
      if (s < 14) { put(f, e.boxes.map((b) => [b[0] + dx, b[1] + dy, b[2] + dx, b[3] + dy])); continue; }
      const again = min > 0 ? findEyes(get(f), side, null, Y?.[side ? 1 : 0]) : null;   // 描き直された 2 コマ目：はじめから探す
      if (again && again.score >= min && again.boxes.length === e.boxes.length && Math.abs(again.boxes[0][1] - get(f).hy0 - (e.boxes[0][1] - a.hy0)) <= 6) put(f, again.boxes);
    }
    return { e, a };
  };
  const T = meta.tags;
  const front = run(T.idle, false, hint.idle, 0);
  const side = run(T.walk_side && { from: T.walk_side.from, to: T.walk_side.from }, true, hint.side, 0);
  if (T.stand_side && !T.stand_side.made && out.eyes[T.walk_side?.from]) put(T.stand_side.from, out.eyes[T.walk_side.from]);   // 足を置き直した立ち姿（tools/sprite-stand.mjs）：頭は同じ
  out.face = hint.face ?? (front ? cheek(front.a, front.e.boxes) : side ? cheek(side.a, side.e.boxes) : null);
  // 拘束の絵・仲間の穢れた待機：正面・横の、髪の上からの目の高さと、近いときだけ
  const near = (r, base) => r && base && Math.abs((r.e.boxes[0][1] - r.a.hy0) - (base.e.boxes[0][1] - base.a.hy0)) <= 7;
  const more = (tag, isSide, base, stand = false) => {
    const r = T[tag] && (stand ? { from: T[tag].from, to: T[tag].from } : T[tag]); if (!r || (!base && !hint[tag])) return;
    const got = run(r, isSide, hint[tag] ?? null, hint[tag] ? 0 : Y ? 1.9 : 2.6);
    if (got && !hint[tag] && !Y && (!near(got, base) || got.e.boxes.length !== base.e.boxes.length)) for (let f = r.from; f <= r.to; f++) delete out.eyes[f];
  };
  more('idle_k2', false, front); more('idle_k4', false, front);
  more('bind_side', true, side); more('bind_down', false, front);
  if (BIND_SHUT.has(id.split('.')[0])) for (const t of ['bind_side', 'bind_down']) if (T[t]) for (let f = T[t].from + 1; f <= T[t].to; f++) delete out.eyes[f];
  more('walk_diag_down', false, front, true);   // 斜め前の立ち姿（2026-12-26。歩いているあいだは、まばたきしない）
  if (T.stand_side?.made) more('stand_side', true, side);   // 頼んで描いてもらった立ち姿（2026-12-27。tools/idle-pose-docs.mjs）
  for (const tag of ['stand_diag_down', 'cute_a', 'cute_a_diag', 'cute_b', 'cute_b_diag']) more(tag, false, front);
  for (const [tag, shut] of Object.entries(WINK[id] ?? {})) if (T[tag]) for (let f = T[tag].from; f <= T[tag].to; f++) if (out.eyes[f]) { const left = out.eyes[f].filter((b, i) => !shut.includes(i)); if (left.length) out.eyes[f] = left; else delete out.eyes[f]; }
  return out;
}

/** JSON の書き方：目の枠は 1 コマ 1 行 */
export function sheetJson(meta) {
  const { eyes, face, hair, walkDx, ...rest } = meta;
  const add = [];
  if (hair) add.push(`"hair": ${JSON.stringify(hair)}`);
  if (face) add.push(`"face": ${JSON.stringify(face)}`);
  if (walkDx && Object.keys(walkDx).length) add.push(`"walkDx": ${JSON.stringify(walkDx)}`);   // 歩きのコマの左右のずれ（tools/sprite-walk.mjs）
  if (eyes && Object.keys(eyes).length) add.push(`"eyes": {\n${Object.entries(eyes).sort((a, b) => a[0] - b[0]).map(([f, b]) => `    "${f}": ${JSON.stringify(b)}`).join(',\n')}\n  }`);
  const s = JSON.stringify(rest, null, 2);
  return add.length ? `${s.slice(0, -2)},\n  ${add.join(',\n  ')}\n}` : s;
}

/**
 * 透けた瞳を埋める（2026-12-25）：紫・桃色の瞳は、背景のマゼンタに近く、シートを作るときに、背景といっしょに抜けることがある（うしろの景色が見えていた）。
 *   目の枠の中の、外とつながっていない穴を、同じシートにある紫で（上ほど暗く）。色の数を増やさないので、ほかの画素は変わらない。返す：埋めた画素の数
 */
export function fillIris(sheet, eyes) {
  const { meta: { frameW: w, frameH: h }, data, W } = sheet;
  let shades = null, filled = 0;
  for (const [f, boxes] of Object.entries(eyes)) {
    const at = (x, y) => (y * W + f * w + x) * 4;
    const open = new Uint8Array(w * h), list = [];
    const seep = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h && !open[y * w + x] && !data[at(x, y) + 3]) { open[y * w + x] = 1; list.push(x, y); } };
    for (let x = 0; x < w; x++) { seep(x, 0); seep(x, h - 1); }
    for (let y = 0; y < h; y++) { seep(0, y); seep(w - 1, y); }
    while (list.length) { const y = list.pop(), x = list.pop(); seep(x + 1, y); seep(x - 1, y); seep(x, y + 1); seep(x, y - 1); }
    for (const [x0, y0, x1, y1] of boxes) for (let y = y0 - 1; y <= y1 + 3; y++) for (let x = x0; x <= x1; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h || data[at(x, y) + 3] || open[y * w + x]) continue;
      shades ??= irisShades(data);
      const c = shades[Math.max(0, Math.min(shades.length - 1, Math.floor(((y - y0) / Math.max(1, y1 - y0 + 1)) * shades.length)))];
      data[at(x, y)] = c[0]; data[at(x, y) + 1] = c[1]; data[at(x, y) + 2] = c[2]; data[at(x, y) + 3] = 255;
      filled++;
    }
  }
  return filled;
}

/** シートの中の色から、瞳に使う紫を、暗い順に 4 つ */
function irisShades(data) {
  const seen = new Map();
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) seen.set((data[i] << 16) | (data[i + 1] << 8) | data[i + 2], [data[i], data[i + 1], data[i + 2]]);
  const all = [...seen.values()];
  return [[96, 24, 116], [136, 36, 164], [172, 56, 200], [204, 104, 226]].map((t) => all.reduce((a, b) => (gap(b, t) < gap(a, t) ? b : a)));
}
const gap = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** シートの JSON に、目の場所を書き足す（透けた瞳があれば、絵も直す）。変わったら true */
export async function writeEyes(id, { dir = DIR, dry = false } = {}) {
  const sheet = await readSheet(id, dir);
  if (fromModel(sheet.meta)) return false;
  const { eyes: e0, face: f0, hair: h0, ...meta } = sheet.meta;
  let got = eyesOfSheet({ ...sheet, meta });
  const filled = fillIris(sheet, got.eyes);
  if (filled) got = eyesOfSheet({ ...sheet, meta });
  const next = sheetJson({ ...meta, ...got });
  const file = path.join(dir, `${id}.json`);
  if (!filled && next === fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')) return false;
  if (dry) return true;
  if (filled) {
    const png = path.join(dir, `${id}.png`);
    const out = await sharp(sheet.data, { raw: { width: sheet.W, height: meta.frameH, channels: 4 } }).png({ palette: true, colours: 256, quality: 100, dither: 0 }).toBuffer();
    const back = await sharp(out).ensureAlpha().raw().toBuffer();
    let off = 0; for (let i = 0; i < back.length; i += 4) if (back[i + 3] !== sheet.data[i + 3] || (back[i + 3] && (back[i] !== sheet.data[i] || back[i + 1] !== sheet.data[i + 1] || back[i + 2] !== sheet.data[i + 2]))) off++;
    fs.writeFileSync(png, off ? await sharp(sheet.data, { raw: { width: sheet.W, height: meta.frameH, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer() : out);   // 色が変わるなら、減色しないで書く
    console.log(`  ${id}：透けた瞳を ${filled} 画素うめました${off ? '（減色しないで保存）' : ''}`);
  }
  fs.writeFileSync(file, next);
  return true;
}

/** 目を開けた・半分・閉じた顔を並べる（tag：idle・walk_side・bind_side…） */
async function contactSheet(file, list, tag, zoom = 3, cols = 15) {
  const cells = [];
  const W = 46, H = 38;
  for (const id of list) {
    const s = await readSheet(id); const f = s.meta.tags[tag]?.from; const boxes = s.meta.eyes?.[f];
    if (!boxes) continue;
    const fr = cutFrame(s, f); const mask = clearHair(fr.d, hairMaskOf(fr.d, fr.w, fr.h, s.meta.hair), fr.w, fr.h, s.meta.hair);
    const cx = Math.round(boxes.reduce((q, b) => q + (b[0] + b[2]) / 2, 0) / boxes.length), cy = boxes[0][1];
    for (const k of [0, 1, 2]) {
      const d = new Uint8ClampedArray(fr.d);
      if (k) for (const b of boxes) { const p = lidPixels(fr.d, fr.w, fr.h, b, s.meta.face, k, mask); if (p) for (let y = 0; y < p.h; y++) d.set(p.data.subarray(y * p.w * 4, (y + 1) * p.w * 4), ((p.y + y) * fr.w + p.x) * 4); }
      const c = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = cx - 23 + x, Y = cy - 14 + y; if (X >= 0 && Y >= 0 && X < fr.w && Y < fr.h) c.set(d.subarray((Y * fr.w + X) * 4, (Y * fr.w + X) * 4 + 4), (y * W + x) * 4); }
      cells.push(await sharp(c, { raw: { width: W, height: H, channels: 4 } }).resize({ width: W * zoom, kernel: 'nearest' }).png().toBuffer());
    }
  }
  const cw = W * zoom + 3, ch = H * zoom + 3;
  await sharp({ create: { width: cols * cw, height: Math.max(1, Math.ceil(cells.length / cols)) * ch, channels: 4, background: '#4a4658' } }).composite(cells.map((input, i) => ({ input, left: (i % cols) * cw, top: Math.floor(i / cols) * ch }))).png().toFile(file);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2); const flag = (k) => args.includes(k); const val = (k) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
  const file = val('--sheet'), tag = val('--tag') ?? 'idle', zoom = Number(val('--zoom') ?? 3), cols = Number(val('--cols') ?? 15), range = val('--range');
  const ids = args.find((a) => !a.startsWith('--'))?.split(',') ?? fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  if (file) await contactSheet(file, range ? ids.slice(...range.split('-').map(Number)) : ids, tag, zoom, cols);
  else {
    const changed = []; for (const id of ids) if (await writeEyes(id, { dry: flag('--check') })) changed.push(id);
    console.log(`目の場所：${ids.length} 枚を見て、${changed.length} 枚を${flag('--check') ? '書き直す必要があります' : '書きました'}${changed.length && changed.length < 12 ? `：${changed.join('・')}` : ''}`);
    if (flag('--check') && changed.length) process.exitCode = 1;
  }
}
