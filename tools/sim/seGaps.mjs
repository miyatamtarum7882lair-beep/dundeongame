// File: tools/sim/seGaps.mjs
// 「画面に出たのに、音が無かった」場面を数える（2026-12-29。npm run sim -- --se-gaps）
//   札（callout）・知らせ（log）・技の名前が出たときに、前後 0.4 秒に、ひとつも効果音が鳴っていないものを、種類ごとに出す
//   いっしょに、よく鳴った音も数える（質を上げる順を決めるため）
//   ui の側で足している音（我慢が減った ui/lossAudio.js・経験値 app/wire/drains.js・ボタン）は、ここでは数えない。札は、その場面の要なので、音があるのがふつう
const SPAN = 0.4;
const bare = (s) => String(s ?? '').replace(/[0-9０-９.+×%％−-]+/g, '#').slice(0, 24);

export function createSeGaps() {
  const rows = new Map(), played = new Map();
  const note = (key, silent) => { const r = rows.get(key) ?? { n: 0, silent: 0 }; r.n += 1; if (silent) r.silent += 1; rows.set(key, r); };
  return {
    /** 1 回の冒険に付ける。now()：ゲームの中の秒 */
    attach(combat, now) {
      let wait = [];
      const heard = [];
      const emit = combat.emit.bind(combat);
      combat.emit = (type, ...a) => {
        const t = now(), p = a[0];
        if (type === 'se') { heard.push(t + (p?.delay ?? 0)); const id = Array.isArray(p?.id) ? p.id[0] : p?.id; played.set(id, (played.get(id) ?? 0) + 1); }
        else if (type === 'fx' && p?.type === 'callout' && p.text) wait.push({ t: t + (p.delay ?? 0), key: `札「${bare(p.text)}」` });
        else if (type === 'log') wait.push({ t, key: `知らせ ${a[0]}` });
        else if (type === 'heroExpDrained') heard.push(t);
        return emit(type, ...a);
      };
      return () => {   // コマごと
        const t = now();
        if (!wait.length || wait[0].t > t - 1.2) return;
        const old = wait.filter((w) => w.t <= t - 1.2);
        wait = wait.filter((w) => w.t > t - 1.2);
        for (const w of old) note(w.key, !heard.some((h) => Math.abs(h - w.t) <= SPAN));
        while (heard.length && heard[0] < t - 6) heard.shift();
      };
    },
    report(limit = 60) {
      const list = [...rows].map(([k, r]) => ({ k, ...r, part: r.silent / r.n })).filter((r) => r.silent >= 2 && r.part >= 0.5).sort((a, b) => b.silent - a.silent);
      console.log(`\n音の無かった場面（${list.length} 種類）`);
      for (const r of list.slice(0, limit)) console.log(`  ${String(r.silent).padStart(5)} / ${String(r.n).padEnd(5)} ${r.k}`);
      const top = [...played].sort((a, b) => b[1] - a[1]);
      console.log(`\nよく鳴った音（${top.length} 種類）：${top.slice(0, 70).map(([id, n]) => `${id} ${n}`).join('・')}`);
    }
  };
}
