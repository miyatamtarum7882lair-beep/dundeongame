// File: src/ui/enemyInspect.js
// 戦闘中に、マップ上の敵の能力と技を調べる（右クリック、またはカーソルを合わせて V キー）。
// 開いている間はゲームの時間が止まる。Esc か「閉じる」で戻る。
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { el, card as kitCard, fitPanel, uiScaleOf } from './uiKit.js';
const card = (title) => kitCard(title, { compact: true });
import { SKILL_DEFS } from '../data/skills.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { CONDITIONS, STATUSES, PERMANENT_STAGE_NAMES, STAGE5_NAMES, STAGE5_EFFECT } from '../data/conditioning.js';
import { buildSoftnessList, softCrit, softnessEffects, softHearts } from '../battle/softness.js';
import { softHeartsEl } from './softHearts.js';
import { getMarkScore, markTier, MARK_TIER_NAMES } from '../battle/learning.js';
import { memoryLines } from '../battle/enemyMemory.js';
import { edgeMasteryText, edgeLevelOf } from '../battle/edgeMastery.js';
import { isEvolved } from '../battle/skillEvolution.js';
import { PERKS, perkText } from '../battle/enemyPerks.js';
import { enemyLevelDrainMul } from '../battle/drainLevel.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';
import { bindPatternFor } from '../data/bindPatterns.js';
import { conditionOfRace } from '../battle/economy.js';
import { themeOf } from '../data/enemyThemes.js';
import { raceLevelOf, raceSlotCount, RACE_LEVEL_MAX, raceDrainMul, perkMaxLevel } from '../battle/enemyPerks.js';
import { tasteOf } from '../data/expTaste.js';
import { styleOf } from '../data/enemyStyles.js';
import { expScale } from '../battle/damage.js';

// 経験値の目安は、いまの勇者のレベルでの本物の量（openEnemyInspect で決める）
let expK = 1;

// 次に永続能力の枠がひらく種族レベル（無ければ null）
function nextSlotAt(rl, B) {
  const E = B.enemyPerks;
  const list = [];
  for (let i = 1; i <= E.maxSlots; i++) list.push(i * E.levelsPerSlot);
  list.push(...(B.raceLevel.extraSlotsAt ?? []));
  return list.filter((at) => at > rl).sort((a, b) => a - b)[0] ?? null;
}


const PINK = '#ff4fa3';
const CAT_NAMES = { attack: '通常', bind: '拘束', special: '特殊' };
const RESIST_NAMES = { dodge: '避けられる（拒否で回避しやすい）', contest: '力比べ（押し返せる）', interrupt: '構え中に中断できる', guard: '身構えると軽くなる' };
const RHYTHM_NAMES = { steady: '基本', vacuum: '吸い続ける', squeeze: '押しつぶす', smother: 'うずめる', stroke: 'なでる', heavy: 'ずしっ', grind: 'ぐりぐり', rhythm: '電気あんま', stomp: 'ぎゅうっ' };

function row(parent, label, value, color = '#fff0f7') {
  const r = el('div', '', { display: 'grid', gridTemplateColumns: '150px 1fr', gap: '10px', fontSize: '14px', margin: '2px 0' });
  r.append(el('span', label, { color: '#d9b3ce' }), el('span', value, { color }));
  parent.append(r);
  return r;
}

