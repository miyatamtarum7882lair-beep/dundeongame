// File: src/data/skillStages.js
// 技ごとの演出台本。ここに無い技は、従来の演出（legacy）で1回だけ当たる。
//
// name        HUD に出す技名（defeatSkills.js に名前があればそちらが優先）
// banner      true / false で、技名 HUD を強制する。省略時は B.stage.bannerCategories に従う
// flashSec    技前の発光の長さ（この間、ヒットは始まらない）
// durationSec 発光のあとに続く演出の長さ。この間は、他の敵が動かない
// hits        { count, startSec, endSec }  発光後 startSec から endSec まで、等間隔にヒットする
// perHit      1ヒットごとの倍率 { hp, mp, exp }。基準は B.skills[技] の hpRate / mpRate / expRate。
//             省略した項目は 1 / count（全ヒットの合計で基準値ちょうど）
// hitNumbers  ヒットごとにダメージ数字を出すか。省略時は、1ヒットなら true、複数なら false（終了時に合計を出す）
// fx / se     演出キュー。fx の id は src/battle/stageFx.js の STAGE_FX、se の id は seTable.js の ID
//             se の id に '$skill' を書くと、skills.js の se を使う
//
// キューの共通項目
//   at        'start' | 'hit' | 'end'
//   every     hit のとき、何ヒットごとに出すか / first, last … hit の番号の範囲（数値）
//   delay     秒
//   when      条件。文字列か配列（すべて満たすとき）。先頭に ! で否定
//             evolved（進化済み） accepted（受け入れた・時間切れ） timeout resisted（断った）
//             contestWin / contestLose（力比べ） careless（主人公が油断中）
//   色        '$main' '$sub' '$glow' '$accent' で敵のテーマ色（enemyThemes.js）
//   位置      anchor / from / to: hero heroHead heroFeet enemy enemyHead enemyFeet mid、ox / oy でずらす
//
// 拘束技は bind: { start, pulse } に fx キューを書く（start は拘束成立時、pulse は毎回の吸収）。
// windup: 予備動作（構え）の追加キュー。prepareSkill のときに start として流す。
//
// 作り直し（docs/rework-plan.md）で、子ごとの台本はすべて外した。新しい子の台本はここに足す。
// 台本の型（touch・bind・finisher など）は stageTemplates.js にある。

export const SKILL_STAGES = {
  drainBerochu: {
    name: 'どれいんべろちゅー',
    flashSec: 0.25,
    durationSec: 3.1,
    hits: { count: 10, startSec: 0.1, endSec: 2.9 },
    perHit: { exp: 0.5 },
    hitNumbers: false,
    se: [
      { at: 'hit', id: 'vacuumKiss', gain: 0.7, gainEnd: 1.0 }
    ],
    fx: [
      { at: 'start', id: 'ring', r: 60, color: '#ff9ccf' },
      { at: 'hit', id: 'drainStream', count: 5 },
      { at: 'hit', id: 'hearts', every: 2, count: 3 },
      { at: 'hit', id: 'kissMark', every: 3 },
      { at: 'hit', id: 'shake', every: 2, power: 0.25 },
      { at: 'end', id: 'sparkle' }
    ]
  }
};

// ---- 新しい子の台本は、子ごとのファイルに書いて、ここで合わせる ----
import { THIEF_STAGES } from './stages/thiefChan.js';
import { KISS_STAGES } from './stages/kissDevil.js';
import { PEACH_STAGES } from './stages/peachGal.js';
import { MAID_STAGES } from './stages/jitoMaid.js';
import { SWEET_STAGES } from './stages/sweetOnee.js';
import { STAGE1B_STAGES } from './stages/stage1b.js';
import { STAGE2_STAGES } from './stages/stage2.js';
import { STAGE3_STAGES } from './stages/stage3.js';
import { STAGE4_STAGES } from './stages/stage4.js';
import { STAGE5_STAGES } from './stages/stage5.js';
Object.assign(SKILL_STAGES, THIEF_STAGES, KISS_STAGES, PEACH_STAGES, MAID_STAGES, SWEET_STAGES, STAGE1B_STAGES, STAGE2_STAGES, STAGE3_STAGES, STAGE4_STAGES, STAGE5_STAGES);
