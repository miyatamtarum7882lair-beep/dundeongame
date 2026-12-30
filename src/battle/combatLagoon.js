// File: src/battle/combatLagoon.js
// Combat のメソッド群：花ひらく水の都の子（battle/girls/lagoon/）の、まとめるところ（2026-12-30）
//   ・看板の攻め（床の予告 pattern 'kit'）を構えているあいだ、その子は動かない（kitStrikeHold）。ほかの子のしくみ（いちゃいちゃ・呼ぶ・蜜室）にも、連れていかれない（kitBusy）
//   ・床に残る物：リボン（花束のバニー）・粉（おしろいの小悪魔）・甘い香り（菓子舟のバニー）。地形（exp.terrain）に乗せるので、時間がたつ・その子が倒れる・階を出ると消える
//   ・塗りたての爪：主人公の攻撃が、あと何回か、力の入らないものになる（1 回の行動で、1 回ぶん乾く。何人に当てても同じ）
//   ・おめかし：その子の番が、しばらく 2 回になる（dungeon/explore/enemyMoves.js の enemiesAct）。着がえているあいだは、歩かない（kitRooted）
import { TERRAIN_KINDS } from '../data/signatures.js';
import { kitOf } from './girls/common.js';
import { breakSig } from './girls/lagoon/common.js';
import { LAGOON_KITS } from './girls/lagoon/index.js';

