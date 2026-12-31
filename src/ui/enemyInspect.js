// File: src/ui/enemyInspect.js
import { expText } from './expText.js';
// 戦闘中に、マップ上の敵の能力と技を調べる（右クリック、またはカーソルを合わせて V キー）。
// 開いている間はゲームの時間が止まる。Esc か「閉じる」で戻る。
// 2026-12-15：スクロールを減らす 2 段組み（左：絵・記録・柔らかさ／右：技）。名前と「閉じる」は上の帯に
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { el, card as kitCard, closeButton, fitPanel, uiScaleOf } from './uiKit.js';
const card = (title) => kitCard(title, { compact: true });
import { SKILL_DEFS } from '../data/skills.js';
import { manaSkillNote } from '../data/manaSkills.js';
import { defenseSkillLines } from '../data/defenseSkills.js';
import { isKey } from '../data/keys.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { CONDITIONS, STATUSES, PERMANENT_STAGE_NAMES, STAGE5_NAMES, STAGE5_EFFECT } from '../data/conditioning.js';
import { buildSoftnessList, softCrit, softnessEffects, softHearts } from '../battle/softness.js';
import { softHeartsEl } from './softHearts.js';
import { getMarkScore, markTier, MARK_TIER_NAMES } from '../battle/learning.js';
import { memoryLines } from '../battle/enemyMemory.js';
import { edgeMasteryText, edgeLevelOf } from '../battle/edgeMastery.js';
import { isEvolved } from '../battle/skillEvolution.js';
import { enemyLevelDrainMul } from '../battle/drainLevel.js';
import { ULTIMATE_BY_RACE } from '../data/ultimateSkills.js';
import { bindPatternFor } from '../data/bindPatterns.js';
import { conditionOfRace } from '../battle/economy.js';
import { themeOf } from '../data/enemyThemes.js';
import { tasteOf } from '../data/expTaste.js';
import { styleOf } from '../data/enemyStyles.js';
import { weakTo } from '../battle/weakness.js';
import { withSpriteFallback, isSpriteArt } from './girlArt.js';

// 経験値の目安は、いまの勇者のレベルでの本物の量（openEnemyInspect で決める）
let expK = 1;


const PINK = '#ff4fa3';
const RESIST_NAMES = { dodge: '避けられる', contest: '押し返せる', interrupt: '構え中に中断できる', guard: 'ガードで、おまけの効果を防げる' };
const RHYTHM_NAMES = { steady: '基本', vacuum: '吸い続ける', squeeze: '押しつぶす', smother: 'うずめる', stroke: 'なでる', heavy: 'ずしっ', grind: 'ぐりぐり', rhythm: '電気あんま', stomp: 'ぎゅうっ' };

function row(parent, label, value, color = '#fff0f7') {
  const r = el('div', '', { display: 'grid', gridTemplateColumns: '128px 1fr', gap: '8px', fontSize: '13px', margin: '2px 0' });
  r.append(el('span', label, { color: '#d9b3ce' }), el('span', value, { color }));
  parent.append(r);
  return r;
}

