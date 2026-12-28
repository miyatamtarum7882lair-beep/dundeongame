// File: src/battle/combatPartAltar.js
// Combat のメソッド群：部位の祭壇（2026-12-03。数値は balance.partAltar。置くのは exploration.placePartAltars）
//   おっぱい・足・お尻・唇・おてて の 5 つ。階に 1〜2 つ（その階の子の部位から選ぶ）。主人公には損しかない置き物
//   運ぶ先（combatCarryDest.js）：その部位の子は、主人公を「自分の部位の祭壇」へ運ぶ。運べる子（泉の運び手）は、どの祭壇へも
//   着いた先（altarRite）：祭壇に寝かされ、その部位で beats 回責められる。
//     そのたびに経験値が祭壇に捧げられ（その部位の子みんなのスキルウェブが進む）、最後に「◯◯に弱い」が刻まれ、
//     その部位の子みんなが強くなる（1 人 1 回）。限界のあいだなら、そのまま祭壇で果てさせられる（果てた分も祭壇へ）
//   管から捧げる（2026-12-20）：儀式のあいだ altar.rite ＝ true（ui/worldOverlays.js：寝かされた姿・祭壇の管）。捧げるたびに 'offerDrain'（ui/offerDrainFx.js：濃さの管から、祭壇へ吸い出される HUD の演出）
import { hasCharmAttr } from '../data/charmAttrs.js';
import { pick } from '../core/util.js';
import { BUFFS } from './buffs.js';

const A = (c) => c.B.partAltar ?? {};

