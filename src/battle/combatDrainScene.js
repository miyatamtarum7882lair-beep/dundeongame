// File: src/battle/combatDrainScene.js
// 強いドレインの前の、一枚絵と台詞（2026-12-05。data/drainScenes.js）
//   その子の一枚絵の帯（最上位技と同じ大きな表示）を出し、台詞を画面の下の字幕で、1 行ずつ言う。
//   台詞のあいだは、ほかの字幕（技の最中の台詞など）を出さない（流れるログには残る）
import { SKILL_SCENES, CARRY_SCENES, DRAIN_SCENE } from '../data/drainScenes.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const now = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;

export const drainSceneMethods = {
  /** その技の前に出す場面（なければ null） */
  drainSceneFor(e, skillId) {
    const S = SKILL_SCENES[skillId];
    if (!S || !e) return null;
    if (S.swappedOnly && !((e.hthSwapAt ?? -99) >= (this.exp.turnCount ?? 0) - 2)) return null;   // 入れ替えられたあとだけ
    const lines = S.rounds ? pick(S.rounds[Math.max(0, Math.min(S.rounds.length - 1, (e.hthRound ?? 1) - 1))]) : pick(S.lines);
    return { title: S.title, tag: S.tag, lines };
  },

  /** 運ばれた先の場面（なければ null） */
  carrySceneFor(dest) {
    const S = CARRY_SCENES[dest];
    return S ? { title: S.title, tag: S.tag, lines: pick(S.lines) } : null;
  },

  /** 一枚絵と台詞を出す。key：帯の key（技と同じ key なら、技の帯はこの帯をのばすだけ） */
  drainScene(e, scene, { key } = {}) {
    if (!e || !scene?.lines?.length || this.solo || !this.exp.units.includes(e)) return false;
    const D = DRAIN_SCENE;
    const lines = scene.lines.map((l) => l.replace(/\{name\}/g, e.name));
    this.emit('skillName', {
      key: key ?? `scene:${e.id}`, title: scene.title, sub: e.name, attr: this.attrOf?.(e.speciesId), color: this.theme(e).main,
      holdSec: Math.max(D.holdSec, D.gapSec * lines.length + 0.4), ultimate: true, raceId: e.speciesId, tag: scene.tag
    });
    this.sceneSayUntil = now() + D.gapSec * lines.length + 0.5;
    lines.forEach((line, i) => this.later(0.05 + D.gapSec * i, () => {
      if (this.exp.units.includes(e)) this.skillSay(e, line, D.gapSec + 0.3, { scene: true });
    }));
    this.emit('se', { id: 'ultimateCharge', tx: e.tx, ty: e.ty, gain: 0.7 });
    this.emit('log', 'girlNote', { text: `${e.name}：「${scene.title}」` });
    return true;
  },

  /** 場面の台詞のあいだか（skillSay が、ほかの字幕を控える） */
  sceneSaying() {
    return (this.sceneSayUntil ?? 0) > now();
  }
};
