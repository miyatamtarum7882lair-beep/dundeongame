// 画面いっぱいの、透けない画面（勇者のウェブ・ウェブの地図・冒険の終わりの全体図・タイトル・誘惑の選択）が出ているあいだ、
// 下のマップは 1 画素も見えない。そのあいだ、マップを描かない（app/render.js の render。2026-12-19）。
//   登録するのは、body に付けた「position: fixed・inset: 0・透けない背景」の根だけ。
//   半分透ける画面（図鑑・仲間・掲示板 など）は、下のマップが見えるので、登録しない。
//   濃さを変えて出てくる画面（全体図）は、濃さが 1 になってから隠れた扱い（出てくる途中・消える途中は、マップを描く）
const covers = new Set();

/** 確かめ用（開発版の window.__game.worldCover）。off：隠れていても描く（前と同じ）／skipped：描かなかったコマの数 */
export const worldCoverDebug = { off: false, skipped: 0 };

/** 透けない・画面いっぱいの画面の根を登録する。外す処理は要らない（body から外れたら、次の問い合わせで忘れる） */
export function registerWorldCover(root) {
  if (root) covers.add(root);
  return root;
}

function opaqueNow(el) {
  const st = el.style;
  if (st.display === 'none' || st.visibility === 'hidden') return false;
  if (typeof getComputedStyle !== 'function') return st.opacity === '' || Number(st.opacity) >= 1;
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) >= 1;
}

/** いま、マップが、透けない画面の下に隠れているか */
export function worldCovered() {
  for (const el of covers) {
    if (!el.isConnected) { covers.delete(el); continue; }
    if (opaqueNow(el)) {
      if (worldCoverDebug.off) return false;
      worldCoverDebug.skipped += 1;
      return true;
    }
  }
  return false;
}

/** 登録している数（テスト用） */
export function worldCoverCount() {
  return covers.size;
}
