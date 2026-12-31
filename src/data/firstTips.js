// File: src/data/firstTips.js
// はじめての案内（2026-12-28）：はじめて遊ぶ人に、要るときに 1 回だけ出す小さな札
//   仕組みは core/firstTips.js、見た目は ui/firstTipsView.js、いまの様子（s）を作るのは app/firstTips.js。テスト：tools/test-first-tips.mjs
//   where：'base'（拠点）・'run'（冒険）／when(s)：出すとき／done(s)：もうできた（出す前でも、できていれば出さない）／sec：この秒だけ出す
//   stop：時間を止めて、「わかった」を押すまで待つ（読んでいるあいだに損をする場面だけ。ふやさない）／topic：「くわしく」で開く、遊び方の話題（data/guide.js）
//   text：1 つの札に 2 行まで。くわしいことは、遊び方に任せる
import { keyName, keyNote, walkKeys } from './keys.js';
import { MANA } from './balance/mana.js';

const orKey = (action) => { const k = keyName(action); return k && `（キーなら ${k}）`; };

export const FIRST_TIPS = [
  // ---- 拠点 ----
  {
    id: 'gate', where: 'base', topic: 'start', title: 'まずは、冒険へ',
    text: () => ['魔王を倒した勇者は、サキュバスの夢に囚われた。', '右の「夢の門へ」から、ステージを選ぶ。'],
    when: () => true, done: (s) => !s.base
  },
  {
    id: 'web', where: 'base', topic: 'rp', title: '失った力を戻す',
    text: () => ['ちからもどし薬で、レベルとウェブが戻る。', 'すんだら「もう一度」で、同じステージへ。'],
    when: (s) => s.runs > 0 && s.webReady, done: (s) => s.webOpened
  },
  // ---- 冒険 ----
  {
    id: 'walk', where: 'run', topic: 'controls', title: '歩く',
    text: () => [`行きたい場所をクリック（キーなら ${walkKeys()}）。`, '女の子は、あなたが動いたときだけ動く。'],
    when: () => true, done: (s) => s.steps >= 3
  },
  {
    id: 'attack', where: 'run', topic: 'controls', title: '攻撃する',
    text: () => ['となりの子のほうへ、押して、さっと動かして、離す（フリック）。', 'キーなら、その子のほうへ歩く。'],
    when: (s) => s.enemyDist <= 4, done: (s) => s.attacks > 0
  },
  {
    id: 'skill', where: 'run', topic: 'skill', title: 'スキル',
    text: () => [`左上の枠をクリックして、向きを選んで、もう一度クリック${orKey('skill1')}。`, '枠の右下の数だけ魔力を使う。'],
    when: (s) => s.attacks > 1 && s.enemyDist <= 5, done: (s) => s.skills > 0
  },
  {
    id: 'stairs', where: 'run', topic: 'stairs', title: '階段を見つけた',
    text: () => [`上に乗って「階段」を押す${keyNote('interact')}。敵が残っていても進める。`],
    when: (s) => s.stairsSeen, done: (s) => s.floorsDown > 0
  },
  {
    id: 'climax', where: 'run', topic: 'hp', title: '絶頂と魔力',
    text: () => [`絶頂のたびに、最大魔力の ${Math.round(MANA.climaxRate * 100)}% を失う。`, 'Lv1 で経験値も 0 になると負け。'],
    when: (s) => s.climaxes > 0, sec: 14
  },
  {
    id: 'bound', where: 'run', topic: 'bind', stop: true, title: '捕まった',
    text: () => [`クリックを連打すると、抜け出せる${orKey('struggle')}。`, 'チャームポイントをクリックすると、触れてしまう。得はない。'],
    when: (s) => s.boundSec > 0.6 && !s.limit
  },
  {
    id: 'tempt', where: 'run', topic: 'tempt', stop: true, title: '誘われている',
    text: () => ['断るなら、ボタンを押し続ける。', '受け入れるのは、ぜんぶ損。時間切れも損。'],
    when: (s) => s.choice
  },
  {
    id: 'domainSign', where: 'run', topic: 'domain', title: '蜜室の予告',
    text: () => ['光るマスが、その子の場所に変わる。', 'この番のうちに叩けば、止まる。'],
    when: (s) => s.domainSign && !s.inDomain, done: (s) => s.inDomain, sec: 14
  },
  {
    id: 'domain', where: 'run', topic: 'domain', title: 'その子の蜜室',
    text: () => ['中では、その子がずっと強い。外へ逃げてもいい。', 'その子を倒すか、技で外へ押し出すと、消える。'],
    when: (s) => s.inDomain, sec: 16
  },
  {
    id: 'limit', where: 'run', topic: 'limit', stop: true, title: '我慢の限界',
    text: () => ['左下の管の縁が限界ゲージ。100 で絶頂する。', '攻撃できない。1 歩に 2 ターンかかる。'],
    when: (s) => s.limitSec > 0.8
  }
];
