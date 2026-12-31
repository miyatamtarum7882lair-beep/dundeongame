// File: src/app/wire/gaugeFeed.js
// 配線：経験値の濃さの管。拍に合わせて、管から送る（2026-12-27。src/main.js から切り出し）
import { B } from '../../data/balance.js';
import { hudScaleOf } from '../../ui/uiKit.js';
import { onomaForSpurt } from '../../data/onomatopoeia.js';
import { app } from '../state.js';
import { audio, combat, later, exploration, save, battleFx, clock } from '../core.js';
import { soloView, levelHud } from '../battleViews.js';
import { densityFeed, academyFx, densityGauge, heroWebHud, onomaLayer, lossAudio } from '../gaugeViews.js';

let lastSpurtAt = -9;

densityFeed.playSE = (id, o) => audio.playSE(id, o);
combat.on('climaxWebFrom', (o) => densityFeed.beginClimax(o));   // 絶頂の拍ごとに、その子のウェブが進む（2026-12-22。ui/webClimax.js）
densityFeed.onCharmHit = (k) => soloView.onFed(Math.min(1, k * 6));
densityFeed.isPinched = () => academyFx.tubePinched();   // 胸ドレイン（2026-12-23）：管を胸ではさんでいるあいだ、ぴゅっはウェブの窓でなく胸へ
densityFeed.onChestHit = () => academyFx.drips.splash(2);   // かかった液は、谷間に残って、たれる

// 絶頂のぴゅっを、射精音に合わせる（2026-12-21）：射精音（climaxBurst・climaxLevelDown）が鳴るたび、音の山（cumBeatSec 秒後）で、管から、ぴゅっ。
//   拍が来ないまま、使われた濃さがたまったら、管のほうから射精音を頼む（onCumCall）
const cumBeatLater = (delay = 0) => (densityGauge.cumCalled = true) && later(Math.max(0.01, delay + (B.expDensity.cumBeatSec ?? 0.3)), () => densityGauge.cumBeat());   // 音と同じ時計（ui/gameAudio.js も later）
combat.on('se', ({ id, delay = 0 }) => { if (id === 'climaxBurst' || id === 'climaxLevelDown') cumBeatLater(delay); });
densityGauge.onCumCall = () => { audio.playSE('climaxLevelDown', { gain: B.expDensity.cumCallGain ?? 0.8, exact: true }); cumBeatLater(0); };
densityGauge.onSpurt = (k, big) => {
  if (!app.gaugeMouth || exploration.base) return;
  const sf = soloView.feedTarget?.() ?? null;
  const unit = feedHost() ?? sf?.unit ?? combat.squeezeLead?.()?.unit ?? app.feedLead;
  const hk = hudScaleOf(save);
  // 2026-12-15：相手のウェブは、いつも管の真上（絵のチャームポイントの方へは飛ばさない）。勇者のウェブの光が、枝管から管へしぼり出される
  const panelAt = app.feedPanelAt ?? { x: app.gaugeMouth.x, y: app.gaugeMouth.y - 100 * hk, r: 56 * hk };
  heroWebHud.drain(k);
  densityFeed.launch(app.gaugeMouth, { k, big, sid: app.spurtSid ?? unit?.speciesId ?? null, charm: null, panelAt, bloom: app.spurtBloom, jet: !densityGauge.part?.tj, hk });   // 触手が管の口を咥えているときは、噴き上げの絵は出さない（口に吸いこまれる）
};

/** いま相手をしている子（濃さの管の上に、その子のウェブを出す）：一枚絵の主役 → 搾っている子 → 拘束している子 → となりの子 */
export function feedHost() {
  if (app.titleActive || exploration.base || !exploration.map) return null;
  const sf = soloView.feedTarget?.()?.unit;
  if (sf) return sf;
  const sq = combat.squeezeLead?.()?.unit;
  if (sq) return sq;
  const bd = combat.bound?.binders?.[0]?.unit;
  if (bd) return bd;
  const hero = exploration.hero;
  let best = null;
  let bd2 = Infinity;
  for (const u of exploration.units) {
    if (u.kind !== 'enemy' || u.hp <= 0 || !exploration.map.isVisible(u.tx, u.ty)) continue;
    const d = Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty));
    if (d <= 2 && d < bd2) { best = u; bd2 = d; }
  }
  return best;
}

let feedAcc = 0;   // まだ演出にしていない、小さな濃さの増え（2026-12-21）
/** 濃さの増えを、演出 1 回ぶんにまとめる。増え以外（使われた・冷えた・薄れた）は、そのまま通す。まだ足りなければ null */
function feedBatched(ev) {
  if (!(ev.gain > 0) || ev.cooled || ev.decay || ev.spent) return ev;
  const min = B.expDensity.feedBatch ?? 1;
  feedAcc += ev.gain;
  if (feedAcc < min) return null;
  const gain = feedAcc;
  feedAcc = 0;
  return { ...ev, gain };
}
combat.on('expDensity', (ev) => {
  // 2026-12-13：濃さが使われて、ぴゅっぴゅするとき：相手（正面 → 後ろ → 横・シーンの主役）のチャームポイントが、管を搾る
  if (ev.spent) { const L = combat.squeezeLead?.(); app.feedLead = L?.unit ?? combat.climaxBinders?.()[0]?.unit ?? combat.climaxBy ?? combat.solo?.units?.[0] ?? app.feedLead; if (L) ev = { ...ev, part: L.tail ? 'tail' : L.part, tail: L.tail ?? null, partColor: combat.theme(L.unit)?.main ?? '#ff6fb8' }; }
  if (ev.spent && -ev.gain > 0.5 && app.gaugeMouth && performance.now() / 1000 - lastSpurtAt > 0.4) {   // ぴゅっぴゅ：管の口と、主人公の上に、桃色のオノマトペ（2026-12-16）
    lastSpurtAt = performance.now() / 1000;
    const sp = onomaForSpurt(-ev.gain);
    onomaLayer.push({ text: sp.text, x: Math.max(app.hudClusterRight + 86, app.gaugeMouth.x + 188) + sp.lv * 22, y: app.gaugeMouth.y - 38, size: 20 + sp.lv * 6, strong: sp.lv >= 1, life: 1.1 + 0.25 * sp.lv, rise: 20 });
    if (sp.lv >= 1 && exploration.hero) { const q = battleFx.toScreen(combat.body(exploration.hero).x, combat.head(exploration.hero).y - 40); onomaLayer.push({ text: sp.text, x: q.x + 90, y: q.y - 36, size: 22 + sp.lv * 6, strong: true, life: 1.3, delay: 0.12, rise: 26 }); }
  }
  // 2026-12-21：小さな増え方（ためられているあいだ、毎コマ +0.1 ほど）は、ためておいて、合わせて feedBatch（1）になったら、1 回ぶんの演出にする。
  //   前は、1 コマごとに「濃さが届いた」演出が最小の数で出て、火花も雫も、上限に張りついていた（コマ数が倍なら、出る回数も倍）。大きく増えたときは、すぐ出す
  const fed = feedBatched(ev);
  if (fed) { densityGauge.onChange(fed); if (fed.gain > 0 && !fed.cooled && !fed.decay && !fed.spent) { levelHud.onFeed(fed.gain); heroWebHud.onFeed(fed.gain); } } lossAudio.onDensity(ev, { live: !exploration.base && !clock.paused }); });
