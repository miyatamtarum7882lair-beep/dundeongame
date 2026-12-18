// File: src/battle/combatSpill.js
// Combat のメソッド群：踏みこぼし（2026-11-23。あしうら小悪魔）。数値は balance.js の girls.soleImp.spill（data/stage2Girls.js）
//   あしうら小悪魔の足の裏でほぐされると、主人公の持っているものがこぼれて、まわりの床に落ちる（とろっとした粘り気のあるかたまり）
//     ・こぼれ経験値（ピンク）：1 つ = 主人公のいまのレベルの unitRate（0.5%）の段数ぶん。こぼれた分は、その場で主人公から抜ける
//     ・こぼれたスキル（金）：その冒険で覚えたスキルが 1 段こぼれる（1 段なら、なくなる）
//     ・こぼれたノード（青）：主人公のスキルウェブのノードが 1 つこぼれる（そのノードは閉じる）
//   拾う：その床を踏むと拾う（主人公も、女の子も。となりのマスからは拾わない）
//     女の子が拾うと、その子が育つ（経験値・その子のスキルウェブ）。スキル・ノードは、拾われたら戻らない
//     主人公が拾うと、こぼした分が戻る
//   シーフ系統の子（シーフちゃん・お尻シーフ）は、何より先に、遠くからでも拾いに来る
//   階を移ると：拾われなかった経験値は消える。拾われなかったスキル・ノードは、主人公のもとへ戻る
//   回想・模擬戦でもこぼれる（終われば、始める前の保存データに戻る。女の子のウェブは、回想では育たない：treeGain）
import { evStepTo, evOutsider } from './girls/girlEvent.js';
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { HERO_WEB } from '../data/heroWeb.js';
import { heroNodeDef, heroNodeOwned, heroWebView, heroNodeColor } from './heroWeb.js';
import { lineageOf } from '../data/lineages.js';
import { expNeeded } from './damage.js';
import { treeFlag, webCfg } from './skillTree.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { hasLevels, standLow, standTop } from '../dungeon/levels.js';
import { weakPct } from './weakness.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { rareOwned } from './rareSkill.js';
import { treeLap, lapsDone, webSpillSkills, webSpillAdd, webPickMul, webPickReach, webOpenCount, WEB_NODE_TOTAL } from './skillTree.js';
import { heroSpillLocked, heroSpillSkipChance, heroReclaimRange } from './heroUps.js';
import { isSpillSkill, SPILL_BINDS } from '../data/spillSkills.js';
import { socketTake } from './girlSockets.js';
import { trainLv, setTrainLv, TRAIN_PARTS } from './heroTrain.js';
import { ATTRS, ENEMIES_BY_ID } from '../data/enemies.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { tentacleOf } from '../data/tentacles.js';   // 触手（2026-12-17）

