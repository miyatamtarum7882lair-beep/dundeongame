// File: src/app/draw/gaugeCluster.js
// 左下の並び（2026-12-27。src/main.js の render から切り出し）：レベルのオーブ・経験値の濃さの管・勇者のウェブと、そこに重ねる演出
//   layout（このコマの置き場所）→ 部品を進める → draw。置き場所は L に持つ（次のコマの、ウェブの窓のうしろ側も使う）
// 2026-12-12：経験値の濃さの管の下に、レベルのオーブ。細い首でつながっていて、濃くなるたびにオーブから管へ供給される（ui/levelHud.js・ui/densityGauge.js）
// 2026-12-15：レベル（左）と勇者のウェブ（右）を同じ大きさにして、濃さの管をはさんで左右対称に置く。
//   管の底から首が下りて、継ぎ目（join）で、左右の口からの鏡写しの枝と合わさる（Y の字。ui/hudBranch.js）
// 2026-12-15（2）：画面の左下に寄せる（拡大も左下が中心）。オーブとウェブは小さめ・濃さの管は太く長く。管の上は、ぴゅっぴゅのために空けておく。拠点でも出す
import { B } from '../../data/balance.js';
import { fallLevelOf } from '../../data/corruption.js';
import { TubeMotion, orbOffset } from '../../ui/tubeMotion.js';
import { drawTubeRim, drawTubeReadout } from '../../ui/tubeRim.js';
import { hasMark } from '../../battle/defeatMarks.js';
import { pinchTubeH, PINCH_SHOW_BY_NAME } from '../../ui/tubeBust.js';
import { hudScaleOf, withHudScale } from '../../ui/uiKit.js';
import { app } from '../state.js';
import { audio, clock, combat, exploration, save } from '../core.js';
import { crest, levelHud } from '../battleViews.js';
import {
  academyFx, densityFeed, densityGauge, duoPinchFx, heroWebHud, hudBarFx, kickFx, kneadFx, offerDrainFx, onomaLayer, otamaFx, ringStrokeFx, sealTagFx, slimeSleeveFx,
  syringeFx, tentacleFx, tipScratchFx
} from '../gaugeViews.js';
import { hudFxFrozen } from '../scene.js';
import { feedHost } from '../wire/gaugeFeed.js';

const LEFT = 16;                              // HUD の拡大の中心（左下のかど）
const BOTTOM = B.render.logicalHeight - 16;
const TUBE = B.tubeGauge;
const ORB_R = TUBE.orbR;
const motion = new TubeMotion();
const MOUTH_A = -0.8;                         // オーブの口の向き（右ななめ上）。ウェブの口は鏡写し（左ななめ上）

let shrink = 1;      // 小さくされているあいだ、オーブとウェブの玉も縮む（2026-12-15。チャイナメイド）。管と並びは、そのまま
let pinch = 0;       // 管をはさまれているぐあい（0〜1。そのあいだ、管を小さくする。2026-12-20）
let meltShown = 0;   // 管の中に見えている、溶けたノードの数（届いた分だけ。2026-12-16）
let meltSent = 0;    // 窓から送り出した数
let L = null;        // このコマの置き場所
let spots = null;    // 演出が使う置き場所（clusterAt）

const isRun = () => !app.titleActive && !exploration.base;
const toScreen = (x, y, k) => ({ x: LEFT + (x - LEFT) * k, y: BOTTOM + (y - BOTTOM) * k });

/** 次の絶頂で吸われるウェブ：管の中に溶けたノード。2026-12-16：増えたときは、勇者のウェブの窓からノードがとろけて、枝管を通って管へ届いてから（heroWebHud.meltNodes） */
function syncMeltedNodes(inRun) {
  const want = inRun ? (combat.climaxWebCount?.() ?? 0) : 0;
  if (want < meltShown || !inRun) { meltShown = want; meltSent = want; }
  else if (want > meltSent) {
    const n = want - meltSent;
    meltSent = want;
    audio.playSE('webMelt');
    heroWebHud.meltNodes(n, (color) => {
      meltShown = Math.min(meltSent, meltShown + 1);
      if (color) densityGauge.fragColors.push(color);
      audio.playSE('expSquish', { gain: 0.3 });
    });
  }
  densityGauge.webMix = meltShown;
}

