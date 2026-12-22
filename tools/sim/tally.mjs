// File: tools/sim/tally.mjs
// 自動プレイの台帳（2026-12-22）：誘惑のひとつひとつに、乗ったか・断ったか・そのあとどうなったか。絶頂のひとつひとつに、種類・部位・子・隠れた種類。
//   「そのあと」は、答えてから WINDOW 秒（ゲーム内）。そのあいだに始まった拘束・シーン・絶頂は、終わるまで（MAX 秒まで）見る。
//   断ったあとも同じ長さを見るので、「乗らなくても、どうせ起きたこと」と比べられる
import { CLIMAX_KINDS, climaxLabel } from '../../src/data/climaxKinds.js';
import { SKILL_DEFS } from '../../src/data/skills.js';

const WINDOW = 25;
const MAX = 150;
export const OFFERS = { choice: '誘惑の選択肢', touch: '「触って？」', encore: 'おかわり', yield: '身を委ねる', press: '押し付ける', beg: 'おねだり' };
const YES = new Set(['accept', 'timeout']);

export function createTally({ exp, combat, stat, story = false }) {
  stat.offers = [];
  stat.climaxList = [];
  stat.floors = [];      // 階ごと：ターン・秒・拘束・絶頂・吸われた経験値・レベル
  stat.girls = {};       // 子ごと：出た数・拘束・絶頂・吸った経験値
  const open = [];
  const girl = (u) => (u?.speciesId ? (stat.girls[u.name] ??= { id: u.speciesId, seen: 0, bind: 0, climax: 0, exp: 0 }) : null);
  const met = new Set();
  let fl = null;
  const closeFloor = () => { if (!fl) return; fl.turns = (exp.turnCount ?? 0) - fl.turn0; fl.sec = Math.round(stat.sec - fl.sec0); fl.lvOut = hs().level; delete fl.turn0; delete fl.sec0; };
  const source = () => combat.solo?.units?.[0] ?? combat.bound?.binders?.[0]?.unit ?? null;
  const hs = () => combat.hs;
  const say = (t) => { if (story) console.log(`  ${String(Math.floor(stat.sec / 60)).padStart(2)}:${String(Math.floor(stat.sec % 60)).padStart(2, '0')} ${stat.floor}階 ${String(exp.turnCount ?? 0).padStart(3)}ターン　${t}`); };
  let scene = {};
  //   'soloScene' は聞かない：聞く人がいると「画面がある」扱いになり、シーンが、画面の合図を待って止まる（combatSolo.js の auto）
  const startSolo = combat.startSoloScene.bind(combat);
  combat.startSoloScene = (units, o = {}) => { scene = { name: o.kind === 'burst' ? '暴発' : o.skillName || label(o.skillId, units?.[0]) || o.kind }; return startSolo(units, o); };
  let seenT = 0;
  const label = (id, unit = null) => (id ? combat.skillLabel?.(id, unit ?? undefined) || SKILL_DEFS[id]?.name || id : '');

  combat.on('boundStart', () => {
    for (const o of open) o.bound = true;
    if (fl) fl.binds += 1;
    for (const b of combat.bound?.binders ?? []) { const g = girl(b.unit); if (g) g.bind += 1; }
    say(`拘束された（${combat.bound?.binders.map((b) => b.unit?.name).join('・') ?? ''}）`);
  });
  combat.on('boundEnd', ({ escaped } = {}) => say(escaped ? '抜け出した' : '拘束が終わった'));
  combat.on('heroExpDrained', ({ amount } = {}) => {
    for (const o of open) o.exp += amount ?? 0;
    if (fl) fl.exp += amount ?? 0;
    const g = girl(source());
    if (g) g.exp += amount ?? 0;
  });
  combat.on('climaxKind', ({ kind, sub = null, deep }) => {
    const units = combat.climaxBinders?.() ?? [];
    const row = {
      kind, sub, deep, begged: Boolean(combat.solo?.begged || combat.bound?.begged), all: combat._climaxMatches ?? [kind], attr: (combat.bound ? units[0]?.attr : combat.solo?.attr) ?? units[0]?.attr ?? null, way: combat.solo ? (scene.name || combat.solo.kind) : combat.bound ? label(combat.bound.binders?.[0]?.skillId, units[0]?.unit) : null, by: units[0]?.unit?.speciesId ?? null, name: units[0]?.unit?.name ?? null, n: units.length,
      scene: combat.bound ? 'bind' : combat.solo ? 'solo' : 'other', density: Math.round(combat.expDensity()), condense: Number((combat.bound?.condense ?? 0).toFixed(2)), rounds: combat.bound?.edgeRounds ?? 0, binders: combat.bound?.binders?.length ?? 0, floor: stat.floor,
      led: open.filter((o) => YES.has(o.answer)).map((o) => o.kind)
    };
    stat.climaxList.push(row);
    if (fl) fl.climaxes += 1;
    for (const b of units) { const g = girl(b.unit); if (g) g.climax += 1; }
    for (const o of open) { o.climax.push(kind); }
    const rest = row.all.filter((k) => k !== kind && k !== sub);
    say(`★ 絶頂〈${climaxLabel(kind, sub)}〉${row.name ?? ''}${rest.length ? `　隠れた：${rest.map((k) => CLIMAX_KINDS[k]?.label ?? k).join('・')}` : ''}`);
  });
  // 種類を決める瞬間に、当てはまったものを、ぜんぶ覚える
  const orig = combat.classifyClimax.bind(combat);
  combat.classifyClimax = () => { combat._climaxMatches = combat.climaxKindMatches(); return orig(); };
  exp.on('floorStart', () => {
    closeFloor();
    fl = { floor: stat.floor, terrain: stat.terrain ?? null, turn0: exp.turnCount ?? 0, sec0: stat.sec, lvIn: hs().level, binds: 0, climaxes: 0, exp: 0 };
    stat.floors.push(fl);
    say(`── ${stat.floor} 階 ──`);
  });

  return {
    offer(kind, unit, detail = null) {
      return { kind, by: unit?.speciesId ?? unit?.adv?.lewdAlly ?? null, name: unit?.name ?? null, detail, floor: stat.floor };
    },
    answer(row, answer) {
      if (!row) return;
      Object.assign(row, { answer, t: 0, lv: hs().level, mp: Number((hs().mp / Math.max(1, hs().maxMp)).toFixed(2)), bound: false, climax: [], exp: 0, defeat: false });
      stat.offers.push(row);
      open.push(row);
      say(`${OFFERS[row.kind]}（${row.name ?? ''}${row.detail ? `・${label(row.detail)}` : ''}）→ ${answer === 'accept' ? '乗った' : answer === 'timeout' ? '迷ううちに、時間切れ' : '断った'}（我慢 ${Math.round(row.mp * 100)}%）`);
    },
    tick(dt) {
      // 目に入った子を数える（1 秒に 1 回）
      seenT += dt;
      if (seenT >= 1) {
        seenT = 0;
        for (const u of exp.units) if (u.kind === 'enemy' && !met.has(u) && exp.map?.isVisible?.(u.tx, u.ty)) { met.add(u); const g = girl(u); if (g) g.seen += 1; }
      }
      for (let i = open.length - 1; i >= 0; i--) {
        const o = open[i];
        o.t += dt;
        const busy = Boolean(combat.bound || combat.solo || combat.climax.isClimax() || combat.rangedPull);
        if (o.t < WINDOW || (busy && o.t < MAX)) continue;
        this.close(o);
        open.splice(i, 1);
      }
    },
    close(o) { o.lvLost = Math.max(0, o.lv - hs().level); o.sec = Math.round(o.t); delete o.t; delete o.lv; },
    finish() {
      for (const o of open) { o.defeat = stat.outcome === 'defeat'; this.close(o); }
      open.length = 0;
      closeFloor();
      say(`おわり：${stat.outcome}`);
    }
  };
}

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');

