// File: src/ui/heroWebNotice.js
// 連続で失ったときも操作の変化を読めるように、内側の能力を先に見せる。
import { B } from '../data/balance.js';
import { heroRing } from '../data/heroNodes.js';
import { heroNodeDef, heroNodeColor } from '../battle/heroWeb.js';
import { drawIcon } from './webDraw.js';
import { MINIMAP_TOP } from './minimap.js';

const F = B.heroWebFx;
const TOP = 86;   // 札の上の端
const impact = {
  manaCycle: '魔力の巡りの回復を失う', finForm: '必殺が撃てない', itemUse: 'アイテムが使えない',
  mapReading: '地図を見るには夢の地図が必要', skillMemory: '新しいスキルを選べない', cruelm0: '深呼吸ができない',
  cruelG0: '防御力の土台を失った', cruelM0: '魔力の上限が下がった', cruelM1: '我慢の上限が下がった',
  teaseM0: '見えている敵だけが地図に映る', teasem0: '階段の発見が遅くなる',
  charmG0: '身構えの守りが下がった', charmG2: '勝っても守りが上がらない',
  cruelm2: '経験値の上乗せを失った', cruelG2: '守りくずれが長引く',
  teaseG0: '防具の守りが下がった', teaseG2: '防具が傷むと守りが下がりやすい',
  'b:charm': '剣の新しいスキルを選びにくい', cruelX1: '我慢の戻りが遅くなった', teaseM1: '補充の箱の小瓶が減った'
};

export class HeroWebNotice {
  bottom = 0;   // 札の下の端（出ていなければ 0）。「自分のターン」が、下へよける
  /** left：冒険中に覚えた力（s:）の、いまの段。段が残っていれば「失った」ではなく、段の動きを出す（まだ使えるため。2026-12-31） */
  push(time, ids, mode, defeat = false, left = {}) {
    if (!ids?.length) return null;
    const old = this.card;
    const join = old && old.mode === mode && (time - old.time <= F.mergeSec || (defeat && old.defeat));
    const list = join ? old.ids.concat(ids) : [...ids];
    list.sort((a, b) => heroRing(a) - heroRing(b));
    const ring = heroRing(list[0]);
    const regained = mode === 'regain';
    const core = !regained && ring === 1 && !(join && old.ring === 1);
    const life = regained ? F.regainSec : ring === 1 ? F.coreSec : ring <= 3 ? F.innerSec : F.nameSec;
    this.card = { time, mode, defeat, ids: list, left: { ...(join ? old.left : {}), ...left }, ring, life, regained, first: join ? old.first : time, ...(join ? { y: old.y, drawn: old.drawn } : {}) };
    return { ring, core, sound: !join || ring < old.ring };
  }