/** 部位ごとの見た目・言葉・音 */
export const ALTAR_LOOK = {
  bust: {
    label: 'おっぱいの祭壇', color: '#ff7bb5', glyph: 'bust', se: ['pafuDrain', 'bustRub'], motion: 'smother',
    beatLines: ['ほら、祭壇の上で、もっと沈んで♡', 'みんなに見られながら埋もれるの、どんな気分？', '息、苦しい？ ……でも、離れたくないって顔♡', 'ちゃんと埋もれて？ 祭壇の上では、遠慮なし', '負けたくなかったのに、自分から顔うずめてるよ？'],
    ready: '「おっぱいの祭壇へ、行こっか♡」抱え上げる構え', laid: 'おっぱいの祭壇に、寝かされた',
    beats: ['むにゅう……顔ごと、谷間に沈められる', 'ぎゅうっ……左右から、挟みつぶされる', 'たぷん、たぷん……息まで、おっぱいの匂い', 'ぎゅむっ……谷間の奥で、経験値がしぼられる', 'ふにゅ……沈んだまま、捧げさせられる'],
    lines: ['ここはね、おっぱいに負けた人の祭壇なの♡', 'ほーら、祭壇の上で、いっぱい埋もれよ？', 'おっぱいに、捧げものしましょうね♡', '寝かされたら、もう見ないふりはできないね', '捧げものは、あなたの経験値。ぜんぶ、谷間に置いてってね'],
    done: ['祭壇が、あなたの味でいっぱい♡ ……おっぱい、もっと好きになったね？', 'もう、おっぱい見ただけで、こぼれちゃう体♡', '谷間に捧げた分は、もう戻ってこないよ？', '祭壇も、あなたの頭の中も、おっぱいでいっぱいだね']
  },
  foot: {
    label: '足の祭壇', color: '#3fc9c0', glyph: 'foot', se: ['soleStep', 'thighSquish'], motion: 'press',
    beatLines: ['踏まれて、こぼして……ほんと、なさけない♡', 'もっと踏んでほしいんでしょ？ 祭壇の上だもん♡', 'ほら、足の裏に、ありがとうは？', '踏まれるたびに、捧げものが増えてくね', '負けたくないって顔、足の下だとかわいいね'],
    ready: '「足の祭壇まで、運んであげる♡」抱え上げる構え', laid: '足の祭壇に、寝かされた',
    beats: ['ぐりっ……足の裏で、踏みしめられる', 'すりすり……つま先で、なぞられる', 'むぎゅ……太ももで、きつく挟まれる', 'ぐい……かかとで、ねじこまれる', 'ぺたん……顔の上に、足の裏'],
    lines: ['足に負ける人は、ここで踏まれるの♡', '祭壇の上なら、いくら踏んでもいいんだって♡', 'はい、足もとに捧げて？', '寝かされたら、あとは踏まれるだけだよ', '捧げものは、足もとに。いい子だから、できるよね？'],
    done: ['足の祭壇、ごちそうさま♡ ……踏まれるの、癖になったでしょ', 'もう、足音だけで、とろけちゃうね♡', '踏まれて、ぜんぶ捧げちゃったね。満足？', '足音が聞こえたら、今日のこと思い出してね？']
  },
  hip: {
    label: 'お尻の祭壇', color: '#a35cff', glyph: 'hip', se: ['hipBounce', 'bindHeavy'], motion: 'grind',
    beatLines: ['重い？ ……ふふ、下になるのが似合ってる♡', 'お尻の下で、捧げものしようね♡', '動けないでしょ？ 祭壇の上なんだから♡', 'ぐりぐり……捧げもの、まだ出るでしょ？', '下から見上げる顔、すっごく情けないよ？'],
    ready: '「お尻の祭壇へ、ご招待♡」抱え上げる構え', laid: 'お尻の祭壇に、寝かされた',
    beats: ['どすん……お尻で、乗っかられる', 'ぐり、ぐり……重みで、押しつぶされる', 'ぷるん……顔の上で、揺らされる', 'ずしっ……体ごと、敷きつぶされる', 'すりすり……お尻で、こね回される'],
    lines: ['お尻の祭壇はね、敷かれる人のためのものなの♡', 'ちゃんと下になって？ ……祭壇なんだから', 'お尻に、ぜんぶ捧げようね♡', '座られるのが、ここの作法なの', '寝かされたら、あとは敷かれるだけ。……ね？'],
    done: ['お尻の祭壇、いっぱいになった♡ ……敷かれるのが、似合う体', 'もう、座られただけで、こぼれちゃうね♡', 'お尻の下で、ぜんぶ捧げちゃったね。重かった？', '敷かれて、捧げて、からっぽ。ここが似合ってたよ']
  },
  mouth: {
    label: '唇の祭壇', color: '#e0314f', glyph: 'mouth', se: ['deepDrainKiss', 'kissAir'], motion: 'suck',
    beatLines: ['んー……っ、ぷは♡ まだ、吸えるね', 'みんなの前で、こんなに深いキス……恥ずかしいね♡', '唇、離さないよ？ ……祭壇が満ちるまで', 'ちゅ……キスのたびに、祭壇が満ちてくね', '負けたくないって言ってた唇が、吸いついてくるよ？'],
    ready: '「唇の祭壇で、ちゅーしよ♡」抱え上げる構え', laid: '唇の祭壇に、寝かされた',
    beats: ['ちゅう……っ、深く、吸いつかれる', 'ちゅ、ちゅ、ちゅ……顔じゅうに、口づけ', 'んむ……息ごと、吸い出される', 'ちゅるっ……舌まで、からめとられる', 'ちゅうう……経験値ごと、吸い上げられる'],
    lines: ['唇の祭壇……キスに負けた人の、捧げ場所♡', '祭壇の上で、いちばん深いキス、しよ？', '唇に、ぜんぶ吸わせて♡', '息つぎのタイミングも、こっちで決めてあげる', 'キスで捧げるの。……ぜんぶ、唇からもらうね'],
    done: ['唇の祭壇、ごちそうさま♡ ……もう、キスなしじゃいられないね', 'ほら、唇を見ただけで、こぼれそう♡', 'キスだけで、こんなに捧げちゃった。唇、まだ欲しい？', '祭壇もあなたの顔も、キスのあとだらけだね']
  },
  hand: {
    label: 'おてての祭壇', color: '#ff8a6b', glyph: 'hand', se: ['pamperPat', 'bustRub'], motion: 'caress',
    beatLines: ['いい子いい子♡ ……ほら、またこぼれた', 'おててだけで、こんなにされちゃうんだ♡', 'みんな見てるよ？ 甘やかされて、とろけてるとこ♡', 'なでなで……手のひらに、ぜんぶ捧げて？', '甘やかされて負けるの、いちばん恥ずかしいね'],
    ready: '「おてての祭壇で、いい子いい子♡」抱え上げる構え', laid: 'おてての祭壇に、寝かされた',
    beats: ['なでなで……頭から、とろかされる', 'しこ、しこ……やさしく、しごかれる', 'きゅっ……指で、つかまえられる', 'しこしこしこ……速く、やさしく', 'なでなで……逃げる気まで、撫で消される'],
    lines: ['おてての祭壇はね、甘やかされたい人のための場所♡', 'はーい、祭壇の上で、いい子にしてようね♡', 'おててに、ぜんぶ預けて？', 'ここでは、いい子にしてるだけでいいの', '捧げものは、撫でながらもらうね♡'],
    done: ['おてての祭壇、いっぱい♡ ……撫でられるだけで、出ちゃう体', 'いい子いい子♡ ……もう、手のひらから逃げられないね', '撫でられて、ぜんぶ出しちゃったね。えらいえらい', 'おててに負けたこと、ちゃんと覚えておこうね']
  }
};
export const ALTAR_ATTRS = Object.keys(ALTAR_LOOK);

