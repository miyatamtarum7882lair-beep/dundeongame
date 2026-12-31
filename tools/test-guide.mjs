// 遊び方（src/data/guide.js）：本文が、いまのゲームと食い違っていないか・魔法使いちゃんの口調
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { GUIDE_GROUPS, guideTopics, mageLine } from '../src/data/guide.js';
import { FIRST_TIPS } from '../src/data/firstTips.js';
import { CORRUPTION } from '../src/data/corruption.js';
import { CASTLE_CAST_CFG } from '../src/data/castleCast.js';
import { DEFAULT_KEY_BINDINGS } from '../src/data/saveSchema.js';
import { setKeyNames } from '../src/data/keys.js';
import { mageTopics } from '../src/ui/companionView.js';

const topics = guideTopics(B);
const all = topics.flatMap((t) => [t.q, ...t.a]).join('\n');
const of = (id) => topics.find((t) => t.id === id).a.join('\n');

// 1. 形：話題の id は重ならない・組は決まったものだけ・どの組にも話題がある・1 つの話題は 6 行まで・文は「。」で終わる
assert.equal(new Set(topics.map((t) => t.id)).size, topics.length);
const groups = GUIDE_GROUPS.map(([id]) => id);
for (const g of groups) assert.ok(topics.some((t) => t.group === g), `${g} に話題が無い`);
for (const t of topics) {
  assert.ok(groups.includes(t.group), t.id);
  assert.ok(t.a.length >= 2 && t.a.length <= 6, `${t.id}：${t.a.length} 行`);
  for (const l of t.a) {
    assert.match(l, /。$/, `${t.id}：${l}`);
    assert.ok(l.length <= 80, `長すぎる（${l.length} 字）：${l}`);   // 2026-12-29：長いと読まれない
  }
}
// 2. もう無い物・使わない呼び名が残っていない（docs/ui-rules.md の名前の表）
for (const word of ['寄り道', 'にゃ', '案内猫', '買い戻', '負け癖', '蓄積デバフ', '技能', 'スキルウェブ', '雪辱の祭壇', 'MP', 'EXP', 'undefined', 'NaN', '（なし）']) assert.ok(!all.includes(word), `「${word}」が残っている`);
// 3. 数値は、いまの balance のまま
assert.ok(of('skill').includes(`${B.runSkills.everyKills} 体`));
assert.ok(of('fall').includes(CORRUPTION.names.at(-1)) && of('fall').includes(`+${Math.round(B.fall.drainPerLevel * 100)}%`));
assert.ok(of('heights').includes(`${B.mansionHeight.highSee} マス遠くまで`));
assert.ok(of('merchant').includes(`${Math.round(B.merchant.restore.share * 100)}%`));
assert.ok(of('stairs').includes('桃色の地下迷宮・甘い香りの草原・淫魔の繁華街・夢見の屋敷では、次の階のマップを 2 つから'), of('stairs'));
assert.ok(of('elite').includes('東洋の町とサキュバス学園では、どの階にも 4 人まで'), of('elite'));
assert.ok(of('elite').includes(`ウェブの育った順に、${CASTLE_CAST_CFG.called} 人が来る`), of('elite'));
assert.ok(of('summon').includes('3 回に 1 回くらい') && of('summon').includes(`${B.summon.circleTurns} ターン後`) && of('summon').includes(`${B.summon.maxPerRun} 人まで`), of('summon'));
assert.ok(of('boss').includes('甘い香りの草原・淫魔の繁華街・夢見の屋敷・サキュバス学園・淫魔城の最後の階') && of('boss').includes(`${B.bossFloor.wakeRange} マス`) && B.bossFloor.rest, of('boss'));
assert.equal(B.expDensity.floorKeep, 1, '「階段を降りても、薄まらない」と書いてある。変えたら、本文も直す');
assert.ok(of('keys').includes('吸われる経験値も、半分になる') === (B.battle.guardMul === 0.5) && of('keys').includes(`防御力が +${B.defense.guard}`));
assert.ok(of('defense').includes(`防御力が ${B.defense.break.per} 下がる（${B.defense.break.max} つまで`) && of('defense').includes(`${B.defense.break.turns} ターンごと`), of('defense'));
// 4. キーは、いまの割り当てで書く
assert.ok(of('keys').includes('↑←↓→ か WASD'));
setKeyNames({ ...DEFAULT_KEY_BINDINGS, menu: ['KeyP'], up: ['ArrowUp'], guard: [] });
{
  const k = guideTopics(B).find((t) => t.id === 'keys').a.join('\n');
  assert.ok(k.includes('ステータスは P') && k.includes('歩く：↑←↓→。') && k.includes('ガード：（キーなし）'), k);
}
setKeyNames(DEFAULT_KEY_BINDINGS);
// 5. 案内の「くわしく」は、ある話題へ
for (const t of FIRST_TIPS) assert.ok(topics.some((x) => x.id === t.topic), `${t.id} → ${t.topic}`);
// 6. 魔法使いちゃんの口調：文の終わりだけ変える。話題は同じ
assert.equal(mageLine('歩く。'), '歩くわ。');
assert.equal(mageLine('もう一度クリック。右クリックで取り消せる。'), 'もう一度クリックよ。右クリックで取り消せるわ。');
assert.equal(mageLine('ゲームだ。'), 'ゲームよ。');
assert.equal(mageLine('待つ（階段の上なら、上り下り）。'), '待つわ（階段の上なら、上り下り）。');
assert.equal(mageLine('スキルが 2 つ。'), 'スキルが 2 つよ。');
const mage = mageTopics(B);
assert.deepEqual(mage.map((t) => t.id), topics.map((t) => t.id));
assert.ok(mage.every((t) => t.a.every((l) => /[わよねのい]。$|[）]。$|？$/.test(l))), '口調の変わっていない行がある');
console.log(`test-guide: ok（${topics.length} 話題）`);
