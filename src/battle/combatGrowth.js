// File: src/battle/combatGrowth.js
// Combat のメソッド群：女の子が「どれだけ強くなったか」を見せる（2026-12-11）
//   捧げの泉・部位の祭壇・捧げの儀式・拘束（吸われた）など、女の子が育つ場面の前後で、その子の強さを写して比べる：
//     ・ウェブ（いまの周の進み・開いたノードの数・新しく開いたノードの名前）。2026-12-25：見せるのは、レベルではなく、これ
//     ・吸う力（レベルの伸び × ウェブの「吸う量」× 祭壇の加護などの girlBoost）
//     ・絶頂で吸う力（ウェブの climaxDrain）
//     ・Lv は、数えるだけ（画面には出さない）
//   育ったことを、そのほかの所で書くときは webWord（「ウェブ 23/55」）・growWord（「強くなった♡ ウェブ 23/55」）を使う（「Lv +N」とは書かない）
//   growthMark(key, …)：その場面の窓を開ける（開いていなければ、いまの強さを写す）。closeIn 秒後に閉じて、変わった子だけ 'girlGrowth' で知らせる
//     → ui/girlGrowthView.js（画面の上の「強くなった」カード）と、その子の頭の上の「▲」の札
//   窓を開けるのは、育つ処理（treeGain など）より前に呼ぶこと
import { treeMul } from './skillTree.js';
import { enemyLevelDrainMul } from './drainLevel.js';
import { webStatus, webStatusText, webMoved } from './webProgress.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

const pctUp = ([b, a]) => Math.round((a / Math.max(1e-6, b) - 1) * 100);
const aliveGirls = (c) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);

/** ウェブの伸び（周で数える。1 周 ＝ 1） */
const webGain = (r) => (r.web ? r.web[1].laps - r.web[0].laps + r.web[1].frac - r.web[0].frac : 0);

