// File: src/battle/combatWebDrain.js
// 勇者のウェブを吸われた（拾われた）見せ場の、合図（2026-12-31）。描くのは ui/fx/webDrain.js、音は core/webDrainSynth.js
//   ねらいは落差：奪う子の側は、大きなばら窓・金の文字・満ちる和音。主人公の側は、灰色の小さな網と、しぼむ音だけ。
//   続けて吸うと段（n）が上がり、窓も音も大きくなる。負けの場面の最後の拍（done）で、満開
import { heroRing } from '../data/heroNodes.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { heroNodeDef, heroNodeColor } from './heroWeb.js';
import { nowSec } from '../core/util.js';

const nameOf = (id) => heroNodeDef(id)?.name ?? (id.startsWith('r:') ? RARE_SKILLS[id.slice(2)]?.name : null) ?? id;

export const webDrainMethods = {
  /**
   * ids：奪われたノード（s:スキル・r:レアスキルも）。mode：absorb（吸われた）・taken（床の物を拾われた）
   * @returns {boolean} 見せたか（その子が見えていないときは、見せない）
   */
  webDrainFx(ids, u, mode, { done = false } = {}) {
    const F = this.B.heroWebFx.drain;
    if (!u || !ids?.length || !this.exp.units.includes(u) || this.exp.map?.isVisible?.(u.tx, u.ty) === false) return false;
    const now = nowSec();
    const old = this.webDrainRun;
    const n = done ? F.max : old && now - old.at <= F.chainSec && now >= old.at ? Math.min(F.max, old.n + 1) : 1;
    this.webDrainRun = { n, at: now };
    const list = [...ids].sort((a, b) => heroRing(a) - heroRing(b));   // 内側（大事な力）から名前を出す
    const core = heroRing(list[0]) <= 2;
    const title = nameOf(list[0]) + (list.length > 1 ? `　ほか ${list.length - 1}` : '');
    const taken = mode === 'taken';
    const left = list.length === 1 && list[0].startsWith('s:') ? this.save.currentRun.runSkills?.[list[0].slice(2)] ?? 0 : 0;   // 冒険中に覚えたスキルは、1 段ずつ失う（残った段を出す）
    this.fx({
      type: 'webDrain', key: u.id, from: this.body(this.exp.hero), to: this.body(u), color: this.theme(u).main,
      nodes: list.map((id) => ({ color: heroNodeColor(id) })), title, label: list.length > 1 ? `${list.length} 個、失った` : `${title}${left ? ` Lv${left}` : ''}……`,
      n, core, taken, done, seed: Math.floor(Math.random() * 1000)
    });
    this.emit('se', { id: 'webFeast', tx: u.tx, ty: u.ty, params: { k: n <= 1 ? 0 : n <= 3 ? 0.5 : 1, more: n > 1, core, taken, done } });
    if (!taken) this.emit('se', { id: 'webWither', params: { core } });
    return true;
  }
};