/** 1 回ごとの結果をまとめる（tools/climax-audit.mjs も使う） */
export function summary(stats) {
  const cl = stats.flatMap((s) => s.climaxList ?? []);
  const count = (f, xs = cl) => { const o = {}; for (const c of xs) { const k = f(c); if (k != null) o[k] = (o[k] ?? 0) + 1; } return o; };
  const kinds = count((c) => c.kind);
  //   2026-12-22：2 つ重ねて名乗る。shown は、名前が出た回数（1 つめでも 2 つめでも）。pairs は、名乗りそのもの
  const shown = {};
  for (const c of cl) for (const k of [c.kind, c.sub]) if (k) shown[k] = (shown[k] ?? 0) + 1;
  const pairs = count((c) => climaxLabel(c.kind, c.sub));
  const hidden = {};
  const beatenBy = {};
  for (const c of cl) for (const k of c.all.filter((x) => x !== c.kind && x !== c.sub && x !== 'bind')) { hidden[k] = (hidden[k] ?? 0) + 1; (beatenBy[k] ??= {})[c.kind] = (beatenBy[k][c.kind] ?? 0) + 1; }
  // 散らばり：いくつの種類が、同じだけ出ているのと同じか（1 なら 1 種類だけ）
  const n = cl.length;
  const spread = (o) => { const m = Object.values(o).reduce((a, v) => a + v, 0); return m ? Math.exp(-Object.values(o).reduce((a, v) => a + (v / m) * Math.log(v / m), 0)) : 0; };
  const even = spread(kinds);
  const offers = {};
  for (const o of stats.flatMap((s) => s.offers ?? [])) {
    const side = YES.has(o.answer) ? 'yes' : 'no';
    const g = ((offers[o.kind] ??= { yes: [], no: [] })[side]);
    g.push(o);
  }
  return { runs: stats.length, clear: stats.filter((s) => s.outcome === 'clear').length, defeat: stats.filter((s) => s.outcome === 'defeat').length, timeout: stats.filter((s) => s.outcome === 'timeout').length,
    floor: avg(stats.map((s) => s.floor)), climaxes: n, kinds, shown, pairs, hidden, beatenBy, even, evenShown: spread(shown), evenPairs: spread(pairs), deep: cl.filter((c) => c.deep).length, attrs: count((c) => c.attr), scenes: count((c) => c.scene), ways: count((c) => c.way), girls: count((c) => c.name), led: count((c) => c.led[0] ?? 'none'), offers };
}

