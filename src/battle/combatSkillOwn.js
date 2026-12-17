// File: src/battle/combatSkillOwn.js
// Combat のメソッド群：技そのものの演出（2026-12-17。data/strikeFx.js の SKILL_OWN・OWN_TIMING）。
//   注射・分身・札・小さくする魔法・カリカリ・指わっか・鎖・鞭・写真の技は、チャームポイントの絵を出さず、
//   その道具・魔法の演出が、技そのものになる。前は「チャームポイントの演出が終わってから、注射・分身」だった。
//   その技のしくみ（女の子のしくみの skillHit）も、終わってからではなく、演出の山で起こす（pl.castHit）。
//   拍（吸う回数・ポップアップ）は、台本（combatEnemy.strikeStage）が、演出の山（押し子・ひっかき・着地・鎖を引く）に合わせて出す。
//   画面は揺らさない・点滅させない。主人公の体は覆わない（鎖は首もとへ、鞭は足もとの床へ）
const BEAT_LAG = (c) => c.B.charmStrike?.beatLag ?? 0.22;

export const skillOwnMethods = {
  /**
   * 技そのものの演出を始める（combatEnemy の台本の始まりから）。
   *   firstBeat：いまから 1 拍目の当たりまでの秒（拍の見た目は、そこから beatLag 遅れる）
   */
  ownSkillCast(e, pl, strike, firstBeat) {
    const hero = this.exp?.hero;
    if (!e || !hero) return;
    const own = strike.own;
    const beat0 = firstBeat + BEAT_LAG(this);              // 1 拍目が見える時刻
    const beats = (strike.at ?? [0]).map((t) => beat0 + t - (strike.at?.[0] ?? 0));
    const castAt = Math.max(0, beat0 - (strike.cast ?? 0));
    const th = this.theme(e);
    const color = th?.main ?? '#ff7ac0';
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    this.emit('anim', { unit: e, tag: 'charm' });
    // その技のしくみを、演出の山で起こす（終わってからは起こさない）
    const hit = () => {
      if (pl.castHit || this.defeated || !this.exp.units.includes(e)) return;
      pl.castHit = true;
      this.girlHook?.('skillHit', e, pl);
    };
    const at = (sec, fn) => (sec <= 0.001 ? fn() : this.later(sec, fn));
    const eb = this.body(e);
    const hb = this.body(hero);
    const hand = { x: eb.x + Math.sign(hb.x - eb.x) * 14, y: eb.y - 22 };
    const hy = this.head(hero).y;
    const neck = { x: hb.x + Math.sign(eb.x - hb.x) * 6, y: hy + (hb.y - hy) * 0.56 };   // 首もと（顔にはかけない）
    switch (own) {
      case 'inject':
      case 'injectFall':
        // 注射器は HUD（ウェブの玉・堕ち度のハート）に直接刺さる（ui/syringeFx.js）。その子の手もとから、桃色の光が HUD のほうへ
        this.fx({ type: 'sparkle', x: hand.x, y: hand.y, color });
        this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 34, text: own === 'inject' ? 'ちくっとしますよ〜♡' : 'こっちにも、おくすり♡', color, size: 16, life: 1.3 });
        at(castAt, hit);
        break;
      case 'clone':
        // 本体の姿が、ゆらっとぶれる → 残像を引きながら、となりのマスへ分かれていく（分身の見た目は battle/combatAppear.js の split）
        e.cloneShimmer = { at: nowSec(), dur: 0.9 };
        this.fx({ type: 'ring', x: eb.x, y: eb.y + 18, r: 70, squash: 0.45, color, width: 3, alpha: 0.6, life: 0.7 });
        this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 40, text: '分身の術♡', color, size: 19, life: 1.3, wobble: 0.04 });
        this.emit('se', { id: 'cloneSplit', tx: e.tx, ty: e.ty, gain: 0.95 });
        at(castAt, hit);
        break;
      case 'seal':
        // 「禁」の札が、ひらひら飛んできて、管の先に、ぺたっ（貼られた瞬間は combatEast.sealStart の talismanSlap と ui/sealTagFx.js）
        this.fx({ type: 'flow', from: hand, to: neck, shapes: ['card'], colors: ['#fff4e6', '#d0103a', '#ffd6ec'], count: 5, size: [7, 11], life: Math.max(0.35, castAt), glow: true });
        this.emit('se', { id: 'loveLetter', gain: 0.6 });
        at(castAt, hit);
        break;
      case 'peel':
        this.fx({ type: 'sparkle', x: hand.x, y: hand.y, color });
        at(castAt, hit);
        break;
      case 'shrink':
        // 杖の先から星の流れ → 主人公の足もとに星の魔法陣 → しゅるる（小さくなる見た目と音は、その子のしくみ）
        this.fx({ type: 'flow', from: hand, to: { x: hb.x, y: hb.y - 20 }, shapes: ['star', 'heart'], colors: [color, '#ffffff', '#9fd0ff'], count: 14, size: [4, 8], life: 0.55, glow: true });
        this.fx({ type: 'glyph', x: hb.x, y: hb.y + 24, style: 'star', color, sub: '#ffffff', r: 46, life: beats.at(-1) + 0.6, spin: 2.2, alpha: 0.75 });
        this.emit('se', { id: 'glyphHum', tx: e.tx, ty: e.ty, gain: 0.8 });
        at(castAt, hit);
        break;
      case 'scratch':
        this.fx({ type: 'sparkle', x: hand.x, y: hand.y - 6, color: '#fff3a0' });
        at(castAt, hit);
        break;
      case 'ring':
        // 指わっか：指の輪が、管をゆっくり上下する（ui/ringStrokeFx.js）。指わっかの技は、それ自体がしごく
        at(castAt, () => {
          if (pl.castHit || this.defeated || !this.exp.units.includes(e)) return;
          this.ringStroke?.(e);
          hit();
        });
        break;
      case 'tether':
      case 'whip': {
        // 鎖・リード・操り糸：その子の手から主人公の首もとへ、桃色の鎖がのびて、拍ごとにくいっと引く
        // 鞭：しなる鞭が、主人公の足もとの床を打つ（主人公には当てない）
        const whip = own === 'whip';
        const thread = pl.skillId === 'lxString';
        const to = whip ? { x: hb.x + Math.sign(eb.x - hb.x || 1) * 26, y: hb.y + 18 } : neck;
        const life = beats.at(-1) + 0.65;
        this.fx({ type: 'tether', from: hand, to, color, style: whip ? 'whip' : thread ? 'thread' : 'chain', beats, life });
        for (const b of beats) {
          at(b, () => {
            if (this.defeated) return;
            this.emit('se', { id: whip ? 'whipLash' : 'chainTug', tx: e.tx, ty: e.ty, gain: 0.9 });
            if (whip) this.fx({ type: 'ring', x: to.x, y: to.y + 4, r: 34, squash: 0.45, color: '#ffd6ec', width: 3, alpha: 0.8, life: 0.4 });
          });
        }
        if (!whip) this.emit('se', { id: 'chainTug', tx: e.tx, ty: e.ty, gain: 0.55, delay: 0.32 });   // のびた鎖が、首もとで、ちゃりっ
        at(Math.max(0, beats[0] - (strike.cast ?? 0)), hit);
        break;
      }
      case 'camera':
        // カメラを構えて、ぱしゃっ（ぱしゃっの光は、その子のしくみ：画面のふちだけ、うすく白く）
        this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 36, text: 'はい、こっち見て♡', color, size: 16, life: 1.0 });
        at(castAt, hit);
        break;
      default:
        at(castAt, hit);
    }
  }
};

const nowSec = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;