// 技の説明（数値は目安。実際は柔らかさ・永続能力・状態などで変わる）
function skillLines(skillId, raceId, p, B, lvK = 1) {
  const def = SKILL_DEFS[skillId] ?? {};
  const n = B.skills[skillId] ?? {};
  const out = [];
  const parts = [];
  if (n.range && n.range > 1) parts.push(`射程 ${n.range}`);
  if (n.windup) parts.push('構えてから使う');
  if (def.resist) parts.push(RESIST_NAMES[def.resist] ?? def.resist);
  if (parts.length) out.push(parts.join('・'));
  const drains = [];
  if (n.mpRate) drains.push(`MP 約${Math.round(n.mpRate * B.battle.mpDrainBase * lvK)}`);
  if (n.expRate) drains.push(`経験値 約${Math.round(n.expRate * B.battle.expDrainBase * lvK * expK).toLocaleString()}`);
  if (n.hpRate) drains.push('打撃（MPに変わる）');
  if (drains.length) out.push(`吸う量：${drains.join('・')}（1回の目安）`);
  if (def.category === 'bind') {
    const P = bindPatternFor(skillId, def.attr);
    out.push(`拘束のリズム：${RHYTHM_NAMES[P.id] ?? P.id}（${P.everySec}秒ごと・1回 ×${P.amountMul}）`);
  }
  if (def.cond) out.push(`蓄積デバフ：${CONDITIONS[def.cond.id]?.name ?? STATUSES[def.cond.id]?.name ?? def.cond.id} +${def.cond.gain}`);
  if (def.acceptStatus) out.push(`受け入れると：${STATUSES[def.acceptStatus.id]?.name ?? def.acceptStatus.id}（${def.acceptStatus.turns}ターン）`);
  if (def.evolve) out.push(isEvolved(p, raceId, skillId) ? '進化済み（強くなっている）' : '未進化');
  return out;
}

/**
 * @param {object} o
 * @param {object} o.unit 調べる敵
 * @param {object} o.save
 * @param {object} o.B
 * @param {object} o.combat
 * @param {(id: string) => Promise<CanvasImageSource|null>} o.loadPortrait
 * @param {() => void} o.onClose
 */