/** 札（ほぐされ・おたま肥大・金的の構え …）：管の上の右に、上から順に積む（相手のウェブの名札と重ねない） */
function labelRows(inRun, top) {
  const shown = [
    ['knead', Boolean(combat.knead)],
    ['otama', inRun && Boolean(save.currentRun?.otama)],
    ['seal', inRun && Boolean(combat.sealOn?.())],
    ['ring', inRun && ringStrokeFx.active()],
    ['dose', inRun && (combat.eastDose?.() ?? 0) > 0],
    ['tentacle', inRun && tentacleFx.active()],
    ...academyFx.labelKeys().map((k) => [`aca_${k}`, inRun]),
    ['slime', inRun && slimeSleeveFx.labelOn()],
    ['offer', inRun && offerDrainFx.labelOn()],
    ['kick', true]
  ].filter(([, on]) => on);
  return Object.fromEntries(shown.map(([k], i) => [k, top + 12 + 22 * i]));
}

/** 並びの大きさと場所。おたま肥大（2026-12-15）でふくらむのは、玉だけ。並び（管・枝管・札）は、もとの大きさで決める（2026-12-18） */
function layout(inRun, sec, state) {
  const k = hudScaleOf(save);
  otamaFx.update(sec, inRun ? (combat.otamaSwell?.() ?? 1) : 1);
  shrink += ((inRun && combat.shrunk?.() ? 0.72 : 1) - shrink) * Math.min(1, sec * 4);
  kneadFx.small = shrink < 0.9;
  const swell = otamaFx.swell();
  const r = ORB_R * shrink;
  const lvX = 24 + ORB_R * shrink;
  const webR0 = r + 6 * shrink;      // ウェブの窓：オーブの輪の外と同じ大きさ
  const lvR = r * swell;             // 見えている玉の半径（ふくらみ込み）
  const webR = webR0 * swell;
  if (!inRun) motion.reset();
  const ts = motion.update(sec, { ...state, drop: state.fx.drop });
  // はさむ技だけは、先が出る高さに合わせる。技が終わると現在の段に戻す。
  pinch += ((inRun && academyFx.tubePinched() ? 1 : 0) - pinch) * (1 - Math.exp(-sec * 7));
  densityGauge.pinchK = pinch;
  const pinchH = pinchTubeH(2 * (r + 16) + webR0 + r, PINCH_SHOW_BY_NAME[academyFx.pinchArtName()] ?? undefined);   // 2026-12-23：深さは、子ごと
  const tubeH = TUBE.height * ts.h + (Math.min(TUBE.height * ts.h, pinchH) - TUBE.height * ts.h) * pinch;
  const tubeW = TUBE.width * (ts.w + (1 - ts.w) * pinch);
  const tubeX = lvX + r + 16;        // 管の真ん中（2 つを寄せる。管は円より上にあるので、ふちに近くてよい）
  const webX = 2 * tubeX - lvX;      // ウェブの真ん中（鏡写し）
  const orbY = BOTTOM - 9 - (r + 18);   // EXP の札の下のふちが、画面の下から 16
  const join = { x: tubeX, y: orbY - r - 6 };
  const tubeTop = join.y - 12 - tubeH;
  const noteX = tubeX + TUBE.width * (1 + (TUBE.largeW - 1) * ts.size) * 0.63 + TUBE.rim + 11;
  const noteY = join.y - 12 - TUBE.height * (1 + (TUBE.largeH - 1) * ts.size) + 12;
  const labelLeft = noteX + 119;
  const labels = labelRows(inRun, noteY - 10);
  // 金的（2026-12-15）：蹴り上げられたオーブとウェブは、枝管にぶら下がったまま揺れる（ずれた分だけ、枝管ものびる）
  kickFx.update(inRun ? sec : 0, { lx: lvX, wx: webX, y: orbY, r: lvR, wr: webR, tx: tubeX, oy: BOTTOM, labelLeft, labelY: labels.kick });
  const kickLv = kickFx.offset('level');
  const kickWeb = kickFx.offset('web');
  const lv0 = { x: lvX + kickLv.dx, y: orbY + kickLv.dy };
  const web0 = { x: webX + kickWeb.dx, y: orbY + kickWeb.dy };
  // おたま肥大：ふくらんだ 2 つの玉が押し合い、こすれる（ui/otamaFx.js の press）。半径は、外の輪まで
  const press = otamaFx.press({ lx: lv0.x, ly: lv0.y, lr: lvR + 7 * shrink * swell, wx: web0.x, wy: web0.y, wr: webR + 3 * shrink * swell });
  // 既存の押し合いを決めた後で、レベルだけを寄せる。ウェブの位置に限界の進みを混ぜない。
  const offset = orbOffset({ x: lvX, y: orbY, r: lvR + TUBE.ring }, tubeX, join.y - 12, tubeW, ts.approach);
  lv0.x += offset.dx;
  lv0.y += offset.dy;
  return {
    k, inRun, swell, r, webR0, state, ts, noteX, noteY, pinch, tubeH, tubeW, tubeX, tubeTop, webX, join, labelLeft, labels, orbY, lvX, kickLv, kickWeb, lv0, web0, press,
    level: { x: lv0.x + press.level.dx, y: lv0.y + press.level.dy, r: lvR },   // 見えている玉の真ん中と半径
    web: { x: web0.x + press.web.dx, y: web0.y + press.web.dy, r: webR },
    hearts: { x: 31, bottom: join.y - 24 }   // 堕ち度：管の左に、縦一列（下が 1 段目。2026-12-17）
  };
}

