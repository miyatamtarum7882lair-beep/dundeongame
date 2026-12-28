// File: src/battle/combatScent.js
// Combat のメソッド群：経験値の気配を感じ取る（嗅ぐ・肌で感じる・味わう……子によって感じ方が違う）。
//   ・経験値の気配：MP が減るほど（絶頂が近いほど）強くなる。
//     気配が強いと、見えていない敵も感じ取って寄ってくる。拘束中は、遠くの子まで加わりに来る
//   ・拘束されていないとき：MP が減ってくると、感じ取った子はすぐには捕まえず、見せつけや技で焦らす。
//     もっと減ると、目配せをして集まり、誰かが捕まえた瞬間に、まわりの子もそろって加わる（連携）
//   ・焦らし：拘束中に MP が少なくなると（絶頂が近い）、敵は経験値を凝縮させるために、わざと吸うのを弱めて寸止めする。
//     焦らし役を交代しながら（連携）、ほかの子は嗅ぎながら待つ。凝縮した分は、絶頂の搾り取りで上乗せして吸われる
//   ・合図：焦らしが終わると、全員がそろって「せーの♡」で吸い、一気に絶頂させる
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { tasteOf, tasteCfg } from '../data/expTaste.js';
import { edgeLevelOf, edgeMasteryMul, addEdgeXp, edgeTitleOf } from './edgeMastery.js';
import { styleShowOffMul } from './enemyStyle.js';
import { BURST_MOCK } from '../data/burstMock.js';
import { pick } from '../core/util.js';