export const growthMethods = {
  /** その子（種族）のいまの強さ */
  growthPower(sid) {
    const us = aliveGirls(this).filter((u) => u.speciesId === sid);
    const lv = Math.max(1, ...us.map((u) => u.level ?? 1), 1 + (this.p.enemyLevels?.[sid] ?? 0));
    const boost = Math.max(1, ...us.map((u) => u.girlBoost ?? 1));
    const drain = enemyLevelDrainMul(lv, this.B) * treeMul(this.p, sid, 'drain', this.B) * boost;
    const climax = treeMul(this.p, sid, 'climaxDrain', this.B);
    const web = webStatus(this.p, sid, this.B);
    return { lv, drain, climax, nodes: web?.total ?? 0, web };
  },

  /** その子（種族）のウェブの、いまの進み（webProgress.webStatus）。育つ前に取っておいて、webWord に渡すと「18→23」になる */
  webNow(sid) {
    return webStatus(this.p, sid, this.B);
  },

  /** 「ウェブ 23/55」（before があれば「ウェブ 18→23/55」）。ウェブの無い子は '' */
  webWord(sid, before = null) {
    return webStatusText(this.webNow(sid), before);
  },

  /** 女の子が育ったときの、ひとこと：「強くなった♡ ウェブ 23/55」 */
  growWord(sid, before = null) {
    return `強くなった♡ ${this.webWord(sid, before)}`.trim();
  },

  /**
   * 育つ場面の窓を開ける（同じ key が開いていれば、そのまま）。
   *   o.label：カードの見出し（「捧げの泉」など）・o.color：色・o.sids：見る子（無ければ、いまこの階にいる子みんな）・
   *   o.closeIn：閉じるまでの秒（ウェブの知らせ queueWebEvents の 1.6 秒より後に）・o.card：false なら、カードは出さず頭の上の札だけ
   */
  growthMark(key, { label, color = '#ff7ab8', sids = null, closeIn = 2.4, card = true, from = null } = {}) {
    if (this.save.sandboxBackup) return;
    this.growthWins ??= new Map();
    if (this.growthWins.has(key)) return;
    const ids = [...new Set(sids ?? aliveGirls(this).map((u) => u.speciesId))];
    if (!ids.length) return;
    const before = new Map(ids.map((sid) => [sid, this.growthPower(sid)]));
    this.growthWins.set(key, { label, color, before, nodes: new Map(), card, from, brief: card && closeIn != null });
    if (closeIn != null) this.later(closeIn, () => this.growthClose(key));   // null：閉じるのは呼んだ側（拘束の終わり など）
  },

  /** 開いている窓に、あとから来た子を足す（拘束に加わった子など。いまの強さを、その子の「前」にする） */
  growthAddSid(key, sid) {
    const w = this.growthWins?.get(key);
    if (w && sid && !w.before.has(sid)) w.before.set(sid, this.growthPower(sid));
  },

  /** ウェブのノードが開いた（webAdd から）：開いている窓に、ノードの名前を覚えておく */
  growthNote(sid, events) {
    if (!this.growthWins?.size || !events?.length) return;
    for (const w of this.growthWins.values()) {
      if (!w.before.has(sid)) continue;
      const list = w.nodes.get(sid) ?? [];
      for (const ev of events) if (ev.speciesId === sid && ev.node?.name) { if (ev.node.talent) list.unshift(ev.node.name); else list.push(ev.node.name); }   // 素質（見て分かる変化）を、先に（2026-12-31）
      w.nodes.set(sid, list);
    }
  },

  /** 窓を、少しあとで閉じる（そのあいだに同じ key の窓が開きなおしても、ぶつからないよう、別の名前に移してから） */
  growthFinish(key, sec = 0.5) {
    const w = this.growthWins?.get(key);
    if (!w) return;
    this.growthWins.delete(key);
    const k = `${key}#${(this.growthSeq = (this.growthSeq ?? 0) + 1)}`;
    this.growthWins.set(k, w);
    this.later(sec, () => this.growthClose(k));
  },

  growthClose(key) {
    const w = this.growthWins?.get(key);
    if (!w) return;
    this.growthWins.delete(key);
    const rows = [];
    for (const [sid, b] of w.before) {
      const a = this.growthPower(sid);
      // 2026-12-25：レベルだけが上がった子は、出さない（見せるのは、ウェブの進みと、吸う力）
      if (!webMoved(b.web, a.web) && pctUp([b.drain, a.drain]) < 1 && pctUp([b.climax, a.climax]) < 1) continue;
      const unit = aliveGirls(this).find((u) => u.speciesId === sid) ?? null;
      rows.push({
        sid, spriteId: unit?.spriteId ?? sid, name: unit?.name ?? ENEMIES_BY_ID[sid]?.name ?? sid, color: unit ? this.theme(unit).main : '#ff7ab8',
        lv: [b.lv, a.lv], drain: [b.drain, a.drain], climax: [b.climax, a.climax], nodes: [b.nodes, a.nodes], web: a.web ? [b.web, a.web] : null,
        newNodes: [...new Set(w.nodes.get(sid) ?? [])], unit
      });
    }
    if (!rows.length) return;
    // ほんの少し点が入っただけ（ノードは開かず、周の 4% 未満）なら、知らせない：泉に立っているあいだ、毎ターン出てしまう
    const worth = (r) => r.nodes[1] > r.nodes[0] || pctUp(r.drain) >= 1 || pctUp(r.climax) >= 1 || webGain(r) >= 0.04;
    if (!rows.some(worth)) return;
    rows.sort((x, y) => webGain(y) - webGain(x) || pctUp(y.drain) - pctUp(x.drain));
    // その子の頭の上に「▲」の札（見えている子だけ。多すぎるときは、伸びの大きい子から 6 人）
    rows.filter((r) => worth(r) && r.unit && this.exp.map.isVisible?.(r.unit.tx, r.unit.ty)).slice(0, 6).forEach((r, i) => this.growthTag(r, 0.1 + 0.12 * i));
    if (w.card) {
      for (const r of rows) (this.growthCarded ??= new Map()).set(r.sid, r.nodes[1]);
      this.emit('girlGrowth', { label: w.label, color: w.color, rows: rows.map(({ unit, ...r }) => r) });
      this.emit('se', { id: 'girlEmpower', gain: 0.9, params: { k: Math.min(1, rows.length / 5) } });
    }
  },

  /** その子のウェブの進みを、カード（growthClose）で見せる・見せたところか（右上の小さな知らせを、重ねて出さないため。combatTree.flushWebQueue） */
  growthCovers(sid) {
    for (const w of this.growthWins?.values() ?? []) if (w.brief && w.before.has(sid)) return true;
    return this.growthCarded?.has(sid) && this.growthCarded.get(sid) === this.webNow(sid)?.total;
  },

  /** 頭の上の札：「▲ ウェブ 18→23/55・吸う力 +7%」（その子の色・下から上へ昇る光） */
  growthTag(r, delay = 0) {
    const u = r.unit;
    const b = this.body(u);
    const h = this.head(u);
    const parts = [];
    if (r.web) parts.push(webStatusText(r.web[1], r.web[0]));
    const dp = pctUp(r.drain);
    if (dp > 0) parts.push(`吸う力 +${dp}%`);
    if (!parts.length) return;
    this.fx({ type: 'callout', delay, x: b.x, y: h.y - 92, text: `▲ ${parts.join('・')}`, color: r.color, size: 17, life: 2.2, rise: 22 });
    this.fx({ type: 'beam', delay, from: { x: b.x, y: b.y + 20 }, to: { x: b.x, y: h.y - 70 }, color: r.color, width: 16, life: 0.6 });
    this.fx({ type: 'burst', delay: delay + 0.1, x: b.x, y: h.y - 10, shapes: ['heart', 'star'], colors: [r.color, '#ffffff'], count: 10, speed: [40, 110], size: [3, 7], life: 0.9, gravity: -120, glow: true });
    this.emit('se', { id: 'girlGrowTick', delay, tx: u.tx, ty: u.ty, gain: 0.75 });
  }
};
