// File: src/battle/combatGrowth.js
// Combat のメソッド群：女の子が「どれだけ強くなったか」を見せる（2026-12-11）
//   捧げの泉・部位の祭壇・捧げの儀式・拘束（吸われた）など、女の子が育つ場面の前後で、その子の強さを写して比べる：
//     ・Lv（吸って上がったレベル）
//     ・吸う力（レベルの伸び × ウェブの「吸う量」× 祭壇の加護などの girlBoost）
//     ・絶頂で吸う力（ウェブの climaxDrain）
//     ・ウェブ（開いたノードの数。周をまたいだ分も足す）と、新しく開いたノードの名前
//   growthMark(key, …)：その場面の窓を開ける（開いていなければ、いまの強さを写す）。closeIn 秒後に閉じて、変わった子だけ 'girlGrowth' で知らせる
//     → ui/girlGrowthView.js（画面の上の「強くなった」カード）と、その子の頭の上の「▲」の札
//   窓を開けるのは、育つ処理（treeGain など）より前に呼ぶこと
import { treeMul } from './skillTree.js';
import { enemyLevelDrainMul } from './drainLevel.js';
import { webSnapshot, webTotalOf } from '../ui/webProgress.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

const aliveGirls = (c) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);

export const growthMethods = {
  /** その子（種族）のいまの強さ */
  growthPower(sid) {
    const us = aliveGirls(this).filter((u) => u.speciesId === sid);
    const lv = Math.max(1, ...us.map((u) => u.level ?? 1), 1 + (this.p.enemyLevels?.[sid] ?? 0));
    const boost = Math.max(1, ...us.map((u) => u.girlBoost ?? 1));
    const drain = enemyLevelDrainMul(lv, this.B) * treeMul(this.p, sid, 'drain', this.B) * boost;
    const climax = treeMul(this.p, sid, 'climaxDrain', this.B);
    const nodes = webTotalOf(webSnapshot(this.p, sid, this.B), sid);
    return { lv, drain, climax, nodes };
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
    this.growthWins.set(key, { label, color, before, nodes: new Map(), card, from });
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
      for (const ev of events) if (ev.speciesId === sid && ev.node?.name) list.push(ev.node.name);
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
      const dLv = a.lv - b.lv;
      const dNodes = a.nodes - b.nodes;
      const dDrain = a.drain / Math.max(1e-6, b.drain);
      const dClimax = a.climax / Math.max(1e-6, b.climax);
      if (dLv <= 0 && dNodes <= 0 && dDrain < 1.001 && dClimax < 1.001) continue;
      const unit = aliveGirls(this).find((u) => u.speciesId === sid) ?? null;
      rows.push({
        sid, spriteId: unit?.spriteId ?? sid, name: unit?.name ?? ENEMIES_BY_ID[sid]?.name ?? sid, color: unit ? this.theme(unit).main : '#ff7ab8',
        lv: [b.lv, a.lv], drain: [b.drain, a.drain], climax: [b.climax, a.climax], nodes: [b.nodes, a.nodes],
        newNodes: [...new Set(w.nodes.get(sid) ?? [])], unit
      });
    }
    if (!rows.length) return;
    rows.sort((x, y) => (y.drain[1] / y.drain[0]) - (x.drain[1] / x.drain[0]) || (y.nodes[1] - y.nodes[0]) - (x.nodes[1] - x.nodes[0]));
    // その子の頭の上に「▲」の札（見えている子だけ。多すぎるときは、伸びの大きい子から 6 人）
    rows.filter((r) => r.unit && this.exp.map.isVisible?.(r.unit.tx, r.unit.ty)).slice(0, 6).forEach((r, i) => this.growthTag(r, 0.1 + 0.12 * i));
    if (w.card) {
      this.emit('girlGrowth', { label: w.label, color: w.color, rows: rows.map(({ unit, ...r }) => r) });
      this.emit('se', { id: 'girlEmpower', gain: 0.9, params: { k: Math.min(1, rows.length / 5) } });
    }
  },

  /** 頭の上の札：「Lv 12→18 ▲ 吸う力 +7%」（その子の色・下から上へ昇る光） */
  growthTag(r, delay = 0) {
    const u = r.unit;
    const b = this.body(u);
    const h = this.head(u);
    const parts = [];
    if (r.lv[1] > r.lv[0]) parts.push(`Lv ${r.lv[0]}→${r.lv[1]}`);
    const dp = Math.round((r.drain[1] / r.drain[0] - 1) * 100);
    if (dp > 0) parts.push(`吸う力 +${dp}%`);
    const dn = r.nodes[1] - r.nodes[0];
    if (dn > 0 && parts.length < 2) parts.push(`ウェブ +${dn}`);
    if (!parts.length) return;
    this.fx({ type: 'callout', delay, x: b.x, y: h.y - 92, text: `▲ ${parts.join('・')}`, color: r.color, size: 17, life: 2.2, rise: 22 });
    this.fx({ type: 'beam', delay, from: { x: b.x, y: b.y + 20 }, to: { x: b.x, y: h.y - 70 }, color: r.color, width: 16, life: 0.6 });
    this.fx({ type: 'burst', delay: delay + 0.1, x: b.x, y: h.y - 10, shapes: ['heart', 'star'], colors: [r.color, '#ffffff'], count: 10, speed: [40, 110], size: [3, 7], life: 0.9, gravity: -120, glow: true });
    this.emit('se', { id: 'girlGrowTick', delay, tx: u.tx, ty: u.ty, gain: 0.75 });
  }
};