// 技の説明（数値は目安。実際は柔らかさ・永続能力・状態などで変わる）
function skillLines(skillId, raceId, p, B, lvK = 1, defMul = 1) {
  const def = SKILL_DEFS[skillId] ?? {};
  const n = B.skills[skillId] ?? {};
  const out = [];
  const parts = [];
  if (n.range && n.range > 1 && ![def.setup].flat().some((s) => s?.mark)) parts.push(`射程 ${n.range}`);
  if (n.windup) parts.push('構えてから使う');
  if (def.resist) parts.push(RESIST_NAMES[def.resist] ?? def.resist);
  if (parts.length) out.push(parts.join('・'));
  const drains = [];
  if (n.mpRate) drains.push(`我慢 約${Math.round(n.mpRate * B.battle.mpDrainBase * lvK * defMul)}`);
  if (n.expRate) drains.push(`経験値 約${Math.round(n.expRate * B.battle.expDrainBase * lvK * expK).toLocaleString()}`);
  if (drains.length) out.push(drains.join('・'));
  const mana = manaSkillNote(skillId);
  if (mana) out.push(mana);
  out.push(...defenseSkillLines(skillId, B));   // 防御力とのかかわり（2026-12-29）
  if (def.category === 'bind') {
    const P = bindPatternFor(skillId, def.attr);
    out.push(`${RHYTHM_NAMES[P.id] ?? P.id}（${P.everySec} 秒ごと）`);
  }
  if (def.cond) out.push(`蓄積デバフ：${CONDITIONS[def.cond.id]?.name ?? STATUSES[def.cond.id]?.name ?? def.cond.id} +${def.cond.gain}`);
  if (def.acceptStatus) out.push(`受け入れると：${STATUSES[def.acceptStatus.id]?.name ?? def.acceptStatus.id}（${def.acceptStatus.turns}ターン）`);
  if (def.evolve && isEvolved(p, raceId, skillId)) out.push('進化済み');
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
  root.classList.add('rich-backdrop');
  const panel = el('div', '', {
    overflowY: 'auto', boxSizing: 'border-box',
    padding: '14px 18px', borderRadius: '14px', border: `1px solid ${th.main}`, background: 'rgba(18,13,27,.97)'
  });
  root.append(panel);
  {
    const sc = uiScaleOf(save);
    fitPanel(panel, { scale: sc, w: 1180, h: 0 });
    panel.style.maxHeight = `calc((100vh - 32px) / ${sc})`;
  }

  // 上の帯：名前・レベル・HP・閉じる
  const bar = el('div', '', { display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '10px', paddingBottom: '8px', borderBottom: `1px solid ${th.main}55` });
  bar.append(el('div', def?.name ?? race, { fontSize: '22px', fontWeight: '900', color: th.main }));
  bar.append(el('div', `Lv${unit.fakeLevel ?? unit.level}`, { fontSize: '16px', fontWeight: 'bold', color: '#ffd36b' }));
  {
    const hpW = el('div', '', { display: 'flex', alignItems: 'center', gap: '6px', color: th.glow, fontSize: '13px' });
    const track = el('div', '', { width: '120px', height: '8px', borderRadius: '4px', background: 'rgba(0,0,0,.5)', overflow: 'hidden', border: '1px solid #ffffff22' });
    track.append(el('div', '', { width: `${Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100))}%`, height: '100%', background: th.main }));
    hpW.append(el('span', 'HP'), track, el('span', `${Math.max(0, Math.round(unit.hp))} / ${unit.maxHp}`));
    bar.append(hpW);
  }
  bar.append(el('div', '', { flex: '1' }));
  panel.append(bar);
  const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '14px', alignItems: 'start' });
  const leftCol = el('div', '', { minWidth: '0' });
  const rightCol = el('div', '', { minWidth: '0' });
  cols.append(leftCol, rightCol);
  // 見出し：一枚絵と記録
  const head = el('div', '', { display: 'flex', gap: '12px', alignItems: 'flex-start', marginBottom: '10px' });
  const art = el('canvas', '', { width: '120px', height: '156px', flexShrink: '0', borderRadius: '10px', background: '#1a1222' });
  art.width = 120;
  art.height = 156;
  void withSpriteFallback(loadPortrait)(race).then((img) => {
    if (!img) return;
    const g = art.getContext('2d');
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (isSpriteArt(img)) {   // 一枚絵が無い子：ドット絵を、まるごと
      const k = Math.min(120 / iw, 150 / ih);
      g.imageSmoothingEnabled = k < 1;
      g.drawImage(img, (120 - iw * k) / 2, 153 - ih * k, iw * k, ih * k);
      return;
    }
    const s = Math.max(120 / iw, 156 / ih);
    g.drawImage(img, (120 - iw * s) / 2, 0, iw * s, ih * s);
  }).catch(() => {});
  const info = el('div', '', { flex: '1', minWidth: '0' });
  if (unit.elite) {
    const ids = unit.elite.traits ?? [unit.elite.trait];
    info.append(el('div', `エリート：HP ×${(1 / B.elite.toughMul).toFixed(1)}`, { color: '#ffd36b', fontWeight: 'bold' }));
    for (const id of ids) {
      const T = B.elite.traits[id];
      if (T) info.append(el('div', `${T.name}：${T.desc}`, { color: '#ffe9b0', fontSize: '12px' }));
    }
    info.append(el('div', '', { marginBottom: '8px' }));
  }
  { const st = styleOf(race); if (st) row(info, '戦い方', `${st.icon} ${st.name}（${st.desc}）`, '#9fe3ff'); }
  const score = getMarkScore(p, race);
  if (score > 0) row(info, 'カモ度', `${score}（${MARK_TIER_NAMES[markTier(score, B)]}）`, score >= B.learning.tiers.familiar ? PINK : '#fff0f7');
  const wk = weakTo(p, race);
  if (wk > 1.0001) row(info, 'この子への弱さ', `吸われる量 ×${wk.toFixed(2)}`, PINK);
  if (p.drainedBy?.[race] >= 1) row(info, '吸われた経験値', expText(p.drainedBy[race]), '#d7b5ff');
  { const t = tasteOf(race); row(info, '好み', `${t.label}（${t.desc}）`, '#ffd36b'); }
  if (edgeLevelOf(p, race) > 0) row(info, '焦らしの腕前', edgeMasteryText(p, race, B), '#ffd36b');
  const cid = conditionOfRace(race);
  if (cid) {
    const gauge = save.currentRun.heroStatus?.gauges?.[cid] ?? 0;
    const st = p.conditioning?.[cid]?.stage ?? 0;
    row(info, '蓄積デバフ', `${CONDITIONS[cid].name}　${gauge.toFixed(1)} / ${B.conditioning.max}${st >= 5 ? `　永続 V「${STAGE5_NAMES[cid]}」` : st ? `　永続 ${PERMANENT_STAGE_NAMES[st]}` : ''}`, st ? PINK : '#fff0f7');
    if (st >= 5) row(info, '虜の刻印', STAGE5_EFFECT, PINK);
  }
  for (const text of memoryLines(p, race)) row(info, '覚えていること', text, PINK);
  head.append(art, info);
  leftCol.append(head);
  panel.append(cols);

  // チャームポイントと柔らかさ
  const soft = card('チャームポイント');
  for (const s of buildSoftnessList(race, B, p)) {
    const e = softnessEffects(s.value, B);
    const c = softCrit(race, s.attr, B, p);
    const r = row(soft, `${s.label}（${s.tierName}）`, `吸われる量 +${Math.round((e.drainMul - 1) * 100)}%・クリティカル +${Math.round(c.chance * 100)}%`, ATTRS[s.attr]?.color ?? '#fff');
    r.style.gridTemplateColumns = '190px 1fr';   // 部位の名前と柔らかさは、折り返さない
    r.firstChild.prepend(softHeartsEl(softHearts(s.value, B), s.tier === 'melting'));
  }
  leftCol.append(soft);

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
    const learned = kind === '上位' ? (unit.advancedSkillUnlocked ? '' : '（まだ使わない）')
      : kind === '最上位' ? (combat.ultimateReady(unit) ? '' : `（Lv${B.ultimate.minLevel} から）`) : '';
    const name = `${DEFEAT_SKILLS[sid]?.name ?? sid}${evolved ? '・改' : ''}`;
    const box = el('div', '', { padding: '6px 0', borderTop: '1px solid rgba(255,190,225,.12)' });
    const top = el('div', '', { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' });
    top.append(
      el('span', kind, { fontSize: '12px', color: kind === '最上位' ? '#ffd36b' : '#bba', minWidth: '34px', fontWeight: kind === '最上位' ? 'bold' : 'normal' }),
      el('span', name, { fontWeight: 'bold', color: evolved ? PINK : '#fff' }),
      el('span', ATTRS[sdef.attr]?.label ?? '', { color: ATTRS[sdef.attr]?.color ?? '#fff', fontSize: '12px' }),
      el('span', learned, { fontSize: '12px', color: '#cbbbd0' })
    );
    box.append(top);
    for (const line of skillLines(sid, race, p, B, enemyLevelDrainMul(unit.level, B), combat?.defMul?.({ e: unit, skillId: sid }) ?? 1)) box.append(el('div', line, { fontSize: '12px', color: '#9fe3ff', marginLeft: '42px' }));
    skills.append(box);
  }
  rightCol.append(skills);

  bar.append(closeButton(() => done()));
  const done = () => {
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => {
    if (ev.key === 'Escape' || isKey('inspect', ev.code)) {
      ev.preventDefault();
      ev.stopPropagation();
      done();
    }
  };
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) done(); });
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return root;
}