/** 伸び縮み（もみほぐし・触手・学園の子・金的・おたま肥大の押し合い）を、ひとつに */
function squashOf(which, kick, press) {
  const a = kneadFx.squash(which);
  const b = tentacleFx.squash(which);
  const c = academyFx.squash(which);
  const throb = otamaFx.throb() * L.swell;
  return {
    sx: a.sx * b.sx * c.sx * kick.sx * throb * press.sx,
    sy: a.sy * b.sy * c.sy * kick.sy * throb * press.sy,
    dx: press.dx + (a.dx ?? 0) + c.dx,
    dy: press.dy + c.dy
  };
}

/** 勇者のウェブの窓と、管・オーブにかかっている演出を進める */
function updateParts(sec) {
  const { inRun } = L;
  heroWebHud.place({ cx: L.web0.x, cy: L.web0.y, r: L.webR0, mouthA: -Math.PI - MOUTH_A, join: L.join });
  // 2026-12-21：だれかのシーン（その子の絶頂）のあいだは、ほかの子がかけている演出を止めておく。シーンの子が、自分でかけている演出は、そのまま動く
  const fxSec = hudFxFrozen() ? 0 : sec;
  kneadFx.update(fxSec, Boolean(combat.kneadOn?.()) && !exploration.base);
  onomaLayer.update(sec);
  for (const fx of [sealTagFx, ringStrokeFx, syringeFx, tipScratchFx]) fx.update(sec);   // 東洋の町の子（2026-12-15）
  tentacleFx.update(inRun ? fxSec : 0);
  slimeSleeveFx.update(inRun ? fxSec : 0);
  offerDrainFx.update(inRun ? sec : 0);
  academyFx.climax(inRun && combat.climax.isClimax());   // 管をはさんでいるあいだの絶頂：雫が残る（2026-12-20）
  academyFx.update(inRun ? fxSec : 0);   // 学園の子（2026-12-18）
  duoPinchFx.update(inRun ? fxSec : 0);   // ふたりはさみ（2026-12-23）
  heroWebHud.squash = squashOf('web', L.kickWeb, L.press.web);
  heroWebHud.frame = { k: L.k, oy: BOTTOM };
  heroWebHud.update(sec);
}