export const lagoonMethods = {
  /** 看板を構えている（床が光っている）あいだは、その子は動かない（enemyTurn.actEnemy・combatGirls.girlOtherAct から）。重ね看板は、遊びに来た子も */
  kitStrikeHold(e) { return this.strikes().some((k) => k.owner === e.id && (k.pattern === 'kit' || k.duet)); },
  /** その子を着がえさせている令嬢（床が光っているあいだだけ） */
  dressingLady(u) { return this.strikes().length ? this.exp.units.find((e) => e.speciesId === 'windupLady' && e.hp > 0 && e.dressing?.includes(u.id) && this.kitStrikeHold(e)) ?? null : null; },
  /** 着がえているあいだは、歩かない（explore/enemyMoves.js の leashBlocked から）。届く技は使う */
  kitRooted(u) { return Boolean(this.dressingLady(u)); },
  /** 構えている・着がえの途中：ほかの子のしくみに、連れていかれない（蜜室・いちゃいちゃ・こすり合わせの相方・仲間を呼ぶ・挟み撃ち） */
  kitBusy(u) { return this.strikes().length > 0 && Boolean(this.kitStrikeHold(u) || this.dressingLady(u)); },
  /** ひるんだ・封じられた：構えも、着がえも、止まる（combatSkills の skillStun・skill_seal から） */
  kitBreak(u) {
    const lady = u && this.dressingLady(u);
    if (u) breakSig(this, u);
    if (lady && lady !== u) breakSig(this, lady);
  },
  /** その子が、階からいなくなった（倒れた・契約などで去った。exploration.removeUnit から）：床の光と、残した印を消す */
  lagoonGone(u) {
    this.duetBreak(u);
    if (this.kitStrikeHold(u)) this.exp.strikes = this.strikes().filter((k) => k.owner !== u.id);
    if (this.nailWet?.id === u.id) this.nailWet = null;
    if (this.rougeMark?.id === u.id) this.rougeMark = null;
  },

  /** 階・拠点に入った：塗りたての爪は、持ちこさない */
  lagoonReset() { this.nailWet = null; this.rougeMark = null; if (this.exp) { this.exp.duet = null; this.exp.duetRest = null; } },

  /** 主人公に残っているもの：右下の状態の印（app/draw/panels.js）と、技の回想の一覧（fxLab.js）に出す */
  lagoonStatus() {
    const rows = [], n = this.nailWet, m = this.rougeMark, left = m ? m.until - (this.exp?.turnCount ?? 0) : 0;
    if (n?.left > 0) rows.push({ id: 'lagoon:nail', kind: 'state', glyph: '爪', label: '塗りたて', detail: `${n.left}回`, ratio: null, color: '#ffa89c', desc: [`叩く力が ${Math.round(n.mul * 100)}%`, '叩くたびに、乾いていく'] });
    if (left > 0) rows.push({ id: 'lagoon:rouge', kind: 'state', glyph: '紅', label: '紅の跡', detail: `${left}ターン`, ratio: null, color: '#ff5f78', desc: ['だれに吸われても、水鏡の吸血鬼が治る', '彼女を倒すと、消える'] });
    return rows;
  },

  /** 床に、物を残す。kind は data/signatures.js の TERRAIN_KINDS。group：ひとつながりのもの（叩くと、まとめて消える） */
  lagoonMark(e, kind, tiles, turns) {
    const th = this.theme(e), born = this.exp.turnCount, list = this.terrain(), group = `${kind}${e.id}:${born}:${list.length}`;
    let n = 0;
    for (const t of tiles) {
      if (!this.exp.map.isWalkable(t.x, t.y) || list.some((o) => o.kind === kind && o.x === t.x && o.y === t.y)) continue;
      list.push({ kind, x: t.x, y: t.y, dx: t.dx ?? 0, dy: t.dy ?? 0, owner: e.id, species: e.speciesId, turns, born, group, label: TERRAIN_KINDS[kind].label, color: th.main, sub: th.glow });
      n += 1;
    }
    return n;
  },
  /** ひとつながりの物を消す */
  lagoonUnmark(group) { this.exp.terrain = this.terrain().filter((t) => t.group !== group); },

  /** 床の光・拘束で吸われた：紅の跡（吸血鬼が治る）・薔薇（魔女が咲かせる）も働く。技と攻撃は、combatGirls.girlOtherHit から */
  lagoonDrained(from, mp) {
    if (!from || !(mp > 0)) return;
    for (const id of ['rougeVampire', 'roseWitch']) if (from.speciesId !== id) LAGOON_KITS[id].otherHit.call(this, from, { total: { mp, exp: 0 } });
  },

  /** 塗りたての爪：攻撃の倍率（無ければ null）。乾ききった行動の、残りの当たりも、まだ弱い */
  nailMod() {
    const w = this.nailWet;
    if (!w) return null;
    if (w.left <= 0 && w.usedAt !== this.exp.turnCount) { this.nailWet = null; return null; }
    return { mul: w.mul };
  },
  /** スキル・必殺にも効く倍率：塗りたての爪（弱い）・寝ぼけている天蓋舟のお姉さん（よく効く）。combatSkills.skillHit から */
  lagoonSoft(u) { return (this.nailMod()?.mul ?? 1) * (u.speciesId === 'beddingOnee' && !u.bedUp ? kitOf(this, 'beddingOnee').firstMul : 1); },
  /** 予想ダメージに掛ける倍率：上の 2 つと、令嬢のとなり・ワゴンごし（combatHero.damagePreview から） */
  lagoonGuess(u) { return this.lagoonSoft(u) * (LAGOON_KITS.windupLady.defendOther.call(this, u)?.mul ?? 1) * (u.speciesId === 'sweetsBunny' ? LAGOON_KITS.sweetsBunny.defendSelf.call(this, u)?.mul ?? 1 : 1); },
  /** 1 回の行動で叩いた：乾いていく（二人以上に当てても、1 回ぶん） */
  nailUse() {
    const w = this.nailWet, now = this.exp.turnCount;
    if (!w || w.usedAt === now) return;
    w.usedAt = now;
    w.left -= 1;
    if (w.left > 0) return;
    const h = this.exp.hero;
    this.fx({ type: 'callout', delay: 0.5, x: this.body(h).x, y: this.head(h).y - 84, text: '爪が、乾いた', color: '#ffd8d0', size: 15, life: 1.3 });
  }
};
