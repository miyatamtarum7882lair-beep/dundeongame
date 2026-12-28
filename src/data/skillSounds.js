// File: src/data/skillSounds.js
// 技の「魅了・ドレインの音」の設計図（2026-12-28。docs/se-master.md「技のふし」）。音の中身は core/synth/charm.js、鳴らす所は battle/skillVoice.js
//   前は、1249 の技のうち 1140 が、10 種類の音を使い回していた。女の子の技は、どれも同じに聞こえ、魅了なのか吸われたのかも、音では分からなかった。
//   → いまの音（当たった手ざわり）はそのままに、「その子のふし」を 1 本、上に重ねる。
//     ・ふし（figure・高さ・速さ）は、女の子ごと。同じ子の技は、同じふし → だれの技か、耳で分かる
//     ・音色（voice）は、技ごと。技の名前から決める（鈴の技は鈴、雨の技はしずく、狐の技は神楽鈴……）
//     ・気分（mood）は、技の種類から。魅了・吸い取り・拘束・予告・からかい・術・ふつうの一撃・奥義
//     ・予告では、ふしの前半だけ（問いかけ）。技が来ると、最後まで（答え）。何度か受けると、予告を聞いただけで「あれが来る」と分かる
//   技を足しても、ここに書きたす必要はない（名前と種類から、自動で決まる）。合わないときだけ VOICE_OF・MOOD_OF に書く
import { SKILL_DEFS } from './skills.js';
import { DEFEAT_SKILLS } from './defeatSkills.js';
import { SKILL_STAGES } from './skillStages.js';
import { skillKindOf } from './skillKinds.js';

/** 音色の一覧（core/synth/charm.js の VOICES と同じ名前） */
export const VOICE_IDS = ['heart', 'bell', 'breath', 'water', 'petal', 'mirror', 'coin', 'cloth', 'lullaby', 'whisper', 'school', 'crown', 'holy', 'fox', 'dance', 'magic', 'camera', 'candy', 'needle', 'night', 'chain', 'cat'];

// 技の名前に出てくる言葉 → 音色。上にあるものほど先に見る（「狐の鈴」は、鈴ではなく狐）
const WORDS = [
  ['fox', /狐|きつね|キツネ|稲荷|尻尾|しっぽ|九尾|鳥居|化か/],
  ['cat', /猫|ねこ|ネコ|にゃ|ニャ|肉球|マタタビ|ごろごろ/],
  ['camera', /フラッシュ|撮影|カメラ|写真|チェキ|自撮り|配信|生中継|ピント|レンズ/],
  ['needle', /注射|点滴|診察|診断|処方|投薬|検査|カルテ|聴診|問診|健診|検温|(?<!媚)薬(?!学)|ナース|入院|退院/],
  ['coin', /金貨|コイン|賭|ルーレット|カジノ|値札|競り|落札|お代|会計|貢|チップ|借金|利子|取り立て|帳簿|契約|カード|サイコロ|ジャックポット|宝|盗|スリ|泥棒|ポケット/],
  ['school', /授業|補習|宿題|試験|テスト|黒板|先生|生徒|教室|時間割|居残り|採点|内申|校則|委員|部活|実習|講義|朗読|読み上げ|ホームルーム|文化祭|体操|準備運動|ホイッスル/],
  ['holy', /祈|祝福|天使|聖|懺悔|告解|賛美|神|巫女|お祓い|札|洗礼|赦|羽(?!織)|光輪|清め|花嫁|誓い/],
  ['crown', /女王|玉座|王|姫|お嬢様|令嬢|貴族|謁見|勅命|ひざまず|跪|献上|冠|支配|命令|首席|会長/],
  ['chain', /鎖|鍵|錠|首輪|リード|檻|牢|枷|縛|縄|封印|結界|拘束/],
  ['lullaby', /子守|おやすみ|ねんね|眠|夢(?!中)|ゆりかご|まくら|枕|添い寝|寝かし|よしよし|いい子|甘やか|お昼寝/],
  ['mirror', /鏡|分身|双子|ふたり|二重|幻|まぼろし|蜃気楼|硝子|ガラス|万華|うつし/],
  ['night', /影|闇|月|夜|背後|忍び|忍者|隠|死角|うしろ|暗|淫紋|呪|深淵|悪夢/],
  ['water', /雨|雫|しずく|水|湯|風呂|泡|波|海|プール|ミルク|乳|蜜|とろ|ぬる|オイル|ローション|涙|霧|湿|濡|スライム|触手|噴|紅茶|お茶|スープ|酒|カクテル/],
  ['petal', /花|薔薇|バラ|牡丹|桜|蕾|つぼみ|百合|桃|もも|草|種|蔓|つる|葉(?!書)|庭|果実|実り|香り|香水|アロマ|お香/],
  ['dance', /踊|舞|ダンス|ステップ|ステージ|リズム|くるり|ターン|ポール|腰振|ワルツ|アンコール|ライブ|ショー|パレード|サンバ/],
  ['bell', /鈴|鐘|ベル|チャイム|時計|りん|オルゴール/],
  ['magic', /魔法|(?<!悪)魔(?!物|性)|媚薬|陣|詠唱|術|呪文|錬|大釜|水晶|占|星|オーラ|転送|ワープ|召喚|儀式/],
  ['candy', /飴|キャンディ|チョコ|ケーキ|クッキー|菓子|甘い|デザート|クリーム|マカロン|スイーツ|パフェ|おやつ|グミ/],
  ['whisper', /ささや|囁|耳|ないしょ|内緒|ひそひそ|告白|ことば|言葉|声|ボイス|ねえ|おねだり|お願い|約束/],
  ['cloth', /裾|袖|ヴェール|ベール|マント|スカート|リボン|ニーハイ|ストッキング|タイツ|ニット|手袋|靴下|エプロン|衣|帯|羽織|めく|たくし|脱|絶対領域|カーテン|シーツ|毛布|布/],
  ['breath', /吐息|息|ため息|風|ふーっ|フーッ|あくび|煙/],
  ['heart', /ハート|心|鼓動|どきどき|ドキドキ|恋|愛|ラブ|好き|抱|ぎゅ|ハグ|キス|くちづけ|口づけ|ちゅ/]
];
// 名前に手がかりが無い技：使う部位で
const BY_ATTR = { mouth: ['breath', 'whisper', 'heart'], bust: ['heart', 'candy', 'lullaby'], hip: ['dance', 'candy', 'petal'], foot: ['cloth', 'crown', 'dance'], hand: ['petal', 'magic', 'bell'], all: ['magic', 'night', 'heart'] };