const ID = 'soleImp';
// こぼれ拘束のあいだのセリフ（2026-11-29）：拾いに来る子（近づく・拾った）と、拘束している子（主人公の気持ちを代弁）が、かわるがわる
const SPILL_TALK = {
  come: [
    'こぼれてる、こぼれてる♡ ……拾ってあげるね',
    '動けないんだ？ ……じゃあ、ゆっくり拾いに行くね♡',
    'そんなに出しちゃって……もったいないなあ♡',
    'ねえ、それ、わたしがもらってもいいよね？',
    'あ、まだあったかそう……♡ 待ってて',
    '急がなくていいよね。あなた、どこにも行けないもん♡'
  ],
  pick: [
    'ん……♡ 経験値、とろっとしてる',
    'いただきます♡ ……あなたの、目の前で',
    'ほら見て。あなたのだったのに……もう、わたしの♡',
    'おいしい♡ ……もっと、こぼしていいよ',
    '拾っちゃった♡ 返してほしい？ ……だーめ',
    'あなたの頑張ってきたぶん、こんな味なんだね',
    'ちゃんと見てた？ 飲みこむところ'
  ],
  binder: [
    'みんなに拾われてくの、見てるしかないね♡',
    '取り返したいのに、こぼれるのが止まらないんだ……？',
    '悔しいのに、ちょっと気持ちいい……って顔してる♡',
    'ほら、また一粒。……数えてあげよっか？',
    '目の前で拾われるの、くやしいね♡ ……でも、離してあげない',
    '止めたいのに、止めたくない……どっちなの？',
    'こぼれるたびに、みんなが寄ってくるね。人気者だよ'
  ]
};
// こぼれ技の連続（2026-12-06）：続けて使うと決めたとき（announce）・連鎖が伸びたとき（chain2・chain3・chain4：4 以上）。主人公の気持ちを、女の子が代弁する
const SPILL_REPEAT_TALK = {
  announce: [
    'まだ出るよね？ ……もう一回♡',
    'こぼれるの、止まらないんだ？ じゃあ、続けてあげる♡',
    '逃げないの？ ……ふふ、もう一回してほしいんだ',
    'ほら、またこぼれる準備、できてる顔♡',
    '離れれば止まるのに……そこにいてくれるんだ',
    'さっきの、まだ床に残ってるよ？ その上に、もう一回'
  ],
  chain2: [
    '二回目なのに、さっきよりたくさん♡',
    'また、こぼしちゃったね♡ ……もう、くせになってる？',
    '拾われるの分かってるのに、止められないんだね♡',
    'ほら、また。……さっきより、こぼれるの早かったよ',
    '二回目は、我慢するの忘れちゃった？'
  ],
  chain3: [
    '三回目♡ ……出すたびに、気持ちよくなってるでしょ',
    'ねえ、自分から差し出してるみたい♡',
    'こぼれるたびに、腰が抜けていく顔……かわいい♡',
    'いち、に、さん……ちゃんと数えてるからね',
    'もうやめたいって顔なのに、足はこっちに来てる'
  ],
  chain4: [
    'もう止まらないね♡ ……ぜんぶ、こぼしちゃお',
    '経験値、床いっぱい♡ ……みんなで拾ってあげる',
    'こぼすために、ここに来たみたい♡ ……ほら、もう一回',
    '数えるの、もうやめよっか。どうせ止まらないもんね',
    '床、あなたの経験値でびしょびしょ……みんな、拾いほうだい'
  ]
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const pickNew = (list, last) => { const c = list.filter((x) => x !== last); return c[Math.floor(Math.random() * c.length)] ?? list[0]; };
const S = (c) => c.B.girls.soleImp.spill;
const nowSec = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;
const flag = (c, id) => treeFlag(c.p, ID, `sole.${id}`, c.B);
export const SPILL_LOOK = {
  exp: { color: '#ff7ab8', rgb: '255,122,184', label: 'こぼれ経験値' },
  skill: { color: '#ffd36b', rgb: '255,211,107', label: 'こぼれたスキル' },
  node: { color: '#7fd8ff', rgb: '127,216,255', label: 'こぼれたノード' },
  rare: { color: '#7ff0ff', rgb: '127,240,255', label: 'こぼれたレアスキル' },   // 2026-11-29：勇者のウェブのレアスキル（虹色に光る）
  rp: { color: '#b8f5d8', rgb: '184,245,216', label: 'こぼれた雪辱ポイント' },   // 2026-11-29：雪辱ポイント（白く冷たい、ミントの光）
  mpMax: { color: '#c9a0ff', rgb: '201,160,255', label: 'こぼれた我慢の最大値' },   // 2026-11-29：鍛えた我慢の最大値（紫）
  guard: { color: '#ffb38a', rgb: '255,179,138', label: 'こぼれた部位への抵抗' },   // 2026-11-29：鍛えた部位への抵抗（あんず色）
  resist: { color: '#d6dcef', rgb: '214,220,239', label: 'こぼれた耐性' },   // 2026-11-30：耐性（搾り出しだけ。銀）
  npc: { color: '#9fe3ff', rgb: '159,227,255', label: 'こぼれた冒険者の経験値' }   // 2026-11-30：吸われている冒険者からこぼれた（水色。combatSenseShare.js）
};
const STAT_KINDS = ['rp', 'mpMax', 'guard'];   // ふつうのまき散らしで、こぼれる能力
const ALL_STAT_KINDS = [...STAT_KINDS, 'resist'];   // 搾り出し（combatHarvest.js）では、耐性も
const STAT_LINES = {
  rp: ['悔しい？ ……その悔しさも、わたしがもらっちゃった♡', '見返してやるって気持ち、こぼれてたよ。拾っといたね', 'やり返す力、ぜんぶ飲んじゃった……次は、どうするの？'],
  mpMax: ['あなたの我慢、ひとくちもらっちゃった♡ ……もう、こらえきれないね', 'こらえる力、ちょっと減っちゃったね。前より早く負けちゃうよ？', '鍛えてきた我慢、こんなにおいしいんだ……ごちそうさま'],
  resist: ['耐える力も、もらっちゃった♡ ……もう、逃げられないね', '耐性、拾っちゃった。これからは、ぜんぶまともに効くよ', 'がんばって身につけたのに……わたしのになっちゃった'],
  guard: ['ここ、もう守れないね♡ ……弱いところ、ぜんぶ覚えちゃった', '守りが、ひとつ消えたね。そこ、次から狙うから', 'ここ、ずっと隠してたんだ……もう丸見えだよ']
};
export const isThief = (u) => lineageOf(u?.speciesId) === 'thief';

/** 主人公のスキルウェブの、持っているノード（中央・まれなスキルは除く） */
export function ownedHeroNodes(p) {
  const out = [];
  for (const zone of ['charm', 'cruel', 'tease']) for (const kind of ['M', 'm', 'F', 'X', 'Y', 'Z', 'W']) {   // Z・W：深層（2026-12-07）
    const list = kind === 'Z' || kind === 'W' ? HERO_WEB.deep?.[zone]?.[kind === 'Z' ? 'major' : 'minor'] ?? [] : kind === 'X' || kind === 'Y' ? HERO_WEB.outer?.[zone]?.[kind === 'X' ? 'major' : 'minor'] ?? [] : HERO_WEB[zone]?.[kind === 'M' ? 'major' : kind === 'F' ? 'fin' : 'minor'] ?? [];
    for (let i = 0; i < list.length; i++) {
      const id = `${zone}${kind}${i}`;
      if (heroNodeOwned(p, id) && heroNodeDef(id)?.ups) out.push(id);
    }
  }
  return out;
}

export const spillMethods = {
  /** こぼれ技以外のこぼれ（2026-12-06）：その種類の確率に通ったか（balance の spill.other） */
  spillOtherOk(kind) {
    const k = S(this).other?.[kind];
    return k == null || Math.random() < k;
  },

  spills() {
    this.exp.spills ??= [];
    return this.exp.spills;
  },

  /** 1 つぶんの段数：主人公のいまのレベルの unitRate（最低 1 段） */
  spillLevels() {
    return Math.max(1, Math.round(this.hs.level * S(this).unitRate));
  },

  /** こぼす先のマス：主人公から spread マスの、空いた床（こぼれも人もいない・階段でない） */
  spillTiles(n, near = false) {
    const [r0, r1] = near ? [1, 1] : S(this).spread;
    const hero = this.exp.hero;
    const taken = new Set(this.spills().map((s) => `${s.x},${s.y}`));
    const st = this.exp.map.stairs;
    const out = [];
    const loose = false;   // まずは、見えている（探索済みの）マスだけ（spillSeen）
    for (let r = r0; r <= r1 && out.length < n; r++) {
      const ring = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || taken.has(`${x},${y}`) || (st && st.x === x && st.y === y) || !this.spillSeen(x, y, loose)) continue;
        ring.push({ x, y });
      }
      ring.sort(() => Math.random() - 0.5);
      for (const p of ring) { if (out.length >= n) break; out.push(p); taken.add(`${p.x},${p.y}`); }
    }
    // 2026-11-29 直し：まわりが埋まっている（拘束中・狭い通路）と、何もこぼれなかった → もっと外へ広げて、それでも無ければ、雫の上に重ねる
    if (out.length < n) {
      const more = this.spillFreeTiles(r1 + 1, r1 + 8, taken);
      for (const p of more) { if (out.length >= n) break; out.push(p); taken.add(`${p.x},${p.y}`); }
    }
    if (out.length < n) {
      const stack = this.spills().filter((s) => !this.exp.unitAt(s.x, s.y))
        .sort((a, b) => Math.max(Math.abs(a.x - hero.tx), Math.abs(a.y - hero.ty)) - Math.max(Math.abs(b.x - hero.tx), Math.abs(b.y - hero.ty)));
      for (const s of stack) { if (out.length >= n) break; out.push({ x: s.x, y: s.y }); }
    }
    // それでも無い（まわりが、まだ見ていないマスだけ）：見ていないマスにも落とし、そのマスを見えるようにする
    if (out.length < n) {
      const more = this.spillFreeTiles(r0, r1 + 8, taken, true);
      for (const p of more) { if (out.length >= n) break; this.spillReveal(p); out.push(p); taken.add(`${p.x},${p.y}`); }
    }
    return out;
  },

  /**
   * そのマスに、こぼれを落としてよいか（2026-11-29）：見えている（探索済みの）マスだけ。
   *   前は、見ていない暗いマスにも落ちていて、雫は描かれない（dungeonView は探索済みのマスだけ描く）ので、大量にこぼすと消えたように見えた
   *   loose：見ていないマスでもよい（最後の手段。落としたら spillReveal で見えるようにする）
   */
  spillSeen(x, y, loose = false) {
    if (!this.spillLevelOk(x, y)) return false;
    if (loose) return true;
    const m = this.exp.map;
    return !m?.explored || Boolean(m.explored[y * m.w + x]);
  },

  /**
   * 高さの上で、そこへ落ちてよいか（2026-12-17）：主人公より高い床（1 段を越えて上）には落ちない。
   *   地下室・すり鉢の底など、低い所にいるあいだ（上の階が見えなくなる。ui/dungeonView.js の cellarK）は、低い所の床だけ。
   *   前は、地下室の壁の向こうの上の階の床にも落ちて、雫が見えず、光る印だけが上の階の高さに浮いて出ていた
   */
  spillLevelOk(x, y) {
    const m = this.exp.map;
    const hero = this.exp.hero;
    if (!hero || !m || !hasLevels(m)) return true;
    if (standLow(m, x, y) > standTop(m, hero.tx, hero.ty) + 1) return false;
    const low = m.height && !m.castleHalls && m.heightAt(hero.tx, hero.ty) <= (this.B.relief?.basement?.viewAt ?? -2);
    return !low || m.heightAt(x, y) < 0;
  },

  /** 見ていないマスに落とした：そのマスを見えるようにする（落ちた雫が、見えないまま残らないように） */
  spillReveal(t) {
    const m = this.exp.map;
    if (t && m?.explored) m.explored[t.y * m.w + t.x] = 1;
  },

  /** 主人公から r0〜r1 マスの、空いた床（近い順。人・雫・階段・taken を除く） */
  spillFreeTiles(r0, r1, taken = null, loose = false) {
    const hero = this.exp.hero;
    const st = this.exp.map.stairs;
    const used = taken ?? new Set(this.spills().map((s) => `${s.x},${s.y}`));
    const out = [];
    for (let r = Math.max(1, r0); r <= r1; r++) {
      const ring = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || used.has(`${x},${y}`) || (st && st.x === x && st.y === y) || !this.spillSeen(x, y, loose)) continue;
        ring.push({ x, y });
      }
      ring.sort(() => Math.random() - 0.5);
      out.push(...ring);
    }
    return out;
  },

  /**
   * 踏みこぼし：n つの経験値（と、piece ならスキルかノードをひとつ）が、主人公からこぼれて床に落ちる
   * @returns {number} こぼれた経験値の数
   */
  //   seq：[何つ目, 全部で]（拍ごとに 1 つずつこぼすとき。知らせは 1 つ目、ログは最後に）
  //   label・log：あしうら小悪魔以外の子がこぼさせたときの言葉（ウィッチサキュバス）。near：すぐ隣のマスだけ
  //   noCallout：大きな知らせ（callout）を出さない（遠距離攻撃は、当たった札にまとめる。2026-11-29）。spillLastLost：この回でこぼれた経験値
  spillFrom(e, n, { piece = false, web = false, seq = null, label = null, log = null, near = false, quiet = false, noCallout = false } = {}) {
    const C = S(this);
    this.spillLastLost = 0;
    piece ||= web;
    if (n <= 0 || this.defeated) return 0;
    if (this.afterglowShield?.()) return 0;   // 余韻の守り（2026-12-04）：こぼれない
    // まき散らしの技を受けた（2026-11-29）：このあと果てると、絶頂のドレインのたびに、まき散らす（quiet＝絶頂のドレインのまき散らし自身は数えない）
    if (!quiet && e?.kind === 'enemy') this.save.currentRun.spillPrime = { turn: this.exp.turnCount ?? 0, by: e.id, skill: this.spillSkillNow ?? null };   // 回想・模擬戦でも、こぼれる（終わると保存データごと元に戻るので、結果は残らない）
    // 勇者のウェブの外周（2026-11-29）：こぼれぬ器（量が半分・能力はこぼれない）・こぼれ止め（1 つぶんごとに、こぼれない確率）
    {
      if (heroSpillLocked(this.save)) { n = Math.max(0, Math.round(n * (this.B.rareSkills.spillMul ?? 0.5))); piece = false; web = false; }
      const skip = heroSpillSkipChance(this.p, this.B);
      if (skip > 0) { let k = 0; for (let i = 0; i < n; i++) if (Math.random() >= skip) k += 1; n = k; }
      if (n <= 0 && !piece) return 0;
    }
    // 包囲されている（2026-11-30。combatTactics.js）：こぼれる量が増える
    if (!quiet && this.surrounded?.()) n += this.B.girlTactics?.surround?.spillAdd ?? 0;
    if (!quiet) n += this.areaSpillAdd?.() ?? 0;   // 舞台に上げられている・粘液の溜まり場（2026-11-30。combatAreas.js）
    // 小さくされているあいだ（2026-11-28）：たくさんこぼれる（×shrinkSpillMul）。能力もこぼれやすい
    if (this.shrunk?.()) {
      n = Math.round(n * (this.B.girlCombo?.shrinkSpillMul ?? 1));
      if (!piece && Math.random() < (this.B.girlCombo?.shrinkPieceChance ?? 0)) piece = true;
    }
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const split = Math.max(1, C.split ?? 1);
    let made = 0;
    let lost = 0;
    let drops = 0;
    let grown = 0;
    let huge = 0;   // この回で、特大になった雫
    for (let i = 0; i < n; i++) {
      const t0 = this.spillDropTile(near);   // 2026-11-29：落ちる先が無ければ、経験値も減らさない（前は、減ったのに何も落ちなかった）
      if (!t0) break;
      const res = this.drainHeroExp(0, { exact: this.expForLevels(this.spillLevels()), quiet: true });
      if (!(res?.lost > 0)) break;
      this.expLedger = Math.max(0, (this.expLedger ?? 0) - res.lost);   // 吸った子のものではない（拾った子が、あとで得る）
      // 1 つぶんを split 粒に分けて、まき散らす（総量は同じ）。同じマスに落ちた粒は、まとまって大きくなる
      const k = Math.min(split, res.lost);
      for (let j = 0; j < k; j++) {
        const t = j === 0 ? t0 : this.spillDropTile(near);   // 1 粒目は、確かめたマス（探し直すと、床の上限で古い雫を余計に消す）
        if (!t) break;
        const exp = Math.floor(res.lost / k) + (j < res.lost % k ? 1 : 0);
        const s = this.spillDrop(t, exp, res.units / k, (res.levelsLost ?? 0) / k);
        if (s.count > 1) grown += 1;
        if (s.size >= 4 && s.count === (C.hugeAt ?? 4)) huge += 1;
        drops += 1;
        if (drops <= 4) this.emit('se', { id: 'spillSplat', tx: t.x, ty: t.y, delay: 0.5 + drops * 0.035 + 0.04 * Math.random(), gain: 0.55 + 0.12 * Math.min(4, s.size ?? 1), params: { size: s.size ?? 1 } });   // 落ちた場所で、べちゃっ（2026-11-29）
        this.spillFlowFx(hb, t, 'exp', drops * 0.035, s.size);
      }
      lost += res.lost;
      made += 1;
    }
    if (piece) { const t = this.spillTiles(1, near)[0]; if (t) this.spillPiece(e, t); }
    if (made) for (const k of STAT_KINDS) this.spillStatTry(k, quiet, near);   // 雪辱ポイント・鍛えた我慢の最大値・部位への抵抗も、こぼれる（2026-11-29）
    if (!made) return 0;
    this.spillLastLost = lost;
    // こぼれ連鎖（2026-11-29 直し）：連鎖しているあいだは、何かでこぼれるたびに、猶予（chainTurns）が戻る
    { const ch = this.save.currentRun.spillChain; if (ch && this.spillChainNow() > 0) ch.turn = this.exp.turnCount ?? 0; }
    const se = this.spillSeParams(e, drops, made, lost, huge);
    if (huge) {
      this.fx({ type: 'callout', delay: 0.7, x: hb.x + 40, y: this.head(hero).y - 70, text: huge > 1 ? `特大の雫 ×${huge}……どぷっ♡` : '特大の雫……どぷっ♡', color: '#ff4fa3', size: 22, life: 1.6, wobble: 0.1 });
      this.fx({ type: 'shake', delay: 0.7, power: 0.8 });
    }
    // 2026-11-29：主人公の体から、噴き出すしぶき（多いほど高く・たくさん。3 つぶんから、画面のふちが桃色に）
    {
      const col = SPILL_LOOK.exp.color;
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['dot', 'bubble', 'heart'], colors: [col, '#ffffff', '#ffd6ec'], count: Math.min(60, 12 + 8 * made), speed: [90, 160 + 30 * Math.min(6, made)], size: [3, 9], life: 0.7, gravity: 420, glow: true });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 40 + 10 * Math.min(6, made), squash: 0.6, color: col, width: 4, alpha: 0.7, life: 0.4 });
      if (!quiet && made >= 3) this.fx({ type: 'wash', color: col, alpha: Math.min(0.3, 0.1 + 0.04 * made), mode: 'edge', life: 0.9, inSec: 0.05 });
      if (!quiet && made >= 4) this.fx({ type: 'shake', power: Math.min(2, 0.6 + 0.2 * made) });
    }
    this.spillSerial = (this.spillSerial ?? 0) + 1;   // こぼれた回数（こぼれ技が、この技でこぼしたかを見る）
    // やられ（2026-11-29）：主人公が、びくっと身をすくめる（絶頂のドレインに合わせたまき散らしは、絶頂の動きのまま）
    if (!quiet && !this.climax.isClimax()) {
      this.emit('anim', { unit: hero, tag: 'hit' });
      this.emit('se', { id: 'heroFlinch', gain: 0.6 + 0.08 * Math.min(5, made) });
      this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y + 6, shapes: ['dot', 'heart'], colors: ['#ffffff', '#ff9fd0'], count: 6 + 2 * Math.min(5, made), speed: [40, 90], size: [2, 5], life: 0.45, gravity: 80 });
    }
    if (quiet) {
      // 絶頂のドレインに合わせて：大きな知らせとログは出さない（音と、小さなポップアップだけ）
      this.fx({ type: 'damage', delay: 0.15, x: hb.x + (Math.random() - 0.5) * 80, y: this.head(hero).y - 10 - Math.random() * 30, text: `こぼれ EXP -${lost}`, style: 'exp' });
      this.emit('se', { id: 'spillDrop', gain: 0.7 + 0.2 * se.amt, params: se });
      this.exp.refresh?.();
      return made;
    }
    this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 26, text: `EXP -${lost}`, style: 'exp', big: made >= 3, drain: e?.id });
    const [k, total] = seq ?? [made, made];
    // まき散らした：ドレインパルスと同じく、その子のチャームポイントの絵が出ていれば、絵の上にも（drain・hold）
    const text = label ?? (total > 1 ? `踏みこぼし……（${k}/${total}）` : '踏みこぼし……経験値がこぼれた');
    if (!noCallout) this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110 - 6 * (k - 1), text: `${text}　×${drops}${grown ? '♡' : ''}`, color: SPILL_LOOK.exp.color, size: 20 + Math.min(8, 2 * k), wobble: 0.08, life: 1.4, ...(e?.id != null ? { drain: e.id, hold: true } : {}) });
    this.emit('se', { id: 'expLeak', gain: 0.8 + 0.2 * se.amt, params: { k: Math.min(1, 0.3 + 0.15 * k + 0.4 * se.amt) } });
    this.emit('se', { id: 'spillDrop', gain: 0.9 + 0.05 * k + 0.2 * se.amt, params: se });
    if (k === total) this.emit('log', 'girlNote', { text: log ?? `踏みこぼし：${e?.name ?? 'あしうら小悪魔'}にほぐされて、経験値が ${total} つぶん、まわりにまき散らされた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）` });
    this.exp.refresh?.();
    return made;
  },

  /**
   * 粒の落ちる先（2026-11-28）：spread マスの床。mergeChance で、もうある経験値の雫のマス（同じマスに重なって大きくなる）。
   *   床の雫が maxOnMap に達したら、もうある雫へ。near：すぐ隣のマスだけ
   */
  //   2026-11-28 直し：大量にまき散らすと、床の上限（maxOnMap）にすぐ届いて、もう落ちている雫にしか落ちなかった。
  //     まず空いた床へ（近くに無ければ、外側へ広げて探す）。重ねる（小→中→大）のは mergeChance のときと、空いた床が無いときだけ。
  //     上限に届いたら、いちばん古い小さな雫を消して、空いた床に落とす（床が雫で埋まって見えないように）
  spillDropTile(near = false) {
    const C = S(this);
    const hero = this.exp.hero;
    const [r0, r1] = near ? [1, 1] : C.spread;
    const st = this.exp.map.stairs;
    const list = this.spills();
    const inRing = (x, y, a = r0, b = r1) => { const d = Math.max(Math.abs(x - hero.tx), Math.abs(y - hero.ty)); return d >= a && d <= b; };
    const drops = list.filter((s) => s.kind === 'exp' && (s.size ?? 1) < 4 && inRing(s.x, s.y) && !this.exp.unitAt(s.x, s.y));   // 特大（4）になるまで、重なる
    if (drops.length && Math.random() < (C.mergeChance ?? 0)) return drops[Math.floor(Math.random() * drops.length)];
    const taken = new Set(list.map((s) => `${s.x},${s.y}`));
    let loose = false;   // まずは、見えている（探索済みの）マスだけ（spillSeen）
    const freeIn = (a, b) => {
      const free = [];
      for (let dy = -b; dy <= b; dy++) for (let dx = -b; dx <= b; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        if (d < a || d > b) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y) || taken.has(`${x},${y}`) || (st && st.x === x && st.y === y) || !this.spillSeen(x, y, loose)) continue;
        free.push({ x, y });
      }
      return free;
    };
    let free = freeIn(r0, r1);
    if (!free.length) free = freeIn(r1 + 1, r1 + (C.spreadMore ?? 3));   // 近くが雫でいっぱい：外側へ（2026-11-29：すぐ隣だけ（拘束中）でも）
    if (!free.length) free = freeIn(r1 + (C.spreadMore ?? 3) + 1, r1 + 10);   // それでも無い：もっと外へ
    if (free.length) return free[Math.floor(Math.random() * free.length)];   // 2026-11-29：床の雫の上限（maxOnMap）は、なくした
    if (drops.length) return drops[Math.floor(Math.random() * drops.length)];
    const any = list.filter((s) => s.kind === 'exp' && inRing(s.x, s.y));
    if (any.length) return any[Math.floor(Math.random() * any.length)];
    // 2026-11-29：まわりに床も雫も無い：どこかの経験値の雫（人が立っていない）に重ねる。それも無ければ、ほかの雫のマスに
    const far = list.filter((s) => s.kind === 'exp' && !this.exp.unitAt(s.x, s.y));
    if (far.length) return far[Math.floor(Math.random() * far.length)];
    const other = list.filter((s) => !this.exp.unitAt(s.x, s.y));
    if (other.length) return { x: other[0].x, y: other[0].y };
    // 最後の手段：見ていないマスにも落とし、そのマスを見えるようにする
    loose = true;
    const dark = freeIn(r0, r1 + 10);
    if (!dark.length) return null;
    const t = dark[Math.floor(Math.random() * dark.length)];
    this.spillReveal(t);
    return t;
  },

  /** 粒を床に落とす。そのマスに経験値の雫があれば、まとまって大きくなる（count 1：小・2：中・3：大・hugeAt から：特大。2026-11-29） */
  spillDrop(t, exp, units, levels) {
    const list = this.spills();
    let s = list.find((q) => q.kind === 'exp' && q.x === t.x && q.y === t.y);
    if (s) {
      s.exp += exp;
      s.units = (s.units ?? 0) + units;
      s.levels = (s.levels ?? 0) + levels;
      s.count = (s.count ?? 1) + 1;
      s.born = this.exp.turnCount;
    } else {
      s = { x: t.x, y: t.y, kind: 'exp', exp, units, levels, count: 1, born: this.exp.turnCount, seed: Math.random() * 10 };
      list.push(s);
    }
    s.size = s.count >= (S(this).hugeAt ?? 4) ? 4 : Math.min(3, s.count);
    return s;
  },

  /**
   * まき散らしの音の加減（2026-11-29）：経験値の量と、まき散らさせた子のスキルウェブで変わる（core/enemySynth.js の spillDrop）
   *   amt（0〜1）：こぼれた つぶん の数と、いまのレベルに比べた経験値の量（多いほど、重く・低く・長く。どぷっ）
   *   web（0〜1）：その子のウェブの進み（開いたノード・回り終えた周。甘い鈴が増える）／lap：回り終えた周（鼓動・きらめき・低い和音）
   *   skilled：ウェブの外周に、まき散らしのノードがある（ぬちゅっ、と粘る）／huge：特大の雫ができた
   */
  spillSeParams(e, drops, made, lost, huge = 0) {
    const need = Math.max(1, this.expForLevels?.(1) ?? 1);
    const amt = Math.min(1, 0.12 * made + 0.25 * Math.log10(1 + lost / need) + (huge ? 0.2 : 0));
    const sp = e?.kind === 'enemy' ? e.speciesId : null;
    const lap = sp ? lapsDone(this.p, sp, this.B) : 0;
    const open = sp ? webOpenCount(this.p, sp, this.B) / WEB_NODE_TOTAL : 0;
    const web = Math.min(1, 0.5 * open + 0.5 * Math.min(1, lap / 5));
    const skilled = Boolean(sp && (webSpillAdd(this.p, sp, this.B) > 0 || webSpillSkills(this.p, sp, this.B).size > 0));
    return { n: drops, amt: Math.round(amt * 100) / 100, web: Math.round(web * 100) / 100, lap, skilled, huge: huge > 0 };
  },

  /** まき散らしの技を受けたあとか（climaxPrimeTurns ターンのあいだ。果て終わると消える） */
  spillPrimed() {
    const pr = this.save.currentRun.spillPrime;
    return Boolean(pr && (this.exp?.turnCount ?? 0) - pr.turn <= (S(this).climaxPrimeTurns ?? 8));
  },

  /**
   * 絶頂のドレインのたびに（2026-11-29。combatBindPulse.climaxPulses・combatSolo.soloClimaxSecond）：
   *   まき散らしの技を受けたあとなら、吸われるのに合わせて、経験値が climaxSpill.n つぶんまき散らされる（chance の確率で）
   */
  spillClimaxPulse(u) {
    const C = S(this).climaxSpill;
    if (!C || !this.spillPrimed() || this.defeated || !u) return 0;
    // こぼれ技で果てた（2026-11-29）：必ず、大きくこぼれる（連鎖のぶん、さらに）
    const K = S(this).spillSkill;
    const pr = this.save.currentRun.spillPrime;
    if (K && pr?.skill) {
      const chain = this.spillChainNow();
      const piece = Math.random() < (K.climaxPiece ?? 0) + (K.piecePer ?? 0) * Math.max(0, chain - 1);
      return this.spillFrom(u, (K.climaxN ?? 3) + (K.climaxPerChain ?? 0) * Math.max(0, chain - 1), { quiet: true, piece });
    }
    if (Math.random() >= (C.chance ?? 1) || !this.spillOtherOk('climax')) return 0;
    const piece = Math.random() < (C.pieceChance ?? 0);
    return this.spillFrom(u, C.n ?? 1, { quiet: true, piece });
  },

  /** こぼれ技の連鎖（chainTurns ターンのうちに決まっていなければ 0） */
  spillChainNow() {
    const K = S(this).spillSkill;
    const ch = this.save.currentRun.spillChain;
    if (!K || !ch) return 0;
    return (this.exp?.turnCount ?? 0) - ch.turn <= K.chainTurns ? ch.n : 0;
  },

  /**
   * こぼれ技が当たった（combatEnemy.js の skillHit のあと。2026-11-29）：
   *   この技で、まだこぼれていなければ、ここでこぼす（必ず）。連鎖を数えて、連鎖のぶん大きく・デバフ・その子が強くなる
   */
  spillSkillDone(e, pl) {
    const K = S(this).spillSkill;
    if (!K || !this.spillSkillOf(e, pl.skillId) || this.bound || this.defeated) return;
    // 2026-12-06：離れたところから決まったこぼれ技は、ときどきしか、こぼれない（連鎖も数えない）
    const hero = this.exp.hero;
    if (hero && chebyshev(e.tx, e.ty, hero.tx, hero.ty) >= 2 && !this.spillOtherOk('rangedSkill')) return;
    const run = this.save.currentRun;
    const before = this.spillChainNow();
    const chain = Math.min(K.maxChain, before + 1);
    run.spillChain = { n: chain, turn: this.exp.turnCount ?? 0, by: e.id };
    const extra = chain - 1;
    const already = (this.spillSerial ?? 0) > (pl.spillSerial0 ?? 0);
    const n = (already ? 0 : K.base) + extra * (K.perChain ?? 1) + this.spillWebAdd(e);   // ウェブの外周「こぼし上手」：+1 つぶん。連鎖のボーナス（2026-12-06：連鎖ごとに +perChain）
    const piece = Math.random() < (K.pieceChance ?? 0) + (K.piecePer ?? 0) * extra;
    this.spillSkillNow = pl.skillId;
    if (n > 0 || piece) this.spillFrom(e, Math.max(1, n), { piece, label: chain >= 2 ? `こぼれ連鎖 ×${chain}……止まらない` : 'こぼれた……', log: `${e.name}の「${this.skillLabel?.(pl.skillId, e) ?? pl.skillId}」で、経験値がこぼれた${chain >= 2 ? `（こぼれ連鎖 ×${chain}）` : ''}` });
    else if (run.spillPrime) run.spillPrime.skill = pl.skillId;
    this.spillSkillNow = null;
    if (run.spillPrime) run.spillPrime.skill = pl.skillId;
    this.spillRepeatPlan(e, pl.skillId, chain);   // 2026-12-06：次の番も、続けて
    if (chain < 2) {
      const hb0 = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.5, x: hb0.x, y: this.head(this.exp.hero).y - 150, text: `こぼれ連鎖 ×1……${K.chainTurns} ターンのうちに、またこぼれると ×2`, color: '#ff9fd0', size: 16, life: 1.8 });
      return;
    }
    // 連鎖：その子が強くなる・デバフ
    e.girlBoost = Math.min(2, (e.girlBoost ?? 1) * (K.boostPer ?? 1));
    const attr = pl.attr ?? this.attrOf?.(e.speciesId);
    if (attr && K.weakPer) this.gainWeakness(attr, K.weakPer * extra, { delay: 0.9 });
    if (chain === K.exposeAt) this.handleEvents(this.conditions.addStatus('weakExposed', K.exposeTurns), e, null);
    if (chain === K.habitAt) this.gainWeakness('spillHabit', 100, { delay: 1.2 });
    if (chain >= K.habitAt && !e.spillFinale) this.spillFinaleStart(e);   // こぼれ連鎖の大技「ぜんぶ搾り出す」を構える
    const hb = this.body(this.exp.hero);
    this.emit('se', { id: 'spillChain', delay: 0.2, gain: 0.8, params: { n: chain } });   // こぼれ連鎖が伸びた（2026-11-29）
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 185, text: `こぼれ連鎖 ×${chain}`, color: '#ff7ab8', size: 26 + 3 * chain, life: 1.8, wobble: 0.1 });
    if (K.webPts > 0) this.treeGain?.(e, { charm: K.webPts * extra, cruel: K.webPts * extra, tease: K.webPts * extra }, e);   // 連鎖のボーナス：その子が育つ（2026-12-06）
    this.later(0.7, () => { if (this.exp.units.includes(e)) this.speak(e, chain >= K.habitAt ? pick(['もう、こぼすのが癖になっちゃったね♡', 'こぼさないと、落ちつかなくなってきた？', 'からだが、こぼし方を覚えちゃったね', '止めかた、もう思い出せないでしょ？']) : pick(SPILL_REPEAT_TALK[chain >= 4 ? 'chain4' : chain === 3 ? 'chain3' : 'chain2'])); });
  },

  /**
   * こぼれ技の連続（2026-12-06）：決まったら、その子は次の番も同じ技を続けて使う（確率は連鎖が伸びるほど下がる。balance の spillSkill.repeat）。
   *   決めたら、頭上に「もう一回♡」と台詞。次の番の行動選び（spillChainWeights）で、その技だけを選ぶ
   */
  spillRepeatPlan(e, skillId, chain) {
    const K = S(this).spillSkill;
    const R = K?.repeat;
    if (!R?.length || !e || chain >= (K.maxChain ?? 6)) { if (e) e.spillRepeat = null; return; }
    const chance = R[Math.min(R.length - 1, chain - 1)] ?? 0;
    if (Math.random() >= chance) { e.spillRepeat = null; return; }
    e.spillRepeat = { skillId, turn: this.exp.turnCount ?? 0, chain };
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 1.0, x: b.x, y: this.head(e).y - 60, text: `もう一回♡（こぼれ連鎖 ×${chain + 1} を狙っている）`, color: '#ff7ab8', size: 17, life: 1.8, rise: 6 });
    this.later(1.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(SPILL_REPEAT_TALK.announce)); });
    this.emit('log', 'girlNote', { text: `${e.name}は、次の番も「${this.skillLabel?.(skillId, e) ?? skillId}」を続けて使うつもりだ（決まると、こぼれ連鎖 ×${chain + 1}。こぼれる量も、その子の育ちも大きくなる）` });
  },

  // ---------------- 組み合わせ技のまき散らし（2026-11-29。combatCombo.comboHit・comboFinish から。spill.combo） ----------------
  /** こぼせる子か（こぼれ技・こぼれ拘束を持つ・ウェブでこぼれ技になった技がある） */
  spillerOf(u) {
    const E = u?.speciesId ? ENEMIES_BY_ID[u.speciesId] : null;
    if (!E) return false;
    const ids = [...(E.skills ?? []), ...(E.bindSkills ?? []), E.normalSkill, E.advancedSkill, E.choiceSkill].filter(Boolean);
    return ids.some((id) => isSpillSkill(id) || SPILL_BINDS[id]) || webSpillSkills(this.p, u.speciesId, this.B).size > 0;
  },

  /** その組み合わせ技のデータに、もう「こぼす」効果があるか（女の子の組。あれば、ここでは足しすぎない） */
  comboOwnSpill(combo) {
    const E = this.comboEntry?.(combo);
    return Boolean(E?.fx?.some((f) => f.do === 'spill'));
  },

  /**
   * 組み合わせ技の一撃（2026-11-29）：hitChance（こぼせる子 1 人ごとに +spillerHit）で 1 つぶん、こぼれる。
   *   前は、データに「こぼす」効果がある組（女の子の組の一部）しか、こぼれなかった
   */
  spillComboHit(combo, u, i) {
    const K = S(this).combo;
    if (!K || this.defeated || !u) return 0;
    const units = [combo.a, combo.b, combo.c].filter(Boolean);
    const spillers = units.filter((x) => this.spillerOf(x)).length;
    const own = this.comboOwnSpill(combo);
    const chance = (own ? 0 : K.hitChance) + K.spillerHit * spillers;
    if (!(chance > 0) || Math.random() >= chance * (S(this).other?.combo ?? 1)) return 0;
    return this.spillFrom(u, 1, { noCallout: i > 0, label: `${combo.def?.name ?? '組み合わせ技'}……こぼれた`, log: `${units.map((x) => x.name).join('と')}の組み合わせ技で、経験値がこぼれた` });
  },

  /**
   * 組み合わせ技の決め（2026-11-29）：finishN（データに「こぼす」効果がある組は 0）＋ こぼせる子 1 人ごとに spillerFinish（＋ウェブの「こぼし上手」）つぶん。
   *   こぼせる子がいれば、こぼれ連鎖にも数える
   */
  spillComboFinish(combo) {
    const K = S(this).combo;
    if (!K || this.defeated) return 0;
    const units = [combo.a, combo.b, combo.c].filter((x) => x && this.exp.units.includes(x));
    const spillers = units.filter((x) => this.spillerOf(x));
    let n = (this.comboOwnSpill(combo) || !this.spillOtherOk('combo') ? 0 : K.finishN) + K.spillerFinish * spillers.length;
    for (const x of spillers) n += this.spillWebAdd(x);
    if (n <= 0) return 0;
    const lead = spillers[0] ?? units[0];
    let chain = 0;
    if (spillers.length && K.chain) {
      const SK = S(this).spillSkill;
      chain = Math.min(SK?.maxChain ?? 9, this.spillChainNow() + 1);
      this.save.currentRun.spillChain = { n: chain, turn: this.exp.turnCount ?? 0, by: lead.id };
    }
    const made = this.spillFrom(lead, n, { piece: spillers.length > 0 && Math.random() < (K.pieceChance ?? 0), label: `${combo.def?.name ?? '組み合わせ技'}……二人がかりで、こぼれた${chain >= 2 ? `（こぼれ連鎖 ×${chain}）` : ''}`, log: `${units.map((x) => x.name).join('と')}の組み合わせ技の決めで、経験値が ${n} つぶんまき散らされた${chain >= 2 ? `（こぼれ連鎖 ×${chain}）` : ''}` });
    if (made && spillers.length) this.later(0.9, () => { if (this.exp.units.includes(lead)) this.speak(lead, units.length >= 3 ? pick(['みんなで搾ったら、こんなにこぼれた♡', 'ひとりずつより、みんないっしょのほうが好きなんだね', 'ほら、床いっぱい……みんなで分けよっか']) : pick(['ふたりがかりだと、こぼれる量もすごいね♡', 'ひとりのときより、ずっと多いね……正直なからだ', 'はさまれると、こんなに出ちゃうんだ'])); });
    return made;
  },

  // ---------------- こぼれ拘束（2026-11-29。data/spillSkills.js の SPILL_BINDS） ----------------
  /** こぼれ拘束が始まった（startBound から。黒い粘液の子は、粘液に沈めたあと gooGirl.js から） */
  spillBindStart(e, skillId) {
    const D = SPILL_BINDS[skillId];
    const bound = this.bound;
    if (!D || !bound || bound.spill) return;
    bound.spill = { by: e.id, skillId, web: Boolean(D.web), sec: 0, ticks: 0, nodes: 0 };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    // 2026-11-29：その子のスキルウェブと、壁ぎわかどうかで強くなる（spillBindBoost）。始まりに決める
    const boost = (bound.spill.boost = this.spillBindBoost(e));
    if (boost.k >= 0.3) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: this.head(hero).y - 120, text: `ウェブで強くなったこぼれ拘束（${boost.laps ? `${boost.laps} 周・` : ''}こぼれる量 +${boost.webN}）`, color: this.theme(e).main, size: 17, life: 2.2 });
    if (boost.wall) {
      this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 185, text: '壁に押しつけられて……逃げ場もなく、こぼれていく', color: '#ff4fa3', size: 24, life: 2.4, wobble: 0.1 });
      this.fx({ type: 'shake', delay: 0.5, power: 1.2 });
      this.fx({ type: 'wash', delay: 0.5, color: '#ff4fa3', alpha: 0.25, mode: 'edge', life: 1.4, inSec: 0.05 });
      this.later(1.6, () => { if (this.bound === bound && this.exp.units.includes(e)) this.speak(e, pick(['壁ぎわだと、逃げられないね♡ ……ほら、ぎゅーって押しつけたら、もっと出ちゃう', 'うしろは壁、前はわたし……どこにも行けないね', '壁ぎわに来ちゃったのは、あなたのほうだよ？'])); });
      this.emit('log', 'girlNote', { text: `壁ぎわで、こぼれ拘束……こぼれる量・続く長さ・能力のこぼれやすさが大きい（壁から離れて捕まれば、弱まる）` });
    }
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 150, text: D.web ? 'こぼれ拘束……覚えたことまで、こぼれていく' : 'こぼれ拘束……抜け出さないと、こぼれ続ける', color: '#ff7ab8', size: 24, life: 2.2, wobble: 0.08 });
    this.fx({ type: 'wash', color: '#ff7ab8', alpha: 0.18, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.later(0.7, () => { if (this.bound === bound && this.exp.units.includes(e)) this.speak(e, D.line); });
    this.emit('log', 'girlNote', { text: `${e.name}の「こぼれ拘束」：果てないかわりに、抜け出すまで経験値${D.web ? 'とスキルウェブ' : ''}がこぼれ続ける。まわりの子が拾いに来る` });
  },

  /**
   * こぼれ拘束の強さ（2026-11-29。spillBind.webBoost・wall）：
   *   ウェブ：k = 開いたノードの割合 × openK ＋ 回り終えた周 × lapK（max まで）。こぼれる量 +floor(k × nPer)・長く +k × secPer 秒・能力 +k × piecePer・
   *     遠くの子まで呼ぶ +round(k × callPer)・k が fastAt 以上で間隔 -1 秒・nodeAt 以上でノードまで（webChance・webMax）
   *   壁ぎわ（combatGirls.heroAtWall）：こぼれる量 +nAdd・長く +secAdd・能力 +pieceAdd・間隔 -everyCut・呼ぶ +callAdd
   * @returns {{ k, laps, webN, wall, nAdd, secAdd, pieceAdd, everyCut, callAdd, webChance, webMax }}
   */
  spillBindBoost(e) {
    const K = S(this).spillBind;
    const W = K.webBoost ?? {};
    const sp = e?.speciesId;
    const open = sp ? webOpenCount(this.p, sp, this.B) / WEB_NODE_TOTAL : 0;
    const laps = sp ? lapsDone(this.p, sp, this.B) : 0;
    const k = Math.min(W.max ?? 0, open * (W.openK ?? 0) + laps * (W.lapK ?? 0));
    const webN = Math.floor(k * (W.nPer ?? 0));
    const wall = Boolean(K.wall) && Boolean(this.heroAtWall?.());
    const Wl = wall ? K.wall : {};
    return {
      k, laps, webN, wall,
      nAdd: webN + (Wl.nAdd ?? 0),
      secAdd: Math.round(k * (W.secPer ?? 0)) + (Wl.secAdd ?? 0),
      pieceAdd: k * (W.piecePer ?? 0) + (Wl.pieceAdd ?? 0),
      everyCut: (k >= (W.fastAt ?? Infinity) ? 1 : 0) + (Wl.everyCut ?? 0),
      callAdd: Math.round(k * (W.callPer ?? 0)) + (Wl.callAdd ?? 0),
      webChance: k >= (W.nodeAt ?? Infinity) ? W.webChance ?? 0 : 0,
      webMax: W.webMax ?? 0
    };
  },

  /** こぼれ拘束の 1 秒（boundSecond から）：everySec 秒ごとに、こぼれる。長いほど多く。maxSec 秒で、満足して離す */
  spillBindSecond(bound) {
    const sp = bound.spill;
    if (!sp || this.climax.isClimax() || this.defeated) return;
    const K = S(this).spillBind;
    const e = bound.binders.find((b) => b.unit.id === sp.by)?.unit ?? bound.binders[0]?.unit;
    if (!e) return;
    sp.sec += 1;
    const mod = this.girlHook('spillBindMod', e) ?? {};   // その子ごと（とろけバニー：とろけが深いほど、多く・速く・長く。小さくする魔女：小さいと、とても強い）
    // 小さくされているあいだ（2026-11-29）：だれのこぼれ拘束でも、とても強い（spillBind.small）
    const small = this.shrunk?.() ? K.small : null;
    if (small && !sp.smallSeen) {
      sp.smallSeen = true;
      const hb = this.body(this.exp.hero);
      this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.8 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 175, text: '小さな体じゃ、こらえられない……ぜんぶ、こぼれていく', color: '#b48cff', size: 24, life: 2.4, wobble: 0.1 });
      this.fx({ type: 'wash', color: '#b48cff', alpha: 0.22, mode: 'edge', life: 1.6, inSec: 0.1 });
      this.fx({ type: 'shake', power: 1 });
      this.emit('log', 'girlNote', { text: '小さくされたまま、こぼれ拘束……こぼれる量も、続く長さも、能力のこぼれやすさも、ずっと大きい' });
    }
    const bo = sp.boost ?? {};   // スキルウェブ・壁ぎわ（spillBindBoost）
    // 満足して離す。ただし、自分から離れられない（selfLocked・あきらめ）あいだは、果てるまで続く（我慢も残さない：combatBindPulse）
    if (sp.sec >= K.maxSec + (mod.secAdd ?? 0) + (small?.secAdd ?? 0) + (bo.secAdd ?? 0) && !bound.selfLocked && !bound.giveUp) {
      this.speak(e, pick(['……ぜんぶ出たね♡ みんなに拾われる前に、取り返せるかな？', 'はい、おしまい。急がないと、床のぶん、みんなのになっちゃうよ', '離してあげる……拾いに行く元気、残ってる？']));
      this.escapeBound('release');
      return;
    }
    this.spillBindTalk(bound, e);
    if (sp.sec % Math.max(1, (mod.everySec ?? K.everySec) - (bo.everyCut ?? 0)) !== 0) return;
    sp.ticks += 1;
    const n = Math.min(K.nMax, 1 + Math.floor(sp.sec / K.growSec)) + (SPILL_BINDS[sp.skillId]?.back && bound.isBackBind ? 1 : 0) + (mod.nAdd ?? 0) + (small?.nAdd ?? 0) + (bo.nAdd ?? 0);   // 背後から：+1・その子ごと・小さいと +・ウェブ・壁ぎわ
    const piece = !sp.web && Math.random() < K.pieceChance + K.piecePerTick * sp.ticks + (small?.pieceAdd ?? 0) + (bo.pieceAdd ?? 0);
    const first = sp.ticks === 1;
    this.emit('spillBindBurst', { n, unit: e });   // 真ん中のチャームポイントの絵から、噴き出す（2026-11-29）
    this.spillFrom(e, n, { piece, quiet: !first, label: small ? '小さな体から、こぼれていく……' : 'こぼれ拘束……こぼれていく', log: `${e.name}のこぼれ拘束で、経験値がこぼれ続けている（抜け出すまで止まらない。まわりの子が拾いに来る）` });
    if (!first) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 120 - 4 * Math.min(6, sp.ticks), text: `こぼれ続ける……（${sp.ticks}）`, color: '#ff7ab8', size: 18 + Math.min(8, sp.ticks), life: 1.2, wobble: 0.06 });
    }
    // 小さいと、ノードまで（webMax まで）
    if (small && !sp.web && (sp.smallNodes ?? 0) < small.webMax && Math.random() < small.webChance) {
      const s = this.spillPiece(e, this.spillTiles(1)[0], { force: true, nodeOnly: true });
      if (s) sp.smallNodes = (sp.smallNodes ?? 0) + 1;
    }
    // ウェブが進んだ子：ノードまで（webBoost.webMax まで）
    if (!sp.web && !small && (bo.webChance ?? 0) > 0 && (sp.boostNodes ?? 0) < bo.webMax && Math.random() < bo.webChance) {
      const s = this.spillPiece(e, this.spillTiles(1)[0], { force: true, nodeOnly: true });
      if (s) { sp.boostNodes = (sp.boostNodes ?? 0) + 1; if (Math.random() < 0.5) this.speak(e, pick(['覚えたことまで、とろっと……♡ わたし、上手になったでしょ？', 'ウェブのほうまで、こぼれてきた……わたし、うまくなったでしょ', '身につけたことまで、出てきちゃったね'])); }
    }
    if (sp.web && sp.nodes < K.webMax && Math.random() < K.webChance) {
      const s = this.spillPiece(e, this.spillTiles(1)[0], { force: true, nodeOnly: true });
      if (s) {
        sp.nodes += 1;
        if (Math.random() < 0.5) this.speak(e, pick(['ほら、覚えたことも、とろっと……みんな、拾ってね', '経験値だけじゃなくて、覚えたことまで……もったいないね', '積み上げてきたもの、床に落ちてるよ？ みんな、早いもの勝ち']));
      }
    }
  },

  /**
   * こぼれ拘束のセリフ（2026-11-29。spillBindSecond から 1 秒ごと）：talkEverySec 秒ごとに 1 人。
   *   拾ったばかりの子 → 拾ったセリフ／近づいている子 → 近づくセリフ／binderEvery 回に 1 回は、拘束している子（主人公の気持ちを代弁）
   */
  spillBindTalk(bound, binder) {
    const sp = bound.spill;
    const K = S(this).spillBind;
    if (sp.sec % (K.talkEverySec ?? 2) !== 0) return null;
    sp.talks = (sp.talks ?? 0) + 1;
    const alive = (u) => u && this.exp.units.includes(u) && u.hp > 0;
    const recent = (u, key) => alive(u) && u[key] != null && sp.sec - u[key] <= (K.talkEverySec ?? 2);
    const others = this.exp.units.filter((u) => u.kind === 'enemy' && !bound.binders.some((b) => b.unit === u));
    const picked = others.filter((u) => recent(u, 'spillPickedSec'));
    const coming = others.filter((u) => recent(u, 'spillCollectSec'));
    let who = null;
    let kind = null;
    if (sp.talks % (K.binderEvery ?? 3) === 0 || (!picked.length && !coming.length)) { who = binder; kind = 'binder'; }
    else if (picked.length) { who = picked[Math.floor(Math.random() * picked.length)]; kind = 'pick'; }
    else { who = coming[Math.floor(Math.random() * coming.length)]; kind = 'come'; }
    if (!alive(who)) return null;
    const line = pickNew(SPILL_TALK[kind], sp.lastLine);
    sp.lastLine = line;
    this.speak(who, line);
    return { who, kind, line };
  },

  /** こぼれ拘束のあいだ（拘束中の敵の番）：拘束に加わっていない子は、こぼれた雫を拾いに来る */
  //   2026-11-29：ゆっくり（stepEvery 回の番に 1 歩・glideSec 秒かけて歩く）。待つ番も、雫のほうを向いて、ほかのことはしない
  spillBindAct(e) {
    const bound = this.bound;
    if (!bound?.spill || e.kind !== 'enemy' || e.hp <= 0 || e.decoyOf != null || bound.binders.some((b) => b.unit === e)) return false;
    const K = S(this).spillBind;
    const binder = bound.binders.find((b) => b.unit.id === bound.spill.by)?.unit;
    const call = (binder ? this.girlHook('spillBindMod', binder)?.callRange ?? 0 : 0) + (bound.spill.boost?.callAdd ?? 0);   // とろけバニー：遠くの子まで呼ぶ・ウェブ・壁ぎわ
    const t = this.spills().filter((s) => chebyshev(s.x, s.y, e.tx, e.ty) <= K.seekRange + call + webPickReach(this.p, e.speciesId, this.B))
      .sort((a, b) => (b.kind !== 'exp' && b.kind !== 'npc') - (a.kind !== 'exp' && a.kind !== 'npc') || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
    if (!t) return false;
    e.spillStepWait = (e.spillStepWait ?? 0) + 1;
    if (e.spillStepWait < (K.stepEvery ?? 1)) { e.setDir?.(t.x - e.tx, t.y - e.ty); return true; }
    e.spillStepWait = 0;
    const fx = e.tx;
    const fy = e.ty;
    if (!evStepTo(this, e, t)) return false;
    if (K.glideSec && (e.tx !== fx || e.ty !== fy)) e.glide = { fx, fy, at: nowSec(), dur: K.glideSec };   // ゆっくり歩く（見た目。dungeon/unit.js の renderTile）
    e.spillCollectSec = bound.spill.sec;
    if (!e.spillBindSeen) {
      e.spillBindSeen = true;
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 36, text: '拾いに来た♡', color: this.theme(e).main, size: 16, life: 1.2 });
    }
    this.spillPickTurn();
    return true;
  },

  // ---------------- こぼれ連鎖の大技「ぜんぶ搾り出す」（2026-11-29） ----------------
  spillFinaleStart(e) {
    e.spillFinale = { at: (this.exp.turnCount ?? 0) + 1 };
    e.intent = { kind: 'finisher', label: 'ぜんぶ搾り出す（こぼれ）', sub: '能力がまとめてこぼれる：離れるか、叩いて止める', spillFinale: true };
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.6, x: b.x, y: this.head(e).y - 60, text: '「ぜんぶ搾り出す」を構えた……', color: '#ffd36b', size: 22, life: 2.0, wobble: 0.08 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
    this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['もう止まらないね♡ ……次で、ぜーんぶ搾り出してあげる', '次の番で、まとめて出しちゃお。離れるなら、今だよ？', '叩いて止める？ それとも、ぜんぶ出してみる？'])); });
    this.emit('log', 'girlNote', { text: `${e.name}が「ぜんぶ搾り出す」を構えた（次の番。隣にいると、能力がまとめてこぼれる。離れるか、叩けば止まる）` });
  },

  /** 構えた子の番（enemyDecide から）。まだなら構えたまま。来たら、隣なら撃つ・離れていれば空振り。undefined：構えていない */
  spillFinaleAct(e, dist) {
    const F = e.spillFinale;
    if (!F) return undefined;
    if (this.bound || this.defeated || this.solo) return undefined;
    e.intent = null;
    if ((this.exp.turnCount ?? 0) < F.at) {
      e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
      return null;
    }
    e.spillFinale = null;
    const b = this.body(e);
    if (dist > 1) {
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: '空振り', color: '#b9a8c4', size: 20, life: 1.2 });
      this.speak(e, pick(['……逃げられちゃった。次は、逃がさないから', 'あれ、いない……離れるの、上手になったね', 'せっかく、ぜんぶ出させてあげようと思ったのに']));
      return null;
    }
    const Fn = S(this).finale;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.35, mode: 'full', life: 1.2, inSec: 0.05 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 170, text: 'ぜんぶ、搾り出された……', color: '#ffd36b', size: 30, life: 2.4, wobble: 0.12 });
    this.emit('se', { id: 'flashback', gain: 0.8 });
    this.spillFrom(e, Fn.n, { label: 'ぜんぶ搾り出す', log: `${e.name}の「ぜんぶ搾り出す」で、経験値と能力がまとめてこぼれた` });
    for (let i = 0; i < Fn.pieces; i++) this.spillPiece(e, this.spillTiles(1)[0], { force: true });
    this.later(0.8, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['ぜーんぶ、出ちゃったね♡ ……みんな、拾っていいよ', 'からっぽの顔……床に散らばったの、ぜんぶあなたのだよ', '今まで集めてきたの、こんなにあったんだ。みんなで分けるね'])); });
    this.actedThisTurn = true;
    return null;
  },

  /** 構えた子を叩いた：止まる */
  spillFinaleBreak(e) {
    if (!e?.spillFinale) return;
    e.spillFinale = null;
    e.intent = null;
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: '搾り出しを止めた！', color: '#9fe3ff', size: 22, life: 1.4 });
    this.emit('log', 'girlNote', { text: `${e.name}の「ぜんぶ搾り出す」を止めた` });
  },

  // ---------------- 口移し（2026-11-29） ----------------
  /** 雫を拾った子が、隣の子へ口移しで渡す（mouthPass.chance）。渡した先を返す（渡さなければ null） */
  spillMouthPass(u, s) {
    const M = S(this).mouthPass;
    if (!M || !u || u.kind !== 'enemy' || Math.random() >= M.chance) return null;
    const near = this.exp.units.filter((v) => v !== u && v.kind === 'enemy' && v.hp > 0 && v.decoyOf == null && chebyshev(v.tx, v.ty, u.tx, u.ty) <= 1);
    if (!near.length) return null;
    const v = near[Math.floor(Math.random() * near.length)];
    const th = this.theme(v);
    this.fx({ type: 'flow', from: this.head(u), to: this.head(v), shapes: ['lips', 'heart', 'dot'], colors: [th.main, '#ffffff', '#ff9fd0'], count: 10, size: [4, 8], life: 0.5, glow: true });
    this.fx({ type: 'callout', delay: 0.15, x: this.body(v).x, y: this.head(v).y - 56, text: `口移し♡　×${M.mul}`, color: th.main, size: 18, life: 1.4, wobble: 0.06 });
    if (!this.spillGulpQuiet && Math.random() < 0.5) this.speak(u, pick(['はい、あーん……んっ♡ 半分こ、じゃなくて、ぜんぶあげる', 'ん……口移し。この人の、まだあったかいよ', '見てて。あなたのを、この子にあげちゃう']));
    this.emit('se', { id: 'kissAir', tx: v.tx, ty: v.ty });
    this.emit('log', 'girlNote', { text: `${u.name}が、拾った${s.kind === 'exp' ? '経験値' : `「${s.name}」`}を、${v.name}に口移しで渡した（${v.name}が ×${M.mul} で育つ）` });
    return v;
  },

  /** 女の子が拾った能力が、その子のウェブの「奪った力の枠」に宿る（battle/girlSockets.js） */
  girlSocketTake(u, s) {
    if (!u || u.kind !== 'enemy' || !s?.id) return null;
    const res = socketTake(this.p, u.speciesId, { kind: s.kind, id: s.id, name: s.name ?? s.id });
    if (!res) return null;
    const ub = this.body(u);
    const th = this.theme(u);
    this.fx({ type: 'ring', delay: 0.5, x: ub.x, y: this.head(u).y - 10, r: 46, color: '#7ff0ff', width: 4, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'callout', delay: 0.6, x: ub.x, y: this.head(u).y - 88, text: res.upgraded ? `奪った「${s.name}」が、深く宿った（${res.entry.lv} 段）` : `奪った「${s.name}」が、ウェブに宿った`, color: '#7ff0ff', size: 18, life: 2.2, wobble: 0.06 });
    this.emit('log', 'girlNote', { text: `${u.name}のウェブの「奪った力の枠」に、主人公の「${s.name}」が宿った${res.upgraded ? `（${res.entry.lv} 段）` : ''}${res.replaced ? `（「${res.replaced.name}」と入れかわった）` : ''}。祭壇で取り返せる` });
    void th;
    this.emit('persist');
    return res;
  },

  /** こぼれ技か（数値で決まっているもの・こぼれ拘束・ウェブの外周でこぼれ技になったもの） */
  spillSkillOf(e, skillId) {
    if (!skillId) return false;
    if (this.bodyBurstSpill?.(e)) return true;   // はち切れたあと（2026-12-01。combatBigBody.js）：どの技もこぼれ技
    if (isSpillSkill(skillId)) return true;
    return Boolean(e?.speciesId && webSpillSkills(this.p, e.speciesId, this.B).has(skillId));
  },
  /** ウェブの外周「こぼし上手」：こぼれる量の上乗せ（端数は確率） */
  spillWebAdd(e) {
    const a = e?.speciesId ? webSpillAdd(this.p, e.speciesId, this.B) : 0;
    return Math.floor(a) + (Math.random() < a - Math.floor(a) ? 1 : 0);
  },

  /** こぼれ技が連鎖しているあいだ：こぼれ技を選びやすい（×1 + weightPer × 連鎖） */
  spillChainWeights(e, actions) {
    const K = S(this).spillSkill;
    const chain = this.spillChainNow();
    if (!K) return;
    // 続けて使うと決めた子（2026-12-06。spillRepeatPlan）：その技が届くなら、その技だけ（1 回きり）
    const R = e.spillRepeat;
    if (R) {
      e.spillRepeat = null;
      const hit = (this.exp.turnCount ?? 0) - R.turn <= 2 ? actions.find((a) => a.skillId === R.skillId) : null;
      if (hit) {
        const total = actions.reduce((s, a) => s + (a.weight > 0 ? a.weight : 0), 0);
        for (const a of actions) if (a !== hit) a.weight = 0;
        hit.weight = Math.max(1, total);
        return;
      }
    }
    if (chain <= 0) return;
    for (const a of actions) if (a.skillId && this.spillSkillOf(e, a.skillId)) a.weight *= 1 + (K.weightPer ?? 0) * chain;
  },

  /**
   * 倒れた（2026-11-29。combatDefeat.defeatHarvest から）：床にまき散らした経験値を、まわりの子が回収していく。
   *   近い子から、いちばん近い雫へ。tickSec ごとに perTick 粒。ゴクッの音は gulpEvery 粒に 1 回（うるさくならないように）
   * @returns {number} 回収にかかる秒数
   */
  spillHarvest(units) {
    const H = S(this).harvest ?? { range: 12, tickSec: 0.18, perTick: 2, gulpEvery: 3 };
    const girls = (units ?? []).filter((u) => u && u.kind === 'enemy' && u.hp > 0 && this.exp.units.includes(u));
    const pool = this.spills().filter((s) => girls.some((u) => Math.max(Math.abs(u.tx - s.x), Math.abs(u.ty - s.y)) <= H.range));
    if (!girls.length || !pool.length) return 0;
    const ticks = Math.ceil(pool.length / H.perTick);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: 'girlMock', gain: 0.85, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 160, text: `まき散らした経験値を、${girls.length} 人が回収していく……`, color: '#ff7ab8', size: 22, life: 2.4, wobble: 0.05 });
    this.emit('log', 'girlNote', { text: `倒れたまわりで、まき散らした経験値（${pool.length} つ）を、${girls.map((u) => u.name).join('・')}が回収していく……` });
    let k = 0;
    for (let t = 0; t < ticks; t++) {
      this.later(0.6 + t * H.tickSec, () => {
        for (let j = 0; j < H.perTick; j++) {
          const list = this.spills();
          const live = girls.filter((u) => this.exp.units.includes(u));
          if (!list.length || !live.length) return;
          // いちばん近い子と雫の組
          let best = null;
          for (const s of list) for (const u of live) {
            const d = Math.max(Math.abs(u.tx - s.x), Math.abs(u.ty - s.y));
            if (d <= H.range && (!best || d < best.d)) best = { s, u, d };
          }
          if (!best) return;
          k += 1;
          this.spillGulpQuiet = k % (H.gulpEvery ?? 3) !== 1;   // ゴクッは、何粒かに 1 回
          this.spillPick(best.u, best.s);
          this.spillGulpQuiet = false;
        }
      });
    }
    return 0.6 + ticks * H.tickSec;
  },

  /**
   * 多段のこぼれ技（2026-11-29）：当たるたびに 1 つぶんこぼれる（あしうら小悪魔の技は、自分のしくみで拍ごとにこぼす）。
   *   最後の拍は、いつもの spillByStrike（技ごとの量）も
   */
  spillMultiHit(e, skillId, index, count) {
    if (!e || this.bound || this.defeated || !this.spillSkillOf(e, skillId)) return 0;
    if (S(this).perHit?.[skillId] != null) return 0;
    const first = index === 0;
    return this.spillFrom(e, 1, { quiet: !first, label: `こぼれた……（${index + 1}/${count}）`, log: `${e.name}の多段の技で、当たるたびに経験値がこぼれる（${count} 回）` });
  },

  /** ほかの子の技で、まき散らす（balance の girls.soleImp.spill.by。拘束のあいだは無し）。こぼれ癖があると、必ず・1 つ多く */
  spillByStrike(e, skillId) {
    const row = S(this).by?.[skillId];
    if (!row || this.bound || !e) return 0;
    const [n, chance, label] = row;
    const habit = weakPct(this.p, 'spillHabit') > 0;
    const tiny = this.shrunk?.() ?? false;   // 小さくされているあいだ：こぼれやすい（たくさんこぼれるのは spillFrom）
    if (Math.random() >= Math.min(1, chance * (habit ? 2 : 1)) * (tiny ? this.B.girlCombo?.shrinkStrikeChanceMul ?? 1 : 1) * (S(this).other?.strike ?? 1)) return 0;   // 2026-12-06：こぼれ癖でも、必ずではなく ×2
    return this.spillFrom(e, n + (habit ? 1 : 0) + this.spillWebAdd(e), { label, log: `${e.name}に押しつぶされて、経験値がまわりにまき散らされた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）` });
  },

  /** こぼれる演出：とろっとしたかたまりが、弧を描いて飛び、床でべちゃっと広がる */
  //   size：経験値の雫の大きさ（1〜4。重なって大きくなったほど、べちゃっと大きく。4：特大）
  spillFlowFx(from, t, kind, delay = 0, size = 1) {
    const L = SPILL_LOOK[kind];
    const T = this.B.tile.size;
    const to = this.spot(t.x, t.y);
    const big = kind !== 'exp' && kind !== 'npc';
    const n = big ? 16 : 3 + 2 * size;
    // 2026-11-28：どこに落ちたか分かるように。主人公から落ちる先へ細い線（すぐ消える）→ 弧を描いて飛ぶ → 落ちたマスが光って残る
    this.fx({ type: 'telegraph', delay, from: { x: from.x, y: from.y - 20 }, to, color: L.color, width: big ? 6 : 3, alpha: 0.55, life: 0.55 });
    // 2026-11-29：生々しく。とろっとした太い流れ（大小の粒・泡）が高く弧を描き、べちゃっと落ちて、しぶきの冠が立つ
    const arc = 70 + Math.random() * 70;
    this.fx({ type: 'flow', delay, from: { x: from.x, y: from.y - 20 }, to, shapes: ['dot', 'dot', 'bubble', 'heart'], colors: [L.color, '#ffffff', '#ffd6ec'], count: n + 4, size: [3, big ? 14 : 8 + size * 1.5], life: 0.5, arc, glow: true });
    this.fx({ type: 'flow', delay: delay + 0.06, from: { x: from.x, y: from.y - 20 }, to, shapes: ['dot'], colors: [L.color], count: 3, size: [2, 4], life: 0.62, arc: arc * 0.8 });   // 糸を引いて、遅れて落ちる粒
    this.fx({ type: 'burst', delay: delay + 0.5, x: to.x, y: to.y + 6, shapes: ['dot', 'dot', 'bubble'], colors: [L.color, '#ffffff', '#ffd6ec'], count: n + 6, speed: [60, 170], size: [2, 7], life: 0.6, gravity: 380 });   // しぶきの冠
    this.fx({ type: 'burst', delay: delay + 0.52, x: to.x, y: to.y + 10, shapes: ['dot'], colors: [L.color], count: 6, speed: [20, 60], size: [3, 6], life: 0.8, gravity: 60 });   // 床に飛び散る、重い粒
    this.fx({ type: 'ring', delay: delay + 0.5, x: to.x, y: to.y + 10, r: big ? 34 : 12 + 7 * size, squash: 0.45, color: L.color, width: size >= 2 ? 4 : 3, alpha: 0.85, life: 0.45 });
    this.fx({ type: 'ring', delay: delay + 0.62, x: to.x, y: to.y + 10, r: big ? 48 : 18 + 9 * size, squash: 0.4, color: '#ffffff', width: 2, alpha: 0.5, life: 0.5 });
    this.fx({ type: 'tileMark', delay: delay + 0.45, x: to.x, y: to.y + 4, size: T * (big ? 1 : 0.6 + 0.15 * size), color: L.color, alpha: 0.9, life: 1.6 });
    if (!big && size >= 4) this.fx({ type: 'burst', delay: delay + 0.5, x: to.x, y: to.y - 6, shapes: ['heart', 'dot', 'bubble'], colors: [L.color, '#ff4fa3', '#ffffff'], count: 22, speed: [80, 220], size: [4, 10], life: 0.9, gravity: 300, glow: true });   // 特大：はね上がるしぶき
    if (!big && (size >= 4 || (size >= 2 && Math.random() < 0.35))) this.fx({ type: 'callout', delay: delay + 0.5, x: to.x + 10, y: to.y - 18, text: size >= 4 ? 'どぷっ……♡' : size >= 3 ? 'べちゃっ……' : 'ぴちゃっ', color: L.color, size: 13 + 2 * size, life: 0.8, rise: 10 });
  },

  /**
   * スキルかノードがひとつこぼれる（その階で perFloor まで）。どちらを持っているかで選ぶ（両方なら、くじ）
   * @returns {object|null} 床に落ちたもの
   */
  //   force：その階の上限（perFloor）を越えても、こぼす（こぼれ連鎖の大技・こぼれ拘束）。nodeOnly：スキルウェブのノードだけ
  spillPiece(e, t, { force = false, nodeOnly = false } = {}) {
    const C = S(this).web;
    const run = this.save.currentRun;
    const key = this.floorKey();
    if (!t) return null;
    if (run.spillWebFloor?.key !== key) run.spillWebFloor = { key, n: 0 };
    if (!force && run.spillWebFloor.n >= C.perFloor + (flag(this, 'blessing') ? 1 : 0)) return null;
    if (nodeOnly) {
      const ns = ownedHeroNodes(this.p);
      if (!ns.length) return null;
      const s = this.spillNode(ns[Math.floor(Math.random() * ns.length)], t);
      run.spillWebFloor.n += 1;
      this.spillFlowFx(this.body(this.exp.hero), t, s.kind, 0.35);
      return s;
    }
    const skills = Object.entries(run.runSkills ?? {}).filter(([id, lv]) => lv > (RUN_SKILLS_BY_ID[id]?.weapon ? 1 : 0)).map(([id]) => id).filter((id) => RUN_SKILLS_BY_ID[id]?.active);   // レリックの技能はこぼれない   // 武器技は Lv1 より下がらない
    const nodes = ownedHeroNodes(this.p);
    const rares = Object.keys(RARE_SKILLS).filter((id) => rareOwned(this.p, id));   // 2026-11-29：開いたレアスキルも、まれにこぼれる
    const pickSkill = skills.length && (!nodes.length || Math.random() < C.skillShare);
    let s = null;
    if (rares.length && Math.random() < (C.rareShare ?? 0)) s = this.spillRare(rares[Math.floor(Math.random() * rares.length)], t);
    else if (pickSkill) s = this.spillSkill(skills[Math.floor(Math.random() * skills.length)], t);
    else if (nodes.length) s = this.spillNode(nodes[Math.floor(Math.random() * nodes.length)], t);
    if (!s) return null;
    run.spillWebFloor.n += 1;
    this.spillFlowFx(this.body(this.exp.hero), t, s.kind, 0.35);
    return s;
  },

  /**
   * 能力がこぼれる（2026-11-29。spillFrom から。balance.girls.soleImp.spill.stat[kind]）：
   *   rp：雪辱ポイント／mpMax：鍛えた我慢の最大値（段）／guard：鍛えた部位への抵抗（段。持っている部位から 1 つ）
   *   経験値がこぼれた回の chance（とどめのドレインのまき散らしは quietChance）で、いまの量の rate（最低 min）が、ひとかたまりで床に落ちる。
   *   1 つの階で perFloor 回まで（種類ごと）。踏めば拾い戻せる。女の子に拾われると、なくなる（その子が育つ）。拾われなければ、階を移ると戻る。
   *   勇者のウェブ「こぼれぬ器」があれば、こぼれない
   */
  spillStatTry(kind, quiet = false, near = false) {
    const R = S(this).stat?.[kind];
    const p = this.p;
    if (!R || heroSpillLocked(this.save)) return null;
    // いまの量（無ければ、こぼれない）
    let attr = null;
    let have = 0;
    if (kind === 'rp') have = p.rp ?? 0;
    else if (kind === 'mpMax') have = trainLv(p, 'maxMp');
    else {
      const parts = TRAIN_PARTS.filter((a) => trainLv(p, `guard.${a}`) > 0);
      if (!parts.length) return null;
      attr = parts[Math.floor(Math.random() * parts.length)];
      have = trainLv(p, `guard.${attr}`);
    }
    if (have <= 0) return null;
    const run = this.save.currentRun;
    const key = this.floorKey();
    if (run.spillStatFloor?.key !== key) run.spillStatFloor = { key, n: {} };
    if ((run.spillStatFloor.n[kind] ?? 0) >= R.perFloor) return null;
    if (Math.random() >= (quiet ? R.quietChance ?? R.chance : R.chance)) return null;
    const amt = Math.min(have, Math.max(R.min, Math.round(have * R.rate)));
    const s = this.spillStatDrop(kind, attr, amt, { quiet, near });
    if (s) run.spillStatFloor.n[kind] = (run.spillStatFloor.n[kind] ?? 0) + 1;
    return s;
  },

  /**
   * 能力を amt だけ減らして、ひとかたまりで床に落とす（2026-11-30。spillStatTry・搾り出し から）。確率や、階ごとの上限は見ない
   * @returns {object|null} 床に落ちた雫
   */
  spillStatDrop(kind, attr, amt, { quiet = false, near = false } = {}) {
    const p = this.p;
    if (!(amt > 0)) return null;
    const t = this.spillTiles(1, near)[0];
    if (!t) return null;
    this.spillStatTake(kind, attr, amt);
    const id = `${kind}${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    const name = this.spillStatName(kind, attr, amt);
    const s = { x: t.x, y: t.y, kind, id, attr, name, amt, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (p.spillStatPending ??= []).push({ id, kind, attr, amt });
    this.spillFlowFx(this.body(this.exp.hero), t, kind, 0.3);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const tail = kind === 'rp' ? '悔しさまで、こぼれた' : kind === 'mpMax' ? 'こらえる力まで、こぼれた' : kind === 'resist' ? '耐える力まで、こぼれた' : '守りまで、こぼれた';
    // 2026-12-02：量はアイコンつきのポップアップ（右）で出すので、ここは一言だけ・主人公の左に（同じ所に出て、ポップアップを隠していた）
    this.fx({ type: 'callout', delay: 0.45 + 0.25 * ALL_STAT_KINDS.indexOf(kind), x: hb.x - 150, y: this.head(hero).y - 40 - 34 * ALL_STAT_KINDS.indexOf(kind), text: tail, color: SPILL_LOOK[kind].color, size: quiet ? 15 : 17, wobble: 0.06, life: 2.0 });
    this.emit('se', { id: 'spillNode', delay: 0.3, gain: 0.8 });
    this.emit('log', 'girlNote', { text: `${name}がこぼれた（踏めば拾い戻せる。女の子に拾われると、なくなる。拾われなければ、階を移ると戻る）` });
    this.emit('persist');
    return s;
  },

  /** こぼれた能力の名前（「雪辱ポイント -60」「我慢の最大値 -120」「口への抵抗 -6%」） */
  spillStatName(kind, attr, amt) {
    const T = this.B.heroTrain ?? {};
    if (kind === 'rp') return `雪辱ポイント -${amt}`;
    if (kind === 'mpMax') return `我慢の最大値 -${amt * (T.maxMp?.per ?? 1)}`;
    if (kind === 'resist') return `${ATTRS[attr]?.label ?? attr}の耐性 -${amt}`;
    return `${ATTRS[attr]?.label ?? attr}への抵抗 -${amt * (T.guard?.per ?? 1)}%`;
  },

  /** 能力を、こぼした分だけ減らす（mpMax は、いまの我慢の最大値にもすぐ効く） */
  spillStatTake(kind, attr, amt) {
    const p = this.p;
    const T = this.B.heroTrain ?? {};
    if (kind === 'rp') { p.rp = Math.max(0, (p.rp ?? 0) - amt); this.lossPopup?.('rp', amt); }
    else if (kind === 'mpMax') { setTrainLv(p, 'maxMp', trainLv(p, 'maxMp') - amt); this.eco?.applyBaseStats?.(); this.lossPopup?.('maxMp', amt * (T.maxMp?.per ?? 1)); }
    else if (kind === 'resist') { p.resistances ??= {}; p.resistances[attr] = Math.max(this.B.resist?.floor ?? -100, (p.resistances[attr] ?? 0) - amt); this.lossPopup?.('resist', amt, { attr }); }
    else { setTrainLv(p, `guard.${attr}`, trainLv(p, `guard.${attr}`) - amt); this.lossPopup?.('guard', amt * (T.guard?.per ?? 1), { attr }); }
  },

  /** こぼれた能力が、主人公に戻る（拾い戻した・階を移った） */
  spillStatGive(kind, attr, amt) {
    const p = this.p;
    if (kind === 'rp') p.rp = (p.rp ?? 0) + amt;
    else if (kind === 'mpMax') { setTrainLv(p, 'maxMp', trainLv(p, 'maxMp') + amt); this.eco?.applyBaseStats?.(); }
    else if (kind === 'resist') { p.resistances ??= {}; p.resistances[attr] = Math.min(this.B.resist?.cap ?? 100, (p.resistances[attr] ?? 0) + amt); }
    else setTrainLv(p, `guard.${attr}`, trainLv(p, `guard.${attr}`) + amt);
  },

  /** スキルが 1 段こぼれる（1 段なら、なくなる） */
  spillSkill(id, t) {
    const run = this.save.currentRun;
    const lv = run.runSkills[id];
    if (lv <= 1) {
      delete run.runSkills[id];
      run.skillSlots = (run.skillSlots ?? []).filter((x) => x !== id);
    } else run.runSkills[id] = lv - 1;
    const name = RUN_SKILLS_BY_ID[id]?.name ?? id;
    const s = { x: t.x, y: t.y, kind: 'skill', id, name, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (run.spillPending ??= []).push({ kind: 'skill', id });
    this.spillPieceFx('skill', `スキル「${name}」がこぼれた！`);
    this.emit('log', 'girlNote', { text: `踏みこぼし：スキル「${name}」がこぼれた（踏めば拾い戻せる。女の子に拾われると、なくなる。拾われなければ、階を移ると戻る）` });
    return s;
  },

  /**
   * スキルウェブのノードを閉じる（拠点の強化の段を下げる）。戻すための prev を返す。閉じられなければ null
   *   o.mode・o.by（2026-12-11）：左に出る「自分のウェブが無くなった」演出（ui/heroWebLossFx.js）の形と、相手。
   *   spill こぼれた・absorb 吸われた・rewrite 書き換えられた
   */
  closeHeroNode(id, o = {}) {
    const p = this.p;
    const def = heroNodeDef(id);
    if (!def?.ups) return null;
    const before = heroWebView(p);
    const prev = {};
    p.baseUpgrades ??= {};
    for (const [up, lv] of Object.entries(def.ups)) {
      prev[up] = p.baseUpgrades[up] ?? 0;
      const next = Math.min(prev[up], lv - 1);
      p.baseUpgrades[up] = next;
      if (up === 'maxMp') { this.hs.maxMp = Math.max(1, this.hs.maxMp - (prev[up] - next) * this.B.baseUpgradeValues.maxMp); this.hs.mp = Math.min(this.hs.mp, this.hs.maxMp); this.lossPopup?.('maxMp', (prev[up] - next) * this.B.baseUpgradeValues.maxMp, { delay: 0.5 }); }
    }
    this.heroWebLoss([id], before, o.mode ?? 'spill', o.by ?? null);
    return prev;
  },

  /** 自分のウェブが無くなった：左の演出へ（by：その子。色と名前。force：回想の中でも見せる＝技の回想 battle/fxLab.js。2026-12-18） */
  heroWebLoss(ids, before, mode, by = null, { force = false } = {}) {
    if (this.save.sandboxBackup && !force) return;
    const names = ids.map((id) => heroNodeDef(id)?.name ?? (id.startsWith('r:') ? RARE_SKILLS[id.slice(2)]?.name : null)).filter(Boolean);
    // 2026-12-13：搾る部位：吸った子のチャームポイント（しっぽの子は口）。こぼれた（相手のいない）ときは、拘束している子（正面 → 後ろ → 横）・シーンの主役
    const lead = by ? null : this.squeezeLead?.();
    const who = by ?? lead?.unit ?? null;
    const part = who ? (tentacleOf(who.speciesId) ? 'mouth' : [charmAttrsOf(who.speciesId)?.[0]].find((a) => a && a !== 'all' && ATTRS[a]) ?? 'bust') : null;
    this.emit('heroWebLoss', { ids, before, mode, names, part, partColor: who ? this.theme(who)?.main ?? '#ff4fa3' : null, by: by ? { name: by.name, color: this.theme(by)?.main ?? '#ff4fa3', speciesId: by.speciesId } : null });
  },

  /** スキルウェブのノードがひとつこぼれる（そのノードは閉じる） */
  spillNode(id, t) {
    const def = heroNodeDef(id);
    const prev = this.closeHeroNode(id);
    const s = { x: t.x, y: t.y, kind: 'node', id, name: def.name, color: heroNodeColor(id), prev, born: this.exp.turnCount, seed: Math.random() * 10 };   // color：ノードの色分け（2026-12-16）
    this.spills().push(s);
    (this.p.spillNodePending ??= []).push({ id, prev });
    this.spillNodeBatchFx(def.name);   // 2026-12-13：同じときにこぼれた分は、知らせを 1 つに
    this.spillNodeFlightFx(t);
    return s;
  },

  /**
   * レアスキルがこぼれる（2026-11-29）：勇者のウェブのレアスキルが閉じて、床に落ちる。
   *   踏めば拾い戻せる。女の子に拾われると、もう戻らない（ウェブで開き直す）。その子のスキルウェブが 1 周分進む。拾われなければ、階を移ると戻る
   */
  spillRare(id, t) {
    const p = this.p;
    const def = RARE_SKILLS[id];
    const wasEquipped = p.rareEquip === id;
    const before = heroWebView(p);
    p.rareSkills[id] = false;
    this.heroWebLoss([`r:${id}`], before, 'spill');
    if (wasEquipped) p.rareEquip = null;
    const s = { x: t.x, y: t.y, kind: 'rare', id, name: def.name, equipped: wasEquipped, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (p.spillRarePending ??= []).push({ id, equipped: wasEquipped });
    this.spillRareFx(t, def.name);
    this.emit('log', 'girlNote', { text: `レアスキル「${def.name}」がこぼれた！（踏めば拾い戻せる。女の子に拾われると、もう戻らない。拾った子のスキルウェブが 1 周分進む。拾われなければ、階を移ると戻る）` });
    return s;
  },

  /**
   * ノードがこぼれた（2026-12-11）：胸から、ウェブのかけらが糸を引きちぎって飛び出し、弧を描いて床へ落ちる。
   *   胸のところで糸がはじけ（細い光の線が四方へ）、落ちた所に水色の輪と、くもの巣の紋がひろがる
   */
  spillNodeFlightFx(t) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const chest = { x: hb.x, y: hb.y - 34 };
    const to = this.spot(t.x, t.y);
    const T = this.B.tile.size;
    const COL = ['#7fd8ff', '#ffffff', '#ff2a3d'];
    this.fx({ type: 'burst', delay: 0.2, x: chest.x, y: chest.y, shapes: ['heartLine', 'dot', 'star'], colors: COL, count: 22, speed: [120, 260], size: [3, 8], life: 0.6, gravity: 120, glow: true });   // 糸がはじける
    this.fx({ type: 'ring', delay: 0.2, x: chest.x, y: chest.y, r: 46, color: '#7fd8ff', width: 4, alpha: 0.95, life: 0.45 });
    this.fx({ type: 'flow', delay: 0.28, from: chest, to: { x: to.x, y: to.y - 8 }, shapes: ['star', 'dot', 'heart'], colors: COL, count: 16, size: [3, 8], life: 0.55, arc: 110, spread: 10, glow: true });   // 弧を描いて床へ
    this.fx({ type: 'beam', delay: 0.3, from: chest, to: { x: to.x, y: to.y - 8 }, color: '#7fd8ff', width: 5, life: 0.45 });   // ちぎれた糸のなごり
    this.fx({ type: 'ring', delay: 0.82, x: to.x, y: to.y + 6, r: 44, squash: 0.45, color: '#7fd8ff', width: 5, alpha: 0.95, life: 0.6 });
    this.fx({ type: 'ring', delay: 0.95, x: to.x, y: to.y + 6, r: 70, squash: 0.45, color: '#ffffff', width: 2, alpha: 0.7, life: 0.7 });
    this.fx({ type: 'glyph', delay: 0.85, x: to.x, y: to.y + 6, style: 'heart', color: '#7fd8ff', sub: '#ff2a3d', r: 52, life: 1.4, spin: 1.5 });
    this.fx({ type: 'tileMark', delay: 0.85, x: to.x, y: to.y + 4, size: T * 1.2, color: '#7fd8ff', alpha: 0.9, life: 2.6 });
    this.fx({ type: 'burst', delay: 0.85, x: to.x, y: to.y - 6, shapes: ['star', 'dot'], colors: ['#7fd8ff', '#ffffff'], count: 18, speed: [50, 150], size: [3, 6], life: 0.8, gravity: -60, glow: true });
  },

  /** レアスキルがこぼれた：虹色の光の柱・画面のふち・大きな文字・重い鈴 */
  spillRareFx(t, name) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const T = this.B.tile.size;
    const to = this.spot(t.x, t.y);
    const RAINBOW = ['#7ff0ff', '#ffd36b', '#ff8fe0', '#b8a8ff', '#9fffb8'];
    this.fx({ type: 'wash', delay: 0.2, color: '#7ff0ff', alpha: 0.35, mode: 'full', life: 1.6, inSec: 0.05 });
    this.fx({ type: 'flash', delay: 0.2, color: '#ffffff', alpha: 0.4, life: 0.3 });
    this.fx({ type: 'beam', delay: 0.3, from: { x: hb.x, y: hb.y - 30 }, to, color: '#7ff0ff', width: 18, life: 0.9 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.6 + k * 0.18, x: to.x, y: to.y + 6, r: 50 + k * 30, squash: 0.45, color: RAINBOW[k], width: 6, alpha: 0.95, life: 0.8 });
    this.fx({ type: 'burst', delay: 0.6, x: to.x, y: to.y - 10, shapes: ['star', 'heart', 'dot'], colors: RAINBOW, count: 46, speed: [80, 300], size: [4, 11], life: 1.3, gravity: -40, glow: true });
    this.fx({ type: 'tileMark', delay: 0.6, x: to.x, y: to.y + 4, size: T * 1.4, color: '#7ff0ff', alpha: 1, life: 3.5 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 170, text: `◆ レアスキル「${name}」がこぼれた！ ◆`, color: '#7ff0ff', size: 32, wobble: 0.12, life: 3.0 });
    this.fx({ type: 'callout', delay: 1.1, x: hb.x, y: this.head(hero).y - 132, text: '女の子に拾われたら、もう戻らない……', color: '#ffd6ec', size: 18, life: 2.6 });
    this.fx({ type: 'shake', delay: 0.4, power: 1.6 });
    this.emit('se', { id: 'spillNode', delay: 0.3, gain: 1.3 });
    this.emit('se', { id: 'ultimateCharge', delay: 0.5, gain: 0.8 });
  },

  /** レアスキルを女の子に拾われた：その子のスキルウェブが 1 周分進む（3 つのゾーンすべてに、いまの周 1 周分の点） */
  spillRareTaken(u, s) {
    const B = this.B;
    const lap = treeLap(this.p, u.speciesId, B);
    const total = B.skillTree.stageNeed.reduce((a, b) => a + b, 0) * (B.skillTree.laps?.needMul?.[lap - 1] ?? 1);
    this.treeGain(u, { charm: total, cruel: total, tease: total }, u);
    const to = this.body(u);
    const th = this.theme(u);
    const RAINBOW = ['#7ff0ff', '#ffd36b', '#ff8fe0', '#b8a8ff', '#9fffb8'];
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.8, inSec: 0.1 });
    this.fx({ type: 'beam', from: { x: to.x, y: to.y + 20 }, to: { x: to.x, y: to.y - 260 }, color: '#ffd36b', width: 26, life: 1.4 });
    for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: k * 0.15, x: to.x, y: to.y - 20, r: 60 + k * 40, color: RAINBOW[k], width: 7, alpha: 0.95, life: 0.9 });
    this.fx({ type: 'burst', x: to.x, y: this.head(u).y, shapes: ['star', 'heart'], colors: RAINBOW, count: 50, speed: [100, 320], size: [5, 12], life: 1.4, gravity: -60, glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: to.x, y: this.head(u).y - 70, text: `レアスキル「${s.name}」を、飲み込まれた……`, color: '#7ff0ff', size: 26, life: 2.8, wobble: 0.1 });
    const done = lapsDone(this.p, u.speciesId, B);
    this.fx({ type: 'callout', delay: 0.9, x: to.x, y: this.head(u).y - 38, text: `${u.name}のスキルウェブが、1 周分進んだ（${done} 周 回り終えた）`, color: '#ffd36b', size: 20, life: 2.8 });
    this.fx({ type: 'shake', power: 1.4 });
    this.emit('se', { id: 'ultimateBoom', gain: 0.9 });
    this.speak(u, pick(['これ、すっごく大事なものだったんでしょ？ ……もう、わたしのだよ♡', 'こんなにきれいなの、こぼしちゃうんだ……返さないよ', '飲みこんじゃった。あなたの切り札、わたしが使ってあげる']));
    this.emit('log', 'girlNote', { text: `${u.name}が、こぼれたレアスキル「${s.name}」を拾った（もう戻らない。ウェブで開き直す）。${u.name}のスキルウェブが 1 周分進んだ` });
  },

  /** スキル・ノードがこぼれた：大きく知らせる（画面のふち・文字・その種類の音） */
  /** スキルウェブのノードがこぼれた知らせ：同じときに 2 つ以上こぼれたら、まとめて 1 つ（2026-12-13） */
  spillNodeBatchFx(name) {
    const b = (this.nodeSpillBatch ??= { names: [], armed: false });
    b.names.push(name);
    if (b.armed) return;
    b.armed = true;
    this.later(0.05, () => {
      const names = b.names.splice(0);
      b.armed = false;
      if (!names.length) return;
      const list = names.map((nm) => `「${nm}」`).join('');
      this.emit('log', 'girlNote', { text: `踏みこぼし：スキルウェブのノード${list}${names.length > 1 ? `（${names.length} つ）` : ''}がこぼれて、閉じた（踏めば拾い戻せる。女の子に拾われると、なくなる。拾われなければ、階を移ると戻る）` });
      this.spillPieceFx('node', names.length > 1 ? `スキルウェブが ${names.length} つ、こぼれた！` : `スキルウェブ「${names[0]}」がこぼれた！`);
    });
  },

  spillPieceFx(kind, text) {
    const L = SPILL_LOOK[kind];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', delay: 0.3, color: L.color, alpha: 0.3, mode: 'edge', life: 1.4, inSec: 0.05 });
    this.fx({ type: 'flash', delay: 0.3, color: '#ffffff', alpha: 0.25, life: 0.25 });
    this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: this.head(hero).y - 120, text, color: L.color, size: 20, wobble: 0.08, life: 2.2 });   // 2026-12-13：小さく・揺らさない
    this.emit('se', { id: kind === 'skill' ? 'spillSkill' : 'spillNode', delay: 0.3, gain: 1.1 });
  },

  /** 拾えない雫か（たくし上げのメイドの、太ももの間。持ち主が倒れたら、ふつうの雫） */
  spillLocked(s) {
    if (s?.lockedBy == null) return false;
    if (this.exp.units.some((u) => u.id === s.lockedBy && u.hp > 0)) return true;
    s.lockedBy = null;
    return false;
  },

  /** 主人公が、こぼれたものの床を踏んだ（sigHeroStepped から）：拾い戻す */
  spillHeroStep(x, y) {
    if (this.defeated) return false;
    // 2026-11-30：拾い戻せるのは、そのマスに乗ったときだけ（「拾い戻しの手」のまわり 1 マスは、なくした）
    const fo = this.fountain?.();
    if (fo && fo.x === x && fo.y === y) return false;   // 泉に落ちた雫は、拾い戻せない（泉が飲む。2026-12-01）
    const list = this.spills().filter((q) => q.x === x && q.y === y && !this.spillLocked(q));
    if (!list.length) return false;
    for (const s of list) this.spillPick(this.exp.hero, s, { hero: true });
    return true;
  },

  /** 拾う：その床に立っている子（となりのマスからは拾わない）。主人公が立っていれば、主人公が拾い戻す。古いこぼれ経験値は、しみこんで消える */
  spillPickTurn() {
    const list = this.spills();
    if (!list.length) return;
    const life = S(this).lifeTurns ?? Infinity;
    const old = list.filter((s) => (s.kind === 'exp' || s.kind === 'npc') && (this.exp.turnCount ?? 0) - (s.born ?? 0) >= life);
    if (old.length) {
      this.exp.spills = list.filter((s) => !old.includes(s));
      this.emit('log', 'girlNote', { text: `こぼれ経験値 ${old.length} つが、床にしみこんで消えた` });
      this.emit('se', { id: 'expSoak', gain: 0.6 + 0.1 * Math.min(4, old.length) });   // 2026-12-11：もう取り戻せない音
      this.exp.refresh?.();
      return this.spillPickTurn();
    }
    for (const s of [...list]) {
      const u = this.exp.unitAt(s.x, s.y);
      if (this.spillLocked(s) && u?.id !== s.lockedBy) continue;   // 太ももの間（2026-12-01。たくし上げのメイド）：持ち主のほかは拾えない
      if (u === this.exp.hero) this.spillPick(u, s, { hero: true });
      else if (u?.kind === 'enemy' && u.hp > 0 && !u.decoyOf) this.spillPick(u, s);
    }
  },

  /** 拾った：女の子なら、その子が育つ（経験値・スキルウェブ）。主人公なら、こぼした分が戻る */
  spillPick(u, s, { hero = false } = {}) {
    const C = S(this);
    const list = this.spills();
    const i = list.indexOf(s);
    if (i < 0) return;
    list.splice(i, 1);
    // 口移し（2026-11-29）：拾った子が、隣の子へ渡す。渡された子が ×mouthPass.mul で育つ
    let passMul = 1;
    if (!hero) {
      const v = this.spillMouthPass(u, s);
      if (v) { u = v; passMul = C.mouthPass?.mul ?? 2; }
      this.bodyOnPick?.(u, s);   // 拾った雫でも、胸・お尻が育つ（2026-12-01。combatBigBody.js）
    }
    // 冒険者からこぼれた水色の雫（2026-11-30。combatSenseShare.js）：主人公なら冒険者に戻し、女の子なら育つ
    if (s.kind === 'npc') {
      this.npcSpillPick?.(u, s, { hero, mul: passMul });
      if (!hero) {
        this.emit('se', { id: 'spillPick', tx: u.tx, ty: u.ty, params: { kind: 'exp' } });
        if (!this.spillGulpQuiet) this.emit('se', { id: 'spillGulp', delay: 0.18, gain: 1.2, params: { size: 2, web: false } });
      }
      this.exp.refresh?.();
      return;
    }
    const L = SPILL_LOOK[s.kind];
    const T = this.B.tile.size;
    const at = this.spot(s.x, s.y);
    const to = this.body(u);
    if (hero) {
      this.spillReturn(s);
      if (s.potion) this.aphroGain(1);   // 媚薬入り：経験値は戻るが、媚薬が溜まる（ウィッチサキュバス）
      this.fx({ type: 'flow', from: at, to: { x: to.x, y: to.y - 20 }, shapes: ['dot', 'star'], colors: [L.color, '#ffffff'], count: 12, size: [3, 7], life: 0.4, glow: true });
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: s.kind === 'exp' ? '拾い戻した' : ALL_STAT_KINDS.includes(s.kind) ? `${s.name.replace(' -', ' +')}（拾い戻した）` : `「${s.name}」を拾い戻した`, color: L.color, size: s.kind === 'exp' ? 16 : 20, life: 1.6 });
      this.emit('se', { id: 'spillRegain', params: { kind: s.kind } });
      this.emit('log', 'girlNote', { text: s.kind === 'exp' ? `こぼれ経験値を拾い戻した（EXP +${s.exp}）` : `こぼれた「${s.name}」を拾い戻した` });
      this.exp.refresh?.();
      return;
    }
    if (s.potion) {   // 媚薬入りを踏んだ子は、しばらく発情して強くなる（ウィッチサキュバス）
      u.aphroHeatUntil = (this.exp.turnCount ?? 0) + 3;
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 62, text: '発情♡', color: '#ff5fb0', size: 16, life: 1.2 });
    }
    const self = u.speciesId === ID;
    const hugeMul = s.kind === 'exp' && (s.size ?? 1) >= 4 ? C.hugeMul ?? 1 : 1;   // 特大の雫（2026-11-29）：よく育つ
    const mul = (self ? C.pick.selfMul * (flag(this, 'snack') ? 1.5 : 1) : 1) * (isThief(u) ? C.pick.thiefMul : 1) * passMul * hugeMul * webPickMul(this.p, u.speciesId, this.B);   // ウェブの外周「拾い」
    const th = this.theme(u);
    if (this.bound?.spill) u.spillPickedSec = this.bound.spill.sec;   // こぼれ拘束のセリフ（拾ったばかり）
    // こぼれ拘束のあいだに拾った：拘束している子のしくみ（とろけバニー：とろけの宴で強くなる）
    if (this.bound?.spill) { const by = this.bound.binders.find((b) => b.unit.id === this.bound.spill.by)?.unit; if (by) this.girlHook('spillFeast', by, u, s); }
    if (s.kind === 'exp') {
      this.ledgerExp?.(u, s.exp);   // 奪われたものの台帳：こぼれを拾われた（主人公の EXP の量）
      this.gainDrainExperience(u, s.units * mul, { fromHero: false, shown: Math.round(s.exp * mul) });
      this.treeGain(u, scalePts(C.pick.points, mul), u);
      if (!this.spillGulpQuiet) this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 40, text: isThief(u) ? 'いただき〜♡' : self ? 'こぼれた分、いただき♡' : 'ひろった♡', color: th.main, size: 16, life: 1.2 });   // 倒れたあとの回収では、何粒かに 1 回
      if (self && flag(this, 'snack')) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.2));   // 拾い食い（ウェブ）
    } else if (ALL_STAT_KINDS.includes(s.kind)) {
      // 能力を拾われた：なくなる。飲み込んだ子が育つ（量に応じて）
      this.spillForget(s);
      const R = C.stat?.[s.kind] ?? {};
      const shown = s.name.replace(/ -/, ' ');
      this.ledgerItem?.(u, s.name);
      this.gainDrainExperience(u, this.B.rpDrain.expPerLevel * Math.min(R.expMax ?? 4, s.amt / (R.expPer ?? 20)) * mul, { fromHero: false });
      this.treeGain(u, scalePts(C.pick.points, (R.webMul ?? 3) * mul), u);
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: `${shown}を、拾われた……`, color: L.color, size: 20, life: 2.2, wobble: 0.08 });
      this.later(0.4, () => { if (this.exp.units.includes(u)) this.speak(u, pick(STAT_LINES[s.kind])); });
      this.emit('log', 'girlNote', { text: `${u.name}が、こぼれた${shown}を拾った（もう戻らない。${u.name}が育つ）` });
      this.emit('persist');
    } else if (s.kind === 'rare') {
      this.ledgerItem?.(u, `「${s.name}」`);
      this.spillForget(s);   // 拾われた：もう戻らない（ウェブで開き直す）
      this.heroWebLoss([`r:${s.id}`], null, 'taken', u);
      this.spillRareTaken(u, s);
      this.girlSocketTake(u, s);   // 奪った力の枠に宿る（2026-11-29）
    } else {
      this.ledgerItem?.(u, `「${s.name}」`);
      this.spillForget(s);   // 拾われた：もう戻らない
      if (s.kind === 'node') this.heroWebLoss([s.id], null, 'taken', u);
      this.girlSocketTake(u, s);   // 奪った力の枠に宿る（2026-11-29）
      this.gainDrainExperience(u, this.B.rpDrain.expPerLevel * mul, { fromHero: false });
      this.treeGain(u, scalePts(C.pick.webPoints, mul), u);
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: `「${s.name}」を拾われた……`, color: L.color, size: 20, life: 2.2, wobble: 0.08 });
      this.fx({ type: 'wash', color: L.color, alpha: 0.22, mode: 'edge', life: 1.0, inSec: 0.05 });
      this.emit('log', 'girlNote', { text: `${u.name}が、こぼれた${s.kind === 'skill' ? 'スキル' : 'ノード'}「${s.name}」を拾った（もう戻らない。${u.name}のウェブが大きく進む）` });
    }
    this.fx({ type: 'flow', from: at, to: { x: to.x, y: to.y - 20 }, shapes: ['dot', 'heart', 'star'], colors: [L.color, '#ffffff', th.main], count: 12, size: [3, 8], life: 0.45, glow: true });
    this.emit('se', { id: 'spillPick', tx: u.tx, ty: u.ty, params: { kind: s.kind } });
    // 2026-11-28：女の子が飲み込んだ：ゴクッ。雫が大きいほど大きく、深く（主人公の耳もとで聞かせる。場所で小さくしない）
    const big = s.kind !== 'exp' ? 3 : Math.min(4, s.size ?? 1);   // 4：特大（ゴクッ、ゴクッ……ゴクン）
    if (!this.spillGulpQuiet) this.emit('se', { id: 'spillGulp', delay: 0.18, gain: 0.7 + 0.35 * big, params: { size: big, web: s.kind !== 'exp' } });
    if (!this.spillGulpQuiet) this.fx({ type: 'callout', delay: 0.2, x: to.x + 56, y: this.head(u).y + 14, text: big >= 4 ? 'ゴクッ、ゴクッ……ゴクン♡♡' : big >= 3 ? 'ゴクッ……ゴクン♡' : big >= 2 ? 'ゴクッ♡' : 'こくっ', color: th.main, size: 14 + 4 * big, life: 1.0, rise: 12, wobble: 0.06 });
    this.exp.refresh?.();
  },

  /** 主人公のもとへ戻す（拾い戻した） */
  spillReturn(s) {
    if (s.kind === 'exp') { this.heroRegainExp(s.exp); return; }
    this.spillForget(s);
    if (ALL_STAT_KINDS.includes(s.kind)) { this.spillStatGive(s.kind, s.attr, s.amt); this.emit('persist'); return; }
    if (s.kind === 'skill') this.restoreSpilledSkill(s.id);
    else if (s.kind === 'rare') this.restoreSpilledRare(s.id, s.equipped);
    else this.restoreSpilledNode(s.prev);
  },

  /** 戻す予定の一覧から外す */
  spillForget(s) {
    const L = s.kind === 'skill' ? this.save.currentRun.spillPending ?? [] : s.kind === 'node' ? this.p.spillNodePending ?? [] : s.kind === 'rare' ? this.p.spillRarePending ?? [] : ALL_STAT_KINDS.includes(s.kind) ? this.p.spillStatPending ?? [] : [];
    const k = L.findIndex((x) => x.id === s.id);
    if (k >= 0) L.splice(k, 1);
  },

  /** こぼれたレアスキルが戻る（拾い戻した・階を移った）。持っていたものなら、持ち直す */
  restoreSpilledRare(id, equipped = false) {
    const p = this.p;
    p.rareSkills ??= {};
    p.rareSkills[id] = true;
    if (equipped && !p.rareEquip) p.rareEquip = id;
  },

  restoreSpilledSkill(id) {
    const run = this.save.currentRun;
    run.runSkills ??= {};
    run.runSkills[id] = (run.runSkills[id] ?? 0) + 1;
    run.skillSlots ??= [];
    if (!run.skillSlots.includes(id)) run.skillSlots.push(id);
  },

  restoreSpilledNode(prev) {
    const p = this.p;
    for (const [up, lv] of Object.entries(prev ?? {})) {
      const cur = p.baseUpgrades[up] ?? 0;
      if (lv <= cur) continue;
      p.baseUpgrades[up] = lv;
      if (up === 'maxMp') this.hs.maxMp += (lv - cur) * this.B.baseUpgradeValues.maxMp;
    }
  },

  /**
   * 媚薬が溜まる（ウィッチサキュバスの媚薬入りの雫を踏んだ。2026-11-27）：1 つごとに我慢の最大値 -mpMaxCut、
   *   一時状態「媚薬」（吸われやすい）。絶頂が終わる・階を移ると、抜ける（aphroClear）
   */
  aphroGain(n = 1) {
    const P = webCfg(this.p, 'witchSuccubus', this.B)?.potion;   // スキルウェブで変わる（媚薬の重なりの上限 など）
    if (!P) return 0;
    const run = this.save.currentRun;
    const a = (run.aphro ??= { stacks: 0, cut: 0 });
    const max = P.stackMax;
    const add = Math.max(0, Math.min(n, max - a.stacks));
    if (!add) return 0;
    const hs = this.hs;
    const cut = Math.max(1, Math.round((hs.maxMp + a.cut) * P.mpMaxCut * add));
    hs.maxMp = Math.max(1, hs.maxMp - cut);
    hs.mp = Math.min(hs.mp, hs.maxMp);
    a.cut += cut;
    a.stacks += add;
    this.handleEvents(this.conditions.addStatus('aphro', 99), null, null);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 74, text: `媚薬 ×${a.stacks}（我慢の最大値 -${cut}）`, color: '#ff5fb0', size: 18, life: 1.8, wobble: 0.06 });
    this.fx({ type: 'wash', color: '#ff5fb0', alpha: 0.18, mode: 'edge', life: 1.0, inSec: 0.05 });
    this.emit('log', 'girlNote', { text: `媚薬入りの雫を踏んで、媚薬が溜まった（${a.stacks} つ。我慢の最大値 -${a.cut}・吸われやすい。絶頂が終わるか、階を移ると抜ける）` });
    this.emit('persist');
    return add;
  },

  /** 媚薬が抜ける（絶頂が終わった・階を移った）：下がっていた我慢の最大値が戻る */
  aphroClear() {
    const run = this.save.currentRun;
    const a = run.aphro;
    if (!a?.stacks) return;
    this.hs.maxMp += a.cut;
    run.aphro = null;
    this.conditions.consume?.('aphro');
    this.emit('log', 'girlNote', { text: '媚薬が抜けた（我慢の最大値が戻った）' });
  },

  /** 経験値が戻る（レベルも上がる。上がっても HP は回復しない） */
  heroRegainExp(amount) {
    const { B, hs } = this;
    hs.exp += Math.max(0, Math.round(amount));
    while (hs.level < B.battle.heroLevelMax && hs.exp >= expNeeded(hs.level, B)) {
      hs.exp -= expNeeded(hs.level, B);
      hs.level += 1;
      hs.hpLevel = Math.max(hs.hpLevel ?? hs.level - 1, hs.level - 1);
      if (hs.level > hs.hpLevel) { hs.maxHp += B.battle.levelUp.hp; hs.hpLevel = hs.level; }
      hs.maxMp += B.battle.levelUp.mp;
    }
    this.emit('persist');
  },

  /**
   * 拾いに行く（敵の番）：近くにこぼれがあれば、そちらへ 1 歩。歩いたら true
   *   シーフ系統の子：何より先に、遠くからでも（主人公の隣にいても）。あしうら小悪魔もよく拾いに行く
   */
  spillSeek(e, dist) {
    const list = this.spills();
    if (!list.length || e.decoyOf || evOutsider(this, e)) return false;
    const C = S(this).seek;
    const thief = isThief(e);
    const self = e.speciesId === ID;
    const reach = webPickReach(this.p, e.speciesId, this.B);   // ウェブの外周「拾い」：遠くのこぼれにも気づく（拾いに来やすい）
    const br = this.brainSeek?.(e) ?? { mul: 1, range: 0 };   // その子の AI（2026-12-02。combatBrain.js）：拾い屋・収穫の時間・横取り
    const range = (thief ? C.thief : self ? C.self : flag(this, 'gather') ? C.othersUp : C.others) + reach + br.range;
    const chance = Math.min(0.95, (thief ? C.thiefChance : self ? C.selfChance : flag(this, 'gather') ? C.chanceUp : C.chance) * br.mul);
    if (dist <= 1 && !thief) return false;   // 主人公の隣にいる子は、まず主人公（あしうら小悪魔も。シーフだけは、こぼれが先）
    const t = list.filter((s) => (s.x !== e.tx || s.y !== e.ty) && chebyshev(s.x, s.y, e.tx, e.ty) <= range)   // 足もとの雫は目標にしない（2026-12-04：着いているので動けず、番を空費していた）
      .sort((a, b) => (b.kind !== 'exp' && b.kind !== 'npc') - (a.kind !== 'exp' && a.kind !== 'npc') || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];   // スキル・ノードを先に
    if (!t || Math.random() >= chance) return false;
    const moved = evStepTo(this, e, t);
    if (moved) { e.fromX = e.tx; e.fromY = e.ty; this.actedThisTurn = true; this.spillPickTurn(); }
    return moved;
  },

  /**
   * 予告の時点で、雫を拾いに行くか決める（2026-11-30。combatEnemy.planIntents から）。拾いに行くなら、その雫のマス。
   *   前は、敵の番の最初に確率で拾いに行き、予告を消していた → 予告と違う動きになり、こぼれ技の予告も雫拾いにすり替わって、連続でこぼしてこなかった。
   *   いまは予告「こぼれを拾う」として先に見せ、行動はそれに従う。
   *   技・拘束・組み合わせなどを予告している子は、拾いに行かない（シーフ系統だけは拾うのが先。ただし、こぼれ技を予告していれば、こぼしに来る）
   */
  spillSeekPlan(e, dist, intent) {
    const list = this.spills();
    if (!list.length || e.decoyOf || this.bound || evOutsider(this, e)) return null;
    const thief = isThief(e);
    if (intent?.skillId && this.spillSkillOf(e, intent.skillId)) return null;   // こぼれ技を構えている：拾わずに、もう一度こぼしに来る
    const plain = !intent || intent.kind === 'move' || intent.kind === 'idle' || intent.kind === 'attack';
    // 2026-12-02：シーフ系統でも、組み合わせ技・連携・大技・誘い・手口などの予告は、雫拾いで上書きしない（前は上書きして、予告が消えていた）
    const KEEP = ['combo', 'unite', 'ultimate', 'finisher', 'tempt', 'mockRub', 'showOff', 'pincer', 'cover', 'comboPartner', 'carry', 'bell', 'slimeCurse', 'doll', 'shrinkOrb', 'ritual', 'push', 'dive', 'squeeze', 'npcHunt', 'npcDrain'];
    if (!plain && (!thief || KEEP.includes(intent?.kind))) return null;
    const C = S(this).seek;
    const self = e.speciesId === ID;
    const reach = webPickReach(this.p, e.speciesId, this.B);
    const range = (thief ? C.thief : self ? C.self : flag(this, 'gather') ? C.othersUp : C.others) + reach;
    const chance = thief ? C.thiefChance : self ? C.selfChance : flag(this, 'gather') ? C.chanceUp : C.chance;
    if (dist <= 1 && !thief) return null;
    const t = list.filter((s) => (s.x !== e.tx || s.y !== e.ty) && chebyshev(s.x, s.y, e.tx, e.ty) <= range)   // 足もとの雫は目標にしない（2026-12-04：着いているので動けず、番を空費していた）
      .sort((a, b) => (this.spiteDenyKey?.(a) ?? 0) - (this.spiteDenyKey?.(b) ?? 0) || (b.kind !== 'exp' && b.kind !== 'npc') - (a.kind !== 'exp' && a.kind !== 'npc') || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))
      .slice(0, 4).find((s) => evStepTo(this, e, s, { dry: true }));   // 2026-12-12：1 歩も寄れない雫（段差の上・ふさがっている）は予告しない（予告して、拾いに行けなかった）
    if (!t || Math.random() >= Math.max(chance, (this.spiteDenyKey?.(t) ?? 1) === 0 ? this.B.spite?.denyChance ?? 0 : 0)) return null;   // 主人公が拾いに来ている雫は、横取りしに行きやすい（2026-11-30）
    return { x: t.x, y: t.y };
  },

  /** 予告「こぼれを拾う」の番：その雫へ 1 歩（無くなっていれば、近いほかの雫へ）。歩いたら true */
  spillPickAct(e, tile) {
    const list = this.spills();
    const t = list.find((s) => s.x === tile.x && s.y === tile.y)
      ?? null;
    const near = list.filter((s) => (s.x !== e.tx || s.y !== e.ty) && chebyshev(s.x, s.y, e.tx, e.ty) <= 3).sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty));
    // 2026-12-12：決めた雫へ寄れない（ふさがれた など）なら、寄れるほかの近い雫へ
    const go = (t && evStepTo(this, e, t, { dry: true })) ? t : near.find((s) => evStepTo(this, e, s, { dry: true }));
    if (!go) return false;
    const moved = evStepTo(this, e, go);
    if (moved) { e.fromX = e.tx; e.fromY = e.ty; this.actedThisTurn = true; this.spillPickTurn(); }
    return moved;
  },

  /** シーフ系統は、自分のしくみ（盗んで逃げる など）より先に、こぼれを拾いに行く（exploration の敵の番のはじめ） */
  //   2026-11-30：予告を決めた子（planned）は、予告に従う（予告「こぼれを拾う」は enemyDecide が動かす）
  spillFirst(e, dist) {
    if (e.planned || !isThief(e) || this.bound || !this.spills().length) return false;
    return this.spillSeek(e, dist);
  },

  /** 階を移る（floorStart）：拾われなかったスキル・ノードは戻り、こぼれ経験値は消える */
  spillFloorStart() {
    const left = (this.exp.spills ?? []).filter((s) => s.kind === 'exp').length;
    this.exp.spills = [];
    const run = this.save.currentRun;
    const p = this.p;
    const names = [];
    for (const x of run.spillPending ?? []) { this.restoreSpilledSkill(x.id); names.push(RUN_SKILLS_BY_ID[x.id]?.name ?? x.id); }
    run.spillPending = [];
    for (const x of p.spillNodePending ?? []) { this.restoreSpilledNode(x.prev); names.push(heroNodeDef(x.id)?.name ?? x.id); }
    p.spillNodePending = [];
    for (const x of p.spillRarePending ?? []) { this.restoreSpilledRare(x.id, x.equipped); names.push(RARE_SKILLS[x.id]?.name ?? x.id); }
    p.spillRarePending = [];
    for (const x of p.spillStatPending ?? []) { this.spillStatGive(x.kind, x.attr, x.amt); names.push(this.spillStatName(x.kind, x.attr, x.amt).replace(' -', ' ')); }
    p.spillStatPending = [];
    // 前の作りの残り（拠点の強化の段がひとつ）
    for (const id of p.spillWebPending ?? []) p.baseUpgrades[id] = (p.baseUpgrades[id] ?? 0) + 1;
    p.spillWebPending = [];
    if (names.length) this.emit('log', 'girlNote', { text: `拾われなかったものが、戻ってきた（${names.join('・')}）` });
    if (left) this.emit('log', 'girlNote', { text: `こぼれ経験値 ${left} つは、拾われないまま消えた` });
  }
};

function scalePts(pts, mul) {
  return Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, v * mul]));
}
