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
 * 短く書いた台詞から、いつもの形を作る
 *   c：誘い [intro, 断る札, 受ける札, 断られた, 受けた, 迷った] ／ sp：出会い ／ bind・idle・drain・climax・defeat：台詞の列 ／
 *   low：我慢が少ない ／ fam：再会（3 つ） ／ hit・killed：叩かれた・倒された
 */
export function D({ c, sp, bind, idle, drain, climax, defeat, low, fam, hit, killed, req = ['こっちへ'], sys = {} }) {
  return {
    choice: { intro: c[0], resistLabel: c[1], acceptLabel: c[2], resistLine: c[3], acceptLine: c[4], timeoutLine: c[5] },
    speech: sp,
    lines: {
      complete: climax[0], bind, idle, request: req, requestAccept: c[4], requestRefuse: c[3],
      climaxStart: climax, drain, defeat, lowMp: low, ultBind: [bind[0]], danger: req[0],
      familiar: fam.map((x) => [x]), climax_bind: [climax[climax.length - 1]]
    },
    sys: { hit, killed, ...sys }
  };
}
