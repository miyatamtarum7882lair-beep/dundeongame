// File: src/battle/combatTree.js
// Combat のメソッド群：敵ごとのスキルツリー（docs/rework-plan.md 5 章）の、戦闘の中の動き。
//   点を入れる（絶頂のしかた：climaxKind.js から／負け方：combatDefeat.js から）・段が上がった演出・魔性の演出
//   計算は battle/skillTree.js、ツリーの中身は data/skillTrees.js
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { BRANCHES, ZONES, branchLabel, WEB_DEED_WHY } from '../data/skillTrees.js';

const WEB_ZONE_COLOR = Object.fromEntries(Object.entries(ZONES).map(([k, z]) => [k, z.color]));
import { addTreePoints, defeatPoints, wantBranch, treeComplete } from './skillTree.js';
import { lineageMates } from '../data/lineages.js';
import { ENEMIES } from '../data/enemies.js';
import { SKILL_TREES } from '../data/skillTrees.js';
import { noteWebGain } from './defeatChoice.js';
import { webSnapshot, webDiff } from './webProgress.js';
import { pick } from '../core/util.js';
import { ART_NAMES } from '../data/girlWebRim.js';

// 伸ばしたい枝を、口にする（主人公は話さない。女の子が言う）
const WANT_LINES = {
  charm: ['ねえ、もっと見とれて？♡', 'わたしのこと、もっと好きになって', '目、そらせないでしょ？ もっと、くぎづけにしたいな', 'わたしを見るたび、ぼーっとしてほしいの♡', '次に会ったら、ひと目で負けちゃうくらいに……ね', 'ひとりでいるときも、思い出してくれるくらいに、なりたいな', 'まばたきの間も、惜しいくらいに。……ね？', 'ほかの子のほう、見ないでほしいの'],
  cruel: ['もっと……吸いたいな♡', 'ぜんぶ、搾り取ってあげたい', 'ちょっとじゃ足りないの。からっぽになるまで、ね？', 'レベル、まだ残ってるよね……ぜんぶ欲しいな♡', '吸われたいって顔してる。じゃあ、遠慮しないよ？', 'ひと口が、もう少し大きくなったらなぁ', '残されると、気になっちゃうの。……最後まで、ちょうだい？', '遠慮って言葉、忘れちゃおうかな'],
  tease: ['もっと、焦らしてあげたいな♡', 'ふふ、我慢してるとこ、もっと見せて？', 'すぐにはあげない。限界のちょっと手前で、止めてあげる', '「早く」って顔、もっとさせたいなぁ', 'じわじわがいいの。負けたくないのに負けそうな顔、好き♡', '待たせるのって、才能だと思うの', '「あと少し」を、何回言えるかな', '時間をかけたほうが、よく覚えてくれるでしょ？']
};

