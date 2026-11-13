// File: src/ui/gameMenu.js
// メニュー（M キー / タイトル）。タブ：ステータス・図鑑・回想部屋・設定。
//   ステータス … レベル、属性ごとの耐性、永続デバフ、記録
//   図鑑       … 出会った敵の一枚絵・チャームポイント・技（進化・上位技・その技で負けた回数）・負け癖・絆。デバッグ操作も兼ねる
//   回想部屋   … 負けた技の回想（再現）と、敵を選んでの模擬戦（結果は保存されない）。デバッグ操作
//   設定       … 音量（全体・BGM・効果音）など
import { ENEMIES, ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { CONDITIONS, STATUSES, PERMANENT_STAGE_NAMES, STAGE5_NAMES, STAGE5_EFFECT } from '../data/conditioning.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { themeOf } from '../data/enemyThemes.js';
import { collectDebuffs } from './debuffPanel.js';
import { isEvolved, hasLearned, evoState } from '../battle/skillEvolution.js';
import { getMarkScore, markTier, MARK_TIER_NAMES } from '../battle/learning.js';
import { DEBUG_ACTIONS } from '../core/debugTools.js';
import { uniteNameOf, rubAttrsOf } from '../battle/pairBond.js';
import { ITEMS, SLOTS, SLOT_NAMES, BASE_UPGRADES, upgradeDesc } from '../data/shopCatalog.js';
import { ensureEconomy } from '../battle/economy.js';
import { memoryLines } from '../battle/enemyMemory.js';
import { buildInventoryDebug } from './inventoryDebug.js';
import { PERKS, perkText } from '../battle/enemyPerks.js';
import { buildSoftnessList, softHearts } from '../battle/softness.js';
import { softHeartsEl } from './softHearts.js';
import { FALL_BLESSINGS, FALL_EXCHANGE, exchangeText, doExchange, fallLevel, fallRpMul, fallCosts } from '../data/fallBlessings.js';
import { CORRUPTION, corruptionState, corruptionBreakdown } from '../data/corruption.js';
import { comboRateFor, comboMaxFor, touchChanceAdd, expGainMul, drainTakenMul, densityGainMul, resistBonus, killHealRate, magicOf, weaponLabel, attackBreakdown, heroWeapon, weaponRange, staffMpCost, relicEff, floorHpMul } from '../battle/heroBonus.js';
import { WEAPON_INFO } from '../data/weapons.js';
import { RELICS, relicsOf } from '../data/relics.js';
import { stageDungeon } from '../data/stages.js';
import { RUN_SKILLS, runSkillDesc } from '../data/runSkills.js';
import { stageOf } from '../data/stages.js';
import { expNeeded } from '../battle/damage.js';
import { PINK, el, button, card, rowGrid, bar, fitPanel, uiScaleOf, UI_SCALES, UI_SCALE_NAMES } from './uiKit.js';
import { raceLevelOf, RACE_LEVEL_MAX, raceDrainMul, perkMaxLevel, raceSlotCount } from '../battle/enemyPerks.js';

const ATTR_ORDER = ['mouth', 'bust', 'hand', 'hip', 'foot'];

function skillName(id) {
  return DEFEAT_SKILLS[id]?.name ?? id;
}

// 技の進化条件（図鑑）。進み具合も添える
function evolveConditionLines(p, B, raceId, sid, kind) {
  const def = SKILL_DEFS[sid] ?? {};
  const st = p.skillEvolution?.[raceId]?.[sid] ?? {};
  const prog = (need) => `（${Math.min(st.progress ?? 0, need)} / ${need}）`;
  const lines = [];
  if (kind === '上位') {
    const from = def.advancedFrom;
    lines.push(from ? `習得：「${skillName(from)}」で絶頂させられると、永続で覚える` : '習得：永続では覚えない');
    lines.push(`または：1体に経験値を ${B.enemy.specialUnlockDrain} 吸われると、その子だけが使ってくる（その場限り）`);
    return lines;
  }
  const rule = def.evolve;
  const need = rule?.need ?? 1;
  const condName = CONDITIONS[def.cond?.id]?.name ?? STATUSES[def.cond?.id]?.name ?? '蓄積デバフ';
  const text = {
    debuff_max: () => `この技で「${condName}」を最大まで溜められる`,
    finish: () => `この拘束技で絶頂させられる${prog(need)}`,
    repeated_use: () => `この技を ${need} 回受ける${prog(need)}`,
    choice_count: () => `この技の誘惑を受け入れる・力比べに負ける${prog(need)}`,
    exp_absorbed: () => `この技で経験値を ${need} 吸われる${prog(need)}`,
    mp_zero: () => `この技で MP を 0 にされる${prog(need)}`
  }[rule?.type];
  lines.push(text ? `進化：${text()}` : '進化：この技は進化しない');
  if (ENEMIES_BY_ID[raceId]?.choiceSkill === sid || st.manual || st.timeout) {
    const T = B.temptation;
    lines.push(`または：誘惑を自分から受け入れる（${Math.min(st.manual ?? 0, T.evolveManualAccept)} / ${T.evolveManualAccept}）、時間切れで受け入れる（${Math.min(st.timeout ?? 0, T.evolveTimeoutAccept)} / ${T.evolveTimeoutAccept}）`);
  }
  return lines;
}

/**
 * @param {object} o
 * @param {object} o.save
 * @param {object} o.B
 * @param {string} [o.tab]
 * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
 * @param {(volume: object) => void} o.onVolume
 * @param {() => void} o.onSettings 設定を変えた（保存など）
 * @param {(sec: string) => void} [o.onTestSe]
 * @param {(spec: object) => void} o.startRecollection 模擬戦・回想を始める
 * @param {() => boolean} o.inSandbox
 * @param {() => void} o.endRecollection
 * @param {(actionId: string, opts: object) => {ok:boolean, message:string}} o.runDebug
 * @param {() => void} [o.openDebugSettings]
 * @param {() => void} o.onClose
 */
export function openGameMenu(o) {
  const { save, B } = o;
  const p = ensureEconomy(save.persistent);
  let tab = o.tab ?? 'status';
  let showAll = false;         // 図鑑：未遭遇も表示（デバッグ）
  let debugBagOpen = false;    // 持ち物：デバッグ欄を開いているか
  let selected = ENEMIES[0].id;

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '950', display: 'grid', placeItems: 'center',
    background: 'radial-gradient(ellipse at center, rgba(46,25,55,.9), rgba(6,5,12,.96))', color: '#fff',
    fontFamily: B.ui.fontFamily
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column',
    background: 'rgba(18,13,27,.94)', border: '1px solid #9d668d', borderRadius: '14px', boxShadow: '0 18px 60px rgba(0,0,0,.6)',
    overflow: 'hidden'
  });
  const tabs = el('div', '', { display: 'flex', gap: '6px', padding: '10px 12px', borderBottom: '1px solid #59435e', flexWrap: 'wrap', alignItems: 'center' });
  const body = el('div', '', { flex: '1', overflow: 'auto', padding: '14px 16px' });
  panel.append(tabs, body);
  root.append(panel);
  // 表示の大きさ（設定）に合わせて、パネルを丸ごと拡大する
  const fit = () => fitPanel(panel, { scale: uiScaleOf(save), w: 1040, h: 720 });
  fit();

  const TABS = [['status', 'ステータス'], ['bag', '持ち物'], ['codex', '図鑑'], ['recollection', '回想部屋'], ['base', '拠点'], ['settings', '設定']];
  function renderTabs() {
    tabs.replaceChildren();
    for (const [id, label] of TABS) {
      const active = id === tab;
      const b = button(label, () => { tab = id; render(); }, { primary: active });
      tabs.append(b);
    }
    tabs.append(el('div', '', { flex: '1' }));
    if (o.inSandbox()) tabs.append(button('回想を終える', () => { close(); o.endRecollection(); }, { color: PINK }));
    else if (o.retreat) {
      // 拠点へ戻る：押すと確認に変わり、もう一度押すと戻る
      const rb = button('拠点へ戻る', () => {
        if (!rb.dataset.armed) {
          rb.dataset.armed = '1';
          rb.textContent = '本当に戻る？（もう一度）';
          rb.style.borderColor = PINK;
          return;
        }
        close();
        o.retreat();
      });
      tabs.append(rb);
    }
    tabs.append(button('閉じる（Esc / M）', close));
  }

  function render() {
    renderTabs();
    body.replaceChildren();
    if (tab === 'status') renderStatus();
    else if (tab === 'codex') renderCodex();
    else if (tab === 'recollection') renderRecollection();
    else if (tab === 'bag') renderBag();
    else if (tab === 'base') renderBase();
    else renderSettings();
  }

  // ---- ステータス ----
  function renderStatus() {
    const hs = save.currentRun.hero;
    const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '12px' });
    body.append(cols);
    const run = save.currentRun;
    const hero = card('主人公');
    const row = rowGrid(hero);
    const pc = (v) => `${Math.round(v * 100)}%`;
    row('レベル', `Lv${hs.level}`);
    row('経験値', `${hs.exp} / ${expNeeded(hs.level, B)}（次のレベルまで ${Math.max(0, expNeeded(hs.level, B) - hs.exp)}）`);
    row('HP', `${hs.hp} / ${hs.maxHp}（絶頂のときだけ減る）`);
    row('MP', `${hs.mp} / ${hs.maxMp}${hs.tempMaxMp ? `（この冒険だけ +${hs.tempMaxMp}）` : ''}`);
    row('経験値の濃さ', `${Math.round(run.expDensity ?? 0)}（絶頂で吸われる経験値 ×${(o.densityExpMul ? o.densityExpMul() : 1).toFixed(2)}）`, '#ff9fd0');
    row('武器', weaponLabel(save, B));
    row('ステージ', `ステージ${stageOf(run.stageId).no} ${stageOf(run.stageId).name}　${run.floor}階`);
    row('倒した敵', `${run.kills ?? 0} 体（${B.runSkills.everyKills} 体ごとに技能を選べる）`);
    row('所持金', `${run.gold} G`, '#ffd36b');
    row('雪辱ポイント', `${p.rp ?? 0}`, '#9fe3ff');
    cols.append(hero);

    // 攻撃力：1 回の攻撃で入る量（この rollMin〜100%）。敵の HP は 100 ×（1 + 増え幅 ×（階 − 1））
    const wid = heroWeapon(save);
    const winfo = WEAPON_INFO[wid];
    const bd = attackBreakdown(save, B);
    const gearMul = o.attackMul ? o.attackMul() : 1;
    const dcfg = stageDungeon(B, run.stageId);
    const enemyHp = Math.round(B.enemy.hpBase * floorHpMul(dcfg, run.floor));
    const atk = card(`攻撃（${weaponLabel(save, B)}）`);
    atk.append(el('div', `1 回の攻撃で、攻撃力の ${pc(B.weapons.rollMin)}〜100% が入る（レベル差は関係ない）。この階の敵の HP は ${enemyHp}（1 階ごとに +${pc(dcfg.hpPerFloor ?? 0.2)}）。敵の頭上の「あと◯発」が、倒すまでの目安`, { fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' }));
    const arow = rowGrid(atk);
    const total = bd.total * gearMul;
    const parts = [`武器 ${bd.base}`];
    if (bd.plus) parts.push(`砥石 +${bd.plus}`);
    let formula = parts.join(' ');
    if (bd.skill !== 1) formula += ` × 技能 ${bd.skill.toFixed(2)}`;
    if (bd.relic !== 1) formula += ` × 装身具 ${bd.relic.toFixed(2)}`;
    if (gearMul !== 1) formula += ` × 装備 ${gearMul.toFixed(2)}`;
    arow('攻撃力', `${Math.round(total)}（${formula}）`, '#ffe066');
    arow('この階の敵を倒すまで', `約 ${Math.max(1, Math.ceil(enemyHp / (total * (1 + B.weapons.rollMin) / 2)))} 発（硬い子・エリートは、もっと）`);
    arow('届く範囲', winfo.reach);
    arow('特徴', winfo.trait);
    if (wid === 'bow' || wid === 'staff') arow('射程', `${weaponRange(save, B)} マス`);
    if (wid === 'staff') arow('1 発の MP', `${staffMpCost(save, B)}`);
    arow('連撃率', `${pc(comboRateFor(save, B))}（続けて最大 ${comboMaxFor(save, B)} 回）`);
    if (wid === 'fist') arow('触れてしまう確率', `${pc(Math.max(0, B.weapons.fist.touchChance + touchChanceAdd(save, B)))}（敵の柔らかさで、さらに上がる。触れるとダメージ無し。連撃は止まらない）`);
    const rel = relicEff(save);
    if (rel.touchAny > 0) arow('触れてしまう確率（呪い）', pc(rel.touchAny), '#ff9fd0');
    const mg = magicOf(save, B);
    if (mg) arow('魔法の矢', `攻撃力 ${Math.round(mg.rate * B.enemy.hpBase)}・射程 ${mg.range} マス・${mg.cooldown} ターンに 1 回${mg.wait ? `（あと ${mg.wait}）` : '（撃てる）'}`, '#9fe3ff');
    cols.append(atk);

    // 装身具（呪いを含む）
    const relCard = card('装身具');
    const rl = relicsOf(run);
    if (!rl.length) relCard.append(el('div', 'まだ何も着けていない（床に落ちていることがある。呪われていると外せない）', { color: '#cbbbd0' }));
    for (const r of rl) {
      const d = RELICS[r.id];
      relCard.append(el('div', `${d.icon} ${d.name}${d.cursed ? '（呪い）' : ''}`, { fontWeight: 'bold', color: d.cursed ? '#ff9fd0' : '#d9a6ff', marginTop: '4px' }),
        el('div', d.cursed ? `${d.desc}。代償：${d.cost}` : d.desc, { fontSize: '12px', color: '#cbbbd0' }));
    }
    cols.append(relCard);

    // 守り・そのほかの補正
    const def = card('守り・そのほか');
    const drow = rowGrid(def);
    drow('吸われる MP', `×${drainTakenMul(save, B).toFixed(2)}`);
    drow('経験値が濃くなる量', `×${densityGainMul(save, B).toFixed(2)}`);
    drow('耐性の上乗せ（技能）', `+${resistBonus(save, B)}`);
    drow('倒したときの経験値', `×${expGainMul(save, B).toFixed(2)}`);
    drow('倒したときの MP 回復', pc(killHealRate(save, B)));
    cols.append(def);

    // その冒険だけの技能
    const rsCard = card('この冒険だけの技能');
    const have = RUN_SKILLS.filter((s) => (run.runSkills?.[s.id] ?? 0) > 0);
    if (!have.length) rsCard.append(el('div', `まだない（敵を ${Math.max(3, B.runSkills.everyKills - B.baseUpgradeValues.battleSense * (p.baseUpgrades?.battleSense ?? 0))} 体倒すごとに、1 つ選べる）`, { color: '#cbbbd0' }));
    for (const s of have) {
      rsCard.append(el('div', `${s.icon} ${s.name}${s.max > 1 ? ` ×${run.runSkills[s.id]}` : ''}`, { fontWeight: 'bold', color: '#ffe066', marginTop: '4px' }), el('div', runSkillDesc(s, B), { fontSize: '12px', color: '#cbbbd0' }));
    }
    cols.append(rsCard);

    // 拠点の強化（雪辱ポイント）
    const upCard = card('拠点の強化');
    const urow = rowGrid(upCard);
    for (const [id, up] of Object.entries(BASE_UPGRADES)) {
      const n = p.baseUpgrades?.[id] ?? 0;
      urow(up.name, n ? `${n} / ${up.max}段　${upgradeDesc(up, n, B)}` : `0 / ${up.max}段`, n ? '#9fe3ff' : '#887');
    }
    cols.append(upCard);

    const res = card('チャームポイントへの耐性');
    res.append(el('div', 'マイナスほど、その部位の誘惑に弱くなっている（拘束からの脱出・吸われる量に影響）', { fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' }));
    const rrow = rowGrid(res);
    for (const attr of ATTR_ORDER) {
      const v = o.resistanceOf ? o.resistanceOf(attr) : (p.resistances[attr] ?? 0);
      const item = p.equipment.slots[attr];
      const label = item ? `${ATTRS[attr].label}（${item.name}）` : ATTRS[attr].label;
      rrow(label, bar(v, B.resist.floor, 100, v < 0 ? ATTRS[attr].color : '#9fe3ff'));
    }
    cols.append(res);

    const deb = card('永続デバフ');
    const list = collectDebuffs(p, { ...B, debuffPanel: { ...B.debuffPanel, maxRows: 99 } });
    if (!list.length) deb.append(el('div', 'まだ何も刻まれていない', { color: '#cbbbd0' }));
    for (const item of list) {
      deb.append(el('div', `♡ ${item.label}`, { color: `rgba(255, ${Math.round(200 - 140 * item.strength)}, ${Math.round(225 - 90 * item.strength)}, 1)`, fontWeight: 'bold', margin: '2px 0' }));
    }
    deb.append(el('div', '敵ごとの負け癖は「図鑑」で確認できます', { fontSize: '12px', color: '#cbbbd0', marginTop: '8px' }));
    cols.append(deb);

    // 吸われた経験値の行き先
    const dest = card('吸われた経験値の行き先');
    const drainedList = Object.entries(p.drainedBy ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (!drainedList.length) dest.append(el('div', 'まだ誰にも吸われていない', { color: '#cbbbd0' }));
    const top = drainedList[0]?.[1] ?? 1;
    drainedList.forEach(([rid, n], i) => {
      const tier = B.drainedBy.tiers.filter((t) => n >= t).length;
      const r = el('div', '', { display: 'grid', gridTemplateColumns: '22px 1fr 70px', gap: '8px', alignItems: 'center', margin: '4px 0', fontSize: '13px' });
      const th = themeOf(rid);
      const info = el('div');
      info.append(el('div', `${ENEMIES_BY_ID[rid]?.name ?? rid}${tier ? `　♥${B.drainedBy.tierNames[tier - 1]}` : ''}`, { color: th.main, fontWeight: 'bold' }));
      const track = el('div', '', { height: '7px', borderRadius: '4px', background: 'rgba(0,0,0,.5)', overflow: 'hidden' });
      track.append(el('div', '', { height: '100%', width: `${(n / top) * 100}%`, background: `linear-gradient(90deg, #b85cff, ${th.main})` }));
      info.append(track);
      r.append(el('span', `${i + 1}`, { color: '#d7b5ff', fontWeight: 'bold', textAlign: 'center' }), info, el('span', String(Math.round(n)), { textAlign: 'right', color: '#d7b5ff', fontWeight: 'bold' }));
      dest.append(r);
    });
    cols.append(dest);

    const rec = card('記録');
    const srow = rowGrid(rec);
    const st = p.stats;
    srow('絶頂した回数', `${st.climaxCount ?? 0} 回`, '#ff9fd0');
    srow('敗北した回数', `${st.defeatCount ?? 0} 回`, PINK);
    srow('誘惑を受け入れた', `${st.acceptCount ?? 0} 回`);
    srow('時間切れで受け入れた', `${st.timeoutCount ?? 0} 回`);
    srow('拘束中に自分から触れた', `${st.requestAcceptCount ?? 0} 回`);
    srow('冒険の回数', `${p.runCount} 回`);
    cols.append(rec);

    cols.append(fallCard());
  }

  // 堕ち度：いまの段階・点数の内訳・恩恵と代償（ステータス・拠点の強化の両方で出す）
  function fallCard() {
    const cs = corruptionState(p);
    const box = card(`堕ち度「${CORRUPTION.names[cs.level] || 'なし'}」（${cs.level} / 5 段）`);
    const next = CORRUPTION.thresholds[cs.level + 1];
    box.append(el('div', next != null ? `${cs.points} 点（次の段階「${CORRUPTION.names[cs.level + 1]}」まで あと ${next - cs.points} 点）` : `${cs.points} 点（最大）`, { color: CORRUPTION.colors[cs.level] ?? PINK, fontWeight: 'bold', marginBottom: '6px' }));
    box.append(el('div', '段階の境目：' + CORRUPTION.thresholds.slice(1).map((t, i) => `${CORRUPTION.names[i + 1]} ${t}点`).join('・'), { fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' }));
    box.append(el('div', '点数の内訳（誘惑に負けた記録から、毎回計算する）', { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec' }));
    const brow = rowGrid(box);
    for (const r of corruptionBreakdown(p)) {
      if (!r.count) continue;
      brow(r.label, r.per === r.pts && r.count === 1 ? `${r.pts > 0 ? '+' : ''}${r.pts} 点` : `${r.count} × ${r.per} = ${r.pts} 点`);
    }
    box.append(el('div', '恩恵（その段階以上で、ずっと効く）', { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec', marginTop: '8px' }));
    for (const b of FALL_BLESSINGS) {
      const on = cs.level >= b.level;
      box.append(el('div', `${on ? '♥' : '♡'} ${CORRUPTION.names[b.level]}：${b.name} — ${b.desc}`, { fontSize: '12px', color: on ? '#ffc4e1' : '#887', margin: '2px 0' }));
    }
    box.append(el('div', '変化・代償', { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec', marginTop: '8px' }));
    for (const c of fallCosts(cs.level, B)) box.append(el('div', `・${c.name}：${c.desc}`, { fontSize: '12px', color: c.on ? '#ffe3f2' : '#887', margin: '2px 0' }));
    box.append(el('div', '次の階へ進む・クリアする・拠点に戻るたびに、1 段階ずつ醒める（下がる）', { fontSize: '12px', color: '#9fe3ff', marginTop: '6px' }));
    box.append(el('div', '「堕落の蜜」で上げる・「清めの聖水」で下げることもできる（行商ちゃんから買える）', { fontSize: '12px', color: '#9fe3ff', marginTop: '2px' }));
    return box;
  }

  // ---- 図鑑 ----
  function discovered(id) {
    return showAll || p.codex.entries[id]?.seen === true;
  }

  function renderCodex() {
    const wrap = el('div', '', { display: 'grid', gridTemplateColumns: '240px 1fr', gap: '14px', height: '100%' });
    const list = el('div', '', { overflowY: 'auto', paddingRight: '6px' });
    const detail = el('div', '', { overflowY: 'auto' });
    wrap.append(list, detail);
    body.append(wrap);
    const toggle = el('label', '', { display: 'flex', gap: '6px', alignItems: 'center', fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' });
    const cb = el('input');
    cb.type = 'checkbox';
    cb.checked = showAll;
    cb.addEventListener('change', () => { showAll = cb.checked; render(); });
    toggle.append(cb, el('span', '未遭遇も表示（デバッグ）'));
    list.append(toggle);
    for (const e of ENEMIES) {
      const found = discovered(e.id);
      const th = themeOf(e.id);
      const lose = p.debuffs.loseHabit.byRace[e.id] ?? 0;
      const b = el('button', '', {
        display: 'block', width: '100%', textAlign: 'left', padding: '7px 9px', marginBottom: '4px', cursor: 'pointer',
        color: '#fff', borderRadius: '8px', border: `1px solid ${e.id === selected ? th.main : '#4a3d52'}`,
        background: e.id === selected ? `${th.main}44` : '#221b2a'
      });
      b.type = 'button';
      b.append(el('div', found ? e.name : '？？？', { fontWeight: 'bold', fontSize: '13px' }));
      b.append(el('div', found ? `${charmAttrsOf(e.id).map((a) => ATTRS[a].label).join('/')}${lose ? `　負け癖${lose}` : ''}` : '未遭遇',
        { fontSize: '11px', color: lose ? PINK : '#bba' }));
      b.addEventListener('click', () => { selected = e.id; render(); });
      list.append(b);
    }
    renderEntry(detail, selected);
  }

  function renderEntry(detail, id) {
    const def = ENEMIES_BY_ID[id];
    const th = themeOf(id);
    if (!discovered(id)) {
      detail.append(el('div', 'まだ出会っていない敵です', { color: '#cbbbd0', padding: '20px' }));
      return;
    }
    const entry = p.codex.entries[id] ?? {};
    const head = el('div', '', { display: 'flex', gap: '14px', alignItems: 'flex-start', marginBottom: '12px', flexWrap: 'wrap' });
    const art = el('canvas', '', { width: '200px', height: '260px', borderRadius: '12px', background: '#110c16', border: `2px solid ${th.main}` });
    art.width = 200;
    art.height = 260;
    void o.loadPortrait(id).then((img) => {
      if (!img) return;
      const g = art.getContext('2d');
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const s = Math.max(200 / iw, 260 / ih);
      g.drawImage(img, (200 - iw * s) / 2, 0, iw * s, ih * s);
    }).catch(() => {});
    const info = el('div', '', { flex: '1', minWidth: '260px' });
    info.append(el('div', def.name, { fontSize: '22px', fontWeight: 'bold', color: th.main }));
    info.append(el('div', `チャームポイント：${charmAttrsOf(id).map((a) => ATTRS[a].label).join('・')}`, { color: th.glow, marginBottom: '8px' }));
    const row = rowGrid(info);
    const score = getMarkScore(p, id);
    row('出会った回数', `${entry.encounters ?? 0} 回`);
    row('倒した回数', `${entry.kills ?? 0} 回`);
    row('負けた回数', `${entry.defeats ?? 0} 回`, PINK);
    row('種族のレベル上昇', `+${p.enemyLevels?.[id] ?? 0}`, '#ffd27a');
    {
      const drained = p.drainedBy ?? {};
      const n = Math.round(drained[id] ?? 0);
      const rank = Object.values(drained).filter((v) => v > (drained[id] ?? 0)).length + 1;
      const tier = B.drainedBy.tiers.filter((t) => n >= t).length;
      row('あなたから吸った経験値', n ? `${n}（${rank} 位${tier ? `・${B.drainedBy.tierNames[tier - 1]}` : ''}）` : 'まだ吸われていない', n ? '#d7b5ff' : '#fff0f7');
    }
    row('カモ度', `${score}（${MARK_TIER_NAMES[markTier(score, B)]}）`, th.main);
    const lose = p.debuffs.loseHabit.byRace[id] ?? 0;
    const H = B.habit;
    row('負け癖', lose ? `${lose} / ${H.loseMax} 段（吸われる量 +${Math.round(lose * H.loseMpPerStage * 100)}%・攻撃 -${Math.round(Math.min(lose * H.loseAttackPerStage, H.loseAttackCap) * 100)}%）` : 'なし', lose ? PINK : '#fff0f7');
    const condId = Object.keys(CONDITIONS).find((c) => CONDITIONS[c].source === id);
    if (condId) {
      const stage = p.conditioning?.[condId]?.stage ?? 0;
      row('この子の蓄積デバフ', `${CONDITIONS[condId].name}${stage >= 5 ? `（永続 V「${STAGE5_NAMES[condId]}」：${STAGE5_EFFECT}）` : stage ? `（永続 ${PERMANENT_STAGE_NAMES[stage]}）` : ''}`, stage ? PINK : '#fff0f7');
    }
    for (const text of memoryLines(p, id)) row('この子が覚えていること', text, PINK);
    head.append(art, info);
    detail.append(head);

    // 技
    const skills = card('技');
    const all = [
      [def.normalSkill, '通常'], ...def.bindSkills.map((s) => [s, '拘束']), ...def.skills.map((s) => [s, '特殊']), [def.advancedSkill, '上位']
    ].filter(([s]) => s);
    const table = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', gap: '4px 12px', fontSize: '13px', alignItems: 'center' });
    for (const [sid, kind] of all) {
      const seen = showAll || (entry.seenSkills ?? []).includes(sid) || kind === '通常';
      const evo = p.skillEvolution?.[id]?.[sid];
      const evolved = isEvolved(p, id, sid);
      const learned = kind === '上位' && hasLearned(p, id, sid);
      const lost = entry.defeatsBySkill?.[sid] ?? 0;
      table.append(el('span', kind, { color: '#bba' }));
      // 技名は、まだ受けていない・進化していない技も表示する（進化すると「・改」）
      const name = el('span', `${skillName(sid)}${evolved ? '・改' : ''}`, { fontWeight: 'bold', color: evolved ? PINK : seen ? '#fff' : '#bfb0c6' });
      table.append(name);
      const attr = SKILL_DEFS[sid]?.attr;
      table.append(el('span', attr ? ATTRS[attr]?.label ?? '' : '', { color: attr ? ATTRS[attr]?.color : '#fff' }));
      const status = [];
      if (kind === '上位') status.push(learned ? '習得済み' : '未習得');
      if (!seen) status.push('まだ受けていない');
      if (evolved) status.push('進化済み');
      else if (kind !== '上位' && SKILL_DEFS[sid]?.evolve) status.push('未進化');
      if (lost) status.push(`この技で ${lost} 回負けた`);
      table.append(el('span', status.join('・'), { color: lost ? PINK : '#cbbbd0', fontSize: '12px' }));
      const cond = el('div', '', { gridColumn: '2 / -1', fontSize: '12px', color: evolved || learned ? '#ffb9dc' : '#9fe3ff', marginBottom: '6px', lineHeight: '1.5' });
      for (const line of evolveConditionLines(p, B, id, sid, kind)) cond.append(el('div', `└ ${line}`));
      if (evolved) cond.append(el('div', `└ 進化後：「${skillName(sid)}・改」（吸う量 ×${B.skillEvolution.powerMul}）`, { color: PINK }));
      table.append(cond);
    }
    skills.append(table);
    detail.append(skills);

    // 永続能力（ゲームをまたいで残る）と、チャームポイントの柔らかさ
    const perkCard = card('永続能力と柔らかさ');
    const pst = p.enemyPerks?.[id] ?? { lifetimeLevels: 0, slots: [] };
    const EP = B.enemyPerks;
    const rl = raceLevelOf(p, id);
    perkCard.append(el('div', `種族レベル ${rl} / ${RACE_LEVEL_MAX}`, { fontSize: '16px', fontWeight: 'bold', color: '#ffd36b' }));
    perkCard.append(el('div', `吸う力 ×${raceDrainMul(rl, B).toFixed(2)}（MP・経験値）　能力の段の上限 ${perkMaxLevel(rl, B)}段`, { fontSize: '12px', color: '#ffe7a8' }));
    perkCard.append(el('div', `枠 ${pst.slots.length} / ${raceSlotCount(rl, B)}（種族レベル ${EP.levelsPerSlot} ごとに 1 枠・${(B.raceLevel.extraSlotsAt ?? []).join('・')} でさらに 1 枠）　最上位技：${rl >= B.raceLevel.ultimateAt ? 'ひらいている' : `種族Lv${B.raceLevel.ultimateAt} でひらく`}`, { fontSize: '12px', color: '#cbbbd0', marginBottom: '4px' }));
    if (!pst.slots.length) perkCard.append(el('div', 'まだ何も覚えていない', { fontSize: '13px', color: '#887' }));
    for (const sl of pst.slots) {
      perkCard.append(el('div', `★ ${PERKS[sl.id]?.name ?? sl.id} ${sl.level}段：${perkText(sl.id, sl.level)}`, { fontSize: '13px', color: '#d7b5ff', margin: '2px 0' }));
    }
    for (const sl of pst.bonusSlots ?? []) {
      perkCard.append(el('div', `☆ ${PERKS[sl.id]?.name ?? sl.id} ${sl.level}段：${perkText(sl.id, sl.level)}（追加枠・${ENEMIES_BY_ID[sl.from]?.name ?? sl.from}から）`, { fontSize: '13px', color: '#ffb5e6', margin: '2px 0' }));
    }
    for (const sv of buildSoftnessList(id, B, p)) {
      const sr = el('div', `${sv.label}の柔らかさ ${sv.value}（${sv.tierName}）`, { fontSize: '13px', color: ATTRS[sv.attr]?.color ?? '#fff', margin: '2px 0' });
      sr.prepend(softHeartsEl(softHearts(sv.value, B), sv.tier === 'melting'));
      perkCard.append(sr);
    }
    detail.append(perkCard);

    // 絆
    const bonds = Object.entries(p.pairBonds ?? {}).filter(([key]) => key.split('|').includes(id));
    const bondCard = card('絆（チャームポイントのこすり合わせ）');
    if (!bonds.length) bondCard.append(el('div', 'まだ誰とも絆を結んでいない', { color: '#cbbbd0', fontSize: '13px' }));
    for (const [key, rec] of bonds) {
      const other = key.split('|').find((x) => x !== id) ?? id;
      const name = ENEMIES_BY_ID[other]?.name ?? other;
      bondCard.append(el('div', `♥ ${name}と ${rec.completed} 回　ユナイト「${uniteNameOf(rubAttrsOf(id, other))}」`, { color: themeOf(other).main, fontWeight: 'bold', fontSize: '13px' }));
    }
    detail.append(bondCard);

    // デバッグ（図鑑の操作でそのまま調整できる）
    const dbg = card('デバッグ');
    const line = el('div', '', { display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' });
    const msg = el('div', '', { color: PINK, fontSize: '12px', marginTop: '6px', minHeight: '1em' });
    const after = (text) => { o.onSettings(); render(); setTimeout(() => { const m = body.querySelector('[data-msg]'); if (m) m.textContent = text; }, 0); };
    msg.dataset.msg = '1';
    line.append(
      button('負け癖 −', () => { p.debuffs.loseHabit.byRace[id] = Math.max(0, lose - 1); after('負け癖を下げた'); }, { small: true }),
      button('負け癖 ＋', () => { p.debuffs.loseHabit.byRace[id] = Math.min(H.loseMax, lose + 1); after('負け癖を上げた'); }, { small: true }),
      button('種族Lv −', () => { p.enemyLevels[id] = Math.max(0, (p.enemyLevels[id] ?? 0) - 1); after('種族のレベルを下げた'); }, { small: true }),
      button('種族Lv ＋', () => { p.enemyLevels[id] = (p.enemyLevels[id] ?? 0) + 1; after('種族のレベルを上げた'); }, { small: true }),
      button('全技を進化', () => { for (const [sid] of all) evoState(p, id, sid).evolved = true; after('すべての技を進化させた'); }, { small: true }),
      button('進化を戻す', () => { for (const [sid] of all) evoState(p, id, sid).evolved = false; after('進化を戻した'); }, { small: true }),
      button('最上位技を解放', () => {
        p.learnedSkills[id] ??= [];
        if (def.advancedSkill && !p.learnedSkills[id].includes(def.advancedSkill)) p.learnedSkills[id].push(def.advancedSkill);
        if (def.advancedSkill) evoState(p, id, def.advancedSkill).evolved = true;
        p.enemyLevels ??= {};
        p.enemyLevels[id] = Math.max(p.enemyLevels[id] ?? 0, B.ultimate.minLevel);
        after('最上位技を使えるようにした（上位技・改＋レベル）');
      }, { small: true }),
      button('上位技を習得', () => {
        p.learnedSkills[id] ??= [];
        if (def.advancedSkill && !p.learnedSkills[id].includes(def.advancedSkill)) p.learnedSkills[id].push(def.advancedSkill);
        after('上位技を習得させた');
      }, { small: true })
    );
    if (condId) {
      const stage = p.conditioning?.[condId]?.stage ?? 0;
      line.append(button('蓄積の永続段階 ＋', () => {
        p.conditioning ??= {};
        const st = (p.conditioning[condId] ??= { stage: 0, onsetKeys: [], recovery: 0 });
        st.stage = Math.min(B.conditioning.maxStage, stage + 1);
        after('永続段階を上げた');
      }, { small: true }), button('蓄積の永続段階 −', () => {
        const st = p.conditioning?.[condId];
        if (st) st.stage = Math.max(0, st.stage - 1);
        after('永続段階を下げた');
      }, { small: true }));
    }
    dbg.append(line, msg);
    detail.append(dbg);
  }

  // ---- 回想部屋 ----
  const arenaSpec = { enemies: [{ speciesId: 'kitten', level: 5 }, { speciesId: 'mikuGirl', level: 5 }], priest: false, preBond: false, startBond: false };
  function renderRecollection() {
    if (o.inSandbox()) {
      const now = card('回想中');
      now.append(el('div', '模擬戦の最中です。終わると、始める前の状態に戻ります。', { color: '#ffe3f2' }));
      now.append(button('回想を終える', () => { close(); o.endRecollection(); }, { primary: true }));
      body.append(now);
    }
    // 負けた技の回想
    const memo = card('敗北の回想（負けた技を、もう一度受ける）');
    memo.append(el('div', '結果は保存されません。何度でも、あの瞬間に戻れます。', { fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' }));
    let any = false;
    for (const e of ENEMIES) {
      const entry = p.codex.entries[e.id];
      for (const [sid, n] of Object.entries(entry?.defeatsBySkill ?? {})) {
        any = true;
        const th = themeOf(e.id);
        const r = el('div', '', { display: 'flex', gap: '10px', alignItems: 'center', margin: '4px 0' });
        r.append(el('span', `${e.name}「${skillName(sid)}」`, { color: th.main, fontWeight: 'bold', flex: '1' }), el('span', `${n} 回`, { color: PINK }));
        r.append(button('回想する', () => start({ enemies: [{ speciesId: e.id, level: Math.max(1, save.currentRun.hero.level) }], replaySkill: sid }), { small: true, color: th.main }));
        memo.append(r);
      }
    }
    if (!any) memo.append(el('div', 'まだ、負けた記憶はない', { color: '#cbbbd0' }));
    body.append(memo);

    // 模擬戦
    const arena = card('模擬戦（敵を選んで戦う）');
    arena.append(el('div', 'ひと部屋だけのアリーナで戦います。左上の階段で終了。結果は保存されません。', { fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' }));
    arenaSpec.enemies.forEach((slot, i) => {
      const r = el('div', '', { display: 'flex', gap: '8px', alignItems: 'center', margin: '4px 0' });
      const sel = el('select', '', { padding: '6px', flex: '1' });
      for (const e of ENEMIES) {
        const opt = el('option', e.name);
        opt.value = e.id;
        sel.append(opt);
      }
      sel.value = slot.speciesId;
      sel.addEventListener('change', () => { slot.speciesId = sel.value; });
      const lv = el('input', '', { width: '64px', padding: '6px' });
      lv.type = 'number';
      lv.min = '1';
      lv.max = String(B.battle.heroLevelMax);
      lv.value = String(slot.level);
      lv.addEventListener('change', () => { slot.level = Math.max(1, Math.min(B.battle.heroLevelMax, Math.round(Number(lv.value) || 1))); });
      r.append(el('span', `${i + 1}`, { width: '18px', color: '#bba' }), sel, el('span', 'Lv'), lv);
      r.append(button('×', () => { arenaSpec.enemies.splice(i, 1); render(); }, { small: true }));
      arena.append(r);
    });
    const ops = el('div', '', { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', margin: '8px 0' });
    if (arenaSpec.enemies.length < 6) ops.append(button('敵を追加', () => { arenaSpec.enemies.push({ speciesId: ENEMIES[arenaSpec.enemies.length % ENEMIES.length].id, level: 5 }); render(); }, { small: true }));
    const check = (label, key) => {
      const l = el('label', '', { display: 'flex', gap: '4px', alignItems: 'center', fontSize: '13px' });
      const c = el('input');
      c.type = 'checkbox';
      c.checked = arenaSpec[key];
      c.addEventListener('change', () => { arenaSpec[key] = c.checked; });
      l.append(c, el('span', label));
      ops.append(l);
    };
    check('僧侶を同行', 'priest');
    check('二人ずつ絆を結んだ状態で始める（ユナイト攻撃の確認）', 'preBond');
    check('すぐにこすり合わせを始める', 'startBond');
    arena.append(ops);
    arena.append(button('模擬戦を始める', () => start({ ...arenaSpec, enemies: arenaSpec.enemies.map((x) => ({ ...x })) }), { primary: true }));
    body.append(arena);

    // デバッグ操作
    const dbg = card('デバッグ操作');
    const raceSel = el('select', '', { padding: '6px', marginBottom: '8px' });
    for (const e of ENEMIES) {
      const opt = el('option', e.name);
      opt.value = e.id;
      raceSel.append(opt);
    }
    const msg = el('div', '', { color: PINK, fontSize: '13px', minHeight: '1.2em', marginTop: '6px' });
    dbg.append(el('div', '対象の敵（敵を選ぶ操作のみ）', { fontSize: '12px', color: '#cbbbd0' }), raceSel);
    const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '6px' });
    for (const action of DEBUG_ACTIONS) {
      const r = el('div', '', { display: 'flex', gap: '6px', alignItems: 'center' });
      let input = null;
      if (action.input) {
        input = el('input', '', { width: '70px', padding: '5px' });
        input.type = 'number';
        input.value = String(action.input.def(B));
        r.append(input);
      }
      r.append(button(action.label, () => {
        const res = o.runDebug(action.id, { value: input?.value ?? null, raceId: raceSel.value });
        msg.textContent = res.message;
      }, { small: true }));
      grid.append(r);
    }
    dbg.append(grid, msg);
    if (o.openDebugSettings) dbg.append(el('div', '', { height: '8px' }), button('デバッグ設定（レベル・同行者・出現頻度）', () => o.openDebugSettings(), { small: true }));
    body.append(dbg);
  }

  function start(spec) {
    close();
    o.startRecollection(spec);
  }

  // ---- 持ち物（アイテム・装備）----
  function renderBag() {
    const msg = el('div', '', { color: PINK, minHeight: '1.2em', marginBottom: '6px', fontWeight: 'bold' });
    body.append(msg);
    const items = card('アイテム');
    for (const [id, it] of Object.entries(ITEMS)) {
      const n = p.consumables[id] ?? 0;
      const r = el('div', '', { display: 'flex', gap: '10px', alignItems: 'center', margin: '4px 0' });
      const info = el('div', '', { flex: '1' });
      info.append(el('div', `${it.name} × ${n}`, { fontWeight: 'bold', color: n ? '#fff' : '#887' }), el('div', it.desc, { fontSize: '12px', color: '#cbbbd0' }));
      r.append(info);
      if (!it.passive) {
        const ok = n > 0 && o.canUseItem?.(id);
        r.append(button('使う（1ターン）', () => {
          const res = o.useItem(id);
          if (res.ok) close();
          else msg.textContent = res.message;
        }, { small: true, primary: ok }));
      } else {
        r.append(el('span', '持っているだけで効く', { fontSize: '12px', color: '#9fe3ff' }));
      }
      items.append(r);
    }
    body.append(items);

    const eq = card('装備（部位ごと）');
    eq.append(el('div', '装備は拘束されるたびに、その部位を責める子に溶かされていく。敵からの贈り物（呪いの装備）は、自分では外せない。',
      { fontSize: '12px', color: '#cbbbd0', marginBottom: '8px' }));
    const G = B.gifts;
    for (const slot of SLOTS) {
      const it = p.equipment.slots[slot];
      const r = el('div', '', { display: 'grid', gridTemplateColumns: '36px 1fr auto', gap: '10px', alignItems: 'center', margin: '5px 0' });
      r.append(el('div', SLOT_NAMES[slot], { fontWeight: 'bold', color: ATTRS[slot].color, fontSize: '16px', textAlign: 'center' }));
      const info = el('div');
      if (!it) {
        info.append(el('div', 'なし', { color: '#887' }));
      } else if (it.kind === 'gift') {
        const lv = it.level;
        info.append(el('div', `♥ ${it.name}（${lv}段）`, { fontWeight: 'bold', color: themeOf(it.raceId).main }));
        info.append(el('div', `恩恵：倒した敵の経験値 +${Math.round(G.expBonusPerLevel * lv * 100)}%・拾うお金 +${Math.round(G.goldBonusPerLevel * lv * 100)}%`,
          { fontSize: '12px', color: '#9fe3ff' }));
        info.append(el('div', `呪い：${ENEMIES_BY_ID[it.raceId]?.name}に吸われる量 +${Math.round(G.drainPerLevel * lv * 100)}%・拘束から抜けにくい・${SLOT_NAMES[slot]}の耐性 -${G.resistDownPerLevel * lv}・匂いをたどって追ってくる・ときどき疼いて負け癖が進む`,
          { fontSize: '12px', color: PINK }));
      } else {
        info.append(el('div', `${it.name}　${SLOT_NAMES[slot]}耐性 +${it.resist}　耐久 ${it.dur}/${it.maxDur}`, { fontWeight: 'bold' }));
        info.append(bar(it.dur, 0, it.maxDur, '#9fe3ff'));
      }
      r.append(info);
      if (it?.kind === 'gear') {
        r.append(button('外す', () => {
          msg.textContent = o.unequip(slot).message;
          o.onSettings();
          render();
        }, { small: true }));
      } else {
        r.append(el('span'));
      }
      eq.append(r);
    }
    if (p.equipment.bag.length) {
      eq.append(el('div', '袋の中', { color: '#ffb9dc', fontWeight: 'bold', marginTop: '8px' }));
      p.equipment.bag.forEach((it, i) => {
        const r = el('div', '', { display: 'flex', gap: '10px', alignItems: 'center', margin: '3px 0' });
        const dur = it.kind === 'gear' ? `・耐久 ${it.dur}/${it.maxDur}` : '';
        r.append(el('span', `${it.name}（${SLOT_NAMES[it.slot]}${dur}）`, { flex: '1' }));
        if (it.kind === 'gear') {
          r.append(button('装備する', () => {
            msg.textContent = o.equipFromBag(i).message;
            o.onSettings();
            render();
          }, { small: true }));
        }
        eq.append(r);
      });
    }
    body.append(eq);

    // デバッグ：所持金・アイテム・装備を自由に変更（開いたまま操作できるよう、折りたたみ）
    const dbg = card('');
    const det = el('details');
    det.open = debugBagOpen;
    det.addEventListener('toggle', () => { debugBagOpen = det.open; });
    det.append(el('summary', 'デバッグ：所持金・アイテム・装備を変更する', { cursor: 'pointer', color: '#ffb9dc', fontWeight: 'bold' }));
    det.append(buildInventoryDebug(save, B, () => {
      o.onSettings();
      const top = body.scrollTop;
      render();
      body.scrollTop = top;
    }));
    dbg.append(det);
    body.append(dbg);
  }

  // ---- 拠点（雪辱ポイントで、次の冒険を少しだけ楽にする）----
  // 堕ちるほど得るもの：恩恵と、堕ち度でひらく交換所
  function renderFall() {
    const lv = fallLevel(p);
    body.append(fallCard());
    const ex = card('堕ちた者の交換所');
    const msg = el('div', '', { color: PINK, minHeight: '1.2em' });
    for (const e of FALL_EXCHANGE) {
      const open = lv >= e.level;
      const r = el('div', '', { display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '10px', alignItems: 'center', margin: '6px 0', opacity: open ? '1' : '0.5' });
      const info = el('div');
      info.append(el('div', `${e.name}${open ? '' : `　（${CORRUPTION.names[e.level]}でひらく）`}`, { fontWeight: 'bold' }), el('div', exchangeText(e), { fontSize: '13px', color: '#cbbbd0' }));
      r.append(info, el('span', `${e.cost} pt`, { color: '#9fe3ff', fontWeight: 'bold' }));
      r.append(button('交換', () => {
        const err = doExchange(save, e);
        if (err) { msg.textContent = err; return; }
        o.onSettings();
        render();
      }, { small: true, primary: open && (p.rp ?? 0) >= e.cost, disabled: !open }));
      ex.append(r);
    }
    ex.append(msg);
    body.append(ex);
  }

  function renderBase() {
    const top = card('拠点');
    top.append(el('div', `雪辱ポイント：${p.rp ?? 0}`, { fontSize: '20px', fontWeight: 'bold', color: '#9fe3ff' }));
    top.append(el('div', '敗北・ダンジョンクリアでもらえる。最大MP・所持金・お守りは次の冒険から、耐性と値引きはすぐに効く。',
      { fontSize: '12px', color: '#cbbbd0', marginTop: '4px' }));
    // デバッグ：雪辱ポイントと強化の段を直接変える
    const dbgRow = el('div', '', { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px', alignItems: 'center' });
    const setRp = (v) => { p.rp = Math.max(0, v); o.onSettings(); render(); };
    dbgRow.append(
      el('span', 'デバッグ：', { color: '#cbbbd0', fontSize: '12px' }),
      button('+100', () => setRp((p.rp ?? 0) + 100), { small: true }),
      button('+1000', () => setRp((p.rp ?? 0) + 1000), { small: true }),
      button('-100', () => setRp((p.rp ?? 0) - 100), { small: true }),
      button('0 にする', () => setRp(0), { small: true }),
      button('強化を全部最大', () => { for (const [id, up] of Object.entries(BASE_UPGRADES)) p.baseUpgrades[id] = up.max; o.onSettings(); render(); }, { small: true }),
      button('強化を全部 0', () => { for (const id of Object.keys(BASE_UPGRADES)) p.baseUpgrades[id] = 0; o.onSettings(); render(); }, { small: true })
    );
    top.append(dbgRow);
    body.append(top);
    const list = card('強化');
    const msg = el('div', '', { color: PINK, minHeight: '1.2em' });
    for (const [id, up] of Object.entries(BASE_UPGRADES)) {
      if (up.when && !up.when(p)) continue;   // 武器を開放するまで、その武器の熟練は出ない
      const lv = p.baseUpgrades[id] ?? 0;
      const maxed = lv >= up.max;
      const cost = up.cost(lv);
      const r = el('div', '', { display: 'grid', gridTemplateColumns: '1fr auto auto', gap: '10px', alignItems: 'center', margin: '6px 0' });
      const info = el('div');
      // 段が多い強化（勇者の力の解放など）は、♥ を並べずに数字で
      const steps = up.max > 10 ? `${lv} / ${up.max}段` : `${'♥'.repeat(lv)}${'♡'.repeat(up.max - lv)}`;
      info.append(el('div', `${up.name}　${steps}`, { fontWeight: 'bold' }),
        el('div', upgradeDesc(up, lv, B), { fontSize: '12px', color: '#cbbbd0' }));
      r.append(info, el('span', maxed ? '最大' : `${cost} pt`, { color: '#9fe3ff', fontWeight: 'bold' }));
      r.append(button('強化', () => {
        if (maxed || (p.rp ?? 0) < cost) {
          msg.textContent = maxed ? 'これ以上は強化できない' : '雪辱ポイントが足りない';
          return;
        }
        p.rp -= cost;
        p.baseUpgrades[id] = lv + 1;
        o.onSettings();
        render();
      }, { small: true, primary: !maxed && (p.rp ?? 0) >= cost }));
      list.append(r);
    }
    list.append(msg);
    body.append(list);
    renderFall();
    const links = card('ほかの施設');
    links.append(el('div', '図鑑・回想部屋（模擬戦）は、上のタブから。', { color: '#ffe3f2' }));
    body.append(links);
  }

  // ---- 設定 ----
  function renderSettings() {
    const s = save.settings;
    const sound = card('音量');
    const row = rowGrid(sound);
    for (const [key, label] of [['master', '全体'], ['bgm', 'BGM'], ['se', '効果音']]) {
      const wrap = el('div', '', { display: 'grid', gridTemplateColumns: '1fr 48px auto', gap: '8px', alignItems: 'center' });
      const r = el('input', '', { width: '100%' });
      r.type = 'range';
      r.min = '0';
      r.max = '1';
      r.step = '0.05';
      r.value = String(s.volume[key] ?? 1);
      const out = el('span', `${Math.round((s.volume[key] ?? 1) * 100)}%`, { textAlign: 'right' });
      r.addEventListener('input', () => {
        s.volume[key] = Number(r.value);
        out.textContent = `${Math.round(s.volume[key] * 100)}%`;
        o.onVolume(s.volume);
      });
      r.addEventListener('change', () => {
        o.onSettings();
        if (key !== 'bgm') o.onTestSe?.();
      });
      wrap.append(r, out, key === 'bgm' ? el('span') : button('試聴', () => o.onTestSe?.(), { small: true }));
      row(label, wrap);
    }
    body.append(sound);

    const view = card('表示');
    const vrow = rowGrid(view);
    const scaleSel = el('select', '', { padding: '6px', fontSize: '15px' });
    for (const k of Object.keys(UI_SCALES)) {
      const opt = el('option', UI_SCALE_NAMES[k]);
      opt.value = k;
      scaleSel.append(opt);
    }
    scaleSel.value = s.uiScale ?? 'large';
    scaleSel.addEventListener('change', () => { s.uiScale = scaleSel.value; fit(); o.onSettings(); });
    vrow('メニューと画面の文字の大きさ', scaleSel);
    body.append(view);

    // 強さの設定
    const tune = card('強さ');
    tune.append(el('div', '好みに合わせて変えられます。脱出に必要なクリック数と、与えるダメージは変わりません。', { fontSize: '13px', color: '#cbbbd0', marginBottom: '8px' }));
    const trow = rowGrid(tune);
    s.tuning ??= { drainMul: 1, showFreq: 'normal', bindLen: 1 };
    const pick = (opts, value, onChange) => {
      const sel = el('select', '', { padding: '6px', fontSize: '15px' });
      for (const [v, l] of opts) {
        const opt = el('option', l);
        opt.value = String(v);
        sel.append(opt);
      }
      sel.value = String(value);
      sel.addEventListener('change', () => { onChange(sel.value); o.onSettings(); });
      return sel;
    };
    trow('吸われる経験値', pick(B.tuning.drainMuls.map((v) => [v, `×${v}${v === 1 ? '（標準）' : ''}`]), s.tuning.drainMul ?? 1, (v) => { s.tuning.drainMul = Number(v); }));
    trow('演出の頻度', pick([['low', '少なめ'], ['normal', '標準'], ['high', '多め']], s.tuning.showFreq ?? 'normal', (v) => { s.tuning.showFreq = v; }));
    trow('拘束の長さ', pick(B.tuning.bindLens.map((v) => [v, `×${v}${v === 1 ? '（標準）' : ''}`]), s.tuning.bindLen ?? 1, (v) => { s.tuning.bindLen = Number(v); }));
    tune.append(el('div', '演出の頻度：見せつけ・なめた擦り付けの起こりやすさと、敵の1ターンに出る大きな演出の数。拘束の長さ：MP が吸われる速さ（長いほどゆっくり吸われる）。', { fontSize: '12px', color: '#cbbbd0', marginTop: '8px' }));
    body.append(tune);

    const fx = card('演出');
    const frow = rowGrid(fx);
    const sel = el('select', '', { padding: '6px' });
    for (const [v, l] of [['full', 'すべて'], ['reduced', '控えめ'], ['off', 'なし']]) {
      const opt = el('option', l);
      opt.value = v;
      sel.append(opt);
    }
    sel.value = s.flashback;
    sel.addEventListener('change', () => { s.flashback = sel.value; o.onSettings(); });
    frow('フラッシュバック', sel);
    for (const [key, label] of [['screenShake', '画面の揺れ'], ['kissMarks', 'キスマーク'], ['spatialAudio', '立体音響'], ['showMinimap', 'ミニマップ'], ['lowMpHeartbeat', 'MPが少ないときの鼓動']]) {
      const c = el('input');
      c.type = 'checkbox';
      c.checked = s[key] !== false;
      c.addEventListener('change', () => { s[key] = c.checked; o.onSettings(); });
      frow(label, c);
    }
    body.append(fx);
  }

  function onKey(ev) {
    ev.stopPropagation();
    if (ev.key === 'Escape' || ev.code === 'KeyM' || ev.code === 'KeyI') {
      if (ev.target?.tagName === 'INPUT' && ev.key !== 'Escape') return;
      ev.preventDefault();
      close();
    }
  }
  window.addEventListener('keydown', onKey, true);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    o.onClose?.();
  }

  render();
  document.body.append(root);
  return { close, isOpen: () => !closed };
}
