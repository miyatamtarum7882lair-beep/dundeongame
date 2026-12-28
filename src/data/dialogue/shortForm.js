// File: src/data/dialogue/shortForm.js
// 台詞の短い書き方（ステージ 3〜5 の表で使う）

/** 技の表（STAGE*_TABLE の 1 人ぶん）から、技の台詞（skillLines）を作る */
export function skillLinesOf(entry) {
  const out = {};
  for (const [sid, , , kind, line] of entry.skills) {
    if (!line) continue;
    const list = Array.isArray(line) ? line : [line];
    out[sid] = ['big', 'ult', 'center', 'sig'].includes(kind) ? { windup: list[0], use: list } : { use: list };
  }
  return out;
}

/**
 * 足した台詞（stage4More.js・stage5More.js。2026-12-28）を、もとの台詞につなぐ
 *   技の台詞・場面の台詞は、もとの並びの後ろに足す。req・dgr は、もとの「こっちへ」と入れ替える
 *   絶頂の拘束・言い切り（ultBind・complete・climax_bind）は、もとのまま
 */
export function mergeMore(entry, more) {
  if (!more) return entry;
  const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const skillLines = { ...entry.skillLines };
  for (const [sid, extra] of Object.entries(more.sk ?? {})) {
    const base = skillLines[sid];
    const use = [...list(base?.use), ...extra];
    skillLines[sid] = !base || base.windup ? { windup: use, use } : { use };   // もとの台詞が無いのは、予告のある看板の技（sig）だけ
  }
  // 誘いの技（ステージ 4・5 の子は、選択肢を出さずに、ふつうの技として当たる）：言い出しも、技の台詞に足す。req は、負けたことのある人・誘いに乗ってくれた人へ（speechFor）
  const ask = entry.choice?.skillId;
  if (ask && more.c) skillLines[ask] = { use: [...list(skillLines[ask]?.use), ...more.c] };
  const L = entry.lines;
  const lines = { ...L, lowMp: [...list(L.lowMp), ...(more.low ?? [])], request: more.req ?? L.request, danger: more.dgr ?? L.danger };
  for (const k of ['idle', 'bind', 'drain', 'mid', 'defeat']) if (more[k]) lines[k] = [...list(L[k]), ...more[k]];
  if (more.fam) lines.familiar = L.familiar.map((tier, i) => [...tier, ...(more.fam[i] ?? [])]);
  const sys = { ...entry.sys };
  for (const [k, extra] of Object.entries({ ...more.sys, ...(more.hit ? { hit: more.hit } : {}) })) sys[k] = [...list(sys[k]), ...extra];
  return { ...entry, askAgain: more.req ?? null, choice: more.c ? { ...entry.choice, intros: more.c } : entry.choice, lines, skillLines, sys };
}

/**
 * 短く書いた台詞から、いつもの形を作る
 *   c：誘い [intro, 断る札, 受ける札, 断られた, 受けた, 迷った] ／ sp：出会い ／ bind・idle・drain・climax・defeat：台詞の列 ／
 *   low：我慢が少ない ／ fam：再会（3 つ。4 つめからは、3 つめと同じ段） ／ hit・killed：叩かれた・倒された
 */
export function D({ c, sp, bind, idle, drain, climax, defeat, low, fam, hit, killed, req = ['こっちへ'], sys = {} }) {
  return {
    choice: { intro: c[0], resistLabel: c[1], acceptLabel: c[2], resistLine: c[3], acceptLine: c[4], timeoutLine: c[5] },
    speech: sp,
    lines: {
      complete: climax[0], bind, idle, request: req, requestAccept: c[4], requestRefuse: c[3],
      climaxStart: climax, drain, defeat, lowMp: low, ultBind: [bind[0]], danger: req[0],
      familiar: [[fam[0]], [fam[1]], fam.slice(2)],   // 使う段は 3 つ（負けた回数）。4 つめからは、いちばん深い段で言う（2026-12-28：前は、一度も出ていなかった）
      climax_bind: [climax[climax.length - 1]]
    },
    sys: { hit, killed, ...sys }
  };
}