// 手で決めるもの（名前からでは、合わない音色になる技）
export const VOICE_OF = {
  thiefPeek: 'camera', kissStorm: 'heart', maidTrip: 'cloth', sisterUltDoom: 'holy', impOcean: 'breath'
};
export const MOOD_OF = {};

const NAME_DRAIN = /吸|搾|絞|ドレイン|どれいん|飲み|ごくごく|ごっくん|献上|奪|いただ|ちょうだい|貪|平らげ|抜き取|搾乳|すす/;
const KIND_MOOD = {
  attack: 'hit', bind: 'hold', special: 'charm', drain: 'drain', ranged: 'charm', tempt: 'charm', move: 'trick', strike: 'omen',
  field: 'spell', declare: 'omen', barrier: 'spell', domain: 'spell', seal: 'spell', ultimate: 'ult'
};
const NAME_TRICK = /分身|変わり身|すり替え|背後|忍び|先回り|フェイント|だまし|偽|入れ替|かくれんぼ|いたずら|化か|めくら/;

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const skillNameOf = (id) => DEFEAT_SKILLS[id]?.name ?? SKILL_STAGES[id]?.name ?? '';

const cache = new Map();
/**
 * 技の音：{ voice 音色, mood 気分, sucks 吸う技か }
 *   mood：charm 魅了／drain 吸い取り／hold 拘束／omen 予告・宣言／trick からかい・動く／spell 術／hit ふつうの一撃／ult 奥義
 */
export function skillSoundOf(skillId) {
  const hit = cache.get(skillId);
  if (hit) return hit;
  const def = SKILL_DEFS[skillId] ?? {};
  const name = skillNameOf(skillId);
  const kind = skillKindOf(skillId).id;
  const pool = BY_ATTR[def.attr] ?? BY_ATTR.all;
  const voice = VOICE_OF[skillId] ?? WORDS.find(([, re]) => re.test(name))?.[0] ?? pool[hash(skillId) % pool.length];
  let mood = MOOD_OF[skillId] ?? KIND_MOOD[kind] ?? 'charm';
  const sucks = mood === 'drain' || NAME_DRAIN.test(name);
  if (mood === 'charm' && sucks) mood = 'drain';
  else if (mood === 'charm' && NAME_TRICK.test(name)) mood = 'trick';
  const out = { voice, mood, sucks };
  cache.set(skillId, out);
  return out;
}

/**
 * その子のふし：{ fig 形（0〜7。core/synth/charm.js の FIGURES）, reg 高さ（-1 低い・0・1 高い）, pace 速さ（0 ゆっくり〜2 はやい） }
 *   種族の ID から決まる（いつも同じ）
 */
export function girlTuneOf(speciesId) {
  const h = hash(String(speciesId ?? 'girl'));
  return { fig: h % 8, reg: [-1, 0, 0, 1][(h >>> 5) % 4], pace: (h >>> 9) % 3 };
}

// 「予告の音（warning）」を、そのまま当たりの音に使っていた技（212）のうち、ポーズの技は見せる音（charmPose）。同じ手ざわりの音が続かないように、技ごとに振り分ける
//   どれも前からある、特定の場面の合図には使っていない音だけ（合図の音を混ぜると、合図の意味がにごる）
export const HIT_POOLS = {
  hipStroke: ['hipStroke', 'foxBackRub', 'hipStroke'],
  hipBounce: ['hipBounce', 'pafuBounce', 'hipBounce'],
  bustRub: ['bustRub', 'softSink', 'bustRub', 'squeezeHug'],
  pafuDrain: ['pafuDrain', 'bustSqueeze', 'pafuDrain'],
  pamperPat: ['pamperPat', 'stroke', 'handDrain', 'pamperPat'],
  footPress: ['footPress', 'collectStomp', 'footPress', 'dokkan'],
  kissAir: ['kissAir', 'homingHeart', 'kissAir', 'hunterKiss'],
  deepDrainKiss: ['deepDrainKiss', 'vacuumKiss', 'succubusSuck', 'deepDrainKiss']
};
/** 技が当たったときの音（手ざわり）。使い回しの多い音は、技ごとに振り分ける（いつも同じ） */
export function hitSoundOf(skillId, se) {
  const pool = HIT_POOLS[se];
  return pool ? pool[(hash(skillId) >>> 3) % pool.length] : se;
}
