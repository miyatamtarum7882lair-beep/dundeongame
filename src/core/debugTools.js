// File: src/core/debugTools.js
// デバッグ用の操作。設定部屋のパネルは、DEBUG_ACTIONS から自動で作る。
import { clamp } from './util.js';
import { ENEMIES, ENEMIES_BY_ID } from '../data/enemies.js';
import { ensureCodexEntry } from '../battle/learning.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { SKILL_TREES, BRANCH_IDS } from '../data/skillTrees.js';
import { treeState } from '../battle/skillTree.js';

const sign = (n) => (n >= 0 ? `+${n}` : String(n));

function unlockEntry(persistent, def) {
  const entry = ensureCodexEntry(persistent, def.id);
  entry.seen = true;
  entry.encounters = Math.max(1, entry.encounters);
  entry.firstSeenRun ??= persistent.runCount;
  entry.seenSkills = [...def.skills];
}

// group: 'run' | 'player' | 'race' | 'all' / needsRace: 敵を選んでいるときだけ使える
// input: 数値欄の設定（def は既定値を返す関数）。無ければボタンだけ
export const DEBUG_ACTIONS = [
  {
    id: 'addGold', group: 'run', label: '所持金を増やす',
    input: { label: '金額', def: (B) => B.debug.goldDefault, min: -999999, max: 999999 },
    run(save, B, { value }) {
      const run = save.currentRun;
      run.gold = Math.max(0, run.gold + value);
      return `所持金 ${sign(value)} → ${run.gold}G`;
    }
  },
  {
    id: 'heroLevel', group: 'run', label: '主人公のレベルを上下',
    input: { label: 'Lv', def: () => 1, min: -98, max: 98 },
    run(save, B, { value }) {
      const hero = save.currentRun.hero;
      const level = Number.isFinite(hero.level) ? hero.level : 20;
      hero.level = clamp(level + value, 1, B.debug.heroLevelMax);
      hero.exp = 0;
      return `主人公のレベル ${sign(value)} → Lv${hero.level}`;
    }
  },
  {
    id: 'healAll', group: 'run', label: '全員を全回復（仲間も復帰）',
    run(save, B) {
      const run = save.currentRun;
      run.hero.hp = run.hero.maxHp;
      run.hero.mp = run.hero.maxMp;
      for (const ally of Object.values(run.allies)) {
        ally.status = 'ACTIVE';
        ally.hp = B.ally.hp;
        ally.mp = B.ally.mp;
        ally.charmGauge = 0;
      }
      run.pendingRescue = [];
      return '主人公と仲間を全回復した';
    }
  },
  {
    id: 'setErosion', group: 'run', label: '浸食ゲージを設定',
    input: { label: '値', def: () => 0, min: 0, max: 100 },
    run(save, B, { value }) {
      save.currentRun.erosion = clamp(value, 0, B.erosion.limit);
      return `浸食ゲージを ${save.currentRun.erosion} にした`;
    }
  },
  {
    id: 'addRp', group: 'player', label: '雪辱ポイントを増やす',
    input: { label: 'pt', def: (B) => B.debug.rpDefault, min: -99999, max: 99999 },
    run(save, B, { value }) {
      const p = save.persistent;
      p.rp = Math.max(0, p.rp + value);
      return `雪辱ポイント ${sign(value)} → ${p.rp}`;
    }
  },
  {
    id: 'addCureItems', group: 'player', label: '浄めの雫を増やす',
    input: { label: '各個数', def: () => 3, min: -99, max: 99 },
    run(save, B, { value }) {
      const c = save.persistent.consumables;
      c.purifyingDrop = Math.max(0, (c.purifyingDrop ?? 0) + value);
      return `浄めの雫 ${c.purifyingDrop}個`;
    }
  },
  {
    id: 'setResistAll', group: 'player', label: '耐性4属性を一括設定',
    input: { label: '値', def: () => 0, min: -999, max: 100 },
    run(save, B, { value }) {
      const r = save.persistent.resistances;
      for (const key of Object.keys(r)) r[key] = value;
      return `耐性（口・胸・尻・足）をすべて ${value} にした`;
    }
  },
  {
    id: 'clearHabits', group: 'player', label: '癖を全消去（負け癖・堕ち癖など）',
    run(save) {
      const d = save.persistent.debuffs;
      save.persistent.weak = {};
      return '癖をすべて消した';
    }
  },
  {
    id: 'unlockCodex', group: 'race', needsRace: true, label: 'この敵を図鑑に登録',
    run(save, B, { raceId }) {
      const def = ENEMIES_BY_ID[raceId];
      unlockEntry(save.persistent, def);
      return `${def.name} を図鑑に登録した`;
    }
  },
  {
    id: 'setMarkScore', group: 'race', needsRace: true, label: 'この敵のカモ度を設定',
    input: { label: '値', def: () => 100, min: 0, max: 100 },
    run(save, B, { value, raceId }) {
      save.persistent.learning.markScore[raceId] = clamp(value, 0, B.learning.markMax);
      return `${ENEMIES_BY_ID[raceId].name} のカモ度を ${save.persistent.learning.markScore[raceId]} にした`;
    }
  },
  {
    id: 'forgetSkill', group: 'race', needsRace: true, label: 'この敵の「覚えている技」を消す',
    run(save, B, { raceId }) {
      delete save.persistent.learning.lastDefeatSkill[raceId];
      return `${ENEMIES_BY_ID[raceId].name} の記憶を消した`;
    }
  },
  {
    id: 'setLoseHabit', group: 'race', needsRace: true, label: 'この敵の部位への弱さ（%）',
    input: { label: '%', def: () => 21, min: 0, max: 999 },
    run(save, B, { value, raceId }) {
      const pct = clamp(value, 0, 999);
      save.persistent.weak ??= {};
      for (const a of charmAttrsOf(raceId)) save.persistent.weak[a] = pct;
      return `${ENEMIES_BY_ID[raceId].name} の部位への弱さを ${pct}% にした`;
    }
  },
  {
    id: 'setHabits', group: 'player', label: '癖の段数を一括設定（堕ち・感触・妥協・カモ化）',
    input: { label: '段', def: () => 3, min: 0, max: 8 },
    run(save, B, { value }) {
      save.persistent.weak = Object.fromEntries(Object.keys(save.persistent.weak ?? {}).map((k) => [k, value * B.weakness.step]));
      return `癖を ${value} 段にした（上限の範囲内）`;
    }
  },
  {
    // 2026-12-04：スキルウェブ（persistent.skillTrees）と、ウェブの中央「魔性の力」の記録（webTrophies）を消す。いま階にいる子は、次に出てきたときから
    id: 'clearGirlWeb', group: 'race', needsRace: true, label: 'この敵のウェブを消す',
    run(save, B, { raceId }) {
      const p = save.persistent;
      delete p.skillTrees?.[raceId];
      delete p.webTrophies?.[raceId];
      delete p.domainPlans?.[raceId];
      return `${ENEMIES_BY_ID[raceId].name} のウェブを消した（いまの階にいる子は、次に出てきたときから）`;
    }
  },
  {
    id: 'clearGirlWebsAll', group: 'all', label: '女の子のウェブを全て消す',
    run(save) {
      const p = save.persistent;
      const n = Object.keys(p.skillTrees ?? {}).length;
      p.skillTrees = {};
      p.webTrophies = {};
      p.domainPlans = {};
      return `女の子のウェブを全て消した（${n} 人分。いまの階にいる子は、次に出てきたときから）`;
    }
  },
  {
    // 2026-12-06：スキルウェブのある子を全員、魔性に（3 つのゾーン・ブリッジ・外周まで、1 周目を開ききる。中央の「魔性の力」も使う）
    id: 'perfectGirlsAll', group: 'all', label: '全ての女の子を魔性にする',
    run(save, B) {
      const p = save.persistent;
      const full = B.skillTree.stageNeed.reduce((a, b) => a + b, 0);
      let n = 0;
      for (const id of Object.keys(SKILL_TREES)) {
        if (!ENEMIES_BY_ID[id]) continue;
        const st = treeState(p, id);
        for (const b of BRANCH_IDS) st.pts[b] = Math.max(st.pts[b] ?? 0, full);
        st.complete = true;
        n += 1;
      }
      return `全ての女の子を魔性にした（${n} 人。いまの階にいる子は、次に出てきたときから）`;
    }
  },
  {
    // 2026-12-04：仲間が、さらわれて戻らなかったことにする（拠点の空いた場所・堕ちた仲間・立ち姿の一枚絵を確かめる）。拠点に戻ると反映
    id: 'fallCompanions', group: 'all', label: '仲間を全員、堕ちたことにする',
    run(save) {
      const p = save.persistent;
      p.companions ??= {};
      for (const id of ['priest', 'mage', 'monk']) {
        const st = (p.companions[id] ??= { join: false, lost: false });
        Object.assign(st, { lost: true, join: false, fallen: true, lastWords: st.lastWords ?? '……ゆうしゃ、さま……たすけ……っ', lostBy: st.lostBy ?? '女の子' });
      }
      return '仲間を全員、堕ちたことにした（拠点に戻ると、空いた場所・堕ちた子の立ち姿が出る。冒険の 2 階から、堕ちた子が出てくる）';
    }
  },
  {
    id: 'restoreCompanions', group: 'all', label: '仲間を全員、拠点に戻す（穢れも消す）',
    run(save) {
      const p = save.persistent;
      p.companions ??= {};
      for (const id of ['priest', 'mage', 'monk']) p.companions[id] = { join: false, lost: false, kegare: 0 };
      return '仲間を全員、拠点に戻した（穢れ 0。拠点に戻ると反映）';
    }
  },
  {
    id: 'unlockCodexAll', group: 'all', label: '図鑑に全敵を登録',
    run(save) {
      for (const def of ENEMIES) unlockEntry(save.persistent, def);
      return `図鑑に ${ENEMIES.length} 種を登録した`;
    }
  }
];

// 戻り値: { ok, message }。呼び出し側で、ログに流して scheduleSave(save) を呼ぶ
export function runDebugAction(actionId, save, B, { value = null, raceId = null } = {}) {
  const action = DEBUG_ACTIONS.find((a) => a.id === actionId);
  if (!action) return { ok: false, message: `未定義のデバッグ操作です: ${actionId}` };
  if (action.needsRace && !ENEMIES_BY_ID[raceId]) {
    return { ok: false, message: '敵を選んでから押してください' };
  }

  let v = value === null || value === '' ? Number.NaN : Number(value);
  if (action.input) {
    if (!Number.isFinite(v)) v = action.input.def(B);
    v = Math.round(clamp(v, action.input.min, action.input.max));
  }
  try {
    return { ok: true, message: action.run(save, B, { value: v, raceId }) };
  } catch (error) {
    console.error(error);
    return { ok: false, message: `失敗しました: ${error.message}` };
  }
}
