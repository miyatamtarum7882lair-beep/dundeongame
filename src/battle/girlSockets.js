// File: src/battle/girlSockets.js
// 奪った力の枠（2026-11-29。docs/skill-web.md「奪った力の枠」）。
//   女の子のウェブには、ゾーンごとに 1 つずつ（1 人 3 つ）、最初から空いた枠がある（ui/webDraw.js の GIRL_BASE の S0）。
//   こぼれた能力（勇者のウェブのノード・スキル・レアスキル）を女の子が拾うと、その力が枠に宿る（永続）。
//     どの枠か：勇者のウェブのゾーンと同じ（武器 → チャームポイントの枠・心 → 系統の枠・道具と探索 → 固有の枠）。
//       レアスキルは武器の枠、スキル（冒険の技能）は固有の枠。その枠が埋まっていれば、空いた枠へ。どこも埋まっていれば、上書き
//     同じ力をもう一度拾うと、段が上がる（maxLv まで）
//   効き目（段ごと）：武器の枠 吸う量 ↑（レアスキルなら絶頂の瞬間も）／心の枠 絶頂の瞬間 ↑／固有の枠 拾うと育つ・遠くのこぼれに気づく（スキルなら、当たると目が離せない）
//   拠点の「織り直しの祭壇」で、雪辱ポイントを払って取り返せる（枠は空に戻る）
//   保存：persistent.girlSockets[子の ID] = [枠 0, 枠 1, 枠 2]（{ kind, id, name, lv } か null）
export const SOCKET_ZONES = ['charm', 'cruel', 'tease'];
const LABEL = { charm: '武器の力', cruel: '心の力', tease: '道具と探索の力' };

/** その子の枠（3 つ。空は null） */
export function socketsOf(p, speciesId) {
  const s = p?.girlSockets?.[speciesId];
  return [0, 1, 2].map((i) => s?.[i] ?? null);
}

/** 拾った力が、どの枠に宿るか（勇者のウェブのゾーン） */
export function socketZoneOf(kind, id) {
  if (kind === 'rare') return 'charm';
  if (kind === 'skill') return 'tease';
  const m = /^(charm|cruel|tease)/.exec(String(id));
  return m ? m[1] : 'tease';
}

/** 枠の中身の効き目 */
export function socketEffectsOf(entry, i) {
  if (!entry) return [];
  const lv = entry.lv ?? 1;
  if (i === 0) return [{ kind: 'mul', key: 'drain', value: 1 + 0.06 * lv }, ...(entry.kind === 'rare' ? [{ kind: 'mul', key: 'climaxDrain', value: 1 + 0.06 * lv }] : [])];
  if (i === 1) return [{ kind: 'mul', key: 'climaxDrain', value: 1 + 0.08 * lv }];
  return [{ kind: 'pickMul', value: 1 + 0.2 * lv }, { kind: 'pickReach', add: lv }, ...(entry.kind === 'skill' ? [{ kind: 'onHit', skills: 'any', status: 'feinted', turns: 1, chance: 0.12 * lv }] : [])];
}

/** 枠の説明 */
export function socketDesc(entry, i) {
  if (!entry) return `空いた枠（${LABEL[SOCKET_ZONES[i]]}）：主人公からこぼれた能力を、この子が拾うと、ここに宿る`;
  const lv = entry.lv ?? 1;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const what = i === 0 ? `吸う量 +${pct(0.06 * lv)}${entry.kind === 'rare' ? `・絶頂の瞬間 +${pct(0.06 * lv)}` : ''}`
    : i === 1 ? `絶頂の瞬間 +${pct(0.08 * lv)}`
      : `拾うと ×${(1 + 0.2 * lv).toFixed(1)} で育つ・${lv} マス遠くのこぼれに気づく${entry.kind === 'skill' ? `・当たると ${pct(0.12 * lv)} で目が離せない` : ''}`;
  return `主人公から奪った「${entry.name}」（${lv} 段）：${what}`;
}

/** 画面用：枠 3 つ（ui/webDraw.js の webNodeInfo が使う） */
export function socketsView(p, speciesId) {
  return socketsOf(p, speciesId).map((s, i) => ({
    name: s ? `奪った「${s.name}」` : '空いた枠', desc: socketDesc(s, i), effects: socketEffectsOf(s, i), icon: s ? 'passive' : 'stat', got: Boolean(s), lv: s?.lv ?? 0
  }));
}

/** その子の、枠の効き目すべて（battle/skillTree.js の treeEffects に足す。周回では強くならない） */
export function socketEffects(p, speciesId) {
  return socketsOf(p, speciesId).flatMap((s, i) => socketEffectsOf(s, i));
}

/**
 * 拾った力を、枠に宿す。{ slot, entry, upgraded, replaced }（宿らなければ null）
 * @param {{ kind: 'node'|'skill'|'rare', id: string, name: string }} src
 */
export function socketTake(p, speciesId, src, maxLv = 3) {
  if (!p || !speciesId || !src?.id) return null;
  p.girlSockets ??= {};
  const list = (p.girlSockets[speciesId] ??= [null, null, null]);
  const want = SOCKET_ZONES.indexOf(socketZoneOf(src.kind, src.id));
  // 同じ力：段が上がる
  const same = list.findIndex((s) => s && s.kind === src.kind && s.id === src.id);
  if (same >= 0) {
    list[same].lv = Math.min(maxLv, (list[same].lv ?? 1) + 1);
    return { slot: same, entry: list[same], upgraded: true };
  }
  let slot = !list[want] ? want : list.findIndex((s) => !s);
  const replaced = slot < 0 ? list[want] : null;
  if (slot < 0) slot = want;
  list[slot] = { kind: src.kind, id: src.id, name: src.name, lv: 1 };
  return { slot, entry: list[slot], replaced };
}

/** 取り返す値段（段ごと） */
export function socketReclaimCost(entry, B) {
  return entry ? (B.webTrade?.socketCost ?? 80) * (entry.lv ?? 1) : 0;
}

/** 取り返す（雪辱ポイントを払う。枠は空に戻る） */
export function socketReclaim(p, speciesId, i, B) {
  const list = p?.girlSockets?.[speciesId];
  const s = list?.[i];
  if (!s) return { ok: false, message: 'この枠は空いている' };
  const cost = socketReclaimCost(s, B);
  if ((p.rp ?? 0) < cost) return { ok: false, message: `雪辱ポイントが足りない（${cost} 必要）` };
  p.rp -= cost;
  list[i] = null;
  return { ok: true, cost, name: s.name };
}