  /** under：技名の帯の下の端（出ていなければ 0）。帯が出ているあいだは、その下へよける（2026-12-31。前は、帯の説明の文に重なっていた） */
  draw(g, time, exp, k = 1, under = 0) {
    const c = this.card;
    this.bottom = 0;
    if (!c) return;
    const dt = time - c.time;
    if (dt >= c.life || dt < 0 || exp.base) { this.card = null; return; }
    const { ids, ring, regained } = c;
    const main = ids[0], inner = ring <= 3;
    const col = regained ? '#8ff1d7' : ring === 1 ? '#ffb38f' : heroNodeColor(main);
    const uniq = [...new Set(ids)];   // 同じスキルを、続けて何段も失うことがある
    const one = uniq.length === 1;
    const lv = one ? c.left[main] ?? 0 : 0, lv0 = regained ? lv - ids.length : lv + ids.length;
    const suffix = regained ? 'を取り戻した' : c.mode === 'spill' ? 'がこぼれた' : c.mode === 'taken' ? 'を拾われた' : 'を失った';
    const names = uniq.slice(0, 3).map((id) => heroNodeDef(id)?.name ?? id).join('・');
    const title = names + (uniq.length > 3 ? '　ほか ' + (uniq.length - 3) + ' 個' : !one ? '' : lv > 0 && lv0 > 0 ? `　Lv${lv0} → Lv${lv}` : suffix);
    const detail = regained || !inner ? '' : ['manaCycle', 'finForm', 'itemUse'].every((id) => ids.includes(id))
      ? '魔力の巡り・必殺・道具が使えない'
      : impact[main] ?? (heroNodeDef(main).name.replace('の開放', '') + 'を選べない');
    const w = B.render.logicalWidth, h = detail ? 65 : 38;
    const goal = under ? Math.max(TOP, under + 8) : TOP;
    c.y = c.y == null ? goal : c.y + (goal - c.y) * Math.min(1, Math.max(0, time - (c.drawn ?? time)) * 12);
    c.drawn = time;
    this.bottom = c.y + h;
    const mix = Math.min(1, (time - c.first) / 0.1, (c.life - dt) / 0.22);
    g.save();
    g.globalAlpha *= mix;
    // 失った場所へ上下から影を落とす。拾ったときは同じ場所が開く。
    if (inner && !c.defeat) {
      const a = Math.min(1, dt / (c.life * 0.45));
      const depth = regained ? 1 - a : a;
      const mw = (exp.map?.w ?? 0) * B.explore.minimapScale;
      const mh = (exp.map?.h ?? 0) * B.explore.minimapScale;
      const map = [w - mw - 16, MINIMAP_TOP, mw, mh];
      const mana = [16, 10, 206, 38], shield = [281, 9, 38, 40], fin = [220, 66, 200, 30];
      const target = { mapReading: map, teaseM0: map, teasem0: map, manaCycle: mana, cruelM0: mana,
        cruelG0: shield, charmG0: shield, teaseG0: shield, finForm: fin };
      for (const rect of new Set(ids.map((id) => target[id]).filter(Boolean))) {
        g.save();
        if (rect !== map) g.scale(k, k);
        g.fillStyle = 'rgba(13,10,31,0.62)';
        const [x, y, rw, rh] = rect;
        g.fillRect(x, y, rw, rh * depth / 2);
        g.fillRect(x, y + rh, rw, -rh * depth / 2);
        g.restore();
      }
    }
    g.font = 'bold ' + (inner ? 19 : 16) + 'px ' + B.ui.fontFamily;
    const box = Math.min(w * 0.39, Math.max(detail ? 315 : 180, g.measureText(title).width + 74));
    g.translate(Math.max((w - box) / 2, Math.min(516 * k, w - box - 16)), c.y);
    g.fillStyle = 'rgba(19,15,32,0.94)';
    g.strokeStyle = col;
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(0, 0, box, h, 11);
    g.fill();
    g.stroke();
    drawIcon(g, heroNodeDef(main)?.icon ?? 'skill', 25, h / 2, inner ? 19 : 14, col);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = col;
    g.fillText(title, box / 2 + 15, detail ? 20 : h / 2, box - 62);
    if (detail) {
      g.font = 'bold 15px ' + B.ui.fontFamily;
      g.fillStyle = '#fff7f0';
      g.fillText(detail, box / 2 + 15, 45, box - 62);
    }
    g.restore();
  }
}

export const heroWebNotice = new HeroWebNotice();

// 床の印は地形と同じ座標で描き、離れた芯と第2の輪だけは画面端からも探せるようにする。
export function drawNodeDirections(g, exp, fx) {
  if (exp.base || !exp.spills?.length || !exp.hero) return;
  const { logicalWidth: w, logicalHeight: h } = B.render;
  const T = B.tile.size;
  for (const s of exp.spills) {
    if (s.kind !== 'node' && s.kind !== 'rare') continue;
    const p = fx.toScreen((s.x + 0.5) * T, (s.y + 0.5) * T);
    const dx = p.x - w / 2, dy = p.y - h / 2;
    const id = s.kind === 'rare' ? 'r:' + s.id : s.id;
    const col = heroNodeColor(id);
    if (Math.abs(dx) > w / 2 || Math.abs(dy) > h / 2) {
      if (heroRing(id) > 2) continue;
      const q = Math.min((w / 2 - 26) / Math.abs(dx), (h / 2 - 26) / Math.abs(dy));
      g.save();
      g.translate(w / 2 + dx * q, h / 2 + dy * q);
      g.rotate(Math.atan2(dy, dx));
      g.fillStyle = col;
      g.strokeStyle = '#251a36';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(18, 0);
      g.lineTo(-4, -12);
      g.lineTo(-4, 12);
      g.closePath();
      g.stroke();
      g.fill();
      g.restore();
    } else if (Math.max(Math.abs(s.x - exp.hero.tx), Math.abs(s.y - exp.hero.ty)) <= F.nearTiles) {
      g.save();
      g.textAlign = 'center';
      g.font = 'bold 14px ' + B.ui.fontFamily;
      g.strokeStyle = '#171329';
      g.lineWidth = 4;
      g.fillStyle = col;
      const label = heroNodeDef(id)?.name ?? s.name;
      const x = Math.max(80, Math.min(w - 80, p.x)), y = Math.max(22, p.y - T * 0.49);
      g.strokeText(label, x, y);
      g.fillText(label, x, y);
      g.restore();
    }
  }
}