// 感じ方（子によって違う）：頭上の短い言葉・台詞・ログの言い方
const SENSE_KINDS = [
  { tag: 'くんくん……♡', verb: '匂いを嗅ぎつけた', how: '匂いで', lines: ['くんくん……♡ 経験値の匂いがする', 'あっちから、おいしそうな匂い……♡', '隠れてもむだだよ？ 匂いが、ここまで来てる', 'すんすん……我慢してる匂い。すぐ分かっちゃう'] },
  { tag: '……感じる♡', verb: '気配を感じ取った', how: '気配で', lines: ['ん……感じる♡ いっぱい溜まってるでしょ', 'わかるよ？ ……もう、とろけかけてる気配♡', '壁の向こうでも、ちゃんと分かるよ', '近づいてる……気配が、どんどん甘くなってく'] },
  { tag: 'ぞわっ……♡', verb: '気配を肌で感じた', how: '肌で', lines: ['肌がぞわってした……♡ 近くにいるね', 'ぞくぞくする……♡ こっちだ', '空気がぴりぴりしてる。……我慢、つらいんでしょ？', '肌がね、あなたのほうを向いちゃうの'] },
  { tag: 'ぺろっ……♡', verb: '甘さを舌で感じた', how: '舌で', lines: ['空気が、あまい……♡ 舌がぴりってする', 'ぺろっ……♡ おいしそうな味がする', '風が甘いの。……近くで、溜めこんでるね', '舌の先に、あなたの味がとどいてる'] },
  { tag: 'とくん……♡', verb: '気配を、鼓動で聞きつけた', how: '鼓動で', lines: ['とくん、とくん……♡ 胸の音、聞こえてるよ', 'その鼓動……もうすぐ果てちゃう音だね♡', 'どきどき、速くなってる。……ここまで聞こえるよ', '鼓動、隠せないね？ 近くにいるの、分かってる'] }
];
// その子の感じ方（種族ごとに決まる）
export function senseKindOf(speciesId) {
  let h = 0;
  for (const ch of String(speciesId)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SENSE_KINDS[h % SENSE_KINDS.length];
}
// 拘束されていないとき：焦らす（すぐには捕まえない）
const TEASE_LINES = [
  'ふふ、もうすぐだね♡ ……でも、まだ捕まえてあげない',
  'もっと薄くなってから……♡ そのほうが、濃いのが出るよ',
  '逃げてもいいよ？ ……どうせ、すぐ限界になるから♡',
  '捕まえるのは、いちばんおいしくなってから',
  '今はまだ見てるだけ。……熟すの、待ってるの',
  '追いかけてほしい？ ……ふふ、まだ、だーめ'
];
// 目配せして集まる（連携）
const PACK_LINES = ['みんな、来て……♡ もうすぐだよ', 'いまだね♡ ……せーので、ね？', 'ね、いっしょに捕まえよ♡', 'ほら、いい匂い。……みんなで囲も？', 'ちょうど食べごろ。……集まって', '合図、見えた？ ……右と左から、ね', 'ひとりじめは、なし。……みんなで行こ', '静かに、静かに。……気づかれちゃう'];
const PACK_JOIN_LINES = ['わたしも♡', 'いっしょに……♡', 'せーのっ♡', 'まぜて？', '待ってた♡'];
// 焦らし（凝縮させる）
const EDGE_LINES = [
  'まだだめ♡ もっと濃くしてから……',
  'くんくん……♡ いい匂いになってきた',
  'ん……濃くなってきたの、わかる♡',
  'とくん、とくんって……♡ もう果てそうな音',
  'ほら、ぎりぎり……♡ まだ果てさせてあげない',
  'もうちょっと我慢して？ そのほうが、濃いのが出るから♡',
  'あと少しだったのにね♡ ……もう一回、ためよっか'
];
// もう一度、寸止め（2026-12-22）：果てると思った瞬間に、また止められる
const AGAIN_LINES = [
  'いま、いけるって思ったでしょ？ ……まだ♡',
  'はい、ストップ♡ ……もう一回、最初から',
  'あと 1 秒だったのにね♡ ……おあずけ',
  '止められるの、好きになってきたんじゃない？♡',
  'こんなに震えて……♡ でも、まだ出しちゃだめ',
  '果てたくない、って言ってたよね？ ……じゃあ、止めてあげる♡',
  '残念そうな顔♡ ……負けたいのか、負けたくないのか、どっち？'
];
// 焦らし役の交代（連携）
const HANDOFF_LINES = [
  'つぎ、わたしね♡',
  '交代♡ ……まだ果てさせちゃだめだよ？',
  'いい匂い……♡ ほら、あなたの番',
  'はい、バトンタッチ。……もう少し、煮詰めよっか',
  '次はわたしが焦らす番。……ぎりぎりで、止めてあげる',
  'はい、おつかれさま。……ここからは、わたしが見てるね',
  '持ち場、かわるね。……逃がさないでよ？',
  'わたしのときに終わっちゃったら、ごめんね♡',
  'じゃんけん、勝っちゃった。……つぎ、わたし',
  '休んでていいよ。……この人は、休ませないけど',
  '引き継ぎ、完了。……「もうすぐ」だって♡'
];
const SNIFFER_LINES = ['くんくん……♡', 'すんすん……♡ まだ薄いかな', 'もうすぐ……♡', '……感じる♡', 'ぞわっ……♡ 濃くなってきた', 'ぺろっ……♡ あまい'];
// 合図（全員そろって）
const CUE_LINES = ['せーの♡', 'みんなで……せーのっ♡', 'いまっ♡ ぜんぶちょうだい♡', 'はい、解禁♡', 'ぜんぶ、出しちゃお♡'];

export const scentMethods = {
  // 経験値の気配（0〜1）。MP が減るほど（絶頂が近いほど）強い
  expScent() {
    const { B, hs } = this;
    const S = B.scent;
    const mpLow = 1 - Math.max(0, Math.min(1, hs.mp / Math.max(1, hs.maxMp)));
    return Math.max(0, Math.min(1, S.mpWeight * mpLow + (this.bound?.edge ? S.edgeBonus : 0)));
  },

  // 気配が届く距離（歩数）
  scentRange() {
    const S = this.B.scent;
    const s = this.expScent();
    return s < S.minScent ? 0 : Math.round(S.baseRange + S.rangePerScent * s);
  },

  // 敵が気配を感じ取った（その階で1回だけ、言葉とハートで見せる）。感じ方は子によって違う
  sniffed(e, { visible = true } = {}) {
    if (e.sniffedFloor === this.floorKey()) return;
    e.sniffedFloor = this.floorKey();
    if (!visible) return;
    const kind = senseKindOf(e.speciesId);
    const th = this.theme(e);
    const h = this.head(e);
    this.fx({ type: 'callout', x: h.x, y: h.y - 40, text: kind.tag, color: th.main, size: 18, life: 1.4, rise: 10 });
    this.emit('se', { id: 'breathScent', tx: e.tx, ty: e.ty, gain: 0.5 });   // 2026-12-11：SE（前は無音）
    this.fx({ type: 'flow', from: this.head(this.exp.hero), to: h, shapes: ['heart', 'dot'], colors: ['#ffd36b', th.main], count: 8, size: [3, 6], life: 0.9, glow: true });
    this.speak(e, pick(kind.lines));
    this.emit('log', 'expScent', { name: e.name, verb: kind.verb });
  },

  // ---- 拘束されていないとき ----
  // 'tease'：MP が減ってきた（焦らす） / 'pack'：もうすぐ絶頂（集まって、そろって捕まえる） / null
  fieldSenseStage() {
    const { B, hs } = this;
    if (this.bound || this.defeated) return null;
    const r = hs.mp / Math.max(1, hs.maxMp);
    if (r <= B.scent.packAt) return 'pack';
    if (r <= B.scent.teaseAt) return 'tease';
    return null;
  },

  // その子が、いま気配を感じ取っているか（気配の届く範囲）
  sensesHero(e) {
    if (e.kind !== 'enemy' || e.hp <= 0 || e.bonding) return false;
    const range = Math.max(this.scentRange(), this.B.scent.fieldMinRange);
    return chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) <= range;
  },

  // 行動の重みへの影響（enemyActions から）。焦らす間は捕まえず技で、集まるときは捕まえにくる
  senseWeights(e, actions) {
    const stage = this.fieldSenseStage();
    e.sensing = stage && this.sensesHero(e) ? stage : null;
    if (!e.sensing) return;
    const S = this.B.scent;
    this.senseAnnounce(e);
    const T = tasteCfg(this.B, tasteOf(e.speciesId));   // 味の好み：濃いめ好きは待ち、あっさり好きはすぐ捕まえる
    for (const a of actions) {
      if (a.category === 'bind') a.weight *= e.sensing === 'pack' ? S.packBindMul : S.teaseBindMul * (T.teaseBindMul ?? 1);
      else if (a.category === 'special') a.weight *= e.sensing === 'pack' ? 1 : S.teaseSpecialMul;
      else if (a.category === 'attack' && e.sensing === 'tease') a.weight *= S.teaseAttackMul;
    }
  },

  // 見せつけの起こりやすさ（焦らすあいだは、見せつけて MP を削る）
  senseShowOffMul(e) {
    const style = styleShowOffMul(this.B, e);   // 戦い方（気まぐれ・誘い上手）
    return style * (e?.sensing === 'tease' ? this.B.scent.teaseShowOffMul * (tasteCfg(this.B, tasteOf(e.speciesId)).showOffMul ?? 1) : 1);
  },

  // 段階が変わったとき、見えている子が一言（その段階で1回）
  senseAnnounce(e) {
    const stage = e.sensing;
    const key = `${this.floorKey()}:${stage}:${this.save.currentRun.climaxCount ?? 0}`;
    if (this.senseAnnounced === key || !this.exp.map.isVisible(e.tx, e.ty)) return;
    this.senseAnnounced = key;
    const kind = senseKindOf(e.speciesId);
    const h = this.head(e);
    this.fx({ type: 'callout', x: h.x, y: h.y - 40, text: kind.tag, color: this.theme(e).main, size: 18, life: 1.4, rise: 10 });
    this.emit('se', { id: 'breathScent', tx: e.tx, ty: e.ty, gain: 0.45 });   // 2026-12-11：SE（前は無音）
    if (stage === 'tease') {
      this.speak(e, Math.random() < 0.6 ? tasteOf(e.speciesId).teaseLine : pick(TEASE_LINES));
      this.emit('log', 'senseTease', { name: e.name, how: kind.how });
    } else {
      this.speak(e, pick(PACK_LINES));
      const names = this.exp.units.filter((u) => u.kind === 'enemy' && this.sensesHero(u)).map((u) => u.name).slice(0, 4).join('・');
      this.emit('log', 'sensePack', { names });
    }
  },

  // 誰かが捕まえた瞬間に、気配を感じ取って集まっていた子もそろって加わる（連携）
  packJoin(binder) {
    const S = this.B.scent;
    const bound = this.bound;
    if (!bound || binder?.sensing !== 'pack') return;
    const hero = this.exp.hero;
    let joined = 0;
    for (const u of [...this.exp.units]) {
      if (!this.bound) break;
      if (u === binder || u.kind !== 'enemy' || u.hp <= 0 || u.bonding || u.sensing !== 'pack') continue;
      if (this.bound.binders.some((b) => b.unit === u) || this.bound.binders.length >= 4) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > S.packJoinRange) continue;
      const id = (ENEMIES_BY_ID[u.speciesId]?.bindSkills ?? []).find((x) => SKILL_DEFS[x]);
      if (!id) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) this.pullToward(u, true);
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1 || !this.bound) continue;
      u.bindImmune = false;
      this.addBoundBinder(u, id);
      this.speak(u, pick(PACK_JOIN_LINES));
      joined += 1;
    }
    if (joined) {
      const hb = this.body(hero);
      this.emit('se', { id: 'girlClaim', gain: 0.8, params: { k: 0.5 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `目配せして、そろって……♡（${joined + 1}人）`, color: '#ff2d86', size: 24, life: 1.6, wobble: 0.08 });
      this.emit('log', 'packJoin', { n: joined + 1 });
    }
  },

  // ---- 焦らし ----
  // 拘束中、毎フレーム（boundUpdate から）。焦らしを始める・進める
  updateEdge(dtSec) {
    const { B, hs } = this;
    const S = B.scent;
    const bound = this.bound;
    if (!bound || bound.defeatShow || this.climax.isClimax() || bound.squeeze) return;
    if (!bound.edge) {
      const T0 = tasteCfg(B, tasteOf(bound.binders[0]?.unit?.speciesId));
      if (bound.edged || !this.stage.live() || hs.mp / Math.max(1, hs.maxMp) > Math.min(S.edgeAtMax ?? 1, S.edgeAt + (T0.edgeAtAdd ?? 0))) return;   // MP 10% ほどから
      if (this.edgeHeldForLimit?.()) return;   // 2026-12-02：限界の前は焦らさない（焦らすのは、限界の絶頂ゲージが尽きる直前だけ。combatLimit.js）
      if (hs.mp <= 0) hs.mp = 1;   // 尽きていても、まず焦らす
      this.startEdge();
      return;
    }
    const ed = bound.edge;
    ed.t += dtSec;
    if (ed.phase === 'edge') {
      // 凝縮：焦らしている間、経験値が濃くなっていく（人数が多いほど速い）
      const n = bound.binders.length;
      const T = tasteCfg(B, ed.taste);
      const crowd = 1 + S.condensePerBinder * (T.perBinderMul ?? 1) * (n - 1);
      const teaserNow = bound.binders[ed.role % Math.max(1, n)]?.unit;
      const skill = edgeMasteryMul(edgeLevelOf(this.p, teaserNow?.speciesId), B);   // 焦らしの腕前（焦らし役の）
      bound.condense = Math.min(S.condenseMax, (bound.condense ?? 0) + S.condensePerSec * (T.condenseMul ?? 1) * crowd * skill.condense * dtSec);
      // 経験値の濃さも、寸止めのあいだ濃くなっていく（上限なし）。上手な子ほど早い
      this.addDensity(B.expDensity.edgePerSec * (T.condenseMul ?? 1) * crowd * skill.density * (this.densitySpecialist(teaserNow)?.edgeMul ?? 1) * (bound.giveUp ? B.giveUp.edgeDensityMul : 1) * dtSec);
      this.edgePractice(teaserNow, dtSec);
      // 焦らし役の交代（連携）
      ed.roleT += dtSec;
      if (ed.roleT >= S.roleSec && n >= 2) {
        ed.roleT = 0;
        ed.role = (ed.role + 1) % n;
        const next = bound.binders[ed.role]?.unit;
        if (next) {
          this.speak(next, pick(HANDOFF_LINES));
          this.emit('boundSkillShow', { unit: next, title: '焦らし役♡', sub: '交代しながら、経験値を凝縮させる', color: this.theme(next).main, kind: 'edge' });
        }
      }
      // 囁きと、嗅ぐ子
      ed.lineT -= dtSec;
      if (ed.lineT <= 0) {
        ed.lineT = S.lineEverySec;
        const teaser = bound.binders[ed.role % Math.max(1, n)]?.unit;
        if (teaser) this.speak(teaser, this.mocked?.() && Math.random() < 0.6 ? pick(BURST_MOCK.edge) : Math.random() < 0.55 ? pick(tasteOf(teaser.speciesId).edgeLines) : pick(EDGE_LINES));   // なめられ：見下した焦らし
        const sniffer = bound.binders.find((b, i) => i !== ed.role % Math.max(1, n))?.unit;
        if (sniffer) {
          const h = this.head(sniffer);
          this.fx({ type: 'callout', x: h.x, y: h.y - 30, text: pick(Math.random() < 0.5 ? tasteOf(sniffer.speciesId).sniffLines : SNIFFER_LINES), color: this.theme(sniffer).main, size: 16, life: 1.2, rise: 8 });
        }
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 100, text: `（寸止め……経験値が、濃く……　凝縮 ×${(1 + bound.condense).toFixed(1)}）`, color: '#ffd36b', size: 16, life: 1.3 });
      }
      this.emit('edgeState', { phase: 'edge', condense: bound.condense, left: Math.max(0, ed.dur - ed.t), taste: ed.taste.label, round: ed.round });
      if (ed.t >= ed.dur && !this.edgeAgain()) this.edgeCue();
    }
  },

  startEdge() {
    const { B } = this;
    const S = B.scent;
    const bound = this.bound;
    const n = bound.binders.length;
    bound.edged = true;
    const glimpseBy = bound.binders[0];
    if (glimpseBy && Math.random() < B.charmGlimpse.edgeChance) this.later(0.4, () => { if (this.bound) this.charmGlimpse(glimpseBy.unit, glimpseBy.attr); });   // 寸前で止められて、あの子のチャームポイントが目に焼き付く
    bound.condense = bound.condense ?? 0;
    const taste = tasteOf(bound.binders[0]?.unit?.speciesId);   // 焦らし方は、先頭の子の好みで
    const T = tasteCfg(B, taste);
    const masterLv = Math.max(0, ...bound.binders.map((b) => edgeLevelOf(this.p, b.unit.speciesId)));   // いちばん上手な子が仕切る
    const specialK = Math.max(1, ...bound.binders.map((b) => this.densitySpecialist(b.unit)?.edgeSecMul ?? 1));   // 焦らしの名人がいると、長い
    const skillK = edgeMasteryMul(masterLv, B).sec * (this.floorCfg().edgeSecMul ?? 1) * specialK;   // 寸止めの回廊
    bound.edge = { phase: 'edge', t: 0, dur: (S.edgeSec + S.edgeSecPerBinder * (n - 1)) * (T.edgeSecMul ?? 1) * skillK * this.treeEdgeSecMul(bound.binders.map((b) => b.unit)), role: 0, roleT: 0, lineT: 0.6, taste, masterLv, round: 1 };
    bound.edgeRounds = 1;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 130, text: pick(['絶頂の気配を、感じ取られた……♡', '絶頂の匂いを、嗅ぎつけられた……♡', '果てそうなのが、ぜんぶ伝わってる……♡']), color: '#ff2d86', size: 26, life: 1.8, wobble: 0.08 });
    this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.12, mode: 'edge', life: 2.0, inSec: 0.3 });
    bound.binders.forEach((b, i) => {
      const u = b.unit;
      const th = this.theme(u);
      this.fx({ type: 'flow', delay: i * 0.12, from: this.head(this.exp.hero), to: this.head(u), shapes: ['heart', 'dot'], colors: ['#ffd36b', th.main], count: 10, size: [3, 6], life: 0.9, glow: true });
      const kind = senseKindOf(u.speciesId);
      const tu = tasteOf(u.speciesId);
      const lv = edgeLevelOf(this.p, u.speciesId);
      const skillTag = lv > 0 ? `　焦らしの腕前 Lv${lv}「${edgeTitleOf(lv, B)}」` : '';
      this.emit('boundSkillShow', { unit: u, title: i === 0 ? `焦らし♡（${tu.label}）` : `${kind.tag}（${tu.short}）`, sub: (i === 0 ? `${tu.desc}` : '気配を感じながら、待っている') + skillTag, color: th.main, kind: 'edge' });
    });
    const lead = bound.binders[0]?.unit;
    if (lead) this.speak(lead, taste.id === 'fresh' ? `${senseKindOf(lead.speciesId).tag} あ、もう果てそう♡ ……ちょっとだけ、ね？` : `${senseKindOf(lead.speciesId).tag} あ、もう果てそう。……まだ、だーめ♡`);
    this.emit('log', 'edgeTaste', { name: lead?.name ?? '', taste: taste.label, desc: taste.desc });
    if (masterLv >= B.edgeMastery.announceFrom) this.emit('log', 'edgeMasterLead', { level: masterLv, title: edgeTitleOf(masterLv, B), mul: skillK.toFixed(2) });
    this.emit('se', { id: 'temptPrelude', gain: 0.8 });
    this.emit('log', 'edgeStart', { names: bound.binders.map((b) => b.unit.name).join('・') });
  },

  /**
   * もう一度、寸止め（2026-12-22）：焦らしが終わって、果てると思った瞬間に、また止められる。2 回以上止められてから果てると「寸止めの決壊」（climaxKind.js）
   *   起きやすさは、焦らしている子の好み・腕前・意地悪に育った子・寸止めの回廊で決まる（囲む人数には、よらない）。数値は balance の scent.again
   *   @returns {boolean} 止められた（もう 1 回ぶん、焦らしが続く）
   */
  edgeAgain() {
    const bound = this.bound;
    const ed = bound?.edge;
    const A = this.B.scent.again;
    if (!A?.enabled || !ed || ed.phase !== 'edge' || bound.defeatShow || bound.squeeze || (ed.round ?? 1) >= A.max) return false;
    const base = tasteCfg(this.B, ed.taste).againChance ?? 0;
    const k = Math.min(A.mulMax, (this.floorCfg().edgeSecMul ?? 1) * this.treeEdgeSecMul(bound.binders.map((b) => b.unit)));
    const p = Math.min(A.chanceMax, (base * k + Math.min(A.masterMax, A.masterPer * (ed.masterLv ?? 0))) * Math.pow(A.decay, ed.round - 1));
    if (Math.random() >= p) return false;
    ed.first ??= ed.dur;
    ed.dur = ed.first * A.secMul;
    ed.t = 0;
    ed.lineT = 1.4;
    ed.round += 1;
    bound.edgeRounds = ed.round;
    const u = bound.binders[ed.role % Math.max(1, bound.binders.length)]?.unit ?? bound.binders[0]?.unit;
    const th = this.theme(u);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: `もう一度、寸止め……♡（${ed.round} 回め）`, color: '#ffd36b', size: 26, life: 1.9, wobble: 0.07, pace: false });
    this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.2, mode: 'edge', life: 1.6, inSec: 0.06 });
    // 出かかったものが、押し戻される：外から主人公へ、輪が縮む
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heartLine'], colors: ['#ffd36b', th.main, '#ffffff'], count: 20, r0: 130, r1: 14, turns: 0.8, life: 0.8, size: [4, 8] });
    this.fx({ type: 'ring', delay: 0.1, x: hb.x, y: hb.y - 10, r: 70, color: '#ffd36b', width: 5, alpha: 0.85, life: 0.7 });
    this.emit('boundSkillShow', { unit: u, title: 'まだ、だーめ♡', sub: `果てる寸前で、もう一度止められた（${ed.round} 回め）`, color: th.main, kind: 'edge' });
    if (u) this.speak(u, pick(AGAIN_LINES));
    this.emit('se', { id: 'edgeAgain', gain: 0.9 });
    this.emit('log', 'edgeAgain', { name: u?.name ?? '', n: ed.round });
    return true;
  },

  // 合図：全員そろって、一気に吸う
  edgeCue() {
    const bound = this.bound;
    if (!bound?.edge) return;
    bound.edge.phase = 'cue';
    bound.edge.t = 0;
    for (const b of bound.binders) this.edgeGain(b.unit, this.B.edgeMastery.cueXp);
    bound.binders.forEach((b, i) => {
      b.pulseTimer = this.binderPattern(b).everySec;   // 同じフレームで、そろって1回吸う（そのあとは、いつものリズム）
      const u = b.unit;
      this.emit('boundSkillShow', { unit: u, title: i === 0 ? pick(CUE_LINES) : 'せーの♡', sub: `凝縮した経験値を、みんなで（×${(1 + (bound.condense ?? 0)).toFixed(1)}）`, color: this.theme(u).main, kind: 'cue' });
      if (i === 0) this.speak(u, bound.edge.taste?.cueLine ?? pick(CUE_LINES));
    });
    this.fx({ type: 'shake', power: 1.0 });
    this.emit('se', { id: 'climaxExtend', gain: 0.9 });
    this.emit('drainPulse', { strength: 1 });
    this.emit('edgeState', { phase: 'cue', condense: bound.condense ?? 0, left: 0 });
    this.emit('log', 'edgeCue', { condense: (1 + (bound.condense ?? 0)).toFixed(1) });
  },

  // 焦らしの間の、吸う量の倍率（焦らし役だけ弱く吸い、ほかの子は嗅いで待つ。合図のあとは強く）
  edgeDrainMul(b) {
    const ed = this.bound?.edge;
    if (!ed) return { mp: 1, exp: 1, floor: false, skip: false };
    const S = this.B.scent;
    if (ed.phase === 'cue') return { mp: S.cueMpMul, exp: 1, floor: false, skip: false };
    const i = this.bound.binders.indexOf(b);
    const teaser = i === ed.role % Math.max(1, this.bound.binders.length);
    const T = tasteCfg(this.B, ed.taste);
    return teaser ? { mp: S.edgeMpMul * (T.edgeMpMul ?? 1), exp: S.edgeExpMul, floor: true, skip: false } : { mp: 0, exp: 0, floor: true, skip: true };
  },

  // ---- 焦らしの腕前（edgeMastery.js）----
  // 焦らしの間（毎フレーム）：焦らし役は練習になり、ほかの子は見て覚える（上手な子のを見ると、よく覚える）
  edgePractice(teaser, dtSec) {
    const M = this.B.edgeMastery;
    const tLv = edgeLevelOf(this.p, teaser?.speciesId);
    for (const b of this.bound?.binders ?? []) {
      const u = b.unit;
      if (u === teaser) { this.edgeGain(u, M.xpPerSec * dtSec); continue; }
      const senior = tLv > edgeLevelOf(this.p, u.speciesId) ? M.seniorMul : 1;
      this.edgeGain(u, M.xpPerSec * M.watchShare * senior * dtSec);
    }
  },

  // まわりの子より下手なら、早く追いつく（教え合い）
  edgeCatchUpMul(raceId) {
    const M = this.B.edgeMastery;
    let top = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.speciesId === raceId) continue;
      top = Math.max(top, edgeLevelOf(this.p, u.speciesId));
    }
    const gap = top - edgeLevelOf(this.p, raceId);
    return gap > 0 ? Math.min(M.catchUpMax, 1 + M.catchUpPer * gap) : 1;
  },

  /** その子の種族が、焦らしの経験を積む。上手くなったら、頭上とログで知らせる */
  edgeGain(u, xp) {
    if (!u?.speciesId || !(xp > 0)) return 0;
    const up = addEdgeXp(this.p, u.speciesId, xp * this.edgeCatchUpMul(u.speciesId), this.B);
    if (!up) return 0;
    const lv = edgeLevelOf(this.p, u.speciesId);
    const title = edgeTitleOf(lv, this.B);
    const h = this.head(u);
    this.fx({ type: 'callout', se: ['girlGrowTick', 0.8], x: h.x, y: h.y - 48, text: `焦らしが上手くなった♡ Lv${lv}`, color: '#ffd36b', size: 16, life: 1.6, rise: 14 });
    this.emit('log', 'edgeMasteryUp', { name: u.name, level: lv, title });
    this.emit('persist');
    return up;
  },

  // 凝縮した経験値の倍率（絶頂の搾り取りで使う）
  condenseMul() {
    return 1 + (this.bound?.condense ?? 0);
  }
};
