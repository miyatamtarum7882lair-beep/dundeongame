// File: src/battle/fxLab.js
// 技の回想（2026-12-18）：金的・もみほぐし・おたま肥大魔法・注射を、ボタンで出して、見た目と音を確かめる。
//   2026-12-18 追加：特有の演出を ぜんぶ。触手のドレイン・必殺ゲージ吸い・先っぽカリカリ・指わっか・おあずけの札（鈴の札）・
//     道具と魔法の技（小さくする・鎖・鞭・写真。data/strikeFx.js の SKILL_OWN）・分身や蜜室など、直接は攻めない技（data/indirectSkills.js）・搾り取り（耐性・攻撃力）・ウェブを奪われる・
//     吐息とキスマーク・丸呑み（冒険者）・どの子の技でも（その子の本物の技を、選択肢なし・必ず当たる形で）
//   面影の間の「技の水盤」（dungeon/baseMap.js）・回想部屋のカード から始める。回想（main.startRecollection）の中なので、結果は残らない
//   見せる子は主人公のとなりに立ち、ボタンを押すまで動かない（unit.fxLabHold。exploration.actEnemy）
//   状態異常の管理：一時状態（data/conditioning.js の STATUSES）を付ける・外す。ほぐし・おたま・おくすり・堕ちるおくすり・金的の構え・封印・なめられ・女の子ごとのたまるもの も外せる
//   操作の画面は ui/fxLabPanel.js。ここは、画面を持たない手続きだけ（tools/test-fx-lab.mjs で確かめる）
import { KICKERS, KICK_TYPES } from '../data/kickLines.js';
import { KNEADERS } from '../data/kneadLines.js';
import { OTAMA_CASTERS } from '../data/otamaLines.js';
import { STATUSES } from '../data/conditioning.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { autoBuyHeroWeb } from './heroWeb.js';
import { CORRUPTION, fallLevelOf, shiftCorruption } from '../data/corruption.js';
import { TENTACLE_OF, tentacleOf } from '../data/tentacles.js';
import { SKILL_OWN } from '../data/strikeFx.js';
import { isIndirect } from '../data/indirectSkills.js';
import { domainSkillOf, girlDomainOf, isDomainSkill } from '../data/girlDomains.js';
import { skillKindOf } from '../data/skillKinds.js';
import { SKILL_DEFS } from '../data/skills.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_STAGES } from '../data/skillStages.js';
import { ADVENTURERS, pickAdventurer } from '../data/adventurers.js';
import { heroWebView } from './heroWeb.js';
import { ownedHeroNodes } from './spill/common.js';

const DOSE = 'nurseImp.dose';
const has = (id) => Boolean(ENEMIES_BY_ID[id]);

/** その子の技（ふつう・技・拘束・育った技・誘いの技。重ならないように） */
export function fxLabSkillsOf(id) {
  const e = ENEMIES_BY_ID[id];
  if (!e) return [];
  return [...new Set([e.normalSkill, ...(e.skills ?? []), ...(e.bindSkills ?? []), e.advancedSkill, e.choiceSkill].filter((s) => s && SKILL_DEFS[s]))];
}
const skillName = (s) => DEFEAT_SKILLS[s]?.name ?? SKILL_STAGES[s]?.name ?? s;
/** 技そのものの演出の型の名前（data/strikeFx.js の SKILL_OWN） */
export const OWN_NAMES = { inject: '注射', injectFall: '堕ちるおくすり', seal: '札', peel: '札はがし', shrink: '小さくする魔法', scratch: 'カリカリ', ring: '指わっか', tether: '鎖・糸', whip: '鞭', camera: '写真', hud: 'ゲージに直接' };   // hud：サキュバス学園の子の看板の技（2026-12-18）
const ownSkillsOf = (id) => fxLabSkillsOf(id).filter((s) => SKILL_OWN[s]);
const ownLabel = (s) => { const n = skillName(s); const t = OWN_NAMES[SKILL_OWN[s]] ?? SKILL_OWN[s]; return n.includes(t) ? n : `${n}（${t}）`; };
/** 直接は攻めない技（分身・蜜室・結界 など。data/indirectSkills.js）：種類の名前も添える */
const calmSkillsOf = (id) => fxLabSkillsOf(id).filter((s) => isIndirect(s) && !isDomainSkill(s));
const calmLabel = (s) => { const n = skillName(s), k = skillKindOf(s).label; return n.includes(k) ? n : `${n}（${k}）`; };
const skillAct = (s) => ({ id: `skill:${s}`, label: isIndirect(s) ? calmLabel(s) : SKILL_OWN[s] ? ownLabel(s) : skillName(s), hint: SKILL_DEFS[s]?.category === 'bind' ? '拘束の技（「拘束をとく」で終わる）' : '' });
/** 技を持つ子 ぜんぶ（図鑑の順） */
const ALL_GIRLS = Object.keys(ENEMIES_BY_ID).filter((id) => fxLabSkillsOf(id).length);
/** 必殺ゲージに吸いつく子（口の子。combatFinSuck.finSucker） */
const MOUTH_GIRLS = ALL_GIRLS.filter((id) => ENEMIES_BY_ID[id].attr === 'mouth');

