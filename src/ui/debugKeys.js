// File: src/ui/debugKeys.js
// デバッグキー（F3 で表示中だけ有効。2026-11-27 に main.js から切り出した）：効果音を順に鳴らす・技を順に試す・ログの見本・セーブ など
import { SE_TABLE } from '../data/seTable.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS as SKILL_DEFS_DEBUG } from '../data/skills.js';
import { saveNow, scheduleSave } from '../core/storage.js';
import { recordEncounter, recordDefeat } from '../battle/learning.js';

export function createDebugKeys({ B, save, combat, exploration, floatLog, audio, timeMode, eventState, clock, announceLearning }) {
  // ---- デバッグキー（F3 で表示中だけ有効）----
  const SAMPLE_LOGS = [
    ['enemyLevelUp', { name: '小悪魔ちゃん', level: 7, gain: 3 }],
    ['skillLearn', { name: '小悪魔ちゃん', source: '僧侶', skill: '桃色の吐息' }],
    ['loseHabitUp', { name: '小悪魔ちゃん', stage: 3 }],
    ['resistDown', { attr: '口', from: -6, to: -11 }],
    ['erosionUp', { gain: 20, value: 55 }],
    ['drainPulse', { victim: '主人公', amount: 6, dir: '右', name: '小悪魔ちゃん', attr: '口' }],
    ['uniteJoin', { name: '小悪魔ちゃん' }],
    ['allyRun', { ally: '僧侶' }],
    ['allyCaptured', { ally: '僧侶' }]
  ];
  const SE_IDS = Object.keys(SE_TABLE);
  let seIndex = 0;

  // 演出確認：いちばん近い敵が、通常技 → 拘束 → 特殊技 → 上位技を順に使う
  let debugSkillIndex = 0;
  function debugCastNextSkill() {
    const hero = exploration.hero;
    const enemies = exploration.units.filter((u) => u.kind === 'enemy');
    if (!enemies.length || combat.bound || combat.choice || combat.director.busy() || combat.stage.busy()) return;
    const dist = (u) => Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty));
    const e = enemies.sort((a, b) => dist(a) - dist(b))[0];
    const def = ENEMIES_BY_ID[e.speciesId];
    const list = [def.normalSkill, ...def.bindSkills, ...def.skills, def.advancedSkill].filter(Boolean);
    const skillId = list[debugSkillIndex % list.length];
    debugSkillIndex += 1;
    e.choiceCooldown = 0;
    floatLog.push({ text: `演出確認: ${e.name}「${combat.skillLabel(skillId, e)}」`, color: 'cyan', mark: '◇' });
    if (SKILL_DEFS_DEBUG[skillId]?.category === 'bind') {
      if (dist(e) > 1) {
        floatLog.push({ text: '拘束技は隣接している敵だけ確認できます', color: 'orange', mark: '!' });
        return;
      }
      combat.startBound(e, skillId);
    } else {
      combat.useSkill(e, skillId, {});
    }
  }


  function runDebugKey(code) {
    switch (code) {
      case 'Digit1':   // ログの種類を一通り流す（1秒3行の制限を確認）
        for (const [kind, params] of SAMPLE_LOGS) floatLog.pushKind(kind, params);
        break;
      case 'Digit2':   // SEを順番に鳴らす
        audio.playSE(SE_IDS[seIndex]);
        floatLog.push({ text: `SE: ${SE_IDS[seIndex]}（${audio.state}）`, color: 'cyan', mark: '◇' });
        seIndex = (seIndex + 1) % SE_IDS.length;
        break;
      case 'Digit3':   // BOUND の入退場
        if (timeMode.mode === 'BOUND') timeMode.leave();
        else timeMode.enterBound();
        break;
      case 'Digit4':   // DECISION（8秒。時間切れで最悪の選択肢を自動実行する想定）
        timeMode.enterDecision({
          onTimeout: () => floatLog.push({
            text: '時間切れ：最も不利な選択肢を自動実行', color: 'red', mark: '■', importance: 'major'
          })
        });
        break;
      case 'Digit5':   // 大イベントのロック
        if (eventState.state === 'NONE') eventState.request('CHARM_EVENT', 'debug', clock.time);
        else eventState.release('debug', clock.time);
        break;
      case 'Digit6':   // 絶頂（大イベント中なら、終了後に移る）
        if (eventState.state === 'HERO_CLIMAX') eventState.release('climax', clock.time);
        else eventState.request('HERO_CLIMAX', 'climax', clock.time);
        break;
      case 'Digit7':   // 同じ行を連続で流す（×N にまとまる）
        for (let i = 0; i < 5; i++) floatLog.pushKind('uniteJoin', { name: '小悪魔ちゃん' });
        break;
      case 'Digit8':   // セーブ（リロードして残るか確認）
        floatLog.push({ text: saveNow(save) ? 'セーブしました' : 'セーブに失敗しました', color: 'white', mark: '◇' });
        break;
      case 'Digit0':   // 近くの敵に、技を順番に使わせる（演出の確認用）
        debugCastNextSkill();
        break;
      case 'Digit9': { // 敗北を1回記録（技の記憶とカモ度）
        recordEncounter(save.persistent, 'kissDevil', save.persistent.runCount);
        const events = recordDefeat(save.persistent, {
          causeRaceId: 'kissDevil',
          skillId: 'kissHug',
          defeatType: 'beatenDown',
          presentRaceIds: ['kissDevil', 'thiefChan'],
          run: save.persistent.runCount,
          floor: save.currentRun.floor
        }, B);
        announceLearning(events);
        scheduleSave(save);
        break;
      }
      default:
        break;
    }
  }

  return { debugCastNextSkill, runDebugKey };
}
