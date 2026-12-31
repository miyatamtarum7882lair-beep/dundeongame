// File: tools/se/comparePage.mjs
// 前と後の音を、並べて聞くページ（2026-12-31。tools/se-scene.mjs --page）：場面ごとに「前」「後」「前 → 後」
//   利用者が耳で確かめるための 1 枚。同じフォルダの wav だけを使う（外の物は読まない）。1 度に鳴るのは、1 つだけ
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * @param {{ name: string, items: { title: string, before?: string|null, after?: string|null, note?: string }[] }[]} groups before・after は、同じフォルダの wav の名前
 */
export function comparePage(groups) {
  const row = (x) => {
    const b = x.before && `<button data-play="${esc(x.before)}">前</button>`, a = x.after && `<button class="now" data-play="${esc(x.after)}">${x.before ? '後' : '聞く'}</button>`;
    const both = x.before && x.after ? `<button data-play="${esc(x.before)}" data-then="${esc(x.after)}">前 → 後</button>` : '';
    return `<li><div class="t">${esc(x.title)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</div><div class="b">${b || ''}${a || ''}${both}</div><div class="bar"><i></i></div></li>`;
  };
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>効果音の聞き比べ</title>
<style>
  :root { color-scheme: dark; --bg: #1b1220; --card: #271a2e; --line: #46304f; --text: #f6e9f2; --sub: #c3a9bd; --pink: #ff8fc0; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px 16px 64px; background: var(--bg); color: var(--text); font: 16px/1.6 "Yu Gothic UI", "Meiryo", sans-serif; }
  main { max-width: 820px; margin: 0 auto; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 16px; margin: 32px 0 8px; color: var(--pink); }
  p { margin: 0; color: var(--sub); }
  .top { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: end; justify-content: space-between; }
  .top label { display: flex; align-items: center; gap: 8px; color: var(--sub); }
  .top input { accent-color: var(--pink); }
  ul { list-style: none; margin: 0; padding: 0; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }
  li { position: relative; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; justify-content: space-between; padding: 10px 14px; background: var(--card); }
  li + li { border-top: 1px solid var(--line); }
  .t { flex: 1 1 300px; min-width: 0; }
  small { display: block; color: var(--sub); font-size: 13px; }
  .b { display: flex; gap: 8px; }
  button { font: inherit; color: var(--text); background: transparent; border: 1px solid var(--line); border-radius: 8px; padding: 5px 16px; min-width: 64px; cursor: pointer; }
  button.now { border-color: var(--pink); }
  button:hover { background: #372440; }
  button[aria-pressed="true"] { background: var(--pink); border-color: var(--pink); color: #2a0f1e; }
  button:focus-visible, input:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; }
  .bar i { display: block; height: 100%; width: 0; background: var(--pink); }
</style>
</head>
<body>
<main>
  <div class="top">
    <div><h1>効果音の聞き比べ</h1><p>前：直す前　後：いま</p></div>
    <label>音量 <input id="vol" type="range" min="0" max="1" step="0.01" value="0.8"></label>
  </div>
${groups.map((g) => `  <h2>${esc(g.name)}</h2>\n  <ul>\n${g.items.map((x) => `    ${row(x)}`).join('\n')}\n  </ul>`).join('\n')}
</main>
<script>
  // 1 度に 1 つだけ。もう一度押すと、止まる
  const audio = new Audio(), vol = document.getElementById('vol');
  let on = null, next = null;
  audio.volume = vol.value;
  vol.oninput = () => { audio.volume = vol.value; };
  const bar = (b) => b.closest('li').querySelector('.bar i');
  const stop = () => { audio.pause(); if (on) { on.setAttribute('aria-pressed', 'false'); bar(on).style.width = '0'; } on = next = null; };
  const start = (file) => { audio.src = encodeURIComponent(file); audio.play().catch(stop); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-play]');
    if (!b) return;
    const same = on === b;
    stop();
    if (same) return;
    on = b;
    next = b.dataset.then || null;
    b.setAttribute('aria-pressed', 'true');
    start(b.dataset.play);
  });
  audio.ontimeupdate = () => { if (on && audio.duration) bar(on).style.width = (100 * audio.currentTime / audio.duration) + '%'; };
  audio.onended = () => { if (next) { const f = next; next = null; setTimeout(() => on && start(f), 350); } else stop(); };
</script>
</body>
</html>
`;
}
