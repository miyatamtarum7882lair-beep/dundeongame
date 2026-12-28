// File: src/battle/combatDirection.js
// Combat のメソッド群：攻撃の向き（2026-11-29。data/girlDirs.js・balance.dirSkill）。
//   技が当たったとき（onStageEnd）、主人公の向きに対して、その子が正面・横・背後のどこにいたかで、部位ごとの追加の効果（DIR_TABLE）が chance で出る。
//   得意な向き（favDir）で当てると：効果が必ず・pow 倍で出る／その子の吸う量 ×(favMul ＋ スキルウェブのぶん)
//     スキルウェブのぶん：回り終えた周 × favLapK ＋ 開いたノードの割合 × favOpenK（favWebMax まで）
import { DIR_TABLE, DIR_LABEL, favDir } from '../data/girlDirs.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { lapsDone, webOpenCount, WEB_NODE_TOTAL } from './skillTree.js';
import { pickLine } from '../core/util.js';

const CFG = (c) => c.B.dirSkill ?? {};

// 得意な向きから当てたときの、ひとこと（どの子が言ってもよい形）
const DIR_LINES = {
  back: ['うしろ、がら空きだよ♡', '背中から、いただき♡', '振り向いても、もう遅いよ？'],
  side: ['こっち、見てないでしょ♡', '横から、ちょんっ♡', '前ばっかり気にしてるから……ね？'],
  front: ['ちゃんと、こっち見て♡', '正面から、まっすぐ……♡', '目、そらさないでね。……はい、命中']
};

export const directionMethods = {
  /** 当てた子の向き（front・side・back）。主人公の向きに対して */
  dirClassOf(e) {
    const d = this.shotDir?.(e);
    if (!d) return null;
    return d === 'left' || d === 'right' ? 'side' : d;
  },

  /** 得意な向きから当てているか */
  dirFavNow(e) {
    return Boolean(e?.kind === 'enemy' && this.dirClassOf(e) === favDir(e.speciesId));
  },

  /** 得意な向きの、吸う量の倍率（スキルウェブが進むほど大きい） */
  dirFavMulOf(speciesId) {
    const C = CFG(this);
    const web = Math.min(C.favWebMax ?? 0, (C.favLapK ?? 0) * lapsDone(this.p, speciesId, this.B) + (C.favOpenK ?? 0) * webOpenCount(this.p, speciesId, this.B) / WEB_NODE_TOTAL);
    return (C.favMul ?? 1) + web;
  },

  /** 吸う量（girlDrainMul から）：得意な向きなら大きい */
  dirDrainMul(e) {
    return this.dirFavNow(e) ? this.dirFavMulOf(e.speciesId) : 1;
  },

  /** 技が当たった：向きの効果 */
  dirSkillFx(e, pl) {
    const C = CFG(this);
    if (!e || e.kind !== 'enemy' || this.bound || this.defeated || this.solo || pl?.def?.category === 'bind') return null;
    const attr = pl.attr ?? pl.def?.attr ?? ENEMIES_BY_ID[e.speciesId]?.attr;
    const dir = this.dirClassOf(e);
    const row = DIR_TABLE[attr]?.[dir];
    if (!row) return null;
    const fav = dir === favDir(e.speciesId);
    if (!fav && Math.random() >= (C.chance ?? 0.4)) return null;
    const pow = fav ? C.favPow ?? 1.5 : 1;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(e);
    switch (row.kind) {
      case 'mp': this.gimmickDrain(e, (C.mpRate ?? 0.015) * pow, attr, row.label, { noFinish: true }); break;
      case 'weak': this.gainWeakness(row.id, Math.round((C.weakPct ?? 2) * pow), { delay: 0.7 }); break;
      case 'status': this.handleEvents(this.conditions.addStatus(row.id, row.turns + (fav ? 1 : 0)), e, null); break;
      case 'spill': if (this.spillOtherOk?.('dir') === false) break; this.spillFrom?.(e, Math.round((C.spill ?? 1) * pow), { label: row.label, log: `${e.name}に${DIR_LABEL[dir]}から当てられて、経験値がこぼれた` }); break;
      case 'bind': this.save.currentRun.dirBind = { until: (this.exp.turnCount ?? 0) + 1, mul: (C.bindMul ?? 1.6) * (fav ? 1.25 : 1) }; break;
      default: return null;
    }
    this.fx({ type: 'callout', delay: 0.25, x: hb.x + (dir === 'side' ? (e.tx > hero.tx ? 60 : -60) : 0), y: hy - 92, text: `${DIR_LABEL[dir]}${fav ? '（得意な向き）' : ''}：${row.label}`, color: fav ? '#ff4fa3' : th.main, size: fav ? 18 : 15, life: 1.5, wobble: fav ? 0.08 : 0.04 });
    if (fav) this.fx({ type: 'ring', delay: 0.2, x: this.body(e).x, y: this.head(e).y - 4, r: 30, color: '#ff4fa3', width: 3, alpha: 0.85, life: 0.6 });
    if (fav && Math.random() < 0.3) this.later(0.6, () => { if (this.exp.units.includes(e)) { const L = DIR_LINES[dir] ?? DIR_LINES.front; this.speak(e, pickLine(L)); } });
    return { dir, fav, kind: row.kind };
  },

  /** 名前の横の札（ui/enemyLabels.js）：得意な向きと、いまその向きにいるか */
  dirTagOf(u) {
    if (u?.kind !== 'enemy') return null;
    const d = favDir(u.speciesId);
    return { dir: d, now: this.exp?.hero ? this.dirFavNow(u) : false };
  },

  /** 背中に胸が当たった次のターン：拘束されやすい（enemyActions の重み） */
  dirWeights(e, actions) {
    const d = this.save.currentRun.dirBind;
    if (!d || (this.exp.turnCount ?? 0) > d.until) return;
    for (const a of actions) if (a.category === 'bind') a.weight *= d.mul;
  }
};
