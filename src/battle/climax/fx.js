// File: src/battle/climax/fx.js
// 絶頂の演出：ため・数えの声・放つ形・魅了の絵

// 押し当ての拍の、型ごとの接触の音（2026-12-15。新しい型）
const MOTION_CONTACT_SE = { bounce: 'pafuBounce', sit: 'hipBounce', tread: 'soleStep', milk: 'stroke', lick: 'tasteLick', yusa: 'pafuBounce' };

export const climaxFxMethods = {
  /**
   * 絶頂の溜め（chargeSec 秒）：文字を使わずに「やばい、絶頂がくる」を見せる。
   *   鼓動が少しずつ速く・大きく（lowMpHeartbeat）、画面の縁がピンクに脈打ち、揺れが強くなり、
   *   まわりからハートが主人公へ吸い寄せられ、最後の一瞬は息を止めたように静かになる（そのあと climaxRelease で白く弾ける）
   */
  climaxChargeFx() {
    const sec = this.B.climax.chargeSec;
    const hero = this.exp.hero;
    if (!hero) return;
    // 鼓動の間隔：はじめはゆっくり、最後は詰まって速く
    const beats = [];
    for (let t = 0, gap = 0.62; t < sec - 0.2; t += gap, gap = Math.max(0.13, gap * 0.8)) beats.push(t);
    beats.forEach((t, i) => {
      const k = (i + 1) / beats.length;   // 0 → 1：迫ってくる
      this.later(t, () => {
        if (!this.climax.isClimax()) return;
        const hb = this.body(hero);
        this.emit('se', { id: 'lowMpHeartbeat', gain: 0.6 + 0.6 * k, exact: true });
        this.fx({ type: 'wash', color: '#ff2d86', alpha: 0.12 + 0.3 * k, mode: 'edge', life: 0.35, inSec: 0.04 });
        this.fx({ type: 'shake', power: 0.15 + 0.6 * k });
        this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 120 - 70 * k, squash: 0.6, color: '#ff4fa3', width: 3 + 4 * k, alpha: 0.5 + 0.4 * k, life: 0.3 });
        this.emit('anim', { unit: hero, tag: 'hit' });
      });
    });
    // ハートが、まわりから主人公へ吸い寄せられる（だんだん多く）
    for (let i = 0; i < 3; i++) {
      this.later(i * (sec / 3), () => {
        if (!this.climax.isClimax()) return;
        const hb = this.body(hero);
        this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heartLine', 'dot'], colors: ['#ff4fa3', '#ffd6ec', '#ffffff'], count: 14 + i * 10, r0: 260 - i * 40, r1: 6, turns: 0.9, life: sec / 3 + 0.2, size: [4, 9], glow: true });
      });
    }
    // 数えられて果てる：「さん・に・いち」／罠にかかって果てる：足もとの罠が締まっていく
    if (this.climaxIs('counted')) this.countedChargeFx(sec);
    else if (this.climaxIs('trapped')) this.trappedChargeFx(sec);
    // 最後の一瞬：画面がじわっと白み、息を止めたように静まる
    this.later(Math.max(0, sec - 0.45), () => {
      if (!this.climax.isClimax()) return;
      this.fx({ type: 'wash', color: '#ffe3f2', alpha: 0.35, mode: 'full', life: 0.5, inSec: 0.4 });
    });
  },

  /** 数えられて果てる：溜めの 3 秒に、紫の大きな数字「3・2・1」と鐘。シスターが読み上げる */
  countedChargeFx(sec) {
    const hero = this.exp.hero;
    const sister = this.climaxBy;
    const words = ['……さん。', '……に。', '……いち。'];
    [3, 2, 1].forEach((n, i) => {
      this.later(0.15 + i * (sec / 3), () => {
        if (!this.climax.isClimax()) return;
        const hb = this.body(hero);
        const hy = this.head(hero).y;
        this.fx({ type: 'callout', x: hb.x, y: hy - 128, text: String(n), color: '#9a7bff', size: 64 + 10 * i, wobble: 0.04, life: sec / 3, rise: 0, pace: false });
        this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 150 - 35 * i, squash: 0.6, color: '#9a7bff', width: 4 + 2 * i, alpha: 0.85, life: 0.7 });
        this.fx({ type: 'wash', color: '#3a1f55', alpha: 0.16 + 0.08 * i, mode: 'edge', life: 0.8, inSec: 0.05 });
        this.emit('se', { id: 'countBell', gain: 0.7 + 0.15 * i, exact: true });
        if (sister && this.exp.units.includes(sister)) this.speak(sister, words[i]);
      });
    });
  },

  /** 罠にかかって果てる：足もとの罠の印が、締まるように小さく濃くなっていく */
  trappedChargeFx(sec) {
    const hero = this.exp.hero;
    const color = this.climaxTrap?.color ?? '#ff6f91';
    for (let i = 0; i < 3; i++) {
      this.later(i * (sec / 3), () => {
        if (!this.climax.isClimax()) return;
        const hb = this.body(hero);
        this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: 'heart', color, sub: '#ffffff', r: 70 - 14 * i, life: sec / 3 + 0.1, spin: 2 + 2 * i });
        this.fx({ type: 'ring', x: hb.x, y: hb.y + 30, r: 110 - 30 * i, squash: 0.45, color, width: 4 + 2 * i, alpha: 0.8, life: 0.6 });
        if (i === 0) this.emit('se', { id: 'trapSpring', gain: 0.7 });
      });
    }
  },

  /** 弾けた瞬間：種類ごとの締め（「ゼロ」・罠の印が弾ける）と、その子のチャームポイントの一瞬 */
  climaxReleaseKindFx() {
    const hero = this.exp.hero;
    if (!hero) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const counted = this.climaxIs('counted');
    if (counted) {
      this.fx({ type: 'callout', x: hb.x, y: hy - 128, text: 'ゼロ', color: '#c9b6ff', size: 84, wobble: 0.08, life: 1.6, pace: false });
      this.emit('se', { id: 'countBell', gain: 1.1 });
      const s = this.climaxBy;
      if (s && this.exp.units.includes(s)) this.later(0.2, () => this.speak(s, '……ゼロ。'));
    } else if (this.climaxIs('trapped')) {
      const color = this.climaxTrap?.color ?? '#ff6f91';
      this.fx({ type: 'burst', x: hb.x, y: hb.y + 36, shapes: ['heart', 'dot'], colors: [color, '#ffffff'], count: 30, speed: [120, 300], size: [5, 10], life: 1.0, glow: true });
    }
    if (this.solo) return;   // その子のシーンは、画面がもう一枚絵を見せている
    const b = this.climaxBinders()[0];
    const unit = counted && this.climaxBy ? this.climaxBy : b?.unit;
    if (unit && this.exp.units.includes(unit)) this.charmGlimpse(unit, unit === b?.unit ? b.attr : null, 'climax');
  },

  /**
   * チャームポイントの一瞬：その子の一枚絵の、チャームポイントのアップ（見た目だけ。クリティカルや勃起は付かない）。
   *   climax のほかは、gapTurns ターンあける。出したら true
   */
  //   opts：key（間を数える組。子ごとのイベントは子の名前）・gap（ターン）・scale（絵の大きさ）・sec（長さ）・force（間を無視）
  charmGlimpse(unit, attr = null, kind = 'glimpse', { key = 'common', gap = this.B.charmGlimpse.gapTurns, scale = null, sec = null, force = false } = {}) {
    if (!unit) return false;
    const turn = this.exp?.turnCount ?? 0;
    this.glimpseTurns ??= {};
    if (kind !== 'climax' && !force && turn - (this.glimpseTurns[key] ?? -Infinity) < gap) return false;
    this.glimpseTurns[key] = turn;
    const a = attr && attr !== 'all' ? attr : this.attrOf(unit.speciesId);
    this.emit('charmGlimpse', { speciesId: unit.speciesId, attr: a, kind, tx: unit.tx, ty: unit.ty, scale, sec });
    return true;
  },

  /**
   * チャームポイントで直接責められる（見た目だけ）：その子のチャームポイントが迫ってきて、beats 回 押し付けられる。拍ごとに部位の音
   *   opts：beats・gapSec・size・delay・side・firstBeat（1 拍目までの秒数）・sound（拍ごとの音。必殺技は台本の音が鳴らすので false）
   */
  //   times：1 拍目からの拍の時刻（間隔がそろっていないリズム）・bloom：溜めて「むわっ」の拍・charge：溜めの秒数
  charmStrike(unit, attr, { beats = 1, gapSec = this.B.charmStrike.gapSec, size = this.B.charmStrike.skillSize, delay = 0, side = 'center', firstBeat = 0.18, sound = true, times = null, bloom = [], charge = 0, power = 1, press = 0, slam = 0, motion = 'pop' } = {}) {
    if (!unit) return false;
    const a = attr && attr !== 'all' ? attr : this.attrOf(unit.speciesId);
    const S = this.B.charmStrike;
    const fire = () => {
      if (!this.exp.units.includes(unit)) return;
      const rel = times ?? Array.from({ length: beats }, (_, i) => i * gapSec);
      this.emit('charmStrike', { unitId: unit.id, speciesId: unit.speciesId, attr: a, beats: rel.length, gapSec, size, side, color: this.theme(unit).main, firstBeat, times: rel, bloom, charge, power, press, slam, motion });
      const se = sound ? S.se[a] : null;
      const P = Math.max(0, Math.min(4, power));
      // 2026-11-28：ぶつける衝撃ではなく、ハート・魅了・やわらかさで見せる（揺れ・白い閃光・集中線は、ほとんど使わない）
      const main = this.theme(unit).main;
      const hb = this.body(this.exp.hero);
      const soft = ['sway', 'hypno', 'whisper', 'kiss', 'caress'].includes(motion);
      // 痕（2026-12-02）：強い技ほど、画面に痕が残る（胸の押し痕・お尻・足裏・手形・太ももの擦れ・吸い痕。口はキスマーク）。
      //   押し当ての型ほど残りやすい。最後の拍から数える。数は balance.bodyMark.byPower
      const BM = this.B.bodyMark ?? {};
      const contact = BM.contact?.[motion] ?? 0.5;
      let marks = (BM.byPower?.[P] ?? 0) * contact;
      marks = Math.floor(marks) + (Math.random() < marks - Math.floor(marks) ? 1 : 0);
      const markBeats = new Set(Array.from({ length: Math.min(rel.length, marks) }, (_, k) => rel.length - 1 - k));
      const extra = Math.max(0, marks - rel.length);
      for (let i = 0; i < rel.length; i++) {
        if (markBeats.has(i)) this.later(firstBeat + rel[i] + 0.05, () => this.emit('bodyMark', { attr: a, power: P, motion, color: main, n: 1 + (i === rel.length - 1 ? extra : 0) }));
        const t = firstBeat + rel[i];
        if (bloom.includes(i)) {
          this.later(t, () => {
            this.fx({ type: 'wash', color: main, alpha: 0.2 + 0.03 * P, mode: 'full', life: 1.0 + 0.15 * P, inSec: 0.12 });
            this.fx({ type: 'hearts', x: hb.x, y: hb.y - 30, count: 4 + 2 * P, size: 0.8 + 0.1 * P, color: main });
            if (motion === 'slam') this.fx({ type: 'shake', power: 0.25 });   // 下ろした子だけ、ほんの少し
          });
        }
        if (se) this.emit('se', { id: se, delay: t, gain: 0.8 + 0.1 * Math.min(3, i), tx: unit.tx, ty: unit.ty });
        else if (contact >= 0.7) {   // 押し当てのたびに、型と部位に合った接触の音を小さく（台本の音の下に。2026-12-02）
          const cse = motion === 'suck' ? 'bindSuck' : motion === 'grind' ? 'rub' : motion === 'sandwich' ? (a === 'thigh' || a === 'foot' ? 'thighSquish' : 'pafuDrain')
            : MOTION_CONTACT_SE[motion] ? MOTION_CONTACT_SE[motion] : motion === 'squish' && a !== 'hip' ? 'muchiPress'
            : a === 'hip' ? 'hipBounce' : a === 'foot' ? 'soleStep' : a === 'hand' ? 'pamperPat' : a === 'mouth' ? 'kissAir' : 'bustRub';   // 台本がよく鳴らす音（pafuBounce など）とは重ねない
          this.emit('se', { id: cse, delay: t, gain: 0.38 + 0.05 * P, tx: unit.tx, ty: unit.ty, params: { progress: rel.length > 1 ? i / (rel.length - 1) : 1 } });
        }
        // 拍ごと：揺れの代わりに、型ごとのやわらかい粒（ハート・吐息・光）
        this.later(t, () => this.strikeBeatSoftFx(motion, hb, main, P, i));
        // 大技から：1 拍目に、桃色のハートの渦（前は白い閃光と集中線）
        if (P >= 2 && i === 0) this.later(t, () => {
          this.fx({ type: 'wash', color: '#ffb3d9', alpha: 0.08 + 0.02 * P, mode: 'edge', life: 0.8, inSec: 0.15 });
          this.fx({ type: 'swirl', x: hb.x, y: hb.y - 24, shapes: ['heart', 'heartLine'], colors: [main, '#ffd6ec'], count: 8 + 3 * P, r0: 120, r1: 20, turns: 0.8, life: 0.9, size: [5, 9], glow: true });
        });
        // 最上位技から：最後の拍に、桃色の波（前は白い閃光）
        if (P >= 3 && i === rel.length - 1) this.later(t, () => {
          this.fx({ type: 'wash', color: main, alpha: 0.18 + 0.03 * P, mode: 'full', life: 1.3, inSec: 0.2 });
          this.fx({ type: 'bindHeartWave', x: hb.x, y: hb.y - 20 });
        });
        if (!soft && P >= 2 && i > 0) this.later(t, () => this.fx({ type: 'hearts', x: hb.x, y: hb.y - 30, count: 2 + P, size: 0.6 + 0.1 * P, color: main }));
      }
    };
    if (delay > 0) this.later(delay, fire);
    else fire();
    return true;
  },

  /** 拍ごとの、型ごとのやわらかい粒（主人公のまわり。チャームポイントの絵の動きは ui/charmStrikeView.js） */
  strikeBeatSoftFx(motion, hb, main, P, i) {
    const y = hb.y - 26;
    switch (motion) {
      // 2026-12-15：新しい型
      case 'squish':   // むにゅっ：主人公の上で、横へあふれるハート
        for (const sx of [-1, 1]) this.fx({ type: 'burst', x: hb.x + sx * 18, y, shapes: ['heart'], colors: [main, '#ffd6ec'], count: 2 + P, speed: [30, 70], size: [4, 8], life: 0.7, gravity: 30, glow: true });
        break;
      case 'bounce':   // ぽよん：上へはねるハート
        this.fx({ type: 'burst', x: hb.x, y: y - 10, shapes: ['heart', 'heartLine'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [40, 90], size: [4, 8], life: 0.7, gravity: -90, glow: true });
        break;
      case 'yusa':   // 2026-12-17：ゆさゆさ：左右へ交互に、振り飛ばされるハート
        this.fx({ type: 'burst', x: hb.x + (i % 2 ? 22 : -22), y, shapes: ['heart', 'heartLine'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [50, 110], size: [4, 8], life: 0.7, gravity: 40, glow: true });
        break;
      case 'sit':   // ずっしり：主人公のまわりに、平たい輪
        this.fx({ type: 'ring', x: hb.x, y: y + 22, r: 40 + 6 * P, squash: 0.35, color: main, width: 3, alpha: 0.7, life: 0.7 });
        this.fx({ type: 'wash', color: main, alpha: 0.08 + 0.02 * P, mode: 'edge', life: 0.7, inSec: 0.2 });
        break;
      case 'tread':   // ふみふみ：足もとから、きらめき
        this.fx({ type: 'burst', x: hb.x, y: y + 18, shapes: ['star', 'dot'], colors: ['#ffffff', main], count: 3 + P, speed: [15, 40], size: [2, 5], life: 0.6, gravity: -10, glow: true });
        break;
      case 'milk':   // 搾る：主人公から、その子のほうへ吸い寄せられるしずく
      case 'lick':   // れろぉ：ぬれたしずく
        this.fx({ type: 'swirl', x: hb.x, y, shapes: ['dot', 'heart'], colors: ['#ffffff', main], count: 4 + 2 * P, r0: 50, r1: 6, turns: 0.6, life: 0.6, size: [2, 5], glow: true });
        break;
      case 'hypno':
        this.fx({ type: 'ring', x: hb.x, y, r: 60 + 10 * (i % 3), color: '#d9b8ff', width: 2, alpha: 0.6, life: 0.9 });
        this.fx({ type: 'ring', delay: 0.15, x: hb.x, y, r: 36, color: main, width: 2, alpha: 0.5, life: 0.9 });
        break;
      case 'whisper':
        this.fx({ type: 'cloud', from: { x: hb.x + 30, y: y - 10 }, to: { x: hb.x, y: y - 20 }, colors: ['#ffd6ec', main], count: 5, r: [8, 20], life: 0.9, spread: 16, lift: 10, alpha: 0.5 });
        break;
      case 'kiss':
        this.fx({ type: 'burst', x: hb.x, y, shapes: ['heart'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [20, 60], size: [5, 9], life: 0.8, gravity: -50, glow: true });
        break;
      case 'caress':
      case 'grind':
        this.fx({ type: 'burst', x: hb.x, y: y + 10, shapes: ['dot', 'star'], colors: ['#ffffff', main], count: 4 + P, speed: [15, 45], size: [2, 5], life: 0.6, gravity: -20, glow: true });
        break;
      case 'sway':
        this.fx({ type: 'burst', x: hb.x + (i % 2 ? 24 : -24), y, shapes: ['heart', 'heartLine'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [25, 70], size: [4, 8], life: 0.8, gravity: -40, glow: true });
        break;
      case 'smother':
        this.fx({ type: 'wash', color: main, alpha: 0.1 + 0.02 * P, mode: 'edge', life: 0.7, inSec: 0.2 });
        this.fx({ type: 'hearts', x: hb.x, y, count: 2 + P, size: 0.7, color: main });
        break;
      case 'sandwich':   // 挟み込み（2026-12-02）：左右から閉じる、桃色の弧
        for (const sx of [-1, 1]) this.fx({ type: 'burst', x: hb.x + sx * 34, y, shapes: ['heart', 'dot'], colors: [main, '#ffd6ec'], count: 3 + P, speed: [20, 60], size: [4, 7], life: 0.6, gravity: -20, glow: true });
        this.fx({ type: 'wash', color: main, alpha: 0.08 + 0.02 * P, mode: 'edge', life: 0.6, inSec: 0.15 });
        break;
      case 'suck':   // 吸い付き（2026-12-02）：主人公から、その子のほうへ吸い寄せられる粒
        this.fx({ type: 'swirl', x: hb.x, y, shapes: ['dot', 'heart'], colors: ['#ffffff', main], count: 6 + 2 * P, r0: 70, r1: 6, turns: 0.9, life: 0.6, size: [2, 5], glow: true });
        break;
      default:
        this.fx({ type: 'ring', x: hb.x, y: y + 20, r: 30 + 4 * P, squash: 0.45, color: main, width: 2, alpha: 0.6, life: 0.5 });
    }
  }
};