/** このコマの置き場所を決めて、部品を進める（描くのは drawGaugeCluster） */
export function updateGaugeCluster() {
  const sec = clock.realDtSec;
  const inRun = isRun();
  const hs = combat.hs;
  const climax = inRun && combat.climax.isClimax();
  const limit = inRun && (climax || combat.limitOn());
  const pct = limit ? combat.limitPct() : 0;
  const ratio = inRun ? hs.mp / Math.max(1, hs.maxMp) : 1;
  // 欠片を前のコマに見えていた縁から飛ばす。魔力のバーは左上のまま。
  const edge = (k) => L ? toScreen(L.tubeX - L.tubeW / 2 - TUBE.rim, L.tubeTop + L.tubeH * (1 - k), L.k) : null;
  hudBarFx.update(sec, hs, { limit, climax, mpAt: edge });
  densityGauge.cumSync = climax;
  densityGauge.update(sec, combat.expDensity());
  syncMeltedNodes(inRun);
  L = layout(inRun, sec, {
    ratio, limit, pct, mp: hs.mp, maxMp: hs.maxMp, reading: limit ? combat.limitReading() : 0,
    fx: hudBarFx.s.mp, marked: inRun && hasMark(save.persistent, 'witchSuccubus')
  });
  levelHud.place(L.lv0.x, L.lv0.y, L.r, false, MOUTH_A);
  // 管の口（画面の座標）：ぴゅっぴゅの雫が、ここから、管の真上の相手のウェブへ飛ぶ（ui/densityFeedFx.js。2026-12-17：管が大きくなっても、横へずらさない）
  app.gaugeMouth = toScreen(L.tubeX, L.tubeTop + 1, L.k);
  app.feedPanelAt = { ...toScreen(L.tubeX, L.tubeTop - 96 - 30 * L.ts.size, L.k), r: 56 * L.k };
  app.hudClusterRight = toScreen(Math.max(L.webX + L.webR0, L.web.x + L.web.r) + 4, 0, L.k).x;   // ログは、この右から（2026-12-15）
  const host = feedHost();
  densityFeed.setHost(host?.speciesId ?? null, app.feedPanelAt, host?.name ?? null);
  if (!combat.climax.isClimax()) densityFeed.endClimax();
  densityFeed.update(sec);
  if (!app.titleActive) updateParts(sec);
}

/**
 * 勇者のウェブの窓（2026-12-15）：名札・予告・チャームポイントの演出より下に描く（拘束の絵・技名の帯・一枚絵を隠さない）。置き場所は、前のコマのもの
 * 窓の下に女の子がいるときは、薄くする（マップの子を隠さない）
 */
export function drawWebWindow(g, girls) {
  if (app.titleActive || !heroWebHud.frame) return;
  const { k, oy } = heroWebHud.frame;
  const at = toScreen(heroWebHud.pos.cx, heroWebHud.pos.cy, k);
  const r = heroWebHud.pos.r * k + 24;
  heroWebHud.setFade(girls.some((o) => Math.hypot(o.x - at.x, o.y - (o.h ?? 60) * 0.5 - at.y) < r) ? 0.28 : 1, clock.realDtSec);
  withHudScale(g, k, LEFT, oy, () => {
    if (L && kneadFx.active()) kneadFx.drawBack(g, kneadBack('web'));   // にぎる手の、手のひら・手首は窓の後ろ
    heroWebHud.draw(g, clock.time);
  });
}
const kneadBack = (which) => ({ which, x: L[which].x, y: L[which].y, r: which === 'level' ? L.level.r + 4 * L.swell : L.web.r });

/** 演出が使う置き場所（冒険のあいだだけ。拠点・タイトルでは null）。管を描いたあとに決まる */
export const clusterAt = () => spots;
function spotsNow() {
  if (!L.inRun) return null;
  return {
    tube: densityGauge.tube, surfY: densityGauge.surfY, level: L.level, web: L.web, join: L.join, labelLeft: L.labelLeft, labelYs: L.labels,
    exp: { x: L.lv0.x, y: L.lv0.y + L.r + 18 },   // EXP の札（ファンサ・心音：ここから、経験値が流れ出す。2026-12-19）
    fall: { hearts: crest.hearts(L.hearts), level: fallLevelOf(save.persistent) }   // 堕ち度のハートの列（心音）
  };
}

function drawTube(g) {
  const { inRun } = L;
  densityGauge.draw(g, {
    x: LEFT, y: L.tubeTop, time: clock.time, bend: L.ts.bend,
    rim: (ctx, tube) => drawTubeRim(ctx, tube, L.state),
    tubeH: L.tubeH, tubeW: L.tubeW, tubeX: L.tubeX - L.tubeW / 2, branch: { from: levelHud.mouth(), join: L.join },
    swing: inRun ? academyFx.tubeSwing() : 0,      // 管が、振り子のように揺れる
    flex: inRun ? academyFx.tubeFlex() : null      // はさまれて、管の先が弾む（2026-12-22）
  });
  if (inRun) duoPinchFx.draw(g, densityGauge.tube);
}