/** 技の種類（見せる子・出し方） */
export const FX_LAB_KINDS = [
  {
    id: 'kick', name: '金的', girls: Object.keys(KICKERS).filter(has),
    note: '「構えだけ」→ となりから離れて →「蹴る」で、空振りも見られる',
    actions: (girl) => [
      ...Object.entries(KICK_TYPES).map(([t, d]) => ({ id: `kick:${t}`, label: `${d.name}`, hint: '構えて、すぐ蹴る' })),
      { id: 'windup', label: '構えだけ', hint: '足もとに印（種類は上で最後に選んだもの）' },
      { id: 'resolve', label: '蹴る', hint: '構えのあと。となりにいれば当たり、離れていれば空振り' },
      { id: 'kickAche', label: '1 歩ぶん、じんじん', hint: '当たったあと、歩くたびに濃くなる（2026-12-18）' },
      // 水泳部（2026-12-19）：ほぐれのハートが灯っていると、蹴りが「ほぐし蹴り」になる
      ...(girl === 'kneadKickSwimmer' ? [{ id: 'aca:loosenAdd', label: 'ほぐれ +1', hint: 'ハートが 1 つ灯る（もまれたとき）。灯ったまま蹴ると、はじけて、多くこぼれる' }, { id: 'aca:swimCombo', label: 'ほぐし蹴り', hint: 'もんで、すぐ蹴る（得意技）' }] : [])
    ]
  },
  {
    id: 'knead', name: 'もみほぐし', girls: Object.keys(KNEADERS).filter(has),
    note: '重ねると強く（最大 3）。ターンを進めると、もみもみの拍が出る',
    actions: (girl) => [
      ...(KNEADERS[girl] === 'foot' ? [{ id: 'knead:foot', label: '足裏ふみふみ' }] : [{ id: 'knead:squeeze', label: '両側から、ぎゅーっ' }, { id: 'knead:rub', label: 'もみもみ' }]),
      { id: 'kneadTick', label: '1 ターンぶん', hint: 'ターンの終わりのもみもみ（ほぐされているとき）' },
      { id: 'kneadEnd', label: 'ほぐしを終える' },
      // 水泳部（2026-12-19）：もむたびに、ほぐれのハートが 1 つ灯る
      ...(girl === 'kneadKickSwimmer' ? [{ id: 'aca:loosenAdd', label: 'ほぐれ +1', hint: 'ハートだけ灯す' }, { id: 'aca:swimKick', label: '蹴り上げ（ほぐし蹴り）', hint: 'ハートが、ぜんぶはじけて、そのぶん多くこぼれる' }, { id: 'aca:turn', label: 'ハートの 1 ターンぶん', hint: '6 ターンで消える' }, { id: 'aca:end:loosen', label: 'ハートを消す' }] : [])
    ]
  },
  {
    id: 'otama', name: 'おたま肥大魔法', tab: 'おたま肥大', girls: Object.keys(OTAMA_CASTERS).filter(has),
    note: '唱えるたびに 1 段ふくらむ（最大 3）。歩くと、玉がこすれる',
    actions: () => [
      { id: 'otamaCast', label: '唱える（+1 段）' },
      { id: 'otamaRub', label: '1 歩ぶん、こすれる' },
      { id: 'otamaClear', label: 'とく' }
    ]
  },
  {
    id: 'syringe', name: '注射', girls: ['nurseImp'].filter(has),
    note: 'ウェブへの注射は 3 本まで。次の絶頂で使いきる',
    actions: () => [
      { id: 'doseWeb', label: 'ウェブに注射（+1）' },
      { id: 'doseFall', label: '堕ちるおくすり' },
      { id: 'doseSpent', label: '使いきる（果てたとき）' },
      { id: 'doseClear', label: '消す' }
    ]
  },
  {
    id: 'tentacle', name: '触手のドレイン', tab: '触手', girls: Object.keys(TENTACLE_OF).filter(has),
    note: '狙う → 吸いつく → ひと吸い（3 回で吸いきる）。レベルのオーブはレベルが、ウェブのオーブは次に果てたときのノードが吸われる',
    actions: () => [
      { id: 'tent:level', label: 'レベルのオーブを狙う', hint: '魔法陣が開く' },
      { id: 'tent:web', label: 'ウェブのオーブを狙う' },
      { id: 'tentLatch', label: '吸いつく', hint: '狙っていなければ、レベルのオーブに' },
      { id: 'tentPulse', label: 'ひと吸い' },
      { id: 'tentEnd:done', label: '吸いきって離れる' },
      { id: 'tentEnd:escape', label: '外れる（離れた）' },
      { id: 'tentEnd:whiff', label: '届かない（狙いだけ）' }
    ]
  },
  {
    id: 'finSuck', name: '必殺ゲージ吸い', tab: 'ゲージ吸い', girls: MOUTH_GIRLS,
    note: '口の子が、左上の必殺ゲージにくちびるで吸いつく。ゲージが空なら、満タンにしてから',
    actions: () => [
      { id: 'finLatch', label: '吸いつく' },
      { id: 'finPulse', label: 'ひと吸い' },
      { id: 'finEnd', label: '外れる（離れた）' },
      { id: 'finFill', label: '必殺ゲージを満タンに' }
    ]
  },
  {
    id: 'scratch', name: '先っぽカリカリ', tab: 'カリカリ', girls: ['goldBikini'].filter(has),
    note: 'もみもみを重ねてからカリカリすると、引っかき跡が濃くなる',
    actions: (girl) => [
      ...ownSkillsOf(girl).map(skillAct),
      { id: 'knead:rub', label: 'もみもみを重ねる' },
      { id: 'kneadEnd', label: 'もみもみを終える' }
    ]
  },
  {
    id: 'ring', name: '指わっか', girls: ['fallenPaladin'].filter(has),
    note: '重ねるほど（最大 4）しごく速さが上がる。管が細いと輪がすぼまる（「ちっちゃ♡」）',
    actions: (girl) => [
      ...ownSkillsOf(girl).map(skillAct),
      { id: 'ringMore', label: '輪を重ねる（+1）' },
      { id: 'ringEnd', label: '止める' }
    ]
  },
  {
    id: 'seal', name: 'おあずけの札', tab: '札', girls: ['sealNymph'].filter(has),
    note: '札は果てられなくする。はがれると、溜まったぶんが一気に。倒れると灰になる',
    actions: () => [
      { id: 'skill:snSeal', label: '「禁」の札を貼る' },
      { id: 'sealExt', label: '札をのばす（+3）' },
      { id: 'sealStrain', label: '札が押し上げられる', hint: '液面が札の下まで来て、ふちが震える' },
      { id: 'skill:snPeel', label: '札をはがす' },
      { id: 'sealAsh', label: '灰になる（倒れた）' },
      { id: 'skill:snBell', label: '鈴の札を貼る' },
      { id: 'bellRing', label: '鈴が鳴る（1 歩）' }
    ]
  },
  // ---- サキュバス学園の子（2026-12-18。docs/academy/design.md・battle/combatAcademy.js）：続いている搾り取り ----
  {
    id: 'hipSway', name: '腰振り（腰振りの舞姫）', tab: '腰振り', girls: ['hipSwayDancer'].filter(has),
    note: '濃さの管の横でお尻が揺れて、管が振り子のように揺れる。揺れの端で、雫が床へ振り出される。離れる・倒すで止まる',
    actions: () => [
      { id: 'aca:swayOn', label: '腰を振る', hint: '4 ターン。1 ターンに 1 回、振り出される' },
      { id: 'aca:swayOnce', label: 'ひと振り' },
      { id: 'aca:swayFinal', label: '決めの一振り', hint: 'ウェブのノードの雫も' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:hipSway', label: '止める' }
    ]
  },
  {
    id: 'crest', name: '淫紋（淫紋の書道教師）', tab: '淫紋', girls: ['brushSensei'].filter(has),
    note: '濃さの管に、筆で淫紋を一画ずつ。書き上がった紋の上で果てると、吸われる量が増えて、溶けたウェブも彼女へ',
    actions: () => [
      { id: 'aca:crest1', label: '一画書く' },
      { id: 'aca:crestAll', label: '完成させる' },
      { id: 'aca:crestHarvest', label: '果てる（収穫）', hint: '見た目だけ：紋が光って、墨が流れて消える' },
      { id: 'aca:crestAir', label: '宙に「ざこ」', hint: '誘いを断ったとき' },
      { id: 'aca:end:crest', label: '流す' }
    ]
  },
  {
    id: 'cleavage', name: '谷間の夜（谷間の魔女）', tab: '谷間', girls: ['cleavageWitch'].filter(has),
    note: 'レベルのオーブが、胸の谷間に沈む。毎ターン、むにゅっと締められて、レベルが溶ける。深いほど多い。見えない所へ行くと浮かぶ',
    actions: () => [
      { id: 'aca:sink', label: '沈める' },
      { id: 'aca:deeper', label: 'もっと深く' },
      { id: 'aca:squeeze', label: 'ひと締め', hint: 'レベルが溶ける' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:cleavage', label: '浮かぶ' }
    ]
  },
  {
    id: 'kissMark', name: '吸い口（キスマークの応援団長）', tab: 'キスマーク', girls: ['kissmarkCheer'].filter(has),
    note: 'オーブに残ったキスマークが、毎ターン、ちゅっ、ちゅっと吸う。レベルの跡は経験値を、ウェブの跡はノードを',
    actions: () => [
      { id: 'aca:kiss:level', label: 'キス（レベル）' },
      { id: 'aca:kiss:web', label: 'キス（ウェブ）' },
      { id: 'aca:suck', label: '吸う', hint: '1 ターンぶん' },
      { id: 'aca:end:kissMark', label: '消す' }
    ]
  },
  {
    id: 'toePick', name: '足指つまみ（足指の新体操部）', tab: '足指', girls: ['toeGymnast'].filter(has),
    note: '白いタイツの足の指が、ウェブのオーブのノードをつまんで、糸を引きながら引っぱり出す。離れると、ノードは戻る',
    actions: () => [
      { id: 'aca:pinch', label: 'つまむ' },
      { id: 'aca:pull', label: '引っぱり出す', hint: '1 ターンぶん' },
      { id: 'aca:pluck', label: '抜き取る' },
      { id: 'aca:snap', label: '戻る（離れた）' },
      { id: 'aca:toeWave', label: '足の指をひらひら', hint: '誘いを断ったとき' }
    ]
  },
  {
    id: 'padlock', name: '愛の南京錠（南京錠の地雷メイド）', tab: '南京錠', girls: ['padlockMaid'].filter(has),
    note: '管の先のハートの南京錠。果てられない・濃さは下がらない。鍵をあけるのは彼女だけで、あいた瞬間の収穫は、ぜんぶ彼女へ。倒すと、鍵が落ちて外れる',
    actions: () => [
      { id: 'aca:lock', label: '錠をかける' },
      { id: 'aca:leak', label: '鍵を少し回す', hint: 'すきまから漏れたぶんが、彼女へ' },
      { id: 'aca:lockStrain', label: '錠が、がたがた', hint: '拘束の中で、底についているとき' },
      { id: 'aca:unlock', label: 'あける（収穫）', hint: '我慢が残っていれば、どっと削れる。限界なら、その場で果てる' },
      { id: 'aca:keyDrop', label: '鍵が落ちる（倒れた）' }
    ]
  },
  // ---- 2 回目の 6 人（2026-12-19） ----
  {
    id: 'heartHands', name: 'ハートのお手々（ハートのお手々のメイド）', tab: 'お手々', girls: ['heartHandsMaid'].filter(has),
    note: '管の先を、ハートの形の両手が包んで待つ。毎ターン、ちょん、とつつかれて濃くなる。その中で果てると、吸われる量が増えて、ぜんぶ彼女へ。果てずにいれば、ほどける',
    actions: () => [
      { id: 'aca:hands', label: '手を出す' },
      { id: 'aca:poke', label: 'ちょん', hint: '濃さが上がる' },
      { id: 'aca:handsCatch', label: '果てる（受け止める）', hint: '見た目だけ：手のひらに溜まって、飲みほす' },
      { id: 'aca:handsSad', label: 'しょんぼり', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:heartHands', label: 'ほどく' }
    ]
  },
  {
    id: 'hipDrop', name: 'ヒップドロップ（ヒップドロップの保健の先生）', tab: 'ヒップドロップ', girls: ['hipDropNurse'].filter(has),
    note: '2 つのオーブの上に、お尻が、どすん。オーブがつぶれて、雫が飛び散る。座ったまま、ぐりぐり。離れれば抜け出せる・予告のあいだに離れれば空振り',
    actions: () => [
      { id: 'aca:drop', label: 'どすん' },
      { id: 'aca:grind', label: 'ぐりぐり', hint: '座っているあいだ' },
      { id: 'aca:dropMiss', label: '空振り', hint: 'しりもち' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:hipDrop', label: 'どく' }
    ]
  },
  {
    id: 'lickUp', name: '舐めあげ（舐めあげの購買部）', tab: '舐めあげ', girls: ['lickClerk'].filter(has),
    note: '管を、下から上へ舐めあげる。先からあふれた雫を、舌が舐めとる（経験値が、その場で彼女へ。濃いほど多い）。舐めるほど速くなる。となりから離れれば、舐められない',
    actions: () => [
      { id: 'aca:lick', label: '舐めあげる' },
      { id: 'aca:lickFast', label: '速くなる', hint: '速さ +1（3 まで）' },
      { id: 'aca:lickTilt', label: '首をかしげる', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:lickUp', label: '元に戻す' }
    ]
  },
  {
    id: 'candy', name: '飴玉（飴玉うさぎの飼育委員）', tab: '飴玉', girls: ['candyBunny'].filter(has),
    note: 'レベルのオーブを、くちびるにふくんで、ほっぺの中で転がす。転がすたびに、レベルが溶ける。離れると、ちゅぽっと出る（しばらく小さい）',
    actions: () => [
      { id: 'aca:candyIn', label: 'ふくむ' },
      { id: 'aca:candyRoll', label: 'ころころ', hint: 'レベルが溶ける' },
      { id: 'aca:candyTease', label: 'くちびるだけ', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:candyOut', label: 'ちゅぽっ（出す）' }
    ]
  },
  {
    id: 'stocking', name: 'ストッキングでこす（ストッキングの魔法薬学の優等生）', tab: 'ストッキング', girls: ['stockingHonor'].filter(has),
    note: 'ウェブのオーブが、黒いストッキングに包まれる。絞るたびに、網目から、ノードがひとつ、こし出される。離れると、ほどける',
    actions: () => [
      { id: 'aca:wrap', label: '包む' },
      { id: 'aca:twist', label: 'ねじる', hint: '1 ターンぶん' },
      { id: 'aca:wring', label: '絞る（1 つ）' },
      { id: 'aca:twirl', label: '指にくるくる', hint: '誘いを断ったとき' },
      { id: 'aca:end:stocking', label: 'はきなおす' }
    ]
  },
  {
    id: 'flick', name: 'でこぴん（でこぴんの陸上部）', tab: 'でこぴん', girls: ['flickRunner'].filter(has),
    note: 'オーブを、指先で、ぴんっ。弾かれたオーブが揺れて、雫が床へ飛ぶ。何回目かごとに、本気のでこぴん（ノードの雫も）。となりから離れれば、届かない',
    actions: () => [
      { id: 'aca:flickAim', label: 'ねらう' },
      { id: 'aca:flick:level', label: 'ぴんっ（レベル）' },
      { id: 'aca:flick:web', label: 'ぴんっ（ウェブ）' },
      { id: 'aca:flickBig', label: '本気のでこぴん', hint: 'ノードの雫も' },
      { id: 'aca:flickOpen', label: '指をほどく', hint: '誘いを断ったとき' },
      { id: 'aca:end:flick', label: 'やめる' }
    ]
  },
  // ---- 3 回目の 6 人（2026-12-19） ----
  {
    id: 'fanService', name: 'ファンサ（ファンサの軽音部アイドル）', tab: 'ファンサ', girls: ['fanserviceIdol'].filter(has),
    note: '彼女が見えていると、2 ターンに 1 回、ファンサ。EXP が小さなハートになって、彼女の手のひらへ吸い寄せられる。受けるほど「推し度」がたまって、量が増える。見えない所にいれば、冷めていく',
    actions: () => [
      { id: 'aca:fan:heart', label: 'ハートの手' },
      { id: 'aca:fan:beckon', label: '手招き', hint: 'ガチ恋（推し度がいっぱい）なら、ハートが 2 列' },
      { id: 'aca:fan:point', label: '指さし' },
      { id: 'aca:fanOshi:up', label: '推し度 +1' },
      { id: 'aca:fanOshi:down', label: '冷める', hint: '推し度 −1' },
      { id: 'aca:fanWink', label: '固まる', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:fanService', label: 'ファンサをやめる' }
    ]
  },
  {
    id: 'bustPress', name: '乳圧（のしかかりの化学部長）', tab: '乳圧', girls: ['pressChemist'].filter(has),
    note: '濃さの管と 2 つのオーブの上に、ラテックスの胸が乗る。ターンごとに体重がかかって、段の数だけ、雫が床へ押し出される。最後の段は、ノードの雫も。となりから離れれば、抜け出せる',
    actions: () => [
      { id: 'aca:pressOn', label: '乗せる' },
      { id: 'aca:pressAdd', label: '体重をかける', hint: '1 段。段の数だけ、雫が押し出される' },
      { id: 'aca:pressTease', label: '揺らすだけ', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:bustPress', label: '持ち上げる' }
    ]
  },
  {
    id: 'pafu', name: 'ぱふぱふ（ぱふぱふのメイド喫茶）', tab: 'ぱふぱふ', girls: ['pafuMaid'].filter(has),
    note: '2 つのオーブに、胸が交互に、ぱふっ。そのたびに濃くなって、果てたときの吸われる量が増える。6 回に 1 つ、ノードも溶けこむ。溶けこんだまま果てると、ぜんぶ彼女へ。やめても、溶けこんだぶんは、しばらく残る',
    actions: () => [
      { id: 'aca:pafu:level', label: 'ぱふっ（レベル）' },
      { id: 'aca:pafu:web', label: 'ぱふっ（ウェブ）' },
      { id: 'aca:pafuFast', label: '速くなる' },
      { id: 'aca:pafuHarvest', label: '果てる（収穫）', hint: '見た目だけ：溶けたぶんが、彼女へ流れる' },
      { id: 'aca:pafuStop', label: 'やめる', hint: '溶けこんだぶんは、残る' },
      { id: 'aca:pafuPout', label: 'ふくれる', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:pafu', label: '溶けこみを消す' }
    ]
  },
  {
    id: 'thighPinch', name: '太ももではさむ（太ももの古文教師）', tab: '太もも', girls: ['thighSensei'].filter(has),
    note: '2 つのオーブが、太もものあいだに、はさみこまれる。2 ターンに 1 回、きゅっ、と閉じて、ウェブのノードがひとつ彼女のものに・経験値がひとすじ彼女へ。3 回で開く。となりから離れれば、抜け出せる',
    actions: () => [
      { id: 'aca:thighOn', label: 'はさむ' },
      { id: 'aca:thighSqueeze', label: 'きゅっ（閉じる）', hint: 'ノード 1 つと、経験値' },
      { id: 'aca:thighTease', label: '少しだけ閉じる', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:thighPinch', label: '開く' }
    ]
  },
  {
    id: 'heartbeat', name: '心音のポンプ（心音の図書委員）', tab: '心音', girls: ['heartbeatLibrarian'].filter(has),
    note: '堕ち度のハートが、彼女の鼓動に合わされていく。重なっているあいだ、ひと打ちごとに、経験値が、彼女の胸へ。堕ち度が高いほど、多い。彼女から見えない所にいれば、ずれて外れる',
    actions: () => [
      { id: 'aca:beatOn', label: '聴かせる' },
      { id: 'aca:beatSync', label: '重なる' },
      { id: 'aca:beatOnce', label: 'ひと打ち', hint: '堕ち度が高いほど、多い（「堕ち度をいっぱいに」で試せる）' },
      { id: 'aca:beatDrift', label: 'ずれる', hint: '見えない所にいる。2 回で外れる' },
      { id: 'aca:beatHide', label: '本でかくす', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:heartbeat', label: '外す' }
    ]
  },
  {
    id: 'stringPull', name: '糸引き（糸引きの数学教師）', tab: '糸引き', girls: ['stringSensei'].filter(has),
    note: '指先が、濃さの管の先をつまんで、白いとろみを、糸を引いて のばす。のびきった糸は、ちゅるん、とすすられて、経験値が彼女へ。濃いほど、糸が太い。3 マス離れれば、糸は切れて、管に戻る',
    actions: () => [
      { id: 'aca:stringOn', label: 'つまむ' },
      { id: 'aca:stringStretch', label: 'のばす' },
      { id: 'aca:stringSlurp', label: 'すする', hint: '経験値が、彼女へ。糸の長さが出る' },
      { id: 'aca:stringThick', label: '太い糸をすする', hint: '誘いを受けたとき' },
      { id: 'aca:stringSnap', label: '切れる', hint: '離れたとき。のびていたぶんは、取られない' },
      { id: 'aca:stringShh', label: 'しー', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:stringPull', label: '手袋をはめなおす' }
    ]
  },
  // 4 回目の 5 人（2026-12-19。水泳部のボタンは、金的・もみほぐしの中）
  {
    id: 'scale', name: '胸の天秤（胸の天秤の生徒会長【ボス】）', tab: '天秤', girls: ['bustPresident'].filter(has),
    note: '2 つのオーブが、左右の胸の上に乗る。3 ターンごとに、重いほう（冒険の始めとくらべて、減っていないほう）を、谷間ではさんで没収：レベルが重ければ、レベルが彼女へ・ウェブが重ければ、ノードが 1 つ彼女へ。没収のたびに、締めつけが強くなる。3 回でおろす。ボスは、体力が半分を切ると本気（2 ターンごと・おろさない）。彼女から見えない所では、量れない',
    actions: () => [
      { id: 'aca:scaleOn', label: '乗せる' },
      { id: 'aca:scaleSeize', label: '没収（重いほう）', hint: '回数に数える。3 回で、おろす' },
      { id: 'aca:scaleSeize:level', label: '没収（レベル）', hint: '回数に数えない' },
      { id: 'aca:scaleSeize:web', label: '没収（ウェブ）', hint: '回数に数えない' },
      { id: 'aca:scaleTight', label: '締めつけ +1', hint: '段ごとに、搾るレベルが増える' },
      { id: 'aca:scaleRage', label: '本気（ボス）', hint: '体力が半分を切ったとき。2 ターンごと・おろさない' },
      { id: 'aca:scaleTease', label: '腕組みをほどく', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:scale', label: 'おろす' }
    ]
  },
  {
    id: 'bosom', name: '懐のぬくもり（懐であたためる狐巫女）', tab: '懐', girls: ['bosomMiko'].filter(has),
    note: 'ウェブのオーブが、巫女装束の懐に抱き入れられて、あたためられる。2 ターンに 1 つ、ノードが溶けて、濃さの管へ流れこむ（3 つまで。その場では取られない）。溶けたまま果てると、ぜんぶ彼女へ・吸われる量 ×1.2。3 マスより離れれば、懐から出る（溶けたぶんは、しばらく残って、元に戻る）',
    actions: () => [
      { id: 'aca:bosomOn', label: '懐に入れる' },
      { id: 'aca:bosomMelt', label: '溶かす（1 つ）' },
      { id: 'aca:bosomHarvest', label: '果てる（収穫）', hint: '見た目だけ：溶けたぶんが、彼女へ流れる' },
      { id: 'aca:bosomStop', label: '出す', hint: '溶けたぶんは、残る' },
      { id: 'aca:bosomClose', label: '胸もとを閉じる', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:bosom', label: '溶けたぶんを消す' }
    ]
  },
  {
    id: 'thighClamp', name: '太もも挟み（太もも挟みの冒険部）', tab: '太もも挟み', girls: ['thighClampAdventurer'].filter(has),
    note: '濃さの管を、太ももが左右からはさむ。となりにいるあいだ、1 ターンに 1 回、きゅっ、と締めて、濃さが上がる。3 回ごとに、締めつけが強くなる（3 段）。はさまれたまま果てると、締めた回数ぶんの上乗せ（最大 ×1.3）が、彼女へ。となりから離れれば、抜け出せる',
    actions: () => [
      { id: 'aca:clampOn', label: 'はさむ' },
      { id: 'aca:clampSqueeze', label: 'きゅっ（締める）', hint: '濃さが上がる。果てたときの上乗せも増える' },
      { id: 'aca:clampTight', label: '強く締める', hint: '締めつけ +1 段' },
      { id: 'aca:clampHarvest', label: '果てる（収穫）', hint: '見た目だけ：締めきって、ハートが彼女へ流れる' },
      { id: 'aca:clampTease', label: 'マントを払う', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:thighClamp', label: 'ひらく' }
    ]
  },
  {
    id: 'lift', name: 'リフティング（リフティングの臨海ギャル）', tab: 'リフティング', girls: ['liftGal'].filter(has),
    note: '2 つのオーブが、素足の甲に乗せられて、交互に、ぽーん、と蹴り上げられる。はずむたびに、経験値の雫が床へ。4 回ごとに高くなって（足の甲 → ひざ → 胸でトラップ）、はじめて胸で受けたときは、ノードの雫も。となりから離れれば、返してもらえる',
    actions: () => [
      { id: 'aca:liftOn', label: '乗せる' },
      { id: 'aca:liftBounce', label: 'ぽーん', hint: 'レベルとウェブを、交互に' },
      { id: 'aca:liftBounce:2', label: 'ひざで受ける' },
      { id: 'aca:liftBounce:3', label: '胸でトラップ', hint: 'はじめての 1 回は、ノードの雫も' },
      { id: 'aca:liftTease', label: 'つま先で、ちょん', hint: '誘いを断ったとき' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:end:lift', label: '返す' }
    ]
  },
  {
    // 管まわりの演出を、まとめて見るための盤（2026-12-23）。出す技は、各子の盤と同じもの（fxLabAcademy の tube〜）
    id: 'tube', name: '濃さの管（管まわりの演出）', tab: '管', girls: ['pressChemist', 'pafuMaid', 'cleavageWitch', 'bustPresident'].filter(has),
    note: '管そのものを見るための、まとめの盤。子を選んで「管をはさむ」と、その子の胸が管をはさみ、管は小さくなる。「果てる」は本物の絶頂：はさんでいるあいだは、液がウェブの窓でなく、胸へ流れこむ（胸ドレイン）。濃さで、管の太さと長さが変わる',
    actions: () => [
      { id: 'aca:tubeOn', label: '管をはさむ', hint: '選んだ子の胸で' },
      { id: 'aca:tubeBeat', label: 'こする・締める', hint: 'その子の拍（乳圧は体重・ぱふぱふは、ぱふっ・谷間は、ひと締め・天秤は没収）' },
      { id: 'aca:tubeClimax', label: '果てる', hint: 'はさんでいれば胸ドレイン・いなければ、ふつうの絶頂' },
      { id: 'aca:tubeDense', label: '濃さを変える', hint: '薄い → 中 → 濃い → 最大 → 薄い。管が太く・長くなる' },
      { id: 'aca:turn', label: '1 ターンぶん' },
      { id: 'aca:tubeEnd', label: 'はなす' }
    ]
  },
  {
    id: 'own', name: '道具・魔法の技', tab: '道具・魔法', girls: ALL_GIRLS.filter((id) => ownSkillsOf(id).length),
    note: '小さくする魔法・鎖・鞭・写真など、チャームポイントの絵を出さずに、その道具・魔法の演出が技になるもの',
    actions: (girl) => ownSkillsOf(girl).map(skillAct)
  },
  {
    id: 'domain', name: '蜜室', girls: ALL_GIRLS,
    note: 'まわり 9×9 マスが、その子の場所に変わる。本番では、完全体になった子だけが使う',
    actions: (girl) => [
      { id: 'domain:open', label: `蜜室「${girlDomainOf(girl).name}」` },
      { id: 'domain:close', label: '蜜室を閉じる', hint: 'その子が外へ出たときと同じ' }
    ]
  },
  {
    id: 'calm', name: '分身・結界など', tab: '分身・結界', girls: ALL_GIRLS.filter((id) => calmSkillsOf(id).length),
    note: '直接は攻めない技：分身・入れ替わり・蜜室・結界・仕掛け・呼び寄せ・構え・祝福。我慢も経験値も減らない',
    actions: (girl) => calmSkillsOf(girl).map(skillAct)
  },
  {
    id: 'squeeze', name: '搾り取り', girls: ALL_GIRLS,
    note: '左の耐性・攻撃力のゲージを取り出して、その子のチャームポイントで搾る（見た目だけ。数値は変わらない）',
    actions: (girl) => [
      { id: 'sq:resist', label: '耐性を搾る' },
      { id: 'sq:big', label: '耐性を大きく搾る' },
      { id: 'sq:atk', label: '攻撃力を搾る' },
      { id: 'sq:batch', label: '耐性をまとめて' },
      { id: 'sq:tail', label: tentacleOf(girl) ? 'しっぽで搾る' : 'しっぽ（触手）で搾る' },
      { id: 'sq:sink', label: '搾りきったあと', hint: 'もう搾れない：かわりに弱さを注ぎこまれる' }
    ]
  },
  {
    // 汎用の部位の絵（搾り取り。ui/squeezeParts.js）を、部位ごとに見るための盤（2026-12-23）。子は部位の代表で、その子の部位が出る
    id: 'parts', name: '汎用の部位（搾り取りの絵）', tab: '汎用部位', girls: ['bustSuccubus', 'nigiIdol', 'soleImp', 'hipOnee', 'kissDevil'].filter(has),
    note: 'どの子の搾り取りでも使う、汎用の部位の絵。子を選ぶと、その部位になる（胸・手・足・尻・口）。足と尻は、踏みつけもある。ふだんは、はさむか踏みつけるかは、その場で決まる',
    actions: (girl) => [
      { id: 'parts:pinch', label: 'はさんで搾る', hint: '胸・尻は左右から／手は握る／足は両足で／口は吸いつく' },
      ...(['foot', 'hip'].includes(ENEMIES_BY_ID[girl]?.attr ?? '') ? [{ id: 'parts:stomp', label: '踏みつける', hint: '上から降りてきて、ゲージの先をつぶす' }] : []),
      { id: 'parts:big', label: '大きく搾る', hint: '押しこみが深い' },
      { id: 'parts:batch', label: 'まとめて搾る', hint: '拍が 3 回つづく' }
    ]
  },
  {
    id: 'webLoss', name: 'ウェブを奪われる', tab: 'ウェブを奪う', girls: ALL_GIRLS,
    note: '左に自分のウェブを拡大して、ノードが無くなるところを見せる（見た目だけ。ノードはそのまま）',
    actions: () => [
      { id: 'wl:absorb', label: '吸われる' },
      { id: 'wl:taken', label: '拾われる' },
      { id: 'wl:rewrite', label: '書き換えられる' },
      { id: 'wl:spill', label: 'こぼれる' }
    ]
  },
  {
    id: 'sensual', name: '吐息・キスマーク', tab: '吐息・キス', girls: ALL_GIRLS,
    note: 'キスマークが付いた所は、一瞬つやっと光る。ハートの瞳は「動けない」のあいだ',
    actions: () => [
      { id: 'breath', label: '甘い吐息' },
      { id: 'ear:L', label: '左の耳にキス' },
      { id: 'ear:R', label: '右の耳にキス' },
      { id: 'screenKiss', label: '画面にキスマーク' },
      { id: 'bodyMark', label: '体に痕（チャームポイント）' },
      { id: 'sweat', label: '汗（我慢を 3 割に）' },
      { id: 'charmEyes', label: 'ハートの瞳（3 ターン）' }
    ]
  },
  {
    id: 'swallow', name: '丸呑み', girls: ALL_GIRLS,
    note: '冒険者を連れてきて、吸収 → 丸呑み（魔法陣から触手が下りて、上から覆いかぶさり、ごくん）',
    actions: () => [
      { id: 'advCall', label: '冒険者を連れてくる' },
      { id: 'advAbsorb', label: '吸収を始める' },
      { id: 'advSwallow', label: '丸呑み（吸収しきる）' }
    ]
  },
  {
    id: 'skill', name: 'どの子の技でも', tab: '技（ぜんぶ）', girls: ALL_GIRLS,
    note: 'その子の本物の技を、誘いの選択肢なし・必ず当たる形で出す（チャームポイントの一枚絵・拘束・特有の演出も、ゲームと同じ）',
    actions: (girl) => [...fxLabSkillsOf(girl).map(skillAct), { id: 'unbind', label: '拘束をとく' }]
  }
];

export const fxLabKind = (id) => FX_LAB_KINDS.find((k) => k.id === id) ?? FX_LAB_KINDS[0];

/** 見やすく（回想を始めた直後。結果は残らない）：こぼれる経験値とウェブのノードがあるように、Lv と勇者のウェブを少し足す */
export const FX_LAB_MIN_LEVEL = 30;
export const FX_LAB_MIN_NODES = 12;
export function fxLabBoost(save) {
  const hs = save.currentRun.hero;
  if ((hs.level ?? 1) < FX_LAB_MIN_LEVEL) { hs.level = FX_LAB_MIN_LEVEL; hs.exp = 0; }
  const p = save.persistent;
  for (let i = 0; i < 60 && ownedHeroNodes(p).length < FX_LAB_MIN_NODES; i++) {
    p.rp = (p.rp ?? 0) + 40;
    autoBuyHeroWeb(p, { center: false });
  }
}

/** 見せる子を、主人公のとなりに立たせる（いなければ出す。ちがう子なら入れ替える）。立たせた子を返す */
export function fxLabGirl(exp, speciesId, level = null) {
  const hero = exp.hero;
  const cur = exp.units.find((u) => u.kind === 'enemy' && u.fxLabMain && u.hp > 0)   // 技で出てきた分身も動かない（fxLabHold）ので、見せる子には印（fxLabMain）
    ?? exp.units.find((u) => u.kind === 'enemy' && u.fxLabHold && u.decoyOf == null && u.hp > 0) ?? null;
  if (cur && cur.speciesId === speciesId) return cur;
  // 主人公の右（ふさがっていれば、まわりの空いた所）
  const free = (x, y) => exp.map?.isWalkable?.(x, y) !== false && !exp.units.some((u) => u !== cur && u.hp > 0 && u.tx === x && u.ty === y && u.kind !== 'prop');
  const spots = cur ? [[cur.tx, cur.ty]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => [hero.tx + dx, hero.ty + dy]);
  const [x, y] = spots.find(([sx, sy]) => cur || free(sx, sy)) ?? [hero.tx + 1, hero.ty];
  const e = exp.spawnEnemy(speciesId, x, y, level ?? Math.max(1, exp.save.currentRun?.hero?.level ?? 1));   // 先に出してから、前の子を下げる（模擬戦の「全員倒した」にしない）
  if (!e) return cur;
  exp.combat?.girlDomainDrop?.();   // 前の子の蜜室を片づける（2026-12-30）
  if (cur) exp.removeUnit(cur);
  for (const u of exp.units.filter((x) => x.kind === 'enemy' && x !== e && x.hp > 0 && !x.fxLabMain)) exp.removeUnit(u);   // 前の子の分身・呼ばれた子も下げる（2026-12-18）
  e.fxLabHold = true;
  e.fxLabMain = true;
  e.noticed = true;
  e.fromX = e.tx;
  e.fromY = e.ty;
  e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
  exp.refresh?.();
  return e;
}

/**
 * 技を出す。actionId は FX_LAB_KINDS の actions の id。返り値：ログに出す一言
 *   lab：{ kickType }（構えだけ のときの種類を覚えておく）
 */
export function fxLabRun(combat, girl, actionId, lab = {}) {
  if (!girl) return '見せる子がいない';
  const [act, arg] = actionId.split(':');
  const run = combat.save.currentRun;
  switch (act) {
    case 'kick': {
      lab.kickType = arg;
      combat.kickWindup(girl, arg);
      combat.later(1.1, () => { if (girl.kickReady != null && combat.exp.units.includes(girl)) combat.kickResolve(girl); });
      return `金的「${KICK_TYPES[arg]?.name ?? arg}」`;
    }
    case 'windup':
      combat.kickWindup(girl, lab.kickType ?? 'up');
      return `構えた（${KICK_TYPES[lab.kickType ?? 'up'].name}）`;
    case 'resolve':
      if (girl.kickReady == null) return 'まだ構えていない（先に「構えだけ」）';
      combat.kickResolve(girl);
      return '蹴った';
    case 'kickAche':
      if (!combat.save.currentRun.kickAche) return 'じんじんしていない（先に蹴られる）';
      combat.kickAcheStep();
      return `じんじん……（あと ${combat.save.currentRun.kickAche?.steps ?? 0} 歩）`;
    case 'knead':
      combat.kneadStart(girl, arg);
      return `もみほぐし ×${combat.knead?.stacks ?? 1}`;
    case 'kneadTick':
      if (!combat.kneadOn()) return 'ほぐされていない';
      combat.kneadTurn();
      return combat.kneadOn() ? `もみもみ（のこり ${combat.knead.turns} ターン）` : 'ほぐしが終わった';
    case 'kneadEnd':
      if (combat.knead) combat.emit('kneadEnd', {});
      combat.knead = null;
      return 'ほぐしを終えた';
    case 'otamaCast':
      combat.otamaCast(girl);
      return `おたま肥大 ×${combat.otamaStacks()}`;
    case 'otamaRub':
      if (!combat.otamaOn()) return 'ふくらんでいない（先に「唱える」）';
      combat.otamaStep();
      return 'すりっ……';
    case 'otamaClear':
      combat.otamaClear();
      combat.emit('log', 'girlNote', { text: 'おたま肥大の魔法が、とけた……（玉が、もとの大きさに）' });
      return 'とけた';
    case 'doseWeb':
      combat.doseAdd(girl, 1);
      return `おくすり ${combat.eastDose()}`;
    case 'doseFall': {   // 2026-12-18：堕ち度が上がる。いっぱいなら、ハートが肥大する
      const before = fallLevelOf(combat.p);
      combat.fallBoostStart(girl);
      const now = fallLevelOf(combat.p);
      return now > before ? `堕ち度 ${before} → ${now}` : `堕ち度はいっぱい……ハートが肥大 ×${combat.fallSwell?.() ?? 0}`;
    }
    case 'doseSpent':
      if (!combat.eastDose()) return 'おくすりが入っていない';
      combat.doseSpent();
      return '使いきった';
    case 'doseClear':
      combat.setMeter(DOSE, 0);
      run.nurseFallUntil = null;
      run.nurseFallSwell = 0;
      combat.emit('syringe', { clear: true });
      return '注射を消した';
    // ---- サキュバス学園の子 ----
    case 'aca':
      return fxLabAcademy(combat, girl, arg, actionId.split(':')[2] ?? null);
    // ---- どの子の技でも・道具と魔法・カリカリ・指わっか・札 ----
    case 'skill':
      return fxLabSkill(combat, girl, arg);
    case 'domain': {
      if (arg === 'open') return fxLabDomain(combat, girl);
      const z = combat.domainOf(girl);
      if (!z) return '蜜室は、開いていない';
      z.why = 'left';
      combat.girlDomainClose(z);
      return '蜜室が消えた';
    }
    case 'unbind':
      if (!combat.bound) return '拘束されていない';
      combat.escapeBound('escape');
      return '拘束をといた';
    // ---- 触手 ----
    case 'tent': {
      if (combat.tentacleState) combat.tentacleEnd('cancel');
      combat.tentacleWindup(girl, arg === 'web' ? 'web' : 'level');
      return arg === 'web' ? '触手が、ウェブのオーブを狙う' : '触手が、レベルのオーブを狙う';
    }
    case 'tentLatch': {
      const st = combat.tentacleState;
      if (st && st.by !== girl.id) combat.tentacleEnd('cancel');
      if (st?.by === girl.id && st.phase !== 'windup') { combat.tentaclePulse(girl); return 'ひと吸い（もう吸いついている）'; }
      if (!combat.tentacleState) combat.tentacleWindup(girl, 'level');
      combat.tentacleLatch(girl);
      return `触手が、${combat.tentacleState?.target === 'web' || st?.target === 'web' ? 'ウェブ' : 'レベル'}のオーブに吸いついた`;
    }
    case 'tentPulse': {
      const st = combat.tentacleState;
      if (!st || st.phase === 'windup' || st.by !== girl.id) return 'まだ吸いついていない（先に「吸いつく」）';
      combat.tentaclePulse(girl);
      return combat.tentacleState ? `ひと吸い（のこり ${combat.tentacleState.left}）` : '吸いきって、離れた';
    }
    case 'tentEnd': {
      const st = combat.tentacleState;
      if (!st) return '触手は出ていない';
      if (arg === 'whiff' && st.phase !== 'windup') return '吸いついたあとは、届かない にはならない（「外れる」）';
      if (arg !== 'whiff' && st.phase === 'windup') return 'まだ狙っているだけ（「届かない」）';
      combat.tentacleEnd(arg);
      return { done: '吸いきって、離れた', escape: '外れた', whiff: '届かなかった' }[arg] ?? '離れた';
    }
    // ---- 必殺ゲージ吸い ----
    case 'finFill':
      run.finGauge = combat.finNeed?.() ?? 100;
      combat.emit('persist');
      return `必殺ゲージを満タンに（${run.finGauge}）`;
    case 'finLatch': {
      if (combat.finSuckState) combat.finSuckEnd(false);
      if (!(combat.finGauge?.() > 0)) run.finGauge = combat.finNeed?.() ?? 100;
      combat.finSuckLatch(girl);
      return '必殺ゲージに、吸いついた';
    }
    case 'finPulse': {
      const st = combat.finSuckState;
      if (!st || st.by !== girl.id) return 'まだ吸いついていない（先に「吸いつく」）';
      if (!(combat.finGauge() > 0)) return '必殺ゲージが空（「満タンに」）';
      combat.finSuckPulse(girl);
      return combat.finSuckState ? `ひと吸い（のこり ${combat.finSuckState.left}）` : '吸いきって、離れた';
    }
    case 'finEnd':
      if (!combat.finSuckState) return '吸いついていない';
      combat.finSuckEnd(true);
      return '外れた';
    // ---- 指わっか ----
    case 'ringMore':
      combat.ringStroke(girl);
      return `指わっか ×${combat.ring?.stacks ?? 1}`;
    case 'ringEnd':
      if (!combat.ring) return '指わっかは出ていない';
      combat.ring = null;
      combat.emit('ringStroke', { end: true });
      return '指わっかを止めた';
    // ---- おあずけの札・鈴の札 ----
    case 'sealExt':
      combat.sealExtend(girl, 3);
      return `札 のこり ${combat.sealLeft()} ターン`;
    case 'sealStrain':
      if (!combat.sealOn()) return '札が貼られていない（先に「札を貼る」）';
      combat.emit('sealTag', { phase: 'strain', color: combat.seal.color, k: 0.8 });
      return 'ふちが、ふるふる……';
    case 'sealAsh':
      if (!combat.seal) return '札が貼られていない';
      combat.sealClear('ash');
      return '札が灰になった';
    case 'bellRing':
      if (!combat.bellTagOn()) return '鈴の札が無い（先に「鈴の札を貼る」）';
      combat.bellTagStep();
      return 'ちりん♪';
    // ---- 搾り取り（見た目だけ） ----
    case 'sq':
      return fxLabSqueeze(combat, girl, arg);
    case 'parts': {
      // 汎用の部位（2026-12-23）：はさむか踏みつけるかは、ボタンで決める。statSqueezeFx の modeFor が Math.random を見るので、出す瞬間だけ寄せる（fxLabFlickSolo と同じやり方）
      const r = Math.random;
      Math.random = () => (arg === 'stomp' ? 0 : 0.99);
      try { return fxLabSqueeze(combat, girl, arg === 'big' ? 'big' : arg === 'batch' ? 'batch' : 'resist'); }
      finally { Math.random = r; }
    }
    // ---- ウェブを奪われる（見た目だけ） ----
    case 'wl': {
      const ids = ownedHeroNodes(combat.p);
      if (!ids.length) return 'ウェブのノードが無い';
      const id = ids[Math.floor(Math.random() * ids.length)];
      combat.heroWebLoss([id], heroWebView(combat.p), arg, arg === 'spill' ? null : girl, { force: true });
      return { absorb: '吸われた', taken: '拾われた', rewrite: '書き換えられた', spill: 'こぼれた' }[arg] ?? '';
    }
    // ---- 吐息・キスマーク ----
    case 'breath':
      combat.emit('breathPuff', { by: girl });
      combat.emit('se', { id: 'breathScent', gain: 0.8 });
      return '甘い吐息……';
    case 'ear':
      combat.emit('earKissMark', { side: arg });
      combat.emit('se', { id: 'vacuumKiss', gain: 0.7 });
      return arg === 'L' ? '左の耳に、ちゅっ' : '右の耳に、ちゅっ';
    case 'screenKiss':
      combat.emit('screenKissMark', { n: 1, scale: 1.3 });
      combat.emit('se', { id: 'vacuumKiss', gain: 0.8 });
      return '画面に、ちゅっ';
    case 'bodyMark': {
      const attr = combat.attrOf?.(girl.speciesId) ?? 'mouth';
      if ((combat.B.bodyMark?.skipAttrs ?? []).includes(attr)) return '胸・お尻の痕は、残さない決まり（ほかの部位の子で）';
      combat.emit('bodyMark', { attr, power: 2, motion: 'press', color: combat.theme(girl)?.main, n: 1 });
      return `体に痕（${attr}）`;
    }
    case 'sweat': {
      const hs = run.hero;
      hs.mp = Math.max(1, Math.round(hs.maxMp * 0.3));
      return '我慢が 3 割に（汗がにじむ）';
    }
    case 'charmEyes':
      return fxLabAddStatus(combat, 'charmed', 3, girl);
    // ---- 丸呑み ----
    case 'advCall':
      return fxLabAdventurer(combat, girl) ? '冒険者が来た' : '冒険者を置ける所が無い';
    case 'advAbsorb': {
      const a = labAdventurer(combat) ?? fxLabAdventurer(combat, girl);
      if (!a) return '冒険者を置ける所が無い';
      if (a.adv.absorb) return 'もう吸収している';
      return combat.npcAbsorbStart(a, girl) ? '吸収が始まった' : '吸収できなかった';
    }
    case 'advSwallow': {
      const a = labAdventurer(combat) ?? fxLabAdventurer(combat, girl);
      if (!a) return '冒険者を置ける所が無い';
      if (!a.adv.absorb) combat.npcAbsorbStart(a, girl);
      combat.npcAbsorbDone(a);
      return 'ごくんっ♡';
    }
    default:
      return '';
  }
}

/** 蜜室を開く（2026-12-30）：見せる子に、この場だけ蜜室を覚えさせる。前の子の蜜室は、先に閉じる */
function fxLabDomain(combat, girl) {
  if (combat.domainOf(girl)) return 'もう、開いている';
  combat.girlDomainDrop();
  girl.domainLearned = true;
  girl.domainCd = -Infinity;
  const id = domainSkillOf(girl.speciesId);
  combat.useSkill(girl, id, { choiceResolved: true, choiceAnswer: null, timedFire: true, charge: null });
  return `蜜室「${girlDomainOf(girl.speciesId).name}」`;
}

/**
 * その子の本物の技を出す（2026-12-18）：誘いの選択肢は出さない・避けない・押し返さない。拘束の技は拘束から。
 *   分身など、技で出てきた子も動かない（技の回想では、だれも自分からは動かない。exploration.actEnemy）
 */
export function fxLabSkill(combat, girl, skillId) {
  const def = SKILL_DEFS[skillId];
  if (!def) return '';
  const name = skillName(skillId);
  girl.telegraph = null;
  girl.choiceCooldown = 0;
  girl.intent = null;
  if (isDomainSkill(skillId)) return fxLabDomain(combat, girl);
  if (def.category === 'bind') {
    if (combat.bound && combat.bound.binders?.some((b) => b.unit === girl)) return `もう拘束している（「拘束をとく」）`;
    combat.startBound(girl, skillId, false, { answer: null, drainMul: 1 });
  } else {
    const keep = { evade: combat.evadeChance, contest: combat.rollContest };
    combat.evadeChance = () => 0;   // 必ず当たる（避けない・押し返さない）
    combat.rollContest = () => false;
    try {
      combat.useSkill(girl, skillId, { choiceResolved: true, choiceAnswer: null, timedFire: true, charge: null });
    } finally {
      combat.evadeChance = keep.evade;
      combat.rollContest = keep.contest;
    }
  }
  return `「${name}」`;
}

/**
 * サキュバス学園の子（2026-12-18）：続いている搾り取りを、1 つずつ出す。what：ボタンの名前・arg：その先（kiss:level など）
 *   本物のしくみ（battle/girls/academy/）を、そのまま呼ぶ（経験値・ノードは、ほんとうに動く。回想の中なので、結果は残らない）
 */
export function fxLabAcademy(combat, girl, what, arg = null) {
  const mine = (key) => { const st = combat.aca?.(key); return st && st.by === girl.id ? st : null; };
  switch (what) {
    case 'turn':
      combat.exp.turnCount = (combat.exp.turnCount ?? 0) + 1;
      combat.academyTurn();
      return '1 ターンたった';
    case 'end':
      return combat.acaEnd(arg, 'floor') ? '消した' : '出ていない';
    // 腰振りの舞姫
    case 'swayOn': { const st = combat.hipSwayStart(girl); return st ? `腰振り あと ${st.left} ターン` : ''; }
    case 'swayOnce': { const r = combat.hipSwaySwing(girl); return `ひと振り：雫 ${r.made}`; }
    case 'swayFinal': { const r = combat.hipSwaySwing(girl, { final: true }); return `決めの一振り：雫 ${r.made}・ノード ${r.nodes}`; }
    // 淫紋の書道教師
    case 'crest1': { const n = combat.crestStroke(girl, 1); const st = combat.aca('crest'); return n ? `淫紋 ${st.strokes}/${st.max} 画` : '書けない（もう書き上がっている）'; }
    case 'crestAll': { combat.crestStroke(girl, 99); return '淫紋が、書き上がった'; }
    case 'crestHarvest': {
      const st = mine('crest');
      if (!st) return '淫紋が無い（先に「一画書く」）';
      const pool = { start: combat.expDensity(), mul: combat.densityExpMul(), webN: 0 };
      combat.academyClimaxOpen(pool);
      combat.later(1.8, () => { if (combat.aca('crest') === st) combat.acaEnd('crest', 'wash'); });
      return st.done ? `吸われる量 ×${(pool.acaMul ?? 1).toFixed(1)}（見た目だけ）` : '書きかけ：倍率は付かない。墨は流れる';
    }
    case 'crestAir':
      combat.emit('aca', { key: 'crest', phase: 'air', color: combat.theme(girl).main, text: 'ざこ' });
      combat.emit('se', { id: 'brushStroke', gain: 0.6 });
      return '宙に「ざこ」';
    // 谷間の魔女
    case 'sink': { const st = combat.cleavageSink(girl, 1); return st ? `谷間の夜 あと ${st.left} ターン・深さ ${st.depth}` : ''; }
    case 'deeper': { const st = combat.cleavageDeeper(girl); return st ? `深さ ${st.depth}` : ''; }
    case 'squeeze': {
      if (!mine('cleavage')) return '沈んでいない（先に「沈める」）';
      return `レベル −${combat.cleavageSqueeze(girl)}`;
    }
    // キスマークの応援団長
    case 'kiss': { const n = combat.kissMarkAdd(girl, 1, arg === 'web' ? 'web' : 'level'); return n ? `キスマーク ${combat.aca('kissMark').marks.length}` : 'いっぱい：古い跡を、つけ直した'; }
    case 'suck': {
      if (!mine('kissMark')) return 'キスマークが無い';
      const r = combat.kissMarkSuck(girl);
      return `EXP −${r.lost}${r.nodes ? `・ノード ${r.nodes}` : ''}`;
    }
    // 足指の新体操部
    case 'pinch': { const st = combat.toePickStart(girl); return st ? `つまんだ（${st.taken}/${st.max}）` : 'つまめるノードが無い'; }
    case 'pull': {
      const st = mine('toePick');
      if (!st) return 'つまんでいない（先に「つまむ」）';
      combat.exp.turnCount = (combat.exp.turnCount ?? 0) + 1;
      combat.academyTurn();
      return combat.aca('toePick') ? `引っぱり ${st.pull}/${st.pullTurns}（抜いた ${st.taken}）` : `抜き終えた（${st.taken}）`;
    }
    case 'pluck': return combat.toePickTake(girl) ? '抜き取られた' : '抜けなかった';
    case 'snap': return combat.acaEnd('toePick', 'snap') ? 'ノードが、ぷるんと戻った' : 'つまんでいない';
    case 'toeWave':
      combat.emit('aca', { key: 'toePick', phase: 'wave', color: combat.theme(girl).main });
      return '足の指を、ひらひら';
    // 南京錠の地雷メイド
    case 'lock': { const st = combat.padlockStart(girl); return st ? `愛の南京錠 あと ${combat.padlockLeft()} ターン` : 'かけられない（札・鍵・ほかの錠がある）'; }
    case 'leak': {
      if (!mine('padlock') || !combat.padlockOn()) return '錠がかかっていない（先に「錠をかける」）';
      return `漏れた EXP −${combat.padlockLeak(girl)}`;
    }
    case 'lockStrain': {
      const st = mine('padlock');
      if (!st || !combat.padlockOn()) return '錠がかかっていない';
      combat.emit('aca', { key: 'padlock', phase: 'strain', color: st.color, k: 0.8 });
      return '錠が、がたがた……';
    }
    case 'unlock':
      if (!mine('padlock') || !combat.padlockOn()) return '錠がかかっていない';
      combat.padlockOpen(girl, 'expire');
      return '鍵が、あいた';
    case 'keyDrop': return combat.acaEnd('padlock', 'killed') ? '鍵が落ちて、錠が外れた' : '錠がかかっていない';
    // ---- 2 回目の 6 人（2026-12-19） ----
    // ハートのお手々のメイド
    case 'hands': { const st = combat.heartHandsStart(girl); return st ? `ハートのお手々 あと ${st.left} ターン` : '出せない（ほかの子の手が出ている）'; }
    case 'poke': {
      if (!mine('heartHands')) return '手が出ていない（先に「手を出す」）';
      combat.heartHandsPoke(girl);
      return 'ちょん（濃さが上がった）';
    }
    case 'handsCatch': {
      const st = mine('heartHands');
      if (!st) return '手が出ていない（先に「手を出す」）';
      combat.emit('aca', { key: 'heartHands', phase: 'catch', color: st.color });
      combat.emit('se', { id: 'handsCatch', gain: 1 });
      combat.later(1.6, () => { if (combat.aca('heartHands') === st) combat.acaEnd('heartHands', 'drink'); });
      return '手のひらに受け止めて、飲みほす';
    }
    case 'handsSad':
      combat.emit('aca', { key: 'heartHands', phase: 'sad', color: combat.theme(girl).main });
      return 'ハートの手のまま、しょんぼり';
    // ヒップドロップの保健の先生
    case 'drop': { const r = combat.hipDropLand(girl); return `どすん：雫 ${r.made}・ノード ${r.nodes}${r.sat ? '' : '（座れなかった：オーブを、ほかの子が押さえている）'}`; }
    case 'grind': {
      if (!mine('hipDrop')) return '座っていない（先に「どすん」）';
      return `ぐりぐり：雫 ${combat.hipDropGrind(girl)}`;
    }
    case 'dropMiss':
      if (combat.aca('hipDrop')) return '座っているあいだは、空振りにならない（「どく」）';
      combat.hipDropMiss(girl);
      girl.stunTurns = 0;   // 回想の中では、動けなくしない
      return '空振り（しりもち）';
    // 舐めあげの購買部
    case 'lick': return `舐めあげ：EXP −${combat.lickUpLick(girl)}`;
    case 'lickFast': {
      const st = mine('lickUp') ?? combat.lickUpStart(girl);
      if (!st) return '舐められない';
      if (st.stage >= 3) return 'いちばん速い（速さ 3）';
      st.stage += 1;
      combat.emit('aca', { key: 'lickUp', phase: 'stage', color: st.color, stage: st.stage });
      return `速さ ${st.stage}`;
    }
    case 'lickTilt':
      combat.emit('aca', { key: 'lickUp', phase: 'tilt', color: combat.theme(girl).main });
      return '舌を出したまま、首をかしげる';
    // 飴玉うさぎの飼育委員
    case 'candyIn': { const st = combat.candyStart(girl); return st ? `飴玉 あと ${st.left} ターン` : 'ふくめない（オーブを、ほかの子が押さえている）'; }
    case 'candyRoll': {
      if (!mine('candy')) return 'ふくんでいない（先に「ふくむ」）';
      return `ころころ：レベル −${combat.candyRoll(girl)}`;
    }
    case 'candyTease':
      combat.emit('aca', { key: 'candy', phase: 'tease', color: combat.theme(girl).main });
      return 'くちびるを、指でなぞる';
    case 'candyOut': return combat.acaEnd('candy', 'done') ? 'ちゅぽっ（しばらく、小さい）' : 'ふくんでいない';
    // ストッキングの魔法薬学の優等生
    case 'wrap': { const st = combat.stockingStart(girl); return st ? `包んだ（${st.taken}/${st.max}）` : '包めない（ノードが無い・オーブを、ほかの子が押さえている）'; }
    case 'twist': {
      const st = mine('stocking');
      if (!st) return '包んでいない（先に「包む」）';
      combat.exp.turnCount = (combat.exp.turnCount ?? 0) + 1;
      combat.academyTurn();
      return combat.aca('stocking') ? `ねじり ${st.wait}/${st.every}（こした ${st.taken}）` : `こし終えた（${st.taken}）`;
    }
    case 'wring': return combat.stockingWring(girl) ? 'ノードが、こし出された' : 'こし出せなかった';
    case 'twirl':
      combat.emit('aca', { key: 'stocking', phase: 'twirl', color: combat.theme(girl).main });
      return 'ストッキングを、指にくるくる';
    // でこぴんの陸上部
    case 'flickAim': { const st = combat.flickStart(girl); return st ? `でこぴん ${st.n}/${st.max}` : 'ねらえない'; }
    case 'flick': {
      const st = mine('flick');
      if (st) st.which = arg === 'web' ? 'web' : 'level';
      const r = st ? combat.flickOnce(girl) : fxLabFlickSolo(combat, girl, arg === 'web' ? 'web' : 'level', false);
      return `ぴんっ：雫 ${r.made}`;
    }
    case 'flickBig': { const r = combat.flickOnce(girl, { big: true }); return `本気のでこぴん：雫 ${r.made}・ノード ${r.nodes}`; }
    case 'flickOpen':
      combat.emit('aca', { key: 'flick', phase: 'open', color: combat.theme(girl).main });
      return '指の輪を、ほどく';
    // ---- 3 回目の 6 人（2026-12-19） ----
    // ファンサの軽音部アイドル
    case 'fan': {
      const lost = combat.fanService(girl, { kind: arg });
      const st = mine('fanService');
      return st ? `ファンサ：EXP −${lost}・推し度 ${st.oshi}/${st.max}${st.oshi >= st.max ? '（ガチ恋）' : ''}` : 'ファンサが届かない';
    }
    case 'fanOshi': {
      if (arg === 'down' && !mine('fanService')) return 'ファンサが始まっていない';
      return `推し度 ${combat.fanServiceOshi(girl, arg === 'down' ? -1 : 1)}`;
    }
    case 'fanWink':
      combat.emit('aca', { key: 'fanService', phase: 'wink', color: combat.theme(girl).main });
      return 'ウインクしたまま、固まる';
    // のしかかりの化学部長
    case 'pressOn': { const st = combat.bustPressStart(girl); return st ? `乳圧 ${st.stage}/${st.max} 段` : '乗せられない（オーブを、ほかの子が押さえている）'; }
    case 'pressAdd': {
      if (!mine('bustPress')) return '乗っていない（先に「乗せる」）';
      return `体重をかけた：雫 ${combat.bustPressAdd(girl, 1)}`;
    }
    case 'pressTease':
      combat.emit('aca', { key: 'bustPress', phase: 'tease', color: combat.theme(girl).main });
      return '胸から手を離して、揺らすだけ';
    // ぱふぱふのメイド喫茶
    case 'pafu': {
      const st = combat.pafuStart(girl);
      if (!st) return 'ぱふぱふできない（オーブを、ほかの子が押さえている）';
      combat.pafuOnce(girl, { which: arg === 'web' ? 'web' : 'level' });
      return `ぱふっ ${st.n} 回・溶けこんだノード ${st.melt}`;
    }
    case 'pafuFast': {
      const st = combat.pafuStart(girl);
      if (!st) return 'ぱふぱふできない（オーブを、ほかの子が押さえている）';
      const speed = Math.min(3, 1 + Math.floor(st.n / 6));
      if (speed >= 3) return 'いちばん速い（速さ 3）';
      st.n = speed * 6;   // 6 回ごとに、1 段速くなる
      combat.emit('aca', { key: 'pafu', phase: 'fast', color: st.color, speed: speed + 1, n: st.n });
      return `速さ ${speed + 1}`;
    }
    case 'pafuHarvest': {
      const st = mine('pafu');
      if (!st) return 'ぱふぱふが無い（先に「ぱふっ」）';
      const pool = { start: combat.expDensity(), mul: combat.densityExpMul(), webN: 0 };
      combat.academyClimaxOpen(pool);
      combat.later(1.6, () => { if (combat.aca('pafu') === st) combat.acaEnd('pafu', 'harvest'); });
      return `吸われる量 ×${(pool.acaMul ?? 1).toFixed(2)}（見た目だけ）`;
    }
    case 'pafuStop': {
      const st = mine('pafu');
      if (!st?.active) return 'ぱふぱふしていない';
      combat.pafuStop(st, 'done');
      return `やめた（溶けこんだぶんは、あと ${st.keep} ターン残る）`;
    }
    case 'pafuPout':
      combat.emit('aca', { key: 'pafu', phase: 'pout', color: combat.theme(girl).main });
      return '胸を持ったまま、ふくれる';
    // 太ももの古文教師
    case 'thighOn': { const st = combat.thighPinchStart(girl); return st ? `太もも ${st.n}/${st.max}` : 'はさめない（オーブを、ほかの子が押さえている）'; }
    case 'thighSqueeze': {
      const r = combat.thighPinchSqueeze(girl);
      return `きゅっ：${r.node ? 'ノード 1 つ・' : ''}EXP −${r.lost}`;
    }
    case 'thighTease':
      combat.emit('aca', { key: 'thighPinch', phase: 'tease', color: combat.theme(girl).main });
      return 'ひざを、少しだけ閉じてみせる';
    // 心音の図書委員
    case 'beatOn': { const st = combat.heartbeatStart(girl); return st ? (st.synced ? `重なっている（あと ${st.left}）` : `重なるまで ${Math.max(0, st.need - st.sync)}`) : '聴かせられない'; }
    case 'beatSync': {
      const st = combat.heartbeatStart(girl, { instant: true });
      return st ? `鼓動が、重なった（あと ${st.left}）` : '聴かせられない';
    }
    case 'beatOnce': return `とくん：EXP −${combat.heartbeatBeat(girl)}`;
    case 'beatDrift': {
      if (!mine('heartbeat')) return '聴かせていない（先に「聴かせる」）';
      combat.heartbeatDrift(girl);
      const st = combat.aca('heartbeat');
      return st ? `ずれ ${st.drift}` : '鼓動が、外れた';
    }
    case 'beatHide':
      combat.emit('aca', { key: 'heartbeat', phase: 'hide', color: combat.theme(girl).main });
      return '本で、顔をかくす';
    // 糸引きの数学教師
    case 'stringOn': { const st = combat.stringPullStart(girl); return st ? `糸引き あと ${st.left} ターン` : 'つまめない'; }
    case 'stringStretch': return combat.stringPullStretch(girl) ? '糸が、のびる' : 'つまめない';
    case 'stringSlurp':
    case 'stringThick': {
      const lost = combat.stringPullSlurp(girl, what === 'stringThick' ? { mul: 1.6 } : {});
      const st = mine('stringPull');
      return st ? `ちゅるん：${st.last}cm・EXP −${lost}` : 'つまめない';
    }
    case 'stringSnap': return combat.stringPullSnap(girl) ? '糸が、ぷつんと切れた' : 'つまんでいない';
    case 'stringShh':
      combat.emit('aca', { key: 'stringPull', phase: 'shh', color: combat.theme(girl).main });
      combat.emit('se', { id: 'cowbell', gain: 0.8 });
      return '指先を、くちびるにあてる';
    // 胸の天秤の生徒会長（2026-12-19）
    case 'scaleOn': { const st = combat.scaleStart(girl); return st ? `胸の天秤 没収 ${st.n}/${st.max}` : '乗せられない（オーブを、ほかの子が押さえている）'; }
    case 'scaleSeize': {
      const r = combat.scaleSeize(girl, arg ? { force: arg, extra: true } : {});
      if (!r.heavy) return '没収できない（おろしている途中か、オーブを、ほかの子が押さえている）';
      return `没収（${{ level: 'レベル', web: 'ウェブ', even: '釣り合い' }[r.heavy]}）：${[r.lost > 0 ? `EXP −${r.lost}` : '', r.node ? 'ノード 1 つ' : ''].filter(Boolean).join('・') || '何もとられなかった'}`;
    }
    case 'scaleTight': { const st = (mine('scale') ?? combat.scaleStart(girl)) && combat.scaleTighten(girl); return st ? `締めつけ ${st.tight}` : '乗せられない'; }
    case 'scaleRage': {
      const st = mine('scale') ?? combat.scaleStart(girl);
      if (!st) return '乗せられない';
      return combat.scaleRage(girl) ? `本気：${st.every} ターンごとに没収。おろさない` : 'もう、本気';
    }
    case 'scaleTease':
      combat.emit('aca', { key: 'scale', phase: 'tease', color: combat.theme(girl).main });
      return '腕組みを、ほどく';
    // 濃さの管（まとめ盤。2026-12-23）：選んだ子の、はさむ技へ振り分ける
    case 'tubeOn': case 'tubeBeat': case 'tubeEnd': {
      const TUBE = {
        pressChemist: { key: 'bustPress', start: () => combat.bustPressStart(girl), beat: () => combat.bustPressAdd(girl, 1) },
        pafuMaid: { key: 'pafu', start: () => combat.pafuStart(girl), beat: () => combat.pafuOnce(girl, { which: 'level' }) },
        cleavageWitch: { key: 'cleavage', start: () => combat.cleavageSink(girl, 1), beat: () => combat.cleavageSqueeze(girl) },
        bustPresident: { key: 'scale', start: () => combat.scaleStart(girl), beat: () => combat.scaleSeize(girl, {}) }
      };
      const t = TUBE[girl.speciesId];
      if (!t) return '管をはさむ子ではない';
      if (what === 'tubeOn') return t.start() ? '管をはさんだ' : 'はさめない（オーブを、ほかの子が押さえている）';
      if (what === 'tubeEnd') return combat.acaEnd(t.key, 'floor') ? 'はなした' : 'はさんでいない';
      if (!mine(t.key)) return 'はさんでいない（先に「管をはさむ」）';
      t.beat();
      return 'こすった・締めた';
    }
    case 'tubeDense': {
      const run = combat.save.currentRun;
      const per = combat.B.expDensity.expPer ?? 0.01;
      const vols = [1, 2, 3.5, 5, 8];
      const cur = 1 + (run.expDensity ?? 0) * per;
      const next = vols.find((v) => v > cur + 0.05) ?? 1;
      const before = run.expDensity ?? 0;
      run.expDensity = Math.max(0, (next - 1) / per);
      combat.emit('expDensity', { gain: run.expDensity - before, total: run.expDensity, before });
      return `濃さ：管のふくらみ ×${next}`;
    }
    case 'tubeClimax': {
      if (combat.climax.isClimax()) return '絶頂の最中';
      const pool = { start: combat.expDensity(), mul: combat.densityExpMul(), webN: 0 };
      combat.academyClimaxOpen(pool);
      combat.climax.startForced(6);
      return '果てた（はさんでいれば、胸ドレイン）';
    }
    // ほぐし蹴りの水泳部
    case 'loosenAdd': { const st = combat.loosenAdd(girl, 1); return st ? `ほぐれ ♥${st.hearts}/${st.max}` : ''; }
    case 'swimKick': { const r = combat.swimKick(girl, 'up'); return r ? `蹴り上げ：雫 ${r.made}・ノード ${r.nodes}` : ''; }
    case 'swimCombo': return combat.swimCombo(girl) ? 'ほぐし蹴り：もんで、すぐ蹴る' : '';
    // 懐であたためる狐巫女
    case 'bosomOn': { const st = combat.bosomStart(girl); return st ? `懐のぬくもり あと ${st.left} ターン` : '抱き入れられない（ウェブのオーブを、ほかの子が押さえている）'; }
    case 'bosomMelt': { const n = combat.bosomMelt(girl, 1); const st = combat.aca('bosom'); return n ? `ノードが溶けた（${st.melt}）` : 'もう溶かせない（上限か、ノードが無い）'; }
    case 'bosomHarvest': {
      const st = mine('bosom');
      if (!st) return '懐に入っていない（先に「懐に入れる」）';
      const pool = { start: combat.expDensity(), mul: combat.densityExpMul(), webN: 0 };
      combat.academyClimaxOpen(pool);
      combat.later(1.6, () => { if (combat.aca('bosom') === st) combat.acaEnd('bosom', 'harvest'); });
      return `吸われる量 ×${(pool.acaMul ?? 1).toFixed(2)}・溶けたノード ${st.melt}（見た目だけ）`;
    }
    case 'bosomStop': {
      const st = mine('bosom');
      if (!st?.active) return '懐に入っていない';
      combat.bosomStop(st, 'done');
      return st.melt > 0 ? `懐から出た（溶けたぶんは、あと ${st.keep} ターン残る）` : '懐から出た（溶けたぶんは無い）';
    }
    case 'bosomClose':
      combat.emit('aca', { key: 'bosom', phase: 'close', color: combat.theme(girl).main });
      return '胸もとを閉じて、目をそらす';
    // 太もも挟みの冒険部
    case 'clampOn': { const st = combat.thighClampStart(girl); return st ? `太もも挟み あと ${st.left} ターン` : 'はさめない'; }
    case 'clampSqueeze': { const d = combat.thighClampSqueeze(girl); const st = combat.aca('thighClamp'); return st ? `きゅっ（${st.n} 回・締め ${st.stage} 段）：濃さ +${Math.round(d)}` : 'はさめない'; }
    case 'clampTight': { const st = combat.thighClampTighten(girl); return st ? `締めつけ ${st.stage} 段` : 'はさめない'; }
    case 'clampHarvest': {
      const st = mine('thighClamp');
      if (!st) return 'はさまれていない（先に「はさむ」）';
      combat.academyClimaxOpen({ start: combat.expDensity(), mul: combat.densityExpMul(), webN: 0 });
      combat.later(1.6, () => { if (combat.aca('thighClamp') === st) combat.acaEnd('thighClamp', 'harvest'); });
      return `締めた回数 ${st.n}：この絶頂で吸われた量の上乗せぶんが、彼女へ（見た目だけ）`;
    }
    case 'clampTease':
      combat.emit('aca', { key: 'thighClamp', phase: 'tease', color: combat.theme(girl).main });
      return 'マントを、ばさっと払う';
    // リフティングの臨海ギャル
    case 'liftOn': { const st = combat.liftStart(girl); return st ? `リフティング あと ${st.left} ターン` : '乗せられない（オーブを、ほかの子が押さえている）'; }
    case 'liftBounce': {
      const r = combat.liftBounce(girl, arg ? { stage: Number(arg) } : {});
      const st = combat.aca('lift');
      return st ? `${{ foot: 'ぽーん', knee: 'ひざで、とん', chest: '胸でトラップ' }[r.part]}（${st.n} 回）：雫 ${r.made}${r.nodes ? `・ノード ${r.nodes}` : ''}` : '乗せられない';
    }
    case 'liftTease':
      combat.emit('aca', { key: 'lift', phase: 'tease', color: combat.theme(girl).main });
      combat.emit('se', { id: 'barefootPat', gain: 0.6 });
      return 'つま先で、オーブを、ちょん';
    default:
      return '';
  }
}

/** ねらっていないときの でこぴん：どちらのオーブかを決めて、1 回だけ（その場かぎり） */
function fxLabFlickSolo(combat, girl, which, big) {
  const r = Math.random;
  Math.random = () => (which === 'level' ? 0.1 : 0.9);   // flickOnce は、ねらっていないとき、乱数でオーブを決める
  try { return combat.flickOnce(girl, { big }); } finally { Math.random = r; }
}

/** 搾り取り（見た目だけ。数値は変えない）：kind resist・big・atk・batch・tail・sink */
export function fxLabSqueeze(combat, girl, kind) {
  const attr = combat.attrOf?.(girl.speciesId) ?? ENEMIES_BY_ID[girl.speciesId]?.attr ?? 'bust';
  const part = ['bust', 'hip', 'mouth', 'foot', 'hand'].includes(attr) ? attr : 'bust';
  const shown = (a) => Math.round(combat.eco?.resistanceOf?.(a) ?? combat.p.resistances?.[a] ?? 0);
  const tl = tentacleOf(girl.speciesId) ?? 'heart';
  const by = girl;
  switch (kind) {
    case 'resist':
    case 'big': {
      const before = Math.max(20, shown(part));
      const cut = kind === 'big' ? 30 : 10;
      combat.emit('statSqueeze', { kind: 'resist', attr: part, part, tail: null, before, after: before - cut, by, tier: kind === 'big' ? 'big' : 'small' });
      combat.emit('se', { id: 'statVacuum', gain: 0.8 });
      return `耐性を搾られた（${before} → ${before - cut}）`;
    }
    case 'sink':
      combat.emit('statSqueeze', { kind: 'resist', attr: part, part, tail: null, before: 0, after: -10, by, tier: 'mid' });
      return 'もう搾れない……弱さを注ぎこまれた';
    case 'atk':
      combat.emit('statSqueeze', { kind: 'atk', part, tail: null, before: 1, after: 0.82, by, tier: 'mid' });
      combat.emit('se', { id: 'statVacuum', gain: 0.8 });
      return '攻撃力を搾られた';
    case 'tail': {
      const before = Math.max(20, shown(part));
      combat.emit('statSqueeze', { kind: 'resist', attr: part, part: 'tail', tail: tl, before, after: before - 12, by, tier: 'mid' });
      combat.emit('se', { id: 'statVacuum', gain: 0.8 });
      return 'しっぽで、ちゅうう……';
    }
    case 'batch': {
      const items = Object.keys(combat.p.resistances ?? {}).slice(0, 5).map((a) => { const b = Math.max(20, shown(a)); return { attr: a, before: b, after: b - 6, taken: 6 }; });
      if (!items.length) return '耐性が無い';
      combat.emit('statSqueeze', { kind: 'batch', items, part, tail: null, by, pulses: 3 });
      combat.emit('se', { id: 'statVacuum', gain: 0.8 });
      return `耐性を ${items.length} つ、まとめて`;
    }
    default:
      return '';
  }
}

/** 技の回想に連れてきた冒険者 */
const labAdventurer = (combat) => combat.exp.units.find((u) => u.kind === 'adventurer' && u.fxLabAdv && !u.adv?.companion) ?? null;   // 冒険者は hp ではなく adv.vigor

/** 冒険者を、見せる子のそばに連れてくる（前に連れてきた子は下げる） */
export function fxLabAdventurer(combat, girl) {
  const exp = combat.exp;
  const old = labAdventurer(combat);
  if (old && !old.adv?.absorb) return old;
  if (old) exp.removeUnit(old);
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => [girl.tx + dx, girl.ty + dy]);
  const spot = near.find(([x, y]) => exp.map?.isWalkable?.(x, y) !== false && !exp.units.some((u) => u.hp > 0 && u.tx === x && u.ty === y && u.kind !== 'prop'));
  if (!spot) return null;
  const def = pickAdventurer(ADVENTURERS.filter((a) => !a.companion), combat.B) ?? ADVENTURERS[0];
  const a = exp.spawnAdventurer(def, spot[0], spot[1]);
  if (!a) return null;
  a.fxLabAdv = true;
  a.adv.met = true;
  exp.refresh?.();
  return a;
}

// ================= 状態異常の管理 =================
/** いまかかっているもの（一時状態・技の状態・女の子ごとのたまるもの）。{ id, label, detail, color, group } */
export function fxLabStates(combat) {
  const rows = [];
  const run = combat.save.currentRun;
  const turn = combat.exp?.turnCount ?? 0;
  if (combat.kneadOn?.()) rows.push({ id: 'fx:knead', group: '技', label: `もみほぐし ×${combat.knead.stacks}`, detail: `${combat.knead.turns}ターン・${{ squeeze: 'ぎゅーっ', rub: 'もみもみ', foot: '足裏' }[combat.knead.style] ?? ''}`, color: combat.knead.color });
  if (combat.otamaOn?.()) rows.push({ id: 'fx:otama', group: '技', label: `おたま肥大 ×${run.otama.stacks}`, detail: `${run.otama.turns}ターン`, color: run.otama.color });
  const dose = combat.eastDose?.() ?? 0;
  if (dose > 0) rows.push({ id: 'fx:dose', group: '技', label: `ウェブのおくすり ${dose}`, detail: `次の絶頂でノード +${dose}`, color: '#e060d0' });
  if (combat.fallBoostOn?.()) rows.push({ id: 'fx:fall', group: '技', label: '堕ちるおくすり', detail: `${run.nurseFallUntil - turn + 1}ターン${run.nurseFallSwell ? `・肥大 ×${run.nurseFallSwell}` : ''}`, color: '#c2006b' });
  const ten = combat.tentacleState;
  if (ten) rows.push({ id: 'fx:tentacle', group: '技', label: `触手（${ten.target === 'web' ? 'ウェブ' : 'レベル'}）`, detail: ten.phase === 'windup' ? '狙っている' : `のこり ${ten.left}`, color: ten.color });
  if ((combat.tentacleWeb?.() ?? 0) > 0) rows.push({ id: 'fx:tentWeb', group: '技', label: `触手に吸われたウェブ ${combat.tentacleWeb()}`, detail: '次の絶頂で', color: '#9fe3ff' });
  if (combat.finSuckState) rows.push({ id: 'fx:finSuck', group: '技', label: `必殺ゲージ吸い（${combat.finSuckState.name}）`, detail: `のこり ${combat.finSuckState.left}`, color: combat.finSuckState.color });
  if (combat.ring) rows.push({ id: 'fx:ring', group: '技', label: `指わっか ×${combat.ring.stacks}`, detail: '', color: combat.ring.color });
  if (combat.seal) rows.push({ id: 'fx:seal', group: '技', label: 'おあずけの札', detail: `${combat.sealLeft?.() ?? 0}ターン`, color: combat.seal.color });
  for (const r of combat.academyStatus?.() ?? []) rows.push({ id: `fx:aca:${r.key}`, group: '技', label: r.label, detail: r.detail, color: r.color });   // サキュバス学園の子（2026-12-18）
  for (const r of combat.lagoonStatus?.() ?? []) rows.push({ id: r.id, group: '技', label: r.label, detail: r.detail, color: r.color });   // 水の都の子（2026-12-30）
  if (combat.bellTagOn?.()) rows.push({ id: 'fx:bell', group: '技', label: '鈴の札', detail: `${run.bellTagUntil - turn + 1}ターン`, color: '#ffd36b' });
  if ((run.shrinkUntil ?? -1) >= turn) rows.push({ id: 'fx:shrink', group: '技', label: 'ちっちゃくされた', detail: `${run.shrinkUntil - turn + 1}ターン`, color: '#9fd0ff' });
  if (combat.bound) rows.push({ id: 'fx:bound', group: '技', label: '拘束されている', detail: (combat.bound.binders ?? []).map((b) => b.unit?.name).filter(Boolean).join('・'), color: '#ff4fa3' });
  const extra = combat.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.fxLabMain);
  if (extra.length) rows.push({ id: 'fx:clones', group: '技', label: `分身・呼ばれた子 ×${extra.length}`, detail: '', color: '#ffb3dd' });
  if (run.kickAche) rows.push({ id: 'fx:kickAche', group: '技', label: '金的のじんじん', detail: `あと ${run.kickAche.steps} 歩`, color: run.kickAche.color ?? '#ff6fb5' });
  for (const u of combat.kickReadyUnits?.() ?? []) rows.push({ id: `fx:kick:${u.id}`, group: '技', label: `金的の構え（${u.name}）`, detail: KICK_TYPES[u.kickType]?.name ?? '', color: '#ff6fb5' });
  for (const r of combat.conditions?.entries?.() ?? []) {
    const group = r.id.startsWith('girl:') ? '女の子' : r.id.startsWith('cond:') ? '蓄積' : '状態';
    rows.push({ id: r.id, group, label: r.label, detail: r.detail ?? '', color: r.color });
  }
  return rows;
}

/** ひとつ外す */
export function fxLabRemove(combat, id) {
  const run = combat.save.currentRun;
  if (id === 'fx:knead') return fxLabRun(combat, {}, 'kneadEnd');
  if (id === 'fx:otama') { combat.otamaClear(); return 'おたま肥大をといた'; }
  if (id === 'fx:dose') { combat.doseSpent(); return 'おくすりを消した'; }
  if (id === 'fx:fall') { run.nurseFallUntil = null; run.nurseFallSwell = 0; combat.emit('syringe', { target: 'fall', end: true }); return '堕ちるおくすりを消した'; }
  if (id === 'fx:kickAche') { run.kickAche = null; combat.emit('kickAche', { end: true }); return 'じんじんを消した'; }
  if (id.startsWith('fx:kick:')) {
    const u = combat.exp.units.find((x) => String(x.id) === id.slice(8));
    if (u) combat.kickCancel(u);
    return '構えをやめさせた';
  }
  if (id === 'fx:tentacle') { combat.tentacleEnd('escape'); return '触手を離させた'; }
  if (id === 'fx:tentWeb') { combat.tentacleWebSpent(); return '触手に吸われたウェブを消した'; }
  if (id === 'fx:finSuck') { combat.finSuckEnd(true); return 'くちびるを離させた'; }
  if (id === 'fx:ring') return fxLabRun(combat, {}, 'ringEnd');
  if (id === 'fx:seal') { combat.sealClear('base'); return '札を消した'; }
  if (id.startsWith('fx:aca:')) return combat.acaEnd(id.slice(7), 'floor') ? '消した' : '';   // サキュバス学園の子の、続いている搾り取り
  if (id === 'lagoon:nail') { combat.nailWet = null; return '爪が乾いた'; }
  if (id === 'lagoon:rouge') { combat.rougeMark = null; return '紅の跡を消した'; }
  if (id === 'fx:bell') { run.bellTagUntil = null; combat.emit('bellTag', { on: false }); return '鈴の札を消した'; }
  if (id === 'fx:shrink') { run.shrinkUntil = null; combat.exp.refresh?.(); return 'もとの大きさに戻った'; }
  if (id === 'fx:bound') { if (combat.bound) combat.escapeBound('escape'); return '拘束をといた'; }
  if (id === 'fx:clones') {   // 見せる子だけ残す
    for (const u of combat.exp.units.filter((x) => x.kind === 'enemy' && !x.fxLabMain)) combat.exp.removeUnit(u);
    combat.exp.refresh?.();
    return '分身を消した';
  }
  if (id === 'seal') { run.heroSeal = null; return '封印をといた'; }
  if (id === 'defBreak') { delete combat.conditions.run.defBreak; return '守りくずれを消した'; }
  if (id === 'mockTurns') { combat.conditions.run.mockTurns = 0; return 'なめられを消した'; }
  if (id.startsWith('girl:')) { delete run.girlMeters?.[id.slice(5)]; return '消した'; }
  if (id.startsWith('cond:')) { delete combat.conditions.run.gauges?.[id.slice(5)]; return '消した'; }
  if (STATUSES[id]) {
    combat.conditions.consume(id);
    if (combat.conditions.run.grace) delete combat.conditions.run.grace[id];
    if (id === 'charmed') combat.stunTurns = 0;
    return `${STATUSES[id].name}を外した`;
  }
  return '';
}

/** 一時状態を付ける（解けたあとの猶予も消して、すぐ付くように） */
export function fxLabAddStatus(combat, id, turns, girl = null) {
  if (!STATUSES[id]) return '';
  turns = Math.max(1, Math.min(99, Math.round(Number(turns) || 1)));
  delete combat.conditions.run.grace?.[id];
  combat.conditions.consume(id);   // 付け直し（ターン数を、選んだ数に）
  combat.handleEvents(combat.conditions.addStatus(id, turns), girl, null);
  return combat.conditions.has(id) ? `${STATUSES[id].name}（${turns}ターン）` : `${STATUSES[id].name}は付かなかった（スキル・ウェブで守られている）`;
}

/** ぜんぶ外す（濃さ・我慢はそのまま） */
export function fxLabClearAll(combat) {
  for (const r of fxLabStates(combat)) fxLabRemove(combat, r.id);
  combat.conditions.run.grace = {};
  return 'ぜんぶ外した';
}

/** 一時状態の一覧（付けるときの選択肢） */
export const FX_LAB_STATUSES = Object.entries(STATUSES).map(([id, d]) => ({ id, name: d.name, color: d.color }));

/** 堕ち度を決める（0〜CORRUPTION.max。技の回想：注射で満ちる・肥大するのを見るため。2026-12-18） */
export function fxLabSetFall(combat, level) {
  const now = fallLevelOf(combat.p);
  shiftCorruption(combat.p, Math.max(0, Math.min(CORRUPTION.max, level)) - now);
  combat.emit('persist');
  return `堕ち度を ${fallLevelOf(combat.p)} に`;
}