export function openEnemyInspect({ unit, save, B, combat, loadPortrait, onClose }) {
  expK = combat?.stackedFallMul?.() ?? 1;   // 重なる堕落
  const p = save.persistent;
  const race = unit.speciesId;
  const def = ENEMIES_BY_ID[race];
  const th = themeOf(race);
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center',
    background: 'rgba(8, 4, 14, .72)', color: '#fff', fontFamily: B.ui.fontFamily
  });
  const panel = el('div', '', {
    overflowY: 'auto', boxSizing: 'border-box',
    padding: '16px 18px', borderRadius: '14px', background: 'rgba(18,13,27,.96)', border: `1px solid ${th.main}`, boxShadow: `0 0 30px ${th.main}55`
  });
  root.append(panel);
  {
    const sc = uiScaleOf(save);
    fitPanel(panel, { scale: sc, w: 880, h: 0 });
    panel.style.maxHeight = `calc((100vh - 32px) / ${sc})`;
  }

  // 見出し：一枚絵・名前・レベル・HP
  const head = el('div', '', { display: 'flex', gap: '14px', alignItems: 'flex-start', marginBottom: '10px', flexWrap: 'wrap' });
  const art = el('canvas', '', { width: '120px', height: '156px', borderRadius: '10px', border: `2px solid ${th.main}`, background: '#110c16' });
  art.width = 120;
  art.height = 156;
  void loadPortrait(race).then((img) => {
    if (!img) return;
    const g = art.getContext('2d');
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const s = Math.max(120 / iw, 156 / ih);
    g.drawImage(img, (120 - iw * s) / 2, 0, iw * s, ih * s);
  }).catch(() => {});
  const info = el('div', '', { flex: '1', minWidth: '260px' });
  info.append(el('div', `${def?.name ?? race}　Lv${unit.level}`, { fontSize: '20px', fontWeight: 'bold', color: th.main }));
  info.append(el('div', `HP ${Math.max(0, Math.round(unit.hp))} / ${unit.maxHp}`, { color: th.glow, margin: '2px 0 8px' }));
  if (unit.elite) {
    const ids = unit.elite.traits ?? [unit.elite.trait];
    info.append(el('div', `★ エリート個体：タフ（HP ×${(1 / B.elite.toughMul).toFixed(1)}）`, { color: '#ffd36b', fontWeight: 'bold' }));
    for (const id of ids) {
      const T = B.elite.traits[id];
      if (T) info.append(el('div', `・${T.name}：${T.desc}`, { color: '#ffe9b0', fontSize: '12px' }));
    }
    info.append(el('div', '', { marginBottom: '8px' }));
  }
  { const st = styleOf(race); if (st) row(info, '戦い方', `${st.icon} ${st.name}（${st.desc}）`, '#9fe3ff'); }
  const score = getMarkScore(p, race);
  row(info, 'カモ度', `${score}（${MARK_TIER_NAMES[markTier(score, B)]}）`, score >= B.learning.tiers.familiar ? PINK : '#fff0f7');
  const lose = p.debuffs.loseHabit.byRace[race] ?? 0;
  row(info, 'この子への負け癖', lose ? `${lose} / ${B.habit.loseMax} 段` : 'なし', lose ? PINK : '#fff0f7');
  row(info, 'あなたから吸った経験値', String(Math.round(p.drainedBy?.[race] ?? 0)), '#d7b5ff');
  { const t = tasteOf(race); row(info, '経験値の味の好み', `${t.label}（${t.desc}）`, '#ffd36b'); }
  row(info, '焦らしの腕前', edgeMasteryText(p, race, B), edgeLevelOf(p, race) > 0 ? '#ffd36b' : '#fff0f7');
  const cid = conditionOfRace(race);
  if (cid) {
    const gauge = save.currentRun.heroStatus?.gauges?.[cid] ?? 0;
    const st = p.conditioning?.[cid]?.stage ?? 0;
    row(info, 'この子の蓄積デバフ', `${CONDITIONS[cid].name}　${gauge.toFixed(1)} / ${B.conditioning.max}${st >= 5 ? `　永続 V「${STAGE5_NAMES[cid]}」` : st ? `　永続 ${PERMANENT_STAGE_NAMES[st]}` : ''}`, st ? PINK : '#fff0f7');
    if (st >= 5) row(info, '虜の刻印', STAGE5_EFFECT, PINK);
  }
  for (const text of memoryLines(p, race)) row(info, '覚えていること', text, PINK);
  head.append(art, info);
  panel.append(head);

  // チャームポイントと柔らかさ
  const soft = card('チャームポイントと柔らかさ');
  for (const s of buildSoftnessList(race, B, p)) {
    const e = softnessEffects(s.value, B);
    const c = softCrit(race, s.attr, B, p);
    const r = row(soft, `${s.label}：${s.value}（${s.tierName}）`, `吸われる量 +${Math.round((e.drainMul - 1) * 100)}%・クリティカル率 +${Math.round(c.chance * 100)}%（ほかの場面 ×${c.chanceMul.toFixed(2)}）・威力 ×${c.power.toFixed(2)}`, ATTRS[s.attr]?.color ?? '#fff');
    r.firstChild.prepend(softHeartsEl(softHearts(s.value, B), s.tier === 'melting'));
  }
  panel.append(soft);

  // 永続能力
  const perks = card('永続能力（ゲームをまたいで残る）');
  const pst = p.enemyPerks?.[race] ?? { lifetimeLevels: 0, slots: [] };
  const E = B.enemyPerks;
  const rl = raceLevelOf(p, race);
  const opened = raceSlotCount(rl, B);
  const nextAt = nextSlotAt(rl, B);
  const ultAt = B.raceLevel.ultimateAt;
  const cap = perkMaxLevel(rl, B);
  const maxSlots = raceSlotCount(RACE_LEVEL_MAX, B);
  perks.append(el('div', `種族レベル ${rl} / ${RACE_LEVEL_MAX}`, { fontSize: '15px', fontWeight: 'bold', color: '#ffd36b' }));
  perks.append(el('div', `吸う力 ×${raceDrainMul(rl, B).toFixed(2)}（MP・経験値）　能力の段の上限 ${cap}段`, { fontSize: '12px', color: '#ffe7a8' }));
  perks.append(el('div', `枠 ${pst.slots.length} / ${opened}（最大 ${maxSlots}）${nextAt ? `　次の枠は 種族Lv${nextAt}` : '　枠はすべてひらいた'}　${rl >= ultAt ? '最上位技：ひらいている' : `最上位技は 種族Lv${ultAt} でひらく`}`, { fontSize: '12px', color: '#cbbbd0', marginBottom: '4px' }));
  if (!pst.slots.length) perks.append(el('div', 'まだ何も覚えていない', { fontSize: '13px', color: '#887' }));
  for (const s of pst.slots) {
    const bar = s.level <= 10 && cap <= 10 ? '■'.repeat(s.level) + '□'.repeat(cap - s.level) : `${s.level}/${cap}`;
    row(perks, `${PERKS[s.id]?.name ?? s.id}　${s.level}段`, `${perkText(s.id, s.level)}　${bar}`, '#d7b5ff');
  }
  const bonus = pst.bonusSlots ?? [];
  perks.append(el('div', `追加枠 ${bonus.length} / ${E.bonusSlots}（こすり合わせを完遂すると、相手から1つもらう）`, { fontSize: '12px', color: '#cbbbd0', margin: '6px 0 4px' }));
  for (const s of bonus) {
    const bar = s.level <= 10 && cap <= 10 ? '■'.repeat(s.level) + '□'.repeat(cap - s.level) : `${s.level}/${cap}`;
    const from = ENEMIES_BY_ID[s.from]?.name ?? s.from ?? '';
    row(perks, `${PERKS[s.id]?.name ?? s.id}　${s.level}段`, `${perkText(s.id, s.level)}　${bar}${from ? `（${from}から）` : ''}`, '#ffb5e6');
  }
  panel.append(perks);

  // 技
  const skills = card('技');
  const list = [
    [def?.normalSkill, '通常'], ...(def?.bindSkills ?? []).map((s) => [s, '拘束']), ...(def?.skills ?? []).map((s) => [s, '特殊']),
    [def?.advancedSkill, '上位'],
    [ULTIMATE_BY_RACE[race]?.id, '最上位']
  ].filter(([s]) => s && SKILL_DEFS[s]);
  for (const [sid, kind] of list) {
    const sdef = SKILL_DEFS[sid];
    const evolved = isEvolved(p, race, sid);
    const learned = kind === '上位' ? (unit.advancedSkillUnlocked ? '（使ってくる）' : '（まだ使わない）')
      : kind === '最上位' ? (combat.ultimateReady(unit) ? '（使ってくる）' : `（上位技が「改」になり、Lv${B.ultimate.minLevel} 以上で使う）`) : '';
    const name = `${DEFEAT_SKILLS[sid]?.name ?? sid}${evolved ? '・改' : ''}`;
    const box = el('div', '', { padding: '6px 0', borderTop: '1px solid rgba(255,190,225,.12)' });
    const top = el('div', '', { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' });
    top.append(
      el('span', kind, { fontSize: '12px', color: kind === '最上位' ? '#ffd36b' : '#bba', minWidth: '34px', fontWeight: kind === '最上位' ? 'bold' : 'normal' }),
      el('span', name, { fontWeight: 'bold', color: evolved ? PINK : '#fff' }),
      el('span', ATTRS[sdef.attr]?.label ?? '', { color: ATTRS[sdef.attr]?.color ?? '#fff', fontSize: '12px' }),
      el('span', `${CAT_NAMES[sdef.category] ?? ''}${learned}`, { fontSize: '12px', color: '#cbbbd0' })
    );
    box.append(top);
    for (const line of skillLines(sid, race, p, B, enemyLevelDrainMul(unit.level, B))) box.append(el('div', `└ ${line}`, { fontSize: '12px', color: '#9fe3ff', marginLeft: '42px' }));
    skills.append(box);
  }
  panel.append(skills);

  const close = el('button', '閉じる（Esc）', {
    display: 'block', margin: '6px auto 0', padding: '8px 18px', cursor: 'pointer', color: '#fff', borderRadius: '8px',
    border: '1px solid #ff9dcc', background: 'linear-gradient(135deg, #a83e78, #6c397f)', font: `600 14px ${B.ui.fontFamily}`
  });
  close.type = 'button';
  panel.append(close);
  const done = () => {
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => {
    if (ev.key === 'Escape' || ev.code === 'KeyV') {
      ev.preventDefault();
      ev.stopPropagation();
      done();
    }
  };
  close.addEventListener('click', done);
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) done(); });
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return root;
}