/** 2 つの玉と、そこにかかっている演出（後ろの手 → 玉 → 前の手・雫・触手） */
function drawOrbs(g, at) {
  if (at) academyFx.drawBack(g, at);
  if (kneadFx.active()) kneadFx.drawBack(g, kneadBack('level'));
  levelHud.draw(g, combat.hs, B.ui.fontFamily);
  if (kneadFx.active() || kneadFx.hasMarks()) {
    kneadFx.draw(g, {
      circles: [
        { ...kneadBack('level'), angles: [-2.2, -1.32] },
        { ...kneadBack('web'), angles: [Math.PI + 1.32, Math.PI + 2.2] }   // 鏡写し
      ],
      label: combat.knead ? { left: L.labelLeft, y: L.labels.knead, turns: combat.knead.turns } : null
    });
  }
  if (!L.inRun) return;
  otamaFx.draw(g, {
    lx: L.level.x, ly: L.level.y, lr: L.level.r, wx: L.web.x, wy: L.web.y, wr: L.web.r, lsq: L.press.level, wsq: L.press.web,
    labelLeft: L.labelLeft, labelY: L.labels.otama, turns: save.currentRun?.otama?.turns ?? 0
  });
  if (tentacleFx.active()) tentacleFx.draw(g, { level: L.level, web: L.web, labelLeft: L.labelLeft, labelY: L.labels.tentacle, turns: combat.tentacleView?.()?.left, font: B.ui.fontFamily });
}

/** 堕ち度のハート（拠点ではいつも 0 なので、出さない）と、ハートへの注射（2026-12-15） */
function drawFallHearts(g) {
  crest.draw(g, B.ui.fontFamily, L.hearts);
  if (syringeFx.activeFall()) syringeFx.drawFall(g, { hearts: crest.hearts(L.hearts), at: syringeFx.fallShot?.at ?? Math.min(4, fallLevelOf(save.persistent)), scale: crest.swellScale() });
}

/** 管・ウェブの玉に、直接かける演出（東洋の町・学園・スライム・捧げる）と、管の上の倍率 */
function drawTubeFx(g, at) {
  const { labelLeft, labels, r } = L;
  const tube = densityGauge.tube;
  syringeFx.setDose(combat.eastDose?.() ?? 0);
  syringeFx.drawHud(g, { web: L.web, labelLeft, labelY: labels.dose });
  ringStrokeFx.draw(g, { tube, labelLeft, labelY: labels.ring, r });
  tipScratchFx.draw(g, { tube, r });
  sealTagFx.turns = combat.sealLeft?.() ?? sealTagFx.turns;
  sealTagFx.draw(g, { tube, surfY: densityGauge.surfY, labelLeft, labelY: labels.seal });
  academyFx.draw(g, at);
  slimeSleeveFx.draw(g, { tube, labelLeft, labelY: labels.slime });
  offerDrainFx.draw(g, { tube, labelLeft, labelY: labels.offer });
  // 与えられた演出の上からでも読めるように、文字は変形させず最後に描く。
  densityGauge.drawInfo(g, L.noteX, L.noteY + 67, B.ui.fontFamily);
  drawTubeReadout(g, tube, L.state, L.noteX, L.noteY, B.ui.fontFamily);
}

export function drawGaugeCluster(g) {
  hudBarFx.draw(g, B.ui.fontFamily);
  withHudScale(g, L.k, LEFT, BOTTOM, () => {
    levelHud.squash = squashOf('level', L.kickLv, L.press.level);   // EXP の札は動かさない（2026-12-18）
    if (!exploration.base) drawTube(g);   // 経験値の濃さの管は、冒険の中だけ（docs/base-camp.md。空の管が、左の門と名札に重なっていた。2026-12-31）
    spots = spotsNow();
    drawOrbs(g, spots);
    if (!exploration.base) { kickFx.draw(g); drawFallHearts(g); }
    if (L.inRun) drawTubeFx(g, spots);
  });
  densityFeed.draw(g);
}

/** 管の上のはし（濃さの警告が、管の横に出る） */
export const gaugeTop = () => L.tubeTop;
