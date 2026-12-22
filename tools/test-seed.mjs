// File: tools/test-seed.mjs
// テストの乱数を、種から作る（2026-12-22）。tools/run-tests.mjs が、node --import で、テストより先に読ませる。
//   環境変数 TEST_SEED（1 以上の整数）があれば、Math.random を、その種の xorshift32 に置きかえる。無ければ、何もしない。
//   → まれに落ちるテストを、落ちた種で、何度でも同じに落とせる
const s = Number(process.env.TEST_SEED);
if (Number.isFinite(s) && s > 0) {
  let x = (s >>> 0) || 1;
  Math.random = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