export const partAltarMethods = {
  /** この階の部位の祭壇 [{ x, y, attr, offered }] */
  partAltars() {
    return this.exp?.partAltars ?? [];
  },

  /** その部位の祭壇の見た目 */
  altarLook(attr) {
    return ALTAR_LOOK[attr] ?? ALTAR_LOOK.bust;
  },

  /** その子が運んでいける祭壇があるか（自分の部位の祭壇） */
  altarCarrier(e) {
    return Boolean(e?.kind === 'enemy' && this.partAltars().some((a) => hasCharmAttr(e.speciesId, a.attr)));
  },

  /** 運ぶ先の候補（carryDestSpots から）。target：祭壇の上（ふさがっていれば、となり） */
  altarSpots() {
    const ex = this.exp;
    const hero = ex.hero;
    const D8 = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    const free = (x, y) => ex.walk(x, y) && (!ex.unitAt(x, y) || ex.unitAt(x, y) === hero);
    const out = [];
    for (const a of this.partAltars()) {
      const t = free(a.x, a.y) ? { x: a.x, y: a.y } : D8.map(([dx, dy]) => ({ x: a.x + dx, y: a.y + dy })).find((p) => free(p.x, p.y));
      if (t) out.push({ dest: 'altar', attr: a.attr, target: t, at: { x: a.x, y: a.y }, altar: a });
    }
    return out;
  },

  /**
   * 祭壇の儀式（運ばれて着いた）：寝かされて、その部位で beats 回責められる。経験値は祭壇へ。最後に弱さが刻まれ、その部位の子が強くなる
   */
  altarRite(e, spot, { limit = false } = {}) {
    const C = A(this);
    const L = this.altarLook(spot.attr);
    const ex = this.exp;
    const hero = ex.hero;
    const ap = this.carryDestPoint('altar', spot);
    // 2026-12-04：2 回目から深く・刻印で 2 回多く、刻まれる弱さが倍。その子の部位の一枚絵が迫る
    const visit = this.carryVisit?.('altar') ?? 0;
    const esc = this.carryAgainMul?.(visit) ?? 1;
    this.growthMark?.('altar', { label: L.label, color: L.color, sids: this.exp.units.filter((u) => u.kind === 'enemy' && hasCharmAttr(u.speciesId, spot.attr)).map((u) => u.speciesId), closeIn: 0.9 + (C.gapSec ?? 1.0) * ((C.beats ?? 3) + 2) + 3.2 });   // 2026-12-11：儀式の終わり（加護）まで含めて 1 枚（combatGrowth.js）
    const marked = this.carryMarked?.('altar');
    const beats = (C.beats ?? 3) + (marked ? 2 : 0);
    const weak = (C.weakPct ?? 6) * (marked ? 2 : 1);
    const gap = C.gapSec ?? 1.0;
    const total = 0.9 + gap * beats + 1.2;
    const alive = () => !this.defeated && ex.units.includes(e);
    const say = (list) => { if (alive()) this.speak(e, pick(list)); };
    const hb = () => this.body(hero);
    const hy = () => this.head(hero).y;
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    ex.holdBusy(total);
    const altar0 = spot.altar ?? this.partAltars().find((a) => a.x === spot.at?.x && a.y === spot.at?.y);
    if (altar0) { altar0.rite = true; this.later(total + 0.4, () => { altar0.rite = false; }); }
    this.emit('offerDrain', { site: 'altar', attr: spot.attr, color: L.color, label: L.label, hold: true, sec: total });
    // ①寝かされる：祭壇の紋様がひらく
    this.fx({ type: 'glyph', x: ap.x, y: ap.y + 34, style: 'heart', color: L.color, sub: '#ffd6ec', r: 96, life: total, spin: 1.2 });
    this.fx({ type: 'ring', x: ap.x, y: ap.y + 20, r: 80, squash: 0.45, color: L.color, width: 5, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'callout', x: hb().x, y: hy() - 156, text: `♥ ${L.laid} ♥`, color: L.color, size: 38, life: 2.4, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 0.45, x: hb().x, y: hy() - 112, text: `${beats} 回、責められて、経験値を祭壇に捧げられる（「${this.attrWeakLabel(spot.attr)}」+${weak}% が刻まれる）`, color: '#ffd6ec', size: 21, life: 2.6 });
    // 2026-12-08：寝かされる。花びらとハートが降り、まわりが桃色にかすむ（新しい音：サテンにしずむ・甘い和音・鼓動）
    this.fx({ type: 'burst', delay: 0.15, x: ap.x, y: ap.y - 220, shapes: ['heart', 'heartLine', 'dot'], colors: [L.color, '#ffd6ec', '#ffffff'], count: 40, speed: [20, 80], size: [5, 11], life: 2.6, gravity: 60, glow: true });
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.18, mode: 'full', life: 1.6, inSec: 0.25 });
    this.emit('se', { id: 'altarLay', gain: 1 });
    this.emit('se', { id: 'bindHeavy', gain: 0.45 });
    this.carryRiteOpen?.('altar', ap, L, visit, `― ${L.label}の儀 ―　寝かされて、捧げさせられる`);
    this.charmStrike?.(e, spot.attr, { beats, gapSec: gap, size: 480, firstBeat: 0.9, power: 3, motion: L.motion ?? 'press', press: 0.25, sound: false });
    this.later(0.3, () => say(L.lines));
    // ②責め：beats 回
    for (let i = 0; i < beats; i++) {
      this.later(0.9 + gap * i, () => {
        if (this.defeated) return;
        const h = hb();
        this.emit('anim', { unit: hero, tag: 'hit' });
        if (alive()) this.emit('anim', { unit: e, tag: 'attack' });
        this.fx({ type: 'burst', x: h.x, y: h.y - 30, shapes: ['heart', 'heartLine', 'drop'], colors: [L.color, '#ffffff', '#ffd6ec'], count: 18, speed: [50, 150], size: [3, 8], life: 0.8, gravity: -40, glow: true });
        this.fx({ type: 'ring', x: h.x, y: h.y - 20, r: 46 + 10 * i, squash: 0.6, color: L.color, width: 4, alpha: 0.85, life: 0.5 });
        this.fx({ type: 'callout', x: h.x, y: hy() - 96 - 22 * (i % 2), text: L.beats[i % L.beats.length], color: L.color, size: 25, life: 1.4, wobble: 0.05 });
        this.fx({ type: 'wash', color: L.color, alpha: 0.1 + 0.02 * i, mode: 'edge', life: 0.6, inSec: 0.05 });
        this.emit('se', { id: 'countHeart', gain: 0.45 + 0.06 * i, delay: 0.2 });
        this.emit('se', { id: L.se[i % L.se.length], tx: hero.tx, ty: hero.ty, gain: 0.95 });
        if (spot.attr === 'mouth') this.emit('screenKissMark', { n: 1 });
        else this.emit('bodyMark', { attr: spot.attr, power: 2, motion: 'press', n: 1 });   // 胸・尻の痕は、出さない（main の bodyMark）
        this.fx({ type: 'flow', delay: 0.15, from: { x: h.x, y: h.y - 30 }, to: { x: ap.x, y: ap.y - 60 }, shapes: ['heart', 'drop'], colors: [L.color, '#9fe3ff', '#ffffff'], count: 10 + 2 * i, size: [4, 8], life: 0.45, arc: 50, glow: true });
        this.fx({ type: 'glyph', x: ap.x, y: ap.y + 30, style: 'heart', color: L.color, sub: '#ffffff', r: 70 + 12 * i, life: 0.7, spin: 3 });
        if (i % 2 === 1) say(L.beatLines ?? L.lines);
        this.later(0.3, () => { if (!this.defeated) this.altarPour(e, spot, (C.pourDrops ?? 2) * esc); });
      });
    }
    // ③捧げ終わり：弱さが刻まれ、その部位の子が強くなる
    this.later(0.9 + gap * beats + 0.2, () => {
      if (this.defeated) return;
      const h = hb();
      this.fx({ type: 'beam', from: { x: ap.x, y: ap.y + 14 }, to: { x: ap.x, y: ap.y - 260 }, color: L.color, width: 26, life: 1.4 });
      this.fx({ type: 'burst', x: ap.x, y: ap.y - 40, shapes: ['heart', 'star'], colors: [L.color, '#ffffff', '#ffd6ec'], count: 36, speed: [100, 260], size: [4, 11], life: 1.1, gravity: -40, glow: true });
      this.fx({ type: 'callout', x: h.x, y: hy() - 150, text: `♥ ${L.label}が、満ちていく…… ♥`, color: L.color, size: 36, life: 2.4, wobble: 0.05 });
      this.fx({ type: 'wash', color: L.color, alpha: 0.3, mode: 'full', life: 1.2, inSec: 0.1 });
      this.emit('se', { id: 'heartBurst', gain: 0.9 });
      this.altarPour(e, spot, (C.finalDrops ?? 3) * esc, { final: true });
      this.gainWeakness?.(spot.attr, weak, { delay: 0.5 });
      this.carryBrand?.('altar', ap, 1.0);   // はじめてなら、刻印
      this.altarBless(spot, e);
      this.altarThrall(spot);
      this.later(0.5, () => say(L.done));
      if (limit) this.later(1.3, () => this.carryLimitClimax(e, 'altar', spot));
    });
    this.emit('log', 'girlNote', { text: `${visit ? `${visit + 1} 回目。` : ''}${e.name}に、${L.label}まで運ばれて、寝かされた（${beats} 回責められ、経験値を祭壇に捧げられ、「${this.attrWeakLabel(spot.attr)}」+${weak}% が刻まれた）` });
  },

  /** 祭壇の虜（2026-12-08）：儀式のあと、しばらく吸われる量が増える */
  altarThrall(spot) {
    const C = A(this);
    if (!(C.thrallTurns > 0)) return false;
    const L = this.altarLook(spot.attr);
    this.buffs.add('altarThrall', C.thrallTurns);
    this.save.currentRun.buffs = this.buffs.serialize();
    const hero = this.exp.hero;
    this.fx({ type: 'callout', se: ['conditionOnset', 0.7], delay: 1.0, x: this.body(hero).x, y: this.head(hero).y - 70, text: `祭壇の虜（${C.thrallTurns} ターン、防御力 ${BUFFS.altarThrall.mult.def}・吸われる経験値 ×${C.thrallDrainMul}）`, color: L.color, size: 20, life: 2.2 });
    this.emit('log', 'girlNote', { text: `${L.label}の余韻が抜けない……祭壇の虜（${C.thrallTurns} ターン、防御力 ${BUFFS.altarThrall.mult.def}・吸われる経験値 ×${C.thrallDrainMul}）` });
    return true;
  },

  /**
   * 祭壇の呼び声（2026-12-08。combat.endTurn から）：捧げものの入った祭壇のそばにいると、我慢が削れる。
   *   捧げものが多いほど強い。ときどき、祭壇から甘い声
   */
  altarTurn() {
    const U = A(this).aura;
    const ex = this.exp;
    if (!U || !ex || ex.arena || this.bound || this.defeated || this.solo) return 0;
    const hero = ex.hero;
    const a = this.partAltars().filter((p) => (p.offered ?? 0) > 0 && Math.max(Math.abs(p.x - hero.tx), Math.abs(p.y - hero.ty)) <= (U.range ?? 2))
      .sort((p, q) => (q.offered ?? 0) - (p.offered ?? 0))[0];
    if (!a) return 0;
    const hs = this.hs;
    const mul = Math.min(U.maxMul ?? 3, 1 + (U.perOffer ?? 0.1) * (a.offered ?? 0));
    const cut = Math.min(Math.max(0, hs.mp - 1), Math.round(hs.maxMp * (U.mp ?? 0.012) * mul * this.defMul({ soft: true })));
    if (cut <= 0) return 0;
    hs.mp -= cut;
    const L = this.altarLook(a.attr);
    const hb = this.body(hero);
    this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 20, text: `我慢 -${cut}`, style: 'mp' });
    const ap = this.carryDestPoint('altar', { at: a });
    if (ap) this.fx({ type: 'flow', from: { x: ap.x, y: ap.y - 120 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart', 'heartLine'], colors: [L.color, '#ffd6ec'], count: 6, size: [3, 6], life: 0.7, arc: 40, glow: true });
    ex.altarCallN = (ex.altarCallN ?? 0) + 1;
    if (ex.altarCallN % (U.calloutEvery ?? 5) === 1) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: pick(['（祭壇が、呼んでいる……）', '（あの寝台に、また寝かされたい……？）', '（甘い匂いが、足を止める……）']), color: L.color, size: 18, life: 1.8 });
      this.emit('se', { id: 'altarCall', tx: a.x, ty: a.y, gain: 0.9 });
      this.emit('log', 'girlNote', { text: `${L.label}のそばにいると、我慢が削れていく（-${cut}）` });
    }
    return cut;
  },

  /** 「◯◯に弱い」の名前 */
  attrWeakLabel(attr) {
    return { bust: '胸に弱い', foot: '足に弱い', hip: 'お尻に弱い', mouth: '唇に弱い', hand: '手に弱い' }[attr] ?? '弱い';
  },

  /** 経験値を drops つぶん、主人公から祭壇へ */
  altarPour(e, spot, drops, { final = false } = {}) {
    const amount = this.expForLevels(Math.max(1, Math.round(this.spillLevels() * drops)));
    const res = this.drainHeroExp(0, { exact: amount, quiet: true });
    const lost = res?.lost ?? 0;
    if (lost > 0) {
      this.altarAdd(spot, lost, { from: this.body(this.exp.hero), final, by: e });
      const L = this.altarLook(spot.attr);
      this.emit('offerDrain', { site: 'altar', attr: spot.attr, color: L.color, label: L.label, n: drops, exp: lost, last: final, sec: 1.4 });
    }
    return lost;
  },

  /** 祭壇に捧げる：その部位の子みんなのスキルウェブが進む（演出つき） */
  altarAdd(spot, lost, { from = null, final = false } = {}) {
    const C = A(this);
    const L = this.altarLook(spot.attr);
    const altar = spot.altar ?? this.partAltars().find((a) => a.x === spot.at?.x && a.y === spot.at?.y);
    if (altar) altar.offered = (altar.offered ?? 0) + 1;
    const ap = this.carryDestPoint('altar', spot);
    if (from) this.fx({ type: 'flow', from: { x: from.x, y: from.y - 30 }, to: { x: ap.x, y: ap.y - 60 }, shapes: ['dot', 'drop', 'heart'], colors: ['#9fe3ff', L.color, '#ffffff'], count: final ? 22 : 12, size: [4, 8], life: 0.45, arc: 60, glow: true });
    // 2026-12-08：大きく（数字は EXP の大きな表示・文字は祭壇の上に）
    this.fx({ type: 'damage', delay: 0.4, x: ap.x, y: ap.y - 120, text: `-${lost.toLocaleString()} EXP`, style: 'exp', big: true });
    if (!final) this.fx({ type: 'callout', delay: 0.5, x: ap.x, y: ap.y - 170, text: `♥ ${L.label}に、捧げられた`, color: L.color, size: 24, life: 1.5, rise: 8, wobble: 0.04 });   // 最後は、儀式の「満ちていく」が出る
    this.fx({ type: 'ring', delay: 0.45, x: ap.x, y: ap.y - 10, r: final ? 110 : 70, squash: 0.5, color: L.color, width: final ? 7 : 4, alpha: 0.9, life: 0.6 });
    this.emit('se', { id: 'spillGulp', delay: 0.4, gain: 0.7, params: { size: final ? 3 : 2, web: false } });
    this.emit('se', { id: 'altarOffer', delay: 0.35, gain: final ? 1 : 0.8, params: { final } });
    this.growthMark?.('altar', { label: L.label, color: L.color, sids: this.exp.units.filter((u) => u.kind === 'enemy' && hasCharmAttr(u.speciesId, spot.attr)).map((u) => u.speciesId) });
    const seen = new Set();
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf || seen.has(u.speciesId) || !hasCharmAttr(u.speciesId, spot.attr)) continue;
      seen.add(u.speciesId);
      this.treeGain?.(u, C.offerPts ?? { charm: 1, cruel: 1, tease: 1 }, u);
    }
    this.emit('persist');
  },

  /** 祭壇の加護：その部位の子みんなが強くなる（1 人 1 回。その階のあいだ） */
  altarBless(spot, by = null) {
    const C = A(this);
    const L = this.altarLook(spot.attr);
    const T = this.B.tile.size;
    let n = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf || u.altarBlessed || !hasCharmAttr(u.speciesId, spot.attr)) continue;
      u.altarBlessed = spot.attr;
      u.girlBoost = (u.girlBoost ?? 1) * (C.boost ?? 1.15);
      n += 1;
      const b = this.body(u);
      this.fx({ type: 'flow', delay: 0.3, from: this.carryDestPoint('altar', spot), to: { x: b.x, y: b.y - 30 }, shapes: ['heart', 'star'], colors: [L.color, '#ffffff'], count: 10, size: [4, 8], life: 0.6, arc: 70, glow: true });
      this.fx({ type: 'ring', delay: 0.9, ...this.spot(u.tx, u.ty), r: 34, squash: 0.45, color: L.color, width: 3, alpha: 0.85, life: 0.7 });
    }
    if (n) {
      const ap = this.carryDestPoint('altar', spot);
      this.fx({ type: 'callout', delay: 0.8, x: ap.x, y: ap.y - 130, text: `${L.label}の加護……${n} 人の子が、強くなった`, color: '#ffd36b', size: 24, life: 2.4, wobble: 0.04 });
      this.emit('se', { id: 'altarBless', delay: 0.7, gain: 0.9 });
      if (by && this.exp.units.includes(by)) this.later(1.2, () => { if (this.exp.units.includes(by)) this.speak(by, pick(['ふふ、祭壇が、わたしたちにご褒美くれたよ♡', 'あなたの捧げもので、みんな強くなっちゃった♡', '捧げてくれた分、ちゃんと使わせてもらうね', 'あなたが寝かされたおかげで、わたしたち強くなったよ？ ありがと'])); });
    }
    return n;
  }
};
