// File: tools/sim/watch.mjs
// 自動プレイの見張り（2026-12-24）：「あり得ない状態」を、毎コマ見て記録する。npm run sim -- --check
//   数が壊れた（NaN・範囲の外）・壁の中や同じマスに 2 人・拘束している子がいない・同じ所から進めない・セーブに書けない値・例外
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

export function createWatch() {
  const found = new Map();   // 種類 → { n, first }
  let runNo = 0;

  function report(kind, detail, at) {
    const f = found.get(kind);
    if (f) { f.n += 1; f.runs.add(runNo); return; }
    found.set(kind, { n: 1, runs: new Set([runNo]), first: `${at} ${detail}` });
  }

  /** セーブに書けない値（NaN・無限大・関数・循環）を探す */
  function walkSave(o, path, at, seen, depth = 0) {
    if (o === null || o === undefined) return;
    const t = typeof o;
    if (t === 'number') { if (!Number.isFinite(o)) report(`セーブの数が壊れている：${path.replace(/\d+/g, '#')}`, `${path}=${o}`, at); return; }
    if (t === 'function' || t === 'symbol' || t === 'bigint') { report(`セーブに書けない値：${path.replace(/\d+/g, '#')}`, t, at); return; }
    if (t !== 'object') return;
    if (seen.has(o)) { report(`セーブの中で、輪になっている：${path.replace(/\d+/g, '#')}`, '', at); return; }
    if (o instanceof Map || o instanceof Set) { report(`セーブに書けない値：${path.replace(/\d+/g, '#')}`, o.constructor.name, at); return; }
    if (depth > 40) return;
    seen.add(o);
    for (const k of Object.keys(o)) walkSave(o[k], path ? `${path}.${k}` : k, at, seen, depth + 1);
    seen.delete(o);
  }

  function start({ exp, combat, save, run }) {
    runNo = run;
    let lastRp = save.persistent.rp ?? 0;
    let lastTurn = -1; let stillSec = 0; let sec = 0; let nextSave = 0; let climaxSec = 0; let choiceSec = 0; let bindSec = 0;
    const deadFor = new Map();
    return {
      tick(dt) {
        sec += dt;
        const h = exp.hero; const hs = combat.hs; const cr = save.currentRun;
        const at = `[${runNo} 回目・${cr.stageId} ${cr.floor} 階・${sec.toFixed(1)} 秒・${exp.turnCount} ターン]`;
        const rp = save.persistent.rp ?? 0;
        if (!fin(rp) || rp < lastRp) report('冒険中に雪辱ポイントが減った', `${lastRp} → ${rp}`, at);
        lastRp = rp;
        for (const k of ['mp', 'maxMp', 'mana', 'maxMana', 'level', 'exp']) if (hs[k] != null && !fin(hs[k])) report(`主人公の ${k} が数でない`, String(hs[k]), at);
        if (!fin(hs.mana) || !(hs.maxMana > 0)) report('魔力の値が不正', `${hs.mana}/${hs.maxMana}`, at);
        if (hs.mp > hs.maxMp + 1e-6) report('我慢が最大を超えた', `${hs.mp}/${hs.maxMp}`, at);
        if (hs.mana < 0 || hs.mana > hs.maxMana) report('魔力が範囲外', `${hs.mana}/${hs.maxMana}`, at);
        if (hs.mp < 0) report('我慢がマイナス', `${hs.mp}`, at);
        if ((hs.exp ?? 0) < 0) report('経験値がマイナス', `${hs.exp}`, at);
        if ((hs.level ?? 1) < 1) report('レベルが 1 より下', `${hs.level}`, at);
        if (hs.level != null && !Number.isInteger(hs.level)) report('レベルが整数でない', `${hs.level}`, at);
        const den = combat.expDensity(); if (!fin(den) || den < 0) report('濃さが壊れている', `${den}`, at);
        if (!fin(cr.gold ?? 0) || (cr.gold ?? 0) < 0) report('お金が壊れている', `${cr.gold}`, at);
        // ---- 進めない ----
        const idle = !combat.bound && !combat.climax.isClimax() && !combat.choice && !combat.encore && !exp.defeatSeq && !combat.defeated;
        if (exp.turnCount !== lastTurn || !idle) { stillSec = 0; } else stillSec += dt;
        if (stillSec > 45) { report('拘束も選択肢も無いのに、45 秒ターンが進まない', JSON.stringify({ hero: h && [h.tx, h.ty], busy: exp.busySec, phase: exp.phaseBusy?.(), stun: combat.stunTurns, dir: combat.director.busy() }), at); stillSec = 0; }
        climaxSec = combat.climax.isClimax() ? climaxSec + dt : 0;
        if (climaxSec > 120) { report('絶頂の場面が 120 秒終わらない', '', at); climaxSec = 0; }
        choiceSec = combat.choice ? choiceSec + dt : 0;
        if (choiceSec > 60) { report('選択肢が 60 秒閉じない', JSON.stringify(Object.keys(combat.choice)), at); choiceSec = 0; }
        bindSec = combat.bound ? bindSec + dt : 0;
        if (bindSec > 420) { report('拘束が 7 分続いた', JSON.stringify(combat.bound.binders?.map((b) => b.skillId)), at); bindSec = 0; }
        // ---- 拘束 ----
        if (combat.bound) {
          const bs = combat.bound.binders ?? [];
          if (!bs.length) report('拘束しているのに、相手がいない', '', at);
          for (const b of bs) {
            const u = b.unit;
            if (!u) report('拘束の相手が、見つからない', JSON.stringify({ skill: b.skillId }), at);
            else if (!exp.units.includes(u)) report(`拘束の相手が、マップにいない`, `${u.name} ${b.skillId}`, at);
            else if (u.hp <= 0 && !combat.climax.isClimax()) report('倒れた子が、拘束を続けている', `${u.name} ${b.skillId}`, at);
          }
        }
        // ---- マップの上 ----（ターンが進んだときだけ）
        if (exp.turnCount !== lastTurn) {
          lastTurn = exp.turnCount;
          const cell = new Map();
          for (const u of exp.units) {
            if (!Number.isInteger(u.tx) || !Number.isInteger(u.ty)) { report('いる場所が、整数でない', `${u.name} ${u.tx},${u.ty}`, at); continue; }
            if (u.maxHp && !fin(u.hp)) report('女の子などの HP が数でない', `${u.name} ${u.hp}`, at);
            if (u.kind === 'enemy' && u.hp > u.maxHp + 1e-6) report('女の子の HP が最大を超えた', `${u.name} ${u.hp}/${u.maxHp}`, at);
            const down = u.kind === 'enemy' && u.hp <= 0;
            const d = down ? (deadFor.get(u.id) ?? 0) + 1 : 0; deadFor.set(u.id, d);
            if (d === 12) report('倒れた子が、12 ターン残っている', `${u.name}`, at);
            if (down) continue;
            if (!exp.map.isWalkable(u.tx, u.ty)) report(`歩けないマスにいる（${u.kind}）`, `${u.name}(${u.speciesId ?? u.id}) ${u.tx},${u.ty} tile=${exp.map.tileAt(u.tx, u.ty)}`, at);
            const k = `${u.tx},${u.ty}`; const o = cell.get(k);
            if (o) report(`同じマスに 2 人（${[o.kind, u.kind].sort().join('・')}）`, `${o.name}(${o.speciesId ?? o.id}) と ${u.name}(${u.speciesId ?? u.id}) ${k}${combat.bound ? ' 拘束中' : ''}`, at);
            else cell.set(k, u);
          }
          if (new Set(exp.units.map((u) => u.id)).size !== exp.units.length) report('同じ ID の子が 2 人いる', exp.units.map((u) => u.id).join(','), at);
          if (h && !exp.units.includes(h)) report('主人公が、マップの一覧にいない', '', at);
        }
        if (sec >= nextSave) { nextSave = sec + 3; walkSave(save, '', at, new Set()); }
      }
    };
  }

  function crash(e, run) {
    runNo = run;
    const where = String(e?.stack ?? e).split('\n').slice(1, 6).map((l) => l.trim().replace(/^at /, '').replace(/file:\/\/\/.*?\/M_dangeon\//, '')).join(' ← ');
    report(`例外：${e?.message}`, where, `[${run} 回目]`);
  }

  function print(log = console.log) {
    if (!found.size) { log('見張り：問題なし'); return 0; }
    log(`見張り：${found.size} 種類`);
    for (const [k, f] of [...found].sort((a, b) => b[1].runs.size - a[1].runs.size)) log(`  ✗ ${k}（${f.n} 回・${f.runs.size} 冒険） はじめ：${f.first}`);
    return found.size;
  }
  return { start, crash, print, found };
}
