// File: src/data/statusEffects.js
// 通常デバフ（状態異常・蓄積デバフ）の効果を、文章にする。右下の状態欄にカーソルを合わせたときの説明（ui/statusPanel.js）。
// 数値は data/conditioning.js（STATUSES / CONDITIONS）と balance.js の conditioning から読むので、調整してもずれない。
import { STATUSES, CONDITIONS } from './conditioning.js';
import { ENEMIES_BY_ID, ATTRS } from './enemies.js';

const pct = (x) => `${Math.round(Math.abs(x) * 100)}%`;

// 数値では表せない、その状態だけの効果
const SPECIAL = {
  condensed: '何かが当たると、溜まったものが暴発する',
  handLed: '攻撃すると、ときどきチャームポイントに触れてしまう（ダメージ無し）',
  footTamed: '歩くと、転ぶことがある',
  weakExposed: '弱いところを見抜かれている',
  dreamFog: '視界が、桃色の霧でせばまる'
};

/** 状態異常（STATUSES）の効果の行 */
export function statusEffectLines(id) {
  const d = STATUSES[id];
  if (!d) return [];
  const lines = [];
  if (SPECIAL[id]) lines.push(SPECIAL[id]);
  if (d.stun) lines.push(`${d.stun} ターン、動けない`);
  const m = d.mult ?? {};
  if (m.evade != null) lines.push(m.evade === 0 ? '敵の技を、まったくかわせない' : `かわす力 -${pct(1 - m.evade)}`);
  if (d.def) lines.push(`防御力 ${d.def > 0 ? '+' : ''}${d.def}`);
  const exp = (m.drainTaken ?? 1) * (m.expTaken ?? 1);
  if (exp !== 1) lines.push(`吸われる経験値 +${pct(exp - 1)}`);
  if (m.escapeNeed != null) lines.push(`抜け出すのに要るもがき +${pct(m.escapeNeed - 1)}`);
  if (m.attack != null) lines.push(`攻撃力 -${pct(1 - m.attack)}`);
  if (d.touchChance) lines.push(`攻撃すると、${pct(d.touchChance)} でチャームポイントに触れてしまう`);
  if (m.struggle != null) lines.push(`もがく力 -${pct(1 - m.struggle)}`);
  if (d.mpLeak) lines.push(`毎ターン、我慢が ${pct(d.mpLeak)} ゆるむ`);
  if (d.backBind) lines.push(`背後から拘束されやすい${d.attrs?.length ? `（${d.attrs.map((a) => ATTRS[a]?.label ?? a).join('・')}）` : ''}`);
  if (d.lure) lines.push('印を付けた子が、どこにいても追ってくる');
  if (d.condTick) lines.push(`毎ターン「${CONDITIONS[d.condTick.id]?.name ?? d.condTick.id}」が溜まる`);
  if (d.consumeOnBind) lines.push('次の拘束が、とても重くなる');
  if (!lines.length) lines.push('見た目には分からないが、何かが効いている');
  return lines;
}

/** 蓄積デバフ（CONDITIONS）の効果の行。cfg は balance.js の conditioning、value はいまの溜まり具合 */
export function conditionEffectLines(id, cfg, value = 0) {
  const d = CONDITIONS[id];
  if (!d) return [];
  const src = ENEMIES_BY_ID[d.source]?.name ?? d.source;
  const onset = STATUSES[d.onsetStatus];
  const lines = [`${src}の技・拘束で溜まる`];
  if (onset) lines.push(`${cfg.onsetAt}：「${onset.name}」${d.onsetTurns} ターン`, ...statusEffectLines(d.onsetStatus).map((l) => `　└ ${l}`));
  // 発症している間は、その子の技・拘束が強くなる（battle/conditioning.js の boost と同じ式：1 + boost × (溜まり - warnAt + 1)）
  const b = d.boost ?? {};
  if (b.drain || b.escape) {
    const k = (v) => Math.max(0, v - cfg.warnAt + 1);
    const at = value >= cfg.onsetAt ? value : cfg.onsetAt;
    const parts = [];
    if (b.drain) parts.push(`吸われる量 +${pct(b.drain * k(at))}`);
    if (b.escape) parts.push(`要るもがき +${pct(b.escape * k(at))}`);
    lines.push(value >= cfg.onsetAt
      ? `発症中：${src}から ${parts.join('・')}`
      : `発症すると、${src}から ${parts.join('・')}`);
  }
  lines.push(`${cfg.permanentOnsets} 回発症すると、永続段階 +1`);
  if (d.hint) lines.push(`対策：${d.hint}`);
  return lines;
}