export function printSummary(s, title = '') {
  if (title) console.log(`\n■ ${title}`);
  console.log(`クリア ${pct(s.clear, s.runs)}・敗北 ${pct(s.defeat, s.runs)}・時間切れ ${pct(s.timeout, s.runs)}・到達 ${s.floor.toFixed(1)} 階・絶頂 1 回の冒険に ${(s.climaxes / Math.max(1, s.runs)).toFixed(1)} 回（深い ${pct(s.deep, s.climaxes)}）`);
  const list = (o, f = (k) => k) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${f(k)} ${pct(v, s.climaxes)}`).join('・') || 'なし';
  const kl = (k) => CLIMAX_KINDS[k]?.label ?? k;
  console.log(`  1 つめのしかた（散らばり ${s.even.toFixed(1)} 種類ぶん）：${list(s.kinds, kl)}`);
  console.log(`  名前が出た割合（2 つめも。散らばり ${s.evenShown.toFixed(1)} 種類ぶん）：${list(s.shown, kl)}`);
  console.log(`  名乗り（散らばり ${s.evenPairs.toFixed(1)} とおりぶん）：${Object.entries(s.pairs).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `〈${k}〉${pct(v, s.climaxes)}`).join(' ')}（${Object.keys(s.pairs).length} とおり）`);
  if (Object.keys(s.hidden).length) console.log(`  3 つめより下に隠れた：${Object.entries(s.hidden).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${kl(k)} ${v}（出た ${s.shown[k] ?? 0}）`).join('・')}`);
  console.log(`  場面：${list(s.scenes)}　部位：${list(s.attrs)}`);
  console.log(`  どうやって：${Object.entries(s.ways).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${v}`).join('・')}（${Object.keys(s.ways).length} とおり）`);
  console.log(`  子：${Object.entries(s.girls).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join('・')}（${Object.keys(s.girls).length} 人）`);
  const rows = [];
  for (const [k, g] of Object.entries(s.offers)) for (const [side, xs] of [['乗った', g.yes], ['断った', g.no]]) {
    if (!xs.length) continue;
    rows.push({ 誘い: OFFERS[k], 答え: side, 回数: xs.length, 拘束: pct(xs.filter((o) => o.bound).length, xs.length), 絶頂: pct(xs.filter((o) => o.climax.length).length, xs.length), 絶頂の数: avg(xs.map((o) => o.climax.length)).toFixed(2),
      レベル減: avg(xs.map((o) => o.lvLost)).toFixed(0), 敗北: pct(xs.filter((o) => o.defeat).length, xs.length) });
  }
  if (rows.length) console.table(rows);
}
