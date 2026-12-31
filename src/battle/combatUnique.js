// File: src/battle/combatUnique.js
// Combat のメソッド群：ユニーク（特別な敵。docs/girls/unique.md）。数値は balance.js の unique
import { earnRp } from './rewardPoints.js';
//   出やすさ（data/stages.js）・HP（exploration.spawnEnemy）・吸う量（enemyMemory.drainMulFor）・系統への伝わり（combatTree.webSpread）は、それぞれの場所で
//   ここ：階に入ったときの知らせと、倒したときの雪辱ポイント

export const uniqueMethods = {
  /** 階に入った：ユニークがいれば知らせる */
  uniqueFloorNotice() {
    const list = (this.exp?.units ?? []).filter((u) => u.kind === 'enemy' && u.unique && u.hp > 0);
    if (!list.length || this.exp.arena) return;
    const hero = this.exp.hero;
    const names = [...new Set(list.map((u) => u.name))];
    this.emit('log', 'uniqueHere', { name: names.join('・') });
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.18, mode: 'edge', life: 1.6, inSec: 0.1 });
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 130, text: `ユニーク：${names.join('・')}が、この階にいる`, color: '#ffd36b', size: 22, life: 2.6 });
    }
    this.emit('se', { id: 'warning', gain: 0.6, delay: 0.3 });
  },

  /** ユニークを倒した：雪辱ポイント */
  uniqueOnKill(enemy) {
    if (!enemy?.unique || this.exp?.arena || this.save.sandboxBackup) return;
    const n = this.B.unique?.rp ?? 0;
    if (!(n > 0)) return;
    earnRp(this.save, n);
    this.emit('log', 'uniqueDown', { name: enemy.name, rp: n });
    this.emit('persist');
  }
};