export const treeMethods = {
  /**
   * その子のツリーに点を入れる。段が上がったら、その子の上に出す（unit が画面にいれば）
   * @param {object|string} who 敵ユニットか、種族ID
   */
  treeGain(who, points, unit = null) {
    if (this.save.sandboxBackup || this.exp?.arena) return [];   // 回想・模擬戦では育たない
    const speciesId = typeof who === 'string' ? who : who?.speciesId;
    if (!speciesId) return [];
    const pm = this.perfectWebMul?.(who) ?? 1;   // 完全体の子（冒険者を吸収しきった。combatNpcAbsorb.js）：ウェブの伸びが大きい
    if (pm !== 1) points = Object.fromEntries(Object.entries(points ?? {}).map(([k, v]) => [k, v * pm]));
    const events = this.webAdd(speciesId, points);
    // 中央が開いた：同じ系統の子・同じステージの子のウェブも進む（ここから広がった分は、さらには広がらない）
    const spread = events.some((ev) => ev.kind === 'treeComplete') ? this.webSpread(speciesId) : [];
    this.queueWebEvents([...events, ...spread], unit);   // 2026-12-02：いくつ進んでも、まとめて知らせる（音は 1 回）
    if (events.length) this.emit('persist');
    return events;
  },

  /**
   * 絶頂のほかに、ウェブが進むこと（balance.web.deeds）：自分から誘惑に乗った・クリティカルに当たった など
   *   quiet：その子の上に「ウェブ +N」を出さない（拘束中、毎秒のもの）
   */
  webDeed(e, kind, { quiet = false, mul = 1 } = {}) {   // 2026-12-14：知らせは「ウェブ♡ わざと」のように、理由をひとことで
    if (!e || e.kind !== 'enemy' || !SKILL_TREES[e.speciesId]) return [];
    const base = this.B.web?.deeds?.[kind];
    if (!base) return [];
    const pts = {};
    let sum = 0;
    for (const [b, n] of Object.entries(base)) { pts[b] = n * mul; sum += n * mul; }
    const events = this.treeGain(e, pts, e);
    if (!quiet && sum > 0 && this.exp?.units?.includes(e) && !this.save.sandboxBackup && !this.exp?.arena) {
      const b = this.body(e);
      // 2026-12-14：数字ではなく、なぜ進んだか（ひとこと）。色は、いちばん多く入ったゾーンの色（チャームポイント 桃・系統 紫・固有 金）
      const top = Object.entries(pts).sort((x, y) => y[1] - x[1])[0]?.[0];
      this.fx({ type: 'callout', delay: 0.5, x: b.x + 36, y: this.head(e).y - 44, text: `ウェブ♡ ${WEB_DEED_WHY[kind] ?? ''}`.trim(), color: WEB_ZONE_COLOR[top] ?? '#ff7ab8', size: 15, life: 1.3, rise: 14 });
    }
    return events;
  },

  /** ウェブに点を足す。この冒険で入った点も覚えておく（ゲームオーバーの「記憶を薄める」で戻すため） */
  webAdd(speciesId, points) {
    // 2026-12-09：知らせを出す前の、開いていたノード（右上の小さな知らせで、新しく開いた所だけを光らせる）
    if (SKILL_TREES[speciesId] && !(this.webSnap ??= new Map()).has(speciesId)) this.webSnap.set(speciesId, webSnapshot(this.p, speciesId, this.B));
    const events = addTreePoints(this.p, speciesId, points, this.B);
    this.growthNote?.(speciesId, events);   // 2026-12-11：強くなったカードに、新しく開いたノードの名前を（combatGrowth.js）
    if (SKILL_TREES[speciesId]) for (const [zone, n] of Object.entries(points ?? {})) noteWebGain(this.save.currentRun, speciesId, zone, n);
    return events;
  },

  /** 中央が開いた子の育ちが、同じ系統（多め）・同じステージ（少なめ）の子のウェブに伝わる */
  webSpread(speciesId) {
    const W = this.B.web;
    const stage = ENEMIES_BY_ID[speciesId]?.stage;
    const mates = new Set(lineageMates(speciesId));
    const targets = [
      ...[...mates].map((id) => [id, W.spreadLineage]),
      ...ENEMIES.filter((e) => e.id !== speciesId && e.stage === stage && !mates.has(e.id)).map((e) => [e.id, W.spreadStage])
    ];
    const name = ENEMIES_BY_ID[speciesId]?.name ?? speciesId;
    const um = ENEMIES_BY_ID[speciesId]?.unique ? (this.B.unique?.spreadMul ?? 1) : 1;   // ユニーク：系統への伝わり ×2
    const names = [];
    const all = [];
    for (const [id, base] of targets) {
      const pts = base * um;
      const ev = this.webAdd(id, { charm: pts, cruel: pts, tease: pts });
      names.push(ENEMIES_BY_ID[id]?.name ?? id);
      all.push(...ev);
    }
    // 2026-12-02：伝わった先は 1 行に（前は 1 人 1 行）
    if (names.length) this.emit('log', 'webSpreadMany', { name, to: names.length > 4 ? `${names.slice(0, 4).join('・')} ほか ${names.length - 4} 人` : names.join('・') });
    return all;   // 知らせは、呼んだ側（treeGain）が、まとめて出す
  },

  /**
   * ウェブの知らせを、少しためてから、子ごとにまとめて出す（2026-12-02）。
   *   段・ブリッジがいくつも進んだ：その子の上に 1 つの文字・ログ 1 行。魔性・周の中央は、いつもの大きな演出
   *   音は、ためた分の中でいちばん大きいものを 1 回だけ
   */
  queueWebEvents(events, unit = null, wait = 1.6) {
    if (!events?.length) return;
    (this.webQueue ??= []).push(...events.map((ev) => ({ ev, unit: unit && unit.speciesId === ev.speciesId ? unit : null })));   // 伝わった先の子の知らせを、ほかの子の上に出さない
    if (this.webFlushSet && !(this.webFlushHeld && !this.climax?.isClimax?.())) return;   // 絶頂が、途中で打ち切られたとき：ためたままにしない
    this.webFlushHeld = false;
    this.webFlushSet = true;
    this.later(wait, () => this.flushWebQueue());
  },

  /** 絶頂が終わった：ためておいた知らせを出す（2026-12-22） */
  webFlushAfterClimax() {
    if (!this.webFlushHeld) return;
    this.webFlushHeld = false;
    this.later(0.7, () => this.flushWebQueue());
  },

  flushWebQueue() {
    // 2026-12-22：絶頂のあいだは、拍ごとに、管の上のウェブが進んで見える（ui/webClimax.js）。「ウェブ +N」や中央の大きな演出は、果て終わってから
    if (this.climax?.isClimax?.()) { this.webFlushHeld = true; return; }
    const q = this.webQueue ?? [];
    this.webQueue = [];
    this.webFlushSet = false;
    if (!q.length) return;
    const groups = new Map();
    for (const x of q) {
      if (!groups.has(x.ev.speciesId)) groups.set(x.ev.speciesId, []);
      groups.get(x.ev.speciesId).push(x);
    }
    const RANK = { treeStage: 1, webBridge: 2, treeComplete: 3, lapComplete: 3 };
    let top = 0;
    let at = 0;
    for (const [sid, items] of groups) {
      const unit = items.find((x) => x.unit)?.unit ?? null;
      const minor = items.filter((x) => x.ev.kind === 'treeStage' || x.ev.kind === 'webBridge').map((x) => x.ev);
      const major = items.filter((x) => x.ev.kind !== 'treeStage' && x.ev.kind !== 'webBridge').map((x) => x.ev);
      for (const x of items) top = Math.max(top, RANK[x.ev.kind] ?? 1);
      if (minor.length === 1) this.later(at, () => this.showTreeEvent(minor[0], unit, { se: false }));
      else if (minor.length > 1) {
        const b0 = this.webSnap?.get(sid);   // 2026-12-25：数は、小さなノードも入れて数える（カード・右上の知らせと同じ数）
        const gained = b0 ? webDiff(b0, webSnapshot(this.p, sid, this.B), sid).gained : 0;
        this.later(at, () => this.showWebSummary(sid, minor, unit, gained));
      }
      major.forEach((ev, k) => this.later(at + 1.0 + 1.4 * k, () => this.showTreeEvent(ev, unit, { se: false })));
      at += 0.7 + (major.length ? 1.4 * major.length : 0);
    }
    // 2026-12-09：ノードだけなら、右上の小さな知らせが 1 つずつ鳴らす（webStep）。ブリッジ・中央は、いつもの重い音
    if (top >= 2) this.emit('se', { id: top >= 3 ? 'webCore' : 'webBridge' });
    for (const [sid, items] of groups) {
      const before = this.webSnap?.get(sid) ?? null;
      this.webSnap?.delete(sid);
      const rank = Math.max(...items.map((x) => RANK[x.ev.kind] ?? 1));
      this.emit('webProgress', { speciesId: sid, before, after: webSnapshot(this.p, sid, this.B), rank, quiet: top >= 2, carded: Boolean(this.growthCovers?.(sid)) });   // carded：画面の上の「強くなった」カードで見せる（2026-12-25）
    }
  },

  /** 段・ブリッジがいくつも進んだ：その子の上に 1 つ・ログ 1 行 */
  /** 縁のいちばん遠いノード（2026-12-20）：新しい技を習った知らせ（ログは、いつも。その子が見えていれば、頭の上にも） */
  announceLearn(evs, unit) {
    for (const ev of evs) {
      const art = ev.node?.effects?.find((x) => x.kind === 'learn')?.art;
      if (!art || ev.lap) continue;
      const name = ENEMIES_BY_ID[ev.speciesId]?.name ?? ev.speciesId;
      this.emit('log', 'girlNote', { text: `${name}が、${ART_NAMES[art]}を習得した（ウェブの縁）` });
      if (unit && this.exp.units.includes(unit)) {
        const b = this.body(unit);
        const h = this.head(unit);
        this.fx({ type: 'callout', delay: 0.5, x: b.x, y: h.y - 92, text: `${ART_NAMES[art]}を習得♡`, color: '#ffd36b', size: 24, life: 2.6, rise: 16 });
        this.fx({ type: 'burst', delay: 0.5, x: b.x, y: h.y, shapes: ['heart', 'star'], colors: ['#ffd36b', '#ff4fa3', '#ffffff'], count: 22, speed: [70, 200], size: [5, 10], life: 1.1, gravity: -45, glow: true });
      }
    }
  },

  showWebSummary(speciesId, evs, unit, gained = 0) {
    this.announceLearn(evs, unit);
    const name = ENEMIES_BY_ID[speciesId]?.name ?? speciesId;
    const n = Math.max(evs.length, gained);
    const nodes = evs.map((ev) => `「${ev.node?.name ?? ''}」`);
    this.emit('log', 'webSummary', { name, n, nodes: `${nodes.slice(0, 5).join('')}${n > Math.min(5, nodes.length) ? ` ほか ${n - Math.min(5, nodes.length)} つ` : ''}` });
    if (!unit || !this.exp.units.includes(unit)) return;
    const bridge = evs.some((ev) => ev.kind === 'webBridge');
    const col = bridge ? '#ffd36b' : BRANCHES[evs[evs.length - 1].branch]?.color ?? '#ff7ab8';
    const b = this.body(unit);
    const h = this.head(unit);
    const now = this.webNow?.(speciesId);   // 2026-12-25：いくつ開いたかと、いまの進み（「ウェブ +5（23/55）」）
    if (!this.growthCovers?.(speciesId)) this.fx({ type: 'callout', x: b.x, y: h.y - 64, text: `ウェブ +${n}${now ? `（${now.open}/${now.size}）` : ''}${bridge ? '・ブリッジも' : ''}`, color: col, size: 22, life: 2.2, rise: 14 });
    this.fx({ type: 'callout', delay: 0.25, x: b.x, y: h.y - 38, text: [...evs.filter((ev) => ev.node?.talent), ...evs.filter((ev) => !ev.node?.talent).reverse()].slice(0, 2).map((ev) => `${ev.node?.talent ? '素質' : ''}「${ev.node?.name ?? ''}」`).join(''), color: '#ffd6ec', size: 14, life: 2.0, rise: 10 });
    this.fx({ type: 'ring', x: b.x, y: b.y + 24, r: 70, squash: 0.45, color: col, width: 5, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'burst', x: b.x, y: h.y, shapes: ['heart', 'star'], colors: [col, '#ff4fa3', '#ffffff'], count: 18 + 3 * Math.min(6, evs.length), speed: [60, 200], size: [5, 10], life: 1.1, gravity: -45, glow: true });
  },

  /** 負け方の点（how：giveUp あきらめた・exhausted 吸い尽くされた）。負かした子たち（同じ子は 1 回） */
  treeDefeatGain(units, how) {
    const seen = new Set();
    for (const u of units) {
      if (!u?.speciesId || seen.has(u.speciesId)) continue;
      seen.add(u.speciesId);
      this.treeGain(u, defeatPoints(u.speciesId, how, this.B), u);
    }
  },

  /** 伸ばしたい枝（無ければ null） */
  treeWant(e) {
    return e?.kind === 'enemy' ? wantBranch(this.p, e.speciesId, this.B) : null;
  },

  /** 育ちたがる：伸ばしたい枝のための攻めを、選びやすくする（enemyActions から） */
  treeWantWeights(e, actions) {
    const want = this.treeWant(e);
    if (!want) return;
    const W = this.B.skillTree.want[want] ?? {};
    for (const a of actions) a.weight *= W[a.category] ?? 1;
    // 見えているとき、ときどき口にする（1 つの階で 1 人 1 回）
    const key = this.floorKey?.() ?? '';
    if (e.treeSaidKey !== key && this.exp.map?.isVisible?.(e.tx, e.ty) && !this.bound && Math.random() < this.B.skillTree.want.sayChance) {
      e.treeSaidKey = key;
      this.speak(e, pick(WANT_LINES[want]));
    }
  },

  /** 見せつけの出やすさ（魅力を伸ばしたい子は、よく見せつける） */
  treeShowOffMul(e) {
    const want = this.treeWant(e);
    return want ? this.B.skillTree.want[want]?.showOff ?? 1 : 1;
  },

  /** 焦らす長さ（意地悪を伸ばしたい子が拘束していれば、長く焦らす：寸止めの決壊を狙う） */
  treeEdgeSecMul(units) {
    let m = 1;
    for (const u of units) m = Math.max(m, this.B.skillTree.want[this.treeWant(u)]?.edgeSec ?? 1, this.girlHook?.('edgeSecMul', u) ?? 1);   // 女の子ごとのしくみ（膝ぐりぐりの焦らし など）
    if (this.mocked?.()) m *= this.B.burst.mockEdgeMul;   // なめられ（暴発のあと）：焦らしが長い
    return m;
  },

  /** 魔性の子を、はじめて見た（その階で）：登場の演出 */
  treeEncounter(e) {
    if (!e || e.kind !== 'enemy' || !treeComplete(this.p, e.speciesId)) return;
    const hero = this.exp.hero;
    const b = this.body(e);
    const hy = this.head(hero).y;
    const hb = this.body(hero);
    const th = this.theme(e);
    this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.3, mode: 'edge', life: 1.8, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 150, text: `魔性の${e.name}が、こちらを見ている……♡`, color: '#ffd36b', size: 26, life: 2.6, wobble: 0.05 });
    this.fx({ type: 'ring', x: b.x, y: b.y + 26, r: 80, squash: 0.45, color: '#ffd36b', width: 6, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'ring', delay: 0.15, x: b.x, y: b.y + 26, r: 56, squash: 0.45, color: th.main, width: 5, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'burst', x: b.x, y: this.head(e).y, shapes: ['heart', 'star', 'heartLine'], colors: ['#ffd36b', th.main, '#ffffff'], count: 30, speed: [80, 240], size: [5, 11], life: 1.2, gravity: -40, glow: true });
    this.emit('se', { id: 'sigAwake', tx: e.tx, ty: e.ty });
    this.emit('log', 'treeCompleteSeen', { name: e.name });
    this.later(0.8, () => { if (this.exp.units.includes(e)) this.speak(e, ENEMY_DIALOGUE[e.speciesId]?.lines?.complete ?? 'ふふ……今のわたしから、逃げられると思う？♡'); });
  },

  /** 素質が身についた：名前だけ（2026-12-31。何が変わるかは、ウェブの札と行動の記録に出る。画面の中ほどを文でふさがない） */
  talentLearnt(ev, unit) {
    const b = this.body(unit), h = this.head(unit);
    this.fx({ type: 'callout', x: b.x, y: h.y - 64, text: `素質「${ev.node.name}」♡`, color: '#ffd36b', size: 20, life: 2.4, rise: 12 });
  },

  /** 段が上がった・魔性になった */
  showTreeEvent(ev, unit, { se = true } = {}) {
    const name = ENEMIES_BY_ID[ev.speciesId]?.name ?? ev.speciesId;
    const shown = unit && this.exp.units.includes(unit);
    const lapTag = ev.lap ? `${ev.lap} 周目・` : '';   // 周回（2 周目・3 周目）
    if (ev.kind === 'treeStage') {
      const br = BRANCHES[ev.branch];
      if (ev.node?.talent && shown) this.talentLearnt(ev, unit);   // 素質（2026-12-31）
      this.emit('log', 'treeStage', { name, branch: lapTag + branchLabel(ev.speciesId, ev.branch), stage: ev.stage, node: ev.node?.name ?? '', desc: ev.node?.desc ?? '' });
      if (shown) {
        const b = this.body(unit);
        const h = this.head(unit);
        if (!ev.node?.talent) this.fx({ type: 'callout', x: b.x, y: h.y - 64, text: `${lapTag}${branchLabel(ev.speciesId, ev.branch)} ${ev.rim ? ev.stage : `${ev.stage}段`}「${ev.node?.name ?? ''}」${ev.lap ? '＋' : ''}`, color: br.color, size: 20, life: 2.2, rise: 14 });
        this.fx({ type: 'ring', x: b.x, y: b.y + 24, r: 60, squash: 0.45, color: br.color, width: 5, alpha: 0.85, life: 0.8 });
        this.fx({ type: 'burst', x: b.x, y: h.y, shapes: ['heart', 'star'], colors: [br.color, '#ff4fa3', '#ffffff'], count: 18, speed: [60, 180], size: [5, 9], life: 1.0, gravity: -50, glow: true });
      }
      if (se) this.emit('se', { id: 'webNode' });
      this.announceLearn([ev], unit);
    } else if (ev.kind === 'webBridge') {
      this.emit('log', 'webBridge', { name, node: lapTag + (ev.node?.name ?? ''), desc: ev.node?.desc ?? '' });
      if (shown) {
        const b = this.body(unit);
        const h = this.head(unit);
        this.fx({ type: 'callout', x: b.x, y: h.y - 70, text: `${lapTag}ブリッジ「${ev.node?.name ?? ''}」${ev.lap ? '＋' : ''}`, color: '#ffd36b', size: 24, life: 2.6, rise: 14, wobble: 0.05 });
        this.fx({ type: 'ring', x: b.x, y: b.y + 24, r: 80, squash: 0.45, color: '#ffd36b', width: 6, alpha: 0.9, life: 1.0 });
        this.fx({ type: 'burst', x: b.x, y: h.y, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ff4fa3', '#ffffff'], count: 28, speed: [80, 220], size: [5, 10], life: 1.2, gravity: -40, glow: true });
      }
      if (se) this.emit('se', { id: 'webBridge' });
    } else if (ev.kind === 'treeComplete') {
      this.emit('log', 'treeComplete', { name, node: ev.node?.name ?? '魔性' });
      const hero = this.exp.hero;
      if (hero) {
        const hb = this.body(hero);
        const hy = this.head(hero).y;
        this.fx({ type: 'wash', color: '#5a0f3f', alpha: 0.45, mode: 'full', life: 2.4, inSec: 0.25 });
        this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine', 'star'], colors: ['#ff2d86', '#ff9fd0', '#ffd36b'], count: 44, r0: 240, r1: 10, turns: 1.6, life: 1.6, size: [5, 11], glow: true });
        this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 160, text: `${name}が、魔性に堕ちた……「${ev.node?.name ?? '魔性'}」`, color: '#ff4fa3', size: 26, life: 3.2, wobble: 0.05 });
        if (ev.node?.desc) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 126, text: ev.node.desc, color: '#ffd6ec', size: 15, life: 3.0 });
      }
      if (shown) this.later(1.2, () => { if (this.exp.units.includes(unit)) this.speak(unit, pick(['ねえ、見て……♡ これが、ほんとうのわたし', 'あなたが育ててくれたんだよ？ この姿', 'ほら、もう前のわたしじゃない……こわい？♡', '吸わせてくれたぶん、こんなに堕ちちゃった', 'ふふ……今度は、こっちが逃がさない番', '前と同じつもりで来ると、びっくりするよ？', '鏡を見て、わたしも驚いちゃった', '最初に会ったときのこと、覚えてる？ ……もう、別人でしょ'])); });
      if (se) this.emit('se', { id: 'webCore' });
      this.domainLearn(ev.speciesId, shown ? unit : null);   // 魔性の子は、蜜室を開ける（2026-12-30。combatGirlDomain.js）
    } else if (ev.kind === 'lapComplete') {
      // 周の中央（2 周目「必殺技・改」・3 周目「極み」）
      const col = ev.lap >= 3 ? '#ffd36b' : '#ff5fd2';
      this.emit('log', 'lapComplete', { name, lap: ev.lap, node: ev.node?.name ?? '', desc: ev.node?.desc ?? '' });
      const hero = this.exp.hero;
      if (hero) {
        const hb = this.body(hero);
        const hy = this.head(hero).y;
        this.fx({ type: 'wash', color: ev.lap >= 3 ? '#5a3a0f' : '#5a0f4a', alpha: 0.45, mode: 'full', life: 2.6, inSec: 0.25 });
        this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine', 'star'], colors: [col, '#ff9fd0', '#ffffff'], count: 52, r0: 260, r1: 10, turns: 1.8, life: 1.8, size: [5, 12], glow: true });
        this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 160, text: `${name}のウェブ、${ev.lap} 周目を回り終えた……「${ev.node?.name ?? ''}」`, color: col, size: 26, life: 3.4, wobble: 0.05 });
        if (ev.node?.desc) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 126, text: ev.node.desc, color: '#ffd6ec', size: 15, life: 3.2 });
      }
      if (shown) this.later(1.2, () => { if (this.exp.units.includes(unit)) this.speak(unit, ev.lap >= 3 ? pick(['これが、わたしの極み……もう、戻れないね♡', 'ここまで来たら、もう誰にも止められないよ', '極めちゃった……ぜんぶ、あなたのおかげ♡', 'てっぺんからの眺め、いいね。……あなたが、小さく見える', '次は、何を目指そうかな。……あなたの、ぜんぶ？', '長かったなぁ。……ううん、あなたのおかげで、あっという間']) : pick(['まだ、上があったみたい……♡', 'もう一周、回っちゃった。まだまだ伸びるよ？', 'あなたから吸うたびに、また強くなるの♡', 'ぐるっと回って、また最初から。……今度は、もっと速いよ', 'ひと回り、大きくなったと思わない？', '同じ道でも、二周目は景色がちがうね'])); });
      if (se) this.emit('se', { id: 'webCore' });
    }
  }
};
